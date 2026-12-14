# 更新日志 / Changelog

本日志按「**发现了什么问题 → 改了什么**」记录每个版本的真实演进与实测数据。

> **主要协作模型**：本项目全程由人类作者主导需求、安全边界与真机验收，主要由 **Antigravity（Gemini 4 Neon）** 协作完成排查、编码、测试与迭代。

---

## v1.3.2 (2026-12-14) — 节点构成诊断（只读）：先量化，再做任何优化
- **事实澄清**：反编译 + 实测 DSH 0.3.0-alpha.1 聊天实现（`@deepseek-ai/dsh-client-ui-chat`）后确认：**官方对话消息行是全量挂载的，没有虚拟滚动**；唯一的 `@tanstack/react-virtual` 虚拟器只服务左侧「轮次轨道」的 10px 标记（`TURN_SPACING_PX = 10`、`overscan: 3`）。因此「8000+ DOM 是虚拟滚动缓冲」的判断是错的；纯 CSS `content-visibility` 既不能减少 DOM 节点数（React fiber / querySelectorAll 计数不变），又可能改变真实行高、与宿主分页锚点和滚动保持器冲突导致滚动跳跃——**本期不做隐藏优化**。
- **新增（纯只读）**：设置 → 轻舟 → 体检与快照，新增「节点构成诊断（只读）」卡片：
  - 总 DOM 节点数、`[data-chat-flow-key]` 消息行数、平均每行节点数；
  - 节点最多的 10 行节点合计与占全页占比、聊天行节点占全页比例、最长行信息；
  - 「滚动 5 秒采样」：`PerformanceObserver` 统计 5 秒内 Long Task 次数、总阻塞毫秒、最长单次；采样自动结束并刷新节点快照；
  - 打开体检页自动刷新一次快照；全部经 `querySelectorAll` 只读，不写任何 DOM；采样器由 `teardownGeneralPerf()` 统一回收。
- **改动**：`lib/client.js` 新增 `NODE_DIAG_SAMPLE_MS = 5000`、`collectNodeComposition()`、`startLongTaskSampling()`/`stopLongTaskSampling()` 与体检页卡片；版本号 1.3.2；`lib/config-store.js` 未改。
- **验证**：`node --check lib/client.js` 通过；`node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` → **19/19 通过**（新增 7 条 v1.3.2 断言，并修正 v1.2.2 注释中「虚拟列表」的错误描述）。

## v1.3.1 (2026-12-14) — 紧急热修：立即停止一切聊天 DOM 写入（AI 回复气泡消失事故）
- **问题**：v1.3.0 安装后切换会话/重渲染时，**所有 AI 回复气泡消失，只剩「已完成」和用时**；初步定位为插件对官方 React 管理树内节点的直接写入（v1.2.x 起对聊天内 `<pre>` 做包裹/插入按钮/加类名，v1.3.0 又给聊天 `<img>` 写属性、给滚动容器写 `data-dsh-qingzhou-streaming`），导致 React 复用时真实 DOM 与虚拟 DOM 失配、子树被整体卸载。
- **修复**：新增主开关 `CHAT_DOM_WRITES_ENABLED = false`，对 14 个会写聊天 DOM 的函数统一硬性短路——`cleanupRowClasses`、`ensureCodeWrapper`、`decorateCodeBlock`、`scanCodeBlocks`、`removeCodeOverflowUi`、`unwrapCodeBlock`、`cleanupOrphanCodeWrappers`、`cleanupAllCodeWrappers`、`startRowObserver`、`startResizeObserver`、`scheduleRowScan`、`scheduleCodeScan`、`scanLazyMedia`、`markStreaming`；流式降级 CSS 也同步失效（不再注入）。**不删除官方聊天节点的类名/属性、不包裹、不插入、不修改样式**，插件对聊天区回到纯只读观察。
- **保留的只读/自属能力**：滚动让路（仅读 scrollTop/节流）、45s 深度休眠、面板 `contain: layout paint`、20s 空闲暂停（仅自身面板）、内存软刷新提示（仅面板）、后台 `<video>.pause()`（不改 DOM 结构/属性）；`ctx.effect` 卸载清理不变。
- **恢复步骤**：软刷新前端界面（Ctrl+R）即可重建渲染树、清掉 v1.2.x/1.3.0 留下的包裹节点；如气泡仍不出现，重启 DSH 一次。
- **验证**：`node --check lib/client.js` 通过；`node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` 19/19 通过（新增 v1.3.1 断言：主开关为 false、≥12 处守卫、流式 CSS 失效）；zip v1.3.1 解压复验 19/19。
- **后续**：官方虚拟列表内的任何 DOM 增强（代码块阅读器、懒加载、流式标记）暂停，直到有经过真机验证、不触碰 React 管理节点的替代方案（如纯 CSS 选择器或宿主官方 API）。

## v1.3.0 (2026-12-14) — 通用性能套件：媒体懒加载 + 面板隔离 + 空闲暂停 + 流式降级 + 切换静默 + 内存提示
- **需求**：用户要求借鉴社区插件（`dsh-perf-boost` 等）并自研，新增六项「纯外挂、零侵入、`ctx.effect` 注册与清理、不兼容静默降级」的深度优化，拆成独立开关放进「高级与实验性设置」，默认开启低风险项：① 图片 `loading=lazy`/`decoding=async` + 后台视频暂停；② 面板自身 `contain: strict`；③ 20s 无交互降帧/暂停非核心 loading 动画（不能劫持官方 rAF）；④ 流式输出时给主容器加临时类名并降低非活动区重绘（结束防抖 1000ms）；⑤ 切换会话后 200ms 内不做 DOM 扫描，仅对历史 `<pre>` 延迟解析；⑥ `performance.memory` 连续增长时在面板低调提示「建议软刷新」。
- **改了什么**（`lib/client.js` + `lib/config-store.js`；host 路由/API/存储零改动，无需重启 DSH）：
  - 新增 §2.7 通用性能套件：`mediaGuard` / `idleGuard` / `streamGuard` 三个控制器，含 `freezeVideos`、`scanLazyMedia`、`startMediaGuard`/`stopMediaGuard`、`startIdleGuard`/`stopIdleGuard`、`streamObserverCallback`、`isStreamingActive`、`isSessionQuietWindow`、`syncGeneralPerf()` 与 `teardownGeneralPerf()`；全部经 `ctx.effect` 注册，卸载时断开观察器/事件监听、清空定时器、移除 `data-dsh-qingzhou-*` 属性与懒加载属性。
  - **媒体懒加载与视频冻结**：`MutationObserver(document.body)` 800ms 防抖扫描新增 `<img>`，动态补 `loading="lazy"`、`decoding="async"` 并打 `data-dsh-qingzhou-lazy` 标记（卸载时移除）；`visibilitychange` 隐藏时遍历全部 `<video>` 调用 `.pause()`。
  - **面板渲染隔离**：设置面板根节点加 `data-dsh-qingzhou-panel`，开关开启时加 `dsh-qingzhou-contain`；实测改用 **`contain: layout paint`** 而非 `contain: strict` —— 后者包含 size containment，会让自动高度容器（面板动态高度）塌陷为 0。
  - **空闲降帧**：全局 `scroll/mousemove/keydown/pointerdown/touchstart/wheel`（passive + capture）刷新 20s 计时器；超时给面板加 `data-dsh-qingzhou-idle`，CSS 仅暂停面板内元素动画（`animation-play-state: paused`），任意交互立即恢复；**不触碰宿主 rAF**，也不影响聊天区动画。
  - **流式静默降级**：`MutationObserver` 统计 500ms 窗口内新增节点数 ≥24 视为流式输出，给聊天滚动容器加 `data-dsh-qingzhou-streaming` 属性；宿主类名是构建哈希、不可依赖，因此 CSS 仅作用于内联样式特征（`[style*='backdrop-filter']` → `backdrop-filter: none`，`[style*='will-change']` → `will-change: auto`）；1000ms 无新增后移除；流式期间代码块扫描自动顺延，避免抢主线程。
  - **会话切换静默**：同一次 mutation 批量移除 ≥24 节点视为切换/重渲染，记录 `quietUntil = now + 600ms`；`scheduleRowScan` / `scheduleCodeScan` 在静默窗口内自动延后，优先首屏渲染。历史 `<pre>` 的 `content-visibility` 因虚拟列表存在占位污染风险，明确**不做**（v1.2.2 的教训）。
  - **内存软刷新提示**：面板挂载时以 15s 递归 `setTimeout`（非 `setInterval`，保持零常驻轮询）读取 `performance.memory`，连续 3 次增长时在面板顶部显示低调提示条「建议软刷新前端释放内存」，点击跳到「体检与快照」页；面板卸载或页面隐藏即停采样。
  - **7 个独立开关**：`mediaLazyEnabled`、`videoPauseEnabled`、`panelContainEnabled`、`idleAnimPauseEnabled`、`streamDegradeEnabled`、`sessionSwitchGuardEnabled`、`memoryHintEnabled`，`DEFAULT_CONFIG` 全为 `true`、`sanitizeConfig` 布尔白名单；在「高级与实验性设置」抽屉内逐项可关，关闭面板隔离/空闲暂停/流式降级时对应 CSS 规则与属性同步移除。
- **验证**：`node --check lib/client.js lib/config-store.js` 通过；`node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` **19/19 通过**（`ctx.effect` 所有权断言由 2 升为 3；新增 v1.3.0 断言：懒加载/视频冻结/`contain: layout paint`/20s 空闲/流式标记/600ms 静默/15s 内存采样/生命周期函数）；zip 重打并解压复验 19/19。
- **说明**：全部为渲染层外挂，不改变宿主 DOM 结构、不修改落盘数据、不新增 host 路由；任一机制在开关关闭或宿主不兼容时静默跳过；20s 空闲计时器只暂停本插件面板动画，内存提示只在面板打开时进行。

## v1.2.2 (2026-12-14) — 修复：快速上滑后 AI 回复整段消失（行级离屏与虚拟列表冲突）
- **问题**：用户实测反馈：v1.2.1 下「快速向上滑动之后，AI 的回复突然全都消失了」。
- **原因**：DSH 0.3 的聊天列表由 `@tanstack/react-virtual` 虚拟滚动驱动（overscan 3 + `ResizeObserver` 实测行高并缓存）。v1.2.0 给 `[data-chat-flow-key]` 行注入 `content-visibility: auto; contain-intrinsic-size: auto 96px`；快速滚动时行会短暂处在视口外，浏览器按 96px 占位高度参与布局，该占位被虚拟器的 `ResizeObserver` 记入尺寸缓存，污染偏移/锚点计算 → 快速上滑后虚拟器错位，表现为整段回复空白/消失。另外，看不见的行本来就被虚拟列表卸载，行级离屏纯属冗余。
- **修复**（仅 `lib/client.js`）：**移除行级 content-visibility/contain 机制** —— 删除 `ROW_*` 常量、规则注入与 `applyRowIsolation()`/`rowIsStreaming()`，只保留 `cleanupRowClasses()` 清理旧版本残留的 `dsh-qingzhou-row-*` 类；滚动让路、45s 深度休眠、代码块阅读器（含 v1.2.1 圆角修复）全部保留；侧边栏 `[role='treeitem'][class*='sessionRow']` 的 34px 离屏保持不变（历史版本无异常反馈）。
- **验证**：`node --check lib/client.js` 通过；`node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` **19/19 通过**（perf-guard 断言更新为：不得注入 `contain-intrinsic-size: auto 96px` / `applyRowIsolation` / `ROW_CONTAINMENT_RULE`，且必须保留 `cleanupRowClasses`）；zip v1.2.2 重新打包并解压复验 19/19。
- **说明**：这不是放弃长会话优化——聊天行的离屏由 DSH 0.3 的虚拟列表负责，轻舟只保留真正有收益且零冲突的滚动让路、深度休眠与代码块阅读器。

## v1.2.1 (2026-12-14) — 修复：代码块阅读器底部圆角被裁平
- **问题**：v1.2.0 上线后用户实测截图反馈：代码块底部（「展开代码」区域）的圆角消失，变成直角。
- **原因**：① 给 `<pre>` 加的 `contain: content` 包含 paint containment，会把 pre 的后代绘制裁剪到**直角矩形**，覆盖宿主的圆角；② 40px 渐变遮罩本身是无圆角方框，直接盖住代码块底部两角。
- **修复**（仅 `lib/client.js`）：`<pre>` 限高规则由 `contain: content` 改为 `contain: layout style`（保留布局/样式隔离、去掉绘制裁剪）；渐变遮罩默认 `border-bottom-left/right-radius: 8px`，并在 `decorateCodeBlock` 中用新增的 `findBottomCornerRadius()` 向上最多 4 层取宿主真实底部圆角（取 `border-bottom-*-radius` 最大值）写入遮罩内联样式，确保与代码块圆角一致；展开/收起/卸载逻辑不变。
- **验证**：`node --check lib/client.js` 通过；`node --test --test-isolation=none ...` **19/19 通过**（新增静态断言：`contain: layout style`、遮罩圆角 helper）。

## v1.2.0 (2026-12-14) — 行级离屏 + 滚动让路 + 45s 深度休眠 + 代码块阅读器
- **需求**：用户要求四点通用性能优化，全部在渲染进程内完成、不依赖特定机器、必须在 `apply(ctx)` 中用 `ctx.effect` 注册并在卸载时完整清理（监听器/定时器/动态 DOM）：① 行级离屏（`[data-chat-flow-key]` 行，流式行禁止 content-visibility，只加 `contain: layout`）；② 滚动让路（滚动时暂停所有 DOM 扫描，停止 200ms 后补算一次）；③ 后台深度休眠（hidden 超过 45s 清空资源计时并停掉全部观察器，可见时按需重建）；④ 代码块隔离与阅读体验（280px 内部滚动 + 40px 渐变遮罩 + 一键展开，流式时检测防抖）。
- **改了什么**（仅 `lib/client.js`；host/config/存储零改动，沿用既有「离屏」开关，无需改配置、无需重启 DSH）：
  - **行级离屏**：新增 `domPerf` 控制器；`[data-chat-flow-key]` 直接子行加 `dsh-qingzhou-row-offscreen`（`content-visibility: auto; contain-intrinsic-size: auto 96px`）；流式行（`data-state="running"` 或含 `[data-streaming]`）只加 `dsh-qingzhou-row-containment`（`contain: layout`），绝不加 content-visibility，避免高度跳动/闪烁；不再对聊天容器本身加离屏规则。
  - **滚动让路**：从首行向上发现 `overflow-y: auto|scroll` 的滚动容器并挂 passive `scroll` 监听；滚动期间所有扫描（行标记/代码检测/节点统计）直接跳过，滚动停止 200ms（`SCROLL_IDLE_MS`）后只做一次轻量补算。
  - **深度休眠**：`visibilitychange` 隐藏时暂停 LoAF 采样，45s（`DEEP_SLEEP_MS`）后断开 MutationObserver/ResizeObserver、清空全部定时器并 `performance.clearResourceTimings()`；页面恢复可见时按需重建观察器与滚动监听。
  - **代码块阅读器**：对聊天流内 `<pre>` 注入 `max-height: 280px; overflow-y: auto; contain: content`，`scrollHeight > 280` 时外包包裹器加 40px 渐变遮罩（色值取 `--dsw-alias-bg-layer-2`）与右下角「展开代码」按钮；点击解除限高并隐藏遮罩/按钮；检测统一 600ms（`CODE_SCAN_DEBOUNCE_MS`）防抖，流式输出不触发频繁计算。
  - **生命周期**：以上全部在 `ctx.effect(function () { syncDomPerf(); return teardownDomPerf; })` 内注册；卸载时 teardown 清理 observers/timers/scroll 监听、恢复代码块 DOM、移除行类。常量：`ROW_SCAN_DEBOUNCE_MS = 800`、`SCROLL_IDLE_MS = 200`、`DEEP_SLEEP_MS = 45000`、`CODE_SCAN_DEBOUNCE_MS = 600`、`CODE_PRE_MAX_HEIGHT = 280`。
- **验证**：`node --check lib/client.js` 通过；in-process `node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` **19/19 通过**（新增 v1.2.0 断言：行级类/96px、`contain: layout`、800ms、200ms、45s、`clearResourceTimings`、`ResizeObserver`、280px、遮罩+展开按钮、零 `setInterval`）；解压 zip 复验同样 19/19。
- **说明**：三项新机制受既有「CSS 离屏」总开关控制（默认开、可一键关回零副作用）；未新增 host 路由、配置字段或后台轮询（深度休眠的延时由 `visibilitychange` 事件驱动，`setTimeout` 仅隐藏时存在且超过 45s 即清除）。

## v1.1.0 (2026-12-14) — 通用前端性能：容器级离屏 + 观察器节流 + 生命周期休眠
- **需求**：用户要求插件内置「通用前端性能优化」机制，不依赖特定电脑，即插即用且零副作用：① `apply(ctx)` 执行时注入全局离屏渲染规则；② 所有 DOM 监听/采样必须 500–1000ms 防抖节流；③ 页面不可见或关闭面板时立刻注销后台采样，恢复可见时再启用；并要求使用官方 API 保证生命周期安全回收。
- **改了什么**（仅 `lib/client.js`；host 与 P0 安全层零改动）：
  - **容器级离屏**：`apply(ctx)` 内通过 `ctx.effect` 注册 watcher，从 `[role="main"]` 出发做有上限的广度遍历（≤1200 节点），选择 `scrollHeight > clientHeight + 240`、`overflow-y: auto|scroll` 且子元素 ≥ 8 的最优滚动容器，只给它加 `content-visibility: auto; contain-intrinsic-size: auto 200px`（不使用全页面通配符，避免样式匹配成本）；插件卸载/关闭开关时移除 class 与 style。
  - **观察器节流**：`MutationObserver` 仅监听 `document.body` 的 `childList/subtree`，回调统一进 **800ms 防抖**（流式输出高频 mutation 时最多每 800ms 扫描一次）；面板内 longtask 采样合并为**每 500ms 一次**状态推送；dispose 时断开 observer 并清空全部定时器。
  - **生命周期休眠**：`visibilitychange` 隐藏时暂停 LoAF 采样器（保留剩余采样时长）并断开离屏 watcher；可见时恢复；设置面板卸载时暂停采样，重新打开时按剩余时长恢复。
  - 新增 `OFFSCREEN_CLASS` / `findChatScrollContainer` / `scheduleOffscreenScan` / `syncOffscreenWatcher` / `pauseGlobalLoaf` / `resumeGlobalLoafIfPaused`；`VERSION` 与 `package.json` → `1.1.0`。
- **验证**：`node --check` 通过；`node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` → **19/19 通过**；测试新增 v1.1.0 断言（容器规则两属性、800ms 防抖常量、暂停/恢复函数、`panelOpen` 挂载恢复、`setInterval` 仍为 0）。
- **说明**：默认开启且受「离屏」开关控制（关闭即完全移除规则与 watcher）；不改变落盘日志、模型上下文或主题行为。

## v1.0.0 (2026-12-14) — 首个 fork 版本（基于上游 v0.9.4）
- **背景**：版本号迭代过快（0.8.x → 0.9.4 在同一天内多次 +1），用户决定 fork 到自己的 GitHub 仓库长期维护，需要独立的命名与稳定的版本语义。
- **改了什么**：
  - 包名/市场名 → `dsh-qingzhou`（设置页显示名：**轻舟**）；API 路由前缀 → `/api/dsh-qingzhou/*`；变更路由头 → `x-dsh-qingzhou: 1`；cordis bundle id/name 同步；
  - 版本号 `0.9.4` → **`1.0.0`**，作为 fork 首个版本；此后遵循 SemVer：PATCH=修复、MINOR=新功能、MAJOR=破坏性变更（配置结构 / 存储路径 / 最低 DSH 版本）；
  - `engines.dsh` 收紧为 `>=0.3.0-alpha.1 <0.4.0-0`（fork 仅验证 DSH 0.3.0-alpha.1，不再声明 0.2.x 支持）；
  - 存储目录**沿用** `$DSH_HOME/storages/dsh-light-guard/`（config.json 与 archive-index.json 原位复用，升级不丢配置与归档索引）；
  - 文档：README 增加 fork 说明与与上游的关系；LICENSE 增加 fork 版权行；市场清单重命名为 `<owner>__dsh-qingzhou.yml`；
  - `files` 补充 `docs/`（README 截图在 npm 包内可用）。
- **测试**：`node --check` 通过；`node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` → **19/19 通过**；打包解压复验 19/19。
- **说明**：功能与上游 `v0.9.4` 完全一致，仅命名、版本、引擎范围与文档变化；已安装上游插件的用户建议先卸载再安装本 fork。

## v0.9.4 (2026-12-14)
- **需求**：用户指出：DSH 0.3 已不再提供流瘦身，而「高级参数」抽屉里唯一保留的「归档早于(天)」与「归档」页签的同名设置重复——直接移除整个「高级参数」区。
- **改了什么**（仅 `lib/client.js` UI）：
  - 删除「高级参数」折叠抽屉（含「旧参数仅作兼容保留，不再生效。」说明与重复的归档天数输入）与已无用的 `showAdv` state；
  - 归档天数保留唯一入口：「归档」页签的「早于(天)」（持久化到 `cfg.archiveMinAgeDays`）；host 侧 `archiveMinAgeDays` 配置字段与 `/api/dsh-light-guard/archive/preview` 的默认值（`index.js:311`）保持不变；
  - `VERSION` / `package.json` → `0.9.4`。
- **测试**：`node --check` 通过；19/19 通过；打包解压复验 19/19。
- **说明**：布局与 v0.9.3 一致，仅少一个折叠区；软刷新即生效。

## v0.9.3 (2026-12-14)
- **需求**：用户要求「文案瘦身：去掉所有不必要的解释和技术术语，确保整体看起来干净、克制」。
- **改了什么**：仅改 `lib/client.js` 的界面文案（功能、布局、交互、host 与 P0 安全层全部不变）：
  - 预设卡说明压缩到 10–16 字（如「只开离屏渲染与手动归档，不动消息流。」）；头部副标题去技术词 →「冷归档 · 内存排查 · 渲染优化」；KPI 标签精简为「DOM 节点 / 会话数 / 已归档 / 运行时长」；
  - 大会话横幅、明细说明、按钮与 toast/错误文案统一去术语（如「正在安全冷归档…」→「正在归档…」、「已安全归档 N 个会话到 sessions-archive/…」→「已归档 N 个，可随时还原」）；页签改为「概览 / 体检 / 归档」；
  - 内存归因建议、软刷新确认、实验性说明、快照/存储/归档各段说明均压到 1–2 句，移除「绝不虚构」「客观观测」「归因」等解释性措辞；「CSS 离屏」→「离屏」；
  - `VERSION` / `package.json` → `0.9.3`。
- **测试**：`node --check` 通过；`node --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` → **19/19 通过**（「大会话明细」「归档所选」两条 UI 文案断言保留）。
- **说明**：界面布局与 v0.8.3 完全一致，仅文案更克制；如需回退 v0.9.2 文案可切回 0.9.2 zip。

## v0.9.2 (2026-12-14)
- **需求**：用户真机体验后明确要求「恢复 0.8.3 的 UI」——v0.9.0/0.9.1 的官方化 + 信息收纳版不符合其使用偏好，需回退到 v0.8.3 的「性能座舱」布局。
- **改了什么**：
  - `lib/client.js` 的**界面层整体回退**到 v0.8.3：SVG 健康仪表盘 + 4 张场景预设卡（2×2）+ 实测减负效果卡 + 3 个分段页签 + 存储条形图 + 前后 Δ 快照 + 大会话内联勾选清单；文案、交互与 0.8.3 一致；
  - **host 侧 P0 安全加固保持不变**（H-1 文件级 mtime 活跃判定、H-2 移动/注册表/索引顺序与回滚、`/archive/reconcile`、M-1 流式限长、M-2 变更路由校验、M-3 realpath、M-4 索引白名单、M-5 快照/配置 schema）；
  - 客户端保留与该加固配套的最小安全层：POST 补 `x-dsh-light-guard: 1` 变更头（否则会命中 host M-2 的 403）、30s `AbortController` 超时（M-8）、GET 加 `cache:"no-store"`（T-1）、移除 `globalThis.__DSH_PERF_GUARD__*` 调试暴露（M-6）；
  - `VERSION` / `package.json` → `0.9.2`；`dsh.client.external` 声明保留（0.9.x 组合机制，0.8.3 UI 不 require，无副作用）。
- **测试**：`node --check` 通过；`node --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` → **19/19 通过**；client 仍为 classic script、仅 `require("react")`、无 globalThis 暴露。
- **说明**：v0.9.1（官方化 + 信息收纳 UI）的完整代码保留在 `dsh-light-guard-0.9.1-dsh0.3.0-adapted.zip` 与历史版本中，可随时切回；`.tmp-ui-client/smoke.cjs` 只针对 v0.9.1 结构，回退后不再适用。

## v0.9.1 (2026-12-14)
- **发现的问题 / 需求**：
  - 用户真机使用 v0.9.0 后反馈设置页信息过载：4 张预设大卡平铺、实测减负效果大卡、重复免责声明占用大量空间，低频参数与实验性开关和高频开关混在一起，页面太长、重点不突出；
  - 用户明确要求：「预设折叠成一行 + 弹窗」「只留高频操作与低频配置两个核心模块」「排障工具降级成底部小按钮」「所有卡片说明不超过两行、删掉重复免责声明」。
- **改了什么**：
  - **概览页信息收纳重构**：顶部一条状态栏（健康分 / 前端版本 / DOM / 会话 / 归档 / uptime + 立即体检 / 软刷新）；接着是「当前预设：X［更换］」+ 官方 Dialog（4 张预设卡，Esc / 点遮罩关闭、焦点回填触发钮）、高频操作卡（仅「离屏跳过渲染」「挂机减负模式」两个 Toggle，说明压缩为一行 caption + info 图标）、`details` 折叠的「高级与实验性设置（仅供排障与调优）」（默认归档早于天数、代码块限高与隔离、实验性开关；底部居中「30 秒卡顿脚本归因采样」「本插件后端模块热重载」ghost 文字按钮，热重载免责声明放进 hover `title`）；大会话预警与明细收进圆角外框 `details`；删除 4 张预设大卡、实测减负效果大卡与重复免责声明。
  - **体检页 / 冷归档库页同步精简**：每块 1–2 行 caption + `details` 折叠；归档页保留筛选、预览、自动归档与检索还原全部能力。
  - **逻辑零改动**：所有 handler、11 条 API、P0 安全加固、官方 `--dsw-alias-*` token 样式与 `LG*` 原生兜底全部保留，无硬编码浅色值；`VERSION` / `package.json` → `0.9.1`；顺手修正体检建议里过时的导航措辞（「概览与预设 → 实验性功能」→「概览 → 高级与实验性设置」）。
- **测试**：`node --check` 通过；`node --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` → **19/19 通过**；客户端 smoke（`.tmp-ui-client/smoke.cjs`）→ **SMOKE OK**（34 项断言 + 4 次 render PASS；handler 调用数 overview=12 / doctor=15 / archive=16 / overview+dialog=23）；`build.cjs` 复现校验 `identical to current lib/client.js: true`（最终 106,951 bytes / 2,148 行）。
- **已知限制**：本机无真实 primitives 可验证（逻辑 mock + fallback，功能不受影响）；dev 环境 React 列表 key 警告（无功能影响）；`details name=` 排他折叠依赖较新 Chromium（Electron 满足）。

## v0.9.0 (2026-12-14)
- **发现的问题 / 需求**：
  - 用户反馈设置页与官方 DSH 设置页风格差异大，希望「直接用官方那种页面」；
  - `01-security-audit-and-fix-plan.md` 中 P0 项仍待落实：归档活跃判定依据「目录 mtime」（Windows 目录 mtime 不随文件追加更新，可误归档活跃会话）、归档先 detach 注册表再 move（move 失败会留「侧边栏幽灵会话」）、请求体先全量读取后判长（内存 DoS）、非 GET 路由缺 CSRF/Origin/Content-Type 校验（恶意网页可调用本机路由）、路径校验无 realpath（symlink/junction 可逃逸 DSH_HOME）、`archive-index.json` 条目无白名单校验（可被投毒导致渲染崩溃或越权）、客户端 `globalThis.__DSH_PERF_GUARD__*` 调试面暴露、fetch 无超时、快照与接口响应未归一化（异常数据可打崩面板）。
- **改了什么**：
  - **设置页 UI 官方化（v0.9.0 主线）**：`lib/client.js` 重写为官方设置页结构（title 18px/500 → section 28px 间距 → group 10px 间距 → 0.5px 描边 card → 16px 分隔 row），全部颜色/圆角改用 `--dsw-alias-*` / `--dsw-radius-*` token，暗色/亮色自适应；控件改用官方 primitives（`@deepseek-ai/dsh-client-ui-primitives/client` 的 Button / Switch / Input / SegmentedControl / Tag / Pill / StateDot），并在 `package.json` 声明 `dsh.client.external`；primitives 不可用时自动回退旧控件（不白屏）。三个视图（概览与预设 / 体检与快照 / 冷归档库）功能、中文文案与危险操作确认全部保留。
  - **H-1 活跃判定修复**：归档前新增 `latestFileMtimeMs(dir, 5000)` 文件级最新 mtime 检查，目录 mtime 仅作 preview 预筛，执行端以真实文件写入时间为准，避免误归档正在写入的会话。
  - **H-2 状态一致性修复**：`archive/run` 改为「校验 → 移动 → 解除侧边栏 → 写索引」，任一步失败自动回滚（含把目录移回活区）；`restore` 改为「移动 → 恢复侧边栏 → 删索引」，恢复失败把目录移回归档区；索引写失败不再被吞掉；新增 `POST /archive/reconcile`：仅凭 `sessions-archive/` 磁盘内容重建索引，修复历史版本可能遗留的幽灵会话/索引不一致。
  - **M-1 请求体限长**：`readJsonBody` 改为 Content-Length 快速 413 + 流式累计超限取消，路由级上限（config 64KB、open-folder/reload 8KB、archive 系列 256KB）。
  - **M-2 变更类路由校验**：新增 `assertMutationRequest`（`content-type` 非 `application/json` → 415；缺 `x-dsh-light-guard: 1` → 403；Origin 非本机回环 → 403），GET 路由不受影响。
  - **M-3 真实路径校验**：新增 `assertRealInside`（`realpath` + 逐级 `lstat` 拒绝 symlink/junction），归档、还原、打开文件夹均以此为准。
  - **M-4 索引白名单**：`readArchiveIndex` 对条目做 `normalizeEntry` 白名单清洗（workspace/sessionId 合法字符、数值有限、时间字符串等），`listArchive` 对字段做类型守卫，损坏/恶意索引不再抛 500。
  - **M-5 快照/配置校验**：`config-store.sanitizeConfig` 增加 snapshots 条目 schema；客户端对 scan/preview/archive/snapshots 响应统一归一化，并在设置面板外层加 ErrorBoundary（异常时显示「清除插件缓存并刷新」按钮，不白屏）。
  - **M-6 / M-8 / T-1 / T-2**：移除 `globalThis.__DSH_PERF_GUARD__*` 调试暴露（保留 factory 闭包内局部变量）；`apiGet`/`apiPost` 增加 30s AbortController 超时；GET 请求加 `cache: "no-store"`；`apiUrl` 优先取 `window.location.origin`。
- **测试**：`node --check` 全部源文件通过；`node --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` 全部通过（新增安全回归用例覆盖 H-1/H-2/M-1/M-2/M-3/M-4/M-5/reconcile/回滚）。已归档会话与旧配置文件保持向后兼容（sanitizeConfig 自动迁移）。
- **已知限制**：M-7（`/snapshot` 内存预算）属 P1，未纳入本版；官方 primitives 的视觉效果需真机刷新/重启后确认（失败会自动回退旧控件，不影响功能）。

## v0.8.3 (2026-12-14)
- **发现的需求**：v0.8.1 的「单会话过大预警」只在概览页给出一条黄色提示，用户只知道「有 4 个大会话、共 56 MB」，却看不到具体是哪几个、也无法只归档其中一部分，只能跳到「归档」页签按天数/体积整批筛选。
- **改了什么**：
  - 概览页预警条下方新增 **大会话明细清单**：逐条列出超过 `sessionWarnMB` 阈值的会话（可读标题、所属工作区、闲置天数、体积、10 分钟内活跃标记），支持单条勾选 / 全选 / 清空；
  - 新增「归档所选 N 个 (X MB)」按钮：只冷静归档勾选的会话（`archive/run` 逐条服务端校验路径与 10 分钟活跃保护），归档后自动刷新体检数据与冷归档库；
  - 失败条目按原因汇总提示（`10 分钟内活跃` / `已在归档库` / `文件不存在` / `路径越界` / `豁免中` / `移动失败`），不会静默吞掉；
  - 「批量筛选归档 →」仍保留，用于按天数/体积整批归档。
- **测试**：`node --check` 全过；`node test/perf-guard.test.mjs`（`--test-isolation=none`）9/9 通过；新增清单接线断言，版本号 0.8.3。

## v0.8.2 (2026-12-14)
- **发现的问题**：DSH `0.3.0-alpha.1` 深色主题下，`--dsw-alias-brand-primary` 实际解析为近白色（`#f9fafb`）；插件却把它当作「主按钮 / 选中页签 / 当前生效标签」的填充色，文字又硬编码 `#ffffff`，于是暗色模式出现多处「白底白字」的空白块（立即体检、软刷新确认按钮、页签栏、预设卡「当前生效 ✓」等），内容无法阅读。
- **改了什么**：
  - 主按钮改用宿主语义色对 `--dsw-alias-button-primary-fill` + `--dsw-alias-label-primary-foreground`（亮色深底白字、暗色白底深字），两种主题对比度都正确；
  - 页签改为宿主原生分段控件观感（容器 `--dsw-alias-bg-module-platform`，选中项 `--dsw-alias-bg-layer-3` + `--dsw-alias-border-l3` + `--dsw-alias-label-primary`，未选中 `--dsw-alias-label-secondary`），不再是实心品牌色块；
  - 预设卡选中描边与「当前生效 ✓」标签改用 `--dsw-alias-state-business-primary`（主题蓝），暗色下不再出现白边/白底白字。
- **测试**：`node --check` 全过；`node test/perf-guard.test.mjs`（`--test-isolation=none`）9/9 通过；版本号 0.8.2，测试断言同步。

## v0.8.1 (2026-12-14)
- **新增（默认关闭，需手动开启）**：
  - **自动归档**：可选后台任务，每 30 分钟检查一次，仅归档「闲置超过 N 天」且不在 10 分钟活跃保护内的会话（只移不删、可一键还原），每轮最多 N 个；默认关闭，开关在设置页「归档」页签。
  - **单会话过大预警**：体检接口按配置 `sessionWarnMB` 阈值返回 `largeSessions`，设置页概览顶部给出黄色提示条并可一键跳到冷归档页；同时写入体检 warnings。
  - **切后台暂停采样**：页面 `visibilitychange` 隐藏时立即停止模块级 LoAF 采样器，避免后台窗口继续采样；重新显示不会自动开始（避免后台自启动）。
- **修复/加固**：
  - `config-store` 对未知字段继续安全忽略（`sanitizeConfig` 重建固定形状，旧配置合并写入时自动丢弃未知键），因此清理 `streamGuardEnabled`/`expStreamCoalesceMs` 不会引发兼容错误；两者暂保留在默认形状中并标注 deprecated。
  - 自动归档定时器只在配置开启时创建，关闭配置或插件卸载/路由释放时 `clearInterval`；配置关闭后正在进行的 tick 也不会再执行下一轮。
- **测试**：新增自动归档配置断言、scan 大会话字段断言、客户端可见性暂停与开关接线断言；`node test/perf-guard.test.mjs` 9/9 通过。

## v0.8.0 (2026-12-14)
- **发现的问题**：DSH 升级到 `0.3.0-alpha.1` 后，本插件被插件加载器的 `engines.dsh` 门槛判定为不兼容（原声明 `>=0.2.0-rc.1 <0.3.0-0`），整包不再加载；同时 `0.3.0` 收紧了客户端插件表面——插件工厂内不得再 `require()` Harness 内部客户端包（旧版补丁 `SessionEventStream` 的流瘦身因此失效），Host 侧也移除了 `baseDir` 服务、`connection.fetch.register` 返回异步 disposer、`archiveSession` 新增 `{ stopActivity }` 选项。
- **改了什么**：
  - `engines.dsh` 放宽为 `>=0.2.0-rc.1 <0.4.0-0`，并移除 `dsh.client.inject`（该字段只用于激活排序，0.3 起不必指向内部包）；`peerDependencies` 的 Cordis 对齐到 `~4.2.0-alpha.4`；
  - 彻底下线跨版本不稳定的「会话流瘦身」：删除对 `SessionEventStream.follow/readPage` 的运行时补丁与全部相关 UI/统计，配置字段保留以兼容旧配置文件；设置页只保留零内部依赖的纯 CSS 项；
  - 客户端副作用全部移入 `apply(ctx)` 并用 `ctx.effect`/返回 disposer 清理（样式节点、设置页 slot），插件工厂保持无副作用，符合 0.3 加载器要求；
  - 主题变量迁移到 0.3 标准 token：`--dsh-border/surface/accent` → `--dsw-alias-border-l1/l2`、`--dsw-alias-bg-layer-1/l2`、`--dsw-alias-brand-primary`（均保留旧 token 兜底，深色/浅色主题自适应）；
  - Host 侧兼容：`apply()` 在 `baseDir` 服务缺失时回退 `DSH_HOME`，`connection.fetch.register` 的异步 disposer 纳入清理并吞掉 rejection，还原归档时传入 `archiveSession(id, { stopActivity: true })` 规避活跃会话检查；
  - 修正宿主代码注释与文档中遗留的 `dsh-perf-guard` 路由名，并同步更新 README/市场清单的 0.3.0 兼容说明。
- **已知限制（待真机确认）**：`settings.section` 槽位、`/api` fetch 路由（含 `/api` 前缀）、`sessions/<workspace>/<sessionId>/session.v4.jsonl.zstd` 与 `storages/session_projcache/sessions/<id>.json` 布局已按 `0.3.0-alpha.1` 的驱动/契约静态核对通过；但本环境无法写入 profile 实装，真机加载与 CSS 离屏选择器（以 0.2.x DOM 类名为基准）仍需装到 profile 后确认——若 0.3 的 UI 类名有变化，CSS 优化会自动失效，不影响冷归档、体检面板与设置页。

## v0.7.9 (2026-12-09)
- **发现的问题**（感谢 `@iridiumgit` 在 [Issue #2](https://github.com/unifilitence/dsh-light-guard/issues/2) 的精准排查）：`v0.7.8` 在 `lib/index.js` 的 `apply()` 中直接访问了未声明在 `inject` 列表里的 `scope.baseDir`；DSH 的 Cordis 上下文是严格 Proxy，访问未 inject 属性会直接抛出 `cannot get property "baseDir" without inject`，且被外层裸 `catch {}` 静默吞掉，导致全部 10 个宿主路由未注册（所有接口返回 404）。
- **改了什么**：
  - 改为通过 `ctx.get("baseDir", false)` + 独立 `try/catch` 安全读取可选服务，绝不直接访问 Cordis Proxy 上未 inject 的属性；
  - 移除 `apply()` 的裸 `catch {}`，路由注册失败及 `connection.fetch.register` 缺失时均通过 `logger.warn` / `console.warn` 输出明确告警；
  - 修正客户端 404 提示文案，不再在接口未注册时误导用户反复重启；
  - 新增模拟严格 Cordis Proxy（访问未 inject 属性必抛错）的单元测试，防止同类回归。

## v0.7.8 (2026-12-07)
- **发现的问题**（感谢 `@JNNarrator` 在 [Issue #1](https://github.com/unifilitence/dsh-light-guard/issues/1) 的详实反馈）：在 macOS 桌面端从 Dock / Finder 启动 DSH 时，宿主进程 `process.env` 中不导出 `DSH_HOME`，导致 `resolveDshHome()` 返回空串，所有宿主接口返回 `HTTP 503 home-unavailable`，体检与配置保存不可用。
- **改了什么**：
  - 升级 `lib/config-store.js` 的 `resolveDshHome()` 为三层跨平台兜底：`env.DSH_HOME` → 宿主 `ctx.baseDir` 反推（兼容 `<DSH_HOME>/profiles/<name>` 自定义路径）→ 默认 `~/.dsh`（带 `path.isAbsolute` 与目录存在性校验，避免误判）；
  - 强化路由守卫 `path.isAbsolute(home)` 断言，并为 `lib/scanner.js`、`lib/archiver.js` 的导出入口补齐空/非法 `home` 防御，防止直接调用时误扫当前工作目录；
  - 新增跨平台 `resolveDshHome` 与空路径防御单元测试。

## v0.7.7 (2026-11-28)
- **发现的问题**：在 `v0.7.6` 实测中发现，即便只对 `notification` 打字机流帧插 `setTimeout(150ms)`，也会因模型每秒产生 30–60 帧而在流层形成「慢动作限速」效应（例如 150 帧原本 3 秒播完会被拉长至 22.5 秒），导致切回窗口时已完成任务仍停留在输出中。根因在于 DSH 的 `assistant-stream` 有严格连续 `revision` 校验，流层既不能丢帧合并、也不能插定时器等待；真正的合并重绘只能由宿主在 React 状态层原生实现。
- **改了什么**：
  - 彻底移除 `proto.follow` 中的 `setTimeout` 流节流逻辑，所有实时流帧回归 **0ms 无阻塞透传**；
  - 从设置页实验区下线「流式输出帧节流」开关（保留 `config-store.js` 字段兼容，旧配置文件无需手动清理），并同步更新 `README.md`。

## v0.7.6 (2026-11-28)
- **发现的问题**：开启实验性功能「流式输出帧节流（`expStreamCoalesceMs`）」后，在 Windows 桌面端切换去其他窗口（未最小化，`document.hidden` 仍为 `false`）再切回 DSH 时，已完成的会话偶尔会停留在“仍在工作中”的显示状态，直到切换会话再切回才恢复。核查 DSH 源码 `SessionEventStream.follow` 后定位到根因：此前节流错误地加在了 `frame.type === "entry"`（包含工具完成/回合结束等关键状态帧）上，且未检测窗口失焦（`document.hasFocus()`）。
- **改了什么**：
  - 参照业界「控制帧直通（Control-Frame Bypass）+ 聚焦感知（Focus-Aware）」模式重构流节流：`frame.type === "entry"` 与 `opened` 永远 **0ms 零延迟直通**，绝不阻塞状态机完成态；
  - 仅在窗口处于前台聚焦（`!document.hidden && document.hasFocus()`）时，对真正高频的 `frame.type === "notification"`（`assistant-stream` 打字机流帧）生效，既真正命中公式/长代码流式重排痛点，又彻底消除切回窗口卡在工作中的显示异常。

## v0.7.5 (2026-11-28)
- **发现的问题**：开启实验性功能「流式输出帧节流（`expStreamCoalesceMs`）」后，当用户把 DSH 切到后台窗口时，Chromium 会把后台页面的 `setTimeout` 节流拉长到 ≥ 1 秒/次，导致流事件在前端队列里严重积压；切回 DSH 后，早已在后端完成的会话仍会慢半拍逐条补放动画。
- **改了什么**：
  - 在流节流分支增加 `document.hidden` 检测：窗口处于后台隐藏状态时自动跳过 `setTimeout` 节流，直接同步更新数据状态（后台本就不触发屏幕重绘，零额外渲染开销，同时彻底消除切回前台后的动画补放延迟）。

## v0.7.4 (2026-11-27)
- **发现的问题**：高频实用功能「软刷新前端界面」此前藏在第二个 Tab「体检与快照」里，打开插件第一屏不容易发现；若直接挤在标题行右侧又容易把标题和徽章挤换行。
- **改了什么**：
  - 在顶部驾驶舱 4 个 KPI 指标卡正下方新增独立**「快捷操作栏」**，将「立即体检」与「↻ 软刷新前端界面」等高舒展并排呈现，既突出醒目又不挤占标题和指标卡宽度；
  - 软刷新确认卡片与减负回执同步支持在顶部操作栏直接展开与展示，并在真机 DSH 桌面端完成无报错端到端验证。

## v0.7.3 (2026-11-27)
- **发现的问题**：
  1. 设置页中部分深色强调字（`#b45309` / `#059669`）在 DSH 深色模式下对比度偏低；
  2. 顶部操作反馈提示条缺少关闭按钮与语义区分，且「重度长会话」「海量历史档」两张预设卡片的简介文字还停留在旧版本口径。
- **改了什么**：
  - 参照 Apple / Linear 设置面板风格统一微调视觉 token：12px 圆角卡片、柔和投影、等宽数字（`tabular-nums`）与平滑过渡；
  - 统一升级为浅色/深色双主题均清晰可读的语义色阶（`#3b82f6` / `#10b981` / `#f59e0b` / `#ef4444`）；
  - 顶部状态提示条升级为带左侧语义色条（成功绿 / 异常红 / 信息蓝）与「×」一键关闭的轻提示；
  - 同步更新「重度长会话」「海量历史档」预设卡片说明与顶部副标题，确保文案与实际参数 100% 一致。

## v0.7.2 (2026-11-27)
- **发现的问题**：在 DSH 桌面端的 combo bundle 启动机制中，同一批次内任一插件如果在顶层注册或激活阶段同步抛错（例如重复执行触发 `duplicate factory registration`），会阻断同批排在后面的其他插件注册并引发 `web-boot` 致命弹窗。
- **改了什么**：
  - 为 `lib/client.js` 顶层 `window.__ModuleLoader__.load(...)` 增加双层守卫：`duplicate factory registration` 静默幂等跳过，其他非重复错误通过 `queueMicrotask` 异步重抛（既保留真实报错可观测性，又绝不阻断同批后续插件注册）；
  - 为 `apply(ctx)` 出口补齐 `try/catch` 兜底；
  - 软刷新前端前增加优雅收尾（先停 LoAF 采样器、清理本插件样式节点，再延迟 60ms 触发 `location.reload()`，让其他插件的 `beforeunload`/`pagehide` 钩子体面退场）；
  - 新增 `client.js` 契约单测（`new Function` 经典脚本解析门 + 假 loader 重复注册不抛错验证）。

## v0.7.1 (2026-11-27)
- **发现的问题**：在 DSH 桌面端（`dsh-app:`）装有多个第三方插件时，直接点击「软刷新前端界面」可能触发某些不兼容前端重载的第三方插件（例如 `dsh-notify-say`）在 `web-boot` 阶段报 `import failed` 弹窗，容易让不了解情况的用户误以为数据损坏而紧张。
- **改了什么**：
  - 为「软刷新前端界面」增加**事前 3 条清晰确认提示**（明确说明：先保存未发草稿、个别第三方插件可能弹窗、万一弹窗数据绝不丢失且点「重启」即可秒恢复）；
  - 新增**自动熔断自学习机制**：刷新后 20 秒内顺利回到页面则自动标记「本机已验证可用 ✓」并展示**软刷新前后真实堆内存 / DOM 减负回执**；若上次未正常完成则自动降级标黄提醒「不建议在当前插件组合下使用」，避免反复踩坑。

## v0.7.0 (2026-11-27)
- **发现的问题**：用户反馈“单个会话工作时间长了会变卡，必须重启 DSH 才能恢复”，但此前无法一眼判断内存压力来自前端 Chromium 渲染进程还是后端 Node 宿主进程，导致很多只需要刷新前端视图的情况也被迫重启整个 DSH、打断后台任务。
- **改了什么**：
  - 在 `GET /api/dsh-light-guard/scan` 中新增按需一次性读取 `process.memoryUsage()`（RSS / Heap / External / 运行时长），依然保持零后台轮询；
  - 在「体检与快照」页顶部新增 **「前后端内存归因与操作建议」** 卡片：并排展示前端 JS 堆 + DOM 与后端 Node RSS，自动分诊给出客观建议（压力偏向前台 vs 偏向后端 vs 正常），并提供一键 **「软刷新前端界面（不中断后台）」** 按钮；
  - 同步将前后端内存读数写入「复制客观摘要（给 AI）」。

## v0.6.1 (2026-11-27)
- **发现的问题**：
  1. DSH 插件市场中已存在早先收录的同名 GitHub 仓库（`TaoLe-si/dsh-perf-guard`），直接沿用 `dsh-perf-guard` 会导致用户在市场搜索时混淆装错；
  2. 预设参数中 `heavy`（重度长会话）默认归档天数为 `14` 天，而 `archive`（海量历史档）反而是 `30` 天，与直觉相反。
- **改了什么**：
  - 正式更名为全网无撞名的 **`dsh-light-guard`（设置页中文名：轻量护航）**，同步迁移 API 路由 `/api/dsh-light-guard/*`、配置目录 `storages/dsh-light-guard/` 与市场清单；
  - 对调 `heavy`（改为保守 `30` 天）与 `archive`（收紧为 `14` 天）的默认归档天数，让 4 套预设职责更清晰。

## v0.6.0 (2026-11-27)
- **发现的问题**：仅移动磁盘上的 `sessions/` 与 `session_projcache/` 后，DSH 官方的 `storages/workspace.json` 里仍保留着已归档会话的 `sessionIds` 和 `archivedSessionIds`，导致侧边栏里依然能看到“幽灵会话”，点进去提示找不到历史会话。
- **改了什么**：
  - 接入 DSH 宿主原生 Cordis 服务 `ctx.workspaceRegistry`；
  - 冷归档时自动调用官方 `workspace.detachSession()` / `workspaceRegistry.unarchiveSession()` 同步摘除内存与磁盘引用，并记录原工作区 ID；
  - 一键还原时自动调用 `workspace.attachSession()` 挂回原工作区；
  - 升级「归位侧栏幽灵缓存」按钮，支持一键通过官方 API 清理历史残留幽灵引用（本机实测 42 条侧栏幽灵 + 1,248 条官方归档幽灵全部规范摘除）。

## v0.5.1 (2026-11-27)
- **发现的问题**：3 轮真机控制变量 LoAF 采样暴露出严重回归——开启「挂机减负 + GPU 极简」后，30 秒长帧总阻塞反而从 `1,044 ms` 飙升 4 倍到 `4,371 ms`。根因是这两项里写了 `*, *::before, *::after { ... !important }` 全局通配符规则，强迫 Blink 引擎对全页每个节点做高优先级样式重算。
- **改了什么**：
  - 彻底删除全部 `*, *::before, *::after` 全局通配符 CSS 规则；
  - 挂机模式改为仅针对精准小范围选择器 + `animation: none`，且「重度长会话」预设默认不再自动勾选；
  - 实验性选项改为零通配符的「代码块限高与隔离」（仅作用于 `<pre>`）。
  - **验收实测**：30 秒长帧阻塞从最初的 `7,056 ms` 压降至 **`747 ms`（-89.4%）**，开启扩展开关也不再出现 4 倍暴涨。

## v0.5.0 (2026-11-27)
- **发现的问题**：
  1. 冷归档未同步移走 `storages/session_projcache/sessions/<id>.json`，导致侧栏元数据缓存残留；
  2. 切换 4 套预设或跨版本保存配置时，用户勾选的实验性功能会被预设里的默认 `false` 覆盖重置。
- **改了什么**：
  - 升级为 `sessions/` + `session_projcache/` 成对可逆归档与还原，新增 `POST /api/dsh-perf-guard/archive/sync-cache`；
  - 从 `PRESETS` 中剥离实验性字段，Host `writeConfig` 与前端缓存改为安全合并，确保版本升级与切预设永不丢失用户已有设置。

## v0.4.3 (2026-11-27)
- **发现的问题**：30 秒 LoAF 采样器最初绑定在设置页 React 组件生命周期内，用户点击开始采样后关闭设置页去会话界面操作，组件卸载导致采样器立刻被销毁、回来后看不到结果。
- **改了什么**：将 LoAF 采样器与结果缓存提升至模块全局作用域；关闭设置页后继续在后台采样 30 秒，到点自动释放并保留结果，重新打开设置页即可查看。

## v0.4.2 (2026-11-27)
- **发现的问题**：快照时间与归档日期直接截取 ISO UTC 字符串，在非 UTC 时区（如北京时间）显示慢 8 小时。
- **改了什么**：改为按用户系统本地时区格式化显示（`formatLocalTime` / `formatLocalDate`）。

## v0.4.1 (2026-11-27)
- **发现的问题**：开发或升级后，浏览器刷新会拉到最新 `lib/client.js`，但 Node 后端进程仍跑着旧版模块，用户难以判断前后端是否一致。
- **改了什么**：新增前后端/磁盘三方版本号比对提示，并在「实验性功能」中提供 `POST /api/dsh-perf-guard/reload` 手动热重载本插件业务模块（不碰 Cordis 路由表、零文件监听）。

## v0.4.0 (2026-11-27)
- **发现的问题**：进阶用户希望在极端长会话或高并发刷屏时有更细粒度的可选手段，且希望排查阻塞主线程的来源。
- **改了什么**：新增默认折叠且默认关闭的「实验性功能」区（代码块限高、激进渲染裁剪 ≤40 条 / 4KB、流式帧节流 80–250ms、30 秒按需 LoAF 采样器与 DevTools 调试辅助）。

## v0.3.3 (2026-11-27)
- **发现的问题**：用户采取归档与减负措施后，缺少直观的实测收益反馈。
- **改了什么**：在概览页顶部新增「已采取措施的实测减负效果」反馈卡（仅展示真实统计：冷归档移出数量/占比、本次流瘦身实际拦截次数与 KB 数、首尾快照对比 Δ）。

## v0.3.2 (2026-11-27)
- **发现的问题**：
  1. 未点击「立即体检」前，健康仪表盘仅凭当前 DOM 节点就显示绿色 `100 · 状态流畅`，会误导磁盘已严重堆积的用户；
  2. 很多用户会用 AI 辅助管理插件，若对第三方插件存储用过于严厉的措辞可能诱导误删数据。
- **改了什么**：
  - 未体检前仪表盘改为灰色待检态（`-- · 点击体检`）；
  - 体检建议严格区分「本插件功能（可一键直达）」与「只读观测（明示请勿直接删除外部插件数据）」；
  - 新增「复制客观摘要（给 AI）」按钮。

## v0.3.1 (2026-11-26)
- **发现的问题**：归档预览与归档列表仅显示 `session-xxxx` ID，用户难以记住对应哪条对话。
- **改了什么**：新增两级只读标题查询（`session_projcache` 与 `session_projcache_archive_manager`），在归档前预览与归档后列表中优先显示可读标题，并支持按标题离线搜索。

## v0.3.0 (2026-11-26)
- **发现的问题**：初版设置页是单列长表单，信息密度高、不够直观。
- **改了什么**：重构为「轻量驾驶舱（Performance Cockpit）」UI——SVG 半圆健康仪表盘 + 4 列 KPI + 3 分段 Tab + 2×2 场景选择卡 + 可视化存储占比条 + 404 后端未重启友好提示。

## v0.2.0 (2026-11-26)
- **发现的问题**：需要补齐大存储目录只读定位、插件增删前后性能对比以及公开发布前的隐私脱敏。
- **改了什么**：新增 `open-folder`（严格限制在 `$DSH_HOME` 内）、`snapshot` 前后对比快照、图标与市场收录 YAML，发布至 GitHub 与 npm。

## v0.1.0 (2026-11-26)
- **发现的问题**：重度使用 DSH 时，上千条历史会话撑爆侧边栏、单条超长会话首帧拉取 500 条消息导致主线程卡顿，且缺少零后台轮询的存储体检工具。
- **改了什么**：完成 MVP 双半边架构（4 套预设、只读体检、可逆冷归档、流瘦身且自动避让 `dsh-lag-guard`、纯 CSS 离屏优化），隔离 DSH `0.2.2` 实测 DOM `-54.1%`、JS 堆 `-36.7%`、Long Task `-49.3%`、0 报错。
