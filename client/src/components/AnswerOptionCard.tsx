import { motion } from 'framer-motion';
import { CheckCircle2, XCircle } from 'lucide-react';

interface AnswerOptionCardProps {
  optionKey: 'A' | 'B' | 'C' | 'D';
  text: string;
  selected?: boolean;
  disabled?: boolean;
  revealedCorrect?: boolean;
  revealedWrongSelection?: boolean;
  dimmed?: boolean;
  large?: boolean;
  onClick?: () => void;
}

const OPTION_STYLES: Record<
  'A' | 'B' | 'C' | 'D',
  {
    bg: string;
    border: string;
    badge: string;
    shapeLabel: string;
  }
> = {
  A: {
    bg: 'from-rose-600/90 to-red-600/90 hover:from-rose-500 hover:to-red-500',
    border: 'border-rose-400/60',
    badge: 'bg-rose-950/50 text-rose-100',
    shapeLabel: 'Triangle',
  },
  B: {
    bg: 'from-blue-600/90 to-indigo-600/90 hover:from-blue-500 hover:to-indigo-500',
    border: 'border-blue-400/60',
    badge: 'bg-blue-950/50 text-blue-100',
    shapeLabel: 'Diamond',
  },
  C: {
    bg: 'from-amber-500/90 to-orange-600/90 hover:from-amber-400 hover:to-orange-500',
    border: 'border-amber-300/60',
    badge: 'bg-amber-950/50 text-amber-100',
    shapeLabel: 'Circle',
  },
  D: {
    bg: 'from-emerald-600/90 to-green-600/90 hover:from-emerald-500 hover:to-green-500',
    border: 'border-emerald-400/60',
    badge: 'bg-emerald-950/50 text-emerald-100',
    shapeLabel: 'Square',
  },
};

export function OptionShapeIcon({ optionKey, className = 'h-6 w-6' }: { optionKey: 'A' | 'B' | 'C' | 'D'; className?: string }) {
  if (optionKey === 'A') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <polygon points="12,3 22,20 2,20" />
      </svg>
    );
  }
  if (optionKey === 'B') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <polygon points="12,2 22,12 12,22 2,12" />
      </svg>
    );
  }
  if (optionKey === 'C') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </svg>
  );
}

export function AnswerOptionCard({
  optionKey,
  text,
  selected = false,
  disabled = false,
  revealedCorrect = false,
  revealedWrongSelection = false,
  dimmed = false,
  large = false,
  onClick,
}: AnswerOptionCardProps) {
  const style = OPTION_STYLES[optionKey];

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onClick}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      aria-label={`Option ${optionKey} (${style.shapeLabel}): ${text}`}
      className={`group relative flex w-full items-center gap-3.5 rounded-2xl border bg-gradient-to-br text-left transition-all shadow-lg ${
        style.bg
      } ${style.border} ${large ? 'p-5 sm:p-6 min-h-[96px]' : 'p-4 min-h-[72px]'} ${
        selected ? 'ring-4 ring-white shadow-cyan-400/30 scale-[1.01]' : ''
      } ${revealedCorrect ? 'ring-4 ring-emerald-300 brightness-110' : ''} ${
        revealedWrongSelection ? 'ring-4 ring-rose-300' : ''
      } ${dimmed ? 'opacity-45 grayscale-[30%]' : ''} ${
        disabled ? 'cursor-default' : 'cursor-pointer'
      }`}
    >
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl ${style.badge} ${
          large ? 'h-12 w-12' : 'h-10 w-10'
        }`}
      >
        <OptionShapeIcon optionKey={optionKey} className={large ? 'h-6 w-6' : 'h-5 w-5'} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-black/25 font-mono text-xs font-bold text-white">
            {optionKey}
          </span>
          <span className={`font-semibold text-white leading-snug ${large ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'}`}>
            {text}
          </span>
        </div>
      </div>

      {revealedCorrect && <CheckCircle2 className="h-7 w-7 shrink-0 text-white drop-shadow" />}
      {revealedWrongSelection && <XCircle className="h-7 w-7 shrink-0 text-white drop-shadow" />}
    </motion.button>
  );
}
