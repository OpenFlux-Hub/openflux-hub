/**
 * OpenFlux Hub SDK v1 键盘工作区极简 UI 骨架模板（零业务逻辑）
 *
 * 使用方式：
 * 1. 复制到 `source/src/modules/<vendor>-<category>/` 后在 `index.js` 导出为 `WorkspaceComponent`。
 * 2. 若在独立扩展仓（`ext-<vendor>-<category>`）使用，将下方 ui-kit 引入路径改为 `'@astraflux/ui-kit'`。
 * 3. 本模板仅维护本地演示 state，零硬件 I/O、零原生表单控件、零硬编码纯白/纯黑底色。
 */
import React, { useMemo, useState } from 'react';
import { Lightbulb, Zap, Keyboard, Layers, ListVideo, Settings2, Sparkles } from 'lucide-react';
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

const KEYBOARD_TABS = [
  { id: 'lighting', label: '灯光', icon: <Lightbulb className="w-4 h-4" strokeWidth={1.75} /> },
  { id: 'trigger', label: '触发与 RT', icon: <Zap className="w-4 h-4" strokeWidth={1.75} /> },
  { id: 'keybinds', label: '改键', icon: <Keyboard className="w-4 h-4" strokeWidth={1.75} /> },
  { id: 'advanced', label: '高级键', icon: <Layers className="w-4 h-4" strokeWidth={1.75} /> },
  { id: 'macro', label: '宏', icon: <ListVideo className="w-4 h-4" strokeWidth={1.75} /> },
  { id: 'settings', label: '设置', icon: <Settings2 className="w-4 h-4" strokeWidth={1.75} /> },
];

const LAYOUT_PRESETS = {
  '65': [
    [{ label: 'Esc' }, { label: '1' }, { label: '2' }, { label: '3' }, { label: '4' }, { label: '5' }, { label: '6' }, { label: '7' }, { label: '8' }, { label: '9' }, { label: '0' }, { label: '-' }, { label: '=' }, { label: 'BS', w: 2 }, { label: 'Del' }],
    [{ label: 'Tab', w: 1.5 }, { label: 'Q' }, { label: 'W' }, { label: 'E' }, { label: 'R' }, { label: 'T' }, { label: 'Y' }, { label: 'U' }, { label: 'I' }, { label: 'O' }, { label: 'P' }, { label: '[' }, { label: ']' }, { label: '\\', w: 1.5 }, { label: 'PgUp' }],
    [{ label: 'Caps', w: 1.75 }, { label: 'A' }, { label: 'S' }, { label: 'D' }, { label: 'F' }, { label: 'G' }, { label: 'H' }, { label: 'J' }, { label: 'K' }, { label: 'L' }, { label: ';' }, { label: "'" }, { label: 'Enter', w: 2.25 }, { label: 'PgDn' }],
    [{ label: 'Shift', w: 2.25 }, { label: 'Z' }, { label: 'X' }, { label: 'C' }, { label: 'V' }, { label: 'B' }, { label: 'N' }, { label: 'M' }, { label: ',' }, { label: '.' }, { label: '/' }, { label: 'Shift', w: 1.75 }, { label: 'Up' }, { label: 'End' }],
    [{ label: 'Ctrl', w: 1.25 }, { label: 'Win', w: 1.25 }, { label: 'Alt', w: 1.25 }, { label: 'Space', w: 6.25 }, { label: 'Alt' }, { label: 'Fn' }, { label: 'Left' }, { label: 'Down' }, { label: 'Right' }],
  ],
  '75': [
    [{ label: 'Esc' }, { label: 'F1' }, { label: 'F2' }, { label: 'F3' }, { label: 'F4' }, { label: 'F5' }, { label: 'F6' }, { label: 'F7' }, { label: 'F8' }, { label: 'F9' }, { label: 'F10' }, { label: 'F11' }, { label: 'F12' }, { label: 'Del' }, { label: 'Home' }],
    [{ label: '`' }, { label: '1' }, { label: '2' }, { label: '3' }, { label: '4' }, { label: '5' }, { label: '6' }, { label: '7' }, { label: '8' }, { label: '9' }, { label: '0' }, { label: '-' }, { label: '=' }, { label: 'BS', w: 2 }],
    [{ label: 'Tab', w: 1.5 }, { label: 'Q' }, { label: 'W' }, { label: 'E' }, { label: 'R' }, { label: 'T' }, { label: 'Y' }, { label: 'U' }, { label: 'I' }, { label: 'O' }, { label: 'P' }, { label: '[' }, { label: ']' }, { label: '\\', w: 1.5 }],
    [{ label: 'Caps', w: 1.75 }, { label: 'A' }, { label: 'S' }, { label: 'D' }, { label: 'F' }, { label: 'G' }, { label: 'H' }, { label: 'J' }, { label: 'K' }, { label: 'L' }, { label: ';' }, { label: "'" }, { label: 'Enter', w: 2.25 }],
    [{ label: 'Shift', w: 2.25 }, { label: 'Z' }, { label: 'X' }, { label: 'C' }, { label: 'V' }, { label: 'B' }, { label: 'N' }, { label: 'M' }, { label: ',' }, { label: '.' }, { label: '/' }, { label: 'Shift', w: 1.75 }, { label: 'Up' }],
    [{ label: 'Ctrl', w: 1.25 }, { label: 'Win', w: 1.25 }, { label: 'Alt', w: 1.25 }, { label: 'Space', w: 6.25 }, { label: 'Alt' }, { label: 'Fn' }, { label: 'Left' }, { label: 'Down' }, { label: 'Right' }],
  ],
};

const POLLING_OPTIONS = [
  { value: 1000, label: '1000 Hz' },
  { value: 2000, label: '2000 Hz' },
  { value: 4000, label: '4000 Hz' },
  { value: 8000, label: '8000 Hz' },
];

const LIGHT_MODE_OPTIONS = [
  { value: 'static', label: '常亮' },
  { value: 'breath', label: '呼吸' },
  { value: 'wave', label: '彩虹波浪' },
  { value: 'reactive', label: '单点亮' },
];

const PRECISION_OPTIONS = [
  { value: 0.05, label: '0.05 mm' },
  { value: 0.02, label: '0.02 mm' },
  { value: 0.01, label: '0.01 mm' },
];

const DEFAULT_SUMMARY = {
  vendorName: 'Example',
  displayName: '示例 75% 磁轴键盘',
  category: 'keyboard',
  connected: true,
  connectionMode: 'wired',
  hasBattery: false,
  batteryPercent: null,
  layoutLabel: '75% 配列',
  isMock: true,
};

export function KeyboardWorkspaceTemplate({ session = null, deviceSummary = null, featureSlots = null, onBackHome }) {
  const summary = useMemo(() => ({ ...DEFAULT_SUMMARY, ...(session?.deviceSummary || {}), ...(deviceSummary || {}) }), [session, deviceSummary]);
  const [activeTab, setActiveTab] = useState('trigger');
  const [layoutMode, setLayoutMode] = useState('75');
  const [selectedKey, setSelectedKey] = useState('W');
  const [actuationMm, setActuationMm] = useState(1.2);
  const [rtEnabled, setRtEnabled] = useState(true);
  const [rtSensitivityMm, setRtSensitivityMm] = useState(0.1);
  const [precisionRtEnabled, setPrecisionRtEnabled] = useState(false);
  const [precisionStepMm, setPrecisionStepMm] = useState(0.01);
  const [pollingRate, setPollingRate] = useState(8000);
  const [lightMode, setLightMode] = useState('wave');
  const [brightness, setBrightness] = useState(80);
  const [sleepEnabled, setSleepEnabled] = useState(true);
  const rows = LAYOUT_PRESETS[layoutMode] || LAYOUT_PRESETS['75'];
  const supportsPrecisionRt = true; // 接入真机时改为读取硬件能力位，严禁渲染无效假开关

  const keyboardStage = (
    <div className="flex flex-col gap-3 af-stage-max-width mx-auto w-full">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Badge variant="accent" size="sm">选中按键: {selectedKey}</Badge>
          <span className="text-xs text-[var(--text-muted)]">1U 保持 1:1 等比方块占位，接入真机后替换为矩阵键位数据</span>
        </div>
        <SegmentedPill
          size="sm"
          value={layoutMode}
          onChange={setLayoutMode}
          options={[{ value: '65', label: '65% 配列' }, { value: '75', label: '75% 配列' }]}
        />
      </div>
      <div
        className="flex flex-col gap-1.5 p-3 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] overflow-x-auto custom-scrollbar"
        style={{ borderRadius: 'var(--radius-in-panel-12, 12px)' }}
      >
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} className="flex gap-1.5 min-w-fit">
            {row.map((keyItem, colIdx) => {
              const unit = keyItem.w || 1;
              const isSelected = selectedKey === keyItem.label;
              return (
                <button
                  key={`${rowIdx}-${colIdx}-${keyItem.label}`}
                  type="button"
                  onClick={() => setSelectedKey(keyItem.label)}
                  className={`flex items-center justify-center text-[11px] font-medium border transition-colors cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]'
                      : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/50'
                  }`}
                  style={{ flex: `${unit} 1 0%`, minWidth: `${unit * 38}px`, aspectRatio: `${unit} / 1`, maxHeight: '44px', borderRadius: 'var(--radius-control-inner, 8px)' }}
                >
                  <span className="truncate px-0.5">{keyItem.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  const renderDeck = () => {
    if (activeTab === 'trigger') {
      return (
        <SettingGroup title="触发与快速重置（RT）" description="标准触发参数卡片 Deck；下方虚线区演示机型独有扩展项的挂载方式。" icon={<Zap className="w-4 h-4" strokeWidth={1.75} />}>
          <Slider label="触发行程" value={actuationMm} min={0.1} max={4.0} step={0.1} valueDisplay={`${actuationMm.toFixed(1)} mm`} onChange={setActuationMm} />
          <ToggleSetting label="启用快速重置（RT）" description="按压触发后抬起即刻重置，适合急停类游戏场景。" checked={rtEnabled} onChange={setRtEnabled} />
          <Slider label="RT 灵敏度" value={rtSensitivityMm} min={0.02} max={2.0} step={0.02} disabled={!rtEnabled} valueDisplay={`${rtSensitivityMm.toFixed(2)} mm`} onChange={setRtSensitivityMm} />
          <SettingRow label="USB 回报率" description="仅展示固件真实支持的档位。" control={<Select size="sm" value={pollingRate} options={POLLING_OPTIONS} onChange={setPollingRate} className="w-36" />} />
          {/* 机型独有能力插槽示例：根据协议真实能力位按需追加，不支持时直接不渲染 */}
          {supportsPrecisionRt && (
            <div className="flex flex-col gap-3 pt-3 mt-1 border-t border-dashed border-[var(--border-hairline)]">
              <ToggleSetting
                label="高精度 RT"
                badge={<Badge variant="accent" size="sm"><Sparkles className="w-3 h-3" strokeWidth={1.75} />机型独有示例</Badge>}
                description="示例扩展位：在此按需追加厂商私有特性（如 0.01mm 步进微调或死区补偿）。"
                checked={precisionRtEnabled}
                disabled={!rtEnabled}
                onChange={setPrecisionRtEnabled}
              />
              {precisionRtEnabled && rtEnabled && (
                <OptionChipGroup label="高精度步进" size="sm" options={PRECISION_OPTIONS} value={precisionStepMm} onChange={setPrecisionStepMm} />
              )}
            </div>
          )}
        </SettingGroup>
      );
    }

    if (activeTab === 'lighting') {
      return (
        <SettingGroup title="灯光设置" description="在此接入灯效模式卡片网格、2D 调色板与亮度滑块。" icon={<Lightbulb className="w-4 h-4" strokeWidth={1.75} />}>
          <SettingRow label="灯效模式" control={<Select size="sm" value={lightMode} options={LIGHT_MODE_OPTIONS} onChange={setLightMode} className="w-40" />} />
          <Slider label="整体亮度" value={brightness} min={0} max={100} step={5} valueDisplay={`${brightness}%`} onChange={setBrightness} />
        </SettingGroup>
      );
    }

    if (activeTab === 'settings') {
      return (
        <SettingGroup title="设备设置" description="固件信息、板载配置与省电策略占位卡片。" icon={<Settings2 className="w-4 h-4" strokeWidth={1.75} />}>
          <ToggleSetting label="空闲自动休眠灯效" description="仅在目标硬件支持时开放。" checked={sleepEnabled} onChange={setSleepEnabled} />
        </SettingGroup>
      );
    }

    const tabMeta = KEYBOARD_TABS.find((t) => t.id === activeTab);
    return (
      <SettingGroup title={tabMeta?.label || '功能配置'} description={`当前选中按键：${selectedKey}。请在此挂载对应协议表单卡片或编辑列表。`} icon={tabMeta?.icon}>
        <SettingRow label="状态占位" description="接入协议后可在此读写键位映射、DKS/MT/SOCD 高级键或宏序列。" control={<Badge variant="neutral" size="sm">待接入协议</Badge>} />
      </SettingGroup>
    );
  };

  return (
    <DriverWorkspaceShell
      deviceSummary={summary}
      tabs={KEYBOARD_TABS}
      activeTabId={activeTab}
      onTabChange={setActiveTab}
      featureSlots={featureSlots}
      onBackHome={onBackHome}
      stage={keyboardStage}
      panel={
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 pb-2 flex flex-col gap-3">
          {renderDeck()}
        </div>
      }
    />
  );
}

export default KeyboardWorkspaceTemplate;
