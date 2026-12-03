import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Send } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import { BUILDINGS, SCENERY_TAGS } from '../lib/constants';
import { CRISIS_HELP_MESSAGE, moderateText, recordViolation } from '../lib/ai';
import type { SceneryPost } from '../types';

const LOCATIONS = Array.from(
  new Set([...BUILDINGS, '操场', '图书馆', '食堂', '校门口']),
);

const toBase64Image = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;

const sampleImage = (from: string, to: string) =>
  toBase64Image(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="480" height="360" fill="url(#g)"/><circle cx="376" cy="82" r="46" fill="#ffffff" opacity="0.35"/><path d="M0 360 L140 200 L260 360 Z" fill="#0f172a" opacity="0.12"/><path d="M180 360 L340 170 L480 360 Z" fill="#0f172a" opacity="0.16"/></svg>`,
  );

const SAMPLE_IMAGES = [
  sampleImage('#93c5fd', '#6366f1'),
  sampleImage('#fcd34d', '#f97316'),
  sampleImage('#6ee7b7', '#0d9488'),
  sampleImage('#f9a8d4', '#a855f7'),
];

const FALLBACK_GRADIENTS = [
  'from-sky-200 to-blue-300',
  'from-amber-200 to-orange-300',
  'from-emerald-200 to-teal-300',
  'from-pink-200 to-purple-300',
];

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

        <div className="flex items-center gap-2">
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
          <div className="flex flex-1 gap-1.5 overflow-x-auto">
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
          {SAMPLE_IMAGES.map((src, index) => (
            <button
              key={src}
              type="button"
              onClick={() => setImage(src)}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                image === src ? 'border-blue-400' : 'border-transparent'
              }`}
            >
              <img
                src={src}
                alt={`风景示例${index + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white"
        >
          发布
        </button>
      </form>

      {list.length === 0 ? (
        <p className="rounded-2xl bg-white py-14 text-center text-xs text-gray-400 ring-1 ring-gray-100">
          <span className="mb-1 block text-2xl">🏞️</span>
          这个筛选下还没有风景帖，去分享一张吧
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {list.map((post) => {
            const visibleComments = post.comments.filter((comment) => !comment.deleted);
            const isOpen = expanded.has(post.id);
            const liked = post.likes.includes(myId);
            const fallback =
              FALLBACK_GRADIENTS[post.location.length % FALLBACK_GRADIENTS.length];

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
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${fallback}`}
                    >
                      <span className="text-4xl">🏞️</span>
                    </div>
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
