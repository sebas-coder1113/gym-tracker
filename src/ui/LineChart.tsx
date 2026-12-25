import { useState } from 'react';
import { formatNumber } from '../lib/units';

export interface ChartPoint {
  label: string;
  value: number;
  detail: string;
  record?: boolean;
}

const W = 340;
const H = 170;
const PAD = { top: 14, right: 14, bottom: 24, left: 38 };

/** Gráfico de línea sencillo, sin librerías. Tocar un punto muestra su detalle. */
export function LineChart({ points, unit }: { points: ChartPoint[]; unit: string }) {
  const [selected, setSelected] = useState<number | null>(null);
  if (points.length === 0) return <p className="empty">Aún no hay registros para graficar.</p>;

  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.15;
  min = Math.max(0, min - pad);
  max += pad;

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - ((v - min) / (max - min)) * innerH;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const ticks = [min, (min + max) / 2, max];
  const sel = selected !== null && selected < points.length ? selected : points.length - 1;

  return (
    <div className="chart">
      <div className="chart-readout">
        <b>{points[sel].detail}</b>
        <span>{points[sel].label}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Gráfico con ${points.length} registros, en ${unit}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="chart-tick" x={PAD.left - 6} y={y(t) + 4} textAnchor="end">{formatNumber(Math.round(t * 10) / 10)}</text>
          </g>
        ))}
        {points.length > 1 && (
          <path className="chart-area" d={`${path} L${x(points.length - 1).toFixed(1)},${PAD.top + innerH} L${x(0).toFixed(1)},${PAD.top + innerH} Z`} />
        )}
        <path className="chart-line" d={path} />
        {points.map((p, i) => (
          <g key={i} onClick={() => setSelected(i)}>
            <circle cx={x(i)} cy={y(p.value)} r={14} fill="transparent" />
            <circle className={`chart-dot${p.record ? ' record' : ''}${i === sel ? ' on' : ''}`} cx={x(i)} cy={y(p.value)} r={i === sel ? 6 : 4} />
          </g>
        ))}
        <text className="chart-tick" x={PAD.left} y={H - 6} textAnchor="start">{points[0].label}</text>
        {points.length > 1 && (
          <text className="chart-tick" x={W - PAD.right} y={H - 6} textAnchor="end">{points[points.length - 1].label}</text>
        )}
      </svg>
    </div>
  );
}
