<div align="center">

<h3>轻舟（dsh-qingzhou）</h3>

<h4>为 DeepSeek Harness 打造的可回滚性能优化与可逆冷归档插件</h4>

`engines.dsh: >=0.3.0-alpha.1 <0.4.0-0`（已验证线，随 DSH 新版本适配更新） · 纯外挂 · 只读诊断优先 · 渲染优化可关可退

<p>给 DSH 的聊天页减负：先量，再诊断，再动手。当前版本 v1.6.1，变更记录见 <a href="CHANGELOG.md">CHANGELOG.md</a>。</p>

</div>

---

## 能帮你做什么

- **给侧边栏瘦身**：把超龄或超大的历史会话安全移到冷归档目录，只移不删，需要时一键原位还原。10 分钟内活跃的会话会自动跳过，不会被误移。
- **揪出卡顿真凶**：点一下「立即体检」，只读看总 DOM、消息行数、平均每行节点、最长 10 行占比、聊天行占比，以及 5 秒长任务阻塞采样。再点「节点构成诊断」，按顶层消息行 / 嵌套工具组行 / `<pre>` 数量 / HOC 折叠数确认到底是什么占着你的渲染树；需要时再开 30 秒 LoAF 卡顿归因，按脚本、渲染、样式/布局三段（含 `forcedStyleAndLayoutDuration`）看清是谁在堵主线程（关掉设置面板也会继续采完）。体检页可一键导出 Markdown / JSON 诊断报告。
- **长代码块与超长 Diff 真减 DOM（v1.3.0 / v1.5.0）**：通过 DSH 官方 `conversation.chat.markdown.fence` 插槽，默认将超过阈值（可自定义，默认 55 行或 3000 字符）的非流式代码块与 `diff`/`patch` 块折叠成前 12 行预览，点「展开」再挂载官方 Shiki / Diff 视图；支持一键「全部折叠 / 全部展开」，不写任何聊天 DOM。
- **长对话旧轮次移出 DOM + 顶栏快捷减负（v1.4.0 / v1.5.0 / v1.6.0）**：通过 DSH 官方 `session.bufferOlder()` 把当前页较早的已加载轮次移回事件源缓冲，让旧消息行真正卸载，**只释放当前页旧轮次，不删除任何数据，上滚到顶部可秒回**。既可在聊天顶栏右上角点按需出现的快捷「收紧 -N」按钮一键触发，也可在「设置 → 轻舟」概览页直接操作并查看收紧前后事件/DOM 回执；没有可裁旧轮次但全页 DOM 偏高（≥ 12,000，可调）时，顶栏改为显示 `DOM XXk` 减负浮层，可收起已展开工具组、全部折叠代码块或经确认后软刷新。自动收紧默认关闭，显式开启后也只在一轮结束、非流式、贴底且 DOM 超阈值时触发一次。
- **可回滚的前端优化**：v1.6.0 把碎片开关收成 5 个单一开关——长对话渲染减负（总开关）、超长代码与 Diff 折叠、顶栏快捷减负入口、侧边栏大会话体积标、空闲自动收紧旧轮次；行级离屏等实验项收进默认折叠的「实验与排障」。每个侵入模块仍独立只读探测、独立熔断与清理，总开关关闭即停止注入并退回纯只读诊断。
- **数据健康对账（只读，v1.2.0）**：一键检查归档索引与归档目录是否一致、有没有孤立 proj-cache、配置是否可读、`sessions/` 目录名是否合规；只报告，不修复、不移动、不改索引。

---

## 快速开始

安装（npm，推荐）：

```bash
dsh plugin --profile desktop add dsh-qingzhou
```

也可以从 GitHub 安装（跟随仓库最新代码）：

```bash
dsh plugin --profile desktop add github:TsubasaKotori/dsh-qingzhou
```

装完后三步：

1. 重启一次 DSH（host 路由要注册）；
2. 打开 **设置 → 轻舟**，先点「立即体检」看一眼当前状态；
3. 想清理侧边栏就去「冷归档库」页，按 30 天门槛预览清单，确认后再执行。

升级说明：v1.6.1 修复了 v1.6.0 的一个启动崩溃——设置页 Hero 使用的 `cssBadge` 在精简时被误删，导致打开「设置 → 轻舟」时 `settings.section` 抛 `ReferenceError: cssBadge is not defined`、整页内容消失；本版恢复该状态徽章并补上三页渲染冒烟测试。已装 1.6.0 请直接安装 1.6.1 后软刷新（仅 `lib/client.js` 变化，无需重启）。v1.6.0 新增了 5 条 host 路由（`sessions/sizes` 与 `assets/*`）、配置白名单字段（`headerDomWarnThreshold`、`sidebarSizeBadgeEnabled`、`exemptWorkspaces`）、附件/缓存冷归档与官方详情页资源，从 1.5.x 升级仍需**重装插件并重启 DSH**。仅调整设置项时，点面板上的「↻ 软刷新前端界面」或 `Ctrl+R` 即可生效。

卸载（不会删除归档会话、配置和归档索引）：

```bash
dsh plugin remove dsh-qingzhou
```

---

## 设置页（v1.6.0 精简）

设置页第一页是紧凑 Hero：健康分、版本、3 个 KPI（DOM / 活跃会话 / 已归档）和唯一的「↻ 软刷新前端界面」入口；原来的四套预设卡片、实测回执条和重复快捷开关已移除（旧 `preset` 字段仍可读取，但不再展示预设 UI）。

- **概览**：只保留 5 个单一开关——长对话渲染减负（总开关）、超长代码与 Diff 折叠（含阈值与全部折叠/展开）、聊天顶栏快捷「收紧」按钮（含高 DOM 浮层警戒阈值）、侧边栏大会话体积标、空闲自动收紧旧轮次（默认关，可调 DOM 阈值）；手动收紧卡片在顶部，M3 行级离屏、验收模式、版本与技术详情收进默认折叠的「实验与排障」。
- **体检**：内存占用（仅一个软刷新入口在 Hero）、节点构成诊断与 5 秒 / 30 秒卡顿归因合并为一张卡片、数据健康检查、环境归因、存储与会话、性能对比快照；新增 Markdown / JSON 诊断导出。
- **归档**：批量归档、工作区豁免、已归档会话、附件与缓存冷归档、大会话明细（勾选后归档所选）。

---

## 与 dsh-light-guard 基线的差异（独立维护）

### 移除 0.3 里不能用的旧东西

- 不再补丁 `SessionEventStream` 或客户端流式管道，流式窗口裁剪整段删除。
- 不再 `require()` 客户端内部模块，也不声明 `dsh.client.external` 去加载官方内部模块。
- 不再对聊天 DOM 做任何 JS 写入：不包裹 `<pre>`、不插节点、不改类名、不写 DOM 属性、不给 `<img>` 补属性。聊天区唯一的「写」是官方 React HOC 插槽（见下节），其余全是纯 CSS 注入。
- 不再提供自定义 ESM `?t=` `/reload` 路由（会泄漏模块图并导致重载后卡死）；软刷新改走 `window.location.reload()`。

### 长代码块折叠：官方 HOC 插槽（v1.3.0）

DSH 0.3.0 的聊天 Markdown 渲染器提供 `conversation.chat.markdown.fence` 插槽，把每段围栏代码包成可组合的层（Math / Diff / 图表插件都在用）。轻舟注册一个全局层（`order: 90`，位于最内层、紧贴官方代码块），只做一件事：**在官方 `FenceCodeBlock` 挂载前决定是否折叠**。

- 触发条件：非流式、非图表/数学类语言、行数 ≥ 55 或字符数 ≥ 3000。
- 折叠态：只渲染前 12 行（最多 1600 字符）的纯文本预览 + 一行工具栏（语言、行数、复制、展开代码），不调用 Shiki 高亮；展开后才渲染官方 `children`（完整高亮），可再收起。
- 流式输出、短代码块、`mermaid` / `echarts` / `math` / `diff` 等由官方或图表插件接管的代码块原样放行，不重复包裹。
- 概览页「超长代码与 Diff 折叠」右侧实时显示当前页面已折叠的段数与行数（只存数字，不保留 DOM 引用）；同一开关统一控制代码块与 Diff/Patch 两类 HOC。
- 关掉总开关或单项开关即恢复官方默认渲染；HOC 注册失败时静默降级，不影响聊天。

### 长对话窗口收紧：官方 `session.bufferOlder()`（v1.4.0）

DSH 0.3 的聊天区没有虚拟滚动，已加载窗口里的消息会全部挂载；长对话里真正的节点大头是历史工具步骤组。轻舟不 patch 宿主、不改写聊天 DOM，只调用 DSH 官方会话服务的窗口接口：`ctx.get("sessions")` → `binding(sessionId)` → `session.bufferOlder()`。它会把当前页较早的已加载轮次移回事件源缓冲并替换窗口，由 React 自己卸载这些行；数据仍在事件源/磁盘里，**上滚到顶部会即时重新加载，不删除任何数据**。

- **入口**：设置 → 轻舟 → 概览页「收紧当前会话旧轮次（释放 DOM）」，以及聊天顶栏（`conversation.session.header.utilities`）按需出现的「收紧 -N」/高 DOM 时的 `DOM XXk` 浮层。面板按钮旁实时显示已挂载消息行、已挂载事件、当前可裁旧事件/旧消息、全页 DOM；不可收紧时直接显示原因。
- **安全门**（手动与自动共用）：严格 `typeof session.bufferOlder === "function"` 特性检测，缺失即静默降级为不可用；会话未完全打开、流式运行中、正在加载更早历史、未贴底、旧事件不是全部 durable、没有可裁旧轮次时禁用；两步确认后才调用无参 `bufferOlder()`；失败只提示原因，不自动重试。
- **自动收紧（默认关）**：概览页「空闲自动收紧旧轮次」显式开启后，订阅 `sessions.list` 与当前会话快照；仅在一轮 `running → idle` 结束后防抖 900ms 检查一次，且要求页面可见、非流式、贴底、全页 DOM ≥ 阈值（默认 10,000，可调 3,000–100,000）。初始空闲快照不会触发，不打断运行中的任务，不触碰输入框草稿；关闭开关即退订全部订阅。
- **只裁当前页**：`bufferOlder()` 只把「当前已加载窗口」里较早的轮次移出 DOM，不是清空全部历史；一次收紧的窗口由 DSH 的 50 消息 / 2 轮尾部窗口算法决定，面板会提前显示本次可裁的事件数与消息数。首屏尾部消息始终保留。
- **冲突提示**：检测到 `dsh-smooth-stream` 且行级离屏（M3）不是关闭时，面板显示橙色提示（只提示，不自动改配置）；M3 默认仍为 `off`。

### 诊断：先量清楚

- 节点构成：总 DOM、顶层消息行数、嵌套工具组行数、平均每顶层行节点、最长 10 个顶层行占比、聊天行占全页比例（封顶 100%）、`<pre>` 实际节点数、HOC 已折叠块数与行数。
- 步骤组核验：只读统计 `[data-step-process]` 组数、非分组行数与分页锚点数量，并探测 `content-visibility` 支持；不满足时对应侵入模块自动降级。
- Long Task：5 秒采样，给次数、总阻塞毫秒、最长一次，并标明是 LoAF 模式还是 LongTask 回退模式；采完自动停。与 30 秒归因合并展示在同一张「节点构成诊断（只读）」卡片。
- LoAF 卡顿归因：手动开始，采样 30 秒后自动停止；区分脚本、渲染、样式/布局三段耗时并显示 `forcedStyleAndLayoutDuration`，列出阻塞最久的脚本，期间可关闭面板去操作，页面隐藏时暂停、回来自动续采。浏览器不支持 LoAF 时自动回退到 LongTask，只报总阻塞，不伪造三段数据。
- 导出：`buildDiagnosticReport(format, state)` 生成 Markdown / JSON 诊断报告，覆盖版本、DOM、节点构成、收紧状态、5 秒采样与 30 秒 LoAF 三段数据。
- 内存提示：前端堆连续增长时只在面板上提示「建议软刷新」，不自动刷新。

### host 安全防线

- 变更类路由强制 `content-type: application/json` + `x-dsh-qingzhou` 头 + Origin 校验（防 CSRF）。
- 请求体按路由分档限流（配置 64KB / 归档 256KB / 其他 8KB），超限 413，流式读取不整包缓冲。
- 路径 `realpath` 后做前缀校验，挡住 junction 和 `..`；`open-folder` 只允许 DSH 资产根内的真实目录。
- 归档索引逐字段白名单；`POST /archive/reconcile` 从归档树重建丢失的索引。
- 归档、还原、对账、缓存同步与后台自动归档共用一把互斥锁，避免索引读改写与目录移动竞态。
- 归档、还原按「移动 → 写索引」的顺序执行，失败回滚，避免文件夹和索引对不上；后台自动归档的 `minSizeMB` 读取错误已修正，定时器随配置即时启停。
- 配置写入使用随机临时文件名 + 原子重命名，并发写不会互相覆盖，失败清理临时文件；`/config` 只用 `GET`/`POST`（符合 DSH `ConnectionFetchMethod` 契约）。
- 快照逐字段白名单、最多 20 条；错误信息脱敏，不把原始异常丢给前端。
- 路由共 16 条：`config`(GET/POST)、`scan`、`health`（v1.2.0 只读对账）、`archive/list`、`archive/preview`、`archive/run`、`archive/restore`、`archive/sync-cache`、`archive/reconcile`、`open-folder`、`snapshot`、`sessions/sizes`（v1.6.0，60 秒缓存）、`assets/list`、`assets/preview`、`assets/run`、`assets/restore`（v1.6.0）。
- 工作区豁免：`exemptWorkspaces` 进入预览/执行/自动归档，豁免工作区以 `workspace-exempt` 拒绝且不移动；附件/缓存冷归档只允许 `attachments/v1/objects`、`cache/attachments`、`cache/v1` 三个安全根，明确排除 `cache/antigravity-acp` 等插件运行目录、`sessions/` 与 `..`/符号链接越界，10 分钟内活跃文件跳过，索引写入失败自动回滚。

### 渲染优化（都能关）

| 开关 | 做什么 |
| --- | --- |
| 长对话渲染减负（总开关，v1.6.0） | 一键启停全部纯显示层优化：侧栏离屏、挂机减负、聊天容器隔离、后台视频暂停、面板渲染隔离、内存提示、结构异常保护；关闭即停止注入并退回纯只读诊断 |
| 侧栏离屏 | 侧边栏会话行加 `content-visibility`；不碰聊天 DOM |
| 长代码块与 Diff 折叠（HOC，v1.3.0 / v1.5.0） | 官方 `conversation.chat.markdown.fence` 插槽：代码层 `order: 90` + `diff`/`patch` 外层 `order: -10`；默认 ≥55 行或 ≥3000 字符（可自定义 15–500 行 / 800–50000 字符）的非流式块只渲染前 12 行预览，展开恢复官方 Shiki/Diff 视图，支持全部折叠/展开；默认开，不写 DOM |
| 会话窗口收紧 & 顶栏快捷按钮（v1.4.0 / v1.5.0） | 官方 `session.bufferOlder()`：概览页与聊天顶栏（`conversation.session.header.utilities`，无旧轮次自动隐藏）均可手动收紧；设置页自动定位 `recentViews` 最近打开会话；未贴底支持手动二次确认；自动收紧默认关且严格要求贴底。只释放当前页旧轮次，不删数据、上滚秒回 |
| 代码块限高（M1，纯 CSS） | 聊天消息里的 `<pre>` 限高 280px + 内部滚动 + `contain: layout style`；不包裹节点、不插按钮，默认开 |
| 行级离屏（M3，默认关） | 只作用于顶层非分组消息行：`[data-chat-flow-key]:not([data-chat-group-key]):not(:nth-last-child(-n+5))`，排除 `[data-step-process-content]` 内层行与 `[data-chat-motion]` 过渡祖先；`content-visibility: auto; contain-intrinsic-size: auto 240px`；自动模式要求 ≥120 行，手动模式 ≥24 行；切会话后暂停 2 秒、流式/运行中不注入；默认 **off**，可选「自动」或「手动」，内置验收模式（只读埋点 + 一键导出报告）；检测到 `dsh-smooth-stream` 同开时面板给出回流冲突提示 |
| 聊天容器隔离（M4） | 只对真实消息列 `[data-chat-flow]:not([data-step-process-content])` 加 `contain: layout style`（不含 `size`，不裁剪展开的步骤正文）；默认开 |
| 结构异常保护（G0） | 只读采样，异常自动停用对应模块：M3 开启时 10 秒内连续 2 次无用户输入的滚动跳变才停用 M3；layout-shift 单条 ≥0.05 或 1 秒累计 >0.1、锚点漂移 >2px、可见锚点 0 尺寸、行数断崖（≥20 掉到 <50%）、消息行全部消失等强证据才熔断低风险模块；用户输入/切会话/分页/流式/面板开关/`overflow-anchor: none` 补偿期间不采样；归因优先级 M3 > M4；同会话连续 2 次熔断即冻结，需手动重新启用 |
| 挂机减负 | 随总开关启停；暂停 spinner / loading 类动画，滚动改为瞬时（定向选择器，不用 `*`） |
| 后台视频暂停 | 页面隐藏时暂停聊天区 `<video>`，释放解码器；无 DOM 写入、无 `MutationObserver` |
| 面板渲染隔离 | 设置面板加 `contain: layout paint` |
| 内存提示 | 前端堆连续增长时提示软刷新 |
| 侧边栏大会话体积标（v1.6.0） | 官方 `sidebar.session.row.trailing` / `.hover` 插槽：≥ 5 MB 会话行尾显示 `NM`，悬停看精确大小、活跃天数、工作区与豁免状态；数据来自 60 秒缓存的 `sessions/sizes` |
| 高 DOM 减负浮层（v1.6.0） | 无旧轮次可裁但 DOM ≥ 12,000 时顶栏显示 `DOM XXk`；可收起已展开工具组（点击原生 `aria-expanded` 按钮）、全部折叠代码块或确认后软刷新；低于警戒线且无可裁轮次时完全隐藏 |

> v1.3.0 删除了实测无效或负收益的旧项：M2（在 DSH 0.3 命中 0 个元素）、M5（内部模块 `SessionEventStream` patch）、M6 媒体懒加载（`Map` 持有 DOM 引用 + 挂载后 `MutationObserver`）、M7 流式降级（祖先 `:has()` + `*` 触发宿主性能规则）、流式守卫 / 空闲动画暂停 / 滚动让路 / 后台深度休眠 / A/B 对照实验。旧配置字段仍可读取，但不再产生任何行为。v1.4.0 起新增的窗口收紧与自动收紧同样可随时关闭，关闭后不残留订阅或定时器。v1.6.0 移除了设置页的预设卡片、快捷开关与重复的收紧入口，旧 `preset` 字段仍保留读取兼容。

### 界面

- 面板从 dsh-light-guard 的界面骨架演进而来：v1.6.0 把三页统一为紧凑 Hero + 5 个单一开关 + 默认折叠的「实验与排障」，归档页承载工作区豁免、附件/缓存冷归档与大会话明细；配色跟随 DSH 深浅色令牌（`--dsw-alias-*`），不硬编码颜色。设置页导航图标改为 `currentColor` 纯色描边（`icon.svg` 仍是 36×36 纯矢量）。
- 没有依赖官方组件库。

### 数据兼容

- 配置和归档索引继续放在 `$DSH_HOME/storages/dsh-light-guard/`，从 dsh-light-guard 升级不用迁移。
- 配置读取走白名单重建，未知字段丢弃、数值钳制，旧配置能直接加载；`rowOffscreenEnabled` 会迁移为 `rowOffscreenMode`。v1.6.0 新增 `headerDomWarnThreshold`（4,000–100,000）、`sidebarSizeBadgeEnabled`、`exemptWorkspaces`（去重、最多 200 项），旧配置缺失时取默认值。
- 附件/缓存归档索引放在 `$DSH_HOME/storages/dsh-light-guard/sessions-archive/assets-index.json`，归档文件在 `sessions-archive/_assets/`；只移动不删除，可原位还原。

---

## 聊天页的节点为什么多

DSH 0.3 的对话消息在**当前加载窗口内全量挂载**，没有虚拟滚动。虚拟化只用在左侧轮次轨道和分页锚点上。切会话之后，历史消息的节点还在 DOM 里。

由此有四件事要说清楚：

- **代码块是最肥的一块**：一段几百行的代码经 Shiki 高亮后是数千个 `<span>`。长代码块折叠（HOC）在挂载前就把它换成 12 行纯文本，**真减 DOM 节点**；展开时才恢复完整高亮。
- **历史工具步骤组是长对话的大头**：窗口收紧（v1.4.0）调用官方 `session.bufferOlder()`，把当前页较早的已加载轮次移回事件源缓冲，React 卸载对应行；只释放当前页，不删数据，上滚到顶部会立即重新加载。自动收紧默认关，避免在用户没预期时改变页面。
- `content-visibility` 这类 CSS 只省离屏布局开销，**不减 DOM 节点数**；占位高度还会和宿主的滚动、分页锚点打架。所以整行离屏只作为实验模块（M3）默认关闭；代码块限高用不改变高度的滚动容器实现。
- 真能让节点变少的手段有四个：收紧当前会话旧轮次（官方窗口）、折叠长代码块（HOC）、软刷新（释放渲染树）、归档旧会话（换会话时不再挂载）。

体检页的「节点构成诊断」就是用来确认这件事的：总 DOM、顶层消息行与嵌套工具组行、`<pre>` 节点数、HOC 折叠数、平均每顶层行节点、最长 10 个顶层行、聊天行占比。

---

## 设置项

- **概览页 5 个单一开关**：
  - 长对话渲染减负（总开关，默认开）：一键启停侧栏离屏、挂机减负、聊天容器隔离、后台视频暂停、面板渲染隔离、内存提示、结构异常保护；关闭即停止注入并退回纯只读诊断。
  - 超长代码与 Diff 折叠（默认开）：统一控制代码块 HOC（`order: 90`）与 `diff`/`patch` 外层 HOC（`order: -10`），可调行数/字符阈值（15–500 行 / 800–50000 字符），支持全部折叠/展开；默认 ≥55 行或 ≥3000 字符，折叠态仅渲染前 12 行（最多 1600 字符）纯文本，展开恢复官方 Shiki/Diff。
  - 聊天顶栏快捷「收紧」按钮（默认开）：可调高 DOM 浮层警戒阈值（默认 12,000，范围 4,000–100,000）。
  - 侧边栏大会话体积标（默认开）：≥ `sessionWarnMB`（默认 5 MB）会话行尾显示体积标与悬停信息。
  - 空闲自动收紧旧轮次（默认关）：一轮结束、非流式、贴底且 DOM ≥ 阈值（默认 10,000，范围 3,000–100,000）时触发一次；不碰输入草稿。
- **实验与排障**（默认折叠）：行级离屏 M3（关闭/自动/手动，默认关；开启时显示 `dsh-smooth-stream` 冲突提示；验收模式 + 一键导出报告）、版本与技术详情（M3 四场景验收、G0 规则、LoAF、50 消息 / 2 轮窗口、自定义配置状态说明）。
- **归档页**：批量归档、工作区豁免增删、已归档会话、附件与缓存冷归档（范围/最小年龄/最小体积、预览、执行、搜索、还原）、大会话明细与勾选归档。
- **体检页**：内存占用、节点构成诊断（含 5 秒采样与 30 秒 LoAF）、数据健康检查、环境归因、存储与会话、性能对比快照、Markdown/JSON 诊断导出。

---

## 安全红线与克制

这个插件刻意没有做以下事情，用起来可以放心：

- **绝不修改 app.asar 文件**：不注入官方 bundle、不落盘打补丁，也不 `import` 官方内部模块。
- **绝不删除数据**：归档只做目录移动；还原是原位移回；索引损坏可以用 `archive/reconcile` 从磁盘重建；窗口收紧只把当前页较早的旧轮次移回事件源缓冲，数据仍在事件源/磁盘，上滚到顶部即时恢复。
- **聊天 DOM 零 JS 写入**：不包裹 `<pre>`、不插节点、不改类名、不写属性；长代码块折叠走官方 React HOC 插槽，由 React 自己渲染与卸载；窗口收紧走官方 `session.bufferOlder()`，由 React 自己卸载旧轮次行；M1/M3/M4 全部是纯 CSS 注入；绝不碰 scroller 的内联样式（尤其 `overflow-anchor`）。G0 只读守卫把普通滚动跳变降级为提示，只有锚点漂移、layout-shift、行数断崖、0 尺寸可见行、结构异常等强证据才停用对应模块；同会话连续 2 次熔断即冻结，绝不悄悄改坏页面。
- **无常驻轮询**：默认没有定时器轮询、没有网络心跳。常驻的只有：启用渲染优化时的 G0 只读事件采样（滚动 / layout-shift / 尺寸变化）与页面可见性监听；LoAF 采样只在手动开始后运行 30 秒；内存提示只在设置面板打开时采样；会话窗口收紧仅在面板打开时每秒刷新计数（关闭即停）；侧边栏体积标只在打开设置面板刷新时拉取 `sessions/sizes`（host 60 秒缓存，归档/还原后失效），不常驻轮询；自动收紧默认关、开启后只订阅会话状态；后台自动归档默认关，开启后每 30 分钟检查一次且只移动会话。
- **不碰你的凭据和配置**：只写 `$DSH_HOME/storages/dsh-light-guard/` 下插件自己的文件，不读写模型上下文、不改落盘日志。
- **不采集、不上传**：所有统计都在本地渲染进程内完成，没有远程上报。

---

## 已知边界

- 当前加载窗口内全量挂载是官方行为，插件不改；要减节点用窗口收紧（v1.4.0，官方 `bufferOlder()`）、长代码块折叠（HOC）、软刷新或归档。
- 窗口收紧只覆盖当前页较早的已加载轮次，不是清空全部历史；依赖 `session.bufferOlder()`，DSH 改动该接口时自动降级为不可用并显示原因；上滚到顶部会重新加载被移出的旧轮次（瞬时恢复，不丢数据）；自动收紧默认关，开启后不打断运行中的任务、不碰输入草稿。
- 长代码块折叠只覆盖普通围栏代码块；流式输出中的代码块、Math / Diff / 图表插件接管的代码块保持官方渲染；折叠态不显示行号与语法高亮（展开后恢复官方样式）。HOC 依赖 DSH 的 `conversation.chat.markdown.fence` 插槽契约，宿主改动该契约时会静默降级。
- 选择性离屏只省布局开销、不减少 DOM 节点数；M3 默认关、需在实验区 opt-in（自动/手动）并通过四场景验收；M1/M3/M4 依赖宿主 DOM 结构，DSH 升级后可能自动降级或熔断；代码块限高是纯 CSS 滚动容器，不改节点结构。
- `dsh-smooth-stream` 会在流式阶段改写消息 DOM，与行级离屏（M3）同开可能互相干扰；面板只做橙色提示，不自动改配置，建议将 M3 保持关闭。
- 归档只移动不删除，活跃会话有 10 分钟保护窗；是否活跃看文件 mtime，不看应用状态。
- 工作区豁免只影响归档预览/执行/自动归档，不阻止体检、体积标与手动查看；附件/缓存归档只覆盖三个安全根，不处理 `cache/antigravity-acp`、`sessions/` 或用户自行新增的目录；一个活跃文件被跳过时会在预览中列出，执行结果以 `skipped` 计数为准。
- 侧边栏体积标依赖官方 `sidebar.session.row.trailing` / `.hover` 插槽；宿主改动插槽契约时静默不显示，不影响其他功能。高 DOM 减负浮层只提供官方按钮点击、HOC 折叠与软刷新，不直接卸载 React 节点。
- 沙箱环境跑测试请用 `--test-isolation=none`，`node --test test/` 的 spawn 可能被限制。

---

## 开发与致谢

**来源与许可**：本项目是独立维护的社区项目，早期代码基线来自 [unifilitence/dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)（MIT）；自 v1.0.0 起版本线与功能独立演进，已超出基线范围：面向 DSH 0.3 的重构（移除 0.2 旧 API 补丁、重写 host 安全层、聊天区 JS 零写入、官方 Fence HOC 真减 DOM、官方 `session.bufferOlder()` 窗口收紧、渲染优化模块化手术式侵入 + 只读熔断）、并发扫描、宿主环境与高开销插件归因、可回滚归档、v1.6.0 的工作区豁免与附件/缓存可逆冷归档、官方侧栏插槽与设置图标适配等。存储目录沿用原命名，已有配置和归档索引无需迁移；原项目的 MIT 版权声明完整保留在 [LICENSE](LICENSE)。

**开发**：

```bash
node --check lib/client.js
node --check lib/index.js lib/archiver.js lib/assets-archiver.js lib/config-store.js lib/health.js lib/scanner.js
node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs test/v130-behavior.test.mjs test/v140-behavior.test.mjs test/v150-behavior.test.mjs test/v160-behavior.test.mjs
```

覆盖：host 路由（16 条路由、CSRF、限流、越界、索引白名单、归档回滚、只读健康对账、统一归档锁、工作区豁免、`sessions/sizes` 缓存与失效、附件/缓存归档与还原）、配置存取与阈值钳制、客户端生命周期与清理、Fence HOC 行为（折叠/展开/收起/预览截断/放行流式与图表）、窗口收紧（`bufferOlder()` 特性探测与全部门禁、自动收紧触发/防抖/退订、节点诊断不重复计数、LoAF 三段与 LongTask 回退）、v1.6.0 高 DOM 减负浮层与软刷新确认、工具组收起、侧栏体积标/悬浮、纯色设置图标、诊断报告导出、docs/locale/package 元数据、v1.6.1 设置页三页渲染冒烟回归、模块矩阵与 manifest 兼容性契约。发布包在 `release/dsh-qingzhou-1.6.1-dsh0.3.0-adapted.zip`；v1.6.1 与 v1.6.0 的实现与验证记录见 `CHANGELOG.md` 对应条目，历史版本记录见 `release/03-implementation-verification.md`。

**致谢**：

- dsh-light-guard 作者与贡献者：[unifilitence/dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)；
- 早期流窗口裁剪思路：[456erddgr/dsh-lag-guard](https://github.com/456erddgr/dsh-lag-guard)；
- 离屏渲染与媒体懒加载策略：[AlLHHH/dsh-perf-boost](https://github.com/AlLHHH/dsh-perf-boost)；
- 存储与缓存清理思路：[mrzhangkris/dsh-session-pruner](https://github.com/mrzhangkris/dsh-session-pruner)。

**AI 协作声明**：本项目的重构、DSH 0.3 适配、测试与文档由 AI 编码代理协作完成，关键改动经人工 review 并在 Windows 真机环境验证。

**License**：MIT，见 [LICENSE](LICENSE)。本项目是独立维护的社区项目（早期代码基线来自 dsh-light-guard），不是 DeepSeek 官方项目。
