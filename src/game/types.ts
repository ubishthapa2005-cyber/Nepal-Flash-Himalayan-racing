export type VehicleId =
  | 'mustang-jeep'
  | 'patan-hatch'
  | 'annapurna-suv'
  | 'lumbini-ev'
  | 'bhimsen-micro'
  | 'surya-tempo';

export type TrackId = 'pokhara-gp' | 'sarangkot-ridge';

export type PowerUpType = 'shield' | 'chiya' | 'lapsi' | 'bee';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type CameraMode = 'chase' | 'close' | 'wide';

export type GamePhase =
  | 'menu'
  | 'garage'
  | 'countdown'
  | 'racing'
  | 'paused'
  | 'finished';

export type RoofAccessory = 'none' | 'rack' | 'lightbar' | 'flags';
export type WheelStyle = 'classic' | 'rally' | 'gold' | 'aero';

export interface VehicleCustomization {
  bodyColor: string;
  accentColor: string;
  roofAccessory: RoofAccessory;
  wheelStyle: WheelStyle;
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  category: string;
  description: string;
  defaultColor: string;
  defaultAccent: string;
  defaultRoof: RoofAccessory;
  defaultWheels: WheelStyle;
  /** Display stats (1..10) */
  stats: {
    speed: number;
    acceleration: number;
    handling: number;
    offroad: number;
    weight: number;
  };
  /** Physics parameters derived cleanly */
  physics: {
    maxSpeed: number; // m/s (arcade scale)
    accel: number; // m/s^2
    brake: number; // m/s^2
    turnRate: number; // rad/s
    grip: number; // lateral grip factor
    driftGrip: number; // lateral grip while drifting
    offroadPenalty: number; // multiplier on max speed (closer to 1 = better)
    mass: number; // collision momentum weight
    radius: number; // collision bounding radius
    width: number;
    length: number;
    isThreeWheeler?: boolean;
  };
}

export interface TrackSpec {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: 'Moderate' | 'Challenging';
  laps: number;
  lengthLabel: string;
  elevationLabel: string;
  shortcuts: number;
  description: string;
}

export interface PowerUpSpec {
  id: PowerUpType;
  name: string;
  shortLabel: string;
  description: string;
  color: string;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  muted: boolean;
  cameraMode: CameraMode;
  touchControls: 'auto' | 'on' | 'off';
  tutorialDismissed: boolean;
}

export interface TrackRecord {
  bestRaceMs: number | null;
  bestLapMs: number | null;
  wins: number;
}

export interface SaveData {
  selectedVehicle: VehicleId;
  selectedTrack: TrackId;
  customization: Record<VehicleId, VehicleCustomization>;
  settings: GameSettings;
  records: Record<TrackId, TrackRecord>;
  totalRaces: number;
}

export interface MinimapRacer {
  id: string;
  x: number;
  z: number;
  color: string;
  isPlayer: boolean;
  heading: number;
}

export interface RaceResultEntry {
  id: string;
  name: string;
  vehicleName: string;
  color: string;
  isPlayer: boolean;
  position: number;
  finishTimeMs: number | null;
  bestLapMs: number | null;
  gapMs: number;
}

export interface RaceSnapshot {
  phase: GamePhase;
  trackId: TrackId;
  trackName: string;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  elapsedMs: number;
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  speedKmh: number;
  driftLevel: 0 | 1 | 2 | 3;
  driftCharge: number; // 0..1
  boostRemaining: number; // 0..1
  isOffRoad: boolean;
  isAirborne: boolean;
  wrongWay: boolean;
  item: PowerUpType | null;
  itemRolling: boolean;
  shieldActive: boolean;
  chiyaActive: boolean;
  hitStun: number; // 0..1
  lapBanner: string | null;
  toastText: string | null;
  incomingBee: boolean;
  minimapRacers: MinimapRacer[];
  results: RaceResultEntry[];
  bestLapMs: number | null;
  newRecord: boolean;
  cameraMode: CameraMode;
  muted: boolean;
}

export interface TouchInputState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  drift: boolean;
  item: boolean;
}

export const VEHICLE_SPECS: VehicleSpec[] = [
  {
    id: 'mustang-jeep',
    name: 'Mustang 4x4',
    category: 'Mountain Jeep',
    description: 'High-clearance trail veteran built for dirt shortcuts and crisp hairpins.',
    defaultColor: '#d97706',
    defaultAccent: '#fef3c7',
    defaultRoof: 'rack',
    defaultWheels: 'rally',
    stats: { speed: 7, acceleration: 7, handling: 8, offroad: 10, weight: 7 },
    physics: {
      maxSpeed: 55,
      accel: 29,
      brake: 38,
      turnRate: 2.35,
      grip: 7.4,
      driftGrip: 2.5,
      offroadPenalty: 0.94,
      mass: 1.35,
      radius: 1.65,
      width: 1.95,
      length: 3.9,
    },
  },
  {
    id: 'patan-hatch',
    name: 'Patan GT',
    category: 'City Hatchback',
    description: 'Nimble street runner with balanced speed and snappy corner transitions.',
    defaultColor: '#dc2626',
    defaultAccent: '#f8fafc',
    defaultRoof: 'none',
    defaultWheels: 'classic',
    stats: { speed: 8, acceleration: 8, handling: 9, offroad: 6, weight: 5 },
    physics: {
      maxSpeed: 56.5,
      accel: 31,
      brake: 42,
      turnRate: 2.5,
      grip: 7.9,
      driftGrip: 2.4,
      offroadPenalty: 0.78,
      mass: 1.0,
      radius: 1.5,
      width: 1.82,
      length: 3.65,
    },
  },
  {
    id: 'annapurna-suv',
    name: 'Annapurna X',
    category: 'Himalayan SUV',
    description: 'Planted wide-body cruiser with relentless top-end poise and acceleration.',
    defaultColor: '#0284c7',
    defaultAccent: '#e0f2fe',
    defaultRoof: 'lightbar',
    defaultWheels: 'gold',
    stats: { speed: 9, acceleration: 8, handling: 7, offroad: 8, weight: 8 },
    physics: {
      maxSpeed: 58,
      accel: 30,
      brake: 40,
      turnRate: 2.15,
      grip: 7.6,
      driftGrip: 2.6,
      offroadPenalty: 0.87,
      mass: 1.55,
      radius: 1.75,
      width: 2.08,
      length: 4.25,
    },
  },
  {
    id: 'lumbini-ev',
    name: 'Lumbini Volt',
    category: 'Electric Taxi',
    description: 'Instant electric torque off the line with feather-light urban steering.',
    defaultColor: '#059669',
    defaultAccent: '#facc15',
    defaultRoof: 'flags',
    defaultWheels: 'aero',
    stats: { speed: 8, acceleration: 10, handling: 9, offroad: 5, weight: 4 },
    physics: {
      maxSpeed: 56,
      accel: 35,
      brake: 43,
      turnRate: 2.58,
      grip: 8.1,
      driftGrip: 2.35,
      offroadPenalty: 0.75,
      mass: 0.95,
      radius: 1.52,
      width: 1.85,
      length: 3.85,
    },
  },
  {
    id: 'bhimsen-micro',
    name: 'Bhimsen Micro',
    category: 'Nepal Microbus',
    description: 'Heavyweight highway bruiser that shrugs off bumps and owns the straights.',
    defaultColor: '#e2e8f0',
    defaultAccent: '#b91c1c',
    defaultRoof: 'rack',
    defaultWheels: 'classic',
    stats: { speed: 9, acceleration: 6, handling: 6, offroad: 7, weight: 10 },
    physics: {
      maxSpeed: 58.5,
      accel: 26,
      brake: 35,
      turnRate: 1.98,
      grip: 7.0,
      driftGrip: 2.65,
      offroadPenalty: 0.82,
      mass: 2.0,
      radius: 1.92,
      width: 2.1,
      length: 4.65,
    },
  },
  {
    id: 'surya-tempo',
    name: 'Surya Tempo',
    category: 'Three-Wheeler Tempo',
    description: 'Iconic three-wheeled wildcard with ultra-tight pivot drifts and agile jumps.',
    defaultColor: '#2563eb',
    defaultAccent: '#fbbf24',
    defaultRoof: 'flags',
    defaultWheels: 'gold',
    stats: { speed: 7, acceleration: 9, handling: 10, offroad: 7, weight: 3 },
    physics: {
      maxSpeed: 54.5,
      accel: 33.5,
      brake: 40,
      turnRate: 2.85,
      grip: 7.5,
      driftGrip: 2.15,
      offroadPenalty: 0.84,
      mass: 0.72,
      radius: 1.38,
      width: 1.58,
      length: 3.25,
      isThreeWheeler: true,
    },
  },
];

export const TRACK_SPECS: TrackSpec[] = [
  {
    id: 'pokhara-gp',
    name: 'Pokhara Lakeside Grand Prix',
    subtitle: 'Phewa Lake & Temple Valley',
    difficulty: 'Moderate',
    laps: 3,
    lengthLabel: '1.6 km',
    elevationLabel: '82m climb',
    shortcuts: 2,
    description:
      'Sweep beside turquoise Phewa Lake, climb past terraced rice paddies and pagoda viewpoints, then dive across the suspension bridge with two dirt shortcuts.',
  },
  {
    id: 'sarangkot-ridge',
    name: 'Sarangkot Ridge Switchbacks',
    subtitle: 'High-Altitude Himalayan Pass',
    difficulty: 'Challenging',
    laps: 3,
    lengthLabel: '1.8 km',
    elevationLabel: '145m climb',
    shortcuts: 2,
    description:
      'Carve dramatic hilltop switchbacks under prayer-flag arches overlooking the Machhapuchhre skyline, with cliffside boost pads and high-speed ridge jumps.',
  },
];

export const POWERUP_SPECS: Record<PowerUpType, PowerUpSpec> = {
  shield: {
    id: 'shield',
    name: 'Himalayan Shield',
    shortLabel: 'Shield',
    description: 'Protective alpine bubble blocks bees, traps, and bumps.',
    color: '#38bdf8',
  },
  chiya: {
    id: 'chiya',
    name: 'Turbo Chiya',
    shortLabel: 'Turbo Chiya',
    description: 'Spiced speed surge with instant top-end acceleration.',
    color: '#f59e0b',
  },
  lapsi: {
    id: 'lapsi',
    name: 'Sticky Lapsi',
    shortLabel: 'Sticky Lapsi',
    description: 'Drops a tangy sticky trap behind you to spin out pursuers.',
    color: '#c084fc',
  },
  bee: {
    id: 'bee',
    name: 'Honeybee Chase',
    shortLabel: 'Honeybee',
    description: 'Launches a homing wild cliff bee at the racer ahead.',
    color: '#facc15',
  },
};

export const PAINT_SWATCHES = [
  { name: 'Saffron Gold', hex: '#d97706' },
  { name: 'Crimson Flag', hex: '#dc2626' },
  { name: 'Phewa Cyan', hex: '#0284c7' },
  { name: 'Rhododendron', hex: '#be123c' },
  { name: 'Emerald Valley', hex: '#059669' },
  { name: 'Glacier White', hex: '#e2e8f0' },
  { name: 'Royal Indigo', hex: '#4338ca' },
  { name: 'Mustang Slate', hex: '#334155' },
  { name: 'Marigold', hex: '#eab308' },
  { name: 'Pine Forest', hex: '#166534' },
];

export const ACCENT_SWATCHES = [
  { name: 'Snow Cream', hex: '#f8fafc' },
  { name: 'Sunburst', hex: '#facc15' },
  { name: 'Nepal Red', hex: '#b91c1c' },
  { name: 'Alpine Sky', hex: '#38bdf8' },
  { name: 'Obsidian', hex: '#0f172a' },
  { name: 'Copper', hex: '#f97316' },
];

export function getVehicleSpec(id: VehicleId): VehicleSpec {
  return VEHICLE_SPECS.find((v) => v.id === id) ?? VEHICLE_SPECS[0];
}

export function getTrackSpec(id: TrackId): TrackSpec {
  return TRACK_SPECS.find((t) => t.id === id) ?? TRACK_SPECS[0];
}

export const AI_DRIVERS = [
  { name: 'Bikram', vehicleId: 'patan-hatch' as VehicleId, skill: 0.96 },
  { name: 'Sita', vehicleId: 'lumbini-ev' as VehicleId, skill: 0.93 },
  { name: 'Pasang', vehicleId: 'mustang-jeep' as VehicleId, skill: 0.91 },
  { name: 'Aarati', vehicleId: 'annapurna-suv' as VehicleId, skill: 0.99 },
  { name: 'Kiran', vehicleId: 'bhimsen-micro' as VehicleId, skill: 0.88 },
];
