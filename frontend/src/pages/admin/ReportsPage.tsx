import { useEffect, useMemo, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { toast } from 'react-toastify';
import { reportService, authService } from '../../services/api';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import ReportImage from '../../components/ReportImage';
import { StatusBadge, PriorityBadge } from '../../components/Badges';

interface ReportRow {
  id: number;
  image_path: string;
  priority_level?: string;
  priority_percentage?: number;
  detected_category?: string;
  status: string;
  assigned_to_user_id?: number | null;
}

interface StaffUser {
  id: number;
  email: string;
  role: string;
}

export default function AdminReportsPage() {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [reportsData, staffData] = await Promise.all([reportService.list(), authService.listUsers()]);
      setRows(reportsData?.items ?? []);
      setStaff((staffData ?? []).filter((u: StaffUser) => u.role === 'cleaner'));
    } catch {
      setError('Could not load the report queue right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = () => { load(); };
    run();
  }, []);

  const filtered = useMemo(() => {
    return rows
      .filter((row) => statusFilter === 'all' || row.status === statusFilter)
      .filter(
        (row) =>
          !query.trim() ||
          row.detected_category?.toLowerCase().includes(query.toLowerCase()) ||
          String(row.id).includes(query),
      )
      .sort((a, b) => (b.priority_percentage ?? 0) - (a.priority_percentage ?? 0));
  }, [rows, query, statusFilter]);

  const onAssign = async (reportId: number, userId: number) => {
    try {
      await reportService.assign(reportId, userId);
      toast.success('Report assigned.');
      load();
    } catch {
      toast.error('Could not assign this report.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-emerald-400">Priority Queue</p>
          <h2 className="text-2xl font-semibold text-white">Report Management</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-slate-400">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by category or ID"
              className="bg-transparent outline-none placeholder:text-slate-500"
            />
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-slate-300 outline-none focus:border-emerald-400/60"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {loading ? <LoadingState label="Loading reports…" /> : null}
      {!loading && error ? <ErrorState message={error} /> : null}
      {!loading && !error && filtered.length === 0 ? (
        <EmptyState title="No reports match these filters" />
      ) : null}

      {!loading && !error && filtered.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/70">
          <table className="min-w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-800/70 text-slate-200">
              <tr>
                <th className="px-4 py-3">Photo</th>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assign cleaner</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} className="border-t border-white/10">
                  <td className="px-4 py-3">
                    <ReportImage path={row.image_path} alt={`Report #${row.id}`} className="h-12 w-12 rounded-lg object-cover" />
                  </td>
                  <td className="px-4 py-3">#{row.id}</td>
                  <td className="px-4 py-3"><PriorityBadge level={row.priority_level} /></td>
                  <td className="px-4 py-3">{row.detected_category ?? 'Unknown'}</td>
                  <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <UserPlus size={14} className="text-slate-500" />
                      <select
                        defaultValue={row.assigned_to_user_id ?? ''}
                        onChange={(e) => e.target.value && onAssign(row.id, Number(e.target.value))}
                        className="rounded-lg border border-white/10 bg-slate-950/70 px-2 py-1 text-xs text-slate-300 outline-none focus:border-emerald-400/60"
                      >
                        <option value="" disabled>
                          Unassigned
                        </option>
                        {staff.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.email}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
