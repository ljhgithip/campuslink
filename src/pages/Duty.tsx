import { useEffect, useMemo, useState } from 'react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import { moderateText } from '../lib/ai';
import type { DutyTask } from '../types';

const DEMO_NOTE = '需保持页面打开，关闭后浏览器不保证后台提醒；本地演示，非服务器推送';
const REMIND_WINDOW = 10 * 60 * 1000;

const genId = () => `duty-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const toDateStr = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const shiftDate = (base: Date, days: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
};

const dueMs = (task: DutyTask) => new Date(`${task.date}T${task.time}:00`).getTime();

function buildSeedTasks(userId: string, today: Date): DutyTask[] {
  const now = Date.now();
  return [
    {
      id: 'duty-seed-1', userId, title: '倒垃圾', date: toDateStr(today), time: '23:58',
      place: '3 号宿舍楼下', note: '记得分类', done: false, reminded: false, createdAt: now - 3000,
    },
    {
      id: 'duty-seed-2', userId, title: '擦黑板', date: toDateStr(shiftDate(today, 1)), time: '08:00',
      place: '教三 201', note: '值日生轮流', done: false, reminded: false, createdAt: now - 2000,
    },
    {
      id: 'duty-seed-3', userId, title: '打扫实验室', date: toDateStr(shiftDate(today, -1)), time: '14:00',
      place: '实验楼 B302', note: '已完成消毒', done: true, reminded: true, createdAt: now - 1000,
    },
  ];
}

export default function Duty() {
  const userId = db.getCurrentUserId();
  const today = new Date();
  const todayStr = toDateStr(today);

  const [allTasks, setAllTasks] = useState<DutyTask[]>(() => {
    const existing = db.getCollection<DutyTask>('dutyTasks');
    if (existing.length === 0) {
      const seeded = buildSeedTasks(userId, today);
      db.saveCollection<DutyTask>('dutyTasks', seeded);
      return seeded;
    }
    return existing;
  });
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState('18:00');
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  const [banner, setBanner] = useState('');
  const [permission, setPermission] = useState<string>(
    () => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'),
  );
  const [, forceTick] = useState(0);

  const persist = (next: DutyTask[]) => {
    db.saveCollection<DutyTask>('dutyTasks', next);
    setAllTasks(next);
  };

  const myTasks = useMemo(
    () => allTasks.filter((task) => task.userId === userId),
    [allTasks, userId],
  );
  const sortByDue = (list: DutyTask[]) => [...list].sort((a, b) => dueMs(a) - dueMs(b));
  const todayGroup = sortByDue(myTasks.filter((task) => !task.done && task.date <= todayStr));
  const upcomingGroup = sortByDue(myTasks.filter((task) => !task.done && task.date > todayStr));
  const doneGroup = sortByDue(myTasks.filter((task) => task.done));

  // 每 30 秒检查临近到期任务；触发后置 reminded 防重复；卸载清理
  useEffect(() => {
    const check = () => {
      forceTick((value) => value + 1);
      const now = Date.now();
      const due = allTasks.filter((task) => {
        if (task.userId !== userId || task.done || task.reminded) return false;
        const diff = dueMs(task) - now;
        return diff <= REMIND_WINDOW && diff >= -REMIND_WINDOW;
      });
      if (due.length === 0) return;
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        due.forEach((task) => {
          try {
            new Notification('值日提醒', { body: `${task.title} · ${task.date} ${task.time} · ${task.place}` });
          } catch {
            /* 忽略通知构造异常 */
          }
        });
      } else {
        setBanner(`值日提醒：${due.map((task) => `${task.title}（${task.date} ${task.time}）`).join('、')} 即将到期`);
      }
      const ids = new Set(due.map((task) => task.id));
      persist(allTasks.map((task) => (ids.has(task.id) ? { ...task, reminded: true } : task)));
    };
    check();
    const timer = window.setInterval(check, 30000);
    return () => window.clearInterval(timer);
  }, [allTasks, userId]);

  const countdown = (task: DutyTask) => {
    if (task.done) return '已完成';
    const diff = dueMs(task) - Date.now();
    if (Number.isNaN(diff)) return '';
    if (diff <= 0) return '已过期';
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const parts: string[] = [];
    if (days > 0) parts.push(`${days} 天`);
    if (hours > 0) parts.push(`${hours} 小时`);
    if (days === 0 && minutes > 0) parts.push(`${minutes} 分钟`);
    if (parts.length === 0) parts.push('不到 1 分钟');
    return `还有 ${parts.join(' ')}`;
  };

  const enableReminder = () => {
    if (typeof Notification === 'undefined') {
      setBanner('当前浏览器不支持系统通知，将使用页面内提醒');
      return;
    }
    Notification.requestPermission().then((result) => setPermission(result));
  };

  const addTask = () => {
    if (!title.trim()) {
      alert('请填写任务标题');
      return;
    }
    const moderation = moderateText(note);
    if (moderation.level === 'ban' || moderation.level === 'delete') {
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }
    const task: DutyTask = {
      id: genId(),
      userId,
      title: title.trim(),
      date,
      time,
      place: place.trim(),
      note: note.trim(),
      done: false,
      reminded: false,
      createdAt: Date.now(),
    };
    persist([task, ...allTasks]);
    setTitle('');
    setPlace('');
    setNote('');
  };

  const toggleDone = (task: DutyTask) => {
    persist(allTasks.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)));
  };

  const removeTask = (task: DutyTask) => {
    persist(allTasks.filter((item) => item.id !== task.id));
  };

  const renderGroup = (label: string, list: DutyTask[], empty: string) => (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5">
        <h3 className="text-[11px] font-medium text-gray-500">{label}</h3>
        <span className="rounded-full bg-gray-100 px-1.5 text-[9px] text-gray-400">{list.length}</span>
      </div>
      {list.length === 0 ? (
        <p className="rounded-2xl bg-white py-4 text-center text-[11px] text-gray-400 ring-1 ring-gray-100">{empty}</p>
      ) : (
        <div className="space-y-2">
          {list.map((task) => {
            const cd = countdown(task);
            const overdue = cd === '已过期';
            return (
              <div key={task.id} data-task={task.id} className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className={`truncate text-sm font-semibold ${task.done ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                      {task.title}
                    </h4>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      {task.date} {task.time}
                      {task.place ? ` · ${task.place}` : ''}
                    </p>
                    {task.note && <p className="mt-1 text-[11px] text-gray-400">{task.note}</p>}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      task.done
                        ? 'bg-gray-100 text-gray-400'
                        : overdue
                          ? 'bg-rose-50 text-rose-500'
                          : 'bg-blue-50 text-blue-600'
                    }`}
                  >
                    {cd}
                  </span>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => toggleDone(task)}
                    className={`flex-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                      task.done ? 'bg-gray-50 text-gray-500 ring-1 ring-gray-100' : 'bg-emerald-500 text-white'
                    }`}
                  >
                    {task.done ? '取消完成' : '标记完成'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeTask(task)}
                    className="flex-1 rounded-xl bg-gray-50 py-1.5 text-[11px] font-medium text-rose-500 ring-1 ring-gray-100"
                  >
                    删除
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <FeatureLayout title="值日提醒" icon="📢" desc="值日排班与到期提醒">
      <div className="space-y-3">
        <p className="text-center text-[10px] text-gray-400">{DEMO_NOTE}</p>

        {/* 提醒授权 */}
        <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 shadow-sm ring-1 ring-gray-100">
          <span className="text-[11px] text-gray-500">
            {permission === 'granted'
              ? '系统通知已开启'
              : permission === 'denied'
                ? '通知被拒绝，将用页面提醒'
                : '开启后可接收到期提醒'}
          </span>
          <button
            type="button"
            onClick={enableReminder}
            className="shrink-0 rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-medium text-white"
          >
            开启提醒
          </button>
        </div>

        {banner && (
          <div className="flex items-start justify-between gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[11px] leading-5 text-amber-700 ring-1 ring-amber-100">
            <span>{banner}</span>
            <button type="button" onClick={() => setBanner('')} className="shrink-0 text-amber-500" aria-label="关闭提醒">
              ✕
            </button>
          </div>
        )}

        {/* 添加表单 */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="任务标题"
            className="w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
          />
          <div className="mt-2 flex gap-2">
            <input
              value={date}
              onChange={(event) => setDate(event.target.value)}
              type="date"
              aria-label="任务日期"
              className="min-w-0 flex-1 rounded-xl bg-gray-50 px-2.5 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none"
            />
            <input
              value={time}
              onChange={(event) => setTime(event.target.value)}
              type="time"
              aria-label="任务时间"
              className="w-28 shrink-0 rounded-xl bg-gray-50 px-2.5 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none"
            />
          </div>
          <input
            value={place}
            onChange={(event) => setPlace(event.target.value)}
            placeholder="地点"
            className="mt-2 w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
          />
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="备注（可选）"
            className="mt-2 w-full rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 ring-1 ring-gray-100 outline-none focus:ring-blue-200"
          />
          <button
            type="button"
            onClick={addTask}
            className="mt-2 w-full rounded-xl bg-blue-600 py-1.5 text-[11px] font-medium text-white"
          >
            添加任务
          </button>
        </div>

        {/* 三分组 */}
        {renderGroup('今日', todayGroup, '今天没有待办值日')}
        {renderGroup('即将到来', upcomingGroup, '暂无即将到来的任务')}
        {renderGroup('已完成', doneGroup, '还没有已完成的任务')}
      </div>
    </FeatureLayout>
  );
}
