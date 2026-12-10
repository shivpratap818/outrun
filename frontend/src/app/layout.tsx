import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Aura Run — Track & Share Your Movement',
  description:
    'Share Aura-inspired OLED dark running tracker powered by OpenFreeMap, Next.js, and Express.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Aura Run',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#060608',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        {/* Fonts used by the share-template canvas engine */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Anton&family=Caveat:wght@600&family=Instrument+Serif:ital@0;1&family=Inter:wght@200;600&family=Orbitron:wght@700&family=Space+Mono&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-obsidian font-sans text-white overscroll-none antialiased selection:bg-indigo-500/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
