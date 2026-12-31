# OpenFlux Hub (`OpenFlux-Hub`) GitHub 组织分仓协作与社区发包指南

> 适用范围：核心基座维护者、社区设备/功能扩展作者、非开发者 AI 协同适配贡献者  
> 配套契约：[EXTENSION_SDK_V1.md](./extension-sdk/EXTENSION_SDK_V1.md) · [AI_DEVICE_ADAPTER_GUIDE.md](./extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)

---

## 一、GitHub Organization (`OpenFlux-Hub`) 分仓拓扑与权限模型

```mermaid
flowchart TB
    subgraph Core["核心维护层 (OpenFlux-Hub Core Maintainers)"]
        Hub["openflux-hub<br/>纯空壳桌面基座 / Electron / UI-Kit"]
        SDK["extension-sdk<br/>SDK v1 契约 / 校验工具 / AI 提示词库"]
        Reg["extension-registry<br/>官方已验签 registry.json 与镜像索引"]
    end

    subgraph DevRepos["设备扩展分仓 (按 品牌 x 品类 隔离)"]
        D1["ext-sparklink-keyboard"]
        D2["ext-mchose-keyboard"]
        D3["ext-mchose-mouse"]
        D4["ext-vendor-category"]
    end

    subgraph FeatRepos["功能扩展分仓 (跨品牌能力消费)"]
        F1["feat-auto-switch"]
        F2["feat-gif-lighting"]
        F3["feat-rgb-sync"]
    end

    DevRepos -->|"PR -> verify-ext.mjs -> Tag 签名构建"| Reg
    FeatRepos -->|"PR -> verify-ext.mjs -> Tag 签名构建"| Reg
    SDK -->|"共享类型与 6 项门禁校验"| DevRepos & FeatRepos
    Reg -->|"HTTPS + 腾讯云 CNB 镜像下发"| Hub
```

| 仓库命名规范 | 职责范围 | 维护权限模型 | 产出产物 |
| :--- | :--- | :--- | :--- |
| `openflux-hub` | OpenFlux Hub 0 内置驱动桌面基座、Electron `af-ext://` 协议、Ed25519 公钥验签、`@openflux/ui-kit`、主题引擎（`package.json` `name` 兼容旧数据目录）；现阶段 SDK 契约与校验工具链随主仓统一维护，后续按需拆出 `extension-sdk` | Core Team 强保护分支 + 2 人 Review | 桌面安装包 (`.exe`) |
| `extension-sdk`（规划中） | 后续独立拆分的 `EXTENSION_SDK_V1.md`、`verify-ext.mjs`、`build-afext.mjs`、`tools/ai-adapter-kit/` | Core Team 维护，社区可提文档与探针改进 PR | SDK 规范与 CLI 工具 |
| `extension-registry` | 官方商店总索引 `registry.json` 与腾讯云 CNB（`cnb.cool`）大文件镜像同步，小 JSON 清单由轻量服务器缓存分发 | 仅 CI Release Bot 写入（受 `AFEXT_PRIVATE_KEY_PEM` 保护） | `registry.json` + 签名元数据 |
| `ext-<vendor>-<category>` | 单品牌单品类设备驱动（如 `ext-sparklink-keyboard`、`ext-mchose-keyboard`、`ext-mchose-mouse`） | 可按品牌/品类授予社区 Maintainer 写入权，物理隔离互不影响 | `<id>-<ver>.afext` |
| `feat-<name>` | 跨品牌通用功能插件（如 `feat-auto-switch`、`feat-gif-lighting`、`feat-rgb-sync`） | 社区作者独立维护，仅通过 `Capability Bus` 与设备交互 | `<id>-<ver>.afext` |

---

## 二、PR 自动门禁与签名发包流水线

```mermaid
sequenceDiagram
    participant C as 贡献者 / 社区作者
    participant PR as GitHub PR Workflow
    participant Rel as Release Workflow
    participant GH as GitHub Release
    participant CNB as 腾讯云 CNB 镜像

    C->>PR: 提交扩展源码 PR
    PR->>PR: 1. 全量单元与主题回归测试 (node --test)
    PR->>PR: 2. 检测变更扩展目录 -> 运行 verify-ext.mjs (6 项门禁)
    PR-->>C: 全部绿灯后允许人工 Review 与合并

    Note over Rel: 维护者打 Tag (ext-v*) 或手动触发 workflow_dispatch
    Rel->>Rel: 3. build-afext.mjs --all 编译单文件 entry.mjs
    Rel->>Rel: 4. 强制复跑 verify-ext.mjs 体检
    Rel->>Rel: 5. 使用 Secrets.AFEXT_PRIVATE_KEY_PEM 生成 Ed25519 签名与 registry.json
    Rel->>GH: 6. 上传 .afext 与 registry.json 至 GitHub Release
    Rel->>CNB: 7. 同步 .afext 与大体积安装包至腾讯云 CNB (cnb.cool)，JSON 清单经轻量服务器缓存分发
```

### 自动化工作流与 Secrets 清单

| 工作流文件 | 触发时机 | 核心职责 | 所需 Repository Secrets |
| :--- | :--- | :--- | :--- |
| `.github/workflows/verify-extension-pr.yml` | PR 变更 `source/` / `extensions/` / `packages/` 或手动触发 | 运行单元与主题测试 + 自动识别变更扩展并执行 `verify-ext.mjs` | 无（仅 `contents: read`） |
| `.github/workflows/release-extensions.yml` | 推送 `ext-v*` Tag 或手动 `workflow_dispatch` | 运行 `build-afext.mjs --all` 编译签名、复检 `.afext`、发布 GitHub Release 并同步腾讯云 CNB | `AFEXT_PRIVATE_KEY_PEM`（必填）、`CNB_TOKEN`（腾讯云 CNB 镜像同步可选） |

### `verify-ext.mjs` 强制 6 项门禁速查

| 门禁 ID | 校验内容 | 阻断红线 |
| :--- | :--- | :--- |
| `manifest` | `sdkApiVersion === 1`、ID 正则、SemVer、权限白名单、入口文件存在 | 缺失必填字段、版本不合规或非法权限 |
| `security` | 禁 `.node`/`.exe`/`.dll`/`.bat`/`.ps1`、Zip-Slip/NTFS 防护、静态代码与刷固件关键词扫描 | 出现 `eval`、`new Function`、`fs`、`child_process`、DFU/Bootloader 关键词 |
| `hygiene` | 静态扫描源码与配置文本 | 出现原生 `alert`/`confirm`/`prompt` 或任意 Emoji |
| `hid-filters` | 设备插件 `hidFilters` / `companionFilters` 合法性 | 空通配 `{}` 或申请系统标准键鼠采集页 `0x0001:0x0002 / 0x0006` |
| `mock-truth` | 脱敏 `mockDevices` 硬件真实性 | 泄露真实 USB SN、纯有线设备伪造非空电量或充电状态 |
| `anti-collision` | 同步 `match(rawDev)` 对抗 8 台真实设备描述符矩阵 | 异步 `match()`、调用 HID I/O、误命中任何非归属设备 |

---

## 三、非开发者 AI 协同适配 5 步提交流程

面向无前端/驱动开发经验的外设玩家，借助 `tools/ai-adapter-kit/` 可在零环境配置下由 AI 协助产出合规扩展包：

```mermaid
flowchart LR
    S1["1. 采集设备指纹<br/>hid-fingerprint.html"] --> S2["2. 录制官方协议包<br/>webhid-recorder.js"]
    S2 --> S3["3. AI 5 步门禁生成<br/>prompts/01~05"]
    S3 --> S4["4. 本地编译与体检<br/>build-afext / verify-ext"]
    S4 --> S5["5. 提交社区 PR<br/>附脱敏预览 + 15s 实机录屏"]
```

| 步骤 | 使用工具 / 提示词 | 产出物 | 验收要点 |
| :--- | :--- | :--- | :--- |
| 1. 采集与建档 | `tools/ai-adapter-kit/hid-fingerprint.html` + `prompts/01-triage-and-scaffold.md` | 脱敏设备描述符 JSON + 扩展骨架 | 确认 `vendorId` / `productId` / `usagePage` 与控制集合，过滤占位 SN |
| 2. 协议对比 | `tools/ai-adapter-kit/webhid-recorder.js` + `prompts/02-protocol-diff.md` | 最小只读/可写报文差异表 | 严格剔除固件刷写与工厂校准命令 |
| 3. 只读握手 | `prompts/03-readonly-handshake.md` | `match()` + 带 1200ms 熔断的 `probe()` | `match()` 纯同步零 I/O，不误命中矩阵中 8 台对照设备 |
| 4. 渐进写入与界面 | `prompts/04-graduated-write-ui.md` | `WorkspaceComponent` + 能力提供者 | 仅使用 `@astraflux/ui-kit` 语义组件与 CSS 变量，零硬编码背景色、零假开关 |
| 5. 脱敏体检与发 PR | `prompts/05-mock-verify-pack.md` + `verify-ext.mjs` + `build-afext.mjs` | 通过 6 项门禁的 `.afext` + 15 秒实机录屏 | PR 附带 `verify-ext.mjs` 全绿输出与关闭软件后键鼠输入正常验证 |

---

## 四、本地编译、体检与签名常用命令

以下命令均在 `source/` 目录下执行：

```bash
# 1. 对单个扩展源码目录或 .afext 归档执行 6 项门禁体检
node tools/verify-ext.mjs src/modules/mchose-keyboard

# 2. 编译单个扩展为单文件 ESM entry.mjs 并打包为 .afext（默认开启 verify-ext.mjs 门禁）
node tools/build-afext.mjs src/modules/mchose-keyboard --out-dir ../dist-extensions

# 3. 批量编译打包全部核心扩展并生成带 Ed25519 签名的 registry.json
node tools/build-afext.mjs --all --out-dir ../dist-extensions --key /path/to/ed25519-private.pem
```

> 安全提示：私钥 `ed25519-private.pem` 仅允许配置于 GitHub Actions Secrets（`AFEXT_PRIVATE_KEY_PEM`）或维护者本地加密存储，严禁提交至任何 Git 仓库。

---

## 五、外部开发者上架与入驻 3 档流程

新设备或功能插件开发者无需先申请加入组织，即可按以下 3 档路径逐步完成开发、分发与协作入驻：

| 档位 | 适用阶段 | 操作方式 | 权限与归属 |
| :--- | :--- | :--- | :--- |
| 第 1 档 · 个人仓开发与自测（默认） | 适配开发、验证与小范围分享 | 在个人 GitHub 账号下新建 `ext-<vendor>-<category>`（或 `feat-<name>`），勿向 `openflux-hub` 提新设备 PR；按 [AI 开工指南](https://docs.openflux.work/zh/ai-start/) 完成开发，通过 `verify-ext.mjs` 6/6 门禁后导入本地 `.afext` 实测。如需小范围分享，可在个人仓 Release 发布 `.afext` 与 `registry.json`，用户添加「自定义仓库源」安装。 | 无需加入组织；仓库与发布节奏完全由作者自主掌控。 |
| 第 2 档 · 申请上架官方商店 | 通过验收、希望被更多用户发现 | 向 [`OpenFlux-Hub/extension-registry`](https://github.com/OpenFlux-Hub/extension-registry) 提交 Issue 或 PR，附上个人仓 URL、填完的 [DEVICE_ACCEPTANCE_CHECKLIST.md](./extension-sdk/DEVICE_ACCEPTANCE_CHECKLIST.md) 与源码及 `.afext` 双 6/6 `PASS` 的 `verify-ext.mjs` 结果。 | 仍无需加入组织；审查通过后收录官方 `registry.json` 并由组织 CI 完成 Ed25519 签名，作者保留原仓所有权与 Star。 |
| 第 3 档 · 长期核心作者迁入组织 | 高质量且持续活跃的维护项目 | 经双方确认后，由作者在 GitHub 仓库 `Settings -> Transfer` 将项目迁入 `OpenFlux-Hub` 组织共同维护。 | 仅授予**该单个子仓库**的最小必要权限（Outside Collaborator 或单仓 Team）；不开放组织直接建仓、主仓写入与签名私钥权限。 |

> 补充说明：只有修复桌面基座 Bug、核心工具链或公开文档时，才直接向 `OpenFlux-Hub/openflux-hub` 提交 PR。
