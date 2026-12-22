import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// ---------------------------------------------------------------------------
// v1.6.2 visual audit: neutral de-plasticized UI, 8px-grid tokens, monochrome
// vector icons, no decorative emojis, no pill radii, no exclamation copy.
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
    useEffect(fn) { effects.push(fn); },
    useMemo(fn) { return fn(); },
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

function collectNodes(node, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const n of node) collectNodes(n, out);
    return out;
  }
  out.push(node);
  if (node.children) collectNodes(node.children, out);
  return out;
}

async function loadClient() {
  const clientSrc = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  let entry = null;
  const win = { innerHeight: 800, __ModuleLoader__: { load(e) { entry = e; } } };
  new Function("window", clientSrc)(win);
  const React = makeReact();
  const plugin = entry.factory((spec) => {
    if (spec === "react") return React;
    throw new Error("unexpected require(" + spec + ")");
  });
  return { t: plugin.__test, React, clientSrc };
}

async function withEnv(env, fn) {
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

test("v1.6.2 visual audit: tokens, neutral palette, no emojis/gradients/pills/exclamation copy", async () => {
  const { clientSrc } = await loadClient();
  for (const token of [
    'var UI_ACCENT = "var(--dsw-alias-brand-primary, #3b82f6)";',
    'var UI_TONE_OK = "#4d9a7f";',
    'var UI_TONE_WARN = "#b8894a";',
    'var UI_TONE_ERR = "#b85c5c";',
    'var UI_BORDER_SUBTLE = "1px solid rgba(128,128,128,0.08)";',
    'fontVariantNumeric: "tabular-nums"',
    'function UiIcon(name, size)',
    'function StatusDot(color)',
    'function HealthGauge(props)'
  ]) {
    assert.ok(clientSrc.includes(token), "missing v1.6.2 design token: " + token);
  }
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2705}\u{274C}\u{2714}\u{2716}\u{2717}\u{23F1}\u{21BB}\u{25B4}\u{25BE}\u{00D7}\u{2713}\u{2715}]/u.test(clientSrc), "decorative emoji/symbol glyphs must be removed");
  assert.ok(!/(?<![0-9])999px/.test(clientSrc), "999px pill radii must be removed");
  assert.ok(!clientSrc.includes("！"), "UI copy must not contain full-width exclamation marks");
  const gradientCalls = clientSrc.match(/gradient\(/g) || [];
  assert.equal(gradientCalls.length, 1, "only the monochrome storage-bar stripe gradient may remain");
  assert.ok(
    clientSrc.includes("repeating-linear-gradient(-45deg, transparent 0 4px, rgba(255,255,255,0.22) 4px 6px)"),
    "storage-bar stripe gradient must be monochrome neutral white alpha"
  );
  for (const retired of ["#f59e0b", "#ef4444", "#10b981", "rgba(59,130,246", "rgba(245,158,11", "rgba(239,68,68", "#1b1f27"]) {
    assert.ok(!clientSrc.includes(retired), "colored/glow palette must be retired: " + retired);
  }
  for (const phrase of ["一站式", "赋能", "极致", "无缝", "轻松", "优雅", "沉浸式", "神器", "黑科技", "王炸", "一键"]) {
    assert.ok(!clientSrc.includes(phrase), "marketing/AI-style phrase must be retired: " + phrase);
  }
  assert.ok(!clientSrc.includes("h(UiIcon"), "UiIcon is a plain helper, not a React component");
  assert.ok(!clientSrc.includes("h(StatusDot"), "StatusDot is a plain helper, not a React component");
});

test("v1.6.2 layout audit: 8px grid spacings, tightened radii, long folder/file names", async () => {
  const { clientSrc } = await loadClient();
  const grid = new Set(["0", "4px", "8px", "16px", "24px"]);
  const tokensOf = (re) => {
    const out = [];
    let m;
    while ((m = re.exec(clientSrc))) {
      for (const v of m[1].split(/\s+/)) out.push(v);
    }
    return out;
  };
  for (const v of tokensOf(/gap:\s*"([^"]+)"/g)) {
    assert.ok(["4px", "8px", "16px", "24px"].includes(v), "gap must sit on the 8px grid (4px only icon+text): " + v);
  }
  for (const v of tokensOf(/padding:\s*"([^"]+)"/g)) {
    assert.ok(grid.has(v) && v !== "4px", "padding must be on the 8px grid: " + v);
  }
  for (const v of tokensOf(/margin(?:Top|Bottom|Left|Right)?:\s*"([^"]+)"/g)) {
    assert.ok(grid.has(v) && v !== "4px", "margin must be on the 8px grid: " + v);
  }
  const radii = tokensOf(/borderRadius:\s*"([^"]+)"/g).filter((v) => v.endsWith("px"));
  for (const r of radii) {
    assert.ok(["6px", "8px", "12px", "16px", "20px", "24px"].includes(r), "border radius out of the tightened scale: " + r);
  }
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{23F1}\u{21BB}\u{25B4}\u{25BE}\u{00D7}]/u.test(clientSrc));
  for (const token of [
    'var textEllipsis = { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };',
    'var textWrap = { minWidth: 0, overflowWrap: "anywhere", wordBreak: "break-word" };'
  ]) {
    assert.ok(clientSrc.includes(token), "missing long-name style token: " + token);
  }
  for (const title of ["title: d.name", "title: ws", "title: it.relPath", "title: ent.relPath", "title: it.title || it.sessionId"]) {
    assert.ok(clientSrc.includes(title), "long-name field must keep a full-value title tooltip: " + title);
  }
});

test("v1.6.2 docs preview follows the neutral palette", async () => {
  const preview = await readFile(new URL("../docs/preview.svg", import.meta.url), "utf8");
  assert.ok(!/Gradient|url\(#/.test(preview), "preview must not use gradients or paint servers");
  assert.ok(!/<text[\s>]|<script[\s>]|<image[\s>]|<foreignObject[\s>]/.test(preview), "preview must stay self-contained and text-free");
  const allowed = new Set(["#1c1c1e", "#141416", "#242426", "#2c2c2f", "#808080", "#a0a0a6", "#6f6f75", "#3b82f6", "#4d9a7f", "#b8894a"]);
  const colors = new Set((preview.match(/#[0-9a-fA-F]{6}/g) || []).map((c) => c.toLowerCase()));
  for (const c of colors) assert.ok(allowed.has(c), "preview color outside the neutral palette: " + c);
});

test("v1.6.2 render smoke: all three tabs render neutral UI and monochrome icons without throwing", async () => {
  const { t, React, clientSrc } = await loadClient();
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
      for (const tab of ["overview", "doctor", "archive"]) {
        React.resetState();
        React.__states[0] = tab;
        const tree = t.SettingsPanel();
        assert.ok(tree, "SettingsPanel must render tab " + tab);
        const text = textOf(tree);
        assert.match(text, /轻舟/);
        assert.ok(!/[!！]/.test(text), "rendered copy must not contain exclamation marks");
        const nodes = collectNodes(tree);
        const svgs = nodes.filter((n) => n.type === "svg");
        assert.ok(svgs.length > 0, "tab " + tab + " must use monochrome SVG icons/gauge");
        for (const svg of svgs) {
          const sw = Number(svg.props.strokeWidth);
          if (Number.isFinite(sw) && svg.props.fill === "none") {
            assert.ok(sw === 1.5 || sw === 1, "icon strokeWidth must be 1.5px (or 1px gauge ticks), got " + sw);
          }
        }
        for (const n of nodes) {
          const r = n.props && n.props.style && n.props.style.borderRadius;
          if (typeof r === "string" && r.endsWith("px")) {
            assert.notEqual(r, "999px", "no pill radius");
          }
        }
      }
    });
  } finally {
    React.resetState();
  }
  assert.ok(clientSrc.includes("VERSION = \"1.6.2\""));
});
