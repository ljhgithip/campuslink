import { useMemo, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import { EmptyState } from '../components/ListStates';
import FavoriteButton from '../components/FavoriteButton';
import type { Product } from '../types';

type ListType = 'published' | 'favorites' | 'deals' | 'reviews';

const LIST_META: Record<ListType, { title: string; emptyEmoji: string; emptyText: string; actionTo?: string; actionLabel?: string }> = {
  published: {
    title: '我发布的',
    emptyEmoji: '📦',
    emptyText: '还没有发布过闲置，去发布第一件吧',
    actionTo: '/publish',
    actionLabel: '去发布',
  },
  favorites: {
    title: '我收藏的',
    emptyEmoji: '💖',
    emptyText: '还没有收藏任何商品，去市场发现好物吧',
    actionTo: '/market',
    actionLabel: '去逛逛市场',
  },
  deals: {
    title: '我的成交',
    emptyEmoji: '🤝',
    emptyText: '暂无成交记录，去市场逛逛吧',
    actionTo: '/market',
    actionLabel: '去市场看看',
  },
  reviews: {
    title: '收到的评价',
    emptyEmoji: '⭐',
    emptyText: '还没有收到评价，完成一笔交易试试',
  },
};

const STATUS_LABEL: Record<Product['status'], string> = {
  onSale: '在售',
  negotiating: '议价中',
  sold: '已成交',
};

export default function MyLists() {
  const { type } = useParams<{ type: string }>();
  const { currentUser, users, products, conversations, reviews, favorites } = useApp();
  const myId = currentUser?.id ?? db.getCurrentUserId();

  const listType: ListType | null =
    type === 'published' || type === 'favorites' || type === 'deals' || type === 'reviews'
      ? type
      : null;

  const myPublished = useMemo(
    () =>
      products
        .filter((product) => product.sellerId === myId)
        .sort((a, b) => b.createdAt - a.createdAt),
    [products, myId],
  );

  const myFavorites = useMemo(() => {
    const order = new Map(
      favorites
        .filter((item) => item.userId === myId)
        .sort((a, b) => b.ts - a.ts)
        .map((item, index) => [item.productId, index]),
    );
    return products
      .filter((product) => order.has(product.id))
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }, [favorites, products, myId]);

  const deals = useMemo(
    () =>
      products
        .filter(
          (product) =>
            product.status === 'sold' &&
            (product.sellerId === myId ||
              conversations.some(
                (conversation) =>
                  conversation.productId === product.id &&
                  conversation.members.includes(myId),
              )),
        )
        .sort((a, b) => b.createdAt - a.createdAt),
    [products, conversations, myId],
  );

  const receivedReviews = useMemo(
    () =>
      reviews
        .filter((review) => review.targetId === myId)
        .sort((a, b) => b.createdAt - a.createdAt),
    [reviews, myId],
  );

  if (!listType) return <Navigate to="/profile" replace />;

  const meta = LIST_META[listType];
  const count =
    listType === 'published'
      ? myPublished.length
      : listType === 'favorites'
        ? myFavorites.length
        : listType === 'deals'
          ? deals.length
          : receivedReviews.length;

  const productRow = (product: Product, extra?: ReactNode) => {
    const isMySale = product.sellerId === myId;
    const subtitle =
      listType === 'deals'
        ? `¥${product.price} · ${isMySale ? '我卖出' : '我买到'}`
        : `¥${product.price}`;
    return (
      <div key={product.id} className="flex items-center gap-3 px-4 py-3">
        <Link to={`/product/${product.id}`} className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-gray-800">{product.title}</div>
          <div className="mt-0.5 text-[11px] text-gray-400">{subtitle}</div>
        </Link>
        {extra}
        <Link to={`/product/${product.id}`} className="shrink-0 text-gray-300">
          <ChevronRight size={16} />
        </Link>
        {listType !== 'favorites' && (
          <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500">
            {STATUS_LABEL[product.status]}
          </span>
        )}
      </div>
    );
  };

  const renderBody = () => {
    if (count === 0) {
      return (
        <EmptyState
          emoji={meta.emptyEmoji}
          text={meta.emptyText}
          action={
            meta.actionTo ? (
              <Link
                to={meta.actionTo}
                className="inline-block rounded-full bg-blue-600 px-4 py-1.5 text-xs font-medium text-white"
              >
                {meta.actionLabel}
              </Link>
            ) : undefined
          }
        />
      );
    }

    if (listType === 'reviews') {
      return (
        <div className="space-y-2">
          {receivedReviews.map((review) => {
            const from = users.find((user) => user.id === review.fromId);
            return (
              <div
                key={review.id}
                className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-gray-100"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-700">
                    {from?.name ?? '同学'}
                  </span>
                  <span className="text-[11px] text-amber-400">
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(Math.max(0, 5 - review.rating))}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-5 text-gray-500">
                  {review.comment || '这位同学没有留下文字评价'}
                </p>
                <div className="mt-1 text-[10px] text-gray-300">
                  {new Date(review.createdAt).toLocaleDateString('zh-CN')}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    const list =
      listType === 'published' ? myPublished : listType === 'favorites' ? myFavorites : deals;

    return (
      <div className="divide-y divide-gray-50 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
        {list.map((product) =>
          productRow(
            product,
            listType === 'favorites' ? (
              <FavoriteButton productId={product.id} showLabel />
            ) : undefined,
          ),
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          to="/profile"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-100"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-semibold text-gray-800">{meta.title}</h1>
          <p className="text-[11px] text-gray-400">共 {count} 条</p>
        </div>
      </div>

      {renderBody()}
    </div>
  );
}
