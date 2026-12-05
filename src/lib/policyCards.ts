/**
 * 校园热点 · 内置政策解读卡片库
 *
 * 全部为本地内置内容，不联网抓取、不代表任何官方口径；
 * 仅用于帮助同学了解校园相关方向，并跳转到 App 内对应功能。
 */
export interface PolicyCard {
  id: string;
  title: string;
  summary: string;
  target: string;
  emoji: string;
  tag: string;
}

export const POLICY_CARDS: PolicyCard[] = [
  {
    id: 'pc1',
    title: '双碳目标与绿色校园',
    summary: '从闲置循环开始，让每件物品多被使用一次。',
    target: '/profile',
    emoji: '🌱',
    tag: '绿色账户',
  },
  {
    id: 'pc2',
    title: '健康中国 · 学生心理健康',
    summary: '匿名树洞与心理关怀入口，先照顾好自己。',
    target: '/mood',
    emoji: '🌿',
    tag: '情感树洞',
  },
  {
    id: 'pc3',
    title: '数字中国 · 智慧校园',
    summary: '本地智能助手小缘，帮你估价、找物、看热点。',
    target: '/agent',
    emoji: '🤖',
    tag: 'AI 小缘',
  },
  {
    id: 'pc4',
    title: '循环经济与绿色消费',
    summary: '二手交易让物品继续流转，减少不必要的浪费。',
    target: '/market',
    emoji: '♻️',
    tag: '二手市场',
  },
  {
    id: 'pc5',
    title: '全民健身计划',
    summary: '找搭子一起跑步、打球，让运动更容易坚持。',
    target: '/buddies',
    emoji: '🏃',
    tag: '搭子组队',
  },
  {
    id: 'pc6',
    title: '校园诚信体系建设',
    summary: '按时交易、认真评价，积累你的校园信用分。',
    target: '/profile',
    emoji: '🤝',
    tag: '信用看板',
  },
];
