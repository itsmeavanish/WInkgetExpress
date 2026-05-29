import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { captain } from "@/lib/mockData";
import { mockAuth } from "@/lib/mockAuth";
import { BadgeCheck, Trophy, FileText, Bike, Banknote, MapPin, Award, Gift, Star, Settings as SettingsIcon, LogOut, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — DriveSmart Captain" }] }),
  component: Profile,
});

function Profile() {
  const router = useRouter();
  const logout = () => {
    mockAuth.logout();
    router.navigate({ to: "/login" });
  };

  return (
    <MobileShell>
      {/* Header */}
      <div className="gradient-primary text-white px-5 pt-12 pb-20 relative overflow-hidden rounded-b-[2.5rem]">
        <svg viewBox="0 0 400 200" className="absolute inset-0 h-full w-full opacity-15">
          <path d="M -10 80 Q 120 60 200 100 T 410 90" stroke="#38BDF8" strokeWidth="2" fill="none" strokeDasharray="4 6" />
        </svg>
        <div className="relative flex items-center justify-between">
          <h1 className="text-lg font-semibold">My Profile</h1>
          <Link to="/settings" className="h-10 w-10 grid place-items-center rounded-full bg-white/10">
            <SettingsIcon className="h-5 w-5" />
          </Link>
        </div>
        <div className="relative mt-6 flex items-center gap-4">
          <div className="relative">
            <div className="h-20 w-20 rounded-2xl bg-white/15 border border-white/30 grid place-items-center text-2xl font-bold">
              AK
            </div>
            <div className="absolute -bottom-2 -right-2 h-7 w-7 rounded-full bg-warning grid place-items-center border-2 border-white">
              <Trophy className="h-3.5 w-3.5 text-white" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-xl font-bold">{captain.name}</p>
              <BadgeCheck className="h-4 w-4 text-accent" />
            </div>
            <p className="text-xs text-white/70">★ {captain.rating} · {captain.totalTrips.toLocaleString("en-IN")} trips</p>
            <div className="mt-2 flex gap-1.5">
              <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-warning text-white">GOLD</span>
              <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-success/30 text-white">VERIFIED</span>
            </div>
          </div>
        </div>
      </div>

      {/* Profile completion */}
      <div className="-mt-12 mx-5 bg-card rounded-3xl shadow-float p-5 relative z-10">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Profile completion</p>
            <p className="text-lg font-bold">{captain.completion}%</p>
          </div>
          <svg viewBox="0 0 100 100" className="h-14 w-14 -rotate-90">
            <circle cx="50" cy="50" r="42" stroke="oklch(0.93 0.035 248)" strokeWidth="10" fill="none" />
            <circle cx="50" cy="50" r="42" stroke="#2563EB" strokeWidth="10" fill="none"
              strokeDasharray={`${2 * Math.PI * 42}`} strokeDashoffset={`${2 * Math.PI * 42 * (1 - captain.completion / 100)}`} strokeLinecap="round" />
          </svg>
        </div>
        <p className="text-[11px] text-muted-foreground mt-1">Add bank details to reach 100%</p>
      </div>

      {/* Stats row */}
      <div className="px-5 mt-5 grid grid-cols-3 gap-3">
        <Mini label="Acceptance" value={`${captain.acceptanceRate}%`} />
        <Mini label="Trips" value={captain.totalTrips.toLocaleString("en-IN")} />
        <Mini label="Rating" value={captain.rating.toFixed(2)} />
      </div>

      {/* Achievements */}
      <div className="px-5 mt-5">
        <p className="text-sm font-semibold mb-3">Achievements</p>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {[
            { name: "1000+ trips", Icon: Trophy, tone: "bg-warning" },
            { name: "5-Star Pro", Icon: Star, tone: "bg-primary" },
            { name: "Top Earner", Icon: Award, tone: "bg-success" },
            { name: "Loyal Partner", Icon: Gift, tone: "bg-accent" },
          ].map((b) => (
            <div key={b.name} className="shrink-0 w-24 bg-card rounded-2xl shadow-card p-3 text-center">
              <div className={`mx-auto h-12 w-12 rounded-2xl ${b.tone} text-white grid place-items-center`}>
                <b.Icon className="h-5 w-5" />
              </div>
              <p className="text-[11px] font-semibold mt-2">{b.name}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Sections */}
      <div className="px-5 mt-5 space-y-3">
        <Row to="/vehicle" Icon={Bike} label="Vehicle & Documents" sub={captain.vehicle.number} />
        <Row to="/wallet" Icon={Banknote} label="Bank & Payouts" sub="HDFC •••• 4421" />
        <Row to="/ratings" Icon={Star} label="Ratings & Rewards" sub={`★ ${captain.rating} · Gold tier`} />
        <Row to="/analytics" Icon={Award} label="Analytics" sub="View performance" />
        <Row to="/profile" Icon={MapPin} label="Preferred zones" sub={captain.zone} />
        <Row to="/profile" Icon={FileText} label="Personal details" sub={captain.email} />
        <Row to="/settings" Icon={SettingsIcon} label="Settings" sub="App preferences" />
      </div>

      <div className="px-5 mt-5">
        <button onClick={logout} className="w-full bg-card border border-destructive/30 text-destructive rounded-2xl py-4 font-semibold flex items-center justify-center gap-2">
          <LogOut className="h-4 w-4" /> Log Out
        </button>
        <p className="text-center text-[10px] text-muted-foreground mt-3">DriveSmart Captain v1.0.0</p>
      </div>
    </MobileShell>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card rounded-2xl p-3 shadow-card text-center">
      <p className="text-base font-bold">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

function Row({ to, Icon, label, sub }: any) {
  return (
    <Link to={to} className="bg-card rounded-2xl p-3.5 shadow-card flex items-center gap-3">
      <div className="h-10 w-10 rounded-xl bg-soft-blue text-primary grid place-items-center">
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-[11px] text-muted-foreground truncate">{sub}</p>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}
