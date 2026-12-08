import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import FeatureLayout from '../features/FeatureLayout';
import * as db from '../data/db';
import type { Friend, GameScore, MeritLog, User } from '../types';

type DirName = 'up' | 'down' | 'left' | 'right';
interface Point {
  x: number;
  y: number;
}

const DIRS: Record<DirName, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const DIR_LABEL: Record<DirName, string> = { up: '上', down: '下', left: '左', right: '右' };

const CELL = 15;
const COLS = 20;
const SIZE = CELL * COLS;

const genId = () => `gs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function computeSnakeHigh(userId: string): number {
  return db
    .getCollection<GameScore>('gameScores')
    .filter((item) => item.userId === userId && item.game === 'snake')
    .reduce((max, item) => Math.max(max, item.score), 0);
}

function SnakeGame() {
  const userId = db.getCurrentUserId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snakeRef = useRef<Point[]>([]);
  const foodRef = useRef<Point>({ x: 15, y: 10 });
  const dirRef = useRef<DirName>('right');
  const queueRef = useRef<DirName[]>([]);
  const scoreRef = useRef(0);
  const delayRef = useRef(150);
  const timerRef = useRef<number | null>(null);
  const aliveRef = useRef(false);

  const [session, setSession] = useState(0);
  const [status, setStatus] = useState<'idle' | 'running' | 'over'>('idle');
  const [score, setScore] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [dirLabel, setDirLabel] = useState('右');
  const [highScore, setHighScore] = useState<number>(() => computeSnakeHigh(userId));

  // 方向入队：与"最后一次已排队方向"比较，禁止 180° 反向；同一 tick 内多次改向也安全
  const pushDir = (name: DirName) => {
    const current = queueRef.current.length > 0 ? queueRef.current[queueRef.current.length - 1] : dirRef.current;
    if (name === current) return;
    if (DIRS[name].x === -DIRS[current].x && DIRS[name].y === -DIRS[current].y) return;
    if (queueRef.current.length >= 2) return;
    queueRef.current.push(name);
  };

  useEffect(() => {
    if (session === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maybeCtx = canvas.getContext('2d');
    if (!maybeCtx) return;
    const ctx: CanvasRenderingContext2D = maybeCtx;

    function draw() {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#F9FAFB';
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.strokeStyle = '#F3F4F6';
      ctx.lineWidth = 1;
      for (let i = 1; i < COLS; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * CELL, 0);
        ctx.lineTo(i * CELL, SIZE);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * CELL);
        ctx.lineTo(SIZE, i * CELL);
        ctx.stroke();
      }
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(foodRef.current.x * CELL + CELL / 2, foodRef.current.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
      snakeRef.current.forEach((segment, index) => {
        ctx.fillStyle = index === 0 ? '#059669' : '#10B981';
        ctx.fillRect(segment.x * CELL + 1, segment.y * CELL + 1, CELL - 2, CELL - 2);
      });
    }

    function randomFood(snake: Point[], first: boolean) {
      if (first) {
        // 首颗食物放在蛇头前方 2-4 格，便于快速体验；之后完全随机
        const candidates = [
          { x: 12, y: 10 },
          { x: 13, y: 10 },
          { x: 14, y: 10 },
        ].filter((point) => !snake.some((segment) => segment.x === point.x && segment.y === point.y));
        foodRef.current = candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : { x: 15, y: 10 };
        return;
      }
      let point: Point = { x: 0, y: 0 };
      let guard = 0;
      do {
        point = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * COLS) };
        guard += 1;
      } while (snake.some((segment) => segment.x === point.x && segment.y === point.y) && guard < 500);
      foodRef.current = point;
    }

    function stop() {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    function endGame() {
      if (!aliveRef.current) return;
      aliveRef.current = false;
      stop();
      const final = scoreRef.current;
      setFinalScore(final);
      setStatus('over');
      const all = db.getCollection<GameScore>('gameScores');
      const record: GameScore = { id: genId(), userId, game: 'snake', score: final, createdAt: Date.now() };
      db.saveCollection<GameScore>('gameScores', [record, ...all]);
      setHighScore(computeSnakeHigh(userId));
      draw();
    }

    function startLoop(delay: number) {
      stop();
      delayRef.current = delay;
      timerRef.current = window.setInterval(tick, delay);
    }

    function tick() {
      if (!aliveRef.current) return;
      const queue = queueRef.current;
      if (queue.length > 0) {
        const next = queue.shift() as DirName;
        const cur = dirRef.current;
        const isReverse = DIRS[next].x === -DIRS[cur].x && DIRS[next].y === -DIRS[cur].y;
        if (!isReverse) {
          dirRef.current = next;
          setDirLabel(DIR_LABEL[next]);
        }
      }
      const dir = DIRS[dirRef.current];
      const snake = snakeRef.current;
      const head = snake[0];
      const nextHead = { x: head.x + dir.x, y: head.y + dir.y };
      if (nextHead.x < 0 || nextHead.x >= COLS || nextHead.y < 0 || nextHead.y >= COLS) {
        endGame();
        return;
      }
      const willEat = nextHead.x === foodRef.current.x && nextHead.y === foodRef.current.y;
      const body = willEat ? snake : snake.slice(0, -1);
      if (body.some((segment) => segment.x === nextHead.x && segment.y === nextHead.y)) {
        endGame();
        return;
      }
      const nextSnake = [nextHead, ...snake];
      if (willEat) {
        scoreRef.current += 10;
        setScore(scoreRef.current);
        randomFood(nextSnake, false);
        const nextDelay = Math.max(80, 150 - Math.floor(scoreRef.current / 50) * 15);
        if (nextDelay !== delayRef.current) startLoop(nextDelay);
      } else {
        nextSnake.pop();
      }
      snakeRef.current = nextSnake;
      draw();
    }

    // 初始化
    snakeRef.current = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dirRef.current = 'right';
    queueRef.current = [];
    scoreRef.current = 0;
    setScore(0);
    setDirLabel('右');
    setFinalScore(0);
    setStatus('running');
    aliveRef.current = true;
    randomFood(snakeRef.current, true);
    draw();
    startLoop(150);

    const onKey = (event: KeyboardEvent) => {
      const map: Record<string, DirName> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        w: 'up',
        s: 'down',
        a: 'left',
        d: 'right',
      };
      const name = map[event.key];
      if (name) {
        event.preventDefault();
        pushDir(name);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      aliveRef.current = false;
      stop();
      window.removeEventListener('keydown', onKey);
    };
  }, [session]);

  const startGame = () => {
    setStatus('running');
    setSession((value) => value + 1);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-[11px] text-gray-500 shadow-sm ring-1 ring-gray-100">
        <span>
          本局 <b className="text-gray-800" data-score>{score}</b>
        </span>
        <span data-dir>方向 {dirLabel}</span>
        <span>
          最高分 <b className="text-emerald-600">{highScore}</b>
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        className="mx-auto block h-[300px] w-[300px] touch-none rounded-xl bg-gray-50 ring-1 ring-gray-100"
      />

      {status === 'idle' && (
        <button
          type="button"
          onClick={startGame}
          className="mx-auto block rounded-xl bg-blue-600 px-6 py-2 text-xs font-medium text-white"
        >
          开始游戏
        </button>
      )}

      {status === 'over' && (
        <div className="rounded-xl bg-rose-50 p-3 text-center ring-1 ring-rose-100">
          <p className="text-xs font-semibold text-rose-600">游戏结束</p>
          <p className="mt-1 text-[11px] text-gray-600">
            本局得分 {finalScore} · 最高分 {highScore}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="mt-2 rounded-xl bg-blue-600 px-4 py-1.5 text-[11px] font-medium text-white"
          >
            再来一局
          </button>
        </div>
      )}

      <div className="mx-auto grid w-44 grid-cols-3 gap-2">
        <span />
        <button
          type="button"
          aria-label="上"
          disabled={status !== 'running'}
          onClick={() => pushDir('up')}
          className="h-11 rounded-xl bg-white text-lg font-semibold text-gray-600 shadow-sm ring-1 ring-gray-100 active:bg-gray-50 disabled:opacity-40"
        >
          ↑
        </button>
        <span />
        <button
          type="button"
          aria-label="左"
          disabled={status !== 'running'}
          onClick={() => pushDir('left')}
          className="h-11 rounded-xl bg-white text-lg font-semibold text-gray-600 shadow-sm ring-1 ring-gray-100 active:bg-gray-50 disabled:opacity-40"
        >
          ←
        </button>
        <button
          type="button"
          aria-label="下"
          disabled={status !== 'running'}
          onClick={() => pushDir('down')}
          className="h-11 rounded-xl bg-white text-lg font-semibold text-gray-600 shadow-sm ring-1 ring-gray-100 active:bg-gray-50 disabled:opacity-40"
        >
          ↓
        </button>
        <button
          type="button"
          aria-label="右"
          disabled={status !== 'running'}
          onClick={() => pushDir('right')}
          className="h-11 rounded-xl bg-white text-lg font-semibold text-gray-600 shadow-sm ring-1 ring-gray-100 active:bg-gray-50 disabled:opacity-40"
        >
          →
        </button>
      </div>

      <p className="text-center text-[10px] text-gray-400">方向键/下方按钮控制 · 吃到红点 +10</p>
    </div>
  );
}

function isTodayTs(ts: number): boolean {
  const date = new Date(ts);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
}

function Woodfish({ onMeritChange }: { onMeritChange: () => void }) {
  const userId = db.getCurrentUserId();
  const [logs, setLogs] = useState<MeritLog[]>(() => db.getCollection<MeritLog>('meritLog'));
  const logsRef = useRef<MeritLog[]>(logs);
  const totalRef = useRef(0);
  const holdRef = useRef<number | null>(null);
  const floatIdRef = useRef(0);
  const [total, setTotal] = useState(0);
  const [todayMerit, setTodayMerit] = useState(0);
  const [floats, setFloats] = useState<{ id: number; offset: number }[]>([]);

  // 初始化：按 delta 求和聚合累计功德与今日功德
  useEffect(() => {
    const mine = logsRef.current.filter((log) => log.userId === userId);
    const sum = mine.reduce((acc, log) => acc + log.delta, 0);
    totalRef.current = sum;
    setTotal(sum);
    setTodayMerit(mine.filter((log) => isTodayTs(log.createdAt)).reduce((acc, log) => acc + log.delta, 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 卸载/切 Tab 时清理长按 interval，避免后台狂加
  useEffect(
    () => () => {
      if (holdRef.current !== null) {
        window.clearInterval(holdRef.current);
        holdRef.current = null;
      }
    },
    [],
  );

  const applyTap = () => {
    const nextTotal = totalRef.current + 1;
    totalRef.current = nextTotal;
    const log: MeritLog = {
      id: `merit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      delta: 1,
      total: nextTotal,
      createdAt: Date.now(),
    };
    const next = [log, ...logsRef.current];
    logsRef.current = next;
    db.saveCollection<MeritLog>('meritLog', next);
    setLogs(next);
    setTotal(nextTotal);
    setTodayMerit((value) => value + 1);
    floatIdRef.current += 1;
    const id = floatIdRef.current;
    setFloats((prev) => [...prev, { id, offset: Math.round((Math.random() - 0.5) * 60) }]);
    onMeritChange();
  };

  const stopHold = () => {
    if (holdRef.current !== null) {
      window.clearInterval(holdRef.current);
      holdRef.current = null;
    }
  };

  const startHold = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    applyTap();
    if (holdRef.current !== null) return;
    holdRef.current = window.setInterval(applyTap, 120);
  };

  return (
    <div className="space-y-2.5">
      <style>{`@keyframes meritFloat { 0% { opacity: 0; transform: translate(-50%, 6px) scale(0.7); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -58px) scale(1.15); } }`}</style>
      <div className="rounded-2xl bg-white px-4 py-5 text-center shadow-sm ring-1 ring-gray-100">
        <div className="relative mx-auto h-40 w-40">
          {floats.map((item) => (
            <span
              key={item.id}
              onAnimationEnd={() => setFloats((prev) => prev.filter((float) => float.id !== item.id))}
              className="pointer-events-none absolute top-6 text-sm font-bold text-amber-500"
              style={{ left: `calc(50% + ${item.offset}px)`, animation: 'meritFloat 0.8s ease-out forwards' }}
            >
              +1
            </span>
          ))}
          <button
            type="button"
            aria-label="敲木鱼"
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onContextMenu={(event) => event.preventDefault()}
            className="flex h-40 w-40 select-none touch-none items-center justify-center rounded-full bg-amber-50 text-[84px] leading-none ring-4 ring-amber-100 transition-transform duration-100 active:scale-90"
          >
            🪵
          </button>
        </div>
        <p className="mt-3 text-2xl font-bold text-amber-600" data-merit-total>
          功德：{total}
        </p>
        <div className="mt-1.5 flex justify-center gap-6 text-[11px] text-gray-500">
          <span>
            今日功德{' '}
            <b className="text-gray-700" data-merit-today>
              {todayMerit}
            </b>
          </span>
          <span>
            累计功德 <b className="text-amber-600">{total}</b>
          </span>
        </div>
        <p className="mt-2 text-[10px] text-gray-400">单击 +1，按住可连续敲</p>
      </div>
      <p className="text-center text-[10px] text-gray-400">木鱼功德纯属趣味互动，无实际意义</p>
    </div>
  );
}

type RankRow = { id: string; name: string; avatar: string; score: number; merit: number };

// 好友无数据时写入一次演示数据（按 userId 归属，保证榜单非空且可被正确聚合）
function ensureDemoRankData(userId: string) {
  const friends = db.getCollection<Friend>('friends');
  const friendIds = friends.filter((item) => item.userId === userId).map((item) => item.friendId);
  if (friendIds.length === 0) return;
  const scores = db.getCollection<GameScore>('gameScores');
  const merits = db.getCollection<MeritLog>('meritLog');
  const demoScores = [90, 70, 50, 30];
  const demoMerits = [40, 25, 12, 8];
  const now = Date.now();
  const nextScores = [...scores];
  const nextMerits = [...merits];
  friendIds.slice(0, 4).forEach((friendId, index) => {
    if (!nextScores.some((item) => item.userId === friendId)) {
      nextScores.push({
        id: `gs-demo-${friendId}`,
        userId: friendId,
        game: 'snake',
        score: demoScores[index] ?? 20,
        createdAt: now - index * 1000,
      });
    }
    if (!nextMerits.some((item) => item.userId === friendId)) {
      const total = demoMerits[index] ?? 5;
      nextMerits.push({
        id: `merit-demo-${friendId}`,
        userId: friendId,
        delta: total,
        total,
        createdAt: now - index * 1000,
      });
    }
  });
  if (nextScores.length !== scores.length) db.saveCollection<GameScore>('gameScores', nextScores);
  if (nextMerits.length !== merits.length) db.saveCollection<MeritLog>('meritLog', nextMerits);
}

function FriendRank({ version, myMerit }: { version: number; myMerit: number }) {
  const userId = db.getCurrentUserId();
  const [snapshot, setSnapshot] = useState(() => {
    ensureDemoRankData(userId);
    return {
      friends: db.getCollection<Friend>('friends'),
      users: db.getCollection<User>('users'),
      gameScores: db.getCollection<GameScore>('gameScores'),
      meritLog: db.getCollection<MeritLog>('meritLog'),
    };
  });

  useEffect(() => {
    ensureDemoRankData(userId);
    setSnapshot({
      friends: db.getCollection<Friend>('friends'),
      users: db.getCollection<User>('users'),
      gameScores: db.getCollection<GameScore>('gameScores'),
      meritLog: db.getCollection<MeritLog>('meritLog'),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const userMap = useMemo(() => new Map(snapshot.users.map((user) => [user.id, user])), [snapshot.users]);
  // 关键：取"我加的好友"，即 userId 为当前用户的记录里的 friendId（有向成对存储）
  const friendIds = useMemo(
    () => snapshot.friends.filter((item) => item.userId === userId).map((item) => item.friendId),
    [snapshot.friends, userId],
  );
  const participants = useMemo(() => Array.from(new Set([userId, ...friendIds])), [friendIds, userId]);

  const scoreOf = (id: string) =>
    snapshot.gameScores
      .filter((item) => item.userId === id && (item.game === 'snake' || item.game === 'woodfish'))
      .reduce((max, item) => Math.max(max, item.score), 0);
  const meritOf = (id: string) =>
    snapshot.meritLog.filter((item) => item.userId === id).reduce((sum, item) => sum + item.delta, 0);

  const rows: RankRow[] = participants.map((id) => {
    const user = userMap.get(id);
    return { id, name: user?.name ?? id, avatar: user?.avatar ?? '', score: scoreOf(id), merit: meritOf(id) };
  });
  const scoreRank = [...rows].sort((a, b) => b.score - a.score);
  const meritRank = [...rows].sort((a, b) => b.merit - a.merit);

  const renderBoard = (title: string, unit: string, list: RankRow[], key: 'score' | 'merit') => (
    <div data-board={title} className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
      <p className="mb-2 text-xs font-medium text-gray-700">{title}</p>
      <div className="space-y-1.5">
        {list.map((row, index) => {
          const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}`;
          const mine = row.id === userId;
          const avatarText = row.avatar && !row.avatar.startsWith('http') ? row.avatar : (row.name || '?').slice(0, 1);
          return (
            <div
              key={row.id}
              data-row-id={row.id}
              className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 ${
                mine ? 'bg-blue-50 ring-1 ring-blue-100' : 'bg-gray-50'
              }`}
            >
              <span className="w-6 text-center text-[13px]">{medal}</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-xs ring-1 ring-gray-100">
                {avatarText}
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px] text-gray-600">
                {row.name}
                {mine ? '（我）' : ''}
              </span>
              <span className="shrink-0 text-[11px] font-semibold text-gray-800">
                {row[key]}
                <span className="ml-0.5 text-[9px] font-normal text-gray-400">{unit}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-[11px] text-gray-500 shadow-sm ring-1 ring-gray-100">
        <span>我的累计功德</span>
        <b className="text-amber-600" data-my-merit>
          {myMerit}
        </b>
      </div>
      {renderBoard('分数榜', '分', scoreRank, 'score')}
      {renderBoard('功德榜', '功德', meritRank, 'merit')}
      <p className="text-center text-[10px] text-gray-400">排行榜为本地好友演示数据，非联网真实排行</p>
    </div>
  );
}

export default function Games() {
  const userId = db.getCurrentUserId();
  const [tab, setTab] = useState<'snake' | 'woodfish' | 'rank'>('snake');
  const [meritVersion, setMeritVersion] = useState(0);

  const meritTotal = useMemo(
    () =>
      db
        .getCollection<MeritLog>('meritLog')
        .filter((log) => log.userId === userId)
        .reduce((max, log) => Math.max(max, log.total), 0),
    [userId, meritVersion],
  );

  const tabs: { key: 'snake' | 'woodfish' | 'rank'; label: string }[] = [
    { key: 'snake', label: '贪吃蛇' },
    { key: 'woodfish', label: '敲木鱼' },
    { key: 'rank', label: '好友榜' },
  ];

  return (
    <FeatureLayout title="小游戏区" icon="🎮" desc="贪吃蛇/敲木鱼/功德排行榜">
      <div className="space-y-3">
        <div className="flex gap-2 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-gray-100">
          {tabs.map((item) => (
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

        {tab === 'snake' && <SnakeGame />}

        {tab === 'woodfish' && <Woodfish onMeritChange={() => setMeritVersion((value) => value + 1)} />}

        {tab === 'rank' && <FriendRank version={meritVersion} myMerit={meritTotal} />}
      </div>
    </FeatureLayout>
  );
}
