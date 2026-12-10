'use client';

import { useEffect, useState } from 'react';
import { Crown, Flag, Footprints, Repeat2, Swords, X } from 'lucide-react';
import { LeaderboardData, fetchLeaderboard } from '@/lib/api';
import { formatArea } from '@/lib/geo';

interface TerritorySheetProps {
  refreshKey: number;
  onClose: () => void;
}

export function TerritorySheet({ refreshKey, onClose }: TerritorySheetProps) {
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchLeaderboard()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Could not load territory'));
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  const me = data?.me;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="glass-panel max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[32px] p-5 safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Territory</h2>
            <p className="text-xs text-zinc-400">Run to claim ground. Others can take it back.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>}

        {/* My territory */}
        <div className="rounded-3xl border border-white/10 bg-black/40 p-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
            <Flag className="h-3.5 w-3.5 text-cyan-300" />
            Your territory
          </div>
          <div className="mt-2 flex items-end justify-between">
            <div>
              <p className="font-mono text-4xl font-bold tabular-nums">{me ? me.tiles.toLocaleString() : '—'}</p>
              <p className="text-xs text-zinc-400">tiles owned</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-lg font-semibold tabular-nums">{me ? formatArea(me.areaM2) : '—'}</p>
              <p className="text-xs text-zinc-400">{me ? `Rank #${me.rank} of ${data?.totalRunners}` : ''}</p>
            </div>
          </div>
        </div>

        {/* How it works */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] text-zinc-300">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
            <Footprints className="mx-auto mb-1 h-5 w-5 text-cyan-300" />
            Run through tiles to claim them
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
            <Repeat2 className="mx-auto mb-1 h-5 w-5 text-emerald-300" />
            Close a loop to claim the inside
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
            <Swords className="mx-auto mb-1 h-5 w-5 text-rose-300" />
            Cross rivals to steal their tiles
          </div>
        </div>

        {/* Leaderboard */}
        <h3 className="mt-5 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-zinc-400 uppercase">
          <Crown className="h-3.5 w-3.5 text-amber-300" />
          Leaderboard
        </h3>
        <div className="mt-2 space-y-2">
          {data?.leaders.map((r) => (
            <div
              key={r.userId}
              className={`flex min-h-[56px] items-center gap-3 rounded-2xl border px-3.5 ${
                r.mine ? 'border-cyan-400/50 bg-cyan-500/10' : 'border-white/10 bg-white/[0.04]'
              }`}
            >
              <span className="w-5 text-center font-mono text-sm text-zinc-400">{r.rank}</span>
              <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: r.color }} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {r.name}
                {r.mine && <span className="ml-1.5 text-[11px] font-medium text-cyan-300">you</span>}
              </span>
              <span className="text-right">
                <span className="block font-mono text-sm font-bold tabular-nums">{r.tiles.toLocaleString()}</span>
                <span className="block text-[11px] text-zinc-400">{formatArea(r.areaM2)}</span>
              </span>
            </div>
          ))}
          {data && data.leaders.length === 0 && <p className="text-sm text-zinc-400">No territory claimed yet.</p>}
        </div>
      </div>
    </div>
  );
}
