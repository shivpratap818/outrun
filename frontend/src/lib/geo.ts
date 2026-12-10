export type OpenFreeMapStyleKey = 'dark' | 'fiord' | 'liberty' | 'positron';

export interface OpenFreeMapStyleOption {
  key: OpenFreeMapStyleKey;
  label: string;
  url: string;
  isDark: boolean;
}

export const OPENFREEMAP_STYLES: OpenFreeMapStyleOption[] = [
  {
    key: 'dark',
    label: 'Obsidian Dark',
    url: 'https://tiles.openfreemap.org/styles/dark',
    isDark: true,
  },
  {
    key: 'fiord',
    label: 'Fiord Night',
    url: 'https://tiles.openfreemap.org/styles/fiord',
    isDark: true,
  },
  {
    key: 'liberty',
    label: 'Liberty',
    url: 'https://tiles.openfreemap.org/styles/liberty',
    isDark: false,
  },
  {
    key: 'positron',
    label: 'Positron',
    url: 'https://tiles.openfreemap.org/styles/positron',
    isDark: false,
  },
];

export type AuraThemeKey = 'indigo-cyan' | 'magenta-amber' | 'emerald-cyan';

export const AURA_THEMES: Record<
  AuraThemeKey,
  {
    label: string;
    lineStart: string;
    lineEnd: string;
    glow: string;
    badgeClass: string;
  }
> = {
  'indigo-cyan': {
    label: 'Electric Aura',
    lineStart: '#6366F1',
    lineEnd: '#06B6D4',
    glow: 'rgba(99, 102, 241, 0.55)',
    badgeClass: 'from-indigo-500 via-violet-500 to-cyan-400',
  },
  'magenta-amber': {
    label: 'Sunset Pulse',
    lineStart: '#EC4899',
    lineEnd: '#F59E0B',
    glow: 'rgba(236, 72, 153, 0.55)',
    badgeClass: 'from-pink-500 via-rose-500 to-amber-400',
  },
  'emerald-cyan': {
    label: 'Neon Pace',
    lineStart: '#10B981',
    lineEnd: '#06B6D4',
    glow: 'rgba(16, 185, 129, 0.5)',
    badgeClass: 'from-emerald-400 via-teal-400 to-cyan-400',
  },
};

export function haversineMeters(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatPace(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) {
    return '--:--';
  }
  const mins = Math.floor(secPerKm / 60);
  const secs = Math.round(secPerKm % 60);
  if (secs === 60) {
    return `${mins + 1}:00`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDistanceKm(meters: number): string {
  return (Math.max(0, meters) / 1000).toFixed(2);
}

/**
 * Generates a realistic closed running loop around a center coordinate
 * so desktop users can preview live OpenFreeMap tracking indoors.
 */
export function buildSimulatedRouteLoop(center: [number, number], steps = 120): [number, number][] {
  const [lng, lat] = center;
  const points: [number, number][] = [];
  const radiusLat = 0.0042;
  const radiusLng = 0.0052;

  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const organicWobble = 1 + 0.14 * Math.sin(theta * 3) + 0.06 * Math.cos(theta * 5);
    const pointLng = lng + Math.cos(theta) * radiusLng * organicWobble;
    const pointLat = lat + Math.sin(theta) * radiusLat * organicWobble;
    points.push([Number(pointLng.toFixed(6)), Number(pointLat.toFixed(6))]);
  }
  return points;
}

/** Must match CELL_DEG in backend/src/territory.js (~40m tiles). */
export const TERRITORY_CELL_DEG = 0.0004;

/** Tiles a route passes through (live preview while running; the server is authoritative). */
export function routeTiles(coords: [number, number][]): [number, number][] {
  const seen = new Map<string, [number, number]>();
  const add = (lng: number, lat: number) => {
    const ix = Math.floor(lng / TERRITORY_CELL_DEG);
    const iy = Math.floor(lat / TERRITORY_CELL_DEG);
    seen.set(`${ix}:${iy}`, [ix, iy]);
  };
  for (let i = 0; i < coords.length; i++) {
    const p = coords[i];
    add(p[0], p[1]);
    if (i === 0) continue;
    const prev = coords[i - 1];
    if (haversineMeters(prev, p) > 400) continue;
    const steps = Math.ceil(
      (Math.max(Math.abs(p[0] - prev[0]), Math.abs(p[1] - prev[1])) / TERRITORY_CELL_DEG) * 2
    );
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      add(prev[0] + (p[0] - prev[0]) * t, prev[1] + (p[1] - prev[1]) * t);
    }
  }
  return [...seen.values()];
}

export function formatArea(m2: number): string {
  if (m2 >= 1_000_000) return `${(m2 / 1_000_000).toFixed(2)} km²`;
  return `${Math.round(m2).toLocaleString()} m²`;
}
