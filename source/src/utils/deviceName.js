// 硬件真实设备名称解析工具 (确保设备主页与主界面优先展示从硬件真实读取到的名称，不被数据库预设覆盖)

const GENERIC_PLACEHOLDERS = new Set([
  '客制化方案键盘',
  '客制化方案',
  '星闪悦动方案键盘',
  '星闪方案键盘',
  '星闪 v3 方案键盘',
  '星闪客制化磁轴键盘',
  '通用客制化磁轴键盘',
  '星闪通用键盘',
  '星闪键盘',
  'custom_kb',
  'custom_kb_v3',
  '未知设备',
  '未知外设',
  '键盘',
]);

export function cleanHardwareString(val) {
  if (val === undefined || val === null) return '';
  return String(val).replace(/\0/g, '').trim();
}

export function isGenericDevicePlaceholder(name) {
  const cleaned = cleanHardwareString(name);
  if (!cleaned) return true;
  if (GENERIC_PLACEHOLDERS.has(cleaned.toLowerCase())) return true;
  if (/^未录入键盘/i.test(cleaned)) return true;
  if (/^外设设备\s*#/i.test(cleaned)) return true;
  if (/^Device\s*#/i.test(cleaned)) return true;
  return false;
}

/**
 * 仅从真实硬件来源解析设备名称 (hardwareInfo / USB HIDDevice productName)，
 * 绝不返回数据库预设名称或通用占位名称；读不到时返回 ''。
 */
export function resolveHardwareNameOnly({ hardwareInfo = null, device = null, hidDevice = null } = {}) {
  const hasExplicitUsbField = Boolean(
    device && typeof device === 'object' && ('usbProductName' in device || 'hardwareName' in device)
  );
  const candidates = [
    hardwareInfo?.name,
    hardwareInfo?.model,
    hardwareInfo?.deviceName,
    hardwareInfo?.productName,
    device?.hardwareName,
    device?.usbProductName,
    hidDevice?.productName,
    hasExplicitUsbField ? '' : device?.productName,
  ];
  for (const raw of candidates) {
    const cleaned = cleanHardwareString(raw);
    if (cleaned && !isGenericDevicePlaceholder(cleaned)) {
      return cleaned;
    }
  }
  return '';
}

/**
 * 解析设备展示名称：
 * 1. 优先返回真实硬件读取名称 (`resolveHardwareNameOnly`)，原样保留，不被预设库覆盖；
 * 2. 仅当硬件无有效名称可读时，按档案优先级回落。
 */
export function resolveHardwareDeviceName({
  hardwareInfo = null,
  device = null,
  hidDevice = null,
  profile = null,
  matchedProduct = null,
  fallback = '客制化方案键盘',
} = {}) {
  const hwName = resolveHardwareNameOnly({ hardwareInfo, device, hidDevice });
  if (hwName) return hwName;

  if (profile?.isManualOverridden && cleanHardwareString(profile?.name)) {
    return cleanHardwareString(profile.name);
  }
  if (cleanHardwareString(matchedProduct?.name)) {
    return cleanHardwareString(matchedProduct.name);
  }
  const profName = cleanHardwareString(profile?.name);
  if (profName && !isGenericDevicePlaceholder(profName) && !profName.includes('通用') && !profName.includes('星闪通用')) {
    return profName;
  }
  const profModel = cleanHardwareString(profile?.model);
  if (profModel && !isGenericDevicePlaceholder(profModel)) {
    return profModel;
  }
  const profShort = cleanHardwareString(profile?.shortName);
  if (profShort && !isGenericDevicePlaceholder(profShort)) {
    return profShort;
  }
  return fallback;
}

/**
 * 解析主页设备卡片标题 (`<h3>`)：
 * 若能从硬件读取到真实名称，原样展示该硬件名称；否则回落档案型号名。
 */
export function resolveHomeCardModelName(dev, { hardwareInfo = null, activeDevice = null, language = 'zh-CN', index = 0 } = {}) {
  if (!dev) return language?.startsWith('en') ? `Device #${index + 1}` : `外设设备 #${index + 1}`;

  const isThisActive = Boolean(
    activeDevice && (
      dev === activeDevice ||
      dev.hidDevice === activeDevice ||
      (dev.vendorId != null && dev.productId != null && dev.vendorId === activeDevice.vendorId && dev.productId === activeDevice.productId) ||
      (dev.id && activeDevice.id && dev.id === activeDevice.id)
    )
  );

  const hwName = resolveHardwareNameOnly({
    hardwareInfo: isThisActive ? (hardwareInfo || dev.hardwareInfo) : dev.hardwareInfo,
    device: dev,
    hidDevice: dev.hidDevice,
  });

  if (hwName) {
    return hwName;
  }

  return (
    cleanHardwareString(dev.model) ||
    cleanHardwareString(dev.profile?.model) ||
    cleanHardwareString(dev.shortName) ||
    cleanHardwareString(dev.profile?.shortName) ||
    cleanHardwareString(dev.displayName) ||
    cleanHardwareString(dev.profile?.name) ||
    (language?.startsWith('en') ? `Device #${index + 1}` : `外设设备 #${index + 1}`)
  );
}
