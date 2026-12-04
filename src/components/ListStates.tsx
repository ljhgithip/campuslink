import type { ReactNode } from 'react';

/** 空状态：emoji + 一句话引导，可选底部操作 */
export function EmptyState({
  emoji,
  text,
  action,
}: {
  emoji: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white py-14 text-center ring-1 ring-gray-100">
      <span className="mb-1 block text-2xl">{emoji}</span>
      <p className="text-xs text-gray-400">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** 加载骨架屏：灰色卡片占位 */
export function SkeletonList({
  count = 3,
  variant = 'list',
}: {
  count?: number;
  variant?: 'list' | 'grid';
}) {
  const block = (index: number) => (
    <div
      key={index}
      className="animate-pulse rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100"
    >
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 shrink-0 rounded-full bg-gray-100" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-1/3 rounded bg-gray-100" />
          <div className="h-3 w-2/3 rounded bg-gray-100" />
        </div>
      </div>
      {variant === 'list' && <div className="mt-3 h-3 w-5/6 rounded bg-gray-100" />}
    </div>
  );

  if (variant === 'grid') {
    return (
      <div className="grid grid-cols-2 gap-3" aria-hidden="true">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100"
          >
            <div className="aspect-[4/3] w-full bg-gray-100" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-5/6 rounded bg-gray-100" />
              <div className="h-3 w-1/2 rounded bg-gray-100" />
              <div className="h-3 w-2/3 rounded bg-gray-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => block(index))}
    </div>
  );
}

/** 错误兜底：整卡可点击重试 */
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <button
      type="button"
      onClick={onRetry}
      className="block w-full rounded-2xl bg-white py-12 text-center ring-1 ring-gray-100"
    >
      <span className="mb-1 block text-2xl">⚠️</span>
      <span className="text-xs text-gray-500">出错了，点此重试</span>
    </button>
  );
}
