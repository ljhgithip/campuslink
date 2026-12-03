import { Link, useParams } from 'react-router-dom';
import GenericList from '../components/GenericList';
import type { GenericListConfig } from '../components/GenericList';
import { buddy, errand, events, lostFound, print, qa } from '../data/configs';

const CONFIG_MAP: Record<string, GenericListConfig> = {
  lostFound,
  errand,
  events,
  print,
  buddy,
  qa,
};

export default function ServiceList() {
  const { id } = useParams<{ id: string }>();
  const config = id ? CONFIG_MAP[id] : undefined;

  if (!config) {
    return (
      <div className="py-16 text-center text-sm text-gray-400">
        <p>服务不存在</p>
        <Link to="/services" className="mt-3 inline-block text-xs text-blue-500">
          返回服务广场
        </Link>
      </div>
    );
  }

  return <GenericList {...config} />;
}
