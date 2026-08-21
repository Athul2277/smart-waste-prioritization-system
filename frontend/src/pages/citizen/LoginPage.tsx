import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Loader2, ArrowLeft } from 'lucide-react';
import { toast } from 'react-toastify';
import { authService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { clearToken } from '../../utils/storage';

export default function CitizenLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await authService.login(email, password);

      const me = await authService.me();

      if (me.role !== 'citizen') {
        clearToken();
        toast.error('This account does not have citizen access.');
        return;
      }

      login({
        id: me.id,
        email: me.email,
        role: me.role,
        fullName: me.full_name,
      });

      toast.success('Welcome back!');
      navigate('/citizen/home');
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail || 'Login failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center space-y-6">

      <Link
        to="/"
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-white"
      >
        <ArrowLeft size={16} />
        Back to Smart Waste
      </Link>

      <div>
        <p className="text-sm uppercase tracking-[0.3em] text-emerald-400">
          Citizen Portal
        </p>

        <h2 className="mt-2 text-3xl font-semibold text-white">
          Welcome Back
        </h2>

        <p className="mt-2 text-slate-400">
          Login to report waste and track your cleanup requests.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/70 p-6"
      >
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-white"
        />

        <input
          required
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-white"
        />

        <button
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950"
        >
          {loading ? (
            <Loader2 className="animate-spin" size={18} />
          ) : (
            <LogIn size={18} />
          )}

          {loading ? 'Logging in…' : 'Login'}
        </button>
      </form>

      <p className="text-center text-sm text-slate-400">
        New citizen?{' '}
        <Link className="text-emerald-400" to="/register">
          Create an account
        </Link>
      </p>

    </div>
  );
}