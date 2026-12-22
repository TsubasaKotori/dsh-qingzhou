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

test("host routes: registerRoutes binds and disposes all 16 endpoints cleanly", async () => {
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
    assert.equal(routes.size, 16);
    assert.equal(routes.has("/api/dsh-qingzhou/reload"), false, "v1.3.0 removes the ESM-leaking reload route");

    const cfgRoute = routes.get("/api/dsh-qingzhou/config");
    const r1 = await cfgRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/config", { method: "GET" }));
    const j1 = await r1.json();
    assert.equal(j1.ok, true);
    assert.equal(j1.value.preset, "heavy");
    assert.equal(j1.value.autoArchiveEnabled, false, "auto archive must be opt-in (default off)");

    // Opt-in auto archive: enabling through the config route must persist (timer disposed below).
    const enable = await cfgRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/config", {
      method: "POST",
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

test("apply(ctx): registers all 16 routes under strict Cordis Proxy without throwing on un-injected baseDir", async () => {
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
  assert.equal(routes.size, 16, "all 16 host routes must register under strict Cordis Proxy");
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
  const slotNames = [];
  const slotsStub = {
    inject(key, cb) {
      assert.ok([
        "settings.section",
        "settings.section.icon",
        "conversation.chat.markdown.fence",
        "conversation.session.header.utilities",
        "sidebar.session.row.trailing",
        "sidebar.session.row.hover"
      ].includes(key), "unexpected slot key: " + key);
      cb();
    },
    register(options, Component) {
      assert.equal(typeof Component, "function");
      if (options.name === "settings.section") {
        assert.equal(options.id, "dsh-qingzhou");
      } else if (options.name === "settings.section.icon") {
        assert.equal(options.id, "dsh-qingzhou");
      } else if (options.name === "conversation.chat.markdown.fence") {
        if (options.key === "diff" || options.key === "patch") {
          assert.equal(options.order, -10, "Diff/Patch fence HOC must be outermost (-10)");
        } else {
          assert.equal(options.id, "dsh-qingzhou/fence-fold");
          assert.equal(options.order, 90, "fence HOC must be the innermost layer (order 90)");
        }
      } else if (options.name === "conversation.session.header.utilities") {
        assert.equal(options.id, "dsh-qingzhou/header-trim");
        assert.equal(options.order, 45);
      } else if (options.name === "sidebar.session.row.trailing") {
        assert.equal(options.id, "dsh-qingzhou/sidebar-size");
        assert.equal(options.order, 40);
      } else if (options.name === "sidebar.session.row.hover") {
        assert.equal(options.id, "dsh-qingzhou/sidebar-hover");
        assert.equal(options.order, 40);
      } else {
        assert.equal(options.name, "conversation.chat.markdown.fence");
        assert.equal(options.id, "dsh-qingzhou/fence-fold");
        assert.equal(options.order, 90, "fence HOC must be the innermost layer (order 90)");
      }
      slotNames.push(options.name);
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
  assert.equal(effects.length, 2, "v1.3.0 owns exactly two effects: injected CSS + general perf lifecycle");
  for (const cleanup of effects) assert.equal(typeof cleanup, "function");
  dispose();
  assert.deepEqual(disposeCalls.sort(), ["effect", "effect", "slot", "slot", "slot", "slot", "slot", "slot", "slot", "slot"]);
  assert.deepEqual(slotNames, [
    "settings.section",
    "settings.section.icon",
    "conversation.chat.markdown.fence",
    "conversation.chat.markdown.fence",
    "conversation.chat.markdown.fence",
    "conversation.session.header.utilities",
    "sidebar.session.row.trailing",
    "sidebar.session.row.hover"
  ]);
  assert.ok(clientSrc.includes("visibilitychange"), "hidden-page sampling pause must be wired");
  assert.ok(clientSrc.includes("installVisibilityPause"), "visibility pause helper must exist");
  assert.ok(clientSrc.includes("autoArchiveEnabled"), "auto archive toggle must be wired");
  assert.ok(clientSrc.includes("大会话明细"), "v0.8.3 large-session picker must render a detail list");
  assert.ok(clientSrc.includes("doArchiveLargeSelected"), "v0.8.3 large-session picker must archive only the selected items");
  assert.ok(clientSrc.includes("归档所选"), "v0.8.3 large-session picker must expose the archive-selected button");
  assert.ok(clientSrc.includes("active-session-guard"), "v0.8.3 picker must surface server-side active-session skips");

  // v1.3.0 stop-the-bleeding: dead/risky features are gone for good.
  assert.ok(!clientSrc.includes("applyRowIsolation"), "row isolation must be gone (virtualized chat list)");
  assert.ok(!clientSrc.includes("ROW_CONTAINMENT_RULE"), "no row-level layout-containment rule may be injected");
  assert.ok(!clientSrc.includes("M2_SELECTOR"), "M2 must be removed (matched 0 elements in DSH 0.3)");
  assert.ok(!clientSrc.includes("M7_RUNNING_SELECTOR"), "M7 ancestor :has() selector must be removed");
  assert.ok(!clientSrc.includes("pauseGlobalLoaf"), "legacy sampler pause helper must be removed");
  assert.ok(!clientSrc.includes("resumeGlobalLoafIfPaused"), "legacy sampler resume helper must be removed");
  assert.ok(!clientSrc.includes("streamDegradeEnabled"), "streaming degradation must be removed");
  assert.ok(!clientSrc.includes("sessionSwitchGuardEnabled"), "session-switch quiet window must be removed");
  assert.ok(!clientSrc.includes("idleAnimPauseEnabled:"), "idle animation global listeners must be removed");
  assert.ok(!clientSrc.includes("dataWindowClamp"), "M5 data-window clamp must be removed");
  assert.ok(!clientSrc.includes("CHAT_DOM_WRITES_ENABLED"), "chat-DOM write master switch must be gone with all writers");
  assert.ok(!clientSrc.includes("styleHasM2"), "M2 late-mount probe must be removed");
  assert.ok(!clientSrc.includes("setInterval("), "zero background polling must be preserved");
  assert.ok(!clientSrc.includes("[data-chat-flow-key] { content-visibility"), "whole-row content-visibility must never be injected");
  assert.ok(!clientSrc.includes("contain-intrinsic-size: auto 48px"), "M2 intrinsic-size rule must be removed");
  assert.ok(!clientSrc.includes("contain: size"), "size containment must never be injected (would collapse auto height)");

  // v1.3.0 surviving modules: M1 code cap, M3 opt-in rows, M4 real column containment.
  assert.ok(clientSrc.includes("CODE_PRE_MAX_HEIGHT = 280"), "code blocks must cap at 280px");
  assert.ok(clientSrc.includes("contain: layout style"), "code-block cap and M4 must avoid paint containment");
  assert.ok(clientSrc.includes("[data-chat-flow-key] pre { max-height: "), "code-block cap must be pure CSS scoped to chat rows");
  assert.ok(clientSrc.includes("overscroll-behavior: contain"), "code-block reader must not chain scroll to the chat");
  assert.ok(clientSrc.includes("FLOW_COLUMN_SELECTOR = '[data-chat-flow]:not([data-step-process-content])'"), "M4/M3 must target the real block column, not the display:contents slot anchor");
  assert.ok(clientSrc.includes("M3_ROW_SELECTOR") && clientSrc.includes(":not(:nth-last-child(-n+5))"), "M3 must spare the last 5 tail rows");
  assert.ok(clientSrc.includes("[data-chat-group-key]"), "M3 must skip inner tool-group rows");
  assert.ok(clientSrc.includes("contain-intrinsic-size: auto 240px"), "M3 must use the corrected 240px intrinsic size");
  assert.ok(clientSrc.includes("M3_MIN_ROWS = 120") && clientSrc.includes("M3_SETTLE_MS = 2000"), "M3 needs a row threshold and a session settle window");
  assert.ok(clientSrc.includes("M4_CSS") && clientSrc.includes("/* qz-m4 */"), "M4 must carry its own marker");
  assert.ok(clientSrc.includes("newIntrusiveModule(\"m1\"") && clientSrc.includes("newIntrusiveModule(\"m3\"") && clientSrc.includes("newIntrusiveModule(\"m4\""), "only M1/M3/M4 modules may remain");

  // v1.3.0 guard: read-only sampling, explicit attribution, 2-jump M3 rule, no polling.
  assert.ok(clientSrc.includes("GUARD_JUMP_PX = 4") && clientSrc.includes("GUARD_ANCHOR_DRIFT_PX = 2") && clientSrc.includes("GUARD_SHIFT_SINGLE = 0.05") && clientSrc.includes("GUARD_SHIFT_WINDOW = 0.1") && clientSrc.includes("GUARD_MAX_TRIPS = 2"), "G0 breaker thresholds must be fixed and documented");
  assert.ok(clientSrc.includes("GUARD_M3_JUMP_WINDOW_MS = 10000"), "M3 jump breaker window must be 10s");
  assert.ok(clientSrc.includes("recordGuardWarning") && clientSrc.includes("reportGuardOffense"), "G0 must separate hints from breakers");
  assert.ok(clientSrc.includes("仅记录，低风险模块不因单次跳变熔断"), "single scroll jump on low-risk modules must only be a hint");
  assert.ok(clientSrc.includes("firstFlowRowKey") && clientSrc.includes("lastM3JumpAt"), "M3 attribution and jump tracking must exist");
  assert.ok(clientSrc.includes("guardResetBaseline") && clientSrc.includes("performance.now()"), "layout-shift timestamps must use performance.now()");
  assert.ok(clientSrc.includes("layout-shift") && clientSrc.includes("anchor-drift") && clientSrc.includes("zero-size") && clientSrc.includes("row-cliff") && clientSrc.includes("structural"), "strong-evidence breaker paths must remain");
  assert.ok(clientSrc.includes("全部重新启用") && clientSrc.includes("本会话已连续熔断 2 次"), "breaker status must be surfaced with retry copy");
  assert.ok(clientSrc.includes("installWindowGuard") && clientSrc.includes("evaluateIntrusiveGuard"), "G0 must observe layout-shift without polling");
  assert.ok(clientSrc.includes("scheduleScrollerMountWatch") && clientSrc.includes("guardDetachMountWatch"), "guard must watch for a late-mounted chat scroller and detach cleanly");
  assert.ok(clientSrc.includes("supportsContentVisibility"), "M3 must be runtime-probed before injection");
  assert.ok(clientSrc.includes("tripIntrusive") && clientSrc.includes("autoDisabled") && clientSrc.includes("重新启用"), "intrusive CSS must ship an auto-disable guard with one-click re-enable");

  // v1.3.0 general perf: only video pause + LoAF + memory hint + read-only diagnostics.
  assert.ok(clientSrc.includes("freezeVideos") && clientSrc.includes("videoPauseEnabled"), "background video freeze must pause videos on visibilitychange");
  assert.ok(clientSrc.includes("onVisibilityVideoFreeze"), "video freeze must be wired to visibilitychange");
  assert.ok(clientSrc.includes("syncGeneralPerf") && clientSrc.includes("teardownGeneralPerf"), "general perf suite must be lifecycle-owned (start/teardown)");
  assert.ok(clientSrc.includes("contain: layout paint"), "panel containment must use layout/paint (not size containment) so auto-height stays intact");
  assert.ok(clientSrc.includes("memoryHintEnabled") && clientSrc.includes("MEMORY_HINT_INTERVAL_MS = 15000"), "memory hint must sample the renderer heap for a soft-reload suggestion");
  assert.ok(clientSrc.includes("节点构成诊断（只读）"), "doctor tab must render the node-composition card");
  assert.ok(clientSrc.includes("collectNodeComposition"), "read-only composition collector must exist");
  assert.ok(clientSrc.includes("startLongTaskSampling") && clientSrc.includes("NODE_DIAG_SAMPLE_MS = 5000"), "5s long-task sampler must exist");
  assert.ok(clientSrc.includes("滚动 5 秒采样") && clientSrc.includes("最长 10 行节点占比"), "sampling UI and longest-10-rows share must remain");

  // v1.3.0 true DOM reduction: official Fence HOC (innermost layer, no DOM mutation).
  assert.ok(clientSrc.includes('conversation.chat.markdown.fence'), "HOC must register on the official fence slot");
  assert.ok(clientSrc.includes('FENCE_FOLD_ORDER = 90'), "HOC must sit at order 90 (innermost)");
  assert.ok(clientSrc.includes('FENCE_FOLD_MIN_LINES = 55') && clientSrc.includes('FENCE_FOLD_MIN_CHARS = 3000'), "fold thresholds must be 55 lines / 3000 chars");
  assert.ok(clientSrc.includes('FENCE_PREVIEW_LINES = 12') && clientSrc.includes('FENCE_PREVIEW_MAX_CHARS = 1600'), "preview must be 12 lines / 1600 chars");
  assert.ok(clientSrc.includes('FENCE_FOLD_SLOT_ID = PLUGIN_NAME + "/fence-fold"'), "HOC registration id must be stable");
  assert.ok(clientSrc.includes("function FenceFoldLayer(props)"), "HOC component must exist");
  assert.ok(clientSrc.includes('data-qz-fence-fold') && clientSrc.includes('data-qz-fence-expanded') && clientSrc.includes('data-qz-fence-preview'), "folded/expanded/preview markers must exist");
  assert.ok(clientSrc.includes("展开代码") && clientSrc.includes("收起代码") && clientSrc.includes("已折叠"), "fold UX copy must exist");
  assert.ok(clientSrc.includes("foldedFenceMap") && clientSrc.includes("emitFenceFoldStats"), "HOC must track numeric fold stats only (no DOM refs)");
  assert.ok(clientSrc.includes("长代码块折叠（HOC）") && clientSrc.includes("字符的代码块只渲染前 12 行") && clientSrc.includes("超长 Diff / Patch 折叠（HOC）"), "HOC toggles must be labeled in the drawer");
  assert.ok(clientSrc.includes("[data-qz-fence-expanded='1'] [data-code-block-banner] { display: none !important; }"), "expanded HOC must hide the official banner via CSS");
  assert.ok(clientSrc.includes("props && props.children !== undefined ? props.children : null"), "HOC must render children untouched when not eligible");

  // Preset / config consistency helpers and honest UI copy.
  assert.ok(clientSrc.includes("presetMatchesConfig") && clientSrc.includes("presetValues") && clientSrc.includes("normalizePresetState"), "preset <-> config consistency helpers must exist");
  assert.ok(clientSrc.includes("isPresetActive"), "preset cards must derive active state from real config fields");
  assert.ok(clientSrc.includes("Optimistic local apply"), "preset clicks must apply locally before the round-trip");
  assert.ok(clientSrc.includes("侧栏离屏"), "sidebar offscreen switch must be named 侧栏离屏");
  assert.ok(!clientSrc.includes("离屏渲染（实验性，仅降布局开销）"), "old ambiguous experimental label must be gone");
  assert.ok(clientSrc.includes("不减少 DOM"), "experimental toggle must carry the honest DOM-count warning");
  assert.ok(clientSrc.includes("四场景自查"), "guard copy must keep the four-scenario self-check");
  assert.ok(clientSrc.includes("长对话渲染减负（总开关）") && clientSrc.includes("实验与排障"), "v1.6.0 simplified switches and diagnostics drawer must exist");
  assert.ok(clientSrc.includes("代码块限高") && clientSrc.includes("超长代码块自动限高"), "pure-CSS code-block toggle must be labeled");
  assert.ok(clientSrc.includes("行级离屏（默认关，仅长会话）"), "M3 toggle must stay labeled default-off");
  assert.ok(clientSrc.includes("聊天容器隔离"), "M4 toggle must be labeled default-on");
  assert.ok(clientSrc.includes("结构异常保护") && clientSrc.includes("后台视频暂停") && clientSrc.includes("面板渲染隔离") && clientSrc.includes("内存提示"), "surviving toggles must be labeled");
  assert.ok(clientSrc.includes("dsh-qingzhou-progress") && clientSrc.includes('role: "progressbar"'), "scan/archive progress must be an indeterminate progressbar");
  assert.ok(clientSrc.includes("busyLabel(") && (clientSrc.match(/if \(busy\) return;/g) || []).length >= 4, "every archive/restore/search action must be duplicate-submit guarded");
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
  for (const needle of ["dsh-cua", "office-frame-forwarding", "dsh-timeline", "billion-context", "voice-input-bundle"]) {
    assert.ok(scannerSrc.includes(needle), "heavy bundle attribution must cover " + needle);
  }
  assert.ok(scannerSrc.includes("SQLITE_SESSION_STORE"), "SQLite session-store warning must exist");
  assert.ok(scannerSrc.includes("scanProfileEnvironment(home)"), "full scan must run the environment attribution");
  assert.ok(indexSrc.includes("scanInFlight"), "scan route must be single-flight");
  assert.ok(indexSrc.includes("withArchiveLock") && indexSrc.includes("archive-in-flight"), "v1.3.0 archive mutations must share one mutex");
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

test("v1.3.0 config: safe defaults and legacy migration", () => {
  const clean = sanitizeConfig({});
  assert.equal(clean.intrusiveCssEnabled, true);
  assert.equal(clean.codeFenceHocEnabled, true, "HOC fold must default ON (true DOM reduction)");
  assert.equal(clean.codeBlockFoldEnabled, true, "pure-CSS code-block cap defaults ON");
  assert.equal(clean.containIsolationEnabled, true, "M4 container containment defaults ON");
  assert.equal(clean.domGuardEnabled, true, "DOM anomaly guard defaults ON");
  assert.equal(clean.rowOffscreenMode, "off", "M3 row offscreen must default OFF");
  assert.equal(clean.offscreenCssEnabled, false, "legacy offscreen flag stays OFF");
  assert.equal(clean.stepOffscreenEnabled, false, "removed M2 step-offscreen flag sanitizes to false");
  assert.equal(clean.streamCssTier1Enabled, false, "removed stream tier 1 flag sanitizes to false");
  assert.equal(clean.streamCssTier2Enabled, false, "removed stream tier 2 flag sanitizes to false");
  assert.equal(clean.acceptanceModeEnabled, false);
  assert.equal(clean.dataWindowClampEnabled, false, "removed M5 flag sanitizes to false");

  const bogus = sanitizeConfig({ rowOffscreenMode: "bogus", acceptanceModeEnabled: 1, dataWindowClampEnabled: "x", codeFenceHocEnabled: "no" });
  assert.equal(bogus.rowOffscreenMode, "off");
  assert.equal(bogus.acceptanceModeEnabled, false);
  assert.equal(bogus.dataWindowClampEnabled, false);
  assert.equal(bogus.codeFenceHocEnabled, true, "non-boolean HOC flag falls back to default ON");
  assert.equal(sanitizeConfig({ rowOffscreenEnabled: true }).rowOffscreenMode, "on", "v1.1.0 boolean true migrates to on");
  assert.equal(sanitizeConfig({ rowOffscreenEnabled: false }).rowOffscreenMode, "off", "v1.1.0 boolean false migrates to off");
  assert.equal(sanitizeConfig({}).rowOffscreenMode, "off", "missing legacy flag must stay off");
  assert.equal(sanitizeConfig({ rowOffscreenMode: "on" }).rowOffscreenMode, "on");
  assert.equal(sanitizeConfig({ rowOffscreenMode: "auto" }).rowOffscreenMode, "auto");
});

test("v1.3.0 module matrix: M1/M3/M4 + Fence HOC, dead features removed, package metadata", async () => {
  const [clientSrc, pkgRaw] = await Promise.all([
    readFile(new URL("../lib/client.js", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8")
  ]);
  const pkg = JSON.parse(pkgRaw);
  assert.equal(pkg.version, "1.6.0");
  assert.equal(pkg.dsh.client.external, undefined, "v1.3.0 must not depend on internal DSH client modules (M5 removed)");
  assert.equal(pkg.dsh.client.platform, "web");
  assert.equal(pkg.dsh.client.immediately, true);
  assert.equal(pkg.dsh.bundle.patch, "./cordis.patch.yml");
  assert.equal(pkg.engines.dsh, ">=0.3.0-alpha.1 <0.4.0-0");
  assert.ok(pkg.scripts.test.includes("test/v130-behavior.test.mjs"), "v1.3.0 behavior test must be part of npm test");
  assert.ok(pkg.scripts.test.includes("test/v140-behavior.test.mjs"), "v1.4.0 behavior test must be part of npm test");
  assert.ok(pkg.scripts.test.includes("test/v150-behavior.test.mjs"), "v1.5.0 behavior test must be part of npm test");
  assert.ok(pkg.scripts.test.includes("test/v160-behavior.test.mjs"), "v1.6.0 behavior test must be part of npm test");

  assert.match(clientSrc, /var VERSION = "1\.6\.0";/);
  const moduleCalls = clientSrc.match(/newIntrusiveModule\("m[1-7]"/g) || [];
  assert.equal(moduleCalls.length, 3, "only M1/M3/M4 modules may remain");
  for (const needle of [
    "M3_MODE_AUTO",
    "M3_MODE_ON",
    "M3_MODE_OFF",
    "rowOffscreenMode",
    "M3_MIN_ROWS_ON = 24",
    "supportsContentVisibility",
    "acceptanceModeEnabled",
    "recordAcceptanceSample",
    "exportAcceptanceReport",
    "doHealthCheck",
    'apiGet("health")',
    "健康检查（只读）",
    "FENCE_FOLD_ORDER = 90",
    "FENCE_FOLD_MIN_LINES = 55",
    "FENCE_FOLD_MIN_CHARS = 3000",
    "FENCE_PREVIEW_LINES = 12",
    "FENCE_PREVIEW_MAX_CHARS = 1600",
    "conversation.chat.markdown.fence",
    "FenceFoldLayer",
    "registerFenceFoldLayer",
    "foldedFenceMap",
    "fenceFoldSnapshot",
    "registerSettingsSection",
    "conversation.chat.markdown.fence"
  ]) {
    assert.ok(clientSrc.includes(needle), "missing v1.3.0 client anchor: " + needle);
  }
  for (const dead of ["M2_SELECTOR", "M7_RUNNING_SELECTOR", "M5_PATCH_SYMBOL", "M5_CLAMPED_MAX_MESSAGES = 120", "installDataWindowClamp", "uninstallDataWindowClamp", "delete mod.SessionEventStream.prototype.open", "MEDIA_SCOPE_SELECTOR", "var mediaWrites", "streamCssTier1Enabled", "streamCssTier2Enabled", "idleAnimPauseEnabled:", "streamDegradeEnabled", "sessionSwitchGuardEnabled"]) {
    assert.ok(!clientSrc.includes(dead), "dead v1.2.0 feature must be removed from client: " + dead);
  }
  const archiverSrc = await readFile(new URL("../lib/archiver.js", import.meta.url), "utf8");
  assert.ok(archiverSrc.includes("SESSION_ARCHIVE_OPTION_VARIANTS"), "A3 compatibility sentinel must try 0.3 option variants");
  assert.ok(archiverSrc.includes("stopActivity: true"), "A3 must keep the 0.3 archiveSession option");
  assert.ok(archiverSrc.includes("failureSummary"), "A2 must return an aggregated failure summary");
  assert.ok(archiverSrc.includes("invalidCount"), "A1 preview must report invalid segment counts");
});

test("v1.3.0 stop-the-bleeding: host security fixes, scanner env, unified archive lock", async () => {
  const [indexSrc, scannerSrc, configSrc, archiverSrc] = await Promise.all([
    readFile(new URL("../lib/index.js", import.meta.url), "utf8"),
    readFile(new URL("../lib/scanner.js", import.meta.url), "utf8"),
    readFile(new URL("../lib/config-store.js", import.meta.url), "utf8"),
    readFile(new URL("../lib/archiver.js", import.meta.url), "utf8")
  ]);
  assert.ok(!indexSrc.includes("dsh-qingzhou/reload") && !indexSrc.includes('reg("reload"'), "v1.3.0 must not expose the ESM-leaking /reload route");
  assert.ok(indexSrc.includes("withArchiveLock") && indexSrc.includes("archive-in-flight"), "all archive mutations must share one mutex");
  assert.ok(indexSrc.includes("syncAutoArchiveTimer") && indexSrc.includes("runAutoArchiveTick"), "auto-archive timer must be resynced on config change");
  assert.ok(!indexSrc.includes("archiveRunInFlight"), "per-route single-flight flags must be replaced by the shared mutex");
  assert.ok(scannerSrc.includes("KNOWN_HEAVY_BUNDLES") && scannerSrc.includes("dsh-cua(?:-bundle|-windows|-macos)?$"), "heavy bundle regex must cover CUA variants");
  assert.ok(scannerSrc.includes("scanProfileEnvironment(home, env = process.env)"), "profile scan must accept an injectable env");
  assert.ok(configSrc.includes("randomBytes(6)"), "config temp file must use a random nonce");
  assert.ok(configSrc.includes("unlink(tmp)") || configSrc.includes("rm(tmp"), "failed config write must clean up its temp file");
  assert.ok(archiverSrc.includes("SESSION_ARCHIVE_OPTION_VARIANTS"), "archive option variants must remain");
});
