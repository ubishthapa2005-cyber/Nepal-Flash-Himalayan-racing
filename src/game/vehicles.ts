import * as THREE from 'three';
import {
  VehicleCustomization,
  VehicleSpec,
  WheelStyle,
} from './types';

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group; // suspension pitch/roll/bounce container
  wheels: THREE.Group[]; // spinning wheel meshes
  frontWheelPivots: THREE.Group[]; // steering yaw pivots
  brakeLights: THREE.Mesh[];
  boostFlames: THREE.Mesh[];
  shieldBubble: THREE.Mesh;
  contactShadow: THREE.Mesh;
  dispose: () => void;
}

function createWheel(
  radius: number,
  width: number,
  style: WheelStyle,
  rubberMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const wheel = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, rubberMat);
  tire.castShadow = true;
  wheel.add(tire);

  const rimColor =
    style === 'gold'
      ? '#eab308'
      : style === 'rally'
        ? '#f8fafc'
        : style === 'aero'
          ? '#06b6d4'
          : '#cbd5e1';

  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: style === 'rally' ? 0.35 : 0.85,
    roughness: style === 'rally' ? 0.42 : 0.22,
  });

  const rimGeo = new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.04, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rim);

  // Subtle spoke bar so rotation is crisp and visible at speed
  const spokeGeo = new THREE.BoxGeometry(width + 0.07, radius * 0.96, radius * 0.16);
  const spoke1 = new THREE.Mesh(spokeGeo, rimMat);
  wheel.add(spoke1);
  if (style === 'gold' || style === 'rally') {
    const spoke2 = new THREE.Mesh(spokeGeo, rimMat);
    spoke2.rotation.x = Math.PI / 2;
    wheel.add(spoke2);
  }

  return wheel;
}

function addRoofAccessory(
  body: THREE.Group,
  roofY: number,
  width: number,
  length: number,
  customization: VehicleCustomization,
  darkMetalMat: THREE.MeshStandardMaterial,
): void {
  const acc = customization.roofAccessory;
  if (acc === 'none') return;

  if (acc === 'rack') {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(0, roofY, 0);
    const barGeo = new THREE.BoxGeometry(width * 0.78, 0.07, 0.08);
    for (const zOff of [-length * 0.22, 0, length * 0.22]) {
      const bar = new THREE.Mesh(barGeo, darkMetalMat);
      bar.position.set(0, 0.1, zOff);
      rackGroup.add(bar);
    }
    const sideGeo = new THREE.BoxGeometry(0.07, 0.07, length * 0.56);
    for (const xOff of [-width * 0.37, width * 0.37]) {
      const rail = new THREE.Mesh(sideGeo, darkMetalMat);
      rail.position.set(xOff, 0.14, 0);
      rackGroup.add(rail);
    }
    // Classic trekking duffel bag on rack
    const bagMat = new THREE.MeshStandardMaterial({
      color: '#c2410c',
      roughness: 0.85,
      metalness: 0.0,
    });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(width * 0.42, 0.22, length * 0.26), bagMat);
    bag.position.set(-0.14, 0.22, -0.05);
    bag.castShadow = true;
    rackGroup.add(bag);
    body.add(rackGroup);
  } else if (acc === 'lightbar') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 0.11, 0.14), darkMetalMat);
    bar.position.set(0, roofY + 0.08, length * 0.2);
    body.add(bar);
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#facc15',
      emissiveIntensity: 1.5,
      roughness: 0.1,
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 0.06, 0.06), lensMat);
    lens.position.set(0, roofY + 0.08, length * 0.27);
    body.add(lens);
  } else if (acc === 'flags') {
    const poleMat = darkMetalMat;
    const flagColors = ['#1d4ed8', '#f8fafc', '#dc2626', '#16a34a', '#facc15'];
    for (const xOff of [-width * 0.36, width * 0.36]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 6), poleMat);
      pole.position.set(xOff, roofY + 0.26, -length * 0.12);
      body.add(pole);
    }
    flagColors.forEach((col, i) => {
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.12, 0.02),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, side: THREE.DoubleSide }),
      );
      const t = (i / (flagColors.length - 1)) - 0.5;
      flag.position.set(t * width * 0.64, roofY + 0.45, -length * 0.12);
      body.add(flag);
    });
  }
}

export function createVehicleRig(
  spec: VehicleSpec,
  customization: VehicleCustomization,
  shadowTexture: THREE.Texture,
): VehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Calibrated PBR materials with clear roughness/metalness contrast
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: customization.bodyColor,
    roughness: 0.32,
    metalness: 0.32,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: customization.accentColor,
    roughness: 0.38,
    metalness: 0.22,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.78,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0f293a',
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    opacity: 0.92,
    transparent: true,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#17191d',
    roughness: 0.92,
    metalness: 0.04,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.18,
    metalness: 0.92,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fde047',
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#7f1d1d',
    emissive: '#ef4444',
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });

  const w = spec.physics.width;
  const l = spec.physics.length;
  const brakeLights: THREE.Mesh[] = [];
  const boostFlames: THREE.Mesh[] = [];
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  let wheelRadius = 0.42;
  let wheelWidth = 0.32;
  let roofY = 1.65;
  let wheelPositions: { x: number; z: number; front: boolean }[] = [];

  if (spec.id === 'mustang-jeep') {
    wheelRadius = 0.48;
    wheelWidth = 0.38;
    roofY = 1.72;
    // Lower rugged body
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.58, l * 0.94), paintMat);
    chassis.position.y = 0.72;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    bodyGroup.add(chassis);
    // Boxy classic cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.68, l * 0.54), accentMat);
    cabin.position.set(0, 1.34, -0.35);
    cabin.castShadow = true;
    bodyGroup.add(cabin);
    // Roof cap
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.12, l * 0.56), paintMat);
    roof.position.set(0, 1.68, -0.35);
    bodyGroup.add(roof);
    // Windshield & side windows
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.46, 0.08), glassMat);
    windshield.position.set(0, 1.36, 0.72);
    windshield.rotation.x = -0.18;
    bodyGroup.add(windshield);
    // Side stripe
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.89, 0.42, l * 0.42), glassMat);
    sideGlass.position.set(0, 1.36, -0.38);
    bodyGroup.add(sideGlass);
    // Front bullbar & grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.36, 0.1), darkTrimMat);
    grille.position.set(0, 0.74, l * 0.46);
    bodyGroup.add(grille);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.22, 0.22), darkTrimMat);
    bumper.position.set(0, 0.46, l * 0.49);
    bodyGroup.add(bumper);
    // Rear mounted spare tire
    const spare = createWheel(0.4, 0.24, customization.wheelStyle, rubberMat);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, 0.95, -l * 0.51);
    bodyGroup.add(spare);

    wheelPositions = [
      { x: -w * 0.48, z: l * 0.31, front: true },
      { x: w * 0.48, z: l * 0.31, front: true },
      { x: -w * 0.48, z: -l * 0.31, front: false },
      { x: w * 0.48, z: -l * 0.31, front: false },
    ];
  } else if (spec.id === 'patan-hatch') {
    wheelRadius = 0.38;
    wheelWidth = 0.30;
    roofY = 1.42;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.52, l * 0.96), paintMat);
    base.position.y = 0.58;
    base.castShadow = true;
    bodyGroup.add(base);
    // Racing hood stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, l * 0.97), accentMat);
    stripe.position.y = 0.59;
    bodyGroup.add(stripe);
    // Sloped hatchback cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.56, l * 0.58), paintMat);
    cabin.position.set(0, 1.08, -0.22);
    cabin.castShadow = true;
    bodyGroup.add(cabin);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.38, l * 0.48), glassMat);
    glass.position.set(0, 1.08, -0.2);
    bodyGroup.add(glass);
    // Rear hatch spoiler
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.08, 0.32), darkTrimMat);
    spoiler.position.set(0, 1.41, -l * 0.42);
    bodyGroup.add(spoiler);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.14, 0.24), darkTrimMat);
    splitter.position.set(0, 0.34, l * 0.45);
    bodyGroup.add(splitter);

    wheelPositions = [
      { x: -w * 0.47, z: l * 0.32, front: true },
      { x: w * 0.47, z: l * 0.32, front: true },
      { x: -w * 0.47, z: -l * 0.32, front: false },
      { x: w * 0.47, z: -l * 0.32, front: false },
    ];
  } else if (spec.id === 'annapurna-suv') {
    wheelRadius = 0.46;
    wheelWidth = 0.36;
    roofY = 1.72;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.64, l * 0.95), paintMat);
    base.position.y = 0.72;
    base.castShadow = true;
    bodyGroup.add(base);
    const skid = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.22, 0.24), chromeMat);
    skid.position.set(0, 0.44, l * 0.46);
    bodyGroup.add(skid);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.66, l * 0.62), paintMat);
    cabin.position.set(0, 1.34, -0.26);
    cabin.castShadow = true;
    bodyGroup.add(cabin);
    const accentTrim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.12, l * 0.96), accentMat);
    accentTrim.position.y = 0.86;
    bodyGroup.add(accentTrim);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.42, l * 0.54), glassMat);
    glass.position.set(0, 1.34, -0.24);
    bodyGroup.add(glass);

    wheelPositions = [
      { x: -w * 0.48, z: l * 0.32, front: true },
      { x: w * 0.48, z: l * 0.32, front: true },
      { x: -w * 0.48, z: -l * 0.32, front: false },
      { x: w * 0.48, z: -l * 0.32, front: false },
    ];
  } else if (spec.id === 'lumbini-ev') {
    wheelRadius = 0.39;
    wheelWidth = 0.28;
    roofY = 1.48;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.50, l * 0.94), paintMat);
    base.position.y = 0.56;
    base.castShadow = true;
    bodyGroup.add(base);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.12, l * 0.95), accentMat);
    belt.position.y = 0.66;
    bodyGroup.add(belt);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.58, l * 0.58), paintMat);
    cabin.position.set(0, 1.08, -0.05);
    cabin.castShadow = true;
    bodyGroup.add(cabin);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.38, l * 0.50), glassMat);
    glass.position.set(0, 1.08, -0.04);
    bodyGroup.add(glass);
    // Illuminated EV Taxi roof sign
    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.18, 0.24),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.7,
        roughness: 0.3,
      }),
    );
    taxiSign.position.set(0, 1.46, 0.25);
    bodyGroup.add(taxiSign);

    wheelPositions = [
      { x: -w * 0.46, z: l * 0.31, front: true },
      { x: w * 0.46, z: l * 0.31, front: true },
      { x: -w * 0.46, z: -l * 0.31, front: false },
      { x: w * 0.46, z: -l * 0.31, front: false },
    ];
  } else if (spec.id === 'bhimsen-micro') {
    wheelRadius = 0.44;
    wheelWidth = 0.36;
    roofY = 2.15;
    // Iconic Nepal Microbus silhouette!
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.88, l * 0.96), paintMat);
    lower.position.y = 0.84;
    lower.castShadow = true;
    bodyGroup.add(lower);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.24, l * 0.97), accentMat);
    stripe.position.y = 0.98;
    bodyGroup.add(stripe);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.82, l * 0.92), paintMat);
    upper.position.set(0, 1.68, -0.04);
    upper.castShadow = true;
    bodyGroup.add(upper);
    // Wide wraparound microbus windows
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.54, 0.1), glassMat);
    frontGlass.position.set(0, 1.68, l * 0.44);
    bodyGroup.add(frontGlass);
    const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.48, l * 0.72), glassMat);
    sideWindows.position.set(0, 1.68, -0.14);
    bodyGroup.add(sideWindows);
    // Roof cap & destination board
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.1, l * 0.9), accentMat);
    roofCap.position.set(0, 2.12, -0.04);
    bodyGroup.add(roofCap);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.2, 0.2), darkTrimMat);
    bumper.position.set(0, 0.42, l * 0.49);
    bodyGroup.add(bumper);

    wheelPositions = [
      { x: -w * 0.46, z: l * 0.30, front: true },
      { x: w * 0.46, z: l * 0.30, front: true },
      { x: -w * 0.46, z: -l * 0.31, front: false },
      { x: w * 0.46, z: -l * 0.31, front: false },
    ];
  } else {
    // Iconic Nepali Three-Wheeler Tempo (Surya Tempo)
    wheelRadius = 0.36;
    wheelWidth = 0.26;
    roofY = 1.92;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.42, l * 0.82), paintMat);
    deck.position.set(0, 0.56, -0.15);
    deck.castShadow = true;
    bodyGroup.add(deck);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.78, l * 0.36), paintMat);
    nose.position.set(0, 0.76, l * 0.28);
    nose.castShadow = true;
    bodyGroup.add(nose);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.16, l * 0.84), accentMat);
    belt.position.set(0, 0.74, -0.15);
    bodyGroup.add(belt);
    // Curved canopy pillars & roof
    for (const sx of [-w * 0.42, w * 0.42]) {
      for (const sz of [-l * 0.38, l * 0.12]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.98, 6), darkTrimMat);
        post.position.set(sx, 1.38, sz);
        bodyGroup.add(post);
      }
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.16, l * 0.86), accentMat);
    canopy.position.set(0, 1.88, -0.06);
    canopy.castShadow = true;
    bodyGroup.add(canopy);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 0.48, 0.08), glassMat);
    windshield.position.set(0, 1.42, l * 0.34);
    windshield.rotation.x = -0.16;
    bodyGroup.add(windshield);
    // Stylized driver helmet peeking out
    const driverHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3 }),
    );
    driverHelmet.position.set(0, 1.24, 0.12);
    bodyGroup.add(driverHelmet);

    wheelPositions = [
      { x: 0, z: l * 0.38, front: true },
      { x: -w * 0.48, z: -l * 0.32, front: false },
      { x: w * 0.48, z: -l * 0.32, front: false },
    ];
  }

  // Headlights
  const hlGeo = new THREE.BoxGeometry(0.28, 0.16, 0.08);
  const hlOffset = spec.physics.isThreeWheeler ? 0 : w * 0.32;
  if (spec.physics.isThreeWheeler) {
    const hl = new THREE.Mesh(hlGeo, headlightMat);
    hl.position.set(0, 0.84, l * 0.46);
    bodyGroup.add(hl);
  } else {
    for (const sx of [-hlOffset, hlOffset]) {
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(sx, 0.72, l * 0.475);
      bodyGroup.add(hl);
    }
  }

  // Brake lights
  const blGeo = new THREE.BoxGeometry(0.32, 0.15, 0.08);
  for (const sx of [-w * 0.32, w * 0.32]) {
    const bl = new THREE.Mesh(blGeo, brakeMat.clone());
    bl.position.set(sx, 0.72, -l * 0.475);
    bodyGroup.add(bl);
    brakeLights.push(bl);
  }

  // Exhaust & Boost flame cones
  const exhaustGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.34, 8);
  exhaustGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.22, 1.25, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.9,
  });

  const exhaustOffsets = spec.physics.isThreeWheeler ? [0] : [-w * 0.24, w * 0.24];
  for (const ex of exhaustOffsets) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(ex, 0.34, -l * 0.48);
    bodyGroup.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat.clone());
    flame.position.set(ex, 0.34, -l * 0.48 - 0.65);
    flame.visible = false;
    bodyGroup.add(flame);
    boostFlames.push(flame);
  }

  // Roof accessory
  addRoofAccessory(bodyGroup, roofY, w, l, customization, darkTrimMat);

  // Wheels
  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wheelRadius, wp.z);
    const wheelMesh = createWheel(wheelRadius, wheelWidth, customization.wheelStyle, rubberMat);
    pivot.add(wheelMesh);
    root.add(pivot);
    wheels.push(wheelMesh);
    if (wp.front) frontWheelPivots.push(pivot);
  }

  // Himalayan Shield protective bubble
  const shieldBubble = new THREE.Mesh(
    new THREE.IcosahedronGeometry(Math.max(w, l) * 0.62, 1),
    new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      depthWrite: false,
      wireframe: false,
    }),
  );
  shieldBubble.position.y = 1.0;
  shieldBubble.visible = false;
  shieldBubble.renderOrder = 10;
  root.add(shieldBubble);

  // Contact shadow grounding plane
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.55, l * 1.45),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.04;
  root.add(contactShadow);

  return {
    root,
    bodyGroup,
    wheels,
    frontWheelPivots,
    brakeLights,
    boostFlames,
    shieldBubble,
    contactShadow,
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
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
