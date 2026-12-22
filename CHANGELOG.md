# 更新日志 / Changelog

> 轻舟（dsh-qingzhou）是面向 **DeepSeek Harness** 独立维护的性能护航插件（已验证的 DSH 版本范围由 `engines.dsh` 声明，见 README 顶部），早期代码基线来自 [dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)（MIT）。
> 本文件只保留正式发布记录；v1.0.0 之前的迭代历史见 dsh-light-guard 仓库。

---

## v1.6.2 (2026-12-22) — 设置页视觉去塑料化：中性灰阶、8px 栅格、单色线性图标与长名称适配

- **视觉系统重构（`lib/client.js` 设置页与聊天页浮层，行为不变）**：
  - **中性色令牌与单主色**：新增 `UI_SURFACE_L1/L2/L3`、`UI_BORDER_SUBTLE`（`1px solid rgba(128,128,128,0.08)`）、单产品主色 `UI_ACCENT`（跟随 DSH 品牌令牌）、降饱和状态色 `UI_TONE_OK=#4d9a7f` / `UI_TONE_WARN=#b8894a` / `UI_TONE_ERR=#b85c5c`；移除 `#f59e0b`、`#ef4444`、`#10b981`、蓝紫渐变与发光/彩色描边，并把 `#1b1f27` 偏蓝底色回退改为中性 `#1c1c1e`。
  - **8px 栅格与收紧圆角**：卡片间距、外边距与内边距统一为 8/16/24px，4px 只保留在图标与紧邻文字之间；外框 16px、内层卡片 12px、按钮/输入框 8px、小标签与状态徽章 6px；四个 28px 高按钮统一为 32px，`Pill` 改为 20px 行高 + 0 8px 内边距，分段页签去掉 4px 挤边。
  - **组件重做**：`HealthGauge` 改为 4px 双轨 + 9 个刻度 + 末端圆点；KPI 卡片、通知条、列表行、按钮、三段页签、内存/节点/环境/存储/归档卡片全部使用中性表面与细边线；健康分与主按钮只保留一个主色强调，状态点固定 6px。
  - **单色线性图标**：新增 `UiIcon(name, size)`（8 个 1.5px 描边图标：`refresh`、`check`、`close`、`alert`、`chevronUp`、`chevronDown`、`archive`、`clock`）与 `StatusDot`，删除页面中全部装饰性 Emoji 及 `✓`、`✕`、`×`、`↻`、`▴`、`▾`、`⚠`、`⏱` 等符号；`PRESET_CARDS` 清空遗留图标字段。
  - **图表与浮层**：存储柱状条改为单色斜纹叠层（保留唯一一条 `repeating-linear-gradient`），不再使用彩色渐变；`HeaderTrimPill`（含高 DOM 减负浮层与两步确认）、`SidebarSessionSizeBadge`/`SidebarSessionHoverInfo`、`FenceFoldLayer`/`DiffFenceFoldLayer` 与 `renderSoftReloadConfirmBox` 全部去掉 999px 胶囊圆角与彩色描边，统一 6/8px 圆角、中性表面与可读的 monospace/等宽数字。
- **文案与数字排版**：删除感叹号与营销化/套话措辞（“一键还原”→“可还原”、“一键收紧”→“收紧”、“正在安全移动”→“正在移动”等）；失败统计分隔符由 `×` 改为 `·`；全部指标、时长、计数、表格数字列与图表标注开启 `font-variant-numeric: tabular-nums`。
- **超长文件夹名与文件名适配**：新增 `textEllipsis`（单行省略）与 `textWrap`（任意位置换行）样式令牌；工作区路径、归档会话标题、附件路径/预览、大会话、插件目录、推荐项、SQLite 信号、豁免工作区、已归档会话与详情警告等长文本全部省略或换行，并保留 `title` 悬停完整值；右侧操作按钮统一 `flexShrink:0`，长名称不再把行高或按钮挤出容器。
- **文档与预览图**：`docs/preview.svg` 重绘为 640×300 中性灰阶 + 单主色版本（无文字、脚本、渐变、外链图片），与 v1.6.2 界面一致；README 更新版本号、升级说明、设置页说明、开发命令与测试覆盖；新增 `release/release-notes-v1.6.2.md`。
- **测试**：新增 `test/v162-visual.test.mjs` 4 项：视觉令牌/中性调色板/禁用 Emoji 与符号/无 999px/无感叹号/仅单色斜纹、8px 栅格与圆角/长名称令牌与 `title` 悬停、`preview.svg` 中性校验、三页渲染冒烟（含图标描边与无胶囊圆角）；`npm test` 由 60 项增至 **64/64 通过**，`node --check` 14 个 JS/MJS 文件全部通过。
- **无行为变更**：仅 `lib/client.js` 的 UI 渲染、`VERSION` 与文案/样式、测试、README 与 `docs/preview.svg` 变化；host 路由、归档与还原、配置默认值、插槽注册、收紧/自动收紧逻辑与 v1.6.1 完全一致。已安装用户重装后软刷新即可，无需重启 DSH。

## v1.6.1 (2026-12-22) — 修复 v1.6.0 设置页空白崩溃

- **修复 `ReferenceError: cssBadge is not defined`**：v1.6.0 精简 Hero 时删除了 `cssBadge` 定义，但 Hero 的状态徽章仍引用 `cssBadge.bg / cssBadge.color / cssBadge.text`；打开「设置 → 轻舟」时 `settings.section` 插槽渲染抛错，DSH 记录 `slot.crashed` 并放弃渲染，设置页右侧整块空白。v1.6.1 恢复 `cssBadge`（按 `intrusiveCssEnabled` 显示「渲染减负已启用 / 已关闭」），`SettingsPanel` 正常渲染。
- **新增设置页渲染冒烟测试**：`test/v160-behavior.test.mjs` 增加 `SettingsPanel renders without throwing in all three tabs`，覆盖概览、体检、归档三页的完整渲染路径（含 `SettingsPanel` 暴露到 `__test`），防止同类「打开即白屏」回归；测试总数 59 → 60。
- **无其它行为变更**：`lib/client.js` 相对 v1.6.0 仅恢复 `cssBadge`、`VERSION` 字符串与测试导出；host 路由、归档、配置默认值与设置项行为不变。
- **发布前修复（v1.6.0 遗留）**：v1.6.0 已在 npm 发布并打 tag，因设置页崩溃撤回/弃用；请勿使用 v1.6.0，直接安装 v1.6.1。仅 `lib/client.js` 变化，装好后软刷新即可，无需重启 DSH。

## v1.6.0 (2026-12-22) — 设置页精简 + 高 DOM 减负浮层 + 侧栏体积标 + 工作区豁免 + 附件/缓存可逆归档 + 官方详情页

> ⚠️ 已撤回：v1.6.0 打开「设置 → 轻舟」会因 `ReferenceError: cssBadge is not defined` 导致右侧内容空白；请使用 v1.6.1。以下为 v1.6.0 的原始变更记录。

- **设置页 UX 精简（16 个碎片开关 → 5 个单一开关 + 1 个实验抽屉）**：
  - 顶部改为紧凑 Hero：只保留健康分、版本、3 个 KPI（DOM / 活跃会话 / 已归档）与唯一「↻ 软刷新前端界面」入口；移除 4 张预设卡片、实测回执条、重复的快捷开关与概览页重复的收紧卡片。
  - 概览页只留 5 个单一职责开关：**长对话渲染减负（总开关）**、**超长代码与 Diff 折叠**（含阈值与全部折叠/展开）、**聊天顶栏快捷「收紧」按钮**（含高 DOM 浮层警戒阈值）、**侧边栏大会话体积标**、**自动收紧旧轮次（默认关）**；其余 M3 行级离屏、验收模式、版本与技术详情收进默认折叠的「实验与排障」。
  - 大会话明细与工作区豁免移入「归档」页；体检页只保留一个软刷新入口（Hero），节点诊断与 5 秒 / 30 秒卡顿采样合并为同一张卡片；保留旧配置字段兼容，旧 `preset` 仍可读取但不再展示预设卡片。
- **高 DOM 减负浮层（顶栏）**：当当前会话没有可裁旧轮次、但全页 DOM ≥ `headerDomWarnThreshold`（默认 12,000，可调 4,000–100,000）时，顶栏显示轻量 `DOM XXk` 按钮；点开浮层可「收起已展开工具组」（仅点击 DSH 原生 `aria-expanded` 切换按钮，不碰内部 API）、「全部折叠代码块」、或经行内二次确认后软刷新。平时无可裁轮次且 DOM 低于警戒线时完全隐藏。
- **侧边栏大会话体积标（官方插槽）**：注册 `sidebar.session.row.trailing` 与 `sidebar.session.row.hover`（`order: 40`），对 ≥ `sessionWarnMB`（默认 5 MB）的会话在行尾显示 `NM` 体积标，悬停展示精确大小、活跃天数、工作区、豁免状态与可归档提示；数据来自 host `sessions/sizes` 60 秒缓存，不轮询。开关 `sidebarSizeBadgeEnabled` 默认开。
- **工作区豁免**：新增 `exemptWorkspaces`（配置白名单、去重、最多 200 项）；归档预览计入 `skipped.exempt`，手动/自动归档均以 `workspace-exempt` 拒绝；归档页可增删豁免工作区。被豁免工作区不会被移入冷归档。
- **附件与缓存可逆冷归档**：新增 `lib/assets-archiver.js`，只处理三个安全根：`attachments/v1/objects`、`cache/attachments`、`cache/v1`；明确排除 `cache/antigravity-acp` 等插件运行目录、`sessions/` 与任意 `..`/符号链接越界。预览按范围（全部/附件/缓存）、最小年龄（默认 30 天）与最小体积（默认 64 KB）筛选，10 分钟内活跃文件自动跳过；执行时移动到 `sessions-archive/_assets/<relPath>` 并写 `sessions-archive/assets-index.json`，支持列表搜索与原位还原；**只移动、不删除**，索引写失败回滚，禁止路径在运行时再次拒绝。
- **新 host 路由（共 16 条）**：新增 `sessions/sizes`（GET，60 秒缓存，归档/还原/自动归档后失效）、`assets/list`（GET）、`assets/preview`（POST）、`assets/run`（POST）、`assets/restore`（POST）；`archive/preview` 与 `archive/run` 传递 `exemptWorkspaces`；保留原有 CSRF、限流、路径校验与归档互斥锁。
- **诊断与导出**：`buildDiagnosticReport(format, state)` 生成 Markdown / JSON 诊断报告，包含版本、DOM、节点构成、收紧状态、5 秒 LongTask 与 30 秒 LoAF 三段（含 `forcedStyleAndLayoutDuration`）数据；体检页提供「导出 Markdown」「导出 JSON」按钮。LoAF 采样合并到节点诊断卡片，保留 5 秒滚动采样与 30 秒深度归因。
- **官方插件详情页与纯色设置图标**：
  - 新增 `docs/DETAIL.md`、`docs/DETAIL.zh.md` 与自包含 `docs/preview.svg`（640×300，无文字/脚本/外链图片），`locale/*.json` 增加 `meta.detail`，`package.json` 的 `files` 纳入 `docs/`。
  - 新增 `QingzhouSettingsIcon`（`currentColor` 描边、无渐变/硬编码填充），通过官方 `settings.section.icon` 插槽注册，替换设置页导航的彩色图标。
- **修复与清理**：总开关关闭时，侧栏离屏、挂机减负、面板隔离、HOC CSS 也一并停止注入，真正回到纯只读诊断；`buildRecommendations` 与体检摘要不再引用已移除的预设 UI；`hangModeEnabled` 随总开关启停；移除无用的 `cssBadge`。
- **验证**：`npm test` → **59/59 通过**（新增 `test/v160-behavior.test.mjs` 10 条，覆盖新配置钳制、附件归档安全根/预览/归档/还原、工作区豁免、`sessions/sizes` 缓存与失效、高 DOM 减负浮层与软刷新确认、工具组收起、侧栏体积标/悬浮、纯色设置图标、诊断报告导出、docs/locale/package 元数据；原 49 条全部保留通过）；`node --check` 全通过；发布包 `dsh-qingzhou-1.6.0-dsh0.3.0-adapted.zip` 已解压复验通过。

---

## v1.5.0 (2026-12-22) — 修复收紧阻断 + 顶栏快捷收紧 + Diff/代码 HOC 升级 + 官方元数据与图标

- **根因定位与修复（解决 v1.4.0「DOM 超了还是不能收紧」）**：
  - **修复设置页切换导致会话失联与假非贴底**：在 DSH 0.3 中打开「设置 → 轻舟」会用设置页替换 `main` 槽位（卸载 `ChatView`），导致当前会话的 `retainedBy.mainView` 归零、且 `[data-chat-following-tail]` 脱离 DOM。v1.5.0 新增 `resolveSessionBinding` 多级回退（显式 `sessionId` → `retainedBy.mainView` → 侧栏当前选中会话 → `retainedBy.recentViews` → 已打开会话），并在 `!chatMounted`（设置页替换主视图）时不再误判「未贴底」，从设置页也可直接收紧最近打开的会话。
  - **未贴底支持二次确认收紧**：在聊天页内确实未贴底时，手动收紧不再硬锁死，而是提供「仍要收紧（未贴底）」二次确认（`forceNotAtBottom`）；可选的「空闲自动收紧」仍严格要求贴底，绝不在用户翻历史时自动触发。
  - **明确提示官方 50 条消息 / 2 轮保留门槛**：核对 DSH `session.bufferOlder()` 源码（`HISTORY_PAGE_OPTIONS.turnWindow = { minMessages: 50, minTurns: 2 }`）确认，它只按 `user/message` + `assistant/message` 计数，不含 `tool/call` 与 `tool/result`。当单轮重度工具调用把 DOM 撑到数万但消息不足 50 条时，面板直接显示「已挂载 X 条消息 / Y 轮」与官方最低保留门槛，并提示开启超长代码/Diff 折叠或使用软刷新释放。
  - **收紧前后实测回执**：每次收紧记录 `beforeEvents → afterEvents` 与 180ms 后实测 `beforeDom → afterDom` 变化百分比；只释放当前页旧轮次，**不删除任何数据，上滚到顶部可秒回**。
- **聊天顶栏一键「收紧」微按钮（官方 `conversation.session.header.utilities`）**：
  - 注册在会话级官方插槽（`order: 45`，`id: dsh-qingzhou/header-trim`），事件驱动订阅 `session` 与 `eventSource`（零轮询），可配置开关（`headerTrimPillEnabled: true`）。
  - 无可裁旧轮次时完全隐藏（返回 `null`），不占空间；贴底时一键收紧并短暂展示 `✓ 已收紧 -N事件`；未贴底时点击展开行内 `仍要收紧? / ×` 二次确认。
- **Markdown 围栏 HOC 升级（超长 Diff 折叠 + 可调阈值 + 全局展开/折叠）**：
  - 新增 `DiffFenceFoldLayer`（`order: -10`，按 `key: "diff"` / `"patch"` 注册在官方 `DiffFenceLayer` 外层，开关 `diffFenceHocEnabled: true`）：折叠态展示 `+新增 / -删除` 统计与前 12 行预览，跳过官方 Diff 视图的数百行挂载；展开即原样交回官方 `DiffFenceLayer` 渲染。
  - 新增可配置折叠阈值 `fenceFoldMinLines`（默认 55，范围 15–500）与 `fenceFoldMinChars`（默认 3000，范围 800–50000），并修复关闭 HOC 开关后仍包一层工具条的问题。
  - 设置抽屉新增「全部折叠 / 全部展开」全局广播按钮。
- **体检页 LoAF 两次采样对比**：连续执行「滚动 5 秒采样」（例如收紧前后各采一次）时，自动对比总阻塞时长、卡顿次数与样式/布局耗时变化。
- **官方插件展示元数据与图标**：
  - 新增透明底 36×36 矢量图标 `icon.svg`（遵循 DSH `artwork.md` 规范，无底框、无脚本/样式/文本），新增 `locale/zh.json` 与 `locale/en.json`（含 `meta.title`、`meta.description`），在 `package.json` 中声明 `"icon"`、`exports["./icon"]`、`exports["./locale/*.json"]` 并纳入 `files`。
- **代码清理与生命周期修复**：
  - 移除 `lib/client.js` 中遗留的已删除函数引用 `isSessionQuietWindow()`。
  - 修复所有 `slots.inject` 注册回调未返回内部 disposer 且未保存外部 disposer 的泄漏隐患。
  - M3 行级离屏（`rowOffscreenMode: "off"`）与自动收紧（`autoTrimEnabled: false`）继续保持默认关闭。
- **验证**：`npm test` → **49/49 通过**（新增 `test/v150-behavior.test.mjs` 9 条，覆盖设置页 `recentViews` 回退与收紧回执、50 条消息门槛提示、未贴底二次确认 vs 自动收紧拒绝、`HeaderTrimPill` 隐藏/一键/二次确认、`DiffFenceFoldLayer` 与自定义阈值/全局广播、`slots.inject` 清理与 `isSessionQuietWindow` 移除、以及 `icon.svg` + `locale/*.json` 元数据校验）；`node --check` 全通过。

---

## v1.4.0 (2026-12-22) — 官方会话窗口收紧：旧轮次真正移出 DOM

- **背景（真机实测 + DSH 0.3.0-rc.3 源码核对）**：长对话页面 30,435 个 DOM 节点、1,231 个消息行里，顶部 10 行占 43.5%；DSH 聊天区不虚拟滚动，但官方 `session.bufferOlder()`（`dsh-api-session-controller`）可把当前页较早的已加载轮次移回事件源缓冲并替换窗口，由 React 自己卸载这些行的 DOM。v1.4.0 走这条官方通道，不修改宿主源码、不写聊天 DOM、不删除数据。
- **手动「收紧当前会话旧轮次（释放 DOM）」（概览页）**：
  - 通过 `ctx.get("sessions")` → `binding(sessionId)` 找到当前会话，`typeof session.bufferOlder === "function"` 严格特性检测；缺服务、缺方法、会话未打开等情况静默降级为不可用，只显示原因，不抛错。
  - 实时显示当前已挂载消息行、已挂载事件、可裁旧事件/旧消息、全页 DOM；每秒刷新仅在面板打开时运行，卸载即清理。
  - 安全门：流式运行中、正在加载更早历史、未贴底、会话未 `open`、旧事件非 durable、无旧轮次时按钮禁用并给出原因；两步确认后执行；失败给出原因，不自动重试。
  - 只调用无参 `session.bufferOlder()`；成功提示明确「未删除任何数据，上滚到顶部即时重新加载」。
- **可选「空闲自动收紧」（默认关）**：
  - 新增 `autoTrimEnabled: false`、`autoTrimDomThreshold: 10000`（钳制 3000–100000）。
  - 仅显式开启后生效：订阅 `sessions.list` 与当前会话快照；只在一轮 `running → idle` 后触发一次 900ms 防抖检查；初始空闲快照不触发；流式、分页、非贴底、页面隐藏、DOM 未超阈值均跳过；不打断运行中的任务，不触碰输入框草稿。
  - 设置页新增「会话窗口收紧（v1.4.0）」分组；关闭即退订全部订阅。
- **节点诊断修复重复计数**：`collectNodeComposition` 只统计顶层消息行（`[data-chat-flow-key]` 中排除嵌套在另一行内的工具组行），新增 `topRows`/`nestedRows`；`rowsTotalNodes` 不再重复累加嵌套子树；`avgPerRow` 按顶层行计；聊天行占比封顶 100%；保留 `<pre>` 实际数量与 HOC 已折叠块/行数展示。旧版 162.2% 占比即此重复计数导致。
- **LoAF / LongTask 采样升级**：
  - 区分 `loaf` / `longtask` / `none` 模式并在面板标注；LoAF 拆 `scriptMs`（脚本）、`renderMs`（渲染）、`styleLayoutMs`（样式/布局/绘制段）与 `forcedStyleAndLayoutMs`，`hasPhaseData` 标记是否有分段数据；LongTask 回退只报总阻塞，不伪造三段。
  - 修复采样中只累加不推送的问题：PerformanceObserver 回调实时 `emit`，面板采样期间即可看到次数与三段累计。
  - 设置页 30 秒卡顿归因与节点诊断均显示模式与分段。
- **G0 零尺寸检查补齐**：新增 `findZeroSizeVisibleRow()` 扫描所有可见非分组消息行（排除 `turn-process` 与 `display:none`，要求 `getClientRects().length > 0`），mounted-but-collapsed 的 0×0 可见行会触发 `zero-size` 熔断；不再依赖 `currentAnchorCandidate()`（它只返回高度 >0 的行，永远抓不到 0×0）。
- **dsh-smooth-stream 冲突提示**：host `GET /config` 新增 `smoothStreamDetected`（基于 profile 环境 bundle 归因）；当检测到 `dsh-smooth-stream` 且 M3 行级离屏非 `off` 时，设置页显示橙色冲突提示；只提示，不自动修改配置。M3 默认仍为 `off`。
- **配置**：新增 `autoTrimEnabled: false`、`autoTrimDomThreshold: 10000`；`readConfig` 白名单与旧配置兼容逻辑同步；其余默认值不变。
- **清理**：删除本地审计目录 `.review/`（未跟踪，不进入提交/发布包）。
- **验证**：`npm test` → **40/40 通过**（新增 `test/v140-behavior.test.mjs` 9 条，覆盖 bufferOlder 特性探测/降级/安全门、自动收紧状态机、节点不重复计数、0×0 检测、LoAF 三段与 LongTask 回退、配置钳制、smooth-stream 归因；原 31 条全部保留通过）；`node --check` 全通过；发布包 `dsh-qingzhou-1.4.0-dsh0.3.0-adapted.zip` 已解压复验通过；npm 包预览 11 个文件，1.4.0 尚未发布。

---

## v1.3.0 (2026-12-22) — 止血真生效 + Fence HOC 真减 DOM

- **审计结论（对照 DSH 0.3.0-rc.3 宿主源码逐项核对）**：
  - M2 工具步骤组离屏在 0.3.0 命中 0 个元素（`[data-step-process]` 节点同时带 `data-chat-paging-anchor`），纯开销。
  - M5 数据窗口钳制即使 patch 成功也只改首屏窗口，不减少已挂载 DOM；且依赖 `dsh.client.external` 内部模块与 `SessionEventStream` 私有实现，卸载还原不可靠。
  - M6 媒体懒加载用 `Map` 强引用 DOM 节点造成泄漏，挂载后 `MutationObserver` 与 Shiki 流式渲染互相放大。
  - M7 流式降级用祖先 `:has([data-chat-running])` + 通用 `*`，触发宿主 `ChatView.module.css` 的性能约束，负收益。
  - 流式守卫（`[data-streaming]` 不存在）、空闲动画暂停（全局捕获 `mousemove`/`scroll`）、滚动让路、后台深度休眠、A/B 对照实验均无实际收益或引入额外监听。
- **移除**：M2、M5、M6 媒体懒加载与 `Map`、M7、流式守卫、空闲动画暂停、媒体懒加载开关、滚动让路、后台深度休眠、A/B 对照实验、`/reload` 自定义 ESM 路由、`dsh.client.external` 清单声明；`lib/client.js` 净减约 640 行（4085 → 3447 行）。
- **保留并修复**：
  - **M4**：改作用到真实块级消息列 `[data-chat-flow]:not([data-step-process-content])`（不再对 `display:contents` 的 `[data-slot="conversation.chat.flow"]` 生效），`contain: layout style`，不裁剪展开的 `[data-step-process-body]`。
  - **M3**：只作用于顶层非分组消息行，排除 `[data-step-process-content]` 内层行与 `[data-chat-motion]` 祖先，末尾保护由 3 行改为 5 行；自动模式 ≥120 行、手动 ≥24 行；切会话后暂停 2 秒、流式/运行中不注入；验收报告记录真实 `guardTrips`。
  - **G0**：layout-shift 改用 `performance.now()` 对齐 `DOMHighResTimeStamp`；可见行 0 尺寸直接扫描真实行；滚动跳变：M3 开启时 10 秒内连续 2 次才停用 M3，低风险模块仅记录提示；layout-shift 单条 ≥0.05 或 1 秒累计 >0.1、锚点漂移 >2px、行数断崖、消息行全部消失等强证据才熔断；归因优先级 M3 > M4。
  - **后台视频暂停**保留为零开销 `visibilitychange` 监听，不再写 `<img>` 属性；**LoAF 30 秒采样**关闭设置面板后仍继续（仅页面隐藏时暂停，回来自动续采）；**内存提示**仅在设置面板打开时采样。
  - **生命周期**：CSS / 通用性能经 `ctx.effect` 注册，设置区与 HOC 通过 `slots.inject` + `slots.register` 并返回 disposer，卸载/重载完整清理；`window.__ModuleLoader__` 仍为单入口。
- **新增：官方 Fence HOC 真减 DOM**：
  - 注册 `conversation.chat.markdown.fence` 全局层（`id: dsh-qingzhou/fence-fold`，`order: 90`，位于 Math/Diff/图表层之内、紧贴官方 `FenceCodeBlock`）。
  - 非流式、非图表/数学语言、行数 ≥55 或字符数 ≥3000 的代码块只渲染前 12 行（≤1600 字符）纯文本预览 + 工具栏（语言、行数、复制、展开代码），不挂载 Shiki 高亮；展开后才渲染官方 `children`，可收起；流式、短块、`mermaid`/`echarts`/`math` 等原样放行。
  - 不写聊天 DOM、不碰 Shiki 子树；折叠态用纯 CSS 隐藏官方 banner 并对齐边距；面板实时显示已折叠段数与行数（只存数字）。
- **Host 安全与正确性**：
  - `/config` 严格 `GET`/`POST`；Origin 校验支持回环 IPv6 `[::1]` 与 DSH `allowsRemoteAuthorities`。
  - 所有归档写操作（run/restore/sync-cache/reconcile/后台自动归档）共用一把互斥锁，冲突返回 409 `archive-in-flight`。
  - 后台自动归档修正 `minSizeMB` 键名（原读 `minSizeMB` 恒为 undefined），定时器随配置写入即时启停、加载时按配置布防；归档前查询宿主运行时活跃会话（`sessions` 服务 + `workspace/session-activity`），打开但空闲超过 10 分钟的会话也不会被移走。
  - 归档执行不再信任客户端回传的 `bytes/mb/mtimeMs/title`，一律从磁盘重新测量；`invalid-entry` 回滚同时恢复 proj-cache 与官方归档/侧栏状态；官方归档 ID 读取兼容 `doc.global` 与 `tables.workspaces`。
  - 配置与归档索引写入改用随机临时文件名 + 原子重命名，失败清理临时文件；健康检查对孤立 proj-cache 改用 `Set` 对账，配置文件缺失时不再误读。
  - 扫描：会话目录改为有界并发 `measureTree`（统计嵌套子目录）；高开销 bundle 归因改为正则匹配并兼容 `DSH_PROFILE` / `DSH_PROFILE_DIR` 与 CUA/Office/Timeline/Billion-Context/Voice 等变体。
- **配置**：默认 `codeFenceHocEnabled: true`、`codeBlockFoldEnabled: true`、`containIsolationEnabled: true`、`domGuardEnabled: true`、`videoPauseEnabled: true`、`panelContainEnabled: true`、`memoryHintEnabled: true`；`rowOffscreenMode: "off"`；`offscreenCssEnabled`、`mediaLazyEnabled`、`idleAnimPauseEnabled`、`streamDegradeEnabled`、`stepOffscreenEnabled` 等旧键保留读取但默认关且不再生效；旧 `rowOffscreenEnabled` 迁移到 `rowOffscreenMode`。
- **验证**：`npm test` → **31/31 通过**（新增 `test/v130-behavior.test.mjs` 6 条：HOC 折叠/展开/收起/预览截断/流式与图表放行/并发配置写）；`node --check` 全通过；发布包 `dsh-qingzhou-1.3.0-dsh0.3.0-adapted.zip` 见下方发布记录。

---

## v1.2.1 (2026-12-16) — 元数据与文案清理（无行为变更）

- npm 包 `description` 去掉写死的 DSH 版本号，改为功能描述；DSH 兼容范围继续由 `engines.dsh: >=0.3.0-alpha.1 <0.4.0-0` 与 `dsh.manifestVersion` 声明，安装/激活时由 DSH 校验。
- README 顶部标题改为中性表述；引擎行写全区间（含上界），标注「已验证线，随 DSH 新版本适配更新」。
- 本文件顶部说明同步去掉「0.3.x」措辞。
- 无代码/行为变更；`npm test` 26/26 通过（仅版本断言更新为 1.2.1）。

---

## v1.2.0 (2026-12-16) — 选择式侵入优化落地 + 数据健康与兼容兜底

- **A 线（默认生效，只读/安全）**：
  - **A1 归档路径编码修复（P0）**：`isSafeSegment` 允许 `~`（DSH 对非 ASCII 路径段的转义，如 `--C-Users-11592-~U4E0B~U8F7D--`）与 Unicode 字符，上限 255；继续拒绝 `./..` 段、结尾点/空格、Windows 保留设备名（CON/PRN/AUX/NUL/COM1-9/LPT1-9）、分隔符与控制字符；`archive/preview` 同步做路径校验并在返回中给出 `invalidCount/invalidSample`，避免"预检通过、执行拒绝"。
  - **A2 归档失败摘要**：`archive/run` 返回聚合 `failureSummary`；客户端归档成功提示同时展示失败条数与原因（活跃保护、路径越界、已归档等），不再只报成功。
  - **A3 兼容哨兵扩展**：会话归档工具调用按 `SESSION_ARCHIVE_OPTION_VARIANTS`（`{stopActivity:true}`、`{activity:"stop"}`、两者并存）依次尝试，兼容 0.3.0-alpha.1 与后续构建；还原时同样做"重新归档后 attach"的兜底。
  - **A4 数据健康检查（只读）**：新增 `lib/health.js` 与 `GET /health`；对账归档索引与归档目录（缺失/孤立/重复/非法段）、proj-cache 孤立文件、配置文件可读性、`sessions/` 目录名合规性。绝不修复、不移动、不改索引；面板新增「数据健康检查（只读）」卡片。
- **P 线（渲染优化，模块化默认策略）**：
  - 保留 M1 代码块限高、M2 工具组离屏、M4 容器 containment（默认开，行为同 v1.1.0）。
  - **M6 媒体懒加载 + 后台视频暂停（默认开）**：对聊天流内 `<img>` 追加 `loading="lazy"`/`decoding="async"`，用 `WeakMap` 记录原始属性并在卸载时逐项精确还原（不再误删宿主属性）；`visibilitychange` 隐藏时暂停聊天区 `<video>` 释放解码器。
  - **M7 流式视图降级（Tier1 默认开）**：只读探测 `CSS.supports("selector(:has(*))")` 与 `[data-chat-running]`，探测通过才注入 `:has()` 规则，降低非活动行的 transition/animation/will-change 开销；探测不到不注入。Tier2（`backdrop-filter/filter` 降级）默认关。流式开始时若样式尚未注入则补注入一次（晚挂载自愈）。
  - **M3 行级离屏（修正版，默认关）**：改为与宿主二分查找一致的直接子代选择器，排除 group 行、分页锚点、流式/运行行、`[data-chat-motion]` 过渡行与末尾 3 行；`contain-intrinsic-size: auto 240px`；提供「自动（长会话，≥120 行）」与「手动（实验性）」两种 opt-in，默认 `off`。内置**验收模式**：只读埋点 + 一键导出 JSON 报告，等四场景（切会话恢复 / 上翻分页 / 流式 / 快滚回滚）GUI 回传后再决定是否翻默认。
  - **M5 数据窗口钳制（实验原型，默认关）**：新增 `dsh.client.external: ["@deepseek-ai/dsh-api-session-controller"]`，懒加载该模块并 patch `SessionEventStream.prototype.open`，把首页窗口 `maxMessages` 钳制到 120（`turnWindow` 同步收敛）；仅在自身描述符带 `Symbol.for("dsh-qingzhou.m5.clamp.v1")` 时 `delete` 还原，模块缺失/无 open/patch 抛错均静默降级并在 UI 显示原因。面板明示"钳制后更早消息不再上翻加载"。该清单变更需要**重装插件并重启 DSH**才生效。
- **M8、S1** 移入 backlog，不进本版。
- **设置抽屉文案与层级精简（仅文案/布局，不改行为）**：删除顶部重复的模块矩阵行；模块区改为「页面渲染优化（实验）」+ 短标题 + 一行结果型说明 + 右侧开关/状态；技术实现词（选择器、`content-visibility`、`dsh.client.external`、`patch open()`、G0 判据、`:has()`、`data-step-process` 等）统一移入折叠「技术详情（排障用）」；底部橙色熔断长文替换为一行提示，规则明细收进折叠区；M3「验收模式 / 一键导出报告」与 M5/M7 状态字保留并压成单行；抽屉 269 行 → 160 行，一屏可看完核心开关。默认值、G0 阈值与归因、M3 模式、M5 patch、验收导出字段均未改动，测试断言同步更新为文案层。
- **G0 熔断（发布前收紧，避免误杀）**：归因优先级 **M3 > M2 > M4 > M7**；滚动跳变只记录为「提示（未熔断）」并触发 A/B 对照实验（临时撤下 M2/M4，若仍跳变则不归因），任何模块都不会仅凭单次 scrollTop 跳变熔断；采样前排除用户输入窗口、切会话稳定期、分页/历史挂载（行数或 scrollHeight 变化）、流式输出、面板开关、宿主 `overflow-anchor: none` 补偿等程序性滚动；只有 layout-shift（单条 ≥0.05 或 1s 累计 >0.1）、锚点漂移 >2px、可见锚点 0 尺寸、行数断崖（≥20 掉到 <50%）、结构异常等强证据才熔断对应模块。面板把跳变降级为提示，熔断态与「全部重新启用」入口全局面仅一份。
  - 各模块独立探测/熔断/清理；总开关一键全关 M1-M7 回到纯只读诊断；卸载完整移除样式与 patch。
- **配置**：新增 `streamCssTier1Enabled`(true)、`streamCssTier2Enabled`(false)、`rowOffscreenMode`("off"|"auto"|"on"，兼容旧 `rowOffscreenEnabled`)、`acceptanceModeEnabled`(false)、`dataWindowClampEnabled`(false)；旧配置自动补齐。
- **验证**：`node --check` 全通过；`npm test` → **26/26** 通过。新增覆盖：A1 非 ASCII/`~` 往返、A4 只读对账 fixture、M1-M7 模块矩阵与 M5 external、M3 模式与验收导出、配置默认值、M3 接入 spike 修正选择器、旧 `rowOffscreenEnabled=false` 迁移为 `off`、发布前 bug 修复（单块抽屉 / 滚动跳变不误熔断 / 对照实验与程序性滚动排除）、设置抽屉文案层级断言。发布包解压复验 26/26。

---

## v1.1.0 (2026-12-15) — 模块化选择性侵入优化 + 可回滚熔断

- **模块化拆分**：侵入渲染拆成 M1 代码块限高、M2 工具步骤组离屏、M3 行级离屏（实验）、M4 聊天容器 containment 四个模块；每个模块独立开关、独立只读探测、独立熔断、独立清理，全部经 `ctx.effect` 注册并在卸载时完整移除；M2 与 M3 互斥（M3 生效时 M2 自动让位）。
- **默认值**：M1 开、M2 开、M4 开；M3 默认关，仅在高级实验区手动开启。只读探测发现 `data-step-process` 不存在或 `content-visibility` 不受支持时，对应模块静默降级或显示「0 个」。
- **M2 精准化**：选择器 `[data-step-process]:not([hidden]):not([data-chat-paging-anchor])`，额外排除“包含分页锚点/流式/运行中”的组和末尾 8 行；`contain-intrinsic-size: auto 48px`；绝不对整行 `[data-chat-flow-key]` 做离屏。
- **晚挂载自愈**：聊天区在插件加载后才出现（新会话/首屏延迟）时，用 5 分钟上限的短暂 MutationObserver 等待 `[data-conversation-scroll]`，出现后重挂 G0 并重跑只读探针；G0 滚动采样也会补探 M2（样式自带 `/* qz-m2 */` 标记判定）。观察器与定时器在找到容器、超时或卸载时立即释放。
- **M3 实验护栏**：仅作用于非分组行（排除 group key / turn-process / paging-anchor / 流式 / 末尾 8 行），行数 ≥120 且稳定 2 秒才注入；流式或用户交互时暂缓，切会话后暂停 2 秒；默认关闭，四场景（切会话恢复、上翻分页、流式、快滚回滚）不达标即保持关闭。
- **G0 只读熔断（默认开）**：监听 `[data-conversation-scroll]` 滚动、layout-shift（PerformanceObserver 与 `overflow-anchor` 状态）、行数断崖、可见锚点 0 尺寸、注入后 4 秒行全消失；阈值：滚动跳变 >4px、同锚点漂移 >2px、单次 shift ≥0.05 或 1 秒累计 >0.1、行数 ≥20 掉到 <50%。命中即自动停用对应模块并在面板显示原因；同会话连续 2 次熔断冻结该模块，需手动「全部重新启用」；不写盘改配置。
- **纯 CSS 边界**：禁止 JS 包裹/插节点/改聊天 DOM 属性；不碰 scroller 内联样式（尤其 `overflow-anchor`）；M1 代码块限高仍为 280px 内部滚动，不包裹节点、不插按钮。
- **非侵入能力增强**：目录扫描并发化（32 路 stat、4 路目录）；新增宿主环境归因（profile 扩展包数量、高开销插件识别、SQLite 会话存储检测与提示）；`scan` 与 `archive/run` 增加单飞保护，重复提交直接拒绝。
- **只读前置核验**：体检页「节点构成诊断」新增工具步骤组计数、非分组行数与分页锚点数量，以及 `content-visibility` 支持探测，作为 M2/M3 的启用前置条件。
- **进度与防重复提交**：体检/预览/归档/还原都显示不确定进度条与明确的忙碌文案，按钮禁用并加客户端忙碌守卫，避免重复点击；不伪造百分比。
- **配置**：`config.json` 新增 `rowOffscreenEnabled`（默认 false）与 `containIsolationEnabled`（默认 true）；`stepOffscreenEnabled` 默认改为 true；旧配置加载时由白名单自动补齐。
- **项目定位**：明确为独立维护项目，版本线与功能独立演进；README、CHANGELOG 与包描述统一按独立项目表述（早期代码基线的 MIT 版权归属保留）。
- **验证**：`node --check` 全通过；`npm test` → 20/20 通过；发布包解压复验 20/20。

---

## v1.0.1 (2026-12-14) — 预设状态同步与离屏命名修正

- **修复预设与复选框脱节**：预设卡片「当前生效」此前只比较 `preset` 名称，历史脏配置（如 `preset: "heavy"` 但 `hangModeEnabled: false`）会显示「重度长会话生效」却不同步复选框。现在按预设字段逐一比对是否真的生效；加载时把字段不一致的命名预设规范为「自定义配置」。
- **修复切换静默失败**：点选预设改为「本地乐观应用 → 主机确认」：点击瞬间预设卡片与下方复选框即同步，接口失败自动回滚并明确提示，不再静默。
- **手动开关标记自定义**：手动切换与预设定义重叠的开关（侧栏离屏 / 挂机减负 / 实验性离屏）会明确显示「自定义配置」。
- **离屏命名消歧**：快速开关与预设文案改为「侧栏离屏」（作用侧边栏会话行 + 代码块阅读样式）；高级抽屉实验项更名「实验性：离屏跳过渲染（仅降开销，有滚动风险）」，注明只作用于聊天消息行。两处不再同名。
- **仓库整理**：移除历史遗留 CI 工作流（`.github/`）、market 清单（`market/`）、旧图标（`icon.svg`）与旧截图（`docs/`）。仓库只保留插件运行与测试所需文件：`lib/`、`test/`、`package.json`、`README.md`、`CHANGELOG.md`、`LICENSE`、`cordis.patch.yml`、`.gitignore`。
- **验证**：`node --check` 通过；19/19 测试通过（新增 6 条 v1.0.1 断言）。

---

## v1.0.0 (2026-12-14) — 首个正式版本

- **在 dsh-light-guard 早期代码基线上全面重构并适配 DSH 0.3。**
- **Host 安全层重写**：所有变更路由强制 CSRF 头 + Origin 校验；请求体按路由分档限流（64KB/256KB/8KB）且流式读取不整包缓冲；路径 `realpath` 后限制在 DSH 资产根内（防 junction/`..` 越界）；归档索引逐字段白名单 + `archive/reconcile` 重建；归档/还原改为「移动 → detach/attach → 写索引」单向顺序 + 回滚；快照白名单与 20 条上限；错误统一脱敏。
- **客户端按「只读优先」重写**：新增只读节点构成诊断与 5 秒 Long Task 采样；移除所有与 DSH 0.3 不兼容的旧 API（`SessionEventStream` 补丁、client `require` 注入、流式窗口裁剪）；聊天 React 树写入默认硬关闭（`CHAT_DOM_WRITES_ENABLED=false`）；UI 复用官方 `dsh-client-ui-primitives` 与 `--dsw-alias-*` 设计令牌。
- **通用前端优化（全部可逐项关闭）**：媒体懒加载/后台视频暂停、面板渲染隔离、空闲动画暂停、滚动让路、45 秒深度休眠、内存软刷新提示；实验性行级离屏 CSS 默认关闭并附风险声明。
- **数据兼容**：配置与归档索引沿用 `storages/dsh-light-guard/` 目录，升级本插件不迁移、不丢数据。
- **验证**：`node --check` 全通过；`node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` → 19/19 通过；发布包解压复验 19/19。
