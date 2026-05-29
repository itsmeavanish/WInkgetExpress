import { createFileRoute } from "@tanstack/react-router";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { Target, Clock, Star, ThumbsDown } from "lucide-react";
import { captain } from "@/lib/mockData";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({ meta: [{ title: "Analytics — DriveSmart Captain" }] }),
  component: Analytics,
});

function Analytics() {
  return (
    <MobileShell>
      <TopBar title="Analytics" subtitle="Performance insights" />

      <div className="px-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Kpi Icon={Clock} label="Online hours" value="42h" sub="this week" tone="bg-soft-blue text-primary" />
          <Kpi Icon={Star} label="Rating" value={captain.rating.toFixed(2)} sub="last 50 trips" tone="bg-warning/15 text-warning" />
          <Kpi Icon={Target} label="Acceptance" value={`${captain.acceptanceRate}%`} sub="target 95%" tone="bg-success/15 text-success" />
          <Kpi Icon={ThumbsDown} label="Cancellation" value={`${captain.cancellationRate}%`} sub="great!" tone="bg-destructive/10 text-destructive" />
        </div>

        {/* Line chart */}
        <div className="bg-card rounded-3xl shadow-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Trip volume trend</p>
            <span className="text-[11px] text-muted-foreground">Last 7 days</span>
          </div>
          <svg viewBox="0 0 320 130" className="mt-4 w-full h-32">
            <defs>
              <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M 0 90 L 50 70 L 100 80 L 150 50 L 200 60 L 250 30 L 320 40 L 320 130 L 0 130 Z" fill="url(#area)" />
            <path d="M 0 90 L 50 70 L 100 80 L 150 50 L 200 60 L 250 30 L 320 40" stroke="#2563EB" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            {[[0,90],[50,70],[100,80],[150,50],[200,60],[250,30],[320,40]].map(([x,y],i) => (
              <circle key={i} cx={x} cy={y} r="3.5" fill="#fff" stroke="#2563EB" strokeWidth="2" />
            ))}
          </svg>
          <div className="flex justify-between text-[10px] text-muted-foreground mt-2">
            {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((d) => <span key={d}>{d}</span>)}
          </div>
        </div>

        {/* Heatmap */}
        <div className="bg-card rounded-3xl shadow-card p-5">
          <p className="text-sm font-semibold">Peak performance heatmap</p>
          <p className="text-[11px] text-muted-foreground">When you earn the most</p>
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {Array.from({ length: 7 * 6 }).map((_, i) => {
              const intensity = Math.random();
              const op = 0.15 + intensity * 0.75;
              return (
                <div
                  key={i}
                  className="aspect-square rounded-md"
                  style={{ backgroundColor: `oklch(0.557 0.214 261 / ${op.toFixed(2)})` }}
                />
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground mt-3">
            <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
          </div>
        </div>

        {/* Weekly target ring */}
        <div className="bg-card rounded-3xl shadow-card p-5 flex items-center gap-4">
          <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90">
            <circle cx="50" cy="50" r="42" stroke="oklch(0.93 0.035 248)" strokeWidth="10" fill="none" />
            <circle
              cx="50" cy="50" r="42" stroke="#2563EB" strokeWidth="10" fill="none"
              strokeDasharray={`${2 * Math.PI * 42}`} strokeDashoffset={`${2 * Math.PI * 42 * 0.3}`} strokeLinecap="round"
            />
          </svg>
          <div>
            <p className="text-xs text-muted-foreground">Weekly target</p>
            <p className="text-2xl font-bold">70%</p>
            <p className="text-[11px] text-muted-foreground">56 of 80 trips · 24 to go</p>
          </div>
        </div>

        {/* Area performance */}
        <div className="bg-card rounded-3xl shadow-card p-5">
          <p className="text-sm font-semibold mb-3">Top earning zones</p>
          {[
            { name: "Koramangala", value: 38 },
            { name: "Indiranagar", value: 28 },
            { name: "HSR Layout", value: 22 },
            { name: "MG Road", value: 12 },
          ].map((z) => (
            <div key={z.name} className="py-2">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium">{z.name}</span>
                <span className="text-muted-foreground">{z.value}%</span>
              </div>
              <div className="h-2 rounded-full bg-secondary overflow-hidden">
                <div className="h-full gradient-hero rounded-full" style={{ width: `${z.value * 2}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </MobileShell>
  );
}

function Kpi({ Icon, label, value, sub, tone }: any) {
  return (
    <div className="bg-card rounded-2xl p-4 shadow-card">
      <div className={`h-9 w-9 rounded-xl grid place-items-center ${tone}`}>
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">{label}</p>
      <p className="text-xl font-bold">{value}</p>
      <p className="text-[10px] text-muted-foreground">{sub}</p>
    </div>
  );
}
