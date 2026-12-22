import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

import { DEFAULT_CONFIG, sanitizeConfig } from "../lib/config-store.js";

// ---------------------------------------------------------------------------
// v1.5.0 behavior: Settings trim fallback, 2-step force trim, HeaderTrimPill,
// outer DiffFenceFoldLayer, dynamic fence thresholds, disposers, and metadata
// ---------------------------------------------------------------------------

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

async function loadClient(customReact) {
  const clientSrc = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  let entry = null;
  const win = { innerHeight: 800 };
  new Function("window", clientSrc)(Object.assign(win, { __ModuleLoader__: { load(e) { entry = e; } } }));
  const React = customReact || makeReact();
  const plugin = entry.factory((spec) => {
    if (spec === "react") return React;
    throw new Error("unexpected require(" + spec + ")");
  });
  return { t: plugin.__test, plugin, React, clientSrc };
}

function withEnv(env, fn) {
  const keys = ["document", "window", "setTimeout", "clearTimeout"];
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

function turnEntries(turns, extraToolsPerTurn = 0) {
  const out = [];
  for (let i = 0; i < turns; i++) {
    out.push({ type: "event", event: { type: "turn/start" } });
    out.push({ type: "event", event: { type: "user/message" } });
    for (let k = 0; k < extraToolsPerTurn; k++) {
      out.push({ type: "event", event: { type: "tool/call" } });
      out.push({ type: "event", event: { type: "tool/result" } });
    }
    out.push({ type: "event", event: { type: "assistant/message" } });
  }
  return out;
}

function makeDoc(opts = {}) {
  const rows = opts.rows || [];
  let domNodes = opts.domNodes ?? 18000;
  return {
    hidden: false,
    setDomNodes(n) { domNodes = n; },
    querySelectorAll(sel) {
      if (sel === "*") return { length: domNodes };
      if (sel === "[data-chat-flow-key]") return rows;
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
        // Simulate real bufferOlder() trimming older entries before tailPageStart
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
      getTrimCalls: () => trimCalls,
      setEntries: (next) => { entries = next; }
    };
  }
  const svc = {
    list: { getSnapshot: () => ({ ids, byId }) },
    binding: (id) => bindings[id] || null
  };
  return { svc, bindings, ctx: { get: (k) => (k === "sessions" ? svc : undefined) } };
}

test("v1.5.0 config-store: new toggles & fence thresholds sanitize safely while keeping M3 and autoTrim OFF", () => {
  assert.equal(DEFAULT_CONFIG.rowOffscreenMode, "off");
  assert.equal(DEFAULT_CONFIG.autoTrimEnabled, false);
  assert.equal(DEFAULT_CONFIG.headerTrimPillEnabled, true);
  assert.equal(DEFAULT_CONFIG.diffFenceHocEnabled, true);
  assert.equal(DEFAULT_CONFIG.fenceFoldMinLines, 55);
  assert.equal(DEFAULT_CONFIG.fenceFoldMinChars, 3000);

  const clamped = sanitizeConfig({
    headerTrimPillEnabled: false,
    diffFenceHocEnabled: false,
    fenceFoldMinLines: 2,
    fenceFoldMinChars: 999999
  });
  assert.equal(clamped.headerTrimPillEnabled, false);
  assert.equal(clamped.diffFenceHocEnabled, false);
  assert.equal(clamped.fenceFoldMinLines, 15, "fenceFoldMinLines must clamp to floor 15");
  assert.equal(clamped.fenceFoldMinChars, 50000, "fenceFoldMinChars must clamp to ceiling 50000");
  assert.equal(clamped.rowOffscreenMode, "off");
  assert.equal(clamped.autoTrimEnabled, false);
});

test("v1.5.0 trim fix: Settings replacing main view (mainView=0, recentViews=1) still resolves and trims", async () => {
  const { t } = await loadClient();
  const timers = [];
  const fakeSetTimeout = (fn, ms) => { const h = { fn, ms }; timers.push(h); return h; };
  const fakeClearTimeout = (h) => { const i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1); };
  try {
    // Simulate Settings panel open: ChatView unmounted -> no scroller, no rows, no following-tail, mainView=0!
    const doc = makeDoc({ rows: [], hasScroller: false, atBottom: false, domNodes: 24000 });
    const ms = makeMultiSessions({
      s1: { retainedBy: { mainView: 0, recentViews: 1 }, entries: turnEntries(32) }
    });
    withEnv({ document: doc, window: { innerHeight: 800 }, setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout }, () => {
      t.resetTrimReceipt();
      t.setActiveCtx(ms.ctx);

      const resolved = t.resolveSessionBinding();
      assert.ok(resolved, "must resolve recentViews session when Settings unmounts mainView");
      assert.equal(resolved.sessionId, "s1");
      assert.equal(resolved.source, "recentViews");

      const info = t.readTrimInfo();
      assert.equal(info.chatMounted, false, "Settings page should detect chatMounted=false");
      assert.equal(info.canTrim, true, "must allow trimming from Settings without requiring [data-chat-following-tail]: " + info.reason);
      assert.equal(info.mountedMessages, 64);
      assert.equal(info.mountedTurns, 32);
      assert.ok(info.trimEvents > 0);

      // Trim records before/after event counts and populates afterDom after the one-shot flush timer.
      const res = t.trimCurrentSession();
      assert.equal(res.ok, true);
      assert.equal(ms.bindings.s1.getTrimCalls(), 1);
      assert.equal(res.receipt.beforeEvents, 96);
      assert.equal(res.receipt.afterEvents, 75);
      assert.equal(res.receipt.beforeDom, 24000);
      assert.equal(res.receipt.afterDom, null);

      doc.setDomNodes(5200);
      while (timers.length > 0) timers.shift().fn();
      assert.equal(t.getLastTrimReceipt().afterDom, 5200);
    });
  } finally {
    t.setActiveCtx(null);
    t.resetTrimReceipt();
  }
});

test("v1.5.0 trim fix: explains 50-message/2-turn floor when DOM is high with heavy tool turns (<50 messages)", async () => {
  const { t } = await loadClient();
  try {
    // 3 heavy turns with 40 tool calls each = 249 events, 30,333 DOM, but only 6 messages (< 50)!
    const doc = makeDoc({ rows: [{}, {}], hasScroller: true, atBottom: true, domNodes: 30333 });
    const ms = makeMultiSessions({
      heavy: { retainedBy: { mainView: 1 }, entries: turnEntries(3, 40) }
    });
    withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      t.setActiveCtx(ms.ctx);
      const info = t.readTrimInfo();
      assert.equal(info.mountedMessages, 6);
      assert.equal(info.mountedTurns, 3);
      assert.equal(info.trimEvents, 0);
      assert.equal(info.canTrim, false);
      assert.match(info.reason, /6 条消息 \/ 3 轮/);
      assert.match(info.reason, /最低保留 50 条消息且 ≥2 轮/);
      assert.match(info.reason, /软刷新前端界面/);
    });
  } finally {
    t.setActiveCtx(null);
  }
});

test("v1.5.0 trim fix: scrolled-up chat supports manual forceNotAtBottom while autoTrim stays blocked", async () => {
  const { t } = await loadClient();
  try {
    const doc = makeDoc({ rows: [{}, {}], hasScroller: true, atBottom: false, domNodes: 22000 });
    const ms = makeMultiSessions({
      s1: { retainedBy: { mainView: 1 }, entries: turnEntries(32) }
    });
    withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      t.setActiveCtx(ms.ctx);
      t.setRuntimeConfig({ autoTrimEnabled: true, autoTrimDomThreshold: 10000 });

      const info = t.readTrimInfo();
      assert.equal(info.chatMounted, true);
      assert.equal(info.atBottom, false);
      assert.equal(info.canTrim, false);
      assert.equal(info.canForceTrim, true, "manual force trim must be offered when only !atBottom fails");

      // Default trimCurrentSession() & evaluateAutoTrim() both refuse when scrolled up.
      assert.equal(t.trimCurrentSession().ok, false);
      t.evaluateAutoTrim();
      assert.equal(ms.bindings.s1.getTrimCalls(), 0, "autoTrim must NEVER run when not at bottom");

      // Explicit 2-step confirmed manual force trim succeeds.
      const forced = t.trimCurrentSession({ forceNotAtBottom: true });
      assert.equal(forced.ok, true);
      assert.equal(forced.receipt.forcedNotAtBottom, true);
      assert.equal(ms.bindings.s1.getTrimCalls(), 1);
    });
  } finally {
    t.setActiveCtx(null);
    t.resetTrimReceipt();
  }
});

test("v1.5.0 HeaderTrimPill: auto-hides when disabled or short, 1-click trims at tail, 2-step confirms when scrolled up", async () => {
  const { t, React } = await loadClient();
  try {
    const doc = makeDoc({ rows: [{}, {}], hasScroller: true, atBottom: true, domNodes: 22000 });
    const ms = makeMultiSessions({
      s1: { retainedBy: { mainView: 1 }, entries: turnEntries(32) },
      short: { retainedBy: { mainView: 0 }, entries: turnEntries(4) }
    });
    withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      t.setActiveCtx(ms.ctx);

      // Disabled via config -> null
      t.setRuntimeConfig({ headerTrimPillEnabled: false });
      React.resetState();
      assert.equal(t.HeaderTrimPill({ sessionId: "s1" }), null);

      // Short session (nothing trimmable) + below high-DOM threshold -> null (zero header clutter)
      t.setRuntimeConfig({ headerTrimPillEnabled: true, headerDomWarnThreshold: 50000 });
      React.resetState();
      assert.equal(t.HeaderTrimPill({ sessionId: "short" }), null);

      // Trimmable at tail -> renders compact pill and trims in 1 click
      React.resetState();
      let tree = t.HeaderTrimPill({ sessionId: "s1" });
      const pill = findNode(tree, "data-qz-header-trim");
      assert.ok(pill, "trimmable session must show header trim pill");
      assert.match(textOf(pill), /收紧 -\d+/);
      pill.props.onClick();
      assert.equal(ms.bindings.s1.getTrimCalls(), 1);

      React.__idx = 0;
      tree = t.HeaderTrimPill({ sessionId: "s1" });
      assert.ok(findNode(tree, "data-qz-header-trim-flash"), "must flash concise receipt right after trim");

      // Scrolled up -> 1st click enters inline confirm without trimming; confirm button trims
      const docUp = makeDoc({ rows: [{}, {}], hasScroller: true, atBottom: false, domNodes: 22000 });
      const msUp = makeMultiSessions({
        s2: { retainedBy: { mainView: 1 }, entries: turnEntries(32) }
      });
      withEnv({ document: docUp, window: { innerHeight: 800 } }, () => {
        t.setActiveCtx(msUp.ctx);
        React.resetState();
        let upTree = t.HeaderTrimPill({ sessionId: "s2" });
        const upBtn = findNode(upTree, "data-qz-header-trim");
        assert.ok(upBtn);
        upBtn.props.onClick();
        assert.equal(msUp.bindings.s2.getTrimCalls(), 0, "1st click when scrolled up must NOT trim immediately");

        React.__idx = 0;
        upTree = t.HeaderTrimPill({ sessionId: "s2" });
        assert.ok(findNode(upTree, "data-qz-header-trim-confirm"), "must render inline confirm prompt");
        const confirmBtn = findButton(upTree, "仍要收紧?");
        assert.ok(confirmBtn);
        confirmBtn.props.onClick();
        assert.equal(msUp.bindings.s2.getTrimCalls(), 1, "confirm click must trim with forceNotAtBottom");
      });
    });
  } finally {
    React.resetState();
    t.setActiveCtx(null);
    t.resetTrimReceipt();
  }
});

test("v1.5.0 DiffFenceFoldLayer & custom thresholds: folds long diff/patch, respects thresholds, expands to children", async () => {
  const { t, React } = await loadClient();
  const makeDiff = (n) => [
    "--- a/app.js",
    "+++ b/app.js",
    "@@ -1,5 +1,5 @@",
    ...Array.from({ length: n }, (_, i) => (i % 2 === 0 ? "+const added" + i + " = 1;" : "-const old" + i + " = 0;"))
  ].join("\n");

  try {
    t.setRuntimeConfig({ intrusiveCssEnabled: true, codeFenceHocEnabled: true, diffFenceHocEnabled: true, fenceFoldMinLines: 55, fenceFoldMinChars: 3000 });
    const officialDiffChild = { type: "div", props: { "data-official-diff": "1" }, children: [] };

    // Long settled diff folds and skips mounting official DiffFenceLayer child
    React.resetState();
    let tree = t.DiffFenceFoldLayer({ lang: "diff", code: makeDiff(70), streaming: false, children: officialDiffChild });
    assert.ok(findNode(tree, "data-qz-diff-fold"), "long settled diff must fold");
    assert.equal(findNode(tree, "data-official-diff"), null, "folded diff must not mount official diff subtree");
    assert.match(textOf(tree), /\+35 \/ -35/, "banner must report +added / -removed stats");

    // Expand mounts official DiffFenceLayer child verbatim
    const expandBtn = findButton(tree, "展开 Diff");
    assert.ok(expandBtn);
    expandBtn.props.onClick();
    React.__idx = 0;
    tree = t.DiffFenceFoldLayer({ lang: "diff", code: makeDiff(70), streaming: false, children: officialDiffChild });
    assert.ok(findNode(tree, "data-qz-diff-expanded"));
    assert.ok(findNode(tree, "data-official-diff"), "expanded diff must mount official child");

    // Non-diff, streaming, short, or disabled pass children verbatim
    React.resetState();
    assert.equal(t.DiffFenceFoldLayer({ lang: "javascript", code: makeDiff(80), streaming: false, children: officialDiffChild }), officialDiffChild);
    React.resetState();
    assert.equal(t.DiffFenceFoldLayer({ lang: "diff", code: makeDiff(80), streaming: true, children: officialDiffChild }), officialDiffChild);
    React.resetState();
    assert.equal(t.DiffFenceFoldLayer({ lang: "patch", code: makeDiff(20), streaming: false, children: officialDiffChild }), officialDiffChild);

    // Lower custom threshold (20 lines) folds a 25-line patch & code block
    t.setRuntimeConfig({ intrusiveCssEnabled: true, codeFenceHocEnabled: true, diffFenceHocEnabled: true, fenceFoldMinLines: 20, fenceFoldMinChars: 3000 });
    React.resetState();
    const patchTree = t.DiffFenceFoldLayer({ lang: "patch", code: makeDiff(22), streaming: false, children: officialDiffChild });
    assert.ok(findNode(patchTree, "data-qz-diff-fold"), "custom fenceFoldMinLines=20 must fold 25-line patch");

    // Disabling diffFenceHocEnabled passes diff children untouched
    t.setRuntimeConfig({ intrusiveCssEnabled: true, diffFenceHocEnabled: false, fenceFoldMinLines: 20, fenceFoldMinChars: 3000 });
    React.resetState();
    assert.equal(t.DiffFenceFoldLayer({ lang: "diff", code: makeDiff(70), streaming: false, children: officialDiffChild }), officialDiffChild);

    // Global fold/expand broadcast reaches mounted fence listeners
    t.setRuntimeConfig({ intrusiveCssEnabled: true, codeFenceHocEnabled: true, diffFenceHocEnabled: true, fenceFoldMinLines: 20, fenceFoldMinChars: 3000 });
    React.resetState();
    tree = t.DiffFenceFoldLayer({ lang: "diff", code: makeDiff(30), streaming: false, children: officialDiffChild });
    React.runEffects();
    assert.ok(findNode(tree, "data-qz-diff-fold"));
    assert.equal(t.broadcastFenceCommand("expand"), 1);
    React.__idx = 0;
    tree = t.DiffFenceFoldLayer({ lang: "diff", code: makeDiff(30), streaming: false, children: officialDiffChild });
    assert.ok(findNode(tree, "data-qz-diff-expanded"), "broadcastFenceCommand('expand') must expand mounted fences");
    assert.equal(t.broadcastFenceCommand("fold"), 1);
    React.__idx = 0;
    tree = t.DiffFenceFoldLayer({ lang: "diff", code: makeDiff(30), streaming: false, children: officialDiffChild });
    assert.ok(findNode(tree, "data-qz-diff-fold"), "broadcastFenceCommand('fold') must re-fold mounted fences");
  } finally {
    React.resetState();
  }
});

test("v1.5.0 resolveSessionBinding fallback priority: explicit > mainView > sidebarSelected > recentViews > open", async () => {
  const { t } = await loadClient();
  try {
    const ms = makeMultiSessions({
      sOpen: { retainedBy: {}, entries: turnEntries(40) },
      sRecent: { retainedBy: { recentViews: 1 }, entries: turnEntries(30) },
      sSidebar: { retainedBy: {}, entries: turnEntries(28) }
    });
    const docWithSidebar = makeDoc({ sidebarSessionId: "sSidebar" });
    withEnv({ document: docWithSidebar, window: { innerHeight: 800 } }, () => {
      t.setActiveCtx(ms.ctx);
      assert.equal(t.resolveSessionBinding("sOpen").source, "explicit");
      assert.equal(t.resolveSessionBinding("sOpen").sessionId, "sOpen");
      assert.equal(t.resolveSessionBinding().source, "sidebarSelected");
      assert.equal(t.resolveSessionBinding().sessionId, "sSidebar");
    });
    const docNoSidebar = makeDoc({});
    withEnv({ document: docNoSidebar, window: { innerHeight: 800 } }, () => {
      t.setActiveCtx(ms.ctx);
      assert.equal(t.resolveSessionBinding().source, "recentViews");
      assert.equal(t.resolveSessionBinding().sessionId, "sRecent");
    });
  } finally {
    t.setActiveCtx(null);
  }
});

test("v1.5.0 slot registration hygiene & v1.4.0 bug cleanup: disposers, slot orders, zero isSessionQuietWindow", async () => {
  const { plugin, clientSrc } = await loadClient();
  assert.equal(/isSessionQuietWindow\s*\(/.test(clientSrc), false, "dead v1.2 isSessionQuietWindow() call must be removed");

  const registrations = [];
  let innerDisposed = 0;
  let outerDisposed = 0;
  let returnedInnerDisposers = 0;
  const slots = {
    inject(slotName, cb) {
      const inner = cb();
      if (typeof inner === "function") returnedInnerDisposers++;
      return () => { outerDisposed++; };
    },
    register(opts, comp) {
      registrations.push({ opts, comp });
      return () => { innerDisposed++; };
    }
  };
  const ctx = {
    get(name, fallback) { return name === "slots" ? slots : fallback; },
    effect(cb) { const c = cb(); return typeof c === "function" ? c : () => {}; }
  };

  const dispose = plugin.apply(ctx);
  // Expect 8 registrations (v1.6.0): settings.section, settings.section.icon, diff (-10), patch (-10),
  // fence (90), header.utilities (45), sidebar.trailing (40), sidebar.hover (40)
  assert.equal(registrations.length, 8, "expected 8 slot registrations, got " + registrations.length);
  assert.equal(returnedInnerDisposers, 8, "every slots.inject callback must return the inner slots.register disposer");

  const diffReg = registrations.find((r) => r.opts.id === "dsh-qingzhou/diff-fence-fold-diff");
  const patchReg = registrations.find((r) => r.opts.id === "dsh-qingzhou/diff-fence-fold-patch");
  const codeReg = registrations.find((r) => r.opts.id === "dsh-qingzhou/fence-fold");
  const headerReg = registrations.find((r) => r.opts.id === "dsh-qingzhou/header-trim");
  const iconReg = registrations.find((r) => r.opts.name === "settings.section.icon");
  const trailingReg = registrations.find((r) => r.opts.name === "sidebar.session.row.trailing");
  const hoverReg = registrations.find((r) => r.opts.name === "sidebar.session.row.hover");
  assert.ok(diffReg && diffReg.opts.key === "diff" && diffReg.opts.order === -10);
  assert.ok(patchReg && patchReg.opts.key === "patch" && patchReg.opts.order === -10);
  assert.ok(codeReg && codeReg.opts.order === 90);
  assert.ok(headerReg && headerReg.opts.name === "conversation.session.header.utilities" && headerReg.opts.order === 45);
  assert.ok(iconReg && iconReg.opts.id === "dsh-qingzhou" && typeof iconReg.comp === "function");
  assert.ok(trailingReg && trailingReg.opts.id === "dsh-qingzhou/sidebar-size" && trailingReg.opts.order === 40);
  assert.ok(hoverReg && hoverReg.opts.id === "dsh-qingzhou/sidebar-hover" && hoverReg.opts.order === 40);
  assert.ok(
    registrations.indexOf(diffReg) < registrations.indexOf(codeReg),
    "DiffFenceFoldLayer must register before FenceFoldLayer so outer/inner order and v1.3 tests remain intact"
  );

  dispose();
  assert.equal(innerDisposed, 8, "dispose() must invoke all 8 inner slot disposers");
  assert.equal(outerDisposed, 8, "dispose() must invoke all 8 outer slots.inject disposers");
});

test("v1.5.0 official DSH display metadata & artwork: valid 36x36 icon.svg, zh/en locales, and package exports", async () => {
  const [pkgRaw, iconRaw, iconStat, enRaw, zhRaw] = await Promise.all([
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../icon.svg", import.meta.url), "utf8"),
    stat(new URL("../icon.svg", import.meta.url)),
    readFile(new URL("../locale/en.json", import.meta.url), "utf8"),
    readFile(new URL("../locale/zh.json", import.meta.url), "utf8")
  ]);

  const pkg = JSON.parse(pkgRaw);
  assert.equal(pkg.icon, "./icon.svg");
  assert.equal(pkg.exports["./icon"], "./icon.svg");
  assert.equal(pkg.exports["./locale/*.json"], "./locale/*.json");
  assert.ok(pkg.files.includes("icon.svg"), "package files must include icon.svg");
  assert.ok(pkg.files.includes("locale/"), "package files must include locale/");

  // Artwork contract validation (artwork.md)
  assert.ok(iconStat.size > 100 && iconStat.size < 256 * 1024, "icon.svg must be valid size under 256 KiB");
  assert.match(iconRaw, /<svg[^>]*width="36"[^>]*height="36"[^>]*viewBox="0 0 36 36"/);
  for (const forbidden of [/<script/i, /<style/i, /<text/i, /<image/i, /<foreignObject/i, /<animate/i, /<rect[^>]*width="36"/i]) {
    assert.doesNotMatch(iconRaw, forbidden, "icon.svg must not contain forbidden element: " + forbidden);
  }

  const en = JSON.parse(enRaw);
  const zh = JSON.parse(zhRaw);
  assert.ok(en.meta && typeof en.meta.title === "string" && en.meta.title.length > 0);
  assert.ok(typeof en.meta.description === "string" && en.meta.description.length > 20);
  assert.ok(zh.meta && typeof zh.meta.title === "string" && zh.meta.title.length > 0);
  assert.ok(typeof zh.meta.description === "string" && zh.meta.description.length > 20);
});
