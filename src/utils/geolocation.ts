import type { Origin } from '../types';

export const MADEIRA_BOUNDS = {
  minLat: 32.5,
  maxLat: 33.0,
  minLon: -17.4,
  maxLon: -16.5,
} as const;

export function isWithinMadeira(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= MADEIRA_BOUNDS.minLat &&
    lat <= MADEIRA_BOUNDS.maxLat &&
    lon >= MADEIRA_BOUNDS.minLon &&
    lon <= MADEIRA_BOUNDS.maxLon
  );
}

const GEO_PERMISSION_DENIED = 1;
const GEO_TIMEOUT = 3;

function requestPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function getGeoErrorCode(err: unknown): number | null {
  if (
    err &&
    typeof err === 'object' &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'number'
  ) {
    return (err as { code: number }).code;
  }
  return null;
}

export async function detectCurrentMadeiraOrigin(): Promise<Origin> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new Error('Geolocation is not supported by this browser.');
  }

  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    throw new Error(
      'Location access requires a secure connection (HTTPS or localhost).'
    );
  }

  let position: GeolocationPosition;
  try {
    position = await requestPosition({
      enableHighAccuracy: true,
      timeout: 10_000,
      maximumAge: 30_000,
    });
  } catch (err) {
    if (getGeoErrorCode(err) === GEO_PERMISSION_DENIED) {
      throw new Error(
        'Location permission denied. Allow location access in your browser settings and try again.'
      );
    }

    // Retry once with lower accuracy (faster & more reliable indoors / on Wi-Fi)
    try {
      position = await requestPosition({
        enableHighAccuracy: false,
        timeout: 10_000,
        maximumAge: 300_000,
      });
    } catch (fallbackErr) {
      const code = getGeoErrorCode(fallbackErr);
      if (code === GEO_PERMISSION_DENIED) {
        throw new Error(
          'Location permission denied. Allow location access in your browser settings and try again.'
        );
      }
      if (code === GEO_TIMEOUT) {
        throw new Error(
          'Location request timed out. Check your GPS signal and try again.'
        );
      }
      throw new Error(
        'Could not determine your current location. Check your device location settings and try again.'
      );
    }
  }

  const { latitude: lat, longitude: lon, accuracy } = position.coords;

  if (!isWithinMadeira(lat, lon)) {
    throw new Error(
      `Your current location (${lat.toFixed(4)}, ${lon.toFixed(4)}) is outside Madeira. Pick a Madeira preset or drop a pin on the map instead.`
    );
  }

  return {
    id: 'current-location',
    name: `Current Location (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
    shortName: 'Current Location',
    lat,
    lon,
    description:
      typeof accuracy === 'number' && Number.isFinite(accuracy)
        ? `Device GPS (±${Math.round(accuracy)} m)`
        : 'Detected from your device',
  };
}
