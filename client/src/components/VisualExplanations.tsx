import { motion } from 'framer-motion';
import { ArrowRight, Landmark, Waves } from 'lucide-react';

interface VisualExplanationProps {
  visualType: string | null;
  revealed: boolean;
}

export function VisualExplanations({ visualType, revealed }: VisualExplanationProps) {
  if (!visualType) return null;

  if (visualType === 'cat-it-attention') {
    const tokens = ['The', 'cat', 'drank', 'milk', 'because', 'it', 'was', 'thirsty'];
    return (
      <div className="mt-4 rounded-2xl border border-cyan-500/30 bg-slate-900/75 p-4">
        <div className="mb-2 flex items-center justify-between text-xs text-cyan-300 font-medium">
          <span>Contextual Attention Visualization</span>
          <span className="text-slate-400">Synthetic teaching illustration</span>
        </div>

        <div className="relative pt-10 pb-2">
          {revealed && (
            <svg
              className="pointer-events-none absolute top-0 left-0 h-12 w-full"
              viewBox="0 0 800 60"
              preserveAspectRatio="none"
            >
              <motion.path
                d="M 555 54 Q 350 4 150 54"
                fill="none"
                stroke="#22d3ee"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="600"
                initial={{ strokeDashoffset: 600, opacity: 0 }}
                animate={{ strokeDashoffset: 0, opacity: 1 }}
                transition={{ duration: 0.9 }}
              />
              <circle cx="150" cy="54" r="5" fill="#22d3ee" />
              <circle cx="555" cy="54" r="5" fill="#a855f7" />
            </svg>
          )}

          <div className="flex flex-wrap justify-center gap-2">
            {tokens.map((tok, i) => {
              const isCat = tok === 'cat';
              const isIt = tok === 'it';
              return (
                <div
                  key={i}
                  className={`rounded-xl border px-3 py-1.5 text-sm font-semibold transition-all ${
                    revealed && isCat
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100 ring-2 ring-cyan-400/50 scale-105'
                      : isIt
                      ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300'
                  }`}
                >
                  {tok}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (visualType === 'dog-bites-man-positions') {
    const s1 = ['Dog', 'bites', 'man'];
    const s2 = ['Man', 'bites', 'dog'];
    return (
      <div className="mt-4 rounded-2xl border border-indigo-500/30 bg-slate-900/75 p-4 space-y-3">
        <div className="text-xs font-medium text-indigo-300">
          Positional Encoding Comparison — Same Tokens, Different Positions
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { label: 'Sentence A', tokens: s1, accent: 'border-cyan-400/40 bg-cyan-500/10' },
            { label: 'Sentence B', tokens: s2, accent: 'border-amber-400/40 bg-amber-500/10' },
          ].map((item, sIdx) => (
            <div key={item.label} className={`rounded-xl border p-3 ${item.accent}`}>
              <div className="mb-2 text-xs font-semibold text-slate-300">{item.label}</div>
              <div className="flex items-center gap-2">
                {item.tokens.map((t, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: (sIdx * 3 + idx) * 0.08 }}
                    className="flex flex-col items-center rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5"
                  >
                    <span className="font-mono text-[10px] text-cyan-400">Pos {idx + 1}</span>
                    <span className="text-sm font-bold text-white">{t}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (visualType === 'en-fr-translation') {
    return (
      <div className="mt-4 rounded-2xl border border-purple-500/30 bg-slate-900/75 p-4">
        <div className="mb-3 text-xs font-medium text-purple-300">
          Original Encoder–Decoder Translation Flow
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-center">
            <div className="text-[10px] uppercase text-cyan-300">Source Input</div>
            <div className="font-semibold text-white">"Hello world"</div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
          <motion.div
            animate={revealed ? { scale: [1, 1.05, 1] } : undefined}
            transition={{ duration: 1.2, repeat: revealed ? 1 : 0 }}
            className="rounded-xl border border-indigo-400/50 bg-indigo-600/20 px-4 py-2 text-center"
          >
            <div className="text-[10px] uppercase text-indigo-300">Encoder</div>
            <div className="font-semibold text-white">Context Vectors</div>
          </motion.div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
          <motion.div
            animate={revealed ? { scale: [1, 1.05, 1] } : undefined}
            transition={{ duration: 1.2, delay: 0.3, repeat: revealed ? 1 : 0 }}
            className="rounded-xl border border-purple-400/50 bg-purple-600/20 px-4 py-2 text-center"
          >
            <div className="text-[10px] uppercase text-purple-300">Decoder</div>
            <div className="font-semibold text-white">Cross-Attention</div>
          </motion.div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-center">
            <div className="text-[10px] uppercase text-emerald-300">Translated Output</div>
            <div className="font-semibold text-white">"Bonjour le monde"</div>
          </div>
        </div>
      </div>
    );
  }

  if (visualType === 'river-vs-account-bank') {
    return (
      <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-slate-900/75 p-4">
        <div className="mb-3 text-xs font-medium text-emerald-300">
          Contextual Embeddings: Same Word ("bank"), Different Meanings
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
              <Waves className="h-6 w-6" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">"river <span className="text-cyan-300 underline">bank</span>"</div>
              <div className="text-xs text-slate-300">
                Attends to <strong>river</strong> → natural shoreline context
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Landmark className="h-6 w-6" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">"<span className="text-amber-300 underline">bank</span> account"</div>
              <div className="text-xs text-slate-300">
                Attends to <strong>account</strong> → financial institution context
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
