import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/** 页面滚动超过一屏后出现的回到顶部按钮 */
export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > window.innerHeight);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      aria-label="回到顶部"
      title="回到顶部"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed bottom-20 right-4 z-40 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-gray-500 shadow-lg ring-1 ring-gray-100 backdrop-blur md:right-[calc(50%-14rem)]"
    >
      <ArrowUp size={18} />
    </button>
  );
}
