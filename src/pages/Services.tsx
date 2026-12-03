import { Link } from 'react-router-dom';
import {
  Bike,
  CalendarDays,
  Image as ImageIcon,
  MessageCircle,
  Moon,
  PackageSearch,
  Printer,
  ShoppingBag,
  Users,
} from 'lucide-react';

const SERVICES = [
  { label: '二手市场', icon: ShoppingBag, to: '/market', color: 'bg-blue-50 text-blue-600' },
  { label: '失物招领', icon: PackageSearch, to: '/services/lostFound', color: 'bg-amber-50 text-amber-600' },
  { label: '跑腿代办', icon: Bike, to: '/services/errand', color: 'bg-emerald-50 text-emerald-600' },
  { label: '活动广场', icon: CalendarDays, to: '/services/events', color: 'bg-sky-50 text-sky-600' },
  { label: '打印复印', icon: Printer, to: '/services/print', color: 'bg-rose-50 text-rose-500' },
  { label: '搭子组队', icon: Users, to: '/services/buddy', color: 'bg-purple-50 text-purple-600' },
  { label: '求助问答', icon: MessageCircle, to: '/services/qa', color: 'bg-orange-50 text-orange-600' },
  { label: '情感树洞', icon: Moon, to: '/mood', color: 'bg-blue-50 text-blue-500' },
  { label: '风景分享', icon: ImageIcon, to: '/scenery', color: 'bg-teal-50 text-teal-600' },
];

export default function Services() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-800">服务广场</h1>
        <p className="mt-1 text-xs text-gray-400">校园互助，一站搞定。</p>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {SERVICES.map((service) => {
          const Icon = service.icon;
          return (
            <Link
              key={service.label}
              to={service.to}
              className="flex flex-col items-center gap-2 rounded-2xl bg-white py-4 shadow-sm ring-1 ring-gray-100 transition hover:shadow-md"
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${service.color}`}>
                <Icon size={20} />
              </span>
              <span className="text-[11px] text-gray-600">{service.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="rounded-2xl bg-amber-50/70 p-4 text-[11px] leading-5 text-amber-700 ring-1 ring-amber-100">
        提示：失物招领、跑腿、活动广场的数据同样保存在本机浏览器，发布前会校验账号是否被禁言。
      </div>
    </div>
  );
}
