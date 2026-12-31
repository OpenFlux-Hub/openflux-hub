/**
 * RT 稳定性设置（1~15 级软件复合档位预设）
 *
 * 背景：星闪官方 v2 SDK 仅公开开关型防抖接口 (setShakeOptimizationSwitch)，
 * 未开放连续 1~15 级 RT 滤波寄存器。这里通过「硬件防抖开关 + 底层隐藏保底死区 + 底层隐藏 RT 灵敏度下限」
 * 组合映射为 3 大梯度（1~5 极限 / 6~10 平衡 / 11~15 稳定），不篡改面板显示值，关闭即刻恢复原参数。
 */

const RT_STABILITY_TABLE = [
  // 1 ~ 5: 极限（关闭硬件防抖，超低死区与极限 RT 下限）
  { level: 1, tier: 'extreme', tierLabel: '极限', shakeOptimization: false, deadzoneFloor: 0.020, minRtFloor: 0.005 },
  { level: 2, tier: 'extreme', tierLabel: '极限', shakeOptimization: false, deadzoneFloor: 0.025, minRtFloor: 0.008 },
  { level: 3, tier: 'extreme', tierLabel: '极限', shakeOptimization: false, deadzoneFloor: 0.030, minRtFloor: 0.010 },
  { level: 4, tier: 'extreme', tierLabel: '极限', shakeOptimization: false, deadzoneFloor: 0.035, minRtFloor: 0.012 },
  { level: 5, tier: 'extreme', tierLabel: '极限', shakeOptimization: false, deadzoneFloor: 0.040, minRtFloor: 0.015 },
  // 6 ~ 10: 平衡（开启硬件防抖，适中保底死区与主流竞技 RT 下限）
  { level: 6, tier: 'balanced', tierLabel: '平衡', shakeOptimization: true, deadzoneFloor: 0.050, minRtFloor: 0.020 },
  { level: 7, tier: 'balanced', tierLabel: '平衡', shakeOptimization: true, deadzoneFloor: 0.060, minRtFloor: 0.025 },
  { level: 8, tier: 'balanced', tierLabel: '平衡', shakeOptimization: true, deadzoneFloor: 0.070, minRtFloor: 0.030 },
  { level: 9, tier: 'balanced', tierLabel: '平衡', shakeOptimization: true, deadzoneFloor: 0.080, minRtFloor: 0.035 },
  { level: 10, tier: 'balanced', tierLabel: '平衡', shakeOptimization: true, deadzoneFloor: 0.090, minRtFloor: 0.040 },
  // 11 ~ 15: 稳定（开启硬件防抖，更强桌面抗振死区与防断触 RT 下限）
  { level: 11, tier: 'stable', tierLabel: '稳定', shakeOptimization: true, deadzoneFloor: 0.100, minRtFloor: 0.045 },
  { level: 12, tier: 'stable', tierLabel: '稳定', shakeOptimization: true, deadzoneFloor: 0.120, minRtFloor: 0.055 },
  { level: 13, tier: 'stable', tierLabel: '稳定', shakeOptimization: true, deadzoneFloor: 0.140, minRtFloor: 0.065 },
  { level: 14, tier: 'stable', tierLabel: '稳定', shakeOptimization: true, deadzoneFloor: 0.160, minRtFloor: 0.075 },
  { level: 15, tier: 'stable', tierLabel: '稳定', shakeOptimization: true, deadzoneFloor: 0.180, minRtFloor: 0.080 },
];

export const RT_STABILITY_TIER_GUIDE = [
  {
    tier: 'extreme',
    range: '1 ~ 5 档',
    label: '极限',
    shakeText: '防抖关',
    deadzoneRange: '0.02 ~ 0.04mm',
    rtRange: '0.005 ~ 0.015mm',
    summary: '最低触发门槛与最快急停响应，适合桌面稳固的高精度竞技环境',
  },
  {
    tier: 'balanced',
    range: '6 ~ 10 档',
    label: '平衡',
    shakeText: '防抖开',
    deadzoneRange: '0.05 ~ 0.09mm',
    rtRange: '0.020 ~ 0.040mm',
    summary: '兼顾跟手度与抗微抖能力，日常 FPS / 音游推荐默认区间',
  },
  {
    tier: 'stable',
    range: '11 ~ 15 档',
    label: '稳定',
    shakeText: '防抖开',
    deadzoneRange: '0.10 ~ 0.18mm',
    rtRange: '0.045 ~ 0.080mm',
    summary: '强效抑制重拍桌面振动、轴心晃动与搭手误触/断触',
  },
];

export function clampRtStabilityLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n)) return 5;
  return Math.max(1, Math.min(15, n));
}

export function resolveRtStabilityPreset(level = 5) {
  const clamped = clampRtStabilityLevel(level);
  return { ...RT_STABILITY_TABLE[clamped - 1] };
}
