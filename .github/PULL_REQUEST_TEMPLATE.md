## 变更说明

- 类型：`feat` / `fix` / `docs` / `refactor` / `chore`
- 关联 Issue / 设备型号（如适用）：
- 变更摘要：

## 提交前自检（合并前请逐项确认）

- [ ] 提交人身份正确（使用本人主力账号与 `noreply` 邮箱，未伪造他人作者或 `Co-authored-by` 身份）
- [ ] 已运行 `node source/tools/check-push-ready.mjs`，无私钥、明文 Token、旧服务器 IP、安装包/ZIP 或无关大文件
- [ ] 仓库全量变更保持零 Emoji，无原生 `alert` / `confirm` / `prompt` / `<input type="range">` / `<select>`
- [ ] 如修改设备或功能扩展：已通过 `node source/tools/verify-ext.mjs <extension-dir>` 全部 6 项门禁，且未虚报硬件能力或电量
- [ ] 如修改 `source/src`：已验证 `npx vite build` 与相关单元测试通过
- [ ] 如涉及发版或下载链接变更：已确认 `release-links/release-links.json`、GitHub Release 与腾讯云 CNB 镜像同步计划

## 验证与截图（如涉及 UI / 硬件协议）

- 运行环境与实机型号：
- 验证结果或截图说明：
