import {
  AlertTriangle,
  Bus,
  Car,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Footprints,
  Heart,
  Mountain,
  Navigation,
  ParkingCircle,
  Plus,
  ShieldAlert,
  Sparkles,
  Ticket,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import type {
  DrivingRoute,
  FamilyMember,
  Hike,
  HikesMeta,
  HikeTravelTime,
  Origin,
} from '../types';
import {
  buildGoogleMapsUrl,
  formatMinutes,
  getDifficultyMeta,
  getMemberInitials,
  getStatusMeta,
  getTypeLabel,
} from '../utils/format';

interface HikeDetailDrawerProps {
  hike: Hike | null;
  totalHikes: number;
  origin: Origin;
  travelTime: HikeTravelTime | null;
  drivingRoute: DrivingRoute | null;
  loadingRoute: boolean;
  showDrivingRoute: boolean;
  onToggleDrivingRoute: () => void;
  meta: HikesMeta | null;
  onClose: () => void;
  members: FamilyMember[];
  favoritedByMemberIds: string[];
  activeMember: FamilyMember | null;
  onToggleFavorite: (hike: Hike, memberId?: string) => void;
  onOpenMemberPicker: () => void;
}

function MeterDots({ value, max = 5, activeClass }: { value: number; max?: number; activeClass: string }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: max }).map((_, i) => (
        <span
          key={i}
          className={`h-1.5 w-4 rounded-full ${
            i < value ? activeClass : 'bg-slate-800'
          }`}
        />
      ))}
    </div>
  );
}

export function HikeDetailDrawer({
  hike,
  totalHikes,
  origin,
  travelTime,
  drivingRoute,
  loadingRoute,
  showDrivingRoute,
  onToggleDrivingRoute,
  meta,
  onClose,
  members,
  favoritedByMemberIds,
  activeMember,
  onToggleFavorite,
  onOpenMemberPicker,
}: HikeDetailDrawerProps) {
  if (!hike) return null;

  const statusMeta = getStatusMeta(hike.status);
  const diffMeta = getDifficultyMeta(hike.difficultyTier);

  const carDuration = drivingRoute?.durationMin ?? travelTime?.car.durationMin;
  const carDistance = drivingRoute?.distanceKm ?? travelTime?.car.distanceKm;
  const bus = travelTime?.bus;

  const carMapsUrl = buildGoogleMapsUrl(origin, hike.start, 'driving');
  const transitMapsUrl = buildGoogleMapsUrl(origin, hike.start, 'transit');
  const walkMapsUrl = buildGoogleMapsUrl(origin, hike.start, 'walking');
  const isWalkable = bus?.mode === 'walk' || (carDistance !== undefined && carDistance <= 3.5);
  const isMyFav = Boolean(activeMember && favoritedByMemberIds.includes(activeMember.id));

  return (
    <aside className="fixed inset-x-0 bottom-0 top-14 z-40 flex flex-col border-l border-slate-800/90 bg-slate-950/96 shadow-2xl shadow-black/80 backdrop-blur-2xl sm:inset-x-auto sm:right-0 sm:w-[440px] lg:w-[460px]">
      {/* Sticky Top Header */}
      <div className="shrink-0 border-b border-slate-800/90 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-4">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-lg bg-slate-800 px-2 py-0.5 font-mono-num text-xs font-bold text-white ring-1 ring-slate-700">
              {hike.codeLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`}
              />
              {statusMeta.label}
            </span>
            <span className="rounded-full bg-slate-800/90 px-2 py-0.5 text-[11px] font-medium text-slate-300">
              {getTypeLabel(hike.type)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(hike)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                isMyFav
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-rose-500/45 hover:bg-rose-500/10 hover:text-rose-200'
              }`}
              title={
                activeMember
                  ? isMyFav
                    ? `Remove favorite for ${activeMember.name}`
                    : `Favorite as ${activeMember.name}`
                  : 'Pick your name to favorite this hike'
              }
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  isMyFav ? 'fill-rose-400 text-rose-400' : ''
                }`}
              />
              <span>{isMyFav ? 'Favorited' : 'Favorite'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-800 bg-slate-900 p-1.5 text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white"
              title="Close details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <h2 className="font-display text-xl font-extrabold leading-tight text-white">
          {hike.name}
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          {hike.subtitle} · <span className="text-slate-300">{hike.region}</span>
        </p>

        {/* Quick Google Maps Directions Bar */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <a
            href={carMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-100 shadow-sm transition-colors hover:border-sky-400/70 hover:bg-sky-500/30"
            title={`Open driving directions in Google Maps from ${origin.name} to ${hike.startName}`}
          >
            <Navigation className="h-3.5 w-3.5 text-sky-300" />
            <span>Directions in Google Maps</span>
            {carDuration !== undefined && (
              <span className="font-mono-num text-[11px] font-semibold text-sky-300">
                ({formatMinutes(carDuration)})
              </span>
            )}
            <ExternalLink className="h-3 w-3 text-sky-300" />
          </a>

          {isWalkable && (
            <a
              href={walkMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
              title={`Open walking directions in Google Maps from ${origin.name} to ${hike.startName}`}
            >
              <Footprints className="h-3.5 w-3.5" />
              <span>Walk</span>
            </a>
          )}

          <a
            href={transitMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/35 bg-teal-500/15 px-2.5 py-2 text-xs font-semibold text-teal-200 transition-colors hover:bg-teal-500/25"
            title={`Open public transit directions in Google Maps from ${origin.name} to ${hike.startName}`}
          >
            <Bus className="h-3.5 w-3.5" />
            <span>Transit</span>
          </a>
        </div>

        {/* Official Status Notice Banner */}
        {(hike.status === 'closed' || hike.status === 'restricted' || hike.statusNotice) && (
          <div
            className={`mt-3 flex items-start gap-2 rounded-xl border p-2.5 text-xs leading-relaxed ${
              hike.status === 'closed'
                ? 'border-rose-500/35 bg-rose-950/40 text-rose-200'
                : hike.status === 'restricted'
                ? 'border-amber-500/35 bg-amber-950/35 text-amber-200'
                : 'border-slate-700/80 bg-slate-900/70 text-slate-300'
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <div>
                <span className="font-semibold">
                  {hike.statusSource === 'ifcn-live'
                    ? 'Live IFCN Notice: '
                    : 'Trail Advisory: '}
                </span>
                {hike.statusNotice || 'Check official IFCN portal before departure.'}
              </div>
              {hike.statusNoticeOriginal && (
                <details className="mt-1.5 text-[11px] opacity-80">
                  <summary className="cursor-pointer select-none font-medium hover:opacity-100">
                    Original Portuguese (IFCN)
                  </summary>
                  <p className="mt-1 italic leading-snug opacity-90">
                    {hike.statusNoticeOriginal}
                  </p>
                </details>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Family Favorites Section */}
        <section className="rounded-2xl border border-rose-500/20 bg-slate-900/70 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
              <Heart className="h-3.5 w-3.5 text-rose-400" />
              Family Favorites
              {favoritedByMemberIds.length > 0 && (
                <span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 font-mono-num text-[10px] text-rose-200">
                  {favoritedByMemberIds.length}
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={onOpenMemberPicker}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-300 transition-colors hover:border-rose-400/50 hover:text-white"
            >
              <Plus className="h-3 w-3" />
              {members.length > 0 ? 'Add / Switch' : 'Add Family Member'}
            </button>
          </div>

          {members.length === 0 ? (
            <p className="text-xs text-slate-400">
              Add your name or family members to tap and vote on favorite hikes together.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {members.map((member) => {
                const liked = favoritedByMemberIds.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onToggleFavorite(hike, member.id)}
                    title={
                      liked
                        ? `Remove ${member.name}'s favorite`
                        : `Mark as favorite for ${member.name}`
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all ${
                      liked
                        ? 'border-rose-400/60 bg-rose-500/20 text-white shadow-sm'
                        : 'border-slate-800 bg-slate-950/75 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-extrabold text-slate-950"
                      style={{ backgroundColor: member.color }}
                    >
                      {getMemberInitials(member.name)}
                    </span>
                    <span>{member.name}</span>
                    <Heart
                      className={`h-3 w-3 ${
                        liked ? 'fill-rose-400 text-rose-400' : 'text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>
        {/* Rankings Showcase: Spectacularity & Difficulty */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Spectacularity Card */}
          <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/10 via-slate-900/90 to-slate-900 p-3">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                Spectacularity
              </span>
              <span className="font-mono-num text-amber-200/80">
                #{hike.spectacularityRank}/{totalHikes}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="font-display text-2xl font-extrabold text-white">
                {hike.spectacularity.toFixed(1)}
              </span>
              <span className="text-xs text-slate-400">/ 10</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-300"
                style={{ width: `${hike.spectacularity * 10}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] leading-snug text-slate-300">
              {hike.spectacularityReason}
            </p>
          </div>

          {/* Difficulty Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              <span className="flex items-center gap-1">
                <Mountain className="h-3.5 w-3.5 text-emerald-400" />
                Difficulty
              </span>
              <span className="font-mono-num text-slate-400">
                #{hike.difficultyRank}/{totalHikes}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <div className="flex items-baseline gap-1">
                <span className="font-display text-2xl font-extrabold text-white">
                  {hike.difficulty.toFixed(1)}
                </span>
                <span className="text-xs text-slate-400">/ 10</span>
              </div>
              <span
                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${diffMeta.badgeClass}`}
              >
                {hike.difficultyTier}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full ${diffMeta.barClass}`}
                style={{ width: `${hike.difficulty * 10}%` }}
              />
            </div>
            <div className="mt-2.5 space-y-1 text-[10px] text-slate-400">
              <div className="flex items-center justify-between">
                <span>Stamina</span>
                <MeterDots
                  value={hike.difficultyFactors.stamina}
                  activeClass="bg-emerald-400"
                />
              </div>
              <div className="flex items-center justify-between">
                <span>Exposure</span>
                <MeterDots
                  value={hike.difficultyFactors.exposure}
                  activeClass="bg-amber-400"
                />
              </div>
              <div className="flex items-center justify-between">
                <span>Terrain</span>
                <MeterDots
                  value={hike.difficultyFactors.terrain}
                  activeClass="bg-sky-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Getting There from Predefined Spot */}
        <section className="rounded-2xl border border-sky-500/25 bg-slate-900/75 p-3.5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                <Navigation className="h-3.5 w-3.5" />
                Getting There from {origin.shortName || origin.name}
              </h3>
              <p className="text-[11px] text-slate-400">
                To trailhead: {hike.startName}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleDrivingRoute}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                showDrivingRoute
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white'
              }`}
              title="Toggle driving route polyline on map"
            >
              {showDrivingRoute ? (
                <Eye className="h-3 w-3" />
              ) : (
                <EyeOff className="h-3 w-3" />
              )}
              Route
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* Car Card */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                    <Car className="h-4 w-4" />
                    By Car
                  </span>
                  {drivingRoute?.source === 'osrm' && (
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-sky-300">
                      Live Road
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-2xl font-extrabold text-white">
                    {loadingRoute && !carDuration
                      ? '…'
                      : formatMinutes(carDuration)}
                  </span>
                  {carDistance !== undefined && (
                    <span className="font-mono-num text-xs text-slate-400">
                      {carDistance} km
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-slate-400">
                  <ParkingCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>{hike.parkingInfo}</span>
                </div>
              </div>

              <a
                href={carMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 transition-colors hover:bg-sky-500/20"
              >
                Drive in Google Maps
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {/* Bus / Transit Card */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-teal-300">
                    <Bus className="h-4 w-4" />
                    By Bus
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                      bus?.accessible
                        ? bus.mode === 'shuttle'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-teal-500/15 text-teal-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {bus?.mode === 'direct'
                      ? 'Direct'
                      : bus?.mode === 'shuttle'
                      ? 'Shuttle'
                      : bus?.mode === 'transfer'
                      ? 'Transfer'
                      : bus?.mode === 'walk'
                      ? 'Walkable'
                      : 'No Bus'}
                  </span>
                </div>

                <div className="mt-2">
                  {bus?.accessible ? (
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-display text-2xl font-extrabold text-white">
                        {formatMinutes(bus.durationMin)}
                      </span>
                      {bus.walkMin > 0 && (
                        <span className="text-[11px] text-slate-400">
                          incl. {bus.walkMin}m walk
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="font-display text-base font-bold text-slate-400">
                      No direct public bus
                    </div>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {(bus?.lines ?? hike.busLines).slice(0, 3).map((line) => (
                    <span
                      key={line}
                      className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-teal-200"
                    >
                      {line}
                    </span>
                  ))}
                </div>

                <p className="mt-2 text-[11px] leading-snug text-slate-400">
                  {bus?.detail ?? hike.busNotes}
                </p>
              </div>

              <a
                href={bus?.mode === 'walk' ? walkMapsUrl : transitMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-500/35 bg-teal-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-teal-300 transition-colors hover:bg-teal-500/20"
              >
                {bus?.mode === 'walk' ? 'Walk in Google Maps' : 'Transit in Google Maps'}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </section>

        {/* Key Trail Stats */}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <Footprints className="h-3 w-3 text-emerald-400" />
              Distance
            </div>
            <div className="mt-1 font-mono-num text-sm font-bold text-white">
              {hike.totalDistanceKm} km
            </div>
            <div className="text-[10px] text-slate-500">
              {hike.isOutAndBack ? `${hike.distanceKm} km each way` : 'Point-to-point'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <Clock className="h-3 w-3 text-sky-400" />
              Hike Time
            </div>
            <div className="mt-1 font-mono-num text-sm font-bold text-white">
              {hike.durationHours.split(' ')[0]} {hike.durationHours.includes('min') ? 'min' : 'h'}
            </div>
            <div className="truncate text-[10px] text-slate-500">
              {hike.durationHours}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <TrendingUp className="h-3 w-3 text-amber-400" />
              Elevation
            </div>
            <div className="mt-1 font-mono-num text-sm font-bold text-white">
              +{hike.elevationGainM} m
            </div>
            <div className="font-mono-num text-[10px] text-slate-500">
              {hike.minAltitudeM}–{hike.maxAltitudeM} m
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <Ticket className="h-3 w-3 text-purple-400" />
              Trail Fee
            </div>
            <div className="mt-1 font-mono-num text-sm font-bold text-white">
              {hike.ifcnFee ? '€3 IFCN' : 'Free'}
            </div>
            <div className="text-[10px] text-slate-500">
              {hike.ifcnFee ? 'Non-residents 12+' : 'No fee required'}
            </div>
          </div>
        </section>

        {/* Description & Highlights */}
        <section className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-3.5 space-y-3">
          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-300">
              About This Hike
            </h3>
            <p className="text-xs leading-relaxed text-slate-300">
              {hike.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {hike.highlights.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200"
              >
                <Zap className="h-2.5 w-2.5 text-emerald-400" />
                {tag}
              </span>
            ))}
          </div>

          {/* Gear & Safety Alerts */}
          {hike.gearAlerts.length > 0 && (
            <div className="border-t border-slate-800/80 pt-2.5">
              <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5" />
                Practical &amp; Safety Notes
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hike.gearAlerts.map((alert) => (
                  <span
                    key={alert}
                    className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200"
                  >
                    {alert}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Start / Finish + Official Links */}
          <div className="border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400 space-y-1">
            <div>
              <span className="font-semibold text-slate-300">Start:</span>{' '}
              {hike.startName}
            </div>
            <div>
              <span className="font-semibold text-slate-300">Finish:</span>{' '}
              {hike.endName}
            </div>
            <div>
              <span className="font-semibold text-slate-300">Managed by:</span>{' '}
              {hike.managingEntity}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {hike.ifcnFee && meta?.simplificaFeeUrl && (
              <a
                href={meta.simplificaFeeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
              >
                <Ticket className="h-3.5 w-3.5" />
                Pay €3 IFCN Fee
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {hike.panelUrl && (
              <a
                href={hike.panelUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700"
              >
                <FileText className="h-3.5 w-3.5" />
                Official IFCN Map
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {meta?.ifcnUrl && (
              <a
                href={meta.ifcnUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
              >
                IFCN Status Page
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </section>
      </div>
    </aside>
  );
}
