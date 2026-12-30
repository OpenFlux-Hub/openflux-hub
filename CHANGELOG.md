# Changelog

本文件记录 **OpenFlux Hub** 的所有重要变更。

- 每次合入 PR 或完成一项功能/修复时，先在顶部的 `## [Unreleased]` 下按分类追加一行记录；
- 正式打版本号发版时，将 `## [Unreleased]` 归档为对应版本条目，并同步更新 `software/更新日志.md`。

格式参考 Keep a Changelog（零 Emoji）。

---

## [Unreleased]

### 新增
- 建立本地推送与发版标准文档（`docs/RELEASE_AND_PUSH_STANDARD.md`）、社区贡献指南（`CONTRIBUTING.md`）、PR 模板（`.github/PULL_REQUEST_TEMPLATE.md`）与推送前安全自检脚本（`source/tools/check-push-ready.mjs`）。
- 新增项目级开发工作流 Skill（`.agents/skills/openflux-release-flow/SKILL.md`），统一开发 AI 的记账、自检、PR 与双线发版交接流程。
- 补齐社区治理与运维套件：`SECURITY.md`、`.github/CODEOWNERS`、`.github/ISSUE_TEMPLATE/bug-report.yml`、`.github/ISSUE_TEMPLATE/config.yml`、`.github/workflows/stale.yml`、`.githooks/pre-push` 及 `docs/BETA_ROLLOUT_AND_ROLLBACK.md`（Beta -> Stable 灰度与 5 分钟回滚手册）。

### 修复
- （待补充）

### 优化
- （待补充）

### 安全
- （待补充）

---

## [1.3.0] - 2026-12-31

构建码：`26.12.31` · 完整安装包信息与 SHA-256 见 [software/更新日志.md](./software/更新日志.md)。

### 新增
- **Rust 原生守护进程**：`openflux-daemon.exe` 统一接管前台监测、WASAPI 按软件内录、DXGI/GDI 原生屏幕取色、离窗 OpenRGB 推流与无线电量缓存。
- **神光同步与画布轮播**：支持单图层/画布轮播、音乐节拍切段与延迟校准、蓝框自由变换、5 灯珠空格寻址；修复幽灵真机键盘显示并移除未适配的 K20 GT 模拟设备。
- **多协议扩展生态**：拆分 8 个独立 `.afext` 扩展包与官方扩展市场索引（星闪 / 迈从键鼠 / VIA / ZMK / 自动切板载 / GIF 灯效 / 神光同步），新增可选桥接插件。
- **多游戏安全联动与防护**：新增欧卡 2/美卡官方遥测联动（`RenCloud/scs-sdk-plugin`）；严格零内存读写、零注入；游戏防护默认放行自动切板载，程序清单默认折叠。

### 修复与优化
- 修复迈从 GLW 休眠时长同步与 3 槽板载切槽回弹（`mchose-keyboard@1.0.1`），重构快捷指令库与板载宏槽位分配。
- 修复运行时 `build-info.json` 版本同步，接入 `OpenFlux-Hub` 组织全仓贡献者头像墙、精简托盘电量参考为 `Octans`、提供 12 家 AI MCP 客户端预设。
- 爱发电赞助名录与硬件探测回传默认接口迁至 Cloudflare Workers 域名 `https://api.openflux.work`；默认更新清单指向腾讯云 CNB 并在 `manifest.json` 中将备用加速节点更新为 `gh-fast.top`。
