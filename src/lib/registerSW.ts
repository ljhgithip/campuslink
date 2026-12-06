/**
 * Service Worker 注册与缓存预热（仅生产环境）。
 * 不请求任何第三方资源，只缓存当前页面已加载的同源 JS/CSS/静态资源。
 */
export const SW_CACHE_NAME = 'campuslink-v2';
export const SW_READY_EVENT = 'campuslink:sw-ready';

export interface SwCacheStatus {
  supported: boolean;
  ready: boolean;
  count: number;
}

export async function getSwCacheStatus(): Promise<SwCacheStatus> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { supported: false, ready: false, count: 0 };
  }
  try {
    const cache = await caches.open(SW_CACHE_NAME);
    const keys = await cache.keys();
    const paths = keys.map((request) => new URL(request.url).pathname);
    const hasShell = paths.includes('/') || paths.includes('/index.html');
    return { supported: true, ready: hasShell && keys.length >= 2, count: keys.length };
  } catch {
    return { supported: false, ready: false, count: 0 };
  }
}

function collectSameOriginUrls(): string[] {
  const urls = new Set<string>(['/', '/index.html']);

  for (const entry of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
    try {
      const url = new URL(entry.name);
      if (
        url.origin === window.location.origin &&
        (url.protocol === 'http:' || url.protocol === 'https:')
      ) {
        urls.add(`${url.pathname}${url.search}`);
      }
    } catch {
      // 忽略无法解析的资源
    }
  }

  return Array.from(urls);
}

/** 把当前页面已加载的同源资源逐个 fetch 后写入缓存 */
async function warmCache(): Promise<number> {
  const cache = await caches.open(SW_CACHE_NAME);
  let cached = 0;

  await Promise.all(
    collectSameOriginUrls().map(async (url) => {
      try {
        const response = await fetch(url, { cache: 'no-cache' });
        if (response.ok) {
          await cache.put(url, response.clone());
          cached += 1;
        }
      } catch {
        // 单个资源失败不影响其他资源
      }
    }),
  );

  return cached;
}

async function setup(): Promise<void> {
  await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  // 断网刷新时不发起预热请求，直接使用已有缓存（避免无意义的网络错误）
  if (navigator.onLine) {
    await warmCache();
  }
  window.dispatchEvent(new CustomEvent(SW_READY_EVENT));
}

/** 仅生产环境注册；失败静默处理，不影响主应用 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator) || !('caches' in window)) return;

  window.addEventListener('load', () => {
    void setup().catch(() => {
      // 注册失败时保持应用可用（离线刷新能力降级）
    });
  });
}
