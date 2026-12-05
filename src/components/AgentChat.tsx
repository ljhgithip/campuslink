import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, Sparkles } from 'lucide-react';
import * as db from '../data/db';
import { useApp } from '../store/AppContext';
import { respond, type AgentAction, type AgentState } from '../lib/agent';
import { AGENT_AVATARS, getAgentAvatar, getAgentTone } from '../lib/agentAvatar';
import Agent3D, { type Agent3DHandle } from './Agent3D';
import type { AgentChat as AgentChatMessage, Product } from '../types';
import type { Textbook } from '../lib/textbooks';

const QUICK_ASKS = ['帮我卖高数书', '有没有二手电动车', '我的信用分', '最近有什么政策'];
const DANCE_PATTERN = /(跳个舞|跳支舞|跳舞|来段舞|蹦一个)/;

function loadMessages(userId: string): AgentChatMessage[] {
  return db
    .getCollection<AgentChatMessage>('agentChats')
    .filter((message) => message.userId === userId)
    .sort((a, b) => a.ts - b.ts);
}

function actionText(action?: AgentAction): string | null {
  if (!action) return null;
  if (action.type === 'navigate') return `前往 ${action.label ?? '页面'} →`;
  if (action.type === 'search') return action.label ?? '去市场看看';
  if (action.type === 'pricing') {
    return action.range ? `去发布（建议 ¥${action.range[0]}-¥${action.range[1]}）` : '去发布';
  }
  return null;
}

function CareBubble({
  text,
  to,
  label,
}: {
  text: string;
  to?: string;
  label?: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <img src={AGENT_AVATARS.caring} alt="小缘" className="h-10 w-10 shrink-0" />
      <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-orange-50 px-3 py-2 text-[11px] leading-5 text-orange-700 ring-1 ring-orange-100">
        <span className="mb-0.5 block text-[10px] font-medium text-orange-500">💛 小缘关心你</span>
        {text}
        {to && (
          <Link
            to={to}
            className="mt-1.5 block w-fit rounded-full bg-orange-500 px-2.5 py-1 text-[10px] font-medium text-white"
          >
            {label ?? '去看看'}
          </Link>
        )}
      </div>
    </div>
  );
}

export default function AgentChat() {
  const { currentUser, conversations } = useApp();
  const navigate = useNavigate();
  const userId = currentUser?.id ?? db.getCurrentUserId();

  const [messages, setMessages] = useState<AgentChatMessage[]>(() => loadMessages(userId));
  const [input, setInput] = useState('');
  const [agentState, setAgentState] = useState<AgentState | undefined>(undefined);
  const [live, setLive] = useState<{
    id: string;
    action?: AgentAction;
    products?: Product[];
    textbooks?: Textbook[];
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [dealCare, setDealCare] = useState(false);
  const [idleHint, setIdleHint] = useState(false);
  const idleHinted = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const agentRef = useRef<Agent3DHandle | null>(null);
  const tapBubbleTimer = useRef(0);
  const [tapBubble, setTapBubble] = useState<string | null>(null);
  const [dancing, setDancing] = useState(false);

  // 对话中的点击只做轻量反馈，不改变当前对话情绪
  const handleTap = (count: number) => {
    const text = count >= 3 ? '别戳啦，我在听～' : count === 2 ? '嘻嘻，好痒～' : '我在呢～';
    setTapBubble(text);
    window.clearTimeout(tapBubbleTimer.current);
    tapBubbleTimer.current = window.setTimeout(() => setTapBubble(null), 1800);
  };

  const startDance = () => {
    agentRef.current?.dance(5000);
    setDancing(true);
    window.setTimeout(() => setDancing(false), 5200);
  };

  useEffect(
    () => () => {
      window.clearTimeout(tapBubbleTimer.current);
    },
    [],
  );

  // 首次使用：写入一条欢迎语（走 agentChats 集合，按 userId 隔离）
  useEffect(() => {
    const current = loadMessages(userId);
    if (current.some((message) => message.id === `welcome-${userId}`)) {
      setMessages(current);
      return;
    }
    const welcome: AgentChatMessage = {
      id: `welcome-${userId}`,
      userId,
      role: 'agent',
      text: '你好呀，我是小缘～想卖东西、找东西、聊聊天都可以找我',
      emotion: 'happy',
      care: true,
      ts: Date.now(),
    };
    db.saveCollection<AgentChatMessage>('agentChats', [
      ...db.getCollection<AgentChatMessage>('agentChats'),
      welcome,
    ]);
    setMessages(loadMessages(userId));
  }, [userId]);

  // 跨标签同步：任意集合变更后重新读取本用户的会话
  useEffect(
    () =>
      db.subscribe(() => {
        setMessages(loadMessages(userId));
      }),
    [userId],
  );

  // 成交后的主动关心：24h 内有「交易已完成」会话，每次会话只提示一次
  useEffect(() => {
    const recentDone = conversations.some(
      (conversation) =>
        conversation.lastMessage === '交易已完成' &&
        Date.now() - conversation.updatedAt < 24 * 3600 * 1000,
    );
    if (!recentDone) return;
    const key = 'campuslink_agent_deal_hint';
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      // sessionStorage 不可用时仅本次展示
    }
    setDealCare(true);
  }, [conversations]);

  // 长时间没输入：45 秒轻提示一次，不重复打扰
  useEffect(() => {
    if (idleHinted.current || input) return;
    const timer = window.setTimeout(() => {
      if (idleHinted.current) return;
      idleHinted.current = true;
      setIdleHint(true);
    }, 45000);
    return () => window.clearTimeout(timer);
  }, [input, messages.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, dealCare, idleHint]);

  const productCards = live?.products ?? [];
  const textbookCards = live?.textbooks ?? [];

  const latestAgent = [...messages].reverse().find((message) => message.role === 'agent');
  const caringNow = latestAgent?.emotion === 'caring' && !latestAgent.care;

  const send = (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || sending) return;

    setSending(true);
    const ts = Date.now();
    const userMessage: AgentChatMessage = {
      id: `ac-u-${ts}`,
      userId,
      role: 'user',
      text,
      ts,
    };
    const reply = respond(text, {
      userId,
      history: messages.map((message) => ({ role: message.role, text: message.text })),
      state: agentState,
    });
    const agentMessage: AgentChatMessage = {
      id: `ac-a-${ts + 1}`,
      userId,
      role: 'agent',
      text: reply.reply,
      thinking: reply.thinking,
      emotion: reply.emotion ?? 'idle',
      ts: ts + 1,
    };

    db.saveCollection<AgentChatMessage>('agentChats', [
      ...db.getCollection<AgentChatMessage>('agentChats'),
      userMessage,
      agentMessage,
    ]);

    setAgentState(reply.state);
    setLive({
      id: agentMessage.id,
      action: reply.action,
      products: reply.products ?? [],
      textbooks: reply.textbooks ?? [],
    });
    setMessages(loadMessages(userId));
    setInput('');
    setIdleHint(false);
    setSending(false);

    // 对话里说「跳舞」：临时播放 5 秒舞蹈，结束自动回到当前情绪
    if (DANCE_PATTERN.test(text)) {
      startDance();
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };

  const runAction = (action: AgentAction) => {
    if (action.type === 'search' && action.keyword) {
      navigate(`/market?keyword=${encodeURIComponent(action.keyword)}`);
      return;
    }
    if (action.type === 'pricing') {
      navigate('/publish');
      return;
    }
    navigate(action.to ?? '/');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          to="/chat"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-100"
          aria-label="返回消息"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="flex-1">
          <h1 className="text-base font-bold text-gray-800">AI 小缘</h1>
          <p className="text-[10px] text-gray-400">本地规则驱动 · 不联网 · 数据仅存本机</p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] text-emerald-600">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          在线
        </span>
      </div>

      {/* 形象展示区 */}
      <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-orange-50 via-amber-50 to-white px-4 py-3 ring-1 ring-orange-100">
        <div className="relative shrink-0">
          <Agent3D
            ref={agentRef}
            emotion={latestAgent?.emotion ?? 'idle'}
            size={150}
            interactive
            lightTap
            onTap={handleTap}
          />
          {tapBubble && (
            <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-2 py-0.5 text-[10px] text-orange-600 shadow-sm ring-1 ring-orange-100">
              {tapBubble}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-800">小缘</p>
          <p className="mt-0.5 text-[11px] leading-5 text-gray-500">
            会估价、找闲置、查信用，也会听你说说话。
          </p>
          <p className="mt-1 text-[10px] text-orange-500">
            {dancing ? '♪ 跳舞中，马上回来～' : '表情与动作由本地规则驱动，点我试试'}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {messages.map((message) => {
          if (message.role === 'user') {
            return (
              <div key={message.id} className="flex justify-end">
                <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-blue-600 px-3 py-2 text-[11px] leading-5 text-white">
                  {message.text}
                </div>
              </div>
            );
          }

          if (message.care) {
            return <CareBubble key={message.id} text={message.text} />;
          }

          const emotion = message.emotion ?? 'idle';
          const tone = getAgentTone(emotion);
          const isLive = live?.id === message.id;

          return (
            <div key={message.id} className="flex items-start gap-2">
              <img
                src={getAgentAvatar(emotion)}
                alt={`小缘-${emotion}`}
                className="h-11 w-11 shrink-0"
              />
              <div className="min-w-0 max-w-[80%]">
                <div className="mb-1 text-[10px] text-gray-400">
                  小缘 · {tone}
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-[11px] leading-5 text-gray-700 shadow-sm ring-1 ring-gray-100">
                  <p className="whitespace-pre-wrap break-words">{message.text}</p>

                  {message.thinking && (
                    <details className="mt-1.5 rounded-lg bg-gray-50/90 px-2.5 py-1.5 ring-1 ring-gray-100">
                      <summary className="cursor-pointer select-none text-[10px] text-gray-400">
                        思考过程
                      </summary>
                      <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[10px] leading-4 text-gray-500">
                        {message.thinking}
                      </pre>
                    </details>
                  )}

                  {isLive && live.action && (
                    <button
                      type="button"
                      onClick={() => runAction(live.action as AgentAction)}
                      className="mt-2 w-fit rounded-full bg-blue-600 px-3 py-1 text-[10px] font-medium text-white"
                    >
                      {actionText(live.action)}
                    </button>
                  )}

                  {isLive && productCards.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      <span className="text-[10px] text-gray-400">相关闲置</span>
                      {productCards.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => navigate(`/product/${product.id}`)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg bg-gray-50 px-2.5 py-1.5 text-left ring-1 ring-gray-100"
                        >
                          <span className="truncate text-[11px] text-gray-700">{product.title}</span>
                          <span className="shrink-0 text-[11px] font-medium text-orange-500">
                            ¥{product.price}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {isLive && textbookCards.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      <span className="text-[10px] text-gray-400">匹配教材 · 内置示例数据</span>
                      {textbookCards.map((book) => (
                        <Link
                          key={book.isbn}
                          to={`/textbooks?major=${encodeURIComponent(book.major)}&semester=${encodeURIComponent(book.semester)}`}
                          className="flex w-full items-center justify-between gap-2 rounded-lg bg-emerald-50/70 px-2.5 py-1.5 ring-1 ring-emerald-100"
                        >
                          <span className="truncate text-[11px] text-gray-700">{book.course}</span>
                          <span className="shrink-0 text-[10px] font-medium text-emerald-600">
                            ¥{book.commonPrice}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {caringNow && (
          <CareBubble
            text="看你最近有点累，要不要去树洞说说？"
            to="/mood"
            label="去情感树洞"
          />
        )}

        {dealCare && (
          <CareBubble
            text="交易达成啦，别忘了给对方评价哦"
            to="/profile?tab=deals"
            label="去评价"
          />
        )}

        {idleHint && (
          <div className="flex items-center gap-1.5 pl-1 text-[10px] text-gray-400">
            <Sparkles size={12} />
            我在的，慢慢想～需要的时候叫我就好
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {messages.length <= 1 && (
        <div className="flex flex-wrap gap-1.5">
          {QUICK_ASKS.map((ask) => (
            <button
              key={ask}
              type="button"
              onClick={() => send(ask)}
              className="rounded-full bg-white px-2.5 py-1 text-[10px] text-gray-500 ring-1 ring-gray-200"
            >
              {ask}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="sticky bottom-20 z-10 flex items-center gap-2 rounded-full bg-gray-50/95 py-1 backdrop-blur"
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="和小缘说点什么…"
          className="h-10 flex-1 rounded-full border border-gray-200 bg-white px-4 text-xs outline-none focus:border-orange-300"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-500 text-white disabled:bg-gray-300"
          aria-label="发送"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}
