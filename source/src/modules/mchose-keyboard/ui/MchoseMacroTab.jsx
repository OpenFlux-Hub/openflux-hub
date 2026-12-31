import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  Play,
  Square,
  Trash2,
  Plus,
  Clock,
  ChevronUp,
  ChevronDown,
  Copy,
  Pencil,
  Check,
  X,
  RefreshCw,
  Keyboard,
  MousePointerClick,
  ArrowRight,
  FolderPlus,
} from 'lucide-react';
import {
  useI18n,
  useToast,
  Button,
  Modal,
  SegmentedPill,
  Select,
  Badge,
} from './LocalHostBridge.jsx';
import { webCodeToHidUsage } from '../services/mchoseKeycodeMapper.js';
import { MCHOSE_FULL_104_KEYS } from './MchoseKeybindsTab.jsx';

const MACRO_LIB_LIMIT = 30;

const MACRO_MODE_OPTIONS = [
  {
    value: 1,
    label: '执行一次',
    shortLabel: '一次',
    desc: '按下触发后完整执行一次动作序列，执行结束自动停止',
  },
  {
    value: 0,
    label: '按住时循环',
    shortLabel: '按住循环',
    desc: '按住按键期间循环执行动作，松开按键后立即停止',
  },
  {
    value: 255,
    label: '再次按下停止',
    shortLabel: '切换循环',
    desc: '点击一次开始循环执行，再次点击同一按键即可停止',
  },
];

const MOUSE_BUTTON_OPTIONS = [
  { value: 1, label: '左键' },
  { value: 2, label: '右键' },
  { value: 4, label: '中键' },
  { value: 8, label: '后退' },
  { value: 16, label: '前进' },
];

const KEY_SELECT_OPTIONS = MCHOSE_FULL_104_KEYS.map((k) => ({
  value: k.id,
  label: `${k.label} (${k.id})`,
}));

function getModeShortLabel(mode) {
  const found = MACRO_MODE_OPTIONS.find((m) => m.value === Number(mode));
  return found ? found.shortLabel : '一次';
}

function calcMacroTotalMs(actions = []) {
  if (!Array.isArray(actions)) return 0;
  let total = 0;
  for (const act of actions) {
    if (act?.type === 'delay') {
      total += Math.max(0, Number(act.ms) || 0);
    }
  }
  return total;
}

function makeUid(prefix = 'act') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function attachUids(actions = [], macroId = 'm') {
  if (!Array.isArray(actions)) return [];
  return actions.map((a, i) => ({
    ...a,
    _uid: a._uid || `${macroId}_${i}_${a.type}_${a.keyCode ?? a.mouseButton ?? a.ms ?? 0}`,
  }));
}

function mapDomMouseButtonToCode(button) {
  if (button === 0) return { code: 1, label: '左键' };
  if (button === 2) return { code: 2, label: '右键' };
  if (button === 1) return { code: 4, label: '中键' };
  if (button === 3) return { code: 8, label: '后退' };
  if (button === 4) return { code: 16, label: '前进' };
  return null;
}

export default function MchoseMacroTab({
  macroLibrary = [],
  selectedMacroId = null,
  isSyncing = false,
  isBusy = false,
  onSelectMacro,
  onCreateMacro,
  onRenameMacro,
  onDuplicateMacro,
  onDeleteMacro,
  onSaveMacro,
  onRefreshMacros,
  onGoToKeybinds,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();

  const currentMacro = useMemo(() => {
    if (!Array.isArray(macroLibrary) || macroLibrary.length === 0) return null;
    if (selectedMacroId) {
      const hit = macroLibrary.find((m) => m.id === selectedMacroId);
      if (hit) return hit;
    }
    return macroLibrary[0];
  }, [macroLibrary, selectedMacroId]);

  const [draftName, setDraftName] = useState('');
  const [macroMode, setMacroMode] = useState(1);
  const [actions, setActions] = useState([]);
  const [useDefaultDelay, setUseDefaultDelay] = useState(false);
  const [defaultDelayMs, setDefaultDelayMs] = useState(50);
  const [isRecording, setIsRecording] = useState(false);
  const [renamingId, setRenamingId] = useState(null);
  const [renamingValue, setRenamingValue] = useState('');

  const [showAddKeyModal, setShowAddKeyModal] = useState(false);
  const [manualKeyId, setManualKeyId] = useState('KeyQ');
  const [manualKeyAction, setManualKeyAction] = useState('both');

  const [showAddMouseModal, setShowAddMouseModal] = useState(false);
  const [manualMouseBtn, setManualMouseBtn] = useState(1);
  const [manualMouseAction, setManualMouseAction] = useState('both');

  const lastEventTimeRef = useRef(null);
  const pressedKeysRef = useRef(new Set());
  const recordZoneRef = useRef(null);

  useEffect(() => {
    if (!currentMacro) {
      setDraftName('');
      setMacroMode(1);
      setActions([]);
      setUseDefaultDelay(false);
      setDefaultDelayMs(50);
      setIsRecording(false);
      return;
    }
    setDraftName(currentMacro.name || '');
    setMacroMode(currentMacro.mode === 0 || currentMacro.mode === 1 || currentMacro.mode === 255 ? currentMacro.mode : 1);
    setActions(attachUids(currentMacro.actions, currentMacro.id));
    setUseDefaultDelay(Boolean(currentMacro.useDefaultDelay));
    setDefaultDelayMs(Math.max(5, Math.min(65535, Number(currentMacro.defaultDelayMs) || 50)));
    setIsRecording(false);
  }, [currentMacro?.id, currentMacro?.updatedAt]);

  // Ctrl + Alt + R 全局快捷切换录制（仅在当前页已选中指令时生效）
  useEffect(() => {
    if (!currentMacro) return undefined;
    const onShortcut = (e) => {
      if (e.ctrlKey && e.altKey && (e.code === 'KeyR' || e.key?.toLowerCase() === 'r')) {
        e.preventDefault();
        e.stopPropagation();
        setIsRecording((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onShortcut, true);
    return () => window.removeEventListener('keydown', onShortcut, true);
  }, [currentMacro]);

  // 键盘输入录制监听
  useEffect(() => {
    if (!isRecording || !currentMacro) {
      lastEventTimeRef.current = null;
      pressedKeysRef.current.clear();
      return undefined;
    }

    const pushKeyEvent = (e, dir) => {
      if (e.code === 'F12') return;
      if (e.ctrlKey && e.altKey && (e.code === 'KeyR' || e.key?.toLowerCase() === 'r')) return;
      if (dir === 'down' && (e.repeat || pressedKeysRef.current.has(e.code))) return;
      e.preventDefault();
      e.stopPropagation();

      if (dir === 'down') pressedKeysRef.current.add(e.code);
      else pressedKeysRef.current.delete(e.code);

      const now = Date.now();
      const hid = webCodeToHidUsage(e.code);
      if (!hid) return;
      const keyMeta = MCHOSE_FULL_104_KEYS.find((k) => k.id === e.code);
      const keyLabel = keyMeta?.label || e.code.replace(/^Key|^Digit/, '');

      const batch = [];
      if (lastEventTimeRef.current !== null) {
        const delta = useDefaultDelay
          ? Math.max(5, Math.min(65535, Number(defaultDelayMs) || 50))
          : Math.max(5, Math.min(5000, now - lastEventTimeRef.current));
        batch.push({
          _uid: makeUid('dl'),
          type: 'delay',
          ms: delta,
        });
      }
      batch.push({
        _uid: makeUid(dir),
        type: dir,
        inputType: 'keyboard',
        code: e.code,
        key: keyLabel,
        keyCode: hid,
      });
      lastEventTimeRef.current = now;
      setActions((prev) => [...prev, ...batch]);
    };

    const onDown = (e) => pushKeyEvent(e, 'down');
    const onUp = (e) => pushKeyEvent(e, 'up');

    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
    };
  }, [isRecording, currentMacro, useDefaultDelay, defaultDelayMs]);

  const handleRecordZoneMouse = (e, dir) => {
    if (!isRecording) return;
    e.preventDefault();
    e.stopPropagation();
    const mapped = mapDomMouseButtonToCode(e.button);
    if (!mapped) return;
    const now = Date.now();
    const batch = [];
    if (lastEventTimeRef.current !== null) {
      const delta = useDefaultDelay
        ? Math.max(5, Math.min(65535, Number(defaultDelayMs) || 50))
        : Math.max(5, Math.min(5000, now - lastEventTimeRef.current));
      batch.push({ _uid: makeUid('dl'), type: 'delay', ms: delta });
    }
    batch.push({
      _uid: makeUid(`ms_${dir}`),
      type: dir,
      inputType: 'mouse',
      mouseButton: mapped.code,
      keyCode: mapped.code,
      key: mapped.label,
    });
    lastEventTimeRef.current = now;
    setActions((prev) => [...prev, ...batch]);
  };

  const assignedSlotCount = useMemo(
    () =>
      macroLibrary.filter(
        (m) => Number.isInteger(m.hardwareSlot) && m.hardwareSlot >= 0 && m.hardwareSlot < 16
      ).length,
    [macroLibrary]
  );

  const totalDurationSec = useMemo(() => (calcMacroTotalMs(actions) / 1000).toFixed(3), [actions]);

  const handleStartRename = (item) => {
    setRenamingId(item.id);
    setRenamingValue(item.name || '');
  };

  const handleCommitRename = () => {
    if (!renamingId) return;
    const clean = renamingValue.trim();
    if (clean) {
      onRenameMacro?.(renamingId, clean);
      if (currentMacro?.id === renamingId) {
        setDraftName(clean);
      }
    }
    setRenamingId(null);
    setRenamingValue('');
  };

  const handleInsertManualKey = () => {
    const hid = webCodeToHidUsage(manualKeyId);
    const keyMeta = MCHOSE_FULL_104_KEYS.find((k) => k.id === manualKeyId);
    const label = keyMeta?.label || manualKeyId;
    const delayVal = Math.max(5, Math.min(65535, Number(defaultDelayMs) || 50));
    const toAdd = [];
    if (manualKeyAction === 'both' || manualKeyAction === 'down') {
      toAdd.push({
        _uid: makeUid('kd'),
        type: 'down',
        inputType: 'keyboard',
        code: manualKeyId,
        key: label,
        keyCode: hid,
      });
    }
    if (manualKeyAction === 'both') {
      toAdd.push({ _uid: makeUid('dl'), type: 'delay', ms: delayVal });
    }
    if (manualKeyAction === 'both' || manualKeyAction === 'up') {
      toAdd.push({
        _uid: makeUid('ku'),
        type: 'up',
        inputType: 'keyboard',
        code: manualKeyId,
        key: label,
        keyCode: hid,
      });
    }
    setActions((prev) => [...prev, ...toAdd]);
    setShowAddKeyModal(false);
  };

  const handleInsertManualMouse = () => {
    const btnObj = MOUSE_BUTTON_OPTIONS.find((b) => b.value === Number(manualMouseBtn));
    const btnCode = btnObj?.value || 1;
    const label = btnObj?.label || '左键';
    const delayVal = Math.max(5, Math.min(65535, Number(defaultDelayMs) || 50));
    const toAdd = [];
    if (manualMouseAction === 'both' || manualMouseAction === 'down') {
      toAdd.push({
        _uid: makeUid('md'),
        type: 'down',
        inputType: 'mouse',
        mouseButton: btnCode,
        keyCode: btnCode,
        key: label,
      });
    }
    if (manualMouseAction === 'both') {
      toAdd.push({ _uid: makeUid('dl'), type: 'delay', ms: delayVal });
    }
    if (manualMouseAction === 'both' || manualMouseAction === 'up') {
      toAdd.push({
        _uid: makeUid('mu'),
        type: 'up',
        inputType: 'mouse',
        mouseButton: btnCode,
        keyCode: btnCode,
        key: label,
      });
    }
    setActions((prev) => [...prev, ...toAdd]);
    setShowAddMouseModal(false);
  };

  const handleInsertDelay = () => {
    setActions((prev) => [
      ...prev,
      {
        _uid: makeUid('dl'),
        type: 'delay',
        ms: Math.max(5, Math.min(65535, Number(defaultDelayMs) || 50)),
      },
    ]);
  };

  const moveStep = (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= actions.length) return;
    setActions((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const duplicateStep = (idx) => {
    setActions((prev) => {
      const orig = prev[idx];
      if (!orig) return prev;
      const copy = { ...orig, _uid: makeUid('dup') };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleApplyUniformDelayToAll = () => {
    const nextMs = Math.max(5, Math.min(65535, Number(defaultDelayMs) || 50));
    setActions((prev) => prev.map((a) => (a.type === 'delay' ? { ...a, ms: nextMs } : a)));
    addToast({ message: `已将所有延时步骤统一设为 ${nextMs} ms`, type: 'info' });
  };

  const handleSave = async () => {
    if (!currentMacro) return;
    setIsRecording(false);
    const cleanName = draftName.trim() || currentMacro.name || '未命名快捷指令';
    const cleanActions = actions.map(({ _uid, ...rest }) => rest);
    await onSaveMacro?.(currentMacro.id, {
      name: cleanName,
      mode: Number(macroMode),
      useDefaultDelay,
      defaultDelayMs: Math.max(5, Math.min(65535, Number(defaultDelayMs) || 50)),
      actions: cleanActions,
    });
  };

  return (
    <div
      data-glass="panel"
      data-testid="mchose-macro-workbench"
      className="panel-operation af-lg-panel af-squircle select-none flex-1 min-h-0 h-full flex flex-col overflow-hidden"
    >
      {/* 顶部栏 */}
      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[var(--border-hairline)] shrink-0 gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
          <span className="text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
            {t('mchose.macroLibTitle', '快捷指令库与步骤编程')}
          </span>
          <Badge variant="neutral" size="sm">
            板载已分配 {assignedSlotCount}/16
          </Badge>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            disabled={isSyncing}
            onClick={() => onRefreshMacros?.()}
            icon={
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[var(--accent-color)]' : ''}`}
              />
            }
          >
            {isSyncing ? '正在读取' : '回读板载宏'}
          </Button>
          {onGoToKeybinds && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onGoToKeybinds()}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              前往改键分配
            </Button>
          )}
        </div>
      </div>

      {/* 主体两栏布局：左侧软件快捷指令库 (0..30) + 右侧步骤编辑器 */}
      <div className="flex gap-3 flex-1 min-h-0 overflow-hidden">
        {/* 左栏：我创建的快捷指令库 */}
        <aside
          data-testid="mchose-macro-library-list"
          className="af-lg-subcard af-squircle w-[268px] lg:w-[292px] shrink-0 flex flex-col h-full rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] p-3 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[13px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                我创建的
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {macroLibrary.length}/{MACRO_LIB_LIMIT}
              </span>
            </div>
            <Button
              variant="primary"
              size="sm"
              disabled={macroLibrary.length >= MACRO_LIB_LIMIT}
              onClick={() => onCreateMacro?.()}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              新建
            </Button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
            {macroLibrary.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-3 py-8 text-[var(--text-muted)]">
                <FolderPlus className="w-10 h-10 opacity-40 mb-2" strokeWidth={1.35} />
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  还没有创建快捷指令
                </p>
                <p className="text-[11px] mt-1 leading-relaxed">
                  请先点击上方「新建」创建并命名快捷指令，再编辑动作步骤
                </p>
              </div>
            ) : (
              macroLibrary.map((item) => {
                const isSelected = currentMacro?.id === item.id;
                const isRenaming = renamingId === item.id;
                const stepCount = Array.isArray(item.actions) ? item.actions.length : 0;
                const itemDur = (calcMacroTotalMs(item.actions) / 1000).toFixed(2);
                const isBound =
                  Number.isInteger(item.hardwareSlot) &&
                  item.hardwareSlot >= 0 &&
                  item.hardwareSlot < 16;

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!isRenaming) onSelectMacro?.(item.id);
                    }}
                    onDoubleClick={() => handleStartRename(item)}
                    onKeyDown={(e) => {
                      if (isRenaming) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectMacro?.(item.id);
                      }
                    }}
                    className={`af-hover-card p-2.5 rounded-[var(--radius-in-card-10)] border transition-[background-color,border-color] duration-150 cursor-pointer group ${
                      isSelected
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]/55 ring-1 ring-[var(--accent-color)]/25'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-card)]/90 hover:border-[var(--accent-color)]/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 min-w-0">
                      {isRenaming ? (
                        <div
                          className="flex items-center gap-1 flex-1 min-w-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            autoFocus
                            value={renamingValue}
                            onChange={(e) => setRenamingValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCommitRename();
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            onBlur={handleCommitRename}
                            className="flex-1 min-w-0 px-1.5 py-0.5 text-xs rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--accent-color)] text-[var(--text-primary)] outline-none"
                          />
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleCommitRename}
                            className="p-0.5 text-[var(--accent-color)] cursor-pointer"
                            aria-label="确认重命名"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate flex-1 min-w-0">
                          {item.name}
                        </span>
                      )}

                      {!isRenaming && (
                        <div
                          className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover:opacity-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => handleStartRename(item)}
                            className="p-1 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            title="重命名"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={macroLibrary.length >= MACRO_LIB_LIMIT}
                            onClick={() => onDuplicateMacro?.(item.id)}
                            className="p-1 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-35"
                            title="复制"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMacro?.(item.id)}
                            className="p-1 rounded-[6px] text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                            title="删除"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 mt-1.5 text-[10.5px]">
                      <span className="text-[var(--text-muted)] font-mono tabular-nums truncate">
                        {stepCount > 0 ? `${stepCount} 步 · ${itemDur}s` : '待编排动作'} · {getModeShortLabel(item.mode)}
                      </span>
                      {isBound ? (
                        <span className="shrink-0 px-1.5 py-0.5 rounded-[5px] bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono text-[9.5px] font-semibold">
                          #M{item.hardwareSlot + 1}
                        </span>
                      ) : (
                        <span className="shrink-0 px-1.5 py-0.5 rounded-[5px] bg-[var(--surface-elevated)] text-[var(--text-muted)] border border-[var(--border-hairline)] text-[9.5px]">
                          软件库
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-2 pt-2 border-t border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)] leading-relaxed shrink-0">
            指令先保存在软件库（最多 30 条），在「改键配置 → 快捷指令」分配给按键时自动写入板载槽位（最多 16 槽）。
          </div>
        </aside>

        {/* 右栏：步骤编辑器 */}
        <section className="af-lg-subcard af-squircle flex-1 min-w-0 flex flex-col h-full rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] p-3 overflow-hidden">
          {!currentMacro ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10 text-[var(--text-muted)]">
              <Sparkles className="w-12 h-12 opacity-35 mb-3" strokeWidth={1.3} />
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">
                请先创建并命名快捷指令
              </h3>
              <p className="text-xs text-[var(--text-secondary)] max-w-sm leading-relaxed mb-4">
                迈从设备采用「指令库 → 分配按键」流程。新建快捷指令后再录制键盘/鼠标动作，保存后可前往「改键配置」将其绑定到任意按键。
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onCreateMacro?.()}
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                新建快捷指令
              </Button>
            </div>
          ) : (
            <>
              {/* 顶部：指令名 + 执行方式 + 保存 */}
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)] shrink-0 flex-wrap">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={() => {
                      const clean = draftName.trim();
                      if (clean && clean !== currentMacro.name) {
                        onRenameMacro?.(currentMacro.id, clean);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    placeholder="输入快捷指令名称..."
                    aria-label="快捷指令名称"
                    className="min-w-[140px] max-w-[220px] px-2.5 py-1 text-xs font-semibold rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                  />
                  <SegmentedPill
                    size="sm"
                    ariaLabel="宏执行方式"
                    value={Number(macroMode)}
                    onChange={(v) => setMacroMode(Number(v))}
                    options={MACRO_MODE_OPTIONS.map((m) => ({ value: m.value, label: m.label }))}
                  />
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {Number.isInteger(currentMacro.hardwareSlot) && currentMacro.hardwareSlot >= 0 && (
                    <Badge variant="success" size="sm">
                      已绑 #M{currentMacro.hardwareSlot + 1}
                    </Badge>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isBusy}
                    onClick={handleSave}
                    icon={
                      isBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />
                    }
                  >
                    保存
                  </Button>
                </div>
              </div>

              {/* 第二行：录制 + 添加指令 + 统一延时 + 统计 */}
              <div className="flex items-center justify-between gap-2 py-2 shrink-0 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsRecording((v) => !v)}
                    className={`af-press px-2.5 py-1 rounded-[var(--radius-control)] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${
                      isRecording
                        ? 'bg-[var(--error-color,#F04248)] text-white'
                        : 'bg-[var(--accent-color)] text-[var(--accent-text)]'
                    }`}
                  >
                    {isRecording ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3 fill-current" />
                    )}
                    <span className="whitespace-nowrap">
                      {isRecording ? '停止录制 (Ctrl + Alt + R)' : '开始录制 (Ctrl + Alt + R)'}
                    </span>
                  </button>

                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isRecording}
                    onClick={() => setShowAddKeyModal(true)}
                    icon={<Keyboard className="w-3.5 h-3.5" />}
                  >
                    键盘功能
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isRecording}
                    onClick={() => setShowAddMouseModal(true)}
                    icon={<MousePointerClick className="w-3.5 h-3.5" />}
                  >
                    鼠标功能
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isRecording}
                    onClick={handleInsertDelay}
                    icon={<Clock className="w-3.5 h-3.5" />}
                  >
                    操作延迟
                  </Button>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] shrink-0">
                  <span className="font-mono tabular-nums text-[var(--text-muted)]">
                    共 {actions.length} 步 · {totalDurationSec} s
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useDefaultDelay}
                      onChange={(e) => setUseDefaultDelay(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[var(--accent-color)] cursor-pointer"
                    />
                    <span className="whitespace-nowrap">使用统一延迟</span>
                  </label>
                  <div className="flex items-center border border-[var(--border-hairline)] rounded-[var(--radius-input)] bg-[var(--surface-card)] px-1 py-0.5">
                    <input
                      type="number"
                      min={5}
                      max={65535}
                      value={defaultDelayMs}
                      onChange={(e) =>
                        setDefaultDelayMs(Math.max(5, Math.min(65535, parseInt(e.target.value, 10) || 50)))
                      }
                      className="w-11 text-center text-xs font-mono font-semibold tabular-nums focus:outline-none bg-transparent text-[var(--text-primary)]"
                    />
                    <span className="text-[10px] text-[var(--text-muted)] font-mono ml-0.5">ms</span>
                  </div>
                  {actions.some((a) => a.type === 'delay') && (
                    <button
                      type="button"
                      onClick={handleApplyUniformDelayToAll}
                      className="text-[11px] text-[var(--accent-color)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      应用全部
                    </button>
                  )}
                  {actions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsRecording(false);
                        setActions([]);
                      }}
                      className="text-[11px] text-[var(--text-muted)] hover:text-rose-500 cursor-pointer whitespace-nowrap"
                    >
                      清空步骤
                    </button>
                  )}
                </div>
              </div>

              {/* 录制提示区（录制中支持鼠标点击捕获） */}
              {isRecording && (
                <div
                  ref={recordZoneRef}
                  onMouseDown={(e) => handleRecordZoneMouse(e, 'down')}
                  onMouseUp={(e) => handleRecordZoneMouse(e, 'up')}
                  onContextMenu={(e) => e.preventDefault()}
                  className="mb-2 px-3 py-2 rounded-[var(--radius-control)] border border-rose-500/40 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 font-medium flex items-center justify-between shrink-0 cursor-crosshair"
                >
                  <span>正在监听键盘按键；在此提示条内点击鼠标也可录入左/中/右键动作</span>
                  <span className="font-mono text-[10.5px]">Ctrl+Alt+R 停止</span>
                </div>
              )}

              {/* 步骤列表 */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/85 border border-[var(--border-hairline)]">
                {actions.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)] py-8">
                    <Keyboard className="w-11 h-11 opacity-30 mb-2" strokeWidth={1.3} />
                    <span className="text-xs font-medium">暂无步骤</span>
                    <span className="text-[11px] mt-1">
                      点击上方「开始录制」或使用「键盘功能 / 鼠标功能 / 操作延迟」手动编排
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {actions.map((act, idx) => {
                      const isMouse = act.inputType === 'mouse' || act.type === 'mousedown' || act.type === 'mouseup';
                      const isDown = act.type === 'down' || act.type === 'mousedown';
                      return (
                        <div
                          key={act._uid || idx}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-xs hover:border-[var(--accent-color)]/45 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)] w-6 shrink-0">
                              #{idx + 1}
                            </span>

                            {act.type === 'delay' ? (
                              <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-mono font-medium">
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                <span>延迟</span>
                                <input
                                  type="number"
                                  min={5}
                                  max={65535}
                                  value={act.ms ?? 50}
                                  onChange={(e) => {
                                    const nextMs = Math.max(
                                      5,
                                      Math.min(65535, Number(e.target.value) || 5)
                                    );
                                    setActions((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, ms: nextMs } : item
                                      )
                                    );
                                  }}
                                  className="w-14 px-1.5 py-0.5 text-center font-semibold tabular-nums bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-input)] focus:outline-none focus:border-[var(--accent-color)] text-[var(--text-primary)]"
                                />
                                <span>ms</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 min-w-0">
                                {isMouse ? (
                                  <MousePointerClick className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                                ) : (
                                  <Keyboard className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                                )}
                                <span className="font-mono font-semibold text-[var(--text-primary)] truncate">
                                  {act.key || act.code || `HID ${act.keyCode}`}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold border ${
                                    isDown
                                      ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20'
                                      : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                  }`}
                                >
                                  {isDown ? '按下' : '抬起'}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveStep(idx, -1)}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                              aria-label="上移"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === actions.length - 1}
                              onClick={() => moveStep(idx, 1)}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                              aria-label="下移"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateStep(idx)}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              title="复制步骤"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setActions((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 rounded-[6px] text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                              title="删除步骤"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* 插入键盘按键弹窗（使用 @astraflux/ui-kit Select，零原生 select） */}
      <Modal
        open={showAddKeyModal}
        onClose={() => setShowAddKeyModal(false)}
        size="sm"
        title="添加键盘功能"
      >
        <div className="space-y-3.5 text-xs">
          <div className="space-y-1">
            <span className="font-semibold text-[var(--text-secondary)] block">选择目标按键</span>
            <Select
              value={manualKeyId}
              onChange={(val) => setManualKeyId(val)}
              options={KEY_SELECT_OPTIONS}
              ariaLabel="选择目标按键"
            />
          </div>

          <div className="space-y-1">
            <span className="font-semibold text-[var(--text-secondary)] block">动作类型</span>
            <SegmentedPill
              size="sm"
              value={manualKeyAction}
              onChange={(v) => setManualKeyAction(v)}
              options={[
                { value: 'both', label: '按下 + 抬起' },
                { value: 'down', label: '仅按下' },
                { value: 'up', label: '仅抬起' },
              ]}
            />
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              按下到抬起间隔 (ms，最小 5ms)
            </span>
            <input
              type="number"
              min={5}
              max={65535}
              value={defaultDelayMs}
              onChange={(e) => setDefaultDelayMs(Math.max(5, Math.min(65535, Number(e.target.value) || 5)))}
              className="w-full px-3 py-1.5 rounded-[var(--radius-control-inner,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] font-mono outline-none"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setShowAddKeyModal(false)}>
              取消
            </Button>
            <Button variant="primary" size="sm" onClick={handleInsertManualKey}>
              确认添加
            </Button>
          </div>
        </div>
      </Modal>

      {/* 插入鼠标按键弹窗 */}
      <Modal
        open={showAddMouseModal}
        onClose={() => setShowAddMouseModal(false)}
        size="sm"
        title="添加鼠标功能"
      >
        <div className="space-y-3.5 text-xs">
          <div className="space-y-1">
            <span className="font-semibold text-[var(--text-secondary)] block">选择鼠标按键</span>
            <div className="grid grid-cols-3 gap-1.5">
              {MOUSE_BUTTON_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setManualMouseBtn(opt.value)}
                  className={`py-2 rounded-[var(--radius-control-inner,8px)] border text-xs font-semibold cursor-pointer transition-colors ${
                    Number(manualMouseBtn) === opt.value
                      ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-color)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="font-semibold text-[var(--text-secondary)] block">动作类型</span>
            <SegmentedPill
              size="sm"
              value={manualMouseAction}
              onChange={(v) => setManualMouseAction(v)}
              options={[
                { value: 'both', label: '按下 + 抬起' },
                { value: 'down', label: '仅按下' },
                { value: 'up', label: '仅抬起' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setShowAddMouseModal(false)}>
              取消
            </Button>
            <Button variant="primary" size="sm" onClick={handleInsertManualMouse}>
              确认添加
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
