import { ShieldCheck, UserPlus, LogIn, Truck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const options = [
  {
    title: 'Citizen',
    description: 'Report waste and track cleanup progress.',
    icon: ShieldCheck,
    login: '/login',
    register: '/register',
  },
  {
    title: 'Cleaner',
    description: 'View priority reports and manage cleanup tasks.',
    icon: Truck,
    login: '/cleaner/login',
  },
  {
    title: 'Admin',
    description: 'Manage reports, users and system analytics.',
    icon: ShieldCheck,
    login: '/admin/login',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
      <div className="mx-auto flex min-h-[90vh] max-w-6xl flex-col justify-center">

        <div className="text-center">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.4em] text-emerald-400">
            Smart Waste
          </p>

          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
            Smart Waste Prioritization
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-slate-400">
            Turning waste reports into smarter cleanup priorities with
            AI-powered detection and intelligent decision making.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {options.map(({ title, description, icon: Icon, login, register }) => (
            <div
              key={title}
              className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 transition hover:-translate-y-1 hover:border-emerald-400/30"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
                <Icon size={24} />
              </div>

              <h2 className="text-xl font-semibold text-white">
                {title}
              </h2>

              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-400">
                {description}
              </p>

              <div className="mt-6 flex gap-3">
                <Link
                  to={login}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  <LogIn size={16} />
                  Login
                </Link>

                {register && (
                  <Link
                    to={register}
                    className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 px-4 py-3 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <UserPlus size={16} />
                    Register
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 text-center text-sm text-slate-500">
          Secure role-based access for citizens, cleaners and administrators.
        </div>

      </div>
    </div>
  );
}