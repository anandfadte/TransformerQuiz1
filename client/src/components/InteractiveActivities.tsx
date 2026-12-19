import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, CheckCircle2, Info, Sparkles } from 'lucide-react';

interface InteractiveActivityProps {
  activityType: string;
  activityConfig: Record<string, unknown> | null;
  revealed: boolean;
  disabled: boolean;
  allowInteractiveSliders?: boolean;
  onSubmitActivity: (payload: Record<string, unknown>) => void;
}

export function InteractiveActivities({
  activityType,
  activityConfig,
  revealed,
  disabled,
  allowInteractiveSliders = false,
  onSubmitActivity,
}: InteractiveActivityProps) {
  // Activity 01: Attention Click
  const [selectedToken, setSelectedToken] = useState<string | null>(null);

  // Activity 02: Order Components
  const initialOrder = useMemo(() => {
    const items = (activityConfig?.items as string[]) || [
      'Output Representation',
      'Feed-Forward Network',
      'Token Embedding and Positional Information',
      'Self-Attention',
    ];
    // Deterministic shuffled display for consistent start
    return [...items].sort((a, b) => a.length - b.length);
  }, [activityConfig]);
  const [orderList, setOrderList] = useState<string[]>(initialOrder);

  // Activity 03: QKV Match
  const [qkvMatches, setQkvMatches] = useState<Record<string, string>>({
    Query: '',
    Key: '',
    Value: '',
  });
  const [activeQkvRole, setActiveQkvRole] = useState<string>('Query');

  // Activity 04: Attention Weight Bar + Softmax sliders
  const defaultBars = useMemo(
    () =>
      (activityConfig?.bars as Array<{ token: string; weight: number; rawScore: number }>) || [
        { token: 'Cat', weight: 60, rawScore: 2.1 },
        { token: 'Milk', weight: 20, rawScore: 1.0 },
        { token: 'Drank', weight: 15, rawScore: 0.7 },
        { token: 'The', weight: 5, rawScore: -0.4 },
      ],
    [activityConfig]
  );
  const [rawScores, setRawScores] = useState<number[]>(defaultBars.map((b) => b.rawScore));
  const [selectedBarToken, setSelectedBarToken] = useState<string | null>(null);

  // Activity 05: Architecture Match
  const [archMatches, setArchMatches] = useState<Record<string, string>>({
    BERT: '',
    GPT: '',
    T5: '',
  });
  const [activeModel, setActiveModel] = useState<string>('BERT');

  useEffect(() => {
    setSelectedToken(null);
    setOrderList(initialOrder);
    setQkvMatches({ Query: '', Key: '', Value: '' });
    setSelectedBarToken(null);
    setArchMatches({ BERT: '', GPT: '', T5: '' });
    setRawScores(defaultBars.map((b) => b.rawScore));
  }, [activityType, initialOrder, defaultBars]);

  // Softmax calculation for Activity 04
  const softmaxWeights = useMemo(() => {
    if (!allowInteractiveSliders) {
      return defaultBars.map((b) => b.weight);
    }
    const maxScore = Math.max(...rawScores);
    const exps = rawScores.map((s) => Math.exp(s - maxScore));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => Math.round((e / sum) * 100));
  }, [rawScores, allowInteractiveSliders, defaultBars]);

  // 1. ACTIVITY 01: Attention Relationship Click
  if (activityType === 'attention-click') {
    const tokens = (activityConfig?.tokens as string[]) || [
      'The',
      'cat',
      'drank',
      'milk',
      'because',
      'it',
      'was',
      'thirsty',
    ];
    const weights =
      (activityConfig?.syntheticWeights as Array<{ token: string; weight: number }>) || [];

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/70 p-4">
          <p className="mb-3 text-xs text-cyan-300 font-medium">
            Tap the token that <span className="rounded bg-purple-500/30 px-1.5 py-0.5 text-purple-200 font-bold">"it"</span> most likely refers to:
          </p>

          {revealed && (
            <svg className="mb-2 h-10 w-full" viewBox="0 0 800 50" preserveAspectRatio="none">
              <motion.path
                d="M 555 46 Q 350 4 150 46"
                fill="none"
                stroke="#22d3ee"
                strokeWidth="4"
                strokeDasharray="600"
                initial={{ strokeDashoffset: 600 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 0.8 }}
              />
            </svg>
          )}

          <div className="flex flex-wrap justify-center gap-2.5">
            {tokens.map((tok, i) => {
              const isIt = tok === 'it';
              const isSelected = selectedToken === tok;
              const isCorrectTok = revealed && tok.toLowerCase() === 'cat';
              return (
                <button
                  key={i}
                  type="button"
                  disabled={disabled || isIt}
                  onClick={() => setSelectedToken(tok)}
                  className={`rounded-xl border px-3.5 py-2 text-sm sm:text-base font-semibold transition-all ${
                    isIt
                      ? 'border-purple-400 bg-purple-500/30 text-purple-100 cursor-default'
                      : isCorrectTok
                      ? 'border-emerald-400 bg-emerald-500/30 text-emerald-100 ring-2 ring-emerald-300'
                      : isSelected
                      ? 'border-cyan-400 bg-cyan-500/30 text-white ring-2 ring-cyan-400'
                      : 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-cyan-400/60 hover:bg-slate-700/80'
                  }`}
                >
                  {tok}
                </button>
              );
            })}
          </div>

          {!disabled && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                disabled={!selectedToken}
                onClick={() => onSubmitActivity({ selectedToken })}
                className="gradient-btn rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40"
              >
                Submit Selected Token {selectedToken ? `("${selectedToken}")` : ''}
              </button>
            </div>
          )}
        </div>

        {revealed && weights.length > 0 && (
          <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/75 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs text-amber-300">
              <Info className="h-4 w-4 shrink-0" />
              <span>
                Synthetic teaching example: Illustrative attention weights from "it", not actual model-generated weights.
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {weights.slice(0, 4).map((w) => (
                <div key={w.token} className="rounded-lg border border-slate-700/80 bg-slate-800/70 p-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-white">{w.token}</span>
                    <span className="text-cyan-300">{Math.round(w.weight * 100)}%</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-indigo-500"
                      style={{ width: `${Math.round(w.weight * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 2. ACTIVITY 02: Arrange Transformer Components
  if (activityType === 'order-components') {
    const moveItem = (index: number, delta: -1 | 1) => {
      const target = index + delta;
      if (target < 0 || target >= orderList.length) return;
      const copy = [...orderList];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      setOrderList(copy);
    };

    const correctOrder = [
      'Token Embedding and Positional Information',
      'Self-Attention',
      'Feed-Forward Network',
      'Output Representation',
    ];

    return (
      <div className="space-y-3 rounded-2xl border border-indigo-500/30 bg-slate-900/75 p-4">
        <div className="text-xs font-medium text-indigo-300">
          Arrange stages from Step 1 (Input) to Step 4 (Output) using the Up/Down controls or drag handles:
        </div>
        <div className="space-y-2">
          {orderList.map((item, idx) => {
            const isCorrectSpot = revealed && correctOrder[idx] === item;
            return (
              <div
                key={item}
                draggable={!disabled}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', String(idx))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (disabled) return;
                  const fromIdx = Number(e.dataTransfer.getData('text/plain'));
                  if (Number.isNaN(fromIdx) || fromIdx === idx) return;
                  const copy = [...orderList];
                  const [moved] = copy.splice(fromIdx, 1);
                  copy.splice(idx, 0, moved);
                  setOrderList(copy);
                }}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                  isCorrectSpot
                    ? 'border-emerald-400 bg-emerald-500/20'
                    : 'border-slate-700 bg-slate-800/90'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/25 font-mono text-xs font-bold text-indigo-200">
                    {idx + 1}
                  </span>
                  <span className="text-sm font-semibold text-white">{item}</span>
                </div>
                {!disabled && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${item} up`}
                      className="rounded-lg border border-slate-600 p-1.5 text-slate-300 hover:bg-slate-700 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === orderList.length - 1}
                      aria-label={`Move ${item} down`}
                      className="rounded-lg border border-slate-600 p-1.5 text-slate-300 hover:bg-slate-700 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!disabled && (
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => onSubmitActivity({ order: orderList })}
              className="gradient-btn rounded-xl px-6 py-2.5 text-sm font-bold text-white"
            >
              Submit Sequence Order
            </button>
          </div>
        )}
      </div>
    );
  }

  // 3. ACTIVITY 03: Query, Key, Value Library Matching
  if (activityType === 'qkv-match') {
    const roles = ['Query', 'Key', 'Value'];
    const descriptions = [
      'Catalogue information used to identify relevant books',
      'Actual information contained in the books',
      'Information you are searching for',
    ];
    const allAssigned = roles.every((r) => qkvMatches[r]);

    return (
      <div className="space-y-4 rounded-2xl border border-purple-500/30 bg-slate-900/75 p-4">
        <div className="text-xs font-medium text-purple-300">
          Select a role (Query, Key, or Value), then click its matching library analogy description:
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {roles.map((role) => (
            <button
              key={role}
              type="button"
              disabled={disabled}
              onClick={() => setActiveQkvRole(role)}
              className={`rounded-xl border p-3 text-left transition-all ${
                activeQkvRole === role
                  ? 'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400/50'
                  : 'border-slate-700 bg-slate-800/80'
              }`}
            >
              <div className="font-display text-sm font-bold text-white">{role}</div>
              <div className="mt-1 text-xs text-cyan-200 min-h-[32px]">
                {qkvMatches[role] ? qkvMatches[role] : 'Click a description below...'}
              </div>
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {descriptions.map((desc) => (
            <button
              key={desc}
              type="button"
              disabled={disabled}
              onClick={() => {
                setQkvMatches((prev) => ({ ...prev, [activeQkvRole]: desc }));
                const nextIdx = (roles.indexOf(activeQkvRole) + 1) % roles.length;
                setActiveQkvRole(roles[nextIdx]);
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-left text-sm text-slate-200 hover:border-cyan-400/60 hover:bg-slate-700/70 transition-colors"
            >
              {desc}
            </button>
          ))}
        </div>

        {revealed && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200 space-y-1"
          >
            <div className="font-bold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" /> Library Retrieval Flow
            </div>
            <div>
              Query ("What am I looking for?") compares with every Key ("Catalogue tags") → generates attention weights → retrieves a weighted combination of Values ("Book contents").
            </div>
          </motion.div>
        )}

        {!disabled && (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={!allAssigned}
              onClick={() => onSubmitActivity({ matches: qkvMatches })}
              className="gradient-btn rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40"
            >
              Submit Library Matches
            </button>
          </div>
        )}
      </div>
    );
  }

  // 4. ACTIVITY 04: Attention Weight Interpretation
  if (activityType === 'attention-weight-bar') {
    return (
      <div className="space-y-4 rounded-2xl border border-cyan-500/30 bg-slate-900/75 p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-cyan-300">
            Click the token bar with the largest weighting coefficient:
          </span>
          <span className="text-amber-300">Synthetic teaching example</span>
        </div>

        <div className="space-y-2.5">
          {defaultBars.map((bar, idx) => {
            const pct = softmaxWeights[idx];
            const isSelected = selectedBarToken === bar.token;
            const isCat = revealed && bar.token === 'Cat';
            return (
              <div key={bar.token} className="space-y-1">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelectedBarToken(bar.token)}
                  className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                    isCat
                      ? 'border-emerald-400 bg-emerald-500/20'
                      : isSelected
                      ? 'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400'
                      : 'border-slate-700 bg-slate-800/80 hover:border-cyan-400/50'
                  }`}
                >
                  <div className="flex justify-between text-sm font-semibold mb-1.5">
                    <span className="text-white">{bar.token}</span>
                    <span className="font-mono text-cyan-300">{pct}%</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-700/80 overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-cyan-400 to-indigo-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.4 }}
                    />
                  </div>
                </button>

                {allowInteractiveSliders && (
                  <div className="flex items-center gap-3 px-2 text-xs text-slate-400">
                    <span>Raw Score: {rawScores[idx].toFixed(1)}</span>
                    <input
                      type="range"
                      min={-2}
                      max={4}
                      step={0.1}
                      value={rawScores[idx]}
                      onChange={(e) => {
                        const next = [...rawScores];
                        next[idx] = Number(e.target.value);
                        setRawScores(next);
                      }}
                      className="flex-1 accent-cyan-400"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!disabled && (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={!selectedBarToken}
              onClick={() => onSubmitActivity({ selectedToken: selectedBarToken })}
              className="gradient-btn rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40"
            >
              Submit Selected Weight {selectedBarToken ? `(${selectedBarToken})` : ''}
            </button>
          </div>
        )}
      </div>
    );
  }

  // 5. ACTIVITY 05: Transformer Architecture Matching
  if (activityType === 'architecture-match') {
    const models = ['BERT', 'GPT', 'T5'];
    const archTypes = [
      'Encoder-only Transformer',
      'Decoder-only Transformer',
      'Encoder-decoder Transformer',
    ];
    const allMatched = models.every((m) => archMatches[m]);

    return (
      <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-slate-900/75 p-4">
        <div className="text-xs font-medium text-emerald-300">
          Select a model card (BERT, GPT, T5), then assign its Transformer architecture:
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {models.map((m) => (
            <button
              key={m}
              type="button"
              disabled={disabled}
              onClick={() => setActiveModel(m)}
              className={`rounded-xl border p-3 text-left transition-all ${
                activeModel === m
                  ? 'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400/50'
                  : 'border-slate-700 bg-slate-800/80'
              }`}
            >
              <div className="font-display text-base font-bold text-white">{m}</div>
              <div className="mt-1 text-xs text-cyan-200 min-h-[28px]">
                {archMatches[m] || 'Pick architecture below...'}
              </div>
            </button>
          ))}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {archTypes.map((arch) => (
            <button
              key={arch}
              type="button"
              disabled={disabled}
              onClick={() => {
                setArchMatches((prev) => ({ ...prev, [activeModel]: arch }));
                const next = models[(models.indexOf(activeModel) + 1) % models.length];
                setActiveModel(next);
              }}
              className="rounded-xl border border-slate-700 bg-slate-800/90 p-3 text-center text-xs font-semibold text-slate-200 hover:border-cyan-400/60"
            >
              {/* Mini Architecture Diagram */}
              <div className="mb-2 flex justify-center gap-1.5">
                {arch.includes('Encoder') && (
                  <span className="rounded bg-indigo-500/30 border border-indigo-400/50 px-2 py-1 text-[10px] text-indigo-200">
                    Encoder
                  </span>
                )}
                {arch.includes('Decoder') && (
                  <span className="rounded bg-purple-500/30 border border-purple-400/50 px-2 py-1 text-[10px] text-purple-200">
                    Decoder
                  </span>
                )}
              </div>
              {arch}
            </button>
          ))}
        </div>

        {revealed && (
          <div className="grid gap-2 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-2.5">
              <div className="font-bold text-indigo-200 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> BERT → Encoder-only
              </div>
              <p className="text-slate-300 mt-1">Bidirectional context understanding & classification.</p>
            </div>
            <div className="rounded-xl border border-purple-500/40 bg-purple-500/10 p-2.5">
              <div className="font-bold text-purple-200 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> GPT → Decoder-only
              </div>
              <p className="text-slate-300 mt-1">Autoregressive next-token text generation.</p>
            </div>
            <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-2.5">
              <div className="font-bold text-cyan-200 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> T5 → Encoder-decoder
              </div>
              <p className="text-slate-300 mt-1">Translation, summarization & text-to-text tasks.</p>
            </div>
          </div>
        )}

        {!disabled && (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={!allMatched}
              onClick={() => onSubmitActivity({ matches: archMatches })}
              className="gradient-btn rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-40"
            >
              Submit Architecture Matches
            </button>
          </div>
        )}
      </div>
    );
  }

  return null;
}
