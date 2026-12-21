import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { readConfig, writeConfig } from "../lib/config-store.js";
import { scanProfileEnvironment } from "../lib/scanner.js";

// ---------------------------------------------------------------------------
// v1.4.0 behavior: official session window trim, diagnostics fixes, LoAF phases
// ---------------------------------------------------------------------------

const FLOW_SLOT = '[data-slot="conversation.chat.flow"]';
const FLOW_COLUMN = '[data-chat-flow]:not([data-step-process-content])';

async function loadClient() {
  const clientSrc = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  let entry = null;
  // The bundle is compiled with a `window` parameter, so tests must pass the real
  // window-like object (not rely on globalThis.window).
  const win = { innerHeight: 800 };
  new Function("window", clientSrc)(Object.assign(win, { __ModuleLoader__: { load(e) { entry = e; } } }));
  const React = {
    createElement: () => null,
    useState: (v) => [typeof v === "function" ? v() : v, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v })
  };
  const plugin = entry.factory((spec) => {
    if (spec === "react") return React;
    throw new Error("unexpected require(" + spec + ")");
  });
  assert.ok(plugin.__test, "v1.4.0 internal test hooks must be available");
  return { t: plugin.__test, plugin, win };
}

function withEnv(env, fn) {
  const keys = ["document", "window", "setTimeout", "clearTimeout", "PerformanceObserver"];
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
  if (out && typeof out.then === "function") {
    return out.finally(restore);
  }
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
  const allNodes = opts.domNodes ?? 12000;
  const pres = opts.pres || [];
  const steps = opts.steps || [];
  const topRows = opts.topRows || rows;
  const doc = {
    hidden: !!opts.hidden,
    querySelectorAll(sel) {
      if (sel === "*") return { length: allNodes };
      if (sel === "[data-chat-flow-key]") return rows;
      if (sel === "[data-chat-flow-key] pre") return pres;
      if (sel === "[data-step-process]") return steps;
      if (sel === "[data-chat-paging-anchor]") return [];
      if (sel === FLOW_SLOT + " > [data-chat-flow-key]") return topRows;
      if (sel === FLOW_COLUMN + " > [data-chat-flow-key]") return topRows;
      return [];
    },
    querySelector(sel) {
      if (sel === "[data-chat-following-tail]") return opts.atBottom === false ? null : {};
      if (sel === "[data-streaming]" || sel === "[data-chat-flow-key] [data-state=running]" || sel === "[data-chat-running]:not([data-holding])") {
        return opts.streamingDom ? {} : null;
      }
      return null;
    }
  };
  return doc;
}

function makeSessions(opts = {}) {
  const entries = opts.entries || turnEntries(30);
  const snap = Object.assign({ openState: "open", running: false, loadingOlder: false, hasMore: true }, opts.snapshot || {});
  let calls = 0;
  const session = {
    getSnapshot: () => snap,
    ...(opts.noBufferOlder ? {} : {
      bufferOlder() {
        calls += 1;
        if (opts.throwOnTrim) throw new Error("buffer failed");
      }
    })
  };
  if (opts.subscribe) {
    session.subscribe = (cb) => {
      opts.subscribe.cb = cb;
      return () => { opts.subscribe.cb = null; };
    };
  }
  const svc = {
    list: {
      getSnapshot: () => ({ ids: ["s1"], byId: { s1: { retainedBy: { mainView: 1 } } } }),
      subscribe: opts.listSubscribe ? (cb) => {
        opts.listSubscribe.cb = cb;
        return () => { opts.listSubscribe.cb = null; };
      } : undefined
    },
    binding: (id) => ({ sessionId: id, session, eventSource: { getSnapshot: () => ({ entries }) } })
  };
  return { svc, snap, getCalls: () => calls };
}

function makeCtx(svc) {
  return { get(name, fallback) { return name === "sessions" ? svc : fallback; } };
}

test("v1.4.0 trim: tailPageStartIndex mirrors DSH's 50-message / 2-turn tail window", async () => {
  const { t } = await loadClient();
  assert.equal(t.tailPageStartIndex([]), 0);
  assert.equal(t.tailPageStartIndex(null), 0);
  assert.equal(t.tailPageStartIndex(turnEntries(24)), 0, "48 messages is below the 50-message floor");
  assert.equal(t.tailPageStartIndex(turnEntries(25)), 0, "exactly 50 messages with a full page leaves nothing older");
  assert.equal(t.tailPageStartIndex(turnEntries(26)), 3, "26 turns: only the first turn is older than the tail window");
  assert.equal(t.tailPageStartIndex(turnEntries(30)), 15, "30 turns: first 5 turns (15 events / 10 messages) are older");
});

test("v1.4.0 trim: readTrimInfo feature-detects bufferOlder and enforces every safety gate", async () => {
  const { t } = await loadClient();
  try {
    const rows = [{}, {}];
    const doc = makeDoc({ rows, domNodes: 12000, atBottom: true });
    await withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      const s = makeSessions();
      t.setActiveCtx(makeCtx(s.svc));
      let info = t.readTrimInfo();
      assert.equal(info.supported, true);
      assert.equal(info.canTrim, true, "idle + open + at tail + older durable events must be trimmable: " + info.reason);
      assert.equal(info.sessionId, "s1");
      assert.equal(info.trimEvents, 15);
      assert.equal(info.trimMessages, 10);
      assert.equal(info.mountedRows, 2);
      assert.equal(info.mountedEvents, 90);

      // bufferOlder() is called exactly once, with no arguments.
      let args = null;
      const orig = s.svc.binding;
      s.svc.binding = (id) => {
        const b = orig(id);
        b.session.bufferOlder = function () { args = arguments.length; };
        return b;
      };
      const res = t.trimCurrentSession();
      assert.equal(res.ok, true);
      assert.equal(args, 0, "bufferOlder must be invoked without arguments");

      // Gate: streaming
      s.snap.running = true;
      info = t.readTrimInfo();
      assert.equal(info.canTrim, false);
      assert.match(info.reason, /流式/);
      s.snap.running = false;

      // Gate: history paging in flight
      s.snap.loadingOlder = true;
      info = t.readTrimInfo();
      assert.equal(info.canTrim, false);
      assert.match(info.reason, /加载更早/);
      s.snap.loadingOlder = false;

      // Gate: not at the tail
      doc.querySelector = ((origQ) => (sel) => (sel === "[data-chat-following-tail]" ? null : origQ(sel)))(doc.querySelector);
      info = t.readTrimInfo();
      assert.equal(info.canTrim, false);
      assert.match(info.reason, /底部/);
      doc.querySelector = ((origQ) => (sel) => (sel === "[data-chat-following-tail]" ? {} : origQ(sel)))(doc.querySelector);

      // Gate: session not fully open
      s.snap.openState = "opening";
      info = t.readTrimInfo();
      assert.equal(info.canTrim, false);
      assert.match(info.reason, /尚未/);
      s.snap.openState = "open";

      // Gate: missing bufferOlder -> strict feature detection, no crash
      t.setActiveCtx(makeCtx(makeSessions({ noBufferOlder: true }).svc));
      info = t.readTrimInfo();
      assert.equal(info.supported, false);
      assert.equal(info.canTrim, false);
      assert.match(info.reason, /不支持/);
      const unsupported = t.trimCurrentSession();
      assert.equal(unsupported.ok, false);

      // Gate: older events not all durable -> no trim candidate
      const mixed = turnEntries(30);
      mixed[0] = { type: "pending" };
      t.setActiveCtx(makeCtx(makeSessions({ entries: mixed }).svc));
      info = t.readTrimInfo();
      assert.equal(info.trimEvents, 0, "non-durable older entries must not be reported as trimmable");
      assert.equal(info.canTrim, false);
      assert.match(info.reason, /没有可收紧/);

      // Failure path: bufferOlder throws -> structured failure, no throw
      t.setActiveCtx(makeCtx(makeSessions({ throwOnTrim: true }).svc));
      const failed = t.trimCurrentSession();
      assert.equal(failed.ok, false);
      assert.match(failed.reason, /收紧失败/);
    });
  } finally {
    t.setActiveCtx(null);
    t.resetAutoTrimRuntime();
  }
});

test("v1.4.0 auto trim: off by default, only arms on running -> idle, requires DOM threshold", async () => {
  const { t } = await loadClient();
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  const timers = [];
  const fakeSetTimeout = (fn, ms) => { const id = { fn, ms }; timers.push(id); return id; };
  const fakeClearTimeout = (id) => { const i = timers.indexOf(id); if (i >= 0) timers.splice(i, 1); };
  try {
    const doc = makeDoc({ rows: [{}], domNodes: 12000, atBottom: true });
    await withEnv({ document: doc, window: { innerHeight: 800 }, setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout }, () => {
      const sub = { cb: null };
      const listSub = { cb: null };
      const s = makeSessions({ subscribe: sub, listSubscribe: listSub });
      t.setActiveCtx(makeCtx(s.svc));
      t.resetAutoTrimRuntime();

      // Default config is off: syncAutoTrim must not subscribe at all.
      t.setRuntimeConfig({ autoTrimEnabled: false, autoTrimDomThreshold: 10000 });
      t.syncAutoTrim();
      assert.equal(t.getAutoTrimRuntime().enabled, false);
      assert.equal(listSub.cb, null);
      assert.equal(sub.cb, null);
      assert.equal(s.getCalls(), 0);

      // Enabled: subscribes to list + session, but initial idle snapshot must NOT arm.
      t.setRuntimeConfig({ autoTrimEnabled: true, autoTrimDomThreshold: 10000 });
      t.syncAutoTrim();
      assert.equal(t.getAutoTrimRuntime().enabled, true);
      assert.equal(typeof sub.cb, "function", "session.subscribe must be wired");
      assert.equal(typeof listSub.cb, "function", "sessions.list.subscribe must be wired");
      sub.cb();
      assert.equal(t.getAutoTrimRuntime().armed, false, "idle snapshot at attach must not arm auto trim");
      assert.equal(s.getCalls(), 0);

      // A turn starts -> armed; ends -> one debounced check -> bufferOlder once.
      s.snap.running = true;
      sub.cb();
      assert.equal(t.getAutoTrimRuntime().armed, true);
      s.snap.running = false;
      sub.cb();
      assert.equal(t.getAutoTrimRuntime().armed, false);
      assert.equal(t.getAutoTrimRuntime().fired, true);
      assert.equal(s.getCalls(), 0, "trim must wait for the debounce timer");
      assert.ok(timers.some((x) => x.ms === 900), "auto trim must debounce (900ms)");
      const debounce = timers.find((x) => x.ms === 900);
      debounce.fn();
      timers.splice(timers.indexOf(debounce), 1);
      assert.equal(s.getCalls(), 1, "auto trim must call bufferOlder exactly once after the turn ends");

      // Same idle cycle repeated: fired flag prevents a second trim.
      s.snap.running = false;
      sub.cb();
      assert.equal(timers.filter((x) => x.ms === 900).length, 0, "an idle snapshot without a new turn must not schedule another trim");
      assert.equal(s.getCalls(), 1, "one idle cycle must not trim twice");

      // Below DOM threshold: no trim.
      t.resetAutoTrimRuntime();
      doc.querySelectorAll = ((orig) => (sel) => (sel === "*" ? { length: 9000 } : orig(sel)))(doc.querySelectorAll);
      t.setRuntimeConfig({ autoTrimEnabled: true, autoTrimDomThreshold: 10000 });
      t.evaluateAutoTrim();
      assert.equal(s.getCalls(), 1, "DOM below threshold must skip auto trim");

      // Hidden page: no trim even above threshold.
      t.resetAutoTrimRuntime();
      doc.querySelectorAll = ((orig) => (sel) => (sel === "*" ? { length: 12000 } : orig(sel)))(doc.querySelectorAll);
      doc.hidden = true;
      t.evaluateAutoTrim();
      assert.equal(s.getCalls(), 1, "hidden page must skip auto trim");
      doc.hidden = false;

      // Auto disabled: evaluate is a no-op.
      t.setRuntimeConfig({ autoTrimEnabled: false, autoTrimDomThreshold: 10000 });
      t.evaluateAutoTrim();
      assert.equal(s.getCalls(), 1);

      // Auto enabled + above threshold + idle + at tail: trims.
      t.setRuntimeConfig({ autoTrimEnabled: true, autoTrimDomThreshold: 10000 });
      t.evaluateAutoTrim();
      assert.equal(s.getCalls(), 2, "auto trim must fire when all gates pass");

      // Cleanup unsubscribes everything.
      t.stopAutoTrimWatch();
      assert.equal(sub.cb, null);
      assert.equal(listSub.cb, null);
      assert.equal(t.getAutoTrimRuntime().enabled, false);
    });
  } finally {
    t.setActiveCtx(null);
    t.resetAutoTrimRuntime();
    t.setRuntimeConfig(null);
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});

test("v1.4.0 node diag: top-level rows counted once (no >100% double count) and HOC/pre reported", async () => {
  const { t } = await loadClient();
  try {
    const makeRow = (descendantCount, isNested, parentRow) => {
      const el = {
        querySelectorAll(sel) { return sel === "*" ? new Array(descendantCount).fill({}) : []; },
        parentElement: parentRow ? { closest: (sel) => (sel === "[data-chat-flow-key]" ? parentRow : null) } : null,
        hasAttribute: () => false,
        getAttribute: () => null
      };
      return el;
    };
    const rowA = makeRow(4, false, null);
    const rowB = makeRow(2, true, rowA);
    const allNodes = 7; // A, B, X, pre1, pre2, step, other
    const doc = makeDoc({ rows: [rowA, rowB], topRows: [rowA], domNodes: allNodes, atBottom: true, pres: [{}, {}] });
    await withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      const d = t.collectNodeComposition();
      assert.equal(d.totalNodes, 7);
      assert.equal(d.flowRows, 2, "raw flow-key rows include the nested tool-group row");
      assert.equal(d.topRows, 1, "only top-level message rows are counted as rows");
      assert.equal(d.nestedRows, 1);
      assert.equal(d.rowsTotalNodes, 4, "nested row subtree must not be counted twice (old code gave 4+2=6)");
      assert.equal(d.avgPerRow, 4, "average must divide by top-level rows, not all rows");
      assert.equal(d.chatSharePct, 57.1, "4 / 7 nodes = 57.1%");
      assert.equal(d.top10Nodes, 4);
      assert.equal(d.preCount, 2, "pre count reports actual DOM nodes");
      assert.equal(d.foldedFences, 0);

      // Impossible/overlapping numbers must clamp to 100% instead of reporting >100%.
      const hugeA = makeRow(8, false, null);
      const hugeB = makeRow(5, true, hugeA);
      const clampedDoc = makeDoc({ rows: [hugeA, hugeB], topRows: [hugeA], domNodes: 4, atBottom: true });
      doc.querySelectorAll = clampedDoc.querySelectorAll;
      const clamped = t.collectNodeComposition();
      assert.equal(clamped.chatSharePct, 100, "chat share must be clamped to 100%");
    });
  } finally {
    t.setActiveCtx(null);
  }
});

test("v1.4.0 zero-size probe: scans all visible non-group rows and skips display:none rows", async () => {
  const { t } = await loadClient();
  try {
    const makeRow = (rect, rects, kind) => ({
      getBoundingClientRect: () => rect,
      getClientRects: () => rects,
      hasAttribute: () => false,
      getAttribute: (name) => (name === "data-chat-flow-kind" ? (kind || null) : null)
    });
    const displayNone = makeRow({ width: 0, height: 0, top: 10, bottom: 10 }, [], null);
    const visibleZero = makeRow({ width: 0, height: 0, top: 20, bottom: 20 }, [{}], null);
    const nonzero = makeRow({ width: 300, height: 40, top: 30, bottom: 70 }, [{}], null);
    const groupRow = makeRow({ width: 0, height: 0, top: 25, bottom: 25 }, [{}], "turn-process");

    // 1) display:none zero-size row is skipped; visible 0x0 row is found.
    let rows = [displayNone, visibleZero, nonzero];
    const doc = makeDoc({ rows, topRows: rows, domNodes: 10, atBottom: true });
    await withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      assert.equal(t.findZeroSizeVisibleRow(), visibleZero);
    });

    // 2) turn-process group rows are excluded; a real zero-size visible row after them is still found.
    rows = [groupRow, visibleZero, nonzero];
    doc.querySelectorAll = ((orig) => (sel) => (sel === FLOW_SLOT + " > [data-chat-flow-key]" || sel === FLOW_COLUMN + " > [data-chat-flow-key]" ? rows : orig(sel)))(doc.querySelectorAll);
    await withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      assert.equal(t.findZeroSizeVisibleRow(), visibleZero);
    });

    // 3) No zero-size visible rows -> null.
    rows = [displayNone, nonzero];
    doc.querySelectorAll = ((orig) => (sel) => (sel === FLOW_SLOT + " > [data-chat-flow-key]" || sel === FLOW_COLUMN + " > [data-chat-flow-key]" ? rows : orig(sel)))(doc.querySelectorAll);
    await withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      assert.equal(t.findZeroSizeVisibleRow(), null);
    });

    // 4) Off-screen zero-size row is ignored.
    rows = [makeRow({ width: 0, height: 0, top: 900, bottom: 900 }, [{}], null)];
    doc.querySelectorAll = ((orig) => (sel) => (sel === FLOW_SLOT + " > [data-chat-flow-key]" || sel === FLOW_COLUMN + " > [data-chat-flow-key]" ? rows : orig(sel)))(doc.querySelectorAll);
    await withEnv({ document: doc, window: { innerHeight: 800 } }, () => {
      assert.equal(t.findZeroSizeVisibleRow(), null);
    });
  } finally {
    t.setActiveCtx(null);
  }
});

test("v1.4.0 LoAF: three-phase split + forced style/layout; LongTask fallback reports total only", async () => {
  const { t } = await loadClient();
  const loaf = t.longFrameSegments({ startTime: 100, duration: 80, renderStart: 130, styleAndLayoutStart: 160, forcedStyleAndLayoutDuration: 12 }, "loaf");
  assert.deepEqual(
    { script: loaf.scriptMs, render: loaf.renderMs, styleLayout: loaf.styleLayoutMs, forced: loaf.forcedMs, hasPhase: loaf.hasPhase, duration: loaf.durationMs },
    { script: 30, render: 30, styleLayout: 20, forced: 12, hasPhase: true, duration: 80 }
  );

  // No renderStart -> entire frame is script; no fabricated phase data.
  const noRender = t.longFrameSegments({ startTime: 100, duration: 50, renderStart: 0, styleAndLayoutStart: 0 }, "loaf");
  assert.equal(noRender.scriptMs, 50);
  assert.equal(noRender.renderMs, 0);
  assert.equal(noRender.styleLayoutMs, 0);
  assert.equal(noRender.hasPhase, false);

  // renderStart present but styleAndLayoutStart missing -> render runs to frame end.
  const noStyle = t.longFrameSegments({ startTime: 100, duration: 80, renderStart: 130 }, "loaf");
  assert.equal(noStyle.scriptMs, 30);
  assert.equal(noStyle.renderMs, 50);
  assert.equal(noStyle.styleLayoutMs, 0);
  assert.equal(noStyle.hasPhase, true);

  // LongTask entries have no phase timestamps: only the total is reported.
  const lt = t.longFrameSegments({ startTime: 100, duration: 120, renderStart: 130, styleAndLayoutStart: 160, forcedStyleAndLayoutDuration: 9 }, "longtask");
  assert.equal(lt.durationMs, 120);
  assert.equal(lt.scriptMs, 0);
  assert.equal(lt.renderMs, 0);
  assert.equal(lt.styleLayoutMs, 0);
  assert.equal(lt.forcedMs, 0);
  assert.equal(lt.hasPhase, false);
});

test("v1.4.0 LoAF sampler: aggregates phases in LoAF mode and degrades cleanly to LongTask", async () => {
  const { t } = await loadClient();
  const realPO = globalThis.PerformanceObserver;
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  try {
    const timers = [];
    const makePO = (mode) => {
      const instances = [];
      class FakePO {
        constructor(cb) { this.cb = cb; instances.push(this); }
        observe(opts) {
          this.opts = opts;
          if (mode === "fallback" && opts.type === "long-animation-frame") throw new Error("unsupported");
        }
        disconnect() { this.disconnected = true; }
      }
      FakePO.instances = instances;
      return FakePO;
    };

    // LoAF mode: phase totals + forced duration accumulate.
    let updates = [];
    const PO1 = makePO("loaf");
    await withEnv({
      PerformanceObserver: PO1,
      setTimeout: (fn, ms) => { const id = { fn, ms }; timers.push(id); return id; },
      clearTimeout: () => {}
    }, () => {
      const ok = t.startLongTaskSampling(5000, (u) => updates.push(u));
      assert.equal(ok, true);
      assert.equal(updates[updates.length - 1].mode, "loaf");
      PO1.instances[0].cb({ getEntries: () => [{ startTime: 100, duration: 80, renderStart: 130, styleAndLayoutStart: 160, forcedStyleAndLayoutDuration: 12 }] });
      const last = updates[updates.length - 1];
      assert.equal(last.count, 1);
      assert.equal(last.totalMs, 80);
      assert.equal(last.scriptMs, 30);
      assert.equal(last.renderMs, 30);
      assert.equal(last.styleLayoutMs, 20);
      assert.equal(last.forcedStyleLayoutMs, 12);
      assert.equal(last.hasPhaseData, true);
      t.stopLongTaskSampling();
    });

    // Fallback mode: first observe throws -> LongTask entryTypes; no phase fabrication.
    updates = [];
    const PO2 = makePO("fallback");
    await withEnv({
      PerformanceObserver: PO2,
      setTimeout: (fn, ms) => { const id = { fn, ms }; timers.push(id); return id; },
      clearTimeout: () => {}
    }, () => {
      const ok = t.startLongTaskSampling(5000, (u) => updates.push(u));
      assert.equal(ok, true);
      assert.equal(updates[updates.length - 1].mode, "longtask");
      assert.deepEqual(PO2.instances[0].opts, { entryTypes: ["longtask"] });
      PO2.instances[0].cb({ getEntries: () => [{ startTime: 1000, duration: 120 }] });
      const last = updates[updates.length - 1];
      assert.equal(last.count, 1);
      assert.equal(last.totalMs, 120);
      assert.equal(last.scriptMs, 0);
      assert.equal(last.renderMs, 0);
      assert.equal(last.styleLayoutMs, 0);
      assert.equal(last.hasPhaseData, false);
      t.stopLongTaskSampling();
    });
  } finally {
    t.stopLongTaskSampling();
    globalThis.PerformanceObserver = realPO;
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});

// ---------------------------------------------------------------------------
// v1.4.0 host: config defaults/clamping + smooth-stream detection
// ---------------------------------------------------------------------------

test("v1.4.0 config: auto trim defaults off and threshold clamps to 3000..100000", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "dsh-qingzhou-v140-cfg-"));
  try {
    const { value } = await readConfig(home);
    assert.equal(value.autoTrimEnabled, false, "auto trim must default to off");
    assert.equal(value.autoTrimDomThreshold, 10000);

    await writeConfig(home, { autoTrimEnabled: true, autoTrimDomThreshold: 100 });
    let after = (await readConfig(home)).value;
    assert.equal(after.autoTrimEnabled, true);
    assert.equal(after.autoTrimDomThreshold, 3000, "threshold below minimum must clamp to 3000");

    await writeConfig(home, { autoTrimDomThreshold: 999999 });
    after = (await readConfig(home)).value;
    assert.equal(after.autoTrimDomThreshold, 100000, "threshold above maximum must clamp to 100000");
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("v1.4.0 scanner: dsh-smooth-stream is detected for the M3 conflict warning", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "dsh-qingzhou-v140-env-"));
  try {
    const profileDir = path.join(home, "profiles", "desktop");
    await mkdir(profileDir, { recursive: true });
    await writeFile(path.join(profileDir, "package.json"), JSON.stringify({
      dsh: { profile: { bundles: ["dsh-smooth-stream", "dsh-qingzhou"] } }
    }));
    const report = await scanProfileEnvironment(home, { DSH_PROFILE: "desktop" });
    assert.ok(report.heavyBundles.some((b) => b.id === "dsh-smooth-stream"), "dsh-smooth-stream must be reported as a heavy/conflicting bundle");
    const smoothDetected = report.heavyBundles.some((b) => /dsh-smooth-stream/i.test(String(b.id || "")));
    assert.equal(smoothDetected, true);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
