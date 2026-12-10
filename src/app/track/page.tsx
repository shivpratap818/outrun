'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Check,
  Circle,
  CircleUser,
  Compass,
  Flag,
  Flame,
  History,
  LogOut,
  Navigation,
  Pause,
  PersonStanding,
  Play,
  Route,
  Settings,
  Square,
  Sticker,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import { AuraLogo } from '@/components/AuraLogo';
import { OpenFreeMapTracker } from '@/components/OpenFreeMapTracker';
import { PostRunAuraModal } from '@/components/PostRunAuraModal';
import { TemplatesSheet } from '@/components/TemplatesSheet';
import { TerritorySheet } from '@/components/TerritorySheet';
import {
  AuraUser,
  MapBounds,
  RunSession,
  TerritoryData,
  TerritoryResult,
  clearStoredToken,
  createRun,
  fetchCurrentUser,
  fetchRuns,
  fetchTerritory,
  getStoredToken,
} from '@/lib/api';
import {
  AURA_THEMES,
  AuraThemeKey,
  OPENFREEMAP_STYLES,
  OpenFreeMapStyleKey,
  formatDistanceKm,
  formatDuration,
  formatPace,
  haversineMeters,
  routeTiles,
} from '@/lib/geo';

// Fallback center if device location hasn't resolved yet
const DEFAULT_CENTER: [number, number] = [77.5946, 12.9763];
const MAX_ACCEPTABLE_ACCURACY_METERS = 80; // fixes worse than this are not counted toward distance
const MAX_DISPLAY_ACCURACY_METERS = 500; // fixes worse than this never move the marker
const MIN_STEP_DISTANCE_METERS = 3;
const MAX_RUNNING_SPEED_MPS = 12; // ~43 km/h upper bound to reject GPS spikes

function haptic(pattern: number | number[] = 12) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

export default function TrackPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuraUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [mapStyle, setMapStyle] = useState<OpenFreeMapStyleKey>('dark');
  const [auraTheme, setAuraTheme] = useState<AuraThemeKey>('indigo-cyan');
  const [followRunner, setFollowRunner] = useState(true);

  const [runStatus, setRunStatus] = useState<'idle' | 'running' | 'paused'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [coordinates, setCoordinates] = useState<[number, number][]>([]);
  const [currentPosition, setCurrentPosition] = useState<[number, number]>(DEFAULT_CENTER);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const [savingRun, setSavingRun] = useState(false);
  const [savedRuns, setSavedRuns] = useState<RunSession[]>([]);
  const [completedRun, setCompletedRun] = useState<RunSession | null>(null);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showTerritorySheet, setShowTerritorySheet] = useState(false);
  const [showTerritory, setShowTerritory] = useState(true);
  const [territory, setTerritory] = useState<TerritoryData | null>(null);
  const [completedTerritory, setCompletedTerritory] = useState<TerritoryResult | null>(null);
  const [territoryRefresh, setTerritoryRefresh] = useState(0);
  const viewportRef = useRef<MapBounds | null>(null);
  const [is3D, setIs3D] = useState(true);
  const [bearing, setBearing] = useState(0);
  const [northSignal, setNorthSignal] = useState(0);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const runStatusRef = useRef<'idle' | 'running' | 'paused'>('idle');
  const lastFixRef = useRef<{ point: [number, number]; accuracy: number; timestamp: number } | null>(null);
  const hasGoodFixRef = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const lastSampleRef = useRef<{ point: [number, number]; timestamp: number } | null>(null);
  const needsResumeAnchorRef = useRef(false);
  runStatusRef.current = runStatus;

  // Verify session and load user + recent runs from Express API
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const token = getStoredToken();
      if (!token) {
        router.replace('/login');
        return;
      }

      try {
        const [{ user: me }, { runs }] = await Promise.all([
          fetchCurrentUser(),
          fetchRuns(),
        ]);
        if (!active) return;
        setUser(me);
        setSavedRuns(runs);
        setAuthReady(true);
      } catch {
        clearStoredToken();
        if (active) router.replace('/login');
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, [router]);

  // Load territory tiles for the part of the map you're looking at
  async function loadTerritory(bounds: MapBounds | null) {
    if (!bounds) return;
    try {
      setTerritory(await fetchTerritory(bounds));
    } catch {
      /* territory overlay is optional; ignore network errors */
    }
  }

  function handleViewportChange(bounds: MapBounds) {
    viewportRef.current = bounds;
    if (showTerritory) loadTerritory(bounds);
  }

  useEffect(() => {
    if (showTerritory && authReady) loadTerritory(viewportRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTerritory, authReady, territoryRefresh]);

  // Tiles covered by the run in progress (live "claiming" feedback)
  const liveTiles = useMemo(
    () => (runStatus === 'idle' ? [] : routeTiles(coordinates)),
    [runStatus, coordinates]
  );

  // Keep phone screen awake while actively running
  useEffect(() => {
    let cancelled = false;

    async function acquireWakeLock() {
      if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
      } catch {
        // Wake lock unsupported or denied in low-battery mode
      }
    }

    function releaseWakeLock() {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible' && runStatus === 'running') {
        acquireWakeLock();
      }
    }

    if (runStatus === 'running') {
      acquireWakeLock();
      document.addEventListener('visibilitychange', handleVisibility);
    } else {
      releaseWakeLock();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseWakeLock();
    };
  }, [runStatus]);

  // Auto-cancel the "tap again to stop" prompt so a stray tap can't end a run later
  useEffect(() => {
    if (!confirmStop) return;
    const t = window.setTimeout(() => setConfirmStop(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirmStop]);

  // Elapsed time ticker while actively running
  useEffect(() => {
    if (runStatus !== 'running') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [runStatus]);

  // Always-on GPS watch: the map follows you in real time before, during and after a run.
  // Distance is only added while status === 'running' and only from reasonably accurate fixes.
  useEffect(() => {
    if (!authReady) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsNotice('GPS is not supported on this device/browser.');
      return;
    }
    if (!window.isSecureContext) {
      setGpsNotice('Phone GPS needs HTTPS. Open the app over https:// (see npm run dev:https).');
      return;
    }

    setGpsNotice('Searching for GPS…');

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const accuracy = Math.round(pos.coords.accuracy);
        const point: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        const now = pos.timestamp || Date.now();
        const running = runStatusRef.current === 'running';

        setGpsAccuracy(accuracy);
        lastFixRef.current = { point, accuracy, timestamp: now };

        // Very poor fixes (cell-tower / Wi-Fi guesses) never move the marker once we have a better one
        if (accuracy > MAX_DISPLAY_ACCURACY_METERS && hasGoodFixRef.current) {
          setGpsNotice(`Weak GPS (±${accuracy}m) — move to open sky`);
          return;
        }
        if (accuracy <= MAX_DISPLAY_ACCURACY_METERS) hasGoodFixRef.current = true;
        setCurrentPosition(point);

        if (accuracy > MAX_ACCEPTABLE_ACCURACY_METERS) {
          setGpsNotice(
            running
              ? `Weak GPS (±${accuracy}m) — keep moving, point not counted`
              : `Weak GPS (±${accuracy}m) — go outside for a clearer signal`
          );
          return;
        }
        setGpsNotice(null);
        if (!running) return;

        // First usable sample after Start/Resume anchors the trail without adding jump distance
        if (!lastSampleRef.current || needsResumeAnchorRef.current) {
          lastSampleRef.current = { point, timestamp: now };
          needsResumeAnchorRef.current = false;
          setCoordinates((prev) => [...prev, point]);
          return;
        }

        const prevSample = lastSampleRef.current;
        const stepMeters = haversineMeters(prevSample.point, point);
        const dtSeconds = Math.max(0.5, (now - prevSample.timestamp) / 1000);
        const speedMps = stepMeters / dtSeconds;
        // Ignore drift inside the error circle and impossible GPS teleports
        const minStep = Math.max(MIN_STEP_DISTANCE_METERS, Math.min(accuracy * 0.4, 12));
        if (stepMeters < minStep || speedMps > MAX_RUNNING_SPEED_MPS) return;

        lastSampleRef.current = { point, timestamp: now };
        setCoordinates((prev) => [...prev, point]);
        setDistanceMeters((prev) => prev + stepMeters);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsNotice('Location is blocked. Allow location for this site in your browser settings, then reload.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsNotice('GPS unavailable — turn on device Location (high accuracy).');
        } else {
          setGpsNotice('Still searching for GPS…');
        }
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
    );

    return () => navigator.geolocation.clearWatch(id);
  }, [authReady]);

  const avgPaceSecPerKm = useMemo(() => {
    if (distanceMeters < 10 || elapsedSeconds <= 0) return 0;
    return Math.round(elapsedSeconds / (distanceMeters / 1000));
  }, [distanceMeters, elapsedSeconds]);

  const calories = useMemo(() => {
    return Math.round((distanceMeters / 1000) * 68);
  }, [distanceMeters]);

  function handleStartRun() {
    setElapsedSeconds(0);
    setDistanceMeters(0);
    setCoordinates([]);
    lastSampleRef.current = null;
    needsResumeAnchorRef.current = false;
    const fix = lastFixRef.current;
    if (fix && fix.accuracy <= MAX_ACCEPTABLE_ACCURACY_METERS) {
      lastSampleRef.current = { point: fix.point, timestamp: fix.timestamp };
      setCoordinates([fix.point]);
    }
    setFollowRunner(true);
    runStatusRef.current = 'running';
    setRunStatus('running');
    haptic(20);
  }

  function handlePauseRun() {
    haptic(12);
    setRunStatus('paused');
    needsResumeAnchorRef.current = true;
  }

  function handleResumeRun() {
    needsResumeAnchorRef.current = true;
    setFollowRunner(true);
    setRunStatus('running');
    haptic(20);
  }

  function handleStopTap() {
    if (!confirmStop) {
      setConfirmStop(true);
      haptic(10);
      return;
    }
    setConfirmStop(false);
    haptic([30, 40, 30]);
    handleStopRun();
  }

  async function handleStopRun() {
    setRunStatus('idle');
    lastSampleRef.current = null;
    needsResumeAnchorRef.current = false;

    if (elapsedSeconds < 2 && distanceMeters < 5) {
      setCoordinates([]);
      setElapsedSeconds(0);
      setDistanceMeters(0);
      return;
    }

    setSavingRun(true);
    try {
      const hour = new Date().getHours();
      const timeLabel =
        hour < 11 ? 'Morning' : hour < 17 ? 'Afternoon' : hour < 21 ? 'Evening' : 'Night';
      const finalCoords = coordinates.length > 0 ? coordinates : [currentPosition];
      const { run, territory: terr } = await createRun({
        title: `${timeLabel} Aura Run`,
        distanceMeters,
        durationSeconds: elapsedSeconds,
        avgPaceSecPerKm,
        calories,
        mapStyle,
        auraTheme,
        coordinates: finalCoords,
      });

      setSavedRuns((prev) => [run, ...prev]);
      setCompletedRun(run);
      setCompletedTerritory(terr ?? null);
      setTerritoryRefresh((n) => n + 1);
    } catch (err) {
      setGpsNotice(err instanceof Error ? err.message : 'Could not save run');
    } finally {
      setSavingRun(false);
    }
  }

  function handleLogout() {
    if (runStatus !== 'idle') return;
    clearStoredToken();
    router.replace('/login');
  }

  function loadPastRunOnMap(run: RunSession) {
    if (runStatus !== 'idle') return;
    if (run.coordinates.length > 0) {
      setCoordinates(run.coordinates);
      setCurrentPosition(run.coordinates[run.coordinates.length - 1]);
      setFollowRunner(true);
    }
    setShowHistoryDrawer(false);
  }

  const activeTheme = AURA_THEMES[auraTheme];
  const activeStyleLabel =
    OPENFREEMAP_STYLES.find((s) => s.key === mapStyle)?.label.split(' ')[0] || 'Dark';

  if (!authReady) {
    return (
      <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-obsidian">
        <AuraLogo size="lg" />
        <p className="mt-4 text-xs tracking-[0.25em] text-zinc-400 uppercase">
          Syncing Runner Aura...
        </p>
      </main>
    );
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-obsidian text-white">
      {/* Full-bleed OpenFreeMap Viewport */}
      <OpenFreeMapTracker
        coordinates={coordinates}
        currentPosition={currentPosition}
        mapStyle={mapStyle}
        auraTheme={auraTheme}
        isTracking={runStatus === 'running'}
        followRunner={followRunner}
        onUserPan={() => setFollowRunner(false)}
        is3D={is3D}
        northSignal={northSignal}
        onBearingChange={setBearing}
        territory={territory}
        showTerritory={showTerritory}
        liveTiles={liveTiles}
        onViewportChange={handleViewportChange}
      />

      {/* Top: live status pill (left) + compass (right) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto flex max-w-md items-start justify-between px-4 safe-top">
        <div className="glass-pill pointer-events-auto flex min-h-[40px] items-center gap-2 rounded-full px-3.5 text-[11px] font-semibold tracking-wide text-zinc-100">
          <span
            className={`h-2 w-2 rounded-full ${
              runStatus === 'running'
                ? 'animate-pulse bg-emerald-400'
                : runStatus === 'paused'
                ? 'bg-amber-400'
                : 'bg-cyan-400'
            }`}
          />
          {runStatus === 'running' ? 'RECORDING' : runStatus === 'paused' ? 'PAUSED' : 'READY'}
          {gpsAccuracy !== null && <span className="text-zinc-400">±{gpsAccuracy}m</span>}
          {runStatus !== 'idle' && <span className="text-cyan-300">· {liveTiles.length} tiles</span>}
        </div>

        <button
          type="button"
          onClick={() => setNorthSignal((n) => n + 1)}
          aria-label="Reset map to north"
          className="pointer-events-auto flex h-12 w-12 touch-manipulation items-center justify-center rounded-full bg-black/80 shadow-lg ring-1 ring-white/10 active:scale-95"
        >
          <span
            className="flex h-full w-full items-center justify-center text-base font-bold text-white"
            style={{ transform: `rotate(${-bearing}deg)` }}
          >
            <span className="absolute top-1 h-0 w-0 border-x-[4px] border-b-[7px] border-x-transparent border-b-pink-500" />
            N
          </span>
        </button>
      </div>

      {/* Right-edge map tools (idle only) */}
      {runStatus === 'idle' && (
        <div className="pointer-events-none absolute bottom-[240px] right-0 z-20 mx-auto flex w-full max-w-md justify-end px-4">
          <div className="pointer-events-auto flex flex-col gap-3">
            {[
              { label: 'Saved runs', onClick: () => setShowHistoryDrawer(true), node: <Route className="h-5 w-5" /> },
              {
                label: showTerritory ? 'Hide territory' : 'Show territory',
                onClick: () => setShowTerritory((v) => !v),
                node: <Flag className={`h-5 w-5 ${showTerritory ? 'fill-white' : ''}`} />,
              },
              {
                label: is3D ? 'Switch to 2D' : 'Switch to 3D',
                onClick: () => setIs3D((v) => !v),
                node: <span className="text-sm font-bold">{is3D ? '3D' : '2D'}</span>,
              },
              {
                label: 'Center on me',
                onClick: () => setFollowRunner(true),
                node: <Navigation className={`h-5 w-5 ${followRunner ? 'fill-white' : ''}`} />,
              },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                aria-label={b.label}
                onClick={b.onClick}
                className="flex h-[52px] w-[52px] touch-manipulation items-center justify-center rounded-full bg-black/80 text-white shadow-lg ring-1 ring-white/10 active:scale-95"
              >
                {b.node}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom dock */}
      <section className="pointer-events-none absolute inset-x-0 bottom-0 z-20 mx-auto flex max-w-md flex-col gap-2.5 px-3.5 safe-bottom">
        {gpsNotice && (
          <div className="flex justify-center">
            <div className="glass-pill pointer-events-auto inline-flex max-w-full items-center rounded-2xl border-amber-400/35 px-3 py-2 text-[11px] text-amber-200">
              {gpsNotice}
            </div>
          </div>
        )}

        {runStatus === 'idle' ? (
          <>
            {/* RUN chip / big START / SETTINGS */}
            <div className="pointer-events-auto grid grid-cols-3 items-end pb-1">
              <div className="flex flex-col items-center gap-1.5">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowHistoryDrawer(true)}
                    aria-label="Activity: Run. Open saved runs"
                    className="flex h-16 w-16 touch-manipulation items-center justify-center rounded-full bg-zinc-800/90 text-white shadow-lg ring-1 ring-white/10 active:scale-95"
                  >
                    <PersonStanding className="h-7 w-7" />
                  </button>
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 ring-2 ring-black">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </div>
                <span className="text-xs font-bold tracking-wide text-white">RUN</span>
              </div>

              <button
                type="button"
                onClick={handleStartRun}
                aria-label="Start run"
                className="mx-auto flex h-[92px] w-[92px] touch-manipulation select-none items-center justify-center rounded-full bg-[#1414ff] text-xl font-extrabold tracking-wide text-white shadow-[0_0_0_6px_rgba(20,20,255,0.22),0_14px_40px_rgba(20,20,255,0.45)] transition active:scale-95"
              >
                START
              </button>

              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  aria-label="Settings"
                  className="flex h-16 w-16 touch-manipulation items-center justify-center rounded-full bg-zinc-800/90 text-white shadow-lg ring-1 ring-white/10 active:scale-95"
                >
                  <Settings className="h-7 w-7" />
                </button>
                <span className="text-xs font-bold tracking-wide text-white">SETTINGS</span>
              </div>
            </div>

            {/* Bottom tab bar */}
            <nav
              aria-label="Primary app navigation"
              className="pointer-events-auto -mx-3.5 grid grid-cols-5 border-t border-white/10 bg-black/90 px-2 pb-1 pt-2"
            >
              {[
                { label: 'Track', icon: <Circle className="h-6 w-6 fill-current" />, active: true, onClick: () => {} },
                { label: 'Runs', icon: <History className="h-6 w-6" />, active: false, onClick: () => setShowHistoryDrawer(true) },
                {
                  label: 'Zones',
                  icon: <Trophy className="h-6 w-6" />,
                  active: false,
                  onClick: () => setShowTerritorySheet(true),
                },
                {
                  label: 'Templates',
                  icon: <Sticker className="h-6 w-6" />,
                  active: false,
                  onClick: () => setShowTemplates(true),
                },
                { label: 'Profile', icon: <CircleUser className="h-6 w-6" />, active: false, onClick: () => setShowSettings(true) },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={t.onClick}
                  aria-current={t.active ? 'page' : undefined}
                  className={`flex min-h-[56px] touch-manipulation flex-col items-center justify-center gap-1 text-xs font-medium ${
                    t.active ? 'text-white' : 'text-zinc-500 active:text-white'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </nav>
          </>
        ) : (
          <>
            {!followRunner && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setFollowRunner(true)}
                  className="glass-pill pointer-events-auto flex min-h-[44px] touch-manipulation items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-cyan-300 active:scale-[0.96]"
                >
                  <Compass className="h-4 w-4" />
                  Recenter
                </button>
              </div>
            )}
        {/* Live Telemetry Glass Card */}
        <div className="glass-panel pointer-events-auto rounded-[28px] p-4">
          {/* GPS Accuracy Pill + Aura Palette Row (hidden while running to keep the HUD calm) */}
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              <Navigation className="h-3 w-3" />
              <span>{gpsAccuracy !== null ? `GPS ±${gpsAccuracy}m` : 'Live GPS Ready'}</span>
            </div>

          </div>

          {/* Glanceable centered distance */}
          <div className="text-center">
            <p className="text-[10px] font-semibold tracking-[0.2em] text-zinc-400 uppercase">
              Distance
            </p>
            <div className="flex items-baseline justify-center gap-1.5">
              <span className="font-mono text-[clamp(52px,17vw,72px)] font-bold leading-none tracking-tight text-white tabular-nums">
                {formatDistanceKm(distanceMeters)}
              </span>
              <span className="text-base font-semibold text-cyan-300">km</span>
            </div>
          </div>

          {/* Secondary metrics: equal-width columns, never overflow on 320px screens */}
          <div className="mt-3 grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-black/30 py-2.5 text-center">
            <div className="min-w-0 px-1">
              <p className="flex items-center justify-center gap-1 text-[10px] text-zinc-400 uppercase">
                <Timer className="h-3 w-3 text-indigo-400" />
                Time
              </p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-white tabular-nums">
                {formatDuration(elapsedSeconds)}
              </p>
            </div>
            <div className="min-w-0 px-1">
              <p className="flex items-center justify-center gap-1 text-[10px] text-zinc-400 uppercase">
                <Activity className="h-3 w-3 text-cyan-400" />
                Pace
              </p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-white tabular-nums">
                {formatPace(avgPaceSecPerKm)}
              </p>
            </div>
            <div className="min-w-0 px-1">
              <p className="flex items-center justify-center gap-1 text-[10px] text-zinc-400 uppercase">
                <Flame className="h-3 w-3 text-pink-400" />
                Kcal
              </p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-white tabular-nums">
                {calories}
              </p>
            </div>
          </div>

          {/* Thumb-zone run controls: large targets, tap-twice to stop */}
          <div className="mt-3 flex items-center gap-2.5">

            {runStatus === 'running' && (
              <>
                <button
                  type="button"
                  onClick={handlePauseRun}
                  className="flex min-h-[60px] flex-1 touch-manipulation select-none items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 text-base font-semibold text-white active:scale-[0.98]"
                >
                  <Pause className="h-5 w-5" />
                  Pause
                </button>
                <button
                  type="button"
                  disabled={savingRun}
                  onClick={handleStopTap}
                  className={`flex min-h-[60px] touch-manipulation select-none items-center justify-center gap-2 rounded-2xl border px-5 text-sm font-semibold active:scale-[0.98] disabled:opacity-50 ${
                    confirmStop
                      ? 'border-rose-300 bg-rose-500 text-white'
                      : 'border-rose-400/35 bg-rose-500/20 text-rose-200'
                  }`}
                >
                  <Square className="h-4 w-4 fill-current" />
                  {savingRun ? 'Saving...' : confirmStop ? 'Tap to confirm' : 'Stop'}
                </button>
              </>
            )}

            {runStatus === 'paused' && (
              <>
                <button
                  type="button"
                  onClick={handleResumeRun}
                  className={`flex min-h-[60px] flex-1 touch-manipulation select-none items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${activeTheme.badgeClass} text-base font-bold text-white active:scale-[0.98]`}
                >
                  <Play className="h-5 w-5 fill-current" />
                  Resume
                </button>
                <button
                  type="button"
                  disabled={savingRun}
                  onClick={handleStopRun}
                  className="flex min-h-[60px] touch-manipulation select-none items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/20 px-5 text-sm font-semibold text-emerald-200 active:scale-[0.98] disabled:opacity-50"
                >
                  <Square className="h-4 w-4 fill-current" />
                  {savingRun ? 'Saving...' : 'Finish'}
                </button>
              </>
            )}
          </div>
        </div>

          </>
        )}
      </section>

      {/* Settings sheet: profile, map style, aura colour, sign out */}
      {showSettings && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 backdrop-blur-sm"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="glass-panel max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[30px] p-5 safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
            <div className="flex items-center gap-3">
              <AuraLogo size="md" />
              <div className="min-w-0">
                <p className="truncate text-base font-bold">{user?.name || 'Runner'}</p>
                <p className="truncate text-xs text-zinc-400">{user?.email}</p>
              </div>
            </div>

            <h3 className="mt-5 text-xs font-semibold tracking-[0.18em] text-zinc-400 uppercase">Map style</h3>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {OPENFREEMAP_STYLES.map((styleOpt) => {
                const selected = mapStyle === styleOpt.key;
                return (
                  <button
                    key={styleOpt.key}
                    type="button"
                    onClick={() => setMapStyle(styleOpt.key)}
                    className={`flex min-h-[52px] touch-manipulation items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left text-xs font-semibold transition active:scale-[0.98] ${
                      selected
                        ? 'border-cyan-400/70 bg-cyan-500/15 text-white'
                        : 'border-white/10 bg-white/[0.04] text-zinc-300'
                    }`}
                  >
                    <span>{styleOpt.label}</span>
                    {selected && <Check className="h-4 w-4 text-cyan-300" />}
                  </button>
                );
              })}
            </div>

            <h3 className="mt-5 text-xs font-semibold tracking-[0.18em] text-zinc-400 uppercase">Route colour</h3>
            <div className="mt-2 grid grid-cols-3 gap-2.5">
              {(Object.keys(AURA_THEMES) as AuraThemeKey[]).map((key) => {
                const item = AURA_THEMES[key];
                const selected = auraTheme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setAuraTheme(key)}
                    className={`flex min-h-[72px] touch-manipulation flex-col items-center justify-center gap-2 rounded-2xl border text-[11px] font-semibold ${
                      selected ? 'border-white/70 bg-white/10' : 'border-white/10 bg-white/[0.04] text-zinc-300'
                    }`}
                  >
                    <span className={`h-6 w-6 rounded-full bg-gradient-to-tr ${item.badgeClass}`} />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 border-t border-white/10 pt-3">
              {confirmLogout ? (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(false)}
                    className="flex min-h-[48px] flex-1 touch-manipulation items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-sm font-semibold text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-[48px] flex-1 touch-manipulation items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/20 text-sm font-semibold text-rose-200"
                  >
                    Confirm sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmLogout(true)}
                  className="flex min-h-[48px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl text-sm font-medium text-zinc-400 active:text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Slide-up Recent Runs Drawer */}
      {showHistoryDrawer && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setShowHistoryDrawer(false)}
        >
          <div
            className="glass-panel w-full max-w-md rounded-t-[32px] p-5 safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Saved Aura Runs</h2>
                <p className="text-xs text-zinc-400">
                  Tap a past route to preview on OpenFreeMap
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryDrawer(false)}
                aria-label="Close"
                className="flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[50dvh] space-y-2.5 overflow-y-auto overscroll-contain pr-1">
              {savedRuns.length === 0 ? (
                <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center text-xs text-zinc-400">
                  No saved runs yet. Press Start Run to record your first route.
                </p>
              ) : (
                savedRuns.map((run) => (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => loadPastRunOnMap(run)}
                    className="flex min-h-[60px] w-full touch-manipulation items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left transition active:scale-[0.98] hover:border-cyan-400/40"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{run.title}</p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {new Date(run.createdAt).toLocaleDateString()} · {run.mapStyle} map
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                        {formatDistanceKm(run.distanceMeters)} km
                      </p>
                      <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                        {formatDuration(run.durationSeconds)} · {formatPace(run.avgPaceSecPerKm)}/km
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>

          </div>
        </div>
      )}

      {/* Post-Run Share Aura Summary Card */}
      {completedRun && (
        <PostRunAuraModal
          run={completedRun}
          runnerName={user?.name || 'Runner'}
          onClose={() => setCompletedRun(null)}
          territory={completedTerritory}
          onShareTemplates={() => {
            setShowTemplates(true);
          }}
        />
      )}

      {showTerritorySheet && (
        <TerritorySheet refreshKey={territoryRefresh} onClose={() => setShowTerritorySheet(false)} />
      )}

      {showTemplates && (
        <TemplatesSheet
          runs={savedRuns}
          initialRunId={completedRun?.id ?? savedRuns[0]?.id}
          onClose={() => setShowTemplates(false)}
        />
      )}
    </div>
  );
}
