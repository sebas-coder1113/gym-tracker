import { describe, expect, it } from 'vitest';
import { bestSet, buildHistory, isPersonalRecord, progressValue, recordEvents, summarize, trendVs } from './records';
import { formatGain } from './units';
import type { SetEntry, Unit } from './types';

let n = 0;
function set(weight: number, reps: number, opts: { unit?: Unit; session?: string | null; date?: string | null } = {}): SetEntry {
  n++;
  return {
    id: `s${n}`,
    exerciseId: 'ex',
    sessionId: opts.session ?? null,
    date: opts.date ?? null,
    weight,
    unit: opts.unit ?? 'kg',
    reps,
    createdAt: n,
    updatedAt: n,
    deletedAt: null,
  };
}
const kg = (weight: number, reps: number) => ({ weight, reps, unit: 'kg' as const });
const lb = (weight: number, reps: number) => ({ weight, reps, unit: 'lb' as const });

describe('récord personal', () => {
  const previous = [kg(18, 12), kg(18, 10), kg(16, 15)];

  it('es récord con más peso que nunca, aunque sean menos repeticiones', () => {
    expect(isPersonalRecord(kg(19, 6), previous)).toBe(true);
  });
  it('es récord con el mismo peso y más repeticiones', () => {
    expect(isPersonalRecord(kg(18, 13), previous)).toBe(true);
  });
  it('no es récord igualar la marca', () => {
    expect(isPersonalRecord(kg(18, 12), previous)).toBe(false);
  });
  it('no es récord hacer más repeticiones con menos peso', () => {
    expect(isPersonalRecord(kg(16, 30), previous)).toBe(false);
  });
  it('el primer registro de un ejercicio es la base, no un récord', () => {
    expect(isPersonalRecord(kg(50, 10), [])).toBe(false);
  });
  it('compara bien si el historial mezcla kg y lb', () => {
    // 120 lb son 54,43 kg
    expect(isPersonalRecord(kg(55, 5), [lb(120, 12)])).toBe(true);
    expect(isPersonalRecord(kg(54, 20), [lb(120, 12)])).toBe(false);
    expect(isPersonalRecord(lb(125, 1), [kg(54, 11), lb(120, 12)])).toBe(true);
  });
  it('en peso corporal (sin peso) cuenta hacer más repeticiones', () => {
    expect(isPersonalRecord(kg(0, 15), [kg(0, 14)])).toBe(true);
    expect(isPersonalRecord(kg(0, 14), [kg(0, 14)])).toBe(false);
  });
});

describe('mejor serie y tendencia', () => {
  it('la mejor serie es la de más peso; a igual peso, más repeticiones', () => {
    expect(bestSet([kg(18, 10), kg(20, 6), kg(20, 8), kg(15, 20)])).toEqual(kg(20, 8));
    expect(bestSet([])).toBeNull();
  });
  it('indica subió, igual o bajó frente al registro anterior', () => {
    expect(trendVs(kg(20, 8), kg(18, 12))).toBe('up');
    expect(trendVs(kg(18, 13), kg(18, 12))).toBe('up');
    expect(trendVs(kg(18, 12), kg(18, 12))).toBe('same');
    expect(trendVs(kg(18, 10), kg(18, 12))).toBe('down');
    expect(trendVs(kg(16, 20), kg(18, 12))).toBe('down');
    expect(trendVs(kg(18, 12), null)).toBe('new');
  });
});

describe('historial de un ejercicio', () => {
  it('con dos registros base conserva el mejor como récord y el segundo como último', () => {
    const sets = [set(115, 12, { unit: 'lb' }), set(115, 10, { unit: 'lb' })];
    const { last, record } = summarize(sets);
    expect(last).toMatchObject({ weight: 115, reps: 10 });
    expect(record).toMatchObject({ weight: 115, reps: 12 });
  });

  it('agrupa por sesión, ordena por fecha y marca récords y tendencia', () => {
    const sets = [
      set(18, 10),
      set(18, 11, { session: 'b', date: '2026-12-20' }),
      set(20, 8, { session: 'b', date: '2026-12-20' }),
      set(18, 12, { session: 'a', date: '2026-12-18' }),
      set(20, 8, { session: 'c', date: '2026-12-22' }),
      set(18, 9, { session: 'd', date: '2026-12-24' }),
    ];
    const h = buildHistory(sets);
    expect(h.map((e) => e.date)).toEqual([null, '2026-12-18', '2026-12-20', '2026-12-22', '2026-12-24']);
    expect(h.map((e) => `${e.best.weight}x${e.best.reps}`)).toEqual(['18x10', '18x12', '20x8', '20x8', '18x9']);
    expect(h.map((e) => e.isRecord)).toEqual([false, true, true, false, false]);
    expect(h.map((e) => e.trend)).toEqual(['new', 'up', 'up', 'same', 'down']);
    expect(h[2].sets).toHaveLength(2);
  });

  it('puede dejar fuera la sesión en curso', () => {
    const sets = [set(18, 10), set(25, 5, { session: 'activa', date: '2026-12-20' })];
    expect(summarize(sets, 'activa').last).toMatchObject({ weight: 18, reps: 10 });
    expect(summarize(sets, 'activa').record).toMatchObject({ weight: 18 });
    expect(summarize(sets).record).toMatchObject({ weight: 25 });
  });
});

describe('récords recientes y avance', () => {
  it('lista los récords con fecha, del más reciente al más antiguo, con la marca que superaron', () => {
    const base = set(20, 10);
    const a = set(20, 11, { session: 'a', date: '2026-12-01' });
    const b = set(22, 8, { session: 'b', date: '2026-12-08' });
    const worse = set(18, 12, { session: 'c', date: '2026-12-15' });
    const events = recordEvents([[base, a, b, worse]]);
    expect(events.map((e) => [e.date, e.set.id, e.previous.id])).toEqual([
      ['2026-12-08', b.id, a.id],
      ['2026-12-01', a.id, base.id],
    ]);
  });
  it('el primer registro y los registros base no aparecen como récord', () => {
    expect(recordEvents([[set(20, 10), set(25, 10)]])).toEqual([]);
    expect(recordEvents([[set(20, 10, { session: 'a', date: '2026-12-01' })]])).toEqual([]);
  });
  it('describe la mejora en peso o en repeticiones', () => {
    expect(formatGain(kg(22, 8), kg(20, 11))).toBe('+2 kg');
    expect(formatGain(kg(20, 12), kg(20, 11))).toBe('+1 rep');
    expect(formatGain(lb(130, 12), lb(120, 12))).toBe('+10 lb');
    expect(formatGain(kg(22.5, 8), kg(20, 8))).toBe('+2,5 kg');
  });
  it('mide el avance con 1RM estimado, repeticiones o lastre según el tipo de carga', () => {
    const [entry] = buildHistory([set(20, 15, { session: 'a', date: '2026-12-01' }), set(30, 1, { session: 'a', date: '2026-12-01' })]);
    expect(progressValue(entry, { unit: 'kg', loadType: 'total' })).toBe(30);
    expect(progressValue(entry, { unit: 'kg', loadType: 'bodyweight_plus' })).toBe(30);
    expect(progressValue(entry, { unit: 'kg', loadType: 'bodyweight' })).toBe(1);
  });
});
