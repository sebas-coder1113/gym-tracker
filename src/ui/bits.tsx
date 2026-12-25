import type { Trend } from '../lib/records';
import { Icon } from './Icon';

const TREND: Record<Trend, { symbol: string; label: string; cls: string }> = {
  up: { symbol: '▲', label: 'Subió', cls: 'up' },
  same: { symbol: '=', label: 'Igual', cls: 'same' },
  down: { symbol: '▼', label: 'Bajó', cls: 'down' },
  new: { symbol: '•', label: 'Primer registro', cls: 'same' },
};

/** Indicador frente a la sesión anterior: subió, igual o bajó. */
export function TrendBadge({ trend, withLabel }: { trend: Trend; withLabel?: boolean }) {
  const t = TREND[trend];
  return (
    <span className={`trend trend-${t.cls}`} title={t.label} aria-label={t.label}>
      {t.symbol}
      {withLabel && <span> {t.label}</span>}
    </span>
  );
}

export function RecordBadge() {
  return <span className="badge-record"><Icon name="trophy" size={14} />Récord</span>;
}

export function Segmented<T extends string | number>({
  value, options, onChange, label,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" className={o.value === value ? 'on' : ''} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Mini gráfica de línea sin ejes, para ver la tendencia de un vistazo. */
export function Sparkline({ values }: { values: number[] }) {
  const W = 84;
  const H = 32;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const flat = values.length < 2 || max === min;
  const x = (i: number) => 2 + (i / Math.max(values.length - 1, 1)) * (W - 4);
  const y = (v: number) => (flat ? H / 2 : H - 4 - ((v - min) / (max - min)) * (H - 8));
  const d = values.length < 2
    ? `M2,${H / 2} L${W - 2},${H / 2}`
    : values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg className={`icon spark${flat ? ' flat' : ''}`} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
