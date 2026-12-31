# OpenFlux Hub 零安装硬件探针与 AI 协同适配套件

无需安装 Node/Python，纯浏览器采集外设指纹与原厂驱动报文，按 6 步端到端闭环驱动任意 AI 产出合规 SDK v1 扩展包（含无硬件 Mock 演示与 6 项强制门禁）。

> **权威实战手册（推荐 AI 优先阅读）**：[AI 一键适配新设备实战手册](../../docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md) · **AI 检索索引**：[docs/llms.txt](../../docs/llms.txt)

```mermaid
flowchart LR
    A["1. 浏览器打开<br/>hid-fingerprint.html"] -->|"只读扫描"| B["01_fingerprint.json<br/>(L1/L2/L3 自动分流)"]
    B -->|"L2 新品牌"| C["2. 原厂网页驱动 Console<br/>贴入 webhid-recorder.js"]
    C -->|"按 5 步操作导出"| D["02_action_trace.json"]
    B -->|"L1 已有协议"| E["3. 投喂 AI 生成骨架与协议<br/>prompts/01 ~ 04"]
    D --> E
    E --> F["4. 无硬件 Mock 演示<br/>mockDevices 联调与评审"]
    F --> G["5. 6 项自动门禁<br/>node source/tools/verify-ext.mjs"]
    G --> H["6. 打包 .afext 与 PR<br/>build-afext.mjs / pack-afext.cjs"]
```

## 套件清单

| 文件 | 用途 | 使用方式 |
| :--- | :--- | :--- |
| `hid-fingerprint.html` | 纯只读硬件指纹探针（零写包） | Chrome / Edge 打开；点「连接设备扫描」或「模拟预览」-> 导出 `01_fingerprint.json` |
| `webhid-recorder.js` | 厂商网页驱动无侵入抓包脚本 | 打开原厂网页驱动 -> `F12` Console 粘贴整段回车 -> 按胶囊条 5 步操作 -> 导出 `02_action_trace.json` |
| `prompts/01-triage-and-scaffold.md` | 分流判定 + 骨架与精确静态 `match()` | 投喂 `01_fingerprint.json` |
| `prompts/02-protocol-diff.md` | 抓包差分提取帧头/命令字/校验和 | 投喂 `02_action_trace.json`（严禁脑补，未知标 `UNVERIFIED`） |
| `prompts/03-readonly-handshake.md` | 只读握手与真实状态验证 | 真机确认不串包、不伪造电量（超时 `<= 1200ms`） |
| `prompts/04-graduated-write-ui.md` | 灯光 -> 回报率 -> 触发 -> 改键梯度写入 | 强制复用 `@astraflux/ui-kit`（OpenFlux Hub SDK v1 兼容模块名） |
| `prompts/05-mock-verify-pack.md` | 无硬件 Mock 演示、6 项门禁体检与 `.afext` 封包 | 产出可分享预览与提交 PR 的 `.afext` 扩展包 |

## 常用校验与打包命令（仓库根目录执行）

```bash
# 6 项强制合规门禁体检（目录或 .afext 归档均可）
node source/tools/verify-ext.mjs source/src/modules/<ext-id>

# 推荐：编译单文件 ESM、自动执行 6 项门禁并打包 .afext
node source/tools/build-afext.mjs source/src/modules/<ext-id> --out-dir dist-ext

# 备选：纯 JS 目录直接归档打包为 .afext
node source/tools/pack-afext.cjs source/src/modules/<ext-id> dist-ext/<extId>-<version>.afext

# 对最终 .afext 归档执行 6 项门禁复检
node source/tools/verify-ext.mjs dist-ext/<extId>-<version>.afext
```

## 安全红线（所有产出强制遵守）
- 纯 WebHID 边界：禁止 `.node` / `.exe` / `.dll` / `.bat` / `.ps1`，禁止 `eval` / `new Function` / `child_process` / `fs`。
- 严禁固件刷写、Bootloader、DFU 与出厂霍尔校准擦除。
- 禁止监听系统输入页（`0x0001:0x0002` / `0x0001:0x0006`）或声明 `{}` 通配符。
- 禁止 `alert` / `confirm` / `prompt`，全文件零 Emoji。
