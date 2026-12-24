import {
  ArrowLeftRight,
  ArrowRight,
  Bus,
  Car,
  GitBranch,
  Heart,
  Mountain,
  Navigation,
  RotateCw,
  Search,
  Sparkles,
  X,
  ArrowUpDown,
  Ruler,
} from 'lucide-react';
import type {
  FamilyMember,
  FavoritesMap,
  FilterState,
  Hike,
  HikeTravelTime,
  Origin,
  SortOption,
  TrailType,
  TransportMode,
} from '../types';
import {
  buildGoogleMapsUrl,
  formatMinutes,
  getDifficultyMeta,
  getMemberInitials,
  getRouteFormatMeta,
  getStatusMeta,
} from '../utils/format';
import { formatCompactOneWayCost } from '../utils/cost';

interface SidebarProps {
  hikes: Hike[];
  totalCount: number;
  origin: Origin;
  transportMode: TransportMode;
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
  members: FamilyMember[];
  favorites: FavoritesMap;
  activeMemberId: string | null;
  onToggleFavorite: (hike: Hike, memberId?: string) => void;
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
  transportMode,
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
  members,
  favorites,
  activeMemberId,
  onToggleFavorite,
}: SidebarProps) {
  const memberById = new Map(members.map((m) => [m.id, m]));
  const totalFavoritedHikes = Object.keys(favorites).filter(
    (id) => (favorites[id]?.length ?? 0) > 0
  ).length;

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.status !== 'all' ||
    filters.type !== 'all' ||
    filters.routeFormat !== 'all' ||
    filters.difficulty !== 'all' ||
    filters.busOnly ||
    filters.favoriteFilter !== 'all';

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

        {/* Route Format Filter Strip (Round-Trip vs One-Way) */}
        <div className="flex items-center gap-1">
          {[
            { value: 'all', label: 'All Routes' },
            { value: 'round-trip', label: 'Loop / Out & Back' },
            { value: 'one-way', label: 'One-Way' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  routeFormat: opt.value as FilterState['routeFormat'],
                })
              }
              className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                filters.routeFormat === opt.value
                  ? opt.value === 'one-way'
                    ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/45'
                    : opt.value === 'round-trip'
                    ? 'bg-teal-500/20 text-teal-200 ring-1 ring-teal-400/45'
                    : 'bg-slate-800 text-white'
                  : 'bg-slate-900/75 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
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

        {/* Family Favorites Filter Strip */}
        {(members.length > 0 || totalFavoritedHikes > 0) && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  favoriteFilter: filters.favoriteFilter === 'any' ? 'all' : 'any',
                })
              }
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                filters.favoriteFilter === 'any'
                  ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/45'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-rose-200'
              }`}
            >
              <Heart
                className={`h-3 w-3 ${
                  filters.favoriteFilter === 'any' ? 'fill-rose-400 text-rose-400' : 'text-rose-400'
                }`}
              />
              Family ({totalFavoritedHikes})
            </button>

            {members.map((member) => {
              const active = filters.favoriteFilter === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() =>
                    onChangeFilters({
                      ...filters,
                      favoriteFilter: active ? 'all' : member.id,
                    })
                  }
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                    active
                      ? 'bg-slate-800 text-white ring-1 ring-rose-400/50'
                      : 'bg-slate-900/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: member.color }}
                  />
                  {member.name}
                </button>
              );
            })}
          </div>
        )}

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
                    routeFormat: 'all',
                    difficulty: 'all',
                    busOnly: false,
                    favoriteFilter: 'all',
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
              <option value="favorites">Most Favorited (Family)</option>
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
            const formatMeta = getRouteFormatMeta(hike.routeFormat);
            const onwardTrailsCount = (hike.continuations || []).filter(
              (c) => c.kind === 'trail'
            ).length;
            const travel = travelTimes[hike.id];
            const favMemberIds = favorites[hike.id] || [];
            const favMembers = favMemberIds
              .map((id) => memberById.get(id))
              .filter((m): m is FamilyMember => Boolean(m));
            const isMyFav = Boolean(activeMemberId && favMemberIds.includes(activeMemberId));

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
                {/* Top Row: PR Badge + Status + Route Format + Favorite + Spec Rank */}
                <div className="mb-1.5 flex items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                    <span className="shrink-0 rounded-md bg-slate-800 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-slate-100 ring-1 ring-slate-700">
                      {hike.codeLabel}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                      />
                      {statusMeta.shortLabel}
                    </span>
                    <span
                      title={
                        hike.routeFormat === 'one-way'
                          ? !hike.endRoadAccess
                            ? 'One-way trail — finish has no road; choose an onward exit or turn back'
                            : 'One-way point-to-point trail — plan return transport'
                          : formatMeta.label
                      }
                      className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${formatMeta.badgeClass}`}
                    >
                      {hike.routeFormat === 'loop' ? (
                        <RotateCw className="h-2.5 w-2.5" />
                      ) : hike.routeFormat === 'out-and-back' ? (
                        <ArrowLeftRight className="h-2.5 w-2.5" />
                      ) : (
                        <ArrowRight className="h-2.5 w-2.5" />
                      )}
                      {formatMeta.shortLabel}
                    </span>
                    {onwardTrailsCount > 0 && (
                      <span
                        title={`${onwardTrailsCount} onward connecting trail${onwardTrailsCount > 1 ? 's' : ''} available`}
                        className="inline-flex items-center gap-0.5 rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-200"
                      >
                        <GitBranch className="h-2.5 w-2.5" />
                        +{onwardTrailsCount}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(hike);
                      }}
                      title={
                        isMyFav
                          ? 'Remove from your favorites'
                          : activeMemberId
                          ? 'Mark as favorite'
                          : 'Pick your name to favorite this hike'
                      }
                      className={`inline-flex h-6 items-center gap-1 rounded-full border px-1.5 transition-colors ${
                        isMyFav
                          ? 'border-rose-400/50 bg-rose-500/20 text-rose-300'
                          : favMembers.length > 0
                          ? 'border-rose-500/30 bg-rose-500/10 text-rose-300/80 hover:border-rose-400/50 hover:text-rose-200'
                          : 'border-slate-800 bg-slate-900/90 text-slate-500 hover:border-rose-500/40 hover:text-rose-300'
                      }`}
                    >
                      <Heart
                        className={`h-3 w-3 ${isMyFav ? 'fill-rose-400 text-rose-400' : ''}`}
                      />
                      {favMembers.length > 0 && (
                        <span className="font-mono-num text-[10px] font-bold">
                          {favMembers.length}
                        </span>
                      )}
                    </button>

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

                {/* Who Favorited Strip */}
                {favMembers.length > 0 && (
                  <div
                    className="mb-2 flex flex-wrap items-center gap-1"
                    title={`Favorited by ${favMembers.map((m) => m.name).join(', ')}`}
                  >
                    {favMembers.map((member) => (
                      <span
                        key={member.id}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200"
                      >
                        <span
                          className="flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] font-extrabold text-slate-950"
                          style={{ backgroundColor: member.color }}
                        >
                          {getMemberInitials(member.name)}
                        </span>
                        {member.name}
                      </span>
                    ))}
                  </div>
                )}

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

                  {(() => {
                    const compactCost = formatCompactOneWayCost(
                      travel?.bus,
                      travel?.car.taxiCost
                    );
                    const showCostInline =
                      transportMode === 'no-car' && Boolean(compactCost);

                    return (
                      <span
                        title={compactCost?.tooltip}
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-num ${
                          travel?.bus.accessible
                            ? 'bg-slate-800/90 text-teal-300'
                            : showCostInline
                            ? 'bg-amber-950/50 text-amber-300 ring-1 ring-amber-500/25'
                            : 'bg-slate-900/80 text-slate-500'
                        }`}
                      >
                        <Bus className="h-3 w-3" />
                        {loadingTimes && !travel ? (
                          '…'
                        ) : travel?.bus.accessible ? (
                          <>
                            <span>{formatMinutes(travel.bus.durationMin)}</span>
                            {showCostInline && compactCost && (
                              <span className="text-emerald-300/90">
                                · {compactCost.label}
                              </span>
                            )}
                          </>
                        ) : showCostInline && compactCost ? (
                          <span>Taxi {compactCost.label}</span>
                        ) : (
                          'No bus'
                        )}
                      </span>
                    );
                  })()}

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
