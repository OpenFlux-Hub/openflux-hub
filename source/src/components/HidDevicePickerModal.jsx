import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Usb,
  Search,
  RefreshCw,
  Check,
  Cpu,
  Keyboard,
  Info,
  ArrowRight,
  Zap
} from 'lucide-react';
import { SPARKLINK_PRIMARY_VIDS, isOfficialSparklinkDevice, isExcludedDevice } from '../constants/deviceProfiles';
import { moduleRegistry, deviceHubManager } from '../shell/index.js';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { useOriginModalMotion } from './motion/useOriginModalMotion';

/**
 * 独立的「选择 USB HID 设备」授权弹窗 (Device Picker Modal)
 * 解决 Electron/WebHID 环境下静默授权缺少用户交互界面问题，
 * 1:1 提供对齐 Chrome 原生标准的硬件设备选择窗口与状态指示。
 */
export default function HidDevicePickerModal({
  isOpen = false,
  onClose,
  onConfirmDevice,
  activeDevice = null,
  deviceProfile = null,
}) {
  const [deviceList, setDeviceList] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const { shouldRender, isClosing } = useOriginModalMotion(isOpen);

  // 扫描与汇聚系统中当前所有真实可用的 HID 设备
  const scanAllHidDevices = async () => {
    setIsRefreshing(true);
    try {
      const resultDevices = [];
      const seenKeys = new Set();

      const enabledDeviceMods = moduleRegistry.getEnabledDeviceModules();

      const isKeyboardCandidate = (dev) => {
        if (!dev) return false;
        // 彻底排除黑名单设备 (如尼尼克斯 SN61，VID 0xCAFE = 51966)
        if (isExcludedDevice(dev.vendorId, dev.productId)) {
          return false;
        }
        // 优先放行任意已启用多品牌扩展精确匹配的外设（支持迈从 GT 75 0x0001:0x0000、A5 V3 Ultra+ 鼠标、MagDock 底座等）
        if (deviceHubManager.classifyDevice(dev, enabledDeviceMods)) {
          return true;
        }
        const rawName = (dev.productName || '').toLowerCase();
        const NON_PERIPHERAL_WORDS = [
          'headset', 'headphone', 'audio', 'sound', 'ikf', '耳机',
          'hub', '拓展坞', '集线器',
          'touchpad', 'trackpad', 'hidi2c', 'touch', '触控',
          'gamepad', 'controller', 'joystick', '手柄', '摇杆',
        ];
        if (NON_PERIPHERAL_WORDS.some((w) => rawName.includes(w))) {
          return false;
        }
        const isOfficial = isOfficialSparklinkDevice(dev.vendorId, dev.productId) || SPARKLINK_PRIMARY_VIDS.includes(dev.vendorId);
        if (isOfficial) return true;
        const collections = dev.collections || [];
        if (collections.length > 0) {
          const hasControlUsage = collections.some(
            (c) =>
              (c.usagePage === 1 && (c.usage === 6 || c.usage === 0)) ||
              c.usagePage === 0xffb0 ||
              (c.usagePage >= 0xff00 && c.usagePage <= 0xffff)
          );
          const isOnlyTouchOrConsumer = collections.every(
            (c) => c.usagePage === 0x0d || c.usagePage === 0x0c
          );
          return hasControlUsage && !isOnlyTouchOrConsumer;
        }
        return false;
      };

      // 1. 从 WebHID 原生接口拉取已授权的硬件集合
      if (typeof navigator !== 'undefined' && navigator.hid) {
        try {
          const rawWebHid = await navigator.hid.getDevices();
          if (Array.isArray(rawWebHid)) {
            rawWebHid.forEach((dev) => {
              if (!isKeyboardCandidate(dev)) return;
              const vid = dev.vendorId;
              const pid = dev.productId;
              const key = `${vid}:${pid}`;
              if (!seenKeys.has(key)) {
                seenKeys.add(key);
                const rawName = (dev.productName || '').replace(/\0/g, '').trim();
                const isOfficial = isOfficialSparklinkDevice(vid, pid) || SPARKLINK_PRIMARY_VIDS.includes(vid);
                const hexVid = '0x' + (vid || 0).toString(16).toUpperCase();
                const hexPid = '0x' + (pid || 0).toString(16).toUpperCase();
                resultDevices.push({
                  id: key,
                  hidDevice: dev,
                  vendorId: vid,
                  productId: pid,
                  name: rawName || (isOfficial ? '星闪无线复合键盘' : `未录入键盘 (${hexVid}:${hexPid})`),
                  productName: rawName,
                  serialNumber: dev.serialNumber || '',
                  interfaceCount: dev.collections?.length || 1,
                  hasVendorCollection: dev.collections?.some((c) => c.usagePage === 0xffb0 || (c.usagePage >= 0xff00 && c.usagePage <= 0xffff)),
                  isOfficial,
                  source: 'webhid',
                });
              }
            });
          }
        } catch (e) {
          console.warn('读取 navigator.hid.getDevices 失败:', e);
        }
      }

      // 2. 从主进程获取最近一次 session 捕获到的底层 HID 设备列表
      if (window.electronAPI && typeof window.electronAPI.getScannedHidDevices === 'function') {
        try {
          const ipcList = await window.electronAPI.getScannedHidDevices();
          if (Array.isArray(ipcList)) {
            ipcList.forEach((dev) => {
              if (!isKeyboardCandidate(dev)) return;
              const vid = dev.vendorId;
              const pid = dev.productId;
              const key = `${vid}:${pid}`;
              if (!seenKeys.has(key)) {
                seenKeys.add(key);
                const rawName = (dev.productName || '').replace(/\0/g, '').trim();
                const isOfficial = isOfficialSparklinkDevice(vid, pid) || SPARKLINK_PRIMARY_VIDS.includes(vid);
                const hexVid = '0x' + (vid || 0).toString(16).toUpperCase();
                const hexPid = '0x' + (pid || 0).toString(16).toUpperCase();
                resultDevices.push({
                  id: key,
                  hidDevice: dev,
                  vendorId: vid,
                  productId: pid,
                  name: rawName || (isOfficial ? '星闪无线复合键盘' : `未录入键盘 (${hexVid}:${hexPid})`),
                  productName: rawName,
                  serialNumber: dev.serialNumber || '',
                  interfaceCount: dev.collections?.length || 1,
                  hasVendorCollection: dev.collections?.some((c) => c.usagePage === 0xffb0 || (c.usagePage >= 0xff00 && c.usagePage <= 0xffff)),
                  isOfficial,
                  source: 'system',
                });
              }
            });
          }
        } catch (e) {
          console.warn('读取 electronAPI.getScannedHidDevices 失败:', e);
        }
      }

      // 3. 将当前已连接的键盘兜底纳入
      if (activeDevice) {
        const vid = activeDevice.vendorId || (deviceProfile ? deviceProfile.vendorId : 0x1ca6);
        const pid = activeDevice.productId || (deviceProfile ? deviceProfile.productId : 0x7a02);
        const key = `${vid}:${pid}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          resultDevices.unshift({
            id: key,
            hidDevice: activeDevice,
            vendorId: vid,
            productId: pid,
            name: activeDevice.productName || deviceProfile?.name || '星闪通用磁轴键盘',
            productName: activeDevice.productName,
            serialNumber: activeDevice.serialNumber || '',
            interfaceCount: 3,
            hasVendorCollection: true,
            isOfficial: true,
            isCurrentActive: true,
            source: 'active',
          });
        }
      }

      setDeviceList(resultDevices);

      // 默认选中第一台，或优先选中星闪官方/当前活跃设备
      if (!selectedDevice && resultDevices.length > 0) {
        const preferred = resultDevices.find((d) => d.isCurrentActive) ||
          resultDevices.find((d) => d.isOfficial) ||
          resultDevices[0];
        setSelectedDevice(preferred);
      }
    } catch (err) {
      console.error('扫描 HID 设备列表出错:', err);
    } finally {
      setTimeout(() => setIsRefreshing(false), 300);
    }
  };

  useEffect(() => {
    if (isOpen) {
      scanAllHidDevices();
    }
  }, [isOpen]);

  // 监听来自 Electron 主进程的实时 HID 设备探测事件
  useEffect(() => {
    if (window.electronAPI && typeof window.electronAPI.onHidDevicesScanned === 'function') {
      const cleanup = window.electronAPI.onHidDevicesScanned(() => {
        if (isOpen) scanAllHidDevices();
      });
      return cleanup;
    }
  }, [isOpen]);

  // 过滤展示列表
  const filteredList = useMemo(() => {
    if (!searchFilter.trim()) return deviceList;
    const q = searchFilter.toLowerCase().trim();
    return deviceList.filter((dev) => {
      const name = (dev.name || '').toLowerCase();
      const hexVid = '0x' + (dev.vendorId || 0).toString(16).toLowerCase();
      const hexPid = '0x' + (dev.productId || 0).toString(16).toLowerCase();
      return name.includes(q) || hexVid.includes(q) || hexPid.includes(q);
    });
  }, [deviceList, searchFilter]);

  // 确认连接并授权
  const handleConfirm = () => {
    if (!selectedDevice) return;
    if (onConfirmDevice) {
      onConfirmDevice(selectedDevice);
    }
    onClose();
  };

  if (!shouldRender) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hid-picker-title"
      className={`af-modal-backdrop fixed inset-0 z-[60] flex items-center justify-center select-none p-4 ${
        isClosing ? 'is-closing' : ''
      }`}
      style={{
        backgroundColor: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.55))',
        backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
        WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && typeof onClose === 'function') {
          onClose();
        }
      }}
    >
      <div
        className={`af-modal-card af-lg-panel af-squircle bg-[var(--surface-glass-modal,var(--surface-glass-card))] w-full max-w-xl border border-[var(--border-hairline)] shadow-2xl flex flex-col overflow-hidden text-[var(--text-primary)] ${
          isClosing ? 'is-closing' : ''
        }`}
        style={{
          borderRadius: 'var(--comp-modal-radius, var(--radius-panel, 20px))',
          '--squircle-radius': 'var(--comp-modal-radius, var(--radius-panel, 20px))',
          backdropFilter: 'var(--glass-backdrop, none)',
          WebkitBackdropFilter: 'var(--glass-backdrop, none)',
        }}
      >
        {/* 顶部标题栏 */}
        <div className="px-6 py-5 border-b border-[var(--border-hairline)] flex items-center justify-between bg-transparent">
          <div className="flex items-center space-x-3">
            <div
              className="w-10 h-10 bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center border border-[var(--accent-color)]/25"
              style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
            >
              <Usb className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 id="hid-picker-title" className="text-base font-semibold text-[var(--text-primary)]">
                  选择 USB HID 设备
                </h3>
                <Badge variant="accent" size="sm">系统硬件探测</Badge>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                OpenFlux Hub 想要连接到你的 HID 设备，请勾选硬件并授权
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 border border-[var(--border-hairline)] hover:bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
            style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
            title="关闭选择窗口"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* 搜索与工具栏 */}
        <div className="px-6 py-3 border-b border-[var(--border-hairline)] bg-transparent flex items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.75} />
            <input
              type="text"
              placeholder="快速过滤设备名称、VID 或 PID..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[var(--comp-input-bg,var(--surface-elevated))] border border-[var(--comp-input-border,var(--border-hairline))] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)] focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/30 transition-[border-color,box-shadow]"
              style={{ borderRadius: 'var(--comp-input-radius, var(--radius-control, 10px))' }}
            />
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={scanAllHidDevices}
            disabled={isRefreshing}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />}
            title="重新扫描系统 USB HID 设备"
          >
            {isRefreshing ? '扫描中...' : '刷新硬件'}
          </Button>
        </div>

        {/* 设备列表展示区 */}
        <div className="p-6 max-h-[360px] min-h-[220px] overflow-y-auto overscroll-contain space-y-2.5">
          {filteredList.length === 0 ? (
            <div
              className="p-8 text-center border border-dashed border-[var(--border-hairline)] flex flex-col items-center justify-center text-[var(--text-muted)]"
              style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
            >
              <Usb className="w-10 h-10 opacity-30 mb-2" strokeWidth={1.5} />
              <div className="text-xs font-semibold text-[var(--text-secondary)]">未找到匹配的 USB HID 硬件</div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1">
                请确认键盘 USB 线缆或星闪适配器已紧固插入电脑，并点击右上角「刷新硬件」
              </div>
            </div>
          ) : (
            filteredList.map((dev) => {
              const isSelected = selectedDevice && (
                selectedDevice.id === dev.id ||
                (selectedDevice.vendorId === dev.vendorId && selectedDevice.productId === dev.productId)
              );
              const hexVid = '0x' + (dev.vendorId || 0).toString(16).toUpperCase();
              const hexPid = '0x' + (dev.productId || 0).toString(16).toUpperCase();

              return (
                <div
                  key={dev.id}
                  onClick={() => setSelectedDevice(dev)}
                  className={`af-lg-subcard af-hover-card p-3.5 border transition-[border-color,background-color,box-shadow] cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/20'
                      : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45'
                  }`}
                  style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                >
                  {/* 左侧：硬件图标 */}
                  <div
                    className={`w-11 h-11 flex items-center justify-center shrink-0 border transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)]'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    {dev.hasVendorCollection ? (
                      <Cpu className="w-5 h-5" strokeWidth={1.75} />
                    ) : (
                      <Keyboard className="w-5 h-5" strokeWidth={1.75} />
                    )}
                  </div>

                  {/* 中间：设备信息 */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate" title={dev.name}>
                        {dev.name}
                      </span>
                      {dev.isCurrentActive && (
                        <Badge variant="success" size="sm">当前连接</Badge>
                      )}
                      {dev.isOfficial ? (
                        <Badge variant="accent" size="sm">推荐方案</Badge>
                      ) : (
                        <Badge variant="warning" size="sm">客制化 PCB</Badge>
                      )}
                    </div>

                    <div className="flex items-center space-x-3 mt-1 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      <span>VID: <strong className="text-[var(--text-secondary)]">{hexVid}</strong></span>
                      <span>PID: <strong className="text-[var(--text-secondary)]">{hexPid}</strong></span>
                      {dev.hasVendorCollection && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-sans font-semibold">
                          <Zap className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                          <span>包含 0xFFB0 通道</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 右侧：单选按钮指示器 */}
                  <div
                    className={`w-5 h-5 border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)] ring-2 ring-[var(--accent-color)]/25'
                        : 'border-[var(--border-hairline)] bg-transparent'
                    }`}
                    style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
                  >
                    {isSelected && <Check className="w-3 h-3" strokeWidth={2.25} />}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 底部操作区 */}
        <div className="px-6 py-4 border-t border-[var(--border-hairline)] bg-transparent flex items-center justify-between gap-3">
          <div className="flex items-center space-x-1.5 text-xs text-[var(--text-muted)] min-w-0">
            <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
            <span className="truncate">选中设备后点击「连接并授权」，即可完成物理硬件绑定</span>
          </div>

          <div className="flex items-center space-x-2.5 shrink-0">
            <Button variant="secondary" size="sm" onClick={onClose}>
              取消
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              disabled={!selectedDevice}
              iconRight={<ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />}
            >
              连接并授权
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
