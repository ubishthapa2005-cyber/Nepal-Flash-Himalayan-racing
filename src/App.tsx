import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatRaceTime } from './components/format';
import { GaragePanel } from './components/GaragePanel';
import { MainMenu, MenuModal } from './components/MainMenu';
import {
  CreditsModal,
  PauseModal,
  ResultsModal,
  SettingsModal,
  TrackSelectModal,
} from './components/Modals';
import { RaceHud } from './components/RaceHud';
import { NepalRushEngine } from './game/engine';
import {
  createDefaultSaveData,
  loadSaveData,
  persistSaveData,
  updateTrackRecord,
} from './game/storage';
import {
  GameSettings,
  RaceSnapshot,
  SaveData,
  TouchInputState,
  TrackId,
  VehicleCustomization,
  VehicleId,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NepalRushEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  const [snapshot, setSnapshot] = useState<RaceSnapshot | null>(null);
  const [menuModal, setMenuModal] = useState<MenuModal>('none');
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);
  const [garageInitialTab, setGarageInitialTab] = useState<'vehicles' | 'customize'>('vehicles');
  const [minimapData, setMinimapData] = useState<{
    mainPath: { x: number; z: number }[];
    shortcuts: { x: number; z: number }[][];
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  }>({
    mainPath: [],
    shortcuts: [],
    bounds: { minX: -200, maxX: 200, minZ: -150, maxZ: 150 },
  });

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }, []);

  const showTouchControls =
    saveData.settings.touchControls === 'on' ||
    (saveData.settings.touchControls === 'auto' && isTouchDevice);

  // Initialize decoupled Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = saveRef.current;
    const engine = new NepalRushEngine(
      container,
      initial.selectedTrack,
      initial.selectedVehicle,
      initial.customization[initial.selectedVehicle],
      initial.settings,
      (snap) => {
        setSnapshot(snap);
      },
      (results, bestLapMs, raceTimeMs) => {
        const won = results[0]?.isPlayer ?? false;
        const { updated, isNewRecord } = updateTrackRecord(
          saveRef.current,
          engineRef.current ? saveRef.current.selectedTrack : initial.selectedTrack,
          raceTimeMs,
          bestLapMs,
          won,
        );
        setSaveData(updated);
        engineRef.current?.setNewRecordFlag(isNewRecord);
      },
    );
    engineRef.current = engine;
    setMinimapData(engine.getMinimapPaths());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  const handlePlay = useCallback(() => {
    setMenuModal('none');
    engineRef.current?.startRace(false);
  }, []);

  const handleQuickRace = useCallback(() => {
    setMenuModal('none');
    engineRef.current?.startRace(true);
  }, []);

  const handleSelectVehicle = useCallback(
    (id: VehicleId) => {
      updateSave((prev) => {
        const next = { ...prev, selectedVehicle: id };
        engineRef.current?.selectVehicleAndCustomization(id, next.customization[id]);
        return next;
      });
    },
    [updateSave],
  );

  const handleUpdateCustomization = useCallback(
    (id: VehicleId, cust: VehicleCustomization) => {
      updateSave((prev) => {
        const next = {
          ...prev,
          selectedVehicle: id,
          customization: { ...prev.customization, [id]: cust },
        };
        engineRef.current?.selectVehicleAndCustomization(id, cust);
        return next;
      });
    },
    [updateSave],
  );

  const handleSelectTrack = useCallback(
    (id: TrackId) => {
      updateSave((prev) => ({ ...prev, selectedTrack: id }));
      engineRef.current?.selectTrack(id);
      if (engineRef.current) {
        setMinimapData(engineRef.current.getMinimapPaths());
      }
    },
    [updateSave],
  );

  const handleUpdateSettings = useCallback(
    (next: GameSettings) => {
      updateSave((prev) => ({ ...prev, settings: next }));
      engineRef.current?.updateSettings(next);
    },
    [updateSave],
  );

  const handleToggleMute = useCallback(() => {
    handleUpdateSettings({
      ...saveRef.current.settings,
      muted: !saveRef.current.settings.muted,
    });
  }, [handleUpdateSettings]);

  const handleDismissTutorial = useCallback(() => {
    handleUpdateSettings({
      ...saveRef.current.settings,
      tutorialDismissed: true,
    });
  }, [handleUpdateSettings]);

  const handleResetProgress = useCallback(() => {
    const fresh = createDefaultSaveData();
    persistSaveData(fresh);
    setSaveData(fresh);
    engineRef.current?.updateSettings(fresh.settings);
    engineRef.current?.selectTrack(fresh.selectedTrack);
    engineRef.current?.selectVehicleAndCustomization(
      fresh.selectedVehicle,
      fresh.customization[fresh.selectedVehicle],
    );
    if (engineRef.current) {
      setMinimapData(engineRef.current.getMinimapPaths());
    }
  }, []);

  const handleTouchChange = useCallback((state: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(state);
  }, []);

  const phase = snapshot?.phase ?? 'menu';
  const bestTimeLabel = formatRaceTime(saveData.records[saveData.selectedTrack]?.bestRaceMs ?? null);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Main Menu */}
      {phase === 'menu' && (
        <MainMenu
          selectedTrack={saveData.selectedTrack}
          selectedVehicle={saveData.selectedVehicle}
          bestTimeLabel={bestTimeLabel}
          onPlay={handlePlay}
          onQuickRace={handleQuickRace}
          onOpenGarage={() => {
            setGarageInitialTab('vehicles');
            engineRef.current?.setPhase('garage');
          }}
          onOpenCustomize={() => {
            setGarageInitialTab('customize');
            engineRef.current?.setPhase('garage');
          }}
          onOpenTracks={() => setMenuModal('tracks')}
          onOpenSettings={() => setMenuModal('settings')}
          onOpenCredits={() => setMenuModal('credits')}
        />
      )}

      {/* Garage & Customization */}
      {phase === 'garage' && (
        <GaragePanel
          initialTab={garageInitialTab}
          selectedVehicle={saveData.selectedVehicle}
          customization={saveData.customization}
          onSelectVehicle={handleSelectVehicle}
          onUpdateCustomization={handleUpdateCustomization}
          onBack={() => engineRef.current?.setPhase('menu')}
          onRace={handlePlay}
        />
      )}

      {/* Active Race HUD */}
      {snapshot && (phase === 'countdown' || phase === 'racing') && (
        <RaceHud
          snapshot={snapshot}
          minimap={minimapData}
          showTouchControls={showTouchControls}
          showTutorial={!saveData.settings.tutorialDismissed}
          onDismissTutorial={handleDismissTutorial}
          onPause={() => engineRef.current?.togglePause()}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleMute={handleToggleMute}
          onTouchChange={handleTouchChange}
        />
      )}

      {/* Pause Overlay */}
      {phase === 'paused' && !pauseSettingsOpen && (
        <PauseModal
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.startRace(false)}
          onSettings={() => setPauseSettingsOpen(true)}
          onMenu={() => engineRef.current?.setPhase('menu')}
        />
      )}

      {phase === 'paused' && pauseSettingsOpen && (
        <SettingsModal
          settings={saveData.settings}
          onChange={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setPauseSettingsOpen(false)}
        />
      )}

      {/* Race Results */}
      {snapshot && phase === 'finished' && (
        <ResultsModal
          trackName={snapshot.trackName}
          results={snapshot.results}
          bestLapMs={snapshot.bestLapMs}
          newRecord={snapshot.newRecord}
          onRestart={() => engineRef.current?.startRace(false)}
          onMenu={() => engineRef.current?.setPhase('menu')}
          onGarage={() => {
            setGarageInitialTab('vehicles');
            engineRef.current?.setPhase('garage');
          }}
        />
      )}

      {/* Menu Sub-modals */}
      {phase === 'menu' && menuModal === 'tracks' && (
        <TrackSelectModal
          selectedTrack={saveData.selectedTrack}
          records={saveData.records}
          onSelect={handleSelectTrack}
          onClose={() => setMenuModal('none')}
          onPlay={handlePlay}
        />
      )}

      {phase === 'menu' && menuModal === 'settings' && (
        <SettingsModal
          settings={saveData.settings}
          onChange={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setMenuModal('none')}
        />
      )}

      {phase === 'menu' && menuModal === 'credits' && (
        <CreditsModal onClose={() => setMenuModal('none')} />
      )}
    </div>
  );
}
