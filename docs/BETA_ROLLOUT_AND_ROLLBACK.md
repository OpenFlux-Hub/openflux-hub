# OpenFlux Hub 灰度发布（Beta -> Stable）与一键回滚手册

> 适用范围：桌面端安装包（`v*`）与官方更新清单（`software(beta)/manifest.json`、`software/manifest.json`）双通道发布维护。

---

## 一、双通道分工

| 通道 | 仓库清单路径 | CNB 滚动 Release | 面向用户 |
| :--- | :--- | :--- | :--- |
| **Beta 测试通道** | `software(beta)/manifest.json` | `channel-beta` | 愿意尝鲜测试的社区用户与内测群 |
| **Stable 正式通道** | `software/manifest.json` | `channel-software` | 全体默认用户与官网 `https://openflux.work` |

> **核心原则**：重大改动（如原生守护进程升级、核心协议重构、主题引擎改版）**先发 Beta 观察 1~2 天**，确认无启动崩溃、驱动掉线、更新循环或杀软严重误报后，再升级到 Stable。

---

## 二、标准灰度发布 5 步

1. **构建并核对 Beta 产物**
   ```bash
   node source/tools/package-release.cjs --beta
   ```
   核对 `installers/beta/beta0.YY.MM.DD/` 下的安装包体积、`SHA256.txt`、`manifest.json`。
2. **发布到 Beta 通道**
   - 上传安装包与校验文件到 GitHub 与腾讯云 CNB；
   - 更新 `software(beta)/manifest.json` 与 CNB `channel-beta` 滚动 Release；
   - **此时严禁改动 `software/manifest.json` 和 `channel-software`**。
3. **小范围冒烟验收清单（至少逐项过一遍）**
   - 全新安装与覆盖安装均能正常启动，无报错弹窗；
   - 版本号与构建码正确（`build-info.json` 与界面显示一致）；
   - 已接真实外设读写参数正常，关闭软件后键鼠基础输入正常；
   - 扩展市场能正常拉取 `registry.json` 与安装/启停扩展；
   - 托盘后台内存与 CPU 占率平稳。
4. **观察 24~48 小时**
   - 关注 GitHub Issues 与 QQ 群反馈，确认无阻断性回归。
5. **晋升 Stable 正式版**
   - 归档 `CHANGELOG.md` 的 `[Unreleased]` 为正式版本号并同步 `software/更新日志.md`；
   - 执行正式封包 `node source/tools/package-release.cjs`；
   - 同步更新 GitHub `vX.Y.Z` Release、CNB `vX.Y.Z` Release、`channel-software` 滚动 Release、两仓 `main/software/manifest.json` 与 `release-links/release-links.json`；
   - 跑通 `node release-links/sync-release-links.mjs --check`，确认全链路返回 HTTP `200`/`206` 后再通知官网同步。

---

## 三、发现严重回归时的 5 分钟回滚方案

### 场景 1：桌面端新版本刚发到 Stable 就发现严重 Bug

**不要立刻删仓库或慌着硬改代码重发！** 最快止血方法是**切回上一版稳定 `manifest.json`**：

1. **留档原则**：每次发新 Stable 前，在本地保留上一版的 `manifest.json`（位于 `installers/release/V<上一版本>/manifest.json`）；
2. **立即回退清单指针**：
   - 将 GitHub 主仓 `main/software/manifest.json` 覆盖回上一稳定版 `manifest.json`；
   - 将腾讯云 CNB 主仓 `main/software/manifest.json` 与 `channel-software` 滚动 Release 中的 `manifest.json` 覆盖回上一稳定版 `manifest.json`；
   - 同步回退 `release-links/release-links.json` 中的正式版下载链接与 SHA-256；
3. **验证止血生效**：
   - 匿名请求 CNB 与 GitHub 的 `software/manifest.json`，确认 `version` 已退回上一稳定版；
   - 在 GitHub Release 给问题版本标注 `Pre-release` 或在描述顶部补充「已知问题，已回退，请下载上一版本」；
4. **事后复盘**：在 `CHANGELOG.md` 记录回滚原因，开 `fix/` 分支修复并重新走完 Beta 验收后再发补丁版（如 `v1.3.1`）。

### 场景 2：某个 `.afext` 扩展包上线后发现严重兼容性问题

1. 在 `extension-registry` 的 `registry.json` 中，将该扩展的 `version`、`url`、`mirrorUrl`、`sha256`、`signature` 整体切回上一已签名稳定版本（因为上一版本 `.afext` 仍保留在旧 Release Tag 中）；
2. 客户端刷新扩展市场后即不再拉取问题版本；
3. 修复后递增扩展版本号（禁止复用旧版本号覆盖），重新走 `verify-ext.mjs` 6 项门禁与 Ed25519 签名发布。
