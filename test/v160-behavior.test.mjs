import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, stat, utimes, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { DEFAULT_CONFIG, sanitizeConfig } from "../lib/config-store.js";
import { previewArchive, runArchive } from "../lib/archiver.js";
import {
  ASSETS_ARCHIVE_SUBDIR,
  assetsArchiveRoot,
  assetsIndexPath,
  categoryForAssetRelPath,
  isSafeAssetRelPath,
  listArchivedAssets,
  previewAssetArchive,
  readAssetsIndex,
  restoreArchivedAssets,
  runAssetArchive
} from "../lib/assets-archiver.js";
import { registerRoutes } from "../lib/index.js";

// ---------------------------------------------------------------------------
// v1.6.0 behavior: UX simplification helpers, high-DOM relief popover, sidebar
// size slots, monochrome settings icon, workspace exemptions, attachment/cache
// reversible archive, diagnostic report export, and docs metadata.
// ---------------------------------------------------------------------------

const MUTATION_HEADERS = Object.freeze({ "content-type": "application/json", "x-dsh-qingzhou": "1" });

function makeReact() {
  const effects = [];
  const React = {
    __idx: 0,
    __states: [],
    __refs: [],
    __cleanups: [],
    Fragment: Symbol.for("react.fragment"),
    createElement(type, props) {
      const children = Array.prototype.slice.call(arguments, 2);
      return { type, props: props || {}, children };
    },
    useState(init) {
      const i = React.__idx++;
      if (!(i in React.__states)) React.__states[i] = typeof init === "function" ? init() : init;
      return [React.__states[i], (v) => { React.__states[i] = typeof v === "function" ? v(React.__states[i]) : v; }];
    },
    useRef(init) {
      const i = React.__idx++;
      if (!(i in React.__refs)) React.__refs[i] = { current: init };
      return React.__refs[i];
    },
    useEffect(fn) {
      const i = React.__idx++;
      effects.push({ i, fn });
    },
    useMemo(fn) { return fn(); },
    runEffects() {
      while (effects.length > 0) {
        const { fn } = effects.shift();
        const cleanup = fn();
        if (typeof cleanup === "function") React.__cleanups.push(cleanup);
      }
    },
    cleanupEffects() {
      while (React.__cleanups.length > 0) {
        try { React.__cleanups.pop()(); } catch {}
      }
    },
    resetState() {
      React.cleanupEffects();
      React.__idx = 0;
      React.__states = [];
      React.__refs = [];
      effects.length = 0;
    }
  };
  return React;
}

function textOf(node) {
  if (node === null || node === undefined || node === false) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node.children) return textOf(node.children);
  return "";
}

function findNode(node, attr) {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = findNode(n, attr);
      if (hit) return hit;
    }
    return null;
  }
  if (node.props && node.props[attr] !== undefined) return node;
  if (node.children) return findNode(node.children, attr);
  return null;
}

function findButton(node, predicate) {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = findButton(n, predicate);
      if (hit) return hit;
    }
    return null;
  }
  if (node.type === "button") {
    const label = textOf(node);
    const ok = typeof predicate === "function" ? predicate(label, node) : label === predicate;
    if (ok) return node;
  }
  if (node.children) return findButton(node.children, predicate);
  return null;
}

async function loadClient(customReact, winExtra) {
  const clientSrc = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  let entry = null;
  const win = Object.assign({ innerHeight: 800 }, winExtra || {});
  new Function("window", clientSrc)(Object.assign(win, { __ModuleLoader__: { load(e) { entry = e; } } }));
  const React = customReact || makeReact();
  const plugin = entry.factory((spec) => {
    if (spec === "react") return React;
    throw new Error("unexpected require(" + spec + ")");
  });
  return { t: plugin.__test, plugin, React, clientSrc };
}

function withEnv(env, fn) {
  const keys = ["document", "window", "setTimeout", "clearTimeout", "localStorage"];
  const saved = new Map(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const set = (k, v) => {
    try { Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); } catch {}
  };
  for (const [k, v] of Object.entries(env)) if (v !== undefined) set(k, v);
  const restore = () => {
    for (const k of keys) {
      const d = saved.get(k);
      if (d) Object.defineProperty(globalThis, k, d);
      else { try { delete globalThis[k]; } catch {} }
    }
  };
  let out;
  try {
    out = fn();
  } catch (err) {
    restore();
    throw err;
  }
  if (out && typeof out.then === "function") return out.finally(restore);
  restore();
  return out;
}

function turnEntries(turns) {
  const out = [];
  for (let i = 0; i < turns; i++) {
    out.push({ type: "event", event: { type: "turn/start" } });
    out.push({ type: "event", event: { type: "user/message" } });
    out.push({ type: "event", event: { type: "assistant/message" } });
  }
  return out;
}

function makeDoc(opts = {}) {
  const rows = opts.rows || [];
  let domNodes = opts.domNodes ?? 18000;
  const toolButtons = opts.toolButtons || [];
  return {
    hidden: false,
    setDomNodes(n) { domNodes = n; },
    querySelectorAll(sel) {
      if (sel === "*") return { length: domNodes };
      if (sel === "[data-chat-flow-key]") return rows;
      if (sel.includes("[data-step-process]")) return toolButtons.filter((b) => b.expanded);
      return [];
    },
    querySelector(sel) {
      if (sel === "[data-conversation-scroll]") return opts.hasScroller ? {} : null;
      if (sel === "[data-chat-following-tail]") return opts.atBottom ? {} : null;
      if (sel === '[data-row-key^="session:"][aria-selected="true"]' && opts.sidebarSessionId) {
        return { getAttribute: () => "session:" + opts.sidebarSessionId };
      }
      return null;
    }
  };
}

function makeMultiSessions(defs) {
  const ids = Object.keys(defs);
  const byId = {};
  const bindings = {};
  for (const id of ids) {
    const d = defs[id];
    let entries = d.entries || turnEntries(30);
    const snap = Object.assign({ openState: "open", running: false, loadingOlder: false, hasMore: false }, d.snapshot || {});
    const subs = new Set();
    const evSubs = new Set();
    let trimCalls = 0;
    const session = {
      sessionId: id,
      getSnapshot: () => snap,
      subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
      bufferOlder() {
        trimCalls += 1;
        if (entries.length > 75) entries = entries.slice(-75);
      }
    };
    const eventSource = {
      getSnapshot: () => ({ entries }),
      subscribe(fn) { evSubs.add(fn); return () => evSubs.delete(fn); }
    };
    byId[id] = { retainedBy: d.retainedBy || {} };
    bindings[id] = {
      sessionId: id,
      session,
      eventSource,
      getTrimCalls: () => trimCalls
    };
  }
  const svc = {
    list: { getSnapshot: () => ({ ids, byId }) },
    binding: (id) => bindings[id] || null
  };
  return { svc, bindings, ctx: { get: (k) => (k === "sessions" ? svc : undefined) } };
}

async function makeTempHome() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "dsh-qingzhou-v160-"));
  const old = new Date(Date.now() - 45 * 86_400_000);
  // Two workspaces, two old sessions (for workspace exemption + sidebar sizes).
  for (const [ws, sid, bytes] of [["ws-exempt", "session-exempt-1", 4096], ["ws-keep", "session-keep-1", 8192]]) {
    await mkdir(path.join(dir, "sessions", ws, sid), { recursive: true });
    const f = path.join(dir, "sessions", ws, sid, "session.v4.jsonl.zstd");
    await writeFile(f, "x".repeat(bytes));
    await utimes(f, old, old);
    await utimes(path.join(dir, "sessions", ws, sid), old, old);
  }
  // Safe asset roots + forbidden directories.
  await mkdir(path.join(dir, "attachments", "v1", "objects", "ab"), { recursive: true });
  await writeFile(path.join(dir, "attachments", "v1", "objects", "ab", "old-attachment.bin"), "a".repeat(4096));
  await utimes(path.join(dir, "attachments", "v1", "objects", "ab", "old-attachment.bin"), old, old);

  await mkdir(path.join(dir, "cache", "v1"), { recursive: true });
  await writeFile(path.join(dir, "cache", "v1", "old-blob.bin"), "b".repeat(2048));
  await utimes(path.join(dir, "cache", "v1", "old-blob.bin"), old, old);

  await mkdir(path.join(dir, "cache", "attachments"), { recursive: true });
  await writeFile(path.join(dir, "cache", "attachments", "thumb.bin"), "c".repeat(1024));
  await utimes(path.join(dir, "cache", "attachments", "thumb.bin"), old, old);

  await mkdir(path.join(dir, "cache", "antigravity-acp"), { recursive: true });
  await writeFile(path.join(dir, "cache", "antigravity-acp", "state.bin"), "d".repeat(8192));
  await utimes(path.join(dir, "cache", "antigravity-acp", "state.bin"), old, old);

  await mkdir(path.join(dir, "cache", "v1", "nested"), { recursive: true });
  await writeFile(path.join(dir, "cache", "v1", "fresh.bin"), "e".repeat(2048));
  return dir;
}

// ---------------------------------------------------------------------------
// 1. Config defaults & sanitize
// ---------------------------------------------------------------------------
test("v1.6.0 config: new UX/archive fields sanitize safely with sane bounds", () => {
  assert.equal(DEFAULT_CONFIG.headerDomWarnThreshold, 12000);
  assert.equal(DEFAULT_CONFIG.sidebarSizeBadgeEnabled, true);
  assert.deepEqual(DEFAULT_CONFIG.exemptWorkspaces, []);

  const clamped = sanitizeConfig({
    headerDomWarnThreshold: 999999,
    sidebarSizeBadgeEnabled: false,
    exemptWorkspaces: [" ws-a ", "ws-a", "", "ws-b", null, 123, "x".repeat(250)]
  });
  assert.equal(clamped.headerDomWarnThreshold, 100000);
  assert.equal(clamped.sidebarSizeBadgeEnabled, false);
  assert.deepEqual(clamped.exemptWorkspaces, ["ws-a", "ws-b"]);

  const low = sanitizeConfig({ headerDomWarnThreshold: 10 });
  assert.equal(low.headerDomWarnThreshold, 4000, "DOM warning threshold must clamp to >= 4000");
  assert.equal(sanitizeConfig({ headerDomWarnThreshold: "nope" }).headerDomWarnThreshold, 12000);
  assert.equal(sanitizeConfig({ sidebarSizeBadgeEnabled: "yes" }).sidebarSizeBadgeEnabled, true);

  const many = sanitizeConfig({ exemptWorkspaces: Array.from({ length: 300 }, (_, i) => "ws-" + i) });
  assert.equal(many.exemptWorkspaces.length, 200, "exempt workspace list must be capped at 200");
});

// ---------------------------------------------------------------------------
// 2. Asset archive: strict safe roots + reversible round-trip
// ---------------------------------------------------------------------------
test("v1.6.0 assets-archiver: only safe roots, preview excludes active/forbidden dirs, archive+restore round-trip", async () => {
  assert.equal(categoryForAssetRelPath("attachments/v1/objects/ab/file.bin"), "attachments");
  assert.equal(categoryForAssetRelPath("cache/attachments/thumb.bin"), "cache");
  assert.equal(categoryForAssetRelPath("cache/v1/blob.bin"), "cache");
  assert.equal(categoryForAssetRelPath("cache/antigravity-acp/state.bin"), "");
  assert.equal(categoryForAssetRelPath("sessions/ws/s1/session.v4.jsonl.zstd"), "");

  assert.equal(isSafeAssetRelPath("attachments/v1/objects/ab/file.bin"), true);
  assert.equal(isSafeAssetRelPath("cache/v1/blob.bin"), true);
  assert.equal(isSafeAssetRelPath("cache/antigravity-acp/state.bin"), false, "plugin runtime cache must be excluded");
  assert.equal(isSafeAssetRelPath("sessions/ws/s1/x.bin"), false);
  assert.equal(isSafeAssetRelPath("cache/v1/../../evil.bin"), false);
  assert.equal(isSafeAssetRelPath("cache/v1/"), false);

  const home = await makeTempHome();
  try {
    const preview = await previewAssetArchive(home, { scope: "all", minAgeDays: 30, minSizeKB: 1 });
    assert.equal(preview.ok, true);
    assert.equal(preview.matchedCount, 3, "only the three old safe-root blobs qualify");
    assert.equal(preview.skippedActive, 1, "fresh cache/v1/fresh.bin must be skipped by the active-file guard");
    assert.deepEqual(
      preview.items.map((it) => it.relPath).sort(),
      ["attachments/v1/objects/ab/old-attachment.bin", "cache/attachments/thumb.bin", "cache/v1/old-blob.bin"]
    );

    // Disallowed path must be rejected at run time too.
    const bad = await runAssetArchive(home, ["cache/antigravity-acp/state.bin"]);
    assert.equal(bad.movedCount, 0, "rejected run reports zero moved files");
    assert.equal(bad.failedCount, 1);
    assert.equal(bad.failed[0].reason, "unsafe-or-disallowed-path");
    assert.equal((await stat(path.join(home, "cache", "antigravity-acp", "state.bin"))).isFile(), true);

    const run = await runAssetArchive(home, preview.items);
    assert.equal(run.ok, true);
    assert.equal(run.movedCount, 3);
    assert.equal(run.failedCount, 0);

    // Originals are moved (not deleted) into sessions-archive/_assets and indexed.
    await assert.rejects(() => stat(path.join(home, "attachments", "v1", "objects", "ab", "old-attachment.bin")));
    const archivedFile = path.join(assetsArchiveRoot(home), "attachments", "v1", "objects", "ab", "old-attachment.bin");
    assert.equal((await stat(archivedFile)).isFile(), true);
    assert.equal(path.basename(assetsArchiveRoot(home)), ASSETS_ARCHIVE_SUBDIR);
    assert.equal(path.basename(assetsIndexPath(home)), "assets-index.json");

    const idx = await readAssetsIndex(home);
    assert.equal(idx.entries.length, 3);
    const listed = await listArchivedAssets(home, "old-attachment");
    assert.equal(listed.matchedCount, 1);
    assert.equal(listed.entries[0].relPath, "attachments/v1/objects/ab/old-attachment.bin");
    assert.equal(listed.entries[0].category, "attachments");

    // Restore puts every blob back at its exact original path and clears the index.
    const restored = await restoreArchivedAssets(home, preview.items);
    assert.equal(restored.ok, true);
    assert.equal(restored.restoredCount, 3);
    assert.equal((await stat(path.join(home, "attachments", "v1", "objects", "ab", "old-attachment.bin"))).isFile(), true);
    assert.equal((await stat(path.join(home, "cache", "v1", "old-blob.bin"))).isFile(), true);
    assert.equal((await readAssetsIndex(home)).entries.length, 0);
    assert.equal((await stat(path.join(home, "cache", "antigravity-acp", "state.bin"))).isFile(), true, "forbidden dirs must never be touched");
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 3. Workspace exemptions
// ---------------------------------------------------------------------------
test("v1.6.0 archiver: exemptWorkspaces are skipped in preview and refused in runArchive", async () => {
  const home = await makeTempHome();
  try {
    const preview = await previewArchive(home, { minAgeDays: 0, minSizeMB: 0, exemptWorkspaces: ["ws-exempt"] });
    assert.equal(preview.ok, true);
    assert.equal(preview.skipped.exempt, 1, "exempt workspace must be counted as skipped.exempt");
    assert.deepEqual(preview.items.map((it) => it.sessionId), ["session-keep-1"]);

    const blocked = await runArchive(home, [{ workspace: "ws-exempt", sessionId: "session-exempt-1" }], {
      exemptWorkspaces: ["ws-exempt"]
    });
    assert.equal(blocked.movedCount, 0);
    assert.equal(blocked.failedCount, 1);
    assert.equal(blocked.failed[0].reason, "workspace-exempt");
    assert.equal((await stat(path.join(home, "sessions", "ws-exempt", "session-exempt-1"))).isDirectory(), true);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 4. Host routes: sidebar sizes cache, assets endpoints, exemptWorkspaces wiring
// ---------------------------------------------------------------------------
test("v1.6.0 host routes: sessions/sizes cache, assets preview/list, exemptWorkspaces reflected after invalidation", async () => {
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
    try {
      const sizesRoute = routes.get("/api/dsh-qingzhou/sessions/sizes");
      assert.ok(sizesRoute, "sessions/sizes route must be registered");
      const r1 = await sizesRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/sessions/sizes", { method: "GET" }));
      const j1 = await r1.json();
      assert.equal(j1.ok, true);
      assert.equal(j1.thresholdMB, 5);
      assert.ok(j1.byId["session-keep-1"], "session sizes must include scanned sessions");
      assert.equal(j1.byId["session-keep-1"].exempt, false);

      // Cached: a second call returns the same payload object/updatedAt.
      const r2 = await sizesRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/sessions/sizes", { method: "GET" }));
      const j2 = await r2.json();
      assert.equal(j2.updatedAt, j1.updatedAt, "sessions/sizes must be served from the 60s cache");

      // Exempt a workspace; cache must still serve the old snapshot until invalidated.
      const cfgRoute = routes.get("/api/dsh-qingzhou/config");
      const save = await cfgRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/config", {
        method: "POST",
        headers: MUTATION_HEADERS,
        body: JSON.stringify({ value: { exemptWorkspaces: ["ws-exempt"] } })
      }));
      assert.equal((await save.json()).ok, true);
      const cached = await (await sizesRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/sessions/sizes", { method: "GET" }))).json();
      assert.equal(cached.byId["session-exempt-1"].exempt, false, "cached payload is expected before invalidation");

      // archive/run invalidates the cache even when the batch is empty (400).
      const runRoute = routes.get("/api/dsh-qingzhou/archive/run");
      await runRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/archive/run", {
        method: "POST",
        headers: MUTATION_HEADERS,
        body: JSON.stringify({ items: [] })
      }));
      const fresh = await (await sizesRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/sessions/sizes", { method: "GET" }))).json();
      assert.equal(fresh.byId["session-exempt-1"].exempt, true, "exempt flag must refresh after cache invalidation");

      // Assets preview route sees the old safe-root blobs.
      const previewRoute = routes.get("/api/dsh-qingzhou/assets/preview");
      const pv = await previewRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/assets/preview", {
        method: "POST",
        headers: MUTATION_HEADERS,
        body: JSON.stringify({ scope: "all", minAgeDays: 30, minSizeKB: 1 })
      }));
      const pj = await pv.json();
      assert.equal(pj.ok, true);
      assert.equal(pj.matchedCount, 3);

      // Assets list route is registered and returns an empty archive index initially.
      const listRoute = routes.get("/api/dsh-qingzhou/assets/list");
      const lj = await (await listRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/assets/list", { method: "GET" }))).json();
      assert.equal(lj.ok, true);
      assert.equal(lj.totalCount, 0);
    } finally {
      dispose();
    }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 5. High-DOM relief popover in HeaderTrimPill
// ---------------------------------------------------------------------------
test("v1.6.0 HeaderTrimPill: shows high-DOM relief pill below 50-message floor and confirms soft reload", async () => {
  const { t, React } = await loadClient(null, { location: { reload: () => { reloadCalls += 1; } } });
  let reloadCalls = 0;
  const timers = [];
  const store = new Map();
  const fakeLS = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };
  try {
    const doc = makeDoc({ rows: [{}, {}], hasScroller: true, atBottom: true, domNodes: 22000 });
    const ms = makeMultiSessions({ s1: { retainedBy: { mainView: 1 }, entries: turnEntries(3) } });
    withEnv({
      document: doc,
      window: { innerHeight: 800 },
      localStorage: fakeLS,
      setTimeout: (fn) => { timers.push(fn); return timers.length; },
      clearTimeout: () => {}
    }, () => {
      t.setActiveCtx(ms.ctx);
      t.setRuntimeConfig(Object.assign({}, t.getDefaultConfig(), { headerTrimPillEnabled: true, headerDomWarnThreshold: 12000 }));
      React.resetState();
      let tree = t.HeaderTrimPill({ sessionId: "s1" });
      const domPill = findNode(tree, "data-qz-header-dom-pill");
      assert.ok(domPill, "high DOM with no trimmable events must still show a relief pill");
      assert.match(textOf(domPill), /DOM 22k/);
      assert.equal(findNode(tree, "data-qz-header-trim"), null, "no trim pill when nothing can be trimmed");

      domPill.props.onClick();
      React.__idx = 0;
      tree = t.HeaderTrimPill({ sessionId: "s1" });
      const popover = findNode(tree, "data-qz-header-relief-popover");
      assert.ok(popover, "clicking the DOM pill opens the relief popover");
      assert.ok(findNode(tree, "data-qz-relief-collapse-tools"));
      assert.ok(findNode(tree, "data-qz-relief-fold-fences"));
      const reloadBtn = findNode(tree, "data-qz-relief-reload");
      assert.ok(reloadBtn);

      reloadBtn.props.onClick();
      React.__idx = 0;
      tree = t.HeaderTrimPill({ sessionId: "s1" });
      const confirmBtn = findNode(tree, "data-qz-relief-reload-confirm");
      assert.ok(confirmBtn, "soft reload must require inline confirmation");
      confirmBtn.props.onClick();
      assert.equal(reloadCalls, 0, "reload is deferred briefly so state can flush");
      assert.ok(timers.length >= 1, "soft reload must schedule a timer");
      for (const fn of timers) { try { fn(); } catch {} }
      assert.equal(reloadCalls, 1, "confirmed soft reload must call window.location.reload()");
    });
  } finally {
    React.resetState();
    t.setActiveCtx(null);
    t.setRuntimeConfig(t.getDefaultConfig());
  }
});

test("v1.6.0 tool-group relief: counts expanded groups and collapses them via native toggle clicks", async () => {
  const { t } = await loadClient();
  const buttons = [
    { expanded: true, clicks: 0, click() { this.clicks++; this.expanded = false; } },
    { expanded: true, clicks: 0, click() { this.clicks++; this.expanded = false; } },
    { expanded: false, clicks: 0, click() { this.clicks++; this.expanded = true; } }
  ];
  const doc = makeDoc({ toolButtons: buttons });
  withEnv({ document: doc }, () => {
    assert.equal(t.countExpandedToolGroups(), 2);
    const res = t.collapseExpandedToolGroups();
    assert.equal(res.collapsed, 2);
    assert.equal(res.remaining, 0);
    assert.equal(buttons[0].clicks, 1);
    assert.equal(buttons[1].clicks, 1);
    assert.equal(buttons[2].clicks, 0, "already-collapsed groups must not be toggled open");
  });
});

// ---------------------------------------------------------------------------
// 6. Sidebar size badge & hover info
// ---------------------------------------------------------------------------
test("v1.6.0 SidebarSessionSizeBadge / HoverInfo: threshold gating, exempt label, disabled switch", async () => {
  const { t, React } = await loadClient();
  try {
    t.setRuntimeConfig(Object.assign({}, t.getDefaultConfig(), { sidebarSizeBadgeEnabled: true }));
    t.setSidebarSizesForTest({
      thresholdMB: 5,
      byId: {
        big: { mb: 12.4, ageDays: 3, workspace: "ws", exempt: false },
        old: { mb: 8, ageDays: 40, workspace: "ws-exempt", exempt: true },
        small: { mb: 2, ageDays: 1, workspace: "ws", exempt: false }
      }
    });

    React.resetState();
    const big = t.SidebarSessionSizeBadge({ sessionId: "big" });
    const badge = findNode(big, "data-qz-sidebar-size");
    assert.ok(badge, "sessions >= threshold must render a badge");
    assert.equal(textOf(badge), "12M");

    React.resetState();
    assert.equal(t.SidebarSessionSizeBadge({ sessionId: "small" }), null, "below-threshold sessions stay clean");
    React.resetState();
    assert.equal(t.SidebarSessionSizeBadge({ sessionId: "missing" }), null);

    React.resetState();
    const hoverOld = t.SidebarSessionHoverInfo({ sessionId: "old" });
    assert.match(textOf(findNode(hoverOld, "data-qz-sidebar-hover")), /轻舟 · 8 MB · 40 天前 · 工作区已豁免/);
    React.resetState();
    const hoverBig = t.SidebarSessionHoverInfo({ sessionId: "big" });
    assert.match(textOf(findNode(hoverBig, "data-qz-sidebar-hover")), /可冷归档/);

    t.setRuntimeConfig(Object.assign({}, t.getDefaultConfig(), { sidebarSizeBadgeEnabled: false }));
    React.resetState();
    assert.equal(t.SidebarSessionSizeBadge({ sessionId: "big" }), null, "disabled badge switch must hide the slot");
    React.resetState();
    assert.equal(t.SidebarSessionHoverInfo({ sessionId: "big" }), null, "disabled switch must hide hover info too");
  } finally {
    React.resetState();
    t.setRuntimeConfig(t.getDefaultConfig());
  }
});

// ---------------------------------------------------------------------------
// 7. Monochrome settings icon
// ---------------------------------------------------------------------------
test("v1.6.0 QingzhouSettingsIcon: pure currentColor outline, no gradients, no text", async () => {
  const { t, React, clientSrc } = await loadClient();
  try {
    React.resetState();
    const tree = t.QingzhouSettingsIcon({ size: 18 });
    const svg = findNode(tree, "data-qz-settings-icon");
    assert.ok(svg);
    assert.equal(svg.type, "svg");
    assert.equal(svg.props.width, 18);
    assert.equal(svg.props.height, 18);
    assert.equal(svg.props.stroke, "currentColor");
    assert.equal(svg.props.fill, "none");
    assert.equal(textOf(tree), "");
    const serialized = JSON.stringify(tree);
    assert.equal(/linearGradient|radialGradient|url\(#/.test(serialized), false, "settings icon must not use gradients");
    assert.equal(/"fill":"(?!none)/.test(serialized), false, "no child shape may hardcode a fill color");
    assert.ok(clientSrc.includes("settings.section.icon"), "icon must be registered through the official settings.section.icon slot");
  } finally {
    React.resetState();
  }
});

// ---------------------------------------------------------------------------
// 8. Diagnostic report export
// ---------------------------------------------------------------------------
test("v1.6.0 buildDiagnosticReport: markdown & JSON include 30s LoAF frames, phases and node composition", async () => {
  const { t } = await loadClient();
  const state = {
    rendererMemory: { domNodes: 30333, jsHeapUsedMB: 12.3 },
    trimInfo: { mountedMessages: 6, mountedTurns: 3, trimEvents: 0 },
    nodeDiag: { topRows: 3, nestedRows: 2, stepGroups: 1, preCount: 2, foldedFences: 1 },
    ltDiag: { running: false, supported: true, mode: "longtask", count: 2, totalMs: 90, hasPhaseData: false },
    loaf: {
      running: false,
      supported: true,
      mode: "loaf",
      frames: 12,
      totalMs: 340,
      hasPhaseData: true,
      scriptMs: 100,
      renderMs: 120,
      styleLayoutMs: 30,
      forcedStyleLayoutMs: 50,
      finishedAt: "2026-12-22T00:00:00.000Z"
    },
    health: { summary: { ok: true } }
  };
  const md = t.buildDiagnosticReport("md", state);
  assert.match(md, /# 轻舟（dsh-qingzhou）诊断报告 v1\.6\.1/);
  assert.match(md, /DOM 30,333/);
  assert.match(md, /节点构成: 顶层行 3 \/ 嵌套行 2 · 工具组 1 · `<pre>` 2 · HOC 已折叠 1 段/);
  assert.match(md, /5 秒滚动采样 \(longtask\): 2 次 · 阻塞 90 ms/);
  assert.match(md, /30 秒深度归因 \(loaf\): 12 次 · 阻塞 340 ms（脚本 100 \/ 渲染 120 \/ 样式布局 30 ms）/);
  assert.ok(!md.includes("undefined"), "markdown report must not contain undefined fields");

  const json = JSON.parse(t.buildDiagnosticReport("json", state));
  assert.equal(json.plugin, "dsh-qingzhou");
  assert.equal(json.version, "1.6.1");
  assert.equal(json.loafSample30s.frames, 12);
  assert.equal(json.loafSample30s.scriptMs, 100);
  assert.equal(json.nodeComposition.foldedFences, 1);
});

// ---------------------------------------------------------------------------
// 9. Package/locale/docs metadata for the DSH plugin detail page
// ---------------------------------------------------------------------------
test("v1.6.0 official detail metadata: docs/DETAIL*.md + preview.svg shipped, locales reference them", async () => {
  const [pkgRaw, enRaw, zhRaw, detailEn, detailZh, preview, iconRaw] = await Promise.all([
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../locale/en.json", import.meta.url), "utf8"),
    readFile(new URL("../locale/zh.json", import.meta.url), "utf8"),
    readFile(new URL("../docs/DETAIL.md", import.meta.url), "utf8"),
    readFile(new URL("../docs/DETAIL.zh.md", import.meta.url), "utf8"),
    readFile(new URL("../docs/preview.svg", import.meta.url), "utf8"),
    readFile(new URL("../icon.svg", import.meta.url), "utf8")
  ]);
  const pkg = JSON.parse(pkgRaw);
  const en = JSON.parse(enRaw);
  const zh = JSON.parse(zhRaw);
  assert.equal(pkg.version, "1.6.1");
  assert.ok(Array.isArray(pkg.files) && pkg.files.includes("docs/"), "package files must ship docs/");
  assert.equal(en.meta.detail, "docs/DETAIL.md");
  assert.equal(zh.meta.detail, "docs/DETAIL.zh.md");
  assert.ok(en.meta.description.length > 40);
  assert.ok(zh.meta.description.includes("零轮询"));

  assert.equal(detailEn.trim(), "![Qingzhou performance guard overview](preview.svg)");
  assert.equal(detailZh.trim(), "![轻舟性能护航界面概览](preview.svg)");
  assert.equal((detailEn.match(/!\[/g) || []).length, 1, "detail doc must contain exactly one image");
  assert.match(preview, /<svg[^>]*width="640"[^>]*height="300"[^>]*viewBox="0 0 640 300"/);
  assert.ok(!/<text[\s>]/.test(preview), "detail image must not contain text elements");
  assert.ok(!/<script[\s>]/.test(preview), "detail image must not contain scripts");
  assert.ok(!/<image[\s>]/.test(preview), "detail image must be self-contained");
  assert.ok(!/<foreignObject[\s>]/.test(preview), "detail image must not embed HTML");
  assert.ok(Buffer.byteLength(preview) < 1024 * 1024, "detail image must stay under 1 MiB");
  assert.match(iconRaw, /<svg[^>]*width="36"[^>]*height="36"[^>]*viewBox="0 0 36 36"/);
});

// ---------------------------------------------------------------------------
// 10. SettingsPanel render smoke test (regression: undefined variables crashed
// the real settings.section slot and made the whole page disappear)
// ---------------------------------------------------------------------------
test("v1.6.0 SettingsPanel renders without throwing in all three tabs", async () => {
  const { t, React } = await loadClient();
  const win = {
    location: { protocol: "http:", href: "http://127.0.0.1/" },
    addEventListener() {},
    removeEventListener() {},
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }
  };
  const doc = {
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
    visibilityState: "visible"
  };
  try {
    await withEnv({ window: win, document: doc, localStorage: win.localStorage }, () => {
      React.resetState();
      const tree = t.SettingsPanel();
      assert.ok(tree, "SettingsPanel must return a render tree");
      const text = textOf(tree);
      assert.match(text, /轻舟/);
      assert.match(text, /概览/);
      assert.match(text, /体检/);
      assert.match(text, /归档/);
      assert.match(text, /收紧旧轮次/);
      assert.match(text, /长对话渲染减负/);

      for (const tab of ["doctor", "archive"]) {
        React.resetState();
        React.__states[0] = tab;
        const tabTree = t.SettingsPanel();
        assert.ok(tabTree, "SettingsPanel must render tab " + tab);
        assert.match(textOf(tabTree), /轻舟/);
      }
    });
  } finally {
    React.resetState();
  }
});
