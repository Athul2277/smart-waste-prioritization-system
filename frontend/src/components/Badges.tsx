const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  in_progress: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  resolved: 'Resolved',
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.pending;
  const label = STATUS_LABELS[status] ?? status;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${style}`}>
      {label}
    </span>
  );
}

const PRIORITY_STYLES: Record<string, string> = {
  Low: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  Medium: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  High: 'bg-orange-500/15 text-orange-300 border-orange-400/30',
  'Very High': 'bg-rose-500/15 text-rose-300 border-rose-400/30',
};

export function PriorityBadge({ level }: { level?: string | null }) {
  const key = level ?? 'Low';
  const style = PRIORITY_STYLES[key] ?? PRIORITY_STYLES.Low;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${style}`}>
      {key} priority
    </span>
  );
}
