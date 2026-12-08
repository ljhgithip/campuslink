import { useLocation } from 'react-router-dom';
import FeatureLayout from '../features/FeatureLayout';
import { FEATURE_REGISTRY } from '../features/registry';

/**
 * 通用占位页：9 个 V3 新路由先指向这里，避免 JSX 指向不存在组件导致构建失败。
 * 后续各功能步骤把对应 element 换成真实页面即可。
 */
export default function ComingSoon() {
  const { pathname } = useLocation();
  const meta = FEATURE_REGISTRY.find((item) => item.path === pathname);

  return (
    <FeatureLayout
      title={meta?.name ?? '功能开发中'}
      icon={meta?.icon ?? '🚧'}
      desc={meta?.desc ?? ''}
      color={meta?.color}
    >
      <div className="rounded-2xl bg-white py-12 text-center text-xs text-gray-400 shadow-sm ring-1 ring-gray-100">
        <span className="mb-2 block text-3xl">🚧</span>
        该功能正在建设中，将在后续版本上线
      </div>
    </FeatureLayout>
  );
}
