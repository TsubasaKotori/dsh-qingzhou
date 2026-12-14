import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, utimes, stat, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { DEFAULT_CONFIG, PRESETS, applyPreset, readConfig, resolveDshHome, sanitizeConfig, writeConfig } from "../lib/config-store.js";
import { runFullScan, scanSessions, scanStorages } from "../lib/scanner.js";
import { isSafeSegment, listArchive, previewArchive, restoreArchive, runArchive, syncArchiveCache } from "../lib/archiver.js";
import { apply, registerRoutes } from "../lib/index.js";

// M-2: every non-GET host request must carry the explicit anti-CSRF header.
const MUTATION_HEADERS = Object.freeze({ "content-type": "application/json", "x-dsh-qingzhou": "1" });

async function makeTempHome() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "dsh-qingzhou-test-"));
  await mkdir(path.join(dir, "sessions", "--WS--", "session-old-1"), { recursive: true });
  await mkdir(path.join(dir, "sessions", "--WS--", "session-active-1"), { recursive: true });
  await mkdir(path.join(dir, "storages", "heavy-plugin"), { recursive: true });

  const oldFile = path.join(dir, "sessions", "--WS--", "session-old-1", "session.v4.jsonl.zstd");
  await writeFile(oldFile, "x".repeat(4096));
  const past = new Date(Date.now() - 45 * 86_400_000);
  await utimes(oldFile, past, past);
  await utimes(path.join(dir, "sessions", "--WS--", "session-old-1"), past, past);

  const activeFile = path.join(dir, "sessions", "--WS--", "session-active-1", "session.v4.jsonl.zstd");
  await writeFile(activeFile, "y".repeat(2048));

  await writeFile(path.join(dir, "storages", "heavy-plugin", "a.json"), "{}");
  await mkdir(path.join(dir, "storages", "session_projcache", "sessions"), { recursive: true });
  await writeFile(
    path.join(dir, "storages", "session_projcache", "sessions", "session-old-1.json"),
    JSON.stringify({ version: 7, record: { rows: { title: { val: "旧项目排查对话" } } } })
  );
  return dir;
}

test("config-store: sanitizeConfig clamps invariants and persists atomically", async () => {
  const home = await makeTempHome();
  try {
    const clean = sanitizeConfig({ preset: "heavy", maxMessages: 30, minMessages: 100, expGpuLiteEnabled: true, expStreamCoalesceMs: 9999 });
    assert.equal(clean.maxMessages, 30);
    assert.equal(clean.minMessages, 30, "minMessages must never exceed maxMessages");
    assert.equal(clean.expGpuLiteEnabled, true);
    assert.equal(clean.expUltraLeanEnabled, false);
    assert.equal(clean.expStreamCoalesceMs, 500, "expStreamCoalesceMs must clamp to <= 500");
    assert.equal(clean.autoArchiveEnabled, false, "auto archive must default to OFF");
    assert.equal(DEFAULT_CONFIG.autoArchiveEnabled, false);
    const auto = sanitizeConfig({ autoArchiveEnabled: true, autoArchiveIdleDays: 99999, autoArchiveMaxSessions: 0 });
    assert.equal(auto.autoArchiveEnabled, true);
    assert.equal(auto.autoArchiveIdleDays, 3650, "idle days must clamp to the sane ceiling");
    assert.equal(auto.autoArchiveMaxSessions, 1, "batch size must clamp to the sane floor");

    const light = applyPreset(clean, "light");
    assert.equal(light.preset, "light");
    assert.equal(light.streamGuardEnabled, false);
    assert.equal(light.expGpuLiteEnabled, true, "switching presets must preserve user experimental flags");

    const saved = await writeConfig(home, light);
    assert.equal(saved.ok, true);
    // Partial write must preserve existing flags
    await writeConfig(home, { maxMessages: 80 });
    const loaded = await readConfig(home);
    assert.equal(loaded.ok, true);
    assert.equal(loaded.exists, true);
    assert.equal(loaded.value.preset, "light");
    assert.equal(loaded.value.maxMessages, 80);
    assert.equal(loaded.value.expGpuLiteEnabled, true, "partial config write must not wipe existing user settings");
    assert.equal(PRESETS.heavy.streamGuardEnabled, true);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("scanner: read-only scan classifies sessions and storages accurately", async () => {
  const home = await makeTempHome();
  try {
    const sess = await scanSessions(home);
    assert.equal(sess.totalCount, 2);
    assert.equal(sess.buckets.olderThan30d.count, 1);
    assert.equal(sess.buckets.recent7d.count, 1);

    const stor = await scanStorages(home);
    assert.equal(stor.totalDirs, 2);
    assert.ok(stor.dirs.some((d) => d.name === "heavy-plugin"));

    const full = await runFullScan(home);
    assert.equal(full.sessions.totalCount, 2);
    assert.ok(full.durationMs >= 0);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("archiver: path guard, active-session guard, reversible archive and restore", async () => {
  const home = await makeTempHome();
  try {
    // Negative path: traversal rejected
    assert.equal(isSafeSegment("../evil"), false);
    assert.equal(isSafeSegment("a/b"), false);
    assert.equal(isSafeSegment("session-old-1"), true);

    const badMove = await runArchive(home, [{ workspace: "..", sessionId: "session-old-1" }]);
    assert.equal(badMove.movedCount, 0);
    assert.equal(badMove.failed[0].reason, "invalid-segment");

    // Negative path: active session refused even if explicitly requested
    const activeMove = await runArchive(home, [{ workspace: "--WS--", sessionId: "session-active-1" }]);
    assert.equal(activeMove.movedCount, 0);
    assert.equal(activeMove.failed[0].reason, "active-session-guard");

    // Preview matches only old session
    const preview = await previewArchive(home, { minAgeDays: 30 });
    assert.equal(preview.ok, true);
    assert.equal(preview.selectedCount, 1);
    assert.equal(preview.items[0].sessionId, "session-old-1");
    assert.equal(preview.skipped.active, 1);

    // Execute archive with fake official workspaceRegistry (detach on archive, re-attach on restore)
    const wsSessions = ["session-old-1", "session-active-1"];
    const officialArchived = [];
    const fakeWs = {
      id: "ws-main",
      get sessionIds() { return wsSessions; },
      async detachSession(id) { const i = wsSessions.indexOf(id); if (i >= 0) wsSessions.splice(i, 1); },
      async attachSession(id) { if (!wsSessions.includes(id)) wsSessions.push(id); }
    };
    const fakeWsReg = {
      list: () => [fakeWs],
      get: (id) => (id === "ws-main" ? fakeWs : undefined),
      get archivedSessionIds() { return officialArchived; },
      async archiveSession(id) { if (!officialArchived.includes(id)) officialArchived.push(id); },
      async unarchiveSession(id) { const i = officialArchived.indexOf(id); if (i >= 0) officialArchived.splice(i, 1); }
    };

    const archived = await runArchive(home, preview.items, { workspaceRegistry: fakeWsReg });
    assert.equal(archived.ok, true);
    assert.equal(archived.movedCount, 1);
    assert.equal(wsSessions.includes("session-old-1"), false, "session must be detached from sidebar workspace on archive");
    await assert.rejects(() => stat(path.join(home, "sessions", "--WS--", "session-old-1")));
    await assert.rejects(() => stat(path.join(home, "storages", "session_projcache", "sessions", "session-old-1.json")));
    const stArch = await stat(path.join(home, "sessions-archive", "--WS--", "session-old-1"));
    assert.equal(stArch.isDirectory(), true);
    const stProjArch = await stat(path.join(home, "sessions-archive", "_projcache", "session-old-1.json"));
    assert.equal(stProjArch.isFile(), true);

    // Search archive offline by human-readable title
    const listed = await listArchive(home, "旧项目排查");
    assert.equal(listed.matchedCount, 1);
    assert.equal(listed.entries[0].sessionId, "session-old-1");
    assert.equal(listed.entries[0].title, "旧项目排查对话");

    // Restore back to sessions/ + projcache + original workspace
    const restored = await restoreArchive(home, [{ workspace: "--WS--", sessionId: "session-old-1" }], { workspaceRegistry: fakeWsReg });
    assert.equal(restored.ok, true);
    assert.equal(restored.restoredCount, 1);
    assert.equal(wsSessions.includes("session-old-1"), true, "session must be re-attached to original workspace on restore");
    const stBack = await stat(path.join(home, "sessions", "--WS--", "session-old-1"));
    assert.equal(stBack.isDirectory(), true);
    const stProjBack = await stat(path.join(home, "storages", "session_projcache", "sessions", "session-old-1.json"));
    assert.equal(stProjBack.isFile(), true);
    const listedAfter = await listArchive(home, "");
    assert.equal(listedAfter.totalCount, 0);

    // syncArchiveCache should cleanly handle already-synced index
    const syncRes = await syncArchiveCache(home);
    assert.equal(syncRes.ok, true);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("host routes: registerRoutes binds and disposes all 11 endpoints cleanly", async () => {
  const home = await makeTempHome();
  try {
    const routes = new Map();
    const fakeConn = {
      fetch: {
        register(def) {
          routes.set(def.path, def);
          return () => routes.delete(def.path);
        }
      }
    };
    const dispose = registerRoutes(fakeConn, () => home);
    assert.equal(routes.size, 11);

    const cfgRoute = routes.get("/api/dsh-qingzhou/config");
    const r1 = await cfgRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/config", { method: "GET" }));
    const j1 = await r1.json();
    assert.equal(j1.ok, true);
    assert.equal(j1.value.preset, "heavy");
    assert.equal(j1.value.autoArchiveEnabled, false, "auto archive must be opt-in (default off)");

    // Opt-in auto archive: enabling through the config route must persist (timer disposed below).
    const enable = await cfgRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/config", {
      method: "PUT",
      headers: MUTATION_HEADERS,
      body: JSON.stringify({ value: { autoArchiveEnabled: true, autoArchiveIdleDays: 7, autoArchiveMaxSessions: 5 } })
    }));
    const jEnable = await enable.json();
    assert.equal(jEnable.ok, true);
    assert.equal(jEnable.value.autoArchiveEnabled, true, "auto archive toggle must persist");
    assert.equal(jEnable.value.autoArchiveIdleDays, 7);

    const scanRoute = routes.get("/api/dsh-qingzhou/scan");
    const r2 = await scanRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/scan", { method: "GET" }));
    const j2 = await r2.json();
    assert.equal(j2.ok, true);
    assert.equal(j2.report.sessions.totalCount, 2);
    assert.equal(typeof j2.report.hostMemory.rssMB, "number");
    assert.ok(j2.report.hostMemory.rssMB > 0);
    assert.equal(typeof j2.report.hostMemory.heapUsedMB, "number");
    assert.equal(typeof j2.report.hostMemory.uptimeHours, "number");
    assert.equal(j2.report.largeSessions.enabled, true);
    assert.equal(j2.report.largeSessions.thresholdMB, 5);
    assert.equal(j2.report.largeSessions.items.length, 0, "tiny sessions must not trip the large-session warning");

    // Negative path: open-folder rejects path traversal outside $DSH_HOME
    const openRoute = routes.get("/api/dsh-qingzhou/open-folder");
    const badOpen = await openRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/open-folder", {
      method: "POST",
      headers: MUTATION_HEADERS,
      body: JSON.stringify({ relPath: "../../Windows", dryRun: true })
    }));
    assert.equal(badOpen.status, 400);
    const okOpen = await openRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/open-folder", {
      method: "POST",
      headers: MUTATION_HEADERS,
      body: JSON.stringify({ relPath: "storages/heavy-plugin", dryRun: true })
    }));
    assert.equal(okOpen.status, 200);

    // Snapshot recorder
    const snapRoute = routes.get("/api/dsh-qingzhou/snapshot");
    const rSnap = await snapRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/snapshot", {
      method: "POST",
      headers: MUTATION_HEADERS,
      body: JSON.stringify({ label: "基线快照", domNodes: 1200, longTasks: 2, maxLtMs: 120 })
    }));
    const jSnap = await rSnap.json();
    assert.equal(jSnap.ok, true);
    assert.equal(jSnap.snapshots.length, 1);
    assert.equal(jSnap.snapshots[0].label, "基线快照");

    // Experimental hot-reload endpoint
    const reloadRoute = routes.get("/api/dsh-qingzhou/reload");
    const rReload = await reloadRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/reload", {
      method: "POST",
      headers: MUTATION_HEADERS,
      body: "{}"
    }));
    const jReload = await rReload.json();
    assert.equal(jReload.ok, true);
    assert.equal(jReload.reloadCount, 1);
    assert.ok(typeof jReload.hostVersion === "string" && jReload.hostVersion.length > 0);

    dispose();
    assert.equal(routes.size, 0, "all registered routes must be cleaned up on dispose");
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("client bundle: parses as classic script and guards duplicate registration", async () => {
  const clientSrc = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  // 1. Must parse cleanly as a classic browser script (catches stray TS annotations / syntax bugs)
  const fn = new Function("window", clientSrc);

  // 2. Calling twice against a loader that throws on duplicate registration must NOT throw
  const seen = new Set();
  const fakeWindow = {
    __ModuleLoader__: {
      load(entry) {
        if (seen.has(entry.id)) {
          throw new Error(`client-modules: duplicate factory registration for "${entry.id}" (bundle executed twice without invalidate?)`);
        }
        seen.add(entry.id);
      }
    }
  };
  fn(fakeWindow);
  assert.equal(seen.has("dsh-qingzhou"), true);
  assert.doesNotThrow(() => fn(fakeWindow));
});

test("resolveDshHome: env, baseDir, ~/.dsh fallback, and empty-home guards", async () => {
  const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "dsh-home-fallback-"));
  try {
    // 1. Explicit DSH_HOME env wins
    const customEnv = path.join(tmpRoot, "env-dsh");
    assert.equal(resolveDshHome({ DSH_HOME: customEnv }, { homedir: tmpRoot }), path.resolve(customEnv));

    // 2. Host baseDir under <DSH_HOME>/profiles/desktop infers <DSH_HOME>
    const customInstall = path.join(tmpRoot, "custom-dsh");
    const profileDir = path.join(customInstall, "profiles", "desktop");
    await mkdir(profileDir, { recursive: true });
    assert.equal(resolveDshHome({}, { baseDir: profileDir, homedir: tmpRoot }), path.resolve(customInstall));

    // 3. Negative path: non-existent ~/.dsh returns empty string
    const emptyUser = path.join(tmpRoot, "no-dsh-user");
    await mkdir(emptyUser, { recursive: true });
    assert.equal(resolveDshHome({}, { homedir: emptyUser }), "");

    // 4. Default ~/.dsh fallback when directory exists (macOS Dock/Finder launch)
    const macUser = path.join(tmpRoot, "mac-user");
    const defaultDsh = path.join(macUser, ".dsh");
    await mkdir(path.join(defaultDsh, "profiles"), { recursive: true });
    assert.equal(resolveDshHome({}, { homedir: macUser }), defaultDsh);

    // 5. Direct-call empty/relative home guards in scanner & archiver
    const sRes = await scanSessions("");
    assert.equal(sRes.totalCount, 0);
    const stRes = await scanStorages("relative/path");
    assert.equal(stRes.totalFiles, 0);
    const pRes = await previewArchive("");
    assert.equal(pRes.ok, false);
    assert.equal(pRes.reason, "home-unavailable");
    const lRes = await listArchive("");
    assert.equal(lRes.ok, false);
    assert.equal(lRes.reason, "home-unavailable");
  } finally {
    await rm(tmpRoot, { recursive: true, force: true });
  }
});

test("apply(ctx): registers all 11 routes under strict Cordis Proxy without throwing on un-injected baseDir", async () => {
  const routes = new Map();
  const fakeConnection = {
    fetch: {
      register(def) {
        routes.set(def.path, def);
        return () => routes.delete(def.path);
      }
    }
  };
  const warnings = [];
  const strictProxy = (allowedKeys, backing) => new Proxy(backing, {
    get(target, prop, receiver) {
      if (typeof prop === "string" && !allowedKeys.has(prop)) {
        throw new Error(`cannot get property "${prop}" without inject`);
      }
      return Reflect.get(target, prop, receiver);
    }
  });

  const baseCtx = {
    get(serviceName) {
      if (serviceName === "logger") return { warn: (...a) => warnings.push(a.join(" ")) };
      return undefined;
    },
    inject(deps, cb) {
      const scopeBacking = { connection: fakeConnection };
      const scope = strictProxy(new Set(deps), scopeBacking);
      cb(scope);
    }
  };
  const ctx = strictProxy(new Set(["inject", "get"]), baseCtx);

  assert.doesNotThrow(() => apply(ctx));
  assert.equal(warnings.length, 0, `unexpected warnings: ${warnings.join("; ")}`);
  assert.equal(routes.size, 11, "all 11 host routes must register under strict Cordis Proxy");
});

test("client bundle: factory is side-effect free, only requires react, and apply(ctx) owns cleanup", async () => {
  const clientSrc = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  const fn = new Function("window", clientSrc);

  // Capture the lazy factory exactly the way the DSH client-modules loader does.
  let entry = null;
  fn({ __ModuleLoader__: { load(e) { entry = e; } } });
  assert.equal(entry.id, "dsh-qingzhou");
  assert.equal(typeof entry.factory, "function");

  // DSH 0.3 client factories must not require Harness-internal packages.
  const required = [];
  const requireStub = (spec) => {
    required.push(spec);
    if (spec === "react") {
      return {
        createElement: () => null,
        useState: () => [null, () => {}],
        useEffect: () => {},
        useMemo: (factory) => factory(),
        useRef: () => ({ current: null })
      };
    }
    throw new Error(`unexpected require(${spec}) from the plugin factory`);
  };
  const plugin = entry.factory(requireStub);
  assert.deepEqual(required, ["react"]);
  assert.equal(plugin.name, "dsh-qingzhou");
  assert.deepEqual(plugin.inject, ["slots"]);

  // Services may only be touched inside apply(ctx), through Cordis disposers.
  const effects = [];
  const disposeCalls = [];
  const slotsStub = {
    inject(key, cb) {
      assert.equal(key, "settings.section");
      cb();
    },
    register(options, Component) {
      assert.equal(options.name, "settings.section");
      assert.equal(options.id, "dsh-qingzhou");
      assert.equal(typeof Component, "function");
      return () => disposeCalls.push("slot");
    }
  };
  const ctx = {
    get(name, fallback) { return name === "slots" ? slotsStub : fallback; },
    effect(cb) {
      effects.push(cb());
      return () => disposeCalls.push("effect");
    }
  };
  const dispose = plugin.apply(ctx);
  assert.equal(typeof dispose, "function");
  assert.equal(effects.length, 3, "style element + DOM-performance controller + v1.0.0 general suite must all be owned by ctx.effect");
  for (const cleanup of effects) assert.equal(typeof cleanup, "function");
  dispose();
  assert.deepEqual(disposeCalls.sort(), ["effect", "effect", "effect", "slot"]);
  assert.ok(clientSrc.includes("visibilitychange"), "hidden-page sampling pause must be wired");
  assert.ok(clientSrc.includes("installVisibilityPause"), "visibility pause helper must exist");
  assert.ok(clientSrc.includes("autoArchiveEnabled"), "auto archive toggle must be wired");
  assert.ok(clientSrc.includes("大会话明细"), "v0.8.3 large-session picker must render a detail list");
  assert.ok(clientSrc.includes("doArchiveLargeSelected"), "v0.8.3 large-session picker must archive only the selected items");
  assert.ok(clientSrc.includes("归档所选"), "v0.8.3 large-session picker must expose the archive-selected button");
  assert.ok(clientSrc.includes("active-session-guard"), "v0.8.3 picker must surface server-side active-session skips");
  // v1.2.2 generic frontend performance (machine independent, lifecycle-safe).
  // Row-level content-visibility was removed on purpose: the official 0.3 chat rows are
  // fully mounted (only the left turn rail is virtualized) and the host's paging/scroll
  // anchors measure real row rects, so placeholder heights would make scrolling jump.
  assert.ok(!clientSrc.includes("contain-intrinsic-size: auto 96px"), "no row-level intrinsic-size rule may be injected");
  assert.ok(!clientSrc.includes("applyRowIsolation"), "row isolation must be gone (virtualized chat list)");
  assert.ok(!clientSrc.includes("ROW_CONTAINMENT_RULE"), "no row-level layout-containment rule may be injected");
  assert.ok(clientSrc.includes("cleanupRowClasses"), "stale row classes from older versions must still be cleaned up");
  assert.ok(clientSrc.includes("ROW_SCAN_DEBOUNCE_MS = 800"), "row scanning must be debounced within 500-1000ms");
  assert.ok(clientSrc.includes("SCROLL_IDLE_MS = 200"), "scroll yielding must resume 200ms after the last scroll event");
  assert.ok(clientSrc.includes("DEEP_SLEEP_MS = 45000"), "deep sleep must trigger after 45s hidden");
  assert.ok(clientSrc.includes("clearResourceTimings"), "deep sleep must clear resource timings");
  assert.ok(clientSrc.includes("ResizeObserver"), "resize observer must be part of the lifecycle");
  assert.ok(clientSrc.includes("CODE_PRE_MAX_HEIGHT = 280"), "code blocks must cap at 280px");
  assert.ok(clientSrc.includes("contain: layout style"), "code-block cap must avoid paint containment so host corners stay rounded");
  assert.ok(clientSrc.includes("findBottomCornerRadius") && clientSrc.includes("border-bottom-left-radius"), "gradient mask must inherit the host block's bottom corner radius");
  assert.ok(clientSrc.includes("CODE_MASK_CLASS") && clientSrc.includes("展开代码"), "code-block UX must add a gradient mask and an expand button");
  assert.ok(clientSrc.includes("pauseGlobalLoaf") && clientSrc.includes("resumeGlobalLoafIfPaused"), "sampler suspension/resume must exist");
  assert.ok(clientSrc.includes("panelOpen = true"), "settings panel mount must resume samplers");
  assert.ok(!clientSrc.includes("setInterval("), "zero background polling must be preserved");
  // v1.0.0 generic performance suite (borrowed + self-owned, all opt-out switches).
  assert.ok(clientSrc.includes("mediaLazyEnabled") && clientSrc.includes("loading") && clientSrc.includes("decoding"), "media lazy-load must set loading=lazy + decoding=async");
  assert.ok(clientSrc.includes("freezeVideos") && clientSrc.includes("videoPauseEnabled"), "background video freeze must pause videos on visibilitychange");
  assert.ok(clientSrc.includes("contain: layout paint"), "panel containment must use layout/paint (not size containment) so auto-height stays intact");
  assert.ok(clientSrc.includes("idleAnimPauseEnabled") && clientSrc.includes("IDLE_PAUSE_MS = 20000"), "idle animation pause must trigger after 20s of no interaction");
  assert.ok(clientSrc.includes("streamDegradeEnabled") && clientSrc.includes("STREAMING_ATTR"), "streaming degradation must toggle a marker attribute");
  assert.ok(clientSrc.includes("sessionSwitchGuardEnabled") && clientSrc.includes("SESSION_QUIET_MS = 600"), "session-switch quiet window must pause DOM scans after a switch");
  assert.ok(clientSrc.includes("memoryHintEnabled") && clientSrc.includes("MEMORY_HINT_INTERVAL_MS = 15000"), "memory hint must sample the renderer heap for a soft-reload suggestion");
  assert.ok(clientSrc.includes("syncGeneralPerf") && clientSrc.includes("teardownGeneralPerf"), "v1.0.0 suite must be lifecycle-owned (start/teardown)");
  assert.ok(clientSrc.includes("onVisibilityVideoFreeze"), "video freeze must be wired to visibilitychange");
  // v1.0.0 hotfix: the renderer must never mutate nodes owned by the official chat list.
  assert.ok(clientSrc.includes("CHAT_DOM_WRITES_ENABLED = false"), "chat-DOM writes must be hard-disabled");
  assert.ok(
    (clientSrc.match(/if \(!CHAT_DOM_WRITES_ENABLED\) return;/g) || []).length >= 12,
    "every chat-DOM writer must be guarded by the master switch"
  );
  assert.ok(clientSrc.includes("if (CHAT_DOM_WRITES_ENABLED && cfg.streamDegradeEnabled)"), "streaming CSS must stay defanged while chat writes are off");
  // v1.0.0: doctor tab exposes read-only DOM composition diagnostics (never writes the chat DOM).
  assert.ok(clientSrc.includes("节点构成诊断（只读）"), "doctor tab must render the node-composition card");
  assert.ok(clientSrc.includes("collectNodeComposition"), "read-only composition collector must exist");
  assert.ok(clientSrc.includes("startLongTaskSampling"), "5s long-task sampler must exist");
  assert.ok(clientSrc.includes("NODE_DIAG_SAMPLE_MS = 5000"), "long-task sampling window must be 5s");
  assert.ok(clientSrc.includes("data-chat-flow-key"), "diagnostics must count official chat flow rows");
  assert.ok(clientSrc.includes("滚动 5 秒采样"), "sampling button must be wired in the UI");
  assert.ok(clientSrc.includes("最长 10 行节点占比"), "longest-10-rows share must be reported");
  // v1.0.0 release: experimental offscreen CSS is explicit opt-in; heavy preset really enables hang mode.
  assert.equal(PRESETS.heavy.hangModeEnabled, true, "heavy preset must enable hang mode, matching its card description");
  assert.equal(DEFAULT_CONFIG.offscreenCssEnabled, false, "experimental offscreen CSS must default OFF");
  assert.equal(sanitizeConfig({ offscreenCssEnabled: true }).offscreenCssEnabled, true, "experimental flag must round-trip through the sanitizer");
  assert.ok(clientSrc.includes("OFFSCREEN_EXPERIMENTAL_CSS"), "experimental offscreen CSS block must exist");
  assert.ok(clientSrc.includes("content-visibility: auto !important") && clientSrc.includes(":has([data-streaming])"), "experimental CSS must exempt the streaming row");
  assert.ok(clientSrc.includes("实验性：离屏跳过渲染（仅降开销，有滚动风险）"), "experimental toggle must render in the drawer");
    // v1.0.1: preset cards must verify real config fields, not just the preset name.
    assert.ok(clientSrc.includes("presetMatchesConfig") && clientSrc.includes("presetValues") && clientSrc.includes("normalizePresetState"), "preset <-> config consistency helpers must exist");
    assert.ok(clientSrc.includes("isPresetActive"), "preset cards must derive active state from real config fields");
    assert.ok(clientSrc.includes("Optimistic local apply"), "preset clicks must apply locally before the round-trip");
    assert.ok(clientSrc.includes("侧栏离屏"), "sidebar offscreen switch must be named 侧栏离屏");
    assert.ok(!clientSrc.includes("离屏渲染（实验性，仅降布局开销）"), "old ambiguous experimental label must be gone");
  assert.ok(clientSrc.includes("本开关不减少 DOM 节点数"), "experimental toggle must carry the honest warning");
  assert.ok(clientSrc.includes("当前为自定义配置"), "manual toggles must surface a custom-config notice");
});

test("package manifest: declares DSH 0.3 compatibility without internal client modules", async () => {
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  // v0.9.0 is the security-hardening release; allow patch releases but never a downgrade.
  assert.match(pkg.version, /^1\.\d+\.\d+$/, "manifest must stay on a 1.x fork release line");
  assert.equal(pkg.dsh.manifestVersion, 1);
  assert.equal(pkg.dsh.bundle.patch, "./cordis.patch.yml");
  assert.equal(pkg.dsh.client.platform, "web");
  assert.equal(pkg.dsh.client.immediately, true);
  assert.equal(pkg.dsh.client.inject, undefined, "0.3 client rows need no internal package inject");
  // 0.9 client rewrite may declare DSH-provided external client modules; they must
  // stay on the `@deepseek-ai/...` boundary, never a private/local path.
  if (pkg.dsh.client.external !== undefined) {
    assert.ok(Array.isArray(pkg.dsh.client.external), "client.external must be an array when present");
    for (const spec of pkg.dsh.client.external) {
      assert.equal(typeof spec, "string");
      assert.ok(spec.startsWith("@deepseek-ai/"), `unexpected external client module: ${String(spec)}`);
    }
  }
  assert.equal(pkg.exports["./client"].default, "./lib/client.js");
  assert.equal(pkg.engines.dsh, ">=0.3.0-alpha.1 <0.4.0-0", "fork engine range is pinned to the DSH 0.3 line");
  assert.equal(pkg.peerDependencies["@deepseek-ai/cordis"], "~4.2.0-alpha.4");

  // Host-side 0.3 contract regressions.
  const [indexSrc, archiverSrc] = await Promise.all([
    readFile(new URL("../lib/index.js", import.meta.url), "utf8"),
    readFile(new URL("../lib/archiver.js", import.meta.url), "utf8")
  ]);
  assert.ok(indexSrc.includes("result.catch(() => {});"), "async connection.fetch disposers must be adopted");
  assert.ok(archiverSrc.includes("stopActivity: true"), "0.3 archiveSession needs stopActivity for restored sessions");
  assert.ok(indexSrc.includes("runAutoArchiveTick"), "opt-in auto archive tick must exist");
  assert.ok(indexSrc.includes("autoArchiveEnabled"), "auto archive must be config-gated");
});
