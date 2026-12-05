import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { AgentEmotion } from '../types';

interface Agent3DProps {
  emotion?: AgentEmotion;
  size?: number;
  className?: string;
}

// 每种表情的 LED 点阵参数：点数量、弧线高度、横向展开宽度
const EYE_CONFIG: Record<AgentEmotion, { count: number; curve: number; spread: number }> = {
  idle: { count: 7, curve: 0.12, spread: 0.5 },
  thinking: { count: 5, curve: 0, spread: 0.44 },
  happy: { count: 8, curve: 0.2, spread: 0.5 },
  caring: { count: 4, curve: 0.04, spread: 0.38 },
  soothing: { count: 4, curve: 0, spread: 0.38 },
};

/**
 * 程序化拼装的 3D「小缘」。
 * 全部几何体与材质由代码生成：不加载模型文件、不请求贴图，断网照常渲染。
 */
export default function Agent3D({ emotion = 'idle', size = 90, className }: Agent3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const emotionRef = useRef<AgentEmotion>(emotion);
  const applyEmotionRef = useRef<((next: AgentEmotion) => void) | null>(null);

  useEffect(() => {
    emotionRef.current = emotion;
    applyEmotionRef.current?.(emotion);
  }, [emotion]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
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

    // LED 点阵眼
    const eyes = new THREE.Group();
    eyes.position.set(0, 0.84, 1.38);
    root.add(eyes);
    const dotGeo = new THREE.BoxGeometry(0.078, 0.078, 0.05);
    const dotMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    const rebuildEyes = (next: AgentEmotion) => {
      eyes.clear();
      const spec = EYE_CONFIG[next];
      [-1, 1].forEach((side) => {
        for (let i = 0; i < spec.count; i += 1) {
          const ratio = spec.count === 1 ? 0.5 : i / (spec.count - 1);
          const dot = new THREE.Mesh(dotGeo, dotMat);
          dot.position.set(
            side * 0.35 + (ratio - 0.5) * spec.spread,
            Math.sin(Math.PI * ratio) * spec.curve,
            0,
          );
          eyes.add(dot);
        }
      });
    };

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
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 24), earMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 1.32, 0.72, 0);
      root.add(ear);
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

    rebuildEyes(emotionRef.current);
    applyEmotionRef.current = (next: AgentEmotion) => {
      rebuildEyes(next);
      heart.visible = next === 'caring';
    };
    applyEmotionRef.current(emotionRef.current);

    let running = true;
    let raf = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    const damp = THREE.MathUtils.damp;
    const handLTarget = new THREE.Vector3();
    const handRTarget = new THREE.Vector3();

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!running || document.hidden) return;
      elapsed += delta;
      const t = elapsed;
      const current = emotionRef.current;

      let rootY = Math.sin(t * 1.1) * 0.07;
      let tilt = 0;
      let nod = 0;
      let eyeScaleY = 1;
      let heartScale = 0;
      let antennaSwing = Math.sin(t * 1.7) * 0.1;

      handLTarget.set(-1.05, -0.55, 0.35);
      handRTarget.set(1.05, -0.55, 0.35);

      if (current === 'thinking') {
        tilt = -0.15;
        nod = Math.sin(t * 1.2) * 0.03;
        eyeScaleY = 0.22 + 0.78 * Math.abs(Math.sin(t * 1.9));
        handRTarget.set(0.92, 0.78 + Math.sin(t * 2.4) * 0.05, 0.62);
        antennaSwing = Math.sin(t * 1.2) * 0.05;
      } else if (current === 'happy') {
        rootY = Math.abs(Math.sin(t * 2.6)) * 0.2;
        nod = -0.06;
        handRTarget.set(1.02 + Math.sin(t * 5) * 0.18, 0.5 + Math.cos(t * 5) * 0.18, 0.5);
        antennaSwing = Math.sin(t * 3.4) * 0.16;
      } else if (current === 'caring') {
        tilt = 0.06;
        handLTarget.set(-0.36, -0.14, 0.95);
        handRTarget.set(0.36, -0.14, 0.95);
        heartScale = 1 + Math.sin(t * 3.2) * 0.12;
        antennaSwing = Math.sin(t * 1.1) * 0.06;
      } else if (current === 'soothing') {
        tilt = 0.08;
        eyeScaleY = 1;
        handRTarget.set(0.9, -0.32 + Math.sin(t * 4) * 0.08, 0.82);
      }

      root.position.y = damp(root.position.y, rootY - 0.15, 6, delta);
      head.rotation.z = damp(head.rotation.z, tilt, 7, delta);
      head.rotation.x = damp(head.rotation.x, nod, 7, delta);
      visor.rotation.z = damp(visor.rotation.z, tilt, 7, delta);
      visor.rotation.x = damp(visor.rotation.x, nod, 7, delta);
      eyes.rotation.z = damp(eyes.rotation.z, tilt, 7, delta);
      eyes.rotation.x = damp(eyes.rotation.x, nod, 7, delta);
      eyes.scale.y = damp(eyes.scale.y, eyeScaleY, 12, delta);
      highlight.rotation.z = damp(highlight.rotation.z, tilt, 7, delta);

      handLeft.position.x = damp(handLeft.position.x, handLTarget.x, 9, delta);
      handLeft.position.y = damp(handLeft.position.y, handLTarget.y, 9, delta);
      handLeft.position.z = damp(handLeft.position.z, handLTarget.z, 9, delta);
      handRight.position.x = damp(handRight.position.x, handRTarget.x, 9, delta);
      handRight.position.y = damp(handRight.position.y, handRTarget.y, 9, delta);
      handRight.position.z = damp(handRight.position.z, handRTarget.z, 9, delta);

      antenna.rotation.z = antennaSwing;

      const targetHeartScale = current === 'caring' ? heartScale : 0.001;
      const nextHeartScale = damp(heart.scale.x, targetHeartScale, 10, delta);
      heart.scale.setScalar(nextHeartScale);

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
      applyEmotionRef.current = null;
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

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ width: size, height: size }}
      aria-label="3D 小缘"
    />
  );
}
