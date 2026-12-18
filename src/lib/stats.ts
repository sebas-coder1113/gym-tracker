import { addDays, weekStart } from './dates';
import type { Session } from './types';

/** Sesiones terminadas por semana (clave: lunes de esa semana). */
export function sessionsPerWeek(sessions: readonly Session[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of sessions) {
    if (s.status !== 'done') continue;
    const w = weekStart(s.date);
    out.set(w, (out.get(w) ?? 0) + 1);
  }
  return out;
}

/**
 * Racha de semanas seguidas que cumplen la meta. La semana en curso suma si ya
 * cumplió; si todavía no, no rompe la racha.
 */
export function weekStreak(perWeek: Map<string, number>, goal: number, today: string): number {
  if (goal <= 0) return 0;
  let week = weekStart(today);
  let streak = 0;
  if ((perWeek.get(week) ?? 0) >= goal) streak++;
  week = addDays(week, -7);
  while ((perWeek.get(week) ?? 0) >= goal) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

/** Últimas `n` semanas, de la más antigua a la actual. */
export function recentWeeks(perWeek: Map<string, number>, today: string, n: number): { week: string; count: number }[] {
  const current = weekStart(today);
  const out: { week: string; count: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const week = addDays(current, -7 * i);
    out.push({ week, count: perWeek.get(week) ?? 0 });
  }
  return out;
}

export function trainedDates(sessions: readonly Session[]): Set<string> {
  return new Set(sessions.filter((s) => s.status === 'done').map((s) => s.date));
}
