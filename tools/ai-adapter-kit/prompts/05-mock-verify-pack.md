# Step 05 · 脱敏 Mock、自动化体检与 `.afext` 封包

将 Step 04 完成的设备扩展打磨至 OpenFlux Hub 官方准入标准，完成脱敏模拟数据、6 项自动体检与 `.afext` 归档封包（SDK v1 内部兼容键 `__ASTRAFLUX_HOST_SHARED__` 与 `af-ext://` / `.afext` 保持向后兼容不变）。

## 任务步骤
### 1. 编写脱敏 `mockDevices`
在扩展入口导出非空 `mockDevices` 数组，供维护者在无真机环境下验收 UI 与能力总线联动：
- **严禁泄漏真实硬件序列号**（移除或置 `null`）；
- **硬件真实性一致**：纯有线模拟设备必须 `hasBattery: false`、`batteryPercent: null`；无线模拟设备可提供合理演示电量；
- 覆盖主设备（及可选伴随配件）完整 `DeviceSummary` 字段。

### 2. 运行 6 项自动化合规体检（必须全绿）
在仓库根目录或 `source/` 目录下运行：
```bash
node source/tools/verify-ext.mjs <你的扩展目录>
```
逐项修复直至全部 6 项门禁输出 `PASS`（退出码 `0`）：
1. `manifest`：`sdkApiVersion === 1`、`id` 规范、`type`、`version`、`permissions` 白名单。
2. `security`：零 `.node`/`.exe`/`.dll`/`.bat`/`.ps1`、零 NTFS 违规文件名、零 `eval`/`new Function`/`child_process`/`fs`/固件刷写关键字。
3. `hygiene`：零 `alert`/`confirm`/`prompt`、零 Emoji。
4. `hid-filters`：非空、无空对象 `{}`、无 `0x0001:0x0002` / `0x0001:0x0006`。
5. `mock-truth`：`mockDevices` 非空、无真实 SN 泄漏、有线设备无虚假电量。
6. `anti-collision`：同步 `match()` 实跑 8 台对照组真实设备，零异常、零 Promise、零跨品牌/跨品类误命中。

### 3. 打包 `.afext` 并复检归档
```bash
node source/tools/pack-afext.cjs <你的扩展目录> dist/<extId>-<version>.afext
node source/tools/verify-ext.mjs dist/<extId>-<version>.afext
```
确认 `.afext` 单包体积建议 <= `2 MB`，且复检同样 `PASS`。

### 4. 生成 PR 提交自证清单
输出简洁 PR 描述模板，必须包含：
- 扩展 ID、适配机型列表（VID:PID 十六进制）、协议来源（脱敏指纹 + 抓包验证）
- `verify-ext.mjs` 目录与 `.afext` 双全绿输出摘要
- 脱敏模拟预览验收结果（浅/深色无硬编码底色）
- 15 秒实机操作录屏核对项（插拔识别 -> 核心设置生效 -> 关闭软件后硬件输入正常）

---
**请检查当前扩展目录并执行上述体检与封包流程：**
