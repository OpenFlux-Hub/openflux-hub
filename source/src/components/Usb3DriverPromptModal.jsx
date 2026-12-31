import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

/**
 * 星闪 USB 3.0 / 高回报率专用驱动提示模态弹窗
 * 当检测到 USB 3.0 设备或 16K/32K 高回报率设备首次插入时弹出驱动安装提示
 */
export default function Usb3DriverPromptModal({
  isOpen,
  onClose,
  onNeverRemind,
  onDownload
}) {
  const { t } = useI18n();

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      hideHeader
      size="sm"
      ariaLabel={t('usb3Prompt.title', '驱动安装提示')}
      aria-labelledby="usb3-prompt-title"
      className="max-w-[500px] z-[100]"
      bodyClassName="p-6"
    >
      {/* 头部标题与关闭按钮 */}
      <div className="flex items-center justify-between pb-3.5 border-b border-[var(--border-hairline,var(--border-color))]">
        <div className="flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" strokeWidth={1.75} />
          <h3 id="usb3-prompt-title" className="text-sm font-semibold text-[var(--text-primary)]">
            {t('usb3Prompt.title', '驱动安装提示')}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
          style={{ borderRadius: 'var(--radius-control, 10px)' }}
          aria-label={t('common.close', '关闭')}
          title={t('common.close', '关闭')}
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* 提示正文 */}
      <div className="py-4 space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        <p>
          {t('usb3Prompt.desc', '检测到您的设备支持超高回报率硬件方案。若要开启 16KHz 或 32KHz 极速回报率，请安装星闪专用 USB 3.0 驱动，并使用原装或高品质 USB 3.0 数据线。安装后请重新插拔设备即可自动生效。')}
        </p>
        <div className="px-3 py-2 rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-primary)] font-medium">
          本地已内置封装星闪驱动包 <span className="font-mono font-semibold text-[var(--accent-color)]">EnhanceHidUSB_V140.exe</span>，点击下方按钮即可直接启动安装。
        </div>
      </div>

      {/* 底部按钮栏 */}
      <div className="pt-2 flex items-center justify-end gap-2.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={onNeverRemind}
        >
          {t('usb3Prompt.neverRemind', '不再提醒')}
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={onDownload}
        >
          {t('usb3Prompt.downloadBtn', '立即安装星闪 16K/32K 驱动')}
        </Button>
      </div>
    </Modal>
  );
}
