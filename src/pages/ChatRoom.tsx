import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import ProductCardMessage from '../components/ProductCardMessage';
import { clampCredit } from '../types';
import type { Conversation, Message, Product, User } from '../types';
import { CRISIS_HELP_MESSAGE, moderateText, recordViolation } from '../lib/ai';
import { useSubmitGuard } from '../hooks/useSubmitGuard';

const DEFAULT_QUICK_PHRASES = ['还在吗？', '可以便宜一点吗？', '什么时候方便自提？', '好的，谢谢！'];
const MOOD_QUICK_PHRASES = ['抱抱你', '会好的', '我懂', '慢慢说，我在听'];
const TRADE_REQUEST_PREFIX = 'trade:request:';
const TRADE_DONE_PREFIX = 'trade:done:';

const genId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export default function ChatRoom() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { conversations, channels, messages, products, users, currentUser } = useApp();
  const [input, setInput] = useState('');
  const { busy: dealBusy, tryStart: tryStartDeal } = useSubmitGuard();
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const readSyncedRef = useRef('');

  const currentUserId = currentUser?.id ?? db.getCurrentUserId();
  const conversation = conversations.find((item) => item.id === id) ?? null;
  const channel = channels.find((item) => item.id === id) ?? null;

  const roomMessages = useMemo(
    () =>
      messages
        .filter((message) => message.conversationId === id)
        .sort((a, b) => a.createdAt - b.createdAt),
    [messages, id],
  );

  const product = conversation?.productId
    ? products.find((item) => item.id === conversation.productId) ?? null
    : null;

  const trade = useMemo(() => {
    if (!product) return { pending: false, done: false };
    const markers = roomMessages.filter(
      (message) => message.type === 'system' && message.content.includes(product.id),
    );
    const last = markers[markers.length - 1];
    return {
      pending: Boolean(last?.content.startsWith(TRADE_REQUEST_PREFIX)),
      done: Boolean(last?.content.startsWith(TRADE_DONE_PREFIX)),
    };
  }, [roomMessages, product]);

  const isSeller = Boolean(product && product.sellerId === currentUserId);
  const isDone = Boolean(product && (trade.done || product.status === 'sold'));
  const quickPhrases = id === 'mood' ? MOOD_QUICK_PHRASES : DEFAULT_QUICK_PHRASES;

  // 打开会话后把本会话未读消息批量置为已读（用 ref 防止写失败时反复触发）
  useEffect(() => {
    if (!id) return;
    const unreadKey = roomMessages
      .filter((message) => !message.isRead)
      .map((message) => message.id)
      .join(',');
    if (!unreadKey || readSyncedRef.current === unreadKey) return;
    readSyncedRef.current = unreadKey;

    const all = db.getCollection<Message>('messages');
    const next = all.map((message) =>
      message.conversationId === id && !message.isRead
        ? { ...message, isRead: true }
        : message,
    );
    db.saveCollection<Message>('messages', next);
    db.loadAll();
  }, [id, roomMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomMessages.length]);

  const appendSystem = (content: string, readable: string) => {
    if (!id) return;
    const now = Date.now();
    const message: Message = {
      id: genId('m'),
      conversationId: id,
      senderId: currentUserId,
      type: 'system',
      content,
      isRead: true,
      createdAt: now,
    };
    db.saveCollection<Message>('messages', [
      ...db.getCollection<Message>('messages'),
      message,
    ]);
    if (conversation) {
      const list = db.getCollection<Conversation>('conversations');
      db.saveCollection<Conversation>(
        'conversations',
        list.map((item) =>
          item.id === id ? { ...item, lastMessage: readable, updatedAt: now } : item,
        ),
      );
    }
    db.loadAll();
  };

  const handleSend = (event: FormEvent) => {
    event.preventDefault();
    if (!id) return;
    const content = input.trim();
    if (!content) return;

    try {
      db.assertNotBanned(currentUserId);
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return;
    }

    const moderation = moderateText(content);
    if (moderation.needHelp) {
      alert(CRISIS_HELP_MESSAGE);
    }
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      recordViolation(currentUserId, content, moderation);
      db.loadAll();
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    if (moderation.level === 'warn') {
      recordViolation(currentUserId, content, moderation);
    }

    const now = Date.now();
    const message: Message = {
      id: genId('m'),
      conversationId: id,
      senderId: currentUserId,
      type: 'text',
      content,
      isRead: true,
      createdAt: now,
    };
    db.saveCollection<Message>('messages', [
      ...db.getCollection<Message>('messages'),
      message,
    ]);

    if (conversation) {
      const list = db.getCollection<Conversation>('conversations');
      db.saveCollection<Conversation>(
        'conversations',
        list.map((item) =>
          item.id === id ? { ...item, lastMessage: content, updatedAt: now } : item,
        ),
      );
    }

    setInput('');
    db.loadAll();
  };

  const handleRequestDeal = () => {
    if (!tryStartDeal()) return;
    if (!product) return;
    try {
      db.assertNotBanned(currentUserId);
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return;
    }
    appendSystem(
      `${TRADE_REQUEST_PREFIX}${product.id}:${currentUserId}`,
      '买家已发起成交申请',
    );
  };

  const handleConfirmDeal = () => {
    if (!tryStartDeal()) return;
    if (!product) return;
    if (product.sellerId !== currentUserId) {
      alert('只有卖家可以确认成交');
      return;
    }

    const productList = db.getCollection<Product>('products');
    db.saveCollection<Product>(
      'products',
      productList.map((item) =>
        item.id === product.id ? { ...item, status: 'sold' as const } : item,
      ),
    );

    const userList = db.getCollection<User>('users');
    db.saveCollection<User>(
      'users',
      userList.map((user) =>
        user.id === product.sellerId
          ? { ...user, credit: clampCredit(user.credit + 2) }
          : user,
      ),
    );

    appendSystem(`${TRADE_DONE_PREFIX}${product.id}`, '交易已完成');

    if (window.confirm('交易已完成，是否互相评价？')) {
      navigate(`/profile?tab=deals&review=${product.id}`);
    }
  };

  const otherUser = conversation
    ? users.find(
        (user) => user.id !== currentUserId && conversation.members.includes(user.id),
      ) ?? null
    : null;
  const title = channel?.name ?? otherUser?.name ?? '聊天';

  if (!conversation && !channel) {
    return (
      <div className="py-16 text-center text-sm text-gray-400">
        <p>会话不存在</p>
        <Link to="/chat" className="mt-3 inline-block text-xs text-blue-500">
          返回消息列表
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 pb-3">
        <Link
          to="/chat"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-100"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-gray-800">{title}</div>
          {product && (
            <Link
              to={`/product/${product.id}`}
              className="block truncate text-[11px] text-blue-500"
            >
              {product.title} · ¥{product.price}
            </Link>
          )}
        </div>
        {channel && (
          <span className="shrink-0 text-[11px] text-gray-400">
            {channel.members.length} 人
          </span>
        )}
      </div>

      {product && conversation && (
        <div className="mb-3 rounded-xl bg-white px-3 py-2 text-xs shadow-sm ring-1 ring-gray-100">
          {isDone ? (
            <span className="text-emerald-600">交易已完成</span>
          ) : trade.pending ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-amber-600">已发起成交申请</span>
              {isSeller ? (
                <button
                  type="button"
                  onClick={handleConfirmDeal}
                  disabled={dealBusy}
                  className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-medium text-white disabled:bg-gray-300"
                >
                  确认成交
                </button>
              ) : (
                <span className="text-gray-400">等待卖家确认</span>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500">谈好了就发起成交申请</span>
              {isSeller ? (
                <span className="text-gray-400">等待买家发起</span>
              ) : (
                <button
                  type="button"
                  onClick={handleRequestDeal}
                  disabled={dealBusy}
                  className="rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-medium text-white disabled:bg-gray-300"
                >
                  发起成交申请
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        {roomMessages.length === 0 && (
          <p className="py-10 text-center text-xs text-gray-400">
            <span className="mb-1 block text-2xl">💬</span>
            还没有消息，打个招呼吧
          </p>
        )}
        {roomMessages.map((message) => {
          if (message.type === 'system') {
            const text = message.content.startsWith(TRADE_REQUEST_PREFIX)
              ? '买家已发起成交申请，等待卖家确认'
              : message.content.startsWith(TRADE_DONE_PREFIX)
                ? '交易已完成 🎉'
                : message.content;
            return (
              <div key={message.id} className="text-center">
                <span className="rounded-full bg-gray-200/70 px-3 py-1 text-[11px] text-gray-500">
                  {text}
                </span>
              </div>
            );
          }

          const isMine = message.senderId === currentUserId;
          const sender = users.find((user) => user.id === message.senderId);
          const messageProduct =
            message.type === 'product'
              ? products.find((item) => item.id === message.content) ?? null
              : null;

          return (
            <div
              key={message.id}
              className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
            >
              {!isMine && (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-base shadow-sm ring-1 ring-gray-100">
                  {sender?.avatar ?? '🙂'}
                </span>
              )}
              {message.type === 'product' ? (
                <div className="w-[230px]">
                  {messageProduct ? (
                    <ProductCardMessage product={messageProduct} />
                  ) : (
                    <div className="rounded-2xl bg-white px-3 py-2 text-xs text-gray-400 shadow-sm">
                      商品已下架
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm leading-6 ${
                    isMine
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-gray-700 shadow-sm ring-1 ring-gray-100'
                  }`}
                >
                  {message.content}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="sticky bottom-16 z-20 mt-4 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-gray-100"
      >
        <div className="mb-1.5 flex gap-1.5 overflow-x-auto">
          {quickPhrases.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => setInput(phrase)}
              className="shrink-0 rounded-full bg-gray-50 px-2.5 py-1 text-[11px] text-gray-500 ring-1 ring-gray-100"
            >
              {phrase}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="说点什么…"
            className="flex-1 rounded-full border border-gray-200 px-3.5 py-2 text-sm outline-none focus:border-blue-400"
          />
          <button
            type="submit"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white"
          >
            <Send size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}
