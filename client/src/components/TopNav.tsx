import { Sparkles, Volume2, VolumeX, Accessibility, GraduationCap, BrainCircuit } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';

export function TopNav() {
  const { reducedMotion, setReducedMotion, soundEnabled, setSoundEnabled } = useAppStore();
  const location = useLocation();

  // Hide top nav inside full-screen projector mode
  if (location.pathname.startsWith('/host/projector')) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-cyan-500/15 bg-[#070818]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-purple-600 shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
            <BrainCircuit className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="font-display text-lg font-bold tracking-tight text-white leading-tight">
              Transformer <span className="text-cyan-400">Quest</span>
            </div>
            <div className="text-[11px] font-medium tracking-wide text-slate-400 hidden sm:block">
              Learn. Compete. Master Transformers.
            </div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1.5 text-sm font-medium">
          <Link
            to="/join"
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              location.pathname.startsWith('/join') || location.pathname.startsWith('/play')
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            Join Game
          </Link>
          <Link
            to="/practice"
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              location.pathname.startsWith('/practice')
                ? 'bg-indigo-500/20 text-indigo-300'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            Practice Mode
          </Link>
          <Link
            to="/playground"
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
              location.pathname.startsWith('/playground')
                ? 'bg-purple-500/20 text-purple-300'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Playground
          </Link>
          <Link
            to="/host"
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
              location.pathname.startsWith('/host')
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            Professor Host
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-300 transition-colors"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          </button>
          <button
            type="button"
            onClick={() => setReducedMotion(!reducedMotion)}
            title={reducedMotion ? 'Disable reduced motion' : 'Enable reduced motion'}
            aria-label={reducedMotion ? 'Disable reduced motion' : 'Enable reduced motion'}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 h-9 text-xs font-medium transition-colors ${
              reducedMotion
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            <Accessibility className="h-4 w-4" />
            <span className="hidden sm:inline">{reducedMotion ? 'Reduced Motion' : 'Motion On'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
