import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as db from '../data/db';
import BroadcastNotice from '../components/BroadcastNotice';
import type {
  Channel,
  Conversation,
  Favorite,
  Message,
  MoodPost,
  Product,
  Review,
  SceneryPost,
  User,
  ViolationRecord,
} from '../types';

interface AppData {
  users: User[];
  products: Product[];
  messages: Message[];
  conversations: Conversation[];
  channels: Channel[];
  reviews: Review[];
  moodPosts: MoodPost[];
  sceneryPosts: SceneryPost[];
  violationRecords: ViolationRecord[];
  favorites: Favorite[];
}

export interface AppContextValue extends AppData {
  currentUser: User | null;
  currentUserId: string;
  isBanned: boolean;
  supportsBroadcast: boolean;
  storageIssue: db.StorageIssue;
}

// 每次事件都全量读取所有集合，不做增量合并
function readSnapshot(): AppData {
  return {
    users: db.getCollection<User>('users'),
    products: db.getCollection<Product>('products'),
    messages: db.getCollection<Message>('messages'),
    conversations: db.getCollection<Conversation>('conversations'),
    channels: db.getCollection<Channel>('channels'),
    reviews: db.getCollection<Review>('reviews'),
    moodPosts: db.getCollection<MoodPost>('moodPosts'),
    sceneryPosts: db.getCollection<SceneryPost>('sceneryPosts'),
    violationRecords: db.getCollection<ViolationRecord>('violationRecords'),
    favorites: db.getCollection<Favorite>('favorites'),
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => {
    // 初始化：全量加载（首次运行会写入种子数据）
    db.loadAll();
    return readSnapshot();
  });
  const [currentUserId] = useState(() => db.getCurrentUserId());
  const [supportsBroadcast] = useState(() => db.canBroadcast());
  const [storageIssue, setStorageIssue] = useState(() => db.getStorageIssue());

  // 订阅跨标签页变更：db 内部已全量重读 localStorage，这里只做全量快照映射
  useEffect(
    () =>
      db.subscribe(() => {
        setData(readSnapshot());
        setStorageIssue(db.getStorageIssue());
      }),
    [],
  );

  const currentUser = useMemo(
    () => data.users.find((user) => user.id === currentUserId) ?? data.users[0] ?? null,
    [data.users, currentUserId],
  );

  const isBanned = Boolean(
    currentUser?.bannedUntil && currentUser.bannedUntil > Date.now(),
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ...data,
      currentUser,
      currentUserId,
      isBanned,
      supportsBroadcast,
      storageIssue,
    }),
    [data, currentUser, currentUserId, isBanned, supportsBroadcast, storageIssue],
  );

  return (
    <AppContext.Provider value={value}>
      {!supportsBroadcast && (
        <BroadcastNotice message="当前环境不支持多标签实时同步，请手动刷新页面查看最新数据" />
      )}
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp 必须在 AppProvider 内部使用');
  return value;
}
