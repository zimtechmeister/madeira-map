import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { Sidebar } from './components/Sidebar';
import { MadeiraMap } from './components/MadeiraMap';
import { HikeDetailDrawer } from './components/HikeDetailDrawer';
import { RankingsView } from './components/RankingsView';
import { MemberPickerModal } from './components/MemberPickerModal';
import type {
  FamilyMember,
  FavoritesMap,
  FilterState,
  Hike,
  HikesMeta,
  HikeTravelTime,
  Origin,
  PlanLogistics,
  SortOption,
  TransportMode,
} from './types';
import { comparePrCodes } from './utils/format';
import { detectCurrentMadeiraOrigin } from './utils/geolocation';

const ORIGIN_STORAGE_KEY = 'madeira-trails:origin:v2';
const TRANSPORT_STORAGE_KEY = 'madeira-trails:transport-mode:v1';
const TRAVELERS_STORAGE_KEY = 'madeira-trails:travelers:v1';
const ACTIVE_MEMBER_STORAGE_KEY = 'madeira-trails:active-member:v1';
const MEMBER_PROMPT_DISMISSED_KEY = 'madeira-trails:member-prompt-dismissed:v1';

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
  const [transportMode, setTransportMode] = useState<TransportMode>(() => {
    try {
      const saved = localStorage.getItem(TRANSPORT_STORAGE_KEY);
      if (saved === 'car' || saved === 'no-car') return saved;
    } catch {
      // ignore storage errors
    }
    return 'car';
  });
  const [travelers, setTravelers] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(TRAVELERS_STORAGE_KEY));
      if (Number.isInteger(saved) && saved >= 1 && saved <= 8) return saved;
    } catch {
      // ignore storage errors
    }
    return 1;
  });
  const [cartoEnabled, setCartoEnabled] = useState(false);
  const [travelTimes, setTravelTimes] = useState<Record<string, HikeTravelTime>>({});
  const [loadingHikes, setLoadingHikes] = useState(true);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [favorites, setFavorites] = useState<FavoritesMap>({});
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);
  const [memberPickerOpen, setMemberPickerOpen] = useState(false);
  const [pendingFavoriteHike, setPendingFavoriteHike] = useState<Hike | null>(null);

  const [viewMode, setViewMode] = useState<'map' | 'rankings'>('map');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pickingOrigin, setPickingOrigin] = useState(false);
  const [locatingOrigin, setLocatingOrigin] = useState(false);
  const [locationError, setLocationError] = useState<{
    message: string;
    source: 'header' | 'map';
  } | null>(null);
  const [focusOriginToken, setFocusOriginToken] = useState(0);
  const locatingRef = useRef(false);
  const locateSeqRef = useRef(0);

  const [selectedHikeId, setSelectedHikeId] = useState<string | null>(null);
  const [selectedContinuationId, setSelectedContinuationId] = useState<string | null>(
    null
  );
  const [hoveredHikeId, setHoveredHikeId] = useState<string | null>(null);

  const [planLogistics, setPlanLogistics] = useState<PlanLogistics | null>(null);
  const [loadingLogistics, setLoadingLogistics] = useState(false);
  const [showDrivingRoute, setShowDrivingRoute] = useState(true);

  const [sortBy, setSortBy] = useState<SortOption>('spectacularity');
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    status: 'all',
    type: 'all',
    routeFormat: 'all',
    difficulty: 'all',
    busOnly: false,
    favoriteFilter: 'all',
  });

  const handleChangeTransportMode = useCallback((mode: TransportMode) => {
    setTransportMode(mode);
    try {
      localStorage.setItem(TRANSPORT_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleChangeTravelers = useCallback((next: number) => {
    const clamped = Math.max(1, Math.min(8, Math.round(next)));
    setTravelers(clamped);
    try {
      localStorage.setItem(TRAVELERS_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  }, []);

  const applyServerFavoritesState = useCallback(
    (nextMembers: FamilyMember[], nextFavorites: FavoritesMap) => {
      setMembers(nextMembers);
      setFavorites(nextFavorites);
      const validIds = new Set(nextMembers.map((m) => m.id));
      setActiveMemberId((cur) => {
        if (cur && !validIds.has(cur)) {
          try {
            localStorage.removeItem(ACTIVE_MEMBER_STORAGE_KEY);
          } catch {
            // ignore storage errors
          }
          return null;
        }
        return cur;
      });
      setFilters((cur) => {
        if (
          cur.favoriteFilter !== 'all' &&
          cur.favoriteFilter !== 'any' &&
          !validIds.has(cur.favoriteFilter)
        ) {
          return { ...cur, favoriteFilter: 'all' };
        }
        return cur;
      });
    },
    []
  );

  const refreshFavorites = useCallback(async () => {
    try {
      const res = await fetch('/api/favorites');
      if (!res.ok) return;
      const data = await res.json();
      applyServerFavoritesState(data.members || [], data.favorites || {});
    } catch {
      // non-fatal background sync error
    }
  }, [applyServerFavoritesState]);

  // Initial load: config + hikes + shared family favorites
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const [cfgRes, hikesRes, favRes] = await Promise.all([
          fetch('/api/config'),
          fetch('/api/hikes'),
          fetch('/api/favorites').catch(() => null),
        ]);
        if (!cfgRes.ok || !hikesRes.ok) {
          throw new Error('Failed to load Madeira trail data from server');
        }
        const cfg = await cfgRes.json();
        const data = await hikesRes.json();
        const favData = favRes && favRes.ok ? await favRes.json() : null;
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

        const loadedMembers: FamilyMember[] = favData?.members || [];
        const loadedFavorites: FavoritesMap = favData?.favorites || {};
        setMembers(loadedMembers);
        setFavorites(loadedFavorites);

        // Restore previously selected family member (no password)
        let restoredMemberId: string | null = null;
        try {
          const savedMemberId = localStorage.getItem(ACTIVE_MEMBER_STORAGE_KEY);
          if (
            savedMemberId &&
            loadedMembers.some((m) => m.id === savedMemberId)
          ) {
            restoredMemberId = savedMemberId;
          } else if (savedMemberId) {
            localStorage.removeItem(ACTIVE_MEMBER_STORAGE_KEY);
          }
        } catch {
          // ignore storage errors
        }
        setActiveMemberId(restoredMemberId);

        // Prompt visitor to pick/add their name on first visit if no person is selected
        if (!restoredMemberId) {
          let dismissed = false;
          try {
            dismissed =
              sessionStorage.getItem(MEMBER_PROMPT_DISMISSED_KEY) === '1';
          } catch {
            // ignore storage errors
          }
          if (!dismissed) {
            setMemberPickerOpen(true);
          }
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

  // Keep family favorites synced across devices on focus / periodic poll
  useEffect(() => {
    const onFocus = () => {
      refreshFavorites();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshFavorites();
      }
    };
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshFavorites();
      }
    }, 30_000);

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [refreshFavorites]);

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

  const activeContinuation = useMemo(() => {
    if (!selectedHike || !selectedContinuationId) return null;
    return (
      selectedHike.continuations.find((c) => c.id === selectedContinuationId) ??
      null
    );
  }, [selectedHike, selectedContinuationId]);

  const activeMember = useMemo(
    () => members.find((m) => m.id === activeMemberId) ?? null,
    [members, activeMemberId]
  );

  const activeMemberFavoriteCount = useMemo(() => {
    if (!activeMemberId) return 0;
    let count = 0;
    for (const ids of Object.values(favorites)) {
      if (ids.includes(activeMemberId)) count++;
    }
    return count;
  }, [favorites, activeMemberId]);

  // Fetch multi-leg plan logistics (outbound + return home + return-to-car) whenever hike, continuation, or origin changes
  useEffect(() => {
    if (!selectedHike) {
      setPlanLogistics(null);
      return;
    }
    let active = true;
    async function loadPlanLogistics() {
      if (!selectedHike) return;
      setLoadingLogistics(true);
      try {
        const res = await fetch('/api/plan-logistics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin,
            hikeId: selectedHike.id,
            continuationId: selectedContinuationId,
          }),
        });
        if (!res.ok) return;
        const data: PlanLogistics = await res.json();
        if (active) setPlanLogistics(data);
      } catch {
        // keep previous/fallback
      } finally {
        if (active) setLoadingLogistics(false);
      }
    }
    loadPlanLogistics();
    return () => {
      active = false;
    };
  }, [selectedHike, selectedContinuationId, origin]);

  const activePlanLogistics = useMemo(() => {
    if (!planLogistics || !selectedHike) return null;
    if (planLogistics.hikeId !== selectedHike.id) return null;
    if ((planLogistics.continuationId ?? null) !== (selectedContinuationId ?? null)) {
      return null;
    }
    return planLogistics;
  }, [planLogistics, selectedHike, selectedContinuationId]);

  const applyOrigin = useCallback((next: Origin) => {
    setOrigin(next);
    setPickingOrigin(false);
    setLocationError(null);
    try {
      localStorage.setItem(ORIGIN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const handleSelectOrigin = useCallback(
    (next: Origin) => {
      locateSeqRef.current += 1;
      locatingRef.current = false;
      setLocatingOrigin(false);
      applyOrigin(next);
    },
    [applyOrigin]
  );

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

  const handleUseCurrentLocation = useCallback(
    async (source: 'header' | 'map'): Promise<boolean> => {
      if (locatingRef.current) return false;
      const seq = ++locateSeqRef.current;
      locatingRef.current = true;
      setLocatingOrigin(true);
      setLocationError(null);
      setPickingOrigin(false);

      try {
        const detected = await detectCurrentMadeiraOrigin();
        if (locateSeqRef.current !== seq) return false;
        applyOrigin(detected);
        setFocusOriginToken((n) => n + 1);
        return true;
      } catch (err) {
        if (locateSeqRef.current === seq) {
          setLocationError({
            message:
              err instanceof Error
                ? err.message
                : 'Could not determine your current location.',
            source,
          });
        }
        return false;
      } finally {
        if (locateSeqRef.current === seq) {
          locatingRef.current = false;
          setLocatingOrigin(false);
        }
      }
    },
    [applyOrigin]
  );

  const handleDismissLocationError = useCallback(() => {
    setLocationError(null);
  }, []);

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

  const applyToggleFavorite = useCallback(
    async (hikeId: string, memberId: string) => {
      setFavorites((prev) => {
        const cur = prev[hikeId] || [];
        const exists = cur.includes(memberId);
        const nextList = exists
          ? cur.filter((id) => id !== memberId)
          : [...cur, memberId];
        const next = { ...prev };
        if (nextList.length === 0) {
          delete next[hikeId];
        } else {
          next[hikeId] = nextList;
        }
        return next;
      });

      try {
        const res = await fetch('/api/favorites/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hikeId, memberId }),
        });
        if (!res.ok) {
          await refreshFavorites();
          return;
        }
        const data = await res.json();
        applyServerFavoritesState(data.members || [], data.favorites || {});
      } catch {
        await refreshFavorites();
      }
    },
    [applyServerFavoritesState, refreshFavorites]
  );

  const handleToggleFavorite = useCallback(
    (hike: Hike, explicitMemberId?: string) => {
      const targetMemberId = explicitMemberId || activeMemberId;
      if (!targetMemberId || !members.some((m) => m.id === targetMemberId)) {
        setPendingFavoriteHike(hike);
        setMemberPickerOpen(true);
        return;
      }
      void applyToggleFavorite(hike.id, targetMemberId);
    },
    [activeMemberId, members, applyToggleFavorite]
  );

  const handleSelectMember = useCallback(
    (member: FamilyMember) => {
      setActiveMemberId(member.id);
      setMemberPickerOpen(false);
      try {
        localStorage.setItem(ACTIVE_MEMBER_STORAGE_KEY, member.id);
      } catch {
        // ignore storage errors
      }
      if (pendingFavoriteHike) {
        const hikeToToggle = pendingFavoriteHike;
        setPendingFavoriteHike(null);
        void applyToggleFavorite(hikeToToggle.id, member.id);
      }
    },
    [pendingFavoriteHike, applyToggleFavorite]
  );

  const handleAddMember = useCallback(
    async (name: string, color?: string): Promise<FamilyMember | null> => {
      const res = await fetch('/api/favorites/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not add person');
      }
      applyServerFavoritesState(data.members || [], data.favorites || {});
      return data.member || null;
    },
    [applyServerFavoritesState]
  );

  const handleDeleteMember = useCallback(
    async (memberId: string) => {
      const res = await fetch(
        `/api/favorites/members/${encodeURIComponent(memberId)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) return;
      const data = await res.json();
      applyServerFavoritesState(data.members || [], data.favorites || {});
    },
    [applyServerFavoritesState]
  );

  const handleDismissMemberPicker = useCallback(() => {
    setMemberPickerOpen(false);
    setPendingFavoriteHike(null);
    try {
      sessionStorage.setItem(MEMBER_PROMPT_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSelectHike = useCallback((hike: Hike) => {
    setSelectedHikeId(hike.id);
    setSelectedContinuationId(hike.defaultContinuationId ?? null);
    setSidebarOpen(false);
  }, []);

  const handleOpenOnMap = useCallback((hike: Hike) => {
    setSelectedHikeId(hike.id);
    setSelectedContinuationId(hike.defaultContinuationId ?? null);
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
        if (filters.routeFormat === 'round-trip' && h.routeFormat === 'one-way')
          return false;
        if (filters.routeFormat === 'one-way' && h.routeFormat !== 'one-way')
          return false;
        if (filters.difficulty !== 'all' && h.difficultyTier !== filters.difficulty)
          return false;
        if (filters.busOnly && !travelTimes[h.id]?.bus.accessible) return false;
        if (filters.favoriteFilter === 'any') {
          if ((favorites[h.id]?.length ?? 0) === 0) return false;
        } else if (filters.favoriteFilter !== 'all') {
          if (!(favorites[h.id] || []).includes(filters.favoriteFilter)) return false;
        }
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
          case 'favorites': {
            const fa = favorites[a.id]?.length ?? 0;
            const fb = favorites[b.id]?.length ?? 0;
            return fb - fa || b.spectacularity - a.spectacularity;
          }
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
  }, [hikes, filters, favorites, sortBy, travelTimes]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-950 text-slate-100">
      <HeaderBar
        origin={origin}
        presets={presets}
        onSelectOrigin={handleSelectOrigin}
        pickingOrigin={pickingOrigin}
        onTogglePickingOrigin={() => {
          setLocationError(null);
          setPickingOrigin((v) => !v);
        }}
        locatingOrigin={locatingOrigin}
        locationError={locationError?.source === 'header' ? locationError.message : null}
        onUseCurrentLocation={() => handleUseCurrentLocation('header')}
        onDismissLocationError={handleDismissLocationError}
        transportMode={transportMode}
        onChangeTransportMode={handleChangeTransportMode}
        meta={meta}
        refreshing={refreshingStatus}
        onRefreshStatus={handleRefreshStatus}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        activeMember={activeMember}
        activeMemberFavoriteCount={activeMemberFavoriteCount}
        onOpenMemberPicker={() => {
          setPendingFavoriteHike(null);
          setMemberPickerOpen(true);
        }}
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
          members={members}
          favorites={favorites}
          activeMemberId={activeMemberId}
          onToggleFavorite={handleToggleFavorite}
          onOpenOnMap={handleOpenOnMap}
        />
      ) : (
        <main className="relative flex flex-1 overflow-hidden">
          <Sidebar
            hikes={filteredHikes}
            totalCount={hikes.length}
            origin={origin}
            transportMode={transportMode}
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
            members={members}
            favorites={favorites}
            activeMemberId={activeMemberId}
            onToggleFavorite={handleToggleFavorite}
          />

          <MadeiraMap
            hikes={filteredHikes}
            allHikes={hikes}
            origin={origin}
            focusOriginToken={focusOriginToken}
            cartoEnabled={cartoEnabled}
            travelTimes={travelTimes}
            selectedHike={selectedHike}
            activeContinuation={activeContinuation}
            hoveredHikeId={hoveredHikeId}
            planLogistics={activePlanLogistics}
            transportMode={transportMode}
            showDrivingRoute={showDrivingRoute}
            pickingOrigin={pickingOrigin}
            locatingOrigin={locatingOrigin}
            locationError={locationError?.source === 'map' ? locationError.message : null}
            members={members}
            favorites={favorites}
            onSelectHike={handleSelectHike}
            onHoverHike={setHoveredHikeId}
            onPickOriginCoords={handlePickOriginCoords}
            onCancelPickingOrigin={() => setPickingOrigin(false)}
            onUseCurrentLocation={() => {
              void handleUseCurrentLocation('map');
            }}
            onDismissLocationError={handleDismissLocationError}
          />

          <HikeDetailDrawer
            hike={selectedHike}
            allHikes={hikes}
            totalHikes={hikes.length}
            origin={origin}
            transportMode={transportMode}
            onChangeTransportMode={handleChangeTransportMode}
            travelers={travelers}
            onChangeTravelers={handleChangeTravelers}
            selectedContinuationId={selectedContinuationId}
            onSelectContinuation={setSelectedContinuationId}
            onSelectHike={handleSelectHike}
            travelTime={selectedHike ? travelTimes[selectedHike.id] ?? null : null}
            planLogistics={activePlanLogistics}
            loadingLogistics={loadingLogistics}
            showDrivingRoute={showDrivingRoute}
            onToggleDrivingRoute={() => setShowDrivingRoute((v) => !v)}
            meta={meta}
            onClose={() => {
              setSelectedHikeId(null);
              setSelectedContinuationId(null);
            }}
            members={members}
            favoritedByMemberIds={
              selectedHike ? favorites[selectedHike.id] || [] : []
            }
            activeMember={activeMember}
            onToggleFavorite={handleToggleFavorite}
            onOpenMemberPicker={() => {
              setPendingFavoriteHike(null);
              setMemberPickerOpen(true);
            }}
          />
        </main>
      )}

      <MemberPickerModal
        open={memberPickerOpen}
        members={members}
        favorites={favorites}
        activeMemberId={activeMemberId}
        pendingHikeName={pendingFavoriteHike?.name ?? null}
        onSelectMember={handleSelectMember}
        onAddMember={handleAddMember}
        onDeleteMember={handleDeleteMember}
        onDismiss={handleDismissMemberPicker}
      />
    </div>
  );
}

export default App;
