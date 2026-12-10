# Aura Run — Next.js + Postgres + OpenFreeMap

A phone-first, Share Aura-inspired running tracker built with **Next.js (App Router, TypeScript, Tailwind CSS)**, **Next.js API routes + Neon Postgres**, and **OpenFreeMap** via **MapLibre GL JS**.

## Mobile-First Features Implemented
- **Installable PWA Shell**: `manifest.webmanifest`, custom `icon.svg`, `viewportFit: cover`, iOS/Android safe-area insets (`env(safe-area-inset-top/bottom)`), and `overscroll-none` touch handling.
- **Share Aura Dark OLED Login (`/login`)**:
  - 16px (`text-base`) inputs to prevent iOS Safari auto-zoom, mobile email/password keyboard hints, and 48px+ touch targets.
  - Real JWT (HS256) + `scrypt` authentication backed by Next.js API routes (`POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`).
  - One-click **Quick Demo Runner** (`runner@shareaura.app` / `aura1234`).
- **OpenFreeMap Phone Tracking Tab (`/track`)**:
  - Full-bleed MapLibre GL JS map using OpenFreeMap vector styles (`dark`, `fiord`, `liberty`, `positron`) with a thumb-friendly bottom-sheet style picker.
  - Defaults to **Live GPS** on mobile touchscreens (`pointer: coarse`) and **Demo Sim** on desktop, with Screen Wake Lock (`navigator.wakeLock`) keeping your phone display awake during an active run.
  - Thumb-zone **Recenter**, oversized **Start / Pause / Resume / Finish** buttons, persistent run saving (`POST /api/runs`, `GET /api/runs`), Recent Runs bottom drawer, and post-run Share Aura summary modal.

## Features
- Live GPS run tracking on an OpenFreeMap / MapLibre map, built for phones.
- **Territory**: the map is a grid of ~40 m tiles. Runs claim tiles along the route, closing a loop claims the inside, and crossing other runners steals their tiles. Leaderboard in the **Zones** tab.
- **Share templates**: 89 story-card templates (1080x1920) built from your run, with backgrounds, photo filters and fonts.

## Project layout
One Next.js app, one folder:
- `src/app` pages and UI, `src/components`, `src/lib` (client helpers and the template engine)
- `src/app/api/*` and `src/server/*` the API (auth, runs, territory) running as Next.js route handlers on Postgres

## Run locally
1. Create a free Postgres database at [neon.tech](https://neon.tech) and copy its connection string.
2. Create `.env.local` (see `.env.example`):
   ```
   DATABASE_URL=postgresql://...
   AUTH_SECRET=<random string>
   ```
3. Install and start:
   ```powershell
   npm install
   npm run dev
   ```
   Tables are created automatically on the first request, together with a demo runner (`runner@shareaura.app` / `aura1234`).

### Testing GPS on a phone
Browsers only allow location on **HTTPS** (or `localhost`). Options: `npm run dev:https` (self-signed certificate, accept the warning on the phone), an HTTPS tunnel such as Cloudflare Tunnel, or deploy to Vercel.

## Deploy to Vercel
1. Push this repo to GitHub.
2. In Vercel: **Add New Project**, import the repo and leave **Root Directory** empty (the app is at the repo root).
3. Add the database: **Storage -> Create -> Neon**, and connect it to the project (this sets `DATABASE_URL`).
4. Add an environment variable `AUTH_SECRET` with a long random value.
5. Deploy. Phone GPS works because Vercel serves HTTPS.
"# jp" 
