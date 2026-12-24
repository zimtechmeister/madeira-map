import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { MADEIRA_HIKES } from './data/hikes.mjs';
import { enrichHikeLogistics } from './data/trailLogistics.mjs';
import {
  PRESET_ORIGINS,
  getDefaultOriginFromEnv,
  inferCorridor,
  estimateHubOffsetMinutes,
} from './data/origins.mjs';
import { getLiveIfcnStatuses, IFCN_URL } from './services/ifcnStatus.mjs';
import {
  computeBatchTravelTimes,
  computePlanLogistics,
  fetchDrivingRoute,
} from './services/routing.mjs';
import { hasCartoApiKey, handleCartoTileRequest } from './services/cartoTiles.mjs';
import {
  getFavoritesState,
  addFamilyMember,
  removeFamilyMember,
  toggleHikeFavorite,
  FAVORITES_FILE,
} from './services/favoritesStore.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = process.env.STATIC_DIR || path.resolve(__dirname, '../dist');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const TRAIL_GEOMETRIES_FILE = path.resolve(__dirname, './data/trailGeometries.json');

let trailGeometries = {};
try {
  const rawGeoms = await fs.readFile(TRAIL_GEOMETRIES_FILE, 'utf8');
  trailGeometries = JSON.parse(rawGeoms);
} catch (err) {
  console.warn(
    `Could not load ${TRAIL_GEOMETRIES_FILE}, falling back to coarse waypoints:`,
    err instanceof Error ? err.message : err
  );
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

// Precompute stable ranking indices
const specSorted = [...MADEIRA_HIKES].sort(
  (a, b) => b.spectacularity - a.spectacularity || a.difficulty - b.difficulty
);
const diffSorted = [...MADEIRA_HIKES].sort(
  (a, b) => b.difficulty - a.difficulty || b.spectacularity - a.spectacularity
);

const specRankById = new Map(specSorted.map((h, i) => [h.id, i + 1]));
const diffRankById = new Map(diffSorted.map((h, i) => [h.id, i + 1]));
const VALID_HIKE_IDS = new Set(MADEIRA_HIKES.map((h) => h.id));

function sendJson(res, statusCode, data) {
  const payload = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(payload);
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 100_000) throw new Error('Payload too large');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function buildHikesPayload({ forceRefresh = false } = {}) {
  const ifcn = await getLiveIfcnStatuses({ force: forceRefresh });

  const baseHikes = MADEIRA_HIKES.map((hike) => {
    const live = hike.prCode ? ifcn.statuses.get(hike.prCode) : null;
    const geom = trailGeometries[hike.id];
    const trailSegments =
      Array.isArray(geom?.segments) && geom.segments.length > 0
        ? geom.segments
        : hike.waypoints.length >= 2
        ? [hike.waypoints]
        : [];
    const trailStart =
      Array.isArray(geom?.start) && geom.start.length === 2 ? geom.start : hike.start;
    const trailEnd =
      Array.isArray(geom?.end) && geom.end.length === 2 ? geom.end : hike.end;
    const isLoop = Boolean(geom?.isLoop);
    const trailGeometrySource =
      Array.isArray(geom?.segments) && geom.segments.length > 0
        ? geom.source || 'osm-relation'
        : 'waypoints';

    const status =
      live && live.status !== 'unknown' ? live.status : hike.fallbackStatus;
    const statusNotice =
      live && live.status !== 'unknown'
        ? live.notice
        : hike.fallbackStatusNote;
    const statusNoticeOriginal =
      live && live.status !== 'unknown' ? live.originalNotice || null : null;

    // Effort-to-reward score (higher spectacularity + lower difficulty = higher score)
    const valueScore =
      Math.round((hike.spectacularity * 1.15 - hike.difficulty * 0.35) * 10) / 10;

    return {
      ...hike,
      trailSegments,
      trailStart,
      trailEnd,
      isLoop,
      trailGeometrySource,
      status,
      statusNotice,
      statusNoticeOriginal,
      statusSource: live ? 'ifcn-live' : hike.prCode ? 'snapshot' : 'unclassified',
      panelUrl: live?.panelUrl || null,
      officialPassingPlaces: live?.passingPlaces || null,
      managingEntity: live?.managingEntity || hike.managingEntity,
      spectacularityRank: specRankById.get(hike.id) ?? 99,
      difficultyRank: diffRankById.get(hike.id) ?? 99,
      valueScore,
    };
  });

  const allHikesById = new Map(baseHikes.map((h) => [h.id, h]));
  const hikes = baseHikes.map((hike) => ({
    ...hike,
    ...enrichHikeLogistics(hike, { isLoop: hike.isLoop, allHikesById }),
  }));

  const counts = {
    total: hikes.length,
    open: hikes.filter((h) => h.status === 'open').length,
    restricted: hikes.filter((h) => h.status === 'restricted').length,
    closed: hikes.filter((h) => h.status === 'closed').length,
  };

  return {
    hikes,
    meta: {
      counts,
      ifcnSource: ifcn.source,
      ifcnFetchedAt: ifcn.fetchedAt,
      ifcnUrl: IFCN_URL,
      ifcnError: ifcn.error,
      simplificaFeeUrl: 'https://simplifica.madeira.gov.pt/services/78-82-259',
    },
  };
}

async function serveStatic(req, res, pathname) {
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(STATIC_DIR, safePath === '/' ? 'index.html' : safePath);

  try {
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
  } catch {
    // SPA fallback to index.html for non-asset routes
    if (!path.extname(safePath)) {
      filePath = path.join(STATIC_DIR, 'index.html');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }

  try {
    const content = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const isHashedAsset = filePath.includes(`${path.sep}assets${path.sep}`);
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': isHashedAsset
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(content);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend build not found. Run "npm run build" first.');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        uptimeSec: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    }

    if (pathname === '/api/config' && req.method === 'GET') {
      const defaultOrigin = getDefaultOriginFromEnv();
      const presets =
        defaultOrigin.id === 'server-default'
          ? [defaultOrigin, ...PRESET_ORIGINS]
          : PRESET_ORIGINS;
      return sendJson(res, 200, {
        defaultOrigin,
        presets,
        cartoEnabled: hasCartoApiKey(),
      });
    }

    if (pathname.startsWith('/api/tiles/carto/') && req.method === 'GET') {
      return await handleCartoTileRequest(pathname, res);
    }

    if (pathname === '/api/hikes' && req.method === 'GET') {
      const payload = await buildHikesPayload({ forceRefresh: false });
      return sendJson(res, 200, payload);
    }

    if (pathname === '/api/status/refresh' && req.method === 'POST') {
      const payload = await buildHikesPayload({ forceRefresh: true });
      return sendJson(res, 200, payload);
    }

    if (pathname === '/api/travel-times' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const lat = Number(body.lat);
      const lon = Number(body.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        return sendJson(res, 400, { error: 'Valid numeric lat and lon are required' });
      }
      const origin = {
        name: typeof body.name === 'string' ? body.name : 'Selected Spot',
        shortName: typeof body.shortName === 'string' ? body.shortName : 'Selected Spot',
        lat,
        lon,
        corridor: body.corridor || inferCorridor(lat, lon),
        busHubOffsetMin:
          typeof body.busHubOffsetMin === 'number'
            ? body.busHubOffsetMin
            : estimateHubOffsetMinutes(lat, lon),
      };
      const travelTimes = await computeBatchTravelTimes(origin, MADEIRA_HIKES);
      return sendJson(res, 200, { origin, travelTimes });
    }

    if (pathname === '/api/route' && req.method === 'GET') {
      const fromLat = Number(url.searchParams.get('fromLat'));
      const fromLon = Number(url.searchParams.get('fromLon'));
      const toLat = Number(url.searchParams.get('toLat'));
      const toLon = Number(url.searchParams.get('toLon'));
      if (
        !Number.isFinite(fromLat) ||
        !Number.isFinite(fromLon) ||
        !Number.isFinite(toLat) ||
        !Number.isFinite(toLon)
      ) {
        return sendJson(res, 400, { error: 'Invalid route coordinates' });
      }
      const route = await fetchDrivingRoute(fromLat, fromLon, toLat, toLon);
      return sendJson(res, 200, route);
    }

    if (pathname === '/api/plan-logistics' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const lat = Number(body.origin?.lat);
      const lon = Number(body.origin?.lon);
      const hikeId = typeof body.hikeId === 'string' ? body.hikeId : '';
      const continuationId =
        typeof body.continuationId === 'string' && body.continuationId
          ? body.continuationId
          : null;

      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !hikeId) {
        return sendJson(res, 400, { error: 'Valid origin and hikeId are required' });
      }

      const payload = await buildHikesPayload({ forceRefresh: false });
      const hike = payload.hikes.find((h) => h.id === hikeId);
      if (!hike) {
        return sendJson(res, 404, { error: 'Hike not found' });
      }

      const continuation = continuationId
        ? hike.continuations.find((c) => c.id === continuationId) ?? null
        : null;

      const origin = {
        name: typeof body.origin?.name === 'string' ? body.origin.name : 'Selected Spot',
        shortName:
          typeof body.origin?.shortName === 'string'
            ? body.origin.shortName
            : 'Selected Spot',
        lat,
        lon,
        corridor: body.origin?.corridor || inferCorridor(lat, lon),
        busHubOffsetMin:
          typeof body.origin?.busHubOffsetMin === 'number'
            ? body.origin.busHubOffsetMin
            : estimateHubOffsetMinutes(lat, lon),
      };

      const logistics = await computePlanLogistics(origin, hike, continuation);
      return sendJson(res, 200, logistics);
    }

    if (pathname === '/api/favorites' && req.method === 'GET') {
      const state = await getFavoritesState();
      return sendJson(res, 200, state);
    }

    if (pathname === '/api/favorites/members' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await addFamilyMember({
        name: body.name,
        color: body.color,
      });
      return sendJson(res, result.created ? 201 : 200, result);
    }

    if (pathname.startsWith('/api/favorites/members/') && req.method === 'DELETE') {
      const memberId = decodeURIComponent(
        pathname.slice('/api/favorites/members/'.length)
      );
      const state = await removeFamilyMember(memberId);
      return sendJson(res, 200, state);
    }

    if (pathname === '/api/favorites/toggle' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await toggleHikeFavorite({
        hikeId: body.hikeId,
        memberId: body.memberId,
        validHikeIds: VALID_HIKE_IDS,
      });
      return sendJson(res, 200, result);
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'API route not found' });
    }

    return await serveStatic(req, res, pathname);
  } catch (err) {
    const statusCode =
      err && typeof err === 'object' && 'statusCode' in err && Number.isInteger(err.statusCode)
        ? err.statusCode
        : 500;
    if (statusCode >= 500) {
      console.error('Request error:', err);
    }
    if (!res.headersSent) {
      sendJson(res, statusCode, {
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  }
});

// Warm up IFCN status cache in background on boot
getLiveIfcnStatuses().catch(() => {});

server.listen(PORT, HOST, () => {
  console.log(`Madeira Trails server listening on http://${HOST}:${PORT}`);
  console.log(`Static assets directory: ${STATIC_DIR}`);
  console.log(`Favorites storage file: ${FAVORITES_FILE}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down cleanly...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
