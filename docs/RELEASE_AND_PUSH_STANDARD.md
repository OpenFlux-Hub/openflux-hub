# OpenFlux Hub 统一推送、PR 协作与发版标准

> 适用范围：`OpenFlux-Hub` 组织下全部仓库（主仓 `openflux-hub`、扩展索引仓 `extension-registry`、独立设备/功能扩展子仓）
> 配套文档：[COMMUNITY_ORG_GUIDE.md](./COMMUNITY_ORG_GUIDE.md) · [EXTENSION_SDK_V1.md](./extension-sdk/EXTENSION_SDK_V1.md)

---

## 一、账号身份与防风控标准

| 角色 | 推荐身份 | 允许做的操作 | 禁止做的操作 |
| :--- | :--- | :--- | :--- |
| **日常开发与代码合并** | 主号 **`onekuta`** + GitHub `noreply` 邮箱 | 建分支、Commit、Push、提 PR、Code Review、Merge、打版本 Tag | 在 Git 历史中提交安装包、压缩包、私钥、明文 Token 或旧服务器 IP |
| **组织备用 Owner** | `estrellakuta`（已设 `Private`） | 仅作应急兜底备份，保持静默 | 长期挂着脚本 Token 高频 Push、大文件上传、伪造作者身份 |
| **云端自动发版与同步** | **GitHub Actions `GITHUB_TOKEN`**（`github-actions[bot]`） | 跑 PR 门禁、编译并 Ed25519 签名 `.afext`、上传 Release、同步 `sponsors.json` | 写入硬编码个人 PAT |
| **外部脚本 / 本地自动推清单** | 组织级 **GitHub App**（按需创建，例如 `openflux-bot[bot]`） | 仅授权目标仓库的 `Contents: write` 与 `Metadata: read`，使用短期安装令牌 | 使用个人小号长期经典 PAT |

> **关键原则**：Git 里的 `user.name` / `user.email` 以及 `Co-authored-by:` 只决定网页上展示谁的头像和贡献记录，**不改变** GitHub 后端记录的 Push 鉴权账号。不要通过修改提交邮箱或冒充第三方账号（如 `@claude` / `@anthropic.com`）试图规避风控。

---

## 二、标准开发与贡献记录闭环（Branch -> PR -> Merge -> Tag）

```text
本地新建分支 (feat/* 或 fix/*)
        |
        v
本地开发 -> node source/tools/check-push-ready.mjs 体检
        |
        v
以 onekuta 身份 Push 分支 -> GitHub 创建 Pull Request
        |
        v
自动触发 Verify Extension PR (单测 + 主题回归 + verify-ext 6 项门禁)
        |
        v
全绿后在 GitHub 点击 Merge (贡献绿格子自动记入 onekuta)
        |
        +---> 扩展更新：打 tag ext-vX.Y.Z -> Actions 自动签名发 Release
        +---> 桌面端更新：当前按下方第 四 节本地封包，上传 GitHub + CNB Release
```

### 一次性本地 Git 身份配置（推荐）

在仓库根目录执行（已按 `onekuta` 公开数字 ID `347344715` 预填 GitHub 官方隐私 `noreply` 地址）：

```bash
git config --local user.name "onekuta"
git config --local user.email "347344715+onekuta@users.noreply.github.com"
```

配置完成后：
- 新提交与合并的 PR 会准确计入 `onekuta` 的个人贡献图（绿格子）；
- 只要 `onekuta` 在 `OpenFlux-Hub/openflux-hub` 有一笔正式提交，即可在 `onekuta` 个人主页将组织主仓 **Pin（置顶）**。

---

## 三、当前云端自动化真实能力清单

| 工作流文件 | 当前状态 | 触发方式 | 所需 Secrets | 是否仍需本地操作 |
| :--- | :--- | :--- | :--- | :--- |
| `.github/workflows/verify-extension-pr.yml` | **已就绪** | PR 变更 `source/`、`extensions/`、`packages/` | 无 | 无需，自动跑单测与 `verify-ext.mjs` |
| `.github/workflows/release-extensions.yml` | **已就绪** | 推送 `ext-v*` Tag 或网页手动 `Run workflow` | `AFEXT_PRIVATE_KEY_PEM`（必填）、`CNB_TOKEN`（可选） | 源码推上主仓并配好 Secret 后**无需本地打包** |
| `.github/workflows/sync-afdian-sponsors.yml` | **已就绪** | 每 30 分钟定时 / 手动 | `AFDIAN_USER_ID`、`AFDIAN_TOKEN` | 无需 |
| 桌面端安装包 `.exe`（Inno Setup） | **尚未云端化** | 本地 `node source/tools/package-release.cjs` | 无 | **当前仍需本地封包**，并双线上传 GitHub 与 CNB Release |

---

## 四、两条发版 SOP

### A. 扩展包发版（`ext-v*`）

1. 在目标扩展目录递增 `manifest.json` 版本号，并通过本地 6 项门禁：
   ```bash
   node source/tools/verify-ext.mjs <extension-dir>
   ```
2. 通过 PR 合并至默认分支后，由 `onekuta` 推送标签触发云端 Actions 自动打包、Ed25519 验签与发布：
   ```bash
   git tag ext-v1.3.1
   git push origin ext-v1.3.1
   ```
3. 前提条件（仅需确认一次）：主仓完整源码已同步至 `OpenFlux-Hub/openflux-hub`，且仓库 `Settings -> Secrets and variables -> Actions` 已配置 `AFEXT_PRIVATE_KEY_PEM`（以及可选的 `CNB_TOKEN`）。

### B. 桌面端安装包发版（`v*`，当前阶段）

1. 确认代码已通过 PR 合并，执行推送前体检：
   ```bash
   node source/tools/check-push-ready.mjs
   ```
2. 本地构建与 Inno Setup 封包：
   ```bash
   cd source && npx vite build && cd ..
   node repack.js
   node source/tools/package-release.cjs
   ```
3. 核对产物 `installers/release/V<ver>/` 下的 `OpenFlux-Hub_Setup_v<ver>.exe`、`SHA256.txt`、`manifest.json`。
4. 上传至 GitHub Release（`OpenFlux-Hub/openflux-hub`）与腾讯云 CNB Release（`cnb.cool/OpenFlux-Hub/openflux-hub`），并刷新 `channel-software` 滚动 Release 与根目录 `software/manifest.json`。
5. 执行链接总仓校验与官网同步：
   ```bash
   node release-links/sync-release-links.mjs --check
   ```

> **后续演进（彻底免本地封包）**：待主仓源码完整同步至 GitHub 后，可新增 `windows-latest` Runner 的 `.github/workflows/release-desktop.yml`，在云端安装 Inno Setup 6 与 Rust 工具链自动编译 `openflux-daemon.exe`、`vite build`、封包并上传 Release。

---

## 五、严禁推入 Git 仓库的文件红线

以下内容必须永远留在本地或 Release 附件，禁止进入任何公开 Git 提交：

- 私钥与证书：`*.pem`、`*.key`、`*.pfx`、`*.p12`、`id_rsa*`
- 环境变量与明文凭证：`.env`、`.env.*`、含明文 `ghp_` / `github_pat_` / Token 的配置或脚本
- 大体积安装包与归档：`*.exe`、`*.msi`、`*.zip`、`*.7z`、`*.dmg`、`installers/`、`软件本体/`、`source/public/exe/`
- 临时截图与旧调试文件：`QQ_*.png`、`*.log`、未经脱敏的真实设备序列号或旧服务器公网 IP

每次 `git commit` 或 `git push` 前，请先运行：

```bash
node source/tools/check-push-ready.mjs
```

如需在本地挂载严格拦截，也可在需要时运行 `node source/tools/check-push-ready.mjs --strict`（存在风险项时返回非零退出码）。

---

## 六、可选：组织级 GitHub App 最小权限配置清单

若未来需要从本地脚本或轻量服务器自动同步 `manifest.json` / `release-links.json` 而不想使用任何个人 PAT：

1. 进入 `https://github.com/organizations/OpenFlux-Hub/settings/apps/new` 创建 App（如 `openflux-release-bot`）；
2. 关闭 Webhook（仅用作 API/Git 鉴权时无需公网回调）；
3. 最小权限设置：
   - Repository permissions -> **Contents**: `Read and write`
   - Repository permissions -> **Metadata**: `Read-only`
4. 安装到 `OpenFlux-Hub` 组织，并**仅勾选**需要同步的仓库（例如 `openflux-hub`、`extension-registry`）；
5. 私钥保存在仓库外部安全目录（与 `afext-official-ed25519-private.pem` 同级隔离），脚本运行时换取有效期 1 小时的安装令牌。
