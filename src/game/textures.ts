import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  curb: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  terraceGrass: THREE.CanvasTexture;
  pagodaRoof: THREE.CanvasTexture;
  finishLine: THREE.CanvasTexture;
  finishBanner: THREE.CanvasTexture;
  boostPad: THREE.CanvasTexture;
  chevronSign: THREE.CanvasTexture;
  shopSigns: THREE.CanvasTexture[];
  contactShadow: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Asphalt road with warm mountain grit, tire wear lanes, solid edges, white dashed center
  const [ac, actx] = makeCanvas(512, 512);
  actx.fillStyle = '#323842';
  actx.fillRect(0, 0, 512, 512);
  // Subtle aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 42 + Math.floor(Math.random() * 34);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Subtle dusty edges typical of Himalayan hill roads
  const leftDust = actx.createLinearGradient(0, 0, 72, 0);
  leftDust.addColorStop(0, 'rgba(138, 114, 82, 0.45)');
  leftDust.addColorStop(1, 'rgba(138, 114, 82, 0)');
  actx.fillStyle = leftDust;
  actx.fillRect(0, 0, 72, 512);
  const rightDust = actx.createLinearGradient(440, 0, 512, 0);
  rightDust.addColorStop(0, 'rgba(138, 114, 82, 0)');
  rightDust.addColorStop(1, 'rgba(138, 114, 82, 0.45)');
  actx.fillStyle = rightDust;
  actx.fillRect(440, 0, 72, 512);
  // Faint tire wear tracks
  actx.fillStyle = 'rgba(20, 24, 30, 0.25)';
  actx.fillRect(128, 0, 48, 512);
  actx.fillRect(336, 0, 48, 512);
  // Solid shoulder lines
  actx.fillStyle = '#e2e8f0';
  actx.fillRect(28, 0, 9, 512);
  actx.fillRect(475, 0, 9, 512);
  // Center dashed yellow-white Himalayan highway stripe
  actx.fillStyle = '#f8fafc';
  actx.fillRect(250, 32, 12, 170);
  actx.fillRect(250, 288, 12, 170);
  const asphalt = configureColorTex(ac, aniso, 1, 1);

  // 2. Dirt off-road shortcut track
  const [dc, dctx] = makeCanvas(256, 256);
  dctx.fillStyle = '#9c7850';
  dctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = Math.random() * 3 + 1;
    const tone = Math.random() > 0.5 ? '#b38b5d' : '#7b5c3c';
    dctx.fillStyle = tone;
    dctx.fillRect(x, y, r, r);
  }
  // Darker tire ruts
  dctx.fillStyle = 'rgba(92, 66, 38, 0.45)';
  dctx.fillRect(58, 0, 34, 256);
  dctx.fillRect(164, 0, 34, 256);
  // Grassy edge fringe
  dctx.fillStyle = 'rgba(72, 108, 56, 0.65)';
  dctx.fillRect(0, 0, 20, 256);
  dctx.fillRect(236, 0, 20, 256);
  const dirt = configureColorTex(dc, aniso, 1, 1);

  // 3. Red & white corner apex curb
  const [cc, cctx] = makeCanvas(128, 256);
  for (let y = 0; y < 256; y += 64) {
    cctx.fillStyle = (y / 64) % 2 === 0 ? '#dc2626' : '#f8fafc';
    cctx.fillRect(0, y, 128, 64);
  }
  cctx.fillStyle = 'rgba(0,0,0,0.12)';
  cctx.fillRect(0, 0, 12, 256);
  const curb = configureColorTex(cc, aniso, 1, 1);

  // 4. Himalayan stone retaining wall
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#5f6368';
  sctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = (row % 2) * 28;
    for (let x = -32; x < 288; x += 56) {
      const shade = 100 + Math.floor(Math.random() * 48);
      const warm = Math.floor(Math.random() * 14);
      sctx.fillStyle = `rgb(${shade + warm},${shade + 4},${shade - 6})`;
      sctx.fillRect(x + offset + 3, y + 3, 50, 26);
    }
  }
  const stoneWall = configureColorTex(sc, aniso, 3, 1);

  // 5. Lush green & subtle grain grass for terraced hillsides
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#5d8a45';
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    gctx.fillStyle =
      Math.random() > 0.45 ? 'rgba(116, 158, 72, 0.35)' : 'rgba(68, 102, 48, 0.35)';
    gctx.fillRect(x, y, 3, 3);
  }
  const terraceGrass = configureColorTex(gc, aniso, 18, 18);

  // 6. Pagoda terracotta tile roof
  const [pc, pctx] = makeCanvas(256, 256);
  pctx.fillStyle = '#923d28';
  pctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    for (let col = 0; col < 16; col++) {
      const x = col * 16;
      const shade = Math.random() * 24 - 12;
      pctx.fillStyle = `rgb(${155 + shade},${68 + shade * 0.5},${42 + shade * 0.4})`;
      pctx.fillRect(x + 1, y + 2, 14, 28);
      pctx.fillStyle = 'rgba(40, 12, 8, 0.32)';
      pctx.fillRect(x, y + 28, 16, 4);
    }
  }
  const pagodaRoof = configureColorTex(pc, aniso, 2, 2);

  // 7. Checkered finish line strip
  const [fc, fctx] = makeCanvas(512, 128);
  const cell = 32;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 512; x += cell) {
      fctx.fillStyle = (x / cell + y / cell) % 2 === 0 ? '#f8fafc' : '#0f172a';
      fctx.fillRect(x, y, cell, cell);
    }
  }
  const finishLine = configureColorTex(fc, aniso, 1, 1, THREE.ClampToEdgeWrapping);

  // 8. Finish banner
  const [bc, bctx] = makeCanvas(1024, 192);
  bctx.fillStyle = '#b91c1c';
  bctx.fillRect(0, 0, 1024, 192);
  bctx.fillStyle = '#f59e0b';
  bctx.fillRect(0, 0, 1024, 16);
  bctx.fillRect(0, 176, 1024, 16);
  // Subtle geometric border triangles
  bctx.fillStyle = '#fef3c7';
  for (let x = 0; x < 1024; x += 48) {
    bctx.beginPath();
    bctx.moveTo(x, 16);
    bctx.lineTo(x + 24, 34);
    bctx.lineTo(x + 48, 16);
    bctx.fill();
    bctx.beginPath();
    bctx.moveTo(x, 176);
    bctx.lineTo(x + 24, 158);
    bctx.lineTo(x + 48, 176);
    bctx.fill();
  }
  bctx.fillStyle = '#ffffff';
  bctx.font = 'bold 74px sans-serif';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText('NEPAL RUSH  •  FINISH', 512, 98);
  const finishBanner = configureColorTex(bc, aniso, 1, 1, THREE.ClampToEdgeWrapping);

  // 9. Boost pad animated chevrons
  const [bpc, bpctx] = makeCanvas(256, 512);
  bpctx.fillStyle = '#0c4a6e';
  bpctx.fillRect(0, 0, 256, 512);
  const drawChevron = (y: number, color: string) => {
    bpctx.strokeStyle = color;
    bpctx.lineWidth = 28;
    bpctx.lineCap = 'round';
    bpctx.lineJoin = 'round';
    bpctx.beginPath();
    bpctx.moveTo(32, y + 66);
    bpctx.lineTo(128, y);
    bpctx.lineTo(224, y + 66);
    bpctx.stroke();
  };
  for (let y = 32; y < 512; y += 128) {
    drawChevron(y + 12, '#38bdf8');
    drawChevron(y - 8, '#facc15');
  }
  const boostPad = configureColorTex(bpc, aniso, 1, 1);

  // 10. Roadside corner warning chevron sign
  const [chc, chctx] = makeCanvas(256, 128);
  chctx.fillStyle = '#f59e0b';
  chctx.fillRect(0, 0, 256, 128);
  chctx.fillStyle = '#0f172a';
  chctx.beginPath();
  chctx.moveTo(60, 0);
  chctx.lineTo(150, 0);
  chctx.lineTo(210, 64);
  chctx.lineTo(150, 128);
  chctx.lineTo(60, 128);
  chctx.lineTo(120, 64);
  chctx.closePath();
  chctx.fill();
  const chevronSign = configureColorTex(chc, aniso, 1, 1, THREE.ClampToEdgeWrapping);

  // 11. Roadside Nepalese shop signs
  const signDefs = [
    { bg: '#b91c1c', fg: '#fef3c7', text: 'CHAI HOUSE' },
    { bg: '#0369a1', fg: '#f8fafc', text: 'LAKE VIEW' },
    { bg: '#d97706', fg: '#0f172a', text: 'MOMO PALACE' },
    { bg: '#15803d', fg: '#fef9c3', text: 'TREK GEAR' },
  ];
  const shopSigns = signDefs.map((def) => {
    const [shc, shctx] = makeCanvas(256, 96);
    shctx.fillStyle = def.bg;
    shctx.fillRect(0, 0, 256, 96);
    shctx.strokeStyle = def.fg;
    shctx.lineWidth = 6;
    shctx.strokeRect(6, 6, 244, 84);
    shctx.fillStyle = def.fg;
    shctx.font = 'bold 28px sans-serif';
    shctx.textAlign = 'center';
    shctx.textBaseline = 'middle';
    shctx.fillText(def.text, 128, 48);
    return configureColorTex(shc, aniso, 1, 1, THREE.ClampToEdgeWrapping);
  });

  // 12. Radial contact shadow
  const [csc, csctx] = makeCanvas(128, 128);
  const grad = csctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(5, 10, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(5, 10, 18, 0.35)');
  grad.addColorStop(1, 'rgba(5, 10, 18, 0)');
  csctx.fillStyle = grad;
  csctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csc);
  contactShadow.needsUpdate = true;

  // 13. Subtle water ripple texture
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#808080';
  wctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const y = Math.random() * 256;
    const x = Math.random() * 256;
    const w = 28 + Math.random() * 64;
    const alpha = 0.14 + Math.random() * 0.2;
    wctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(30,45,60,${alpha})`;
    wctx.fillRect(x, y, w, 4);
  }
  const waterRipple = new THREE.CanvasTexture(wc);
  waterRipple.wrapS = THREE.RepeatWrapping;
  waterRipple.wrapT = THREE.RepeatWrapping;
  waterRipple.repeat.set(16, 16);
  waterRipple.needsUpdate = true;

  return {
    asphalt,
    dirt,
    curb,
    stoneWall,
    terraceGrass,
    pagodaRoof,
    finishLine,
    finishBanner,
    boostPad,
    chevronSign,
    shopSigns,
    contactShadow,
    waterRipple,
    dispose() {
      asphalt.dispose();
      dirt.dispose();
      curb.dispose();
      stoneWall.dispose();
      terraceGrass.dispose();
      pagodaRoof.dispose();
      finishLine.dispose();
      finishBanner.dispose();
      boostPad.dispose();
      chevronSign.dispose();
      shopSigns.forEach((s) => s.dispose());
      contactShadow.dispose();
      waterRipple.dispose();
    },
  };
}
