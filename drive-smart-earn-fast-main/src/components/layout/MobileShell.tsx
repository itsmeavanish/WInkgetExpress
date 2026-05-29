import type { ReactNode } from "react";

export function MobileShell({
  children,
  bg = "bg-background",
  pad = true,
}: {
  children: ReactNode;
  bg?: string;
  pad?: boolean;
}) {
  return (
    <div className="min-h-screen w-full flex justify-center bg-[oklch(0.96_0.013_250)]">
      <div
        className={`relative w-full max-w-[420px] min-h-screen overflow-hidden ${bg} ${pad ? "pb-28" : ""}`}
      >
        {children}
      </div>
    </div>
  );
}
