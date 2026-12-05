import type { Conversation, Product, User } from '../types';
import { carbonOf, pointsOf } from './GreenAccount';

/**
 * 校园绿色榜：按每位用户已成交闲置估算减碳量并换算积分。
 * 数据全部来自本机 products / conversations 集合，不联网。
 */
export default function GreenLeaderboard({
  products,
  conversations,
  users,
  currentUserId,
}: {
  products: Product[];
  conversations: Conversation[];
  users: User[];
  currentUserId: string;
}) {
  const rows = users
    .map((user) => {
      const deals = products.filter(
        (product) =>
          product.status === 'sold' &&
          (product.sellerId === user.id ||
            conversations.some(
              (conversation) =>
                conversation.productId === product.id &&
                conversation.members.includes(user.id),
            )),
      );
      return { user, points: pointsOf(carbonOf(deals)), reduced: carbonOf(deals) };
    })
    .sort((a, b) => b.points - a.points)
    .slice(0, 10);

  const max = Math.max(1, ...rows.map((row) => row.points));
  const ROW_H = 30;
  const TOP = 10;
  const height = TOP + rows.length * ROW_H + 4;
  const BAR_MAX = 150;

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-700">校园绿色榜</h2>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] text-emerald-600">
          TOP10 · 真实成交
        </span>
      </div>
      <p className="mt-0.5 text-[10px] text-gray-400">
        按已成交闲置估算减碳，1kg 减碳 ≈ 10 积分
      </p>

      <svg
        viewBox={`0 0 320 ${height}`}
        className="mt-2 w-full"
        role="img"
        aria-label="校园绿色榜 TOP10"
      >
        {rows.map((row, index) => {
          const y = TOP + index * ROW_H;
          const isMe = row.user.id === currentUserId;
          const width = row.points > 0 ? Math.max(4, (row.points / max) * BAR_MAX) : 0;
          return (
            <g key={row.user.id}>
              {isMe && (
                <rect
                  x="1"
                  y={y - 4}
                  width="318"
                  height={ROW_H - 4}
                  rx="8"
                  fill="#ECFDF5"
                  stroke="#A7F3D0"
                />
              )}
              <text
                x="10"
                y={y + 11}
                fontSize="10"
                fontWeight={index < 3 ? 700 : 400}
                fill={isMe ? '#059669' : index < 3 ? '#F59E0B' : '#94A3B8'}
              >
                {index + 1}
              </text>
              <text
                x="26"
                y={y + 11}
                fontSize="10"
                fontWeight={isMe ? 700 : 400}
                fill={isMe ? '#065F46' : '#475569'}
              >
                {row.user.name}
                {isMe ? '（我）' : ''}
              </text>
              <rect x="92" y={y + 2} width={BAR_MAX} height="10" rx="5" fill="#F1F5F9" />
              {width > 0 && (
                <rect
                  x="92"
                  y={y + 2}
                  width={width}
                  height="10"
                  rx="5"
                  fill={isMe ? '#059669' : '#34D399'}
                />
              )}
              <text
                x="312"
                y={y + 11}
                fontSize="10"
                textAnchor="end"
                fontWeight={isMe ? 700 : 400}
                fill={isMe ? '#065F46' : '#64748B'}
              >
                {row.points}
              </text>
            </g>
          );
        })}
      </svg>

      <p className="mt-1 text-[9px] leading-4 text-gray-400">
        参考公开碳足迹数据的估算值，仅用于可视化激励，不构成真实兑换或支付
      </p>
    </section>
  );
}
