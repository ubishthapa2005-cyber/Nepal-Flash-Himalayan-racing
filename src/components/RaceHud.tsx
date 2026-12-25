import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Droplets,
  Pause,
  Shield,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  POWERUP_SPECS,
  PowerUpType,
  RaceSnapshot,
  TouchInputState,
} from '../game/types';
import { formatOrdinal, formatRaceTime } from './format';

interface RaceHudProps {
  snapshot: RaceSnapshot;
  minimap: {
    mainPath: { x: number; z: number }[];
    shortcuts: { x: number; z: number }[][];
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  };
  showTouchControls: boolean;
  showTutorial: boolean;
  onDismissTutorial: () => void;
  onPause: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onTouchChange: (state: Partial<TouchInputState>) => void;
}

function PowerUpGlyph({ type }: { type: PowerUpType }) {
  if (type === 'shield') return <Shield className="w-7 h-7 text-sky-300" />;
  if (type === 'chiya') return <Coffee className="w-7 h-7 text-amber-300" />;
  if (type === 'lapsi') return <Droplets className="w-7 h-7 text-purple-300" />;
  // Honeybee icon
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <ellipse cx="14" cy="15" rx="7" ry="5.5" fill="#facc15" />
      <rect x="10" y="10" width="2.2" height="10" fill="#0f172a" />
      <rect x="15" y="10" width="2.2" height="10" fill="#0f172a" />
      <ellipse cx="11" cy="8.5" rx="4.5" ry="2.8" fill="#f8fafc" fillOpacity="0.85" />
      <ellipse cx="17" cy="8.5" rx="4.5" ry="2.8" fill="#f8fafc" fillOpacity="0.85" />
    </svg>
  );
}

export function RaceHud({
  snapshot,
  minimap,
  showTouchControls,
  showTutorial,
  onDismissTutorial,
  onPause,
  onCycleCamera,
  onToggleMute,
  onTouchChange,
}: RaceHudProps) {
  const { bounds, mainPath, shortcuts } = minimap;
  const pad = 28;
  const spanX = Math.max(10, bounds.maxX - bounds.minX + pad * 2);
  const spanZ = Math.max(10, bounds.maxZ - bounds.minZ + pad * 2);
  const mapW = 148;
  const mapH = 112;
  const toMap = (x: number, z: number) => {
    const mx = ((x - bounds.minX + pad) / spanX) * mapW;
    const my = ((z - bounds.minZ + pad) / spanZ) * mapH;
    return [mx, my] as const;
  };
  const mainPoly = mainPath.map((p) => toMap(p.x, p.z).join(',')).join(' ');
  const driftColor =
    snapshot.driftLevel === 3
      ? '#facc15'
      : snapshot.driftLevel === 2
        ? '#f97316'
        : snapshot.driftLevel === 1
          ? '#38bdf8'
          : '#94a3b8';

  const powerInfo = snapshot.item ? POWERUP_SPECS[snapshot.item] : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Bar: Position & Lap on left, Timer & utility actions on right */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-baseline gap-4 px-4 py-2.5 rounded-lg bg-slate-950/78 border border-white/12">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-4xl font-bold leading-none text-amber-400 tabular-nums">
              {formatOrdinal(snapshot.position)}
            </span>
            <span className="text-xs font-medium text-slate-400 tabular-nums">
              /{snapshot.totalRacers}
            </span>
          </div>
          <span className="text-slate-600" aria-hidden="true">|</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs font-medium text-slate-400">Lap</span>
            <span className="font-display text-2xl font-bold leading-none text-white tabular-nums">
              {snapshot.lap}/{snapshot.totalLaps}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-4 py-2.5 rounded-lg bg-slate-950/78 border border-white/12 font-display text-xl font-semibold text-white tabular-nums">
            {formatRaceTime(snapshot.elapsedMs)}
          </div>
          <button
            onClick={onCycleCamera}
            title={`Camera: ${snapshot.cameraMode} (C)`}
            className="pointer-events-auto p-2.5 rounded-lg bg-slate-950/78 hover:bg-slate-800 border border-white/12 text-slate-200 transition-colors cursor-pointer"
          >
            <Camera className="w-5 h-5" />
          </button>
          <button
            onClick={onToggleMute}
            title="Toggle audio"
            className="pointer-events-auto p-2.5 rounded-lg bg-slate-950/78 hover:bg-slate-800 border border-white/12 text-slate-200 transition-colors cursor-pointer"
          >
            {snapshot.muted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5" />}
          </button>
          <button
            onClick={onPause}
            title="Pause (Esc)"
            className="pointer-events-auto p-2.5 rounded-lg bg-slate-950/78 hover:bg-slate-800 border border-white/12 text-slate-200 transition-colors cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center Transient Callouts (Countdown, Lap Banner, Wrong Way, Toast, Bee warning) */}
      <div className="flex flex-col items-center justify-center gap-2 my-auto">
        {snapshot.phase === 'countdown' && snapshot.countdownValue > 0 && (
          <div className="font-display text-8xl sm:text-9xl font-bold text-amber-400 drop-shadow-[0_6px_18px_rgba(0,0,0,0.8)] tabular-nums">
            {snapshot.countdownValue}
          </div>
        )}

        {snapshot.lapBanner && (
          <div className="px-6 py-2 rounded-lg bg-slate-950/80 border border-amber-400/50 font-display text-3xl sm:text-5xl font-bold tracking-wider text-amber-300">
            {snapshot.lapBanner}
          </div>
        )}

        {snapshot.wrongWay && (
          <div className="px-5 py-2 rounded-lg bg-rose-600/90 border border-rose-300/60 font-display text-xl font-bold tracking-wider text-white">
            Wrong Way
          </div>
        )}

        {snapshot.incomingBee && !snapshot.wrongWay && (
          <div className="px-4 py-1.5 rounded-lg bg-amber-500/90 text-slate-950 font-display text-sm font-bold tracking-wide">
            Incoming Honeybee
          </div>
        )}

        {snapshot.toastText && (
          <div className="px-4 py-1.5 rounded-lg bg-slate-950/80 border border-white/15 text-sm font-semibold text-white">
            {snapshot.toastText}
          </div>
        )}
      </div>

      {/* Bottom Row: Minimap left, Tutorial hint center, Item + Speedometer right */}
      <div className="flex flex-col gap-3">
        {showTutorial && snapshot.phase === 'racing' && !showTouchControls && (
          <div className="self-center pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-lg bg-slate-950/82 border border-white/12 text-xs text-slate-200">
            <span>WASD / Arrows drive</span>
            <span className="text-slate-600">·</span>
            <span>Shift drift boost</span>
            <span className="text-slate-600">·</span>
            <span>Space item</span>
            <span className="text-slate-600">·</span>
            <span>R reset</span>
            <button
              onClick={onDismissTutorial}
              aria-label="Dismiss controls hint"
              className="ml-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {showTouchControls ? (
          /* Landscape mobile touch controls */
          <div className="flex items-end justify-between w-full gap-4">
            <div className="flex items-center gap-2.5">
              <button
                onPointerDown={() => onTouchChange({ left: true })}
                onPointerUp={() => onTouchChange({ left: false })}
                onPointerLeave={() => onTouchChange({ left: false })}
                onPointerCancel={() => onTouchChange({ left: false })}
                className="pointer-events-auto w-16 h-16 rounded-xl bg-slate-950/75 border border-white/20 flex items-center justify-center text-white active:bg-amber-500/80 active:text-slate-950"
              >
                <ChevronLeft className="w-8 h-8" />
              </button>
              <button
                onPointerDown={() => onTouchChange({ right: true })}
                onPointerUp={() => onTouchChange({ right: false })}
                onPointerLeave={() => onTouchChange({ right: false })}
                onPointerCancel={() => onTouchChange({ right: false })}
                className="pointer-events-auto w-16 h-16 rounded-xl bg-slate-950/75 border border-white/20 flex items-center justify-center text-white active:bg-amber-500/80 active:text-slate-950"
              >
                <ChevronRight className="w-8 h-8" />
              </button>
            </div>

            <div className="flex items-end gap-3">
              <div className="px-3 py-1.5 rounded-lg bg-slate-950/75 border border-white/12 font-display text-2xl font-bold text-white tabular-nums">
                {snapshot.speedKmh} <span className="text-[10px] font-sans text-slate-400">KM/H</span>
              </div>
              <button
                onPointerDown={() => onTouchChange({ item: true })}
                onPointerUp={() => onTouchChange({ item: false })}
                onPointerLeave={() => onTouchChange({ item: false })}
                className="pointer-events-auto w-14 h-14 rounded-xl bg-slate-950/80 border border-amber-400/50 flex items-center justify-center text-white"
              >
                {snapshot.item ? <PowerUpGlyph type={snapshot.item} /> : <span className="text-[10px] font-semibold text-slate-400">Item</span>}
              </button>
              <button
                onPointerDown={() => onTouchChange({ drift: true })}
                onPointerUp={() => onTouchChange({ drift: false })}
                onPointerLeave={() => onTouchChange({ drift: false })}
                className="pointer-events-auto w-16 h-14 rounded-xl bg-sky-600/80 border border-sky-300/40 font-display text-xs font-bold text-white"
              >
                Drift
              </button>
              <button
                onPointerDown={() => onTouchChange({ brake: true })}
                onPointerUp={() => onTouchChange({ brake: false })}
                onPointerLeave={() => onTouchChange({ brake: false })}
                className="pointer-events-auto w-14 h-14 rounded-xl bg-rose-700/80 border border-rose-300/40 font-display text-xs font-bold text-white"
              >
                Brk
              </button>
              <button
                onPointerDown={() => onTouchChange({ accelerate: true })}
                onPointerUp={() => onTouchChange({ accelerate: false })}
                onPointerLeave={() => onTouchChange({ accelerate: false })}
                className="pointer-events-auto w-16 h-20 rounded-xl bg-amber-500/90 border border-amber-200/50 font-display text-sm font-bold text-slate-950"
              >
                Gas
              </button>
            </div>
          </div>
        ) : (
          /* Desktop HUD bottom bar */
          <div className="flex items-end justify-between gap-4">
            {/* Live Track Mini-map */}
            <div className="p-2.5 rounded-lg bg-slate-950/78 border border-white/12">
              <svg width={mapW} height={mapH} viewBox={`0 0 ${mapW} ${mapH}`} aria-label="Track mini-map">
                {shortcuts.map((sc, i) => (
                  <polyline
                    key={i}
                    points={sc.map((p) => toMap(p.x, p.z).join(',')).join(' ')}
                    fill="none"
                    stroke="#b45309"
                    strokeWidth="2.5"
                    strokeDasharray="3 3"
                  />
                ))}
                <polygon
                  points={mainPoly}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="5"
                  strokeLinejoin="round"
                  strokeOpacity="0.65"
                />
                {snapshot.minimapRacers.map((mr) => {
                  const [mx, my] = toMap(mr.x, mr.z);
                  return (
                    <circle
                      key={mr.id}
                      cx={mx}
                      cy={my}
                      r={mr.isPlayer ? 5 : 3.5}
                      fill={mr.isPlayer ? '#f59e0b' : mr.color}
                      stroke={mr.isPlayer ? '#ffffff' : '#0f172a'}
                      strokeWidth={mr.isPlayer ? 1.8 : 1}
                    />
                  );
                })}
              </svg>
            </div>

            {/* Right cluster: Active Item Slot + Speedometer & Drift/Boost Bars */}
            <div className="flex items-end gap-3">
              {/* Power-up Item Slot */}
              <div className="w-20 h-20 rounded-lg bg-slate-950/82 border border-white/15 flex flex-col items-center justify-center relative">
                {powerInfo ? (
                  <>
                    <PowerUpGlyph type={powerInfo.id} />
                    <span className="text-[10px] font-semibold text-slate-200 mt-1 truncate max-w-[72px]">
                      {snapshot.itemRolling ? 'Picking...' : powerInfo.shortLabel}
                    </span>
                    <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded bg-slate-800 border border-white/20 text-[9px] font-bold text-amber-300">
                      SPACE
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] font-medium text-slate-500">No Item</span>
                )}
              </div>

              {/* Speedometer + Drift / Boost Gauge */}
              <div className="min-w-[168px] px-4 py-3 rounded-lg bg-slate-950/82 border border-white/12 flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-4xl font-bold leading-none text-white tabular-nums">
                    {snapshot.speedKmh}
                  </span>
                  <span className="text-xs font-medium text-slate-400">KM/H</span>
                </div>

                {/* Drift charge / Boost bar */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10px] font-medium text-slate-400">
                    <span>{snapshot.boostRemaining > 0.02 ? 'Boost' : snapshot.driftLevel > 0 ? `Drift Tier ${snapshot.driftLevel}` : 'Drift'}</span>
                    {snapshot.isOffRoad && <span className="text-amber-400">Off-road</span>}
                    {snapshot.isAirborne && <span className="text-sky-400">Airborne</span>}
                  </div>
                  <div className="w-full h-2 rounded-sm bg-slate-800 overflow-hidden">
                    <div
                      className="h-full transition-[width] duration-75"
                      style={{
                        width: `${Math.round(
                          (snapshot.boostRemaining > 0.02 ? snapshot.boostRemaining : snapshot.driftCharge) * 100,
                        )}%`,
                        backgroundColor:
                          snapshot.boostRemaining > 0.02
                            ? snapshot.chiyaActive
                              ? '#f59e0b'
                              : '#38bdf8'
                            : driftColor,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
