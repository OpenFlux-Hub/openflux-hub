import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Play, 
  Square, 
  Trash2, 
  Save, 
  Plus, 
  Clock, 
  CheckCircle2, 
  ChevronUp, 
  ChevronDown, 
  Package,
  Layers,
  ArrowDownCircle,
  ArrowUpCircle,
  X,
  RefreshCw,
  Cpu
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import { Modal, Button } from './ui';
import { SegmentedPill } from './ui/SegmentedPill.jsx';
import { macroService, MACRO_MODES } from '../services/macroService';
import { keyboardService } from '../services/keyboardService';
import { HID_KEYCODES, KEYCODE_LABELS } from '../constants/keycodes';

export default function MacroTab({ onAssignToKey }) {
  const { addToast } = useToast();
  const { language, t } = useI18n();
  
  const [macros, setMacros] = useState(() => macroService.getAllMacros());
  const [selectedMacroId, setSelectedMacroId] = useState('M0');
  const currentMacro = macros.find((m) => m.id === selectedMacroId) || macros[0];

  // 状态
  const [isRecording, setIsRecording] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isConnected, setIsConnected] = useState(keyboardService.connected);
  const lastEventTimeRef = useRef(null);
  const pressedKeysRef = useRef(new Set());
  const initialSyncedRef = useRef(false);

  // 手动插入按键弹窗
  const [showAddKeyModal, setShowAddKeyModal] = useState(false);
  const [manualKey, setManualKey] = useState('KeyQ');
  const [manualActionType, setManualActionType] = useState('both'); // 'both' (按下+抬起) | 'down' | 'up'

  // 同步当前选中的宏的表单状态
  const [macroMode, setMacroMode] = useState(currentMacro.mode);
  const [repeatCount, setRepeatCount] = useState(currentMacro.repeatCount || 1);
  const [useDefaultDelay, setUseDefaultDelay] = useState(currentMacro.useDefaultDelay);
  const [defaultDelayMs, setDefaultDelayMs] = useState(currentMacro.defaultDelayMs || 10);
  const [actions, setActions] = useState(currentMacro.actions || []);

  // 监听硬件连接事件与自动初次同步（仅初次连接时触发一次，严禁在录制或编辑期间覆盖用户动作）
  useEffect(() => {
    let unmounted = false;

    const performInitialSync = async () => {
      if (initialSyncedRef.current || !keyboardService.connected) return;
      try {
        const ok = await macroService.syncFromHardware();
        if (ok && !unmounted) {
          // 只有真正同步成功才置位，失败后允许下一次连接事件重试
          initialSyncedRef.current = true;
          const all = macroService.getAllMacros();
          setMacros(all);
          const cur = all.find((m) => m.id === selectedMacroId) || all[0];
          if (cur && cur.actions && cur.actions.length > 0) {
            setMacroMode(cur.mode);
            setRepeatCount(cur.repeatCount || 1);
            setUseDefaultDelay(cur.useDefaultDelay);
            setDefaultDelayMs(cur.defaultDelayMs || 10);
            setActions(cur.actions || []);
          }
        }
      } catch (err) {
        console.warn('[MacroTab] 初次硬件同步跳过:', err);
      }
    };

    const unsub = keyboardService.subscribe((state) => {
      setIsConnected(state.connected);
      if (state.connected && !initialSyncedRef.current && !unmounted) {
        performInitialSync();
      }
    });

    if (keyboardService.connected && !initialSyncedRef.current) {
      performInitialSync();
    }

    return () => {
      unmounted = true;
      unsub();
    };
  }, []);

  // 切换宏时载入对应配置（先将离开宏的当前草稿更新至内存，避免来回切换丢失编辑）
  const prevMacroIdRef = useRef(selectedMacroId);
  useEffect(() => {
    if (prevMacroIdRef.current && prevMacroIdRef.current !== selectedMacroId) {
      macroService.updateMacro(prevMacroIdRef.current, {
        mode: macroMode,
        repeatCount,
        useDefaultDelay,
        defaultDelayMs,
        actions,
      });
    }
    prevMacroIdRef.current = selectedMacroId;

    if (currentMacro) {
      setMacroMode(currentMacro.mode);
      setRepeatCount(currentMacro.repeatCount || 1);
      setUseDefaultDelay(currentMacro.useDefaultDelay);
      setDefaultDelayMs(currentMacro.defaultDelayMs || 10);
      setActions(currentMacro.actions || []);
      if (isRecording) {
        setIsRecording(false);
      }
    }
  }, [selectedMacroId]);

  // 全局键盘录制监听（对齐官方防抖、消除系统长按重复键、精确注入 HID 键码）
  useEffect(() => {
    if (!isRecording) {
      lastEventTimeRef.current = null;
      pressedKeysRef.current.clear();
      return;
    }

    const handleKeyDown = (e) => {
      if (e.code === 'F12') return;
      // 关键防抖：过滤系统长按导致的重复 keydown 事件
      if (e.repeat || pressedKeysRef.current.has(e.code)) return;

      e.preventDefault();
      e.stopPropagation();

      pressedKeysRef.current.add(e.code);
      const now = Date.now();
      const newActions = [];

      // 精准计算标准 HID Keycode
      const hidCode = HID_KEYCODES[e.code] || (e.key ? (KEYCODE_LABELS ? Object.entries(KEYCODE_LABELS).find(([_, l]) => l.toLowerCase() === e.key.toLowerCase())?.[0] : null) : null) || 0x04;
      const keyLabel = KEYCODE_LABELS[hidCode] || (e.key ? e.key.toUpperCase() : e.code);

      // 如果有前置事件，插入延时节点
      if (lastEventTimeRef.current !== null) {
        const delta = useDefaultDelay ? defaultDelayMs : Math.max(1, Math.min(2000, now - lastEventTimeRef.current));
        newActions.push({
          id: `delay-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          type: 'delay',
          ms: delta,
        });
      }

      newActions.push({
        id: `down-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        type: 'down',
        code: e.code,
        key: keyLabel,
        keyCode: Number(hidCode) || 0x04,
      });

      lastEventTimeRef.current = now;
      setActions((prev) => [...prev, ...newActions]);
    };

    const handleKeyUp = (e) => {
      if (e.code === 'F12') return;
      e.preventDefault();
      e.stopPropagation();

      pressedKeysRef.current.delete(e.code);
      const now = Date.now();
      const newActions = [];

      const hidCode = HID_KEYCODES[e.code] || (e.key ? (KEYCODE_LABELS ? Object.entries(KEYCODE_LABELS).find(([_, l]) => l.toLowerCase() === e.key.toLowerCase())?.[0] : null) : null) || 0x04;
      const keyLabel = KEYCODE_LABELS[hidCode] || (e.key ? e.key.toUpperCase() : e.code);

      if (lastEventTimeRef.current !== null) {
        const delta = useDefaultDelay ? defaultDelayMs : Math.max(1, Math.min(2000, now - lastEventTimeRef.current));
        newActions.push({
          id: `delay-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          type: 'delay',
          ms: delta,
        });
      }

      newActions.push({
        id: `up-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        type: 'up',
        code: e.code,
        key: keyLabel,
        keyCode: Number(hidCode) || 0x04,
      });

      lastEventTimeRef.current = now;
      setActions((prev) => [...prev, ...newActions]);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
    };
  }, [isRecording, useDefaultDelay, defaultDelayMs]);

  // 手动从键盘硬件同步
  const handleSyncFromHardware = async () => {
    if (!keyboardService.connected) {
      addToast({ message: t('macro.connectRequiredToast', '键盘未连接，无法从硬件读取快捷指令'), type: 'warning' });
      return;
    }
    setIsSyncing(true);
    try {
      const ok = await macroService.syncFromHardware();
      if (ok) {
        const all = macroService.getAllMacros();
        setMacros(all);
        const cur = all.find((m) => m.id === selectedMacroId) || all[0];
        if (cur) {
          setMacroMode(cur.mode);
          setRepeatCount(cur.repeatCount || 1);
          setUseDefaultDelay(cur.useDefaultDelay);
          setDefaultDelayMs(cur.defaultDelayMs || 10);
          setActions(cur.actions || []);
        }
        addToast({ message: t('macro.syncSuccessToast', '已成功从键盘单片机同步全部板载快捷指令'), type: 'success' });
      } else {
        addToast({ message: t('macro.syncFailToast', '从硬件读取快捷指令失败，请检查连接'), type: 'error' });
      }
    } catch (e) {
      addToast({
        message: t('macro.readErrorToast', '读取异常: {err}').replace('{err}', e.message || e),
        type: 'error',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // 保存当前宏并真实下发单片机板载 Flash
  const handleSave = async () => {
    setIsRecording(false);
    setIsSaving(true);
    try {
      const res = await macroService.saveMacro(selectedMacroId, {
        mode: macroMode,
        repeatCount,
        useDefaultDelay,
        defaultDelayMs,
        actions,
      });
      setMacros(macroService.getAllMacros());
      if (res?.verified) {
        addToast({
          message: t('macro.saveVerifiedToast', '快捷指令【{name}】已写入硬件并固化至板载闪存，校验包含 {count} 个有效硬件动作')
            .replace('{name}', currentMacro.name)
            .replace('{count}', res.hardwareActionsCount),
          type: 'success',
        });
      } else if (res?.flashSaved) {
        addToast({
          message: t('macro.saveFlashToast', '快捷指令【{name}】已写入硬件并固化至板载闪存，包含 {count} 个硬件动作')
            .replace('{name}', currentMacro.name)
            .replace('{count}', res.hardwareActionsCount),
          type: 'success',
        });
      } else if (res?.success && !res?.offline) {
        addToast({
          message: t('macro.saveSuccessToast', '快捷指令【{name}】已写入硬件，包含 {count} 个动作')
            .replace('{name}', currentMacro.name)
            .replace('{count}', res.hardwareActionsCount),
          type: 'success',
        });
      } else {
        addToast({
          message: t('macro.saveOfflineToast', '键盘未连接，快捷指令【{name}】已保存至本地配置（连接键盘后点击保存即可下发板载闪存）')
            .replace('{name}', currentMacro.name),
          type: 'warning',
        });
      }
    } catch (e) {
      addToast({
        message: t('macro.saveErrorToast', '保存快捷指令失败: {err}').replace('{err}', e.message || e),
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 清除数据
  const handleClear = async () => {
    setActions([]);
    await macroService.clearMacro(selectedMacroId);
    setMacros(macroService.getAllMacros());
    addToast({
      message: t('macro.clearedToast', '快捷指令【{name}】动作数据已清空并从板载闪存清除')
        .replace('{name}', currentMacro.name),
      type: 'info',
    });
  };

  // 手动插入动作
  const handleAddManualKey = () => {
    const newItems = [];
    if (manualActionType === 'both') {
      newItems.push({
        id: `down-${Date.now()}`,
        type: 'down',
        code: manualKey,
        key: manualKey.replace('Key', ''),
      });
      newItems.push({
        id: `delay-${Date.now()}`,
        type: 'delay',
        ms: defaultDelayMs,
      });
      newItems.push({
        id: `up-${Date.now()}`,
        type: 'up',
        code: manualKey,
        key: manualKey.replace('Key', ''),
      });
    } else {
      newItems.push({
        id: `${manualActionType}-${Date.now()}`,
        type: manualActionType,
        code: manualKey,
        key: manualKey.replace('Key', ''),
      });
    }
    setActions((prev) => [...prev, ...newItems]);
    setShowAddKeyModal(false);
  };

  // 删除单步
  const handleDeleteAction = (idx) => {
    setActions((prev) => prev.filter((_, i) => i !== idx));
  };

  // 修改延迟毫秒数
  const handleUpdateDelay = (idx, newMs) => {
    const val = Math.max(1, parseInt(newMs, 10) || 1);
    setActions((prev) => prev.map((act, i) => i === idx ? { ...act, ms: val } : act));
  };

  return (
    <div className="panel-operation af-lg-panel af-squircle select-none h-full flex flex-col justify-between overflow-hidden">
      
      {/* 顶部简明提示条 */}
      <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-[var(--border-hairline)] shrink-0 min-w-0">
        <div className="flex items-center space-x-2 min-w-0 mr-2">
          <Sparkles className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
          <span className="text-sm font-semibold text-[var(--text-primary)] shrink-0 whitespace-nowrap">{t('macro.title', '快捷指令与宏编辑器')}</span>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={handleSyncFromHardware}
            disabled={isSyncing}
            className="af-press flex items-center space-x-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] transition-colors cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
            title={t('macro.readFromBoard', '从键盘读取板载宏')}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[var(--accent-color)]' : ''}`} strokeWidth={1.75} />
            <span>{isSyncing ? t('macro.reading', '正在读取') : t('macro.readFromBoard', '从键盘读取板载宏')}</span>
          </button>
          <div className="flex items-center space-x-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-500/10 px-2.5 py-1 rounded-[var(--radius-pill)] border border-emerald-500/20 shrink-0 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{isConnected ? t('macro.chipReady', '板载芯片就绪') : t('macro.localStaging', '本地暂存')}</span>
          </div>
        </div>
      </div>

      {/* 核心三栏布局 (完全对标官方与前行者 EWEADN 截屏) */}
      <div className="flex gap-3 flex-1 min-h-0 overflow-hidden">
        
        {/* ================= 第一列：宏列表 (官网 4x4 矩阵样式) ================= */}
        <div className="af-lg-subcard af-squircle w-[276px] lg:w-[286px] shrink-0 flex flex-col h-full rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] p-3 overflow-hidden">
          <div className="flex items-center justify-between mb-2 shrink-0 px-0.5">
            <span className="text-sm font-semibold font-title text-[var(--text-primary)]">{t('macro.macroList', '宏列表')}</span>
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">{t('macro.groupsCount', { count: macros.length })}</span>
          </div>

          {/* 官网 4x4 宏键矩阵面板 */}
          <div className="p-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/65 border border-[var(--border-hairline)] shrink-0">
            <div className="grid grid-cols-4 gap-2">
              {macros.map((m) => {
                const isSelected = m.id === selectedMacroId;
                const hasActions = (m.actions || []).length > 0;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMacroId(m.id)}
                    title={`${m.name}${m.alias ? ` (${m.alias})` : ''} · ${m.isHardwareSynced ? t('macro.chipReady', '板载芯片就绪') : (hasActions ? `${m.actions.length} ${t('macro.actionsUnit', '动作')}` : t('macro.unrecorded', '未录制'))}`}
                    className={`af-hover-card relative aspect-square flex items-center justify-center rounded-[var(--radius-keycap)] transition-[background-color,border-color,color] duration-150 cursor-pointer select-none font-semibold text-xs sm:text-sm tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/45 ${
                      isSelected
                        ? 'bg-[var(--accent-color)] border border-[var(--accent-color)] text-[var(--accent-text)] ring-2 ring-[var(--accent-color)]/20 shadow-xs z-10'
                        : 'bg-[var(--surface-card)]/95 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="font-semibold">{m.name}</span>
                    {hasActions && (
                      <span 
                        className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                          m.isHardwareSynced 
                            ? 'bg-emerald-400 ring-2 ring-emerald-500/20' 
                            : isSelected
                            ? 'bg-[var(--accent-text)] ring-2 ring-white/25'
                            : 'bg-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/20'
                        }`} 
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 当前选中宏信息与快速备注 */}
          <div className="mt-2.5 p-2.5 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/85 border border-[var(--border-hairline)] flex flex-col gap-2 text-xs shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{t('macro.macroRemark', '当前宏备注 / 别名')}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[6px] border ${
                currentMacro.isHardwareSynced
                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 font-semibold'
                  : ((currentMacro.actions || []).length > 0 ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/25 font-semibold' : 'text-[var(--text-muted)] border-transparent')
              }`}>
                {currentMacro.isHardwareSynced ? t('macro.onboardSynced', '板载同步') : ((currentMacro.actions || []).length > 0 ? `${currentMacro.actions.length} ${t('macro.actionsUnit', '动作')}` : t('macro.unrecorded', '未录制'))}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-mono font-semibold text-xs px-2 py-1 rounded-[var(--radius-keycap)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] shrink-0">
                {currentMacro.id}
              </span>
              <input
                type="text"
                value={currentMacro.alias || ''}
                placeholder={t('macro.remarkPlaceholder', '可输入备注 (如: 急停滑步)')}
                onChange={(e) => {
                  const newAlias = e.target.value;
                  setMacros((prev) => prev.map((m) => m.id === currentMacro.id ? { ...m, alias: newAlias } : m));
                  macroService.updateMacro(currentMacro.id, { alias: newAlias });
                }}
                className="flex-1 min-w-0 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] px-2 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>
            
            <div className="text-[10px] text-[var(--text-muted)] flex items-center justify-between pt-0.5">
              <span>{t('macro.associateInKeys', '支持在按键配置中关联')}</span>
              <span className="font-mono tabular-nums">{t('macro.slotHex', { hex: `0xF50${currentMacro.index != null ? currentMacro.index.toString(16).toUpperCase() : '0'}` })}</span>
            </div>
          </div>
        </div>

        {/* ================= 第二列：选择快捷指令模式 ================= */}
        <div className="af-lg-subcard af-squircle w-56 lg:w-64 shrink-0 flex flex-col h-full rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] p-3 overflow-hidden">
          <div className="flex items-center justify-between mb-2 shrink-0 px-0.5">
            <span className="text-sm font-semibold font-title text-[var(--text-primary)]">{t('macro.macroSettings', '宏设置')}</span>
            <span className="text-[11px] text-[var(--text-muted)]">{t('macro.modesCount', '6种模式')}</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pt-1 pb-1.5 px-1 -mx-1 custom-scrollbar">
            {MACRO_MODES.map((mode) => {
              const isSelected = macroMode === mode.id;
              return (
                <div
                  key={mode.id}
                  onClick={() => setMacroMode(mode.id)}
                  className={`af-hover-card p-2.5 rounded-[var(--radius-in-card-10)] border transition-[background-color,border-color] duration-150 cursor-pointer flex items-start space-x-2.5 ${
                    isSelected
                      ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]/55 ring-1 ring-[var(--accent-color)]/25'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-card)]/90 hover:border-[var(--accent-color)]/45'
                  }`}
                >
                  {/* 单选圈指示器（增强未选中圆环可见性） */}
                  <div className="mt-0.5 shrink-0">
                    <div className={`w-4 h-4 rounded-full border-[1.5px] flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-color)] bg-[var(--accent-color)]'
                        : 'border-[var(--text-muted)]/45 bg-[var(--surface-card)]'
                    }`}>
                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-text)]" />}
                    </div>
                  </div>

                  {/* 模式内容 */}
                  <div className="flex-1 min-w-0 text-xs">
                    {mode.hasRepeatInput ? (
                      <div className="flex items-center flex-wrap gap-1 leading-relaxed text-[var(--text-primary)] font-medium">
                        <span>{t('macro.clickExecuteRepeat', '点击执行，重复')}</span>
                        {/* 数字步进器 */}
                        <div className="inline-flex items-center border border-[var(--border-hairline)] rounded-[var(--radius-input)] bg-[var(--surface-elevated)] px-1 py-0.5 mx-0.5" onClick={(e) => e.stopPropagation()}>
                          <input 
                            type="number" 
                            min="1" 
                            max="9999" 
                            value={repeatCount}
                            onChange={(e) => setRepeatCount(Math.max(1, Math.min(9999, parseInt(e.target.value, 10) || 1)))}
                            className="w-8 text-center text-xs font-mono font-semibold tabular-nums focus:outline-none bg-transparent text-[var(--text-primary)]"
                          />
                          <div className="flex flex-col ml-0.5">
                            <button 
                              type="button"
                              onClick={() => setRepeatCount(c => Math.min(9999, c + 1))}
                              className="text-[var(--text-secondary)] hover:text-[var(--accent-color)] cursor-pointer leading-none"
                              aria-label={t('macro.increaseRepeat', '增加重复次数')}
                            >
                              <ChevronUp className="w-2.5 h-2.5" strokeWidth={2} />
                            </button>
                            <button 
                              type="button"
                              onClick={() => setRepeatCount(c => Math.max(1, c - 1))}
                              className="text-[var(--text-secondary)] hover:text-[var(--accent-color)] cursor-pointer leading-none"
                              aria-label={t('macro.decreaseRepeat', '减少重复次数')}
                            >
                              <ChevronDown className="w-2.5 h-2.5" strokeWidth={2} />
                            </button>
                          </div>
                        </div>
                        <span>{t('macro.timesNoClickValid', '次，执行期间再次点击无效')}</span>
                      </div>
                    ) : (
                      <div className="text-[var(--text-primary)] font-medium leading-relaxed">
                        {t(`macro.modes.mode${mode.id + 1}`, mode.title)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ================= 第三列：快捷指令录制 ================= */}
        <div className="af-lg-subcard af-squircle flex-1 min-w-0 flex flex-col h-full rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] p-3 overflow-hidden">
          
          {/* 顶部操作工具栏 (对标官方与前行者规范：录制、清除、保存) */}
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)] shrink-0 gap-1.5 min-w-0">
            <span className="text-sm font-semibold font-title text-[var(--text-primary)] shrink-0">{t('macro.recordingTitle', '快捷指令录制')}</span>
            
            <div className="flex items-center gap-1.5 shrink-0">
              {/* 录制按钮 */}
              <button
                type="button"
                onClick={() => {
                  if (isRecording) {
                    setIsRecording(false);
                    addToast({ message: t('macro.stoppedRecordToast', '已停止录制'), type: 'info' });
                  } else {
                    setIsRecording(true);
                    addToast({ message: t('macro.startedRecordToast', '正在录制按键操作，敲击键盘即可自动记录轨迹'), type: 'warning' });
                  }
                }}
                className={`af-press px-2.5 py-1 rounded-[var(--radius-control)] text-xs font-semibold flex items-center space-x-1 cursor-pointer transition-[background-color,color,filter,scale] duration-150 shrink-0 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
                  isRecording
                    ? 'bg-[var(--error-color,#F04248)] hover:brightness-110 text-white'
                    : 'bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)]'
                }`}
              >
                {isRecording ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                <span className="whitespace-nowrap">{isRecording ? t('macro.stopRecord', '停止录制') : t('macro.startRecord', '开始录制')}</span>
              </button>

              {/* 清除数据 */}
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-1 rounded-[var(--radius-control)] text-xs font-medium bg-[var(--surface-card)] hover:bg-rose-500/10 hover:text-rose-500 text-[var(--text-secondary)] border border-[var(--border-hairline)] transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              >
                {t('macro.clear', '清除')}
              </button>

              {/* 保存按钮 (对齐官方规范“保存”) */}
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="af-press px-2.5 py-1 rounded-[var(--radius-control)] text-xs font-semibold bg-[var(--text-primary)] hover:opacity-90 text-[var(--surface-card)] transition-[opacity,scale] duration-150 cursor-pointer shadow-xs disabled:opacity-50 flex items-center space-x-1 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              >
                {isSaving && <RefreshCw className="w-3 h-3 animate-spin" />}
                <span>{isSaving ? t('macro.flashing', '正在烧录') : t('macro.save', '保存')}</span>
              </button>
            </div>
          </div>

          {/* 说明文字与默认延时快捷设置行 */}
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] py-1.5 shrink-0 gap-2 min-w-0">
            <div className="truncate min-w-0">
              {isRecording ? (
                <span className="text-rose-500 font-semibold flex items-center">
                  <span className="w-2 h-2 rounded-full bg-rose-500 mr-1.5 shrink-0" />
                  <span className="truncate">{t('macro.recordingTipActive', '正在实时监听键盘输入，请敲击按键')}</span>
                </span>
              ) : (
                <span className="truncate">{t('macro.recordTip', '点击开始录制，开始记录按键动作，最后记得进行保存')}</span>
              )}
            </div>

            {/* 默认延时设置 */}
            <div className="flex items-center space-x-1 text-xs text-[var(--text-secondary)] shrink-0">
              <input 
                type="checkbox" 
                id="use-default-delay"
                checked={useDefaultDelay} 
                onChange={(e) => setUseDefaultDelay(e.target.checked)} 
                className="w-3.5 h-3.5 accent-[var(--accent-color)] cursor-pointer"
              />
              <label htmlFor="use-default-delay" className="text-[11px] whitespace-nowrap cursor-pointer select-none">
                {t('macro.defaultDelay', '默认延时')}
              </label>
              {useDefaultDelay && (
                <div className="flex items-center border border-[var(--border-hairline)] rounded-[var(--radius-input)] bg-[var(--surface-card)] px-1 py-0.5 ml-0.5 shadow-2xs">
                  <input 
                    type="number" 
                    min="1" 
                    max="5000" 
                    value={defaultDelayMs}
                    onChange={(e) => setDefaultDelayMs(Math.max(1, parseInt(e.target.value, 10) || 10))}
                    className="w-8 text-center text-xs font-mono font-semibold tabular-nums focus:outline-none bg-transparent text-[var(--text-primary)]"
                  />
                  <span className="text-[10px] text-[var(--text-muted)] font-mono ml-0.5">ms</span>
                </div>
              )}
            </div>
          </div>

          {/* 动作流内容区 */}
          <div className="flex-1 overflow-y-auto p-2.5 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/85 border border-[var(--border-hairline)] my-1 custom-scrollbar">
            {actions.length === 0 ? (
              /* 空状态 */
              <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)] py-8 select-none">
                <Package className="w-14 h-14 opacity-35 stroke-[1.25] mb-2" />
                <span className="text-xs font-medium">{t('macro.noRecordedActions', '暂无录制动作')}</span>
              </div>
            ) : (
              /* 动作流序列 */
              <div className="space-y-1.5 select-none">
                {actions.map((act, idx) => (
                  <div
                    key={act.id || idx}
                    className="flex items-center justify-between p-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-xs transition-colors hover:border-[var(--accent-color)]/45"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)] w-5">
                        #{idx + 1}
                      </span>

                      {act.type === 'delay' ? (
                        <div className="flex items-center space-x-1.5 text-amber-600 dark:text-amber-400 font-mono font-medium">
                          <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{t('macro.delay', '延时')}</span>
                          <input 
                            type="number" 
                            min="1" 
                            max="9999" 
                            value={act.ms} 
                            onChange={(e) => handleUpdateDelay(idx, e.target.value)}
                            className="w-12 px-1 text-center font-semibold tabular-nums bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-input)] focus:outline-none focus:border-[var(--accent-color)] text-[var(--text-primary)]"
                          />
                          <span>ms</span>
                        </div>
                      ) : act.type === 'down' ? (
                        <div className="flex items-center space-x-1.5">
                          <span className="px-1.5 py-0.5 rounded-[6px] text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/20">
                            {t('macro.keyDown', '按下')}
                          </span>
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {act.key || act.code}
                          </span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">
                            ({act.code})
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-1.5">
                          <span className="px-1.5 py-0.5 rounded-[6px] text-[10px] font-semibold bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                            {t('macro.keyUp', '抬起')}
                          </span>
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {act.key || act.code}
                          </span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">
                            ({act.code})
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteAction(idx)}
                      className="p-1 rounded-[6px] hover:text-rose-500 text-[var(--text-muted)] transition-colors cursor-pointer"
                      title={t('macro.deleteAction', '删除动作')}
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 底部按钮：+ 添加键盘按键 */}
          <div className="pt-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAddKeyModal(true)}
              className="af-press w-full py-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/90 border border-dashed border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{String(t('macro.addKeyboardKey', '添加键盘按键')).replace(/^\+\s*/, '')}</span>
            </button>
          </div>

        </div>

      </div>

      {/* 手动插入按键弹窗 */}
      <Modal
        open={showAddKeyModal}
        onClose={() => setShowAddKeyModal(false)}
        title={t('macro.addKeyboardActionTitle', '添加键盘动作')}
        size="sm"
        className="max-w-sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddKeyModal(false)}
            >
              {t('macro.cancel', '取消')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleAddManualKey}
            >
              {t('macro.confirmAdd', '确认添加')}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-[var(--text-secondary)] mb-1.5 font-semibold">
              {t('macro.selectKeyLabel', '选择按键')}
            </label>
            <select
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
            >
              {['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space', 'ShiftLeft', 'ControlLeft', 'Tab', 'Enter'].map(k => (
                <option key={k} value={k}>{k.replace('Key', '')} ({k})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[var(--text-secondary)] mb-1.5 font-semibold">
              {t('macro.actionTypeLabel', '动作类型')}
            </label>
            <SegmentedPill
              size="sm"
              ariaLabel={t('macro.actionTypeLabel', '动作类型')}
              value={manualActionType}
              onChange={(val) => setManualActionType(val)}
              options={[
                { value: 'both', label: t('macro.actionBoth', '按下+抬起') },
                { value: 'down', label: t('macro.actionDown', '单按下') },
                { value: 'up', label: t('macro.actionUp', '单抬起') },
              ]}
            />
          </div>
        </div>
      </Modal>

    </div>
  );
}
