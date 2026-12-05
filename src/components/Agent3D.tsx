import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import type { AgentEmotion } from '../types';
import { AGENT_AVATARS } from '../lib/agentAvatar';

export type AgentActionKind =
  | 'tilt'
  | 'shy'
  | 'puff'
  | 'yawn'
  | 'sleep'
  | 'dance'
  | 'spin';

export interface Agent3DHandle {
  /** 播放一次动作；durationMs 不传时使用默认时长 */
  play: (kind: AgentActionKind, durationMs?: number) => void;
  /** 跳舞（默认 5 秒，结束后自动回到当前情绪） */
  dance: (durationMs?: number) => void;
  /** 唤醒（退出睡觉） */
  wake: () => void;
}

interface Agent3DProps {
  emotion?: AgentEmotion;
  size?: number;
  className?: string;
  /** 是否开启 raycaster 点击互动 */
  interactive?: boolean;
  /** 对话中点击：只做轻量反馈，不升级为鼓腮 */
  lightTap?: boolean;
  /** 点击回调：count 为短时间内的连击次数 */
  onTap?: (count: number) => void;
}

// 每种表情的 LED 点阵参数：点数量、弧线高度、横向展开宽度
const EYE_CONFIG: Record<AgentEmotion, { count: number; curve: number; spread: number }> = {
  idle: { count: 7, curve: 0.12, spread: 0.5 },
  thinking: { count: 5, curve: 0, spread: 0.44 },
  happy: { count: 8, curve: 0.2, spread: 0.5 },
  caring: { count: 4, curve: 0.04, spread: 0.38 },
  soothing: { count: 4, curve: 0, spread: 0.38 },
};

const genTiltDirection = () => (Math.random() < 0.5 ? -1 : 1);

// WebGL 不可用时降级提示每标签页最多输出一次，避免反复刷屏
let webglWarningShown = false;
const WEBGL_WARN_KEY = 'campuslink_webgl_warned';

function warnWebglFallback() {
  if (webglWarningShown) return;
  webglWarningShown = true;
  try {
    if (sessionStorage.getItem(WEBGL_WARN_KEY)) return;
    sessionStorage.setItem(WEBGL_WARN_KEY, '1');
  } catch {
    // 私密模式下存储不可用时，仅依赖模块级标记
  }
  console.warn('[Agent3D] WebGL 不可用，已降级为静态头像');
}

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * 程序化拼装的 3D「小缘」。
 * 全部几何体与材质由代码生成：不加载模型文件、不请求贴图，断网照常渲染。
 * 动画全部由本地 requestAnimationFrame 驱动，不新增 WebGL 实例。
 */
const Agent3D = forwardRef<Agent3DHandle, Agent3DProps>(function Agent3D(
  { emotion = 'idle', size = 90, className, interactive = false, lightTap = false, onTap },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const emotionRef = useRef<AgentEmotion>(emotion);
  const applyEmotionRef = useRef<((next: AgentEmotion) => void) | null>(null);
  const apiRef = useRef<Agent3DHandle | null>(null);
  const onTapRef = useRef(onTap);
  const lightTapRef = useRef(lightTap);
  const interactiveRef = useRef(interactive);
  // WebGL 不可用时改为静态 SVG 头像，保证不拖垮整页
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    onTapRef.current = onTap;
  }, [onTap]);

  useEffect(() => {
    lightTapRef.current = lightTap;
  }, [lightTap]);

  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  useEffect(() => {
    emotionRef.current = emotion;
    applyEmotionRef.current?.(emotion);
  }, [emotion]);

  useImperativeHandle(
    ref,
    () => ({
      play: (kind, durationMs) => apiRef.current?.play(kind, durationMs),
      dance: (durationMs) => apiRef.current?.dance(durationMs),
      wake: () => apiRef.current?.wake(),
    }),
    [],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 1) 先检测 WebGL 能力；2) 再兜住 WebGLRenderer 构造异常
    if (!detectWebGL()) {
      warnWebglFallback();
      setFallback(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      if (!renderer.getContext()) {
        throw new Error('WebGL context unavailable');
      }
    } catch {
      warnWebglFallback();
      setFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'pointer';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.45, 9.2);
    camera.lookAt(0, 0.25, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 2.1));
    const keyLight = new THREE.DirectionalLight(0xfff3e2, 2.8);
    keyLight.position.set(3.5, 5, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x7fd8ff, 1.8);
    rimLight.position.set(-3, 2.5, -4);
    scene.add(rimLight);

    const orange = 0xff9a3d;

    const root = new THREE.Group();
    root.position.y = -0.15;
    scene.add(root);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: orange,
      emissive: 0xff8420,
      emissiveIntensity: 0.3,
      roughness: 0.36,
      metalness: 0.12,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: orange,
      emissive: 0xff8420,
      emissiveIntensity: 0.38,
      roughness: 0.3,
      metalness: 0.1,
    });
    const blueMat = new THREE.MeshStandardMaterial({
      color: 0x1f5fbf,
      roughness: 0.4,
      metalness: 0.2,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x9df3ff,
      emissive: 0x00c5c8,
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.3,
    });

    // 身体
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 32), bodyMat);
    body.scale.set(0.95, 1.05, 0.88);
    body.position.y = -1.05;
    root.add(body);

    // 胸口蓝色发光圆灯
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), glowMat);
    chest.position.set(0, -0.86, 0.86);
    root.add(chest);

    // 头
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.3, 48, 40), headMat);
    head.position.y = 0.78;
    root.add(head);

    // 面罩（压扁球体 + 高光）
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x0a4a6b,
      emissive: 0x0a7a92,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.55,
    });
    const visor = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 32), visorMat);
    visor.scale.set(0.92, 0.56, 0.44);
    visor.position.set(0, 0.82, 1.0);
    root.add(visor);

    const highlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0,
    });
    const highlight = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), highlightMat);
    highlight.scale.set(1, 0.42, 0.24);
    highlight.position.set(-0.28, 1.02, 1.3);
    root.add(highlight);

    // LED 点阵眼：左右分开，便于单眼眨眼
    const eyes = new THREE.Group();
    eyes.position.set(0, 0.84, 1.38);
    root.add(eyes);
    const leftEye = new THREE.Group();
    leftEye.position.x = -0.35;
    const rightEye = new THREE.Group();
    rightEye.position.x = 0.35;
    eyes.add(leftEye, rightEye);

    const dotGeo = new THREE.BoxGeometry(0.078, 0.078, 0.05);
    const dotMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    // 眼睛高光点
    const shineGeo = new THREE.SphereGeometry(0.045, 12, 10);
    const shineMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.95,
      roughness: 0.1,
    });
    const shineL = new THREE.Mesh(shineGeo, shineMat);
    shineL.position.set(-0.06, 0.11, 0.03);
    shineL.visible = false;
    const shineR = new THREE.Mesh(shineGeo, shineMat);
    shineR.position.set(0.06, 0.11, 0.03);
    shineR.visible = false;

    const rebuildEye = (group: THREE.Group, side: number, next: AgentEmotion) => {
      group.clear();
      const spec = EYE_CONFIG[next];
      for (let i = 0; i < spec.count; i += 1) {
        const ratio = spec.count === 1 ? 0.5 : i / (spec.count - 1);
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.set(
          side * 0.35 + (ratio - 0.5) * spec.spread - side * 0.35,
          Math.sin(Math.PI * ratio) * spec.curve,
          0,
        );
        group.add(dot);
      }
      group.add(side < 0 ? shineL : shineR);
    };

    // 睡觉时的「--」眼睛
    const sleepEyeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });
    const sleepEyes = new THREE.Group();
    sleepEyes.position.set(0, 0.84, 1.39);
    [-1, 1].forEach((side) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.05), sleepEyeMat);
      bar.position.x = side * 0.35;
      sleepEyes.add(bar);
    });
    sleepEyes.visible = false;
    root.add(sleepEyes);

    // 腮红
    const cheekGeo = new THREE.SphereGeometry(0.17, 20, 16);
    const cheekMat = new THREE.MeshStandardMaterial({
      color: 0xff7fa0,
      emissive: 0xff5c8a,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0,
      roughness: 0.55,
      metalness: 0,
    });
    const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
    cheekL.scale.set(1, 0.72, 0.3);
    cheekL.position.set(-0.62, 0.5, 1.04);
    const cheekR = new THREE.Mesh(cheekGeo, cheekMat);
    cheekR.scale.copy(cheekL.scale);
    cheekR.position.set(0.62, 0.5, 1.04);
    root.add(cheekL, cheekR);

    // 生气时的眉头 LED
    const browMat = new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffc400,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });
    const browGeo = new THREE.BoxGeometry(0.17, 0.036, 0.04);
    const browL = new THREE.Mesh(browGeo, browMat);
    browL.position.set(-0.4, 1.1, 1.39);
    browL.rotation.z = -0.38;
    const browR = new THREE.Mesh(browGeo, browMat);
    browR.position.set(0.4, 1.1, 1.39);
    browR.rotation.z = 0.38;
    browL.visible = false;
    browR.visible = false;
    root.add(browL, browR);

    // 天线
    const antenna = new THREE.Group();
    antenna.position.set(0, 2.0, 0);
    root.add(antenna);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.62, 12),
      new THREE.MeshStandardMaterial({ color: 0xa9becb, roughness: 0.35, metalness: 0.6 }),
    );
    rod.position.y = 0.32;
    antenna.add(rod);
    const antennaBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), glowMat);
    antennaBall.position.y = 0.68;
    antenna.add(antennaBall);

    // 耳机模块（两侧）
    const earMat = new THREE.MeshStandardMaterial({
      color: 0xee7413,
      roughness: 0.35,
      metalness: 0.25,
    });
    const ears: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 24), earMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 1.32, 0.72, 0);
      root.add(ear);
      ears.push(ear);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.1), glowMat);
      strip.position.set(side * 1.26, 0.72, 0.2);
      root.add(strip);
    });

    // 手
    const handGeo = new THREE.SphereGeometry(0.24, 24, 20);
    const handLeft = new THREE.Mesh(handGeo, bodyMat);
    handLeft.position.set(-1.05, -0.55, 0.35);
    root.add(handLeft);
    const handRight = new THREE.Mesh(handGeo, bodyMat);
    handRight.position.set(1.05, -0.55, 0.35);
    root.add(handRight);

    // 脚
    const footGeo = new THREE.SphereGeometry(0.24, 20, 16);
    [-1, 1].forEach((side) => {
      const foot = new THREE.Mesh(footGeo, blueMat);
      foot.scale.set(1, 0.55, 1.15);
      foot.position.set(side * 0.45, -2.02, 0.05);
      root.add(foot);
    });

    // 爱心（caring 时显示）
    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, 0.2);
    heartShape.bezierCurveTo(0, 0.34, -0.34, 0.34, -0.34, 0.06);
    heartShape.bezierCurveTo(-0.34, -0.16, 0, -0.3, 0, -0.4);
    heartShape.bezierCurveTo(0, -0.3, 0.34, -0.16, 0.34, 0.06);
    heartShape.bezierCurveTo(0.34, 0.34, 0, 0.34, 0, 0.2);
    const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 3,
    });
    heartGeo.center();
    const heartMat = new THREE.MeshStandardMaterial({
      color: 0xff6b81,
      emissive: 0xff3a5c,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.15,
    });
    const heart = new THREE.Mesh(heartGeo, heartMat);
    heart.position.set(0, -0.12, 1.08);
    heart.visible = false;
    root.add(heart);

    // 睡觉 Zzz：三个小 Z，向上飘
    const zzz = new THREE.Group();
    root.add(zzz);
    const zMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 3; i += 1) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x9df3ff,
        emissive: 0x38c8ff,
        emissiveIntensity: 1.1,
        transparent: true,
        opacity: 0,
        roughness: 0.3,
      });
      zMats.push(mat);
      const z = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.028), mat);
      top.position.y = 0.07;
      const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.028), mat);
      bottom.position.y = -0.07;
      const diag = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.028, 0.028), mat);
      diag.rotation.z = -0.75;
      z.add(top, bottom, diag);
      z.position.set(0.3, 2.0, 0.2);
      zzz.add(z);
    }
    zzz.visible = false;

    // 跳舞彩色音符
    const notes = new THREE.Group();
    root.add(notes);
    const noteColors = [0xff6b81, 0x5be7ff, 0xffd166, 0xb388ff];
    noteColors.forEach((color, i) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.7,
        roughness: 0.3,
      });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), mat);
      ball.scale.set(1, 0.78, 1);
      ball.position.y = -0.1;
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), mat);
      stem.position.set(0.07, 0.04, 0);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.03), mat);
      flag.position.set(0.11, 0.15, 0);
      g.add(ball, stem, flag);
      g.position.set(i % 2 === 0 ? -1 : 1, 1.9 + i * 0.12, 0.3);
      notes.add(g);
    });
    notes.visible = false;

    rebuildEye(leftEye, -1, emotionRef.current);
    rebuildEye(rightEye, 1, emotionRef.current);
    const applyEmotion = (next: AgentEmotion) => {
      rebuildEye(leftEye, -1, next);
      rebuildEye(rightEye, 1, next);
      heart.visible = next === 'caring';
    };
    applyEmotionRef.current = applyEmotion;
    applyEmotion(emotionRef.current);

    // ===== 动画状态 =====
    type ActionState = { kind: AgentActionKind; start: number; duration: number; dir: number };
    let action: ActionState | null = null;
    let sleeping = false;
    let lastInteraction = 0;
    let yawned = false;
    let tapCount = 0;
    let lastTapAt = -10;
    let blink: { start: number; duration: number; side: 'both' | 'left' | 'right' } | null = null;
    let nextBlinkAt = 1.4 + Math.random() * 2;
    let nextTiltAt = 6 + Math.random() * 6;
    let nextSpinAt = 12 + Math.random() * 8;
    const nightHour = new Date().getHours();
    const isNight = nightHour >= 23 || nightHour < 6;

    let running = true;
    let raf = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    const damp = THREE.MathUtils.damp;
    const handLTarget = new THREE.Vector3();
    const handRTarget = new THREE.Vector3();

    const startAction = (kind: AgentActionKind, durationMs: number) => {
      if (kind === 'sleep') {
        sleeping = true;
        action = null;
        return;
      }
      sleeping = false;
      // 内部时间单位为秒，外部传入毫秒
      action = { kind, start: elapsed, duration: durationMs / 1000, dir: genTiltDirection() };
    };

    const wakeInternal = () => {
      sleeping = false;
      zzz.visible = false;
      lastInteraction = elapsed;
      yawned = false;
    };

    apiRef.current = {
      play: (kind, durationMs) => {
        // 外部主动请求视为一次用户互动，重置闲置计时
        lastInteraction = elapsed;
        yawned = false;
        startAction(kind, durationMs ?? (kind === 'dance' ? 5000 : 1400));
      },
      dance: (durationMs) => {
        lastInteraction = elapsed;
        yawned = false;
        startAction('dance', durationMs ?? 5000);
      },
      wake: wakeInternal,
    };

    // ===== 点击互动（raycaster）=====
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const hitTargets = [head, visor, body, handLeft, handRight, ...ears];

    const pickAgent = (event: PointerEvent): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObjects(hitTargets, false).length > 0;
    };

    const handleTap = (event: PointerEvent) => {
      if (!interactiveRef.current) return;
      if (!pickAgent(event)) return;

      lastInteraction = elapsed;
      yawned = false;
      if (sleeping) wakeInternal();

      if (elapsed - lastTapAt > 1.2) tapCount = 0;
      tapCount = Math.min(tapCount + 1, 4);
      lastTapAt = elapsed;

      if (lightTapRef.current) {
        // 对话中：只做轻量反馈，不打断当前情绪
        startAction('tilt', 1000);
      } else if (tapCount === 1) {
        startAction(Math.random() < 0.55 ? 'shy' : 'tilt', 1300);
      } else if (tapCount === 2) {
        startAction('shy', 1500);
      } else {
        startAction('puff', 1100);
      }

      onTapRef.current?.(tapCount);
    };
    renderer.domElement.addEventListener('pointerdown', handleTap);

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!running || document.hidden) return;
      elapsed += delta;
      const t = elapsed;
      const current = emotionRef.current;

      // ===== 动作进度 =====
      let actionP = -1;
      if (action) {
        actionP = action.duration > 0 ? (t - action.start) / action.duration : 0;
        if (actionP >= 1) {
          if (action.kind === 'spin') root.rotation.y = 0;
          action = null;
          actionP = -1;
        }
      }

      // ===== 睡觉 / 打哈欠的闲置判断 =====
      const idleFor = t - lastInteraction;
      const sleepAfter = isNight ? 25 : 100;
      if (!sleeping && !action && current !== 'thinking' && idleFor > sleepAfter) {
        sleeping = true;
      }
      if (
        !sleeping &&
        !action &&
        !yawned &&
        current === 'idle' &&
        idleFor > 55
      ) {
        yawned = true;
        startAction('yawn', 2600);
      }

      // ===== 眨眼调度（2-5 秒，思考时偶尔单眼）=====
      if (!sleeping && !blink && t >= nextBlinkAt) {
        const single = current === 'thinking' && Math.random() < 0.45;
        blink = {
          start: t,
          duration: 0.17,
          side: single ? (Math.random() < 0.5 ? 'left' : 'right') : 'both',
        };
        nextBlinkAt = t + 2 + Math.random() * 3;
      }
      let blinkFactor = 1;
      if (blink) {
        const bp = (t - blink.start) / blink.duration;
        if (bp >= 1) {
          blink = null;
        } else {
          blinkFactor = 1 - 0.95 * Math.sin(Math.PI * bp);
        }
      }

      // ===== 基础情绪动作 =====
      let rootY = Math.sin(t * 1.1) * 0.07;
      let tilt = 0;
      let nod = 0;
      let eyeScaleBase = 1;
      let heartScale = 0;
      let antennaSwing = Math.sin(t * 1.7) * 0.1;
      let antennaLift = 0;
      let blushTarget = 0;
      let shineTarget = false;
      let cheekScale = 1;
      let browVisible = false;
      let rootRotZ = 0;
      let rootRotY = 0;
      let notesVisible = false;

      handLTarget.set(-1.05, -0.55, 0.35);
      handRTarget.set(1.05, -0.55, 0.35);

      if (current === 'thinking') {
        tilt = -0.15;
        nod = Math.sin(t * 1.2) * 0.03;
        eyeScaleBase = 0.85 + 0.15 * Math.abs(Math.sin(t * 1.9));
        handRTarget.set(0.92, 0.78 + Math.sin(t * 2.4) * 0.05, 0.62);
        antennaSwing = Math.sin(t * 1.2) * 0.05;
      } else if (current === 'happy') {
        rootY = Math.abs(Math.sin(t * 2.6)) * 0.2;
        nod = -0.06;
        handRTarget.set(1.02 + Math.sin(t * 5) * 0.18, 0.5 + Math.cos(t * 5) * 0.18, 0.5);
        antennaSwing = Math.sin(t * 3.4) * 0.16;
        antennaLift = Math.abs(Math.sin(t * 3.4)) * 0.07;
        blushTarget = 0.34;
        shineTarget = true;
        if (!sleeping && !action && t > nextSpinAt) {
          startAction('spin', 1100);
          nextSpinAt = t + 14 + Math.random() * 10;
        }
      } else if (current === 'caring') {
        tilt = 0.06;
        handLTarget.set(-0.36, -0.14, 0.95);
        handRTarget.set(0.36, -0.14, 0.95);
        heartScale = 1 + Math.sin(t * 3.2) * 0.12;
        antennaSwing = Math.sin(t * 1.1) * 0.06;
        blushTarget = 0.3;
        shineTarget = true;
      } else if (current === 'soothing') {
        tilt = 0.08;
        handRTarget.set(0.9, -0.32 + Math.sin(t * 4) * 0.08, 0.82);
      } else {
        // idle：偶尔自己歪头卖萌
        if (!sleeping && !action && t > nextTiltAt) {
          startAction('tilt', 2200);
          nextTiltAt = t + 9 + Math.random() * 7;
        }
      }

      // ===== 动作叠加 =====
      if (action && actionP >= 0) {
        const p = THREE.MathUtils.clamp(actionP, 0, 1);
        const wave = Math.sin(Math.PI * p);
        if (action.kind === 'tilt') {
          tilt += wave * 0.4 * action.dir;
          nod += wave * 0.05;
        } else if (action.kind === 'shy') {
          handLTarget.set(-0.5, 0.52, 1.12);
          handRTarget.set(0.5, 0.52, 1.12);
          nod += wave * 0.18;
          tilt += wave * 0.08 * action.dir;
          blushTarget = 0.9;
          shineTarget = true;
          eyeScaleBase *= 1 - 0.3 * wave;
        } else if (action.kind === 'puff') {
          cheekScale = 1 + wave * 1.15;
          blushTarget = 1;
          browVisible = true;
          tilt += Math.sin(t * 26) * 0.018 * wave;
          rootY += Math.sin(t * 30) * 0.02 * wave;
        } else if (action.kind === 'yawn') {
          handLTarget.set(-0.72, 1.5 + wave * 0.32, 0.35);
          handRTarget.set(0.72, 1.5 + wave * 0.32, 0.35);
          nod -= wave * 0.22;
          eyeScaleBase *= 0.25 + 0.75 * Math.abs(Math.cos(Math.PI * p));
          antennaSwing += wave * 0.18;
        } else if (action.kind === 'dance') {
          rootRotZ = Math.sin(t * 6) * 0.2;
          rootY = Math.abs(Math.sin(t * 6)) * 0.18;
          handLTarget.set(
            -1.15 + Math.sin(t * 6) * 0.18,
            0.45 + Math.sin(t * 6) * 0.6,
            0.35,
          );
          handRTarget.set(
            1.15 + Math.sin(t * 6 + Math.PI) * 0.18,
            0.45 + Math.sin(t * 6 + Math.PI) * 0.6,
            0.35,
          );
          tilt = Math.sin(t * 6) * 0.12;
          antennaSwing = Math.sin(t * 7) * 0.45;
          antennaLift = Math.abs(Math.sin(t * 6)) * 0.1;
          blushTarget = 0.45;
          shineTarget = true;
          notesVisible = true;
        } else if (action.kind === 'spin') {
          rootRotY = p * Math.PI * 2;
          rootY = Math.sin(p * Math.PI) * 0.28;
          antennaSwing = Math.sin(t * 12) * 0.3;
        }
      }

      // ===== 睡觉覆盖：闭眼 + Zzz =====
      if (sleeping) {
        eyes.visible = false;
        sleepEyes.visible = true;
        nod = 0.12 + Math.sin(t * 0.8) * 0.04;
        rootY = Math.sin(t * 0.9) * 0.05;
        tilt = Math.sin(t * 0.5) * 0.05;
        antennaSwing = Math.sin(t * 0.6) * 0.04;
        shineTarget = false;
        blushTarget = 0;
        browVisible = false;
        notesVisible = false;
      } else {
        eyes.visible = true;
        sleepEyes.visible = false;
      }

      // ===== 应用变换 =====
      root.position.y = damp(root.position.y, rootY - 0.15, 6, delta);
      root.rotation.z = damp(root.rotation.z, rootRotZ, 8, delta);
      if (rootRotY !== 0) {
        root.rotation.y = rootRotY;
      } else {
        root.rotation.y = damp(root.rotation.y, 0, 10, delta);
      }
      head.rotation.z = damp(head.rotation.z, tilt, 7, delta);
      head.rotation.x = damp(head.rotation.x, nod, 7, delta);
      visor.rotation.z = damp(visor.rotation.z, tilt, 7, delta);
      visor.rotation.x = damp(visor.rotation.x, nod, 7, delta);
      eyes.rotation.z = damp(eyes.rotation.z, tilt, 7, delta);
      eyes.rotation.x = damp(eyes.rotation.x, nod, 7, delta);
      sleepEyes.rotation.z = damp(sleepEyes.rotation.z, tilt, 7, delta);
      sleepEyes.rotation.x = damp(sleepEyes.rotation.x, nod, 7, delta);
      highlight.rotation.z = damp(highlight.rotation.z, tilt, 7, delta);

      const leftFactor =
        blink && (blink.side === 'both' || blink.side === 'left') ? blinkFactor : 1;
      const rightFactor =
        blink && (blink.side === 'both' || blink.side === 'right') ? blinkFactor : 1;
      leftEye.scale.y = damp(leftEye.scale.y, leftFactor * eyeScaleBase, 26, delta);
      rightEye.scale.y = damp(rightEye.scale.y, rightFactor * eyeScaleBase, 26, delta);

      handLeft.position.x = damp(handLeft.position.x, handLTarget.x, 9, delta);
      handLeft.position.y = damp(handLeft.position.y, handLTarget.y, 9, delta);
      handLeft.position.z = damp(handLeft.position.z, handLTarget.z, 9, delta);
      handRight.position.x = damp(handRight.position.x, handRTarget.x, 9, delta);
      handRight.position.y = damp(handRight.position.y, handRTarget.y, 9, delta);
      handRight.position.z = damp(handRight.position.z, handRTarget.z, 9, delta);

      antenna.rotation.z = antennaSwing;
      antenna.position.y = damp(antenna.position.y, 2.0 + antennaLift, 8, delta);

      // 腮红与高光
      cheekMat.opacity = damp(cheekMat.opacity, blushTarget, 8, delta);
      const cheekS = damp(cheekL.scale.x, cheekScale, 9, delta);
      cheekL.scale.set(cheekS, 0.72 * (cheekS / 1), 0.3);
      cheekR.scale.copy(cheekL.scale);
      shineL.visible = shineTarget;
      shineR.visible = shineTarget;
      browL.visible = browVisible;
      browR.visible = browVisible;

      const targetHeartScale = current === 'caring' ? heartScale : 0.001;
      const nextHeartScale = damp(heart.scale.x, targetHeartScale, 10, delta);
      heart.scale.setScalar(nextHeartScale);

      // Zzz 漂浮
      zzz.visible = sleeping;
      if (sleeping) {
        zzz.children.forEach((node, index) => {
          const phase = (t * 0.45 + index * 0.33) % 1;
          node.position.y = 1.95 + phase * 0.95;
          node.position.x = 0.34 + phase * 0.5;
          node.scale.setScalar(0.7 + phase * 0.55);
          const mat = zMats[index];
          mat.opacity = Math.sin(Math.PI * phase) * 0.9;
        });
      }

      // 跳舞音符漂浮
      notes.visible = notesVisible;
      if (notesVisible) {
        notes.children.forEach((node, index) => {
          const phase = t * 2.4 + index * 1.4;
          node.position.y = 1.95 + index * 0.14 + Math.sin(phase) * 0.18;
          node.position.x = (index % 2 === 0 ? -1 : 1) * (0.95 + Math.sin(phase * 0.6) * 0.08);
          node.rotation.z = Math.sin(phase) * 0.25;
        });
      }

      // 供自动化/调试读取的轻量状态标记（不参与渲染）
      const marker = `${current}|${action ? action.kind : 'none'}|${
        sleeping ? 'sleep' : 'awake'
      }|${blink ? blink.side : 'open'}`;
      if (container.dataset.agentState !== marker) {
        container.dataset.agentState = marker;
      }

      renderer.render(scene, camera);
    };

    const onVisibility = () => {
      running = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);
    animate();

    const observer = new ResizeObserver(() => {
      const width = container.clientWidth || size;
      renderer.setSize(width, width, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
    });
    observer.observe(container);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('pointerdown', handleTap);
      applyEmotionRef.current = null;
      apiRef.current = null;
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  if (fallback) {
    return (
      <div
        className={className}
        style={{ width: size, height: size }}
        aria-label="小缘静态头像"
        data-agent-fallback="1"
      >
        <button
          type="button"
          onClick={() => onTapRef.current?.(1)}
          className="block h-full w-full"
          aria-label="点击和小缘互动"
        >
          <img
            src={AGENT_AVATARS[emotion]}
            alt="小缘"
            draggable={false}
            className="h-full w-full select-none object-contain"
          />
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ width: size, height: size }}
      aria-label="3D 小缘"
      data-agent-fallback="0"
    />
  );
});

export default Agent3D;
