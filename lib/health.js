/**
 * dsh-qingzhou — read-only data health reconciler (v1.2.0, A4).
 *
 * Cross-checks the archive index against the archive tree, flags orphaned
 * directories / proj-cache files, unsafe path segments and unreadable config.
 * Absolutely read-only: no index repair, no moves, no config writes. The client
 * panel only renders the report; every repair stays an explicit user action.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { ARCHIVE_DIRNAME, ARCHIVE_INDEX_FILENAME, isSafeSegment } from "./archiver.js";
import { STORAGE_SUBDIR, configFilePath } from "./config-store.js";

const MAX_SAMPLES = 12;
const MAX_ARCHIVE_DIRS = 5000;

async function pathKind(target) {
  try {
    const st = await stat(target);
    return st.isDirectory() ? "dir" : st.isFile() ? "file" : "other";
  } catch {
    return "missing";
  }
}

async function readJsonFile(file) {
  try {
    const text = await readFile(file, "utf8");
    return { ok: true, value: JSON.parse(text) };
  } catch (err) {
    return { ok: false, reason: String(err?.code || err?.message || err) };
  }
}

export async function runHealthCheck(home, nowMs = Date.now()) {
  const generatedAt = new Date(nowMs).toISOString();
  if (typeof home !== "string" || !home || !path.isAbsolute(home)) {
    return { ok: false, reason: "home-unavailable", generatedAt, ms: 0, checks: [], summary: { ok: 0, warn: 0, error: 0, entries: 0, archiveDirs: 0 }, samples: {} };
  }
  const startedAt = Date.now();
  const checks = [];
  const samples = { missingArchived: [], orphanArchived: [], orphanProjCache: [], invalidSegments: [], duplicateIndexKeys: [], liveAndArchived: [] };
  const push = (id, status, detail) => checks.push({ id, status, detail });

  const configFile = configFilePath(home);
  const configKind = await pathKind(configFile);
  if (configKind === "missing") push("config-file", "warn", "配置文件尚未生成（首次运行正常）");
  else {
    const configRes = await readJsonFile(configFile);
    if (!configRes.ok) push("config-file", "error", "配置文件无法解析：" + configRes.reason);
    else push("config-file", "ok", "配置文件可读且 JSON 合法");
  }

  const [sessionsKind, storagesKind, archiveKind] = await Promise.all([
    pathKind(path.join(home, "sessions")),
    pathKind(path.join(home, "storages")),
    pathKind(path.join(home, ARCHIVE_DIRNAME))
  ]);
  if (sessionsKind !== "dir") push("dsh-home", "warn", "未发现 sessions/ 目录（$DSH_HOME 可能不匹配）");
  else if (storagesKind !== "dir") push("dsh-home", "warn", "未发现 storages/ 目录（$DSH_HOME 可能不匹配）");
  else push("dsh-home", "ok", "DSH 根目录结构正常");

  const indexFile = path.join(home, STORAGE_SUBDIR, ARCHIVE_INDEX_FILENAME);
  const indexRes = await readJsonFile(indexFile);
  let entries = [];
  if (indexRes.ok && indexRes.value && Array.isArray(indexRes.value.entries)) {
    entries = indexRes.value.entries;
    push("archive-index", "ok", "归档索引可读，共 " + entries.length + " 条");
  } else if (archiveKind !== "dir") {
    push("archive-index", "ok", "尚未使用冷归档（无索引、无归档目录）");
  } else {
    push("archive-index", "error", "归档索引无法解析：" + String(indexRes.reason || "missing"));
  }

  const archiveRoot = path.join(home, ARCHIVE_DIRNAME);
  const liveRoot = path.join(home, "sessions");
  const indexedKeys = new Set();
  let missingArchived = 0;
  let liveAndArchived = 0;
  let duplicateKeys = 0;
  let invalidIndexEntries = 0;
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") { invalidIndexEntries++; continue; }
    const workspace = entry.workspace;
    const sessionId = entry.sessionId;
    if (!isSafeSegment(workspace) || !isSafeSegment(sessionId)) {
      invalidIndexEntries++;
      if (samples.invalidSegments.length < MAX_SAMPLES) samples.invalidSegments.push({ where: "index", workspace, sessionId });
      continue;
    }
    const key = workspace + "/" + sessionId;
    if (indexedKeys.has(key)) {
      duplicateKeys++;
      if (samples.duplicateIndexKeys.length < MAX_SAMPLES) samples.duplicateIndexKeys.push(key);
    } else indexedKeys.add(key);
    const archivedKind = await pathKind(path.join(archiveRoot, workspace, sessionId));
    const liveKind = await pathKind(path.join(liveRoot, workspace, sessionId));
    if (archivedKind !== "dir") {
      missingArchived++;
      if (samples.missingArchived.length < MAX_SAMPLES) samples.missingArchived.push(key);
    }
    if (liveKind === "dir") {
      liveAndArchived++;
      if (samples.liveAndArchived.length < MAX_SAMPLES) samples.liveAndArchived.push(key);
    }
  }
  if (entries.length > 0) {
    const bad = missingArchived + liveAndArchived + duplicateKeys + invalidIndexEntries;
    push(
      "archive-index-entries",
      bad === 0 ? "ok" : "warn",
      "索引 " + entries.length + " 条：归档目录缺失 " + missingArchived + "、sessions/ 仍存在 " + liveAndArchived + "、重复键 " + duplicateKeys + "、非法条目 " + invalidIndexEntries
    );
  }

  let archiveDirs = 0;
  let orphanArchived = 0;
  try {
    const workspaceDirs = await readdir(archiveRoot, { withFileTypes: true });
    for (const ws of workspaceDirs) {
      if (!ws.isDirectory() || ws.name === "_projcache") continue;
      if (!isSafeSegment(ws.name) && samples.invalidSegments.length < MAX_SAMPLES) samples.invalidSegments.push({ where: "archive-workspace", workspace: ws.name, sessionId: "" });
      const sessionDirs = await readdir(path.join(archiveRoot, ws.name), { withFileTypes: true }).catch(() => []);
      for (const sess of sessionDirs) {
        if (!sess.isDirectory()) continue;
        if (archiveDirs >= MAX_ARCHIVE_DIRS) break;
        archiveDirs++;
        const key = ws.name + "/" + sess.name;
        if (!indexedKeys.has(key)) {
          orphanArchived++;
          if (samples.orphanArchived.length < MAX_SAMPLES) samples.orphanArchived.push(key);
        }
      }
      if (archiveDirs >= MAX_ARCHIVE_DIRS) break;
    }
    if (archiveKind === "dir") {
      push("archive-tree", orphanArchived === 0 ? "ok" : "warn", "归档目录 " + archiveDirs + " 个，未入索引 " + orphanArchived + " 个");
    }
  } catch {}

  try {
    const projCacheDirs = await readdir(path.join(archiveRoot, "_projcache"), { withFileTypes: true });
    const indexedSessionIds = new Set(entries.map((e) => e && e.sessionId).filter(Boolean));
    let orphanCache = 0;
    for (const f of projCacheDirs) {
      if (!f.isFile() || !f.name.endsWith(".json")) continue;
      const id = f.name.slice(0, -5);
      if (!indexedSessionIds.has(id)) {
        orphanCache++;
        if (samples.orphanProjCache.length < MAX_SAMPLES) samples.orphanProjCache.push(f.name);
      }
    }
    push("projcache-orphans", orphanCache === 0 ? "ok" : "warn", "归档 proj-cache 孤立文件 " + orphanCache + " 个");
  } catch {}

  try {
    const liveWorkspaceDirs = await readdir(liveRoot, { withFileTypes: true });
    let unsafeLive = 0;
    for (const ws of liveWorkspaceDirs) {
      if (!ws.isDirectory()) continue;
      if (!isSafeSegment(ws.name)) {
        unsafeLive++;
        if (samples.invalidSegments.length < MAX_SAMPLES) samples.invalidSegments.push({ where: "sessions-workspace", workspace: ws.name, sessionId: "" });
      }
    }
    if (unsafeLive > 0) push("session-segment-names", "warn", "sessions/ 下有 " + unsafeLive + " 个目录名不符合 A1 安全规则（对应会话会被归档预检拒绝）");
    else push("session-segment-names", "ok", "sessions/ 目录名均符合 A1 安全规则");
  } catch {}

  const count = (status) => checks.filter((c) => c.status === status).length;
  return {
    ok: true,
    generatedAt,
    ms: Date.now() - startedAt,
    checks,
    summary: { ok: count("ok"), warn: count("warn"), error: count("error"), entries: entries.length, archiveDirs },
    samples
  };
}
