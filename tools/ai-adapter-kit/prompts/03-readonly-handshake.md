# Step 03 · 纯只读握手与硬件真实性验证

基于 Step 01 骨架与 Step 02 已验证的 `init` 只读查询指令，实现设备插件的只读连接与状态读取闭环。

## 本阶段范围锁死
- **仅实现**：`match(rawHidDevice)` + `probe(rawHidDevice, host)` + 只读状态查询（如型号、固件版本、当前回报率/配置槽、无线真实电量）。
- **严禁写入**：本阶段禁止实现任何修改灯光、改键、改行程、改回报率等写入方法。

## 强制契约与铁律
1. **超时熔断 <= 1200ms**：`probe()` 内部所有握手与等待 `inputreport` 必须带独立超时熔断（<= 1200ms），超时或断开时清理监听器并安全降级，绝不挂死主线程。
2. **稳定设备键**：调用 `buildStableDeviceKey` 生成 `deviceKey`（`<extId>:<category>:<protocolFamily>:<vidHex>:<pidHex>:<normalizedProductName>`），使用 `isPlaceholderSerialNumber` 过滤占位 SN。
3. **硬件真实性铁律**：
   - 纯有线设备：`hasBattery: false`、`batteryPercent: null`、`connectionMode: 'wired'`；
   - 无线设备：在收到并成功解析真实电量回包前，`batteryPercent` 必须严格为 `null`，严禁填入 `80` / `100` 等占位假值。
4. **单句柄排他与防串包**：仅对基座经 `match()` 路由后的句柄调用 `open()`；卸载或断开时在 `dispose(session)` 中解绑所有 `inputreport` 监听器并释放资源。
5. **零原生弹窗、零 Emoji**。

## 真机自检门禁（进入 Step 04 前必须逐项确认）
- [ ] 插拔目标设备可准确识别并在首页渲染正确型号卡片，不抢占同机其他品牌键盘/鼠标/音箱
- [ ] 关闭软件后，硬件正常打字/移动与板载设置完全不受影响
- [ ] 有线设备不显示电量胶囊；无线设备电量与硬件实测一致（未读到时为 `null`）
- [ ] 拔出设备或握手超时 1.2s 内干净恢复，无未捕获 Promise 拒绝

---
**请附带 Step 02 协议速查表，开始实现只读协议层与 `probe()`：**
