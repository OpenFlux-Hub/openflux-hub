# 贡献指南（Contributing to OpenFlux Hub）

感谢你对 **OpenFlux Hub** 的关注与支持。本项目面向社区开放，欢迎通过 Issue 或 Pull Request 参与新设备协议适配、功能扩展开发、Bug 修复与文档完善。

> 维护者与自动化发版细则见 [docs/RELEASE_AND_PUSH_STANDARD.md](./docs/RELEASE_AND_PUSH_STANDARD.md) 与 [docs/COMMUNITY_ORG_GUIDE.md](./docs/COMMUNITY_ORG_GUIDE.md)。

---

## 一、先找对要改的仓库

OpenFlux Hub 采用「轻量底座 + 独立 `.afext` 扩展」模块化架构：

| 你想做的事 | 前往的仓库 |
| :--- | :--- |
| 修复桌面端底座、通用 UI 组件、主题引擎、Rust 守护进程、文档 | `OpenFlux-Hub/openflux-hub`（本仓库） |
| 适配或修复某个品牌的键盘/鼠标协议 | 对应设备扩展仓（如 `ext-sparklink-keyboard`、`ext-mchose-keyboard`、`ext-mchose-mouse`、`ext-via-keyboard`、`ext-zmk-keyboard`） |
| 开发或优化跨品牌通用功能（神光、GIF、自动切板载） | 对应功能扩展仓（`feat-rgb-sync`、`feat-gif-lighting`、`feat-auto-switch`） |
| 提交尚未支持的新设备硬件指纹 | 直接在本仓库发起 [New Device Request Issue](https://github.com/OpenFlux-Hub/openflux-hub/issues/new/choose) |

---

## 二、社区贡献 5 步标准流程

即使你是第一次参与开源项目，只要按下面 5 步操作即可：

1. **Fork 并克隆**：点击仓库右上角 **Fork**，克隆你名下的副本到本地。
2. **新建分支**：不要直接改 `main`，按改动类型建分支：
   - 新功能：`git checkout -b feat/your-feature`
   - 修 Bug：`git checkout -b fix/your-bug`
   - 文档：`git checkout -b docs/your-doc`
3. **修改并自检**：
   - 变更了用户可感知的功能/修复时，请在 [CHANGELOG.md](./CHANGELOG.md) 的 `## [Unreleased]` 下补充一行说明；
   - 扩展代码必须通过 `node source/tools/verify-ext.mjs <extension-dir>` 全部 6 项门禁；
   - 提交前运行 `node source/tools/check-push-ready.mjs`，确保没有误带大文件、私钥、临时截图或 Emoji。
4. **提交 Commit 并提 PR**：
   - Commit 信息尽量简明，例如：`fix(mchose-keyboard): 修复 3 槽板载切槽状态回弹`；
   - 推送分支到你的 Fork，然后在 GitHub 点击 **Compare & pull request**，按 PR 模板填写变更说明与验证结果。
5. **通过检查并等待合并**：
   - PR 创建后会自动运行 `Verify Extension PR` 检查（单测、主题测试与扩展安全门禁）；
   - 检查全绿且维护者 Review 通过后，由维护者点击 **Merge** 合入主干，你的贡献会自动记入你的 GitHub 账号并出现在仓库贡献者列表中；
   - 无需自己打包 `.exe` 或签名 `.afext`，正式发版由维护者统一打 Tag 并通过 CI/官方流程发布。

---

## 三、开发红线（PR 必拒项）

- 禁止携带 `.exe` / `.dll` / `.node` / `.msi` / `.zip` 等二进制文件进源码提交；
- 禁止引入内存读写、DLL 注入、内核驱动或 DMA 相关逻辑；
- 禁止在扩展中调用 `eval`、`new Function`、DFU/固件刷写或出厂霍尔校准擦除指令；
- 禁止使用浏览器原生 `alert` / `confirm` / `prompt` / `<input type="range">` / `<select>`，统一复用项目 UI 组件与 CSS 主题变量；
- 禁止伪造硬件能力或纯有线设备的电量百分比；
- 仓库代码、文档、Commit 与 PR 标题保持零 Emoji。

---

## 四、沟通渠道

- 官方网站：[https://openflux.work](https://openflux.work/)
- 在线开发者文档：[https://openflux.work/zh-hans/docs/](https://openflux.work/zh-hans/docs/)
- QQ 交流群：`1131310645`
