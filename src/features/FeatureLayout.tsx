import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export interface FeatureLayoutProps {
  title: string;
  icon: string;
  desc: string;
  color?: string;
  children: ReactNode;
}

/**
 * 新功能统一页面骨架：返回栏 + 标题/说明 + 演示提示卡 + 内容区
 *
 * 风格对齐现有页面（圆形返回按钮、emoji 软底图标、手机框 max-w-md），
 * 图标只用 emoji 字符串，零外链、不引任何外部资源。
 */
export default function FeatureLayout({
  title,
  icon,
  desc,
  color = '#6366F1',
  children,
}: FeatureLayoutProps) {
  const navigate = useNavigate();

  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      {/* ① 顶部导航：返回 + emoji 图标 + 标题 */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-100"
          aria-label="返回"
        >
          <ArrowLeft size={16} />
        </button>
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
          style={{ backgroundColor: `${color}1A`, color }}
          aria-hidden="true"
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold text-gray-800">{title}</h1>
          {/* ② 标题下方一行说明：次要颜色、小字号 */}
          <p className="mt-0.5 text-[11px] text-gray-400">{desc}</p>
        </div>
      </div>

      {/* ③ 固定浅色提示卡 */}
      <div className="rounded-2xl bg-blue-50 px-3.5 py-2.5 text-[11px] leading-5 text-blue-600 ring-1 ring-blue-100">
        演示版·数据仅存本机
      </div>

      {/* ④ 内容区 */}
      <div>{children}</div>
    </div>
  );
}
