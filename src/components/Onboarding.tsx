import { useEffect, useState } from 'react';
import { AGENT_AVATARS } from '../lib/agentAvatar';

const SEEN_KEY = 'campuslink_onboarding_done';
const REPLAY_EVENT = 'campuslink:onboarding';

const STEPS = [
  {
    title: '有事找小缘',
    desc: '估价、搜货、咨询一站式搞定',
    accent: 'bg-orange-50',
  },
  {
    title: '我的绿色账户',
    desc: '每次闲置流转都在为地球减碳',
    accent: 'bg-emerald-50',
  },
  {
    title: '情感树洞',
    desc: '心里话也可以在这里安放',
    accent: 'bg-blue-50',
  },
];

function StepIcon({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-orange-50">
        <img src={AGENT_AVATARS.idle} alt="小缘" className="h-20 w-20" />
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-50">
        <svg width="52" height="52" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2 L18 11 H15 L19.5 18 H13 V22 H11 V18 H4.5 L9 11 H6 Z" fill="#10B981" />
          <rect x="11" y="18" width="2" height="4" rx="1" fill="#6EE7B7" />
        </svg>
      </div>
    );
  }
  return (
    <div className="flex h-24 w-24 items-center justify-center rounded-full bg-blue-50">
      <svg width="48" height="48" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 21s-7.5-4.7-9.3-9.2C1.4 8.1 3.6 4.5 7.2 4.5c2 0 3.2 1 4.8 2.9 1.6-1.9 2.8-2.9 4.8-2.9 3.6 0 5.8 3.6 4.5 7.3C19.5 16.3 12 21 12 21Z"
          fill="#60A5FA"
        />
      </svg>
    </div>
  );
}

export default function Onboarding() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      seen = false;
    }

    const replay = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener(REPLAY_EVENT, replay);

    // 等右下角小缘的欢迎气泡收起后再弹，避免同时抢注意力
    const timer = seen ? 0 : window.setTimeout(replay, 4600);

    return () => {
      window.removeEventListener(REPLAY_EVENT, replay);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // 存储不可用时仅本次关闭
    }
    setOpen(false);
  };

  if (!open) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-6">
      <div className="w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={close}
            className="text-[11px] text-gray-400 transition hover:text-gray-600"
          >
            跳过
          </button>
        </div>

        <div className="mt-1 flex justify-center">
          <StepIcon index={step} />
        </div>

        <h2 className="mt-4 text-base font-bold text-gray-800">{current.title}</h2>
        <p className="mt-1.5 text-xs leading-5 text-gray-500">{current.desc}</p>

        <div className="mt-4 flex justify-center gap-1.5">
          {STEPS.map((item, index) => (
            <span
              key={item.title}
              className={`h-1.5 rounded-full transition-all ${
                index === step ? 'w-4 bg-blue-600' : 'w-1.5 bg-gray-200'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isLast) close();
            else setStep((value) => value + 1);
          }}
          className="mt-5 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 active:scale-[0.99]"
        >
          {isLast ? '开始使用' : '下一步'}
        </button>
      </div>
    </div>
  );
}
