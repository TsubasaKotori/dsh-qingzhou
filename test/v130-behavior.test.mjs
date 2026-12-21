import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { readConfig, writeConfig } from "../lib/config-store.js";
import { scanProfileEnvironment } from "../lib/scanner.js";

// ---------------------------------------------------------------------------
// v1.3.0 behavior: official Fence HOC lazy fold (real DOM-node reduction)
// ---------------------------------------------------------------------------

function makeReact() {
  const React = {
    __idx: 0,
    __states: [],
    __refs: [],
    createElement(type, props) {
      const children = Array.prototype.slice.call(arguments, 2);
      return { type, props: props || {}, children };
    },
    useState(init) {
      const i = React.__idx++;
      if (!(i in React.__states)) React.__states[i] = typeof init === "function" ? init() : init;
      return [React.__states[i], (v) => { React.__states[i] = v; }];
    },
    useRef(init) {
      const i = React.__idx++;
      if (!(i in React.__refs)) React.__refs[i] = { current: init };
      return React.__refs[i];
    },
    useEffect() { React.__idx += 1; },
    useMemo(fn) { return fn(); }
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

function findButton(node, label) {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = findButton(n, label);
      if (hit) return hit;
    }
    return null;
  }
  if (node.type === "button" && textOf(node) === label) return node;
  if (node.children) return findButton(node.children, label);
  return null;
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

async function loadHocComponent() {
  const clientSrc = await readFile(new URL("../lib/client.js", import.meta.url), "utf8");
  let entry = null;
  new Function("window", clientSrc)({ __ModuleLoader__: { load(e) { entry = e; } } });
  const React = makeReact();
  const requireStub = (spec) => {
    if (spec === "react") return React;
    throw new Error("unexpected require(" + spec + ")");
  };
  const plugin = entry.factory(requireStub);
  let Component = null;
  const slots = {
    inject(_key, cb) { cb(); },
    register(options, comp) {
      if (options.name === "conversation.chat.markdown.fence") Component = comp;
      return () => {};
    }
  };
  const ctx = {
    get(name, fallback) { return name === "slots" ? slots : fallback; },
    effect(cb) { cb(); return () => {}; }
  };
  const dispose = plugin.apply(ctx);
  assert.equal(typeof Component, "function", "HOC component must register on conversation.chat.markdown.fence");
  const render = (props) => {
    React.__idx = 0;
    return Component(props);
  };
  return { React, render, dispose };
}

function longCode(lines) {
  return Array.from({ length: lines }, (_, i) => "const line" + i + " = " + i + ";").join("\n");
}

test("v1.3.0 HOC: long settled fence folds to a 12-line preview without mounting children", async () => {
  const { render, dispose } = await loadHocComponent();
  try {
    const code = longCode(60);
    const tree = render({ lang: "javascript", code, streaming: false, children: { type: "div", props: { "data-official": "1" }, children: [] } });
    const folded = findNode(tree, "data-qz-fence-fold");
    assert.ok(folded, "60-line fence must render the folded wrapper");
    assert.equal(findNode(tree, "data-qz-fence-expanded"), null);
    const preview = findNode(tree, "data-qz-fence-preview");
    assert.ok(preview, "folded preview must render");
    const previewText = textOf(preview);
    assert.equal(previewText.split("\n").length, 12, "preview must contain exactly 12 lines");
    assert.ok(previewText.startsWith("const line0 = 0;"));
    assert.ok(!previewText.includes("const line12 = 12;"), "line 13+ must not be mounted in the preview");
    const text = textOf(tree);
    assert.ok(text.includes("已折叠 48 行 / 共 60 行"), "fold summary must report hidden lines: " + text);
    assert.ok(text.includes("展开代码") && text.includes("复制"), "folded toolbar must expose expand and copy");
    assert.equal(findNode(tree, "data-official"), null, "official children must not be rendered while folded");

    // Expand: renders original children under our toolbar and hides the official banner via CSS class.
    const expandBtn = findButton(tree, "展开代码");
    assert.ok(expandBtn && typeof expandBtn.props.onClick === "function");
    expandBtn.props.onClick();
    const expanded = render({ lang: "javascript", code, streaming: false, children: { type: "div", props: { "data-official": "1" }, children: [] } });
    assert.ok(findNode(expanded, "data-qz-fence-expanded"), "expanded wrapper must render");
    assert.equal(findNode(expanded, "data-qz-fence-fold"), null);
    assert.ok(findNode(expanded, "data-official"), "expanded view must mount the original official children");
    assert.ok(textOf(expanded).includes("已展开（共 60 行）") && textOf(expanded).includes("收起代码"));

    // Collapse again.
    findButton(expanded, "收起代码").props.onClick();
    const collapsed = render({ lang: "javascript", code, streaming: false, children: { type: "div", props: { "data-official": "1" }, children: [] } });
    assert.ok(findNode(collapsed, "data-qz-fence-fold"), "collapse must return to folded preview");
  } finally {
    dispose();
  }
});

test("v1.3.0 HOC: streaming, short, and diagram/math fences pass children through untouched", async () => {
  const { render, dispose } = await loadHocComponent();
  try {
    const child = { type: "div", props: { "data-official": "1" }, children: [] };
    const cases = [
      ["streaming", { lang: "js", code: longCode(80), streaming: true, children: child }],
      ["short", { lang: "js", code: longCode(54), streaming: false, children: child }],
      ["empty", { lang: "js", code: "", streaming: false, children: child }],
      ["mermaid", { lang: "mermaid", code: longCode(80), streaming: false, children: child }],
      ["math", { lang: "math", code: longCode(80), streaming: false, children: child }],
      ["echarts", { lang: "echarts", code: longCode(80), streaming: false, children: child }]
    ];
    for (const [name, props] of cases) {
      const out = render(props);
      assert.equal(out, child, name + " must return children untouched");
    }
  } finally {
    dispose();
  }
});

test("v1.3.0 HOC: char threshold folds a single long line and reports char counts", async () => {
  const { render, dispose } = await loadHocComponent();
  try {
    const code = "x".repeat(3500);
    const tree = render({ lang: "text", code, streaming: false, children: { type: "div", props: {}, children: [] } });
    assert.ok(findNode(tree, "data-qz-fence-fold"), ">=3000 chars must fold even on one line");
    const preview = textOf(findNode(tree, "data-qz-fence-preview"));
    assert.ok(preview.length <= 1602, "preview must cap at 1600 chars + ellipsis");
    assert.ok(preview.endsWith("…"), "truncated preview must end with an ellipsis");
    assert.ok(textOf(tree).includes("已折叠") && textOf(tree).includes("字符 / 共 3500 字符"), "char summary must be reported");
  } finally {
    dispose();
  }
});

// ---------------------------------------------------------------------------
// v1.3.0 host: scanner env attribution, concurrent config writes
// ---------------------------------------------------------------------------

test("v1.3.0 scanner: profile environment attribution covers all CUA bundle variants", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "dsh-qingzhou-env-"));
  try {
    const profileDir = path.join(home, "profiles", "desktop");
    await mkdir(profileDir, { recursive: true });
    await writeFile(path.join(profileDir, "package.json"), JSON.stringify({
      dsh: {
        profile: {
          bundles: [
            "dsh-cua-bundle",
            "dsh-cua-windows",
            "dsh-cua-macos",
            "office-frame-forwarding",
            "dsh-timeline",
            "billion-context",
            "voice-input-bundle",
            "dsh-qingzhou"
          ]
        }
      }
    }));
    const report = await scanProfileEnvironment(home, { DSH_PROFILE: "desktop" });
    const ids = report.heavyBundles.map((b) => b.id);
    for (const expected of ["dsh-cua-bundle", "dsh-cua-windows", "dsh-cua-macos", "office-frame-forwarding", "dsh-timeline", "billion-context", "voice-input-bundle"]) {
      assert.ok(ids.includes(expected), "heavy bundle must be attributed: " + expected);
    }
    assert.equal(ids.includes("dsh-qingzhou"), false, "our own plugin must never be flagged heavy");
    assert.equal(report.totalBundles, 8);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("v1.3.0 config: concurrent writes stay atomic and leave no temp files", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "dsh-qingzhou-cfg-"));
  try {
    await Promise.all(Array.from({ length: 12 }, (_, i) => writeConfig(home, { maxMessages: 50 + i })));
    const { value } = await readConfig(home);
    assert.ok(value.maxMessages >= 50 && value.maxMessages <= 61, "final config must be one complete write");
    const storages = await readFile(path.join(home, "storages", "dsh-light-guard", "config.json"), "utf8");
    assert.doesNotThrow(() => JSON.parse(storages), "config must remain valid JSON after concurrent writes");
    const { readdir } = await import("node:fs/promises");
    const files = await readdir(path.join(home, "storages", "dsh-light-guard"));
    assert.equal(files.some((f) => f.includes(".tmp")), false, "no temp file may be left behind: " + files.join(","));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
