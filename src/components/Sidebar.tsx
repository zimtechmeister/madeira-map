import {
  Bus,
  Car,
  Mountain,
  Navigation,
  Search,
  Sparkles,
  X,
  ArrowUpDown,
  Ruler,
} from 'lucide-react';
import type {
  FilterState,
  Hike,
  HikeTravelTime,
  Origin,
  SortOption,
  TrailType,
} from '../types';
import {
  buildGoogleMapsUrl,
  formatMinutes,
  getDifficultyMeta,
  getStatusMeta,
} from '../utils/format';

interface SidebarProps {
  hikes: Hike[];
  totalCount: number;
  origin: Origin;
  travelTimes: Record<string, HikeTravelTime>;
  loadingTimes: boolean;
  selectedHikeId: string | null;
  hoveredHikeId: string | null;
  onSelectHike: (hike: Hike) => void;
  onHoverHike: (id: string | null) => void;
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  sortBy: SortOption;
  onChangeSort: (sort: SortOption) => void;
  open: boolean;
  onClose: () => void;
}

const TYPE_OPTIONS: { value: 'all' | TrailType; label: string }[] = [
  { value: 'all', label: 'All Types' },
  { value: 'vereda', label: 'Vereda' },
  { value: 'levada', label: 'Levada' },
  { value: 'coastal', label: 'Coastal' },
  { value: 'laurissilva', label: 'Laurissilva' },
];

export function Sidebar({
  hikes,
  totalCount,
  origin,
  travelTimes,
  loadingTimes,
  selectedHikeId,
  hoveredHikeId,
  onSelectHike,
  onHoverHike,
  filters,
  onChangeFilters,
  sortBy,
  onChangeSort,
  open,
  onClose,
}: SidebarProps) {
  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.status !== 'all' ||
    filters.type !== 'all' ||
    filters.difficulty !== 'all' ||
    filters.busOnly;

  return (
    <aside
      className={`fixed bottom-0 left-0 top-14 z-30 flex w-[340px] max-w-[90vw] flex-col border-r border-slate-800/90 bg-slate-950/95 backdrop-blur-xl transition-transform duration-200 lg:static lg:inset-auto lg:z-10 lg:w-[370px] lg:translate-x-0 ${
        open ? 'translate-x-0 shadow-2xl shadow-black/70' : '-translate-x-full'
      }`}
    >
      {/* Search + Filters Header */}
      <div className="shrink-0 space-y-2.5 border-b border-slate-800/90 p-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) =>
                onChangeFilters({ ...filters, search: e.target.value })
              }
              placeholder="Search PR 1, Caldeirão, Fanal..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900/90 py-2 pl-9 pr-8 text-xs text-white placeholder-slate-500 transition-colors focus:border-emerald-500/70 focus:outline-none"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, search: '' })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { value: 'all', label: 'All' },
            { value: 'open-any', label: 'Open' },
            { value: 'closed', label: 'Closed' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  status: opt.value as FilterState['status'],
                })
              }
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                filters.status === opt.value
                  ? opt.value === 'open-any'
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                    : opt.value === 'closed'
                    ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                    : 'bg-slate-700 text-white'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() =>
              onChangeFilters({ ...filters, busOnly: !filters.busOnly })
            }
            className={`ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
              filters.busOnly
                ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40'
                : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Bus className="h-3 w-3" />
            Bus / Shuttle
          </button>
        </div>

        {/* Trail Type Chips */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {TYPE_OPTIONS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => onChangeFilters({ ...filters, type: t.value })}
              className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                filters.type === t.value
                  ? 'bg-slate-800 text-emerald-300 ring-1 ring-emerald-500/35'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Sort & Result Count */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span className="font-semibold text-slate-200">{hikes.length}</span>
            <span>of {totalCount} hikes</span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() =>
                  onChangeFilters({
                    search: '',
                    status: 'all',
                    type: 'all',
                    difficulty: 'all',
                    busOnly: false,
                  })
                }
                className="ml-1 text-emerald-400 hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          <div className="relative flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-2 h-3 w-3 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => onChangeSort(e.target.value as SortOption)}
              className="appearance-none rounded-lg border border-slate-800 bg-slate-900 py-1 pl-6 pr-2.5 text-[11px] font-medium text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="spectacularity">Top Spectacularity</option>
              <option value="value">Best Reward / Effort</option>
              <option value="difficulty-asc">Easiest First</option>
              <option value="difficulty-desc">Hardest First</option>
              <option value="car-time">Shortest Drive</option>
              <option value="bus-time">Shortest Bus</option>
              <option value="pr-number">PR Number</option>
            </select>
          </div>
        </div>
      </div>

      {/* Hikes List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {hikes.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 py-12 px-4 text-center">
            <Mountain className="mb-2 h-8 w-8 text-slate-600" />
            <p className="text-sm font-semibold text-slate-300">
              No matching hikes
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your filters or searching another trail.
            </p>
          </div>
        ) : (
          hikes.map((hike) => {
            const isSelected = hike.id === selectedHikeId;
            const isHovered = hike.id === hoveredHikeId;
            const statusMeta = getStatusMeta(hike.status);
            const diffMeta = getDifficultyMeta(hike.difficultyTier);
            const travel = travelTimes[hike.id];

            const mapsUrl = buildGoogleMapsUrl(
              origin,
              hike.start,
              travel?.bus.mode === 'walk' ? 'walking' : 'driving'
            );

            return (
              <div
                key={hike.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectHike(hike)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectHike(hike);
                  }
                }}
                onMouseEnter={() => onHoverHike(hike.id)}
                onMouseLeave={() => onHoverHike(null)}
                className={`group w-full cursor-pointer rounded-2xl border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-emerald-500/70 bg-emerald-950/35 shadow-lg shadow-emerald-950/40 ring-1 ring-emerald-500/30'
                    : isHovered
                    ? 'border-slate-700 bg-slate-900/95'
                    : 'border-slate-800/80 bg-slate-900/60 hover:border-slate-700/90 hover:bg-slate-900/90'
                }`}
              >
                {/* Top Row: PR Badge + Status + Spec Rank */}
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0 rounded-md bg-slate-800 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-slate-100 ring-1 ring-slate-700">
                      {hike.codeLabel}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                      />
                      {statusMeta.shortLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      title={`Spectacularity Rank #${hike.spectacularityRank}`}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300 ring-1 ring-amber-500/30"
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      {hike.spectacularity.toFixed(1)}
                    </span>
                    <span className="font-mono-num text-[10px] text-slate-500">
                      #{hike.spectacularityRank}
                    </span>
                  </div>
                </div>

                {/* Title + Region */}
                <div className="mb-2">
                  <h3 className="font-display text-sm font-bold leading-snug text-white group-hover:text-emerald-300 transition-colors">
                    {hike.name}
                  </h3>
                  <p className="truncate text-[11px] text-slate-400">
                    {hike.subtitle} · {hike.region}
                  </p>
                </div>

                {/* Bottom Metrics: Difficulty, Distance, Car & Bus times + Directions */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className={`rounded-md border px-1.5 py-0.5 font-semibold ${diffMeta.badgeClass}`}
                  >
                    {hike.difficultyTier} {hike.difficulty.toFixed(1)}
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 px-1.5 py-0.5 font-mono-num text-slate-300">
                    <Ruler className="h-3 w-3 text-slate-500" />
                    {hike.totalDistanceKm} km
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 px-1.5 py-0.5 font-mono-num text-sky-300">
                    <Car className="h-3 w-3 text-sky-400" />
                    {loadingTimes && !travel
                      ? '…'
                      : formatMinutes(travel?.car.durationMin)}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-num ${
                      travel?.bus.accessible
                        ? 'bg-slate-800/90 text-teal-300'
                        : 'bg-slate-900/80 text-slate-500'
                    }`}
                  >
                    <Bus className="h-3 w-3" />
                    {loadingTimes && !travel
                      ? '…'
                      : travel?.bus.accessible
                      ? formatMinutes(travel.bus.durationMin)
                      : 'No bus'}
                  </span>

                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    title={`Open Google Maps directions from ${origin.name} to ${hike.startName}`}
                    className="ml-auto inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-1.5 py-0.5 font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/20 hover:text-sky-100"
                  >
                    <Navigation className="h-3 w-3" />
                    Maps
                  </a>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
