import { Check, Home, Play, RotateCcw, Trophy, X } from 'lucide-react';
import {
  CameraMode,
  GameSettings,
  GraphicsQuality,
  RaceResultEntry,
  TRACK_SPECS,
  TrackId,
  TrackRecord,
} from '../game/types';
import { formatOrdinal, formatRaceTime } from './format';

export function TrackSelectModal({
  selectedTrack,
  records,
  onSelect,
  onClose,
  onPlay,
}: {
  selectedTrack: TrackId;
  records: Record<TrackId, TrackRecord>;
  onSelect: (id: TrackId) => void;
  onClose: () => void;
  onPlay: () => void;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/75">
      <div className="w-full max-w-2xl rounded-xl bg-slate-900 border border-white/15 p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white">Select Circuit</h2>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {TRACK_SPECS.map((t) => {
            const active = t.id === selectedTrack;
            const rec = records[t.id];
            return (
              <button
                key={t.id}
                onClick={() => onSelect(t.id)}
                className={`p-4 rounded-xl border text-left flex flex-col gap-2.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-500/14 border-amber-400'
                    : 'bg-slate-950/60 border-white/12 hover:border-white/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-lg text-white leading-tight">
                      {t.name}
                    </h3>
                    <span className="text-xs text-amber-300/90">{t.subtitle}</span>
                  </div>
                  {active && <Check className="w-5 h-5 text-amber-400 shrink-0" />}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{t.description}</p>
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400 mt-auto pt-1">
                  <span>{t.difficulty}</span>
                  <span>·</span>
                  <span>{t.laps} laps</span>
                  <span>·</span>
                  <span>{t.lengthLabel}</span>
                  <span>·</span>
                  <span>{t.shortcuts} shortcuts</span>
                </div>
                <div className="text-xs text-slate-200 tabular-nums border-t border-white/10 pt-2">
                  Best Race: {formatRaceTime(rec?.bestRaceMs ?? null)}
                  <span className="text-slate-500 mx-2">·</span>
                  Wins: {rec?.wins ?? 0}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white cursor-pointer"
          >
            Close
          </button>
          <button
            onClick={onPlay}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Start Race</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  settings,
  onChange,
  onResetProgress,
  onClose,
}: {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}) {
  const gfxOptions: GraphicsQuality[] = ['low', 'medium', 'high'];
  const camOptions: CameraMode[] = ['chase', 'close', 'wide'];
  const touchOptions: ('auto' | 'on' | 'off')[] = ['auto', 'on', 'off'];

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/75">
      <div className="w-full max-w-md rounded-xl bg-slate-900 border border-white/15 p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white">Settings</h2>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          {/* Graphics quality */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-300">Graphics Quality</span>
            <div className="grid grid-cols-3 gap-2">
              {gfxOptions.map((q) => (
                <button
                  key={q}
                  onClick={() => onChange({ ...settings, graphics: q })}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                    settings.graphics === q
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950/60 text-slate-300 border-white/12 hover:border-white/30'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Camera preset */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-300">Camera View</span>
            <div className="grid grid-cols-3 gap-2">
              {camOptions.map((c) => (
                <button
                  key={c}
                  onClick={() => onChange({ ...settings, cameraMode: c })}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                    settings.cameraMode === c
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950/60 text-slate-300 border-white/12 hover:border-white/30'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Volume */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">Audio Volume</span>
              <span className="tabular-nums text-slate-400">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) =>
                onChange({ ...settings, sfxVolume: Number(e.target.value), muted: false })
              }
              className="rush-slider w-full"
            />
          </div>

          {/* Music toggle */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">Background Music</span>
            <button
              onClick={() => onChange({ ...settings, musicEnabled: !settings.musicEnabled })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                settings.musicEnabled
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-950/60 text-slate-300 border-white/12'
              }`}
            >
              {settings.musicEnabled ? 'On' : 'Off'}
            </button>
          </div>

          {/* Mobile Touch Controls */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-300">Touch Controls</span>
            <div className="grid grid-cols-3 gap-2">
              {touchOptions.map((t) => (
                <button
                  key={t}
                  onClick={() => onChange({ ...settings, touchControls: t })}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                    settings.touchControls === t
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950/60 text-slate-300 border-white/12 hover:border-white/30'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-4">
          <button
            onClick={onResetProgress}
            className="text-xs font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
          >
            Reset saved records
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function CreditsModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/75">
      <div className="w-full max-w-md rounded-xl bg-slate-900 border border-white/15 p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white">Credits</h2>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          <strong className="text-white">Nepal Rush: Himalayan Racing</strong> is an original stylized 3D arcade racing game inspired by the mountain highways, terraced valleys, lakeside pagodas, and everyday vehicles of Nepal.
        </p>
        <div className="text-xs text-slate-400 space-y-1.5 border-t border-white/10 pt-3">
          <div>Circuits: Pokhara Lakeside Grand Prix & Sarangkot Ridge Switchbacks</div>
          <div>Engine & Visuals: Three.js procedural low-poly PBR & Web Audio synthesis</div>
          <div>Controls: Keyboard (WASD / Arrows / Shift / Space), Gamepad, and Mobile Touch</div>
        </div>
        <button
          onClick={onClose}
          className="self-end px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
}

export function PauseModal({
  onResume,
  onRestart,
  onSettings,
  onMenu,
}: {
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/70">
      <div className="w-full max-w-xs rounded-xl bg-slate-900 border border-white/15 p-6 flex flex-col gap-3">
        <h2 className="font-display text-3xl font-bold text-white text-center mb-1">Paused</h2>
        <button
          onClick={onResume}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base cursor-pointer"
        >
          <Play className="w-4 h-4 fill-slate-950" />
          <span>Resume</span>
        </button>
        <button
          onClick={onRestart}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Restart Race</span>
        </button>
        <button
          onClick={onSettings}
          className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm cursor-pointer"
        >
          Settings
        </button>
        <button
          onClick={onMenu}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-white/12 hover:bg-slate-800 text-slate-300 font-medium text-sm cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Main Menu</span>
        </button>
      </div>
    </div>
  );
}

export function ResultsModal({
  trackName,
  results,
  bestLapMs,
  newRecord,
  onRestart,
  onMenu,
  onGarage,
}: {
  trackName: string;
  results: RaceResultEntry[];
  bestLapMs: number | null;
  newRecord: boolean;
  onRestart: () => void;
  onMenu: () => void;
  onGarage: () => void;
}) {
  const playerResult = results.find((r) => r.isPlayer);
  const pos = playerResult?.position ?? 1;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/78">
      <div className="w-full max-w-xl rounded-xl bg-slate-900 border border-white/15 p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-amber-300">{trackName}</span>
            <h2 className="font-display text-4xl font-bold text-white leading-tight mt-0.5">
              Finished {formatOrdinal(pos)}
            </h2>
            {newRecord && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mt-1">
                <Trophy className="w-3.5 h-3.5" /> New Personal Best
              </span>
            )}
          </div>
          <div className="text-right tabular-nums">
            <div className="text-xs text-slate-400">Best Lap</div>
            <div className="font-display text-xl font-bold text-white">
              {formatRaceTime(bestLapMs)}
            </div>
          </div>
        </div>

        <div className="border border-white/10 rounded-lg overflow-hidden divide-y divide-white/8">
          {results.map((r) => (
            <div
              key={r.id}
              className={`flex items-center justify-between px-4 py-2.5 text-sm ${
                r.isPlayer ? 'bg-amber-500/18 text-white font-semibold' : 'bg-slate-950/40 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 font-display font-bold tabular-nums text-amber-400">
                  {formatOrdinal(r.position)}
                </span>
                <span
                  className="w-3 h-3 rounded-sm shrink-0 border border-white/30"
                  style={{ backgroundColor: r.color }}
                />
                <span className="truncate">{r.name}</span>
                <span className="text-xs text-slate-400 truncate hidden sm:inline">
                  {r.vehicleName}
                </span>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-200">
                {r.position === 1
                  ? formatRaceTime(r.finishTimeMs)
                  : `+${(r.gapMs / 1000).toFixed(2)}s`}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={onGarage}
            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white cursor-pointer"
          >
            Garage
          </button>
          <button
            onClick={onMenu}
            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white cursor-pointer"
          >
            Main Menu
          </button>
          <button
            onClick={onRestart}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Race Again</span>
          </button>
        </div>
      </div>
    </div>
  );
}
