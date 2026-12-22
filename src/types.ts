export type TrailStatus = 'open' | 'restricted' | 'closed';
export type TrailType = 'vereda' | 'levada' | 'coastal' | 'laurissilva';
export type DifficultyTier = 'Easy' | 'Moderate' | 'Hard' | 'Expert';
export type BusAccess = 'direct' | 'transfer' | 'shuttle' | 'none';

export interface Origin {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  corridor?: string;
  busHubOffsetMin?: number;
  description?: string;
}

export interface DifficultyFactors {
  stamina: number; // 1-5
  exposure: number; // 1-5
  terrain: number; // 1-5
  tunnels: boolean;
}

export interface Hike {
  id: string;
  prCode: string | null;
  codeLabel: string;
  name: string;
  subtitle: string;
  region: string;
  type: TrailType;
  startName: string;
  endName: string;
  start: [number, number];
  end: [number, number];
  waypoints: [number, number][];
  trailSegments?: [number, number][][];
  trailStart?: [number, number];
  trailEnd?: [number, number];
  isLoop?: boolean;
  trailGeometrySource?: 'osm-relation' | 'osm-foot-route' | 'waypoints';
  distanceKm: number;
  isOutAndBack: boolean;
  totalDistanceKm: number;
  durationHours: string;
  durationMinutes: number;
  elevationGainM: number;
  minAltitudeM: number;
  maxAltitudeM: number;
  spectacularity: number;
  spectacularityReason: string;
  spectacularityRank: number;
  difficulty: number;
  difficultyTier: DifficultyTier;
  difficultyRank: number;
  difficultyFactors: DifficultyFactors;
  valueScore: number;
  busAccess: BusAccess;
  busCorridor: string;
  busLines: string[];
  busStopName: string;
  busWalkMinutes: number;
  baseBusMinutesFromFunchal: number | null;
  busNotes: string;
  parkingInfo: string;
  description: string;
  highlights: string[];
  gearAlerts: string[];
  ifcnFee: boolean;
  managingEntity: string;
  status: TrailStatus;
  statusNotice: string;
  statusNoticeOriginal?: string | null;
  statusSource: 'ifcn-live' | 'snapshot' | 'unclassified';
  panelUrl: string | null;
  officialPassingPlaces: string | null;
}

export interface CarEstimate {
  durationMin: number;
  distanceKm: number;
  source: 'osrm' | 'estimate';
}

export interface BusEstimate {
  accessible: boolean;
  mode: 'direct' | 'transfer' | 'shuttle' | 'walk' | 'none';
  durationMin: number | null;
  lines: string[];
  stopName: string;
  walkMin: number;
  transfers: number | null;
  summary: string;
  detail: string;
}

export interface HikeTravelTime {
  car: CarEstimate;
  bus: BusEstimate;
}

export interface DrivingRoute {
  durationMin: number;
  distanceKm: number;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][]; // [lon, lat]
  };
  source: 'osrm' | 'estimate';
}

export interface HikesMeta {
  counts: {
    total: number;
    open: number;
    restricted: number;
    closed: number;
  };
  ifcnSource: 'live-ifcn' | 'fallback';
  ifcnFetchedAt: string | null;
  ifcnUrl: string;
  ifcnError: string | null;
  simplificaFeeUrl: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  color: string;
  createdAt?: string;
}

export type FavoritesMap = Record<string, string[]>;

export type SortOption =
  | 'spectacularity'
  | 'favorites'
  | 'difficulty-asc'
  | 'difficulty-desc'
  | 'value'
  | 'car-time'
  | 'bus-time'
  | 'pr-number';

export interface FilterState {
  search: string;
  status: 'all' | 'open-any' | 'open' | 'closed';
  type: 'all' | TrailType;
  difficulty: 'all' | DifficultyTier;
  busOnly: boolean;
  favoriteFilter: 'all' | 'any' | string; // 'all', 'any' (anyone's fav), or a FamilyMember['id']
}
