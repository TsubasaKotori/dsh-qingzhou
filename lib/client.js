/**
 * dsh-qingzhou — Browser half (self-contained client bundle, v1.2.0).
 *
 * v1.0.0: independent project built on the early dsh-light-guard code baseline (MIT);
 * package name, API route prefix, mutation header and plugin id are dsh-qingzhou. Read-only composition
 * diagnostics, reversible cold archiver, official settings-page UI; host-side P0
 * security hardening kept (mutation header / fetch timeout / no debug globals).
 *
 * v1.1.0 adds MODULAR selective intrusive rendering, all registered through
 * ctx.effect and fully torn down on unload; every module has its own switch,
 * read-only probe, circuit breaker and cleanup:
 *   - M1 code-block cap (default ON): pure CSS max-height + internal scroll +
 *     layout/style containment; never wraps, decorates or writes React-managed
 *     chat nodes;
 *   - M2 tool-step group offscreen (default ON): content-visibility auto only on
 *     [data-step-process]:not([hidden]):not([data-chat-paging-anchor]), excluding
 *     groups that hold paging anchors, streaming/running nodes or the last rows;
 *     never applied to whole [data-chat-flow-key] rows;
 *   - M3 row-level offscreen (experimental, default OFF): only when the flow is
 *     large and stable; mutually exclusive with M2; requires the four-scenario
 *     acceptance (session switch, paging, streaming, fast scroll) to pass;
 *   - M4 chat containers: contain: layout paint (never size containment);
 *   - G0 read-only guard (default ON): watches scroll jumps, anchor drift,
 *     layout-shift, row-count cliffs, zero-size anchors and post-injection structure
 *     loss; trips the offending module instantly with a panel notice and one-click
 *     re-enable (2 trips per session freeze it); never persists to config;
 *   - master switch intrusiveCssEnabled removes every intrusive rule at once and
 *     falls back to pure read-only diagnosis.
 *
 * v1.2.0 adds the A-line data-safety work (A1 safe segment rules incl. ~ / 255 /
 * Windows reserved names + non-ASCII round-trip, A2 archive failure summaries,
 * A3 0.3 session-API compatibility sentinel, A4 read-only data-health check) and
 * three opt-in render modules:
 *   - M3 row-level offscreen: direct-child selector that excludes groups, paging
 *     anchors, streaming rows and the last 8 rows; DEFAULT OFF, opt-in "auto"
 *     (long sessions) or manual; a built-in read-only acceptance mode + JSON
 *     export gates the default flip until the four-scenario GUI feedback passes;
 *   - M5 experimental data-window clamp (default OFF, dsh.client.external):
 *     lazily patches the session-controller client's own open(), restores by
 *     deleting the own descriptor; the UI states that earlier messages stop
 *     paging in while clamped;
 *   - M6 media lazy-load + background video pause (default ON): every write is
 *     tracked and restored to the exact original attribute state;
 *   - M7 streaming-view CSS neutralisation (Tier1 default ON): probe-driven via
 *     :has() + [data-chat-running], never injected when the probe fails; Tier2
 *     stays opt-in.
 *   - G0 attribution order: M3 > M2 > M4 > M7.
 *
 * Chat rendering stays pure CSS apart from the opt-in, tracked M5/M6 writes above;
 * no JS wrapping, no injected nodes, no scroller inline styles (especially
 * overflow-anchor).
 *
 * DSH 0.3.0 switched its client plugin surface: harness internal client packages
 * (e.g. the session-controller package) are no longer loadable from a plugin
 * factory, and injected Client services cannot be touched inside the factory body.
 * This bundle therefore keeps the factory side-effect free and only registers
 * resources inside apply(ctx) (CSS style element via ctx.effect, settings slot),
 * tearing them down through Cordis disposers.
 *
 * ZERO background polling, ZERO rAF loops, ZERO unsolicited network beacons.
 * Provides:
 *   1. Read-only composition diagnostics (DOM nodes, chat rows, step groups,
 *      paging anchors, node composition, long-task sampling, memory hint);
 *   2. Performance Cockpit settings section (轻舟) with SVG health gauge, preset
 *      cards, segmented tabs, storage bars and the reversible cold archiver;
 *   3. Large-session list with checkboxes for pick-and-archive (reversible move;
 *      running sessions are guarded host-side).
 * (Transcript stream slimming is not patched: DSH 0.3 no longer exposes that surface.)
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
    // v1.0.0: read-only DOM composition diagnostics (doctor tab).
    var VERSION = "1.2.1";
    var API_PREFIX = "dsh-qingzhou";
    var LOCAL_CACHE_KEY = "dsh.qingzhou.config.v1";
    var SOFT_RELOAD_KEY = "dsh.qingzhou.softReload.v1";
    var STYLE_ELEMENT_ID = "dsh-qingzhou-style";
    // v1.2.2: row-level content-visibility is NEVER injected. DSH's chat list is virtualized
    // (@tanstack/react-virtual, overscan 3, ResizeObserver-measured rows); a 96px intrinsic
    // placeholder leaked into the virtualizer's size cache and corrupted offsets/anchoring on
    // fast scroll (rows appeared blank/vanished). Offscreen rows are unmounted anyway, so the
    // isolation was redundant. These legacy names only exist so stale classes left by
    // v1.2.0/v1.2.1 can be cleaned up.
    var ROW_LEGACY_OFFSCREEN_CLASS = "dsh-qingzhou-row-offscreen";
    var ROW_LEGACY_CONTAINMENT_CLASS = "dsh-qingzhou-row-containment";
    var ROW_SCAN_DEBOUNCE_MS = 800; // 500-1000ms: streaming mutations must never flood the main thread
    var SCROLL_IDLE_MS = 200;       // resume light recompute 200ms after the last scroll event
    var DEEP_SLEEP_MS = 45000;      // hidden > 45s: stop every observer/timer and clear resource timings
    var CODE_SCAN_DEBOUNCE_MS = 600;
    var CODE_PRE_MAX_HEIGHT = 280;
    var CODE_WRAP_CLASS = "dsh-qingzhou-code-wrap";
    var CODE_OVERFLOW_CLASS = "dsh-qingzhou-code-overflow";
    var CODE_MASK_CLASS = "dsh-qingzhou-code-mask";
    var CODE_EXPAND_CLASS = "dsh-qingzhou-code-expand";
    var CODE_PRE_CLASS = "dsh-qingzhou-pre-scroll";
    var CODE_EXPANDED_CLASS = "dsh-qingzhou-pre-expanded";
    var CODE_CSS = [
      // v1.2.1: paint containment (`contain: content`) clips the pre to a square paint box and
      // squares off the host code block's rounded bottom corners; layout+style containment keeps
      // the isolation without touching the painted corners.
      "." + CODE_PRE_CLASS + " { max-height: " + CODE_PRE_MAX_HEIGHT + "px; overflow-y: auto; contain: layout style; }",
      "." + CODE_EXPANDED_CLASS + " { max-height: none !important; overflow-y: visible !important; }",
      "." + CODE_WRAP_CLASS + " { position: relative; }",
      "." + CODE_MASK_CLASS + " { position: absolute; left: 0; right: 0; bottom: 0; height: 40px; pointer-events: none; border-bottom-left-radius: 8px; border-bottom-right-radius: 8px; background: linear-gradient(to bottom, transparent, var(--dsw-alias-bg-layer-2, rgba(22,22,24,0.92))); }",
      "." + CODE_EXPAND_CLASS + " { position: absolute; right: 8px; bottom: 8px; z-index: 2; min-height: 24px; padding: 2px 10px; border-radius: 6px; border: 0.5px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.2)); background: var(--dsw-alias-bg-layer-3, rgba(40,40,44,0.92)); color: var(--dsw-alias-label-primary, inherit); font-size: 12px; line-height: 18px; cursor: pointer; }"
    ].join("\n");
    var LONG_TASK_FLUSH_MS = 500; // throttle longtask-driven state updates
    // v1.0.0 generic optimisations (machine independent, opt-out in the settings drawer).
    var STREAM_WINDOW_MS = 500;         // mutation-count window for streaming detection
    var STREAM_MUTATION_THRESHOLD = 24; // added nodes within 500ms => streaming output
    var STREAM_END_MS = 1000;           // streaming considered over after 1s without mutations
    var SESSION_SWITCH_REMOVED = 24;    // bulk removals => session switch / heavy rerender
    var SESSION_QUIET_MS = 600;         // no DOM scans during the first-paint quiet window
    var IDLE_PAUSE_MS = 20000;          // 20s without interaction => pause panel animations
    var MEMORY_HINT_INTERVAL_MS = 15000;
    // v1.0.0: read-only DOM composition diagnostics (doctor tab; pure reads, never edits chat DOM).
    var NODE_DIAG_SAMPLE_MS = 5000;
    // ── v1.1.0 selective intrusive rendering, now MODULAR (G0 guard + M1..M4) ──
    // Red lines: pure CSS injection only. Never write chat DOM, never touch the scroller's
    // inline style (incl. overflow-anchor). DSH 0.3.0-alpha.1 ChatViewport does binary-search
    // anchor measurement with getBoundingClientRect and paging anchors
    // ([data-chat-paging-anchor]), so every selector below excludes those measurement targets.
    var FLOW_SLOT_SELECTOR = '[data-slot="conversation.chat.flow"]';
    var M2_SELECTOR = "[data-step-process]:not([hidden]):not([data-chat-paging-anchor]):not(:has([data-chat-paging-anchor])):not(:has([data-streaming])):not(:has([data-state=running]))";
    var M2_CSS = "/* qz-m2 */ " + M2_SELECTOR + " { content-visibility: auto; contain-intrinsic-size: auto 48px; }";
    // M3 was corrected against the host binary-search/paging evidence: only direct child rows of
    // the flow list, never group seats (paging anchors), never rows under the motion transition,
    // and always skip the last three rows (the host binary-search measurement tail).
    var M3_ROW_SELECTOR = ":is(" + FLOW_SLOT_SELECTOR + ", [data-chat-flow]) > [data-chat-flow-key]:not([data-chat-group-key]):not([data-chat-motion]):not(:nth-last-child(-n+3))";
    var M3_CSS = M3_ROW_SELECTOR + " { content-visibility: auto; contain-intrinsic-size: auto 240px; }";
    // M4: container containment without SIZE containment (size would collapse auto height) and
    // without clipping message rows. Step bodies are already self-clipped, so paint is safe there.
    var M4_CSS = [
      FLOW_SLOT_SELECTOR + " { contain: layout style; }",
      "[data-step-process-body] { contain: layout paint; }"
    ].join("\n");
    // M1 code-block reader (pure CSS): no wrappers, no buttons, the scrollbar itself is the affordance.
    // contain: layout style (paint containment would square off the host's rounded corners, v1.2.1 lesson).
    var CODE_BLOCK_CSS = "[data-chat-flow-key] pre { max-height: " + CODE_PRE_MAX_HEIGHT + "px !important; overflow-y: auto !important; overflow-x: auto; overscroll-behavior: contain; contain: layout style; scrollbar-width: thin; }";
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
    var GUARD_CONTROL_MS = 2500;    // A/B control window: temporarily unmount low-risk modules
    var GUARD_CONTROL_COOLDOWN_MS = 8000;
    var GUARD_SETTLE_SKIP_MS = 1500; // ignore programmatic scrolls right after injection/config change
    var GUARD_LOW_RISK = ["m2", "m4"]; // one scroll jump may never trip these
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
    // v1.2.0: M5 experimental data-window clamp (opt-in; declared external).
    var M5_CLAMPED_MAX_MESSAGES = 120;
    var M5_MIN_TURNS = 3;
    var M5_PATCH_SYMBOL = Symbol.for("dsh-qingzhou.m5.clamp.v1");
    // v1.2.0: M6 media scope is the chat flow only; writes are tracked for exact restore.
    var MEDIA_SCOPE_SELECTOR = '[data-slot="conversation.chat.flow"] img';
    // v1.2.0: M7 streaming-view CSS; Tier1 is probe-gated, Tier2 is opt-in.
    var M7_RUNNING_SELECTOR = "[data-chat-running]";
    var M7_TIER1_CSS = [
      // qz-m7-t1
      '[data-slot="conversation.chat.flow"]:has([data-chat-running]) [data-chat-flow-key]:not(:has([data-chat-running])) { transition: none !important; animation: none !important; }',
      '[data-slot="conversation.chat.flow"]:has([data-chat-running]) [data-chat-flow-key]:not(:has([data-chat-running])) [style*="will-change"] { will-change: auto !important; }'
    ].join("\n");
    var M7_TIER2_CSS = [
      // qz-m7-t2
      '[data-slot="conversation.chat.flow"]:has([data-chat-running]) [data-chat-flow-key]:not(:has([data-chat-running])) * { backdrop-filter: none !important; filter: none !important; }'
    ].join("\n");
    // v1.2.0: M3 acceptance mode = read-only instrumentation + JSON export ONLY.
    var ACCEPTANCE_MAX_SAMPLES = 400;
    var intrusiveModules = {
      m1: newIntrusiveModule("m1", "代码块限高", true),
      m2: newIntrusiveModule("m2", "工具组离屏", true),
      m3: newIntrusiveModule("m3", "行级离屏", false),
      m4: newIntrusiveModule("m4", "容器 containment", true),
      m5: newIntrusiveModule("m5", "数据窗口钳制", false),
      m6: newIntrusiveModule("m6", "媒体懒加载/视频暂停", true),
      m7: newIntrusiveModule("m7", "流式视图降级", true)
    };
    var m5State = { status: "off", detail: "", installed: false, module: null };
    var acceptanceLog = { samples: [], startedAt: 0 };
    // Runtime-only state: M3 settle window, read-only guard sampler and its handles.
    var intrusiveRuntime = {
      autoDisabled: false,
      reason: "",
      stepUnavailable: false,
      m3Active: false,
      m3SuspendedUntil: 0,
      m7Active: false,
      m7SeenRunning: false,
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
        warnings: [],
        warningCount: 0,
        control: null,
        controlTimer: null,
        lastControlAt: 0
      }
    };
    var PANEL_ATTR = "data-dsh-qingzhou-panel";
    var STREAMING_ATTR = "data-dsh-qingzhou-streaming";
    var IDLE_ATTR = "data-dsh-qingzhou-idle";
    var LAZY_MEDIA_ATTR = "data-dsh-qingzhou-lazy";
    // ── v1.0.0 HOTFIX: never touch nodes owned by the official chat list ─────
    // v1.0.0 wrote to React-managed chat DOM (img attributes, stream marker on the
    // scroller) and v1.2.x wrapped <pre> blocks inside the markdown subtree. That broke
    // React reconciliation after a session switch: assistant bubbles could be dropped.
    // Until a virtualizer-safe design is verified, every chat-DOM write is hard-off.
    // Read-only features (scroll yielding, deep sleep, panel isolation, idle pause,
    // memory hint, video pause) stay enabled because they never mutate the chat tree.
    var CHAT_DOM_WRITES_ENABLED = false;
    // Containment WITHOUT size containment: "strict" would collapse auto-height wrappers,
    // "layout paint" isolates panel updates from the chat list while keeping natural height.
    var PANEL_CONTAIN_CSS = "[" + PANEL_ATTR + "].dsh-qingzhou-contain { contain: layout paint; }";
    var PANEL_IDLE_CSS = "[" + PANEL_ATTR + "][" + IDLE_ATTR + "] *, [" + PANEL_ATTR + "][" + IDLE_ATTR + "] *::before, [" + PANEL_ATTR + "][" + IDLE_ATTR + "] *::after { animation-play-state: paused !important; }";
    // Host class hashes are unstable; only inline-style assertions are safe global hooks.
    var STREAM_CSS = [
      "[" + STREAMING_ATTR + "] [style*='backdrop-filter'] { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }",
      "[" + STREAMING_ATTR + "] [style*='will-change'] { will-change: auto !important; }"
    ].join("\n");
    var panelOpen = false;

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
      // Deprecated since v0.8.0 (stream trimming no longer exists in DSH 0.3).
      // Kept so older cached configs still load; no UI consumes it anymore.
      streamGuardEnabled: true,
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
      // v1.0.0 generic renderer optimisations (all low risk, default ON).
      mediaLazyEnabled: true,
      videoPauseEnabled: true,
      panelContainEnabled: true,
      idleAnimPauseEnabled: true,
      streamDegradeEnabled: true,
      sessionSwitchGuardEnabled: true,
      memoryHintEnabled: true,
      // v1.1.0 selective intrusive rendering: master switch (experimental, one click
      // unloads everything) + one flag per module. M1 code-block cap (pure CSS) and
      // M2 narrow step-group offscreen are default ON; M3 row-level offscreen is the
      // experimental opt-in; M4 container containment is default ON.
      intrusiveCssEnabled: true,
      codeBlockFoldEnabled: true,
      stepOffscreenEnabled: true,
      rowOffscreenEnabled: false,
      containIsolationEnabled: true,
      domGuardEnabled: true,
      streamCssTier1Enabled: true,
      streamCssTier2Enabled: false,
      rowOffscreenMode: "off",
      acceptanceModeEnabled: false,
      dataWindowClampEnabled: false,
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
      try { syncDomPerf(); } catch {}
      try { syncGeneralPerf(); } catch {}
      try { syncDataWindowClamp(); } catch {}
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

    // Read-only DOM helpers: they only query; nothing here ever writes the chat tree.
    function chatStepGroups() {
      if (typeof document === "undefined") return [];
      try { return document.querySelectorAll("[data-step-process]"); } catch { return []; }
    }

    function chatFlowContainer() {
      if (typeof document === "undefined") return null;
      try { return document.querySelector(FLOW_SLOT_SELECTOR); } catch { return null; }
    }

    function nonGroupFlowRows() {
      var out = [];
      if (typeof document === "undefined") return out;
      try {
        var nodes = document.querySelectorAll(FLOW_SLOT_SELECTOR + " > [data-chat-flow-key]");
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
      } catch {}
      return false;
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
      var gc = intrusiveRuntime.guard;
      if (gc && gc.control && gc.control.ids.indexOf(id) >= 0 && Date.now() < gc.control.until) return false;
      if (id === "m1") return !!cfg.codeBlockFoldEnabled;
      if (id === "m2") return !!cfg.stepOffscreenEnabled;
      if (id === "m3") return moduleRowOffscreenMode(cfg) !== M3_MODE_OFF;
      if (id === "m4") return !!cfg.containIsolationEnabled;
      if (id === "m5") return !!cfg.dataWindowClampEnabled;
      if (id === "m6") return !!(cfg.mediaLazyEnabled || cfg.videoPauseEnabled);
      if (id === "m7") return !!(cfg.streamCssTier1Enabled || cfg.streamCssTier2Enabled);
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

    // v1.2.0: M7 probes — inject only when the host really renders [data-chat-running]
    // and the engine supports :has(); otherwise stay silent (never inject blind).
    function supportsHasSelector() {
      try {
        if (typeof CSS === "undefined" || typeof CSS.supports !== "function") return false;
        return !!CSS.supports("selector(:has(*))");
      } catch {
        return false;
      }
    }

    function chatStreamingProbe() {
      if (typeof document === "undefined") return false;
      try {
        return !!document.querySelector(FLOW_SLOT_SELECTOR + " " + M7_RUNNING_SELECTOR);
      } catch {
        return false;
      }
    }

    function applyCssOptimization(cfg) {
      if (typeof document === "undefined" || !document.head) return;
      var existing = document.getElementById(STYLE_ELEMENT_ID);
      var rules = [];
      if (cfg.cssOffscreenEnabled) {
        // Sidebar session rows only (never chat rows).
        rules.push("[role='treeitem'][class*='sessionRow'] { content-visibility: auto; contain-intrinsic-size: auto 34px; }");
      }
      var m3Flip = false;
      if (intrusiveStyleWanted(cfg)) {
        // Read-only injection preconditions; silently degrade when the host DOM differs.
        var m2On = moduleEnabled(cfg, "m2") && supportsContentVisibility() && chatStepGroups().length > 0;
        var m3On = m3Eligible(cfg);
        // M2 and M3 are mutually exclusive; M3 wins when it is active.
        if (m3On) m2On = false;
        m3Flip = (!!m3On !== !!intrusiveRuntime.m3Active);
        intrusiveRuntime.m3Active = !!m3On;
        intrusiveRuntime.stepUnavailable = !!moduleEnabled(cfg, "m2") && !m2On;
        if (moduleEnabled(cfg, "m1")) rules.push(CODE_BLOCK_CSS);
        if (m2On) rules.push(M2_CSS);
        if (m3On) rules.push(M3_CSS);
        if (moduleEnabled(cfg, "m4")) rules.push(M4_CSS);
        // M7: probe-driven; CSS stays injected once the running attribute was seen.
        if (chatStreamingProbe()) intrusiveRuntime.m7SeenRunning = true;
        var m7Tier1 = !!(moduleEnabled(cfg, "m7") && cfg.streamCssTier1Enabled !== false && supportsHasSelector() && intrusiveRuntime.m7SeenRunning);
        if (m7Tier1) rules.push(M7_TIER1_CSS);
        if (m7Tier1 && cfg.streamCssTier2Enabled) rules.push(M7_TIER2_CSS);
        intrusiveRuntime.m7Active = m7Tier1;
      } else {
        intrusiveRuntime.m3Active = false;
        intrusiveRuntime.stepUnavailable = false;
        intrusiveRuntime.m7Active = false;
      }
      if (cfg.hangModeEnabled) {
        // Targeted selectors ONLY — never the universal selector (quadruples style matching).
        rules.push(
          "[class*='spinner'], [class*='Spinner'], [class*='pulse'], [class*='Pulse'], [class*='loading'], [class*='Loading'] { animation: none !important; }",
          "[role='main'], main { scroll-behavior: auto !important; }"
        );
      }
      // expGpuLiteEnabled is deprecated: keep the legacy global cap only when M1 is unavailable.
      if (cfg.expGpuLiteEnabled && !(intrusiveStyleWanted(cfg) && moduleEnabled(cfg, "m1"))) {
        rules.push("pre { max-height: 280px !important; overflow: auto !important; contain: content; }");
      }
      if (cfg.panelContainEnabled) rules.push(PANEL_CONTAIN_CSS);
      if (cfg.idleAnimPauseEnabled) rules.push(PANEL_IDLE_CSS);
      if (CHAT_DOM_WRITES_ENABLED && cfg.streamDegradeEnabled) rules.push(STREAM_CSS);
      rules.push(PROGRESS_CSS);
      var cssText = rules.join("\n");
      if (!existing) {
        existing = document.createElement("style");
        existing.id = STYLE_ELEMENT_ID;
        document.head.appendChild(existing);
      }
      if (existing.textContent !== cssText) existing.textContent = cssText;
      var guardNow = intrusiveRuntime.guard;
      if (guardNow && guardNow.installed && !guardNow.control) {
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
        stepUnavailable: !!intrusiveRuntime.stepUnavailable,
        m3Active: !!intrusiveRuntime.m3Active,
        m3Suspended: Date.now() < intrusiveRuntime.m3SuspendedUntil,
        m3Mode: moduleRowOffscreenMode(runtimeConfig || {}),
        m7Active: !!intrusiveRuntime.m7Active,
        acceptanceCount: acceptanceLog.samples.length,
        warningCount: intrusiveRuntime.guard.warningCount || 0,
        warnings: guardWarningsSnapshot(),
        controlActive: !!intrusiveRuntime.guard.control,
        m5Status: m5State.status,
        m5Detail: m5State.detail,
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
          m7Active: !!intrusiveRuntime.m7Active,
          rows: rows.length,
          scrollTop: scroller ? Math.round(scroller.scrollTop) : null,
          scrollHeight: scroller ? Math.round(scroller.scrollHeight) : null,
          firstRowTop: first ? Math.round(first.top) : null,
          lastRowBottom: last ? Math.round(last.bottom) : null,
          streaming: isStreamingNow(),
          viewport: { width: window.innerWidth, height: window.innerHeight },
          guardTrips: acceptanceLog.samples.filter(function () { return false; }).length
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
          support: { contentVisibility: supportsContentVisibility(), has: supportsHasSelector() },
          config: {
            rowOffscreenMode: moduleRowOffscreenMode(runtimeConfig),
            acceptanceModeEnabled: !!runtimeConfig.acceptanceModeEnabled,
            intrusiveCssEnabled: !!runtimeConfig.intrusiveCssEnabled,
            stepOffscreenEnabled: !!runtimeConfig.stepOffscreenEnabled,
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
      intrusiveRuntime.stepUnavailable = false;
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
      resetGuard.control = null;
      resetGuard.skipMotionUntil = 0;
      resetGuard.lastRowCount = 0;
      resetGuard.lastScrollHeight = 0;
      resetGuard.lastSampleAt = 0;
      resetGuard.lastScrollTop = 0;
      if (resetGuard.controlTimer) { try { clearTimeout(resetGuard.controlTimer); } catch {} resetGuard.controlTimer = null; }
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
      if (moduleEnabled(cfg, "m2")) out.push("m2");
      if (moduleEnabled(cfg, "m3")) out.push("m3");
      if (moduleEnabled(cfg, "m4")) out.push("m4");
      if (moduleEnabled(cfg, "m7")) out.push("m7");
      return out;
    }

    // Attribution for layout-shift / scroll-jump / anchor-drift: the most aggressive active
    // module is the suspect (M3 > M2 > M4); M1 is a static cap and is never blamed for motion.
    function attributeIntrusiveIds(cfg) {
      if (moduleEnabled(cfg, "m3")) return ["m3"];
      if (moduleEnabled(cfg, "m2")) return ["m2"];
      if (moduleEnabled(cfg, "m4")) return ["m4"];
      if (moduleEnabled(cfg, "m7")) return ["m7"];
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

    function guardControlCandidates(cfg) {
      var ids = attributeIntrusiveIds(cfg);
      var out = [];
      for (var i = 0; i < ids.length; i++) {
        if (GUARD_LOW_RISK.indexOf(ids[i]) >= 0) out.push(ids[i]);
      }
      return out;
    }

    // A/B control: temporarily unmount low-risk modules. If the next programmatic scroll
    // still jumps with them unmounted, the jump is not attributable and nothing trips.
    function startGuardControlTest(ids) {
      var g = intrusiveRuntime.guard;
      if (!ids || !ids.length) return;
      var now = Date.now();
      if (g.control || now - g.lastControlAt < GUARD_CONTROL_COOLDOWN_MS) return;
      g.lastControlAt = now;
      g.control = { ids: ids.slice(), startedAt: now, until: now + GUARD_CONTROL_MS, secondJump: false };
      try { applyCssOptimization(runtimeConfig); } catch {}
      try { intrusivePublish(); } catch {}
      if (g.controlTimer) { try { clearTimeout(g.controlTimer); } catch {} }
      g.controlTimer = setTimeout(function () {
        g.controlTimer = null;
        var c = g.control;
        if (!c) return;
        var second = !!c.secondJump;
        g.control = null;
        try { applyCssOptimization(runtimeConfig); } catch {}
        if (second) {
          recordGuardWarning("control-excluded", "对照实验：临时撤下 " + c.ids.join("/") + " 后仍出现滚动跳变 → 不归因、不熔断");
        } else {
          recordGuardWarning("control-inconclusive", "对照实验：临时撤下 " + c.ids.join("/") + " 后未再观察到跳变（证据不足），模块保持开启");
        }
        try { intrusivePublish(); } catch {}
      }, GUARD_CONTROL_MS);
    }

    function reportGuardOffense(kind, detail) {
      var cfg = runtimeConfig || {};
      if (!intrusiveStyleWanted(cfg) || cfg.domGuardEnabled === false) return;
      if (kind === "scroll-jump") {
        var g = intrusiveRuntime.guard;
        if (g.control) {
          g.control.secondJump = true;
          recordGuardWarning("scroll-jump-control", String(detail) + "；对照窗口内再次跳变，不归因");
          return;
        }
        recordGuardWarning("scroll-jump", String(detail) + "；仅记录，低风险模块不因单次跳变熔断");
        var candidates = guardControlCandidates(cfg);
        if (candidates.length) startGuardControlTest(candidates);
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
        var el = document.querySelector(FLOW_SLOT_SELECTOR + " > [data-chat-flow-key]");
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

    function styleHasM2() {
      try {
        var el = document.getElementById(STYLE_ELEMENT_ID);
        return !!(el && el.textContent && el.textContent.indexOf("/* qz-m2 */") >= 0);
      } catch { return false; }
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
      if (g.controlTimer) { try { clearTimeout(g.controlTimer); } catch {} g.controlTimer = null; }
      g.control = null;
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
      g.shiftArmedAt = Date.now() + 1200;
      g.shiftWindowStart = 0;
      g.shiftSum = 0;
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

      // M2 retry: tool groups can mount after the initial apply; inject once they appear.
      if (moduleEnabled(cfg, "m2") && !intrusiveRuntime.m3Active && !styleHasM2()) {
        try {
          if (chatStepGroups().length > 0) refreshIntrusiveInjection();
        } catch {}
      }

      // Structural probe: visible anchor row with zero size (layout breakage).
      var scroller = g.scrollEl;
      if (scroller) {
        var cand = currentAnchorCandidate(scroller);
        if (cand && cand.el) {
          try {
            var cr = cand.el.getBoundingClientRect();
            var winH0 = typeof window !== "undefined" ? window.innerHeight : 0;
            var visible = cr.bottom > 0 && cr.top < winH0;
            var rectCount = cand.el.getClientRects ? cand.el.getClientRects().length : 0;
            if (visible && cr.width === 0 && cr.height === 0 && rectCount > 0) {
              reportGuardOffense("zero-size", "检测到可见消息行尺寸为 0（布局异常），已熔断侵入式模块");
              return;
            }
          } catch {}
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
        if (allRows === 0 && mounted && !isSessionQuietWindow()) {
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
      if (moduleEnabled(cfg, "m2")) {
        var steps = chatStepGroups();
        if (steps.length === 0) {
          intrusiveRuntime.stepUnavailable = true;
        } else {
          intrusiveRuntime.stepUnavailable = false;
          var winH = typeof window !== "undefined" && window.innerHeight ? window.innerHeight : 0;
          for (var i = 0; i < steps.length && i < 24; i++) {
            var el = steps[i];
            try {
              if (el.hasAttribute("hidden") || el.hasAttribute("data-chat-paging-anchor")) continue;
              var rect = el.getBoundingClientRect();
              var inView = rect.bottom > 0 && rect.top < winH;
              if (inView && rect.height === 0 && el.childElementCount > 0) {
                tripIntrusive("检测到工具步骤组在视口内高度为 0（离屏样式可能误伤）", ["m2"]);
                return;
              }
            } catch {}
          }
        }
      }
      runGuardSample(stage);
      intrusivePublish();
    }

    // ── 2.6) v1.2.0 generic DOM-performance controller ──────────────────────
    // (a) Row-level offscreen isolation was REMOVED in v1.2.2. The host chat list is
    //     virtualized by @tanstack/react-virtual (overscan 3 + ResizeObserver-measured
    //     rows); an intrinsic-size placeholder on those rows polluted the virtualizer's
    //     size cache and could break offsets/anchoring on fast scroll, so the plugin now
    //     only cleans up stale row classes left by v1.2.0/v1.2.1.
    // (b) Scroll yielding: while the chat scroller is scrolling, every DOM scan is
    //     skipped; 200ms after the last scroll event one light recompute runs.
    // (c) Deep sleep: after 45s hidden, every observer/timer is stopped and resource
    //     timings are cleared; becoming visible re-initialises them on demand.
    // (d) Code-block UX: long <pre> blocks are capped (280px, internal scroll) and get
    //     a gradient mask + "展开代码" button that restores the full block. Detection
    //     is debounced (600ms) so streaming output never floods the main thread.
    var domPerf = {
      container: null,
      scrollHandler: null,
      scrolling: false,
      scrollIdleTimer: null,
      scanTimer: null,
      codeScanTimer: null,
      rowObserver: null,
      resizeObserver: null,
      deepSleepTimer: null,
      deepAsleep: false,
      running: false
    };

    function chatFlowRows() {
      if (typeof document === "undefined") return [];
      var nodes = document.querySelectorAll("[data-chat-flow-key]");
      var rows = [];
      for (var i = 0; i < nodes.length && rows.length < 600; i++) {
        if (nodes[i] && nodes[i].nodeType === 1) rows.push(nodes[i]);
      }
      return rows;
    }

    function cleanupRowClasses() {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (typeof document === "undefined") return;
      var nodes = document.querySelectorAll("." + ROW_LEGACY_OFFSCREEN_CLASS + ", ." + ROW_LEGACY_CONTAINMENT_CLASS);
      for (var i = 0; i < nodes.length; i++) {
        try { nodes[i].classList.remove(ROW_LEGACY_OFFSCREEN_CLASS); nodes[i].classList.remove(ROW_LEGACY_CONTAINMENT_CLASS); } catch {}
      }
    }

    function findScrollHost() {
      if (typeof document === "undefined") return null;
      var rows = chatFlowRows();
      if (!rows.length) return null;
      var el = rows[0].parentElement;
      while (el && el !== document.body) {
        try {
          var st = window.getComputedStyle ? window.getComputedStyle(el) : null;
          var oy = st ? st.overflowY : "";
          if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight) return el;
        } catch {}
        el = el.parentElement;
      }
      return null;
    }

    function ensureScrollListener() {
      if (typeof document === "undefined") return;
      var host = domPerf.container && domPerf.container.isConnected ? domPerf.container : findScrollHost();
      if (!host || host === domPerf.container) return;
      detachScrollListener();
      domPerf.container = host;
      domPerf.scrollHandler = function () {
        domPerf.scrolling = true;
        if (domPerf.scrollIdleTimer) clearTimeout(domPerf.scrollIdleTimer);
        domPerf.scrollIdleTimer = setTimeout(function () {
          domPerf.scrollIdleTimer = null;
          domPerf.scrolling = false;
          cleanupRowClasses();                     // drop stale classes from v1.2.0/v1.2.1
          scheduleCodeScan(CODE_SCAN_DEBOUNCE_MS); // re-measure code overflow after settle
        }, SCROLL_IDLE_MS);
      };
      try { host.addEventListener("scroll", domPerf.scrollHandler, { passive: true }); }
      catch { host.addEventListener("scroll", domPerf.scrollHandler); }
    }

    function detachScrollListener() {
      if (domPerf.scrollIdleTimer) { clearTimeout(domPerf.scrollIdleTimer); domPerf.scrollIdleTimer = null; }
      domPerf.scrolling = false;
      if (domPerf.container && domPerf.scrollHandler) {
        try { domPerf.container.removeEventListener("scroll", domPerf.scrollHandler); } catch {}
      }
      domPerf.container = null;
      domPerf.scrollHandler = null;
    }

    function scheduleRowScan(delay) {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (typeof document === "undefined") return;
      if (domPerf.scanTimer) clearTimeout(domPerf.scanTimer);
      var scanWait = typeof delay === "number" ? delay : ROW_SCAN_DEBOUNCE_MS;
      if (isSessionQuietWindow()) scanWait = Math.max(scanWait, sessionQuietRemaining());
      domPerf.scanTimer = setTimeout(function () {
        domPerf.scanTimer = null;
        if (document.hidden || domPerf.scrolling || isSessionQuietWindow()) return;
        ensureScrollListener();
        cleanupRowClasses();
        scheduleCodeScan(CODE_SCAN_DEBOUNCE_MS);
      }, scanWait);
    }

    function startRowObserver() {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (domPerf.rowObserver || typeof MutationObserver !== "function" || !document.body) return;
      try {
        domPerf.rowObserver = new MutationObserver(function () {
          if (typeof document !== "undefined" && document.hidden) return;
          scheduleRowScan();
        });
        domPerf.rowObserver.observe(document.body, { childList: true, subtree: true });
      } catch {}
    }

    function startResizeObserver() {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (domPerf.resizeObserver || typeof ResizeObserver !== "function") return;
      try {
        domPerf.resizeObserver = new ResizeObserver(function () { scheduleRowScan(250); });
        if (domPerf.container) domPerf.resizeObserver.observe(domPerf.container);
        var rows = chatFlowRows();
        if (rows.length && rows[0].parentElement) domPerf.resizeObserver.observe(rows[0].parentElement);
      } catch {}
    }

    function stopObservers() {
      if (domPerf.rowObserver) { try { domPerf.rowObserver.disconnect(); } catch {} domPerf.rowObserver = null; }
      if (domPerf.resizeObserver) { try { domPerf.resizeObserver.disconnect(); } catch {} domPerf.resizeObserver = null; }
    }

    function scheduleCodeScan(delay) {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (typeof document === "undefined") return;
      if (!runtimeConfig || !runtimeConfig.cssOffscreenEnabled) return;
      if (domPerf.codeScanTimer) clearTimeout(domPerf.codeScanTimer);
      var codeWait = typeof delay === "number" ? delay : CODE_SCAN_DEBOUNCE_MS;
      if (isSessionQuietWindow()) codeWait = Math.max(codeWait, sessionQuietRemaining());
      domPerf.codeScanTimer = setTimeout(function () {
        domPerf.codeScanTimer = null;
        if (document.hidden || domPerf.scrolling || isSessionQuietWindow()) return;
        if (isStreamingActive()) { scheduleCodeScan(CODE_SCAN_DEBOUNCE_MS); return; }
        scanCodeBlocks();
      }, codeWait);
    }

    function ensureCodeWrapper(pre) {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      var wrap = pre.parentElement;
      if (wrap && wrap.classList && wrap.classList.contains(CODE_WRAP_CLASS)) return wrap;
      wrap = document.createElement("div");
      wrap.className = CODE_WRAP_CLASS;
      try {
        if (!pre.parentNode) return null;
        pre.parentNode.insertBefore(wrap, pre);
        wrap.appendChild(pre);
      } catch { return null; }
      return wrap;
    }

    function removeCodeOverflowUi(wrap) {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (!wrap) return;
      try { wrap.classList.remove(CODE_OVERFLOW_CLASS); } catch {}
      var mask = wrap.querySelector("." + CODE_MASK_CLASS);
      if (mask) mask.remove();
      var btn = wrap.querySelector("." + CODE_EXPAND_CLASS);
      if (btn) btn.remove();
    }

    function unwrapCodeBlock(wrap) {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      try {
        var pre = wrap.querySelector("pre");
        if (pre && pre.parentElement === wrap) {
          try { pre.classList.remove(CODE_PRE_CLASS); pre.classList.remove(CODE_EXPANDED_CLASS); } catch {}
          if (wrap.parentNode) wrap.parentNode.insertBefore(pre, wrap);
        }
        wrap.remove();
      } catch {}
    }

    // v1.2.1: walk up from the <pre> until an element with a rounded bottom corner is found,
    // so the gradient mask matches the host code block's radius instead of squaring it off.
    function findBottomCornerRadius(el) {
      try {
        var node = el;
        for (var i = 0; i < 4 && node; i++) {
          var st = window.getComputedStyle(node);
          var bl = parseFloat(st.borderBottomLeftRadius) || 0;
          var br = parseFloat(st.borderBottomRightRadius) || 0;
          if (bl > 0 || br > 0) return Math.max(bl, br, 8);
          node = node.parentElement;
        }
      } catch {}
      return 8;
    }

    function decorateCodeBlock(pre) {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (typeof document === "undefined" || !pre || pre.nodeType !== 1) return;
      try { pre.classList.add(CODE_PRE_CLASS); } catch {}
      if (pre.classList.contains(CODE_EXPANDED_CLASS)) return;
      var wrap = ensureCodeWrapper(pre);
      if (!wrap) return;
      var overflow = false;
      try { overflow = pre.scrollHeight > CODE_PRE_MAX_HEIGHT + 1; } catch {}
      if (!overflow) { removeCodeOverflowUi(wrap); return; }
      wrap.classList.add(CODE_OVERFLOW_CLASS);
      var mask = wrap.querySelector("." + CODE_MASK_CLASS);
      if (!mask) {
        mask = document.createElement("div");
        mask.className = CODE_MASK_CLASS;
        mask.setAttribute("aria-hidden", "true");
        wrap.appendChild(mask);
      }
      try {
        var radius = findBottomCornerRadius(pre);
        mask.style.borderBottomLeftRadius = radius + "px";
        mask.style.borderBottomRightRadius = radius + "px";
      } catch {}
      if (!wrap.querySelector("." + CODE_EXPAND_CLASS)) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = CODE_EXPAND_CLASS;
        btn.textContent = "展开代码";
        btn.addEventListener("click", function () {
          try {
            pre.classList.add(CODE_EXPANDED_CLASS);
            removeCodeOverflowUi(wrap);
          } catch {}
        });
        wrap.appendChild(btn);
      }
    }

    function scanCodeBlocks() {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (typeof document === "undefined") return;
      var pres = document.querySelectorAll("[data-chat-flow-key] pre");
      var count = Math.min(pres.length, 80);
      for (var i = 0; i < count; i++) decorateCodeBlock(pres[i]);
      cleanupOrphanCodeWrappers();
    }

    function cleanupOrphanCodeWrappers() {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (typeof document === "undefined") return;
      var wraps = document.querySelectorAll("." + CODE_WRAP_CLASS);
      for (var i = 0; i < wraps.length; i++) {
        var wrap = wraps[i];
        if (!wrap.isConnected) continue;
        var pre = wrap.querySelector("pre");
        if (!pre) { wrap.remove(); continue; }
        if (pre.closest("[data-chat-flow-key]") === null) unwrapCodeBlock(wrap);
      }
    }

    function cleanupAllCodeWrappers() {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      if (typeof document === "undefined") return;
      var wraps = document.querySelectorAll("." + CODE_WRAP_CLASS);
      for (var i = wraps.length - 1; i >= 0; i--) unwrapCodeBlock(wraps[i]);
    }

    function deepSleepDomPerf() {
      domPerf.deepAsleep = true;
      stopObservers();
      detachScrollListener();
      if (domPerf.scanTimer) { clearTimeout(domPerf.scanTimer); domPerf.scanTimer = null; }
      if (domPerf.codeScanTimer) { clearTimeout(domPerf.codeScanTimer); domPerf.codeScanTimer = null; }
      try {
        if (typeof performance !== "undefined" && typeof performance.clearResourceTimings === "function") {
          performance.clearResourceTimings();
        }
      } catch {}
    }

    function wakeDomPerf() {
      domPerf.deepAsleep = false;
      if (typeof document === "undefined") return;
      if (!runtimeConfig || !runtimeConfig.cssOffscreenEnabled) return;
      ensureScrollListener();
      startRowObserver();
      startResizeObserver();
      cleanupRowClasses();
      scheduleCodeScan(0);
    }

    function syncDomPerf() {
      if (typeof document === "undefined") return;
      var enabled = !!(runtimeConfig && runtimeConfig.cssOffscreenEnabled);
      if (!enabled) { teardownDomPerf(); return; }
      if (document.hidden) return;
      domPerf.running = true;
      ensureScrollListener();
      startRowObserver();
      startResizeObserver();
      cleanupRowClasses();
      scheduleCodeScan(0);
    }

    function teardownDomPerf() {
      domPerf.running = false;
      domPerf.deepAsleep = false;
      if (domPerf.deepSleepTimer) { clearTimeout(domPerf.deepSleepTimer); domPerf.deepSleepTimer = null; }
      if (domPerf.scanTimer) { clearTimeout(domPerf.scanTimer); domPerf.scanTimer = null; }
      if (domPerf.codeScanTimer) { clearTimeout(domPerf.codeScanTimer); domPerf.codeScanTimer = null; }
      stopObservers();
      detachScrollListener();
      cleanupAllCodeWrappers();
      cleanupRowClasses();
    }


    // ── 2.7) v1.0.0 generic performance suite ────────────────────────────────
    // (a) media lazy-load + background video freeze (borrowed from dsh-perf-boost);
    // (b) idle animation pause scoped to this plugin's own panel (never hijacks rAF);
    // (c) streaming quiet degradation + session-switch quiet window: attribute-only CSS;
    // (d) memory soft-reload hint is sampled [panel-scoped] in the settings component.
    // Every listener/observer/timer is owned by teardownGeneralPerf() via ctx.effect.
    var mediaGuard = { observer: null, scanTimer: null, running: false };
    var streamGuard = { observer: null, added: 0, windowStart: 0, endTimer: null, streaming: false, quietUntil: 0, running: false };
    var idleGuard = { timer: null, handler: null, running: false };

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

    // v1.2.0 M6: chat-flow image lazy-load with exact, tracked restoration (never
    // strips host-owned attributes; every write is reverted on teardown).
    var mediaWrites = new Map();
    function mediaGuardEnabled() {
      return !!moduleEnabled(runtimeConfig || {}, "m6");
    }
    function mediaObserverTarget() {
      try {
        var flow = chatFlowContainer();
        if (flow) return flow;
      } catch {}
      return document.body;
    }
    function captureMediaOriginals(img) {
      if (mediaWrites.has(img)) return;
      try {
        mediaWrites.set(img, {
          loadingPresent: img.hasAttribute("loading"),
          loadingValue: img.getAttribute("loading"),
          decodingPresent: img.hasAttribute("decoding"),
          decodingValue: img.getAttribute("decoding")
        });
      } catch {}
    }
    function scanLazyMedia() {
      mediaGuard.scanTimer = null;
      if (!mediaGuardEnabled() || !runtimeConfig.mediaLazyEnabled) return;
      if (typeof document === "undefined" || document.hidden) return;
      try {
        var imgs = document.querySelectorAll(MEDIA_SCOPE_SELECTOR);
        for (var i = 0; i < imgs.length; i++) {
          var img = imgs[i];
          var wantsLazy = img.getAttribute("loading") !== "lazy";
          var wantsAsync = img.getAttribute("decoding") !== "async";
          if (!wantsLazy && !wantsAsync) continue;
          captureMediaOriginals(img);
          try {
            if (wantsLazy) img.setAttribute("loading", "lazy");
            if (wantsAsync) img.setAttribute("decoding", "async");
          } catch {}
        }
      } catch {}
    }

    function scheduleMediaScan() {
      if (mediaGuard.scanTimer || typeof document === "undefined" || document.hidden) return;
      mediaGuard.scanTimer = setTimeout(scanLazyMedia, 800);
    }

    function startMediaGuard() {
      if (mediaGuard.running || typeof document === "undefined") return;
      if (!mediaGuardEnabled()) return;
      if (!runtimeConfig.mediaLazyEnabled && !runtimeConfig.videoPauseEnabled) return;
      mediaGuard.running = true;
      if (runtimeConfig.mediaLazyEnabled) {
        scanLazyMedia();
        try {
          if (typeof MutationObserver === "function") {
            mediaGuard.observer = new MutationObserver(scheduleMediaScan);
            mediaGuard.observer.observe(mediaObserverTarget(), { childList: true, subtree: true });
          }
        } catch {}
      }
      if (runtimeConfig.videoPauseEnabled) {
        try { document.addEventListener("visibilitychange", onVisibilityVideoFreeze); } catch {}
        if (document.hidden) freezeVideos();
      }
    }

    function stopMediaGuard() {
      mediaGuard.running = false;
      if (mediaGuard.scanTimer) { clearTimeout(mediaGuard.scanTimer); mediaGuard.scanTimer = null; }
      if (mediaGuard.observer) { try { mediaGuard.observer.disconnect(); } catch {} mediaGuard.observer = null; }
      try { document.removeEventListener("visibilitychange", onVisibilityVideoFreeze); } catch {}
      try {
        mediaWrites.forEach(function (original, img) {
          try {
            if (original.loadingPresent) img.setAttribute("loading", original.loadingValue == null ? "" : original.loadingValue);
            else img.removeAttribute("loading");
            if (original.decodingPresent) img.setAttribute("decoding", original.decodingValue == null ? "" : original.decodingValue);
            else img.removeAttribute("decoding");
          } catch {}
        });
        mediaWrites.clear();
      } catch {}
    }

    function panelElements() {
      if (typeof document === "undefined") return [];
      try { return document.querySelectorAll("[" + PANEL_ATTR + "]"); } catch { return []; }
    }

    function applyIdleAttribute(on) {
      var panels = panelElements();
      for (var i = 0; i < panels.length; i++) {
        try {
          if (on) panels[i].setAttribute(IDLE_ATTR, "1");
          else panels[i].removeAttribute(IDLE_ATTR);
        } catch {}
      }
    }

    function resetIdleTimer() {
      if (idleGuard.timer) { clearTimeout(idleGuard.timer); idleGuard.timer = null; }
      applyIdleAttribute(false);
      if (!idleGuard.running) return;
      idleGuard.timer = setTimeout(function () {
        idleGuard.timer = null;
        if (typeof document !== "undefined" && document.hidden) return;
        applyIdleAttribute(true);
      }, IDLE_PAUSE_MS);
    }

    function startIdleGuard() {
      if (idleGuard.running || typeof window === "undefined") return;
      idleGuard.running = true;
      idleGuard.handler = resetIdleTimer;
      var events = ["scroll", "mousemove", "keydown", "pointerdown", "touchstart", "wheel"];
      for (var i = 0; i < events.length; i++) {
        try { window.addEventListener(events[i], idleGuard.handler, { passive: true, capture: true }); }
        catch { try { window.addEventListener(events[i], idleGuard.handler, true); } catch {} }
      }
      resetIdleTimer();
    }

    function stopIdleGuard() {
      idleGuard.running = false;
      if (idleGuard.timer) { clearTimeout(idleGuard.timer); idleGuard.timer = null; }
      if (idleGuard.handler) {
        var events = ["scroll", "mousemove", "keydown", "pointerdown", "touchstart", "wheel"];
        for (var i = 0; i < events.length; i++) {
          try { window.removeEventListener(events[i], idleGuard.handler, true); } catch {}
        }
        idleGuard.handler = null;
      }
      applyIdleAttribute(false);
    }

    function streamingHost() {
      if (domPerf.container && domPerf.container.isConnected) return domPerf.container;
      return findScrollHost();
    }

    function markStreaming(active) {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      var host = streamingHost();
      if (!host) return;
      try {
        if (active) host.setAttribute(STREAMING_ATTR, "1");
        else host.removeAttribute(STREAMING_ATTR);
      } catch {}
    }

    function isStreamingActive() { return streamGuard.streaming; }
    function isSessionQuietWindow() { return Date.now() < streamGuard.quietUntil; }
    function sessionQuietRemaining() { return Math.max(0, streamGuard.quietUntil - Date.now()) + 20; }

    function streamObserverCallback(mutations) {
      if (typeof document !== "undefined" && document.hidden) return;
      var now = Date.now();
      var added = 0;
      var removed = 0;
      for (var i = 0; i < mutations.length; i++) {
        added += mutations[i].addedNodes ? mutations[i].addedNodes.length : 0;
        removed += mutations[i].removedNodes ? mutations[i].removedNodes.length : 0;
      }
      if (runtimeConfig && runtimeConfig.sessionSwitchGuardEnabled && removed >= SESSION_SWITCH_REMOVED) {
        streamGuard.quietUntil = now + SESSION_QUIET_MS;
      }
      if (!runtimeConfig || !runtimeConfig.streamDegradeEnabled) return;
      if (now - streamGuard.windowStart > STREAM_WINDOW_MS) {
        streamGuard.windowStart = now;
        streamGuard.added = 0;
      }
      streamGuard.added += added;
      if (streamGuard.added >= STREAM_MUTATION_THRESHOLD) {
        if (!streamGuard.streaming) {
          streamGuard.streaming = true;
          markStreaming(true);
          // v1.2.0 M7: probe-driven late injection — CSS only, never DOM writes.
          try {
            if (!intrusiveRuntime.m7SeenRunning && runtimeConfig) {
              intrusiveRuntime.m7SeenRunning = true;
              applyCssOptimization(runtimeConfig);
            }
          } catch {}
        }
        if (streamGuard.endTimer) clearTimeout(streamGuard.endTimer);
        streamGuard.endTimer = setTimeout(function () {
          streamGuard.endTimer = null;
          streamGuard.added = 0;
          streamGuard.streaming = false;
          markStreaming(false);
        }, STREAM_END_MS);
      }
    }

    function startStreamGuard() {
      if (streamGuard.running || typeof document === "undefined" || !document.body) return;
      streamGuard.running = true;
      streamGuard.windowStart = Date.now();
      try {
        if (typeof MutationObserver === "function") {
          streamGuard.observer = new MutationObserver(streamObserverCallback);
          streamGuard.observer.observe(document.body, { childList: true, subtree: true });
        }
      } catch {}
    }

    function stopStreamGuard() {
      streamGuard.running = false;
      if (streamGuard.observer) { try { streamGuard.observer.disconnect(); } catch {} streamGuard.observer = null; }
      if (streamGuard.endTimer) { clearTimeout(streamGuard.endTimer); streamGuard.endTimer = null; }
      streamGuard.streaming = false;
      streamGuard.added = 0;
      streamGuard.quietUntil = 0;
      markStreaming(false);
    }

    function syncGeneralPerf() {
      if (typeof document === "undefined") return;
      var cfg = runtimeConfig || {};
      if (!moduleEnabled(cfg, "m6") || (!cfg.mediaLazyEnabled && !cfg.videoPauseEnabled)) stopMediaGuard();
      else startMediaGuard();
      if (cfg.idleAnimPauseEnabled) startIdleGuard();
      else stopIdleGuard();
      if (cfg.streamDegradeEnabled || cfg.sessionSwitchGuardEnabled) startStreamGuard();
      else stopStreamGuard();
    }

    function teardownGeneralPerf() {
      stopMediaGuard();
      stopIdleGuard();
      stopStreamGuard();
      try { stopLongTaskSampling(); } catch {}
    }

    // ── v1.2.0 M5: experimental history-window clamp (opt-in prototype) ──────
    // Declared via dsh.client.external; patches the session-controller CLIENT class's
    // own open() only when enabled, and restores by deleting the own descriptor. If the
    // module or the method is unavailable it degrades to "unavailable" and never breaks
    // session loading.
    function clampHistoryRequest(request) {
      if (!request || typeof request !== "object") return request;
      var next = Object.assign({}, request);
      var limit = M5_CLAMPED_MAX_MESSAGES;
      var current = Number(next.maxMessages);
      if (!isFinite(current) || current <= 0 || current > limit) next.maxMessages = limit;
      if (next.turnWindow && typeof next.turnWindow === "object") {
        var tw = Object.assign({}, next.turnWindow);
        var maxMessages = Number(next.maxMessages) || limit;
        var minMessages = Number(tw.minMessages);
        if (isFinite(minMessages) && minMessages > maxMessages) tw.minMessages = maxMessages;
        else if (!isFinite(minMessages)) tw.minMessages = 0;
        var minTurns = Number(tw.minTurns);
        if (isFinite(minTurns) && minTurns > M5_MIN_TURNS) tw.minTurns = M5_MIN_TURNS;
        next.turnWindow = tw;
      }
      return next;
    }

    function uninstallDataWindowClamp() {
      var mod = m5State.module;
      if (!mod || typeof mod.SessionEventStream !== "function" || !mod.SessionEventStream.prototype) {
        m5State.installed = false;
        m5State.module = null;
        m5State.status = "off";
        m5State.detail = "";
        return;
      }
      try {
        var desc = Object.getOwnPropertyDescriptor(mod.SessionEventStream.prototype, "open");
        if (desc && typeof desc.value === "function" && desc.value[M5_PATCH_SYMBOL]) {
          delete mod.SessionEventStream.prototype.open;
        }
      } catch {}
      m5State.installed = false;
      m5State.module = null;
      m5State.status = "off";
      m5State.detail = "";
    }

    function installDataWindowClamp() {
      uninstallDataWindowClamp();
      if (!runtimeConfig || !runtimeConfig.dataWindowClampEnabled) return;
      if (typeof require !== "function") {
        m5State.status = "unavailable";
        m5State.detail = "require 不可用";
        return;
      }
      var mod = null;
      try {
        mod = require("@deepseek-ai/dsh-api-session-controller");
      } catch (err) {
        m5State.status = "unavailable";
        m5State.detail = "模块未加载：" + String(err && err.message || err);
        return;
      }
      var Ctor = mod && mod.SessionEventStream;
      if (typeof Ctor !== "function" || !Ctor.prototype || typeof Ctor.prototype.open !== "function") {
        m5State.status = "unavailable";
        m5State.detail = "SessionEventStream.open 未找到";
        return;
      }
      var proto = Ctor.prototype;
      var baseDesc = Object.getOwnPropertyDescriptor(proto, "open");
      var baseOpen = baseDesc && typeof baseDesc.value === "function" ? baseDesc.value : proto.open;
      var wrapper = function open(request) {
        var args = Array.prototype.slice.call(arguments);
        try {
          args[0] = clampHistoryRequest(args[0]);
        } catch {}
        return baseOpen.apply(this, args);
      };
      try {
        wrapper[M5_PATCH_SYMBOL] = true;
      } catch {}
      try {
        Object.defineProperty(proto, "open", { configurable: true, writable: true, value: wrapper });
        m5State.module = mod;
        m5State.installed = true;
        m5State.status = "on";
        m5State.detail = "已把历史窗口钳制到 " + M5_CLAMPED_MAX_MESSAGES + " 条（实验原型）";
      } catch (err) {
        m5State.status = "unavailable";
        m5State.detail = "patch 失败：" + String(err && err.message || err);
      }
    }

    function syncDataWindowClamp() {
      try {
        if (runtimeConfig && runtimeConfig.dataWindowClampEnabled) installDataWindowClamp();
        else uninstallDataWindowClamp();
      } catch {}
    }

    // Pause/resume the module-level sampler (used by the visibility + panel lifecycle).
    function pauseGlobalLoaf() {
      if (!loafController.state.running) return;
      var started = Date.parse(loafController.state.startedAt || "");
      if (isFinite(started) && loafController.durationMs > 0) {
        var remaining = loafController.durationMs - (Date.now() - started);
        if (remaining > 0) loafController.resumeMs = remaining;
      }
      stopGlobalLoaf();
    }

    function resumeGlobalLoafIfPaused() {
      if (loafController.resumeMs > 0 && !loafController.state.running) {
        var ms = loafController.resumeMs;
        loafController.resumeMs = 0;
        startGlobalLoaf(ms);
      }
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
    var diagSampler = { obs: null, timer: null, count: 0, totalMs: 0, maxMs: 0, startedAt: 0 };

    function collectNodeComposition() {
      if (typeof document === "undefined") {
        return { totalNodes: 0, flowRows: 0, stepGroups: 0, nonGroupRows: 0, pagingAnchors: 0, cvSupported: false, rowsTotalNodes: 0, avgPerRow: 0, top10Nodes: 0, top10SharePct: 0, chatSharePct: 0, longestRows: [] };
      }
      var totalNodes = document.querySelectorAll("*").length;
      var rows = document.querySelectorAll("[data-chat-flow-key]");
      var rowCount = rows.length;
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
      for (var i = 0; i < rowCount; i++) {
        var c = rows[i].querySelectorAll("*").length;
        counts.push(c);
        sum += c;
      }
      var sorted = counts.slice().sort(function (a, b) { return b - a; });
      var top = sorted.slice(0, 10);
      var topSum = 0;
      for (var j = 0; j < top.length; j++) topSum += top[j];
      return {
        totalNodes: totalNodes,
        flowRows: rowCount,
        stepGroups: stepGroups,
        nonGroupRows: nonGroupFlowRows().length,
        pagingAnchors: (function () { try { return document.querySelectorAll("[data-chat-paging-anchor]").length; } catch { return 0; } })(),
        cvSupported: cvSupported,
        rowsTotalNodes: sum,
        avgPerRow: rowCount ? Math.round((sum / rowCount) * 10) / 10 : 0,
        top10Nodes: topSum,
        top10SharePct: sum > 0 ? Math.round((topSum / sum) * 1000) / 10 : 0,
        chatSharePct: totalNodes > 0 ? Math.round((sum / totalNodes) * 1000) / 10 : 0,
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
      diagSampler.startedAt = Date.now();
      var emit = function (running, supported) {
        try {
          if (onUpdate) onUpdate({
            running: running,
            supported: supported,
            count: diagSampler.count,
            totalMs: Math.round(diagSampler.totalMs),
            maxMs: Math.round(diagSampler.maxMs),
            durationMs: ms
          });
        } catch {}
      };
      if (typeof PerformanceObserver !== "function") { emit(false, false); return false; }
      try {
        diagSampler.obs = new PerformanceObserver(function (list) {
          var entries = list.getEntries();
          for (var i = 0; i < entries.length; i++) {
            diagSampler.count += 1;
            diagSampler.totalMs += entries[i].duration;
            if (entries[i].duration > diagSampler.maxMs) diagSampler.maxMs = entries[i].duration;
          }
        });
        diagSampler.obs.observe({ entryTypes: ["longtask"] });
      } catch (err) {
        stopLongTaskSampling();
        emit(false, false);
        return false;
      }
      emit(true, true);
      diagSampler.timer = setTimeout(function () {
        stopLongTaskSampling();
        emit(false, true);
      }, ms);
      return true;
    }

    // ── 2.5) Module-level 30s LoAF Profiler (survives closing Settings modal!) ─
    var loafController = {
      obs: null,
      timer: null,
      listeners: new Set(),
      durationMs: 0,
      resumeMs: 0,
      state: { running: false, supported: true, startedAt: null, finishedAt: null, frames: 0, totalMs: 0, topScripts: [] }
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
        loafController.state = { running: false, supported: false, startedAt: null, finishedAt: null, frames: 0, totalMs: 0, topScripts: [] };
        emitLoaf();
        return false;
      }
      var buckets = {};
      var frames = 0;
      var totalMs = 0;
      var obs = new PerformanceObserver(function (list) {
        var entries = list.getEntries();
        for (var i = 0; i < entries.length; i++) {
          var e = entries[i];
          frames++;
          totalMs += Math.round(e.duration || 0);
          var scripts = Array.isArray(e.scripts) ? e.scripts : [];
          if (scripts.length === 0) {
            buckets["(style / layout / browser)"] = (buckets["(style / layout / browser)"] || 0) + Math.round(e.duration || 0);
          } else {
            for (var j = 0; j < scripts.length; j++) {
              var src = String(scripts[j].sourceURL || scripts[j].invoker || "(anonymous)");
              var shortSrc = src.length > 70 ? "…" + src.slice(-68) : src;
              buckets[shortSrc] = (buckets[shortSrc] || 0) + Math.round(scripts[j].duration || e.duration || 0);
            }
          }
        }
        var top = Object.keys(buckets)
          .map(function (k) { return { name: k, ms: buckets[k] }; })
          .sort(function (a, b) { return b.ms - a.ms; })
          .slice(0, 6);
        loafController.state = Object.assign({}, loafController.state, {
          frames: frames,
          totalMs: totalMs,
          topScripts: top
        });
        emitLoaf();
      });
      try {
        obs.observe({ type: "long-animation-frame", buffered: false });
      } catch {
        try {
          obs.observe({ entryTypes: ["longtask"] });
        } catch {
          loafController.state = { running: false, supported: false, startedAt: null, finishedAt: null, frames: 0, totalMs: 0, topScripts: [] };
          emitLoaf();
          return false;
        }
      }
      loafController.obs = obs;
      loafController.state = { running: true, supported: true, startedAt: new Date().toISOString(), finishedAt: null, frames: 0, totalMs: 0, topScripts: [] };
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
        desc: "只开侧栏离屏与手动归档，不动消息流。"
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
      var _verInfo = React.useState({ hostVersion: "", diskVersion: "", reloadCount: 0 });
      var verInfo = _verInfo[0], setVerInfo = _verInfo[1];
      var _reloading = React.useState(false);
      var reloading = _reloading[0], setReloading = _reloading[1];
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
      // v1.1.0: on-demand operation progress + duplicate-submit guards (no polling).
      var _busy = React.useState(null); // "scan" | "preview" | "archive" | "restore" | "sync"
      var busy = _busy[0], setBusy = _busy[1];
      // v1.1.0: intrusive-CSS guard state (auto-disabled notice + one-click re-enable).
      var _instr = React.useState(intrusiveSnapshot);
      var _health = React.useState(null);
      var health = _health[0], setHealth = _health[1];
      var instr = _instr[0], setInstr = _instr[1];
      React.useEffect(function () {
        var unsubscribe = intrusiveSubscribe(function (next) { setInstr(next); });
        try { evaluateIntrusiveGuard("panel-open"); } catch {}
        return unsubscribe;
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
            diskVersion: res.diskVersion || "",
            reloadCount: Number(res.reloadCount) || 0
          });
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
            var scrolling = !!(domPerf && domPerf.scrolling);
            return {
              // v1.2.0 scroll yielding: skip the expensive node count while scrolling.
              domNodes: scrolling || document.hidden ? prev.domNodes : document.querySelectorAll("*").length,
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

      // v1.2.0: settings panel lifecycle — resume the optional LoAF sampler when the
      // panel opens and pause it when the panel closes. DOM-level performance is
      // page-level and driven by document.visibility (deep sleep) instead.
      React.useEffect(function () {
        panelOpen = true;
        try { resumeGlobalLoafIfPaused(); } catch {}
        return function () {
          panelOpen = false;
          try { pauseGlobalLoaf(); } catch {}
        };
      }, []);

      function persistConfig(next) {
        saveCachedConfig(next);
        setCfg(next);
        apiPost("config", { value: next }, "PUT").then(function (res) {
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

      function doHotReloadHost() {
        setReloading(true);
        setMsg("正在重载后端模块（不重启 DSH）…");
        apiPost("reload", {}).then(function (res) {
          setReloading(false);
          if (res && res.ok) {
            setVerInfo({
              hostVersion: res.hostVersion || "",
              diskVersion: res.diskVersion || "",
              reloadCount: Number(res.reloadCount) || 0
            });
            setMsg("后端已更新至 v" + res.hostVersion);
          } else {
            setMsg("热重载失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) {
          setReloading(false);
          setMsg("热重载异常：" + e.message);
        });
      }

      function readRendererMemory() {
        return readRendererMemoryNow();
      }

      function executeSoftReload() {
        var before = readRendererMemoryNow();
        var next = {
          status: "pending",
          attemptAt: Date.now(),
          beforeHeapMB: before.jsHeapUsedMB,
          beforeDom: before.domNodes
        };
        writeSoftReloadState(next);
        setSrState(next);
        // Clean teardown of our own resources before triggering reload
        try { if (loafController && typeof loafController.stop === "function") loafController.stop(); } catch {}
        try { var stEl = typeof document !== "undefined" && document.getElementById(STYLE_ELEMENT_ID); if (stEl && stEl.parentNode) stEl.parentNode.removeChild(stEl); } catch {}
        if (typeof window !== "undefined" && window.location) {
          setTimeout(function () { window.location.reload(); }, 60);
        }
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
          "- 前端内存与 DOM: DOM=" + rMem.domNodes + (rMem.jsHeapUsedMB !== null ? (" | JS堆=" + rMem.jsHeapUsedMB + " MB") : "") + " | 当前预设=" + cfg.preset,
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
        // 2. Own capability: render optimization
        if (liveDom.domNodes > 5000 && !cfg.cssOffscreenEnabled) {
          recs.push({
            id: "rec-heavy",
            scope: "可优化",
            text: "页面节点较多（" + liveDom.domNodes.toLocaleString() + "），可开启侧栏离屏或切换预设。",
            actionLabel: "切换预设",
            onAction: function () { choosePreset("heavy"); }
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
      var cssBadge = cfg.cssOffscreenEnabled
        ? { text: "侧栏离屏已启用", bg: "rgba(16,185,129,0.16)", color: "#10b981" }
        : { text: "离屏未启用", bg: "rgba(128,128,128,0.16)", color: "inherit" };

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

        // ── Hero Performance Cockpit ──
        h("div", {
          style: Object.assign({}, surfaceCard, {
            background: "linear-gradient(135deg, rgba(37,99,235,0.08) 0%, rgba(16,185,129,0.05) 100%)",
            padding: "16px 18px"
          })
        },
          h("div", { style: { display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" } },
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
              h("div", { style: { fontSize: "12px", opacity: 0.78, marginBottom: "10px" } },
                "冷归档 · 内存排查 · 渲染优化"
              ),
              h("div", { style: { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "8px" } },
                h("div", { style: kpiTile },
                  h("div", { style: { fontSize: "11px", opacity: 0.68 } }, "DOM 节点"),
                  h("div", { style: { fontSize: "15px", fontWeight: 700 } }, liveDom.domNodes.toLocaleString())
                ),
                h("div", { style: kpiTile },
                  h("div", { style: { fontSize: "11px", opacity: 0.68 } }, "会话数"),
                  h("div", { style: { fontSize: "15px", fontWeight: 700 } }, scan ? (scan.sessions.totalCount + " 个") : "待体检")
                ),
                h("div", { style: kpiTile },
                  h("div", { style: { fontSize: "11px", opacity: 0.68 } }, "已归档"),
                  h("div", { style: { fontSize: "15px", fontWeight: 700 } }, archList ? (archList.totalCount + " 个") : "—")
                ),
                h("div", { style: kpiTile },
                  h("div", { style: { fontSize: "11px", opacity: 0.68 } }, "运行时长"),
                  h("div", { style: { fontSize: "15px", fontWeight: 700 } }, (hostUptimeSec / 3600).toFixed(1) + " h")
                )
              )
            )
          ),
          // ── Dedicated Quick Action Bar below KPIs ──
          h("div", {
            style: {
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
              marginTop: "12px",
              paddingTop: "11px",
              borderTop: "1px solid rgba(128,128,128,0.14)"
            }
          },
            h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
              h("button", {
                style: Object.assign({}, btnPrimary, { padding: "7px 16px", fontWeight: 600 }),
                disabled: scanning || !!busy,
                onClick: function () { doScan(true); }
              }, scanning ? "扫描中…" : "立即体检"),
              h("button", {
                style: Object.assign({}, btnBase, {
                  padding: "7px 14px",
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
                ? ("✓ 上次软刷新：DOM " + heroSr.beforeDom.toLocaleString() + " → " + heroSr.afterDom.toLocaleString())
                : heroSrFailed
                  ? "⚠ 上次软刷新异常，请重启 DSH"
                  : "仅重载界面，不中断后台任务"
            )
          ),
          srConfirm === "hero" ? renderSoftReloadConfirmBox(heroIsDesktop, heroSrVerified) : null
        ),

        // v0.8.1: oversized single-session warning. v0.8.3: inline picker so the user can choose exactly
        // which sessions to cold-archive (server re-checks the 10-minute active guard on every item).
        scan && scan.largeSessions && scan.largeSessions.enabled !== false && scan.largeSessions.items.length > 0
          ? (function () {
              var largeItems = scan.largeSessions.items;
              var selected = largeItems.filter(function (it) { return !!largeSel[largeKey(it)]; });
              var selectedMB = selected.reduce(function (s, it) { return s + Number(it.mb || 0); }, 0);
              var activeCutoff = Date.now() - 10 * 60 * 1000;
              var totalMB = largeItems.reduce(function (s, it) { return s + Number(it.mb || 0); }, 0);
              return h("div", null,
                h("div", { style: Object.assign({}, surfaceCard, { borderColor: "#f59e0b", background: "rgba(245,158,11,0.08)", padding: "10px 14px", fontSize: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "8px" }) },
                  h("div", null,
                    "📦 ", h("b", null, largeItems.length),
                    " 个大会话（>", scan.largeSessions.thresholdMB, " MB，共 ", totalMB.toFixed(1),
                    " MB），可勾选归档。"
                  ),
                  h("button", {
                    style: Object.assign({}, btnBase, { padding: "4px 12px", fontWeight: 600, flexShrink: 0 }),
                    onClick: function () { setActiveTab("archive"); }
                  }, "按条件归档 →")
                ),
                h("div", { style: Object.assign({}, surfaceCard, { padding: "10px 14px", fontSize: "12px", marginBottom: "8px" }) },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                    h("div", { style: { fontWeight: 600 } }, "大会话明细（可随时还原）"),
                    h("div", { style: { fontSize: "11px", opacity: 0.72 } }, "已选 " + selected.length + " 个 · " + selectedMB.toFixed(1) + " MB")
                  ),
                  h("div", { style: { maxHeight: "220px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "4px" } },
                    largeItems.map(function (it) {
                      var k = largeKey(it);
                      var isSel = !!largeSel[k];
                      var isActive = typeof it.mtimeMs === "number" && it.mtimeMs > activeCutoff;
                      return h("label", {
                        key: k,
                        style: {
                          display: "flex", alignItems: "center", gap: "8px", padding: "5px 8px", borderRadius: "6px", cursor: "pointer",
                          background: isSel ? "rgba(37,99,235,0.10)" : "rgba(128,128,128,0.04)"
                        }
                      },
                        h("input", { type: "checkbox", checked: isSel, onChange: function () { toggleLargeSel(it); } }),
                        h("span", { style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: it.title ? 600 : 400 } },
                          it.title || ("未命名会话 (" + String(it.sessionId).slice(0, 14) + "…)")),
                        isActive ? h(Pill, { bg: "rgba(16,185,129,0.15)", color: "#10b981" }, "活跃中") : null,
                        h("span", { style: { fontFamily: "monospace", fontSize: "11px", opacity: 0.72, flexShrink: 0 } },
                          String(it.ageDays) + "天前 · " + String(it.mb) + " MB"),
                        h("span", { style: { fontSize: "11px", opacity: 0.5, flexShrink: 0, maxWidth: "130px", overflow: "hidden", textOverflow: "ellipsis" } }, it.workspace)
                      );
                    })
                  ),
                  h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center", marginTop: "8px" } },
                    h("button", { style: Object.assign({}, btnBase, { padding: "4px 10px" }), onClick: selectAllLarge }, "全选"),
                    h("button", { style: Object.assign({}, btnBase, { padding: "4px 10px" }), onClick: function () { setLargeSel({}); } }, "清空"),
                    h("button", {
                      style: Object.assign({}, btnPrimary, { padding: "5px 12px", fontWeight: 600, opacity: selected.length === 0 ? 0.55 : 1 }),
                      disabled: selected.length === 0 || !!busy,
                      onClick: doArchiveLargeSelected
                    }, "归档所选 " + selected.length + " 个 (" + selectedMB.toFixed(1) + " MB)"),
                    h("span", { style: { fontSize: "11px", opacity: 0.6 } }, "10 分钟内活跃的会话自动跳过。")
                  )
                )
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
          // Measured Impact Feedback Strip (100% real metrics, never fabricated)
          h("div", {
            style: Object.assign({}, surfaceCard, {
              background: "rgba(16,185,129,0.06)",
              borderColor: "rgba(16,185,129,0.24)",
              padding: "11px 14px"
            })
          },
            h("div", { style: { fontWeight: 600, fontSize: "12px", marginBottom: "6px", color: "#10b981" } },
              "实测效果"
            ),
            h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "8px", fontSize: "12px" } },
              h("div", { style: kpiTile },
                h("div", { style: { fontSize: "11px", opacity: 0.7 } }, "冷归档已减轻侧边栏"),
                archList && archList.totalCount > 0
                  ? h("div", { style: { fontWeight: 600 } },
                      "移出 " + archList.totalCount.toLocaleString() + " 个会话 (" + archList.totalMB + " MB)" +
                      (scan && (scan.sessions.totalCount + archList.totalCount) > 0
                        ? " · 占比 -" + Math.round((archList.totalCount / (scan.sessions.totalCount + archList.totalCount)) * 100) + "%"
                        : "")
                    )
                  : h("div", { style: { opacity: 0.65 } }, "暂无归档")
              ),
              h("div", { style: kpiTile },
                h("div", { style: { fontSize: "11px", opacity: 0.7 } }, "侧栏离屏"),
                h("div", { style: { fontWeight: 600 } },
                  cfg.cssOffscreenEnabled ? "已启用" : "未启用"
                )
              ),
              h("div", { style: kpiTile },
                h("div", { style: { fontSize: "11px", opacity: 0.7 } }, "快照对比（首条 → 最新）"),
                cfg.snapshots && cfg.snapshots.length >= 2
                  ? (function () {
                      var first = cfg.snapshots[0];
                      var last = cfg.snapshots[cfg.snapshots.length - 1];
                      return h("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "2px" } },
                        h(DeltaPill, { prefix: "会话", cur: last.sessionsCount, prev: first.sessionsCount }),
                        h(DeltaPill, { prefix: "DOM", cur: last.domNodes, prev: first.domNodes })
                      );
                    })()
                  : h("div", { style: { opacity: 0.65 } }, "拍 2 张快照后自动对比")
              )
            )
          ),

          h("div", { style: surfaceCard },
            h("div", { style: { fontWeight: 600, marginBottom: "10px" } }, "选择预设（点选即生效）"),
            h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "10px", marginBottom: "12px" } },
              PRESET_CARDS.map(function (card) {
                var active = isPresetActive(card.key);
                return h("div", {
                  key: card.key,
                  onClick: function () { choosePreset(card.key); },
                  style: {
                    border: active ? "1.5px solid var(--dsw-alias-state-business-primary, #2563eb)" : "1px solid var(--dsw-alias-border-l1, rgba(128,128,128,0.24))",
                    borderRadius: "9px",
                    padding: "11px 13px",
                    cursor: "pointer",
                    background: active ? "rgba(37,99,235,0.09)" : "var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.02))"
                  }
                },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" } },
                    h("span", { style: { fontWeight: 600, fontSize: "13px" } }, card.icon + " " + card.title),
                    active
                      ? h(Pill, { bg: "var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary, #2563eb))", color: "var(--dsw-alias-label-primary-foreground, #ffffff)" }, "当前生效 ✓")
                      : h(Pill, null, card.badge)
                  ),
                  h("div", { style: { fontSize: "12px", opacity: 0.78 } }, card.desc)
                );
              })
            ),
            cfg.preset === "custom" || PRESET_CARDS.filter(function (p) { return isPresetActive(p.key); }).length === 0
              ? h("div", { style: { opacity: 0.72, fontSize: "11px", marginBottom: "8px" } }, "当前为自定义配置（下方开关与预设已不同）；点上方任意预设卡片可一键切回。")
              : null,
            // Quick toggles
            h("div", { style: { display: "flex", flexWrap: "wrap", gap: "14px", paddingTop: "8px", borderTop: "1px solid rgba(128,128,128,0.16)", fontSize: "12px" } },
              h("label", { style: { cursor: "pointer" } },
                h("input", {
                  type: "checkbox",
                  checked: !!cfg.cssOffscreenEnabled,
                  onChange: function (e) { persistConfig(Object.assign({}, cfg, { preset: "custom", cssOffscreenEnabled: e.target.checked })); }
                }), " 侧栏离屏"
              ),
              h("label", { style: { cursor: "pointer" } },
                h("input", {
                  type: "checkbox",
                  checked: !!cfg.hangModeEnabled,
                  onChange: function (e) { persistConfig(Object.assign({}, cfg, { preset: "custom", hangModeEnabled: e.target.checked })); }
                }), " 挂机减负"
              )
            )
          ),

          // Collapsible Experimental Features Drawer (all OFF by default)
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
              h("span", null, "高级与实验性设置"),
              h("span", { style: { opacity: 0.7, fontSize: "12px" } }, showExp ? "收起 ▴" : "展开 ▾")
            ),
            showExp ? h("div", { style: { marginTop: "10px", fontSize: "12px", display: "flex", flexDirection: "column", gap: "8px" } },
              h("div", { style: expHint }, "纯显示层优化：不改数据、不写盘，异常自动停用，可随时关闭。"),
              // v1.1.0 modules: one master switch, result-only rows, status at right.
              h("div", { style: expGroup },
                h("div", { style: expTitle }, "页面渲染优化（实验）"),
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.intrusiveCssEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { intrusiveCssEnabled: e.target.checked })); }
                  }), " ", h("b", null, "总开关"), " — 一键暂停全部优化，回到只读诊断。"
                ),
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
                expRow({ title: "代码块限高", desc: "超长代码块自动限高并内部滚动，避免撑爆页面。", checked: !!cfg.codeBlockFoldEnabled, disabled: !cfg.intrusiveCssEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { codeBlockFoldEnabled: e.target.checked })); } }),
                expRow({ title: "工具组离屏", desc: "屏幕外的工具步骤不再渲染，减少滚动卡顿。", checked: !!cfg.stepOffscreenEnabled, disabled: !cfg.intrusiveCssEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { stepOffscreenEnabled: e.target.checked, rowOffscreenEnabled: e.target.checked ? false : cfg.rowOffscreenEnabled })); } }),
                h("div", { style: { display: "flex", flexDirection: "column", gap: "5px" } },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                    h("span", { style: expTitle }, "行级离屏（默认关）"),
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
                          onClick: function () { persistConfig(Object.assign({}, cfg, { rowOffscreenMode: mode, stepOffscreenEnabled: mode === "off" ? cfg.stepOffscreenEnabled : false })); }
                        }, label);
                      })
                    )
                  ),
                  h("div", { style: expHint }, "长会话可选；默认关闭，开启后如出现滚动异常会自动停用。"),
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
                  h("div", { style: expHint }, "开启后可按四场景自查并导出报告，通过前默认关闭。")
                ),
                expRow({ title: "聊天容器隔离", desc: "隔离消息流与工具组的重排影响，不改尺寸、不裁剪内容。", checked: !!cfg.containIsolationEnabled, disabled: !cfg.intrusiveCssEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { containIsolationEnabled: e.target.checked })); } }),
                expRow({ title: "数据窗口钳制（实验）", desc: "仅加载最近 " + M5_CLAMPED_MAX_MESSAGES + " 条消息以大幅减少节点；开启后更早消息不再上翻加载，重装或重启后生效。", checked: !!cfg.dataWindowClampEnabled, disabled: !cfg.intrusiveCssEnabled, status: "当前状态：" + (instr.m5Status === "on" ? "已生效" : instr.m5Status === "unavailable" ? "不可用" : "关闭"), tip: instr.m5Status === "unavailable" ? (instr.m5Detail || "模块未加载") : "实验项，默认关闭；失败会自动还原", onChange: function (e) { persistConfig(Object.assign({}, cfg, { dataWindowClampEnabled: e.target.checked })); } }),
                expRow({ title: "流式降级 Tier1", desc: "流式输出时暂停非必要动画，结束后自动恢复。", checked: cfg.streamCssTier1Enabled !== false, disabled: !cfg.intrusiveCssEnabled, status: "当前：" + (instr.m7Active ? "已注入" : "未注入"), onChange: function (e) { persistConfig(Object.assign({}, cfg, { streamCssTier1Enabled: e.target.checked })); } }),
                expRow({ title: "流式降级 Tier2（默认关）", desc: "更强的滤镜/毛玻璃降级，仅在 Tier1 开启后可选。", checked: !!cfg.streamCssTier2Enabled, disabled: !cfg.intrusiveCssEnabled || cfg.streamCssTier1Enabled === false, onChange: function (e) { persistConfig(Object.assign({}, cfg, { streamCssTier2Enabled: e.target.checked })); } }),
                h("div", { style: expHint }, "出现明显跳动或布局异常时会自动停用对应模块，可随时重新启用。"),
                expRow({ title: "结构异常保护", desc: "只读采样；异常自动停用对应模块，可手动重开。", checked: !!cfg.domGuardEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { domGuardEnabled: e.target.checked })); } })
              ),
              h("div", { style: expGroup },
                h("div", { style: expHint }, "通用性能（默认开启）"),
                expRow({ title: "媒体懒加载", desc: "只加载屏幕内的聊天图片，节省内存。", checked: !!cfg.mediaLazyEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { mediaLazyEnabled: e.target.checked })); } }),
                expRow({ title: "后台视频暂停", desc: "页面隐藏时暂停视频，释放解码器。", checked: !!cfg.videoPauseEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { videoPauseEnabled: e.target.checked })); } }),
                expRow({ title: "面板渲染隔离", desc: "减少本面板刷新对页面的影响。", checked: !!cfg.panelContainEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { panelContainEnabled: e.target.checked })); } }),
                expRow({ title: "空闲动画暂停", desc: "20 秒无操作后暂停面板动画。", checked: !!cfg.idleAnimPauseEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { idleAnimPauseEnabled: e.target.checked })); } }),
                expRow({ title: "流式输出降级", desc: "流式输出时关闭高开销样式，减少掉帧。", checked: !!cfg.streamDegradeEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { streamDegradeEnabled: e.target.checked })); } }),
                expRow({ title: "会话切换静默", desc: "切会话后短暂停止扫描，优先首屏渲染。", checked: !!cfg.sessionSwitchGuardEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { sessionSwitchGuardEnabled: e.target.checked })); } }),
                expRow({ title: "内存提示", desc: "内存持续增长时提示刷新，不自动刷新。", checked: !!cfg.memoryHintEnabled, onChange: function (e) { persistConfig(Object.assign({}, cfg, { memoryHintEnabled: e.target.checked })); } })
              ),
              h("div", { style: { paddingTop: "8px", borderTop: "1px solid rgba(128,128,128,0.18)" } },
                h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
                  h("span", null, h("b", null, "卡顿归因采样"), " — 采样 30 秒后自动停止"),
                  loaf.running
                    ? h("button", { style: btnBase, onClick: stopLoafProfiler }, "停止采样")
                    : h("button", { style: btnPrimary, onClick: startLoafProfiler }, "开始采样")
                ),
                !loaf.supported
                  ? h("div", { style: { opacity: 0.7, fontSize: "11px" } }, "当前环境不支持采样。")
                  : loaf.topScripts.length > 0
                    ? h("div", { style: { fontFamily: "monospace", fontSize: "11px", background: "rgba(128,128,128,0.06)", padding: "6px 8px", borderRadius: "6px" } },
                        h("div", { style: { marginBottom: "4px", opacity: 0.8 } },
                          (loaf.running ? "采样中：" : "上次采样结果" + (loaf.finishedAt ? " (" + formatLocalTime(loaf.finishedAt) + ")" : "") + "：") +
                          "捕获 " + loaf.frames + " 次卡顿，共阻塞 " + loaf.totalMs + " ms"
                        ),
                        loaf.topScripts.map(function (s) {
                          return h("div", { key: s.name }, "• " + s.ms + " ms — " + s.name);
                        })
                      )
                    : h("div", { style: { opacity: 0.7, fontSize: "11px" } },
                        loaf.running
                          ? "采样中，可关闭本页去操作…"
                          : loaf.finishedAt
                            ? "上次采样未发现明显卡顿。"
                            : "开始后可直接关闭本页去操作。"
                      )
              ),
              h("div", { style: { paddingTop: "8px", borderTop: "1px solid rgba(128,128,128,0.18)" } },
                h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                  h("div", null,
                    h("b", null, "后端模块热重载（不重启 DSH）"),
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } },
                      "当前版本：前端 v" + VERSION + " ｜ 后端 " + (verInfo.hostVersion ? "v" + verInfo.hostVersion : "旧版未上报") +
                      (verInfo.diskVersion ? " ｜ 磁盘 v" + verInfo.diskVersion : "") +
                      "（新增接口需重启 DSH）"
                    )
                  ),
                  h("button", { style: btnBase, disabled: reloading, onClick: doHotReloadHost }, reloading ? "重载中…" : "重载后端模块")
                )
              ),
              h("details", { style: { fontSize: "11px", opacity: 0.8 } },
                h("summary", { style: { cursor: "pointer", fontWeight: 600 } }, "技术详情（排障用）"),
                h("div", { style: { marginTop: "6px", display: "flex", flexDirection: "column", gap: "4px", opacity: 0.85 } },
                  h("div", null, "熔断规则：滚动跳变仅记录；layout-shift >0.05（1s 累计 >0.1）、锚点漂移 >2px、可见锚点 0 尺寸、行数断崖 >50%、结构异常等伴随证据才熔断低风险模块；同一会话连续 2 次后保持关闭，可手动重试。"),
                  h("div", null, "离屏仅跳过布局/绘制，不减少 DOM；用户输入/切会话/分页/流式/面板开关/overflow-anchor=none 期间不采样；归因优先级 M3>M2>M4>M7。"),
                  h("div", null, "M1 纯 CSS 限高 [data-chat-flow-key] pre；M2 仅对已展开 [data-step-process] 组注入 content-visibility，排除折叠分页锚点与流式节点；M3 直接子代选择器排除 group 行、[data-chat-motion]、流式/运行行与末尾 3 行；M4 contain: layout style（不含 size）；M5 惰性 patch 官方 session-controller 客户端 open()（声明 dsh.client.external，失败自动删除还原）；M7 仅在 [data-chat-running] 且支持 :has() 时注入纯 CSS。"),
                  h("div", null, "四场景自查：①切会话后滚动不跳；②上翻分页锚点不漂移；③流式输出不闪烁；④快速滚动回滚位置稳定。任一项异常→关闭并导出报告。"),
                  h("div", null, "M6 对聊天流图片写入 tracking 属性（卸载时精确还原）；通用性能项均为可选低风险开关。")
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
                h("button", {
                  style: (!srFailed && memDiag.suggestSoftReload) ? btnPrimary : btnBase,
                  onClick: function () { setSrConfirm(srConfirm === "doctor" ? null : "doctor"); }
                }, srFailed ? "重新测试软刷新" : "软刷新前端界面")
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
                : null,
              // Clear, reassuring 2-step confirmation panel before triggering reload
              srConfirm === "doctor" ? renderSoftReloadConfirmBox(isDesktop, srVerified) : null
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
                      var ok = startLongTaskSampling(NODE_DIAG_SAMPLE_MS, function (state) {
                        setLtDiag(state);
                        if (!state.running && state.supported) {
                          try { setNodeDiag(collectNodeComposition()); } catch {}
                        }
                      });
                      if (!ok) setMsg("当前环境不支持 Long Task 采样");
                    }
                  }, ltDiag && ltDiag.running ? "采样中…（请在聊天区滚动）" : "滚动 5 秒采样")
                )
              ),
              h("div", { style: { fontSize: "11px", opacity: 0.72, lineHeight: 1.5, marginBottom: "8px" } },
                "纯只读统计，不修改任何聊天节点。官方 0.3 聊天消息为全量挂载（无虚拟滚动），因此这里只报告节点构成，不做隐藏优化。"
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
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "消息行数（data-chat-flow-key）"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } }, d ? (d.flowRows.toLocaleString() + " 行") : "—")
                  ),
                  h("div", { style: tile },
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "工具步骤组（data-step-process）"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } },
                      d ? (d.stepGroups.toLocaleString() + " 组 · " + (d.cvSupported ? "content-visibility 可用" : "不支持离屏")) : "—")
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
                    h("div", { style: { opacity: 0.72, fontSize: "11px" } }, "滚动 5 秒 Long Task"),
                    h("div", { style: { fontWeight: 700, fontSize: "14px", marginTop: "2px" } },
                      ltDiag
                        ? (ltDiag.supported
                            ? (ltDiag.count + " 次 · 阻塞 " + ltDiag.totalMs + " ms" + (ltDiag.maxMs > 0 ? (" · 最长 " + ltDiag.maxMs + " ms") : ""))
                            : "当前环境不支持")
                        : "未采样")
                  )
                );
              })(),
              nodeDiag && nodeDiag.longestRows && nodeDiag.longestRows.length > 0
                ? h("div", { style: { marginTop: "8px", fontSize: "11px", opacity: 0.72 } },
                    "节点最多的 10 行：" + nodeDiag.longestRows.slice(0, 10).join("、") + " 个（含自身）"
                  )
                : null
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

    function registerSettingsSection(ctx) {
      try {
        var slots = ctx.get("slots", false);
        if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") {
          return null;
        }
        var dispose = null;
        slots.inject("settings.section", function () {
          try {
            var d = slots.register({
              name: "settings.section",
              id: PLUGIN_NAME,
              order: 65,
              label: "轻舟"
            }, SettingsPanel);
            if (typeof d === "function") dispose = d;
          } catch {}
        });
        return function () {
          try { if (typeof dispose === "function") dispose(); } catch {}
        };
      } catch {
        return null;
      }
    }

    // P0-B + v1.2.0: hidden page -> pause samplers immediately; hidden > 45s -> deep
    // sleep (stop every observer/timer, clear resource timings); visible -> resume.
    function installVisibilityPause() {
      if (typeof document === "undefined" || typeof document.addEventListener !== "function") {
        return function () {};
      }
      var onVisibilityChange = function () {
        try {
          if (document.hidden) {
            pauseGlobalLoaf();          // clear every sampler timer while backgrounded
            try { freezeVideos(); } catch {}
            try { applyIdleAttribute(false); } catch {}
            if (domPerf.deepSleepTimer) clearTimeout(domPerf.deepSleepTimer);
            domPerf.deepSleepTimer = setTimeout(function () {
              domPerf.deepSleepTimer = null;
              deepSleepDomPerf();
            }, DEEP_SLEEP_MS);
          } else {
            if (domPerf.deepSleepTimer) { clearTimeout(domPerf.deepSleepTimer); domPerf.deepSleepTimer = null; }
            if (panelOpen) resumeGlobalLoafIfPaused();
            try { syncGeneralPerf(); } catch {}
            try { evaluateIntrusiveGuard("visible"); } catch {}
            try { refreshIntrusiveInjection(); } catch {}
            if (domPerf.deepAsleep) wakeDomPerf();
            else {
              ensureScrollListener();
              cleanupRowClasses();
              scheduleCodeScan(CODE_SCAN_DEBOUNCE_MS);
            }
          }
        } catch {}
      };
      document.addEventListener("visibilitychange", onVisibilityChange);
      return function () {
        try { document.removeEventListener("visibilitychange", onVisibilityChange); } catch {}
        if (domPerf.deepSleepTimer) { clearTimeout(domPerf.deepSleepTimer); domPerf.deepSleepTimer = null; }
      };
    }

    function apply(ctx) {
      var disposers = [];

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

      // 1b) Generic DOM-performance controller (row isolation, scroll yielding, deep
      // sleep, code-block UX), owned by ctx.effect and fully torn down on unload.
      try {
        if (effect) {
          disposers.push(effect(function () {
            try { syncDomPerf(); } catch {}
            return teardownDomPerf;
          }));
        } else {
          try { syncDomPerf(); } catch {}
          disposers.push(teardownDomPerf);
        }
      } catch (err) {
        try { console.warn("[dsh-qingzhou] DOM performance setup failed:", err); } catch {}
      }

      // 1c) Visibility pause for the module-level LoAF sampler (P0-B, extended in v1.1.0).
      try {
        disposers.push(installVisibilityPause());
      } catch {}

      // 1d) v1.0.0 generic performance suite (media lazy-load/video freeze, panel
      // containment, idle animation pause, streaming degradation, session-switch quiet
      // window, memory hint). Owned by ctx.effect; silently degrades on old hosts.
      try {
        if (effect) {
          disposers.push(effect(function () {
            try { syncGeneralPerf(); } catch {}
            return teardownGeneralPerf;
          }));
        } else {
          try { syncGeneralPerf(); } catch {}
          disposers.push(teardownGeneralPerf);
        }
      } catch (err) {
        try { console.warn("[dsh-qingzhou] general performance setup failed:", err); } catch {}
      }

      // 1e) v1.2.0 M5: experimental data-window clamp (declared external; lazy require,
      // self-restoring; unload deletes the own descriptor and leaves the base open() intact).
      try {
        if (effect) {
          disposers.push(effect(function () {
            try { syncDataWindowClamp(); } catch {}
            return uninstallDataWindowClamp;
          }));
        } else {
          try { syncDataWindowClamp(); } catch {}
          disposers.push(uninstallDataWindowClamp);
        }
      } catch (err) {
        try { console.warn("[dsh-qingzhou] data-window clamp setup failed:", err); } catch {}
      }

      // 2) Settings section slot ("settings.section"), only after Client services are injected.
      try {
        var disposeSection = registerSettingsSection(ctx);
        if (typeof disposeSection === "function") disposers.push(disposeSection);
      } catch (err) {
        try { console.warn("[dsh-qingzhou] settings section registration failed:", err); } catch {}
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
    return module.exports;
  }
});
} catch (err) {
  if (!/duplicate factory registration/i.test(String(err && err.message || err))) {
    if (typeof queueMicrotask === "function") queueMicrotask(function () { throw err; });
    else setTimeout(function () { throw err; }, 0);
  }
}
