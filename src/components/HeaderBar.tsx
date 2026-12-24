import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bus,
  Car,
  Compass,
  Crosshair,
  Heart,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  RefreshCw,
  SlidersHorizontal,
  Trophy,
  Check,
  ChevronDown,
  Users,
  X,
} from 'lucide-react';
import type { FamilyMember, HikesMeta, Origin, TransportMode } from '../types';
import { formatSyncTime, getMemberInitials } from '../utils/format';
import { isWithinMadeira } from '../utils/geolocation';

interface HeaderBarProps {
  origin: Origin;
  presets: Origin[];
  onSelectOrigin: (origin: Origin) => void;
  pickingOrigin: boolean;
  onTogglePickingOrigin: () => void;
  locatingOrigin: boolean;
  locationError: string | null;
  onUseCurrentLocation: () => Promise<boolean>;
  onDismissLocationError: () => void;
  transportMode: TransportMode;
  onChangeTransportMode: (mode: TransportMode) => void;
  meta: HikesMeta | null;
  refreshing: boolean;
  onRefreshStatus: () => void;
  viewMode: 'map' | 'rankings';
  onChangeViewMode: (mode: 'map' | 'rankings') => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  activeMember: FamilyMember | null;
  activeMemberFavoriteCount: number;
  onOpenMemberPicker: () => void;
}

export function HeaderBar({
  origin,
  presets,
  onSelectOrigin,
  pickingOrigin,
  onTogglePickingOrigin,
  locatingOrigin,
  locationError,
  onUseCurrentLocation,
  onDismissLocationError,
  transportMode,
  onChangeTransportMode,
  meta,
  refreshing,
  onRefreshStatus,
  viewMode,
  onChangeViewMode,
  sidebarOpen,
  onToggleSidebar,
  activeMember,
  activeMemberFavoriteCount,
  onOpenMemberPicker,
}: HeaderBarProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customLat, setCustomLat] = useState(origin.lat.toFixed(4));
  const [customLon, setCustomLon] = useState(origin.lon.toFixed(4));
  const popoverRef = useRef<HTMLDivElement>(null);

  const isCurrentLocation = origin.id === 'current-location';

  useEffect(() => {
    setCustomLat(origin.lat.toFixed(4));
    setCustomLon(origin.lon.toFixed(4));
  }, [origin.lat, origin.lon]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
        onDismissLocationError();
      }
    }
    if (popoverOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [popoverOpen, onDismissLocationError]);

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lat = Number(customLat);
    const lon = Number(customLon);
    if (!isWithinMadeira(lat, lon)) return;
    const label = customName.trim() || `Custom (${lat.toFixed(3)}, ${lon.toFixed(3)})`;
    onSelectOrigin({
      id: 'custom',
      name: label,
      shortName: customName.trim() || 'Custom Spot',
      lat,
      lon,
      description: 'Custom starting location',
    });
    setPopoverOpen(false);
  }

  return (
    <header className="relative z-50 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-950/92 px-3 backdrop-blur-xl sm:px-4">
      {/* Left: Mobile Sidebar Toggle + Brand */}
      <div className="flex items-center gap-2.5 min-w-0">
        {viewMode === 'map' && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors lg:hidden ${
              sidebarOpen
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700/80 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
            }`}
            title="Toggle trails panel"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 shadow-lg shadow-emerald-950/60 ring-1 ring-emerald-400/30">
            <Compass className="h-5 w-5 text-white" />
          </div>
          <div className="hidden sm:block leading-tight truncate">
            <h1 className="font-display text-base font-bold tracking-tight text-white">
              Madeira Trails
            </h1>
            <p className="text-[11px] text-slate-400">
              Live IFCN Status &amp; Hiking Atlas
            </p>
          </div>
        </div>
      </div>

      {/* Center: Predefined Starting Spot Picker + Transport Mode Toggle */}
      <div className="flex items-center gap-2">
        <div className="relative" ref={popoverRef}>
        <button
          type="button"
          onClick={() => {
            setPopoverOpen((v) => {
              if (v) onDismissLocationError();
              return !v;
            });
          }}
          className={`group flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-all ${
            pickingOrigin
              ? 'border-sky-400 bg-sky-500/20 text-sky-200 ring-2 ring-sky-400/30'
              : 'border-slate-700/80 bg-slate-900/90 text-slate-100 hover:border-sky-500/50 hover:bg-slate-800/90'
          }`}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400">
            {locatingOrigin ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isCurrentLocation ? (
              <LocateFixed className="h-3.5 w-3.5" />
            ) : (
              <MapPin className="h-3.5 w-3.5" />
            )}
          </span>
          <div className="leading-tight max-w-[140px] sm:max-w-[200px]">
            <div className="text-[10px] font-medium uppercase tracking-wider text-sky-400">
              Starting Spot
            </div>
            <div className="truncate text-xs font-semibold text-white">
              {origin.shortName || origin.name}
            </div>
          </div>
          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
              popoverOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {popoverOpen && (
          <div className="absolute left-1/2 top-full mt-2 w-[320px] -translate-x-1/2 rounded-2xl border border-slate-700/80 bg-slate-900/98 p-3 shadow-2xl shadow-black/70 backdrop-blur-xl sm:w-[360px]">
            <div className="mb-2.5 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  Predefined Home Base
                </h3>
                <p className="text-[11px] text-slate-400">
                  Car &amp; bus times calculate live from here
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onDismissLocationError();
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 space-y-2">
              <button
                type="button"
                disabled={locatingOrigin}
                onClick={async () => {
                  const ok = await onUseCurrentLocation();
                  if (ok) setPopoverOpen(false);
                }}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all disabled:cursor-wait disabled:opacity-75 ${
                  isCurrentLocation
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/25'
                    : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                }`}
              >
                {locatingOrigin ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5" />
                )}
                <span>
                  {locatingOrigin
                    ? 'Getting Current Location…'
                    : isCurrentLocation
                    ? 'Refresh Current Location'
                    : 'Use Current Location'}
                </span>
                {isCurrentLocation && !locatingOrigin && (
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  if (viewMode !== 'map') onChangeViewMode('map');
                  onTogglePickingOrigin();
                }}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                  pickingOrigin
                    ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                    : 'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {pickingOrigin
                  ? 'Cancel Map Pin Mode'
                  : 'Click Anywhere on Map to Set Your Spot'}
              </button>

              {locationError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-950/50 px-2.5 py-2 text-[11px] leading-snug text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span className="flex-1">{locationError}</span>
                  <button
                    type="button"
                    onClick={onDismissLocationError}
                    aria-label="Dismiss location error"
                    className="shrink-0 rounded p-0.5 text-rose-300/80 hover:bg-rose-900/60 hover:text-rose-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
              {presets.map((preset) => {
                const isActive =
                  preset.id === origin.id &&
                  Math.abs(preset.lat - origin.lat) < 0.001 &&
                  Math.abs(preset.lon - origin.lon) < 0.001;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onSelectOrigin(preset);
                      setPopoverOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors ${
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/40'
                        : 'hover:bg-slate-800/80 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-xs font-semibold">
                        {preset.name}
                      </div>
                      {preset.description && (
                        <div className="truncate text-[11px] text-slate-400">
                          {preset.description}
                        </div>
                      )}
                    </div>
                    {isActive && (
                      <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                    )}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleCustomSubmit}
              className="mt-3 border-t border-slate-800 pt-2.5"
            >
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Or Enter Custom Coordinates (Madeira)
              </div>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Label (e.g. Our Airbnb)"
                className="mb-1.5 w-full rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={customLat}
                  onChange={(e) => setCustomLat(e.target.value)}
                  placeholder="Lat (32.6468)"
                  className="rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 font-mono-num text-xs text-white focus:border-sky-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={customLon}
                  onChange={(e) => setCustomLon(e.target.value)}
                  placeholder="Lon (-16.9083)"
                  className="rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 font-mono-num text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="mt-1.5 w-full rounded-lg bg-slate-800 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
              >
                Apply Coordinates
              </button>
            </form>
          </div>
        )}
        </div>

        {/* Transport Mode Switcher: Rental Car vs No Car */}
        <div
          className="hidden md:flex items-center rounded-xl border border-slate-800 bg-slate-900/90 p-0.5"
          title="Switch between Rental Car and No Car (Bus / Shuttle / Taxi) return planning"
        >
          <button
            type="button"
            onClick={() => onChangeTransportMode('car')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all ${
              transportMode === 'car'
                ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Car className="h-3.5 w-3.5" />
            <span>Car</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTransportMode('no-car')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all ${
              transportMode === 'no-car'
                ? 'bg-teal-500/20 text-teal-200 ring-1 ring-teal-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bus className="h-3.5 w-3.5" />
            <span>No Car</span>
          </button>
        </div>
      </div>

      {/* Right: Family Member Picker + Live IFCN Sync + View Toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenMemberPicker}
          title={
            activeMember
              ? `Favoriting as ${activeMember.name} (${activeMemberFavoriteCount} favorites). Click to switch person.`
              : 'Pick your name to mark favorite hikes with your family'
          }
          className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            activeMember
              ? 'border-slate-700/90 bg-slate-900/90 text-slate-100 hover:border-rose-400/50 hover:bg-slate-800'
              : 'border-rose-500/40 bg-rose-500/12 text-rose-200 hover:bg-rose-500/20'
          }`}
        >
          {activeMember ? (
            <>
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold text-slate-950"
                style={{ backgroundColor: activeMember.color }}
              >
                {getMemberInitials(activeMember.name)}
              </span>
              <span className="hidden max-w-[90px] truncate sm:inline">
                {activeMember.name}
              </span>
              {activeMemberFavoriteCount > 0 && (
                <span className="hidden items-center gap-0.5 rounded-full bg-rose-500/20 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-rose-300 md:inline-flex">
                  <Heart className="h-2.5 w-2.5 fill-rose-400 text-rose-400" />
                  {activeMemberFavoriteCount}
                </span>
              )}
            </>
          ) : (
            <>
              <Users className="h-4 w-4 text-rose-300" />
              <span className="hidden sm:inline">Pick Person</span>
            </>
          )}
        </button>

        {meta && (
          <button
            type="button"
            onClick={onRefreshStatus}
            disabled={refreshing}
            title={`IFCN official trail status (${
              meta.ifcnSource === 'live-ifcn' ? 'Live' : 'Fallback snapshot'
            }). Click to refresh now.`}
            className="hidden xl:flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-xs transition-colors hover:border-slate-700 hover:bg-slate-800"
          >
            <span className="flex items-center gap-1.5 font-medium text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              {meta.counts.open + meta.counts.restricted} Open
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-medium text-rose-400">
              {meta.counts.closed} Closed
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-[11px] text-slate-400">
              IFCN {formatSyncTime(meta.ifcnFetchedAt)}
            </span>
            <RefreshCw
              className={`h-3.5 w-3.5 text-slate-400 ${
                refreshing ? 'animate-spin text-emerald-400' : ''
              }`}
            />
          </button>
        )}

        <div className="flex rounded-xl border border-slate-800 bg-slate-900/90 p-0.5">
          <button
            type="button"
            onClick={() => onChangeViewMode('map')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
              viewMode === 'map'
                ? 'bg-emerald-500/20 text-emerald-300 shadow-sm ring-1 ring-emerald-500/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Map</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('rankings')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
              viewMode === 'rankings'
                ? 'bg-amber-500/20 text-amber-300 shadow-sm ring-1 ring-amber-500/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Rankings</span>
          </button>
        </div>
      </div>
    </header>
  );
}
