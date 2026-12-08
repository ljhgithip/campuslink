/**
 * 本地对话式智能体引擎
 *
 * 纯规则实现：中文关键词权重 + 最大匹配识别意图，正则抽取槽位，
 * 多轮状态机负责追问与补槽，工具表负责执行本地查询。
 * 不依赖任何 npm 包、不发起网络请求、不使用密钥与大模型接口。
 */
import * as db from '../data/db';
import type { AgentEmotion, Product, User } from '../types';
import { matchTextbooks as matchTextbookLibrary, type Textbook } from './textbooks';
import { matchIdleProducts, suggestPrice } from './ai';
import { POLICY_CARDS } from './policyCards';

// ===== 对外类型 =====

export type AgentIntent =
  | 'publish'
  | 'search'
  | 'pricing'
  | 'recommend'
  | 'mood'
  | 'policy'
  | 'credit'
  | 'navigate'
  | 'textbook'
  | 'chat';

export type PendingIntent = 'publish' | 'pricing' | 'search' | 'recommend' | null;

export interface AgentSlots {
  /** 物品名称 / 书名 */
  title?: string;
  /** 搜索或匹配关键词 */
  keyword?: string;
  /** 品类：教材 / 电子 / 宿舍 / 运动 / 乐器 */
  category?: string;
  /** 原价（买入价） */
  originalPrice?: number;
  /** 期望售价 / 预算 */
  price?: number;
  /** 成新度 1-10 */
  condition?: number;
  /** 专业（教材匹配用） */
  major?: string;
  /** 学期，如「大一上」「大二」 */
  semester?: string;
}

export interface AgentState {
  intent: AgentIntent | null;
  slots: AgentSlots;
  pending: PendingIntent;
  turns: number;
}

export interface AgentAction {
  type: 'navigate' | 'search' | 'pricing';
  /** navigate 目标路由 */
  to?: string;
  /** 操作名称，用于界面展示 */
  label?: string;
  /** search 关键词 */
  keyword?: string;
  /** pricing 建议价格区间 */
  range?: [number, number];
}

export interface AgentContext {
  userId: string;
  /** 历史对话（可选），用于生成更自然的开场与追问 */
  history?: Array<{ role: 'user' | 'agent'; text: string }>;
  /** 上一轮返回的 state，用于多轮补槽 */
  state?: AgentState;
}

export interface AgentReply {
  reply: string;
  thinking: string;
  action?: AgentAction;
  /** 表情/动作语气，供头像与界面联动 */
  emotion?: AgentEmotion;
  /** 工具返回的商品列表（最多 3 条），供界面渲染可点卡片 */
  products?: Product[];
  /** 教材匹配结果，供界面渲染教材卡片 */
  textbooks?: Textbook[];
  /** 交给下一轮的上下文状态 */
  state: AgentState;
}

export type ToolName =
  | 'searchProducts'
  | 'localPricing'
  | 'getCredit'
  | 'recommendForWant'
  | 'navigateTo'
  | 'matchTextbooks';

export interface ToolResult {
  name: ToolName;
  summary: string;
  action?: AgentAction;
  /** 工具原始结果，便于界面二次展示 */
  payload?: unknown;
}

export interface PolicyCard {
  id: string;
  title: string;
  summary: string;
  target: string;
  emoji: string;
  tag: string;
}

// ===== 内置政策热点卡片（本地卡片库，不联网抓取）=====

export { POLICY_CARDS } from './policyCards';

// ===== 意图关键词权重表 =====

type WeightedKeyword = [keyword: string, weight: number];

const INTENT_KEYWORDS: Record<Exclude<AgentIntent, 'chat'>, WeightedKeyword[]> = {
  publish: [
    ['我想卖', 4],
    ['我要卖', 4],
    ['想卖', 3],
    ['帮我卖', 4],
    ['出售', 3],
    ['转卖', 3],
    ['卖掉', 3],
    ['发布闲置', 4],
    ['发布', 2],
    ['闲置', 1],
  ],
  search: [
    ['帮我找', 4],
    ['有没有', 3],
    ['找一下', 3],
    ['找找', 2],
    ['搜一下', 3],
    ['搜索', 3],
    ['搜', 3],
    ['想买', 2],
    ['想找', 3],
    ['二手', 1],
  ],
  pricing: [
    ['帮我定价', 4],
    ['怎么定价', 4],
    ['卖多少钱', 4],
    ['值多少钱', 4],
    ['值多少', 3],
    ['能卖多少', 4],
    ['定价', 3],
    ['价格', 1],
    ['多少钱', 2],
  ],
  recommend: [
    ['为我匹配', 4],
    ['帮我推荐', 4],
    ['推荐', 3],
    ['找个', 3],
    ['找一本', 3],
    ['匹配', 2],
    ['接单', 2],
    ['求购', 2],
    ['适合我', 2],
  ],
  mood: [
    ['树洞', 3],
    ['心情', 2],
    ['焦虑', 3],
    ['emo', 3],
    ['难过', 2],
    ['压力', 2],
    ['失眠', 2],
    ['想哭', 2],
  ],
  policy: [
    ['校园动态', 4],
    ['政策', 3],
    ['通知', 2],
    ['规定', 2],
    ['热点', 3],
    ['新规', 3],
  ],
  credit: [
    ['信用分', 4],
    ['信用', 3],
    ['信誉', 2],
    ['积分', 1],
  ],
  navigate: [
    ['带我去', 4],
    ['跳转', 3],
    ['打开', 2],
    ['进入', 2],
    ['去市场', 3],
    ['去发布', 3],
    ['去聊天', 3],
    ['去我的', 3],
    ['回首页', 2],
    ['首页', 1],
  ],
  textbook: [
    ['教材推荐', 7],
    ['教材助手', 7],
    ['用什么教材', 6],
    ['什么教材', 5],
    ['哪些教材', 5],
    ['教材', 4],
    ['课本', 3],
    ['专业书', 4],
  ],
};

const INTENT_ORDER: Array<Exclude<AgentIntent, 'chat'>> = [
  'publish',
  'pricing',
  'search',
  'textbook',
  'recommend',
  'policy',
  'credit',
  'mood',
  'navigate',
];

// 简单最大匹配：命中越长的关键词、权重越高，得分越高
function detectIntent(text: string): { intent: AgentIntent; score: number } {
  const normalized = text.toLowerCase();
  let best: AgentIntent = 'chat';
  let bestScore = 0;

  INTENT_ORDER.forEach((intent) => {
    let score = 0;
    INTENT_KEYWORDS[intent].forEach(([keyword, weight]) => {
      if (!normalized.includes(keyword.toLowerCase())) return;
      score += weight + keyword.length * 0.5;
    });
    if (score > bestScore) {
      best = intent;
      bestScore = score;
    }
  });

  return { intent: best, score: bestScore };
}

// ===== 槽位抽取 =====

const CATEGORY_RULES: Array<[category: string, words: string[]]> = [
  ['教材', ['教材', '书', '课本', '笔记', '真题', '词汇', '高数', '线代', '英语', '考研', '四级', '六级']],
  ['电子', ['电子', '手机', '平板', 'ipad', '耳机', '鼠标', '键盘', '电脑', '相机', '手环', '充电']],
  ['宿舍', ['宿舍', '台灯', '冰箱', '收纳', '书桌', '床帘', '水壶', '衣架', '风扇']],
  ['运动', ['运动', '篮球', '羽毛球', '瑜伽', '跑步', '球拍', '健身', '单车', '自行车', '电动车']],
  ['乐器', ['乐器', '吉他', '尤克里里', '钢琴', '架子鼓', '琴']],
];

const SEARCH_STOPWORDS = [
  '帮我', '帮忙', '找一下', '找找', '有没有', '有木有', '想买', '想找', '求购',
  '找个', '找一本', '搜一下', '搜索', '搜', '找', '二手', '一个', '一台', '一本', '一件',
  '教材', '课本',
  '推荐', '一些', '几件', '一点', '一下',
  '的', '吗', '呢', '啊', '呀', '吧', '个', '？', '?', '。', '.', '，', ',', '！', '!',
];

// 常见校园口语 → 商品标题用词（本地同义词扩展，仍然不联网）
const SEARCH_SYNONYMS: Record<string, string[]> = {
  高数: ['高等数学', '数学'],
  线代: ['线性代数'],
  电动车: ['电动车', '单车', '自行车'],
  四级: ['四级', 'CET'],
  六级: ['六级', 'CET'],
  台灯: ['台灯', 'LED'],
  耳机: ['耳机', '耳塞'],
  吉他: ['吉他'],
};

const CONDITION_WORDS: Array<[RegExp, number]> = [
  [/全新|未拆封/, 10],
  [/95\s*新|九五新/, 9],
  [/九成新|9\s*成新/, 8],
  [/八成新|8\s*成新/, 7],
  [/七成新|7\s*成新/, 6],
  [/六成新|6\s*成新/, 5],
];

function extractCondition(text: string): number | undefined {
  for (const [pattern, value] of CONDITION_WORDS) {
    if (pattern.test(text)) return value;
  }
  return undefined;
}

function extractCategory(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const [category, words] of CATEGORY_RULES) {
    if (words.some((word) => lower.includes(word.toLowerCase()))) return category;
  }
  return undefined;
}

function extractTitle(text: string): string | undefined {
  const quoted = text.match(/[《「"']([^》」"']{1,30})[》」"']/);
  if (quoted) return quoted[1].trim();

  const cleaned = text
    .replace(/(?:我想|我要|帮我|想要)?(?:卖|出售|转卖|发布|卖掉)(?:一个|一台|一本|一件|一把|一套|个|台|本|件|把|套)?/g, '')
    .replace(/(?:原价|入手价|买的时候|当时)[^，,。；;\s]*/g, '')
    .replace(/[0-9]+\s*(?:元|块|rmb)/gi, '')
    .replace(/[，,。；;！!？?].*$/g, '')
    .replace(/^(?:我|的|一个|一台|一本|一件|一把|一套)/, '')
    .trim();

  // 纯数字是价格回答，不应被当成物品名称
  if (/^[0-9.]+$/.test(cleaned)) return undefined;
  return cleaned.length >= 1 && cleaned.length <= 20 ? cleaned : undefined;
}

function extractKeyword(text: string): string | undefined {
  let cleaned = text.toLowerCase();
  SEARCH_STOPWORDS.forEach((word) => {
    cleaned = cleaned.split(word).join(' ');
  });
  cleaned = cleaned
    .replace(/[0-9]+\s*(?:元|块|rmb)/gi, ' ')
    .replace(/[，,。；;！!？?、]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (/^[0-9.\s]+$/.test(cleaned)) return undefined;
  return cleaned.length >= 1 ? cleaned : undefined;
}

function extractSlots(text: string): AgentSlots {
  const slots: AgentSlots = {};

  const originalMatch = text.match(/(?:原价|入手价|买的时候|当时)\D{0,4}([0-9]+(?:\.[0-9]+)?)/);
  if (originalMatch) slots.originalPrice = Number(originalMatch[1]);

  const priceMatch = text.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:元|块|rmb)/i);
  if (priceMatch) {
    const value = Number(priceMatch[1]);
    if (slots.originalPrice === undefined) slots.price = value;
    else if (value !== slots.originalPrice) slots.price = value;
  }

  const budgetMatch = text.match(/预算\D{0,4}([0-9]+(?:\.[0-9]+)?)/);
  if (budgetMatch) slots.price = Number(budgetMatch[1]);

  const condition = extractCondition(text);
  if (condition !== undefined) slots.condition = condition;

  const category = extractCategory(text);
  if (category !== undefined) slots.category = category;

  const title = extractTitle(text);
  if (title) slots.title = title;

  const keyword = extractKeyword(text);
  if (keyword) slots.keyword = keyword;

  // 教材匹配：专业 + 学期
  const majorHit = ['功能材料', '计算机', '经管', '材料'].find((word) => text.includes(word));
  if (majorHit) slots.major = majorHit === '材料' ? '功能材料' : majorHit;
  const semesterHit = text.match(/(大一|大二|大三|大四)(上|下)?/);
  if (semesterHit) slots.semester = `${semesterHit[1]}${semesterHit[2] ?? ''}`;

  return slots;
}

// ===== 工具表 =====

function findUser(userId: string): User | null {
  return db.getCollection<User>('users').find((user) => user.id === userId) ?? null;
}

function onSaleProducts(): Product[] {
  return db
    .getCollection<Product>('products')
    .filter((product) => product.status !== 'sold');
}

const tools: Record<ToolName, (slots: AgentSlots, userId: string) => ToolResult> = {
  searchProducts(slots) {
    const keyword = (slots.keyword ?? slots.title ?? '').trim();
    const list = onSaleProducts();
    const terms = new Set<string>();
    if (keyword) {
      terms.add(keyword);
      keyword
        .split(/书|教材|课本|二手/)
        .map((part) => part.trim())
        .filter(Boolean)
        .forEach((part) => terms.add(part));
      Array.from(terms).forEach((term) => {
        (SEARCH_SYNONYMS[term] ?? []).forEach((alias) => terms.add(alias));
      });
    }
    const hit = keyword
      ? list.filter((product) => {
          const haystack = `${product.title}${product.desc}${product.category}`.toLowerCase();
          return Array.from(terms).some((term) => haystack.includes(term.toLowerCase()));
        })
      : list.slice(0, 3);
    return {
      name: 'searchProducts',
      summary: keyword
        ? `命中 ${hit.length} 件与「${keyword}」相关的在售闲置`
        : '未提供关键词，返回最新 3 件在售闲置',
      action: keyword ? { type: 'search', keyword, label: `搜索「${keyword}」` } : undefined,
      payload: hit.slice(0, 5),
    };
  },

  localPricing(slots) {
    const category = slots.category ?? '其他';
    const condition = slots.condition ?? 8;
    const originalPrice = slots.originalPrice ?? 0;
    const range = suggestPrice(category, condition, originalPrice);
    return {
      name: 'localPricing',
      summary: `按${category}、${condition} 成新、原价 ¥${originalPrice} 估算，建议 ¥${range[0]}-¥${range[1]}`,
      action: { type: 'pricing', range, label: '去发布' },
      payload: { category, condition, originalPrice, range },
    };
  },

  getCredit(_slots, userId) {
    const user = findUser(userId);
    return {
      name: 'getCredit',
      summary: `当前信用分 ${user?.credit ?? '未知'}，违规 ${user?.violationCount ?? 0} 次`,
      payload: user,
    };
  },

  recommendForWant(slots) {
    const keyword = (slots.keyword ?? slots.title ?? '').trim();
    const list = keyword ? matchIdleProducts(keyword, 3) : [];
    return {
      name: 'recommendForWant',
      summary: keyword
        ? `为「${keyword}」匹配到 ${list.length} 件在售闲置`
        : '缺少关键词，无法匹配',
      action: keyword
        ? { type: 'navigate', to: `/market?keyword=${encodeURIComponent(keyword)}`, label: '去市场看看' }
        : undefined,
      payload: list,
    };
  },

  navigateTo(slots) {
    const key = `${slots.keyword ?? ''}${slots.title ?? ''}`;
    return {
      name: 'navigateTo',
      summary: `目标页面：${resolveRoute(key).label}`,
      action: resolveRoute(key),
      payload: resolveRoute(key).to,
    };
  },

  matchTextbooks(slots) {
    const list = matchTextbookLibrary(slots.major, slots.semester);
    return {
      name: 'matchTextbooks',
      summary: `按「${slots.major ?? '全部专业'} / ${slots.semester ?? '全部学期'}」匹配到 ${list.length} 本教材`,
      action: { type: 'navigate', to: '/textbooks', label: '打开教材助手' },
      payload: list,
    };
  },
};

const ROUTES: Array<[pattern: RegExp, to: string, label: string]> = [
  [/求购/, '/market', '求购专区'],
  [/市场|二手/, '/market', '二手市场'],
  [/发布|卖东西/, '/publish', '发布闲置'],
  [/聊天|消息/, '/chat', '聊天'],
  [/我的|个人|信用/, '/profile', '我的'],
  [/树洞|心情|情感/, '/mood', '情感树洞'],
  [/风景/, '/scenery', '风景广场'],
  [/失物/, '/services/lostFound', '失物招领'],
  [/跑腿/, '/services/errand', '跑腿代办'],
  [/打印/, '/services/print', '打印复印'],
  [/搭子/, '/services/buddy', '搭子组队'],
  [/求助|问答/, '/services/qa', '求助问答'],
  // V3 新功能页导航
  [/课堂笔记|记笔记|笔记/, '/notes', '课堂笔记'],
  [/单词本|背单词|四六级/, '/words', '单词本'],
  [/文献存档|参考文献|文献/, '/refs', '文献存档'],
  [/学长经验|就业指导|经验/, '/mentor', '学长经验'],
  [/食堂推荐|吃什么|食堂/, '/canteen', '食堂推荐'],
  [/饮食健身|减肥|健身计划|健身/, '/diet', '饮食健身'],
  [/自律打卡|打卡|签到/, '/checkin', '自律打卡'],
  [/值日提醒|值日|通知/, '/duty', '值日提醒'],
  [/小游戏|贪吃蛇|敲木鱼|功德/, '/games', '小游戏区'],
];

function resolveRoute(key: string): AgentAction {
  const hit = ROUTES.find(([pattern]) => pattern.test(key));
  if (hit) return { type: 'navigate', to: hit[1], label: hit[2] };
  return { type: 'navigate', to: '/', label: '首页' };
}

// ===== 思考链 =====

function buildThinking(
  intent: AgentIntent,
  slots: AgentSlots,
  tool: ToolName | '无（信息不足）' | '无',
  result: string,
): string {
  return `识别意图：${intent} → 提取槽位：${JSON.stringify(slots)} → 调用工具：${tool} → 结果：${result}`;
}

const initialState: AgentState = { intent: null, slots: {}, pending: null, turns: 0 };

function cloneSlots(slots: AgentSlots): AgentSlots {
  return { ...slots };
}

// ===== 主入口 =====

export function respond(input: string, context: AgentContext): AgentReply {
  const text = (input ?? '').trim();
  const prev = context.state ?? initialState;
  const prevSlots = cloneSlots(prev.slots);
  const state: AgentState = {
    intent: prev.intent,
    slots: { ...prevSlots },
    pending: prev.pending,
    turns: prev.turns + 1,
  };

  if (!text) {
    return finish(
      '想让我帮你做点什么？可以试试「帮我卖一本高数书」「有没有二手电动车」「帮我看看信用分」。',
      'chat',
      state.slots,
      '无（信息不足）',
      '输入为空，给出引导',
      state,
    );
  }

  if (/^(取消|算了|不用了|退出)/.test(text)) {
    state.intent = null;
    state.slots = {};
    state.pending = null;
    return finish(
      '好的，已取消当前操作。还需要我帮忙吗？',
      'chat',
      state.slots,
      '无',
      '用户取消当前多轮任务',
      state,
    );
  }

  // 跳舞彩蛋：本地动作，不涉及联网或模型调用
  if (/(跳个舞|跳支舞|跳舞|来段舞|蹦一个)/.test(text)) {
    state.intent = null;
    state.pending = null;
    return finish(
      '好呀，看我跳个舞～音乐起！♪',
      'chat',
      state.slots,
      '无',
      '用户要求跳舞，播放约 5 秒舞蹈动作后自动恢复',
      state,
      undefined,
      'happy',
    );
  }

  const extracted = extractSlots(text);

  // 追问阶段用户只回一个数字（如「89」）时，按原价补齐
  const bareNumber = text.match(/^[¥￥]?\s*([0-9]+(?:\.[0-9]+)?)\s*(?:元|块)?$/);
  if (bareNumber && (prev.pending === 'publish' || prev.pending === 'pricing')) {
    extracted.originalPrice = Number(bareNumber[1]);
  }

  const detected = detectIntent(text);

  // 纯槽位回答（如「89」「原价 89」）优先延续上一轮追问
  const isSlotAnswer = detected.score < 2 && (extracted.originalPrice !== undefined || extracted.price !== undefined);
  let intent: AgentIntent = detected.intent;
  if (detected.score < 2 && prev.pending) {
    intent = prev.pending;
  }
  if (isSlotAnswer && prev.pending) {
    intent = prev.pending;
  }

  // 同一条业务线才合并历史槽位，避免跨意图串场
  const sameLine = prev.pending === intent || prev.intent === intent;
  state.slots = sameLine ? { ...prevSlots, ...extracted } : { ...extracted };
  state.intent = intent;
  state.pending = null;

  switch (intent) {
    case 'publish': {
      const title = state.slots.title;
      const originalPrice = state.slots.originalPrice;

      if (!title) {
        state.pending = 'publish';
        return finish(
          '想卖什么？告诉我物品名称，比如「高等数学教材」。',
          intent,
          state.slots,
          '无（信息不足）',
          '缺少物品名称，继续追问',
          state,
        );
      }

      if (!originalPrice) {
        state.pending = 'publish';
        return finish(
          `「${title}」原价大概多少？给我一个数字就行，比如 89。`,
          intent,
          state.slots,
          '无（信息不足）',
          '缺少原价，继续追问',
          state,
        );
      }

      const result = tools.localPricing(state.slots, context.userId);
      const range = (result.payload as { range: [number, number] }).range;
      const condition = state.slots.condition ?? 8;
      const category = state.slots.category ?? '其他';
      return finish(
        `「${title}」按${category}、${condition} 成新估算，建议挂 ¥${range[0]}-¥${range[1]}。` +
          `\n发布时补充成色和自提点，成交会更快。`,
        intent,
        state.slots,
        'localPricing',
        result.summary,
        state,
        { type: 'navigate', to: '/publish', label: '去发布', range },
        'happy',
      );
    }

    case 'pricing': {
      // 「90 块的书值多少钱」这类说法只给了数字，按原价参与估价
      if (state.slots.originalPrice === undefined && state.slots.price !== undefined) {
        state.slots.originalPrice = state.slots.price;
      }
      if (!state.slots.originalPrice) {
        state.pending = 'pricing';
        return finish(
          '定价需要参考原价：这件东西你买的时候多少钱？',
          intent,
          state.slots,
          '无（信息不足）',
          '缺少原价，继续追问',
          state,
        );
      }

      const result = tools.localPricing(state.slots, context.userId);
      const range = (result.payload as { range: [number, number] }).range;
      return finish(
        `参考同类成交价，建议挂 ¥${range[0]}-¥${range[1]}（${state.slots.category ?? '其他'}，${
          state.slots.condition ?? 8
        } 成新）。价格留一点小刀空间更好卖。`,
        intent,
        state.slots,
        'localPricing',
        result.summary,
        state,
        { type: 'pricing', range, label: '去发布' },
        'happy',
      );
    }

    case 'search': {
      const keyword = state.slots.keyword ?? state.slots.title;
      if (!keyword) {
        state.pending = 'search';
        return finish(
          '想找什么？比如「高数书」「耳机」「电动车」。',
          intent,
          state.slots,
          '无（信息不足）',
          '缺少关键词，继续追问',
          state,
        );
      }

      const result = tools.searchProducts(state.slots, context.userId);
      const list = result.payload as Product[];
      if (list.length === 0) {
        return finish(
          `暂时没有和「${keyword}」匹配的在售闲置。可以换个关键词，或者去求购专区发一条求购。`,
          intent,
          state.slots,
          'searchProducts',
          '命中 0 件',
          state,
          { type: 'search', keyword, label: `搜索「${keyword}」` },
        );
      }

      const lines = list
        .slice(0, 3)
        .map((product, index) => `${index + 1}. ${product.title} ¥${product.price}`)
        .join('\n');
      const reply = finish(
        `找到 ${list.length} 件和「${keyword}」相关的闲置：\n${lines}\n可以去市场看完整列表。`,
        intent,
        state.slots,
        'searchProducts',
        result.summary,
        state,
        { type: 'search', keyword, label: `搜索「${keyword}」` },
      );
      return { ...reply, products: list.slice(0, 3) };
    }

    case 'textbook': {
      const result = tools.matchTextbooks(state.slots, context.userId);
      const list = result.payload as Textbook[];
      const action: AgentAction = {
        type: 'navigate',
        to: '/textbooks',
        label: '打开教材助手',
      };

      if (list.length === 0) {
        return finish(
          '暂时没有匹配到教材，可以告诉我专业（计算机 / 经管 / 功能材料）或学期（大一上、大二下…）再试试。',
          intent,
          state.slots,
          'matchTextbooks',
          result.summary,
          state,
          action,
          'thinking',
        );
      }

      const lines = list
        .slice(0, 4)
        .map((book, index) => `${index + 1}. ${book.course}（ISBN ${book.isbn}，约 ¥${book.commonPrice}）`)
        .join('\n');
      const reply = finish(
        `按你的专业/学期找到 ${list.length} 本常用教材：\n${lines}\n教材库为内置示例数据，可去教材助手查看 ISBN、常见价和校内转让情况。`,
        intent,
        state.slots,
        'matchTextbooks',
        result.summary,
        state,
        action,
        'happy',
      );
      return { ...reply, textbooks: list.slice(0, 4) };
    }

    case 'recommend': {
      const keyword = state.slots.keyword ?? state.slots.title;
      if (!keyword) {
        state.pending = 'recommend';
        return finish(
          '想让我按什么推荐？给我一个关键词，比如「高数」「耳机」。',
          intent,
          state.slots,
          '无（信息不足）',
          '缺少关键词，继续追问',
          state,
        );
      }

      const result = tools.recommendForWant(state.slots, context.userId);
      const list = result.payload as Product[];
      if (list.length === 0) {
        return finish(
          `「${keyword}」暂时没有合适的在售闲置，可以去求购专区发一条求购。`,
          intent,
          state.slots,
          'recommendForWant',
          result.summary,
          state,
        );
      }

      const lines = list
        .map((product, index) => `${index + 1}. ${product.title} ¥${product.price}`)
        .join('\n');
      const reply = finish(
        `为你匹配到 ${list.length} 件：\n${lines}`,
        intent,
        state.slots,
        'recommendForWant',
        result.summary,
        state,
        result.action,
        'happy',
      );
      return { ...reply, products: list.slice(0, 3) };
    }

    case 'mood': {
      // 明显低落 → caring；一般倾诉 → soothing
      const caring = /焦虑|难过|低落|累|压力|失眠|想哭|崩溃|emo/i.test(text);
      return finish(
        caring
          ? '看你最近有点累，要不要去树洞说说？那里没有评判，说出来会轻松一点。'
          : '没关系的，慢慢来。想聊的话我在这儿，也可以去树洞写下心事。',
        intent,
        state.slots,
        'navigateTo',
        '跳转情感树洞',
        state,
        { type: 'navigate', to: '/mood', label: '去情感树洞' },
        caring ? 'caring' : 'soothing',
      );
    }

    case 'policy': {
      const lines = POLICY_CARDS.map(
        (card, index) => `${index + 1}. ${card.emoji} ${card.title}：${card.summary}`,
      ).join('\n');
      return finish(
        `给你播报 6 张校园热点卡片（内置卡片库，不联网抓取）：\n${lines}\n想看哪张我可以直接带你过去。`,
        intent,
        state.slots,
        'navigateTo',
        '播报内置政策卡片',
        state,
        { type: 'navigate', to: POLICY_CARDS[0].target, label: POLICY_CARDS[0].tag },
      );
    }

    case 'credit': {
      const result = tools.getCredit(state.slots, context.userId);
      const user = findUser(context.userId);
      const credit = user?.credit ?? 0;
      const level =
        credit >= 100
          ? '信用很好，发布和交易会被优先展示'
          : credit >= 80
            ? '信用正常，保持按时交易和好评即可'
            : '信用偏低，建议先完成几笔交易并积累好评';
      return finish(
        `你当前信用分 ${credit}，违规记录 ${user?.violationCount ?? 0} 次。${level}。`,
        intent,
        state.slots,
        'getCredit',
        result.summary,
        state,
      );
    }

    case 'navigate': {
      const key: string = state.slots.keyword ?? state.slots.title ?? text;
      const action = tools.navigateTo({ ...state.slots, keyword: key }, context.userId).action;
      return finish(
        `好的，正在带你打开「${action?.label ?? '首页'}」。`,
        intent,
        state.slots,
        'navigateTo',
        resolveRoute(key).label ?? '首页',
        state,
        action,
      );
    }

    default: {
      const isFirstTurn = (context.history?.length ?? 0) === 0;
      const reply = isFirstTurn
        ? '我是本地校园助手，可以帮你：\n· 定价估价：「帮我卖一本高数书，原价 89」\n· 找闲置：「有没有二手电动车」\n· 看信用 / 校园热点 / 跳转页面\n所有回答都在本机计算，不联网。'
        : '我可以继续帮你估价、找闲置、查信用或打开页面。直接说需求就行，比如「帮我定价，原价 200」。';
      return finish(reply, 'chat', state.slots, '无', '闲聊兜底，返回能力清单', state);
    }
  }
}

function finish(
  reply: string,
  intent: AgentIntent,
  slots: AgentSlots,
  tool: ToolName | '无（信息不足）' | '无',
  result: string,
  state: AgentState,
  action?: AgentAction,
  emotion?: AgentEmotion,
): AgentReply {
  const resolvedEmotion: AgentEmotion = emotion ?? (state.pending ? 'thinking' : 'idle');
  return {
    reply,
    thinking: buildThinking(intent, slots, tool, result),
    action,
    emotion: resolvedEmotion,
    state: { ...state, intent, slots: { ...slots } },
  };
}
