import {
  indexFromMinDev,
  minDeviation,
  vernierReading,
  wrap180,
  wrap360,
} from '../lib/optics';
import type { SimResult, SimState } from '../lib/sim';

export type Recorded = { direct: number | null; minDev: number | null };

function Row({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[11px] text-slate-400">{k}</span>
      <span className={`font-mono text-[12px] ${tone ?? 'text-slate-100'}`}>{v}</span>
    </div>
  );
}

function ScaleWindow({ angle, label }: { angle: number; label: 'I' | 'II' }) {
  const base = Math.floor(angle * 2);
  return (
    <svg viewBox="0 0 264 80" className="w-full rounded-lg" aria-label={`Magnified Vernier ${label} and main scale`}>
      <rect width="264" height="80" fill="#d9c39e" />
      <rect y="40" width="264" height="40" fill="#e2e8f0" />
      <g fill="#19212b" textAnchor="middle" fontSize="12">
        <text x="132" y="12" fontSize="10">VERNIER {label}</text>
        {Array.from({ length: 31 }, (_, i) => {
          const x = 233 - i * 7 * 29 / 30;
          return (
            <g key={i}>
              <path d={`M${x} 40 V${i % 5 ? 31 : 26}`} stroke="currentColor" className="text-slate-900" />
              {i % 10 === 0 && <text x={x} y="23">{i}</text>}
            </g>
          );
        })}
        {Array.from({ length: 41 }, (_, i) => {
          const tick = base + i - 5;
          const x = 233 - (tick - angle * 2) * 7;
          return (
            <g key={i}>
              <path d={`M${x} 40 V${tick % 10 === 0 ? 62 : tick % 2 ? 50 : 56}`} stroke="#19212b" />
              {tick % 10 === 0 && <text x={x} y="75">{wrap360(tick / 2)}</text>}
            </g>
          );
        })}
      </g>
      <path d="M0 40 H264" stroke="#19212b" />
    </svg>
  );
}

export default function Readings({
  sim,
  state,
  rec,
  onRecord,
  onClear,
  showHints,
}: {
  sim: SimResult;
  state: SimState;
  rec: Recorded;
  onRecord: (k: 'direct' | 'minDev') => void;
  onClear: () => void;
  showHints: boolean;
}) {
  const angleI = state.telescope - state.vernier;
  const angleII = angleI + 180;
  const nRel = state.nPrism / state.nMedium;
  const sinA = nRel * Math.sin((state.apex / 2) * (Math.PI / 180));
  const dmTheory = sinA <= 1 ? minDeviation(state.apex, nRel) : null;
  const atMin =
    sim.deviation !== null && dmTheory !== null && Math.abs(sim.deviation - dmTheory) < 0.12;

  const dmMeasured =
    rec.direct !== null && rec.minDev !== null
      ? Math.abs(wrap180(rec.minDev - rec.direct))
      : null;
  const nMeasured = dmMeasured !== null ? indexFromMinDev(state.apex, dmMeasured) : null;
  const err =
    nMeasured !== null ? ((nMeasured - nRel) / nRel) * 100 : null;

  return (
    <div className="w-[290px] space-y-2 rounded-2xl border border-white/10 bg-slate-900/80 p-3 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-300">
          Circle readings
        </h2>
        <span className="rounded bg-slate-700/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
          LC 1′
        </span>
      </div>

      <div className="space-y-1 rounded-lg bg-black/30 p-2">
        <ScaleWindow label="I" angle={angleI} />
        <Row k="Vernier I" v={vernierReading(angleI).text} tone="text-cyan-200" />
        <ScaleWindow label="II" angle={angleII} />
        <Row k="Vernier II" v={vernierReading(angleII).text} tone="text-cyan-200" />
        <Row k="Telescope" v={`${wrap360(state.telescope).toFixed(2)}°`} />
        <Row k="Vernier table" v={wrap360(state.vernier).toFixed(2) + '°'} />
        <Row k="Prism table" v={`${wrap360(state.table).toFixed(2)}°`} />
      </div>

      <div className="space-y-1 rounded-lg bg-black/30 p-2">
        <Row
          k="Angle of incidence i₁"
          v={sim.incidence !== null ? `${sim.incidence.toFixed(2)}°` : '—'}
        />
        <Row
          k="Deviation D"
          v={sim.deviation !== null ? `${sim.deviation.toFixed(2)}°` : sim.tirAll ? 'T.I.R.' : '—'}
          tone={atMin ? 'text-emerald-300' : 'text-slate-100'}
        />
        {showHints && (
          <Row
            k="D min (theory)"
            v={dmTheory !== null ? `${dmTheory.toFixed(2)}°` : 'n·sin(A/2) > 1'}
            tone="text-amber-200/80"
          />
        )}
        <Row k="n prism / n medium" v={nRel.toFixed(4)} tone="text-slate-300" />
      </div>

      {atMin && (
        <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2 py-1.5 text-center text-[11px] font-semibold text-emerald-300">
          ✓ Minimum deviation position
        </div>
      )}
      {sim.tirAll && state.prismOn && (
        <div className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-2 py-1.5 text-center text-[11px] text-rose-200">
          Total internal reflection — no emergent beam
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <button
          onClick={() => onRecord('direct')}
          className="rounded-lg border border-white/10 bg-slate-700/60 px-2 py-1.5 text-[10px] font-semibold text-slate-100 hover:bg-slate-600/70"
        >
          Record direct ray
        </button>
        <button
          onClick={() => onRecord('minDev')}
          className="rounded-lg border border-cyan-400/30 bg-cyan-500/20 px-2 py-1.5 text-[10px] font-semibold text-cyan-100 hover:bg-cyan-400/30"
        >
          Record min-dev
        </button>
      </div>

      <div className="space-y-1 rounded-lg bg-black/30 p-2">
        <Row
          k="Direct reading"
          v={rec.direct !== null ? `${wrap360(rec.direct).toFixed(2)}°` : '—'}
        />
        <Row
          k="Min-dev reading"
          v={rec.minDev !== null ? `${wrap360(rec.minDev).toFixed(2)}°` : '—'}
        />
        <Row
          k="Dm = |difference|"
          v={dmMeasured !== null ? `${dmMeasured.toFixed(2)}°` : '—'}
          tone="text-amber-200"
        />
        <div className="my-1 border-t border-white/10" />
        <Row
          k="n = sin((A+Dm)/2) / sin(A/2)"
          v={nMeasured !== null ? nMeasured.toFixed(4) : '—'}
          tone="text-emerald-300 text-[13px]"
        />
        {err !== null && (
          <Row k="error vs set value" v={`${err >= 0 ? '+' : ''}${err.toFixed(2)} %`} tone="text-slate-400" />
        )}
      </div>

      <button
        onClick={onClear}
        className="w-full rounded-lg border border-white/10 px-2 py-1 text-[10px] text-slate-400 hover:text-slate-200"
      >
        clear recorded readings
      </button>
    </div>
  );
}
