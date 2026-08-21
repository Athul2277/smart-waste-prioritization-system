import { ArrowRight, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';

const highlights = [
  {
    title: 'AI Analysis',
    body: 'The existing detection and scoring engine evaluates cleanup load and urgency from each uploaded photo.',
    icon: Sparkles,
  },
  {
    title: 'Safe Routing',
    body: 'Priority and escalation rules prepare each report for staff and cleaners in a consistent workflow.',
    icon: ShieldCheck,
  },
  {
    title: 'Live Insights',
    body: 'Admin and cleaner views are now connected to backend-backed analytics and report queues.',
    icon: TrendingUp,
  },
];

export default function CitizenHomePage() {
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/10 via-slate-900 to-slate-900 p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm uppercase tracking-[0.35em] text-emerald-400">Citizen Portal</p>
            <h2 className="text-3xl font-semibold text-white sm:text-4xl">Report waste with AI-guided prioritization.</h2>
            <p className="mt-4 text-base text-slate-300">
              Capture a photo, share the location, and let the platform evaluate urgency with the existing AI pipeline.
            </p>
          </div>
          <Link to="/report" className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400">
            Report Waste <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        {highlights.map(({ title, body, icon: Icon }) => (
          <div key={title} className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 shadow-sm">
            <Icon className="mb-3 text-emerald-400" />
            <h3 className="font-semibold text-white">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">{body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
