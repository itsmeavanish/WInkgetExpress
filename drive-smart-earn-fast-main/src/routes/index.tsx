import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { mockAuth } from "@/lib/mockAuth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DriveSmart — Captain App" },
      { name: "description", content: "Drive smart. Earn faster. Premium captain & delivery partner app." },
    ],
  }),
  component: Splash,
});

function Splash() {
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => {
      router.navigate({ to: mockAuth.isAuthenticated() ? "/home" : "/login" });
    }, 1800);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <div className="min-h-screen w-full flex justify-center">
      <div className="relative w-full max-w-[420px] min-h-screen overflow-hidden gradient-primary text-white">
        {/* animated map lines */}
        <svg viewBox="0 0 400 800" className="absolute inset-0 h-full w-full opacity-30">
          <defs>
            <linearGradient id="line" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g stroke="url(#line)" strokeWidth="1.5" fill="none">
            <path d="M -50 200 Q 150 100 250 250 T 500 400" strokeDasharray="5 8" className="animate-dash" />
            <path d="M -50 400 Q 200 350 300 500 T 500 700" strokeDasharray="5 8" className="animate-dash" />
            <path d="M -50 600 Q 100 550 220 650 T 500 800" strokeDasharray="5 8" className="animate-dash" />
          </g>
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <div className="relative animate-fade-in">
            <div className="h-28 w-28 rounded-3xl glass-dark grid place-items-center shadow-glow animate-float">
              <svg viewBox="0 0 24 24" className="h-14 w-14 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 16l1.5-4.5A2 2 0 0 1 8.4 10h7.2a2 2 0 0 1 1.9 1.5L19 16" strokeLinecap="round" />
                <rect x="3" y="16" width="18" height="4" rx="2" />
                <circle cx="7" cy="20" r="1.4" fill="currentColor" />
                <circle cx="17" cy="20" r="1.4" fill="currentColor" />
              </svg>
            </div>
            <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-accent animate-online-glow" />
          </div>
          <h1 className="mt-8 text-4xl font-bold tracking-tight">DriveSmart</h1>
          <p className="mt-2 text-white/70 text-sm">Captain Partner</p>
          <p className="mt-8 text-lg font-medium text-white/90">Drive Smart. Earn Faster.</p>
        </div>

        <div className="absolute bottom-10 inset-x-0 flex justify-center">
          <div className="h-1.5 w-32 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-1/2 bg-white/80 rounded-full animate-[shimmer_1.6s_linear_infinite]" />
          </div>
        </div>
      </div>
    </div>
  );
}
