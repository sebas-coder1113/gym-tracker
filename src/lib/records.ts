import type { LoadType, SetEntry, Unit } from './types';
import { compareSets, convertWeight, epley1RM, type Liftable } from './units';

export type Trend = 'up' | 'same' | 'down' | 'new';

export function bestSet<T extends Liftable>(sets: readonly T[]): T | null {
  let best: T | null = null;
  for (const s of sets) if (!best || compareSets(s, best) > 0) best = s;
  return best;
}

/**
 * Récord personal: más peso que nunca, o el mismo peso con más repeticiones.
 * El primer registro de un ejercicio es la línea base, no cuenta como récord.
 */
export function isPersonalRecord(candidate: Liftable, previous: readonly Liftable[]): boolean {
  const best = bestSet(previous);
  return best !== null && compareSets(candidate, best) > 0;
}

/** Subió, igual o bajó frente al registro anterior (peso primero, luego repeticiones). */
export function trendVs(current: Liftable, previous: Liftable | null): Trend {
  if (!previous) return 'new';
  const c = compareSets(current, previous);
  return c > 0 ? 'up' : c < 0 ? 'down' : 'same';
}

export interface HistoryEntry {
  key: string;
  sessionId: string | null;
  date: string | null;
  sets: SetEntry[];
  best: SetEntry;
  /** Fue récord personal en su momento. */
  isRecord: boolean;
  /** Frente a la entrada anterior. */
  trend: Trend;
}

/**
 * Historial de un ejercicio, del más antiguo al más reciente. Cada sesión es una
 * entrada (con su mejor serie); cada registro base es una entrada propia sin fecha.
 */
export function buildHistory(sets: readonly SetEntry[]): HistoryEntry[] {
  const groups = new Map<string, SetEntry[]>();
  for (const s of sets) {
    const key = s.sessionId ?? `base:${s.id}`;
    const list = groups.get(key);
    if (list) list.push(s);
    else groups.set(key, [s]);
  }
  const entries: HistoryEntry[] = [];
  for (const [key, list] of groups) {
    list.sort((a, b) => a.createdAt - b.createdAt);
    entries.push({
      key,
      sessionId: list[0].sessionId,
      date: list[0].date,
      sets: list,
      best: bestSet(list)!,
      isRecord: false,
      trend: 'new',
    });
  }
  entries.sort(
    (a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.sets[0].createdAt - b.sets[0].createdAt,
  );
  let record: SetEntry | null = null;
  let prev: SetEntry | null = null;
  for (const e of entries) {
    e.isRecord = record !== null && compareSets(e.best, record) > 0;
    e.trend = trendVs(e.best, prev);
    if (!record || compareSets(e.best, record) > 0) record = e.best;
    prev = e.best;
  }
  return entries;
}

export interface ExerciseSummary {
  /** Mejor serie del registro más reciente. */
  last: SetEntry | null;
  /** Récord personal. */
  record: SetEntry | null;
}

/** Último registro y récord de un ejercicio, opcionalmente sin contar una sesión (la que está en curso). */
export function summarize(sets: readonly SetEntry[], excludeSessionId?: string | null): ExerciseSummary {
  const filtered = excludeSessionId ? sets.filter((s) => s.sessionId !== excludeSessionId) : sets;
  const history = buildHistory(filtered);
  return {
    last: history.length ? history[history.length - 1].best : null,
    record: bestSet(filtered),
  };
}

export interface RecordEvent {
  exerciseId: string;
  date: string;
  set: SetEntry;
  /** La marca que superó. */
  previous: SetEntry;
}

/**
 * Récords personales con fecha, del más reciente al más antiguo. Los registros
 * base no tienen fecha: sirven de marca a superar pero no aparecen como récord.
 */
export function recordEvents(setsByExercise: Iterable<readonly SetEntry[]>): RecordEvent[] {
  const out: RecordEvent[] = [];
  for (const sets of setsByExercise) {
    let record: SetEntry | null = null;
    for (const e of buildHistory(sets)) {
      if (e.isRecord && e.date && record) out.push({ exerciseId: e.best.exerciseId, date: e.date, set: e.best, previous: record });
      if (!record || compareSets(e.best, record) > 0) record = e.best;
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || b.set.createdAt - a.set.createdAt);
}

/**
 * Valor de una entrada del historial para ver el avance en el tiempo, en la unidad
 * del ejercicio: 1RM estimado si el peso anotado es toda la carga, repeticiones en
 * peso corporal y lastre en peso corporal con lastre.
 */
export function progressValue(entry: HistoryEntry, exercise: { unit: Unit; loadType: LoadType }): number {
  if (exercise.loadType === 'bodyweight') return entry.best.reps;
  const inUnit = (s: SetEntry) => convertWeight(s.weight, s.unit, exercise.unit);
  if (exercise.loadType === 'bodyweight_plus') return inUnit(entry.best);
  return Math.max(...entry.sets.map((s) => epley1RM(inUnit(s), s.reps)));
}
