import { rgbCss } from '../lib/optics';
import type { SimResult, SimState } from '../lib/sim';

const R = 23;

export default function TopView({ sim, state }: { sim: SimResult; state: SimState }) {
  const t = state.telescope * (Math.PI / 180);
  const tel = { x: Math.cos(t), y: Math.sin(t) };

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-3 shadow-2xl backdrop-blur-md">
      <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-300">
        Top view · ray diagram
      </h3>
      <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} className="w-full">
        {/* graduated circle */}
        <circle cx={0} cy={0} r={10} fill="#1c2026" stroke="#3d444d" strokeWidth={0.3} />
        <circle cx={0} cy={0} r={6.2} fill="#171a1f" stroke="#3d444d" strokeWidth={0.2} />
        {Array.from({ length: 72 }, (_, i) => {
          const a = (i * 5 * Math.PI) / 180;
          const maj = i % 6 === 0;
          return (
            <line
              key={i}
              x1={Math.cos(a) * 10}
              y1={Math.sin(a) * 10}
              x2={Math.cos(a) * (maj ? 8.9 : 9.4)}
              y2={Math.sin(a) * (maj ? 8.9 : 9.4)}
              stroke="#8b949e"
              strokeWidth={maj ? 0.28 : 0.15}
            />
          );
        })}

        {/* collimator (fixed at 180°) */}
        <g>
          <rect x={-20.5} y={-1.15} width={14} height={2.3} rx={1.1} fill="#31363d" stroke="#5c646d" strokeWidth={0.2} />
          <rect x={-21.6} y={-1.6} width={1.6} height={3.2} rx={0.4} fill="#7f8a94" />
          <text x={-14} y={-2.2} fontSize={1.7} fill="#93a3b3" textAnchor="middle">
            collimator
          </text>
        </g>

        {/* telescope */}
        <g transform={`rotate(${state.telescope})`}>
          <rect x={6.5} y={-1.15} width={13.5} height={2.3} rx={1.1} fill="#31363d" stroke="#7dd3fc" strokeWidth={0.25} />
          <rect x={19.4} y={-1.5} width={1.5} height={3} rx={0.4} fill="#9fb0bd" />
        </g>
        <text
          x={tel.x * 16}
          y={tel.y * 16 - 2.4}
          fontSize={1.7}
          fill="#7dd3fc"
          textAnchor="middle"
        >
          telescope
        </text>

        {/* rays */}
        {state.lampOn &&
          state.showRays &&
          sim.groups.map((g, gi) =>
            g.paths.map((p, pi) => (
              <polyline
                key={`${gi}-${pi}`}
                points={p.map((q) => `${q[0]},${q[1]}`).join(' ')}
                fill="none"
                stroke={rgbCss(g.nm, 1.2)}
                strokeWidth={pi === 0 ? 0.32 : 0.16}
                opacity={pi === 0 ? 0.95 : 0.4}
              />
            )),
          )}

        <defs>
          <marker id="reflection-arrow" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
            <path d="M0 0 L4 2 L0 4 Z" fill="#ff6464" />
          </marker>
        </defs>
        {state.showRays && sim.reflections.map(({ face, path }) => (
          <polyline key={face} points={path.map((p) => p.join(',')).join(' ')}
            fill="none" stroke="#ff6464" strokeWidth={0.34} markerEnd="url(#reflection-arrow)" />
        ))}

        {/* prism */}
        {sim.poly && (
          <polygon
            points={sim.poly.map((q) => `${q[0]},${q[1]}`).join(' ')}
            fill="rgba(160,220,255,0.16)"
            stroke="#bfefff"
            strokeWidth={0.28}
          />
        )}

        {/* prism table outline */}
        <circle cx={0} cy={0} r={5} fill="none" stroke="#6b7580" strokeWidth={0.2} strokeDasharray="0.6 0.6" />

        {/* deviation arc */}
        {sim.deviation !== null && state.prismOn && (
          <text x={0} y={R - 1.5} fontSize={2} fill="#fbbf24" textAnchor="middle">
            D = {sim.deviation.toFixed(2)}°
          </text>
        )}
      </svg>
      {sim.separation !== null && (
        <p className="text-center text-xs text-red-300">Reflected rays · 2A = {sim.separation.toFixed(2)}°</p>
      )}
    </div>
  );
}
