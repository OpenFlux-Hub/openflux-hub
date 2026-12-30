# OpenFlux Hub 主题开发 SDK 完整规范 (v1.2 · 单文件主题包与布局自由化架构)

> **Language Notice / 多语言说明**：本文档当前以**简体中文**为权威规范版本，所有 JSON 键名、枚举值与 CSS 变量均为标准英文标识符。欢迎社区提交英文/日文翻译 PR。

本规范定义 **OpenFlux Hub** 主题引擎（`sdkVersion: "1.0.0"`，向下兼容 `AstraFlux-HUB` 单文件集合包扩展）的完整开发协议。主题开发者仅需编写**单个 `.af-theme.json` 集合文件**，即可同时打包：

1. **色彩与明暗双套调色板**（`palette.light` / `palette.dark`）
2. **离线内置字体与本机系统字体**（`typography`，原生支持 `system:<本机字体名>`）
3. **材质风格、圆角体系、窗口/组件边框策略与光学折射参数**（`style` / `surfaces`）
4. **11 类 UI 组件外观预设覆盖**（`components`）
5. **动效策略与四方磁轴 SVG 样式**（`motion` / `switchSvgStyle`）
6. **主题管理页专属缩略演示图接口**（`preview.bannerSvg` / `preview.bannerDataUrl` / `tagline` / `badge`）
7. **单文件内置壁纸接口**（`bundledWallpaper`：绑定内置壁纸 ID，或直接内嵌动态 SVG / 图片数据）
8. **作用域安全 CSS 深度定制接口**（`customCss`：通过 `{{THEME_ROOT}}` 实现 45° 斜切机甲窗口、自定义边框光效、零胶囊改造等深度皮肤）

开发者完成单个 `.af-theme.json` 后，用户只需在软件内点击 **外观与主题 → 导入主题** 即可一键完成全部样式、缩略图、壁纸与自定义皮肤的导入与应用。

- 入门模板：`source/src/theme/templates/starter-theme.af-theme.json`
- 底部 Dock 布局最小示例：[`docs/theme-sdk/examples/bottom-dock-minimal.af-theme.json`](./examples/bottom-dock-minimal.af-theme.json)

---

## 1. 单文件集合主题包格式与体积约定

- **文件扩展名**：`.af-theme.json`（兼容 `.json` 导入）
- **编码格式**：UTF-8（无 BOM）标准 JSON
- **单文件体积上限**：`512 KB`（按 UTF-8 字节长度计算）
- **最小必填字段（导入严格校验）**：
  - `sdkVersion`: 必须为 `"1.0.0"`（主版本号必须为 `1`，匹配 `^1\.\d+\.\d+$`）
  - `meta.id`: 2–64 位 kebab-case 唯一标识（`^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$`）
  - `meta.name`: 1–64 字符的展示名称

---

## 2. `ThemeManifest` 完整字段清单

### 2.1 `meta` 元信息
| 字段 | 类型 | 限制 / 默认值 | 说明 |
|---|---|---|---|
| `meta.id` | `string` | 必填，kebab-case，2–64 字符 | 主题唯一标识符（映射至 `html[data-theme-id]`） |
| `meta.name` | `string` | 必填，1–64 字符 | 主题管理页展示名称 |
| `meta.version` | `string` | 可选，0–24 字符，默认 `"1.0.0"` | 主题作者版本号 |
| `meta.author` | `string` | 可选，0–64 字符 | 主题作者名称 |
| `meta.description` | `string` | 可选，0–240 字符 | 主题简介 |

### 2.2 `colorMode` 默认明暗偏好
- 允许值：`"light"` | `"dark"` | `"system"`（默认 `"system"`）。导入或切换该主题时会自动切至其声明的明暗偏好。

### 2.3 `palette` 色彩体系与排版对比
- `palette.modeType`：允许 `"neutral"`（中性工作室） | `"tinted"`（微醺着色） | `"high-contrast"`（高对比）
- `palette.light` 与 `palette.dark` 均包含以下 10 个颜色 Token（仅允许 Hex / `rgb()` / `rgba()` / `hsl()` / `hsla()`）：

| 字段 | 职责说明 | 默认浅色 (`astraflux-default`) | 默认深色 (`astraflux-default`) |
|---|---|---|---|
| `accent` | 主强调色（按钮、选态、重点读数） | `#3C61F2` | `#4F74FF` |
| `accentHover` | 主强调色悬停态 | `#2E52DF` | `#6687FF` |
| `accentText` | 强调色背景上的前景色（建议 ≥ 4.5:1） | `#FFFFFF` | `#FFFFFF` |
| `surfaceCanvas` | 最底层应用画布背景 | `#EBEDF0` | `#141416` |
| `surfaceCard` | 标准卡片 / 弹窗主体表面 | `#FFFFFF` | `#1C1C1F` |
| `surfaceElevated` | 次级抬升容器 / 输入框底色 | `#F5F6F8` | `#26262A` |
| `textPrimary` | 主正文与标题文字 | `#1A1C1F` | `#EDEDEF` |
| `textSecondary` | 次级说明文字与侧栏未激活项 | `#52565E` | `#9EA0A8` |
| `textMuted` | 弱化辅助信息与占位符 | `#7F8590` | `#757680` |
| `borderHairline` | 微细发丝分割线与卡片边框 | `rgba(26, 28, 31, 0.10)` | `rgba(255, 255, 255, 0.09)` |

### 2.4 `typography` 字体与缩放（内置离线字体 + 本机系统字体）
| 字段 | 允许值 / 范围 | 说明 |
|---|---|---|
| `typography.uiFont` | 内置标识 或 `"system:<本机字体族名>"` | 正文与通用控件字体 |
| `typography.titleFont` | 内置标识 或 `"system:<本机字体族名>"` | 标题与设备型号展示字体 |
| `typography.monoFont` | 内置标识 或 `"system:<本机字体族名>"`（推荐 `"jetbrains-mono"`） | 行程毫米、回报率等 `tabular-nums` 等宽数字 |
| `typography.baseSizeScale` | `number`（`0.85` ~ `1.25`，默认 `1.0`） | 全局字体缩放系数 |
| `typography.textContrast` | `"standard"` \| `"enhanced"` \| `"high"` | 文字对比度档位（默认 `"enhanced"`） |

**1) 内置离线字体族与 CSS Font Stack 映射：**
- `misans` / `misans-medium` / `misans-semibold` / `misans-heavy` → `"MiSans", "Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif`（当前默认内置离线无衬线字体，覆盖 400/500/600/700/900）
- `noto-sans` → `"Noto Sans SC", "Source Han Sans SC", "思源黑体", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif`
- `smiley-sans` → `"Smiley Sans", "Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif`
- `pangmen` → `"PangMenZhengDao", "Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif`
- `jetbrains-mono` → `"JetBrains Mono", "Cascadia Mono", ui-monospace, Consolas, "Noto Sans SC", monospace`
- `system-ui` → `system-ui, -apple-system, "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif`

**2) 本机系统字体协议（`system:<FamilyName>`）：**
- 任何操作系统已安装字体均可通过 **`system:` 前缀** 指定，例如：
  - `"uiFont": "system:Microsoft YaHei UI"`
  - `"titleFont": "system:HarmonyOS Sans SC"`
  - `"monoFont": "system:Cascadia Code"`
- 运行时引擎自动将 `system:Cascadia Code` 解析为 `"Cascadia Code", <内置安全回退字体栈>`；即使目标用户电脑未安装该字体，也会无缝回退至离线内置字体而不会排版错乱。
- **安全校验**：字体族名长度限制 `1–64` 字符，仅允许中英日韩文字、数字、空格与 `._-+()`，严禁分号、引号、花括号等 CSS 注入字符；未加 `system:` 前缀的未知裸字体名（如 `"Arial"`）会被拒绝并回退至默认值以保持向后安全契约。

### 2.5 `style` 与 `surfaces` 界面风格、圆角、边框与光学参数
| 字段 | 允许值 / 范围 | 说明 |
|---|---|---|
| `style.preset` | `"minimal-optics"` \| `"liquid-glass-2"` \| `"apple-glass"` \| `"solid-clean"` \| `"compact-pro"` | 整体材质预设（默认 `"liquid-glass-2"`；`compact-pro` 配合 `apple` 圆角自动启用紧凑圆角覆写） |
| `style.radiusScale` | `"apple"` \| `"sharp"` \| `"pill"` | 苹果嵌套圆角 / 利落方角 / 胶囊圆角 |
| `style.glassOpacity` | `number`（`0.35` ~ `1.0`，默认 `1.0`） | 高性能模式下玻璃卡片不透明度 |
| `style.glassBlur` | `number`（`0` ~ `32`，单位 `px`，默认 `0`） | 高性能模式下面板/胶囊的高斯模糊半径（联动 `--glass-blur` 与 `--glass-capsule-blur`） |
| `style.borderStyle` | `"hairline"` \| `"solid"` \| `"none"` | 全局边框策略（微细发丝线 / 实色边框 / 无边框） |
| `style.borderWidth` | `number`（`0` ~ `2`，单位 `px`，默认 `1`） | 边框线宽 |
| `surfaces.glassOptics` | `"balanced"` \| `"crystal"` | 液态玻璃光学风格（平衡清晰 / 极致通透） |
| `surfaces.glassOverlayMode` | `"liquid"` \| `"translucent"` \| `"frosted"` | 浮层/卡片覆盖层材质模式（`data-glass-overlay`） |

#### 2.5.1 官方 6 套内置主题清单（`defaultThemes.js`）
| 序号 | 主题 ID | 展示名称 | 材质预设 | 圆角体系 | 默认明暗 | 设计定位 |
|---|---|---|---|---|---|---|
| 1 | `astraflux-default` | 液态玻璃 2.0 极简光学 | `liquid-glass-2` | `apple` | `system` | 出厂默认：光学凸面折射 + 菲涅耳高光描边 + 可调 `0~32px` 模糊 |
| 2 | `bento-white-studio` | Bento Studio 极简白便当 | `solid-clean` | `apple` | `light` | 纯净雪白画布 + 微浮雕软阴影纯白卡片 + 钴蓝下划线标签 |
| 3 | `rog-20th-anniversary` | ROG 20周年 黑金机甲 | `compact-pro` | `sharp` | `dark` | 黑曜石 + 香槟金 + 45° 斜切机甲 + 零胶囊设计 + 20周年矢量徽标与专属壁纸 |
| 4 | `midnight-slate` | Midnight Slate 深邃石板 | `apple-glass` | `apple` | `dark` | 低眩光深蓝石板磨砂 + 天青左侧指示条 + 机械斜角键帽 |
| 5 | `graphite-pro` | Graphite Pro 专业石墨 | `compact-pro` | `sharp` | `dark` | 高对比全实色方角 + 琥珀高亮 + 紧凑高密度电竞仪器风 |
| 6 | `warm-paper` | Warm Paper 暖调宣纸 | `solid-clean` | `pill` | `light` | 温和纸感暖白全实色 + 胶囊圆角 + 琥珀强调 |

### 2.6 `components` 11 类组件库外观预设覆盖
| 组件名 | 可配置字段 | 允许枚举值 | 默认值 |
|---|---|---|---|
| `button` | `variant` | `"solid"` \| `"soft"` \| `"outline"` | `"solid"` |
| `button` | `radiusMode` | `"inherit"` \| `"pill"` \| `"sharp"` | `"inherit"` |
| `card` | `elevation` | `"glass"` \| `"flat"` \| `"bordered"` | `"glass"` |
| `card` | `borderStyle` | `"hairline"` \| `"solid"` \| `"none"` | `"hairline"` |
| `panel` | `variant` | `"glass"` \| `"solid"` \| `"bordered"` | `"glass"` |
| `sidebar` | `activeIndicator` | `"pill"` \| `"left-bar"` \| `"soft-pill"` | `"pill"` |
| `sidebar` | `density` | `"comfortable"` \| `"compact"` | `"comfortable"` |
| `input` | `variant` | `"filled"` \| `"outlined"` | `"filled"` |
| `switch` | `trackStyle` | `"apple-pill"` \| `"square-toggle"` | `"apple-pill"` |
| `slider` | `thumbStyle` | `"circle"` \| `"pill"` | `"circle"` |
| `badge` | `variant` | `"soft"` \| `"outline"` \| `"solid"` | `"soft"` |
| `modal` | `backdropStyle` | `"blur"` \| `"dim"` | `"blur"` |
| `tabs` | `variant` | `"pill"` \| `"underline"` | `"pill"` |
| `keycap` | `style` | `"apple-soft"` \| `"mechanical-bevel"` \| `"flat"` | `"apple-soft"` |

### 2.7 `motion` 动效策略
| 字段 | 类型 / 允许值 | 默认值 | 说明 |
|---|---|---|---|
| `motion.enabled` | `boolean` | `true` | 是否启用主题微动效 |
| `motion.pageTransition` | `"slide-fade"` \| `"crossfade"` \| `"none"` | `"slide-fade"` | 页面切换动画风格 |
| `motion.componentEntrance` | `boolean` | `true` | 组件入场动画开关 |
| `motion.pressFeedback` | `boolean` | `true` | 按钮按压缩放反馈开关 |
| `motion.sidebarSlide` | `boolean` | `true` | 侧边栏滑入/切换过渡开关 |
| `motion.hoverLift` | `boolean` | `true` | 交互卡片悬停微抬起开关 |

### 2.8 四方磁轴 SVG 可视化配置
| 字段 | 类型 / 允许值 | 默认值 | 说明 |
|---|---|---|---|
| `switchSvgStyle` | `"crystal"` \| `"cad"` \| `"glacier"` | `"crystal"` | 四方磁轴外观样式（冰晶透视版 / 精密 CAD 线框 / 冰川蓝磨砂版）；兼容别名 `"ice-crystal"` / `"tech-blueprint"` / `"glacier-edition"` |
| `switchDotGrid` | `boolean` | `false` | 是否显示背景 5×5 点阵参考网格（默认关闭） |
| `switchMagneticLines` | `boolean` | `false` | 是否显示底部霍尔芯片与动态磁感线（默认关闭） |

### 2.9 `preview` 主题管理缩略演示图接口（可选）
用于在「外观设置 → 主题管理」卡片中展示专属视觉横幅（渲染高度 `64px`，即 Tailwind `h-16`）：

| 字段 | 类型 | 上限 / 说明 |
|---|---|---|
| `preview.bannerSvg` | `string` | 可选，≤ `24 KB` 的内联 `<svg viewBox="0 0 400 66" ...>...</svg>` 字符串（推荐 `6:1` 宽幅画布比例以精准贴合 `h-16` 展示横条）。导入时自动执行 XSS 清洗（剔除 `<script>`、`<foreignObject>`、`on*` 事件与外链 `url()`）。 |
| `preview.bannerDataUrl` | `string` | 可选，≤ `128 KB` 的 `data:image/(png\|jpeg\|webp\|avif\|svg+xml);base64,...` 缩略图。当 `bannerSvg` 与 `bannerDataUrl` 同时存在时优先使用 `bannerSvg`。 |
| `preview.tagline` | `string` | 可选，0–36 字符的右下角标语（如 `"CYBER // GOLD"`）。 |
| `preview.badge` | `string` | 可选，0–24 字符的辅助标签（如 `"CHAMFER"`）。 |

> **自动微缩预览兜底**：若开发者未填写 `bannerSvg` / `bannerDataUrl`，软件会自动根据主题的 `palette`、`style.preset`、`style.radiusScale`、`components.sidebar.activeIndicator`、`components.tabs.variant` 与 `components.keycap.style` 实时绘制一套高还原度的**微缩 HUB 界面预览图**，不会留白。

## 2.10 `bundledWallpaper` 单文件内置壁纸接口（可选）
允许开发者把配套壁纸直接封装在同一个 `.af-theme.json` 文件中；用户导入或切换该主题时自动写入本地 IndexedDB 并立即激活，重启软件后依然自动恢复：

| 字段 | 类型 | 限制 / 说明 |
|---|---|---|
| `bundledWallpaper.presetId` | `string` | 绑定软件内置 23 套动态壁纸 ID（如 `"af-svg-rog-20th"`、`"af-ripple-obsidian-flux"`、`"default"`）。 |
| `bundledWallpaper.svgMarkup` | `string` | 内联矢量动态壁纸 `<svg ...>...</svg>`（≤ `128 KB`，支持纯 SVG 渐变与 SMIL/CSS 动画，自动净化脚本标签）。 |
| `bundledWallpaper.dataUrl` | `string` | 内联静态图片 `data:image/(png\|jpeg\|webp\|avif\|svg+xml);base64,...`（≤ `256 KB`）。 |
| `bundledWallpaper.name` | `string` | 壁纸库中显示的名称（0–64 字符）。 |
| `bundledWallpaper.mode` | `"light"` \| `"dark"` \| `"all"` | 壁纸写入槽位范围，默认跟随主题 `colorMode`（若为 `system` 则同步至 `"all"`）。 |
| `bundledWallpaper.blurPx` | `number` | 初始壁纸高斯模糊半径（`0` ~ `32`，默认 `0`）。 |
| `bundledWallpaper.brightnessPct` | `number` | 初始壁纸亮度百分比（`30` ~ `150`，默认 `98`）。 |
| `bundledWallpaper.bgHex` | `string` | 底层画布兜底纯色（如 `"#070709"`）。 |

> 优先级：`svgMarkup` / `dataUrl`（打包独立自定义壁纸，自动分配 ID `theme-wp-<meta.id>`）优先于 `presetId`。

### 2.11 `customCss` 作用域深度样式定制接口（可选）
当基础 Token 与 11 类组件枚举仍不足以表达特殊视觉语言（例如 **45° 机甲切角窗口、斜切高光描边、零胶囊方正顶栏、定制金属拉丝键帽、定制垂直滑块轨道**）时，可在 `customCss` 中编写最多 `32 KB` 的样式规则：

- **强制作用域占位符 `{{THEME_ROOT}}`**：
  - 运行时 `applyThemeToDom()` 会自动把所有 `{{THEME_ROOT}}` 替换为 `html[data-theme-id="<你的 meta.id>"]`，并注入 `<style id="af-theme-custom-css">`；
  - 切换至其他主题时，该 `<style>` 标签内容会**瞬间清空**，绝对不会污染其他主题！
- **示例**：
  ```css
  {{THEME_ROOT}} {
    --radius-pill: 2px !important;
  }
  {{THEME_ROOT}} .af-lg-card {
    clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px));
    border: 1px solid rgba(223, 185, 106, 0.32) !important;
  }
  ```

---

## 3. 窗口、圆角、组件边框与视觉皮肤设计实战手册

### 3.1 圆角体系（`style.radiusScale` 与 `--radius-*` 嵌套比例）
AstraFlux-HUB 采用严格嵌套圆角公式（外层圆角 ≈ 内层圆角 + 内边距），3 套内置圆角梯度如下：

| CSS 变量 | `apple`（默认） | `sharp`（利落方角） | `pill`（胶囊柔和） | 典型作用域 |
|---|---|---|---|---|
| `--radius-modal` | `28px` | `8px` | `32px` | 居中弹窗主外壳（`AppearanceHubModal` / DKS 弹窗） |
| `--radius-window` | `16px` | `8px` | `20px` | 顶层窗口框架 |
| `--radius-panel` | `22px` | `6px` | `26px` | 侧栏、键盘主舞台、左右操作面板 |
| `--radius-card` | `18px` | `6px` | `24px` | 内容卡片、下拉菜单浮层 |
| `--radius-subcard` | `16px` | `4px` | `20px` | 嵌套子卡、次级分组块 |
| `--radius-control` | `12px` | `4px` | `16px` | 侧栏导航项、分段选项卡容器 |
| `--radius-control-inner` | `8px` | `3px` | `12px` | 下拉菜单选项行、分段选项卡滑块 |
| `--radius-btn` / `--radius-input` | `12px` | `6px` | `999px` | 主/次按钮、下拉触发框、输入框 |
| `--radius-keycap` | `10px` | `4px` | `14px` | 虚拟键盘键帽 |
| `--radius-pill` | `9999px` | `9999px` | `9999px` | 徽章、胶囊状态条、顶栏按钮 |

**零胶囊（Zero-Pill）硬核方角/机甲改造配方**：
若不希望出现椭圆胶囊按钮或徽章，除了将 `style.radiusScale` 设为 `"sharp"`、`components.button.radiusMode` 设为 `"sharp"`、`components.switch.trackStyle` 设为 `"square-toggle"` 外，可在 `customCss` 中补充：
```css
{{THEME_ROOT}} {
  --radius-pill: 2px !important;
}
{{THEME_ROOT}} .af-lg-capsule,
{{THEME_ROOT}} .af-segmented-capsule,
{{THEME_ROOT}} .af-badge,
{{THEME_ROOT}} .af-win-ctrl-btn,
{{THEME_ROOT}} button.rounded-full {
  border-radius: 2px !important;
}
```

### 3.2 窗口与卡片的 45° 斜切机甲设计配方
使用 `clip-path: polygon(...)` 切出右上角与左下角 45° 机械倒角，并用线性渐变伪元素补全切口边缘的高光线条（避免 `clip-path` 切掉常规 `border` 导致缺口）：
```css
{{THEME_ROOT}} .af-lg-panel,
{{THEME_ROOT}} .af-lg-card,
{{THEME_ROOT}} .af-modal-card {
  clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px));
  border-radius: 2px !important;
  box-shadow: inset 0 1px 0 rgba(223, 185, 106, 0.22), 0 10px 28px -12px rgba(0, 0, 0, 0.72) !important;
}
```
> **提示**：切勿对包含溢出悬浮下拉菜单的容器直接加 `clip-path`（下拉菜单已通过 `LiquidMenuPortal` 挂载至 `document.body`，不受父容器 `clip-path` 裁切影响）。

### 3.3 组件边框与单缝光学边界（防双层边框设计）
- **实色 / 紧凑主题（`solid-clean` / `compact-pro`）**：边框直接由 `style.borderWidth`、`style.borderStyle`、`components.card.borderStyle` 与 `--border-hairline` 控制。
- **液态玻璃 2.0 主题（`liquid-glass-2`）**：为彻底消除浅色模式下"CSS border + 光学外圈"叠成双层边框的伪影，液态玻璃容器使用单缝光学环变量渲染外边框（原 `border-width: 0`）：
  - `data-comp-card-border="hairline"`：呈现极细单缝光学描边 + 顶部菲涅耳高光；
  - `data-comp-card-border="none"`：隐藏外环，仅保留柔和光学立体感；
  - `data-comp-card-border="solid"`：增强为清晰高对比实线边界。
- 开发者在 `customCss` 中如需自定义液态玻璃描边强弱，可直接覆写：
  `--af-lg2-outer-ring-card`、`--af-lg2-inner-rim-card`、`--af-lg2-outer-ring-panel`、`--af-lg2-inner-rim-panel`。

### 3.4 核心稳定 DOM 类名与皮肤挂载点清单
| 区域 / 组件 | 稳定选择器 | 说明 |
|---|---|---|
| 窗口外壳 / 顶栏 / 侧栏 | `.app-shell`, `.app-titlebar`, `.sidebar`, `.af-win-ctrl-btn` | 应用框架、标题栏胶囊、左侧导航栏与窗口控制按钮 |
| 玻璃与卡片层级 | `.af-lg-panel`, `.af-lg-card`, `.af-lg-subcard`, `.af-lg-capsule`, `.af-segmented-capsule` | 面板、卡片、次级块、悬浮胶囊、分段选项卡 |
| 弹窗与下拉菜单 | `.af-modal-backdrop`, `.af-modal-card`, `.af-select-trigger`, `.af-select-dropdown` | 居中模态框与 Portal 悬浮下拉框 |
| 侧栏激活项 | `.af-sidebar-item`, `.af-sidebar-item[data-active="true"]` | 配合 `data-sidebar-indicator="left-bar\|pill\|soft-pill"` 定制渐变扫光 |
| 键帽与主按钮 | `.af-keycap`, `.af-btn`, `.af-badge`, `.af-switch-track` | 虚拟键盘矩阵与常用控件 |
| 行程垂直滑块 | `.vtravel-slider`, `.vtravel-track`, `.vtravel-fill`, `.vtravel-thumb` | 触发配置中的垂直行程标尺（无需改源码，纯 CSS 即可换肤） |

---

## 4. DOM 属性与 CSS 变量完整映射表

`source/src/theme/themeEngine.js` 在运行时将解析后的主题写入 `document.documentElement`（`<html>`）：

### 4.1 Root DOM Attributes
- `data-theme`: `"light"` | `"dark"`（并同步切换 `.dark` class）
- `data-performance-mode`: `"high"` | `"concise"`
- `data-theme-style`: `style.preset`
- `data-theme-id`: `meta.id`
- `data-theme-transitioning`: `"true"` | `"false"`（明暗切换时在高性能模式下保持 `280ms` 双层淡入淡出）
- `data-wallpaper-active`: `"true"` | `"false"`
- `data-sidebar-indicator`: `components.sidebar.activeIndicator`
- `data-sidebar-density`: `components.sidebar.density`
- `data-switch-style`: `components.switch.trackStyle`
- `data-slider-thumb`: `components.slider.thumbStyle`（`"circle"` | `"pill"`）
- `data-badge-style`: `components.badge.variant`（`"soft"` | `"outline"` | `"solid"`）
- `data-modal-backdrop`: `components.modal.backdropStyle`（`"blur"` | `"dim"`）
- `data-keycap-style`: `components.keycap.style`
- `data-page-transition`: `motion.pageTransition`
- `data-motion-enabled`: `"true"` | `"false"`（`motion.enabled` 且非简洁模式时为 `"true"`）
- `data-motion-entrance`: `"true"` | `"false"`（对应 `motion.componentEntrance`）
- `data-motion-press`: `"true"` | `"false"`（对应 `motion.pressFeedback`）
- `data-motion-sidebar-slide`: `"true"` | `"false"`（对应 `motion.sidebarSlide`）
- `data-motion-hover-lift`: `"true"` | `"false"`（对应 `motion.hoverLift`）
- `data-switch-svg-style`: `switchSvgStyle`（`"crystal"` | `"cad"` | `"glacier"`）
- `data-switch-dot-grid`: `"true"` | `"false"`（对应 `switchDotGrid`）
- `data-switch-magnetic-lines`: `"true"` | `"false"`（对应 `switchMagneticLines`）
- `data-radius-preset`: `style.radiusScale`（`"sharp"` | `"apple"` | `"pill"`）

**`applyThemeToDom` 额外写入的 `root.dataset` 实时样式钩子：**
- `data-text-contrast`: `"standard"` | `"enhanced"` | `"high"`
- `data-glass-optics`: `"balanced"` | `"crystal"`
- `data-glass-overlay`: `"liquid"` | `"translucent"` | `"frosted"`
- **11 类组件预设实时钩子（14 个 `data-comp-*` 属性）**：
  - `data-comp-button-variant` (`"solid"` | `"soft"` | `"outline"`), `data-comp-button-radius` (`"inherit"` | `"pill"` | `"sharp"`)
  - `data-comp-card-variant` (`"glass"` | `"flat"` | `"bordered"`), `data-comp-card-border` (`"hairline"` | `"solid"` | `"none"`)
  - `data-comp-panel-variant` (`"glass"` | `"solid"` | `"bordered"`)
  - `data-comp-sidebar-active` (`"pill"` | `"left-bar"` | `"soft-pill"`), `data-comp-sidebar-density` (`"comfortable"` | `"compact"`)
  - `data-comp-input-variant` (`"filled"` | `"outlined"`), `data-comp-tabs-variant` (`"pill"` | `"underline"`)
  - `data-comp-switch-variant` (`"apple-pill"` | `"square-toggle"`), `data-comp-keycap-variant` (`"apple-soft"` | `"mechanical-bevel"` | `"flat"`)
  - `data-comp-slider-thumb` (`"circle"` | `"pill"`), `data-comp-badge-variant` (`"soft"` | `"outline"` | `"solid"`), `data-comp-modal-backdrop` (`"blur"` | `"dim"`)

### 4.2 CSS Custom Properties
| 分类 | 变量列表 |
|---|---|
| **苹果嵌套圆角** | `--radius-modal`, `--radius-window`, `--radius-panel`, `--radius-card`, `--radius-subcard`, `--radius-control`, `--radius-control-inner`, `--radius-btn`, `--radius-input`, `--radius-stage`, `--radius-keycap`, `--radius-pill` |
| **语义表面** | `--surface-canvas`, `--surface-card`, `--surface-elevated`, `--surface-glass`, `--surface-glass-card`, `--surface-glass-modal`, `--surface-glass-subcard`, `--surface-solid-primary`, `--surface-solid-secondary` |
| **语义文字与边框** | `--text-primary`, `--text-secondary`, `--text-tertiary`, `--text-muted`, `--text-disabled`, `--border-hairline`, `--border-subtle` |
| **强调色** | `--accent-color`, `--accent-hover`, `--accent-soft`, `--accent-text` |
| **字体** | `--font-sans`, `--font-title`, `--font-display`, `--font-mono`, `--font-size-scale` |
| **毛玻璃与壁纸** | `--glass-blur`, `--glass-capsule-blur`, `--glass-alpha`, `--glass-backdrop`, `--af-lg2-panel-bg`, `--af-lg2-card-bg`, `--af-lg2-subcard-bg`, `--af-lg2-capsule-bg`, `--af-lg2-tab-inactive-bg`, `--af-lg2-tab-inactive-hover-bg`, `--wallpaper-image`, `--wallpaper-blur`, `--wallpaper-brightness`, `--window-background-alpha`, `--wallpaper-surface-primary`, `--wallpaper-surface-secondary` |
| **组件级 Token** | `--comp-btn-radius`, `--comp-btn-bg`, `--comp-btn-text`, `--comp-btn-border`, `--comp-card-radius`, `--comp-card-bg`, `--comp-card-border`, `--comp-card-shadow`, `--comp-panel-radius`, `--comp-panel-bg`, `--comp-panel-border`, `--comp-input-radius`, `--comp-input-bg`, `--comp-input-border`, `--comp-sidebar-radius`, `--comp-sidebar-active-bg`, `--comp-sidebar-active-text`, `--comp-switch-radius`, `--comp-switch-bg-on`, `--comp-switch-bg-off`, `--comp-slider-track`, `--comp-slider-fill`, `--comp-slider-thumb`, `--comp-slider-thumb-width`, `--comp-slider-thumb-height`, `--comp-slider-thumb-radius`, `--comp-badge-radius`, `--comp-modal-radius`, `--comp-modal-backdrop-filter`, `--comp-modal-backdrop-bg`, `--comp-tabs-radius`, `--comp-keycap-radius`, `--comp-keycap-shadow` |
| **动效时长与距离** | `--motion-duration-press`, `--motion-duration-fast`, `--motion-duration-base`, `--motion-duration-page`, `--motion-duration-theme`, `--motion-distance-page` |
| **四方磁轴可视化** | `--switch-svg-style`, `--switch-dot-grid`, `--switch-magnetic-lines` |
| **兼容桥接变量** | `--bg-primary`, `--bg-secondary`, `--bg-tertiary`, `--primary-color`, `--primary-color-hover`, `--info-color`, `--border-color`, `--line-color`, `--col-divider-color`, `--modal-bg-color`, `--menu-bg-color`, `--btn-primary-bg`, `--btn-primary-text`, `--btn-secondary-bg`, `--btn-secondary-text`, `--switch-bg-on`, `--switch-bg-off` |

---

## 5. 性能模式（简洁模式）与无障碍降级规则

当软件设置为 **`concise`（简洁模式）** 时，无论主题 JSON 如何配置，引擎将强制执行以下降级：
1. `--glass-blur: 0px`、`--glass-alpha: 1`、`--glass-backdrop: none`；CSS 规则强制所有容器 `backdrop-filter: none !important`。
2. `--wallpaper-blur: 0px`、`--window-background-alpha: 1`，壁纸层仅保留亮度过滤，不做高斯模糊渲染。
3. `--comp-card-bg` 与 `--comp-panel-bg` 强制回退为实色不透明表面。
4. 所有 `--motion-duration-*` 归零（`0ms`），`--motion-distance-page: 0px`，动画/过渡时长压降至 `0.01ms`。
5. 当操作系统开启 `prefers-reduced-motion: reduce` 时，页面入场/弹窗缩放/悬停位移自动禁用，按压反馈降级为轻微亮度变化。

---

## 6. 安全与 CSS / SVG 注入防御规范

第三方 `.af-theme.json` 属于不可信外部输入，`themeSchema.js` 在解析阶段强制执行多层沙箱清洗：
1. **原型链污染剥离（`stripPrototypePollution`）**：递归过滤 `__proto__`、`constructor`、`prototype` 键。
2. **禁止危险 Token 字符与函数**：颜色与字体字段中任何包含 `;`、`{`、`}`、`</style`、`@import`、`javascript:`、`vbscript:`、`data:text/html`、`expression(`、`url(`、`\` 的字符串均被拦截并回退至默认安全值。
3. **颜色与字体白名单**：
   - 颜色只接受标准 `#RGB` / `#RGBA` / `#RRGGBB` / `#RRGGBBAA`、`rgb()` / `rgba()`、`hsl()` / `hsla()`。
   - 字体接受 5 套内置 ID（`noto-sans` / `smiley-sans` / `pangmen` / `jetbrains-mono` / `system-ui`）或安全正则校验通过的本机字体令牌 `system:<FamilyName>`。
4. **内联 SVG 净化（`preview.bannerSvg` / `bundledWallpaper.svgMarkup`）**：强制剥离 `<script>`、`<foreignObject>`、`<iframe>`、`<object>`、`<embed>`、`on*` 事件属性、`javascript:`/`vbscript:` 链接及外链 `url(http/https/file)`。
5. **自定义 CSS 净化（`customCss`）**：强制剥离 `</style>`、`<script>`、`@import`、`@charset`、`javascript:`、`vbscript:`、`expression()`、`behavior:`、`-moz-binding:` 及所有远程/本地文件 `url(...)`（仅放行站内 SVG 滤镜 `url(#id)` 与安全 `data:image/*`）。
6. **数值边界钳制与体积上限**：单文件 ≤ `512 KB`（UTF-8）；`glassOpacity` (`0.35–1.0`)、`glassBlur` (`0–32`)、`borderWidth` (`0–2`)、`baseSizeScale` (`0.85–1.25`)。

---

## 7. 开发者打包、自检与软件内一键导入流程

1. **复制模板**：
   - 轻量配色模板：`source/src/theme/templates/starter-theme.af-theme.json`
   - 完整单文件集合包（含缩略图 + 内联壁纸 + 斜切 `customCss` + 本机字体）：`主题开发文档/examples/cyber-gold-chamfer.af-theme.json`
2. **定制主题内容**：
   - 修改 `meta.id`（全小写 kebab-case，避免与官方 6 套内置 ID 重名）与 `meta.name`；
   - 按第 2 节配置 `palette`、`typography`、`style`、`components`、`preview`、`bundledWallpaper` 与 `customCss`；
   - 确保 `accent` 与 `accentText` 对比度 ≥ `4.5:1`，单文件 UTF-8 体积 ≤ `512 KB`。
3. **在 OpenFlux Hub 中一键导入验证**：
   - 启动软件 → 点击顶栏右上角 **外观设置** → 点击左侧栏底部 **导入主题** → 选择你的 `.af-theme.json`；
   - 软件会自动完成：**校验与净化 → 注册自定义主题卡片并展示 `preview` 缩略演示图 → 自动安装并激活 `bundledWallpaper`（持久化至本地 IndexedDB）→ 实时热注入 `customCss` 作用域皮肤**；
   - 如需二次分享，可在「主题管理」卡片点击 **导出**，自动打包当前主题完整配置（含 `preview`、`bundledWallpaper` 与 `customCss`）。
4. **CLI 自动化校验（源码仓库开发者）**：
   ```bash
   node --test source/tests/theme/*.test.mjs
   ```
   使用 `importThemeJson(jsonStr)` 检查返回值 `{ valid, manifest, errors, warnings }`，确保 `valid === true` 且 `errors.length === 0`。

---

## 8. 深浅双模式壁纸槽位与动态壁纸体系

- **双槽位存储键**：`astraflux_wallpaper_slots_v1`（自动同步旧键 `astraflux_wallpaper_meta` 保持向下兼容）。
- **出厂默认配对**：
  - 浅色模式默认：`晨雾极光码`（`af-ripple-aurora-mist`）
  - 深色模式默认：`曜石星流码`（`af-ripple-obsidian-flux`）
- **生效范围控制（`wallpaperApplyScope`）**：支持 `light`、`dark`、`all`；明暗切换时壁纸与动态参数自动跟随切换。
- **23 套内置动态壁纸（共 24 套含默认纯色画布 `default`，定义于 `source/src/theme/dynamicWallpapers.js`）**：
  - **`canvas-ripple`（6 套交互式代码涟漪）**：`af-ripple-aurora-mist`、`af-ripple-obsidian-flux`、`af-ripple-glacier-silver`、`af-ripple-crimson-pulse`、`af-ripple-sakura-mist`、`af-ripple-cyber-8k`
  - **`svg`（5 套动态矢量壁纸）**：`af-svg-frost-liquid`、`af-svg-obsidian-liquid`、`af-svg-aurora-prism`、`af-svg-crimson-orbit`、`af-svg-rog-20th`（ROG 20周年 · 黑金纪元）
  - **`webgl-optics`（4 套光学流体透镜）**：`af-gl-silver-prism`、`af-gl-midnight-cobalt`、`af-gl-crimson-obsidian`、`af-gl-spectral-fluted`
  - **`webgl-logo`（8 套液态玻璃品牌雕塑）**：`af-logo-silver-crystal`、`af-logo-midnight-cobalt`、`af-logo-crimson-horizon`、`af-logo-lavender-sheets`、`af-logo-titanium-mercury`、`af-logo-obsidian-holo`、`af-logo-tilted-porcelain`、`af-logo-tilted-obsidian`
- **独立动态壁纸导入（`.svg` / `.af-wallpaper.json` / `.html` / `.htm`）**：可在「外观设置 -> 壁纸」中直接导入本地静态图片、视频或符合安全校验的动态 SVG/HTML 壁纸文件（运行时自动执行 XSS 净化与资源体积限制）。

---

## 9. 组件主题兼容红线（源码维护必读）

新增或修改任何页面、弹窗、浮层或控件时，**必须遵守以下 7 条主题兼容红线**，否则在切换至非默认主题或导入第三方主题包时会出现局部穿帮：

1. **禁止硬编码表面色、边框色与高亮色**：严禁写死 `bg-white/95`、`dark:bg-[#0c101c]`、`bg-slate-*`、`#0D5FFF` 等，统一使用 `.af-lg-panel` / `.af-lg-card` / `.af-lg-capsule` / `.af-lg-subcard` / `.af-modal-card` / `.af-select-dropdown` 与语义 CSS 变量。
2. **严禁在 `.af-lg-panel` / `.af-lg-card` 上写冗余内联 `backdropFilter`**：防止压过 `liquid-glass-2` 折射、实色主题与简洁模式降级。
3. **玻璃类与胶囊组件必须完整适配 `solid-clean` 与 `compact-pro`**：在实色与紧凑模式下重置为不透明表面并关闭 `backdrop-filter` 与玻璃高光层。
4. **圆角体系跟随 `--radius-*` 与 `data-radius-preset`**：禁止在控件上硬编码 `rounded-full` / `9999px`，统一使用 `rounded-[var(--radius-btn)]` / `rounded-[var(--radius-control)]` / `rounded-[var(--radius-pill)]`。
5. **悬浮文字/状态条不可裸露在动态壁纸之上**：必须包裹在 `.af-lg-capsule` 或 `.af-segmented-capsule` 内。
6. **Tailwind v4 未分层 CSS 级联陷阱**：附加 `position: relative` 的全局选择器必须显式排除 `:not(.absolute):not(.fixed):not(.sticky):not(.vtravel-bubble)`。
7. **Chromium / Skia `backdrop-filter` 滤镜顺序红线**：`url(#af-lg-*-v2)` 必须写在 `blur(var(--glass-blur, 0px))` 之前；切勿在包含玻璃子元素的父容器上对 `opacity < 1` 做动画。

---

## 10. 布局与导航位置配置（`layout.navPosition` · 侧边栏 <-> 底栏 Dock / 顶栏）

主题不仅能更换配色、材质与圆角，还能**直接声明设备工作台的功能导航位置**，让同一套软件与第三方扩展一键切换为「左侧边栏」「底部居中悬浮 Dock 栏」或「顶部横向胶囊栏」，无需修改任何业务页面代码：

| 字段 | 允许值 | 默认值 | DOM 属性映射 | 视觉效果 |
|---|---|---|---|---|
| `layout.navPosition` | `"left"` \| `"bottom"` \| `"top"` | `"left"` | `html[data-nav-position]` | `"left"`：传统左侧同心悬浮导轨；`"bottom"`：全宽舞台 + 底部居中横向 Dock；`"top"`：顶部横向胶囊导航 + 下方全宽内容区 |

### 最小示例：将界面切换为底部 Dock 布局

```json
{
  "sdkVersion": "1.0.0",
  "meta": {
    "id": "bottom-dock-demo",
    "name": "底部 Dock 扁平布局主题",
    "version": "1.0.0",
    "author": "Community"
  },
  "layout": {
    "navPosition": "bottom"
  }
}
```

> **适配范围**：所有基于 `<DriverWorkspaceShell>` 构建的第三方扩展（VIA、ZMK、未来耳机/音箱等）及内置工作区（`.app-body` + `.sidebar`）均已原生监听并响应 `html[data-nav-position]`。
