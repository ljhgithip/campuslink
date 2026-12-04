import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import * as db from '../data/db';
import type { CollectionKey } from '../data/db';
import { CRISIS_HELP_MESSAGE, moderateText, recordViolation } from '../lib/ai';
import { useListStatus } from '../hooks/useListStatus';
import { useSubmitGuard } from '../hooks/useSubmitGuard';
import { EmptyState, ErrorState, SkeletonList } from './ListStates';

export interface GenericFieldConfig {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select' | 'date';
  options?: string[];
  render?: (value: unknown, item: Record<string, unknown>) => ReactNode;
}

export interface GenericListConfig {
  title: string;
  icon: string;
  fields: GenericFieldConfig[];
  seedData: Record<string, unknown>[];
  storageKey: CollectionKey;
  /** 卡片底部附加操作区（如「我来接单」），点击不会触发卡片详情 */
  renderCardAction?: (item: Record<string, unknown>) => ReactNode;
  /** 发布成功后展示的匹配推荐 */
  renderMatches?: (values: Record<string, string>) => ReactNode;
  /** 新建记录时补充的业务字段（如发布人、发布时间） */
  buildItem?: (values: Record<string, string>) => Record<string, unknown>;
}

const genId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const fieldValue = (field: GenericFieldConfig, item: Record<string, unknown>) =>
  field.render ? field.render(item[field.key], item) : String(item[field.key] ?? '');

export default function GenericList({
  title,
  icon,
  fields,
  seedData,
  storageKey,
  renderCardAction,
  renderMatches,
  buildItem,
}: GenericListConfig) {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [keyword, setKeyword] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [publishedValues, setPublishedValues] = useState<Record<string, string> | null>(null);
  const { status, retry } = useListStatus();
  const { busy, tryStart } = useSubmitGuard();

  useEffect(() => {
    const stored = db.getCollection<Record<string, unknown>>(storageKey);
    if (stored.length === 0 && seedData.length > 0) {
      db.saveCollection<Record<string, unknown>>(storageKey, seedData);
      setItems(seedData);
    } else {
      setItems(stored);
    }
  }, [storageKey, seedData]);

  const refresh = () => setItems(db.getCollection<Record<string, unknown>>(storageKey));

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return items;
    return items.filter((item) =>
      fields.some((field) => String(item[field.key] ?? '').toLowerCase().includes(kw)),
    );
  }, [items, keyword, fields]);

  const guard = () => {
    try {
      db.assertNotBanned(db.getCurrentUserId());
      return true;
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return false;
    }
  };

  const handleAdd = () => {
    if (!tryStart()) return;
    if (!guard()) return;

    for (const field of fields) {
      if (!(form[field.key] ?? '').trim()) {
        alert(`请填写${field.label}`);
        return;
      }
    }

    const content = fields
      .filter(
        (field) =>
          field.type === 'text' || field.type === 'textarea' || field.type === undefined,
      )
      .map((field) => (form[field.key] ?? '').trim())
      .filter(Boolean)
      .join('\n');

    if (content) {
      const currentUserId = db.getCurrentUserId();
      const moderation = moderateText(content);
      if (moderation.needHelp) {
        alert(CRISIS_HELP_MESSAGE);
      }
      if (moderation.level === 'ban' || moderation.level === 'delete') {
        recordViolation(currentUserId, content, moderation);
        db.loadAll();
        alert(`内容未通过审核：${moderation.reason}`);
        return;
      }
      if (moderation.level === 'warn') {
        recordViolation(currentUserId, content, moderation);
      }
    }

    const values = { ...form };
    const item: Record<string, unknown> = {
      id: genId(storageKey),
      ...(buildItem ? buildItem(values) : {}),
    };
    fields.forEach((field) => {
      const raw = values[field.key] ?? '';
      item[field.key] = field.type === 'number' ? Number(raw) : raw;
    });

    db.saveCollection<Record<string, unknown>>(storageKey, [item, ...items]);
    refresh();
    setForm({});
    setShowAdd(false);
    if (renderMatches) setPublishedValues(values);
  };

  const handleDelete = (id: string) => {
    if (!guard()) return;
    if (!window.confirm('确定删除这条记录吗？')) return;
    db.saveCollection<Record<string, unknown>>(
      storageKey,
      items.filter((item) => String(item.id) !== id),
    );
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800">
          <span className="mr-1.5">{icon}</span>
          {title}
        </h1>
        <button
          type="button"
          onClick={() => {
            setForm({});
            setShowAdd(true);
          }}
          className="flex items-center gap-1 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-medium text-white"
        >
          <Plus size={14} />
          发布
        </button>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder={`搜索${title}`}
          className="w-full rounded-full border border-gray-200 bg-white py-2.5 pl-9 pr-4 text-sm text-gray-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {publishedValues && renderMatches && (
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-blue-100">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-700">为你匹配</span>
            <button
              type="button"
              onClick={() => setPublishedValues(null)}
              className="text-[11px] text-gray-400"
            >
              收起
            </button>
          </div>
          {renderMatches(publishedValues)}
        </div>
      )}

      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : filtered.length === 0 ? (
        <EmptyState emoji="📝" text="暂时没有内容，点击右上角发布一条吧" />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={String(item.id)}
              onClick={() => setDetail(item)}
              className="cursor-pointer rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100 transition hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="line-clamp-2 text-sm font-medium text-gray-800">
                  {String(item[fields[0]?.key ?? 'title'] ?? '')}
                </h3>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleDelete(String(item.id));
                  }}
                  className="shrink-0 text-gray-300 transition hover:text-rose-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="mt-1.5 space-y-0.5">
                {fields.slice(1, 3).map((field) => (
                  <div key={field.key} className="truncate text-[11px] text-gray-400">
                    {field.label}：{fieldValue(field, item)}
                  </div>
                ))}
              </div>
              {renderCardAction && (
                <div className="mt-2" onClick={(event) => event.stopPropagation()}>
                  {renderCardAction(item)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setDetail(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-800">
                {icon} {title}详情
              </h2>
              <button type="button" onClick={() => setDetail(null)}>
                <X size={16} className="text-gray-400" />
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {fields.map((field) => (
                <div key={field.key} className="text-xs leading-5">
                  <span className="text-gray-400">{field.label}：</span>
                  <span className="text-gray-700">{fieldValue(field, detail) || '-'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-800">
                发布{title}
              </h2>
              <button type="button" onClick={() => setShowAdd(false)}>
                <X size={16} className="text-gray-400" />
              </button>
            </div>

            <div className="mt-3 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {fields.map((field) => (
                <div key={field.key}>
                  <label className="text-xs font-medium text-gray-500">{field.label}</label>
                  {field.type === 'textarea' ? (
                    <textarea
                      value={form[field.key] ?? ''}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, [field.key]: event.target.value }))
                      }
                      rows={3}
                      className="mt-1 w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={form[field.key] ?? ''}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, [field.key]: event.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400"
                    >
                      <option value="">请选择</option>
                      {(field.options ?? []).map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                      value={form[field.key] ?? ''}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, [field.key]: event.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"
                    />
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={busy}
              className="mt-4 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white disabled:bg-gray-300"
            >
              {busy ? '发布中…' : '发布'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
