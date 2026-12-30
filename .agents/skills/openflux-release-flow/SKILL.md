---
name: openflux-release-flow
description: OpenFlux Hub 标准化开发、变更记录、Git 分支/PR 协作、推送前安全自检与双线发版工作流。凡涉及修改代码后记录更新、准备 commit/PR、打版本 Tag、打包发布桌面端或 .afext 扩展包时激活。
---

# OpenFlux Hub 开发记录、PR 与发版标准工作流

本 Skill 面向在本仓库内协作的开发 AI 与维护者，确保每一次改动都**可追溯、可审查、安全合规、可平滑发布**。

> 详细规范见：[docs/RELEASE_AND_PUSH_STANDARD.md](../../../docs/RELEASE_AND_PUSH_STANDARD.md) 与 [CONTRIBUTING.md](../../../CONTRIBUTING.md)。

## 一、核心原则（红线）

1. **严禁擅自 `git push` 或强推 `main`**：未获用户明确指令，不得执行 `git push`、`git push --force` 或跨仓库上传。
2. **禁止伪造提交身份**：主提交人必须使用本人账号与 GitHub `noreply` 邮箱（维护者为 `onekuta <347344715+onekuta@users.noreply.github.com>`）；不得把 `user.name`/`user.email` 改成 `@claude`、`@anthropic.com` 或旧占位名 `AstraFlux-Hub Contributor`。
3. **禁止大文件与敏感内容入库**：严禁暂存 `*.pem`、`*.key`、`.env*`、`*.exe`、`*.zip`、`installers/`、`软件本体/`、`source/public/exe/`、`QQ_*.png` 或任何明文 Token / 旧服务器 IP。
4. **全仓库零 Emoji**：代码、注释、提交信息、PR 描述、`CHANGELOG.md` 与文档一律零 Emoji。

## 二、标准开发 7 步闭环

### 步骤 0：开工前同步云端最新代码并检查待审 PR（防与社区 PR 冲突）

每次开始新需求或修 Bug 前，先确认是否已有社区 PR 或其他改动合并到云端：

1. 先运行 `git status --short` 查看本地是否有未提交改动（如有，先确认或提醒用户暂存，严禁直接覆盖丢弃）；
2. **检查待审查的 Open PR**：若当前环境已配置 `gh` CLI 或只读 GitHub 访问，顺手查看是否有未合并的 PR（例如 `gh pr list --state open`）；如发现有待审 PR 尤其是**涉及当前准备修改的同一模块/文件**，**立即先提醒用户**（列出 PR 编号、标题、涉及路径），询问是否先审查合并再开工；若当前环境无法查询远端 PR，则简短提示用户可先扫一眼 GitHub 的 Pull requests 页面；
3. 运行 `git fetch origin` 探测远端更新；
4. 本地工作区干净且目标分支需同步时，执行 `git pull --ff-only` 拉取最新代码；如远端与本地已分叉或出现冲突，**立即暂停并汇报双方差异**，由用户确认后再合并或 rebase，严禁擅自 `git reset --hard` 或强推。

> **现状说明**：桌面端 `.exe` 云端自动封包（`release-desktop.yml`）与组织级 `GitHub App` 暂缓启用，开发 AI 无需触碰 `Secrets`、私钥或 GitHub App 配置。

### 步骤 1：开分支（避免直接在默认分支改乱）

- 新功能：`git checkout -b feat/<short-name>`
- 修 Bug：`git checkout -b fix/<short-name>`
- 仅改文档：`git checkout -b docs/<short-name>`
- 仅改某个扩展：优先在对应独立扩展仓（如 `ext-mchose-keyboard`）操作，或主仓对应模块目录开分支。

### 步骤 2：编码并完成对应验收

- 修改 `source/src/`：在 `source/` 下执行 `npx vite build`，并在根目录执行 `node repack.js`（以及相关单元测试）。
- 修改设备/功能扩展：执行 `node source/tools/verify-ext.mjs <extension-dir>`，确保 6 项门禁全绿。
- 修改 UI 页面：按 `AGENTS.md` 在 `1366x860` 视口检查浅/深主题、侧栏、全局滑块与滚动裁切。

### 步骤 3：随手记账（每次改动完成必做）

在根目录 **[CHANGELOG.md](../../../CHANGELOG.md)** 顶部的 `## [Unreleased]` 下追加一行用户可读记录，按类别归档：

- `### 新增`：新功能、新设备支持、新选项
- `### 修复`：Bug 修复、兼容性修正
- `### 优化`：性能、交互、布局或文档完善
- `### 安全`：门禁、验签、隐私或权限收紧

> **注意**：日常改动只更新 `CHANGELOG.md` 的 `[Unreleased]`，不要在未发版前改写 `software/更新日志.md` 或 `software/manifest.json`。

### 步骤 4：提交前强制体检

```bash
node source/tools/check-push-ready.mjs
```

如有 `[FAIL]` 或不该暂存的 `[WARN]`，先清理干净再 `git add` 指定文件（禁止盲目 `git add -A` 或 `git add .`）。

### 步骤 5：把握 PR 粒度、规范 Commit 并协助发起 PR

#### PR 粒度标准（不碎、不胖）

- **按“一个可独立验收的完整主题”提 1 个 PR**（例如：修完某款键盘切槽回弹 + 单测全绿 -> 1 个 PR；做完神光画布轮播 + UI 验收通过 -> 1 个 PR）；
- **不要**每改一行或每次对话结束就提一个 PR（过碎）；
- **不要**攒着一大堆互不相关的改动拖很久合成一个巨型 PR（出问题难排查、易与社区 PR 冲突）；
- 若一次会话确实连着修了多件不相关事项，优先按模块/主题拆成多笔清晰 Commit（或在用户同意后拆为 2~3 个 PR）。

#### AI 可代劳范围 vs 需用户拍板

- **AI 可自动完成**：开工前探测远端更新、开功能分支、编写代码与测试、更新 `CHANGELOG.md`、跑 `check-push-ready.mjs`、撰写 PR 描述与 Conventional Commits 标题；
- **获用户明确指令后 AI 可执行**：`git push` 功能分支、使用 `gh pr create`（如已安装）或给出网页一键建 PR 链接；
- **始终由用户拍板**：在 GitHub 上点击 **Merge** 合并 PR、配置仓库 Secrets / 私钥、决定正式发版版本号。

Commit 标题采用 Conventional Commits 格式：

```text
<type>(<scope>): <简短中文或英文说明>
```

- 常用 `type`：`feat`、`fix`、`refactor`、`perf`、`docs`、`test`、`chore`
- 示例：`fix(mchose-keyboard): 修复 3 槽板载切槽回弹状态同步`
- 推送功能分支后，在 GitHub 按 [.github/PULL_REQUEST_TEMPLATE.md](../../../.github/PULL_REQUEST_TEMPLATE.md) 创建 PR，等待 `Verify Extension PR` 工作流全绿后合并。

### 步骤 6：按发布目标走双线发版

| 发布目标 | 版本与标签 | 执行方式 | 发版后校验 |
| :--- | :--- | :--- | :--- |
| **扩展包 (`.afext`)** | `ext-vX.Y.Z` | 源码已同步主仓且配好 `AFEXT_PRIVATE_KEY_PEM` 时，打 `ext-v*` Tag 或手动触发 `release-extensions.yml` 云端签名发布 | 核验 GitHub 与 CNB 的 `registry.json`（含非空 `signature`）和 `.afext` 返回 HTTP 200/206 |
| **桌面端安装包 (`.exe`)** | `vX.Y.Z` | 将 `CHANGELOG.md` 的 `[Unreleased]` 归档为新版本并同步 `software/更新日志.md` -> 递增 `source/package.json` 版本 -> 执行 `node source/tools/package-release.cjs` -> 用户验收后上传 GitHub & CNB Release 并刷新 `channel-software` 与 `software/manifest.json` | 执行 `node release-links/sync-release-links.mjs --check`，并输出官网同步清单 |

## 三、开发 AI 每次交付时的标准汇报格式

每次完成一项代码修改后，在回复末尾附上一段简洁的「待提交交接卡片」：

1. **变更范围**：改了哪些文件、影响桌面底座还是哪个扩展；
2. **已更新记录**：已追加到 `CHANGELOG.md` `[Unreleased]` 的条目原文；
3. **验收结果**：build / 单测 / `verify-ext` / `check-push-ready` 通过情况；
4. **建议 Commit 标题**：如 `fix(rgb-sync): ...`（默认不代为执行 `git push`）；
5. **是否需要发版**：仅合入代码 / 需发 `ext-v*` 扩展包 / 需打 `v*` 桌面安装包。
