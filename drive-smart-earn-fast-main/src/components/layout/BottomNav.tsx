import { Link, useLocation } from "@tanstack/react-router";
import { Home, Wallet, ListChecks, LifeBuoy, User } from "lucide-react";

const items = [
  { to: "/home", label: "Home", Icon: Home },
  { to: "/earnings", label: "Earnings", Icon: Wallet },
  { to: "/trips", label: "Trips", Icon: ListChecks },
  { to: "/support", label: "Support", Icon: LifeBuoy },
  { to: "/profile", label: "Profile", Icon: User },
] as const;

export function BottomNav() {
  const loc = useLocation();
  return (
    <div className="fixed bottom-0 inset-x-0 z-30 flex justify-center pointer-events-none pb-4">
      <nav className="pointer-events-auto glass shadow-float rounded-full px-2 py-2 flex gap-1 w-[calc(100%-2rem)] max-w-[400px] justify-between">
        {items.map(({ to, label, Icon }) => {
          const active = loc.pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex-1 flex flex-col items-center gap-0.5 rounded-full py-2 transition-all ${
                active ? "gradient-hero text-white shadow-glow" : "text-muted-foreground"
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? "" : ""}`} />
              <span className="text-[10px] font-medium">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
