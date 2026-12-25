import { useState } from 'react';
import { ArrowLeft, Check, Play } from 'lucide-react';
import {
  ACCENT_SWATCHES,
  getVehicleSpec,
  PAINT_SWATCHES,
  RoofAccessory,
  VEHICLE_SPECS,
  VehicleCustomization,
  VehicleId,
  WheelStyle,
} from '../game/types';

interface GaragePanelProps {
  initialTab: 'vehicles' | 'customize';
  selectedVehicle: VehicleId;
  customization: Record<VehicleId, VehicleCustomization>;
  onSelectVehicle: (id: VehicleId) => void;
  onUpdateCustomization: (id: VehicleId, next: VehicleCustomization) => void;
  onBack: () => void;
  onRace: () => void;
}

const STAT_LABELS: { key: keyof ReturnType<typeof getVehicleSpec>['stats']; label: string }[] = [
  { key: 'speed', label: 'Top Speed' },
  { key: 'acceleration', label: 'Acceleration' },
  { key: 'handling', label: 'Handling' },
  { key: 'offroad', label: 'Off-Road' },
  { key: 'weight', label: 'Weight' },
];

const ROOF_OPTIONS: { id: RoofAccessory; label: string }[] = [
  { id: 'none', label: 'Clean' },
  { id: 'rack', label: 'Trek Rack' },
  { id: 'lightbar', label: 'LED Bar' },
  { id: 'flags', label: 'Prayer Flags' },
];

const WHEEL_OPTIONS: { id: WheelStyle; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'rally', label: 'Rally' },
  { id: 'gold', label: 'Gold' },
  { id: 'aero', label: 'Aero' },
];

export function GaragePanel({
  initialTab,
  selectedVehicle,
  customization,
  onSelectVehicle,
  onUpdateCustomization,
  onBack,
  onRace,
}: GaragePanelProps) {
  const [tab, setTab] = useState<'vehicles' | 'customize'>(initialTab);
  const spec = getVehicleSpec(selectedVehicle);
  const cust = customization[selectedVehicle];

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="pointer-events-auto flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-950/82 hover:bg-slate-800 border border-white/15 text-sm font-medium text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {/* Segmented mode switcher */}
        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-lg bg-slate-950/82 border border-white/15">
          <button
            onClick={() => setTab('vehicles')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'vehicles' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Vehicles
          </button>
          <button
            onClick={() => setTab('customize')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'customize' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Customize
          </button>
        </div>

        <button
          onClick={onRace}
          className="pointer-events-auto flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wide cursor-pointer whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-slate-950" />
          <span>Race Now</span>
        </button>
      </div>

      {/* Subtle center drag hint */}
      <div className="self-center mt-auto mb-3 text-xs text-white/70 font-medium">
        Drag horizontally to inspect vehicle
      </div>

      {/* Unified bottom dock keeping the live 3D vehicle completely unobstructed */}
      <div className="pointer-events-auto w-full max-w-5xl mx-auto p-4 sm:p-5 rounded-xl bg-slate-950/88 border border-white/15 flex flex-col gap-4">
        {tab === 'vehicles' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Vehicle selection grid */}
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {VEHICLE_SPECS.map((v) => {
                const active = v.id === selectedVehicle;
                return (
                  <button
                    key={v.id}
                    onClick={() => onSelectVehicle(v.id)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/18 border-amber-400 text-white'
                        : 'bg-slate-900/75 border-white/10 text-slate-200 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-bold text-sm truncate">{v.name}</span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                        style={{ backgroundColor: customization[v.id].bodyColor }}
                      />
                    </div>
                    <span className="block text-[11px] text-slate-400 mt-0.5 truncate">
                      {v.category}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected vehicle stats */}
            <div className="lg:col-span-5 flex flex-col gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-white leading-tight">
                  {spec.name}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{spec.description}</p>
              </div>
              <div className="grid grid-cols-1 gap-1.5 mt-1">
                {STAT_LABELS.map((st) => (
                  <div key={st.key} className="flex items-center gap-3 text-xs">
                    <span className="w-24 text-slate-300 shrink-0">{st.label}</span>
                    <div className="flex-1 h-2 rounded-sm bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-[width] duration-200"
                        style={{ width: `${spec.stats[st.key] * 10}%` }}
                      />
                    </div>
                    <span className="w-6 text-right font-mono text-slate-200 tabular-nums">
                      {spec.stats[st.key]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Customization dock */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Paint */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-300">Body Paint</span>
              <div className="flex flex-wrap gap-2">
                {PAINT_SWATCHES.map((sw) => {
                  const active = cust.bodyColor === sw.hex;
                  return (
                    <button
                      key={sw.hex}
                      title={sw.name}
                      onClick={() => onUpdateCustomization(selectedVehicle, { ...cust, bodyColor: sw.hex })}
                      className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer transition-transform ${
                        active ? 'border-white scale-110' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accent */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-300">Trim & Stripe</span>
              <div className="flex flex-wrap gap-2">
                {ACCENT_SWATCHES.map((sw) => {
                  const active = cust.accentColor === sw.hex;
                  return (
                    <button
                      key={sw.hex}
                      title={sw.name}
                      onClick={() => onUpdateCustomization(selectedVehicle, { ...cust, accentColor: sw.hex })}
                      className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer transition-transform ${
                        active ? 'border-amber-400 scale-110' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {active && (
                        <Check
                          className={`w-3.5 h-3.5 ${sw.hex === '#f8fafc' || sw.hex === '#facc15' ? 'text-slate-900' : 'text-white'}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Roof accessory */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-300">Roof Gear</span>
              <div className="grid grid-cols-2 gap-1.5">
                {ROOF_OPTIONS.map((ro) => (
                  <button
                    key={ro.id}
                    onClick={() =>
                      onUpdateCustomization(selectedVehicle, { ...cust, roofAccessory: ro.id })
                    }
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                      cust.roofAccessory === ro.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900/75 text-slate-200 border-white/12 hover:border-white/30'
                    }`}
                  >
                    {ro.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Wheel style */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-300">Wheels</span>
              <div className="grid grid-cols-2 gap-1.5">
                {WHEEL_OPTIONS.map((wo) => (
                  <button
                    key={wo.id}
                    onClick={() =>
                      onUpdateCustomization(selectedVehicle, { ...cust, wheelStyle: wo.id })
                    }
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                      cust.wheelStyle === wo.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900/75 text-slate-200 border-white/12 hover:border-white/30'
                    }`}
                  >
                    {wo.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
