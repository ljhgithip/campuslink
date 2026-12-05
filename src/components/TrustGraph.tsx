import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import type { Conversation, Friend } from '../types';

interface TrustNode {
  id: string;
  name: string;
  avatar: string;
  deals: number;
  reviews: number;
  friend: boolean;
}

/**
 * 我的信任图谱：数据全部来自本地成交记录（products + conversations）、
 * 收到的评价（reviews）和好友关系（friends），不使用任何编造数据。
 */
export default function TrustGraph() {
  const { currentUser, users, products, conversations, reviews } = useApp();
  const navigate = useNavigate();
  const myId = currentUser?.id ?? db.getCurrentUserId();
  const [version, setVersion] = useState(0);

  useEffect(() => db.subscribe(() => setVersion((value) => value + 1)), []);

  const nodes = useMemo<TrustNode[]>(() => {
    const stats = new Map<string, { deals: number; reviews: number; friend: boolean }>();
    const touch = (id: string) => {
      if (!stats.has(id)) stats.set(id, { deals: 0, reviews: 0, friend: false });
      return stats.get(id)!;
    };

    // 成交：我卖出的，或与我有关联会话的已售商品
    const soldProductIds = new Set<string>();
    products
      .filter((product) => product.status === 'sold')
      .forEach((product) => {
        const conversation = conversations.find(
          (item) => item.productId === product.id && item.members.includes(myId),
        );
        const involved = product.sellerId === myId || Boolean(conversation);
        if (!involved) return;
        soldProductIds.add(product.id);
        const otherId =
          product.sellerId !== myId
            ? product.sellerId
            : conversation?.members.find((member) => member !== myId);
        if (otherId && otherId !== myId) {
          touch(otherId).deals += 1;
        }
      });

    // 交易往来：围绕商品产生过私聊的同学（已售商品不重复计数）
    conversations
      .filter(
        (conversation) =>
          conversation.type === 'private' &&
          conversation.productId &&
          !soldProductIds.has(conversation.productId) &&
          conversation.members.includes(myId),
      )
      .forEach((conversation) => {
        const otherId = conversation.members.find((member) => member !== myId);
        if (otherId && otherId !== myId) {
          touch(otherId).deals += 1;
        }
      });

    // 收到的好评
    reviews
      .filter((review) => review.targetId === myId && review.fromId !== myId)
      .forEach((review) => {
        touch(review.fromId).reviews += 1;
      });

    // 好友
    db
      .getCollection<Friend>('friends')
      .filter((friend) => friend.userId === myId)
      .forEach((friend) => {
        touch(friend.friendId).friend = true;
      });

    return Array.from(stats.entries())
      .map(([id, stat]) => {
        const user = users.find((item) => item.id === id);
        return user
          ? {
              id,
              name: user.name,
              avatar: user.avatar,
              deals: stat.deals,
              reviews: stat.reviews,
              friend: stat.friend,
            }
          : null;
      })
      .filter((node): node is TrustNode => node !== null)
      .sort((a, b) => b.deals + b.reviews - (a.deals + a.reviews))
      .slice(0, 6);
  }, [currentUser, users, products, conversations, reviews, myId, version]);

  const openChat = (targetId: string) => {
    const conversation = db
      .getCollection<Conversation>('conversations')
      .find(
        (item) =>
          item.type === 'private' &&
          item.members.length === 2 &&
          item.members.includes(myId) &&
          item.members.includes(targetId),
      );
    if (conversation) {
      navigate(`/chat/${conversation.id}`);
      return;
    }
    const id = `conv-friend-${[myId, targetId].sort().join('-')}`;
    const created: Conversation = {
      id,
      type: 'private',
      members: [myId, targetId],
      lastMessage: '从信任图谱发起的会话',
      updatedAt: Date.now(),
    };
    db.saveCollection<Conversation>('conversations', [
      ...db.getCollection<Conversation>('conversations'),
      created,
    ]);
    navigate(`/chat/${id}`);
  };

  const center = { x: 160, y: 118 };
  const radiusX = 104;
  const radiusY = 74;

  const positions = nodes.map((node, index) => {
    // 只有 2 个关系人时左右分布，避免与中心节点上下重叠
    const offset = nodes.length === 2 ? Math.PI / 2 : 0;
    const angle = -Math.PI / 2 + offset + (index * Math.PI * 2) / Math.max(nodes.length, 1);
    return {
      node,
      x: center.x + Math.cos(angle) * radiusX,
      y: center.y + Math.sin(angle) * radiusY,
    };
  });

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-700">我的信任图谱</h2>
        <span className="text-[10px] text-gray-400">成交 / 交易往来 + 好评 + 好友</span>
      </div>

      {nodes.length === 0 ? (
        <p className="mt-4 rounded-xl bg-gray-50 px-3 py-6 text-center text-[11px] text-gray-400">
          完成一笔交易或添加好友后，这里会出现你的信任网络
        </p>
      ) : (
        <svg
          viewBox="0 0 320 250"
          className="mt-1 w-full"
          role="img"
          aria-label="我的信任图谱"
        >
          {/* 连线：粗细按信任强度变化 */}
          {positions.map(({ node, x, y }) => {
            const trust = node.deals + node.reviews;
            return (
              <line
                key={`edge-${node.id}`}
                x1={center.x}
                y1={center.y}
                x2={x}
                y2={y}
                stroke="#93C5FD"
                strokeWidth={Math.min(6, 1 + trust * 1.2)}
                strokeLinecap="round"
                opacity={0.85}
              />
            );
          })}

          {/* 中心：当前用户 */}
          <g>
            <circle cx={center.x} cy={center.y} r="24" fill="#2563EB" opacity="0.12" />
            <circle cx={center.x} cy={center.y} r="19" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
            <text x={center.x} y={center.y + 6} textAnchor="middle" fontSize="16">
              {currentUser?.avatar ?? '🙂'}
            </text>
            <text
              x={center.x}
              y={center.y + 36}
              textAnchor="middle"
              fontSize="9"
              fill="#3B82F6"
              fontWeight="600"
            >
              我
            </text>
          </g>

          {/* 周围：交易过 / 好友节点 */}
          {positions.map(({ node, x, y }) => {
            const trust = node.deals + node.reviews;
            return (
              <g
                key={node.id}
                role="button"
                tabIndex={0}
                className="cursor-pointer"
                onClick={() => openChat(node.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') openChat(node.id);
                }}
              >
                <title>
                  {node.name} · 交易往来 {node.deals} 次 · 收到好评 {node.reviews} 条
                  {node.friend ? ' · 好友' : ''}
                </title>
                <circle cx={x} cy={y} r={16 + Math.min(6, trust * 1.5)} fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="1.5" />
                <text x={x} y={y + 5} textAnchor="middle" fontSize="14">
                  {node.avatar}
                </text>
                {node.friend && (
                  <circle cx={x + 13} cy={y - 13} r="4" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5" />
                )}
                <text x={x} y={y + 30} textAnchor="middle" fontSize="9" fill="#6B7280">
                  {node.name}
                </text>
                <text x={x} y={y + 41} textAnchor="middle" fontSize="8" fill="#9CA3AF">
                  {trust > 0 ? `信任 ${trust}` : '好友'}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      <p className="mt-2 text-center text-[11px] text-gray-500">
        每一次守信交易，都在为你的校园信用加一笔
      </p>
    </section>
  );
}
