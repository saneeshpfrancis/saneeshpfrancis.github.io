import { useCallback, useEffect, useMemo, useState } from 'react';
import SpectrometerCanvas from './three/Scene';
import { Btn, FineRow, Section, Slider, Toggle } from './ui/Controls';
import Eyepiece from './ui/Eyepiece';
import Readings, { type Recorded } from './ui/Readings';
import TopView from './ui/TopView';
import { computeSim, findMinDeviationAngle, type SimState } from './lib/sim';
import { SOURCES, clampTelescope, TELESCOPE_LIMIT, wrap180, wrap360 } from './lib/optics';

const DEFAULT: SimState = {
  telescope: -39,
  vernier: 0,
  table: 340,
  collFocus: 0.62,
  teleFocus: 0.68,
  slit: 0.3,
  prismOn: true,
  nPrism: 1.52,
  nMedium: 1.0,
  apex: 60,
  dispersion: 1,
  source: 'mercury',
  lampOn: true,
  showRays: true,
  showBeamCone: true,
};

const MEDIA = [
  { label: 'Air', n: 1.0 },
  { label: 'Water', n: 1.333 },
  { label: 'Glycerine', n: 1.473 },
  { label: 'Benzene', n: 1.501 },
];

const GLASSES = [
  { label: 'Crown', n: 1.517 },
  { label: 'Flint', n: 1.62 },
  { label: 'Dense flint', n: 1.72 },
  { label: 'Quartz', n: 1.458 },
];

export default function App() {
  const [state, setState] = useState<SimState>(DEFAULT);
  const [rec, setRec] = useState<Recorded>({ direct: null, minDev: null });
  const [showHints, setShowHints] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [panel, setPanel] = useState<'Controls' | 'Readings'>('Controls');

  const rotateVernier = (value: number, relative = false) => {
    setState((s) => {
      const delta = relative ? value : value - s.vernier;
      return {
        ...s,
        vernier: relative ? wrap360(s.vernier + delta) : value,
        table: wrap360(s.table + delta),
      };
    });
  };

  const set = useCallback(<K extends keyof SimState>(k: K, v: SimState[K]) => {
    setState((s) => ({ ...s, [k]: v }));
  }, []);

  const sim = useMemo(() => computeSim(state), [state]);

  // keyboard fine adjustment: ←/→ telescope, A/D prism table (Shift = 1°)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tgt = e.target as HTMLElement;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
      const step = e.shiftKey ? 1 : 1 / 60;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft') setState((s) => ({ ...s, telescope: clampTelescope(s.telescope - step) }));
      else if (k === 'arrowright') setState((s) => ({ ...s, telescope: clampTelescope(s.telescope + step) }));
      else if (k === 'a') setState((s) => ({ ...s, table: wrap360(s.table - step) }));
      else if (k === 'd') setState((s) => ({ ...s, table: wrap360(s.table + step) }));
      else if (k === 'p') setState((s) => ({ ...s, prismOn: !s.prismOn }));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const nudge = (key: 'telescope' | 'table') => (d: number) =>
    setState((s) => ({ ...s, [key]: key === 'telescope' ? clampTelescope(s.telescope + d) : wrap360(s.table + d) }));

  const snapMinDev = () => {
    const best = findMinDeviationAngle(state);
    if (isFinite(best.dev)) setState((s) => ({ ...s, table: wrap360(best.angle) }));
  };

  const pointTelescope = () => {
    const g = sim.groups[Math.floor(sim.groups.length / 2)];
    if (g.emergent !== null) set('telescope', clampTelescope(wrap180(g.emergent)));
  };

  return (
    <div className="lab relative h-screen w-screen overflow-hidden bg-[#16181d]">
      {/* ---------------- 3D viewport ---------------- */}
      <div className="apparatus absolute inset-0">
        <SpectrometerCanvas state={state} set={set} sim={sim} />
      </div>

      {/* ---------------- title ---------------- */}
      <div className="lab-title pointer-events-none absolute left-4 top-3 z-10">
        <h1 className="text-[15px] font-bold tracking-wide text-white drop-shadow">
          Prism Spectrometer · <span className="text-cyan-300">3D Virtual Lab</span>
        </h1>
        <p className="text-[11px] text-slate-400">
          Determination of the refractive index of a prism by the angle of minimum deviation
        </p>
      </div>

      <div className="panel-switch hidden gap-1 bg-slate-950 p-1">
        {(['Controls', 'Readings'] as const).map((name) => (
          <button
            key={name}
            aria-pressed={panel === name}
            aria-controls={name}
            onClick={() => setPanel(name)}
            className="h-11 flex-1 rounded-lg text-sm font-semibold text-slate-300 aria-pressed:bg-cyan-400/20 aria-pressed:text-cyan-200"
          >
            {name}
          </button>
        ))}
      </div>

      {/* ---------------- left instrument column ---------------- */}
      <div id="Readings" data-active={panel === 'Readings'} className="panel-scroll absolute bottom-3 left-4 top-16 z-10 flex w-[300px] flex-col gap-3 overflow-y-auto pr-1">
        <Readings
          sim={sim}
          state={state}
          rec={rec}
          showHints={showHints}
          onRecord={(k) => setRec((r) => ({ ...r, [k]: wrap360(state.telescope - state.vernier) }))}
          onClear={() => setRec({ direct: null, minDev: null })}
        />
        <div className="flex justify-center rounded-2xl border border-white/10 bg-slate-900/80 p-3 shadow-2xl backdrop-blur-md">
          <Eyepiece sim={sim} state={state} size={210} />
        </div>
        <TopView sim={sim} state={state} />
      </div>

      {/* compact readout for narrow screens */}
      <div className="live-angles hidden gap-2 bg-slate-900/85 px-3 py-2 font-mono text-[11px] text-cyan-200">
        <span>T {wrap360(state.telescope).toFixed(2)}°</span>
        <span className="text-slate-500">|</span>
        <span>P {state.table.toFixed(2)}°</span>
        <span className="text-slate-500">|</span>
        <span className="text-amber-200">
          D {sim.deviation !== null ? `${sim.deviation.toFixed(2)}°` : '—'}
        </span>
      </div>

      {/* ---------------- control panel ---------------- */}
      <div id="Controls" data-active={panel === 'Controls'} className="panel-scroll absolute right-0 top-0 z-10 h-full w-[86vw] max-w-[344px] space-y-3 overflow-y-auto border-l border-white/10 bg-slate-950/80 p-3 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-bold tracking-wide text-white">Controls</h2>
          <button
            onClick={() => {
              setState(DEFAULT);
              setRec({ direct: null, minDev: null });
            }}
            className="rounded-md border border-white/10 px-2 py-1 text-[10px] text-slate-300 hover:bg-white/10"
          >
            reset all
          </button>
        </div>

        <Section title="Light source & slit" icon="💡">
          <div className="grid grid-cols-2 gap-1.5">
            {Object.entries(SOURCES).map(([k, v]) => (
              <button
                key={k}
                onClick={() => set('source', k as SimState['source'])}
                className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition ${
                  state.source === k
                    ? 'border-cyan-400/60 bg-cyan-500/25 text-cyan-100'
                    : 'border-white/10 bg-slate-800/60 text-slate-300 hover:bg-slate-700/60'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <Toggle label="Lamp" value={state.lampOn} onChange={(v) => set('lampOn', v)} />
          <Slider
            label="Slit width"
            value={state.slit}
            min={0.05}
            max={1}
            step={0.01}
            display={`${(state.slit * 0.5).toFixed(2)} mm`}
            onChange={(v) => set('slit', v)}
            hint="A narrow slit gives sharper, better-resolved lines."
          />
        </Section>

        <Section title="Collimator" icon="🔭">
          <Slider
            label="Collimator focus (draw tube)"
            value={state.collFocus}
            min={0}
            max={1}
            display={`${(state.collFocus * 100).toFixed(0)} %`}
            onChange={(v) => set('collFocus', v)}
            hint="Focus for parallel rays: slide the slit to the focal plane of the objective. Watch the beam become parallel and the image sharp."
          />
          <div className="rounded-md bg-black/30 px-2 py-1 text-[10px] text-slate-400">
            Beam divergence:{' '}
            <span className="font-mono text-cyan-200">
              {((1 - state.collFocus) * 3.2).toFixed(2)}°
            </span>
            {state.collFocus > 0.93 && <span className="ml-1 text-emerald-300">· parallel ✓</span>}
          </div>
        </Section>

        <Section title="Telescope" icon="🎯">
          <Slider
            label="Rotate telescope"
            value={state.telescope}
            min={-TELESCOPE_LIMIT}
            max={TELESCOPE_LIMIT}
            step={0.05}
            display={`${wrap360(state.telescope).toFixed(2)}°`}
            onChange={(v) => set('telescope', v)}
            hint="Or drag the telescope directly in the 3D view."
          />
          <FineRow label="Fine adjustment (tangent screw)" onNudge={nudge('telescope')} />
          <Slider
            label="Telescope focus (eyepiece)"
            value={state.teleFocus}
            min={0}
            max={1}
            display={`${(state.teleFocus * 100).toFixed(0)} %`}
            onChange={(v) => set('teleFocus', v)}
            hint="Focus on infinity / on the cross-wires until the line is crisp."
          />
          <Btn onClick={pointTelescope} tone="primary">
            ⟲ Point telescope at the emergent beam
          </Btn>
        </Section>

        <Section title="Vernier table" icon="◎">
          <Slider
            label="Rotate vernier table"
            value={state.vernier}
            min={0}
            max={360}
            step={0.05}
            display={state.vernier.toFixed(2) + '°'}
            onChange={(v) => rotateVernier(v)}
            hint="Also turns the prism table. Keep the vernier fixed between readings."
          />
          <FineRow label="Fine adjustment" onNudge={(d) => rotateVernier(d, true)} />
        </Section>

        <Section title="Prism table" icon="🔺">
          <Slider
            label="Rotate prism table"
            value={state.table}
            min={0}
            max={360}
            step={0.05}
            display={`${state.table.toFixed(2)}°`}
            onChange={(v) => set('table', v)}
            hint="Turns the prism independently. You can also drag it in the 3D view."
          />
          <FineRow label="Fine adjustment (tangent screw)" onNudge={nudge('table')} />
          <Btn onClick={snapMinDev}>⤓ Set table to minimum-deviation position</Btn>
          <Btn tone="primary" onClick={() => setState((s) => ({
            ...s, table: 90, prismOn: true, lampOn: true, showRays: true, collFocus: 1,
          }))}>
            Align apex for both reflections
          </Btn>
          {sim.separation !== null && (
            <p className="text-center text-xs text-red-300">
              Ray separation 2A = {sim.separation.toFixed(2)}°
            </p>
          )}
          {sim.reflections.map(({ face, angle }) => (
            Math.abs(angle) <= TELESCOPE_LIMIT && (
              <Btn key={face} onClick={() => set('telescope', angle)}>
                Aim at reflection {face} · {wrap360(angle).toFixed(2)}°
              </Btn>
            )
          ))}
        </Section>

        <Section title="Prism" icon="💎">
          <Toggle
            label="Prism on table"
            value={state.prismOn}
            onChange={(v) => set('prismOn', v)}
            onText="PLACED"
            offText="REMOVED"
          />
          <Slider
            label="Refracting (apex) angle A"
            value={state.apex}
            min={30}
            max={75}
            step={0.5}
            display={`${state.apex.toFixed(1)}°`}
            onChange={(v) => set('apex', v)}
          />
          <Slider
            label="Refractive index of prism (n₂ at 589 nm)"
            value={state.nPrism}
            min={1.2}
            max={2.0}
            step={0.001}
            display={state.nPrism.toFixed(3)}
            onChange={(v) => set('nPrism', v)}
          />
          <div className="grid grid-cols-4 gap-1">
            {GLASSES.map((g) => (
              <button
                key={g.label}
                onClick={() => set('nPrism', g.n)}
                className="rounded-md border border-white/10 bg-slate-800/60 py-1 text-[9px] text-slate-300 hover:bg-slate-700/70"
              >
                {g.label}
              </button>
            ))}
          </div>
          <Slider
            label="Refractive index of surroundings (n₁)"
            value={state.nMedium}
            min={1.0}
            max={1.6}
            step={0.001}
            display={state.nMedium.toFixed(3)}
            onChange={(v) => set('nMedium', v)}
          />
          <div className="grid grid-cols-4 gap-1">
            {MEDIA.map((m) => (
              <button
                key={m.label}
                onClick={() => set('nMedium', m.n)}
                className="rounded-md border border-white/10 bg-slate-800/60 py-1 text-[9px] text-slate-300 hover:bg-slate-700/70"
              >
                {m.label}
              </button>
            ))}
          </div>
          <Slider
            label="Dispersive power (Cauchy B)"
            value={state.dispersion}
            min={0}
            max={3}
            step={0.05}
            display={state.dispersion.toFixed(2)}
            onChange={(v) => set('dispersion', v)}
            hint="Controls how widely the spectral lines separate."
          />
        </Section>

        <Section title="Display" icon="⚙️">
          <Toggle label="Show light rays" value={state.showRays} onChange={(v) => set('showRays', v)} />
          <Toggle
            label="Show beam width / divergence"
            value={state.showBeamCone}
            onChange={(v) => set('showBeamCone', v)}
          />
          <Toggle label="Show theory hints" value={showHints} onChange={setShowHints} />
        </Section>

        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <button
            onClick={() => setGuideOpen((o) => !o)}
            className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-300"
          >
            <span>📋 Procedure</span>
            <span>{guideOpen ? '−' : '+'}</span>
          </button>
          {guideOpen && (
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[11px] leading-snug text-slate-300">
              <li>Switch the lamp on and remove the prism from the table.</li>
              <li>
                Turn the telescope until the slit image sits on the cross-wire, then focus the
                collimator (parallel rays) and the telescope until the image is sharp.
              </li>
              <li>Record this <em>direct reading</em> from Vernier I.</li>
              <li>Place the prism so that light falls on one refracting face.</li>
              <li>
                Turn the telescope to catch the refracted spectrum, then slowly rotate the prism
                table. The image moves one way, stops, and turns back — that turning point is the
                minimum-deviation position.
              </li>
              <li>Use the fine tangent screws to bring the line exactly on the cross-wire.</li>
              <li>
                Record the min-dev reading. Dm = |difference of the two readings| and
                n = sin((A+Dm)/2) ⁄ sin(A/2).
              </li>
              <li>
                Change the surrounding medium (n₁) and note how Dm — and hence the measured
                relative index — changes.
              </li>
            </ol>
          )}
        </div>

        <div className="space-y-1 pb-2 text-center text-[10px] leading-relaxed text-slate-500">
          <p>Drag in the 3D view to orbit · scroll to zoom · drag the telescope or the prism to rotate them.</p>
          <p className="text-slate-400">
            Keys: <span className="font-mono text-cyan-300">← →</span> telescope ·{' '}
            <span className="font-mono text-cyan-300">A D</span> prism table ·{' '}
            <span className="font-mono text-cyan-300">Shift</span> = coarse 1° ·{' '}
            <span className="font-mono text-cyan-300">P</span> place/remove prism
          </p>
        </div>
      </div>
    </div>
  );
}
