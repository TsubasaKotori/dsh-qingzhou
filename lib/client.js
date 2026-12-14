/**
 * dsh-qingzhou — Browser half (self-contained client bundle, v1.0.1).
 * v1.0.0 (fork): renamed to dsh-qingzhou; API route prefix and mutation header
 * renamed; behaviour identical to upstream v0.9.4 (v0.9.3 copy slimming kept).
 * host-side P0 security hardening from v0.9.0 is kept, and the client keeps the
 * matching security wiring (mutation header / fetch timeout / no debug globals).
 *
 * v1.2.0 adds generic (machine-independent) in-renderer performance mechanisms,
 * all registered through ctx.effect and fully torn down on unload:
 *   - row-level offscreen isolation was REMOVED in v1.2.2: DSH's chat list is virtualized
 *     by @tanstack/react-virtual (overscan 3 + ResizeObserver-measured rows), so a 96px
 *     contain-intrinsic-size placeholder polluted the virtualizer's size cache and broke
 *     offsets/anchoring on fast scroll (rows could appear blank/vanished); offscreen rows
 *     are unmounted anyway, so the isolation was redundant as well.
 *   - scroll yielding: every DOM scan pauses during scrolling and a single light
 *     recompute runs 200ms after the last scroll event;
 *   - deep sleep: after 45s hidden all observers/timers stop and resource timings are
 *     cleared; becoming visible re-initialises them on demand;
 *   - code-block UX: long <pre> blocks are capped at 280px (internal scroll) with a
 *     gradient mask and a "展开代码" button that restores the full block; detection is
 *     debounced so streaming output never floods the main thread.
 *   - v1.2.1 fix: code-block bottom corners stay rounded — the <pre> cap now uses
 *     `contain: layout style` (paint containment squared off the host radius) and the
 *     gradient mask inherits the host block's bottom corner radius.
 *   - v1.2.2 fix: removed the automatic [data-chat-flow-key] row isolation (virtualized
 *     chat list; see above) and only cleans up stale row classes left by older versions.
 *   - v1.0.0 generic optimisations (each an opt-out switch, ctx.effect-owned, silent
 *     fallback, zero host/API change): media lazy-load + background video freeze; panel
 *     containment; idle animation pause; streaming quiet degradation; session-switch
 *     quiet window; renderer memory soft-reload hint.
 *
 * DSH 0.3.0 switched its client plugin surface: harness internal client packages
 * (e.g. the session-controller package) are no longer loadable from a plugin
 * factory, and injected Client services cannot be touched inside the factory body.
 * This bundle therefore keeps the factory side-effect free and only registers
 * resources inside `apply(ctx)` (CSS style element via ctx.effect, settings slot),
 * tearing them down through Cordis disposers.
 *
 * ZERO background polling, ZERO rAF loops, ZERO unsolicited network beacons.
 * Provides:
 *   1. Scroll yielding during chat scrolling (all DOM scans pause; one light recompute
 *      200ms after the last scroll event) + optional Hang Mode;
 *   2. Code-block UX: cap + gradient mask + one-click expand;
 *   3. "Performance Cockpit" settings section ("轻舟") with SVG health gauge, 2x2 preset cards,
 *      3 segmented tabs, visual storage bars, before/after delta snapshots, and reversible cold archiver.
 *   4. v0.8.3 large-session list: oversized sessions are listed inline with checkboxes so the user can
 *      pick exactly which ones to cold-archive (reversible move; running sessions are guarded server-side).
 *   5. v1.2.0 generic performance: scroll yielding, 45s deep sleep, debounced observers
 *      (zero machine-specific tuning, zero background polling); v1.2.2 dropped row-level
 *      content-visibility because the host chat list is already virtualized.
 * (Transcript stream slimming was removed: DSH 0.3 no longer exposes that client surface.)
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
    var VERSION = "1.0.1";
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
    // v1.0.0: experimental row-level offscreen CSS (opt-in only; OFF by default).
    // It does NOT remove DOM nodes — the official chat mounts every message row — it only
    // skips offscreen layout/paint. The streaming row is exempted so token rendering never
    // switches between content-visibility states mid-stream.
    var OFFSCREEN_EXPERIMENTAL_CSS = [
      "[data-chat-flow-key] { content-visibility: auto !important; contain-intrinsic-size: auto 300px !important; }",
      "[data-chat-flow-key]:has([data-streaming]) { content-visibility: visible !important; contain-intrinsic-size: auto !important; }"
    ].join("\n");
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

    // ── 1) Pure CSS Offscreen Optimization, Hang Mode & Experimental GPU Lite ─
    function applyCssOptimization(cfg) {
      if (typeof document === "undefined" || !document.head) return;
      var existing = document.getElementById(STYLE_ELEMENT_ID);
      if (!cfg.cssOffscreenEnabled && !cfg.offscreenCssEnabled && !cfg.hangModeEnabled && !cfg.expGpuLiteEnabled && !cfg.streamDegradeEnabled && !cfg.idleAnimPauseEnabled && !cfg.panelContainEnabled) {
        if (existing) existing.remove();
        return;
      }
      var rules = [];
      if (cfg.cssOffscreenEnabled) {
        // v1.2.2: no row-level content-visibility (the chat list is virtualized); only the
        // code-block reader rules are injected. Scroll yielding and deep sleep are JS-only.
        rules.push(CODE_CSS);
        rules.push("[role='treeitem'][class*='sessionRow'] { content-visibility: auto; contain-intrinsic-size: auto 34px; }");
      }
      if (cfg.offscreenCssEnabled) rules.push(OFFSCREEN_EXPERIMENTAL_CSS);
      if (cfg.hangModeEnabled) {
        // Targeted selectors ONLY — never use `*, *::before, *::after` which quadruples Blink style matching cost!
        rules.push(
          "[class*='spinner'], [class*='Spinner'], [class*='pulse'], [class*='Pulse'], [class*='loading'], [class*='Loading'] { animation: none !important; }",
          "[role='main'], main { scroll-behavior: auto !important; }"
        );
      }
      if (cfg.expGpuLiteEnabled) {
        // Targeted code-block height cap only (no global wildcard rules)
        rules.push(
          "pre { max-height: 280px !important; overflow: auto !important; contain: content; }"
        );
      }
      if (cfg.panelContainEnabled) rules.push(PANEL_CONTAIN_CSS);
      if (cfg.idleAnimPauseEnabled) rules.push(PANEL_IDLE_CSS);
      if (CHAT_DOM_WRITES_ENABLED && cfg.streamDegradeEnabled) rules.push(STREAM_CSS);
      var cssText = rules.join("\n");
      if (!existing) {
        existing = document.createElement("style");
        existing.id = STYLE_ELEMENT_ID;
        document.head.appendChild(existing);
      }
      if (existing.textContent !== cssText) {
        existing.textContent = cssText;
      }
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

    function scanLazyMedia() {
      if (!CHAT_DOM_WRITES_ENABLED) return;
      mediaGuard.scanTimer = null;
      if (typeof document === "undefined") return;
      try {
        var imgs = document.querySelectorAll("img:not([" + LAZY_MEDIA_ATTR + "])");
        for (var i = 0; i < imgs.length; i++) {
          var img = imgs[i];
          try {
            if (!img.getAttribute("loading")) img.setAttribute("loading", "lazy");
            if (!img.getAttribute("decoding")) img.setAttribute("decoding", "async");
            img.setAttribute(LAZY_MEDIA_ATTR, "1");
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
      if (!runtimeConfig || !(runtimeConfig.mediaLazyEnabled || runtimeConfig.videoPauseEnabled)) return;
      mediaGuard.running = true;
      scanLazyMedia();
      try {
        if (typeof MutationObserver === "function") {
          mediaGuard.observer = new MutationObserver(scheduleMediaScan);
          mediaGuard.observer.observe(document.body, { childList: true, subtree: true });
        }
      } catch {}
      try { document.addEventListener("visibilitychange", onVisibilityVideoFreeze); } catch {}
      if (document.hidden) freezeVideos();
    }

    function stopMediaGuard() {
      mediaGuard.running = false;
      if (mediaGuard.scanTimer) { clearTimeout(mediaGuard.scanTimer); mediaGuard.scanTimer = null; }
      if (mediaGuard.observer) { try { mediaGuard.observer.disconnect(); } catch {} mediaGuard.observer = null; }
      try { document.removeEventListener("visibilitychange", onVisibilityVideoFreeze); } catch {}
      try {
        var marked = document.querySelectorAll("[" + LAZY_MEDIA_ATTR + "]");
        for (var i = 0; i < marked.length; i++) {
          try {
            marked[i].removeAttribute("loading");
            marked[i].removeAttribute("decoding");
            marked[i].removeAttribute(LAZY_MEDIA_ATTR);
          } catch {}
        }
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
      if (cfg.mediaLazyEnabled || cfg.videoPauseEnabled) startMediaGuard();
      else stopMediaGuard();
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
        return { totalNodes: 0, flowRows: 0, rowsTotalNodes: 0, avgPerRow: 0, top10Nodes: 0, top10SharePct: 0, chatSharePct: 0, longestRows: [] };
      }
      var totalNodes = document.querySelectorAll("*").length;
      var rows = document.querySelectorAll("[data-chat-flow-key]");
      var rowCount = rows.length;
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

      function doScan(switchTab) {
        setScanning(true);
        setMsg("正在体检…");
        apiGet("scan").then(function (res) {
          setScanning(false);
          if (res && res.ok) {
            setScan(res.report);
            setLiveDom(function (p) {
              return Object.assign({}, p, { domNodes: document.querySelectorAll("*").length });
            });
            if (switchTab) setActiveTab("doctor");
            setMsg("体检完成：发现 " + res.report.warnings.length + " 项提醒");
          } else {
            setMsg("体检失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) {
          setScanning(false);
          setMsg("体检异常：" + e.message);
        });
      }

      function doPreviewArchive() {
        setMsg("正在预览…");
        apiPost("archive/preview", {
          minAgeDays: cfg.archiveMinAgeDays,
          minSizeMB: cfg.archiveMinSizeMB
        }).then(function (res) {
          if (res && res.ok) {
            setPreview(res);
            setMsg("可归档 " + res.selectedCount + " 个会话（" + res.totalMB + " MB）");
          }
        }).catch(function (e) { setMsg("预览失败：" + e.message); });
      }

      function doRunArchive() {
        if (!preview || !preview.items || preview.items.length === 0) return;
        setMsg("正在归档…");
        apiPost("archive/run", { items: preview.items }).then(function (res) {
          if (res && res.ok) {
            setMsg("已归档 " + res.movedCount + " 个会话，可随时还原");
            setPreview(null);
            doScan(false);
            loadArchiveList(archQ);
          } else {
            setMsg("归档失败：" + ((res && res.reason) || "未知错误"));
          }
        }).catch(function (e) { setMsg("归档异常：" + e.message); });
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
        }).catch(function (e) { setMsg("归档异常：" + e.message); });
      }

      function loadArchiveList(q) {
        apiGet("archive/list?q=" + encodeURIComponent(q || "")).then(function (res) {
          if (res && res.ok) setArchList(res);
        }).catch(function () {});
      }

      function doRestoreOne(entry) {
        apiPost("archive/restore", { items: [{ workspace: entry.workspace, sessionId: entry.sessionId }] }).then(function (res) {
          if (res && res.ok && res.restoredCount > 0) {
            setMsg("已还原「" + (entry.title || entry.sessionId) + "」");
            loadArchiveList(archQ);
          } else {
            setMsg("还原失败：" + JSON.stringify(res && res.failed));
          }
        }).catch(function (e) { setMsg("还原异常：" + e.message); });
      }

      function doSyncGhostCache() {
        setMsg("正在清理侧栏残留…");
        apiPost("archive/sync-cache", {}).then(function (res) {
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
                disabled: scanning,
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
                      disabled: selected.length === 0,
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
            showExp ? h("div", { style: { marginTop: "10px", fontSize: "12px", display: "flex", flexDirection: "column", gap: "10px" } },
              h("div", { style: { opacity: 0.78, fontSize: "11px" } },
                "以下选项均为纯外挂、可随时关闭；不兼容时自动静默降级。"
              ),
              h("label", { style: { cursor: "pointer" } },
                h("input", {
                  type: "checkbox",
                  checked: !!cfg.expGpuLiteEnabled,
                  onChange: function (e) { persistConfig(Object.assign({}, cfg, { expGpuLiteEnabled: e.target.checked })); }
                }), " ", h("b", null, "代码块限高与隔离"), " — 限制超长代码块高度，减少重排。"
              ),
              h("div", { style: { paddingTop: "8px", borderTop: "1px solid rgba(128,128,128,0.18)", display: "flex", flexDirection: "column", gap: "6px" } },
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.offscreenCssEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { preset: "custom", offscreenCssEnabled: e.target.checked })); }
                  }), " ", h("b", null, "实验性：离屏跳过渲染（仅降开销，有滚动风险）"), " — 仅作用于聊天消息行；流式行自动豁免。"
                ),
                h("div", { style: { opacity: 0.72, fontSize: "11px", color: "var(--dsw-alias-state-warning-primary, #b45309)" } },
                  "⚠️ 本开关不减少 DOM 节点数，只降低离屏布局开销，有滚动跳动风险，请谨慎开启。"
                ),
                h("div", { style: { opacity: 0.78, fontSize: "11px" } }, "通用前端性能（默认开启）"),
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.mediaLazyEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { mediaLazyEnabled: e.target.checked })); }
                  }), " ", h("b", null, "媒体懒加载"), " — 图片按需解码，减少首屏解码开销。"
                ),
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.videoPauseEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { videoPauseEnabled: e.target.checked })); }
                  }), " ", h("b", null, "后台视频暂停"), " — 页面隐藏时暂停所有视频，释放解码器。"
                ),
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.panelContainEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { panelContainEnabled: e.target.checked })); }
                  }), " ", h("b", null, "面板渲染隔离"), " — 用 layout/paint containment 隔离本面板更新。"
                ),
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.idleAnimPauseEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { idleAnimPauseEnabled: e.target.checked })); }
                  }), " ", h("b", null, "空闲动画暂停"), " — 20 秒无操作后暂停本面板的非核心动画。"
                ),
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.streamDegradeEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { streamDegradeEnabled: e.target.checked })); }
                  }), " ", h("b", null, "流式输出降级"), " — 流式输出期间关闭重绘开销大的样式（如毛玻璃）。"
                ),
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.sessionSwitchGuardEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { sessionSwitchGuardEnabled: e.target.checked })); }
                  }), " ", h("b", null, "会话切换静默"), " — 切换会话后短暂停止扫描，优先首屏渲染。"
                ),
                h("label", { style: { cursor: "pointer" } },
                  h("input", {
                    type: "checkbox",
                    checked: !!cfg.memoryHintEnabled,
                    onChange: function (e) { persistConfig(Object.assign({}, cfg, { memoryHintEnabled: e.target.checked })); }
                  }), " ", h("b", null, "内存提示"), " — 前端堆持续增长时提示软刷新，不自动刷新。"
                )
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
            h("div", { style: surfaceCard },
            h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "10px" } },
              h("span", { style: { fontWeight: 600 } }, "存储与会话（只读）"),
              h("div", { style: { display: "flex", gap: "6px" } },
                scan ? h("button", { style: btnBase, onClick: doCopySummaryForAI }, "复制摘要") : null,
                h("button", { style: btnPrimary, disabled: scanning, onClick: function () { doScan(false); } }, scanning ? "扫描中…" : "重新体检")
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
              h("button", { style: btnBase, onClick: doPreviewArchive }, "预览归档清单"),
              preview && preview.selectedCount > 0
                ? h("button", { style: btnPrimary, onClick: doRunArchive }, "确认归档 " + preview.selectedCount + " 个会话 (" + preview.totalMB + " MB)")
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
              h("button", { style: Object.assign({}, btnBase, { padding: "3px 9px", fontSize: "11px" }), onClick: doSyncGhostCache }, "修复侧栏残留")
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
                    h("button", { style: Object.assign({}, btnBase, { padding: "3px 10px", fontSize: "11px", flexShrink: 0 }), onClick: function () { doRestoreOne(ent); } }, "还原")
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
