/**
 * dsh-qingzhou — Host half (Node).
 *
 * Registers authenticated Fetch routes under `/api/dsh-qingzhou/*` via
 * Cordis `connection.fetch.register`, strictly bound to Cordis disposers.
 *
 * Supports optional, manual hot-reload of this plugin's own business modules
 * (`config-store.js`, `scanner.js`, `archiver.js`) via `POST /api/dsh-qingzhou/reload`
 * without touching Cordis route tables, other plugins, or running any file watchers.
 *
 * No polling and ZERO writes to `cordis.patch.yml` or credentials. The only optional
 * timer is the v0.8.1 auto-archive (default OFF, 30-minute check): it is armed on
 * demand from the on-disk config and torn down through the route disposer.
 */

import { spawn } from "node:child_process";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as initialConfigStore from "./config-store.js";
import * as initialScanner from "./scanner.js";
import * as initialArchiver from "./archiver.js";
import * as initialHealth from "./health.js";

export const name = "dsh-qingzhou";
export const ROUTE_PREFIX = "/api/dsh-qingzhou";

const MAX_BODY_BYTES = 256 * 1024;
const BODY_LIMITS = Object.freeze({
  config: 64 * 1024,
  archive: 256 * 1024,
  openFolder: 8 * 1024,
  snapshot: 8 * 1024,
  reload: 8 * 1024,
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
export function assertMutationRequest(request) {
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
  if (origin && !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) {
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
  getHome = () => initialConfigStore.resolveDshHome(),
  getWorkspaceRegistry = () => undefined,
  logWarn = (...args) => { try { console.warn(...args); } catch {} }
) {
  if (!connection?.fetch || typeof connection.fetch.register !== "function") {
    logWarn("[dsh-qingzhou] connection.fetch.register 不可用，跳过宿主路由注册。");
    return () => {};
  }

  // Mutable delegate container for safe, manual hot-reload of our own modules only
  const mods = {
    configStore: initialConfigStore,
    scanner: initialScanner,
    archiver: initialArchiver,
    health: initialHealth
  };
  let hostVersion = "unknown";
  let reloadCount = 0;
  let lastReloadAt = null;
  // v0.8.1: optional background auto archive (default OFF). The timer only exists
  // while the on-disk config has `autoArchiveEnabled: true`.
  const AUTO_ARCHIVE_INTERVAL_MS = 30 * 60 * 1000;
  let autoArchiveTimer = null;
  let lastAutoArchiveLastRunAt = null;
  readDiskVersion().then((v) => { hostVersion = v; }).catch(() => {});

  const disposers = [];
  const reg = (subpath, methods, handler) => {
    const d = connection.fetch.register({
      path: `${ROUTE_PREFIX}/${subpath}`,
      methods,
      requestBody: "buffered",
      fetch: async (request) => {
        try {
          const rejected = assertMutationRequest(request);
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

  // 1. Config & Presets (also reports hostVersion vs diskVersion)
  reg("config", ["GET", "PUT", "POST"], async (request, home) => {
    const diskVersion = await readDiskVersion();
    if (hostVersion === "unknown") hostVersion = diskVersion;
    if (request.method === "GET") {
      const res = await mods.configStore.readConfig(home);
      return Response.json({
        ok: res.ok,
        value: res.value,
        presets: mods.configStore.PRESETS,
        hostUptimeSec: Math.round(process.uptime()),
        hostVersion,
        diskVersion,
        reloadCount,
        lastReloadAt,
        autoArchiveLastRunAt: lastAutoArchiveLastRunAt
      });
    }
    const parsed = await readJsonBody(request, BODY_LIMITS.config);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const current = (await mods.configStore.readConfig(home)).value;
    let next = parsed.body?.value ?? parsed.body;
    if (parsed.body?.applyPreset && typeof parsed.body.applyPreset === "string") {
      next = mods.configStore.applyPreset(current, parsed.body.applyPreset);
    }
    const saved = await mods.configStore.writeConfig(home, next);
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
    const report = await mods.scanner.runFullScan(home);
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
      const cfg = (await mods.configStore.readConfig(home)).value;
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

  // 2b. Read-only data health reconciliation (v1.2.0 A4). Never writes.
  reg("health", ["GET"], async (_request, home) => {
    const res = await mods.health.runHealthCheck(home);
    return Response.json(res);
  });

  // 3. Archive list / search
  reg("archive/list", ["GET"], async (request, home) => {
    let q = "";
    try {
      q = new URL(request.url, "http://127.0.0.1").searchParams.get("q") || "";
    } catch {}
    const res = await mods.archiver.listArchive(home, q);
    return Response.json(res);
  });

  // 4. Archive preview (dry-run)
  reg("archive/preview", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const cfg = (await mods.configStore.readConfig(home)).value;
    const res = await mods.archiver.previewArchive(home, {
      minAgeDays: parsed.body?.minAgeDays ?? cfg.archiveMinAgeDays,
      minSizeMB: parsed.body?.minSizeMB ?? cfg.archiveMinSizeMB,
      workspace: parsed.body?.workspace ?? "",
      exemptSessions: cfg.exemptSessions,
      limit: parsed.body?.limit ?? 2000
    });
    return Response.json(res);
  });

  // 5. Archive execute (reversible move + official workspaceRegistry detach)
  // v1.1.0: single-flight — the UI already disables the button while busy; this is the
  // server-side guard so a duplicate request can never move the same session twice.
  let archiveRunInFlight = null;
  reg("archive/run", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    if (archiveRunInFlight) return Response.json({ ok: false, reason: "archive-in-flight" }, { status: 409 });
    archiveRunInFlight = (async () => {
      const cfg = (await mods.configStore.readConfig(home)).value;
      return mods.archiver.runArchive(home, parsed.body?.items, {
        exemptSessions: cfg.exemptSessions,
        workspaceRegistry: getWorkspaceRegistry()
      });
    })();
    try {
      const res = await archiveRunInFlight;
      return Response.json(res, { status: res.ok ? 200 : 400 });
    } finally {
      archiveRunInFlight = null;
    }
  });

  // 6. Archive restore (move back to sessions/ + projcache + official workspaceRegistry attach)
  reg("archive/restore", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const res = await mods.archiver.restoreArchive(home, parsed.body?.items, {
      workspaceRegistry: getWorkspaceRegistry()
    });
    return Response.json(res, { status: res.ok ? 200 : 400 });
  });

  // 6b. Reversibly clean ghost projcache + detach ghost IDs from official workspaceRegistry
  reg("archive/sync-cache", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const res = await mods.archiver.syncArchiveCache(home, {
      workspaceRegistry: getWorkspaceRegistry()
    });
    return Response.json(res, { status: res.ok ? 200 : 400 });
  });

  // 6c. H-2 self-healing: rebuild the offline archive index from the archive tree
  reg("archive/reconcile", ["POST"], async (request, home) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.archive);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const res = await mods.archiver.reconcileArchive(home);
    return Response.json(res, { status: res.ok ? 200 : 500 });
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
    const current = (await mods.configStore.readConfig(home)).value;
    if (parsed.body?.clear === true) {
      const saved = await mods.configStore.writeConfig(home, { ...current, snapshots: [] });
      return Response.json(saved.ok ? { ok: true, snapshots: saved.value.snapshots } : { ok: false, reason: saved.reason });
    }
    const report = await mods.scanner.runFullScan(home);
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
    const saved = await mods.configStore.writeConfig(home, { ...current, snapshots: nextSnaps });
    return Response.json(
      saved.ok ? { ok: true, snapshot: snap, snapshots: saved.value.snapshots } : { ok: false, reason: saved.reason },
      { status: saved.ok ? 200 : 503 }
    );
  });

  // 9. Experimental manual hot-reload of this plugin's own business modules (atomic swap, fail-safe)
  reg("reload", ["POST"], async (request) => {
    const parsed = await readJsonBody(request, BODY_LIMITS.reload);
    if (!parsed.ok) return Response.json({ ok: false, reason: parsed.reason }, { status: parsed.status });
    const bust = `?t=${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      const [nextConfigStore, nextScanner, nextArchiver, nextHealth] = await Promise.all([
        import(pathToFileURL(path.join(LIB_DIR, "config-store.js")).href + bust),
        import(pathToFileURL(path.join(LIB_DIR, "scanner.js")).href + bust),
        import(pathToFileURL(path.join(LIB_DIR, "archiver.js")).href + bust),
        import(pathToFileURL(path.join(LIB_DIR, "health.js")).href + bust)
      ]);
      if (
        typeof nextConfigStore?.readConfig !== "function" ||
        typeof nextScanner?.runFullScan !== "function" ||
        typeof nextArchiver?.previewArchive !== "function" ||
        typeof nextHealth?.runHealthCheck !== "function"
      ) {
        return Response.json({ ok: false, reason: "invalid-module-exports" }, { status: 500 });
      }
      mods.configStore = nextConfigStore;
      mods.scanner = nextScanner;
      mods.archiver = nextArchiver;
      mods.health = nextHealth;
      hostVersion = await readDiskVersion();
      reloadCount += 1;
      lastReloadAt = new Date().toISOString();
      return Response.json({ ok: true, hostVersion, diskVersion: hostVersion, reloadCount, lastReloadAt });
    } catch (err) {
      return Response.json(
        { ok: false, reason: "reload-failed", detail: String(err?.message || err) },
        { status: 500 }
      );
    }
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
    const cfg = (await mods.configStore.readConfig(home)).value;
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
      const cfg = (await mods.configStore.readConfig(home)).value;
      if (cfg.autoArchiveEnabled !== true) return;
      const preview = await mods.archiver.previewArchive(home, {
        minAgeDays: cfg.autoArchiveIdleDays,
        minSizeMB: cfg.autoArchiveMinSizeMB,
        exemptSessions: cfg.exemptSessions,
        limit: cfg.autoArchiveMaxSessions
      });
      if (!preview?.ok || !Array.isArray(preview.items) || preview.items.length === 0) return;
      const run = await mods.archiver.runArchive(home, preview.items, {
        exemptSessions: cfg.exemptSessions,
        workspaceRegistry: getWorkspaceRegistry()
      });
      if (run?.ok && Number(run.movedCount) > 0) {
        lastAutoArchiveLastRunAt = new Date().toISOString();
        logWarn(`[dsh-qingzhou] 自动归档完成：${run.movedCount} 个会话（阈值 ${cfg.autoArchiveIdleDays} 天，仅移动未删除）。`);
      }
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

  ctx.inject(["connection"], (scope) => {
    try {
      // DSH 0.3.0-alpha.1 no longer publishes a `baseDir` Host service. Keep this
      // defensive: if some DSH build still provides one, use it; otherwise hand the
      // resolver DSH_HOME (which it treats as the DSH home directly). `resolveDshHome`
      // also re-derives the home from `<baseDir>/profiles/<profile>` for older hosts.
      const rawBaseDir = resolveOptionalService("baseDir");
      const hostBaseDir = typeof rawBaseDir === "string" && rawBaseDir.length > 0
        ? rawBaseDir
        : (typeof process.env.DSH_HOME === "string" ? process.env.DSH_HOME : "");
      disposeRoutes = registerRoutes(
        scope.connection,
        () => initialConfigStore.resolveDshHome(process.env, { baseDir: hostBaseDir }),
        resolveWorkspaceRegistry,
        logWarn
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
  });
}
