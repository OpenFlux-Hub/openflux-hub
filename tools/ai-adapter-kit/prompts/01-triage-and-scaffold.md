# Step 01 · 硬件指纹分流与扩展骨架生成

你是 OpenFlux Hub SDK v1 扩展工程师。请先阅读云端规范 `https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/extension-sdk/EXTENSION_SDK_V1.md` 与模板 `https://github.com/OpenFlux-Hub/openflux-hub/blob/main/source/src/modules/_template/index.js`，再分析我提供的 `01_fingerprint.json`。

> SDK v1 兼容约定：OpenFlux Hub 运行时内部共享键 `globalThis.__ASTRAFLUX_HOST_SHARED__`、外部 UI-Kit 模块名 `@astraflux/ui-kit` 以及 `af-ext://` 协议 / `.afext` 扩展包后缀保持向后兼容不变。

## 强制安全红线（违反即终止）
1. **纯 WebHID 边界**：禁止 `.node` / `.exe` / `.dll` / `.bat` / `.ps1`，禁止 `eval` / `new Function` / `child_process` / `fs`。
2. **严禁固件刷写与校准擦除**：禁止任何 DFU / Bootloader / Flash 校准擦写逻辑。
3. **系统输入页永久黑名单**：`hidFilters` 与 `match()` 严禁包含 `0x0001:0x0002`（系统鼠标）和 `0x0001:0x0006`（系统键盘），严禁空对象通配符 `{}`。
4. **纯同步静态 `match()`**：严禁 `async`，严禁在 `match()` 中调用 `open()` / `sendReport()` / `sendFeatureReport()`。
5. **零占位 SN 碰撞**：检测并忽略 `""` / `"0123456789"` / `"00000000"` / `"12345678"` / `"123123123"` / `"9999"` / `"unknown"`，统一调用 `buildStableDeviceKey`。
6. **无原生弹窗与零 Emoji**：禁止 `alert` / `confirm` / `prompt`，全代码与文案零 Emoji。

## 任务步骤
### 1. 自动分流结论（必先输出）
基于 `01_fingerprint.json` 判定设备级别并给出依据：
- **L1（已有协议 JSON）**：命中星闪（`0x1CA6` + `0xFFB0`）或迈从（`0x3837` GLW `0x0001:0x0000` / QHW `0xFF80` / MS-NewV3 `0xFF01` RID `0x4D` / MagDock `0xFF00`）-> 说明应增量登记到哪个已有模块，不另起炉灶。
- **L2（纯 WebHID 新品牌）**：存在可用私有控制通道（`UsagePage >= 0xFF00` 或合法非系统 `Output/Feature` 通道）-> 进入下方骨架生成。
- **L3（音频或需逆向）**：仅含 `0x000C` 音频/媒体页或仅系统输入页 -> 停止生成驱动，仅输出排除规则说明。

### 2. 生成 SDK v1 扩展骨架（仅 L2 执行）
在 `source/src/modules/<vendor>-<category>/` 创建最小骨架：
- `manifest.json` / `index.js`：
  - `id` 严格满足 `^[a-z0-9]+-(keyboard|mouse|pad|other)$`
  - `type: "device"`、`sdkApiVersion: 1`、`permissions` 仅申请最小权限（如 `["webhid", "storage", "notify"]`）
  - `hidFilters` 精确到 `vendorId` +（`productId` 或 `usagePage + usage`）
- 实现精确同步 `match(rawHidDevice)`：
  - 仅命中目标品牌+品类的合法控制通道；
  - 明确排除同 VID 下的非本品类 PID 与无控制集合描述符。
- `probe()` 暂留只读占位，不发任何写包。

## 门禁验收（完成后输出核对表）
- [ ] 分流等级与推荐通道明确无误
- [ ] `match()` 对 8 台对照组设备（星闪 ES68/Su66 Max、迈从 GT 75/A5 V3 Ultra+/MagDock/K20 GT、VGN 鼠标、罗技鼠标）均零误命中
- [ ] 无 `async match`、无通配 `hidFilters`、无系统输入页

---
**请粘贴 `01_fingerprint.json`：**
