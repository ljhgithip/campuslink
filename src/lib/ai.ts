/**
 * 客户端 AI 能力（关键词规则原型）
 *
 * 说明：本版基于本地关键词规则与简单统计，无法识别谐音、拆字、拼音等变形，
 * 违规数据存放在浏览器本地，可被调试工具篡改。
 * 真实部署版应把内容审核、违规计数与禁言迁移到服务端，并结合语义模型与人工后台。
 */
import type { ModerationResult, Product, User, ViolationLevel, ViolationRecord } from '../types';
import { MODERATION_WORDS } from './constants';
import * as db from '../data/db';

export const CRISIS_HELP_MESSAGE =
  '如果你正承受巨大心理压力，请联系学校心理咨询中心；本平台为同学交流社区，不能替代专业心理援助';

const MIN_SAMPLE_COUNT = 2;
const BAN_DURATION = 24 * 3600 * 1000;
const BAN_THRESHOLD = 3;

const conditionFactor = (condition: number): number => {
  const normalized = Number.isFinite(condition)
    ? Math.min(10, Math.max(1, Math.round(condition)))
    : 1;
  return normalized / 10;
};

export function suggestPrice(
  category: string,
  condition: number,
  originalPrice: number,
): [number, number] {
  if (!Number.isFinite(originalPrice) || originalPrice <= 0) return [0, 0];

  const targetFactor = conditionFactor(condition);
  const samples = db
    .getCollection<Product>('products')
    .filter(
      (product) =>
        product.category === category &&
        product.status === 'onSale' &&
        product.price > 0,
    );

  let low: number;
  let high: number;

  if (samples.length < MIN_SAMPLE_COUNT) {
    // 兜底：原价 × 成新系数 × 0.7 ~ 0.9
    const base = originalPrice * targetFactor;
    low = Math.round(base * 0.7);
    high = Math.round(base * 0.9);
  } else {
    // 用同类样本折算成“全新价”后，再按当前成新度缩放
    const totalFullNewPrice = samples.reduce(
      (sum, product) => sum + product.price / conditionFactor(product.condition),
      0,
    );
    const averageFullNewPrice = totalFullNewPrice / samples.length;
    low = Math.round(averageFullNewPrice * targetFactor * 0.9);
    high = Math.round(averageFullNewPrice * targetFactor * 1.1);
  }

  low = Math.max(0, low);
  high = Math.max(low, high);
  return [low, high];
}

export function polishDescription(title: string, desc: string): string {
  const cleanTitle = title.trim();
  const cleanDesc = desc.trim().replace(/\s+/g, ' ');

  if (!cleanTitle && !cleanDesc) {
    return '先填写标题和描述：说说什么时候入手的、成色如何、为什么出手，我再帮你整理成更吸引人的文案。';
  }
  if (!cleanDesc) {
    return `「${cleanTitle}」还缺一段描述：补充成色、入手时间和出手原因，能明显提高成交率。`;
  }

  return [
    cleanTitle ? `${cleanTitle}：` : '',
    `${cleanDesc.replace(/[。！？!?]+$/g, '')}。`,
    '实物如图，一直爱惜使用，功能与成色以当面验货为准。',
    '支持校内自提，价格可小刀，诚心的同学优先。',
  ].join('');
}

export function safetyTips(category: string): string[] {
  const categoryTip =
    {
      教材: '教材请检查缺页与笔记遮挡，确认版本和课程要求一致。',
      电子: '电子类务必当面开机测试，确认账号已退出、无拆修痕迹。',
      宿舍: '宿舍用品先确认尺寸和功率限制，避免买回无法使用。',
      运动: '运动器材检查磨损与安全性，球类当场打气试手感。',
      乐器: '乐器现场试弹试音，检查琴颈、音准和配件是否齐全。',
    }[category] ?? '交易前多聊几句，确认物品真实情况和交付时间。';

  return [
    categoryTip,
    '尽量校内自提，当面验货后再付款。',
    '不要提前私下转账，谨防“先付定金”“代付链接”骗局。',
  ];
}

const normalizeText = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[\s\u200b-\u200f\u2060\ufeff·•.。,\-_*~!！?？、'"“”‘’()（）]/g, '');

const matchWords = (normalized: string, words: string[]): string[] =>
  words.filter((word) => normalized.includes(normalizeText(word)));

export function moderateText(text: string): ModerationResult {
  const raw = text.trim();
  if (!raw) {
    return { level: 'none', reason: '内容正常', hitWords: [], suggestion: '' };
  }

  const normalized = normalizeText(raw);
  const crisisHits = matchWords(normalized, MODERATION_WORDS.crisis);

  const rules: {
    level: ViolationLevel;
    words: string[];
    reason: string;
    suggestion: string;
  }[] = [
    {
      level: 'ban',
      words: MODERATION_WORDS.ban,
      reason: '内容涉及严重违规（涉黄或暴力威胁）',
      suggestion: '请修改后重新发布，累计违规将自动禁言。',
    },
    {
      level: 'delete',
      words: MODERATION_WORDS.delete,
      reason: '内容包含违规广告或辱骂信息',
      suggestion: '请删除违规内容后再发布。',
    },
    {
      level: 'warn',
      words: MODERATION_WORDS.warn,
      reason: '内容包含不友善用语',
      suggestion: '建议调整措辞，友善交流。',
    },
  ];

  for (const rule of rules) {
    const hits = matchWords(normalized, rule.words);
    if (hits.length > 0) {
      return {
        level: rule.level,
        reason: rule.reason,
        hitWords: hits,
        suggestion:
          crisisHits.length > 0
            ? `${rule.suggestion}\n${CRISIS_HELP_MESSAGE}`
            : rule.suggestion,
        ...(crisisHits.length > 0 ? { needHelp: true } : {}),
      };
    }
  }

  if (crisisHits.length > 0) {
    return {
      level: 'none',
      reason: '检测到情绪困扰信号',
      hitWords: crisisHits,
      suggestion: CRISIS_HELP_MESSAGE,
      needHelp: true,
    };
  }

  return { level: 'none', reason: '内容正常', hitWords: [], suggestion: '' };
}

export function isBanned(user: User): boolean {
  return Boolean(user.bannedUntil && user.bannedUntil > Date.now());
}

export function recordViolation(
  userId: string,
  content: string,
  result: ModerationResult,
): void {
  if (result.level === 'none') return;

  const now = Date.now();
  const users = db.getCollection<User>('users');
  const records = db.getCollection<ViolationRecord>('violationRecords');
  const target = users.find((user) => user.id === userId);
  const nextCount = (target?.violationCount ?? 0) + 1;

  const nextUsers = users.map((user) =>
    user.id === userId
      ? {
          ...user,
          violationCount: nextCount,
          bannedUntil: nextCount >= BAN_THRESHOLD ? now + BAN_DURATION : user.bannedUntil,
        }
      : user,
  );

  const record: ViolationRecord = {
    id: `vr-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    userId,
    content,
    level: result.level,
    reason: result.reason,
    createdAt: now,
    handled: false,
  };

  db.saveCollection<User>('users', nextUsers);
  db.saveCollection<ViolationRecord>('violationRecords', [record, ...records]);
}
