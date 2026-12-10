const TOKEN_STORAGE_KEY = 'aura_run_token';

// Requests go to same-origin /api/* and Next proxies them to the Express backend
// (see next.config.ts). This keeps HTTPS pages from hitting mixed-content blocks.
function getApiBase(): string {
  return '';
}

export interface AuraUser {
  id: string;
  name: string;
  email: string;
  auraGradient: string;
  createdAt: string;
}

export interface RunSession {
  id: string;
  userId: string;
  title: string;
  distanceMeters: number;
  durationSeconds: number;
  avgPaceSecPerKm: number;
  calories: number;
  mapStyle: string;
  auraTheme: string;
  coordinates: [number, number][];
  createdAt: string;
}

export interface SaveRunPayload {
  title: string;
  distanceMeters: number;
  durationSeconds: number;
  avgPaceSecPerKm: number;
  calories: number;
  mapStyle: string;
  auraTheme: string;
  coordinates: [number, number][];
}

export interface TerritoryOwner {
  userId: string;
  name: string;
  color: string;
  mine: boolean;
}

export interface TerritoryData {
  cellSize: number;
  owners: TerritoryOwner[];
  cells: [number, number, number][]; // [ix, iy, ownerIndex]
  truncated?: boolean;
  tooWide?: boolean;
}

export interface TerritoryResult {
  claimed: number;
  stolen: number;
  refreshed: number;
  loop: boolean;
  loopBonus: number;
  totalTiles: number;
  totalAreaM2: number;
}

export interface LeaderRow {
  userId: string;
  name: string;
  color: string;
  tiles: number;
  areaM2: number;
  mine: boolean;
  rank: number;
}

export interface LeaderboardData {
  leaders: LeaderRow[];
  me: LeaderRow | null;
  totalRunners: number;
}

export interface MapBounds {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function loginUser(email: string, password: string): Promise<{ token: string; user: AuraUser }> {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<{ token: string; user: AuraUser }> {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export async function fetchCurrentUser(): Promise<{ user: AuraUser }> {
  return request('/api/auth/me', { method: 'GET' });
}

export async function fetchRuns(): Promise<{ runs: RunSession[] }> {
  return request('/api/runs', { method: 'GET' });
}

export async function createRun(
  payload: SaveRunPayload
): Promise<{ run: RunSession; territory?: TerritoryResult }> {
  return request('/api/runs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchTerritory(b: MapBounds): Promise<TerritoryData> {
  const q = new URLSearchParams({
    minLng: String(b.minLng),
    minLat: String(b.minLat),
    maxLng: String(b.maxLng),
    maxLat: String(b.maxLat),
  });
  return request(`/api/territory?${q.toString()}`, { method: 'GET' });
}

export async function fetchLeaderboard(): Promise<LeaderboardData> {
  return request('/api/territory/leaderboard', { method: 'GET' });
}
