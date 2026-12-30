# OpenFlux Hub - VIAL / VIA 客制化键盘扩展预备立项方案

> 状态：预备立项（设计冻结，待灯光与声光同步稳定后启动编码）
> 目标模块：`source/src/modules/via-keyboard`（SDK v1 Device Extension）

## 1. 定位与目标

大量客制化机械键盘采用 **QMK / VIA / VIAL** 固件而非厂商私有协议。本预备项目旨在 OpenFlux Hub 现有统一插件宿主与能力总线（`CapabilityBus`）内新增标准化 `via-keyboard` 扩展包，使客制化键盘能够：

1. 自动匹配并接入 OpenFlux Hub 首页设备卡，复用统一的改键与灯光界面。
2. 零外部依赖优先识别 **VIAL** 键盘（固件自带 LZMA 压缩定义 JSON，插上即用）。
3. 兼容标准 **VIA (v9 ~ v13)** 键盘（按 VID/PID 匹配本地或社区导入的 VIA JSON 定义）。
4. 在支持 QMK RGB Matrix / Direct 模式下接入多品牌神光同步（`cap:rgb.live-frame@1`）。

## 2. 传输层规范（WebHID Raw HID）

| 项目 | 规范值 |
| :--- | :--- |
| HID Usage Page | `0xFF60`（Vendor-defined Raw HID） |
| HID Usage ID | `0x0061` |
| Report Size | 固定 32 字节（Host -> Device / Device -> Host） |
| 并发锁 | 严格串行队列（单次请求-响应超时 800ms，禁止与第三方 VIA/VIAL 网页同时打开） |
| 品牌隔离 | 与 `sparklink-keyboard`（`0x1CA6`）、`mchose-keyboard`（`0x3837`）零重叠 |

## 3. VIAL 与 VIA 协议差异对比

| 维度 | 标准 VIA (v9 ~ v13) | VIAL |
| :--- | :--- | :--- |
| 布局定义来源 | 需按 `VID:PID` 加载外部 `.json` 定义文件 | 固件内嵌 **LZMA** 压缩 JSON，通过 `0xFE 0x00` / `0xFE 0x01` 分块直接读取 |
| 动态改键 | `0x04` 读 / `0x05` 写（按 `layer, row, col` 读写 16-bit QMK keycode） | 完全兼容 VIA，并扩展 Tap Dance、Combo、Key Override |
| 宏指令 | `0x0C` 数量 / `0x0D` 缓冲大小 / `0x0E` 读 / `0x0F` 写 | 兼容 VIA 宏缓冲协议 |
| 灯光控制 | `0x07` Set / `0x08` Get / `0x09` Save 自定义通道（`id_qmk_rgb_matrix`） | 同左，部分固件同时开放逐键 Direct 通道 |
| 安全性 | 无解锁概念 | 写入敏感配置前需检测 `0xFE 0x05`（unlock status）并引导物理按键解锁 |

## 4. 分阶段实施路线图

### 里程碑 A：Raw HID 传输层与只读握手（已完成本地实现与门禁验证 · 2026-12-27）
- [x] 实现 `ViaTransport.js`：32B 串行队列、800ms 握手超时熔断、断开自动清理、独占占用错误提示。
- [x] 实现 `probe()` 只读识别：
  - `0x01` (`ID_GET_PROTOCOL_VERSION`)：读取 VIA 协议版本。
  - `0x11` (`ID_DYNAMIC_KEYMAP_GET_LAYER_COUNT`)：读取层数。
  - `0x0C` / `0x0D`：读取宏数量与缓冲区大小。
  - `0xFE 0x00` (`VIAL_GET_KEYBOARD_ID`)：探测是否为 VIAL 固件及固件 UID，配合 `0xFE 0x05` 读取解锁状态。
- [x] 注册 `via-keyboard` 到 `OPTIONAL_STORE_MODULES` 与官方商店种子（`defaultInstalled: false`，模式 B `standalone-driver`，排除 `0x1CA6` / `0x3837` / `0x046D` / `0x391D`，零干扰星闪与迈从设备）。

### 里程碑 B：动态改键、宏与 VIAL 定义自动解析（核心能力已完成本地实现 · 2026-12-27）
- [x] 内置纯 JS 轻量 LZMA 解压器（`ViaLzma.js`，零原生依赖）读取 VIAL 内置 JSON（`0xFE 0x01 / 0xFE 0x02`），自动转为 OpenFlux Hub 通用矩阵结构。
- [x] 支持导入标准 VIA `.json` 定义文件并按 `VID:PID` 缓存到扩展本地存储（支持清除缓存）。
- [x] 接入交互式动态改键编辑器：实现 `0x04 / 0x05` 读写 QMK 键码、常用键位分组、层切换（`MO/TG/LT`）与十六进制自定义编码写入，以及 Vial 锁定态温和提示。
- [x] 已完成扩展（2026-12-28 · `v0.4.0`）：`0x0C..0x0F` 动态宏缓冲读写与 Vial `0xFE 0x0D` 四大动态条目面板（Tap Dance / Combo / Key Override / Alt Repeat Key）。

### 里程碑 C：VIA / QMK RGB Matrix 灯光与神光同步接入（已完成本地实现 · 2026-12-27）
- [x] 接入 `0x07 / 0x08 / 0x09` Custom Value Channel（`id_qmk_rgb_matrix`）：
  - Brightness（`0..255`）
  - Effect / Animation Mode Index
  - Effect Speed
  - Color（HSV Hue/Sat）及 EEPROM 板载保存（`0x09`）
- [x] **固件限制防护**：在 UI 提供温和引导提示，说明标准 VIA 缺少远程总开关指令时需按物理组合键开启灯效总开关。
- [x] 开放 `cap:rgb.live-frame@1`（内置 `<= 20 FPS` 安全限频与原板载灯效快照还原），已融入多品牌神光同步与 GIF 灯效能力总线。

## 5. 冲突隔离与质量门禁

1. **HID 独占冲突检测**：打开失败时提示用户关闭浏览器 VIA/VIAL 页面、SignalRGB、OpenRGB 或厂商驱动后重试。
2. **零外部二进制依赖**：全部协议解析与 LZMA 解压采用纯 JavaScript，严禁引入 `.node` 原生模块。
3. **测试先行**：上线前使用 mock WebHID 32B 端到端测试覆盖 `0x01 / 0x04 / 0x05 / 0x07 / 0x08 / 0xFE` 全指令集，确保零破坏现有设备模块。

## 6. 延伸路线：ZMK / ZMK Studio 兼容规划

除有线客制化常见的 QMK / VIA / Vial 外，大量**无线分体、矮轴蓝牙、超低功耗客制化键盘**基于 **ZMK**（构建在 Zephyr RTOS 之上的开源无线优先固件）。其官方免刷固件实时改键协议为 **ZMK Studio**，未来可在 OpenFlux Hub 中以独立扩展包 `zmk-keyboard`（或开源固件统一家族）平滑接入。

### 6.1 协议与传输层特征（与 VIA / Vial 对比）

| 维度 | VIA / Vial | ZMK Studio |
| :--- | :--- | :--- |
| 固件生态 | QMK（有线/经典客制化为主） | ZMK（Zephyr RTOS，蓝牙/无线分体为主） |
| 传输通道 | WebHID Raw HID（`0xFF60:0x0061`，固定 32B） | **USB CDC ACM（WebSerial 串口）** 优先，后续可扩展 **BLE GATT** 自定义服务 |
| 报文封装 | 固定 32 字节原始指令帧 | 3 字节定界符帧封装（`SoF 0xAB` / `Esc 0xAC` / `EoF 0xAD` 转义） |
| 序列化格式 | 自定义二进制字节偏移 | **Protocol Buffers v3**（`zmk-studio-messages`：`Request` / `RequestResponse` / `Notification`） |
| 安全解锁 | VIA 无；Vial 需检测 `0xFE 0x05` 物理按键解锁 | 写入键位前必须通过物理按键触发 `&studio_unlock`，由设备推送解锁通知 |
| 灯光与神光同步 | 支持 `id_qmk_rgb_matrix`（部分固件支持逐键 Direct） | 标准 RPC 聚焦键位、图层、Behavior 与设置；受无线续航限制，通常不提供高帧率逐键直控 RGB 流 |

### 6.2 OpenFlux Hub 接入边界与分阶段计划

1. **零原生依赖**：Electron 主进程只需补充 `select-serial-port` 与 `setPermissionCheckHandler` 串口权限桥接，协议编解码与 Protobuf v3 解析均采用纯 JavaScript，严禁引入 `.node` 二进制模块。
2. **能力暴露规范**：
   - 注册 `zmk-keyboard` 扩展包，连接后复用 OpenFlux Hub 统一键位编辑器与图层切换界面；
   - 支持只读订阅无线真实电量（`cap:battery.status@1`），无电量上报时严格返回空值，绝不伪造百分比；
   - UI 明确标识“仅支持按键/图层/Behavior 动态配置，不支持高帧率神光推流”。
3. **里程碑规划（排在 VIA / Vial 里程碑 C 之后）**：
   - **ZMK-A（WebSerial 串口握手 · 已完成本地实现 · 2026-12-28）**：已在 Electron 主进程补齐 `select-serial-port` 权限桥接，并实现纯 JS `0xAB / 0xAC / 0xAD` 帧编解码、`zmk-studio-messages` Protobuf v3 核心 RPC 编解码（`get_device_info` / `get_lock_state` / `lock_state_changed` 通知与序列号脱敏），新增 `zmk-keyboard` 可选扩展包；
   - **ZMK-B（实时键位与图层 · 已完成本地实现 · 2026-12-28）**：已完成 `ZmkKeycodes.js`、`ZmkProtobuf.js`、`ZmkProtocol.js` 与 `ZmkKeyboardWorkspace.jsx` 升级（`v0.2.0`），支持 `zmk.keymap` / `zmk.behaviors` Protobuf v3 编解码（含 ZigZag `sint32`）、物理布局自适应渲染、Behavior 动态参数编辑器、`unsaved_changes_status_changed` 通知与 `save_changes` / `discard_changes` 持久化；
   - **ZMK-C（BLE 无线直连 · 已完成本地实现 · 2026-12-28）**：已在 Electron 主进程补齐 `bluetooth` / `select-bluetooth-device` 权限桥接，并新增 `ZmkBleTransport.js`（官方 UUID `00000000-0196-6107-c967-c5cfb1c2482a` / `00000001-...`、20B 安全分片与真实 `0x180F/0x2A19` 电量读取），`zmk-keyboard` 升级至 `v0.3.0`。

> 备注：部分第三方平台入口（如带自定义副屏帧流交互的设备接口）在 OpenFlux Hub 中对应预留能力 `cap:screen.frame@1`，不纳入 ZMK 扩展范围。
