import { Link, useNavigate } from 'react-router-dom';
import GenericList from './GenericList';
import { wants } from '../data/configs';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import { matchIdleProducts } from '../lib/ai';
import { useSubmitGuard } from '../hooks/useSubmitGuard';
import type { Conversation, Message } from '../types';

const genId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// 求购专区：复用 GenericList 的列表 / 发布 / 审核，额外提供「我来接单」和本地匹配推荐
export default function WantsBoard() {
  const navigate = useNavigate();
  const { currentUser } = useApp();
  const currentUserId = currentUser?.id ?? db.getCurrentUserId();
  const { busy, tryStart } = useSubmitGuard();

  // 我来接单：复用与求购人的私聊会话，把求购上下文作为开场消息带过去
  const handleAccept = (item: Record<string, unknown>) => {
    if (!tryStart()) return;
    const authorId = String(item.authorId ?? '');
    if (!authorId) {
      alert('这条求购缺少发布人信息，无法发起私聊');
      return;
    }
    if (authorId === currentUserId) {
      alert('这是你自己发布的求购');
      return;
    }

    try {
      db.assertNotBanned(currentUserId);
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return;
    }

    const title = String(item.title ?? '');
    const budget = Number(item.budget);
    const note = `我来接单：你求购的「${title}」${
      Number.isFinite(budget) ? `（心理价位 ¥${budget}）` : ''
    }，我这边有合适的闲置，方便聊聊吗？`;

    const now = Date.now();
    const conversations = db.getCollection<Conversation>('conversations');
    const existing = conversations.find(
      (conversation) =>
        conversation.type === 'private' &&
        !conversation.productId &&
        conversation.members.includes(currentUserId) &&
        conversation.members.includes(authorId),
    );
    const conversationId = existing?.id ?? genId('conv');

    if (existing) {
      db.saveCollection<Conversation>(
        'conversations',
        conversations.map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, lastMessage: note, updatedAt: now }
            : conversation,
        ),
      );
    } else {
      db.saveCollection<Conversation>('conversations', [
        {
          id: conversationId,
          type: 'private',
          members: [currentUserId, authorId],
          lastMessage: note,
          updatedAt: now,
        },
        ...conversations,
      ]);
    }

    const message: Message = {
      id: genId('m'),
      conversationId,
      senderId: currentUserId,
      type: 'text',
      content: note,
      isRead: false,
      createdAt: now,
    };
    db.saveCollection<Message>('messages', [
      ...db.getCollection<Message>('messages'),
      message,
    ]);

    db.loadAll();
    navigate(`/chat/${conversationId}`);
  };

  return (
    <GenericList
      {...wants}
      buildItem={() => ({ authorId: currentUserId, createdAt: Date.now() })}
      renderCardAction={(item) => {
        const isMine = String(item.authorId ?? '') === currentUserId;
        return (
          <button
            type="button"
            disabled={isMine || busy}
            onClick={() => handleAccept(item)}
            className="w-full rounded-lg bg-blue-600 py-1.5 text-[11px] font-medium text-white transition active:scale-[0.99] disabled:bg-gray-200 disabled:text-gray-400"
          >
            {isMine ? '我发布的求购' : busy ? '处理中…' : '我来接单'}
          </button>
        );
      }}
      renderMatches={(values) => {
        const matched = matchIdleProducts(`${values.title ?? ''} ${values.desc ?? ''}`, 3);
        if (matched.length === 0) {
          return <p className="text-[11px] text-gray-400">暂时没有匹配的闲置，稍后再来看看</p>;
        }
        return (
          <div className="space-y-2">
            <p className="text-[11px] text-gray-400">
              求购已发布，根据「{values.title}」从在售闲置里推荐：
            </p>
            {matched.map((product) => (
              <Link
                key={product.id}
                to={`/product/${product.id}`}
                className="flex items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2 transition hover:bg-gray-100"
              >
                <span className="truncate text-xs text-gray-700">{product.title}</span>
                <span className="shrink-0 text-xs font-semibold text-rose-500">
                  ¥{product.price}
                </span>
              </Link>
            ))}
          </div>
        );
      }}
    />
  );
}
