import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bike,
  HelpCircle,
  Image as ImageIcon,
  Moon,
  Printer,
  Search,
  ShoppingBag,
  Sparkles,
  Upload,
  Users,
  type LucideIcon,
} from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { useApp } from '../store/AppContext';

interface ServiceItem {
  id: string;
  label: string;
  icon: LucideIcon;
  to: string;
  color: string;
  badge?: string;
}

const SERVICES: ServiceItem[] = [
  { id: 'market', label: '二手市场', icon: ShoppingBag, to: '/market', color: 'bg-blue-50 text-blue-600', badge: '热门' },
  { id: 'publish', label: '发布闲置', icon: Upload, to: '/publish', color: 'bg-rose-50 text-rose-500' },
  { id: 'lost-found', label: '失物招领', icon: Search, to: '/services/lost-found', color: 'bg-amber-50 text-amber-600' },
  { id: 'errand', label: '跑腿代办', icon: Bike, to: '/services/errand', color: 'bg-emerald-50 text-emerald-600' },
  { id: 'print', label: '打印复印', icon: Printer, to: '/services/print', color: 'bg-sky-50 text-sky-600' },
  { id: 'partner', label: '搭子组队', icon: Users, to: '/services/buddy', color: 'bg-purple-50 text-purple-600' },
  { id: 'help', label: '求助问答', icon: HelpCircle, to: '/services/qa', color: 'bg-orange-50 text-orange-600' },
  { id: 'mood', label: '情感树洞', icon: Moon, to: '/mood', color: 'bg-blue-50 text-blue-500', badge: '推荐' },
  { id: 'scenery', label: '风景广场', icon: ImageIcon, to: '/scenery', color: 'bg-teal-50 text-teal-600' },
];

const SERVICE_GROUPS = [
  { title: '交易服务', ids: ['market', 'publish'] },
  { title: '校园服务', ids: ['lost-found', 'errand', 'print', 'partner', 'help'] },
  { title: '社区服务', ids: ['mood', 'scenery'] },
];

export default function Home() {
  const { currentUser, products } = useApp();

  const hour = new Date().getHours();
  const greeting = hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好';

  const onSaleCount = products.filter((product) => product.status === 'onSale').length;
  const soldProducts = products.filter((product) => product.status === 'sold');
  const soldCount = soldProducts.length;
  const soldAmount = soldProducts.reduce((sum, product) => sum + product.price, 0);

  const latest = [...products]
    .filter((product) => product.status !== 'sold')
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 8);

  const stats = [
    { label: '在售商品', value: String(onSaleCount) },
    { label: '累计成交', value: String(soldCount) },
    { label: '累计金额', value: `¥${soldAmount.toLocaleString('zh-CN')}` },
    { label: '我的信用', value: String(currentUser?.credit ?? '--') },
  ];

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-xl font-bold text-gray-800">
          {greeting}，{currentUser?.name ?? '同学'}
        </h1>
        <p className="mt-1 text-xs text-gray-400">今天也要好好生活，顺便把闲置流转起来。</p>
        <p className="mt-1.5 text-[11px] text-gray-400">演示版本 · 数据仅保存在本机浏览器</p>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-gray-700">服务广场</h2>

        <div className="mb-3 flex items-start gap-2 rounded-2xl bg-blue-50 px-3.5 py-2.5 text-[11px] leading-5 text-blue-600 ring-1 ring-blue-100">
          <Sparkles size={14} className="mt-0.5 shrink-0" />
          <span>CampusLink · 聊天即交易，让闲置在同学间流动起来</span>
        </div>

        <div className="space-y-3">
          {SERVICE_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-[11px] font-medium text-gray-400">{group.title}</h3>
              <div className="grid grid-cols-3 gap-2.5">
                {group.ids.map((id) => {
                  const service = SERVICES.find((item) => item.id === id);
                  if (!service) return null;
                  const Icon = service.icon;
                  return (
                    <Link
                      key={service.id}
                      to={service.to}
                      className="relative flex flex-col items-center gap-2 rounded-2xl bg-white py-3.5 shadow-sm ring-1 ring-gray-100 transition hover:shadow-md"
                    >
                      {service.badge && (
                        <span className="absolute right-2 top-2 rounded-full bg-orange-500 px-1.5 py-0.5 text-[9px] font-medium leading-none text-white">
                          {service.badge}
                        </span>
                      )}
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${service.color}`}>
                        <Icon size={20} />
                      </span>
                      <span className="text-[11px] text-gray-600">{service.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-gray-700">数据看板</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
              <div className="text-lg font-bold text-gray-800">{stat.value}</div>
              <div className="mt-0.5 text-[11px] text-gray-400">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700">最新闲置</h2>
          <Link to="/market" className="flex items-center gap-0.5 text-xs text-blue-500">
            更多
            <ArrowRight size={14} />
          </Link>
        </div>

        {latest.length === 0 ? (
          <p className="rounded-2xl bg-white py-10 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">🛍️</span>
            还没有闲置，去发布第一件吧
          </p>
        ) : (
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
            {latest.map((product) => (
              <div key={product.id} className="w-[150px] shrink-0">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
