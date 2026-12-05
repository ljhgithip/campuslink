import { Link } from 'react-router-dom';
import type { Product } from '../types';
import { useApp } from '../store/AppContext';
import FavoriteButton from './FavoriteButton';

export const CATEGORY_STYLE: Record<string, { emoji: string; gradient: string }> = {
  教材: { emoji: '📚', gradient: 'from-amber-200 to-orange-300' },
  电子: { emoji: '💻', gradient: 'from-sky-200 to-blue-300' },
  宿舍: { emoji: '🛏️', gradient: 'from-emerald-200 to-teal-300' },
  运动: { emoji: '🏀', gradient: 'from-lime-200 to-green-300' },
  乐器: { emoji: '🎸', gradient: 'from-fuchsia-200 to-purple-300' },
};

export const FALLBACK_STYLE = { emoji: '🎁', gradient: 'from-gray-200 to-slate-300' };

// 成新度 → 彩色标签（10 分制，7 分以下统一按八成新展示）
const CONDITION_STYLES: { min: number; label: string; className: string }[] = [
  { min: 10, label: '全新', className: 'bg-emerald-50 text-emerald-600' },
  { min: 9, label: '95新', className: 'bg-teal-50 text-teal-600' },
  { min: 8, label: '九成新', className: 'bg-sky-50 text-sky-600' },
  { min: 0, label: '八成新', className: 'bg-indigo-50 text-indigo-600' },
];

const resolveCondition = (condition: number) =>
  CONDITION_STYLES.find((item) => condition >= item.min) ??
  CONDITION_STYLES[CONDITION_STYLES.length - 1];

const MINUTE = 60 * 1000;

const formatPublishTime = (timestamp: number): string => {
  const diff = Date.now() - timestamp;
  if (diff < MINUTE) return '刚刚发布';
  if (diff < 60 * MINUTE) return `${Math.floor(diff / MINUTE)}分钟前发布`;
  if (diff < 24 * 60 * MINUTE) return `${Math.floor(diff / (60 * MINUTE))}小时前发布`;
  if (diff < 7 * 24 * 60 * MINUTE) return `${Math.floor(diff / (24 * 60 * MINUTE))}天前发布`;
  return `${new Date(timestamp).toLocaleDateString('zh-CN')}发布`;
};

export default function ProductCard({ product }: { product: Product }) {
  const { users } = useApp();
  const seller = users.find((user) => user.id === product.sellerId);
  const style = CATEGORY_STYLE[product.category] ?? FALLBACK_STYLE;
  const cover = product.images.find((src) => Boolean(src));
  const isSold = product.status === 'sold';

  const conditionStyle = resolveCondition(product.condition);
  const canBargain = product.originalPrice > product.price;
  const budgetFriendly = product.price * 2 <= product.originalPrice;
  const isTextbook = product.category === '教材';
  const saved = Math.max(0, product.originalPrice - product.price);

  return (
    <Link
      to={`/product/${product.id}`}
      className={`group relative block overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 transition duration-200 ${
        isSold ? 'grayscale' : 'hover:-translate-y-1 hover:shadow-lg hover:ring-blue-100'
      }`}
    >
      <div className={isSold ? 'opacity-60' : undefined}>
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-100">
          {cover ? (
            <img
              src={cover}
              alt={product.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${style.gradient}`}>
              <span className="text-4xl drop-shadow-sm">{style.emoji}</span>
            </div>
          )}
          <span className="absolute left-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white">
            {product.category}
          </span>
          {product.wantedCount > 0 && (
            <span className="absolute bottom-2 left-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
              🔥 {product.wantedCount} 人咨询
            </span>
          )}
          <span className="absolute right-2 top-2 z-10">
            <FavoriteButton productId={product.id} />
          </span>
        </div>

        <div className="space-y-1.5 p-3">
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5 text-gray-800">
            {product.title}
          </h3>

          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold text-rose-500">¥{product.price}</span>
            <span className="text-[10px] text-gray-400 line-through decoration-gray-300">
              ¥{product.originalPrice}
            </span>
            {saved > 0 && (
              <span className="ml-auto shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600">
                省 ¥{saved}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1 text-[10px]">
            <span className={`rounded px-1.5 py-0.5 ${conditionStyle.className}`}>
              {conditionStyle.label}
            </span>
            {isTextbook && (
              <span className="rounded bg-orange-50 px-1.5 py-0.5 text-orange-600">教材刚需</span>
            )}
            {canBargain && (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-600">可小刀</span>
            )}
            {budgetFriendly && (
              <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-500">可议价</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-1 text-[11px] text-gray-400">
            <span className="truncate">{formatPublishTime(product.createdAt)}</span>
            <span className="truncate">{product.pickupSpot}</span>
          </div>

          <div className="flex items-center justify-between gap-1 text-[11px] text-gray-400">
            <span className="inline-flex items-center gap-0.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-600">
              🛡 信用 {seller ? seller.credit : '--'}
            </span>
            <span className="truncate">{product.pickupSpot}</span>
          </div>
        </div>
      </div>

      {isSold && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/30">
          <span className="-rotate-12 rounded-lg border-2 border-gray-400 bg-white/70 px-3 py-1 text-sm font-bold tracking-[0.3em] text-gray-500">
            已售出
          </span>
        </div>
      )}
    </Link>
  );
}
