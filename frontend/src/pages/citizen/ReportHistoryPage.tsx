import { useEffect, useMemo, useState } from 'react';
import { History, RefreshCcw, Search } from 'lucide-react';
import { reportService } from '../../services/api';
import { getMyReportIds } from '../../utils/storage';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import ReportImage from '../../components/ReportImage';
import { StatusBadge, PriorityBadge } from '../../components/Badges';

interface TrackedReport {
  id: number;
  image_path: string;
  status: string;
  detected_category?: string;
  priority_level?: string;
  address?: string;
  eta_text?: string;
  created_at: string;
  updated_at: string;
}

export default function ReportHistoryPage() {
  const [reports, setReports] = useState<TrackedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const myIds = getMyReportIds();

  const fetchReports = async () => {
    setLoading(true);
    setError(null);
    try {
      if (myIds.length === 0) {
        setReports([]);
        return;
      }
      const data = await reportService.track(myIds);
      setReports(data ?? []);
    } catch {
      // This page previously had no catch block at all -- a 401/network
      // error became an unhandled promise rejection and silently showed
      // an empty list. Now it surfaces a real, actionable error state.
      setError('We could not load your report history right now. Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = () => { fetchReports(); };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    return reports.filter((report) => {
      const matchesStatus = statusFilter === 'all' || report.status === statusFilter;
      const matchesQuery =
        !query.trim() ||
        report.detected_category?.toLowerCase().includes(query.toLowerCase()) ||
        report.address?.toLowerCase().includes(query.toLowerCase()) ||
        String(report.id).includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [reports, query, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <History className="text-emerald-400" />
          <h2 className="text-2xl font-semibold text-white">Your Report History</h2>
        </div>
        <button
          onClick={fetchReports}
          className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/70 px-4 py-2 text-sm text-slate-300 transition hover:border-emerald-400/40 hover:text-white"
        >
          <RefreshCcw size={14} /> Refresh
        </button>
      </div>

      {myIds.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex flex-1 items-center gap-2 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-slate-300 focus-within:border-emerald-400/60">
            <Search size={16} className="text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by category, address, or ID"
              className="w-full bg-transparent outline-none placeholder:text-slate-500"
            />
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-slate-300 outline-none focus:border-emerald-400/60"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      )}

      {loading ? <LoadingState label="Loading your reports…" /> : null}
      {!loading && error ? <ErrorState message={error} /> : null}

      {!loading && !error && myIds.length === 0 ? (
        <EmptyState
          title="No reports submitted yet"
          description="Reports you submit from this browser will show up here so you can track their status."
          action={
            <a href="/report" className="mt-2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950">
              Report waste
            </a>
          }
        />
      ) : null}

      {!loading && !error && myIds.length > 0 && filtered.length === 0 ? (
        <EmptyState title="No reports match your filters" description="Try clearing the search or status filter." />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((report) => (
          <div key={report.id} className="flex gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 transition hover:border-emerald-400/30">
            <ReportImage path={report.image_path} alt={`Report #${report.id}`} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-white">#{report.id} · {report.detected_category ?? 'Analyzing…'}</p>
                <StatusBadge status={report.status} />
              </div>
              <p className="text-xs text-slate-400">{report.address ?? 'Location on file'}</p>
              <div className="flex flex-wrap items-center gap-2">
                <PriorityBadge level={report.priority_level} />
                {report.eta_text ? (
                  <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-xs text-sky-300">
                    ETA: {report.eta_text}
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-slate-500">Submitted {new Date(report.created_at).toLocaleString()}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
