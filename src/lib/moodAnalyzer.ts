/**
 * 本地情绪识别（中文词典 + 规则），不联网、不调用任何模型接口。
 * 结果仅用于自我记录参考，不构成心理诊疗建议。
 */
export type MoodEmotion = '开心' | '平静' | '焦虑' | '低落' | '愤怒' | '迷茫';

export interface MoodAnalysis {
  emotion: MoodEmotion;
  /** 强度 0-100，由命中词的权重累加得到 */
  strength: number;
  /** 命中自伤/轻生相关词时为 true */
  crisis: boolean;
  advice: string;
  matches: string[];
}

export const MOOD_DISCLAIMER = '本地情绪识别，仅作自我记录参考，非心理诊疗工具';

const LEXICON: Record<MoodEmotion, Array<[word: string, weight: number]>> = {
  开心: [
    ['开心', 3], ['高兴', 3], ['快乐', 3], ['哈哈', 2], ['激动', 2],
    ['顺利', 2], ['期待', 2], ['满足', 2], ['喜欢', 1], ['谢谢', 1],
  ],
  平静: [
    ['平静', 3], ['踏实', 2], ['安稳', 2], ['还行', 2], ['一般', 1],
    ['普通', 1], ['挺好', 1], ['放松', 2],
  ],
  焦虑: [
    ['焦虑', 4], ['紧张', 3], ['担心', 3], ['压力', 3], ['慌', 3],
    ['睡不着', 3], ['来不及', 3], ['烦躁', 2], ['ddl', 2], ['考试', 1],
  ],
  低落: [
    ['低落', 3], ['难过', 3], ['emo', 3], ['想哭', 3], ['委屈', 3],
    ['孤独', 3], ['失落', 3], ['没动力', 3], ['难受', 2], ['累', 2],
  ],
  愤怒: [
    ['愤怒', 4], ['气死', 4], ['生气', 3], ['火大', 3], ['烦死', 3],
    ['讨厌', 2], ['无语', 2], ['不公平', 2],
  ],
  迷茫: [
    ['迷茫', 4], ['没方向', 3], ['纠结', 3], ['困惑', 3], ['不知道', 2],
    ['怎么办', 2], ['选择', 1],
  ],
};

export const CRISIS_WORDS = [
  '自杀', '轻生', '不想活', '想死', '自残', '自伤',
  '活不下去', '结束生命', '死了算了', '跳楼',
];

const ADVICE: Record<MoodEmotion, string> = {
  开心: '把这份好心情记下来，也可以分享给身边的朋友～',
  平静: '平静也是一种力量，给自己一点慢下来的时间。',
  焦虑: '试试把担心的事拆成一件件小事，先完成最小的一步，也可以找信任的人聊聊。',
  低落: '情绪低落时不必硬撑，去树洞说说，或找老师、学校心理中心聊聊。',
  愤怒: '先离开让你生气的场景，深呼吸几次，再决定怎么回应。',
  迷茫: '迷茫时可以先写下三个当下能做的选择，慢慢试。',
};

export const CRISIS_ADVICE =
  '你愿意说出来已经很不容易。如果这些感受持续影响你，请尽快联系身边信任的老师、同学或学校心理中心，让专业的人陪你一起面对。';

/** 情绪对应的分值，用于本周情绪曲线（-2 到 2） */
export function emotionScore(emotion: MoodEmotion): number {
  switch (emotion) {
    case '开心':
      return 2;
    case '平静':
      return 1;
    case '迷茫':
      return 0;
    case '焦虑':
      return -1;
    case '低落':
    case '愤怒':
      return -2;
    default:
      return 0;
  }
}

export const MOOD_COLORS: Record<MoodEmotion, { text: string; bg: string }> = {
  开心: { text: 'text-emerald-600', bg: 'bg-emerald-50' },
  平静: { text: 'text-sky-600', bg: 'bg-sky-50' },
  焦虑: { text: 'text-amber-600', bg: 'bg-amber-50' },
  低落: { text: 'text-indigo-600', bg: 'bg-indigo-50' },
  愤怒: { text: 'text-rose-600', bg: 'bg-rose-50' },
  迷茫: { text: 'text-violet-600', bg: 'bg-violet-50' },
};

export function analyzeMood(text: string): MoodAnalysis {
  const content = text.toLowerCase();
  const matched: string[] = [];
  let crisis = false;

  CRISIS_WORDS.forEach((word) => {
    if (content.includes(word)) {
      crisis = true;
      matched.push(word);
    }
  });

  const scores: Record<MoodEmotion, number> = {
    开心: 0, 平静: 0, 焦虑: 0, 低落: 0, 愤怒: 0, 迷茫: 0,
  };

  (Object.keys(LEXICON) as MoodEmotion[]).forEach((emotion) => {
    LEXICON[emotion].forEach(([word, weight]) => {
      if (content.includes(word)) {
        scores[emotion] += weight;
        matched.push(word);
      }
    });
  });

  const ranked = (Object.keys(scores) as MoodEmotion[]).sort(
    (a, b) => scores[b] - scores[a],
  );
  const top = ranked[0];
  const topScore = scores[top];
  const emotion: MoodEmotion = topScore > 0 ? top : '平静';
  const strength = topScore > 0 ? Math.min(95, 35 + topScore * 9) : 30;

  return {
    emotion,
    strength,
    crisis,
    advice: crisis ? CRISIS_ADVICE : ADVICE[emotion],
    matches: matched,
  };
}
