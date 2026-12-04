import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Search, Trash2, X } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import type { SearchHistoryItem } from '../types';

const HISTORY_MAX = 10;
const HOT_WORDS = ['高数书', '耳机', '电动车', '代取快递'];

const normalize = (value: string) =>
  value.toLowerCase().replace(/[\s·•.,，。!！?？'"“”‘’()（）\-_、]/g, '');

// 去掉「书 / 教材 / 二手」这类泛词，让「高数书」也能命中「高等数学」
const stripGeneric = (value: string) => value.replace(/(书|教材|的|求购|二手|闲置)+$/g, '');

const isSubsequence = (target: string, query: string) => {
  let index = 0;
  for (const char of target) {
    if (char === query[index]) index += 1;
    if (index === query.length) return true;
  }
  return index === query.length;
};

// 模糊匹配：包含优先，其次按字符顺序的子序列匹配（仍限定在商品名内）
const fuzzyMatch = (title: string, keyword: string) => {
  const normalizedTitle = normalize(title);
  const normalizedKeyword = normalize(keyword);
  if (!normalizedKeyword) return false;
  return [normalizedKeyword, stripGeneric(normalizedKeyword)]
    .filter(Boolean)
    .some(
      (candidate) =>
        normalizedTitle.includes(candidate) ||
        (candidate.length >= 2 && isSubsequence(normalizedTitle, candidate)),
    );
};

const genId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export default function GlobalSearch() {
  const navigate = useNavigate();
  const { products } = useApp();
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<SearchHistoryItem[]>(() =>
    db.getCollection<SearchHistoryItem>('searchHistory'),
  );
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const results = useMemo(() => {
    const value = keyword.trim();
    if (!value) return [];
    return products
      .filter((product) => product.status !== 'sold')
      .filter((product) => fuzzyMatch(product.title, value))
      .slice(0, 6);
  }, [products, keyword]);

  const persistHistory = (next: SearchHistoryItem[]) => {
    db.saveCollection<SearchHistoryItem>('searchHistory', next);
    setHistory(next);
  };

  // 最多 10 条，重复词提前，超出淘汰最早记录
  const saveHistory = (word: string) => {
    const value = word.trim();
    if (!value) return;
    const next = [
      { id: genId('sh'), keyword: value, createdAt: Date.now() },
      ...db
        .getCollection<SearchHistoryItem>('searchHistory')
        .filter((item) => item.keyword !== value),
    ].slice(0, HISTORY_MAX);
    persistHistory(next);
  };

  const submit = (word?: string) => {
    const value = (word ?? keyword).trim();
    if (!value) return;
    saveHistory(value);
    setKeyword(value);
    setOpen(false);
    navigate(`/market?keyword=${encodeURIComponent(value)}`);
  };

  const pickWord = (word: string) => {
    setKeyword(word);
    setOpen(true);
  };

  return (
    <div ref={boxRef} className="relative">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={keyword}
            onChange={(event) => {
              setKeyword(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="搜索商品，如 高数书 / 耳机"
            aria-label="全局搜索商品"
            className="w-full rounded-full border border-gray-200 bg-gray-50 py-2 pl-8 pr-16 text-xs text-gray-700 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
          />
          {keyword && (
            <button
              type="button"
              aria-label="清空搜索词"
              onClick={() => {
                setKeyword('');
                setOpen(true);
              }}
              className="absolute right-14 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-gray-200 text-gray-500"
            >
              <X size={12} />
            </button>
          )}
          <button
            type="submit"
            className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white"
          >
            搜索
          </button>
        </div>
      </form>

      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-2xl bg-white p-3 shadow-xl ring-1 ring-gray-100">
          {keyword.trim() ? (
            <div className="space-y-1">
              {results.length === 0 ? (
                <p className="px-1 py-3 text-center text-[11px] text-gray-400">
                  没有匹配的商品，按回车去市场看看
                </p>
              ) : (
                results.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => {
                      saveHistory(keyword);
                      setOpen(false);
                      navigate(`/product/${product.id}`);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-2 text-left transition hover:bg-gray-50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs text-gray-700">{product.title}</span>
                      <span className="text-[10px] text-gray-400">
                        {product.category} · {product.pickupSpot}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-rose-500">
                      ¥{product.price}
                    </span>
                  </button>
                ))
              )}
              <button
                type="button"
                onClick={() => submit()}
                className="w-full rounded-xl bg-blue-50 py-2 text-[11px] font-medium text-blue-600"
              >
                在市场中搜索「{keyword.trim()}」
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-gray-400">热门搜索</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {HOT_WORDS.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => pickWord(word)}
                    className="rounded-full bg-gray-50 px-2.5 py-1 text-[11px] text-gray-600 ring-1 ring-gray-100"
                  >
                    {word}
                  </button>
                ))}
              </div>

              {history.length > 0 && (
                <div className="mt-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-gray-400">
                      <Clock size={11} />
                      搜索历史
                    </span>
                    <button
                      type="button"
                      onClick={() => persistHistory([])}
                      className="flex items-center gap-0.5 text-[11px] text-gray-400 transition hover:text-rose-500"
                    >
                      <Trash2 size={11} />
                      清空
                    </button>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {history.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => pickWord(item.keyword)}
                        className="max-w-full truncate rounded-full bg-blue-50/70 px-2.5 py-1 text-[11px] text-blue-600"
                      >
                        {item.keyword}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
