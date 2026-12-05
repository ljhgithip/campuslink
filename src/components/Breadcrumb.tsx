import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface Crumb {
  label: string;
  to?: string;
}

/** 轻量面包屑：最后一项不带链接，用深色文字标识当前位置 */
export default function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="面包屑" className="flex flex-wrap items-center gap-1 text-[10px] text-gray-400">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex items-center gap-1">
          {index > 0 && <ChevronRight size={10} className="text-gray-300" />}
          {item.to ? (
            <Link to={item.to} className="transition-colors hover:text-blue-500">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-gray-500">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
