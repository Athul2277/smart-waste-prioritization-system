import { useEffect, useState, type FormEvent } from 'react';
import { Users2, UserPlus, Loader2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { authService } from '../../services/api';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';

interface StaffUser {
  id: number;
  email: string;
  full_name?: string;
  role: string;
  is_active: boolean;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'cleaner' | 'admin'>('cleaner');
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await authService.listUsers();
      setUsers(data ?? []);
    } catch {
      setError('Could not load staff users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = () => { load(); };
    run();
  }, []);

  const onCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!email || !password) {
      toast.error('Email and password are required.');
      return;
    }
    setCreating(true);
    try {
      await authService.createStaffUser({ email, password, role });
      toast.success(`${role === 'admin' ? 'Admin' : 'Cleaner'} account created.`);
      setEmail('');
      setPassword('');
      load();
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'response' in err && err.response && typeof err.response === 'object' && 'data' in err.response && err.response.data && typeof err.response.data === 'object' && 'detail' in err.response.data
          ? String(err.response.data.detail)
          : 'Could not create this account.';
      toast.error(message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users2 className="text-emerald-400" />
        <h2 className="text-2xl font-semibold text-white">User Management</h2>
      </div>

      <form onSubmit={onCreate} className="grid gap-3 rounded-2xl border border-white/10 bg-slate-900/70 p-5 sm:grid-cols-[2fr_2fr_1fr_auto]">
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-400/60"
        />
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          placeholder="Temporary password"
          className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-400/60"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as 'cleaner' | 'admin')}
          className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-400/60"
        >
          <option value="cleaner">Cleaner</option>
          <option value="admin">Admin</option>
        </select>
        <button
          type="submit"
          disabled={creating}
          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60"
        >
          {creating ? <Loader2 className="animate-spin" size={16} /> : <UserPlus size={16} />}
          Create
        </button>
      </form>

      {loading ? <LoadingState label="Loading staff…" /> : null}
      {!loading && error ? <ErrorState message={error} /> : null}

      <div className="grid gap-4 md:grid-cols-2">
        {!loading &&
          !error &&
          users.map((user) => (
            <div key={user.id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
              <p className="font-semibold text-white">{user.full_name || user.email}</p>
              <p className="mt-2 text-sm text-slate-400">Email: {user.email}</p>
              <p className="mt-1 text-sm text-slate-400">Role: {user.role === 'admin' ? 'Admin' : 'Cleaner'}</p>
              <p className="mt-1 text-sm text-slate-400">Status: {user.is_active ? 'Active' : 'Disabled'}</p>
            </div>
          ))}
      </div>
    </div>
  );
}
