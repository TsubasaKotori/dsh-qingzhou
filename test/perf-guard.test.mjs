import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, writeFile, utimes, stat, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { DEFAULT_CONFIG, PRESETS, applyPreset, readConfig, resolveDshHome, sanitizeConfig, writeConfig } from "../lib/config-store.js";
import { runFullScan, scanSessions, scanStorages } from "../lib/scanner.js";
import { describeUnsafeSegment, isSafeSegment, listArchive, previewArchive, restoreArchive, runArchive, syncArchiveCache } from "../lib/archiver.js";
import { runHealthCheck } from "../lib/health.js";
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

test("host routes: registerRoutes binds and disposes all 12 endpoints cleanly", async () => {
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
    assert.equal(routes.size, 12);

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

test("apply(ctx): registers all 12 routes under strict Cordis Proxy without throwing on un-injected baseDir", async () => {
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
  assert.equal(routes.size, 12, "all 12 host routes must register under strict Cordis Proxy");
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
  assert.equal(effects.length, 4, "style element + DOM-performance controller + v1.0.0 general suite + v1.2.0 M5 clamp must all be owned by ctx.effect");
  for (const cleanup of effects) assert.equal(typeof cleanup, "function");
  dispose();
  assert.deepEqual(disposeCalls.sort(), ["effect", "effect", "effect", "effect", "slot"]);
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
  // v1.1.0: selective intrusive rendering — precise selectors, master switch, runtime guard.
  assert.equal(PRESETS.heavy.hangModeEnabled, true, "heavy preset must enable hang mode, matching its card description");
  assert.equal(DEFAULT_CONFIG.intrusiveCssEnabled, true, "intrusive master switch defaults ON (labeled experimental)");
  assert.equal(DEFAULT_CONFIG.codeBlockFoldEnabled, true, "pure-CSS code-block cap defaults ON");
  assert.equal(DEFAULT_CONFIG.stepOffscreenEnabled, true, "M2 step-group content-visibility must default ON with paging-anchor exclusions");
  assert.equal(DEFAULT_CONFIG.rowOffscreenEnabled, false, "M3 row-level content-visibility must stay experimental/off by default");
  assert.equal(DEFAULT_CONFIG.containIsolationEnabled, true, "M4 container containment must default ON");
  assert.equal(DEFAULT_CONFIG.domGuardEnabled, true, "DOM anomaly guard must default ON");
  assert.equal(DEFAULT_CONFIG.offscreenCssEnabled, false, "legacy row-level offscreen flag must stay OFF");
  const sanitizeRt = sanitizeConfig({ intrusiveCssEnabled: false, codeBlockFoldEnabled: false, stepOffscreenEnabled: false, rowOffscreenEnabled: true, containIsolationEnabled: false, domGuardEnabled: false });
  assert.equal(sanitizeRt.intrusiveCssEnabled, false, "new intrusive flags must round-trip through the sanitizer");
  assert.equal(sanitizeRt.rowOffscreenEnabled, true, "row offscreen flag must round-trip");
  assert.equal(sanitizeRt.containIsolationEnabled, false, "container containment flag must round-trip");
  assert.equal(sanitizeConfig({ rowOffscreenEnabled: "yes" }).rowOffscreenEnabled, false, "non-boolean values must fall back to defaults");
  assert.ok(!clientSrc.includes("[data-chat-flow-key] { content-visibility"), "whole-row content-visibility must never be injected");
  assert.ok(clientSrc.includes(":not(:has([data-streaming]))"), "M2/M3 selectors must exclude streaming rows");
  assert.ok(clientSrc.includes('M2_SELECTOR = "[data-step-process]:not([hidden]):not([data-chat-paging-anchor]):not(:has([data-chat-paging-anchor]))'), "M2 must use a narrow selector that excludes paging anchors");
  assert.ok(clientSrc.includes("contain-intrinsic-size: auto 48px"), "M2 must use an explicit intrinsic size");
  assert.ok(clientSrc.includes('M3_ROW_SELECTOR = ":is(" + FLOW_SLOT_SELECTOR + ", [data-chat-flow]) > [data-chat-flow-key]'), "M3 must use the spike-corrected direct-child selector");
  assert.ok(clientSrc.includes(":not([data-chat-motion])") && clientSrc.includes(":nth-last-child(-n+3)"), "M3 must exclude motion rows and the host binary-search tail of 3 rows");
  assert.ok(clientSrc.includes("contain-intrinsic-size: auto 240px"), "M3 must use the spike-corrected 240px intrinsic size");
  assert.ok(!clientSrc.includes(":nth-last-child(-n+8)"), "M3 must not reuse an M2-era last-8-row exclusion");
  assert.ok(clientSrc.includes("M3_MIN_ROWS = 120") && clientSrc.includes("M3_SETTLE_MS = 2000"), "M3 needs a row threshold and a session settle window");
  assert.ok(clientSrc.includes("M4_CSS") && clientSrc.includes("[data-step-process-body] { contain: layout paint; }"), "M4 must isolate flow/step containers without size containment");
  assert.ok(!clientSrc.includes("contain: size"), "size containment must never be injected (would collapse auto height)");
  assert.ok(clientSrc.includes("GUARD_JUMP_PX = 4") && clientSrc.includes("GUARD_ANCHOR_DRIFT_PX = 2") && clientSrc.includes("GUARD_SHIFT_SINGLE = 0.05") && clientSrc.includes("GUARD_SHIFT_WINDOW = 0.1") && clientSrc.includes("GUARD_MAX_TRIPS = 2"), "G0 breaker thresholds must be fixed and documented");
  assert.ok(clientSrc.includes("intrusiveModules") && clientSrc.includes("m3Eligible") && clientSrc.includes("reportGuardOffense") && clientSrc.includes("teardownWindowGuard"), "intrusive modules must be modular with independent trip/cleanup");
  assert.ok(clientSrc.includes("/* qz-m2 */"), "M2 stylesheet must carry its own marker for late-mount re-probe");
  assert.ok(clientSrc.includes("scheduleScrollerMountWatch") && clientSrc.includes("guardDetachMountWatch"), "guard must watch for a late-mounted chat scroller and detach cleanly");
  assert.ok(clientSrc.includes("refreshIntrusiveInjection") && clientSrc.includes("styleHasM2"), "M2 must re-probe when tool groups mount after the initial apply");
  assert.ok(clientSrc.includes("installWindowGuard") && clientSrc.includes("layout-shift"), "G0 must observe layout-shift without polling");
  assert.ok(clientSrc.includes("全部重新启用") && clientSrc.includes("本会话已连续熔断 2 次"), "breaker status must be surfaced with retry copy");
  assert.ok(clientSrc.includes("supportsContentVisibility") && clientSrc.includes("chatStepGroups"), "step offscreen must be runtime-probed before injection");
  assert.ok(clientSrc.includes("工具步骤组（data-step-process）") && clientSrc.includes("cvSupported"), "doctor tab must read-only report step-group presence and content-visibility support");
  assert.ok(clientSrc.includes("tripIntrusive") && clientSrc.includes("evaluateIntrusiveGuard") && clientSrc.includes("armIntrusiveProbe"), "intrusive CSS must ship an auto-disable guard");
  assert.ok(clientSrc.includes("INTRUSIVE_PROBE_MS = 1500") && clientSrc.includes("INTRUSIVE_PROBE_WINDOW_MS = 4000"), "guard probe windows must exist");
  assert.ok(clientSrc.includes("autoDisabled") && clientSrc.includes("重新启用"), "auto-disabled state must be surfaced with one-click re-enable");
  assert.ok(clientSrc.includes("[data-chat-flow-key] pre { max-height: "), "code-block cap must be pure CSS scoped to chat rows");
  assert.ok(clientSrc.includes("overscroll-behavior: contain"), "code-block reader must not chain scroll to the chat");
  assert.ok(!clientSrc.includes("OFFSCREEN_EXPERIMENTAL_CSS"), "row-level experimental CSS must be fully removed");
  assert.ok(clientSrc.includes("dsh-qingzhou-progress") && clientSrc.includes('role: "progressbar"'), "scan/archive progress must be an indeterminate progressbar");
  assert.ok(clientSrc.includes("busyLabel(") && (clientSrc.match(/if \(busy\) return;/g) || []).length >= 4, "every archive/restore/search action must be duplicate-submit guarded");
  assert.ok(clientSrc.includes("disabled: !!busy") || clientSrc.includes("disabled: scanning || !!busy"), "busy guards must disable the action buttons");
  assert.ok(clientSrc.includes("页面渲染优化（实验）"), "selective intrusive group must render in the drawer");
  assert.ok(clientSrc.includes("代码块限高") && clientSrc.includes("超长代码块自动限高"), "pure-CSS code-block toggle must be labeled");
  assert.ok(clientSrc.includes("工具组离屏") && clientSrc.includes("屏幕外的工具步骤不再渲染"), "M2 toggle must be labeled with result-only copy");
  assert.ok(clientSrc.includes("行级离屏（默认关）"), "M3 toggle must stay labeled default-off");
  assert.ok(clientSrc.includes("聊天容器隔离"), "M4 toggle must be labeled default-on");
    // v1.0.1: preset cards must verify real config fields, not just the preset name.
    assert.ok(clientSrc.includes("presetMatchesConfig") && clientSrc.includes("presetValues") && clientSrc.includes("normalizePresetState"), "preset <-> config consistency helpers must exist");
    assert.ok(clientSrc.includes("isPresetActive"), "preset cards must derive active state from real config fields");
    assert.ok(clientSrc.includes("Optimistic local apply"), "preset clicks must apply locally before the round-trip");
    assert.ok(clientSrc.includes("侧栏离屏"), "sidebar offscreen switch must be named 侧栏离屏");
    assert.ok(!clientSrc.includes("离屏渲染（实验性，仅降布局开销）"), "old ambiguous experimental label must be gone");
  assert.ok(clientSrc.includes("不减少 DOM"), "experimental toggle must carry the honest DOM-count warning");
  assert.ok(clientSrc.includes("排除折叠分页锚点与流式节点") && clientSrc.includes("四场景自查"), "step offscreen toggle must explain the host scroll-anchor risk");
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

test("v1.1.0 host alignment: concurrent scan, profile attribution, single-flight routes", async () => {
  const [scannerSrc, indexSrc] = await Promise.all([
    readFile(new URL("../lib/scanner.js", import.meta.url), "utf8"),
    readFile(new URL("../lib/index.js", import.meta.url), "utf8")
  ]);
  assert.ok(scannerSrc.includes("STAT_CONCURRENCY = 32"), "file stats must be batched 32-way");
  assert.ok(scannerSrc.includes("DIR_CONCURRENCY = 4"), "storage dirs must be measured 4-way");
  assert.match(scannerSrc, /batch\.map\(\(p\) => safeStat\(p\)\)/, "measureTree must use Promise.all stat batches");
  assert.ok(scannerSrc.includes("scanProfileEnvironment"), "profile environment attribution must exist");
  assert.ok(scannerSrc.includes("KNOWN_HEAVY_BUNDLES"), "known heavy bundle table must exist");
  for (const needle of ["dsh-cua-bundle", "office-frame-forwarding", "dsh-timeline", "billion-context"]) {
    assert.ok(scannerSrc.includes(needle), "heavy bundle attribution must cover " + needle);
  }
  assert.ok(scannerSrc.includes("SQLITE_SESSION_STORE"), "SQLite session-store warning must exist");
  assert.ok(scannerSrc.includes("scanProfileEnvironment(home)"), "full scan must run the environment attribution");
  assert.ok(indexSrc.includes("scanInFlight"), "scan route must be single-flight");
  assert.ok(indexSrc.includes("archiveRunInFlight"), "archive/run route must be single-flight");
});

// ---- v1.2.0: A1 Unicode segments, A4 read-only health, M1-M7 module matrix ----

test("v1.2.0 A1: safe segment accepts Unicode/legacy ~ escapes yet rejects Windows-unsafe names", () => {
  for (const ok of ["轻舟", "--C-Users-11592-~U4E0B~U8F7D--", "a b", "v1.2.0_test", "a~b"]) {
    assert.equal(isSafeSegment(ok), true, "should accept " + JSON.stringify(ok));
  }
  const cases = [
    ["", "empty"],
    ["x".repeat(256), "too-long"],
    [".", "dot-segment"],
    ["..", "dot-segment"],
    ["a.", "trailing-dot"],
    ["a ", "trailing-space"],
    ["CON", "windows-reserved"],
    ["con.txt", "windows-reserved"],
    ["a/b", "illegal-character"],
    ["a\\b", "illegal-character"],
    ["a:b", "illegal-character"],
    ["a\u0000b", "illegal-character"]
  ];
  for (const [bad, reason] of cases) {
    assert.equal(isSafeSegment(bad), false, "should reject " + JSON.stringify(bad));
    assert.equal(describeUnsafeSegment(bad), reason, "reason for " + JSON.stringify(bad));
  }
});

test("v1.2.0 A1: non-ASCII workspace survives preview -> archive -> restore round-trip", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "dsh-qingzhou-unicode-"));
  const workspaces = ["--C-Users-11592-~U4E0B~U8F7D--", "--中文工作区--"];
  const past = new Date(Date.now() - 45 * 86_400_000);
  for (let i = 0; i < workspaces.length; i++) {
    const dir = path.join(home, "sessions", workspaces[i], "session-old-" + (i + 1));
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "session.v4.jsonl.zstd"), "z".repeat(2048));
    await utimes(path.join(dir, "session.v4.jsonl.zstd"), past, past);
    await utimes(dir, past, past);
  }
  const preview = await previewArchive(home, { minAgeDays: 30 });
  assert.equal(preview.ok, true);
  assert.equal(preview.invalidCount, 0, "Unicode/legacy-escaped segments must not be rejected");
  assert.equal(preview.selectedCount, 2);

  const archived = await runArchive(home, preview.items);
  assert.equal(archived.ok, true);
  assert.equal(archived.movedCount, 2);
  assert.equal(archived.failedCount, 0);
  assert.deepEqual(archived.failureSummary, {});

  const restoreItems = workspaces.map((workspace, i) => ({ workspace, sessionId: "session-old-" + (i + 1) }));
  const restored = await restoreArchive(home, restoreItems);
  assert.equal(restored.ok, true);
  assert.equal(restored.restoredCount, 2);
  for (let i = 0; i < workspaces.length; i++) {
    const back = await stat(path.join(home, "sessions", workspaces[i], "session-old-" + (i + 1)));
    assert.equal(back.isDirectory(), true);
  }
  await rm(home, { recursive: true, force: true });
});

test("v1.2.0 A4: health check is read-only and reports index/disk drift", async () => {
  const home = await makeTempHome();
  await mkdir(path.join(home, "storages", "dsh-light-guard"), { recursive: true });
  const indexFile = path.join(home, "storages", "dsh-light-guard", "archive-index.json");
  await writeFile(indexFile, JSON.stringify({ version: 1, entries: [{ workspace: "--WS--", sessionId: "session-gone", title: "gone" }] }));

  const listBefore = (await readdir(home, { recursive: true })).sort();
  const indexBefore = await readFile(indexFile, "utf8");
  const report = await runHealthCheck(home);
  const listAfter = (await readdir(home, { recursive: true })).sort();
  const indexAfter = await readFile(indexFile, "utf8");

  assert.equal(report.ok, true);
  assert.ok(Array.isArray(report.checks) && report.checks.length > 0);
  assert.equal(report.summary.entries, 1);
  assert.deepEqual(report.samples.missingArchived, ["--WS--/session-gone"]);
  assert.ok(report.summary.warn >= 1, "drift must surface as a warning");
  assert.deepEqual(listAfter, listBefore, "health check must not create/remove any file");
  assert.equal(indexAfter, indexBefore, "health check must not rewrite the archive index");
  await rm(home, { recursive: true, force: true });
});

test("v1.2.0 config: experimental fields sanitize to their safe defaults", () => {
  const clean = sanitizeConfig({});
  assert.equal(clean.streamCssTier1Enabled, true);
  assert.equal(clean.streamCssTier2Enabled, false);
  assert.equal(clean.rowOffscreenMode, "off");
  assert.equal(clean.acceptanceModeEnabled, false);
  assert.equal(clean.dataWindowClampEnabled, false);
  const bogus = sanitizeConfig({ rowOffscreenMode: "bogus", acceptanceModeEnabled: 1, dataWindowClampEnabled: "x", streamCssTier2Enabled: true });
  assert.equal(bogus.rowOffscreenMode, "off");
  assert.equal(bogus.acceptanceModeEnabled, false);
  assert.equal(bogus.dataWindowClampEnabled, false);
  assert.equal(bogus.streamCssTier2Enabled, true);
  assert.equal(sanitizeConfig({ rowOffscreenEnabled: true }).rowOffscreenMode, "on", "v1.1.0 boolean true migrates to on");
  assert.equal(sanitizeConfig({ rowOffscreenEnabled: false }).rowOffscreenMode, "off", "v1.1.0 boolean false migrates to off");
  assert.equal(sanitizeConfig({}).rowOffscreenMode, "off", "missing legacy flag must stay off");
});

test("v1.2.0 module matrix: M1-M7 wiring, acceptance export, M5 external declaration", async () => {
  const [clientSrc, pkgRaw] = await Promise.all([
    readFile(new URL("../lib/client.js", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8")
  ]);
  const pkg = JSON.parse(pkgRaw);
  assert.equal(pkg.version, "1.2.0");
  assert.ok(Array.isArray(pkg.dsh.client.external), "M5 must declare dsh.client.external");
  assert.ok(pkg.dsh.client.external.includes("@deepseek-ai/dsh-api-session-controller"));

  assert.match(clientSrc, /var VERSION = "1\.2\.0";/);
  const moduleCalls = clientSrc.match(/newIntrusiveModule\("m[1-7]"/g) || [];
  assert.equal(moduleCalls.length, 7, "all seven experiential modules must be registered");
  for (const needle of [
    "M3_MODE_AUTO",
    "M3_MODE_ON",
    "M3_MODE_OFF",
    "rowOffscreenMode",
    "M3_MIN_ROWS_ON = 24",
    "supportsHasSelector",
    "M7_RUNNING_SELECTOR",
    "qz-m7-t1",
    "qz-m7-t2",
    "streamCssTier1Enabled",
    "streamCssTier2Enabled",
    "acceptanceModeEnabled",
    "recordAcceptanceSample",
    "exportAcceptanceReport",
    "M5_PATCH_SYMBOL",
    "M5_CLAMPED_MAX_MESSAGES = 120",
    "installDataWindowClamp",
    "uninstallDataWindowClamp",
    "delete mod.SessionEventStream.prototype.open",
    "MEDIA_SCOPE_SELECTOR",
    "mediaWrites",
    "doHealthCheck",
    'apiGet("health")',
    "健康检查（只读）"
  ]) {
    assert.ok(clientSrc.includes(needle), "missing v1.2.0 client anchor: " + needle);
  }
  assert.equal(clientSrc.split("页面渲染优化（实验）").length - 1, 1, "module matrix must live in exactly one drawer block");
  const archiverSrc = await readFile(new URL("../lib/archiver.js", import.meta.url), "utf8");
  assert.ok(archiverSrc.includes("SESSION_ARCHIVE_OPTION_VARIANTS"), "A3 compatibility sentinel must try 0.3 option variants");
  assert.ok(archiverSrc.includes("stopActivity: true"), "A3 must keep the 0.3 archiveSession option");
  assert.ok(archiverSrc.includes("failureSummary"), "A2 must return an aggregated failure summary");
  assert.ok(archiverSrc.includes("invalidCount"), "A1 preview must report invalid segment counts");
});

test("v1.2.0 bugfix: single drawers, conservative G0 attribution, spike M3 selector", async () => {
  const clientSrc = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  // Bug 1: one drawer block, one re-enable entry, one shared module-state source.
  assert.equal(clientSrc.split("页面渲染优化（实验）").length - 1, 1, "exactly one intrusive group must render");
  assert.equal((clientSrc.match(/"全部重新启用"/g) || []).length, 1, "exactly one re-enable button must exist");
  assert.ok(!clientSrc.includes("工具步骤组离屏（实验性，默认关闭）"), "contradictory stale M2 label must be gone");
  // Bug 2: a scroll jump alone is only a hint; low-risk modules need corroborating evidence.
  assert.ok(clientSrc.includes("GUARD_LOW_RISK"), "low-risk module set must exist");
  assert.ok(clientSrc.includes("recordGuardWarning") && clientSrc.includes("startGuardControlTest"), "G0 must record warnings and run an A/B control window");
  assert.ok(clientSrc.includes("仅记录，低风险模块不因单次跳变熔断"), "scroll jump must be downgraded to a hint");
  assert.ok(!clientSrc.includes("检测到无输入滚动跳变"), "legacy jump-trip copy must be gone");
  assert.ok(clientSrc.includes('overflowAnchor === "none"') && clientSrc.includes("skipMotionUntil") && clientSrc.includes("panelOpen"), "programmatic scroll contexts must be excluded");
  assert.ok(clientSrc.includes("instr.warnings") && clientSrc.includes("提示（未熔断）"), "panel must render warnings as hints, not breakers");
  assert.ok(clientSrc.includes("对照实验"), "A/B control evidence copy must be surfaced");
  assert.ok(clientSrc.includes("layout-shift") && clientSrc.includes("anchor-drift") && clientSrc.includes("zero-size") && clientSrc.includes("row-cliff") && clientSrc.includes("structural"), "strong-evidence breaker paths must remain");
  // M3 selector must match the spike corrected version.
  assert.ok(clientSrc.includes(':is(" + FLOW_SLOT_SELECTOR + ", [data-chat-flow]) > [data-chat-flow-key]'), "M3 selector must be the spike-corrected direct-child form");
  assert.ok(clientSrc.includes(":not([data-chat-motion])") && clientSrc.includes(":nth-last-child(-n+3)"), "M3 exclusions must match the spike");
});
