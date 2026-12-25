import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { buildEnvironment, EnvironmentObjects } from './environment';
import { InputManager } from './input';
import { ParticlePool } from './particles';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { buildTrack, TrackData } from './track';
import {
  AI_DRIVERS,
  CameraMode,
  GamePhase,
  GameSettings,
  getTrackSpec,
  getVehicleSpec,
  GraphicsQuality,
  PowerUpType,
  RaceResultEntry,
  RaceSnapshot,
  TouchInputState,
  TrackId,
  VehicleCustomization,
  VehicleId,
  VehicleSpec,
} from './types';
import { createVehicleRig, VehicleRig } from './vehicles';

interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  spec: VehicleSpec;
  customization: VehicleCustomization;
  rig: VehicleRig;
  aiSkill: number;
  aiPreferredOffset: number;
  aiTargetTimer: number;

  pos: THREE.Vector3;
  vel: THREE.Vector3;
  heading: number; // yaw radians, 0 = +Z
  speed: number; // signed forward speed
  vy: number;
  airborne: boolean;
  steerAngle: number;
  wheelSpin: number;

  // Suspension visual spring
  pitch: number;
  roll: number;
  bounceY: number;

  // Drift & boost
  drifting: boolean;
  driftDir: number; // -1 left, +1 right
  driftCharge: number; // 0..3.0 seconds
  driftLevel: 0 | 1 | 2 | 3;
  boostTimer: number;
  boostPower: number;
  chiyaTimer: number;
  shieldTimer: number;
  hitStunTimer: number;
  spinAngle: number;

  // Power-up slot
  item: PowerUpType | null;
  itemRollTimer: number;
  aiItemUseTimer: number;

  // Track progress
  nearestIdx: number;
  trackT: number;
  maxSector: number; // 0..3 checkpoints passed this lap
  lap: number; // 1..totalLaps
  totalProgress: number;
  finished: boolean;
  finishTimeMs: number | null;
  lapStartMs: number;
  bestLapMs: number | null;
  onOffRoad: boolean;
  wrongWay: boolean;
}

interface LapsiTrap {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  ownerId: string;
  life: number;
}

interface HoneyBeeProjectile {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  ownerId: string;
  targetId: string | null;
  life: number;
}

const FIXED_DT = 1 / 60;
const POWERUP_POOL: PowerUpType[] = ['shield', 'chiya', 'lapsi', 'bee'];

// Pre-allocated math helpers to keep render loop allocation-free
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _camLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class NepalRushEngine {
  private readonly container: HTMLElement;
  private readonly onSnapshot: (snap: RaceSnapshot) => void;
  private readonly onRaceFinish: (results: RaceResultEntry[], bestLapMs: number | null, raceTimeMs: number) => void;

  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly textures: ProceduralTextureSet;
  private readonly audio = new SoundEngine();
  private readonly input = new InputManager();
  private readonly particles: ParticlePool;

  private track!: TrackData;
  private env: EnvironmentObjects | null = null;
  private racers: RacerState[] = [];
  private traps: LapsiTrap[] = [];
  private bees: HoneyBeeProjectile[] = [];
  private garageRig: VehicleRig | null = null;
  private garagePedestal: THREE.Group | null = null;
  private garageAngle = 0.65;
  private garageDragging = false;
  private lastPointerX = 0;

  private phase: GamePhase = 'menu';
  private trackId: TrackId = 'pokhara-gp';
  private playerVehicleId: VehicleId = 'mustang-jeep';
  private playerCustomization: VehicleCustomization;
  private settings: GameSettings;

  private frameId = 0;
  private lastTime = 0;
  private accumulator = 0;
  private simTime = 0;
  private countdownTimer = 0;
  private lastCountdownInt = 4;
  private raceElapsedMs = 0;
  private snapshotTimer = 0;
  private camShake = 0;
  private currentFov = 62;
  private lapBanner: string | null = null;
  private lapBannerTimer = 0;
  private toastText: string | null = null;
  private toastTimer = 0;
  private newRecordFlag = false;
  private disposed = false;

  private readonly camCurrentPos = new THREE.Vector3(0, 14, 155);
  private readonly camCurrentLook = new THREE.Vector3(0, 4, 120);

  constructor(
    container: HTMLElement,
    initialTrack: TrackId,
    initialVehicle: VehicleId,
    initialCustomization: VehicleCustomization,
    initialSettings: GameSettings,
    onSnapshot: (snap: RaceSnapshot) => void,
    onRaceFinish: (results: RaceResultEntry[], bestLapMs: number | null, raceTimeMs: number) => void,
  ) {
    this.container = container;
    this.trackId = initialTrack;
    this.playerVehicleId = initialVehicle;
    this.playerCustomization = { ...initialCustomization };
    this.settings = { ...initialSettings };
    this.onSnapshot = onSnapshot;
    this.onRaceFinish = onRaceFinish;

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applyGraphicsSettings(initialSettings.graphics);

    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    // Garage turntable drag listeners
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#eed3b2');
    this.scene.fog = new THREE.FogExp2('#ebd0ae', 0.0021);

    // Studio environment reflection for metallic chrome & glossy clearcoat
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.5,
      1800,
    );

    // Warm golden Himalayan key sun + cool alpine hemisphere fill
    this.hemiLight = new THREE.HemisphereLight('#9bd1f2', '#4c613f', 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff0d1', 1.85);
    this.sunLight.position.set(160, 145, -180);
    this.sunLight.castShadow = !this.isSoftwareGl && initialSettings.graphics !== 'low';
    this.sunLight.shadow.mapSize.set(
      initialSettings.graphics === 'high' ? 2048 : 1024,
      initialSettings.graphics === 'high' ? 2048 : 1024,
    );
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 520;
    const d = 140;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.particles = new ParticlePool(260);
    this.scene.add(this.particles.mesh);

    this.audio.setSettings(initialSettings.sfxVolume, initialSettings.muted, initialSettings.musicEnabled);

    this.loadTrack(this.trackId);
    this.spawnRacers(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.input.attach();
    window.addEventListener('resize', this.handleResize);

    this.lastTime = performance.now();
    this.emitSnapshot();
    this.scheduleNext();
  }

  private readonly handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private readonly handleContextRestored = () => {
    this.lastTime = performance.now();
  };

  private readonly handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    if (this.phase === 'garage') {
      this.garageDragging = true;
      this.lastPointerX = e.clientX;
    }
  };

  private readonly handlePointerMove = (e: PointerEvent) => {
    if (!this.garageDragging || this.phase !== 'garage') return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.garageAngle += dx * 0.011;
  };

  private readonly handlePointerUp = () => {
    this.garageDragging = false;
  };

  private readonly handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyGraphicsSettings(this.settings.graphics);
  };

  private applyGraphicsSettings(quality: GraphicsQuality): void {
    const cap =
      this.isSoftwareGl
        ? 1
        : quality === 'low'
          ? 1
          : quality === 'medium'
            ? Math.min(window.devicePixelRatio || 1, 1.5)
            : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(cap);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.sunLight) {
      this.sunLight.castShadow = !this.isSoftwareGl && quality !== 'low';
    }
  }

  public updateSettings(next: GameSettings): void {
    const gfxChanged = next.graphics !== this.settings.graphics;
    this.settings = { ...next };
    this.audio.setSettings(next.sfxVolume, next.muted, next.musicEnabled);
    if (gfxChanged) {
      this.applyGraphicsSettings(next.graphics);
    }
    this.emitSnapshot();
  }

  public setTouchInput(next: Partial<TouchInputState>): void {
    this.audio.unlock();
    this.input.setTouchState(next);
  }

  public selectVehicleAndCustomization(vehicleId: VehicleId, customization: VehicleCustomization): void {
    this.playerVehicleId = vehicleId;
    this.playerCustomization = { ...customization };
    if (this.phase === 'garage') {
      this.rebuildGarageShowcase();
    }
  }

  public selectTrack(trackId: TrackId): void {
    if (trackId === this.trackId && this.env) return;
    this.trackId = trackId;
    this.loadTrack(trackId);
    this.spawnRacers(true);
    if (this.phase === 'garage') {
      this.rebuildGarageShowcase();
    }
    this.emitSnapshot();
  }

  public setPhase(phase: GamePhase): void {
    this.audio.unlock();
    this.phase = phase;
    if (phase === 'garage') {
      this.audio.updateEngine(0, false, false, false);
      this.rebuildGarageShowcase();
    } else {
      this.clearGarageShowcase();
    }
    if (phase === 'menu') {
      this.audio.updateEngine(0, false, false, false);
      this.spawnRacers(true);
    }
    this.emitSnapshot();
  }

  public startRace(quick = false): void {
    this.audio.unlock();
    this.clearGarageShowcase();
    this.clearDynamicEntities();
    if (quick && !this.env) {
      this.loadTrack(this.trackId);
    }
    // Reset item boxes
    for (const sp of this.track.itemBoxes) sp.respawnTimer = 0;

    this.spawnRacers(false);
    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownInt = 4;
    this.raceElapsedMs = 0;
    this.lapBanner = null;
    this.lapBannerTimer = 0;
    this.toastText = null;
    this.toastTimer = 0;
    this.newRecordFlag = false;
    this.camShake = 0;

    // Place chase camera immediately behind player grid slot
    const p = this.getPlayerRacer();
    if (p) {
      const fx = Math.sin(p.heading);
      const fz = Math.cos(p.heading);
      this.camCurrentPos.set(p.pos.x - fx * 11, p.pos.y + 5.2, p.pos.z - fz * 11);
      this.camCurrentLook.set(p.pos.x + fx * 6, p.pos.y + 1.8, p.pos.z + fz * 6);
    }
    this.emitSnapshot();
  }

  public togglePause(): void {
    if (this.phase === 'racing') {
      this.phase = 'paused';
      this.audio.updateEngine(0, false, false, false);
      this.emitSnapshot();
    } else if (this.phase === 'paused') {
      this.phase = 'racing';
      this.lastTime = performance.now();
      this.emitSnapshot();
    }
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'close', 'wide'];
    const nextIdx = (order.indexOf(this.settings.cameraMode) + 1) % order.length;
    this.settings.cameraMode = order[nextIdx];
    this.emitSnapshot();
  }

  public resetPlayerOnTrack(): void {
    const p = this.getPlayerRacer();
    if (!p || (this.phase !== 'racing' && this.phase !== 'countdown')) return;
    const s = this.track.samples[p.nearestIdx];
    p.pos.set(s.position.x, s.position.y + 0.5, s.position.z);
    p.vel.set(0, 0, 0);
    p.speed = 0;
    p.vy = 0;
    p.airborne = false;
    p.heading = Math.atan2(s.tangent.x, s.tangent.z);
    p.drifting = false;
    p.driftCharge = 0;
    p.driftLevel = 0;
    p.hitStunTimer = 0;
    p.spinAngle = 0;
  }

  public setNewRecordFlag(flag: boolean): void {
    this.newRecordFlag = flag;
    this.emitSnapshot();
  }

  private loadTrack(trackId: TrackId): void {
    if (this.env) {
      this.scene.remove(this.env.root);
      this.env.dispose();
      this.env = null;
    }
    this.clearDynamicEntities();
    this.track = buildTrack(trackId);
    const isSarangkot = trackId === 'sarangkot-ridge';
    this.scene.fog = new THREE.FogExp2(isSarangkot ? '#edd7be' : '#ebd0ae', isSarangkot ? 0.0019 : 0.0021);
    this.env = buildEnvironment(this.track, this.textures, this.settings.graphics);
    this.scene.add(this.env.root);
  }

  private clearDynamicEntities(): void {
    for (const tr of this.traps) {
      this.scene.remove(tr.mesh);
      tr.mesh.geometry.dispose();
      (tr.mesh.material as THREE.Material).dispose();
    }
    this.traps = [];

    for (const b of this.bees) {
      this.scene.remove(b.mesh);
      b.mesh.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    }
    this.bees = [];
  }

  private clearGarageShowcase(): void {
    if (this.garageRig) {
      this.scene.remove(this.garageRig.root);
      this.garageRig.dispose();
      this.garageRig = null;
    }
    if (this.garagePedestal) {
      this.scene.remove(this.garagePedestal);
      this.garagePedestal = null;
    }
  }

  private rebuildGarageShowcase(): void {
    this.clearGarageShowcase();
    const spec = getVehicleSpec(this.playerVehicleId);
    const rig = createVehicleRig(spec, this.playerCustomization, this.textures.contactShadow);
    // Position on scenic lakeside overlook
    const s = this.track.sampleAtT(0.02);
    const basePos = new THREE.Vector3(s.position.x, s.position.y + 0.55, s.position.z);

    const pedestal = new THREE.Group();
    const disk = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.7, 0.55, 24),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.35 }),
    );
    disk.position.copy(basePos).add(new THREE.Vector3(0, -0.28, 0));
    disk.receiveShadow = true;
    pedestal.add(disk);

    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.25, 0.09, 8, 40),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#b45309', emissiveIntensity: 0.45 }),
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.copy(basePos).add(new THREE.Vector3(0, -0.02, 0));
    pedestal.add(trimRing);

    this.scene.add(pedestal);
    this.garagePedestal = pedestal;

    rig.root.position.copy(basePos);
    rig.root.rotation.y = this.garageAngle;
    this.scene.add(rig.root);
    this.garageRig = rig;
  }

  private spawnRacers(isMenuDemo: boolean): void {
    // Clear existing racers
    for (const r of this.racers) {
      this.scene.remove(r.rig.root);
      r.rig.dispose();
    }
    this.racers = [];

    // 2x3 staggered starting grid behind start/finish line
    const gridSlots = [
      { back: 7.5, lat: -3.6 },
      { back: 7.5, lat: 3.6 },
      { back: 14.0, lat: -3.6 },
      { back: 14.0, lat: 3.6 },
      { back: 20.5, lat: -3.6 },
      { back: 20.5, lat: 3.6 },
    ];

    const startT = 0.985;
    const baseSample = this.track.sampleAtT(startT);
    const startYaw = Math.atan2(baseSample.tangent.x, baseSample.tangent.z);

    // Player starts P4 on real races for exciting overtakes; P1 in menu demo looks great
    const roster: {
      id: string;
      name: string;
      isPlayer: boolean;
      spec: VehicleSpec;
      cust: VehicleCustomization;
      skill: number;
    }[] = [];

    const playerSpec = getVehicleSpec(this.playerVehicleId);
    const playerEntry = {
      id: 'player',
      name: 'You',
      isPlayer: true,
      spec: playerSpec,
      cust: this.playerCustomization,
      skill: 0.97,
    };

    const aiColors = [
      { body: '#dc2626', accent: '#f8fafc' },
      { body: '#059669', accent: '#facc15' },
      { body: '#d97706', accent: '#1e293b' },
      { body: '#0284c7', accent: '#e0f2fe' },
      { body: '#7c3aed', accent: '#fef08a' },
    ];

    AI_DRIVERS.forEach((ai, i) => {
      const s = getVehicleSpec(ai.vehicleId);
      if (i === 3 && !isMenuDemo) roster.push(playerEntry);
      roster.push({
        id: `ai-${i}`,
        name: ai.name,
        isPlayer: false,
        spec: s,
        cust: {
          bodyColor: aiColors[i].body,
          accentColor: aiColors[i].accent,
          roofAccessory: s.defaultRoof,
          wheelStyle: s.defaultWheels,
        },
        skill: ai.skill,
      });
    });
    if (isMenuDemo) roster.unshift(playerEntry);

    roster.forEach((entry, idx) => {
      const slot = gridSlots[idx];
      const spawnPos = baseSample.position
        .clone()
        .addScaledVector(baseSample.tangent, -slot.back)
        .addScaledVector(baseSample.right, slot.lat);
      const q = this.track.queryPoint(spawnPos.x, spawnPos.z);
      spawnPos.y = q.roadY;

      const rig = createVehicleRig(entry.spec, entry.cust, this.textures.contactShadow);
      rig.root.position.copy(spawnPos);
      rig.root.rotation.y = startYaw;
      this.scene.add(rig.root);

      this.racers.push({
        id: entry.id,
        name: entry.name,
        isPlayer: entry.isPlayer,
        spec: entry.spec,
        customization: entry.cust,
        rig,
        aiSkill: entry.skill,
        aiPreferredOffset: (Math.random() - 0.5) * 6.5,
        aiTargetTimer: 1.5 + Math.random() * 2.5,

        pos: spawnPos,
        vel: new THREE.Vector3(0, 0, 0),
        heading: startYaw,
        speed: isMenuDemo ? 32 : 0,
        vy: 0,
        airborne: false,
        steerAngle: 0,
        wheelSpin: 0,
        pitch: 0,
        roll: 0,
        bounceY: 0,
        drifting: false,
        driftDir: 0,
        driftCharge: 0,
        driftLevel: 0,
        boostTimer: 0,
        boostPower: 0,
        chiyaTimer: 0,
        shieldTimer: 0,
        hitStunTimer: 0,
        spinAngle: 0,
        item: null,
        itemRollTimer: 0,
        aiItemUseTimer: 0,
        nearestIdx: q.index,
        trackT: q.t,
        maxSector: 0,
        lap: 1,
        totalProgress: -0.02 - idx * 0.002,
        finished: false,
        finishTimeMs: null,
        lapStartMs: 0,
        bestLapMs: null,
        onOffRoad: false,
        wrongWay: false,
      });
    });
  }

  private getPlayerRacer(): RacerState | undefined {
    return this.racers.find((r) => r.isPlayer);
  }

  private showToast(text: string, duration = 2.0): void {
    this.toastText = text;
    this.toastTimer = duration;
  }

  private spawnLapsiTrap(owner: RacerState): void {
    const fx = Math.sin(owner.heading);
    const fz = Math.cos(owner.heading);
    const pos = new THREE.Vector3(owner.pos.x - fx * 3.8, owner.pos.y + 0.14, owner.pos.z - fz * 3.8);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 2.0, 0.22, 12),
      new THREE.MeshStandardMaterial({
        color: '#9333ea',
        emissive: '#7e22ce',
        emissiveIntensity: 0.45,
        roughness: 0.18,
      }),
    );
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.traps.push({ mesh, pos, ownerId: owner.id, life: 22 });
    this.particles.burst(pos.x, pos.y + 0.4, pos.z, '#c084fc', 8, 5);
  }

  private spawnHoneyBee(owner: RacerState): void {
    // Pick the racer immediately ahead in race standings
    const sorted = [...this.racers].sort((a, b) => b.totalProgress - a.totalProgress);
    const myRank = sorted.findIndex((r) => r.id === owner.id);
    const target = myRank > 0 ? sorted[myRank - 1] : null;

    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.65 }),
    );
    body.scale.set(0.85, 0.85, 1.35);
    group.add(body);
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.12, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 }),
    );
    group.add(stripe);
    const wingMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    for (const sx of [-0.55, 0.55]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.45), wingMat);
      wing.position.set(sx, 0.45, 0);
      wing.rotation.x = Math.PI / 2;
      group.add(wing);
    }

    const fx = Math.sin(owner.heading);
    const fz = Math.cos(owner.heading);
    const pos = new THREE.Vector3(owner.pos.x + fx * 3.5, owner.pos.y + 1.8, owner.pos.z + fz * 3.5);
    group.position.copy(pos);
    this.scene.add(group);

    this.bees.push({
      mesh: group,
      pos,
      vel: new THREE.Vector3(fx * 58, 0, fz * 58),
      ownerId: owner.id,
      targetId: target ? target.id : null,
      life: 7.5,
    });
  }

  private activateItem(r: RacerState): void {
    if (!r.item || r.itemRollTimer > 0) return;
    const item = r.item;
    r.item = null;

    if (r.isPlayer) this.audio.playItemUse(item);

    if (item === 'shield') {
      r.shieldTimer = 6.2;
      this.particles.burst(r.pos.x, r.pos.y + 1.2, r.pos.z, '#38bdf8', 14, 7);
      if (r.isPlayer) this.showToast('Himalayan Shield active!', 1.7);
    } else if (item === 'chiya') {
      r.chiyaTimer = 2.4;
      r.boostTimer = Math.max(r.boostTimer, 2.4);
      r.boostPower = Math.max(r.boostPower, 22);
      if (r.isPlayer) {
        this.camShake = 0.35;
        this.showToast('Turbo Chiya surge!', 1.5);
      }
      this.particles.burst(r.pos.x, r.pos.y + 0.8, r.pos.z, '#f59e0b', 16, 10);
    } else if (item === 'lapsi') {
      this.spawnLapsiTrap(r);
      if (r.isPlayer) this.showToast('Sticky Lapsi dropped!', 1.4);
    } else if (item === 'bee') {
      this.spawnHoneyBee(r);
      if (r.isPlayer) this.showToast('Honeybee launched!', 1.6);
    }
  }

  private hitRacer(r: RacerState, stunTime: number, label: string): void {
    if (r.shieldTimer > 0) {
      r.shieldTimer = 0;
      this.particles.burst(r.pos.x, r.pos.y + 1.3, r.pos.z, '#38bdf8', 18, 9);
      if (r.isPlayer) {
        this.audio.playCollision(0.45);
        this.showToast('Shield blocked attack!', 1.5);
      }
      return;
    }
    r.hitStunTimer = Math.max(r.hitStunTimer, stunTime);
    r.speed *= 0.38;
    r.vel.multiplyScalar(0.38);
    r.drifting = false;
    r.driftCharge = 0;
    r.driftLevel = 0;
    if (r.isPlayer) {
      this.camShake = 0.52;
      this.audio.playCollision(0.95);
      this.showToast(label, 1.5);
    }
    this.particles.burst(r.pos.x, r.pos.y + 1.1, r.pos.z, '#facc15', 16, 9);
  }

  private stepPhysics(dt: number): void {
    this.simTime += dt;

    // Input polling
    const inp = this.input.poll();
    if (inp.pausePressed && (this.phase === 'racing' || this.phase === 'paused')) {
      this.togglePause();
    }
    if (inp.cameraCyclePressed) {
      this.cycleCamera();
    }
    if (inp.resetPressed && this.phase === 'racing') {
      this.resetPlayerOnTrack();
    }

    if (this.phase === 'paused' || this.phase === 'garage') {
      return;
    }

    // Countdown sequence
    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const curInt = Math.ceil(this.countdownTimer);
      if (curInt < this.lastCountdownInt && curInt >= 1 && curInt <= 3) {
        this.lastCountdownInt = curInt;
        this.audio.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.audio.playCountdown(true);
        this.lapBanner = 'GO!';
        this.lapBannerTimer = 1.0;
      }
    }

    if (this.phase === 'racing') {
      this.raceElapsedMs += dt * 1000;
    }

    if (this.lapBannerTimer > 0) {
      this.lapBannerTimer -= dt;
      if (this.lapBannerTimer <= 0) this.lapBanner = null;
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    // Respawn item boxes
    for (const sp of this.track.itemBoxes) {
      if (sp.respawnTimer > 0) sp.respawnTimer = Math.max(0, sp.respawnTimer - dt);
    }

    // Sort once for subtle AI catch-up rubber banding
    const player = this.getPlayerRacer();
    const sorted = [...this.racers].sort((a, b) => b.totalProgress - a.totalProgress);

    // Update each racer
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      const rankIdx = sorted.findIndex((x) => x.id === r.id);

      // Item roulette countdown
      if (r.itemRollTimer > 0) {
        r.itemRollTimer = Math.max(0, r.itemRollTimer - dt);
      }

      // Compute controls (player vs AI vs menu demo)
      let throttle = 0;
      let brake = 0;
      let steer = 0;
      let driftHeld = false;
      let useItem = false;

      const canDrive = this.phase === 'racing' || this.phase === 'menu' || r.finished;

      if (canDrive) {
        if (r.isPlayer && this.phase === 'racing' && !r.finished) {
          throttle = inp.throttle;
          brake = inp.brake;
          steer = inp.steer;
          driftHeld = inp.drift;
          useItem = inp.useItemPressed;
        } else {
          // Intelligent AI driver following racing line + lookahead
          const aiCtrl = this.computeAiControls(r, dt, player, rankIdx);
          throttle = aiCtrl.throttle;
          brake = aiCtrl.brake;
          steer = aiCtrl.steer;
          driftHeld = aiCtrl.drift;
          useItem = aiCtrl.useItem;
        }
      }

      if (useItem) this.activateItem(r);

      // Timers
      if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
      if (r.chiyaTimer > 0) r.chiyaTimer = Math.max(0, r.chiyaTimer - dt);
      if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - dt);
      if (r.hitStunTimer > 0) {
        r.hitStunTimer = Math.max(0, r.hitStunTimer - dt);
        r.spinAngle += dt * 11.5;
        throttle = 0;
        driftHeld = false;
      } else {
        r.spinAngle = THREE.MathUtils.damp(r.spinAngle, 0, 12, dt);
      }

      // Query current track surface
      const q = this.track.queryPoint(r.pos.x, r.pos.z, r.nearestIdx);
      const prevT = r.trackT;
      r.nearestIdx = q.index;
      r.trackT = q.t;
      r.onOffRoad = q.onOffRoad;

      // Speed limit calculation (including offroad, boost, subtle AI catch-up)
      const phys = r.spec.physics;
      let maxSpd = phys.maxSpeed;
      if (!r.isPlayer && this.phase === 'racing' && player) {
        // Gentle fair catch-up: never teleports, just ±7% pace adjustment
        const gap = player.totalProgress - r.totalProgress;
        const catchup = THREE.MathUtils.clamp(gap * 0.25, -0.07, 0.08);
        maxSpd *= r.aiSkill + catchup;
      }
      if (r.onOffRoad && r.boostTimer <= 0 && !r.airborne) {
        maxSpd *= phys.offroadPenalty;
      }
      if (r.boostTimer > 0) {
        maxSpd += r.boostPower;
      }

      // Drift charging & cash-in boost logic
      const minDriftSpeed = 16;
      if (driftHeld && !r.airborne && r.speed > minDriftSpeed && (Math.abs(steer) > 0.1 || r.drifting)) {
        if (!r.drifting) {
          r.drifting = true;
          r.driftDir = steer !== 0 ? Math.sign(steer) : 1;
          r.driftCharge = 0;
          r.driftLevel = 0;
        }
        const chargeRate = Math.sign(steer) === r.driftDir ? 1.35 : 0.72;
        r.driftCharge = Math.min(3.2, r.driftCharge + dt * chargeRate);

        const prevLevel = r.driftLevel;
        if (r.driftCharge >= 2.2) r.driftLevel = 3;
        else if (r.driftCharge >= 1.2) r.driftLevel = 2;
        else if (r.driftCharge >= 0.45) r.driftLevel = 1;
        else r.driftLevel = 0;

        if (r.isPlayer && r.driftLevel > prevLevel && r.driftLevel > 0) {
          this.audio.playDriftTier(r.driftLevel as 1 | 2 | 3);
        }
      } else if (r.drifting) {
        // Cash in drift boost on release!
        if (r.driftLevel > 0) {
          const boostDur = r.driftLevel === 3 ? 1.55 : r.driftLevel === 2 ? 1.0 : 0.6;
          const boostPow = r.driftLevel === 3 ? 18.5 : r.driftLevel === 2 ? 13.0 : 8.5;
          r.boostTimer = Math.max(r.boostTimer, boostDur);
          r.boostPower = Math.max(r.boostPower, boostPow);
          if (r.isPlayer) {
            this.audio.playBoost(r.driftLevel * 0.45 + 0.6);
            this.camShake = Math.max(this.camShake, r.driftLevel * 0.08);
          }
          this.particles.burst(
            r.pos.x,
            r.pos.y + 0.4,
            r.pos.z,
            r.driftLevel === 3 ? '#facc15' : r.driftLevel === 2 ? '#f97316' : '#38bdf8',
            8 + r.driftLevel * 3,
            7,
          );
        }
        r.drifting = false;
        r.driftCharge = 0;
        r.driftLevel = 0;
      }

      // Forward & right basis vectors (cross(fwd, up) = right)
      _fwd.set(Math.sin(r.heading), 0, Math.cos(r.heading));
      _right.set(-Math.cos(r.heading), 0, Math.sin(r.heading));

      // Decompose current velocity
      let fwdVel = r.vel.x * _fwd.x + r.vel.z * _fwd.z;
      let latVel = r.vel.x * _right.x + r.vel.z * _right.z;

      // Accelerate / brake / reverse
      if (throttle > 0) {
        const accelMult = r.boostTimer > 0 ? 1.75 : 1.0;
        fwdVel += phys.accel * accelMult * throttle * dt;
      } else if (brake > 0) {
        if (fwdVel > 1.5) {
          fwdVel -= phys.brake * brake * dt;
        } else {
          fwdVel -= phys.accel * 0.55 * brake * dt;
        }
      } else {
        // Natural engine braking drag
        const drag = r.onOffRoad ? 14 : 9.5;
        if (Math.abs(fwdVel) < drag * dt) fwdVel = 0;
        else fwdVel -= Math.sign(fwdVel) * drag * dt;
      }

      // Smooth clamp to max speed
      if (fwdVel > maxSpd) {
        fwdVel = THREE.MathUtils.damp(fwdVel, maxSpd, r.boostTimer > 0 ? 12 : 4.5, dt);
      }
      if (fwdVel < -14) fwdVel = -14;

      // Steering yaw (drift widens turn arc with counter-steer control!)
      const speedFactor = THREE.MathUtils.clamp(Math.abs(fwdVel) / 14, 0, 1);
      const steerDir = fwdVel >= -0.5 ? 1 : -1;
      let yawDelta = 0;
      if (r.drifting) {
        const bias = -(r.driftDir * 0.58 + steer * 0.62);
        yawDelta = bias * phys.turnRate * 0.96 * speedFactor * dt;
      } else {
        const airScale = r.airborne ? 0.45 : 1.0;
        yawDelta = -steer * phys.turnRate * speedFactor * steerDir * airScale * dt;
      }
      r.heading = wrapAngle(r.heading + yawDelta);
      r.steerAngle = THREE.MathUtils.damp(r.steerAngle, -steer * 0.45, 14, dt);

      // Recompute forward/right after yaw and damp lateral slip
      _fwd.set(Math.sin(r.heading), 0, Math.cos(r.heading));
      _right.set(-Math.cos(r.heading), 0, Math.sin(r.heading));
      const grip = r.airborne ? 0.6 : r.drifting ? phys.driftGrip : phys.grip;
      latVel = THREE.MathUtils.damp(latVel, 0, grip, dt);

      r.vel.set(
        _fwd.x * fwdVel + _right.x * latVel,
        0,
        _fwd.z * fwdVel + _right.z * latVel,
      );
      r.speed = fwdVel;

      // Integrate horizontal position
      r.pos.x += r.vel.x * dt;
      r.pos.z += r.vel.z * dt;

      // Re-query new ground & ramp elevation
      const nq = this.track.queryPoint(r.pos.x, r.pos.z, r.nearestIdx);
      const ramp = this.track.getRampHeight(r.pos.x, r.pos.z);
      const targetGroundY = ramp.onRamp ? ramp.y : nq.roadY;

      // Vertical jump & gravity physics
      if (ramp.onRamp && ramp.launchPower > 0 && !r.airborne && r.speed > 20) {
        r.vy = Math.max(r.vy, ramp.launchPower * THREE.MathUtils.clamp(r.speed / 44, 0.75, 1.25));
        r.airborne = true;
        if (r.isPlayer) this.audio.playBoost(0.75);
      }

      if (r.airborne || r.pos.y > targetGroundY + 0.35) {
        r.vy -= 34 * dt;
        r.pos.y += r.vy * dt;
        if (r.pos.y <= targetGroundY) {
          r.pos.y = targetGroundY;
          if (r.vy < -7) {
            r.bounceY = -0.22;
            this.particles.burst(r.pos.x, r.pos.y + 0.2, r.pos.z, '#c7b299', 6, 5);
          }
          r.vy = 0;
          r.airborne = false;
        }
      } else {
        r.pos.y = THREE.MathUtils.damp(r.pos.y, targetGroundY, 22, dt);
        r.vy = 0;
      }

      // Guardrail / barrier soft bounce keeping everyone safely drivable
      if (!nq.onShortcut && Math.abs(nq.lateralOffset) > nq.wallClampOffset) {
        const sign = Math.sign(nq.lateralOffset);
        const excess = Math.abs(nq.lateralOffset) - nq.wallClampOffset;
        r.pos.x -= nq.right.x * sign * excess;
        r.pos.z -= nq.right.z * sign * excess;
        const outwardDot = r.vel.x * nq.right.x * sign + r.vel.z * nq.right.z * sign;
        if (outwardDot > 0) {
          r.vel.x -= nq.right.x * sign * outwardDot * 1.25;
          r.vel.z -= nq.right.z * sign * outwardDot * 1.25;
          r.speed *= 0.88;
          if (r.isPlayer && outwardDot > 5) {
            this.camShake = Math.max(this.camShake, 0.2);
            this.audio.playCollision(Math.min(0.7, outwardDot / 28));
          }
        }
      }

      // Boost pads check
      if (!r.airborne) {
        for (let b = 0; b < this.track.boostPads.length; b++) {
          const bp = this.track.boostPads[b];
          const dx = r.pos.x - bp.position.x;
          const dz = r.pos.z - bp.position.z;
          if (dx * dx + dz * dz < 16) {
            const wasActive = r.boostTimer > 0.8;
            r.boostTimer = Math.max(r.boostTimer, 1.35);
            r.boostPower = Math.max(r.boostPower, 20);
            if (!wasActive && r.isPlayer) {
              this.audio.playBoost(1.1);
              this.camShake = Math.max(this.camShake, 0.26);
              this.particles.burst(r.pos.x, r.pos.y + 0.5, r.pos.z, '#38bdf8', 10, 8);
            }
          }
        }
      }

      // Item box pickup
      if (!r.item) {
        for (let b = 0; b < this.track.itemBoxes.length; b++) {
          const sp = this.track.itemBoxes[b];
          if (sp.respawnTimer > 0) continue;
          const dx = r.pos.x - sp.position.x;
          const dz = r.pos.z - sp.position.z;
          if (dx * dx + dz * dz < 7.5 && Math.abs(r.pos.y - (sp.position.y - 1.3)) < 3.5) {
            sp.respawnTimer = 6.5;
            r.item = POWERUP_POOL[Math.floor(Math.random() * POWERUP_POOL.length)];
            r.itemRollTimer = 0.65;
            r.aiItemUseTimer = 1.6 + Math.random() * 2.5;
            this.particles.burst(sp.position.x, sp.position.y, sp.position.z, '#facc15', 10, 7);
            if (r.isPlayer) {
              this.audio.playItemPickup();
            }
          }
        }
      }

      // Wrong-way indicator check
      const align = _fwd.x * nq.tangent.x + _fwd.z * nq.tangent.z;
      r.wrongWay = this.phase === 'racing' && !r.finished && align < -0.45 && r.speed > 4;

      // Sector & lap progression (prevents false backward lap triggers!)
      const sector = Math.min(3, Math.floor(nq.t * 4));
      if (sector > r.maxSector && sector <= r.maxSector + 2) {
        r.maxSector = sector;
      }
      // Crossed finish line forward after hitting sectors 1, 2, 3
      if (prevT > 0.8 && nq.t < 0.2 && r.maxSector >= 2 && this.phase === 'racing' && !r.finished) {
        const lapTime = this.raceElapsedMs - r.lapStartMs;
        r.lapStartMs = this.raceElapsedMs;
        if (lapTime > 8000 && (r.bestLapMs === null || lapTime < r.bestLapMs)) {
          r.bestLapMs = lapTime;
        }
        r.maxSector = 0;

        const totalLaps = getTrackSpec(this.trackId).laps;
        if (r.lap >= totalLaps) {
          r.finished = true;
          r.finishTimeMs = this.raceElapsedMs;
          if (r.isPlayer) {
            this.finishRace();
          }
        } else {
          r.lap++;
          if (r.isPlayer) {
            const isFinal = r.lap === totalLaps;
            this.audio.playLap(isFinal);
            this.lapBanner = isFinal ? 'FINAL LAP' : `LAP ${r.lap}`;
            this.lapBannerTimer = 2.0;
          }
        }
      }

      // Total continuous progress metric for ranking
      const adjT = r.maxSector === 0 && nq.t > 0.85 ? nq.t - 1.0 : nq.t;
      r.totalProgress = r.finished ? 100 - (r.finishTimeMs ?? 0) * 0.0001 : (r.lap - 1) + adjT;

      // Particles: drift sparks, dust, boost trail
      if (r.drifting && !r.airborne && Math.random() < 0.8) {
        const sparkCol = r.driftLevel === 3 ? '#facc15' : r.driftLevel === 2 ? '#f97316' : r.driftLevel === 1 ? '#38bdf8' : '#e2e8f0';
        this.particles.spawn(
          r.pos.x - _fwd.x * 1.4 + _right.x * (Math.random() > 0.5 ? 0.8 : -0.8),
          r.pos.y + 0.25,
          r.pos.z - _fwd.z * 1.4 + _right.z * (Math.random() > 0.5 ? 0.8 : -0.8),
          -r.vel.x * 0.15 + (Math.random() - 0.5) * 4,
          1.8 + Math.random() * 2.5,
          -r.vel.z * 0.15 + (Math.random() - 0.5) * 4,
          sparkCol,
          0.26,
          r.driftLevel >= 2 ? 0.95 : 0.65,
          0.2,
          -12,
        );
      }
      if ((r.onOffRoad || nq.onShortcut) && Math.abs(r.speed) > 10 && !r.airborne && Math.random() < 0.45) {
        this.particles.spawn(
          r.pos.x - _fwd.x * 1.8,
          r.pos.y + 0.28,
          r.pos.z - _fwd.z * 1.8,
          (Math.random() - 0.5) * 2.5,
          1.5 + Math.random() * 1.8,
          (Math.random() - 0.5) * 2.5,
          '#b69469',
          0.45,
          1.1,
          1.4,
          -1.5,
        );
      }

      // Visual suspension & wheels update
      r.wheelSpin += (r.speed / 0.42) * dt;
      const targetPitch = r.boostTimer > 0 ? -0.07 : brake > 0 ? 0.065 : throttle > 0 ? -0.032 : 0;
      const targetRoll = r.drifting ? -r.driftDir * 0.11 : -steer * THREE.MathUtils.clamp(Math.abs(r.speed) / 45, 0, 1) * 0.075;
      r.pitch = THREE.MathUtils.damp(r.pitch, targetPitch, 9, dt);
      r.roll = THREE.MathUtils.damp(r.roll, targetRoll, 9, dt);
      r.bounceY = THREE.MathUtils.damp(r.bounceY, 0, 12, dt);

      const rig = r.rig;
      rig.root.position.copy(r.pos);
      rig.root.rotation.y = r.heading + r.spinAngle;
      rig.bodyGroup.rotation.x = r.pitch;
      rig.bodyGroup.rotation.z = r.roll;
      rig.bodyGroup.position.y = r.bounceY + Math.sin(this.simTime * 16 + i) * (Math.abs(r.speed) > 5 ? 0.014 : 0);

      for (const wp of rig.frontWheelPivots) wp.rotation.y = r.steerAngle;
      for (const w of rig.wheels) w.rotation.x = r.wheelSpin;

      const isBraking = brake > 0.1;
      for (const bl of rig.brakeLights) {
        (bl.material as THREE.MeshStandardMaterial).emissiveIntensity = isBraking ? 2.4 : 0.35;
      }

      const showBoost = r.boostTimer > 0;
      for (const fl of rig.boostFlames) {
        fl.visible = showBoost;
        if (showBoost) {
          fl.scale.set(1, 0.75 + Math.random() * 0.6, 1);
          (fl.material as THREE.MeshBasicMaterial).color.set(r.chiyaTimer > 0 ? '#f59e0b' : '#38bdf8');
        }
      }
      rig.shieldBubble.visible = r.shieldTimer > 0;
      if (rig.shieldBubble.visible) {
        rig.shieldBubble.rotation.y += dt * 1.6;
      }
    }

    // Vehicle-to-vehicle collisions
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i];
        const b = this.racers[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dist = Math.hypot(dx, dz);
        const minDist = a.spec.physics.radius + b.spec.physics.radius;
        if (dist > 0.01 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;
          const totalMass = a.spec.physics.mass + b.spec.physics.mass;
          const ratioA = b.spec.physics.mass / totalMass;
          const ratioB = a.spec.physics.mass / totalMass;

          a.pos.x -= nx * overlap * ratioA;
          a.pos.z -= nz * overlap * ratioA;
          b.pos.x += nx * overlap * ratioB;
          b.pos.z += nz * overlap * ratioB;

          const relVx = b.vel.x - a.vel.x;
          const relVz = b.vel.z - a.vel.z;
          const sepVel = relVx * nx + relVz * nz;
          if (sepVel < 0) {
            const impulse = -sepVel * 1.15;
            a.vel.x -= nx * impulse * ratioA;
            a.vel.z -= nz * impulse * ratioA;
            b.vel.x += nx * impulse * ratioB;
            b.vel.z += nz * impulse * ratioB;
            if ((a.isPlayer || b.isPlayer) && impulse > 4) {
              this.audio.playCollision(Math.min(0.85, impulse / 22));
              this.camShake = Math.max(this.camShake, 0.22);
            }
          }
        }
      }
    }

    // Update Sticky Lapsi traps
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      tr.life -= dt;
      let hit = false;
      for (const r of this.racers) {
        if (tr.life > 21.2 && r.id === tr.ownerId) continue; // brief owner immunity
        const d = Math.hypot(r.pos.x - tr.pos.x, r.pos.z - tr.pos.z);
        if (d < 2.6 && !r.airborne) {
          this.hitRacer(r, 1.35, 'Caught in Sticky Lapsi!');
          hit = true;
          break;
        }
      }
      if (hit || tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.traps.splice(i, 1);
      }
    }

    // Update Honeybee homing projectiles
    for (let i = this.bees.length - 1; i >= 0; i--) {
      const bee = this.bees[i];
      bee.life -= dt;
      bee.mesh.rotation.z = Math.sin(this.simTime * 28) * 0.14;
      const target = this.racers.find((r) => r.id === bee.targetId);
      if (target) {
        const toTargetX = target.pos.x - bee.pos.x;
        const toTargetZ = target.pos.z - bee.pos.z;
        const dist = Math.hypot(toTargetX, toTargetZ);
        if (dist > 0.1) {
          const desiredX = (toTargetX / dist) * 66;
          const desiredZ = (toTargetZ / dist) * 66;
          bee.vel.x = THREE.MathUtils.damp(bee.vel.x, desiredX, 6.5, dt);
          bee.vel.z = THREE.MathUtils.damp(bee.vel.z, desiredZ, 6.5, dt);
        }
      }
      bee.pos.x += bee.vel.x * dt;
      bee.pos.z += bee.vel.z * dt;
      const bq = this.track.queryPoint(bee.pos.x, bee.pos.z);
      bee.pos.y = bq.roadY + 1.8 + Math.sin(this.simTime * 14 + i) * 0.35;
      bee.mesh.position.copy(bee.pos);
      bee.mesh.rotation.y = Math.atan2(bee.vel.x, bee.vel.z);

      let exploded = false;
      for (const r of this.racers) {
        if (bee.life > 6.8 && r.id === bee.ownerId) continue;
        const d = Math.hypot(r.pos.x - bee.pos.x, r.pos.z - bee.pos.z);
        if (d < 2.8) {
          this.hitRacer(r, 1.45, 'Stung by a wild Honeybee!');
          exploded = true;
          break;
        }
      }
      if (exploded || bee.life <= 0) {
        this.scene.remove(bee.mesh);
        this.bees.splice(i, 1);
      }
    }

    // Update audio engine loop for player
    if (player && this.phase === 'racing') {
      this.audio.updateEngine(
        THREE.MathUtils.clamp(Math.abs(player.speed) / player.spec.physics.maxSpeed, 0, 1),
        player.drifting && !player.airborne,
        player.boostTimer > 0,
        true,
      );
    } else {
      this.audio.updateEngine(0, false, false, false);
    }

    this.particles.update(dt);
    this.env?.update(this.simTime, dt);
  }

  private computeAiControls(
    r: RacerState,
    dt: number,
    player: RacerState | undefined,
    _rankIdx: number,
  ): { throttle: number; brake: number; steer: number; drift: boolean; useItem: boolean } {
    r.aiTargetTimer -= dt;
    if (r.aiTargetTimer <= 0) {
      r.aiTargetTimer = 2.0 + Math.random() * 2.5;
      r.aiPreferredOffset = (Math.random() - 0.5) * 8.5;
    }

    // Look ahead along the track spline
    const lookT = (r.trackT + 0.038) % 1;
    const farT = (r.trackT + 0.075) % 1;
    const targetSample = this.track.sampleAtT(lookT);
    const farSample = this.track.sampleAtT(farT);

    // Slight lane bias steering away from Sticky Lapsi traps ahead
    let dodgeOffset = r.aiPreferredOffset;
    for (const tr of this.traps) {
      const d = Math.hypot(tr.pos.x - targetSample.position.x, tr.pos.z - targetSample.position.z);
      if (d < 9) {
        dodgeOffset = r.aiPreferredOffset >= 0 ? -5.5 : 5.5;
      }
    }

    const tx = targetSample.position.x + targetSample.right.x * dodgeOffset;
    const tz = targetSample.position.z + targetSample.right.z * dodgeOffset;

    const desiredHeading = Math.atan2(tx - r.pos.x, tz - r.pos.z);
    const diff = wrapAngle(desiredHeading - r.heading);
    // Note: in our steering math, negative steer turns +heading (left), positive turns -heading (right)
    const steer = THREE.MathUtils.clamp(-diff * 2.4, -1, 1);

    const sharpCorner = Math.abs(farSample.curvature) > 0.1 || Math.abs(diff) > 0.34;
    const drift = sharpCorner && r.speed > 26 && Math.abs(diff) > 0.25;
    const brake = Math.abs(diff) > 0.72 && r.speed > 22 ? 0.65 : 0;
    const throttle = brake > 0 ? 0 : 1;

    // Strategic AI item usage
    let useItem = false;
    if (r.item && r.itemRollTimer <= 0) {
      r.aiItemUseTimer -= dt;
      if (r.aiItemUseTimer <= 0) {
        useItem = true;
      } else if (r.item === 'shield' && player && this.bees.some((b) => b.targetId === r.id)) {
        useItem = true;
      }
    }

    return { throttle, brake, steer, drift, useItem };
  }

  private finishRace(): void {
    const results = this.buildResults();
    const player = this.getPlayerRacer();
    const raceMs = this.raceElapsedMs;
    const won = results[0]?.isPlayer ?? false;
    this.audio.updateEngine(0, false, false, false);
    this.audio.playFinish(won);
    this.phase = 'finished';
    this.onRaceFinish(results, player?.bestLapMs ?? null, raceMs);
    this.emitSnapshot();
  }

  private buildResults(): RaceResultEntry[] {
    const sorted = [...this.racers].sort((a, b) => b.totalProgress - a.totalProgress);
    const leaderTime = sorted[0]?.finishTimeMs ?? this.raceElapsedMs;
    return sorted.map((r, i) => ({
      id: r.id,
      name: r.name,
      vehicleName: r.spec.name,
      color: r.customization.bodyColor,
      isPlayer: r.isPlayer,
      position: i + 1,
      finishTimeMs: r.finishTimeMs,
      bestLapMs: r.bestLapMs,
      gapMs: r.finishTimeMs !== null ? Math.max(0, r.finishTimeMs - leaderTime) : i * 2400 + 800,
    }));
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'garage' && this.garageRig) {
      if (!this.garageDragging) {
        this.garageAngle += dt * 0.28;
      }
      this.garageRig.root.rotation.y = this.garageAngle;
      const p = this.garageRig.root.position;
      const camPos = new THREE.Vector3(p.x + 1.2, p.y + 2.6, p.z + 8.6);
      this.camera.position.lerp(camPos, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(p.x, p.y + 1.15, p.z);
      if (Math.abs(this.currentFov - 50) > 0.1) {
        this.currentFov = THREE.MathUtils.damp(this.currentFov, 50, 6, dt);
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.phase === 'menu') {
      // Sweeping golden-hour drone camera overlooking Pokhara Lakeside & racing pack
      const angle = this.simTime * 0.12;
      const focus = this.racers[0]?.pos ?? new THREE.Vector3(0, 4, 120);
      _camGoal.set(
        focus.x + Math.sin(angle) * 28,
        focus.y + 14 + Math.sin(this.simTime * 0.3) * 3,
        focus.z + Math.cos(angle) * 28,
      );
      _camLook.set(focus.x, focus.y + 2.5, focus.z);
      this.camCurrentPos.lerp(_camGoal, 1 - Math.exp(-2.8 * dt));
      this.camCurrentLook.lerp(_camLook, 1 - Math.exp(-3.5 * dt));
      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camCurrentLook);
      return;
    }

    const player = this.getPlayerRacer();
    if (!player) return;

    const fx = Math.sin(player.heading);
    const fz = Math.cos(player.heading);
    const dist =
      this.settings.cameraMode === 'close' ? 7.8 : this.settings.cameraMode === 'wide' ? 14.2 : 10.6;
    const height =
      this.settings.cameraMode === 'close' ? 3.5 : this.settings.cameraMode === 'wide' ? 6.8 : 4.85;

    _camGoal.set(player.pos.x - fx * dist, player.pos.y + height, player.pos.z - fz * dist);
    _camLook.set(player.pos.x + fx * 6.5, player.pos.y + 1.65, player.pos.z + fz * 6.5);

    this.camCurrentPos.lerp(_camGoal, 1 - Math.exp(-9.5 * dt));
    this.camCurrentLook.lerp(_camLook, 1 - Math.exp(-12 * dt));

    // Apply subtle speed shake
    let sx = 0;
    let sy = 0;
    if (this.camShake > 0.01) {
      sx = (Math.random() - 0.5) * this.camShake;
      sy = (Math.random() - 0.5) * this.camShake;
      this.camShake = Math.max(0, this.camShake - dt * 1.6);
    }

    this.camera.position.set(this.camCurrentPos.x + sx, this.camCurrentPos.y + sy, this.camCurrentPos.z);
    this.camera.lookAt(this.camCurrentLook);

    // Subtle dynamic FOV punch during high speed / boost
    const targetFov =
      (this.settings.cameraMode === 'wide' ? 68 : 62) +
      THREE.MathUtils.clamp((player.speed - 24) / 36, 0, 1) * 7 +
      (player.boostTimer > 0 ? 8 : 0);
    if (Math.abs(this.currentFov - targetFov) > 0.15) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Keep shadow frustum centered around player for razor-sharp local shadows
    if (this.sunLight.castShadow) {
      this.sunLight.position.set(player.pos.x + 120, player.pos.y + 125, player.pos.z - 135);
      this.sunLight.target.position.copy(player.pos);
    }
  }

  private emitSnapshot(): void {
    const player = this.getPlayerRacer();
    const sorted = [...this.racers].sort((a, b) => b.totalProgress - a.totalProgress);
    const position = Math.max(1, sorted.findIndex((r) => r.isPlayer) + 1);
    const trackSpec = getTrackSpec(this.trackId);

    const incomingBee = player ? this.bees.some((b) => b.targetId === player.id) : false;

    this.onSnapshot({
      phase: this.phase,
      trackId: this.trackId,
      trackName: trackSpec.name,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      elapsedMs: this.raceElapsedMs,
      lap: player?.lap ?? 1,
      totalLaps: trackSpec.laps,
      position,
      totalRacers: this.racers.length,
      speedKmh: Math.round(Math.abs(player?.speed ?? 0) * 2.4),
      driftLevel: player?.driftLevel ?? 0,
      driftCharge: THREE.MathUtils.clamp((player?.driftCharge ?? 0) / 2.2, 0, 1),
      boostRemaining: THREE.MathUtils.clamp((player?.boostTimer ?? 0) / 2.2, 0, 1),
      isOffRoad: player?.onOffRoad ?? false,
      isAirborne: player?.airborne ?? false,
      wrongWay: player?.wrongWay ?? false,
      item: player?.item ?? null,
      itemRolling: (player?.itemRollTimer ?? 0) > 0,
      shieldActive: (player?.shieldTimer ?? 0) > 0,
      chiyaActive: (player?.chiyaTimer ?? 0) > 0,
      hitStun: player?.hitStunTimer ?? 0,
      lapBanner: this.lapBanner,
      toastText: this.toastText,
      incomingBee,
      minimapRacers: this.racers.map((r) => ({
        id: r.id,
        x: r.pos.x,
        z: r.pos.z,
        color: r.customization.bodyColor,
        isPlayer: r.isPlayer,
        heading: r.heading,
      })),
      results: this.phase === 'finished' ? this.buildResults() : [],
      bestLapMs: player?.bestLapMs ?? null,
      newRecord: this.newRecordFlag,
      cameraMode: this.settings.cameraMode,
      muted: this.settings.muted,
    });
  }

  public getMinimapPaths(): {
    mainPath: { x: number; z: number }[];
    shortcuts: { x: number; z: number }[][];
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  } {
    return {
      mainPath: this.track.samples.filter((_, i) => i % 2 === 0).map((s) => ({ x: s.position.x, z: s.position.z })),
      shortcuts: this.track.shortcuts.map((sc) =>
        sc.samples.filter((_, i) => i % 2 === 0).map((p) => ({ x: p.x, z: p.z })),
      ),
      bounds: this.track.bounds,
    };
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.accumulator += dt;
    while (this.accumulator >= FIXED_DT) {
      this.stepPhysics(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.065) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }

    this.scheduleNext();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.input.detach();
    this.audio.dispose();
    this.clearDynamicEntities();
    this.clearGarageShowcase();
    this.racers.forEach((r) => r.rig.dispose());
    this.env?.dispose();
    this.particles.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
