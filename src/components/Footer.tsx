/** 页脚：项目说明 / 校园交易须知 / 版本信息（纯本地静态内容） */
export default function Footer() {
  return (
    <footer className="mt-8 space-y-1.5 border-t border-gray-100 pb-2 pt-4 text-[10px] leading-5 text-gray-400">
      <p className="text-[11px] font-semibold text-gray-500">CampusLink 校园闲置交换平台</p>
      <p>
        项目说明：面向校园场景的闲置交易与互助演示，全部数据保存在本机浏览器，不依赖服务器。
      </p>
      <p>校园交易须知：请选择图书馆、食堂门口、宿舍楼下等公共场所当面验货交易，谨防转账诈骗。</p>
      <p>版本信息：v1.0.0 · 离线演示版 · 本地数据不会上传</p>
    </footer>
  );
}
