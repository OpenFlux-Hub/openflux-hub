# OpenFlux Hub 跨品牌灯效协议移植与合规扩展编写指南

本文档面向希望将公开硬件灯光协议与灯珠坐标移植到 OpenFlux Hub 的社区开发者，提供符合 Extension SDK v1 安全规范的标准化路径。

## 1. 安全与合规红线

1. **纯 JS 沙盒约束**：第三方扩展包严禁携带 `.node`、`.exe`、`.dll` 等原生二进制文件。
2. **禁止动态执行未审计代码**：严禁使用 `eval`、`new Function` 或运行时动态加载远程未签名脚本。
3. **禁止越界操作**：严禁包含 DFU、固件刷写、出厂霍尔校准擦除、读取/写入游戏内存或注入进程逻辑。
4. **网络通信边界**：本地桥接协议仅允许连接 `127.0.0.1` / `localhost` 或私有局域网 IPv4（`10.x` / `172.16-31.x` / `192.168.x`）。
5. **零 Emoji 与主题变量规范**：源码、配置与 UI 文案保持零 Emoji，界面颜色与圆角使用全局 CSS 令牌。

## 2. 标准扩展包结构

```text
my-device-lighting/
  manifest.json
  entry.mjs
```

`manifest.json` 核心字段示例（可直接通过 `verify-ext.mjs` 契约校验）：

```json
{
  "id": "mybrand-keyboard",
  "type": "device",
  "name": "示例品牌 RGB 键盘",
  "vendor": "mybrand",
  "category": "keyboard",
  "version": "1.0.0",
  "sdkApiVersion": 1,
  "minHubVersion": "1.3.0",
  "supportMode": "capability-only",
  "entry": "./entry.mjs",
  "hidFilters": [{ "vendorId": 4660, "productId": 22136, "usagePage": 65280 }],
  "provides": ["cap:rgb.live-frame@1"],
  "i18n": { "locales": ["zh-CN"] },
  "permissions": ["webhid", "storage", "notify"],
  "author": "Community Developer",
  "license": "MIT"
}
```

> 说明：`hidFilters` 中的 `vendorId` / `productId` / `usagePage` 均为十进制整数（例如 `0x1234` = `4660`）；权限白名单为 `webhid`、`webserial`、`webbluetooth`、`storage`、`blobStorage`、`notify`、`windowWatcher`、`audioSpectrum`。

## 3. 接入 `cap:rgb.live-frame@1` 能力契约

在设备扩展默认导出对象的 `createCapabilityProviders(session, host)` 中返回 `'cap:rgb.live-frame@1'` 实现（切勿手动调用底层注册方法）：

```js
export default {
  manifest,
  match(rawHidDevice) { /* 纯同步静态匹配 */ },
  async probe(rawHidDevice, host) { /* 只读握手，超时 <= 1200ms */ },
  createCapabilityProviders(session, host) {
    return {
      'cap:rgb.live-frame@1': {
        getMatrixMeta: () => ({
          vendor: 'mybrand',
          category: 'keyboard',
          rows: 6,
          cols: 16,
          keyCount: 82,
          ledCount: 86,
          recommendedMaxFps: 30,
          coords: [
            { id: 'ESC', row: 0, col: 0, x: 0.0, y: 0.0, w: 1, h: 1, ledIndices: [0] },
            { id: 'SPACE', row: 5, col: 3, x: 0.25, y: 0.85, w: 6.25, h: 1, ledIndices: [71, 72, 73, 74, 75] },
          ],
        }),
        writeLiveRgbFrame: async (rgbUint8Array) => {
          // 经严格串行队列发出，单次 I/O 超时 <= 1200ms
        },
        restoreHardwareLighting: async () => {
          // 当神光同步停止或释放租约时调用，恢复设备板载灯效
        },
      },
    };
  },
  mockDevices: [],
};
```

## 4. 灯珠坐标与多灯珠大键对齐

- 1U 键帽保持 `1:1` 归一化物理中心坐标。
- **统一主字段规范**：若键盘空格等大键具备多颗独立灯珠，请在 `getMatrixMeta().coords` 对应按键项中提供 `ledIndices` 数组（如 `[71, 72, 73, 74, 75]`），并同步在顶层填写总灯珠数 `ledCount`。神光同步与 GIF 引擎会逐颗独立采样渲染，避免大键仅显示单一平均色。

## 5. 门禁验收

提交扩展包前，必须在仓库根目录运行 6 项门禁校验并全部通过：

```bash
node source/tools/verify-ext.mjs <extension-dir>
```
