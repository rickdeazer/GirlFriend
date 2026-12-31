import * as THREE from 'three';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import type {MediaPhoto} from '../config/media.ts';
import {attachContextGuard, createStudioGradientEnv} from './glUtils.ts';

export interface CubeController {
  renderTick: (now: number, dt: number, sample: WaveformSample) => void;
  resetOrientation: () => void;
  dispose: () => void;
}

function createProceduralFaceTexture(
  photo: MediaPhoto,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#eef4ff');
  grad.addColorStop(0.55, '#dbeafe');
  grad.addColorStop(1, '#fce7f3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#0d1526';
  ctx.font = 'italic 500 84px "Cormorant", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(photo.nickname, 256, 246);

  ctx.fillStyle = photo.tint;
  ctx.font = '400 28px "La Belle Aurore", cursive';
  ctx.fillText('Mishelle', 256, 320);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function loadPhotoOntoCanvasTexture(
  photo: MediaPhoto,
  maxAniso: number,
  onReady: (tex: THREE.CanvasTexture) => void,
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    const size = 640;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);

    ctx.shadowColor = 'rgba(13, 21, 38, 0.55)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 600 54px "Cormorant", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(photo.nickname, 34, size - 28);
    ctx.shadowBlur = 0;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    onReady(tex);
  };
  img.src = photo.url;
}

export function createInteractiveCube(
  mountEl: HTMLElement,
  faces: MediaPhoto[],
  onFaceSelect: (face: MediaPhoto) => void,
): CubeController {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(mountEl.clientWidth || 460, mountEl.clientHeight || 460);
  mountEl.appendChild(renderer.domElement);

  let isLost = false;
  const detachGuard = attachContextGuard(renderer, (lost) => {
    isLost = lost;
  });

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const studioEnv = createStudioGradientEnv();

  const camera = new THREE.PerspectiveCamera(
    36,
    (mountEl.clientWidth || 460) / Math.max(1, mountEl.clientHeight || 460),
    0.1,
    50,
  );
  camera.position.set(0, 0.3, 5.9);
  camera.lookAt(0, 0, 0);

  // Lighting for metallic rails & corner studs (photo faces stay 100% true-color)
  const ambient = new THREE.AmbientLight(0xffffff, 1.8);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
  keyLight.position.set(4, 6, 6);
  scene.add(keyLight);

  // Pure Interactive 3D Cube Assembly (zero cluttered rings)
  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  const cubeSize = 2.24;
  const cubeGeo = new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize);
  const faceTextures: THREE.CanvasTexture[] = [];
  const faceMaterials = faces.slice(0, 6).map((photo, idx) => {
    const initialTex = createProceduralFaceTexture(photo, maxAniso);
    faceTextures.push(initialTex);

    const mat = new THREE.MeshBasicMaterial({
      map: initialTex,
    });

    loadPhotoOntoCanvasTexture(photo, maxAniso, (loadedTex) => {
      mat.map = loadedTex;
      mat.needsUpdate = true;
      initialTex.dispose();
      faceTextures[idx] = loadedTex;
    });

    return mat;
  });

  const cubeMesh = new THREE.Mesh(cubeGeo, faceMaterials);
  heroGroup.add(cubeMesh);

  // Machined Platinum Edge Frame Rails (12 edges)
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.82,
    roughness: 0.2,
    envMap: studioEnv,
    envMapIntensity: 1.2,
  });

  const half = cubeSize * 0.5 + 0.022;
  const railGeo = new THREE.BoxGeometry(cubeSize + 0.08, 0.052, 0.052);
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rx = new THREE.Mesh(railGeo, railMat);
      rx.position.set(0, sy * half, sz * half);
      heroGroup.add(rx);

      const ry = new THREE.Mesh(railGeo, railMat);
      ry.rotation.z = Math.PI / 2;
      ry.position.set(sy * half, 0, sz * half);
      heroGroup.add(ry);

      const rz = new THREE.Mesh(railGeo, railMat);
      rz.rotation.y = Math.PI / 2;
      rz.position.set(sy * half, sz * half, 0);
      heroGroup.add(rz);
    }
  }

  // Rose-Gold Corner Stud Accents (8 corners)
  const studMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    metalness: 0.78,
    roughness: 0.22,
    envMap: studioEnv,
    envMapIntensity: 1.2,
  });
  const studGeo = new THREE.OctahedronGeometry(0.082, 1);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stud = new THREE.Mesh(studGeo, studMat);
        stud.position.set(sx * half, sy * half, sz * half);
        heroGroup.add(stud);
      }
    }
  }

  const shadowGeo = new THREE.CircleGeometry(2.1, 48);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0d1526,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -2.15;
  scene.add(contactShadow);

  const targetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, -0.52, 0));
  heroGroup.quaternion.copy(targetQuat);

  let isDragging = false;
  let dragDistance = 0;
  let prevX = 0;
  let prevY = 0;
  let velX = 0;
  let velY = 0;

  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisY = new THREE.Vector3(0, 1, 0);
  const _deltaQ = new THREE.Quaternion();
  const _raycaster = new THREE.Raycaster();
  const _pointer = new THREE.Vector2();

  const canvas = renderer.domElement;

  const onPointerDown = (e: PointerEvent) => {
    isDragging = true;
    dragDistance = 0;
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
    dragDistance += Math.abs(dx) + Math.abs(dy);

    const rotY = dx * 0.0085;
    const rotX = dy * 0.0085;
    velY = rotY;
    velX = rotX;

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

    if (dragDistance < 8) {
      const rect = canvas.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObject(cubeMesh, false);
      if (hits.length > 0 && hits[0].face) {
        const matIndex = hits[0].face.materialIndex ?? 0;
        const selected = faces[matIndex];
        if (selected) onFaceSelect(selected);
      }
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
    const w = mountEl.clientWidth || 460;
    const h = mountEl.clientHeight || 460;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);

  return {
    renderTick(now: number, dt: number, sample: WaveformSample) {
      if (isLost || !isVisible) return;

      const isActive = sample.isPlaying;
      const bass = sample.bass;
      const mid = sample.mid;
      const beat = sample.beatPulse;

      if (!isDragging) {
        velX *= Math.exp(-4.5 * dt);
        velY *= Math.exp(-4.5 * dt);
        const idleSpinY = (0.18 + (isActive ? mid * 0.42 : 0)) * dt + velY;
        const idleSpinX = Math.sin(now * 0.0005) * 0.05 * dt + velX;

        _deltaQ.setFromAxisAngle(_axisY, idleSpinY);
        targetQuat.premultiply(_deltaQ);
        _deltaQ.setFromAxisAngle(_axisX, idleSpinX);
        targetQuat.premultiply(_deltaQ);
        targetQuat.normalize();
      }

      heroGroup.quaternion.slerp(targetQuat, 1 - Math.exp(-12 * dt));
      const pulse = 1 + beat * 0.055 + bass * 0.032;
      heroGroup.scale.setScalar(THREE.MathUtils.damp(heroGroup.scale.x, pulse, 10, dt));
      heroGroup.position.y = THREE.MathUtils.damp(
        heroGroup.position.y,
        Math.sin(now * 0.0014) * 0.065 + beat * 0.05,
        8,
        dt,
      );

      renderer.render(scene, camera);
    },
    resetOrientation() {
      velX = 0;
      velY = 0;
      targetQuat.setFromEuler(new THREE.Euler(0.28, -0.52, 0));
    },
    dispose() {
      detachGuard();
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      studioEnv.dispose();
      cubeGeo.dispose();
      faceMaterials.forEach((m) => m.dispose());
      faceTextures.forEach((t) => t.dispose());
      railGeo.dispose();
      railMat.dispose();
      studGeo.dispose();
      studMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
