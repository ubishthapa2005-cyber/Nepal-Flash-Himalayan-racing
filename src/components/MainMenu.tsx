import {
  Award,
  Car,
  Flag,
  Map as MapIcon,
  Palette,
  Play,
  Settings,
  Zap,
} from 'lucide-react';
import { getTrackSpec, getVehicleSpec, TrackId, VehicleId } from '../game/types';
import { NepalRushLogo } from './NepalRushLogo';

export type MenuModal = 'none' | 'tracks' | 'settings' | 'credits';

interface MainMenuProps {
  selectedTrack: TrackId;
  selectedVehicle: VehicleId;
  bestTimeLabel: string;
  onPlay: () => void;
  onQuickRace: () => void;
  onOpenGarage: () => void;
  onOpenCustomize: () => void;
  onOpenTracks: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
}

export function MainMenu({
  selectedTrack,
  selectedVehicle,
  bestTimeLabel,
  onPlay,
  onQuickRace,
  onOpenGarage,
  onOpenCustomize,
  onOpenTracks,
  onOpenSettings,
  onOpenCredits,
}: MainMenuProps) {
  const track = getTrackSpec(selectedTrack);
  const vehicle = getVehicleSpec(selectedVehicle);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
      {/* Subtle directional left scrim so menu copy maintains crisp legibility over the live 3D race */}
      <div
        className="pointer-events-none fixed inset-y-0 left-0 w-full max-w-xl"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,15,26,0.88) 0%, rgba(8,15,26,0.58) 55%, rgba(8,15,26,0) 100%)',
        }}
      />

      {/* Top row: Brand logo */}
      <div className="relative z-10 flex items-start justify-between">
        <NepalRushLogo />
      </div>

      {/* Left-aligned clean action rail keeping the right & center 3D Himalayan showcase clear */}
      <div className="relative z-10 flex flex-col gap-3 w-full max-w-xs my-auto">
        <button
          onClick={onPlay}
          className="pointer-events-auto flex items-center justify-between px-6 py-4 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-display font-bold text-xl tracking-wide transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Play Race</span>
          <Play className="w-5 h-5 fill-slate-950" />
        </button>

        <button
          onClick={onQuickRace}
          className="pointer-events-auto flex items-center gap-3 px-5 py-3 rounded-lg bg-slate-900/85 hover:bg-slate-800/95 border border-white/15 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          <Zap className="w-4 h-4 text-sky-400 shrink-0" />
          <span>Quick Race</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            onClick={onOpenGarage}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-lg bg-slate-900/80 hover:bg-slate-800/95 border border-white/12 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Car className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Garage</span>
          </button>

          <button
            onClick={onOpenTracks}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-lg bg-slate-900/80 hover:bg-slate-800/95 border border-white/12 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <MapIcon className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Tracks</span>
          </button>

          <button
            onClick={onOpenCustomize}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-lg bg-slate-900/80 hover:bg-slate-800/95 border border-white/12 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Palette className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Customize</span>
          </button>

          <button
            onClick={onOpenSettings}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-lg bg-slate-900/80 hover:bg-slate-800/95 border border-white/12 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-4 h-4 text-slate-300 shrink-0" />
            <span>Settings</span>
          </button>
        </div>

        <button
          onClick={onOpenCredits}
          className="pointer-events-auto self-start flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <Award className="w-3.5 h-3.5 text-amber-400/80" />
          <span>Credits</span>
        </button>
      </div>

      {/* Quiet bottom metadata strip */}
      <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200/90 font-medium">
        <span className="flex items-center gap-1.5">
          <Flag className="w-3.5 h-3.5 text-amber-400" />
          {track.name}
        </span>
        <span aria-hidden="true" className="text-slate-500">·</span>
        <span>{vehicle.name}</span>
        <span aria-hidden="true" className="text-slate-500">·</span>
        <span className="tabular-nums">Best {bestTimeLabel}</span>
      </div>
    </div>
  );
}
