/**
 * OpenFlux Hub SDK v1 鼠标工作区极简 UI 骨架模板（零业务逻辑）
 *
 * 使用方式：
 * 1. 复制到 `source/src/modules/<vendor>-<category>/` 后在 `index.js` 导出为 `WorkspaceComponent`。
 * 2. 若在独立扩展仓（`ext-<vendor>-<category>`）使用，将下方 ui-kit 引入路径改为 `'@astraflux/ui-kit'`。
 * 3. 可将本文件中的 SVG 轮廓占位替换为 `assets/mouse-top.svg` 与 `assets/mouse-bottom.svg`。
 */
import React, { useMemo, useState } from 'react';
import { Crosshair, MousePointerClick, ListVideo, BatteryCharging } from 'lucide-react';
// 独立扩展仓请改为：import { ... } from '@astraflux/ui-kit';
import {
  DriverWorkspaceShell,
  SettingGroup,
  SettingRow,
  ToggleSetting,
  Slider,
  Select,
  SegmentedPill,
  OptionChipGroup,
  Badge,
} from '../../ui-kit/index.js';

const MOUSE_TABS = [
  { id: 'sensor', label: 'DPI 与传感器', icon: <Crosshair className="w-4 h-4" strokeWidth={1.75} /> },
  { id: 'buttons', label: '按键指派', icon: <MousePointerClick className="w-4 h-4" strokeWidth={1.75} /> },
  { id: 'macro', label: '宏', icon: <ListVideo className="w-4 h-4" strokeWidth={1.75} /> },
  { id: 'power', label: '无线与休眠', icon: <BatteryCharging className="w-4 h-4" strokeWidth={1.75} /> },
];

const DPI_STAGES = [
  { value: 0, label: '档位 1', sublabel: '400' },
  { value: 1, label: '档位 2', sublabel: '800' },
  { value: 2, label: '档位 3', sublabel: '1600' },
  { value: 3, label: '档位 4', sublabel: '3200' },
];

const POLLING_OPTIONS = [
  { value: 1000, label: '1000 Hz' },
  { value: 2000, label: '2000 Hz' },
  { value: 4000, label: '4000 Hz' },
  { value: 8000, label: '8000 Hz' },
];

const LOD_OPTIONS = [
  { value: 0.7, label: '0.7 mm（低）' },
  { value: 1.0, label: '1.0 mm（中）' },
  { value: 2.0, label: '2.0 mm（高）' },
];

const BUTTON_BIND_OPTIONS = [
  { value: 'lmb', label: '左键' },
  { value: 'rmb', label: '右键' },
  { value: 'mmb', label: '中键' },
  { value: 'back', label: '后退' },
  { value: 'forward', label: '前进' },
  { value: 'dpi_cycle', label: 'DPI 循环' },
];

const MOUSE_HOTSPOTS = {
  top: [
    { id: 'btn-1', label: '左键', cx: 74, cy: 74 }, { id: 'btn-2', label: '右键', cx: 126, cy: 74 }, { id: 'btn-3', label: '中键', cx: 100, cy: 84 },
    { id: 'btn-4', label: '侧键 1', cx: 52, cy: 132 }, { id: 'btn-5', label: '侧键 2', cx: 52, cy: 162 },
  ],
  bottom: [{ id: 'dpi-switch', label: 'DPI 切换', cx: 100, cy: 106 }, { id: 'mode-switch', label: '三模开关', cx: 100, cy: 172 }],
};

const DEFAULT_SUMMARY = {
  vendorName: 'Example',
  displayName: '示例无线轻量化鼠标',
  category: 'mouse',
  connected: true,
  connectionMode: 'wired',
  // 纯有线或尚未读取到真实电量时必须保持 hasBattery: false / batteryPercent: null
  hasBattery: false,
  batteryPercent: null,
  layoutLabel: '对称 5 键模具',
  isMock: true,
};

export function MouseWorkspaceTemplate({ session = null, deviceSummary = null, featureSlots = null, onBackHome }) {
  const summary = useMemo(() => ({ ...DEFAULT_SUMMARY, ...(session?.deviceSummary || {}), ...(deviceSummary || {}) }), [session, deviceSummary]);
  const [activeTab, setActiveTab] = useState('sensor');
  const [viewMode, setViewMode] = useState('top');
  const [selectedButtonId, setSelectedButtonId] = useState('btn-1');
  const [dpiStage, setDpiStage] = useState(1);
  const [dpiValue, setDpiValue] = useState(800);
  const [pollingRate, setPollingRate] = useState(1000);
  const [lodMm, setLodMm] = useState(1.0);
  const [motionSync, setMotionSync] = useState(true);
  const [buttonBind, setButtonBind] = useState('lmb');
  const [sleepMinutes, setSleepMinutes] = useState(5);
  const [autoSleep, setAutoSleep] = useState(true);
  const hotspots = MOUSE_HOTSPOTS[viewMode] || MOUSE_HOTSPOTS.top;

  const mouseStage = (
    <div className="flex flex-col gap-3 items-center w-full">
      <div className="w-full flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Badge variant="accent" size="sm">视图: {viewMode === 'top' ? '俯视图' : '底视图'}</Badge>
          <span className="text-xs text-[var(--text-muted)]">占位 SVG 可替换为 assets/mouse-{viewMode}.svg</span>
        </div>
        <SegmentedPill
          size="sm"
          value={viewMode}
          onChange={setViewMode}
          options={[{ value: 'top', label: '俯视图' }, { value: 'bottom', label: '底视图' }]}
        />
      </div>
      <div className="w-full max-w-[440px] flex items-center justify-center py-4 bg-[var(--surface-elevated)] border border-[var(--border-hairline)]" style={{ borderRadius: 'var(--radius-in-panel-12, 12px)' }}>
        <svg viewBox="0 0 200 240" className="w-40 h-48 shrink-0" role="img" aria-label={viewMode === 'top' ? '鼠标俯视图占位' : '鼠标底视图占位'}>
          <rect x="48" y="20" width="104" height="200" rx="52" fill="var(--surface-card)" stroke="var(--border-hairline)" strokeWidth="2" />
          {viewMode === 'top' ? (
            <>
              <line x1="100" y1="22" x2="100" y2="112" stroke="var(--border-hairline)" strokeWidth="1.5" />
              <path d="M50 112 Q100 120 150 112" fill="none" stroke="var(--border-hairline)" strokeWidth="1.5" />
              <rect x="93" y="58" width="14" height="36" rx="7" fill="var(--surface-elevated)" stroke="var(--border-hairline)" strokeWidth="1.5" />
            </>
          ) : (
            <>
              <rect x="66" y="34" width="68" height="26" rx="13" fill="var(--surface-elevated)" stroke="var(--border-hairline)" strokeWidth="1.5" />
              <rect x="82" y="122" width="36" height="30" rx="8" fill="var(--surface-elevated)" stroke="var(--border-hairline)" strokeWidth="1.5" />
              <rect x="66" y="184" width="68" height="22" rx="11" fill="var(--surface-elevated)" stroke="var(--border-hairline)" strokeWidth="1.5" />
            </>
          )}
          {hotspots.map((spot) => {
            const active = selectedButtonId === spot.id;
            return (
              <g key={spot.id} onClick={() => setSelectedButtonId(spot.id)} style={{ cursor: 'pointer' }}>
                <circle cx={spot.cx} cy={spot.cy} r={active ? 9 : 7} fill={active ? 'var(--accent-soft)' : 'var(--surface-elevated)'} stroke={active ? 'var(--accent-color)' : 'var(--text-muted)'} strokeWidth={active ? 2 : 1.5} />
                <circle cx={spot.cx} cy={spot.cy} r={2.5} fill={active ? 'var(--accent-color)' : 'var(--text-secondary)'} />
              </g>
            );
          })}
        </svg>
        <div className="hidden sm:flex flex-col gap-1.5 pl-4 text-xs text-[var(--text-secondary)]">
          <div className="font-medium text-[var(--text-primary)]">可交互热区</div>
          {hotspots.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => setSelectedButtonId(spot.id)}
              className={`text-left px-2 py-1 border transition-colors cursor-pointer ${
                selectedButtonId === spot.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]'
                  : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
              }`}
              style={{ borderRadius: 'var(--radius-control-inner, 8px)' }}
            >
              {spot.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderDeck = () => {
    if (activeTab === 'sensor') {
      return (
        <SettingGroup title="DPI 与传感器" description="按硬件真实能力裁剪档位上限、回报率与 LOD 选项。" icon={<Crosshair className="w-4 h-4" strokeWidth={1.75} />}>
          <OptionChipGroup label="当前 DPI 档位" size="sm" options={DPI_STAGES} value={dpiStage} onChange={setDpiStage} />
          <Slider label="DPI 数值" value={dpiValue} min={100} max={26000} step={50} valueDisplay={`${dpiValue} DPI`} onChange={setDpiValue} />
          <SettingRow label="回报率" control={<Select size="sm" value={pollingRate} options={POLLING_OPTIONS} onChange={setPollingRate} className="w-36" />} />
          <SettingRow label="LOD 静默高度" control={<Select size="sm" value={lodMm} options={LOD_OPTIONS} onChange={setLodMm} className="w-36" />} />
          <ToggleSetting label="Motion Sync 同步" description="开启后与 USB 帧同步采样；不支持时请隐藏此项。" checked={motionSync} onChange={setMotionSync} />
        </SettingGroup>
      );
    }
    if (activeTab === 'buttons') {
      const currentSpot = hotspots.find((s) => s.id === selectedButtonId);
      return (
        <SettingGroup title="按键指派" description={`当前热区：${currentSpot?.label || selectedButtonId}。请在此绑定真实键码或功能。`} icon={<MousePointerClick className="w-4 h-4" strokeWidth={1.75} />}>
          <SettingRow label="目标功能" control={<Select size="sm" value={buttonBind} options={BUTTON_BIND_OPTIONS} onChange={setButtonBind} className="w-40" />} />
        </SettingGroup>
      );
    }
    if (activeTab === 'power') {
      return (
        <SettingGroup title="无线与休眠" description="未读取到真实电量时必须返回 hasBattery: false 且 batteryPercent: null。" icon={<BatteryCharging className="w-4 h-4" strokeWidth={1.75} />}>
          <ToggleSetting label="启用自动休眠" checked={autoSleep} onChange={setAutoSleep} />
          <Slider label="休眠等待时间" value={sleepMinutes} min={1} max={30} step={1} disabled={!autoSleep} valueDisplay={`${sleepMinutes} 分钟`} onChange={setSleepMinutes} />
        </SettingGroup>
      );
    }
    return (
      <SettingGroup title="宏" description="请在此挂载鼠标宏录制列表、循环模式与延迟编辑。" icon={<ListVideo className="w-4 h-4" strokeWidth={1.75} />}>
        <SettingRow label="宏编辑器占位" control={<Badge variant="neutral" size="sm">待接入协议</Badge>} />
      </SettingGroup>
    );
  };

  return (
    <DriverWorkspaceShell
      deviceSummary={summary}
      tabs={MOUSE_TABS}
      activeTabId={activeTab}
      onTabChange={setActiveTab}
      featureSlots={featureSlots}
      onBackHome={onBackHome}
      stage={mouseStage}
      panel={
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 pb-2 flex flex-col gap-3">
          {renderDeck()}
        </div>
      }
    />
  );
}

export default MouseWorkspaceTemplate;
