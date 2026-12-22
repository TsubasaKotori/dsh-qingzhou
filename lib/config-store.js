/**
 * Persistent configuration & preset definitions for dsh-qingzhou.
 *
 * OWNERSHIP: writes ONLY to `$DSH_HOME/storages/dsh-light-guard/config.json`
 * (the legacy storage dir is intentionally kept so this project reuses existing
 * config and archive-index files without a migration).
 * Never touches `cordis.patch.yml`, `.credentials.yaml`, or any other plugin's storage.
 */

import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

export const CONFIG_VERSION = 1;
export const STORAGE_SUBDIR = "storages/dsh-light-guard";
export const CONFIG_FILENAME = "config.json";

export const PRESETS = Object.freeze({
  light: Object.freeze({
    preset: "light",
    cssOffscreenEnabled: true,
    offscreenCssEnabled: false,
    streamGuardEnabled: false,
    hangModeEnabled: false,
    sessionWarnEnabled: false,
    longUptimeWarnEnabled: false,
    maxMessages: 120,
    minMessages: 20,
    minTurns: 1,
    maxHeaderToolsChars: 150000,
    maxToolResultChars: 65536,
    maxToolCallArgsChars: 24576,
    sessionWarnMB: 5,
    archiveMinAgeDays: 30,
    archiveMinSizeMB: 0
  }),
  heavy: Object.freeze({
    preset: "heavy",
    cssOffscreenEnabled: true,
    offscreenCssEnabled: false,
    streamGuardEnabled: true,
    hangModeEnabled: true,
    sessionWarnEnabled: true,
    longUptimeWarnEnabled: true,
    maxMessages: 100,
    minMessages: 20,
    minTurns: 1,
    maxHeaderToolsChars: 120000,
    maxToolResultChars: 49152,
    maxToolCallArgsChars: 16384,
    sessionWarnMB: 5,
    archiveMinAgeDays: 30,
    archiveMinSizeMB: 0
  }),
  archive: Object.freeze({
    preset: "archive",
    cssOffscreenEnabled: true,
    offscreenCssEnabled: false,
    streamGuardEnabled: true,
    hangModeEnabled: false,
    sessionWarnEnabled: true,
    longUptimeWarnEnabled: false,
    maxMessages: 120,
    minMessages: 20,
    minTurns: 1,
    maxHeaderToolsChars: 150000,
    maxToolResultChars: 65536,
    maxToolCallArgsChars: 24576,
    sessionWarnMB: 5,
    archiveMinAgeDays: 14,
    archiveMinSizeMB: 0
  }),
  debug: Object.freeze({
    preset: "debug",
    cssOffscreenEnabled: true,
    offscreenCssEnabled: false,
    streamGuardEnabled: true,
    hangModeEnabled: false,
    sessionWarnEnabled: true,
    longUptimeWarnEnabled: true,
    maxMessages: 120,
    minMessages: 20,
    minTurns: 1,
    maxHeaderToolsChars: 150000,
    maxToolResultChars: 65536,
    maxToolCallArgsChars: 24576,
    sessionWarnMB: 3,
    archiveMinAgeDays: 30,
    archiveMinSizeMB: 0
  })
});

export const DEFAULT_CONFIG = Object.freeze({
  version: CONFIG_VERSION,
  ...PRESETS.heavy,
  // v0.8.1: opt-in background auto archive (host side). Default OFF; when enabled
  // the host checks every 30 minutes and only moves sessions, never deletes them.
  autoArchiveEnabled: false,
  autoArchiveIdleDays: 30,
  autoArchiveMaxSessions: 20,
  expGpuLiteEnabled: false,
  expUltraLeanEnabled: false,
  expStreamCoalesceMs: 0,
  // v1.0.0: experimental row-level content-visibility. OFF by default; it does NOT
  // reduce DOM node count (the official chat list mounts every message), it only skips
  // offscreen layout/paint and can interact with the host's scroll preservation.
  offscreenCssEnabled: false,
  // v1.3.0: retired ineffective/negative client toggles default OFF (legacy keys
  // stay sanitized for backward compatibility with older config.json files).
  mediaLazyEnabled: false,
  videoPauseEnabled: true,
  panelContainEnabled: true,
  idleAnimPauseEnabled: false,
  streamDegradeEnabled: false,
  sessionSwitchGuardEnabled: false,
  memoryHintEnabled: true,
  // v1.3.0 modular rendering rules (M1 code-block cap, M3 opt-in row offscreen,
  // M4 block-level container isolation). M2/M5/M7 were retired in v1.3.0 after
  // source-level audit against DSH 0.3.0-rc.3.
  intrusiveCssEnabled: true,
  // v1.3.0 HOC: folds long non-streaming Markdown code fences via the official
  // conversation.chat.markdown.fence slot, skipping Shiki subtree mount until expanded.
  codeFenceHocEnabled: true,
  // v1.5.0 HOC: outer diff/patch fence layer (order -10) that folds long settled diff blocks
  // before the official DiffFenceLayer mounts, passing children verbatim when expanded.
  diffFenceHocEnabled: true,
  fenceFoldMinLines: 55,
  fenceFoldMinChars: 3000,
  codeBlockFoldEnabled: true,
  stepOffscreenEnabled: false,
  // M3 row-level offscreen: experimental, default OFF (host binary-search anchor measurements).
  rowOffscreenEnabled: false,
  // M4 container containment: default ON, layout/style only (never size containment).
  containIsolationEnabled: true,
  domGuardEnabled: true,
  streamCssTier1Enabled: false,
  streamCssTier2Enabled: false,
  // M3: "off" | "auto" (only long sessions) | "on" (always). Opt-in only.
  rowOffscreenMode: "off",
  // Acceptance mode: read-only instrumentation + report export for M3 evaluation.
  acceptanceModeEnabled: false,
  dataWindowClampEnabled: false,
  // v1.4.0: opt-in idle history-window trim via official ctx.sessions -> bufferOlder().
  // Strictly OFF by default; fires only after a turn completes while idle, at tail, and over DOM threshold.
  autoTrimEnabled: false,
  autoTrimDomThreshold: 10000,
  // v1.5.0: compact 1-click trim pill in conversation.session.header.utilities (auto-hides when nothing to trim).
  headerTrimPillEnabled: true,
  // v1.6.0: high-DOM warning threshold for the header relief popover + sidebar oversized-session badge + workspace archive whitelist.
  headerDomWarnThreshold: 12000,
  sidebarSizeBadgeEnabled: true,
  exemptWorkspaces: [],
  exemptSessions: [],
  snapshots: []
});

export function isValidDshHome(home) {
  return typeof home === "string" && home.trim().length > 0 && path.isAbsolute(home);
}

/**
 * Resolve `$DSH_HOME` safely across macOS / Windows / Linux:
 *   1. Explicit `env.DSH_HOME` when non-empty;
 *   2. Host Cordis `baseDir` (e.g. `<DSH_HOME>/profiles/desktop` -> `<DSH_HOME>`);
 *   3. Default `~/.dsh` fallback (verified `isAbsolute` and existing on disk).
 */
export function resolveDshHome(env = process.env, options = {}) {
  const raw = env?.DSH_HOME;
  if (typeof raw === "string" && raw.trim().length > 0) {
    const resolved = path.resolve(raw.trim());
    if (path.isAbsolute(resolved)) return resolved;
  }

  const baseDir = typeof options?.baseDir === "string" ? options.baseDir.trim() : "";
  if (baseDir && path.isAbsolute(baseDir)) {
    try {
      const parent = path.dirname(baseDir);
      if (path.basename(parent).toLowerCase() === "profiles") {
        const inferred = path.resolve(baseDir, "..", "..");
        if (path.isAbsolute(inferred) && existsSync(inferred)) return inferred;
      }
      if (existsSync(path.join(baseDir, "sessions")) || existsSync(path.join(baseDir, "storages"))) {
        return path.resolve(baseDir);
      }
    } catch {}
  }

  try {
    const userHome = typeof options?.homedir === "string" && options.homedir.trim().length > 0
      ? options.homedir.trim()
      : homedir();
    if (userHome) {
      const fallback = path.join(userHome, ".dsh");
      if (
        path.isAbsolute(fallback) &&
        (existsSync(fallback) || existsSync(path.join(fallback, "profiles")))
      ) {
        return fallback;
      }
    }
  } catch {}

  return "";
}

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function boolOr(val, fallback) {
  return typeof val === "boolean" ? val : fallback;
}

// M-5: only these numeric performance fields may appear in a snapshot; every
// other key (including `__proto__`-style junk) is dropped by the whitelist.
export const MAX_SNAPSHOTS = 20;
export const SNAPSHOT_NUMBER_FIELDS = Object.freeze([
  "domNodes",
  "longTasks",
  "maxLtMs",
  "sessionsCount",
  "sessionsMB",
  "storageFiles",
  "storageMB",
  "hostUptimeMin",
  "jsHeapUsedMB",
  "hostRssMB"
]);

function snapshotNumber(val) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function snapshotString(val, maxLen) {
  return typeof val === "string" && val.trim().length > 0 ? val.trim().slice(0, maxLen) : "";
}

/**
 * M-5: whitelist one performance snapshot. `snapshots` arrives from the client
 * (and from an untrusted on-disk config), so arbitrary nested payloads must never
 * be persisted into config.json or echoed back through the host API.
 */
export function sanitizeSnapshot(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const at = typeof raw.at === "string" && raw.at.length > 0 && raw.at.length <= 64
    ? raw.at
    : "";
  if (!at || Number.isNaN(Date.parse(at))) return null;
  const snap = { at };
  const label = snapshotString(raw.label, 60);
  snap.label = label || "性能快照";
  const id = snapshotString(raw.id, 64);
  if (id) snap.id = id;
  for (const field of SNAPSHOT_NUMBER_FIELDS) {
    const num = snapshotNumber(raw[field]);
    if (num !== undefined) snap[field] = num;
  }
  return snap;
}

const ROW_OFFSCREEN_MODES = Object.freeze(["off", "auto", "on"]);

function normalizeRowOffscreenMode(src) {
  if (typeof src.rowOffscreenMode === "string" && ROW_OFFSCREEN_MODES.includes(src.rowOffscreenMode)) {
    return src.rowOffscreenMode;
  }
  // Backward compatibility: the v1.1.0 boolean becomes the explicit "on" mode.
  if (src.rowOffscreenEnabled === true) return "on";
  return DEFAULT_CONFIG.rowOffscreenMode;
}

export function sanitizeConfig(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const presetKey = typeof src.preset === "string" && (src.preset in PRESETS || src.preset === "custom")
    ? src.preset
    : DEFAULT_CONFIG.preset;
  const base = presetKey in PRESETS ? PRESETS[presetKey] : PRESETS.heavy;

  const maxMessages = clampInt(src.maxMessages, 10, 500, base.maxMessages);
  const minMessages = Math.min(clampInt(src.minMessages, 0, 500, base.minMessages), maxMessages);
  const minTurns = clampInt(src.minTurns, 1, 20, base.minTurns);

  const exemptSessions = Array.isArray(src.exemptSessions)
    ? [...new Set(src.exemptSessions.filter((s) => typeof s === "string" && s.length > 0 && s.length < 200))].slice(0, 500)
    : [];
  const exemptWorkspaces = Array.isArray(src.exemptWorkspaces)
    ? [...new Set(src.exemptWorkspaces.map((s) => (typeof s === "string" ? s.trim() : "")).filter((s) => s.length > 0 && s.length < 200))].slice(0, 200)
    : [];

  const snapshots = Array.isArray(src.snapshots)
    ? src.snapshots.map(sanitizeSnapshot).filter(Boolean).slice(-MAX_SNAPSHOTS)
    : [];

  return {
    version: CONFIG_VERSION,
    preset: presetKey,
    cssOffscreenEnabled: boolOr(src.cssOffscreenEnabled, base.cssOffscreenEnabled),
    // Deprecated since v0.8.0 (stream trimming removed after DSH 0.3 dropped the
    // client surface). Kept in the sanitized shape so old config files still load.
    streamGuardEnabled: boolOr(src.streamGuardEnabled, base.streamGuardEnabled),
    hangModeEnabled: boolOr(src.hangModeEnabled, base.hangModeEnabled),
    sessionWarnEnabled: boolOr(src.sessionWarnEnabled, base.sessionWarnEnabled),
    longUptimeWarnEnabled: boolOr(src.longUptimeWarnEnabled, base.longUptimeWarnEnabled),
    maxMessages,
    minMessages,
    minTurns,
    maxHeaderToolsChars: clampInt(src.maxHeaderToolsChars, 0, 2_000_000, base.maxHeaderToolsChars),
    maxToolResultChars: clampInt(src.maxToolResultChars, 0, 2_000_000, base.maxToolResultChars),
    maxToolCallArgsChars: clampInt(src.maxToolCallArgsChars, 0, 1_000_000, base.maxToolCallArgsChars),
    sessionWarnMB: clampInt(src.sessionWarnMB, 1, 100, base.sessionWarnMB),
    archiveMinAgeDays: clampInt(src.archiveMinAgeDays, 0, 3650, base.archiveMinAgeDays),
    archiveMinSizeMB: clampInt(src.archiveMinSizeMB, 0, 500, base.archiveMinSizeMB),
    autoArchiveEnabled: boolOr(src.autoArchiveEnabled, DEFAULT_CONFIG.autoArchiveEnabled),
    autoArchiveIdleDays: clampInt(src.autoArchiveIdleDays, 1, 3650, DEFAULT_CONFIG.autoArchiveIdleDays),
    autoArchiveMaxSessions: clampInt(src.autoArchiveMaxSessions, 1, 200, DEFAULT_CONFIG.autoArchiveMaxSessions),
    expGpuLiteEnabled: boolOr(src.expGpuLiteEnabled, false),
    expUltraLeanEnabled: boolOr(src.expUltraLeanEnabled, false),
    expStreamCoalesceMs: clampInt(src.expStreamCoalesceMs, 0, 500, 0),
  offscreenCssEnabled: boolOr(src.offscreenCssEnabled, DEFAULT_CONFIG.offscreenCssEnabled),
    mediaLazyEnabled: boolOr(src.mediaLazyEnabled, DEFAULT_CONFIG.mediaLazyEnabled),
    videoPauseEnabled: boolOr(src.videoPauseEnabled, DEFAULT_CONFIG.videoPauseEnabled),
    panelContainEnabled: boolOr(src.panelContainEnabled, DEFAULT_CONFIG.panelContainEnabled),
    idleAnimPauseEnabled: boolOr(src.idleAnimPauseEnabled, DEFAULT_CONFIG.idleAnimPauseEnabled),
    streamDegradeEnabled: boolOr(src.streamDegradeEnabled, DEFAULT_CONFIG.streamDegradeEnabled),
    sessionSwitchGuardEnabled: boolOr(src.sessionSwitchGuardEnabled, DEFAULT_CONFIG.sessionSwitchGuardEnabled),
    memoryHintEnabled: boolOr(src.memoryHintEnabled, DEFAULT_CONFIG.memoryHintEnabled),
    intrusiveCssEnabled: boolOr(src.intrusiveCssEnabled, DEFAULT_CONFIG.intrusiveCssEnabled),
    codeFenceHocEnabled: boolOr(src.codeFenceHocEnabled, DEFAULT_CONFIG.codeFenceHocEnabled),
    diffFenceHocEnabled: boolOr(src.diffFenceHocEnabled, DEFAULT_CONFIG.diffFenceHocEnabled),
    fenceFoldMinLines: clampInt(src.fenceFoldMinLines, 15, 500, DEFAULT_CONFIG.fenceFoldMinLines),
    fenceFoldMinChars: clampInt(src.fenceFoldMinChars, 800, 50000, DEFAULT_CONFIG.fenceFoldMinChars),
    codeBlockFoldEnabled: boolOr(src.codeBlockFoldEnabled, DEFAULT_CONFIG.codeBlockFoldEnabled),
    stepOffscreenEnabled: boolOr(src.stepOffscreenEnabled, DEFAULT_CONFIG.stepOffscreenEnabled),
    rowOffscreenEnabled: boolOr(src.rowOffscreenEnabled, DEFAULT_CONFIG.rowOffscreenEnabled),
    containIsolationEnabled: boolOr(src.containIsolationEnabled, DEFAULT_CONFIG.containIsolationEnabled),
    domGuardEnabled: boolOr(src.domGuardEnabled, DEFAULT_CONFIG.domGuardEnabled),
    streamCssTier1Enabled: boolOr(src.streamCssTier1Enabled, DEFAULT_CONFIG.streamCssTier1Enabled),
    streamCssTier2Enabled: boolOr(src.streamCssTier2Enabled, DEFAULT_CONFIG.streamCssTier2Enabled),
    rowOffscreenMode: normalizeRowOffscreenMode(src),
    acceptanceModeEnabled: boolOr(src.acceptanceModeEnabled, DEFAULT_CONFIG.acceptanceModeEnabled),
    dataWindowClampEnabled: boolOr(src.dataWindowClampEnabled, DEFAULT_CONFIG.dataWindowClampEnabled),
    autoTrimEnabled: boolOr(src.autoTrimEnabled, DEFAULT_CONFIG.autoTrimEnabled),
    autoTrimDomThreshold: clampInt(src.autoTrimDomThreshold, 3000, 100000, DEFAULT_CONFIG.autoTrimDomThreshold),
    headerTrimPillEnabled: boolOr(src.headerTrimPillEnabled, DEFAULT_CONFIG.headerTrimPillEnabled),
    headerDomWarnThreshold: clampInt(src.headerDomWarnThreshold, 4000, 100000, DEFAULT_CONFIG.headerDomWarnThreshold),
    sidebarSizeBadgeEnabled: boolOr(src.sidebarSizeBadgeEnabled, DEFAULT_CONFIG.sidebarSizeBadgeEnabled),
    exemptWorkspaces,
    exemptSessions,
    snapshots
  };
}

export function applyPreset(current, presetName) {
  if (!(presetName in PRESETS)) return sanitizeConfig(current);
  return sanitizeConfig({
    ...current,
    ...PRESETS[presetName],
    preset: presetName
  });
}

export function configFilePath(home) {
  return path.join(home, STORAGE_SUBDIR, CONFIG_FILENAME);
}

export async function readConfig(home) {
  if (!home) return { ok: false, reason: "home-unavailable", value: sanitizeConfig(DEFAULT_CONFIG) };
  const file = configFilePath(home);
  try {
    const text = await readFile(file, "utf8");
    const parsed = JSON.parse(text);
    return { ok: true, value: sanitizeConfig(parsed), exists: true };
  } catch (err) {
    if (err && err.code === "ENOENT") {
      return { ok: true, value: sanitizeConfig(DEFAULT_CONFIG), exists: false };
    }
    return { ok: false, reason: "read-failed", value: sanitizeConfig(DEFAULT_CONFIG) };
  }
}

export async function writeConfig(home, nextConfig) {
  if (!home) return { ok: false, reason: "home-unavailable" };
  // Merge with existing on-disk config so partial updates or version skew never wipe user settings
  const existing = await readConfig(home);
  const merged = existing.exists && nextConfig && typeof nextConfig === "object"
    ? { ...existing.value, ...nextConfig }
    : nextConfig;
  const clean = sanitizeConfig(merged);
  const file = configFilePath(home);
  const dir = path.dirname(file);
  const nonce = randomBytes(6).toString("hex");
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}-${nonce}`;
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(tmp, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
    await rename(tmp, file);
    return { ok: true, value: clean };
  } catch (err) {
    await unlink(tmp).catch(() => {});
    return { ok: false, reason: err?.code || "write-failed" };
  }
}
