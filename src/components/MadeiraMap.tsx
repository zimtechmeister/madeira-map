import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertCircle,
  Crosshair,
  Layers,
  Loader2,
  LocateFixed,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  FamilyMember,
  FavoritesMap,
  Hike,
  HikeTravelTime,
  Origin,
  PlanLogistics,
  TrailContinuation,
  TransportMode,
} from '../types';
import { formatMinutes, getStatusMeta } from '../utils/format';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

type BaseLayerKey = 'topo' | 'satellite' | 'light' | 'dark';

interface BaseLayerConfig {
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
  requiresCarto?: boolean;
}

function getBaseLayers(cartoEnabled: boolean): Record<BaseLayerKey, BaseLayerConfig> {
  return {
    topo: {
      label: 'Topo',
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>, <a href="https://opentopomap.org">OpenTopoMap</a>',
      maxZoom: 17,
    },
    satellite: {
      label: 'Satellite',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: '&copy; Esri, Maxar, Earthstar Geographics',
      maxZoom: 18,
    },
    light: cartoEnabled
      ? {
          label: 'Light',
          url: '/api/tiles/carto/voyager/{z}/{x}/{y}{r}.png',
          attribution: '&copy; OpenStreetMap &copy; CARTO',
          maxZoom: 19,
        }
      : {
          label: 'Light',
          url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 19,
        },
    dark: {
      label: 'Dark',
      url: '/api/tiles/carto/dark/{z}/{x}/{y}{r}.png',
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
      requiresCarto: true,
    },
  };
}

const MADEIRA_CENTER: [number, number] = [32.752, -16.975];
const MADEIRA_DEFAULT_ZOOM = 11;

interface MadeiraMapProps {
  hikes: Hike[];
  allHikes: Hike[];
  origin: Origin;
  focusOriginToken: number;
  cartoEnabled: boolean;
  travelTimes: Record<string, HikeTravelTime>;
  selectedHike: Hike | null;
  activeContinuation: TrailContinuation | null;
  hoveredHikeId: string | null;
  planLogistics: PlanLogistics | null;
  transportMode: TransportMode;
  showDrivingRoute: boolean;
  pickingOrigin: boolean;
  locatingOrigin: boolean;
  locationError: string | null;
  members: FamilyMember[];
  favorites: FavoritesMap;
  onSelectHike: (hike: Hike) => void;
  onHoverHike: (id: string | null) => void;
  onPickOriginCoords: (lat: number, lon: number) => void;
  onCancelPickingOrigin: () => void;
  onUseCurrentLocation: () => void;
  onDismissLocationError: () => void;
}

function getHikeSegments(hike: Hike): [number, number][][] {
  if (hike.trailSegments && hike.trailSegments.length > 0) {
    return hike.trailSegments;
  }
  return hike.waypoints.length >= 2 ? [hike.waypoints] : [];
}

function getTrailStart(hike: Hike): [number, number] {
  return hike.trailStart ?? hike.start;
}

function getTrailEnd(hike: Hike): [number, number] {
  return hike.trailEnd ?? hike.end;
}

function approxMeters(a: [number, number], b: [number, number]): number {
  const dLat = (b[0] - a[0]) * 111_320;
  const dLon = (b[1] - a[1]) * 111_320 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

function getTrailColors(status: Hike['status'], isDarkBase: boolean) {
  if (isDarkBase) {
    switch (status) {
      case 'open':
        return { base: '#10b981', selected: '#34d399', glow: '#10b981' };
      case 'restricted':
        return { base: '#f59e0b', selected: '#fbbf24', glow: '#f59e0b' };
      case 'closed':
        return { base: '#f43f5e', selected: '#fb7185', glow: '#f43f5e' };
    }
  }
  switch (status) {
    case 'open':
      return { base: '#059669', selected: '#059669', glow: '#10b981' };
    case 'restricted':
      return { base: '#d97706', selected: '#d97706', glow: '#f59e0b' };
    case 'closed':
      return { base: '#e11d48', selected: '#e11d48', glow: '#f43f5e' };
  }
}

export function MadeiraMap({
  hikes,
  allHikes,
  origin,
  focusOriginToken,
  cartoEnabled,
  travelTimes,
  selectedHike,
  activeContinuation,
  hoveredHikeId,
  planLogistics,
  transportMode,
  showDrivingRoute,
  pickingOrigin,
  locatingOrigin,
  locationError,
  members,
  favorites,
  onSelectHike,
  onHoverHike,
  onPickOriginCoords,
  onCancelPickingOrigin,
  onUseCurrentLocation,
  onDismissLocationError,
}: MadeiraMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const trailsLayerRef = useRef<L.LayerGroup | null>(null);
  const hoverTrailLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, { marker: L.Marker; baseZ: number }>>(new Map());
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const homeMarkerRef = useRef<L.Marker | null>(null);

  const [baseLayer, setBaseLayer] = useState<BaseLayerKey>('topo');
  const [zoom, setZoom] = useState<number>(MADEIRA_DEFAULT_ZOOM);
  const baseLayers = getBaseLayers(cartoEnabled);
  const availableLayerKeys = (Object.keys(baseLayers) as BaseLayerKey[]).filter(
    (key) => !baseLayers[key].requiresCarto || cartoEnabled
  );

  // Keep latest callbacks in refs for Leaflet event listeners
  const pickingRef = useRef(pickingOrigin);
  pickingRef.current = pickingOrigin;
  const pickCbRef = useRef(onPickOriginCoords);
  pickCbRef.current = onPickOriginCoords;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: MADEIRA_CENTER,
      zoom: MADEIRA_DEFAULT_ZOOM,
      minZoom: 10,
      maxZoom: 18,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'topleft' }).addTo(map);

    const cfg = getBaseLayers(false).topo;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxNativeZoom: cfg.maxZoom,
      maxZoom: 18,
    }).addTo(map);

    trailsLayerRef.current = L.layerGroup().addTo(map);
    hoverTrailLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (pickingRef.current) {
        pickCbRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    map.on('zoomend', () => {
      setZoom(map.getZoom());
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layers = getBaseLayers(cartoEnabled);
    const activeKey: BaseLayerKey =
      baseLayer === 'dark' && !cartoEnabled ? 'topo' : baseLayer;
    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }
    const cfg = layers[activeKey];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxNativeZoom: cfg.maxZoom,
      maxZoom: 18,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [baseLayer, cartoEnabled]);

  // Cursor hint when picking custom origin
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.style.cursor = pickingOrigin ? 'crosshair' : '';
  }, [pickingOrigin]);

  // Render Home Base Pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (homeMarkerRef.current) {
      homeMarkerRef.current.remove();
    }

    const icon = L.divIcon({
      className: 'home-pin-icon',
      html: `<div class="home-pin-wrap"><div class="home-pin-pulse"></div><div class="home-pin-core"></div></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([origin.lat, origin.lon], {
      icon,
      zIndexOffset: 1000,
    }).addTo(map);

    marker.bindTooltip(
      `<div class="text-xs font-semibold text-sky-300">Starting Spot</div><div class="text-xs text-white">${escapeHtml(origin.name)}</div>`,
      { direction: 'top', offset: [0, -14], className: 'madeira-tooltip' }
    );

    homeMarkerRef.current = marker;
  }, [origin]);

  // Render Hike Polylines & Markers (independent of hover state to prevent flicker)
  useEffect(() => {
    const trailsGroup = trailsLayerRef.current;
    const markersGroup = markersLayerRef.current;
    if (!trailsGroup || !markersGroup) return;

    trailsGroup.clearLayers();
    markersGroup.clearLayers();
    markerByIdRef.current.clear();

    const activeBaseKey: BaseLayerKey =
      baseLayer === 'dark' && !cartoEnabled ? 'topo' : baseLayer;
    const isDarkBase = activeBaseKey === 'satellite' || activeBaseKey === 'dark';
    const hasSelection = selectedHike !== null;

    // Zoom-responsive stroke weights
    const baseWeight = zoom >= 14 ? 3.6 : zoom >= 13 ? 3.1 : zoom >= 12 ? 2.6 : 2.2;
    const selectedWeight = baseWeight + 2.2;
    const casingColor = isDarkBase ? '#090d16' : '#ffffff';

    // Strict paint order: unselected first -> selected on top
    const orderedHikes = [...hikes].sort((a, b) => {
      const rank = (h: Hike) => (selectedHike?.id === h.id ? 1 : 0);
      return rank(a) - rank(b);
    });

    for (const hike of orderedHikes) {
      const isSelected = selectedHike?.id === hike.id;
      const statusMeta = getStatusMeta(hike.status);
      const colors = getTrailColors(hike.status, isDarkBase);
      const segments = getHikeSegments(hike);
      const startCoord = getTrailStart(hike);
      const endCoord = getTrailEnd(hike);

      if (segments.length > 0) {
        const isClosed = hike.status === 'closed';
        const dashArray = isClosed
          ? isSelected
            ? '8, 7'
            : '5, 6'
          : undefined;

        if (isSelected) {
          // 1. Soft outer glow
          L.polyline(segments, {
            color: colors.glow,
            weight: selectedWeight + 10,
            opacity: isDarkBase ? 0.32 : 0.24,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(trailsGroup);

          // 2. Crisp contrasting casing
          L.polyline(segments, {
            color: casingColor,
            weight: selectedWeight + 4,
            opacity: 0.96,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(trailsGroup);

          // 3. Vivid inner trail line
          L.polyline(segments, {
            color: colors.selected,
            weight: selectedWeight,
            opacity: 1,
            dashArray,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(trailsGroup);
        } else {
          // Unselected trail (dimmed cleanly when another hike is selected)
          const casingOpacity = hasSelection ? 0.32 : isDarkBase ? 0.72 : 0.84;
          const coreOpacity = hasSelection ? 0.34 : isDarkBase ? 0.85 : 0.88;

          L.polyline(segments, {
            color: casingColor,
            weight: baseWeight + 2.4,
            opacity: casingOpacity,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(trailsGroup);

          L.polyline(segments, {
            color: colors.base,
            weight: baseWeight,
            opacity: coreOpacity,
            dashArray,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(trailsGroup);
        }

        // Wide invisible hit target for effortless clicking & hovering on paths
        const hitLine = L.polyline(segments, {
          color: colors.base,
          weight: 16,
          opacity: 0.001,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: true,
        });
        hitLine.bindTooltip(
          `<div class="space-y-0.5">
            <div class="font-bold text-white">${escapeHtml(hike.codeLabel)} · ${escapeHtml(hike.name)}</div>
            <div class="text-[11px] text-slate-300">${hike.totalDistanceKm} km · ${escapeHtml(hike.difficultyTier)} · ${escapeHtml(statusMeta.shortLabel)}</div>
          </div>`,
          { sticky: true, direction: 'top', offset: [0, -10], className: 'madeira-tooltip' }
        );
        hitLine.on('click', (e) => {
          if (pickingRef.current) return;
          L.DomEvent.stopPropagation(e);
          onSelectHike(hike);
        });
        hitLine.on('mouseover', () => onHoverHike(hike.id));
        hitLine.on('mouseout', () => onHoverHike(null));
        hitLine.addTo(trailsGroup);

        // Endpoint Finish / Turnaround / Junction badge for selected non-loop hikes
        if (isSelected && !hike.isLoop && approxMeters(startCoord, endCoord) > 120) {
          const isChained = activeContinuation?.kind === 'trail';
          const isTurnBack =
            activeContinuation?.kind === 'return-back' ||
            (hike.routeFormat === 'out-and-back' && !isChained);
          const endLabel = isChained
            ? 'Trail Junction'
            : isTurnBack
            ? 'Turnaround'
            : 'Finish';
          const endGlyph = isChained ? 'J' : isTurnBack ? '↺' : 'F';
          const endBg = isChained ? '#8b5cf6' : colors.selected;
          const endIcon = L.divIcon({
            className: 'trail-end-container',
            html: `<div class="trail-end-badge" style="background:${endBg}">${endGlyph}</div>`,
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          });
          L.marker(endCoord, { icon: endIcon, zIndexOffset: 925 })
            .bindTooltip(
              `<div class="text-[11px] font-semibold ${
                isChained ? 'text-violet-300' : 'text-emerald-300'
              }">${endLabel}</div><div class="text-xs text-white">${escapeHtml(
                hike.endName
              )}</div>`,
              { direction: 'top', offset: [0, -12], className: 'madeira-tooltip' }
            )
            .addTo(trailsGroup);
        }
      }

      // Marker Pill
      const isClassic = !hike.prCode;
      const pinText = hike.prCode ? `PR ${hike.prCode}` : '★';
      const isTop = hike.spectacularity >= 9.1;
      const favIds = favorites[hike.id] || [];
      const favNames = favIds
        .map((id) => members.find((m) => m.id === id)?.name)
        .filter((n): n is string => Boolean(n));
      const isFavorited = favNames.length > 0;
      const isContinuationTarget =
        activeContinuation?.kind === 'trail' &&
        activeContinuation.targetHikeId === hike.id;
      const classes = [
        'trail-pin',
        isSelected ? 'trail-pin-selected' : '',
        hasSelection && !isSelected && !isContinuationTarget ? 'trail-pin-dimmed' : '',
        isTop && hike.prCode ? 'trail-pin-top' : '',
        isFavorited ? 'trail-pin-fav' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const favBadgeHtml = isFavorited
        ? `<span class="trail-pin-heart">${favNames.length > 1 ? `♥${favNames.length}` : '♥'}</span>`
        : '';

      const icon = L.divIcon({
        className: 'trail-pin-container',
        html: `<div class="${classes}" style="background:${statusMeta.markerBg};border-color:${
          isSelected
            ? '#ffffff'
            : isContinuationTarget
            ? '#c4b5fd'
            : isFavorited
            ? '#fda4af'
            : isClassic
            ? '#fde68a'
            : statusMeta.markerBorder
        };${isClassic ? 'padding:3px 7px;' : ''}">${pinText}${favBadgeHtml}</div>`,
        iconSize: isClassic ? [26, 24] : [52, 24],
        iconAnchor: isClassic ? [13, 12] : [26, 12],
      });

      const baseZ = isSelected
        ? 950
        : isContinuationTarget
        ? 910
        : isFavorited
        ? 500
        : isTop
        ? 300
        : 100;
      const marker = L.marker(startCoord, {
        icon,
        zIndexOffset: baseZ,
      });

      const travel = travelTimes[hike.id];
      const carTxt = travel ? `🚗 ${formatMinutes(travel.car.durationMin)}` : '';
      const busTxt = travel
        ? travel.bus.accessible
          ? `🚌 ${formatMinutes(travel.bus.durationMin)}`
          : '🚌 No bus'
        : '';
      const favTooltipLine = isFavorited
        ? `<div class="text-[11px] font-semibold text-rose-300">♥ ${escapeHtml(favNames.join(', '))}</div>`
        : '';

      marker.bindTooltip(
        `<div class="space-y-0.5">
          <div class="flex items-center gap-1.5">
            <span class="font-bold text-white">${escapeHtml(hike.codeLabel)} · ${escapeHtml(hike.name)}</span>
          </div>
          <div class="text-[11px] text-slate-300">
            ✨ ${hike.spectacularity.toFixed(1)}/10 (#${hike.spectacularityRank}) · ${escapeHtml(hike.difficultyTier)} (${hike.difficulty.toFixed(1)})
          </div>
          <div class="text-[11px] text-sky-300">${carTxt}${busTxt ? ' &nbsp;·&nbsp; ' + busTxt : ''}</div>
          ${favTooltipLine}
        </div>`,
        {
          direction: 'top',
          offset: [0, -14],
          className: 'madeira-tooltip',
        }
      );

      marker.on('click', (e) => {
        if (pickingRef.current) return;
        L.DomEvent.stopPropagation(e);
        onSelectHike(hike);
      });
      marker.on('mouseover', () => onHoverHike(hike.id));
      marker.on('mouseout', () => onHoverHike(null));

      marker.addTo(markersGroup);
      markerByIdRef.current.set(hike.id, { marker, baseZ });
    }

    // Highlight active onward continuation trail (e.g. PR 1.2 / PR 1.1 / PR 1.3 from Pico Ruivo)
    if (
      selectedHike &&
      activeContinuation?.kind === 'trail' &&
      activeContinuation.targetHikeId
    ) {
      const targetHike = allHikes.find(
        (h) => h.id === activeContinuation.targetHikeId
      );
      if (targetHike) {
        const contSegments = getHikeSegments(targetHike);
        const contClosed = targetHike.status === 'closed';
        const contColor = contClosed
          ? isDarkBase
            ? '#fb7185'
            : '#e11d48'
          : isDarkBase
          ? '#c084fc'
          : '#7c3aed';
        const contGlow = contClosed ? '#f43f5e' : '#a855f7';
        const contDash = contClosed ? '8, 7' : undefined;

        if (contSegments.length > 0) {
          L.polyline(contSegments, {
            color: contGlow,
            weight: selectedWeight + 9,
            opacity: isDarkBase ? 0.3 : 0.22,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(trailsGroup);

          L.polyline(contSegments, {
            color: casingColor,
            weight: selectedWeight + 3.6,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(trailsGroup);

          L.polyline(contSegments, {
            color: contColor,
            weight: selectedWeight - 0.3,
            opacity: 1,
            dashArray: contDash,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }).addTo(trailsGroup);
        }

        // Final exit marker at end of chained traverse
        const exitCoord = activeContinuation.finalEndCoord;
        const exitIcon = L.divIcon({
          className: 'trail-end-container',
          html: `<div class="trail-end-badge" style="background:${contColor}">F</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        L.marker(exitCoord, { icon: exitIcon, zIndexOffset: 940 })
          .bindTooltip(
            `<div class="text-[11px] font-semibold text-violet-300">Planned Exit (${escapeHtml(
              activeContinuation.targetCodeLabel || 'Onward'
            )})</div><div class="text-xs text-white">${escapeHtml(
              activeContinuation.finalEndName
            )}</div>`,
            { direction: 'top', offset: [0, -12], className: 'madeira-tooltip' }
          )
          .addTo(trailsGroup);
      }
    }
  }, [
    hikes,
    allHikes,
    selectedHike,
    activeContinuation,
    travelTimes,
    members,
    favorites,
    baseLayer,
    cartoEnabled,
    zoom,
    onSelectHike,
    onHoverHike,
  ]);

  // Lightweight hover highlight layer (zero teardown of other trails/markers/tooltips)
  useEffect(() => {
    const hoverGroup = hoverTrailLayerRef.current;
    if (!hoverGroup) return;
    hoverGroup.clearLayers();

    // Update marker hover classes in-place
    for (const [id, { marker, baseZ }] of markerByIdRef.current.entries()) {
      const el = marker.getElement()?.querySelector('.trail-pin');
      if (!el) continue;
      if (id === hoveredHikeId && id !== selectedHike?.id) {
        el.classList.add('trail-pin-hovered');
        marker.setZIndexOffset(880);
      } else {
        el.classList.remove('trail-pin-hovered');
        marker.setZIndexOffset(baseZ);
      }
    }

    if (!hoveredHikeId || hoveredHikeId === selectedHike?.id) return;
    const hike = hikes.find((h) => h.id === hoveredHikeId);
    if (!hike) return;

    const segments = getHikeSegments(hike);
    if (segments.length === 0) return;

    const activeBaseKey: BaseLayerKey =
      baseLayer === 'dark' && !cartoEnabled ? 'topo' : baseLayer;
    const isDarkBase = activeBaseKey === 'satellite' || activeBaseKey === 'dark';
    const baseWeight = zoom >= 14 ? 3.6 : zoom >= 13 ? 3.1 : zoom >= 12 ? 2.6 : 2.2;
    const hoveredWeight = baseWeight + 1.5;
    const hoverCore = isDarkBase ? '#fde047' : '#f59e0b';
    const dashArray = hike.status === 'closed' ? '6, 6' : undefined;

    L.polyline(segments, {
      color: '#0f172a',
      weight: hoveredWeight + 3.6,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(hoverGroup);

    L.polyline(segments, {
      color: hoverCore,
      weight: hoveredWeight,
      opacity: 0.98,
      dashArray,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(hoverGroup);
  }, [hoveredHikeId, hikes, selectedHike, baseLayer, cartoEnabled, zoom]);

  // Render Outbound & Return Road Routes for Selected Hike + Active Continuation
  useEffect(() => {
    const group = routeLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (!selectedHike || !planLogistics || !showDrivingRoute) return;

    const isDarkBase = baseLayer === 'satellite' || baseLayer === 'dark';
    const casingColor = isDarkBase ? '#090d16' : '#ffffff';

    // 1. Outbound route (Home Base -> Trail Start)
    const outbound = planLogistics.outboundRoute;
    if (outbound?.geometry?.coordinates?.length >= 2) {
      const latLngs: [number, number][] = outbound.geometry.coordinates.map(
        ([lon, lat]) => [lat, lon]
      );

      L.polyline(latLngs, {
        color: casingColor,
        weight: 6.5,
        opacity: 0.7,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(group);

      L.polyline(latLngs, {
        color: isDarkBase ? '#38bdf8' : '#0284c7',
        weight: 3.5,
        opacity: 0.92,
        dashArray: '8, 7',
        lineCap: 'round',
        lineJoin: 'round',
        interactive: true,
      })
        .bindTooltip(
          `<div class="text-[11px] font-semibold text-sky-300">Outbound to Start</div><div class="text-xs text-white">${formatMinutes(
            outbound.durationMin
          )} · ${outbound.distanceKm} km</div>`,
          { sticky: true, direction: 'top', offset: [0, -8], className: 'madeira-tooltip' }
        )
        .addTo(group);
    }

    // 2. Return route for one-way hikes (adapts to Car vs No-Car mode!)
    if (!planLogistics.isRoundTrip) {
      const returnRoute =
        transportMode === 'car'
          ? planLogistics.returnToStartRoute
          : planLogistics.returnToOriginRoute;

      if (
        returnRoute &&
        returnRoute.geometry &&
        returnRoute.geometry.coordinates.length >= 2
      ) {
        const retLatLngs: [number, number][] = returnRoute.geometry.coordinates.map(
          ([lon, lat]) => [lat, lon]
        );
        const retColor =
          transportMode === 'car'
            ? isDarkBase
              ? '#fb923c'
              : '#ea580c'
            : isDarkBase
            ? '#c084fc'
            : '#7c3aed';
        const retLabel =
          transportMode === 'car'
            ? 'Car Recovery (Finish → Parked Car)'
            : 'Return Home (Finish → Your Spot)';

        L.polyline(retLatLngs, {
          color: casingColor,
          weight: 6,
          opacity: 0.65,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: false,
        }).addTo(group);

        L.polyline(retLatLngs, {
          color: retColor,
          weight: 3.2,
          opacity: 0.9,
          dashArray: '4, 7',
          lineCap: 'round',
          lineJoin: 'round',
          interactive: true,
        })
          .bindTooltip(
            `<div class="text-[11px] font-semibold ${
              transportMode === 'car' ? 'text-amber-300' : 'text-violet-300'
            }">${retLabel}</div><div class="text-xs text-white">${formatMinutes(
              returnRoute.durationMin
            )} · ${returnRoute.distanceKm} km</div>`,
            { sticky: true, direction: 'top', offset: [0, -8], className: 'madeira-tooltip' }
          )
          .addTo(group);
      }
    }
  }, [selectedHike, planLogistics, transportMode, showDrivingRoute, baseLayer]);

  // Smoothly frame the selected hike + active continuation, accounting for the open detail drawer
  const selectedHikeId = selectedHike?.id ?? null;
  const activeContinuationId = activeContinuation?.id ?? null;
  const selectedHikeRef = useRef<Hike | null>(selectedHike);
  selectedHikeRef.current = selectedHike;
  const activeContinuationRef = useRef<TrailContinuation | null>(activeContinuation);
  activeContinuationRef.current = activeContinuation;
  const allHikesRef = useRef<Hike[]>(allHikes);
  allHikesRef.current = allHikes;

  useEffect(() => {
    const map = mapRef.current;
    const hike = selectedHikeRef.current;
    if (!map || !hike || !selectedHikeId) return;

    const segments = getHikeSegments(hike);
    const allPts: [number, number][] = [
      getTrailStart(hike),
      getTrailEnd(hike),
      ...segments.flat(),
    ];

    const cont = activeContinuationRef.current;
    if (cont?.kind === 'trail' && cont.targetHikeId) {
      const target = allHikesRef.current.find((h) => h.id === cont.targetHikeId);
      if (target) {
        allPts.push(
          getTrailStart(target),
          getTrailEnd(target),
          ...getHikeSegments(target).flat()
        );
      }
      allPts.push(cont.finalEndCoord);
    }

    const bounds = L.latLngBounds(allPts);

    const mapWidth = map.getSize().x;
    const drawerWidth =
      typeof window !== 'undefined' && window.innerWidth >= 1024
        ? 475
        : typeof window !== 'undefined' && window.innerWidth >= 640
        ? 450
        : 0;
    const rightPad = Math.min(drawerWidth, Math.floor(mapWidth * 0.45));

    map.flyToBounds(bounds, {
      paddingTopLeft: [48, 60],
      paddingBottomRight: [rightPad + 48, 60],
      maxZoom: 15,
      duration: 0.75,
    });
  }, [selectedHikeId, activeContinuationId]);

  const originRef = useRef(origin);
  originRef.current = origin;

  useEffect(() => {
    if (focusOriginToken === 0) return;
    const map = mapRef.current;
    if (!map || selectedHikeRef.current) return;
    map.flyTo(
      [originRef.current.lat, originRef.current.lon],
      Math.max(map.getZoom(), 13),
      { duration: 0.65 }
    );
  }, [focusOriginToken]);

  function resetIslandView() {
    mapRef.current?.flyTo(MADEIRA_CENTER, MADEIRA_DEFAULT_ZOOM, {
      duration: 0.65,
    });
  }

  const isCurrentLocation = origin.id === 'current-location';

  return (
    <div className="relative z-0 isolate h-full w-full flex-1 overflow-hidden">
      <div ref={containerRef} className="relative z-0 isolate h-full w-full" />

      {/* Picking Origin Mode Banner */}
      {pickingOrigin && (
        <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-sky-400/70 bg-slate-950/92 px-4 py-2 text-xs font-semibold text-sky-100 shadow-2xl shadow-sky-950/60 backdrop-blur-xl">
          <Crosshair className="h-4 w-4 animate-pulse text-sky-400" />
          <span>Click anywhere on Madeira to place your starting spot</span>
          <button
            type="button"
            onClick={onCancelPickingOrigin}
            className="ml-1 rounded-lg bg-slate-800 p-1 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Geolocation Error Banner */}
      {locationError && !pickingOrigin && (
        <div
          role="alert"
          className="absolute left-1/2 top-3 z-20 flex max-w-[min(92vw,440px)] -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-rose-500/50 bg-slate-950/95 px-3.5 py-2 text-xs font-medium text-rose-200 shadow-2xl shadow-black/70 backdrop-blur-xl"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{locationError}</span>
          <button
            type="button"
            onClick={onDismissLocationError}
            aria-label="Dismiss location error"
            className="ml-1 shrink-0 rounded-lg bg-slate-800 p-1 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top-Right Floating Map Controls */}
      <div
        className={`absolute top-3 z-10 flex flex-col items-end gap-2 transition-all duration-200 ${
          selectedHike ? 'right-3 sm:right-[462px] lg:right-[487px]' : 'right-3'
        }`}
      >
        <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/88 p-1 shadow-xl backdrop-blur-xl">
          <Layers className="ml-1.5 mr-1 h-3.5 w-3.5 text-slate-400" />
          {availableLayerKeys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setBaseLayer(key)}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                baseLayer === key
                  ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              {baseLayers[key].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onUseCurrentLocation}
            disabled={locatingOrigin}
            title="Set your starting spot to your current GPS location"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold shadow-xl backdrop-blur-xl transition-colors disabled:cursor-wait disabled:opacity-75 ${
              isCurrentLocation
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200 hover:bg-sky-500/25'
                : 'border-slate-700/80 bg-slate-950/88 text-slate-200 hover:border-sky-400/60 hover:text-sky-300'
            }`}
          >
            {locatingOrigin ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
            {locatingOrigin ? 'Locating…' : 'Use Current Location'}
          </button>

          <button
            type="button"
            onClick={resetIslandView}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/88 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 shadow-xl backdrop-blur-xl transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Island View
          </button>
        </div>
      </div>

      {/* Bottom-Left Compact Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:flex flex-wrap items-center gap-3 rounded-xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-[11px] text-slate-300 shadow-xl backdrop-blur-xl">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-300/60" />
          Open
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-amber-300/60" />
          Restricted
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-600 ring-2 ring-rose-300/60" />
          Closed
        </span>
        {activeContinuation?.kind === 'trail' && (
          <>
            <span className="text-slate-600">|</span>
            <span className="flex items-center gap-1.5 text-violet-300">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-500 ring-2 ring-violet-300/60" />
              Onward Leg
            </span>
          </>
        )}
        {selectedHike && planLogistics && !planLogistics.isRoundTrip && showDrivingRoute && (
          <>
            <span className="text-slate-600">|</span>
            <span
              className={`flex items-center gap-1.5 ${
                transportMode === 'car' ? 'text-amber-300' : 'text-violet-300'
              }`}
            >
              <span
                className={`h-0.5 w-4 border-t-2 border-dashed ${
                  transportMode === 'car' ? 'border-amber-400' : 'border-violet-400'
                }`}
              />
              {transportMode === 'car' ? 'Car Recovery' : 'Return Route'}
            </span>
          </>
        )}
        <span className="text-slate-600">|</span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-white/80" />
          Your Spot
        </span>
      </div>
    </div>
  );
}
