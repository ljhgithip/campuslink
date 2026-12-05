/**
 * 「小缘」内联 SVG 形象（零外链）
 *
 * 全部为本地 data URI：橙色圆球大头 + 蓝色天线 + 青蓝渐变面罩 + 点阵眼睛，
 * 按 emotion 切换表情、手臂动作与动画，语气文案见 AGENT_TONES。
 * 不引用任何外部图片、字体或网络资源，断网也能正常播放动画。
 */
import type { AgentEmotion } from '../types';

const EYES: Record<AgentEmotion, string> = {
  // ^ ^ 弯眼：LED 点阵弧线
  idle: `
    <g filter="url(#eyeGlow)" stroke="#F2FEFF" stroke-width="4.5" fill="none"
       stroke-linecap="round" stroke-dasharray="0.1 6">
      <path d="M52 68 Q62 57 72 68" />
      <path d="M88 68 Q98 57 108 68" />
    </g>`,
  // 点阵收缩眨眼
  thinking: `
    <g class="blink" filter="url(#eyeGlow)" stroke="#F2FEFF" stroke-width="4"
       stroke-linecap="round" stroke-dasharray="3 5">
      <path d="M56 66 h18" />
      <path d="M86 66 h18" />
    </g>`,
  // 月牙弯眼
  happy: `
    <g filter="url(#eyeGlow)" stroke="#F2FEFF" stroke-width="4.5" fill="none"
       stroke-linecap="round">
      <path d="M51 70 Q62 54 73 70" />
      <path d="M87 70 Q98 54 109 70" />
    </g>
    <circle cx="46" cy="50" r="1.8" fill="#EAFDFF" opacity=".7" />
    <circle cx="115" cy="54" r="1.4" fill="#EAFDFF" opacity=".6" />`,
  // 眯眼
  caring: `
    <g filter="url(#eyeGlow)" stroke="#F2FEFF" stroke-width="4" fill="none"
       stroke-linecap="round">
      <path d="M54 67 Q63 60 72 67" />
      <path d="M88 67 Q97 60 106 67" />
    </g>`,
  // - - 柔眼
  soothing: `
    <g filter="url(#eyeGlow)" stroke="#F2FEFF" stroke-width="4.5"
       stroke-linecap="round">
      <path d="M54 65 h18" />
      <path d="M88 65 h18" />
    </g>`,
};

const ARMS: Record<AgentEmotion, string> = {
  idle: `
    <ellipse cx="40" cy="134" rx="11" ry="13" fill="url(#armG)" />
    <ellipse cx="120" cy="134" rx="11" ry="13" fill="url(#armG)" />`,
  thinking: `
    <ellipse cx="40" cy="134" rx="11" ry="13" fill="url(#armG)" />
    <g class="handThinking">
      <path d="M112 132 Q124 116 118 100" stroke="#F98A26" stroke-width="11"
            stroke-linecap="round" fill="none" />
      <circle cx="117" cy="96" r="10" fill="url(#armG)" />
    </g>`,
  happy: `
    <ellipse cx="40" cy="134" rx="11" ry="13" fill="url(#armG)" />
    <g class="wave">
      <path d="M112 130 Q128 108 132 88" stroke="#F98A26" stroke-width="11"
            stroke-linecap="round" fill="none" />
      <circle cx="133" cy="83" r="10" fill="url(#armG)" />
    </g>`,
  caring: `
    <path d="M56 128 Q58 142 68 141" stroke="#F98A26" stroke-width="10"
          stroke-linecap="round" fill="none" />
    <path d="M104 128 Q102 142 92 141" stroke="#F98A26" stroke-width="10"
          stroke-linecap="round" fill="none" />
    <circle cx="70" cy="141" r="9" fill="url(#armG)" />
    <circle cx="90" cy="141" r="9" fill="url(#armG)" />
    <g class="heart">
      <path d="M80 140 C74 134, 67 136, 67 142 C67 148, 74 152, 80 157
               C86 152, 93 148, 93 142 C93 136, 86 134, 80 140 Z"
            fill="#FF6B81" />
      <circle cx="74" cy="139" r="2" fill="#FFD3DA" opacity=".9" />
    </g>`,
  soothing: `
    <ellipse cx="40" cy="134" rx="11" ry="13" fill="url(#armG)" />
    <g class="pat">
      <path d="M112 132 Q122 142 112 150" stroke="#F98A26" stroke-width="10"
            stroke-linecap="round" fill="none" />
      <circle cx="110" cy="152" r="9" fill="url(#armG)" />
    </g>`,
};

const CSS = `
  .float { animation: float 3.6s ease-in-out infinite; transform-box: view-box; }
  .sway { animation: sway 4s ease-in-out infinite; transform-origin: 80px 26px; transform-box: view-box; }
  .blink { animation: blink 2.4s steps(1, end) infinite; }
  .handThinking { animation: nod 1.8s ease-in-out infinite; transform-origin: 112px 132px; transform-box: view-box; }
  .wave { animation: wave 1.2s ease-in-out infinite; transform-origin: 112px 132px; transform-box: view-box; }
  .heart { animation: heart 1.6s ease-in-out infinite; transform-origin: 80px 145px; transform-box: view-box; }
  .pat { animation: pat 1.5s ease-in-out infinite; transform-origin: 112px 132px; transform-box: view-box; }
  @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3.5px); } }
  @keyframes sway { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
  @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
  @keyframes nod { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-8deg); } }
  @keyframes wave { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-16deg); } }
  @keyframes heart { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.12); } }
  @keyframes pat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(3px); } }
`;

function buildAvatar(emotion: AgentEmotion): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="200" viewBox="0 0 160 200">
  <defs>
    <radialGradient id="headG" cx="35%" cy="28%" r="78%">
      <stop offset="0" stop-color="#FFC078" />
      <stop offset=".5" stop-color="#FF9A3D" />
      <stop offset="1" stop-color="#EE7413" />
    </radialGradient>
    <linearGradient id="bodyG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FF9A3D" />
      <stop offset="1" stop-color="#E9721A" />
    </linearGradient>
    <radialGradient id="armG" cx="35%" cy="30%" r="75%">
      <stop offset="0" stop-color="#FFB062" />
      <stop offset="1" stop-color="#EF7A1C" />
    </radialGradient>
    <linearGradient id="visorG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0A4A6B" />
      <stop offset=".55" stop-color="#0A7A92" />
      <stop offset="1" stop-color="#00C5C8" />
    </linearGradient>
    <radialGradient id="ballG" cx="35%" cy="30%" r="75%">
      <stop offset="0" stop-color="#C8F8FF" />
      <stop offset=".45" stop-color="#38C8FF" />
      <stop offset="1" stop-color="#0A6FA8" />
    </radialGradient>
    <linearGradient id="earG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFA24D" />
      <stop offset="1" stop-color="#E4711B" />
    </linearGradient>
    <radialGradient id="glowG">
      <stop offset="0" stop-color="#9DF3FF" stop-opacity=".95" />
      <stop offset="1" stop-color="#00C5C8" stop-opacity="0" />
    </radialGradient>
    <filter id="eyeGlow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="1.6" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <style>${CSS}</style>
  </defs>

  <ellipse cx="80" cy="188" rx="38" ry="6" fill="#000000" opacity=".08" />

  <g class="float">
    <!-- 蓝脚 -->
    <rect x="52" y="168" width="20" height="13" rx="6.5" fill="#1F5FBF" />
    <rect x="88" y="168" width="20" height="13" rx="6.5" fill="#1F5FBF" />

    <!-- 橙色小身 -->
    <rect x="52" y="118" width="56" height="60" rx="22" fill="url(#bodyG)" />
    <ellipse cx="68" cy="130" rx="9" ry="14" fill="#FFFFFF" opacity=".08" />

    <!-- 胸口蓝色发光圆灯 -->
    <circle cx="80" cy="146" r="11" fill="url(#glowG)" opacity=".6" />
    <circle cx="80" cy="146" r="5" fill="#9DF3FF" stroke="#0891B2" stroke-width="1.5" />

    ${ARMS[emotion]}

    <!-- 耳机模块 -->
    <rect x="18" y="56" width="15" height="32" rx="7.5" fill="url(#earG)" />
    <rect x="27" y="63" width="3.5" height="18" rx="1.75" fill="#5BE7FF" opacity=".9" />
    <rect x="127" y="56" width="15" height="32" rx="7.5" fill="url(#earG)" />
    <rect x="129.5" y="63" width="3.5" height="18" rx="1.75" fill="#5BE7FF" opacity=".9" />

    <!-- 橙色圆球大头 -->
    <circle cx="80" cy="66" r="50" fill="url(#headG)" />

    <!-- 蓝色天线 -->
    <g class="sway">
      <line x1="80" y1="27" x2="80" y2="15" stroke="#A9BECB" stroke-width="3" stroke-linecap="round" />
      <circle cx="80" cy="10" r="6.5" fill="url(#ballG)" />
      <circle cx="80" cy="10" r="12" fill="url(#glowG)" opacity=".5" />
    </g>

    <!-- 青蓝渐变面罩 -->
    <rect x="37" y="40" width="86" height="50" rx="23" fill="url(#visorG)"
          stroke="#0B3B4E" stroke-width="2.5" />
    <ellipse cx="58" cy="52" rx="19" ry="8" fill="#FFFFFF" opacity=".16"
             transform="rotate(-10 58 52)" />
    <circle cx="105" cy="47" r="4" fill="#EAFFFF" opacity=".25" />

    ${EYES[emotion]}
  </g>
</svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg.replace(/\s{2,}/g, ' ').trim())}`;
}

export const AGENT_AVATARS: Record<AgentEmotion, string> = {
  idle: buildAvatar('idle'),
  thinking: buildAvatar('thinking'),
  happy: buildAvatar('happy'),
  caring: buildAvatar('caring'),
  soothing: buildAvatar('soothing'),
};

/** 与表情配套的语气短句（本地规则，不涉及情感能力宣称） */
export const AGENT_TONES: Record<AgentEmotion, string> = {
  idle: '你好呀～',
  thinking: '让我想想…',
  happy: '太好了！',
  caring: '看你最近有点累，要不要去树洞说说？',
  soothing: '没关系，慢慢来',
};

export function getAgentAvatar(emotion?: AgentEmotion): string {
  return AGENT_AVATARS[emotion ?? 'idle'];
}

export function getAgentTone(emotion?: AgentEmotion): string {
  return AGENT_TONES[emotion ?? 'idle'];
}
