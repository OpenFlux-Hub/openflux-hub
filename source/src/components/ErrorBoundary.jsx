import React from 'react';
import { RotateCcw, AlertTriangle, Home, FolderOpen, Copy, Check } from 'lucide-react';
import { isChunkLoadError } from '../utils/lazyRetry.js';

/**
 * OpenFlux Hub 全局与模块级错误边界守护组件
 * 彻底防止任何未捕获组件异常导致 Electron 客户端整页白屏死机
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidUpdate(prevProps) {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, error: null, errorInfo: null, copied: false });
    }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[OpenFlux Hub ErrorBoundary 捕获到组件异常]:', error, errorInfo);
    this.setState({ errorInfo });
    try {
      if (window.electronAPI?.logError) {
        window.electronAPI.logError({
          source: 'React ErrorBoundary',
          message: error?.message || '组件未捕获异常',
          stack: error?.stack || '',
          componentStack: errorInfo?.componentStack || ''
        });
      }
    } catch (e) {}
    try {
      this.props.onError?.(error, errorInfo);
    } catch (e) {}
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null, copied: false });
    if (this.props.onReset) {
      this.props.onReset();
    } else {
      window.location.reload();
    }
  };

  handleBackHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null, copied: false });
    if (this.props.onBackHome) {
      this.props.onBackHome();
    } else {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'home');
      window.location.href = url.toString();
    }
  };

  handleOpenLogs = () => {
    try {
      window.electronAPI?.openLogsFolder?.();
    } catch (e) {}
  };

  handleCopyError = () => {
    try {
      const text = [
        `[OpenFlux Hub 异常报告]`,
        `时间: ${new Date().toLocaleString()}`,
        `错误: ${this.state.error?.name || 'Error'}: ${this.state.error?.message || ''}`,
        `堆栈: ${this.state.error?.stack || ''}`,
        `组件层级: ${this.state.errorInfo?.componentStack || ''}`
      ].join('\n');
      navigator.clipboard.writeText(text);
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2000);
    } catch (e) {}
  };

  render() {
    if (this.state.hasError) {
      const chunkError = isChunkLoadError(this.state.error);
      const isCard = this.props.variant === 'card';
      const title =
        this.props.title ||
        (chunkError ? '扩展模块资源需要重新载入' : '驱动功能视图遇到了临时异常');
      const description =
        this.props.description ||
        (chunkError
          ? '检测到本地应用包或扩展分包资源在运行期间被更新，或对应模块文件加载失败。点击下方「立即重新载入」即可恢复正常显示。'
          : '设备通信或组件状态已由守护系统自动隔离拦截，防止软件崩溃白屏，且报错已自动落盘至本地日志。您可以尝试重新加载或返回主页。');

      if (isCard) {
        return (
          <div
            data-testid="error-boundary-card"
            className="rounded-[var(--radius-in-panel-12,12px)] bg-[var(--surface-elevated,var(--bg-tertiary))]/85 border border-[var(--border-hairline,var(--border-color))] p-3 space-y-2.5 text-left"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" strokeWidth={1.75} />
              <div className="min-w-0 space-y-1">
                <div className="text-[12px] font-semibold text-[var(--text-primary)]">{title}</div>
                <p className="text-[10.5px] text-[var(--text-secondary)] leading-relaxed">
                  {description}
                </p>
              </div>
            </div>
            {this.state.error && (
              <div
                className="p-2 rounded-[var(--radius-control,8px)] bg-[var(--surface-card,var(--bg-secondary))] border border-[var(--border-hairline,var(--border-color))] font-mono text-[10px] text-[var(--text-muted)] overflow-x-auto max-h-20 break-all"
              >
                <span className="text-rose-500 font-semibold">{this.state.error.name}: </span>
                {this.state.error.message}
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="flex-1 h-7 px-2.5 rounded-[var(--radius-control,8px)] bg-[var(--accent-color,var(--primary-color))] text-[var(--accent-text,var(--text-inverse-100))] text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:brightness-110 transition-[filter]"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                <span>重试加载</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-7 px-2.5 rounded-[var(--radius-control,8px)] bg-[var(--surface-card,var(--bg-secondary))] border border-[var(--border-hairline,var(--border-color))] text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                重新载入软件
              </button>
            </div>
          </div>
        );
      }

      return (
        <div
          data-testid="error-boundary-page"
          className="flex-1 min-h-0 relative z-10 overflow-y-auto custom-scrollbar flex flex-col items-center justify-center min-h-[360px] h-full w-full p-8 text-center bg-[var(--surface-canvas,var(--bg-primary))] text-[var(--text-primary)] select-none"
        >
          <div
            className="w-16 h-16 bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center mb-5"
            style={{ borderRadius: 'var(--radius-card, 16px)' }}
          >
            <AlertTriangle className="w-8 h-8" strokeWidth={1.75} />
          </div>

          <h2 className="text-xl font-semibold font-title mb-2 text-[var(--text-primary)]">
            {title}
          </h2>

          <p className="text-xs text-[var(--text-muted,var(--text-tertiary))] max-w-md mb-6 leading-relaxed">
            {description}
          </p>

          {this.state.error && (
            <div
              className="w-full max-w-lg mb-6 p-3.5 bg-[var(--surface-elevated,var(--bg-tertiary))] border border-[var(--border-hairline,var(--border-color))] text-left font-mono text-[11px] text-[var(--text-muted,var(--text-disabled))] overflow-x-auto max-h-28"
              style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
            >
              <span className="text-rose-500 font-semibold">{this.state.error.name}: </span>
              {this.state.error.message}
            </div>
          )}

          <div className="flex items-center space-x-3 mb-4">
            <button
              type="button"
              onClick={this.handleReset}
              className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold bg-[var(--accent-color,var(--primary-color))] text-[var(--accent-text,var(--text-inverse-100))] hover:brightness-110 transition-[filter,background-color] cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{chunkError ? '立即重新载入' : '重新载入驱动'}</span>
            </button>

            <button
              type="button"
              onClick={this.handleBackHome}
              className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold bg-[var(--surface-card,var(--bg-secondary))] border border-[var(--border-hairline,var(--border-color))] hover:border-[var(--accent-color,var(--info-color))] text-[var(--text-secondary)] hover:text-[var(--accent-color,var(--info-color))] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <Home className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>返回设备管理主页</span>
            </button>
          </div>

          <div className="flex items-center space-x-3 text-[11px] text-[var(--text-muted,var(--text-tertiary))]">
            <button
              type="button"
              onClick={this.handleCopyError}
              className="flex items-center space-x-1 hover:text-[var(--accent-color,var(--primary-color))] transition-colors cursor-pointer px-2.5 py-1 bg-[var(--surface-card,var(--bg-secondary))] border border-[var(--border-hairline,var(--border-color))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
            >
              {this.state.copied ? <Check className="w-3 h-3 text-emerald-500" strokeWidth={1.75} /> : <Copy className="w-3 h-3" strokeWidth={1.75} />}
              <span>{this.state.copied ? '已复制报错信息' : '复制报错信息'}</span>
            </button>
            <button
              type="button"
              onClick={this.handleOpenLogs}
              className="flex items-center space-x-1 hover:text-[var(--accent-color,var(--primary-color))] transition-colors cursor-pointer px-2.5 py-1 bg-[var(--surface-card,var(--bg-secondary))] border border-[var(--border-hairline,var(--border-color))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
            >
              <FolderOpen className="w-3 h-3" strokeWidth={1.75} />
              <span>打开本地日志目录</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
