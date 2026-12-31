import React, { useState, useEffect, useMemo, useRef, useCallback, useContext } from 'react';
import { 
  RotateCcw, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle,
  ShieldCheck,
  Sparkles, 
  Activity,
  Check,
  Zap,
  Cpu,
  Layers,
  ArrowRight,
  Info,
  ChevronDown,
  ChevronUp,
  Lock
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { LAYOUT_64, getLayoutBounds } from '../constants/keyboardLayouts';
import { keyboardService } from '../services/keyboardService';
import KeyTravelIndicator from './KeyTravelIndicator';
import { useI18n } from '../i18n/LanguageContext';
import { Switch } from './ui/Switch';
import { Button } from './ui/Button';
import { useOriginModalMotion, WakeupNumber } from './motion';
import ThemeContext from '../theme/ThemeContext';
import { HairlineDivider } from './ui/LiquidGlass3Primitives';

/**
 * 霍尔下压物理行程解算函数
 * 严格按照官方逆向算法：将当前霍尔传感器 ADC / Route 精确映射到轴体物理行程 (mm)
 */
export function calculateKeyTravel(rawRoute, rawAdc, baseAdc, peakAdc, maxTravel = 3.50) {
  // 1. 单片机下发微米级已解算行程时的转换
  if (typeof rawRoute === 'number' && rawRoute > 0) {
    if (rawRoute <= 4500 && Math.abs(rawRoute - (rawAdc || 0)) > 50) {
      return Math.min(maxTravel, Number((rawRoute / 1000).toFixed(2)));
    }
    if (rawRoute <= 450 && Math.abs(rawRoute - (rawAdc || 0)) > 30) {
      return Math.min(maxTravel, Number((rawRoute / 100).toFixed(2)));
    }
  }

  // 2. 磁轴霍尔双向差分解算 (无论正向靠近变大还是反向靠近变小，严格以静止零位为基点)
  if (!baseAdc || !rawAdc) return 0.00;
  const delta = Math.abs(rawAdc - baseAdc);

  // 消除底噪死区 (16 AD)
  if (delta <= 16) {
    return 0.00;
  }

  const effectiveSpan = Math.max(220, (peakAdc ? Math.abs(peakAdc - baseAdc) : 520));
  const ratio = Math.max(0, Math.min(1.0, (delta - 16) / (effectiveSpan - 16)));
  return Number((ratio * maxTravel).toFixed(2));
}

export default function CalibrationModal({ 
  isOpen, 
  onClose, 
  currentAxis = { name: '天际线轴', maxTravel: 3.55 },
  perKeySwitches = {},
  axisList = [],
  layout = LAYOUT_64,
  hwKeyCoords = null,
  hwKeyLabels = {},
  findHwCoords = null,
  initialCalibratedKeys = null,
  onUpdateCalibratedKeys = () => {},
}) {
  const { language, t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';
  const lg3GroupProps = isLg3 ? { 'data-glass-group': 'true' } : {};
  const lg3GroupClass = isLg3 ? 'lg3-glass-group' : '';
  const insetCardRadiusStyle = isLg3
    ? { borderRadius: 'var(--lg3-r-card, 14px)' }
    : { borderRadius: 'var(--radius-card, 16px)' };
  const insetSubcardRadiusStyle = isLg3
    ? { borderRadius: 'var(--lg3-r-card, 14px)' }
    : { borderRadius: 'var(--radius-subcard, 12px)' };
  const modalCardRef = useRef(null);
  const { shouldRender, isClosing } = useOriginModalMotion(isOpen, modalCardRef);
  const handleExitRef = useRef(null);
  const toastCtx = useToast();
  const addToast = useCallback((msg, type = 'info') => {
    if (toastCtx && typeof toastCtx.addToast === 'function') {
      toastCtx.addToast(msg, type);
    } else {
      console.log(`[Toast] ${type}: ${msg}`);
    }
  }, [toastCtx]);
  const KEYBOARD_LAYOUT = layout || LAYOUT_64;

  // 稳定保存外部回调引用，杜绝父子依赖重入
  const onUpdateCalibratedKeysRef = useRef(onUpdateCalibratedKeys);
  useEffect(() => {
    onUpdateCalibratedKeysRef.current = onUpdateCalibratedKeys;
  }, [onUpdateCalibratedKeys]);

  // 校准会话与硬件同步单例守卫引用
  const isCalibrationActiveRef = useRef(false);
  const hasInitialSyncRef = useRef(false);

  // 键盘校准开关：默认处于关闭状态，用户主动开启后才进入校准模式、启动采样与获取硬件数据
  const [calibrationEnabled, setCalibrationEnabled] = useState(false);
  const [hwCalibrationReady, setHwCalibrationReady] = useState(false);
  const [isEmergencyExiting, setIsEmergencyExiting] = useState(false);
  // 首次进入未开启校准时的毛玻璃聚焦引导 + FLIP 飞移到顶栏槽位动效
  const [spotlightDismissed, setSpotlightDismissed] = useState(false);
  const [toggleFlyState, setToggleFlyState] = useState(null);
  const [headerToggleLandedPulse, setHeaderToggleLandedPulse] = useState(false);
  const headerToggleSlotRef = useRef(null);
  const centerToggleRef = useRef(null);
  const flyTimerRef = useRef(null);
  const pulseTimerRef = useRef(null);
  const calibrationEnabledRef = useRef(false);
  calibrationEnabledRef.current = calibrationEnabled;
  const pollTimerRef = useRef(null);
  // 持有轮询函数引用，便于「恢复出厂」结束后立即恢复采样（effect 不会因复位状态自动重跑）
  const pollResumeRef = useRef(null);
  // 恢复出厂硬件标定状态
  const [isRestoring, setIsRestoring] = useState(false);
  // 恢复出厂期间必须暂停 ADC 轮询：官方要求 GFSRestore 后 >200ms 内不得下发任何 HID 指令
  const isRestoringRef = useRef(false);
  // 恢复出厂标定二次确认与警示模态弹窗
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
  // 是否展开顶部校准注意事项与步骤卡片 (按用户需求默认展开说明，用户可随时点击顶部按钮折叠，支持 URL 参数测试)
  const [showInstructions, setShowInstructions] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.has('calInstruct')) return p.get('calInstruct') === 'true';
    } catch (e) {}
    return true;
  });

  const effectiveCurrentAxis = currentAxis || { name: '天际线轴', maxTravel: 3.55 };

  // 所有扁平按键列表（自适应所有真实设备：AE64, ES68, DV63, 75, 87, 98, 104等）
  const flatKeys = useMemo(() => {
    const list = [];
    KEYBOARD_LAYOUT.forEach((row, rIdx) => {
      let colSeq = 0;
      row.forEach((k, cIdx) => {
        if (!k.isSpacer && !k.gap && k.id) {
          list.push({ ...k, rIdx, cIdx, colSeq });
          colSeq++;
        }
      });
    });
    return list;
  }, [KEYBOARD_LAYOUT]);

  const TOTAL_KEYS = flatKeys.length;

  const calBounds = useMemo(() => getLayoutBounds(KEYBOARD_LAYOUT), [KEYBOARD_LAYOUT]);
  // 配列高度恒定：无论 5 行 (60/64/68%) 还是 6 行 (75/87/104%)，键盘总绘图高度均恒定在 ~265px
  const TARGET_KEYBOARD_HEIGHT = 265;
  const calKeyHeight = useMemo(() => {
    const rows = calBounds.heightUnits || 5;
    return Math.max(36, Math.round(TARGET_KEYBOARD_HEIGHT / rows));
  }, [calBounds.heightUnits]);

  // 按键宽度：保持当前参考图舒适饱满尺寸，宽度随配列规格自然伸展
  const calUnit = useMemo(() => {
    const widthUnits = calBounds.widthUnits || 15.5;
    const rows = calBounds.heightUnits || 5;
    if (rows <= 5) {
      // 5 行紧凑配列（60%/64%/68%）：1U 约为 63px，与当前视窗完全一致
      return 63;
    }
    // 6 行配列（75%/87%/104%）：兼顾高宽比
    if (widthUnits <= 17) {
      return 58;
    } else if (widthUnits <= 19) {
      return 56;
    } else {
      return 50;
    }
  }, [calBounds.widthUnits, calBounds.heightUnits]);
  const calGap = 3;

  // 历史已有校准记录的按键集合 (Key ID) - 对应蓝色填充按钮
  const [previouslyCalibratedKeys, setPreviouslyCalibratedKeys] = useState(() => {
    if (initialCalibratedKeys && initialCalibratedKeys instanceof Set) {
      return new Set(initialCalibratedKeys);
    }
    if (Array.isArray(initialCalibratedKeys)) {
      return new Set(initialCalibratedKeys);
    }
    return new Set();
  });

  // 当次校准已完成的按键集合 (Key ID) - 对应绿色填充按钮
  const [sessionCalibratedKeys, setSessionCalibratedKeys] = useState(new Set());

  // 当外部传入的已校准按键集合更新时同步到历史校准集合
  useEffect(() => {
    if (initialCalibratedKeys && initialCalibratedKeys instanceof Set) {
      setPreviouslyCalibratedKeys(new Set(initialCalibratedKeys));
    } else if (Array.isArray(initialCalibratedKeys)) {
      setPreviouslyCalibratedKeys(new Set(initialCalibratedKeys));
    }
  }, [initialCalibratedKeys]);

  // 当前处于物理按压状态的按键集合
  const [pressedKeyIds, setPressedKeyIds] = useState(new Set());
  // 最近处于焦点的按键
  const [activeKey, setActiveKey] = useState(null);
  // 当前实时行程 (0 ~ maxTravel)
  const [currentTravel, setCurrentTravel] = useState(0);

  // 实时行程波形历史队列 (60 帧，未按压时绝对归零在 0mm)
  const [travelHistory, setTravelHistory] = useState(() => Array(60).fill(0));

  // 获取特定按键的配置轴体与最大行程 (支持混轴多轴体精确解析与容错对齐)
  const getKeyAxisInfo = useCallback((keyId) => {
    const rawSwitchName = perKeySwitches?.[keyId] || effectiveCurrentAxis?.name || '天际线轴';
    const cleanRaw = String(rawSwitchName).replace(/轴$/, '').trim().toLowerCase();
    
    // 优先精确比对与去"轴"后缀容错匹配
    const axisObj = axisList?.find(a => {
      const aName = (a.name || '').trim();
      const aClean = aName.replace(/轴$/, '').trim().toLowerCase();
      const aShort = (a.shortName || '').trim().toLowerCase();
      return aName === rawSwitchName || aClean === cleanRaw || aShort === cleanRaw || aClean.includes(cleanRaw) || cleanRaw.includes(aClean);
    }) || (
      effectiveCurrentAxis?.name?.replace(/轴$/, '').trim().toLowerCase() === cleanRaw 
        ? effectiveCurrentAxis 
        : null
    ) || { name: rawSwitchName, maxTravel: Number(effectiveCurrentAxis?.maxTravel || 3.55) };

    const maxT = parseFloat(axisObj.maxTravel || axisObj.travel) || 3.55;
    return { name: axisObj.name || rawSwitchName, maxTravel: maxT, axisObj };
  }, [perKeySwitches, effectiveCurrentAxis, axisList]);

  // 全键盘各键实时霍尔读数 (初始以静止基线填充)
  const [hallReadings, setHallReadings] = useState(() => {
    const map = {};
    flatKeys.forEach((k) => {
      const charCode = (k.label && typeof k.label === 'string') ? k.label.charCodeAt(0) : (typeof k.id === 'number' ? k.id : 65);
      map[k.id] = 2650 + ((k.rIdx * 37 + k.cIdx * 23 + (charCode || 65) * 11) % 130);
    });
    return map;
  });

  // 每个按键的静止基线 (Zero Base) 与按压最大峰值引用
  const baseAdcRef = useRef({});
  const peakAdcRef = useRef({});

  // 当前激活按键的动态最大行程 (混轴自适应)
  const activeAxisInfo = activeKey ? getKeyAxisInfo(activeKey.id) : (effectiveCurrentAxis || { name: '天际线轴', maxTravel: 3.55 });
  const maxTravel = activeAxisInfo.maxTravel || 3.55;
  const isConnected = keyboardService?.connected;

  // 硬件真实矩阵与各行按键映射
  const [hwMatrixMap, setHwMatrixMap] = useState(null);

  // 解析任意按键的硬件电气行列坐标 (优先权威校验映射与探针映射)
  const resolveHwCoord = useCallback((k) => {
    if (!k || !k.id) return { row: 0, col: 0 };
    // 1. 优先真实设备硬件矩阵上报映射 (hwMatrixMap)
    if (hwMatrixMap && hwMatrixMap[k.id]) {
      return {
        row: Math.round(Number(hwMatrixMap[k.id].row)),
        col: Math.round(Number(hwMatrixMap[k.id].col)),
      };
    }
    // 2. 优先 PCB 适配探针上报坐标 (hwKeyCoords)
    if (hwKeyCoords && hwKeyCoords[k.id]) {
      return {
        row: Math.round(Number(hwKeyCoords[k.id].row)),
        col: Math.round(Number(hwKeyCoords[k.id].col)),
      };
    }
    // 3. 优先外层传入的坐标查找器
    if (findHwCoords) {
      const c = findHwCoords(k.id);
      if (c && typeof c.row === 'number' && typeof c.col === 'number') {
        return { row: Math.round(Number(c.row)), col: Math.round(Number(c.col)) };
      }
    }

    // 4. 标准物理布局归一化
    let r = typeof k.row === 'number' ? k.row : (k.rIdx ?? 0);
    let c = typeof k.col === 'number' ? k.col : (k.colSeq ?? k.cIdx ?? 0);

    // 对于 5 行紧凑配列 (60%/64%/68%)，如果原始 row 从 1 开始 (1~5)，归一化到 0-indexed (0~4)
    const isFiveRow = (calBounds.heightUnits || 5) <= 5;
    if (isFiveRow && r >= 1) {
      r = r - 1;
    }

    return {
      row: Math.round(Number(r)),
      col: Math.round(Number(c)),
    };
  }, [hwMatrixMap, hwKeyCoords, findHwCoords, calBounds.heightUnits]);

  // 权威硬件校准数据同步器：按照官方 SDK 规范从单片机读取各行校准状态 (getCalibrationStatus / getRm6X21Calibration)
  const syncHardwareCalibrationStatus = useCallback(async () => {
    // 离线仿真演示数据备选
    if (!keyboardService.connected) {
      setPreviouslyCalibratedKeys((prev) => {
        if (prev.size > 0) return prev;
        const demoCalibrated = new Set([
          'Caps', 'CapsLock', 'A', 'KeyA', 'S', 'KeyS', 'D', 'KeyD',
          'ShiftLeft', 'Z', 'KeyZ', 'X', 'KeyX', 'C', 'KeyC', 'V', 'KeyV',
          'ControlLeft', 'MetaLeft', 'AltLeft', 'Space',
          'AltRight', 'Fn', 'ArrowLeft'
        ]);
        const matched = new Set();
        flatKeys.forEach(k => {
          if (demoCalibrated.has(k.id) || demoCalibrated.has(k.label)) {
            matched.add(k.id);
          }
        });
        return matched.size > 0 ? matched : prev;
      });
      return;
    }

    try {
      const hwCalibrated = new Set();
      const initialHallReadings = {};

      // 1. 若 SDK 提供了 6x21 全局校准矩阵接口
      if (typeof keyboardService.sdk?.getRm6X21Calibration === 'function') {
        try {
          const rmRes = await keyboardService.sdk.getRm6X21Calibration();
          const matrix = rmRes?.calibrations || rmRes?.data;
          if (Array.isArray(matrix)) {
            flatKeys.forEach((k) => {
              const hw = resolveHwCoord(k);
              if (hw && matrix[hw.row] && matrix[hw.row][hw.col] > 0) {
                hwCalibrated.add(k.id);
              }
            });
          }
        } catch (e) {}
      }

      // 2. 串行可靠轮询各物理电气行 (官方推荐规范: getCalibrationStatus({ row }))
      const rowSet = new Set();
      flatKeys.forEach((k) => {
        const hw = resolveHwCoord(k);
        if (hw && typeof hw.row === 'number') rowSet.add(hw.row);
      });
      const rowsToCheck = rowSet.size > 0 ? Array.from(rowSet).sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5];

      for (const row of rowsToCheck) {
        try {
          const res = await keyboardService.getCalibrationStatus(row);
          if (res && Array.isArray(res.data)) {
            flatKeys.forEach((k) => {
              const hw = resolveHwCoord(k);
              if (hw && hw.row === row) {
                const val = res.data[hw.col];
                // 官方文档：0 表示未校准或空位，> 0 (如 1 或 2) 表示已校准
                if (typeof val === 'number' && val > 0) {
                  hwCalibrated.add(k.id);
                }
              }
            });
          }
        } catch (rErr) {}
        await new Promise((r) => setTimeout(r, 4));
      }

      console.log(`[SparkLink HID] 硬件校准状态读取完成，已校准按键数: ${hwCalibrated.size} / ${flatKeys.length}`);
      if (hwCalibrated.size > 0) {
        setPreviouslyCalibratedKeys(hwCalibrated);
        if (onUpdateCalibratedKeysRef.current) {
          onUpdateCalibratedKeysRef.current(hwCalibrated);
        }
      }
    } catch (err) {
      console.warn('从硬件同步校准状态失败:', err);
    }
  }, [flatKeys, resolveHwCoord]);

  // 1. 进入/退出硬件校准模式：严格保证 startCalibration 完成后才允许启动 ADC 轮询，且任意路径离开必发 calibrationEnd
  useEffect(() => {
    let cancelled = false;

    if (!isOpen) {
      setHwCalibrationReady(false);
      setSpotlightDismissed(false);
      setToggleFlyState(null);
      setHeaderToggleLandedPulse(false);
      if (flyTimerRef.current) {
        clearTimeout(flyTimerRef.current);
        flyTimerRef.current = null;
      }
      if (pulseTimerRef.current) {
        clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = null;
      }
      if (isCalibrationActiveRef.current || keyboardService._calibrationActive) {
        isCalibrationActiveRef.current = false;
        hasInitialSyncRef.current = false;
        if (keyboardService.connected) {
          keyboardService.finishCalibration({ force: true }).catch(() => {});
        }
      }
      setCalibrationEnabled(false);
      calibrationEnabledRef.current = false;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      setPressedKeyIds(new Set());
      setCurrentTravel(0);
      setTravelHistory(Array(60).fill(0));
      return () => {
        cancelled = true;
      };
    }

    if (calibrationEnabled && keyboardService.connected && !isCalibrationActiveRef.current) {
      isCalibrationActiveRef.current = true;
      setHwCalibrationReady(false);
      keyboardService
        .startCalibration()
        .then((res) => {
          if (cancelled) {
            if (keyboardService.connected && (res !== false || keyboardService._calibrationActive)) {
              keyboardService.finishCalibration({ force: true }).catch(() => {});
            }
            return;
          }
          if (res !== false) {
            setHwCalibrationReady(true);
            console.log('[Calibration] 硬件校准模式已成功开启:', res);
            addToast(t('calibration.startHwSuccess', '已进入硬件校准模式，请将按键逐一按到底完成标定'), 'info');
            keyboardService.getKeyMatrix().then((matrix) => {
              if (!cancelled && matrix && matrix.length === flatKeys.length) {
                const map = {};
                flatKeys.forEach((k, i) => {
                  map[k.id] = matrix[i];
                });
                setHwMatrixMap(map);
              }
            }).catch(() => {});
          } else {
            isCalibrationActiveRef.current = false;
            setHwCalibrationReady(false);
            setCalibrationEnabled(false);
            calibrationEnabledRef.current = false;
            addToast(
              t('calibration.startHwFail', '进入硬件校准模式超时或失败，可点击「紧急退出校准」恢复正常按键输入'),
              'warning'
            );
          }
        })
        .catch(() => {
          if (!cancelled) {
            isCalibrationActiveRef.current = false;
            setHwCalibrationReady(false);
            setCalibrationEnabled(false);
            calibrationEnabledRef.current = false;
          }
        });
    } else if (!calibrationEnabled && (isCalibrationActiveRef.current || keyboardService._calibrationActive)) {
      isCalibrationActiveRef.current = false;
      setHwCalibrationReady(false);
      if (keyboardService.connected) {
        keyboardService.finishCalibration({ force: true }).catch(() => {});
      }
    }

    // 仅在弹窗打开时只读执行一次初始校准状态对齐，开启校准时绝不重复轰炸单片机
    if (!hasInitialSyncRef.current) {
      hasInitialSyncRef.current = true;
      syncHardwareCalibrationStatus();
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, calibrationEnabled, flatKeys, syncHardwareCalibrationStatus, addToast, t]);

  // 全局卸载与窗口关闭安全保护（确保无论何时退出都必解除硬件校准，绝不卡死正常按键触发）
  useEffect(() => {
    const handleUnload = () => {
      if (
        keyboardService.connected &&
        (isCalibrationActiveRef.current || calibrationEnabledRef.current || keyboardService._calibrationActive)
      ) {
        isCalibrationActiveRef.current = false;
        calibrationEnabledRef.current = false;
        keyboardService.finishCalibration({ force: true }).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
      if (
        keyboardService.connected &&
        (isCalibrationActiveRef.current || calibrationEnabledRef.current || keyboardService._calibrationActive)
      ) {
        isCalibrationActiveRef.current = false;
        calibrationEnabledRef.current = false;
        keyboardService.finishCalibration({ force: true }).catch(() => {});
      }
    };
  }, []);

  // 2. 真实硬件 HID 实时采样轮询器（仅在 startCalibration 成功就绪后才开始采集 ADC，杜绝抢占校准指令通道）
  useEffect(() => {
    if (!isOpen || !calibrationEnabled || !hwCalibrationReady || !keyboardService.connected) {
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      setPressedKeyIds(new Set());
      setCurrentTravel(0);
      setTravelHistory(Array(60).fill(0));
      return;
    }

    let isPolling = false;
    let scanCounter = 0;

    const rowSet = new Set();
    flatKeys.forEach((k) => {
      const hw = resolveHwCoord(k);
      if (hw && typeof hw.row === 'number') rowSet.add(hw.row);
    });
    const activeRows = rowSet.size > 0 ? Array.from(rowSet).sort((a, b) => a - b) : [0, 1, 2, 3, 4];

    const pollHardware = async () => {
      // 关键拦截：开关关闭、硬件校准模式未激活或正在执行出厂复位时立即退出
      if (!calibrationEnabledRef.current || !isCalibrationActiveRef.current || isPolling) return;
      if (isRestoringRef.current) return;
      isPolling = true;
      scanCounter++;

      try {
        const rowDataMap = {};
        // 1. 每轮仅串行采集各物理行的实时 ADC (100% 对齐 1.1.4 稳定校准内核，绝不发 getRoute 重复冲击单片机)
        for (const row of activeRows) {
          if (!calibrationEnabledRef.current) return;
          try {
            const adcRes = await keyboardService.getADCSample(row);
            rowDataMap[row] = {
              adcList: Array.isArray(adcRes?.data) ? adcRes.data : [],
            };
          } catch (e) {
            rowDataMap[row] = { adcList: [] };
          }
        }

        if (!calibrationEnabledRef.current) return;

        // 2. 根据硬件真实读数解算各键按压状态与行程深度
        const framePressedKeyIds = new Set();
        let anyPressed = false;
        let maxPressedDepth = 0;
        let mostPressedKey = null;
        const newReadings = {};

        flatKeys.forEach((keyObj) => {
          const hw = resolveHwCoord(keyObj);
          const rowData = rowDataMap[hw.row];
          if (!rowData) return;

          const rawAdc = rowData.adcList[hw.col] ?? 0;
          const { maxTravel: keyMaxTravel } = getKeyAxisInfo(keyObj.id);

          if (rawAdc > 800 && rawAdc < 4000) {
            newReadings[keyObj.id] = rawAdc;
            if (!baseAdcRef.current[keyObj.id]) {
              baseAdcRef.current[keyObj.id] = rawAdc;
            } else {
              const diffFromBase = Math.abs(rawAdc - baseAdcRef.current[keyObj.id]);
              if (diffFromBase <= 12) {
                baseAdcRef.current[keyObj.id] = Math.round(baseAdcRef.current[keyObj.id] * 0.85 + rawAdc * 0.15);
              }
            }

            const currentDelta = Math.abs(rawAdc - baseAdcRef.current[keyObj.id]);
            if (!peakAdcRef.current[keyObj.id] || currentDelta > peakAdcRef.current[keyObj.id]) {
              peakAdcRef.current[keyObj.id] = currentDelta;
            }
          }

          const baseVal = baseAdcRef.current[keyObj.id];
          const spanVal = peakAdcRef.current[keyObj.id] || 480;
          const actualDepth = calculateKeyTravel(
            0,
            rawAdc,
            baseVal,
            baseVal ? baseVal + spanVal : null,
            keyMaxTravel
          );
          const clampedDepth = Math.max(0, Math.min(keyMaxTravel, actualDepth));

          if (clampedDepth > 0.08) {
            anyPressed = true;
            framePressedKeyIds.add(keyObj.id);
            if (clampedDepth > maxPressedDepth) {
              maxPressedDepth = clampedDepth;
              mostPressedKey = keyObj;
            }

            const deltaAdc = baseVal ? Math.abs(rawAdc - baseVal) : 0;
            // 物理按压达到 60% 行程或霍尔偏差 >= 240 时，在当前会话中标记为已完成校准（必须在校准开关开启状态）
            if (calibrationEnabledRef.current && (clampedDepth >= Math.min(2.10, keyMaxTravel * 0.60) || deltaAdc >= 240)) {
              setSessionCalibratedKeys((prev) => (prev.has(keyObj.id) ? prev : new Set(prev).add(keyObj.id)));
            }
          }
        });

        if (!calibrationEnabledRef.current) return;

        setPressedKeyIds(framePressedKeyIds);

        if (Object.keys(newReadings).length > 0) {
          setHallReadings((prev) => ({ ...prev, ...newReadings }));
        }

        if (anyPressed && mostPressedKey) {
          setActiveKey(mostPressedKey);
          setCurrentTravel(maxPressedDepth);
        } else if (!anyPressed) {
          setCurrentTravel(0.00);
        }
      } catch (err) {
      } finally {
        isPolling = false;
        // 关键防护：串行自调度，执行完毕后休眠 40ms 再触发下一次采样；复位期间不排下一次
        if (isOpen && !isRestoringRef.current && calibrationEnabledRef.current && isCalibrationActiveRef.current) {
          pollTimerRef.current = setTimeout(pollHardware, 40);
        }
      }
    };

    pollTimerRef.current = setTimeout(pollHardware, 50);
    pollResumeRef.current = pollHardware;

    return () => {
      pollResumeRef.current = null;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [isOpen, calibrationEnabled, hwCalibrationReady, flatKeys, getKeyAxisInfo, resolveHwCoord]);

  // 辅助解析按键事件对应的目标按键（全配列、标点符号及中文输入法状态全兼容）
  const findTargetKeyByEvent = useCallback((e) => {
    const code = e.code;
    let target = flatKeys.find(k => 
      k.id === code || 
      k.id === `Key${code.replace(/^Key/, '')}`
    );
    if (target) return target;

    const codeToKey = {
      BracketLeft: '[',
      BracketRight: ']',
      Backslash: '\\',
      Minus: '-',
      Equal: '=',
      Semicolon: ';',
      Quote: "'",
      Comma: ',',
      Period: '.',
      Slash: '/',
      Backquote: '`',
      Space: 'Space',
      Enter: 'Enter',
      Tab: 'Tab',
      Backspace: 'Backspace',
      CapsLock: 'Caps',
      Escape: 'Esc',
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
      Delete: 'Del',
      Insert: 'Ins',
      Home: 'Home',
      End: 'End',
      PageUp: 'PgUp',
      PageDown: 'PgDn',
      ShiftLeft: 'Shift',
      ShiftRight: 'Shift',
      ControlLeft: 'Ctrl',
      ControlRight: 'Ctrl',
      AltLeft: 'Alt',
      AltRight: 'Alt',
      MetaLeft: 'Win',
      MetaRight: 'Win',
    };
    const mapped = codeToKey[code];
    if (mapped) {
      target = flatKeys.find(k => 
        k.label === mapped || 
        k.id === code || 
        k.id === mapped ||
        k.label?.toUpperCase() === mapped.toUpperCase()
      );
      if (target) return target;
    }

    return flatKeys.find(k => k.label?.toUpperCase() === e.key?.toUpperCase());
  }, [flatKeys]);

  // 3. 真实按键事件高灵敏度响应（仅在校准开关开启时响应与标定，关闭时绝不拦截且绝不变绿）
  useEffect(() => {
    if (!isOpen || !calibrationEnabled) return;

    const handleKeyDown = (e) => {
      // 关键拦截：关闭开关时彻底不响应校准
      if (!calibrationEnabledRef.current) return;

      // 避免 F5 刷新、F12 打开控制台等快捷键被阻断
      if (['F5', 'F12'].includes(e.code)) return;
      if (!['F11'].includes(e.code)) {
        e.preventDefault?.();
      }

      const target = findTargetKeyByEvent(e);
      if (target) {
        setActiveKey(target);
        // 仅在离线仿真模式且开启开关下模拟深度与读数；在线时严格以硬件真实 ADC/Route 采样为准
        if (!keyboardService.connected && calibrationEnabledRef.current) {
          setPressedKeyIds(prev => (prev.has(target.id) ? prev : new Set(prev).add(target.id)));
          const { maxTravel: keyMaxTravel } = getKeyAxisInfo(target.id);
          const simDepth = Number((keyMaxTravel * 0.90).toFixed(2));
          setCurrentTravel(simDepth);
          setSessionCalibratedKeys(prev => (prev.has(target.id) ? prev : new Set(prev).add(target.id)));
          setHallReadings(prev => ({
            ...prev,
            [target.id]: (baseAdcRef.current[target.id] || 2700) - 520
          }));
        }
      }
    };

    const handleKeyUp = (e) => {
      const target = findTargetKeyByEvent(e);
      if (target && !keyboardService.connected && calibrationEnabledRef.current) {
        setPressedKeyIds(prev => {
          if (!prev.has(target.id)) return prev;
          const next = new Set(prev);
          next.delete(target.id);
          return next;
        });
        setCurrentTravel(0.00);
        setHallReadings(prev => ({
          ...prev,
          [target.id]: baseAdcRef.current[target.id] || 2700
        }));
      }
    };

    const handleWindowBlur = () => {
      setPressedKeyIds(new Set());
      setCurrentTravel(0.00);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [isOpen, calibrationEnabled, findTargetKeyByEvent, getKeyAxisInfo]);

  const currentTravelRef = useRef(0);
  currentTravelRef.current = currentTravel;

  // 4. 行程深度波形队列推进 (仅在校准开启时推进有效深度，关闭时波形归零静止)
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      const val = calibrationEnabledRef.current ? currentTravelRef.current : 0;
      setTravelHistory(prev => [...prev.slice(1), val]);
    }, 50);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Escape 统一通过 handleExit 退出校准（若正在校准按 Esc 键则留给键盘校准，若二次确认弹窗打开则优先关闭确认框）
  useEffect(() => {
    if (!isOpen) return undefined;
    const onEscapeKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (showRestoreConfirm) {
        if (!isRestoring) setShowRestoreConfirm(false);
        return;
      }
      if (calibrationEnabledRef.current) return;
      handleExitRef.current?.();
    };
    document.addEventListener('keydown', onEscapeKeyDown);
    return () => document.removeEventListener('keydown', onEscapeKeyDown);
  }, [isOpen, showRestoreConfirm, isRestoring]);

  const handleEnableCalibrationFromSpotlight = useCallback(() => {
    if (calibrationEnabledRef.current) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fromEl = centerToggleRef.current;
    const toEl = headerToggleSlotRef.current;

    setSpotlightDismissed(true);
    setCalibrationEnabled(true);
    calibrationEnabledRef.current = true;

    if (prefersReducedMotion || !fromEl || !toEl) {
      return;
    }

    const fromRect = fromEl.getBoundingClientRect();
    const toRect = toEl.getBoundingClientRect();
    if (!fromRect.width || !toRect.width) {
      return;
    }

    const fromCx = fromRect.left + fromRect.width / 2;
    const fromCy = fromRect.top + fromRect.height / 2;
    const toCx = toRect.left + toRect.width / 2;
    const toCy = toRect.top + toRect.height / 2;
    const dx = toCx - fromCx;
    const dy = toCy - fromCy;
    const sx = Math.max(0.55, Math.min(1.2, toRect.width / fromRect.width));
    const sy = Math.max(0.55, Math.min(1.2, toRect.height / fromRect.height));

    if (flyTimerRef.current) clearTimeout(flyTimerRef.current);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);

    setToggleFlyState({
      left: fromRect.left,
      top: fromRect.top,
      width: fromRect.width,
      height: fromRect.height,
      dx,
      dy,
      sx,
      sy,
      phase: 'start',
    });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setToggleFlyState((prev) => (prev ? { ...prev, phase: 'flying' } : null));
      });
    });

    flyTimerRef.current = setTimeout(() => {
      flyTimerRef.current = null;
      setToggleFlyState(null);
      setHeaderToggleLandedPulse(true);
      pulseTimerRef.current = setTimeout(() => {
        pulseTimerRef.current = null;
        setHeaderToggleLandedPulse(false);
      }, 650);
    }, 520);
  }, []);

  if (!shouldRender) return null;

  const handleKeyClickInspect = (k) => {
    setActiveKey(k);
  };

  const handleRestart = async () => {
    const emptySet = new Set();
    setSessionCalibratedKeys(emptySet);
    setPreviouslyCalibratedKeys(emptySet);
    if (onUpdateCalibratedKeysRef.current) {
      onUpdateCalibratedKeysRef.current(emptySet);
    }
    setPressedKeyIds(new Set());
    setCurrentTravel(0);
    setActiveKey(null);
    baseAdcRef.current = {};
    peakAdcRef.current = {};
    if (keyboardService.connected && calibrationEnabled) {
      try {
        await keyboardService.startCalibration();
        addToast(t('calibration.restarted', '已重置会话，重新进入硬件校准模式'), 'info');
      } catch (e) {}
    }
  };

  const handleCalibrateAll = () => {
    const allSet = new Set(flatKeys.map((k) => k.id));
    setSessionCalibratedKeys(allSet);
  };

  const handleExit = async () => {
    isCalibrationActiveRef.current = false;
    calibrationEnabledRef.current = false;
    setCalibrationEnabled(false);
    setHwCalibrationReady(false);
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setPressedKeyIds(new Set());
    setCurrentTravel(0);
    setTravelHistory(Array(60).fill(0));
    if (keyboardService.connected) {
      // 退出校准：严格按照官方开发文档与 SDK 规范调用 calibrationEnd 结束校准流程，保存已校准数据并释放锁定
      await keyboardService.finishCalibration({ force: true }).catch(() => {});
    }
    const combinedCalibrated = new Set([...previouslyCalibratedKeys, ...sessionCalibratedKeys]);
    if (onUpdateCalibratedKeysRef.current) {
      onUpdateCalibratedKeysRef.current(combinedCalibrated);
    }
    onClose();
  };
  handleExitRef.current = handleExit;

  // 紧急退出校准 / 恢复按键输入：立刻停止轮询并强制下发 v1/v2 退出校准指令，解除键入锁定
  const handleEmergencyExitCalibration = async () => {
    if (isEmergencyExiting) return;
    setIsEmergencyExiting(true);
    isCalibrationActiveRef.current = false;
    calibrationEnabledRef.current = false;
    setCalibrationEnabled(false);
    setHwCalibrationReady(false);
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setPressedKeyIds(new Set());
    setCurrentTravel(0);
    setTravelHistory(Array(60).fill(0));
    try {
      if (keyboardService.connected) {
        await keyboardService.forceExitCalibration().catch(() => {});
      }
      addToast(
        t('calibration.emergencyExitDone', '已强制退出硬件校准模式并恢复正常按键输入'),
        'success'
      );
    } finally {
      setIsEmergencyExiting(false);
    }
  };

  // 唤起恢复出厂电气标定二次确认与安全警示弹窗
  const handleRestoreFactoryCalibration = () => {
    if (!keyboardService.connected) return;
    setShowRestoreConfirm(true);
  };

  // 确认执行恢复出厂硬件标定 (调用官方 SDK GFSRestore('Calibration') 接口，抹除异常校准扇区)
  const executeRestoreFactoryCalibration = async () => {
    if (!keyboardService.connected) return;
    setIsRestoring(true);
    // 复位窗口内必须完全静默：先停掉 ADC 轮询，再下发 GFSRestore
    isRestoringRef.current = true;
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    try {
      const ok = await keyboardService.restoreFactory('Calibration');
      if (ok) {
        setSessionCalibratedKeys(new Set());
        setPreviouslyCalibratedKeys(new Set());
        baseAdcRef.current = {};
        peakAdcRef.current = {};
        await syncHardwareCalibrationStatus();
        setShowRestoreConfirm(false);
        addToast(t('calibration.restoreSuccess', '已成功恢复出厂默认标定！'), 'success');
      } else {
        setShowRestoreConfirm(false);
        addToast(t('calibration.restoreFail', '恢复出厂标定失败，请确认键盘已通过有线连接。'), 'error');
      }
    } catch (e) {
      console.error('恢复出厂标定失败:', e);
      setShowRestoreConfirm(false);
      addToast(t('calibration.restoreError', '恢复出厂标定发生异常，请重试。'), 'error');
    } finally {
      isRestoringRef.current = false;
      setIsRestoring(false);
      // 复位与状态回读结束后，恢复轮询调度
      if (isOpen && calibrationEnabledRef.current && isCalibrationActiveRef.current && pollResumeRef.current) {
        pollTimerRef.current = setTimeout(pollResumeRef.current, 120);
      }
    }
  };

  const showCalibrationSpotlight = !calibrationEnabled && !spotlightDismissed && !toggleFlyState;
  const hideHeaderToggleDuringSpotlight = showCalibrationSpotlight || Boolean(toggleFlyState);

  const activeHallValue = activeKey ? hallReadings[activeKey.id] || (baseAdcRef.current[activeKey.id] || 2700) : null;
  const isCurrentKeySessionCalibrated = activeKey ? sessionCalibratedKeys.has(activeKey.id) : false;
  const isCurrentKeyPreviouslyCalibrated = activeKey ? (previouslyCalibratedKeys.has(activeKey.id) && !isCurrentKeySessionCalibrated) : false;
  const isCurrentKeyCalibrated = isCurrentKeySessionCalibrated || isCurrentKeyPreviouslyCalibrated;
  const totalCalibratedCount = new Set([...previouslyCalibratedKeys, ...sessionCalibratedKeys]).size;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="calibration-modal-title"
      className={`af-modal-backdrop fixed inset-0 z-[500] flex items-center justify-center p-2 sm:p-3 select-none transition-colors ${isClosing ? 'pointer-events-none' : ''}`}
      style={{
        backgroundColor: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.55))',
        backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
        WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
      }}
    >
      <div
        ref={modalCardRef}
        data-glass="panel"
        className={`af-modal-card af-lg-panel af-squircle af-squircle-shadow-host w-[calc(100vw-32px)] max-w-[1360px] h-[calc(100vh-28px)] max-h-[860px] border border-[var(--border-hairline)] bg-[var(--surface-glass-modal,var(--surface-glass-card))] text-[var(--text-primary)] shadow-2xl flex flex-col overflow-hidden ${isLg3 ? 'lg3-aurora-shell' : ''}`}
        style={{
          borderRadius: isLg3 ? 'var(--lg3-r-modal, 22px)' : 'var(--comp-modal-radius, var(--radius-panel, 24px))',
          '--squircle-radius': isLg3 ? 'var(--lg3-r-modal, 22px)' : 'var(--comp-modal-radius, var(--radius-panel, 24px))',
          backdropFilter: isLg3 ? undefined : 'var(--glass-backdrop, none)',
          WebkitBackdropFilter: isLg3 ? undefined : 'var(--glass-backdrop, none)',
        }}
      >
        {/* 顶部标题栏 (LG3: 透明呼吸感标题栏 + 0.5px HairlineDivider) */}
        <div
          className={
            isLg3
              ? 'h-12 px-5 flex items-center justify-between shrink-0'
              : 'h-11 px-4 border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between shrink-0'
          }
        >
          <div className="flex items-center space-x-3 min-w-0">
            <h2 id="calibration-modal-title" className="text-sm font-semibold font-title modal-title flex items-center truncate text-[var(--text-primary)]">
              <Sparkles className="w-4 h-4 mr-1.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
              {t('calibration.title')}
            </h2>

            <div className="flex items-center space-x-2 text-xs font-mono shrink-0 tabular-nums">
              <span className="text-[var(--text-secondary)]">
                {t('calibration.progress')}: <strong className="text-emerald-500 font-semibold">{sessionCalibratedKeys.size}</strong> / {TOTAL_KEYS} {t('calibration.keysUnit')}
              </span>
              {previouslyCalibratedKeys.size > 0 && (
                <span className="text-[11px] text-[var(--text-muted)] hidden sm:inline">
                  ({t('calibration.totalCalibratedCount', '累计已校准')}: <strong className="text-[var(--accent-color)] font-semibold">{totalCalibratedCount}</strong>)
                </span>
              )}
            </div>
          </div>

          <div {...lg3GroupProps} className={`flex items-center shrink-0 ${isLg3 ? lg3GroupClass : 'space-x-2'}`}>
            <button
              id="btn-calibration-instructions"
              type="button"
              onClick={() => setShowInstructions(!showInstructions)}
              className="text-xs font-medium px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
              title={showInstructions ? t('calibration.collapseInstructionsTitle') : t('calibration.expandInstructionsTitle')}
            >
              <Info className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
              <span>{showInstructions ? t('calibration.collapseInstructions') : t('calibration.expandInstructions')}</span>
              {showInstructions ? <ChevronUp className="w-3 h-3" strokeWidth={1.75} /> : <ChevronDown className="w-3 h-3" strokeWidth={1.75} />}
            </button>

            <div
              ref={headerToggleSlotRef}
              className={`flex items-center space-x-2 px-3 py-1 border bg-[var(--surface-card)] shadow-2xs transition-[opacity,border-color,box-shadow] duration-300 ${
                hideHeaderToggleDuringSpotlight
                  ? 'opacity-0 pointer-events-none border-[var(--border-hairline)]'
                  : headerToggleLandedPulse
                    ? 'opacity-100 border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/35'
                    : 'opacity-100 border-[var(--border-hairline)]'
              }`}
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                {t('calibration.hwCalibration')}
              </span>
              <Switch
                size="sm"
                checked={calibrationEnabled}
                onChange={(nextVal) => {
                  setSpotlightDismissed(true);
                  setCalibrationEnabled(nextVal);
                  calibrationEnabledRef.current = nextVal;
                  if (!nextVal) {
                    if (pollTimerRef.current) {
                      clearTimeout(pollTimerRef.current);
                      pollTimerRef.current = null;
                    }
                    setPressedKeyIds(new Set());
                    setCurrentTravel(0);
                    setTravelHistory(Array(60).fill(0));
                    addToast(t('calibration.hwDisabled', '硬件校准已关闭'), 'info');
                  }
                }}
              />
            </div>

            {isConnected && (
              <button
                type="button"
                onClick={handleRestoreFactoryCalibration}
                disabled={isRestoring}
                className="px-2.5 py-1.5 border border-amber-500/40 hover:border-amber-500 text-xs font-semibold text-amber-500 hover:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 transition-colors cursor-pointer flex items-center shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
                style={{ borderRadius: 'var(--radius-control, 10px)' }}
                title="清除板载异常校准数据，恢复出厂默认电气标定（严格调用官方 SDK 恢复接口）"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1 text-amber-500" strokeWidth={1.75} />
                <span>{isRestoring ? '重置中...' : '重置出厂标定'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleRestart}
              className="px-3 py-1.5 border border-[var(--border-hairline)] hover:border-[var(--accent-color)] text-xs font-semibold text-[var(--accent-color)] bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer flex items-center shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
              {t('calibration.restartCalib')}
            </button>

            <button
              type="button"
              onClick={handleExit}
              className="px-3 py-1.5 border border-[var(--border-hairline)] hover:border-rose-400 text-xs font-semibold text-[var(--text-secondary)] hover:text-rose-500 bg-[var(--surface-card)] hover:bg-rose-500/10 transition-colors cursor-pointer flex items-center shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <X className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
              {t('calibration.exitCalib')}
            </button>
          </div>
        </div>
        {isLg3 && <HairlineDivider inset={false} />}

        {/* 离线仿真运行提示横条 (未连设备时显示) */}
        {!isConnected && (
          <div className="px-3.5 py-1 text-[11px] flex items-center justify-between border-b border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium shrink-0">
            <div className="flex items-center space-x-1.5 truncate">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-500" strokeWidth={1.75} />
              <span className="truncate">{t('calibration.simNotice')}</span>
            </div>
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 bg-amber-500/20 font-semibold shrink-0 ml-2"
              style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
            >
              {t('calibration.simReady')}
            </span>
          </div>
        )}

        {/* 充盈大视窗容器（未开启校准时背景毛玻璃虚化，中央呈现液态玻璃启停引导） */}
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          <div
            className={`flex-1 min-h-0 flex flex-col gap-2.5 p-3 sm:p-3.5 overflow-y-auto overscroll-contain transition-[filter,transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              showCalibrationSpotlight
                ? 'blur-[10px] scale-[0.992] opacity-75 pointer-events-none select-none'
                : 'blur-0 scale-100 opacity-100'
            }`}
          >

          {/* 1. 校准说明与步骤提示折叠栏 (LG3: 去框双列流式排布 + 0.5px HairlineDivider) */}
          {showInstructions && (
            <>
              <div
                {...lg3InsetProps}
                className={
                  isLg3
                    ? 'py-1 px-1 lg3-inset-card grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-4 shrink-0'
                    : `p-2.5 af-lg-subcard af-squircle border border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-2 gap-2.5 shrink-0 shadow-2xs`
                }
                style={insetCardRadiusStyle}
              >
                <div
                  {...lg3InsetProps}
                  className={
                    isLg3
                      ? 'py-1 px-1 lg3-inset-card flex flex-col justify-between'
                      : 'p-2 border border-[var(--border-hairline)] bg-[var(--surface-card)] flex flex-col justify-between shadow-2xs'
                  }
                  style={insetSubcardRadiusStyle}
                >
                <div>
                  <h4 className="text-xs font-semibold text-[var(--text-primary)] mb-0.5 flex items-center">
                    <span className="w-1.5 h-2.5 bg-[var(--accent-color)] rounded-full mr-1.5 inline-block" />
                    {t('calibration.notesTitle')}
                  </h4>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-tight">
                    {t('calibration.notesDesc')}
                  </p>
                </div>
                {isLg3 && <HairlineDivider className="mt-1.5 mb-1" />}
                <div className={`flex items-center justify-around gap-2 ${isLg3 ? 'pt-0.5' : 'pt-1.5 mt-1 border-t border-[var(--border-hairline)]'} text-center`}>
                  {/* 1. 未校准 */}
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-6 h-6 bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col items-center justify-center shadow-2xs py-0.5 shrink-0"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      <span className="text-[6.5px] text-rose-500 font-semibold leading-none">{t('calibration.statusPending', '待校准')}</span>
                      <span className="text-[9px] font-semibold text-[var(--text-primary)] leading-none">A</span>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[10px] font-semibold text-rose-500">{t('calibration.legendUncalibrated', '未校准')}</span>
                      <span className="text-[8.5px] text-[var(--text-muted)]">{t('calibration.legendUncalibratedDesc', '白色·红字提示')}</span>
                    </div>
                  </div>

                  <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />

                  {/* 2. 已校准 */}
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-6 h-6 bg-[#0052ef] border border-blue-500 flex flex-col items-center justify-center shadow-xs py-0.5 shrink-0"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      <span className="text-[6.5px] text-blue-100 font-medium leading-none">{t('calibration.statusPreviouslyCalibrated', '已校准')}</span>
                      <span className="text-[9px] font-semibold text-white leading-none">A</span>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[10px] font-semibold text-[#0052ef] dark:text-sky-400">{t('calibration.legendCalibrated', '已校准')}</span>
                      <span className="text-[8.5px] text-[var(--text-muted)]">{t('calibration.legendCalibratedDesc', '蓝色·历史记录')}</span>
                    </div>
                  </div>

                  <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />

                  {/* 3. 已完成校准 */}
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-6 h-6 bg-[#10b981] border border-emerald-600 flex flex-col items-center justify-center shadow-xs py-0.5 shrink-0"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      <span className="text-[6.5px] text-emerald-100 font-semibold leading-none">{t('calibration.statusCompleted', '已完成')}</span>
                      <span className="text-[9px] font-semibold text-white leading-none">A</span>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">{t('calibration.legendCompleted', '已完成')}</span>
                      <span className="text-[8.5px] text-[var(--text-muted)]">{t('calibration.legendCompletedDesc', '绿色·当次完成')}</span>
                    </div>
                  </div>
                </div>
              </div>

              {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="hidden md:block my-1 shrink-0" />}

              <div
                {...lg3InsetProps}
                className={
                  isLg3
                    ? 'py-1 px-1 lg3-inset-card flex flex-col justify-between'
                    : 'p-2 border border-[var(--border-hairline)] bg-[var(--surface-card)] flex flex-col justify-between shadow-2xs'
                }
                style={insetSubcardRadiusStyle}
              >
                <div>
                  <h4 className="text-xs font-semibold text-[var(--text-primary)] mb-0.5 flex items-center">
                    <span className="w-1.5 h-2.5 bg-emerald-500 rounded-full mr-1.5 inline-block" />
                    {t('calibration.stepsTitle')}
                  </h4>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-tight">
                    {t('calibration.stepsDesc')}
                  </p>
                </div>
                {isLg3 && <HairlineDivider className="mt-1.5 mb-1" />}
                <div className={`grid grid-cols-3 gap-1.5 ${isLg3 ? 'pt-0.5' : 'pt-1.5 mt-1 border-t border-[var(--border-hairline)]'} text-center`}>
                  <div
                    className="py-0.5 px-1 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex flex-col items-center"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  >
                    <span className="text-[10px] font-semibold text-[var(--text-primary)]">{t('calibration.step1Title')}</span>
                    <span className="text-[9px] text-[var(--text-muted)] truncate">{t('calibration.step1Desc')}</span>
                  </div>
                  <div
                    className="py-0.5 px-1 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex flex-col items-center"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  >
                    <span className="text-[10px] font-semibold text-[var(--accent-color)]">{t('calibration.step2Title')}</span>
                    <span className="text-[9px] text-[var(--text-muted)] truncate">{t('calibration.step2Desc')}</span>
                  </div>
                  <div
                    className="py-0.5 px-1 bg-emerald-500/10 border border-emerald-500/35 flex flex-col items-center"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  >
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">{t('calibration.step3Title')}</span>
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 truncate font-medium">{t('calibration.step3Desc')}</span>
                  </div>
                </div>
                </div>
              </div>
              {isLg3 && <HairlineDivider inset={false} />}
            </>
          )}

          {/* 2. 键盘物理阵列俯视区 */}
          <div className="flex shrink-0 items-center justify-center py-0.5 w-full">
            <div
              {...lg3InsetProps}
              className={
                isLg3
                  ? 'py-1.5 px-1 lg3-inset-card flex flex-col items-center max-w-full overflow-x-auto'
                  : `p-3 sm:p-3.5 af-lg-subcard af-squircle border border-[var(--border-hairline)] shadow-xs flex flex-col items-center max-w-full overflow-x-auto`
              }
              style={insetSubcardRadiusStyle}
            >
              <div 
                className="relative select-none mx-auto"
                style={{
                  width: `${Math.round((calBounds.widthUnits || 16) * calUnit)}px`,
                  height: `${Math.round((calBounds.heightUnits || 5) * calKeyHeight)}px`,
                }}
              >
                {flatKeys.map((k, colIdx) => {
                  const isSessionCalibrated = sessionCalibratedKeys.has(k.id);
                  const isPreviouslyCalibrated = previouslyCalibratedKeys.has(k.id) && !isSessionCalibrated;
                  const isUncalibrated = !isSessionCalibrated && !isPreviouslyCalibrated;
                  const isPressed = pressedKeyIds.has(k.id);
                  const isSelected = activeKey?.id === k.id;
                  const keyLeftPx = Math.round((k.x || 0) * calUnit);
                  const keyTopPx = Math.round((k.y || 0) * calKeyHeight);
                  const keyWidthPx = Math.round((k.width || 1) * calUnit - calGap);
                  const keyHeightPx = Math.round((k.height || 1) * calKeyHeight - calGap);
                  const hallVal = hallReadings[k.id] || (baseAdcRef.current[k.id] || 2700);

                  // 状态与视觉样式映射：
                  // 1. 已完成校准 (当次校准按完了) -> 绿色填充按钮
                  // 2. 已校准 (之前已经校准过有校准记录) -> 蓝色填充按钮
                  // 3. 未校准 -> 白色按钮（红色文字提示待校准）
                  let bgStyle = {};
                  let statusText = '';
                  let statusColorClass = '';

                  if (isSessionCalibrated) {
                    statusText = t('calibration.statusCompleted', '已完成');
                    statusColorClass = 'text-emerald-100 font-semibold';
                    bgStyle = {
                      backgroundColor: '#10b981',
                      borderColor: '#059669',
                      color: '#ffffff',
                      boxShadow: '0 2px 4px rgba(16, 185, 129, 0.3)',
                    };
                  } else if (isPreviouslyCalibrated) {
                    statusText = t('calibration.statusPreviouslyCalibrated', '已校准');
                    statusColorClass = 'text-blue-100 font-medium';
                    bgStyle = {
                      backgroundColor: '#0052ef',
                      borderColor: '#2563eb',
                      color: '#ffffff',
                      boxShadow: '0 2px 4px rgba(0, 82, 239, 0.28)',
                    };
                  } else {
                    statusText = t('calibration.statusPending', '待校准');
                    statusColorClass = 'text-red-500 dark:text-rose-400 font-bold';
                    bgStyle = {
                      backgroundColor: 'var(--bg-secondary, #ffffff)',
                      borderColor: 'var(--border-color, #e4e4e7)',
                      color: 'var(--text-primary, #18181b)',
                      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                    };
                  }

                  return (
                    <div
                      key={k.id || `key-${colIdx}`}
                      onClick={() => handleKeyClickInspect(k)}
                      title={`${t('calibration.currentKeyLabel', '键位:')} ${k.label} | AD: ${hallVal} | ${
                        isSessionCalibrated
                          ? t('calibration.legendCompleted', '已完成校准')
                          : isPreviouslyCalibrated
                          ? t('calibration.legendCalibrated', '已校准 (历史记录)')
                          : t('calibration.legendUncalibrated', '未校准')
                      }`}
                      className={`border flex flex-col items-center justify-between py-1 px-0.5 transition-[transform,background-color,border-color,box-shadow] duration-75 select-none cursor-pointer ${
                        isPressed ? 'scale-[0.96] z-20' : ''
                      } ${isSelected ? 'z-10' : ''}`}
                      style={{
                        borderRadius: 'var(--radius-keycap, 8px)',
                        position: 'absolute',
                        left: `${keyLeftPx}px`,
                        top: `${keyTopPx}px`,
                        width: `${keyWidthPx}px`,
                        height: `${keyHeightPx}px`,
                        ...bgStyle,
                        ...(isPressed
                          ? {
                              transform: 'scale(0.96)',
                              boxShadow: isSessionCalibrated
                                ? '0 0 10px rgba(16, 185, 129, 0.6)'
                                : isPreviouslyCalibrated
                                ? '0 0 10px rgba(0, 82, 239, 0.6)'
                                : '0 0 10px rgba(239, 68, 68, 0.4)'
                            }
                          : {}),
                        ...(isSelected && !isPressed
                          ? {
                              outline: '2px solid var(--accent-color, #0052ef)',
                              outlineOffset: '1px'
                            }
                          : {})
                      }}
                    >
                      {/* 顶部状态提示文字：待校准(红字) / 已校准(白/蓝字) / 已完成(白/绿字) */}
                      <span className={`text-[8px] sm:text-[8.5px] leading-none tracking-tight select-none pt-0.5 ${statusColorClass}`}>
                        {statusText}
                      </span>

                      {/* 中部按键键名 (优先真机只读获取的真实物理键名如 PrtSc/Home/Ins/Del) */}
                      <span 
                        className={`font-mono font-bold text-xs sm:text-[13px] leading-tight my-auto ${
                          isSessionCalibrated || isPreviouslyCalibrated ? 'text-white' : 'text-zinc-800 dark:text-zinc-100'
                        }`}
                      >
                        {hwKeyLabels?.[k.id] || k.label}
                      </span>

                      {/* 底部实时 AD 霍尔电压读数 */}
                      <div className="flex items-center justify-center w-full pb-0.5">
                        <span 
                          className={`text-[8px] sm:text-[8.5px] font-mono tabular-nums leading-none tracking-tight ${
                            isSessionCalibrated
                              ? 'text-emerald-100 font-medium'
                              : isPreviouslyCalibrated
                              ? 'text-blue-100 font-medium'
                              : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        >
                          {hallVal}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. 实时行程深度波形监控 (LG3: 聚焦单层内嵌卡 data-lg3-focal="true") */}
          <div
            {...lg3InsetProps}
            data-lg3-focal={isLg3 ? 'true' : undefined}
            className={
              isLg3
                ? 'p-3 px-4 lg3-inset-card lg3-focal-inset flex flex-col shrink-0 h-[145px] relative'
                : 'p-2.5 px-3.5 af-lg-subcard af-squircle border border-[var(--border-hairline)] flex flex-col shrink-0 h-[145px] shadow-2xs relative'
            }
            style={insetCardRadiusStyle}
          >
            <div className={`flex items-center justify-between pb-1.5 ${isLg3 ? 'mb-1' : 'mb-1.5 border-b border-[var(--border-hairline)]'}`}>
              <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Activity className={`w-3.5 h-3.5 ${calibrationEnabled ? 'text-[var(--accent-color)]' : 'text-[var(--text-muted)]'}`} strokeWidth={1.75} />
                {t('calibration.waveformTitle')}
                {!calibrationEnabled && (
                  <span
                    className="text-[11px] font-normal text-amber-500 bg-amber-500/10 px-2 py-0.5 border border-amber-500/20 ml-2"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  >
                    {t('calibration.disabledBadge', '校准已关闭 · 待机中')}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-mono text-[var(--text-secondary)] tabular-nums">
                {calibrationEnabled ? (
                  <>
                    {t('calibration.currentKeyLabel')} <strong className="text-[var(--accent-color)]">{activeKey?.label || t('calibration.noneKey')}</strong> ({activeAxisInfo.name} · {t('calibration.maxTravelPrefix')} {maxTravel.toFixed(2)}mm) | {t('calibration.currentDepthLabel')} <strong className="text-emerald-500 font-semibold">{currentTravel.toFixed(2)} mm</strong>
                  </>
                ) : (
                  <span className="text-[var(--text-muted)]">{t('calibration.enableHint', '开启右上角「硬件校准」开关后开始测试')}</span>
                )}
              </span>
            </div>
            {isLg3 && <HairlineDivider className="mb-1.5" />}

            <div className="relative flex-1 w-full min-h-0 flex items-stretch">
              {/* Y 轴刻度 (5 级刻度) */}
              <div className="w-11 h-full flex flex-col justify-between items-end pr-2 text-[9px] font-mono text-[var(--text-muted)] select-none shrink-0 py-1 tabular-nums">
                <span>{maxTravel.toFixed(1)}mm</span>
                <span>{(maxTravel * 0.75).toFixed(1)}mm</span>
                <span>{(maxTravel * 0.50).toFixed(1)}mm</span>
                <span>{(maxTravel * 0.25).toFixed(1)}mm</span>
                <span>0mm</span>
              </div>

              <div
                className="flex-1 h-full relative overflow-hidden bg-[var(--surface-card)]/70 border border-[var(--border-hairline)]"
                style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
              >
                {/* 辅助水平网格参考线 */}
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none py-1">
                  <div className="w-full h-[1px] bg-zinc-200/40 dark:bg-zinc-700/40 border-b border-dashed border-zinc-300/40 dark:border-zinc-600/40" />
                  <div className="w-full h-[1px] bg-zinc-200/40 dark:bg-zinc-700/40 border-b border-dashed border-zinc-300/40 dark:border-zinc-600/40" />
                  <div className="w-full h-[1px] bg-zinc-200/50 dark:bg-zinc-700/50" />
                  <div className="w-full h-[1px] bg-zinc-200/40 dark:bg-zinc-700/40 border-b border-dashed border-zinc-300/40 dark:border-zinc-600/40" />
                  <div className="w-full h-[1.5px] bg-zinc-300 dark:bg-zinc-500" />
                </div>

                {!calibrationEnabled && (
                  <div
                    {...lg3InsetProps}
                    className={`af-glass af-lg-subcard absolute inset-0 z-10 flex flex-col items-center justify-center ${lg3InsetClass}`}
                    style={
                      isLg3
                        ? undefined
                        : {
                            backdropFilter: 'var(--glass-backdrop, none)',
                            WebkitBackdropFilter: 'var(--glass-backdrop, none)',
                          }
                    }
                  >
                    <p className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
                      {t('calibration.disabledNotice', '硬件校准已关闭 · 请打开右上角开关进行按键标定与实时曲线采集')}
                    </p>
                  </div>
                )}

                <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 650 100">
                  <defs>
                    <linearGradient id="waveGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0052ef" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#0052ef" stopOpacity="0.05" />
                    </linearGradient>
                  </defs>
                  {(() => {
                    const points = travelHistory.map((val, idx) => {
                      const x = (idx / (travelHistory.length - 1)) * 650;
                      const y = 92 - (Math.min(maxTravel, Math.max(0, val)) / (maxTravel || 3.55)) * 84;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    });
                    const dLine = `M ${points.join(' L ')}`;
                    const dArea = `${dLine} L 650,100 L 0,100 Z`;
                    return (
                      <>
                        <path d={dArea} fill="url(#waveGradient)" />
                        <path d={dLine} fill="none" stroke="#0052ef" strokeWidth="2" strokeLinejoin="round" />
                      </>
                    );
                  })()}
                </svg>
              </div>
            </div>
          </div>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* 4. 下方分栏：左侧触发键程剖面标尺 + 右侧实时监控统计 (LG3: 去框呼吸感指标流) */}
          <div
            {...lg3InsetProps}
            className={
              isLg3
                ? 'py-1 px-1 lg3-inset-card grid grid-cols-12 gap-4 shrink-0 h-[178px]'
                : 'p-2.5 af-lg-subcard af-squircle grid grid-cols-12 gap-3 border border-[var(--border-hairline)] shrink-0 h-[178px] shadow-2xs'
            }
            style={insetCardRadiusStyle}
          >
            {/* 左侧：触发键程 2D 剖面与刻度柱 */}
            <div className="col-span-12 md:col-span-5 flex flex-col justify-stretch h-full">
              <KeyTravelIndicator
                travel={calibrationEnabled ? currentTravel : 0}
                maxTravel={maxTravel}
                activeKeyLabel={activeKey?.label || ''}
                hallValue={calibrationEnabled ? activeHallValue : (baseAdcRef.current[activeKey?.id] || 2700)}
                isCalibrated={isCurrentKeyCalibrated}
                calState={!calibrationEnabled ? 'idle' : isCurrentKeyCalibrated ? 'calibrated' : 'calibrating'}
                className="h-full !p-2"
                showExtraMetrics={false}
                compact="medium"
              />
            </div>

            {/* 右侧：按键校准实时指标面板 */}
            <div
              {...lg3InsetProps}
              className={
                isLg3
                  ? 'col-span-12 md:col-span-7 py-1 px-1 lg3-inset-card flex flex-col justify-between h-full'
                  : 'col-span-12 md:col-span-7 p-2.5 border border-[var(--border-hairline)] bg-[var(--surface-card)] flex flex-col justify-between shadow-2xs h-full'
              }
              style={insetSubcardRadiusStyle}
            >
              <div className={`flex items-center justify-between pb-1 ${isLg3 ? '' : 'border-b border-[var(--border-hairline)]'}`}>
                <div className="flex items-center space-x-1.5">
                  <Activity className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">{t('calibration.realtimeMonitor')}</span>
                </div>

                {activeKey && calibrationEnabled ? (
                  <div className="flex items-center space-x-1.5">
                    <span
                      className="text-xs font-mono font-semibold px-2 py-0.5 bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      {t('calibration.currentKeyLabel')} [{activeKey.label}]
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 ${
                        isCurrentKeySessionCalibrated
                          ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                          : isCurrentKeyPreviouslyCalibrated
                          ? 'bg-[#0052ef]/15 text-[#0052ef] dark:text-sky-400 border border-[#0052ef]/30'
                          : 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                      }`}
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      {isCurrentKeySessionCalibrated
                        ? t('calibration.legendCompleted', '已完成校准')
                        : isCurrentKeyPreviouslyCalibrated
                        ? t('calibration.legendCalibrated', '已校准')
                        : t('calibration.statusPending', '待校准')}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-[var(--text-muted)] font-mono">
                    {calibrationEnabled ? t('calibration.pressPrompt') : t('calibration.disabledPrompt', '硬件校准未开启')}
                  </span>
                )}
              </div>

              {/* 三大状态指标 (LG3: 0.5px 纵向 HairlineDivider 去框分隔) */}
              {isLg3 && <HairlineDivider inset={false} className="my-1" />}
              <div className={isLg3 ? 'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] gap-3 my-auto py-1' : 'grid grid-cols-3 gap-2 my-auto py-1'}>
                <div
                  {...lg3InsetProps}
                  className={
                    isLg3
                      ? 'py-1 px-1 lg3-inset-card flex flex-col justify-between'
                      : 'p-2 sm:p-2.5 af-lg-subcard af-squircle border border-[var(--border-hairline)] flex flex-col justify-between'
                  }
                  style={insetSubcardRadiusStyle}
                >
                  <span className="text-[10px] text-[var(--text-secondary)] font-medium leading-none mb-1">{t('calibration.realtimeDepth')}</span>
                  <div className="flex items-baseline space-x-1 my-0.5">
                    <span className={`text-lg sm:text-xl font-bold font-mono tabular-nums tracking-tight leading-none ${
                      currentTravel > 0 ? 'text-[var(--accent-color)]' : 'text-[var(--text-primary)]'
                    }`}>
                      {currentTravel.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] font-mono">mm</span>
                  </div>
                  <div className="text-[9px] text-[var(--text-muted)] leading-none truncate font-mono tabular-nums">
                    {t('calibration.maxTravelPrefix')} {maxTravel.toFixed(2)}mm
                  </div>
                </div>

                {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-1 shrink-0" />}

                <div
                  {...lg3InsetProps}
                  className={
                    isLg3
                      ? 'py-1 px-1 lg3-inset-card flex flex-col justify-between'
                      : 'p-2 sm:p-2.5 af-lg-subcard af-squircle border border-[var(--border-hairline)] flex flex-col justify-between'
                  }
                  style={insetSubcardRadiusStyle}
                >
                  <span className="text-[10px] text-[var(--text-secondary)] font-medium leading-none mb-1">{t('calibration.currentHallReading')}</span>
                  <div className="flex items-baseline space-x-1 my-0.5">
                    <span className={`text-lg sm:text-xl font-bold font-mono tabular-nums tracking-tight leading-none ${
                      currentTravel > 0 ? 'text-emerald-500' : 'text-[var(--text-primary)]'
                    }`}>
                      {activeHallValue || 2700}
                    </span>
                  </div>
                  <div className="text-[9px] text-[var(--text-muted)] leading-none truncate font-mono tabular-nums">
                    {t('calibration.hallBaseline')} ~{(activeKey && baseAdcRef.current[activeKey.id]) || 2700} AD
                  </div>
                </div>

                {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-1 shrink-0" />}

                <div
                  {...lg3InsetProps}
                  className={
                    isLg3
                      ? 'py-1 px-1 lg3-inset-card flex flex-col justify-between'
                      : 'p-2 sm:p-2.5 af-lg-subcard af-squircle border border-[var(--border-hairline)] flex flex-col justify-between'
                  }
                  style={insetSubcardRadiusStyle}
                >
                  <span className="text-[10px] text-[var(--text-secondary)] font-medium leading-none mb-1">{t('calibration.completedKeys')}</span>
                  <div className="flex items-baseline space-x-1 my-0.5">
                    <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-500 tracking-tight leading-none">
                      <WakeupNumber value={sessionCalibratedKeys.size} />
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] font-mono tabular-nums">/ {TOTAL_KEYS}</span>
                  </div>
                  <div className="text-[9px] text-[var(--text-muted)] leading-none truncate font-mono tabular-nums">
                    {Math.round((sessionCalibratedKeys.size / TOTAL_KEYS) * 100)}%
                  </div>
                </div>
              </div>

              {/* 底部全键校准进度条 */}
              {isLg3 && <HairlineDivider inset={false} className="mb-1.5" />}
              <div className={`${isLg3 ? 'pt-0.5' : 'pt-2 border-t border-[var(--border-hairline)]'} flex items-center justify-between gap-3`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] mb-1 tabular-nums">
                    <span>{t('calibration.overallProgress')}</span>
                    <span>{sessionCalibratedKeys.size} / {TOTAL_KEYS} {t('calibration.keysUnit')} ({Math.round((sessionCalibratedKeys.size / TOTAL_KEYS) * 100)}%)</span>
                  </div>
                  <div className="h-2 w-full bg-[var(--surface-elevated)] rounded-full overflow-hidden border border-[var(--border-hairline)] relative">
                    {/* 历史已有校准底层 (蓝色) */}
                    <div
                      style={{ width: `${(totalCalibratedCount / TOTAL_KEYS) * 100}%` }}
                      className="h-full bg-[#0052ef]/40 absolute top-0 left-0 transition-[width] duration-300"
                    />
                    {/* 本次已完成校准表层 (绿色) */}
                    <div
                      style={{ width: `${(sessionCalibratedKeys.size / TOTAL_KEYS) * 100}%` }}
                      className="h-full bg-emerald-500 relative transition-[width] duration-300"
                    />
                  </div>
                </div>

                <div {...lg3GroupProps} className={`flex items-center gap-2 shrink-0 ${lg3GroupClass}`}>
                  <button
                    type="button"
                    data-testid="calibration-emergency-exit-btn"
                    disabled={isEmergencyExiting}
                    onClick={handleEmergencyExitCalibration}
                    className="px-3 py-1.5 border border-amber-500/40 hover:border-amber-500 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 transition-colors flex items-center space-x-1.5 cursor-pointer shrink-0 shadow-2xs disabled:opacity-50"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    title={t('calibration.emergencyExitTip', '若出现灯光可调但无法正常打字触发，点此立即强制退出硬件校准态')}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{t('calibration.emergencyExitBtn', '紧急退出校准 / 恢复按键输入')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCalibrateAll}
                    className="px-3 py-1.5 border border-[var(--border-hairline)] hover:border-emerald-500 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-[var(--surface-elevated)] hover:bg-emerald-500/10 transition-colors flex items-center space-x-1.5 cursor-pointer shrink-0 shadow-2xs"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    title={t('calibration.markAllTooltip')}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{t('calibration.markAllCalibrated')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          </div>

          {/* 首次进入未开启硬件校准时的前景聚焦引导卡片 */}
          {showCalibrationSpotlight && (
            <div
              data-testid="calibration-spotlight-overlay"
              className={`absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/12 dark:bg-black/38 ${isLg3 ? '' : 'backdrop-blur-[3px]'} animate-fade-in`}
            >
              <div
                data-glass={isLg3 ? undefined : 'panel'}
                {...lg3InsetProps}
                data-lg3-focal={isLg3 ? 'true' : undefined}
                className={`${isLg3 ? 'lg3-inset-card lg3-focal-inset' : 'af-lg-panel af-squircle'} w-full max-w-[440px] px-7 py-6 flex flex-col items-center text-center gap-4`}
                style={
                  isLg3
                    ? undefined
                    : (() => {
                        const isDark = themeCtx?.resolvedColorMode === 'dark';
                        return {
                          borderRadius: 'var(--radius-panel, 24px)',
                          '--squircle-radius': 'var(--radius-panel, 24px)',
                          background: isDark
                            ? 'linear-gradient(180deg, rgba(24, 28, 38, 0.94) 0%, rgba(16, 19, 27, 0.96) 100%)'
                            : 'linear-gradient(180deg, color-mix(in srgb, var(--surface-card) 98%, #ffffff) 0%, color-mix(in srgb, var(--surface-elevated) 92%, var(--surface-card)) 100%)',
                          border: isDark
                            ? '1px solid rgba(255, 255, 255, 0.16)'
                            : '1px solid rgba(15, 23, 42, 0.13)',
                          boxShadow: isDark
                            ? 'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 4px 12px rgba(0, 0, 0, 0.36), 0 20px 48px -10px rgba(0, 0, 0, 0.62)'
                            : 'inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 2px 6px -1px rgba(15, 23, 42, 0.08), 0 16px 36px -8px rgba(15, 23, 42, 0.18), 0 32px 64px -16px rgba(15, 23, 42, 0.14)',
                          backdropFilter: 'blur(28px) saturate(165%)',
                          WebkitBackdropFilter: 'blur(28px) saturate(165%)',
                        };
                      })()
                }
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--accent-color)]/12 border border-[var(--accent-color)]/25 flex items-center justify-center text-[var(--accent-color)] shadow-sm">
                  <Sparkles className="w-6 h-6" strokeWidth={1.85} />
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                    {t('calibration.spotlightTitle', '开启硬件校准模式')}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)] max-w-[340px]">
                    {t(
                      'calibration.spotlightDesc',
                      '校准期间键盘会暂停常规打字并进入霍尔采样。请先拨动下方开关开启硬件校准，随后逐一将按键按压触底完成标定。'
                    )}
                  </p>
                </div>

                {/* 中央高亮开关胶囊：开启后通过 FLIP 动效飞移停靠到顶部「硬件校准」槽位 */}
                <div
                  ref={centerToggleRef}
                  role="button"
                  tabIndex={0}
                  data-testid="calibration-spotlight-toggle"
                  onClick={handleEnableCalibrationFromSpotlight}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleEnableCalibrationFromSpotlight();
                    }
                  }}
                  className="group flex items-center justify-between gap-4 px-5 py-3 border border-[var(--accent-color)]/45 hover:border-[var(--accent-color)] bg-[var(--surface-card)]/95 hover:bg-[var(--surface-card)] shadow-lg shadow-[var(--accent-color)]/10 hover:shadow-[var(--accent-color)]/20 cursor-pointer transition-[border-color,box-shadow,transform,background-color] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/50"
                  style={{ borderRadius: 'var(--radius-control, 14px)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent-color)] animate-pulse" />
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {t('calibration.hwCalibration')}
                    </span>
                  </div>
                  <div onClick={(e) => e.stopPropagation()}>
                    <Switch
                      size="md"
                      checked={false}
                      onChange={(nextVal) => {
                        if (nextVal) handleEnableCalibrationFromSpotlight();
                      }}
                    />
                  </div>
                </div>

                <div {...lg3GroupProps} className={`flex items-center justify-center flex-wrap gap-2 pt-1 ${lg3GroupClass}`}>
                  <button
                    type="button"
                    data-testid="calibration-spotlight-preview-btn"
                    onClick={() => setSpotlightDismissed(true)}
                    className="px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] border border-transparent hover:border-[var(--border-hairline)] transition-colors cursor-pointer"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    {t('calibration.spotlightPreviewOnly', '仅查看当前校准状态')}
                  </button>

                  {isConnected && (
                    <button
                      type="button"
                      disabled={isEmergencyExiting}
                      onClick={handleEmergencyExitCalibration}
                      className="px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{t('calibration.emergencyExitBtn', '紧急退出校准 / 恢复按键输入')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* FLIP 共享元素飞移克隆层：从中央焦点平滑飞移停靠到顶栏「硬件校准」槽位 */}
      {toggleFlyState && (
        <div
          aria-hidden="true"
          className="fixed z-[560] pointer-events-none flex items-center justify-between gap-3 px-4 border border-[var(--accent-color)] bg-[var(--surface-card)] shadow-xl shadow-[var(--accent-color)]/20"
          style={{
            left: `${toggleFlyState.left}px`,
            top: `${toggleFlyState.top}px`,
            width: `${toggleFlyState.width}px`,
            height: `${toggleFlyState.height}px`,
            borderRadius: 'var(--radius-control, 12px)',
            transformOrigin: 'center center',
            transform:
              toggleFlyState.phase === 'flying'
                ? `translate3d(${toggleFlyState.dx}px, ${toggleFlyState.dy}px, 0) scale(${toggleFlyState.sx}, ${toggleFlyState.sy})`
                : 'translate3d(0, 0, 0) scale(1, 1)',
            transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
          }}
        >
          <span className="text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
            {t('calibration.hwCalibration')}
          </span>
          <Switch size="md" checked={true} onChange={() => {}} />
        </div>
      )}

      {/* 恢复出厂电气标定二次确认与安全警示弹窗 */}
      {showRestoreConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-calib-title"
          className="af-modal-backdrop fixed inset-0 z-[600] flex items-center justify-center p-4 select-none"
          style={{
            backgroundColor: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.55))',
            backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
            WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
          }}
          onClick={() => !isRestoring && setShowRestoreConfirm(false)}
        >
          <div
            data-glass="panel"
            className={`af-modal-card af-modal-enter af-lg-panel af-squircle af-squircle-shadow-host w-full max-w-[500px] bg-[var(--surface-glass-modal,var(--surface-glass-card))] text-[var(--text-primary)] shadow-2xl border border-[var(--border-hairline)] p-6 relative space-y-4 ${isLg3 ? 'lg3-aurora-shell' : ''}`}
            style={{
              borderRadius: isLg3 ? 'var(--lg3-r-modal, 22px)' : 'var(--comp-modal-radius, var(--radius-panel, 20px))',
              '--squircle-radius': isLg3 ? 'var(--lg3-r-modal, 22px)' : 'var(--comp-modal-radius, var(--radius-panel, 20px))',
              backdropFilter: isLg3 ? undefined : 'var(--glass-backdrop, none)',
              WebkitBackdropFilter: isLg3 ? undefined : 'var(--glass-backdrop, none)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 头部标题与警示徽章 */}
            <div className={`flex items-center justify-between pb-3 ${isLg3 ? '' : 'border-b border-[var(--border-hairline)]'}`}>
              <div className="flex items-center space-x-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" strokeWidth={1.75} />
                <div className="flex items-center space-x-2">
                  <h3 id="restore-calib-title" className="text-sm font-semibold text-[var(--text-primary)]">
                    恢复出厂默认电气标定
                  </h3>
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 bg-amber-500/15 text-amber-500 border border-amber-500/30"
                    style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
                  >
                    硬件级重置
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isRestoring}
                onClick={() => setShowRestoreConfirm(false)}
                className={isLg3 ? 'lg3-glass-icon-btn disabled:opacity-40' : 'w-7 h-7 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer disabled:opacity-40'}
                style={isLg3 ? undefined : { borderRadius: 'var(--radius-control, 10px)' }}
                title="关闭"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            {isLg3 && <HairlineDivider inset={false} />}

            {/* 警示与说明正文卡片 */}
            <div
              {...lg3InsetProps}
              className={`text-xs leading-relaxed space-y-2.5 p-4 border bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25 ${lg3InsetClass}`}
              style={insetSubcardRadiusStyle}
            >
              <div className="font-semibold flex items-center space-x-1.5 pb-1">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>操作警示与风险告知：</span>
              </div>
              <div className="flex items-start space-x-2">
                <span className="font-semibold shrink-0 leading-tight">•</span>
                <span className="leading-relaxed">将调用官方底层恢复接口清除键盘内部异常或漂移的霍尔电气校准数据。</span>
              </div>
              <div className="flex items-start space-x-2">
                <span className="font-semibold shrink-0 leading-tight">•</span>
                <span className="leading-relaxed">恢复后所有按键将回归初始出厂默认标定值，需要重新逐键按压测试行程。</span>
              </div>
              <div className="flex items-start space-x-2">
                <span className="font-semibold shrink-0 leading-tight">•</span>
                <span className="leading-relaxed">重置期间请确保键盘保持有线连接稳定，切勿断开 USB 连接或断电。</span>
              </div>
            </div>

            {/* 安全提示底部栏 */}
            <div className="text-[11px] text-[var(--text-muted)] flex items-center space-x-1.5 px-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={1.75} />
              <span>严格执行官方 SDK GFSRestore('Calibration') 通信规范，具备硬件安全防护。</span>
            </div>

            {/* 底部按钮栏：取消 + 确认 */}
            <div className="pt-2 flex items-center justify-end">
              <div {...lg3GroupProps} className={`flex items-center ${isLg3 ? lg3GroupClass : 'space-x-3'}`}>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isRestoring}
                  onClick={() => setShowRestoreConfirm(false)}
                >
                  取消
                </Button>
                <button
                  type="button"
                  disabled={isRestoring}
                  onClick={executeRestoreFactoryCalibration}
                  className="px-5 py-2 text-xs font-semibold text-white transition-[background-color,opacity,scale] shadow-sm cursor-pointer flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ borderRadius: 'var(--radius-control, 10px)' }}
                >
                  {isRestoring ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5 animate-spin mr-1" strokeWidth={1.75} />
                      <span>重置执行中...</span>
                    </>
                  ) : (
                    <span>确定恢复标定</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
