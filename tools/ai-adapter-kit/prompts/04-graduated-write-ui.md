# Step 04 · 风险梯度写入与 OpenFlux Hub UI-Kit（`@astraflux/ui-kit`）工作区

在 Step 03 只读握手真机通过后，按**风险从低到高**逐档实现写入功能与工作区界面。每次仅落地一档并真机确认，禁止一次性盲写全部高危命令。

> OpenFlux Hub SDK v1 兼容说明：外部组件模块名 `@astraflux/ui-kit`、内部共享对象键 `globalThis.__ASTRAFLUX_HOST_SHARED__` 与 `af-ext://` / `.afext` 均保持向后兼容不变。

## 写入风险梯度（严格顺序执行）
1. **梯度 1 · 灯光（低风险，视觉即时可验）**：
   - 实现静态色/亮度/预设灯效写入；
   - 若支持逐键/分区实时灯效，暴露 `cap:rgb.live-frame@1`（必须实现 `restoreHardwareLighting()`，释放租约时恢复板载原生灯效）。
2. **梯度 2 · 回报率与板载切槽（中低风险）**：
   - 仅开放抓包已验证的档位值；
   - 暴露 `cap:profile.slot@1`（`getSlots` / `getActiveSlot` / `switchSlot`），供「自动切板载」等功能插件自动联动。
3. **梯度 3 · 触发行程 / RT / 死区（中风险）**：
   - 强制对步进精度与上下限做硬边界钳位（防止非法 0mm 导致连击锁死）；
   - 提供一键恢复默认安全行程按钮。
4. **梯度 4 · 改键 / 宏（较高风险）**：
   - 仅支持抓包已验证的 HID 键码映射；
   - 强制内置「单键/整层恢复默认」保护。

## 界面与安全铁律
1. **强制复用 `@astraflux/ui-kit` 与统一星闪基座**：
   - 默认参考星闪键盘前端双栏布局（左侧同心悬浮导航栏与设备摘要卡 + 右侧等比可视化舞台与配置卡片 Deck）；若协议为阵列式/槽位式（如 VIA/ZMK），仍须保留统一左侧边栏导航基座（`DriverWorkspaceShell` `tabs` 或 `aside.sidebar` + `SidebarItem`）与 `flex-1 min-h-0 overflow-y-auto custom-scrollbar` 滚动容器，禁止另起孤立顶部平铺标签栏或裁切卡片阴影；
   - 工作区根容器必须使用 `<DriverWorkspaceShell>`（承接 `stage` / `stageOverlay` / `subTabs` / `panel` 与功能插件挂载槽）；
   - 强制复用 `@astraflux/ui-kit` 全局滑块（`Slider` / `VerticalTravelSlider`）、`Select`（长选项/灯效优先用 3~4 列卡片网格 + 调色板）、`Switch` / `ToggleSetting`、`SettingGroup`、`SettingRow`、`OptionChipGroup`、`BatteryPill`、`Button`、`Card`、`Panel`、`Tabs`、`Badge`、`Modal`、`SidebarItem`，严禁使用原生 `<input type="range">` 与 `<select>`；
   - Mock 演示键盘默认采用常规 65% / 75% 标准配列（小众分体/异形配列作为可选切换项），1U 按键保持 1:1 正方形比例。
2. **主题皮肤解耦**：禁止硬编码 `#FFFFFF` / `#000000` 页面底色与写死毛玻璃参数，仅使用主题 CSS 变量（`--text-primary`、`--accent-color`、`--border-hairline` 等），确保浅/深色与液态玻璃主题自动适配。
3. **杜绝假开关**：未实际下发硬件协议的选项一律不渲染。
4. **弹窗与文案纪律**：禁止 `alert` / `confirm` / `prompt`（统一用 `host.toast` 或 ui-kit `Modal`），文案精炼无废话、零 Emoji。
5. **永久禁止**：DFU / 固件刷写 / 出厂霍尔校准擦写指令。

## 门禁验收
- [ ] 当前梯度写入指令在真机生效且无异常连击/失联
- [ ] 切换浅/深色主题与液态玻璃样式时界面无硬编码底色穿帮
- [ ] 零假开关、零原生弹窗、零 Emoji

---
**请指定当前要实现的梯度编号（1 / 2 / 3 / 4）与对应已验证指令：**
