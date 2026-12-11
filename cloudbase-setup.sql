-- ============================================================
-- 樱花信树 · CloudBase PostgreSQL 模式初始化脚本
-- 执行位置：CloudBase 控制台 → 数据库 → SQL 编辑器 → 整段粘贴执行
-- 环境：sakura-letter-d1g34vc2wec811acb
-- 说明：列名含大写字母，必须保留双引号（否则 PostgreSQL 会折叠成小写，
--       前端 camelCase 字段将找不到对应列）。主键为前端生成的文本 ID，
--       不使用 serial，因此无需授予 SEQUENCE 权限。
-- ============================================================

-- 1) 信件表（字段与 js/app.js 中 letter 对象一一对应）
CREATE TABLE IF NOT EXISTS public.letters (
  id               text PRIMARY KEY,
  "createdAt"      bigint NOT NULL,
  "senderName"     text,
  "recipientName"  text,
  question         text,
  "answerHash"     text,
  content          text,
  blessing         text,
  "paperStyle"     text,
  "fontStyle"      text,
  "cardColor"      text,
  "envelopeStyle"  text,
  status           text    DEFAULT 'approved',
  "reviewNote"     text    DEFAULT '',
  notified         boolean DEFAULT false
);

-- 2) 告知请求表（字段与 js/app.js 中 notify request 对象一一对应）
CREATE TABLE IF NOT EXISTS public.notify_requests (
  id               text PRIMARY KEY,
  "createdAt"      bigint NOT NULL,
  "recipientName"  text,
  contact          text,
  need             text,
  "proofImage"     text,   -- base64 截图，体积较大，使用 text
  "proofName"      text,
  "proofLast4"     text,
  status           text    DEFAULT 'pending_payment'
);

-- 3) 启用行级安全（RLS）。启用后默认拒绝，必须继续执行下面的 GRANT 与 POLICY
ALTER TABLE public.letters         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notify_requests ENABLE ROW LEVEL SECURITY;

-- 4) 表级权限：匿名登录后的角色为 anon，必须授权给 anon
GRANT SELECT, INSERT, UPDATE, DELETE ON public.letters         TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notify_requests TO anon, authenticated;

-- 5) 行级策略：本作品为公开书信树，允许任何人读信、写信、以及后台管理操作
--    注意：这意味着拿到 envId 的人都能读写这两张表，适合演示与轻量作品；
--    若需收紧（例如禁止匿名删除），可删除对应 POLICY。
CREATE POLICY letters_select ON public.letters
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY letters_insert ON public.letters
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY letters_update ON public.letters
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY letters_delete ON public.letters
  FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY notify_select ON public.notify_requests
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY notify_insert ON public.notify_requests
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY notify_update ON public.notify_requests
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY notify_delete ON public.notify_requests
  FOR DELETE TO anon, authenticated USING (true);

-- 6) 执行后可用下面的语句验证表已建好
-- SELECT count(*) FROM public.letters;
-- SELECT count(*) FROM public.notify_requests;
