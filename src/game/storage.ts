import {
  SaveData,
  TrackId,
  VEHICLE_SPECS,
  VehicleCustomization,
  VehicleId,
} from './types';

const STORAGE_KEY = 'nepal_rush_save_v1';

function buildDefaultCustomization(): Record<VehicleId, VehicleCustomization> {
  const map = {} as Record<VehicleId, VehicleCustomization>;
  for (const spec of VEHICLE_SPECS) {
    map[spec.id] = {
      bodyColor: spec.defaultColor,
      accentColor: spec.defaultAccent,
      roofAccessory: spec.defaultRoof,
      wheelStyle: spec.defaultWheels,
    };
  }
  return map;
}

export function createDefaultSaveData(): SaveData {
  return {
    selectedVehicle: 'mustang-jeep',
    selectedTrack: 'pokhara-gp',
    customization: buildDefaultCustomization(),
    settings: {
      graphics: 'high',
      sfxVolume: 0.7,
      musicEnabled: true,
      muted: false,
      cameraMode: 'chase',
      touchControls: 'auto',
      tutorialDismissed: false,
    },
    records: {
      'pokhara-gp': { bestRaceMs: null, bestLapMs: null, wins: 0 },
      'sarangkot-ridge': { bestRaceMs: null, bestLapMs: null, wins: 0 },
    },
    totalRaces: 0,
  };
}

export function loadSaveData(): SaveData {
  const defaults = createDefaultSaveData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...defaults,
      ...parsed,
      customization: {
        ...defaults.customization,
        ...(parsed.customization ?? {}),
      },
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
      records: {
        ...defaults.records,
        ...(parsed.records ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function updateTrackRecord(
  data: SaveData,
  trackId: TrackId,
  raceTimeMs: number,
  bestLapMs: number | null,
  won: boolean,
): { updated: SaveData; isNewRecord: boolean } {
  const prev = data.records[trackId] ?? {
    bestRaceMs: null,
    bestLapMs: null,
    wins: 0,
  };
  const isNewRace = prev.bestRaceMs === null || raceTimeMs < prev.bestRaceMs;
  const isNewLap =
    bestLapMs !== null &&
    (prev.bestLapMs === null || bestLapMs < prev.bestLapMs);

  const updated: SaveData = {
    ...data,
    totalRaces: data.totalRaces + 1,
    records: {
      ...data.records,
      [trackId]: {
        bestRaceMs: isNewRace ? raceTimeMs : prev.bestRaceMs,
        bestLapMs: isNewLap ? bestLapMs : prev.bestLapMs,
        wins: prev.wins + (won ? 1 : 0),
      },
    },
  };
  persistSaveData(updated);
  return { updated, isNewRecord: isNewRace };
}
