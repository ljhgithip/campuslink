import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Star, Trash2 } from 'lucide-react';
import * as db from '../data/db';
import { useSubmitGuard } from '../hooks/useSubmitGuard';
import { useApp } from '../store/AppContext';
import { BUILDINGS, CREDIT_MAX, CREDIT_MIN } from '../lib/constants';
import { CRISIS_HELP_MESSAGE, moderateText, recordViolation } from '../lib/ai';
import GreenAccount from '../components/GreenAccount';
import GreenLeaderboard from '../components/GreenLeaderboard';
import OfflineDemo from '../components/OfflineDemo';
import TrustGraph from '../components/TrustGraph';
import type {
  Conversation,
  Message,
  MoodPost,
  Product,
  Review,
  SceneryPost,
} from '../types';

const DEMO_USER_IDS = ['u1', 'u2', 'u3', 'u0'];

const STATUS_LABEL: Record<Product['status'], string> = {
  onSale: '在售',
  negotiating: '议价中',
  sold: '已成交',
};

const LEVEL_LABEL: Record<string, string> = {
  warn: '警告',
  delete: '删除内容',
  ban: '禁言',
  none: '无',
};

export default function Profile() {
  const {
    currentUser,
    users,
    products,
    conversations,
    reviews,
    violationRecords,
    moodPosts,
    sceneryPosts,
    favorites,
  } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const myId = currentUser?.id ?? db.getCurrentUserId();
  const isAdmin = myId === 'u0';

  const credit = currentUser?.credit ?? 0;
  const creditPercent = Math.min(
    100,
    Math.max(0, ((credit - CREDIT_MIN) / (CREDIT_MAX - CREDIT_MIN)) * 100),
  );

  const bannedUntil = currentUser?.bannedUntil ?? 0;
  const isBanned = bannedUntil > Date.now();
  const remainingHours = isBanned
    ? Math.max(1, Math.ceil((bannedUntil - Date.now()) / 3600000))
    : 0;

  const myPublished = useMemo(
    () =>
      products
        .filter((product) => product.sellerId === myId)
        .sort((a, b) => b.createdAt - a.createdAt),
    [products, myId],
  );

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

  const myFavoriteCount = useMemo(
    () => favorites.filter((item) => item.userId === myId).length,
    [favorites, myId],
  );

  const statCards = useMemo(
    () => [
      { key: 'published', count: myPublished.length, label: '我发布的' },
      { key: 'favorites', count: myFavoriteCount, label: '我收藏的' },
      { key: 'deals', count: deals.length, label: '我的成交' },
      { key: 'reviews', count: receivedReviews.length, label: '收到的评价' },
    ],
    [myPublished.length, myFavoriteCount, deals.length, receivedReviews.length],
  );

  const visibleViolations = useMemo(
    () =>
      (isAdmin ? violationRecords : violationRecords.filter((record) => record.userId === myId))
        .slice()
        .sort((a, b) => b.createdAt - a.createdAt),
    [violationRecords, myId, isAdmin],
  );

  const reviewProduct =
    deals.find((product) => product.id === params.get('review')) ?? null;
  const { busy: reviewBusy, tryStart: tryStartReview } = useSubmitGuard();

  const counterpart = useMemo(() => {
    if (!reviewProduct) return null;
    if (reviewProduct.sellerId !== myId) {
      return users.find((user) => user.id === reviewProduct.sellerId) ?? null;
    }
    const conversation = conversations.find(
      (item) => item.productId === reviewProduct.id && item.members.includes(myId),
    );
    const otherId = conversation?.members.find((member) => member !== myId);
    return users.find((user) => user.id === otherId) ?? null;
  }, [reviewProduct, users, conversations, myId]);

  const openReview = (productId: string) => {
    const next = new URLSearchParams(params);
    next.set('review', productId);
    setParams(next);
  };

  const closeReview = () => {
    const next = new URLSearchParams(params);
    next.delete('review');
    setParams(next, { replace: true });
    setComment('');
    setRating(5);
  };

  const submitReview = () => {
    if (!tryStartReview()) return;
    if (!reviewProduct || !counterpart) return;

    try {
      db.assertNotBanned(myId);
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return;
    }

    const text = comment.trim();
    const moderation = moderateText(text);
    if (moderation.needHelp) {
      alert(CRISIS_HELP_MESSAGE);
    }
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      recordViolation(myId, text, moderation);
      db.loadAll();
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    if (moderation.level === 'warn') {
      recordViolation(myId, text, moderation);
    }

    const now = Date.now();
    const review: Review = {
      id: `rv-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      targetId: counterpart.id,
      fromId: myId,
      rating,
      comment: text,
      createdAt: now,
    };
    db.saveCollection<Review>('reviews', [
      review,
      ...db.getCollection<Review>('reviews'),
    ]);
    db.loadAll();
    alert('评价成功，感谢你的反馈');
    closeReview();
  };

  const handleSwitchUser = (userId: string) => {
    db.setCurrentUserId(userId);
    window.location.reload();
  };

  const handleReset = () => {
    if (!window.confirm('确定重置演示数据吗？当前修改都会丢失')) return;
    db.resetDemo();
    window.location.reload();
  };

  const loadDemoScript = () => {
    const now = Date.now();
    const stamp = now.toString(36);
    const productId = `demo-p-${stamp}`;
    const conversationId = `demo-c-${stamp}`;

    const product: Product = {
      id: productId,
      title: '演示：九成新护眼台灯',
      desc: '三档色温、充插两用，宿舍熄灯后也能用。该商品由演示剧本自动生成。',
      category: '宿舍',
      price: 35,
      originalPrice: 99,
      condition: 9,
      pickupSpot: BUILDINGS[3],
      images: [],
      sellerId: 'u2',
      status: 'sold',
      wantedCount: 2,
      createdAt: now - 2 * 3600 * 1000,
    };

    const conversation: Conversation = {
      id: conversationId,
      type: 'private',
      members: ['u1', 'u2'],
      productId,
      lastMessage: '交易已完成',
      updatedAt: now - 10 * 60 * 1000,
    };

    const messages: Message[] = [
      { id: `demo-m1-${stamp}`, conversationId, senderId: 'u1', type: 'product', content: productId, isRead: true, createdAt: now - 50 * 60 * 1000 },
      { id: `demo-m2-${stamp}`, conversationId, senderId: 'u1', type: 'text', content: '学长好，台灯还在吗？', isRead: true, createdAt: now - 45 * 60 * 1000 },
      { id: `demo-m3-${stamp}`, conversationId, senderId: 'u2', type: 'text', content: '在的，九成新，晚上自习刚好。', isRead: true, createdAt: now - 40 * 60 * 1000 },
      { id: `demo-m4-${stamp}`, conversationId, senderId: 'u1', type: 'text', content: '35 可以吗？我今晚就能去拿。', isRead: true, createdAt: now - 35 * 60 * 1000 },
      { id: `demo-m5-${stamp}`, conversationId, senderId: 'u2', type: 'text', content: '可以，六号楼门口见。', isRead: true, createdAt: now - 30 * 60 * 1000 },
      { id: `demo-m6-${stamp}`, conversationId, senderId: 'u1', type: 'system', content: `trade:request:${productId}:u1`, isRead: true, createdAt: now - 20 * 60 * 1000 },
      { id: `demo-m7-${stamp}`, conversationId, senderId: 'u2', type: 'system', content: `trade:done:${productId}`, isRead: true, createdAt: now - 10 * 60 * 1000 },
    ];

    const review: Review = {
      id: `demo-r-${stamp}`,
      targetId: 'u2',
      fromId: 'u1',
      rating: 5,
      comment: '台灯很好用，学长也很爽快！',
      createdAt: now - 5 * 60 * 1000,
    };

    db.saveCollection<Product>('products', [
      product,
      ...db.getCollection<Product>('products'),
    ]);
    db.saveCollection<Conversation>('conversations', [
      conversation,
      ...db.getCollection<Conversation>('conversations'),
    ]);
    db.saveCollection<Message>('messages', [
      ...db.getCollection<Message>('messages'),
      ...messages,
    ]);
    db.saveCollection<Review>('reviews', [
      review,
      ...db.getCollection<Review>('reviews'),
    ]);
    db.loadAll();
    alert('演示剧本已加载：已生成完整交易对话、成交记录与评价');
  };

  const deleteMoodPost = (postId: string) => {
    if (!window.confirm('确定删除这条心情帖吗？')) return;
    db.saveCollection<MoodPost>(
      'moodPosts',
      db.getCollection<MoodPost>('moodPosts').filter((post) => post.id !== postId),
    );
    db.loadAll();
  };

  const deleteSceneryPost = (postId: string) => {
    if (!window.confirm('确定删除这条风景帖吗？')) return;
    db.saveCollection<SceneryPost>(
      'sceneryPosts',
      db.getCollection<SceneryPost>('sceneryPosts').filter((post) => post.id !== postId),
    );
    db.loadAll();
  };

  return (
    <div className="space-y-4">
      {isBanned && (
        <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600 ring-1 ring-red-100">
          账号禁言中，剩余 {remainingHours} 小时
        </div>
      )}

      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-3xl">
            {currentUser?.avatar ?? '🙂'}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold text-gray-800">
                {currentUser?.name ?? '同学'}
              </span>
              {isAdmin && (
                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-600">
                  管理员
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-gray-400">
              学号 {currentUser?.studentId ?? '--'}
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold text-blue-600">{credit}</div>
            <div className="text-[11px] text-gray-400">信用分</div>
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-100">
          <div
            className={`h-full rounded-full ${credit === 0 ? 'bg-rose-400' : 'bg-blue-500'}`}
            style={{ width: `${creditPercent}%` }}
          />
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-gray-400">
          <span>{CREDIT_MIN}</span>
          <span>
            {credit} / {CREDIT_MAX}
          </span>
        </div>
        {credit === 0 && (
          <span className="mt-2 inline-block rounded bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-500">
            信用待重建
          </span>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
        <label className="text-xs font-medium text-gray-500">切换演示身份</label>
        <select
          value={myId}
          onChange={(event) => handleSwitchUser(event.target.value)}
          className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400"
        >
          {DEMO_USER_IDS.map((userId) => {
            const user = users.find((item) => item.id === userId);
            return (
              <option key={userId} value={userId}>
                {user ? user.name : userId}
              </option>
            );
          })}
        </select>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg bg-gray-100 py-2 text-xs text-gray-600"
          >
            重置演示数据
          </button>
          <button
            type="button"
            onClick={loadDemoScript}
            className="rounded-lg bg-blue-50 py-2 text-xs font-medium text-blue-600"
          >
            一键加载演示剧本
          </button>
        </div>
      </div>

      <OfflineDemo />

      <div className="grid grid-cols-2 gap-2.5">
        {statCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => navigate(`/profile/lists/${card.key}`)}
            className="group flex items-center justify-between rounded-2xl bg-white p-3.5 text-left shadow-sm ring-1 ring-gray-100 transition hover:-translate-y-0.5 hover:bg-blue-50/60 hover:shadow-md active:scale-[0.99]"
          >
            <span>
              <span className="block text-lg font-bold text-gray-800 transition group-hover:text-blue-600">
                {card.count}
              </span>
              <span className="mt-0.5 block text-[11px] text-gray-400">{card.label}</span>
            </span>
            <ChevronRight
              size={16}
              className="shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-blue-500"
            />
          </button>
        ))}
      </div>

      <GreenAccount deals={deals} />

      <GreenLeaderboard
        products={products}
        conversations={conversations}
        users={users}
        currentUserId={myId}
      />

      <TrustGraph />

      <section>
        <h2 className="mb-2 text-sm font-semibold text-gray-700">我的发布</h2>
        {myPublished.length === 0 ? (
          <p className="rounded-2xl bg-white py-8 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">📦</span>
            还没有发布过闲置，去发布第一件吧
          </p>
        ) : (
          <div className="divide-y divide-gray-50 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            {myPublished.map((product) => (
              <div key={product.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-gray-800">
                    {product.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-gray-400">¥{product.price}</div>
                </div>
                <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500">
                  {STATUS_LABEL[product.status]}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-gray-700">我的成交</h2>
        {deals.length === 0 ? (
          <p className="rounded-2xl bg-white py-8 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">🤝</span>
            暂无成交记录，去市场逛逛吧
          </p>
        ) : (
          <div className="divide-y divide-gray-50 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            {deals.map((product) => {
              const isMySale = product.sellerId === myId;
              return (
                <div key={product.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-gray-800">
                      {product.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-gray-400">
                      ¥{product.price} · {isMySale ? '我卖出' : '我买到'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openReview(product.id)}
                    className="shrink-0 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-600"
                  >
                    评价
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-gray-700">收到的评价</h2>
        {receivedReviews.length === 0 ? (
          <p className="rounded-2xl bg-white py-8 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">⭐</span>
            还没有收到评价，完成一笔交易试试
          </p>
        ) : (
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
        )}
      </section>

      <section>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('campuslink:onboarding'))}
          className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3 text-left shadow-sm ring-1 ring-gray-100 transition hover:bg-gray-50"
        >
          <span>
            <span className="block text-sm font-medium text-gray-700">重新查看新手引导</span>
            <span className="mt-0.5 block text-[10px] text-gray-400">
              回顾 AI 小缘、绿色账户和情感树洞
            </span>
          </span>
          <span className="text-gray-300">→</span>
        </button>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-gray-700">违规记录</h2>
        {visibleViolations.length === 0 ? (
          <p className="rounded-2xl bg-white py-8 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">🛡️</span>
            暂无违规记录，继续保持
          </p>
        ) : (
          <div className="divide-y divide-gray-50 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            {visibleViolations.map((record) => (
              <div key={record.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-gray-700">
                    {LEVEL_LABEL[record.level] ?? record.level}
                    {isAdmin && record.userId !== myId && (
                      <span className="ml-1 text-[10px] font-normal text-gray-400">
                        （{users.find((user) => user.id === record.userId)?.name ?? record.userId}）
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-[10px] text-gray-400">
                    {new Date(record.createdAt).toLocaleString('zh-CN')}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-gray-500">{record.reason}</p>
                <p className="mt-0.5 text-[10px] text-gray-400">
                  处理结果：{record.handled ? '已处理' : '待处理'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {isAdmin && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-gray-700">
            管理员 · 全部帖子（演示）
          </h2>
          <div className="space-y-2">
            {moodPosts.map((post) => (
              <div
                key={post.id}
                className="flex items-start gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-gray-100"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] text-gray-400">
                    心情 · {post.mood} ·{' '}
                    {post.anonymous
                      ? '匿名'
                      : users.find((user) => user.id === post.authorId)?.name ?? post.authorId}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-gray-600">
                    {post.content}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMoodPost(post.id)}
                  className="shrink-0 text-gray-300 hover:text-rose-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {sceneryPosts.map((post) => (
              <div
                key={post.id}
                className="flex items-start gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-gray-100"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] text-gray-400">
                    风景 ·{' '}
                    {users.find((user) => user.id === post.authorId)?.name ?? post.authorId}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-gray-600">
                    {post.title}：{post.content}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteSceneryPost(post.id)}
                  className="shrink-0 text-gray-300 hover:text-rose-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {reviewProduct && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-800">评价交易</h2>
              <button type="button" onClick={closeReview} className="text-xs text-gray-400">
                关闭
              </button>
            </div>
            <p className="mt-1 text-xs text-gray-400">
              {counterpart ? `评价对象：${counterpart.name}` : '未找到交易对方'}
            </p>

            <div className="mt-4 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={star <= rating ? 'text-amber-400' : 'text-gray-300'}
                >
                  <Star size={26} fill="currentColor" />
                </button>
              ))}
            </div>

            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={3}
              placeholder="说说这次交易的感受…"
              className="mt-4 w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"
            />

            <button
              type="button"
              onClick={submitReview}
              disabled={!counterpart || reviewBusy}
              className="mt-4 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white disabled:bg-gray-300"
            >
              {reviewBusy ? '提交中…' : '提交评价'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
