import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Loader2, Lock, User } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { apiRequest } from '../utils/api';

export function HostLoginPage() {
  const navigate = useNavigate();
  const setHostAuth = useAppStore((s) => s.setHostAuth);

  const [username, setUsername] = useState('professor');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        token: string;
        host: { id: number; username: string; displayName: string };
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setHostAuth(res.token, res.host);
      navigate('/host');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-md items-center px-4 py-10">
      <div className="glass-card-strong w-full rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-indigo-600 shadow-lg shadow-emerald-500/20">
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">Professor Sign In</h1>
          <p className="text-sm text-slate-300">
            Authenticate to host quizzes, manage the question bank, and view classroom analytics.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="host-user" className="text-xs font-semibold uppercase text-slate-300">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="host-user"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-10 pr-4 py-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="host-pass" className="text-xs font-semibold uppercase text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="host-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Default in .env: transformer-quest-admin"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-10 pr-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="gradient-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Sign In to Host Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
