# OpenFlux Hub 扩展质量与性能开发指标与准入清单

> 适用对象：设备扩展作者（模式 A / B / C）、功能插件作者、社区 PR 审核者  
> 配套规范：[EXTENSION_SDK_V1.md](./EXTENSION_SDK_V1.md) · [COMMUNITY_ORG_GUIDE.md](../COMMUNITY_ORG_GUIDE.md)

本清单定义 OpenFlux Hub 官方已验签扩展仓库（`OpenFlux-Hub/extension-registry`）的性能、稳健性、安全与体验准入指标。

---

## 一、性能与后台功耗硬指标

| 指标项 | 准入上限 / 要求 | 说明 |
| :--- | :--- | :--- |
| **空载后台占用** | `0` 个常驻轮询定时器 / `0` 个隐藏 `requestAnimationFrame` | 关闭设备页或关闭功能插件开关后，必须在 `dispose()` / cleanup 中彻底注销监听与定时任务 |
| **单包体积（`.afext`）** | 建议 `<= 2 MB`（纯逻辑通常 `50 KB ~ 500 KB`） | 外部复用宿主共享的 `react`、`lucide-react` 与 `@astraflux/ui-kit`，禁止重复打包框架 |
| **高频灯效推流帧率** | 按硬件真实带宽声明 `maxFps`（典型键盘 `20 ~ 30 FPS`，Raw HID 32B 通道建议 `<= 20 FPS`） | 避免塞满 USB/2.4G 通道导致按键卡顿或掉帧 |
| **主线程阻塞** | 单次协议解析/帧计算 `< 8 ms` | 禁止在渲染循环中同步阻塞或无节流触发 React 整页重渲染 |

---

## 二、WebHID / 串口通信稳健性指标

1. **严格串行队列**：USB HID 通道为半双工单端点，严禁在批量读写中使用 `Promise.all` 并发发送请求，必须逐帧串行并预留硬件所需的帧间间隔（如星闪/迈从典型 `2 ~ 4 ms`）。
2. **超时熔断**：`probe()` 只读握手与常规请求-响应必须内置 `<= 1200 ms`（推荐 `800 ms`）超时熔断，杜绝死等挂死 UI。
3. **无 SN 占位防碰撞**：禁止将 USB `serialNumber` 直接作为全局主键（如 `"0123456789"` 等占位串），必须使用 `buildStableDeviceKey()`。
4. **断连、热拔插与接收器休眠恢复**：
   - 无线 2.4G 接收器在线但外设休眠时，不得弹出死循环报错；
   - 设备重新唤醒或重新插入后，能够安全恢复只读握手与能力注册；
   - `dispose()` 执行后，独占能力（如 `cap:rgb.live-frame@1`）必须释放租约并尽可能恢复硬件板载灯效。

---

## 三、硬件真实性与 UI 规范

1. **真实性铁律**：
   - 无电池设备或未读到真实电量上报时，必须返回 `hasBattery: false, batteryPercent: null`（禁止伪造百分比或估算电量）；
   - 未实现底层下发协议的控件严禁渲染为假开关。
2. **布局基准与自由风格共存规范**：
   - 推荐默认参考星闪键盘前端的双栏工作区布局（左侧同心悬浮导航栏与设备摘要卡 + 右侧等比可视化舞台与配置卡片 Deck），并通过 `<DriverWorkspaceShell>` 托管 `tabs` 以自动响应主题 `layout.navPosition`（`"left" | "bottom" | "top"`）；
   - 若开发者倾向于定制专属视觉风格，允许在遵守安全门禁与主题变量解耦的前提下编写独立工作区页面或配套 `.af-theme.json`；
   - 外层容器须预留 padding 防止卡片阴影断层；避免大片留白与过窄 `max-h` 截断列表；Mock 演示键盘默认采用常规 65% / 75% 标准配列（分体/异形配列作为可选切换项），1U 按键保持 1:1 正方形比例。
3. **全局控件强制复用**：
   - 滑块必须复用 `@astraflux/ui-kit` 的 `Slider` / `VerticalTravelSlider`，下拉选择必须复用 `Select` 或 3~4 列卡片网格 + 2D 调色板，开关复用 `Switch` / `ToggleSetting`，严禁使用原生 `<input type="range">` 与 `<select>`。
4. **主题皮肤解耦**：
   - 仅使用主题 CSS 变量（`--surface-card`、`--surface-elevated`、`--border-hairline`、`--text-primary`、`--text-secondary`、`--accent-color` 等），禁止写死 `#FFFFFF` / `#000000` 页面底色；
   - 在浅色与深色、极简光学与液态玻璃 2.0/3.0 主题下均须可读、无文字裁切与阴影断层。
5. **界面与文案洁净**：
   - 严禁调用原生 `alert()` / `confirm()` / `prompt()`；
   - 全仓库源码、配置与文档严格**零 Emoji**。

---

## 四、分级接入模式合规要求

- **模式 A（`capability-only`）**：允许 `WorkspaceComponent = null`，`manifest.provides` 至少声明 1 项有效能力（宿主自动提供轻量能力概览页）。
- **模式 B（`standalone-driver`）**：`manifest.provides` 允许为空数组 `[]`（不强制对接任何跨品牌功能插件），须提供完整 `WorkspaceComponent`。
- **模式 C（`full-driver`）**：同时提供完整 `WorkspaceComponent` 与按需声明的 `manifest.provides`。

---

## 五、自动化门禁与提交 PR 验收表

提交 PR 前必须通过 `verify-ext.mjs` 全部 6 项门禁：

```powershell
node source/tools/verify-ext.mjs <extension-dir>
```

- [ ] `manifest`：`sdkApiVersion === 1`、ID 命名、SemVer、权限白名单、`supportMode` 合法
- [ ] `security`：无 `.node` / `.exe` / `.dll`、无 `eval` / `new Function`、无刷固件与出厂校准擦除指令
- [ ] `hygiene`：无原生 `alert` / `confirm` / `prompt`、零 Emoji
- [ ] `hid-filters`：无空通配 `{}`、未申请系统键鼠输入页 `0x0001:0x0002 / 0x0006`
- [ ] `mock-truth`：脱敏 Mock 不含真实 SN、纯有线设备无虚假电量
- [ ] `anti-collision`：纯同步 `match()` 通过 8 台真实设备描述符防串包矩阵
- [ ] 附带实际测试环境说明（有线 / 2.4G 接收器 / 伴随底座 / Mock 预览）
