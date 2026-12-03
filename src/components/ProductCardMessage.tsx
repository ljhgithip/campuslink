import { Link } from 'react-router-dom';
import type { Product } from '../types';
import { CATEGORY_STYLE, FALLBACK_STYLE } from './ProductCard';

const STATUS_TEXT: Record<Product['status'], string> = {
  onSale: '在售',
  negotiating: '议价中',
  sold: '已售出',
};

export default function ProductCardMessage({ product }: { product: Product }) {
  const style = CATEGORY_STYLE[product.category] ?? FALLBACK_STYLE;
  const cover = product.images.find((src) => Boolean(src));

  return (
    <Link
      to={`/product/${product.id}`}
      className="flex gap-3 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-gray-100 transition hover:shadow-md"
    >
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-gray-100">
        {cover ? (
          <img src={cover} alt={product.title} className="h-full w-full object-cover" />
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${style.gradient} text-2xl`}
          >
            {style.emoji}
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-xs font-medium leading-5 text-gray-800">
          {product.title}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-rose-500">¥{product.price}</span>
          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500">
            {STATUS_TEXT[product.status]}
          </span>
        </div>
      </div>
    </Link>
  );
}
