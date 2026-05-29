import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Bell, Wallet, MapPin, Flame, CloudSun, Fuel, Zap, ChevronRight, X } from "lucide-react";
import { MobileShell } from "@/components/layout/MobileShell";
import { MapCanvas } from "@/components/MapCanvas";
import { RadarPulse } from "@/components/RadarPulse";
import { captain, todayStats, wallet, hotspots, incomingRide } from "@/lib/mockData";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "Dashboard — DriveSmart Captain" }] }),
  component: Home,
});

function Home() {
  const [online, setOnline] = useState(false);
  const [showRide, setShowRide] = useState(false);

  return (
    <MobileShell>
      {/* Header */}
      <div className="gradient-primary text-white px-5 pt-12 pb-24 rounded-b-[2.5rem] relative overflow-hidden">
        <svg viewBox="0 0 400 200" className="absolute inset-0 h-full w-full opacity-15">
          <path d="M -10 80 Q 120 60 200 100 T 410 90" stroke="#38BDF8" strokeWidth="2" fill="none" strokeDasharray="4 6" />
          <path d="M -10 150 Q 140 130 240 170 T 410 150" stroke="#fff" strokeWidth="1.5" fill="none" strokeDasharray="4 6" />
        </svg>
        <div className="relative flex items-center justify-between">
          <Link to="/profile" className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-white/15 border border-white/30 grid place-items-center text-sm font-semibold">
              AK
            </div>
            <div>
              <p className="text-[11px] text-white/70 leading-none">Good Morning 👋</p>
              <p className="text-sm font-semibold mt-1">{captain.name}</p>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <span className={`text-[11px] px-3 py-1.5 rounded-full font-medium flex items-center gap-1.5 ${online ? "bg-success/20 text-white" : "bg-white/10 text-white/80"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${online ? "bg-success animate-online-glow" : "bg-white/50"}`} />
              {online ? "Online" : "Offline"}
            </span>
            <Link to="/notifications" className="relative h-10 w-10 grid place-items-center rounded-full bg-white/10">
              <Bell className="h-5 w-5" />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-accent" />
            </Link>
          </div>
        </div>

        {/* Wallet card */}
        <Link to="/wallet" className="relative mt-5 glass-dark rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-accent/20 grid place-items-center">
              <Wallet className="h-5 w-5 text-accent" />
            </div>
            <div>
              <p className="text-[11px] text-white/70">Wallet balance</p>
              <p className="text-lg font-bold">₹{wallet.balance.toLocaleString("en-IN")}</p>
            </div>
          </div>
          <span className="text-xs px-3 py-1.5 rounded-full bg-white text-primary font-semibold">Cashout</span>
        </Link>
      </div>

      {/* Hero earnings card */}
      <div className="-mt-16 mx-5 bg-card rounded-3xl shadow-float p-5 relative z-10">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Today's earnings</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">₹{todayStats.earnings.toLocaleString("en-IN")}</p>
          </div>
          <Link to="/earnings" className="text-xs text-primary font-semibold flex items-center gap-1">
            Details <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <Stat k={todayStats.rides} label="Rides" />
          <Stat k={`${todayStats.hours}h`} label="Online" />
          <Stat k={`₹${(todayStats.target - todayStats.earnings).toLocaleString("en-IN")}`} label="To target" />
        </div>
        <div className="mt-4">
          <div className="flex justify-between text-[11px] text-muted-foreground mb-1.5">
            <span>Daily target progress</span>
            <span className="font-semibold text-foreground">{todayStats.bonusProgress}%</span>
          </div>
          <div className="h-2 rounded-full bg-secondary overflow-hidden">
            <div className="h-full gradient-hero rounded-full" style={{ width: `${todayStats.bonusProgress}%` }} />
          </div>
        </div>
      </div>

      {/* GO ONLINE CTA */}
      <div className="px-5 mt-5">
        {!online ? (
          <button
            onClick={() => setOnline(true)}
            className="w-full gradient-hero text-white rounded-2xl py-5 font-bold text-lg shadow-glow animate-online-glow active:scale-[0.99]"
          >
            GO ONLINE
          </button>
        ) : (
          <div className="rounded-3xl overflow-hidden shadow-float bg-card">
            <div className="relative">
              <MapCanvas height={240} />
              <div className="absolute inset-0 grid place-items-center">
                <RadarPulse />
              </div>
            </div>
            <div className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Finding trips nearby…</p>
                <p className="text-xs text-muted-foreground mt-0.5">3 captains online in your area</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowRide(true)}
                  className="text-xs font-semibold px-3 py-2 rounded-full bg-soft-blue text-primary"
                >
                  Simulate
                </button>
                <button
                  onClick={() => setOnline(false)}
                  className="text-xs font-semibold px-3 py-2 rounded-full bg-secondary text-foreground"
                >
                  Go Offline
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick widgets */}
      <div className="px-5 mt-5 grid grid-cols-3 gap-3">
        <Widget Icon={Fuel} label="Petrol" value="₹104.8" tone="text-warning" />
        <Widget Icon={CloudSun} label="Weather" value="28°C" tone="text-accent" />
        <Widget Icon={Zap} label="Peak" value="1.6x" tone="text-primary" />
      </div>

      {/* Incentive banner */}
      <div className="px-5 mt-5">
        <div className="rounded-3xl gradient-sky text-white p-5 relative overflow-hidden">
          <div className="absolute -right-6 -bottom-6 h-32 w-32 rounded-full bg-white/15" />
          <p className="text-xs font-medium opacity-90">Weekly Incentive</p>
          <p className="mt-1 text-xl font-bold">Earn ₹3,000 bonus</p>
          <p className="text-xs opacity-90 mt-1">Complete 80 trips this week — 56/80 done</p>
          <div className="mt-3 h-1.5 rounded-full bg-white/25 overflow-hidden">
            <div className="h-full bg-white rounded-full" style={{ width: "70%" }} />
          </div>
        </div>
      </div>

      {/* Hotspots */}
      <div className="px-5 mt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Hotspots nearby</h2>
          <span className="text-xs text-muted-foreground">{captain.zone.split(" · ")[0]}</span>
        </div>
        <div className="mt-3 space-y-2">
          {hotspots.map((h) => (
            <div key={h.name} className="bg-card rounded-2xl p-3.5 shadow-card flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-soft-blue grid place-items-center text-primary">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{h.name}</p>
                  <p className="text-[11px] text-muted-foreground">{h.rides} active requests</p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1.5 rounded-full bg-warning/15 text-warning flex items-center gap-1">
                <Flame className="h-3 w-3" /> {h.surge}x
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Ride request modal */}
      {showRide && <RideRequestSheet onClose={() => setShowRide(false)} />}
    </MobileShell>
  );
}

function Stat({ k, label }: { k: string | number; label: string }) {
  return (
    <div className="rounded-2xl bg-secondary py-3">
      <p className="text-base font-bold">{k}</p>
      <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}

function Widget({ Icon, label, value, tone }: { Icon: any; label: string; value: string; tone: string }) {
  return (
    <div className="bg-card rounded-2xl p-3 shadow-card">
      <Icon className={`h-4 w-4 ${tone}`} />
      <p className="mt-2 text-[10px] text-muted-foreground">{label}</p>
      <p className="text-sm font-bold">{value}</p>
    </div>
  );
}

function RideRequestSheet({ onClose }: { onClose: () => void }) {
  const r = incomingRide;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 animate-fade-in">
      <div className="w-full max-w-[420px] bg-card rounded-t-[2.5rem] p-5 animate-slide-up shadow-float">
        <div className="flex items-center justify-between">
          <div className="h-1.5 w-12 rounded-full bg-border mx-auto" />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-warning/15 text-warning">
            🔥 Surge {r.surge}x
          </span>
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-full bg-secondary">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-soft-blue grid place-items-center text-primary font-semibold">AR</div>
            <div>
              <p className="text-sm font-semibold">{r.customer}</p>
              <p className="text-[11px] text-muted-foreground">★ {r.rating} · {r.payment}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground">Fare</p>
            <p className="text-2xl font-bold text-primary">₹{r.fare}</p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-secondary p-4">
          <div className="flex gap-3">
            <div className="flex flex-col items-center pt-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-primary" />
              <span className="w-px flex-1 bg-border my-1.5" />
              <span className="h-2.5 w-2.5 rounded-sm bg-accent" />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <p className="text-[10px] text-muted-foreground">Pickup</p>
                <p className="text-sm font-semibold">{r.pickup}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Drop</p>
                <p className="text-sm font-semibold">{r.drop}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <MiniStat k={`${r.distance} km`} label="Distance" />
          <MiniStat k={`${r.eta} min`} label="ETA" />
          <MiniStat k={r.type} label="Type" />
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button onClick={onClose} className="flex-1 py-4 rounded-2xl bg-secondary font-semibold text-sm">Decline</button>
          <button onClick={onClose} className="flex-[2] py-4 rounded-2xl gradient-hero text-white font-semibold shadow-glow">
            Accept · ₹{r.fare}
          </button>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ k, label }: { k: string; label: string }) {
  return (
    <div className="rounded-xl bg-secondary py-2.5">
      <p className="text-sm font-bold">{k}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
