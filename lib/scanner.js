/**
 * On-demand read-only scanner for DSH_HOME sessions, storages, heavy assets and the
 * active profile environment.
 *
 * Strictly READ-ONLY: never creates, modifies, renames, or deletes any file.
 *
 * v1.1.0 (concurrent scan + profile environment attribution):
 *   - `measureTree()` stats files in batches of 32 (was one `await stat()` per file);
 *   - `scanStorages()` walks storage dirs 4 at a time (was fully serial);
 *   - `scanProfileEnvironment()` attributes heavy profile bundles (Computer Use, Office
 *     frame forwarding, Timeline, billion-context, ...) and detects SQLite session
 *     storage (DSH 0.3.x) so the UI can explain where renderer/CPU cost comes from.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const DAY_MS = 86_400_000;
const MB = 1_048_576;
// Bounded parallelism: enough to hide Windows/macOS per-file stat latency without
// flooding the event loop or an antivirus scanner.
const STAT_CONCURRENCY = 32;
const DIR_CONCURRENCY = 4;

/**
 * Best-effort read of a session's human-readable title from DSH's projection caches
 * (`storages/session_projcache/sessions/` then `storages/session_projcache_archive_manager/sessions/`).
 * Strictly read-only.
 */
export async function readSessionTitle(home, sessionId) {
  if (!home || !sessionId || !/^[A-Za-z0-9._-]+$/.test(sessionId)) return "";
  const candidates = [
    path.join(home, "storages", "session_projcache", "sessions", `${sessionId}.json`),
    path.join(home, "sessions-archive", "_projcache", `${sessionId}.json`),
    path.join(home, "storages", "session_projcache_archive_manager", "sessions", `${sessionId}.json`)
  ];
  for (const cacheFile of candidates) {
    try {
      const raw = await readFile(cacheFile, "utf8");
      const doc = JSON.parse(raw);
      const rows = doc?.record?.rows;
      const t = rows?.title?.val || rows?.titleInput?.val?.first?.text || "";
      if (typeof t === "string" && t.trim().length > 0) {
        return t.trim().replace(/\s+/g, " ").slice(0, 80);
      }
    } catch {}
  }
  return "";
}

async function safeReaddir(dir) {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function safeStat(filePath) {
  try {
    return await stat(filePath);
  } catch {
    return null;
  }
}

/**
 * v1.1.0: batched stat walk. Exported so the archiver's index-reconcile can reuse the
 * same size/mtime walk. `statConcurrency` is capped to keep the host responsive.
 */
export async function measureTree(rootDir, maxEntries = 200_000, statConcurrency = STAT_CONCURRENCY) {
  const batchSize = Math.max(1, Math.min(128, Number(statConcurrency) || STAT_CONCURRENCY));
  let files = 0;
  let bytes = 0;
  let latestMtimeMs = 0;
  let truncated = false;
  const stack = [rootDir];

  while (stack.length > 0) {
    const cur = stack.pop();
    const entries = await safeReaddir(cur);
    const filePaths = [];
    for (const ent of entries) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else if (ent.isFile()) {
        files++;
        if (files > maxEntries) {
          truncated = true;
          break;
        }
        filePaths.push(full);
      }
    }
    for (let i = 0; i < filePaths.length; i += batchSize) {
      const batch = filePaths.slice(i, i + batchSize);
      const stats = await Promise.all(batch.map((p) => safeStat(p)));
      for (const st of stats) {
        if (st) {
          bytes += st.size;
          if (st.mtimeMs > latestMtimeMs) latestMtimeMs = st.mtimeMs;
        }
      }
    }
    if (truncated) {
      return { files, bytes, latestMtimeMs, truncated };
    }
  }
  return { files, bytes, latestMtimeMs, truncated };
}

/**
 * Scan `$DSH_HOME/sessions/<workspace>/<sessionId>` (read-only).
 * v1.3.0: uses bounded concurrent `measureTree()` so nested subdirectories are
 * counted and per-session I/O is batched instead of fully serial.
 */
export async function scanSessions(home, nowMs = Date.now()) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return {
      totalCount: 0,
      totalMB: 0,
      buckets: {
        olderThan30d: { count: 0, mb: 0 },
        olderThan14d: { count: 0, mb: 0 },
        olderThan7d: { count: 0, mb: 0 },
        recent7d: { count: 0, mb: 0 },
        sizeGe10MB: { count: 0, mb: 0 },
        sizeGe5MB: { count: 0, mb: 0 },
        sizeGe1MB: { count: 0, mb: 0 }
      },
      topLargest: [],
      items: []
    };
  }
  const sessionsRoot = path.join(home, "sessions");
  const workspaces = await safeReaddir(sessionsRoot);
  const candidates = [];

  for (const ws of workspaces) {
    if (!ws.isDirectory()) continue;
    const wsPath = path.join(sessionsRoot, ws.name);
    const sessions = await safeReaddir(wsPath);
    for (const sess of sessions) {
      if (!sess.isDirectory()) continue;
      candidates.push({ workspace: ws.name, sessionId: sess.name, sessPath: path.join(wsPath, sess.name) });
    }
  }

  const items = [];
  for (let i = 0; i < candidates.length; i += DIR_CONCURRENCY) {
    const batch = candidates.slice(i, i + DIR_CONCURRENCY);
    const measured = await Promise.all(batch.map(async (c) => {
      const stats = await measureTree(c.sessPath, 50_000);
      let mtimeMs = stats.latestMtimeMs;
      if (stats.files === 0 || mtimeMs === 0) {
        const stDir = await safeStat(c.sessPath);
        if (stDir && stDir.mtimeMs > mtimeMs) mtimeMs = stDir.mtimeMs;
      }
      const ageDays = mtimeMs > 0 ? Math.max(0, (nowMs - mtimeMs) / DAY_MS) : 0;
      return {
        workspace: c.workspace,
        sessionId: c.sessionId,
        bytes: stats.bytes,
        mb: +(stats.bytes / MB).toFixed(2),
        fileCount: stats.files,
        mtimeMs: Math.round(mtimeMs),
        ageDays: +ageDays.toFixed(1)
      };
    }));
    items.push(...measured);
  }

  let totalBytes = 0;
  const buckets = {
    olderThan30d: { count: 0, bytes: 0 },
    olderThan14d: { count: 0, bytes: 0 },
    olderThan7d: { count: 0, bytes: 0 },
    recent7d: { count: 0, bytes: 0 },
    sizeGe10MB: { count: 0, bytes: 0 },
    sizeGe5MB: { count: 0, bytes: 0 },
    sizeGe1MB: { count: 0, bytes: 0 }
  };

  for (const it of items) {
    totalBytes += it.bytes;
    if (it.ageDays > 30) { buckets.olderThan30d.count++; buckets.olderThan30d.bytes += it.bytes; }
    if (it.ageDays > 14) { buckets.olderThan14d.count++; buckets.olderThan14d.bytes += it.bytes; }
    if (it.ageDays > 7)  { buckets.olderThan7d.count++;  buckets.olderThan7d.bytes += it.bytes; }
    else                 { buckets.recent7d.count++;     buckets.recent7d.bytes += it.bytes; }
    if (it.bytes >= 10 * MB) { buckets.sizeGe10MB.count++; buckets.sizeGe10MB.bytes += it.bytes; }
    if (it.bytes >= 5 * MB)  { buckets.sizeGe5MB.count++;  buckets.sizeGe5MB.bytes += it.bytes; }
    if (it.bytes >= 1 * MB)  { buckets.sizeGe1MB.count++;  buckets.sizeGe1MB.bytes += it.bytes; }
  }

  const formatBucket = (b) => ({ count: b.count, mb: +(b.bytes / MB).toFixed(1) });
  const topLargest = await Promise.all(
    [...items]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 15)
      .map(async (it) => ({ ...it, title: await readSessionTitle(home, it.sessionId) }))
  );

  return {
    totalCount: items.length,
    totalMB: +(totalBytes / MB).toFixed(1),
    buckets: Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, formatBucket(v)])),
    topLargest,
    items
  };
}

/**
 * Scan `$DSH_HOME/storages/*` (read-only) to surface plugin storage bloat.
 * v1.1.0: storage dirs are measured 4 at a time instead of one after another.
 */
export async function scanStorages(home) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { totalDirs: 0, totalFiles: 0, totalMB: 0, dirs: [] };
  }
  const root = path.join(home, "storages");
  const entries = (await safeReaddir(root)).filter((ent) => ent.isDirectory());
  const dirs = [];

  for (let i = 0; i < entries.length; i += DIR_CONCURRENCY) {
    const batch = entries.slice(i, i + DIR_CONCURRENCY);
    const measured = await Promise.all(batch.map(async (ent) => {
      const stats = await measureTree(path.join(root, ent.name));
      const mb = +(stats.bytes / MB).toFixed(2);
      let severity = "ok";
      if (stats.files >= 20_000 || mb >= 100) severity = "critical";
      else if (stats.files >= 5_000 || mb >= 30) severity = "warn";
      return {
        name: ent.name,
        relPath: `storages/${ent.name}`,
        files: stats.files,
        mb,
        latestMtimeMs: Math.round(stats.latestMtimeMs),
        truncated: stats.truncated,
        severity
      };
    }));
    dirs.push(...measured);
  }

  dirs.sort((a, b) => b.files - a.files || b.mb - a.mb);
  return {
    totalDirs: dirs.length,
    totalFiles: dirs.reduce((s, d) => s + d.files, 0),
    totalMB: +(dirs.reduce((s, d) => s + d.mb, 0)).toFixed(1),
    dirs: dirs.slice(0, 20)
  };
}

/**
 * v1.1.0: known cost-heavy profile bundles. This is attribution only — the scanner never
 * disables or modifies a plugin; it just tells the user which bundles are resident.
 */
export const KNOWN_HEAVY_BUNDLES = Object.freeze([
  { pattern: /dsh-cua(?:-bundle|-windows|-macos)?$/i, label: "Computer Use", reason: "常驻系统窗口追踪与辅助进程" },
  { pattern: /office-frame-forwarding|dsh-frame-forwarding/i, label: "Office 原生帧转发", reason: "原生共享纹理与预览管线" },
  { pattern: /dsh-timeline/i, label: "Timeline 时间线", reason: "任务树与会话进度追踪渲染" },
  { pattern: /billion-context/i, label: "billion-context", reason: "长上下文检索与拦截层" },
  { pattern: /dsh-cost-meter/i, label: "dsh-cost-meter", reason: "费用统计与高频落盘存储" },
  { pattern: /modlens/i, label: "modlens", reason: "模型请求透视与日志采样" },
  { pattern: /dsh-im/i, label: "IM 机器人通道", reason: "长连接心跳与媒体消息桥接" },
  { pattern: /dshmarket/i, label: "dshmarket", reason: "扩展市场聚合索引" },
  { pattern: /dsh-smooth-stream/i, label: "dsh-smooth-stream", reason: "流式输出前端渲染介入（叠加多项 DOM 观察器时易增高样式重算）" },
  { pattern: /dsh-diagram-view/i, label: "dsh-diagram-view", reason: "多图表围栏渲染与画廊缓存" },
  { pattern: /dsh-whale-widget/i, label: "dsh-whale-widget", reason: "页面常驻挂件与动画/定时刷新" },
  { pattern: /voice-input-bundle/i, label: "语音输入", reason: "本地/云端语音识别管线" },
  { pattern: /dsh-bridge-next|dsh-agent-bridge/i, label: "Agents Anywhere 桥接", reason: "本地协议桥接与事件驱动运行时" }
]);

/**
 * Read-only inspection of the active DSH profile bundles and optional SQLite session
 * storage. Respects `DSH_PROFILE_DIR` / `DSH_PROFILE` before falling back to desktop/web.
 */
export async function scanProfileEnvironment(home, env = process.env) {
  const empty = {
    profileName: null,
    totalBundles: 0,
    heavyBundles: [],
    sqliteSessionStoreDetected: false,
    sqliteSignals: []
  };
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) return empty;

  let profileName = null;
  let bundles = [];
  const candidates = [];
  const seenPaths = new Set();
  const addCandidate = (name, pkgPath) => {
    const norm = path.resolve(pkgPath).toLowerCase();
    if (seenPaths.has(norm)) return;
    seenPaths.add(norm);
    candidates.push({ name, pkgPath });
  };
  if (typeof env?.DSH_PROFILE_DIR === "string" && env.DSH_PROFILE_DIR.trim() && path.isAbsolute(env.DSH_PROFILE_DIR.trim())) {
    const pDir = path.resolve(env.DSH_PROFILE_DIR.trim());
    addCandidate(path.basename(pDir), path.join(pDir, "package.json"));
  }
  if (typeof env?.DSH_PROFILE === "string" && env.DSH_PROFILE.trim() && /^[A-Za-z0-9._-]+$/.test(env.DSH_PROFILE.trim())) {
    const pName = env.DSH_PROFILE.trim();
    addCandidate(pName, path.join(home, "profiles", pName, "package.json"));
  }
  for (const fallbackName of ["desktop", "web"]) {
    addCandidate(fallbackName, path.join(home, "profiles", fallbackName, "package.json"));
  }

  for (const c of candidates) {
    try {
      const raw = await readFile(c.pkgPath, "utf8");
      const pkg = JSON.parse(raw);
      const list = Array.isArray(pkg?.dsh?.profile?.bundles) ? pkg.dsh.profile.bundles : [];
      profileName = c.name;
      bundles = list.filter((x) => typeof x === "string");
      break;
    } catch {}
  }

  const heavyBundles = [];
  for (const b of bundles) {
    for (const rule of KNOWN_HEAVY_BUNDLES) {
      if (rule.pattern.test(b)) {
        heavyBundles.push({ id: b, label: rule.label, reason: rule.reason });
        break;
      }
    }
  }

  const sqliteSignals = [];
  if (bundles.some((b) => /session-persistence-sqlite|session-store-sqlite/i.test(b))) {
    sqliteSignals.push("profile bundle 含 SQLite 会话存储");
  }
  for (const rel of ["sessions", "storages"]) {
    const entries = await safeReaddir(path.join(home, rel));
    for (const ent of entries) {
      if (ent.isFile() && /session.*\.(sqlite|sqlite3|db)$/i.test(ent.name) && !/query/i.test(ent.name)) {
        sqliteSignals.push(`${rel}/${ent.name}`);
      } else if (ent.isDirectory() && rel === "storages" && /session/i.test(ent.name) && !/query/i.test(ent.name)) {
        const sub = await safeReaddir(path.join(home, rel, ent.name));
        for (const sEnt of sub) {
          if (sEnt.isFile() && /\.(sqlite|sqlite3|db)$/i.test(sEnt.name)) {
            sqliteSignals.push(`${rel}/${ent.name}/${sEnt.name}`);
          }
        }
      }
    }
  }

  return {
    profileName,
    totalBundles: bundles.length,
    heavyBundles,
    sqliteSessionStoreDetected: sqliteSignals.length > 0,
    sqliteSignals
  };
}

/**
 * Scan heavy top-level folders (attachments, backups, legacy .runtime.bak-*) read-only.
 */
export async function scanHeavyAssets(home) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) return [];
  const entries = await safeReaddir(home);
  const targets = entries.filter(
    (e) => e.isDirectory() && /^(attachments|backups|cache|\.runtime\.bak-|\.runtime\.failed-|\.runtime\.canary-)/i.test(e.name)
  );
  const list = [];
  for (const ent of targets) {
    const full = path.join(home, ent.name);
    const stats = await measureTree(full, 50_000);
    const mb = +(stats.bytes / MB).toFixed(1);
    if (mb >= 10 || stats.files >= 1000) {
      list.push({ name: ent.name, relPath: ent.name, fullPath: full, files: stats.files, mb, truncated: stats.truncated });
    }
  }
  list.sort((a, b) => b.mb - a.mb);
  return list;
}

/**
 * Run a full on-demand read-only health check.
 */
export async function runFullScan(home, nowMs = Date.now()) {
  const t0 = Date.now();
  const [sessionsRaw, storages, heavyAssets, environment] = await Promise.all([
    scanSessions(home, nowMs),
    scanStorages(home),
    scanHeavyAssets(home),
    scanProfileEnvironment(home)
  ]);

  const warnings = [];
  if (sessionsRaw.totalCount >= 500) {
    warnings.push({
      level: sessionsRaw.totalCount >= 1500 ? "critical" : "warn",
      code: "TOO_MANY_SESSIONS",
      message: `sessions/ 中已有 ${sessionsRaw.totalCount} 个会话（其中 30 天前 ${sessionsRaw.buckets.olderThan30d.count} 个），建议冷归档历史会话以减轻侧边栏渲染压力。`
    });
  }
  for (const d of storages.dirs) {
    if (d.severity !== "ok") {
      warnings.push({
        level: d.severity,
        code: "STORAGE_BLOAT",
        target: d.name,
        message: `storages/${d.name} 当前含 ${d.files.toLocaleString()} 个文件（${d.mb} MB）。仅作只读观测提示，请勿直接删除，如需整理请参考对应插件说明。`
      });
    }
  }
  if (environment.sqliteSessionStoreDetected) {
    warnings.push({
      level: "warn",
      code: "SQLITE_SESSION_STORE",
      message: `检测到 SQLite 会话存储（${environment.sqliteSignals.join(", ")}）。DSH 0.3.x SQLite 模式自带闲置会话归档与按需压缩，建议优先使用官方归档，避免与目录冷归档混用。`
    });
  }

  return {
    scannedAt: new Date(nowMs).toISOString(),
    durationMs: Date.now() - t0,
    home,
    sessions: {
      totalCount: sessionsRaw.totalCount,
      totalMB: sessionsRaw.totalMB,
      buckets: sessionsRaw.buckets,
      topLargest: sessionsRaw.topLargest
    },
    storages,
    heavyAssets,
    environment,
    warnings
  };
}
