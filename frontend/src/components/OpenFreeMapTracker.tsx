'use client';

import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import type { TerritoryData, MapBounds } from '@/lib/api';
import {
  AURA_THEMES,
  AuraThemeKey,
  OPENFREEMAP_STYLES,
  OpenFreeMapStyleKey,
} from '@/lib/geo';

interface OpenFreeMapTrackerProps {
  coordinates: [number, number][];
  currentPosition: [number, number];
  mapStyle: OpenFreeMapStyleKey;
  auraTheme: AuraThemeKey;
  isTracking: boolean;
  followRunner: boolean;
  onUserPan?: () => void;
  is3D?: boolean;
  northSignal?: number;
  onBearingChange?: (bearing: number) => void;
  territory?: TerritoryData | null;
  showTerritory?: boolean;
  liveTiles?: [number, number][];
  onViewportChange?: (bounds: MapBounds) => void;
}

const ROUTE_SOURCE_ID = 'aura-route-source';
const ROUTE_GLOW_LAYER_ID = 'aura-route-glow';
const ROUTE_LINE_LAYER_ID = 'aura-route-line';
const TERR_SOURCE_ID = 'aura-territory-source';
const TERR_FILL_LAYER_ID = 'aura-territory-fill';
const TERR_LINE_LAYER_ID = 'aura-territory-line';
const LIVE_SOURCE_ID = 'aura-live-tiles-source';
const LIVE_FILL_LAYER_ID = 'aura-live-tiles-fill';

function tilePolygon(ix: number, iy: number, size: number): number[][][] {
  const x0 = ix * size;
  const y0 = iy * size;
  const x1 = x0 + size;
  const y1 = y0 + size;
  return [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
}

export function OpenFreeMapTracker({
  coordinates,
  currentPosition,
  mapStyle,
  auraTheme,
  isTracking,
  followRunner,
  onUserPan,
  is3D = true,
  northSignal = 0,
  onBearingChange,
  territory = null,
  showTerritory = true,
  liveTiles = [],
  onViewportChange,
}: OpenFreeMapTrackerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const startMarkerRef = useRef<maplibregl.Marker | null>(null);
  const markerDotRef = useRef<HTMLDivElement | null>(null);
  const latestCoordsRef = useRef<[number, number][]>(coordinates);
  const latestThemeRef = useRef<AuraThemeKey>(auraTheme);
  const appliedStyleRef = useRef<OpenFreeMapStyleKey>(mapStyle);

  const onBearingRef = useRef(onBearingChange);
  onBearingRef.current = onBearingChange;
  const latestTerritoryRef = useRef<TerritoryData | null>(territory);
  const latestShowTerrRef = useRef(showTerritory);
  const latestLiveRef = useRef<[number, number][]>(liveTiles);
  const onViewportRef = useRef(onViewportChange);
  latestTerritoryRef.current = territory;
  latestShowTerrRef.current = showTerritory;
  latestLiveRef.current = liveTiles;
  onViewportRef.current = onViewportChange;
  latestCoordsRef.current =
    isTracking && coordinates.length >= 1 ? [...coordinates, currentPosition] : coordinates;
  latestThemeRef.current = auraTheme;

  function syncTerritoryLayers(map: maplibregl.Map) {
    const theme = AURA_THEMES[latestThemeRef.current];
    const terr = latestTerritoryRef.current;
    const show = latestShowTerrRef.current;

    const terrFeatures: GeoJSON.Feature<GeoJSON.Polygon>[] =
      show && terr
        ? terr.cells.map(([ix, iy, o]) => ({
            type: 'Feature',
            properties: { color: terr.owners[o]?.color ?? '#888', mine: terr.owners[o]?.mine ? 1 : 0 },
            geometry: { type: 'Polygon', coordinates: tilePolygon(ix, iy, terr.cellSize) },
          }))
        : [];
    const terrData: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: terrFeatures };

    const size = terr?.cellSize ?? 0.0004;
    const liveData: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: latestLiveRef.current.map(([ix, iy]) => ({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: tilePolygon(ix, iy, size) },
      })),
    };

    const terrSource = map.getSource(TERR_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (terrSource) terrSource.setData(terrData);
    else map.addSource(TERR_SOURCE_ID, { type: 'geojson', data: terrData });

    if (!map.getLayer(TERR_FILL_LAYER_ID)) {
      map.addLayer({
        id: TERR_FILL_LAYER_ID,
        type: 'fill',
        source: TERR_SOURCE_ID,
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': ['case', ['==', ['get', 'mine'], 1], 0.42, 0.28],
        },
      });
      map.addLayer({
        id: TERR_LINE_LAYER_ID,
        type: 'line',
        source: TERR_SOURCE_ID,
        paint: { 'line-color': ['get', 'color'], 'line-width': 0.8, 'line-opacity': 0.55 },
      });
    }

    const liveSource = map.getSource(LIVE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (liveSource) liveSource.setData(liveData);
    else map.addSource(LIVE_SOURCE_ID, { type: 'geojson', data: liveData });

    if (!map.getLayer(LIVE_FILL_LAYER_ID)) {
      map.addLayer({
        id: LIVE_FILL_LAYER_ID,
        type: 'fill',
        source: LIVE_SOURCE_ID,
        paint: { 'fill-color': theme.lineEnd, 'fill-opacity': 0.4 },
      });
    } else {
      map.setPaintProperty(LIVE_FILL_LAYER_ID, 'fill-color', theme.lineEnd);
    }
  }

  function syncRouteLayers(map: maplibregl.Map) {
    syncTerritoryLayers(map);
    const theme = AURA_THEMES[latestThemeRef.current];
    const coords = latestCoordsRef.current;
    const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: coords.length >= 2 ? coords : [],
      },
    };

    const existingSource = map.getSource(ROUTE_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (existingSource) {
      existingSource.setData(geojson);
    } else {
      map.addSource(ROUTE_SOURCE_ID, {
        type: 'geojson',
        data: geojson,
      });
    }

    if (!map.getLayer(ROUTE_GLOW_LAYER_ID)) {
      map.addLayer({
        id: ROUTE_GLOW_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': theme.lineStart,
          'line-width': 12,
          'line-opacity': 0.34,
          'line-blur': 6,
        },
      });
    } else {
      map.setPaintProperty(ROUTE_GLOW_LAYER_ID, 'line-color', theme.lineStart);
    }

    if (!map.getLayer(ROUTE_LINE_LAYER_ID)) {
      map.addLayer({
        id: ROUTE_LINE_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': theme.lineEnd,
          'line-width': 4.5,
          'line-opacity': 0.98,
        },
      });
    } else {
      map.setPaintProperty(ROUTE_LINE_LAYER_ID, 'line-color', theme.lineEnd);
    }
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialStyle =
      OPENFREEMAP_STYLES.find((item) => item.key === mapStyle)?.url ||
      OPENFREEMAP_STYLES[0].url;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyle,
      center: currentPosition,
      zoom: 15,
      pitch: 45,
      touchZoomRotate: true,
      dragPan: true,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap',
      }),
      'top-right'
    );

    // Live runner position marker
    const markerEl = document.createElement('div');
    markerEl.className = 'relative flex h-8 w-8 items-center justify-center pointer-events-none';

    const pulseRing = document.createElement('span');
    pulseRing.className =
      'absolute inset-0 rounded-full bg-cyan-400/45 animate-ping';

    const coreDot = document.createElement('div');
    coreDot.className =
      'relative h-4 w-4 rounded-full border-2 border-white bg-gradient-to-tr from-indigo-500 to-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.95)]';
    markerDotRef.current = coreDot;

    markerEl.appendChild(pulseRing);
    markerEl.appendChild(coreDot);

    const marker = new maplibregl.Marker({ element: markerEl })
      .setLngLat(currentPosition)
      .addTo(map);

    // Start point marker (shown only once user has moved >= 2 points)
    const startEl = document.createElement('div');
    startEl.className =
      'h-3 w-3 rounded-full border-2 border-white bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)] pointer-events-none';
    const startMarker = new maplibregl.Marker({ element: startEl });

    map.on('style.load', () => {
      syncRouteLayers(map);
    });

    // Touching/dragging the map only detaches camera follow; it never alters route or distance
    map.on('dragstart', () => {
      onUserPan?.();
    });

    map.on('rotate', () => onBearingRef.current?.(map.getBearing()));

    let viewportTimer: number | undefined;
    const reportViewport = () => {
      window.clearTimeout(viewportTimer);
      viewportTimer = window.setTimeout(() => {
        const b = map.getBounds();
        onViewportRef.current?.({
          minLng: b.getWest(),
          minLat: b.getSouth(),
          maxLng: b.getEast(),
          maxLat: b.getNorth(),
        });
      }, 350);
    };
    map.on('moveend', reportViewport);
    map.on('load', reportViewport);

    mapRef.current = map;
    markerRef.current = marker;
    startMarkerRef.current = startMarker;

    return () => {
      startMarker.remove();
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      startMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mapRef.current?.easeTo({ pitch: is3D ? 45 : 0, duration: 500 });
  }, [is3D]);

  useEffect(() => {
    if (northSignal > 0) mapRef.current?.easeTo({ bearing: 0, duration: 400 });
  }, [northSignal]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedStyleRef.current === mapStyle) return;
    const nextUrl =
      OPENFREEMAP_STYLES.find((item) => item.key === mapStyle)?.url ||
      OPENFREEMAP_STYLES[0].url;
    appliedStyleRef.current = mapStyle;
    map.setStyle(nextUrl);
  }, [mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    const startMarker = startMarkerRef.current;
    if (!map) return;

    // isStyleLoaded() is false while tiles load, which used to drop route updates mid-run.
    // Try to sync regardless; if the style truly isn't ready, 'style.load' will sync it.
    try {
      syncRouteLayers(map);
    } catch {
      map.once('style.load', () => syncRouteLayers(map));
    }

    if (startMarker) {
      if (coordinates.length >= 2) {
        startMarker.setLngLat(coordinates[0]).addTo(map);
      } else {
        startMarker.remove();
      }
    }
  }, [coordinates, auraTheme, currentPosition, isTracking]);

  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;

    marker.setLngLat(currentPosition);

    if (markerDotRef.current) {
      const theme = AURA_THEMES[auraTheme];
      markerDotRef.current.style.boxShadow = `0 0 22px ${theme.glow}`;
    }

    if (followRunner) {
      map.easeTo({
        center: currentPosition,
        duration: isTracking ? 650 : 900,
        essential: true,
      });
    }
  }, [currentPosition, followRunner, isTracking, auraTheme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      syncRouteLayers(map);
    } catch {
      map.once('style.load', () => syncRouteLayers(map));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [territory, showTerritory, liveTiles]);

  // When not recording, zoom out so a saved / just-finished route fits the screen
  useEffect(() => {
    const map = mapRef.current;
    if (!map || isTracking || coordinates.length < 2) return;
    const b = new maplibregl.LngLatBounds(coordinates[0], coordinates[0]);
    coordinates.forEach((c) => b.extend(c));
    map.fitBounds(b, {
      padding: { top: 110, bottom: 340, left: 50, right: 50 },
      maxZoom: 17,
      duration: 800,
    });
  }, [coordinates, isTracking]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-obsidian/80 via-obsidian/25 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-obsidian/90 via-obsidian/35 to-transparent"
      />
    </div>
  );
}
