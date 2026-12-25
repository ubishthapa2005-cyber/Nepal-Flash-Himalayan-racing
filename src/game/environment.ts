import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { TrackData } from './track';
import { GraphicsQuality } from './types';

export interface EnvironmentObjects {
  root: THREE.Group;
  itemBoxMeshes: THREE.Mesh[];
  boostPadMaterials: THREE.MeshStandardMaterial[];
  prayerFlags: THREE.Mesh[];
  boats: THREE.Group[];
  waterMesh: THREE.Mesh;
  update: (time: number, dt: number) => void;
  dispose: () => void;
}

function createRibbonGeometry(
  positions: THREE.Vector3[],
  rights: THREE.Vector3[],
  width: number,
  closed: boolean,
  uvRepeatLen: number,
  yOffset = 0,
  addSkirts = false,
  skirtDepth = 10,
): THREE.BufferGeometry {
  const count = positions.length;
  const segCount = closed ? count : count - 1;
  const halfW = width * 0.5;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let accLen = 0;
  for (let i = 0; i <= segCount; i++) {
    const idx = i % count;
    const p = positions[idx];
    const r = rights[idx];
    if (i > 0) {
      const prev = positions[(i - 1) % count];
      accLen += p.distanceTo(prev);
    }
    const v = accLen / uvRepeatLen;

    // Top road left & right vertices
    verts.push(p.x - r.x * halfW, p.y + yOffset, p.z - r.z * halfW);
    verts.push(p.x + r.x * halfW, p.y + yOffset, p.z + r.z * halfW);
    uvs.push(0, v);
    uvs.push(1, v);
  }

  for (let i = 0; i < segCount; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  // Optional side skirts / stone retaining embankments so elevated roads feel solid
  if (addSkirts) {
    const baseVertOffset = verts.length / 3;
    accLen = 0;
    for (let i = 0; i <= segCount; i++) {
      const idx = i % count;
      const p = positions[idx];
      const r = rights[idx];
      if (i > 0) accLen += p.distanceTo(positions[(i - 1) % count]);
      const v = accLen / 12;

      // Left skirt (top, bottom)
      verts.push(p.x - r.x * halfW, p.y + yOffset, p.z - r.z * halfW);
      verts.push(p.x - r.x * (halfW + 3.2), p.y - skirtDepth, p.z - r.z * (halfW + 3.2));
      uvs.push(0, v);
      uvs.push(1, v);

      // Right skirt (top, bottom)
      verts.push(p.x + r.x * halfW, p.y + yOffset, p.z + r.z * halfW);
      verts.push(p.x + r.x * (halfW + 3.2), p.y - skirtDepth, p.z + r.z * (halfW + 3.2));
      uvs.push(0, v);
      uvs.push(1, v);
    }
    for (let i = 0; i < segCount; i++) {
      const la = baseVertOffset + i * 4;
      const lb = la + 1;
      const lc = la + 4;
      const ld = la + 5;
      indices.push(la, lb, lc);
      indices.push(lb, ld, lc);

      const ra = baseVertOffset + i * 4 + 2;
      const rb = ra + 1;
      const rc = ra + 4;
      const rd = ra + 5;
      indices.push(ra, rc, rb);
      indices.push(rb, rc, rd);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSkyDome(isSarangkot: boolean): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(1200, 32, 20);
  const topCol = new THREE.Color(isSarangkot ? '#1d4ed8' : '#2563a8');
  const midCol = new THREE.Color(isSarangkot ? '#7fb4e8' : '#8ec5e8');
  const horizonCol = new THREE.Color(isSarangkot ? '#ffd7a8' : '#fbd4a5');
  const sunDir = new THREE.Vector3(0.42, 0.24, -0.87).normalize();

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: topCol },
      midColor: { value: midCol },
      horizonColor: { value: horizonCol },
      sunDirection: { value: sunDir },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDirection;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
        col = mix(col, topColor, smoothstep(0.22, 0.78, h));
        float sunAmt = max(dot(normalize(vWorldDir), sunDirection), 0.0);
        col += vec3(1.0, 0.82, 0.52) * pow(sunAmt, 24.0) * 0.45;
        col += vec3(1.0, 0.96, 0.85) * pow(sunAmt, 220.0) * 0.9;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

function createAnnapurnaMountains(): THREE.Group {
  const group = new THREE.Group();
  const peakDefs = [
    // Iconic northern Himalayan wall featuring Machhapuchhre Fishtail silhouette
    { x: 0, z: -520, r: 175, h: 265, sharp: true },
    { x: -220, z: -500, r: 190, h: 235, sharp: false },
    { x: 235, z: -490, r: 195, h: 248, sharp: false },
    { x: -410, z: -380, r: 190, h: 195, sharp: false },
    { x: 430, z: -360, r: 210, h: 210, sharp: false },
    { x: -530, z: -160, r: 190, h: 155, sharp: false },
    { x: 540, z: -140, r: 190, h: 162, sharp: false },
    // Far misty background foothills
    { x: -470, z: 220, r: 220, h: 118, sharp: false },
    { x: 490, z: 240, r: 210, h: 126, sharp: false },
    { x: 0, z: 540, r: 260, h: 98, sharp: false },
  ];

  const baseGreen = new THREE.Color('#2d4a46');
  const rockSlate = new THREE.Color('#52606e');
  const snowWarm = new THREE.Color('#f7efe4');

  peakDefs.forEach((pk, idx) => {
    const geo = new THREE.ConeGeometry(pk.r, pk.h, pk.sharp ? 7 : 9, 5);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const normY = (vy + pk.h * 0.5) / pk.h; // 0 bottom .. 1 summit

      // Carve jagged alpine ridges
      const ridge =
        Math.sin(Math.atan2(vz, vx) * 4 + idx * 1.7) * 0.16 +
        Math.cos(normY * 9 + idx) * 0.08;
      if (normY < 0.98) {
        vx *= 1 + ridge * (1 - normY * 0.45);
        vz *= 1 + ridge * (1 - normY * 0.45);
        if (pk.sharp && normY > 0.72) {
          // Iconic dramatic sharp spire skew for Machhapuchhre feel
          vx += (normY - 0.72) * 52;
        }
      }
      pos.setXYZ(i, vx, vy, vz);

      // Elevation-based color bands (pine base -> slate rock -> sunlit snow cap)
      if (normY < 0.36) {
        c.copy(baseGreen).lerp(rockSlate, normY / 0.36);
      } else if (normY < 0.56) {
        c.copy(rockSlate).lerp(snowWarm, (normY - 0.36) / 0.2);
      } else {
        c.copy(snowWarm);
      }
      // Subtle warm golden glow on right/east sun-facing slopes
      if (vx > 0 && normY > 0.48) {
        c.offsetHSL(0, 0.06, 0.03);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pk.x, pk.h * 0.5 - 24, pk.z);
    group.add(mesh);
  });

  return group;
}

function createPagodaTemple(textures: ProceduralTextureSet): THREE.Group {
  const temple = new THREE.Group();

  const plinthMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall,
    roughness: 0.9,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#9a3412',
    roughness: 0.78,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#451a03',
    roughness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.pagodaRoof,
    roughness: 0.68,
    metalness: 0.1,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    metalness: 0.85,
    roughness: 0.22,
  });

  // Stepped stone plinth
  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(14, 1.8, 14), plinthMat);
  plinth1.position.y = 0.9;
  plinth1.castShadow = true;
  plinth1.receiveShadow = true;
  temple.add(plinth1);

  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(11, 1.4, 11), plinthMat);
  plinth2.position.y = 2.5;
  temple.add(plinth2);

  // Lower sanctuary
  const body1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.4, 7.2), wallMat);
  body1.position.y = 5.4;
  body1.castShadow = true;
  temple.add(body1);

  // Tier 1 overhanging terracotta roof
  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.0, 4), roofMat);
  roof1.rotation.y = Math.PI / 4;
  roof1.position.y = 8.4;
  roof1.castShadow = true;
  temple.add(roof1);

  // Upper chamber
  const body2 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.4, 4.8), wallMat);
  body2.position.y = 10.6;
  body2.castShadow = true;
  temple.add(body2);

  // Tier 2 roof
  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.6, 4), roofMat);
  roof2.rotation.y = Math.PI / 4;
  roof2.position.y = 13.0;
  roof2.castShadow = true;
  temple.add(roof2);

  // Top spire tier
  const roof3 = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.2, 4), roofMat);
  roof3.rotation.y = Math.PI / 4;
  roof3.position.y = 15.1;
  temple.add(roof3);

  // Brass gajur finial
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 8), brassMat);
  finial.position.y = 17.2;
  temple.add(finial);

  // Corner timber struts
  for (const sx of [-3.9, 3.9]) {
    for (const sz of [-3.9, 3.9]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.2, 6), timberMat);
      col.position.set(sx, 5.3, sz);
      temple.add(col);
    }
  }

  return temple;
}

function createRoadsideShop(
  signTex: THREE.CanvasTexture,
  wallColor: string,
  awningColor: string,
): THREE.Group {
  const shop = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7, metalness: 0.3 });
  const awningMat = new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.75 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.2, 6.4), wallMat);
  body.position.y = 2.6;
  body.castShadow = true;
  body.receiveShadow = true;
  shop.add(body);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.4, 6.0), wallMat);
  upper.position.y = 6.9;
  upper.castShadow = true;
  shop.add(upper);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.45, 7.2), roofMat);
  roof.position.y = 8.8;
  roof.rotation.z = 0.08;
  shop.add(roof);

  // Colorful awning over front doorway
  const awning = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.22, 2.2), awningMat);
  awning.position.set(0, 3.6, 3.9);
  awning.rotation.x = 0.25;
  shop.add(awning);

  // Signboard facing the road
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.9),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  sign.position.set(0, 5.1, 3.32);
  shop.add(sign);

  // Warm shutter windows
  const winMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    emissive: '#f59e0b',
    emissiveIntensity: 0.18,
    roughness: 0.25,
  });
  for (const wx of [-2.2, 2.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.12), winMat);
    win.position.set(wx, 6.9, 3.04);
    shop.add(win);
  }

  return shop;
}

function createWoodenBoat(hullColor: string, trimColor: string): THREE.Group {
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.55, 5.2),
    new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.72 }),
  );
  hull.position.y = 0.2;
  boat.add(hull);
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.18, 4.8),
    new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.55 }),
  );
  trim.position.y = 0.45;
  boat.add(trim);
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.14, 2.1),
    new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.85 }),
  );
  canopy.position.y = 1.25;
  boat.add(canopy);
  return boat;
}

function addPrayerFlagLine(
  parent: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  flagOut: THREE.Mesh[],
): void {
  const ropePts: THREE.Vector3[] = [];
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = new THREE.Vector3().lerpVectors(start, end, u);
    p.y -= Math.sin(u * Math.PI) * 1.45; // graceful catenary sag
    ropePts.push(p);
  }
  const ropeGeo = new THREE.BufferGeometry().setFromPoints(ropePts);
  const rope = new THREE.Line(
    ropeGeo,
    new THREE.LineBasicMaterial({ color: '#334155' }),
  );
  parent.add(rope);

  const colors = ['#1d4ed8', '#f8fafc', '#dc2626', '#16a34a', '#facc15'];
  const flagGeo = new THREE.PlaneGeometry(0.9, 1.05);
  const dir = new THREE.Vector3().subVectors(end, start).normalize();
  const yaw = Math.atan2(dir.x, dir.z);

  for (let i = 1; i < segs; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: colors[(i - 1) % colors.length],
      side: THREE.DoubleSide,
      roughness: 0.88,
    });
    const flag = new THREE.Mesh(flagGeo, mat);
    flag.position.copy(ropePts[i]);
    flag.position.y -= 0.52;
    flag.rotation.y = yaw + Math.PI / 2;
    flag.userData.baseRotZ = (Math.random() - 0.5) * 0.08;
    flag.userData.phase = i * 0.55;
    parent.add(flag);
    flagOut.push(flag);
  }
}

export function buildEnvironment(
  track: TrackData,
  textures: ProceduralTextureSet,
  quality: GraphicsQuality,
): EnvironmentObjects {
  const root = new THREE.Group();
  const itemBoxMeshes: THREE.Mesh[] = [];
  const boostPadMaterials: THREE.MeshStandardMaterial[] = [];
  const prayerFlags: THREE.Mesh[] = [];
  const boats: THREE.Group[] = [];

  const isSarangkot = track.id === 'sarangkot-ridge';

  // 1. Sky Dome & Towering Annapurna / Machhapuchhre Backdrop
  root.add(createSkyDome(isSarangkot));
  root.add(createAnnapurnaMountains());

  // 2. Sculpted Himalayan Terraced Terrain Mesh
  const terrainSize = 860;
  const terrainSegs = quality === 'low' ? 68 : quality === 'medium' ? 92 : 112;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const cTmp = new THREE.Color();
  const grassEmerald = new THREE.Color('#4a7c38');
  const riceGold = new THREE.Color('#b69745');
  const shoreSand = new THREE.Color('#8e8160');
  const ridgeCool = new THREE.Color('#3b6a48');
  const cliffRock = new THREE.Color('#646b65');

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const y = track.terrainHeight(x, z);
    tPos.setY(i, y);

    // Paint golden-ochre rice terrace bands in mid-elevation sunny slopes
    if (y < track.lakeLevel + 1.2) {
      cTmp.copy(shoreSand);
    } else if (y < 14 && x > -80 && z < 80 && Math.sin(y * 1.45) > 0.25) {
      cTmp.copy(riceGold).lerp(grassEmerald, 0.32);
    } else if (y < 26) {
      cTmp.copy(grassEmerald).lerp(ridgeCool, THREE.MathUtils.clamp((y - 6) / 22, 0, 1));
    } else {
      cTmp.copy(ridgeCool).lerp(cliffRock, THREE.MathUtils.clamp((y - 26) / 28, 0, 0.85));
    }
    tColors[i * 3] = cTmp.r;
    tColors[i * 3 + 1] = cTmp.g;
    tColors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.terraceGrass,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 3. Shimmering Phewa Lake / Valley Water
  const waterGeo = new THREE.PlaneGeometry(terrainSize * 1.2, terrainSize * 1.2);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: isSarangkot ? '#1e4d6b' : '#147b8c',
    roughness: 0.14,
    metalness: 0.18,
    bumpMap: textures.waterRipple,
    bumpScale: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = track.lakeLevel;
  waterMesh.receiveShadow = true;
  root.add(waterMesh);

  // Traditional colorful wooden boats on Phewa Lake (Pokhara GP)
  if (!isSarangkot) {
    const boatDefs = [
      { x: -18, z: 162, yaw: 0.6, hull: '#dc2626', trim: '#facc15' },
      { x: 24, z: 175, yaw: -0.4, hull: '#0284c7', trim: '#f8fafc' },
      { x: 74, z: 164, yaw: 1.2, hull: '#d97706', trim: '#1e293b' },
      { x: -64, z: 168, yaw: -1.1, hull: '#16a34a', trim: '#fef08a' },
      { x: -165, z: 42, yaw: 0.25, hull: '#e11d48', trim: '#fde047' },
    ];
    for (const bd of boatDefs) {
      const boat = createWoodenBoat(bd.hull, bd.trim);
      boat.position.set(bd.x, track.lakeLevel + 0.05, bd.z);
      boat.rotation.y = bd.yaw;
      boat.userData.phase = Math.random() * Math.PI * 2;
      root.add(boat);
      boats.push(boat);
    }
  }

  // 4. Main Asphalt Road Ribbon + Stone Embankment Skirts
  const roadPos = track.samples.map((s) => s.position);
  const roadRights = track.samples.map((s) => s.right);
  const roadGeo = createRibbonGeometry(
    roadPos,
    roadRights,
    track.roadWidth,
    true,
    18,
    0.04,
    true,
    16,
  );
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    roughness: 0.82,
    metalness: 0.06,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Side retaining stone band just underneath road edges
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall,
    roughness: 0.92,
  });

  // 5. Two Drivable Dirt Shortcuts
  const dirtMat = new THREE.MeshStandardMaterial({
    map: textures.dirt,
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (const sc of track.shortcuts) {
    const scGeo = createRibbonGeometry(sc.samples, sc.rights, sc.width, false, 14, 0.06, true, 6);
    const scMesh = new THREE.Mesh(scGeo, dirtMat);
    scMesh.receiveShadow = true;
    root.add(scMesh);
  }

  // 6. Apex Corner Curbs, Guardrails & Warning Chevrons
  const curbGeoL = createRibbonGeometry(
    track.samples.map((s) => s.position.clone().addScaledVector(s.right, -(s.width * 0.5 + 0.55))),
    roadRights,
    1.1,
    true,
    6,
    0.08,
  );
  const curbGeoR = createRibbonGeometry(
    track.samples.map((s) => s.position.clone().addScaledVector(s.right, s.width * 0.5 + 0.55)),
    roadRights,
    1.1,
    true,
    6,
    0.08,
  );
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curb,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const curbL = new THREE.Mesh(curbGeoL, curbMat);
  const curbR = new THREE.Mesh(curbGeoR, curbMat);
  curbL.receiveShadow = true;
  curbR.receiveShadow = true;
  root.add(curbL, curbR);

  // Instanced guardrail posts & corner chevron signs
  const postGeo = new THREE.BoxGeometry(0.28, 1.3, 0.28);
  const postMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65, roughness: 0.4 });
  const guardrailPts: { pos: THREE.Vector3; rotY: number }[] = [];
  const signPts: { pos: THREE.Vector3; rotY: number }[] = [];

  for (let i = 0; i < track.samples.length; i += 2) {
    const s = track.samples[i];
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    for (const side of [-1, 1]) {
      const p = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 4.4));
      // Don't block shortcut entrances!
      let nearShortcut = false;
      for (const sc of track.shortcuts) {
        for (const sp of sc.samples) {
          if (Math.hypot(p.x - sp.x, p.z - sp.z) < sc.width * 0.85) {
            nearShortcut = true;
            break;
          }
        }
        if (nearShortcut) break;
      }
      if (nearShortcut) continue;
      guardrailPts.push({ pos: p, rotY: yaw });

      // Place chevron warning signs on outside of sharp curves
      if (i % 6 === 0 && Math.abs(s.curvature) > 0.085) {
        const outside = s.curvature > 0 ? -1 : 1;
        if (side === outside) {
          signPts.push({ pos: p.clone().add(new THREE.Vector3(0, 1.6, 0)), rotY: yaw });
        }
      }
    }
  }
  const postInst = new THREE.InstancedMesh(postGeo, postMat, guardrailPts.length);
  const dummy = new THREE.Object3D();
  guardrailPts.forEach((gp, idx) => {
    dummy.position.set(gp.pos.x, gp.pos.y + 0.55, gp.pos.z);
    dummy.rotation.set(0, gp.rotY, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  root.add(postInst);

  if (signPts.length > 0) {
    const signGeo = new THREE.BoxGeometry(2.2, 1.1, 0.16);
    const signMat = new THREE.MeshStandardMaterial({ map: textures.chevronSign, roughness: 0.5 });
    for (const sp of signPts) {
      const m = new THREE.Mesh(signGeo, signMat);
      m.position.copy(sp.pos);
      m.rotation.y = sp.rotY + Math.PI / 2;
      root.add(m);
    }
  }

  // 7. Start / Finish Line Decal & Traditional Archway
  const startSample = track.samples[0];
  const startYaw = Math.atan2(startSample.tangent.x, startSample.tangent.z);
  const finishGroup = new THREE.Group();
  finishGroup.position.copy(startSample.position);
  finishGroup.rotation.y = startYaw;

  const lineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(track.roadWidth, 3.8),
    new THREE.MeshStandardMaterial({
      map: textures.finishLine,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
  );
  lineMesh.rotation.x = -Math.PI / 2;
  lineMesh.position.y = 0.08;
  finishGroup.add(lineMesh);

  const pillarMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.25 });
  for (const sx of [-track.roadWidth * 0.5 - 1.4, track.roadWidth * 0.5 + 1.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 10.5, 1.6), pillarMat);
    pillar.position.set(sx, 5.2, 0);
    pillar.castShadow = true;
    finishGroup.add(pillar);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.8, 4), goldMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(sx, 11.3, 0);
    finishGroup.add(cap);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(track.roadWidth + 4.4, 3.2, 0.55),
    new THREE.MeshStandardMaterial({ map: textures.finishBanner, roughness: 0.55 }),
  );
  banner.position.set(0, 9.2, 0);
  banner.castShadow = true;
  finishGroup.add(banner);
  root.add(finishGroup);

  // 8. Suspension Bridge Pylons & Cables over inlet
  if (track.bridgeRange) {
    const [bStart, bEnd] = track.bridgeRange;
    const pylonTs = [bStart, bEnd];
    const steelMat = new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.55, roughness: 0.35 });
    const cableMat = new THREE.LineBasicMaterial({ color: '#f8fafc' });
    const pylonTopsL: THREE.Vector3[] = [];
    const pylonTopsR: THREE.Vector3[] = [];

    for (const pt of pylonTs) {
      const bs = track.sampleAtT(pt);
      const bYaw = Math.atan2(bs.tangent.x, bs.tangent.z);
      const tower = new THREE.Group();
      tower.position.copy(bs.position);
      tower.rotation.y = bYaw;
      for (const sx of [-track.roadWidth * 0.5 - 1.2, track.roadWidth * 0.5 + 1.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 22, 1.2), steelMat);
        leg.position.set(sx, 6, 0);
        leg.castShadow = true;
        tower.add(leg);
      }
      const crossTop = new THREE.Mesh(new THREE.BoxGeometry(track.roadWidth + 3.6, 1.2, 1.2), steelMat);
      crossTop.position.set(0, 15.5, 0);
      tower.add(crossTop);
      root.add(tower);

      pylonTopsL.push(
        bs.position.clone().addScaledVector(bs.right, -(track.roadWidth * 0.5 + 1.2)).add(new THREE.Vector3(0, 16, 0)),
      );
      pylonTopsR.push(
        bs.position.clone().addScaledVector(bs.right, track.roadWidth * 0.5 + 1.2).add(new THREE.Vector3(0, 16, 0)),
      );
    }

    if (pylonTopsL.length === 2) {
      for (const pair of [pylonTopsL, pylonTopsR]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 16; k++) {
          const u = k / 16;
          const p = new THREE.Vector3().lerpVectors(pair[0], pair[1], u);
          p.y -= Math.sin(u * Math.PI) * 9.5;
          pts.push(p);
        }
        root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
      }
    }
  }

  // 9. Overhead Prayer Flag Lines along scenic sections
  const flagTs = [0.07, 0.22, 0.36, 0.49, 0.63, 0.78, 0.92];
  const poleMat = new THREE.MeshStandardMaterial({ color: '#573b26', roughness: 0.9 });
  for (const ft of flagTs) {
    const s = track.sampleAtT(ft);
    const leftPole = s.position.clone().addScaledVector(s.right, -(s.width * 0.5 + 2.8));
    const rightPole = s.position.clone().addScaledVector(s.right, s.width * 0.5 + 2.8);
    for (const base of [leftPole, rightPole]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 9.5, 6), poleMat);
      pole.position.set(base.x, base.y + 4.5, base.z);
      root.add(pole);
    }
    addPrayerFlagLine(
      root,
      new THREE.Vector3(leftPole.x, leftPole.y + 8.8, leftPole.z),
      new THREE.Vector3(rightPole.x, rightPole.y + 8.8, rightPole.z),
      prayerFlags,
    );
  }

  // 10. Iconic Pagoda Temples at scenic hill overlooks
  const templeSpots = isSarangkot
    ? [
        { x: 6, z: -26, scale: 1.5, yaw: 0.3 },
        { x: 105, z: -18, scale: 1.15, yaw: -0.9 },
        { x: -125, z: -38, scale: 1.1, yaw: 0.8 },
      ]
    : [
        { x: 122, z: -64, scale: 1.55, yaw: -0.45 },
        { x: -12, z: -20, scale: 1.25, yaw: 0.2 },
        { x: -112, z: -48, scale: 1.05, yaw: 0.95 },
      ];
  for (const tp of templeSpots) {
    const temple = createPagodaTemple(textures);
    const ty = track.terrainHeight(tp.x, tp.z);
    temple.position.set(tp.x, Math.max(track.lakeLevel + 1, ty - 0.5), tp.z);
    temple.rotation.y = tp.yaw;
    temple.scale.setScalar(tp.scale);
    root.add(temple);
  }

  // 11. Colorful Lakeside / Hillside Roadside Shops
  const shopColors = [
    { wall: '#f5e6d3', awning: '#dc2626' },
    { wall: '#fde68a', awning: '#0284c7' },
    { wall: '#fed7aa', awning: '#15803d' },
    { wall: '#e2e8f0', awning: '#d97706' },
  ];
  const shopTs = [0.02, 0.12, 0.24, 0.56, 0.66, 0.97];
  shopTs.forEach((st, idx) => {
    const s = track.sampleAtT(st);
    const side = idx % 2 === 0 ? -1 : 1;
    const p = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 11.5));
    const groundY = track.terrainHeight(p.x, p.z);
    if (groundY < track.lakeLevel + 0.5) return;
    const def = shopColors[idx % shopColors.length];
    const shop = createRoadsideShop(
      textures.shopSigns[idx % textures.shopSigns.length],
      def.wall,
      def.awning,
    );
    shop.position.set(p.x, groundY - 0.4, p.z);
    // Face road centerline
    shop.rotation.y = Math.atan2(s.position.x - p.x, s.position.z - p.z);
    root.add(shop);
  });

  // 12. Boost Pads (scrolling glowing chevrons flush on road)
  for (const bp of track.boostPads) {
    const mat = new THREE.MeshStandardMaterial({
      map: textures.boostPad.clone(),
      emissive: '#0284c7',
      emissiveMap: textures.boostPad,
      emissiveIntensity: 0.75,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    if (mat.map) mat.map.needsUpdate = true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(bp.width, bp.length), mat);
    mesh.position.set(bp.position.x, bp.position.y + 0.11, bp.position.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(bp.tangent.x, bp.tangent.z) + Math.PI;
    mesh.rotation.x = -Math.PI / 2;
    root.add(mesh);
    boostPadMaterials.push(mat);
  }

  // 13. Jump Ramps
  const rampMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.65 });
  const rampStripeMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  for (const jr of track.jumpRamps) {
    const shape = new THREE.Shape();
    shape.moveTo(-jr.length * 0.5, 0);
    shape.lineTo(jr.length * 0.5, 0);
    shape.lineTo(jr.length * 0.5, jr.height);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: jr.width, bevelEnabled: false });
    geo.translate(0, 0, -jr.width * 0.5);
    // Rotate so ramp climbs along local +Z
    geo.rotateY(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, [rampStripeMat, rampMat]);
    mesh.position.copy(jr.position);
    mesh.rotation.y = Math.atan2(jr.tangent.x, jr.tangent.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  // 14. Floating Item Boxes (golden-cyan Himalayan crystal crates)
  const boxGeo = new THREE.OctahedronGeometry(1.15, 0);
  const boxMat = new THREE.MeshPhysicalMaterial({
    color: '#facc15',
    emissive: '#f59e0b',
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.45,
    clearcoat: 1.0,
  });
  for (const spawn of track.itemBoxes) {
    const m = new THREE.Mesh(boxGeo, boxMat.clone());
    m.position.copy(spawn.position);
    m.castShadow = true;
    root.add(m);
    itemBoxMeshes.push(m);
  }

  // 15. Instanced Himalayan Pine & Rhododendron Trees (Composite trunks + canopies)
  const treeTargetCount = quality === 'low' ? 140 : quality === 'medium' ? 230 : 320;
  const treePositions: { x: number; y: number; z: number; s: number; rot: number; color: THREE.Color }[] = [];
  let attempts = 0;
  while (treePositions.length < treeTargetCount && attempts < treeTargetCount * 8) {
    attempts++;
    const x = (Math.random() - 0.5) * 640;
    const z = (Math.random() - 0.5) * 580;
    const y = track.terrainHeight(x, z);
    if (y < track.lakeLevel + 1.4) continue;
    const q = track.queryPoint(x, z);
    if (q.distFromCenter < q.halfWidth + 9.5 || q.onShortcut) continue;
    // Keep extra space around shortcuts
    let closeSc = false;
    for (const sc of track.shortcuts) {
      for (let k = 0; k < sc.samples.length; k += 2) {
        if (Math.hypot(x - sc.samples[k].x, z - sc.samples[k].z) < sc.width * 0.95) {
          closeSc = true;
          break;
        }
      }
      if (closeSc) break;
    }
    if (closeSc) continue;

    // Mix deep Himalayan pine greens with occasional vibrant rhododendron crimson-pink blooms!
    const col = new THREE.Color();
    const roll = Math.random();
    if (roll < 0.14) {
      col.set('#be123c').offsetHSL(0, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08);
    } else if (roll < 0.55) {
      col.set('#22543d').offsetHSL(0, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.09);
    } else {
      col.set('#2f6f3e').offsetHSL(0, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.09);
    }

    treePositions.push({
      x,
      y,
      z,
      s: 0.78 + Math.random() * 0.68,
      rot: Math.random() * Math.PI * 2,
      color: col,
    });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.55, 3.6, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.92 });
  const coneGeo1 = new THREE.ConeGeometry(2.6, 5.4, 7);
  const coneGeo2 = new THREE.ConeGeometry(1.9, 4.4, 7);
  const foliageMat = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true });

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopy1Inst = new THREE.InstancedMesh(coneGeo1, foliageMat, treePositions.length);
  const canopy2Inst = new THREE.InstancedMesh(coneGeo2, foliageMat, treePositions.length);
  canopy1Inst.castShadow = quality !== 'low';

  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y + 1.6 * tp.s, tp.z);
    dummy.rotation.set(0, tp.rot, 0);
    dummy.scale.setScalar(tp.s);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, tp.y + 4.8 * tp.s, tp.z);
    dummy.updateMatrix();
    canopy1Inst.setMatrixAt(idx, dummy.matrix);
    canopy1Inst.setColorAt(idx, tp.color);

    dummy.position.set(tp.x, tp.y + 7.6 * tp.s, tp.z);
    dummy.updateMatrix();
    canopy2Inst.setMatrixAt(idx, dummy.matrix);
    canopy2Inst.setColorAt(idx, tp.color);
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  canopy1Inst.instanceMatrix.needsUpdate = true;
  canopy2Inst.instanceMatrix.needsUpdate = true;
  if (canopy1Inst.instanceColor) canopy1Inst.instanceColor.needsUpdate = true;
  if (canopy2Inst.instanceColor) canopy2Inst.instanceColor.needsUpdate = true;
  trunksInst.computeBoundingSphere();
  canopy1Inst.computeBoundingSphere();
  canopy2Inst.computeBoundingSphere();
  root.add(trunksInst, canopy1Inst, canopy2Inst);

  // 16. Instanced Hillside Boulders
  const rockCount = quality === 'low' ? 40 : 80;
  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#787b7e', roughness: 0.94, flatShading: true });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  let rockPlaced = 0;
  let rTry = 0;
  while (rockPlaced < rockCount && rTry < rockCount * 10) {
    rTry++;
    const x = (Math.random() - 0.5) * 460;
    const z = (Math.random() - 0.5) * 420;
    const y = track.terrainHeight(x, z);
    if (y < track.lakeLevel + 0.2) continue;
    const q = track.queryPoint(x, z);
    if (q.distFromCenter < q.halfWidth + 7.5 || q.onShortcut) continue;
    dummy.position.set(x, y + 0.3, z);
    dummy.rotation.set(Math.random(), Math.random() * Math.PI, Math.random());
    dummy.scale.set(0.8 + Math.random() * 1.6, 0.5 + Math.random() * 0.9, 0.8 + Math.random() * 1.5);
    dummy.updateMatrix();
    rockInst.setMatrixAt(rockPlaced, dummy.matrix);
    rockPlaced++;
  }
  rockInst.count = rockPlaced;
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  root.add(rockInst);

  // Keep stoneWallMat referenced/used subtly on bridge piers
  if (track.bridgeRange) {
    for (const pt of track.bridgeRange) {
      const s = track.sampleAtT(pt);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(track.roadWidth + 4, 14, 5), stoneWallMat);
      pier.position.set(s.position.x, track.lakeLevel - 3, s.position.z);
      root.add(pier);
    }
  }

  return {
    root,
    itemBoxMeshes,
    boostPadMaterials,
    prayerFlags,
    boats,
    waterMesh,
    update(time: number, dt: number) {
      // Animate floating item boxes
      for (let i = 0; i < track.itemBoxes.length; i++) {
        const sp = track.itemBoxes[i];
        const m = itemBoxMeshes[i];
        m.visible = sp.respawnTimer <= 0;
        if (m.visible) {
          m.rotation.y = time * 1.9 + i * 0.7;
          m.rotation.x = Math.sin(time * 2.2 + i) * 0.25;
          m.position.y = sp.position.y + Math.sin(time * 3.1 + i * 1.1) * 0.28;
        }
      }

      // Scroll boost pad chevron textures forward
      for (const bm of boostPadMaterials) {
        if (bm.map) {
          bm.map.offset.y -= dt * 1.9;
        }
      }

      // Flutter prayer flags in Himalayan breeze
      for (let i = 0; i < prayerFlags.length; i++) {
        const fl = prayerFlags[i];
        fl.rotation.x = Math.sin(time * 4.2 + fl.userData.phase) * 0.22;
      }

      // Gently bob wooden boats on Phewa Lake
      for (const b of boats) {
        b.position.y = track.lakeLevel + 0.05 + Math.sin(time * 1.4 + b.userData.phase) * 0.08;
        b.rotation.z = Math.sin(time * 1.1 + b.userData.phase) * 0.035;
      }

      // Gentle lake ripple scroll
      if (waterMat.bumpMap) {
        waterMat.bumpMap.offset.x = (time * 0.015) % 1;
        waterMat.bumpMap.offset.y = (time * 0.01) % 1;
      }
    },
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
