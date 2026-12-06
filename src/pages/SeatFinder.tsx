import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  MapPin,
  Sparkles,
  Star,
} from 'lucide-react';
import * as db from '../data/db';
import type { FavoriteVenue, SeatHold, SeatVenue } from '../data/db';
import Breadcrumb from '../components/Breadcrumb';

/**
 * 校园座位查询（本地演示数据）
 *
 * 单一事实源：computeVenueStatus 算出每个座位的状态，
 * 卡片空位数、进度条、智能推荐、座位网格全部从它取数，禁止各算各的。
 */

type TimeKey = 'now' | 'later' | 'tonight';

// 不同时间段的空位比例系数：现在=原始，越晚空位越少
const TIME_FACTOR: Record<TimeKey, number> = {
  now: 1,
  later: 0.8,
  tonight: 0.6,
};

const TIME_LABEL: Record<TimeKey, string> = {
  now: '现在',
  later: '1小时后',
  tonight: '今晚',
};

const HOLD_MINUTES = 30;

type TypeFilter = 'all' | SeatVenue['type'];

const TYPE_TABS: { key: TypeFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'classroom', label: '教室' },
  { key: 'dining', label: '餐厅' },
  { key: 'library', label: '图书馆' },
  { key: 'study', label: '自习室' },
];

const TYPE_EMOJI: Record<SeatVenue['type'], string> = {
  classroom: '🎓',
  dining: '🍚',
  library: '📚',
  study: '✏️',
};

// 卡片左上角图标底色，沿用项目现有彩色软底（深色模式已在 index.css 适配）
const TYPE_ICON_CLASS: Record<SeatVenue['type'], string> = {
  classroom: 'bg-blue-50 text-blue-600',
  dining: 'bg-orange-50 text-orange-600',
  library: 'bg-emerald-50 text-emerald-600',
  study: 'bg-purple-50 text-purple-600',
};

type SeatState = 'free' | 'occupied' | 'mine';
type SeatCell = { seatNo: number; state: SeatState; expiresAt?: number };
type VenueStatus = {
  seats: SeatCell[];
  free: number;
  occupied: number;
  mine: number;
};

type AdjustedVenue = SeatVenue & VenueStatus;

function clampFree(free: number, total: number): number {
  return Math.max(0, Math.min(total, Math.round(free)));
}

// ===== 确定性占用：venue.id 哈希 + 洗牌，同一 venue 每次结果一致，target 增大时取前缀单调增长 =====
function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const orderCache = new Map<string, number[]>();

function shuffledSeatOrder(id: string, total: number): number[] {
  const key = `${id}:${total}`;
  const cached = orderCache.get(key);
  if (cached) return cached;
  const order = Array.from({ length: total }, (_, i) => i + 1);
  const rng = mulberry32(hashSeed(id));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  orderCache.set(key, order);
  return order;
}

function deterministicOccupied(id: string, total: number, target: number): Set<number> {
  const order = shuffledSeatOrder(id, total);
  const n = Math.max(0, Math.min(total, Math.round(target)));
  return new Set(order.slice(0, n));
}

function formatCountdown(expiresAt: number, now: number): string {
  const ms = Math.max(0, expiresAt - now);
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * 统一座位状态计算（单一事实源）：
 * 1) 按时间段折算目标占用数，与第三步卡片口径完全一致（free = round((total-occupied)*factor)）
 * 2) 确定性选出 target 个 occupied 座位（venue.id 哈希，刷新不跳变）
 * 3) 当前用户未过期的 seatHolds 标为 mine（优先级最高，也算已占）
 * 4) free = total - occupied - mine
 */
function computeVenueStatus(
  venue: SeatVenue,
  factor: number,
  now: number,
  holds: SeatHold[],
  userId: string,
): VenueStatus {
  const baseFree = venue.total - venue.occupied;
  const freeCount = clampFree(baseFree * factor, venue.total);
  const targetOccupied = venue.total - freeCount;

  const occupiedSet = deterministicOccupied(venue.id, venue.total, targetOccupied);

  const mineMap = new Map<number, number>(); // seatNo -> expiresAt
  for (const hold of holds) {
    if (hold.venueId === venue.id && hold.userId === userId && hold.expiresAt > now) {
      mineMap.set(hold.seatNo, hold.expiresAt);
    }
  }

  const seats: SeatCell[] = [];
  let occupiedCount = 0;
  let mineCount = 0;
  for (let no = 1; no <= venue.total; no++) {
    if (mineMap.has(no)) {
      seats.push({ seatNo: no, state: 'mine', expiresAt: mineMap.get(no) });
      mineCount++;
    } else if (occupiedSet.has(no)) {
      seats.push({ seatNo: no, state: 'occupied' });
      occupiedCount++;
    } else {
      seats.push({ seatNo: no, state: 'free' });
    }
  }
  const free = venue.total - occupiedCount - mineCount;
  return { seats, free, occupied: occupiedCount, mine: mineCount };
}

export default function SeatFinder() {
  const [venues, setVenues] = useState<SeatVenue[]>(() =>
    db.getCollection<SeatVenue>('seatVenues'),
  );
  const [holds, setHolds] = useState<SeatHold[]>(() =>
    db.getCollection<SeatHold>('seatHolds'),
  );
  const [favoriteVenues, setFavoriteVenues] = useState<FavoriteVenue[]>(() =>
    db.getCollection<FavoriteVenue>('favoriteVenues'),
  );
  const [now, setNow] = useState(() => Date.now());
  const [timeKey, setTimeKey] = useState<TimeKey>('now');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingHold, setPendingHold] = useState<{ venueId: string; seatNo: number } | null>(
    null,
  );
  const [pendingCancel, setPendingCancel] = useState<{
    venueId: string;
    seatNo: number;
  } | null>(null);

  // 订阅数据层：跨标签变更 / 重置演示数据时全量重读
  useEffect(
    () =>
      db.subscribe(() => {
        setVenues(db.getCollection<SeatVenue>('seatVenues'));
        setHolds(db.getCollection<SeatHold>('seatHolds'));
        setFavoriteVenues(db.getCollection<FavoriteVenue>('favoriteVenues'));
      }),
    [],
  );

  // 每秒刷新：驱动倒计时 + 过期保留清理
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 清理已过期的保留，避免 seatHolds 无限累积
  useEffect(() => {
    const all = db.getCollection<SeatHold>('seatHolds');
    const active = all.filter((hold) => hold.expiresAt > now);
    if (active.length !== all.length) {
      db.saveCollection<SeatHold>('seatHolds', active);
      setHolds(active);
    }
  }, [now]);

  const currentUserId = db.getCurrentUserId();

  // 所有场地的状态统一从 computeVenueStatus 取（卡片/进度条/推荐/网格同源）
  const adjusted = useMemo<AdjustedVenue[]>(() => {
    const factor = TIME_FACTOR[timeKey];
    return venues.map((venue) => ({
      ...venue,
      ...computeVenueStatus(venue, factor, now, holds, currentUserId),
    }));
  }, [venues, timeKey, now, holds, currentUserId]);

  const filtered = useMemo(
    () =>
      typeFilter === 'all'
        ? adjusted
        : adjusted.filter((venue) => venue.type === typeFilter),
    [adjusted, typeFilter],
  );

  const typeCounts = useMemo(() => {
    const counts: Record<TypeFilter, number> = {
      all: venues.length,
      classroom: 0,
      dining: 0,
      library: 0,
      study: 0,
    };
    for (const venue of venues) counts[venue.type] += 1;
    return counts;
  }, [venues]);

  // 智能推荐：最空 = 空置率（空位/总数）最高，并列取绝对空位更多、再取列表靠前
  const recommendation = useMemo<AdjustedVenue | null>(() => {
    if (adjusted.length === 0) return null;
    let best = adjusted[0];
    let bestRatio = best.free / best.total;
    for (let i = 1; i < adjusted.length; i++) {
      const venue = adjusted[i];
      const ratio = venue.free / venue.total;
      if (ratio > bestRatio || (ratio === bestRatio && venue.free > best.free)) {
        best = venue;
        bestRatio = ratio;
      }
    }
    return best;
  }, [adjusted]);

  const favoriteIds = useMemo(
    () =>
      new Set(
        favoriteVenues
          .filter((fav) => fav.userId === currentUserId)
          .map((fav) => fav.venueId),
      ),
    [favoriteVenues, currentUserId],
  );

  const selectedVenue = selectedId
    ? adjusted.find((venue) => venue.id === selectedId) ?? null
    : null;

  const pendingHoldVenue = pendingHold
    ? venues.find((v) => v.id === pendingHold.venueId)
    : null;

  const toggleFavorite = (venueId: string) => {
    const list = db.getCollection<FavoriteVenue>('favoriteVenues');
    const exists = list.some(
      (fav) => fav.userId === currentUserId && fav.venueId === venueId,
    );
    const next = exists
      ? list.filter((fav) => !(fav.userId === currentUserId && fav.venueId === venueId))
      : [
          ...list,
          {
            id: `fv_${currentUserId}_${venueId}_${Date.now()}`,
            userId: currentUserId,
            venueId,
            createdAt: Date.now(),
          },
        ];
    db.saveCollection<FavoriteVenue>('favoriteVenues', next);
    setFavoriteVenues(next); // 同标签直接更新；跨标签靠 subscribe 重读
  };

  const confirmHold = () => {
    if (!pendingHold) return;
    const createdAt = Date.now();
    const hold: SeatHold = {
      id: `hold_${pendingHold.venueId}_${pendingHold.seatNo}_${currentUserId}_${createdAt}`,
      venueId: pendingHold.venueId,
      seatNo: pendingHold.seatNo,
      userId: currentUserId,
      createdAt,
      expiresAt: createdAt + HOLD_MINUTES * 60 * 1000,
    };
    const next = [...db.getCollection<SeatHold>('seatHolds'), hold];
    db.saveCollection<SeatHold>('seatHolds', next);
    setHolds(next);
    setNow(Date.now());
    setPendingHold(null);
  };

  const confirmCancel = () => {
    if (!pendingCancel) return;
    const next = db
      .getCollection<SeatHold>('seatHolds')
      .filter(
        (hold) =>
          !(
            hold.venueId === pendingCancel.venueId &&
            hold.seatNo === pendingCancel.seatNo &&
            hold.userId === currentUserId
          ),
      );
    db.saveCollection<SeatHold>('seatHolds', next);
    setHolds(next);
    setPendingCancel(null);
  };

  const scrollToVenue = (id: string) => {
    const el = document.getElementById(`venue-${id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="space-y-4">
      <Breadcrumb items={[{ label: '首页', to: '/' }, { label: '座位查询' }]} />

      {/* 顶部标题 */}
      <div className="flex items-center gap-2">
        <Link
          to="/"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-100"
          aria-label="返回首页"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-semibold text-gray-800">校园座位查询</h1>
          <p className="text-[11px] text-gray-400">实时空位 · 演示数据</p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-lg text-emerald-600">
          🪑
        </span>
      </div>

      {/* 智能推荐条 */}
      {recommendation && (
        <button
          type="button"
          onClick={() => scrollToVenue(recommendation.id)}
          className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-orange-50 via-amber-50 to-white px-4 py-3 text-left shadow-sm ring-1 ring-orange-100 transition hover:shadow-md"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-orange-500 shadow-sm">
            <Sparkles size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] text-orange-500">智能推荐</span>
            <span className="mt-0.5 block truncate text-[12px] font-semibold text-gray-800">
              {TIME_LABEL[timeKey]}最空的是 {recommendation.name}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block text-lg font-bold leading-none text-orange-500">
              {recommendation.free}
            </span>
            <span className="mt-0.5 block text-[10px] text-gray-500">个空位</span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-orange-400" />
        </button>
      )}

      {/* 时间段选择 */}
      <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-gray-100">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-medium text-gray-500">查看时段</span>
          <span className="text-[10px] text-gray-400">空位按时段估算</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(TIME_LABEL) as TimeKey[]).map((key) => {
            const active = timeKey === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTimeKey(key)}
                className={`rounded-xl py-2 text-[12px] font-medium transition ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-gray-50 text-gray-500'
                }`}
              >
                {TIME_LABEL[key]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 类型筛选 Tab */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {TYPE_TABS.map((tab) => {
          const active = typeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key)}
              className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                active
                  ? 'bg-gray-800 text-white'
                  : 'bg-white text-gray-500 ring-1 ring-gray-100'
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 text-[9px] ${
                  active ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-400'
                }`}
              >
                {typeCounts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* 场地卡片列表 */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white py-10 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">🪑</span>
            该类型暂无场地
          </div>
        ) : (
          filtered.map((venue) => {
            const freePct =
              venue.total > 0 ? Math.round((venue.free / venue.total) * 100) : 0;
            const isFav = favoriteIds.has(venue.id);
            return (
              <div
                key={venue.id}
                id={`venue-${venue.id}`}
                className="scroll-mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ${TYPE_ICON_CLASS[venue.type]}`}
                    >
                      {TYPE_EMOJI[venue.type]}
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-gray-800">
                        {venue.name}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-gray-400">
                        <MapPin size={10} className="shrink-0" />
                        <span className="truncate">{venue.location}</span>
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-gray-400">
                        <Clock size={10} className="shrink-0" />
                        {venue.openHours}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(venue.id)}
                    aria-label={isFav ? '取消收藏' : '收藏'}
                    aria-pressed={isFav}
                    className="shrink-0 rounded-full p-1"
                  >
                    <Star
                      size={18}
                      className={
                        isFav
                          ? 'fill-orange-400 text-orange-400'
                          : 'text-gray-300'
                      }
                    />
                  </button>
                </div>

                {/* 空位进度条：空闲占比，空闲 = 绿 #10B981 */}
                <div className="mt-3">
                  <div className="mb-1 flex items-end justify-between">
                    <span className="text-[11px] text-gray-500">
                      空位{' '}
                      <span className="text-base font-bold text-emerald-600">
                        {venue.free}
                      </span>
                      <span className="text-gray-400"> / {venue.total}</span>
                      {venue.mine > 0 && (
                        <span className="ml-1.5 text-[10px] text-orange-500">
                          我占 {venue.mine}
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-gray-400">{freePct}% 空闲</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${freePct}%` }}
                    />
                  </div>
                </div>

                {/* 标签 + 查看座位 */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-50 pt-2.5">
                  <div className="flex min-w-0 flex-wrap gap-1">
                    {venue.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-gray-50 px-2 py-0.5 text-[10px] text-gray-500 ring-1 ring-gray-100"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(venue.id)}
                    className="flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-medium text-white"
                  >
                    查看座位
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 页内详情：座位网格 + 占座交互 */}
      {selectedVenue && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg">{TYPE_EMOJI[selectedVenue.type]}</span>
              <h3 className="truncate text-sm font-semibold text-gray-800">
                {selectedVenue.name} · 座位详情
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-[11px] text-gray-400"
            >
              收起
            </button>
          </div>

          <div className="mt-2 flex items-center gap-3 text-[11px] text-gray-500">
            <span>
              空位{' '}
              <span className="font-semibold text-emerald-600">{selectedVenue.free}</span>
            </span>
            <span>
              占用{' '}
              <span className="font-semibold text-gray-500">{selectedVenue.occupied}</span>
            </span>
            {selectedVenue.mine > 0 && (
              <span>
                我的{' '}
                <span className="font-semibold text-orange-500">{selectedVenue.mine}</span>
              </span>
            )}
          </div>

          {/* 图例 */}
          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[10px] text-gray-500">
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded bg-emerald-500" /> 空闲
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded bg-gray-400" /> 占用
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded bg-orange-500" /> 我的
            </span>
          </div>

          {/* 6 列座位网格 */}
          <div className="mt-3 grid grid-cols-6 gap-1.5">
            {selectedVenue.seats.map((cell) => {
              const isMine = cell.state === 'mine';
              const clickable = cell.state !== 'occupied';
              return (
                <button
                  key={cell.seatNo}
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (cell.state === 'free') {
                      setPendingHold({ venueId: selectedVenue.id, seatNo: cell.seatNo });
                    } else if (isMine) {
                      setPendingCancel({ venueId: selectedVenue.id, seatNo: cell.seatNo });
                    }
                  }}
                  className={`flex aspect-square flex-col items-center justify-center rounded-lg text-[10px] font-medium transition ${
                    cell.state === 'free'
                      ? 'bg-emerald-500 text-white hover:brightness-95'
                      : isMine
                        ? 'bg-orange-500 text-white'
                        : 'cursor-not-allowed bg-gray-400 text-white/70'
                  }`}
                  aria-label={`座位 ${cell.seatNo} ${
                    cell.state === 'free' ? '空闲' : isMine ? '我的' : '占用'
                  }`}
                >
                  <span className="leading-none">{cell.seatNo}</span>
                  {isMine && cell.expiresAt !== undefined && (
                    <span className="mt-0.5 text-[8px] leading-none">
                      {formatCountdown(cell.expiresAt, now)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p className="mt-3 rounded-xl bg-amber-50/70 px-3 py-2 text-[10px] leading-4 text-amber-700 ring-1 ring-amber-100">
            演示数据，仅保存在本机浏览器，不反映真实占用或官方数据。临时保留 {HOLD_MINUTES}{' '}
            分钟，到期自动释放。
          </p>
        </div>
      )}

      <p className="rounded-2xl bg-amber-50/70 px-3.5 py-2.5 text-[10px] leading-4 text-amber-700 ring-1 ring-amber-100">
        演示数据，仅保存在本机浏览器，不反映真实占用或官方数据；数据来自本地种子与本地估算。
      </p>

      {/* 占座确认弹窗 */}
      {pendingHold && pendingHoldVenue && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6"
          onClick={() => setPendingHold(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-gray-800">临时保留 30 分钟？</h3>
            <p className="mt-1 text-[11px] text-gray-500">
              {pendingHoldVenue.name} · 座位号 {pendingHold.seatNo}
            </p>
            <p className="mt-2 text-[10px] text-gray-400">
              演示数据，仅保存在本机，不反映真实占用；到期自动释放。
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPendingHold(null)}
                className="flex-1 rounded-xl bg-gray-100 py-2 text-xs text-gray-600"
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmHold}
                className="flex-1 rounded-xl bg-orange-500 py-2 text-xs font-medium text-white"
              >
                确认保留
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 取消保留弹窗 */}
      {pendingCancel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6"
          onClick={() => setPendingCancel(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-gray-800">取消保留该座位？</h3>
            <p className="mt-1 text-[11px] text-gray-500">
              座位号 {pendingCancel.seatNo} · 取消后立即恢复为空闲
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPendingCancel(null)}
                className="flex-1 rounded-xl bg-gray-100 py-2 text-xs text-gray-600"
              >
                再想想
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                className="flex-1 rounded-xl bg-gray-700 py-2 text-xs font-medium text-white"
              >
                取消保留
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
