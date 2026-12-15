import { eyepieceLines, FOV, type SimResult, type SimState } from '../lib/sim';
import { rgbCss, wrap180 } from '../lib/optics';

export default function Eyepiece({
  sim,
  state,
  size = 220,
}: {
  sim: SimResult;
  state: SimState;
  size?: number;
}) {
  const lines = state.lampOn ? eyepieceLines(sim, state.telescope) : [];
  const blur = (1 - state.collFocus) * 13 + (1 - state.teleFocus) * 9;
  const centred = lines.filter((l) => Math.abs(l.x) < 0.04);
  const reflection = centred.find((l) => 'face' in l);

  return (
    <div className="select-none">
      <div
        className="relative overflow-hidden rounded-full border-[6px] border-slate-800 bg-black shadow-[0_0_0_3px_rgba(255,255,255,0.08),0_18px_40px_rgba(0,0,0,0.6)]"
        style={{ width: size, height: size }}
      >
        {/* field of view */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(30,40,55,0.55),rgba(0,0,0,0.98)_78%)]" />

        {lines.map((l, i) => {
          const w = Math.max(1.5, state.slit * 13) * (1 + blur * 0.05);
          return (
            <div
              key={i}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[2px]"
              style={{
                left: `${50 + l.x * 50}%`,
                width: w,
                height: '58%',
                background: 'face' in l ? (state.source === 'sodium' ? '#ffcc55' : '#fff') : rgbCss(l.nm, 1.25),
                filter: `blur(${blur}px)`,
                opacity: 'face' in l ? 0.85 : 0.35 + 0.65 * l.intensity,
                boxShadow: `0 0 ${8 + blur * 2}px ${'face' in l ? '#fff' : rgbCss(l.nm, 1)}`,
              }}
            />
          );
        })}

        {/* cross wires */}
        <div className="absolute left-1/2 top-[8%] h-[84%] w-px -translate-x-1/2 bg-white/55" />
        <div className="absolute top-1/2 left-[8%] h-px w-[84%] -translate-y-1/2 bg-white/40" />
        <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/50" />

        {/* rim shading */}
        <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_28px_14px_rgba(0,0,0,0.9)]" />
      </div>

      <div className="mt-2 space-y-0.5 text-center">
        <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400">
          Telescope eyepiece · FOV {FOV}°
        </div>
        {centred.length > 0 ? (
          <div className="text-[11px] font-semibold text-emerald-300">
            {reflection ? `Reflection ${reflection.face} on cross-wire`
              : `✓ line ${centred.flatMap((c) => 'nm' in c ? [c.nm.toFixed(1)] : []).join(', ')} nm on cross-wire`}
          </div>
        ) : lines.length ? (
          <div className="text-[11px] text-amber-300/90">
            image {wrap180(lines[0].x * (FOV / 2)) > 0 ? '→' : '←'} off cross-wire
          </div>
        ) : (
          <div className="text-[11px] text-slate-500">dark field – nothing in view</div>
        )}
      </div>
    </div>
  );
}
