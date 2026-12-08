import { useMemo, useState } from 'react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import type { DietLog, FitnessPlan, WeightLog } from '../types';

const DEMO_NOTE = '数据仅为个人记录与演示，不构成医疗或营养建议';
const MEALS: DietLog['meal'][] = ['早餐', '午餐', '晚餐', '加餐'];

const genId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const toDateStr = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const shiftDate = (base: Date, days: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
};

function buildSeedDiet(userId: string, today: string): DietLog[] {
  const now = Date.now();
  return [
    { id: 'diet-seed-1', userId, date: today, meal: '早餐', food: '燕麦牛奶 + 水煮蛋', calories: 320, createdAt: now - 3000 },
    { id: 'diet-seed-2', userId, date: today, meal: '午餐', food: '鸡胸肉沙拉', calories: 520, createdAt: now - 2000 },
    { id: 'diet-seed-3', userId, date: today, meal: '晚餐', food: '番茄鸡蛋面', calories: 480, createdAt: now - 1000 },
  ];
}

function buildSeedPlan(userId: string, today: Date): FitnessPlan {
  return {
    id: 'plan-seed-1',
    userId,
    goal: '减脂 3kg',
    targetWeight: 62,
    dailyCalorieTarget: 1800,
    startDate: shiftDate(today, -7),
    note: '每周三练，主食减半，保证睡眠。',
  };
}

function buildSeedWeights(userId: string, today: Date): WeightLog[] {
  const base = [
    { daysAgo: 5, weight: 66.2 },
    { daysAgo: 4, weight: 65.9 },
    { daysAgo: 3, weight: 65.6 },
    { daysAgo: 2, weight: 65.3 },
    { daysAgo: 1, weight: 65.0 },
  ];
  return base.map((item, index) => ({
    id: `weight-seed-${index + 1}`,
    userId,
    date: shiftDate(today, -item.daysAgo),
    weight: item.weight,
    createdAt: Date.now() - (5 - index) * 86400000,
  }));
}

interface PlanDraft {
  goal: string;
  targetWeight: string;
  dailyCalorieTarget: string;
  startDate: string;
  note: string;
}

export default function Diet() {
  const userId = db.getCurrentUserId();
  const now = new Date();
  const todayStr = toDateStr(now);

  const [allDiet, setAllDiet] = useState<DietLog[]>(() => {
    const existing = db.getCollection<DietLog>('dietLogs');
    if (existing.length === 0) {
      const seeded = buildSeedDiet(userId, todayStr);
      db.saveCollection<DietLog>('dietLogs', seeded);
      return seeded;
    }
    return existing;
  });
  const [allPlans, setAllPlans] = useState<FitnessPlan[]>(() => {
    const existing = db.getCollection<FitnessPlan>('fitnessPlans');
    if (existing.length === 0) {
      const seeded = [buildSeedPlan(userId, now)];
      db.saveCollection<FitnessPlan>('fitnessPlans', seeded);
      return seeded;
    }
    return existing;
  });
  const [allWeights, setAllWeights] = useState<WeightLog[]>(() => {
    const existing = db.getCollection<WeightLog>('weightLogs');
    if (existing.length === 0) {
      const seeded = buildSeedWeights(userId, now);
      db.saveCollection<WeightLog>('weightLogs', seeded);
      return seeded;
    }
    return existing;
  });

  const [tab, setTab] = useState<'diet' | 'plan' | 'weight'>('diet');
  const [meal, setMeal] = useState<DietLog['meal']>('午餐');
  const [food, setFood] = useState('');
  const [calories, setCalories] = useState('');

  const myPlan = useMemo(
    () => allPlans.find((plan) => plan.userId === userId),
    [allPlans, userId],
  );
  const [planDraft, setPlanDraft] = useState<PlanDraft>(() => ({
    goal: myPlan?.goal ?? '',
    targetWeight: myPlan?.targetWeight != null ? String(myPlan.targetWeight) : '',
    dailyCalorieTarget: myPlan?.dailyCalorieTarget != null ? String(myPlan.dailyCalorieTarget) : '',
    startDate: myPlan?.startDate ?? todayStr,
    note: myPlan?.note ?? '',
  }));
  const [planSaved, setPlanSaved] = useState(false);

  const [weightDate, setWeightDate] = useState(todayStr);
  const [weightValue, setWeightValue] = useState('');

  const todayLogs = useMemo(
    () => allDiet.filter((log) => log.userId === userId && log.date === todayStr),
    [allDiet, userId, todayStr],
  );
  const todayTotal = todayLogs.reduce((sum, log) => sum + log.calories, 0);
  const calorieTarget = myPlan?.dailyCalorieTarget ?? 2000;
  const percent = calorieTarget > 0 ? Math.round((todayTotal / calorieTarget) * 100) : 0;
  const over = todayTotal > calorieTarget;

  const myWeights = useMemo(
    () => allWeights.filter((log) => log.userId === userId),
    [allWeights, userId],
  );

  const addDiet = () => {
    const kcal = Number(calories);
    if (!food.trim() || !kcal || kcal <= 0) {
      alert('请填写食物名称与有效热量');
      return;
    }
    const log: DietLog = {
      id: genId('diet'),
      userId,
      date: todayStr,
      meal,
      food: food.trim(),
      calories: kcal,
      createdAt: Date.now(),
    };
    const next = [log, ...allDiet];
    db.saveCollection<DietLog>('dietLogs', next);
    setAllDiet(next);
    setFood('');
    setCalories('');
  };

  const savePlan = () => {
    const targetWeight = planDraft.targetWeight.trim() ? Number(planDraft.targetWeight) : undefined;
    const dailyCalorieTarget = planDraft.dailyCalorieTarget.trim() ? Number(planDraft.dailyCalorieTarget) : undefined;
    const plan: FitnessPlan = {
      id: myPlan?.id ?? genId('plan'),
      userId,
      goal: planDraft.goal.trim(),
      targetWeight: targetWeight && !Number.isNaN(targetWeight) ? targetWeight : undefined,
      dailyCalorieTarget: dailyCalorieTarget && !Number.isNaN(dailyCalorieTarget) ? dailyCalorieTarget : undefined,
      startDate: planDraft.startDate || todayStr,
      note: planDraft.note.trim(),
    };
    const next = myPlan ? allPlans.map((item) => (item.id === myPlan.id ? plan : item)) : [plan, ...allPlans];
    db.saveCollection<FitnessPlan>('fitnessPlans', next);
    setAllPlans(next);
    setPlanSaved(true);
    window.setTimeout(() => setPlanSaved(false), 1800);
  };

  const addWeight = () => {
    const value = Number(weightValue);
    if (!weightDate || !value || value <= 0) {
      alert('请填写日期与有效体重');
      return;
    }
    const log: WeightLog = {
      id: genId('weight'),
      userId,
      date: weightDate,
      weight: value,
      createdAt: Date.now(),
    };
    const next = [log, ...allWeights];
    db.saveCollection<WeightLog>('weightLogs', next);
    setAllWeights(next);
    setWeightValue('');
  };

  // ===== 内联 SVG 折线图 =====
  const chart = useMemo(() => {
    const sorted = [...myWeights].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const W = 320;
    const H = 168;
    const padX = 26;
    const padY = 26;
    const values = sorted.map((item) => item.weight);
    const min = values.length ? Math.min(...values) : 0;
    const max = values.length ? Math.max(...values) : 1;
    const span = max - min || 1;
    const stepX = sorted.length > 1 ? (W - padX * 2) / (sorted.length - 1) : 0;
    const points = sorted.map((item, index) => {
      const x = padX + index * stepX;
      const y = padY + (1 - (item.weight - min) / span) * (H - padY * 2);
      return { ...item, x, y };
    });
    return { W, H, points, polyline: points.map((p) => `${p.x},${p.y}`).join(' ') };
  }, [myWeights]);

  return (
    <FeatureLayout title="饮食健身" icon="🥗" desc="饮食记录与减脂计划">
      <div className="space-y-3">
        <p className="text-center text-[10px] text-gray-400">{DEMO_NOTE}</p>

        {/* Tab 切换 */}
        <div className="flex gap-2 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-gray-100">
          {([
            { key: 'diet', label: '饮食记录' },
            { key: 'plan', label: '健身计划' },
            { key: 'weight', label: '体重曲线' },
          ] as { key: 'diet' | 'plan' | 'weight'; label: string }[]).map((item) => (
            <button
              key={item.key}
              type="button"
              aria-label={`Tab ${item.label}`}
              onClick={() => setTab(item.key)}
              className={`flex-1 rounded-xl py-1.5 text-xs font-medium transition ${
                tab === item.key ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* ① 饮食记录 */}
        {tab === 'diet' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="text-gray-500">今日热量</span>
                <span className={`font-medium ${over ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {todayTotal} / {calorieTarget} kcal
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                <div
                  className={`h-full rounded-full transition-all ${over ? 'bg-rose-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, percent)}%` }}
                />
              </div>
              <p className={`mt-1 text-[10px] ${over ? 'text-rose-500' : 'text-gray-400'}`}>
                {over ? `已超出目标 ${todayTotal - calorieTarget} kcal` : `目标完成度 ${percent}%`}
              </p>
            </div>

            <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
              <div className="flex gap-2">
                <select
                  value={meal}
                  onChange={(event) => setMeal(event.target.value as DietLog['meal'])}
                  aria-label="餐次"
                  className="shrink-0 rounded-xl bg-gray-50 px-2 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none"
                >
                  {MEALS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <input
                  value={food}
                  onChange={(event) => setFood(event.target.value)}
                  placeholder="食物名称"
                  className="min-w-0 flex-1 rounded-xl bg-gray-50 px-2.5 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                />
                <input
                  value={calories}
                  onChange={(event) => setCalories(event.target.value)}
                  placeholder="热量(kcal)"
                  inputMode="numeric"
                  className="w-24 shrink-0 rounded-xl bg-gray-50 px-2.5 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                />
              </div>
              <button
                type="button"
                onClick={addDiet}
                className="mt-2 w-full rounded-xl bg-blue-600 py-1.5 text-[11px] font-medium text-white"
              >
                添加记录
              </button>
            </div>

            <div className="space-y-2.5">
              {MEALS.map((m) => {
                const items = todayLogs.filter((log) => log.meal === m);
                if (items.length === 0) return null;
                const subtotal = items.reduce((sum, log) => sum + log.calories, 0);
                return (
                  <div key={m} className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600">{m}</span>
                      <span className="text-[10px] text-gray-400">{subtotal} kcal</span>
                    </div>
                    <div className="space-y-1">
                      {items.map((log) => (
                        <div key={log.id} className="flex items-center justify-between text-[11px]">
                          <span className="truncate text-gray-600">{log.food}</span>
                          <span className="shrink-0 text-gray-400">{log.calories} kcal</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ② 健身计划 */}
        {tab === 'plan' && (
          <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
            <div className="space-y-2.5">
              <input
                value={planDraft.goal}
                onChange={(event) => setPlanDraft({ ...planDraft, goal: event.target.value })}
                placeholder="目标（如 减脂 3kg）"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <div className="flex gap-2">
                <input
                  value={planDraft.targetWeight}
                  onChange={(event) => setPlanDraft({ ...planDraft, targetWeight: event.target.value })}
                  placeholder="目标体重(kg)"
                  inputMode="decimal"
                  className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                />
                <input
                  value={planDraft.dailyCalorieTarget}
                  onChange={(event) => setPlanDraft({ ...planDraft, dailyCalorieTarget: event.target.value })}
                  placeholder="每日热量目标(kcal)"
                  inputMode="numeric"
                  className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                />
              </div>
              <input
                value={planDraft.startDate}
                onChange={(event) => setPlanDraft({ ...planDraft, startDate: event.target.value })}
                type="date"
                aria-label="开始日期"
                className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <textarea
                value={planDraft.note}
                onChange={(event) => setPlanDraft({ ...planDraft, note: event.target.value })}
                placeholder="备注（训练频率、饮食原则等）"
                rows={3}
                className="w-full resize-none rounded-xl bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
              />
              <button
                type="button"
                onClick={savePlan}
                className="w-full rounded-xl bg-blue-600 py-2 text-xs font-medium text-white"
              >
                保存计划
              </button>
              {planSaved && <p className="text-center text-[11px] text-emerald-600">计划已保存</p>}
            </div>
          </div>
        )}

        {/* ③ 体重曲线 */}
        {tab === 'weight' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
              {chart.points.length === 0 ? (
                <p className="py-8 text-center text-xs text-gray-400">还没有体重记录</p>
              ) : (
                <svg data-chart viewBox={`0 0 ${chart.W} ${chart.H}`} className="w-full">
                  <line x1={26} y1={chart.H - 26} x2={chart.W - 26} y2={chart.H - 26} stroke="#E5E7EB" strokeWidth="1" />
                  <polyline
                    points={chart.polyline}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {chart.points.map((point) => (
                    <g key={point.id}>
                      <circle cx={point.x} cy={point.y} r="3" fill="#10B981" />
                      <text x={point.x} y={point.y - 7} fontSize="8" textAnchor="middle" fill="#6B7280">
                        {point.weight}
                      </text>
                      <text x={point.x} y={chart.H - 10} fontSize="7" textAnchor="middle" fill="#9CA3AF">
                        {point.date.slice(5)}
                      </text>
                    </g>
                  ))}
                </svg>
              )}
            </div>

            <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
              <div className="flex gap-2">
                <input
                  value={weightDate}
                  onChange={(event) => setWeightDate(event.target.value)}
                  type="date"
                  aria-label="体重日期"
                  className="rounded-xl bg-gray-50 px-2 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none"
                />
                <input
                  value={weightValue}
                  onChange={(event) => setWeightValue(event.target.value)}
                  placeholder="体重(kg)"
                  inputMode="decimal"
                  className="min-w-0 flex-1 rounded-xl bg-gray-50 px-2.5 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
                />
                <button
                  type="button"
                  onClick={addWeight}
                  className="shrink-0 rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-medium text-white"
                >
                  添加体重
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              {[...myWeights]
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-[11px] shadow-sm ring-1 ring-gray-100"
                  >
                    <span className="text-gray-500">{log.date}</span>
                    <span className="font-medium text-gray-700">{log.weight} kg</span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </FeatureLayout>
  );
}
