# OpenFlux Hub `@astraflux/ui-kit` 语义组件速查表

> **Language Notice / 多语言说明**：本文档以**简体中文**为主，所有导出名、Props 键名、CSS 变量与代码标识符均为标准英文。
>
> 源码入口：`source/src/ui-kit/index.js` · 壳层实现：`source/src/ui-kit/DriverWorkspaceShell.jsx` · 配套规范：[EXTENSION_SDK_V1.md](./EXTENSION_SDK_V1.md)

扩展在打包（`build-afext.mjs`）时将 `react`、`lucide-react` 与 `@astraflux/ui-kit` 设为 `external`，运行时直接复用宿主共享组件，零重复打包体积，并自动适配浅色/深色主题、液态玻璃 2.0/3.0 与 `layout.navPosition`（`left | bottom | top`）。

---

## 1. 统一工作区壳层（强制优先复用）

### `<DriverWorkspaceShell>`
| Prop | 类型 | 必填 | 说明 |
| :--- | :--- | :---: | :--- |
| `deviceSummary` | `DeviceSummary \| null` | 否 | 设备摘要对象（`displayName`, `vendorName`, `layoutLabel`, `connectionMode`, `connected`, `hasBattery`, `batteryPercent`, `charging`, `isMock`, `i18nLocales`） |
| `tabs` | `Array<{ id, label, icon?, badge?, disabled? }>` | 否 | 一级功能导航项（传入后自动响应主题 `layout.navPosition`） |
| `activeTabId` | `string` | 否 | 当前激活导航项 ID |
| `onTabChange` | `(tabId: string) => void` | 否 | 切换导航项回调 |
| `onBackHome` | `() => void` | 否 | 返回主页回调 |
| `featureSlots` | `object \| null` | 否 | 宿主注入的功能插件挂载槽（`device.tab`、`device.topbar.badge`、`device.stage.overlay`、`device.lighting.subtab`） |
| `slotContext` | `object \| null` | 否 | 透传给功能槽位组件的共享上下文 |
| `stage` | `ReactNode` | 否 | 主舞台内容（键盘/鼠标/耳机可视化区域） |
| `stageOverlay` | `ReactNode` | 否 | 舞台右上悬浮状态/动作卡 |
| `subTabs` | `ReactNode` | 否 | 舞台下方二级功能胶囊条 |
| `panel` | `ReactNode` | 否 | 配置表单舱区域（未传时渲染 `children`） |
| `headerExtra` | `ReactNode` | 否 | 顶栏右侧附加操作区 |
| `hideHeader` | `boolean` | 否 | 宿主统一标题栏下自动隐藏重复顶栏 |
| `navPosition` | `'left' \| 'bottom' \| 'top'` | 否 | 手动覆写导航位置（默认自动监听 `html[data-nav-position]`） |
| `i18nLocales` | `string[]` | 否 | 声明扩展已支持的语言（非中文环境下若不含当前语言，壳层自动显示「此扩展仅提供简体中文界面」徽标） |

---

## 2. 语义容器与基础控件

| 导出组件 | 核心职责 | 关键 Props |
| :--- | :--- | :--- |
| `SettingGroup` | 带标题、图标、描述与右上操作位的分组卡片 | `title`, `description`, `icon`, `action`, `variant`, `padding`, `children` |
| `SettingRow` | 左文案说明 + 右控件的标准配置行 | `label`, `description`, `icon`, `badge`, `control`, `disabled` |
| `ToggleSetting` | `SettingRow` + `Switch` 快捷组合 | `label`, `description`, `checked`, `onChange`, `disabled` |
| `BatteryPill` | 真实电量徽标（`hasBattery === false` 时返回 `null`） | `hasBattery`, `percent` / `batteryPercent`, `charging`, `size` |
| `Button` | 主题化按钮 | `variant`, `size`, `icon`, `disabled`, `onClick` |
| `Card` / `Panel` | 卡片 / 面板容器 | `variant`, `padding`, `className` |
| `Input` | 主题化输入框 | `value`, `onChange`, `placeholder`, `disabled` |
| `Switch` | 开关控件 | `checked`, `onChange`, `disabled` |
| `Slider` | 物理手感水平滑块（**只读复用，严禁私改底层**） | `min`, `max`, `step`, `value`, `onChange`, `disabled` |
| `VerticalTravelSlider` | 高精度磁轴垂直行程滑块（**只读复用**） | `min`, `max`, `step`, `value`, `onChange` |
| `Select` | 主题化单选下拉框 | `value`, `options`, `onChange`, `placeholder` |
| `Badge` | 状态徽标 | `variant`, `size`, `className` |
| `Modal` | 统一弹窗（替代原生 `alert/confirm/prompt`） | `isOpen`, `onClose`, `title`, `children` |
| `Tabs` / `SegmentedPill` | 标签切换 / 胶囊分段控制器 | `items` / `options`, `value`, `onChange` |
| `OptionChipGroup` | 选项芯片组 | `options`, `value`, `onChange` |
| `SidebarItem` | 统一侧栏导航项 | `active`, `icon`, `label`, `badge`, `disabled`, `onClick` |

---

## 3. 外设高频专用组件

- **`SparkKeyPickerDeck` / `SPARK_FULL_104_COORDINATES`**：通用键位选择盘与标准 104 坐标表。
- **`KeyTravelIndicator`**：实时按键触发行程可视化指示器。
- **`MagneticSwitchVisualizer`**：四方磁轴原理可视化组件（自动跟随主题 `switchSvgStyle`）。
- **`AdvancedKeyDemoStage` / `ADVANCED_KEY_SCENARIOS`**：原创高级键（SOCD / RS / LT / DKS / MT / TGL）原理演示动画。
- **`InlineNumberBadge`**：等宽数字徽标（`tabular-nums`）。
- **`LiquidMenuPortal` / `HostOverlayPortal`**：挂载到 `document.body` 的防裁切浮层容器。
- **`LuminousMicroBadge` / `HairlineDivider` / `GlassEffectContainer` / `GlassButton`**：液态玻璃 3.0 辅助原语。

---

## 4. 主题 CSS 令牌与红线速查

| 令牌 | 职责 |
| :--- | :--- |
| `--surface-canvas` / `--surface-card` / `--surface-elevated` | 页面画布 / 标准卡片 / 次级抬升表面 |
| `--surface-glass-card` / `--surface-glass-subcard` | 液态玻璃卡片 / 内嵌子卡片底色 |
| `--border-hairline` / `--border-subtle` | 细描边 / 极细分割线 |
| `--text-primary` / `--text-secondary` / `--text-muted` | 主文字 / 次级文字 / 辅助弱化文字 |
| `--accent-color` / `--accent-soft` / `--accent-text` | 强调色 / 强调浅底 / 强调底色前景色 |
| `--radius-panel` / `--radius-card` / `--radius-subcard` / `--radius-control` / `--radius-pill` | 同心嵌套圆角体系 |

**强制禁忌**：
- 严禁使用浏览器原生 `<input type="range">` 与 `<select>`；
- 严禁调用原生 `alert()` / `confirm()` / `prompt()`；
- 严禁写死 `#FFFFFF` / `#000000` 页面底色；
- 严禁引入任何 Emoji 字符。
