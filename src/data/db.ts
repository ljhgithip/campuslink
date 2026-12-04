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
} from './seed';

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
  | 'searchHistory';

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
  reviews: [],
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
};

const cache: Partial<Record<CollectionKey, unknown[]>> = {};
const subscribers = new Set<() => void>();

let initialized = false;
let storageAvailable = false;
let storageWarningShown = false;
let isWriting = false;
let channel: BroadcastChannel | null = null;

const storageKey = (key: CollectionKey) => `${STORAGE_PREFIX}${key}`;

function isQuotaExceededError(error: unknown): boolean {
  const name = (error as { name?: string } | null)?.name;
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED';
}

function warnQuotaExceeded(): void {
  window.alert('浏览器本地存储空间已满，请点击重置演示数据');
}

function warnStorageUnavailable(): void {
  if (storageWarningShown) return;
  storageWarningShown = true;
  window.alert('当前浏览器模式限制本地存储，请切换普通模式');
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

function readCollection<T>(key: CollectionKey): T[] {
  const raw = localStorage.getItem(storageKey(key));
  if (raw === null) return [...(SEED_DATA[key] ?? [])] as T[];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [...(SEED_DATA[key] ?? [])] as T[];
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
  if (canBroadcast()) {
    channel = new BroadcastChannel(BROADCAST_CHANNEL);
    channel.onmessage = handleExternalChange;
    return;
  }
  // 不支持 BroadcastChannel 时退化为 storage 事件（同样不会在本标签页触发）
  window.addEventListener('storage', (event) => {
    if (event.key && event.key.startsWith(STORAGE_PREFIX)) {
      handleExternalChange();
    }
  });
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
  return (cache[key] ?? []) as T[];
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

  notifySubscribers();

  isWriting = true;
  try {
    channel?.postMessage({ type: 'reset' });
  } finally {
    isWriting = false;
  }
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
