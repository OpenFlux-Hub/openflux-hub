import React, { useEffect } from 'react';
import { DownloadCloud, ExternalLink, ShieldAlert, LogOut, Eye } from 'lucide-react';

/**
 * 不可跳过的强制更新阻断弹窗
 *
 * - 正式强制更新态 (isPreview = false)：无关闭按钮、点击遮罩无效、拦截 Escape，仅允许升级、打开手动下载页或退出软件。
 * - 开发者预览态 (isPreview = true)：保留顶部预览徽章与底部「退出预览」按钮，防止锁死开发者界面。
 */
export default function ForceUpdateModal({
  isOpen,
  isPreview = false,
  currentVersion = 'v1.3.0',
  targetVersion = 'v1.3.0',
  fileSize = '',
  changelog = '',
  downloadUrl = '',
  isDownloading = false,
  downloadProgress = 0,
  errorMessage = '',
  onStartUpdate,
  onOpenManualDownload,
  onExitApp,
  onClosePreview,
}) {
  useEffect(() => {
    if (!isOpen || isPreview) return undefined;
    const blockEscape = (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);
    return () => window.removeEventListener('keydown', blockEscape, true);
  }, [isOpen, isPreview]);

  if (!isOpen) return null;

  const normCurrent = currentVersion && !/^v|^beta/i.test(String(currentVersion))
    ? `v${currentVersion}`
    : String(currentVersion || 'v1.0.0');
  const normTarget = targetVersion && !/^v|^beta/i.test(String(targetVersion))
    ? `v${targetVersion}`
    : String(targetVersion || '最新版');

  return (
    <div
      data-testid="force-update-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-update-title"
      className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/55 backdrop-blur-md select-none"
    >
      <div
        data-glass="panel"
        className="af-lg-panel w-full max-w-[460px] rounded-[var(--radius-card,20px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-2xl overflow-hidden text-[var(--text-primary)]"
      >
        <div className="p-6 space-y-4">
          {/* 顶部图标与标题 */}
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-[var(--radius-control,12px)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/30 text-[var(--accent-color)] flex items-center justify-center shrink-0">
              <DownloadCloud className="w-5 h-5" strokeWidth={1.9} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="force-update-title" className="text-[16px] font-bold leading-snug">
                  需要更新至最新版本
                </h2>
                {isPreview && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border border-[var(--accent-color)]/40 bg-[var(--accent-soft)] text-[var(--accent-color)]">
                    <Eye className="w-3 h-3" />
                    开发者预览模式
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                检测到重要版本更新，当前旧版本已不再受支持，需完成升级后方可继续使用 OpenFlux Hub。
              </p>
            </div>
          </div>

          {/* 版本对比条 */}
          <div className="px-3.5 py-2.5 rounded-[var(--radius-control,12px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-[var(--text-muted)]">{normCurrent}</span>
              <span className="text-[var(--text-muted)]">-&gt;</span>
              <span className="px-2 py-0.5 rounded-md font-mono font-bold bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25">
                {normTarget}
              </span>
            </div>
            {fileSize ? (
              <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                {fileSize}
              </span>
            ) : null}
          </div>

          {/* 更新内容摘要 */}
          <div className="p-3.5 rounded-[var(--radius-control,12px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">更新内容与升级说明</div>
            <div className="max-h-[180px] overflow-y-auto custom-scrollbar pr-1 text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-line">
              {changelog || '本次更新包含关键兼容性修复与云端通道升级，请立即更新以确保正常使用。'}
            </div>
          </div>

          {/* 实时下载进度 */}
          {isDownloading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-secondary)]">
                <span>正在下载新版安装包...</span>
                <span>{Math.max(0, Math.min(100, Math.round(downloadProgress)))}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--border-hairline)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-color)] transition-[width] duration-200"
                  style={{ width: `${Math.max(0, Math.min(100, Number(downloadProgress) || 0))}%` }}
                />
              </div>
            </div>
          )}

          {/* 下载错误内联提示 */}
          {errorMessage && (
            <div className="px-3 py-2 rounded-[var(--radius-control,10px)] border border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[11.5px] flex items-start gap-2 leading-relaxed">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 主操作区 */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              data-testid="force-update-start-btn"
              disabled={isDownloading}
              onClick={onStartUpdate}
              className="af-press w-full h-10 px-4 rounded-[var(--radius-control,12px)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-[background-color,scale]"
            >
              <DownloadCloud className="w-4 h-4 shrink-0" />
              <span>
                {isDownloading
                  ? `正在下载 ${Math.max(0, Math.min(100, Math.round(downloadProgress)))}%`
                  : '立即下载并安装'}
              </span>
            </button>

            <button
              type="button"
              data-testid="force-update-manual-btn"
              onClick={() => onOpenManualDownload?.(downloadUrl)}
              className="af-press w-full h-9 px-3 rounded-[var(--radius-control,12px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>打开下载页手动安装</span>
            </button>
          </div>
        </div>

        {/* 底部辅助栏：仅退出软件（预览模式额外提供退出预览） */}
        <div className="px-6 py-3 border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60 flex items-center justify-between gap-2 text-[11.5px]">
          <button
            type="button"
            onClick={onExitApp}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>退出软件</span>
          </button>

          {isPreview ? (
            <button
              type="button"
              data-testid="force-update-exit-preview-btn"
              onClick={onClosePreview}
              className="px-2.5 py-1 rounded-[var(--radius-control-inner,8px)] border border-[var(--accent-color)]/40 bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold cursor-pointer"
            >
              退出预览
            </button>
          ) : (
            <span className="text-[var(--text-muted)]">完成更新后自动恢复使用</span>
          )}
        </div>
      </div>
    </div>
  );
}
