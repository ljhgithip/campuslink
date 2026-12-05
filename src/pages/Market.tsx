import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import Breadcrumb from '../components/Breadcrumb';
import WantsBoard from '../components/WantsBoard';
import { EmptyState, ErrorState, SkeletonList } from '../components/ListStates';
import { useListStatus } from '../hooks/useListStatus';
import { useApp } from '../store/AppContext';

type SortKey = 'default' | 'priceAsc' | 'priceDesc';
type MarketTab = 'sale' | 'wants';

const TABS: { key: MarketTab; label: string }[] = [
  { key: 'sale', label: '在售闲置' },
  { key: 'wants', label: '求购专区' },
];

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'default', label: '最新' },
  { key: 'priceAsc', label: '价格从低到高' },
  { key: 'priceDesc', label: '价格从高到低' },
];

export default function Market() {
  const { products } = useApp();
  const [searchParams] = useSearchParams();
  const urlKeyword = searchParams.get('keyword') ?? '';
  const [tab, setTab] = useState<MarketTab>('sale');
  const [keyword, setKeyword] = useState(urlKeyword);
  const [category, setCategory] = useState('全部');
  const [sort, setSort] = useState<SortKey>('default');
  const { status, retry } = useListStatus();

  // 顶部全局搜索通过 ?keyword= 跳转过来时，回到在售 Tab 并同步关键词
  useEffect(() => {
    setKeyword(urlKeyword);
    if (urlKeyword) setTab('sale');
  }, [urlKeyword]);

  const categories = useMemo(
    () => ['全部', ...Array.from(new Set(products.map((product) => product.category)))],
    [products],
  );

  const list = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    const filtered = products.filter((product) => {
      if (product.status === 'sold') return false;
      const matchCategory = category === '全部' || product.category === category;
      const matchKeyword =
        !kw ||
        product.title.toLowerCase().includes(kw) ||
        product.desc.toLowerCase().includes(kw);
      return matchCategory && matchKeyword;
    });

    if (sort === 'priceAsc') return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === 'priceDesc') return [...filtered].sort((a, b) => b.price - a.price);
    return [...filtered].sort((a, b) => b.createdAt - a.createdAt);
  }, [products, keyword, category, sort]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-800">二手市场</h1>

      <Breadcrumb
        items={[
          { label: '首页', to: '/' },
          { label: '二手市场', to: '/market' },
          { label: category === '全部' ? '全部在售' : category },
        ]}
      />

      <div className="flex gap-1 rounded-full bg-white p-1 shadow-sm ring-1 ring-gray-100">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`flex-1 rounded-full py-1.5 text-xs transition ${
              tab === item.key
                ? 'bg-blue-600 font-medium text-white'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'wants' ? (
        <WantsBoard />
      ) : (
        <>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="搜索你想找的闲置"
              className="w-full rounded-full border border-gray-200 bg-white py-2.5 pl-9 pr-4 text-sm text-gray-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs transition ${
                  category === item
                    ? 'bg-blue-600 font-medium text-white'
                    : 'bg-white text-gray-500 ring-1 ring-gray-200'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            {SORT_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setSort(option.key)}
                className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                  sort === option.key
                    ? 'bg-blue-50 font-medium text-blue-600'
                    : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {status === 'loading' ? (
            <SkeletonList count={4} variant="grid" />
          ) : status === 'error' ? (
            <ErrorState onRetry={retry} />
          ) : list.length === 0 ? (
            <EmptyState emoji="📦" text="没有找到相关商品，换个关键词试试" />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {list.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
