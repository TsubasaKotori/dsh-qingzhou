/**
 * dsh-qingzhou — Browser half (self-contained client bundle, v1.6.0).
 *
 * v1.6.0 ("全面精简 UX + 高 DOM 顶栏减负 + 侧栏体积标 + 附件冷归档 + 纯色导航图标"):
 *   - S (UX Simplification): trims 16 fragmented toggles into 7 single-purpose switches,
 *     removes empty legacy preset cards and duplicate Hero/Doctor controls, merges 5s/30s
 *     LoAF sampling into one unified Doctor card, keeps first-screen tabs immediately visible.
 *   - A (High-DOM Header Relief): `HeaderTrimPill` surfaces a `DOM Xk` relief popover when
 *     DOM >= `headerDomWarnThreshold` even below DSH's 50-message `bufferOlder()` floor,
 *     offering 1-click native collapse of expanded `[data-step-process]` groups, fold-all
 *     code/diff fences, and inline soft reload without leaving chat.
 *   - B (Sidebar Size Badges): registers `sidebar.session.row.trailing` & `.hover`
 *     (`replaceRisk: none`, zero polling, single cached host fetch) to flag bloated sessions.
 *   - C (Reversible Attachment/Cache Archive): Archive tab adds preview/move/restore for
 *     safe `attachments/v1/objects`, `cache/attachments`, and `cache/v1` blobs.
 *   - D (Native Polish): monochrome `currentColor` Settings navigation icon via
 *     `settings.section.icon`, workspace archive whitelist (`exemptWorkspaces`), and
 *     Markdown/JSON diagnostic report export.
 */

try {
window.__ModuleLoader__.load({
  id: "dsh-qingzhou",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    var React = require("react");
    var h = React.createElement;

    var PLUGIN_NAME = "dsh-qingzhou";
    var VERSION = "1.6.1";
    var API_PREFIX = "dsh-qingzhou";
    var LOCAL_CACHE_KEY = "dsh.qingzhou.config.v1";
    var SOFT_RELOAD_KEY = "dsh.qingzhou.softReload.v1";
    var STYLE_ELEMENT_ID = "dsh-qingzhou-style";
    var DEEP_SLEEP_MS = 45000;      // hidden > 45s: clear browser resource timings
    var CODE_PRE_MAX_HEIGHT = 280;
    // v1.3.0: official `conversation.chat.markdown.fence` HOC lazy-fold thresholds.
    var FENCE_FOLD_SLOT_ID = PLUGIN_NAME + "/fence-fold";
    var FENCE_FOLD_ORDER = 90;      // innermost (after Math/Diff/dsh-diagram-view at order 0)
    var DIFF_FENCE_FOLD_SLOT_ID_DIFF = PLUGIN_NAME + "/diff-fence-fold-diff";
    var DIFF_FENCE_FOLD_SLOT_ID_PATCH = PLUGIN_NAME + "/diff-fence-fold-patch";
    var DIFF_FENCE_FOLD_ORDER = -10; // outer to official DiffFenceLayer (order 0) for diff/patch only
    var HEADER_TRIM_SLOT_ID = PLUGIN_NAME + "/header-trim";
    var HEADER_TRIM_ORDER = 45;
    var HEADER_DOM_WARN_MIN = 4000;
    var HEADER_DOM_WARN_MAX = 100000;
    var SIDEBAR_SIZE_SLOT_ID = PLUGIN_NAME + "/sidebar-size";
    var SIDEBAR_HOVER_SLOT_ID = PLUGIN_NAME + "/sidebar-hover";
    var SIDEBAR_SLOT_ORDER = 40;
    var FENCE_FOLD_MIN_LINES = 55;
    var FENCE_FOLD_MIN_CHARS = 3000;
    var FENCE_FOLD_LINES_MIN = 15;
    var FENCE_FOLD_LINES_MAX = 500;
    var FENCE_FOLD_CHARS_MIN = 800;
    var FENCE_FOLD_CHARS_MAX = 50000;
    var FENCE_PREVIEW_LINES = 12;
    var FENCE_PREVIEW_MAX_CHARS = 1600;
    var FENCE_EXCLUDED_LANGS = {
      math: true, tex: true, latex: true, katex: true,
      mermaid: true, echarts: true, echart: true, chart: true,
      graphviz: true, dot: true, markmap: true, abc: true,
      smiles: true, plantuml: true, puml: true, svg: true,
      vega: true, "vega-lite": true, wavedrom: true
    };
    var LONG_TASK_FLUSH_MS = 500; // throttle longtask-driven state updates
    var MEMORY_HINT_INTERVAL_MS = 15000;
    // v1.4.0: opt-in auto trim (only after a turn ends, at tail, above DOM threshold).
    var AUTO_TRIM_DEBOUNCE_MS = 900;
    var AUTO_TRIM_THRESHOLD_MIN = 3000;
    var AUTO_TRIM_THRESHOLD_MAX = 100000;
    var TRIM_TAIL_MIN_MESSAGES = 50;
    var TRIM_TAIL_MIN_TURNS = 2;
    // v1.0.0: read-only DOM composition diagnostics (doctor tab; pure reads, never edits chat DOM).
    var NODE_DIAG_SAMPLE_MS = 5000;
    // ── v1.3.0 selective pure-CSS rendering (G0 guard + M1 / M3 / M4) ───────
    // Pure CSS only: never write chat DOM, never touch scroller inline styles
    // (incl. overflow-anchor), never place ancestor :has() on the chat flow.
    var FLOW_SLOT_SELECTOR = '[data-slot="conversation.chat.flow"]';
    // Real block-level message column in DSH 0.3 ChatView.tsx (excludes inner
    // [data-step-process-content][data-chat-flow] inside ChatGroupSeat.tsx).
    var FLOW_COLUMN_SELECTOR = '[data-chat-flow]:not([data-step-process-content])';
    // M3 (opt-in, default OFF): targets top-level non-group message rows ONLY, skips
    // inner tool-group children, suspends via ancestor [data-chat-motion], and spares the
    // last 5 children (tail measurement rows + RunningStatus / pending echo slots).
    var M3_ROW_SELECTOR = ":is(" + FLOW_COLUMN_SELECTOR + ":not([data-chat-motion]) > " + FLOW_SLOT_SELECTOR + ", " + FLOW_COLUMN_SELECTOR + ":not([data-chat-motion])) > [data-chat-flow-key]:not([data-chat-group-key]):not(:nth-last-child(-n+5))";
    var M3_CSS = "/* qz-m3 */ " + M3_ROW_SELECTOR + " { content-visibility: auto; contain-intrinsic-size: auto 240px; }";
    // M4: layout+style containment on the real block column (NOT display:contents slot anchor,
    // and NOT paint containment on expanded [data-step-process-body] which uses overflow: visible).
    var M4_CSS = "/* qz-m4 */ " + FLOW_COLUMN_SELECTOR + " { contain: layout style; }";
    // M1 code-block reader (pure CSS): no wrappers, no buttons, the scrollbar itself is the affordance.
    // contain: layout style (paint containment would square off the host's rounded corners, v1.2.1 lesson).
    var CODE_BLOCK_CSS = "[data-chat-flow-key] pre { max-height: " + CODE_PRE_MAX_HEIGHT + "px !important; overflow-y: auto !important; overflow-x: auto; overscroll-behavior: contain; contain: layout style; scrollbar-width: thin; }";
    // HOC expanded view: hide the official banner (we render our own toolbar) and cancel the
    // inner block's outer margin so it sits flush under our bar.
    var HOC_CSS = [
      "[data-qz-fence-expanded='1'] [data-code-block-banner] { display: none !important; }",
      "[data-qz-fence-expanded='1'] > div:not([data-qz-fence-bar]) { margin: 0 !important; }"
    ].join("\n");
    // G0 circuit-breaker thresholds (read-only sampling; no polling, no chat-DOM writes).
    var M3_MIN_ROWS = 120;          // below 120 non-group rows M3 is not worth the risk
    var M3_SETTLE_MS = 2000;        // suspend M3 for 2s after a session switch
    var GUARD_JUMP_PX = 4;          // steady-state scrollend jump without user input
    var GUARD_ANCHOR_DRIFT_PX = 2;  // same-anchor drift between two samples
    var GUARD_SHIFT_SINGLE = 0.05;  // single layout-shift entry threshold
    var GUARD_SHIFT_WINDOW = 0.1;   // cumulative layout-shift in 1s window
    var GUARD_WINDOW_MS = 1000;
    var GUARD_MAX_TRIPS = 2;        // two trips in one session => no further automatic retry
    var GUARD_WARN_MAX = 8;         // rolling non-fatal G0 hints (never trip)
    var GUARD_M3_JUMP_WINDOW_MS = 10000;
    var GUARD_SETTLE_SKIP_MS = 1500; // ignore programmatic scrolls right after injection/config change
    var INTRUSIVE_PROBE_MS = 1500;
    var INTRUSIVE_PROBE_WINDOW_MS = 4000;
    var PROGRESS_CSS = [
      "@keyframes dsh-qingzhou-progress { 0% { transform: translateX(-100%); } 100% { transform: translateX(400%); } }",
      ".dsh-qingzhou-progress { position: relative; overflow: hidden; height: 4px; border-radius: 2px; background: rgba(128,128,128,0.18); margin-bottom: 12px; }",
      ".dsh-qingzhou-progress > i { position: absolute; top: 0; bottom: 0; left: 0; width: 30%; border-radius: 2px; background: rgba(59,130,246,0.75); animation: dsh-qingzhou-progress 1.2s ease-in-out infinite; }",
      "@media (prefers-reduced-motion: reduce) { .dsh-qingzhou-progress > i { animation: none; width: 100%; opacity: 0.6; } }"
    ].join("\n");
    function newIntrusiveModule(id, label, enabledByDefault) {
      return { id: id, label: label, enabledByDefault: !!enabledByDefault, tripped: false, frozen: false, trips: 0, reason: "" };
    }
    // v1.2.0: M3 row-level offscreen modes (default "off"; "auto" = long sessions only).
    var M3_MODE_OFF = "off";
    var M3_MODE_AUTO = "auto";
    var M3_MODE_ON = "on";
    var M3_MIN_ROWS_ON = 24;
    // v1.2.0: M3 acceptance mode = read-only instrumentation + JSON export ONLY.
    var ACCEPTANCE_MAX_SAMPLES = 400;
    var intrusiveModules = {
      m1: newIntrusiveModule("m1", "代码块限高", true),
      m3: newIntrusiveModule("m3", "行级离屏", false),
      m4: newIntrusiveModule("m4", "聊天容器隔离", true)
    };
    var acceptanceLog = { samples: [], startedAt: 0 };
    // Live HOC fence-fold telemetry (stores ONLY numeric line/char counts by id — ZERO DOM refs).
    var fenceFoldSeq = 0;
    var foldedFenceMap = new Map();
    var fenceStatListeners = new Set();
    var fenceCommandListeners = new Set();
    var configListeners = new Set();
    var trimListeners = new Set();
    var lastTrimReceipt = null;
    function getLastTrimReceipt() { return lastTrimReceipt; }
    function resetTrimReceipt() { lastTrimReceipt = null; }
    function broadcastFenceCommand(cmd) {
      if (cmd !== "fold" && cmd !== "expand") return 0;
      var notified = 0;
      fenceCommandListeners.forEach(function (fn) {
        try { fn(cmd); notified++; } catch {}
      });
      return notified;
    }
    function fenceFoldSnapshot() {
      var count = 0;
      var lines = 0;
      var chars = 0;
      foldedFenceMap.forEach(function (v) {
        count += 1;
        lines += v.lines || 0;
        chars += v.chars || 0;
      });
      return { count: count, lines: lines, chars: chars };
    }
    function emitFenceFoldStats() {
      var snap = fenceFoldSnapshot();
      fenceStatListeners.forEach(function (fn) { try { fn(snap); } catch {} });
    }
    // Runtime-only state: M3 settle window, read-only guard sampler and its handles.
    var intrusiveRuntime = {
      autoDisabled: false,
      reason: "",
      m3Active: false,
      m3SuspendedUntil: 0,
      m3SettleTimer: null,
      lastFirstFlowKey: "",
      baselineRows: 0,
      armedAt: 0,
      probeTimer: null,
      lastSnapJson: "",
      listeners: [],
      guard: {
        installed: false,
        scrollEl: null,
        onScroll: null,
        onScrollEnd: null,
        scrollStopTimer: null,
        wheelHandler: null,
        pointerHandler: null,
        keyHandler: null,
        frame: 0,
        lastScrollTop: 0,
        lastSampleAt: 0,
        lastAnchorKey: "",
        lastAnchorTop: 0,
        prevRows: 0,
        userActiveUntil: 0,
        shiftObs: null,
        shiftArmedAt: 0,
        shiftSum: 0,
        shiftWindowStart: 0,
        mountObs: null,
        mountTimer: null,
        skipMotionUntil: 0,
        lastRowCount: 0,
        lastScrollHeight: 0,
        lastUserInputAt: 0,
        lastM3JumpAt: 0,
        warnings: [],
        warningCount: 0
      }
    };
    var PANEL_ATTR = "data-dsh-qingzhou-panel";
    // Containment WITHOUT size containment: "strict" would collapse auto-height wrappers,
    // "layout paint" isolates panel updates from the chat list while keeping natural height.
    var PANEL_CONTAIN_CSS = "[" + PANEL_ATTR + "].dsh-qingzhou-contain { contain: layout paint; }";
    var panelOpen = false;
    // v1.4.0: the live client context (set inside apply, cleared on dispose) so the
    // settings panel can read the official `sessions` service without injecting it.
    var activeClientCtx = null;
    // v1.4.0: opt-in auto-trim watcher (event-driven, attached only while enabled).
    var autoTrimRuntime = {
      enabled: false,
      listUnsub: null,
      sessionUnsub: null,
      sessionId: "",
      timer: null,
      armed: false,
      fired: false
    };

    function nowPerfMs() {
      try {
        if (typeof performance !== "undefined" && typeof performance.now === "function") {
          return performance.now();
        }
      } catch {}
      return 0;
    }

    function readRendererMemoryNow() {
      var domNodes = typeof document !== "undefined" ? document.querySelectorAll("*").length : 0;
      var m = typeof performance !== "undefined" && performance.memory ? performance.memory : null;
      return {
        domNodes: domNodes,
        jsHeapUsedMB: m ? Math.round((m.usedJSHeapSize / 1048576) * 10) / 10 : null,
        jsHeapTotalMB: m ? Math.round((m.totalJSHeapSize / 1048576) * 10) / 10 : null,
        jsHeapLimitMB: m ? Math.round((m.jsHeapSizeLimit / 1048576) * 10) / 10 : null
      };
    }

    function readSoftReloadState() {
      try {
        if (typeof localStorage !== "undefined") {
          var raw = localStorage.getItem(SOFT_RELOAD_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") return parsed;
          }
        }
      } catch {}
      return { status: "untested" };
    }

    function writeSoftReloadState(st) {
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(SOFT_RELOAD_KEY, JSON.stringify(st));
        }
      } catch {}
    }

    // Circuit breaker: settle any pending soft-reload attempt once the plugin is applied.
    // (Kept out of the factory body: DSH 0.3 requires client factories to be side-effect free.)
    function settleSoftReloadOnBoot() {
      var st = readSoftReloadState();
      if (st && st.status === "pending" && typeof st.attemptAt === "number") {
        var elapsed = Date.now() - st.attemptAt;
        if (elapsed >= 0 && elapsed <= 20000) {
          // Wait briefly for initial render so afterDom/afterHeap reflect real post-reload state
          var finalize = function () {
            var after = readRendererMemoryNow();
            writeSoftReloadState(Object.assign({}, st, {
              status: "verified",
              afterHeapMB: after.jsHeapUsedMB,
              afterDom: after.domNodes,
              verifiedAt: Date.now()
            }));
          };
          if (typeof setTimeout === "function") setTimeout(finalize, 1200);
          else finalize();
        } else {
          writeSoftReloadState(Object.assign({}, st, {
            status: "failed",
            failedAt: Date.now()
          }));
        }
      }
    }

    var DEFAULT_CFG = {
      preset: "heavy",
      cssOffscreenEnabled: true,
      hangModeEnabled: false,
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
      archiveMinSizeMB: 0,
      // v0.8.1: opt-in host-side auto archive (default OFF).
      autoArchiveEnabled: false,
      autoArchiveIdleDays: 30,
      autoArchiveMaxSessions: 20,
      expGpuLiteEnabled: false,
      expUltraLeanEnabled: false,
      expStreamCoalesceMs: 0,
      // v1.3.0: only genuinely beneficial, zero-overhead general toggles default ON.
      videoPauseEnabled: true,
      panelContainEnabled: true,
      memoryHintEnabled: true,
      // v1.3.0: HOC long-fence lazy fold + pure-CSS rendering (M1 / M3 opt-in / M4 fixed).
      intrusiveCssEnabled: true,
      codeFenceHocEnabled: true,
      diffFenceHocEnabled: true,
      fenceFoldMinLines: 55,
      fenceFoldMinChars: 3000,
      codeBlockFoldEnabled: true,
      containIsolationEnabled: true,
      domGuardEnabled: true,
      rowOffscreenMode: "off",
      acceptanceModeEnabled: false,
      // v1.4.0: official window trim — manual button always available; auto trim opt-in.
      autoTrimEnabled: false,
      autoTrimDomThreshold: 10000,
      headerTrimPillEnabled: true,
      headerDomWarnThreshold: 12000,
      sidebarSizeBadgeEnabled: true,
      exemptWorkspaces: [],
      exemptSessions: [],
      snapshots: []
    };

    var runtimeConfig = loadCachedConfig();

    function loadCachedConfig() {
      try {
        if (typeof localStorage !== "undefined") {
          var raw = localStorage.getItem(LOCAL_CACHE_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
              return Object.assign({}, DEFAULT_CFG, parsed);
            }
          }
        }
      } catch {}
      return Object.assign({}, DEFAULT_CFG);
    }

    function saveCachedConfig(cfg) {
      // Preserve existing local fields when merging partial/older host payloads
      runtimeConfig = Object.assign({}, DEFAULT_CFG, runtimeConfig, cfg || {});
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(runtimeConfig));
        }
      } catch {}
      applyCssOptimization(runtimeConfig);
      try { syncVideoPause(); } catch {}
      try { syncAutoTrim(); } catch {}
      configListeners.forEach(function (fn) { try { fn(runtimeConfig); } catch {} });
    }

    function apiUrl(subpath) {
      try {
        return new URL("api/" + API_PREFIX + "/" + subpath, document.baseURI).toString();
      } catch {
        return "/api/" + API_PREFIX + "/" + subpath;
      }
    }

    // M-8: never let a hung host route freeze the settings panel (30s cap).
    function apiFetchWithTimeout(url, options) {
      if (typeof AbortController !== "function") return fetch(url, options);
      var opts = Object.assign({}, options);
      var ctrl = new AbortController();
      opts.signal = ctrl.signal;
      var timer = setTimeout(function () { try { ctrl.abort(); } catch {} }, 30000);
      return fetch(url, opts).then(function (r) {
        clearTimeout(timer);
        return r;
      }, function (err) {
        clearTimeout(timer);
        throw err;
      });
    }

    function apiGet(subpath) {
      return apiFetchWithTimeout(apiUrl(subpath), {
        method: "GET",
        cache: "no-store",
        headers: { "cache-control": "no-store" },
        credentials: "same-origin"
      }).then(function (r) {
        if (r.status === 404) return { ok: false, reason: "接口未就绪（404），请重启一次 DSH。" };
        return r.json();
      });
    }

    function apiPost(subpath, body, method) {
      return apiFetchWithTimeout(apiUrl(subpath), {
        method: method || "POST",
        headers: { "content-type": "application/json", "x-dsh-qingzhou": "1", "cache-control": "no-store" },
        credentials: "same-origin",
        body: JSON.stringify(body || {})
      }).then(function (r) {
        if (r.status === 404) return { ok: false, reason: "接口未就绪（404），请重启一次 DSH。" };
        return r.json();
      });
    }

    // ── 1) Pure CSS sidebar/panel rules + selective intrusive rules ───────────
    function supportsContentVisibility() {
      try {
        return typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("content-visibility", "auto");
      } catch {
        return false;
      }
    }

    function chatFlowContainer() {
      if (typeof document === "undefined") return null;
      try {
        return document.querySelector(FLOW_SLOT_SELECTOR) || document.querySelector(FLOW_COLUMN_SELECTOR);
      } catch {
        return null;
      }
    }

    function chatFlowColumn() {
      if (typeof document === "undefined") return null;
      try { return document.querySelector(FLOW_COLUMN_SELECTOR); } catch { return null; }
    }

    function nonGroupFlowRows() {
      var out = [];
      if (typeof document === "undefined") return out;
      try {
        var nodes = document.querySelectorAll(FLOW_SLOT_SELECTOR + " > [data-chat-flow-key]");
        if (!nodes || nodes.length === 0) {
          nodes = document.querySelectorAll(FLOW_COLUMN_SELECTOR + " > [data-chat-flow-key]");
        }
        for (var i = 0; i < nodes.length && out.length < 2000; i++) {
          var el = nodes[i];
          try {
            if (el.hasAttribute("data-chat-group-key")) continue;
            if (el.getAttribute("data-chat-flow-kind") === "turn-process") continue;
          } catch {}
          out.push(el);
        }
      } catch {}
      return out;
    }

    function isStreamingNow() {
      if (typeof document === "undefined") return false;
      try {
        if (document.querySelector("[data-streaming]")) return true;
        if (document.querySelector("[data-chat-flow-key] [data-state=running]")) return true;
        if (document.querySelector("[data-chat-running]:not([data-holding])")) return true;
      } catch {}
      return false;
    }

    // ── v1.4.0 official session-window trim ──────────────────────────────────
    // DSH 0.3 mounts the whole loaded history window; `session.bufferOlder()` moves
    // the older part of the current page back into the event source's buffered
    // pages so those rows unmount. No data is deleted; scrolling up reloads it.
    function getSessionsService() {
      var ctx = activeClientCtx;
      if (!ctx) return null;
      try {
        if (typeof ctx.get === "function") {
          var svc = ctx.get("sessions", false);
          if (svc) return svc;
        }
      } catch {}
      try {
        if (ctx.sessions) return ctx.sessions;
      } catch {}
      return null;
    }

    function bindingEntryCount(binding) {
      try {
        if (binding && binding.eventSource && typeof binding.eventSource.getSnapshot === "function") {
          var entries = (binding.eventSource.getSnapshot() || {}).entries;
          return Array.isArray(entries) ? entries.length : 0;
        }
      } catch {}
      return 0;
    }

    function bindingIsOpen(binding) {
      try {
        return !!(binding && binding.session && typeof binding.session.getSnapshot === "function" &&
          (binding.session.getSnapshot() || {}).openState === "open");
      } catch {}
      return false;
    }

    function pickBestSessionBinding(svc, candidateIds, source) {
      var best = null;
      var bestOpen = false;
      var bestLen = -1;
      for (var i = 0; i < candidateIds.length; i++) {
        var id = candidateIds[i];
        if (!id) continue;
        var b = null;
        try { b = typeof svc.binding === "function" ? (svc.binding(id) || null) : null; } catch {}
        if (!b || !b.session) continue;
        var isOpen = bindingIsOpen(b);
        var len = bindingEntryCount(b);
        if (!best || (isOpen && !bestOpen) || (isOpen === bestOpen && len > bestLen)) {
          best = { binding: b, sessionId: String(b.sessionId || id), source: source };
          bestOpen = isOpen;
          bestLen = len;
        }
      }
      return best;
    }

    function selectedSidebarSessionId() {
      if (typeof document === "undefined" || typeof document.querySelector !== "function") return "";
      try {
        var el = document.querySelector('[data-row-key^="session:"][aria-selected="true"]');
        if (el && typeof el.getAttribute === "function") {
          var key = String(el.getAttribute("data-row-key") || "");
          if (key.indexOf("session:") === 0 && key.length > 8) return key.slice(8);
        }
      } catch {}
      try {
        var el2 = document.querySelector('[data-session-id][aria-selected="true"]');
        if (el2 && typeof el2.getAttribute === "function") {
          var sid = String(el2.getAttribute("data-session-id") || "");
          if (sid) return sid;
        }
      } catch {}
      return "";
    }

    // v1.5.0: resolves the active session even when Settings has temporarily replaced
    // the main conversation slot (where `retainedBy.mainView` drops to 0 while DSH keeps
    // the session open in `retainedBy.recentViews`).
    function resolveSessionBinding(preferredSessionId) {
      var svc = getSessionsService();
      if (!svc || typeof svc.binding !== "function") return null;
      if (preferredSessionId) {
        var direct = null;
        try { direct = svc.binding(preferredSessionId) || null; } catch {}
        if (direct && direct.session) {
          return { binding: direct, sessionId: String(direct.sessionId || preferredSessionId), source: "explicit" };
        }
      }
      if (!svc.list || typeof svc.list.getSnapshot !== "function") return null;
      var snap = null;
      try { snap = svc.list.getSnapshot(); } catch { return null; }
      if (!snap || !snap.byId) return null;
      var ids = Array.isArray(snap.ids) ? snap.ids : Object.keys(snap.byId);
      // 1) Active conversation view (`mainView > 0`)
      var mainIds = [];
      for (var i = 0; i < ids.length; i++) {
        var row = snap.byId[ids[i]];
        if (row && row.retainedBy && row.retainedBy.mainView > 0) mainIds.push(ids[i]);
      }
      var hit = pickBestSessionBinding(svc, mainIds, "mainView");
      if (hit) return hit;
      // 2) Currently selected sidebar session (remains highlighted while Settings is open)
      var selId = selectedSidebarSessionId();
      if (selId) {
        hit = pickBestSessionBinding(svc, [selId], "sidebarSelected");
        if (hit) return hit;
      }
      // 3) Recently viewed session retained by DSH's RecentSessionViews while Settings is open
      var recentIds = [];
      for (var j = 0; j < ids.length; j++) {
        var r2 = snap.byId[ids[j]];
        if (r2 && r2.retainedBy && r2.retainedBy.recentViews > 0) recentIds.push(ids[j]);
      }
      hit = pickBestSessionBinding(svc, recentIds, "recentViews");
      if (hit) return hit;
      // 4) Any other retained or open session binding
      var openIds = [];
      for (var k = 0; k < ids.length; k++) {
        var sid = ids[k];
        var r3 = snap.byId[sid];
        var retained = false;
        try {
          if (r3 && r3.retainedBy && typeof r3.retainedBy === "object") {
            var rk = Object.keys(r3.retainedBy);
            for (var m = 0; m < rk.length; m++) {
              if (r3.retainedBy[rk[m]] > 0) { retained = true; break; }
            }
          }
          if (!retained && typeof svc.retainInfo === "function") {
            var ri = svc.retainInfo(sid);
            if (ri && ri.retainedFacets) retained = true;
          }
        } catch {}
        if (retained) openIds.push(sid);
      }
      hit = pickBestSessionBinding(svc, openIds, "retained");
      if (hit) return hit;
      // Final fallback: scan listed ids for an already-open session
      var anyOpen = [];
      for (var n = 0; n < ids.length && n < 20; n++) {
        try {
          var cand = svc.binding(ids[n]);
          if (bindingIsOpen(cand)) anyOpen.push(ids[n]);
        } catch {}
      }
      return pickBestSessionBinding(svc, anyOpen, "open");
    }

    function getCurrentSessionBinding(preferredSessionId) {
      var res = resolveSessionBinding(preferredSessionId);
      return res ? res.binding : null;
    }

    // Mirrors DSH's tailPageStart(entries, { minMessages: 50, minTurns: 2 })
    // (dsh-api-session-controller session.ts) so we report the same trimmable window
    // that bufferOlder() will actually use.
    function tailPageStartIndex(entries) {
      if (!entries || entries.length === 0) return 0;
      var messages = 0;
      var turns = 0;
      for (var i = entries.length - 1; i > 0; i--) {
        var entry = entries[i];
        var type = entry && entry.event ? entry.event.type : "";
        if (type === "user/message" || type === "assistant/message") messages++;
        if (type !== "turn/start") continue;
        turns++;
        if (messages >= TRIM_TAIL_MIN_MESSAGES && turns >= TRIM_TAIL_MIN_TURNS) return i;
      }
      return 0;
    }

    function readTrimInfo(preferredSessionId) {
      var info = {
        supported: false, sessionId: "", openState: "", atBottom: false, chatMounted: false,
        bindingSource: "", streaming: false, loadingOlder: false, hasMore: false,
        mountedRows: 0, mountedEvents: 0, mountedMessages: 0, mountedTurns: 0,
        trimEvents: 0, trimMessages: 0, domNodes: 0, canTrim: false, canForceTrim: false,
        lastReceipt: lastTrimReceipt,
        reason: "未找到当前会话"
      };
      try { info.domNodes = document.querySelectorAll("*").length; } catch {}
      try { info.mountedRows = document.querySelectorAll("[data-chat-flow-key]").length; } catch {}
      try { info.atBottom = !!document.querySelector("[data-chat-following-tail]"); } catch {}
      var hasScroller = false;
      try { hasScroller = !!document.querySelector("[data-conversation-scroll]"); } catch {}
      var resolved = null;
      try { resolved = resolveSessionBinding(preferredSessionId); } catch {}
      var binding = resolved ? resolved.binding : null;
      info.bindingSource = resolved ? resolved.source : "";
      info.chatMounted = hasScroller || info.mountedRows > 0 || info.bindingSource === "mainView";
      if (!binding || !binding.session) {
        info.reason = "未找到当前会话（或会话尚未打开）";
        return info;
      }
      var session = binding.session;
      info.sessionId = String(binding.sessionId || session.sessionId || "");
      info.supported = typeof session.bufferOlder === "function";
      var snap = {};
      try { snap = session.getSnapshot() || {}; } catch {}
      info.openState = snap.openState || "";
      info.streaming = !!snap.running || isStreamingNow();
      info.loadingOlder = !!snap.loadingOlder || snap.historyLoadStatus === "loading";
      info.hasMore = !!snap.hasMore;
      var entries = [];
      try {
        if (binding.eventSource && typeof binding.eventSource.getSnapshot === "function") {
          entries = (binding.eventSource.getSnapshot() || {}).entries || [];
        }
      } catch {}
      var durable = 0;
      var totalMessages = 0;
      var totalTurns = 0;
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        if (entry && entry.type === "event") durable++;
        var etype = entry && entry.event ? entry.event.type : "";
        if (etype === "user/message" || etype === "assistant/message") totalMessages++;
        else if (etype === "turn/start") totalTurns++;
      }
      info.mountedEvents = durable;
      info.mountedMessages = totalMessages;
      info.mountedTurns = totalTurns;
      var start = tailPageStartIndex(entries);
      var older = start > 0 ? entries.slice(0, start) : [];
      var allDurable = older.length > 0;
      var olderMessages = 0;
      for (var j = 0; j < older.length; j++) {
        if (!older[j] || older[j].type !== "event") { allDurable = false; break; }
        var et = older[j].event && older[j].event.type;
        if (et === "user/message" || et === "assistant/message") olderMessages++;
      }
      if (allDurable) {
        info.trimEvents = older.length;
        info.trimMessages = olderMessages;
      }
      if (!info.supported) info.reason = "当前 DSH 版本不支持收紧旧轮次（缺少 session.bufferOlder）";
      else if (info.openState !== "open") info.reason = "会话尚未完全打开";
      else if (info.streaming) info.reason = "正在流式输出，结束后可收紧";
      else if (info.loadingOlder) info.reason = "正在加载更早消息，稍后再试";
      else if (info.trimEvents <= 0) {
        if (info.mountedMessages < TRIM_TAIL_MIN_MESSAGES || info.mountedTurns < TRIM_TAIL_MIN_TURNS) {
          info.reason = "当前页没有可收紧的旧轮次：已挂载 " + info.mountedMessages + " 条消息 / " + info.mountedTurns + " 轮（官方 bufferOlder 最低保留 " + TRIM_TAIL_MIN_MESSAGES + " 条消息且 ≥" + TRIM_TAIL_MIN_TURNS + " 轮" +
            (info.domNodes >= 8000 ? "；当前高 DOM 主要来自单轮大量工具步骤或超长代码块，可开启代码/Diff 折叠或用「软刷新前端界面」释放" : "") + "）";
        } else if (start > 0 && !allDurable) {
          info.reason = "当前页没有可收紧的旧轮次（较早事件含未持久化条目，暂不可缓冲）";
        } else {
          info.reason = "当前页没有可收紧的旧轮次";
        }
      } else if (info.chatMounted && !info.atBottom) {
        info.canForceTrim = true;
        info.reason = "当前未滚动到聊天底部（直接收紧可能导致位置跳动；可点「仍要收紧」二次确认，或先回到底部）";
      }
      else { info.canTrim = true; info.reason = ""; }
      return info;
    }

    function trimCurrentSession(options) {
      var opts = options && typeof options === "object" ? options : {};
      var preferredId = opts.sessionId ? String(opts.sessionId) : "";
      var forceNotAtBottom = !!opts.forceNotAtBottom;
      var info = readTrimInfo(preferredId);
      var allowed = info.canTrim || (forceNotAtBottom && info.canForceTrim);
      if (!allowed) {
        return { ok: false, reason: info.reason || "当前不满足收紧条件", info: info };
      }
      var binding = null;
      try { binding = getCurrentSessionBinding(preferredId || info.sessionId); } catch {}
      if (!binding || !binding.session || typeof binding.session.bufferOlder !== "function") {
        return { ok: false, reason: "当前会话不支持收紧旧轮次", info: info };
      }
      var beforeEvents = info.mountedEvents;
      var beforeDom = info.domNodes;
      var beforeRows = info.mountedRows;
      try {
        binding.session.bufferOlder();
      } catch (err) {
        return { ok: false, reason: "收紧失败：" + String(err && err.message || err), info: info };
      }
      var afterEvents = beforeEvents;
      try {
        if (binding.eventSource && typeof binding.eventSource.getSnapshot === "function") {
          var nextEntries = (binding.eventSource.getSnapshot() || {}).entries || [];
          var dCount = 0;
          for (var i = 0; i < nextEntries.length; i++) {
            if (nextEntries[i] && nextEntries[i].type === "event") dCount++;
          }
          afterEvents = dCount;
        }
      } catch {}
      var receipt = {
        at: Date.now(),
        sessionId: info.sessionId,
        beforeEvents: beforeEvents,
        afterEvents: afterEvents,
        trimEvents: info.trimEvents,
        trimMessages: info.trimMessages,
        beforeDom: beforeDom,
        afterDom: null,
        beforeRows: beforeRows,
        afterRows: null,
        forcedNotAtBottom: !info.canTrim && forceNotAtBottom
      };
      lastTrimReceipt = receipt;
      notifyTrimListeners();
      if (typeof setTimeout === "function" && typeof document !== "undefined") {
        setTimeout(function () {
          try {
            if (lastTrimReceipt === receipt) {
              receipt.afterDom = document.querySelectorAll("*").length;
              receipt.afterRows = document.querySelectorAll("[data-chat-flow-key]").length;
              notifyTrimListeners();
            }
          } catch {}
        }, 180);
      }
      return { ok: true, info: info, receipt: receipt };
    }

    function notifyTrimListeners() {
      trimListeners.forEach(function (fn) { try { fn(); } catch {} });
    }

    // ── v1.6.0 A: native collapse of expanded `[data-step-process]` tool groups ──
    // Invokes DSH's own React toggle button (`button[aria-expanded="true"][data-process-activity]`)
    // ONLY on explicit user click; never mutates chat DOM or runs automatically.
    var STEP_EXPANDED_BTN_SELECTOR = '[data-step-process] button[aria-expanded="true"][data-process-activity]';
    function countExpandedToolGroups() {
      if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return 0;
      try { return document.querySelectorAll(STEP_EXPANDED_BTN_SELECTOR).length; } catch { return 0; }
    }
    function collapseExpandedToolGroups() {
      if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") {
        return { collapsed: 0, remaining: 0 };
      }
      var btns = [];
      try { btns = Array.prototype.slice.call(document.querySelectorAll(STEP_EXPANDED_BTN_SELECTOR)); } catch {}
      var collapsed = 0;
      for (var i = 0; i < btns.length; i++) {
        try {
          if (btns[i] && typeof btns[i].click === "function") {
            btns[i].click();
            collapsed++;
          }
        } catch {}
      }
      return { collapsed: collapsed, remaining: countExpandedToolGroups() };
    }

    // ── v1.6.0 shared soft-reload trigger (used by Hero + Header high-DOM popover) ──
    function triggerSoftReloadDirect() {
      var before = readRendererMemoryNow();
      var next = {
        status: "pending",
        attemptAt: Date.now(),
        beforeHeapMB: before.jsHeapUsedMB,
        beforeDom: before.domNodes
      };
      writeSoftReloadState(next);
      try { stopGlobalLoaf(); } catch {}
      try {
        var stEl = typeof document !== "undefined" && document.getElementById(STYLE_ELEMENT_ID);
        if (stEl && stEl.parentNode) stEl.parentNode.removeChild(stEl);
      } catch {}
      if (typeof window !== "undefined" && window.location && typeof window.location.reload === "function") {
        setTimeout(function () { window.location.reload(); }, 60);
      }
      return next;
    }

    // ── v1.6.0 B: zero-polling cached session-size store for sidebar badges ──
    var sidebarSizeStore = {
      loaded: false,
      loading: false,
      thresholdMB: 5,
      byId: {},
      listeners: new Set()
    };
    function emitSidebarSizes() {
      var snap = { loaded: sidebarSizeStore.loaded, thresholdMB: sidebarSizeStore.thresholdMB, byId: sidebarSizeStore.byId };
      sidebarSizeStore.listeners.forEach(function (fn) { try { fn(snap); } catch {} });
    }
    function refreshSidebarSizes(force) {
      if (!force && (sidebarSizeStore.loaded || sidebarSizeStore.loading)) return;
      if (typeof fetch !== "function") return;
      sidebarSizeStore.loading = true;
      apiGet("sessions/sizes").then(function (res) {
        sidebarSizeStore.loading = false;
        if (res && res.ok && res.byId && typeof res.byId === "object") {
          sidebarSizeStore.loaded = true;
          sidebarSizeStore.thresholdMB = Number(res.thresholdMB) || 5;
          sidebarSizeStore.byId = res.byId;
          emitSidebarSizes();
        }
      }).catch(function () {
        sidebarSizeStore.loading = false;
      });
    }
    function subscribeSidebarSizes(fn) {
      sidebarSizeStore.listeners.add(fn);
      if (!sidebarSizeStore.loaded && !sidebarSizeStore.loading) refreshSidebarSizes(false);
      return function () { sidebarSizeStore.listeners.delete(fn); };
    }

    // ── v1.6.0 D: diagnostic report builder (Markdown / JSON) ────────────────
    function buildDiagnosticReport(format, state) {
      var s = state || {};
      var rMem = s.rendererMemory || readRendererMemoryNow();
      var scan = s.scan || null;
      var nodeDiag = s.nodeDiag || null;
      var ltDiag = s.ltDiag || null;
      var loaf = s.loaf || null;
      var trimInfo = s.trimInfo || null;
      var health = s.health || null;
      var payload = {
        plugin: PLUGIN_NAME,
        version: VERSION,
        generatedAt: new Date().toISOString(),
        renderer: rMem,
        hostMemory: scan && scan.hostMemory ? scan.hostMemory : null,
        sessions: scan && scan.sessions ? {
          totalCount: scan.sessions.totalCount,
          totalMB: scan.sessions.totalMB,
          olderThan30d: scan.sessions.buckets ? scan.sessions.buckets.olderThan30d : null
        } : null,
        trim: trimInfo ? {
          supported: trimInfo.supported,
          mountedMessages: trimInfo.mountedMessages,
          mountedTurns: trimInfo.mountedTurns,
          mountedEvents: trimInfo.mountedEvents,
          trimEvents: trimInfo.trimEvents,
          canTrim: trimInfo.canTrim
        } : null,
        nodeComposition: nodeDiag || null,
        loafSample5s: ltDiag && !ltDiag.running ? ltDiag : null,
        loafSample30s: loaf && !loaf.running && loaf.finishedAt ? loaf : null,
        health: health && health.summary ? health.summary : null
      };
      if (format === "json") {
        return JSON.stringify(payload, null, 2);
      }
      var lines = [
        "# 轻舟（dsh-qingzhou）诊断报告 v" + VERSION,
        "",
        "- 生成时间: " + payload.generatedAt,
        "- 前端状态: DOM " + (rMem.domNodes || 0).toLocaleString() + (rMem.jsHeapUsedMB !== null ? (" · JS 堆 " + rMem.jsHeapUsedMB + " MB") : ""),
        "- 后端状态: " + (payload.hostMemory ? ("RSS " + payload.hostMemory.rssMB + " MB · 运行 " + payload.hostMemory.uptimeHours + " h") : "未扫描")
      ];
      if (payload.sessions) {
        lines.push("- 会话统计: 共 " + payload.sessions.totalCount + " 个 (" + payload.sessions.totalMB + " MB)");
      }
      if (payload.trim) {
        lines.push("- 当前会话窗口: 已挂载 " + payload.trim.mountedMessages + " 条消息 / " + payload.trim.mountedTurns + " 轮（可裁旧事件 " + payload.trim.trimEvents + "）");
      }
      if (nodeDiag) {
        lines.push("- 节点构成: 顶层行 " + nodeDiag.topRows + " / 嵌套行 " + nodeDiag.nestedRows + " · 工具组 " + nodeDiag.stepGroups + " · `<pre>` " + nodeDiag.preCount + " · HOC 已折叠 " + nodeDiag.foldedFences + " 段");
      }
      if (payload.loafSample5s && payload.loafSample5s.supported) {
        lines.push("- 5 秒滚动采样 (" + payload.loafSample5s.mode + "): " + payload.loafSample5s.count + " 次 · 阻塞 " + payload.loafSample5s.totalMs + " ms" +
          (payload.loafSample5s.hasPhaseData ? ("（脚本 " + payload.loafSample5s.scriptMs + " / 渲染 " + payload.loafSample5s.renderMs + " / 样式布局 " + payload.loafSample5s.styleLayoutMs + " ms）") : ""));
      }
      if (payload.loafSample30s && payload.loafSample30s.supported) {
        lines.push("- 30 秒深度归因 (" + payload.loafSample30s.mode + "): " + payload.loafSample30s.frames + " 次 · 阻塞 " + payload.loafSample30s.totalMs + " ms" +
          (payload.loafSample30s.hasPhaseData ? ("（脚本 " + payload.loafSample30s.scriptMs + " / 渲染 " + payload.loafSample30s.renderMs + " / 样式布局 " + payload.loafSample30s.styleLayoutMs + " ms）") : ""));
      }
      return lines.join("\n") + "\n";
    }

    function downloadTextFile(filename, text, mime) {
      try {
        if (typeof Blob === "undefined" || typeof URL === "undefined" || typeof document === "undefined") return false;
        var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          try { if (a.parentNode) a.parentNode.removeChild(a); } catch {}
          try { URL.revokeObjectURL(url); } catch {}
        }, 1000);
        return true;
      } catch {
        return false;
      }
    }

    function evaluateAutoTrim() {
      var cfg = runtimeConfig || {};
      if (!cfg.autoTrimEnabled) return;
      if (typeof document !== "undefined" && document.hidden) return;
      if (isStreamingNow()) return;
      var domNodes = 0;
      try { domNodes = document.querySelectorAll("*").length; } catch {}
      var threshold = Number(cfg.autoTrimDomThreshold);
      if (!isFinite(threshold)) threshold = 10000;
      threshold = Math.max(AUTO_TRIM_THRESHOLD_MIN, Math.min(AUTO_TRIM_THRESHOLD_MAX, threshold));
      if (domNodes < threshold) return;
      var info = readTrimInfo();
      // Auto trim must stay strictly gated on being visibly at the tail of the chat.
      if (!info.canTrim || !info.atBottom) return;
      try { trimCurrentSession(); } catch {}
    }

    function scheduleAutoTrimCheck() {
      if (!autoTrimRuntime.enabled) return;
      if (autoTrimRuntime.timer) {
        clearTimeout(autoTrimRuntime.timer);
        autoTrimRuntime.timer = null;
      }
      autoTrimRuntime.timer = setTimeout(function () {
        autoTrimRuntime.timer = null;
        try { evaluateAutoTrim(); } catch {}
      }, AUTO_TRIM_DEBOUNCE_MS);
    }

    function onAutoTrimSessionEvent(snap) {
      if (!autoTrimRuntime.enabled) return;
      var s = snap || {};
      if (s.running) {
        autoTrimRuntime.armed = true;
        autoTrimRuntime.fired = false;
        if (autoTrimRuntime.timer) {
          clearTimeout(autoTrimRuntime.timer);
          autoTrimRuntime.timer = null;
        }
        return;
      }
      if (autoTrimRuntime.armed && !autoTrimRuntime.fired) {
        autoTrimRuntime.armed = false;
        autoTrimRuntime.fired = true;
        scheduleAutoTrimCheck();
      }
    }

    function attachAutoTrimSession() {
      if (!autoTrimRuntime.enabled) return;
      var binding = null;
      try { binding = getCurrentSessionBinding(); } catch {}
      var id = binding && binding.sessionId ? String(binding.sessionId) : "";
      if (id && id === autoTrimRuntime.sessionId && autoTrimRuntime.sessionUnsub) return;
      if (autoTrimRuntime.sessionUnsub) {
        try { autoTrimRuntime.sessionUnsub(); } catch {}
        autoTrimRuntime.sessionUnsub = null;
      }
      autoTrimRuntime.sessionId = id;
      autoTrimRuntime.armed = false;
      autoTrimRuntime.fired = false;
      if (autoTrimRuntime.timer) {
        clearTimeout(autoTrimRuntime.timer);
        autoTrimRuntime.timer = null;
      }
      if (!binding || !binding.session) return;
      var session = binding.session;
      if (typeof session.subscribe === "function") {
        try {
          autoTrimRuntime.sessionUnsub = session.subscribe(function () {
            var next = null;
            try { next = session.getSnapshot(); } catch {}
            onAutoTrimSessionEvent(next);
          });
        } catch {}
      }
      // Deliberately do NOT arm from the initial snapshot: auto trim only reacts to a
      // running → idle transition, i.e. the end of a turn.
    }

    function stopAutoTrimWatch() {
      autoTrimRuntime.enabled = false;
      if (autoTrimRuntime.timer) {
        clearTimeout(autoTrimRuntime.timer);
        autoTrimRuntime.timer = null;
      }
      if (autoTrimRuntime.sessionUnsub) {
        try { autoTrimRuntime.sessionUnsub(); } catch {}
        autoTrimRuntime.sessionUnsub = null;
      }
      if (autoTrimRuntime.listUnsub) {
        try { autoTrimRuntime.listUnsub(); } catch {}
        autoTrimRuntime.listUnsub = null;
      }
      autoTrimRuntime.sessionId = "";
      autoTrimRuntime.armed = false;
      autoTrimRuntime.fired = false;
    }

    function syncAutoTrim() {
      var cfg = runtimeConfig || {};
      if (!cfg.autoTrimEnabled) {
        if (autoTrimRuntime.enabled || autoTrimRuntime.listUnsub || autoTrimRuntime.sessionUnsub) stopAutoTrimWatch();
        return;
      }
      if (autoTrimRuntime.enabled) {
        attachAutoTrimSession();
        return;
      }
      autoTrimRuntime.enabled = true;
      var svc = getSessionsService();
      if (svc && svc.list && typeof svc.list.subscribe === "function") {
        try {
          autoTrimRuntime.listUnsub = svc.list.subscribe(function () {
            try { attachAutoTrimSession(); } catch {}
          });
        } catch {}
      }
      attachAutoTrimSession();
    }

    // v1.2.0: M3 mode resolution ("off" default; legacy boolean cache maps to "on").
    function moduleRowOffscreenMode(cfg) {
      if (!cfg) return M3_MODE_OFF;
      if (cfg.rowOffscreenMode === M3_MODE_AUTO || cfg.rowOffscreenMode === M3_MODE_ON) {
        return cfg.rowOffscreenMode;
      }
      if (cfg.rowOffscreenEnabled === true) return M3_MODE_ON;
      return M3_MODE_OFF;
    }

    // Module enablement = master switch (checked by callers) + its own flag + not tripped/frozen.
    function moduleEnabled(cfg, id) {
      var m = intrusiveModules[id];
      if (!m || m.tripped || m.frozen) return false;
      if (id === "m1") return !!cfg.codeBlockFoldEnabled;
      if (id === "m3") return moduleRowOffscreenMode(cfg) !== M3_MODE_OFF;
      if (id === "m4") return !!cfg.containIsolationEnabled;
      return false;
    }

    // Master switch: when off, every intrusive module is unloaded and the guard stops.
    function intrusiveStyleWanted(cfg) {
      return !!(cfg && cfg.intrusiveCssEnabled);
    }

    // M3 is the most fragile module: needs read-only probes, a session-settle window and a
    // non-streaming, large non-group row set before it is allowed to inject anything.
    function m3Eligible(cfg) {
      if (!cfg || !intrusiveStyleWanted(cfg) || !moduleEnabled(cfg, "m3")) return false;
      if (!supportsContentVisibility()) return false;
      if (Date.now() < intrusiveRuntime.m3SuspendedUntil) return false;
      if (isStreamingNow()) return false;
      var mode = moduleRowOffscreenMode(cfg);
      var rows = nonGroupFlowRows().length;
      if (mode === M3_MODE_AUTO) return rows >= M3_MIN_ROWS;
      return rows >= M3_MIN_ROWS_ON;
    }

    function applyCssOptimization(cfg) {
      if (typeof document === "undefined" || !document.head) return;
      var existing = document.getElementById(STYLE_ELEMENT_ID);
      var rules = [];
      if (cfg.cssOffscreenEnabled && intrusiveStyleWanted(cfg)) {
        // Sidebar session rows only (never chat rows).
        rules.push("[role='treeitem'][class*='sessionRow'] { content-visibility: auto; contain-intrinsic-size: auto 34px; }");
      }
      var m3Flip = false;
      if (intrusiveStyleWanted(cfg)) {
        var m3On = m3Eligible(cfg);
        m3Flip = (!!m3On !== !!intrusiveRuntime.m3Active);
        intrusiveRuntime.m3Active = !!m3On;
        if (moduleEnabled(cfg, "m1")) rules.push(CODE_BLOCK_CSS);
        if (m3On) rules.push(M3_CSS);
        if (moduleEnabled(cfg, "m4")) rules.push(M4_CSS);
      } else {
        intrusiveRuntime.m3Active = false;
      }
      if (cfg.hangModeEnabled && intrusiveStyleWanted(cfg)) {
        // Targeted selectors ONLY — never the universal selector (quadruples style matching).
        rules.push(
          "[class*='spinner'], [class*='Spinner'], [class*='pulse'], [class*='Pulse'], [class*='loading'], [class*='Loading'] { animation: none !important; }",
          "[data-conversation-scroll], [role='main'], main { scroll-behavior: auto !important; }"
        );
      }
      // expGpuLiteEnabled is deprecated: keep the legacy global cap only when M1 is unavailable.
      if (cfg.expGpuLiteEnabled && !(intrusiveStyleWanted(cfg) && moduleEnabled(cfg, "m1"))) {
        rules.push("pre { max-height: 280px !important; overflow: auto !important; contain: content; }");
      }
      if (cfg.panelContainEnabled && intrusiveStyleWanted(cfg)) rules.push(PANEL_CONTAIN_CSS);
      if (cfg.codeFenceHocEnabled !== false && intrusiveStyleWanted(cfg)) rules.push(HOC_CSS);
      rules.push(PROGRESS_CSS);
      var cssText = rules.join("\n");
      if (!existing) {
        existing = document.createElement("style");
        existing.id = STYLE_ELEMENT_ID;
        document.head.appendChild(existing);
      }
      if (existing.textContent !== cssText) existing.textContent = cssText;
      var guardNow = intrusiveRuntime.guard;
      if (guardNow && guardNow.installed) {
        guardNow.skipMotionUntil = Date.now() + GUARD_SETTLE_SKIP_MS;
        guardNow.lastSampleAt = 0;
        try {
          guardNow.lastScrollTop = guardNow.scrollEl ? guardNow.scrollEl.scrollTop : 0;
          guardNow.lastRowCount = nonGroupFlowRows().length;
          guardNow.lastScrollHeight = guardNow.scrollEl ? guardNow.scrollEl.scrollHeight : 0;
        } catch {}
      }
      if (intrusiveStyleWanted(cfg)) {
        installWindowGuard();
        if (m3Flip) guardResetBaseline();
        armIntrusiveProbe();
        recordAcceptanceSample("inject");
      } else {
        teardownWindowGuard();
        cleanupIntrusiveProbe();
      }
    }

    // ── G0 snapshot / subscribe / reset ─────────────────────────────────────
    function intrusiveSnapshot() {
      var mods = [];
      var anyTrip = false;
      var reasons = [];
      for (var id in intrusiveModules) {
        if (!Object.prototype.hasOwnProperty.call(intrusiveModules, id)) continue;
        var m = intrusiveModules[id];
        var tripped = !!(m.tripped || m.frozen);
        if (tripped) {
          anyTrip = true;
          reasons.push(m.label + "（" + (m.reason || "已熔断") + "）");
        }
        mods.push({ id: m.id, label: m.label, tripped: !!m.tripped, frozen: !!m.frozen, trips: m.trips, reason: m.reason || "", enabled: moduleEnabled(runtimeConfig || {}, m.id) });
      }
      return {
        autoDisabled: anyTrip,
        reason: reasons.join("；"),
        m3Active: !!intrusiveRuntime.m3Active,
        m3Suspended: Date.now() < intrusiveRuntime.m3SuspendedUntil,
        m3Mode: moduleRowOffscreenMode(runtimeConfig || {}),
        acceptanceCount: acceptanceLog.samples.length,
        warningCount: intrusiveRuntime.guard.warningCount || 0,
        warnings: guardWarningsSnapshot(),
        modules: mods
      };
    }

    function intrusiveSubscribe(fn) {
      if (typeof fn !== "function") return function () {};
      intrusiveRuntime.listeners.push(fn);
      return function () {
        var i = intrusiveRuntime.listeners.indexOf(fn);
        if (i >= 0) intrusiveRuntime.listeners.splice(i, 1);
      };
    }

    function intrusivePublish() {
      var snap = intrusiveSnapshot();
      var json = "";
      try { json = JSON.stringify(snap); } catch {}
      if (json && json === intrusiveRuntime.lastSnapJson) return;
      intrusiveRuntime.lastSnapJson = json;
      for (var i = 0; i < intrusiveRuntime.listeners.length; i++) {
        try { intrusiveRuntime.listeners[i](snap); } catch {}
      }
    }

    // ── v1.2.0 M3 acceptance mode: read-only sampling + one-click JSON export ──
    function acceptanceActive() {
      return !!(runtimeConfig && runtimeConfig.acceptanceModeEnabled);
    }

    function totalGuardTrips() {
      var sum = 0;
      for (var id in intrusiveModules) {
        if (Object.prototype.hasOwnProperty.call(intrusiveModules, id)) {
          sum += Number(intrusiveModules[id].trips) || 0;
        }
      }
      return sum;
    }

    function recordAcceptanceSample(stage) {
      if (!acceptanceActive()) return;
      try {
        var scroller = document.querySelector("[data-conversation-scroll]");
        var rows = nonGroupFlowRows();
        var first = rows.length ? rows[0].getBoundingClientRect() : null;
        var last = rows.length ? rows[rows.length - 1].getBoundingClientRect() : null;
        var sample = {
          at: new Date().toISOString(),
          stage: String(stage || ""),
          m3Mode: moduleRowOffscreenMode(runtimeConfig),
          m3Active: !!intrusiveRuntime.m3Active,
          rows: rows.length,
          scrollTop: scroller ? Math.round(scroller.scrollTop) : null,
          scrollHeight: scroller ? Math.round(scroller.scrollHeight) : null,
          firstRowTop: first ? Math.round(first.top) : null,
          lastRowBottom: last ? Math.round(last.bottom) : null,
          streaming: isStreamingNow(),
          viewport: { width: window.innerWidth, height: window.innerHeight },
          guardTrips: totalGuardTrips()
        };
        acceptanceLog.samples.push(sample);
        if (acceptanceLog.samples.length > ACCEPTANCE_MAX_SAMPLES) {
          acceptanceLog.samples.splice(0, acceptanceLog.samples.length - ACCEPTANCE_MAX_SAMPLES);
        }
        if (!acceptanceLog.startedAt) acceptanceLog.startedAt = Date.now();
      } catch {}
    }

    function exportAcceptanceReport() {
      try {
        var report = {
          plugin: PLUGIN_NAME,
          version: VERSION,
          kind: "m3-acceptance",
          generatedAt: new Date().toISOString(),
          support: { contentVisibility: supportsContentVisibility() },
          config: {
            rowOffscreenMode: moduleRowOffscreenMode(runtimeConfig),
            acceptanceModeEnabled: !!runtimeConfig.acceptanceModeEnabled,
            intrusiveCssEnabled: !!runtimeConfig.intrusiveCssEnabled,
            codeFenceHocEnabled: runtimeConfig.codeFenceHocEnabled !== false,
            containIsolationEnabled: !!runtimeConfig.containIsolationEnabled
          },
          guard: intrusiveSnapshot(),
          samples: acceptanceLog.samples.slice()
        };
        var text = JSON.stringify(report, null, 2);
        var blob = new Blob([text], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "dsh-qingzhou-m3-acceptance-" + Date.now() + ".json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch {} }, 30000);
        return true;
      } catch {
        return false;
      }
    }

    function resetIntrusiveRuntime() {
      for (var id in intrusiveModules) {
        if (!Object.prototype.hasOwnProperty.call(intrusiveModules, id)) continue;
        var m = intrusiveModules[id];
        m.tripped = false;
        m.frozen = false;
        m.trips = 0;
        m.reason = "";
      }
      intrusiveRuntime.autoDisabled = false;
      intrusiveRuntime.reason = "";
      intrusiveRuntime.m3Active = false;
      intrusiveRuntime.m3SuspendedUntil = 0;
      if (intrusiveRuntime.m3SettleTimer) {
        try { clearTimeout(intrusiveRuntime.m3SettleTimer); } catch {}
        intrusiveRuntime.m3SettleTimer = null;
      }
      intrusiveRuntime.baselineRows = 0;
      intrusiveRuntime.armedAt = 0;
      intrusiveRuntime.lastFirstFlowKey = "";
      var resetGuard = intrusiveRuntime.guard;
      resetGuard.warnings.length = 0;
      resetGuard.warningCount = 0;
      resetGuard.lastM3JumpAt = 0;
      resetGuard.skipMotionUntil = 0;
      resetGuard.lastRowCount = 0;
      resetGuard.lastScrollHeight = 0;
      resetGuard.lastSampleAt = 0;
      resetGuard.lastScrollTop = 0;
      intrusiveRuntime.lastSnapJson = "";
      cleanupIntrusiveProbe();
      try { teardownWindowGuard(); } catch {}
      intrusivePublish();
    }

    function cleanupIntrusiveProbe() {
      if (intrusiveRuntime.probeTimer) {
        try { clearTimeout(intrusiveRuntime.probeTimer); } catch {}
        intrusiveRuntime.probeTimer = null;
      }
    }

    function activeIntrusiveIds(cfg) {
      var out = [];
      if (!cfg) return out;
      if (moduleEnabled(cfg, "m1")) out.push("m1");
      if (moduleEnabled(cfg, "m3")) out.push("m3");
      if (moduleEnabled(cfg, "m4")) out.push("m4");
      return out;
    }

    // Attribution for layout-shift / scroll-jump / anchor-drift: the most aggressive active
    // module is the suspect (M3 > M4); M1 is a static cap and is never blamed for motion.
    function attributeIntrusiveIds(cfg) {
      if (moduleEnabled(cfg, "m3")) return ["m3"];
      if (moduleEnabled(cfg, "m4")) return ["m4"];
      return [];
    }

    // Trip one or more modules: independent disable, session-local freeze after 2 trips.
    function tripIntrusive(reason, targetIds) {
      var cfg = runtimeConfig || {};
      var ids = Array.isArray(targetIds) && targetIds.length ? targetIds : activeIntrusiveIds(cfg);
      if (!ids.length) return;
      var frozenAny = false;
      for (var i = 0; i < ids.length; i++) {
        var m = intrusiveModules[ids[i]];
        if (!m || m.frozen) continue;
        m.trips += 1;
        m.tripped = true;
        m.reason = String(reason || "检测到渲染异常");
        if (m.trips >= GUARD_MAX_TRIPS) { m.frozen = true; frozenAny = true; }
      }
      intrusiveRuntime.autoDisabled = true;
      intrusiveRuntime.reason = String(reason || "检测到渲染异常");
      try { applyCssOptimization(runtimeConfig); } catch {}
      try { console.warn("[dsh-qingzhou] 侵入式模块熔断（" + ids.join(",") + "）：" + intrusiveRuntime.reason); } catch {}
      intrusivePublish();
      if (frozenAny) {
        try { console.warn("[dsh-qingzhou] 同一模块本会话已连续熔断 2 次，保持关闭；可在高级设置手动重新启用。"); } catch {}
      }
    }

    function guardWarningsSnapshot() {
      return (intrusiveRuntime.guard.warnings || []).slice(-3).map(function (w) { return { kind: w.kind, detail: w.detail, at: w.at }; });
    }

    function recordGuardWarning(kind, detail) {
      var g = intrusiveRuntime.guard;
      g.warnings.push({ kind: String(kind || ""), detail: String(detail || ""), at: Date.now() });
      if (g.warnings.length > GUARD_WARN_MAX) g.warnings.splice(0, g.warnings.length - GUARD_WARN_MAX);
      g.warningCount += 1;
      try { console.info("[dsh-qingzhou] G0 提示（未熔断）：" + detail); } catch {}
      intrusiveRuntime.lastSnapJson = "";
      try { intrusivePublish(); } catch {}
    }

    function reportGuardOffense(kind, detail) {
      var cfg = runtimeConfig || {};
      if (!intrusiveStyleWanted(cfg) || cfg.domGuardEnabled === false) return;
      if (kind === "scroll-jump") {
        var g = intrusiveRuntime.guard;
        // For high-risk M3, two unexplained jumps within 10s trip M3; low-risk M4 logs a hint only.
        if (intrusiveRuntime.m3Active && moduleEnabled(cfg, "m3")) {
          var now = Date.now();
          if (g.lastM3JumpAt > 0 && now - g.lastM3JumpAt <= GUARD_M3_JUMP_WINDOW_MS) {
            g.lastM3JumpAt = 0;
            tripIntrusive(String(detail) + "（10 秒内连续 2 次，已停用行级离屏）", ["m3"]);
            return;
          }
          g.lastM3JumpAt = now;
          recordGuardWarning("scroll-jump", String(detail) + "；已记录（若 10 秒内再次发生将停用行级离屏）");
          return;
        }
        recordGuardWarning("scroll-jump", String(detail) + "；仅记录，低风险模块不因单次跳变熔断");
        return;
      }
      var ids = (kind === "anchor-drift" || kind === "layout-shift")
        ? attributeIntrusiveIds(cfg)
        : activeIntrusiveIds(cfg);
      if (!ids.length) return;
      tripIntrusive(detail, ids);
    }

    // ── G0 guard: read-only sampling, no polling ────────────────────────────
    function markGuardUserInput() {
      intrusiveRuntime.guard.lastUserInputAt = Date.now();
      intrusiveRuntime.guard.userActiveUntil = Date.now() + 600;
    }

    function firstFlowRowKey() {
      try {
        var el = document.querySelector(FLOW_SLOT_SELECTOR + " > [data-chat-flow-key]")
          || document.querySelector(FLOW_COLUMN_SELECTOR + " > [data-chat-flow-key]");
        if (el) return el.getAttribute("data-chat-flow-key") || "";
      } catch {}
      return "";
    }

    function guardAttachScroller() {
      var g = intrusiveRuntime.guard;
      var scroller = null;
      try { scroller = document.querySelector("[data-conversation-scroll]"); } catch {}
      if (!scroller) { scheduleScrollerMountWatch(); return; }
      if (g.scrollEl === scroller && g.onScroll) return;
      guardDetachScroller();
      g.scrollEl = scroller;
      g.lastScrollTop = scroller.scrollTop;
      g.onScroll = function () {
        if (g.scrollStopTimer) {
          try { clearTimeout(g.scrollStopTimer); } catch {}
        }
        g.scrollStopTimer = setTimeout(function () {
          g.scrollStopTimer = null;
          scheduleGuardSample("scrollend");
        }, 200);
      };
      g.onScrollEnd = function () { scheduleGuardSample("scrollend"); };
      try { scroller.addEventListener("scroll", g.onScroll, { passive: true }); } catch { try { scroller.addEventListener("scroll", g.onScroll); } catch {} }
      try { scroller.addEventListener("scrollend", g.onScrollEnd, { passive: true }); } catch {}
    }

    function guardDetachScroller() {
      var g = intrusiveRuntime.guard;
      if (g.scrollStopTimer) {
        try { clearTimeout(g.scrollStopTimer); } catch {}
        g.scrollStopTimer = null;
      }
      if (g.scrollEl) {
        if (g.onScroll) { try { g.scrollEl.removeEventListener("scroll", g.onScroll); } catch {} }
        if (g.onScrollEnd) { try { g.scrollEl.removeEventListener("scrollend", g.onScrollEnd); } catch {} }
      }
      g.scrollEl = null;
      g.onScroll = null;
      g.onScrollEnd = null;
    }

    // Re-run the read-only CSS probe after config changes / late chat mount / resume.
    function refreshIntrusiveInjection() {
      var cfg = runtimeConfig || {};
      if (!intrusiveStyleWanted(cfg)) return;
      try { applyCssOptimization(cfg); } catch {}
    }

    // The chat view can mount after the initial apply (fresh session, lazy first render).
    // Watch briefly for the scroll container, then attach G0 and re-run the CSS probe.
    function scheduleScrollerMountWatch() {
      var g = intrusiveRuntime.guard;
      if (g.scrollEl || g.mountObs || typeof MutationObserver !== "function") return;
      var root = typeof document !== "undefined" ? document.documentElement || document.body : null;
      if (!root) return;
      g.mountObs = new MutationObserver(function () {
        var cfg = runtimeConfig || {};
        if (!intrusiveStyleWanted(cfg)) return;
        if (!document.querySelector("[data-conversation-scroll]")) return;
        try { guardDetachMountWatch(); } catch {}
        try { guardAttachScroller(); } catch {}
        try { refreshIntrusiveInjection(); } catch {}
        try { scheduleGuardSample("mount"); } catch {}
      });
      try { g.mountObs.observe(root, { childList: true, subtree: true }); } catch {}
      g.mountTimer = setTimeout(function () {
        g.mountTimer = null;
        try { guardDetachMountWatch(); } catch {}
      }, 300000);
    }

    function guardDetachMountWatch() {
      var g = intrusiveRuntime.guard;
      if (g.mountObs) {
        try { g.mountObs.disconnect(); } catch {}
        g.mountObs = null;
      }
      if (g.mountTimer) {
        try { clearTimeout(g.mountTimer); } catch {}
        g.mountTimer = null;
      }
    }

    function installWindowGuard() {
      var g = intrusiveRuntime.guard;
      guardAttachScroller();
      if (g.installed) return;
      if (typeof window === "undefined" || typeof document === "undefined") return;
      g.installed = true;
      g.userActiveUntil = 0;
      g.wheelHandler = markGuardUserInput;
      g.pointerHandler = markGuardUserInput;
      g.keyHandler = markGuardUserInput;
      try { window.addEventListener("wheel", g.wheelHandler, { passive: true }); } catch { try { window.addEventListener("wheel", g.wheelHandler); } catch {} }
      try { window.addEventListener("pointerdown", g.pointerHandler, { passive: true }); } catch { try { window.addEventListener("pointerdown", g.pointerHandler); } catch {} }
      try { window.addEventListener("keydown", g.keyHandler, { passive: true }); } catch { try { window.addEventListener("keydown", g.keyHandler); } catch {} }
      installLayoutShiftObserver();
      guardResetBaseline();
    }

    function teardownWindowGuard() {
      var g = intrusiveRuntime.guard;
      guardDetachScroller();
      guardDetachMountWatch();
      if (typeof window !== "undefined") {
        if (g.wheelHandler) { try { window.removeEventListener("wheel", g.wheelHandler); } catch {} }
        if (g.pointerHandler) { try { window.removeEventListener("pointerdown", g.pointerHandler); } catch {} }
        if (g.keyHandler) { try { window.removeEventListener("keydown", g.keyHandler); } catch {} }
      }
      g.wheelHandler = null;
      g.pointerHandler = null;
      g.keyHandler = null;
      g.installed = false;
      if (g.frame && typeof cancelAnimationFrame === "function") {
        try { cancelAnimationFrame(g.frame); } catch {}
      }
      g.frame = 0;
      if (g.shiftObs) {
        try { g.shiftObs.disconnect(); } catch {}
        g.shiftObs = null;
      }
      g.lastSampleAt = 0;
      g.lastAnchorKey = "";
      g.lastAnchorTop = 0;
      g.prevRows = 0;
      g.lastFirstFlowKey = "";
      g.skipMotionUntil = 0;
      g.lastRowCount = 0;
      g.lastScrollHeight = 0;
      g.lastScrollTop = 0;
      if (intrusiveRuntime.m3SettleTimer) {
        try { clearTimeout(intrusiveRuntime.m3SettleTimer); } catch {}
        intrusiveRuntime.m3SettleTimer = null;
      }
    }

    function guardResetBaseline() {
      var g = intrusiveRuntime.guard;
      var sc = g.scrollEl;
      g.lastScrollTop = sc ? sc.scrollTop : 0;
      g.lastSampleAt = 0;
      g.lastAnchorKey = "";
      g.lastAnchorTop = 0;
      g.prevRows = nonGroupFlowRows().length;
      // layout-shift entry.startTime is on the performance.now() time origin, not epoch ms.
      g.shiftArmedAt = nowPerfMs() + 1200;
      g.shiftWindowStart = 0;
      g.shiftSum = 0;
      g.lastM3JumpAt = 0;
      g.lastFirstFlowKey = firstFlowRowKey();
      g.skipMotionUntil = Date.now() + GUARD_SETTLE_SKIP_MS;
      g.lastRowCount = g.prevRows;
      try { g.lastScrollHeight = sc ? sc.scrollHeight : 0; } catch {}
    }

    function installLayoutShiftObserver() {
      var g = intrusiveRuntime.guard;
      if (g.shiftObs || typeof PerformanceObserver !== "function") return;
      try {
        var supported = PerformanceObserver.supportedEntryTypes;
        if (Array.isArray(supported) && supported.indexOf("layout-shift") < 0) return;
      } catch {}
      try {
        g.shiftObs = new PerformanceObserver(function (list) {
          var cfg = runtimeConfig || {};
          if (!intrusiveStyleWanted(cfg) || cfg.domGuardEnabled === false) return;
          var entries = list.getEntries();
          for (var i = 0; i < entries.length; i++) {
            var e = entries[i];
            if (e.hadRecentInput) continue;
            if (e.startTime < g.shiftArmedAt) continue;
            var flow = chatFlowContainer();
            if (!flow) continue;
            var inFlow = false;
            var sources = e.sources || [];
            for (var s = 0; s < sources.length; s++) {
              var node = sources[s] && sources[s].node;
              if (node && (node === flow || (flow.contains && flow.contains(node)))) { inFlow = true; break; }
            }
            if (!inFlow) continue;
            if (e.value >= GUARD_SHIFT_SINGLE) {
              reportGuardOffense("layout-shift", "检测到聊天区 layout-shift " + e.value.toFixed(3) + "，已熔断侵入式模块");
              return;
            }
            var now = Date.now();
            if (now - g.shiftWindowStart > GUARD_WINDOW_MS) {
              g.shiftWindowStart = now;
              g.shiftSum = 0;
            }
            g.shiftSum += e.value;
            if (g.shiftSum > GUARD_SHIFT_WINDOW) {
              reportGuardOffense("layout-shift", "1 秒内聊天区 layout-shift 累计 " + g.shiftSum.toFixed(3) + "，已熔断侵入式模块");
              return;
            }
          }
        });
        g.shiftObs.observe({ type: "layout-shift", buffered: false });
      } catch {
        g.shiftObs = null;
      }
    }

    function onGuardSessionSwitch() {
      // The host rebuilds the flow list on session switch; suspend M3 for the settle window so
      // the host can restore its scroll position with real (uncontained) measurements.
      intrusiveRuntime.m3SuspendedUntil = Date.now() + M3_SETTLE_MS;
      var settleGuard = intrusiveRuntime.guard;
      settleGuard.skipMotionUntil = Date.now() + M3_SETTLE_MS + 500;
      settleGuard.lastM3JumpAt = 0;
      settleGuard.shiftArmedAt = nowPerfMs() + 1200;
      settleGuard.lastSampleAt = 0;
      try {
        settleGuard.lastScrollTop = settleGuard.scrollEl ? settleGuard.scrollEl.scrollTop : 0;
        settleGuard.lastRowCount = nonGroupFlowRows().length;
        settleGuard.lastScrollHeight = settleGuard.scrollEl ? settleGuard.scrollEl.scrollHeight : 0;
      } catch {}
      if (intrusiveRuntime.m3SettleTimer) {
        try { clearTimeout(intrusiveRuntime.m3SettleTimer); } catch {}
      }
      intrusiveRuntime.m3SettleTimer = setTimeout(function () {
        intrusiveRuntime.m3SettleTimer = null;
        try { applyCssOptimization(runtimeConfig); } catch {}
      }, M3_SETTLE_MS + 200);
      if (intrusiveRuntime.m3Active) {
        try { applyCssOptimization(runtimeConfig); } catch {}
      }
    }

    function currentAnchorCandidate(scroller) {
      var rows = nonGroupFlowRows();
      var sr = scroller.getBoundingClientRect();
      for (var i = 0; i < rows.length && i < 200; i++) {
        var el = rows[i];
        try {
          var r = el.getBoundingClientRect();
          if (r.bottom > sr.top + 1 && r.top < sr.bottom - 1 && r.height > 0) {
            return {
              el: el,
              key: el.getAttribute("data-chat-turn") || el.getAttribute("data-chat-flow-key") || String(i),
              top: r.top - sr.top
            };
          }
        } catch {}
      }
      return null;
    }

    // v1.4.0: zero-size probe must scan ALL visible non-group rows, not reuse
    // currentAnchorCandidate() (which only returns rows with height > 0 and therefore
    // could never report a 0×0 row). A display:none row has no client rects and is
    // skipped; a mounted-but-collapsed visible row has rects and triggers the breaker.
    function findZeroSizeVisibleRow() {
      var rows = nonGroupFlowRows();
      var winH = typeof window !== "undefined" ? window.innerHeight : 0;
      for (var i = 0; i < rows.length && i < 2000; i++) {
        var el = rows[i];
        try {
          var r = el.getBoundingClientRect();
          if (r.width !== 0 || r.height !== 0) continue;
          if (!(r.bottom > 0 && r.top < winH)) continue;
          var rectCount = el.getClientRects ? el.getClientRects().length : 0;
          if (rectCount > 0) return el;
        } catch {}
      }
      return null;
    }

    function scheduleGuardSample(stage) {
      var g = intrusiveRuntime.guard;
      if (g.frame) return;
      if (typeof requestAnimationFrame !== "function") {
        try { runGuardSample(stage); } catch {}
        return;
      }
      g.frame = requestAnimationFrame(function () {
        g.frame = 0;
        try { runGuardSample(stage); } catch {}
      });
    }

    function syncM3Injection(cfg) {
      var want = m3Eligible(cfg);
      if (want !== !!intrusiveRuntime.m3Active) {
        try { applyCssOptimization(cfg); } catch {}
      }
    }

    function runGuardSample(stage) {
      var cfg = runtimeConfig || {};
      if (typeof document === "undefined" || !intrusiveStyleWanted(cfg) || cfg.domGuardEnabled === false) return;
      if (document.hidden) return;
      var g = intrusiveRuntime.guard;
      guardAttachScroller();

      var flow = chatFlowContainer();
      if (!flow) return;
      var rows = nonGroupFlowRows();

      // Session switch: the flow list was rebuilt. Do not count it as a row cliff; settle M3.
      var firstKey = firstFlowRowKey();
      if (g.lastFirstFlowKey && firstKey && firstKey !== g.lastFirstFlowKey) {
        g.lastFirstFlowKey = firstKey;
        onGuardSessionSwitch();
        g.prevRows = rows.length;
        if (g.scrollEl) g.lastScrollTop = g.scrollEl.scrollTop;
        return;
      }
      if (firstKey) g.lastFirstFlowKey = firstKey;

      // Structural probe: visible anchor row with zero size (layout breakage).
      var scroller = g.scrollEl;
      if (scroller) {
        var zeroRow = findZeroSizeVisibleRow();
        if (zeroRow) {
          reportGuardOffense("zero-size", "检测到可见消息行尺寸为 0（布局异常），已熔断侵入式模块");
          return;
        }
      }

      // Structural probe: row cliff (never triggered by session switch, handled above).
      if (g.prevRows >= 20 && rows.length < g.prevRows * 0.5) {
        reportGuardOffense("row-cliff", "检测到聊天行数断崖（" + g.prevRows + "→" + rows.length + "），已熔断侵入式模块");
        g.prevRows = rows.length;
        return;
      }
      g.prevRows = rows.length;

      // Short post-injection window: all rows vanishing while the scroller still exists.
      if (intrusiveRuntime.baselineRows >= 4 && Date.now() - intrusiveRuntime.armedAt <= INTRUSIVE_PROBE_WINDOW_MS) {
        var allRows = 0;
        try { allRows = document.querySelectorAll("[data-chat-flow-key]").length; } catch {}
        var mounted = false;
        try { mounted = !!document.querySelector("[data-conversation-scroll]"); } catch {}
        if (allRows === 0 && mounted) {
          reportGuardOffense("structural", "检测到聊天消息行全部消失（关键节点丢失），已熔断侵入式模块");
          return;
        }
      }

      // Steady-state motion probes. Programmatic scrolls are explicitly excluded: user input,
      // session-switch settle, paging/history mounts (row or scrollHeight change), streaming,
      // settings panel toggles and host scroll preservation (overflow-anchor: none).
      var now = Date.now();
      var rowsChangedNow = false;
      var heightChangedNow = false;
      var preserving = false;
      try {
        if (scroller) {
          rowsChangedNow = rows.length !== g.lastRowCount;
          heightChangedNow = Math.abs(scroller.scrollHeight - g.lastScrollHeight) > 8;
          preserving = !!(scroller.style && scroller.style.overflowAnchor === "none");
          if (!preserving && typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
            preserving = window.getComputedStyle(scroller).overflowAnchor === "none";
          }
        }
      } catch {}
      var streamNow = false;
      try { streamNow = isStreamingNow(); } catch {}
      var steady = !!scroller && now > g.userActiveUntil && !streamNow &&
        now >= g.skipMotionUntil && !panelOpen && !preserving;
      if (steady) {
        var anchor = currentAnchorCandidate(scroller);
        var scrollTop = scroller.scrollTop;
        var jumpEvidence = rowsChangedNow || heightChangedNow;
        if (!jumpEvidence && g.lastSampleAt > 0 && now - g.lastSampleAt <= 5000) {
          var delta = Math.abs(scrollTop - g.lastScrollTop);
          if (delta > GUARD_JUMP_PX) {
            reportGuardOffense("scroll-jump", "检测到程序化滚动跳变 " + Math.round(delta) + "px（无用户输入）");
            jumpEvidence = true;
          }
        }
        if (!jumpEvidence && anchor && g.lastAnchorKey && anchor.key === g.lastAnchorKey) {
          var drift = Math.abs(anchor.top - g.lastAnchorTop);
          if (drift > GUARD_ANCHOR_DRIFT_PX) {
            reportGuardOffense("anchor-drift", "检测到滚动锚点漂移 " + Math.round(drift) + "px，已熔断侵入式模块");
          }
        }
        if (anchor) {
          g.lastAnchorKey = anchor.key;
          g.lastAnchorTop = anchor.top;
        }
        g.lastScrollTop = scrollTop;
      } else if (scroller) {
        g.lastScrollTop = scroller.scrollTop;
      }
      try {
        g.lastRowCount = rows.length;
        g.lastScrollHeight = scroller ? scroller.scrollHeight : 0;
      } catch {}
      g.lastSampleAt = now;

      // M3 preconditions may change without a config change (row count, streaming, settle end).
      syncM3Injection(cfg);
      recordAcceptanceSample("guard");
      intrusivePublish();
    }

    function armIntrusiveProbe() {
      cleanupIntrusiveProbe();
      if (typeof document === "undefined") return;
      var rows = 0;
      try { rows = document.querySelectorAll("[data-chat-flow-key]").length; } catch {}
      intrusiveRuntime.baselineRows = Math.max(intrusiveRuntime.baselineRows, rows);
      intrusiveRuntime.armedAt = Date.now();
      intrusiveRuntime.probeTimer = setTimeout(function () {
        intrusiveRuntime.probeTimer = null;
        evaluateIntrusiveGuard("probe");
      }, INTRUSIVE_PROBE_MS);
    }

    // Read-only self-check; never writes the chat DOM.
    function evaluateIntrusiveGuard(stage) {
      var cfg = runtimeConfig || {};
      if (typeof document === "undefined") return;
      if (!intrusiveStyleWanted(cfg) || cfg.domGuardEnabled === false) return;
      if (!activeIntrusiveIds(cfg).length) return;
      runGuardSample(stage);
      intrusivePublish();
    }

    // ── 2.6) v1.3.0 video-pause micro-guard (default ON) ────────────────────
    // Removed in v1.3.0: scroll/row observers, code-block DOM wrapping (broke React
    // reconciliation), idle animation pause, streaming attribute degradation, session
    // quiet window, M5 history clamp and M6 image attribute writes. Videos hidden in a
    // background tab are paused; nothing else in the chat DOM is written by this module.
    var videoGuard = { running: false, handler: null };

    function freezeVideos() {
      if (typeof document === "undefined") return;
      if (!runtimeConfig || !runtimeConfig.videoPauseEnabled) return;
      try {
        var vids = document.querySelectorAll("video");
        for (var i = 0; i < vids.length; i++) {
          try { if (!vids[i].paused) vids[i].pause(); } catch {}
        }
      } catch {}
    }

    function onVisibilityVideoFreeze() {
      if (typeof document !== "undefined" && document.hidden) freezeVideos();
    }

    function startVideoPause() {
      if (videoGuard.running || typeof document === "undefined") return;
      videoGuard.running = true;
      videoGuard.handler = onVisibilityVideoFreeze;
      try { document.addEventListener("visibilitychange", videoGuard.handler); } catch {}
      if (document.hidden) freezeVideos();
    }

    function stopVideoPause() {
      videoGuard.running = false;
      if (videoGuard.handler && typeof document !== "undefined") {
        try { document.removeEventListener("visibilitychange", videoGuard.handler); } catch {}
      }
      videoGuard.handler = null;
    }

    function syncVideoPause() {
      if (runtimeConfig && runtimeConfig.videoPauseEnabled) startVideoPause();
      else stopVideoPause();
    }

    function syncGeneralPerf() {
      syncVideoPause();
    }

    function teardownGeneralPerf() {
      stopVideoPause();
      try { stopLongTaskSampling(); } catch {}
    }

    function topHeavyDom(limit) {
      if (typeof document === "undefined") return [];
      var max = Math.max(1, Math.min(30, Number(limit) || 10));
      var all = document.querySelectorAll("div, section, main, aside, ul, ol, article");
      var list = [];
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        var cnt = el.getElementsByTagName("*").length;
        if (cnt >= 50) {
          list.push({
            tag: el.tagName.toLowerCase(),
            id: el.id || "",
            cls: String(el.className || "").slice(0, 60),
            descendants: cnt
          });
        }
      }
      list.sort(function (a, b) { return b.descendants - a.descendants; });
      return list.slice(0, max);
    }

    // ── 2.4b) Read-only DOM composition diagnostics (v1.0.0) ─────────────────
    // Pure reads only (querySelectorAll counts). The official 0.3 chat list is NOT
    // virtualized, so all rendered messages live in the DOM; this panel reports the
    // real composition instead of trying to hide nodes. It never mutates the chat tree.
    var diagSampler = {
      obs: null, timer: null, count: 0, totalMs: 0, maxMs: 0, startedAt: 0,
      mode: "none", scriptMs: 0, renderMs: 0, styleLayoutMs: 0,
      forcedStyleLayoutMs: 0, hasPhaseData: false
    };

    // v1.4.0: split a Long Animation Frame into its documented phases:
    //   script        = [startTime, renderStart)   (or the whole frame when renderStart is 0)
    //   render        = [renderStart, styleAndLayoutStart) (or to frame end when no style/layout)
    //   style/layout  = [styleAndLayoutStart, startTime + duration)
    // LongTask entries (fallback mode) carry no phase timestamps, so we only report the total.
    function longFrameSegments(entry, mode) {
      var start = Number(entry && entry.startTime) || 0;
      var dur = Number(entry && entry.duration) || 0;
      var end = start + dur;
      var renderStart = Number(entry && entry.renderStart) || 0;
      var styleStart = Number(entry && entry.styleAndLayoutStart) || 0;
      var forced = mode === "loaf" ? (Number(entry && entry.forcedStyleAndLayoutDuration) || 0) : 0;
      var scriptMs = 0, renderMs = 0, styleLayoutMs = 0, hasPhase = false;
      if (mode === "loaf") {
        if (renderStart > 0) {
          hasPhase = true;
          scriptMs = Math.max(0, renderStart - start);
          var renderEnd = styleStart > 0 ? styleStart : end;
          renderMs = Math.max(0, renderEnd - renderStart);
          styleLayoutMs = styleStart > 0 ? Math.max(0, end - styleStart) : 0;
        } else {
          scriptMs = dur;
        }
      }
      return {
        durationMs: dur,
        scriptMs: scriptMs,
        renderMs: renderMs,
        styleLayoutMs: styleLayoutMs,
        forcedMs: forced,
        hasPhase: hasPhase
      };
    }

    function collectNodeComposition() {
      if (typeof document === "undefined") {
        return { totalNodes: 0, flowRows: 0, topRows: 0, nestedRows: 0, stepGroups: 0, nonGroupRows: 0, pagingAnchors: 0, cvSupported: false, rowsTotalNodes: 0, avgPerRow: 0, preCount: 0, foldedFences: 0, foldedFenceLines: 0, top10Nodes: 0, top10SharePct: 0, chatSharePct: 0, longestRows: [] };
      }
      var totalNodes = document.querySelectorAll("*").length;
      var rowList = Array.prototype.slice.call(document.querySelectorAll("[data-chat-flow-key]"));
      var rowCount = rowList.length;
      // v1.4.0: tool-group rows are nested `[data-chat-flow-key]` nodes INSIDE a top-level
      // message row. Counting every row's subtree double-counted those nested nodes (and
      // then divided by totalNodes, yielding >100%). Count only top-level rows once.
      var topRows = [];
      for (var t = 0; t < rowCount; t++) {
        var rowEl = rowList[t];
        var nested = false;
        try {
          var parentEl = rowEl.parentElement;
          nested = !!(parentEl && parentEl.closest && parentEl.closest("[data-chat-flow-key]"));
        } catch {}
        if (!nested) topRows.push(rowEl);
      }
      // v1.1.0: read-only presence probe for the narrow step-group selector.
      // The official chat renders tool-step groups with [data-step-process]; we never
      // enable content-visibility on them unless this probe proves they exist AND CSS
      // supports content-visibility.
      var stepGroups = 0;
      try { stepGroups = document.querySelectorAll("[data-step-process]").length; } catch {}
      var cvSupported = false;
      try {
        cvSupported = !!(typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("content-visibility", "auto"));
      } catch {}
      var counts = [];
      var sum = 0;
      for (var i = 0; i < topRows.length; i++) {
        var c = topRows[i].querySelectorAll("*").length;
        counts.push(c);
        sum += c;
      }
      var sorted = counts.slice().sort(function (a, b) { return b - a; });
      var top = sorted.slice(0, 10);
      var topSum = 0;
      for (var j = 0; j < top.length; j++) topSum += top[j];
      var preCount = 0;
      try { preCount = document.querySelectorAll("[data-chat-flow-key] pre").length; } catch {}
      var folded = fenceFoldSnapshot();
      var sharePct = totalNodes > 0 ? Math.round((sum / totalNodes) * 1000) / 10 : 0;
      if (sharePct > 100) sharePct = 100;
      return {
        totalNodes: totalNodes,
        flowRows: rowCount,
        topRows: topRows.length,
        nestedRows: Math.max(0, rowCount - topRows.length),
        stepGroups: stepGroups,
        nonGroupRows: nonGroupFlowRows().length,
        pagingAnchors: (function () { try { return document.querySelectorAll("[data-chat-paging-anchor]").length; } catch { return 0; } })(),
        cvSupported: cvSupported,
        rowsTotalNodes: sum,
        avgPerRow: topRows.length ? Math.round((sum / topRows.length) * 10) / 10 : 0,
        preCount: preCount,
        foldedFences: folded.count,
        foldedFenceLines: folded.lines,
        top10Nodes: topSum,
        top10SharePct: sum > 0 ? Math.round((topSum / sum) * 1000) / 10 : 0,
        chatSharePct: sharePct,
        longestRows: top
      };
    }

    function stopLongTaskSampling() {
      if (diagSampler.obs) { try { diagSampler.obs.disconnect(); } catch {} diagSampler.obs = null; }
      if (diagSampler.timer) { clearTimeout(diagSampler.timer); diagSampler.timer = null; }
    }

    function startLongTaskSampling(durationMs, onUpdate) {
      var ms = Math.max(500, Math.min(30000, Number(durationMs) || NODE_DIAG_SAMPLE_MS));
      stopLongTaskSampling();
      diagSampler.count = 0;
      diagSampler.totalMs = 0;
      diagSampler.maxMs = 0;
      diagSampler.mode = "none";
      diagSampler.scriptMs = 0;
      diagSampler.renderMs = 0;
      diagSampler.styleLayoutMs = 0;
      diagSampler.forcedStyleLayoutMs = 0;
      diagSampler.hasPhaseData = false;
      diagSampler.startedAt = Date.now();
      var emit = function (running, supported) {
        try {
          if (onUpdate) onUpdate({
            running: running,
            supported: supported,
            mode: diagSampler.mode || "none",
            count: diagSampler.count,
            totalMs: Math.round(diagSampler.totalMs),
            maxMs: Math.round(diagSampler.maxMs),
            scriptMs: Math.round(diagSampler.scriptMs),
            renderMs: Math.round(diagSampler.renderMs),
            styleLayoutMs: Math.round(diagSampler.styleLayoutMs),
            forcedStyleLayoutMs: Math.round(diagSampler.forcedStyleLayoutMs),
            hasPhaseData: !!diagSampler.hasPhaseData,
            durationMs: ms
          });
        } catch {}
      };
      if (typeof PerformanceObserver !== "function") { emit(false, false); return false; }
      var mode = "loaf";
      try {
        diagSampler.obs = new PerformanceObserver(function (list) {
          var entries = list.getEntries();
          for (var i = 0; i < entries.length; i++) {
            var seg = longFrameSegments(entries[i], mode);
            diagSampler.count += 1;
            diagSampler.totalMs += seg.durationMs;
            if (seg.durationMs > diagSampler.maxMs) diagSampler.maxMs = seg.durationMs;
            diagSampler.scriptMs += seg.scriptMs;
            diagSampler.renderMs += seg.renderMs;
            diagSampler.styleLayoutMs += seg.styleLayoutMs;
            diagSampler.forcedStyleLayoutMs += seg.forcedMs;
            if (seg.hasPhase) diagSampler.hasPhaseData = true;
          }
          emit(true, true);
        });
        try {
          diagSampler.obs.observe({ type: "long-animation-frame", buffered: false });
        } catch {
          mode = "longtask";
          diagSampler.obs.observe({ entryTypes: ["longtask"] });
        }
      } catch (err) {
        stopLongTaskSampling();
        emit(false, false);
        return false;
      }
      diagSampler.mode = mode;
      emit(true, true);
      diagSampler.timer = setTimeout(function () {
        stopLongTaskSampling();
        emit(false, true);
      }, ms);
      return true;
    }

    // ── 2.5) Module-level 30s LoAF Profiler (survives closing Settings modal!) ─
    function emptyLoafState(running, supported, mode) {
      return {
        running: !!running,
        supported: supported !== false,
        mode: mode || "none",
        startedAt: null,
        finishedAt: null,
        frames: 0,
        totalMs: 0,
        topScripts: [],
        scriptMs: 0,
        renderMs: 0,
        styleLayoutMs: 0,
        forcedStyleLayoutMs: 0,
        hasPhaseData: false
      };
    }

    var loafController = {
      obs: null,
      timer: null,
      listeners: new Set(),
      durationMs: 0,
      resumeMs: 0,
      state: emptyLoafState(false, true, "none")
    };

    function emitLoaf() {
      var snap = Object.assign({}, loafController.state, { topScripts: loafController.state.topScripts.slice() });
      loafController.listeners.forEach(function (fn) {
        try { fn(snap); } catch {}
      });
    }

    function stopGlobalLoaf() {
      if (loafController.obs) {
        try { loafController.obs.disconnect(); } catch {}
        loafController.obs = null;
      }
      if (loafController.timer) {
        clearTimeout(loafController.timer);
        loafController.timer = null;
      }
      if (loafController.state.running) {
        loafController.state.running = false;
        loafController.state.finishedAt = new Date().toISOString();
        emitLoaf();
      }
    }

    function startGlobalLoaf(durationMs) {
      // P0-B: never start sampling while the page is hidden — background
      // throttling makes the numbers meaningless and the observer itself costs CPU.
      if (typeof document !== "undefined" && document.hidden) return false;
      stopGlobalLoaf();
      var ms = Number(durationMs) || 30000;
      loafController.durationMs = ms;
      loafController.resumeMs = 0;
      if (typeof PerformanceObserver !== "function") {
        loafController.state = emptyLoafState(false, false, "none");
        emitLoaf();
        return false;
      }
      var buckets = {};
      var frames = 0;
      var totalMs = 0;
      var scriptMs = 0;
      var renderMs = 0;
      var styleLayoutMs = 0;
      var forcedMs = 0;
      var hasPhaseData = false;
      var mode = "loaf";
      var obs = new PerformanceObserver(function (list) {
        var entries = list.getEntries();
        for (var i = 0; i < entries.length; i++) {
          var e = entries[i];
          frames++;
          var seg = longFrameSegments(e, mode);
          var dur = Math.round(seg.durationMs);
          totalMs += dur;
          scriptMs += seg.scriptMs;
          renderMs += seg.renderMs;
          styleLayoutMs += seg.styleLayoutMs;
          forcedMs += seg.forcedMs;
          if (seg.hasPhase) hasPhaseData = true;
          var scripts = Array.isArray(e.scripts) ? e.scripts : [];
          if (scripts.length === 0) {
            var fallbackKey = mode === "loaf" ? "(无脚本：样式 / 布局 / 浏览器)" : "(LongTask：无脚本归因)";
            buckets[fallbackKey] = (buckets[fallbackKey] || 0) + dur;
          } else {
            for (var j = 0; j < scripts.length; j++) {
              var src = String(scripts[j].sourceURL || scripts[j].invoker || "(anonymous)");
              var shortSrc = src.length > 70 ? "…" + src.slice(-68) : src;
              buckets[shortSrc] = (buckets[shortSrc] || 0) + Math.round(scripts[j].duration || seg.durationMs || 0);
            }
          }
        }
        var top = Object.keys(buckets)
          .map(function (k) { return { name: k, ms: buckets[k] }; })
          .sort(function (a, b) { return b.ms - a.ms; })
          .slice(0, 6);
        loafController.state = Object.assign({}, loafController.state, {
          mode: mode,
          frames: frames,
          totalMs: totalMs,
          scriptMs: Math.round(scriptMs),
          renderMs: Math.round(renderMs),
          styleLayoutMs: Math.round(styleLayoutMs),
          forcedStyleLayoutMs: Math.round(forcedMs),
          hasPhaseData: hasPhaseData,
          topScripts: top
        });
        emitLoaf();
      });
      try {
        obs.observe({ type: "long-animation-frame", buffered: false });
      } catch {
        mode = "longtask";
        try {
          obs.observe({ entryTypes: ["longtask"] });
        } catch {
          loafController.state = emptyLoafState(false, false, "none");
          emitLoaf();
          return false;
        }
      }
      loafController.obs = obs;
      loafController.state = Object.assign(emptyLoafState(true, true, mode), {
        startedAt: new Date().toISOString()
      });
      emitLoaf();
      loafController.timer = setTimeout(function () {
        stopGlobalLoaf();
      }, ms);
      return true;
    }

    // ── 3) Performance Cockpit Settings UI ───────────────────────────────────
    var PRESET_CARDS = [
      {
        key: "light",
        icon: "🍃",
        title: "轻量无感",
        badge: "最轻",
        desc: "只开侧栏离屏与手动归档，消息流保持默认优化。"
      },
      {
        key: "heavy",
        icon: "🚀",
        title: "重度长会话",
        badge: "推荐",
        desc: "侧栏离屏 + 挂机减负，适合长对话。"
      },
      {
        key: "archive",
        icon: "📦",
        title: "海量历史档",
        badge: "清理侧栏",
        desc: "批量归档 14 天以上旧会话，可检索还原。"
      },
      {
        key: "debug",
        icon: "🔬",
        title: "插件排查档",
        badge: "对比增删",
        desc: "装插件前后拍快照，对比内存与存储变化。"
      }
    ];

    // v1.0.1: preset <-> config consistency helpers. A preset card is only
    // "active" when every field owned by the preset matches the live config;
    // clicking a card applies the preset locally first (optimistic) and the
    // host response stays authoritative (rollback on failure).
    function presetDefOf(presets, key) {
      return presets && key && presets[key] ? presets[key] : null;
    }
    function presetMatchesConfig(def, cfg) {
      if (!def || !cfg) return false;
      var keys = Object.keys(def);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k === "preset") continue;
        if (!Object.prototype.hasOwnProperty.call(cfg, k)) return false;
        if (cfg[k] !== def[k]) return false;
      }
      return true;
    }
    function presetValues(def, cfg) {
      var next = Object.assign({}, cfg);
      if (!def) return next;
      var keys = Object.keys(def);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (Object.prototype.hasOwnProperty.call(next, k)) next[k] = def[k];
      }
      return next;
    }
    function normalizePresetState(value, presets) {
      if (!value) return value;
      var key = value.preset;
      var def = presetDefOf(presets, key);
      if (def && presetMatchesConfig(def, value)) return value;
      return key === "custom" ? value : Object.assign({}, value, { preset: "custom" });
    }
    function presetTitleOf(key) {
      var hit = PRESET_CARDS.filter(function (p) { return p.key === key; })[0];
      return hit ? hit.title : key;
    }

    function pad2(n) { return n < 10 ? "0" + n : String(n); }
    function formatLocalTime(isoOrMs) {
      if (!isoOrMs) return "";
      var d = new Date(isoOrMs);
      if (isNaN(d.getTime())) return String(isoOrMs).slice(5, 16).replace("T", " ");
      return pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
    }
    function formatLocalDate(isoOrMs) {
      if (!isoOrMs) return "";
      var d = new Date(isoOrMs);
      if (isNaN(d.getTime())) return "";
      return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
    }

    function computeHealthScore(domNodes, scan) {
      if (!scan) return null;
      var score = 100;
      if (domNodes > 12000) score -= 28;
      else if (domNodes > 6000) score -= 14;
      else if (domNodes > 3000) score -= 5;
      if (scan.sessions.totalCount >= 1500) score -= 30;
      else if (scan.sessions.totalCount >= 500) score -= 15;
      else if (scan.sessions.totalCount >= 200) score -= 6;
      var crit = scan.warnings.filter(function (w) { return w.level === "critical"; }).length;
      var warn = scan.warnings.filter(function (w) { return w.level === "warn"; }).length;
      score -= Math.min(30, crit * 14 + warn * 6);
      return Math.max(12, Math.min(100, score));
    }

    function HealthGauge(props) {
      var score = props.score;
      var unscanned = score === null || score === undefined;
      var color = unscanned ? "rgba(128,128,128,0.55)" : score >= 80 ? "#10b981" : score >= 55 ? "#f59e0b" : "#ef4444";
      var label = unscanned ? "点击体检" : score >= 80 ? "状态流畅" : score >= 55 ? "略显偏重" : "建议减负";
      var arcLen = 125.6; // semicircle r=40 -> pi*40
      var filled = unscanned ? 0 : (score / 100) * arcLen;
      return h("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minWidth: "112px" } },
        h("svg", { width: 108, height: 64, viewBox: "0 0 108 64", style: { overflow: "visible" } },
          h("path", { d: "M 14 54 A 40 40 0 0 1 94 54", fill: "none", stroke: "rgba(128,128,128,0.22)", strokeWidth: 9, strokeLinecap: "round" }),
          filled > 0 ? h("path", { d: "M 14 54 A 40 40 0 0 1 94 54", fill: "none", stroke: color, strokeWidth: 9, strokeLinecap: "round", strokeDasharray: filled.toFixed(1) + " " + arcLen }) : null,
          h("text", { x: 54, y: 44, textAnchor: "middle", fill: "currentColor", fontSize: unscanned ? "18" : "21", fontWeight: "700", opacity: unscanned ? 0.45 : 1 }, unscanned ? "--" : String(score)),
          h("text", { x: 54, y: 58, textAnchor: "middle", fill: color, fontSize: "10", fontWeight: "600" }, label)
        )
      );
    }

    function Pill(props) {
      var bg = props.bg || "rgba(128,128,128,0.14)";
      var color = props.color || "inherit";
      return h("span", {
        style: {
          display: "inline-block",
          padding: "2px 8px",
          borderRadius: "999px",
          fontSize: "11px",
          fontWeight: 600,
          background: bg,
          color: color,
          lineHeight: 1.4,
          whiteSpace: "nowrap"
        }
      }, props.children);
    }

    function DeltaPill(props) {
      var cur = props.cur, prev = props.prev, prefix = props.prefix;
      if (typeof prev !== "number") {
        return h(Pill, null, prefix + " " + cur);
      }
      var d = cur - prev;
      if (d === 0) return h(Pill, null, prefix + " " + cur + " (±0)");
      var worse = d > 0;
      return h(Pill, {
        bg: worse ? "rgba(239,68,68,0.14)" : "rgba(16,185,129,0.14)",
        color: worse ? "#ef4444" : "#10b981"
      }, prefix + " " + cur + " (" + (d > 0 ? "+" + d : String(d)) + ")");
    }

    var surfaceCard = {
      border: "1px solid var(--dsw-alias-border-l1, rgba(128,128,128,0.18))",
      borderRadius: "12px",
      padding: "15px 17px",
      marginBottom: "12px",
      background: "var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.035))",
      boxShadow: "0 1px 2px rgba(15,23,42,0.04)"
    };
    var btnBase = {
      padding: "6px 12px",
      borderRadius: "8px",
      border: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.26))",
      background: "transparent",
      color: "inherit",
      cursor: "pointer",
      fontSize: "12px",
      fontWeight: 500,
      transition: "all 0.15s ease"
    };
    var btnPrimary = Object.assign({}, btnBase, {
      // 0.3 语义色对：亮色=深底白字，暗色=白底深字；不要再拿 brand-primary 当填充色（dark 下它是近白色）。
      background: "var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary, #2563eb))",
      color: "var(--dsw-alias-label-primary-foreground, #ffffff)",
      borderColor: "transparent",
      boxShadow: "0 1px 2px rgba(37,99,235,0.24)"
    });
    var kpiTile = {
      border: "1px solid var(--dsw-alias-border-l1, rgba(128,128,128,0.16))",
      borderRadius: "9px",
      padding: "8px 10px",
      background: "var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03))",
      fontVariantNumeric: "tabular-nums",
      minWidth: 0
    };

    // Compact drawer row: short title + one result-only line + switch/status at right.
    function expRow(opts) {
      return h("label", { style: { display: "flex", alignItems: "center", gap: "8px", cursor: opts.disabled ? "default" : "pointer", opacity: opts.disabled ? 0.55 : 1 } },
        h("span", { style: { display: "flex", flexDirection: "column", flex: "1 1 auto", minWidth: 0 } },
          h("span", { style: { fontWeight: 600, fontSize: "12px" } }, opts.title),
          opts.desc ? h("span", { style: expHint }, opts.desc) : null
        ),
        opts.status ? h("span", { style: { opacity: 0.72, fontSize: "11px", whiteSpace: "nowrap" }, title: opts.tip || undefined }, opts.status) : null,
        h("input", { type: "checkbox", checked: !!opts.checked, disabled: !!opts.disabled, onChange: opts.onChange })
      );
    }
    var expTitle = { fontWeight: 600, fontSize: "12px" };
    var expHint = { opacity: 0.72, fontSize: "11px", lineHeight: "1.4" };
    var expGroup = { paddingTop: "8px", borderTop: "1px solid rgba(128,128,128,0.18)", display: "flex", flexDirection: "column", gap: "6px" };

    function SettingsPanel() {
      var _tab = React.useState("overview"); // "overview" | "doctor" | "archive"
      var activeTab = _tab[0], setActiveTab = _tab[1];
      var _exp = React.useState(false);
      var showExp = _exp[0], setShowExp = _exp[1];
      var _loaf = React.useState(function () { return Object.assign({}, loafController.state); });
      var loaf = _loaf[0], setLoaf = _loaf[1];

      var _cfg = React.useState(runtimeConfig);
      var cfg = _cfg[0], setCfg = _cfg[1];
      var _presetDefs = React.useState(null);
      var presetDefs = _presetDefs[0], setPresetDefs = _presetDefs[1];
      var _hostUp = React.useState(0);
      var hostUptimeSec = _hostUp[0], setHostUptimeSec = _hostUp[1];
      var _verInfo = React.useState({ hostVersion: "", diskVersion: "" });
      var verInfo = _verInfo[0], setVerInfo = _verInfo[1];
      var _fenceStats = React.useState(fenceFoldSnapshot);
      var fenceStats = _fenceStats[0], setFenceStats = _fenceStats[1];
      var _msg = React.useState("");
      var msg = _msg[0], setMsg = _msg[1];
      var _scan = React.useState(null);
      var scan = _scan[0], setScan = _scan[1];
      var _scanning = React.useState(false);
      var scanning = _scanning[0], setScanning = _scanning[1];
      var _preview = React.useState(null);
      var preview = _preview[0], setPreview = _preview[1];
      var _archList = React.useState(null);
      var archList = _archList[0], setArchList = _archList[1];
      var _archQ = React.useState("");
      var archQ = _archQ[0], setArchQ = _archQ[1];
      var _largeSel = React.useState({}); // "workspace/sessionId" -> true
      var largeSel = _largeSel[0], setLargeSel = _largeSel[1];
      var _snapLabel = React.useState("");
      var snapLabel = _snapLabel[0], setSnapLabel = _snapLabel[1];
      var _liveDom = React.useState({ domNodes: 0, longTasks: 0, maxLtMs: 0 });
      var liveDom = _liveDom[0], setLiveDom = _liveDom[1];
      var _srConfirm = React.useState(null); // "hero" | "doctor" | null
      var srConfirm = _srConfirm[0], setSrConfirm = _srConfirm[1];
      var _srState = React.useState(readSoftReloadState);
      var srState = _srState[0], setSrState = _srState[1];
      var _memHint = React.useState(null);
      var memHint = _memHint[0], setMemHint = _memHint[1];
      // v1.0.0: read-only node-composition diagnostics (doctor tab).
      var _nodeDiag = React.useState(null);
      var nodeDiag = _nodeDiag[0], setNodeDiag = _nodeDiag[1];
      var _ltDiag = React.useState(null);
      var ltDiag = _ltDiag[0], setLtDiag = _ltDiag[1];
      var _prevLtDiag = React.useState(null);
      var prevLtDiag = _prevLtDiag[0], setPrevLtDiag = _prevLtDiag[1];
      // v1.1.0: on-demand operation progress + duplicate-submit guards (no polling).
      var _busy = React.useState(null); // "scan" | "preview" | "archive" | "restore" | "sync"
      var busy = _busy[0], setBusy = _busy[1];
      // v1.1.0: intrusive-CSS guard state (auto-disabled notice + one-click re-enable).
      var _instr = React.useState(intrusiveSnapshot);
      var _health = React.useState(null);
      var health = _health[0], setHealth = _health[1];
      var instr = _instr[0], setInstr = _instr[1];
      // v1.4.0: official window trim state + smooth-stream conflict hint.
      var _trimInfo = React.useState(null);
      var trimInfo = _trimInfo[0], setTrimInfo = _trimInfo[1];
      var _trimConfirm = React.useState(false);
      var trimConfirm = _trimConfirm[0], setTrimConfirm = _trimConfirm[1];
      var _trimBusy = React.useState(false);
      var trimBusy = _trimBusy[0], setTrimBusy = _trimBusy[1];
      var _trimNotice = React.useState("");
      var trimNotice = _trimNotice[0], setTrimNotice = _trimNotice[1];
      var _smoothStream = React.useState(false);
      var smoothStream = _smoothStream[0], setSmoothStream = _smoothStream[1];
      // v1.6.0: reversible attachment/cache cold-archive state + workspace exempt input.
      var _assetScope = React.useState("all");
      var assetScope = _assetScope[0], setAssetScope = _assetScope[1];
      var _assetAgeDays = React.useState(30);
      var assetAgeDays = _assetAgeDays[0], setAssetAgeDays = _assetAgeDays[1];
      var _assetMinKB = React.useState(64);
      var assetMinKB = _assetMinKB[0], setAssetMinKB = _assetMinKB[1];
      var _assetPreview = React.useState(null);
      var assetPreview = _assetPreview[0], setAssetPreview = _assetPreview[1];
      var _assetList = React.useState(null);
      var assetList = _assetList[0], setAssetList = _assetList[1];
      var _assetQ = React.useState("");
      var assetQ = _assetQ[0], setAssetQ = _assetQ[1];
      var _wsExemptInput = React.useState("");
      var wsExemptInput = _wsExemptInput[0], setWsExemptInput = _wsExemptInput[1];
      React.useEffect(function () {
        var unsubscribe = intrusiveSubscribe(function (next) { setInstr(next); });
        try { evaluateIntrusiveGuard("panel-open"); } catch {}
        return unsubscribe;
      }, []);
      // v1.4.0: live trim counters while the panel is mounted (recursive timeout, stops on
      // unmount; never runs in the background). Also refreshes right after a trim.
      React.useEffect(function () {
        var alive = true;
        var timer = null;
        var refresh = function () {
          if (!alive) return;
          try { setTrimInfo(readTrimInfo()); } catch {}
        };
        var onTrim = function () {
          refresh();
          if (timer) clearTimeout(timer);
          timer = setTimeout(tick, 700);
        };
        var tick = function () {
          timer = null;
          if (!alive) return;
          refresh();
          timer = setTimeout(tick, 1000);
        };
        trimListeners.add(onTrim);
        refresh();
        timer = setTimeout(tick, 1000);
        return function () {
          alive = false;
          trimListeners.delete(onTrim);
          if (timer) clearTimeout(timer);
        };
      }, []);
      React.useEffect(function () {
        var onFence = function (snap) { setFenceStats(snap); };
        fenceStatListeners.add(onFence);
        setFenceStats(fenceFoldSnapshot());
        return function () { fenceStatListeners.delete(onFence); };
      }, []);

      // v1.0.0: renderer memory soft-reload hint (panel-scoped, recursive timeout, no polling).
      React.useEffect(function () {
        var alive = true;
        var timer = null;
        var samples = [];
        var sample = function () {
          timer = null;
          if (!alive) return;
          var enabled = !!(runtimeConfig && runtimeConfig.memoryHintEnabled);
          if (enabled && panelOpen && !document.hidden) {
            var mem = readRendererMemory();
            var used = mem && typeof mem.jsHeapUsedMB === "number" ? mem.jsHeapUsedMB : null;
            if (used === null) {
              samples = [];
            } else {
              samples.push(used);
              if (samples.length > 3) samples.shift();
              var growing = samples.length === 3 && samples[1] > samples[0] && samples[2] > samples[1];
              setMemHint(growing ? used : null);
            }
          }
          timer = setTimeout(sample, MEMORY_HINT_INTERVAL_MS);
        };
        timer = setTimeout(sample, MEMORY_HINT_INTERVAL_MS);
        return function () { alive = false; if (timer) clearTimeout(timer); };
      }, []);

      // v1.0.0: refresh the read-only composition snapshot whenever the doctor tab opens.
      React.useEffect(function () {
        if (activeTab !== "doctor") return;
        try { setNodeDiag(collectNodeComposition()); } catch (err) { setMsg("节点统计失败：" + err.message); }
      }, [activeTab]);
      React.useEffect(function () {
        if (activeTab !== "archive") return;
        loadAssetArchiveList(assetQ);
      }, [activeTab]);

      React.useEffect(function () {
        var alive = true;
        apiGet("config").then(function (res) {
          if (!alive || !res || !res.ok) return;
          if (res.presets) setPresetDefs(res.presets);
          if (res.value) {
            var normalized = normalizePresetState(res.value, res.presets);
            saveCachedConfig(normalized);
            setCfg(normalized);
          }
          if (typeof res.hostUptimeSec === "number") setHostUptimeSec(res.hostUptimeSec);
          setVerInfo({
            hostVersion: res.hostVersion || "",
            diskVersion: res.diskVersion || ""
          });
          if (typeof res.smoothStreamDetected === "boolean") setSmoothStream(res.smoothStreamDetected);
        }).catch(function () {});

        apiGet("archive/list?q=").then(function (res) {
          if (alive && res && res.ok) setArchList(res);
        }).catch(function () {});

        var nodes = typeof document !== "undefined" ? document.querySelectorAll("*").length : 0;
        setLiveDom({ domNodes: nodes, longTasks: 0, maxLtMs: 0 });

        var obs = null;
        var ltFlushTimer = null;
        var ltPending = { count: 0, maxMs: 0 };
        var flushLiveDom = function () {
          ltFlushTimer = null;
          if (!alive) return;
          var pending = ltPending;
          ltPending = { count: 0, maxMs: 0 };
          setLiveDom(function (prev) {
            return {
              domNodes: document.hidden ? prev.domNodes : document.querySelectorAll("*").length,
              longTasks: prev.longTasks + pending.count,
              maxLtMs: pending.maxMs > prev.maxLtMs ? pending.maxMs : prev.maxLtMs
            };
          });
        };
        try {
          if (typeof PerformanceObserver === "function") {
            obs = new PerformanceObserver(function (list) {
              var entries = list.getEntries();
              if (!alive || !entries.length) return;
              ltPending.count += entries.length;
              for (var i = 0; i < entries.length; i++) {
                if (entries[i].duration > ltPending.maxMs) ltPending.maxMs = Math.round(entries[i].duration);
              }
              // v1.1.0: coalesce streaming-induced longtask bursts into one update per 500ms.
              if (!ltFlushTimer) ltFlushTimer = setTimeout(flushLiveDom, LONG_TASK_FLUSH_MS);
            });
            obs.observe({ entryTypes: ["longtask"] });
          }
        } catch {}

        var onLoafUpdate = function (next) { if (alive) setLoaf(next); };
        loafController.listeners.add(onLoafUpdate);
        setLoaf(Object.assign({}, loafController.state));

        return function () {
          alive = false;
          if (ltFlushTimer) { clearTimeout(ltFlushTimer); ltFlushTimer = null; }
          loafController.listeners.delete(onLoafUpdate);
          if (obs) try { obs.disconnect(); } catch {}
        };
      }, []);

      // v1.3.0: LoAF sampling runs while visible (paused by document.visibility only),
      // never suspended by closing the panel; no deep-sleep teardown of observers.
      React.useEffect(function () {
        panelOpen = true;
        return function () {
          panelOpen = false;
        };
      }, []);

      function persistConfig(next) {
        saveCachedConfig(next);
        setCfg(next);
        apiPost("config", { value: next }, "POST").then(function (res) {
          if (res && res.ok && res.value) {
            saveCachedConfig(res.value);
            setCfg(res.value);
            setMsg("配置已保存");
          } else {
            setMsg("保存失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) { setMsg("保存异常：" + e.message); });
      }

      function choosePreset(presetKey) {
        var label = presetTitleOf(presetKey);
        var def = presetDefOf(presetDefs, presetKey);
        var before = cfg;
        if (def) {
          // Optimistic local apply: preset cards and their checkboxes react
          // instantly, even before the host round-trip finishes.
          var optimistic = presetValues(def, cfg);
          optimistic.preset = presetKey;
          setCfg(optimistic);
        }
        setMsg("正在切换预设：" + label + "…");
        apiPost("config", { applyPreset: presetKey }, "POST").then(function (res) {
          if (res && res.ok && res.value) {
            saveCachedConfig(res.value);
            setCfg(normalizePresetState(res.value, res.presets || presetDefs));
            setMsg("已切换预设：" + label);
          } else {
            setCfg(before);
            setMsg("切换预设失败：" + ((res && (res.reason || res.error)) || "接口无响应，请稍后重试"));
          }
        }).catch(function (e) { setCfg(before); setMsg("切换预设失败：" + e.message); });
      }

      function isPresetActive(key) {
        var def = presetDefOf(presetDefs, key);
        return !!def && presetMatchesConfig(def, cfg);
      }

      function busyLabel(kind) {
        if (kind === "scan") return "正在并发只读扫描 sessions/、storages/ 与 profile 扩展清单…";
        if (kind === "preview") return "正在预览可归档会话…";
        if (kind === "archive") return "正在安全移动旧会话至 sessions-archive/（只移不删）…";
        if (kind === "restore") return "正在还原归档会话…";
        if (kind === "sync") return "正在清理侧栏残留缓存…";
        if (kind === "health") return "正在执行只读数据健康检查…";
        return "正在处理…";
      }

      function doReenableIntrusive() {
        resetIntrusiveRuntime();
        try { applyCssOptimization(runtimeConfig); } catch {}
        setInstr(intrusiveSnapshot());
        setMsg("已重新启用侵入式模块（同一模块本会话连续熔断 2 次会保持关闭，可再次手动重试）");
      }

      // v1.4.0: manual trim of the current session's older loaded turns via the official
      // session.bufferOlder(). Re-checks all safety gates at click time (not only render time).
      function refreshTrimInfo() {
        try { setTrimInfo(readTrimInfo()); } catch {}
      }

      function doTrimNow(forceNotAtBottom) {
        if (trimBusy) return;
        setTrimBusy(true);
        var res = null;
        try {
          res = trimCurrentSession({ forceNotAtBottom: !!forceNotAtBottom });
        } catch (err) {
          res = { ok: false, reason: String(err && err.message || err) };
        }
        setTrimBusy(false);
        setTrimConfirm(false);
        if (res && res.ok) {
          var r = res.receipt || null;
          var evDelta = r && typeof r.beforeEvents === "number" && typeof r.afterEvents === "number"
            ? ("事件 " + r.beforeEvents.toLocaleString() + " → " + r.afterEvents.toLocaleString() + "；")
            : "";
          setTrimNotice("已收紧当前会话旧轮次（" + evDelta + "旧轮次已缓冲到事件源，上滚到顶部可秒回；未删除任何数据）。");
          setMsg("已收紧旧轮次（可上滚恢复，不删除数据）");
          refreshTrimInfo();
          if (typeof setTimeout === "function") {
            setTimeout(refreshTrimInfo, 400);
            setTimeout(refreshTrimInfo, 1400);
          }
        } else {
          setTrimNotice("");
          setMsg("收紧未执行：" + ((res && res.reason) || "未知原因"));
          refreshTrimInfo();
        }
      }

      function doScan(switchTab) {
        if (scanning || busy) return;
        setBusy("scan");
        setScanning(true);
        setMsg("正在并发只读扫描中…");
        apiGet("scan").then(function (res) {
          setScanning(false);
          setBusy(null);
          if (res && res.ok) {
            setScan(res.report);
            setLiveDom(function (p) {
              return Object.assign({}, p, { domNodes: document.querySelectorAll("*").length });
            });
            if (switchTab) setActiveTab("doctor");
            try { evaluateIntrusiveGuard("scan"); } catch {}
            setMsg("体检完成：发现 " + res.report.warnings.length + " 项提醒");
          } else {
            setMsg("体检失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) {
          setScanning(false);
          setBusy(null);
          setMsg("体检异常：" + e.message);
        });
      }

      function doHealthCheck() {
        if (busy) return;
        setBusy("health");
        setMsg("正在执行只读数据健康检查…");
        apiGet("health").then(function (res) {
          setBusy(null);
          if (res && res.ok) {
            setHealth(res);
            setMsg(
              "数据健康检查完成：" +
              res.summary.ok + " 项通过、" + res.summary.warn + " 项警告、" + res.summary.error + " 项错误"
            );
          } else {
            setMsg("数据健康检查失败：" + ((res && res.reason) || "接口未就绪，请重启 DSH"));
          }
        }).catch(function (e) {
          setBusy(null);
          setMsg("数据健康检查异常：" + e.message);
        });
      }

      function doPreviewArchive() {
        if (busy) return;
        setBusy("preview");
        setMsg("正在预览…");
        apiPost("archive/preview", {
          minAgeDays: cfg.archiveMinAgeDays,
          minSizeMB: cfg.archiveMinSizeMB
        }).then(function (res) {
          setBusy(null);
          if (res && res.ok) {
            setPreview(res);
            setMsg("可归档 " + res.selectedCount + " 个会话（" + res.totalMB + " MB）");
          } else {
            setMsg("预览失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) { setBusy(null); setMsg("预览失败：" + e.message); });
      }

      function doRunArchive() {
        if (busy) return;
        if (!preview || !preview.items || preview.items.length === 0) return;
        setBusy("archive");
        setMsg("正在归档（只移不删）…");
        apiPost("archive/run", { items: preview.items }).then(function (res) {
          setBusy(null);
          if (res && res.ok) {
            var aFailCount = Number(res.failedCount) || 0;
            setMsg(
              "已归档 " + res.movedCount + " 个会话，可随时还原" +
              (aFailCount > 0 ? "，跳过 " + aFailCount + " 个（" + archiveFailReasonText(res.failed) + "）" : "")
            );
            setPreview(null);
            doScan(false);
            loadArchiveList(archQ);
            refreshSidebarSizes(true);
          } else {
            setMsg("归档失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) { setBusy(null); setMsg("归档异常：" + e.message); });
      }

      // v0.8.3: inline large-session picker (overview banner "去冷归档" replaced by an in-place list).
      function largeKey(it) { return it.workspace + "/" + it.sessionId; }

      function toggleLargeSel(it) {
        var k = largeKey(it);
        setLargeSel(function (prev) {
          var next = Object.assign({}, prev);
          if (next[k]) delete next[k]; else next[k] = true;
          return next;
        });
      }

      function selectAllLarge() {
        var next = {};
        if (scan && scan.largeSessions && scan.largeSessions.items) {
          scan.largeSessions.items.forEach(function (it) { next[largeKey(it)] = true; });
        }
        setLargeSel(next);
      }

      function archiveFailReasonText(failed) {
        var labels = {
          "active-session-guard": "10 分钟内活跃",
          "already-archived": "已在归档库",
          "not-found": "文件不存在",
          "invalid-segment": "名称非法",
          "path-escape": "路径越界",
          "exempt": "豁免中",
          "workspace-exempt": "工作区豁免中",
          "move-failed": "移动失败"
        };
        var counts = {};
        (failed || []).forEach(function (f) {
          var k = labels[(f && f.reason) || ""] || "未知原因";
          counts[k] = (counts[k] || 0) + 1;
        });
        var parts = Object.keys(counts).map(function (k) { return k + "×" + counts[k]; });
        return parts.length ? parts.join("，") : "详见日志";
      }

      function doArchiveLargeSelected() {
        if (!scan || !scan.largeSessions) return;
        var items = (scan.largeSessions.items || []).filter(function (it) { return !!largeSel[largeKey(it)]; });
        if (items.length === 0) return;
        if (busy) return;
        setBusy("archive");
        setMsg("正在归档 " + items.length + " 个会话…");
        apiPost("archive/run", {
          items: items.map(function (it) {
            return {
              workspace: it.workspace,
              sessionId: it.sessionId,
              title: it.title || "",
              bytes: Number(it.bytes) || 0,
              mb: Number(it.mb) || 0,
              mtimeMs: Number(it.mtimeMs) || 0
            };
          })
        }).then(function (res) {
          setBusy(null);
          if (res && res.ok) {
            var okCount = Number(res.movedCount) || 0;
            var failCount = Number(res.failedCount) || 0;
            setMsg(
              "已归档 " + okCount + " 个会话，可随时还原" +
              (failCount > 0 ? "，跳过 " + failCount + " 个（" + archiveFailReasonText(res.failed) + "）" : "")
            );
            setLargeSel({});
            doScan(false);
            loadArchiveList(archQ);
          } else {
            setMsg("归档失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) { setBusy(null); setMsg("归档异常：" + e.message); });
      }

      function loadArchiveList(q) {
        apiGet("archive/list?q=" + encodeURIComponent(q || "")).then(function (res) {
          if (res && res.ok) setArchList(res);
        }).catch(function () {});
      }

      function doRestoreOne(entry) {
        if (busy) return;
        setBusy("restore");
        apiPost("archive/restore", { items: [{ workspace: entry.workspace, sessionId: entry.sessionId }] }).then(function (res) {
          setBusy(null);
          if (res && res.ok && res.restoredCount > 0) {
            setMsg("已还原「" + (entry.title || entry.sessionId) + "」");
            loadArchiveList(archQ);
            refreshSidebarSizes(true);
          } else {
            setMsg("还原失败：" + JSON.stringify(res && res.failed));
          }
        }).catch(function (e) { setBusy(null); setMsg("还原异常：" + e.message); });
      }

      function doSyncGhostCache() {
        if (busy) return;
        setBusy("sync");
        setMsg("正在清理侧栏残留…");
        apiPost("archive/sync-cache", {}).then(function (res) {
          setBusy(null);
          if (res && res.ok) {
            setMsg(
              "清理完成：移除 " + (res.detachedFromSidebar || 0) + " 条残留 · 归位 " +
              (res.movedCount || 0) + " 个"
            );
            loadArchiveList(archQ);
          } else {
            setMsg("清理失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) { setMsg("清理异常：" + e.message); });
      }

      function doOpenFolder(relPath) {
        apiPost("open-folder", { relPath: relPath }).then(function (res) {
          if (res && res.ok) setMsg("已打开目录");
          else setMsg("打开目录失败：" + ((res && res.reason) || "未知错误"));
        }).catch(function (e) { setMsg("打开目录异常：" + e.message); });
      }

      // v1.6.0 C: reversible attachment/cache cold-archive handlers (duplicate-submit guarded)
      function loadAssetArchiveList(q) {
        apiGet("assets/list?q=" + encodeURIComponent(q || "")).then(function (res) {
          if (res && res.ok) setAssetList(res);
        }).catch(function () {});
      }

      function doPreviewAssets() {
        if (busy) return;
        setBusy("preview");
        setMsg("正在预览可归档附件与缓存…");
        apiPost("assets/preview", {
          scope: assetScope,
          minAgeDays: Number(assetAgeDays) || 0,
          minSizeKB: Number(assetMinKB) || 0
        }).then(function (res) {
          setBusy(null);
          if (res && res.ok) {
            setAssetPreview(res);
            setMsg("可归档 " + res.selectedCount + " 个附件/缓存文件（" + res.totalMB + " MB，只移不删）");
          } else {
            setMsg("预览附件/缓存失败：" + ((res && res.reason) || "请重启 DSH 激活新路由"));
          }
        }).catch(function (e) { setBusy(null); setMsg("预览附件/缓存异常：" + e.message); });
      }

      function doRunAssetArchive() {
        if (busy) return;
        if (!assetPreview || !assetPreview.items || assetPreview.items.length === 0) return;
        setBusy("archive");
        setMsg("正在冷归档附件/缓存（只移不删）…");
        apiPost("assets/run", {
          items: assetPreview.items.map(function (it) { return { relPath: it.relPath }; })
        }).then(function (res) {
          setBusy(null);
          if (res && res.ok) {
            setMsg("已冷归档 " + res.movedCount + " 个文件（" + res.movedMB + " MB），可随时还原" + (res.failedCount > 0 ? ("，跳过 " + res.failedCount + " 个") : ""));
            setAssetPreview(null);
            loadAssetArchiveList(assetQ);
            doScan(false);
          } else {
            setMsg("附件/缓存归档失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) { setBusy(null); setMsg("附件/缓存归档异常：" + e.message); });
      }

      function doRestoreOneAsset(entry) {
        if (busy) return;
        setBusy("restore");
        apiPost("assets/restore", { items: [{ relPath: entry.relPath }] }).then(function (res) {
          setBusy(null);
          if (res && res.ok && res.restoredCount > 0) {
            setMsg("已还原文件：" + entry.relPath);
            loadAssetArchiveList(assetQ);
          } else {
            setMsg("还原失败：" + JSON.stringify(res && res.failed));
          }
        }).catch(function (e) { setBusy(null); setMsg("还原异常：" + e.message); });
      }

      function doAddExemptWorkspace() {
        var ws = String(wsExemptInput || "").trim();
        if (!ws) return;
        var cur = Array.isArray(cfg.exemptWorkspaces) ? cfg.exemptWorkspaces.slice() : [];
        if (cur.indexOf(ws) === -1) cur.push(ws);
        setWsExemptInput("");
        persistConfig(Object.assign({}, cfg, { exemptWorkspaces: cur }));
      }

      function doRemoveExemptWorkspace(ws) {
        var cur = Array.isArray(cfg.exemptWorkspaces) ? cfg.exemptWorkspaces.filter(function (x) { return x !== ws; }) : [];
        persistConfig(Object.assign({}, cfg, { exemptWorkspaces: cur }));
      }

      function doCollapseToolGroups() {
        var res = collapseExpandedToolGroups();
        setMsg(res.collapsed > 0 ? ("已收起本页 " + res.collapsed + " 个已展开的工具步骤组") : "当前页面没有已展开的工具步骤组");
      }

      function doExportDiagnostic(format) {
        var text = buildDiagnosticReport(format, {
          rendererMemory: readRendererMemory(),
          scan: scan,
          nodeDiag: nodeDiag,
          ltDiag: ltDiag,
          loaf: loaf,
          trimInfo: trimInfo,
          health: health
        });
        var ext = format === "json" ? "json" : "md";
        var mime = format === "json" ? "application/json;charset=utf-8" : "text/markdown;charset=utf-8";
        var ok = downloadTextFile("dsh-qingzhou-report-" + Date.now() + "." + ext, text, mime);
        if (ok) {
          setMsg("已导出诊断报告（" + ext.toUpperCase() + "）");
        } else {
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(text).then(function () { setMsg("已复制诊断报告（" + ext.toUpperCase() + "）"); });
              return;
            }
          } catch {}
          setMsg("导出失败：当前环境不支持下载或剪贴板");
        }
      }

      function doTakeSnapshot() {
        var curNodes = typeof document !== "undefined" ? document.querySelectorAll("*").length : liveDom.domNodes;
        setMsg("正在记录性能快照…");
        apiPost("snapshot", {
          label: snapLabel || "手动快照",
          domNodes: curNodes,
          longTasks: liveDom.longTasks,
          maxLtMs: liveDom.maxLtMs
        }).then(function (res) {
          if (res && res.ok) {
            var next = Object.assign({}, cfg, { snapshots: res.snapshots || [] });
            saveCachedConfig(next);
            setCfg(next);
            setSnapLabel("");
            setMsg("已记录快照：" + res.snapshot.label);
          } else {
            setMsg("记录快照失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) { setMsg("记录快照异常：" + e.message); });
      }

      function doClearSnapshots() {
        apiPost("snapshot", { clear: true }).then(function (res) {
          if (res && res.ok) {
            var next = Object.assign({}, cfg, { snapshots: [] });
            saveCachedConfig(next);
            setCfg(next);
            setMsg("已清空快照");
          }
        }).catch(function () {});
      }

      function stopLoafProfiler() {
        stopGlobalLoaf();
        setMsg("已手动停止卡顿脚本采样，结果已保留");
      }

      function startLoafProfiler() {
        var ok = startGlobalLoaf(30000);
        if (ok) {
          setMsg("采样已开始：可关闭本页去操作，30 秒后自动停止");
        } else {
          setMsg("当前环境不支持采样");
        }
      }

      function readRendererMemory() {
        return readRendererMemoryNow();
      }

      function executeSoftReload() {
        var next = triggerSoftReloadDirect();
        setSrState(next);
      }

      function diagnoseMemory(rMem, hMem) {
        var frontHigh = (rMem && rMem.jsHeapUsedMB !== null && rMem.jsHeapUsedMB >= 250) || (rMem && rMem.domNodes >= 6000);
        var backHigh = !!(hMem && (hMem.rssMB >= 1200 || (hMem.uptimeHours >= 24 && hMem.rssMB >= 800)));
        if (frontHigh && !backHigh) {
          return {
            color: "#f59e0b",
            bg: "rgba(245,158,11,0.12)",
            badge: "前端偏高",
            suggestSoftReload: true,
            advice: "界面内存偏高。可软刷新释放，后台任务不受影响。"
          };
        }
        if (!frontHigh && backHigh) {
          return {
            color: "#ef4444",
            bg: "rgba(239,68,68,0.12)",
            badge: "后端偏高",
            suggestSoftReload: false,
            advice: "后端内存偏高。任务结束后重启 DSH，可用下方快照排查。"
          };
        }
        if (frontHigh && backHigh) {
          return {
            color: "#ef4444",
            bg: "rgba(239,68,68,0.12)",
            badge: "前后端均偏高",
            suggestSoftReload: true,
            advice: "前后端内存均偏高。可先归档旧会话，再重启 DSH；或先软刷新界面缓解。"
          };
        }
        return {
          color: "#10b981",
          bg: "rgba(16,185,129,0.12)",
          badge: "内存占用正常",
          suggestSoftReload: false,
          advice: "内存正常。如偶发卡顿，可运行一次卡顿采样。"
        };
      }

      function doCopySummaryForAI() {
        if (!scan) return;
        var rMem = readRendererMemory();
        var hMem = scan.hostMemory || null;
        var lines = [
          "[dsh-qingzhou 只读体检摘要 v" + VERSION + "]",
          "只读观测数据。第三方插件目录请勿直接删除。",
          "- 体检时间: " + scan.scannedAt,
          "- 前端内存与 DOM: DOM=" + rMem.domNodes + (rMem.jsHeapUsedMB !== null ? (" | JS堆=" + rMem.jsHeapUsedMB + " MB") : "") + " | 长对话渲染减负=" + (cfg.intrusiveCssEnabled !== false ? "开" : "关"),
          "- 后端宿主内存: " + (hMem ? ("RSS=" + hMem.rssMB + " MB | Node堆=" + hMem.heapUsedMB + " MB | 已运行=" + hMem.uptimeHours + " h") : ("已运行=" + (hostUptimeSec / 3600).toFixed(1) + " h")),
          "- 活跃会话: " + scan.sessions.totalCount + " 个 (" + scan.sessions.totalMB + " MB)，其中 30 天前 " + scan.sessions.buckets.olderThan30d.count + " 个 (" + scan.sessions.buckets.olderThan30d.mb + " MB)，近 7 天 " + scan.sessions.buckets.recent7d.count + " 个",
          "- 冷归档库: " + (archList ? archList.totalCount + " 个 (" + archList.totalMB + " MB)" : "未加载"),
          "- 插件存储 Top 目录 (只读): " + scan.storages.dirs.slice(0, 6).map(function (d) { return d.name + "=" + d.files + "文件/" + d.mb + "MB"; }).join("; ")
        ];
        var text = lines.join("\n");
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
              setMsg("已复制体检摘要");
            }).catch(function () {
              setMsg("复制失败，请检查剪贴板权限");
            });
          }
        } catch {
          setMsg("当前环境不支持剪贴板写入");
        }
      }

      function buildRecommendations() {
        if (!scan) return [];
        var recs = [];
        // 1. Own capability: reversible cold archive
        if (scan.sessions.buckets.olderThan30d.count >= 50 || scan.sessions.totalCount >= 300) {
          recs.push({
            id: "rec-archive",
            scope: "可优化",
            text: "发现 " + scan.sessions.buckets.olderThan30d.count + " 个 30 天前旧会话（" + scan.sessions.buckets.olderThan30d.mb + " MB），可归档减轻侧边栏压力。",
            actionLabel: "去归档 →",
            onAction: function () { setActiveTab("archive"); doPreviewArchive(); }
          });
        }
        // 2. Own capability: render optimization (v1.6.0: single master switch, no preset cards)
        if (liveDom.domNodes > 5000 && !cfg.intrusiveCssEnabled) {
          recs.push({
            id: "rec-heavy",
            scope: "可优化",
            text: "页面节点较多（" + liveDom.domNodes.toLocaleString() + "），可开启「长对话渲染减负」。",
            actionLabel: "去开启 →",
            onAction: function () { persistConfig(Object.assign({}, cfg, { intrusiveCssEnabled: true })); }
          });
        }
        // 3. External observation (read-only, strictly no destructive suggestion)
        var heavyDirs = (scan.storages.dirs || []).filter(function (d) { return d.severity !== "ok"; }).slice(0, 2);
        for (var i = 0; i < heavyDirs.length; i++) {
          (function (d) {
            recs.push({
              id: "rec-stor-" + d.name,
              scope: "只读",
              text: d.name + " 含 " + d.files.toLocaleString() + " 个文件（" + d.mb + " MB），请勿直接删除。",
              actionLabel: "打开目录",
              onAction: function () { doOpenFolder(d.relPath || ("storages/" + d.name)); }
            });
          })(heavyDirs[i]);
        }
        // 4. Host uptime observation
        if (hostUptimeSec >= 43200) {
          recs.push({
            id: "rec-uptime",
            scope: "只读",
            text: "DSH 已运行 " + (hostUptimeSec / 3600).toFixed(1) + " 小时，界面偏慢时可在空闲时重启。",
            actionLabel: null
          });
        }
        return recs;
      }

      var healthScore = computeHealthScore(liveDom.domNodes, scan);
      var recommendations = buildRecommendations();
      var cssBadge = cfg && cfg.intrusiveCssEnabled !== false
        ? { text: "渲染减负已启用", bg: "rgba(16,185,129,0.16)", color: "#10b981" }
        : { text: "渲染减负已关闭", bg: "rgba(128,128,128,0.16)", color: "inherit" };
      var maxStorageFiles = 1;
      if (scan && scan.storages && scan.storages.dirs && scan.storages.dirs.length > 0) {
        maxStorageFiles = Math.max(1, scan.storages.dirs[0].files);
      }

      var tabs = [
        { id: "overview", label: "概览" },
        { id: "doctor", label: "体检" + (scan && scan.warnings.length > 0 ? " (" + scan.warnings.length + ")" : "") },
        { id: "archive", label: "归档" + (archList ? " (" + archList.totalCount + ")" : "") }
      ];

      var heroIsDesktop = typeof window !== "undefined" && window.location && window.location.protocol === "dsh-app:";
      var heroSr = readSoftReloadState();
      var heroSrFailed = heroSr && heroSr.status === "failed";
      var heroSrVerified = heroSr && heroSr.status === "verified";

      function renderSoftReloadConfirmBox(isDesktopEnv, verifiedEnv) {
        return h("div", { style: { marginTop: "10px", fontSize: "12px", padding: "10px 12px", borderRadius: "8px", background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.4)", lineHeight: 1.6 } },
          h("div", { style: { fontWeight: 700, marginBottom: "4px", color: "#f59e0b" } },
            isDesktopEnv && !verifiedEnv ? "软刷新前确认" : "确认软刷新？"
          ),
          h("div", null, "1. 仅重载界面，不重启后端，不中断后台任务；输入框草稿请先保存。"),
          isDesktopEnv && !verifiedEnv
            ? h("div", null, "2. 如装有多个插件，个别插件可能在重载时报错。")
            : null,
          isDesktopEnv && !verifiedEnv
            ? h("div", null, "3. 如遇弹窗，点「重启」即可恢复，数据不会丢失。")
            : null,
          h("div", { style: { display: "flex", gap: "8px", marginTop: "8px" } },
            h("button", { style: btnPrimary, onClick: executeSoftReload }, "我已知晓，开始软刷新"),
            h("button", { style: btnBase, onClick: function () { setSrConfirm(null); } }, "取消")
          )
        );
      }

      return h("div", { "data-dsh-qingzhou-panel": "1", className: cfg && cfg.panelContainEnabled !== false ? "dsh-qingzhou-contain" : undefined, style: { fontSize: "13px", lineHeight: 1.5, maxWidth: "820px" } },

        memHint !== null
          ? h("div", {
              style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "12px", padding: "9px 12px", borderRadius: "10px", border: "1px solid rgba(245,158,11,0.35)", background: "rgba(245,158,11,0.08)", fontSize: "12px" }
            },
              h("span", null, "前端内存持续增长（约 " + memHint + " MB），建议软刷新前端界面释放内存。"),
              h("button", { style: btnBase, onClick: function () { setActiveTab("doctor"); } }, "去处理")
            )
          : null,

        // ── Compact Hero Cockpit (v1.6.0 S: 3 KPIs + sole Soft Reload entry so tabs stay above the fold) ──
        h("div", {
          style: Object.assign({}, surfaceCard, {
            background: "linear-gradient(135deg, rgba(37,99,235,0.08) 0%, rgba(16,185,129,0.05) 100%)",
            padding: "12px 16px"
          })
        },
          h("div", { style: { display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" } },
            h(HealthGauge, { score: healthScore }),
            h("div", { style: { flex: 1, minWidth: "240px" } },
              h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                  h("span", { style: { fontSize: "16px", fontWeight: 700 } }, "轻舟"),
                  h(Pill, null, "v" + VERSION),
                  h(Pill, { bg: cssBadge.bg, color: cssBadge.color }, cssBadge.text),
                  (verInfo.hostVersion && verInfo.hostVersion !== VERSION) || (verInfo.diskVersion && verInfo.hostVersion && verInfo.diskVersion !== verInfo.hostVersion)
                    ? h(Pill, { bg: "rgba(245,158,11,0.18)", color: "#f59e0b" }, "后端 v" + (verInfo.hostVersion || "旧版") + " · 待重启")
                    : null
                ),
              ),
              h("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" } },
                h("div", { style: kpiTile },
                  h("div", { style: { fontSize: "11px", opacity: 0.68 } }, "DOM 节点"),
                  h("div", { style: { fontSize: "15px", fontWeight: 700 } }, liveDom.domNodes.toLocaleString())
                ),
                h("div", { style: kpiTile },
                  h("div", { style: { fontSize: "11px", opacity: 0.68 } }, "活跃会话"),
                  h("div", { style: { fontSize: "15px", fontWeight: 700 } }, scan ? (scan.sessions.totalCount + " 个") : "待体检")
                ),
                h("div", { style: kpiTile },
                  h("div", { style: { fontSize: "11px", opacity: 0.68 } }, "已归档"),
                  h("div", { style: { fontSize: "15px", fontWeight: 700 } }, archList ? (archList.totalCount + " 个") : "—")
                )
              )
            )
          ),
          h("div", {
            style: {
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
              marginTop: "10px",
              paddingTop: "9px",
              borderTop: "1px solid rgba(128,128,128,0.14)"
            }
          },
            h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
              h("button", {
                style: Object.assign({}, btnPrimary, { padding: "6px 14px", fontWeight: 600 }),
                disabled: scanning || !!busy,
                onClick: function () { doScan(true); }
              }, scanning ? "扫描中…" : "立即体检"),
              h("button", {
                style: Object.assign({}, btnBase, {
                  padding: "6px 12px",
                  fontWeight: 600,
                  borderColor: heroSrFailed ? "rgba(245,158,11,0.5)" : "rgba(59,130,246,0.45)",
                  background: heroSrFailed ? "rgba(245,158,11,0.1)" : "rgba(59,130,246,0.09)",
                  color: heroSrFailed ? "#f59e0b" : "#3b82f6"
                }),
                onClick: function () { setSrConfirm(srConfirm === "hero" ? null : "hero"); }
              }, (heroSrFailed ? "↻ 重新测试软刷新" : "↻ 软刷新前端界面") + (heroSrVerified ? " ✓" : ""))
            ),
            h("div", { style: { fontSize: "11px", opacity: 0.72 } },
              heroSrVerified && typeof heroSr.beforeDom === "number" && typeof heroSr.afterDom === "number"
                ? ("✓ 上次软刷新：" + (heroSr.beforeHeapMB !== null && heroSr.afterHeapMB !== null ? ("内存 " + heroSr.beforeHeapMB + "→" + heroSr.afterHeapMB + " MB · ") : "") + "DOM " + heroSr.beforeDom.toLocaleString() + " → " + heroSr.afterDom.toLocaleString())
                : heroSrFailed
                  ? "⚠ 上次软刷新异常，请重启 DSH"
                  : "仅重载界面，不中断后台任务"
            )
          ),
          srConfirm === "hero" ? renderSoftReloadConfirmBox(heroIsDesktop, heroSrVerified) : null
        ),

        // v1.6.0 S: keep the above-the-fold area to a single compact cue; full picker lives in the Archive tab.
        scan && scan.largeSessions && scan.largeSessions.enabled !== false && scan.largeSessions.items.length > 0
          ? (function () {
              var largeItems = scan.largeSessions.items;
              var totalMB = largeItems.reduce(function (s, it) { return s + Number(it.mb || 0); }, 0);
              return h("div", { style: Object.assign({}, surfaceCard, { borderColor: "#f59e0b", background: "rgba(245,158,11,0.08)", padding: "7px 12px", fontSize: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }) },
                h("div", null, "📦 发现 ", h("b", null, largeItems.length), " 个大会话（>", scan.largeSessions.thresholdMB, " MB，共 ", totalMB.toFixed(1), " MB）"),
                h("button", { style: Object.assign({}, btnBase, { padding: "3px 10px", fontSize: "11px", fontWeight: 600 }), onClick: function () { setActiveTab("archive"); } }, "去归档页勾选 →")
              );
            })()
          : null,

        // Long uptime gentle reminder
        cfg.longUptimeWarnEnabled && hostUptimeSec >= 43200
          ? h("div", { style: Object.assign({}, surfaceCard, { borderColor: "#f59e0b", background: "rgba(245,158,11,0.08)", padding: "10px 14px", fontSize: "12px" }) },
              "⏱ 已运行 " + (hostUptimeSec / 3600).toFixed(1) + " 小时，可在空闲时重启一次。"
            )
          : null,

        // Status toast banner
        msg ? (function () {
          var isErr = /失败|异常|未找到|错误/.test(msg);
          var isOk = !isErr && /成功|完成|已复制|已切换|已还原|已归档|已保存|已清空/.test(msg);
          var tone = isErr ? "#ef4444" : isOk ? "#10b981" : "#3b82f6";
          var toneBg = isErr ? "rgba(239,68,68,0.1)" : isOk ? "rgba(16,185,129,0.1)" : "rgba(59,130,246,0.1)";
          return h("div", {
            style: {
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              padding: "8px 12px",
              marginBottom: "12px",
              borderRadius: "8px",
              background: toneBg,
              borderLeft: "3px solid " + tone,
              fontSize: "12px"
            }
          },
            h("span", null, msg),
            h("button", {
              onClick: function () { setMsg(""); },
              title: "提示",
              style: { border: "none", background: "transparent", color: "inherit", opacity: 0.65, cursor: "pointer", fontSize: "14px", lineHeight: 1, padding: "0 4px" }
            }, "×")
          );
        })() : null,

        // v1.1.0: on-demand operation progress (indeterminate, zero polling, no network loop).
        busy ? h("div", null,
          h("div", { role: "progressbar", "aria-busy": "true", "aria-label": busyLabel(busy), className: "dsh-qingzhou-progress" }, h("i", null)),
          h("div", { style: { fontSize: "11px", opacity: 0.72, marginBottom: "10px" } }, busyLabel(busy) + "（只读扫描 / 移动操作均不删除数据）")
        ) : null,

        // ── 3 Segmented Tabs ──
        h("div", {
          style: {
            display: "flex",
            gap: "6px",
            padding: "4px",
            borderRadius: "9px",
            background: "var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.08)))",
            marginBottom: "12px"
          }
        },
          tabs.map(function (t) {
            var active = activeTab === t.id;
            return h("button", {
              key: t.id,
              onClick: function () { setActiveTab(t.id); },
              style: {
                flex: 1,
                padding: "7px 10px",
                borderRadius: "7px",
                border: active ? "0.5px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.16))" : "0.5px solid transparent",
                cursor: "pointer",
                fontSize: "12px",
                fontWeight: active ? 600 : 500,
                background: active ? "var(--dsw-alias-bg-layer-3, rgba(128,128,128,0.12))" : "transparent",
                color: active ? "var(--dsw-alias-label-primary, inherit)" : "var(--dsw-alias-label-secondary, inherit)",
                opacity: 1,
                boxShadow: active ? "var(--dsw-elevation-soft, 0 1px 2px rgba(15,23,42,0.08))" : "none",
                transition: "all 0.15s ease"
              }
            }, t.label);
          })
        ),

        // ── TAB 1: Overview & 2x2 Preset Cards ──
        activeTab === "overview" ? h("div", null,
          // Card 1: Official session-window trim (v1.6.0 S: moved into Overview; was above tabs)
          (function () {
            var ti = trimInfo || null;
            var actionReady = !!(ti && (ti.canTrim || ti.canForceTrim));
            var forceMode = !!(ti && !ti.canTrim && ti.canForceTrim);
            var receipt = (ti && ti.lastReceipt) || getLastTrimReceipt();
            var tile = { padding: "7px 9px", borderRadius: "8px", background: "rgba(128,128,128,0.06)" };
            return h("div", { style: surfaceCard },
              h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                  h("span", { style: { fontWeight: 700 } }, "收紧当前会话旧轮次（释放 DOM）"),
                  ti && ti.supported
                    ? h(Pill, { bg: "rgba(16,185,129,0.14)", color: "#10b981" }, "官方窗口接口可用")
                    : h(Pill, { bg: "rgba(128,128,128,0.14)", color: "inherit" }, "不可用"),
                  ti && ti.sessionId && !ti.chatMounted
                    ? h(Pill, { bg: "rgba(37,99,235,0.12)", color: "#3b82f6" }, "已定位最近打开的会话")
                    : null
                ),
                h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } },
                  h("button", {
                    style: Object.assign({}, btnBase, { padding: "6px 10px", fontSize: "11px" }),
                    onClick: doCollapseToolGroups
                  }, "收起已展开工具组"),
                  h("button", {
                    style: Object.assign({}, actionReady ? btnPrimary : btnBase, { padding: "6px 13px", fontWeight: 600 }),
                    disabled: !actionReady || trimBusy,
                    onClick: function () { setTrimNotice(""); setTrimConfirm(trimConfirm ? false : true); }
                  }, trimBusy ? "收紧中…" : trimConfirm ? "取消确认" : forceMode ? "仍要收紧（未贴底）" : "收紧旧轮次")
                )
              ),
              h("div", { style: { fontSize: "11px", opacity: 0.76, lineHeight: 1.55, marginBottom: "8px" } },
                "通过官方 session.bufferOlder() 将当前页较早的已加载轮次移回事件源缓冲区，让旧消息行真正卸载；不删数据，上滚到顶部可秒回。也可在聊天顶栏点快捷「收紧」按钮。"
              ),
              h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "8px", fontSize: "12px" } },
                h("div", { style: tile },
                  h("div", { style: { opacity: 0.68, fontSize: "11px" } }, "已挂载消息 / 轮次"),
                  h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, ti ? (ti.mountedMessages.toLocaleString() + " 条 / " + ti.mountedTurns + " 轮") : "读取中…")
                ),
                h("div", { style: tile },
                  h("div", { style: { opacity: 0.68, fontSize: "11px" } }, "已挂载事件"),
                  h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, ti ? ti.mountedEvents.toLocaleString() + " 个" : "—")
                ),
                h("div", { style: tile },
                  h("div", { style: { opacity: 0.68, fontSize: "11px" } }, "当前可裁旧事件 / 消息"),
                  h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, ti ? (ti.trimEvents.toLocaleString() + " 个" + (ti.trimMessages > 0 ? (" / " + ti.trimMessages + " 条") : "")) : "—")
                )
              ),
              ti && !ti.canTrim && ti.reason
                ? h("div", { style: { marginTop: "7px", fontSize: "11px", color: "#f59e0b", lineHeight: 1.5 } }, (forceMode ? "提示：" : "当前不可收紧：") + ti.reason)
                : null,
              trimConfirm
                ? h("div", { style: { marginTop: "8px", fontSize: "12px", padding: "9px 11px", borderRadius: "8px", background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.4)", lineHeight: 1.55 } },
                    h("div", { style: { fontWeight: 700, marginBottom: "3px", color: "#f59e0b" } }, forceMode ? "当前未贴底，确认仍要收紧？" : "确认收紧旧轮次？"),
                    h("div", null, "将把当前页中 " + (ti ? ti.trimEvents : 0) + " 个旧事件（约 " + (ti ? ti.trimMessages : 0) + " 条消息）对应的消息行移出 DOM；上滚到顶部可秒回，不删除数据。" + (forceMode ? "因未贴底，收紧后聊天滚动位置可能重置到尾部。" : "")),
                    h("div", { style: { display: "flex", gap: "8px", marginTop: "7px" } },
                      h("button", { style: btnPrimary, disabled: trimBusy || !actionReady, onClick: function () { doTrimNow(forceMode); } }, trimBusy ? "收紧中…" : forceMode ? "确认仍要收紧" : "确认收紧"),
                      h("button", { style: btnBase, onClick: function () { setTrimConfirm(false); } }, "取消")
                    )
                  )
                : null,
              receipt
                ? h("div", { style: { marginTop: "7px", fontSize: "11px", padding: "6px 9px", borderRadius: "7px", background: "rgba(16,185,129,0.08)", color: "#10b981", lineHeight: 1.5 } },
                    "✓ 上次收紧（" + formatLocalTime(receipt.at) + "）：事件 " + receipt.beforeEvents.toLocaleString() + " → " + receipt.afterEvents.toLocaleString() +
                    (typeof receipt.beforeDom === "number" && typeof receipt.afterDom === "number"
                      ? (" · DOM " + receipt.beforeDom.toLocaleString() + " → " + receipt.afterDom.toLocaleString() +
                          (receipt.beforeDom > 0 ? (" (" + Math.round(((receipt.afterDom - receipt.beforeDom) / receipt.beforeDom) * 100) + "%)") : ""))
                      : "")
                  )
                : null,
              trimNotice && !receipt
                ? h("div", { style: { marginTop: "7px", fontSize: "11px", padding: "6px 9px", borderRadius: "7px", background: "rgba(16,185,129,0.08)", color: "#10b981", lineHeight: 1.5 } }, "✓ " + trimNotice)
                : null
            );
          })(),

          // Card 2: 5 single-purpose switches (v1.6.0 S: replaces 4 empty preset cards + 16 fragmented toggles)
          (function () {
            var th = fenceThresholds(cfg);
            var foldAllOn = cfg.codeFenceHocEnabled !== false || cfg.diffFenceHocEnabled !== false;
            return h("div", { style: Object.assign({}, surfaceCard, { display: "flex", flexDirection: "column", gap: "9px", fontSize: "12px" }) },
              h("div", { style: { fontWeight: 700, fontSize: "13px" } }, "核心护航开关"),
              expRow({
                title: "长对话渲染减负（总开关）",
                desc: "一键启用全部纯显示层优化。内置：侧栏离屏 · 挂机减负 · 聊天容器隔离 · 后台视频暂停 · 面板渲染隔离 · 内存提示 · 结构异常保护（异常自动停用）。关闭即退回纯只读诊断。",
                checked: cfg.intrusiveCssEnabled !== false,
                status: cfg.intrusiveCssEnabled !== false ? "已启用" : "仅只读",
                onChange: function (e) {
                  var on = e.target.checked;
                  persistConfig(Object.assign({}, cfg, {
                    intrusiveCssEnabled: on,
                    cssOffscreenEnabled: on,
                    containIsolationEnabled: true,
                    videoPauseEnabled: true,
                    panelContainEnabled: true,
                    domGuardEnabled: true,
                    memoryHintEnabled: true,
                    hangModeEnabled: on
                  }));
                }
              }),
              instr.autoDisabled
                ? h("div", { style: { padding: "7px 10px", borderRadius: "8px", background: "rgba(239,68,68,0.1)", borderLeft: "3px solid #ef4444", fontSize: "11px", display: "flex", flexDirection: "column", gap: "4px" } },
                    h("div", null, "⚠ 已自动停用：" + instr.reason),
                    h("div", { style: { opacity: 0.82 } },
                      (instr.modules || []).filter(function (m) { return m.tripped || m.frozen; })
                        .map(function (m) { return m.label + (m.frozen ? "（本会话已连续熔断 2 次）" : "（已停用）"); }).join("、")
                    ),
                    h("button", { style: Object.assign({}, btnBase, { padding: "3px 10px", fontSize: "11px", alignSelf: "flex-start" }), onClick: doReenableIntrusive }, "全部重新启用")
                  )
                : null,
              !instr.autoDisabled && instr.warnings && instr.warnings.length
                ? h("div", { style: { padding: "7px 10px", borderRadius: "8px", background: "rgba(245,158,11,0.10)", borderLeft: "3px solid #f59e0b", fontSize: "11px" } },
                    "提示（未熔断）：" + instr.warnings[instr.warnings.length - 1].detail
                  )
                : null,
              expRow({
                title: "超长代码与 Diff 折叠",
                desc: "长代码块折叠（HOC）：超过 " + th.minLines + " 行或 " + th.minChars + " 字符的代码块只渲染前 12 行（非流式，点「展开代码」恢复全文）；超长 Diff / Patch 折叠（HOC）同样处理；含代码块限高（超长代码块自动限高并内部滚动）。",
                checked: foldAllOn,
                disabled: cfg.intrusiveCssEnabled === false,
                status: fenceStats.count > 0 ? ("已折叠 " + fenceStats.count + " 段 · " + fenceStats.lines + " 行") : (foldAllOn ? "待命" : "关闭"),
                onChange: function (e) {
                  var on = e.target.checked;
                  persistConfig(Object.assign({}, cfg, {
                    codeFenceHocEnabled: on,
                    diffFenceHocEnabled: on,
                    codeBlockFoldEnabled: on
                  }));
                }
              }),
              foldAllOn && cfg.intrusiveCssEnabled !== false
                ? h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", fontSize: "11px", paddingLeft: "22px" } },
                    h("span", { style: { opacity: 0.72 } }, "阈值"),
                    h("input", {
                      type: "number", min: FENCE_FOLD_LINES_MIN, max: FENCE_FOLD_LINES_MAX, step: 5, value: th.minLines,
                      style: { width: "60px", padding: "2px 6px", fontSize: "11px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.35)", background: "transparent", color: "inherit" },
                      onChange: function (e) {
                        var v = Number(e.target.value);
                        if (!isFinite(v)) return;
                        persistConfig(Object.assign({}, cfg, { fenceFoldMinLines: Math.max(FENCE_FOLD_LINES_MIN, Math.min(FENCE_FOLD_LINES_MAX, Math.round(v))) }));
                      }
                    }),
                    h("span", { style: { opacity: 0.72 } }, "行 /"),
                    h("input", {
                      type: "number", min: FENCE_FOLD_CHARS_MIN, max: FENCE_FOLD_CHARS_MAX, step: 200, value: th.minChars,
                      style: { width: "74px", padding: "2px 6px", fontSize: "11px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.35)", background: "transparent", color: "inherit" },
                      onChange: function (e) {
                        var v = Number(e.target.value);
                        if (!isFinite(v)) return;
                        persistConfig(Object.assign({}, cfg, { fenceFoldMinChars: Math.max(FENCE_FOLD_CHARS_MIN, Math.min(FENCE_FOLD_CHARS_MAX, Math.round(v))) }));
                      }
                    }),
                    h("span", { style: { opacity: 0.72 } }, "字符"),
                    h("button", {
                      type: "button", style: Object.assign({}, btnBase, { padding: "2px 8px", fontSize: "11px" }),
                      onClick: function () { var n = broadcastFenceCommand("fold"); setMsg(n > 0 ? ("已向 " + n + " 个已挂载代码块发送折叠指令") : "当前页面没有可折叠的代码块"); }
                    }, "全部折叠"),
                    h("button", {
                      type: "button", style: Object.assign({}, btnBase, { padding: "2px 8px", fontSize: "11px" }),
                      onClick: function () { var n = broadcastFenceCommand("expand"); setMsg(n > 0 ? ("已向 " + n + " 个已挂载代码块发送展开指令") : "当前页面没有可展开的代码块"); }
                    }, "全部展开")
                  )
                : null,
              expRow({
                title: "聊天顶栏快捷「收紧」按钮",
                desc: "仅当存在可裁旧轮次，或页面 DOM 达到警戒线时在对话右上角显示轻量入口；平时完全隐藏。",
                checked: cfg.headerTrimPillEnabled !== false,
                status: cfg.headerTrimPillEnabled !== false ? ("警戒 " + (Number(cfg.headerDomWarnThreshold) || 12000).toLocaleString() + " DOM") : "关闭",
                onChange: function (e) { persistConfig(Object.assign({}, cfg, { headerTrimPillEnabled: e.target.checked })); }
              }),
              cfg.headerTrimPillEnabled !== false
                ? h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", fontSize: "11px", paddingLeft: "22px" } },
                    h("span", { style: { opacity: 0.72 } }, "高 DOM 浮层警戒阈值"),
                    h("input", {
                      type: "number", min: HEADER_DOM_WARN_MIN, max: HEADER_DOM_WARN_MAX, step: 1000,
                      value: Number(cfg.headerDomWarnThreshold) || 12000,
                      style: { width: "86px", padding: "2px 6px", fontSize: "11px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.35)", background: "transparent", color: "inherit" },
                      onChange: function (e) {
                        var v = Number(e.target.value);
                        if (!isFinite(v)) return;
                        persistConfig(Object.assign({}, cfg, { headerDomWarnThreshold: Math.max(HEADER_DOM_WARN_MIN, Math.min(HEADER_DOM_WARN_MAX, Math.round(v))) }));
                      }
                    }),
                    h("span", { style: { opacity: 0.65 } }, "DOM（4,000–100,000）")
                  )
                : null,
              expRow({
                title: "侧边栏大会话体积标",
                desc: "在侧边栏行尾为超过 " + (Number(cfg.sessionWarnMB) || 5) + " MB 的膨胀会话标注体积，悬停展示精确大小与活跃天数（零轮询）。",
                checked: cfg.sidebarSizeBadgeEnabled !== false,
                status: cfg.sidebarSizeBadgeEnabled !== false ? "按需显示" : "关闭",
                onChange: function (e) { persistConfig(Object.assign({}, cfg, { sidebarSizeBadgeEnabled: e.target.checked })); }
              }),
              expRow({
                title: "自动收紧旧轮次（默认关）",
                desc: "开启后仅在一轮结束、非流式、贴底且全页 DOM 超阈值时自动执行一次；不删数据、不丢草稿。",
                checked: !!cfg.autoTrimEnabled,
                status: cfg.autoTrimEnabled ? ("阈值 " + (Number(cfg.autoTrimDomThreshold) || 10000).toLocaleString() + " DOM") : "关闭",
                onChange: function (e) { persistConfig(Object.assign({}, cfg, { autoTrimEnabled: e.target.checked })); }
              }),
              cfg.autoTrimEnabled
                ? h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", fontSize: "11px", paddingLeft: "22px" } },
                    h("span", { style: { opacity: 0.72 } }, "自动收紧 DOM 阈值"),
                    h("input", {
                      type: "number", min: AUTO_TRIM_THRESHOLD_MIN, max: AUTO_TRIM_THRESHOLD_MAX, step: 1000,
                      value: Number(cfg.autoTrimDomThreshold) || 10000,
                      style: { width: "86px", padding: "2px 6px", fontSize: "11px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.35)", background: "transparent", color: "inherit" },
                      onChange: function (e) {
                        var v = Number(e.target.value);
                        if (!isFinite(v)) return;
                        persistConfig(Object.assign({}, cfg, { autoTrimDomThreshold: Math.max(AUTO_TRIM_THRESHOLD_MIN, Math.min(AUTO_TRIM_THRESHOLD_MAX, Math.round(v))) }));
                      }
                    }),
                    h("span", { style: { opacity: 0.65 } }, "DOM（3,000–100,000）")
                  )
                : null
            );
          })(),

          // Card 3: Collapsible Experimental & Diagnostics drawer (v1.6.0 S: sole M3 switch + tech details)
          h("div", {
            style: Object.assign({}, surfaceCard, {
              borderStyle: "dashed",
              borderColor: "rgba(245,158,11,0.45)"
            })
          },
            h("div", {
              onClick: function () { setShowExp(!showExp); },
              style: { display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", fontWeight: 600 }
            },
              h("span", null, "实验与排障"),
              h("span", { style: { opacity: 0.7, fontSize: "12px" } }, showExp ? "收起 ▴" : "展开 ▾")
            ),
            showExp ? h("div", { style: { marginTop: "10px", fontSize: "12px", display: "flex", flexDirection: "column", gap: "8px" } },
              h("div", { style: expHint }, "纯显示层优化：不改数据、不写盘，异常自动停用，可随时关闭。"),
              h("div", { style: expGroup },
                h("div", { style: { display: "flex", flexDirection: "column", gap: "5px" } },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                    h("span", { style: expTitle }, "行级离屏（默认关，仅长会话）"),
                    h("span", { style: { display: "flex", gap: "6px" } },
                      ["off", "auto", "on"].map(function (mode) {
                        var label = mode === "off" ? "关闭" : mode === "auto" ? "自动" : "手动";
                        var active = moduleRowOffscreenMode(cfg) === mode;
                        return h("button", {
                          key: mode,
                          disabled: !cfg.intrusiveCssEnabled,
                          style: Object.assign({}, btnBase, {
                            padding: "2px 9px",
                            fontSize: "11px",
                            fontWeight: active ? 600 : 400,
                            borderColor: active ? "rgba(37,99,235,0.55)" : undefined,
                            background: active ? "rgba(37,99,235,0.12)" : undefined
                          }),
                          onClick: function () { persistConfig(Object.assign({}, cfg, { rowOffscreenMode: mode })); }
                        }, label);
                      })
                    )
                  ),
                  h("div", { style: expHint }, "开启后若 10 秒内连续两次异常滚动跳变会自动停用；切会话/分页/流式期间不采样。行级离屏仅跳过屏幕外的布局/绘制，不减少 DOM；出现异常会自动停用对应模块，可随时重新启用。"),
                  smoothStream && moduleRowOffscreenMode(cfg) !== "off"
                    ? h("div", { style: { padding: "7px 10px", borderRadius: "8px", background: "rgba(245,158,11,0.10)", borderLeft: "3px solid #f59e0b", fontSize: "11px", lineHeight: 1.5 } },
                        "⚠ 检测到 dsh-smooth-stream：它会在流式阶段改写消息 DOM，与行级离屏可能相互干扰。建议把行级离屏保持「关闭」（仅提示，不自动改配置）。"
                      )
                    : null,
                  h("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", fontSize: "11px" } },
                    h("label", { style: { cursor: "pointer" } },
                      h("input", {
                        type: "checkbox",
                        checked: !!cfg.acceptanceModeEnabled,
                        disabled: !cfg.intrusiveCssEnabled,
                        onChange: function (e) {
                          var on = e.target.checked;
                          if (on) { acceptanceLog.samples.length = 0; acceptanceLog.startedAt = Date.now(); }
                          persistConfig(Object.assign({}, cfg, { acceptanceModeEnabled: on }));
                        }
                      }), " 验收模式"
                    ),
                    h("button", {
                      style: Object.assign({}, btnBase, { padding: "2px 9px", fontSize: "11px" }),
                      onClick: function () {
                        var ok = exportAcceptanceReport();
                        setMsg(ok ? "已导出验收报告（只读采样 JSON）" : "导出失败：当前环境不支持 Blob 下载");
                      }
                    }, "一键导出报告"),
                    h("span", { style: { opacity: 0.6 } }, instr.acceptanceCount > 0 ? "已采样 " + instr.acceptanceCount + " 条" : "")
                  ),
                  h("div", { style: expHint }, "开启后按四场景自查并导出报告，仅记录，不改变渲染。")
                )
              ),
              h("div", { style: { fontSize: "11px", opacity: 0.72 } },
                "版本：前端 v" + VERSION + " ｜ 后端 " + (verInfo.hostVersion ? "v" + verInfo.hostVersion : "旧版未上报") +
                (verInfo.diskVersion ? " ｜ 磁盘 v" + verInfo.diskVersion : "")
              ),
              h("details", { style: { fontSize: "11px", opacity: 0.8 } },
                h("summary", { style: { cursor: "pointer", fontWeight: 600 } }, "技术详情（排障用）"),
                h("div", { style: { marginTop: "6px", display: "flex", flexDirection: "column", gap: "4px", opacity: 0.85 } },
                  h("div", null, "熔断规则：M3 开启时 10 秒内连续两次异常滚动跳变才停用 M3；layout-shift 0.5 单次或 1 秒累计 1.0、锚点漂移 >2px、可见锚点 0 尺寸、行数断崖 >50% 等才熔断低风险模块；同一会话连续 2 次后保持关闭，可手动重试。"),
                  h("div", null, "离屏仅跳过布局/绘制，不减少 DOM；用户输入/切会话/分页/流式/面板开关/overflow-anchor=none 期间不采样；归因优先级 M3>M4。"),
                  h("div", null, "HOC 折叠：官方 conversation.chat.markdown.fence 全局层，order 90；超过 55 行或 3000 字符的非流式代码块只渲染前 12 行，点「展开代码」恢复全文；不碰 Shiki 子树、不写 React 管理的 DOM。M1 纯 CSS 限高 [data-chat-flow-key] pre；M3 顶层消息行 content-visibility:auto（排除工具组/流式/运行行与末尾 5 行）；M4 仅对消息列 contain: layout style（不含 size）。"),
                  h("div", null, "窗口收紧：官方 sessions.binding → session.bufferOlder()；只裁当前页较早的已加载轮次，要求会话 open、非流式、非分页、贴底（[data-chat-following-tail]）且旧事件全为 durable；自动收紧仅在一轮 running→idle 后触发一次，且全页 DOM ≥ 阈值（默认 10000）；不删除数据，上滚即时恢复。"),
                  h("div", null, "卡顿归因：优先 LoAF（long-animation-frame），输出脚本 / 渲染 / 样式布局三段与 forcedStyleAndLayoutDuration；不支持时回退 LongTask，仅报告总阻塞，不编造分段。节点构成只计顶层消息行，嵌套工具组行只算一次，占比封顶 100%。"),
                  h("div", null, "四场景自查：①切会话后滚动不跳；②上翻分页锚点不漂移；③流式输出不闪烁；④快速滚动回滚位置稳定。任一项异常→关闭并导出报告。")
                )
              )
            ) : null
          )
        ) : null,

        // ── TAB 2: Doctor & Snapshots ──
        activeTab === "doctor" ? (function () {
          var rMem = readRendererMemory();
          var hMem = scan && scan.hostMemory ? scan.hostMemory : null;
          var memDiag = diagnoseMemory(rMem, hMem);
          var isDesktop = typeof window !== "undefined" && window.location && window.location.protocol === "dsh-app:";
          var curSr = readSoftReloadState();
          var srFailed = curSr && curSr.status === "failed";
          var srVerified = curSr && curSr.status === "verified";
          return h("div", null,
            // Memory Attribution & Soft UI Reload Card (zero-polling, on-demand + circuit breaker)
            h("div", { style: surfaceCard },
              h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" } },
                h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                  h("span", { style: { fontWeight: 600 } }, "内存占用"),
                  h(Pill, { bg: memDiag.bg, color: memDiag.color }, memDiag.badge),
                  srVerified
                    ? h(Pill, { bg: "rgba(16,185,129,0.14)", color: "#10b981" }, "软刷新已验证")
                    : srFailed
                      ? h(Pill, { bg: "rgba(245,158,11,0.16)", color: "#f59e0b" }, "上次软刷新异常")
                      : isDesktop
                        ? h(Pill, null, "首次使用需确认")
                        : null
                ),
                h("span", { style: { fontSize: "11px", opacity: 0.65 } }, "软刷新入口在顶部「概览」页")
              ),
              h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "8px", marginBottom: "8px", fontSize: "12px" } },
                h("div", { style: { padding: "8px 10px", borderRadius: "8px", background: "rgba(128,128,128,0.06)" } },
                  h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "前端界面"),
                  h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } },
                    (rMem.jsHeapUsedMB !== null ? (rMem.jsHeapUsedMB + " MB 内存") : "无读数") + " · " + rMem.domNodes.toLocaleString() + " DOM"
                  )
                ),
                h("div", { style: { padding: "8px 10px", borderRadius: "8px", background: "rgba(128,128,128,0.06)" } },
                  h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "后端"),
                  h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } },
                    hMem
                      ? (hMem.rssMB + " MB 内存 · 已运行 " + hMem.uptimeHours + " h")
                      : "点「重新体检」读取"
                  )
                )
              ),
              h("div", { style: { fontSize: "12px", padding: "7px 10px", borderRadius: "7px", background: memDiag.bg, color: memDiag.color, lineHeight: 1.5 } },
                memDiag.advice
              ),
              // Before/After relief receipt after a verified soft reload
              srVerified && typeof curSr.beforeDom === "number" && typeof curSr.afterDom === "number"
                ? h("div", { style: { marginTop: "8px", fontSize: "11px", padding: "6px 10px", borderRadius: "7px", background: "rgba(16,185,129,0.08)", color: "#10b981" } },
                    "✓ 上次软刷新：" +
                    (curSr.beforeHeapMB !== null && curSr.afterHeapMB !== null ? ("前端内存 " + curSr.beforeHeapMB + " MB → " + curSr.afterHeapMB + " MB · ") : "") +
                    "DOM " + curSr.beforeDom.toLocaleString() + " → " + curSr.afterDom.toLocaleString()
                  )
                : null,
              // Circuit breaker warning when a previous soft reload did not settle cleanly
              srFailed
                ? h("div", { style: { marginTop: "8px", fontSize: "12px", padding: "8px 10px", borderRadius: "7px", background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.35)", lineHeight: 1.55 } },
                    h("b", { style: { color: "#f59e0b" } }, "⚠️ 上次软刷新未完成"),
                    h("div", { style: { marginTop: "3px", opacity: 0.9 } },
                      "可能由其他插件的前端重载兼容性导致（数据不受影响）。重启 DSH 即可恢复。"
                    )
                  )
                : null
            ),

            // v1.2.0 A4: read-only data-health check (archive index vs disk; never repairs).
            h("div", { style: surfaceCard },
              h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                h("span", { style: { fontWeight: 600 } }, "数据健康检查（只读）"),
                h("button", { style: btnBase, disabled: !!busy, onClick: doHealthCheck }, health ? "重新检查" : "立即检查")
              ),
              h("div", { style: { fontSize: "11px", opacity: 0.72, lineHeight: 1.5, marginBottom: "8px" } },
                "只读对账归档索引、归档目录与项目缓存，不修改、不修复任何文件。"
              ),
              health
                ? h("div", { style: { display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px" } },
                    h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } },
                      h(Pill, { bg: "rgba(16,185,129,0.14)", color: "#10b981" }, "通过 " + health.summary.ok),
                      health.summary.warn > 0 ? h(Pill, { bg: "rgba(245,158,11,0.16)", color: "#f59e0b" }, "警告 " + health.summary.warn) : null,
                      health.summary.error > 0 ? h(Pill, { bg: "rgba(239,68,68,0.14)", color: "#ef4444" }, "错误 " + health.summary.error) : null,
                      h(Pill, null, "归档 " + health.summary.entries + " 条")
                    ),
                    (health.checks || []).map(function (chk) {
                      var tone = chk.status === "ok" ? "#10b981" : chk.status === "warn" ? "#f59e0b" : "#ef4444";
                      return h("div", { key: chk.id, style: { display: "flex", gap: "8px", alignItems: "baseline", padding: "5px 8px", borderRadius: "6px", background: "rgba(128,128,128,0.05)" } },
                        h("span", { style: { color: tone, fontWeight: 700, flexShrink: 0 } }, chk.status === "ok" ? "✓" : chk.status === "warn" ? "⚠" : "✕"),
                        h("span", { style: { fontFamily: "monospace", fontSize: "11px", flexShrink: 0 } }, chk.id),
                        h("span", { style: { opacity: 0.85 } }, chk.detail)
                      );
                    })
                  )
                : h("div", { style: { fontSize: "11px", opacity: 0.7 } }, "点「立即检查」执行一次只读对账（不会写盘）。")
            ),

            // v1.0.0: read-only node-composition diagnostics (never writes the chat DOM).
            h("div", { style: surfaceCard },
              h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                h("span", { style: { fontWeight: 600 } }, "节点构成诊断（只读）"),
                h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } },
                  h("button", {
                    style: btnBase,
                    onClick: function () {
                      try { setNodeDiag(collectNodeComposition()); } catch (err) { setMsg("统计失败：" + err.message); }
                    }
                  }, "重新统计"),
                  h("button", {
                    style: btnPrimary,
                    disabled: !!(ltDiag && ltDiag.running),
                    onClick: function () {
                      if (ltDiag && !ltDiag.running && ltDiag.supported) setPrevLtDiag(ltDiag);
                      var ok = startLongTaskSampling(NODE_DIAG_SAMPLE_MS, function (state) {
                        setLtDiag(state);
                        if (!state.running && state.supported) {
                          try { setNodeDiag(collectNodeComposition()); } catch {}
                        }
                      });
                      if (!ok) setMsg("当前环境不支持 Long Task 采样");
                    }
                  }, ltDiag && ltDiag.running ? "采样中…（请在聊天区滚动）" : "滚动 5 秒采样"),
                  h("button", {
                    style: loaf && loaf.running ? btnPrimary : btnBase,
                    onClick: function () {
                      if (loaf && loaf.running) stopLoafProfiler();
                      else startLoafProfiler();
                    }
                  }, loaf && loaf.running ? "归因中…（点此停止）" : "30 秒深度归因"),
                  h("button", {
                    style: btnBase,
                    onClick: function () { doExportDiagnostic("md"); }
                  }, "导出报告 MD"),
                  h("button", {
                    style: btnBase,
                    onClick: function () { doExportDiagnostic("json"); }
                  }, "导出 JSON")
                )
              ),
              h("div", { style: { fontSize: "11px", opacity: 0.72, lineHeight: 1.5, marginBottom: "8px" } },
                "纯只读统计，不修改任何聊天节点。只统计顶层消息行（工具组嵌套行只算一次，避免重复计数）；「概览」页的手动收紧可真实减少挂载 DOM。"
              ),
              (function () {
                var d = nodeDiag || null;
                var tile = { padding: "8px 10px", borderRadius: "8px", background: "rgba(128,128,128,0.06)" };
                return h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "8px", fontSize: "12px" } },
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "总 DOM 节点"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, d ? d.totalNodes.toLocaleString() : "—")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "顶层消息行 / 嵌套行"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, d ? (d.topRows.toLocaleString() + " 行 / " + d.nestedRows.toLocaleString() + " 行") : "—")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "工具步骤组（data-step-process）"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } },
                      d ? (d.stepGroups.toLocaleString() + " 组 · " + (d.cvSupported ? "content-visibility 可用" : "不支持离屏")) : "—")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "聊天内 <pre> / HOC 已折叠"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } },
                      d ? (d.preCount.toLocaleString() + " 个 / " + d.foldedFences.toLocaleString() + " 段 · " + d.foldedFenceLines.toLocaleString() + " 行") : "—")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "平均每行节点"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, d ? (d.avgPerRow.toLocaleString() + " 个") : "—")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "最长 10 行节点占比"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, d ? (d.top10Nodes.toLocaleString() + " 个 · " + d.top10SharePct + "%") : "—")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "聊天行节点占全页"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, d ? (d.chatSharePct + "% · " + d.rowsTotalNodes.toLocaleString() + " 个") : "—")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "滚动 5 秒卡顿采样（LoAF / LongTask）"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } },
                      ltDiag
                        ? (ltDiag.supported
                            ? (ltDiag.count + " 次 · 阻塞 " + ltDiag.totalMs + " ms" + (ltDiag.maxMs > 0 ? (" · 最长 " + ltDiag.maxMs + " ms") : "") + (ltDiag.mode === "loaf" ? " · LoAF" : " · LongTask"))
                            : "当前环境不支持")
                        : "未采样"),
                    ltDiag && ltDiag.supported && ltDiag.hasPhaseData
                      ? h("div", { style: { fontWeight: 400, fontSize: "11px", opacity: 0.78, marginTop: "2px" } },
                          "脚本 " + ltDiag.scriptMs + " ｜ 渲染 " + ltDiag.renderMs + " ｜ 样式/布局 " + ltDiag.styleLayoutMs +
                          (ltDiag.forcedStyleLayoutMs > 0 ? (" ｜ 强制 " + ltDiag.forcedStyleLayoutMs) : "") + " ms")
                      : null
                  )
                );
              })(),
              nodeDiag && nodeDiag.longestRows && nodeDiag.longestRows.length > 0
                ? h("div", { style: { marginTop: "8px", fontSize: "11px", opacity: 0.72 } },
                    "节点最多的 10 个顶层行：" + nodeDiag.longestRows.slice(0, 10).join("、") + " 个（行内节点，不含行自身）"
                  )
                : null,
              prevLtDiag && ltDiag && !ltDiag.running && ltDiag.supported && prevLtDiag.supported
                ? (function () {
                    var msDelta = ltDiag.totalMs - prevLtDiag.totalMs;
                    var msPct = prevLtDiag.totalMs > 0 ? Math.round((msDelta / prevLtDiag.totalMs) * 100) : 0;
                    var improved = msDelta <= 0;
                    var tone = improved ? "#10b981" : "#f59e0b";
                    var bg = improved ? "rgba(16,185,129,0.08)" : "rgba(245,158,11,0.08)";
                    return h("div", { style: { marginTop: "8px", fontSize: "11px", padding: "7px 10px", borderRadius: "7px", background: bg, color: tone, lineHeight: 1.55 } },
                      h("b", null, "两次采样对比（上次 → 本次）："),
                      "总阻塞 " + prevLtDiag.totalMs + " → " + ltDiag.totalMs + " ms" +
                      (prevLtDiag.totalMs > 0 ? (" (" + (msDelta > 0 ? "+" : "") + msPct + "%)") : "") +
                      " ｜ 卡顿 " + prevLtDiag.count + " → " + ltDiag.count + " 次" +
                      (prevLtDiag.hasPhaseData && ltDiag.hasPhaseData
                        ? (" ｜ 样式/布局 " + prevLtDiag.styleLayoutMs + " → " + ltDiag.styleLayoutMs + " ms")
                        : "")
                    );
                  })()
                : null,
              loaf ? h("div", { style: { marginTop: "8px", padding: "8px 10px", borderRadius: "8px", background: "rgba(128,128,128,0.05)", fontSize: "12px", display: "flex", flexDirection: "column", gap: "4px" } },
                h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                  h("span", { style: { fontWeight: 600 } }, "30 秒深度归因（LoAF 三阶段 / LongTask 回退）"),
                  h("span", { style: { fontSize: "11px", opacity: 0.72 } },
                    loaf.running ? "采样中…" : (loaf.finishedAt ? "结束于 " + formatLocalTime(loaf.finishedAt) : (loaf.startedAt ? "未完成" : "未采样"))
                  )
                ),
                h("div", { style: { fontWeight: 700, fontSize: "13px" } },
                  loaf.supported
                    ? (loaf.frames + " 次卡顿 · 阻塞 " + loaf.totalMs + " ms · " + (loaf.mode === "loaf" ? "LoAF 三阶段" : "LongTask 回退（仅总阻塞）"))
                    : "当前环境不支持生命动画帧 / LongTask 采样"
                ),
                loaf.supported && loaf.hasPhaseData
                  ? h("div", { style: { fontSize: "11px", opacity: 0.85 } },
                      "脚本 " + loaf.scriptMs + " ms ｜ 渲染 " + loaf.renderMs + " ms ｜ 样式/布局 " + loaf.styleLayoutMs + " ms" +
                      (loaf.forcedStyleLayoutMs > 0 ? (" ｜ 其中强制同步布局 " + loaf.forcedStyleLayoutMs + " ms") : "")
                    )
                  : null,
                loaf.supported && loaf.topScripts && loaf.topScripts.length > 0
                  ? h("div", { style: { fontSize: "11px", opacity: 0.78, lineHeight: 1.5 } },
                      "主要来源：" + loaf.topScripts.map(function (it) { return (it.name || "(anonymous)") + " " + it.ms + " ms"; }).join(" ｜ ")
                    )
                  : null,
                loaf.supported && loaf.mode === "longtask"
                  ? h("div", { style: { fontSize: "11px", opacity: 0.72 } }, "当前浏览器不支持 long-animation-frame：只报告总阻塞，不编造脚本/渲染/样式布局分段。")
                  : null,
                loaf.supported && loaf.running
                  ? h("div", { style: { fontSize: "11px", opacity: 0.72 } }, "可关闭本页去操作聊天区，30 秒后自动停止；后台标签页会自动停表。")
                  : null
              ) : null
            ),
            // v1.1.0: profile environment attribution (read-only; heavy bundles + SQLite store).
            scan && scan.environment ? (function () {
              var env = scan.environment;
              var tile = { padding: "8px 10px", borderRadius: "8px", background: "rgba(128,128,128,0.06)" };
              return h("div", { style: surfaceCard },
                h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                  h("span", { style: { fontWeight: 600 } }, "环境归因（只读）"),
                  h(Pill, { bg: "rgba(37,99,235,0.14)", color: "#2563eb" }, env.profileName ? (env.profileName + " profile") : "未读取到 profile")
                ),
                h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "8px", fontSize: "12px" } },
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "profile 扩展包"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, env.totalBundles + " 个")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "高开销插件"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, (env.heavyBundles ? env.heavyBundles.length : 0) + " 个")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "SQLite 会话存储"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, env.sqliteSessionStoreDetected ? "已检测到" : "未检测到")
                  )
                ),
                env.heavyBundles && env.heavyBundles.length > 0
                  ? h("div", { style: { marginTop: "8px", display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", opacity: 0.8 } },
                      env.heavyBundles.map(function (b) {
                        return h("div", { key: b.id }, "• ", h("b", null, b.label), " — " + b.reason + "（" + b.id + "）");
                      })
                    )
                  : h("div", { style: { marginTop: "8px", fontSize: "11px", opacity: 0.72 } }, "未发现已知高开销扩展包。"),
                env.sqliteSessionStoreDetected
                  ? h("div", { style: { marginTop: "6px", fontSize: "11px", color: "var(--dsw-alias-state-warning-primary, #b45309)" } },
                      "⚠ SQLite 会话存储：" + (env.sqliteSignals || []).join(", ") + "。建议优先使用官方归档，避免与目录冷归档混用。"
                    )
                  : null
              );
            })() : null,
            h("div", { style: surfaceCard },
            h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "10px" } },
              h("span", { style: { fontWeight: 600 } }, "存储与会话（只读）"),
              h("div", { style: { display: "flex", gap: "6px" } },
                scan ? h("button", { style: btnBase, onClick: doCopySummaryForAI }, "复制摘要") : null,
                h("button", { style: btnPrimary, disabled: scanning || !!busy, onClick: function () { doScan(false); } }, scanning ? "扫描中…" : "重新体检")
              )
            ),
            scan ? h("div", { style: { fontSize: "12px" } },
              h("div", { style: { marginBottom: "8px" } },
                "活跃会话：", h("b", null, scan.sessions.totalCount), " 个（", scan.sessions.totalMB, " MB）｜30天前：",
                h("b", null, scan.sessions.buckets.olderThan30d.count), " 个（", scan.sessions.buckets.olderThan30d.mb, " MB）｜近7天：",
                h("b", null, scan.sessions.buckets.recent7d.count), " 个"
              ),
              recommendations.length > 0
                ? h("div", { style: { padding: "9px 11px", borderRadius: "8px", background: "rgba(37,99,235,0.06)", border: "1px solid rgba(37,99,235,0.18)", marginBottom: "10px", display: "flex", flexDirection: "column", gap: "7px" } },
                    h("div", { style: { fontWeight: 600, fontSize: "12px" } }, "建议"),
                    recommendations.map(function (rec) {
                      return h("div", { key: rec.id, style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" } },
                        h("div", { style: { flex: 1 } },
                          h(Pill, { bg: rec.scope === "可优化" ? "rgba(37,99,235,0.14)" : "rgba(128,128,128,0.16)", color: rec.scope === "可优化" ? "#2563eb" : "inherit" }, rec.scope),
                          h("span", { style: { marginLeft: "6px" } }, rec.text)
                        ),
                        rec.actionLabel ? h("button", { style: Object.assign({}, btnBase, { padding: "3px 9px", fontSize: "11px", flexShrink: 0 }), onClick: rec.onAction }, rec.actionLabel) : null
                      );
                    })
                  )
                : h("div", { style: { padding: "8px 10px", borderRadius: "7px", background: "rgba(16,185,129,0.1)", color: "#10b981", marginBottom: "10px" } }, "✓ 状态健康，无需清理。"),

              h("div", { style: { fontWeight: 600, marginBottom: "6px" } }, "插件目录占用（只读）"),
              h("div", { style: { display: "flex", flexDirection: "column", gap: "6px", marginBottom: "10px" } },
                scan.storages.dirs.slice(0, 8).map(function (d) {
                  var pct = Math.max(4, Math.round((d.files / maxStorageFiles) * 100));
                  var barColor = d.severity === "critical" ? "#ef4444" : d.severity === "warn" ? "#f59e0b" : "#3b82f6";
                  return h("div", { key: d.name, style: { padding: "6px 8px", borderRadius: "6px", background: "rgba(128,128,128,0.05)" } },
                    h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "4px" } },
                      h("span", { style: { fontFamily: "monospace", fontWeight: 600 } }, d.name),
                      h("div", { style: { display: "flex", alignItems: "center", gap: "6px" } },
                        h("span", { style: { fontSize: "11px", opacity: 0.8 } }, d.files.toLocaleString() + " 文件 · " + d.mb + " MB"),
                        h(Pill, {
                          bg: d.severity === "critical" ? "rgba(239,68,68,0.15)" : d.severity === "warn" ? "rgba(245,158,11,0.15)" : "rgba(16,185,129,0.14)",
                          color: d.severity === "critical" ? "#ef4444" : d.severity === "warn" ? "#f59e0b" : "#10b981"
                        }, d.severity === "critical" ? "膨胀" : d.severity === "warn" ? "偏高" : "正常"),
                        h("button", { style: Object.assign({}, btnBase, { padding: "2px 8px", fontSize: "11px" }), onClick: function () { doOpenFolder(d.relPath || ("storages/" + d.name)); } }, "打开目录")
                      )
                    ),
                    h("div", { style: { height: "5px", borderRadius: "3px", background: "rgba(128,128,128,0.15)", overflow: "hidden" } },
                      h("div", { style: { width: pct + "%", height: "100%", background: barColor } })
                    )
                  );
                })
              ),

              scan.heavyAssets && scan.heavyAssets.length > 0 ? h("div", null,
                h("div", { style: { fontWeight: 600, marginBottom: "6px" } }, "大体积目录（只读）"),
                scan.heavyAssets.map(function (a) {
                  return h("div", { key: a.name, style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 6px", borderBottom: "1px solid rgba(128,128,128,0.12)" } },
                    h("span", { style: { fontFamily: "monospace" } }, a.name + " · " + a.files.toLocaleString() + " 文件 · " + a.mb + " MB"),
                    h("button", { style: Object.assign({}, btnBase, { padding: "2px 8px", fontSize: "11px" }), onClick: function () { doOpenFolder(a.relPath || a.name); } }, "打开目录")
                  );
                })
              ) : null
            ) : h("div", { style: { opacity: 0.72, fontSize: "12px" } }, "点「立即体检」查看存储明细。")
          ),

          // Before/After Plugin Snapshots with Delta Pills
          h("div", { style: surfaceCard },
            h("div", { style: { fontWeight: 600, marginBottom: "8px" } }, "性能对比快照"),
            h("div", { style: { display: "flex", gap: "6px", alignItems: "center", marginBottom: "10px" } },
              h("input", {
                type: "text",
                placeholder: "备注（如：装插件前）",
                value: snapLabel,
                style: { flex: 1, padding: "5px 9px", fontSize: "12px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.3)", background: "transparent", color: "inherit" },
                onChange: function (e) { setSnapLabel(e.target.value); }
              }),
              h("button", { style: btnPrimary, onClick: doTakeSnapshot }, "拍快照"),
              cfg.snapshots && cfg.snapshots.length > 0
                ? h("button", { style: btnBase, onClick: doClearSnapshots }, "清空")
                : null
            ),
            cfg.snapshots && cfg.snapshots.length > 0 ? h("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } },
              cfg.snapshots.map(function (s, idx) {
                var prev = idx > 0 ? cfg.snapshots[idx - 1] : null;
                return h("div", { key: s.at + idx, style: { padding: "7px 10px", borderRadius: "7px", background: "rgba(128,128,128,0.05)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" } },
                  h("div", null,
                    h("b", null, s.label),
                    h("span", { style: { marginLeft: "8px", fontSize: "11px", opacity: 0.65 } }, formatLocalTime(s.at))
                  ),
                  h("div", { style: { display: "flex", gap: "5px", flexWrap: "wrap" } },
                    h(DeltaPill, { prefix: "DOM", cur: s.domNodes, prev: prev && prev.domNodes }),
                    h(DeltaPill, { prefix: "会话", cur: s.sessionsCount, prev: prev && prev.sessionsCount }),
                    h(DeltaPill, { prefix: "存储文件", cur: s.storageFiles, prev: prev && prev.storageFiles })
                  )
                );
              })
            ) : h("div", { style: { opacity: 0.72, fontSize: "12px" } }, "装插件前后各拍一张，自动对比差值。")
          )
        );
        })() : null,

        // ── TAB 3: Reversible Cold Archive ──
        activeTab === "archive" ? h("div", null,
          h("div", { style: surfaceCard },
            h("div", { style: { fontWeight: 600, marginBottom: "8px" } }, "批量归档"),
            h("div", { style: { display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", fontSize: "12px" } },
              h("label", null, "早于(天): ",
                h("input", {
                  type: "number", min: 0, max: 3650, value: cfg.archiveMinAgeDays, style: { width: "64px" },
                  onChange: function (e) { persistConfig(Object.assign({}, cfg, { archiveMinAgeDays: Number(e.target.value) || 0 })); }
                })
              ),
              h("label", null, "最小体积(MB): ",
                h("input", {
                  type: "number", min: 0, max: 500, value: cfg.archiveMinSizeMB, style: { width: "64px" },
                  onChange: function (e) { persistConfig(Object.assign({}, cfg, { archiveMinSizeMB: Number(e.target.value) || 0 })); }
                })
              ),
              h("button", { style: btnBase, disabled: !!busy, onClick: doPreviewArchive }, "预览归档清单"),
              preview && preview.selectedCount > 0
                ? h("button", { style: btnPrimary, disabled: !!busy, onClick: doRunArchive }, "确认归档 " + preview.selectedCount + " 个会话 (" + preview.totalMB + " MB)")
                : null
            ),
            h("div", { style: { display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", marginTop: "10px", paddingTop: "10px", borderTop: "1px solid rgba(128,128,128,0.14)", fontSize: "12px" } },
              h("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } },
                h("input", {
                  type: "checkbox",
                  checked: !!cfg.autoArchiveEnabled,
                  onChange: function (e) { persistConfig(Object.assign({}, cfg, { autoArchiveEnabled: e.target.checked })); }
                }),
                h("span", { style: { fontWeight: 600 } }, "自动归档"),
                h(Pill, { bg: cfg.autoArchiveEnabled ? "rgba(16,185,129,0.15)" : "rgba(128,128,128,0.16)", color: cfg.autoArchiveEnabled ? "#10b981" : "inherit" }, cfg.autoArchiveEnabled ? "已开启" : "默认关闭")
              ),
              h("label", null, "闲置超过(天): ",
                h("input", {
                  type: "number", min: 1, max: 3650, value: cfg.autoArchiveIdleDays, style: { width: "66px" },
                  onChange: function (e) { persistConfig(Object.assign({}, cfg, { autoArchiveIdleDays: Number(e.target.value) || 1 })); }
                })
              ),
              h("label", null, "每轮最多: ",
                h("input", {
                  type: "number", min: 1, max: 200, value: cfg.autoArchiveMaxSessions, style: { width: "66px" },
                  onChange: function (e) { persistConfig(Object.assign({}, cfg, { autoArchiveMaxSessions: Number(e.target.value) || 20 })); }
                })
              ),
              h("span", { style: { opacity: 0.65 } }, "每 30 分钟检查一次。")
            ),
            preview && preview.previewSample && preview.previewSample.length > 0 ? h("div", { style: { marginTop: "10px", maxHeight: "160px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "4px" } },
              h("div", { style: { fontSize: "11px", opacity: 0.72 } },
                "将归档以下会话（展示前 " + preview.previewSample.length + " / 共 " + preview.selectedCount + " 条）："
              ),
              preview.previewSample.map(function (it) {
                return h("div", { key: it.workspace + "/" + it.sessionId, style: { padding: "4px 8px", borderRadius: "5px", background: "rgba(37,99,235,0.06)", fontSize: "12px", display: "flex", justifyContent: "space-between", gap: "8px" } },
                  h("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: it.title ? 600 : 400 } },
                    it.title || ("未命名会话 (" + it.sessionId.slice(0, 14) + "…)")
                  ),
                  h("span", { style: { fontFamily: "monospace", fontSize: "11px", opacity: 0.72, flexShrink: 0 } }, it.ageDays + "天前 · " + it.mb + " MB")
                );
              })
            ) : null
          ),
          // v1.6.0 C: workspace exemption list (applies to manual batch / auto archive)
          h("div", { style: surfaceCard },
            h("div", { style: { fontWeight: 600, marginBottom: "6px" } }, "工作区豁免"),
            h("div", { style: { fontSize: "11px", opacity: 0.72, lineHeight: 1.5, marginBottom: "8px" } },
              "列在这里的工作区不会被手动批量归档或自动归档，可用于保护正在高频使用的项目。留空表示不豁免任何工作区。"
            ),
            h("div", { style: { display: "flex", gap: "6px", alignItems: "center", marginBottom: "8px", flexWrap: "wrap" } },
              h("input", {
                type: "text",
                placeholder: "工作区路径或名称（如 E:\\dsh-qingzhou）",
                value: wsExemptInput,
                style: { flex: 1, minWidth: "180px", padding: "5px 9px", fontSize: "12px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.3)", background: "transparent", color: "inherit" },
                onChange: function (e) { setWsExemptInput(e.target.value); },
                onKeyDown: function (e) { if (e.key === "Enter") doAddExemptWorkspace(); }
              }),
              h("button", { style: btnBase, disabled: !!busy || !String(wsExemptInput || "").trim(), onClick: doAddExemptWorkspace }, "添加豁免")
            ),
            (cfg.exemptWorkspaces || []).length === 0
              ? h("div", { style: { fontSize: "11px", opacity: 0.65 } }, "当前没有豁免的工作区。")
              : h("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } },
                  cfg.exemptWorkspaces.map(function (ws) {
                    return h("div", { key: ws, style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "5px 8px", borderRadius: "6px", background: "rgba(128,128,128,0.05)", fontSize: "12px" } },
                      h("span", { style: { fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, ws),
                      h("button", { style: Object.assign({}, btnBase, { padding: "2px 8px", fontSize: "11px", flexShrink: 0 }), disabled: !!busy, onClick: function () { doRemoveExemptWorkspace(ws); } }, "移除")
                    );
                  })
                )
          ),
          // v1.6.0 S: large-session picker moved from Overview to Archive
          scan && scan.largeSessions && scan.largeSessions.enabled !== false && scan.largeSessions.items && scan.largeSessions.items.length > 0 ? (function () {
            var largeItems = scan.largeSessions.items;
            var totalMB = largeItems.reduce(function (s, it) { return s + (Number(it.mb) || 0); }, 0);
            var selCount = Object.keys(largeSel).length;
            return h("div", { style: surfaceCard },
              h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                h("span", { style: { fontWeight: 600 } }, "大会话明细"),
                h("span", { style: { fontSize: "11px", opacity: 0.7 } }, "共 " + largeItems.length + " 个（>" + scan.largeSessions.thresholdMB + " MB，约 " + totalMB.toFixed(1) + " MB）")
              ),
              h("div", { style: { fontSize: "11px", opacity: 0.72, lineHeight: 1.5, marginBottom: "8px" } },
                "勾选要归档的会话；归档只移不删，可在下方「已归档会话」还原。10 分钟内活跃的会话会被自动跳过。"
              ),
              h("div", { style: { display: "flex", gap: "6px", marginBottom: "8px", flexWrap: "wrap" } },
                h("button", { style: btnBase, disabled: !!busy, onClick: selectAllLarge }, "全选"),
                h("button", { style: btnBase, disabled: !!busy, onClick: function () { setLargeSel({}); } }, "清空"),
                h("button", { style: btnPrimary, disabled: !!busy || selCount === 0, onClick: doArchiveLargeSelected }, "归档所选" + (selCount > 0 ? "（" + selCount + "）" : ""))
              ),
              h("div", { style: { maxHeight: "220px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "4px" } },
                largeItems.map(function (it) {
                  var k = largeKey(it);
                  return h("label", { key: k, style: { display: "flex", alignItems: "center", gap: "8px", padding: "5px 8px", borderRadius: "6px", background: "rgba(128,128,128,0.04)", cursor: "pointer", fontSize: "12px" } },
                    h("input", { type: "checkbox", checked: !!largeSel[k], onChange: function () { toggleLargeSel(it); } }),
                    h("span", { style: { flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: it.title ? 600 : 400 } },
                      it.title || ("未命名会话 (" + it.sessionId.slice(0, 14) + "…)")
                    ),
                    h("span", { style: { fontFamily: "monospace", fontSize: "11px", opacity: 0.7, flexShrink: 0 } },
                      it.mb + " MB · " + it.ageDays + "天前"
                    )
                  );
                })
              )
            );
          })() : null,
          // v1.6.0 C: reversible attachment/cache cold archive (move-only; never deletes)
          h("div", { style: surfaceCard },
            h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
              h("span", { style: { fontWeight: 600 } }, "附件与缓存冷归档"),
              h("span", { style: { fontSize: "11px", opacity: 0.7 } }, "只移不删 · 可还原")
            ),
            h("div", { style: { fontSize: "11px", opacity: 0.72, lineHeight: 1.5, marginBottom: "8px" } },
              "只处理附件对象与缓存目录（attachments/v1/objects、cache/attachments、cache/v1）中超过活跃保护期且满足年龄/大小条件的文件；移到 sessions-archive/_assets/ 并记录索引，原路径可一键还原。不碰 cache/antigravity-acp 等未知目录，也不动会话文件。"
            ),
            h("div", { style: { display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", fontSize: "12px" } },
              h("label", null, "范围: ",
                h("select", {
                  value: assetScope,
                  style: { padding: "4px 6px", fontSize: "12px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.3)", background: "transparent", color: "inherit" },
                  onChange: function (e) { setAssetScope(e.target.value); }
                },
                  h("option", { value: "all" }, "全部"),
                  h("option", { value: "attachments" }, "仅附件"),
                  h("option", { value: "cache" }, "仅缓存")
                )
              ),
              h("label", null, "早于(天): ",
                h("input", {
                  type: "number", min: 0, max: 3650, value: assetAgeDays, style: { width: "64px" },
                  onChange: function (e) { setAssetAgeDays(Number(e.target.value) || 0); }
                })
              ),
              h("label", null, "最小(KB): ",
                h("input", {
                  type: "number", min: 0, max: 1048576, value: assetMinKB, style: { width: "74px" },
                  onChange: function (e) { setAssetMinKB(Number(e.target.value) || 0); }
                })
              ),
              h("button", { style: btnBase, disabled: !!busy, onClick: doPreviewAssets }, "预览可归档文件"),
              assetPreview && assetPreview.selectedCount > 0
                ? h("button", { style: btnPrimary, disabled: !!busy, onClick: doRunAssetArchive }, "确认归档 " + assetPreview.selectedCount + " 个文件 (" + assetPreview.totalMB + " MB)")
                : null
            ),
            assetPreview ? h("div", { style: { marginTop: "10px" } },
              h("div", { style: { fontSize: "11px", opacity: 0.75, marginBottom: "4px" } },
                "可归档 " + assetPreview.selectedCount + " / 匹配 " + assetPreview.matchedCount + " 个文件 · 共 " + assetPreview.totalMB + " MB · 扫描 " + assetPreview.scannedFiles + " 个（" + assetPreview.scannedMB + " MB）· 活跃保护跳过 " + assetPreview.skippedActive + " 个" +
                (assetPreview.truncated ? " · 已达扫描上限，结果可能不完整" : "")
              ),
              assetPreview.previewSample && assetPreview.previewSample.length > 0 ? h("div", { style: { maxHeight: "150px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "3px" } },
                assetPreview.previewSample.map(function (it) {
                  return h("div", { key: it.relPath, style: { padding: "3px 8px", borderRadius: "5px", background: "rgba(37,99,235,0.06)", fontSize: "11px", display: "flex", justifyContent: "space-between", gap: "8px" } },
                    h("span", { style: { fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, it.relPath),
                    h("span", { style: { flexShrink: 0, opacity: 0.75 } }, it.category + " · " + it.kb + " KB · " + it.ageDays + "天前")
                  );
                })
              ) : null
            ) : null,
            h("div", { style: { marginTop: "12px", paddingTop: "10px", borderTop: "1px solid rgba(128,128,128,0.14)" } },
              h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                h("span", { style: { fontWeight: 600, fontSize: "12px" } }, "已冷归档的附件/缓存"),
                h("div", { style: { display: "flex", gap: "6px", alignItems: "center" } },
                  h("input", {
                    type: "text",
                    placeholder: "搜索路径",
                    value: assetQ,
                    style: { width: "160px", padding: "4px 8px", fontSize: "12px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.3)", background: "transparent", color: "inherit" },
                    onChange: function (e) { setAssetQ(e.target.value); },
                    onKeyDown: function (e) { if (e.key === "Enter") loadAssetArchiveList(assetQ); }
                  }),
                  h("button", { style: Object.assign({}, btnBase, { padding: "3px 9px", fontSize: "11px" }), onClick: function () { loadAssetArchiveList(assetQ); } }, "搜索 / 刷新")
                )
              ),
              assetList ? h("div", null,
                h("div", { style: { fontSize: "11px", opacity: 0.72, marginBottom: "4px" } },
                  "共 " + assetList.totalCount + " 个，匹配 " + assetList.matchedCount + " 个（" + assetList.totalMB + " MB）"
                ),
                assetList.entries && assetList.entries.length > 0 ? h("div", { style: { maxHeight: "220px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "3px" } },
                  assetList.entries.slice(0, 60).map(function (ent) {
                    return h("div", { key: ent.relPath, style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "4px 8px", borderRadius: "6px", background: "rgba(128,128,128,0.04)", fontSize: "11px" } },
                      h("span", { style: { fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
                        ent.relPath + " · " + ent.kb + " KB"
                      ),
                      h("button", { style: Object.assign({}, btnBase, { padding: "2px 8px", fontSize: "11px", flexShrink: 0 }), disabled: !!busy, onClick: function () { doRestoreOneAsset(ent); } }, "还原")
                    );
                  })
                ) : h("div", { style: { fontSize: "11px", opacity: 0.65 } }, "还没有冷归档的附件/缓存文件。")
              ) : h("div", { style: { fontSize: "11px", opacity: 0.65 } }, "点「搜索 / 刷新」查看已归档文件。")
            )
          ),
          h("div", { style: surfaceCard },
            h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" } },
              h("span", { style: { fontWeight: 600 } }, "已归档会话"),
              h("button", { style: Object.assign({}, btnBase, { padding: "3px 9px", fontSize: "11px" }), disabled: !!busy, onClick: doSyncGhostCache }, "修复侧栏残留")
            ),
            h("div", { style: { display: "flex", gap: "6px", alignItems: "center", marginBottom: "10px" } },
              h("input", {
                type: "text",
                placeholder: "搜索标题 / ID / 工作区",
                value: archQ,
                style: { flex: 1, padding: "5px 9px", fontSize: "12px", borderRadius: "6px", border: "1px solid rgba(128,128,128,0.3)", background: "transparent", color: "inherit" },
                onChange: function (e) { setArchQ(e.target.value); },
                onKeyDown: function (e) { if (e.key === "Enter") loadArchiveList(archQ); }
              }),
              h("button", { style: btnPrimary, onClick: function () { loadArchiveList(archQ); } }, "搜索 / 刷新")
            ),
            archList ? h("div", null,
              h("div", { style: { fontSize: "12px", opacity: 0.72, marginBottom: "6px" } },
                "共 " + archList.totalCount + " 个，匹配 " + archList.matchedCount + " 个（" + archList.totalMB + " MB）"
              ),
              h("div", { style: { maxHeight: "260px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "4px" } },
                archList.entries.slice(0, 50).map(function (ent) {
                  return h("div", {
                    key: ent.workspace + "/" + ent.sessionId,
                    style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 8px", borderRadius: "6px", background: "rgba(128,128,128,0.04)" }
                  },
                    h("div", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginRight: "10px" } },
                      h("div", { style: { fontWeight: 600, fontSize: "12px", overflow: "hidden", textOverflow: "ellipsis" } }, ent.title || "未命名会话"),
                      h("div", { style: { fontFamily: "monospace", fontSize: "11px", opacity: 0.65 } },
                        (ent.originalMtimeMs ? formatLocalDate(ent.originalMtimeMs) + " · " : "") +
                        ent.mb + " MB · " + ent.sessionId
                      )
                    ),
                    h("button", { style: Object.assign({}, btnBase, { padding: "3px 10px", fontSize: "11px", flexShrink: 0 }), disabled: !!busy, onClick: function () { doRestoreOne(ent); } }, "还原")
                  );
                })
              )
            ) : h("div", { style: { opacity: 0.7, fontSize: "12px" } }, "点「搜索 / 刷新」查看。")
          )
        ) : null
      );
    }

    // ── v1.3.0 official Fence HOC: lazy-fold long code blocks ────────────────
    // Wraps `conversation.chat.markdown.fence` as the innermost layer (order 90).
    // While streaming or below thresholds it renders `children` untouched; once a
    // long fence is settled it renders a small preview instead, so the host's
    // Shiki-highlighted CodeBlock subtree is never mounted. Expanding mounts the
    // original children (Shiki) under our own toolbar. No DOM is mutated by hand.
    function fenceFoldAllowed() {
      var cfg = runtimeConfig || {};
      if (cfg.intrusiveCssEnabled === false) return false;
      return cfg.codeFenceHocEnabled !== false;
    }

    function diffFenceFoldAllowed() {
      var cfg = runtimeConfig || {};
      if (cfg.intrusiveCssEnabled === false) return false;
      return cfg.diffFenceHocEnabled !== false;
    }

    function fenceThresholds(cfgOverride) {
      var cfg = cfgOverride || runtimeConfig || {};
      var ml = Number(cfg.fenceFoldMinLines);
      var mc = Number(cfg.fenceFoldMinChars);
      if (!isFinite(ml)) ml = FENCE_FOLD_MIN_LINES;
      if (!isFinite(mc)) mc = FENCE_FOLD_MIN_CHARS;
      return {
        minLines: Math.max(FENCE_FOLD_LINES_MIN, Math.min(FENCE_FOLD_LINES_MAX, Math.round(ml))),
        minChars: Math.max(FENCE_FOLD_CHARS_MIN, Math.min(FENCE_FOLD_CHARS_MAX, Math.round(mc)))
      };
    }

    function countDiffLines(lines) {
      var added = 0;
      var removed = 0;
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i];
        if (!ln) continue;
        if (ln.charAt(0) === "+" && ln.indexOf("+++") !== 0) added++;
        else if (ln.charAt(0) === "-" && ln.indexOf("---") !== 0) removed++;
      }
      return { added: added, removed: removed };
    }

    function FenceFoldLayer(props) {
      var lang = String(props && props.lang || "").toLowerCase();
      var code = props && typeof props.code === "string" ? props.code : "";
      var streaming = !!(props && props.streaming);
      var lines = code.split("\n");
      var totalLines = lines.length;
      var totalChars = code.length;
      var excluded = Object.prototype.hasOwnProperty.call(FENCE_EXCLUDED_LANGS, lang);
      var _allowed = React.useState(fenceFoldAllowed);
      var allowed = _allowed[0], setAllowed = _allowed[1];
      var _thresh = React.useState(fenceThresholds);
      var thresh = _thresh[0], setThresh = _thresh[1];
      var eligible = !streaming && !excluded && code.length > 0 && (totalLines >= thresh.minLines || totalChars >= thresh.minChars);
      var _expanded = React.useState(false);
      var expanded = _expanded[0], setExpanded = _expanded[1];
      var _copied = React.useState(false);
      var copied = _copied[0], setCopied = _copied[1];
      var idRef = React.useRef(0);
      if (!idRef.current) idRef.current = ++fenceFoldSeq;
      var copyTimerRef = React.useRef(null);
      var previewSource = lines.slice(0, FENCE_PREVIEW_LINES).join("\n");
      var previewText = previewSource;
      if (previewText.length > FENCE_PREVIEW_MAX_CHARS) {
        previewText = previewText.slice(0, FENCE_PREVIEW_MAX_CHARS) + "\n…";
      }
      var shownChars = Math.min(previewSource.length, FENCE_PREVIEW_MAX_CHARS);
      var hiddenLines = Math.max(0, totalLines - FENCE_PREVIEW_LINES);
      var hiddenChars = Math.max(0, totalChars - shownChars);
      var folded = allowed && eligible && !expanded;

      React.useEffect(function () {
        var onCfg = function () {
          try { setAllowed(fenceFoldAllowed()); } catch {}
          try { setThresh(fenceThresholds()); } catch {}
        };
        var onCmd = function (cmd) {
          if (cmd === "fold") setExpanded(false);
          else if (cmd === "expand") setExpanded(true);
        };
        configListeners.add(onCfg);
        fenceCommandListeners.add(onCmd);
        return function () {
          configListeners.delete(onCfg);
          fenceCommandListeners.delete(onCmd);
        };
      }, []);

      React.useEffect(function () {
        return function () {
          if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
        };
      }, []);

      React.useEffect(function () {
        var id = idRef.current;
        if (folded) {
          foldedFenceMap.set(id, { lines: hiddenLines, chars: hiddenChars });
          emitFenceFoldStats();
        } else if (foldedFenceMap.has(id)) {
          foldedFenceMap.delete(id);
          emitFenceFoldStats();
        }
        return function () {
          if (foldedFenceMap.has(id)) {
            foldedFenceMap.delete(id);
            emitFenceFoldStats();
          }
        };
      }, [folded, hiddenLines, hiddenChars]);

      function markCopied() {
        setCopied(true);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(function () {
          copyTimerRef.current = null;
          setCopied(false);
        }, 1400);
      }

      function fallbackCopy() {
        try {
          if (typeof document === "undefined" || !document.body) return;
          var ta = document.createElement("textarea");
          ta.value = code;
          ta.setAttribute("readonly", "readonly");
          ta.style.position = "fixed";
          ta.style.left = "-9999px";
          ta.style.top = "0";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          var ok = false;
          try { ok = document.execCommand && document.execCommand("copy"); } catch {}
          if (ta.parentNode) ta.parentNode.removeChild(ta);
          if (ok) markCopied();
        } catch {}
      }

      function copyCode() {
        try {
          if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            navigator.clipboard.writeText(code).then(function () { markCopied(); }, function () { fallbackCopy(); });
            return;
          }
        } catch {}
        fallbackCopy();
      }

      if (!allowed || !eligible) return props && props.children !== undefined ? props.children : null;

      var bannerStyle = {
        background: "var(--dsw-alias-markdown-code-block-banner, rgba(128,128,128,0.12))",
        padding: "9px 14px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "12px",
        fontSize: "11px",
        lineHeight: "18px",
        color: "var(--dsw-alias-label-secondary, inherit)"
      };
      var labelStyle = {
        fontFamily: "var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)",
        fontSize: "11px",
        lineHeight: "18px",
        minWidth: 0,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap"
      };
      var actionsStyle = { display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 };
      var actionStyle = {
        background: "transparent",
        border: "none",
        padding: "0",
        margin: "0",
        color: "var(--dsw-alias-label-secondary, #888)",
        font: "inherit",
        fontSize: "11px",
        lineHeight: "18px",
        cursor: "pointer",
        textDecoration: "underline",
        textUnderlineOffset: "2px"
      };
      var langLabel = lang || "code";

      if (folded) {
        var foldSummary = hiddenLines > 0
          ? "已折叠 " + hiddenLines + " 行 / 共 " + totalLines + " 行"
          : "已折叠 " + hiddenChars + " 字符 / 共 " + totalChars + " 字符";
        return h("div", {
          "data-qz-fence-fold": "1",
          style: {
            margin: "16px 0",
            background: "var(--dsw-alias-markdown-code-block, rgba(128,128,128,0.08))",
            borderRadius: "var(--dsw-radius-lg, 10px)",
            color: "var(--dsw-alias-label-primary, inherit)",
            overflow: "hidden"
          }
        },
          h("div", { "data-qz-fence-bar": "1", style: bannerStyle },
            h("div", { style: labelStyle }, langLabel + " · " + foldSummary),
            h("div", { style: actionsStyle },
              h("button", { type: "button", style: actionStyle, onClick: function () { setExpanded(true); } }, "展开代码"),
              h("button", { type: "button", style: actionStyle, onClick: copyCode }, copied ? "已复制" : "复制")
            )
          ),
          h("pre", {
            "data-qz-fence-preview": "1",
            style: {
              margin: "0",
              padding: "16px",
              font: "var(--dsw-font-markdown-code-block, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)",
              whiteSpace: "pre-wrap",
              wordBreak: "break-all",
              overflowX: "auto",
              background: "transparent",
              color: "inherit"
            }
          }, h("code", { style: { fontFamily: "inherit" } }, previewText))
        );
      }

      return h("div", {
        "data-qz-fence-expanded": "1",
        style: {
          margin: "16px 0",
          borderRadius: "var(--dsw-radius-lg, 10px)",
          background: "var(--dsw-alias-markdown-code-block, rgba(128,128,128,0.08))"
        }
      },
        h("div", { "data-qz-fence-bar": "1", style: bannerStyle },
          h("div", { style: labelStyle }, langLabel + " · 已展开（共 " + totalLines + " 行）"),
          h("div", { style: actionsStyle },
            h("button", { type: "button", style: actionStyle, onClick: function () { setExpanded(false); } }, "收起代码"),
            h("button", { type: "button", style: actionStyle, onClick: copyCode }, copied ? "已复制" : "复制")
          )
        ),
        props.children
      );
    }

    // ── v1.5.0 outer Diff/Patch Fence HOC (order -10, keyed on diff/patch) ───
    // Wraps OUTER to official DiffFenceLayer (order 0). Only handles `diff` and
    // `patch` fences; when disabled, streaming, short, or expanded it returns
    // `props.children` verbatim so the official DiffFenceLayer renders natively.
    function DiffFenceFoldLayer(props) {
      var lang = String(props && props.lang || "").toLowerCase();
      var isDiff = lang === "diff" || lang === "patch";
      var code = props && typeof props.code === "string" ? props.code : "";
      var streaming = !!(props && props.streaming);
      var lines = isDiff && code.length > 0 ? code.split("\n") : [];
      var totalLines = lines.length;
      var totalChars = code.length;
      var _allowed = React.useState(diffFenceFoldAllowed);
      var allowed = _allowed[0], setAllowed = _allowed[1];
      var _thresh = React.useState(fenceThresholds);
      var thresh = _thresh[0], setThresh = _thresh[1];
      var eligible = isDiff && !streaming && code.length > 0 && (totalLines >= thresh.minLines || totalChars >= thresh.minChars);
      var _expanded = React.useState(false);
      var expanded = _expanded[0], setExpanded = _expanded[1];
      var _copied = React.useState(false);
      var copied = _copied[0], setCopied = _copied[1];
      var idRef = React.useRef(0);
      if (!idRef.current) idRef.current = ++fenceFoldSeq;
      var copyTimerRef = React.useRef(null);
      var previewSource = lines.slice(0, FENCE_PREVIEW_LINES).join("\n");
      var previewText = previewSource;
      if (previewText.length > FENCE_PREVIEW_MAX_CHARS) {
        previewText = previewText.slice(0, FENCE_PREVIEW_MAX_CHARS) + "\n…";
      }
      var shownChars = Math.min(previewSource.length, FENCE_PREVIEW_MAX_CHARS);
      var hiddenLines = Math.max(0, totalLines - FENCE_PREVIEW_LINES);
      var hiddenChars = Math.max(0, totalChars - shownChars);
      var folded = allowed && eligible && !expanded;

      React.useEffect(function () {
        var onCfg = function () {
          try { setAllowed(diffFenceFoldAllowed()); } catch {}
          try { setThresh(fenceThresholds()); } catch {}
        };
        var onCmd = function (cmd) {
          if (cmd === "fold") setExpanded(false);
          else if (cmd === "expand") setExpanded(true);
        };
        configListeners.add(onCfg);
        fenceCommandListeners.add(onCmd);
        return function () {
          configListeners.delete(onCfg);
          fenceCommandListeners.delete(onCmd);
        };
      }, []);

      React.useEffect(function () {
        return function () {
          if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
        };
      }, []);

      React.useEffect(function () {
        var id = idRef.current;
        if (folded) {
          foldedFenceMap.set(id, { lines: hiddenLines, chars: hiddenChars, kind: "diff" });
          emitFenceFoldStats();
        } else if (foldedFenceMap.has(id)) {
          foldedFenceMap.delete(id);
          emitFenceFoldStats();
        }
        return function () {
          if (foldedFenceMap.has(id)) {
            foldedFenceMap.delete(id);
            emitFenceFoldStats();
          }
        };
      }, [folded, hiddenLines, hiddenChars]);

      function markCopied() {
        setCopied(true);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(function () {
          copyTimerRef.current = null;
          setCopied(false);
        }, 1400);
      }

      function copyCode() {
        try {
          if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            navigator.clipboard.writeText(code).then(function () { markCopied(); }, function () {});
            return;
          }
        } catch {}
      }

      if (!allowed || !eligible) return props && props.children !== undefined ? props.children : null;

      var diffStats = countDiffLines(lines);
      var statTag = (diffStats.added > 0 || diffStats.removed > 0)
        ? ("+" + diffStats.added + " / -" + diffStats.removed + " · ")
        : "";
      var bannerStyle = {
        background: "var(--dsw-alias-markdown-code-block-banner, rgba(128,128,128,0.12))",
        padding: "9px 14px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "12px",
        fontSize: "11px",
        lineHeight: "18px",
        color: "var(--dsw-alias-label-secondary, inherit)"
      };
      var labelStyle = {
        fontFamily: "var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)",
        fontSize: "11px",
        lineHeight: "18px",
        minWidth: 0,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap"
      };
      var actionsStyle = { display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 };
      var actionStyle = {
        background: "transparent",
        border: "none",
        padding: "0",
        margin: "0",
        color: "var(--dsw-alias-label-secondary, #888)",
        font: "inherit",
        fontSize: "11px",
        lineHeight: "18px",
        cursor: "pointer",
        textDecoration: "underline",
        textUnderlineOffset: "2px"
      };

      if (folded) {
        var foldSummary = hiddenLines > 0
          ? "已折叠 " + hiddenLines + " 行 / 共 " + totalLines + " 行"
          : "已折叠 " + hiddenChars + " 字符 / 共 " + totalChars + " 字符";
        return h("div", {
          "data-qz-fence-fold": "1",
          "data-qz-diff-fold": "1",
          style: {
            margin: "16px 0",
            background: "var(--dsw-alias-markdown-code-block, rgba(128,128,128,0.08))",
            borderRadius: "var(--dsw-radius-lg, 10px)",
            color: "var(--dsw-alias-label-primary, inherit)",
            overflow: "hidden"
          }
        },
          h("div", { "data-qz-fence-bar": "1", style: bannerStyle },
            h("div", { style: labelStyle }, lang + " · " + statTag + foldSummary),
            h("div", { style: actionsStyle },
              h("button", { type: "button", style: actionStyle, onClick: function () { setExpanded(true); } }, "展开 Diff"),
              h("button", { type: "button", style: actionStyle, onClick: copyCode }, copied ? "已复制" : "复制")
            )
          ),
          h("pre", {
            "data-qz-fence-preview": "1",
            style: {
              margin: "0",
              padding: "16px",
              font: "var(--dsw-font-markdown-code-block, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)",
              whiteSpace: "pre-wrap",
              wordBreak: "break-all",
              overflowX: "auto",
              background: "transparent",
              color: "inherit"
            }
          }, h("code", { style: { fontFamily: "inherit" } }, previewText))
        );
      }

      return h("div", {
        "data-qz-fence-expanded": "1",
        "data-qz-diff-expanded": "1",
        style: {
          margin: "16px 0",
          borderRadius: "var(--dsw-radius-lg, 10px)",
          background: "var(--dsw-alias-markdown-code-block, rgba(128,128,128,0.08))"
        }
      },
        h("div", { "data-qz-fence-bar": "1", style: bannerStyle },
          h("div", { style: labelStyle }, lang + " · " + statTag + "已展开（共 " + totalLines + " 行）"),
          h("div", { style: actionsStyle },
            h("button", { type: "button", style: actionStyle, onClick: function () { setExpanded(false); } }, "收起 Diff"),
            h("button", { type: "button", style: actionStyle, onClick: copyCode }, copied ? "已复制" : "复制")
          )
        ),
        props.children
      );
    }

    // ── v1.5.0 Chat Header Quick-Trim Micro-Pill ────────────────────────────
    // Registered in `conversation.session.header.utilities` (scope: "session").
    // Event-driven via session/eventSource subscriptions (zero polling), renders
    // null whenever disabled or there are no trimmable older turns.
    function headerTrimPillAllowed() {
      var cfg = runtimeConfig || {};
      return cfg.headerTrimPillEnabled !== false;
    }

    function HeaderTrimPill(props) {
      var sessionId = props && props.sessionId ? String(props.sessionId) : "";
      var _enabled = React.useState(headerTrimPillAllowed);
      var enabled = _enabled[0], setEnabled = _enabled[1];
      var _info = React.useState(function () { return readTrimInfo(sessionId); });
      var info = _info[0], setInfo = _info[1];
      var _confirm = React.useState(false);
      var confirm = _confirm[0], setConfirm = _confirm[1];
      var _reliefOpen = React.useState(false);
      var reliefOpen = _reliefOpen[0], setReliefOpen = _reliefOpen[1];
      var _reloadConfirm = React.useState(false);
      var reloadConfirm = _reloadConfirm[0], setReloadConfirm = _reloadConfirm[1];
      var _flash = React.useState("");
      var flash = _flash[0], setFlash = _flash[1];
      var flashTimerRef = React.useRef(null);

      React.useEffect(function () {
        var alive = true;
        var debounceTimer = null;
        var refresh = function () {
          if (!alive) return;
          try { setInfo(readTrimInfo(sessionId)); } catch {}
        };
        var scheduleRefresh = function () {
          if (!alive) return;
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(function () {
            debounceTimer = null;
            refresh();
          }, 220);
        };
        var onCfg = function () {
          if (!alive) return;
          setEnabled(headerTrimPillAllowed());
          scheduleRefresh();
        };
        var onTrim = function () {
          scheduleRefresh();
        };
        configListeners.add(onCfg);
        trimListeners.add(onTrim);
        var unsubSession = null;
        var unsubEvents = null;
        try {
          var binding = getCurrentSessionBinding(sessionId);
          if (binding && binding.session && typeof binding.session.subscribe === "function") {
            unsubSession = binding.session.subscribe(scheduleRefresh);
          }
          if (binding && binding.eventSource && typeof binding.eventSource.subscribe === "function") {
            unsubEvents = binding.eventSource.subscribe(scheduleRefresh);
          }
        } catch {}
        refresh();
        return function () {
          alive = false;
          configListeners.delete(onCfg);
          trimListeners.delete(onTrim);
          if (debounceTimer) clearTimeout(debounceTimer);
          if (flashTimerRef.current) { clearTimeout(flashTimerRef.current); flashTimerRef.current = null; }
          try { if (typeof unsubSession === "function") unsubSession(); } catch {}
          try { if (typeof unsubEvents === "function") unsubEvents(); } catch {}
        };
      }, [sessionId]);

      if (!enabled) return null;

      function showFlash(text) {
        setFlash(text);
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        if (typeof setTimeout === "function") {
          flashTimerRef.current = setTimeout(function () {
            flashTimerRef.current = null;
            setFlash("");
          }, 3600);
        }
      }

      function runTrim(forceNotAtBottom) {
        setConfirm(false);
        var res = trimCurrentSession({ sessionId: sessionId, forceNotAtBottom: !!forceNotAtBottom });
        if (res && res.ok) {
          var r = res.receipt || {};
          var trimmed = typeof r.trimEvents === "number" ? r.trimEvents : (info ? info.trimEvents : 0);
          showFlash("已收紧 -" + trimmed + "事件");
        } else if (!forceNotAtBottom && res && res.info && res.info.canForceTrim) {
          setConfirm(true);
        }
        try { setInfo(readTrimInfo(sessionId)); } catch {}
      }

      if (flash) {
        return h("span", {
          "data-qz-header-trim-flash": "1",
          style: {
            display: "inline-flex",
            alignItems: "center",
            height: "24px",
            padding: "0 9px",
            borderRadius: "999px",
            fontSize: "11px",
            fontWeight: 500,
            background: "rgba(16,185,129,0.14)",
            color: "#10b981",
            whiteSpace: "nowrap"
          }
        }, "✓ " + flash);
      }

      var canTrim = !!(info && info.canTrim);
      var canForce = !!(info && !info.canTrim && info.canForceTrim);
      var domWarnRaw = Number(runtimeConfig && runtimeConfig.headerDomWarnThreshold);
      var domWarn = isFinite(domWarnRaw) ? Math.max(HEADER_DOM_WARN_MIN, Math.min(HEADER_DOM_WARN_MAX, Math.round(domWarnRaw))) : 12000;
      var highDom = !!(info && info.domNodes >= domWarn);
      if (!canTrim && !canForce && !highDom) return null;

      var pillStyle = {
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        height: "24px",
        padding: "0 9px",
        borderRadius: "999px",
        border: (canForce || (!canTrim && highDom)) ? "1px solid rgba(245,158,11,0.45)" : "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.28))",
        background: (canForce || (!canTrim && highDom)) ? "rgba(245,158,11,0.10)" : "var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.08))",
        color: (canForce || (!canTrim && highDom)) ? "#f59e0b" : "var(--dsw-alias-label-secondary, inherit)",
        fontSize: "11px",
        fontWeight: 500,
        lineHeight: "22px",
        cursor: "pointer",
        whiteSpace: "nowrap"
      };

      // v1.6.0 A: High-DOM relief popover when DOM >= threshold even below 50-message floor.
      if (!canTrim && !canForce && highDom) {
        var domLabel = info.domNodes >= 1000 ? (Math.round(info.domNodes / 1000) + "k") : String(info.domNodes);
        var expandedCount = countExpandedToolGroups();
        var menuBtnStyle = {
          width: "100%",
          textAlign: "left",
          padding: "6px 9px",
          borderRadius: "7px",
          border: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22))",
          background: "var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.08))",
          color: "var(--dsw-alias-label-primary, inherit)",
          fontSize: "11px",
          cursor: "pointer"
        };
        return h("span", { style: { position: "relative", display: "inline-flex", alignItems: "center" } },
          h("button", {
            type: "button",
            "data-qz-header-dom-pill": "1",
            style: pillStyle,
            title: "当前页面 DOM 偏高（" + info.domNodes.toLocaleString() + "），点开可执行快捷减负",
            onClick: function () { setReloadConfirm(false); setReliefOpen(!reliefOpen); }
          }, "DOM " + domLabel),
          reliefOpen
            ? h("div", {
                "data-qz-header-relief-popover": "1",
                style: {
                  position: "absolute",
                  right: 0,
                  top: "calc(100% + 6px)",
                  zIndex: 60,
                  width: "260px",
                  padding: "10px 11px",
                  borderRadius: "10px",
                  border: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.28))",
                  background: "var(--dsw-alias-bg-layer-1, #1b1f27)",
                  color: "var(--dsw-alias-label-primary, inherit)",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.22)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  fontSize: "11px",
                  lineHeight: 1.45
                }
              },
                h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 600 } },
                  h("span", null, "轻舟 · 高 DOM 快捷减负"),
                  h("button", {
                    type: "button",
                    style: { border: "none", background: "transparent", color: "inherit", opacity: 0.65, cursor: "pointer", padding: "0 3px" },
                    onClick: function () { setReliefOpen(false); setReloadConfirm(false); }
                  }, "×")
                ),
                h("div", { style: { opacity: 0.78 } },
                  "当前约 " + info.domNodes.toLocaleString() + " DOM（已挂载 " + info.mountedMessages + " 条消息 / " + info.mountedTurns + " 轮；官方旧轮次收紧需 ≥50 条消息且 ≥2 轮）。"
                ),
                h("button", {
                  type: "button",
                  "data-qz-relief-collapse-tools": "1",
                  style: menuBtnStyle,
                  onClick: function () {
                    var r = collapseExpandedToolGroups();
                    setReliefOpen(false);
                    showFlash(r.collapsed > 0 ? ("已收起 " + r.collapsed + " 个工具组") : "无已展开工具组");
                  }
                }, "收起已展开工具组" + (expandedCount > 0 ? (" (" + expandedCount + ")") : "")),
                h("button", {
                  type: "button",
                  "data-qz-relief-fold-fences": "1",
                  style: menuBtnStyle,
                  onClick: function () {
                    var n = broadcastFenceCommand("fold");
                    setReliefOpen(false);
                    showFlash(n > 0 ? ("已折叠 " + n + " 段代码/Diff") : "无待折叠代码块");
                  }
                }, "折叠全部长代码 / Diff"),
                reloadConfirm
                  ? h("div", { style: { display: "flex", gap: "6px" } },
                      h("button", {
                        type: "button",
                        "data-qz-relief-reload-confirm": "1",
                        style: Object.assign({}, menuBtnStyle, { background: "rgba(245,158,11,0.16)", borderColor: "rgba(245,158,11,0.45)", color: "#f59e0b", fontWeight: 600 }),
                        onClick: function () { setReliefOpen(false); setReloadConfirm(false); triggerSoftReloadDirect(); }
                      }, "确认软刷新"),
                      h("button", {
                        type: "button",
                        style: Object.assign({}, menuBtnStyle, { width: "auto" }),
                        onClick: function () { setReloadConfirm(false); }
                      }, "取消")
                    )
                  : h("button", {
                      type: "button",
                      "data-qz-relief-reload": "1",
                      style: menuBtnStyle,
                      onClick: function () { setReloadConfirm(true); }
                    }, "↻ 软刷新当前页（不中断后台任务）")
              )
            : null
        );
      }

      if (canForce && confirm) {
        return h("span", {
          "data-qz-header-trim-confirm": "1",
          style: { display: "inline-flex", alignItems: "center", gap: "4px" }
        },
          h("button", {
            type: "button",
            style: Object.assign({}, pillStyle, { background: "rgba(245,158,11,0.18)", fontWeight: 600 }),
            title: "当前未贴底，确认后仍将收紧旧轮次（不删数据，上滚可秒回）",
            onClick: function () { runTrim(true); }
          }, "仍要收紧?"),
          h("button", {
            type: "button",
            style: Object.assign({}, pillStyle, { padding: "0 6px" }),
            title: "取消",
            onClick: function () { setConfirm(false); }
          }, "×")
        );
      }

      return h("button", {
        type: "button",
        "data-qz-header-trim": "1",
        style: pillStyle,
        title: canForce
          ? ("当前未贴底，可收紧 " + info.trimEvents + " 个旧事件（点击二次确认；不删数据，上滚可秒回）")
          : ("一键收紧 " + info.trimEvents + " 个旧事件（约 " + info.trimMessages + " 条消息）释放 DOM；不删数据，上滚可秒回"),
        onClick: function () {
          if (canTrim) runTrim(false);
          else setConfirm(true);
        }
      }, "收紧 -" + info.trimEvents);
    }

    // ── v1.6.0 B: Sidebar oversized-session badge & hover info (replaceRisk: none) ──
    function sidebarSizeEnabled() {
      var cfg = runtimeConfig || {};
      return cfg.sidebarSizeBadgeEnabled !== false;
    }

    function SidebarSessionSizeBadge(props) {
      var sessionId = props && props.sessionId ? String(props.sessionId) : "";
      var _enabled = React.useState(sidebarSizeEnabled);
      var enabled = _enabled[0], setEnabled = _enabled[1];
      var _store = React.useState(function () {
        return { loaded: sidebarSizeStore.loaded, thresholdMB: sidebarSizeStore.thresholdMB, byId: sidebarSizeStore.byId };
      });
      var store = _store[0], setStore = _store[1];
      React.useEffect(function () {
        var onCfg = function () { setEnabled(sidebarSizeEnabled()); };
        configListeners.add(onCfg);
        var unsub = subscribeSidebarSizes(function (snap) { setStore(snap); });
        return function () {
          configListeners.delete(onCfg);
          if (typeof unsub === "function") unsub();
        };
      }, []);
      if (!enabled || !sessionId || !store || !store.byId) return null;
      var meta = store.byId[sessionId];
      if (!meta || !(Number(meta.mb) >= (Number(store.thresholdMB) || 5))) return null;
      return h("span", {
        "data-qz-sidebar-size": "1",
        style: {
          display: "inline-flex",
          alignItems: "center",
          padding: "0 5px",
          marginLeft: "4px",
          borderRadius: "999px",
          fontSize: "10px",
          fontFamily: "monospace",
          lineHeight: "16px",
          background: "rgba(245,158,11,0.14)",
          color: "#f59e0b",
          pointerEvents: "none",
          flexShrink: 0
        }
      }, Number(meta.mb).toFixed(meta.mb >= 10 ? 0 : 1) + "M");
    }

    function SidebarSessionHoverInfo(props) {
      var sessionId = props && props.sessionId ? String(props.sessionId) : "";
      var _enabled = React.useState(sidebarSizeEnabled);
      var enabled = _enabled[0], setEnabled = _enabled[1];
      var _store = React.useState(function () {
        return { loaded: sidebarSizeStore.loaded, thresholdMB: sidebarSizeStore.thresholdMB, byId: sidebarSizeStore.byId };
      });
      var store = _store[0], setStore = _store[1];
      React.useEffect(function () {
        var onCfg = function () { setEnabled(sidebarSizeEnabled()); };
        configListeners.add(onCfg);
        var unsub = subscribeSidebarSizes(function (snap) { setStore(snap); });
        return function () {
          configListeners.delete(onCfg);
          if (typeof unsub === "function") unsub();
        };
      }, []);
      if (!enabled || !sessionId || !store || !store.byId) return null;
      var meta = store.byId[sessionId];
      if (!meta) return null;
      var heavy = Number(meta.mb) >= (Number(store.thresholdMB) || 5);
      var old = Number(meta.ageDays) >= 30;
      return h("div", {
        "data-qz-sidebar-hover": "1",
        style: {
          fontSize: "11px",
          lineHeight: 1.45,
          color: heavy ? "#f59e0b" : "var(--dsw-alias-label-secondary, inherit)",
          opacity: heavy ? 0.95 : 0.78
        }
      }, "轻舟 · " + meta.mb + " MB · " + meta.ageDays + " 天前" + (meta.exempt ? " · 工作区已豁免" : (heavy || old) ? " · 可冷归档" : ""));
    }

    // ── v1.6.0 D: Monochrome Settings navigation icon (`settings.section.icon`) ──
    // Pure single-color outline (`currentColor`, zero gradients) matching DSH's 1.4px icon weight.
    function QingzhouSettingsIcon(props) {
      var size = (props && Number(props.size)) || 16;
      return h("svg", {
        width: size,
        height: size,
        viewBox: "0 0 20 20",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.4,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true",
        "data-qz-settings-icon": "1"
      },
        h("path", { d: "M10 3.2L15.4 12.2H10V3.2Z" }),
        h("path", { d: "M8.6 6.2V12.2H4.8L8.6 6.2Z" }),
        h("path", { d: "M3.4 13.8H16.6L15.1 15.8C14.6 16.4 13.9 16.7 13.1 16.7H6.9C6.1 16.7 5.4 16.4 4.9 15.8L3.4 13.8Z" })
      );
    }

    function registerDiffFenceFoldLayer(ctx) {
      try {
        var slots = ctx.get("slots", false);
        if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") {
          return null;
        }
        var disposers = [];
        var keys = [
          { key: "diff", id: DIFF_FENCE_FOLD_SLOT_ID_DIFF },
          { key: "patch", id: DIFF_FENCE_FOLD_SLOT_ID_PATCH }
        ];
        for (var i = 0; i < keys.length; i++) {
          (function (spec) {
            var innerDispose = null;
            var outerDispose = slots.inject("conversation.chat.markdown.fence", function () {
              try {
                var d = slots.register({
                  name: "conversation.chat.markdown.fence",
                  key: spec.key,
                  id: spec.id,
                  order: DIFF_FENCE_FOLD_ORDER
                }, DiffFenceFoldLayer);
                if (typeof d === "function") innerDispose = d;
                return d;
              } catch {}
            });
            disposers.push(function () {
              try { if (typeof innerDispose === "function") innerDispose(); } catch {}
              innerDispose = null;
              try { if (typeof outerDispose === "function") outerDispose(); } catch {}
              outerDispose = null;
            });
          })(keys[i]);
        }
        return function () {
          for (var j = 0; j < disposers.length; j++) {
            try { disposers[j](); } catch {}
          }
          disposers.length = 0;
        };
      } catch {
        return null;
      }
    }

    function registerFenceFoldLayer(ctx) {
      try {
        var slots = ctx.get("slots", false);
        if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") {
          return null;
        }
        var dispose = null;
        var disposeInject = slots.inject("conversation.chat.markdown.fence", function () {
          try {
            var d = slots.register({
              name: "conversation.chat.markdown.fence",
              id: FENCE_FOLD_SLOT_ID,
              order: FENCE_FOLD_ORDER
            }, FenceFoldLayer);
            if (typeof d === "function") dispose = d;
            return d;
          } catch {}
        });
        return function () {
          try { if (typeof dispose === "function") dispose(); } catch {}
          dispose = null;
          try { if (typeof disposeInject === "function") disposeInject(); } catch {}
          disposeInject = null;
        };
      } catch {
        return null;
      }
    }

    function registerHeaderTrimPill(ctx) {
      try {
        var slots = ctx.get("slots", false);
        if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") {
          return null;
        }
        var dispose = null;
        var disposeInject = slots.inject("conversation.session.header.utilities", function () {
          try {
            var d = slots.register({
              name: "conversation.session.header.utilities",
              id: HEADER_TRIM_SLOT_ID,
              order: HEADER_TRIM_ORDER
            }, HeaderTrimPill);
            if (typeof d === "function") dispose = d;
            return d;
          } catch {}
        });
        return function () {
          try { if (typeof dispose === "function") dispose(); } catch {}
          dispose = null;
          try { if (typeof disposeInject === "function") disposeInject(); } catch {}
          disposeInject = null;
        };
      } catch {
        return null;
      }
    }

    function registerSidebarSizeSlots(ctx) {
      try {
        var slots = ctx.get("slots", false);
        if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") {
          return null;
        }
        var disposers = [];
        var specs = [
          { name: "sidebar.session.row.trailing", id: SIDEBAR_SIZE_SLOT_ID, comp: SidebarSessionSizeBadge },
          { name: "sidebar.session.row.hover", id: SIDEBAR_HOVER_SLOT_ID, comp: SidebarSessionHoverInfo }
        ];
        for (var i = 0; i < specs.length; i++) {
          (function (sp) {
            var inner = null;
            var outer = slots.inject(sp.name, function () {
              try {
                var d = slots.register({ name: sp.name, id: sp.id, order: SIDEBAR_SLOT_ORDER }, sp.comp);
                if (typeof d === "function") inner = d;
                return d;
              } catch {}
            });
            disposers.push(function () {
              try { if (typeof inner === "function") inner(); } catch {}
              inner = null;
              try { if (typeof outer === "function") outer(); } catch {}
              outer = null;
            });
          })(specs[i]);
        }
        return function () {
          for (var j = 0; j < disposers.length; j++) { try { disposers[j](); } catch {} }
          disposers.length = 0;
        };
      } catch {
        return null;
      }
    }

    function registerSettingsSectionIcon(ctx) {
      try {
        var slots = ctx.get("slots", false);
        if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") {
          return null;
        }
        var dispose = null;
        var disposeInject = slots.inject("settings.section.icon", function () {
          try {
            var d = slots.register({ name: "settings.section.icon", id: PLUGIN_NAME }, QingzhouSettingsIcon);
            if (typeof d === "function") dispose = d;
            return d;
          } catch {}
        });
        return function () {
          try { if (typeof dispose === "function") dispose(); } catch {}
          dispose = null;
          try { if (typeof disposeInject === "function") disposeInject(); } catch {}
          disposeInject = null;
        };
      } catch {
        return null;
      }
    }

    function registerSettingsSection(ctx) {
      try {
        var slots = ctx.get("slots", false);
        if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") {
          return null;
        }
        var dispose = null;
        var disposeInject = slots.inject("settings.section", function () {
          try {
            var d = slots.register({
              name: "settings.section",
              id: PLUGIN_NAME,
              order: 65,
              label: "轻舟"
            }, SettingsPanel);
            if (typeof d === "function") dispose = d;
            return d;
          } catch {}
        });
        return function () {
          try { if (typeof dispose === "function") dispose(); } catch {}
          dispose = null;
          try { if (typeof disposeInject === "function") disposeInject(); } catch {}
          disposeInject = null;
        };
      } catch {
        return null;
      }
    }

    // v1.4.0: hidden page -> stop the LoAF sampler + video decode; visible -> re-arm
    // general perf and re-evaluate the read-only guard. No deep-sleep DOM writes.
    function installVisibilityPause() {
      if (typeof document === "undefined" || typeof document.addEventListener !== "function") {
        return function () {};
      }
      var onVisibilityChange = function () {
        try {
          if (document.hidden) {
            try { stopGlobalLoaf(); } catch {}
            try { freezeVideos(); } catch {}
          } else {
            try { syncGeneralPerf(); } catch {}
            try { evaluateIntrusiveGuard("visible"); } catch {}
            try { refreshIntrusiveInjection(); } catch {}
          }
        } catch {}
      };
      document.addEventListener("visibilitychange", onVisibilityChange);
      return function () {
        try { document.removeEventListener("visibilitychange", onVisibilityChange); } catch {}
      };
    }

    function apply(ctx) {
      var disposers = [];
      try { activeClientCtx = ctx; } catch {}

      // 1) CSS style element (reacts to live config changes via saveCachedConfig()).
      try {
        applyCssOptimization(runtimeConfig);
        var removeStyleElement = function () {
          try { cleanupIntrusiveProbe(); } catch {}
          try { teardownWindowGuard(); } catch {}
          try {
            var el = typeof document !== "undefined" ? document.getElementById(STYLE_ELEMENT_ID) : null;
            if (el) el.remove();
          } catch {}
        };
        var effect = null;
        try {
          effect = ctx && typeof ctx.effect === "function" ? ctx.effect : null;
        } catch {
          effect = null;
        }
        if (effect) {
          try {
            disposers.push(effect(function () { return removeStyleElement; }));
          } catch {
            disposers.push(removeStyleElement);
          }
        } else {
          disposers.push(removeStyleElement);
        }
      } catch (err) {
        try { console.warn("[dsh-qingzhou] CSS optimization setup failed:", err); } catch {}
      }

      // 1b) v1.3.0+ general performance suite: background video pause + LoAF sampler
      // teardown + v1.4.0 auto-trim session watch (owned by ctx.effect; silently
      // degrades on old hosts). Kept inside the existing effect so ctx.effect count
      // stays unchanged for host compatibility.
      try {
        if (effect) {
          disposers.push(effect(function () {
            try { syncGeneralPerf(); } catch {}
            try { syncAutoTrim(); } catch {}
            return function () {
              try { stopAutoTrimWatch(); } catch {}
              try { teardownGeneralPerf(); } catch {}
              try { activeClientCtx = null; } catch {}
            };
          }));
        } else {
          try { syncGeneralPerf(); } catch {}
          try { syncAutoTrim(); } catch {}
          disposers.push(function () {
            try { stopAutoTrimWatch(); } catch {}
            try { teardownGeneralPerf(); } catch {}
            try { activeClientCtx = null; } catch {}
          });
        }
      } catch (err) {
        try { console.warn("[dsh-qingzhou] general performance setup failed:", err); } catch {}
      }

      // 1c) Visibility pause for the module-level LoAF sampler + video decode.
      try {
        disposers.push(installVisibilityPause());
      } catch {}

      // 2) Settings section slot ("settings.section"), only after Client services are injected.
      try {
        var disposeSection = registerSettingsSection(ctx);
        if (typeof disposeSection === "function") disposers.push(disposeSection);
      } catch (err) {
        try { console.warn("[dsh-qingzhou] settings section registration failed:", err); } catch {}
      }

      // 2a) Monochrome Settings navigation icon ("settings.section.icon").
      try {
        var disposeIcon = registerSettingsSectionIcon(ctx);
        if (typeof disposeIcon === "function") disposers.push(disposeIcon);
      } catch (err) {
        try { console.warn("[dsh-qingzhou] settings section icon registration failed:", err); } catch {}
      }

      // 2b) Outer Diff/Patch Fence HOC (order -10, registered before FenceFoldLayer).
      try {
        var disposeDiffFence = registerDiffFenceFoldLayer(ctx);
        if (typeof disposeDiffFence === "function") disposers.push(disposeDiffFence);
      } catch (err) {
        try { console.warn("[dsh-qingzhou] diff fence HOC registration failed:", err); } catch {}
      }

      // 2c) Official Fence HOC: lazy-fold long code blocks (innermost layer, order 90).
      try {
        var disposeFence = registerFenceFoldLayer(ctx);
        if (typeof disposeFence === "function") disposers.push(disposeFence);
      } catch (err) {
        try { console.warn("[dsh-qingzhou] fence HOC registration failed:", err); } catch {}
      }

      // 2d) Chat header quick-trim micro-pill ("conversation.session.header.utilities").
      try {
        var disposeHeaderTrim = registerHeaderTrimPill(ctx);
        if (typeof disposeHeaderTrim === "function") disposers.push(disposeHeaderTrim);
      } catch (err) {
        try { console.warn("[dsh-qingzhou] header trim pill registration failed:", err); } catch {}
      }

      // 2e) Sidebar oversized-session badge & hover info ("sidebar.session.row.trailing" & ".hover").
      try {
        var disposeSidebar = registerSidebarSizeSlots(ctx);
        if (typeof disposeSidebar === "function") disposers.push(disposeSidebar);
      } catch (err) {
        try { console.warn("[dsh-qingzhou] sidebar size slots registration failed:", err); } catch {}
      }

      // 3) One-shot config refresh from the host (moved out of the factory body).
      try {
        if (typeof fetch === "function") {
          apiGet("config").then(function (res) {
            if (res && res.ok && res.value) saveCachedConfig(res.value);
          }).catch(function () {});
        }
      } catch {}

      // 4) Settle a pending soft-reload attempt recorded before this boot.
      try { settleSoftReloadOnBoot(); } catch {}

      return function dispose() {
        for (var i = 0; i < disposers.length; i++) {
          try {
            var d = disposers[i];
            if (typeof d === "function") d();
          } catch {}
        }
        disposers.length = 0;
      };
    }

    exports.name = PLUGIN_NAME;
    exports.inject = ["slots"];
    exports.apply = apply;
    // Internal hooks for behavior tests only (non-enumerable; never used by DSH).
    try {
      Object.defineProperty(exports, "__test", {
        enumerable: false,
        value: {
          tailPageStartIndex: tailPageStartIndex,
          longFrameSegments: longFrameSegments,
          resolveSessionBinding: resolveSessionBinding,
          getCurrentSessionBinding: getCurrentSessionBinding,
          readTrimInfo: readTrimInfo,
          trimCurrentSession: trimCurrentSession,
          getLastTrimReceipt: getLastTrimReceipt,
          resetTrimReceipt: resetTrimReceipt,
          evaluateAutoTrim: evaluateAutoTrim,
          onAutoTrimSessionEvent: onAutoTrimSessionEvent,
          syncAutoTrim: syncAutoTrim,
          stopAutoTrimWatch: stopAutoTrimWatch,
          collectNodeComposition: collectNodeComposition,
          findZeroSizeVisibleRow: findZeroSizeVisibleRow,
          startLongTaskSampling: startLongTaskSampling,
          stopLongTaskSampling: stopLongTaskSampling,
          HeaderTrimPill: HeaderTrimPill,
          SidebarSessionSizeBadge: SidebarSessionSizeBadge,
          SidebarSessionHoverInfo: SidebarSessionHoverInfo,
          QingzhouSettingsIcon: QingzhouSettingsIcon,
          countExpandedToolGroups: countExpandedToolGroups,
          collapseExpandedToolGroups: collapseExpandedToolGroups,
          buildDiagnosticReport: buildDiagnosticReport,
          setSidebarSizesForTest: function (data) {
            sidebarSizeStore.loaded = true;
            sidebarSizeStore.thresholdMB = (data && Number(data.thresholdMB)) || 5;
            sidebarSizeStore.byId = (data && data.byId) || {};
            emitSidebarSizes();
          },
          DiffFenceFoldLayer: DiffFenceFoldLayer,
          FenceFoldLayer: FenceFoldLayer,
          SettingsPanel: SettingsPanel,
          fenceThresholds: fenceThresholds,
          broadcastFenceCommand: broadcastFenceCommand,
          getDefaultConfig: function () { return Object.assign({}, DEFAULT_CFG); },
          getAutoTrimRuntime: function () { return autoTrimRuntime; },
          setActiveCtx: function (c) { activeClientCtx = c; },
          setRuntimeConfig: function (c) { runtimeConfig = c; },
          resetAutoTrimRuntime: function () {
            try { stopAutoTrimWatch(); } catch {}
            autoTrimRuntime.enabled = false;
            autoTrimRuntime.armed = false;
            autoTrimRuntime.fired = false;
            autoTrimRuntime.sessionId = "";
            autoTrimRuntime.timer = null;
            autoTrimRuntime.sessionUnsub = null;
            autoTrimRuntime.listUnsub = null;
          }
        }
      });
    } catch {}
    return module.exports;
  }
});
} catch (err) {
  if (!/duplicate factory registration/i.test(String(err && err.message || err))) {
    if (typeof queueMicrotask === "function") queueMicrotask(function () { throw err; });
    else setTimeout(function () { throw err; }, 0);
  }
}
