import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, SkeletonList } from '../components/ListStates';
import FriendsPanel from '../components/FriendsPanel';
import { useListStatus } from '../hooks/useListStatus';
import { useApp } from '../store/AppContext';
import { AGENT_AVATARS } from '../lib/agentAvatar';

const formatTime = (timestamp: number) => {
  const date = new Date(timestamp);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

export default function ChatList() {
  const { conversations, channels, messages, users, currentUser } = useApp();
  const currentUserId = currentUser?.id ?? 'u1';
  const { status, retry } = useListStatus();
  const [tab, setTab] = useState<'messages' | 'friends'>('messages');

  const sortedConversations = [...conversations].sort(
    (a, b) => b.updatedAt - a.updatedAt,
  );

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-gray-800">消息</h1>

      <div className="flex rounded-full bg-gray-100 p-1">
        {([
          ['messages', '消息'],
          ['friends', '好友'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex-1 rounded-full py-1.5 text-xs font-medium transition ${
              tab === key ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'messages' && (
        <>
      <Link
        to="/agent"
        className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-orange-50 via-amber-50 to-white px-4 py-3 shadow-sm ring-1 ring-orange-100 transition hover:shadow-md"
      >
        <img src={AGENT_AVATARS.idle} alt="AI 小缘" className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold text-gray-800">AI 小缘</span>
            <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[9px] font-medium text-orange-600">
              本地助手
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-gray-500">
            估价 · 找闲置 · 校园热点，离线也能聊
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-orange-500 px-2.5 py-1 text-[10px] font-medium text-white">
          进入
        </span>
      </Link>

      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : (
        <>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-gray-700">私聊</h2>
        {sortedConversations.length === 0 ? (
          <EmptyState emoji="💬" text="还没有会话，去市场看看心仪的闲置吧" />
        ) : (
          <div className="divide-y divide-gray-50 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            {sortedConversations.map((conversation) => {
              const other = users.find(
                (user) =>
                  user.id !== currentUserId && conversation.members.includes(user.id),
              );
              const unread = messages.filter(
                (message) =>
                  message.conversationId === conversation.id &&
                  message.senderId !== currentUserId &&
                  !message.isRead,
              ).length;

              return (
                <Link
                  key={conversation.id}
                  to={`/chat/${conversation.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-gray-50"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl">
                    {other?.avatar ?? '💬'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-gray-800">
                        {other?.name ?? '同学'}
                      </span>
                      <span className="shrink-0 text-[10px] text-gray-400">
                        {formatTime(conversation.updatedAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-gray-400">
                        {conversation.lastMessage}
                      </span>
                      {unread > 0 && (
                        <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-medium text-white">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-gray-700">频道</h2>
        <div className="divide-y divide-gray-50 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
          {channels.map((channel) => {
            const channelMessages = messages
              .filter((message) => message.conversationId === channel.id)
              .sort((a, b) => b.createdAt - a.createdAt);
            const last = channelMessages[0];
            const unread = channelMessages.filter(
              (message) => message.senderId !== currentUserId && !message.isRead,
            ).length;

            return (
              <Link
                key={channel.id}
                to={`/chat/${channel.id}`}
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-gray-50"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-50 text-xl">
                  {channel.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-gray-800">
                      {channel.name}
                    </span>
                    <span className="shrink-0 text-[10px] text-gray-400">
                      {last ? formatTime(last.createdAt) : ''}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-gray-400">
                      {last ? last.content : '还没有消息，来说第一句吧'}
                    </span>
                    {unread > 0 && (
                      <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-medium text-white">
                        {unread}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
        </>
      )}
        </>
      )}

      {tab === 'friends' && <FriendsPanel />}
    </div>
  );
}
