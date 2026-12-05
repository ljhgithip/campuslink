import type { MouseEvent } from 'react';
import { useApp } from '../store/AppContext';
import * as db from '../data/db';
import { toggleFavorite } from '../lib/favorites';

/**
 * 收藏按钮：心形为内联 SVG，点亮（实心玫红）/ 熄灭（描边灰）两态。
 * 默认渲染图标按钮，showLabel 时附带「收藏 / 已收藏」文字。
 */
export default function FavoriteButton({
  productId,
  showLabel = false,
  className = '',
}: {
  productId: string;
  showLabel?: boolean;
  className?: string;
}) {
  const { currentUser, favorites } = useApp();
  const myId = currentUser?.id ?? db.getCurrentUserId();
  const favorited = favorites.some(
    (item) => item.userId === myId && item.productId === productId,
  );

  const handleClick = (event: MouseEvent) => {
    // 商品卡片整体是链接，这里阻止跳转
    event.preventDefault();
    event.stopPropagation();
    toggleFavorite(myId, productId);
  };

  return (
    <button
      type="button"
      aria-label={favorited ? '取消收藏' : '收藏商品'}
      aria-pressed={favorited}
      onClick={handleClick}
      className={`inline-flex items-center gap-1 rounded-full transition active:scale-95 ${
        showLabel
          ? 'bg-white px-3 py-1.5 text-xs font-medium ring-1 ring-gray-200 hover:ring-rose-200'
          : 'h-8 w-8 justify-center bg-white/90 shadow-sm ring-1 ring-gray-100'
      } ${favorited ? 'text-rose-500' : 'text-gray-400 hover:text-rose-400'} ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        width={showLabel ? 15 : 16}
        height={showLabel ? 15 : 16}
        fill={favorited ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
      {showLabel && <span>{favorited ? '已收藏' : '收藏'}</span>}
    </button>
  );
}
