import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { useApp } from '../store/AppContext';

type SortKey = 'default' | 'priceAsc' | 'priceDesc';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'default', label: '最新' },
  { key: 'priceAsc', label: '价格从低到高' },
  { key: 'priceDesc', label: '价格从高到低' },
];

export default function Market() {
  const { products } = useApp();
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('全部');
  const [sort, setSort] = useState<SortKey>('default');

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

      {list.length === 0 ? (
        <p className="rounded-2xl bg-white py-16 text-center text-xs text-gray-400 ring-1 ring-gray-100">
          <span className="mb-1 block text-2xl">📦</span>
          没有找到相关商品，换个关键词试试
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {list.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
