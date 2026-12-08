import { useMemo, useState } from 'react';
import { Plus, Search, ThumbsUp, X } from 'lucide-react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import { moderateText } from '../lib/ai';
import type { Experience, User } from '../types';

const CATEGORIES: Experience['category'][] = ['学习', '就业', '考研', '竞赛', '生活'];
const POSITIONING = '学长学姐经验传承与互助问答，仅供参考，非官方就业指导';

const genId = () => `exp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** 首次进入且集合为空时写入 6 条示例问答（覆盖五类，含提问/分享，部分匿名） */
function buildSeedExperiences(userId: string): Experience[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return [
    {
      id: 'exp-seed-1', userId: 'u2', category: '学习', type: 'question',
      title: '高数期末怎么复习效率高？', content: '积分和级数总是记不住，有没有学长推荐的复习路线？',
      tags: ['高数', '期末'], helpful: 12, anonymous: false, createdAt: now - 1 * day,
    },
    {
      id: 'exp-seed-2', userId: 'u3', category: '学习', type: 'share',
      title: '我的C语言入门路线（亲测有效）', content: '先啃指针与数组，再刷小项目；遇到段错误用 gdb 定位，比盲目改快很多。',
      tags: ['C语言', '入门'], helpful: 34, anonymous: false, createdAt: now - 2 * day,
    },
    {
      id: 'exp-seed-3', userId: 'u4', category: '就业', type: 'share',
      title: '暑期实习简历的三点建议', content: '项目写结果不写过程；尽量量化指标；一页纸足够，投递前找同学挑错别字。',
      tags: ['简历', '实习'], helpful: 48, anonymous: true, createdAt: now - 3 * day,
    },
    {
      id: 'exp-seed-4', userId: 'u5', category: '考研', type: 'question',
      title: '英语一和英语二怎么选', content: '目标院校指定英语一，但基础一般，想听听过来人的时间分配经验。',
      tags: ['考研', '英语'], helpful: 7, anonymous: true, createdAt: now - 4 * day,
    },
    {
      id: 'exp-seed-5', userId, category: '竞赛', type: 'share',
      title: '数模国赛组队经验', content: '三人分工建模/编程/写作，赛前至少合练一次；论文排版比想象中更重要。',
      tags: ['数模', '竞赛'], helpful: 21, anonymous: false, createdAt: now - 5 * day,
    },
    {
      id: 'exp-seed-6', userId, category: '生活', type: 'question',
      title: '怎么平衡社团和专业课', content: '加了两个社团，时间被切得很碎，学长们一般怎么安排优先级？',
      tags: ['时间管理', '社团'], helpful: 9, anonymous: false, createdAt: now - 6 * day,
    },
  ];
}

interface Draft {
  type: Experience['type'];
  category: Experience['category'];
  title: string;
  content: string;
  tagsText: string;
  anonymous: boolean;
}

const EMPTY_DRAFT: Draft = {
  type: 'share', category: '学习', title: '', content: '', tagsText: '', anonymous: false,
};

export default function Mentor() {
  const userId = db.getCurrentUserId();
  const likedKey = `mentor_helped_${userId}`;

  const [allExp, setAllExp] = useState<Experience[]>(() => {
    const existing = db.getCollection<Experience>('experiences');
    if (existing.length === 0) {
      const seeded = buildSeedExperiences(userId);
      db.saveCollection<Experience>('experiences', seeded);
      return seeded;
    }
    return existing;
  });
  const [category, setCategory] = useState<Experience['category']>('学习');
  const [keyword, setKeyword] = useState('');
  const [liked, setLiked] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(likedKey) || '[]');
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState<Draft | null>(null);

  const userNames = useMemo(() => {
    const map = new Map<string, string>();
    db.getCollection<User>('users').forEach((user) => map.set(user.id, user.name));
    return map;
  }, []);

  const visible = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return allExp
      .filter((item) => item.category === category)
      .filter(
        (item) =>
          !kw ||
          item.title.toLowerCase().includes(kw) ||
          item.content.toLowerCase().includes(kw) ||
          item.tags.some((tag) => tag.toLowerCase().includes(kw)),
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [allExp, category, keyword]);

  const persist = (next: Experience[]) => {
    db.saveCollection<Experience>('experiences', next);
    setAllExp(next);
  };

  const toggleHelpful = (item: Experience) => {
    const isLiked = liked.includes(item.id);
    const nextLiked = isLiked ? liked.filter((id) => id !== item.id) : [...liked, item.id];
    localStorage.setItem(likedKey, JSON.stringify(nextLiked));
    setLiked(nextLiked);
    persist(
      allExp.map((exp) =>
        exp.id === item.id ? { ...exp, helpful: Math.max(0, exp.helpful + (isLiked ? -1 : 1)) } : exp,
      ),
    );
  };

  const handlePublish = () => {
    if (!draft) return;
    const title = draft.title.trim();
    const content = draft.content.trim();
    if (!title || !content) {
      alert('请填写标题与内容');
      return;
    }
    const moderation = moderateText(`${title}\n${content}`);
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    const item: Experience = {
      id: genId(),
      userId,
      category: draft.category,
      type: draft.type,
      title,
      content,
      tags: draft.tagsText.split(/[,，\s]+/).map((tag) => tag.trim()).filter(Boolean),
      helpful: 0,
      anonymous: draft.anonymous,
      createdAt: Date.now(),
    };
    persist([item, ...allExp]);
    setDraft(null);
  };

  return (
    <FeatureLayout title="学长经验" icon="🎓" desc="学习/就业经验问答传承">
      <div className="space-y-3">
        {/* 定位小字 */}
        <p className="text-center text-[10px] text-gray-400">{POSITIONING}</p>

        {/* 类型 Tab */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={`类型 ${item}`}
              onClick={() => setCategory(item)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                category === item ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 ring-1 ring-gray-100'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* 搜索 + 发布 */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-300" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="搜索标题/内容/标签"
              className="w-full rounded-xl bg-white py-2 pl-8 pr-3 text-xs text-gray-600 shadow-sm ring-1 ring-gray-100 outline-none focus:ring-blue-200"
            />
          </div>
          <button
            type="button"
            onClick={() => setDraft({ ...EMPTY_DRAFT, category })}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-medium text-white shadow-sm shadow-blue-200 transition hover:bg-blue-700"
          >
            <Plus size={14} /> 发布经验
          </button>
        </div>

        {/* 列表 */}
        {visible.length === 0 ? (
          <p className="rounded-2xl bg-white py-10 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">🎓</span>
            还没有相关内容，来发布第一条吧
          </p>
        ) : (
          <div className="space-y-2.5">
            {visible.map((item) => {
              const isLiked = liked.includes(item.id);
              const author = item.anonymous ? '匿名学长/学姐' : userNames.get(item.userId) || '同学';
              return (
                <div
                  key={item.id}
                  data-exp={item.id}
                  className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        item.type === 'question' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
                      {item.type === 'question' ? '提问' : '分享'}
                    </span>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500">{item.category}</span>
                    <span className="ml-auto text-[10px] text-gray-400">{author}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-gray-800">{item.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">{item.content}</p>
                  {item.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <span key={tag} className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500">
                          # {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-2.5">
                    <button
                      type="button"
                      aria-label="有帮助"
                      onClick={() => toggleHelpful(item)}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        isLiked ? 'bg-blue-50 text-blue-600' : 'bg-gray-50 text-gray-500 ring-1 ring-gray-100'
                      }`}
                    >
                      <ThumbsUp size={12} /> 有帮助 {item.helpful}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 发布弹窗 */}
      {draft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800">发布经验</h3>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100"
                aria-label="关闭"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex gap-2">
                {(['question', 'share'] as Experience['type'][]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    aria-label={`发布类型 ${type}`}
                    onClick={() => setDraft({ ...draft, type })}
                    className={`flex-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                      draft.type === type ? 'bg-blue-600 text-white' : 'bg-gray-50 text-gray-500 ring-1 ring-gray-100'
                    }`}
                  >
                    {type === 'question' ? '提问' : '分享'}
                  </button>
                ))}
              </div>
              <select
                value={draft.category}
                onChange={(event) =>
                  setDraft({ ...draft, category: event.target.value as Experience['category'] })
                }
                aria-label="发布分类"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              >
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <input
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                placeholder="标题"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <textarea
                value={draft.content}
                onChange={(event) => setDraft({ ...draft, content: event.target.value })}
                placeholder="内容"
                rows={4}
                className="w-full resize-none rounded-xl bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <input
                value={draft.tagsText}
                onChange={(event) => setDraft({ ...draft, tagsText: event.target.value })}
                placeholder="标签（逗号分隔）"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <button
                type="button"
                aria-label="匿名发布开关"
                aria-pressed={draft.anonymous}
                onClick={() => setDraft({ ...draft, anonymous: !draft.anonymous })}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-[11px] font-medium transition ${
                  draft.anonymous ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-100' : 'bg-gray-50 text-gray-500 ring-1 ring-gray-100'
                }`}
              >
                <span>匿名发布（显示为"匿名学长/学姐"）</span>
                <span
                  className={`flex h-4 w-7 items-center rounded-full p-0.5 transition ${
                    draft.anonymous ? 'bg-blue-500' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`h-3 w-3 rounded-full bg-white transition ${draft.anonymous ? 'translate-x-3' : ''}`}
                  />
                </span>
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="flex-1 rounded-xl bg-gray-100 py-2 text-xs text-gray-600"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handlePublish}
                className="flex-1 rounded-xl bg-blue-600 py-2 text-xs font-medium text-white"
              >
                发布
              </button>
            </div>
          </div>
        </div>
      )}
    </FeatureLayout>
  );
}
