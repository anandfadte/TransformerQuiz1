import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  BrainCircuit,
  Cpu,
  Gamepad2,
  GraduationCap,
  Layers,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';

const LEARNING_TOPICS = [
  'Tokenization & Embeddings',
  'Positional Encoding',
  'Self-Attention & Q/K/V',
  'Softmax & Multi-Head Attention',
  'Encoder & Decoder Blocks',
  'Masked & Cross-Attention',
  'Residual Connections & LayerNorm',
  'BERT, GPT & T5 Architectures',
];

export function LandingPage() {
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-16 space-y-16">
      {/* Hero Section */}
      <section className="grid gap-10 lg:grid-cols-12 items-center">
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Interactive Classroom AI Arena · 50+ Simultaneous Players
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
            Master <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">Transformer Architecture</span> Through Play.
          </h1>

          <p className="max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
            <strong>Transformer Quest</strong> transforms attention mechanisms, embeddings, and Encoder–Decoder workflows into fast-paced classroom competitions, hands-on visual simulations, and instant conceptual feedback.
          </p>

          <div className="flex flex-wrap gap-3.5 pt-2">
            <Link
              to="/join"
              className="gradient-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-cyan-500/20"
            >
              <Gamepad2 className="h-5 w-5" />
              Join a Game
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              to="/host"
              className="inline-flex items-center gap-2 rounded-2xl border border-indigo-400/40 bg-indigo-500/15 px-6 py-3.5 text-base font-bold text-indigo-100 hover:bg-indigo-500/25 transition-colors"
            >
              <GraduationCap className="h-5 w-5 text-indigo-300" />
              Host a Game
            </Link>

            <Link
              to="/practice"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/70 px-5 py-3.5 text-base font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white transition-colors"
            >
              <BookOpen className="h-5 w-5 text-cyan-400" />
              Individual Practice
            </Link>
          </div>
        </motion.div>

        {/* Animated Transformer Preview Card */}
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="lg:col-span-5"
        >
          <div className="glass-card-strong rounded-3xl p-6 space-y-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-cyan-400" />
                <span className="font-display text-sm font-bold text-white">
                  Live Attention Pulse
                </span>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                100% Local · No API Keys
              </span>
            </div>

            <div className="rounded-2xl border border-slate-700/80 bg-slate-950/70 p-4 space-y-3">
              <div className="text-xs text-slate-400">Example Attention Link</div>
              <div className="flex flex-wrap gap-1.5 text-sm font-semibold">
                {['The', 'cat', 'drank', 'milk', 'because', 'it', 'was', 'thirsty'].map((w) => (
                  <span
                    key={w}
                    className={`rounded-lg px-2 py-1 ${
                      w === 'cat'
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                        : w === 'it'
                        ? 'bg-purple-500/25 text-purple-200 border border-purple-400/50'
                        : 'bg-slate-800/80 text-slate-300'
                    }`}
                  >
                    {w}
                  </span>
                ))}
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-500"
                  animate={reducedMotion ? undefined : { width: ['35%', '85%', '60%'] }}
                  transition={{ duration: 4, repeat: Infinity, repeatType: 'reverse' }}
                  style={{ width: '65%' }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>"it" → "cat" (Synthetic Example)</span>
                <span className="font-mono text-cyan-300">+1,000 pts max</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
                <div className="font-display text-xl font-bold text-cyan-300">30</div>
                <div className="text-[11px] text-slate-400">Curated MCQs</div>
              </div>
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
                <div className="font-display text-xl font-bold text-indigo-300">5</div>
                <div className="text-[11px] text-slate-400">Activities</div>
              </div>
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
                <div className="font-display text-xl font-bold text-purple-300">7</div>
                <div className="text-[11px] text-slate-400">Simulations</div>
              </div>
            </div>

            <Link
              to="/playground"
              className="flex items-center justify-between rounded-xl border border-purple-400/35 bg-purple-500/15 px-4 py-3 text-sm font-semibold text-purple-100 hover:bg-purple-500/25 transition-colors"
            >
              <span>Launch Interactive Learning Playground</span>
              <ArrowRight className="h-4 w-4 text-purple-300" />
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Core Modes Grid */}
      <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Users,
            title: 'Live Classroom Arena',
            desc: 'Professors generate a 6-digit PIN & QR code. Up to 50+ students compete in real time with speed & streak bonuses.',
            color: 'text-cyan-400',
            to: '/join',
          },
          {
            icon: Cpu,
            title: 'Projector & Host Control',
            desc: 'Full-screen classroom projector mode with large typography, live answer counts, animated leaderboard & podium.',
            color: 'text-indigo-400',
            to: '/host',
          },
          {
            icon: Layers,
            title: '7 Visual Simulations',
            desc: 'Explore Tokenization, Embeddings, Positional Encoding, Self-Attention, Q/K/V, Multi-Head, and full Encoder–Decoder.',
            color: 'text-purple-400',
            to: '/playground',
          },
          {
            icon: Award,
            title: 'Analytics & Gap Detection',
            desc: '10 interactive analytics charts, rule-based revision recommendations, and one-click CSV reports for professors.',
            color: 'text-emerald-400',
            to: '/host',
          },
        ].map((card) => (
          <Link
            key={card.title}
            to={card.to}
            className="glass-card group rounded-2xl p-5 hover:border-cyan-400/45 transition-all"
          >
            <card.icon className={`h-7 w-7 ${card.color} mb-3 group-hover:scale-110 transition-transform`} />
            <h3 className="font-display text-lg font-bold text-white">{card.title}</h3>
            <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">{card.desc}</p>
          </Link>
        ))}
      </section>

      {/* About Transformer Quest & Learning Objectives */}
      <section id="about" className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-400">
              <Zap className="h-4 w-4" /> About Transformer Quest
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
              Designed for Beginner Engineering Students
            </h2>
          </div>
          <Link
            to="/practice"
            className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            Start Self-Paced Practice
          </Link>
        </div>

        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-4xl">
          Transformer Quest bridges the gap between foundational Machine Learning and modern Large Language Models. Using intuitive analogies, color-plus-shape accessible answers, and step-by-step interactive diagrams, students build strong mental models without getting lost in heavy matrix calculus.
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {LEARNING_TOPICS.map((topic) => (
            <div
              key={topic}
              className="rounded-xl border border-slate-700/80 bg-slate-900/60 px-3.5 py-2.5 text-xs font-semibold text-slate-200 flex items-center gap-2"
            >
              <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />
              {topic}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
