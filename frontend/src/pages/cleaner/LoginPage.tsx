import { useState, type FormEvent } from 'react';
import { LockKeyhole, Mail, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../../contexts/AuthContext';
import { authService } from '../../services/api';
import { clearToken } from '../../utils/storage';

export default function CleanerLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      await authService.login(email, password);
      // Previously the role was hardcoded here regardless of what the
      // backend actually returned. Now we ask the backend who this
      // account really is, so an account that isn't staff can't be
      // waved through into a cleaner session.
      const me = await authService.me();
      if (me.role !== 'cleaner' && me.role !== 'admin') {
        clearToken();
        toast.error('This account does not have cleaner access.');
        return;
      }
      login({ id: me.id, email: me.email, role: me.role, fullName: me.full_name });
      toast.success('Signed in as cleaner');
      navigate('/cleaner/dashboard');
    } catch (error: unknown) {
      const message = error && typeof error === 'object' && 'response' in error && error.response && typeof error.response === 'object' && 'data' in error.response && error.response.data && typeof error.response.data === 'object' && 'detail' in error.response.data
        ? String(error.response.data.detail)
        : 'Unable to sign in.';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="mx-auto flex max-w-xl flex-col rounded-3xl border border-white/10 bg-slate-900/70 p-8">
      <h2 className="text-2xl font-semibold text-white">Cleaner Login</h2>
      <p className="mt-2 text-sm text-slate-400">Access assigned jobs and update task progress.</p>
      <div className="mt-6 space-y-4">
        <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-slate-300 focus-within:border-emerald-400/60">
          <Mail size={18} className="text-emerald-400" />
          <input aria-label="Cleaner email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full bg-transparent outline-none" placeholder="Email" />
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-slate-300 focus-within:border-emerald-400/60">
          <LockKeyhole size={18} className="text-emerald-400" />
          <input aria-label="Cleaner password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full bg-transparent outline-none" placeholder="Password" />
        </label>
        <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-70">
          {loading ? <Loader2 className="animate-spin" size={18} /> : null}
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </div>
    </form>
  );
}
