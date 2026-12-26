# OpenFlux Hub 零安装硬件探针与 AI 协同适配套件

无需安装 Node/Python，纯浏览器采集外设指纹与原厂驱动报文，按 5 步门禁提示词驱动任意 AI 产出合规 SDK v1 扩展包。

```mermaid
flowchart LR
    A["1. 双击打开<br/>hid-fingerprint.html"] -->|"只读扫描"| B["01_fingerprint.json<br/>(L1/L2/L3 自动分流)"]
    B -->|"L2 新品牌"| C["2. 原厂网页驱动 Console<br/>贴入 webhid-recorder.js"]
    C -->|"按 5 步操作导出"| D["02_action_trace.json"]
    B -->|"L1 已有协议"| E["3. 按序投喂 AI<br/>prompts/01 ~ 05"]
    D --> E
    E --> F["4. 自动体检<br/>node source/tools/verify-ext.mjs"]
    F --> G["5. 打包发布<br/>node source/tools/pack-afext.cjs"]
```

## 套件清单

| 文件 | 用途 | 使用方式 |
| :--- | :--- | :--- |
| `hid-fingerprint.html` | 纯只读硬件指纹探针（零写包） | Chrome / Edge 双击打开；点「连接设备扫描」或「模拟预览」-> 导出 `01_fingerprint.json` |
| `webhid-recorder.js` | 厂商网页驱动无侵入抓包脚本 | 打开原厂网页驱动 -> `F12` Console 粘贴整段回车 -> 按胶囊条 5 步操作 -> 导出 `02_action_trace.json` |
| `prompts/01-triage-and-scaffold.md` | 分流判定 + 骨架与精确静态 `match()` | 投喂 `01_fingerprint.json` |
| `prompts/02-protocol-diff.md` | 抓包差分提取帧头/命令字/校验和 | 投喂 `02_action_trace.json`（严禁脑补） |
| `prompts/03-readonly-handshake.md` | 只读握手与真实状态验证 | 真机确认不串包、不伪造电量 |
| `prompts/04-graduated-write-ui.md` | 灯光 -> 回报率 -> 触发 -> 改键梯度写入 | 强制复用 `@astraflux/ui-kit`（OpenFlux Hub SDK v1 兼容模块名） |
| `prompts/05-mock-verify-pack.md` | 脱敏 Mock、6 项合规体检与 `.afext` 封包 | 产出可提交 PR 的 `.afext` 扩展包 |

## 安全红线（所有产出强制遵守）
- 纯 WebHID 边界：禁止 `.node` / `.exe` / `.dll`、禁止固件刷写与出厂校准擦除。
- 禁止监听系统输入页（`0x0001:0x0002` / `0x0001:0x0006`），禁止 `alert` / `confirm` / `prompt`，全文件零 Emoji。
