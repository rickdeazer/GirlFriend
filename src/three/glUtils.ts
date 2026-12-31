import * as THREE from 'three';

/**
 * Attaches graceful WebGL context loss/restore listeners so GPU throttling
 * never crashes or reloads the page.
 */
export function attachContextGuard(
  renderer: THREE.WebGLRenderer,
  onLostChange?: (lost: boolean) => void,
): () => void {
  const canvas = renderer.domElement;
  const handleLost = (e: Event) => {
    e.preventDefault();
    onLostChange?.(true);
  };
  const handleRestored = () => {
    onLostChange?.(false);
  };
  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);

  return () => {
    canvas.removeEventListener('webglcontextlost', handleLost);
    canvas.removeEventListener('webglcontextrestored', handleRestored);
  };
}

/**
 * High-contrast 128x64 equirectangular studio reflection map engineered for
 * brushed titanium, sapphire glass, and gold-rose specular gleams.
 */
export function createStudioGradientEnv(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.22, '#dbeafe');
  grad.addColorStop(0.42, '#1e3a8a');
  grad.addColorStop(0.55, '#0b1224');
  grad.addColorStop(0.72, '#60a5fa');
  grad.addColorStop(0.88, '#fda4af');
  grad.addColorStop(1.0, '#e0f2fe');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);

  // Studio softbox highlights for razor-sharp metallic & glass bevel reflections
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(10, 6, 24, 11);
  ctx.fillRect(68, 9, 20, 14);
  ctx.fillRect(102, 22, 16, 20);

  ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
  ctx.fillRect(42, 34, 22, 7);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.65)';
  ctx.fillRect(16, 44, 26, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial shadow / glow disc texture for grounding hero sculptures
 * and casting atmospheric horizon glow without external assets.
 */
export function createRadialGlowTexture(
  innerColor: string,
  midColor: string,
  outerColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  grad.addColorStop(0.0, innerColor);
  grad.addColorStop(0.42, midColor);
  grad.addColorStop(1.0, outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
