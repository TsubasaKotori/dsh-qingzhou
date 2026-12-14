# 更新日志 / Changelog

> 轻舟（dsh-qingzhou）是面向 **DeepSeek Harness 0.3.x** 独立维护的性能护航插件，早期代码基线来自 [dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)（MIT）。
> 本文件只保留正式发布记录；v1.0.0 之前的迭代历史见 dsh-light-guard 仓库。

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
