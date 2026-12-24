export type TrailStatus = 'open' | 'restricted' | 'closed';
export type TrailType = 'vereda' | 'levada' | 'coastal' | 'laurissilva';
export type DifficultyTier = 'Easy' | 'Moderate' | 'Hard' | 'Expert';
export type BusAccess = 'direct' | 'transfer' | 'shuttle' | 'none';
export type RouteFormat = 'loop' | 'out-and-back' | 'one-way';
export type TransportMode = 'car' | 'no-car';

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

export interface EndpointAccess {
  name: string;
  roadAccess: boolean;
  busAccess: BusAccess;
  busCorridor: string;
  busLines: string[];
  busStopName: string;
  busWalkMinutes: number;
  baseBusMinutesFromFunchal: number | null;
  returnNotes: string;
}

export interface TrailContinuation {
  id: string;
  kind: 'trail' | 'return-back';
  targetHikeId?: string;
  targetCodeLabel?: string | null;
  targetName?: string | null;
  targetStatus?: TrailStatus | null;
  targetStatusNotice?: string | null;
  direction?: 'forward' | 'reverse';
  label: string;
  shortLabel: string;
  badge: string;
  recommended?: boolean;
  extraDistanceKm: number;
  extraDurationMinutes: number;
  extraElevationGainM: number;
  extraElevationLossM?: number;
  finalEndName: string;
  finalEndCoord: [number, number];
  finalEndRoadAccess: boolean;
  summary: string;
  carAdvice: string;
  noCarAdvice: string;
  exitBusAccess: BusAccess;
  exitBusCorridor: string;
  exitBusLines: string[];
  exitBusStopName: string;
  exitBusWalkMinutes: number;
  exitBaseBusMinutesFromFunchal: number | null;
}

export interface Hike {
  id: string;
  prCode: string | null;
  codeLabel: string;
  name: string;
  subtitle: string;
  region: string;
  type: TrailType;
  routeFormat: RouteFormat;
  startRoadAccess: boolean;
  endRoadAccess: boolean;
  startAccessNote?: string | null;
  approachHikeIds?: string[];
  endAccess?: EndpointAccess | null;
  continuations: TrailContinuation[];
  defaultContinuationId?: string | null;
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

export interface TaxiCostEstimate {
  boltEur: number;
  taxiEur: number;
  distanceKm: number;
  maxPassengers: 4;
}

export interface BusCostEstimate {
  kind: 'walk' | 'bus' | 'bus-plus-taxi' | 'shuttle';
  busMinEur: number;
  busMaxEur: number;
  roundTripMinEur?: number;
  roundTripMaxEur?: number;
  taxiAddon: TaxiCostEstimate | null;
  note: string;
}

export interface CarEstimate {
  durationMin: number;
  distanceKm: number;
  source: 'osrm' | 'estimate';
  taxiCost?: TaxiCostEstimate | null;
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
  cost?: BusCostEstimate | null;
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
  taxiCost?: TaxiCostEstimate | null;
}

export interface PlanLogistics {
  hikeId: string;
  continuationId: string | null;
  isRoundTrip: boolean;
  startRoadAccess: boolean;
  finishRoadAccess: boolean;
  finalEndName: string;
  finalEndCoord: [number, number];
  outboundRoute: DrivingRoute;
  outboundBus: BusEstimate;
  returnToOriginRoute: DrivingRoute | null;
  returnToOriginBus: BusEstimate | null;
  returnToStartRoute: DrivingRoute | null;
  returnToStartBus: BusEstimate | null;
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
  routeFormat: 'all' | 'round-trip' | 'one-way';
  difficulty: 'all' | DifficultyTier;
  busOnly: boolean;
  favoriteFilter: 'all' | 'any' | string; // 'all', 'any' (anyone's fav), or a FamilyMember['id']
}
