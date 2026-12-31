import React, { useState, useMemo, useContext } from 'react';
import { Search, CheckCircle2, ShieldCheck, X, Layers, Lock } from 'lucide-react';
import { useI18n, useToast, ThemeContext } from './LocalHostBridge.jsx';
import {
  MCHOSE_SWITCH_BRANDS,
  getMchoseSwitchCatalogView,
} from '../constants/mchoseSwitches.js';

function Switch3DIcon({ color = '#2962F4', size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <path d="M22 62L50 78L78 62L78 48L50 64L22 48Z" fill="#334155" />
      <path d="M22 62L50 78L50 64L22 48Z" fill="#1e293b" />
      <path d="M50 78L78 62L78 48L50 64Z" fill="#475569" />
      <path d="M26 46L50 58L74 46L68 32L50 24L32 32Z" fill="#94a3b8" fillOpacity="0.85" />
      <path d="M26 46L50 58L50 24L32 32Z" fill="#64748b" fillOpacity="0.9" />
      <path d="M50 58L74 46L68 32L50 24Z" fill="#cbd5e1" fillOpacity="0.85" />
      <rect x="44" y="10" width="12" height="24" rx="2" fill={color} />
      <rect x="38" y="16" width="24" height="12" rx="2" fill={color} />
      <rect x="47" y="12" width="6" height="8" rx="1" fill="rgb(255, 255, 255)" fillOpacity="0.5" />
    </svg>
  );
}

export default function MchoseSwitchTab({
  modelKey = 'gt75',
  selectedIndices = [],
  currentSwitchType = 0,
  isBusy = false,
  onSelectSwitch,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);

  const [activeBrand, setActiveBrand] = useState('firmware');
  const [searchQuery, setSearchQuery] = useState('');

  const allSwitches = useMemo(() => getMchoseSwitchCatalogView(modelKey), [modelKey]);

  const brandCounts = useMemo(() => {
    const map = { all: allSwitches.length, firmware: 0 };
    allSwitches.forEach((sw) => {
      if (sw.supportedByFirmware) map.firmware += 1;
      map[sw.brandId] = (map[sw.brandId] || 0) + 1;
    });
    return map;
  }, [allSwitches]);

  const filteredSwitches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSwitches.filter((sw) => {
      if (activeBrand === 'firmware' && !sw.supportedByFirmware) return false;
      if (activeBrand !== 'all' && activeBrand !== 'firmware' && sw.brandId !== activeBrand) {
        return false;
      }
      if (!q) return true;
      return (
        String(sw.name || '').toLowerCase().includes(q) ||
        String(sw.brand || '').toLowerCase().includes(q) ||
        String(sw.tag || '').toLowerCase().includes(q) ||
        String(sw.desc || '').toLowerCase().includes(q) ||
        String(sw.maxTravel || '').includes(q)
      );
    });
  }, [allSwitches, activeBrand, searchQuery]);

  const handleCardClick = (sw) => {
    if (!sw.supportedByFirmware || sw.switchType === null) {
      addToast({
        message: t(
          'mchose.switchCatalogBrowseOnlyToast',
          '该轴体为迈从通用磁轴库参数参考，当前 GT 75 固件仅支持写入原厂已标定轴体（默认 / 山海 / 极岳泰山）。'
        ),
        type: 'info',
      });
      return;
    }
    if (selectedIndices.length === 0) {
      addToast({
        message: t('mchose.selectKeysFirstTip', '请先在上方键盘选中需要更换轴体的按键！'),
        type: 'warning',
      });
      return;
    }
    onSelectSwitch?.(sw.switchType);
  };

  return (
    <div data-glass="panel" className="panel-operation panel-operation-bottom af-lg-panel flex-1">
      <div className="flex flex-1 min-h-0 gap-3 overflow-hidden">
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`w-[190px] shrink-0 flex flex-col justify-between p-2.5 ${
            isLg3
              ? 'lg3-inset-card'
              : 'af-lg-card rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]'
          }`}
        >
          <div className="space-y-1 overflow-y-auto custom-scrollbar pr-0.5">
            <div className="px-2 py-1 text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--accent-color)]" />
              <span>{t('mchose.switchBrandTitle', '迈从轴体分类')}</span>
            </div>
            {MCHOSE_SWITCH_BRANDS.map((b) => {
              const count = brandCounts[b.id] || 0;
              const isAct = activeBrand === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveBrand(b.id)}
                  className={`af-press w-full px-2.5 py-1.5 text-xs rounded-[var(--radius-control-inner,8px)] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isAct
                      ? 'bg-[var(--accent-color)] text-[var(--accent-text)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]'
                  }`}
                >
                  <span className="truncate">{b.label}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                      isAct
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-2 pt-2 border-t border-[var(--border-hairline)] px-1.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('mchose.mchoseSwitchLibrary', '迈从专属轴体库')}</span>
            </div>
            <p className="text-[10.5px] leading-snug text-[var(--text-muted)]">
              {t('mchose.switchIsoHint', '源自迈从独立磁通曲线库，提供原厂轴体精准行程校准。')}
            </p>
          </div>
        </div>

        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`flex-1 min-w-0 flex flex-col p-3 overflow-hidden ${
            isLg3
              ? 'lg3-inset-card'
              : 'af-lg-card rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]'
          }`}
        >
          <div className="flex items-center justify-between gap-3 mb-2.5 shrink-0 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-[360px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('mchose.searchSwitchPlaceholder', '搜索轴体名称、品牌、标签、行程...')}
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-disabled)] outline-none focus:border-[var(--accent-color)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label={t('common.clearSearch', '清空搜索')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--text-secondary)]">
                {t('mchose.switchApplyTarget', '分配目标:')}
              </span>
              <span className="font-mono font-bold px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-color)]">
                {t('common.keysSelected', { count: selectedIndices.length })}
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
            {filteredSwitches.length === 0 ? (
              <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-xs text-[var(--text-muted)]">
                {t('mchose.noSwitchFound', '未找到匹配的迈从磁轴')}
              </div>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-2.5 pb-1">
                {filteredSwitches.map((sw) => {
                  const isActive =
                    sw.supportedByFirmware && Number(sw.switchType) === Number(currentSwitchType);
                  const isWritable = Boolean(sw.supportedByFirmware);

                  return (
                    <button
                      key={sw.key}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCardClick(sw)}
                      className={`af-press p-2.5 rounded-[var(--radius-control)] border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                        isActive
                          ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent-color)]/35'
                          : isWritable
                            ? 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)]/50'
                            : 'border-[var(--border-hairline)]/70 bg-[var(--surface-elevated)]/40 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Switch3DIcon color={sw.color || '#2962F4'} size={28} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                              {sw.name}
                            </div>
                            <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                              {sw.brand}
                            </div>
                          </div>
                        </div>

                        {isActive ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--accent-color)] shrink-0" />
                        ) : isWritable ? (
                          <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                            {t('mchose.fwSupportedBadge', '原厂支持')}
                          </span>
                        ) : (
                          <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] font-medium shrink-0 inline-flex items-center gap-0.5">
                            <Lock className="w-2.5 h-2.5" />
                            {t('mchose.catalogRefBadge', '参考')}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-[var(--border-hairline)] text-[10px] font-mono tabular-nums">
                        <div>
                          <div className="text-[var(--text-disabled)]">初始</div>
                          <div className="font-semibold text-[var(--text-primary)]">
                            {sw.initialForce}gf
                          </div>
                        </div>
                        <div>
                          <div className="text-[var(--text-disabled)]">触底</div>
                          <div className="font-semibold text-[var(--text-primary)]">
                            {sw.bottomForce}gf
                          </div>
                        </div>
                        <div>
                          <div className="text-[var(--text-disabled)]">总行程</div>
                          <div className="font-semibold text-[var(--text-primary)]">
                            {Number(sw.maxTravel || 3.4).toFixed(1)}mm
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
