import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  dirtMap: THREE.CanvasTexture;
  dirtBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  rustMetalMap: THREE.CanvasTexture;
  rustMetalBump: THREE.CanvasTexture;
  warningSignMap: THREE.CanvasTexture;
  fuelSignMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.CanvasTexture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createProceduralTextureSet(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const rand = mulberry32(48271);

  // 1. Damaged Asphalt Highway Texture (512x512)
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const [asphBumpC, asphBumpCtx] = makeCanvas(512, 512);
  asphCtx.fillStyle = '#292b2e';
  asphCtx.fillRect(0, 0, 512, 512);
  asphBumpCtx.fillStyle = '#808080';
  asphBumpCtx.fillRect(0, 0, 512, 512);

  // Organic aggregate grit & weathered tar patches
  for (let i = 0; i < 9500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 28 + Math.floor(rand() * 32);
    const sz = rand() < 0.7 ? 2 : 3;
    asphCtx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    asphCtx.fillRect(x, y, sz, sz);
    const bv = 95 + Math.floor(rand() * 75);
    asphBumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    asphBumpCtx.fillRect(x, y, sz, sz);
  }
  for (let p = 0; p < 14; p++) {
    asphCtx.fillStyle = 'rgba(18, 19, 21, 0.28)';
    asphCtx.beginPath();
    asphCtx.ellipse(rand() * 512, rand() * 512, 16 + rand() * 34, 10 + rand() * 24, rand() * 3, 0, Math.PI * 2);
    asphCtx.fill();
  }

  // Side shoulder dirt bleed
  const leftGrad = asphCtx.createLinearGradient(0, 0, 55, 0);
  leftGrad.addColorStop(0, 'rgba(84, 73, 56, 0.85)');
  leftGrad.addColorStop(1, 'rgba(84, 73, 56, 0)');
  asphCtx.fillStyle = leftGrad;
  asphCtx.fillRect(0, 0, 55, 512);

  const rightGrad = asphCtx.createLinearGradient(512, 0, 457, 0);
  rightGrad.addColorStop(0, 'rgba(84, 73, 56, 0.85)');
  rightGrad.addColorStop(1, 'rgba(84, 73, 56, 0)');
  asphCtx.fillStyle = rightGrad;
  asphCtx.fillRect(457, 0, 55, 512);

  // White weathered edge lines
  asphCtx.fillStyle = 'rgba(215, 212, 198, 0.55)';
  asphCtx.fillRect(34, 0, 8, 512);
  asphCtx.fillRect(470, 0, 8, 512);

  // Dashed weathered yellow centerline
  asphCtx.fillStyle = 'rgba(208, 152, 48, 0.78)';
  for (let y = 16; y < 512; y += 96) {
    asphCtx.fillRect(251, y, 10, 54);
  }

  // Fine organic asphalt cracks
  asphCtx.strokeStyle = 'rgba(14, 15, 17, 0.75)';
  asphBumpCtx.strokeStyle = 'rgb(34, 34, 34)';
  asphCtx.lineWidth = 1.5;
  asphBumpCtx.lineWidth = 2;
  for (let c = 0; c < 12; c++) {
    let cx = 65 + rand() * 380;
    let cy = rand() * 512;
    asphCtx.beginPath();
    asphBumpCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    asphBumpCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 26;
      cy += 10 + rand() * 18;
      asphCtx.lineTo(cx, cy);
      asphBumpCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
    asphBumpCtx.stroke();
  }

  const asphaltMap = configureTex(new THREE.CanvasTexture(asphC), true, 1, 24, aniso);
  const asphaltBump = configureTex(new THREE.CanvasTexture(asphBumpC), false, 1, 24, aniso);

  // 2. Wasteland Dirt / Scrubland Ground Texture (512x512)
  const [dirtC, dirtCtx] = makeCanvas(512, 512);
  const [dirtBumpC, dirtBumpCtx] = makeCanvas(512, 512);
  dirtCtx.fillStyle = '#4c4335';
  dirtCtx.fillRect(0, 0, 512, 512);
  dirtBumpCtx.fillStyle = '#808080';
  dirtBumpCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6000; i++) {
    const x = (i * 89) % 512;
    const y = (i * 151) % 512;
    const isMoss = i % 7 === 0;
    if (isMoss) {
      dirtCtx.fillStyle = 'rgba(65, 76, 48, 0.48)';
      dirtCtx.fillRect(x, y, 4, 4);
    } else {
      const r = 64 + ((i * 17) % 30);
      const g = 55 + ((i * 13) % 24);
      const b = 42 + ((i * 11) % 20);
      dirtCtx.fillStyle = `rgb(${r},${g},${b})`;
      dirtCtx.fillRect(x, y, 3, 3);
    }
    const bv = 80 + ((i * 23) % 90);
    dirtBumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    dirtBumpCtx.fillRect(x, y, 3, 3);
  }

  const dirtMap = configureTex(new THREE.CanvasTexture(dirtC), true, 24, 48, aniso);
  const dirtBump = configureTex(new THREE.CanvasTexture(dirtBumpC), false, 24, 48, aniso);

  // 3. Weathered Concrete / Fuel Station Masonry (256x256)
  const [concC, concCtx] = makeCanvas(256, 256);
  const [concBumpC, concBumpCtx] = makeCanvas(256, 256);
  concCtx.fillStyle = '#73706a';
  concCtx.fillRect(0, 0, 256, 256);
  concBumpCtx.fillStyle = '#888888';
  concBumpCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2500; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const v = 92 + ((i * 19) % 34);
    concCtx.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
    concCtx.fillRect(x, y, 2, 2);
    concBumpCtx.fillStyle = `rgb(${v + 15},${v + 15},${v + 15})`;
    concBumpCtx.fillRect(x, y, 2, 2);
  }
  // Cinderblock seams & grime streaks
  concCtx.strokeStyle = 'rgba(42, 40, 38, 0.55)';
  concBumpCtx.strokeStyle = 'rgb(40, 40, 40)';
  concCtx.lineWidth = 2;
  concBumpCtx.lineWidth = 2;
  for (let y = 32; y < 256; y += 32) {
    concCtx.beginPath();
    concCtx.moveTo(0, y);
    concCtx.lineTo(256, y);
    concCtx.stroke();
    concBumpCtx.beginPath();
    concBumpCtx.moveTo(0, y);
    concBumpCtx.lineTo(256, y);
    concBumpCtx.stroke();
  }
  const concreteMap = configureTex(new THREE.CanvasTexture(concC), true, 2, 2, aniso);
  const concreteBump = configureTex(new THREE.CanvasTexture(concBumpC), false, 2, 2, aniso);

  // 4. Rusted Corrugated / Weathered Metal (256x256)
  const [rustC, rustCtx] = makeCanvas(256, 256);
  const [rustBumpC, rustBumpCtx] = makeCanvas(256, 256);
  rustCtx.fillStyle = '#5a5f63';
  rustCtx.fillRect(0, 0, 256, 256);
  rustBumpCtx.fillStyle = '#808080';
  rustBumpCtx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    rustCtx.fillStyle = 'rgba(0,0,0,0.16)';
    rustCtx.fillRect(x, 0, 6, 256);
    rustBumpCtx.fillStyle = '#4a4a4a';
    rustBumpCtx.fillRect(x, 0, 6, 256);
    rustBumpCtx.fillStyle = '#bababa';
    rustBumpCtx.fillRect(x + 6, 0, 6, 256);
  }
  // Organic rust streaks (varied browns/ochres, never flat orange)
  for (let r = 0; r < 140; r++) {
    const rx = (r * 41) % 256;
    const ry = (r * 79) % 256;
    const w = 4 + (r % 14);
    const h = 10 + (r % 36);
    rustCtx.fillStyle = r % 2 === 0 ? 'rgba(104, 54, 30, 0.42)' : 'rgba(78, 42, 26, 0.35)';
    rustCtx.fillRect(rx, ry, w, h);
  }
  const rustMetalMap = configureTex(new THREE.CanvasTexture(rustC), true, 2, 2, aniso);
  const rustMetalBump = configureTex(new THREE.CanvasTexture(rustBumpC), false, 2, 2, aniso);

  // 5. Outbreak Warning Billboard Sign (512x256)
  const [warnC, warnCtx] = makeCanvas(512, 256);
  warnCtx.fillStyle = '#c4962c';
  warnCtx.fillRect(0, 0, 512, 256);
  warnCtx.strokeStyle = '#1b1a17';
  warnCtx.lineWidth = 14;
  warnCtx.strokeRect(10, 10, 492, 236);
  // Hazard stripes at bottom
  warnCtx.fillStyle = '#1b1a17';
  for (let sx = -40; sx < 540; sx += 44) {
    warnCtx.beginPath();
    warnCtx.moveTo(sx, 214);
    warnCtx.lineTo(sx + 22, 214);
    warnCtx.lineTo(sx + 4, 246);
    warnCtx.lineTo(sx - 18, 246);
    warnCtx.closePath();
    warnCtx.fill();
  }
  warnCtx.fillStyle = '#191714';
  warnCtx.font = 'bold 46px sans-serif';
  warnCtx.textAlign = 'center';
  warnCtx.fillText('QUARANTINE ZONE', 256, 84);
  warnCtx.font = 'bold 26px sans-serif';
  warnCtx.fillText('INFECTED AHEAD · DO NOT STOP', 256, 134);
  warnCtx.font = 'bold 20px monospace';
  warnCtx.fillText('EVACUATION CHECKPOINT 180M NORTH', 256, 178);
  // Grime & scratches
  for (let i = 0; i < 400; i++) {
    warnCtx.fillStyle = 'rgba(30, 25, 20, 0.16)';
    warnCtx.fillRect((i * 71) % 512, (i * 113) % 256, 4, 3);
  }
  const warningSignMap = configureTex(new THREE.CanvasTexture(warnC), true, 1, 1, aniso);
  warningSignMap.wrapS = THREE.ClampToEdgeWrapping;
  warningSignMap.wrapT = THREE.ClampToEdgeWrapping;

  // 6. Fuel Station Canopy Sign (512x128)
  const [fuelC, fuelCtx] = makeCanvas(512, 128);
  fuelCtx.fillStyle = '#23282e';
  fuelCtx.fillRect(0, 0, 512, 128);
  fuelCtx.fillStyle = '#9e3326';
  fuelCtx.fillRect(0, 0, 512, 20);
  fuelCtx.fillRect(0, 108, 512, 20);
  fuelCtx.fillStyle = '#e5dcc5';
  fuelCtx.font = 'bold 44px sans-serif';
  fuelCtx.textAlign = 'center';
  fuelCtx.fillText('RED ROCK FUEL', 256, 76);
  for (let i = 0; i < 240; i++) {
    fuelCtx.fillStyle = 'rgba(20, 18, 16, 0.25)';
    fuelCtx.fillRect((i * 83) % 512, (i * 47) % 128, 6, 4);
  }
  const fuelSignMap = configureTex(new THREE.CanvasTexture(fuelC), true, 1, 1, aniso);
  fuelSignMap.wrapS = THREE.ClampToEdgeWrapping;
  fuelSignMap.wrapT = THREE.ClampToEdgeWrapping;

  // 7. Soft Radial Contact Shadow Disc (128x128)
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const grad = shadCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  return {
    asphaltMap,
    asphaltBump,
    dirtMap,
    dirtBump,
    concreteMap,
    concreteBump,
    rustMetalMap,
    rustMetalBump,
    warningSignMap,
    fuelSignMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      dirtMap.dispose();
      dirtBump.dispose();
      concreteMap.dispose();
      concreteBump.dispose();
      rustMetalMap.dispose();
      rustMetalBump.dispose();
      warningSignMap.dispose();
      fuelSignMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
