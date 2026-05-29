import { createFileRoute } from "@tanstack/react-router";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { documents, captain } from "@/lib/mockData";
import { CheckCircle2, Clock, AlertTriangle, Upload } from "lucide-react";

export const Route = createFileRoute("/_authenticated/vehicle")({
  head: () => ({ meta: [{ title: "Vehicle & Documents — DriveSmart" }] }),
  component: Vehicle,
});

function statusMeta(s: string) {
  if (s === "Approved") return { tone: "bg-success/15 text-success", Icon: CheckCircle2 };
  if (s === "Pending") return { tone: "bg-warning/15 text-warning", Icon: Clock };
  return { tone: "bg-destructive/15 text-destructive", Icon: AlertTriangle };
}

function Vehicle() {
  return (
    <MobileShell>
      <TopBar title="Vehicle & Documents" subtitle="Keep everything up to date" />

      <div className="px-5">
        <div className="rounded-3xl gradient-primary text-white p-5 relative overflow-hidden shadow-float">
          <div className="absolute -right-4 -bottom-4 opacity-20">
            <svg viewBox="0 0 120 80" className="h-32 w-44">
              <path d="M 10 60 L 30 30 L 80 30 L 100 60 Z" fill="#fff" />
              <circle cx="35" cy="65" r="10" fill="#fff" />
              <circle cx="85" cy="65" r="10" fill="#fff" />
            </svg>
          </div>
          <p className="text-xs opacity-80">{captain.vehicle.type}</p>
          <p className="text-xl font-bold mt-1">{captain.vehicle.model}</p>
          <p className="text-sm opacity-90 mt-0.5">{captain.vehicle.color}</p>
          <div className="mt-4 inline-flex px-3 py-1.5 rounded-full bg-white text-primary text-sm font-bold tracking-wider">
            {captain.vehicle.number}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Pill tone="bg-success/15 text-success" value={4} label="Approved" />
          <Pill tone="bg-warning/15 text-warning" value={1} label="Pending" />
          <Pill tone="bg-destructive/15 text-destructive" value={0} label="Expired" />
        </div>

        <div className="mt-5 space-y-3">
          {documents.map((d) => {
            const m = statusMeta(d.status);
            return (
              <div key={d.name} className="bg-card rounded-2xl p-4 shadow-card flex items-center gap-3">
                <div className={`h-11 w-11 rounded-2xl grid place-items-center ${m.tone}`}>
                  <m.Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{d.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {d.expiry !== "—" ? `Expires ${d.expiry}` : "No expiry"}
                  </p>
                </div>
                {d.status === "Pending" ? (
                  <button className="text-xs font-semibold px-3 py-1.5 rounded-full gradient-hero text-white shadow-glow flex items-center gap-1">
                    <Upload className="h-3 w-3" /> Upload
                  </button>
                ) : (
                  <span className={`text-[10px] font-semibold px-2 py-1 rounded-full ${m.tone}`}>{d.status}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </MobileShell>
  );
}

function Pill({ tone, value, label }: any) {
  return (
    <div className="bg-card rounded-2xl p-3 shadow-card text-center">
      <div className={`mx-auto h-8 w-8 rounded-xl grid place-items-center ${tone} text-sm font-bold`}>{value}</div>
      <p className="text-[11px] text-muted-foreground mt-1.5">{label}</p>
    </div>
  );
}
