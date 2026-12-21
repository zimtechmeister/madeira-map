import { translateIfcnNotice } from './translateNotice.mjs';

const IFCN_URL =
  'https://ifcn.madeira.gov.pt/atividades-de-natureza/percursos-pedestres-recomendados/percursos-pedestres-recomendados.html';
const IFCN_BASE = 'https://ifcn.madeira.gov.pt';

const REFRESH_MS =
  Math.max(5, Number(process.env.IFCN_REFRESH_MINUTES || 15)) * 60 * 1000;

let cache = {
  fetchedAt: null,
  source: 'fallback',
  statuses: new Map(),
  error: null,
};

let inFlight = null;

function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&rsquo;|&lsquo;/gi, '’')
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}

function stripTags(html) {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLines(html) {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6])>/gi, '\n');
  return decodeHtmlEntities(withBreaks.replace(/<[^>]+>/g, ' '))
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function joinSentences(parts) {
  return parts
    .map((p) => p.replace(/^[\s*•–-]+/, '').trim())
    .filter(Boolean)
    .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`))
    .join(' ');
}

function parseMadeiraTable(html) {
  const madeiraMarker = html.search(/ILHA\s+DA\s+MADEIRA/i);
  const portoSantoMarker = html.search(/ILHA\s+DO\s+PORTO\s+SANTO/i);
  const slice =
    madeiraMarker >= 0
      ? html.slice(
          madeiraMarker,
          portoSantoMarker > madeiraMarker ? portoSantoMarker : madeiraMarker + 80000
        )
      : html;

  const tableMatch = slice.match(/<table[\s\S]*?<\/table>/i);
  if (!tableMatch) {
    throw new Error('Could not locate IFCN Madeira trails table');
  }

  const tableHtml = tableMatch[0];
  const rowMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  const results = new Map();

  for (const rowHtml of rowMatches) {
    const cellMatches = [...rowHtml.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)];
    if (cellMatches.length < 6) continue;

    // Columns: [0]=Panel(colspan 2 -> 1 td) or [0],[1] if split, PR, Name, Distance, Passing, Status, Entity
    // Find PR cell: usually index 1 (since first td has colspan="2"), or index 2 if two panel tds exist
    let prIdx = -1;
    for (let i = 0; i < Math.min(3, cellMatches.length); i++) {
      const candidate = stripTags(cellMatches[i][1]);
      if (/^\d+(?:\.\d+)?$/.test(candidate)) {
        prIdx = i;
        break;
      }
    }
    if (prIdx === -1) continue;

    const prCode = stripTags(cellMatches[prIdx][1]);
    const panelHtml = cellMatches.slice(0, prIdx).map((m) => m[1]).join(' ');
    const panelLinkMatch = panelHtml.match(/href="([^"]+)"/i);
    let panelUrl = null;
    if (panelLinkMatch) {
      const raw = panelLinkMatch[1];
      panelUrl = raw.startsWith('http')
        ? raw
        : `${IFCN_BASE}${raw.startsWith('/') ? '' : '/'}${raw}`;
    }

    const nameText = cellMatches[prIdx + 1] ? stripTags(cellMatches[prIdx + 1][1]) : '';
    const distanceText = cellMatches[prIdx + 2] ? stripTags(cellMatches[prIdx + 2][1]) : '';
    const passingHtml = cellMatches[prIdx + 3] ? cellMatches[prIdx + 3][1] : '';
    const passingText = stripTags(passingHtml);
    const passingLines = extractLines(passingHtml);
    const statusHtml = cellMatches[prIdx + 4] ? cellMatches[prIdx + 4][1] : '';
    const statusRaw = stripTags(statusHtml);
    const statusLines = extractLines(statusHtml);
    const entityText = cellMatches[prIdx + 5] ? stripTags(cellMatches[prIdx + 5][1]) : '';

    const upperStatus = statusRaw.toUpperCase();
    const upperPassing = passingText.toUpperCase();

    let status = 'unknown';
    let notice = '';

    if (upperStatus.includes('ABERTO') || upperStatus.includes('OPEN')) {
      const cleanedLines = statusLines
        .map((line) =>
          line
            .replace(/ABERTO\s*\/\s*OPEN/gi, '')
            .replace(/^\s*ABERTO\b/i, '')
            .replace(/^\s*OPEN\b/i, '')
            .replace(/^\s*\((.*)\)\s*$/, '$1')
            .trim()
        )
        .filter(Boolean);

      const closedBranchLines = passingLines.filter((line) =>
        /ENCERRADO|CLOSED|CONDICIONADO/i.test(line)
      );

      const combinedLines = [...cleanedLines];
      for (const branch of closedBranchLines) {
        if (!combinedLines.some((l) => l.toLowerCase().includes(branch.toLowerCase()))) {
          combinedLines.push(branch);
        }
      }

      const cleanedNotice = joinSentences(combinedLines);

      const hasRestriction =
        cleanedNotice.length > 8 ||
        upperPassing.includes('ENCERRADO') ||
        upperStatus.includes('CONDICIONADO') ||
        upperStatus.includes('SENTIDO ÚNICO') ||
        upperStatus.includes('CIRCULAÇÃO CONTROLADA');

      status = hasRestriction ? 'restricted' : 'open';
      notice = cleanedNotice;
    } else if (upperStatus.includes('ENCERRADO') || upperStatus.includes('CLOSED')) {
      status = 'closed';
      const extraLines = statusLines
        .map((line) =>
          line
            .replace(/ENCERRADO\s*\/\s*CLOSED/gi, '')
            .replace(/^\s*ENCERRADO\b/i, '')
            .replace(/^\s*CLOSED\b/i, '')
            .replace(/\bMAPA\b/gi, '')
            .replace(/^\s*\((.*)\)\s*$/, '$1')
            .trim()
        )
        .filter(Boolean);
      notice =
        extraLines.length > 0
          ? joinSentences(extraLines)
          : 'Closed according to IFCN official trail status.';
    }

    results.set(prCode, {
      prCode,
      status,
      notice,
      originalNotice: null,
      rawStatusText: statusRaw,
      officialName: nameText,
      officialDistance: distanceText,
      passingPlaces: passingText,
      managingEntity: entityText || 'IFCN',
      panelUrl,
    });
  }

  return results;
}

async function translateParsedNotices(parsedMap) {
  const entries = [...parsedMap.values()].filter((entry) => entry.notice);
  await Promise.all(
    entries.map(async (entry) => {
      const { translated, original, wasTranslated } = await translateIfcnNotice(
        entry.notice
      );
      entry.notice = translated;
      entry.originalNotice = wasTranslated ? original : null;
    })
  );
}

async function fetchFromIfcn() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(IFCN_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'MadeiraTrailsApp/1.0 (+self-hosted-nixos)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) {
      throw new Error(`IFCN HTTP ${res.status}`);
    }
    const html = await res.text();
    const parsed = parseMadeiraTable(html);
    if (parsed.size < 20) {
      throw new Error(`Unexpectedly small IFCN parse (${parsed.size} trails)`);
    }
    await translateParsedNotices(parsed);
    cache = {
      fetchedAt: new Date().toISOString(),
      source: 'live-ifcn',
      statuses: parsed,
      error: null,
    };
    return cache;
  } catch (err) {
    cache = {
      ...cache,
      error: err instanceof Error ? err.message : String(err),
    };
    return cache;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getLiveIfcnStatuses({ force = false } = {}) {
  const now = Date.now();
  const lastTime = cache.fetchedAt ? Date.parse(cache.fetchedAt) : 0;
  const isFresh = cache.source === 'live-ifcn' && now - lastTime < REFRESH_MS;

  if (!force && isFresh) {
    return cache;
  }

  if (force && now - lastTime < 30_000 && cache.source === 'live-ifcn') {
    return cache;
  }

  if (!inFlight) {
    inFlight = fetchFromIfcn().finally(() => {
      inFlight = null;
    });
  }

  return inFlight;
}

export { IFCN_URL };
