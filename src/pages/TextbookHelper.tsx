import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, ChevronRight } from 'lucide-react';
import { useApp } from '../store/AppContext';
import Breadcrumb from '../components/Breadcrumb';
import {
  TEXTBOOK_MAJORS,
  TEXTBOOK_SEMESTERS,
  matchTextbooks,
  textbookKeyword,
} from '../lib/textbooks';

/**
 * 教材助手：按专业 + 学期匹配内置教材库，
 * 并实时查询本地商品库中正在转让的件数（数据来自 db.ts）。
 */
export default function TextbookHelper() {
  const { products } = useApp();
  const [params] = useSearchParams();
  const initialMajor = params.get('major');
  const initialSemester = params.get('semester');
  const [major, setMajor] = useState(
    initialMajor && TEXTBOOK_MAJORS.includes(initialMajor) ? initialMajor : TEXTBOOK_MAJORS[0],
  );
  const [semester, setSemester] = useState(
    initialSemester && TEXTBOOK_SEMESTERS.includes(initialSemester)
      ? initialSemester
      : TEXTBOOK_SEMESTERS[0],
  );

  const list = useMemo(() => matchTextbooks(major, semester), [major, semester]);

  const withCounts = useMemo(
    () =>
      list.map((book) => {
        const keyword = textbookKeyword(book.course);
        const active = products.filter(
          (product) =>
            product.status !== 'sold' &&
            `${product.title}${product.desc}`.toLowerCase().includes(keyword.toLowerCase()),
        ).length;
        return { book, keyword, active };
      }),
    [list, products],
  );

  const totalActive = withCounts.reduce((sum, item) => sum + item.active, 0);

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[{ label: '首页', to: '/' }, { label: '教材助手' }]}
      />
      <div className="flex items-center gap-2">
        <Link
          to="/"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-100"
          aria-label="返回首页"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-semibold text-gray-800">教材助手</h1>
          <p className="text-[11px] text-gray-400">按专业 + 学期匹配，只有校园场景才有的找书方式</p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <BookOpen size={18} />
        </span>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-[11px] font-medium text-gray-500">专业</span>
            <select
              value={major}
              onChange={(event) => setMajor(event.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-emerald-400"
            >
              {TEXTBOOK_MAJORS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-gray-500">学期</span>
            <select
              value={semester}
              onChange={(event) => setSemester(event.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-emerald-400"
            >
              {TEXTBOOK_SEMESTERS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-2.5 text-[11px] text-gray-400">
          本专业这学期常用 <span className="font-semibold text-gray-700">{withCounts.length}</span> 本
          · 校内正在转让 <span className="font-semibold text-emerald-600">{totalActive}</span> 件
        </p>
      </div>

      <div className="space-y-2.5">
        {withCounts.map(({ book, keyword, active }) => (
          <div
            key={book.isbn}
            className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-gray-800">{book.course}</h2>
                <p className="mt-0.5 text-[10px] text-gray-400">
                  {book.major} · {book.semester}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-500">
                约 ¥{book.commonPrice}
              </span>
            </div>

            <p className="mt-1.5 text-[11px] leading-5 text-gray-500">{book.note}</p>
            <p className="mt-1 text-[10px] text-gray-400">ISBN {book.isbn}</p>

            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-gray-50 pt-2.5">
              <span className="text-[11px] text-gray-500">
                {active > 0 ? (
                  <>
                    校内正在转让{' '}
                    <span className="font-semibold text-emerald-600">{active}</span> 件
                  </>
                ) : (
                  '校内暂无在售'
                )}
              </span>
              {active > 0 && (
                <Link
                  to={`/market?keyword=${encodeURIComponent(keyword)}`}
                  className="flex items-center gap-0.5 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-medium text-white"
                >
                  去市场看看
                  <ChevronRight size={12} />
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="rounded-2xl bg-amber-50/70 px-3.5 py-2.5 text-[10px] leading-4 text-amber-700 ring-1 ring-amber-100">
        教材库为内置示例数据，用于校园场景演示；ISBN 与常见价仅供参考，校内转让件数来自本机商品数据实时统计。
      </p>
    </div>
  );
}
