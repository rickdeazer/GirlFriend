/**
 * Shared procedural hand-drawn graphite + crimson blood-ink illustrations.
 * Used across both the 3D Book spreads and the Poem sanctuary so they share
 * one unmistakable raw sketchbook aesthetic.
 */

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function drawBloodHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  opts: {showInitial?: boolean; lightPaper?: boolean} = {},
): void {
  const {showInitial = true, lightPaper = true} = opts;

  const buildHeartPath = (
    targetCtx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    sc: number,
    wobbleSeed: number,
  ) => {
    targetCtx.beginPath();
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      let hx = 16 * Math.pow(Math.sin(t), 3);
      let hy = -(
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)
      );
      const wob =
        Math.sin(t * 7 + wobbleSeed) * 0.24 +
        Math.cos(t * 13 + wobbleSeed * 2.1) * 0.14;
      hx = (hx + wob * 0.55) / 16;
      hy = (hy + wob * 0.45) / 16;
      const rx = hx * Math.cos(-0.07) - hy * Math.sin(-0.07);
      const ry = hx * Math.sin(-0.07) + hy * Math.cos(-0.07);
      const px = ox + rx * sc;
      const py = oy + ry * sc;
      if (i === 0) targetCtx.moveTo(px, py);
      else targetCtx.lineTo(px, py);
    }
    targetCtx.closePath();
  };

  // Soft watercolor blood-bleed halo
  ctx.save();
  buildHeartPath(ctx, cx + scale * 0.028, cy + scale * 0.056, scale * 1.07, 1.3);
  const halo = ctx.createRadialGradient(cx, cy + scale * 0.19, scale * 0.2, cx, cy + scale * 0.09, scale * 1.25);
  halo.addColorStop(0, 'rgba(130, 8, 22, 0.26)');
  halo.addColorStop(0.65, 'rgba(105, 8, 20, 0.09)');
  halo.addColorStop(1, 'rgba(105, 8, 20, 0)');
  ctx.fillStyle = halo;
  ctx.fill();
  ctx.restore();

  // Clipped crimson blood-ink shading inside heart
  ctx.save();
  buildHeartPath(ctx, cx, cy, scale, 0.4);
  ctx.clip();

  const baseWash = ctx.createRadialGradient(
    cx - scale * 0.26,
    cy - scale * 0.32,
    scale * 0.09,
    cx + scale * 0.08,
    cy + scale * 0.15,
    scale * 1.25,
  );
  baseWash.addColorStop(0, '#c81d33');
  baseWash.addColorStop(0.32, '#991022');
  baseWash.addColorStop(0.7, '#5c0612');
  baseWash.addColorStop(1, '#290208');
  ctx.fillStyle = baseWash;
  ctx.fillRect(cx - scale * 1.3, cy - scale * 1.3, scale * 2.6, scale * 2.6);

  const blotches = [
    [-0.22, -0.2, 0.43, 'rgba(220, 38, 56, 0.34)'],
    [0.25, -0.1, 0.4, 'rgba(72, 4, 14, 0.48)'],
    [0.15, 0.35, 0.56, 'rgba(42, 2, 8, 0.62)'],
    [-0.1, 0.53, 0.45, 'rgba(30, 1, 5, 0.56)'],
    [-0.39, -0.08, 0.31, 'rgba(235, 62, 78, 0.2)'],
    [0.36, 0.17, 0.35, 'rgba(54, 3, 10, 0.44)'],
  ] as const;
  blotches.forEach(([bx, by, br, col]) => {
    const r = br * scale;
    const bg2 = ctx.createRadialGradient(cx + bx * scale, cy + by * scale, r * 0.08, cx + bx * scale, cy + by * scale, r);
    bg2.addColorStop(0, col);
    bg2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg2;
    ctx.beginPath();
    ctx.arc(cx + bx * scale, cy + by * scale, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Directional diagonal hatching strokes
  for (let i = 0; i < 140; i++) {
    const t = i / 140;
    const x1 = cx - scale * 0.95 + t * scale * 2.1;
    const y1 = cy - scale * 0.55 + (seededRand(i * 4.1) - 0.35) * scale * 1.6;
    const len = scale * (0.17 + seededRand(i * 9.3) * 0.68);
    const isShadowSide = x1 > cx - scale * 0.12 || y1 > cy + scale * 0.12;
    const alpha = isShadowSide
      ? 0.2 + seededRand(i * 2.7) * 0.34
      : 0.06 + seededRand(i * 2.7) * 0.1;

    ctx.strokeStyle =
      i % 3 === 0 ? `rgba(28, 12, 15, ${alpha.toFixed(3)})` : `rgba(52, 2, 10, ${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(0.7, scale * (0.0045 + seededRand(i * 6.2) * 0.008));
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - len * 0.52, y1 + len * 0.85);
    ctx.stroke();
  }

  for (let i = 0; i < 64; i++) {
    const x1 = cx + (seededRand(i * 7.4) - 0.25) * scale * 1.2;
    const y1 = cy + (seededRand(i * 3.9) - 0.1) * scale * 1.15;
    const len = scale * (0.13 + seededRand(i * 11.2) * 0.4);
    ctx.strokeStyle = `rgba(22, 6, 9, ${(0.18 + seededRand(i * 5.1) * 0.28).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.7, scale * (0.0055 + seededRand(i * 8.4) * 0.005));
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + len * 0.72, y1 + len * 0.65);
    ctx.stroke();
  }

  // Wet highlight on upper-left lobe
  ctx.fillStyle = 'rgba(255, 224, 218, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx - scale * 0.34, cy - scale * 0.34, scale * 0.13, scale * 0.066, -0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 236, 230, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx - scale * 0.39, cy - scale * 0.36, scale * 0.056, scale * 0.024, -0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Organic blood-ink drips
  const drips = [
    {x: cx - scale * 0.014, y: cy + scale * 0.94, len: scale * 0.62, w: scale * 0.035},
    {x: cx + scale * 0.18, y: cy + scale * 0.68, len: scale * 0.4, w: scale * 0.026},
    {x: cx - scale * 0.25, y: cy + scale * 0.56, len: scale * 0.26, w: scale * 0.021},
    {x: cx + scale * 0.39, y: cy + scale * 0.36, len: scale * 0.32, w: scale * 0.019},
  ];
  drips.forEach((d) => {
    const dg = ctx.createLinearGradient(d.x, d.y, d.x, d.y + d.len);
    dg.addColorStop(0, '#4f040f');
    dg.addColorStop(0.55, '#8f0e21');
    dg.addColorStop(1, '#580511');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(d.x - d.w * 0.55, d.y);
    ctx.quadraticCurveTo(d.x - d.w * 0.28, d.y + d.len * 0.55, d.x - d.w * 0.72, d.y + d.len - d.w);
    ctx.arc(d.x, d.y + d.len - d.w * 0.85, d.w * 0.78, Math.PI, 0, true);
    ctx.quadraticCurveTo(d.x + d.w * 0.28, d.y + d.len * 0.55, d.x + d.w * 0.55, d.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 222, 218, 0.42)';
    ctx.beginPath();
    ctx.ellipse(d.x - d.w * 0.2, d.y + d.len - d.w * 1.15, d.w * 0.16, d.w * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle ink specks
  for (let i = 0; i < 16; i++) {
    const ang = seededRand(i * 12.1) * Math.PI * 1.4 - 0.3;
    const dist = scale * (0.98 + seededRand(i * 6.7) * 0.42);
    const sx = cx + Math.cos(ang) * dist * 0.82;
    const sy = cy + scale * 0.28 + Math.sin(ang) * dist * 0.65;
    const sr = Math.max(0.8, scale * (0.006 + seededRand(i * 17.3) * 0.019));
    ctx.fillStyle = `rgba(116, 10, 24, ${(0.35 + seededRand(i * 3.1) * 0.45).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-drawn multi-pass graphite contour
  const contourBase = lightPaper ? '26, 16, 18' : '240, 218, 210';
  [
    {ox: 0, oy: 0, sc: 1.0, seed: 0.4, lw: 3.0, alpha: 0.78},
    {ox: 2.2, oy: -1.8, sc: 1.016, seed: 2.1, lw: 1.5, alpha: 0.48},
    {ox: -2.0, oy: 1.6, sc: 0.992, seed: 4.5, lw: 1.3, alpha: 0.36},
    {ox: 1.1, oy: 2.8, sc: 1.028, seed: 6.2, lw: 1.0, alpha: 0.25},
  ].forEach((pass) => {
    ctx.save();
    buildHeartPath(
      ctx,
      cx + pass.ox * (scale / 212),
      cy + pass.oy * (scale / 212),
      scale * pass.sc,
      pass.seed,
    );
    ctx.strokeStyle = `rgba(${contourBase}, ${pass.alpha})`;
    ctx.lineWidth = Math.max(0.7, pass.lw * (scale / 212));
    ctx.stroke();
    ctx.restore();
  });

  if (showInitial) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = lightPaper ? 'rgba(42, 26, 28, 0.56)' : 'rgba(232, 198, 122, 0.65)';
    ctx.font = `italic 400 ${Math.round(scale * 0.16)}px "Cormorant", Georgia, serif`;
    ctx.fillText('M', cx + scale * 0.7, cy + scale * 1.2);
  }
}

/**
 * Hand-drawn crimson-ink botanical rose with layered watercolor petals & graphite stem.
 */
export function drawCrimsonRose(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  lightPaper = true,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft watercolor bleed behind rose blossom
  const halo = ctx.createRadialGradient(0, -scale * 0.25, scale * 0.08, 0, -scale * 0.22, scale * 0.62);
  halo.addColorStop(0, 'rgba(138, 12, 28, 0.28)');
  halo.addColorStop(1, 'rgba(138, 12, 28, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -scale * 0.24, scale * 0.62, 0, Math.PI * 2);
  ctx.fill();

  const strokeInk = lightPaper ? 'rgba(30, 14, 18, 0.72)' : 'rgba(238, 212, 206, 0.58)';

  // Stem with slight natural bend
  ctx.strokeStyle = strokeInk;
  ctx.lineWidth = Math.max(1.2, scale * 0.024);
  ctx.beginPath();
  ctx.moveTo(0, scale * 0.05);
  ctx.bezierCurveTo(-scale * 0.14, scale * 0.45, scale * 0.18, scale * 0.78, -scale * 0.02, scale * 1.22);
  ctx.stroke();

  // Secondary sketchy stem stroke
  ctx.strokeStyle = lightPaper ? 'rgba(92, 10, 22, 0.36)' : 'rgba(182, 34, 54, 0.4)';
  ctx.lineWidth = Math.max(0.8, scale * 0.012);
  ctx.beginPath();
  ctx.moveTo(scale * 0.02, scale * 0.08);
  ctx.bezierCurveTo(-scale * 0.11, scale * 0.44, scale * 0.21, scale * 0.8, 0, scale * 1.24);
  ctx.stroke();

  // Tiny thorns
  ctx.strokeStyle = strokeInk;
  ctx.lineWidth = Math.max(1, scale * 0.016);
  [
    [-0.04, 0.38, -0.14, 0.33],
    [0.08, 0.74, 0.18, 0.7],
  ].forEach(([x0, y0, x1, y1]) => {
    ctx.beginPath();
    ctx.moveTo(x0 * scale, y0 * scale);
    ctx.lineTo(x1 * scale, y1 * scale);
    ctx.stroke();
  });

  // Two delicate shaded ink leaves
  const drawLeaf = (ox: number, oy: number, ang: number, size: number) => {
    ctx.save();
    ctx.translate(ox * scale, oy * scale);
    ctx.rotate(ang);
    const lg = ctx.createLinearGradient(0, 0, size * scale, 0);
    lg.addColorStop(0, 'rgba(72, 8, 18, 0.48)');
    lg.addColorStop(1, 'rgba(155, 22, 42, 0.16)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.5 * scale, -size * 0.36 * scale, size * scale, 0);
    ctx.quadraticCurveTo(size * 0.5 * scale, size * 0.36 * scale, 0, 0);
    ctx.fill();
    ctx.strokeStyle = strokeInk;
    ctx.lineWidth = Math.max(0.9, scale * 0.016);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size * 0.85 * scale, 0);
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(-0.02, 0.52, -2.55, 0.42);
  drawLeaf(0.06, 0.84, -0.45, 0.38);

  // Layered crimson watercolor rose petals
  const petals = [
    {x: 0, y: -0.26, rx: 0.36, ry: 0.28, rot: -0.1, col: 'rgba(152, 16, 36, 0.58)'},
    {x: -0.18, y: -0.2, rx: 0.26, ry: 0.24, rot: -0.5, col: 'rgba(182, 24, 48, 0.62)'},
    {x: 0.18, y: -0.21, rx: 0.26, ry: 0.24, rot: 0.48, col: 'rgba(116, 10, 26, 0.68)'},
    {x: 0, y: -0.1, rx: 0.29, ry: 0.2, rot: 0.05, col: 'rgba(84, 6, 18, 0.72)'},
    {x: -0.06, y: -0.32, rx: 0.18, ry: 0.14, rot: -0.3, col: 'rgba(208, 34, 58, 0.72)'},
    {x: 0.05, y: -0.28, rx: 0.14, ry: 0.12, rot: 0.4, col: 'rgba(64, 4, 12, 0.82)'},
  ];
  petals.forEach((p) => {
    ctx.save();
    ctx.translate(p.x * scale, p.y * scale);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.rx * scale, p.ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = strokeInk;
    ctx.lineWidth = Math.max(0.8, scale * 0.015);
    ctx.stroke();
    ctx.restore();
  });

  // Hand-drawn spiral inner rose core
  ctx.strokeStyle = 'rgba(24, 2, 7, 0.8)';
  ctx.lineWidth = Math.max(1.0, scale * 0.018);
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 4.5; a += 0.22) {
    const r = (a / (Math.PI * 4.5)) * scale * 0.16;
    const px = Math.cos(a) * r;
    const py = -scale * 0.27 + Math.sin(a) * r * 0.78;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Single delicate falling crimson drop below petal
  const dropX = scale * 0.18;
  const dropY = scale * 0.02;
  ctx.fillStyle = '#8b0d20';
  ctx.beginPath();
  ctx.moveTo(dropX - scale * 0.014, dropY);
  ctx.lineTo(dropX - scale * 0.01, dropY + scale * 0.22);
  ctx.arc(dropX, dropY + scale * 0.23, scale * 0.022, Math.PI, 0, true);
  ctx.lineTo(dropX + scale * 0.014, dropY);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Hand-drawn crimson-ink infinity knot (two loops softly bleeding crimson ink).
 */
export function drawInkKnot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  lightPaper = false,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const halo = ctx.createRadialGradient(0, 0, scale * 0.1, 0, 0, scale * 0.9);
  halo.addColorStop(0, 'rgba(155, 18, 38, 0.34)');
  halo.addColorStop(1, 'rgba(155, 18, 38, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(0, 0, scale * 0.95, scale * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  const passes = [
    {lw: 4.5, col: 'rgba(138, 12, 30, 0.72)', off: 0},
    {lw: 2.0, col: lightPaper ? 'rgba(28, 14, 18, 0.8)' : 'rgba(248, 224, 214, 0.65)', off: 0.03},
    {lw: 1.2, col: 'rgba(196, 36, 56, 0.45)', off: -0.025},
  ];
  passes.forEach((p) => {
    ctx.strokeStyle = p.col;
    ctx.lineWidth = Math.max(0.8, p.lw * (scale / 110));
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const t = (i / 90) * Math.PI * 2;
      const denom = 1 + Math.sin(t) * Math.sin(t);
      const x = (Math.cos(t) / denom) * scale * (0.76 + p.off);
      const y = ((Math.sin(t) * Math.cos(t)) / denom) * scale * (0.72 + p.off);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  });

  // Subtle ink specks
  for (let i = 0; i < 8; i++) {
    const sx = (seededRand(i * 5.7) - 0.5) * scale * 1.5;
    const sy = (seededRand(i * 9.1) - 0.25) * scale * 0.7;
    ctx.fillStyle = 'rgba(155, 18, 38, 0.55)';
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.8, scale * 0.015), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Hand-drawn crimson-ink crescent moon with sketchy speckles.
 */
export function drawCrimsonCrescent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  lightPaper = true,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.35);

  const grad = ctx.createRadialGradient(-scale * 0.2, -scale * 0.2, scale * 0.05, 0, 0, scale * 0.8);
  grad.addColorStop(0, '#c81d33');
  grad.addColorStop(0.65, '#780b1d');
  grad.addColorStop(1, '#32030a');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.arc(0, 0, scale * 0.65, 0.35, Math.PI * 2 - 0.35, false);
  ctx.arc(scale * 0.26, -scale * 0.04, scale * 0.52, Math.PI * 2 - 0.65, 0.65, true);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = lightPaper ? 'rgba(28, 12, 16, 0.75)' : 'rgba(245, 224, 214, 0.6)';
  ctx.lineWidth = Math.max(1.0, scale * 0.028);
  ctx.stroke();

  // Tiny hand-inked sparkle flecks nearby
  [
    [0.52, -0.32, 0.032],
    [0.64, 0.06, 0.022],
    [0.36, -0.58, 0.02],
  ].forEach(([sx, sy, sr]) => {
    ctx.fillStyle = 'rgba(155, 18, 38, 0.72)';
    ctx.beginPath();
    ctx.arc(sx * scale, sy * scale, Math.max(1.2, sr * scale), 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}
