import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, SkeletonList } from '../components/ListStates';
import { useListStatus } from '../hooks/useListStatus';
import { useApp } from '../store/AppContext';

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

  const sortedConversations = [...conversations].sort(
    (a, b) => b.updatedAt - a.updatedAt,
  );

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-gray-800">消息</h1>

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
    </div>
  );
}
