# 更新日志 / Changelog

> 轻舟（dsh-qingzhou）衍生自 [dsh-light-guard](https://github.com/unifilitence/dsh-light-guard)，面向 **DeepSeek Harness 0.3.x** 独立维护。
> 本文件只保留正式发布记录；衍生之前的详细迭代历史见上游仓库。

---

## v1.0.1 (2026-12-14) — 预设状态同步与离屏命名修正

- **修复预设与复选框脱节**：预设卡片「当前生效」此前只比较 `preset` 名称，历史脏配置（如 `preset: "heavy"` 但 `hangModeEnabled: false`）会显示「重度长会话生效」却不同步复选框。现在按预设字段逐一比对是否真的生效；加载时把字段不一致的命名预设规范为「自定义配置」。
- **修复切换静默失败**：点选预设改为「本地乐观应用 → 主机确认」：点击瞬间预设卡片与下方复选框即同步，接口失败自动回滚并明确提示，不再静默。
- **手动开关标记自定义**：手动切换与预设定义重叠的开关（侧栏离屏 / 挂机减负 / 实验性离屏）会明确显示「自定义配置」。
- **离屏命名消歧**：快速开关与预设文案改为「侧栏离屏」（作用侧边栏会话行 + 代码块阅读样式）；高级抽屉实验项更名「实验性：离屏跳过渲染（仅降开销，有滚动风险）」，注明只作用于聊天消息行。两处不再同名。
- **仓库整理**：移除上游 CI 工作流（`.github/`）、market 清单（`market/`）、旧图标（`icon.svg`）与旧截图（`docs/`）。仓库只保留插件运行与测试所需文件：`lib/`、`test/`、`package.json`、`README.md`、`CHANGELOG.md`、`LICENSE`、`cordis.patch.yml`、`.gitignore`。
- **验证**：`node --check` 通过；19/19 测试通过（新增 6 条 v1.0.1 断言）。

---

## v1.0.0 (2026-12-14) — 首个正式版本

- **基于上游 dsh-light-guard 的全面重构与 DSH 0.3 适配。**
- **Host 安全层重写**：所有变更路由强制 CSRF 头 + Origin 校验；请求体按路由分档限流（64KB/256KB/8KB）且流式读取不整包缓冲；路径 `realpath` 后限制在 DSH 资产根内（防 junction/`..` 越界）；归档索引逐字段白名单 + `archive/reconcile` 重建；归档/还原改为「移动 → detach/attach → 写索引」单向顺序 + 回滚；快照白名单与 20 条上限；错误统一脱敏。
- **客户端按「只读优先」重写**：新增只读节点构成诊断与 5 秒 Long Task 采样；移除所有与 DSH 0.3 不兼容的旧 API（`SessionEventStream` 补丁、client `require` 注入、流式窗口裁剪）；聊天 React 树写入默认硬关闭（`CHAT_DOM_WRITES_ENABLED=false`）；UI 复用官方 `dsh-client-ui-primitives` 与 `--dsw-alias-*` 设计令牌。
- **通用前端优化（全部可逐项关闭）**：媒体懒加载/后台视频暂停、面板渲染隔离、空闲动画暂停、滚动让路、45 秒深度休眠、内存软刷新提示；实验性行级离屏 CSS 默认关闭并附风险声明。
- **数据兼容**：配置与归档索引沿用 `storages/dsh-light-guard/` 目录，升级本插件不迁移、不丢数据。
- **验证**：`node --check` 全通过；`node --test --test-isolation=none test/perf-guard.test.mjs test/security-fixes.test.mjs` → 19/19 通过；发布包解压复验 19/19。
