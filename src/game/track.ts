import * as THREE from 'three';
import { TrackId } from './types';

export interface TrackSample {
  index: number;
  t: number; // 0..1
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  width: number;
  curvature: number; // signed horizontal curvature
  isBridge?: boolean;
}

export interface ShortcutData {
  id: string;
  fromT: number;
  toT: number;
  width: number;
  curve: THREE.CatmullRomCurve3;
  samples: THREE.Vector3[];
  tangents: THREE.Vector3[];
  rights: THREE.Vector3[];
}

export interface BoostPadData {
  t: number;
  lateralOffset: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  length: number;
  width: number;
}

export interface JumpRampData {
  t: number;
  lateralOffset: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  length: number;
  width: number;
  height: number;
}

export interface ItemBoxSpawn {
  id: number;
  t: number;
  lateralOffset: number;
  position: THREE.Vector3;
  respawnTimer: number;
}

export interface TrackQueryResult {
  index: number;
  t: number;
  roadY: number;
  lateralOffset: number;
  distFromCenter: number;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  curvature: number;
  halfWidth: number;
  onRoad: boolean;
  onShortcut: boolean;
  onOffRoad: boolean;
  wallClampOffset: number; // max lateral distance before barrier
}

export interface TrackData {
  id: TrackId;
  samples: TrackSample[];
  curve: THREE.CatmullRomCurve3;
  shortcuts: ShortcutData[];
  boostPads: BoostPadData[];
  jumpRamps: JumpRampData[];
  itemBoxes: ItemBoxSpawn[];
  length: number;
  roadWidth: number;
  lakeLevel: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  bridgeRange: [number, number] | null; // t start/end for suspension bridge
  queryPoint: (x: number, z: number, hintIndex?: number) => TrackQueryResult;
  terrainHeight: (x: number, z: number) => number;
  sampleAtT: (t: number) => TrackSample;
  getRampHeight: (x: number, z: number) => { onRamp: boolean; y: number; launchPower: number };
}

function getControlPoints(id: TrackId): {
  points: THREE.Vector3[];
  roadWidth: number;
  lakeLevel: number;
  bridgeRange: [number, number] | null;
  shortcuts: { id: string; pts: THREE.Vector3[]; fromT: number; toT: number; width: number }[];
  boostDefs: { t: number; lateral: number }[];
  rampDefs: { t: number; lateral: number; height: number; length: number; width: number }[];
  itemRows: number[];
} {
  if (id === 'sarangkot-ridge') {
    // High-altitude switchback pass overlooking misty Himalayan valley
    const points = [
      new THREE.Vector3(0, 18, 120),
      new THREE.Vector3(75, 19, 122),
      new THREE.Vector3(145, 22, 108),
      new THREE.Vector3(195, 28, 60),
      new THREE.Vector3(185, 34, -8),
      new THREE.Vector3(130, 39, -52),
      new THREE.Vector3(65, 42, -32),
      new THREE.Vector3(25, 44, -82),
      new THREE.Vector3(-42, 46, -120),
      new THREE.Vector3(-120, 42, -110),
      new THREE.Vector3(-175, 34, -68),
      new THREE.Vector3(-165, 26, -4),
      new THREE.Vector3(-102, 22, 26),
      new THREE.Vector3(-145, 18, 86),
      new THREE.Vector3(-82, 18, 120),
    ];
    return {
      points,
      roadWidth: 18,
      lakeLevel: -6,
      bridgeRange: [0.68, 0.76],
      shortcuts: [
        {
          id: 'ridge-cut',
          fromT: 0.28,
          toT: 0.44,
          width: 11,
          pts: [
            new THREE.Vector3(138, 38.5, -50),
            new THREE.Vector3(92, 42.2, -74),
            new THREE.Vector3(38, 44.2, -88),
          ],
        },
        {
          id: 'temple-drop',
          fromT: 0.74,
          toT: 0.90,
          width: 11,
          pts: [
            new THREE.Vector3(-135, 23, 18),
            new THREE.Vector3(-108, 20.5, 62),
            new THREE.Vector3(-84, 18.2, 112),
          ],
        },
      ],
      boostDefs: [
        { t: 0.04, lateral: 0 },
        { t: 0.21, lateral: -3.5 },
        { t: 0.48, lateral: 2.5 },
        { t: 0.65, lateral: -2.0 },
        { t: 0.85, lateral: 0 },
        { t: 0.95, lateral: 3.5 },
      ],
      rampDefs: [
        { t: 0.14, lateral: 0, height: 2.2, length: 13, width: 10 },
        { t: 0.56, lateral: -2.5, height: 2.6, length: 14, width: 9 },
        { t: 0.93, lateral: -3, height: 1.8, length: 12, width: 8 },
      ],
      itemRows: [0.09, 0.30, 0.52, 0.72, 0.88],
    };
  }

  // Default: POKHARA LAKESIDE GRAND PRIX
  // Sweeping lakeside straight → pier bend → climbing temple hairpin → scenic ridge jump
  // → downhill village S-curves → suspension bridge → final sprint!
  const points = [
    new THREE.Vector3(-35, 3.0, 128), // Start/Finish straight beside Phewa Lake
    new THREE.Vector3(48, 3.0, 130),
    new THREE.Vector3(128, 3.2, 118), // Fast lakeside sweep
    new THREE.Vector3(188, 5.2, 72),
    new THREE.Vector3(198, 10.5, -2), // Climb toward hill temple
    new THREE.Vector3(160, 16.5, -72), // Temple hairpin apex
    new THREE.Vector3(96, 20.5, -102), // High ridge viewpoint overlooking Annapurna
    new THREE.Vector3(24, 19.5, -92), // Ridge jump crest
    new THREE.Vector3(-42, 14.0, -118), // Fast downhill S-bend entry
    new THREE.Vector3(-118, 9.5, -114),
    new THREE.Vector3(-176, 6.2, -74), // Village switchback
    new THREE.Vector3(-186, 4.5, 4), // Inlet approach
    new THREE.Vector3(-152, 4.8, 72), // Suspension bridge span
    new THREE.Vector3(-108, 3.2, 118), // Final lakeside sprint corner
  ];

  return {
    points,
    roadWidth: 18.5,
    lakeLevel: 0.0,
    bridgeRange: [0.80, 0.90],
    shortcuts: [
      {
        // Shortcut 1: Dirt terrace cut inside the temple climb bend
        id: 'terrace-cut',
        fromT: 0.27,
        toT: 0.43,
        width: 11.5,
        pts: [
          new THREE.Vector3(184, 8.8, 16),
          new THREE.Vector3(128, 14.5, -26),
          new THREE.Vector3(94, 20.2, -96),
        ],
      },
      {
        // Shortcut 2: Lower lakeside village dirt cut bypassing the outer inlet bend
        id: 'village-cut',
        fromT: 0.67,
        toT: 0.85,
        width: 11.5,
        pts: [
          new THREE.Vector3(-164, 6.6, -78),
          new THREE.Vector3(-124, 4.8, -14),
          new THREE.Vector3(-140, 4.2, 74),
        ],
      },
    ],
    boostDefs: [
      { t: 0.05, lateral: -3.2 },
      { t: 0.17, lateral: 3.0 },
      { t: 0.40, lateral: 0 },
      { t: 0.59, lateral: -2.8 },
      { t: 0.77, lateral: 2.5 },
      { t: 0.94, lateral: 0 },
    ],
    rampDefs: [
      { t: 0.46, lateral: 0, height: 2.4, length: 14, width: 10 },
      { t: 0.90, lateral: -3.2, height: 1.85, length: 12, width: 8.5 },
    ],
    itemRows: [0.10, 0.28, 0.51, 0.70, 0.86],
  };
}

export function buildTrack(id: TrackId): TrackData {
  const cfg = getControlPoints(id);
  const curve = new THREE.CatmullRomCurve3(cfg.points, true, 'catmullrom', 0.45);
  const length = curve.getLength();
  const numSamples = 260;
  const samples: TrackSample[] = [];
  const worldUp = new THREE.Vector3(0, 1, 0);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < numSamples; i++) {
    const t = i / numSamples;
    const position = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
    minX = Math.min(minX, position.x);
    maxX = Math.max(maxX, position.x);
    minZ = Math.min(minZ, position.z);
    maxZ = Math.max(maxZ, position.z);

    const isBridge =
      cfg.bridgeRange !== null && t >= cfg.bridgeRange[0] && t <= cfg.bridgeRange[1];

    samples.push({
      index: i,
      t,
      position,
      tangent,
      right,
      width: cfg.roadWidth,
      curvature: 0,
      isBridge,
    });
  }

  // Compute signed curvature for AI corner speed modulation & Apex curbs
  for (let i = 0; i < numSamples; i++) {
    const prev = samples[(i - 2 + numSamples) % numSamples].tangent;
    const next = samples[(i + 2) % numSamples].tangent;
    const crossY = prev.x * next.z - prev.z * next.x;
    samples[i].curvature = crossY;
  }

  // Build shortcuts
  const shortcuts: ShortcutData[] = cfg.shortcuts.map((sc) => {
    const scCurve = new THREE.CatmullRomCurve3(sc.pts, false, 'catmullrom', 0.4);
    const scCount = 44;
    const scSamples: THREE.Vector3[] = [];
    const scTangents: THREE.Vector3[] = [];
    const scRights: THREE.Vector3[] = [];
    for (let i = 0; i <= scCount; i++) {
      const u = i / scCount;
      const p = scCurve.getPointAt(u);
      const tan = scCurve.getTangentAt(u).normalize();
      const rt = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      scSamples.push(p);
      scTangents.push(tan);
      scRights.push(rt);
    }
    return {
      id: sc.id,
      fromT: sc.fromT,
      toT: sc.toT,
      width: sc.width,
      curve: scCurve,
      samples: scSamples,
      tangents: scTangents,
      rights: scRights,
    };
  });

  const sampleAtT = (t: number): TrackSample => {
    const wrapped = ((t % 1) + 1) % 1;
    const idx = Math.floor(wrapped * numSamples) % numSamples;
    return samples[idx];
  };

  // Boost pads
  const boostPads: BoostPadData[] = cfg.boostDefs.map((b) => {
    const s = sampleAtT(b.t);
    const pos = s.position.clone().addScaledVector(s.right, b.lateral);
    return {
      t: b.t,
      lateralOffset: b.lateral,
      position: pos,
      tangent: s.tangent.clone(),
      right: s.right.clone(),
      length: 10.5,
      width: 4.8,
    };
  });

  // Jump ramps
  const jumpRamps: JumpRampData[] = cfg.rampDefs.map((r) => {
    const s = sampleAtT(r.t);
    const pos = s.position.clone().addScaledVector(s.right, r.lateral);
    return {
      t: r.t,
      lateralOffset: r.lateral,
      position: pos,
      tangent: s.tangent.clone(),
      right: s.right.clone(),
      length: r.length,
      width: r.width,
      height: r.height,
    };
  });

  // Item box rows (3 across each row)
  const itemBoxes: ItemBoxSpawn[] = [];
  let boxId = 0;
  for (const rowT of cfg.itemRows) {
    const s = sampleAtT(rowT);
    for (const lat of [-4.6, 0, 4.6]) {
      const pos = s.position.clone().addScaledVector(s.right, lat);
      pos.y += 1.45;
      itemBoxes.push({
        id: boxId++,
        t: rowT,
        lateralOffset: lat,
        position: pos,
        respawnTimer: 0,
      });
    }
  }

  // Fast coarse lookup helper (no allocations in caller via reused fields where possible)
  const queryPoint = (x: number, z: number, hintIndex = -1): TrackQueryResult => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex >= 0 && hintIndex < numSamples) {
      const windowSize = 26;
      for (let off = -windowSize; off <= windowSize; off++) {
        const i = (hintIndex + off + numSamples) % numSamples;
        const p = samples[i].position;
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }

    // Fallback global scan if far from hint (e.g. start or shortcut exit)
    if (bestDistSq > 950) {
      for (let i = 0; i < numSamples; i++) {
        const p = samples[i].position;
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }

    const s = samples[bestIdx];
    const dx = x - s.position.x;
    const dz = z - s.position.z;
    const lateralOffset = dx * s.right.x + dz * s.right.z;
    const absLat = Math.abs(lateralOffset);
    const halfWidth = s.width * 0.5;
    let roadY = s.position.y;
    let onRoad = absLat <= halfWidth + 0.5;
    let onShortcut = false;

    // Smooth elevation interpolation between nearest neighbor along tangent
    const along = dx * s.tangent.x + dz * s.tangent.z;
    const stepLen = length / numSamples;
    const nextIdx = (bestIdx + (along >= 0 ? 1 : numSamples - 1)) % numSamples;
    const blend = Math.min(1, Math.abs(along) / Math.max(0.1, stepLen));
    roadY = s.position.y + (samples[nextIdx].position.y - s.position.y) * blend;

    // Check shortcuts (if near shortcut, override surface height smoothly)
    let scDist = Infinity;
    let bestScY = roadY;
    for (let sIdx = 0; sIdx < shortcuts.length; sIdx++) {
      const sc = shortcuts[sIdx];
      const scPts = sc.samples;
      for (let k = 0; k < scPts.length; k++) {
        const p = scPts[k];
        const sdx = x - p.x;
        const sdz = z - p.z;
        const d = Math.hypot(sdx, sdz);
        if (d < scDist) {
          scDist = d;
          bestScY = p.y;
        }
      }
      if (scDist <= sc.width * 0.55) {
        onShortcut = true;
        onRoad = true;
        roadY = bestScY;
        break;
      }
    }

    // Off-road shoulder vs solid barrier clamp
    const isBridgeHere = s.isBridge === true;
    const shoulderExtra = isBridgeHere || onShortcut ? 1.0 : 5.2;
    const wallClampOffset = onShortcut ? 999 : halfWidth + shoulderExtra;

    return {
      index: bestIdx,
      t: s.t,
      roadY,
      lateralOffset,
      distFromCenter: absLat,
      tangent: s.tangent,
      right: s.right,
      curvature: s.curvature,
      halfWidth,
      onRoad,
      onShortcut,
      onOffRoad: !onRoad && !onShortcut,
      wallClampOffset,
    };
  };

  // Smooth procedural terrain height matching the roadbed & lakeside valley
  const terrainHeight = (x: number, z: number): number => {
    // Low-frequency Himalayan rolling hills
    const hillBase =
      Math.sin(x * 0.0085) * Math.cos(z * 0.0075) * 14 +
      Math.sin(x * 0.017 + 1.2) * Math.sin(z * 0.015 - 0.8) * 7 +
      Math.max(0, -z - 80) * 0.14;

    // Gentle lake basin south/center of Pokhara GP
    let h = hillBase;
    if (id === 'pokhara-gp') {
      const lakeDist = Math.hypot((x - 10) / 145, (z - 195) / 88);
      if (lakeDist < 1.35) {
        const carve = Math.max(0, 1 - lakeDist / 1.35);
        h = THREE.MathUtils.lerp(h, -4.5, carve * carve * 1.15);
      }
      // Inlet channel running under the suspension bridge (-160, 50)
      const inletDist = Math.hypot((x + 170) / 68, (z - 42) / 28);
      if (inletDist < 1.3) {
        const carve = Math.max(0, 1 - inletDist / 1.3);
        h = THREE.MathUtils.lerp(h, -3.5, carve * carve);
      }
      // Inner valley meadow near the center of the loop
      const centerDist = Math.hypot(x / 115, z / 85);
      if (centerDist < 1.0) {
        const flat = Math.max(0, 1 - centerDist);
        h = THREE.MathUtils.lerp(h, 2.2, flat * 0.65);
      }
    } else {
      // Sarangkot: high ridge center sloping into dramatic deep valleys outside
      const ridgeDist = Math.hypot(x / 170, z / 120);
      h = 18 + hillBase * 0.85 - Math.max(0, ridgeDist - 0.95) * 28;
    }

    // Blend seamlessly beneath the nearest road segment so road never gets buried
    let bestD = Infinity;
    let bestY = h;
    for (let i = 0; i < numSamples; i += 2) {
      const s = samples[i];
      const dx = x - s.position.x;
      const dz = z - s.position.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD) {
        bestD = d;
        bestY = s.isBridge ? cfg.lakeLevel - 3.0 : s.position.y - 0.35;
      }
    }
    const roadClear = cfg.roadWidth * 0.5 + 3.5;
    if (bestD < roadClear + 22) {
      const blend = 1 - THREE.MathUtils.smoothstep(bestD, roadClear, roadClear + 22);
      h = THREE.MathUtils.lerp(h, bestY, blend);
    }

    return h;
  };

  // Ramp surface elevation check
  const getRampHeight = (
    x: number,
    z: number,
  ): { onRamp: boolean; y: number; launchPower: number } => {
    for (let i = 0; i < jumpRamps.length; i++) {
      const r = jumpRamps[i];
      const dx = x - r.position.x;
      const dz = z - r.position.z;
      const along = dx * r.tangent.x + dz * r.tangent.z;
      const lat = dx * r.right.x + dz * r.right.z;
      if (Math.abs(lat) <= r.width * 0.54 && Math.abs(along) <= r.length * 0.52) {
        const u = (along + r.length * 0.5) / r.length; // 0 at ramp start, 1 at lip
        const clampedU = Math.max(0, Math.min(1, u));
        return {
          onRamp: true,
          y: r.position.y + clampedU * r.height,
          launchPower: clampedU > 0.72 ? 12.5 + r.height * 2.2 : 0,
        };
      }
    }
    return { onRamp: false, y: 0, launchPower: 0 };
  };

  return {
    id,
    samples,
    curve,
    shortcuts,
    boostPads,
    jumpRamps,
    itemBoxes,
    length,
    roadWidth: cfg.roadWidth,
    lakeLevel: cfg.lakeLevel,
    bounds: { minX, maxX, minZ, maxZ },
    bridgeRange: cfg.bridgeRange,
    queryPoint,
    terrainHeight,
    sampleAtT,
    getRampHeight,
  };
}
