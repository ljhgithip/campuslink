import { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, Wifi, WifiOff } from 'lucide-react';
import {
  getSwCacheStatus,
  SW_READY_EVENT,
  type SwCacheStatus,
} from '../lib/registerSW';

const OFFLINE_ITEMS = [
  '浏览 / 发布闲置',
  '私聊与好友',
  'AI 小缘（含 3D 互动）',
  '智能估价',
  '绿色账户',
  '教材助手',
  '心情体检',
];

/**
 * 离线模式演示：只用 navigator.onLine + online/offline 事件判断，
 * 不发起任何网络请求，也不上传任何数据。
 */
export default function OfflineDemo() {
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [swStatus, setSwStatus] = useState<SwCacheStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;

    const readStatus = async () => {
      const status = await getSwCacheStatus();
      if (!cancelled) setSwStatus(status);
      return status;
    };

    const poll = async () => {
      const status = await readStatus();
      if (!cancelled && !status.ready) {
        timer = window.setTimeout(poll, 1200);
      }
    };
    void poll();

    const handleReady = () => {
      void readStatus();
    };
    window.addEventListener(SW_READY_EVENT, handleReady);
    navigator.serviceWorker?.addEventListener?.('controllerchange', handleReady);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener(SW_READY_EVENT, handleReady);
      navigator.serviceWorker?.removeEventListener?.('controllerchange', handleReady);
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    // 以当前 navigator.onLine 为准
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <section
      data-sw-ready={swStatus?.ready ? '1' : '0'}
      className={`overflow-hidden rounded-2xl p-4 shadow-sm ring-1 ${
        online
          ? 'bg-gradient-to-br from-sky-600 to-blue-700 text-white ring-blue-400/30'
          : 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white ring-emerald-400/40'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/85">
            {online ? <Wifi size={15} /> : <WifiOff size={15} />}
            离线模式演示
          </div>
          {online ? (
            <p className="mt-1.5 text-sm font-bold">当前在线</p>
          ) : (
            <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-sm font-bold">
              离线模式 ✓ 全部功能正常运行
            </p>
          )}
        </div>
        <span className="shrink-0 text-2xl">{online ? '📶' : '✅'}</span>
      </div>

      <p className="mt-2 text-[11px] leading-5 text-white/85">
        {online
          ? '本作品全部功能本地运行，请关闭网络后刷新验证。'
          : '已断开网络，本页所有功能依然可用。'}
      </p>
      <p className="mt-1 text-[10px] leading-4 text-white/75">
        已加载后断网照常操作；已缓存后断网刷新也能打开。
      </p>

      <div
        className={`mt-2 flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] ${
          swStatus?.ready
            ? 'bg-emerald-400/20 text-emerald-50'
            : 'bg-white/10 text-white/80'
        }`}
      >
        {swStatus?.ready ? <CheckCircle2 size={12} /> : <Clock3 size={12} />}
        {swStatus?.ready ? '离线缓存就绪 ✓ 可断网刷新验证' : '首次加载后自动缓存'}
      </div>

      <div className="mt-3 rounded-xl bg-white/10 p-3">
        <p className="text-[10px] font-medium text-white/75">离线可用清单</p>
        <ul className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1">
          {OFFLINE_ITEMS.map((item) => (
            <li key={item} className="flex items-center gap-1 text-[10px] leading-4 text-white/90">
              <CheckCircle2 size={11} className="shrink-0 text-emerald-200" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-2.5 text-[10px] leading-4 text-white/80">
        零外链、零密钥、数据不出本机，断网依然可用。
      </p>
    </section>
  );
}
