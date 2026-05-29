import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { mockAuth } from "@/lib/mockAuth";

export const Route = createFileRoute("/otp")({
  head: () => ({ meta: [{ title: "Verify OTP — DriveSmart" }] }),
  component: Otp,
});

function Otp() {
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(30);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const phone = mockAuth.getPendingPhone() ?? "+91 •••••";

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [seconds]);

  const update = (i: number, v: string) => {
    if (!/^\d?$/.test(v)) return;
    const next = [...digits];
    next[i] = v;
    setDigits(next);
    if (v && i < 5) refs.current[i + 1]?.focus();
    if (next.every((d) => d !== "")) submit(next.join(""));
  };

  const submit = (code: string) => {
    try {
      mockAuth.verifyOtp(code);
      router.navigate({ to: "/home" });
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="min-h-screen w-full flex justify-center bg-background">
      <div className="w-full max-w-[420px] min-h-screen px-6 pt-14">
        <button onClick={() => router.history.back()} className="text-sm text-muted-foreground">← Back</button>

        <div className="mt-8">
          <div className="h-16 w-16 rounded-2xl gradient-hero grid place-items-center shadow-glow">
            <svg viewBox="0 0 24 24" className="h-8 w-8 text-white" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <path d="m4 7 8 6 8-6" strokeLinecap="round" />
            </svg>
          </div>
          <h1 className="mt-6 text-3xl font-bold tracking-tight">Verify your number</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We've sent a 6-digit code to <span className="font-medium text-foreground">{phone}</span>
          </p>
        </div>

        <div className="mt-10 flex justify-between gap-2">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el; }}
              inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={(e) => update(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
              }}
              className={`h-14 w-12 text-center text-xl font-bold rounded-2xl border-2 outline-none transition ${
                d ? "border-primary bg-soft-blue text-primary" : "border-border bg-card"
              } focus:border-primary focus:ring-4 focus:ring-primary/15`}
            />
          ))}
        </div>

        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

        <p className="mt-4 text-xs text-muted-foreground">Demo OTP: <span className="font-semibold text-foreground">123456</span></p>

        <button
          onClick={() => submit(digits.join(""))}
          className="mt-8 w-full gradient-hero text-white rounded-2xl py-4 font-semibold shadow-glow"
        >
          Verify & Continue
        </button>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Didn't receive code?{" "}
          {seconds > 0 ? (
            <span>Resend in <span className="font-semibold text-foreground">0:{seconds.toString().padStart(2, "0")}</span></span>
          ) : (
            <button onClick={() => setSeconds(30)} className="text-primary font-semibold">Resend OTP</button>
          )}
        </p>
      </div>
    </div>
  );
}
