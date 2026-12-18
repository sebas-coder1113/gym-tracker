import type { Trend } from '../lib/records';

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
  return <span className="badge-record">🏆 Récord</span>;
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
