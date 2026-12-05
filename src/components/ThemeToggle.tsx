import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

const STORAGE_KEY = 'campuslink_theme';
type ThemeMode = 'system' | 'light' | 'dark';

const ORDER: ThemeMode[] = ['system', 'light', 'dark'];
const LABEL: Record<ThemeMode, string> = {
  system: '跟随系统',
  light: '浅色',
  dark: '深色',
};

const prefersDark = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

const effectiveDark = (mode: ThemeMode) =>
  mode === 'dark' || (mode === 'system' && prefersDark());

function applyTheme(mode: ThemeMode) {
  document.documentElement.classList.toggle('dark', effectiveDark(mode));
  document.documentElement.dataset.theme = mode;
}

function readMode(): ThemeMode {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark' || value === 'system') return value;
  } catch {
    // 私密模式无法读取时按系统主题
  }
  return 'system';
}

/** 深色模式切换：系统 → 浅色 → 深色 循环，localStorage 记忆 */
export default function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(readMode);

  useEffect(() => {
    applyTheme(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // 忽略存储不可用
    }

    if (mode !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => applyTheme('system');
    media.addEventListener?.('change', handleChange);
    return () => media.removeEventListener?.('change', handleChange);
  }, [mode]);

  const Icon = mode === 'dark' ? Moon : mode === 'light' ? Sun : Monitor;

  return (
    <button
      type="button"
      onClick={() => setMode(ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length])}
      title={`主题：${LABEL[mode]}（点击切换）`}
      aria-label={`切换主题，当前${LABEL[mode]}`}
      className="flex items-center gap-1 rounded-full bg-gray-50 px-2 py-1 text-[10px] text-gray-500 ring-1 ring-gray-100"
    >
      <Icon size={13} />
      <span>{LABEL[mode]}</span>
    </button>
  );
}
