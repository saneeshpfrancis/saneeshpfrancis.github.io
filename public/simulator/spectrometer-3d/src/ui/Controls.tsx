import type { ReactNode } from 'react';

export function Section({
  title,
  children,
  icon,
}: {
  title: string;
  children: ReactNode;
  icon?: string;
}) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <h3 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-300/90">
        {icon && <span className="text-sm">{icon}</span>}
        {title}
      </h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 0.01,
  onChange,
  display,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  display?: string;
  hint?: string;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-baseline justify-between text-[12px]">
        <span className="text-slate-200">{label}</span>
        <span className="font-mono text-[12px] text-cyan-200">{display ?? value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        className="slider w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      {hint && <p className="mt-1 text-[10px] leading-tight text-slate-400">{hint}</p>}
    </label>
  );
}

export function FineRow({
  label,
  onNudge,
}: {
  label: string;
  onNudge: (deltaDeg: number) => void;
}) {
  const steps = [
    { t: '−1°', d: -1 },
    { t: "−10′", d: -10 / 60 },
    { t: "−1′", d: -1 / 60 },
    { t: "+1′", d: 1 / 60 },
    { t: "+10′", d: 10 / 60 },
    { t: '+1°', d: 1 },
  ];
  return (
    <div>
      <div className="mb-1 text-[11px] text-slate-300">{label}</div>
      <div className="grid grid-cols-6 gap-1">
        {steps.map((s) => (
          <button
            key={s.t}
            onClick={() => onNudge(s.d)}
            className="rounded-md border border-white/10 bg-slate-700/60 py-1 text-[10px] font-medium text-slate-100 transition hover:border-cyan-300/60 hover:bg-cyan-500/25 active:scale-95"
          >
            {s.t}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({
  label,
  value,
  onChange,
  onText = 'ON',
  offText = 'OFF',
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  onText?: string;
  offText?: string;
}) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-slate-800/60 px-3 py-2 text-[12px] text-slate-100 transition hover:border-cyan-300/50"
    >
      <span>{label}</span>
      <span
        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider ${
          value ? 'bg-emerald-400/20 text-emerald-300' : 'bg-slate-500/20 text-slate-400'
        }`}
      >
        {value ? onText : offText}
      </span>
    </button>
  );
}

export function Btn({
  children,
  onClick,
  tone = 'default',
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: 'default' | 'primary' | 'danger';
}) {
  const tones = {
    default: 'border-white/10 bg-slate-700/60 hover:bg-slate-600/70 text-slate-100',
    primary: 'border-cyan-400/40 bg-cyan-500/20 hover:bg-cyan-400/30 text-cyan-100',
    danger: 'border-rose-400/30 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200',
  };
  return (
    <button
      onClick={onClick}
      className={`w-full rounded-lg border px-3 py-2 text-[11px] font-semibold transition active:scale-[0.98] ${tones[tone]}`}
    >
      {children}
    </button>
  );
}
