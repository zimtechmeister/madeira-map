import type {
  DifficultyTier,
  Origin,
  RouteFormat,
  TrailStatus,
  TrailType,
} from '../types';

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
    return '—';
  }
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Snapshot';
  const diffSec = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  return `${diffHr}h ago`;
}

export type GoogleMapsTravelMode = 'driving' | 'transit' | 'walking';

export function buildGoogleMapsCoordsUrl(
  from: [number, number],
  to: [number, number],
  mode: GoogleMapsTravelMode = 'driving'
): string {
  const params = new URLSearchParams({
    api: '1',
    origin: `${from[0].toFixed(5)},${from[1].toFixed(5)}`,
    destination: `${to[0].toFixed(5)},${to[1].toFixed(5)}`,
    travelmode: mode,
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildGoogleMapsUrl(
  origin: Origin,
  dest: [number, number],
  mode: GoogleMapsTravelMode = 'driving'
): string {
  return buildGoogleMapsCoordsUrl([origin.lat, origin.lon], dest, mode);
}

export function openGoogleMapsDirections(
  origin: Origin,
  dest: [number, number],
  mode: GoogleMapsTravelMode = 'driving'
): void {
  const url = buildGoogleMapsUrl(origin, dest, mode);
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function getRouteFormatMeta(format: RouteFormat): {
  label: string;
  shortLabel: string;
  badgeClass: string;
} {
  switch (format) {
    case 'loop':
      return {
        label: 'Loop',
        shortLabel: 'Loop',
        badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
      };
    case 'out-and-back':
      return {
        label: 'Out & Back',
        shortLabel: 'Out & Back',
        badgeClass: 'bg-slate-800/90 text-slate-300 border-slate-700/80',
      };
    case 'one-way':
      return {
        label: 'One-Way',
        shortLabel: 'One-Way',
        badgeClass: 'bg-violet-500/15 text-violet-200 border-violet-400/35',
      };
  }
}

export function getStatusMeta(status: TrailStatus): {
  label: string;
  shortLabel: string;
  dotClass: string;
  badgeClass: string;
  markerBg: string;
  markerBorder: string;
} {
  switch (status) {
    case 'open':
      return {
        label: 'Open',
        shortLabel: 'Open',
        dotClass: 'bg-emerald-400',
        badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
        markerBg: '#059669',
        markerBorder: '#6ee7b7',
      };
    case 'restricted':
      return {
        label: 'Open (Restricted)',
        shortLabel: 'Restricted',
        dotClass: 'bg-amber-400',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
        markerBg: '#d97706',
        markerBorder: '#fcd34d',
      };
    case 'closed':
      return {
        label: 'Closed',
        shortLabel: 'Closed',
        dotClass: 'bg-rose-400',
        badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
        markerBg: '#e11d48',
        markerBorder: '#fda4af',
      };
  }
}

export function getDifficultyMeta(tier: DifficultyTier): {
  badgeClass: string;
  barClass: string;
} {
  switch (tier) {
    case 'Easy':
      return {
        badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
        barClass: 'bg-gradient-to-r from-teal-400 to-emerald-400',
      };
    case 'Moderate':
      return {
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        barClass: 'bg-gradient-to-r from-amber-400 to-orange-400',
      };
    case 'Hard':
      return {
        badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
        barClass: 'bg-gradient-to-r from-orange-500 to-rose-500',
      };
    case 'Expert':
      return {
        badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
        barClass: 'bg-gradient-to-r from-rose-500 to-fuchsia-500',
      };
  }
}

export function getTypeLabel(type: TrailType): string {
  switch (type) {
    case 'vereda':
      return 'Mountain / Vereda';
    case 'levada':
      return 'Levada';
    case 'coastal':
      return 'Coastal Cliffs';
    case 'laurissilva':
      return 'Laurissilva Forest';
  }
}

export function comparePrCodes(a: string | null, b: string | null): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const [aMaj, aMin = 0] = a.split('.').map(Number);
  const [bMaj, bMin = 0] = b.split('.').map(Number);
  return aMaj - bMaj || aMin - bMin;
}

export const MEMBER_COLOR_PALETTE = [
  '#10b981',
  '#38bdf8',
  '#f43f5e',
  '#f59e0b',
  '#a855f7',
  '#ec4899',
  '#14b8a6',
  '#fb923c',
];

export function getMemberInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
