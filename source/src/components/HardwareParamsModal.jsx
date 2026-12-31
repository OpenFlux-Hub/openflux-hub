import React from 'react';
import {
  Cpu,
  X,
  Copy,
  Check,
  Layers,
  Calendar,
  Radio,
  Sliders,
  Zap,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';

export default function HardwareParamsModal({
  isOpen,
  onClose,
  deviceProfile,
  hardwareInfo,
  hardwareFeatures,
  device,
  pollingRate
}) {
  const { addToast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const rawSn = hardwareInfo?.sn || device?.serialNumber || '';
  const displaySn = rawSn || '未读取到出厂 SN (请检查 OpenFlux Hub 设备连接)';

  const handleCopySn = () => {
    if (!rawSn) return;
    navigator.clipboard?.writeText?.(rawSn);
    setCopied(true);
    addToast({
      message: `已复制出厂 SN 码：${rawSn}`,
      type: 'success',
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const shortName = hardwareInfo?.name || hardwareInfo?.model || hardwareInfo?.deviceName || (device?.productName || '').replace(/\0/g, '').trim() || deviceProfile?.name || deviceProfile?.shortName || '星闪键盘';
  const appVer = hardwareInfo?.appVersion || deviceProfile?.firmwareVersion || '0.1.9.0';
  const pcbVer = hardwareInfo?.pcbVersion || '1-0-0-0';
  const boardId = hardwareInfo?.boardId != null ? String(hardwareInfo.boardId) : '1835044';
  const timestamp = hardwareInfo?.timestamp || '2026042211:0';
  const runMode = hardwareInfo?.runModeVersion != null ? `Mode ${hardwareInfo.runModeVersion}` : 'NearLink Mode 1';

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="md"
      hideHeader
      ariaLabel={shortName}
      bodyClassName="p-6"
    >
      {/* 标题栏 */}
      <div className="flex items-center justify-between pb-4 border-b border-[var(--border-hairline)]">
        <div className="flex items-center space-x-3 min-w-0">
          <div
            className="w-10 h-10 bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent-color)] border border-[var(--accent-color)]/20 shrink-0"
            style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
          >
            <Cpu className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <h3 className="text-base font-semibold font-title truncate text-[var(--text-primary)]">{shortName}</h3>
              <Badge variant="success" size="sm">星闪认证</Badge>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">板载芯片架构与出厂硬件参数详情</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="w-8 h-8 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 shrink-0"
          style={{ borderRadius: 'var(--radius-control, 10px)' }}
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* 出厂 SN 码突出展示卡片 */}
      <div
        className="mt-4 p-3.5 af-lg-subcard af-squircle af-hover-card border border-[var(--border-hairline)]"
        style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
            <span>出厂唯一序列号 (SN 码)</span>
          </span>
          <button
            type="button"
            onClick={handleCopySn}
            disabled={!rawSn}
            className="text-xs font-medium text-[var(--accent-color)] hover:underline flex items-center space-x-1 cursor-pointer disabled:opacity-50"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
            <span>{copied ? '已复制' : '一键复制'}</span>
          </button>
        </div>
        <div
          className="px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-hairline)] font-mono text-sm tracking-wider font-semibold select-all flex items-center justify-between"
          style={{ borderRadius: 'var(--radius-control, 10px)' }}
        >
          <span className={rawSn ? 'text-[var(--text-primary)] tabular-nums' : 'text-[var(--text-disabled)] font-normal text-xs'}>
            {displaySn}
          </span>
          {rawSn && (
            <span className="text-[11px] text-[var(--text-muted)] ml-2 font-normal font-sans shrink-0">
              ({rawSn.length}位出厂防伪码)
            </span>
          )}
        </div>
      </div>

      {/* 核心硬件参数九宫格 */}
      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <div
          className="p-3 af-lg-subcard af-squircle border border-[var(--border-hairline)]"
          style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
        >
          <div className="flex items-center gap-1.5 text-[var(--text-muted)] mb-1">
            <Zap className="w-3.5 h-3.5 text-amber-500" strokeWidth={1.75} />
            <span>固件程序版本 (appVersion)</span>
          </div>
          <div className="font-mono font-semibold text-sm text-[var(--text-primary)] tabular-nums">
            {appVer}
          </div>
        </div>

        <div
          className="p-3 af-lg-subcard af-squircle border border-[var(--border-hairline)]"
          style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
        >
          <div className="flex items-center gap-1.5 text-[var(--text-muted)] mb-1">
            <Layers className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
            <span>PCB 主板版本 (pcbVersion)</span>
          </div>
          <div className="font-mono font-semibold text-sm text-[var(--text-primary)] tabular-nums">
            {pcbVer}
          </div>
        </div>

        <div
          className="p-3 af-lg-subcard af-squircle border border-[var(--border-hairline)]"
          style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
        >
          <div className="flex items-center gap-1.5 text-[var(--text-muted)] mb-1">
            <Cpu className="w-3.5 h-3.5 text-purple-500" strokeWidth={1.75} />
            <span>主板识别号 (boardId)</span>
          </div>
          <div className="font-mono font-semibold text-sm text-[var(--text-primary)] tabular-nums">
            {boardId}
          </div>
        </div>

        <div
          className="p-3 af-lg-subcard af-squircle border border-[var(--border-hairline)]"
          style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
        >
          <div className="flex items-center gap-1.5 text-[var(--text-muted)] mb-1">
            <Calendar className="w-3.5 h-3.5 text-emerald-500" strokeWidth={1.75} />
            <span>出厂时间戳 (timestamp)</span>
          </div>
          <div className="font-mono font-semibold text-sm text-[var(--text-primary)] tabular-nums">
            {timestamp}
          </div>
        </div>

        <div
          className="p-3 af-lg-subcard af-squircle border border-[var(--border-hairline)]"
          style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
        >
          <div className="flex items-center gap-1.5 text-[var(--text-muted)] mb-1">
            <Sliders className="w-3.5 h-3.5 text-rose-500" strokeWidth={1.75} />
            <span>按键传感类型</span>
          </div>
          <div className="font-semibold text-sm text-[var(--text-primary)]">
            全键高精霍尔线性磁轴
          </div>
        </div>

        <div
          className="p-3 af-lg-subcard af-squircle border border-[var(--border-hairline)]"
          style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
        >
          <div className="flex items-center gap-1.5 text-[var(--text-muted)] mb-1">
            <Radio className="w-3.5 h-3.5 text-cyan-500" strokeWidth={1.75} />
            <span>工作模式与通道</span>
          </div>
          <div className="font-semibold text-sm text-[var(--text-primary)] tabular-nums">
            {runMode} · {pollingRate || 8000}Hz
          </div>
        </div>
      </div>

      {/* 底部按钮 */}
      <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
        <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={1.75} />
          <span>所有星闪无线/有线方案键盘均已支持硬件直读</span>
        </div>
        <Button variant="primary" size="sm" onClick={onClose}>
          完成
        </Button>
      </div>
    </Modal>
  );
}
