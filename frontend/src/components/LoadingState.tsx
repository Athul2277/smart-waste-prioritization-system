interface LoadingStateProps {
  label?: string;
}

export default function LoadingState({ label = 'Loading…' }: LoadingStateProps) {
  return (
    <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-slate-900/70 px-6 py-10 text-sm text-slate-300">
      <div className="flex items-center gap-3">
        <span className="h-3 w-3 animate-pulse rounded-full bg-emerald-400" />
        <span>{label}</span>
      </div>
    </div>
  );
}
