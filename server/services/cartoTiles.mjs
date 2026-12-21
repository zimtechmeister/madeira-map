import fs from 'node:fs';
import path from 'node:path';

const CARTO_VARIANTS = {
  voyager: 'rastertiles/voyager',
  light: 'rastertiles/voyager',
  positron: 'light_all',
  dark: 'dark_all',
};

const MAX_CACHE_TILES = 400;
const TILE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const tileCache = new Map();
const inFlightTiles = new Map();

function loadCartoApiKey() {
  if (process.env.CARTO_API_KEY && process.env.CARTO_API_KEY.trim()) {
    return process.env.CARTO_API_KEY.trim();
  }

  const candidateFiles = [
    process.env.CARTO_API_KEY_FILE,
    process.env.CREDENTIALS_DIRECTORY
      ? path.join(process.env.CREDENTIALS_DIRECTORY, 'carto_api_key')
      : null,
  ].filter(Boolean);

  for (const filePath of candidateFiles) {
    try {
      const content = fs.readFileSync(filePath, 'utf8').trim();
      if (content) return content;
    } catch {
      // Try next candidate
    }
  }

  return '';
}

const CARTO_API_KEY = loadCartoApiKey();

export function hasCartoApiKey() {
  return CARTO_API_KEY.length > 0;
}

export function parseCartoTilePath(pathname) {
  const match = pathname.match(
    /^\/api\/tiles\/carto\/([a-z]+)\/(\d{1,2})\/(\d+)\/(\d+)(@2x)?\.png$/
  );
  if (!match) return null;

  const [, variant, zStr, xStr, yStr, retina = ''] = match;
  const upstreamStyle = CARTO_VARIANTS[variant];
  if (!upstreamStyle) return null;

  const z = Number(zStr);
  const x = Number(xStr);
  const y = Number(yStr);
  if (!Number.isInteger(z) || z < 0 || z > 19) return null;

  const maxCoord = 1 << z;
  if (x < 0 || x >= maxCoord || y < 0 || y >= maxCoord) return null;

  return {
    variant,
    upstreamStyle,
    z,
    x,
    y,
    retina,
    cacheKey: `${upstreamStyle}/${z}/${x}/${y}${retina}`,
  };
}

function getCachedTile(key) {
  const entry = tileCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.storedAt > TILE_CACHE_TTL_MS) {
    tileCache.delete(key);
    return null;
  }
  // Refresh LRU order
  tileCache.delete(key);
  tileCache.set(key, entry);
  return entry;
}

function setCachedTile(key, buffer, contentType) {
  if (tileCache.size >= MAX_CACHE_TILES) {
    const oldestKey = tileCache.keys().next().value;
    if (oldestKey !== undefined) tileCache.delete(oldestKey);
  }
  tileCache.set(key, {
    buffer,
    contentType,
    storedAt: Date.now(),
  });
}

async function fetchCartoTileUpstream({ upstreamStyle, z, x, y, retina }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://basemaps.cartocdn.com/${upstreamStyle}/${z}/${x}/${y}${retina}.png?key=${encodeURIComponent(
      CARTO_API_KEY
    )}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'MadeiraTrailsApp/1.0 (+self-hosted-nixos)',
        Accept: 'image/png,image/*;q=0.9',
      },
    });
    if (!res.ok) {
      throw new Error(`CARTO tile upstream HTTP ${res.status}`);
    }
    const contentType = res.headers.get('content-type') || 'image/png';
    const buffer = Buffer.from(await res.arrayBuffer());
    return { buffer, contentType };
  } finally {
    clearTimeout(timeout);
  }
}

export async function handleCartoTileRequest(pathname, res) {
  if (!hasCartoApiKey()) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('CARTO basemaps API key is not configured on this server.');
    return;
  }

  const parsed = parseCartoTilePath(pathname);
  if (!parsed) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Invalid tile coordinates');
    return;
  }

  const cached = getCachedTile(parsed.cacheKey);
  if (cached) {
    res.writeHead(200, {
      'Content-Type': cached.contentType,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
      'X-Tile-Cache': 'HIT',
    });
    res.end(cached.buffer);
    return;
  }

  let promise = inFlightTiles.get(parsed.cacheKey);
  if (!promise) {
    promise = fetchCartoTileUpstream(parsed)
      .then((tile) => {
        setCachedTile(parsed.cacheKey, tile.buffer, tile.contentType);
        return tile;
      })
      .finally(() => {
        inFlightTiles.delete(parsed.cacheKey);
      });
    inFlightTiles.set(parsed.cacheKey, promise);
  }

  try {
    const tile = await promise;
    res.writeHead(200, {
      'Content-Type': tile.contentType,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
      'X-Tile-Cache': 'MISS',
    });
    res.end(tile.buffer);
  } catch {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Failed to fetch basemap tile');
    }
  }
}
