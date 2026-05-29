export function MapCanvas({ className = "", showRoute = true, height = 220 }: { className?: string; showRoute?: boolean; height?: number }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl ${className}`} style={{ height }}>
      <svg viewBox="0 0 400 260" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="mapBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0B1530" />
            <stop offset="100%" stopColor="#152449" />
          </linearGradient>
          <radialGradient id="glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="260" fill="url(#mapBg)" />
        {/* grid streets */}
        <g stroke="#1E2D55" strokeWidth="1">
          {Array.from({ length: 10 }).map((_, i) => (
            <line key={`v${i}`} x1={i * 45} y1="0" x2={i * 45 - 60} y2="260" />
          ))}
          {Array.from({ length: 8 }).map((_, i) => (
            <line key={`h${i}`} x1="0" y1={i * 36} x2="400" y2={i * 36 + 8} />
          ))}
        </g>
        {/* major roads */}
        <g stroke="#2A3F75" strokeWidth="3" strokeLinecap="round">
          <path d="M -10 80 Q 120 60 200 100 T 410 90" fill="none" />
          <path d="M 60 -10 Q 100 120 160 160 T 220 270" fill="none" />
          <path d="M -10 200 Q 140 180 260 220 T 410 200" fill="none" />
        </g>
        {/* heat zones */}
        <circle cx="120" cy="90" r="55" fill="url(#glow)" opacity="0.55" />
        <circle cx="290" cy="180" r="65" fill="url(#glow)" opacity="0.4" />
        {showRoute && (
          <>
            <path
              d="M 70 200 Q 130 150 180 160 T 320 80"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="6 8"
              className="animate-dash"
            />
            <circle cx="70" cy="200" r="7" fill="#fff" stroke="#2563EB" strokeWidth="3" />
            <circle cx="320" cy="80" r="9" fill="#38BDF8">
              <animate attributeName="r" values="9;13;9" dur="1.8s" repeatCount="indefinite" />
            </circle>
          </>
        )}
      </svg>
    </div>
  );
}
