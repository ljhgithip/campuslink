import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import { moderateText } from '../lib/ai';
import type { ReferenceItem } from '../types';

const COPYRIGHT =
  '本功能仅用于管理你已合法获取的文献条目与个人阅读笔记，记录的是元数据和文件名提示，不提供任何文献下载、不托管 PDF、不侵犯版权';

const genId = () => `ref-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** 首次进入且集合为空时写入 3 条示例文献条目（归属当前用户） */
function buildSeedRefs(userId: string): ReferenceItem[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return [
    {
      id: 'ref-seed-1', userId, title: '深度学习', authors: 'Ian Goodfellow, Yoshua Bengio, Aaron Courville',
      source: 'MIT Press', year: 2016, tags: ['机器学习', '教材'],
      note: '第 5 章反向传播推导很细，配合课程再看一遍。', read: true, createdAt: now - 9 * day,
    },
    {
      id: 'ref-seed-2', userId, title: '基于注意力机制的文本分类方法研究', authors: '李明, 王芳',
      source: '某高校学报', year: 2021, tags: ['NLP', '论文'],
      note: '注意力权重可视化的那张图很有参考价值。', read: false, createdAt: now - 6 * day,
    },
    {
      id: 'ref-seed-3', userId, title: '材料科学基础', authors: '胡赓祥, 蔡珣',
      source: '上海交通大学出版社', year: 2010, tags: ['材料', '教材'],
      note: '晶体结构章节与功能材料课内容互补。', read: true, createdAt: now - 3 * day,
    },
  ];
}

interface RefDraft {
  title: string;
  authors: string;
  source: string;
  year: string;
  doi: string;
  link: string;
  tagsText: string;
  note: string;
}

const EMPTY_DRAFT: RefDraft = { title: '', authors: '', source: '', year: '', doi: '', link: '', tagsText: '', note: '' };

export default function Refs() {
  const userId = db.getCurrentUserId();

  const [allRefs, setAllRefs] = useState<ReferenceItem[]>(() => {
    const existing = db.getCollection<ReferenceItem>('references');
    if (existing.length === 0) {
      const seeded = buildSeedRefs(userId);
      db.saveCollection<ReferenceItem>('references', seeded);
      return seeded;
    }
    return existing;
  });
  const [tagFilter, setTagFilter] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [draft, setDraft] = useState<RefDraft | null>(null);

  const persist = (next: ReferenceItem[]) => {
    db.saveCollection<ReferenceItem>('references', next);
    setAllRefs(next);
  };

  const mine = useMemo(() => allRefs.filter((item) => item.userId === userId), [allRefs, userId]);
  const tags = useMemo(() => Array.from(new Set(mine.flatMap((item) => item.tags))), [mine]);
  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return mine
      .filter((item) => tagFilter === 'all' || item.tags.includes(tagFilter))
      .filter(
        (item) =>
          !kw ||
          item.title.toLowerCase().includes(kw) ||
          item.authors.toLowerCase().includes(kw) ||
          item.tags.some((tag) => tag.toLowerCase().includes(kw)),
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [mine, tagFilter, keyword]);

  const toggleExpand = (item: ReferenceItem) => {
    if (expandedId === item.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(item.id);
    setNoteDraft(item.note);
  };

  const saveNote = (item: ReferenceItem) => {
    const moderation = moderateText(noteDraft);
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    persist(allRefs.map((ref) => (ref.id === item.id ? { ...ref, note: noteDraft.trim() } : ref)));
  };

  const toggleRead = (item: ReferenceItem) => {
    persist(allRefs.map((ref) => (ref.id === item.id ? { ...ref, read: !ref.read } : ref)));
  };

  const handleAdd = () => {
    if (!draft) return;
    const title = draft.title.trim();
    const authors = draft.authors.trim();
    if (!title || !authors) {
      alert('请填写标题与作者');
      return;
    }
    const moderation = moderateText(`${title}\n${draft.note.trim()}`);
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    const yearNumber = draft.year.trim() ? Number(draft.year.trim()) : undefined;
    const item: ReferenceItem = {
      id: genId(),
      userId,
      title,
      authors,
      source: draft.source.trim() || undefined,
      year: yearNumber && !Number.isNaN(yearNumber) ? yearNumber : undefined,
      doi: draft.doi.trim() || undefined,
      link: draft.link.trim() || undefined,
      tags: draft.tagsText.split(/[,，\s]+/).map((tag) => tag.trim()).filter(Boolean),
      note: draft.note.trim(),
      read: false,
      createdAt: Date.now(),
    };
    persist([item, ...allRefs]);
    setDraft(null);
  };

  return (
    <FeatureLayout title="文献存档" icon="📚" desc="个人文献条目与阅读笔记">
      <div className="space-y-3">
        {/* 版权声明 · 固定卡片 */}
        <div className="rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[11px] leading-5 text-amber-700 ring-1 ring-amber-100">
          {COPYRIGHT}
        </div>

        {/* 搜索 + 添加 */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-300" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="搜索标题/作者/标签"
              className="w-full rounded-xl bg-white py-2 pl-8 pr-3 text-xs text-gray-600 shadow-sm ring-1 ring-gray-100 outline-none focus:ring-blue-200"
            />
          </div>
          <button
            type="button"
            onClick={() => setDraft({ ...EMPTY_DRAFT })}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-medium text-white shadow-sm shadow-blue-200 transition hover:bg-blue-700"
          >
            <Plus size={14} /> 添加文献
          </button>
        </div>

        {/* 标签筛选 */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTagFilter('all')}
              aria-label="筛选标签 全部"
              className={`rounded-full px-2.5 py-1 text-[10px] font-medium transition ${
                tagFilter === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 ring-1 ring-gray-100'
              }`}
            >
              全部
            </button>
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter(tag)}
                aria-label={`筛选标签 ${tag}`}
                className={`rounded-full px-2.5 py-1 text-[10px] font-medium transition ${
                  tagFilter === tag ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 ring-1 ring-gray-100'
                }`}
              >
                # {tag}
              </button>
            ))}
          </div>
        )}

        {/* 文献列表 */}
        {filtered.length === 0 ? (
          <p className="rounded-2xl bg-white py-10 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">📚</span>
            没有匹配的文献条目
          </p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => {
              const expanded = expandedId === item.id;
              return (
                <div
                  key={item.id}
                  data-ref={item.id}
                  className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(item)}
                    aria-label="展开详情"
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-800">{item.title}</h3>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          item.read ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                        }`}
                      >
                        {item.read ? '已读' : '想读'}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-gray-500">
                      {item.authors}
                      {item.source ? ` · ${item.source}` : ''}
                      {item.year ? ` · ${item.year}` : ''}
                    </p>
                    {item.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {item.tags.map((tag) => (
                          <span key={tag} className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500">
                            # {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>

                  {expanded && (
                    <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">
                      {item.doi && (
                        <p className="text-[11px] text-gray-500">DOI：{item.doi}</p>
                      )}
                      {item.link && (
                        <p className="break-all text-[11px] text-gray-500">链接：{item.link}</p>
                      )}
                      <textarea
                        value={noteDraft}
                        onChange={(event) => setNoteDraft(event.target.value)}
                        placeholder="记录你的阅读笔记…"
                        rows={3}
                        className="w-full resize-none rounded-xl bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveNote(item)}
                          className="flex-1 rounded-xl bg-blue-600 py-1.5 text-[11px] font-medium text-white"
                        >
                          保存笔记
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleRead(item)}
                          className="flex-1 rounded-xl bg-gray-50 py-1.5 text-[11px] font-medium text-gray-600 ring-1 ring-gray-100"
                        >
                          {item.read ? '标为想读' : '标为已读'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 添加文献弹窗 */}
      {draft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800">添加文献</h3>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100"
                aria-label="关闭"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-[65vh] space-y-2.5 overflow-y-auto pr-1">
              <input
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                placeholder="文献标题"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <input
                value={draft.authors}
                onChange={(event) => setDraft({ ...draft, authors: event.target.value })}
                placeholder="作者（多位用逗号分隔）"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <div className="flex gap-2">
                <input
                  value={draft.source}
                  onChange={(event) => setDraft({ ...draft, source: event.target.value })}
                  placeholder="来源（期刊/出版社）"
                  className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                />
                <input
                  value={draft.year}
                  onChange={(event) => setDraft({ ...draft, year: event.target.value })}
                  placeholder="年份"
                  inputMode="numeric"
                  className="w-24 shrink-0 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                />
              </div>
              <input
                value={draft.doi}
                onChange={(event) => setDraft({ ...draft, doi: event.target.value })}
                placeholder="DOI（可选）"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <input
                value={draft.link}
                onChange={(event) => setDraft({ ...draft, link: event.target.value })}
                placeholder="链接（仅保存文本，不做抓取）"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <input
                value={draft.tagsText}
                onChange={(event) => setDraft({ ...draft, tagsText: event.target.value })}
                placeholder="标签（逗号分隔，如 教材, 论文）"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <textarea
                value={draft.note}
                onChange={(event) => setDraft({ ...draft, note: event.target.value })}
                placeholder="个人笔记（可选）"
                rows={3}
                className="w-full resize-none rounded-xl bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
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
                onClick={handleAdd}
                className="flex-1 rounded-xl bg-blue-600 py-2 text-xs font-medium text-white"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </FeatureLayout>
  );
}
