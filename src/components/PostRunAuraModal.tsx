'use client';

import { CheckCircle2, Flame, MapPin, Sparkles, Sticker, Timer, X } from 'lucide-react';
import { RunSession, TerritoryResult } from '@/lib/api';
import { AURA_THEMES, AuraThemeKey, formatArea, formatDistanceKm, formatDuration, formatPace } from '@/lib/geo';

interface PostRunAuraModalProps {
  run: RunSession;
  runnerName: string;
  onClose: () => void;
  onShareTemplates?: () => void;
  territory?: TerritoryResult | null;
}

export function PostRunAuraModal({ run, runnerName, onClose, onShareTemplates, territory }: PostRunAuraModalProps) {
  const theme = AURA_THEMES[(run.auraTheme as AuraThemeKey) || 'indigo-cyan'] || AURA_THEMES['indigo-cyan'];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:px-4">
      <div className="glass-panel safe-bottom relative max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-t-[32px] p-6 sm:rounded-[32px]">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-20 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full bg-gradient-to-r ${theme.badgeClass} opacity-35 blur-[70px]`}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close summary"
          className="absolute right-3 top-3 flex h-11 w-11 touch-manipulation items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Aura Saved
          </div>

          <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">{run.title}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            {runnerName} · OpenFreeMap ({run.mapStyle})
          </p>

          {/* Signature Share Aura Hero Card */}
          <div className="mt-5 rounded-3xl border border-white/15 bg-black/45 p-5">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-zinc-400 uppercase">
              Total Distance
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-5xl font-bold tracking-tight text-white tabular-nums">
                {formatDistanceKm(run.distanceMeters)}
              </span>
              <span className="text-base font-semibold text-cyan-300">km</span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
              <div>
                <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                  <Timer className="h-3 w-3 text-indigo-400" />
                  Time
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
                  {formatDuration(run.durationSeconds)}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                  <MapPin className="h-3 w-3 text-cyan-400" />
                  Pace
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
                  {formatPace(run.avgPaceSecPerKm)}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                  <Flame className="h-3 w-3 text-pink-400" />
                  Kcal
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
                  {run.calories}
                </p>
              </div>
            </div>
          </div>

          {territory && (
            <div className="mt-3 rounded-2xl border border-white/10 bg-black/40 p-4">
              <p className="text-[11px] font-semibold tracking-[0.2em] text-zinc-400 uppercase">Territory</p>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="font-mono text-xl font-bold text-emerald-300 tabular-nums">+{territory.claimed}</p>
                  <p className="text-[11px] text-zinc-400">claimed</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-rose-300 tabular-nums">{territory.stolen}</p>
                  <p className="text-[11px] text-zinc-400">stolen</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-white tabular-nums">{territory.totalTiles}</p>
                  <p className="text-[11px] text-zinc-400">total tiles</p>
                </div>
              </div>
              {territory.loop && (
                <p className="mt-2 text-xs text-cyan-300">
                  Loop closed! +{territory.loopBonus} tiles inside your circle · {formatArea(territory.totalAreaM2)} owned
                </p>
              )}
            </div>
          )}

          {onShareTemplates && (
            <button
              type="button"
              onClick={onShareTemplates}
              className="mt-5 flex min-h-[52px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 text-sm font-semibold text-white active:scale-[0.98]"
            >
              <Sticker className="h-4 w-4" />
              Share templates
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`mt-3 w-full rounded-2xl bg-gradient-to-r ${theme.badgeClass} min-h-[52px] touch-manipulation py-3.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98]`}
          >
            Back to Tracking Tab
          </button>
        </div>
      </div>
    </div>
  );
}
