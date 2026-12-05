import { useMemo } from 'react';
import { analyzeMood, emotionScore, MOOD_COLORS, MOOD_DISCLAIMER } from '../lib/moodAnalyzer';
import type { MoodPost } from '../types';

const WEEK = 7 * 24 * 60 * 60 * 1000;

export default function MoodCurve({ posts, userId }: { posts: MoodPost[]; userId: string }) {
  const points = useMemo(() => {
    const start = Date.now() - WEEK;
    return posts
      .filter((post) => post.authorId === userId && post.createdAt >= start)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((post) => {
        const analysis = analyzeMood(post.content);
        return { post, analysis, score: emotionScore(analysis.emotion) };
      });
  }, [posts, userId]);

  const latest = points[points.length - 1];

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-700">本周情绪曲线</h2>
        <span className="text-[10px] text-gray-400">最近 7 天 · 我的记录</span>
      </div>

      {points.length < 2 ? (
        <p className="mt-3 text-[11px] text-gray-400">
          本周记录不足，发两条心情就能看到曲线啦
        </p>
      ) : (
        <svg viewBox="0 0 300 100" className="mt-2 w-full" role="img" aria-label="本周情绪曲线">
          <line x1="16" y1="52" x2="284" y2="52" stroke="#E5E7EB" strokeDasharray="4 4" />
          <polyline
            fill="none"
            stroke="#60A5FA"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={points
              .map((point, index) => {
                const x = 18 + (index * 264) / (points.length - 1);
                const y = 52 - point.score * 16;
                return `${x},${y}`;
              })
              .join(' ')}
          />
          {points.map((point, index) => {
            const x = 18 + (index * 264) / (points.length - 1);
            const y = 52 - point.score * 16;
            return (
              <g key={point.post.id}>
                <circle cx={x} cy={y} r="3.5" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="2" />
                <text x={x} y={y - 8} textAnchor="middle" fontSize="11">
                  {point.analysis.emotion === '开心'
                    ? '😊'
                    : point.analysis.emotion === '平静'
                      ? '😌'
                      : point.analysis.emotion === '焦虑'
                        ? '😰'
                        : point.analysis.emotion === '低落'
                          ? '😢'
                          : point.analysis.emotion === '愤怒'
                            ? '😠'
                            : '😕'}
                </text>
              </g>
            );
          })}
          <text x="18" y="96" fontSize="8" fill="#9CA3AF">
            7 天前
          </text>
          <text x="282" y="96" fontSize="8" fill="#9CA3AF" textAnchor="end">
            现在
          </text>
        </svg>
      )}

      {latest && (
        <div className="mt-2 flex items-start gap-2 rounded-xl bg-gray-50 px-3 py-2">
          <span className="mt-0.5 text-sm">💡</span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] ${MOOD_COLORS[latest.analysis.emotion].bg} ${MOOD_COLORS[latest.analysis.emotion].text}`}
              >
                {latest.analysis.emotion} · 强度 {latest.analysis.strength}
              </span>
              <span className="text-[9px] text-gray-400">最近一条</span>
            </div>
            <p className="mt-1 text-[10px] leading-4 text-gray-500">{latest.analysis.advice}</p>
          </div>
        </div>
      )}

      <p className="mt-2 text-[10px] text-gray-400">{MOOD_DISCLAIMER}</p>
    </section>
  );
}
