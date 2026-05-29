import { createFileRoute, useRouter, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Fingerprint, ChevronDown } from "lucide-react";
import { mockAuth } from "@/lib/mockAuth";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — DriveSmart Captain" }] }),
  component: Login,
});

function Login() {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [phone, setPhone] = useState("9876543210");
  const [password, setPassword] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    mockAuth.startLogin(`+91 ${phone}`);
    router.navigate({ to: "/otp" });
  };

  return (
    <div className="min-h-screen w-full flex justify-center">
      <div className="relative w-full max-w-[420px] min-h-screen bg-background">
        {/* hero */}
        <div className="gradient-primary text-white px-6 pt-12 pb-16 rounded-b-[2.5rem] relative overflow-hidden">
          <svg viewBox="0 0 400 200" className="absolute inset-0 h-full w-full opacity-20">
            <path d="M 0 120 Q 100 80 200 130 T 400 120" stroke="#38BDF8" strokeWidth="2" fill="none" strokeDasharray="4 6" />
            <path d="M 0 60 Q 120 30 220 80 T 400 60" stroke="#fff" strokeWidth="1.5" fill="none" strokeDasharray="4 6" />
          </svg>
          <div className="relative">
            <div className="h-14 w-14 rounded-2xl glass-dark grid place-items-center">
              <svg viewBox="0 0 24 24" className="h-7 w-7 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 16l1.5-4.5A2 2 0 0 1 8.4 10h7.2a2 2 0 0 1 1.9 1.5L19 16" />
                <rect x="3" y="16" width="18" height="4" rx="2" />
              </svg>
            </div>
            <h1 className="mt-6 text-3xl font-bold tracking-tight">Welcome back, Captain</h1>
            <p className="mt-2 text-white/75 text-sm">Sign in to start earning today.</p>
          </div>
        </div>

        <div className="-mt-10 mx-5 bg-card rounded-3xl shadow-float p-5 relative z-10">
          <div className="grid grid-cols-2 bg-secondary rounded-full p-1 text-sm font-medium">
            <button
              onClick={() => setTab("login")}
              className={`py-2 rounded-full transition ${tab === "login" ? "bg-card shadow-card text-foreground" : "text-muted-foreground"}`}
            >
              Sign In
            </button>
            <button
              onClick={() => setTab("register")}
              className={`py-2 rounded-full transition ${tab === "register" ? "bg-card shadow-card text-foreground" : "text-muted-foreground"}`}
            >
              Register
            </button>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Phone number</span>
              <div className="mt-1.5 flex items-center gap-2 rounded-2xl border border-border bg-background focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary transition">
                <button type="button" className="pl-4 pr-2 py-3.5 text-sm font-semibold flex items-center gap-1">
                  🇮🇳 +91 <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
                <div className="w-px h-6 bg-border" />
                <input
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="flex-1 bg-transparent py-3.5 pr-4 outline-none text-sm tracking-wide"
                  placeholder="98765 43210"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-border bg-background px-4 py-3.5 outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm"
                placeholder="••••••••"
              />
            </label>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-muted-foreground">
                <input type="checkbox" defaultChecked className="accent-[var(--primary)]" />
                Remember me
              </label>
              <button type="button" className="text-primary font-medium">Use OTP instead</button>
            </div>

            <button
              type="submit"
              className="w-full gradient-hero text-white rounded-2xl py-4 font-semibold shadow-glow active:scale-[0.99] transition"
            >
              {tab === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div className="flex items-center gap-3 my-5 text-[11px] text-muted-foreground">
            <div className="flex-1 h-px bg-border" /> OR CONTINUE WITH <div className="flex-1 h-px bg-border" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3 text-sm font-medium">
              <svg viewBox="0 0 24 24" className="h-4 w-4"><path fill="#EA4335" d="M12 11v3.2h5.3c-.2 1.4-1.7 4-5.3 4-3.2 0-5.8-2.6-5.8-5.9S8.8 6.4 12 6.4c1.8 0 3 .8 3.7 1.4l2.5-2.4C16.7 4 14.6 3 12 3 6.9 3 2.8 7.1 2.8 12.2S6.9 21.4 12 21.4c6.9 0 9.2-4.8 9.2-7.3 0-.5-.1-.9-.1-1.3H12z"/></svg>
              Google
            </button>
            <button className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3 text-sm font-medium">
              <Fingerprint className="h-4 w-4 text-primary" /> Face ID
            </button>
          </div>

          <p className="mt-5 text-[11px] text-center text-muted-foreground">
            By continuing you agree to our{" "}
            <Link to="/login" className="text-primary">Terms</Link> &{" "}
            <Link to="/login" className="text-primary">Privacy Policy</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
