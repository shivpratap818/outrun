'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Copy, Download, Share2, Star, X } from 'lucide-react';
import type { RunSession } from '@/lib/api';
import { createEngine } from '@/lib/auraEngine';

interface TemplatesSheetProps {
  runs: RunSession[];
  initialRunId?: string;
  onClose: () => void;
}

interface Inputs {
  title: string;
  dist: string;
  unit: 'km' | 'mi';
  time: string;
  date: string;
  elev: string;
  hr: string;
  cal: string;
  kit: string;
  st: string;
  loc: string;
  notes: string;
  quote: string;
  qa: string;
  tp: string;
  td: string;
  tr: string;
  tt: string;
  te: string;
  rc: string;
}

interface Look {
  bg: string;
  acc: string;
  flt: string;
  bri: number;
  shade: number;
  blur: number;
  col: string | null;
  ff: string;
}

const MODES: [string, string][] = [
  ['a', 'Activity'],
  ['t', 'Totals'],
  ['r', 'Recaps'],
  ['p', 'Presets'],
  ['f', 'Favorites'],
  ['r2', 'Recents'],
];
const BACKGROUNDS: [string, string][] = [
  ['night', 'Night'],
  ['sunset', 'Sunset'],
  ['ocean', 'Ocean'],
  ['forest', 'Forest'],
  ['mono', 'Mono'],
  ['clear', 'Sticker'],
];
const FILTERS: [string, string][] = [
  ['', 'None'],
  ['sepia(.35) saturate(1.3)', 'Warm'],
  ['hue-rotate(15deg) saturate(1.1) contrast(1.05)', 'Cool'],
  ['grayscale(1)', 'B&W'],
  ['contrast(.85) saturate(.8)', 'Fade'],
];
const FONTS: [string, string][] = [
  ['', 'Default'],
  ['s', 'Serif'],
  ['m', 'Mono'],
  ['h', 'Heavy'],
  ['c', 'Script'],
];
const ACCENTS = ['#ff5a1f', '#ffd400', '#35e08a', '#38bdf8', '#ff4d9d', '#ffffff'];
const TEXT_COLORS = ['', '#ffffff', '#111111', '#ffd400', '#ff3b30', '#34c759', '#38bdf8'];

const pad = (n: number) => String(n).padStart(2, '0');

function fmtTime(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${pad(m)}` : m}:${pad(s % 60)}`;
}

function readList(key: string): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}
function writeList(key: string, list: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

const inputCls =
  'min-h-[44px] w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 text-base text-white outline-none focus:border-cyan-400/70';
const chipCls = (on: boolean) =>
  `shrink-0 touch-manipulation whitespace-nowrap rounded-full border px-3.5 min-h-[40px] text-sm font-semibold ${
    on ? 'border-orange-400 bg-orange-500/15 text-white' : 'border-white/10 bg-white/[0.04] text-zinc-300'
  }`;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">{label}</span>
      {children}
    </label>
  );
}

export function TemplatesSheet({ runs, initialRunId, onClose }: TemplatesSheetProps) {
  const engine = useMemo(() => createEngine(), []);
  const templateKeys = useMemo(() => Object.keys(engine.TP), [engine]);

  const [runId, setRunId] = useState(initialRunId ?? runs[0]?.id ?? '');
  const run = useMemo(() => runs.find((r) => r.id === runId) ?? runs[0], [runs, runId]);

  const [tpl, setTpl] = useState('day');
  const [mode, setMode] = useState('a');
  const [look, setLook] = useState<Look>({
    bg: 'night',
    acc: '#ff5a1f',
    flt: '',
    bri: 100,
    shade: 25,
    blur: 0,
    col: null,
    ff: '',
  });
  const [hasPhoto, setHasPhoto] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);
  const [fontsReady, setFontsReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showRunPicker, setShowRunPicker] = useState(false);

  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const thumbRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const imgRef = useRef<HTMLImageElement | null>(null);
  const toastTimer = useRef<number | null>(null);
  const paintJob = useRef(0);

  // Weekly totals/recap come from the user's saved runs
  const week = useMemo(() => {
    const now = new Date();
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const days = [0, 0, 0, 0, 0, 0, 0];
    let km = 0;
    let count = 0;
    let secs = 0;
    runs.forEach((r) => {
      const d = new Date(r.createdAt);
      if (d >= monday) {
        const k = r.distanceMeters / 1000;
        days[(d.getDay() + 6) % 7] += k;
        km += k;
        count += 1;
        secs += r.durationSeconds;
      }
    });
    return { days: days.map((d) => Math.round(d * 10) / 10), km, count, secs };
  }, [runs]);

  const [inputs, setInputs] = useState<Inputs>(() => ({
    title: '',
    dist: '',
    unit: 'km',
    time: '',
    date: '',
    elev: '',
    hr: '',
    cal: '',
    kit: '',
    st: '',
    loc: '',
    notes: '',
    quote: engine.QS[0],
    qa: 'Aura Run',
    tp: 'This week',
    td: '',
    tr: '',
    tt: '',
    te: '',
    rc: '',
  }));

  const set = <K extends keyof Inputs>(k: K, v: Inputs[K]) => setInputs((p) => ({ ...p, [k]: v }));

  // Prefill the editable stats from the selected run
  useEffect(() => {
    if (!run) return;
    const d = new Date(run.createdAt);
    let savedLoc = '';
    try {
      savedLoc = window.localStorage.getItem('aura.loc') || '';
    } catch {
      /* ignore */
    }
    setInputs((p) => ({
      ...p,
      title: run.title,
      dist: (run.distanceMeters / 1000).toFixed(2),
      unit: 'km',
      time: fmtTime(run.durationSeconds),
      date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      st: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
      cal: String(run.calories),
      loc: p.loc || savedLoc,
      td: week.km.toFixed(1),
      tr: String(week.count),
      tt: fmtTime(week.secs),
      rc: week.days.join(','),
    }));
  }, [run, week]);

  useEffect(() => {
    setFavs(readList('aura.fav'));
    setRecents(readList('aura.rec'));
  }, []);

  useEffect(() => {
    if (!inputs.loc) return;
    try {
      window.localStorage.setItem('aura.loc', inputs.loc);
    } catch {
      /* ignore */
    }
  }, [inputs.loc]);

  // Web fonts must be loaded before drawing text to canvas
  useEffect(() => {
    let alive = true;
    const fonts = document.fonts;
    if (!fonts?.load) {
      setFontsReady(true);
      return;
    }
    Promise.all(
      ['Anton', 'Caveat', 'Instrument Serif', 'Inter', 'Space Mono'].map((f) => fonts.load(`40px "${f}"`))
    )
      .then(() =>
        Promise.all([
          fonts.load('italic 40px "Instrument Serif"'),
          fonts.load('200 40px Inter'),
          fonts.load('600 40px Inter'),
          fonts.load('700 40px Orbitron'),
        ])
      )
      .catch(() => {})
      .finally(() => alive && setFontsReady(true));
    return () => {
      alive = false;
    };
  }, []);

  function modeMatches(k: string): boolean {
    const cat = (engine.TP[k][2] as string) || 'a';
    if (mode === 'f') return favs.includes(k);
    if (mode === 'r2') return recents.includes(k);
    return cat === mode;
  }
  const visibleKeys = useMemo(
    () => (mode === 'p' ? [] : templateKeys.filter(modeMatches)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, favs, recents, templateKeys]
  );

  // Draw the preview + thumbnails (debounced; thumbnails painted in small batches)
  useEffect(() => {
    if (!run || !fontsReady) return;
    const job = ++paintJob.current;
    const timer = window.setTimeout(() => {
      engine.setInputs(inputs);
      engine.setState({
        bg: look.bg,
        acc: look.acc,
        flt: look.flt,
        bri: look.bri,
        shade: look.shade,
        blur: look.blur,
        col: look.col,
        ff: look.ff,
        img: imgRef.current,
        route: run.coordinates.map(([lng, lat]) => [lat, lng]),
        splits: null,
        tpl,
      });
      const pv = previewRef.current;
      if (pv) engine.paint(pv, tpl, 1);

      let i = 0;
      const step = () => {
        if (job !== paintJob.current) return;
        engine.setInputs(inputs);
        for (let n = 0; n < 6 && i < visibleKeys.length; n++, i++) {
          const k = visibleKeys[i];
          const c = thumbRefs.current[k];
          if (c) engine.paint(c, k, 0.25);
        }
        if (i < visibleKeys.length) window.setTimeout(step, 0);
      };
      step();
    }, 90);
    return () => window.clearTimeout(timer);
  }, [engine, run, inputs, look, tpl, hasPhoto, fontsReady, visibleKeys]);

  function pick(k: string) {
    setTpl(k);
    const next = [k, ...recents.filter((x) => x !== k)].slice(0, 9);
    setRecents(next);
    writeList('aura.rec', next);
  }

  function toggleFav() {
    const next = favs.includes(tpl) ? favs.filter((x) => x !== tpl) : [...favs, tpl];
    setFavs(next);
    writeList('aura.fav', next);
  }

  function flash(message: string) {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }

  function onPhoto(file: File | undefined) {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setHasPhoto(true);
      setLook((p) => ({ ...p, bg: 'photo' }));
    };
    img.src = URL.createObjectURL(file);
  }

  async function exportBlob(): Promise<Blob> {
    const c = previewRef.current;
    if (!c) throw new Error('Nothing to export');
    return new Promise<Blob>((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), 'image/png')
    );
  }

  async function handle(kind: 'share' | 'copy' | 'save') {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await exportBlob();
      const file = new File([blob], `aura-run-${tpl}.png`, { type: 'image/png' });
      if (kind === 'share') {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: inputs.title || 'Aura Run' });
          return;
        }
        kind = 'copy';
      }
      if (kind === 'copy') {
        if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          flash('Copied — paste it into your story');
          return;
        }
        kind = 'save';
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      flash('Saved to your device');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      flash(err instanceof Error ? err.message : 'Could not export');
    } finally {
      setBusy(false);
    }
  }

  const nextQuote = () => {
    const i = engine.QS.indexOf(inputs.quote);
    set('quote', engine.QS[(i + 1) % engine.QS.length]);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-obsidian text-white">
      {/* Header */}
      <div className="safe-top flex items-center gap-3 px-4 pb-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close templates"
          className="flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full border border-white/10 bg-white/5"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="text-sm font-semibold">Share templates</p>
          <p className="truncate text-xs text-zinc-400">{engine.TP[tpl]?.[0]}</p>
        </div>
        <button
          type="button"
          onClick={toggleFav}
          aria-label={favs.includes(tpl) ? 'Remove from favorites' : 'Add to favorites'}
          aria-pressed={favs.includes(tpl)}
          className="flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full border border-white/10 bg-white/5"
        >
          <Star className={`h-5 w-5 ${favs.includes(tpl) ? 'fill-amber-400 text-amber-400' : ''}`} />
        </button>
      </div>

      {!run ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <p className="text-base font-semibold">No runs yet</p>
          <p className="mt-1 text-sm text-zinc-400">Finish a run and your stats become shareable story cards here.</p>
        </div>
      ) : (
        <>
          {/* Live preview (full 1080x1920 canvas scaled to fit) */}
          <div className="flex h-[36dvh] shrink-0 items-center justify-center px-4">
            <canvas
              ref={previewRef}
              width={1080}
              height={1920}
              className="h-full rounded-2xl border border-white/10"
              style={{
                aspectRatio: '9 / 16',
                backgroundColor: '#2a2a35',
                backgroundImage: 'repeating-conic-gradient(#8884 0 25%, #0000 0 50%)',
                backgroundSize: '20px 20px',
              }}
            />
          </div>

          {/* Actions */}
          <div className="grid shrink-0 grid-cols-[1fr_auto_auto] gap-2.5 px-4 pt-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => handle('share')}
              className="flex min-h-[50px] touch-manipulation items-center justify-center gap-2 rounded-2xl bg-orange-500 text-sm font-bold disabled:opacity-60"
            >
              <Share2 className="h-4 w-4" />
              Share
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handle('copy')}
              aria-label="Copy image"
              className="flex min-h-[50px] min-w-[50px] touch-manipulation items-center justify-center rounded-2xl border border-white/10 bg-white/5 disabled:opacity-60"
            >
              <Copy className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handle('save')}
              aria-label="Save as PNG"
              className="flex min-h-[50px] min-w-[50px] touch-manipulation items-center justify-center rounded-2xl border border-white/10 bg-white/5 disabled:opacity-60"
            >
              <Download className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable: modes, grid, customise, edit */}
          <div className="safe-bottom mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3">
              {MODES.map(([key, label]) => (
                <button key={key} type="button" onClick={() => setMode(key)} className={chipCls(mode === key)}>
                  {label}
                </button>
              ))}
            </div>

            {mode === 'p' && (
              <div className="mb-3 flex flex-wrap gap-2">
                {engine.PR.map((p: string[]) => (
                  <button
                    key={p[0]}
                    type="button"
                    className={chipCls(false)}
                    onClick={() => {
                      setLook((l) => ({ ...l, bg: p[2], acc: p[3] }));
                      pick(p[1]);
                    }}
                  >
                    {p[0]}
                  </button>
                ))}
              </div>
            )}

            {mode !== 'p' && visibleKeys.length === 0 && (
              <p className="mb-3 text-sm text-zinc-400">
                {mode === 'f' ? 'Star a template to see it in Favorites.' : 'Nothing here yet.'}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {visibleKeys.map((k) => (
                <figure key={k} className="m-0 text-center text-[11px] text-zinc-400">
                  <canvas
                    ref={(el) => {
                      thumbRefs.current[k] = el;
                    }}
                    width={270}
                    height={480}
                    onClick={() => pick(k)}
                    className={`block w-full cursor-pointer rounded-xl border-2 bg-[#2a2a35] ${
                      k === tpl ? 'border-orange-400' : 'border-white/10'
                    }`}
                  />
                  <figcaption className="mt-1 truncate">{engine.TP[k][0]}</figcaption>
                </figure>
              ))}
            </div>

            {/* Customise */}
            <details className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <summary className="flex min-h-[32px] cursor-pointer list-none items-center justify-between text-sm font-semibold">
                Background &amp; style
                <ChevronDown className="h-4 w-4 text-zinc-400" />
              </summary>
              <div className="mt-3 space-y-4">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Background</p>
                  <div className="flex flex-wrap gap-2">
                    {BACKGROUNDS.map(([k, label]) => (
                      <button key={k} type="button" className={chipCls(look.bg === k)} onClick={() => setLook((l) => ({ ...l, bg: k }))}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <Field label="Your photo">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => onPhoto(e.target.files?.[0])}
                    className="block w-full text-sm text-zinc-300 file:mr-3 file:min-h-[44px] file:rounded-xl file:border-0 file:bg-white/10 file:px-4 file:text-sm file:font-semibold file:text-white"
                  />
                </Field>

                {hasPhoto && (
                  <>
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Photo filter</p>
                      <div className="flex flex-wrap gap-2">
                        {FILTERS.map(([k, label]) => (
                          <button key={label} type="button" className={chipCls(look.flt === k)} onClick={() => setLook((l) => ({ ...l, flt: k }))}>
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {(
                      [
                        ['bri', 'Brightness', 40, 160],
                        ['shade', 'Shade', 0, 100],
                        ['blur', 'Blur', 0, 20],
                      ] as const
                    ).map(([k, label, min, max]) => (
                      <Field key={k} label={label}>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          value={look[k]}
                          onChange={(e) => setLook((l) => ({ ...l, [k]: Number(e.target.value) }))}
                          className="h-8 w-full accent-orange-500"
                        />
                      </Field>
                    ))}
                  </>
                )}

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Accent color</p>
                  <div className="flex gap-1">
                    {ACCENTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Accent ${c}`}
                        aria-pressed={look.acc === c}
                        onClick={() => setLook((l) => ({ ...l, acc: c }))}
                        className="flex h-11 w-11 touch-manipulation items-center justify-center"
                      >
                        <span
                          className={`h-8 w-8 rounded-full border border-white/30 ${look.acc === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#060608]' : ''}`}
                          style={{ background: c }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Text color</p>
                  <div className="flex gap-1">
                    {TEXT_COLORS.map((c) => (
                      <button
                        key={c || 'default'}
                        type="button"
                        aria-label={`Text color ${c || 'default'}`}
                        aria-pressed={(look.col ?? '') === c}
                        onClick={() => setLook((l) => ({ ...l, col: c || null }))}
                        className="flex h-11 w-11 touch-manipulation items-center justify-center"
                      >
                        <span
                          className={`h-8 w-8 rounded-full border border-white/30 ${(look.col ?? '') === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#060608]' : ''}`}
                          style={{ background: c || 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Text font</p>
                  <div className="flex flex-wrap gap-2">
                    {FONTS.map(([k, label]) => (
                      <button key={label} type="button" className={chipCls(look.ff === k)} onClick={() => setLook((l) => ({ ...l, ff: k }))}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </details>

            {/* Edit stats */}
            <details className="mb-6 mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <summary className="flex min-h-[32px] cursor-pointer list-none items-center justify-between text-sm font-semibold">
                Edit stats
                <ChevronDown className="h-4 w-4 text-zinc-400" />
              </summary>
              <div className="mt-3 space-y-3">
                <div>
                  <button
                    type="button"
                    onClick={() => setShowRunPicker((v) => !v)}
                    className="flex min-h-[48px] w-full touch-manipulation items-center justify-between rounded-xl border border-white/10 bg-white/[0.05] px-3 text-left text-sm"
                  >
                    <span className="truncate">
                      {run.title} <span className="text-zinc-400">· {new Date(run.createdAt).toLocaleDateString()}</span>
                    </span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-zinc-400 transition ${showRunPicker ? 'rotate-180' : ''}`} />
                  </button>
                  {showRunPicker && (
                    <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.03] p-1.5">
                      {runs.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setRunId(r.id);
                            setShowRunPicker(false);
                          }}
                          className={`flex min-h-[44px] w-full touch-manipulation items-center justify-between rounded-lg px-3 text-left text-sm ${r.id === run.id ? 'bg-white/10' : ''}`}
                        >
                          <span className="truncate">{r.title}</span>
                          <span className="ml-3 shrink-0 font-mono text-xs text-zinc-400">{(r.distanceMeters / 1000).toFixed(2)} km</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <Field label="Activity title">
                  <input className={inputCls} value={inputs.title} onChange={(e) => set('title', e.target.value)} />
                </Field>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Distance">
                    <input className={inputCls} type="number" step="0.01" inputMode="decimal" value={inputs.dist} onChange={(e) => set('dist', e.target.value)} />
                  </Field>
                  <Field label="Unit">
                    <select className={inputCls} value={inputs.unit} onChange={(e) => set('unit', e.target.value as 'km' | 'mi')}>
                      <option value="km">km</option>
                      <option value="mi">mi</option>
                    </select>
                  </Field>
                  <Field label="Time (mm:ss)">
                    <input className={inputCls} value={inputs.time} onChange={(e) => set('time', e.target.value)} />
                  </Field>
                  <Field label="Date">
                    <input className={inputCls} type="date" value={inputs.date} onChange={(e) => set('date', e.target.value)} />
                  </Field>
                  <Field label="Elevation">
                    <input className={inputCls} type="number" inputMode="numeric" value={inputs.elev} onChange={(e) => set('elev', e.target.value)} />
                  </Field>
                  <Field label="Avg HR">
                    <input className={inputCls} type="number" inputMode="numeric" value={inputs.hr} onChange={(e) => set('hr', e.target.value)} />
                  </Field>
                  <Field label="Calories">
                    <input className={inputCls} type="number" inputMode="numeric" value={inputs.cal} onChange={(e) => set('cal', e.target.value)} />
                  </Field>
                  <Field label="Start time">
                    <input className={inputCls} type="time" value={inputs.st} onChange={(e) => set('st', e.target.value)} />
                  </Field>
                </div>
                <Field label="Location (City, Region)">
                  <input className={inputCls} value={inputs.loc} placeholder="Raipur, Chhattisgarh" onChange={(e) => set('loc', e.target.value)} />
                </Field>
                <Field label="Kit (one item per line)">
                  <textarea className={`${inputCls} py-2`} rows={3} value={inputs.kit} onChange={(e) => set('kit', e.target.value)} />
                </Field>
                <Field label="Notes">
                  <input className={inputCls} value={inputs.notes} placeholder="add notes here" onChange={(e) => set('notes', e.target.value)} />
                </Field>
                <Field label="Quote">
                  <input className={inputCls} value={inputs.quote} onChange={(e) => set('quote', e.target.value)} />
                </Field>
                <div className="grid grid-cols-[1fr_auto] items-end gap-2.5">
                  <Field label="Quote author">
                    <input className={inputCls} value={inputs.qa} onChange={(e) => set('qa', e.target.value)} />
                  </Field>
                  <button type="button" onClick={nextQuote} className="min-h-[44px] touch-manipulation rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-semibold">
                    Next quote
                  </button>
                </div>
                <p className="pt-1 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Totals stickers</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Period">
                    <input className={inputCls} value={inputs.tp} onChange={(e) => set('tp', e.target.value)} />
                  </Field>
                  <Field label="Distance">
                    <input className={inputCls} inputMode="decimal" value={inputs.td} onChange={(e) => set('td', e.target.value)} />
                  </Field>
                  <Field label="Runs">
                    <input className={inputCls} inputMode="numeric" value={inputs.tr} onChange={(e) => set('tr', e.target.value)} />
                  </Field>
                  <Field label="Total time">
                    <input className={inputCls} value={inputs.tt} onChange={(e) => set('tt', e.target.value)} />
                  </Field>
                  <Field label="Elevation">
                    <input className={inputCls} inputMode="numeric" value={inputs.te} onChange={(e) => set('te', e.target.value)} />
                  </Field>
                </div>
                <Field label="Week recap (Mon to Sun, comma separated)">
                  <input className={inputCls} value={inputs.rc} onChange={(e) => set('rc', e.target.value)} />
                </Field>
                <p className="text-xs text-zinc-400">Splits and the elevation chart are estimated from your average pace.</p>
              </div>
            </details>
          </div>
        </>
      )}

      {toast && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center px-6">
          <div className="glass-pill rounded-full px-4 py-2 text-xs font-medium text-white">{toast}</div>
        </div>
      )}
    </div>
  );
}
