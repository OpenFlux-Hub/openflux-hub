import React, { useCallback, useMemo, useState } from 'react';
import {
  Cpu,
  Download,
  Gamepad2,
  Keyboard,
  Mouse,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { Button } from './ui/index.js';

function formatByteSize(sizeBytes) {
  const num = Number(sizeBytes);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num < 1024) return `${Math.round(num)} B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

function formatHexId(val) {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `0x${Math.trunc(val).toString(16).toUpperCase().padStart(4, '0')}`;
  }
  if (typeof val === 'string' && val.trim()) {
    return val.trim();
  }
  return null;
}

function resolveCategoryIcon(category) {
  if (category === 'keyboard') return Keyboard;
  if (category === 'mouse') return Mouse;
  if (category === 'pad') return Gamepad2;
  return Cpu;
}

function normalizeRecommendation(item, index) {
  const ext = item?.extension && typeof item.extension === 'object' ? item.extension : {};
  const extensionId =
    item?.extensionId || ext.id || item?.id || `ext-rec-${index}`;
  const extensionName =
    item?.extensionName || ext.name || item?.name || extensionId;
  const deviceLabel =
    item?.deviceLabel ||
    item?.matchedLabel ||
    item?.matchedHint?.label ||
    item?.modelName ||
    item?.deviceName ||
    item?.productName ||
    item?.hintLabel ||
    '已识别外设';
  const vendorLabel =
    item?.vendorLabel || ext.vendorLabel || item?.vendor || ext.vendor || '';
  const version = item?.version || ext.version || '';
  const sizeLabel =
    item?.sizeLabel ||
    ext.sizeLabel ||
    formatByteSize(item?.sizeBytes ?? ext.sizeBytes) ||
    '约 180 KB';
  const verified =
    item?.verified !== undefined
      ? Boolean(item.verified)
      : ext.verified !== undefined
      ? Boolean(ext.verified)
      : true;
  const category = item?.category || ext.category || 'keyboard';
  const vidHex = formatHexId(item?.vendorId ?? item?.matchedHint?.vendorId);
  const pidHex = formatHexId(item?.productId ?? item?.matchedHint?.productId);

  return {
    key: `${extensionId}:${vidHex || ''}:${pidHex || ''}:${index}`,
    extensionId,
    extensionName,
    deviceLabel,
    vendorLabel,
    version,
    sizeLabel,
    verified,
    category,
    vidPidText: vidHex && pidHex ? `${vidHex}:${pidHex}` : null,
    raw: item,
  };
}

function buildDetailTooltip(entry) {
  const parts = [entry.deviceLabel, entry.extensionName];
  if (entry.version) parts.push(`v${entry.version}`);
  if (entry.vidPidText) parts.push(entry.vidPidText);
  if (entry.sizeLabel) parts.push(entry.sizeLabel);
  if (entry.vendorLabel) parts.push(entry.vendorLabel);
  parts.push(entry.verified ? '官方已验签' : '社区第三方源');
  return parts.join(' · ');
}

/**
 * 首页未知外设云端索引命中推荐胶囊条（单行超紧凑悬浮玻璃设计，高度约 46px）
 *
 * 当首页检测到已插入但尚未安装驱动扩展的外设命中云端 `vidPidHints` 时展示。
 * `recommendations.length === 0` 时返回 `null`。
 */
export function ExtensionDiscoveryBanner({
  recommendations = [],
  onInstallOne,
  onOpenStore,
  onDismiss,
  variant = 'banner',
  className = '',
}) {
  const [installingMap, setInstallingMap] = useState({});

  const normalizedList = useMemo(() => {
    if (!Array.isArray(recommendations) || recommendations.length === 0) {
      return [];
    }
    return recommendations
      .filter((item) => item && typeof item === 'object')
      .map((item, idx) => normalizeRecommendation(item, idx));
  }, [recommendations]);

  const handleInstallClick = useCallback(
    async (entry) => {
      if (typeof onInstallOne !== 'function') return;
      const key = entry.extensionId;
      setInstallingMap((prev) => ({ ...prev, [key]: true }));
      try {
        await onInstallOne(entry.raw);
      } catch {
        // 错误提示交由宿主 Toast 统一展示，此处保持胶囊条稳定不崩溃
      } finally {
        setInstallingMap((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    },
    [onInstallOne]
  );

  if (normalizedList.length === 0) {
    return null;
  }

  if (variant === 'cards') {
    return (
      <section
        data-testid="extension-discovery-cards"
        aria-label="已检测到可适配新外设"
        className={`w-full space-y-2.5 text-[var(--text-primary)] ${className}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 h-5 inline-flex items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] shrink-0">
              <Sparkles className="w-3 h-3" strokeWidth={1.85} />
            </span>
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              检测到 {normalizedList.length} 款可适配外设
            </span>
            <span className="text-[11.5px] text-[var(--text-muted)] hidden sm:inline">
              按需一键装配驱动扩展，多台设备支持横向滑动
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {typeof onOpenStore === 'function' && (
              <button
                type="button"
                onClick={onOpenStore}
                className="af-press inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-pill,9999px)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] border border-transparent hover:border-[var(--border-hairline)] transition-colors cursor-pointer"
              >
                <Store className="w-3 h-3" strokeWidth={1.75} />
                <span>扩展仓库</span>
              </button>
            )}
            {typeof onDismiss === 'function' && (
              <button
                type="button"
                aria-label="忽略全部外设扩展推荐"
                onClick={() => onDismiss()}
                className="af-press inline-flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] transition-colors cursor-pointer"
                title="暂时忽略"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-stretch gap-3.5 overflow-x-auto pb-1 custom-scrollbar">
          {normalizedList.map((entry) => {
            const CatIcon = resolveCategoryIcon(entry.category);
            const isInstalling = Boolean(installingMap[entry.extensionId]);
            return (
              <article
                key={entry.key}
                data-testid={`discovery-card-${entry.extensionId}`}
                data-glass="panel"
                title={buildDetailTooltip(entry)}
                className="af-lg-card af-squircle af-studio-card min-w-[290px] flex-1 basis-[320px] rounded-[var(--radius-card,18px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-10 h-10 rounded-[11px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                    <CatIcon className="w-4.5 h-4.5" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                        {entry.deviceLabel}
                      </span>
                      {entry.verified ? (
                        <ShieldCheck
                          className="w-3.5 h-3.5 text-[#00A85E] dark:text-[#34D399] shrink-0"
                          strokeWidth={1.9}
                          aria-label="官方已验签"
                        />
                      ) : (
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FBBF24] shrink-0"
                          strokeWidth={1.9}
                          aria-label="社区第三方源"
                        />
                      )}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                      {entry.extensionName}
                      {entry.vidPidText ? ` · ${entry.vidPidText}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="primary"
                    size="sm"
                    loading={isInstalling}
                    disabled={typeof onInstallOne !== 'function'}
                    icon={<Download className="w-3.5 h-3.5" strokeWidth={1.85} />}
                    onClick={() => handleInstallClick(entry)}
                    className="!h-8 !px-3.5 !text-xs"
                  >
                    {isInstalling ? '安装中' : '安装'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="extension-discovery-banner"
      data-glass="panel"
      aria-label="外设扩展包安装推荐"
      className={`af-lg-card w-full relative flex items-center justify-between gap-2.5 px-3 py-1.5 min-h-[46px] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] ${className}`}
      style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
    >
      {/* 左侧：紧凑状态图标 + 发现计数 */}
      <div className="flex items-center gap-2 shrink-0 pl-0.5">
        <span
          className="w-6 h-6 inline-flex items-center justify-center shrink-0 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)]"
        >
          <Sparkles className="w-3.5 h-3.5" strokeWidth={1.85} />
        </span>
        <span className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
          发现 {normalizedList.length} 款新外设
        </span>
      </div>

      {/* 中间：横向紧凑设备芯片（型号 + 迷你安装按钮，细节收纳于 hover title） */}
      <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto py-0.5">
        {normalizedList.map((entry) => {
          const CategoryIcon = resolveCategoryIcon(entry.category);
          const isInstalling = Boolean(installingMap[entry.extensionId]);
          const detailTitle = buildDetailTooltip(entry);

          return (
            <div
              key={entry.key}
              data-testid={`discovery-item-${entry.extensionId}`}
              title={detailTitle}
              className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 shrink-0 bg-[var(--surface-glass-subcard,var(--surface-elevated))] border border-[var(--border-hairline)]"
              style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
            >
              <CategoryIcon
                className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0"
                strokeWidth={1.75}
              />
              <span className="text-xs font-medium text-[var(--text-primary)] max-w-[140px] truncate">
                {entry.deviceLabel}
              </span>
              {entry.verified ? (
                <ShieldCheck
                  className="w-3 h-3 text-[#00A85E] dark:text-[#34D399] shrink-0"
                  strokeWidth={2}
                  aria-label="官方已验签"
                />
              ) : (
                <ShieldAlert
                  className="w-3 h-3 text-[#D97706] dark:text-[#FBBF24] shrink-0"
                  strokeWidth={2}
                  aria-label="社区第三方源"
                />
              )}
              <Button
                size="sm"
                variant="primary"
                loading={isInstalling}
                icon={!isInstalling ? <Download className="w-3 h-3" strokeWidth={2} /> : undefined}
                onClick={() => handleInstallClick(entry)}
                aria-label={`一键安装 ${entry.deviceLabel}`}
                title={`一键安装 ${entry.extensionName}`}
                data-testid={`discovery-install-${entry.extensionId}`}
                className="!h-6 !px-2 !py-0 !text-[11px] !rounded-full"
              >
                {isInstalling ? '安装中' : '安装'}
              </Button>
            </div>
          );
        })}
      </div>

      {/* 右侧：极简商店入口 + 关闭图标 */}
      <div className="flex items-center gap-1 shrink-0">
        {typeof onOpenStore === 'function' && (
          <button
            type="button"
            onClick={() => onOpenStore()}
            title="查看扩展仓库"
            aria-label="查看扩展仓库"
            data-testid="discovery-open-store-btn"
            className="af-press inline-flex items-center gap-1 h-7 px-2.5 text-xs font-medium rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] border border-transparent hover:border-[var(--border-hairline)] transition-colors cursor-pointer"
          >
            <Store className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
            <span>商店</span>
          </button>
        )}
        {typeof onDismiss === 'function' && (
          <button
            type="button"
            onClick={() => onDismiss()}
            title="忽略"
            aria-label="忽略推荐"
            data-testid="discovery-dismiss-btn"
            className="af-press w-7 h-7 inline-flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.85} />
          </button>
        )}
      </div>
    </section>
  );
}

export default ExtensionDiscoveryBanner;
