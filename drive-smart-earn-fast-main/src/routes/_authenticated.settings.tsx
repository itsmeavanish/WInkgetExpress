import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { mockAuth } from "@/lib/mockAuth";
import { Moon, Globe, Shield, Bell, Navigation, Lock, ChevronRight, LogOut } from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — DriveSmart" }] }),
  component: Settings,
});

function Settings() {
  const router = useRouter();
  const [dark, setDark] = useState(false);
  const [notif, setNotif] = useState(true);

  const logout = () => {
    mockAuth.logout();
    router.navigate({ to: "/login" });
  };

  return (
    <MobileShell>
      <TopBar title="Settings" />

      <div className="px-5 space-y-4">
        <Group title="Preferences">
          <ToggleRow Icon={Moon} label="Dark mode" sub="Reduce eye strain at night" value={dark} onChange={setDark} />
          <ToggleRow Icon={Bell} label="Push notifications" sub="Ride alerts, bonuses" value={notif} onChange={setNotif} />
          <LinkRow Icon={Globe} label="Language" sub="English (India)" />
          <LinkRow Icon={Navigation} label="Navigation app" sub="Google Maps" />
        </Group>

        <Group title="Security">
          <LinkRow Icon={Lock} label="Change password" />
          <LinkRow Icon={Shield} label="Privacy & data" />
          <LinkRow Icon={Shield} label="Two-factor authentication" sub="Enabled" />
        </Group>

        <Group title="About">
          <LinkRow Icon={Shield} label="Terms of service" />
          <LinkRow Icon={Shield} label="Privacy policy" />
        </Group>

        <button onClick={logout} className="w-full bg-card border border-destructive/30 text-destructive rounded-2xl py-4 font-semibold flex items-center justify-center gap-2">
          <LogOut className="h-4 w-4" /> Log Out
        </button>
        <p className="text-center text-[10px] text-muted-foreground">v1.0.0 · Build 2026.05</p>
      </div>
    </MobileShell>
  );
}

function Group({ title, children }: any) {
  return (
    <div>
      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-2">{title}</p>
      <div className="bg-card rounded-3xl shadow-card divide-y divide-border overflow-hidden">{children}</div>
    </div>
  );
}

function ToggleRow({ Icon, label, sub, value, onChange }: any) {
  return (
    <div className="px-4 py-3.5 flex items-center gap-3">
      <div className="h-9 w-9 rounded-xl bg-soft-blue text-primary grid place-items-center"><Icon className="h-4 w-4" /></div>
      <div className="flex-1">
        <p className="text-sm font-semibold">{label}</p>
        {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
      </div>
      <button
        onClick={() => onChange(!value)}
        className={`h-6 w-11 rounded-full transition relative ${value ? "gradient-hero" : "bg-secondary"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${value ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

function LinkRow({ Icon, label, sub }: any) {
  return (
    <button className="w-full px-4 py-3.5 flex items-center gap-3 text-left">
      <div className="h-9 w-9 rounded-xl bg-soft-blue text-primary grid place-items-center"><Icon className="h-4 w-4" /></div>
      <div className="flex-1">
        <p className="text-sm font-semibold">{label}</p>
        {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </button>
  );
}
