# Step 05 · 无硬件 Mock 演示、6 项自动化体检与 `.afext` 封包

将 Step 04 完成的设备扩展打磨至 OpenFlux Hub 官方准入标准（`v1.3.1` / SDK v1），完成无硬件 Mock 演示联调、6 项自动门禁体检与 `.afext` 归档封包。

> 完整 6 步指南与一键总提示词见：`https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md`
> SDK v1 内部兼容键 `globalThis.__ASTRAFLUX_HOST_SHARED__`、外部模块名 `@astraflux/ui-kit` 与 `af-ext://` / `.afext` 保持向后兼容不变。

## 任务步骤

### 1. 编写脱敏 `mockDevices` 并完成无硬件演示联调
在扩展入口导出非空 `mockDevices` 数组，供维护者与社区用户在**无真机环境**下直接预览 UI、布局与能力总线联动：
- **严禁泄漏真实硬件序列号**（省略 `serialNumber` 或置为 `null`）；
- **硬件真实性一致**：纯有线模拟设备必须 `connectionMode: 'wired'`、`hasBattery: false`、`batteryPercent: null`；无线模拟设备可提供合理演示电量；
- **默认标准配列**：键盘 Mock 默认采用 65% 或 75% 标准配列（1U 按键保持 `1:1` 正方形比例）；
- **无真机预览与分享**：将打包出的 `.afext` 发给他人，对方在「OpenFlux Hub -> 扩展管理 -> 导入本地扩展」加载即可零真机预览效果与能力联动（需确认 `1366x860` 视口浅/深色无硬编码底色穿帮）。

### 2. 运行 6 项自动化合规门禁（必须全绿）
在仓库根目录运行：
```bash
node source/tools/verify-ext.mjs source/src/modules/<ext-id>
```
逐项修复直至全部 6 项门禁输出 `PASS`（退出码 `0`）：
1. `manifest`：`sdkApiVersion === 1`、`id` 规范、`type`、`version`、`permissions` 白名单。
2. `security`：零 `.node`/`.exe`/`.dll`/`.bat`/`.ps1`、零 NTFS 违规文件名、零 `eval`/`new Function`/`child_process`/`fs`/固件刷写关键字。
3. `hygiene`：零 `alert`/`confirm`/`prompt`、零 Emoji。
4. `hid-filters`：非空、无空对象 `{}`、无 `0x0001:0x0002` / `0x0001:0x0006`。
5. `mock-truth`：`mockDevices` 非空、无真实 SN 泄漏、有线设备无虚假电量。
6. `anti-collision`：同步 `match()` 实跑 8 台对照组真实设备，零异常、零 Promise、零跨品牌/跨品类误命中。

### 3. 打包 `.afext` 并对归档执行复检
```bash
# 推荐：Vite/Rolldown 编译单文件 ESM + 自动门禁 + 打包归档
node source/tools/build-afext.mjs source/src/modules/<ext-id> --out-dir dist-ext

# 备选：纯 JS/MJS 目录直接归档为 .afext
node source/tools/pack-afext.cjs source/src/modules/<ext-id> dist-ext/<extId>-<version>.afext

# 必须对最终 .afext 归档再次运行 6 项门禁复检
node source/tools/verify-ext.mjs dist-ext/<extId>-<version>.afext
```
确认 `.afext` 单包体积建议 `<= 2 MB`，且源码目录与 `.afext` 归档双 `PASS`（官方 Ed25519 签名由组织 CI 在发版时完成，PR 中严禁提交任何 `.pem` 私钥）。

### 4. 生成上架提交与验收自证清单
- **新设备扩展包**请在自己的独立 GitHub 仓库（`ext-<vendor>-<category>`）开发发布，并通过「自托管自定义仓库源」或向 **`https://github.com/OpenFlux-Hub/extension-registry`** 提 Issue/PR 申请官方审查与 Ed25519 签名上架（**不要**向主仓 `openflux-hub` 提新设备 PR）。
- 输出简洁申请说明，必须包含：
  - 独立仓库 URL、扩展 ID、适配机型列表（VID:PID 十六进制）、集成模式（Mode A / B / C）与 `manifest.i18n` 状态；
  - 协议来源说明（脱敏 `01_fingerprint.json` + 抓包 `seq` 证据表 + `DEVICE_ACCEPTANCE_CHECKLIST.md` 填写结果）；
  - `verify-ext.mjs` 目录与 `.afext` 双全绿输出摘要（`.afext` 根目录必须含独立 `manifest.json`）；
  - 无硬件 `mockDevices` 预览验收结果（浅/深色无硬编码底色）；
  - 15 秒实机操作录屏核对项（插拔识别 -> 核心设置生效 -> 关闭软件后硬件输入正常）。

---
**请检查当前扩展目录并执行上述 Mock 联调、体检与封包流程：**
