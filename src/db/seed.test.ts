import { describe, expect, it } from 'vitest';
import { nextPendingDay, orderedDays } from '../lib/cycle';
import { summarize } from '../lib/records';
import { formatSet } from '../lib/units';
import { buildSeed } from './seedData';

const seed = buildSeed(1000);
const byName = (name: string) => {
  const ex = seed.exercises.find((e) => e.name === name);
  if (!ex) throw new Error(`No existe "${name}"`);
  return ex;
};
const marks = (name: string) => {
  const ex = byName(name);
  const { last, record } = summarize(seed.sets.filter((s) => s.exerciseId === ex.id));
  return { last: last && formatSet(last, ex.loadType), record: record && formatSet(record, ex.loadType) };
};

describe('datos iniciales', () => {
  it('es un ciclo de 2 semanas con 5 días cada una', () => {
    expect(seed.cycle.weeks.map((w) => w.days.length)).toEqual([5, 5]);
    expect(orderedDays(seed.cycle)).toHaveLength(10);
  });

  it('el siguiente día pendiente es Semana 2 · Día 4', () => {
    const next = nextPendingDay(seed.cycle, seed.settings.cycleState)!;
    expect(next.label).toBe('Semana 2 · Día 4');
    expect(next.day.groups.map((g) => g.name)).toEqual(['Bíceps', 'Pecho alto']);
    const names = next.day.groups.flatMap((g) => g.items.map((it) => seed.exercises.find((e) => e.id === it.exerciseId)!.name));
    expect(names).toEqual([
      'Curl barra en polea', 'Predicador con barra W', 'Curl con mancuerna',
      'Press de banca inclinado con mancuerna', 'Vuelos parado con polea', 'Elevaciones con polea baja',
    ]);
  });

  it('todos los ejercicios del ciclo existen en el catálogo y no hay nombres repetidos', () => {
    const ids = new Set(seed.exercises.map((e) => e.id));
    for (const ref of orderedDays(seed.cycle))
      for (const g of ref.day.groups) for (const it of g.items) expect(ids.has(it.exerciseId)).toBe(true);
    expect(new Set(seed.exercises.map((e) => e.name)).size).toBe(seed.exercises.length);
  });

  it('un ejercicio que aparece en las dos semanas comparte un único historial', () => {
    const id = byName('Polea trasnuca').id;
    const uses = orderedDays(seed.cycle).filter((r) => r.day.groups.some((g) => g.items.some((it) => it.exerciseId === id)));
    expect(uses.map((r) => r.label)).toEqual(['Semana 1 · Día 1', 'Semana 2 · Día 1']);
    expect(seed.sets.filter((s) => s.exerciseId === id)).toHaveLength(1);
  });

  it('las variantes son ejercicios distintos', () => {
    expect(byName('Press de banca con barra').id).not.toBe(byName('Press de banca neutro con mancuerna').id);
    expect(byName('Sentadilla peso libre').id).not.toBe(byName('Sentadilla en Smith').id);
    expect(byName('Press militar con mancuerna').id).not.toBe(byName('Press militar en máquina polea').id);
    expect(byName('Abductores').id).not.toBe(byName('Aductores').id);
  });

  it('con marcas distintas conserva la mejor como récord y la de la Semana 2 como último registro', () => {
    expect(marks('Jalón al pecho')).toEqual({ last: '115 lb × 10', record: '115 lb × 12' });
    expect(marks('Curl barra en polea')).toEqual({ last: '18 kg × 10', record: '18 kg × 12' });
    expect(marks('Extensión de cuádriceps')).toEqual({ last: '110 lb × 11', record: '110 lb × 12' });
    expect(marks('Fondos peso libre')).toEqual({ last: '+15 kg × 14', record: '+15 kg × 14' });
    expect(marks('Máquina polea parado y de lado a lado')).toEqual({ last: '10 kg × 14', record: '10 kg × 14' });
  });

  it('respeta unidad y tipo de carga de cada ejercicio', () => {
    expect(marks('Vuelo en máquina con polea').last).toBe('120 lb × 12');
    expect(marks('Press de banca inclinado con mancuerna').last).toBe('26 kg/lado × 10');
    expect(marks('Dominadas con agarre ancho').last).toBe('+10 kg × 10');
    expect(marks('Elevación de piernas colgado').last).toBe('14 rep');
    expect(marks('Mancuerna de lado a lado inclinado').last).toBe('16 kg × 15');
    expect(marks('Sentadilla en Smith').last).toBeNull();
  });

  it('los registros base no tienen fecha ni sesión', () => {
    expect(seed.sets.every((s) => s.sessionId === null && s.date === null)).toBe(true);
    expect(seed.settings.weeklyGoal).toBe(5);
  });
});
