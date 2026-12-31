import React, { useState, useEffect } from 'react';
import { ShieldCheck, AlertTriangle, LogOut, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

export default function DisclaimerModal({
  isOpen,
  version = '1.1.6',
  isBeta = false,
  onAccept,
  onDecline
}) {
  const { t } = useI18n();
  const [isChecked, setIsChecked] = useState(false);

  // 严格防绕过：阻断 ESC 键退出弹窗
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="disclaimer-modal-title"
      className="af-modal-backdrop fixed inset-0 z-[9999] flex items-center justify-center p-4 select-none"
      style={{
        backgroundColor: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.72))',
        backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
        WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
      }}
      onClick={(e) => {
        // 禁止点击遮罩层关闭
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        className={`af-modal-card af-modal-enter af-lg-panel af-squircle w-full max-w-xl max-h-[90vh] flex flex-col bg-[var(--surface-glass-modal,var(--surface-glass-card))] border shadow-2xl overflow-hidden transition-colors duration-200 ${
          isBeta
            ? 'border-rose-500/40'
            : 'border-[var(--border-hairline,var(--border-color))]'
        }`}
        style={{
          borderRadius: 'var(--comp-modal-radius, var(--radius-panel, 24px))',
          '--squircle-radius': 'var(--comp-modal-radius, var(--radius-panel, 24px))',
          backdropFilter: 'var(--glass-backdrop, none)',
          WebkitBackdropFilter: 'var(--glass-backdrop, none)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部标题栏（禁止显示关闭 X 按钮） */}
        <div className={`p-5 pb-4 border-b flex items-start space-x-3.5 ${
          isBeta
            ? 'border-rose-500/20 bg-rose-500/5'
            : 'border-[var(--border-hairline,var(--border-color))] bg-[var(--accent-soft)]'
        }`}>
          <div
            className={`w-11 h-11 flex items-center justify-center shrink-0 border mt-0.5 ${
              isBeta
                ? 'bg-rose-500/15 border-rose-500/30 text-rose-500'
                : 'bg-[var(--accent-soft)] border-[var(--accent-color)]/25 text-[var(--accent-color)]'
            }`}
            style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
          >
            {isBeta ? (
              <AlertTriangle className="w-6 h-6" strokeWidth={1.75} />
            ) : (
              <ShieldCheck className="w-6 h-6" strokeWidth={1.75} />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2 flex-wrap">
              <h2
                id="disclaimer-modal-title"
                className={`text-base sm:text-lg font-semibold tracking-tight leading-tight ${
                  isBeta ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-primary)]'
                }`}
              >
                {isBeta
                  ? t('disclaimerModal.betaTitle', '重要警示：欢迎使用 Beta 超前开发测试版')
                  : t('disclaimerModal.stableTitle', '欢迎使用：使用前重要须知与免责声明')}
              </h2>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 font-semibold border tabular-nums ${
                  isBeta
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/35'
                    : 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/30'
                }`}
                style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
              >
                v{version} {isBeta ? 'Beta' : 'Release'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1 font-medium leading-relaxed">
              {isBeta
                ? t('disclaimerModal.betaSubtitle', '当前版本为超前测试构建，请仔细阅读以下风险须知与免责声明后慎重使用')
                : t('disclaimerModal.stableSubtitle', '首次启动当前版本，请仔细阅读以下说明后继续使用')}
            </p>
          </div>
        </div>

        {/* 滚动内容区 */}
        <div className="p-5 overflow-y-auto overscroll-contain space-y-3.5 custom-scrollbar text-xs leading-relaxed text-[var(--text-secondary)]">
          {isBeta ? (
            /* =================== 【形态 B：Beta 测试版文案】 =================== */
            <div
              className="p-4 bg-rose-500/10 border border-rose-500/25 space-y-3"
              style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
            >
              {/* 1. 独立开发与非官方声明（合并原第4条） */}
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                <div>
                  <h4 className="font-bold text-[var(--text-primary)] text-xs">
                    {t('disclaimerModal.betaItem1Title', '独立开发与非官方声明')}
                  </h4>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {t('disclaimerModal.betaItem1Desc', '本项目为个人与社区独立开源项目，仅基于公开协议与技术文档进行学习与研究，与任何外设品牌厂商及其官方驱动均无任何隶属、合作或授权关系；本软件仅支持已适配协议或已安装对应社区扩展包的外设硬件。Beta 版本属于超前开发测试版本，包含正在实验中的最新特性与激进改动，可能存在未捕获的 Bug、偶发性崩溃或配置重置。')}
                    <strong className="text-rose-600 dark:text-rose-400 ml-1 font-bold">
                      {t('disclaimerModal.betaItem1Strong', '如您追求日常稳定或有所担心，请勿使用或更新 Beta 版本。')}
                    </strong>
                  </p>
                </div>
              </div>

              {/* 2. 底层协议与硬件异常风险 */}
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                <div>
                  <h4 className="font-bold text-[var(--text-primary)] text-xs">
                    {t('disclaimerModal.betaItem2Title', '底层协议与硬件异常风险')}
                  </h4>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {t('disclaimerModal.betaItem2Desc1', '测试版包含实验性的底层通信与固件同步协议，在特定环境下')}
                    <strong className="text-rose-600 dark:text-rose-400 font-bold">
                      {t('disclaimerModal.betaItem2Strong', '有可能引起软件故障或硬件设备运行异常（如偶发断联、按键触发异常、参数失灵等）')}
                    </strong>
                    {t('disclaimerModal.betaItem2Desc2', '，不建议在重要竞技比赛或关键工作场景中使用。')}
                  </p>
                </div>
              </div>

              {/* 3. 免责声明与回退说明 */}
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                <div>
                  <h4 className="font-bold text-[var(--text-primary)] text-xs">
                    {t('disclaimerModal.betaItem3Title', '免责声明与回退说明')}
                  </h4>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {t('disclaimerModal.betaItem3Desc', 'Beta 渠道仅跟随接收后续测试版的递进更新，无法直接在软件内无损降级回旧正式版（若需退回请完全卸载当前驱动后重新安装正式版安装包）。')}
                    <strong className="text-rose-600 dark:text-rose-400 font-bold ml-1">
                      {t('disclaimerModal.betaItem3Strong', '本软件不作任何绝对稳定性担保，继续使用即代表您自愿承担一切测试风险，因使用 Beta 版本引起的任何软件异常、数据丢失或设备损坏均与开发者无关。')}
                    </strong>
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* =================== 【形态 A：正式版（Stable）文案】 =================== */
            <div
              className="p-4 bg-[var(--accent-soft)] border border-[var(--accent-color)]/20 space-y-3"
              style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
            >
              {/* 1. 独立开发与非官方声明 */}
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">1</span>
                <div>
                  <h4 className="font-semibold text-[var(--text-primary)] text-xs">
                    {t('disclaimerModal.stableItem1Title', '独立开发与非官方声明')}
                  </h4>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {t('disclaimerModal.stableItem1Desc', '本项目为个人与社区独立开源项目，仅基于公开协议与技术文档进行学习与研究，与任何外设品牌厂商及其官方驱动均无任何隶属、合作或授权关系；本软件仅支持已适配协议或已安装对应社区扩展包的外设硬件。受限于不同电脑系统环境与硬件批次差异，软件运行可能存在偶发性兼容问题。')}
                  </p>
                </div>
              </div>

              {/* 2. 参数调节与操作提示 */}
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">2</span>
                <div>
                  <h4 className="font-semibold text-[var(--text-primary)] text-xs">
                    {t('disclaimerModal.stableItem2Title', '参数调节与操作提示')}
                  </h4>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {t('disclaimerModal.stableItem2Desc', '在修改高级键位参数、灵敏度行程或进行固件相关操作时，请保持设备连接稳定，避免在数据同步过程中拔插数据线或强制关闭软件。')}
                  </p>
                </div>
              </div>

              {/* 3. 免责声明 */}
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">3</span>
                <div>
                  <h4 className="font-semibold text-[var(--text-primary)] text-xs">
                    {t('disclaimerModal.stableItem3Title', '免责声明')}
                  </h4>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {t('disclaimerModal.stableItem3Desc', '本软件不作任何绝对稳定性担保。使用本软件纯属个人自愿行为，期间若产生任何软件异常、配置丢失或硬件设备损坏，均由用户自行承担，与开发者无关。')}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 底部交互区：强制勾选解锁 + 双按钮 */}
        <div className={`p-4 sm:p-5 border-t space-y-3.5 bg-transparent ${
          isBeta ? 'border-rose-500/20' : 'border-[var(--border-hairline,var(--border-color))]'
        }`}>
          {/* 强制勾选框 */}
          <label className="flex items-start space-x-2.5 cursor-pointer select-none group px-1">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={(e) => setIsChecked(e.target.checked)}
              className={`mt-0.5 w-4 h-4 rounded cursor-pointer shrink-0 transition-colors ${
                isBeta
                  ? 'border-rose-400/50 text-rose-600 focus:ring-rose-500/20 accent-rose-600'
                  : 'border-[var(--accent-color)]/50 text-[var(--accent-color)] focus:ring-[var(--accent-color)]/20 accent-[var(--accent-color)]'
              }`}
            />
            <span className={`text-xs font-semibold leading-relaxed transition-colors ${
              isChecked
                ? (isBeta ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--accent-color)]')
                : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
            }`}>
              {isBeta
                ? t('disclaimerModal.betaAgree', '我已了解 Beta 超前开发版的相关风险，知晓若产生软件异常或设备损坏与开发者无关')
                : t('disclaimerModal.stableAgree', '我已阅读上述使用须知，知晓相关风险并同意免责声明（若产生设备异常或损坏与开发者无关）')}
            </span>
          </label>

          {/* 底部按钮栏 */}
          <div className="flex items-center justify-between gap-3 pt-1">
            {/* 左侧：拒绝并退出软件 */}
            <button
              type="button"
              onClick={onDecline}
              className="px-4 py-2.5 border border-[var(--border-hairline,var(--border-color))] bg-[var(--surface-card,var(--bg-secondary))] hover:bg-rose-500/10 hover:border-rose-500/30 hover:text-rose-500 text-xs font-semibold text-[var(--text-secondary)] transition-colors cursor-pointer flex items-center space-x-1.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
              title={t('disclaimerModal.declineTip', '拒绝免责条款并立即关闭应用')}
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{t('disclaimerModal.btnDecline', '拒绝并退出软件')}</span>
            </button>

            {/* 右侧：同意并继续（未勾选时禁用） */}
            <button
              type="button"
              disabled={!isChecked}
              onClick={() => {
                if (isChecked && onAccept) {
                  onAccept();
                }
              }}
              className={`px-5 py-2.5 text-xs font-semibold transition-colors flex items-center space-x-1.5 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
                !isChecked
                  ? 'opacity-40 cursor-not-allowed bg-[var(--surface-elevated)] text-[var(--text-disabled)] border border-[var(--border-hairline,var(--border-color))]'
                  : isBeta
                  ? 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white cursor-pointer shadow-sm'
                  : 'bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] cursor-pointer shadow-sm'
              }`}
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
              <span>
                {isBeta
                  ? t('disclaimerModal.btnBetaAccept', '已知晓风险，同意并继续')
                  : t('disclaimerModal.btnStableAccept', '同意并继续')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
