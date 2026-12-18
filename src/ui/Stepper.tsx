import { useEffect, useRef, useState } from 'react';
import { formatNumber, parseNumber } from '../lib/units';

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  step: number;
  min?: number;
  /** Para lectores de pantalla: "peso", "repeticiones". */
  label: string;
  unit: string;
  integer?: boolean;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Botones grandes de − y + con el número en el centro. Tocar el número permite escribirlo. */
export function Stepper({ value, onChange, step, min = 0, label, unit, integer }: StepperProps) {
  const [text, setText] = useState<string | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const timers = useRef<{ wait?: number; repeat?: number; held: boolean }>({ held: false });

  const bump = (dir: number) => onChange(Math.max(min, round(valueRef.current + dir * step)));

  const stop = () => {
    window.clearTimeout(timers.current.wait);
    window.clearInterval(timers.current.repeat);
  };
  useEffect(() => stop, []);

  // Mantener presionado repite el cambio.
  const hold = (dir: number) => ({
    onPointerDown: () => {
      stop();
      timers.current.held = false;
      timers.current.wait = window.setTimeout(() => {
        timers.current.held = true;
        timers.current.repeat = window.setInterval(() => bump(dir), 90);
      }, 450);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      if (timers.current.held) timers.current.held = false;
      else bump(dir);
    },
  });

  return (
    <div className="stepper">
      <button type="button" className="step-btn" aria-label={`Menos ${label}`} {...hold(-1)}>−</button>
      <label className="step-value">
        <input
          inputMode={integer ? 'numeric' : 'decimal'}
          aria-label={label}
          value={text ?? formatNumber(value)}
          onFocus={(e) => {
            setText(formatNumber(value));
            e.target.select();
          }}
          onChange={(e) => {
            setText(e.target.value);
            const n = parseNumber(e.target.value);
            if (n !== null && n >= min) onChange(integer ? Math.round(n) : round(n));
          }}
          onBlur={() => setText(null)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="step-unit">{unit}</span>
      </label>
      <button type="button" className="step-btn" aria-label={`Más ${label}`} {...hold(1)}>+</button>
    </div>
  );
}
