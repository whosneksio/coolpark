'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ParkingMapItem } from './ParkingDirectory';

interface Coords {
  lat: number;
  lng: number;
}

interface ParkingCityMapProps {
  maps: ParkingMapItem[];
  selectedMapId: string | null;
  onSelectMap: (mapId: string) => void;
}

const DEFAULT_CENTER: [number, number] = [52.2297, 21.0122];
const POLAND_CENTER: [number, number] = [52.0693, 19.4803];
const CACHE_KEY = 'coolpark:geocode:v2';

const memoryGeoCache = new Map<string, Coords | null>();

function buildLocationQueries(location: string, name?: string): string[] {
  const candidates: string[] = [];
  const pushUnique = (val: string) => {
    const normalized = val.replace(/\s+/g, ' ').replace(/,\s*,+/g, ',').replace(/^,\s*|,\s*$/g, '').trim();
    if (normalized && !candidates.includes(normalized)) {
      candidates.push(normalized);
    }
  };

  pushUnique(location);

  // Strip common Polish street prefixes (ul., al., pl., os.) and postal codes (00-120)
  // that frequently cause Nominatim to return 0 results.
  const cleaned = location
    .replace(/\b(ul|al|pl|os)\.\s*/gi, '')
    .replace(/\b\d{2}-\d{3}\b/g, '');
  pushUnique(cleaned);

  // Fallback: "<name>, <city>" (helpful for well-known places like malls/landmarks)
  const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
  if (name && parts.length > 0) {
    pushUnique(`${name}, ${parts[parts.length - 1]}`);
  }

  return candidates;
}

function readCachedCoords(location: string): Coords | null | undefined {
  if (memoryGeoCache.has(location)) return memoryGeoCache.get(location);
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Record<string, Coords | null>;
    if (Object.prototype.hasOwnProperty.call(parsed, location)) {
      memoryGeoCache.set(location, parsed[location]);
      return parsed[location];
    }
  } catch {
    // Ignore storage access failures.
  }
  return undefined;
}

function writeCachedCoords(location: string, coords: Coords | null) {
  memoryGeoCache.set(location, coords);
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Coords | null>) : {};
    parsed[location] = coords;
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota/access failures.
  }
}

async function queryNominatim(query: string, signal: AbortSignal): Promise<Coords | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;

  const results = (await res.json()) as Array<{ lat: string; lon: string }>;
  if (!Array.isArray(results) || results.length === 0) return null;

  const lat = Number.parseFloat(results[0].lat);
  const lng = Number.parseFloat(results[0].lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return { lat, lng };
}

async function geocodeLocation(
  location: string,
  name: string,
  signal: AbortSignal,
): Promise<Coords | null> {
  const cached = readCachedCoords(location);
  if (cached !== undefined) return cached;

  try {
    const queries = buildLocationQueries(location, name);
    for (const query of queries) {
      if (signal.aborted) return null;
      const coords = await queryNominatim(query, signal);
      if (coords) {
        writeCachedCoords(location, coords);
        return coords;
      }
    }

    writeCachedCoords(location, null);
    return null;
  } catch {
    return null;
  }
}

function createParkingPinIcon(freeSpots: number, totalSpots: number, isSelected: boolean) {
  const badgeBg =
    totalSpots === 0 ? '#52525b' : freeSpots > 0 ? '#059669' : '#dc2626';
  const ring = isSelected ? 'box-shadow:0 0 0 4px rgba(1,25,64,0.28);transform:scale(1.1);' : '';

  return L.divIcon({
    className: '',
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -34],
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:#011940;color:#ffffff;font-weight:800;font-size:15px;border:2px solid #ffffff;box-shadow:0 4px 10px rgba(0,0,0,0.25);${ring}">P<span style="position:absolute;top:-5px;right:-6px;min-width:16px;height:16px;padding:0 4px;border-radius:9999px;background:${badgeBg};color:#ffffff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;border:1.5px solid #ffffff;">${freeSpots}</span></div>`,
  });
}

function buildPopupElement(map: ParkingMapItem): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.style.minWidth = '170px';
  wrapper.style.fontFamily = 'inherit';

  const title = document.createElement('div');
  title.textContent = map.name;
  title.style.fontWeight = '700';
  title.style.fontSize = '13px';
  title.style.color = '#011940';

  const loc = document.createElement('div');
  loc.textContent = map.location;
  loc.style.fontSize = '11px';
  loc.style.color = '#52525b';
  loc.style.marginTop = '2px';

  const status = document.createElement('div');
  status.textContent =
    map.totalSpots === 0
      ? 'Brak skonfigurowanych miejsc'
      : `Wolne miejsca: ${map.freeSpots} / ${map.totalSpots}`;
  status.style.fontSize = '11px';
  status.style.fontWeight = '600';
  status.style.marginTop = '6px';
  status.style.color =
    map.totalSpots === 0 ? '#52525b' : map.freeSpots > 0 ? '#059669' : '#dc2626';

  wrapper.appendChild(title);
  wrapper.appendChild(loc);
  wrapper.appendChild(status);
  return wrapper;
}

/** Interactive OpenStreetMap view showing CoolPark locations as clickable pins. */
export function ParkingCityMap({
  maps,
  selectedMapId,
  onSelectMap,
}: ParkingCityMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectMapRef = useRef(onSelectMap);

  const [coordsByMapId, setCoordsByMapId] = useState<Record<string, Coords>>({});
  const [isGeocoding, setIsGeocoding] = useState(false);

  useEffect(() => {
    onSelectMapRef.current = onSelectMap;
  }, [onSelectMap]);

  // Initialize Leaflet map instance once on mount.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const markersById = markersByIdRef.current;
    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      markersById.clear();
      markersLayerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Resolve coordinates for parking locations using cached Nominatim lookups.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function resolveAll() {
      const next: Record<string, Coords> = {};
      const uncachedMaps: ParkingMapItem[] = [];

      for (const item of maps) {
        const cached = readCachedCoords(item.location);
        if (cached) {
          next[item.id] = cached;
        } else if (cached === undefined) {
          uncachedMaps.push(item);
        }
      }

      if (active) setCoordsByMapId(next);
      if (uncachedMaps.length === 0) return;

      if (active) setIsGeocoding(true);
      for (const item of uncachedMaps) {
        if (controller.signal.aborted) break;
        const resolved = await geocodeLocation(item.location, item.name, controller.signal);
        if (resolved && active) {
          setCoordsByMapId((prev) => ({ ...prev, [item.id]: resolved }));
        }
      }
      if (active) setIsGeocoding(false);
    }

    resolveAll();

    return () => {
      active = false;
      controller.abort();
    };
  }, [maps]);

  // Synchronize markers with filtered parking maps and selection state.
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = markersLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    markersByIdRef.current.clear();

    const boundsPoints: L.LatLngExpression[] = [];

    for (const item of maps) {
      const coords = coordsByMapId[item.id];
      if (!coords) continue;

      const marker = L.marker([coords.lat, coords.lng], {
        icon: createParkingPinIcon(
          item.freeSpots,
          item.totalSpots,
          selectedMapId === item.id,
        ),
      });

      marker.bindPopup(buildPopupElement(item));
      marker.on('click', () => {
        onSelectMapRef.current(item.id);
      });

      marker.addTo(layerGroup);
      markersByIdRef.current.set(item.id, marker);
      boundsPoints.push([coords.lat, coords.lng]);
    }

    if (selectedMapId && coordsByMapId[selectedMapId]) {
      const target = coordsByMapId[selectedMapId];
      map.setView([target.lat, target.lng], Math.max(map.getZoom(), 14), {
        animate: true,
      });
      markersByIdRef.current.get(selectedMapId)?.openPopup();
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [44, 44], maxZoom: 15 });
    } else {
      map.setView(maps.length === 0 ? DEFAULT_CENTER : POLAND_CENTER, maps.length === 0 ? 12 : 6);
    }
  }, [maps, coordsByMapId, selectedMapId]);

  const resolvedCount = maps.filter((m) => Boolean(coordsByMapId[m.id])).length;

  return (
    <div
      id="parking-city-map"
      className="rounded-2xl border border-zinc-200 bg-white shadow-sm overflow-hidden dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-5 py-3.5 dark:border-zinc-800">
        <div>
          <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
            Mapa parkingów
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Kliknij pinezkę, aby podejrzeć dostępność miejsc w wybranej lokalizacji.
          </p>
        </div>
        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
          {isGeocoding
            ? 'Wyszukiwanie lokalizacji...'
            : `Na mapie: ${resolvedCount} z ${maps.length}`}
        </span>
      </div>

      <div className="relative z-0 h-[340px] w-full sm:h-[420px] lg:h-[500px]">
        <div ref={containerRef} className="h-full w-full" />
      </div>
    </div>
  );
}
