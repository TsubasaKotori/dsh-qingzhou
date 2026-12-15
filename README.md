<div align="center">

<h3>轻舟（dsh-qingzhou）</h3>

<h4>为 DeepSeek Harness 打造的可回滚性能优化与可逆冷归档插件</h4>

`engines.dsh: >=0.3.0-alpha.1 <0.4.0-0`（已验证线，随 DSH 新版本适配更新） · 纯外挂 · 只读诊断优先 · 侵入优化全部可关可退

<p>给 DSH 的聊天页减负：先量，再诊断，再动手。当前版本 v1.2.1，变更记录见 <a href="CHANGELOG.md">CHANGELOG.md</a>。</p>

</div>

---

## 能帮你做什么

- **给侧边栏瘦身**：把超龄或超大的历史会话安全移到冷归档目录，只移不删，需要时一键原位还原。10 分钟内活跃的会话会自动跳过，不会被误移。
- **揪出卡顿真凶**：点一下「立即体检」，只读看总 DOM、消息行数、平均每行节点、最长 10 行占比、聊天行占比，以及 5 秒长任务阻塞采样。再点「节点构成诊断」，确认到底是什么占着你的渲染树。
- **内存深度回收**：不干预官方 React 渲染，用软刷新释放前端内存；切到后台 45 秒后，自动停掉所有观察器与定时器，并清空 resource timing。
- **可回滚的前端优化**：默认只开低风险项；侵入渲染拆成独立模块（M1 代码块限高、M2 工具步骤组离屏、M3 行级离屏实验、M4 容器 containment），每个模块独立开关、独立只读探测、独立熔断与清理，出现异常自动停用并提示，一键全关即回到纯只读诊断。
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

升级说明：客户端改动点面板上的「↻ 软刷新前端界面」或 `Ctrl+R` 即可生效；host 改动（路由、配置白名单）需要重启 DSH。

卸载（不会删除归档会话、配置和归档索引）：

```bash
dsh plugin remove dsh-qingzhou
```

---

## 场景预设

设置页第一页有四套预设，点选即生效；「当前生效」只在字段与预设完全一致时显示，手动改下面的开关后会标记「自定义配置」，点任意预设卡片可一键切回。

- **轻量无感**：只开侧栏离屏与手动归档，挂机减负、大会话提醒、运行时长提醒全部关闭，归档门槛 30 天。适合日常聊天、不想被打扰的人。
- **重度长会话**：侧栏离屏、挂机减负、大会话提醒、运行时长提醒全开，单条工具输出上限收紧到 48KB，归档门槛 30 天。适合长时间跑 Agent、工具调用多的人。
- **海量历史档**：侧栏离屏和大会话提醒开启，挂机减负与运行时长提醒关闭，归档门槛收紧到 14 天。适合历史会话上千条、主要想清理侧边栏的人。
- **插件排查档**：侧栏离屏、大会话提醒、运行时长提醒开启，大会话预警阈值降到 3MB，归档门槛 30 天。适合怀疑卡顿来自插件或内存、需要更敏感诊断数据的人。

---

## 与 dsh-light-guard 基线的差异（独立维护）

### 移除 0.3 里不能用的旧东西

- 不再补丁 `SessionEventStream` 或客户端流式管道，流式窗口裁剪整段删除。
- 不再 `require()` 客户端内部模块。
- 不再对聊天 DOM 做任何 JS 写入：不包裹 `<pre>`、不插按钮、不改类名、不写 DOM 属性。渲染优化只走纯 CSS 注入（`content-visibility` / 代码块限高），并挂在一个总开关下；代码里仍保留硬开关 `CHAT_DOM_WRITES_ENABLED = false`。

### 诊断：先量清楚

- 节点构成：总 DOM、`[data-chat-flow-key]` 行数、平均每行节点、最长 10 行占比、聊天行占全页比例、最长行信息。
- 步骤组核验：只读统计 `[data-step-process]` 组数、非分组行数与分页锚点数量，并探测 `content-visibility` 支持；不满足时对应侵入模块自动降级。
- Long Task：5 秒采样，给次数、总阻塞毫秒、最长一次；采完自动停。
- 内存提示：前端堆连续增长时只在面板上提示「建议软刷新」，不自动刷新。

### host 安全防线

- 变更类路由强制 `content-type` + `x-dsh-qingzhou` 头 + Origin 校验（防 CSRF）。
- 请求体按路由分档限流（配置 64KB / 归档 256KB / 其他 8KB），超限 413，流式读取。
- 路径 `realpath` 后做前缀校验，挡住 junction 和 `..`；`open-folder` 只允许 DSH 资产根内的真实目录。
- 归档索引逐字段白名单；新增 `POST /archive/reconcile`，从归档树重建丢失的索引。
- 归档、还原按「移动 → 写索引」的顺序执行，失败回滚，避免文件夹和索引对不上。
- 快照逐字段白名单、最多 20 条；错误信息脱敏，不把原始异常丢给前端。
- 路由共 12 条：`config`(GET/PUT/POST)、`scan`、`health`（v1.2.0 只读对账）、`archive/list`、`archive/preview`、`archive/run`、`archive/restore`、`archive/sync-cache`、`archive/reconcile`、`open-folder`、`snapshot`、`reload`。

### 渲染优化（都能关）

| 开关 | 做什么 |
| --- | --- |
| 侧栏离屏 | 侧边栏会话行加 `content-visibility`；不碰聊天 DOM |
| 代码块限高（纯 CSS） | 聊天消息里的 `<pre>` 限高 280px + 内部滚动 + `contain: layout style`；不包裹节点、不插按钮，默认开 |
| 挂机减负 | 暂停 spinner / loading 类动画，滚动改为瞬时 |
| 媒体懒加载 | 给聊天流里新出现的 `<img>` 补 `loading="lazy"` / `decoding="async"` |
| 视频暂停 | 页面隐藏时暂停所有 `<video>` |
| 面板渲染隔离 | 设置面板加 `contain: layout paint` |
| 空闲动画暂停 | 20 秒没交互就暂停面板内的非核心动画，一动就恢复 |
| 滚动让路 | 聊天滚动时暂停扫描，停止 200ms 后补一次 |
| 后台深度休眠 | 隐藏 45 秒后停掉观察器和定时器，并清空 resource timing |
| 内存提示 | 前端堆增长时提示软刷新 |
| M2 工具步骤组离屏 | 仅 `[data-step-process]:not([hidden]):not([data-chat-paging-anchor])` 加 `content-visibility` 与 `contain-intrinsic-size: auto 48px`，选择器显式排除分页锚点、隐藏组、流式/运行中；默认开，独立熔断 |
| M3 行级离屏（实验，v1.2.0 修正） | 与宿主二分查找一致的直接子代选择器，排除 group 行、分页锚点、流式/运行行、`[data-chat-motion]` 过渡行与末尾 3 行；`contain-intrinsic-size: auto 240px`；默认 **off**，可选「自动（长会话，≥120 行）」或「手动（实验性）」；内置验收模式（只读埋点 + 一键导出报告），四场景回传前不翻默认；与 M2 互斥 |
| M4 聊天容器 containment | 聊天流容器 `contain: layout style`，步骤组正文 `contain: layout paint`；纯 CSS，默认开 |
| M6 媒体懒加载 / 视频暂停（v1.2.0） | 聊天流内 `<img>` 补 `loading="lazy"`/`decoding="async"`，用 `WeakMap` 记录原值并在卸载时精确还原；页面隐藏时暂停聊天区 `<video>`。默认开 |
| M7 流式视图降级（v1.2.0） | 只读探测 `:has()` 与 `[data-chat-running]`，探测通过才注入，降低非活动行的 transition/animation/will-change；Tier1 默认开，Tier2（`backdrop-filter`/`filter` 降级）默认关 |
| M5 数据窗口钳制（实验原型，v1.2.0） | 默认 **关**；`dsh.client.external` 声明后懒加载 `@deepseek-ai/dsh-api-session-controller`，把首页窗口 `maxMessages` 钳到 120，失败/卸载即 `delete` 还原。**需重装插件并重启 DSH 才生效**；开启后更早消息不再上翻加载 |
| 结构异常自动禁用（G0） | 滚动跳变只记录为「提示（未熔断）」并触发 A/B 对照实验，任何模块不因单次跳变熔断；排除用户输入、切会话稳定期、分页/历史加载、流式、面板开关与 `overflow-anchor: none` 补偿。强证据才熔断：锚点漂移 >2px、单次 layout-shift ≥0.05 或 1 秒累计 >0.1、行数断崖（≥20 掉到 <50%）、可见锚点 0 尺寸、注入后 4 秒行全消失；同会话连续 2 次熔断即冻结，需手动重新启用（全局面仅一个入口）；归因优先级 M3 > M2 > M4 > M7 |

### 界面

- 面板沿用 dsh-light-guard 的界面骨架，三页结构没变；配色跟随 DSH 深浅色令牌（`--dsw-alias-*`），不硬编码颜色。
- 没有依赖官方组件库。

### 数据兼容

- 配置和归档索引继续放在 `$DSH_HOME/storages/dsh-light-guard/`，从 dsh-light-guard 升级不用迁移。
- 配置读取走白名单重建，未知字段丢弃、数值钳制，旧配置能直接加载。

---

## 聊天页的节点为什么多

DSH 0.3 的对话消息是**全量挂载**的，没有虚拟滚动。虚拟化只用在左侧轮次轨道和分页锚点上。切会话之后，历史消息的节点还在 DOM 里。

由此有两件事要说清楚：

- `content-visibility` 这类 CSS 只省离屏布局开销，**不减 DOM 节点数**；占位高度还会和宿主的滚动、分页锚点打架。所以整行离屏只作为实验模块（M3）默认关闭；工具步骤组（M2）在排除分页锚点、流式和末尾行后默认开启；代码块限高用不改变高度的滚动容器实现。
- 真能让节点变少的手段只有两个：软刷新（释放渲染树），或者归档旧会话（换会话时不再挂载）。

体检页的「节点构成诊断」就是用来确认这件事的：总 DOM、行数、平均每行节点、最长 10 行、聊天行占比。

---

## 设置项

- **快捷开关**：侧栏离屏（侧边栏会话行离屏）、挂机减负（暂停 spinner 类动画、滚动改为瞬时）。「重度长会话」预设会同时开这两项。
- **高级与实验性设置**（默认折叠）：实验性渲染优化组（总开关 / M1 代码块纯 CSS 限高（默认开）/ M2 工具步骤组离屏（默认开）/ M3 行级离屏（默认关；自动或手动 opt-in + 验收模式与一键导出）/ M4 聊天容器 containment（默认开）/ M5 数据窗口钳制原型（默认关，需重装生效）/ M6 媒体懒加载与视频暂停（默认开）/ M7 Tier1 流式视图降级（默认开，Tier2 默认关）/ 结构异常自动禁用（G0，默认开））、媒体懒加载、后台视频暂停、面板渲染隔离、空闲动画暂停、流式输出降级、会话切换静默、内存提示。都能逐项关、即时生效；M2 与 M3 互斥；任一模块触发熔断会自动停用该模块并在面板提示，可手动重新启用；总开关一键全关 M1-M7。
- **数据健康检查**：体检页「数据健康检查（只读）」卡片，一键对账索引/目录/proj-cache/配置；结果只展示，修复仍走显式操作（归档预览、`archive/reconcile` 等）。

---

## 安全红线与克制

这个插件刻意没有做以下事情，用起来可以放心：

- **绝不修改 app.asar 文件**：不注入官方 bundle、不落盘打补丁。M5 是实验原型：仅在内存中 patch 官方 client 模块的 `SessionEventStream.prototype.open`，声明了 `dsh.client.external`、默认关、失败即静默降级、卸载 `delete` 还原；M6 对 `<img>` 的写入全部记录原值并在卸载时精确还原。
- **绝不删除数据**：归档只做目录移动；还原是原位移回；索引损坏可以用 `archive/reconcile` 从磁盘重建。
- **零常驻后台轮询**：默认 0 个常驻定时器，不做网络心跳；所有采样只在打开面板时按需进行，关闭面板或切到后台即回收。
- **聊天 DOM 写入面被压到最小**：不包裹 `<pre>`、不插节点、不改类名；唯一的聊天属性写入是 M6 给 `<img>` 补 `loading`/`decoding`（记录原值、可精确还原）。M1/M2/M3/M4/M7 全部是纯 CSS 注入；绝不碰 scroller 的内联样式（尤其 `overflow-anchor`）。G0 只读守卫把滚动跳变降级为提示（并做 A/B 对照实验），只有锚点漂移、layout-shift、行数断崖、0 尺寸锚点、结构异常等强证据才停用对应模块；同会话连续 2 次熔断即冻结，绝不悄悄改坏页面。
- **不碰你的凭据和配置**：只写 `$DSH_HOME/storages/dsh-light-guard/` 下插件自己的文件，不读写模型上下文、不改落盘日志。
- **不采集、不上传**：所有统计都在本地渲染进程内完成，没有远程上报。

---

## 已知边界

- 消息全量挂载是官方行为，插件不改；要减节点只能软刷新或归档。
- 选择性离屏只省布局开销、不减少 DOM 节点数；M2 默认开（已排除分页锚点与流式行），M3 默认关、需在实验区 opt-in（自动/手动）并通过四场景验收；两者都依赖宿主 DOM 结构，DSH 升级后可能自动降级或熔断；代码块限高是纯 CSS 滚动容器，不改节点结构。
- M5 是实验原型：开启后首页窗口被钳制到 120 条，更早消息不再上翻加载；仅在声明 `dsh.client.external` 的重装/重启后生效，模块缺失或不兼容时面板显示「不可用」并保持关闭。
- 归档只移动不删除，活跃会话有 10 分钟保护窗；是否活跃看文件 mtime，不看应用状态。
- 沙箱环境跑测试请用 `--test-isolation=none`，`node --test test/` 的 spawn 可能被限制。

---

## 开发与致谢

**来源与许可**：本项目是独立维护的社区项目，早期代码基线来自 [unifilitence/dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)（MIT）；自 v1.0.0 起版本线与功能独立演进，已超出基线范围：面向 DSH 0.3 的重构（移除 0.2 旧 API 补丁、重写 host 安全层、聊天区 JS 零写入、渲染优化模块化手术式侵入 + 只读熔断）、并发扫描、宿主环境与高开销插件归因、可回滚归档等。存储目录沿用原命名，已有配置和归档索引无需迁移；原项目的 MIT 版权声明完整保留在 [LICENSE](LICENSE)。

**开发**：

```bash
node --check lib/client.js
node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs
```

覆盖：host 路由（CSRF、限流、越界、索引白名单、归档回滚、只读健康对账）、配置存取与预设、客户端生命周期与清理、模块矩阵与 M5 外部声明、manifest 兼容性契约。发布包在 `release/dsh-qingzhou-1.2.0-dsh0.3.0-adapted.zip`，实施记录在 `release/03-implementation-verification.md`。

**致谢**：

- dsh-light-guard 作者与贡献者：[unifilitence/dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)；
- 早期流窗口裁剪思路：[456erddgr/dsh-lag-guard](https://github.com/456erddgr/dsh-lag-guard)；
- 离屏渲染与媒体懒加载策略：[AlLHHH/dsh-perf-boost](https://github.com/AlLHHH/dsh-perf-boost)；
- 存储与缓存清理思路：[mrzhangkris/dsh-session-pruner](https://github.com/mrzhangkris/dsh-session-pruner)。

**AI 协作声明**：本项目的重构、DSH 0.3 适配、测试与文档由 AI 编码代理协作完成，关键改动经人工 review 并在 Windows 真机环境验证。

**License**：MIT，见 [LICENSE](LICENSE)。本项目是独立维护的社区项目（早期代码基线来自 dsh-light-guard），不是 DeepSeek 官方项目。
