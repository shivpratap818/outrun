'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, Mail, Sparkles, User } from 'lucide-react';
import { AuraLogo } from '@/components/AuraLogo';
import {
  fetchCurrentUser,
  getStoredToken,
  loginUser,
  registerUser,
  setStoredToken,
} from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    fetchCurrentUser()
      .then(() => router.replace('/track'))
      .catch(() => {});
  }, [router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result =
        mode === 'login'
          ? await loginUser(email, password)
          : await registerUser(name, email, password);

      setStoredToken(result.token);
      router.push('/track');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  function fillDemoCredentials() {
    setMode('login');
    setEmail('runner@shareaura.app');
    setPassword('aura1234');
    setError(null);
  }

  return (
    <main className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-obsidian px-4 safe-top safe-bottom">
      {/* Ambient Share Aura OLED gradient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 h-[380px] w-[380px] -translate-x-1/2 rounded-full bg-indigo-600/25 blur-[130px] animate-aura-float"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 -left-20 h-[320px] w-[320px] rounded-full bg-cyan-500/20 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-90px] top-1/3 h-[260px] w-[260px] rounded-full bg-pink-500/15 blur-[120px]"
      />

      <div className="relative z-10 my-auto w-full max-w-[400px] py-4">
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <AuraLogo size="lg" />
          <span className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium tracking-[0.2em] text-cyan-300 uppercase">
            <Sparkles className="h-3 w-3" />
            Aura Movement
          </span>
          <h1 className="mt-2.5 text-[28px] font-bold leading-tight tracking-tight aura-text-gradient">
            Capture Your Run Aura
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Track live GPS routes on OpenFreeMap on your phone.
          </p>
        </div>

        {/* Frosted Glass Auth Card */}
        <section className="glass-panel rounded-[28px] p-5 sm:p-6">
          {/* Segmented Mode Switcher */}
          <div className="mb-5 grid grid-cols-2 rounded-2xl border border-white/10 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`min-h-[40px] touch-manipulation select-none rounded-xl py-2 text-xs font-semibold tracking-wide transition-all active:scale-[0.98] ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-indigo-500/90 to-cyan-500/90 text-white shadow-lg shadow-indigo-500/20'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`min-h-[40px] touch-manipulation select-none rounded-xl py-2 text-xs font-semibold tracking-wide transition-all active:scale-[0.98] ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-indigo-500/90 to-cyan-500/90 text-white shadow-lg shadow-indigo-500/20'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Runner Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Sen"
                    className="min-h-[48px] w-full rounded-2xl border border-white/10 bg-white/[0.04] py-3 pl-10 pr-4 text-base text-white placeholder-zinc-500 outline-none transition focus:border-cyan-400/70 focus:bg-white/[0.07] focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="email"
                  required
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="email"
                  enterKeyHint="next"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="runner@shareaura.app"
                  className="min-h-[48px] w-full rounded-2xl border border-white/10 bg-white/[0.04] py-3 pl-10 pr-4 text-base text-white placeholder-zinc-500 outline-none transition focus:border-cyan-400/70 focus:bg-white/[0.07] focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  enterKeyHint="go"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-2xl border border-white/10 bg-white/[0.04] py-3 pl-10 pr-4 text-base text-white placeholder-zinc-500 outline-none transition focus:border-cyan-400/70 focus:bg-white/[0.07] focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="group relative flex min-h-[50px] w-full touch-manipulation select-none items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 py-3.5 text-sm font-semibold text-white shadow-[0_10px_35px_rgba(99,102,241,0.38)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {loading
                  ? 'Authenticating...'
                  : mode === 'login'
                  ? 'Enter Tracking Studio'
                  : 'Create Runner Profile'}
              </span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </form>

          <div className="mt-4 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={fillDemoCredentials}
              className="flex min-h-[48px] w-full touch-manipulation select-none items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-left text-xs transition hover:border-cyan-400/40 hover:bg-white/[0.06] active:scale-[0.98]"
            >
              <div>
                <p className="font-medium text-zinc-200">Quick Demo Runner</p>
                <p className="text-[11px] text-zinc-400">runner@shareaura.app · aura1234</p>
              </div>
              <span className="rounded-full bg-cyan-500/15 px-3 py-1 text-[11px] font-semibold text-cyan-300">
                Fill
              </span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
