import { useEffect, useState } from 'react';
import { Activity, PieChart, TrendingUp, Boxes } from 'lucide-react';
import { reportService } from '../../services/api';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import BarChart from '../../components/BarChart';

interface AnalyticsSummary {
  total_reports: number;
  pending_reports: number;
  resolved_reports: number;
  high_priority_reports: number;
  avg_priority_percentage: number;
  by_status: Record<string, number>;
  by_priority_level: Record<string, number>;
  by_category: Record<string, number>;
}

export default function AdminAnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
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
        setError('Could not load analytics right now.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <LoadingState label="Loading analytics…" />;
  if (error) return <ErrorState message={error} />;
  if (!summary) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Activity className="text-emerald-400" />
        <h2 className="text-2xl font-semibold text-white">Analytics</h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total reports', value: summary.total_reports },
          { label: 'Pending', value: summary.pending_reports },
          { label: 'Resolved', value: summary.resolved_reports },
          { label: 'High priority', value: summary.high_priority_reports },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
            <p className="text-3xl font-semibold text-white">{kpi.value}</p>
            <p className="mt-1 text-sm text-slate-400">{kpi.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center gap-2 text-emerald-400"><TrendingUp size={18} /> Average priority</div>
          <p className="text-4xl font-semibold text-white">{summary.avg_priority_percentage}%</p>
          <p className="mt-2 text-sm text-slate-400">Across all reports ever submitted</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center gap-2 text-emerald-400"><PieChart size={18} /> Priority distribution</div>
          <BarChart data={summary.by_priority_level} colorClass="bg-amber-400" />
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
          <div className="mb-4 flex items-center gap-2 text-emerald-400"><Boxes size={18} /> Status distribution</div>
          <BarChart data={summary.by_status} colorClass="bg-sky-400" />
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
        <div className="mb-4 flex items-center gap-2 text-emerald-400"><PieChart size={18} /> Waste category distribution</div>
        <BarChart data={summary.by_category} />
      </div>
    </div>
  );
}
