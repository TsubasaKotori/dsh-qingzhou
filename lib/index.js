/**
 * dsh-qingzhou — Host half (Node).
 *
 * Registers authenticated Fetch routes under `/api/dsh-qingzhou/*` via
 * Cordis `connection.fetch.register`, strictly bound to Cordis disposers.
 *
 * No polling and ZERO writes to `cordis.patch.yml` or credentials. The only optional
 * timer is the v0.8.1 auto-archive (default OFF, 30-minute check): it is armed on
 * demand from the on-disk config and torn down through the route disposer.
 *
 * v1.3.0:
 *  - Removed custom ESM `?t=` `/reload` route (leaked ESM module graph & caused
 *    split-brain static imports); rely on DSH native HMR instead.
 *  - `/config` strictly uses `GET`/`POST` (`ConnectionFetchMethod`).
 *  - Unified archive mutation mutex across archive/run, restore, sync-cache,
 *    reconcile, and background auto-archive; fixed autoArchive minSizeMB key.
 *  - Wired runtime active-session checks (`sessions` store + `workspace/session-activity`).
 *  - Loopback IPv6 `[::1]` and DSH `allowsRemoteAuthorities` support in CSRF/Origin check.
 */

import { spawn } from "node:child_process";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as configStore from "./config-store.js";
import * as scanner from "./scanner.js";
import * as archiver from "./archiver.js";
import * as assetsArchiver from "./assets-archiver.js";
import * as health from "./health.js";

export const name = "dsh-qingzhou";
export const ROUTE_PREFIX = "/api/dsh-qingzhou";

const MAX_BODY_BYTES = 256 * 1024;
const BODY_LIMITS = Object.freeze({
  config: 64 * 1024,
  archive: 256 * 1024,
  openFolder: 8 * 1024,
  snapshot: 8 * 1024,
  default: MAX_BODY_BYTES
});
const LIB_DIR = path.dirname(fileURLToPath(import.meta.url));
const PKG_PATH = path.resolve(LIB_DIR, "..", "package.json");

async function readDiskVersion() {
  try {
    const raw = await readFile(PKG_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return typeof parsed?.version === "string" ? parsed.version : "unknown";
  } catch {
    return "unknown";
  }
}

function resolveSafeHomeSubdir(home, relPath) {
  if (typeof relPath !== "string" || relPath.trim().length === 0) return null;
  const cleaned = relPath.trim().replace(/\\/g, "/");
  if (cleaned.startsWith("/") || cleaned.includes("..") || cleaned.includes("\0")) return null;
  const root = path.resolve(home);
  const target = path.resolve(root, cleaned);
  if (target.toLowerCase() !== root.toLowerCase() && !target.toLowerCase().startsWith(root.toLowerCase() + path.sep)) {
    return null;
  }
  return target;
}

function openDirectoryInOS(targetPath) {
  const cmd = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
  const child = spawn(cmd, [targetPath], { detached: true, stdio: "ignore" });
  // Prevent unhandled ENOENT crash on headless Linux (e.g. Web DSH without xdg-open)
  child.on("error", () => {});
  child.unref();
}

function concatChunks(chunks, totalBytes) {
  const out = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * M-1: bounded JSON body reader. An oversized Content-Length is rejected without
 * reading anything, then the body is streamed with a hard byte budget so a
 * malicious client can never make the host buffer more than `maxBytes` of data.
 */
async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const limit = Math.max(1, Math.floor(Number(maxBytes) || MAX_BODY_BYTES));
  const declared = Number(request.headers?.get?.("content-length") || 0);
  if (Number.isFinite(declared) && declared > limit) {
    return { ok: false, status: 413, reason: "body-too-large" };
  }
  let bytes;
  const body = request.body;
  if (body && typeof body.getReader === "function") {
    const reader = body.getReader();
    const chunks = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        total += value.byteLength;
        if (total > limit) {
          try { await reader.cancel(); } catch {}
          return { ok: false, status: 413, reason: "body-too-large" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, status: 400, reason: "invalid-body" };
    } finally {
      try { reader.releaseLock(); } catch {}
    }
    bytes = concatChunks(chunks, total);
  } else {
    const buffered = new Uint8Array(await request.arrayBuffer());
    if (buffered.byteLength > limit) {
      return { ok: false, status: 413, reason: "body-too-large" };
    }
    bytes = buffered;
  }
  if (bytes.byteLength === 0) return { ok: true, body: {} };
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { ok: true, body: JSON.parse(text || "{}") };
  } catch {
    return { ok: false, status: 400, reason: "invalid-json" };
  }
}

/**
 * M-2: defence-in-depth for mutation routes (only used for non-GET/HEAD).
 * Requires a JSON content-type, an explicit `x-dsh-qingzhou: 1` header that a
 * cross-site "simple request" cannot set, and a local-only Origin when present.
 */
export function assertMutationRequest(request, options = {}) {
  const method = String(request?.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") return null;
  const contentType = request.headers?.get?.("content-type") || "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return Response.json(
      { ok: false, status: 415, reason: "unsupported-media-type" },
      { status: 415 }
    );
  }
  if (request.headers?.get?.("x-dsh-qingzhou") !== "1") {
    return Response.json(
      { ok: false, status: 403, reason: "missing-csrf-header" },
      { status: 403 }
    );
  }
  const origin = request.headers?.get?.("origin");
  const allowRemoteOrigin = options?.allowRemoteOrigin === true;
  if (origin && !allowRemoteOrigin && !/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(origin)) {
    return Response.json(
      { ok: false, status: 403, reason: "bad-origin" },
      { status: 403 }
    );
  }
  return null;
}

/**
 * M-3: `open-folder` only opens directories whose real path stays inside the
 * real $DSH_HOME; the approved real path is what gets returned to the client.
 */
async function resolveRealInside(rootDir, targetPath) {
  if (typeof rootDir !== "string" || typeof targetPath !== "string") return null;
  try {
    const realRoot = await realpath(rootDir);
    const realTarget = await realpath(targetPath);
    const rootCmp = realRoot.toLowerCase();
    const targetCmp = realTarget.toLowerCase();
    if (targetCmp === rootCmp || targetCmp.startsWith(rootCmp + path.sep)) return realTarget;
  } catch {}
  return null;
}

export function registerRoutes(
  connection,
  getHome = () => configStore.resolveDshHome(),
  getWorkspaceRegistry = () => undefined,
  logWarn = (...args) => { try { console.warn(...args); } catch {} },
  options = {}
) {
  if (!connection?.fetch || typeof connection.fetch.register !== "function") {
    logWarn("[dsh-qingzhou] connection.fetch.register 不可用，跳过宿主路由注册。");
    return () => {};
  }

  const isSessionActive = typeof options?.isSessionActive === "function" ? options.isSessionActive : null;
  const allowRemoteOrigin = Boolean(options?.allowRemoteOrigin ?? connection?.allowsRemoteAuthorities);

  let hostVersion = "unknown";
  // v0.8.1: optional background auto archive (default OFF). The timer only exists
  // while the on-disk config has `autoArchiveEnabled: true`.
  const AUTO_ARCHIVE_INTERVAL_MS = 30 * 60 * 1000;
  let autoArchiveTimer = null;
  let lastAutoArchiveLastRunAt = null;
  readDiskVersion().then((v) => { hostVersion = v; }).catch(() => {});

  // v1.3.0: shared mutex across every archive mutation route and background auto-archive
  // so archive-index.json read-modify-write and directory moves can never race.
  let archiveMutationBusy = false;
  // v1.6.0: lightweight 60s cached session size index for sidebar oversized-session badges.
  let sessionSizesCache = { at: 0, home: "", payload: null };
  function invalidateSessionSizesCache() {
    sessionSizesCache = { at: 0, home: "", payload: null };
  }
  async function withArchiveLock(fn) {
    if (archiveMutationBusy) return { locked: true, value: null };
    archiveMutationBusy = true;
    try {
      return { locked: false, value: await fn() };
    } finally {
      archiveMutationBusy = false;
    }
  }

  const disposers = [];
  const reg = (subpath, methods, handler) => {
    const d = connection.fetch.register({
      path: `${ROUTE_PREFIX}/${subpath}`,
      methods,
      requestBody: "buffered",
      fetch: async (request) => {
        try {
          const rejected = assertMutationRequest(request, { allowRemoteOrigin });
          if (rejected) return rejected;
          const home = getHome();
          if (!home || !path.isAbsolute(home)) {
            return Response.json({ ok: false, reason: "home-unavailable" }, { status: 503 });
          }
          return await handler(request, home);
        } catch (err) {
          return Response.json(
            { ok: false, reason: "handler-failed", detail: String(err?.message || err) },
            { status: 500 }
          );
        }
      }
    });
    if (typeof d === "function") disposers.push(d);
  };

  // 1. Config & Presets (strictly GET/POST per DSH ConnectionFetchMethod contract)
  reg("config", ["GET", "POST"], async (request, home) => {
    const diskVersion = await readDiskVersion();
    if (hostVersion === "unknown") hostVersion = diskVersion;
    if (request.method === "GET") {
      const res = await configStore.readConfig(home);
      let smoothStreamDetected = false;
      try {
        const env = await scanner.scanProfileEnvironment(home);
        smoothStreamDetected = Array.isArray(env?.heavyBundles) && env.heavyBundles.some((b) => /dsh-smooth-stream/i.test(String(b?.id || "")));
      } catch {}
      return Response.json({
        ok: res.ok,
        value: res.value,
        presets: configStore.PRESETS,
        hostUptimeSec: Math.round(process.uptime()),
        hostVersion,
        diskVersion,
        smoothStreamDetected,
        autoArchiveLastRunAt: lastAutoArchiveLastRunAt
      });
    }
    const parsed = await readJsonBody(request, BODY_LIMITS.config);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const current = (await configStore.readConfig(home)).value;
    let next = parsed.body?.value ?? parsed.body;
    if (parsed.body?.applyPreset && typeof parsed.body.applyPreset === "string") {
      next = configStore.applyPreset(current, parsed.body.applyPreset);
    }
    const saved = await configStore.writeConfig(home, next);
    if (saved.ok) {
      try { await syncAutoArchiveTimer(home); } catch {}
    }
    return Response.json(
      saved.ok ? { ok: true, value: saved.value } : { ok: false, reason: saved.reason },
      { status: saved.ok ? 200 : 503 }
    );
  });

  // 2. On-demand read-only scan (includes one-shot Node process.memoryUsage() attribution)
  // v1.1.0: single-flight — a duplicate click reuses the in-flight scan instead of stacking
  // another full stat walk; each caller still gets its own Response instance.
  let scanInFlight = null;
  reg("scan", ["GET"], async (_request, home) => {
    if (!scanInFlight) {
      scanInFlight = (async () => {
    const report = await scanner.runFullScan(home);
    const mem = process.memoryUsage();
    const toMB = (b) => Math.round((Number(b || 0) / 1048576) * 10) / 10;
    report.hostMemory = {
      rssMB: toMB(mem.rss),
      heapUsedMB: toMB(mem.heapUsed),
      heapTotalMB: toMB(mem.heapTotal),
      externalMB: toMB(mem.external),
      uptimeHours: Math.round((process.uptime() / 3600) * 10) / 10
    };
    // v0.8.1: surface oversized single sessions for the settings-panel warning banner.
    try {
      const cfg = (await configStore.readConfig(home)).value;
      const thresholdMB = Math.max(1, Number(cfg.sessionWarnMB) || 5);
      const large = (report.sessions.topLargest || []).filter((it) => Number(it.mb) >= thresholdMB);
      report.largeSessions = { thresholdMB, enabled: cfg.sessionWarnEnabled !== false, items: large };
      if (cfg.sessionWarnEnabled !== false && large.length > 0) {
        const totalMB = large.reduce((s, it) => s + Number(it.mb || 0), 0);
        report.warnings.push({
          level: "warn",
          code: "LARGE_SESSION",
          message: `检测到 ${large.length} 个会话超过 ${thresholdMB} MB（合计约 ${totalMB.toFixed(1)} MB），超出预警阈值；建议把不再需要的会话冷归档。`
        });
      }
    } catch {}
        return { ok: true, report };
      })().finally(() => { scanInFlight = null; });
    }
    const payload = await scanInFlight;
    return Response.json(payload);
  });

  // 2a. Lightweight cached session-size index for sidebar oversized-session badges (v1.6.0)
  reg("sessions/sizes", ["GET"], async (_request, home) => {
    const now = Date.now();
    if (sessionSizesCache.payload && sessionSizesCache.home === home && now - sessionSizesCache.at < 60_000) {
      return Response.json(sessionSizesCache.payload);
    }
    const cfg = (await configStore.readConfig(home)).value;
    const thresholdMB = Math.max(1, Number(cfg.sessionWarnMB) || 5);
    const sess = await scanner.scanSessions(home, now);
    const byId = {};
    const exemptWs = new Set(Array.isArray(cfg.exemptWorkspaces) ? cfg.exemptWorkspaces : []);
    for (const it of sess.items || []) {
      byId[it.sessionId] = {
        mb: it.mb,
        ageDays: it.ageDays,
        workspace: it.workspace,
        exempt: exemptWs.has(it.workspace)
      };
    }
    const payload = { ok: true, thresholdMB, totalCount: sess.totalCount, byId, updatedAt: new Date(now).toISOString() };
    sessionSizesCache = { at: now, home, payload };
    return Response.json(payload);
  });

  // 2b. Read-only data health reconciliation (v1.2.0 A4). Never writes.
  reg("health", ["GET"], async (_request, home) => {
    const res = await health.runHealthCheck(home);
    return Response.json(res);
  });

  // 3. Archive list / search
  reg("archive/list", ["GET"], async (request, home) => {
    let q = "";
    try {
      q = new URL(request.url, "http://127.0.0.1").searchParams.get("q") || "";
    } catch {}
    const res = await archiver.listArchive(home, q);
    return Response.json(res);
  });

  // 4. Archive preview (dry-run)
  reg("archive/preview", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const cfg = (await configStore.readConfig(home)).value;
    const res = await archiver.previewArchive(home, {
      minAgeDays: parsed.body?.minAgeDays ?? cfg.archiveMinAgeDays,
      minSizeMB: parsed.body?.minSizeMB ?? cfg.archiveMinSizeMB,
      workspace: parsed.body?.workspace ?? "",
      exemptSessions: cfg.exemptSessions,
      exemptWorkspaces: cfg.exemptWorkspaces,
      isSessionActive,
      limit: parsed.body?.limit ?? 2000
    });
    return Response.json(res);
  });

  // 5. Archive execute (reversible move + official workspaceRegistry detach)
  reg("archive/run", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const run = await withArchiveLock(async () => {
      const cfg = (await configStore.readConfig(home)).value;
      const res = await archiver.runArchive(home, parsed.body?.items, {
        exemptSessions: cfg.exemptSessions,
        exemptWorkspaces: cfg.exemptWorkspaces,
        isSessionActive,
        workspaceRegistry: getWorkspaceRegistry()
      });
      invalidateSessionSizesCache();
      return res;
    });
    if (run.locked) return Response.json({ ok: false, reason: "archive-in-flight" }, { status: 409 });
    return Response.json(run.value, { status: run.value.ok ? 200 : 400 });
  });

  // 6. Archive restore (move back to sessions/ + projcache + official workspaceRegistry attach)
  reg("archive/restore", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const run = await withArchiveLock(async () => {
      const res = await archiver.restoreArchive(home, parsed.body?.items, {
        workspaceRegistry: getWorkspaceRegistry()
      });
      invalidateSessionSizesCache();
      return res;
    });
    if (run.locked) return Response.json({ ok: false, reason: "archive-in-flight" }, { status: 409 });
    return Response.json(run.value, { status: run.value.ok ? 200 : 400 });
  });

  // 6b. Reversibly clean ghost projcache + detach ghost IDs from official workspaceRegistry
  reg("archive/sync-cache", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const run = await withArchiveLock(() => archiver.syncArchiveCache(home, {
      workspaceRegistry: getWorkspaceRegistry()
    }));
    if (run.locked) return Response.json({ ok: false, reason: "archive-in-flight" }, { status: 409 });
    return Response.json(run.value, { status: run.value.ok ? 200 : 400 });
  });

  // 6c. H-2 self-healing: rebuild the offline archive index from the archive tree
  reg("archive/reconcile", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const run = await withArchiveLock(() => archiver.reconcileArchive(home));
    if (run.locked) return Response.json({ ok: false, reason: "archive-in-flight" }, { status: 409 });
    return Response.json(run.value, { status: run.value.ok ? 200 : 500 });
  });

  // 7. Open a directory strictly inside $DSH_HOME in OS file manager (read-only helper)
  reg("open-folder", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.openFolder);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const target = resolveSafeHomeSubdir(home, parsed.body?.relPath);
    if (!target) return Response.json({ ok: false, reason: "invalid-path" }, { status: 400 });
    // M-3: the lexical check above is not enough — a symlinked/junction subdir
    // could still escape $DSH_HOME. Only the real, verified path is opened.
    const approved = await resolveRealInside(home, target);
    if (!approved) return Response.json({ ok: false, reason: "invalid-path" }, { status: 400 });
    const st = await stat(approved).catch(() => null);
    if (!st || !st.isDirectory()) {
      return Response.json({ ok: false, reason: "not-a-directory" }, { status: 404 });
    }
    if (parsed.body?.dryRun !== true) {
      openDirectoryInOS(approved);
    }
    return Response.json({ ok: true, target: approved });
  });

  // 8. Plugin before/after performance snapshot recorder
  reg("snapshot", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.snapshot);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const current = (await configStore.readConfig(home)).value;
    if (parsed.body?.clear === true) {
      const saved = await configStore.writeConfig(home, { ...current, snapshots: [] });
      return Response.json(saved.ok ? { ok: true, snapshots: saved.value.snapshots } : { ok: false, reason: saved.reason });
    }
    const report = await scanner.runFullScan(home);
    const label = typeof parsed.body?.label === "string" && parsed.body.label.trim()
      ? parsed.body.label.trim().slice(0, 60)
      : "性能快照";
    const snap = {
      at: new Date().toISOString(),
      label,
      domNodes: Number(parsed.body?.domNodes) || 0,
      longTasks: Number(parsed.body?.longTasks) || 0,
      maxLtMs: Number(parsed.body?.maxLtMs) || 0,
      sessionsCount: report.sessions.totalCount,
      sessionsMB: report.sessions.totalMB,
      storageFiles: report.storages.totalFiles,
      storageMB: report.storages.totalMB,
      hostUptimeMin: Math.round(process.uptime() / 60)
    };
    const nextSnaps = [...(current.snapshots || []), snap].slice(-20);
    const saved = await configStore.writeConfig(home, { ...current, snapshots: nextSnaps });
    return Response.json(
      saved.ok ? { ok: true, snapshot: snap, snapshots: saved.value.snapshots } : { ok: false, reason: saved.reason },
      { status: saved.ok ? 200 : 503 }
    );
  });

  // 9–12. Reversible cold-archive for safe attachment & cache directories (v1.6.0)
  reg("assets/list", ["GET"], async (request, home) => {
    let q = "";
    try {
      q = new URL(request.url, "http://127.0.0.1").searchParams.get("q") || "";
    } catch {}
    const res = await assetsArchiver.listArchivedAssets(home, q);
    return Response.json(res);
  });

  reg("assets/preview", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const res = await assetsArchiver.previewAssetArchive(home, {
      scope: parsed.body?.scope ?? "all",
      minAgeDays: parsed.body?.minAgeDays ?? 30,
      minSizeKB: parsed.body?.minSizeKB ?? 64,
      limit: parsed.body?.limit ?? 500
    });
    return Response.json(res);
  });

  reg("assets/run", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const run = await withArchiveLock(async () => assetsArchiver.runAssetArchive(home, parsed.body?.items || []));
    if (run.locked) return Response.json({ ok: false, reason: "archive-in-flight" }, { status: 409 });
    return Response.json(run.value, { status: run.value.ok ? 200 : 400 });
  });

  reg("assets/restore", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const run = await withArchiveLock(async () => assetsArchiver.restoreArchivedAssets(home, parsed.body?.items || []));
    if (run.locked) return Response.json({ ok: false, reason: "archive-in-flight" }, { status: 409 });
    return Response.json(run.value, { status: run.value.ok ? 200 : 400 });
  });

  // DSH 0.3 `connection.fetch.register()` returns an *async* disposer
  // (`() => Promise<void>`). Invoke it, and swallow rejections so plugin
  // teardown can never produce an unhandled promise rejection.
  //
  // v0.8.1 opt-in auto archive: arm a 30-minute interval only when the config
  // says so. The tick re-reads the config each run, so toggling the setting off
  // from the settings panel stops accepting new work immediately.
  async function syncAutoArchiveTimer(home) {
    if (!home || !path.isAbsolute(home)) return;
    const cfg = (await configStore.readConfig(home)).value;
    const want = cfg.autoArchiveEnabled === true;
    if (want && !autoArchiveTimer) {
      autoArchiveTimer = setInterval(() => { runAutoArchiveTick(home).catch(() => {}); }, AUTO_ARCHIVE_INTERVAL_MS);
      if (typeof autoArchiveTimer.unref === "function") autoArchiveTimer.unref();
      logWarn(`[dsh-qingzhou] 自动归档已开启：每 30 分钟检查闲置 ≥ ${cfg.autoArchiveIdleDays} 天的会话（只移不删）。`);
    } else if (!want && autoArchiveTimer) {
      clearInterval(autoArchiveTimer);
      autoArchiveTimer = null;
    }
  }

  async function runAutoArchiveTick(home) {
    try {
      const cfg = (await configStore.readConfig(home)).value;
      if (cfg.autoArchiveEnabled !== true) return;
      await withArchiveLock(async () => {
        const preview = await archiver.previewArchive(home, {
          minAgeDays: cfg.autoArchiveIdleDays,
          minSizeMB: cfg.archiveMinSizeMB,
          exemptSessions: cfg.exemptSessions,
          exemptWorkspaces: cfg.exemptWorkspaces,
          isSessionActive,
          limit: cfg.autoArchiveMaxSessions
        });
        if (!preview?.ok || !Array.isArray(preview.items) || preview.items.length === 0) return;
        const run = await archiver.runArchive(home, preview.items, {
          exemptSessions: cfg.exemptSessions,
          exemptWorkspaces: cfg.exemptWorkspaces,
          isSessionActive,
          workspaceRegistry: getWorkspaceRegistry()
        });
        if (run?.ok && Number(run.movedCount) > 0) {
          invalidateSessionSizesCache();
          lastAutoArchiveLastRunAt = new Date().toISOString();
          logWarn(`[dsh-qingzhou] 自动归档完成：${run.movedCount} 个会话（阈值 ${cfg.autoArchiveIdleDays} 天，仅移动未删除）。`);
        }
      });
    } catch (err) {
      logWarn("[dsh-qingzhou] 自动归档任务失败：", err);
    }
  }

  disposers.push(() => {
    if (autoArchiveTimer) {
      clearInterval(autoArchiveTimer);
      autoArchiveTimer = null;
    }
  });
  // Arm the timer at load time if the config already opts in (fail-safe: ignore).
  Promise.resolve()
    .then(() => {
      const home = getHome();
      return home && path.isAbsolute(home) ? syncAutoArchiveTimer(home) : undefined;
    })
    .catch(() => {});

  return () => {
    for (const d of disposers.splice(0)) {
      try {
        const result = d();
        if (result && typeof result.then === "function") {
          result.catch(() => {});
        }
      } catch {}
    }
  };
}

export function apply(ctx) {
  if (!ctx || typeof ctx.inject !== "function") return;
  let disposeRoutes = null;

  const logWarn = (...args) => {
    try {
      const logger = typeof ctx.get === "function" ? ctx.get("logger", false) : undefined;
      if (logger && typeof logger.warn === "function") {
        logger.warn(...args);
        return;
      }
    } catch {}
    try { console.warn(...args); } catch {}
  };

  const resolveOptionalService = (serviceName) => {
    try {
      if (typeof ctx.get === "function") {
        return ctx.get(serviceName, false);
      }
    } catch {}
    return undefined;
  };

  const resolveWorkspaceRegistry = () => resolveOptionalService("workspaceRegistry");

  // v1.3.0: query DSH runtime for live/active sessions so an open-but-idle session
  // is never archived out from under the host process.
  const isSessionActive = async (sessionId) => {
    if (!sessionId) return false;
    try {
      const sessions = resolveOptionalService("sessions");
      if (sessions && typeof sessions.get === "function" && sessions.get(sessionId) !== undefined) {
        return true;
      }
    } catch {}
    try {
      const waterfall = typeof ctx.waterfall === "function" ? ctx.waterfall.bind(ctx) : null;
      if (waterfall) {
        const activity = await waterfall("workspace/session-activity", { sessionId }, async () => []);
        if (Array.isArray(activity) && activity.length > 0) return true;
      }
    } catch {}
    return false;
  };

  ctx.inject(["connection"], (scope) => {
    const setup = () => {
      try {
        // DSH 0.3.0 no longer publishes a `baseDir` Host service. Keep this
        // defensive: if some DSH build still provides one, use it; otherwise hand the
        // resolver DSH_HOME (which it treats as the DSH home directly).
        const rawBaseDir = resolveOptionalService("baseDir");
        const hostBaseDir = typeof rawBaseDir === "string" && rawBaseDir.length > 0
          ? rawBaseDir
          : (typeof process.env.DSH_HOME === "string" ? process.env.DSH_HOME : "");
        disposeRoutes = registerRoutes(
          scope.connection,
          () => configStore.resolveDshHome(process.env, { baseDir: hostBaseDir }),
          resolveWorkspaceRegistry,
          logWarn,
          { isSessionActive, allowRemoteOrigin: Boolean(scope.connection?.allowsRemoteAuthorities) }
        );
      } catch (err) {
        logWarn("[dsh-qingzhou] 路由注册失败，宿主接口不可用:", err);
      }
      return () => {
        if (typeof disposeRoutes === "function") {
          try { disposeRoutes(); } catch {}
          disposeRoutes = null;
        }
      };
    };
    let scopeEffect = null;
    try {
      if (typeof scope?.effect === "function") scopeEffect = scope.effect.bind(scope);
    } catch {}
    if (scopeEffect) {
      scopeEffect(setup);
      return;
    }
    return setup();
  });
}
