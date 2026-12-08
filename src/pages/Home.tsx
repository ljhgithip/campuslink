import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bike,
  BookOpen,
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
import { AGENT_AVATARS } from '../lib/agentAvatar';
import { POLICY_CARDS } from '../lib/policyCards';
import { FEATURE_REGISTRY } from '../features/registry';

interface ServiceItem {
  id: string;
  label: string;
  icon: LucideIcon | string;
  to: string;
  color: string;
  badge?: string;
  desc?: string;
}

// 从 FEATURE_REGISTRY 派生 V3 功能入口，复用现有 SERVICES 项格式与三列网格渲染
const FEATURE_SERVICES: ServiceItem[] = FEATURE_REGISTRY.map((feature) => ({
  id: feature.id,
  label: feature.name,
  icon: feature.icon,
  to: feature.path,
  color: feature.color,
  badge: feature.badge,
  desc: feature.desc,
}));

const SERVICES: ServiceItem[] = [
  { id: 'market', label: '二手市场', icon: ShoppingBag, to: '/market', color: 'bg-blue-50 text-blue-600', badge: '热门' },
  { id: 'publish', label: '发布闲置', icon: Upload, to: '/publish', color: 'bg-rose-50 text-rose-500' },
  { id: 'lost-found', label: '失物招领', icon: Search, to: '/services/lostFound', color: 'bg-amber-50 text-amber-600' },
  { id: 'errand', label: '跑腿代办', icon: Bike, to: '/services/errand', color: 'bg-emerald-50 text-emerald-600' },
  { id: 'print', label: '打印复印', icon: Printer, to: '/services/print', color: 'bg-sky-50 text-sky-600' },
  { id: 'partner', label: '搭子组队', icon: Users, to: '/buddies', color: 'bg-purple-50 text-purple-600' },
  { id: 'help', label: '求助问答', icon: HelpCircle, to: '/services/qa', color: 'bg-orange-50 text-orange-600' },
  { id: 'mood', label: '情感树洞', icon: Moon, to: '/mood', color: 'bg-blue-50 text-blue-500', badge: '推荐' },
  { id: 'scenery', label: '风景广场', icon: ImageIcon, to: '/scenery', color: 'bg-teal-50 text-teal-600' },
  { id: 'seats', label: '座位查询', icon: '🪑', to: '/seats', color: 'bg-emerald-50 text-emerald-600', badge: '新' },
  ...FEATURE_SERVICES,
];

const SERVICE_GROUPS = [
  { title: '交易服务', ids: ['market', 'publish'] },
  { title: '校园服务', ids: ['lost-found', 'errand', 'print', 'partner', 'help', 'seats'] },
  { title: '社区服务', ids: ['mood', 'scenery'] },
  { title: '学习成长', ids: FEATURE_REGISTRY.filter((feature) => feature.category === '学习成长').map((feature) => feature.id) },
  { title: '生活健康', ids: FEATURE_REGISTRY.filter((feature) => feature.category === '生活健康').map((feature) => feature.id) },
  { title: '趣味互动', ids: FEATURE_REGISTRY.filter((feature) => feature.category === '趣味互动').map((feature) => feature.id) },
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

        <div className="relative mb-6 flex items-start gap-2 rounded-2xl bg-blue-50 px-3.5 py-2.5 pr-20 text-[11px] leading-5 text-blue-600 ring-1 ring-blue-100">
          <Sparkles size={14} className="mt-0.5 shrink-0" />
          <span>CampusLink · 聊天即交易，让闲置在同学间流动起来</span>
          <Link
            to="/agent"
            className="absolute -bottom-3 right-2.5 flex items-center gap-1 rounded-full bg-orange-500 py-1 pl-1 pr-2.5 text-[10px] font-medium text-white shadow-lg shadow-orange-200"
          >
            <img src={AGENT_AVATARS.idle} alt="小缘" className="h-5 w-5" />
            AI 小缘
          </Link>
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-700">校园热点</h3>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[9px] text-gray-500">
              内置卡片
            </span>
          </div>
          <p className="mb-2 mt-1 text-[10px] leading-4 text-gray-400">
            政策解读卡片 · 内置内容，帮助同学了解校园相关方向
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {POLICY_CARDS.map((card) => (
              <Link
                key={card.id}
                to={card.target}
                className="w-[148px] shrink-0 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-gray-100 transition hover:shadow-md"
              >
                <span className="text-lg" aria-hidden="true">
                  {card.emoji}
                </span>
                <div className="mt-1 truncate text-[11px] font-medium text-gray-800">
                  {card.title}
                </div>
                <p className="mt-0.5 line-clamp-2 h-8 text-[10px] leading-4 text-gray-400">
                  {card.summary}
                </p>
                <span className="mt-1.5 inline-block text-[10px] font-medium text-blue-500">
                  去看看 →
                </span>
              </Link>
            ))}
          </div>
        </div>

        <Link
          to="/textbooks"
          className="mb-4 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-lime-50 px-3.5 py-3 ring-1 ring-emerald-100 transition hover:shadow-md"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm">
            <BookOpen size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-semibold text-gray-800">教材助手</span>
            <span className="mt-0.5 block truncate text-[10px] text-gray-500">
              选专业 + 学期，按课程匹配 ISBN、常见价与校内转让
            </span>
          </span>
          <span className="shrink-0 text-[10px] font-medium text-emerald-600">去匹配 →</span>
        </Link>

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
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          service.color.startsWith('#') ? '' : service.color
                        }`}
                        style={
                          service.color.startsWith('#')
                            ? { backgroundColor: `${service.color}1A`, color: service.color }
                            : undefined
                        }
                      >
                        {typeof service.icon === 'string' ? (
                          <span className="text-xl leading-none">{service.icon}</span>
                        ) : (
                          <Icon size={20} />
                        )}
                      </span>
                      <span className="text-[11px] text-gray-600">{service.label}</span>
                      {service.desc && (
                        <span className="line-clamp-2 px-1 text-center text-[9px] leading-3 text-gray-400">
                          {service.desc}
                        </span>
                      )}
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
