import { useCallback, useEffect, useState } from 'react';
import * as db from '../data/db';

export type ListStatus = 'loading' | 'ready' | 'error';

/**
 * 列表页三态：进入页面时走一次数据加载（呈现骨架屏），读取异常时进入错误兜底。
 * 数据仍然来自本地 db，延迟只用于骨架屏过渡，不改变业务逻辑。
 */
export function useListStatus(delay = 260) {
  const [status, setStatus] = useState<ListStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setStatus('loading');
    const timer = window.setTimeout(() => {
      try {
        db.loadAll();
        setStatus('ready');
      } catch (error) {
        console.error('[campuslink] 列表加载失败', error);
        setStatus('error');
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [attempt, delay]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { status, retry };
}
