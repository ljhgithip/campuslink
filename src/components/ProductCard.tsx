import { Link } from 'react-router-dom';
import type { Product } from '../types';
import { useApp } from '../store/AppContext';

export const CATEGORY_STYLE: Record<string, { emoji: string; gradient: string }> = {
  教材: { emoji: '📚', gradient: 'from-amber-200 to-orange-300' },
  电子: { emoji: '💻', gradient: 'from-sky-200 to-blue-300' },
  宿舍: { emoji: '🛏️', gradient: 'from-emerald-200 to-teal-300' },
  运动: { emoji: '🏀', gradient: 'from-lime-200 to-green-300' },
  乐器: { emoji: '🎸', gradient: 'from-fuchsia-200 to-purple-300' },
};

export const FALLBACK_STYLE = { emoji: '🎁', gradient: 'from-gray-200 to-slate-300' };

export default function ProductCard({ product }: { product: Product }) {
  const { users } = useApp();
  const seller = users.find((user) => user.id === product.sellerId);
  const style = CATEGORY_STYLE[product.category] ?? FALLBACK_STYLE;
  const cover = product.images.find((src) => Boolean(src));
  const isNegotiating = product.status === 'negotiating';

  return (
    <Link
      to={`/product/${product.id}`}
      className="group block overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 transition hover:-translate-y-0.5 hover:shadow-md"
    >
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
      </div>

      <div className="space-y-1.5 p-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5 text-gray-800">
          {product.title}
        </h3>

        <div className="flex items-baseline gap-1">
          <span className="text-base font-bold text-rose-500">¥{product.price}</span>
          <span className="text-[11px] text-gray-400 line-through">¥{product.originalPrice}</span>
        </div>

        <div className="flex items-center justify-between text-[11px] text-gray-400">
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-600">
            {product.condition}成新
          </span>
          <span>卖家信用 {seller ? seller.credit : '--'}</span>
        </div>

        {isNegotiating && (
          <div className="text-[11px] font-medium text-amber-600">
            已有{product.wantedCount}人咨询
          </div>
        )}
      </div>
    </Link>
  );
}
