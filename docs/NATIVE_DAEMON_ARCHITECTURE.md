# OpenFlux Hub - 轻量化原生后台守护进程架构方案（立项）

> 状态：架构立项（按阶段渐进迁移，优先保障稳定与低后台占用）
> 关联现状：`source/electron/autoSwitchManager.js`（已验证 `resources/bin/astraflux-watcher.exe` 子进程托管模式）
> 本机工具链：已具备 `rustc` / `cargo`，零外部运行库依赖

---

## 1. 背景与目标

当前 OpenFlux Hub 在主窗口可见时具有良好的交互与视觉体验，但若全部后台感知与实时灯效计算长期停留在 Electron WebView 渲染进程内，存在以下约束：

1. **后台常驻内存偏高**：窗口隐藏到托盘后，Chromium 渲染进程仍需维持音频频谱、屏幕取样、灯效循环与 IPC 状态，典型驻留内存 150-300 MB 级。
2. **浏览器 API 能力边界**：
   - Chromium `getDisplayMedia` 只能无弹窗内录当前 Windows 默认播放设备，无法直接指定非默认扬声器/耳机；
   - 渲染层无法获取其他进程的独立音频会话，无法实现「只跟随某一个软件（如音乐播放器）的声音律动」；
   - 屏幕采集依赖桌面捕获通道，存在系统边框与额外拷贝开销。
3. **跨壳层复用红利**：把系统底层感知与高频计算从 Electron 剥离后，未来 UI 仍可保持 React + Tailwind 不变，并具备随时向更轻桌面壳迁移的能力。

---

## 2. 技术选型对比

| 方案 | 后台常驻内存 | 分发体积 | Win32 / WASAPI / DXGI / HID | 评价 |
| :--- | :--- | :--- | :--- | :--- |
| **Rust（首选）** | 3-10 MB | 单 exe 约 1.5-4 MB，零运行库依赖 | 微软官方维护 `windows` crate，WASAPI 任意端点/按 PID 内录、DXGI 截屏与 `hidapi` 生态成熟 | 内存安全、无 GC 抖动、长时间后台不泄漏；本机已安装 `cargo` |
| C++ (MSVC) | 2-8 MB | 单 exe 约 1 MB，常需 VC++ 运行库 | 原生 Win32 一手 API | COM 引用计数维护成本高，本机未预装 MSVC/MinGW |
| C# (.NET NativeAOT) | 15-30 MB | 单 exe 约 8-15 MB | WinRT / CsWin32 便捷 | 存在 GC，60 FPS 实时音频/灯光抖动高于 Rust |
| Go | 12-25 MB | 单 exe 约 6-12 MB | Win32 COM/DXGI/WASAPI 绑定较弱 | 不适合高频底层外设与音频 DSP 场景 |

**结论**：采用单一官方签名的 Rust 原生后台守护进程 **`openflux-daemon.exe`** 统一托管后台能力，与现有 `resources/bin/` 同步和分发机制无缝衔接。

---

## 3. 总体架构与双通道 IPC

```text
[ Electron 渲染层 (React UI) ]  <-- 关窗退托盘时可深度休眠或销毁 (0 渲染开销)
             |
             v (Electron IPC)
[ Electron 主进程 (窗口 / 托盘 / 插件壳层) ]
             |
             v (双通道：控制面 Named Pipe NDJSON + 数据面共享内存二进制帧)
[ openflux-daemon.exe (单一 Rust 常驻守护进程, 约 5-12 MB) ]
   |- 1. 系统感知模块：前台应用 / 全屏 / 锁键 / 通知 / 反作弊进程识别
   |- 2. 原生音频 DSP：WASAPI 任意输出端点 + 按 PID 单独内录 + FFT/AGC/节拍检测
   |- 3. 原生屏幕取色：DXGI Desktop Duplication GPU 极速降采样框选区域
   |- 4. 后台灯效引擎：神光同步叠层 + 图层轮播 + GIF 帧与音频/屏光实时混合
   |- 5. 硬件通信底座：HID 实时灯帧写入 / OpenRGB TCP / 无线电量轮询保活
   |- 6. 本地协同接口：与 127.0.0.1 MCP 及官方游戏遥测安全联动
```

### 双通道通信策略
- **控制面（NDJSON over Named Pipe / Stdio）**：配置下发、场景切换、前台应用事件、设备目录、电量快照与健康心跳。
- **数据面（共享内存 / 限频二进制帧）**：频谱数组、屏光网格、画布预览帧仅在主窗口可见时按 30 FPS 回传；**窗口隐藏到托盘后立刻断流前端回传**，守护进程内部直推外设 HID。

---

## 4. 六阶段渐进实施路线图

- [x] **Phase 1：骨架搭建与合并现有 `astraflux-watcher.exe`**
  - 在 `source/native/openflux-daemon` 建立 Rust workspace，接管前台窗口监测、全屏检测、锁键状态与反作弊进程识别，复用 `repack.js` 同步到 `resources/bin/`。
- [x] **Phase 2：原生 WASAPI 音频采集与按软件内录**
  - 通过 `IMMDeviceEnumerator` 支持任意输出设备 Loopback；
  - 调用 Windows 10 2004+ / 11 `ActivateAudioInterfaceAsync`（`VIRTUAL_AUDIO_DEVICE_PROCESS_LOOPBACK`）支持按进程 PID 单独内录（仅跟随指定音乐软件声音律动）；
  - 在 Rust 线程完成 FFT / 左右声道分离 / AGC / 节拍检测，目标后台 CPU <= 0.8%。
- [x] **Phase 3：原生 DXGI Desktop Duplication 屏幕取色**
  - 已在 `source/native/openflux-daemon/src/screen.rs` 落地 DXGI Desktop Duplication 主路径与 Win32 GDI `StretchBlt` 自动回退，替代 WebRTC `desktopCapturer`，支持多显示器枚举与自定义框选采样。
- [x] **Phase 4：离窗零 WebView 神光同步推流**
  - 已在 `source/native/openflux-daemon/src/lighting.rs` 落地声明式灯效合成器与仅绑定 `127.0.0.1` 的 OpenRGB SDK v3 TCP 客户端；窗口进入托盘深度休眠时自动由守护进程接管，唤醒窗口立即归还渲染层。
- [x] **Phase 5：无线外设电量缓存与低电监控保活**
  - 已在 `source/native/openflux-daemon/src/battery.rs` 落地真实电量原子落盘缓存、15 分钟冷却与 +5% 滞回低电告警，并接入 `trayBatteryService.js` 启动秒读回填。
- [x] **Phase 5.5：受控原生 HID 通信代理（`src/hid.rs` · `host.nativeHid`）**
  - 零新增 Cargo 依赖，通过动态加载 `hid.dll` / `setupapi.dll` / `kernel32.dll` 提供用户态 `hid.enumerate`、`hid.send_feature_report`、`hid.get_feature_report`、`hid.exchange_feature_report`、`hid.send_output_report` 与 `hid.read_input_report`（零 WinUSB、零内核驱动、零 USB SN 采集）。
  - 强制精确 `vendorId + productId` 策略校验；系统键鼠集合（`0x0001:0x0002`/`0x0004`/`0x0005`/`0x0006`）仅允许 `dwDesiredAccess = 0` Feature Report 收发，物理级硬拒绝 `ReadFile` / `WriteFile`；仅厂商私有页（`>= 0xFF00` 或 `0x0001:0x0000`）允许带 `<= 1200ms` 超时熔断的 Overlapped 读写。
- [ ] **Phase 6：UI 壳层解耦红利（可选）**
  - 核心能力全部下沉后，可按需评估更轻量桌面壳层（如 WebView2 体系），React 界面层零重写。

---

## 5. 安全与合规红线

1. **零内存读写、零注入、零内核驱动**：守护进程与主程序保持同一反作弊合规底线，绝不读写第三方游戏内存、不加载 DLL 注入、不接入 DMA。
2. **仅官方单一宿主守护进程**：原生二进制仅随宿主 `resources/bin/` 官方分发并接受校验；第三方扩展插件继续严格保持纯 JS 沙盒，禁止携带 `.exe`/`.dll`/`.node`。
3. **本机通信边界**：Named Pipe 限定当前用户 SID，本地 HTTP 接口严格绑定 `127.0.0.1` 并鉴权，绝不暴露公网端口。
4. **反作弊自动避让**：检测到竞技游戏反作弊进程时，自动暂停敏感监测项，仅保留安全灯效输出并支持游戏级豁免。
