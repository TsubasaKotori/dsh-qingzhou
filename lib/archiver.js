/**
 * Reversible cold/hot session archiver for dsh-qingzhou.
 *
 * SAFETY CONTRACT:
 *  1. NEVER deletes session data — only moves directories between:
 *     `$DSH_HOME/sessions/<workspace>/<sessionId>`
 *     and
 *     `$DSH_HOME/sessions-archive/<workspace>/<sessionId>`
 *  2. Path traversal guard: workspace and sessionId must be single safe segments,
 *     resolved paths must stay strictly inside sessions/ or sessions-archive/, and
 *     the real path chain must not contain symlinks/junctions (realpath + lstat).
 *  3. Active-session guard: refuses to archive any session whose *files* were
 *     modified within `activeGuardMinutes` (default 10 min) or listed in
 *     `exemptSessions`. Directory mtime alone is NOT trusted: on Windows/NTFS it
 *     does not change when DSH appends to an existing session file.
 *  4. Refuses to overwrite if the destination directory already exists.
 *  5. Write ordering is "move -> registry -> index" with compensating rollbacks:
 *     the sidebar/registry can never hide a session whose files did not move,
 *     and the index can never lose a session whose files already moved.
 */

import { randomBytes } from "node:crypto";
import { cp, lstat, mkdir, readdir, readFile, realpath, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { measureTree, readSessionTitle, scanSessions } from "./scanner.js";
import { STORAGE_SUBDIR } from "./config-store.js";

export const ARCHIVE_DIRNAME = "sessions-archive";
export const ARCHIVE_INDEX_FILENAME = "archive-index.json";
export const DEFAULT_ACTIVE_GUARD_MINUTES = 10;

const ACTIVITY_FILE_BUDGET = 5000;
const MB = 1_048_576;
const ILLEGAL_SEGMENT_CHARS = /[<>:"/\\|?*\u0000-\u001f]/;
// ISO-8601 produced by `new Date().toISOString()`; anything else is replaced with epoch.
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,4})?Z$/;
// A1 (v1.2.0): DSH encodes non-ASCII workspace path segments with `~` escapes
// (e.g. `--C-Users-11592-~U4E0B~U8F7D--`), so `~` must be accepted; everything else
// keeps the M-3 hardening (no separators, no traversal, no trailing dot/space,
// no Windows reserved device names).
const SAFE_SEGMENT_MAX = 255;
const WINDOWS_RESERVED_NAMES = new Set([
  "CON", "PRN", "AUX", "NUL",
  "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
  "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"
]);

export function describeUnsafeSegment(seg) {
  if (typeof seg !== "string" || seg.length === 0) return "empty";
  if (seg.length > SAFE_SEGMENT_MAX) return "too-long";
  if (seg === "." || seg === "..") return "dot-segment";
  if (seg.endsWith(".")) return "trailing-dot";
  if (seg.endsWith(" ")) return "trailing-space";
  const base = seg.toUpperCase().split(".")[0];
  if (WINDOWS_RESERVED_NAMES.has(base)) return "windows-reserved";
  if (ILLEGAL_SEGMENT_CHARS.test(seg)) return "illegal-character";
  return "";
}

export function isSafeSegment(seg) {
  return describeUnsafeSegment(seg) === "";
}

function unsafeSegmentReason(workspace, sessionId) {
  const wsReason = describeUnsafeSegment(workspace);
  if (wsReason) return "workspace:" + wsReason;
  const idReason = describeUnsafeSegment(sessionId);
  if (idReason) return "session:" + idReason;
  return "";
}

function summaryIncrement(summary, key) {
  const safeKey = typeof key === "string" && key.length > 0 ? key.slice(0, 60) : "unknown";
  summary[safeKey] = (summary[safeKey] || 0) + 1;
}

function isInsideRoot(rootDir, targetPath) {
  const normRoot = path.resolve(rootDir).toLowerCase() + path.sep;
  const normTarget = path.resolve(targetPath).toLowerCase();
  return normTarget.startsWith(normRoot);
}

async function nearestExistingPath(targetPath) {
  let cur = path.resolve(targetPath);
  for (;;) {
    try {
      const real = await realpath(cur);
      return { path: cur, real };
    } catch {
      const parent = path.dirname(cur);
      if (parent === cur) return null;
      cur = parent;
    }
  }
}

/**
 * H-1: latest file-level mtime under `dir`, with a hard traversal budget.
 *
 * Windows/NTFS does not refresh a directory's mtime when a process appends to an
 * existing file inside it, so a directory stat is not a reliable liveness probe.
 * This walk stats files only and stops after `budget` visited entries, returning
 * the newest mtime found so far (0 when no readable file exists).
 */
export async function latestFileMtimeMs(dir, budget = 5000) {
  const cap = Math.max(1, Math.floor(Number(budget) || 5000));
  let latest = 0;
  let seen = 0;
  const stack = [dir];
  while (stack.length > 0 && seen < cap) {
    const cur = stack.pop();
    const entries = await readdir(cur, { withFileTypes: true }).catch(() => []);
    for (const ent of entries) {
      seen += 1;
      if (seen > cap) break;
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else if (ent.isFile()) {
        const st = await stat(full).catch(() => null);
        if (st && st.mtimeMs > latest) latest = st.mtimeMs;
      }
    }
  }
  return latest;
}

/**
 * M-3: real-path containment check. Rejects lexical escapes and any existing
 * symlink/junction between `rootDir` and `targetPath`. Missing tail segments are
 * allowed: they will be created as real directories inside the verified root.
 */
export async function assertRealInside(rootDir, targetPath) {
  if (typeof rootDir !== "string" || typeof targetPath !== "string") return false;
  if (!rootDir || !targetPath) return false;
  const rootAbs = path.resolve(rootDir);
  const targetAbs = path.resolve(targetPath);
  const rel = path.relative(rootAbs, targetAbs);
  if (rel !== "" && (rel.startsWith("..") || path.isAbsolute(rel))) return false;

  const rootInfo = await nearestExistingPath(rootAbs);
  if (!rootInfo) return false;
  const realRoot = rootInfo.real;
  if (rootInfo.path !== rootAbs) {
    // Root does not exist yet; it will be created inside the nearest real
    // ancestor. That is acceptable as long as the ancestor itself is real.
    const relRoot = path.relative(rootInfo.path, rootAbs);
    if (relRoot.startsWith("..") || path.isAbsolute(relRoot)) return false;
  }

  let cur = rootAbs;
  for (const part of rel.split(path.sep).filter(Boolean)) {
    cur = path.join(cur, part);
    const st = await lstat(cur).catch(() => null);
    if (!st) break;
    if (st.isSymbolicLink()) return false;
  }

  const targetInfo = await nearestExistingPath(targetAbs);
  if (!targetInfo) return false;
  const realTarget = targetInfo.real.toLowerCase();
  const realRootCmp = realRoot.toLowerCase();
  return realTarget === realRootCmp || realTarget.startsWith(realRootCmp + path.sep);
}

function nonNegativeNumber(value) {
  // Strictly typed: coercion of hostile strings ("9e99…") into huge numbers is
  // exactly what a whitelist must avoid, so only real finite numbers pass.
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

/**
 * M-4: whitelist one archive-index entry. `archive-index.json` is an untrusted
 * file on disk, so anything that is not a well-formed object with safe path
 * segments is dropped and unknown fields never leak into API responses.
 */
export function normalizeEntry(entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
  if (!isSafeSegment(entry.workspace) || !isSafeSegment(entry.sessionId)) return null;
  const title = typeof entry.title === "string"
    ? entry.title.replace(/\s+/g, " ").trim().slice(0, 120)
    : "";
  const archivedAt = typeof entry.archivedAt === "string" && ISO_DATE.test(entry.archivedAt)
    ? entry.archivedAt
    : new Date(0).toISOString();
  return {
    workspace: entry.workspace,
    sessionId: entry.sessionId,
    title,
    projCacheArchived: entry.projCacheArchived === true,
    originWorkspaceId: typeof entry.originWorkspaceId === "string" && entry.originWorkspaceId.length <= 200
      ? entry.originWorkspaceId
      : null,
    wasOfficialArchived: entry.wasOfficialArchived === true,
    bytes: Math.floor(nonNegativeNumber(entry.bytes)),
    mb: nonNegativeNumber(entry.mb),
    originalMtimeMs: Math.floor(nonNegativeNumber(entry.originalMtimeMs)),
    archivedAt
  };
}

export function archiveIndexPath(home) {
  return path.join(home, STORAGE_SUBDIR, ARCHIVE_INDEX_FILENAME);
}

export async function readArchiveIndex(home) {
  try {
    const text = await readFile(archiveIndexPath(home), "utf8");
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && Array.isArray(parsed.entries)) {
      return { version: 1, entries: parsed.entries.map(normalizeEntry).filter(Boolean) };
    }
  } catch {}
  return { version: 1, entries: [] };
}

async function writeArchiveIndex(home, indexDoc) {
  const file = archiveIndexPath(home);
  const dir = path.dirname(file);
  const nonce = randomBytes(6).toString("hex");
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}-${nonce}`;
  await mkdir(dir, { recursive: true });
  // Must never be swallowed: an unindexed move is a user-visible "lost session".
  await writeFileAtomic(tmp, file, `${JSON.stringify(indexDoc, null, 2)}\n`);
}

async function writeFileAtomic(tmp, target, content) {
  try {
    await writeFile(tmp, content, "utf8");
    await rename(tmp, target);
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
}

async function pathExists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function moveDirectorySafe(src, dst) {
  await mkdir(path.dirname(dst), { recursive: true });
  try {
    await rename(src, dst);
  } catch (err) {
    if (err && err.code === "EXDEV") {
      await cp(src, dst, { recursive: true, errorOnExist: true, force: false });
      await rm(src, { recursive: true, force: true });
    } else {
      throw err;
    }
  }
}

async function moveFileSafe(src, dst) {
  await mkdir(path.dirname(dst), { recursive: true });
  try {
    await rename(src, dst);
  } catch (err) {
    if (err && err.code === "EXDEV") {
      await cp(src, dst, { errorOnExist: true, force: false });
      await rm(src, { force: true });
    } else {
      throw err;
    }
  }
}

function projCacheLivePath(home, sessionId) {
  return path.join(home, "storages", "session_projcache", "sessions", `${sessionId}.json`);
}

function projCacheArchivePath(home, sessionId) {
  return path.join(home, ARCHIVE_DIRNAME, "_projcache", `${sessionId}.json`);
}

async function archiveProjCacheIfPresent(home, sessionId) {
  const src = projCacheLivePath(home, sessionId);
  const dst = projCacheArchivePath(home, sessionId);
  if (!(await pathExists(src))) return false;
  if (await pathExists(dst)) return false;
  try {
    await moveFileSafe(src, dst);
    return true;
  } catch {
    return false;
  }
}

async function restoreProjCacheIfPresent(home, sessionId) {
  const src = projCacheArchivePath(home, sessionId);
  const dst = projCacheLivePath(home, sessionId);
  if (!(await pathExists(src))) return false;
  if (await pathExists(dst)) return false;
  try {
    await moveFileSafe(src, dst);
    return true;
  } catch {
    return false;
  }
}

/**
 * Use DSH's official `workspaceRegistry` service (when running inside Host)
 * to cleanly detach a session from sidebar workspace lists & official archive list
 * so no ghost entries remain in `workspace.json` or live memory.
 *
 * H-2: registry *call* failures are re-thrown (with the partial metadata attached
 * as `err.workspaceMeta`) so callers can compensate. Only "no registry" and
 * "session not found" are reported as a non-detached result.
 */
async function detachFromWorkspaceRegistry(workspaceRegistry, sessionId) {
  const meta = {
    originWorkspaceId: null,
    wasOfficialArchived: false,
    detachedFromSidebar: false,
    removedFromOfficialArchive: false,
    detached: false,
    reason: null
  };
  if (!workspaceRegistry) {
    meta.reason = "no-registry";
    return meta;
  }
  try {
    const workspaces = typeof workspaceRegistry.list === "function" ? workspaceRegistry.list() : [];
    if (!Array.isArray(workspaces)) throw new Error("workspace-registry-list-invalid");
    let found = false;
    for (const ws of workspaces) {
      if (!ws || !Array.isArray(ws.sessionIds)) continue;
      if (!ws.sessionIds.includes(sessionId)) continue;
      found = true;
      if (!meta.originWorkspaceId) meta.originWorkspaceId = String(ws.id);
      if (typeof ws.detachSession === "function") {
        await ws.detachSession(sessionId);
        meta.detachedFromSidebar = true;
      }
    }
    const archived = Array.isArray(workspaceRegistry.archivedSessionIds) ? workspaceRegistry.archivedSessionIds : [];
    if (archived.includes(sessionId)) {
      found = true;
      meta.wasOfficialArchived = true;
      if (typeof workspaceRegistry.unarchiveSession === "function") {
        await workspaceRegistry.unarchiveSession(sessionId);
        meta.removedFromOfficialArchive = true;
      }
    }
    meta.detached = meta.detachedFromSidebar || meta.removedFromOfficialArchive;
    if (!meta.detached) meta.reason = found ? "no-op" : "not-found";
    return meta;
  } catch (err) {
    const wrapped = err instanceof Error ? err : new Error(String(err));
    wrapped.workspaceMeta = meta;
    throw wrapped;
  }
}

// A3 (v1.2.0): the official `archiveSession` option shape is a compatibility sentinel —
// 0.3.0-alpha.1 takes `{ stopActivity: true }`; later builds may take an activity enum.
// Try the known shapes in order and keep the best-effort contract (never throw).
const SESSION_ARCHIVE_OPTION_VARIANTS = Object.freeze([
  { stopActivity: true },
  { activity: "stop" },
  { stopActivity: true, activity: "stop" }
]);

async function rearchiveSessionBestEffort(workspaceRegistry, sessionId) {
  for (const options of SESSION_ARCHIVE_OPTION_VARIANTS) {
    try {
      await workspaceRegistry.archiveSession(sessionId, options);
      return true;
    } catch {}
  }
  return false;
}

/**
 * Re-attach a restored session back into its original DSH workspace via official API.
 *
 * H-2: a missing/failing `attachSession` is a real failure (the session would be
 * live-but-invisible) and is re-thrown so `restoreArchive` can roll the move back.
 * Re-archiving is a best-effort follow-up: failing it only loses the official
 * "archived" flag, never data visibility.
 */
async function attachToWorkspaceRegistry(workspaceRegistry, entry) {
  const result = { attached: false, rearchived: false };
  if (!workspaceRegistry || !entry?.sessionId) return result;
  const sessionId = entry.sessionId;
  if (entry.originWorkspaceId) {
    if (typeof workspaceRegistry.get !== "function") throw new Error("workspace-registry-get-unavailable");
    const ws = workspaceRegistry.get(entry.originWorkspaceId);
    if (!ws || typeof ws.attachSession !== "function") {
      throw new Error(`workspace-unavailable:${String(entry.originWorkspaceId).slice(0, 120)}`);
    }
    await ws.attachSession(sessionId);
    result.attached = true;
  }
  if (entry.wasOfficialArchived === true && typeof workspaceRegistry.archiveSession === "function") {
    result.rearchived = await rearchiveSessionBestEffort(workspaceRegistry, sessionId);
  }
  return result;
}

/**
 * Read the official archived-session heuristic source: `storages/workspace.json`.
 * Only used by `reconcileArchive` to restore `wasOfficialArchived` truth.
 */
async function readOfficialArchivedSessionIds(home) {
  const ids = new Set();
  try {
    const raw = await readFile(path.join(home, "storages", "workspace.json"), "utf8");
    const doc = JSON.parse(raw);
    const collect = (value) => {
      if (!Array.isArray(value)) return;
      for (const id of value) {
        if (typeof id === "string" && id.length > 0 && id.length <= 255) ids.add(id);
      }
    };
    // A3 (v1.2.0): probe every archived-id container the official store has used
    // across 0.3.x builds instead of only `archivedSessionIds`.
    const collectShapes = (node) => {
      if (!node || typeof node !== "object") return;
      collect(node.archivedSessionIds);
      collect(node.archivedSessions);
      collect(node.archivedSessionKeys);
      if (Array.isArray(node.workspaces)) {
        for (const ws of node.workspaces) {
          collect(ws?.archivedSessionIds);
          collect(ws?.archivedSessions);
        }
      }
    };
    if (doc && typeof doc === "object" && !Array.isArray(doc)) {
      collectShapes(doc);
      // DSH 0.3 domain-storage layout: { unit, global: { archivedSessionIds }, tables: { workspaces } }
      collectShapes(doc.global);
      collectShapes(doc.workspace);
      collectShapes(doc.state);
      collectShapes(doc.storages);
      if (doc.tables && typeof doc.tables.workspaces === "object" && doc.tables.workspaces !== null) {
        for (const ws of Object.values(doc.tables.workspaces)) {
          collectShapes(ws);
        }
      }
    }
  } catch {}
  return ids;
}

/**
 * Dry-run preview of sessions matching archive rules.
 */
export async function previewArchive(home, options = {}, nowMs = Date.now()) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", matchedCount: 0, selectedCount: 0, totalMB: 0, skipped: { active: 0, exempt: 0, invalid: 0 }, invalidCount: 0, invalidSample: [], items: [], previewSample: [] };
  }
  const minAgeDays = Math.max(0, Number(options.minAgeDays ?? 30) || 0);
  const minSizeMB = Math.max(0, Number(options.minSizeMB ?? 0) || 0);
  const workspaceFilter = typeof options.workspace === "string" ? options.workspace.trim() : "";
  const activeGuardMinutes = Math.max(1, Number(options.activeGuardMinutes ?? DEFAULT_ACTIVE_GUARD_MINUTES) || DEFAULT_ACTIVE_GUARD_MINUTES);
  const exemptSet = new Set(Array.isArray(options.exemptSessions) ? options.exemptSessions : []);
  const exemptWsSet = new Set(
    Array.isArray(options.exemptWorkspaces)
      ? options.exemptWorkspaces.map((w) => (typeof w === "string" ? w.trim() : "")).filter(Boolean)
      : []
  );
  const maxItems = Math.max(1, Math.min(5000, Number(options.limit ?? 2000) || 2000));
  const isSessionActive = typeof options.isSessionActive === "function" ? options.isSessionActive : null;

  const scan = await scanSessions(home, nowMs);
  const activeCutoffMs = nowMs - activeGuardMinutes * 60_000;

  const candidates = [];
  const skipped = { active: 0, exempt: 0, invalid: 0 };
  const invalidSample = [];

  for (const it of scan.items) {
    // A1: preview and execution must agree — unsafe segments are reported here
    // instead of failing later, one session at a time, during archive/run.
    const segmentReason = unsafeSegmentReason(it.workspace, it.sessionId);
    if (segmentReason) {
      skipped.invalid++;
      if (invalidSample.length < 20) invalidSample.push({ workspace: it.workspace, sessionId: it.sessionId, reason: segmentReason });
      continue;
    }
    if (workspaceFilter && it.workspace !== workspaceFilter) continue;
    if (exemptSet.has(it.sessionId) || exemptWsSet.has(it.workspace)) {
      skipped.exempt++;
      continue;
    }
    if (it.mtimeMs > activeCutoffMs) {
      skipped.active++;
      continue;
    }
    if (isSessionActive) {
      let liveActive = false;
      try { liveActive = Boolean(await isSessionActive(it.sessionId)); } catch { liveActive = true; }
      if (liveActive) {
        skipped.active++;
        continue;
      }
    }
    if (it.ageDays < minAgeDays) continue;
    if (it.mb < minSizeMB) continue;
    candidates.push(it);
  }

  candidates.sort((a, b) => b.ageDays - a.ageDays || b.bytes - a.bytes);
  const selected = candidates.slice(0, maxItems);
  const totalBytes = selected.reduce((s, x) => s + x.bytes, 0);

  // Enrich top 50 preview items with human-readable titles for UI review before archiving
  const previewSample = await Promise.all(
    selected.slice(0, 50).map(async (it) => ({
      ...it,
      title: await readSessionTitle(home, it.sessionId)
    }))
  );

  return {
    ok: true,
    matchedCount: candidates.length,
    selectedCount: selected.length,
    totalMB: +(totalBytes / MB).toFixed(1),
    skipped,
    invalidCount: skipped.invalid,
    invalidSample,
    items: selected,
    previewSample
  };
}

/**
 * Execute reversible move from `sessions/` -> `sessions-archive/`.
 *
 * Order per session: validate -> move -> registry detach -> index append.
 * A detach/index failure rolls the move back so the registry can never hide a
 * session whose files are still live (and vice versa).
 */
export async function runArchive(home, items, options = {}, nowMs = Date.now()) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", moved: 0, failed: [] };
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, reason: "no-items", moved: 0, failed: [] };
  }
  const activeGuardMinutes = Math.max(1, Number(options.activeGuardMinutes ?? DEFAULT_ACTIVE_GUARD_MINUTES) || DEFAULT_ACTIVE_GUARD_MINUTES);
  const activeCutoffMs = nowMs - activeGuardMinutes * 60_000;
  const exemptSet = new Set(Array.isArray(options.exemptSessions) ? options.exemptSessions : []);
  const exemptWsSet = new Set(
    Array.isArray(options.exemptWorkspaces)
      ? options.exemptWorkspaces.map((w) => (typeof w === "string" ? w.trim() : "")).filter(Boolean)
      : []
  );
  const isSessionActive = typeof options.isSessionActive === "function" ? options.isSessionActive : null;

  const sessionsRoot = path.join(home, "sessions");
  const archiveRoot = path.join(home, ARCHIVE_DIRNAME);
  const index = await readArchiveIndex(home);
  const existingKeys = new Set(index.entries.map((e) => `${e.workspace}/${e.sessionId}`));

  const moved = [];
  const failed = [];

  for (const raw of items) {
    const workspace = raw?.workspace;
    const sessionId = raw?.sessionId;
    if (!isSafeSegment(workspace) || !isSafeSegment(sessionId)) {
      failed.push({ workspace, sessionId, reason: "invalid-segment" });
      continue;
    }
    if (exemptSet.has(sessionId)) {
      failed.push({ workspace, sessionId, reason: "exempt" });
      continue;
    }
    if (exemptWsSet.has(workspace)) {
      failed.push({ workspace, sessionId, reason: "workspace-exempt" });
      continue;
    }
    const src = path.join(sessionsRoot, workspace, sessionId);
    const dst = path.join(archiveRoot, workspace, sessionId);
    if (!isInsideRoot(sessionsRoot, src) || !isInsideRoot(archiveRoot, dst)) {
      failed.push({ workspace, sessionId, reason: "path-escape" });
      continue;
    }
    // M-3: lexical checks are not enough — verify the real path chain has no
    // symlink/junction between DSH roots and the directories we are about to move.
    const dstParent = path.dirname(dst);
    if (!(await assertRealInside(sessionsRoot, src)) || !(await assertRealInside(archiveRoot, dstParent))) {
      failed.push({ workspace, sessionId, reason: "path-escape" });
      continue;
    }
    if (!(await pathExists(src))) {
      failed.push({ workspace, sessionId, reason: "not-found" });
      continue;
    }
    if (await pathExists(dst)) {
      failed.push({ workspace, sessionId, reason: "already-archived" });
      continue;
    }

    // v1.3.0: query DSH runtime (open in-memory sessions + workspace/session-activity)
    // before moving, so an open-but-idle (>10 min) session is never moved out from under DSH.
    if (isSessionActive) {
      let liveActive = false;
      try { liveActive = Boolean(await isSessionActive(sessionId)); } catch { liveActive = true; }
      if (liveActive) {
        failed.push({ workspace, sessionId, reason: "active-session-runtime" });
        continue;
      }
    }

    // H-1 + v1.3.0: measure real size and file-level mtime directly from disk
    // right before moving — never trust client-supplied bytes/mb/mtimeMs.
    const dirStat = await stat(src).catch(() => null);
    const diskStats = await measureTree(src, ACTIVITY_FILE_BUDGET);
    const observedMtimeMs = Math.max(diskStats.latestMtimeMs, dirStat?.mtimeMs || 0);
    if (observedMtimeMs > activeCutoffMs) {
      failed.push({ workspace, sessionId, reason: "active-session-guard" });
      continue;
    }

    const key = `${workspace}/${sessionId}`;
    const archivedAt = new Date(nowMs).toISOString();
    try {
      await moveDirectorySafe(src, dst);
    } catch (err) {
      failed.push({ workspace, sessionId, reason: err?.code || "move-failed" });
      continue;
    }

    let wsMeta;
    try {
      wsMeta = await detachFromWorkspaceRegistry(options.workspaceRegistry, sessionId);
    } catch (err) {
      // Compensate: put the files back, then best-effort re-attach whatever the
      // registry call managed to detach before failing.
      await moveDirectorySafe(dst, src).catch(() => {});
      const partial = err?.workspaceMeta;
      if (partial && options.workspaceRegistry) {
        try {
          await attachToWorkspaceRegistry(options.workspaceRegistry, {
            sessionId,
            originWorkspaceId: partial.originWorkspaceId,
            wasOfficialArchived: partial.wasOfficialArchived
          });
        } catch {}
      }
      failed.push({ workspace, sessionId, reason: "registry-detach-failed" });
      if (moved.length > 0) {
        try { await writeArchiveIndex(home, index); } catch {}
      }
      return {
        ok: false,
        reason: "registry-detach-failed",
        moved,
        movedCount: moved.length,
        failedCount: failed.length,
        failed,
        detail: String(err?.message || err)
      };
    }

    const projCacheMoved = await archiveProjCacheIfPresent(home, sessionId);
    const diskTitle = await readSessionTitle(home, sessionId);
    const fallbackTitle = diskTitle || (typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 120) : "");
    const entry = normalizeEntry({
      workspace,
      sessionId,
      title: fallbackTitle,
      projCacheArchived: projCacheMoved,
      originWorkspaceId: wsMeta.originWorkspaceId,
      wasOfficialArchived: wsMeta.wasOfficialArchived,
      bytes: diskStats.bytes,
      mb: +(diskStats.bytes / MB).toFixed(2),
      originalMtimeMs: Math.round(observedMtimeMs),
      archivedAt
    });
    if (!entry) {
      await moveDirectorySafe(dst, src).catch(() => {});
      if (projCacheMoved) await restoreProjCacheIfPresent(home, sessionId);
      if (options.workspaceRegistry && (wsMeta.detachedFromSidebar || wsMeta.removedFromOfficialArchive)) {
        try {
          await attachToWorkspaceRegistry(options.workspaceRegistry, {
            sessionId,
            originWorkspaceId: wsMeta.originWorkspaceId,
            wasOfficialArchived: wsMeta.wasOfficialArchived
          });
        } catch {}
      }
      failed.push({ workspace, sessionId, reason: "invalid-entry" });
      continue;
    }
    if (!existingKeys.has(key)) {
      index.entries.push(entry);
      existingKeys.add(key);
    }
    moved.push(entry);
  }

  if (moved.length > 0) {
    try {
      await writeArchiveIndex(home, index);
    } catch (err) {
      // The index is the only UI-visible record of the move: roll every moved
      // directory back instead of leaving sessions archived-but-unindexed.
      const rolledBack = [];
      for (const entry of moved) {
        const liveDir = path.join(sessionsRoot, entry.workspace, entry.sessionId);
        const archivedDir = path.join(archiveRoot, entry.workspace, entry.sessionId);
        const restored = await moveDirectorySafe(archivedDir, liveDir).then(() => true).catch(() => false);
        if (!restored) continue;
        // The move went back to live, so the proj cache must go back too.
        await restoreProjCacheIfPresent(home, entry.sessionId);
        if (options.workspaceRegistry) {
          try { await attachToWorkspaceRegistry(options.workspaceRegistry, entry); } catch {}
        }
        rolledBack.push(entry);
      }
      return {
        ok: false,
        reason: "index-write-failed",
        moved,
        rolledBack,
        movedCount: moved.length,
        failedCount: failed.length,
        failed,
        detail: String(err?.message || err)
      };
    }
  }

  const failureSummary = {};
  for (const it of failed) summaryIncrement(failureSummary, it?.reason || "unknown");
  return { ok: true, movedCount: moved.length, failedCount: failed.length, moved, failed, failureSummary };
}

/**
 * List & search archived sessions offline (without touching DSH sidebar).
 * Enriches returned entries with readable titles from `session_projcache` when missing.
 */
export async function listArchive(home, query = "") {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", totalCount: 0, matchedCount: 0, totalMB: 0, entries: [] };
  }
  const index = await readArchiveIndex(home);
  const needle = String(query || "").trim().toLowerCase();
  const asText = (value) => (typeof value === "string" ? value : "");

  // If searching, enrich titles on the fly for entries missing title (capped to keep fast)
  let pool = index.entries;
  if (needle) {
    const matched = [];
    for (const e of pool) {
      let title = asText(e.title);
      if (!title) title = await readSessionTitle(home, e.sessionId);
      const hit =
        asText(e.sessionId).toLowerCase().includes(needle) ||
        asText(e.workspace).toLowerCase().includes(needle) ||
        asText(title).toLowerCase().includes(needle) ||
        asText(e.archivedAt).toLowerCase().includes(needle);
      if (hit) matched.push(title && !e.title ? { ...e, title } : e);
    }
    pool = matched;
  }

  const totalBytes = pool.reduce((s, e) => s + (Number(e.bytes) || 0), 0);
  const pageRaw = [...pool].reverse().slice(0, 100);
  const entries = await Promise.all(
    pageRaw.map(async (e) => {
      if (e.title) return e;
      const t = await readSessionTitle(home, e.sessionId);
      return t ? { ...e, title: t } : e;
    })
  );

  return {
    ok: true,
    totalCount: index.entries.length,
    matchedCount: pool.length,
    totalMB: +(totalBytes / MB).toFixed(1),
    entries
  };
}

/**
 * Restore archived sessions back to `$DSH_HOME/sessions/<workspace>/<sessionId>`,
 * restoring both `session_projcache` and official `workspaceRegistry` attachment.
 *
 * H-2: order is move -> attach -> index removal. When the registry attach fails
 * the directory is moved back to the archive, so a restored-but-invisible ghost
 * session can never be produced.
 */
export async function restoreArchive(home, items, options = {}) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", restoredCount: 0, failed: [] };
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, reason: "no-items", restoredCount: 0, failed: [] };
  }
  const sessionsRoot = path.join(home, "sessions");
  const archiveRoot = path.join(home, ARCHIVE_DIRNAME);
  const index = await readArchiveIndex(home);
  const indexMap = new Map(index.entries.map((e) => [`${e.workspace}/${e.sessionId}`, e]));

  const restored = [];
  const failed = [];
  const restoredKeys = new Set();

  const persistIndexRemovals = async () => {
    if (restoredKeys.size === 0) return;
    index.entries = index.entries.filter((e) => !restoredKeys.has(`${e.workspace}/${e.sessionId}`));
    // Must throw to the caller: a stale index would re-list a live session.
    await writeArchiveIndex(home, index);
  };

  for (const raw of items) {
    const workspace = raw?.workspace;
    const sessionId = raw?.sessionId;
    if (!isSafeSegment(workspace) || !isSafeSegment(sessionId)) {
      failed.push({ workspace, sessionId, reason: "invalid-segment" });
      continue;
    }
    const src = path.join(archiveRoot, workspace, sessionId);
    const dst = path.join(sessionsRoot, workspace, sessionId);
    if (!isInsideRoot(archiveRoot, src) || !isInsideRoot(sessionsRoot, dst)) {
      failed.push({ workspace, sessionId, reason: "path-escape" });
      continue;
    }
    const dstParent = path.dirname(dst);
    if (!(await assertRealInside(archiveRoot, src)) || !(await assertRealInside(sessionsRoot, dstParent))) {
      failed.push({ workspace, sessionId, reason: "path-escape" });
      continue;
    }
    if (!(await pathExists(src))) {
      failed.push({ workspace, sessionId, reason: "archive-not-found" });
      continue;
    }
    if (await pathExists(dst)) {
      failed.push({ workspace, sessionId, reason: "destination-exists" });
      continue;
    }
    try {
      await moveDirectorySafe(src, dst);
    } catch (err) {
      failed.push({ workspace, sessionId, reason: err?.code || "restore-failed" });
      continue;
    }
    await restoreProjCacheIfPresent(home, sessionId);
    const indexed = indexMap.get(`${workspace}/${sessionId}`) || normalizeEntry({ workspace, sessionId });
    try {
      await attachToWorkspaceRegistry(options.workspaceRegistry, indexed);
    } catch (err) {
      await moveDirectorySafe(dst, src).catch(() => {});
      await archiveProjCacheIfPresent(home, sessionId);
      failed.push({ workspace, sessionId, reason: "registry-attach-failed" });
      await persistIndexRemovals();
      return {
        ok: false,
        reason: "registry-attach-failed",
        restored,
        restoredCount: restored.length,
        failedCount: failed.length,
        failed,
        detail: String(err?.message || err)
      };
    }
    restoredKeys.add(`${workspace}/${sessionId}`);
    restored.push({ workspace, sessionId });
  }

  await persistIndexRemovals();

  return {
    ok: true,
    restoredCount: restored.length,
    failedCount: failed.length,
    restored,
    failed
  };
}

/**
 * Rebuild `archive-index.json` from the on-disk `sessions-archive/` tree.
 *
 * Self-healing for H-2 index loss/corruption: every archived directory becomes
 * an entry again (whitelisted through `normalizeEntry`), titles/projcache state
 * are re-derived, and `wasOfficialArchived` is reconstructed from
 * `storages/workspace.json`'s `archivedSessionIds` (the best available heuristic).
 */
export async function reconcileArchive(home, _options = {}) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", rebuilt: false, count: 0 };
  }
  const archiveRoot = path.join(home, ARCHIVE_DIRNAME);
  const previous = await readArchiveIndex(home);
  const previousMap = new Map(previous.entries.map((e) => [`${e.workspace}/${e.sessionId}`, e]));
  const officialArchived = await readOfficialArchivedSessionIds(home);
  const entries = [];

  const workspaces = await readdir(archiveRoot, { withFileTypes: true }).catch(() => []);
  for (const ws of workspaces) {
    if (!ws.isDirectory() || !isSafeSegment(ws.name) || ws.name === "_projcache") continue;
    const wsPath = path.join(archiveRoot, ws.name);
    if (!(await assertRealInside(archiveRoot, wsPath))) continue;
    const sessions = await readdir(wsPath, { withFileTypes: true }).catch(() => []);
    for (const sess of sessions) {
      if (!sess.isDirectory() || !isSafeSegment(sess.name)) continue;
      const sessPath = path.join(wsPath, sess.name);
      if (!(await assertRealInside(archiveRoot, sessPath))) continue;
      const key = `${ws.name}/${sess.name}`;
      const prev = previousMap.get(key) || null;
      const stats = await measureTree(sessPath, ACTIVITY_FILE_BUDGET);
      const projCacheArchived = await pathExists(projCacheArchivePath(home, sess.name));
      const title = prev?.title || (await readSessionTitle(home, sess.name));
      const mb = prev && typeof prev.mb === "number" && prev.mb > 0
        ? prev.mb
        : +(stats.bytes / MB).toFixed(2);
      const entry = normalizeEntry({
        workspace: ws.name,
        sessionId: sess.name,
        title,
        projCacheArchived,
        originWorkspaceId: prev?.originWorkspaceId ?? null,
        wasOfficialArchived: officialArchived.has(sess.name),
        bytes: prev?.bytes || stats.bytes,
        mb,
        originalMtimeMs: prev?.originalMtimeMs || Math.round(stats.latestMtimeMs),
        archivedAt: prev?.archivedAt || new Date().toISOString()
      });
      if (entry) entries.push(entry);
    }
  }

  // Must throw to the caller on failure (never swallow): the route reports a 500
  // instead of claiming a successful rebuild.
  await writeArchiveIndex(home, { version: 1, entries });
  return { ok: true, rebuilt: true, count: entries.length };
}

/**
 * Reversibly clean up leftover ghost references for already-archived sessions:
 *  1. Moves leftover `storages/session_projcache/sessions/<id>.json` -> `sessions-archive/_projcache/`;
 *  2. Detaches ghost session IDs from DSH's live `workspaceRegistry` (sidebar & archivedSessionIds)
 *     via official API while recording original workspace metadata for 1-click restore.
 */
export async function syncArchiveCache(home, options = {}) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", migrated: 0, detachedFromSidebar: 0, removedFromOfficialArchive: 0, skipped: 0 };
  }
  const index = await readArchiveIndex(home);
  let movedCount = 0;
  let titlesEnriched = 0;
  let detachedFromSidebar = 0;
  let removedFromOfficialArchive = 0;
  let dirty = false;

  for (const entry of index.entries) {
    if (!isSafeSegment(entry?.sessionId)) continue;
    if (!entry.title) {
      const t = await readSessionTitle(home, entry.sessionId);
      if (t) {
        entry.title = t;
        titlesEnriched++;
        dirty = true;
      }
    }
    const moved = await archiveProjCacheIfPresent(home, entry.sessionId);
    if (moved) {
      entry.projCacheArchived = true;
      movedCount++;
      dirty = true;
    }
    if (options.workspaceRegistry) {
      // Throws on real registry failure: "sync-cache ok" must not lie about it.
      const wsMeta = await detachFromWorkspaceRegistry(options.workspaceRegistry, entry.sessionId);
      if (wsMeta.originWorkspaceId && !entry.originWorkspaceId) {
        entry.originWorkspaceId = wsMeta.originWorkspaceId;
        dirty = true;
      }
      if (wsMeta.wasOfficialArchived && !entry.wasOfficialArchived) {
        entry.wasOfficialArchived = true;
        dirty = true;
      }
      if (wsMeta.detachedFromSidebar) detachedFromSidebar++;
      if (wsMeta.removedFromOfficialArchive) removedFromOfficialArchive++;
    }
  }

  if (dirty) {
    await writeArchiveIndex(home, index);
  }

  return {
    ok: true,
    checkedCount: index.entries.length,
    movedCount,
    titlesEnriched,
    detachedFromSidebar,
    removedFromOfficialArchive,
    workspaceRegistryAvailable: !!options.workspaceRegistry
  };
}
