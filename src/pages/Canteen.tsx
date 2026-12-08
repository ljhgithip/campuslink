import { useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import { getFavorites, toggleFavorite } from '../lib/favorites';
import { moderateText } from '../lib/ai';
import type { Dish, DishReview, User } from '../types';

const DEMO_NOTE = '菜品与评分为内置演示数据，非食堂官方信息';
const DICE_FACES = ['🍚', '🍜', '🍗', '🍲', '🥟', '🍛', '🍢', '🐟'];

const genId = () => `dr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function buildSeedDishes(): Dish[] {
  return [
    { id: 'dish-1', name: '红烧肉盖饭', canteen: '一食堂', window: '2号窗口', price: 16, tags: ['荤菜', '米饭'], emoji: '🍖', avgRating: 4.6 },
    { id: 'dish-2', name: '番茄鸡蛋面', canteen: '一食堂', window: '3号窗口', price: 12, tags: ['面食', '清淡'], emoji: '🍜', avgRating: 4.3 },
    { id: 'dish-3', name: '麻辣香锅', canteen: '一食堂', window: '5号窗口', price: 22, tags: ['辣', '自选'], emoji: '🌶️', avgRating: 4.7 },
    { id: 'dish-4', name: '黄焖鸡米饭', canteen: '二食堂', window: '1号窗口', price: 15, tags: ['荤菜', '米饭', '招牌'], emoji: '🍗', avgRating: 4.5 },
    { id: 'dish-5', name: '石锅拌饭', canteen: '二食堂', window: '2号窗口', price: 18, tags: ['韩式', '米饭'], emoji: '🍲', avgRating: 4.4 },
    { id: 'dish-6', name: '手抓饼加蛋', canteen: '二食堂', window: '4号窗口', price: 8, tags: ['小吃', '早餐'], emoji: '🥞', avgRating: 4.2 },
    { id: 'dish-7', name: '牛肉拉面', canteen: '三食堂', window: '1号窗口', price: 14, tags: ['面食', '牛肉'], emoji: '🍜', avgRating: 4.6 },
    { id: 'dish-8', name: '麻辣烫', canteen: '三食堂', window: '3号窗口', price: 20, tags: ['辣', '自选', '汤'], emoji: '🍲', avgRating: 4.8 },
    { id: 'dish-9', name: '素三鲜饺子', canteen: '三食堂', window: '6号窗口', price: 13, tags: ['面食', '素食'], emoji: '🥟', avgRating: 4.1 },
    { id: 'dish-10', name: '大盘鸡拌面', canteen: '清真食堂', window: '1号窗口', price: 24, tags: ['清真', '面食', '辣'], emoji: '🍛', avgRating: 4.7 },
    { id: 'dish-11', name: '羊肉串', canteen: '清真食堂', window: '2号窗口', price: 10, tags: ['清真', '小吃', '烧烤'], emoji: '🍢', avgRating: 4.5 },
    { id: 'dish-12', name: '清蒸鲈鱼套餐', canteen: '教工餐厅', window: '1号窗口', price: 26, tags: ['清淡', '套餐', '鱼'], emoji: '🐟', avgRating: 4.4 },
  ];
}

export default function Canteen() {
  const userId = db.getCurrentUserId();

  const [allDishes, setAllDishes] = useState<Dish[]>(() => {
    const existing = db.getCollection<Dish>('dishes');
    if (existing.length === 0) {
      const seeded = buildSeedDishes();
      db.saveCollection<Dish>('dishes', seeded);
      return seeded;
    }
    return existing;
  });
  const [allReviews, setAllReviews] = useState<DishReview[]>(() =>
    db.getCollection<DishReview>('dishReviews'),
  );
  const [canteenFilter, setCanteenFilter] = useState('全部');
  const [tasteFilter, setTasteFilter] = useState('全部');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [face, setFace] = useState('🎲');
  const [recommend, setRecommend] = useState<Dish | null>(null);
  const [favIds, setFavIds] = useState<Set<string>>(
    () => new Set(getFavorites(userId).map((item) => item.productId)),
  );

  const userNames = useMemo(() => {
    const map = new Map<string, string>();
    db.getCollection<User>('users').forEach((user) => map.set(user.id, user.name));
    return map;
  }, []);

  const canteens = useMemo(() => ['全部', ...Array.from(new Set(allDishes.map((d) => d.canteen)))], [allDishes]);
  const tastes = useMemo(() => ['全部', ...Array.from(new Set(allDishes.flatMap((d) => d.tags)))], [allDishes]);
  const visible = useMemo(
    () =>
      allDishes.filter(
        (dish) =>
          (canteenFilter === '全部' || dish.canteen === canteenFilter) &&
          (tasteFilter === '全部' || dish.tags.includes(tasteFilter)),
      ),
    [allDishes, canteenFilter, tasteFilter],
  );

  const handleRandom = () => {
    if (spinning || allDishes.length === 0) return;
    setSpinning(true);
    setRecommend(null);
    let tick = 0;
    const interval = window.setInterval(() => {
      setFace(DICE_FACES[tick % DICE_FACES.length]);
      tick += 1;
    }, 90);
    window.setTimeout(() => {
      window.clearInterval(interval);
      const pick = allDishes[Math.floor(Math.random() * allDishes.length)];
      setFace(pick.emoji);
      setRecommend(pick);
      setSpinning(false);
    }, 950);
  };

  const handleFav = (dishId: string) => {
    const nowFav = toggleFavorite(userId, dishId);
    setFavIds((prev) => {
      const next = new Set(prev);
      if (nowFav) next.add(dishId);
      else next.delete(dishId);
      return next;
    });
  };

  const toggleExpand = (dishId: string) => {
    if (expandedId === dishId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(dishId);
    setRating(5);
    setComment('');
  };

  const submitReview = (dish: Dish) => {
    const moderation = moderateText(comment);
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    const review: DishReview = {
      id: genId(),
      userId,
      dishId: dish.id,
      rating,
      comment: comment.trim(),
      createdAt: Date.now(),
    };
    const nextReviews = [review, ...allReviews];
    const dishReviewsForDish = nextReviews.filter((item) => item.dishId === dish.id);
    const avg = Number(
      (dishReviewsForDish.reduce((sum, item) => sum + item.rating, 0) / dishReviewsForDish.length).toFixed(1),
    );
    const nextDishes = allDishes.map((item) =>
      item.id === dish.id ? { ...item, avgRating: avg } : item,
    );
    db.saveCollection<DishReview>('dishReviews', nextReviews);
    db.saveCollection<Dish>('dishes', nextDishes);
    setAllReviews(nextReviews);
    setAllDishes(nextDishes);
    setComment('');
  };

  return (
    <FeatureLayout title="食堂推荐" icon="🍚" desc="今天吃什么，菜品评分推荐">
      <div className="space-y-3">
        {/* 演示数据小字 */}
        <p className="text-center text-[10px] text-gray-400">{DEMO_NOTE}</p>

        {/* 随机推荐 */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
          <div className="flex items-center gap-3">
            <span className={`text-3xl transition-transform ${spinning ? 'animate-spin' : ''}`}>{face}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-gray-700">今天吃什么？</p>
              <p className="mt-0.5 text-[10px] text-gray-400">让骰子帮你决定</p>
            </div>
            <button
              type="button"
              onClick={handleRandom}
              disabled={spinning}
              className="shrink-0 rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-medium text-white shadow-sm shadow-blue-200 transition hover:bg-blue-700 disabled:opacity-60"
            >
              {spinning ? '抽取中…' : '今天吃什么'}
            </button>
          </div>
          {recommend && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 ring-1 ring-blue-100">
              <span className="text-xl">{recommend.emoji}</span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-blue-700">推荐：{recommend.name}</p>
                <p className="text-[10px] text-blue-500">
                  {recommend.canteen} · {recommend.window} · ¥{recommend.price}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* 食堂 Tab */}
        <div className="flex flex-wrap gap-1.5">
          {canteens.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={`食堂 ${item}`}
              onClick={() => setCanteenFilter(item)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                canteenFilter === item ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 ring-1 ring-gray-100'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* 口味标签筛选 */}
        <div className="flex flex-wrap gap-1.5">
          {tastes.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-label={`口味 ${tag}`}
              onClick={() => setTasteFilter(tag)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-medium transition ${
                tasteFilter === tag ? 'bg-emerald-500 text-white' : 'bg-white text-gray-500 ring-1 ring-gray-100'
              }`}
            >
              {tag === '全部' ? '全部口味' : `# ${tag}`}
            </button>
          ))}
        </div>

        {/* 菜品列表 */}
        {visible.length === 0 ? (
          <p className="rounded-2xl bg-white py-10 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">🍚</span>
            没有符合条件的菜品
          </p>
        ) : (
          <div className="space-y-2.5">
            {visible.map((dish) => {
              const expanded = expandedId === dish.id;
              const faved = favIds.has(dish.id);
              const reviewsForDish = allReviews
                .filter((item) => item.dishId === dish.id)
                .sort((a, b) => b.createdAt - a.createdAt);
              return (
                <div key={dish.id} data-dish={dish.id} className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => toggleExpand(dish.id)}
                      aria-label="展开评价"
                      className="flex min-w-0 flex-1 items-start gap-2 text-left"
                    >
                      <span className="text-2xl">{dish.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-gray-800">{dish.name}</h3>
                          <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-amber-500">
                            <Star size={11} fill="currentColor" /> {dish.avgRating.toFixed(1)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          {dish.canteen} · {dish.window} · ¥{dish.price}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {dish.tags.map((tag) => (
                            <span key={tag} className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500">
                              # {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFav(dish.id)}
                      aria-label="想吃"
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium transition ${
                        faved ? 'bg-rose-50 text-rose-500 ring-1 ring-rose-100' : 'bg-gray-50 text-gray-500 ring-1 ring-gray-100'
                      }`}
                    >
                      🍚 {faved ? '已想吃' : '想吃'}
                    </button>
                  </div>

                  {expanded && (
                    <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">
                      {reviewsForDish.length === 0 ? (
                        <p className="text-[11px] text-gray-400">还没有评价，来写第一条吧</p>
                      ) : (
                        <div className="space-y-1.5">
                          {reviewsForDish.map((review) => (
                            <div key={review.id} className="rounded-xl bg-gray-50 px-2.5 py-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-medium text-gray-600">
                                  {userNames.get(review.userId) || '同学'}
                                </span>
                                <span className="text-[10px] text-amber-500">
                                  {'★'.repeat(review.rating)}
                                  <span className="text-gray-300">{'★'.repeat(5 - review.rating)}</span>
                                </span>
                              </div>
                              {review.comment && (
                                <p className="mt-0.5 text-[11px] leading-4 text-gray-500">{review.comment}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            key={value}
                            type="button"
                            aria-label={`评分 ${value}`}
                            onClick={() => setRating(value)}
                            className={value <= rating ? 'text-amber-400' : 'text-gray-200'}
                          >
                            <Star size={16} fill="currentColor" />
                          </button>
                        ))}
                        <span className="ml-1 text-[10px] text-gray-400">{rating} 星</span>
                      </div>
                      <textarea
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        placeholder="写点评价…"
                        rows={2}
                        className="w-full resize-none rounded-xl bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                      />
                      <button
                        type="button"
                        onClick={() => submitReview(dish)}
                        className="w-full rounded-xl bg-blue-600 py-1.5 text-[11px] font-medium text-white"
                      >
                        提交评价
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </FeatureLayout>
  );
}
