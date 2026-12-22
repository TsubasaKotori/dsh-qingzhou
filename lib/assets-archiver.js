/**
 * Reversible cold archiver for safe DSH attachment & blob cache directories (v1.6.0).
 *
 * SAFETY CONTRACT:
 *  1. Strictly limited to three immutable/cacheable roots:
 *       - `attachments/v1/objects`  (content-addressed attachment blobs)
 *       - `cache/attachments`       (attachment preview cache)
 *       - `cache/v1`                (general DSH v1 blob cache)
 *     NEVER touches plugin runtime state directories (e.g. `cache/antigravity-acp/`),
 *     `sessions/`, `storages/`, or `profiles/`.
 *  2. NEVER deletes files — only moves between `$DSH_HOME/<relPath>` and
 *     `$DSH_HOME/sessions-archive/_assets/<relPath>`, with an atomic index at
 *     `$DSH_HOME/sessions-archive/assets-index.json` and 1-click restore.
 *  3. Enforces lexical + realpath containment (`assertRealInside`), rejects symlinks,
 *     skips files modified within `activeGuardMinutes` (default 10 min), refuses to
 *     overwrite existing destinations, and rolls back moves if the index write fails.
 */

import { randomBytes } from "node:crypto";
import { cp, lstat, mkdir, readdir, readFile, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ARCHIVE_DIRNAME, DEFAULT_ACTIVE_GUARD_MINUTES, assertRealInside, isSafeSegment } from "./archiver.js";

export const ASSETS_ARCHIVE_SUBDIR = "_assets";
export const ASSETS_INDEX_FILENAME = "assets-index.json";

export const ASSET_ROOTS = Object.freeze([
  Object.freeze({ prefix: "attachments/v1/objects", category: "attachments", label: "attachments/v1/objects" }),
  Object.freeze({ prefix: "cache/attachments", category: "cache", label: "cache/attachments" }),
  Object.freeze({ prefix: "cache/v1", category: "cache", label: "cache/v1" })
]);

const MB = 1_048_576;
const KB = 1024;
const WALK_FILE_BUDGET = 25_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,4})?Z$/;

function normalizeRel(relPath) {
  if (typeof relPath !== "string") return "";
  return relPath.trim().replace(/\\/g, "/").replace(/\/+/g, "/");
}

export function categoryForAssetRelPath(relPath) {
  const norm = normalizeRel(relPath);
  for (const r of ASSET_ROOTS) {
    if (norm.startsWith(r.prefix + "/") && norm.length > r.prefix.length + 1) {
      return r.category;
    }
  }
  return "";
}

export function isSafeAssetRelPath(relPath) {
  const norm = normalizeRel(relPath);
  if (!norm || norm.startsWith("/") || norm.endsWith("/") || norm.includes("\0")) return false;
  if (!categoryForAssetRelPath(norm)) return false;
  const segs = norm.split("/");
  if (segs.length < 3 || segs.length > 16) return false;
  for (const seg of segs) {
    if (!isSafeSegment(seg)) return false;
  }
  return true;
}

async function pathExists(p) {
  try {
    await lstat(p);
    return true;
  } catch {
    return false;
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

export function assetsArchiveRoot(home) {
  return path.join(home, ARCHIVE_DIRNAME, ASSETS_ARCHIVE_SUBDIR);
}

export function assetsIndexPath(home) {
  return path.join(home, ARCHIVE_DIRNAME, ASSETS_INDEX_FILENAME);
}

function sanitizeAssetEntry(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const relPath = normalizeRel(raw.relPath);
  if (!isSafeAssetRelPath(relPath)) return null;
  const bytes = Number.isFinite(Number(raw.bytes)) && Number(raw.bytes) >= 0 ? Math.floor(Number(raw.bytes)) : 0;
  const originalMtimeMs = Number.isFinite(Number(raw.originalMtimeMs)) && Number(raw.originalMtimeMs) >= 0
    ? Math.floor(Number(raw.originalMtimeMs))
    : 0;
  const archivedAt = typeof raw.archivedAt === "string" && ISO_DATE.test(raw.archivedAt)
    ? raw.archivedAt
    : new Date(0).toISOString();
  return {
    relPath,
    category: categoryForAssetRelPath(relPath),
    bytes,
    mb: +(bytes / MB).toFixed(2),
    originalMtimeMs,
    archivedAt
  };
}

export async function readAssetsIndex(home) {
  const file = assetsIndexPath(home);
  try {
    const raw = await readFile(file, "utf8");
    const parsed = JSON.parse(raw);
    const entries = Array.isArray(parsed?.entries)
      ? parsed.entries.map(sanitizeAssetEntry).filter(Boolean)
      : [];
    return { version: 1, entries };
  } catch {
    return { version: 1, entries: [] };
  }
}

async function writeAssetsIndex(home, index) {
  const file = assetsIndexPath(home);
  const nonce = randomBytes(6).toString("hex");
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}-${nonce}`;
  await mkdir(path.dirname(file), { recursive: true });
  const clean = {
    version: 1,
    updatedAt: new Date().toISOString(),
    entries: (Array.isArray(index?.entries) ? index.entries : []).map(sanitizeAssetEntry).filter(Boolean)
  };
  try {
    await writeFile(tmp, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
    await rename(tmp, file);
    return clean;
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
}

async function walkRootFiles(home, rootDef, budgetState) {
  const rootAbs = path.join(home, ...rootDef.prefix.split("/"));
  if (!(await pathExists(rootAbs))) return [];
  if (!(await assertRealInside(home, rootAbs))) return [];

  const found = [];
  const stack = [{ abs: rootAbs, rel: rootDef.prefix }];

  while (stack.length > 0 && budgetState.seen < WALK_FILE_BUDGET) {
    const cur = stack.pop();
    const entries = await readdir(cur.abs, { withFileTypes: true }).catch(() => []);
    for (const ent of entries) {
      if (budgetState.seen >= WALK_FILE_BUDGET) {
        budgetState.truncated = true;
        break;
      }
      if (!isSafeSegment(ent.name)) continue;
      if (ent.isSymbolicLink()) continue;
      const abs = path.join(cur.abs, ent.name);
      const rel = `${cur.rel}/${ent.name}`;
      if (ent.isDirectory()) {
        stack.push({ abs, rel });
      } else if (ent.isFile()) {
        budgetState.seen += 1;
        const st = await stat(abs).catch(() => null);
        if (!st || !st.isFile()) continue;
        found.push({
          relPath: rel,
          category: rootDef.category,
          bytes: st.size,
          kb: +(st.size / KB).toFixed(1),
          mb: +(st.size / MB).toFixed(2),
          mtimeMs: Math.round(st.mtimeMs)
        });
      }
    }
  }
  return found;
}

/**
 * Dry-run preview of safe archivable files under `attachments/v1/objects`,
 * `cache/attachments`, and `cache/v1`. Purely read-only.
 */
export async function previewAssetArchive(home, options = {}, nowMs = Date.now()) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", items: [] };
  }
  const scope = options.scope === "attachments" || options.scope === "cache" ? options.scope : "all";
  const minAgeDays = Math.max(0, Number(options.minAgeDays ?? 30) || 0);
  const minSizeKB = Math.max(0, Number(options.minSizeKB ?? 64) || 0);
  const activeGuardMinutes = Math.max(1, Number(options.activeGuardMinutes ?? DEFAULT_ACTIVE_GUARD_MINUTES) || DEFAULT_ACTIVE_GUARD_MINUTES);
  const limit = Math.max(1, Math.min(2000, Number(options.limit ?? 500) || 500));

  const activeCutoffMs = nowMs - activeGuardMinutes * 60_000;
  const minBytes = minSizeKB * KB;
  const roots = ASSET_ROOTS.filter((r) => scope === "all" || r.category === scope);
  const budgetState = { seen: 0, truncated: false };

  const allFiles = [];
  for (const r of roots) {
    const chunk = await walkRootFiles(home, r, budgetState);
    allFiles.push(...chunk);
  }

  const candidates = [];
  let skippedActive = 0;
  let totalScannedBytes = 0;

  for (const f of allFiles) {
    totalScannedBytes += f.bytes;
    if (f.mtimeMs > activeCutoffMs) {
      skippedActive++;
      continue;
    }
    const ageDays = Math.max(0, Math.floor((nowMs - f.mtimeMs) / 86_400_000));
    if (ageDays < minAgeDays) continue;
    if (f.bytes < minBytes) continue;
    candidates.push({ ...f, ageDays });
  }

  candidates.sort((a, b) => b.bytes - a.bytes || b.ageDays - a.ageDays);
  const selected = candidates.slice(0, limit);
  const totalBytes = selected.reduce((s, it) => s + it.bytes, 0);

  return {
    ok: true,
    scope,
    scannedFiles: allFiles.length,
    scannedMB: +(totalScannedBytes / MB).toFixed(1),
    truncated: budgetState.truncated,
    matchedCount: candidates.length,
    selectedCount: selected.length,
    skippedActive,
    totalMB: +(totalBytes / MB).toFixed(2),
    items: selected,
    previewSample: selected.slice(0, 40)
  };
}

/**
 * List & search archived asset files from `sessions-archive/assets-index.json`.
 */
export async function listArchivedAssets(home, query = "") {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", entries: [], totalCount: 0, matchedCount: 0, totalMB: 0 };
  }
  const index = await readAssetsIndex(home);
  const q = typeof query === "string" ? query.trim().toLowerCase() : "";
  const sorted = [...index.entries].sort((a, b) => b.bytes - a.bytes || String(b.archivedAt).localeCompare(String(a.archivedAt)));
  const matched = q
    ? sorted.filter((e) => e.relPath.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
    : sorted;
  const totalBytes = index.entries.reduce((s, e) => s + (Number(e.bytes) || 0), 0);
  return {
    ok: true,
    totalCount: index.entries.length,
    matchedCount: matched.length,
    totalMB: +(totalBytes / MB).toFixed(2),
    entries: matched.slice(0, 200)
  };
}

/**
 * Reversibly cold-archive asset files (`$DSH_HOME/<relPath>` -> `sessions-archive/_assets/<relPath>`).
 */
export async function runAssetArchive(home, items, options = {}, nowMs = Date.now()) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", movedCount: 0, failedCount: 0, failed: [] };
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, reason: "no-items", movedCount: 0, failedCount: 0, failed: [] };
  }
  const activeGuardMinutes = Math.max(1, Number(options.activeGuardMinutes ?? DEFAULT_ACTIVE_GUARD_MINUTES) || DEFAULT_ACTIVE_GUARD_MINUTES);
  const activeCutoffMs = nowMs - activeGuardMinutes * 60_000;

  const archiveRoot = assetsArchiveRoot(home);
  const index = await readAssetsIndex(home);
  const existingKeys = new Set(index.entries.map((e) => e.relPath));

  const moved = [];
  const failed = [];
  const seenInBatch = new Set();

  for (const raw of items) {
    const relPath = normalizeRel(typeof raw === "string" ? raw : raw?.relPath);
    if (!isSafeAssetRelPath(relPath)) {
      failed.push({ relPath, reason: "unsafe-or-disallowed-path" });
      continue;
    }
    if (seenInBatch.has(relPath)) continue;
    seenInBatch.add(relPath);

    const src = path.join(home, ...relPath.split("/"));
    const dst = path.join(archiveRoot, ...relPath.split("/"));

    if (!(await assertRealInside(home, src)) || !(await assertRealInside(archiveRoot, path.dirname(dst)))) {
      failed.push({ relPath, reason: "path-escape" });
      continue;
    }
    const st = await lstat(src).catch(() => null);
    if (!st) {
      failed.push({ relPath, reason: "not-found" });
      continue;
    }
    if (st.isSymbolicLink() || !st.isFile()) {
      failed.push({ relPath, reason: "not-regular-file" });
      continue;
    }
    if (st.mtimeMs > activeCutoffMs) {
      failed.push({ relPath, reason: "active-file-guard" });
      continue;
    }
    if (await pathExists(dst)) {
      failed.push({ relPath, reason: "already-archived" });
      continue;
    }

    try {
      await moveFileSafe(src, dst);
    } catch (err) {
      failed.push({ relPath, reason: err?.code || "move-failed" });
      continue;
    }

    const entry = {
      relPath,
      category: categoryForAssetRelPath(relPath),
      bytes: st.size,
      mb: +(st.size / MB).toFixed(2),
      originalMtimeMs: Math.round(st.mtimeMs),
      archivedAt: new Date(nowMs).toISOString()
    };
    moved.push({ entry, src, dst });
    if (!existingKeys.has(relPath)) {
      index.entries.push(entry);
      existingKeys.add(relPath);
    }
  }

  if (moved.length > 0) {
    try {
      await writeAssetsIndex(home, index);
    } catch (err) {
      for (const m of moved) {
        await moveFileSafe(m.dst, m.src).catch(() => {});
      }
      return {
        ok: false,
        reason: "index-write-failed",
        detail: String(err?.code || err?.message || err),
        movedCount: 0,
        failedCount: items.length,
        failed
      };
    }
  }

  const movedBytes = moved.reduce((s, m) => s + m.entry.bytes, 0);
  return {
    ok: true,
    movedCount: moved.length,
    movedMB: +(movedBytes / MB).toFixed(2),
    failedCount: failed.length,
    failed
  };
}

/**
 * Restore archived asset files back to their exact original paths under `$DSH_HOME`.
 */
export async function restoreArchivedAssets(home, items) {
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", restoredCount: 0, failedCount: 0, failed: [] };
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, reason: "no-items", restoredCount: 0, failedCount: 0, failed: [] };
  }

  const archiveRoot = assetsArchiveRoot(home);
  const index = await readAssetsIndex(home);
  const restored = [];
  const failed = [];
  const restoredSet = new Set();

  for (const raw of items) {
    const relPath = normalizeRel(typeof raw === "string" ? raw : raw?.relPath);
    if (!isSafeAssetRelPath(relPath)) {
      failed.push({ relPath, reason: "unsafe-or-disallowed-path" });
      continue;
    }
    const src = path.join(archiveRoot, ...relPath.split("/"));
    const dst = path.join(home, ...relPath.split("/"));

    if (!(await assertRealInside(archiveRoot, src)) || !(await assertRealInside(home, path.dirname(dst)))) {
      failed.push({ relPath, reason: "path-escape" });
      continue;
    }
    if (!(await pathExists(src))) {
      failed.push({ relPath, reason: "not-in-archive" });
      continue;
    }
    if (await pathExists(dst)) {
      failed.push({ relPath, reason: "destination-exists" });
      continue;
    }

    try {
      await moveFileSafe(src, dst);
    } catch (err) {
      failed.push({ relPath, reason: err?.code || "restore-failed" });
      continue;
    }
    restored.push({ relPath, src, dst });
    restoredSet.add(relPath);
  }

  if (restored.length > 0) {
    const nextIndex = {
      ...index,
      entries: index.entries.filter((e) => !restoredSet.has(e.relPath))
    };
    try {
      await writeAssetsIndex(home, nextIndex);
    } catch (err) {
      for (const r of restored) {
        await moveFileSafe(r.dst, r.src).catch(() => {});
      }
      return {
        ok: false,
        reason: "index-write-failed",
        detail: String(err?.code || err?.message || err),
        restoredCount: 0,
        failedCount: items.length,
        failed
      };
    }
  }

  return {
    ok: true,
    restoredCount: restored.length,
    failedCount: failed.length,
    failed
  };
}
