export function BarChart({ data, highlight }: { data: { day: string; value: number }[]; highlight?: string }) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div className="flex items-end justify-between gap-2 h-40 px-1">
      {data.map((d) => {
        const h = Math.max(8, (d.value / max) * 100);
        const isMax = d.day === (highlight ?? data.reduce((a, b) => (a.value > b.value ? a : b)).day);
        return (
          <div key={d.day} className="flex-1 flex flex-col items-center gap-2">
            <div className="w-full flex justify-center relative h-full items-end">
              {isMax && (
                <span className="absolute -top-1 text-[10px] font-semibold text-primary">
                  ₹{d.value}
                </span>
              )}
              <div
                className={`w-7 rounded-t-xl origin-bottom animate-bar-grow ${
                  isMax ? "gradient-hero shadow-glow" : "bg-soft-blue"
                }`}
                style={{ height: `${h}%` }}
              />
            </div>
            <span className={`text-[11px] ${isMax ? "text-foreground font-semibold" : "text-muted-foreground"}`}>{d.day}</span>
          </div>
        );
      })}
    </div>
  );
}
