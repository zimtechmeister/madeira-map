import { haversineKm, inferCorridor, estimateHubOffsetMinutes } from '../data/origins.mjs';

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
  return {
    durationMin,
    distanceKm: Math.round(roadKm * 10) / 10,
    source: 'estimate',
  };
}

/**
 * Compute bus / public transit estimate from any origin on Madeira to a hike trailhead.
 */
export function computeBusEstimate(origin, hike, carEstimate) {
  const originCorridor = origin.corridor || inferCorridor(origin.lat, origin.lon);
  const hubOffset =
    typeof origin.busHubOffsetMin === 'number'
      ? origin.busHubOffsetMin
      : estimateHubOffsetMinutes(origin.lat, origin.lon);

  const straightKm = haversineKm(origin.lat, origin.lon, hike.start[0], hike.start[1]);
  const roadKm = carEstimate?.distanceKm ?? Math.max(0.5, straightKm * 1.48);

  if (hike.busAccess === 'none') {
    return {
      accessible: false,
      mode: 'none',
      durationMin: null,
      lines: hike.busLines,
      stopName: hike.busStopName,
      walkMin: hike.busWalkMinutes,
      transfers: null,
      summary: 'No direct public bus',
      detail: hike.busNotes,
    };
  }

  // If trailhead is within walking distance of origin
  if (straightKm < 1.2) {
    const walkMin = Math.max(5, Math.round(straightKm * 18));
    return {
      accessible: true,
      mode: 'walk',
      durationMin: walkMin,
      lines: ['Walk from your spot'],
      stopName: hike.startName,
      walkMin,
      transfers: 0,
      summary: `${walkMin} min walk`,
      detail: 'Trailhead is right near your selected starting spot.',
    };
  }

  // If shuttle-based (e.g. Pico do Areeiro shuttle from Funchal)
  if (hike.busAccess === 'shuttle') {
    const fromFunchal = hike.baseBusMinutesFromFunchal ?? 45;
    if (originCorridor === 'funchal') {
      const total = fromFunchal + hubOffset;
      return {
        accessible: true,
        mode: 'shuttle',
        durationMin: total,
        lines: hike.busLines,
        stopName: hike.busStopName,
        walkMin: hike.busWalkMinutes,
        transfers: hubOffset > 0 ? 1 : 0,
        summary: `~${total} min (Shuttle/Transfer)`,
        detail: hike.busNotes,
      };
    }

    if (originCorridor === hike.busCorridor) {
      const localTransit = Math.max(15, Math.round((carEstimate?.durationMin ?? 20) * 1.45 + 8));
      return {
        accessible: true,
        mode: 'shuttle',
        durationMin: localTransit,
        lines: hike.busLines,
        stopName: hike.busStopName,
        walkMin: hike.busWalkMinutes,
        transfers: 1,
        summary: `~${localTransit} min (Local bus + taxi)`,
        detail: hike.busNotes,
      };
    }

    const total = hubOffset + 15 + fromFunchal;
    return {
      accessible: true,
      mode: 'shuttle',
      durationMin: total,
      lines: hike.busLines,
      stopName: hike.busStopName,
      walkMin: hike.busWalkMinutes,
      transfers: 1,
      summary: `~${total} min (via Funchal + shuttle)`,
      detail: `${hike.busNotes} From ${origin.shortName || origin.name}, allow ~${hubOffset} min to reach Funchal first.`,
    };
  }

  // Direct or transfer public SIGA bus
  const baseFromFunchal = hike.baseBusMinutesFromFunchal ?? Math.round(roadKm * 2.1 + 15);
  const walkMin = hike.busWalkMinutes || 0;

  if (originCorridor === 'funchal') {
    const total = baseFromFunchal + hubOffset + walkMin;
    const transfers = (hubOffset > 5 ? 1 : 0) + (hike.busAccess === 'transfer' ? 1 : 0);
    return {
      accessible: true,
      mode: hike.busAccess,
      durationMin: total,
      lines: hike.busLines,
      stopName: hike.busStopName,
      walkMin,
      transfers,
      summary: `~${total} min`,
      detail: hike.busNotes,
    };
  }

  // Same corridor as trailhead -> direct regional bus estimate instead of backtracking to Funchal
  if (originCorridor === hike.busCorridor) {
    const corridorRide = Math.max(10, Math.round((roadKm / 30) * 60 + 6));
    const total = corridorRide + walkMin + (hike.busAccess === 'transfer' ? 10 : 0);
    return {
      accessible: true,
      mode: hike.busAccess,
      durationMin: total,
      lines: hike.busLines,
      stopName: hike.busStopName,
      walkMin,
      transfers: hike.busAccess === 'transfer' ? 1 : 0,
      summary: `~${total} min (Regional corridor)`,
      detail: `Direct along the ${originCorridor} bus corridor without returning to Funchal. ${hike.busNotes}`,
    };
  }

  // Different corridor -> route via Funchal hub (Madeira's hub-and-spoke SIGA network)
  const transferWait = 15;
  const viaFunchal = hubOffset + transferWait + baseFromFunchal + walkMin;
  return {
    accessible: true,
    mode: 'transfer',
    durationMin: viaFunchal,
    lines: [`SIGA to Funchal`, ...hike.busLines],
    stopName: hike.busStopName,
    walkMin,
    transfers: hike.busAccess === 'transfer' ? 2 : 1,
    summary: `~${viaFunchal} min (via Funchal)`,
    detail: `Most Madeira intercity buses connect through Funchal (~${hubOffset} min to Funchal + transfer). ${hike.busNotes}`,
  };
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
          carByHikeId[hikes[i].id] = {
            durationMin: Math.max(2, Math.round(durSec / 60)),
            distanceKm: Math.round((distM / 1000) * 10) / 10,
            source: 'osrm',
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
 * Fetch exact driving route geometry (GeoJSON LineString) between origin and a single trailhead.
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

    const data = {
      durationMin: Math.max(2, Math.round(route.duration / 60)),
      distanceKm: Math.round((route.distance / 1000) * 10) / 10,
      geometry: route.geometry, // GeoJSON LineString ([lon, lat])
      source: 'osrm',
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
