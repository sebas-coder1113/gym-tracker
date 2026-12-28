import type { Cycle, CycleDay, CycleState, CycleWeek, SessionItem } from './types';

export interface DayRef {
  week: CycleWeek;
  day: CycleDay;
  weekIndex: number;
  dayIndex: number;
  label: string;
}

export function dayLabel(weekIndex: number, dayIndex: number): string {
  return `Semana ${weekIndex + 1} · Día ${dayIndex + 1}`;
}

/** Nombre de un día a partir de sus grupos: "Hombro + Espalda". Los ejercicios extra no cuentan. */
export function groupTitle(groups: readonly string[], fallback: string): string {
  const names = [...new Set(groups.filter((g) => g && g !== 'Extra'))];
  return names.length ? names.join(' + ') : fallback;
}

/** Todos los días del ciclo en orden. Los descansos no existen en el modelo. */
export function orderedDays(cycle: Cycle): DayRef[] {
  const out: DayRef[] = [];
  cycle.weeks.forEach((week, weekIndex) =>
    week.days.forEach((day, dayIndex) =>
      out.push({ week, day, weekIndex, dayIndex, label: dayLabel(weekIndex, dayIndex) }),
    ),
  );
  return out;
}

export function findDay(cycle: Cycle, dayId: string | null | undefined): DayRef | null {
  if (!dayId) return null;
  return orderedDays(cycle).find((r) => r.day.id === dayId) ?? null;
}

/**
 * Quita marcas de días que ya no existen y cierra la vuelta cuando no queda ningún día pendiente
 * (todos hechos o saltados). La vuelta cuenta como ciclo completado si se hizo al menos un día.
 */
export function normalizeState(cycle: Cycle, state: CycleState): CycleState {
  const ids = orderedDays(cycle).map((r) => r.day.id);
  const done = state.doneDayIds.filter((id) => ids.includes(id));
  // `?? []`: lo guardado antes de que existiera "saltar día" (y las copias viejas) no trae esta lista.
  const skipped = (state.skippedDayIds ?? []).filter((id) => ids.includes(id) && !done.includes(id));
  if (ids.length > 0 && done.length + skipped.length >= ids.length) {
    return { doneDayIds: [], skippedDayIds: [], cyclesCompleted: state.cyclesCompleted + (done.length > 0 ? 1 : 0) };
  }
  return { doneDayIds: done, skippedDayIds: skipped, cyclesCompleted: state.cyclesCompleted };
}

/**
 * Siguiente día pendiente: el primero, por orden, que no está hecho ni saltado en esta vuelta.
 * No depende del calendario: si falto un día, sigue siendo el mismo hasta que lo haga o lo salte.
 */
export function nextPendingDay(cycle: Cycle, state: CycleState): DayRef | null {
  const days = orderedDays(cycle);
  if (days.length === 0) return null;
  const resolved = new Set([...state.doneDayIds, ...(state.skippedDayIds ?? [])]);
  return days.find((r) => !resolved.has(r.day.id)) ?? days[0];
}

/** Marca un día como hecho. Si con eso se completan todos, empieza una vuelta nueva. */
export function completeDay(cycle: Cycle, state: CycleState, dayId: string | null): CycleState {
  const clean = normalizeState(cycle, state);
  if (!dayId || !findDay(cycle, dayId) || clean.doneDayIds.includes(dayId)) return clean;
  return normalizeState(cycle, { ...clean, doneDayIds: [...clean.doneDayIds, dayId] });
}

/** Vuelve a dejar un día pendiente, estuviera hecho o saltado. */
export function uncompleteDay(cycle: Cycle, state: CycleState, dayId: string): CycleState {
  const clean = normalizeState(cycle, state);
  return {
    ...clean,
    doneDayIds: clean.doneDayIds.filter((id) => id !== dayId),
    skippedDayIds: clean.skippedDayIds.filter((id) => id !== dayId),
  };
}

/** Salta un día: no queda como hecho, pero deja de pedirse en esta vuelta. Si era el último pendiente, empieza una vuelta nueva. */
export function skipDay(cycle: Cycle, state: CycleState, dayId: string): CycleState {
  const clean = normalizeState(cycle, state);
  if (!findDay(cycle, dayId) || clean.skippedDayIds.includes(dayId)) return clean;
  return normalizeState(cycle, {
    ...clean,
    doneDayIds: clean.doneDayIds.filter((id) => id !== dayId),
    skippedDayIds: [...clean.skippedDayIds, dayId],
  });
}

/** Ejercicios de un día listos para una sesión. */
export function buildSessionItems(day: CycleDay): SessionItem[] {
  return day.groups.flatMap((g) =>
    g.items.map((it) => ({ id: it.id, exerciseId: it.exerciseId, group: g.name, source: 'plan' as const })),
  );
}

/** Cuántas series pide un ejercicio en la sesión: las que se fijaron a mano o, si no, las de la última vez (mínimo una). */
export function targetSetCount(item: SessionItem, lastCount: number): number {
  return Math.max(1, Math.floor(item.targetSets ?? lastCount));
}

/** Copia una semana (con ids nuevos) y la inserta justo después de la original. */
export function duplicateWeek(cycle: Cycle, weekId: string, newId: () => string): Cycle {
  const index = cycle.weeks.findIndex((w) => w.id === weekId);
  if (index < 0) return cycle;
  const src = cycle.weeks[index];
  const copy: CycleWeek = {
    id: newId(),
    days: src.days.map((d) => ({
      id: newId(),
      groups: d.groups.map((g) => ({
        id: newId(),
        name: g.name,
        items: g.items.map((it) => ({ id: newId(), exerciseId: it.exerciseId })),
      })),
    })),
  };
  const weeks = [...cycle.weeks];
  weeks.splice(index + 1, 0, copy);
  return { ...cycle, weeks };
}

/** Mueve un elemento una posición arriba (-1) o abajo (+1). */
export function moveItem<T>(list: readonly T[], index: number, dir: -1 | 1): T[] {
  const out = [...list];
  const target = index + dir;
  if (index < 0 || index >= out.length || target < 0 || target >= out.length) return out;
  [out[index], out[target]] = [out[target], out[index]];
  return out;
}
