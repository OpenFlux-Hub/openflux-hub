// 轴体硬件电气参数门禁校验工具 (严禁在缺少官方标定参数时盲写推测的 id << 4 或 20000 系数至板载 Axis 分区)

function toStrictPositiveNumber(val) {
  if (
    val === null ||
    val === undefined ||
    typeof val === 'boolean' ||
    Array.isArray(val) ||
    typeof val === 'object'
  ) {
    return NaN;
  }
  if (typeof val === 'string' && val.trim() === '') {
    return NaN;
  }
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : NaN;
}

/**
 * 校验轴体是否包含有效且经过标定的官方硬件写入参数 (axisV2Id 与 axisCoefficient)。
 * @param {object|null|undefined} axis
 * @returns {{ valid: boolean, missingFields: string[], reason?: string, params?: { axis: number, axisV2Id: number, axisRangeMax: number, axisCoefficient: number } }}
 */
export function validateAxisHardwareParams(axis) {
  if (!axis || typeof axis !== 'object' || Array.isArray(axis)) {
    return {
      valid: false,
      missingFields: ['axisV2Id', 'axisCoefficient'],
      reason: 'axis_object_missing',
    };
  }

  const axisV2Id = toStrictPositiveNumber(axis.axisV2Id);
  const axisCoefficient = toStrictPositiveNumber(axis.axisCoefficient);
  const missingFields = [];

  if (!Number.isFinite(axisV2Id) || axisV2Id <= 0) {
    missingFields.push('axisV2Id');
  }
  if (!Number.isFinite(axisCoefficient) || axisCoefficient <= 0) {
    missingFields.push('axisCoefficient');
  }

  if (missingFields.length > 0) {
    return {
      valid: false,
      missingFields,
      reason: `missing_or_invalid_${missingFields.join('_')}`,
    };
  }

  const safeTravel = Number(axis.maxTravel || axis.travel || 3.5);
  const rawHwAxisId = Number(axis.hardwareAxisId);
  const rawId = Number(axis.id);
  const hwAxisId = (Number.isFinite(rawHwAxisId) && rawHwAxisId > 0)
    ? rawHwAxisId
    : ((Number.isFinite(rawId) && rawId > 0 && rawId <= 255) ? rawId : 0);

  const rawRangeMax = Number(axis.axisRangeMax);
  const axisRangeMax = (Number.isFinite(rawRangeMax) && rawRangeMax > 0)
    ? rawRangeMax
    : Math.round((Number.isFinite(safeTravel) && safeTravel > 0 ? safeTravel : 3.5) * 1000);

  return {
    valid: true,
    missingFields: [],
    params: {
      axis: hwAxisId,
      axisV2Id,
      axisRangeMax,
      axisCoefficient,
    },
  };
}
