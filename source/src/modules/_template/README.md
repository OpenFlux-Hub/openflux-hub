# OpenFlux Hub 设备扩展三模式开发模板

复制对应模板到 `source/src/modules/<vendor>-<category>/`（或独立分仓 `ext-<vendor>-<category>`）即可开始开发。完整规范请参考 [EXTENSION_SDK_V1.md](../../../../docs/extension-sdk/EXTENSION_SDK_V1.md) 与 [EXTENSION_QUALITY_METRICS.md](../../../../docs/extension-sdk/EXTENSION_QUALITY_METRICS.md)。

## 30 秒选型

| 模板文件 | 模式 | `supportMode` | 适用场景 |
| :--- | :--- | :--- | :--- |
| `mode-a-capability-only.js` | 模式 A：纯能力桥接 | `"capability-only"` | 不想写完整驱动 UI，只想接入「自动切板载」「神光同步」「真实电量」等 1~N 项跨品牌能力（自动使用宿主内置概览页） |
| `mode-b-standalone-driver.js` | 模式 B：纯独立驱动 | `"standalone-driver"` | 专注打磨本品牌完整驱动页，不需要对接跨品牌功能插件（`provides: []`） |
| `index.js` | 模式 C：全栈驱动 | `"full-driver"` | 既有完整驱动页，又按需增量开放跨品牌插件能力 |

## 本地体检与打包命令

```powershell
# 1. 运行 6 项自动门禁体检
node source/tools/verify-ext.mjs source/src/modules/<your-ext-id>

# 2. 单文件编译并打包签名 .afext（可选）
node source/tools/build-afext.mjs --dir source/src/modules/<your-ext-id>
```

## 安全与质量红线
- 严禁携带 `.node` / `.exe` / `.dll` 原生模块，严禁固件刷写与出厂校准擦除指令。
- 严禁声明系统标准键鼠输入页（`0x0001:0x0002` / `0x0001:0x0006`）。
- 严禁调用原生 `alert` / `confirm` / `prompt`，全文件零 Emoji。
- `match()` 必须纯同步、零 I/O；WebHID 读写必须严格串行。
