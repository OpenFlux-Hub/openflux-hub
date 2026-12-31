import React, { useMemo, useState } from 'react';
import {
  Search,
  MousePointerClick,
  Keyboard,
  Volume2,
  Layers,
  Ban,
  Check,
} from 'lucide-react';
import { Badge } from '../../../ui-kit/index.js';
import { useI18n } from '../ui/LocalHostBridge.jsx';

const ACTION_GROUPS = [
  {
    id: 'system',
    label: '系统按键',
    icon: MousePointerClick,
    sections: [
      {
        title: '鼠标',
        actions: [
          { id: 'mouse_left', type: 'mouse', code: 0x01, label: '左键', enLabel: 'Left Click' },
          { id: 'mouse_right', type: 'mouse', code: 0x02, label: '右键', enLabel: 'Right Click' },
          { id: 'mouse_middle', type: 'mouse', code: 0x04, label: '中键', enLabel: 'Middle Click' },
          { id: 'mouse_forward', type: 'mouse', code: 0x10, label: '前进', enLabel: 'Forward' },
          { id: 'mouse_back', type: 'mouse', code: 0x08, label: '后退', enLabel: 'Back' },
          { id: 'scroll_up', type: 'scroll', code: 0x00, label: '滚轮向上', enLabel: 'Scroll Up' },
          { id: 'scroll_down', type: 'scroll', code: 0x01, label: '滚轮向下', enLabel: 'Scroll Down' },
        ],
      },
      {
        title: '板载与 DPI',
        actions: [
          { id: 'dpi_cycle', type: 'dpi', code: 0x00, label: 'DPI 循环切换', enLabel: 'DPI Cycle' },
          { id: 'dpi_up', type: 'dpi', code: 0x02, label: 'DPI +', enLabel: 'DPI +' },
          { id: 'dpi_down', type: 'dpi', code: 0x03, label: 'DPI -', enLabel: 'DPI -' },
          { id: 'profile_cycle', type: 'profile', code: 0xff, label: '循环切换板载配置', enLabel: 'Cycle Profile' },
        ],
      },
    ],
  },
  {
    id: 'keyboard',
    label: '键盘按键',
    icon: Keyboard,
    sections: [
      {
        title: '常用快捷键',
        actions: [
          { id: 'kb_copy', type: 'combo', modifier: 0x01, code: 0x06, label: 'Ctrl + C', enLabel: 'Ctrl + C' },
          { id: 'kb_paste', type: 'combo', modifier: 0x01, code: 0x19, label: 'Ctrl + V', enLabel: 'Ctrl + V' },
          { id: 'kb_undo', type: 'combo', modifier: 0x01, code: 0x1d, label: 'Ctrl + Z', enLabel: 'Ctrl + Z' },
          { id: 'kb_space', type: 'keyboard', code: 0x2c, label: 'Space', enLabel: 'Space' },
          { id: 'kb_enter', type: 'keyboard', code: 0x28, label: 'Enter', enLabel: 'Enter' },
          { id: 'kb_esc', type: 'keyboard', code: 0x29, label: 'Esc', enLabel: 'Esc' },
          { id: 'kb_shift', type: 'keyboard', code: 0xe1, label: 'LShift', enLabel: 'LShift' },
          { id: 'kb_ctrl', type: 'keyboard', code: 0xe0, label: 'LCtrl', enLabel: 'LCtrl' },
          { id: 'kb_f', type: 'keyboard', code: 0x09, label: 'F', enLabel: 'F' },
          { id: 'kb_r', type: 'keyboard', code: 0x15, label: 'R', enLabel: 'R' },
        ],
      },
    ],
  },
  {
    id: 'media',
    label: '多媒体',
    icon: Volume2,
    sections: [
      {
        title: '音频与播放',
        actions: [
          { id: 'media_vol_up', type: 'media', code: 0xe9, label: '音量 +', enLabel: 'Volume +' },
          { id: 'media_vol_down', type: 'media', code: 0xea, label: '音量 -', enLabel: 'Volume -' },
          { id: 'media_mute', type: 'media', code: 0xe2, label: '静音', enLabel: 'Mute' },
          { id: 'media_play', type: 'media', code: 0xcd, label: '播放 / 暂停', enLabel: 'Play / Pause' },
        ],
      },
    ],
  },
  {
    id: 'disable',
    label: '禁用',
    icon: Ban,
    sections: [
      {
        title: '按键屏蔽',
        actions: [
          { id: 'disabled', type: 'disable', code: 0x00, label: '禁用此按键', enLabel: 'Disable Button' },
        ],
      },
    ],
  },
];

const BUTTON_NAMES = [
  { index: 0, key: 'mouse.btnLeft', fallback: '左键' },
  { index: 1, key: 'mouse.btnRight', fallback: '右键' },
  { index: 2, key: 'mouse.btnMiddle', fallback: '中键' },
  { index: 3, key: 'mouse.btnForward', fallback: '前进侧键' },
  { index: 4, key: 'mouse.btnBack', fallback: '后退侧键' },
  { index: 5, key: 'mouse.btnDpi', fallback: 'DPI 键' },
];

export default function MouseButtonsTab({
  buttonCount = 6,
  selectedButtonIndex = 0,
  buttonMappings = {},
  isBusy = false,
  onSetButtonMapping,
}) {
  const { language, t } = useI18n();
  const [activeGroup, setActiveGroup] = useState('system');
  const [searchQuery, setSearchQuery] = useState('');
  const isZh = !language || language.startsWith('zh');

  const visibleButtons = BUTTON_NAMES.slice(0, Math.max(5, Math.min(6, Number(buttonCount) || 6)));
  const currentBtnMeta =
    visibleButtons.find((b) => b.index === selectedButtonIndex) || visibleButtons[0];
  const currentMapping = buttonMappings?.[selectedButtonIndex];
  const currentMappedLabel =
    typeof currentMapping === 'string'
      ? currentMapping
      : currentMapping?.label || t(currentBtnMeta.key, currentBtnMeta.fallback);

  const displaySections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return ACTION_GROUPS.flatMap((grp) =>
        grp.sections
          .map((sec) => ({
            title: `${grp.label} · ${sec.title}`,
            actions: sec.actions.filter(
              (act) =>
                act.label.toLowerCase().includes(q) || act.enLabel.toLowerCase().includes(q)
            ),
          }))
          .filter((sec) => sec.actions.length > 0)
      );
    }
    const group = ACTION_GROUPS.find((g) => g.id === activeGroup) || ACTION_GROUPS[0];
    return group.sections;
  }, [activeGroup, searchQuery]);

  return (
    <section
      data-glass="panel"
      data-testid="mouse-buttons-panel"
      className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] h-full flex flex-col gap-3 min-h-0 overflow-hidden"
    >
      {/* 顶部当前选中键位徽标 */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13.5px] font-semibold font-title text-[var(--text-primary)] truncate">
            {t(currentBtnMeta.key, currentBtnMeta.fallback)}
          </span>
          <Badge variant="accent" size="sm" className="truncate max-w-[140px]">
            {currentMappedLabel}
          </Badge>
        </div>
        <Layers className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
      </div>

      {/* 圆角搜索栏 */}
      <div className="relative shrink-0">
        <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="搜索按键或功能..."
          className="w-full pl-8 pr-3 py-2 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]"
        />
      </div>

      {/* 分类标签栏 */}
      {!searchQuery.trim() && (
        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] shrink-0">
          {ACTION_GROUPS.map((grp) => {
            const isAct = grp.id === activeGroup;
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => setActiveGroup(grp.id)}
                className={`af-press py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer truncate ${
                  isAct
                    ? 'bg-[var(--text-primary)] text-[var(--surface-card)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {grp.label}
              </button>
            );
          })}
        </div>
      )}

      <p className="text-[10.5px] text-[var(--text-muted)] px-0.5 shrink-0">
        点击下方功能项即可分配至左侧选中的物理按键
      </p>

      {/* 分组列表（对齐 M HUB 与 ATK 清爽分隔行列表） */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar -mx-1.5 -my-1 px-1.5 py-1 space-y-3">
        {displaySections.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            未找到匹配的功能项
          </div>
        ) : (
          displaySections.map((sec) => (
            <div key={sec.title} className="space-y-1">
              <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                {sec.title}
              </div>
              <div className="divide-y divide-[var(--border-hairline)] rounded-[var(--radius-in-panel-12,12px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/45 overflow-hidden">
                {sec.actions.map((act) => {
                  const displayLabel = isZh ? act.label : act.enLabel;
                  const isAssigned =
                    currentMapping?.id === act.id ||
                    currentMapping?.actionId === act.id ||
                    currentMapping?.label === act.label ||
                    currentMapping?.label === displayLabel;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onSetButtonMapping?.(selectedButtonIndex, {
                          ...act,
                          label: displayLabel,
                        })
                      }
                      className={`af-press w-full px-3 py-2.5 text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        isAssigned
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold'
                          : 'text-[var(--text-primary)] hover:bg-[var(--surface-card)]'
                      }`}
                    >
                      <span className="truncate">{displayLabel}</span>
                      {isAssigned && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
