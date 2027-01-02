import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {TextGeometry} from 'three/examples/jsm/geometries/TextGeometry.js';
import {FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import {resolveAssetUrl} from '../config/assets.ts';
import {getAppEnv} from '../config/appEnv.ts';
import type {MediaPhoto} from '../config/media.ts';
import {PASSPORT_DATA} from '../config/passportConfig.ts';
import {
  attachContextGuard,
  createRadialGlowTexture,
  createStudioGradientEnv,
} from './glUtils.ts';
import {createPassport3D, type StampTooltipInfo} from './passport3d.ts';

export interface JourneyWorldCallbacks {
  onStampHover?: (info: StampTooltipInfo | null) => void;
  onPassportInteract?: () => void;
}

export interface JourneyExtras {
  cubeExitProgress?: number;
  doorSwing?: number;
  doorShake?: number;
}

export interface JourneyWorldController {
  renderTick: (
    now: number,
    dt: number,
    sample: WaveformSample,
    journeyProgress: number,
    musicAwakened: boolean,
    loveExitProgress?: number,
    bookRevealProgress?: number,
    extras?: JourneyExtras,
  ) => void;
  getCamera: () => THREE.PerspectiveCamera;
  getCubeFaceName: () => string;
  sampleTunnelPoint: (
    t: number,
    lateral: number,
    vertical: number,
    out: THREE.Vector3,
  ) => THREE.Vector3;
  isPrismHit: (clientX: number, clientY: number) => boolean;
  flipPassportNext: () => void;
  flipPassportPrev: () => void;
  dispose: () => void;
}

const FACE_TARGETS: Array<{euler: [number, number, number]; matIdx: number}> = [
  {euler: [0.28, -0.44, 0.06], matIdx: 4},
  {euler: [0.24, -Math.PI * 0.5 - 0.34, 0.05], matIdx: 0},
  {euler: [0.22, -Math.PI - 0.34, 0.04], matIdx: 5},
  {euler: [0.24, -Math.PI * 1.5 - 0.34, -0.04], matIdx: 1},
  {euler: [Math.PI * 0.44, -Math.PI * 1.85, 0.14], matIdx: 2},
  {euler: [-Math.PI * 0.5, -Math.PI * 2, 0], matIdx: 3},
];

const STUDIO_FOG_COLOR = new THREE.Color('#dce8ff');
const COSMOS_FOG_COLOR = new THREE.Color('#091026');
const AURORA_FOG_COLOR = new THREE.Color('#050a1e');
const LOVE_FOG_COLOR = new THREE.Color('#121114');

function createProceduralFaceTexture(
  photo: MediaPhoto,
  maxAniso: number,
  width = 512,
  height = 512,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#eef4ff');
  grad.addColorStop(0.55, '#dbeafe');
  grad.addColorStop(1, '#fce7f3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0c1424';
  ctx.font = `italic 500 ${Math.round(width * 0.14)}px "Cormorant", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(photo.nickname, width * 0.5, height * 0.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBraidedCordTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e3c2c';
  ctx.fillRect(0, 0, c.width, c.height);

  // Repeating diagonal braided cotton/twine strands with subtle highlights & shadow valleys
  for (let y = -64; y < 192; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y + 32);
    ctx.strokeStyle = 'rgba(222, 194, 152, 0.72)';
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, y + 6);
    ctx.lineTo(64, y + 38);
    ctx.strokeStyle = 'rgba(32, 22, 14, 0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(0, y + 32);
    ctx.strokeStyle = 'rgba(176, 146, 108, 0.42)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 16);
  tex.anisotropy = maxAniso;
  return tex;
}

function createArchivalBackTexture(nickname: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d')!;

  // Warm dark walnut / museum linen archival backing board
  const grad = ctx.createLinearGradient(0, 0, 512, 640);
  grad.addColorStop(0, '#2a201b');
  grad.addColorStop(0.5, '#1f1713');
  grad.addColorStop(1, '#16100d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 640);

  // Subtle vertical wood / kraft fiber grain
  for (let i = 0; i < 240; i++) {
    const x = (i * 29) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,210,0.025)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, 0, 1 + (i % 3), 640);
  }

  // Recessed inner archival kraft backing card + brass turn-buttons
  ctx.fillStyle = '#3b2e24';
  ctx.fillRect(36, 36, 440, 568);
  ctx.strokeStyle = 'rgba(220, 185, 118, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 440, 568);

  // Subtle gummed archival border tape & corner clips
  const clips: Array<[number, number]> = [
    [36, 170],
    [36, 470],
    [476, 170],
    [476, 470],
    [256, 36],
    [256, 604],
  ];
  for (const [cx, cy] of clips) {
    ctx.fillStyle = '#b48a4c';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e431c';
    ctx.fillRect(cx - 4, cy - 1, 8, 2);
  }

  // Subtle rear brass mounting wire between two D-rings
  ctx.strokeStyle = 'rgba(218, 182, 114, 0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(86, 180);
  ctx.quadraticCurveTo(256, 128, 426, 180);
  ctx.stroke();

  // D-ring mounting plates
  for (const dx of [86, 426]) {
    ctx.fillStyle = '#a88147';
    ctx.fillRect(dx - 9, 172, 18, 28);
    ctx.fillStyle = '#3b2a14';
    ctx.beginPath();
    ctx.arc(dx, 192, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Quiet stamped gallery label on back
  ctx.strokeStyle = 'rgba(232, 198, 130, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(136, 268, 240, 116);
  ctx.fillStyle = '#1b1411';
  ctx.fillRect(137, 269, 238, 114);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(236, 206, 146, 0.78)';
  ctx.font = 'italic 500 26px "Cormorant", Georgia, serif';
  ctx.fillText('Turn closer…', 256, 314);
  ctx.fillStyle = 'rgba(236, 206, 146, 0.46)';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillText(`ARCHIVE I · ${nickname.toUpperCase()}`, 256, 348);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createPlaqueTexture(nickname: string, tint: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 128);

  // Subtle translucent halo underline + crisp luminous editorial calligraphy
  const lineGrad = ctx.createLinearGradient(96, 98, 416, 98);
  lineGrad.addColorStop(0, 'rgba(255,255,255,0)');
  lineGrad.addColorStop(0.5, tint);
  lineGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(96, 96, 320, 3);

  ctx.shadowColor = 'rgba(4, 7, 20, 0.85)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 500 64px "Cormorant", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nickname, 256, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function loadCleanPhotoTexture(
  photo: MediaPhoto,
  maxAniso: number,
  targetW: number,
  targetH: number,
  onReady: (tex: THREE.CanvasTexture) => void,
  onError?: () => void,
): void {
  const img = new Image();
  const isCrossOriginHttp =
    /^https?:\/\//i.test(photo.url) &&
    typeof window !== 'undefined' &&
    !photo.url.startsWith(window.location.origin);
  if (isCrossOriginHttp) {
    img.crossOrigin = 'anonymous';
  }
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onError?.();
      return;
    }

    const scale = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (targetW - dw) * 0.5, (targetH - dh) * 0.5, dw, dh);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    onReady(tex);
  };
  img.onerror = () => {
    console.error(`Failed to load journey photo "${photo.id}" from ${photo.url}`);
    onError?.();
  };
  img.src = photo.url;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function createJourneyWorld(
  mountEl: HTMLElement,
  faces: MediaPhoto[],
  galleryPhotos: MediaPhoto[] = faces.slice(0, 4),
  callbacks: JourneyWorldCallbacks = {},
): JourneyWorldController {
  const isSoftwareGl = detectSoftwareGl();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(
    mountEl.clientWidth || window.innerWidth,
    mountEl.clientHeight || window.innerHeight,
  );
  mountEl.appendChild(renderer.domElement);

  let isLost = false;
  const detachGuard = attachContextGuard(renderer, (lost) => {
    isLost = lost;
  });

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const fogColor = new THREE.Color().copy(STUDIO_FOG_COLOR);
  scene.background = fogColor;
  scene.fog = new THREE.FogExp2('#dce8ff', 0.011);

  const studioEnv = createStudioGradientEnv();

  const width0 = mountEl.clientWidth || window.innerWidth;
  const height0 = mountEl.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(38, width0 / Math.max(1, height0), 0.1, 260);
  camera.position.set(0, 0.14, 7.05);

  // -------------------------------------------------------------------------
  // 0. ATMOSPHERIC PROCEDURAL SKY DOME
  // -------------------------------------------------------------------------
  const skyUniforms = {
    uCosmos: {value: 0},
    uBass: {value: 0},
    uBeat: {value: 0},
    uTime: {value: 0},
  };

  const skyDomeGeo = new THREE.SphereGeometry(190, 32, 24);
  const skyDomeMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uCosmos;
      uniform float uBass;
      uniform float uBeat;
      uniform float uTime;
      varying vec3 vDir;

      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 studioNadir = vec3(0.86, 0.91, 0.99);
        vec3 studioHorizon = vec3(0.89, 0.94, 1.00);
        vec3 studioZenith = vec3(0.96, 0.98, 1.00);
        vec3 studioCol = mix(studioNadir, studioHorizon, smoothstep(0.15, 0.52, h));
        studioCol = mix(studioCol, studioZenith, smoothstep(0.52, 0.92, h));

        float keyHalo = pow(max(0.0, dot(vDir, normalize(vec3(0.22, 0.12, -0.96)))), 5.0);
        studioCol += vec3(0.04, 0.07, 0.12) * keyHalo * (0.45 + uBeat * 0.55);

        vec3 cosNadir = vec3(0.022, 0.04, 0.13);
        vec3 cosHorizon = vec3(0.068, 0.115, 0.29);
        vec3 cosZenith = vec3(0.012, 0.02, 0.075);
        vec3 cosCol = mix(cosNadir, cosHorizon, smoothstep(0.1, 0.5, h));
        cosCol = mix(cosCol, cosZenith, smoothstep(0.5, 0.95, h));

        float ribbon = exp(-pow((vDir.y + 0.08 * sin(vDir.x * 3.0 + uTime * 0.5)) * 4.0, 2.0));
        vec3 auroraTint = mix(vec3(0.16, 0.38, 0.88), vec3(0.82, 0.18, 0.48), 0.5 + 0.5 * sin(vDir.x * 2.4 - uTime * 0.4));
        cosCol += auroraTint * ribbon * (0.30 + uBass * 0.38 + uBeat * 0.25);

        vec3 finalCol = mix(studioCol, cosCol, uCosmos);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  const ambient = new THREE.AmbientLight(0xffffff, 1.65);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
  keyLight.position.set(5, 8, 9);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.25);
  rimLight.position.set(-7, -3, -6);
  scene.add(rimLight);

  // Beat-reactive dynamic specular orbit light for 3D text & sculptural metals
  const pulseLight = new THREE.PointLight(0xfb7185, 2.2, 18);
  pulseLight.position.set(-2.5, 1.6, 3.2);
  scene.add(pulseLight);

  // -------------------------------------------------------------------------
  // 0B. REAL EXTRUDED 3D LANDING TYPOGRAPHY: "Mishelle" + Harmonic Beam
  // -------------------------------------------------------------------------
  const heroTextGroup = new THREE.Group();
  scene.add(heroTextGroup);

  const heroTextFrontMat = new THREE.MeshStandardMaterial({
    color: 0x0b1636,
    metalness: 0.9,
    roughness: 0.12,
    envMap: studioEnv,
    envMapIntensity: 2.15,
    fog: false,
  });
  const heroTextSideMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: new THREE.Color(0xe11d48),
    emissiveIntensity: 0.26,
    metalness: 0.92,
    roughness: 0.12,
    envMap: studioEnv,
    envMapIntensity: 2.0,
    fog: false,
  });

  const textBarGeo = new THREE.BoxGeometry(2.5, 0.022, 0.06);
  const textBarMat = new THREE.MeshBasicMaterial({
    color: 0xe11d48,
    transparent: true,
    opacity: 0.85,
    toneMapped: false,
    fog: false,
  });
  const textBarMesh = new THREE.Mesh(textBarGeo, textBarMat);
  textBarMesh.position.set(0, -0.5, 0.02);
  heroTextGroup.add(textBarMesh);

  let heroTextGeo: TextGeometry | null = null;
  let heroTextMesh: THREE.Mesh | null = null;
  const fontLoader = new FontLoader();
  fontLoader.load('/assets/fonts/serif.typeface.json', (font) => {
    heroTextGeo = new TextGeometry('Mishelle', {
      font,
      size: 0.62,
      depth: 0.16,
      curveSegments: 10,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.017,
      bevelOffset: 0,
      bevelSegments: 4,
    });
    heroTextGeo.center();
    heroTextMesh = new THREE.Mesh(heroTextGeo, [heroTextFrontMat, heroTextSideMat]);
    heroTextGroup.add(heroTextMesh);
  });

  // -------------------------------------------------------------------------
  // 1. HERO 3D CUBE + PORTAL IRIS VORTEX GATE
  // -------------------------------------------------------------------------
  const cubeGroup = new THREE.Group();
  scene.add(cubeGroup);

  const cubeSize = 2.52;
  const chamferGeo = new RoundedBoxGeometry(cubeSize, cubeSize, cubeSize, 4, 0.092);
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x0b1326,
    metalness: 0.9,
    roughness: 0.15,
    envMap: studioEnv,
    envMapIntensity: 1.9,
    fog: false,
  });
  const innerCoreMesh = new THREE.Mesh(chamferGeo, chassisMat);
  // Used only when sealed; fades away smoothly the instant the 6 faces split open!
  innerCoreMesh.scale.setScalar(0.96);
  cubeGroup.add(innerCoreMesh);

  const faceSpan = cubeSize - 0.12;
  const seamSpan = faceSpan + 0.018;
  const photoPlaneGeo = new THREE.PlaneGeometry(faceSpan, faceSpan);
  const seamPlaneGeo = new THREE.PlaneGeometry(seamSpan, seamSpan);
  const panelBackGeo = new THREE.BoxGeometry(cubeSize - 0.02, cubeSize - 0.02, 0.11);

  const seamGlowMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.5,
    toneMapped: false,
    fog: false,
  });

  const panelEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x0b1326,
    metalness: 0.88,
    roughness: 0.18,
    envMap: studioEnv,
    envMapIntensity: 1.7,
    fog: false,
    side: THREE.DoubleSide,
  });

  const faceTransforms: Array<{pos: [number, number, number]; rot: [number, number, number]}> = [
    {pos: [1, 0, 0], rot: [0, Math.PI * 0.5, 0]},
    {pos: [-1, 0, 0], rot: [0, -Math.PI * 0.5, 0]},
    {pos: [0, 1, 0], rot: [-Math.PI * 0.5, 0, 0]},
    {pos: [0, -1, 0], rot: [Math.PI * 0.5, 0, 0]},
    {pos: [0, 0, 1], rot: [0, 0, 0]},
    {pos: [0, 0, -1], rot: [0, Math.PI, 0]},
  ];

  const cubePanels: Array<{
    group: THREE.Group;
    normal: THREE.Vector3;
    basePos: THREE.Vector3;
  }> = [];

  const faceTextures: THREE.CanvasTexture[] = [];
  const faceMaterials = faces.slice(0, 6).map((photo, idx) => {
    const initialTex = createProceduralFaceTexture(photo, maxAniso, 512, 512);
    faceTextures.push(initialTex);

    const mat = new THREE.MeshBasicMaterial({
      map: initialTex,
      toneMapped: false,
      fog: false,
      side: THREE.DoubleSide,
    });

    loadCleanPhotoTexture(photo, maxAniso, 640, 640, (loadedTex) => {
      mat.map = loadedTex;
      mat.needsUpdate = true;
      initialTex.dispose();
      faceTextures[idx] = loadedTex;
    });

    const xf = faceTransforms[idx];
    const normal = new THREE.Vector3(xf.pos[0], xf.pos[1], xf.pos[2]);
    const panelGrp = new THREE.Group();
    const baseDist = cubeSize * 0.5;
    const basePos = normal.clone().multiplyScalar(baseDist);
    panelGrp.position.copy(basePos);
    panelGrp.rotation.set(...xf.rot);

    // Solid beveled backing plate so each split panel has true 3D thickness from inside
    const backing = new THREE.Mesh(panelBackGeo, panelEdgeMat);
    backing.position.z = -0.056;
    panelGrp.add(backing);

    const seamMesh = new THREE.Mesh(seamPlaneGeo, seamGlowMat);
    seamMesh.position.z = 0.0012;
    panelGrp.add(seamMesh);

    const faceMesh = new THREE.Mesh(photoPlaneGeo, mat);
    faceMesh.position.z = 0.004;
    panelGrp.add(faceMesh);

    cubeGroup.add(panelGrp);
    cubePanels.push({group: panelGrp, normal, basePos});

    return mat;
  });

  // Grand Hinged Palace Double-Doors mounted directly on the exit face (cubePanels[3])
  // Splits the exact photo down the vertical centerline so the two halves swing open into the tunnel!
  const doorW = cubeSize * 0.5;
  const doorH = cubeSize;
  const doorGeoL = new THREE.PlaneGeometry(doorW, doorH);
  const uvL = doorGeoL.attributes.uv;
  for (let i = 0; i < uvL.count; i++) {
    uvL.setX(i, uvL.getX(i) * 0.5);
  }
  const doorGeoR = new THREE.PlaneGeometry(doorW, doorH);
  const uvR = doorGeoR.attributes.uv;
  for (let i = 0; i < uvR.count; i++) {
    uvR.setX(i, 0.5 + uvR.getX(i) * 0.5);
  }
  const doorBackGeo = new THREE.BoxGeometry(doorW, doorH, 0.055);
  const doorTrimGeo = new THREE.BoxGeometry(0.032, doorH + 0.02, 0.072);
  const doorTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd9b978,
    emissive: new THREE.Color(0x523914),
    emissiveIntensity: 0.35,
    metalness: 0.92,
    roughness: 0.22,
    envMap: studioEnv,
    transparent: true,
    opacity: 1,
  });

  const doorMatL = new THREE.MeshBasicMaterial({
    map: faceMaterials[3]?.map ?? null,
    toneMapped: false,
    fog: false,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });
  const doorMatR = new THREE.MeshBasicMaterial({
    map: faceMaterials[3]?.map ?? null,
    toneMapped: false,
    fog: false,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });

  const vaultDoorsGroup = new THREE.Group();
  vaultDoorsGroup.position.copy(cubePanels[3].basePos);
  vaultDoorsGroup.rotation.copy(cubePanels[3].group.rotation);
  vaultDoorsGroup.visible = false;

  const doorPivotL = new THREE.Group();
  doorPivotL.position.set(-doorW, 0, 0);
  const doorFaceL = new THREE.Mesh(doorGeoL, doorMatL);
  doorFaceL.position.set(doorW * 0.5, 0, 0.005);
  const doorBackL = new THREE.Mesh(doorBackGeo, panelEdgeMat);
  doorBackL.position.set(doorW * 0.5, 0, -0.028);
  const doorTrimL = new THREE.Mesh(doorTrimGeo, doorTrimMat);
  doorTrimL.position.set(doorW - 0.014, 0, -0.008);
  doorPivotL.add(doorBackL, doorTrimL, doorFaceL);

  const doorPivotR = new THREE.Group();
  doorPivotR.position.set(doorW, 0, 0);
  const doorFaceR = new THREE.Mesh(doorGeoR, doorMatR);
  doorFaceR.position.set(-doorW * 0.5, 0, 0.005);
  const doorBackR = new THREE.Mesh(doorBackGeo, panelEdgeMat);
  doorBackR.position.set(-doorW * 0.5, 0, -0.028);
  const doorTrimR = new THREE.Mesh(doorTrimGeo, doorTrimMat);
  doorTrimR.position.set(-doorW + 0.014, 0, -0.008);
  doorPivotR.add(doorBackR, doorTrimR, doorFaceR);

  vaultDoorsGroup.add(doorPivotL, doorPivotR);
  cubeGroup.add(vaultDoorsGroup);

  // Keep the cube's perimeter visible after its exit-face panel is replaced by the doors.
  const doorFrameGroup = new THREE.Group();
  doorFrameGroup.position.copy(cubePanels[3].basePos);
  doorFrameGroup.rotation.copy(cubePanels[3].group.rotation);
  const doorFrameThickness = 0.065;
  const doorFrameHorizontalGeo = new THREE.BoxGeometry(cubeSize, doorFrameThickness, 0.075);
  const doorFrameVerticalGeo = new THREE.BoxGeometry(doorFrameThickness, cubeSize, 0.075);
  const doorFrameOffset = cubeSize * 0.5 - doorFrameThickness * 0.5;
  for (const y of [-doorFrameOffset, doorFrameOffset]) {
    const rail = new THREE.Mesh(doorFrameHorizontalGeo, panelEdgeMat);
    rail.position.set(0, y, 0.04);
    doorFrameGroup.add(rail);
  }
  for (const x of [-doorFrameOffset, doorFrameOffset]) {
    const rail = new THREE.Mesh(doorFrameVerticalGeo, panelEdgeMat);
    rail.position.set(x, 0, 0.04);
    doorFrameGroup.add(rail);
  }
  doorFrameGroup.visible = false;
  cubeGroup.add(doorFrameGroup);

  // Glowing 3D Portal Iris Rings blooming when zooming through Face 6 into the tunnel
  const portalIrisGroup = new THREE.Group();
  portalIrisGroup.position.set(0, 0, -2.5);
  scene.add(portalIrisGroup);

  const portalRingGeoA = new THREE.TorusGeometry(2.1, 0.032, 12, 72);
  const portalRingGeoB = new THREE.TorusGeometry(1.5, 0.022, 10, 64);
  const portalRingMatA = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0,
    toneMapped: false,
    fog: false,
  });
  const portalRingMatB = new THREE.MeshBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: 0,
    toneMapped: false,
    fog: false,
  });
  const portalRingA = new THREE.Mesh(portalRingGeoA, portalRingMatA);
  const portalRingB = new THREE.Mesh(portalRingGeoB, portalRingMatB);
  portalIrisGroup.add(portalRingA, portalRingB);

  // -------------------------------------------------------------------------
  // 2. SLEEK 3D STAGE HORIZON HALO & GROUNDING SHADOW
  // -------------------------------------------------------------------------
  const stageHaloGroup = new THREE.Group();
  scene.add(stageHaloGroup);

  const shadowTex = createRadialGlowTexture(
    'rgba(12, 20, 44, 0.22)',
    'rgba(37, 99, 235, 0.10)',
    'rgba(220, 232, 255, 0)',
  );
  const shadowDiscGeo = new THREE.PlaneGeometry(5.4, 5.4);
  const shadowDiscMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    fog: false,
  });
  const shadowDisc = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
  shadowDisc.rotation.x = -Math.PI * 0.5;
  stageHaloGroup.add(shadowDisc);

  const haloOuterGeo = new THREE.TorusGeometry(1.88, 0.013, 12, 84);
  const haloOuterMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    metalness: 0.88,
    roughness: 0.18,
    envMap: studioEnv,
    envMapIntensity: 1.6,
    transparent: true,
    opacity: 0.85,
    fog: false,
  });
  const haloOuter = new THREE.Mesh(haloOuterGeo, haloOuterMat);
  haloOuter.rotation.x = Math.PI * 0.5;
  stageHaloGroup.add(haloOuter);

  const haloInnerGeo = new THREE.TorusGeometry(1.44, 0.008, 10, 72);
  const haloInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe11d48,
    transparent: true,
    opacity: 0.6,
    toneMapped: false,
    fog: false,
  });
  const haloInner = new THREE.Mesh(haloInnerGeo, haloInnerMat);
  haloInner.rotation.x = Math.PI * 0.5;
  stageHaloGroup.add(haloInner);

  const haloRippleGeo = new THREE.TorusGeometry(1.94, 0.01, 10, 84);
  const haloRippleMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.5,
    toneMapped: false,
    fog: false,
  });
  const haloRipple = new THREE.Mesh(haloRippleGeo, haloRippleMat);
  haloRipple.rotation.x = Math.PI * 0.5;
  stageHaloGroup.add(haloRipple);

  // -------------------------------------------------------------------------
  // 3. WINDING CURVED 3D TUNNEL + 3D GALLERY PORTRAITS WITH 3D PLAQUES
  // -------------------------------------------------------------------------
  const tunnelGroup = new THREE.Group();
  scene.add(tunnelGroup);

  const tunnelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -1.1),
    new THREE.Vector3(-2.4, 0.75, -17),
    new THREE.Vector3(-4.4, -0.7, -33),
    new THREE.Vector3(-0.6, -1.55, -49),
    new THREE.Vector3(4.3, 0.65, -65),
    new THREE.Vector3(4.9, 1.65, -81),
    new THREE.Vector3(1.1, 0.55, -97),
    new THREE.Vector3(0.0, 0.08, -114),
    new THREE.Vector3(0, 0, -128),
  ]);

  // Real matte architectural tunnel walls: moody dark slate -> warm amber light pools around the hanging bulbs
  const pipeShellUniforms = {
    uTime: {value: 0},
    uBeat: {value: 0},
    uOpacity: {value: 0},
    uLight1: {value: 0.44},
    uLight2: {value: 0.62},
    uLight3: {value: 0.79},
  };
  const pipeShellGeo = new THREE.TubeGeometry(tunnelCurve, 180, 3.22, 30, false);

  // -------------------------------------------------------------------------
  // HEAVY OPAQUE ARCHITECTURAL CATHEDRAL VAULT EXIT DOORS (at exact tunnel mouth z=-128)
  // Zero transparency, zero gaps, full depth occlusion until they physically swing open!
  // -------------------------------------------------------------------------
  const createVaultDoorMaps = (isRight: boolean) => {
    const w = 512;
    const h = 1024;
    const colC = document.createElement('canvas');
    colC.width = w;
    colC.height = h;
    const cCtx = colC.getContext('2d')!;

    const bmpC = document.createElement('canvas');
    bmpC.width = w;
    bmpC.height = h;
    const bCtx = bmpC.getContext('2d')!;

    // Deep hand-rubbed ebony walnut base
    const baseG = cCtx.createLinearGradient(0, 0, w, 0);
    baseG.addColorStop(0, '#140e0e');
    baseG.addColorStop(0.5, '#261816');
    baseG.addColorStop(1, '#120b0b');
    cCtx.fillStyle = baseG;
    cCtx.fillRect(0, 0, w, h);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, w, h);

    // Rich vertical timber planks & fine wood grain
    for (let i = 0; i < 6; i++) {
      const px = (i / 6) * w;
      const pw = w / 6;
      const tone = i % 2 === 0 ? 'rgba(255, 224, 196, 0.035)' : 'rgba(0, 0, 0, 0.16)';
      cCtx.fillStyle = tone;
      cCtx.fillRect(px, 0, pw, h);
      cCtx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      cCtx.fillRect(px, 0, 3, h);
      bCtx.fillStyle = '#202020';
      bCtx.fillRect(px, 0, 4, h);
      for (let g = 0; g < 18; g++) {
        const gx = px + 6 + (g / 18) * (pw - 10);
        cCtx.strokeStyle = g % 3 === 0 ? 'rgba(84, 52, 36, 0.24)' : 'rgba(10, 6, 6, 0.22)';
        cCtx.lineWidth = 1.5;
        cCtx.beginPath();
        cCtx.moveTo(gx, 0);
        cCtx.bezierCurveTo(
          gx + Math.sin(g * 1.9 + i) * 7,
          h * 0.35,
          gx - Math.cos(g * 1.3 + i) * 7,
          h * 0.68,
          gx,
          h,
        );
        cCtx.stroke();
      }
    }

    // Recessed molded coffer panels (top & bottom)
    const drawCoffer = (rx: number, ry: number, rw: number, rh: number) => {
      cCtx.strokeStyle = '#090606';
      cCtx.lineWidth = 14;
      cCtx.strokeRect(rx, ry, rw, rh);
      cCtx.strokeStyle = '#b98f46';
      cCtx.lineWidth = 4;
      cCtx.strokeRect(rx + 12, ry + 12, rw - 24, rh - 24);
      cCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      cCtx.fillRect(rx + 18, ry + 18, rw - 36, rh - 36);
      cCtx.strokeStyle = 'rgba(232, 198, 122, 0.38)';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(rx + 36, ry + 36, rw - 72, rh - 72);

      bCtx.strokeStyle = '#383838';
      bCtx.lineWidth = 18;
      bCtx.strokeRect(rx, ry, rw, rh);
      bCtx.fillStyle = '#5a5a5a';
      bCtx.fillRect(rx + 16, ry + 16, rw - 32, rh - 32);
      bCtx.fillStyle = '#9a9a9a';
      bCtx.fillRect(rx + 34, ry + 34, rw - 68, rh - 68);
    };
    drawCoffer(54, 150, w - 108, 300);
    drawCoffer(54, 540, w - 108, 360);

    // Horizontal cast-bronze strapping bars with gleaming dome rivets
    const strapYs = [120, 488, 930];
    for (const sy of strapYs) {
      const sg = cCtx.createLinearGradient(0, sy, 0, sy + 36);
      sg.addColorStop(0, '#4c381a');
      sg.addColorStop(0.45, '#b68c44');
      sg.addColorStop(1, '#30220f');
      cCtx.fillStyle = sg;
      cCtx.fillRect(0, sy, w, 34);
      cCtx.fillStyle = 'rgba(0,0,0,0.45)';
      cCtx.fillRect(0, sy + 34, w, 6);

      bCtx.fillStyle = '#d4d4d4';
      bCtx.fillRect(0, sy, w, 34);

      for (let r = 0; r < 7; r++) {
        const rx = 38 + r * 72;
        const ry = sy + 17;
        const rg = cCtx.createRadialGradient(rx - 2, ry - 2, 1, rx, ry, 8);
        rg.addColorStop(0, '#f5d996');
        rg.addColorStop(0.65, '#8c6629');
        rg.addColorStop(1, '#2a1c0a');
        cCtx.fillStyle = rg;
        cCtx.beginPath();
        cCtx.arc(rx, ry, 7.5, 0, Math.PI * 2);
        cCtx.fill();

        bCtx.fillStyle = '#ffffff';
        bCtx.beginPath();
        bCtx.arc(rx, ry, 7.5, 0, Math.PI * 2);
        bCtx.fill();
      }
    }

    // Thick antique-bronze perimeter edge molding
    cCtx.strokeStyle = '#9e7736';
    cCtx.lineWidth = 18;
    cCtx.strokeRect(9, 9, w - 18, h - 18);

    // Centered ornate half-medallion seal (aligns straight across the center seam when closed!)
    const medX = isRight ? 0 : w;
    const medY = 505;
    cCtx.save();
    cCtx.beginPath();
    cCtx.arc(medX, medY, 118, 0, Math.PI * 2);
    const mg = cCtx.createRadialGradient(medX, medY, 14, medX, medY, 118);
    mg.addColorStop(0, '#f0ce82');
    mg.addColorStop(0.55, '#a2742f');
    mg.addColorStop(1, '#3b260c');
    cCtx.fillStyle = mg;
    cCtx.fill();
    cCtx.lineWidth = 6;
    cCtx.strokeStyle = '#251707';
    cCtx.stroke();

    // Inner compass rays carved onto the bronze seal
    cCtx.strokeStyle = '#3b240b';
    cCtx.lineWidth = 4;
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      cCtx.beginPath();
      cCtx.moveTo(medX + Math.cos(ang) * 34, medY + Math.sin(ang) * 34);
      cCtx.lineTo(medX + Math.cos(ang) * 102, medY + Math.sin(ang) * 102);
      cCtx.stroke();
    }
    cCtx.restore();

    bCtx.fillStyle = '#ececec';
    bCtx.beginPath();
    bCtx.arc(medX, medY, 118, 0, Math.PI * 2);
    bCtx.fill();

    const map = new THREE.CanvasTexture(colC);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = maxAniso;
    const bumpMap = new THREE.CanvasTexture(bmpC);
    bumpMap.anisotropy = maxAniso;
    return {map, bumpMap};
  };

  const endPos = tunnelCurve.getPointAt(1);
  const endTan = tunnelCurve.getTangentAt(1);
  const exitDoorGroup = new THREE.Group();
  exitDoorGroup.position.copy(endPos);
  exitDoorGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), endTan);
  tunnelGroup.add(exitDoorGroup);

  // Solid arched stone vault bulkhead — outer radius 4.8 completely swallows the 3.22 tunnel walls
  const archW = 1.92; // half width -> 3.84m wide doorway
  const archSpringY = 0.55;
  const archBotY = -2.25;
  const bulkheadShape = new THREE.Shape();
  bulkheadShape.absarc(0, 0, 4.9, 0, Math.PI * 2, false);
  const archHole = new THREE.Path();
  archHole.moveTo(-archW, archBotY);
  archHole.lineTo(archW, archBotY);
  archHole.lineTo(archW, archSpringY);
  archHole.absarc(0, archSpringY, archW, 0, Math.PI, false);
  archHole.lineTo(-archW, archBotY);
  bulkheadShape.holes.push(archHole);

  const exitBulkheadGeo = new THREE.ExtrudeGeometry(bulkheadShape, {
    depth: 0.9,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 32,
  });
  exitBulkheadGeo.translate(0, 0, -0.45);
  const exitBulkheadMat = new THREE.MeshStandardMaterial({
    color: 0x16151c,
    roughness: 0.88,
    metalness: 0.14,
    envMap: studioEnv,
    envMapIntensity: 0.55,
    transparent: false,
    depthWrite: true,
  });
  const exitBulkheadMesh = new THREE.Mesh(exitBulkheadGeo, exitBulkheadMat);
  exitDoorGroup.add(exitBulkheadMesh);

  // Raised antique-bronze & carved stone archivolt ring framing the cathedral doorway
  const archivoltShape = new THREE.Shape();
  archivoltShape.moveTo(-(archW + 0.28), archBotY - 0.1);
  archivoltShape.lineTo(archW + 0.28, archBotY - 0.1);
  archivoltShape.lineTo(archW + 0.28, archSpringY);
  archivoltShape.absarc(0, archSpringY, archW + 0.28, 0, Math.PI, false);
  archivoltShape.closePath();
  const archivoltHole = new THREE.Path();
  archivoltHole.moveTo(-archW, archBotY - 0.1);
  archivoltHole.lineTo(archW, archBotY - 0.1);
  archivoltHole.lineTo(archW, archSpringY);
  archivoltHole.absarc(0, archSpringY, archW, 0, Math.PI, false);
  archivoltHole.closePath();
  archivoltShape.holes.push(archivoltHole);

  const exitArchivoltGeo = new THREE.ExtrudeGeometry(archivoltShape, {
    depth: 0.52,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 32,
  });
  exitArchivoltGeo.translate(0, 0, -0.14);
  const exitBrassMat = new THREE.MeshStandardMaterial({
    color: 0xcfa452,
    roughness: 0.3,
    metalness: 0.88,
    emissive: 0x2b1c06,
    emissiveIntensity: 0.28,
    envMap: studioEnv,
    envMapIntensity: 1.4,
    transparent: false,
    depthWrite: true,
  });
  const exitArchivoltMesh = new THREE.Mesh(exitArchivoltGeo, exitBrassMat);
  exitDoorGroup.add(exitArchivoltMesh);

  // Heavy bronze keystone crowning the top of the arch + flanking stone pilasters + threshold sill
  const exitKeystoneGeo = new THREE.BoxGeometry(0.42, 0.52, 0.64);
  const exitKeystone = new THREE.Mesh(exitKeystoneGeo, exitBrassMat);
  exitKeystone.position.set(0, archSpringY + archW + 0.12, 0.08);
  exitDoorGroup.add(exitKeystone);

  const exitSillGeo = new THREE.BoxGeometry(archW * 2 + 0.72, 0.26, 1.05);
  const exitSill = new THREE.Mesh(exitSillGeo, exitBrassMat);
  exitSill.position.set(0, archBotY - 0.08, 0.06);
  exitDoorGroup.add(exitSill);

  const exitDoorLTextures = createVaultDoorMaps(false);
  const exitDoorRTextures = createVaultDoorMaps(true);

  const makeLeafShape = (isRight: boolean) => {
    const s = new THREE.Shape();
    const h = archSpringY - archBotY;
    if (!isRight) {
      // Hinged at local (0, 0) = (-archW, archBotY); extends +X to center archW
      s.moveTo(0, 0);
      s.lineTo(archW + 0.015, 0);
      s.lineTo(archW + 0.015, h + archW);
      s.absarc(archW, h, archW, Math.PI * 0.5, Math.PI, false);
      s.closePath();
    } else {
      // Hinged at local (0, 0) = (+archW, archBotY); extends -X to center -archW
      s.moveTo(0, 0);
      s.lineTo(-(archW + 0.015), 0);
      s.lineTo(-(archW + 0.015), h + archW);
      s.absarc(-archW, h, archW, Math.PI * 0.5, 0, true);
      s.closePath();
    }
    return s;
  };

  const normalizeDoorUvs = (geo: THREE.ExtrudeGeometry, isRight: boolean) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const totalH = archSpringY + archW - archBotY;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const u = isRight ? (px + archW) / archW : px / archW;
      const v = py / totalH;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
  };

  const exitLeafGeoL = new THREE.ExtrudeGeometry(makeLeafShape(false), {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 28,
  });
  exitLeafGeoL.translate(0, 0, -0.14);
  normalizeDoorUvs(exitLeafGeoL, false);

  const exitLeafGeoR = new THREE.ExtrudeGeometry(makeLeafShape(true), {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 28,
  });
  exitLeafGeoR.translate(0, 0, -0.14);
  normalizeDoorUvs(exitLeafGeoR, true);

  const exitDoorMatL = new THREE.MeshStandardMaterial({
    map: exitDoorLTextures.map,
    bumpMap: exitDoorLTextures.bumpMap,
    bumpScale: 0.055,
    roughness: 0.52,
    metalness: 0.26,
    envMap: studioEnv,
    envMapIntensity: 0.95,
    transparent: false,
    depthWrite: true,
  });
  const exitDoorMatR = new THREE.MeshStandardMaterial({
    map: exitDoorRTextures.map,
    bumpMap: exitDoorRTextures.bumpMap,
    bumpScale: 0.055,
    roughness: 0.52,
    metalness: 0.26,
    envMap: studioEnv,
    envMapIntensity: 0.95,
    transparent: false,
    depthWrite: true,
  });

  const exitHandleGeo = new THREE.TorusGeometry(0.16, 0.028, 10, 24);
  const exitEscutcheonGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 16);
  exitEscutcheonGeo.rotateX(Math.PI * 0.5);
  const exitHingeGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.42, 12);
  const exitAstragalGeo = new THREE.BoxGeometry(0.1, archSpringY + archW - archBotY - 0.06, 0.06);

  const exitDoorPivotL = new THREE.Group();
  exitDoorPivotL.position.set(-archW, archBotY, 0);
  const exitLeafL = new THREE.Mesh(exitLeafGeoL, exitDoorMatL);
  const exitEscL = new THREE.Mesh(exitEscutcheonGeo, exitBrassMat);
  exitEscL.position.set(archW - 0.28, 2.05, 0.17);
  const exitRingL = new THREE.Mesh(exitHandleGeo, exitBrassMat);
  exitRingL.position.set(archW - 0.28, 1.9, 0.21);
  const exitHingeL1 = new THREE.Mesh(exitHingeGeo, exitBrassMat);
  exitHingeL1.position.set(0.02, 0.72, 0.18);
  const exitHingeL2 = new THREE.Mesh(exitHingeGeo, exitBrassMat);
  exitHingeL2.position.set(0.02, 2.52, 0.18);
  exitDoorPivotL.add(exitLeafL, exitEscL, exitRingL, exitHingeL1, exitHingeL2);
  exitDoorGroup.add(exitDoorPivotL);

  const exitDoorPivotR = new THREE.Group();
  exitDoorPivotR.position.set(archW, archBotY, 0);
  const exitLeafR = new THREE.Mesh(exitLeafGeoR, exitDoorMatR);
  const exitEscR = new THREE.Mesh(exitEscutcheonGeo, exitBrassMat);
  exitEscR.position.set(-(archW - 0.28), 2.05, 0.17);
  const exitRingR = new THREE.Mesh(exitHandleGeo, exitBrassMat);
  exitRingR.position.set(-(archW - 0.28), 1.9, 0.21);
  const exitHingeR1 = new THREE.Mesh(exitHingeGeo, exitBrassMat);
  exitHingeR1.position.set(-0.02, 0.72, 0.18);
  const exitHingeR2 = new THREE.Mesh(exitHingeGeo, exitBrassMat);
  exitHingeR2.position.set(-0.02, 2.52, 0.18);
  // Solid overlapping bronze astragal bar sealing the vertical center seam with ZERO light leak!
  const exitAstragal = new THREE.Mesh(exitAstragalGeo, exitBrassMat);
  exitAstragal.position.set(-archW, (archSpringY + archW - archBotY) * 0.5, 0.17);
  exitDoorPivotR.add(exitLeafR, exitEscR, exitRingR, exitHingeR1, exitHingeR2, exitAstragal);
  exitDoorGroup.add(exitDoorPivotR);

  // Warm architectural sconce light directly illuminating the carved walnut & bronze exit doors
  const exitDoorLight = new THREE.PointLight(0xffcf94, 22, 18, 1.35);
  exitDoorLight.position.set(0, 1.15, 3.6);
  exitDoorGroup.add(exitDoorLight);

  // 100% OPAQUE architectural tunnel walls — zero see-through sides, writes cleanly to depth buffer!
  const pipeShellMat = new THREE.ShaderMaterial({
    uniforms: pipeShellUniforms,
    side: THREE.BackSide,
    transparent: false,
    depthWrite: true,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vVert;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vVert = -normal.y;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBeat;
      uniform float uOpacity;
      uniform float uLight1;
      uniform float uLight2;
      uniform float uLight3;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vVert;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float u = vUv.x;
        float v = vUv.y;

        // Subtle architectural masonry courses & plaster micro-grain
        float brickRow = floor(u * 64.0);
        float course = abs(fract(u * 64.0) - 0.5);
        float seam = abs(fract(v * 14.0 + mod(brickRow, 2.0) * 0.5) - 0.5);
        float mortar = smoothstep(0.028, 0.0, min(course, seam));
        float grain = (hash21(vec2(floor(u * 260.0), floor(v * 90.0))) - 0.5) * 0.032;

        // Structural arch shadow ribs framing every bay
        float archRib = smoothstep(0.06, 0.0, abs(fract(u * 18.0) - 0.5));

        // Base solid dark matte charcoal-slate wall (zero transparency!)
        vec3 darkWall = vec3(0.034, 0.038, 0.056) + grain;
        darkWall *= 1.0 - mortar * 0.30;
        darkWall += vec3(0.015, 0.017, 0.026) * archRib;

        // True floor/ceiling orientation aligned directly with hanging bulbs
        float floorMask = smoothstep(-0.12, -0.85, vVert);
        float ceilMask = smoothstep(0.08, 0.88, vVert);

        // Warm Edison bulb light pools illuminating the real masonry walls
        float d1 = abs(u - uLight1);
        float d2 = abs(u - uLight2);
        float d3 = abs(u - uLight3);
        float dExit = abs(u - 0.96);
        float pulse = 0.94 + 0.06 * sin(uTime * 1.15) + uBeat * 0.04;
        float pool1 = exp(-d1 * d1 * 130.0) * 0.95;
        float pool2 = exp(-d2 * d2 * 105.0) * 1.15;
        float pool3 = exp(-d3 * d3 * 120.0) * 0.92;
        float poolExit = exp(-dExit * dExit * 95.0) * 0.72;
        float lightPool = clamp((pool1 + pool2 + pool3 + poolExit) * pulse, 0.0, 1.4);

        // Warm ceiling bounce directly above each hanging bulb + gentle floor pool
        float bulbWrap = 0.55 + 0.35 * ceilMask + 0.28 * floorMask;
        vec3 warmStone = vec3(0.56, 0.38, 0.20) * (1.0 - mortar * 0.34 + grain * 2.0);
        vec3 warmHighlight = vec3(0.95, 0.76, 0.44);

        vec3 col = darkWall;
        col += warmStone * lightPool * bulbWrap * 0.8;
        col += warmHighlight * pow(lightPool, 2.2) * (0.14 + 0.24 * ceilMask);
        col += vec3(0.08, 0.055, 0.032) * archRib * lightPool;

        // Subtle solid visibility inside the dark first stretch so walls always feel heavy & real
        float subtleDarkWall = smoothstep(0.0, 0.32, u) * 0.028;
        col += vec3(0.09, 0.11, 0.18) * (0.28 + 0.45 * floorMask) * (1.0 - smoothstep(0.32, 0.52, u)) * (0.4 + subtleDarkWall * 12.0);

        // Fully opaque masonry wall right up to the arched exit doors — zero bleed-through!
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const pipeShellMesh = new THREE.Mesh(pipeShellGeo, pipeShellMat);
  pipeShellMesh.frustumCulled = false;
  tunnelGroup.add(pipeShellMesh);

  // Two whisper-thin brushed-bronze wall trim rails running along the lower sides
  const spiralSamples = 160;
  const frenet = tunnelCurve.computeFrenetFrames(spiralSamples, false);
  const railPtsL: THREE.Vector3[] = [];
  const railPtsR: THREE.Vector3[] = [];
  const _tmpV = new THREE.Vector3();
  const _railTan = new THREE.Vector3();
  const _railLat = new THREE.Vector3();
  const _railUp = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= spiralSamples; i++) {
    const t = i / spiralSamples;
    const pt = tunnelCurve.getPointAt(t);
    tunnelCurve.getTangentAt(t, _railTan);
    _railLat.crossVectors(_railTan, _railUp).normalize();
    railPtsL.push(pt.clone().addScaledVector(_railLat, -2.92).addScaledVector(_railUp, -0.82));
    railPtsR.push(pt.clone().addScaledVector(_railLat, 2.92).addScaledVector(_railUp, -0.82));
  }
  // Keep frenet referenced cleanly for arch spacing
  void frenet;

  const railCurveL = new THREE.CatmullRomCurve3(railPtsL);
  const railCurveR = new THREE.CatmullRomCurve3(railPtsR);
  const tubeGeoA = new THREE.TubeGeometry(railCurveL, 160, 0.022, 8, false);
  const tubeGeoB = new THREE.TubeGeometry(railCurveR, 160, 0.022, 8, false);
  const tubeMatA = new THREE.MeshStandardMaterial({
    color: 0x8a6d4b,
    emissive: new THREE.Color(0x3a2612),
    emissiveIntensity: 0.28,
    metalness: 0.8,
    roughness: 0.36,
    transparent: true,
    opacity: 0.65,
  });
  const tubeMatB = new THREE.MeshStandardMaterial({
    color: 0x8a6d4b,
    emissive: new THREE.Color(0x3a2612),
    emissiveIntensity: 0.28,
    metalness: 0.8,
    roughness: 0.36,
    transparent: true,
    opacity: 0.65,
  });
  tunnelGroup.add(new THREE.Mesh(tubeGeoA, tubeMatA));
  tunnelGroup.add(new THREE.Mesh(tubeGeoB, tubeMatB));

  // Refined dark brushed-pewter/bronze architectural arches framing the curved walls
  const gateCount = 18;
  const gateGeo = new THREE.TorusGeometry(3.08, 0.042, 10, 48);
  const gateMat = new THREE.MeshStandardMaterial({
    color: 0x262936,
    emissive: new THREE.Color(0x18151d),
    emissiveIntensity: 0.25,
    metalness: 0.72,
    roughness: 0.42,
    envMap: studioEnv,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: 0.78,
  });
  const gatesMesh = new THREE.InstancedMesh(gateGeo, gateMat, gateCount);
  gatesMesh.frustumCulled = false;
  tunnelGroup.add(gatesMesh);

  // 3 Physical Hanging Warm Edison Light Bulbs illuminating the second half of the tunnel
  const bulbStations = [0.44, 0.62, 0.79];
  const cordGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.48, 8);
  const cordMat = new THREE.MeshBasicMaterial({color: 0x1b191d});
  const socketGeo = new THREE.CylinderGeometry(0.065, 0.088, 0.16, 16);
  const socketMat = new THREE.MeshStandardMaterial({
    color: 0xc29855,
    metalness: 0.92,
    roughness: 0.26,
    envMap: studioEnv,
  });
  const bulbGlassGeo = new THREE.SphereGeometry(0.16, 20, 20);
  const bulbGlassMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    transparent: true,
    opacity: 0.94,
    toneMapped: false,
  });
  const bulbHaloTex = createRadialGlowTexture(
    'rgba(255, 224, 140, 0.62)',
    'rgba(251, 168, 72, 0.22)',
    'rgba(0, 0, 0, 0)',
  );
  const bulbHaloMat = new THREE.SpriteMaterial({
    map: bulbHaloTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.72,
  });

  const bulbHalos: THREE.Sprite[] = [];
  const bulbLights: THREE.PointLight[] = [];
  bulbStations.forEach((bt, idx) => {
    const center = tunnelCurve.getPointAt(bt);
    const fixture = new THREE.Group();
    fixture.position.set(center.x, center.y + 3.05, center.z);

    const cord = new THREE.Mesh(cordGeo, cordMat);
    cord.position.y = -0.74;
    fixture.add(cord);

    const socket = new THREE.Mesh(socketGeo, socketMat);
    socket.position.y = -1.5;
    fixture.add(socket);

    const bulb = new THREE.Mesh(bulbGlassGeo, bulbGlassMat);
    bulb.scale.set(0.92, 1.24, 0.92);
    bulb.position.y = -1.72;
    fixture.add(bulb);

    const halo = new THREE.Sprite(bulbHaloMat);
    halo.position.y = -1.72;
    halo.scale.set(2.4, 2.4, 1);
    fixture.add(halo);
    bulbHalos.push(halo);

    if (idx === 0 || idx === 1) {
      const pLight = new THREE.PointLight(0xffcf78, 18, 22, 1.4);
      pLight.position.y = -1.85;
      fixture.add(pLight);
      bulbLights.push(pLight);
    }

    tunnelGroup.add(fixture);
  });

  // Subtle floating warm golden dust motes concentrated softly near the lit bulb zone
  const starCount = 110;
  const starGeo = new THREE.OctahedronGeometry(0.028, 0);
  const starMat = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.72});
  const starsMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starsMesh.frustumCulled = false;

  const starSeeds = Array.from({length: starCount}, (_, i) => {
    const t = 0.3 + (i / starCount) * 0.62;
    const center = tunnelCurve.getPointAt(t);
    const angle = i * 2.39996;
    const dist = 0.6 + (i % 5) * 0.44;
    return {
      x: center.x + Math.cos(angle) * dist,
      y: center.y + Math.sin(angle) * dist * 0.75,
      z: center.z,
      phase: i * 0.67,
      scale: 0.55 + (i % 4) * 0.25,
    };
  });

  const starColors = [
    new THREE.Color('#fde68a'),
    new THREE.Color('#fef3c7'),
    new THREE.Color('#fbbf24'),
    new THREE.Color('#f8d5b8'),
  ];
  for (let i = 0; i < starCount; i++) {
    starsMesh.setColorAt(i, starColors[i % starColors.length]);
  }
  if (starsMesh.instanceColor) starsMesh.instanceColor.needsUpdate = true;
  tunnelGroup.add(starsMesh);

  interface GallerySculpture3D {
    ceilingPivot: THREE.Group;
    frameRig: THREE.Group;
    frameCenter: THREE.Vector3;
    frontPhoto: THREE.Mesh;
    backBoard: THREE.Mesh;
    currentYaw: number;
    yawVel: number;
    t: number;
    lateral: number;
    vertical: number;
  }

  const gPhotoGeo = new THREE.PlaneGeometry(1.76, 2.2);
  const gPlaqueGeo = new THREE.PlaneGeometry(1.42, 0.36);
  const gSlabGeo = new RoundedBoxGeometry(1.9, 2.34, 0.085, 3, 0.04);

  // Braided twine/linen drop cord + fine V-cords anchored straight into the ceiling rosette & frame D-rings
  const cordTex = createBraidedCordTexture(maxAniso);
  const vCordTex = cordTex.clone();
  vCordTex.needsUpdate = true;
  vCordTex.repeat.set(1, 6);

  const gCordMat = new THREE.MeshStandardMaterial({
    map: cordTex,
    color: 0xd9bf96,
    roughness: 0.88,
    metalness: 0.08,
    fog: false,
  });
  const gVCordMat = new THREE.MeshStandardMaterial({
    map: vCordTex,
    color: 0xd9bf96,
    roughness: 0.88,
    metalness: 0.08,
    fog: false,
  });

  const gAnchorPlateGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.028, 20);
  const gAnchorCollarGeo = new THREE.CylinderGeometry(0.05, 0.075, 0.036, 16);
  const gAnchorStemGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.06, 10);
  const gAnchorLoopGeo = new THREE.TorusGeometry(0.038, 0.008, 8, 18);
  const gSwivelBeadGeo = new THREE.SphereGeometry(0.028, 12, 10);
  const gSpreaderRingGeo = new THREE.TorusGeometry(0.03, 0.007, 8, 16);
  const gDRingGeo = new THREE.TorusGeometry(0.032, 0.007, 8, 16);
  const gDRingMountGeo = new THREE.BoxGeometry(0.075, 0.045, 0.098);
  const gVCordUnitGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 1, 8);
  const gMainCordUnitGeo = new THREE.CylinderGeometry(0.0072, 0.0072, 1, 10);

  const gAnchorMat = new THREE.MeshStandardMaterial({
    color: 0xb08a54,
    roughness: 0.34,
    metalness: 0.82,
    envMap: studioEnv,
    envMapIntensity: 1.5,
    emissive: 0x221608,
    fog: false,
  });
  const gSlabMat = new THREE.MeshStandardMaterial({
    color: 0x101521,
    metalness: 0.86,
    roughness: 0.22,
    envMap: studioEnv,
    envMapIntensity: 1.75,
    fog: false,
  });

  const gPhotoTextures: THREE.CanvasTexture[] = [];
  const gPhotoMaterials: THREE.MeshBasicMaterial[] = [];
  const gBackTextures: THREE.CanvasTexture[] = [];
  const gBackMaterials: THREE.MeshBasicMaterial[] = [];
  const gPlaqueTextures: THREE.CanvasTexture[] = [];
  const gPlaqueMaterials: THREE.MeshBasicMaterial[] = [];
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _upVec = new THREE.Vector3(0, 1, 0);
  const _vCordAStart = new THREE.Vector3();
  const _vCordEnd = new THREE.Vector3();
  const _vCordDir = new THREE.Vector3();
  const _lookFlat = new THREE.Vector3();

  // Keep every hanging portrait clear of the camera's central path while alternating sides.
  const tunnelSlots: Array<{t: number; lateral: number; vertical: number}> = [
    {t: 0.28, lateral: -1.8, vertical: -0.04},
    {t: 0.52, lateral: 1.8, vertical: -0.02},
    {t: 0.7, lateral: -1.8, vertical: 0.0},
    {t: 0.87, lateral: 1.8, vertical: -0.02},
  ];
  const galleryNarrow = width0 / Math.max(1, height0) < 0.9;

  const gallerySculptures: GallerySculpture3D[] = galleryPhotos.slice(0, 4).map((photo, idx) => {
    const slot = tunnelSlots[idx] ?? {
      t: 0.28 + idx * 0.19,
      lateral: 0,
      vertical: -0.02,
    };
    const {t, vertical} = slot;
    const lateral = idx === 2 && galleryNarrow ? -0.8 : slot.lateral;

    const frameCenter = tunnelCurve.getPointAt(t);
    const anchorTangent = tunnelCurve.getTangentAt(t);
    const anchorLateral = new THREE.Vector3()
      .crossVectors(anchorTangent, _upVec)
      .normalize();
    frameCenter.addScaledVector(anchorLateral, lateral);
    frameCenter.y += vertical;

    // Exact point on the curved inner tunnel ceiling directly above the portrait
    const ceilingHeightOffset = Math.sqrt(Math.max(0.5, 3.22 * 3.22 - lateral * lateral));
    const anchorPoint = tunnelCurve.getPointAt(t);
    anchorPoint.addScaledVector(anchorLateral, lateral);
    anchorPoint.y += ceilingHeightOffset - 0.01;

    // 1. Fixed 4-part forged brass ceiling anchor rosette flush with the arch
    const ceilingAnchor = new THREE.Group();
    ceilingAnchor.position.copy(anchorPoint);
    // Orient rosette slightly along the arch inward normal so plate sits flush into masonry
    const radialNormal = new THREE.Vector3()
      .addScaledVector(anchorLateral, -lateral)
      .addScaledVector(_upVec, -ceilingHeightOffset)
      .normalize();
    ceilingAnchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), radialNormal);

    const anchorPlate = new THREE.Mesh(gAnchorPlateGeo, gAnchorMat);
    anchorPlate.position.y = -0.012;
    const anchorCollar = new THREE.Mesh(gAnchorCollarGeo, gAnchorMat);
    anchorCollar.position.y = -0.036;
    const anchorStem = new THREE.Mesh(gAnchorStemGeo, gAnchorMat);
    anchorStem.position.y = -0.068;
    const anchorLoop = new THREE.Mesh(gAnchorLoopGeo, gAnchorMat);
    anchorLoop.rotation.y = Math.PI * 0.5;
    anchorLoop.position.y = -0.11;
    ceilingAnchor.add(anchorPlate, anchorCollar, anchorStem, anchorLoop);
    tunnelGroup.add(ceilingAnchor);

    // 2. Real ceiling-pivoted pendulum rig (swings naturally around the brass ceiling eyelet!)
    const ceilingPivot = new THREE.Group();
    ceilingPivot.position.set(anchorPoint.x, anchorPoint.y - 0.11, anchorPoint.z);
    tunnelGroup.add(ceilingPivot);

    const dropTotal = Math.max(1.2, ceilingPivot.position.y - frameCenter.y);
    const frameHalfH = 1.17;
    const spreaderDrop = Math.max(0.45, dropTotal - frameHalfH - 0.42);

    // Upper taut vertical braided drop cord from ceiling swivel eyelet straight down to brass spreader bead
    const upperCord = new THREE.Mesh(gMainCordUnitGeo, gCordMat);
    upperCord.scale.set(1, spreaderDrop, 1);
    upperCord.position.y = -spreaderDrop * 0.5;
    ceilingPivot.add(upperCord);

    const swivelBead = new THREE.Mesh(gSwivelBeadGeo, gAnchorMat);
    swivelBead.position.y = -spreaderDrop;
    ceilingPivot.add(swivelBead);

    // 3. Swivel-mounted frame assembly (turns smoothly on Y right beneath the swivel bead!)
    const frameRig = new THREE.Group();
    frameRig.position.y = -spreaderDrop;
    ceilingPivot.add(frameRig);

    const spreaderRing = new THREE.Mesh(gSpreaderRingGeo, gAnchorMat);
    spreaderRing.position.y = -0.025;
    frameRig.add(spreaderRing);

    const frameOffsetY = -(dropTotal - spreaderDrop);
    const frameTopY = frameOffsetY + frameHalfH;

    // Two taut fine V-cords from the brass spreader ring to the two real frame top D-rings
    const shoulderX = 0.58;
    for (const side of [-1, 1]) {
      const mount = new THREE.Mesh(gDRingMountGeo, gAnchorMat);
      mount.position.set(side * shoulderX, frameTopY - 0.01, 0);
      frameRig.add(mount);

      const dRing = new THREE.Mesh(gDRingGeo, gAnchorMat);
      dRing.position.set(side * shoulderX, frameTopY + 0.028, 0);
      frameRig.add(dRing);

      _vCordAStart.set(0, -0.032, 0);
      _vCordEnd.set(side * shoulderX, frameTopY + 0.028, 0);
      _vCordDir.subVectors(_vCordEnd, _vCordAStart);
      const len = _vCordDir.length();
      const vCord = new THREE.Mesh(gVCordUnitGeo, gVCordMat);
      vCord.position.copy(_vCordAStart).add(_vCordEnd).multiplyScalar(0.5);
      vCord.scale.set(1, len, 1);
      vCord.quaternion.setFromUnitVectors(_upVec, _vCordDir.normalize());
      frameRig.add(vCord);
    }

    // 4. Portrait slab & framed front/back surfaces hanging plumb at frameOffsetY
    const frameGroup = new THREE.Group();
    frameGroup.position.y = frameOffsetY;
    frameGroup.scale.setScalar(galleryNarrow ? 1.25 : 1);
    frameRig.add(frameGroup);

    const slab = new THREE.Mesh(gSlabGeo, gSlabMat);
    frameGroup.add(slab);

    const initTex = createProceduralFaceTexture(photo, maxAniso, 480, 600);
    gPhotoTextures.push(initTex);
    const pMat = new THREE.MeshBasicMaterial({
      map: initTex,
      toneMapped: false,
      fog: false,
    });
    gPhotoMaterials.push(pMat);

    loadCleanPhotoTexture(photo, maxAniso, 560, 700, (loadedTex) => {
      pMat.map = loadedTex;
      pMat.needsUpdate = true;
      initTex.dispose();
      gPhotoTextures[idx] = loadedTex;
    });

    const frontPhoto = new THREE.Mesh(gPhotoGeo, pMat);
    frontPhoto.position.z = 0.046;
    frontPhoto.visible = false;
    frameGroup.add(frontPhoto);

    const backTex = createArchivalBackTexture(photo.nickname, maxAniso);
    gBackTextures.push(backTex);
    const backMat = new THREE.MeshBasicMaterial({
      map: backTex,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    });
    gBackMaterials.push(backMat);
    const backBoard = new THREE.Mesh(gPhotoGeo, backMat);
    backBoard.position.z = -0.046;
    backBoard.rotation.y = Math.PI;
    frameGroup.add(backBoard);

    // Floating 3D-space nickname plaque anchored directly beneath front portrait
    const plaqueTex = createPlaqueTexture(photo.nickname, photo.tint, maxAniso);
    gPlaqueTextures.push(plaqueTex);
    const plaqueMat = new THREE.MeshBasicMaterial({
      map: plaqueTex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    gPlaqueMaterials.push(plaqueMat);
    const plaqueMesh = new THREE.Mesh(gPlaqueGeo, plaqueMat);
    plaqueMesh.position.set(0, -1.42, 0.06);
    frameGroup.add(plaqueMesh);

    // Begin with the archival back facing the approaching viewer.
    _lookFlat.set(-anchorTangent.x, 0, -anchorTangent.z).normalize();
    const baseYaw = Math.atan2(_lookFlat.x, _lookFlat.z);
    const startYaw = baseYaw + Math.PI;
    frameRig.rotation.y = startYaw;

    return {
      ceilingPivot,
      frameRig,
      frameCenter: frameCenter.clone(),
      frontPhoto,
      backBoard,
      currentYaw: startYaw,
      yawVel: 0,
      t,
      lateral,
      vertical,
    };
  });
  let lastCameraTunnelT = 0;

  // -------------------------------------------------------------------------
  // 4. EXPANSIVE WEBGL AURORA SANCTUARY
  //    - Custom GLSL Displaced Ocean
  //    - 3 Volumetric GLSL Silk Aurora Curtains Sweeping Above
  //    - 1,400 GPU Curl Particle Star-Streamers
  //    - Sculpted Torus-Knot + 64 Hexagonal Crystal Prisms
  // -------------------------------------------------------------------------
  const auroraCenterZ = -152;
  const auroraGroup = new THREE.Group();
  auroraGroup.position.set(0, 0, auroraCenterZ);
  scene.add(auroraGroup);

  const oceanUniforms = {
    uTime: {value: 0},
    uBass: {value: 0},
    uMid: {value: 0},
    uBeat: {value: 0},
    uOpacity: {value: 1},
  };
  const oceanGeo = new THREE.PlaneGeometry(130, 130, 128, 128);
  oceanGeo.rotateX(-Math.PI * 0.5);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uBeat;
      varying vec2 vWorldXZ;
      varying float vElev;
      varying float vDist;
      varying vec3 vWorldPos;

      float oceanSwell(vec2 p, float t) {
        float w = 0.0;
        w += sin(dot(p, vec2(0.18, 0.34)) + t * 0.85) * (0.42 + uBass * 0.18);
        w += sin(dot(p, vec2(-0.29, 0.22)) + t * 0.68 + 1.4) * (0.28 + uMid * 0.12);
        w += sin(dot(p, vec2(0.42, -0.15)) - t * 0.96 + 2.7) * 0.16;
        w += sin(dot(p, vec2(-0.11, 0.62)) + t * 1.24 + 0.6) * 0.09;
        return w;
      }

      void main() {
        vec3 p = position;
        float h = oceanSwell(p.xz, uTime);
        p.y += h;
        vWorldXZ = p.xz;
        vElev = h;
        vDist = length(p.xz);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uBeat;
      uniform float uOpacity;
      varying vec2 vWorldXZ;
      varying float vElev;
      varying float vDist;
      varying vec3 vWorldPos;

      float oceanHeight(vec2 p, float t) {
        float w = 0.0;
        w += sin(dot(p, vec2(0.18, 0.34)) + t * 0.85) * (0.42 + uBass * 0.18);
        w += sin(dot(p, vec2(-0.29, 0.22)) + t * 0.68 + 1.4) * (0.28 + uMid * 0.12);
        w += sin(dot(p, vec2(0.42, -0.15)) - t * 0.96 + 2.7) * 0.16;
        w += sin(dot(p, vec2(-0.11, 0.62)) + t * 1.24 + 0.6) * 0.09;
        // Crisp layered organic cross-ripples catching specular light
        w += sin(dot(p, vec2(0.72, 0.56)) - t * 1.65 + sin(p.y * 0.28) * 1.6) * 0.058;
        w += cos(dot(p, vec2(-0.58, 0.88)) + t * 1.42 + cos(p.x * 0.25) * 1.4) * 0.044;
        return w;
      }

      void main() {
        // Rich, dimensional finite-difference normal so crests, troughs & concentric rings pop vividly
        float eps = 0.14;
        float hC = oceanHeight(vWorldXZ, uTime);
        float hX = oceanHeight(vWorldXZ + vec2(eps, 0.0), uTime);
        float hZ = oceanHeight(vWorldXZ + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((hC - hX) * 1.65, eps * 0.72, (hC - hZ) * 1.65));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - ndotv, 3.4);

        // Warm portrait light + cool moonlight overhead creating vivid dual-tone water relief
        vec3 LWarm = normalize(vec3(0.06, 0.34, -0.94));
        vec3 LMoon = normalize(vec3(-0.28, 0.52, -0.80));
        vec3 HWarm = normalize(LWarm + V);
        vec3 HMoon = normalize(LMoon + V);

        float specWarmTight = pow(max(dot(N, HWarm), 0.0), 110.0);
        float specWarmSoft = pow(max(dot(N, HWarm), 0.0), 18.0);
        float specMoon = pow(max(dot(N, HMoon), 0.0), 42.0);

        // Deep midnight troughs contrasting with luminous sapphire crests & rose-gold sky sheen
        vec3 deepTrough = vec3(0.006, 0.014, 0.046);
        vec3 seaBody = vec3(0.028, 0.072, 0.185);
        vec3 skyReflect = mix(
          vec3(0.075, 0.165, 0.38),
          vec3(0.38, 0.13, 0.25),
          smoothstep(-0.35, 0.45, vWorldXZ.x * 0.032 + sin(uTime * 0.28) * 0.12)
        );

        float crest = smoothstep(-0.48, 0.58, vElev);
        vec3 col = mix(deepTrough, seaBody, crest * 0.85);
        col = mix(col, skyReflect, clamp(fresnel * 0.92 + 0.08, 0.0, 0.86));

        // Warm sanctuary reflection lane + crisp moonlit glints across wave crests
        float centerLane = exp(-pow(vWorldXZ.x * 0.08, 2.0));
        col += vec3(1.0, 0.78, 0.56) * (specWarmTight * (1.2 + uBeat * 0.28) + specWarmSoft * 0.28 * centerLane);
        col += vec3(0.62, 0.82, 1.0) * specMoon * 0.68;

        // Soft distant mist dissolving water edges smoothly into the night sky
        float edgeFade = 1.0 - smoothstep(22.0, 62.0, vDist);
        gl_FragColor = vec4(col, edgeFade * 0.95 * uOpacity);
      }
    `,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -5.8;
  auroraGroup.add(oceanMesh);

  // Flowing GLSL Volumetric Aurora Sky Curtains across Cosmic Horizon
  const curtainUniforms = {
    uTime: {value: 0},
    uMid: {value: 0},
    uBeat: {value: 0},
    uOpacity: {value: 1},
  };
  const curtainGeo = new THREE.PlaneGeometry(54, 12, 72, 12);
  const curtainMat = new THREE.ShaderMaterial({
    uniforms: curtainUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform float uMid;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float theta = (uv.x - 0.5) * 2.5;
        float arcR = 24.0 + sin(uv.x * 6.0 + uTime * 0.6) * (2.5 + uMid * 2.2);
        p.x = sin(theta) * arcR;
        p.z = -cos(theta) * arcR;
        p.y += sin(uv.x * 8.0 - uTime * 0.9) * 1.4;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBeat;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float vFade = smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
        float hFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float fold = 0.5 + 0.5 * sin(vUv.x * 22.0 + uTime * 1.4 + vUv.y * 4.0);
        vec3 colA = vec3(0.16, 0.78, 0.72);
        vec3 colB = vec3(0.38, 0.48, 0.98);
        vec3 colC = vec3(0.92, 0.24, 0.52);
        vec3 col = mix(colA, colB, fold);
        col = mix(col, colC, sin(vUv.x * 9.0 - uTime * 0.7) * 0.5 + 0.5);
        gl_FragColor = vec4(col, vFade * hFade * (0.22 + uBeat * 0.22) * (0.45 + 0.55 * fold) * uOpacity);
      }
    `,
  });
  const curtainMeshA = new THREE.Mesh(curtainGeo, curtainMat);
  curtainMeshA.position.y = 7.2;
  auroraGroup.add(curtainMeshA);

  const curtainMeshB = new THREE.Mesh(curtainGeo, curtainMat);
  curtainMeshB.position.y = 9.4;
  curtainMeshB.rotation.y = Math.PI * 0.65;
  auroraGroup.add(curtainMeshB);

  // Monumental curved Sanctuary Portrait Wall rising high above the far edge of the ocean ripples
  // Grounds the 3D book against Mishelle's radiant portrait instead of empty space
  const portraitWallGroup = new THREE.Group();
  portraitWallGroup.position.set(0, 7.6, -22.0);
  auroraGroup.add(portraitWallGroup);

  const wallW = 48;
  const wallH = 34;
  const wallCurveGeo = new THREE.PlaneGeometry(wallW, wallH, 40, 1);
  const wallPos = wallCurveGeo.attributes.position;
  for (let i = 0; i < wallPos.count; i++) {
    const x = wallPos.getX(i);
    const nx = x / (wallW * 0.5);
    // Grand embracing concave cathedral alcove curving toward the viewer
    wallPos.setZ(i, nx * nx * 6.2);
  }
  wallCurveGeo.computeVertexNormals();

  const wallBackGeo = new THREE.PlaneGeometry(wallW + 2.4, wallH + 2.0, 40, 1);
  const wallBackPos = wallBackGeo.attributes.position;
  for (let i = 0; i < wallBackPos.count; i++) {
    const x = wallBackPos.getX(i);
    const nx = x / ((wallW + 2.4) * 0.5);
    wallBackPos.setZ(i, nx * nx * 6.4 - 0.5);
  }
  wallBackGeo.computeVertexNormals();

  const wallBackMat = new THREE.MeshBasicMaterial({
    color: 0x0e0a1a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const wallBackMesh = new THREE.Mesh(wallBackGeo, wallBackMat);
  wallBackMesh.renderOrder = 0;
  wallBackMesh.frustumCulled = false;
  portraitWallGroup.add(wallBackMesh);

  // Bind a valid 1x1 texture up front so the sampler uniform is never null before image load
  const wallFallbackTex = new THREE.DataTexture(new Uint8Array([36, 26, 56, 255]), 1, 1);
  wallFallbackTex.minFilter = THREE.LinearFilter;
  wallFallbackTex.magFilter = THREE.LinearFilter;
  wallFallbackTex.generateMipmaps = false;
  wallFallbackTex.needsUpdate = true;

  const wallPortraitUniforms = {
    uMap: {value: wallFallbackTex as THREE.Texture},
    uHasMap: {value: 0},
    uOpacity: {value: 0},
    uTime: {value: 0},
    uBeat: {value: 0},
  };
  let wallPortraitTex: THREE.CanvasTexture | null = null;
  const applyWallTexture = (loadedTex: THREE.CanvasTexture) => {
    wallPortraitTex?.dispose();
    wallPortraitTex = loadedTex;
    wallPortraitUniforms.uMap.value = loadedTex;
    wallPortraitUniforms.uHasMap.value = 1;
  };
  const baseWallPhoto = galleryPhotos[0] ?? faces[0];
  const envWallUrl = getAppEnv().SANCTUARY_WALL_IMAGE_URL.trim();
  const srcAssetMatch = envWallUrl.match(/^\/src\/assets\/([^/]+)\/(.+?)\.[^.?#]+(?:[?#].*)?$/i);
  const bundledEnvWallUrl = srcAssetMatch
    ? resolveAssetUrl(srcAssetMatch[1], srcAssetMatch[2])
    : null;
  const defaultBundledWallUrl = resolveAssetUrl('files', 'sanctuary-wall-image');
  const wallUrl = bundledEnvWallUrl || envWallUrl || defaultBundledWallUrl || '';
  const wallPhoto: MediaPhoto | undefined = wallUrl
    ? {
        id: 'sanctuary-wall',
        url: wallUrl,
        nickname: baseWallPhoto?.nickname ?? 'Mishelle',
        caption: baseWallPhoto?.caption ?? 'Mishelle',
        shapeClass: baseWallPhoto?.shapeClass ?? 'impossible-frame--mobius',
        tint: baseWallPhoto?.tint ?? '#E11D48',
      }
    : baseWallPhoto;
  if (wallPhoto) {
    loadCleanPhotoTexture(
      wallPhoto,
      maxAniso,
      1440,
      1280,
      applyWallTexture,
      () => {
        if (baseWallPhoto && baseWallPhoto.url !== wallPhoto.url) {
          loadCleanPhotoTexture(baseWallPhoto, maxAniso, 1440, 1280, applyWallTexture);
        }
      },
    );
  }

  const wallPortraitMat = new THREE.ShaderMaterial({
    uniforms: wallPortraitUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uBeat;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        // Gentle portrait framing so faces and heart stay clear above the floating book
        vec2 imgUv = vec2(uv.x, clamp(uv.y * 0.94 + 0.03, 0.0, 1.0));
        vec3 base = uHasMap > 0.5
          ? texture2D(uMap, imgUv).rgb
          : vec3(0.14, 0.1, 0.22);

        // Rich warm museum illumination (brighter & clearer than before!)
        float luma = dot(base, vec3(0.299, 0.587, 0.114));
        base = mix(vec3(luma), base, 0.92);
        base *= vec3(0.96, 0.90, 0.98);

        // Grand cathedral gallery key spotlight centered high on her portrait
        float spotDist = length(vec2((uv.x - 0.5) * 1.08, (uv.y - 0.62) * 1.18));
        float spot = 1.0 - smoothstep(0.12, 0.96, spotDist);
        base += vec3(0.26, 0.18, 0.15) * spot * (0.36 + uBeat * 0.1);
        base *= mix(0.56, 1.18, spot);

        // Subtle arched architectural halo + champagne hairline frame
        float topLine = smoothstep(0.988, 0.996, uv.y) * smoothstep(0.06, 0.18, uv.x) * (1.0 - smoothstep(0.82, 0.94, uv.x));
        float sideL = smoothstep(0.055, 0.062, uv.x) * (1.0 - smoothstep(0.062, 0.070, uv.x)) * smoothstep(0.16, 0.26, uv.y) * (1.0 - smoothstep(0.92, 0.99, uv.y));
        float sideR = smoothstep(0.930, 0.938, uv.x) * (1.0 - smoothstep(0.938, 0.945, uv.x)) * smoothstep(0.16, 0.26, uv.y) * (1.0 - smoothstep(0.92, 0.99, uv.y));
        base += vec3(0.98, 0.86, 0.58) * (topLine * 0.55 + (sideL + sideR) * 0.38);

        // Clean warm bottom mist so the portrait feels grounded without any circular dark blotch
        float bottomMist = smoothstep(0.0, 0.20, uv.y);
        float topMist = 1.0 - smoothstep(0.92, 1.0, uv.y);
        float sideMist = smoothstep(0.0, 0.12, uv.x) * (1.0 - smoothstep(0.88, 1.0, uv.x));
        float mask = bottomMist * topMist * sideMist;

        float breath = 0.5 + 0.5 * sin(uTime * 0.65);
        float rimGlow = exp(-pow((uv.y - 0.16) / 0.12, 2.0)) * sideMist;
        vec3 mistCol = mix(vec3(0.03, 0.04, 0.10), vec3(0.26, 0.09, 0.16), breath * 0.35 + rimGlow * 0.42);
        vec3 finalCol = mix(mistCol, base, mask * 0.94 + 0.06);
        finalCol += vec3(0.92, 0.68, 0.48) * rimGlow * 0.12;

        float alpha = uOpacity * (mask * 0.96 + rimGlow * 0.08 + 0.04);
        gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
  const wallPortraitMesh = new THREE.Mesh(wallCurveGeo, wallPortraitMat);
  wallPortraitMesh.renderOrder = 1;
  wallPortraitMesh.frustumCulled = false;
  portraitWallGroup.add(wallPortraitMesh);

  // Soaring curved champagne-gold architectural arch trim crowning the sanctuary wall
  const wallCrownPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = (t - 0.5) * wallW * 0.94;
    const nx = x / (wallW * 0.5);
    wallCrownPoints.push(
      new THREE.Vector3(x, wallH * 0.46 + Math.sin(t * Math.PI) * 2.2, nx * nx * 6.2 + 0.22),
    );
  }
  const wallCrownCurve = new THREE.CatmullRomCurve3(wallCrownPoints);
  const wallCrownGeo = new THREE.TubeGeometry(wallCrownCurve, 56, 0.075, 8, false);
  const wallCrownMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wallCrownMesh = new THREE.Mesh(wallCrownGeo, wallCrownMat);
  wallCrownMesh.renderOrder = 2;
  wallCrownMesh.frustumCulled = false;
  portraitWallGroup.add(wallCrownMesh);

  // 1,400 GPU Curl Particle Star-Streamers
  const particleCount = 1400;
  const particleGeo = new THREE.BufferGeometry();
  const particlePos = new Float32Array(particleCount * 3);
  const particleSeeds = new Float32Array(particleCount * 3);
  const particleColors = new Float32Array(particleCount * 3);

  const pPalette = [
    new THREE.Color('#60a5fa'),
    new THREE.Color('#fb7185'),
    new THREE.Color('#2dd4bf'),
    new THREE.Color('#c4b5fd'),
  ];

  for (let i = 0; i < particleCount; i++) {
    const t = i / particleCount;
    const radius = 3.6 + Math.pow(t, 0.65) * 20;
    const angle = i * 2.39996;
    const height = (Math.sin(i * 0.73) * 0.5 + (i % 7) / 7 - 0.5) * 14;
    particlePos[i * 3] = Math.cos(angle) * radius;
    particlePos[i * 3 + 1] = height;
    particlePos[i * 3 + 2] = Math.sin(angle) * radius;

    particleSeeds[i * 3] = 0.6 + (i % 5) * 0.25;
    particleSeeds[i * 3 + 1] = angle;
    particleSeeds[i * 3 + 2] = radius;

    const c = pPalette[i % pPalette.length];
    particleColors[i * 3] = c.r;
    particleColors[i * 3 + 1] = c.g;
    particleColors[i * 3 + 2] = c.b;
  }

  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
  particleGeo.setAttribute('aSeed', new THREE.BufferAttribute(particleSeeds, 3));
  particleGeo.setAttribute('aColor', new THREE.BufferAttribute(particleColors, 3));

  const particleUniforms = {
    uTime: {value: 0},
    uTreble: {value: 0},
    uBeat: {value: 0},
    uPixelRatio: {value: renderer.getPixelRatio()},
  };
  const particleMat = new THREE.ShaderMaterial({
    uniforms: particleUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aSeed;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        float speed = aSeed.x;
        float baseAng = aSeed.y;
        float rad = aSeed.z;

        float swirlAng = baseAng + uTime * (0.16 + 0.12 * speed);
        vec3 p;
        p.x = cos(swirlAng) * rad;
        p.z = sin(swirlAng) * rad;
        p.y = position.y + sin(uTime * speed + baseAng * 2.0) * (0.85 + uBeat * 0.9);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((28.0 + uTreble * 22.0 + uBeat * 14.0) * speed * uPixelRatio / max(1.0, -mvPos.z), 1.5, 16.0);
        vAlpha = 0.55 + 0.45 * sin(uTime * 2.0 + baseAng * 3.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor, glow * vAlpha);
      }
    `,
  });
  const particleCloud = new THREE.Points(particleGeo, particleMat);
  particleCloud.frustumCulled = false;
  auroraGroup.add(particleCloud);

  // Interactive 3D Physical Passport Booklet + Emerald Cutting-Mat Grid Stage
  const passport3d = createPassport3D(PASSPORT_DATA, studioEnv, maxAniso);
  auroraGroup.add(passport3d.cuttingMatGroup);
  auroraGroup.add(passport3d.root);

  // Pre-warm all tunnel, sanctuary wall, aurora, and book WebGL shaders up front
  // so scrolling into each stage never hitches or pauses mid-transition.
  if (!isSoftwareGl) {
    const prevTunnelVis = tunnelGroup.visible;
    const prevAuroraVis = auroraGroup.visible;
    const prevRootVis = passport3d.root.visible;
    const prevMatVis = passport3d.cuttingMatGroup.visible;
    tunnelGroup.visible = true;
    auroraGroup.visible = true;
    passport3d.root.visible = true;
    passport3d.cuttingMatGroup.visible = true;
    try {
      renderer.compile(scene, camera);
    } catch {
      // Safe fallback if driver rejects eager compile
    }
    tunnelGroup.visible = prevTunnelVis;
    auroraGroup.visible = prevAuroraVis;
    passport3d.root.visible = prevRootVis;
    passport3d.cuttingMatGroup.visible = prevMatVis;
  }

  // -------------------------------------------------------------------------
  // 5. INTERACTION (CUBE DRAG + POINTER PARALLAX + STAGE RAYCAST)
  // -------------------------------------------------------------------------
  const faceQuats = FACE_TARGETS.map(
    (f) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...f.euler)),
  );
  const dragOffsetQuat = new THREE.Quaternion();
  const scrollBaseQuat = new THREE.Quaternion().copy(faceQuats[0]);
  const _combinedQuat = new THREE.Quaternion();
  let exitSpinPhase = FACE_TARGETS[0].euler[1];
  let bookFocusX = 0;
  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisY = new THREE.Vector3(0, 1, 0);
  const _zAxis = new THREE.Vector3(0, 0, 1);
  const _up = new THREE.Vector3(0, 1, 0);
  const _deltaQ = new THREE.Quaternion();
  const _identityQ = new THREE.Quaternion();
  const _mat4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _lat = new THREE.Vector3();
  const _lookPos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3();
  const _euler = new THREE.Euler();
  const _raycaster = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();
  const _toPortrait = new THREE.Vector3();

  let isDragging = false;
  let activePointerType = 'mouse';
  let prevX = 0;
  let prevY = 0;
  let downX = 0;
  let downY = 0;
  let pointerMoved = 0;
  let hoverTargetX = 0;
  let hoverTargetY = 0;
  let hoverX = 0;
  let hoverY = 0;
  let activeCaption = faces[FACE_TARGETS[0].matIdx]?.nickname || 'Happy';
  let animClock = 0;
  let awakenBurst = 0;
  let lastProgress = 0;
  let lastHoverCheck = 0;

  const canvas = renderer.domElement;
  canvas.style.touchAction = 'pan-y';

  const onPointerDown = (e: PointerEvent) => {
    isDragging = true;
    activePointerType = e.pointerType || 'mouse';
    prevX = e.clientX;
    prevY = e.clientY;
    downX = e.clientX;
    downY = e.clientY;
    pointerMoved = 0;
    if (lastProgress >= 0.8) {
      canvas.style.cursor = 'grabbing';
    }
    if (activePointerType === 'mouse') {
      canvas.setPointerCapture(e.pointerId);
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    hoverTargetX = (e.clientX / w - 0.5) * 2;
    hoverTargetY = (e.clientY / h - 0.5) * 2;

    if (isDragging) {
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      pointerMoved = Math.max(pointerMoved, Math.hypot(e.clientX - downX, e.clientY - downY));

      if (lastProgress >= 0.77) {
        passport3d.rotateBy(dx, dy);
        if (pointerMoved > 6) {
          callbacks.onPassportInteract?.();
          callbacks.onStampHover?.(null);
        }
        return;
      }

      if (activePointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx) * 1.1) {
        return;
      }

      _deltaQ.setFromAxisAngle(_axisY, dx * 0.0085);
      dragOffsetQuat.premultiply(_deltaQ);
      if (activePointerType === 'mouse') {
        _deltaQ.setFromAxisAngle(_axisX, dy * 0.0085);
        dragOffsetQuat.premultiply(_deltaQ);
      }
      dragOffsetQuat.normalize();
      return;
    }

    if (lastProgress >= 0.84) {
      const nowMs = performance.now();
      if (nowMs - lastHoverCheck > 32) {
        lastHoverCheck = nowMs;
        const rect = canvas.getBoundingClientRect();
        const res = passport3d.handleHover(e.clientX, e.clientY, camera, rect);
        canvas.style.cursor = res.cursor;
        callbacks.onStampHover?.(res.tooltip);
      }
    } else if (canvas.style.cursor !== '') {
      canvas.style.cursor = '';
      callbacks.onStampHover?.(null);
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!isDragging) return;
    isDragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    if (lastProgress >= 0.8 && pointerMoved < 8) {
      const flipped = passport3d.handleTap(e.clientX, e.clientY, camera);
      if (flipped) {
        callbacks.onPassportInteract?.();
      }
    }
    if (lastProgress >= 0.84) {
      const rect = canvas.getBoundingClientRect();
      const res = passport3d.handleHover(e.clientX, e.clientY, camera, rect);
      canvas.style.cursor = res.cursor;
      callbacks.onStampHover?.(res.tooltip);
    }
  };

  const onDoubleClick = () => {
    if (lastProgress >= 0.8) {
      passport3d.resetRotation();
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, {passive: true});
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('dblclick', onDoubleClick);

  const handleResize = () => {
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pr);
    particleUniforms.uPixelRatio.value = pr;
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);

  const sampleTunnelFn = (
    t: number,
    lateral: number,
    vertical: number,
    out: THREE.Vector3,
  ) => {
    const ct = Math.max(0, Math.min(1, t));
    tunnelCurve.getPointAt(ct, out);
    tunnelCurve.getTangentAt(ct, _tan);
    _lat.crossVectors(_tan, _up).normalize();
    out.addScaledVector(_lat, lateral);
    out.y += vertical;
    return out;
  };

  return {
    getCamera: () => camera,
    getCubeFaceName: () => activeCaption,
    sampleTunnelPoint: sampleTunnelFn,
    isPrismHit(clientX: number, clientY: number) {
      if (!cubeGroup.visible) return false;
      const rect = canvas.getBoundingClientRect();
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      return _raycaster.intersectObject(cubeGroup, true).length > 0;
    },
    flipPassportNext() {
      passport3d.flipNext();
    },
    flipPassportPrev() {
      passport3d.flipPrev();
    },
    renderTick(
      _now: number,
      dt: number,
      sample: WaveformSample,
      journeyProgress: number,
      musicAwakened: boolean,
      loveExitProgress = 1,
      bookRevealProgress = 1,
      extras?: JourneyExtras,
    ) {
      if (isLost) return;

      const p = Math.max(0, Math.min(1, journeyProgress));
      const exitP = Math.max(0, Math.min(1, loveExitProgress));
      const bookRev = Math.max(0, Math.min(1, bookRevealProgress));
      const autoCubeExitP = extras?.cubeExitProgress;
      const extDoorSwing = extras?.doorSwing;
      const extDoorShake = extras?.doorShake ?? 0;
      lastProgress = p;
      const isPlaying = sample.isPlaying;
      animClock += dt * (isPlaying ? 1.4 + sample.mid * 1.65 + sample.rms * 0.6 : 0.45);
      hoverX = THREE.MathUtils.damp(hoverX, hoverTargetX, 5, dt);
      hoverY = THREE.MathUtils.damp(hoverY, hoverTargetY, 5, dt);

      // Dynamic non-repeating disco spotlight colors cycling on real beatIndex
      const discoPalette = [0x60a5fa, 0xfb7185, 0xfde68a, 0x2dd4bf, 0xa78bfa];
      const activeBeatColor = discoPalette[Math.abs(sample.beatIndex) % discoPalette.length];
      const altBeatColor = discoPalette[Math.abs(sample.beatIndex + 2) % discoPalette.length];

      pulseLight.color.setHex(isPlaying ? (p > 0.45 && p < 0.78 ? 0xfde68a : activeBeatColor) : 0xfde68a);
      pulseLight.position.set(
        Math.cos(animClock * (isPlaying ? 0.9 : 0.55)) * 3.2,
        1.4 + Math.sin(animClock * 1.1) * 0.9,
        3.0 + Math.sin(animClock * 0.6) * 1.1,
      );
      pulseLight.intensity = isPlaying
        ? 1.5 + sample.beatPulse * 1.8 + sample.onsetFlash * 1.0
        : 1.4;

      const exitOutMix = THREE.MathUtils.smoothstep(p, 0.96, 1.0);
      // Wider, silkier sky & fog blend from daylight studio into cosmic pipe (zero flash/cut!)
      const cosmosMix = THREE.MathUtils.smoothstep(p, 0.29, 0.47) * (1 - exitOutMix);
      skyUniforms.uCosmos.value = cosmosMix;
      skyUniforms.uBass.value = sample.bass;
      skyUniforms.uBeat.value = sample.beatPulse;
      skyUniforms.uTime.value = animClock;

      const auroraMix = THREE.MathUtils.smoothstep(p, 0.68, 0.78) * (1 - exitOutMix);
      const loveMix = THREE.MathUtils.smoothstep(p, 0.75, 0.82) * (1 - exitOutMix);
      fogColor.copy(STUDIO_FOG_COLOR).lerp(COSMOS_FOG_COLOR, cosmosMix);
      fogColor.lerp(AURORA_FOG_COLOR, auroraMix);
      fogColor.lerp(LOVE_FOG_COLOR, loveMix);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(fogColor);
        scene.fog.density = THREE.MathUtils.lerp(
          THREE.MathUtils.lerp(0.008, 0.0135, cosmosMix),
          0.006,
          loveMix,
        );
      }

      seamGlowMat.opacity = 0.46 + sample.beatPulse * 0.5 + sample.onsetFlash * 0.24;
      seamGlowMat.color.setHex(isPlaying ? (sample.onsetFlash > 0.55 ? altBeatColor : activeBeatColor) : 0x3b82f6);

      const aspect = camera.aspect || 1;
      const isNarrow = aspect < 0.9;
      const landingShiftX = 0;
      heroTextGroup.visible = false;

      // -----------------------------------------------------------------------
      // ACT 1 (0.00..0.34): SLANTED 6-FACE CUBE ROTATION TOUR
      // -----------------------------------------------------------------------
      const act1End = 0.34;
      const act2End = 0.45;
      const actTunnelEnd = 0.75;
      const actBookEnd = 0.955;

      if (p <= act1End) {
        const u = p / act1End;
        const scaled = u * 5;
        const idxA = Math.min(4, Math.floor(scaled));
        const idxB = idxA + 1;
        const rawFrac = scaled - idxA;
        const eased = rawFrac * rawFrac * (3 - 2 * rawFrac);

        scrollBaseQuat.copy(faceQuats[idxA]).slerp(faceQuats[idxB], eased);
        const shownIdx = rawFrac < 0.5 ? idxA : idxB;
        activeCaption = faces[FACE_TARGETS[shownIdx].matIdx]?.nickname || 'Mishelle';
      } else {
        scrollBaseQuat.copy(faceQuats[5]);
        activeCaption = faces[FACE_TARGETS[5].matIdx]?.nickname || 'Bebe';
      }

      if (!isDragging && p > 0.03) {
        dragOffsetQuat.slerp(_identityQ, 1 - Math.exp(-3.5 * dt));
      } else if (!isDragging && p <= 0.03) {
        _deltaQ.setFromAxisAngle(_axisY, Math.sin(animClock * 0.48) * 0.062 * dt);
        dragOffsetQuat.multiply(_deltaQ);
      }

      // Self-playing balletic origami spin-bloom entrance (exitP driven by wall-clock dt, zero scroll clatter!)
      const easeOutBack = (x: number): number => {
        const c1 = 1.15;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
      };
      const clampedReveal = THREE.MathUtils.clamp(exitP, 0, 1);
      const spinRem = Math.pow(1 - clampedReveal, 2.8);
      if (p <= act1End && spinRem > 0.001) {
        _euler.set(spinRem * 0.42, -spinRem * 1.75, spinRem * 0.16);
        _deltaQ.setFromEuler(_euler);
        _combinedQuat.copy(dragOffsetQuat).multiply(scrollBaseQuat).multiply(_deltaQ);
      } else {
        _combinedQuat.copy(dragOffsetQuat).multiply(scrollBaseQuat);
      }
      cubeGroup.quaternion.slerp(_combinedQuat, 1 - Math.exp(-10 * dt));

      // Speaker-cone kick scale + smooth origami entrance scale bloom
      const cubePulse = 1 + (isPlaying ? sample.beatPulse * 0.048 + sample.bass * 0.032 + sample.onsetFlash * 0.018 : 0);
      const introScl = clampedReveal < 0.999 ? THREE.MathUtils.lerp(0.18, 1.0, easeOutBack(clampedReveal)) : 1.0;
      cubeGroup.scale.setScalar(cubePulse * introScl);
      const cubeY =
        Math.sin(animClock * 0.95) * 0.05 +
        (isPlaying ? sample.beatPulse * 0.036 : 0) -
        spinRem * 1.05;
      cubeGroup.position.set(landingShiftX, cubeY, 0);

      // Bottom ring/halo kept removed so the floating cube stands completely clean
      stageHaloGroup.visible = false;

      // Subtle warm archway ring framing the double-door entrance into the tunnel (zero neon flash!)
      const showPortalIris = p > 0.34 && p < 0.49;
      portalIrisGroup.visible = showPortalIris;
      if (showPortalIris) {
        const irisEnv = Math.sin(
          THREE.MathUtils.clamp((p - 0.34) / 0.15, 0, 1) * Math.PI,
        );
        portalRingMatA.color.setHex(0xd9b978);
        portalRingMatB.color.setHex(0xfde68a);
        portalRingMatA.opacity = irisEnv * 0.42;
        portalRingMatB.opacity = irisEnv * 0.28;
        portalRingA.rotation.z = animClock * 0.45;
        portalRingB.rotation.z = -animClock * 0.65;
        portalRingA.scale.setScalar(0.95 + irisEnv * 0.45);
        portalRingB.scale.setScalar(0.82 + irisEnv * 0.38);
      }

      // -----------------------------------------------------------------------
      // CAMERA JOURNEY
      // -----------------------------------------------------------------------
      let targetFov = isNarrow ? 44 : 38;

      const setCubeMaterialsAlpha = (fadeAlpha: number) => {
        const isTrans = fadeAlpha < 0.99;
        panelEdgeMat.transparent = isTrans;
        panelEdgeMat.opacity = fadeAlpha;
        chassisMat.transparent = isTrans;
        chassisMat.opacity = fadeAlpha;
        doorTrimMat.opacity = fadeAlpha;
        doorMatL.opacity = fadeAlpha;
        doorMatR.opacity = fadeAlpha;
        faceMaterials.forEach((m) => {
          m.transparent = isTrans;
          m.opacity = fadeAlpha;
        });
      };

      const applyCubeSplit = (splitAmount: number, fadeAlpha = 1) => {
        vaultDoorsGroup.visible = false;
        doorFrameGroup.visible = false;
        cubePanels[2].group.visible = true;
        cubePanels[3].group.visible = true;
        const eased = splitAmount * splitAmount * (3 - 2 * splitAmount);
        innerCoreMesh.visible = eased < 0.06;
        const offset = eased * 2.25;
        for (let i = 0; i < cubePanels.length; i++) {
          const panel = cubePanels[i];
          panel.group.position.copy(panel.basePos).addScaledVector(panel.normal, offset);
          const xf = faceTransforms[i];
          const tilt = eased * 0.24;
          panel.group.rotation.set(
            xf.rot[0] + (xf.pos[1] !== 0 ? -xf.pos[1] * tilt : 0),
            xf.rot[1] + (xf.pos[0] !== 0 ? xf.pos[0] * tilt : 0),
            xf.rot[2],
          );
        }
        seamGlowMat.opacity = (0.46 + sample.beatPulse * 0.4) * fadeAlpha;
        setCubeMaterialsAlpha(fadeAlpha);
      };

      // SIGNATURE OPENING ANIMATION: staggered origami panels fold shut smoothly on hinges!
      const applyCubeOrigami = (revealProgress: number) => {
        vaultDoorsGroup.visible = false;
        doorFrameGroup.visible = false;
        cubePanels[2].group.visible = true;
        cubePanels[3].group.visible = true;
        const foldOrder = [3, 0, 1, 5, 4, 2]; // bottom -> sides -> back -> front -> top
        const fadeAlpha = THREE.MathUtils.smoothstep(revealProgress, 0.0, 0.42);
        innerCoreMesh.visible = revealProgress > 0.72;
        for (let k = 0; k < foldOrder.length; k++) {
          const i = foldOrder[k];
          const panel = cubePanels[i];
          const xf = faceTransforms[i];
          const delay = k * 0.068;
          const localT = THREE.MathUtils.clamp((revealProgress - delay) / 0.56, 0, 1);
          const easeT = 1 - Math.pow(1 - localT, 3);
          const openAngle = (1 - easeT) * 1.18;
          const drift = (1 - easeT) * 0.42;
          panel.group.position.copy(panel.basePos).addScaledVector(panel.normal, drift);
          panel.group.rotation.set(
            xf.rot[0] + (xf.pos[1] !== 0 ? -xf.pos[1] * openAngle : 0) + (xf.pos[2] !== 0 ? xf.pos[2] * openAngle * 0.55 : 0),
            xf.rot[1] + (xf.pos[0] !== 0 ? xf.pos[0] * openAngle : 0),
            xf.rot[2],
          );
        }
        // Subtle warm golden seam glint right as the final origami panel snaps cleanly home
        const lockGlint = Math.exp(-Math.pow((revealProgress - 0.88) / 0.12, 2));
        seamGlowMat.opacity = (0.42 + lockGlint * 0.58 + (isPlaying ? sample.beatPulse * 0.35 : 0)) * fadeAlpha;
        if (lockGlint > 0.1) {
          seamGlowMat.color.setHex(0xfde68a);
        }
        setCubeMaterialsAlpha(fadeAlpha);
      };

      if (p <= act1End) {
        cubeGroup.visible = true;
        applyCubeOrigami(clampedReveal);
        const startDistZ = isNarrow ? 8.6 : 7.05;
        const entryZ = THREE.MathUtils.lerp(startDistZ + 2.2, startDistZ, 1 - Math.pow(1 - clampedReveal, 3));
        targetFov = THREE.MathUtils.lerp(isNarrow ? 48 : 42, isNarrow ? 44 : 38, clampedReveal) + (isPlaying ? sample.beatPulse * 1.0 : 0);
        camera.position.set(hoverX * 0.18, 0.14 - hoverY * 0.12, entryZ);
        camera.lookAt(0, 0.1, 0);
      } else if (p <= act2End) {
        // SIGNATURE EXIT TO PIPE: Grand Palace Hinged Double-Doors swing open to reveal the dark stone tunnel!
        const u2 = (p - act1End) / (act2End - act1End);
        const smoothU2 = u2 * u2 * u2 * (u2 * (u2 * 6 - 15) + 10);
        const startZ = isNarrow ? 8.6 : 7.05;

        // Keep exact texture synced to the swinging double doors
        const latestFace3Tex = faceMaterials[3]?.map ?? null;
        if (doorMatL.map !== latestFace3Tex) {
          doorMatL.map = latestFace3Tex;
          doorMatL.needsUpdate = true;
        }
        if (doorMatR.map !== latestFace3Tex) {
          doorMatR.map = latestFace3Tex;
          doorMatR.needsUpdate = true;
        }

        // Reset the 4 framing walls cleanly into an archway frame
        for (let i = 0; i < cubePanels.length; i++) {
          const panel = cubePanels[i];
          const xf = faceTransforms[i];
          panel.group.position.copy(panel.basePos);
          panel.group.rotation.set(xf.rot[0], xf.rot[1], xf.rot[2]);
        }

        // Swap front face seamlessly into the two hinged doors & clear rear core so the tunnel shines straight through!
        const hasExtDoor = typeof extDoorSwing === 'number';
        const doorProgress = hasExtDoor
          ? THREE.MathUtils.clamp(extDoorSwing, 0, 1)
          : THREE.MathUtils.clamp((u2 - 0.04) / 0.62, 0, 1);
        const showDoors = u2 > 0.015 || doorProgress > 0.01 || extDoorShake > 0.01;
        vaultDoorsGroup.visible = showDoors;
        doorFrameGroup.visible = showDoors;
        cubePanels[3].group.visible = !showDoors;
        cubePanels[2].group.visible = u2 < 0.08 && doorProgress < 0.14;
        innerCoreMesh.visible = u2 < 0.03 && doorProgress < 0.08;

        const doorEased = doorProgress * doorProgress * (3 - 2 * doorProgress);
        const rattle = extDoorShake > 0.005 ? Math.sin(animClock * 52) * extDoorShake * 0.09 : 0;
        const swingAngle = Math.max(0, doorEased * 2.08); // ~119 degrees open!
        doorPivotL.rotation.y = -swingAngle - Math.abs(rattle) * 0.35;
        doorPivotR.rotation.y = swingAngle + Math.abs(rattle) * 0.35;

        // Playful refusal shake when she clicks "No" on "Proceed with Rick?"
        if (extDoorShake > 0.005) {
          cubeGroup.position.x = Math.sin(animClock * 58) * extDoorShake * 0.22;
          cubeGroup.rotation.z += Math.sin(animClock * 44) * extDoorShake * 0.035;
        }

        // Widen doorway subtly as we walk through the arched walls straight into the dark tunnel
        const frameScale = 1 + smoothU2 * 0.42;
        cubeGroup.scale.set(frameScale, frameScale, 1 + smoothU2 * 0.2);

        const portalFade = u2 < 0.58 ? 1 : Math.max(0, 1 - (u2 - 0.58) / 0.36);
        cubeGroup.visible = u2 < 0.94;
        seamGlowMat.opacity = (0.45 + extDoorShake * 0.45) * portalFade;
        setCubeMaterialsAlpha(portalFade);

        const zoomZ = THREE.MathUtils.lerp(startZ, -1.1, smoothU2);
        targetFov =
          THREE.MathUtils.lerp(isNarrow ? 44 : 38, isNarrow ? 56 : 52, smoothU2) +
          (isPlaying ? sample.bass * 1.1 : 0);

        // Smooth camera glide right between the open doors onto the exact start of the stone tunnel
        tunnelCurve.getPointAt(0, _pos);
        tunnelCurve.getPointAt(0.065, _lookPos);
        tunnelCurve.getTangentAt(0, _tan);
        const curveBlend = THREE.MathUtils.smoothstep(u2, 0.38, 1.0);
        camera.position.set(
          THREE.MathUtils.lerp(0, _pos.x, curveBlend),
          THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.14, 0, smoothU2), _pos.y, curveBlend),
          THREE.MathUtils.lerp(zoomZ, _pos.z, curveBlend),
        );
        _toPortrait.set(0, 0, zoomZ - 14).lerp(_lookPos, curveBlend);
        camera.lookAt(_toPortrait);
        camera.rotation.z += -_tan.x * 0.28 * curveBlend;
      } else if (p <= actTunnelEnd) {
        cubeGroup.visible = false;
        const u3 = (p - act2End) / (actTunnelEnd - act2End);
        tunnelCurve.getPointAt(u3, _pos);
        tunnelCurve.getPointAt(Math.min(1, u3 + 0.065), _lookPos);
        tunnelCurve.getTangentAt(u3, _tan);

        camera.position.copy(_pos);
        camera.position.y += Math.sin(animClock * 1.2) * 0.018;
        camera.lookAt(_lookPos);
        camera.rotation.z += -_tan.x * 0.28;
        targetFov = (isNarrow ? 56 : 52) + (isPlaying ? sample.bass * 1.6 : 0);
      } else if (p <= actBookEnd) {
        cubeGroup.visible = false;
        // Keep the camera comfortably back in a level centered sightline so the whole book stays centered
        // while the Sanctuary Wall is seen on approach and fades out cleanly as the book arrives close.
        const u4 = THREE.MathUtils.clamp((p - actTunnelEnd) / 0.068, 0, 1);
        const smoothU4 = 1 - Math.pow(1 - u4, 2.35);

        const dims = passport3d.getBookDimensions();
        const openFactor = passport3d.getOpenFactor();
        const focusSide = passport3d.getFocusSide();
        const singlePageFocus = isNarrow || aspect < 1.15;

        const targetFocusX =
          singlePageFocus
            ? focusSide * dims.pageW * 0.48 * openFactor
            : focusSide * dims.pageW * 0.22 * openFactor;
        bookFocusX = THREE.MathUtils.damp(bookFocusX, targetFocusX, 7.5, dt);

        const baseFovDeg = singlePageFocus ? 48 : 44;
        const vistaCamZ = auroraCenterZ + (singlePageFocus ? 21.0 : 19.6);
        const vistaCamY = 0.25;

        // Start from exact tunnel exit coordinates so ZERO position/angle/FOV jump occurs
        tunnelCurve.getPointAt(1, _pos);
        tunnelCurve.getTangentAt(1, _tan);
        const camX = THREE.MathUtils.lerp(_pos.x, 0, smoothU4);
        const camY = THREE.MathUtils.lerp(_pos.y, vistaCamY, smoothU4);
        const camZ = THREE.MathUtils.lerp(_pos.z, vistaCamZ, smoothU4);

        camera.position.set(camX, camY, camZ);
        _toPortrait.set(_pos.x + _tan.x * 16, _pos.y + _tan.y * 16, _pos.z + _tan.z * 16);
        _lookPos.set(0, 0.25, auroraCenterZ - 7.5);
        _toPortrait.lerp(_lookPos, smoothU4);
        camera.lookAt(_toPortrait);
        camera.rotation.z += -_tan.x * 0.28 * (1 - smoothU4);
        targetFov = THREE.MathUtils.lerp(isNarrow ? 56 : 52, baseFovDeg, smoothU4);
        exitSpinPhase = FACE_TARGETS[0].euler[1];
      } else {
        // CINEMATIC EXIT ACT (uExit 0..1):
        // 0.00..0.30 Book flies away | 0.18..0.54 Walk through Sanctuary Wall
        // 0.48..0.82 Cube closes shut | 0.66..1.00 Cool sweeping camera orbit into the Poem
        const uExit =
          typeof autoCubeExitP === 'number'
            ? THREE.MathUtils.clamp(autoCubeExitP, 0, 1)
            : THREE.MathUtils.clamp((p - actBookEnd) / (1 - actBookEnd), 0, 1);

        const inCubePhase = uExit >= 0.46;
        cubeGroup.visible = inCubePhase;

        if (!inCubePhase) {
          // Walk physically forward from the sanctuary vista straight THROUGH the glowing Sanctuary Wall!
          const walkT = THREE.MathUtils.smoothstep(uExit, 0.14, 0.48);
          const walkEase = walkT * walkT * (3 - 2 * walkT);
          const singlePageFocus = isNarrow || aspect < 1.15;
          const startCamZ = auroraCenterZ + (singlePageFocus ? 21.0 : 19.6);
          const targetCamZ = auroraCenterZ - 26.5;
          const camZ = THREE.MathUtils.lerp(startCamZ, targetCamZ, walkEase);
          const walkBob = Math.sin(walkT * Math.PI * 5.0) * 0.14 * Math.sin(walkT * Math.PI);
          const camY = THREE.MathUtils.lerp(0.25, 2.15, walkEase) + walkBob;

          camera.position.set(0, camY, camZ);
          camera.lookAt(0, THREE.MathUtils.lerp(0.25, 2.6, walkEase), targetCamZ - 18);
          // Subtle exhilarating FOV rush as you pass through the Sanctuary Wall portrait
          targetFov = (singlePageFocus ? 48 : 44) + Math.sin(walkT * Math.PI) * 14;
        } else {
          // Emerge beyond the wall to find the Cube sealing smoothly shut, then orbit the camera dynamically!
          const cubeLocal = THREE.MathUtils.clamp((uExit - 0.46) / 0.54, 0, 1);
          const sealT = THREE.MathUtils.smoothstep(uExit, 0.48, 0.80);
          const orbitStart = THREE.MathUtils.smoothstep(uExit, 0.64, 1.0);
          exitSpinPhase += dt * (0.34 + (isPlaying ? sample.mid * 0.18 : 0.05)) * orbitStart;

          cubeGroup.position.set(
            hoverX * 0.18 * orbitStart,
            Math.sin(animClock * 0.72) * (0.04 + 0.06 * orbitStart) + (isPlaying ? sample.beatPulse * 0.032 : 0),
            0,
          );
          cubeGroup.scale.setScalar(
            1 + (isPlaying ? sample.beatPulse * 0.042 + sample.bass * 0.02 : 0.015 * Math.sin(animClock * 0.9)),
          );

          _euler.set(
            FACE_TARGETS[0].euler[0] + Math.sin(animClock * 0.46) * 0.15 * orbitStart,
            FACE_TARGETS[0].euler[1] + exitSpinPhase,
            FACE_TARGETS[0].euler[2] + Math.sin(animClock * 0.34) * 0.065 * orbitStart,
          );
          _combinedQuat.setFromEuler(_euler);
          cubeGroup.quaternion.slerp(_combinedQuat, 1 - Math.exp(-6.5 * dt));

          const exitSplit = 1 - sealT;
          const exitAlpha = THREE.MathUtils.smoothstep(cubeLocal, 0.0, 0.22);
          applyCubeSplit(exitSplit, exitAlpha);
          seamGlowMat.opacity =
            (0.42 + (isPlaying ? sample.beatPulse * 0.48 + sample.onsetFlash * 0.24 : Math.sin(animClock * 1.1) * 0.08)) *
            exitAlpha;

          // Sweeping 3D camera orbit around the closing & sealed cube (continues gracefully once at poem!)
          const endCamR = isNarrow ? 8.8 : 7.35;
          const radius = THREE.MathUtils.lerp(2.8, endCamR, THREE.MathUtils.smoothstep(cubeLocal, 0.0, 0.52));
          const orbitAngle = orbitStart * 1.45 + (uExit >= 0.99 ? Math.sin(animClock * 0.28) * 0.55 : 0);
          const camX = Math.sin(orbitAngle) * radius + hoverX * 0.24 * orbitStart;
          const camZ = Math.cos(orbitAngle) * radius;
          const camY =
            THREE.MathUtils.lerp(0.18, 1.35, Math.sin(orbitStart * Math.PI)) +
            0.25 * orbitStart -
            hoverY * 0.14 * orbitStart;

          camera.position.set(camX, camY, camZ);
          camera.lookAt(0, 0, 0);
          camera.rotation.z += -Math.sin(orbitStart * Math.PI) * 0.095;
          targetFov = THREE.MathUtils.lerp(56, isNarrow ? 44 : 38, THREE.MathUtils.smoothstep(cubeLocal, 0.0, 0.55));
        }
      }

      if (Math.abs(camera.fov - targetFov) > 0.04) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 9, dt);
        camera.updateProjectionMatrix();
      }

      skyDome.position.copy(camera.position);

      // -----------------------------------------------------------------------
      // TUNNEL GATES, STARS & 5 REAL 3D PORTRAIT SCULPTURES (Acts 2..4)
      // -----------------------------------------------------------------------
      // Hide tunnel cleanly right after the camera clears the open exit archway (p >= 0.768)
      const showTunnel = p > 0.27 && p < 0.768;
      tunnelGroup.visible = showTunnel;
      if (showTunnel) {
        // Solid opaque tunnel walls right up to exit; lights smoothly ramp up inside the gallery
        const shellIn = THREE.MathUtils.smoothstep(p, 0.29, 0.42);
        const tunnelFade = shellIn;
        pipeShellUniforms.uTime.value = animClock;
        pipeShellUniforms.uBeat.value = isPlaying ? sample.beatPulse : 0;
        pipeShellUniforms.uOpacity.value = 1.0;

        // Heavy Opaque Arched Vault Exit Doors: 100% SEALED until p=0.714,
        // then swing smoothly wide outward (-Z) by p=0.744 revealing the Sanctuary Wall & next world!
        exitDoorGroup.visible = true;
        const openRaw = THREE.MathUtils.smoothstep(p, 0.714, 0.744);
        const openEase = openRaw * openRaw * (3 - 2 * openRaw);
        exitDoorPivotL.rotation.y = openEase * 1.82;
        exitDoorPivotR.rotation.y = -openEase * 1.82;
        exitDoorLight.intensity = (22 + Math.sin(animClock * 1.2) * 2.0 + (isPlaying ? sample.beatPulse * 4 : 0)) * (1 - openEase * 0.5);

        tubeMatA.opacity = 0.65 * tunnelFade;
        tubeMatB.opacity = 0.65 * tunnelFade;
        gateMat.opacity = 0.78 * tunnelFade;
        bulbGlassMat.opacity = 0.94 * tunnelFade;
        bulbHaloMat.opacity = (0.64 + (isPlaying ? sample.beatPulse * 0.14 : 0) + Math.sin(animClock * 1.4) * 0.05) * tunnelFade;
        for (let i = 0; i < bulbHalos.length; i++) {
          const hs = 2.3 + Math.sin(animClock * 1.3 + i * 1.4) * 0.18 + (isPlaying ? sample.beatPulse * 0.22 : 0);
          bulbHalos[i].scale.set(hs, hs, 1);
        }
        for (let i = 0; i < bulbLights.length; i++) {
          bulbLights[i].intensity = (17 + Math.sin(animClock * 1.2 + i) * 1.6 + (isPlaying ? sample.beatPulse * 3.0 : 0)) * tunnelFade;
        }

        for (let i = 0; i < gateCount; i++) {
          const t = (i + 1) / (gateCount + 1);
          tunnelCurve.getPointAt(t, _pos);
          tunnelCurve.getTangentAt(t, _tan);
          _quat.setFromUnitVectors(_zAxis, _tan);
          _scl.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scl);
          gatesMesh.setMatrixAt(i, _mat4);
        }
        gatesMesh.instanceMatrix.needsUpdate = true;

        starMat.opacity = 0.72 * tunnelFade;
        for (let i = 0; i < starCount; i++) {
          const s = starSeeds[i];
          const twinkle = s.scale * (0.72 + 0.28 * Math.sin(animClock * 1.1 + s.phase));
          _pos.set(
            s.x + Math.sin(animClock * 0.45 + s.phase) * 0.14,
            s.y + Math.cos(animClock * 0.38 + s.phase) * 0.14,
            s.z,
          );
          _euler.set(animClock * 0.3 + s.phase, animClock * 0.25, 0);
          _quat.setFromEuler(_euler);
          _scl.setScalar(twinkle);
          _mat4.compose(_pos, _quat, _scl);
          starsMesh.setMatrixAt(i, _mat4);
        }
        starsMesh.instanceMatrix.needsUpdate = true;
        void _tmpV;

        const cameraTunnelT = THREE.MathUtils.clamp(
          (p - act2End) / (actTunnelEnd - act2End),
          0,
          1,
        );
        const movingForward = cameraTunnelT >= lastCameraTunnelT;
        lastCameraTunnelT = cameraTunnelT;
        let activeGalleryIndex = 0;
        if (movingForward) {
          const nextIndex = gallerySculptures.findIndex((sc) => sc.t >= cameraTunnelT);
          activeGalleryIndex =
            nextIndex < 0 ? gallerySculptures.length - 1 : nextIndex;
        } else {
          for (let idx = gallerySculptures.length - 1; idx >= 0; idx--) {
            if (gallerySculptures[idx].t <= cameraTunnelT) {
              activeGalleryIndex = idx;
              break;
            }
          }
        }
        for (let idx = 0; idx < gallerySculptures.length; idx++) {
          const sc = gallerySculptures[idx];
          const isActive = idx === activeGalleryIndex;
          const signedDist = sc.t - cameraTunnelT; // >0 ahead, 0 beside, <0 passed
          const absDist = Math.abs(signedDist);
          const toCameraX = camera.position.x - sc.frameCenter.x;
          const toCameraZ = camera.position.z - sc.frameCenter.z;
          const cameraYaw = Math.atan2(toCameraX, toCameraZ);
          const turnSide = idx % 2 === 0 ? 1 : -1;
          const revealProgress = isActive
            ? 1 - THREE.MathUtils.smoothstep(absDist, 0.1, 0.24)
            : 0;
          const passTurn = isActive
            ? 1 - THREE.MathUtils.smoothstep(absDist, 0.025, 0.1)
            : 0;
          sc.frontPhoto.visible = isActive && revealProgress > 0;
          sc.backBoard.visible = !isActive || revealProgress <= 0.5;
          const targetYaw =
            cameraYaw +
            Math.PI * (1 - revealProgress) +
            turnSide * passTurn * 1.05;

          // Face the viewer on approach, then turn aside before the camera reaches the frame.
          const yawError = Math.atan2(
            Math.sin(targetYaw - sc.currentYaw),
            Math.cos(targetYaw - sc.currentYaw),
          );
          sc.yawVel += (yawError * 36 - sc.yawVel * 11.5) * dt;
          sc.currentYaw += sc.yawVel * dt;
          sc.frameRig.rotation.y = sc.currentYaw;

          // Subtle breathing pulse on the frame without breaking physical cord attachment
          const beatScale = 1 + (isPlaying ? sample.beatPulse * 0.016 : 0);
          sc.frameRig.scale.setScalar(beatScale);
        }
      }

      // -----------------------------------------------------------------------
      // AURORA WEBGL SANCTUARY TICK (activated earlier for seamless zero-pause entry)
      // -----------------------------------------------------------------------
      const exitU = typeof autoCubeExitP === 'number' ? THREE.MathUtils.clamp(autoCubeExitP, 0, 1) : 0;
      const isExiting = typeof autoCubeExitP === 'number';
      const exitAuroraFade = isExiting
        ? 1 - THREE.MathUtils.smoothstep(exitU, 0.40, 0.56)
        : 1;
      const showAurora =
        p > 0.54 &&
        (p < 0.985 || (isExiting && exitU < 0.58));
      auroraGroup.visible = showAurora;
      if (showAurora) {
        oceanUniforms.uTime.value = animClock;
        oceanUniforms.uBass.value = sample.bass;
        oceanUniforms.uMid.value = sample.mid;
        oceanUniforms.uBeat.value = sample.beatPulse;
        oceanUniforms.uOpacity.value = exitAuroraFade;

        curtainUniforms.uTime.value = animClock;
        curtainUniforms.uMid.value = sample.mid;
        curtainUniforms.uBeat.value = sample.beatPulse;

        particleUniforms.uTime.value = animClock;
        particleUniforms.uTreble.value = sample.treble;
        particleUniforms.uBeat.value = sample.beatPulse;

        // Show Sanctuary Wall brightly behind opening exit doors (p=0.66..0.792),
        // fade it out when reading the book, then bring it glowing back as you walk through it on exit!
        const wallFadeIn = THREE.MathUtils.smoothstep(p, 0.66, 0.72);
        const wallCloseFade = 1 - THREE.MathUtils.smoothstep(p, 0.792, 0.832);
        const wallExitReappear = isExiting
          ? THREE.MathUtils.smoothstep(exitU, 0.05, 0.22) * (1 - THREE.MathUtils.smoothstep(exitU, 0.44, 0.56))
          : 0;
        const wallVis = Math.max(wallFadeIn * wallCloseFade * exitAuroraFade, wallExitReappear);
        wallPortraitUniforms.uOpacity.value = wallVis;
        wallPortraitUniforms.uTime.value = animClock;
        wallPortraitUniforms.uBeat.value = isPlaying ? sample.beatPulse : 0;
        wallBackMat.opacity = wallVis * 0.84;
        wallCrownMat.opacity = wallVis * 0.42;

        // Soften aurora sky cleanly while reading the book so the backdrop stays calm & darkish
        const curtainCloseFade = 1 - 0.78 * THREE.MathUtils.smoothstep(p, 0.792, 0.832);
        const curtainExitLift = isExiting ? THREE.MathUtils.smoothstep(exitU, 0.08, 0.28) * 0.55 : 0;
        curtainUniforms.uOpacity.value = exitAuroraFade * Math.min(1, curtainCloseFade + curtainExitLift);

        // Bring the 3D BOOK gliding forward while rotating in 3D, then send it FLYING AWAY once closed!
        const singlePageMode = isNarrow || aspect < 1.15;
        const invRev = 1 - bookRev;
        const approachEase = 1 - Math.pow(invRev, 3.6);
        const fadeEase = THREE.MathUtils.smoothstep(bookRev, 0.0, 0.42);
        const restZ = singlePageMode ? 11.8 : 10.6;
        const restY = 0.22;
        const restScale = singlePageMode ? 1.02 : 0.98;

        const flyAwayT = isExiting ? THREE.MathUtils.smoothstep(exitU, 0.0, 0.30) : 0;
        const flyEase = flyAwayT * flyAwayT * (2.2 - 1.2 * flyAwayT);

        const bookOffsetX =
          -bookFocusX * (singlePageMode ? 0.92 : 0.42) * approachEase * (1 - flyEase);
        const bookOffsetY =
          THREE.MathUtils.lerp(2.4, restY, approachEase) +
          Math.sin(invRev * Math.PI) * 0.55 +
          flyEase * 6.8;
        const bookOffsetZ =
          THREE.MathUtils.lerp(-13.5, restZ, approachEase) - flyEase * 36.0;
        const bookApproachPitch = (1 - approachEase) * -0.58 - flyEase * 0.82;
        const bookApproachYaw = (1 - approachEase) * 1.95 + flyEase * 2.65;
        const bookApproachRoll =
          (1 - approachEase) * 0.34 * Math.sin(invRev * Math.PI * 0.9 + 0.35) + flyEase * 0.38;
        const bookApproachScale = THREE.MathUtils.lerp(
          THREE.MathUtils.lerp(0.56, restScale, approachEase),
          0.22,
          flyEase,
        );
        passport3d.setApproachPose(
          bookOffsetX,
          bookOffsetY,
          bookOffsetZ,
          bookApproachPitch,
          bookApproachYaw,
          bookApproachRoll,
          bookApproachScale,
        );

        const passportFlyFade = isExiting ? 1 - THREE.MathUtils.smoothstep(exitU, 0.16, 0.30) : 1;
        const passportReveal = fadeEase * passportFlyFade;
        passport3d.setVisibility(passportReveal);

        // Smooth scroll-driven single-page focus progression: cover (0) -> 1L, 1R -> ... -> 7R (14),
        // then ONLY the final back cover leaf folds shut with a dramatic 3/4 rotation before the poem!
        if (p < 0.785) {
          passport3d.setClosingFold(0);
          passport3d.setScrollPageStep(0);
        } else if (p <= 0.946) {
          const bookFrac = THREE.MathUtils.clamp((p - 0.802) / (0.942 - 0.802), 0, 1);
          const scrollPageStep = p < 0.802 ? 0 : Math.min(14, 1 + Math.floor(bookFrac * 14));
          passport3d.setScrollPageStep(scrollPageStep);
          passport3d.setClosingFold(0);
        } else {
          // Keep every opened left page resting; fold ONLY the last cover page forward while rotating
          passport3d.setScrollPageStep(14);
          const closeFoldT = THREE.MathUtils.smoothstep(p, 0.946, 0.966);
          passport3d.setClosingFold(closeFoldT);
        }

        passport3d.tick(dt, animClock, sample.beatPulse);
        if (passportReveal < 0.05) {
          callbacks.onStampHover?.(null);
        }
      }

      renderer.render(scene, camera);
    },
    dispose() {
      detachGuard();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('dblclick', onDoubleClick);
      studioEnv.dispose();
      skyDomeGeo.dispose();
      skyDomeMat.dispose();
      heroTextGeo?.dispose();
      heroTextFrontMat.dispose();
      heroTextSideMat.dispose();
      textBarGeo.dispose();
      textBarMat.dispose();
      chamferGeo.dispose();
      chassisMat.dispose();
      photoPlaneGeo.dispose();
      seamPlaneGeo.dispose();
      panelBackGeo.dispose();
      doorGeoL.dispose();
      doorGeoR.dispose();
      doorBackGeo.dispose();
      doorTrimGeo.dispose();
      doorFrameHorizontalGeo.dispose();
      doorFrameVerticalGeo.dispose();
      doorTrimMat.dispose();
      doorMatL.dispose();
      doorMatR.dispose();
      panelEdgeMat.dispose();
      seamGlowMat.dispose();
      portalRingGeoA.dispose();
      portalRingGeoB.dispose();
      portalRingMatA.dispose();
      portalRingMatB.dispose();
      faceMaterials.forEach((m) => m.dispose());
      faceTextures.forEach((t) => t.dispose());
      shadowTex.dispose();
      shadowDiscGeo.dispose();
      shadowDiscMat.dispose();
      haloOuterGeo.dispose();
      haloOuterMat.dispose();
      haloInnerGeo.dispose();
      haloInnerMat.dispose();
      haloRippleGeo.dispose();
      haloRippleMat.dispose();
      pipeShellGeo.dispose();
      pipeShellMat.dispose();
      exitBulkheadGeo.dispose();
      exitBulkheadMat.dispose();
      exitArchivoltGeo.dispose();
      exitBrassMat.dispose();
      exitKeystoneGeo.dispose();
      exitSillGeo.dispose();
      exitDoorLTextures.map.dispose();
      exitDoorLTextures.bumpMap.dispose();
      exitDoorRTextures.map.dispose();
      exitDoorRTextures.bumpMap.dispose();
      exitLeafGeoL.dispose();
      exitLeafGeoR.dispose();
      exitDoorMatL.dispose();
      exitDoorMatR.dispose();
      exitHandleGeo.dispose();
      exitEscutcheonGeo.dispose();
      exitHingeGeo.dispose();
      exitAstragalGeo.dispose();
      tubeGeoA.dispose();
      tubeGeoB.dispose();
      tubeMatA.dispose();
      tubeMatB.dispose();
      cordGeo.dispose();
      cordMat.dispose();
      socketGeo.dispose();
      socketMat.dispose();
      bulbGlassGeo.dispose();
      bulbGlassMat.dispose();
      bulbHaloTex.dispose();
      bulbHaloMat.dispose();
      gateGeo.dispose();
      gateMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      gPhotoGeo.dispose();
      gPlaqueGeo.dispose();
      gSlabGeo.dispose();
      cordTex.dispose();
      vCordTex.dispose();
      gCordMat.dispose();
      gVCordMat.dispose();
      gAnchorPlateGeo.dispose();
      gAnchorCollarGeo.dispose();
      gAnchorStemGeo.dispose();
      gAnchorLoopGeo.dispose();
      gSwivelBeadGeo.dispose();
      gSpreaderRingGeo.dispose();
      gDRingGeo.dispose();
      gDRingMountGeo.dispose();
      gVCordUnitGeo.dispose();
      gMainCordUnitGeo.dispose();
      gAnchorMat.dispose();
      gSlabMat.dispose();
      gPhotoMaterials.forEach((m) => m.dispose());
      gPhotoTextures.forEach((t) => t.dispose());
      gBackMaterials.forEach((m) => m.dispose());
      gBackTextures.forEach((t) => t.dispose());
      gPlaqueMaterials.forEach((m) => m.dispose());
      gPlaqueTextures.forEach((t) => t.dispose());
      oceanGeo.dispose();
      oceanMat.dispose();
      curtainGeo.dispose();
      curtainMat.dispose();
      wallCurveGeo.dispose();
      wallBackGeo.dispose();
      wallBackMat.dispose();
      wallPortraitMat.dispose();
      wallFallbackTex.dispose();
      wallPortraitTex?.dispose();
      wallCrownGeo.dispose();
      wallCrownMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      passport3d.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
