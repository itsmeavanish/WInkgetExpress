import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export function TopBar({
  title,
  subtitle,
  action,
  back = true,
  variant = "light",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  back?: boolean;
  variant?: "light" | "dark";
}) {
  const router = useRouter();
  const text = variant === "dark" ? "text-white" : "text-foreground";
  const sub = variant === "dark" ? "text-white/70" : "text-muted-foreground";
  return (
    <div className={`flex items-center justify-between px-5 pt-5 pb-4 ${text}`}>
      <div className="flex items-center gap-3 min-w-0">
        {back && (
          <button
            onClick={() => router.history.back()}
            className={`h-10 w-10 grid place-items-center rounded-full ${variant === "dark" ? "bg-white/10" : "bg-white shadow-card"}`}
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight truncate">{title}</h1>
          {subtitle && <p className={`text-xs ${sub} truncate`}>{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export { Link };
