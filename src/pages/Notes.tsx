import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import { moderateText } from '../lib/ai';
import type { ClassNote } from '../types';

const COLOR_PALETTE = ['#6366F1', '#8B5CF6', '#0EA5E9', '#14B8A6', '#F59E0B', '#10B981', '#EC4899', '#F43F5E'];

const genId = () => `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const formatDate = (ts: number) =>
  new Date(ts).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });

/** 首次进入且集合为空时写入 5 条演示笔记（归属当前用户） */
function buildSeedNotes(userId: string): ClassNote[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return [
    {
      id: 'note-seed-1', userId, course: '高等数学', title: '第五章 定积分换元法',
      content: '换元时记得同步更换积分上下限；第二类换元注意回代，三角代换后按直角三角形还原变量。',
      tags: ['公式', '期末'], color: '#6366F1',
      createdAt: now - 6 * day, updatedAt: now - 1 * day,
    },
    {
      id: 'note-seed-2', userId, course: '线性代数', title: '矩阵的秩与线性方程组',
      content: '秩决定解的结构：r(A)=r(A|b)=n 唯一解；等于未知数个数且小于元数则无穷多解。',
      tags: ['定理', '复习'], color: '#8B5CF6',
      createdAt: now - 8 * day, updatedAt: now - 2 * day,
    },
    {
      id: 'note-seed-3', userId, course: '功能材料', title: '晶体缺陷类型整理',
      content: '点缺陷（空位、间隙原子）、线缺陷（位错）、面缺陷（晶界、相界），结合实例记忆更牢。',
      tags: ['专业课', '概念'], color: '#14B8A6',
      createdAt: now - 10 * day, updatedAt: now - 3 * day,
    },
    {
      id: 'note-seed-4', userId, course: '大学英语', title: '四级高频固定搭配',
      content: 'account for 解释、result in 导致、be subject to 受制于、in light of 鉴于，写作可直接套用。',
      tags: ['词汇', 'CET4'], color: '#0EA5E9',
      createdAt: now - 12 * day, updatedAt: now - 4 * day,
    },
    {
      id: 'note-seed-5', userId, course: 'C语言', title: '指针与数组易错点',
      content: '数组名作参数会退化为指针，sizeof 得到的是指针大小；越界访问不会报错但结果未定义。',
      tags: ['代码', '易错'], color: '#F59E0B',
      createdAt: now - 14 * day, updatedAt: now - 5 * day,
    },
  ];
}

interface Draft {
  id?: string;
  course: string;
  title: string;
  content: string;
  tagsText: string;
  color: string;
}

const EMPTY_DRAFT: Draft = { course: '', title: '', content: '', tagsText: '', color: COLOR_PALETTE[0] };

export default function Notes() {
  const userId = db.getCurrentUserId();

  const [allNotes, setAllNotes] = useState<ClassNote[]>(() => {
    const existing = db.getCollection<ClassNote>('classNotes');
    if (existing.length === 0) {
      const seeded = buildSeedNotes(userId);
      db.saveCollection<ClassNote>('classNotes', seeded);
      return seeded;
    }
    return existing;
  });
  const [courseFilter, setCourseFilter] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);

  const mine = useMemo(
    () => allNotes.filter((note) => note.userId === userId),
    [allNotes, userId],
  );
  const courses = useMemo(
    () => Array.from(new Set(mine.map((note) => note.course))),
    [mine],
  );
  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return mine
      .filter((note) => courseFilter === 'all' || note.course === courseFilter)
      .filter(
        (note) =>
          !kw ||
          note.title.toLowerCase().includes(kw) ||
          note.content.toLowerCase().includes(kw) ||
          note.tags.some((tag) => tag.toLowerCase().includes(kw)),
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [mine, courseFilter, keyword]);

  const openNew = () => setDraft({ ...EMPTY_DRAFT });
  const openEdit = (note: ClassNote) =>
    setDraft({
      id: note.id,
      course: note.course,
      title: note.title,
      content: note.content,
      tagsText: note.tags.join(', '),
      color: note.color,
    });

  const handleSave = () => {
    if (!draft) return;
    const course = draft.course.trim();
    const title = draft.title.trim();
    const content = draft.content.trim();
    if (!course || !title) {
      alert('请填写课程与标题');
      return;
    }
    const moderation = moderateText(`${title}\n${content}`);
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    const tags = draft.tagsText
      .split(/[,，\s]+/)
      .map((tag) => tag.trim())
      .filter(Boolean);
    const now = Date.now();
    let next: ClassNote[];
    if (draft.id) {
      next = allNotes.map((note) =>
        note.id === draft.id
          ? { ...note, course, title, content, tags, color: draft.color, updatedAt: now }
          : note,
      );
    } else {
      const note: ClassNote = {
        id: genId(),
        userId,
        course,
        title,
        content,
        tags,
        color: draft.color,
        createdAt: now,
        updatedAt: now,
      };
      next = [note, ...allNotes];
    }
    db.saveCollection<ClassNote>('classNotes', next);
    setAllNotes(next);
    setDraft(null);
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('确定删除这条笔记吗？')) return;
    const next = allNotes.filter((note) => note.id !== id);
    db.saveCollection<ClassNote>('classNotes', next);
    setAllNotes(next);
  };

  return (
    <FeatureLayout title="课堂笔记" icon="📝" desc="分课程记录笔记，支持标签检索">
      <div className="space-y-3">
        {/* 筛选 + 搜索 + 新建 */}
        <div className="flex gap-2">
          <select
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
            className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs text-gray-600 shadow-sm ring-1 ring-gray-100 outline-none focus:ring-blue-200"
            aria-label="课程筛选"
          >
            <option value="all">全部课程</option>
            {courses.map((course) => (
              <option key={course} value={course}>
                {course}
              </option>
            ))}
          </select>
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-300" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="搜索标题/内容/标签"
              className="w-full rounded-xl bg-white py-2 pl-8 pr-3 text-xs text-gray-600 shadow-sm ring-1 ring-gray-100 outline-none focus:ring-blue-200"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="flex w-full items-center justify-center gap-1 rounded-xl bg-blue-600 py-2 text-xs font-medium text-white shadow-sm shadow-blue-200 transition hover:bg-blue-700"
        >
          <Plus size={14} /> 新建笔记
        </button>

        {/* 笔记列表 */}
        {filtered.length === 0 ? (
          <p className="rounded-2xl bg-white py-10 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">📝</span>
            没有匹配的笔记
          </p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((note) => (
              <div
                key={note.id}
                className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{ backgroundColor: `${note.color}1A`, color: note.color }}
                    >
                      {note.course}
                    </span>
                    <span className="text-[10px] text-gray-400">更新 {formatDate(note.updatedAt)}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-blue-500"
                      aria-label="编辑"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(note.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-rose-500"
                      aria-label="删除"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <h3 className="mt-2 truncate text-sm font-semibold text-gray-800">{note.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">{note.content}</p>
                {note.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {note.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500"
                      >
                        # {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 新建 / 编辑弹窗 */}
      {draft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800">
                {draft.id ? '编辑笔记' : '新建笔记'}
              </h3>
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
              <input
                value={draft.course}
                onChange={(event) => setDraft({ ...draft, course: event.target.value })}
                placeholder="课程（如 高等数学）"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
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
                placeholder="标签（逗号分隔，如 公式, 期末）"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {COLOR_PALETTE.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setDraft({ ...draft, color })}
                    className={`h-6 w-6 rounded-full ring-2 ${
                      draft.color === color ? 'ring-gray-400' : 'ring-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`选择颜色 ${color}`}
                  />
                ))}
              </div>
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
                onClick={handleSave}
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
