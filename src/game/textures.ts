import * as THREE from 'three';

export const isSoftwareRendererFromGL = (gl: WebGLRenderingContext | WebGL2RenderingContext): boolean => {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
};

export interface ProceduralTextureSet {
  jungleGround: THREE.CanvasTexture;
  ancientStone: THREE.CanvasTexture;
  carvedGold: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  cavernRock: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
}

let cachedTextures: ProceduralTextureSet | null = null;

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function getProceduralTextures(): ProceduralTextureSet {
  if (cachedTextures) return cachedTextures;

  // 1. Lush Jungle Floor (moss, soil, subtle fallen leaves)
  const [gCanvas, gCtx] = createCanvas(256);
  gCtx.fillStyle = '#243c23';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 4;
    const palette = ['#2d4d28', '#1d321c', '#3a5a2c', '#3b3322', '#496b34'];
    gCtx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
    gCtx.globalAlpha = 0.45 + Math.random() * 0.4;
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  gCtx.globalAlpha = 1;
  const jungleGround = finalizeTexture(gCanvas, 28, 28, true);

  // 2. Ancient Carved Temple Stone (ashlar blocks, weathered mortar & moss veins)
  const [sCanvas, sCtx] = createCanvas(256);
  sCtx.fillStyle = '#5c5a50';
  sCtx.fillRect(0, 0, 256, 256);
  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const colW = 256 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const shade = 78 + Math.floor(Math.random() * 24);
      sCtx.fillStyle = `rgb(${shade + 4}, ${shade + 2}, ${shade - 8})`;
      sCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      // Subtle weathering speckles
      for (let k = 0; k < 28; k++) {
        sCtx.fillStyle = Math.random() > 0.35 ? 'rgba(30,28,22,0.22)' : 'rgba(62,92,48,0.28)';
        sCtx.fillRect(
          bx + 4 + Math.random() * (colW - 10),
          by + 4 + Math.random() * (rowH - 10),
          2 + Math.random() * 5,
          2 + Math.random() * 4
        );
      }
    }
  }
  const ancientStone = finalizeTexture(sCanvas, 3, 3, true);

  // 3. Carved Bronze & Gold Relief
  const [auCanvas, auCtx] = createCanvas(256);
  const grad = auCtx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c89b3c');
  grad.addColorStop(0.5, '#e8c468');
  grad.addColorStop(1, '#8c6323');
  auCtx.fillStyle = grad;
  auCtx.fillRect(0, 0, 256, 256);
  auCtx.strokeStyle = 'rgba(70, 44, 12, 0.55)';
  auCtx.lineWidth = 4;
  for (let ring = 24; ring <= 112; ring += 22) {
    auCtx.strokeRect(128 - ring, 128 - ring, ring * 2, ring * 2);
  }
  auCtx.beginPath();
  auCtx.arc(128, 128, 42, 0, Math.PI * 2);
  auCtx.stroke();
  const carvedGold = finalizeTexture(auCanvas, 1, 1, true);

  // 4. Jungle Tree Bark
  const [bCanvas, bCtx] = createCanvas(128);
  bCtx.fillStyle = '#3f2d1d';
  bCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 160; i++) {
    bCtx.fillStyle = i % 3 === 0 ? '#2b1d12' : i % 3 === 1 ? '#523b26' : '#354929';
    bCtx.fillRect(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 3, 18 + Math.random() * 35);
  }
  const bark = finalizeTexture(bCanvas, 2, 4, true);

  // 5. Subterranean Cavern Basalt
  const [cCanvas, cCtx] = createCanvas(256);
  cCtx.fillStyle = '#1b1d28';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const shade = 20 + Math.floor(Math.random() * 34);
    cCtx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 14})`;
    cCtx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 8, 3 + Math.random() * 6);
  }
  const cavernRock = finalizeTexture(cCanvas, 18, 18, true);

  // 6. Water Caustic Shimmer
  const [wCanvas, wCtx] = createCanvas(256);
  wCtx.fillStyle = '#196f78';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    wCtx.strokeStyle = 'rgba(130, 238, 240, 0.28)';
    wCtx.lineWidth = 2 + Math.random() * 3;
    wCtx.beginPath();
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    wCtx.arc(x, y, 10 + Math.random() * 24, 0, Math.PI * 1.4);
    wCtx.stroke();
  }
  const waterRipple = finalizeTexture(wCanvas, 6, 12, true);

  cachedTextures = {
    jungleGround,
    ancientStone,
    carvedGold,
    bark,
    cavernRock,
    waterRipple,
  };
  return cachedTextures;
}
