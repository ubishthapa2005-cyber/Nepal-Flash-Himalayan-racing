export function NepalRushLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3.5 select-none">
      {/* Custom stylized Himalayan twin-peak racing emblem */}
      <svg
        width={compact ? 38 : 54}
        height={compact ? 38 : 54}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M8 50L25 18L36 37L44 25L56 50H8Z"
          fill="#0f172a"
          stroke="#f59e0b"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M25 18L30.8 29L24.5 27L20.5 31L25 18Z" fill="#f8fafc" />
        <path d="M44 25L48.6 34.5L44 33L40.5 35.5L44 25Z" fill="#f8fafc" />
        <path
          d="M6 50C18 44 46 44 58 50"
          stroke="#dc2626"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M12 56C22 52 42 52 52 56"
          stroke="#38bdf8"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight text-white ${
            compact ? 'text-2xl' : 'text-4xl sm:text-5xl'
          }`}
        >
          NEPAL <span className="text-amber-400">RUSH</span>
        </span>
        {!compact && (
          <span className="text-xs font-medium tracking-[0.22em] text-amber-100/80 mt-1.5 uppercase">
            Himalayan Racing
          </span>
        )}
      </div>
    </div>
  );
}
