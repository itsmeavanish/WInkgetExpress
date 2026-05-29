import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { TrendingUp, ArrowDownRight, ArrowUpRight, Gift, Fuel, Wallet } from "lucide-react";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { BarChart } from "@/components/BarChart";
import { weeklyEarnings, earningsBreakdown } from "@/lib/mockData";

export const Route = createFileRoute("/_authenticated/earnings")({
  head: () => ({ meta: [{ title: "Earnings — DriveSmart Captain" }] }),
  component: Earnings,
});

const tabs = ["Today", "Week", "Month", "Year"] as const;

function Earnings() {
  const [tab, setTab] = useState<typeof tabs[number]>("Week");
  const total = weeklyEarnings.reduce((a, b) => a + b.value, 0);

  return (
    <MobileShell>
      <TopBar title="Earnings" subtitle="Insights & payouts" back={false} />

      <div className="px-5">
        <div className="rounded-3xl gradient-primary text-white p-5 shadow-float relative overflow-hidden">
          <svg viewBox="0 0 300 100" className="absolute -right-6 -top-2 h-28 w-44 opacity-20">
            <path d="M 0 70 Q 60 20 120 50 T 300 30" stroke="#38BDF8" strokeWidth="2" fill="none" />
          </svg>
          <p className="text-xs opacity-80">Total earnings · {tab}</p>
          <p className="mt-1 text-4xl font-bold tracking-tight">₹{total.toLocaleString("en-IN")}</p>
          <div className="mt-3 flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1 text-success">
              <TrendingUp className="h-3.5 w-3.5" /> +18.2% vs last week
            </span>
            <span className="opacity-70">· 132 trips</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 bg-secondary rounded-full p-1 text-xs font-medium">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`py-2 rounded-full transition ${tab === t ? "bg-card shadow-card text-foreground" : "text-muted-foreground"}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="mt-5 bg-card rounded-3xl shadow-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Daily earnings</p>
            <span className="text-[11px] text-muted-foreground">Avg ₹{Math.round(total / 7).toLocaleString("en-IN")}/day</span>
          </div>
          <div className="mt-4">
            <BarChart data={weeklyEarnings} />
          </div>
        </div>

        <div className="mt-5">
          <p className="text-sm font-semibold mb-3">Breakdown</p>
          <div className="grid grid-cols-2 gap-3">
            <Card Icon={Wallet} label="Base earnings" amount={earningsBreakdown.base} tone="text-primary" />
            <Card Icon={Gift} label="Bonuses" amount={earningsBreakdown.bonuses} tone="text-success" />
            <Card Icon={ArrowUpRight} label="Incentives" amount={earningsBreakdown.incentives} tone="text-accent" />
            <Card Icon={Fuel} label="Fuel expenses" amount={earningsBreakdown.fuel} tone="text-warning" />
          </div>
          <div className="mt-3 rounded-3xl gradient-sky text-white p-5 flex items-center justify-between">
            <div>
              <p className="text-xs opacity-90">Net income</p>
              <p className="text-2xl font-bold">₹{earningsBreakdown.net.toLocaleString("en-IN")}</p>
            </div>
            <ArrowDownRight className="h-8 w-8 opacity-80" />
          </div>
        </div>
      </div>
    </MobileShell>
  );
}

function Card({ Icon, label, amount, tone }: { Icon: any; label: string; amount: number; tone: string }) {
  const neg = amount < 0;
  return (
    <div className="bg-card rounded-2xl p-4 shadow-card">
      <Icon className={`h-4 w-4 ${tone}`} />
      <p className="mt-2 text-[11px] text-muted-foreground">{label}</p>
      <p className={`text-lg font-bold ${neg ? "text-warning" : "text-foreground"}`}>
        {neg ? "-" : ""}₹{Math.abs(amount).toLocaleString("en-IN")}
      </p>
    </div>
  );
}
