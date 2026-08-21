import { useEffect, useState, type FormEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { CheckCircle2, Clock3, MapPin, ArrowLeft, UploadCloud, Loader2 } from 'lucide-react';
import { reportService } from '../../services/api';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import ReportImage from '../../components/ReportImage';
import { StatusBadge, PriorityBadge } from '../../components/Badges';

interface ReportDetail {
  id: number;
  image_path: string;
  status: string;
  detected_category?: string;
  cleanup_load?: string;
  priority_level?: string;
  priority_percentage?: number;
  address?: string;
  notes?: string;
  context_school: boolean;
  context_hospital: boolean;
  context_market: boolean;
  context_crowded: boolean;
  merged_report_count: number;
  eta_text?: string;
  closing_image_path?: string;
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (
    error &&
    typeof error === 'object' &&
    'response' in error &&
    error.response &&
    typeof error.response === 'object' &&
    'data' in error.response &&
    error.response.data &&
    typeof error.response.data === 'object' &&
    'detail' in error.response.data
  ) {
    return String(error.response.data.detail);
  }
  return fallback;
}

export default function CleanerReportDetailPage() {
  const { id } = useParams();
  const reportId = Number(id);

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [etaText, setEtaText] = useState('');
  const [completeNotes, setCompleteNotes] = useState('');
  const [completePhoto, setCompletePhoto] = useState<File | null>(null);

  const fetchReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await reportService.get(reportId);
      setReport(data);
      setEtaText(data.eta_text ?? '');
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not load this report.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = () => { if (!Number.isNaN(reportId)) fetchReport(); };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportId]);

  const runAction = async (action: () => Promise<unknown>, successMessage: string) => {
    setActionLoading(true);
    try {
      await action();
      toast.success(successMessage);
      await fetchReport();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'That action failed. Please try again.'));
    } finally {
      setActionLoading(false);
    }
  };

  const onAccept = () => runAction(() => reportService.accept(reportId), 'Report accepted — you are now assigned.');

  const onSetEta = (event: FormEvent) => {
    event.preventDefault();
    if (!etaText.trim()) {
      toast.error('Enter an ETA first.');
      return;
    }
    runAction(() => reportService.setEta(reportId, etaText.trim()), 'ETA updated.');
  };

  const onComplete = (event: FormEvent) => {
    event.preventDefault();
    runAction(
      () => reportService.complete(reportId, completeNotes || undefined, completePhoto || undefined),
      'Report marked completed.',
    );
  };

  if (loading) return <LoadingState label="Loading report…" />;
  if (error) return <ErrorState message={error} />;
  if (!report) return null;

  const contextTags = [
    report.context_school && 'Near school',
    report.context_hospital && 'Near hospital',
    report.context_market && 'Near market',
    report.context_crowded && 'Crowded area',
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <Link to="/cleaner/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
        <ArrowLeft size={16} /> Back to assigned reports
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/70 p-6">
          <ReportImage path={report.image_path} alt={`Report #${report.id}`} className="h-72 w-full rounded-2xl object-cover" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-semibold text-white">Report #{report.id}</h2>
            <StatusBadge status={report.status} />
          </div>
          <div className="flex flex-wrap gap-2">
            <PriorityBadge level={report.priority_level} />
            {report.merged_report_count > 1 ? (
              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300">
                {report.merged_report_count} reports merged here
              </span>
            ) : null}
          </div>
          <div className="space-y-2 text-sm text-slate-300">
            <p className="flex items-center gap-2"><MapPin size={16} className="text-emerald-400" /> {report.address ?? 'Address unavailable'}</p>
            <p>Category: <span className="font-medium text-white">{report.detected_category ?? '—'}</span></p>
            <p>Cleanup load: <span className="font-medium text-white">{report.cleanup_load ?? '—'}</span></p>
            <p>Priority score: <span className="font-medium text-white">{report.priority_percentage ?? '—'}%</span></p>
            {report.notes ? <p className="text-slate-400">Notes: {report.notes}</p> : null}
          </div>
          {contextTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {contextTags.map((tag) => (
                <span key={tag} className="rounded-full border border-white/10 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300">
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
            <h3 className="mb-3 text-lg font-semibold text-white">Workflow</h3>
            {report.status === 'pending' ? (
              <button
                onClick={onAccept}
                disabled={actionLoading}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-60"
              >
                {actionLoading ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />}
                Accept report
              </button>
            ) : null}

            {report.status === 'in_progress' ? (
              <div className="space-y-4">
                <form onSubmit={onSetEta} className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-300">
                    <Clock3 size={16} className="text-emerald-400" /> Estimated arrival / ETA
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={etaText}
                      onChange={(e) => setEtaText(e.target.value)}
                      placeholder="e.g. 30 minutes"
                      className="flex-1 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-400/60"
                    />
                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="rounded-xl bg-sky-500/90 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60"
                    >
                      Update
                    </button>
                  </div>
                </form>

                <form onSubmit={onComplete} className="space-y-3 border-t border-white/10 pt-4">
                  <label className="text-sm font-medium text-slate-300">Mark completed</label>
                  <textarea
                    value={completeNotes}
                    onChange={(e) => setCompleteNotes(e.target.value)}
                    placeholder="Completion notes (optional)"
                    rows={3}
                    className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-400/60"
                  />
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 bg-slate-950/40 px-3 py-2 text-sm text-slate-400 hover:border-emerald-400/40">
                    <UploadCloud size={16} />
                    {completePhoto ? completePhoto.name : 'Attach after-cleanup photo (optional)'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setCompletePhoto(e.target.files?.[0] ?? null)} />
                  </label>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-60"
                  >
                    {actionLoading ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />}
                    Mark completed
                  </button>
                </form>
              </div>
            ) : null}

            {report.status === 'resolved' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                  <CheckCircle2 size={16} /> This report has been resolved.
                </div>
                {report.closing_image_path ? (
                  <div>
                    <p className="mb-2 text-sm text-slate-400">Completion photo</p>
                    <ReportImage path={report.closing_image_path} alt="Completion evidence" className="h-40 w-full rounded-xl object-cover" />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
