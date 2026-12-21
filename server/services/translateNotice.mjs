const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const translationCache = new Map();
const MAX_CACHE_ENTRIES = 500;

const PT_HINT_RE =
  /[áàâãéêíóôõúç]|\b(percurso|sentido|único|entre|aberto|reaberto|encerrado|condicionado|circulação|controlada|troço|alternativo|denominado|regresso|ida|pela|pelo|pelos|pelas|devido|obras|manutenção|trabalhos|derrocada|queda|pedras|aviso|temporariamente|parcialmente|partir|vereda|levada|túneis|túnel|meteorológicas|adversas|segurança|acesso|ponte|escadas|água|chuva|vento)\b/i;

function formatDatesUnambiguously(text) {
  return text.replace(
    /\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\/(20\d{2})\b/g,
    (_, d, m, y) => {
      const monthName = MONTHS_EN[Number(m) - 1];
      return monthName ? `${Number(d)} ${monthName} ${y}` : `${d}/${m}/${y}`;
    }
  );
}

function cleanPunctuation(text) {
  return text
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([.;:!?])(?=[A-Za-zÀ-ÿ])/g, '$1 ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function capitalizeFirst(text) {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Deterministic Portuguese -> English translator tailored to IFCN Madeira trail notices.
 * Used as an instant offline fallback whenever live translation is unavailable.
 */
export function translateIfcnFallback(ptText) {
  if (!ptText || !ptText.trim()) return '';

  let out = formatDatesUnambiguously(ptText);

  const replacements = [
    [/\bpercurso nos dois sentidos entre (?:o |a |os |as )?/gi, 'Two-way trail between '],
    [/\bpercurso de sentido único entre (?:o |a |os |as )?/gi, 'One-way trail between '],
    [/\bcirculação controlada num único sentido\b/gi, 'Controlled one-way circulation'],
    [/\bcirculação condicionada\b/gi, 'Restricted circulation'],
    [/\bcirculação num único sentido\b/gi, 'One-way circulation'],
    [/\bsentido único\b/gi, 'one-way'],
    [/\bnos dois sentidos\b/gi, 'in both directions'],
    [/\breaberto a partir de\b/gi, 'reopened from'],
    [/\breaberta a partir de\b/gi, 'reopened from'],
    [/\baberto a partir de\b/gi, 'open from'],
    [/\bencerrado a partir de\b/gi, 'closed from'],
    [/\bencerrado temporariamente\b/gi, 'temporarily closed'],
    [/\bparcialmente encerrado\b/gi, 'partially closed'],
    [/\bparcialmente aberto\b/gi, 'partially open'],
    [/\baté novo aviso\b/gi, 'until further notice'],
    [/\bpor motivos de segurança\b/gi, 'for safety reasons'],
    [/\bdevido às condições meteorológicas adversas\b/gi, 'due to adverse weather conditions'],
    [/\bdevido a condições meteorológicas adversas\b/gi, 'due to adverse weather conditions'],
    [/\bcondições meteorológicas adversas\b/gi, 'adverse weather conditions'],
    [/\bqueda de pedras\b/gi, 'rockfall'],
    [/\bqueda de árvores\b/gi, 'fallen trees'],
    [/\bderrocadas\b/gi, 'landslides'],
    [/\bderrocada\b/gi, 'landslide'],
    [/\bobras de manutenção\b/gi, 'maintenance works'],
    [/\btrabalhos de manutenção\b/gi, 'maintenance works'],
    [/\btrabalhos de limpeza\b/gi, 'clearing works'],
    [/\btrabalhos de recuperação\b/gi, 'restoration works'],
    [/\bpelo troço alternativo,\s*denominado de\b/gi, 'via the alternative section known as'],
    [/\bpelo troço alternativo\b/gi, 'via the alternative section'],
    [/\bdenominado de\b/gi, 'known as'],
    [/\btroço alternativo\b/gi, 'alternative section'],
    [/\btroço\b/gi, 'section'],
    [/\(\s*ida\s*\)/gi, '(outbound)'],
    [/\(\s*regresso\s*\)/gi, '(return)'],
    [/\bpelos túneis\b/gi, 'via the tunnels'],
    [/\bpelo túnel\b/gi, 'via the tunnel'],
    [/\bvereda oeste\b/gi, 'West trail'],
    [/\bvereda este\b/gi, 'East trail'],
    [/\bpela\s+(Levada\b)/gi, 'along $1'],
    [/\bpelo\s+(Pico\b)/gi, 'via $1'],
    [/\bpela\s+/gi, 'via '],
    [/\bpelo\s+/gi, 'via '],
    [/\bdevido a\b/gi, 'due to'],
    [/\btemporariamente\b/gi, 'temporarily'],
    [/\bcondicionado\b/gi, 'restricted'],
    [/\bencerrado\b/gi, 'closed'],
    [/\baberto\b/gi, 'open'],
    [/\bentre (?:o|a|os|as) /gi, 'between '],
    [/\be (?:o|a|os|as) /gi, 'and '],
    [/\be (?=[A-Z0-9])/g, 'and '],
  ];

  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }

  return capitalizeFirst(cleanPunctuation(out));
}

function polishTranslatedNotice(enText) {
  let out = cleanPunctuation(enText);
  // Restore clean phrasing for Madeira hiking terms occasionally literalized by MT
  out = out
    .replace(/\bRoute in both directions\b/g, 'Two-way route')
    .replace(/\bgoing\)/gi, 'outbound)')
    .replace(/\b\(round trip\)/gi, '(return)')
    .replace(/\bcalled Bypass\b/gi, 'known as Bypass')
    .replace(/\bcontrolled circulation in one direction\b/gi, 'Controlled one-way circulation')
    .replace(/\bcontrolled one-way traffic\b/gi, 'Controlled one-way circulation')
    .replace(/\bEast footpath\b/gi, 'East trail')
    .replace(/\bWest footpath\b/gi, 'West trail')
    .replace(/\bEast path\b/gi, 'East trail')
    .replace(/\bWest path\b/gi, 'West trail');
  return capitalizeFirst(out);
}

async function fetchLiveTranslation(ptText) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const url =
      'https://translate.googleapis.com/translate_a/single?client=gtx&sl=pt&tl=en&dt=t&q=' +
      encodeURIComponent(ptText);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'MadeiraTrailsApp/1.0 (+self-hosted-nixos)',
      },
    });
    if (!res.ok) {
      throw new Error(`Translate HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('Unexpected translate payload');
    }
    const joined = data[0]
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('');
    if (!joined.trim()) {
      throw new Error('Empty translation result');
    }
    return polishTranslatedNotice(joined);
  } finally {
    clearTimeout(timeout);
  }
}

export function looksPortuguese(text) {
  if (!text || !text.trim()) return false;
  return PT_HINT_RE.test(text);
}

/**
 * Translates a Portuguese IFCN notice into crisp English.
 * Uses cached live translation with an automatic offline IFCN glossary fallback.
 */
export async function translateIfcnNotice(rawNotice) {
  const normalized = cleanPunctuation(rawNotice || '');
  if (!normalized || !looksPortuguese(normalized)) {
    return {
      translated: normalized,
      original: null,
      wasTranslated: false,
    };
  }

  const cached = translationCache.get(normalized);
  if (cached) {
    return {
      translated: cached,
      original: normalized,
      wasTranslated: cached !== normalized,
    };
  }

  // Format DD/MM/YYYY dates to DD Mon YYYY before MT so dates never flip to MM/DD/YYYY
  const prepped = formatDatesUnambiguously(normalized);

  let translated;
  try {
    translated = await fetchLiveTranslation(prepped);
  } catch {
    translated = translateIfcnFallback(normalized);
  }

  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = translationCache.keys().next().value;
    if (firstKey !== undefined) translationCache.delete(firstKey);
  }
  translationCache.set(normalized, translated);

  return {
    translated,
    original: normalized,
    wasTranslated: translated !== normalized,
  };
}
