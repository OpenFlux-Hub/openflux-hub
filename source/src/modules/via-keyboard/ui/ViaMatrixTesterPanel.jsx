import React from 'react';
import { Activity, Play, Square, Trash2 } from 'lucide-react';
import { Badge, Button } from '../../../ui-kit/index.js';

/**
 * 开关矩阵测试底部遥测面板（星闪 5:5 架构下半区）
 * 上半区复用常驻 PhysicalKeyboardCanvas 实时高亮按下/测通键位，本面板负责状态进度、触发记录与控制按钮。
 */
export default function ViaMatrixTesterPanel({
  isTesting = false,
  testedCount = 0,
  totalKeys = 68,
  recentEvents = [],
  errorMsg = '',
  isLive = false,
  onToggleTesting,
  onClear,
}) {
  const safeTotal = Math.max(1, Number(totalKeys) || 1);
  const progressPct = Math.min(100, Math.round((testedCount / safeTotal) * 100));

  return (
    <div
      data-testid="via-matrix-tester-panel"
      className="panel-operation af-lg-panel af-squircle panel-operation-bottom flex flex-col justify-between gap-3 select-none"
    >
      {/* 顶栏：标题、进度徽章与启停/清空控制 */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-8 h-8 rounded-[var(--radius-control,10px)] flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-color)' }}
          >
            <Activity className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                开关矩阵实时测试
              </h3>
              <Badge variant={isTesting ? 'success' : 'neutral'} size="sm">
                {isTesting ? '检测中' : '待机'}
              </Badge>
              <Badge variant="accent" size="sm" className="font-mono tabular-nums">
                已测通 {testedCount} / {safeTotal} 键 ({progressPct}%)
              </Badge>
            </div>
            <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
              {isLive
                ? 'VIA 0x02 0x03 串行轮询 (45ms)，仅检测期间运行，停止或切页自动释放'
                : '模拟预览：点击「开始检测」后，可按实体键盘或直接点按上方键帽模拟通断'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={onClear}
            icon={<Trash2 className="w-3.5 h-3.5" />}
          >
            清空记录
          </Button>
          <Button
            variant={isTesting ? 'secondary' : 'primary'}
            size="sm"
            data-testid="via-matrix-toggle-btn"
            onClick={onToggleTesting}
            icon={isTesting ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          >
            {isTesting ? '停止检测' : '开始检测'}
          </Button>
        </div>
      </div>

      {/* 主体：左右两栏紧凑统计与最近触发记录 */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch overflow-hidden">
        <div
          className="lg:col-span-5 p-3.5 border flex flex-col justify-between gap-2.5"
          style={{
            background: 'var(--surface-elevated)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-subcard, 14px)',
          }}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>全键通断覆盖率</span>
              <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--accent-color)' }}>
                {progressPct}%
              </span>
            </div>
            <div
              className="w-full h-2.5 rounded-full overflow-hidden border"
              style={{
                background: 'var(--surface-card)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div
                className="h-full transition-[width] duration-150"
                style={{
                  width: `${progressPct}%`,
                  background: progressPct === 100 ? 'rgb(16, 185, 129)' : 'var(--accent-color)',
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div
              className="p-2 border"
              style={{
                background: 'var(--surface-card)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-control-inner, 9px)',
              }}
            >
              <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>总键位</div>
              <div className="text-sm font-mono font-bold tabular-nums mt-0.5">{safeTotal}</div>
            </div>
            <div
              className="p-2 border"
              style={{
                background: 'var(--surface-card)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-control-inner, 9px)',
              }}
            >
              <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>已测通</div>
              <div className="text-sm font-mono font-bold tabular-nums mt-0.5 text-emerald-600 dark:text-emerald-400">
                {testedCount}
              </div>
            </div>
            <div
              className="p-2 border"
              style={{
                background: 'var(--surface-card)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-control-inner, 9px)',
              }}
            >
              <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>待测试</div>
              <div className="text-sm font-mono font-bold tabular-nums mt-0.5">
                {Math.max(0, safeTotal - testedCount)}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="px-2.5 py-1.5 text-[11px] rounded border border-rose-500/30 bg-rose-500/10 text-rose-500">
              {errorMsg}
            </div>
          )}
        </div>

        <div
          className="lg:col-span-7 p-3.5 border flex flex-col gap-2 min-h-0 overflow-hidden"
          style={{
            background: 'var(--surface-elevated)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-subcard, 14px)',
          }}
        >
          <div className="flex items-center justify-between text-xs shrink-0">
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>最近触发键位</span>
            <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
              {recentEvents.length} 条记录
            </span>
          </div>

          {recentEvents.length === 0 ? (
            <div
              className="flex-1 min-h-0 flex items-center justify-center text-xs border border-dashed"
              style={{
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-control-inner, 9px)',
                color: 'var(--text-muted)',
              }}
            >
              {isTesting ? '请按压任意按键查看实时触发轨迹' : '点击「开始检测」开始记录开关触发矩阵'}
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-wrap items-start content-start gap-1.5 pr-0.5">
              {recentEvents.map((ev) => (
                <span
                  key={ev.id}
                  className="px-2.5 py-1 border text-[11px] font-mono font-semibold inline-flex items-center gap-1.5"
                  style={{
                    background: 'var(--surface-card)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: 'var(--radius-control-inner, 8px)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>{ev.label}</span>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    [{ev.pos}]
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 底部提示条 */}
      <div className="pt-1.5 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
        <span>提示：绿色高亮表示已完成导通测试的轴体，蓝色高亮表示当前按住</span>
        <span>停止或切页自动释放轮询</span>
      </div>
    </div>
  );
}
