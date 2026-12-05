import { useState } from 'react';
import type { Product } from '../types';

/**
 * 绿色账户：按已成交物品的品类估算减碳量。
 * 系数为公开碳足迹数据的简化参考值，仅用于可视化激励，不用于任何核算。
 */
const CARBON_FACTORS: Array<[category: string, kg: number, label: string]> = [
  ['教材', 1.5, '教材约 1.5kg/本'],
  ['电子', 40, '数码约 40kg/件'],
  ['宿舍', 6, '宿舍用品约 6kg/件'],
  ['运动', 8, '运动装备约 8kg/件'],
  ['乐器', 12, '乐器约 12kg/件'],
];

/** 固定换算系数：一棵树每年约吸收 18.3kg CO₂（公开数据取整） */
const KG_PER_TREE = 18.3;

/** 绿色积分换算：1kg 减碳 ≈ 10 积分 */
export const GREEN_POINTS_PER_KG = 10;

/** 绿色达人徽章分档 */
export const GREEN_BADGES = [
  { points: 100, name: '绿色新人', emoji: '🌱' },
  { points: 300, name: '绿色达人', emoji: '🌿' },
  { points: 500, name: '绿色先锋', emoji: '🌳' },
];

export function factorFor(category: string): number {
  return CARBON_FACTORS.find(([name]) => name === category)?.[1] ?? 5;
}

/** 按已成交商品估算减碳量（kg） */
export function carbonOf(deals: Product[]): number {
  return Math.round(deals.reduce((sum, product) => sum + factorFor(product.category), 0) * 10) / 10;
}

export function pointsOf(carbon: number): number {
  return Math.round(carbon * GREEN_POINTS_PER_KG);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function buildShareCard(items: number, carbon: number, trees: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="440" viewBox="0 0 340 440">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#065F46" />
      <stop offset=".55" stop-color="#0F9D74" />
      <stop offset="1" stop-color="#4ADE80" />
    </linearGradient>
  </defs>
  <rect width="340" height="440" rx="26" fill="url(#bg)" />
  <circle cx="282" cy="64" r="86" fill="#FFFFFF" opacity=".08" />
  <circle cx="40" cy="392" r="70" fill="#FFFFFF" opacity=".07" />

  <text x="30" y="58" fill="#D1FAE5" font-size="14" font-family="PingFang SC, Microsoft YaHei, sans-serif">CampusLink</text>
  <text x="30" y="88" fill="#FFFFFF" font-size="24" font-weight="700" font-family="PingFang SC, Microsoft YaHei, sans-serif">我的绿色贡献卡</text>
  <text x="30" y="112" fill="#CCFBF1" font-size="12" font-family="PingFang SC, Microsoft YaHei, sans-serif">让闲置在校园里继续流动</text>

  <g transform="translate(30,140)">
    <circle cx="34" cy="34" r="34" fill="#FFFFFF" opacity=".14" />
    <path d="M34 14 L48 40 H41 L52 60 H16 L27 40 H20 Z" fill="#FFFFFF" />
    <rect x="31" y="60" width="6" height="12" rx="3" fill="#A7F3D0" />
  </g>

  <g font-family="PingFang SC, Microsoft YaHei, sans-serif">
    <text x="112" y="168" fill="#ECFDF5" font-size="13">累计循环</text>
    <text x="112" y="200" fill="#FFFFFF" font-size="30" font-weight="700">${formatNumber(items)} 件</text>
    <text x="112" y="224" fill="#CCFBF1" font-size="11">闲置物品重新被使用</text>
  </g>

  <rect x="24" y="256" width="292" height="1" fill="#FFFFFF" opacity=".25" />

  <g font-family="PingFang SC, Microsoft YaHei, sans-serif">
    <text x="30" y="292" fill="#ECFDF5" font-size="12">累计减碳</text>
    <text x="30" y="326" fill="#FFFFFF" font-size="26" font-weight="700">${formatNumber(carbon)} kg</text>
    <text x="200" y="292" fill="#ECFDF5" font-size="12">相当于种下</text>
    <text x="200" y="326" fill="#FFFFFF" font-size="26" font-weight="700">${formatNumber(trees)} 棵</text>
    <text x="200" y="348" fill="#CCFBF1" font-size="11">按每棵树年吸收 18.3kg 估算</text>
  </g>

  <rect x="24" y="368" width="292" height="1" fill="#FFFFFF" opacity=".25" />
  <text x="30" y="398" fill="#D1FAE5" font-size="11" font-family="PingFang SC, Microsoft YaHei, sans-serif">参考公开碳足迹数据的估算值，仅用于可视化激励</text>
  <text x="30" y="420" fill="#A7F3D0" font-size="10" font-family="PingFang SC, Microsoft YaHei, sans-serif">CampusLink · 校园闲置循环</text>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg.replace(/\s{2,}/g, ' ').trim())}`;
}

export default function GreenAccount({ deals }: { deals: Product[] }) {
  const [showCard, setShowCard] = useState(false);

  const items = deals.length;
  const carbon = carbonOf(deals);
  const points = pointsOf(carbon);
  const trees = Math.round((carbon / KG_PER_TREE) * 10) / 10;
  const cardUri = buildShareCard(items, carbon, trees);
  const nextBadge = GREEN_BADGES.find((badge) => points < badge.points);

  return (
    <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-500 to-lime-500 p-4 text-white shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2 L18 11 H15 L19.5 18 H13 V22 H11 V18 H4.5 L9 11 H6 Z" fill="#ECFDF5" />
            <rect x="11" y="18" width="2" height="4" rx="1" fill="#A7F3D0" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold">我的绿色账户</h2>
          <p className="mt-0.5 text-[11px] text-emerald-50/90">
            已成交 {items} 件闲置，让它们继续被使用
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-end justify-between rounded-xl bg-white/12 px-3 py-2">
        <div>
          <div className="text-[10px] text-emerald-50/85">绿色积分</div>
          <div className="text-[9px] text-emerald-50/70">1kg 减碳 ≈ 10 积分</div>
        </div>
        <div className="text-right">
          <span className="text-xl font-bold">{points}</span>
          <span className="ml-0.5 text-[10px] text-emerald-50/85">分</span>
        </div>
      </div>

      <div className="mt-2.5">
        <div className="flex items-center justify-between text-[10px] text-emerald-50/85">
          <span>绿色达人徽章</span>
          <span>
            {nextBadge ? `距「${nextBadge.name}」还差 ${nextBadge.points - points} 分` : '已解锁全部徽章'}
          </span>
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {GREEN_BADGES.map((badge) => {
            const unlocked = points >= badge.points;
            return (
              <div
                key={badge.points}
                className={`rounded-xl px-2 py-2 text-center ${
                  unlocked ? 'bg-white/20' : 'bg-white/10 opacity-50'
                }`}
              >
                <div className="text-lg leading-6">{badge.emoji}</div>
                <div className="text-[10px] font-medium">{badge.name}</div>
                <div className="text-[9px] text-emerald-50/80">
                  {unlocked ? '已解锁' : `${badge.points} 分`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-white/12 py-2">
          <div className="text-lg font-bold">{formatNumber(items)}</div>
          <div className="text-[10px] text-emerald-50/85">循环件数</div>
        </div>
        <div className="rounded-xl bg-white/12 py-2">
          <div className="text-lg font-bold">{formatNumber(carbon)} kg</div>
          <div className="text-[10px] text-emerald-50/85">累计减碳</div>
        </div>
        <div className="rounded-xl bg-white/12 py-2">
          <div className="text-lg font-bold">{formatNumber(trees)} 棵</div>
          <div className="text-[10px] text-emerald-50/85">相当于种树</div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setShowCard((value) => !value)}
        className="mt-3 w-full rounded-xl bg-white/90 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-white"
      >
        {showCard ? '收起绿色贡献卡' : '生成绿色贡献卡'}
      </button>

      {showCard && (
        <div className="mt-3 rounded-xl bg-white/10 p-2">
          <img src={cardUri} alt="绿色贡献卡" className="w-full rounded-lg" />
          <p className="mt-1.5 text-center text-[10px] text-emerald-50/85">
            长按图片可保存 · 全部为本地生成的 SVG
          </p>
        </div>
      )}

      <p className="mt-2 text-[10px] leading-4 text-emerald-50/70">
        参考公开碳足迹数据的估算值，仅用于可视化激励
      </p>
    </section>
  );
}
