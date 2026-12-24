#!/usr/bin/env node
/**
 * Fetches real hiking trail geometries from OpenStreetMap (official hiking route
 * relations + OSM foot routing for classic trails without a single relation),
 * stitches disconnected way segments cleanly into MultiPolyline arrays,
 * simplifies them with Douglas-Peucker, and writes server/data/trailGeometries.json.
 *
 * Usage: node scripts/fetch-trail-geometries.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MADEIRA_HIKES } from '../server/data/hikes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, '../server/data/trailGeometries.json');

const HEADERS = {
  'User-Agent': 'madeira-map-trail-builder/1.0 (+https://openstreetmap.org)',
  Accept: 'application/json',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Mapping from hike.id -> OSM source specification
const TRAIL_SOURCES = {
  // === 39 Official PR Trails (all exact OSM route=hiking relations) ===
  pr1: { type: 'relations', ids: [2235102] },
  'pr1.1': { type: 'relations', ids: [4298335] },
  'pr1.2': { type: 'relations', ids: [2235103] },
  'pr1.3': { type: 'relations', ids: [4441702] },
  pr2: { type: 'relations', ids: [4298398] },
  pr3: { type: 'relations', ids: [13562443] },
  'pr3.1': { type: 'relations', ids: [13562536] },
  pr4: { type: 'relations', ids: [13562619] },
  pr5: { type: 'relations', ids: [2754584] },
  pr6: { type: 'relations', ids: [2235095] },
  'pr6.1': { type: 'relations', ids: [2235098] },
  'pr6.2': { type: 'relations', ids: [4442860] },
  'pr6.3': { type: 'relations', ids: [4442866] },
  'pr6.4': { type: 'relations', ids: [19282964] },
  'pr6.5': { type: 'relations', ids: [20439931] },
  'pr6.6': { type: 'relations', ids: [5742679] },
  'pr6.7': { type: 'relations', ids: [16685858] },
  'pr6.8': { type: 'relations', ids: [19601952] },
  pr7: { type: 'relations', ids: [2754642] },
  pr8: { type: 'relations', ids: [2235101] },
  pr9: { type: 'relations', ids: [4441701] },
  'pr9.1': { type: 'relations', ids: [2235099] },
  pr10: { type: 'relations', ids: [2754660] },
  pr11: { type: 'relations', ids: [2235104] },
  pr12: { type: 'relations', ids: [2239198] },
  pr13: { type: 'relations', ids: [2754724] },
  'pr13.1': { type: 'relations', ids: [16619208] },
  pr14: { type: 'relations', ids: [2239199] },
  pr15: { type: 'relations', ids: [6224990] },
  pr16: { type: 'relations', ids: [4441613] },
  pr17: { type: 'relations', ids: [4441703] },
  pr18: { type: 'relations', ids: [2235097] },
  pr19: { type: 'relations', ids: [2754808] },
  pr20: { type: 'relations', ids: [4441615] },
  pr21: { type: 'relations', ids: [2755826] },
  pr22: { type: 'relations', ids: [2755770] },
  pr23: { type: 'relations', ids: [4443090] },
  pr27: { type: 'relations', ids: [19150803] },
  pr28: { type: 'relations', ids: [16664890] },

  // === 18 Classic Unclassified Trails ===
  // Vereda Boca do Risco + Vereda do Larano + coastal descent to Porto da Cruz
  'classic-larano': {
    type: 'composite',
    parts: [
      { type: 'relations', ids: [19604085, 4442869] },
      {
        type: 'foot-route',
        points: [
          [32.7626, -16.8045],
          [32.7718, -16.8268],
        ],
      },
    ],
  },
  // Lombada da Ponta do Sol: Levada do Moinho & Levada Nova loop
  'classic-nova-moinho': { type: 'relations', ids: [20820577] },
  // Boca da Corrida along PR 12 to Pico Grande saddle + Vereda do Pico Grande summit spur
  'classic-pico-grande': {
    type: 'composite',
    parts: [
      {
        type: 'relations',
        ids: [2239198],
        clip: {
          from: [32.7124, -16.9845],
          to: [32.7308, -16.9877],
        },
      },
      { type: 'relations', ids: [4444478] },
    ],
  },
  // Caldeirão do Inferno: Vereda da Fajã da Nogueira + extension into Caldeirão do Inferno
  'classic-caldeirao-inferno': {
    type: 'composite',
    parts: [
      { type: 'relations', ids: [4442865] },
      {
        type: 'foot-route',
        points: [
          [32.7704, -16.9436],
          [32.7712, -16.9498],
        ],
      },
    ],
  },
  // Vereda do Calhau (Achadas da Cruz cliff switchbacks)
  'classic-achadas-cruz': { type: 'relations', ids: [4444456] },
  // Penha d'Águia summit trail (Porto da Cruz approach + summit climb)
  'classic-penha-aguia': {
    type: 'composite',
    parts: [
      { type: 'relations', ids: [4444579] },
      {
        type: 'relations',
        ids: [4444578],
        clip: {
          from: [32.7713, -16.8435],
          to: [32.7843, -16.8442],
        },
      },
    ],
  },
  // Levada da Ribeira da Janela (Lamaceiros -> Ribeira da Janela gorge)
  'classic-ribeira-janela': {
    type: 'relations',
    ids: [4441705],
    clip: {
      from: [32.8512, -17.167],
      to: [32.8168, -17.1682],
    },
  },
  // Vereda das Voltas (Eira do Serrado -> Curral das Freiras)
  'classic-eira-serrado': { type: 'relations', ids: [4442858] },
  // Chão da Ribeira valley trail (Vereda da Terra Chã)
  'classic-chao-ribeira': { type: 'relations', ids: [5747335] },
  // Ponta do Pargo lighthouse to Miradouro da Garganta Funda along OSM footways
  'classic-garganta-funda': {
    type: 'foot-route',
    points: [
      [32.8139, -17.2631],
      [32.818, -17.2506],
    ],
  },
  // Levada do Castelejo (clipped from Referta trailhead to valley turn-around)
  'classic-levada-castelejo': {
    type: 'relations',
    ids: [5562195],
    clip: {
      from: [32.7587, -16.8344],
      to: [32.7536, -16.8665],
    },
  },
  // Estanquinhos -> Pico Ruivo do Paul
  'classic-pico-ruivo-paul': { type: 'relations', ids: [11548686] },
  // Miradouro do Pico do Facho -> Caniçal ridge walk
  'classic-pico-facho': {
    type: 'foot-route',
    points: [
      [32.7238, -16.7591],
      [32.7358, -16.7402],
    ],
  },
  // Levada dos Tornos - Sul (clipped to Curral dos Romeiros/Monte -> Choupana/Camacha)
  'classic-levada-tornos': {
    type: 'relations',
    ids: [3285943],
    clip: {
      from: [32.6763, -16.8916],
      to: [32.6714, -16.8685],
    },
  },
  // Levada do Norte South (clipped to Cabo Girão/Quinta Grande -> Campanário/Boa Morte)
  'classic-levada-norte-cabo-girao': {
    type: 'relations',
    ids: [5563074],
    clip: {
      from: [32.6619, -17.0109],
      to: [32.6712, -17.0418],
    },
  },
  // Passeio Público Marítimo (Lido -> Praia Formosa -> Câmara de Lobos)
  'classic-lido-camara-lobos': { type: 'relations', ids: [2223213] },
  // Levada da Serra do Faial (Vale Paraíso -> Rochão section)
  'classic-vale-paraiso': {
    type: 'foot-route',
    points: [
      [32.6755, -16.8602],
      [32.6875, -16.8518],
      [32.6992, -16.8348],
    ],
  },
  // Levada do Bom Sucesso
  'classic-bom-sucesso': { type: 'relations', ids: [4444583] },

  // === 6 Additional Curral das Freiras Trails ===
  // Vereda da Boca dos Namorados (OSM relation down Escadinhas Lombo Chão + village walk to Curral das Freiras center)
  'classic-boca-namorados': {
    type: 'composite',
    parts: [
      { type: 'relations', ids: [5610434] },
      {
        type: 'foot-route',
        points: [
          [32.70587, -16.97427],
          [32.7208, -16.9657],
        ],
      },
    ],
  },
  // Vereda da Fajã Escura (Boca da Corrida along PR 12 to Relvinha + descent to Fajã Escura)
  'classic-faja-escura': {
    type: 'composite',
    parts: [
      {
        type: 'relations',
        ids: [2239198],
        clip: {
          from: [32.71097, -16.98685],
          to: [32.73098, -16.98538],
        },
      },
      { type: 'relations', ids: [4444479] },
    ],
  },
  // Pico Grande via Fajã Escura / Colmeal (KM Vertical: Vereda da Fajã Escura + Vereda do Pico Grande)
  'classic-colmeal-pico-grande': {
    type: 'composite',
    parts: [
      { type: 'relations', ids: [4444479] },
      { type: 'relations', ids: [4444478] },
    ],
  },
  // Vereda da Boca das Torrinhas (Fajã dos Cardos via PR 2 to Boca das Torrinhas + PR 1.3 to Pico Ruivo)
  'classic-torrinhas-pico-ruivo': {
    type: 'composite',
    parts: [
      {
        type: 'relations',
        ids: [4298398],
        clip: {
          from: [32.74257, -16.96608],
          to: [32.75496, -16.976],
        },
      },
      {
        type: 'relations',
        ids: [4441702],
        clip: {
          from: [32.75504, -16.97582],
          to: [32.76026, -16.94158],
        },
      },
    ],
  },
  // Levada do Poiso & Levada do Pico Furão (short climb up PR 2 from Fajã dos Cardos + levada balcony)
  'classic-levada-pico-furao': {
    type: 'composite',
    parts: [
      {
        type: 'relations',
        ids: [4298398],
        clip: {
          from: [32.74257, -16.96608],
          to: [32.74364, -16.96969],
        },
      },
      {
        type: 'relations',
        ids: [19604129],
        clip: {
          from: [32.74367, -16.96972],
          to: [32.74768, -16.9567],
        },
      },
    ],
  },
  // Vereda da Trompica (Boca da Corrida western rim circular loop)
  'classic-vereda-trompica': { type: 'relations', ids: [4442868] },
};

// --- Geometry helpers ---

function haversineMeters([lat1, lon1], [lat2, lon2]) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function polylineLengthMeters(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += haversineMeters(pts[i - 1], pts[i]);
  }
  return total;
}

function perpDistanceDeg(p, a, b) {
  const [py, px] = p;
  const [ay, ax] = a;
  const [by, bx] = b;
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function simplifyDP(points, toleranceDeg) {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let maxIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpDistanceDeg(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > toleranceDeg) {
    const left = simplifyDP(points.slice(0, maxIdx + 1), toleranceDeg);
    const right = simplifyDP(points.slice(maxIdx), toleranceDeg);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function roundCoord(n) {
  return Math.round(n * 1e5) / 1e5;
}

function roundSegment(seg) {
  const out = [];
  for (const [lat, lon] of seg) {
    const r = [roundCoord(lat), roundCoord(lon)];
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== r[0] || prev[1] !== r[1]) {
      out.push(r);
    }
  }
  return out;
}

// --- OSM fetching with retry & caching ---

const relationCache = new Map();

async function fetchJsonWithRetry(url, retries = 4) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, { headers: HEADERS });
    if (res.ok) return await res.json();
    if (res.status === 429 || res.status >= 500) {
      const waitMs = 1200 * (attempt + 1);
      process.stderr.write(`  [retry ${attempt + 1}] HTTP ${res.status} for ${url}, waiting ${waitMs}ms...\n`);
      await sleep(waitMs);
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`Failed after retries: ${url}`);
}

async function fetchRelationFull(relationId) {
  if (relationCache.has(relationId)) return relationCache.get(relationId);
  await sleep(350);
  const data = await fetchJsonWithRetry(
    `https://api.openstreetmap.org/api/0.6/relation/${relationId}/full.json`
  );
  relationCache.set(relationId, data);
  return data;
}

/**
 * Extract directed ways from an OSM relation/full.json payload and stitch
 * touching ways (matching by OSM node ID) into maximal continuous chains.
 */
function stitchWaysFromOsm(elementsList) {
  const nodes = new Map();
  const waysById = new Map();
  const orderedWayIds = [];
  const seenWayIds = new Set();

  for (const data of elementsList) {
    for (const el of data.elements || []) {
      if (el.type === 'node') {
        nodes.set(el.id, [el.lat, el.lon]);
      } else if (el.type === 'way' && Array.isArray(el.nodes) && el.nodes.length >= 2) {
        waysById.set(el.id, el.nodes);
      }
    }
    // Preserve relation member way ordering where available
    for (const el of data.elements || []) {
      if (el.type === 'relation' && Array.isArray(el.members)) {
        for (const m of el.members) {
          if (m.type === 'way' && waysById.has(m.ref) && !seenWayIds.has(m.ref)) {
            // Skip non-route platform/parking roles if any
            if (m.role && /^(parking|guidepost|information|stop)$/i.test(m.role)) continue;
            seenWayIds.add(m.ref);
            orderedWayIds.push(m.ref);
          }
        }
      }
    }
  }

  if (orderedWayIds.length === 0) return [];

  // Build adjacency by endpoint node IDs
  const ways = orderedWayIds
    .map((id) => ({ id, nodes: waysById.get(id) }))
    .filter((w) => w.nodes && w.nodes.length >= 2);

  // Endpoint degree counts so we start chains at dead-ends (deg=1) or junctions (deg>=3)
  const endpointDegree = new Map();
  const waysAtNode = new Map();

  ways.forEach((w, idx) => {
    const startId = w.nodes[0];
    const endId = w.nodes[w.nodes.length - 1];
    endpointDegree.set(startId, (endpointDegree.get(startId) || 0) + 1);
    endpointDegree.set(endId, (endpointDegree.get(endId) || 0) + 1);
    if (!waysAtNode.has(startId)) waysAtNode.set(startId, []);
    if (!waysAtNode.has(endId)) waysAtNode.set(endId, []);
    waysAtNode.get(startId).push(idx);
    if (endId !== startId) waysAtNode.get(endId).push(idx);
  });

  const used = new Array(ways.length).fill(false);
  const chains = [];

  function findNextUnused(nodeId) {
    const list = waysAtNode.get(nodeId) || [];
    for (const idx of list) {
      if (!used[idx]) return idx;
    }
    return -1;
  }

  function buildChainFrom(startIdx, reverseFirst = false) {
    used[startIdx] = true;
    let chain = reverseFirst ? [...ways[startIdx].nodes].reverse() : [...ways[startIdx].nodes];

    // Extend forward
    while (true) {
      const tail = chain[chain.length - 1];
      // Stop extending past a closed loop
      if (chain.length > 2 && tail === chain[0]) break;
      const nextIdx = findNextUnused(tail);
      if (nextIdx === -1) break;
      used[nextIdx] = true;
      const wNodes = ways[nextIdx].nodes;
      if (wNodes[0] === tail) {
        chain.push(...wNodes.slice(1));
      } else if (wNodes[wNodes.length - 1] === tail) {
        chain.push(...[...wNodes].reverse().slice(1));
      }
      // If we hit a junction (degree >= 3), stop if it would create weird backtracking? No, continuing linearly is fine.
    }

    // Extend backward
    while (true) {
      const head = chain[0];
      if (chain.length > 2 && head === chain[chain.length - 1]) break;
      const prevIdx = findNextUnused(head);
      if (prevIdx === -1) break;
      used[prevIdx] = true;
      const wNodes = ways[prevIdx].nodes;
      if (wNodes[wNodes.length - 1] === head) {
        chain = [...wNodes.slice(0, -1), ...chain];
      } else if (wNodes[0] === head) {
        chain = [...[...wNodes].reverse().slice(0, -1), ...chain];
      }
    }

    chains.push(chain);
  }

  // Pass 1: start from dead-ends (degree === 1) or junctions (degree >= 3)
  for (let i = 0; i < ways.length; i++) {
    if (used[i]) continue;
    const sDeg = endpointDegree.get(ways[i].nodes[0]) || 0;
    const eDeg = endpointDegree.get(ways[i].nodes[ways[i].nodes.length - 1]) || 0;
    if (sDeg === 1 || sDeg >= 3) {
      buildChainFrom(i, false);
    } else if (eDeg === 1 || eDeg >= 3) {
      buildChainFrom(i, true);
    }
  }

  // Pass 2: remaining closed loops (all nodes degree === 2)
  for (let i = 0; i < ways.length; i++) {
    if (!used[i]) {
      buildChainFrom(i, false);
    }
  }

  // Convert node ID chains to [lat, lon] arrays
  const latLngChains = chains
    .map((idChain) => idChain.map((id) => nodes.get(id)).filter(Boolean))
    .filter((seg) => seg.length >= 2);

  // Merge segments whose endpoints are within 15 meters (minor OSM node split gaps)
  let merged = [...latLngChains];
  let didMerge = true;
  while (didMerge) {
    didMerge = false;
    outer: for (let i = 0; i < merged.length; i++) {
      for (let j = i + 1; j < merged.length; j++) {
        const a = merged[i];
        const b = merged[j];
        const aStart = a[0];
        const aEnd = a[a.length - 1];
        const bStart = b[0];
        const bEnd = b[b.length - 1];
        const THRESH = 15;
        let combined = null;
        if (haversineMeters(aEnd, bStart) <= THRESH) {
          combined = [...a, ...b.slice(1)];
        } else if (haversineMeters(aEnd, bEnd) <= THRESH) {
          combined = [...a, ...[...b].reverse().slice(1)];
        } else if (haversineMeters(aStart, bEnd) <= THRESH) {
          combined = [...b, ...a.slice(1)];
        } else if (haversineMeters(aStart, bStart) <= THRESH) {
          combined = [...[...b].reverse(), ...a.slice(1)];
        }
        if (combined) {
          merged.splice(j, 1);
          merged[i] = combined;
          didMerge = true;
          break outer;
        }
      }
    }
  }

  return merged;
}

/**
 * Clip stitched segments to the section between `from` and `to` coordinates
 * along the longest / best matching segment.
 */
function clipSegments(segments, fromCoord, toCoord) {
  if (segments.length === 0) return segments;

  // Pick segment minimizing dist(seg, from) + dist(seg, to)
  let bestSeg = segments[0];
  let bestScore = Infinity;
  let bestI = 0;
  let bestJ = 0;

  for (const seg of segments) {
    let minFrom = Infinity;
    let idxFrom = 0;
    let minTo = Infinity;
    let idxTo = 0;
    for (let i = 0; i < seg.length; i++) {
      const df = haversineMeters(seg[i], fromCoord);
      if (df < minFrom) {
        minFrom = df;
        idxFrom = i;
      }
      const dt = haversineMeters(seg[i], toCoord);
      if (dt < minTo) {
        minTo = dt;
        idxTo = i;
      }
    }
    const score = minFrom + minTo;
    if (score < bestScore) {
      bestScore = score;
      bestSeg = seg;
      bestI = idxFrom;
      bestJ = idxTo;
    }
  }

  const sliced =
    bestI <= bestJ
      ? bestSeg.slice(bestI, bestJ + 1)
      : bestSeg.slice(bestJ, bestI + 1).reverse();
  return sliced.length >= 2 ? [sliced] : [bestSeg];
}

async function fetchFootRoute(points) {
  await sleep(300);
  const coordStr = points.map(([lat, lon]) => `${lon},${lat}`).join(';');
  const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordStr}?overview=full&geometries=geojson`;
  const data = await fetchJsonWithRetry(url);
  if (data.code !== 'Ok' || !data.routes?.[0]?.geometry?.coordinates?.length) {
    throw new Error(`routed-foot failed for ${coordStr}: ${data.code}`);
  }
  const latLngs = data.routes[0].geometry.coordinates.map(([lon, lat]) => [lat, lon]);
  return [latLngs];
}

async function resolveSpec(spec) {
  if (spec.type === 'relations') {
    const payloads = [];
    for (const id of spec.ids) {
      payloads.push(await fetchRelationFull(id));
    }
    let segments = stitchWaysFromOsm(payloads);
    if (spec.clip) {
      segments = clipSegments(segments, spec.clip.from, spec.clip.to);
    }
    return segments;
  }
  if (spec.type === 'foot-route') {
    return await fetchFootRoute(spec.points);
  }
  if (spec.type === 'composite') {
    const all = [];
    for (const part of spec.parts) {
      const segs = await resolveSpec(part);
      all.push(...segs);
    }
    return all;
  }
  throw new Error(`Unknown spec type: ${spec.type}`);
}

function minDistToSegments(coord, segments) {
  let min = Infinity;
  for (const seg of segments) {
    for (const pt of seg) {
      const d = haversineMeters(coord, pt);
      if (d < min) min = d;
    }
  }
  return Math.round(min);
}

function deriveEndpoints(segments, hike) {
  // Collect candidate endpoints from significant segments (>= 150m, or all if none)
  const significant = segments.filter((s) => polylineLengthMeters(s) >= 150);
  const pool = significant.length > 0 ? significant : segments;
  const endpoints = [];
  for (const seg of pool) {
    endpoints.push(seg[0], seg[seg.length - 1]);
  }

  // Also check if the hike is a closed loop (start and end virtually identical)
  const isLoop = !hike.isOutAndBack && haversineMeters(hike.start, hike.end) < 120;

  // Find closest point across all segments to hike.start (or closest endpoint if near)
  let bestStart = endpoints[0] || hike.start;
  let bestStartDist = Infinity;
  for (const ep of endpoints) {
    const d = haversineMeters(ep, hike.start);
    if (d < bestStartDist) {
      bestStartDist = d;
      bestStart = ep;
    }
  }
  // If hike.start is much closer to an interior point of a loop than to any endpoint, snap to nearest vertex
  if (isLoop) {
    let nearestPt = bestStart;
    let nearestD = bestStartDist;
    for (const seg of pool) {
      for (const pt of seg) {
        const d = haversineMeters(pt, hike.start);
        if (d < nearestD) {
          nearestD = d;
          nearestPt = pt;
        }
      }
    }
    return { trailStart: nearestPt, trailEnd: nearestPt, isLoop: true };
  }

  // Pick trailEnd from endpoints that are distinct from trailStart (> 100m away), closest to hike.end
  const otherEndpoints = endpoints.filter((ep) => haversineMeters(ep, bestStart) > 100);
  let bestEnd = otherEndpoints[0] || endpoints[endpoints.length - 1] || hike.end;
  let bestEndDist = Infinity;
  for (const ep of otherEndpoints) {
    const d = haversineMeters(ep, hike.end);
    if (d < bestEndDist) {
      bestEndDist = d;
      bestEnd = ep;
    }
  }
  return { trailStart: bestStart, trailEnd: bestEnd, isLoop: false };
}

async function main() {
  const result = {};
  const auditRows = [];
  let totalRawPts = 0;
  let totalSimpPts = 0;

  for (const hike of MADEIRA_HIKES) {
    const spec = TRAIL_SOURCES[hike.id];
    if (!spec) {
      console.warn(`MISSING SOURCE SPEC for ${hike.id} (${hike.name})`);
      continue;
    }
    process.stdout.write(`Fetching ${hike.id.padEnd(32)} (${hike.name})... `);
    try {
      const rawSegments = await resolveSpec(spec);
      const rawPts = rawSegments.reduce((s, seg) => s + seg.length, 0);
      totalRawPts += rawPts;

      // Simplify with ~7.5m tolerance (0.00007 deg)
      const simplified = rawSegments
        .map((seg) => roundSegment(simplifyDP(seg, 0.00007)))
        .filter((seg) => seg.length >= 2);
      const simpPts = simplified.reduce((s, seg) => s + seg.length, 0);
      totalSimpPts += simpPts;

      const geomKm =
        Math.round(
          (simplified.reduce((s, seg) => s + polylineLengthMeters(seg), 0) / 1000) * 100
        ) / 100;
      const startDeltaM = minDistToSegments(hike.start, simplified);
      const endDeltaM = minDistToSegments(hike.end, simplified);
      const { trailStart, trailEnd, isLoop } = deriveEndpoints(simplified, hike);

      result[hike.id] = {
        source: spec.type === 'foot-route' ? 'osm-foot-route' : 'osm-relation',
        relationIds:
          spec.type === 'relations'
            ? spec.ids
            : spec.type === 'composite'
            ? spec.parts.flatMap((p) => p.ids || [])
            : [],
        start: trailStart,
        end: trailEnd,
        isLoop,
        segments: simplified,
      };

      console.log(
        `OK | segs=${simplified.length} pts=${rawPts}->${simpPts} len=${geomKm}km (ref ${hike.distanceKm}km) startΔ=${startDeltaM}m endΔ=${endDeltaM}m`
      );
      auditRows.push({
        id: hike.id,
        segs: simplified.length,
        pts: simpPts,
        geomKm,
        refKm: hike.distanceKm,
        startDeltaM,
        endDeltaM,
      });
    } catch (err) {
      console.log(`ERROR: ${err.message}`);
    }
  }

  await fs.writeFile(OUT_FILE, JSON.stringify(result), 'utf8');
  const stat = await fs.stat(OUT_FILE);

  console.log('\n=== SUMMARY ===');
  console.log(`Hikes processed: ${Object.keys(result).length}/${MADEIRA_HIKES.length}`);
  console.log(`Total points: ${totalRawPts} raw -> ${totalSimpPts} simplified`);
  console.log(`Output size: ${(stat.size / 1024).toFixed(1)} KB (${OUT_FILE})`);

  const outliers = auditRows.filter(
    (r) => r.startDeltaM > 350 || r.endDeltaM > 500 || r.segs > 4
  );
  if (outliers.length > 0) {
    console.log('\n=== ITEMS TO INSPECT (startΔ>350m or endΔ>500m or segs>4) ===');
    for (const r of outliers) {
      console.log(
        `  ${r.id.padEnd(32)} segs=${r.segs} len=${r.geomKm}km (ref ${r.refKm}km) startΔ=${r.startDeltaM}m endΔ=${r.endDeltaM}m`
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
