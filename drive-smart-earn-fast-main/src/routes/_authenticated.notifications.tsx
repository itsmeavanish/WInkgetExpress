import { createFileRoute } from "@tanstack/react-router";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { Gift, Bike, CreditCard, Zap, LifeBuoy } from "lucide-react";
import { notifications } from "@/lib/mockData";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications — DriveSmart" }] }),
  component: Notifs,
});

const iconMap: Record<string, any> = {
  bonus: Gift, ride: Bike, payment: CreditCard, peak: Zap, support: LifeBuoy,
};
const toneMap: Record<string, string> = {
  bonus: "bg-warning/15 text-warning",
  ride: "bg-soft-blue text-primary",
  payment: "bg-success/15 text-success",
  peak: "bg-accent/20 text-accent",
  support: "bg-secondary text-foreground",
};

function Notifs() {
  return (
    <MobileShell>
      <TopBar title="Notifications" subtitle={`${notifications.filter(n=>n.unread).length} unread`} />

      <div className="px-5">
        <div className="flex gap-2 mb-4">
          {["All", "Rides", "Bonus", "Payments"].map((c, i) => (
            <button
              key={c}
              className={`text-xs px-3 py-1.5 rounded-full ${
                i === 0 ? "gradient-hero text-white shadow-glow" : "bg-card border border-border text-muted-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="space-y-3">
          {notifications.map((n) => {
            const Icon = iconMap[n.category] || LifeBuoy;
            return (
              <div key={n.id} className={`bg-card rounded-2xl p-4 shadow-card flex gap-3 ${n.unread ? "ring-1 ring-primary/15" : ""}`}>
                <div className={`h-11 w-11 rounded-2xl grid place-items-center shrink-0 ${toneMap[n.category]}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold">{n.title}</p>
                    {n.unread && <span className="h-2 w-2 rounded-full bg-primary mt-2 shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>
                  <p className="text-[10px] text-muted-foreground mt-1.5">{n.time}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </MobileShell>
  );
}
