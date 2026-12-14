# 轻舟（dsh-qingzhou）

> **本仓库是 fork**：`dsh-qingzhou`（轻舟）衍生自 [unifilitence/dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)（轻量护航），目标是为 DSH 0.3.x 做长期维护：保留原有全部能力（性能体检、可逆会话冷归档、纯 CSS 离屏优化），并叠加 **DSH 0.3.0-alpha.1 适配、P0 安全加固与界面文案精简**。功能基线对应上游 `v0.9.4`；本仓库自 `v1.0.0` 起独立按 SemVer 发布（旧的上游版本号见 [CHANGELOG](./CHANGELOG.md)）。

**让 DeepSeek Harness（DSH 0.3.x，已验证 `0.3.0-alpha.1`）在重度堆积场景下保持轻盈：零后台轮询的轻舟、官方 API 可逆会话冷归档与按需存储体检插件。**

*Qingzhou: zero-polling lightweight performance guard, reversible session cold-archiver with title search, and on-demand storage doctor for DeepSeek Harness (DSH 0.3.x, validated on 0.3.0-alpha.1). Fork of dsh-light-guard.*

---

## ⚡ 10 秒速览（不想看原理直接看这里）

### 它能帮你做什么
- **给侧边栏瘦身（只移不删）**：把超龄/超大历史会话安全移到冷归档目录，支持**按标题离线搜索**并随时**一键原位还原**。
- **给超长会话减负**：纯 CSS 离屏跳过渲染 + 挂机减负模式，**不改原始日志、不改模型上下文**。
- **一键揪出卡顿元凶 + 前后端内存归因**：点一下「立即体检」即可区分压力来自**前端 Chromium 渲染进程**还是**后端 Node 宿主进程**，并给出客观操作建议（压力在前台可一键**软刷新前端界面、不中断后台任务**；压力在后端则明确提示择机重启），同时扫出爆棚的会话与插件存储目录，支持**一键打开文件夹**和**插件前后对比快照（Δ）**。
- **零后台负担 + 互不连累**：平时 0 定时器、0 rAF 循环、0 报错心跳；装了 `dsh-lag-guard` 时自动避让共存；顶层启动注册带幂等保护与异步错误隔离，绝不因重复执行连累同批其他插件。
- **实验性功能（默认关闭）**：按需开启代码块限高与隔离（`<pre>` 限高 280px + `contain: content`），以及 30 秒按需 LoAF 卡顿脚本归因采样器。

### 安装（安装后重启一次 DSH，打开「设置 → 轻舟」）

```bash
# 从 GitHub 安装（当前推荐；把 TsubasaKotori 换成你的 GitHub 用户名）
dsh plugin --profile desktop add github:TsubasaKotori/dsh-qingzhou

# 发布到 npm 后也可直接按包名安装
# dsh plugin --profile desktop add dsh-qingzhou

# Web 版把 desktop 换成 web 即可
dsh plugin --profile web add github:TsubasaKotori/dsh-qingzhou
```

### 界面预览（v0.8.3 性能座舱 UI；v0.9.3 文案精简）

| 概览与 2×2 场景预设 | 按需体检与前后 Δ 快照 |
|---|---|
| ![概览与预设](./docs/screenshots/cockpit-overview.png) | ![体检与快照](./docs/screenshots/cockpit-doctor.png) |

### 难决定怎么选？4 套一键预设对号入座

装完进 **设置 → 轻舟**，不用纠结一堆参数，按你的日常习惯点一个按钮就行：

| 如果你的情况是…… | 推荐预设 | 开启了什么 |
|---|---|---|
| **只想稳稳轻一点，不想动任何消息流** | **轻量无感** | 纯 CSS 离屏跳过 + 按需体检 + 手动冷归档（零数据流干预） |
| **经常跑长任务 / 多轮工具调用 / 装了长上下文插件** | **重度长会话**（默认） | CSS 离屏 + 挂机减负 + 长驻提醒（归档默认保守 30 天） |
| **用了很久，侧边栏堆了几百上千条旧对话** | **海量历史档** | 侧重 **14 天+** 历史会话一键冷归档 + 标题离线搜索 + CSS 离屏 |
| **装了十几个插件，不知道到底是谁把界面拖卡了** | **插件排查档** | 侧重存储小文件膨胀体检 + 插件前后性能对比快照（自动算 Δ） |

### 实测效果（历史数据：`v0.7.x` 流瘦身版，隔离 DSH `0.2.2`，打开同一条 23.5 MB 真实长会话）

| 指标 | 纯 `0.2.2` 基线 | + `dsh-light-guard` (`heavy`) | 变化 |
|---|---:|---:|---:|
| 页面 DOM 节点数 | 10,711 | **4,917** | **-54.1%** |
| CDP 总节点数 | 16,231 | **7,450** | **-54.1%** |
| JS 堆内存 (JSHeapUsed) | 62.4 MB | **39.5 MB** | **-36.7%** |
| 打开阶段主线程 Long Task 总阻塞 | 566 ms（最长 431 ms） | **287 ms（最长 215 ms）** | **-49.3%** |
| 控制台报错数 | 0 | **0** | **0** |

> `v0.8.0` 起为适配 DSH `0.3.0-alpha.1` 已下线跨版本不稳定的流瘦身，上表为 `v0.7.x` 历史实测；当前版本长会话收益主要来自会话冷归档与纯 CSS 离屏优化。

> `v0.8.1` 补充三项（前两项默认关闭）：**可选自动归档**（后台每 30 分钟检查闲置会话，只移不删、10 分钟活跃保护）、**单会话过大预警**（按 `sessionWarnMB` 阈值在概览页提示并可一键跳转冷归档）、**切后台暂停采样**（页面隐藏时立即停止插件自身的 LoAF 采样）。

> `v0.8.2` 修复 DSH `0.3.0-alpha.1` **深色模式「白底白字」**：主按钮/选中页签/「当前生效」标签改用宿主语义色（`--dsw-alias-button-primary-fill`、`--dsw-alias-label-primary-foreground`、`--dsw-alias-bg-layer-3`、`--dsw-alias-state-business-primary`），亮色与暗色主题均保持可读对比度。

> `v0.8.3` 新增**大会话明细清单**：概览页预警条下方逐条列出超过阈值的会话（标题 / 工作区 / 闲置天数 / 体积），可勾选、全选或清空后只归档选中的那几个（只移不删，10 分钟活跃保护，失败原因汇总提示），归档后可在「冷归档库」一键还原。

> `v0.9.0` **设置页改为官方 DSH 设置页风格**：直接复用宿主官方组件库 `@deepseek-ai/dsh-client-ui-primitives`（Button / Switch / Input / SegmentedControl / Tag 等）与 `--dsw-alias-*` 设计 token，页面结构对齐官方设置页（标题、分组、0.5px 描边卡片、16px 分隔行），亮色/暗色主题自动适配，与官方页面观感一致；同时落实 `01-security-audit-and-fix-plan.md` 全部 P0 安全项（归档活跃判定改为文件级 mtime、归档/还原顺序与失败回滚、`/archive/reconcile` 索引重建、请求体流式限长、变更路由 CSRF/Origin/Content-Type 校验、realpath symlink 防逃逸、索引白名单、快照与客户端响应校验、移除全局调试暴露、请求 30s 超时）。功能与中文文案保持完全一致；官方组件不可用时自动回退到内置控件。

> `v0.9.1` **设置页信息收纳重构**：4 张预设大卡折叠为「当前预设：X［更换］」+ 官方弹窗（Esc 关闭、焦点回填）；页面只保留「高频操作」（离屏跳过渲染 / 挂机减负模式两个开关）与折叠的「高级与实验性设置（仅供排障与调优）」；归因采样、后端热重载降为折叠区底部居中 ghost 文字按钮（免责声明进 hover title）；体检 / 冷归档页同步压缩为 caption + 折叠；逻辑、11 条 API 与 P0 安全加固零改动。

> `v0.9.2` **界面回退到 v0.8.3 性能座舱**（用户偏好）：健康仪表盘 + 2×2 场景预设 + 实测效果卡 + 分段页签 + 大会话内联勾选清单全部恢复；v0.9.0 的 host P0 安全加固与客户端最小安全层（变更头 / 30s 超时 / 移除全局调试面）保留不变。v0.9.1 的官方化界面仍保留在历史 zip 中，可随时切回。

> `v0.9.3` **文案瘦身**：在不改动 v0.8.3 布局与功能的前提下，精简全部界面文案——去掉预设卡长解释、技术术语（流瘦身 / 归因 / LoAF / 幽灵缓存等）与重复免责声明，页面标题、按钮、提示与建议压到 1–2 句；功能与安全层零改动。

> `v0.9.4` **移除重复的「高级参数」折叠区**：旧流瘦身参数已在 0.3 停止生效，其中唯一保留的「归档早于(天)」与「归档」页签同名设置重复，因此整块删除；归档天数统一在「归档」页签设置。

> `v1.0.0` **fork 首个版本**：包名/显示名改为 `dsh-qingzhou`（轻舟），API 路由前缀改为 `/api/dsh-qingzhou/*`，版本号由 `0.9.4` 升至 `1.0.0`；`engines.dsh` 收紧为 `>=0.3.0-alpha.1 <0.4.0-0`；功能与上游 `v0.9.4` 一致；存储目录沿用 `storages/dsh-light-guard/` 以兼容既有配置与归档索引。

> `v1.1.0` **通用前端性能机制**（不依赖特定机器，即插即用）：① 自动发现 `[role="main"]` 下的聊天滚动容器并注入容器级 `content-visibility: auto; contain-intrinsic-size: auto 200px`（`ctx.effect` 托管，卸载/关闭开关即清理）；② 所有 DOM 观察器回调统一 800ms 防抖、longtask 采样合并为 500ms 一次，流式输出时不抢主线程；③ 页面隐藏或设置面板关闭时立刻暂停全部采样定时器，恢复可见/重开面板后按剩余时长继续。默认开启、无后台常驻轮询。

> `v1.2.0` **行级离屏 + 滚动让路 + 深度休眠 + 代码块阅读器**：① 对 `[data-chat-flow-key]` 行做行级离屏（96px 预估高度），**流式行只加 `contain: layout`、绝不加 `content-visibility`**；② 滚动期间完全暂停 DOM 扫描与节点统计，滚动停止 200ms 后补算一次；③ 页面隐藏 45s 后断开全部观察器并清空 `performance` 资源计时，恢复可见时按需重建；④ 长代码块限高 280px 并加渐变遮罩 + 「展开代码」按钮（可内部滚动，流式检测 600ms 防抖）。以上全部经 `ctx.effect` 注册、卸载时完整清理，零新增 host 路由与后台轮询。

> `v1.2.1` **修复**：代码块阅读器底部圆角被裁平 —— `<pre>` 限高改用 `contain: layout style`（去掉会裁直角的 paint containment），渐变遮罩向上读取宿主真实底部圆角并同步，展开/收起行为不变。

> `v1.2.2` **修复**：快速上滑后 AI 回复整段消失 —— DSH 0.3 的聊天列表是虚拟滚动（`@tanstack/react-virtual`），给虚拟行加 `content-visibility`/`contain-intrinsic-size` 的 96px 占位会污染虚拟器实测尺寸缓存、破坏快速滚动时的偏移与锚点，因此**移除行级离屏**，只保留旧类清理；滚动让路、45s 深度休眠、代码块阅读器（含圆角修复）不变。
>
> `v1.3.0` **通用性能套件（借鉴社区插件 + 自研）**：① 图片 `loading="lazy"`/`decoding="async"`，页面隐藏时暂停全部 `<video>`；② 设置面板根节点 `contain: layout paint`（刻意不用 `strict`，size containment 会让自动高度塌陷），面板内数据更新不触发聊天区重排；③ 20s 无交互暂停面板非核心动画（仅 CSS，绝不劫持宿主 rAF）；④ 流式输出时给聊天容器加 `data-dsh-qingzhou-streaming` 标记，仅降低重绘开销大的内联样式，结束 1s 防抖移除；⑤ 会话切换后 600ms 静默窗口内不扫描 DOM，优先首屏；⑥ 面板内 `performance.memory` 连续增长时低调提示「建议软刷新」，不自动刷新。六项全部为独立开关（「高级与实验性设置」内逐项可关），`ctx.effect` 托管、卸载全清理、不兼容静默降级。

---

## 🔍 为什么 DSH 会越来越卡？（卡顿原理拆解）

如果你好奇“电脑 CPU/内存明明还很空，为什么 DSH 界面却越来越涩”，通常不是硬件不够，而是以下 **三层原因叠加**：

1. **历史会话堆积撑爆侧边栏（DOM 膨胀）**
   - DSH 会把所有历史会话保存在 `$DSH_HOME/sessions/` 下；当会话积累到上千条时，侧边栏全量铺进 DOM 会撑出数万乃至十万级节点，打开侧栏或切换会话时样式重算和布局开销剧增。
2. **单条超长会话的首帧与重排瓶颈**
   - 打开会话时前端默认一次拉取高达 `maxMessages: 500` 条历史；
   - 聊天列表按“轮次（turn）”切分虚拟滚动，但 Agent 干重活时单轮 turn 内可能塞进几百次工具调用和几 MB 输出，按 turn 虚拟化随之失效；
   - 视图重建时还会反复对 `request/header.tools`（数百个工具的完整 JSON schema）做 `JSON.stringify` 对比，制造大量主线程阻塞和 GC 压力；
   - 后端访问超大 `.jsonl.zstd` 日志时也需要解码整份历史。
3. **第三方插件叠加与存储膨胀**
   - 部分统计/记忆类插件会在 `$DSH_HOME/storages/` 下积累数万个小文件或高频整包重写数 MB 的 JSON；
   - 像 `billion-context` 这类长上下文插件让模型侧能把一条会话续聊几百轮，但官方前端外壳扛不住同步膨胀的 DOM——**模型撑得住，前端先被拖垮**。

---

## 🛠️ 我们针对性地做了什么

针对上面三层原因，本插件在**不碰核心源码**的前提下做三层精准补位：

| 根因层 | 我们的针对性做法 | 作用范围 |
|---|---|---|
| **侧边栏会话堆积** | **可逆会话冷热归档**：将超龄/超大历史会话移至 `$DSH_HOME/sessions-archive/`，并从 `session_projcache` 读取可读标题建立离线索引，随时可搜标题一键还原 | 侧边栏立减 80%–95% 节点，几乎不受 DSH 版本升级影响 |
| **超长会话首帧与重排** | **纯 CSS 离屏跳过 + 挂机减负**：限制超长 `<pre>` 高度并隔离渲染、侧边栏会话行离屏估算、滚动让路与后台休眠；聊天行本身由 DSH 0.3 虚拟列表负责（v1.2.2 起不再对虚拟行做离屏）；`v0.8.0` 起不再补丁 `SessionEventStream`，避免跨版本失效；`v1.3.0` 另加媒体懒加载、面板渲染隔离、流式输出降级与会话切换静默（默认开启、可逐项关闭） | 仅优化前端显示，**不改落盘日志、不改模型上下文** |
| **插件存储膨胀与未知卡顿** | **零轮询按需体检 + 前后对比快照**：仅在点开面板时只读扫描 `sessions/`、`storages/` 与大附件目录，标红异常并提供「打开目录」与前后快照 Δ 对比 | 让“谁在拖慢 DSH”一目了然，且平时零后台开销 |

---

## 🚧 我们刻意没有做什么（以及为什么这么取舍）

好插件不只看做了什么，更看**克制地不做什么**：

1. **没有修改 `app.asar` 或强行魔改 React 内部虚拟滚动**
   - **考虑**：DSH 仍在高频迭代（0.2.x → 0.3.0-alpha.1），硬改内部组件或打 `app.asar` 补丁一升级就会失效，甚至触发 Fatal Recovery 导致配置重置。彻底的细粒度事件虚拟化与后端增量尾读应由官方核心完成；本插件坚持纯外挂、特征检测 + 静默降级，保证升级不炸。
2. **没有自动删除任何会话、附件或第三方插件文件**
   - **考虑**：用户数据安全高于一切。会话归档严格执行**只移不删 + 活跃会话保护（10 分钟内有写入拒绝移动）+ 路径遍历防线**；对第三方插件膨胀的 `storages/` 或大体积附件，只做只读告警 + 「打开目录」，把删除权完全留给你。
3. **没有常驻后台轮询、心跳或自动强杀进程**
    - **考虑**：为了防卡顿再引入常驻 rAF 循环、定时扫描或后台看门狗，容易让自己变成新的卡顿源，甚至打断正在运行的 Agent 任务。本插件默认 **0 常驻定时器、0 网络心跳**，只在你打开面板时按需采集；`v1.1.0` 的离屏发现仅在 DOM 变化后做一次 800ms 防抖调度（拿到容器即释放），`v1.2.0` 的滚动让路在滚动期间完全停止扫描（停止 200ms 后补一次），深度休眠的 45s 计时器只在页面隐藏时存在、恢复可见立即清除；`v0.8.1` 的自动归档是唯一可选的周期任务（默认关闭，开启后每 30 分钟检查一次，关闭或卸载即停止）；`v1.3.0` 的媒体扫描/流式判定均为 800ms 防抖观察器（随开关关闭或卸载即断开），堆内存提示仅在设置面板打开时以 15s 递归 `setTimeout` 采样（非常驻轮询，面板关闭即停）。
4. **没有与 `dsh-lag-guard` 冲突重复包裹**
   - **考虑**：`v0.8.0` 起本插件不再对会话流做任何补丁，与 `dsh-lag-guard` 等流层插件天然无冲突，只提供冷归档、体检面板、快照与 CSS 离屏优化。
5. **坦诚说明与长上下文插件（如 `billion-context`）的边界**
   - 在**前端显示层**两者互补（模型继续记长记忆，浏览器只画眼前）；但在**后端日志层**，单条永不结束的几十 MB `.jsonl.zstd` 仍受限于宿主全量解码开销，因此仍建议按阶段适时开新会话，并把旧会话冷归档。

---

## 卸载与安全红线 / Remove & Safety

```bash
dsh plugin --profile desktop remove dsh-qingzhou
```

- 已归档会话完整保留在 `$DSH_HOME/sessions-archive/`，绝不随卸载丢失；
- 绝不修改 `app.asar`、`cordis.patch.yml`、`.credentials.yaml` 或其他插件数据；
- 所有 Host Fetch 路由严格绑定 Cordis disposer，卸载干净。

---

## 🤖 AI 协作说明 / AI-Assisted Development

本项目是一次完整的人机协作开源实践：
- **人类作者**负责：发现真实卡顿痛点、定义产品定位与 4 套场景预设、把关安全红线与工程取舍（“做什么”与“刻意不做什么”）、以及真机验收。
- **AI 协作者**：全程由 **Antigravity（Gemini 4 Neon）** 协作完成卡顿根因排查、隔离环境 A/B 压测、Host/Client 零依赖代码实现、单元测试编写、驾驶舱 UI 打磨与发布流程。
- **本 fork 维护**：在原作者与 AI 协作者的成果基础上，由社区维护者继续做 DSH 0.3.x 适配、P0 安全加固、文案精简与独立版本发布。
- 所有核心功能均通过自动化单元测试（`npm test`）；历史版本在隔离 DSH `0.2.2` 做过端到端实测；本 fork 已在 DSH `0.3.0-alpha.1` 真机安装验收（设置页槽位、立即体检、大会话明细选择归档、一键还原、CSS 离屏开关与软刷新均已实测通过）；CSS 离屏选择器以 0.3 实测 DOM 为基准，若未来 DSH 改类名则该项自动失效，不影响归档与面板。

*This plugin was built collaboratively with **Antigravity (Gemini 4 Neon)** — human-directed on problem framing, UX presets, safety boundaries, and live verification; AI-assisted on root-cause profiling, isolated A/B benchmarking, zero-dependency implementation, and test coverage.*

---

## 开发、测试、更新日志与致谢 / Development, Changelog & Credits

- **完整更新日志**（记录每版「发现了什么问题 → 改了什么」）：见 [CHANGELOG.md](./CHANGELOG.md)
- **单元测试**：
```bash
npm test
```

- 早期版本的流窗口裁剪思路参考并致谢 MIT 开源插件 [456erddgr/dsh-lag-guard](https://github.com/456erddgr/dsh-lag-guard)。
- Licensed under the [MIT License](./LICENSE).

---

## 🧬 与上游的关系 / Fork Notes

- **上游仓库**：[unifilitence/dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)（MIT，原作者 unifilitence）。
- **本 fork 的差异**：面向 DSH 0.3.x 的适配与长期维护（P0 安全加固、官方组件可用时复用官方组件、文案精简、独立命名与版本语义）；功能基线 = 上游 `v0.9.4`。
- **兼容性**：已安装上游插件的用户，建议先在 GUI 卸载，再安装本 fork；两者共用存储目录 `$DSH_HOME/storages/dsh-light-guard/`，配置与归档索引可原位复用。
- **许可**：沿用 [MIT License](./LICENSE)；fork 版权声明见 LICENSE。

---

## 🧩 上游作者的其他插件 / Upstream Author's Other Plugins

| 插件 | 一句话定位 | 开源仓库 |
|---|---|---|
| **dsh-notify-say（会说话的通知）** | DSH 桌面端语音完成播报（Windows TTS 开箱即用 / 可选 VOICEVOX），等子代理全跑完再喊你 | [unifilitence/dsh-notify-say](https://github.com/unifilitence/dsh-notify-say) |
