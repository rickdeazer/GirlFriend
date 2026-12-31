import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {TextGeometry} from 'three/examples/jsm/geometries/TextGeometry.js';
import {FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import type {WaveformSample} from '../audio/waveformEngine.ts';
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

export interface JourneyWorldController {
  renderTick: (
    now: number,
    dt: number,
    sample: WaveformSample,
    journeyProgress: number,
    musicAwakened: boolean,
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
    new THREE.Vector3(0, 0, -2.6),
    new THREE.Vector3(-2.6, 0.85, -18),
    new THREE.Vector3(-4.5, -0.75, -34),
    new THREE.Vector3(-0.6, -1.65, -50),
    new THREE.Vector3(4.3, 0.65, -66),
    new THREE.Vector3(4.9, 1.9, -82),
    new THREE.Vector3(0.9, 0.85, -98),
    new THREE.Vector3(-2.2, -0.45, -112),
    new THREE.Vector3(0, 0, -124),
  ]);

  const spiralSamples = 180;
  const frenet = tunnelCurve.computeFrenetFrames(spiralSamples, false);
  const spiralPtsA: THREE.Vector3[] = [];
  const spiralPtsB: THREE.Vector3[] = [];
  const _tmpV = new THREE.Vector3();

  for (let i = 0; i <= spiralSamples; i++) {
    const t = i / spiralSamples;
    const pt = tunnelCurve.getPointAt(t);
    const N = frenet.normals[i];
    const B = frenet.binormals[i];
    const angle = t * Math.PI * 10.5;
    const rad = 2.7 + Math.sin(t * Math.PI * 3) * 0.35;

    const ca = Math.cos(angle) * rad;
    const sa = Math.sin(angle) * rad;
    spiralPtsA.push(pt.clone().addScaledVector(N, ca).addScaledVector(B, sa));
    spiralPtsB.push(pt.clone().addScaledVector(N, -ca).addScaledVector(B, -sa));
  }

  const spiralCurveA = new THREE.CatmullRomCurve3(spiralPtsA);
  const spiralCurveB = new THREE.CatmullRomCurve3(spiralPtsB);
  const tubeGeoA = new THREE.TubeGeometry(spiralCurveA, 220, 0.036, 8, false);
  const tubeGeoB = new THREE.TubeGeometry(spiralCurveB, 220, 0.03, 8, false);
  const tubeMatA = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
  });
  const tubeMatB = new THREE.MeshBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: 0.66,
    toneMapped: false,
  });
  tunnelGroup.add(new THREE.Mesh(tubeGeoA, tubeMatA));
  tunnelGroup.add(new THREE.Mesh(tubeGeoB, tubeMatB));

  const gateCount = 22;
  const gateGeo = new THREE.TorusGeometry(2.9, 0.02, 10, 56);
  const gateMat = new THREE.MeshStandardMaterial({
    color: 0x818cf8,
    emissive: new THREE.Color(0x312e81),
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.16,
    envMap: studioEnv,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.56,
  });
  const gatesMesh = new THREE.InstancedMesh(gateGeo, gateMat, gateCount);
  gatesMesh.frustumCulled = false;
  tunnelGroup.add(gatesMesh);

  const starCount = 220;
  const starGeo = new THREE.OctahedronGeometry(0.068, 0);
  const starMat = new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false});
  const starsMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starsMesh.frustumCulled = false;

  const starSeeds = Array.from({length: starCount}, (_, i) => {
    const t = i / starCount;
    const center = tunnelCurve.getPointAt(t);
    const angle = i * 2.39996;
    const dist = 2.0 + (i % 5) * 0.95;
    return {
      x: center.x + Math.cos(angle) * dist,
      y: center.y + Math.sin(angle) * dist * 0.85,
      z: center.z,
      phase: i * 0.67,
      scale: 0.65 + (i % 4) * 0.38,
    };
  });

  const starColors = [
    new THREE.Color('#60a5fa'),
    new THREE.Color('#fb7185'),
    new THREE.Color('#2dd4bf'),
    new THREE.Color('#a5b4fc'),
  ];
  for (let i = 0; i < starCount; i++) {
    starsMesh.setColorAt(i, starColors[i % starColors.length]);
  }
  if (starsMesh.instanceColor) starsMesh.instanceColor.needsUpdate = true;
  tunnelGroup.add(starsMesh);

  interface GallerySculpture3D {
    group: THREE.Group;
    ringA: THREE.Mesh;
    ringB: THREE.Mesh;
    t: number;
    lateral: number;
    vertical: number;
  }

  const gPhotoGeo = new THREE.PlaneGeometry(1.76, 2.2);
  const gPlaqueGeo = new THREE.PlaneGeometry(1.42, 0.36);
  const gSlabGeo = new RoundedBoxGeometry(1.9, 2.34, 0.08, 3, 0.04);
  const gSlabMat = new THREE.MeshStandardMaterial({
    color: 0x0b1224,
    metalness: 0.9,
    roughness: 0.16,
    envMap: studioEnv,
    envMapIntensity: 1.8,
    fog: false,
  });
  const gRingAGeo = new THREE.TorusGeometry(1.42, 0.018, 12, 64);
  const gRingBGeo = new THREE.TorusGeometry(1.58, 0.012, 10, 64);

  const gPhotoTextures: THREE.CanvasTexture[] = [];
  const gPhotoMaterials: THREE.MeshBasicMaterial[] = [];
  const gPlaqueTextures: THREE.CanvasTexture[] = [];
  const gPlaqueMaterials: THREE.MeshBasicMaterial[] = [];
  const gRingMaterials: THREE.MeshBasicMaterial[] = [];

  const gallerySculptures: GallerySculpture3D[] = galleryPhotos.slice(0, 4).map((photo, idx) => {
    const group = new THREE.Group();
    const slab = new THREE.Mesh(gSlabGeo, gSlabMat);
    group.add(slab);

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
    frontPhoto.position.z = 0.045;
    group.add(frontPhoto);

    const backPhoto = new THREE.Mesh(gPhotoGeo, pMat);
    backPhoto.position.z = -0.045;
    backPhoto.rotation.y = Math.PI;
    group.add(backPhoto);

    // Floating 3D-space nickname plaque anchored directly beneath portrait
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
    group.add(plaqueMesh);

    const ringMatA = new THREE.MeshBasicMaterial({
      color: idx % 2 === 0 ? 0x60a5fa : 0xfb7185,
      transparent: true,
      opacity: 0.84,
      toneMapped: false,
      fog: false,
    });
    const ringMatB = new THREE.MeshBasicMaterial({
      color: idx % 2 === 0 ? 0xfb7185 : 0x2dd4bf,
      transparent: true,
      opacity: 0.62,
      toneMapped: false,
      fog: false,
    });
    gRingMaterials.push(ringMatA, ringMatB);

    const ringA = new THREE.Mesh(gRingAGeo, ringMatA);
    ringA.scale.set(0.95, 1.12, 1);
    group.add(ringA);

    const ringB = new THREE.Mesh(gRingBGeo, ringMatB);
    ringB.scale.set(1.02, 1.18, 1);
    group.add(ringB);

    tunnelGroup.add(group);
    return {
      group,
      ringA,
      ringB,
      t: 0.56 + idx * 0.115,
      lateral: idx % 2 === 0 ? -1.42 : 1.42,
      vertical: idx % 2 === 0 ? 0.14 : -0.14,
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
    ) {
      if (isLost) return;

      const p = Math.max(0, Math.min(1, journeyProgress));
      lastProgress = p;
      animClock += dt * (sample.isPlaying ? 1.35 + sample.mid * 1.45 : 0.45);
      hoverX = THREE.MathUtils.damp(hoverX, hoverTargetX, 5, dt);
      hoverY = THREE.MathUtils.damp(hoverY, hoverTargetY, 5, dt);

      pulseLight.position.set(
        Math.cos(animClock * 0.7) * 3.2,
        1.4 + Math.sin(animClock * 1.1) * 0.9,
        3.0 + Math.sin(animClock * 0.5) * 1.0,
      );
      pulseLight.intensity = 1.6 + sample.beatPulse * 2.2;

      const exitOutMix = THREE.MathUtils.smoothstep(p, 0.96, 1.0);
      const cosmosMix = THREE.MathUtils.smoothstep(p, 0.34, 0.46) * (1 - exitOutMix);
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
          THREE.MathUtils.lerp(0.008, 0.015, cosmosMix),
          0.006,
          loveMix,
        );
      }

      seamGlowMat.opacity = 0.46 + sample.beatPulse * 0.48;
      seamGlowMat.color.setHex(sample.beatPulse > 0.5 ? 0xf43f5e : 0x3b82f6);

      const aspect = camera.aspect || 1;
      const isNarrow = aspect < 0.9;
      // Only the centered floating cube remains on the landing stage
      const landingShiftX = 0;
      heroTextGroup.visible = false;

      // -----------------------------------------------------------------------
      // ACT 1 (0.00..0.34): SLANTED 6-FACE CUBE ROTATION TOUR
      // -----------------------------------------------------------------------
      const act1End = 0.34;
      const act2End = 0.44;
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
        _deltaQ.setFromAxisAngle(_axisY, Math.sin(animClock * 0.45) * 0.055 * dt);
        dragOffsetQuat.multiply(_deltaQ);
      }

      _combinedQuat.copy(dragOffsetQuat).multiply(scrollBaseQuat);
      cubeGroup.quaternion.slerp(_combinedQuat, 1 - Math.exp(-10 * dt));

      const cubePulse = 1 + sample.beatPulse * 0.04 + sample.bass * 0.025;
      cubeGroup.scale.setScalar(cubePulse);
      const cubeY = Math.sin(animClock * 0.95) * 0.045 + sample.beatPulse * 0.025;
      cubeGroup.position.set(landingShiftX, cubeY, 0);

      // Bottom ring/halo removed so the floating cube stands completely clean
      stageHaloGroup.visible = false;

      // Portal Iris Bloom during Face 6 Zoom Transition (p: 0.34..0.52)
      const showPortalIris = p > 0.32 && p < 0.54;
      portalIrisGroup.visible = showPortalIris;
      if (showPortalIris) {
        const irisEnv = Math.sin(
          THREE.MathUtils.clamp((p - 0.32) / 0.22, 0, 1) * Math.PI,
        );
        portalRingMatA.opacity = irisEnv * 0.78;
        portalRingMatB.opacity = irisEnv * 0.72;
        portalRingA.rotation.z = animClock * 0.9;
        portalRingB.rotation.z = -animClock * 1.2;
        portalRingA.scale.setScalar(0.85 + irisEnv * 0.65 + sample.beatPulse * 0.12);
        portalRingB.scale.setScalar(0.75 + irisEnv * 0.55 + sample.bass * 0.14);
      }

      // -----------------------------------------------------------------------
      // CAMERA JOURNEY
      // -----------------------------------------------------------------------
      let targetFov = isNarrow ? 44 : 38;

      const applyCubeSplit = (splitAmount: number, fadeAlpha = 1) => {
        const eased = splitAmount * splitAmount * (3 - 2 * splitAmount);
        // Hide solid inner core immediately as panels begin separating so you dive inside!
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
        panelEdgeMat.transparent = fadeAlpha < 0.99;
        panelEdgeMat.opacity = fadeAlpha;
        chassisMat.transparent = fadeAlpha < 0.99;
        chassisMat.opacity = fadeAlpha;
        seamGlowMat.opacity = (0.46 + sample.beatPulse * 0.48) * fadeAlpha;
        faceMaterials.forEach((m) => {
          m.transparent = fadeAlpha < 0.99;
          m.opacity = fadeAlpha;
        });
      };

      if (p <= act1End) {
        cubeGroup.visible = true;
        applyCubeSplit(0, 1);
        camera.position.set(hoverX * 0.18, 0.14 - hoverY * 0.12, isNarrow ? 8.6 : 7.05);
        camera.lookAt(0, 0.1, 0);
      } else if (p <= act2End) {
        const u2 = (p - act1End) / (act2End - act1End);
        const smoothU2 = u2 * u2 * (3 - 2 * u2);
        const startZ = isNarrow ? 8.6 : 7.05;
        // Split the 6 faces wide open BEFORE/AS we fly cleanly inside the cube!
        const splitU = THREE.MathUtils.clamp(u2 / 0.72, 0, 1);
        const zoomZ = THREE.MathUtils.lerp(startZ, -3.2, smoothU2);
        targetFov = THREE.MathUtils.lerp(
          isNarrow ? 44 : 38,
          64,
          Math.sin(u2 * Math.PI * 0.85),
        );

        cubeGroup.visible = u2 < 0.94;
        const portalFade = u2 < 0.62 ? 1 : Math.max(0, 1 - (u2 - 0.62) / 0.32);
        applyCubeSplit(splitU, portalFade);

        camera.position.set(0, THREE.MathUtils.lerp(0.14, 0, smoothU2), zoomZ);
        camera.lookAt(0, 0, zoomZ - 14);
      } else if (p <= actTunnelEnd) {
        cubeGroup.visible = false;
        const u3 = (p - act2End) / (actTunnelEnd - act2End);
        tunnelCurve.getPointAt(u3, _pos);
        tunnelCurve.getPointAt(Math.min(1, u3 + 0.065), _lookPos);
        tunnelCurve.getTangentAt(u3, _tan);

        camera.position.copy(_pos);
        camera.position.y += Math.sin(animClock * 2.1) * 0.025 * sample.bass;
        camera.lookAt(_lookPos);
        camera.rotation.z += -_tan.x * 0.44;
        targetFov = (isNarrow ? 58 : 54) + sample.bass * 3.5;
      } else if (p <= actBookEnd) {
        cubeGroup.visible = false;
        const u4 = Math.min(1, (p - actTunnelEnd) / 0.055);
        const smoothU4 = u4 * u4 * (3 - 2 * u4);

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

        const camZ = THREE.MathUtils.lerp(22, fitZ, smoothU4);
        const camY = THREE.MathUtils.lerp(1.2, 0.04, smoothU4);
        const camX = THREE.MathUtils.lerp(-2.4, 0, smoothU4);

        camera.position.set(camX, camY, auroraCenterZ + camZ);
        camera.lookAt(0, 0, auroraCenterZ);
        targetFov = baseFovDeg + sample.beatPulse * 0.35;
      } else {
        // EXIT ACT (0.955..1.00): Come back outside the cube & watch the 6 split faces seal shut!
        const uExit = THREE.MathUtils.clamp((p - actBookEnd) / (1 - actBookEnd), 0, 1);
        const smoothExit = uExit * uExit * (3 - 2 * uExit);

        cubeGroup.visible = true;
        cubeGroup.position.set(0, Math.sin(animClock * 0.85) * 0.04, 0);
        cubeGroup.scale.setScalar(1 + sample.beatPulse * 0.03);
        const exitQuat = faceQuats[0];
        cubeGroup.quaternion.slerp(exitQuat, 1 - Math.exp(-8 * dt));

        // Start split wide open around us, then close smoothly shut as we pull back outside
        const exitSplit = 1 - THREE.MathUtils.smoothstep(uExit, 0.25, 0.96);
        const exitAlpha = THREE.MathUtils.smoothstep(uExit, 0.04, 0.32);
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
      // TUNNEL GATES, STARS & 4 REAL 3D PORTRAIT SCULPTURES (Acts 2..4)
      // -----------------------------------------------------------------------
      const showTunnel = p > 0.32 && p < 0.88;
      tunnelGroup.visible = showTunnel;
      if (showTunnel) {
        for (let i = 0; i < gateCount; i++) {
          const t = (i + 1) / (gateCount + 1);
          tunnelCurve.getPointAt(t, _pos);
          tunnelCurve.getTangentAt(t, _tan);
          _quat.setFromUnitVectors(_zAxis, _tan);
          _tmpV.set(0, 0, animClock * 0.25 + i * 0.3);
          _euler.set(_tmpV.x, _tmpV.y, _tmpV.z);
          _deltaQ.setFromEuler(_euler);
          _quat.multiply(_deltaQ);
          const gateScale = 1 + sample.beatPulse * 0.1 + Math.sin(animClock * 1.4 + i) * 0.05;
          _scl.set(gateScale, gateScale, 1);
          _mat4.compose(_pos, _quat, _scl);
          gatesMesh.setMatrixAt(i, _mat4);
        }
        gatesMesh.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < starCount; i++) {
          const s = starSeeds[i];
          const twinkle = s.scale * (0.75 + sample.treble * 0.85 + sample.beatPulse * 0.45);
          _pos.set(
            s.x + Math.sin(animClock * 0.7 + s.phase) * 0.18,
            s.y + Math.cos(animClock * 0.6 + s.phase) * 0.18,
            s.z,
          );
          _euler.set(animClock * 0.5 + s.phase, animClock * 0.4, 0);
          _quat.setFromEuler(_euler);
          _scl.setScalar(twinkle);
          _mat4.compose(_pos, _quat, _scl);
          starsMesh.setMatrixAt(i, _mat4);
        }
        starsMesh.instanceMatrix.needsUpdate = true;

        for (let idx = 0; idx < gallerySculptures.length; idx++) {
          const sc = gallerySculptures[idx];
          sampleTunnelFn(sc.t, sc.lateral, sc.vertical, _pos);
          _toPortrait.copy(_pos).sub(camera.position);
          const dist = _toPortrait.length();
          const centerPull = Math.exp(-Math.pow((dist - 7.4) / 5.2, 2));

          const adjLat = sc.lateral * (1 - centerPull * 0.72);
          const adjVert =
            sc.vertical * (1 - centerPull * 0.65) +
            Math.sin(animClock * 0.85 + idx) * (0.08 + sample.mid * 0.09);
          sampleTunnelFn(sc.t, adjLat, adjVert, _pos);

          sc.group.position.copy(_pos);
          sc.group.lookAt(camera.position);
          sc.group.rotateY(
            (idx % 2 === 0 ? 0.2 : -0.2) * (1 - centerPull * 0.75) +
              Math.sin(animClock * 0.7 + idx) * 0.1,
          );
          const pScale =
            THREE.MathUtils.clamp(0.86 + centerPull * 0.34, 0.8, 1.25) *
            (1 + sample.beatPulse * 0.055);
          sc.group.scale.setScalar(pScale);

          sc.ringA.rotation.set(
            Math.sin(animClock * 0.9 + idx) * 0.42,
            Math.cos(animClock * 0.7 + idx) * 0.35,
            animClock * 0.55 + idx,
          );
          sc.ringB.rotation.set(
            Math.cos(animClock * 0.75 + idx) * 0.48,
            Math.sin(animClock * 0.95 + idx) * 0.38,
            -animClock * 0.42 - idx,
          );
        }
      }

      // -----------------------------------------------------------------------
      // AURORA WEBGL SANCTUARY TICK
      // -----------------------------------------------------------------------
      const showAurora = p > 0.64 && p < 0.972;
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

        // Fade in the 3D book over smoked obsidian desk, then fade out gracefully before exiting the cube
        const passportFadeIn = THREE.MathUtils.smoothstep(p, 0.73, 0.785);
        const passportFadeOut = 1 - THREE.MathUtils.smoothstep(p, 0.945, 0.966);
        const passportReveal = passportFadeIn * passportFadeOut;
        passport3d.setVisibility(passportReveal);

        // Calm, unhurried scroll-driven page opening & turning across all 7 spreads
        if (p >= 0.75 && p <= 0.955) {
          let scrollSpread = 0;
          if (p >= 0.93) scrollSpread = 7;
          else if (p >= 0.908) scrollSpread = 6;
          else if (p >= 0.886) scrollSpread = 5;
          else if (p >= 0.864) scrollSpread = 4;
          else if (p >= 0.842) scrollSpread = 3;
          else if (p >= 0.82) scrollSpread = 2;
          else if (p >= 0.795) scrollSpread = 1;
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
      tubeGeoA.dispose();
      tubeGeoB.dispose();
      tubeMatA.dispose();
      tubeMatB.dispose();
      gateGeo.dispose();
      gateMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      gPhotoGeo.dispose();
      gPlaqueGeo.dispose();
      gSlabGeo.dispose();
      gSlabMat.dispose();
      gRingAGeo.dispose();
      gRingBGeo.dispose();
      gPhotoMaterials.forEach((m) => m.dispose());
      gPhotoTextures.forEach((t) => t.dispose());
      gPlaqueMaterials.forEach((m) => m.dispose());
      gPlaqueTextures.forEach((t) => t.dispose());
      gRingMaterials.forEach((m) => m.dispose());
      oceanGeo.dispose();
      oceanMat.dispose();
      curtainGeo.dispose();
      curtainMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      passport3d.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
