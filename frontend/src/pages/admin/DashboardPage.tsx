import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Clock3, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { reportService } from '../../services/api';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { StatusBadge, PriorityBadge } from '../../components/Badges';

interface DashboardSummary {
  total_reports: number;
  pending_reports: number;
  resolved_reports: number;
  high_priority_reports: number;
  recent_reports: Array<{
    id: number;
    status: string;
    priority_level?: string;
    detected_category?: string;
    created_at?: string;
  }>;
}

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await reportService.analytics();
        setSummary(data);
      } catch {
        setError('Could not load the operations overview right now.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.35em] text-emerald-400">Admin Dashboard</p>
        <h2 className="text-2xl font-semibold text-white">Operations overview</h2>
      </div>

      {loading ? <LoadingState label="Loading overview…" /> : null}
      {!loading && error ? <ErrorState message={error} /> : null}

      {!loading && !error && summary ? (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
              <div className="flex items-center gap-2 text-emerald-400"><BarChart3 size={18} /> {summary.total_reports} Reports</div>
              <p className="mt-3 text-sm text-slate-400">Total reports submitted</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
              <div className="flex items-center gap-2 text-sky-400"><Clock3 size={18} /> {summary.pending_reports} Pending</div>
              <p className="mt-3 text-sm text-slate-400">Awaiting review or dispatch</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
              <div className="flex items-center gap-2 text-rose-400"><ShieldAlert size={18} /> {summary.high_priority_reports} High priority</div>
              <p className="mt-3 text-sm text-slate-400">Escalated to immediate review</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
              <div className="flex items-center gap-2 text-emerald-400"><CheckCircle2 size={18} /> {summary.resolved_reports} Resolved</div>
              <p className="mt-3 text-sm text-slate-400">Cleaned up and closed out</p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Recent reports</h3>
              <Link to="/admin/reports" className="text-sm font-medium text-emerald-400 hover:text-emerald-300">
                View all →
              </Link>
            </div>
            <div className="divide-y divide-white/5">
              {summary.recent_reports.length === 0 ? (
                <p className="py-4 text-sm text-slate-400">No reports submitted yet.</p>
              ) : (
                summary.recent_reports.map((report) => (
                  <div key={report.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-medium text-white">#{report.id} · {report.detected_category ?? '—'}</p>
                      <p className="text-xs text-slate-500">{report.created_at ? new Date(report.created_at).toLocaleString() : ''}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <PriorityBadge level={report.priority_level} />
                      <StatusBadge status={report.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
