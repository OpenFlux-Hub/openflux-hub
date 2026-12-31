import React from 'react';
import { Check, Space as SpaceIcon, SplitSquareHorizontal, Info, ChevronLeft, Ban } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

/**
 * 空格布局子页（仅分裂空格机型，如 Su66 Max 66 配列）
 *
 * 硬件事实：这类键盘的物理空格在矩阵里占 3 个独立电气位（列 4 / 6 / 8），
 *   · 「拆分」模式下 UI 画 3 个空格，各自绑定一个电气位，可分别设行程 / RT；
 *   · 「标准」模式下 UI 合成 1 个整空格，写入时同时覆盖 3 个电气位。
 * 两种模式共用同一套 66 个矩阵序号，切换后按键映射立即重算，不会错位。
 */
export default function SpaceLayoutTab({ spaceMode = 'split', segments = 3, onChangeSpaceMode, onBack, supported = true }) {
  const { t } = useI18n();
  const isSplit = spaceMode !== 'standard';
  const safeSegments = Number(segments) >= 2 ? Math.min(5, Math.round(Number(segments))) : 3;
  const isTwoSeg = safeSegments === 2;

  const OptionCard = ({ active, onClick, title, desc, preview, icon: Icon }) => (
    <button
      type="button"
      onClick={onClick}
      className={`relative af-lg-card af-lg-interactive flex flex-col items-stretch gap-3 p-4 rounded-[var(--radius-card)] border transition-[background-color,border-color,color] duration-150 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/45 ${
        active
          ? 'border-[var(--accent-color)] !bg-[var(--accent-soft)]'
          : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45'
      }`}
    >
      {active && (
        <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-[var(--radius-pill)] bg-[var(--accent-color)] text-[var(--accent-text)] flex items-center justify-center">
          <Check className="w-3 h-3" strokeWidth={2} />
        </span>
      )}

      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 ${active ? 'text-[var(--accent-color)]' : 'text-[var(--text-secondary)]'}`} strokeWidth={1.75} />
        <span className={`text-[13px] font-semibold ${active ? 'text-[var(--accent-color)]' : 'text-[var(--text-primary)]'}`}>
          {title}
        </span>
      </div>

      {/* 空格预览条 */}
      <div className="flex items-center justify-center gap-1.5 h-12 px-1">
        {preview}
      </div>

      <p className="text-[11px] text-[var(--text-secondary)] leading-snug">{desc}</p>
    </button>
  );

  const barCls = (active) =>
    `h-7 rounded-[var(--radius-keycap)] border ${active
      ? 'bg-[var(--accent-color)]/18 border-[var(--accent-color)]/60'
      : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'}`;

  // 统一的返回按钮（与「高级设置 / 死区设置」里的「设置」按钮同一套视觉语言）
  const backButton = (
    <button
      type="button"
      onClick={() => onBack?.()}
      className="af-press shrink-0 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-color)] px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)]/35 transition-[background-color,border-color,color] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/45"
      title={t('trigger.backToTrigger', '返回')}
    >
      <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
      <span>{t('trigger.backToTrigger', '返回')}</span>
    </button>
  );

  return (
    <div className="panel-operation af-lg-panel af-squircle panel-operation-bottom flex-1">
      <div className="flex flex-col h-full min-h-0">
        {/* 标题 + 返回 */}
        <div className="shrink-0 mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center">
              <SpaceIcon className="w-4 h-4 mr-1.5 text-[var(--accent-color)]" strokeWidth={1.75} />
              {t('trigger.spaceLayoutTitle', '空格布局')}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-medium leading-tight mt-0.5">
              {isTwoSeg
                ? t('trigger.spaceLayoutDesc2', '选择物理空格作为一个整体设置，还是按两段分裂空格分别设置')
                : t('trigger.spaceLayoutDesc', '选择物理空格作为一个整体设置，还是按三段分裂空格分别设置')}
            </p>
          </div>
          {backButton}
        </div>

        {/* 非分裂空格机型：给出明确说明（入口本身已隐藏，这里是深链接等异常入口的兜底） */}
        {!supported && (
          <div className="af-lg-inset flex flex-col items-center justify-center flex-1 gap-3 py-10 rounded-[var(--radius-card)]">
            <Ban className="w-7 h-7 text-[var(--text-muted)]" strokeWidth={1.75} />
            <p className="text-[13px] font-semibold text-[var(--text-secondary)]">
              {t('trigger.spaceLayoutUnsupported', '当前键盘不支持空格布局设置')}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] text-center leading-relaxed max-w-[360px]">
              {t('trigger.spaceLayoutUnsupportedDesc', '只有物理空格由多个独立电气位组成的机型（如 66 配列分裂空格键盘）才需要区分「整空格 / 拆分空格」。')}
            </p>
          </div>
        )}

        {/* 两个模式卡片（仅支持的机型渲染） */}
        {supported && (
        <>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 shrink-0">
          <OptionCard
            active={!isSplit}
            onClick={() => onChangeSpaceMode?.('standard')}
            icon={SpaceIcon}
            title={t('trigger.spaceWhole', '标准整空格')}
            desc={
              isTwoSeg
                ? t('trigger.spaceWhole2Desc', '整个空格作为 1 个按键统一设置行程与 RT；写入时自动覆盖全部 2 个电气位。')
                : t('trigger.spaceWholeDesc', '整个空格作为 1 个按键统一设置行程与 RT；写入时自动覆盖全部 3 个电气位。')
            }
            preview={<div className={`w-full ${barCls(!isSplit)}`} />}
          />

          <OptionCard
            active={isSplit}
            onClick={() => onChangeSpaceMode?.('split')}
            icon={SplitSquareHorizontal}
            title={t('trigger.spaceSplit', '拆分空格')}
            desc={
              isTwoSeg
                ? t('trigger.spaceSplit2Desc', '空格拆成 2 个独立按键（左 / 右），可分别设置行程与 RT，触发互不影响。')
                : t('trigger.spaceSplitDesc', '空格拆成 3 个独立按键（左 / 中 / 右），可分别设置行程与 RT，触发互不影响。')
            }
            preview={
              isTwoSeg ? (
                <>
                  <div className={`w-[calc(50%-3px)] ${barCls(isSplit)}`} />
                  <div className={`w-[calc(50%-3px)] ${barCls(isSplit)}`} />
                </>
              ) : safeSegments === 3 ? (
                <>
                  {/* 与 LAYOUT_66 实际比例一致：2.625U / 1U / 2.625U */}
                  <div className={`w-[calc(42%-3px)] ${barCls(isSplit)}`} />
                  <div className={`w-[calc(16%-3px)] ${barCls(isSplit)}`} />
                  <div className={`w-[calc(42%-3px)] ${barCls(isSplit)}`} />
                </>
              ) : (
                <>
                  {Array.from({ length: safeSegments }, (_, i) => (
                    <div key={i} className={`flex-1 ${barCls(isSplit)}`} />
                  ))}
                </>
              )
            }
          />
        </div>

        {/* 说明 */}
        <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
          <Info className="w-3.5 h-3.5 mt-0.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            {t('trigger.spaceLayoutHint', '切换后键盘上方的配列图会立即刷新，按键与硬件电气位重新一一对应；已保存的触发参数按电气位保留，不会丢失。')}
          </p>
        </div>
        </>
        )}

        <div className="flex-1" />
      </div>
    </div>
  );
}
