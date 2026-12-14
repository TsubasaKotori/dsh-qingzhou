<div align="center">

<h3>轻舟（dsh-qingzhou）</h3>

<h4>专为 DeepSeek Harness 0.3+ 打造的零侵入性能诊断与可逆冷归档插件</h4>

`engines.dsh: >=0.3.0-alpha.1` · 纯外挂 · 只读优先 · 所有改动可关可退

<p>给 DSH 的聊天页减负：先量，再诊断，再动手。当前版本 v1.0.1，变更记录见 <a href="CHANGELOG.md">CHANGELOG.md</a>。</p>

</div>

---

## 能帮你做什么

- **给侧边栏瘦身**：把超龄或超大的历史会话安全移到冷归档目录，只移不删，需要时一键原位还原。10 分钟内活跃的会话会自动跳过，不会被误移。
- **揪出卡顿真凶**：点一下「立即体检」，只读看总 DOM、消息行数、平均每行节点、最长 10 行占比、聊天行占比，以及 5 秒长任务阻塞采样。再点「节点构成诊断」，确认到底是什么占着你的渲染树。
- **内存深度回收**：不干预官方 React 渲染，用软刷新释放前端内存；切到后台 45 秒后，自动停掉所有观察器与定时器，并清空 resource timing。
- **克制的前端优化**：媒体懒加载、后台视频暂停、面板渲染隔离、滚动让路、空闲动画暂停等，默认只开低风险项，每一项都能单独关闭。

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

## 相对上游 dsh-light-guard 的改动

### 移除 0.3 里不能用的旧东西

- 不再补丁 `SessionEventStream` 或客户端流式管道，流式窗口裁剪整段删除。
- 不再 `require()` 客户端内部模块。
- 不再对聊天 DOM 做任何写入：不包裹 `<pre>`、不插按钮、不写 `<img>` 属性、不改类名。代码里留了硬开关 `CHAT_DOM_WRITES_ENABLED = false`，需要时也只会是只读诊断。

### 诊断：先量清楚

- 节点构成：总 DOM、`[data-chat-flow-key]` 行数、平均每行节点、最长 10 行占比、聊天行占全页比例、最长行信息。
- Long Task：5 秒采样，给次数、总阻塞毫秒、最长一次；采完自动停。
- 内存提示：前端堆连续增长时只在面板上提示「建议软刷新」，不自动刷新。

### host 安全防线

- 变更类路由强制 `content-type` + `x-dsh-qingzhou` 头 + Origin 校验（防 CSRF）。
- 请求体按路由分档限流（配置 64KB / 归档 256KB / 其他 8KB），超限 413，流式读取。
- 路径 `realpath` 后做前缀校验，挡住 junction 和 `..`；`open-folder` 只允许 DSH 资产根内的真实目录。
- 归档索引逐字段白名单；新增 `POST /archive/reconcile`，从归档树重建丢失的索引。
- 归档、还原按「移动 → 写索引」的顺序执行，失败回滚，避免文件夹和索引对不上。
- 快照逐字段白名单、最多 20 条；错误信息脱敏，不把原始异常丢给前端。
- 路由共 11 条：`config`(GET/PUT/POST)、`scan`、`archive/list`、`archive/preview`、`archive/run`、`archive/restore`、`archive/sync-cache`、`archive/reconcile`、`open-folder`、`snapshot`、`reload`。

### 渲染优化（都能关）

| 开关 | 做什么 |
| --- | --- |
| 侧栏离屏 | 侧边栏会话行加 `content-visibility`，外加代码块阅读样式（限高、可展开）；不碰聊天 DOM |
| 挂机减负 | 暂停 spinner / loading 类动画，滚动改为瞬时 |
| 媒体懒加载 | 给聊天流里新出现的 `<img>` 补 `loading="lazy"` / `decoding="async"` |
| 视频暂停 | 页面隐藏时暂停所有 `<video>` |
| 面板渲染隔离 | 设置面板加 `contain: layout paint` |
| 空闲动画暂停 | 20 秒没交互就暂停面板内的非核心动画，一动就恢复 |
| 滚动让路 | 聊天滚动时暂停扫描，停止 200ms 后补一次 |
| 后台深度休眠 | 隐藏 45 秒后停掉观察器和定时器，并清空 resource timing |
| 内存提示 | 前端堆增长时提示软刷新 |
| 实验性：离屏跳过渲染 | 纯 CSS `content-visibility`，默认关；只作用于聊天消息行，不减少 DOM 节点数，有滚动跳动风险 |

### 界面

- 面板沿用上游骨架，三页结构没变；配色跟随 DSH 深浅色令牌（`--dsw-alias-*`），不硬编码颜色。
- 没有依赖官方组件库。

### 数据兼容

- 配置和归档索引继续放在 `$DSH_HOME/storages/dsh-light-guard/`，从上游升级不用迁移。
- 配置读取走白名单重建，未知字段丢弃、数值钳制，旧配置能直接加载。

---

## 聊天页的节点为什么多

DSH 0.3 的对话消息是**全量挂载**的，没有虚拟滚动。虚拟化只用在左侧轮次轨道和分页锚点上。切会话之后，历史消息的节点还在 DOM 里。

由此有两件事要说清楚：

- `content-visibility` 这类 CSS 只省离屏布局开销，**不减 DOM 节点数**；占位高度还会和宿主的滚动、分页锚点打架，滚动时容易跳。它只做成默认关闭的实验开关，附风险声明。
- 真能让节点变少的手段只有两个：软刷新（释放渲染树），或者归档旧会话（换会话时不再挂载）。

体检页的「节点构成诊断」就是用来确认这件事的：总 DOM、行数、平均每行节点、最长 10 行、聊天行占比。

---

## 设置项

- **快捷开关**：离屏渲染（侧边栏会话行离屏 + 代码块阅读样式，不碰聊天 DOM）、挂机减负（暂停 spinner 类动画、滚动改为瞬时）。「重度长会话」预设会同时开这两项。
- **高级与实验性设置**（默认折叠）：实验性离屏跳过渲染开关（默认关，附风险提示）、媒体懒加载、后台视频暂停、面板渲染隔离、空闲动画暂停、流式输出降级、会话切换静默、内存提示、代码块限高。都能逐项关、即时生效。

---

## 安全红线与克制

这个插件刻意没有做以下事情，用起来可以放心：

- **绝不修改 app.asar**：不注入官方 bundle、不打补丁、不 require 客户端内部模块。
- **绝不删除数据**：归档只做目录移动；还原是原位移回；索引损坏可以用 `archive/reconcile` 从磁盘重建。
- **零常驻后台轮询**：默认 0 个常驻定时器，不做网络心跳；所有采样只在打开面板时按需进行，关闭面板或切到后台即回收。
- **不碰聊天 DOM**：不包裹 `<pre>`、不插按钮、不改类名和属性、不写 `<img>`。行级 `content-visibility` 明确不做——官方聊天消息是全量挂载的，占位高度会和滚动锚点冲突。
- **不碰你的凭据和配置**：只写 `$DSH_HOME/storages/dsh-light-guard/` 下插件自己的文件，不读写模型上下文、不改落盘日志。
- **不采集、不上传**：所有统计都在本地渲染进程内完成，没有远程上报。

---

## 已知边界

- 消息全量挂载是官方行为，插件不改；要减节点只能软刷新或归档。
- 离屏实验开关不减少 DOM 节点数，只降布局开销；有滚动跳动风险，默认关。
- 归档只移动不删除，活跃会话有 10 分钟保护窗；是否活跃看文件 mtime，不看应用状态。
- 沙箱环境跑测试请用 `--test-isolation=none`，`node --test test/` 的 spawn 可能被限制。

---

## 开发与致谢

**来源与许可**：本项目衍生自 [unifilitence/dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)（MIT），现作为独立项目维护。面向 DSH 0.3 的重构包括：移除 0.2 的旧 API 补丁、重写 host 安全层、聊天区默认零写入，包名与命令改为 `dsh-qingzhou`。存储目录沿用上游命名，已有配置和归档索引无需迁移；原项目的 MIT 版权声明完整保留在 [LICENSE](LICENSE)。

**开发**：

```bash
node --check lib/client.js
node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs
```

覆盖：host 路由（CSRF、限流、越界、索引白名单、归档回滚）、配置存取与预设、客户端生命周期与清理、manifest 兼容性契约。发布包在 `dsh-light-guard-review/dsh-qingzhou-1.0.1-dsh0.3.0-adapted.zip`，实施记录在 `dsh-light-guard-review/03-implementation-verification.md`。

**致谢**：

- 上游作者与贡献者：[unifilitence/dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)；
- 早期流窗口裁剪思路：[456erddgr/dsh-lag-guard](https://github.com/456erddgr/dsh-lag-guard)；
- 离屏渲染与媒体懒加载策略：[AlLHHH/dsh-perf-boost](https://github.com/AlLHHH/dsh-perf-boost)；
- 存储与缓存清理思路：[mrzhangkris/dsh-session-pruner](https://github.com/mrzhangkris/dsh-session-pruner)。

**AI 协作声明**：本项目的重构、DSH 0.3 适配、测试与文档由 AI 编码代理协作完成，关键改动经人工 review 并在 Windows 真机环境验证。

**License**：MIT，见 [LICENSE](LICENSE)。本项目是独立维护的社区项目（最初衍生自 dsh-light-guard），不是 DeepSeek 官方项目。
