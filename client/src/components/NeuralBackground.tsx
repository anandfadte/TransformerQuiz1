import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';

export function NeuralBackground() {
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  const nodes = useMemo(
    () => [
      { id: 1, x: 10, y: 18 },
      { id: 2, x: 25, y: 42 },
      { id: 3, x: 18, y: 74 },
      { id: 4, x: 48, y: 22 },
      { id: 5, x: 52, y: 58 },
      { id: 6, x: 76, y: 28 },
      { id: 7, x: 84, y: 66 },
      { id: 8, x: 64, y: 84 },
      { id: 9, x: 92, y: 20 },
    ],
    []
  );

  const edges = useMemo(
    () => [
      [0, 1],
      [1, 2],
      [0, 3],
      [1, 3],
      [1, 4],
      [2, 4],
      [3, 4],
      [3, 5],
      [4, 5],
      [4, 7],
      [5, 6],
      [5, 8],
      [6, 7],
      [6, 8],
    ],
    []
  );

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#070818]">
      <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]" />
      <div className="absolute top-1/3 -right-32 h-[28rem] w-[28rem] rounded-full bg-cyan-500/15 blur-[130px]" />
      <div className="absolute -bottom-32 left-1/3 h-96 w-96 rounded-full bg-purple-600/20 blur-[120px]" />

      <svg className="h-full w-full opacity-25" viewBox="0 0 100 100" preserveAspectRatio="none">
        {edges.map(([a, b], idx) => (
          <line
            key={idx}
            x1={nodes[a].x}
            y1={nodes[a].y}
            x2={nodes[b].x}
            y2={nodes[b].y}
            stroke="url(#neuralLineGrad)"
            strokeWidth="0.16"
          />
        ))}
        {nodes.map((n) => (
          <circle
            key={n.id}
            cx={n.x}
            cy={n.y}
            r="0.55"
            fill="#38bdf8"
            className={reducedMotion ? '' : 'animate-pulse'}
          />
        ))}
        <defs>
          <linearGradient id="neuralLineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.4" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
