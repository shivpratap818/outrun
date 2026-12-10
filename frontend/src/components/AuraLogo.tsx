'use client';

interface AuraLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export function AuraLogo({ size = 'md' }: AuraLogoProps) {
  const dims =
    size === 'lg'
      ? 'h-14 w-14'
      : size === 'sm'
      ? 'h-8 w-8'
      : 'h-11 w-11';

  return (
    <div className={`relative inline-flex items-center justify-center ${dims}`}>
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-gradient-to-tr from-indigo-500 via-cyan-400 to-pink-500 opacity-75 blur-md animate-aura-pulse"
      />
      <span
        aria-hidden="true"
        className="relative flex h-full w-full items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 via-cyan-400 to-pink-500 p-[2px]"
      >
        <span className="flex h-full w-full items-center justify-center rounded-full bg-[#08080c]">
          <span className="h-[42%] w-[42%] rounded-full bg-gradient-to-tr from-cyan-400 to-indigo-400 shadow-[0_0_16px_rgba(34,211,238,0.8)]" />
        </span>
      </span>
    </div>
  );
}
