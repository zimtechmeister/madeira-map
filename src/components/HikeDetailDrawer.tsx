import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Bus,
  Car,
  CheckCircle2,
  Clock,
  Euro,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Footprints,
  GitBranch,
  Heart,
  MapPin,
  Minus,
  Mountain,
  Navigation,
  ParkingCircle,
  Plus,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  FamilyMember,
  Hike,
  HikesMeta,
  HikeTravelTime,
  Origin,
  PlanLogistics,
  TrailContinuation,
  TransportMode,
} from '../types';
import {
  buildGoogleMapsCoordsUrl,
  buildGoogleMapsUrl,
  formatMinutes,
  getDifficultyMeta,
  getMemberInitials,
  getRouteFormatMeta,
  getStatusMeta,
  getTypeLabel,
} from '../utils/format';
import {
  computeDayTransportCost,
  computeNoCarLegCost,
  formatEurRange,
  GIRO_DAY_PASS_EUR,
  scaleTaxiForTravelers,
} from '../utils/cost';

interface HikeDetailDrawerProps {
  hike: Hike | null;
  allHikes: Hike[];
  totalHikes: number;
  origin: Origin;
  transportMode: TransportMode;
  onChangeTransportMode: (mode: TransportMode) => void;
  travelers: number;
  onChangeTravelers: (n: number) => void;
  selectedContinuationId: string | null;
  onSelectContinuation: (id: string | null) => void;
  onSelectHike: (hike: Hike) => void;
  travelTime: HikeTravelTime | null;
  planLogistics: PlanLogistics | null;
  loadingLogistics: boolean;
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

function MeterDots({
  value,
  max = 5,
  activeClass,
}: {
  value: number;
  max?: number;
  activeClass: string;
}) {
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
  allHikes,
  totalHikes,
  origin,
  transportMode,
  onChangeTransportMode,
  travelers,
  onChangeTravelers,
  selectedContinuationId,
  onSelectContinuation,
  onSelectHike,
  travelTime,
  planLogistics,
  loadingLogistics,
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
  const formatMeta = getRouteFormatMeta(hike.routeFormat);

  const activeContinuation: TrailContinuation | null =
    selectedContinuationId
      ? hike.continuations.find((c) => c.id === selectedContinuationId) ?? null
      : null;

  const returnBackOption =
    hike.continuations.find((c) => c.kind === 'return-back') ?? null;
  const trailContinuations = hike.continuations.filter((c) => c.kind === 'trail');
  const showPlannerSection =
    hike.routeFormat === 'one-way' || trailContinuations.length > 0;

  // Combined hike stats (base hike + selected continuation)
  // Note: for PR 1.2 (isOutAndBack), when continuing onward from Pico Ruivo, base leg is 1-way distance (distanceKm), not round-trip totalDistanceKm!
  const baseDistanceKm =
    activeContinuation && hike.isOutAndBack ? hike.distanceKm : hike.totalDistanceKm;
  const baseDurationMinutes =
    activeContinuation && hike.isOutAndBack
      ? Math.round(hike.durationMinutes * 0.55)
      : hike.durationMinutes;
  const baseElevationGainM = hike.elevationGainM;

  const combinedDistanceKm = activeContinuation
    ? Math.round((baseDistanceKm + activeContinuation.extraDistanceKm) * 10) / 10
    : hike.totalDistanceKm;
  const combinedDurationMin = activeContinuation
    ? baseDurationMinutes + activeContinuation.extraDurationMinutes
    : hike.durationMinutes;
  const combinedElevationGainM = activeContinuation
    ? baseElevationGainM + activeContinuation.extraElevationGainM
    : hike.elevationGainM;

  const effectiveIsRoundTrip =
    planLogistics?.isRoundTrip ??
    (hike.routeFormat === 'loop' ||
      (hike.routeFormat === 'out-and-back' && !activeContinuation) ||
      activeContinuation?.kind === 'return-back');

  const finalEndName =
    activeContinuation?.finalEndName ??
    (effectiveIsRoundTrip ? hike.startName : hike.endAccess?.name || hike.endName);
  const finalEndCoord: [number, number] =
    activeContinuation?.finalEndCoord ??
    (effectiveIsRoundTrip ? hike.start : hike.end);

  const outboundRoute = planLogistics?.outboundRoute ?? null;
  const outboundBus = planLogistics?.outboundBus ?? travelTime?.bus ?? null;
  const outboundCarMin = outboundRoute?.durationMin ?? travelTime?.car.durationMin;
  const outboundCarKm = outboundRoute?.distanceKm ?? travelTime?.car.distanceKm;
  const outboundTaxi = outboundRoute?.taxiCost ?? travelTime?.car.taxiCost ?? null;

  const returnToOriginRoute = planLogistics?.returnToOriginRoute ?? null;
  const returnToOriginBus = planLogistics?.returnToOriginBus ?? null;
  const returnToOriginTaxi = returnToOriginRoute?.taxiCost ?? null;
  const returnToStartRoute = planLogistics?.returnToStartRoute ?? null;
  const returnToStartBus = planLogistics?.returnToStartBus ?? null;
  const returnToStartTaxi = returnToStartRoute?.taxiCost ?? null;

  // Approximate taxi / bus cost calculations (only included when taxi/bus/shuttle is part of the plan)
  const dayCost = computeDayTransportCost({
    transportMode,
    isRoundTrip: effectiveIsRoundTrip,
    outboundBus,
    outboundTaxi,
    returnToOriginBus,
    returnToOriginTaxi,
    returnToStartBus,
    returnToStartTaxi,
    travelers,
  });

  const step1NoCarCost =
    transportMode === 'no-car'
      ? computeNoCarLegCost(outboundBus, outboundTaxi, travelers)
      : null;

  const step1TaxiAlt = outboundTaxi
    ? scaleTaxiForTravelers(outboundTaxi, travelers)
    : null;

  const step3NoCarCost =
    transportMode === 'no-car'
      ? computeNoCarLegCost(
          effectiveIsRoundTrip ? outboundBus : returnToOriginBus,
          effectiveIsRoundTrip ? outboundTaxi : returnToOriginTaxi,
          travelers
        )
      : null;

  const step3ReturnHomeTaxiAlt = returnToOriginTaxi
    ? scaleTaxiForTravelers(returnToOriginTaxi, travelers)
    : null;

  const step3RecoveryTaxi =
    transportMode === 'car' && !effectiveIsRoundTrip && returnToStartTaxi
      ? scaleTaxiForTravelers(returnToStartTaxi, travelers)
      : null;

  const step3RecoveryBusCost =
    transportMode === 'car' &&
    !effectiveIsRoundTrip &&
    returnToStartBus?.accessible &&
    returnToStartBus.cost
      ? returnToStartBus.cost
      : null;

  // Total door-to-door day duration estimate
  const outboundLegMin =
    transportMode === 'car'
      ? outboundCarMin
      : outboundBus?.accessible && outboundBus.durationMin !== null
      ? outboundBus.durationMin
      : outboundCarMin;

  const returnLegMin = (() => {
    if (effectiveIsRoundTrip) return outboundLegMin;
    if (transportMode === 'car') {
      // Recovery to car (taxi/road) + driving car home from start
      const recoveryMin = returnToStartRoute?.durationMin ?? 0;
      const driveHomeMin = outboundCarMin ?? 0;
      return recoveryMin && driveHomeMin ? recoveryMin + driveHomeMin : undefined;
    }
    if (returnToOriginBus?.accessible && returnToOriginBus.durationMin !== null) {
      return returnToOriginBus.durationMin;
    }
    return returnToOriginRoute?.durationMin ?? undefined;
  })();

  const totalDayMinutes =
    outboundLegMin !== undefined && returnLegMin !== undefined
      ? outboundLegMin + combinedDurationMin + returnLegMin
      : undefined;

  const carMapsUrl = buildGoogleMapsUrl(origin, hike.start, 'driving');
  const transitMapsUrl = buildGoogleMapsUrl(origin, hike.start, 'transit');
  const walkMapsUrl = buildGoogleMapsUrl(origin, hike.start, 'walking');
  const returnHomeDriveUrl = buildGoogleMapsCoordsUrl(
    finalEndCoord,
    [origin.lat, origin.lon],
    'driving'
  );
  const returnHomeTransitUrl = buildGoogleMapsCoordsUrl(
    finalEndCoord,
    [origin.lat, origin.lon],
    'transit'
  );
  const returnToCarDriveUrl = buildGoogleMapsCoordsUrl(
    finalEndCoord,
    hike.start,
    'driving'
  );
  const returnToCarTransitUrl = buildGoogleMapsCoordsUrl(
    finalEndCoord,
    hike.start,
    'transit'
  );

  const isWalkable =
    outboundBus?.mode === 'walk' ||
    (outboundCarKm !== undefined && outboundCarKm <= 3.5);
  const isMyFav = Boolean(
    activeMember && favoritedByMemberIds.includes(activeMember.id)
  );

  const approachHikes = (hike.approachHikeIds || [])
    .map((id) => allHikes.find((h) => h.id === id))
    .filter((h): h is Hike => Boolean(h));

  const targetContinuationHike = activeContinuation?.targetHikeId
    ? allHikes.find((h) => h.id === activeContinuation.targetHikeId) ?? null
    : null;

  return (
    <aside className="fixed inset-x-0 bottom-0 top-14 z-40 flex flex-col border-l border-slate-800/90 bg-slate-950/96 shadow-2xl shadow-black/80 backdrop-blur-2xl sm:inset-x-auto sm:right-0 sm:w-[450px] lg:w-[475px]">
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
              <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${formatMeta.badgeClass}`}
            >
              {hike.routeFormat === 'loop' ? (
                <RotateCw className="h-3 w-3" />
              ) : hike.routeFormat === 'out-and-back' ? (
                <ArrowLeftRight className="h-3 w-3" />
              ) : (
                <ArrowRight className="h-3 w-3" />
              )}
              {formatMeta.label}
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

        {/* Official Status Notice Banner */}
        {(hike.status === 'closed' ||
          hike.status === 'restricted' ||
          hike.statusNotice) && (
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
        {/* No-Road Trailhead Start Warning (e.g. PR 1.1 / PR 1.3 starting at Pico Ruivo) */}
        {!hike.startRoadAccess && (
          <section className="rounded-2xl border border-amber-500/35 bg-amber-950/25 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="text-xs leading-relaxed text-amber-100">
                <div className="font-bold text-amber-200">
                  No road access at start ({hike.startName})
                </div>
                <p className="mt-0.5 text-amber-200/85">
                  {hike.startAccessNote ||
                    'This trail starts at a mountain junction without road access. Approach via a connecting hike first.'}
                </p>
              </div>
            </div>
            {approachHikes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {approachHikes.map((ah) => (
                  <button
                    key={ah.id}
                    type="button"
                    onClick={() => onSelectHike(ah)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-100 transition-colors hover:bg-amber-500/25"
                  >
                    <GitBranch className="h-3 w-3 text-amber-300" />
                    Plan starting from {ah.codeLabel} ({ah.startName.split('(')[0].trim()})
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Interactive Route & Continuation Planner (for One-Way Hikes & Trail Junctions like Pico Ruivo) */}
        {showPlannerSection && (
          <section className="rounded-2xl border border-violet-500/30 bg-gradient-to-b from-violet-950/30 via-slate-900/90 to-slate-900/90 p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-200">
                  <GitBranch className="h-3.5 w-3.5 text-violet-400" />
                  {!hike.endRoadAccess
                    ? `How to Continue from ${hike.endName.split('(')[0].trim()}`
                    : hike.routeFormat === 'one-way'
                    ? 'One-Way Finish & Onward Options'
                    : `Optional: Continue On from ${hike.endName.split('(')[0].trim()}`}
                </h3>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                  {!hike.endRoadAccess
                    ? `${hike.endName} has no road or bus exit — pick an onward trail or turn back to plan your return.`
                    : hike.routeFormat === 'one-way'
                    ? `Finishes at ${hike.endName} (different from start). Choose to exit there, extend onto a linked trail, or hike back.`
                    : `Normally an out-and-back hike, or continue onward from ${hike.endName} to turn it into a traverse.`}
                </p>
              </div>
            </div>

            {/* Option Cards */}
            <div className="space-y-2">
              {/* Base Option when finish HAS road access OR base hike is out-and-back */}
              {(hike.endRoadAccess || hike.routeFormat === 'out-and-back') && (
                <button
                  type="button"
                  onClick={() => onSelectContinuation(null)}
                  className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                    selectedContinuationId === null
                      ? 'border-emerald-400/70 bg-emerald-950/35 ring-1 ring-emerald-400/35'
                      : 'border-slate-800 bg-slate-950/70 hover:border-slate-700 hover:bg-slate-900/90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          selectedContinuationId === null
                            ? 'border-emerald-400 bg-emerald-400/20'
                            : 'border-slate-600'
                        }`}
                      >
                        {selectedContinuationId === null && (
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        )}
                      </span>
                      <span className="truncate text-xs font-bold text-white">
                        {hike.routeFormat === 'out-and-back'
                          ? `Standard Out & Back → ${hike.startName.split('(')[0].trim()}`
                          : `Finish at ${hike.endName.split('(')[0].trim()} (One-Way)`}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-md bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-slate-300">
                      {hike.totalDistanceKm} km
                    </span>
                  </div>
                  <p className="mt-1 pl-6 text-[11px] text-slate-400">
                    {hike.routeFormat === 'out-and-back'
                      ? 'Turn around at the summit/end and walk back to your start.'
                      : hike.endAccess?.returnNotes ||
                        `Exit directly at ${hike.endName} and plan your return transport.`}
                  </p>
                </button>
              )}

              {/* Curated Continuations & Turn-Back Options */}
              {hike.continuations.map((cont) => {
                const isSelected = selectedContinuationId === cont.id;
                const targetStatusMeta = cont.targetStatus
                  ? getStatusMeta(cont.targetStatus)
                  : null;
                const totalKm =
                  Math.round(
                    ((hike.isOutAndBack ? hike.distanceKm : hike.totalDistanceKm) +
                      cont.extraDistanceKm) *
                      10
                  ) / 10;

                return (
                  <div
                    key={cont.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectContinuation(cont.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectContinuation(cont.id);
                      }
                    }}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition-all ${
                      isSelected
                        ? cont.targetStatus === 'closed'
                          ? 'border-rose-400/70 bg-rose-950/35 ring-1 ring-rose-400/35'
                          : 'border-violet-400/75 bg-violet-950/40 ring-1 ring-violet-400/35'
                        : 'border-slate-800 bg-slate-950/70 hover:border-slate-700 hover:bg-slate-900/90'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            isSelected
                              ? 'border-violet-400 bg-violet-400/20'
                              : 'border-slate-600'
                          }`}
                        >
                          {isSelected && (
                            <span className="h-2 w-2 rounded-full bg-violet-400" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-white">
                              {cont.label}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                                cont.recommended
                                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30'
                                  : cont.kind === 'return-back'
                                  ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
                                  : 'bg-violet-500/15 text-violet-200 ring-1 ring-violet-400/30'
                              }`}
                            >
                              {cont.badge}
                            </span>
                            {targetStatusMeta && cont.kind === 'trail' && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${targetStatusMeta.badgeClass}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${targetStatusMeta.dotClass}`}
                                />
                                {cont.targetCodeLabel} {targetStatusMeta.shortLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right font-mono-num">
                        <div className="text-[11px] font-bold text-violet-200">
                          {totalKm} km
                        </div>
                        <div className="text-[10px] text-slate-400">
                          +{cont.extraDistanceKm} km
                        </div>
                      </div>
                    </div>

                    <p className="mt-1 pl-6 text-[11px] leading-snug text-slate-300/90">
                      {cont.summary}
                    </p>

                    {isSelected && cont.targetStatus === 'closed' && (
                      <div className="mt-2 ml-6 flex items-start gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/50 px-2.5 py-1.5 text-[11px] text-rose-200">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span>
                          <strong>{cont.targetCodeLabel} is currently closed by IFCN.</strong>{' '}
                          {cont.targetStatusNotice || 'Choose another exit option.'}
                        </span>
                      </div>
                    )}

                    {isSelected && targetContinuationHike && (
                      <div className="mt-2 ml-6 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span>
                          Adds ~{formatMinutes(cont.extraDurationMinutes)} · +
                          {cont.extraElevationGainM} m climb
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectHike(targetContinuationHike);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 font-semibold text-slate-200 hover:border-violet-400/50 hover:text-white"
                        >
                          Inspect {targetContinuationHike.codeLabel}
                          <ArrowRight className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Combined Hike Stats Strip when chained or return-back is active */}
            {activeContinuation && (
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-violet-400/25 bg-slate-950/80 p-2.5 text-center">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Combined Distance
                  </div>
                  <div className="mt-0.5 font-mono-num text-sm font-extrabold text-white">
                    {combinedDistanceKm} km
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Est. Hike Time
                  </div>
                  <div className="mt-0.5 font-mono-num text-sm font-extrabold text-violet-200">
                    {formatMinutes(combinedDurationMin)}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Total Climbing
                  </div>
                  <div className="mt-0.5 font-mono-num text-sm font-extrabold text-amber-300">
                    +{combinedElevationGainM} m
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Smart Day Logistics & Getting Back (Adapts to Rental Car vs. No Car) */}
        <section className="rounded-2xl border border-sky-500/25 bg-slate-900/75 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                <Navigation className="h-3.5 w-3.5" />
                Day Logistics from {origin.shortName || origin.name}
              </h3>
              {totalDayMinutes !== undefined && (
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Est. door-to-door day:{' '}
                  <span className="font-mono-num font-bold text-slate-200">
                    ~{formatMinutes(totalDayMinutes)}
                  </span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {/* Synchronized Car / No Car Mode Switch */}
              <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-950/90 p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeTransportMode('car')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold transition-all ${
                    transportMode === 'car'
                      ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Car className="h-3 w-3" />
                  Car
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTransportMode('no-car')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold transition-all ${
                    transportMode === 'no-car'
                      ? 'bg-teal-500/25 text-teal-200 ring-1 ring-teal-400/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Bus className="h-3 w-3" />
                  No Car
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleDrivingRoute}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${
                  showDrivingRoute
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                    : 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white'
                }`}
                title="Toggle road routes on map"
              >
                {showDrivingRoute ? (
                  <Eye className="h-3 w-3" />
                ) : (
                  <EyeOff className="h-3 w-3" />
                )}
                Map
              </button>
            </div>
          </div>

          {/* Approximate Taxi / Bus Cost Summary (only shown when taxi, bus, or shuttle is included) */}
          {dayCost.included &&
            dayCost.primaryMinEur !== undefined &&
            dayCost.primaryMaxEur !== undefined && (
              <div
                className={`rounded-xl border p-2.5 space-y-1.5 ${
                  dayCost.reason === 'car-recovery'
                    ? 'border-amber-500/35 bg-amber-950/25'
                    : 'border-emerald-500/30 bg-emerald-950/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Euro
                      className={`h-3.5 w-3.5 shrink-0 ${
                        dayCost.reason === 'car-recovery'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                      }`}
                    />
                    <span
                      className={`truncate text-[10px] font-bold uppercase tracking-wider ${
                        dayCost.reason === 'car-recovery'
                          ? 'text-amber-200'
                          : 'text-emerald-200'
                      }`}
                    >
                      {dayCost.title}
                    </span>
                  </div>

                  {/* Compact Traveler Count Stepper (1–8) */}
                  <div
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/90 px-1.5 py-0.5"
                    title="Adjust number of travelers to scale bus tickets and split taxi/Bolt cost"
                  >
                    <Users className="h-3 w-3 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => onChangeTravelers(Math.max(1, travelers - 1))}
                      disabled={travelers <= 1}
                      aria-label="Decrease travelers"
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-35"
                    >
                      <Minus className="h-2.5 w-2.5" />
                    </button>
                    <span className="min-w-[1.25rem] text-center font-mono-num text-[11px] font-bold text-white">
                      {travelers}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeTravelers(Math.min(8, travelers + 1))}
                      disabled={travelers >= 8}
                      aria-label="Increase travelers"
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-35"
                    >
                      <Plus className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>

                {/* Primary Cost Row */}
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100">
                      {dayCost.primaryLabel}
                    </div>
                    {dayCost.primaryDetail && (
                      <div className="text-[10px] text-slate-400">
                        {dayCost.primaryDetail}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right font-mono-num">
                    <div
                      className={`text-sm font-extrabold ${
                        dayCost.reason === 'car-recovery'
                          ? 'text-amber-200'
                          : 'text-emerald-200'
                      }`}
                    >
                      {formatEurRange(dayCost.primaryMinEur, dayCost.primaryMaxEur)}
                    </div>
                    {dayCost.perPersonRange && (
                      <div className="text-[10px] text-slate-400">
                        {dayCost.perPersonRange}
                      </div>
                    )}
                  </div>
                </div>

                {/* GIRO 24h Pass Money-Saver Tip */}
                {dayCost.giroPassTip && (
                  <div className="rounded-lg border border-teal-500/25 bg-teal-950/35 px-2 py-1 text-[10px] text-teal-200">
                    Tip: A 24h island-wide SIGA GIRO pass is{' '}
                    <span className="font-mono-num font-bold">
                      €{GIRO_DAY_PASS_EUR.toFixed(2)}/person
                    </span>
                    {travelers > 1 && (
                      <span className="font-mono-num text-teal-300/90">
                        {' '}
                        (€{(GIRO_DAY_PASS_EUR * travelers).toFixed(2)} for {travelers})
                      </span>
                    )}{' '}
                    + €0.50 card.
                  </div>
                )}

                {/* Secondary Alternative Comparison (Bus option or All-Taxi comparison) */}
                {dayCost.secondaryLabel && dayCost.secondaryRange && (
                  <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5 text-[11px]">
                    <span className="truncate text-slate-400">
                      {dayCost.secondaryLabel}
                    </span>
                    <span className="shrink-0 font-mono-num font-semibold text-slate-200">
                      {dayCost.secondaryRange}
                      {dayCost.secondaryPerPerson && (
                        <span className="ml-1 text-[10px] font-normal text-slate-400">
                          ({dayCost.secondaryPerPerson})
                        </span>
                      )}
                    </span>
                  </div>
                )}

                <div className="text-[9.5px] leading-tight text-slate-500">
                  Approx. 2026 Madeira tariffs (SIGA €2–2.65 · Bolt vs. metered taxi · excl. €3 IFCN trail fee).
                </div>
              </div>
            )}

          {/* 3-Step Visual Itinerary */}
          <div className="space-y-2.5">
            {/* STEP 1: GET TO START */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/20 font-mono-num text-[10px] font-bold text-sky-300 ring-1 ring-sky-400/35">
                    1
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-sky-200">
                      Get to Start
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {origin.shortName || origin.name} → {hike.startName}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono-num">
                  {transportMode === 'car' ? (
                    <>
                      <div className="text-sm font-extrabold text-white">
                        {loadingLogistics && !outboundCarMin
                          ? '…'
                          : formatMinutes(outboundCarMin)}
                      </div>
                      {outboundCarKm !== undefined && (
                        <div className="text-[10px] text-slate-400">
                          {outboundCarKm} km drive
                        </div>
                      )}
                    </>
                  ) : outboundBus?.accessible ? (
                    <>
                      <div className="text-sm font-extrabold text-teal-200">
                        {formatMinutes(outboundBus.durationMin)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {outboundBus.mode === 'shuttle'
                          ? 'Shuttle / Transfer'
                          : outboundBus.mode === 'walk'
                          ? 'Walkable'
                          : 'Public Bus'}
                      </div>
                      {step1NoCarCost && (
                        <div
                          className={`text-[10px] font-bold ${
                            step1NoCarCost.kind === 'walk'
                              ? 'text-emerald-400'
                              : 'text-emerald-300'
                          }`}
                          title={step1NoCarCost.note}
                        >
                          {step1NoCarCost.headline}
                          {step1NoCarCost.included && (
                            <span className="ml-1 font-normal text-slate-400">
                              {step1NoCarCost.sublabel}
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="text-xs font-bold text-amber-300">
                        No bus
                      </div>
                      {outboundCarMin !== undefined && (
                        <div className="text-[10px] text-slate-400">
                          ~{formatMinutes(outboundCarMin)} taxi
                        </div>
                      )}
                      {step1NoCarCost && (
                        <div
                          className="text-[10px] font-bold text-amber-200"
                          title={step1NoCarCost.note}
                        >
                          {step1NoCarCost.headline}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {transportMode === 'car' ? (
                <div className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-slate-400">
                  <ParkingCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>{hike.parkingInfo}</span>
                </div>
              ) : (
                <div className="mt-2 space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {(outboundBus?.lines ?? hike.busLines)
                      .slice(0, 3)
                      .map((line) => (
                        <span
                          key={line}
                          className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-teal-200"
                        >
                          {line}
                        </span>
                      ))}
                  </div>
                  <p className="text-[11px] leading-snug text-slate-400">
                    {outboundBus?.detail ?? hike.busNotes}
                  </p>
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {transportMode === 'car' ? (
                  <a
                    href={carMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition-colors hover:bg-sky-500/20"
                  >
                    <Car className="h-3 w-3" />
                    Drive to Start
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <>
                    <a
                      href={isWalkable ? walkMapsUrl : transitMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/35 bg-teal-500/10 px-2.5 py-1 text-[11px] font-semibold text-teal-300 transition-colors hover:bg-teal-500/20"
                    >
                      {isWalkable ? (
                        <Footprints className="h-3 w-3" />
                      ) : (
                        <Bus className="h-3 w-3" />
                      )}
                      {isWalkable ? 'Walk to Start' : 'Transit to Start'}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={carMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:text-white"
                    >
                      Taxi Route ({formatMinutes(outboundCarMin)}
                      {step1TaxiAlt &&
                        ` · ${formatEurRange(step1TaxiAlt.minEur, step1TaxiAlt.maxEur)}`}
                      )
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* STEP 2: THE HIKE */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono-num text-[10px] font-bold text-emerald-300 ring-1 ring-emerald-400/35">
                    2
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-emerald-200">
                      {activeContinuation?.kind === 'trail'
                        ? `Chained Hike (${hike.codeLabel} + ${activeContinuation.targetCodeLabel})`
                        : activeContinuation?.kind === 'return-back'
                        ? `Out & Back Hike (${hike.codeLabel})`
                        : `Hike ${hike.codeLabel}`}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {activeContinuation?.kind === 'trail'
                        ? `${hike.startName.split('(')[0].trim()} → ${hike.endName.split('(')[0].trim()} → ${finalEndName.split('(')[0].trim()}`
                        : `${hike.startName.split('(')[0].trim()} → ${finalEndName.split('(')[0].trim()}`}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono-num">
                  <div className="text-sm font-extrabold text-white">
                    {formatMinutes(combinedDurationMin)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {combinedDistanceKm} km · +{combinedElevationGainM} m
                  </div>
                </div>
              </div>
            </div>

            {/* STEP 3: GET BACK */}
            <div
              className={`rounded-xl border p-3 ${
                effectiveIsRoundTrip
                  ? 'border-emerald-500/30 bg-emerald-950/20'
                  : transportMode === 'car'
                  ? 'border-amber-500/35 bg-amber-950/25'
                  : 'border-violet-500/30 bg-violet-950/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-num text-[10px] font-bold ring-1 ${
                      effectiveIsRoundTrip
                        ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-400/35'
                        : transportMode === 'car'
                        ? 'bg-amber-500/20 text-amber-300 ring-amber-400/40'
                        : 'bg-violet-500/20 text-violet-200 ring-violet-400/40'
                    }`}
                  >
                    3
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-[11px] font-bold ${
                        effectiveIsRoundTrip
                          ? 'text-emerald-200'
                          : transportMode === 'car'
                          ? 'text-amber-200'
                          : 'text-violet-200'
                      }`}
                    >
                      {effectiveIsRoundTrip
                        ? transportMode === 'car'
                          ? 'Back at Your Parked Car'
                          : `Return from ${hike.startName.split('(')[0].trim()}`
                        : transportMode === 'car'
                        ? 'Car Recovery Needed (One-Way)'
                        : `Return to ${origin.shortName || origin.name}`}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {effectiveIsRoundTrip
                        ? `${hike.startName.split('(')[0].trim()} → ${origin.shortName || origin.name}`
                        : transportMode === 'car'
                        ? `${finalEndName.split('(')[0].trim()} → Parked car at ${hike.startName.split('(')[0].trim()}`
                        : `${finalEndName.split('(')[0].trim()} → ${origin.shortName || origin.name}`}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono-num">
                  {effectiveIsRoundTrip ? (
                    <>
                      <div className="text-sm font-extrabold text-emerald-200">
                        {formatMinutes(outboundLegMin)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {transportMode === 'car' ? 'Drive home' : 'Return home'}
                      </div>
                      {transportMode === 'no-car' && step3NoCarCost && (
                        <div
                          className="text-[10px] font-bold text-emerald-300"
                          title={step3NoCarCost.note}
                        >
                          {step3NoCarCost.headline}
                        </div>
                      )}
                    </>
                  ) : transportMode === 'car' ? (
                    <>
                      <div className="text-sm font-extrabold text-amber-200">
                        {loadingLogistics && !returnToStartRoute
                          ? '…'
                          : formatMinutes(returnToStartRoute?.durationMin)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {returnToStartRoute
                          ? `${returnToStartRoute.distanceKm} km to car`
                          : 'Taxi to car'}
                      </div>
                      {step3RecoveryTaxi && (
                        <div className="text-[10px] font-bold text-amber-300">
                          {formatEurRange(
                            step3RecoveryTaxi.minEur,
                            step3RecoveryTaxi.maxEur
                          )}{' '}
                          <span className="font-normal text-amber-200/75">
                            taxi
                          </span>
                        </div>
                      )}
                    </>
                  ) : returnToOriginBus?.accessible ? (
                    <>
                      <div className="text-sm font-extrabold text-violet-200">
                        {formatMinutes(returnToOriginBus.durationMin)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {returnToOriginBus.mode === 'shuttle'
                          ? 'Shuttle / Bus'
                          : 'Public Bus'}
                      </div>
                      {step3NoCarCost && (
                        <div
                          className="text-[10px] font-bold text-violet-300"
                          title={step3NoCarCost.note}
                        >
                          {step3NoCarCost.headline}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="text-sm font-extrabold text-amber-200">
                        {loadingLogistics && !returnToOriginRoute
                          ? '…'
                          : formatMinutes(returnToOriginRoute?.durationMin)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Taxi / Transfer
                      </div>
                      {step3NoCarCost && (
                        <div
                          className="text-[10px] font-bold text-amber-300"
                          title={step3NoCarCost.note}
                        >
                          {step3NoCarCost.headline}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Tailored Step 3 Guidance */}
              <div className="mt-2 space-y-2 text-[11px] leading-snug">
                {effectiveIsRoundTrip ? (
                  <div className="flex items-start gap-1.5 text-emerald-100/90">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>
                      {transportMode === 'car'
                        ? activeContinuation?.carAdvice ||
                          `Easy car logistics: you finish right back where you parked at ${hike.startName}.`
                        : activeContinuation?.noCarAdvice ||
                          `Finishes back at ${hike.startName}. Return to ${origin.shortName || origin.name} the same way you arrived.`}
                    </span>
                  </div>
                ) : transportMode === 'car' ? (
                  <>
                    <p className="text-amber-100/90">
                      {activeContinuation?.carAdvice ||
                        `Your car is parked back at ${hike.startName}. Returning from ${finalEndName} by taxi/Bolt takes ~${formatMinutes(
                          returnToStartRoute?.durationMin
                        )} (${returnToStartRoute?.distanceKm ?? '—'} km${
                          step3RecoveryTaxi
                            ? `, ${formatEurRange(
                                step3RecoveryTaxi.minEur,
                                step3RecoveryTaxi.maxEur
                              )}`
                            : ''
                        }) before driving home (~${formatMinutes(
                          outboundCarMin
                        )}).`}
                    </p>
                    {returnToStartBus && (
                      <div className="rounded-lg border border-slate-800/90 bg-slate-950/75 px-2.5 py-1.5 text-[11px] text-slate-300">
                        <span className="font-semibold text-slate-200">
                          Bus Finish → Car:{' '}
                        </span>
                        {returnToStartBus.accessible ? (
                          <>
                            {`${returnToStartBus.summary} (${returnToStartBus.lines[0]})`}
                            {step3RecoveryBusCost && step3RecoveryBusCost.kind !== 'walk' && (
                              <span className="ml-1.5 font-mono-num font-bold text-teal-300">
                                {formatEurRange(
                                  step3RecoveryBusCost.busMinEur * travelers,
                                  step3RecoveryBusCost.busMaxEur * travelers
                                )}
                                {travelers === 1 ? '/pp' : ` (${travelers} pax)`}
                              </span>
                            )}
                          </>
                        ) : (
                          returnToStartBus.summary
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <a
                        href={returnToCarDriveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
                      >
                        <Car className="h-3 w-3" />
                        Taxi/Road to Car
                        {step3RecoveryTaxi && (
                          <span className="font-mono-num opacity-90">
                            ({formatEurRange(step3RecoveryTaxi.minEur, step3RecoveryTaxi.maxEur)})
                          </span>
                        )}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      {returnToStartBus?.accessible && (
                        <a
                          href={returnToCarTransitUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-teal-500/35 bg-teal-500/10 px-2.5 py-1 text-[11px] font-semibold text-teal-200 transition-colors hover:bg-teal-500/20"
                        >
                          <Bus className="h-3 w-3" />
                          Transit to Car
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {returnBackOption && (
                        <button
                          type="button"
                          onClick={() => onSelectContinuation(returnBackOption.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/25"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Hike Back Instead
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onChangeTransportMode('no-car')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-teal-400/45 hover:text-teal-200"
                      >
                        <Bus className="h-3 w-3" />
                        Try No-Car Plan
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-1">
                      {(
                        returnToOriginBus?.lines ??
                        activeContinuation?.exitBusLines ??
                        hike.endAccess?.busLines ??
                        []
                      )
                        .slice(0, 3)
                        .map((line) => (
                          <span
                            key={line}
                            className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200"
                          >
                            {line}
                          </span>
                        ))}
                    </div>
                    <p className="text-slate-300">
                      {activeContinuation?.noCarAdvice ||
                        hike.endAccess?.returnNotes ||
                        returnToOriginBus?.detail}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <a
                        href={returnHomeTransitUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2.5 py-1 text-[11px] font-semibold text-violet-200 transition-colors hover:bg-violet-500/25"
                      >
                        <Bus className="h-3 w-3" />
                        Return Transit in Maps
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <a
                        href={returnHomeDriveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:text-white"
                      >
                        Taxi Home ({formatMinutes(returnToOriginRoute?.durationMin)}
                        {step3ReturnHomeTaxiAlt &&
                          ` · ${formatEurRange(
                            step3ReturnHomeTaxiAlt.minEur,
                            step3ReturnHomeTaxiAlt.maxEur
                          )}`}
                        )
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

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

        {/* Key Trail Stats */}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <Footprints className="h-3 w-3 text-emerald-400" />
              Distance
            </div>
            <div className="mt-1 font-mono-num text-sm font-bold text-white">
              {combinedDistanceKm} km
            </div>
            <div className="text-[10px] text-slate-500">
              {activeContinuation
                ? `${baseDistanceKm} + ${activeContinuation.extraDistanceKm} km`
                : hike.routeFormat === 'loop'
                ? 'Circular loop'
                : hike.routeFormat === 'out-and-back'
                ? `${hike.distanceKm} km each way`
                : 'One-way'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <Clock className="h-3 w-3 text-sky-400" />
              Hike Time
            </div>
            <div className="mt-1 font-mono-num text-sm font-bold text-white">
              {formatMinutes(combinedDurationMin)}
            </div>
            <div className="truncate text-[10px] text-slate-500">
              {activeContinuation ? 'Combined walking' : hike.durationHours}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <TrendingUp className="h-3 w-3 text-amber-400" />
              Elevation
            </div>
            <div className="mt-1 font-mono-num text-sm font-bold text-white">
              +{combinedElevationGainM} m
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
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3 w-3 shrink-0 text-emerald-400" />
              <span>
                <span className="font-semibold text-slate-300">Start:</span>{' '}
                {hike.startName}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3 w-3 shrink-0 text-violet-400" />
              <span>
                <span className="font-semibold text-slate-300">
                  {activeContinuation ? 'Planned Finish:' : 'Finish:'}
                </span>{' '}
                {finalEndName}
              </span>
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
