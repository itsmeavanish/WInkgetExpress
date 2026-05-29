import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search, MapPin, Clock, IndianRupee, CheckCircle2, XCircle, Filter } from "lucide-react";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { trips } from "@/lib/mockData";

export const Route = createFileRoute("/_authenticated/trips")({
  head: () => ({ meta: [{ title: "Trips — DriveSmart Captain" }] }),
  component: Trips,
});

function Trips() {
  const [q, setQ] = useState("");
  const filtered = trips.filter((t) =>
    (t.from + t.to + t.id).toLowerCase().includes(q.toLowerCase())
  );

  const grouped = filtered.reduce<Record<string, typeof trips>>((acc, t) => {
    (acc[t.date] ||= []).push(t);
    return acc;
  }, {});

  return (
    <MobileShell>
      <TopBar title="Delivery Log" subtitle={`${trips.length} trips · last 7 days`} back={false} />

      <div className="px-5">
        <div className="flex items-center gap-2 bg-card rounded-2xl px-4 shadow-card">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search trips, locations, IDs"
            className="flex-1 bg-transparent py-3.5 outline-none text-sm"
          />
          <button className="h-8 w-8 grid place-items-center rounded-xl bg-soft-blue text-primary">
            <Filter className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
          {["All", "Completed", "Cancelled", "UPI", "Cash", "Wallet"].map((c, i) => (
            <button
              key={c}
              className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap ${
                i === 0 ? "gradient-hero text-white shadow-glow" : "bg-card border border-border text-muted-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {Object.entries(grouped).map(([date, list]) => (
          <div key={date} className="mt-5">
            <p className="text-xs font-semibold text-muted-foreground mb-2">{date}</p>
            <div className="space-y-3">
              {list.map((t) => (
                <div key={t.id} className="bg-card rounded-2xl p-4 shadow-card">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {t.status === "Completed" ? (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      ) : (
                        <XCircle className="h-4 w-4 text-destructive" />
                      )}
                      <span className="text-xs font-semibold">{t.id}</span>
                      <span className="text-[10px] text-muted-foreground">· {t.time}</span>
                    </div>
                    <p className={`text-base font-bold ${t.status === "Cancelled" ? "text-muted-foreground line-through" : "text-foreground"}`}>
                      ₹{t.amount}
                    </p>
                  </div>

                  <div className="mt-3 flex gap-3">
                    <div className="flex flex-col items-center pt-1.5">
                      <span className="h-2 w-2 rounded-full bg-primary" />
                      <span className="w-px flex-1 bg-border my-1" />
                      <span className="h-2 w-2 rounded-sm bg-accent" />
                    </div>
                    <div className="flex-1 space-y-2 min-w-0">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                        <p className="text-xs font-medium truncate">{t.from}</p>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                        <p className="text-xs font-medium truncate">{t.to}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {t.duration} min</span>
                    <span>{t.distance} km</span>
                    <span className="flex items-center gap-1"><IndianRupee className="h-3 w-3" /> {t.payment}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </MobileShell>
  );
}
