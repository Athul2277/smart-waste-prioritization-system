interface BarChartProps {
  data: Record<string, number>;
  colorClass?: string;
}

/** A small, dependency-free horizontal bar chart. Deliberately avoids
 * pulling in a charting library for a handful of simple distributions --
 * keeps the bundle lean and the visuals match the rest of the design system. */
export default function BarChart({ data, colorClass = 'bg-emerald-400' }: BarChartProps) {
  const entries = Object.entries(data);
  const max = Math.max(1, ...entries.map(([, value]) => value));

  if (entries.length === 0) {
    return <p className="text-sm text-slate-500">No data yet.</p>;
  }

  return (
    <div className="space-y-3">
      {entries.map(([label, value]) => (
        <div key={label} className="space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{label}</span>
            <span className="font-medium text-slate-200">{value}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${colorClass}`}
              style={{ width: `${(value / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
