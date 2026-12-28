import { describe, expect, it } from 'vitest';
import {
  buildSessionItems, completeDay, duplicateWeek, moveItem, nextPendingDay, normalizeState, orderedDays, skipDay,
  targetSetCount, uncompleteDay,
} from './cycle';
import type { Cycle, CycleState } from './types';

function makeCycle(weeks = 2, days = 5): Cycle {
  return {
    id: 'main', name: 'Prueba', updatedAt: 0, deletedAt: null,
    weeks: Array.from({ length: weeks }, (_, w) => ({
      id: `w${w + 1}`,
      days: Array.from({ length: days }, (_, d) => ({
        id: `w${w + 1}d${d + 1}`,
        groups: [{ id: `w${w + 1}d${d + 1}g1`, name: 'Grupo', items: [{ id: `w${w + 1}d${d + 1}i1`, exerciseId: 'ex-a' }] }],
      })),
    })),
  };
}
const state = (doneDayIds: string[] = [], cyclesCompleted = 0, skippedDayIds: string[] = []): CycleState =>
  ({ doneDayIds, skippedDayIds, cyclesCompleted });

describe('avance del ciclo', () => {
  const cycle = makeCycle();

  it('empieza por Semana 1 · Día 1', () => {
    expect(nextPendingDay(cycle, state())?.label).toBe('Semana 1 · Día 1');
  });

  it('avanza por orden al completar días', () => {
    let s = state();
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      const next = nextPendingDay(cycle, s)!;
      seen.push(next.label);
      s = completeDay(cycle, s, next.day.id);
    }
    expect(seen).toEqual(['Semana 1 · Día 1', 'Semana 1 · Día 2', 'Semana 1 · Día 3', 'Semana 1 · Día 4']);
  });

  it('pasa de la Semana 1 a la Semana 2', () => {
    const s = state(['w1d1', 'w1d2', 'w1d3', 'w1d4', 'w1d5']);
    expect(nextPendingDay(cycle, s)?.label).toBe('Semana 2 · Día 1');
  });

  it('no depende del calendario: si no se completa nada, el pendiente sigue igual', () => {
    const s = state(['w1d1']);
    expect(nextPendingDay(cycle, s)?.day.id).toBe('w1d2');
    expect(nextPendingDay(cycle, normalizeState(cycle, s))?.day.id).toBe('w1d2');
  });

  it('si hago otro día, el que me salté sigue pendiente', () => {
    let s = state(['w1d1', 'w1d2', 'w1d3']);
    s = completeDay(cycle, s, 'w1d5');
    expect(nextPendingDay(cycle, s)?.day.id).toBe('w1d4');
    s = completeDay(cycle, s, 'w1d4');
    expect(nextPendingDay(cycle, s)?.day.id).toBe('w2d1');
  });

  it('repetir un día ya hecho no cambia el ciclo', () => {
    const s = state(['w1d1', 'w1d2']);
    expect(completeDay(cycle, s, 'w1d1')).toEqual(s);
  });

  it('al completar el último día cuenta un ciclo y vuelve a empezar', () => {
    const all = orderedDays(cycle).map((r) => r.day.id);
    let s = state(all.slice(0, -1));
    expect(nextPendingDay(cycle, s)?.label).toBe('Semana 2 · Día 5');
    s = completeDay(cycle, s, 'w2d5');
    expect(s).toEqual({ doneDayIds: [], skippedDayIds: [], cyclesCompleted: 1 });
    expect(nextPendingDay(cycle, s)?.label).toBe('Semana 1 · Día 1');
  });

  it('ignora días que no existen y permite desmarcar', () => {
    const s = state(['w1d1', 'borrado']);
    expect(normalizeState(cycle, s).doneDayIds).toEqual(['w1d1']);
    expect(completeDay(cycle, s, 'no-existe').doneDayIds).toEqual(['w1d1']);
    expect(completeDay(cycle, s, null).doneDayIds).toEqual(['w1d1']);
    expect(uncompleteDay(cycle, state(['w1d1', 'w1d2']), 'w1d1').doneDayIds).toEqual(['w1d2']);
  });

  it('un día saltado no cuenta como hecho, pero deja de pedirse', () => {
    // Hice los días 1 a 4 de la semana 1, falté al 5 y seguí con la semana 2.
    let s = completeDay(cycle, state(['w1d1', 'w1d2', 'w1d3', 'w1d4']), 'w2d1');
    expect(nextPendingDay(cycle, s)?.label).toBe('Semana 1 · Día 5');
    s = skipDay(cycle, s, 'w1d5');
    expect(s.doneDayIds).not.toContain('w1d5');
    expect(s.skippedDayIds).toEqual(['w1d5']);
    expect(nextPendingDay(cycle, s)?.label).toBe('Semana 2 · Día 2');
  });

  it('un día saltado se puede volver a dejar pendiente o hacerlo después', () => {
    const skipped = skipDay(cycle, state(['w1d1']), 'w1d2');
    expect(nextPendingDay(cycle, skipped)?.day.id).toBe('w1d3');
    expect(nextPendingDay(cycle, uncompleteDay(cycle, skipped, 'w1d2'))?.day.id).toBe('w1d2');
    const done = completeDay(cycle, skipped, 'w1d2');
    expect(done).toEqual(state(['w1d1', 'w1d2']));
    expect(skipDay(cycle, skipped, 'no-existe')).toEqual(skipped);
  });

  it('saltar el último día pendiente cierra la vuelta y cuenta el ciclo', () => {
    const all = orderedDays(cycle).map((r) => r.day.id);
    const s = skipDay(cycle, state(all.slice(0, -1)), 'w2d5');
    expect(s).toEqual({ doneDayIds: [], skippedDayIds: [], cyclesCompleted: 1 });
    expect(nextPendingDay(cycle, s)?.label).toBe('Semana 1 · Día 1');
  });

  it('una vuelta en la que se saltó todo no cuenta como ciclo completado', () => {
    const one = makeCycle(1, 2);
    const s = skipDay(one, skipDay(one, state(), 'w1d1'), 'w1d2');
    expect(s).toEqual({ doneDayIds: [], skippedDayIds: [], cyclesCompleted: 0 });
  });

  it('entiende el estado guardado antes de que existiera saltar día', () => {
    const old = { doneDayIds: ['w1d1'], cyclesCompleted: 2 } as CycleState;
    expect(nextPendingDay(cycle, old)?.day.id).toBe('w1d2');
    expect(normalizeState(cycle, old)).toEqual({ doneDayIds: ['w1d1'], skippedDayIds: [], cyclesCompleted: 2 });
  });

  it('un ciclo sin días no tiene pendiente', () => {
    expect(nextPendingDay(makeCycle(0, 0), state())).toBeNull();
  });
});

describe('edición del ciclo', () => {
  it('duplica una semana con ids nuevos y los mismos ejercicios', () => {
    let i = 0;
    const cycle = makeCycle(2, 2);
    const out = duplicateWeek(cycle, 'w1', () => `n${++i}`);
    expect(out.weeks.map((w) => w.id)).toEqual(['w1', 'n1', 'w2']);
    expect(out.weeks[1].days).toHaveLength(2);
    expect(out.weeks[1].days[0].groups[0].items[0].exerciseId).toBe('ex-a');
    const ids = orderedDays(out).map((r) => r.day.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(cycle.weeks).toHaveLength(2);
  });

  it('reordena sin salirse de la lista', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
  });

  it('arma los ejercicios de la sesión con el nombre de su grupo', () => {
    const items = buildSessionItems(makeCycle().weeks[0].days[0]);
    expect(items).toEqual([{ id: 'w1d1i1', exerciseId: 'ex-a', group: 'Grupo', source: 'plan' }]);
  });

  it('pide las series de la última vez, salvo que se hayan quitado o agregado a mano (mínimo una)', () => {
    const [item] = buildSessionItems(makeCycle().weeks[0].days[0]);
    expect(targetSetCount(item, 3)).toBe(3);
    expect(targetSetCount(item, 0)).toBe(1);
    expect(targetSetCount({ ...item, targetSets: 2 }, 3)).toBe(2);
    expect(targetSetCount({ ...item, targetSets: 4 }, 3)).toBe(4);
    expect(targetSetCount({ ...item, targetSets: 0 }, 3)).toBe(1);
  });
});
