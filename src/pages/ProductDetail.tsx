import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import { CATEGORY_STYLE, FALLBACK_STYLE } from '../components/ProductCard';
import FavoriteButton from '../components/FavoriteButton';
import Breadcrumb from '../components/Breadcrumb';
import {
  CRISIS_HELP_MESSAGE,
  moderateText,
  recordViolation,
  safetyTips,
} from '../lib/ai';
import type { Conversation, Message, Product } from '../types';

// 从商品发起私聊：复用已有会话，否则创建会话 + 商品卡片消息 + 商品进入议价态
const startChatWithProduct = (
  product: Product,
  currentUserId: string,
  note: string,
): string => {
  const conversations = db.getCollection<Conversation>('conversations');
  const existing = conversations.find(
    (conversation) =>
      conversation.type === 'private' &&
      conversation.productId === product.id &&
      conversation.members.includes(currentUserId) &&
      conversation.members.includes(product.sellerId),
  );

  const now = Date.now();

  if (existing) {
    if (note) {
      const message: Message = {
        id: `m-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        conversationId: existing.id,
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
      const list = db.getCollection<Conversation>('conversations');
      db.saveCollection<Conversation>(
        'conversations',
        list.map((conversation) =>
          conversation.id === existing.id
            ? { ...conversation, lastMessage: note, updatedAt: now }
            : conversation,
        ),
      );
    }
    return existing.id;
  }

  const conversationId = `conv-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const conversation: Conversation = {
    id: conversationId,
    type: 'private',
    members: [currentUserId, product.sellerId],
    productId: product.id,
    lastMessage: note || '我想了解这件商品',
    updatedAt: now,
  };
  const messages: Message[] = [
    {
      id: `m-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      conversationId,
      senderId: currentUserId,
      type: 'product',
      content: product.id,
      isRead: false,
      createdAt: now,
    },
  ];
  if (note) {
    messages.push({
      id: `m-${(now + 1).toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      conversationId,
      senderId: currentUserId,
      type: 'text',
      content: note,
      isRead: false,
      createdAt: now + 1,
    });
  }

  db.saveCollection<Conversation>('conversations', [conversation, ...conversations]);
  db.saveCollection<Message>('messages', [
    ...db.getCollection<Message>('messages'),
    ...messages,
  ]);

  if (product.status !== 'sold') {
    const products = db.getCollection<Product>('products');
    db.saveCollection<Product>(
      'products',
      products.map((item) =>
        item.id === product.id
          ? { ...item, status: 'negotiating' as const, wantedCount: item.wantedCount + 1 }
          : item,
      ),
    );
  }

  return conversationId;
};

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { products, users, currentUser } = useApp();

  const product = products.find((item) => item.id === id) ?? null;
  const myId = currentUser?.id ?? db.getCurrentUserId();
  const [wantNote, setWantNote] = useState('');

  if (!product) {
    return (
      <div className="py-16 text-center text-sm text-gray-400">
        <p>商品不存在或已下架</p>
        <Link to="/market" className="mt-3 inline-block text-xs text-blue-500">
          返回市场
        </Link>
      </div>
    );
  }

  const seller = users.find((user) => user.id === product.sellerId) ?? null;
  const style = CATEGORY_STYLE[product.category] ?? FALLBACK_STYLE;
  const cover = product.images.find((src) => Boolean(src));
  const isSeller = product.sellerId === myId;
  const isSold = product.status === 'sold';
  const tips = safetyTips(product.category);

  const handleWant = () => {
    try {
      db.assertNotBanned(myId);
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return;
    }

    const note = wantNote.trim();
    if (note) {
      const moderation = moderateText(note);
      if (moderation.needHelp) {
        alert(CRISIS_HELP_MESSAGE);
      }
      if (moderation.level === 'ban' || moderation.level === 'delete') {
        recordViolation(myId, note, moderation);
        db.loadAll();
        alert(`内容未通过审核：${moderation.reason}`);
        return;
      }
      if (moderation.level === 'warn') {
        recordViolation(myId, note, moderation);
      }
    }

    const conversationId = startChatWithProduct(product, myId, note);
    db.loadAll();
    navigate(`/chat/${conversationId}`);
  };

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: '首页', to: '/' },
          { label: '二手市场', to: '/market' },
          { label: '商品详情' },
        ]}
      />
      <div className="flex items-center gap-2">
        <Link
          to="/market"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-100"
        >
          <ArrowLeft size={16} />
        </Link>
        <h1 className="text-base font-semibold text-gray-800">商品详情</h1>
      </div>

      <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl bg-gray-100">
        {cover ? (
          <img src={cover} alt={product.title} className="h-full w-full object-cover" />
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${style.gradient}`}
          >
            <span className="text-6xl drop-shadow-sm">{style.emoji}</span>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
        <h2 className="text-base font-semibold leading-6 text-gray-800">{product.title}</h2>
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-rose-500">¥{product.price}</span>
            <span className="text-xs text-gray-400 line-through">
              原价 ¥{product.originalPrice}
            </span>
          </div>
          <FavoriteButton productId={product.id} showLabel />
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
          <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-600">
            {product.condition}成新
          </span>
          <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-600">
            {product.category}
          </span>
          <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-500">
            📍 碰面地点 · {product.pickupSpot}
          </span>
          <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-600">
            {product.wantedCount} 人想要
          </span>
        </div>
        <p className="mt-3 text-xs leading-6 text-gray-500">{product.desc}</p>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-xl">
          {seller?.avatar ?? '🙂'}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-gray-800">{seller?.name ?? '同学'}</div>
          <div className="text-[11px] text-gray-400">
            信用 {seller ? seller.credit : '--'}
          </div>
        </div>
        <span className="text-[11px] text-gray-400">
          {new Date(product.createdAt).toLocaleDateString('zh-CN')} 发布
        </span>
      </div>

      <div className="rounded-2xl bg-amber-50/70 p-4 ring-1 ring-amber-100">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <ShieldCheck size={14} />
          AI 防骗提示
        </div>
        <ul className="mt-2 space-y-1.5">
          {tips.map((tip) => (
            <li key={tip} className="text-[11px] leading-5 text-amber-700/90">
              · {tip}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
        <label className="text-xs font-medium text-gray-500">给卖家留句话（选填）</label>
        <textarea
          value={wantNote}
          onChange={(event) => setWantNote(event.target.value)}
          rows={2}
          placeholder="例如：今晚方便自提吗？"
          className="mt-1 w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"
        />
      </div>

      <button
        type="button"
        disabled={isSeller || isSold}
        onClick={handleWant}
        className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition active:scale-[0.99] disabled:bg-gray-300 disabled:shadow-none"
      >
        {isSeller ? '这是你发布的商品' : isSold ? '已售出' : '我想要'}
      </button>
    </div>
  );
}
