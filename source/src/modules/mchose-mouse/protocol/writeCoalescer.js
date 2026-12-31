/**
 * 迈从鼠标 / 磁吸底座连续交互最新值合批防抖串行队列
 *
 * 与键盘模块保持独立实现（保障 ext-mchose-mouse 独立子仓零跨模块依赖）：
 * 1. 滑块连续拖动期间仅保留最新一帧并在防抖窗口后串行下发；
 * 2. 写入期间不置 isWriting 禁用锁，避免浏览器取消 <input type="range"> 拖拽捕获；
 * 3. 松手（onChangeEnd）或离散点击调用 flushNow 立即落盘。
 */
export function createCoalescedWriteQueue({ delayMs = 85, onError } = {}) {
  let timer = null;
  let inFlight = false;
  let pendingExecutor = null;
  let lastActivityAt = 0;
  let scheduledCount = 0;
  let executedCount = 0;

  const markActive = () => {
    lastActivityAt = Date.now();
  };

  const drain = async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      while (pendingExecutor) {
        const exec = pendingExecutor;
        pendingExecutor = null;
        markActive();
        try {
          executedCount += 1;
          await exec();
        } catch (err) {
          onError?.(err);
        } finally {
          markActive();
        }
      }
    } finally {
      inFlight = false;
      if (pendingExecutor) {
        void drain();
      }
    }
  };

  const schedule = (executor) => {
    if (typeof executor !== 'function') return;
    scheduledCount += 1;
    markActive();
    pendingExecutor = executor;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (delayMs <= 0) {
      void drain();
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      void drain();
    }, delayMs);
  };

  const flushNow = (executor) => {
    if (typeof executor === 'function') {
      scheduledCount += 1;
      pendingExecutor = executor;
    }
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pendingExecutor) return Promise.resolve();
    markActive();
    return drain();
  };

  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    pendingExecutor = null;
  };

  const isRecentlyActive = (cooldownMs = 900) => {
    if (inFlight || timer !== null || pendingExecutor !== null) return true;
    return lastActivityAt > 0 && Date.now() - lastActivityAt < cooldownMs;
  };

  const getStats = () => ({
    inFlight,
    hasPending: pendingExecutor !== null || timer !== null,
    scheduledCount,
    executedCount,
    lastActivityAt,
  });

  return {
    schedule,
    flushNow,
    cancel,
    isRecentlyActive,
    getStats,
  };
}

export default createCoalescedWriteQueue;
