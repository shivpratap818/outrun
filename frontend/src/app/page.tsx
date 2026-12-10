'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuraLogo } from '@/components/AuraLogo';
import { fetchCurrentUser, getStoredToken } from '@/lib/api';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function checkSession() {
      const token = getStoredToken();
      if (!token) {
        router.replace('/login');
        return;
      }
      try {
        await fetchCurrentUser();
        if (active) router.replace('/track');
      } catch {
        if (active) router.replace('/login');
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-obsidian px-6">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-indigo-600/25 blur-[120px]" />
      <AuraLogo size="lg" />
      <p className="mt-5 text-xs font-medium tracking-[0.28em] text-zinc-400 uppercase">
        Loading Aura Run
      </p>
    </main>
  );
}
