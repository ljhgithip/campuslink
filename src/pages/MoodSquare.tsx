import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { HeartHandshake, Send } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import { MOODS } from '../lib/constants';
import { CRISIS_HELP_MESSAGE, moderateText, recordViolation } from '../lib/ai';
import { analyzeMood, CRISIS_ADVICE, MOOD_COLORS } from '../lib/moodAnalyzer';
import MoodCurve from '../components/MoodCurve';
import { EmptyState, ErrorState, SkeletonList } from '../components/ListStates';
import { useListStatus } from '../hooks/useListStatus';
import { useSubmitGuard } from '../hooks/useSubmitGuard';
import type { Mood, MoodPost } from '../types';

const MOOD_EMOJI: Record<Mood, string> = {
  开心: '😊',
  emo: '😢',
  焦虑: '😰',
  迷茫: '😕',
  期待: '🤩',
  平静: '😌',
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

export default function MoodSquare() {
  const { currentUser, users, moodPosts } = useApp();
  const [filter, setFilter] = useState('全部');
  const [postMood, setPostMood] = useState<Mood>('开心');
  const [content, setContent] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [showCrisisNotice, setShowCrisisNotice] = useState(false);

  const myId = currentUser?.id ?? db.getCurrentUserId();
  const { status, retry } = useListStatus();
  const { busy, tryStart } = useSubmitGuard();

  const list = useMemo(
    () =>
      moodPosts
        .filter((post) => filter === '全部' || post.mood === filter)
        .sort((a, b) => b.createdAt - a.createdAt),
    [moodPosts, filter],
  );

  const authorName = (post: MoodPost) =>
    post.anonymous
      ? '匿名同学'
      : users.find((user) => user.id === post.authorId)?.name ?? '同学';

  const authorAvatar = (post: MoodPost) =>
    post.anonymous
      ? '🕶️'
      : users.find((user) => user.id === post.authorId)?.avatar ?? '🙂';

  const toggleExpanded = (postId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  const handlePublish = (event: FormEvent) => {
    event.preventDefault();
    if (!tryStart()) return;
    const text = content.trim();
    if (!text) {
      alert('写下点什么再发布吧');
      return;
    }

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
      alert(anonymous ? '匿名内容违规已删除' : `内容未通过审核：${moderation.reason}`);
      return;
    }

    if (moderation.level === 'warn') {
      recordViolation(myId, text, moderation);
    }

    const analysis = analyzeMood(text);

    const post: MoodPost = {
      id: genId('mp'),
      authorId: myId,
      mood: postMood,
      content: text,
      anonymous,
      createdAt: Date.now(),
      replies: [],
    };
    db.saveCollection<MoodPost>('moodPosts', [
      post,
      ...db.getCollection<MoodPost>('moodPosts'),
    ]);
    db.loadAll();
    setShowCrisisNotice(analysis.crisis);
    setContent('');
    setAnonymous(false);
    setPostMood('开心');
  };

  const handleReply = (postId: string) => {
    const text = (replyDrafts[postId] ?? '').trim();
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
    const posts = db.getCollection<MoodPost>('moodPosts');
    db.saveCollection<MoodPost>(
      'moodPosts',
      posts.map((post) =>
        post.id === postId
          ? {
              ...post,
              replies: [
                ...post.replies,
                { id: genId('mr'), authorId: myId, content: text, createdAt: now },
              ],
            }
          : post,
      ),
    );
    db.loadAll();
    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-blue-50/80 px-3 py-2.5 text-[11px] leading-5 text-blue-600 ring-1 ring-blue-100">
        这里是同学互助交流空间，非心理诊疗工具；如有心理困扰请寻求学校心理咨询中心帮助
      </div>

      {showCrisisNotice && (
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-3.5 text-[11px] leading-5 text-rose-600">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold">你愿意说出来，已经很勇敢了</p>
              <p className="mt-1">{CRISIS_ADVICE}</p>
              <p className="mt-1 text-[10px] text-rose-400">
                本地情绪识别，仅作自我记录参考，非心理诊疗工具
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCrisisNotice(false)}
              className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] text-rose-500 ring-1 ring-rose-100"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-gray-800">情感树洞</h1>
        <Link
          to="/chat/mood"
          className="flex shrink-0 items-center gap-1 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-medium text-white"
        >
          <HeartHandshake size={14} />
          进入树洞聊天室
        </Link>
      </div>

      <MoodCurve posts={moodPosts} userId={myId} />

      <div className="flex flex-wrap gap-2">
        {['全部', ...MOODS].map((mood) => (
          <button
            key={mood}
            type="button"
            onClick={() => setFilter(mood)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs transition ${
              filter === mood
                ? 'bg-blue-600 font-medium text-white'
                : 'bg-white text-gray-500 ring-1 ring-gray-200'
            }`}
          >
            {mood === '全部' ? '全部' : `${MOOD_EMOJI[mood as Mood]} ${mood}`}
          </button>
        ))}
      </div>

      <form
        onSubmit={handlePublish}
        className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100"
      >
        <h2 className="text-sm font-semibold text-gray-700">写下此刻心情</h2>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {MOODS.map((mood) => (
            <button
              key={mood}
              type="button"
              onClick={() => setPostMood(mood as Mood)}
              className={`rounded-full px-2.5 py-1 text-[11px] transition ${
                postMood === mood
                  ? 'bg-blue-50 font-medium text-blue-600 ring-1 ring-blue-200'
                  : 'bg-gray-50 text-gray-500'
              }`}
            >
              {MOOD_EMOJI[mood as Mood]} {mood}
            </button>
          ))}
        </div>

        <textarea
          value={content}
          onChange={(event) => setContent(event.target.value)}
          rows={3}
          placeholder="今天发生了什么？开心的、难过的，都可以说…"
          className="mt-2 w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
        />

        <div className="mt-2 flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-[11px] text-gray-500">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(event) => setAnonymous(event.target.checked)}
              className="accent-blue-600"
            />
            匿名发布
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-blue-600 px-4 py-1.5 text-xs font-medium text-white disabled:bg-gray-300"
          >
            {busy ? '发布中…' : '发布'}
          </button>
        </div>
      </form>

      {status === 'loading' ? (
        <SkeletonList count={3} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : list.length === 0 ? (
        <EmptyState emoji="🍃" text="这个心情标签下还没有帖子，来写下第一条吧" />
      ) : (
        <div className="space-y-3">
          {list.map((post) => {
            const visibleReplies = post.replies.filter((reply) => !reply.deleted);
            const isOpen = expanded.has(post.id);
            const analysis = analyzeMood(post.content);
            return (
              <div
                key={post.id}
                className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-lg">
                    {authorAvatar(post)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-gray-700">
                      {authorName(post)}
                    </div>
                    <div className="mt-0.5 text-[10px] text-gray-400">
                      {MOOD_EMOJI[post.mood]} {post.mood} · {formatTime(post.createdAt)}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-gray-400">
                    {visibleReplies.length} 条回复
                  </span>
                </div>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                  {post.content}
                </p>

                <div className="mt-2 flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] ${MOOD_COLORS[analysis.emotion].bg} ${MOOD_COLORS[analysis.emotion].text}`}
                  >
                    {analysis.emotion} · 强度 {analysis.strength}
                  </span>
                  <span className="text-[9px] text-gray-400">本地情绪识别</span>
                </div>

                <button
                  type="button"
                  onClick={() => toggleExpanded(post.id)}
                  className="mt-2 text-[11px] text-blue-500"
                >
                  {isOpen ? '收起回复' : '展开回复'}
                </button>

                {isOpen && (
                  <div className="mt-3 space-y-2 border-t border-gray-50 pt-3">
                    {visibleReplies.length === 0 ? (
                      <p className="text-[11px] text-gray-400">
                        还没有回复，说点温暖的话吧
                      </p>
                    ) : (
                      visibleReplies.map((reply) => (
                        <div
                          key={reply.id}
                          className="rounded-xl bg-gray-50 px-3 py-2"
                        >
                          <div className="text-[10px] text-gray-400">
                            {users.find((user) => user.id === reply.authorId)?.name ??
                              '同学'}{' '}
                            · {formatTime(reply.createdAt)}
                          </div>
                          <p className="mt-0.5 text-xs leading-5 text-gray-600">
                            {reply.content}
                          </p>
                        </div>
                      ))
                    )}

                    <div className="flex items-end gap-2">
                      <textarea
                        rows={1}
                        value={replyDrafts[post.id] ?? ''}
                        onChange={(event) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [post.id]: event.target.value,
                          }))
                        }
                        placeholder="回复一句温暖的话…"
                        className="flex-1 resize-none rounded-xl border border-gray-200 px-3 py-2 text-xs outline-none focus:border-blue-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleReply(post.id)}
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
