import { createFileRoute, Link } from "@tanstack/react-router";
import { MobileShell } from "@/components/layout/MobileShell";
import { TopBar } from "@/components/layout/TopBar";
import { Search, MessageCircle, Phone, ShieldAlert, Bot, Users, Mic, FileText, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/support")({
  head: () => ({ meta: [{ title: "Help & Support — DriveSmart" }] }),
  component: Support,
});

const faqs = [
  "How do I withdraw my earnings?",
  "When are weekly payouts processed?",
  "What if a customer cancels mid-trip?",
  "How to update my vehicle documents?",
];

function Support() {
  return (
    <MobileShell>
      <TopBar title="Help Center" subtitle="We're here 24/7" back={false} />

      <div className="px-5">
        <div className="rounded-3xl gradient-primary text-white p-5 relative overflow-hidden">
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
          <p className="text-xs opacity-90">Hi Avanish 👋</p>
          <h2 className="mt-1 text-xl font-bold leading-snug">How can we help you today?</h2>
          <div className="mt-4 flex items-center gap-2 bg-white rounded-2xl px-4">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input placeholder="Search for help" className="flex-1 bg-transparent py-3 outline-none text-sm text-foreground" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Tile Icon={MessageCircle} label="Chat" tone="bg-soft-blue text-primary" />
          <Tile Icon={Phone} label="Call" tone="bg-success/15 text-success" />
          <Tile Icon={ShieldAlert} label="SOS" tone="bg-destructive/15 text-destructive" />
        </div>

        <div className="mt-5 bg-card rounded-3xl shadow-card p-5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl gradient-sky text-white grid place-items-center">
            <Bot className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold">DriveSmart AI Assistant</p>
            <p className="text-[11px] text-muted-foreground">Get instant answers, 24/7</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>

        <div className="mt-5">
          <p className="text-sm font-semibold mb-3">Quick help</p>
          <div className="bg-card rounded-3xl shadow-card divide-y divide-border">
            {faqs.map((f) => (
              <button key={f} className="w-full text-left px-4 py-3.5 flex items-center justify-between text-sm">
                <span>{f}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <BigTile Icon={Users} label="Captain community" sub="Ask peers" />
          <BigTile Icon={Mic} label="Voice support" sub="Hands-free" />
          <BigTile Icon={ShieldAlert} label="Safety center" sub="Stay protected" />
          <BigTile Icon={FileText} label="Report issue" sub="Open a ticket" />
        </div>

        <div className="mt-5 bg-card rounded-3xl shadow-card p-5">
          <p className="text-xs text-muted-foreground">Your open tickets</p>
          <div className="mt-3 rounded-2xl bg-secondary p-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">#TK-5821 · Payout delay</p>
              <p className="text-[11px] text-muted-foreground">Updated 2h ago</p>
            </div>
            <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-warning/15 text-warning">In review</span>
          </div>
        </div>
      </div>
    </MobileShell>
  );
}

function Tile({ Icon, label, tone }: any) {
  return (
    <button className="bg-card rounded-2xl p-4 shadow-card flex flex-col items-center gap-2">
      <div className={`h-11 w-11 rounded-2xl grid place-items-center ${tone}`}>
        <Icon className="h-5 w-5" />
      </div>
      <span className="text-xs font-semibold">{label}</span>
    </button>
  );
}

function BigTile({ Icon, label, sub }: any) {
  return (
    <button className="bg-card rounded-2xl p-4 shadow-card text-left">
      <Icon className="h-5 w-5 text-primary" />
      <p className="mt-3 text-sm font-semibold">{label}</p>
      <p className="text-[11px] text-muted-foreground">{sub}</p>
    </button>
  );
}
