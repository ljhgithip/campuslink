/**
 * CampusLink 数据层（唯一读写入口）
 *
 * 迁移说明：切换 Supabase / CloudBase 时，只需替换本文件，上层业务模块无需改动。
 * 本版的违规计数、禁言状态保存在客户端 localStorage；接入云端版后，这些校验
 * 必须迁移到服务端执行，客户端仅保留前置拦截与展示。
 *
 * 约定：业务模块只通过 getCollection / saveCollection 读写数据，不再新增
 * getUser / addProduct 之类的硬编码函数。
 * 所有 UGC 写入（聊天、发布、评论、失物、心情、风景）在调用 saveCollection 之前，
 * 必须先调用 assertNotBanned(userId)。
 */
import type { User } from '../types';
import {
  seedUsers,
  seedProducts,
  seedMessages,
  seedConversations,
  seedChannels,
  seedMoodPosts,
  seedSceneryPosts,
  seedWants,
  seedReviews,
  seedFriends,
  seedFriendRequests,
  seedFavorites,
  seedSeatVenues,
} from './seed';

// ===== 校园座位查询（本地演示数据）=====
export type SeatVenue = {
  id: string;
  name: string;
  type: 'classroom' | 'dining' | 'library' | 'study';
  location: string;
  total: number;
  occupied: number;
  openHours: string;
  tags: string[];
  updatedAt: number;
};

export type SeatHold = {
  id: string;
  venueId: string;
  seatNo: number;
  userId: string;
  createdAt: number;
  expiresAt: number;
};

// 场地收藏（独立于商品收藏 favorites）
export type FavoriteVenue = {
  id: string;
  userId: string;
  venueId: string;
  createdAt: number;
};

export type CollectionKey =
  | 'users'
  | 'products'
  | 'messages'
  | 'conversations'
  | 'channels'
  | 'reviews'
  | 'moodPosts'
  | 'sceneryPosts'
  | 'violationRecords'
  | 'lostFound'
  | 'errand'
  | 'events'
  | 'print'
  | 'buddy'
  | 'qa'
  | 'wants'
  | 'searchHistory'
  | 'agentChats'
  | 'friends'
  | 'friendRequests'
  | 'buddies'
  | 'favorites'
  | 'seatVenues'
  | 'seatHolds'
  | 'favoriteVenues'
  | 'classNotes'
  | 'wordBook'
  | 'wordProgress'
  | 'references'
  | 'experiences'
  | 'dishes'
  | 'dishReviews'
  | 'dietLogs'
  | 'fitnessPlans'
  | 'weightLogs'
  | 'checkinTypes'
  | 'checkins'
  | 'dutyTasks'
  | 'gameScores'
  | 'meritLog';

const COLLECTION_KEYS: CollectionKey[] = [
  'users',
  'products',
  'messages',
  'conversations',
  'channels',
  'reviews',
  'moodPosts',
  'sceneryPosts',
  'violationRecords',
  'lostFound',
  'errand',
  'events',
  'print',
  'buddy',
  'qa',
  'wants',
  'searchHistory',
  'agentChats',
  'friends',
  'friendRequests',
  'buddies',
  'favorites',
  'seatVenues',
  'seatHolds',
  'favoriteVenues',
  'classNotes',
  'wordBook',
  'wordProgress',
  'references',
  'experiences',
  'dishes',
  'dishReviews',
  'dietLogs',
  'fitnessPlans',
  'weightLogs',
  'checkinTypes',
  'checkins',
  'dutyTasks',
  'gameScores',
  'meritLog',
];

const STORAGE_PREFIX = 'campuslink_';
const CURRENT_USER_KEY = 'campuslink_currentUserId';
const DEFAULT_USER_ID = 'u1';
const BROADCAST_CHANNEL = 'campuslink_broadcast';

const SEED_DATA: Record<CollectionKey, unknown[]> = {
  users: seedUsers,
  products: seedProducts,
  messages: seedMessages,
  conversations: seedConversations,
  channels: seedChannels,
  reviews: seedReviews,
  moodPosts: seedMoodPosts,
  sceneryPosts: seedSceneryPosts,
  violationRecords: [],
  lostFound: [],
  errand: [],
  events: [],
  print: [],
  buddy: [],
  qa: [],
  wants: seedWants,
  searchHistory: [],
  agentChats: [],
  friends: seedFriends,
  friendRequests: seedFriendRequests,
  buddies: [],
  favorites: seedFavorites,
  seatVenues: seedSeatVenues,
  seatHolds: [],
  favoriteVenues: [],
  classNotes: [],
  wordBook: [],
  wordProgress: [],
  references: [],
  experiences: [],
  dishes: [],
  dishReviews: [],
  dietLogs: [],
  fitnessPlans: [],
  weightLogs: [],
  checkinTypes: [],
  checkins: [],
  dutyTasks: [],
  gameScores: [],
  meritLog: [],
};

const cache: Partial<Record<CollectionKey, unknown[]>> = {};
const subscribers = new Set<() => void>();

let initialized = false;
let storageAvailable = false;
let storageWarningShown = false;
// 'unavailable'：隐私模式等导致 localStorage 不可用；'quota'：写入超出配额
export type StorageIssue = 'unavailable' | 'quota' | null;
let storageIssue: StorageIssue = null;
let isWriting = false;
let channel: BroadcastChannel | null = null;

export function getStorageIssue(): StorageIssue {
  return storageIssue;
}

function setStorageIssue(issue: StorageIssue): void {
  storageIssue = issue;
  notifySubscribers();
}

const storageKey = (key: CollectionKey) => `${STORAGE_PREFIX}${key}`;

function isQuotaExceededError(error: unknown): boolean {
  const name = (error as { name?: string } | null)?.name;
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED';
}

function warnQuotaExceeded(): void {
  // 不再弹窗打断操作：由顶部提示条展示，并提供「重置演示数据」入口
  setStorageIssue('quota');
}

function warnStorageUnavailable(): void {
  if (storageWarningShown) return;
  storageWarningShown = true;
  setStorageIssue('unavailable');
}

function detectStorageAvailable(): boolean {
  try {
    const probe = `${STORAGE_PREFIX}__probe__`;
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

function seedCopy<T>(key: CollectionKey): T[] {
  const seed = SEED_DATA[key];
  return Array.isArray(seed) ? ([...seed] as T[]) : [];
}

function readCollection<T>(key: CollectionKey): T[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(storageKey(key));
  } catch {
    // 隐私模式下 getItem 也可能抛错，直接回退种子
    return seedCopy<T>(key);
  }
  if (raw === null) return seedCopy<T>(key);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return seedCopy<T>(key);
    // 过滤损坏的空元素，避免列表渲染读到 null / undefined 时崩溃
    const cleaned = parsed.filter((item) => item !== null && item !== undefined);
    return (cleaned.length === parsed.length ? parsed : cleaned) as T[];
  } catch {
    return seedCopy<T>(key);
  }
}

function notifySubscribers(): void {
  subscribers.forEach((callback) => {
    try {
      callback();
    } catch (error) {
      console.error('[campuslink] subscribe 回调执行失败', error);
    }
  });
}

export function canBroadcast(): boolean {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return false;
  try {
    const probe = new BroadcastChannel(BROADCAST_CHANNEL);
    probe.close();
    return true;
  } catch {
    return false;
  }
}

// 收到其他标签页的广播：全量重读；本标签页正在写入时跳过，避免循环刷新
function handleExternalChange(): void {
  if (isWriting) return;
  loadAll();
}

function setupBroadcast(): void {
  // storage 事件在数据真正同步到本标签页后才触发（事件触发时 localStorage 已是新值），
  // 是跨标签同步的可靠来源。始终监听它，避免 BroadcastChannel 先于 localStorage 同步到达时
  // 读到旧数据、且不再回补，导致“慢一拍”或丢更新。
  window.addEventListener('storage', (event) => {
    if (event.key && event.key.startsWith(STORAGE_PREFIX)) {
      handleExternalChange();
    }
  });
  // BroadcastChannel 作为低延迟补充，同样不会在本标签页触发
  if (canBroadcast()) {
    channel = new BroadcastChannel(BROADCAST_CHANNEL);
    channel.onmessage = handleExternalChange;
  }
}

function seedStorage(): void {
  for (const key of COLLECTION_KEYS) {
    const list = [...(SEED_DATA[key] ?? [])];
    localStorage.setItem(storageKey(key), JSON.stringify(list));
    cache[key] = list;
  }
}

function ensureInitialized(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  storageAvailable = detectStorageAvailable();
  if (!storageAvailable) {
    warnStorageUnavailable();
    return;
  }

  try {
    for (const key of COLLECTION_KEYS) {
      if (localStorage.getItem(storageKey(key)) === null) {
        const list = [...(SEED_DATA[key] ?? [])];
        localStorage.setItem(storageKey(key), JSON.stringify(list));
        cache[key] = list;
      } else {
        cache[key] = readCollection(key);
      }
    }
  } catch (error) {
    if (isQuotaExceededError(error)) {
      warnQuotaExceeded();
      return;
    }
    throw error;
  }

  setupBroadcast();
}

export function getCollection<T>(key: CollectionKey): T[] {
  ensureInitialized();
  const cached = cache[key];
  if (Array.isArray(cached) && cached.length > 0) return cached as T[];
  // 缓存为空（存储不可用、未初始化或数据损坏）时回读，仍取不到则回退种子数据
  const fallback = readCollection<T>(key);
  cache[key] = fallback as unknown[];
  return fallback;
}

export function saveCollection<T>(key: CollectionKey, list: T[]): void {
  ensureInitialized();

  if (!storageAvailable) {
    warnStorageUnavailable();
    return;
  }

  try {
    localStorage.setItem(storageKey(key), JSON.stringify(list));
  } catch (error) {
    if (isQuotaExceededError(error)) {
      warnQuotaExceeded();
      return;
    }
    throw error;
  }

  // 本标签页直接更新内存，不依赖广播通知自己
  cache[key] = list;

  // 写入成功说明配额已恢复，撤掉配额提示
  if (storageIssue === 'quota') {
    storageIssue = null;
    notifySubscribers();
  }

  // 写入完成后广播其他标签页，广播期间置位，收到广播的回调据此跳过刷新
  isWriting = true;
  try {
    channel?.postMessage({ type: 'change', key });
  } finally {
    isWriting = false;
  }
}

// 全量重读：仅由跨标签页广播或显式调用触发，读完后通知订阅者
export function loadAll(): void {
  ensureInitialized();
  if (!storageAvailable) return;

  for (const key of COLLECTION_KEYS) {
    cache[key] = readCollection(key);
  }
  notifySubscribers();
}

export function subscribe(callback: () => void): () => void {
  subscribers.add(callback);
  return () => {
    subscribers.delete(callback);
  };
}

export function resetDemo(): void {
  ensureInitialized();

  if (!storageAvailable) {
    warnStorageUnavailable();
    return;
  }

  try {
    seedStorage();
  } catch (error) {
    if (isQuotaExceededError(error)) {
      warnQuotaExceeded();
      return;
    }
    throw error;
  }

  storageIssue = null;
  notifySubscribers();

  isWriting = true;
  try {
    channel?.postMessage({ type: 'reset' });
  } finally {
    isWriting = false;
  }
}

// 一次性迁移：早期座位种子把两个图书馆场地标记为 study，
// 这里在启动时修正为 library；已修正时不做任何写入。
export function migrateSeatVenueTypes(): void {
  const libraryIds = new Set(['sv6', 'sv7']);
  const venues = getCollection<SeatVenue>('seatVenues');
  const needsFix = venues.some(
    (venue) => libraryIds.has(venue.id) && venue.type === 'study',
  );
  if (!needsFix) return;

  saveCollection<SeatVenue>(
    'seatVenues',
    venues.map((venue) =>
      libraryIds.has(venue.id) && venue.type === 'study'
        ? { ...venue, type: 'library' as const }
        : venue,
    ),
  );
}

// ===== 当前会话身份（只存 sessionStorage）=====
export function getCurrentUserId(): string {
  if (typeof window === 'undefined') return DEFAULT_USER_ID;
  try {
    return sessionStorage.getItem(CURRENT_USER_KEY) ?? DEFAULT_USER_ID;
  } catch {
    return DEFAULT_USER_ID;
  }
}

export function setCurrentUserId(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(CURRENT_USER_KEY, id);
  } catch {
    // 隐私模式下 sessionStorage 不可用时静默降级为默认用户
  }
}

// ===== 禁言校验：所有 UGC 写入前必须调用 =====
export function assertNotBanned(userId: string): void {
  const users = getCollection<User>('users');
  const user = users.find((item) => item.id === userId);
  if (user?.bannedUntil && user.bannedUntil > Date.now()) {
    throw new Error('账号禁言中，禁止发布');
  }
}

if (typeof window !== 'undefined') {
  ensureInitialized();
}
