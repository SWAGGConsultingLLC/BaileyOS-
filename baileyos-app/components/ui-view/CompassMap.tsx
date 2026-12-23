'use client';

import { useEffect, useRef } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { HexFeature } from '@/lib/ui-view/hexGrid';
import { UI_VIEW_PITCH, UI_VIEW_ZOOM } from '@/lib/ui-view/hexGrid';

const EMPTY = { type: 'FeatureCollection' as const, features: [] as HexFeature[] };

export default function CompassMap({
  hexes,
  bearing,
  resetNorthKey,
  flyKey,
  center,
  alignBearing,
  onBearing,
  onHexClick,
}: {
  hexes: HexFeature[];
  bearing: number;
  resetNorthKey: number;
  flyKey: number;
  center: { lat: number; lon: number };
  alignBearing: number | null;
  onBearing: (bearing: number) => void;
  onHexClick: (hex: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const onBearingRef = useRef(onBearing);
  const onHexClickRef = useRef(onHexClick);
  const hexesRef = useRef(hexes);
  const centerRef = useRef(center);
  onBearingRef.current = onBearing;
  onHexClickRef.current = onHexClick;
  hexesRef.current = hexes;
  centerRef.current = center;

  useEffect(() => {
    if (!el.current || mapRef.current) return;
    let cancelled = false;
    void import('maplibre-gl').then((mod) => {
      if (cancelled || !el.current) return;
      const maplibregl = mod.default;
      const start = centerRef.current;
      const map = new maplibregl.Map({
        container: el.current,
        center: [start.lon, start.lat],
        zoom: UI_VIEW_ZOOM,
        pitch: UI_VIEW_PITCH,
        bearing: 0,
        maxPitch: 75,
        touchPitch: true,
        dragRotate: true,
        pitchWithRotate: true,
        attributionControl: { compact: true },
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '© OpenStreetMap contributors',
            },
            terrain: {
              type: 'raster-dem',
              tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
              encoding: 'terrarium',
              tileSize: 256,
              maxzoom: 12,
              attribution: 'Terrain: Mapzen / AWS Terrain Tiles',
            },
          },
          layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
          terrain: { source: 'terrain', exaggeration: 1.35 },
        },
      });
      map.on('load', () => {
        map.resize();
        map.jumpTo({ pitch: UI_VIEW_PITCH, bearing: map.getBearing() });
        try {
          map.setTerrain({ source: 'terrain', exaggeration: 1.35 });
        } catch {
          /* terrain tiles can fail; the pitched map still runs */
        }
        map.addSource('hexes', { type: 'geojson', data: EMPTY });
        map.addLayer({
          id: 'hex-extrude',
          type: 'fill-extrusion',
          source: 'hexes',
          paint: {
            'fill-extrusion-color': ['get', 'color'],
            'fill-extrusion-height': ['get', 'height'],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.78,
          },
        });
        publish(map, hexesRef.current);
      });
      map.on('rotate', () => onBearingRef.current(map.getBearing()));
      map.on('pitch', () => onBearingRef.current(map.getBearing()));
      map.on('click', 'hex-extrude', (event) => {
        const hex = event.features?.[0]?.properties?.hex;
        if (typeof hex === 'string' && hex) onHexClickRef.current(hex);
      });
      map.on('mouseenter', 'hex-extrude', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'hex-extrude', () => { map.getCanvas().style.cursor = ''; });
      const onResize = () => map.resize();
      window.addEventListener('resize', onResize);
      map.once('remove', () => window.removeEventListener('resize', onResize));
      mapRef.current = map;
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // The map is created once. Later effects publish hexes, fly, and reset bearing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    publish(map, hexes);
  }, [hexes]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || resetNorthKey === 0) return;
    map.easeTo({ bearing: 0, pitch: UI_VIEW_PITCH, duration: 500 });
  }, [resetNorthKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || flyKey === 0) return;
    map.flyTo({
      center: [center.lon, center.lat],
      pitch: UI_VIEW_PITCH,
      zoom: UI_VIEW_ZOOM,
      duration: 900,
      essential: true,
    });
  }, [flyKey, center.lat, center.lon]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || alignBearing == null) return;
    map.easeTo({ bearing: alignBearing, pitch: UI_VIEW_PITCH, duration: 700 });
  }, [alignBearing]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (Math.abs(map.getBearing() - bearing) < 0.4) return;
  }, [bearing]);

  return <div ref={el} className="ui-view-map" />;
}

function publish(map: import('maplibre-gl').Map, hexes: HexFeature[]) {
  const source = map.getSource('hexes') as import('maplibre-gl').GeoJSONSource | undefined;
  if (!source) return;
  source.setData({ type: 'FeatureCollection', features: hexes });
}
