import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Home, LayoutDashboard, ListChecks, ShieldCheck, Sparkles, UserCircle2, Moon, Sun, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

function roleLabel(role?: string | null) {
  if (role === 'admin') return 'Admin';
  if (role === 'cleaner') return 'Cleaner';
  return 'Citizen';
}

const citizenLinks = [
  { to: '/citizen/home', label: 'Home', icon: Home },
  { to: '/report', label: 'Report Waste', icon: Sparkles },
  { to: '/history', label: 'History', icon: ListChecks },
];

const cleanerLinks = [{ to: '/cleaner/dashboard', label: 'Assigned Reports', icon: LayoutDashboard }];

const adminLinks = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/analytics', label: 'Analytics', icon: ShieldCheck },
  { to: '/admin/reports', label: 'Reports', icon: ListChecks },
  { to: '/admin/users', label: 'Users', icon: UserCircle2 },
];

export default function MainLayout() {
  const { user, role, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const links = role === 'admin' ? adminLinks : role === 'cleaner' ? cleanerLinks : citizenLinks;

  const onLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 transition-colors duration-300">
      <header className="border-b border-white/10 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.35em] text-emerald-400">Smart Waste</p>
            <h1 className="text-xl font-semibold">Prioritization Command Center</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
              className="rounded-full border border-white/10 p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {!user ? <div className="flex items-center gap-2 text-sm"><NavLink to="/login" className="rounded-full border border-white/10 px-3 py-2 text-slate-300 hover:text-white">Citizen Login</NavLink><NavLink to="/register" className="rounded-full bg-emerald-500 px-3 py-2 font-semibold text-slate-950">Register</NavLink></div> : null}<div className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-300">
              {roleLabel(user?.role ?? role)}
            </div>
            {user ? (
              <button
                onClick={onLogout}
                aria-label="Log out"
                className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut size={16} /> Log out
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
        <aside className="w-full rounded-3xl border border-white/10 bg-slate-900/70 p-4 shadow-2xl lg:w-72">
          <nav aria-label="Primary navigation" className="space-y-2">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition ${
                    isActive ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main key={location.pathname} className="page-transition flex-1 rounded-3xl border border-white/10 bg-slate-900/60 p-4 shadow-2xl sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
