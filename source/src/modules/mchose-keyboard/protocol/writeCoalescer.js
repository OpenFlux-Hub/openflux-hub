/**
 * 迈从连续交互（滑块 / 调色盘 / 纵轴行程）最新值合批防抖串行队列
 *
 * 解决真机 WebHID 写入与 60Hz 拖拽交互冲突：
 * 1. 连续拖拽仅保留最新一帧并在静音窗口后下发，避免阻塞 HID 队列；
 * 2. 串行执行保障先发不乱序，若写入期间有新值到达则写完后自动补发最终值；
 * 3. 松手（onChangeEnd）或离散点击调用 flushNow 立即落盘；
 * 4. 提供 isRecentlyActive 窗口供固件回推防回弹。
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
