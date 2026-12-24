import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Bus,
  Car,
  Flame,
  Heart,
  MapPin,
  Mountain,
  Navigation,
  RotateCw,
  Search,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  FamilyMember,
  FavoritesMap,
  Hike,
  HikeTravelTime,
  Origin,
  SortOption,
} from '../types';
import {
  buildGoogleMapsUrl,
  comparePrCodes,
  formatMinutes,
  getDifficultyMeta,
  getMemberInitials,
  getRouteFormatMeta,
  getStatusMeta,
} from '../utils/format';
import { formatCompactOneWayCost } from '../utils/cost';

interface RankingsViewProps {
  hikes: Hike[];
  origin: Origin;
  travelTimes: Record<string, HikeTravelTime>;
  members: FamilyMember[];
  favorites: FavoritesMap;
  activeMemberId: string | null;
  onToggleFavorite: (hike: Hike, memberId?: string) => void;
  onOpenOnMap: (hike: Hike) => void;
}

export function RankingsView({
  hikes,
  origin,
  travelTimes,
  members,
  favorites,
  activeMemberId,
  onToggleFavorite,
  onOpenOnMap,
}: RankingsViewProps) {
  const [sortBy, setSortBy] = useState<SortOption>('spectacularity');
  const [openOnly, setOpenOnly] = useState(false);
  const [busOnly, setBusOnly] = useState(false);
  const [routeFormatFilter, setRouteFormatFilter] = useState<
    'all' | 'round-trip' | 'one-way'
  >('all');
  const [favoriteFilter, setFavoriteFilter] = useState<'all' | 'any' | string>('all');
  const [search, setSearch] = useState('');

  const membersById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const activeMember = activeMemberId ? membersById.get(activeMemberId) ?? null : null;

  const effectiveFavoriteFilter =
    favoriteFilter === 'all' ||
    favoriteFilter === 'any' ||
    membersById.has(favoriteFilter)
      ? favoriteFilter
      : 'all';

  const totalFamilyFavoritedHikes = useMemo(() => {
    return hikes.filter((h) => (favorites[h.id]?.length ?? 0) > 0).length;
  }, [hikes, favorites]);

  const topOpenSpectacular = useMemo(
    () =>
      [...hikes]
        .filter((h) => h.status !== 'closed')
        .sort((a, b) => b.spectacularity - a.spectacularity)
        .slice(0, 3),
    [hikes]
  );

  const topEasyReward = useMemo(
    () =>
      [...hikes]
        .filter((h) => h.status !== 'closed' && h.difficulty <= 4.8)
        .sort((a, b) => b.valueScore - a.valueScore)
        .slice(0, 3),
    [hikes]
  );

  const toughestHikes = useMemo(
    () =>
      [...hikes]
        .sort((a, b) => b.difficulty - a.difficulty)
        .slice(0, 3),
    [hikes]
  );

  const filteredSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...hikes]
      .filter((h) => {
        if (openOnly && h.status === 'closed') return false;
        if (busOnly && !travelTimes[h.id]?.bus.accessible) return false;
        if (routeFormatFilter === 'round-trip' && h.routeFormat === 'one-way')
          return false;
        if (routeFormatFilter === 'one-way' && h.routeFormat !== 'one-way')
          return false;
        if (effectiveFavoriteFilter === 'any') {
          if ((favorites[h.id]?.length ?? 0) === 0) return false;
        } else if (effectiveFavoriteFilter !== 'all') {
          if (!(favorites[h.id] || []).includes(effectiveFavoriteFilter)) return false;
        }
        if (!q) return true;
        return (
          h.name.toLowerCase().includes(q) ||
          h.subtitle.toLowerCase().includes(q) ||
          h.codeLabel.toLowerCase().includes(q) ||
          h.region.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'favorites': {
            const fa = favorites[a.id]?.length ?? 0;
            const fb = favorites[b.id]?.length ?? 0;
            return fb - fa || b.spectacularity - a.spectacularity;
          }
          case 'spectacularity':
            return b.spectacularity - a.spectacularity || a.difficulty - b.difficulty;
          case 'difficulty-desc':
            return b.difficulty - a.difficulty || b.spectacularity - a.spectacularity;
          case 'difficulty-asc':
            return a.difficulty - b.difficulty || b.spectacularity - a.spectacularity;
          case 'value':
            return b.valueScore - a.valueScore;
          case 'car-time': {
            const ta = travelTimes[a.id]?.car.durationMin ?? 9999;
            const tb = travelTimes[b.id]?.car.durationMin ?? 9999;
            return ta - tb;
          }
          case 'bus-time': {
            const ba = travelTimes[a.id]?.bus.durationMin ?? 9999;
            const bb = travelTimes[b.id]?.bus.durationMin ?? 9999;
            return ba - bb;
          }
          case 'pr-number':
            return comparePrCodes(a.prCode, b.prCode);
        }
      });
  }, [hikes, openOnly, busOnly, routeFormatFilter, effectiveFavoriteFilter, favorites, search, sortBy, travelTimes]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-950 p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              Madeira Trail Rankings
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Spectacularity &amp; Difficulty Leaderboard
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Compare all {hikes.length} Madeira hikes with live IFCN status and travel times from{' '}
              <span className="font-semibold text-sky-300">
                {origin.name}
              </span>
              .
            </p>
          </div>
        </div>

        {/* Curated Podium Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Top Spectacular Open */}
          <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-b from-amber-500/10 to-slate-900/90 p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-4 w-4" />
              Top Spectacular (Open Now)
            </div>
            <div className="space-y-2">
              {topOpenSpectacular.map((h, i) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onOpenOnMap(h)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-left transition-colors hover:border-amber-500/40 hover:bg-slate-900"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 font-mono-num text-xs font-bold text-amber-300">
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {h.codeLabel} · {h.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {h.difficultyTier} · {formatMinutes(travelTimes[h.id]?.car.durationMin)} drive
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-num text-sm font-extrabold text-amber-300">
                    {h.spectacularity.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Best Easy & Scenic */}
          <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-b from-emerald-500/10 to-slate-900/90 p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Zap className="h-4 w-4" />
              Highest Reward / Lowest Effort
            </div>
            <div className="space-y-2">
              {topEasyReward.map((h, i) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onOpenOnMap(h)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-left transition-colors hover:border-emerald-500/40 hover:bg-slate-900"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 font-mono-num text-xs font-bold text-emerald-300">
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {h.codeLabel} · {h.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        Diff {h.difficulty.toFixed(1)} · Spec {h.spectacularity.toFixed(1)}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-bold text-teal-300">
                    {h.difficultyTier}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Toughest Challenges */}
          <div className="rounded-2xl border border-rose-500/25 bg-gradient-to-b from-rose-500/10 to-slate-900/90 p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-300">
              <Flame className="h-4 w-4" />
              Toughest Mountain Challenges
            </div>
            <div className="space-y-2">
              {toughestHikes.map((h, i) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onOpenOnMap(h)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-left transition-colors hover:border-rose-500/40 hover:bg-slate-900"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 font-mono-num text-xs font-bold text-rose-300">
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {h.codeLabel} · {h.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        +{h.elevationGainM} m · {h.totalDistanceKm} km
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-num text-sm font-extrabold text-rose-300">
                    {h.difficulty.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filter & Sort Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter trails..."
                className="w-48 rounded-xl border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setOpenOnly((v) => !v)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                openOnly
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'bg-slate-800/80 text-slate-400 hover:text-white'
              }`}
            >
              Open Only
            </button>

            <button
              type="button"
              onClick={() => setBusOnly((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                busOnly
                  ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40'
                  : 'bg-slate-800/80 text-slate-400 hover:text-white'
              }`}
            >
              <Bus className="h-3.5 w-3.5" />
              Bus / Shuttle
            </button>

            <button
              type="button"
              onClick={() =>
                setRouteFormatFilter((cur) =>
                  cur === 'round-trip' ? 'all' : 'round-trip'
                )
              }
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                routeFormatFilter === 'round-trip'
                  ? 'bg-teal-500/20 text-teal-200 ring-1 ring-teal-500/40'
                  : 'bg-slate-800/80 text-slate-400 hover:text-white'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Round-Trip
            </button>

            <button
              type="button"
              onClick={() =>
                setRouteFormatFilter((cur) =>
                  cur === 'one-way' ? 'all' : 'one-way'
                )
              }
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                routeFormatFilter === 'one-way'
                  ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/40'
                  : 'bg-slate-800/80 text-slate-400 hover:text-white'
              }`}
            >
              <ArrowRight className="h-3.5 w-3.5" />
              One-Way
            </button>

            <button
              type="button"
              onClick={() =>
                setFavoriteFilter((cur) => (cur === 'any' ? 'all' : 'any'))
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                effectiveFavoriteFilter === 'any'
                  ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                  : 'bg-slate-800/80 text-slate-400 hover:text-white'
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  effectiveFavoriteFilter === 'any' ? 'fill-rose-400 text-rose-400' : ''
                }`}
              />
              Family ({totalFamilyFavoritedHikes})
            </button>

            {activeMember && (
              <button
                type="button"
                onClick={() =>
                  setFavoriteFilter((cur) =>
                    cur === activeMember.id ? 'all' : activeMember.id
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  effectiveFavoriteFilter === activeMember.id
                    ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-500/40'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeMember.color }}
                />
                {activeMember.name}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'spectacularity', label: 'Spectacularity' },
              { id: 'favorites', label: 'Most Favorited' },
              { id: 'difficulty-desc', label: 'Hardest' },
              { id: 'difficulty-asc', label: 'Easiest' },
              { id: 'value', label: 'Best Value' },
              { id: 'car-time', label: 'Fastest Car' },
              { id: 'bus-time', label: 'Fastest Bus' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setSortBy(pill.id as SortOption)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                  sortBy === pill.id
                    ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                    : 'bg-slate-950/70 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Full Comparison Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-800/90 bg-slate-900/50 shadow-xl">
          <table className="w-full min-w-[940px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/90 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-3 py-3 text-center w-12">#</th>
                <th className="px-3 py-3">Trail</th>
                <th className="px-3 py-3">
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <Heart className="h-3.5 w-3.5" />
                    Favs
                  </span>
                </th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 w-40">Spectacularity</th>
                <th className="px-3 py-3 w-40">Difficulty</th>
                <th className="px-3 py-3">Stats</th>
                <th className="px-3 py-3">
                  <span className="inline-flex items-center gap-1 text-sky-300">
                    <Car className="h-3.5 w-3.5" />
                    Car
                  </span>
                </th>
                <th className="px-3 py-3">
                  <span className="inline-flex items-center gap-1 text-teal-300">
                    <Bus className="h-3.5 w-3.5" />
                    Bus
                  </span>
                </th>
                <th className="px-3 py-3 text-right">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSorted.map((hike, idx) => {
                const statusMeta = getStatusMeta(hike.status);
                const diffMeta = getDifficultyMeta(hike.difficultyTier);
                const formatMeta = getRouteFormatMeta(hike.routeFormat);
                const travel = travelTimes[hike.id];
                const favIds = favorites[hike.id] || [];
                const favMembers = favIds
                  .map((id) => membersById.get(id))
                  .filter((m): m is FamilyMember => Boolean(m));
                const isMine = activeMemberId
                  ? favIds.includes(activeMemberId)
                  : false;

                return (
                  <tr
                    key={hike.id}
                    onClick={() => onOpenOnMap(hike)}
                    className="group cursor-pointer transition-colors hover:bg-slate-800/50"
                  >
                    <td className="px-3 py-3 text-center font-mono-num font-bold text-slate-500">
                      {idx + 1}
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="shrink-0 rounded-md bg-slate-800 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-slate-200 ring-1 ring-slate-700">
                          {hike.codeLabel}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                              {hike.name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${formatMeta.badgeClass}`}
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
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {hike.region}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(hike);
                          }}
                          title={
                            activeMember
                              ? isMine
                                ? `Remove from ${activeMember.name}'s favorites`
                                : `Favorite as ${activeMember.name}`
                              : 'Select your name to favorite'
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
                            isMine
                              ? 'border-rose-500/45 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                              : favMembers.length > 0
                                ? 'border-rose-500/25 bg-rose-500/10 text-rose-200 hover:border-rose-500/45'
                                : 'border-slate-700/80 bg-slate-800/70 text-slate-400 hover:border-rose-500/40 hover:text-rose-300'
                          }`}
                        >
                          <Heart
                            className={`h-3 w-3 ${
                              isMine
                                ? 'fill-rose-400 text-rose-400'
                                : favMembers.length > 0
                                  ? 'fill-rose-400/50 text-rose-300'
                                  : ''
                            }`}
                          />
                          {favMembers.length > 0 && (
                            <span className="font-mono-num">{favMembers.length}</span>
                          )}
                        </button>

                        {favMembers.length > 0 && (
                          <div className="flex -space-x-1">
                            {favMembers.slice(0, 3).map((m) => (
                              <span
                                key={m.id}
                                title={m.name}
                                className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white ring-1 ring-slate-950"
                                style={{ backgroundColor: m.color }}
                              >
                                {getMemberInitials(m.name)}
                              </span>
                            ))}
                            {favMembers.length > 3 && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-700 text-[9px] font-bold text-slate-200 ring-1 ring-slate-950">
                                +{favMembers.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.shortLabel}
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="w-8 font-mono-num text-sm font-extrabold text-amber-300">
                          {hike.spectacularity.toFixed(1)}
                        </span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-300"
                            style={{ width: `${hike.spectacularity * 10}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-16 text-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${diffMeta.badgeClass}`}
                        >
                          {hike.difficultyTier}
                        </span>
                        <span className="font-mono-num font-bold text-slate-200">
                          {hike.difficulty.toFixed(1)}
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-3 font-mono-num text-slate-300">
                      <div>{hike.totalDistanceKm} km</div>
                      <div className="text-[10px] text-slate-500">
                        +{hike.elevationGainM} m · {hike.durationHours.split(' ')[0]}h
                      </div>
                    </td>

                    <td className="px-3 py-3 font-mono-num">
                      <div className="font-semibold text-sky-300">
                        {formatMinutes(travel?.car.durationMin)}
                      </div>
                      {travel?.car.distanceKm !== undefined && (
                        <div className="text-[10px] text-slate-500">
                          {travel.car.distanceKm} km
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3">
                      {(() => {
                        const compactCost = formatCompactOneWayCost(
                          travel?.bus,
                          travel?.car.taxiCost
                        );
                        return travel?.bus.accessible ? (
                          <div title={compactCost?.tooltip}>
                            <div className="flex items-baseline gap-1.5 font-mono-num">
                              <span className="font-semibold text-teal-300">
                                {formatMinutes(travel.bus.durationMin)}
                              </span>
                              {compactCost && (
                                <span className="text-[10px] font-semibold text-emerald-300/90">
                                  {compactCost.label}
                                </span>
                              )}
                            </div>
                            <div className="max-w-[155px] truncate text-[10px] text-slate-500">
                              {travel.bus.lines[0]}
                            </div>
                          </div>
                        ) : (
                          <div title={compactCost?.tooltip}>
                            <div className="text-slate-500">No direct bus</div>
                            {compactCost && (
                              <div className="font-mono-num text-[10px] font-medium text-amber-300/85">
                                Taxi {compactCost.label}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={buildGoogleMapsUrl(
                            origin,
                            hike.start,
                            travel?.bus.mode === 'walk' ? 'walking' : 'driving'
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={`Open Google Maps directions from ${origin.name} to ${hike.startName}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/20 hover:text-sky-100"
                        >
                          <Navigation className="h-3 w-3" />
                          Directions
                        </a>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenOnMap(hike);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-emerald-500/50 hover:bg-emerald-500/15 hover:text-emerald-300"
                        >
                          <MapPin className="h-3 w-3" />
                          Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredSorted.length === 0 && (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Mountain className="mb-2 h-8 w-8 text-slate-600" />
              <p className="text-sm font-semibold text-slate-300">
                No trails match these filters
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
