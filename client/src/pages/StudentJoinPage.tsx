import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Gamepad2, Hash, Loader2, RotateCcw, Sparkles, User } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useAppStore } from '../store/useAppStore';
import { isStaticPagesMode } from '../utils/staticMode';

export function StudentJoinPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { studentSession, setStudentSession } = useAppStore();

  const [pinCode, setPinCode] = useState(searchParams.get('pin') || '');
  const [studentName, setStudentName] = useState('');
  const [verifiedTitle, setVerifiedTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const urlPin = searchParams.get('pin');
    if (urlPin && /^\d{6}$/.test(urlPin)) {
      setPinCode(urlPin);
      apiRequest<{ valid: boolean; title: string }>(`/api/sessions/pin/${urlPin}/verify`)
        .then((res) => {
          if (res.valid) setVerifiedTitle(res.title);
        })
        .catch(() => undefined);
    }
  }, [searchParams]);

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanPin = pinCode.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setError('Please enter a valid 6-digit numeric game PIN.');
      return;
    }
    if (!studentName.trim()) {
      setError('Please enter your name or nickname.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{
        sessionId: string;
        studentId: string;
        studentName: string;
        reconnectToken: string;
      }>('/api/sessions/join', {
        method: 'POST',
        body: JSON.stringify({
          pinCode: cleanPin,
          studentName: studentName.trim(),
        }),
      });

      setStudentSession({
        sessionId: res.sessionId,
        pinCode: cleanPin,
        studentId: res.studentId,
        studentName: res.studentName,
        reconnectToken: res.reconnectToken,
      });

      navigate('/play');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleReconnect = async () => {
    if (!studentSession) return;
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/api/sessions/join', {
        method: 'POST',
        body: JSON.stringify({
          pinCode: studentSession.pinCode,
          studentName: studentSession.studentName,
          reconnectToken: studentSession.reconnectToken,
        }),
      });
      navigate('/play');
    } catch (err) {
      setStudentSession(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-md items-center px-4 py-10">
      <div className="glass-card-strong w-full rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-600 shadow-lg shadow-cyan-500/25">
            <Gamepad2 className="h-7 w-7 text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">Join Transformer Quest</h1>
          <p className="text-sm text-slate-300">
            Enter the 6-digit PIN from your professor's projector screen. No account required!
          </p>
        </div>

        {isStaticPagesMode() && (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 space-y-3 text-xs text-amber-100">
            <p className="leading-relaxed">
              <strong>Static GitHub Pages Mode:</strong> Live 6-digit PIN classroom sessions require the Node.js + Socket.IO server (<code>npm start</code>). Self-paced Practice Mode (30 MCQs + 5 Activities) and the 7 Transformer Simulations run directly in your browser below.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/practice"
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                <BookOpen className="h-3.5 w-3.5" /> Open Practice Mode
              </Link>
              <Link
                to="/playground"
                className="inline-flex items-center gap-1.5 rounded-xl bg-purple-500/20 border border-purple-400/40 px-3 py-1.5 font-semibold text-purple-200 hover:bg-purple-500/30"
              >
                <Sparkles className="h-3.5 w-3.5" /> Open AI Playground
              </Link>
            </div>
          </div>
        )}

        {verifiedTitle && (
          <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2.5 text-center text-xs font-semibold text-emerald-200">
            Session Ready: {verifiedTitle}
          </div>
        )}

        {studentSession && (
          <div className="rounded-2xl border border-cyan-500/35 bg-cyan-500/10 p-3.5 space-y-2">
            <div className="text-xs text-cyan-200">
              Previous session found: <strong>{studentSession.studentName}</strong> (PIN{' '}
              <span className="font-mono">{studentSession.pinCode}</span>)
            </div>
            <button
              type="button"
              onClick={handleReconnect}
              disabled={loading}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/20 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/30"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reconnect to Existing Game
            </button>
          </div>
        )}

        <form onSubmit={handleJoin} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="game-pin" className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              6-Digit Game PIN
            </label>
            <div className="relative">
              <Hash className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="game-pin"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-10 pr-4 py-3 font-mono text-lg font-bold tracking-[0.25em] text-white placeholder:tracking-normal placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="student-name" className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Your Name or Nickname
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="student-name"
                type="text"
                maxLength={32}
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g. Ada Lovelace"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-10 pr-4 py-3 text-base text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="gradient-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Enter Game Lobby'}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}
