import * as THREE from 'three';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import {attachContextGuard, createRadialGlowTexture, createStudioGradientEnv} from './glUtils.ts';

export interface HeartFinale3DController {
  tick: (dt: number, sample: WaveformSample, isVisible: boolean) => void;
  dispose: () => void;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  spin: THREE.Vector3;
  baseScale: number;
}

function createSmoothHeartShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) * 0.068 * scale;
    const y =
      (13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)) *
      0.068 *
      scale;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/**
 * Interactive sculpted ruby-glass 3D Love Heart centerpiece for the Grand Finale.
 * - Beveled ExtrudeGeometry with lush clearcoat & glowing warm inner core
 * - Floating golden-rose stardust motes spiraling inward on scroll reveal
 * - Draggable 360-degree view with gentle momentum & tap heartbeat burst
 */
export interface HeartFinale3DOptions {
  onTap?: () => void;
  onReset?: () => void;
}

export function createHeartFinale3D(
  mountEl: HTMLElement,
  options: HeartFinale3DOptions = {},
): HeartFinale3DController {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  mountEl.appendChild(renderer.domElement);

  let isLost = false;
  const detachGuard = attachContextGuard(renderer, (lost) => {
    isLost = lost;
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0.82, 6.2);
  camera.lookAt(0, -0.22, 0);

  const studioEnv = createStudioGradientEnv();
  scene.environment = studioEnv;

  // Sculptural jewel lighting: warm rose key, champagne gold rim, soft pearl fill
  const ambient = new THREE.HemisphereLight(0xffe4ec, 0x260916, 0.65);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfff1e6, 2.3);
  keyLight.position.set(3.4, 3.8, 5.2);
  scene.add(keyLight);

  const rimGold = new THREE.PointLight(0xfde68a, 4.4, 16, 1.5);
  rimGold.position.set(-3.2, 2.0, -2.4);
  scene.add(rimGold);

  const rimRose = new THREE.PointLight(0xfb7185, 3.8, 16, 1.5);
  rimRose.position.set(3.2, -1.6, -1.8);
  scene.add(rimRose);

  const innerLight = new THREE.PointLight(0xff7aa2, 2.6, 8, 2);
  innerLight.position.set(0, 0.05, 1.4);
  scene.add(innerLight);

  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  // Soft radiant backdrop halo sprite directly behind the floating heart
  const glowTex = createRadialGlowTexture(
    'rgba(251, 113, 133, 0.52)',
    'rgba(253, 230, 138, 0.16)',
    'rgba(0, 0, 0, 0)',
  );
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.72,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.position.set(0, 0.04, -1.1);
  glowSprite.scale.set(4.9, 4.9, 1);
  scene.add(glowSprite);

  // Tactile grainy volcanic-velvet floor dissolving smoothly into distance beneath the levitating heart
  const floorUniforms = {
    uTime: {value: 0},
    uPulse: {value: 0},
    uHeartY: {value: 0},
    uReveal: {value: 0},
  };
  const floorGeo = new THREE.PlaneGeometry(42, 42, 1, 1);
  floorGeo.rotateX(-Math.PI * 0.5);
  const floorMat = new THREE.ShaderMaterial({
    uniforms: floorUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPulse;
      uniform float uHeartY;
      uniform float uReveal;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float dist = length(xz);

        // Rich multi-scale grainy stone / dark cosmic sand texture
        float macro = valueNoise(xz * 2.2);
        float medium = valueNoise(xz * 9.5 + vec2(4.2, -2.7));
        float fine = hash21(floor(xz * 62.0));
        float micro = hash21(floor(xz * 135.0) + 17.3);
        float grain = macro * 0.28 + medium * 0.26 + fine * 0.28 + micro * 0.18;

        // Subtle dark slate base catching tiny mineral sparkles
        vec3 baseCol = mix(vec3(0.04, 0.024, 0.045), vec3(0.16, 0.095, 0.125), grain);

        // Radiant ruby-rose + champagne-gold light pool cast down by the floating heart
        float poolRadius = 2.6 + uHeartY * 0.7 + uPulse * 0.55;
        float pool = exp(-(dist * dist) / max(0.35, poolRadius * poolRadius * 0.42));
        float wideGlow = exp(-(dist * dist) / 10.5);

        // Soft levitation shadow directly beneath the heart center so it reads as clearly hovering!
        float shadowR = 0.92 + uHeartY * 0.55;
        float coreShadow = exp(-(dist * dist) / max(0.18, shadowR * shadowR * 0.34));

        vec3 bounceCol = mix(vec3(0.76, 0.12, 0.28), vec3(0.98, 0.78, 0.46), pool * 0.26);
        vec3 col = baseCol;
        col += bounceCol * pool * (0.48 + grain * 0.65 + uPulse * 0.34);
        col += vec3(0.32, 0.1, 0.2) * wideGlow * (0.28 + grain * 0.26);

        // Delicate twinkling mineral sand specks catching the heartlight
        float sparkleSeed = hash21(floor(xz * 78.0) + 91.1);
        float twinkle = 0.5 + 0.5 * sin(uTime * 2.1 + sparkleSeed * 42.0);
        float glint = smoothstep(0.965, 1.0, sparkleSeed) * pool * twinkle;
        col += vec3(1.0, 0.9, 0.72) * glint * (1.2 + uPulse * 0.9);

        // Ground the heart with a soft ambient shadow ring inside the warm bounce pool
        col *= mix(1.0, 0.42, coreShadow * 0.58 * (1.0 - uPulse * 0.25));
        // Subtle crisp luminous ripple ring right under the heart edge
        float ring = exp(-pow((dist - (1.05 + uHeartY * 0.3)) / 0.16, 2.0));
        col += vec3(0.98, 0.58, 0.68) * ring * (0.14 + grain * 0.18 + uPulse * 0.22);

        // Graceful exponential radial disappearance far inside the viewport (zero visible box edge!)
        float distFade = 1.0 - smoothstep(1.05, 8.2, dist);
        distFade = pow(max(0.0, distFade), 1.65);
        // Extra horizon melt for far back Z so the ground dissolves organically into the night sky
        float zFade = 1.0 - smoothstep(2.2, 8.6, -xz.y);
        float grainBreak = mix(0.84, 1.0, grain);
        float alpha = distFade * zFade * grainBreak * uReveal * (0.94 - (1.0 - wideGlow) * 0.16);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.9));
      }
    `,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -1.58, 0);
  scene.add(floorMesh);

  // Outer sculpted glossy crimson glass heart
  const outerShape = createSmoothHeartShape(1.0);
  const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelSegments: 10,
    steps: 2,
    bevelSize: 0.24,
    bevelThickness: 0.34,
    curveSegments: 56,
  });
  outerGeo.center();

  const outerMat = new THREE.MeshPhysicalMaterial({
    color: 0xc21842,
    emissive: 0x52081a,
    emissiveIntensity: 0.58,
    metalness: 0.16,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.96,
    envMap: studioEnv,
    envMapIntensity: 1.75,
    transparent: true,
    opacity: 0.88,
  });
  const heartMesh = new THREE.Mesh(outerGeo, outerMat);
  heartMesh.position.y = 0.08;
  heroGroup.add(heartMesh);

  // Warm glowing inner ruby core nestled cleanly inside the translucent heart
  const innerShape = createSmoothHeartShape(0.6);
  const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelSegments: 6,
    steps: 1,
    bevelSize: 0.12,
    bevelThickness: 0.18,
    curveSegments: 36,
  });
  innerGeo.center();

  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffb3c1,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerCore = new THREE.Mesh(innerGeo, innerMat);
  innerCore.position.set(0, 0.08, 0);
  heroGroup.add(innerCore);

  // Ambient floating stardust motes orbiting around the heart
  const moteCount = 44;
  const moteGeo = new THREE.OctahedronGeometry(0.036, 0);
  const moteMat = new THREE.MeshBasicMaterial({color: 0xffffff});
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motesMesh.frustumCulled = false;

  const moteColors = [
    new THREE.Color('#fde68a'),
    new THREE.Color('#fda4af'),
    new THREE.Color('#fff7ed'),
    new THREE.Color('#f9a8d4'),
  ];
  const moteSeeds = Array.from({length: moteCount}, (_, i) => ({
    angle: (i / moteCount) * Math.PI * 2 + (i % 5) * 0.21,
    radius: 1.55 + (i % 7) * 0.24,
    yBase: (Math.sin(i * 1.37) * 0.5) * 2.2,
    speed: 0.22 + (i % 4) * 0.08,
    phase: i * 0.73,
    scale: 0.55 + (i % 4) * 0.28,
  }));
  for (let i = 0; i < moteCount; i++) {
    motesMesh.setColorAt(i, moteColors[i % moteColors.length]);
  }
  if (motesMesh.instanceColor) motesMesh.instanceColor.needsUpdate = true;
  scene.add(motesMesh);

  // Tap/click burst sparkles
  const burstGeo = new THREE.OctahedronGeometry(0.055, 0);
  const burstMats = [
    new THREE.MeshBasicMaterial({color: 0xfde68a}),
    new THREE.MeshBasicMaterial({color: 0xfda4af}),
    new THREE.MeshBasicMaterial({color: 0xfff7ed}),
  ];
  const bursts: BurstParticle[] = [];

  let tapPulse = 0;
  let dragging = false;
  let dragMoved = false;
  let lastPX = 0;
  let lastPY = 0;
  let rotY = -0.18;
  let rotX = 0.08;
  let velY = 0;
  let velX = 0;
  let clock = 0;

  let hasRevealed = false;
  let revealT = 0;

  const triggerHeartBurst = () => {
    tapPulse = 1.0;
    options.onTap?.();
    const count = 18;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(burstGeo, burstMats[i % burstMats.length]);
      const theta = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const phi = (Math.random() - 0.3) * 1.2;
      const spd = 1.5 + Math.random() * 2.2;
      m.position.set(Math.cos(theta) * 0.35, 0.08 + Math.sin(phi) * 0.25, Math.sin(theta) * 0.25);
      const baseScale = 0.65 + Math.random() * 0.75;
      m.scale.setScalar(baseScale);
      scene.add(m);
      bursts.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(theta) * spd, Math.sin(phi) * spd + 0.9, Math.sin(theta) * spd * 0.7),
        life: 0,
        maxLife: 1.05 + Math.random() * 0.55,
        spin: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 6,
        ),
        baseScale,
      });
    }
    if (bursts.length > 72) {
      const extra = bursts.splice(0, bursts.length - 72);
      extra.forEach((b) => scene.remove(b.mesh));
    }
  };

  const dom = renderer.domElement;
  dom.style.cursor = 'grab';
  dom.style.touchAction = 'pan-y';

  const onPointerDown = (e: PointerEvent) => {
    e.stopPropagation();
    dragging = true;
    dragMoved = false;
    lastPX = e.clientX;
    lastPY = e.clientY;
    dom.style.cursor = 'grabbing';
    dom.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastPX;
    const dy = e.clientY - lastPY;
    lastPX = e.clientX;
    lastPY = e.clientY;
    if (Math.hypot(dx, dy) > 2) dragMoved = true;
    velY = dx * 0.011;
    velX = dy * 0.006;
    rotY += velY;
    rotX = THREE.MathUtils.clamp(rotX + velX, -0.55, 0.55);
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    dom.style.cursor = 'grab';
    dom.releasePointerCapture?.(e.pointerId);
    if (!dragMoved) {
      e.stopPropagation();
      triggerHeartBurst();
    }
  };

  const onClick = (e: MouseEvent) => {
    e.stopPropagation();
  };

  dom.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('click', onClick);

  const resize = () => {
    const w = Math.max(1, mountEl.clientWidth || 360);
    const h = Math.max(1, mountEl.clientHeight || 360);
    renderer.setSize(w, h, false);
    dom.style.width = '100%';
    dom.style.height = '100%';
    camera.aspect = w / h;
    camera.position.set(0, w < 460 ? 0.95 : 0.82, w < 460 ? 7.05 : 6.15);
    camera.lookAt(0, -0.22, 0);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scl = new THREE.Vector3();

  return {
    tick(dt: number, sample: WaveformSample, isVisible: boolean) {
      if (isLost || !isVisible) return;
      clock += dt;

      // Reset when scrolled completely out of view so scrolling back replays the entire entrance + arrow invitation!
      const rect = dom.getBoundingClientRect();
      const completelyOut =
        rect.top > window.innerHeight * 1.18 || rect.bottom < -window.innerHeight * 0.18;
      if (hasRevealed && completelyOut) {
        hasRevealed = false;
        revealT = 0;
        tapPulse = 0;
        rotY = -0.18;
        rotX = 0.08;
        velY = 0;
        velX = 0;
        options.onReset?.();
      }

      // Trigger graceful entrance animation ONLY when the heart genuinely scrolls into view
      const inCenterView =
        rect.top < window.innerHeight * 0.88 && rect.bottom > window.innerHeight * 0.12;
      if (!hasRevealed && inCenterView) {
        hasRevealed = true;
      }
      if (hasRevealed && revealT < 1) {
        revealT = Math.min(1, revealT + dt / 1.65);
      }

      // Smooth easeOutBack scale bloom & decelerating sculptural reveal spin
      const easeOutBack = (x: number) => {
        const c1 = 1.55;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
      };
      const revealScale = hasRevealed ? Math.max(0.01, easeOutBack(revealT)) : 0.01;
      const revealSpinRem = Math.pow(1 - revealT, 2.5) * Math.PI * 1.9;
      const revealEase = 1 - Math.pow(1 - revealT, 3);

      // Gentle double-beat "lub-dub" resting pulse blended with real song bass
      const lub = Math.pow(Math.max(0, Math.sin(clock * 2.4)), 14) * 0.042;
      const dub = Math.pow(Math.max(0, Math.sin(clock * 2.4 - 0.58)), 16) * 0.025;
      const musicPulse = sample.isPlaying ? sample.beatPulse * 0.055 + sample.bass * 0.025 : 0;
      tapPulse = Math.max(0, tapPulse - dt * 1.4);
      const tapScale = Math.sin(tapPulse * Math.PI) * 0.14;
      const heartScale = revealScale * (1 + lub + dub + musicPulse + tapScale);

      if (!dragging && hasRevealed) {
        rotY += 0.34 * dt * revealEase + velY * 0.92;
        velY *= Math.exp(-3.4 * dt);
        velX *= Math.exp(-4.0 * dt);
        rotX = THREE.MathUtils.damp(rotX, 0.08 + Math.sin(clock * 0.55) * 0.06, 2.5, dt);
      }

      heroGroup.rotation.set(rotX, rotY + revealSpinRem, Math.sin(clock * 0.7) * 0.03 * revealEase);
      const heartBobY = (1 - revealEase) * -0.55 + Math.sin(clock * 1.15) * 0.09 * revealEase;
      heroGroup.position.y = heartBobY;
      heartMesh.scale.setScalar(heartScale);
      innerCore.scale.setScalar(heartScale * 1.02);
      innerMat.opacity = revealEase * (0.22 + lub * 2.6 + musicPulse * 1.4 + tapPulse * 0.25);
      outerMat.opacity = 0.88 * Math.min(1, revealT * 2.2);
      outerMat.emissiveIntensity = 0.54 + lub * 4.5 + musicPulse * 2.2 + tapPulse * 0.45;
      glowSprite.scale.setScalar((4.8 + lub * 8 + musicPulse * 3 + tapPulse * 1.4) * (0.4 + 0.6 * revealEase));
      glowMat.opacity = (0.64 + tapPulse * 0.25 + musicPulse * 0.2) * revealEase;

      floorUniforms.uTime.value = clock;
      floorUniforms.uPulse.value = lub * 6.0 + musicPulse * 2.4 + tapPulse * 0.85;
      floorUniforms.uHeartY.value = Math.max(-0.2, heartBobY);
      floorUniforms.uReveal.value = revealEase;

      // Update orbiting golden stardust motes (spiraling inward from wide halo during reveal!)
      const swirlRadiusMul = THREE.MathUtils.lerp(2.45, 1.0, revealEase);
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        const a = s.angle + clock * s.speed + (1 - revealEase) * 1.4;
        const r = (s.radius + Math.sin(clock * 0.8 + s.phase) * 0.12) * swirlRadiusMul;
        _pos.set(
          Math.cos(a) * r,
          s.yBase * THREE.MathUtils.lerp(1.6, 1.0, revealEase) + Math.sin(clock * 1.1 + s.phase) * 0.22,
          Math.sin(a) * r * 0.72,
        );
        _euler.set(clock * 0.7 + s.phase, clock * 0.5, 0);
        _quat.setFromEuler(_euler);
        const tw =
          s.scale *
          revealEase *
          (0.72 + 0.35 * Math.sin(clock * 2.4 + s.phase) + tapPulse * 0.35);
        _scl.setScalar(Math.max(0.001, tw));
        _m4.compose(_pos, _quat, _scl);
        motesMesh.setMatrixAt(i, _m4);
      }
      motesMesh.instanceMatrix.needsUpdate = true;

      // Update click/tap sparkle bursts
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          scene.remove(b.mesh);
          bursts.splice(i, 1);
          continue;
        }
        const f = 1 - b.life / b.maxLife;
        b.vel.y -= 1.8 * dt;
        b.vel.multiplyScalar(Math.max(0, 1 - 1.4 * dt));
        b.mesh.position.addScaledVector(b.vel, dt);
        b.mesh.rotation.x += b.spin.x * dt;
        b.mesh.rotation.y += b.spin.y * dt;
        b.mesh.rotation.z += b.spin.z * dt;
        b.mesh.scale.setScalar(Math.max(0.001, b.baseScale * f * f));
      }

      renderer.render(scene, camera);
    },
    dispose() {
      detachGuard();
      window.removeEventListener('resize', resize);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('click', onClick);
      bursts.forEach((b) => scene.remove(b.mesh));
      studioEnv.dispose();
      glowTex.dispose();
      glowMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      outerGeo.dispose();
      outerMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      burstGeo.dispose();
      burstMats.forEach((m) => m.dispose());
      renderer.dispose();
      dom.remove();
    },
  };
}
