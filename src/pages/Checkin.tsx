import { useMemo, useState } from 'react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import { moderateText } from '../lib/ai';
import type { CheckinRecord, CheckinType } from '../types';

const genId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// 本地时区 YYYY-MM-DD（不使用 toISOString，避免时区偏移）
const toDateStr = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const shiftDate = (base: Date, days: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
};

const SEED_TYPES: CheckinType[] = [
  { id: 'ct-fitness', name: '健身', icon: '💪', color: '#F97316' },
  { id: 'ct-read', name: '阅读', icon: '📖', color: '#6366F1' },
  { id: 'ct-study', name: '学习', icon: '📚', color: '#0EA5E9' },
  { id: 'ct-early', name: '早起', icon: '🌅', color: '#F59E0B' },
  { id: 'ct-english', name: '英语', icon: '🔤', color: '#8B5CF6' },
  { id: 'ct-water', name: '喝水', icon: '💧', color: '#10B981' },
];

function buildSeedRecords(userId: string, today: Date): CheckinRecord[] {
  const seedDays: Record<string, number[]> = {
    'ct-fitness': [0, 1, 2, 6],
    'ct-read': [0, 1, 4],
    'ct-study': [0, 2, 4, 9],
    'ct-early': [1, 2, 5],
    'ct-english': [1, 3, 8],
    'ct-water': [0, 1, 2, 3, 7],
  };
  const records: CheckinRecord[] = [];
  Object.entries(seedDays).forEach(([typeId, days]) => {
    days.forEach((daysAgo) => {
      const date = shiftDate(today, -daysAgo);
      records.push({
        id: `ci-seed-${typeId}-${daysAgo}`,
        userId,
        typeId,
        date: toDateStr(date),
        note: '',
        createdAt: date.getTime(),
      });
    });
  });
  return records;
}

export default function Checkin() {
  const userId = db.getCurrentUserId();
  const today = new Date();
  const todayStr = toDateStr(today);

  const [allTypes] = useState<CheckinType[]>(() => {
    const existing = db.getCollection<CheckinType>('checkinTypes');
    if (existing.length === 0) {
      db.saveCollection<CheckinType>('checkinTypes', SEED_TYPES);
      return SEED_TYPES;
    }
    return existing;
  });
  const [allRecords, setAllRecords] = useState<CheckinRecord[]>(() => {
    const existing = db.getCollection<CheckinRecord>('checkins');
    if (existing.length === 0) {
      const seeded = buildSeedRecords(userId, today);
      db.saveCollection<CheckinRecord>('checkins', seeded);
      return seeded;
    }
    return existing;
  });
  const [note, setNote] = useState('');

  const myRecords = useMemo(
    () => allRecords.filter((record) => record.userId === userId),
    [allRecords, userId],
  );
  const hasOn = (typeId: string, date: string) =>
    myRecords.some((record) => record.typeId === typeId && record.date === date);

  const streakOf = (typeId: string) => {
    let count = 0;
    let cursor = new Date(today);
    while (hasOn(typeId, toDateStr(cursor))) {
      count += 1;
      cursor = shiftDate(cursor, -1);
    }
    return count;
  };

  const weekStart = useMemo(() => {
    const d = new Date(today);
    const offset = (d.getDay() + 6) % 7; // 周一为一周起点
    d.setDate(d.getDate() - offset);
    return toDateStr(d);
  }, [todayStr]);

  const weekCountOf = (typeId: string) =>
    myRecords.filter((record) => record.typeId === typeId && record.date >= weekStart && record.date <= todayStr).length;

  const heatDates = useMemo(
    () => Array.from({ length: 30 }, (_, index) => toDateStr(shiftDate(today, -(29 - index)))),
    [todayStr],
  );

  const persist = (next: CheckinRecord[]) => {
    db.saveCollection<CheckinRecord>('checkins', next);
    setAllRecords(next);
  };

  const toggleCheckin = (type: CheckinType) => {
    const existing = myRecords.find((record) => record.typeId === type.id && record.date === todayStr);
    if (existing) {
      persist(allRecords.filter((record) => record.id !== existing.id));
      return;
    }
    const moderation = moderateText(note);
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    const record: CheckinRecord = {
      id: genId('ci'),
      userId,
      typeId: type.id,
      date: todayStr,
      note: note.trim(),
      createdAt: Date.now(),
    };
    persist([record, ...allRecords]);
    setNote('');
  };

  return (
    <FeatureLayout title="自律打卡" icon="✅" desc="健身/阅读/学习多类型打卡">
      <div className="space-y-3">
        {/* 今日打卡 */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-gray-700">今日打卡</span>
            <span className="text-[10px] text-gray-400">{todayStr}</span>
          </div>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="备注（可选，如 跑步 5km）"
            className="mb-2.5 w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
          />
          <div className="grid grid-cols-3 gap-2">
            {allTypes.map((type) => {
              const checked = hasOn(type.id, todayStr);
              const streak = streakOf(type.id);
              return (
                <div
                  key={type.id}
                  data-type={type.id}
                  className={`rounded-xl p-2.5 text-center ring-1 transition ${
                    checked ? 'bg-emerald-50 ring-emerald-100' : 'bg-gray-50 ring-gray-100'
                  }`}
                >
                  <div className="text-xl">{type.icon}</div>
                  <p className="mt-0.5 text-[11px] font-medium text-gray-700">{type.name}</p>
                  <p className="text-[9px] text-gray-400">连续 {streak} 天</p>
                  <button
                    type="button"
                    onClick={() => toggleCheckin(type)}
                    className={`mt-1.5 w-full rounded-lg py-1 text-[10px] font-medium transition ${
                      checked ? 'bg-white text-emerald-600 ring-1 ring-emerald-200' : 'bg-blue-600 text-white'
                    }`}
                  >
                    {checked ? '取消打卡' : '打卡'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* 近 30 天热力图 */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
          <p className="mb-2 text-xs font-medium text-gray-700">近 30 天</p>
          <div className="space-y-1.5">
            {allTypes.map((type) => (
              <div key={type.id} data-heat={type.id}>
                <div className="mb-0.5 flex items-center justify-between text-[10px] text-gray-500">
                  <span>
                    {type.icon} {type.name}
                  </span>
                  <span className="text-gray-400">本周 {weekCountOf(type.id)} 次</span>
                </div>
                <div className="flex gap-[2px]">
                  {heatDates.map((date) => {
                    const on = hasOn(type.id, date);
                    return (
                      <div
                        key={date}
                        data-on={on ? '1' : '0'}
                        title={date}
                        className="h-2 flex-1 rounded-[2px]"
                        style={{ backgroundColor: on ? type.color : '#E5E7EB' }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[9px] text-gray-400">
            <span>{heatDates[0]}</span>
            <span>今天 {todayStr}</span>
          </div>
        </div>

        {/* 本周统计 */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
          <p className="mb-2 text-xs font-medium text-gray-700">本周统计</p>
          <div className="grid grid-cols-3 gap-2">
            {allTypes.map((type) => (
              <div key={type.id} data-week={type.id} className="rounded-xl bg-gray-50 px-2 py-2 text-center ring-1 ring-gray-100">
                <div className="text-lg">{type.icon}</div>
                <p className="text-[10px] text-gray-500">{type.name}</p>
                <p className="text-sm font-semibold text-gray-800">{weekCountOf(type.id)}</p>
                <p className="text-[9px] text-gray-400">次</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </FeatureLayout>
  );
}
