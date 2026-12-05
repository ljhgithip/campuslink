import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Agent3D, { type Agent3DHandle } from './Agent3D';
import { AGENT_AVATARS } from '../lib/agentAvatar';
import type { AgentEmotion } from '../types';

const BUBBLES = [
  '需要估价、找闲置，点我聊聊～',
  '有闲置想处理的话，我可以帮忙定价',
  '今天也要好好生活呀',
  '有烦心事也可以跟我说说',
  '点我，我在这儿呢～',
];

const TAP_LINES = [
  ['干嘛呀～', '我在呢！', '嘻嘻，好痒～'],
  ['哎呀，害羞啦…'],
  ['别戳啦，我晕了～'],
];

const COLLAPSE_KEY = 'campuslink_agent_buddy_collapsed';

/**
 * 全局悬浮伙伴：固定在右下角，90px 的 3D 小缘。
 * 欢迎挥手 → 待机随机小动作 → 点击进入 /agent。
 */
export default function AgentBuddy() {
  const navigate = useNavigate();
  const location = useLocation();
  const timers = useRef<number[]>([]);
  const lastBubble = useRef(-1);
  const agentRef = useRef<Agent3DHandle | null>(null);
  const dancingRef = useRef(false);
  const bubbleTimer = useRef(0);
  const [collapsed, setCollapsed] = useState(false);
  const [visible, setVisible] = useState(false);
  const [emotion, setEmotion] = useState<AgentEmotion>('idle');
  const [bubble, setBubble] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dancing, setDancing] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(sessionStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {
      // sessionStorage 不可用时保持展开
    }
  }, []);

  // 欢迎序列：淡入 → 挥手 → 气泡 → 3 秒后回 idle
  useEffect(() => {
    if (collapsed) return;
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setVisible(false);
    setEmotion('idle');
    setBubble(null);

    const later = (fn: () => void, delay: number) => {
      timers.current.push(window.setTimeout(fn, delay));
    };
    later(() => setVisible(true), 260);
    later(() => {
      setEmotion('happy');
      setBubble('你好呀，我是小缘～');
    }, 900);
    later(() => setEmotion('idle'), 3900);
    later(
      () =>
        setBubble((current) => (current === '你好呀，我是小缘～' ? null : current)),
      4300,
    );

    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
  }, [collapsed]);

  // 待机互动：每 8-15 秒随机一个小动作，偶尔冒一句气泡
  useEffect(() => {
    if (collapsed) return;
    let cancelled = false;
    let timer = 0;

    const schedule = () => {
      const delay = 8000 + Math.random() * 7000;
      timer = window.setTimeout(() => {
        if (cancelled) return;
        // 跳舞期间暂停自动切换情绪，避免打断舞蹈
        if (dancingRef.current) {
          schedule();
          return;
        }
        const acts: AgentEmotion[] = ['happy', 'thinking', 'idle'];
        setEmotion(acts[Math.floor(Math.random() * acts.length)]);
        if (Math.random() < 0.5) {
          let idx = Math.floor(Math.random() * BUBBLES.length);
          if (idx === lastBubble.current) idx = (idx + 1) % BUBBLES.length;
          lastBubble.current = idx;
          setBubble(BUBBLES[idx]);
          window.setTimeout(() => {
            if (!cancelled) {
              setBubble((current) => (current === BUBBLES[idx] ? null : current));
            }
          }, 3200);
        }
        window.setTimeout(() => {
          if (!cancelled && !dancingRef.current) setEmotion('idle');
        }, 1900);
        schedule();
      }, delay);
    };

    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [collapsed]);

  const setCollapsedState = (next: boolean) => {
    setCollapsed(next);
    if (next) {
      setBubble(null);
      setMenuOpen(false);
    }
    try {
      sessionStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
    } catch {
      // 忽略存储不可用
    }
  };

  // 点击 3D 本体：气泡文案 + 打开气泡菜单（动作由 Agent3D 内部播放）
  const showBubble = (text: string, duration = 4500) => {
    window.clearTimeout(bubbleTimer.current);
    setBubble(text);
    setMenuOpen(true);
    bubbleTimer.current = window.setTimeout(() => {
      setBubble(null);
      setMenuOpen(false);
    }, duration);
  };

  const handleTap = (count: number) => {
    if (collapsed) return;
    const lines = TAP_LINES[Math.min(count, 3) - 1] ?? TAP_LINES[0];
    showBubble(lines[Math.floor(Math.random() * lines.length)]);
  };

  const handleDance = () => {
    dancingRef.current = true;
    setDancing(true);
    setMenuOpen(false);
    setBubble('好呀，看我跳个舞～♪');
    setEmotion('happy');
    agentRef.current?.dance(5000);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => {
      dancingRef.current = false;
      setDancing(false);
      setBubble(null);
      setEmotion('idle');
    }, 5200);
  };

  useEffect(
    () => () => {
      window.clearTimeout(bubbleTimer.current);
    },
    [],
  );

  const isAgentPage = location.pathname.startsWith('/agent');

  // /agent 页已有大号 3D，暂时隐藏悬浮伙伴，避免两个 WebGL 实例同时渲染
  if (isAgentPage) return null;

  return (
    <div className="fixed right-[max(12px,calc(50vw-224px))] bottom-24 z-40">
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsedState(false)}
          aria-label="展开 AI 小缘"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-lg ring-1 ring-orange-100"
        >
          <img src={AGENT_AVATARS.idle} alt="小缘" className="h-8 w-8" />
        </button>
      ) : (
        <div
          className={`relative transition-all duration-700 ${
            visible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          {bubble && (
            <div className="absolute bottom-full right-0 mb-2 w-48 rounded-2xl rounded-br-sm bg-orange-50 px-3 py-2 text-[11px] leading-5 text-orange-700 shadow-sm ring-1 ring-orange-100">
              <p>
                <span className="mr-0.5">💛</span>
                {bubble}
              </p>
              {menuOpen && (
                <div className="mt-1.5 flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleDance}
                    disabled={dancing}
                    className="rounded-full bg-orange-500 px-2.5 py-1 text-[10px] font-medium text-white disabled:bg-orange-300"
                  >
                    ♫ 跳个舞
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/agent')}
                    className="rounded-full bg-white px-2.5 py-1 text-[10px] font-medium text-orange-600 ring-1 ring-orange-200"
                  >
                    聊聊天
                  </button>
                </div>
              )}
            </div>
          )}
          <div
            className="block h-[90px] w-[90px] cursor-pointer drop-shadow-lg"
            aria-label="点击和 AI 小缘互动"
          >
            <Agent3D
              ref={agentRef}
              emotion={emotion}
              size={90}
              interactive
              onTap={handleTap}
            />
          </div>
          <button
            type="button"
            onClick={() => setCollapsedState(true)}
            aria-label="收起小缘"
            className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] leading-none text-gray-400 shadow ring-1 ring-gray-100"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
