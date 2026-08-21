import { useEffect, useMemo, useState } from 'react';
import { Clock3, MapPin, Sparkles, Filter } from 'lucide-react';
import { Link } from 'react-router-dom';
import { reportService } from '../../services/api';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { SkeletonList } from '../../components/Skeleton';
import ReportImage from '../../components/ReportImage';
import { StatusBadge, PriorityBadge } from '../../components/Badges';

interface CleanerTask {
  id: number;
  image_path: string;
  detected_category?: string;
  status: string;
  priority_level?: string;
  priority_percentage?: number;
  cleanup_load?: string;
  address?: string;
  eta_text?: string;
}

export default function CleanerDashboardPage() {
  const [tasks, setTasks] = useState<CleanerTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyMine, setOnlyMine] = useState(false);

  const fetchReports = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await reportService.list({
        status_filter: statusFilter === 'all' ? undefined : statusFilter,
        mine: onlyMine || undefined,
      });
      setTasks(data?.items ?? []);
    } catch {
      setError('Could not load reports. Please refresh or sign in again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = () => { fetchReports(); };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, onlyMine]);

  const sorted = useMemo(
    () => [...tasks].sort((a, b) => (b.priority_percentage ?? 0) - (a.priority_percentage ?? 0)),
    [tasks],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Sparkles className="text-emerald-400" />
          <div><h2 className="text-2xl font-semibold text-white">Cleaner Priority Queue</h2><p className="mt-1 text-sm text-slate-400">Highest-priority reports appear first so you know what to clean next.</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Filter size={14} className="text-slate-500" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1.5 text-slate-300 outline-none focus:border-emerald-400/60"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
          </select>
          <button
            onClick={() => setOnlyMine((v) => !v)}
            className={`rounded-full border px-3 py-1.5 transition ${
              onlyMine ? 'border-emerald-400/60 bg-emerald-500/10 text-emerald-300' : 'border-white/10 text-slate-300'
            }`}
          >
            Assigned to me
          </button>
        </div>
      </div>

      {loading ? <SkeletonList count={3} /> : null}
      {!loading && error ? <ErrorState message={error} /> : null}
      {!loading && !error && sorted.length === 0 ? (
        <EmptyState title="No reports match this view" description="Try clearing filters, or check back once citizens submit new reports." />
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70">
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-950/70 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-4">Priority</th><th className="px-4 py-4">Report</th><th className="px-4 py-4">Location</th><th className="px-4 py-4">Cleanup</th><th className="px-4 py-4">Status</th><th className="px-4 py-4">Action</th></tr></thead><tbody className="divide-y divide-white/5">{!loading && !error && sorted.map(task=><tr key={task.id} className="hover:bg-white/[0.03]"><td className="px-4 py-4"><div className="text-xl font-bold text-emerald-300">{task.priority_percentage ?? 0}%</div><PriorityBadge level={task.priority_level}/></td><td className="px-4 py-4"><div className="flex items-center gap-3"><ReportImage path={task.image_path} alt={`Report #${task.id}`} className="h-14 w-14 rounded-lg object-cover"/><div><p className="font-semibold text-white">#{task.id} · {task.detected_category ?? 'Inspection required'}</p><p className="text-xs text-slate-500">{task.eta_text ? `ETA: ${task.eta_text}` : 'No ETA yet'}</p></div></div></td><td className="max-w-xs px-4 py-4 text-slate-300">{task.address ?? 'Address unavailable'}</td><td className="px-4 py-4 text-slate-300">{task.cleanup_load ?? '—'}</td><td className="px-4 py-4"><StatusBadge status={task.status}/></td><td className="px-4 py-4"><Link to={`/cleaner/reports/${task.id}`} className="rounded-xl bg-emerald-500 px-3 py-2 font-semibold text-slate-950">Open</Link></td></tr>)}</tbody></table></div>
      </div>
    </div>
  );
}
