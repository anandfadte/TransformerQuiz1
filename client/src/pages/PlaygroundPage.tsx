import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Info,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';

type SimTab =
  | 'tokenization'
  | 'embeddings'
  | 'positional'
  | 'self-attention'
  | 'qkv'
  | 'multi-head'
  | 'architecture';

const SIM_TABS: Array<{ id: SimTab; title: string; badge: string }> = [
  { id: 'tokenization', title: '1. Tokenization', badge: 'Text → IDs' },
  { id: 'embeddings', title: '2. Embeddings', badge: 'IDs → Vectors' },
  { id: 'positional', title: '3. Positional Encoding', badge: 'Token Order' },
  { id: 'self-attention', title: '4. Self-Attention', badge: 'Heatmap' },
  { id: 'qkv', title: '5. Query, Key & Value', badge: 'Step-by-Step' },
  { id: 'multi-head', title: '6. Multi-Head Attention', badge: '4 Heads' },
  { id: 'architecture', title: '7. Full Architecture', badge: '14 Components' },
];

function SyntheticNotice({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
      <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
      <span>{text}</span>
    </div>
  );
}

// ---------- Simulation 01: Tokenization ----------
function TokenizationSim() {
  const [text, setText] = useState('Transformers understand language using self-attention!');

  const tokens = useMemo(() => {
    const raw = text.match(/[A-Za-z0-9]+|[^\sA-Za-z0-9]/g) || [];
    return raw.map((tok, i) => {
      // Deterministic synthetic ID for educational clarity
      let hash = 0;
      for (let c = 0; c < tok.length; c++) {
        hash = (hash * 31 + tok.charCodeAt(c)) % 9000;
      }
      return {
        index: i,
        text: tok,
        id: 1000 + hash,
      };
    });
  }, [text]);

  const colors = [
    'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
    'border-purple-400/50 bg-purple-500/15 text-purple-200',
    'border-indigo-400/50 bg-indigo-500/15 text-indigo-200',
    'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
    'border-amber-400/50 bg-amber-500/15 text-amber-200',
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Simulation 01 — Tokenization</h2>
        <p className="mt-1 text-sm text-slate-300">
          Before a Transformer reads text, it breaks sentences into smaller units called <strong>tokens</strong> (words, subwords, or punctuation) and assigns each token a numerical ID.
        </p>
      </div>

      <SyntheticNotice text="Simplified educational tokenization with synthetic token IDs. Real models use trained subword tokenizers (such as BPE or WordPiece) with vocabularies of 30,000–100,000+ tokens." />

      <div className="space-y-2">
        <label htmlFor="tok-input" className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Try entering your own sentence
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="tok-input"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            placeholder="Type any sentence..."
          />
          <button
            type="button"
            onClick={() => setText('The cat drank milk because it was thirsty.')}
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400"
          >
            Load Sample Sentence
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-700/80 bg-slate-900/70 p-4">
        <div className="mb-3 text-xs font-semibold text-slate-400">
          Output Tokens ({tokens.length} tokens)
        </div>
        <div className="flex flex-wrap gap-2.5">
          {tokens.map((t) => (
            <motion.div
              key={`${t.index}-${t.text}`}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`rounded-xl border px-3 py-2 ${colors[t.index % colors.length]}`}
            >
              <div className="text-sm font-bold">{t.text}</div>
              <div className="mt-0.5 font-mono text-[11px] opacity-80">ID: {t.id}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Simulation 02: Embeddings ----------
function EmbeddingsSim() {
  const sampleEmbeddings = [
    { token: 'cat', vec: [0.85, 0.72, -0.4, 0.62, 0.15, -0.22], x: 75, y: 24, group: 'Animal' },
    { token: 'dog', vec: [0.81, 0.68, -0.35, 0.59, 0.18, -0.19], x: 80, y: 31, group: 'Animal' },
    { token: 'milk', vec: [-0.25, 0.44, 0.88, -0.12, 0.71, 0.34], x: 28, y: 28, group: 'Food/Drink' },
    { token: 'water', vec: [-0.22, 0.41, 0.84, -0.09, 0.68, 0.29], x: 22, y: 36, group: 'Food/Drink' },
    { token: 'river', vec: [-0.4, -0.3, 0.78, 0.55, -0.2, 0.66], x: 26, y: 74, group: 'Nature' },
    { token: 'bank', vec: [0.12, -0.15, 0.22, 0.48, -0.45, 0.51], x: 54, y: 65, group: 'Context-dependent' },
  ];

  const [selected, setSelected] = useState(sampleEmbeddings[0]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Simulation 02 — Token Embeddings</h2>
        <p className="mt-1 text-sm text-slate-300">
          Neural networks cannot process raw words directly. An <strong>embedding layer</strong> maps each token into a numerical vector where words with similar meanings sit closer together in vector space.
        </p>
      </div>

      <SyntheticNotice text="Synthetic teaching example: Real Transformer embeddings have hundreds or thousands of dimensions (e.g., 768 dimensions) learned during training, shown here as 6-value vectors and a 2D projection." />

      <div className="flex flex-wrap gap-2">
        {sampleEmbeddings.map((item) => (
          <button
            key={item.token}
            type="button"
            onClick={() => setSelected(item)}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-all ${
              selected.token === item.token
                ? 'border-cyan-400 bg-cyan-500/25 text-white ring-2 ring-cyan-400/50'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            "{item.token}"
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-700/80 bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-white">
              Vector for "{selected.token}"
            </span>
            <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs text-indigo-300">
              {selected.group}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-2">
            {selected.vec.map((val, idx) => {
              const positive = val >= 0;
              const intensity = Math.min(1, Math.abs(val));
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-700 p-2 text-center"
                  style={{
                    backgroundColor: positive
                      ? `rgba(6, 182, 212, ${0.15 + intensity * 0.55})`
                      : `rgba(244, 63, 94, ${0.15 + intensity * 0.55})`,
                  }}
                >
                  <div className="text-[10px] text-slate-300">d{idx + 1}</div>
                  <div className="font-mono text-xs font-bold text-white">{val.toFixed(2)}</div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-400">
            Notice how "cat" and "dog" share similar positive/negative patterns across dimensions, while "milk" and "water" cluster in another region.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-700/80 bg-slate-900/70 p-4">
          <div className="mb-2 text-xs font-semibold text-slate-400">
            Simplified 2D Embedding Map
          </div>
          <svg viewBox="0 0 100 100" className="h-52 w-full rounded-xl bg-slate-950/70 border border-slate-800">
            <line x1="50" y1="5" x2="50" y2="95" stroke="#1e293b" strokeWidth="0.6" />
            <line x1="5" y1="50" x2="95" y2="50" stroke="#1e293b" strokeWidth="0.6" />
            {sampleEmbeddings.map((pt) => {
              const isSel = pt.token === selected.token;
              return (
                <g key={pt.token} onClick={() => setSelected(pt)} className="cursor-pointer">
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSel ? 4.5 : 3}
                    fill={isSel ? '#22d3ee' : '#818cf8'}
                    stroke="#ffffff"
                    strokeWidth={isSel ? 1 : 0}
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 5.5}
                    textAnchor="middle"
                    fontSize="5"
                    fill={isSel ? '#22d3ee' : '#cbd5e1'}
                    fontWeight={isSel ? 'bold' : 'normal'}
                  >
                    {pt.token}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}

// ---------- Simulation 03: Positional Encoding ----------
function PositionalSim() {
  const [tokens, setTokens] = useState(['Dog', 'bites', 'man']);

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= tokens.length) return;
    const copy = [...tokens];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setTokens(copy);
  };

  const joined = tokens.join(' ');
  const meaningHint =
    joined === 'Dog bites man'
      ? 'A dog is the actor; the man is bitten.'
      : joined === 'Man bites dog'
      ? 'Completely reversed meaning: a man is the actor!'
      : 'Rearranged word order shifts grammatical roles and meaning.';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Simulation 03 — Positional Encoding</h2>
        <p className="mt-1 text-sm text-slate-300">
          Because Transformers process all tokens in parallel rather than one-by-one, they add <strong>positional information</strong> to each token embedding so word order is preserved.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTokens(['Dog', 'bites', 'man'])}
          className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400"
        >
          Preset: "Dog bites man"
        </button>
        <button
          type="button"
          onClick={() => setTokens(['Man', 'bites', 'dog'])}
          className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400"
        >
          Preset: "Man bites dog"
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {tokens.map((tok, idx) => (
          <motion.div
            layout
            key={`${tok}-${idx}`}
            className="rounded-2xl border border-cyan-500/35 bg-slate-900/80 p-4 text-center space-y-2"
          >
            <div className="inline-block rounded-full bg-indigo-500/25 px-3 py-0.5 font-mono text-xs font-bold text-indigo-200">
              Position #{idx + 1}
            </div>
            <div className="font-display text-2xl font-bold text-white">{tok}</div>
            <div className="text-[11px] font-mono text-cyan-300">
              PE({idx + 1}) = [{Math.sin(idx + 1).toFixed(2)}, {Math.cos(idx + 1).toFixed(2)}]
            </div>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-30"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === tokens.length - 1}
                onClick={() => move(idx, 1)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-30"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-sm text-indigo-100">
        <strong>Current Sequence:</strong> "{joined}" — {meaningHint}
      </div>
    </div>
  );
}

// ---------- Simulation 04: Self-Attention ----------
function SelfAttentionSim() {
  const tokens = ['The', 'cat', 'drank', 'milk', 'because', 'it', 'was', 'thirsty'];
  // Synthetic illustrative attention matrix
  const matrix: number[][] = [
    [0.45, 0.35, 0.05, 0.05, 0.02, 0.03, 0.02, 0.03],
    [0.12, 0.42, 0.18, 0.08, 0.03, 0.10, 0.02, 0.05],
    [0.04, 0.32, 0.25, 0.28, 0.03, 0.04, 0.02, 0.02],
    [0.03, 0.14, 0.35, 0.38, 0.02, 0.04, 0.02, 0.02],
    [0.02, 0.15, 0.18, 0.12, 0.25, 0.14, 0.06, 0.08],
    [0.03, 0.58, 0.11, 0.14, 0.02, 0.02, 0.01, 0.09],
    [0.02, 0.20, 0.08, 0.05, 0.05, 0.35, 0.15, 0.10],
    [0.02, 0.44, 0.08, 0.06, 0.04, 0.22, 0.04, 0.10],
  ];

  const [selectedIdx, setSelectedIdx] = useState(5); // "it"
  const weights = matrix[selectedIdx];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Simulation 04 — Self-Attention</h2>
        <p className="mt-1 text-sm text-slate-300">
          Select any token below to see how much attention it pays to every token in the same sentence. Thicker lines represent higher attention weights.
        </p>
      </div>

      <SyntheticNotice text="Synthetic teaching example: Attention weights below are hand-crafted for classroom intuition, not extracted from a live neural network." />

      <div className="rounded-2xl border border-slate-700/80 bg-slate-900/75 p-4 space-y-4">
        <div className="flex flex-wrap justify-center gap-2">
          {tokens.map((tok, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setSelectedIdx(i)}
              className={`rounded-xl border px-3.5 py-2 text-sm font-bold transition-all ${
                selectedIdx === i
                  ? 'border-cyan-400 bg-cyan-500/25 text-white ring-2 ring-cyan-400/50'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-cyan-400/50'
              }`}
            >
              <div>{tok}</div>
              <div className="font-mono text-[10px] text-cyan-300">
                {Math.round(weights[i] * 100)}%
              </div>
            </button>
          ))}
        </div>

        {/* Curved connection visualization */}
        <svg viewBox="0 0 800 120" className="w-full h-28">
          {tokens.map((tok, i) => {
            const x1 = 50 + selectedIdx * 100;
            const x2 = 50 + i * 100;
            const w = weights[i];
            const midX = (x1 + x2) / 2;
            const archY = 105 - Math.min(95, Math.abs(x2 - x1) * 0.22 + 25);
            return (
              <g key={i}>
                <path
                  d={`M ${x1} 105 Q ${midX} ${archY} ${x2} 105`}
                  fill="none"
                  stroke="#22d3ee"
                  strokeOpacity={Math.max(0.12, w)}
                  strokeWidth={Math.max(1, w * 14)}
                />
                <circle cx={x2} cy="105" r="4" fill={i === selectedIdx ? '#a855f7' : '#38bdf8'} />
                <text x={x2} y="118" textAnchor="middle" fontSize="11" fill="#cbd5e1">
                  {tok}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Attention Heatmap */}
        <div>
          <div className="mb-2 text-xs font-semibold text-slate-400">
            Full 8×8 Self-Attention Heatmap (Row = Query token, Column = Key token)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] font-mono border-collapse">
              <thead>
                <tr>
                  <th className="p-1 text-left text-slate-400">Q \ K</th>
                  {tokens.map((t, i) => (
                    <th key={i} className="p-1 text-center text-slate-300">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tokens.map((rowTok, rIdx) => (
                  <tr
                    key={rIdx}
                    onClick={() => setSelectedIdx(rIdx)}
                    className={`cursor-pointer ${rIdx === selectedIdx ? 'ring-1 ring-cyan-400' : ''}`}
                  >
                    <td className="p-1 font-semibold text-slate-200">{rowTok}</td>
                    {matrix[rIdx].map((val, cIdx) => (
                      <td
                        key={cIdx}
                        className="p-1 text-center text-white rounded-sm"
                        style={{
                          backgroundColor: `rgba(6, 182, 212, ${Math.min(0.95, val * 1.45)})`,
                        }}
                      >
                        {val.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Simulation 05: Query, Key & Value ----------
function QkvSim() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const items = [
    { token: 'cat', rawScore: 2.1, weight: 0.60, valueVec: [0.9, 0.2] },
    { token: 'milk', rawScore: 1.0, weight: 0.20, valueVec: [0.1, 0.8] },
    { token: 'drank', rawScore: 0.7, weight: 0.15, valueVec: [0.4, 0.5] },
    { token: 'The', rawScore: -0.4, weight: 0.05, valueVec: [0.2, 0.1] },
  ];

  const outputVec = useMemo(() => {
    const d0 = items.reduce((s, it) => s + it.weight * it.valueVec[0], 0);
    const d1 = items.reduce((s, it) => s + it.weight * it.valueVec[1], 0);
    return [d0.toFixed(2), d1.toFixed(2)];
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Simulation 05 — Query, Key & Value</h2>
        <p className="mt-1 text-sm text-slate-300">
          Step through how a token ("it") creates a <strong>Query</strong>, compares it against every token's <strong>Key</strong>, applies <strong>Softmax</strong>, and blends their <strong>Value</strong> vectors.
        </p>
      </div>

      <SyntheticNotice text="Synthetic teaching example with simplified 2D vectors and illustrative scores." />

      <div className="flex flex-wrap gap-2">
        {[
          { s: 1 as const, label: 'Step 1: Q, K, V Vectors' },
          { s: 2 as const, label: 'Step 2: Compare Q · K' },
          { s: 3 as const, label: 'Step 3: Softmax Weights' },
          { s: 4 as const, label: 'Step 4: Weighted Value Output' },
        ].map((btn) => (
          <button
            key={btn.s}
            type="button"
            onClick={() => setStep(btn.s)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
              step === btn.s
                ? 'border-cyan-400 bg-cyan-500/25 text-white'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-cyan-500/35 bg-cyan-500/10 p-4">
          <div className="text-xs font-bold uppercase text-cyan-300">Query (Q) — Token "it"</div>
          <p className="mt-1 text-xs text-slate-300">Information "it" is seeking (who is thirsty?)</p>
          <div className="mt-3 rounded-lg bg-slate-900/80 p-2 font-mono text-sm text-cyan-200">
            Q("it") = [0.85, 0.25]
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-500/35 bg-indigo-500/10 p-4">
          <div className="text-xs font-bold uppercase text-indigo-300">Keys (K) — Relevance Tags</div>
          <div className="mt-2 space-y-1.5 text-xs">
            {items.map((it) => (
              <div key={it.token} className="flex justify-between rounded bg-slate-900/70 px-2.5 py-1">
                <span className="text-white font-semibold">{it.token}</span>
                <span className="font-mono text-indigo-200">
                  {step >= 2 ? `Score: ${it.rawScore}` : 'Key Ready'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-purple-500/35 bg-purple-500/10 p-4">
          <div className="text-xs font-bold uppercase text-purple-300">Values (V) & Weights</div>
          <div className="mt-2 space-y-1.5 text-xs">
            {items.map((it) => (
              <div key={it.token} className="flex justify-between rounded bg-slate-900/70 px-2.5 py-1">
                <span className="text-white font-semibold">
                  {it.token} [{it.valueVec.join(', ')}]
                </span>
                <span className="font-mono text-emerald-300">
                  {step >= 3 ? `${Math.round(it.weight * 100)}%` : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {step === 4 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-sm"
        >
          <div className="font-bold text-emerald-200">
            Final Weighted Attention Output for "it": [{outputVec.join(', ')}]
          </div>
          <p className="mt-1 text-xs text-slate-200">
            Because "cat" received 60% of the Softmax weight, its Value vector [0.9, 0.2] dominates the updated contextual representation of "it".
          </p>
        </motion.div>
      )}
    </div>
  );
}

// ---------- Simulation 06: Multi-Head Attention ----------
function MultiHeadSim() {
  const heads = [
    {
      id: 1,
      name: 'Head 1 — Entity Reference',
      focus: '"it" → "cat" (62%)',
      desc: 'Tracks which noun a pronoun refers to across the sentence.',
      pairs: ['it → cat (0.62)', 'thirsty → cat (0.48)'],
    },
    {
      id: 2,
      name: 'Head 2 — Action & Object',
      focus: '"drank" → "milk" (58%)',
      desc: 'Connects verbs with what is being acted upon.',
      pairs: ['drank → milk (0.58)', 'cat → drank (0.44)'],
    },
    {
      id: 3,
      name: 'Head 3 — Cause & Effect',
      focus: '"because" → "thirsty" (55%)',
      desc: 'Captures causal links between clauses.',
      pairs: ['because → thirsty (0.55)', 'drank → because (0.41)'],
    },
    {
      id: 4,
      name: 'Head 4 — Local Neighbors',
      focus: 'Adjacent token structure',
      desc: 'Attends strongly to immediate neighboring words.',
      pairs: ['The → cat (0.64)', 'was → thirsty (0.59)'],
    },
  ];

  const [activeHead, setActiveHead] = useState(heads[0]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Simulation 06 — Multi-Head Attention</h2>
        <p className="mt-1 text-sm text-slate-300">
          Instead of computing attention once, Transformers run multiple attention heads in parallel and combine their outputs.
        </p>
      </div>

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
        <span>
          <strong>Important Concept Note:</strong> Individual attention heads can learn different contextual patterns in parallel, but heads are <em>not guaranteed</em> to map cleanly to specific human grammatical rules. These 4 heads are synthetic teaching examples.
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-4">
        {heads.map((h) => (
          <button
            key={h.id}
            type="button"
            onClick={() => setActiveHead(h)}
            className={`rounded-xl border p-3 text-left transition-all ${
              activeHead.id === h.id
                ? 'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400/50'
                : 'border-slate-700 bg-slate-800/80 hover:border-cyan-400/40'
            }`}
          >
            <div className="text-xs font-bold text-cyan-300">Head {h.id}</div>
            <div className="mt-0.5 text-sm font-semibold text-white">{h.name.split('—')[1]}</div>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/75 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-white">{activeHead.name}</h3>
          <span className="rounded-full bg-indigo-500/25 px-3 py-1 text-xs font-semibold text-indigo-200">
            Strongest Focus: {activeHead.focus}
          </span>
        </div>
        <p className="text-sm text-slate-300">{activeHead.desc}</p>
        <div className="flex flex-wrap gap-2">
          {activeHead.pairs.map((p) => (
            <span
              key={p}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 font-mono text-xs text-cyan-200"
            >
              {p}
            </span>
          ))}
        </div>

        <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="rounded bg-cyan-500/20 px-2 py-1 text-cyan-200">Head 1</span>
          <span>+</span>
          <span className="rounded bg-indigo-500/20 px-2 py-1 text-indigo-200">Head 2</span>
          <span>+</span>
          <span className="rounded bg-purple-500/20 px-2 py-1 text-purple-200">Head 3</span>
          <span>+</span>
          <span className="rounded bg-emerald-500/20 px-2 py-1 text-emerald-200">Head 4</span>
          <ArrowRight className="h-4 w-4 text-slate-400" />
          <span className="rounded-lg border border-white/25 bg-gradient-to-r from-cyan-500/30 to-purple-500/30 px-3 py-1 font-bold text-white">
            Concatenate + Linear Projection
          </span>
        </div>
      </div>
    </div>
  );
}

// ---------- Simulation 07: Full Encoder-Decoder Architecture ----------
interface ArchComponent {
  id: string;
  step: number;
  label: string;
  side: 'encoder' | 'decoder' | 'output';
  purpose: string;
  explanation: string;
  example: string;
}

const ARCH_COMPONENTS: ArchComponent[] = [
  {
    id: 'input-tokens',
    step: 1,
    label: 'Input Tokens',
    side: 'encoder',
    purpose: 'Splits source text into discrete processing units.',
    explanation: 'Raw input text like "Hello world" is tokenized into token IDs before entering the model.',
    example: '"Hello world" → ["Hello", "world"]',
  },
  {
    id: 'token-embeddings',
    step: 2,
    label: 'Token Embeddings',
    side: 'encoder',
    purpose: 'Converts token IDs into dense numerical vectors.',
    explanation: 'Each token ID looks up a learned embedding vector capturing semantic traits.',
    example: '"Hello" → [0.42, -0.18, 0.77, ...]',
  },
  {
    id: 'positional-encoding',
    step: 3,
    label: 'Positional Encoding',
    side: 'encoder',
    purpose: 'Injects token sequence order into embeddings.',
    explanation: 'Adds position-dependent signals so the model distinguishes "Dog bites man" from "Man bites dog".',
    example: 'Position 1 gets PE(1); Position 2 gets PE(2)',
  },
  {
    id: 'enc-mha',
    step: 4,
    label: 'Multi-Head Self-Attention',
    side: 'encoder',
    purpose: 'Lets every input token exchange context with other input tokens.',
    explanation: 'Multiple attention heads compute Q/K/V weights in parallel to capture varied relationships.',
    example: '"it" attends strongly to "cat" in the source sentence.',
  },
  {
    id: 'enc-residual',
    step: 5,
    label: 'Residual Connections',
    side: 'encoder',
    purpose: 'Adds the sublayer input directly to its output (x + Sublayer(x)).',
    explanation: 'Creates shortcut pathways for gradients and preserves original features in deep stacks.',
    example: 'Original token signal + attention update.',
  },
  {
    id: 'enc-layernorm',
    step: 6,
    label: 'Layer Normalization',
    side: 'encoder',
    purpose: 'Stabilizes intermediate activations across features.',
    explanation: 'Keeps vector magnitudes balanced so training converges reliably.',
    example: 'Normalizes each token vector to mean 0, variance 1.',
  },
  {
    id: 'enc-ffn',
    step: 7,
    label: 'Feed-Forward Network',
    side: 'encoder',
    purpose: 'Applies nonlinear transformation independently to each token.',
    explanation: 'Two linear layers with an activation function refine each token representation.',
    example: 'Transforms attention-enriched vector for "cat".',
  },
  {
    id: 'encoder-output',
    step: 8,
    label: 'Encoder Output',
    side: 'encoder',
    purpose: 'Contextual representation of the entire source sequence.',
    explanation: 'Passed to the decoder as Keys and Values for cross-attention.',
    example: 'Rich contextual vectors for English input.',
  },
  {
    id: 'dec-masked-mha',
    step: 9,
    label: 'Masked Multi-Head Self-Attention',
    side: 'decoder',
    purpose: 'Attends only to previously generated output tokens.',
    explanation: 'Causal masking hides future tokens so next-token prediction stays honest during training.',
    example: 'When predicting "monde", decoder sees "Bonjour le" only.',
  },
  {
    id: 'dec-cross-attn',
    step: 10,
    label: 'Encoder-Decoder Cross-Attention',
    side: 'decoder',
    purpose: 'Connects decoder Queries to encoder Keys & Values.',
    explanation: 'Allows the decoder to focus on relevant parts of the source sentence while translating.',
    example: 'French "monde" attends to English "world".',
  },
  {
    id: 'dec-ffn',
    step: 11,
    label: 'Decoder Feed-Forward Network',
    side: 'decoder',
    purpose: 'Refines each decoder token representation.',
    explanation: 'Processes combined self-attention and cross-attention context through nonlinear layers.',
    example: 'Prepares representation for vocabulary projection.',
  },
  {
    id: 'linear-proj',
    step: 12,
    label: 'Linear Output Projection',
    side: 'output',
    purpose: 'Maps decoder vectors to vocabulary-sized logits.',
    explanation: 'Produces one raw score per candidate word in the model vocabulary.',
    example: 'Scores for ["Bonjour", "monde", "chat", ...]',
  },
  {
    id: 'softmax',
    step: 13,
    label: 'Softmax',
    side: 'output',
    purpose: 'Converts raw vocabulary logits into probabilities summing to 1.',
    explanation: 'Highlights the most likely next output tokens.',
    example: 'Logits [4.2, 1.1, -0.5] → Probabilities [94%, 4%, 2%]',
  },
  {
    id: 'output-probs',
    step: 14,
    label: 'Output Token Probabilities',
    side: 'output',
    purpose: 'Selects or samples the next output token.',
    explanation: 'Produces the translated or generated token step by step.',
    example: 'Selects "monde" (94% probability).',
  },
];

function ArchitectureSim() {
  const [activeStep, setActiveStep] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setActiveStep((prev) => (prev >= ARCH_COMPONENTS.length ? 1 : prev + 1));
    }, 1500);
    return () => clearInterval(id);
  }, [isPlaying]);

  const selected = ARCH_COMPONENTS.find((c) => c.step === activeStep) || ARCH_COMPONENTS[0];

  const encoderItems = ARCH_COMPONENTS.filter((c) => c.side === 'encoder');
  const decoderItems = ARCH_COMPONENTS.filter((c) => c.side === 'decoder');
  const outputItems = ARCH_COMPONENTS.filter((c) => c.side === 'output');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Simulation 07 — Original Transformer Architecture
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Click any of the 14 components or press Play to watch data flow through the Encoder–Decoder Transformer.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveStep((s) => Math.max(1, s - 1));
            }}
            aria-label="Previous Step"
            className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:border-cyan-400"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="gradient-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveStep((s) => (s >= ARCH_COMPONENTS.length ? 1 : s + 1));
            }}
            aria-label="Next Step"
            className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:border-cyan-400"
          >
            <SkipForward className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveStep(1);
            }}
            aria-label="Reset"
            className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:border-cyan-400"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Interactive Diagram */}
        <div className="lg:col-span-7 grid gap-3 sm:grid-cols-3 rounded-2xl border border-slate-700/80 bg-slate-900/75 p-4">
          {/* Encoder Column */}
          <div className="space-y-2">
            <div className="text-center text-xs font-bold uppercase tracking-wider text-indigo-300">
              Encoder Stack
            </div>
            {encoderItems.map((comp) => (
              <button
                key={comp.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStep(comp.step);
                }}
                className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${
                  activeStep === comp.step
                    ? 'border-cyan-400 bg-cyan-500/25 text-white ring-2 ring-cyan-400/50 scale-[1.02]'
                    : 'border-indigo-500/30 bg-indigo-500/10 text-slate-200 hover:border-cyan-400/50'
                }`}
              >
                <span className="mr-1.5 font-mono text-[10px] text-cyan-300">{comp.step}.</span>
                {comp.label}
              </button>
            ))}
          </div>

          {/* Decoder Column */}
          <div className="space-y-2 flex flex-col justify-center">
            <div className="text-center text-xs font-bold uppercase tracking-wider text-purple-300">
              Decoder Stack
            </div>
            {decoderItems.map((comp) => (
              <button
                key={comp.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStep(comp.step);
                }}
                className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                  activeStep === comp.step
                    ? 'border-cyan-400 bg-cyan-500/25 text-white ring-2 ring-cyan-400/50 scale-[1.02]'
                    : 'border-purple-500/30 bg-purple-500/10 text-slate-200 hover:border-cyan-400/50'
                }`}
              >
                <span className="mr-1.5 font-mono text-[10px] text-cyan-300">{comp.step}.</span>
                {comp.label}
              </button>
            ))}
          </div>

          {/* Output Head Column */}
          <div className="space-y-2 flex flex-col justify-center">
            <div className="text-center text-xs font-bold uppercase tracking-wider text-emerald-300">
              Output Head
            </div>
            {outputItems.map((comp) => (
              <button
                key={comp.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStep(comp.step);
                }}
                className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                  activeStep === comp.step
                    ? 'border-cyan-400 bg-cyan-500/25 text-white ring-2 ring-cyan-400/50 scale-[1.02]'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-slate-200 hover:border-cyan-400/50'
                }`}
              >
                <span className="mr-1.5 font-mono text-[10px] text-cyan-300">{comp.step}.</span>
                {comp.label}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Component Inspector */}
        <div className="lg:col-span-5 rounded-2xl border border-cyan-500/35 bg-slate-900/85 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-cyan-500/20 px-3 py-1 font-mono text-xs font-bold text-cyan-300">
                Component {selected.step} of {ARCH_COMPONENTS.length}
              </span>
              <span className="text-xs uppercase tracking-wider text-slate-400">
                {selected.side}
              </span>
            </div>
            <h3 className="font-display text-2xl font-bold text-white">{selected.label}</h3>
            <div>
              <div className="text-xs font-semibold uppercase text-cyan-300">Purpose</div>
              <p className="mt-1 text-sm text-slate-200">{selected.purpose}</p>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase text-indigo-300">
                Beginner-Friendly Explanation
              </div>
              <p className="mt-1 text-sm text-slate-300">{selected.explanation}</p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3">
              <div className="text-xs font-semibold uppercase text-emerald-300">
                Practical Example
              </div>
              <p className="mt-1 font-mono text-xs text-emerald-100">{selected.example}</p>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all duration-300"
              style={{ width: `${(selected.step / ARCH_COMPONENTS.length) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function PlaygroundPage() {
  const [activeTab, setActiveTab] = useState<SimTab>('tokenization');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/30 bg-purple-500/15 px-3 py-1 text-xs font-semibold text-purple-200">
            <Sparkles className="h-3.5 w-3.5" /> Interactive Transformer Learning Playground
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold text-white">
            Explore How Transformers Think
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Seven hands-on visual simulations designed for engineering students — no math overwhelm, 100% interactive.
          </p>
        </div>
      </div>

      {/* Simulation Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {SIM_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
              activeTab === tab.id
                ? 'border-cyan-400 bg-cyan-500/20 text-white shadow-lg shadow-cyan-500/10'
                : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-cyan-400/40 hover:text-white'
            }`}
          >
            <div className="text-xs font-bold">{tab.title}</div>
            <div className="text-[10px] text-cyan-300/80">{tab.badge}</div>
          </button>
        ))}
      </div>

      <div className="glass-card rounded-3xl p-5 sm:p-7">
        {activeTab === 'tokenization' && <TokenizationSim />}
        {activeTab === 'embeddings' && <EmbeddingsSim />}
        {activeTab === 'positional' && <PositionalSim />}
        {activeTab === 'self-attention' && <SelfAttentionSim />}
        {activeTab === 'qkv' && <QkvSim />}
        {activeTab === 'multi-head' && <MultiHeadSim />}
        {activeTab === 'architecture' && <ArchitectureSim />}
      </div>
    </div>
  );
}
