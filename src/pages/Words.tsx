import { useMemo, useState } from 'react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import { WORD_SEED } from '../data/wordSeed';
import type { WordItem, WordProgress } from '../types';

type Level = WordItem['level'];
type Status = WordProgress['status'];

const STATUS_BUTTONS: { status: Status; label: string; active: string }[] = [
  { status: 'mastered', label: '认识', active: 'bg-emerald-500 text-white' },
  { status: 'learning', label: '模糊', active: 'bg-amber-500 text-white' },
  { status: 'new', label: '不认识', active: 'bg-rose-500 text-white' },
];

const genId = () => `wp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export default function Words() {
  const userId = db.getCurrentUserId();

  const [wordBook] = useState<WordItem[]>(() => {
    const existing = db.getCollection<WordItem>('wordBook');
    if (existing.length === 0) {
      db.saveCollection<WordItem>('wordBook', WORD_SEED);
      return WORD_SEED;
    }
    return existing;
  });
  const [allProgress, setAllProgress] = useState<WordProgress[]>(() =>
    db.getCollection<WordProgress>('wordProgress'),
  );
  const [level, setLevel] = useState<Level>('CET4');
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);

  const progressMap = useMemo(() => {
    const map = new Map<string, WordProgress>();
    allProgress
      .filter((item) => item.userId === userId)
      .forEach((item) => map.set(item.wordId, item));
    return map;
  }, [allProgress, userId]);

  const levelWords = useMemo(() => wordBook.filter((word) => word.level === level), [wordBook, level]);
  const masteredCount = levelWords.filter((word) => progressMap.get(word.id)?.status === 'mastered').length;
  const percent = levelWords.length ? Math.round((masteredCount / levelWords.length) * 100) : 0;
  const visibleWords = onlyUnmastered
    ? levelWords.filter((word) => progressMap.get(word.id)?.status !== 'mastered')
    : levelWords;

  const markWord = (wordId: string, status: Status) => {
    const now = Date.now();
    const existing = allProgress.find((item) => item.userId === userId && item.wordId === wordId);
    let next: WordProgress[];
    if (existing) {
      next = allProgress.map((item) =>
        item.id === existing.id
          ? { ...item, status, reviewCount: item.reviewCount + 1, updatedAt: now }
          : item,
      );
    } else {
      next = [
        { id: genId(), userId, wordId, status, reviewCount: 1, updatedAt: now },
        ...allProgress,
      ];
    }
    db.saveCollection<WordProgress>('wordProgress', next);
    setAllProgress(next);
  };

  return (
    <FeatureLayout title="单词本" icon="🔤" desc="四六级词汇背诵与进度">
      <div className="space-y-3">
        {/* 级别切换 */}
        <div className="flex gap-2 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-gray-100">
          {(['CET4', 'CET6'] as Level[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setLevel(item)}
              className={`flex-1 rounded-xl py-1.5 text-xs font-medium transition ${
                level === item ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500'
              }`}
            >
              {item === 'CET4' ? '四级' : '六级'}
            </button>
          ))}
        </div>

        {/* 掌握进度 */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
          <div className="mb-2 flex items-center justify-between text-[11px] text-gray-500">
            <span>已掌握 {masteredCount}/{levelWords.length}</span>
            <span className="font-medium text-emerald-600">{percent}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[10px] text-gray-400">示例词库，可在 wordBook 集合扩充</span>
            <button
              type="button"
              onClick={() => setOnlyUnmastered((value) => !value)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-medium transition ${
                onlyUnmastered
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-500'
              }`}
            >
              只看未掌握
            </button>
          </div>
        </div>

        {/* 单词卡 */}
        {visibleWords.length === 0 ? (
          <p className="rounded-2xl bg-white py-10 text-center text-xs text-gray-400 ring-1 ring-gray-100">
            <span className="mb-1 block text-2xl">🎉</span>
            该级别已全部掌握
          </p>
        ) : (
          <div className="space-y-2.5">
            {visibleWords.map((word) => {
              const progress = progressMap.get(word.id);
              return (
                <div
                  key={word.id}
                  data-word={word.id}
                  className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-gray-800">{word.word}</h3>
                    <span className="text-[11px] text-gray-400">{word.phonetic}</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-600">{word.meaning}</p>
                  <p className="mt-1.5 rounded-xl bg-gray-50 px-2.5 py-1.5 text-[11px] leading-5 text-gray-500">
                    {word.example}
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {STATUS_BUTTONS.map((button) => {
                      const active = progress?.status === button.status;
                      return (
                        <button
                          key={button.status}
                          type="button"
                          onClick={() => markWord(word.id, button.status)}
                          className={`rounded-xl py-1.5 text-[11px] font-medium transition ${
                            active ? button.active : 'bg-gray-50 text-gray-500 ring-1 ring-gray-100'
                          }`}
                        >
                          {button.label}
                        </button>
                      );
                    })}
                  </div>
                  {progress && (
                    <p className="mt-1.5 text-right text-[10px] text-gray-300">
                      已复习 {progress.reviewCount} 次
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </FeatureLayout>
  );
}
