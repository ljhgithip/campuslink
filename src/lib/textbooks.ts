/**
 * 校园教材库（纯本地静态示例数据，用于校园场景演示，不联网、不调用大模型）。
 * 价格与 ISBN 均为示例值，不构成购买依据。
 */
export interface Textbook {
  course: string;
  major: string;
  semester: string;
  isbn: string;
  commonPrice: number;
  note: string;
}

export const TEXTBOOKS: Textbook[] = [
  {
    course: '高等数学（第七版）上册',
    major: '计算机',
    semester: '大一上',
    isbn: '9787040396638',
    commonPrice: 25,
    note: '同济版，重点章节常被老师划范围',
  },
  {
    course: '程序设计基础（C 语言）',
    major: '计算机',
    semester: '大一上',
    isbn: '9787302481447',
    commonPrice: 30,
    note: '零基础入门，配套上机实验',
  },
  {
    course: '线性代数（第六版）',
    major: '计算机',
    semester: '大一下',
    isbn: '9787040396614',
    commonPrice: 20,
    note: '与高数同系列，期末考试高频',
  },
  {
    course: '数据结构（C 语言版）',
    major: '计算机',
    semester: '大二上',
    isbn: '9787302147510',
    commonPrice: 35,
    note: '计算机核心课，建议保留笔记版',
  },
  {
    course: '微观经济学（第八版）',
    major: '经管',
    semester: '大一上',
    isbn: '9787300259239',
    commonPrice: 38,
    note: '经管专业入门课，配套案例题',
  },
  {
    course: '管理学原理（第三版）',
    major: '经管',
    semester: '大一下',
    isbn: '9787040507263',
    commonPrice: 28,
    note: '课堂展示较多，可买带笔记的旧书',
  },
  {
    course: '会计学原理',
    major: '经管',
    semester: '大一上',
    isbn: '9787300295732',
    commonPrice: 32,
    note: '分录练习多，建议配一本习题册',
  },
  {
    course: '统计学（第七版）',
    major: '经管',
    semester: '大二上',
    isbn: '9787300264127',
    commonPrice: 26,
    note: '公式较多，考前重点看课后题',
  },
  {
    course: '无机化学（第五版）',
    major: '功能材料',
    semester: '大一上',
    isbn: '9787040465372',
    commonPrice: 30,
    note: '材料专业基础课，实验课同用',
  },
  {
    course: '材料科学基础（第三版）',
    major: '功能材料',
    semester: '大二上',
    isbn: '9787111578628',
    commonPrice: 45,
    note: '专业核心课，图文并茂适合精读',
  },
  {
    course: '物理化学（第六版）上册',
    major: '功能材料',
    semester: '大二上',
    isbn: '9787040471755',
    commonPrice: 33,
    note: '概念抽象，建议买带例题解析的版本',
  },
  {
    course: '材料力学（第五版）',
    major: '功能材料',
    semester: '大二下',
    isbn: '9787040471731',
    commonPrice: 36,
    note: '计算题占比高，旧书笔记很有帮助',
  },
];

export const TEXTBOOK_MAJORS = Array.from(new Set(TEXTBOOKS.map((item) => item.major)));
export const TEXTBOOK_SEMESTERS = Array.from(new Set(TEXTBOOKS.map((item) => item.semester)));

/** 去掉版次、括号与上下册，得到用于匹配校内闲置的关键词 */
export function textbookKeyword(course: string): string {
  return course
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/第[一二三四五六七八九十0-9]+版/g, '')
    .replace(/[上下]册$/g, '')
    .trim();
}

/**
 * 按专业 / 学期匹配教材。
 * semester 传「大一」时，会匹配所有以「大一」开头的学期。
 */
export function matchTextbooks(major?: string, semester?: string): Textbook[] {
  return TEXTBOOKS.filter((item) => {
    const majorOk = !major || major === '全部' || item.major === major;
    const semesterOk =
      !semester ||
      semester === '全部' ||
      item.semester === semester ||
      item.semester.startsWith(semester);
    return majorOk && semesterOk;
  });
}
