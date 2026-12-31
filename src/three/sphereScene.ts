import * as THREE from 'three';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import type {MediaPhoto} from '../config/media.ts';
import {attachContextGuard} from './glUtils.ts';

export interface SphereOrbitButton {
  el: HTMLElement;
  angle: number;
  elevation: number;
}

export interface SphereController {
  renderTick: (now: number, dt: number, sample: WaveformSample) => void;
  setHoverPause: (hovered: boolean) => void;
  dispose: () => void;
}

function createInitialSphereTexture(photo: MediaPhoto, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, '#dbeafe');
  grad.addColorStop(0.5, '#e0e7ff');
  grad.addColorStop(1, '#fce7f3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.fillStyle = '#0c1424';
  ctx.font = 'italic 500 96px "Cormorant", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(photo.nickname, 512, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function loadSpherePhotoTexture(
  photo: MediaPhoto,
  maxAniso: number,
  onReady: (tex: THREE.CanvasTexture) => void,
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    const w = 1024;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const halfW = w / 2;
    const scale = Math.max(halfW / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (halfW - dw) / 2;
    const dy = (h - dh) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, halfW, h);
    ctx.clip();
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(halfW, 0, halfW, h);
    ctx.clip();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    onReady(tex);
  };
  img.src = photo.url;
}

/**
 * Clean Sculptural 3D Sphere (zero net, zero clutter rings) with vivid crisp portrait texture
 * and responsive orbiting clickable section buttons.
 */
export function createInteractiveSphere(
  mountEl: HTMLElement,
  photo: MediaPhoto,
  orbitButtons: HTMLElement[],
): SphereController {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(mountEl.clientWidth || 500, mountEl.clientHeight || 500);
  mountEl.appendChild(renderer.domElement);

  let isLost = false;
  const detachGuard = attachContextGuard(renderer, (lost) => {
    isLost = lost;
  });

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    36,
    (mountEl.clientWidth || 500) / Math.max(1, mountEl.clientHeight || 500),
    0.1,
    40,
  );
  camera.position.set(0, 0.2, 6.2);
  camera.lookAt(0, 0, 0);

  const sphereGroup = new THREE.Group();
  scene.add(sphereGroup);

  const sphereGeo = new THREE.SphereGeometry(1.48, 52, 38);
  let activeTex = createInitialSphereTexture(photo, maxAniso);
  const sphereMat = new THREE.MeshBasicMaterial({
    map: activeTex,
  });

  loadSpherePhotoTexture(photo, maxAniso, (loaded) => {
    sphereMat.map = loaded;
    sphereMat.needsUpdate = true;
    activeTex.dispose();
    activeTex = loaded;
  });

  const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
  sphereGroup.add(sphereMesh);

  const shadowGeo = new THREE.CircleGeometry(1.68, 42);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0c1424,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.95;
  scene.add(shadow);

  const targetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, -0.35, 0));
  sphereGroup.quaternion.copy(targetQuat);

  let isDragging = false;
  let prevX = 0;
  let prevY = 0;
  let velX = 0;
  let velY = 0;
  let orbitPhase = 0.42;
  let hoverPaused = false;

  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisY = new THREE.Vector3(0, 1, 0);
  const _deltaQ = new THREE.Quaternion();
  const _proj = new THREE.Vector3();

  const canvas = renderer.domElement;

  const onPointerDown = (e: PointerEvent) => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
    velX = 0;
    velY = 0;
    canvas.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;

    const rotY = dx * 0.0085;
    const rotX = dy * 0.0085;
    velY = rotY;
    velX = rotX;
    orbitPhase += rotY * 0.55;

    _deltaQ.setFromAxisAngle(_axisY, rotY);
    targetQuat.premultiply(_deltaQ);
    _deltaQ.setFromAxisAngle(_axisX, rotX);
    targetQuat.premultiply(_deltaQ);
    targetQuat.normalize();
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!isDragging) return;
    isDragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  let isVisible = true;
  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((entry) => entry.isIntersecting);
    },
    {threshold: 0.05},
  );
  observer.observe(mountEl);

  const handleResize = () => {
    const w = mountEl.clientWidth || 500;
    const h = mountEl.clientHeight || 500;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);

  const buttonDefs: SphereOrbitButton[] = orbitButtons.map((el, i) => ({
    el,
    angle: (i * Math.PI * 2) / Math.max(1, orbitButtons.length) + 0.35,
    elevation: i % 2 === 0 ? 0.36 : -0.36,
  }));

  return {
    setHoverPause(hovered: boolean) {
      hoverPaused = hovered;
    },
    renderTick(now: number, dt: number, sample: WaveformSample) {
      if (isLost || !isVisible) return;

      const isActive = sample.isPlaying;
      const bass = sample.bass;
      const mid = sample.mid;
      const treble = sample.treble;
      const beat = sample.beatPulse;

      if (!isDragging) {
        velX *= Math.exp(-4.5 * dt);
        velY *= Math.exp(-4.5 * dt);
        const spinY = (0.18 + (isActive ? mid * 0.42 : 0)) * dt + velY;
        const spinX = Math.sin(now * 0.0005) * 0.045 * dt + velX;

        _deltaQ.setFromAxisAngle(_axisY, spinY);
        targetQuat.premultiply(_deltaQ);
        _deltaQ.setFromAxisAngle(_axisX, spinX);
        targetQuat.premultiply(_deltaQ);
        targetQuat.normalize();

        if (!hoverPaused) {
          orbitPhase += (isActive ? 0.24 + mid * 0.2 : 0.065) * dt;
        }
      }

      sphereGroup.quaternion.slerp(targetQuat, 1 - Math.exp(-12 * dt));
      const pulse = 1 + beat * 0.055 + bass * 0.032;
      sphereGroup.scale.setScalar(THREE.MathUtils.damp(sphereGroup.scale.x, pulse, 10, dt));
      sphereGroup.position.y = THREE.MathUtils.damp(
        sphereGroup.position.y,
        Math.sin(now * 0.0012) * 0.055 + beat * 0.04,
        8,
        dt,
      );

      renderer.render(scene, camera);

      const w = mountEl.clientWidth || 500;
      const h = mountEl.clientHeight || 500;
      const orbitR = (w < 420 ? 1.72 : 1.98) + bass * 0.14;

      for (const btn of buttonDefs) {
        const theta = btn.angle + orbitPhase;
        const x3 = Math.cos(theta) * orbitR;
        const z3 = Math.sin(theta) * (orbitR * 0.6);
        const y3 =
          Math.sin(theta + 0.5) * 0.42 +
          btn.elevation +
          Math.sin(now * 0.0024 + btn.angle) * (0.04 + treble * 0.08);

        _proj.set(x3, y3, z3).project(camera);
        const px = (_proj.x * 0.5 + 0.5) * w;
        const py = (-_proj.y * 0.5 + 0.5) * h;

        const depthNorm = (z3 / orbitR + 1) * 0.5;
        const scale = 0.88 + depthNorm * 0.24 + beat * 0.06;

        btn.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        btn.el.style.opacity = '1';
        btn.el.style.zIndex = z3 >= 0 ? '8' : '2';
      }
    },
    dispose() {
      detachGuard();
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      sphereGeo.dispose();
      sphereMat.dispose();
      activeTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
