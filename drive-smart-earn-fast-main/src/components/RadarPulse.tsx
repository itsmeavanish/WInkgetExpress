export function RadarPulse() {
  return (
    <div className="relative h-44 w-44 grid place-items-center">
      <span className="absolute inset-0 rounded-full bg-primary/20 animate-radar" />
      <span className="absolute inset-0 rounded-full bg-primary/20 animate-radar" style={{ animationDelay: "0.7s" }} />
      <span className="absolute inset-0 rounded-full bg-primary/20 animate-radar" style={{ animationDelay: "1.4s" }} />
      <div className="relative h-20 w-20 rounded-full gradient-hero shadow-glow grid place-items-center text-white">
        <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3" strokeLinecap="round" />
          <circle cx="12" cy="12" r="3" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}
