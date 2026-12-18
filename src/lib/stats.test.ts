import { describe, expect, it } from 'vitest';
import { monthGrid, weekStart } from './dates';
import { recentWeeks, sessionsPerWeek, weekStreak } from './stats';
import type { Session } from './types';

const session = (date: string, status: Session['status'] = 'done'): Session => ({
  id: date + Math.random(), date, status, startedAt: 0, finishedAt: 0, dayId: null, label: '', items: [], updatedAt: 0, deletedAt: null,
});
const many = (dates: string[]) => dates.map((d) => session(d));

describe('constancia', () => {
  it('la semana empieza el lunes', () => {
    expect(weekStart('2026-12-17')).toBe('2026-12-14'); // jueves
    expect(weekStart('2026-12-14')).toBe('2026-12-14'); // lunes
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // domingo
  });

  it('cuenta sesiones terminadas por semana', () => {
    const per = sessionsPerWeek([...many(['2026-12-14', '2026-12-15', '2026-12-20', '2026-12-21']), session('2026-12-16', 'active')]);
    expect(per.get('2026-12-14')).toBe(3);
    expect(per.get('2026-12-21')).toBe(1);
  });

  it('la racha cuenta semanas seguidas cumplidas y no se rompe por la semana en curso', () => {
    const per = new Map([['2026-11-23', 2], ['2026-11-30', 5], ['2026-12-07', 6], ['2026-12-14', 2]]);
    expect(weekStreak(per, 5, '2026-12-17')).toBe(2);
    per.set('2026-12-14', 5);
    expect(weekStreak(per, 5, '2026-12-17')).toBe(3);
    expect(weekStreak(per, 2, '2026-12-17')).toBe(4);
    expect(weekStreak(new Map(), 5, '2026-12-17')).toBe(0);
  });

  it('lista las últimas semanas hasta la actual', () => {
    const out = recentWeeks(new Map([['2026-12-07', 4]]), '2026-12-17', 3);
    expect(out).toEqual([
      { week: '2026-11-30', count: 0 }, { week: '2026-12-07', count: 4 }, { week: '2026-12-14', count: 0 },
    ]);
  });

  it('arma el calendario del mes de lunes a domingo', () => {
    const grid = monthGrid(2026, 11); // diciembre 2026 empieza en martes
    expect(grid[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
    expect(grid.every((row) => row.length === 7)).toBe(true);
  });
});
