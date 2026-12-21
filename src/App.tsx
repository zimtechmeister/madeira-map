import { useCallback, useEffect, useMemo, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { Sidebar } from './components/Sidebar';
import { MadeiraMap } from './components/MadeiraMap';
import { HikeDetailDrawer } from './components/HikeDetailDrawer';
import { RankingsView } from './components/RankingsView';
import type {
  DrivingRoute,
  FilterState,
  Hike,
  HikesMeta,
  HikeTravelTime,
  Origin,
  SortOption,
} from './types';
import { comparePrCodes } from './utils/format';

const ORIGIN_STORAGE_KEY = 'madeira-trails:origin:v2';

const FALLBACK_ORIGIN: Origin = {
  id: 'pestana-miramar',
  name: 'Pestana Miramar (Funchal)',
  shortName: 'Pestana Miramar',
  lat: 32.6417,
  lon: -16.9249,
  corridor: 'funchal',
  busHubOffsetMin: 10,
};

export function App() {
  const [hikes, setHikes] = useState<Hike[]>([]);
  const [meta, setMeta] = useState<HikesMeta | null>(null);
  const [presets, setPresets] = useState<Origin[]>([FALLBACK_ORIGIN]);
  const [origin, setOrigin] = useState<Origin>(FALLBACK_ORIGIN);
  const [cartoEnabled, setCartoEnabled] = useState(false);
  const [travelTimes, setTravelTimes] = useState<Record<string, HikeTravelTime>>({});
  const [loadingHikes, setLoadingHikes] = useState(true);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'map' | 'rankings'>('map');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pickingOrigin, setPickingOrigin] = useState(false);

  const [selectedHikeId, setSelectedHikeId] = useState<string | null>(null);
  const [hoveredHikeId, setHoveredHikeId] = useState<string | null>(null);

  const [drivingRoute, setDrivingRoute] = useState<DrivingRoute | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [showDrivingRoute, setShowDrivingRoute] = useState(true);

  const [sortBy, setSortBy] = useState<SortOption>('spectacularity');
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    status: 'all',
    type: 'all',
    difficulty: 'all',
    busOnly: false,
  });

  // Initial load: config + hikes
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const [cfgRes, hikesRes] = await Promise.all([
          fetch('/api/config'),
          fetch('/api/hikes'),
        ]);
        if (!cfgRes.ok || !hikesRes.ok) {
          throw new Error('Failed to load Madeira trail data from server');
        }
        const cfg = await cfgRes.json();
        const data = await hikesRes.json();
        if (!active) return;

        setPresets(cfg.presets || [FALLBACK_ORIGIN]);
        setCartoEnabled(Boolean(cfg.cartoEnabled));

        // Load saved origin from localStorage if valid, else server default
        let initialOrigin: Origin = cfg.defaultOrigin || FALLBACK_ORIGIN;
        try {
          const saved = localStorage.getItem(ORIGIN_STORAGE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (
              parsed &&
              typeof parsed.lat === 'number' &&
              typeof parsed.lon === 'number'
            ) {
              initialOrigin = parsed;
            }
          }
        } catch {
          // ignore localStorage errors
        }

        setOrigin(initialOrigin);
        setHikes(data.hikes || []);
        setMeta(data.meta || null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load hikes');
      } finally {
        if (active) setLoadingHikes(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Recompute batch car & bus travel times whenever origin changes
  useEffect(() => {
    let active = true;
    async function loadTravelTimes() {
      setLoadingTimes(true);
      try {
        const res = await fetch('/api/travel-times', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(origin),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active && data.travelTimes) {
          setTravelTimes(data.travelTimes);
        }
      } catch {
        // non-fatal
      } finally {
        if (active) setLoadingTimes(false);
      }
    }
    loadTravelTimes();
    return () => {
      active = false;
    };
  }, [origin]);

  const selectedHike = useMemo(
    () => hikes.find((h) => h.id === selectedHikeId) ?? null,
    [hikes, selectedHikeId]
  );

  // Fetch exact driving route polyline for selected hike
  useEffect(() => {
    if (!selectedHike) {
      setDrivingRoute(null);
      return;
    }
    let active = true;
    async function loadRoute() {
      if (!selectedHike) return;
      setLoadingRoute(true);
      try {
        const params = new URLSearchParams({
          fromLat: String(origin.lat),
          fromLon: String(origin.lon),
          toLat: String(selectedHike.start[0]),
          toLon: String(selectedHike.start[1]),
        });
        const res = await fetch(`/api/route?${params.toString()}`);
        if (!res.ok) return;
        const data: DrivingRoute = await res.json();
        if (active) setDrivingRoute(data);
      } catch {
        // keep previous/fallback
      } finally {
        if (active) setLoadingRoute(false);
      }
    }
    loadRoute();
    return () => {
      active = false;
    };
  }, [selectedHike, origin.lat, origin.lon]);

  const handleSelectOrigin = useCallback((next: Origin) => {
    setOrigin(next);
    setPickingOrigin(false);
    try {
      localStorage.setItem(ORIGIN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const handlePickOriginCoords = useCallback(
    (lat: number, lon: number) => {
      handleSelectOrigin({
        id: 'custom-pin',
        name: `Custom Pin (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
        shortName: `Pin ${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        lat,
        lon,
        description: 'Dropped directly on map',
      });
    },
    [handleSelectOrigin]
  );

  const handleRefreshStatus = useCallback(async () => {
    setRefreshingStatus(true);
    try {
      const res = await fetch('/api/status/refresh', { method: 'POST' });
      if (!res.ok) return;
      const data = await res.json();
      setHikes(data.hikes || []);
      setMeta(data.meta || null);
    } finally {
      setRefreshingStatus(false);
    }
  }, []);

  const handleSelectHike = useCallback((hike: Hike) => {
    setSelectedHikeId(hike.id);
    setSidebarOpen(false);
  }, []);

  const handleOpenOnMap = useCallback((hike: Hike) => {
    setSelectedHikeId(hike.id);
    setViewMode('map');
  }, []);

  // Filtered and sorted hikes for sidebar & map
  const filteredHikes = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return hikes
      .filter((h) => {
        if (filters.status === 'open-any' && h.status === 'closed') return false;
        if (filters.status === 'open' && h.status !== 'open') return false;
        if (filters.status === 'closed' && h.status !== 'closed') return false;
        if (filters.type !== 'all' && h.type !== filters.type) return false;
        if (filters.difficulty !== 'all' && h.difficultyTier !== filters.difficulty)
          return false;
        if (filters.busOnly && !travelTimes[h.id]?.bus.accessible) return false;
        if (!q) return true;
        return (
          h.name.toLowerCase().includes(q) ||
          h.subtitle.toLowerCase().includes(q) ||
          h.codeLabel.toLowerCase().includes(q) ||
          (h.prCode && `pr${h.prCode}`.includes(q.replace(/\s+/g, ''))) ||
          h.region.toLowerCase().includes(q) ||
          h.highlights.some((tag) => tag.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'spectacularity':
            return b.spectacularity - a.spectacularity || a.difficulty - b.difficulty;
          case 'difficulty-asc':
            return a.difficulty - b.difficulty || b.spectacularity - a.spectacularity;
          case 'difficulty-desc':
            return b.difficulty - a.difficulty || b.spectacularity - a.spectacularity;
          case 'value':
            return b.valueScore - a.valueScore;
          case 'car-time': {
            const ta = travelTimes[a.id]?.car.durationMin ?? 9999;
            const tb = travelTimes[b.id]?.car.durationMin ?? 9999;
            return ta - tb;
          }
          case 'bus-time': {
            const ba = travelTimes[a.id]?.bus.durationMin ?? 9999;
            const bb = travelTimes[b.id]?.bus.durationMin ?? 9999;
            return ba - bb;
          }
          case 'pr-number':
            return comparePrCodes(a.prCode, b.prCode);
        }
      });
  }, [hikes, filters, sortBy, travelTimes]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-950 text-slate-100">
      <HeaderBar
        origin={origin}
        presets={presets}
        onSelectOrigin={handleSelectOrigin}
        pickingOrigin={pickingOrigin}
        onTogglePickingOrigin={() => setPickingOrigin((v) => !v)}
        meta={meta}
        refreshing={refreshingStatus}
        onRefreshStatus={handleRefreshStatus}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
      />

      {error ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl border border-rose-500/30 bg-rose-950/25 p-6">
            <h2 className="font-display text-lg font-bold text-rose-200">
              Could not load Madeira trails
            </h2>
            <p className="mt-1 text-xs text-rose-300/80">{error}</p>
          </div>
        </div>
      ) : loadingHikes ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
          <p className="text-xs font-medium text-slate-400">
            Syncing Madeira trails &amp; live IFCN status…
          </p>
        </div>
      ) : viewMode === 'rankings' ? (
        <RankingsView
          hikes={hikes}
          origin={origin}
          travelTimes={travelTimes}
          onOpenOnMap={handleOpenOnMap}
        />
      ) : (
        <main className="relative flex flex-1 overflow-hidden">
          <Sidebar
            hikes={filteredHikes}
            totalCount={hikes.length}
            origin={origin}
            travelTimes={travelTimes}
            loadingTimes={loadingTimes}
            selectedHikeId={selectedHikeId}
            hoveredHikeId={hoveredHikeId}
            onSelectHike={handleSelectHike}
            onHoverHike={setHoveredHikeId}
            filters={filters}
            onChangeFilters={setFilters}
            sortBy={sortBy}
            onChangeSort={setSortBy}
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
          />

          <MadeiraMap
            hikes={filteredHikes}
            origin={origin}
            cartoEnabled={cartoEnabled}
            travelTimes={travelTimes}
            selectedHike={selectedHike}
            hoveredHikeId={hoveredHikeId}
            drivingRoute={drivingRoute}
            showDrivingRoute={showDrivingRoute}
            pickingOrigin={pickingOrigin}
            onSelectHike={handleSelectHike}
            onHoverHike={setHoveredHikeId}
            onPickOriginCoords={handlePickOriginCoords}
            onCancelPickingOrigin={() => setPickingOrigin(false)}
          />

          <HikeDetailDrawer
            hike={selectedHike}
            totalHikes={hikes.length}
            origin={origin}
            travelTime={selectedHike ? travelTimes[selectedHike.id] ?? null : null}
            drivingRoute={drivingRoute}
            loadingRoute={loadingRoute}
            showDrivingRoute={showDrivingRoute}
            onToggleDrivingRoute={() => setShowDrivingRoute((v) => !v)}
            meta={meta}
            onClose={() => setSelectedHikeId(null)}
          />
        </main>
      )}
    </div>
  );
}

export default App;
