import { haversineKm, inferCorridor, estimateHubOffsetMinutes } from '../data/origins.mjs';
import {
  estimateTaxiCost,
  estimateBusLegCost,
  estimateFinishToStartBusCost,
} from './transportCost.mjs';

const OSRM_BASE = 'https://router.project-osrm.org';

// In-memory LRU-like caches (keyed by rounded coordinates)
const matrixCache = new Map();
const routeCache = new Map();
const MAX_CACHE_ENTRIES = 120;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function roundCoord(n) {
  return Math.round(n * 1000) / 1000;
}

function pruneCache(map) {
  if (map.size <= MAX_CACHE_ENTRIES) return;
  const oldestKey = map.keys().next().value;
  if (oldestKey !== undefined) map.delete(oldestKey);
}

/**
 * Fallback car estimation for Madeira's winding mountain roads when OSRM is unreachable.
 */
function fallbackCarEstimate(originLat, originLon, destLat, destLon) {
  const straightKm = haversineKm(originLat, originLon, destLat, destLon);
  const roadKm = Math.max(0.5, straightKm * 1.48);
  // Madeira average speed ~42 km/h (via rápida + steep mountain switchbacks)
  const durationMin = Math.max(4, Math.round((roadKm / 42) * 60 + 3));
  const distanceKm = Math.round(roadKm * 10) / 10;
  return {
    durationMin,
    distanceKm,
    source: 'estimate',
    taxiCost: estimateTaxiCost(distanceKm, durationMin),
  };
}

/**
 * Generalized bus / public transit estimate between an origin and any trailhead / exit point on Madeira.
 */
export function computePointBusEstimate(origin, point, carEstimate) {
  const originCorridor = origin.corridor || inferCorridor(origin.lat, origin.lon);
  const hubOffset =
    typeof origin.busHubOffsetMin === 'number'
      ? origin.busHubOffsetMin
      : estimateHubOffsetMinutes(origin.lat, origin.lon);

  const straightKm = haversineKm(origin.lat, origin.lon, point.coord[0], point.coord[1]);
  const roadKm = carEstimate?.distanceKm ?? Math.max(0.5, straightKm * 1.48);

  const withCost = (est) => ({
    ...est,
    cost: estimateBusLegCost(est, originCorridor, point, carEstimate),
  });

  if (point.busAccess === 'none') {
    return withCost({
      accessible: false,
      mode: 'none',
      durationMin: null,
      lines: point.busLines || ['No direct public bus'],
      stopName: point.busStopName || point.name,
      walkMin: point.busWalkMinutes || 0,
      transfers: null,
      summary: 'No direct public bus',
      detail: point.notes || 'No regular public bus serves this trailhead.',
    });
  }

  // Within walking distance of origin
  if (straightKm < 1.2) {
    const walkMin = Math.max(5, Math.round(straightKm * 18));
    return withCost({
      accessible: true,
      mode: 'walk',
      durationMin: walkMin,
      lines: ['Walk from your spot'],
      stopName: point.name,
      walkMin,
      transfers: 0,
      summary: `${walkMin} min walk`,
      detail: 'Within walking distance of your selected starting spot.',
    });
  }

  // Shuttle-based (e.g. Pico do Areeiro or Achada do Teixeira transfers)
  if (point.busAccess === 'shuttle') {
    const fromFunchal = point.baseBusMinutesFromFunchal ?? 45;
    if (originCorridor === 'funchal') {
      const total = fromFunchal + hubOffset;
      return withCost({
        accessible: true,
        mode: 'shuttle',
        durationMin: total,
        lines: point.busLines,
        stopName: point.busStopName,
        walkMin: point.busWalkMinutes || 0,
        transfers: hubOffset > 0 ? 1 : 0,
        summary: `~${total} min (Shuttle/Transfer)`,
        detail: point.notes,
      });
    }

    if (originCorridor === point.busCorridor) {
      const localTransit = Math.max(15, Math.round((carEstimate?.durationMin ?? 20) * 1.45 + 8));
      return withCost({
        accessible: true,
        mode: 'shuttle',
        durationMin: localTransit,
        lines: point.busLines,
        stopName: point.busStopName,
        walkMin: point.busWalkMinutes || 0,
        transfers: 1,
        summary: `~${localTransit} min (Local bus + taxi)`,
        detail: point.notes,
      });
    }

    const total = hubOffset + 15 + fromFunchal;
    return withCost({
      accessible: true,
      mode: 'shuttle',
      durationMin: total,
      lines: point.busLines,
      stopName: point.busStopName,
      walkMin: point.busWalkMinutes || 0,
      transfers: 1,
      summary: `~${total} min (via Funchal + shuttle)`,
      detail: `${point.notes} From ${origin.shortName || origin.name}, allow ~${hubOffset} min to reach Funchal first.`,
    });
  }

  // Direct or transfer public SIGA bus
  const baseFromFunchal = point.baseBusMinutesFromFunchal ?? Math.round(roadKm * 2.1 + 15);
  const walkMin = point.busWalkMinutes || 0;

  if (originCorridor === 'funchal') {
    const total = baseFromFunchal + hubOffset + walkMin;
    const transfers = (hubOffset > 5 ? 1 : 0) + (point.busAccess === 'transfer' ? 1 : 0);
    return withCost({
      accessible: true,
      mode: point.busAccess,
      durationMin: total,
      lines: point.busLines,
      stopName: point.busStopName,
      walkMin,
      transfers,
      summary: `~${total} min`,
      detail: point.notes,
    });
  }

  // Same corridor -> direct regional bus estimate instead of backtracking to Funchal
  if (originCorridor === point.busCorridor) {
    const corridorRide = Math.max(10, Math.round((roadKm / 30) * 60 + 6));
    const total = corridorRide + walkMin + (point.busAccess === 'transfer' ? 10 : 0);
    return withCost({
      accessible: true,
      mode: point.busAccess,
      durationMin: total,
      lines: point.busLines,
      stopName: point.busStopName,
      walkMin,
      transfers: point.busAccess === 'transfer' ? 1 : 0,
      summary: `~${total} min (Regional corridor)`,
      detail: `Direct along the ${originCorridor} bus corridor without returning to Funchal. ${point.notes}`,
    });
  }

  // Different corridor -> route via Funchal hub (Madeira's hub-and-spoke SIGA network)
  const transferWait = 15;
  const viaFunchal = hubOffset + transferWait + baseFromFunchal + walkMin;
  return withCost({
    accessible: true,
    mode: 'transfer',
    durationMin: viaFunchal,
    lines: [`SIGA via Funchal`, ...point.busLines],
    stopName: point.busStopName,
    walkMin,
    transfers: point.busAccess === 'transfer' ? 2 : 1,
    summary: `~${viaFunchal} min (via Funchal)`,
    detail: `Most Madeira intercity buses connect through Funchal (~${hubOffset} min + transfer). ${point.notes}`,
  });
}

/**
 * Compute bus / public transit estimate from any origin on Madeira to a hike trailhead.
 */
export function computeBusEstimate(origin, hike, carEstimate) {
  return computePointBusEstimate(
    origin,
    {
      name: hike.startName,
      coord: hike.start,
      busAccess: hike.busAccess,
      busCorridor: hike.busCorridor,
      busLines: hike.busLines,
      busStopName: hike.busStopName,
      busWalkMinutes: hike.busWalkMinutes,
      baseBusMinutesFromFunchal: hike.baseBusMinutesFromFunchal,
      notes: hike.busNotes,
    },
    carEstimate
  );
}

/**
 * Estimate transit connection between a hike's finish point and its starting trailhead
 * (for Rental Car recovery on one-way hikes).
 */
function computeFinishToStartBusEstimate(startPoint, finishPoint, carRoute) {
  const withCost = (est) => ({
    ...est,
    cost: estimateFinishToStartBusCost(est, startPoint, finishPoint),
  });

  if (
    startPoint.busAccess === 'none' ||
    finishPoint.busAccess === 'none' ||
    startPoint.busAccess === 'shuttle' ||
    finishPoint.busAccess === 'shuttle'
  ) {
    return withCost({
      accessible: false,
      mode: 'none',
      durationMin: null,
      lines: ['No direct public bus between finish & start (Taxi / Bolt or Shuttle)'],
      stopName: finishPoint.busStopName || finishPoint.name,
      walkMin: 0,
      transfers: null,
      summary: 'No direct bus between endpoints',
      detail: `No regular public bus connects ${finishPoint.name} directly back to ${startPoint.name}. Expect a ~${carRoute.durationMin} min taxi/Bolt or hike out-and-back.`,
    });
  }

  const straightKm = haversineKm(
    finishPoint.coord[0],
    finishPoint.coord[1],
    startPoint.coord[0],
    startPoint.coord[1]
  );

  if (straightKm < 1.2) {
    const walkMin = Math.max(5, Math.round(straightKm * 18));
    return withCost({
      accessible: true,
      mode: 'walk',
      durationMin: walkMin,
      lines: ['Short walk back to start'],
      stopName: startPoint.name,
      walkMin,
      transfers: 0,
      summary: `${walkMin} min walk`,
      detail: 'Finish point is within walking distance of your parked car.',
    });
  }

  const sameCorridor = startPoint.busCorridor === finishPoint.busCorridor;
  if (sameCorridor) {
    const rideMin = Math.max(12, Math.round(carRoute.durationMin * 1.65 + 8));
    return withCost({
      accessible: true,
      mode: 'direct',
      durationMin: rideMin,
      lines: finishPoint.busLines,
      stopName: finishPoint.busStopName || finishPoint.name,
      walkMin: finishPoint.busWalkMinutes || 0,
      transfers: 0,
      summary: `~${rideMin} min by bus`,
      detail: `Regional buses along the ${finishPoint.busCorridor} corridor connect ${finishPoint.name} back toward ${startPoint.name} (check exact timetable).`,
    });
  }

  const viaFunchalMin =
    (finishPoint.baseBusMinutesFromFunchal ?? 50) +
    15 +
    (startPoint.baseBusMinutesFromFunchal ?? 45);
  return withCost({
    accessible: true,
    mode: 'transfer',
    durationMin: viaFunchalMin,
    lines: [...finishPoint.busLines.slice(0, 1), 'Transfer in Funchal', ...startPoint.busLines.slice(0, 1)],
    stopName: finishPoint.busStopName || finishPoint.name,
    walkMin: finishPoint.busWalkMinutes || 0,
    transfers: 1,
    summary: `~${viaFunchalMin} min (via Funchal)`,
    detail: `Public bus requires transferring via Funchal (~${viaFunchalMin} min total), so a ~${carRoute.durationMin} min taxi/Bolt or skipping the rental car is usually much faster.`,
  });
}

/**
 * Batch compute car & bus travel times from an origin to all hikes using OSRM Table API.
 */
export async function computeBatchTravelTimes(origin, hikes) {
  const key = `${roundCoord(origin.lat)},${roundCoord(origin.lon)}`;
  const cached = matrixCache.get(key);
  let carByHikeId = null;

  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    carByHikeId = cached.carByHikeId;
  } else {
    const coords = [
      `${origin.lon},${origin.lat}`,
      ...hikes.map((h) => `${h.start[1]},${h.start[0]}`),
    ].join(';');

    const url = `${OSRM_BASE}/table/v1/driving/${coords}?sources=0&annotations=duration,distance`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'MadeiraTrailsApp/1.0' },
      });
      if (!res.ok) throw new Error(`OSRM table HTTP ${res.status}`);
      const data = await res.json();
      if (data.code !== 'Ok' || !data.durations?.[0] || !data.distances?.[0]) {
        throw new Error(`OSRM table code: ${data.code}`);
      }

      carByHikeId = {};
      for (let i = 0; i < hikes.length; i++) {
        const durSec = data.durations[0][i + 1];
        const distM = data.distances[0][i + 1];
        if (typeof durSec === 'number' && typeof distM === 'number' && Number.isFinite(durSec)) {
          const durationMin = Math.max(2, Math.round(durSec / 60));
          const distanceKm = Math.round((distM / 1000) * 10) / 10;
          carByHikeId[hikes[i].id] = {
            durationMin,
            distanceKm,
            source: 'osrm',
            taxiCost: estimateTaxiCost(distanceKm, durationMin),
          };
        } else {
          carByHikeId[hikes[i].id] = fallbackCarEstimate(
            origin.lat,
            origin.lon,
            hikes[i].start[0],
            hikes[i].start[1]
          );
        }
      }

      pruneCache(matrixCache);
      matrixCache.set(key, { ts: Date.now(), carByHikeId });
    } catch {
      carByHikeId = {};
      for (const hike of hikes) {
        carByHikeId[hike.id] = fallbackCarEstimate(
          origin.lat,
          origin.lon,
          hike.start[0],
          hike.start[1]
        );
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  const results = {};
  for (const hike of hikes) {
    const car = carByHikeId[hike.id];
    const bus = computeBusEstimate(origin, hike, car);
    results[hike.id] = { car, bus };
  }
  return results;
}

/**
 * Fetch exact driving route geometry (GeoJSON LineString) between two coordinates.
 */
export async function fetchDrivingRoute(fromLat, fromLon, toLat, toLon) {
  const key = `${roundCoord(fromLat)},${roundCoord(fromLon)}->${roundCoord(toLat)},${roundCoord(toLon)}`;
  const cached = routeCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const url = `${OSRM_BASE}/route/v1/driving/${fromLon},${fromLat};${toLon},${toLat}?overview=simplified&geometries=geojson`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'MadeiraTrailsApp/1.0' },
    });
    if (!res.ok) throw new Error(`OSRM route HTTP ${res.status}`);
    const json = await res.json();
    const route = json.routes?.[0];
    if (!route) throw new Error('No OSRM route found');

    const durationMin = Math.max(2, Math.round(route.duration / 60));
    const distanceKm = Math.round((route.distance / 1000) * 10) / 10;
    const data = {
      durationMin,
      distanceKm,
      geometry: route.geometry, // GeoJSON LineString ([lon, lat])
      source: 'osrm',
      taxiCost: estimateTaxiCost(distanceKm, durationMin),
    };
    pruneCache(routeCache);
    routeCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    const fallback = fallbackCarEstimate(fromLat, fromLon, toLat, toLon);
    return {
      ...fallback,
      geometry: {
        type: 'LineString',
        coordinates: [
          [fromLon, fromLat],
          [toLon, toLat],
        ],
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Compute full multi-leg day logistics for a hike + optional continuation:
 * - outbound (Origin -> Start)
 * - returnToOrigin (FinalFinish -> Origin, for No-Car mode)
 * - returnToStart (FinalFinish -> Start, for Rental Car recovery on one-way hikes)
 */
export async function computePlanLogistics(origin, hike, continuation) {
  const startPoint = {
    name: hike.startName,
    coord: hike.start,
    roadAccess: hike.startRoadAccess ?? true,
    busAccess: hike.busAccess,
    busCorridor: hike.busCorridor,
    busLines: hike.busLines,
    busStopName: hike.busStopName,
    busWalkMinutes: hike.busWalkMinutes,
    baseBusMinutesFromFunchal: hike.baseBusMinutesFromFunchal,
    notes: hike.busNotes,
  };

  // Determine the final finish point based on selected continuation (or base hike)
  let isRoundTrip =
    hike.routeFormat === 'loop' ||
    hike.routeFormat === 'out-and-back' ||
    continuation?.kind === 'return-back';

  let finishPoint;
  if (continuation && continuation.kind === 'trail') {
    isRoundTrip = false;
    finishPoint = {
      name: continuation.finalEndName,
      coord: continuation.finalEndCoord,
      roadAccess: continuation.finalEndRoadAccess,
      busAccess: continuation.exitBusAccess,
      busCorridor: continuation.exitBusCorridor,
      busLines: continuation.exitBusLines,
      busStopName: continuation.exitBusStopName,
      busWalkMinutes: continuation.exitBusWalkMinutes,
      baseBusMinutesFromFunchal: continuation.exitBaseBusMinutesFromFunchal,
      notes: continuation.noCarAdvice,
    };
  } else if (isRoundTrip) {
    finishPoint = { ...startPoint };
  } else {
    const ea = hike.endAccess;
    finishPoint = {
      name: ea?.name || hike.endName,
      coord: hike.end,
      roadAccess: hike.endRoadAccess ?? true,
      busAccess: ea?.busAccess ?? hike.busAccess,
      busCorridor: ea?.busCorridor ?? hike.busCorridor,
      busLines: ea?.busLines ?? hike.busLines,
      busStopName: ea?.busStopName ?? hike.endName,
      busWalkMinutes: ea?.busWalkMinutes ?? 5,
      baseBusMinutesFromFunchal: ea?.baseBusMinutesFromFunchal ?? hike.baseBusMinutesFromFunchal,
      notes: ea?.returnNotes ?? hike.busNotes,
    };
  }

  const distBetweenStartAndFinishKm = haversineKm(
    startPoint.coord[0],
    startPoint.coord[1],
    finishPoint.coord[0],
    finishPoint.coord[1]
  );
  const needsDistinctReturn = !isRoundTrip && distBetweenStartAndFinishKm > 0.25;

  const [outboundRoute, returnToOriginRoute, returnToStartRoute] = await Promise.all([
    fetchDrivingRoute(origin.lat, origin.lon, startPoint.coord[0], startPoint.coord[1]),
    needsDistinctReturn && finishPoint.roadAccess
      ? fetchDrivingRoute(finishPoint.coord[0], finishPoint.coord[1], origin.lat, origin.lon)
      : Promise.resolve(null),
    needsDistinctReturn && finishPoint.roadAccess && startPoint.roadAccess
      ? fetchDrivingRoute(
          finishPoint.coord[0],
          finishPoint.coord[1],
          startPoint.coord[0],
          startPoint.coord[1]
        )
      : Promise.resolve(null),
  ]);

  const outboundBus = computePointBusEstimate(origin, startPoint, outboundRoute);

  const returnToOriginBus =
    needsDistinctReturn && finishPoint.roadAccess
      ? computePointBusEstimate(origin, finishPoint, returnToOriginRoute)
      : isRoundTrip
      ? outboundBus
      : null;

  const returnToStartBus =
    needsDistinctReturn && finishPoint.roadAccess && startPoint.roadAccess && returnToStartRoute
      ? computeFinishToStartBusEstimate(startPoint, finishPoint, returnToStartRoute)
      : null;

  return {
    hikeId: hike.id,
    continuationId: continuation?.id ?? null,
    isRoundTrip,
    startRoadAccess: startPoint.roadAccess,
    finishRoadAccess: finishPoint.roadAccess,
    finalEndName: finishPoint.name,
    finalEndCoord: finishPoint.coord,
    outboundRoute,
    outboundBus,
    returnToOriginRoute: isRoundTrip ? null : returnToOriginRoute,
    returnToOriginBus,
    returnToStartRoute,
    returnToStartBus,
  };
}

