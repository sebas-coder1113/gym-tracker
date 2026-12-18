import type { Exercise, Session, SetEntry } from './types';
import { epley1RM, LOAD_TYPE_LABEL, usesWeight } from './units';

function cell(value: string | number | null): string {
  if (value === null) return '';
  const s = String(value);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const HEADER = [
  'Fecha', 'Sesión', 'Ejercicio', 'Grupo muscular', 'Serie', 'Peso', 'Unidad',
  'Tipo de carga', 'Repeticiones', '1RM estimado (Epley)', 'Tipo de registro',
];

/** Historial completo en CSV, una fila por serie, con el peso tal como se anotó. */
export function buildCsv(sets: readonly SetEntry[], exercises: readonly Exercise[], sessions: readonly Session[]): string {
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const sorted = [...sets].sort(
    (a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.createdAt - b.createdAt,
  );
  const counter = new Map<string, number>();
  const rows = sorted.map((s) => {
    const ex = exById.get(s.exerciseId);
    const session = s.sessionId ? sessionById.get(s.sessionId) : undefined;
    const key = `${s.sessionId ?? s.id}|${s.exerciseId}`;
    const n = (counter.get(key) ?? 0) + 1;
    counter.set(key, n);
    const weighted = ex ? usesWeight(ex.loadType) : true;
    const e1rm = ex && (ex.loadType === 'total' || ex.loadType === 'per_side') ? Math.round(epley1RM(s.weight, s.reps) * 10) / 10 : null;
    return [
      s.date,
      session?.label ?? null,
      ex?.name ?? 'Ejercicio eliminado',
      ex?.muscle ?? null,
      n,
      weighted ? s.weight : null,
      weighted ? s.unit : null,
      ex ? LOAD_TYPE_LABEL[ex.loadType] : null,
      s.reps,
      e1rm,
      s.sessionId ? 'Sesión' : 'Registro base',
    ].map(cell).join(',');
  });
  return [HEADER.map(cell).join(','), ...rows].join('\r\n') + '\r\n';
}
