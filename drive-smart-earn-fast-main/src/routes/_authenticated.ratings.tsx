import { createFileRoute } from "@tanstack/react-router";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { captain, reviews } from "@/lib/mockData";
import { Star, Trophy } from "lucide-react";

export const Route = createFileRoute("/_authenticated/ratings")({
  head: () => ({ meta: [{ title: "Ratings & Rewards — DriveSmart" }] }),
  component: Ratings,
});

const dist = [
  { stars: 5, pct: 86 },
  { stars: 4, pct: 10 },
  { stars: 3, pct: 3 },
  { stars: 2, pct: 1 },
  { stars: 1, pct: 0 },
];

function Ratings() {
  return (
    <MobileShell>
      <TopBar title="Ratings & Rewards" subtitle="Customer feedback" />

      <div className="px-5">
        <div className="rounded-3xl gradient-primary text-white p-5 flex items-center gap-5 shadow-float">
          <div>
            <p className="text-5xl font-bold tracking-tight">{captain.rating.toFixed(2)}</p>
            <div className="flex gap-0.5 mt-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="h-4 w-4 fill-warning text-warning" />
              ))}
            </div>
            <p className="text-[11px] opacity-80 mt-1">Based on last 500 trips</p>
          </div>
          <div className="flex-1 space-y-1.5">
            {dist.map((d) => (
              <div key={d.stars} className="flex items-center gap-2 text-[11px]">
                <span className="w-3">{d.stars}</span>
                <Star className="h-3 w-3 fill-white text-white" />
                <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
                  <div className="h-full bg-accent rounded-full" style={{ width: `${d.pct}%` }} />
                </div>
                <span className="w-8 text-right opacity-80">{d.pct}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Rewards progress */}
        <div className="mt-5 bg-card rounded-3xl shadow-card p-5">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-warning grid place-items-center text-white">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold">Gold Captain</p>
              <p className="text-[11px] text-muted-foreground">Next: Platinum · 240 trips to go</p>
            </div>
            <span className="text-xs font-bold text-warning">Lv. 3</span>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 text-[10px] text-center">
            {["Bronze", "Silver", "Gold", "Platinum"].map((t, i) => (
              <div key={t} className={`rounded-xl py-2 ${i <= 2 ? "gradient-hero text-white" : "bg-secondary text-muted-foreground"}`}>
                {t}
              </div>
            ))}
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="text-muted-foreground">Progress to Platinum</span>
              <span className="font-semibold">760 / 1000</span>
            </div>
            <div className="h-2 rounded-full bg-secondary overflow-hidden">
              <div className="h-full gradient-hero" style={{ width: "76%" }} />
            </div>
          </div>
        </div>

        {/* Recent reviews */}
        <div className="mt-5">
          <p className="text-sm font-semibold mb-3">Recent reviews</p>
          <div className="space-y-3">
            {reviews.map((r) => (
              <div key={r.name} className="bg-card rounded-2xl p-4 shadow-card">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-soft-blue text-primary grid place-items-center text-xs font-semibold">
                      {r.name.split(" ").map(p => p[0]).join("")}
                    </div>
                    <p className="text-sm font-semibold">{r.name}</p>
                  </div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: r.stars }).map((_, i) => (
                      <Star key={i} className="h-3 w-3 fill-warning text-warning" />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">"{r.text}"</p>
                <p className="text-[10px] text-muted-foreground mt-1.5">{r.time}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </MobileShell>
  );
}
