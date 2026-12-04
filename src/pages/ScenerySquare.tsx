import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Send } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import { BUILDINGS, SCENERY_TAGS } from '../lib/constants';
import { CRISIS_HELP_MESSAGE, moderateText, recordViolation } from '../lib/ai';
import { EmptyState, ErrorState, SkeletonList } from '../components/ListStates';
import { useListStatus } from '../hooks/useListStatus';
import { useSubmitGuard } from '../hooks/useSubmitGuard';
import type { SceneryPost } from '../types';

const LOCATIONS = Array.from(
  new Set([...BUILDINGS, '操场', '图书馆', '食堂', '校门口']),
);

const toBase64Image = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;

// 内联 SVG 简笔风景插画（无任何外部资源）
const ILLUSTRATIONS = [
  {
    key: 'library',
    label: '图书馆',
    src: toBase64Image(
      `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbeafe"/><stop offset="1" stop-color="#eff6ff"/></linearGradient></defs><rect width="480" height="360" fill="url(#sky)"/><circle cx="404" cy="66" r="28" fill="#fcd34d" opacity="0.85"/><path d="M0 318 Q140 292 300 318 T480 312 L480 360 L0 360 Z" fill="#bbf7d0"/><path d="M60 172 L240 84 L420 172 Z" fill="#94a3b8"/><rect x="86" y="172" width="308" height="126" fill="#e2e8f0"/><rect x="86" y="172" width="308" height="8" fill="#cbd5e1"/><rect x="112" y="196" width="14" height="86" fill="#f8fafc"/><rect x="156" y="196" width="14" height="86" fill="#f8fafc"/><rect x="200" y="196" width="14" height="86" fill="#f8fafc"/><rect x="266" y="196" width="14" height="86" fill="#f8fafc"/><rect x="310" y="196" width="14" height="86" fill="#f8fafc"/><rect x="354" y="196" width="14" height="86" fill="#f8fafc"/><rect x="228" y="246" width="24" height="52" fill="#64748b"/><rect x="70" y="298" width="340" height="9" fill="#cbd5e1"/><rect x="54" y="307" width="372" height="9" fill="#e2e8f0"/></svg>`,
    ),
  },
  {
    key: 'ginkgo',
    label: '银杏树',
    src: toBase64Image(
      `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fef3c7"/><stop offset="1" stop-color="#fffbeb"/></linearGradient></defs><rect width="480" height="360" fill="url(#sky)"/><circle cx="240" cy="150" r="86" fill="#fbbf24"/><circle cx="184" cy="176" r="58" fill="#fcd34d"/><circle cx="298" cy="172" r="52" fill="#f59e0b" opacity="0.9"/><rect x="228" y="214" width="24" height="104" rx="8" fill="#92400e"/><path d="M240 232 L204 206" stroke="#92400e" stroke-width="8" stroke-linecap="round"/><path d="M240 246 L280 220" stroke="#92400e" stroke-width="8" stroke-linecap="round"/><path d="M0 318 Q120 302 240 318 T480 314 L480 360 L0 360 Z" fill="#fde68a"/><ellipse cx="120" cy="286" rx="9" ry="5" fill="#f59e0b" transform="rotate(-18 120 286)"/><ellipse cx="352" cy="300" rx="9" ry="5" fill="#fbbf24" transform="rotate(14 352 300)"/><ellipse cx="300" cy="252" rx="8" ry="4" fill="#f59e0b" opacity="0.8" transform="rotate(-30 300 252)"/></svg>`,
    ),
  },
  {
    key: 'sunset',
    label: '落日',
    src: toBase64Image(
      `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fda4af"/><stop offset="1" stop-color="#fdba74"/></linearGradient></defs><rect width="480" height="360" fill="url(#sky)"/><circle cx="240" cy="238" r="78" fill="#fb923c"/><circle cx="240" cy="238" r="56" fill="#fdba74" opacity="0.55"/><path d="M0 262 L120 214 L250 268 L360 226 L480 270 L480 360 L0 360 Z" fill="#7c2d12" opacity="0.28"/><path d="M0 306 L140 268 L300 312 L480 278 L480 360 L0 360 Z" fill="#431407" opacity="0.55"/><path d="M96 92 q14 -12 28 0" stroke="#7c2d12" stroke-width="4" fill="none" opacity="0.45" stroke-linecap="round"/><path d="M150 116 q12 -10 24 0" stroke="#7c2d12" stroke-width="4" fill="none" opacity="0.35" stroke-linecap="round"/></svg>`,
    ),
  },
  {
    key: 'night',
    label: '夜空',
    src: toBase64Image(
      `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e293b"/><stop offset="1" stop-color="#0f172a"/></linearGradient></defs><rect width="480" height="360" fill="url(#sky)"/><circle cx="372" cy="84" r="60" fill="#fef3c7" opacity="0.12"/><circle cx="372" cy="84" r="40" fill="#fde68a"/><circle cx="356" cy="74" r="7" fill="#fcd34d" opacity="0.6"/><circle cx="386" cy="96" r="5" fill="#fcd34d" opacity="0.5"/><circle cx="86" cy="64" r="2.5" fill="#e2e8f0" opacity="0.85"/><circle cx="150" cy="110" r="2" fill="#e2e8f0" opacity="0.7"/><circle cx="228" cy="58" r="2" fill="#e2e8f0" opacity="0.8"/><circle cx="292" cy="132" r="1.8" fill="#e2e8f0" opacity="0.6"/><path d="M0 300 L60 300 L60 246 L96 246 L96 300 L150 300 L150 268 L190 268 L190 300 L480 300 L480 360 L0 360 Z" fill="#020617"/><rect x="70" y="262" width="8" height="8" fill="#fbbf24" opacity="0.8"/><rect x="160" y="282" width="6" height="6" fill="#fbbf24" opacity="0.7"/><rect x="330" y="316" width="6" height="6" fill="#fbbf24" opacity="0.6"/></svg>`,
    ),
  },
];

const SAMPLE_IMAGES = ILLUSTRATIONS.map((item) => item.src);

// 无图帖子按地点稳定映射到一款插画
const pickIllustration = (seed: string) => {
  let sum = 0;
  for (let index = 0; index < seed.length; index += 1) {
    sum += seed.charCodeAt(index);
  }
  return SAMPLE_IMAGES[sum % SAMPLE_IMAGES.length];
};

const genId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const formatTime = (timestamp: number) => {
  const diff = Date.now() - timestamp;
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))} 分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / (60 * 60 * 1000))} 小时前`;
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

export default function ScenerySquare() {
  const { currentUser, users, sceneryPosts } = useApp();
  const [locationFilter, setLocationFilter] = useState('全部');
  const [tagFilter, setTagFilter] = useState('全部');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [location, setLocation] = useState('图书馆');
  const [tags, setTags] = useState<string[]>([]);
  const [image, setImage] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const myId = currentUser?.id ?? db.getCurrentUserId();
  const { status, retry } = useListStatus();
  const { busy, tryStart } = useSubmitGuard();

  const list = useMemo(
    () =>
      sceneryPosts
        .filter(
          (post) =>
            (locationFilter === '全部' || post.location === locationFilter) &&
            (tagFilter === '全部' || post.tags.includes(tagFilter)),
        )
        .sort((a, b) => b.createdAt - a.createdAt),
    [sceneryPosts, locationFilter, tagFilter],
  );

  const toggleExpanded = (postId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

  const handlePublish = (event: FormEvent) => {
    event.preventDefault();
    if (!tryStart()) return;
    if (!title.trim() || !desc.trim()) {
      alert('请填写标题和描述');
      return;
    }

    try {
      db.assertNotBanned(myId);
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return;
    }

    const moderation = moderateText(`${title}\n${desc}`);
    if (moderation.needHelp) {
      alert(CRISIS_HELP_MESSAGE);
    }
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      recordViolation(myId, `${title}\n${desc}`, moderation);
      db.loadAll();
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }

    if (moderation.level === 'warn') {
      recordViolation(myId, `${title}\n${desc}`, moderation);
    }

    const post: SceneryPost = {
      id: genId('sp'),
      authorId: myId,
      title: title.trim(),
      content: desc.trim(),
      image,
      location,
      tags,
      likes: [],
      comments: [],
      createdAt: Date.now(),
    };
    db.saveCollection<SceneryPost>('sceneryPosts', [
      post,
      ...db.getCollection<SceneryPost>('sceneryPosts'),
    ]);
    db.loadAll();
    setTitle('');
    setDesc('');
    setTags([]);
    setImage('');
  };

  const handleLike = (post: SceneryPost) => {
    const posts = db.getCollection<SceneryPost>('sceneryPosts');
    db.saveCollection<SceneryPost>(
      'sceneryPosts',
      posts.map((item) => {
        if (item.id !== post.id) return item;
        const liked = item.likes.includes(myId);
        return {
          ...item,
          likes: liked
            ? item.likes.filter((userId) => userId !== myId)
            : [...item.likes, myId],
        };
      }),
    );
    db.loadAll();
  };

  const handleComment = (postId: string) => {
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;

    try {
      db.assertNotBanned(myId);
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return;
    }

    const moderation = moderateText(text);
    if (moderation.needHelp) {
      alert(CRISIS_HELP_MESSAGE);
    }
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      recordViolation(myId, text, moderation);
      db.loadAll();
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }

    if (moderation.level === 'warn') {
      recordViolation(myId, text, moderation);
    }

    const now = Date.now();
    const posts = db.getCollection<SceneryPost>('sceneryPosts');
    db.saveCollection<SceneryPost>(
      'sceneryPosts',
      posts.map((post) =>
        post.id === postId
          ? {
              ...post,
              comments: [
                ...post.comments,
                { id: genId('sc'), authorId: myId, content: text, createdAt: now },
              ],
            }
          : post,
      ),
    );
    db.loadAll();
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-gray-800">风景广场</h1>
        <Link
          to="/chat/scenery"
          className="shrink-0 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-medium text-white"
        >
          进入风景聊天室
        </Link>
      </div>

      <div>
        <div className="flex items-center gap-2">
          <select
            value={locationFilter}
            onChange={(event) => setLocationFilter(event.target.value)}
            className="w-1/2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600 outline-none focus:border-blue-400"
          >
            <option value="全部">全部地点</option>
            {LOCATIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <div className="flex flex-1 gap-1.5 overflow-x-auto">
            {['全部', ...SCENERY_TAGS].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter(tag)}
                className={`shrink-0 rounded-full px-2.5 py-1.5 text-[11px] transition ${
                  tagFilter === tag
                    ? 'bg-blue-600 font-medium text-white'
                    : 'bg-white text-gray-500 ring-1 ring-gray-200'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1.5 text-right text-[10px] text-gray-400">← 滑动查看更多 →</p>
      </div>

      <form
        onSubmit={handlePublish}
        className="space-y-2.5 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100"
      >
        <h2 className="text-sm font-semibold text-gray-700">分享风景</h2>

        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="标题，例如：图书馆的落日"
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"
        />
        <textarea
          value={desc}
          onChange={(event) => setDesc(event.target.value)}
          rows={2}
          placeholder="描述一下这一刻的风景…"
          className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400"
        />

        <div className="flex items-start gap-2">
          <select
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            className="w-1/2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600 outline-none focus:border-blue-400"
          >
            {LOCATIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <div className="flex flex-1 flex-wrap gap-1.5">
            {SCENERY_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`shrink-0 rounded-full px-2.5 py-1.5 text-[11px] transition ${
                  tags.includes(tag)
                    ? 'bg-blue-50 font-medium text-blue-600 ring-1 ring-blue-200'
                    : 'bg-gray-50 text-gray-500'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setImage('')}
            className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-lg transition ${
              image === '' ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-gray-50'
            }`}
          >
            🏞️
            <span className="mt-0.5 text-[9px] text-gray-400">默认</span>
          </button>
          {ILLUSTRATIONS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setImage(item.src)}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                image === item.src ? 'border-blue-400' : 'border-transparent'
              }`}
            >
              <img
                src={item.src}
                alt={item.label}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white disabled:bg-gray-300"
        >
          {busy ? '发布中…' : '发布'}
        </button>
      </form>

      {status === 'loading' ? (
        <SkeletonList count={4} variant="grid" />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : list.length === 0 ? (
        <EmptyState emoji="🏞️" text="这个筛选下还没有风景帖，去分享一张吧" />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {list.map((post) => {
            const visibleComments = post.comments.filter((comment) => !comment.deleted);
            const isOpen = expanded.has(post.id);
            const liked = post.likes.includes(myId);
            const fallbackImage = pickIllustration(post.location);

            return (
              <div
                key={post.id}
                onClick={() => toggleExpanded(post.id)}
                className={`cursor-pointer overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 ${
                  isOpen ? 'col-span-2' : ''
                }`}
              >
                <div className={`relative w-full bg-gray-100 ${isOpen ? 'aspect-[16/9]' : 'aspect-[4/3]'}`}>
                  {post.image ? (
                    <img
                      src={post.image}
                      alt={post.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src={fallbackImage}
                      alt={post.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleLike(post);
                    }}
                    className={`absolute right-2 top-2 flex items-center gap-1 rounded-full px-2 py-1 text-[10px] backdrop-blur ${
                      liked ? 'bg-rose-500/90 text-white' : 'bg-black/35 text-white'
                    }`}
                  >
                    <Heart size={12} fill={liked ? 'currentColor' : 'none'} />
                    {post.likes.length}
                  </button>
                </div>

                <div className="p-3">
                  <h3 className="line-clamp-1 text-sm font-medium text-gray-800">
                    {post.title}
                  </h3>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-gray-400">
                    <span className="truncate">{post.location}</span>
                    <span className="flex shrink-0 items-center gap-0.5">
                      <MessageCircle size={11} />
                      {visibleComments.length}
                    </span>
                  </div>
                  {post.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-gray-50 px-1.5 py-0.5 text-[10px] text-gray-500"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {isOpen && (
                  <div
                    onClick={(event) => event.stopPropagation()}
                    className="border-t border-gray-50 px-3 pb-3 pt-2"
                  >
                    <p className="text-[11px] leading-5 text-gray-500">{post.content}</p>
                    <div className="mt-2 text-[10px] text-gray-400">
                      {users.find((user) => user.id === post.authorId)?.name ?? '同学'} ·{' '}
                      {formatTime(post.createdAt)}
                    </div>

                    <div className="mt-2 space-y-1.5">
                      {visibleComments.length === 0 ? (
                        <p className="text-[11px] text-gray-400">还没有评论，来说两句吧</p>
                      ) : (
                        visibleComments.map((comment) => (
                          <div
                            key={comment.id}
                            className="rounded-xl bg-gray-50 px-3 py-2"
                          >
                            <div className="text-[10px] text-gray-400">
                              {users.find((user) => user.id === comment.authorId)?.name ??
                                '同学'}{' '}
                              · {formatTime(comment.createdAt)}
                            </div>
                            <p className="mt-0.5 text-xs leading-5 text-gray-600">
                              {comment.content}
                            </p>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="mt-2 flex items-end gap-2">
                      <textarea
                        rows={1}
                        value={commentDrafts[post.id] ?? ''}
                        onChange={(event) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [post.id]: event.target.value,
                          }))
                        }
                        placeholder="写一句评论…"
                        className="flex-1 resize-none rounded-xl border border-gray-200 px-3 py-2 text-xs outline-none focus:border-blue-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleComment(post.id)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white"
                      >
                        <Send size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
