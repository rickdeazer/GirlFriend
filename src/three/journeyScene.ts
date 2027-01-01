import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {TextGeometry} from 'three/examples/jsm/geometries/TextGeometry.js';
import {FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import type {WaveformSample} from '../audio/waveformEngine.ts';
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
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (targetW - dw) * 0.5, (targetH - dh) * 0.5, dw, dh);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    onReady(tex);
  };
  img.onerror = () => {
    console.error(`Failed to load journey photo "${photo.id}" from ${photo.url}`);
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
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(
    mountEl.clientWidth || window.innerWidth,
    mountEl.clientHeight || window.innerHeight,
  );
  mountEl.appendChild(renderer.domElement);

  let isLost = false;
  const detachGuard = attachContextGuard(renderer, (lost) => {
    isLost = lost;
  });

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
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
  const pipeShellMat = new THREE.ShaderMaterial({
    uniforms: pipeShellUniforms,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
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

        // Base dark matte charcoal-slate wall (calm, deep, easy on the eyes)
        vec3 darkWall = vec3(0.032, 0.036, 0.052) + grain;
        darkWall *= 1.0 - mortar * 0.28;
        darkWall += vec3(0.012, 0.014, 0.022) * archRib;

        // True floor/ceiling orientation aligned directly with hanging bulbs
        float floorMask = smoothstep(-0.12, -0.85, vVert);
        float ceilMask = smoothstep(0.08, 0.88, vVert);

        // Warm Edison bulb light pools illuminating the real walls as you walk out of darkness
        float d1 = abs(u - uLight1);
        float d2 = abs(u - uLight2);
        float d3 = abs(u - uLight3);
        float pulse = 0.94 + 0.06 * sin(uTime * 1.15) + uBeat * 0.04;
        float pool1 = exp(-d1 * d1 * 130.0) * 0.95;
        float pool2 = exp(-d2 * d2 * 105.0) * 1.15;
        float pool3 = exp(-d3 * d3 * 120.0) * 0.92;
        float lightPool = clamp((pool1 + pool2 + pool3) * pulse, 0.0, 1.35);

        // Warm ceiling bounce directly above each hanging bulb + gentle floor pool
        float bulbWrap = 0.55 + 0.35 * ceilMask + 0.28 * floorMask;
        vec3 warmStone = vec3(0.56, 0.38, 0.20) * (1.0 - mortar * 0.32 + grain * 2.0);
        vec3 warmHighlight = vec3(0.95, 0.76, 0.44);

        vec3 col = darkWall;
        col += warmStone * lightPool * bulbWrap * 0.78;
        col += warmHighlight * pow(lightPool, 2.2) * (0.14 + 0.24 * ceilMask);
        col += vec3(0.07, 0.05, 0.03) * archRib * lightPool;

        // Very soft quiet visibility inside the dark first stretch so walls always feel tangible
        float subtleDarkWall = smoothstep(0.0, 0.32, u) * 0.028;
        col += vec3(0.09, 0.11, 0.18) * (0.28 + 0.45 * floorMask) * (1.0 - smoothstep(0.32, 0.52, u)) * (0.4 + subtleDarkWall * 12.0);

        // Silky entrance from cube & exit dissolve straight into the velvet obsidian book sanctuary
        float endFade = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.84, 1.0, u));
        float alpha = endFade * uOpacity;
        gl_FragColor = vec4(col, alpha);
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
    anchorPoint: THREE.Vector3;
    tangentDir: THREE.Vector3;
    lateralDir: THREE.Vector3;
    baseYaw: number;
    flipOnApproach: boolean;
    swingPitch: number;
    swingPitchVel: number;
    swingRoll: number;
    swingRollVel: number;
    currentYaw: number;
    yawVel: number;
    breezePhase: number;
    prevSignedDist: number;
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
  const _swingQOut = new THREE.Quaternion();
  const _swingQAlong = new THREE.Quaternion();

  // Hang all 4 gallery portraits dead-center & straight plumb down the tunnel apex,
  // spaced cleanly between the hanging Edison bulbs (0.44, 0.62, 0.79) so nothing ever overlaps or hits a wall!
  const tunnelSlots: Array<{t: number; lateral: number; vertical: number}> = [
    {t: 0.28, lateral: 0, vertical: -0.04}, // First image: hangs backwards, reveals on approach, then turns aside!
    {t: 0.52, lateral: 0, vertical: -0.02},
    {t: 0.7, lateral: 0, vertical: 0.0},
    {t: 0.87, lateral: 0, vertical: -0.02},
  ];

  const gallerySculptures: GallerySculpture3D[] = galleryPhotos.slice(0, 4).map((photo, idx) => {
    const slot = tunnelSlots[idx] ?? {
      t: 0.28 + idx * 0.19,
      lateral: 0,
      vertical: -0.02,
    };
    const {t, lateral, vertical} = slot;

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
    frameGroup.add(frontPhoto);

    // First image (idx === 0) starts TURNED BACKWARDS showing an authentic museum backing board!
    const isFirstFlip = idx === 0;
    if (isFirstFlip) {
      const backTex = createArchivalBackTexture(photo.nickname, maxAniso);
      gBackTextures.push(backTex);
      const backMat = new THREE.MeshBasicMaterial({
        map: backTex,
        toneMapped: false,
        fog: false,
      });
      gBackMaterials.push(backMat);
      const backBoard = new THREE.Mesh(gPhotoGeo, backMat);
      backBoard.position.z = -0.046;
      backBoard.rotation.y = Math.PI;
      frameGroup.add(backBoard);
    } else {
      const backPhoto = new THREE.Mesh(gPhotoGeo, pMat);
      backPhoto.position.z = -0.046;
      backPhoto.rotation.y = Math.PI;
      frameGroup.add(backPhoto);
    }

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

    // Base yaw faces dead-straight down the center tunnel axis toward the oncoming viewer
    _lookFlat.set(-anchorTangent.x, 0, -anchorTangent.z).normalize();
    const baseYaw = Math.atan2(_lookFlat.x, _lookFlat.z);
    const startYaw = baseYaw + (isFirstFlip ? Math.PI : 0);
    frameRig.rotation.y = startYaw;
    void _axisZ;

    return {
      ceilingPivot,
      frameRig,
      anchorPoint,
      tangentDir: anchorTangent.clone().normalize(),
      lateralDir: anchorLateral.clone().normalize(),
      baseYaw,
      flipOnApproach: isFirstFlip,
      swingPitch: 0,
      swingPitchVel: 0,
      swingRoll: 0,
      swingRollVel: 0,
      currentYaw: startYaw,
      yawVel: 0,
      breezePhase: idx * 1.9 + 0.4,
      prevSignedDist: t,
      t,
      lateral,
      vertical,
    };
  });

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
  };
  const oceanGeo = new THREE.PlaneGeometry(120, 120, 96, 96);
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
      varying vec2 vUv;
      varying float vElev;
      varying float vDist;

      void main() {
        vUv = uv;
        vec3 p = position;
        float dist = length(p.xz);
        vDist = dist;

        float radialWave = sin(dist * 0.42 - uTime * 2.2) * (0.65 + uBass * 1.45 + uBeat * 0.65);
        float crossWave = cos(p.x * 0.28 + uTime * 1.3) * sin(p.z * 0.26 - uTime * 1.1) * (0.55 + uMid * 1.1);
        float fineRipple = sin(p.x * 0.85 - p.z * 0.72 + uTime * 3.1) * 0.18;

        p.y += radialWave + crossWave + fineRipple;
        vElev = radialWave + crossWave + fineRipple;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uBass;
      uniform float uBeat;
      varying vec2 vUv;
      varying float vElev;
      varying float vDist;

      void main() {
        float crest = clamp(vElev * 0.35 + 0.5, 0.0, 1.0);
        vec3 deepCol = vec3(0.022, 0.05, 0.15);
        vec3 sapphCol = vec3(0.14, 0.42, 0.96);
        vec3 roseCol = vec3(0.92, 0.22, 0.48);

        vec3 baseCol = mix(deepCol, sapphCol, smoothstep(0.25, 0.78, crest));
        baseCol = mix(baseCol, roseCol, smoothstep(0.68, 1.0, crest) * (0.45 + uBeat * 0.45));

        float lineA = abs(fract(vUv.x * 38.0) - 0.5);
        float lineB = abs(fract(vUv.y * 38.0) - 0.5);
        float grid = smoothstep(0.055, 0.012, min(lineA, lineB));
        baseCol += vec3(0.28, 0.64, 1.0) * grid * (0.3 + uBass * 0.48);

        float edgeFade = 1.0 - smoothstep(18.0, 56.0, vDist);
        gl_FragColor = vec4(baseCol, edgeFade * 0.88);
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
        gl_FragColor = vec4(col, vFade * hFade * (0.22 + uBeat * 0.22) * (0.45 + 0.55 * fold));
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
  portraitWallGroup.add(wallBackMesh);

  const wallPortraitUniforms = {
    uMap: {value: null as THREE.Texture | null},
    uHasMap: {value: 0},
    uOpacity: {value: 0},
    uTime: {value: 0},
    uBeat: {value: 0},
  };
  let wallPortraitTex: THREE.CanvasTexture | null = null;
  const baseWallPhoto = galleryPhotos[0] ?? faces[0];
  const envWallUrl = getAppEnv().SANCTUARY_WALL_IMAGE_URL.trim();
  const wallPhoto: MediaPhoto | undefined = envWallUrl
    ? {
        id: 'sanctuary-wall',
        url: envWallUrl,
        nickname: baseWallPhoto?.nickname ?? 'Mishelle',
        caption: baseWallPhoto?.caption ?? 'Mishelle',
        shapeClass: baseWallPhoto?.shapeClass ?? 'impossible-frame--mobius',
        tint: baseWallPhoto?.tint ?? '#E11D48',
      }
    : baseWallPhoto;
  if (wallPhoto) {
    loadCleanPhotoTexture(wallPhoto, maxAniso, 1440, 1280, (loadedTex) => {
      wallPortraitTex = loadedTex;
      wallPortraitUniforms.uMap.value = loadedTex;
      wallPortraitUniforms.uHasMap.value = 1;
    });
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
        // Shift portrait framing gently so her face radiates high & clear above the floating book
        vec2 imgUv = vec2(uv.x, clamp(uv.y * 0.90 + 0.08, 0.0, 1.0));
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

        // Soft warm upward glow where the ocean ripples meet the base of the wall
        float bottomMist = smoothstep(0.0, 0.24, uv.y);
        float topMist = 1.0 - smoothstep(0.91, 1.0, uv.y);
        float sideMist = smoothstep(0.0, 0.14, uv.x) * (1.0 - smoothstep(0.86, 1.0, uv.x));
        float mask = bottomMist * topMist * sideMist;

        float breath = 0.5 + 0.5 * sin(uTime * 0.65);
        float rimGlow = exp(-pow((uv.y - 0.16) / 0.12, 2.0)) * sideMist;
        vec3 mistCol = mix(vec3(0.04, 0.06, 0.16), vec3(0.42, 0.14, 0.24), breath * 0.42 + rimGlow * 0.45);
        vec3 finalCol = mix(mistCol, base, mask * 0.92 + 0.08);
        finalCol += vec3(0.92, 0.68, 0.48) * rimGlow * 0.14;

        float alpha = uOpacity * (mask * 0.92 + rimGlow * 0.12);
        gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 0.95));
      }
    `,
  });
  const wallPortraitMesh = new THREE.Mesh(wallCurveGeo, wallPortraitMat);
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

      if (lastProgress >= 0.8) {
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
        // Glide continuously out of the tunnel into the open book with zero stall
        const u4 = THREE.MathUtils.clamp((p - actTunnelEnd) / 0.075, 0, 1);
        const smoothU4 = 1 - Math.pow(1 - u4, 2.35);

        const dims = passport3d.getBookDimensions();
        const openFactor = passport3d.getOpenFactor();
        const activeW = THREE.MathUtils.lerp(dims.coverW, dims.openW, openFactor);
        const activeH = dims.coverH;

        const baseFovDeg = isNarrow ? 46 : 40;
        const vTan = Math.tan(THREE.MathUtils.degToRad(baseFovDeg * 0.5));
        const hTan = vTan * Math.max(0.32, aspect);

        // Zoom in noticeably closer on mobile so every page & letter is readable
        const widthFill = isNarrow ? (openFactor > 0.3 ? 0.97 : 0.88) : 0.74;
        const heightFill = isNarrow ? 0.8 : 0.74;
        const zForW = activeW / (2 * hTan * widthFill);
        const zForH = activeH / (2 * vTan * heightFill);
        const fitZ = Math.max(zForW, zForH) + (isNarrow ? 0.08 : 0.3);

        // Start from exact tunnel exit coordinates so ZERO position/angle/FOV jump occurs
        tunnelCurve.getPointAt(1, _pos);
        tunnelCurve.getTangentAt(1, _tan);
        const camX = THREE.MathUtils.lerp(_pos.x, 0, smoothU4);
        const camY = THREE.MathUtils.lerp(_pos.y, 0.04, smoothU4);
        const camZ = THREE.MathUtils.lerp(_pos.z, auroraCenterZ + fitZ, smoothU4);

        camera.position.set(camX, camY, camZ);
        _toPortrait.set(_pos.x + _tan.x * 16, _pos.y + _tan.y * 16, _pos.z + _tan.z * 16);
        _lookPos.set(0, 0, auroraCenterZ);
        _toPortrait.lerp(_lookPos, smoothU4);
        camera.lookAt(_toPortrait);
        camera.rotation.z += -_tan.x * 0.28 * (1 - smoothU4);
        targetFov = THREE.MathUtils.lerp(isNarrow ? 56 : 52, baseFovDeg, smoothU4);
      } else {
        // AUTO EXIT ACT (0.955..1.00): Self-driven wall-clock return outside the cube & sealing all 6 faces shut!
        const uExit =
          typeof autoCubeExitP === 'number'
            ? THREE.MathUtils.clamp(autoCubeExitP, 0, 1)
            : THREE.MathUtils.clamp((p - actBookEnd) / (1 - actBookEnd), 0, 1);
        const smoothExit = uExit * uExit * (3 - 2 * uExit);

        cubeGroup.visible = true;
        cubeGroup.position.set(0, Math.sin(animClock * 0.85) * 0.04, 0);
        cubeGroup.scale.setScalar(1 + sample.beatPulse * 0.03);
        const exitQuat = faceQuats[0];
        cubeGroup.quaternion.slerp(exitQuat, 1 - Math.exp(-8 * dt));

        // Start split wide open around us, then close smoothly shut as we pull back outside
        const exitSplit = 1 - THREE.MathUtils.smoothstep(uExit, 0.22, 0.95);
        const exitAlpha = THREE.MathUtils.smoothstep(uExit, 0.02, 0.28);
        applyCubeSplit(exitSplit, exitAlpha);

        const endCamZ = isNarrow ? 8.6 : 7.05;
        const pullZ = THREE.MathUtils.lerp(-1.2, endCamZ, smoothExit);
        camera.position.set(hoverX * 0.16 * smoothExit, 0.12 - hoverY * 0.1 * smoothExit, pullZ);
        camera.lookAt(0, 0, 0);
        targetFov = THREE.MathUtils.lerp(60, isNarrow ? 44 : 38, smoothExit);
      }

      if (Math.abs(camera.fov - targetFov) > 0.04) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 9, dt);
        camera.updateProjectionMatrix();
      }

      skyDome.position.copy(camera.position);

      // -----------------------------------------------------------------------
      // TUNNEL GATES, STARS & 5 REAL 3D PORTRAIT SCULPTURES (Acts 2..4)
      // -----------------------------------------------------------------------
      // Pre-enable tunnel early so doors reveal an already-live warm tunnel with zero hitch
      const showTunnel = p > 0.14 && p < 0.86;
      tunnelGroup.visible = showTunnel;
      if (showTunnel) {
        // Smooth entrance/exit fade for the architectural dark-to-light walls
        const shellIn = THREE.MathUtils.smoothstep(p, 0.29, 0.42);
        const shellOut = 1 - THREE.MathUtils.smoothstep(p, 0.73, 0.82);
        const tunnelFade = shellIn * shellOut;
        pipeShellUniforms.uTime.value = animClock;
        pipeShellUniforms.uBeat.value = isPlaying ? sample.beatPulse : 0;
        pipeShellUniforms.uOpacity.value = tunnelFade;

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
        for (let idx = 0; idx < gallerySculptures.length; idx++) {
          const sc = gallerySculptures[idx];
          const signedDist = sc.t - cameraTunnelT; // >0 ahead, 0 beside, <0 passed
          const absDist = Math.abs(signedDist);
          const turnSide = idx % 2 === 0 ? 1 : -1; // alternate swivel direction gracefully

          // Keep the rope & brass swivel strictly STRAIGHT & PLUMB in the center of the tunnel
          // (zero sideways slant toward the walls, only a whisper of natural vertical stillness)
          const draftAlong = Math.sin(animClock * 0.95 + sc.breezePhase) * 0.012;
          const draftYaw = Math.sin(animClock * 0.62 + sc.breezePhase * 0.7) * 0.025;
          sc.swingPitchVel +=
            ((draftAlong - sc.swingPitch) * 14 - sc.swingPitchVel * 4.5) * dt;
          sc.swingPitch += sc.swingPitchVel * dt;
          sc.swingRoll = 0;
          sc.swingRollVel = 0;

          // Strictly plumb hanging orientation (only subtle along-tunnel breath, zero side tilt!)
          _swingQAlong.setFromAxisAngle(sc.lateralDir, sc.swingPitch);
          sc.ceilingPivot.quaternion.copy(_swingQAlong);

          // First image hangs backwards showing its archival walnut backing until you approach,
          // then turns 180° around Y to reveal the portrait straight ahead!
          const flipProgress = sc.flipOnApproach
            ? 1 - THREE.MathUtils.smoothstep(0.11, 0.22, signedDist)
            : 1;

          // As you get close to pass by, rotate smoothly around the Y axis (~86° edge-on)
          // like a revolving gallery frame on its ceiling swivel so you glide straight past it!
          const passTurn = 1 - THREE.MathUtils.smoothstep(0.01, 0.1, absDist);
          const targetYaw =
            sc.baseYaw +
            (sc.flipOnApproach ? Math.PI * (1 - flipProgress) : 0) +
            turnSide * passTurn * (Math.PI * 0.48) +
            draftYaw * (1 - passTurn);

          // Smooth weighted swivel around the brass ceiling Y axis
          sc.yawVel += ((targetYaw - sc.currentYaw) * 14 - sc.yawVel * 4.6) * dt;
          sc.currentYaw += sc.yawVel * dt;
          sc.frameRig.rotation.y = sc.currentYaw;
          sc.prevSignedDist = signedDist;

          // Subtle breathing pulse on the frame without breaking physical cord attachment
          const beatScale = 1 + (isPlaying ? sample.beatPulse * 0.016 : 0);
          sc.frameRig.scale.setScalar(beatScale);
        }
      }

      // -----------------------------------------------------------------------
      // AURORA WEBGL SANCTUARY TICK (activated earlier for seamless zero-pause entry)
      // -----------------------------------------------------------------------
      const showAurora = p > 0.54 && p < 0.98;
      auroraGroup.visible = showAurora;
      if (showAurora) {
        oceanUniforms.uTime.value = animClock;
        oceanUniforms.uBass.value = sample.bass;
        oceanUniforms.uMid.value = sample.mid;
        oceanUniforms.uBeat.value = sample.beatPulse;

        curtainUniforms.uTime.value = animClock;
        curtainUniforms.uMid.value = sample.mid;
        curtainUniforms.uBeat.value = sample.beatPulse;

        particleUniforms.uTime.value = animClock;
        particleUniforms.uTreble.value = sample.treble;
        particleUniforms.uBeat.value = sample.beatPulse;

        // Fade the monumental Portrait Sanctuary Wall smoothly in across the far end of the ripples
        const wallFadeIn = THREE.MathUtils.smoothstep(p, 0.68, 0.785);
        const wallFadeOut = 1 - THREE.MathUtils.smoothstep(p, 0.942, 0.968);
        const wallVis = wallFadeIn * wallFadeOut;
        wallPortraitUniforms.uOpacity.value = wallVis;
        wallPortraitUniforms.uTime.value = animClock;
        wallPortraitUniforms.uBeat.value = isPlaying ? sample.beatPulse : 0;
        wallBackMat.opacity = wallVis * 0.56;
        wallCrownMat.opacity = wallVis * 0.42;

        // Self-driven feather-slow falling Book entrance (no choppy scroll scrub!)
        const invRev = 1 - bookRev;
        const dropEase = 1 - Math.pow(invRev, 4.2); // smooth slow deceleration like silk settling on water
        const fadeEase = THREE.MathUtils.smoothstep(bookRev, 0.0, 0.52);
        const bookDropY = (1 - dropEase) * 4.9;
        const bookDropPitch = (1 - dropEase) * -0.34;
        const bookDropRoll = (1 - dropEase) * 0.14 * Math.sin(invRev * Math.PI * 0.8 + 0.35);
        const bookDropScale = THREE.MathUtils.lerp(0.84, 1.0, dropEase);
        passport3d.setDropPose(bookDropY, bookDropPitch, bookDropRoll, bookDropScale);

        const passportFadeOut = 1 - THREE.MathUtils.smoothstep(p, 0.945, 0.966);
        const passportReveal = fadeEase * passportFadeOut;
        passport3d.setVisibility(passportReveal);

        // Calm, unhurried scroll-driven page opening & turning across all 7 spreads
        if (p >= 0.79 && p <= 0.955) {
          let scrollSpread = 0;
          if (p >= 0.935) scrollSpread = 7;
          else if (p >= 0.916) scrollSpread = 6;
          else if (p >= 0.896) scrollSpread = 5;
          else if (p >= 0.876) scrollSpread = 4;
          else if (p >= 0.856) scrollSpread = 3;
          else if (p >= 0.836) scrollSpread = 2;
          else if (p >= 0.816) scrollSpread = 1;
          passport3d.setScrollSpread(scrollSpread);
        } else if (p > 0.955) {
          // Close the book cleanly in reverse before exiting out the split cube
          passport3d.setScrollSpread(0);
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
