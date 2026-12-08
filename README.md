# CampusLink

校园闲置交易与校园服务 PWA（Vite + React 18 + TypeScript + Tailwind），数据默认保存在本机 localStorage，支持断网使用。

## 如何新增一个功能（标准 4 步法）

1. **登记**：`src/features/registry.ts` 的 `FEATURE_REGISTRY` 加一行（`id / name / icon / path / category / desc / color / order`）。首页服务广场从 registry 派生（`src/pages/Home.tsx` 里的 `FEATURE_SERVICES` 追加到现有三列网格），入口自动生成。
2. **建页**：新建 `src/pages/XXX.tsx`，最外层套 `<FeatureLayout>`（在 `src/features/FeatureLayout.tsx`）。数据读写用 `getCollection` / `saveCollection`，当前用户用 `db.getCurrentUserId()`。
3. **加集合 key（三处，缺一不可）**：`src/data/db.ts` 的 ① `CollectionKey` 联合类型 ② `COLLECTION_KEYS` 数组 ③ `SEED_DATA` 默认值，三处都加。需要种子数据时，用 `if (getCollection('新key').length === 0) saveCollection('新key', 种子数组)` 初始化一次。
4. **注册路由（两处，缺一不可）**：`src/App.tsx` 的 ① `ROUTES` 字符串数组（供自检）② `<Routes>` JSX 里的 `<Route path="..." element={<XXX />} />`，两处都加且保持一致。若该路径原先指向 `ComingSoon` 占位页，换成真页面。

完成后：`npm run build` → 手机实测 → `git add` / `commit` / `push` → Cloudflare 自动部署。

## 注意事项

- `category` 只能取 `学习成长 / 生活健康 / 趣味互动`；要新增分区时，需同时改 `FeatureCategory` 类型与 `src/pages/Home.tsx` 的分区渲染。
- 图标用 emoji 字符串（现有 `icon` 渲染已兼容 `LucideIcon | string`）或内联 SVG；零外链，断网可用。
- 文字类 UGC 写入前调用 `moderateText()`（`src/lib/ai.ts`）；多用户数据一律用 `db.getCurrentUserId()` 做身份隔离。
- 好友类功能只认 `friends` 有向成对集合：`friends.filter(f => f.userId === currentUserId).map(f => f.friendId)`；不要用 `buddies`（那是"搭子组队"的存储 key）。
- PWA 缓存：`public/sw.js` 的 `CACHE_NAME` 与 `src/lib/registerSW.ts` 的 `SW_CACHE_NAME` 当前均为 `campuslink-v3`，**两处必须一致**；若改动涉及缓存策略，记得同步升级版本号（旧缓存会在 `activate` 阶段按 `campuslink-` 前缀清理）。
