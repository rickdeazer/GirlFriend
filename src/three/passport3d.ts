import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {drawBloodHeart, drawCrimsonCrescent, drawCrimsonRose, drawInkKnot} from '../art/crimsonInkArt.ts';
import {playPageFlipSound} from '../audio/pageFlipSound.ts';
import {CUSTOM_ASSETS} from '../config/assets.ts';
import type {PassportBookData, PassportPolaroid} from '../config/passportConfig.ts';

export interface StampTooltipInfo {
  title: string;
  detail: string;
  active: boolean;
  color: string;
  x: number;
  y: number;
}

export interface PassportHoverResult {
  cursor: 'grab' | 'pointer';
  tooltip: StampTooltipInfo | null;
}

export interface Passport3DController {
  root: THREE.Group;
  cuttingMatGroup: THREE.Group;
  setVisibility: (alpha: number) => void;
  setDropPose: (offsetY: number, pitchOffset: number, rollOffset: number, scaleMul: number) => void;
  setScrollSpread: (spread: number) => void;
  getOpenFactor: () => number;
  getBookDimensions: () => {coverW: number; coverH: number; openW: number};
  rotateBy: (dx: number, dy: number) => void;
  resetRotation: () => void;
  flipNext: () => void;
  flipPrev: () => void;
  releaseButterflies: () => void;
  getSpread: () => number;
  handleTap: (clientX: number, clientY: number, camera: THREE.PerspectiveCamera) => boolean;
  handleHover: (
    clientX: number,
    clientY: number,
    camera: THREE.PerspectiveCamera,
    rect: DOMRect,
  ) => PassportHoverResult;
  tick: (dt: number, animClock: number, beatPulse: number) => void;
  dispose: () => void;
}

const PAGE_W = 2.66;
const PAGE_H = 3.74;
const COVER_OVERHANG_X = 0.12;
const COVER_OVERHANG_Y = 0.14;
const COVER_W = PAGE_W + COVER_OVERHANG_X;
const COVER_H = PAGE_H + COVER_OVERHANG_Y;
const COVER_THICK = 0.088;
const PAGE_TEX_W = 768;
const PAGE_TEX_H = 1080;

// Exact Z stack layout for 7 hinged leaves (zero overlap, zero blank slab occlusion!)
// Back cover board: center -0.220, outer back -0.264, inner face -0.176
const BACK_BOARD_Z = -0.22;
const FRONT_BOARD_CLOSED_Z = 0.145; // inner +0.101, outer +0.189
const SPINE_MID_Z = (BACK_BOARD_Z + FRONT_BOARD_CLOSED_Z) * 0.5; // -0.0375
const SPINE_RADIUS = (FRONT_BOARD_CLOSED_Z - BACK_BOARD_Z + COVER_THICK) * 0.5; // 0.2265

const RIGHT_LEAF_Z = [FRONT_BOARD_CLOSED_Z, -0.005, -0.03, -0.055, -0.08, -0.105, -0.13];
const LEFT_LEAF_Z = [BACK_BOARD_Z, -0.13, -0.105, -0.08, -0.055, -0.03, -0.005];

// Default hero resting orientation (direct-follow YXZ Euler angles — zero wild spin/roll)
const HERO_PITCH = -0.08;
const HERO_YAW = -0.2;
const MAX_PITCH = 1.15;

// Pre-allocated math helpers (zero GC in render loop)
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPaperTooth(ctx: CanvasRenderingContext2D, w: number, h: number, light = true): void {
  ctx.save();
  // Subtle laid cotton fibers
  for (let i = 0; i < 1400; i++) {
    const px = seededRand(i * 1.7) * w;
    const py = seededRand(i * 3.1 + 19) * h;
    const len = 1.5 + seededRand(i * 5.3) * 6;
    const ang = seededRand(i * 7.7) * Math.PI;
    ctx.strokeStyle = light
      ? i % 3 === 0
        ? 'rgba(72, 54, 46, 0.042)'
        : 'rgba(255, 252, 245, 0.08)'
      : 'rgba(255, 240, 232, 0.032)';
    ctx.lineWidth = 0.8 + (i % 2) * 0.4;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGutterShadow(ctx: CanvasRenderingContext2D, w: number, h: number, onLeft: boolean): void {
  ctx.save();
  const g = onLeft
    ? ctx.createLinearGradient(0, 0, w * 0.14, 0)
    : ctx.createLinearGradient(w, 0, w * 0.86, 0);
  g.addColorStop(0, 'rgba(18, 8, 12, 0.24)');
  g.addColorStop(0.35, 'rgba(18, 8, 12, 0.08)');
  g.addColorStop(1, 'rgba(18, 8, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(onLeft ? 0 : w * 0.86, 0, w * 0.14, h);
  ctx.restore();
}

/**
 * Generates authentic pebbled goatskin/morocco leather PBR maps (bump + roughness + albedo tile).
 */
function createLeatherPBRMaps(maxAniso: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  albedoMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoC, aCtx] = createCanvas(size, size);
  const [bumpC, bCtx] = createCanvas(size, size);
  const [roughC, rCtx] = createCanvas(size, size);

  // Base tones
  aCtx.fillStyle = '#5c1024';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4'; // matte crevices ~0.83
  rCtx.fillRect(0, 0, size, size);

  // Organic fine linen cloth micro-weave underneath leather grain
  aCtx.strokeStyle = 'rgba(22, 2, 8, 0.12)';
  bCtx.strokeStyle = 'rgba(90, 90, 90, 0.22)';
  aCtx.lineWidth = 1;
  bCtx.lineWidth = 1;
  for (let i = 0; i < size; i += 6) {
    aCtx.beginPath();
    aCtx.moveTo(i, 0);
    aCtx.lineTo(i, size);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.moveTo(0, i);
    aCtx.lineTo(size, i);
    aCtx.stroke();
  }

  // Packed organic leather pebbles (cell-like rounded bumps)
  const cells = 28;
  const step = size / cells;
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const seed = cy * 137 + cx * 31;
      const jitterX = (seededRand(seed + 1) - 0.5) * step * 0.58;
      const jitterY = (seededRand(seed + 2) - 0.5) * step * 0.58;
      const px = cx * step + step * 0.5 + jitterX;
      const py = cy * step + step * 0.5 + jitterY;
      const rx = step * (0.34 + seededRand(seed + 3) * 0.2);
      const ry = step * (0.32 + seededRand(seed + 4) * 0.22);
      const rot = seededRand(seed + 5) * Math.PI;
      const height = 0.55 + seededRand(seed + 6) * 0.45;

      // Tile across edges seamlessly
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const tx = px + ox;
          const ty = py + oy;
          if (tx < -rx * 2 || tx > size + rx * 2 || ty < -ry * 2 || ty > size + ry * 2) continue;

          // Bump pebble dome
          bCtx.save();
          bCtx.translate(tx, ty);
          bCtx.rotate(rot);
          bCtx.scale(rx, ry);
          const bg = bCtx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
          const hi = Math.round(140 + height * 105);
          bg.addColorStop(0, `rgb(${hi},${hi},${hi})`);
          bg.addColorStop(0.68, `rgb(${Math.round(hi * 0.65)},${Math.round(hi * 0.65)},${Math.round(hi * 0.65)})`);
          bg.addColorStop(1, 'rgba(30,30,30,0)');
          bCtx.fillStyle = bg;
          bCtx.beginPath();
          bCtx.arc(0, 0, 1, 0, Math.PI * 2);
          bCtx.fill();
          bCtx.restore();

          // Roughness burnished peaks (smoother) vs matte valleys
          rCtx.save();
          rCtx.translate(tx, ty);
          rCtx.rotate(rot);
          rCtx.scale(rx, ry);
          const rg = rCtx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
          const rv = Math.round(150 - height * 36); // ~0.45..0.58 on pebble crown
          rg.addColorStop(0, `rgb(${rv},${rv},${rv})`);
          rg.addColorStop(0.75, 'rgba(205,205,205,0.45)');
          rg.addColorStop(1, 'rgba(218,218,218,0)');
          rCtx.fillStyle = rg;
          rCtx.beginPath();
          rCtx.arc(0, 0, 1, 0, Math.PI * 2);
          rCtx.fill();
          rCtx.restore();

          // Albedo subtle sheen tint variation
          aCtx.save();
          aCtx.translate(tx, ty);
          aCtx.rotate(rot);
          aCtx.scale(rx, ry);
          const ag = aCtx.createRadialGradient(-0.1, -0.1, 0.05, 0, 0, 1);
          const shade = seededRand(seed + 9);
          ag.addColorStop(
            0,
            shade > 0.5 ? 'rgba(138, 30, 56, 0.36)' : 'rgba(108, 20, 42, 0.28)',
          );
          ag.addColorStop(0.78, 'rgba(60, 8, 20, 0.14)');
          ag.addColorStop(1, 'rgba(30, 3, 10, 0)');
          aCtx.fillStyle = ag;
          aCtx.beginPath();
          aCtx.arc(0, 0, 1, 0, Math.PI * 2);
          aCtx.fill();
          aCtx.restore();
        }
      }
    }
  }

  // Fine natural leather pores & soft age creases
  for (let i = 0; i < 42; i++) {
    const x0 = seededRand(i * 19.3) * size;
    const y0 = seededRand(i * 11.7) * size;
    const len = 28 + seededRand(i * 7.1) * 76;
    const ang = (seededRand(i * 23.9) - 0.5) * Math.PI * 0.65;
    aCtx.strokeStyle = 'rgba(22, 2, 8, 0.22)';
    bCtx.strokeStyle = 'rgba(24, 24, 24, 0.45)';
    aCtx.lineWidth = 1;
    bCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x0, y0);
    aCtx.quadraticCurveTo(
      x0 + Math.cos(ang + 0.18) * len * 0.5,
      y0 + Math.sin(ang + 0.18) * len * 0.5,
      x0 + Math.cos(ang) * len,
      y0 + Math.sin(ang) * len,
    );
    aCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.quadraticCurveTo(
      x0 + Math.cos(ang + 0.18) * len * 0.5,
      y0 + Math.sin(ang + 0.18) * len * 0.5,
      x0 + Math.cos(ang) * len,
      y0 + Math.sin(ang) * len,
    );
    bCtx.stroke();
  }

  const albedoMap = new THREE.CanvasTexture(albedoC);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.repeat.set(1.6, 2.2);
  albedoMap.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.6, 2.2);
  bumpMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1.6, 2.2);
  roughnessMap.anisotropy = maxAniso;

  return {albedoMap, bumpMap, roughnessMap};
}

/**
 * Generates seamless textured spine leather canvas with subtle blind-tooled horizontal bands
 * and faint antique gold hairline fillets (zero glued-on horizontal metal bars!).
 */
function createSpineLeatherTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 1024;
  const [c, ctx] = createCanvas(w, h);
  const [bc, bCtx] = createCanvas(w, h);

  // Deep oxblood leather with subtle vertical cylinder curvature shading
  const base = ctx.createLinearGradient(0, 0, w, 0);
  base.addColorStop(0, '#2a040e');
  base.addColorStop(0.14, '#500d1e');
  base.addColorStop(0.5, '#6c142a');
  base.addColorStop(0.86, '#4b0c1c');
  base.addColorStop(1, '#26030c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#555555';
  bCtx.fillRect(0, 0, w, h);

  // Leather micro-pebble grain on spine
  for (let i = 0; i < 4200; i++) {
    const px = seededRand(i * 3.31) * w;
    const py = seededRand(i * 7.13) * h;
    const r = 1.2 + seededRand(i * 11.7) * 2.6;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 2, 6, 0.24)' : 'rgba(155, 42, 70, 0.14)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    bCtx.fillStyle = i % 2 === 0 ? '#303030' : '#a8a8a8';
    bCtx.beginPath();
    bCtx.arc(px, py, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Subtle recessed French-joint hinge lines near left/right spine edges
  [44, w - 44].forEach((hx) => {
    const hg = ctx.createLinearGradient(hx - 10, 0, hx + 10, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)');
    hg.addColorStop(0.5, 'rgba(12,1,4,0.68)');
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(hx - 10, 0, 20, h);
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(hx - 4, 0, 8, h);
  });

  // Authentic blind-tooled raised cord shadow grooves & ultra-fine gold fillet hairlines
  const bandYs = [150, 320, 512, 704, 874];
  bandYs.forEach((by) => {
    // Soft leather swell above & shadow below (real bound book cord under leather)
    const swell = ctx.createLinearGradient(0, by - 22, 0, by + 22);
    swell.addColorStop(0, 'rgba(12, 1, 5, 0)');
    swell.addColorStop(0.28, 'rgba(14, 2, 6, 0.42)');
    swell.addColorStop(0.5, 'rgba(165, 58, 84, 0.34)');
    swell.addColorStop(0.74, 'rgba(14, 2, 6, 0.48)');
    swell.addColorStop(1, 'rgba(12, 1, 5, 0)');
    ctx.fillStyle = swell;
    ctx.fillRect(46, by - 22, w - 92, 44);

    // Bump ridge
    const bs = bCtx.createLinearGradient(0, by - 18, 0, by + 18);
    bs.addColorStop(0, 'rgba(85,85,85,0)');
    bs.addColorStop(0.5, 'rgba(245,245,245,0.95)');
    bs.addColorStop(1, 'rgba(85,85,85,0)');
    bCtx.fillStyle = bs;
    bCtx.fillRect(46, by - 18, w - 92, 36);

    // Whisper-thin pressed gold tooling lines flanking each cord
    ctx.strokeStyle = 'rgba(222, 185, 108, 0.48)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(64, by - 18);
    ctx.lineTo(w - 64, by - 18);
    ctx.moveTo(64, by + 18);
    ctx.lineTo(w - 64, by + 18);
    ctx.stroke();
  });

  // Top & bottom subtle gold trim lines
  [44, h - 44].forEach((ty) => {
    ctx.strokeStyle = 'rgba(222, 185, 108, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(58, ty);
    ctx.lineTo(w - 58, ty);
    ctx.stroke();
  });

  // Quiet vertical spine title: LOVE NOTES
  ctx.save();
  ctx.translate(w * 0.5, 430);
  ctx.rotate(-Math.PI * 0.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(232, 198, 122, 0.88)';
  ctx.font = '400 34px "Instrument Serif", Georgia, serif';
  ctx.fillText('L O V E   N O T E S', 0, 0);
  ctx.restore();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.anisotropy = maxAniso;
  return {map, bumpMap};
}

function createHeadbandTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 32);
  for (let x = 0; x < 128; x += 8) {
    ctx.fillStyle = (x / 8) % 2 === 0 ? '#efe4d0' : '#8e1b33';
    ctx.fillRect(x, 0, 8, 32);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 24, 128, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Smoked obsidian / charcoal-slate studio desk backdrop — strong contrast against crimson leather book!
 */
function createSmokedDeskTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(1024, 1024);

  const bg = ctx.createRadialGradient(512, 470, 50, 512, 512, 720);
  bg.addColorStop(0, '#2a282c');
  bg.addColorStop(0.45, '#19181b');
  bg.addColorStop(0.82, '#100f12');
  bg.addColorStop(1, '#09080a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle matte stone/desk micro-grain
  for (let i = 0; i < 4200; i++) {
    const px = seededRand(i * 1.91) * 1024;
    const py = seededRand(i * 4.73) * 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 244, 0.018)' : 'rgba(0, 0, 0, 0.06)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Ultra-subtle architectural drafting hairlines (neutral warm stone, zero red!)
  const step = 64;
  ctx.strokeStyle = 'rgba(235, 228, 218, 0.03)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 1024; i += step) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Tactile oxblood-crimson leather Front Cover — simple real book edition:
 * FIRST EDITION · LOVE NOTES · Written by Rick · MMXXVI.
 */
function createFrontCoverTextures(
  _ownerName: string,
  maxAniso: number,
): {map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture} {
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;
  const [c, ctx] = createCanvas(w, h);
  const [bc, bCtx] = createCanvas(w, h);
  const [rc, rCtx] = createCanvas(w, h);

  // Rich antique oxblood-crimson dyed leather
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#6e142a');
  grad.addColorStop(0.45, '#520d1f');
  grad.addColorStop(1, '#2d0611');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, w, h);

  // Soft edge patina (natural darkening near board edges & worn spine hinge)
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.44, w * 0.16, w * 0.5, h * 0.5, h * 0.72);
  vig.addColorStop(0, 'rgba(195, 72, 102, 0.14)');
  vig.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(14, 1, 5, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Deep tactile goatskin pebble grain baked onto cover board
  const cellsX = 46;
  const cellsY = 64;
  const sx = w / cellsX;
  const sy = h / cellsY;
  for (let cy = 0; cy < cellsY; cy++) {
    for (let cx = 0; cx < cellsX; cx++) {
      const seed = cy * 97 + cx * 43;
      const px = (cx + 0.5 + (seededRand(seed + 1) - 0.5) * 0.55) * sx;
      const py = (cy + 0.5 + (seededRand(seed + 2) - 0.5) * 0.55) * sy;
      const rad = 4.2 + seededRand(seed + 3) * 4.5;
      const elev = 0.5 + seededRand(seed + 4) * 0.5;

      const shade = seededRand(seed + 5);
      ctx.fillStyle =
        shade > 0.48
          ? `rgba(142, 34, 62, ${(0.08 + elev * 0.12).toFixed(3)})`
          : `rgba(22, 2, 8, ${(0.12 + elev * 0.14).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.76, 0, Math.PI * 2);
      ctx.fill();

      const bv = Math.round(115 + elev * 115);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.beginPath();
      bCtx.arc(px, py, rad * 0.72, 0, Math.PI * 2);
      bCtx.fill();

      const rv = Math.round(178 - elev * 44);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.beginPath();
      rCtx.arc(px, py, rad * 0.72, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  // Subtle bookcloth/leather French-joint hinge groove on left side
  const crease = ctx.createLinearGradient(28, 0, 54, 0);
  crease.addColorStop(0, 'rgba(0,0,0,0.62)');
  crease.addColorStop(0.42, 'rgba(0,0,0,0.22)');
  crease.addColorStop(0.68, 'rgba(255,220,210,0.08)');
  crease.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crease;
  ctx.fillRect(28, 0, 26, h);
  bCtx.fillStyle = '#141414';
  bCtx.fillRect(30, 0, 10, h);

  // Blind-debossed rectangular border frame + delicate inset gold hairline
  ctx.strokeStyle = 'rgba(18, 2, 7, 0.58)';
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, 68, 56, w - 122, h - 112, 10);
  ctx.stroke();
  bCtx.strokeStyle = '#121212';
  bCtx.lineWidth = 6;
  drawRoundedRect(bCtx, 68, 56, w - 122, h - 112, 10);
  bCtx.stroke();

  ctx.strokeStyle = 'rgba(222, 188, 114, 0.56)';
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, 78, 66, w - 142, h - 132, 6);
  ctx.stroke();
  rCtx.strokeStyle = '#555555';
  rCtx.lineWidth = 2.5;
  drawRoundedRect(rCtx, 78, 66, w - 142, h - 132, 6);
  rCtx.stroke();

  // Warm pressed gold foil gradient
  const goldGrad = ctx.createLinearGradient(160, 420, w - 140, 560);
  goldGrad.addColorStop(0, '#b88b3a');
  goldGrad.addColorStop(0.35, '#e8c77b');
  goldGrad.addColorStop(0.54, '#fff1c8');
  goldGrad.addColorStop(0.75, '#d7ad56');
  goldGrad.addColorStop(1, '#9e7226');

  const cx = w * 0.5 + 8;

  // Top book edition eyebrow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(232, 198, 122, 0.72)';
  ctx.fillText('B A B E S   E D I T I O N', cx, h * 0.255);

  // Main debossed + hot-foil gold book title: LOVE NOTES
  const titleLines = ['LOVE', 'DIARY'];
  const drawTitle = (targetCtx: CanvasRenderingContext2D, fill: string | CanvasGradient, dy = 0) => {
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.font = '400 116px "Instrument Serif", Georgia, serif';
    targetCtx.fillStyle = fill;
    targetCtx.fillText(titleLines[0], cx, h * 0.405 + dy);
    targetCtx.fillText(titleLines[1], cx, h * 0.515 + dy);
  };
  drawTitle(ctx, 'rgba(12, 1, 5, 0.74)', 3);
  drawTitle(ctx, goldGrad, 0);
  drawTitle(bCtx, '#0e0e0e', 0);
  drawTitle(rCtx, '#2d2d2d', 0);

  // Ultra-minimal engraved rule below the title
  ctx.strokeStyle = 'rgba(232, 198, 122, 0.58)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 84, h * 0.605);
  ctx.lineTo(cx - 14, h * 0.605);
  ctx.moveTo(cx + 14, h * 0.605);
  ctx.lineTo(cx + 84, h * 0.605);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232, 198, 122, 0.82)';
  ctx.beginPath();
  ctx.arc(cx, h * 0.605, 3, 0, Math.PI * 2);
  ctx.fill();

  // Real author credit line
  ctx.font = 'italic 400 34px "Cormorant", "Newsreader", Georgia, serif';
  ctx.fillStyle = 'rgba(244, 224, 178, 0.9)';
  ctx.fillText('Written by Rick', cx, h * 0.665);
  rCtx.textAlign = 'center';
  rCtx.textBaseline = 'middle';
  rCtx.font = 'italic 400 34px "Cormorant", "Newsreader", Georgia, serif';
  rCtx.fillStyle = '#424242';
  rCtx.fillText('Written by Rick', cx, h * 0.665);

  // Subtle Roman numeral colophon at foot of cover
  ctx.font = '400 16px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(232, 198, 122, 0.58)';
  ctx.fillText('M A P U T O', cx, h * 0.845);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.anisotropy = maxAniso;
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.anisotropy = maxAniso;
  return {map, bumpMap, roughnessMap};
}

function createBackCoverOutsideTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;
  const [c, ctx] = createCanvas(w, h);
  const [bc, bCtx] = createCanvas(w, h);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#4f0d1e');
  grad.addColorStop(1, '#27050e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#555555';
  bCtx.fillRect(0, 0, w, h);

  // Matching leather pebble grain
  for (let i = 0; i < 3200; i++) {
    const px = seededRand(i * 2.13) * w;
    const py = seededRand(i * 5.71) * h;
    const r = 2 + seededRand(i * 8.3) * 3;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 30, 56, 0.14)' : 'rgba(18, 2, 7, 0.18)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    bCtx.fillStyle = i % 2 === 0 ? '#a6a6a6' : '#303030';
    bCtx.beginPath();
    bCtx.arc(px, py, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Quiet blind-debossed frame + tiny 2026 mark
  ctx.strokeStyle = 'rgba(18, 2, 7, 0.55)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 56, 56, w - 122, h - 112, 10);
  ctx.stroke();

  bCtx.strokeStyle = '#121212';
  bCtx.lineWidth = 5;
  drawRoundedRect(bCtx, 56, 56, w - 122, h - 112, 10);
  bCtx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(222, 188, 114, 0.62)';
  ctx.font = '400 20px "IBM Plex Mono", monospace';
  ctx.fillText('WRITTEN BY RICK · 2026', w * 0.48, h - 118);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.anisotropy = maxAniso;
  return {map, bumpMap};
}

function drawPolaroidPrint(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  cardW: number,
  cardH: number,
  polaroid: PassportPolaroid,
  captionSize = 36,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((polaroid.tiltDeg * Math.PI) / 180);

  ctx.shadowColor = 'rgba(16, 10, 12, 0.24)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#fefcf8';
  drawRoundedRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 4);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  ctx.strokeStyle = 'rgba(30, 20, 18, 0.08)';
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 4);
  ctx.stroke();

  const pad = Math.round(cardW * 0.048);
  const imgW = cardW - pad * 2;
  const imgH = cardH - pad - Math.round(cardH * 0.17);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-cardW * 0.5 + pad, -cardH * 0.5 + pad, imgW, imgH);
  ctx.clip();
  if (img) {
    const scale = Math.max(imgW / img.naturalWidth, imgH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(
      img,
      -cardW * 0.5 + pad + (imgW - dw) * 0.5,
      -cardH * 0.5 + pad + (imgH - dh) * 0.5,
      dw,
      dh,
    );
  } else {
    const bg = ctx.createLinearGradient(-imgW * 0.5, -imgH * 0.5, imgW * 0.5, imgH * 0.5);
    bg.addColorStop(0, '#e9dfd8');
    bg.addColorStop(1, '#d8c8be');
    ctx.fillStyle = bg;
    ctx.fillRect(-cardW * 0.5 + pad, -cardH * 0.5 + pad, imgW, imgH);
  }
  ctx.restore();

  // Translucent delicate tape strip
  ctx.save();
  ctx.translate(0, -cardH * 0.5);
  ctx.rotate(-0.04);
  ctx.fillStyle =
    polaroid.tapeTone === 'rose' ? 'rgba(182, 74, 92, 0.4)' : 'rgba(214, 186, 122, 0.46)';
  ctx.fillRect(-cardW * 0.18, -13, cardW * 0.36, 26);
  ctx.restore();

  if (polaroid.caption) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#231b1d';
    ctx.font = `italic 500 ${Math.round(captionSize * 0.86)}px "Cormorant", "Newsreader", Georgia, serif`;
    ctx.fillText(polaroid.caption, 0, cardH * 0.5 - Math.round(cardH * 0.085));
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// DISTINCT, SPARSE, ART-BOOK SPREADS (Zero sliders, zero Passport ID / MRZ)
// ---------------------------------------------------------------------------

/** Spread 1 Left (Inside Front Cover): Deep charcoal marbled silk endpaper + tiny gold 'M' + subtle ink rose */
function createEndpaperTexture(maxAniso: number, isMobile: boolean): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;

  const bg = ctx.createRadialGradient(w * 0.35, h * 0.3, 40, w * 0.5, h * 0.5, h * 0.8);
  bg.addColorStop(0, '#2a2427');
  bg.addColorStop(0.55, '#191517');
  bg.addColorStop(1, '#100d0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Delicate silk marbled waves
  ctx.save();
  for (let row = 0; row < 26; row++) {
    ctx.strokeStyle =
      row % 4 === 0 ? 'rgba(218, 186, 122, 0.075)' : 'rgba(240, 224, 212, 0.025)';
    ctx.lineWidth = 1.2 + (row % 3) * 0.6;
    ctx.beginPath();
    const baseY = row * (h / 24);
    for (let x = 0; x <= w; x += 20) {''
      const y = baseY + Math.sin(x * 0.011 + row * 0.65) * 26 + Math.cos(x * 0.022 - row * 0.4) * 10;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  drawGutterShadow(ctx, w, h, false);

ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillStyle = 'rgba(228, 196, 128, 0.78)';

// Scale font size dynamically based on screen width
const fontSize = isMobile ? Math.min(44, w * 0.11) : 72;
ctx.font = `italic 400 ${fontSize}px "Instrument Serif", Georgia, serif`;

// Passing (w * 0.9) as maxWidth prevents edge clipping on narrow screens
ctx.fillText('Mishelle Bonareri', w * 0.5, isMobile ? h * 0.5 : h * 0.45, w * 0.9);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Spread 1 Right (Leaf 1 Front): Pure alabaster cotton paper + large quiet portrait */
function drawPortraitOpeningPage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
): void {
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;
  ctx.fillStyle = '#f8f4ee';
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, true);

  drawPolaroidPrint(
    ctx,
    img,
    w * 0.52,
    h * 0.48,
    510,
    620,
    {url: '', caption: 'Kangu', date: '', tiltDeg: -1.8, tapeTone: 'gold'},
    46,
  );
}

/** Spread 2 Left (Leaf 1 Back): Blush-linen editorial typography — giant 365 */
function createNumeralBlushTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;

  ctx.fillStyle = '#f1e3df';
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, false);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5c0e22';
  ctx.font = '750 220px "Syne", "Space Grotesk", sans-serif';
  ctx.fillText('2027', w * 0.48, h * 0.47);

  ctx.fillStyle = '#3a2228';
  ctx.font = 'italic 400 38px "Newsreader", Georgia, serif';
  ctx.fillText('A new chapter of love.😘', w * 0.48, h * 0.61);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Spread 2 Right (Leaf 2 Front): Deep matte ink-charcoal page + whisper script */
function createInkWhisperTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;

  ctx.fillStyle = '#141114';
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, false);
  drawGutterShadow(ctx, w, h, true);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5ebe1';
  ctx.font = 'italic 400 68px "Cormorant", "Instrument Serif", Georgia, serif';
  ctx.fillText('Its all', w * 0.52, h * 0.465);
  ctx.fillText('about "US".', w * 0.52, h * 0.545);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Spread 3 Left (Leaf 2 Back): Real printed-book Love Letter from Rick */
function createLoveLetterPageTexture(maxAniso: number, isMobile: boolean): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;

  // Warm book-stock cream paper
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.46, 30, w * 0.5, h * 0.5, h * 0.72);
  bg.addColorStop(0, '#fcf8f1');
  bg.addColorStop(1, '#ede3d4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, false);

  const marginX = 92;

  if (!isMobile) {
    // Subtle printed book running head + rule
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(110, 26, 46, 0.56)';
    ctx.font = '400 15px "IBM Plex Mono", monospace';
    ctx.fillText('A   L E T T E R', w * 0.48, 96);
    ctx.strokeStyle = 'rgba(110, 26, 46, 0.2)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(w * 0.48 - 70, 120);
    ctx.lineTo(w * 0.48 + 70, 120);
    ctx.stroke();
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#24181b';
  ctx.font = 'italic 500 42px "Cormorant", "Newsreader", Georgia, serif';
  ctx.fillText('Kabebi aki usisome hii😹🙈🤭,,', marginX, 188);

  const paragraphs = [
    ['Lakini love is so powerful', 'I"ve never loved this much.','But ntadoo? already nshaa fall in'],
    ['mbona napenda haka katoto sana,', 'Sjai penda mtu hivi, neverrr!', 'Fk,, mbona najiongelesha', 'What if hakajui how much','I love her, n holding her arm'],
    ['Kwanza first time I hugged her,', 'stawai sahao aki, damnnn acha tuh', 'Perfection: si kakiuno, si baby face','si kasauti, si tumachoo..', 'Wuehh! aki maputo, haka aliumba!!!.'],
  ];

  ctx.font = '400 32px "Newsreader", "Cormorant", Georgia, serif';
  ctx.fillStyle = '#2c2023';
  let y = 278;
  paragraphs.forEach((lines) => {
    lines.forEach((line) => {
      ctx.fillText(line, marginX, y);
      y += 46;
    });
    y += 28;
  });

  ctx.fillStyle = '#5c0e22';
  ctx.font = 'italic 500 38px "Cormorant", "Newsreader", Georgia, serif';
  ctx.fillText('Always yours,', marginX, y + 18);
  ctx.font = 'italic 600 44px "Instrument Serif", Georgia, serif';
  ctx.fillText('— Rick', marginX, y + 70);

  if (!isMobile) {
    drawCrimsonRose(ctx, w - 165, h - 185, 58, true);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Raw cotton sketchbook plate matching the big red blood heart */
function createCrimsonRosePlateTexture(maxAniso: number, isMobile: boolean): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;

  const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, h * 0.72);
  bg.addColorStop(0, '#fbf6ef');
  bg.addColorStop(0.7, '#f1e7da');
  bg.addColorStop(1, '#e1d3c2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, false);

  drawCrimsonRose(ctx, w * 0.48, h * 0.44, 185, true);
  if (!isMobile) {
    drawCrimsonCrescent(ctx, w * 0.25, h * 0.25, 42, true);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Clean cotton backing frame for video pages (doubles as friendly placeholder when no mp4 is present) */
function createVideoFrameTexture(
  filenameHint: string,
  caption: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;

  ctx.fillStyle = '#faf5ee';
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, true);

  // Subtle recessed dark film gate for the video plane
  const fw = 560;
  const fh = 720;
  const fx = (w - fw) * 0.5 + 8;
  const fy = (h - fh) * 0.5 - 24;

  ctx.save();
  ctx.shadowColor = 'rgba(18, 10, 12, 0.22)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#fefcf8';
  drawRoundedRect(ctx, fx - 18, fy - 18, fw + 36, fh + 86, 4);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#181417';
  ctx.fillRect(fx, fy, fw, fh);

  ctx.strokeStyle = 'rgba(232, 198, 122, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(fx + 18, fy + 18, fw - 36, fh - 36);

  // Quiet drop-in hint (covered completely once video plays)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(248, 236, 224, 0.65)';
  ctx.font = 'italic 400 30px "Cormorant", Georgia, serif';
  ctx.fillText('Add video to', w * 0.5 + 8, fy + fh * 0.46);
  ctx.fillStyle = 'rgba(232, 198, 122, 0.85)';
  ctx.font = '400 18px "IBM Plex Mono", monospace';
  ctx.fillText(`src/assets/book/${filenameHint}`, w * 0.5 + 8, fy + fh * 0.53);

  // Printed serif caption beneath frame
  ctx.fillStyle = '#2c2023';
  ctx.font = 'italic 500 32px "Cormorant", "Newsreader", Georgia, serif';
  ctx.fillText(caption, w * 0.5 + 8, fy + fh + 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Spread 3 Left (Leaf 2 Back): Warm sand linen + single pinned snapshot */
function drawSandSnapshotPage(
  ctx: CanvasRenderingContext2D,
  polaroid: PassportPolaroid | undefined,
  img: HTMLImageElement | null,
): void {
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;
  ctx.fillStyle = '#e8ded0';
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, false);

  if (polaroid) {
    drawPolaroidPrint(
      ctx,
      img,
      w * 0.48,
      h * 0.46,
      490,
      560,
      {...polaroid, caption: '', tiltDeg: 2.2, tapeTone: 'rose'},
      36,
    );
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(58, 38, 32, 0.62)';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText('This smile ruins my plans.', w * 0.48, h * 0.84);
}

/** Spread 3 Right (Leaf 3 Front): Crisp cream cotton + staggered duo */
function drawDuoSnapshotsPage(
  ctx: CanvasRenderingContext2D,
  p1: PassportPolaroid | undefined,
  p2: PassportPolaroid | undefined,
  img1: HTMLImageElement | null,
  img2: HTMLImageElement | null,
): void {
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;
  ctx.fillStyle = '#faf6f0';
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, true);

  if (p1) {
    drawPolaroidPrint(
      ctx,
      img1,
      w * 0.37,
      h * 0.34,
      360,
      430,
      {...p1, caption: 'CUTE😻🩷', tiltDeg: -4.2, tapeTone: 'gold'},
      34,
    );
  }
  if (p2) {
    drawPolaroidPrint(
      ctx,
      img2,
      w * 0.62,
      h * 0.65,
      360,
      430,
      {...p2, caption: 'Najua unataka kusmile.😂', tiltDeg: 3.6, tapeTone: 'rose'},
      34,
    );
  }
}

/** Spread 4 Left (Leaf 3 Back): Deep wine-crimson editorial poster page */
function createWinePosterTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#5e1024');
  grad.addColorStop(1, '#360713');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, false);
  drawGutterShadow(ctx, w, h, false);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8ecd6';
  ctx.font = 'italic 400 94px "Instrument Serif", Georgia, serif';
  ctx.fillText('I-1-2-B', 88, h * 0.41);
  ctx.fillText('D-1', 88, h * 0.51);
  ctx.fillText('4-U.', 88, h * 0.61);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Spread 4 Right (Leaf 4 Front): Raw parchment + quiet centered portrait & 2026 */
function drawParchmentFinalPhotoPage(
  ctx: CanvasRenderingContext2D,
  polaroid: PassportPolaroid | undefined,
  img: HTMLImageElement | null,
): void {
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;
  ctx.fillStyle = '#f2e9dc';
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, true);

  if (polaroid) {
    drawPolaroidPrint(
      ctx,
      img,
      w * 0.52,
      h * 0.46,
      465,
      575,
      {...polaroid, caption: '', tiltDeg: 1.4, tapeTone: 'gold'},
      38,
    );
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(110, 26, 46, 0.72)';
  ctx.font = '400 20px "IBM Plex Mono", monospace';
  ctx.fillText('2026', w * 0.52, h * 0.855);
}

/** Spread 7 Left (Leaf 6 Back): Obsidian-ink silence with one quiet sentence + ink knot */
function createFinalWhisperLeftTexture(maxAniso: number, isMobile: boolean): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;

  ctx.fillStyle = '#110e11';
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, false);
  drawGutterShadow(ctx, w, h, false);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(246, 236, 224, 0.9)';
  ctx.font = 'italic 400 50px "Cormorant", "Newsreader", Georgia, serif';
  ctx.fillText('Still driving me.', w * 0.48, h * 0.43);
  ctx.fillText('wild, ngl', w * 0.48, h * 0.5);

  ctx.fillStyle = 'rgba(222, 188, 114, 0.86)';
  ctx.font = 'italic 500 38px "Cormorant", "Newsreader", Georgia, serif';
  ctx.fillText('Siniue..', w * 0.48, h * 0.595);

  if (!isMobile) {
    drawInkKnot(ctx, w * 0.48, h * 0.72, 74, false);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Spread 7 Right (Inside Back Cover):
 * Hand-drawn sketchy heart shaded with deep crimson blood-ink wash via shared crimsonInkArt module.
 */
function createBloodHeartLastPageTexture(maxAniso: number): THREE.CanvasTexture {
  const w = PAGE_TEX_W;
  const h = PAGE_TEX_H;
  const [c, ctx] = createCanvas(w, h);

  const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 40, w * 0.5, h * 0.5, h * 0.72);
  bg.addColorStop(0, '#fbf6ef');
  bg.addColorStop(0.7, '#f1e7da');
  bg.addColorStop(1, '#e1d3c2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  drawPaperTooth(ctx, w, h, true);
  drawGutterShadow(ctx, w, h, true);

  drawBloodHeart(ctx, w * 0.52, h * 0.47, 212, {showInitial: true, lightPaper: true});

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

// Procedural butterfly wing CanvasTexture
function createButterflyWingTexture(
  palette: [string, string, string],
  strokeCol: string,
  spotCol: string | null,
  maxAniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(160, 220);
  ctx.clearRect(0, 0, 160, 220);

  const grad = ctx.createLinearGradient(0, 0, 160, 220);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(0.55, palette[1]);
  grad.addColorStop(1, palette[2]);

  ctx.beginPath();
  ctx.moveTo(6, 90);
  ctx.bezierCurveTo(45, 16, 144, 8, 152, 66);
  ctx.bezierCurveTo(160, 114, 98, 130, 32, 118);
  ctx.bezierCurveTo(80, 134, 126, 174, 102, 204);
  ctx.bezierCurveTo(78, 226, 22, 188, 6, 126);
  ctx.closePath();

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(26, 9, 13, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, 94);
  ctx.quadraticCurveTo(64, 42, 138, 72);
  ctx.moveTo(16, 104);
  ctx.quadraticCurveTo(68, 76, 134, 102);
  ctx.moveTo(18, 122);
  ctx.quadraticCurveTo(62, 144, 94, 192);
  ctx.stroke();

  if (spotCol) {
    ctx.fillStyle = spotCol;
    [
      [130, 50, 3.6],
      [140, 68, 3.0],
      [132, 86, 3.4],
      [92, 190, 3.0],
    ].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCurvedLeafGeometry(width: number, height: number, segX = 24): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segX, 1);
  geo.translate(width * 0.5, 0, 0);
  return geo;
}

function applyLeafBend(geo: THREE.PlaneGeometry, width: number, bendAmp: number): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.max(0, Math.min(1, pos.getX(i) / width));
    pos.setZ(i, Math.sin(u * Math.PI) * bendAmp);
  }
  pos.needsUpdate = true;
}

function loadCorsImage(url: string, onLoad: (img: HTMLImageElement) => void): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => onLoad(img);
  img.src = url;
}

export function createPassport3D(
  data: PassportBookData,
  studioEnv: THREE.Texture,
  maxAniso: number,
  options: {isMobile?: boolean} = {},
): Passport3DController {
  const isMobile = options.isMobile ?? (typeof window !== 'undefined' && window.innerWidth < 768);
  const root = new THREE.Group();
  root.visible = false;

  const allBasicMats: THREE.MeshBasicMaterial[] = [];
  const allStdMats: THREE.MeshStandardMaterial[] = [];
  const allTextures: THREE.Texture[] = [];
  const allGeos: THREE.BufferGeometry[] = [];
  const activeVideos: Array<{
    video: HTMLVideoElement;
    spread: number;
    mesh: THREE.Mesh;
    tex: THREE.VideoTexture;
    wantPlay: boolean;
  }> = [];
  const videoHostEl = document.createElement('div');
  videoHostEl.setAttribute('aria-hidden', 'true');
  videoHostEl.style.cssText =
    'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0.001;pointer-events:none;bottom:0;right:0;z-index:-1;';
  if (typeof document !== 'undefined' && document.body) {
    document.body.appendChild(videoHostEl);
  }

  // -------------------------------------------------------------------------
  // 0. SMOKED-OBSIDIAN STUDIO BACKDROP (Zero red wash, zero moving particles)
  // -------------------------------------------------------------------------
  const cuttingMatGroup = new THREE.Group();
  cuttingMatGroup.visible = false;

  const matTex = createSmokedDeskTexture(maxAniso);
  allTextures.push(matTex);
  const matGeo = new THREE.PlaneGeometry(48, 48);
  allGeos.push(matGeo);
  const matMaterial = new THREE.MeshStandardMaterial({
    map: matTex,
    roughness: 0.94,
    metalness: 0.04,
    transparent: true,
    opacity: 0,
    depthWrite: true,
  });
  allStdMats.push(matMaterial);
  const matPlane = new THREE.Mesh(matGeo, matMaterial);
  matPlane.position.set(0, 0, -4.1);
  cuttingMatGroup.add(matPlane);

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  sg.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  sg.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
  sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 256, 256);
  const contactShadowTex = new THREE.CanvasTexture(shadowCanvas);
  allTextures.push(contactShadowTex);
  const contactShadowGeo = new THREE.PlaneGeometry(9.6, 8.2);
  allGeos.push(contactShadowGeo);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  allBasicMats.push(contactShadowMat);
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.position.set(0, -0.15, -3.96);
  cuttingMatGroup.add(contactShadow);

  // -------------------------------------------------------------------------
  // 1. REALISTIC BOOK HIERARCHY (Pebbled Leather, Seamless Spine, Headbands)
  // -------------------------------------------------------------------------
  const bookOrbitPivot = new THREE.Group();
  bookOrbitPivot.rotation.order = 'YXZ';
  bookOrbitPivot.rotation.set(HERO_PITCH, HERO_YAW, 0);
  root.add(bookOrbitPivot);

  const spineSlide = new THREE.Group();
  spineSlide.position.x = -COVER_W * 0.5;
  bookOrbitPivot.add(spineSlide);

  const leatherPBR = createLeatherPBRMaps(maxAniso);
  const spineTextures = createSpineLeatherTextures(maxAniso);
  const headbandTex = createHeadbandTexture(maxAniso);
  const frontCoverMaps = createFrontCoverTextures(data.ownerName, maxAniso);
  const backCoverMaps = createBackCoverOutsideTextures(maxAniso);
  allTextures.push(
    leatherPBR.albedoMap,
    leatherPBR.bumpMap,
    leatherPBR.roughnessMap,
    spineTextures.map,
    spineTextures.bumpMap,
    headbandTex,
    frontCoverMaps.map,
    frontCoverMaps.bumpMap,
    frontCoverMaps.roughnessMap,
    backCoverMaps.map,
    backCoverMaps.bumpMap,
  );

  const leatherBoardMat = new THREE.MeshStandardMaterial({
    map: leatherPBR.albedoMap,
    bumpMap: leatherPBR.bumpMap,
    bumpScale: 0.022,
    roughnessMap: leatherPBR.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
    envMap: studioEnv,
    envMapIntensity: 0.8,
    transparent: true,
    opacity: 1,
  });

  const spineWrapMat = new THREE.MeshStandardMaterial({
    map: spineTextures.map,
    bumpMap: spineTextures.bumpMap,
    bumpScale: 0.028,
    roughness: 0.68,
    metalness: 0.08,
    envMap: studioEnv,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: 1,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4ad5c,
    roughness: 0.28,
    metalness: 0.88,
    envMap: studioEnv,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 1,
  });

  const headbandMat = new THREE.MeshStandardMaterial({
    map: headbandTex,
    roughness: 0.9,
    metalness: 0.02,
    transparent: true,
    opacity: 1,
  });

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x8e1b33,
    roughness: 0.42,
    metalness: 0.1,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });

  const pageEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xeae0ce,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 1,
  });

  allStdMats.push(leatherBoardMat, spineWrapMat, brassMat, headbandMat, ribbonMat, pageEdgeMat);

  // Seamless continuous rounded leather spine (closed state wraps seamlessly between boards)
  const closedSpineGeo = new THREE.CylinderGeometry(
    SPINE_RADIUS,
    SPINE_RADIUS,
    COVER_H,
    32,
    1,
    true,
    Math.PI * 0.5,
    Math.PI,
  );
  // Orient curved outer arc toward -X wrapping cleanly from back Z (-0.219) to front Z (+0.159)
  const closedSpine = new THREE.Mesh(closedSpineGeo, spineWrapMat);
  closedSpine.rotation.y = Math.PI * 0.5;
  closedSpine.position.set(0.015, 0, SPINE_MID_Z);
  spineSlide.add(closedSpine);
  allGeos.push(closedSpineGeo);

  // Open spine flat leather back-bridge (smoothly connects left & right boards behind the gutter when open)
  const openBridgeGeo = new RoundedBoxGeometry(0.28, COVER_H, 0.044, 2, 0.018);
  const openBridge = new THREE.Mesh(openBridgeGeo, spineWrapMat);
  openBridge.position.set(0, 0, BACK_BOARD_Z - 0.024);
  spineSlide.add(openBridge);
  allGeos.push(openBridgeGeo);

  // Authentic woven cream-and-crimson headbands/endbands tucked inside top & bottom spine
  const endbandGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.055, 16, 1, false, 0, Math.PI);
  allGeos.push(endbandGeo);
  const topEndband = new THREE.Mesh(endbandGeo, headbandMat);
  topEndband.rotation.z = 0;
  topEndband.position.set(0.02, PAGE_H * 0.5 - 0.015, -0.095);
  const bottomEndband = new THREE.Mesh(endbandGeo, headbandMat);
  bottomEndband.position.set(0.02, -PAGE_H * 0.5 + 0.015, -0.095);
  spineSlide.add(topEndband, bottomEndband);

  // Subtle ribbon bookmark tucked softly beneath pages
  const ribbonShape = new THREE.Shape();
  ribbonShape.moveTo(-0.072, 0);
  ribbonShape.lineTo(0.072, 0);
  ribbonShape.lineTo(0.072, -0.52);
  ribbonShape.lineTo(0, -0.39);
  ribbonShape.lineTo(-0.072, -0.52);
  ribbonShape.closePath();
  const ribbonGeo = new THREE.ShapeGeometry(ribbonShape);
  allGeos.push(ribbonGeo);
  const ribbonPivot = new THREE.Group();
  ribbonPivot.position.set(1.06, -PAGE_H * 0.5 + 0.02, -0.088);
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonPivot.add(ribbonMesh);
  spineSlide.add(ribbonPivot);

  // Thin flush antique brass corner tips (clean & realistic, never chunky)
  const armGeo = new THREE.BoxGeometry(0.24, 0.036, COVER_THICK + 0.008);
  const legGeo = new THREE.BoxGeometry(0.036, 0.24, COVER_THICK + 0.008);
  allGeos.push(armGeo, legGeo);
  const addCornerCap = (parent: THREE.Object3D, x: number, y: number, sx: number, sy: number) => {
    const cGrp = new THREE.Group();
    cGrp.position.set(x, y, 0);
    const arm = new THREE.Mesh(armGeo, brassMat);
    arm.position.set(-sx * 0.11, -sy * 0.006, 0);
    const leg = new THREE.Mesh(legGeo, brassMat);
    leg.position.set(-sx * 0.006, -sy * 0.11, 0);
    cGrp.add(arm, leg);
    parent.add(cGrp);
  };

  // Fixed Back Hardcover Board
  const coverBoardGeo = new RoundedBoxGeometry(COVER_W, COVER_H, COVER_THICK, 4, 0.036);
  coverBoardGeo.translate(COVER_W * 0.5, 0, 0);
  allGeos.push(coverBoardGeo);

  const backCoverGroup = new THREE.Group();
  backCoverGroup.position.set(0, 0, BACK_BOARD_Z);
  const backCoverMesh = new THREE.Mesh(coverBoardGeo, leatherBoardMat);
  backCoverGroup.add(backCoverMesh);
  addCornerCap(backCoverGroup, COVER_W - 0.012, COVER_H * 0.5 - 0.012, 1, 1);
  addCornerCap(backCoverGroup, COVER_W - 0.012, -COVER_H * 0.5 + 0.012, 1, -1);
  spineSlide.add(backCoverGroup);

  // Final Right Page (Inside Back Cover): Hand-drawn blood-shaded heart
  const backInsideTex = createBloodHeartLastPageTexture(maxAniso);
  allTextures.push(backInsideTex);
  const backInsideGeo = new THREE.PlaneGeometry(PAGE_W, PAGE_H);
  backInsideGeo.translate(PAGE_W * 0.5, 0, 0);
  allGeos.push(backInsideGeo);
  const backInsideMat = new THREE.MeshBasicMaterial({
    map: backInsideTex,
    toneMapped: false,
    transparent: true,
    opacity: 1,
  });
  allBasicMats.push(backInsideMat);
  const backInsideMesh = new THREE.Mesh(backInsideGeo, backInsideMat);
  backInsideMesh.position.set(0.01, 0, BACK_BOARD_Z + COVER_THICK * 0.5 + 0.003);
  spineSlide.add(backInsideMesh);

  // Back Cover Exterior Leather Surface
  const backOutGeo = new THREE.PlaneGeometry(COVER_W - 0.02, COVER_H - 0.02);
  backOutGeo.translate((COVER_W - 0.02) * 0.5, 0, 0);
  allGeos.push(backOutGeo);
  const backOutMat = new THREE.MeshStandardMaterial({
    map: backCoverMaps.map,
    bumpMap: backCoverMaps.bumpMap,
    bumpScale: 0.025,
    roughness: 0.78,
    metalness: 0.06,
    envMap: studioEnv,
    envMapIntensity: 0.85,
    transparent: true,
    opacity: 1,
  });
  allStdMats.push(backOutMat);
  const backOutMesh = new THREE.Mesh(backOutGeo, backOutMat);
  backOutMesh.rotation.y = Math.PI;
  backOutMesh.position.set(COVER_W - 0.01, 0, BACK_BOARD_Z - COVER_THICK * 0.5 - 0.002);
  spineSlide.add(backOutMesh);

  // REALISTIC OUTER FORE-EDGE / HEAD / TAIL PAPER THICKNESS STRIPS ONLY
  // (No front-facing slab anywhere — mathematically IMPOSSIBLE to hide any page!)
  const edgeStripGeo = new THREE.PlaneGeometry(1, PAGE_H - 0.04);
  const tbEdgeGeo = new THREE.PlaneGeometry(PAGE_W - 0.02, 1);
  allGeos.push(edgeStripGeo, tbEdgeGeo);

  const rightForeEdge = new THREE.Mesh(edgeStripGeo, pageEdgeMat);
  rightForeEdge.rotation.y = Math.PI * 0.5;
  rightForeEdge.position.set(PAGE_W + 0.005, 0, -0.075);

  const rightTopEdge = new THREE.Mesh(tbEdgeGeo, pageEdgeMat);
  rightTopEdge.rotation.x = -Math.PI * 0.5;
  rightTopEdge.position.set(PAGE_W * 0.5, PAGE_H * 0.5 - 0.015, -0.075);

  const rightBotEdge = new THREE.Mesh(tbEdgeGeo, pageEdgeMat);
  rightBotEdge.rotation.x = Math.PI * 0.5;
  rightBotEdge.position.set(PAGE_W * 0.5, -PAGE_H * 0.5 + 0.015, -0.075);

  const leftForeEdge = new THREE.Mesh(edgeStripGeo, pageEdgeMat);
  leftForeEdge.rotation.y = -Math.PI * 0.5;
  leftForeEdge.position.set(-PAGE_W - 0.005, 0, -0.075);

  const leftTopEdge = new THREE.Mesh(tbEdgeGeo, pageEdgeMat);
  leftTopEdge.rotation.x = -Math.PI * 0.5;
  leftTopEdge.position.set(-PAGE_W * 0.5, PAGE_H * 0.5 - 0.015, -0.075);

  const leftBotEdge = new THREE.Mesh(tbEdgeGeo, pageEdgeMat);
  leftBotEdge.rotation.x = Math.PI * 0.5;
  leftBotEdge.position.set(-PAGE_W * 0.5, -PAGE_H * 0.5 + 0.015, -0.075);

  spineSlide.add(rightForeEdge, rightTopEdge, rightBotEdge, leftForeEdge, leftTopEdge, leftBotEdge);

  // -------------------------------------------------------------------------
  // 2. SEVEN HINGED LEAVES (Cover + 6 Distinct Art-Book Sheets incl. Letter & 2 Videos)
  // -------------------------------------------------------------------------
  const leafGroups: THREE.Group[] = [];
  const leafFrontGeos: Array<THREE.PlaneGeometry | null> = [];
  const leafBackGeos: Array<THREE.PlaneGeometry | null> = [];

  const endpaperTex = createEndpaperTexture(maxAniso, isMobile);

  const [portraitOpenCanvas, portraitOpenCtx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  drawPortraitOpeningPage(portraitOpenCtx, null);
  const portraitOpenTex = new THREE.CanvasTexture(portraitOpenCanvas);
  portraitOpenTex.colorSpace = THREE.SRGBColorSpace;
  portraitOpenTex.anisotropy = maxAniso;

  const numeralBlushTex = createNumeralBlushTexture(maxAniso);
  const inkWhisperTex = createInkWhisperTexture(maxAniso);
  const loveLetterTex = createLoveLetterPageTexture(maxAniso, isMobile);
  const video1FrameTex = createVideoFrameTexture('book-video-1.mp4', '📺A dedication to dearest Rick🎥', maxAniso);

  const [sandCanvas, sandCtx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  drawSandSnapshotPage(sandCtx, data.polaroids[0], null);
  const sandTex = new THREE.CanvasTexture(sandCanvas);
  sandTex.colorSpace = THREE.SRGBColorSpace;
  sandTex.anisotropy = maxAniso;

  const [duoCanvas, duoCtx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  drawDuoSnapshotsPage(duoCtx, data.polaroids[1], data.polaroids[2], null, null);
  const duoTex = new THREE.CanvasTexture(duoCanvas);
  duoTex.colorSpace = THREE.SRGBColorSpace;
  duoTex.anisotropy = maxAniso;

  const rosePlateTex = createCrimsonRosePlateTexture(maxAniso, isMobile);
  const video2FrameTex = createVideoFrameTexture('book-video-2.mp4', '💌Your waist is lethal.⚠️🙈', maxAniso);
  const winePosterTex = createWinePosterTexture(maxAniso);

  const [parchCanvas, parchCtx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
  drawParchmentFinalPhotoPage(parchCtx, data.polaroids[3], null);
  const parchTex = new THREE.CanvasTexture(parchCanvas);
  parchTex.colorSpace = THREE.SRGBColorSpace;
  parchTex.anisotropy = maxAniso;

  const finalWhisperLeftTex = createFinalWhisperLeftTexture(maxAniso, isMobile);

  allTextures.push(
    endpaperTex,
    portraitOpenTex,
    numeralBlushTex,
    inkWhisperTex,
    loveLetterTex,
    video1FrameTex,
    sandTex,
    duoTex,
    rosePlateTex,
    video2FrameTex,
    winePosterTex,
    parchTex,
    finalWhisperLeftTex,
  );

  // Leaf 0: Tactile Oxblood Leather Front Hardcover ("LOVE NOTES · Written by Rick")
  const leaf0 = new THREE.Group();
  const frontBoard = new THREE.Mesh(coverBoardGeo, leatherBoardMat);
  leaf0.add(frontBoard);
  addCornerCap(leaf0, COVER_W - 0.012, COVER_H * 0.5 - 0.012, 1, 1);
  addCornerCap(leaf0, COVER_W - 0.012, -COVER_H * 0.5 + 0.012, 1, -1);

  const frontArtGeo = new THREE.PlaneGeometry(COVER_W - 0.02, COVER_H - 0.02);
  frontArtGeo.translate((COVER_W - 0.02) * 0.5, 0, 0);
  allGeos.push(frontArtGeo);
  const frontArtMat = new THREE.MeshStandardMaterial({
    map: frontCoverMaps.map,
    bumpMap: frontCoverMaps.bumpMap,
    bumpScale: 0.032,
    roughnessMap: frontCoverMaps.roughnessMap,
    roughness: 0.92,
    metalness: 0.16,
    envMap: studioEnv,
    envMapIntensity: 1.15,
    transparent: true,
    opacity: 1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  allStdMats.push(frontArtMat);
  const frontArtMesh = new THREE.Mesh(frontArtGeo, frontArtMat);
  frontArtMesh.position.set(0.01, 0, COVER_THICK * 0.5 + 0.002);
  leaf0.add(frontArtMesh);

  // Inside Front Cover Endpaper (charcoal silk + quiet gold 'M')
  const endpaperGeo = new THREE.PlaneGeometry(PAGE_W, PAGE_H);
  endpaperGeo.translate(PAGE_W * 0.5, 0, 0);
  allGeos.push(endpaperGeo);
  const endpaperMat = new THREE.MeshBasicMaterial({
    map: endpaperTex,
    toneMapped: false,
    transparent: true,
    opacity: 1,
  });
  allBasicMats.push(endpaperMat);
  const endpaperMesh = new THREE.Mesh(endpaperGeo, endpaperMat);
  endpaperMesh.rotation.y = Math.PI;
  endpaperMesh.position.set(PAGE_W + 0.02, 0, -(COVER_THICK * 0.5 + 0.003));
  leaf0.add(endpaperMesh);

  spineSlide.add(leaf0);
  leafGroups.push(leaf0);
  leafFrontGeos.push(null);
  leafBackGeos.push(null);

  const addPaperLeaf = (frontTex: THREE.Texture, backTex: THREE.Texture): THREE.Group => {
    const grp = new THREE.Group();
    const fGeo = createCurvedLeafGeometry(PAGE_W, PAGE_H, 24);
    const bGeo = createCurvedLeafGeometry(PAGE_W, PAGE_H, 24);
    allGeos.push(fGeo, bGeo);

    const fMat = new THREE.MeshBasicMaterial({
      map: frontTex,
      toneMapped: false,
      transparent: true,
      opacity: 1,
    });
    const bMat = new THREE.MeshBasicMaterial({
      map: backTex,
      toneMapped: false,
      transparent: true,
      opacity: 1,
    });
    allBasicMats.push(fMat, bMat);

    const fMesh = new THREE.Mesh(fGeo, fMat);
    fMesh.position.z = 0.0035;
    grp.add(fMesh);

    const bMesh = new THREE.Mesh(bGeo, bMat);
    bMesh.rotation.y = Math.PI;
    bMesh.position.set(PAGE_W, 0, -0.0035);
    grp.add(bMesh);

    spineSlide.add(grp);
    leafGroups.push(grp);
    leafFrontGeos.push(fGeo);
    leafBackGeos.push(bGeo);
    return grp;
  };

  /** Mounts a real muted looping HTMLVideoElement VideoTexture flush inside a page's dark frame */
  const attachVideoToLeafFront = (leafGrp: THREE.Group, url: string | null, spreadNum: number) => {
    if (!url) return;
    const video = document.createElement('video');
    const isCrossOrigin = (() => {
      if (!/^https?:\/\//i.test(url)) return false;
      try {
        return new URL(url, window.location.href).origin !== window.location.origin;
      } catch {
        return false;
      }
    })();
    if (isCrossOrigin) {
      video.crossOrigin = 'anonymous';
    }
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.preload = 'auto';
    video.src = url;
    videoHostEl.appendChild(video);

    const vTex = new THREE.VideoTexture(video);
    vTex.colorSpace = THREE.SRGBColorSpace;
    vTex.minFilter = THREE.LinearFilter;
    vTex.magFilter = THREE.LinearFilter;
    vTex.generateMipmaps = false;
    allTextures.push(vTex);

    // Dimensions match createVideoFrameTexture dark gate inside 768x1080 mapped to PAGE_W x PAGE_H
    const vw = (560 / PAGE_TEX_W) * PAGE_W;
    const vh = (720 / PAGE_TEX_H) * PAGE_H;
    const vGeo = new THREE.PlaneGeometry(vw, vh);
    allGeos.push(vGeo);

    const vMat = new THREE.MeshBasicMaterial({
      map: vTex,
      toneMapped: false,
      transparent: true,
      opacity: 1,
    });
    allBasicMats.push(vMat);

    const vMesh = new THREE.Mesh(vGeo, vMat);
    vMesh.visible = false;
    vMesh.renderOrder = 2;
    // Align center of frame: x = 0.5 + 8/768, y = +24/1080 (since canvas Y grows down)
    vMesh.position.set(PAGE_W * 0.5 + (8 / PAGE_TEX_W) * PAGE_W, (24 / PAGE_TEX_H) * PAGE_H, 0.014);
    leafGrp.add(vMesh);

    const entry = {video, spread: spreadNum, mesh: vMesh, tex: vTex, wantPlay: false};
    activeVideos.push(entry);

    const revealFrame = () => {
      if (video.readyState >= 2) {
        vMesh.visible = true;
        vTex.needsUpdate = true;
      }
      if (entry.wantPlay && video.paused) {
        video.play().catch(() => {});
      }
    };
    video.addEventListener('loadeddata', revealFrame);
    video.addEventListener('canplay', revealFrame);
    video.addEventListener('playing', () => {
      vMesh.visible = true;
      vTex.needsUpdate = true;
    });
    video.load();
  };

  addPaperLeaf(portraitOpenTex, numeralBlushTex); // Leaf 1: Portrait ("always you") / Blush "365"
  addPaperLeaf(inkWhisperTex, loveLetterTex); // Leaf 2: Charcoal Ink / Short Love Letter from Rick
  const leaf3 = addPaperLeaf(video1FrameTex, sandTex); // Leaf 3: Video 1 / Sand Snapshot
  attachVideoToLeafFront(leaf3, CUSTOM_ASSETS.book.video1, 3);
  addPaperLeaf(duoTex, rosePlateTex); // Leaf 4: Staggered Duo / Crimson Rose Sketch Plate
  const leaf5 = addPaperLeaf(video2FrameTex, winePosterTex); // Leaf 5: Video 2 / Wine Poster
  attachVideoToLeafFront(leaf5, CUSTOM_ASSETS.book.video2, 5);
  addPaperLeaf(parchTex, finalWhisperLeftTex); // Leaf 6: Final Portrait / Obsidian Whisper + Ink Knot

  // Optional drop-in custom book textures from /src/assets/book/
  const loadCoverOverride = (url: string | null, apply: (tex: THREE.CanvasTexture) => void) => {
    if (!url) return;
    loadCorsImage(url, (img) => {
      const [c, ctx] = createCanvas(PAGE_TEX_W, PAGE_TEX_H);
      const scale = Math.max(PAGE_TEX_W / img.naturalWidth, PAGE_TEX_H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (PAGE_TEX_W - dw) * 0.5, (PAGE_TEX_H - dh) * 0.5, dw, dh);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      allTextures.push(tex);
      apply(tex);
    });
  };

  loadCoverOverride(CUSTOM_ASSETS.book.frontCover, (tex) => {
    frontArtMat.map = tex;
    frontArtMat.metalness = 0.06;
    frontArtMat.needsUpdate = true;
  });

  loadCoverOverride(CUSTOM_ASSETS.book.backCover, (tex) => {
    backOutMat.map = tex;
    backOutMat.needsUpdate = true;
  });

  loadCoverOverride(CUSTOM_ASSETS.book.spine, (tex) => {
    spineWrapMat.map = tex;
    spineWrapMat.needsUpdate = true;
  });

  loadCoverOverride(CUSTOM_ASSETS.book.lastPageHeart, (tex) => {
    backInsideMat.map = tex;
    backInsideMat.needsUpdate = true;
  });

  // Async photo loading (prefers dropped-in files in /src/assets/book/ automatically)
  loadCorsImage(CUSTOM_ASSETS.book.page1Portrait ?? data.idPortraitUrl, (img) => {
    drawPortraitOpeningPage(portraitOpenCtx, img);
    portraitOpenTex.needsUpdate = true;
  });

  const bookPhotoUrls = [
    CUSTOM_ASSETS.book.page3Left ?? data.polaroids[0]?.url,
    CUSTOM_ASSETS.book.page3RightTop ?? data.polaroids[1]?.url,
    CUSTOM_ASSETS.book.page3RightBottom ?? data.polaroids[2]?.url,
    CUSTOM_ASSETS.book.page4Right ?? data.polaroids[3]?.url,
  ];
  const loadedPolaroids: Array<HTMLImageElement | null> = [null, null, null, null];
  bookPhotoUrls.forEach((url, idx) => {
    if (!url) return;
    loadCorsImage(url, (img) => {
      loadedPolaroids[idx] = img;
      if (idx === 0) {
        drawSandSnapshotPage(sandCtx, data.polaroids[0], img);
        sandTex.needsUpdate = true;
      } else if (idx === 1 || idx === 2) {
        drawDuoSnapshotsPage(duoCtx, data.polaroids[1], data.polaroids[2], loadedPolaroids[1], loadedPolaroids[2]);
        duoTex.needsUpdate = true;
      } else if (idx === 3) {
        drawParchmentFinalPhotoPage(parchCtx, data.polaroids[3], img);
        parchTex.needsUpdate = true;
      }
    });
  });

  // -------------------------------------------------------------------------
  // 3. DELICATE 3D BUTTERFLY BURST (only flies on cover open, zero idle dust)
  // -------------------------------------------------------------------------
  const butterflyGroup = new THREE.Group();
  root.add(butterflyGroup);

  const speciesPalettes: Array<{colors: [string, string, string]; stroke: string; spot: string | null}> = [
    {colors: ['#ff9e00', '#e85d04', '#9d0208'], stroke: '#1a090d', spot: '#fff3c4'},
    {colors: ['#ffccd5', '#ff4d6d', '#800f2f'], stroke: '#3b0918', spot: '#fff0f3'},
    {colors: ['#fff3b0', '#e09f3e', '#9e2a2b'], stroke: '#2b1908', spot: '#fff9e0'},
    {colors: ['#fda4af', '#be123c', '#4c0519'], stroke: '#26040e', spot: '#ffe4e6'},
  ];

  const wingTextures = speciesPalettes.map((sp) =>
    createButterflyWingTexture(sp.colors, sp.stroke, sp.spot, maxAniso),
  );
  allTextures.push(...wingTextures);

  const wingGeo = new THREE.PlaneGeometry(0.42, 0.56);
  wingGeo.translate(0.21, 0, 0);
  const bodyGeo = new THREE.CylinderGeometry(0.015, 0.012, 0.34, 6);
  const bodyMat = new THREE.MeshBasicMaterial({color: 0x1a090d, transparent: true, opacity: 1});
  allGeos.push(wingGeo, bodyGeo);
  allBasicMats.push(bodyMat);

  interface ButterflyActor {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    delay: number;
    maxLife: number;
    flapFreq: number;
    wobblePhase: number;
    scale: number;
    active: boolean;
  }

  const butterflies: ButterflyActor[] = Array.from({length: 7}, (_, i) => {
    const tex = wingTextures[i % wingTextures.length];
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    allBasicMats.push(mat);

    const g = new THREE.Group();
    const thorax = new THREE.Mesh(bodyGeo, bodyMat);
    g.add(thorax);

    const rWing = new THREE.Mesh(wingGeo, mat);
    rWing.position.set(0.012, 0, 0);
    g.add(rWing);

    const lWing = new THREE.Mesh(wingGeo, mat);
    lWing.position.set(-0.012, 0, 0);
    lWing.scale.x = -1;
    g.add(lWing);

    g.visible = false;
    butterflyGroup.add(g);

    return {
      group: g,
      leftWing: lWing,
      rightWing: rWing,
      mat,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      delay: 0,
      maxLife: 6.5,
      flapFreq: 16 + (i % 4) * 3.0,
      wobblePhase: i * 1.15,
      scale: 0.72 + (i % 3) * 0.2,
      active: false,
    };
  });

  const triggerButterflyBurst = () => {
    butterflies.forEach((b, idx) => {
      const ang = -1.2 + (idx / butterflies.length) * Math.PI * 1.4;
      b.x = -0.6 + (Math.random() - 0.5) * 0.6;
      b.y = (Math.random() - 0.5) * 0.5;
      b.z = 0.35 + (idx % 3) * 0.18;
      b.vx = Math.cos(ang) * (0.65 + Math.random() * 0.6);
      b.vy = 0.5 + Math.random() * 0.65;
      b.vz = 0.15 + Math.random() * 0.4;
      b.age = 0;
      b.delay = idx * 0.1;
      b.maxLife = 6.2 + Math.random() * 1.8;
      b.active = true;
      b.group.visible = true;
    });
  };

  // -------------------------------------------------------------------------
  // 4. STATE, SEQUENTIAL CLOSING CHOREOGRAPHY, FLIP AUDIO & STABLE ORBIT
  // -------------------------------------------------------------------------
  const maxSpread = 7;
  let targetSpread = 0;
  let lastScrollSpread = -1;
  const leafT = [0, 0, 0, 0, 0, 0, 0];
  const leafMovingSoundFired = [false, false, false, false, false, false, false];

  // Explicit clamped YXZ Euler rotation (direct 1:1 follow, zero tumble/roll drift)
  let targetYaw = HERO_YAW;
  let targetPitch = HERO_PITCH;
  let currentYaw = HERO_YAW;
  let currentPitch = HERO_PITCH;
  let currentAlpha = 0;

  const syncActiveVideos = () => {
    for (const item of activeVideos) {
      const shouldPlay = targetSpread === item.spread && currentAlpha > 0.35;
      item.wantPlay = shouldPlay;
      if (item.video.readyState >= 2) {
        item.mesh.visible = true;
      }
      if (shouldPlay) {
        if (item.video.paused) {
          item.video.play().catch(() => {});
        }
      } else if (!item.video.paused) {
        item.video.pause();
      }
    }
  };

  const setSpread = (next: number) => {
    const clamped = Math.max(0, Math.min(maxSpread, next));
    if (clamped === targetSpread) return;
    const prev = targetSpread;
    targetSpread = clamped;

    for (let i = 0; i < leafGroups.length; i++) {
      const want = i < targetSpread ? 1 : 0;
      if (Math.abs(leafT[i] - want) > 0.08) {
        leafMovingSoundFired[i] = false;
      }
    }

    syncActiveVideos();

    if (targetSpread === 1 && prev === 0) {
      triggerButterflyBurst();
    }
  };

  const getClickableMeshes = () => [frontBoard, backCoverMesh, ...leafGroups];

  let dropY = 0;
  let dropPitch = 0;
  let dropRoll = 0;
  let dropScale = 1;

  return {
    root,
    cuttingMatGroup,
    setVisibility(alpha: number) {
      currentAlpha = Math.max(0, Math.min(1, alpha));
      const vis = currentAlpha > 0.01;
      root.visible = vis;
      cuttingMatGroup.visible = vis;
      if (!vis) {
        syncActiveVideos();
        return;
      }
      syncActiveVideos();

      matMaterial.opacity = currentAlpha * 0.99;
      contactShadowMat.opacity = currentAlpha * 0.92;

      for (const m of allBasicMats) {
        if (m === contactShadowMat) continue;
        const isWing = butterflies.some((b) => b.mat === m);
        if (!isWing) m.opacity = currentAlpha;
      }
      for (const m of allStdMats) {
        if (m === matMaterial) continue;
        m.opacity = currentAlpha;
      }
    },
    setDropPose(offsetY: number, pitchOffset: number, rollOffset: number, scaleMul: number) {
      dropY = offsetY;
      dropPitch = pitchOffset;
      dropRoll = rollOffset;
      dropScale = scaleMul;
    },
    setScrollSpread(spread: number) {
      const clamped = Math.max(0, Math.min(maxSpread, Math.round(spread)));
      if (clamped !== lastScrollSpread) {
        lastScrollSpread = clamped;
        setSpread(clamped);
      }
    },
    getOpenFactor() {
      return Math.min(1, leafT[0]);
    },
    getBookDimensions() {
      return {coverW: COVER_W, coverH: COVER_H, openW: COVER_W * 2};
    },
    rotateBy(dx: number, dy: number) {
      // Stable 1:1 follow: drag right->turn right, drag up->tilt up, zero runaway spin
      targetYaw += dx * 0.006;
      targetPitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, targetPitch + dy * 0.0055));
    },
    resetRotation() {
      targetYaw = HERO_YAW;
      targetPitch = HERO_PITCH;
    },
    flipNext() {
      setSpread(targetSpread < maxSpread ? targetSpread + 1 : 0);
    },
    flipPrev() {
      setSpread(Math.max(0, targetSpread - 1));
    },
    releaseButterflies() {
      triggerButterflyBurst();
    },
    getSpread: () => targetSpread,
    handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera) {
      if (!root.visible || currentAlpha < 0.25) return false;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      _ndc.x = (clientX / w) * 2 - 1;
      _ndc.y = -(clientY / h) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);

      const hits = _raycaster.intersectObjects(getClickableMeshes(), true);
      if (hits.length === 0) return false;

      const hitLocal = spineSlide.worldToLocal(hits[0].point.clone());
      if (targetSpread === 0) {
        setSpread(1);
      } else if (hitLocal.x >= 0) {
        setSpread(targetSpread < maxSpread ? targetSpread + 1 : 0);
      } else {
        setSpread(targetSpread - 1);
      }
      return true;
    },
    handleHover(
      clientX: number,
      clientY: number,
      camera: THREE.PerspectiveCamera,
      rect: DOMRect,
    ): PassportHoverResult {
      if (!root.visible || currentAlpha < 0.45) {
        return {cursor: 'grab', tooltip: null};
      }
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);

      const anyHits = _raycaster.intersectObjects(getClickableMeshes(), true);
      return {cursor: anyHits.length > 0 ? 'pointer' : 'grab', tooltip: null};
    },
    tick(dt: number, animClock: number, beatPulse: number) {
      if (!root.visible) return;

      // Quiet breathing float + gentle satin ribbon sway (+ self-driven arrival drop offset)
      root.position.y = dropY + Math.sin(animClock * 0.85) * 0.04;
      root.scale.setScalar(dropScale * (1 + beatPulse * 0.008));
      ribbonPivot.rotation.z = Math.sin(animClock * 1.25) * 0.075;

      // Snappy, rock-solid direct-follow Euler damping (zero inertia fling or roll drift)
      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 18, dt);
      currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, 18, dt);
      bookOrbitPivot.rotation.set(currentPitch + dropPitch, currentYaw, dropRoll);

      // SEQUENTIAL PHYSICAL PAGE OPENING & CLOSING CHOREOGRAPHY
      // Inner pages close FIRST in reverse order; the hardcover closes LAST only once all inner pages sit flat!
      for (let i = 0; i < leafGroups.length; i++) {
        const wantOpen = i < targetSpread ? 1 : 0;
        let effectiveTarget = leafT[i];

        if (wantOpen === 1) {
          const prevReady = i === 0 || leafT[i - 1] > 0.32;
          effectiveTarget = prevReady ? 1 : leafT[i];
        } else {
          // Closing backward: strict reverse order (6 -> 5 -> ... -> 1 -> cover 0)
          if (i === 0) {
            const innerMax = Math.max(leafT[1], leafT[2], leafT[3], leafT[4], leafT[5], leafT[6]);
            effectiveTarget = innerMax < 0.14 ? 0 : leafT[0];
          } else {
            const nextClosed = i === leafGroups.length - 1 || leafT[i + 1] < 0.36;
            effectiveTarget = nextClosed ? 0 : leafT[i];
          }
        }

        const prevT = leafT[i];
        const dampRate = wantOpen === 1 ? (i === 0 ? 4.4 : 4.9) : i === 0 ? 4.6 : 5.6;
        leafT[i] = THREE.MathUtils.damp(leafT[i], effectiveTarget, dampRate, dt);
        if (Math.abs(leafT[i] - effectiveTarget) < 0.002) {
          leafT[i] = effectiveTarget;
        }

        // Play procedural page-flip sound once as each leaf genuinely starts swinging
        const delta = Math.abs(leafT[i] - prevT);
        if (!leafMovingSoundFired[i] && delta > 0.004 && currentAlpha > 0.5) {
          leafMovingSoundFired[i] = true;
          if (i === 0) {
            playPageFlipSound(wantOpen === 1 ? 'open' : 'close');
          } else {
            playPageFlipSound(wantOpen === 1 ? 'forward' : 'back');
          }
        }

        const t = leafT[i];
        const grp = leafGroups[i];
        grp.rotation.y = -t * Math.PI;
        // Clean upward lift during mid-swing so pages never graze each other
        const arcLift = Math.sin(t * Math.PI) * (i === 0 ? 0.22 : 0.14);
        grp.position.z = THREE.MathUtils.lerp(RIGHT_LEAF_Z[i], LEFT_LEAF_Z[i], t) + arcLift;

        const fGeo = leafFrontGeos[i];
        const bGeo = leafBackGeos[i];
        if (fGeo && bGeo) {
          const bend = Math.sin(t * Math.PI) * 0.3;
          applyLeafBend(fGeo, PAGE_W, bend);
          applyLeafBend(bGeo, PAGE_W, -bend);
        }
      }

      // Smooth spine centering tracks ACTUAL cover open factor leafT[0]
      // (so the book NEVER slides/flips before the last page has closed!)
      const openFactor = THREE.MathUtils.smoothstep(leafT[0], 0.02, 0.9);
      spineSlide.position.x = -COVER_W * 0.5 * (1 - openFactor);

      // Seamless rounded spine <-> flat open spine bridge morph
      const closedAmt = Math.max(0, 1 - openFactor);
      closedSpine.visible = closedAmt > 0.04;
      closedSpine.scale.x = Math.max(0.05, closedAmt);
      openBridge.visible = openFactor > 0.08;
      openBridge.scale.z = THREE.MathUtils.lerp(0.25, 1.0, openFactor);

      // Dynamic outer edge-only paper block thickness strips (zero face occlusion!)
      const flippedInner = leafT[1] + leafT[2] + leafT[3] + leafT[4] + leafT[5] + leafT[6];
      const rightCount = Math.max(0, 6 - flippedInner);
      const leftCount = Math.max(0, flippedInner);

      const rightThick = Math.max(0.008, rightCount * 0.025);
      const rightCenterZ = -0.155 + rightThick * 0.5;
      rightForeEdge.visible = rightCount > 0.08;
      rightTopEdge.visible = rightCount > 0.08;
      rightBotEdge.visible = rightCount > 0.08;
      rightForeEdge.scale.x = rightThick;
      rightForeEdge.position.z = rightCenterZ;
      rightTopEdge.scale.y = rightThick;
      rightTopEdge.position.z = rightCenterZ;
      rightBotEdge.scale.y = rightThick;
      rightBotEdge.position.z = rightCenterZ;

      const leftThick = Math.max(0.008, leftCount * 0.025);
      const leftCenterZ = -0.155 + leftThick * 0.5;
      leftForeEdge.visible = leftCount > 0.08;
      leftTopEdge.visible = leftCount > 0.08;
      leftBotEdge.visible = leftCount > 0.08;
      leftForeEdge.scale.x = leftThick;
      leftForeEdge.position.z = leftCenterZ;
      leftTopEdge.scale.y = leftThick;
      leftTopEdge.position.z = leftCenterZ;
      leftBotEdge.scale.y = leftThick;
      leftBotEdge.position.z = leftCenterZ;

      // Update 3D flapping butterflies (only active after cover opens)
      for (const b of butterflies) {
        if (!b.active) continue;
        b.age += dt;
        if (b.age < b.delay) {
          b.mat.opacity = 0;
          continue;
        }
        const t = b.age - b.delay;
        if (t > b.maxLife) {
          b.active = false;
          b.group.visible = false;
          continue;
        }

        const swayX = Math.cos(t * 2.6 + b.wobblePhase) * 0.62;
        const swayY = Math.sin(t * 3.4 + b.wobblePhase) * 0.3;
        b.x += (b.vx * 0.44 + swayX) * dt;
        b.y += (b.vy * 0.4 + swayY + 0.14) * dt;
        b.z += (b.vz * 0.28 + Math.sin(t * 2.0 + b.wobblePhase) * 0.24) * dt;

        let op = 1;
        if (t < 0.35) op = t / 0.35;
        else if (t > b.maxLife - 1.5) op = Math.max(0, (b.maxLife - t) / 1.5);
        b.mat.opacity = op * currentAlpha;

        b.group.position.set(b.x, b.y, b.z);
        b.group.rotation.set(
          0.35 + Math.cos(t * 2.4 + b.wobblePhase) * 0.2,
          Math.sin(t * 1.8 + b.wobblePhase) * 0.5,
          Math.sin(t * 2.6 + b.wobblePhase) * 0.38,
        );
        b.group.scale.setScalar(b.scale);

        const flap = Math.sin(t * b.flapFreq + b.wobblePhase) * 1.02;
        b.rightWing.rotation.y = flap;
        b.leftWing.rotation.y = -flap;
      }
    },
    dispose() {
      activeVideos.forEach(({video}) => {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
      });
      videoHostEl.remove();
      allGeos.forEach((g) => g.dispose());
      allBasicMats.forEach((m) => m.dispose());
      allStdMats.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
