import { useState } from 'react';
import { formatNumber, parseNumber } from '../lib/units';

interface Props {
  value: number;
  onChange: (value: number) => void;
  /** Para lectores de pantalla: "Peso de la serie 2". */
  label: string;
  integer?: boolean;
  min?: number;
}

/** Casilla numérica: al tocarla se selecciona todo para escribir encima con el teclado de números. */
export function NumField({ value, onChange, label, integer, min = 0 }: Props) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      inputMode={integer ? 'numeric' : 'decimal'}
      enterKeyHint="done"
      aria-label={label}
      value={text ?? formatNumber(value)}
      onFocus={(e) => {
        setText(formatNumber(value));
        e.target.select();
      }}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseNumber(e.target.value);
        if (n !== null && n >= min) onChange(integer ? Math.round(n) : Math.round(n * 100) / 100);
      }}
      onBlur={() => setText(null)}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}
