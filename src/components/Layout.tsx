import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Home, MessageCircle, Plus, Store, User } from 'lucide-react';
import { useApp } from '../store/AppContext';
import * as db from '../data/db';
import GlobalSearch from './GlobalSearch';
import BackToTop from './BackToTop';
import AgentBuddy from './AgentBuddy';
import Onboarding from './Onboarding';
import ThemeToggle from './ThemeToggle';
import Footer from './Footer';

const NAV_ITEMS = [
  { to: '/', label: '首页', icon: Home, end: true, primary: false },
  { to: '/market', label: '市场', icon: Store, end: false, primary: false },
  { to: '/publish', label: '发布', icon: Plus, end: false, primary: true },
  { to: '/chat', label: '聊天', icon: MessageCircle, end: false, primary: false },
  { to: '/profile', label: '我的', icon: User, end: false, primary: false },
];

function GlobalLoadingBar() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    let timer = 0;
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('button')) return;
      setActive(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setActive(false), 450);
    };
    document.addEventListener('click', handleClick);
    return () => {
      document.removeEventListener('click', handleClick);
      window.clearTimeout(timer);
    };
  }, []);

  if (!active) return null;

  return (
    <div className="pointer-events-none fixed left-1/2 top-0 z-[100] h-0.5 w-full max-w-md -translate-x-1/2 overflow-hidden bg-blue-100">
      <div className="h-full w-1/2 rounded-full bg-blue-600 animate-[cl-loading_0.9s_ease-in-out_infinite]" />
    </div>
  );
}

export default function Layout() {
  const { currentUser, storageIssue } = useApp();
  const location = useLocation();
  const isBanned = Boolean(
    currentUser?.bannedUntil && currentUser.bannedUntil > Date.now(),
  );

  const handleResetDemo = () => {
    if (!window.confirm('重置会清空本地演示数据并恢复种子数据，确定继续吗？')) return;
    db.resetDemo();
  };

  return (
    <div className="min-h-screen bg-slate-200/70">
      <GlobalLoadingBar />

      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col bg-gray-50 shadow-xl ring-1 ring-black/5">
        {storageIssue === 'unavailable' && (
          <div className="bg-amber-500 px-4 py-2 text-center text-[11px] leading-4 text-white">
            ⚠️ 当前浏览器模式限制本地存储，请切换普通模式
          </div>
        )}
        {storageIssue === 'quota' && (
          <div className="flex items-center justify-between gap-2 bg-amber-50 px-4 py-2 text-[11px] leading-4 text-amber-700 ring-1 ring-amber-100">
            <span>本地存储空间已满，新的修改可能无法保存</span>
            <button
              type="button"
              onClick={handleResetDemo}
              className="shrink-0 rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-medium text-white"
            >
              重置演示数据
            </button>
          </div>
        )}
        {isBanned && (
          <div className="bg-red-500 px-4 py-2 text-center text-sm font-medium text-white">
            账号禁言中
          </div>
        )}

        <header className="sticky top-0 z-30 border-b border-gray-100 bg-white/90 backdrop-blur">
          <div className="flex h-14 w-full items-center justify-between px-4">
            <span className="text-lg font-bold tracking-tight text-blue-600">CampusLink</span>
            <div className="flex items-center gap-2">
              {currentUser && (
                <span className="text-xs text-gray-400">信用 {currentUser.credit}</span>
              )}
              <ThemeToggle />
            </div>
          </div>
          <div className="px-4 pb-2.5">
            <GlobalSearch />
          </div>
        </header>

        <main className="w-full flex-1 px-4 pb-24 pt-4">
          <div key={location.pathname} className="page-enter">
            <Outlet />
            <Footer />
          </div>
        </main>

        <BackToTop />
        <AgentBuddy />
        <Onboarding />

        <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-gray-100 bg-white">
          <div className="flex w-full items-end justify-around px-2 pb-2 pt-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex flex-1 flex-col items-center gap-0.5 text-[11px] transition-colors ${
                      isActive ? 'text-blue-600' : 'text-gray-400'
                    }`
                  }
                >
                  {item.primary ? (
                    <span className="-mt-4 flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-200">
                      <Icon size={20} strokeWidth={2.5} />
                    </span>
                  ) : (
                    <Icon size={20} />
                  )}
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
