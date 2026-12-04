import { useCallback, useRef, useState } from 'react';

/**
 * 提交防重：用同步 ref 立即拦截重复点击，busy 用于按钮 disabled 展示。
 * 适用于本地同步写入场景，写入结束后短暂置忙，避免连点造成重复数据。
 */
export function useSubmitGuard(duration = 300) {
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);

  const tryStart = useCallback(() => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    window.setTimeout(() => {
      busyRef.current = false;
      setBusy(false);
    }, duration);
    return true;
  }, [duration]);

  return { busy, tryStart };
}
