import { canBroadcast } from '../data/db';

/**
 * 演示版前端自检：
 * - localStorage 配额占用估算
 * - BroadcastChannel 支持情况
 * - 路由注册 / 当前路径命中
 * - 当前页面按钮可访问名称
 * - console.error 计数
 */
export const runSelfCheck = (routes: string[]) => {
  let storageText = '不可用（隐私模式或浏览器限制）';
  let usedBytes = 0;

  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index) ?? '';
      const value = localStorage.getItem(key) ?? '';
      usedBytes += (key.length + value.length) * 2;
    }
    const quotaMb = 5;
    const percent = Math.min(
      100,
      Math.round((usedBytes / (quotaMb * 1024 * 1024)) * 100),
    );
    storageText = `可用，已用 ${(usedBytes / 1024).toFixed(1)} KB（约 ${percent}% / 估算 ${quotaMb} MB）`;
  } catch {
    storageText = '不可用（隐私模式或浏览器限制）';
  }

  const duplicates = routes.filter(
    (route, index) => routes.indexOf(route) !== index,
  );
  const current = window.location.pathname;
  const matched = routes.some((route) => {
    if (route === '/') return current === '/';
    if (route.includes(':')) {
      const prefix = route.split('/:')[0];
      return current.startsWith(prefix);
    }
    return current === route || current.startsWith(`${route}/`);
  });

  let errorCount = 0;
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errorCount += 1;
    originalError(...args);
  };

  window.setTimeout(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const withoutName = buttons.filter(
      (button) =>
        !(button.textContent ?? '').trim() &&
        !button.getAttribute('aria-label') &&
        !button.getAttribute('title'),
    ).length;

    console.log('[CampusLink 自检] localStorage 配额：', storageText);
    console.log(
      '[CampusLink 自检] BroadcastChannel：',
      canBroadcast() ? '支持多标签同步' : '不支持多标签同步',
    );
    console.log(
      `[CampusLink 自检] 路由：${routes.length} 条已注册，重复 ${duplicates.length} 条，当前路径${matched ? '命中' : '未命中'}（${current}）`,
    );
    console.log(
      `[CampusLink 自检] 按钮：当前页面 ${buttons.length} 个，缺少可访问名称 ${withoutName} 个`,
    );
    console.log(`[CampusLink 自检] console.error：${errorCount} 次`);

    console.error = originalError;
  }, 1200);
};
