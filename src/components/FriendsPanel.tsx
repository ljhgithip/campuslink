import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Search, UserPlus, X } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import { EmptyState } from './ListStates';
import type { Conversation, Friend, FriendRequest, User } from '../types';

type SearchState =
  | { status: 'idle' }
  | { status: 'notfound' }
  | { status: 'self' }
  | { status: 'friend' }
  | { status: 'found'; user: User };

export default function FriendsPanel() {
  const { users, currentUser } = useApp();
  const navigate = useNavigate();
  const myId = currentUser?.id ?? db.getCurrentUserId();

  const [version, setVersion] = useState(0);
  const [studentId, setStudentId] = useState('');
  const [searchState, setSearchState] = useState<SearchState>({ status: 'idle' });
  const [feedback, setFeedback] = useState('');
  const [busyKeys, setBusyKeys] = useState<string[]>([]);
  const lock = useRef<Set<string>>(new Set());

  // 跨标签同步：任意集合变更后重读好友与申请
  useEffect(() => db.subscribe(() => setVersion((value) => value + 1)), []);

  const friends = useMemo(
    () => db.getCollection<Friend>('friends').filter((item) => item.userId === myId),
    [myId, version],
  );
  const incoming = useMemo(
    () =>
      db
        .getCollection<FriendRequest>('friendRequests')
        .filter((request) => request.toId === myId && request.status === 'pending'),
    [myId, version],
  );
  const outgoing = useMemo(
    () =>
      db
        .getCollection<FriendRequest>('friendRequests')
        .filter((request) => request.fromId === myId && request.status === 'pending'),
    [myId, version],
  );

  const friendIds = useMemo(() => new Set(friends.map((item) => item.friendId)), [friends]);
  const friendUsers = friendIds.size
    ? users.filter((user) => friendIds.has(user.id))
    : [];

  const runOnce = (key: string, action: () => void) => {
    if (lock.current.has(key)) return;
    lock.current.add(key);
    setBusyKeys((keys) => [...keys, key]);
    try {
      action();
    } finally {
      lock.current.delete(key);
      setBusyKeys((keys) => keys.filter((item) => item !== key));
    }
  };

  const search = () => {
    const query = studentId.trim();
    setFeedback('');
    if (!query) {
      setSearchState({ status: 'idle' });
      return;
    }
    const target = users.find((user) => user.studentId === query);
    if (!target) {
      setSearchState({ status: 'notfound' });
      return;
    }
    if (target.id === myId) {
      setSearchState({ status: 'self' });
      return;
    }
    if (friendIds.has(target.id)) {
      setSearchState({ status: 'friend' });
      return;
    }
    setSearchState({ status: 'found', user: target });
  };

  const addFriend = (target: User) => {
    runOnce(`add-${target.id}`, () => {
      const already = db
        .getCollection<FriendRequest>('friendRequests')
        .some(
          (request) =>
            request.fromId === myId && request.toId === target.id && request.status === 'pending',
        );
      if (already) {
        setFeedback(`已向 ${target.name} 发送过申请，等待对方处理`);
        return;
      }
      const request: FriendRequest = {
        id: `fr-${Date.now()}`,
        fromId: myId,
        toId: target.id,
        status: 'pending',
        ts: Date.now(),
      };
      db.saveCollection<FriendRequest>('friendRequests', [
        ...db.getCollection<FriendRequest>('friendRequests'),
        request,
      ]);
      setFeedback(`已向 ${target.name} 发送好友申请`);
      setVersion((value) => value + 1);
    });
  };

  const accept = (request: FriendRequest) => {
    runOnce(`accept-${request.id}`, () => {
      const now = Date.now();
      const allFriends = db.getCollection<Friend>('friends');
      const exists = (a: string, b: string) =>
        allFriends.some((item) => item.userId === a && item.friendId === b);
      const additions: Friend[] = [];
      if (!exists(myId, request.fromId)) {
        additions.push({ id: `f-${now}-a`, userId: myId, friendId: request.fromId, ts: now });
      }
      if (!exists(request.fromId, myId)) {
        additions.push({ id: `f-${now}-b`, userId: request.fromId, friendId: myId, ts: now });
      }
      db.saveCollection<Friend>('friends', [...allFriends, ...additions]);
      db.saveCollection<FriendRequest>(
        'friendRequests',
        db
          .getCollection<FriendRequest>('friendRequests')
          .map((item) => {
            if (item.id === request.id) return { ...item, status: 'accepted' as const };
            // 双方已成为好友后，反向的待处理申请一并视为通过，避免残留
            const isReversePending =
              item.status === 'pending' &&
              ((item.fromId === myId && item.toId === request.fromId) ||
                (item.fromId === request.fromId && item.toId === myId));
            return isReversePending ? { ...item, status: 'accepted' as const } : item;
          }),
      );
      const from = users.find((user) => user.id === request.fromId);
      setFeedback(`已通过 ${from?.name ?? '同学'} 的好友申请`);
      setVersion((value) => value + 1);
    });
  };

  const reject = (request: FriendRequest) => {
    runOnce(`reject-${request.id}`, () => {
      db.saveCollection<FriendRequest>(
        'friendRequests',
        db
          .getCollection<FriendRequest>('friendRequests')
          .map((item) => (item.id === request.id ? { ...item, status: 'rejected' } : item)),
      );
      setVersion((value) => value + 1);
    });
  };

  const openChat = (friendId: string) => {
    const conversation = db
      .getCollection<Conversation>('conversations')
      .find(
        (item) =>
          item.type === 'private' &&
          !item.productId &&
          item.members.length === 2 &&
          item.members.includes(myId) &&
          item.members.includes(friendId),
      );
    if (conversation) {
      navigate(`/chat/${conversation.id}`);
      return;
    }
    const id = `conv-friend-${[myId, friendId].sort().join('-')}`;
    const created: Conversation = {
      id,
      type: 'private',
      members: [myId, friendId],
      lastMessage: '你们已经是好友了，打个招呼吧',
      updatedAt: Date.now(),
    };
    db.saveCollection<Conversation>('conversations', [
      ...db.getCollection<Conversation>('conversations'),
      created,
    ]);
    navigate(`/chat/${id}`);
  };

  const pendingToTarget = (targetId: string) =>
    outgoing.some((request) => request.toId === targetId);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-700">
          <UserPlus size={14} className="text-blue-500" />
          添加好友
        </h2>
        <div className="flex gap-2">
          <input
            value={studentId}
            onChange={(event) => {
              setStudentId(event.target.value);
              setSearchState({ status: 'idle' });
              setFeedback('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') search();
            }}
            placeholder="输入学号，如 20230102"
            className="h-9 min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs outline-none focus:border-blue-400"
          />
          <button
            type="button"
            onClick={search}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-medium text-white"
          >
            <Search size={12} />
            搜索
          </button>
        </div>

        {searchState.status === 'notfound' && (
          <p className="mt-2 text-[11px] text-gray-400">没有找到这个学号，检查一下再试试。</p>
        )}
        {searchState.status === 'self' && (
          <p className="mt-2 text-[11px] text-gray-400">这是你自己的学号。</p>
        )}
        {searchState.status === 'friend' && (
          <p className="mt-2 text-[11px] text-gray-400">你们已经是好友了。</p>
        )}
        {feedback && <p className="mt-2 text-[11px] text-emerald-600">{feedback}</p>}

        {searchState.status === 'found' && (
          <div className="mt-2.5 flex items-center gap-2.5 rounded-xl bg-gray-50 px-3 py-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-lg">
              {searchState.user.avatar}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-gray-800">
                {searchState.user.name}
              </div>
              <div className="text-[10px] text-gray-400">学号 {searchState.user.studentId}</div>
            </div>
            <button
              type="button"
              onClick={() => addFriend(searchState.user)}
              disabled={pendingToTarget(searchState.user.id) || busyKeys.includes(`add-${searchState.user.id}`)}
              className="shrink-0 rounded-lg bg-blue-600 px-2.5 py-1 text-[10px] font-medium text-white disabled:bg-gray-300"
            >
              {pendingToTarget(searchState.user.id) ? '已申请' : '添加'}
            </button>
          </div>
        )}
      </section>

      {incoming.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-gray-700">待处理申请</h2>
          <div className="space-y-2">
            {incoming.map((request) => {
              const from = users.find((user) => user.id === request.fromId);
              const busy =
                busyKeys.includes(`accept-${request.id}`) ||
                busyKeys.includes(`reject-${request.id}`);
              return (
                <div
                  key={request.id}
                  className="flex items-center gap-2.5 rounded-2xl bg-orange-50 px-3.5 py-2.5 ring-1 ring-orange-100"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg">
                    {from?.avatar ?? '👤'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-gray-800">
                      {from?.name ?? '同学'}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      学号 {from?.studentId ?? '--'} · 请求加你为好友
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => accept(request)}
                    disabled={busy}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white disabled:bg-gray-300"
                    aria-label="同意好友申请"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => reject(request)}
                    disabled={busy}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-200 text-gray-500 disabled:opacity-50"
                    aria-label="拒绝好友申请"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-gray-700">我的好友 · {friendUsers.length}</h2>
        {friendUsers.length === 0 ? (
          <EmptyState emoji="👥" text="还没有好友，输入学号添加同学吧" />
        ) : (
          <div className="divide-y divide-gray-50 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            {friendUsers.map((friend) => (
              <button
                key={friend.id}
                type="button"
                onClick={() => openChat(friend.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-gray-50"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl">
                  {friend.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-gray-800">{friend.name}</div>
                  <div className="mt-0.5 text-[10px] text-gray-400">
                    学号 {friend.studentId}
                  </div>
                </div>
                <span className="shrink-0 text-[10px] text-blue-500">发消息 →</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
