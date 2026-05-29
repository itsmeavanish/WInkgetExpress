import { createFileRoute } from "@tanstack/react-router";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { wallet, transactions } from "@/lib/mockData";
import { ArrowUpRight, ArrowDownLeft, Banknote, Zap, Building2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({ meta: [{ title: "Wallet & Payouts — DriveSmart" }] }),
  component: WalletScreen,
});

function WalletScreen() {
  return (
    <MobileShell>
      <TopBar title="Wallet" subtitle="Earnings & payouts" />

      <div className="px-5">
        <div className="rounded-3xl gradient-primary text-white p-5 shadow-float relative overflow-hidden">
          <svg viewBox="0 0 300 100" className="absolute inset-0 h-full w-full opacity-15">
            <path d="M 0 80 Q 80 30 160 60 T 320 40" stroke="#38BDF8" strokeWidth="2" fill="none" />
            <path d="M 0 60 Q 100 20 200 50 T 320 30" stroke="#fff" strokeWidth="1.5" fill="none" />
          </svg>
          <div className="relative">
            <p className="text-xs opacity-80">Available balance</p>
            <p className="mt-1 text-4xl font-bold tracking-tight">₹{wallet.balance.toLocaleString("en-IN")}</p>
            <p className="text-[11px] opacity-80 mt-1">+ ₹{wallet.pendingPayout.toLocaleString("en-IN")} pending payout</p>

            <div className="mt-5 flex gap-2">
              <button className="flex-1 bg-white text-primary rounded-2xl py-3 font-semibold text-sm flex items-center justify-center gap-1.5 shadow-glow">
                <Zap className="h-4 w-4" /> Instant Cashout
              </button>
              <button className="px-4 rounded-2xl bg-white/15 text-white text-sm font-semibold">
                History
              </button>
            </div>
          </div>
        </div>

        {/* Breakdown */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <BD label="Today" value="₹1,840" tone="text-primary" />
          <BD label="This week" value="₹14,000" tone="text-success" />
          <BD label="Pending" value="₹1,840" tone="text-warning" />
        </div>

        {/* Bank */}
        <div className="mt-5 bg-card rounded-3xl shadow-card p-4 flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-soft-blue text-primary grid place-items-center">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold">HDFC Bank •••• 4421</p>
            <p className="text-[11px] text-muted-foreground">Default payout account</p>
          </div>
          <button className="text-xs font-semibold text-primary">Change</button>
        </div>

        {/* Transactions */}
        <div className="mt-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold">Recent transactions</p>
            <button className="text-[11px] font-semibold text-primary">See all</button>
          </div>
          <div className="bg-card rounded-3xl shadow-card divide-y divide-border">
            {transactions.map((t) => (
              <div key={t.id} className="p-4 flex items-center gap-3">
                <div className={`h-10 w-10 rounded-xl grid place-items-center ${
                  t.type === "in" ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"
                }`}>
                  {t.type === "in" ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{t.title}</p>
                  <p className="text-[11px] text-muted-foreground">{t.time}</p>
                </div>
                <p className={`text-sm font-bold ${t.type === "in" ? "text-success" : "text-foreground"}`}>
                  {t.amount > 0 ? "+" : ""}₹{Math.abs(t.amount).toLocaleString("en-IN")}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </MobileShell>
  );
}

function BD({ label, value, tone }: any) {
  return (
    <div className="bg-card rounded-2xl p-3 shadow-card">
      <Banknote className={`h-4 w-4 ${tone}`} />
      <p className="text-[10px] text-muted-foreground mt-1.5">{label}</p>
      <p className="text-sm font-bold">{value}</p>
    </div>
  );
}
