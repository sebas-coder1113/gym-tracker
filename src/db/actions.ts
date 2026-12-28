// Todas las escrituras a la base de datos pasan por aquí.
import { buildSessionItems, completeDay, findDay, skipDay, uncompleteDay } from '../lib/cycle';
import { todayISO } from '../lib/dates';
import type { Cycle, CycleState, Exercise, Session, SessionItem, SetEntry, Settings } from '../lib/types';
import { db as defaultDb, type GymDB } from './db';
import { buildSeed, CYCLE_ID, DESIGN_VERSION } from './seedData';

export const newId = (): string => crypto.randomUUID();

const DEFAULT_SETTINGS: Settings = buildSeed(0).settings;

export async function writeSettings(db: GymDB, patch: Partial<Settings>, now = Date.now()): Promise<void> {
  await db.meta.bulkPut(Object.entries(patch).map(([key, value]) => ({ key, value, updatedAt: now })));
}

export async function readSettings(db: GymDB): Promise<Settings> {
  const rows = await db.meta.toArray();
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Settings;
}

async function writeSeed(db: GymDB, now: number): Promise<void> {
  const seed = buildSeed(now);
  await db.exercises.bulkPut(seed.exercises);
  await db.cycles.put(seed.cycle);
  await db.sets.bulkPut(seed.sets);
  await writeSettings(db, seed.settings, now);
}

/** Carga la rutina inicial la primera vez que se abre la app. */
export async function ensureSeed(db: GymDB = defaultDb, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (await db.meta.get('seededAt')) return;
    await writeSeed(db, now);
  });
}

/**
 * Al abrir la app tras un rediseño: quien venía de la versión anterior (tema oscuro
 * por defecto) pasa una sola vez al tema claro del diseño nuevo. Después manda Perfil.
 */
export async function applyDesignDefaults(db: GymDB = defaultDb, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const row = await db.meta.get('uiVersion');
    if (typeof row?.value === 'number' && row.value >= DESIGN_VERSION) return;
    await writeSettings(db, { theme: 'light', uiVersion: DESIGN_VERSION }, now);
  });
}

/** Borra todo y vuelve a la rutina inicial. */
export async function resetAll(db: GymDB = defaultDb, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await writeSeed(db, now);
  });
}

async function getCycle(db: GymDB): Promise<Cycle> {
  const cycle = await db.cycles.get(CYCLE_ID);
  if (!cycle) throw new Error('No hay rutina cargada.');
  return cycle;
}

async function getActive(db: GymDB): Promise<Session | undefined> {
  const actives = await db.sessions.where('status').equals('active').toArray();
  return actives.find((s) => !s.deletedAt);
}

/** Al abrir la app: descarta una sesión de otro día que quedó abierta sin ninguna serie. */
export async function discardEmptyStaleSession(db: GymDB = defaultDb, today = todayISO()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const active = await getActive(db);
    if (!active || active.date === today) return;
    const sets = await db.sets.where('sessionId').equals(active.id).filter((s) => !s.deletedAt).count();
    if (sets === 0) await db.sessions.update(active.id, { deletedAt: Date.now(), updatedAt: Date.now() });
  });
}

/** Devuelve la sesión en curso o crea una para el día indicado. */
export async function ensureSession(dayId: string | null, db: GymDB = defaultDb, now = Date.now()): Promise<Session> {
  return db.transaction('rw', db.tables, async () => {
    const active = await getActive(db);
    if (active) return active;
    const cycle = await getCycle(db);
    const ref = findDay(cycle, dayId);
    const session: Session = {
      id: newId(),
      date: todayISO(),
      status: 'active',
      startedAt: now,
      finishedAt: null,
      dayId: ref?.day.id ?? null,
      label: ref?.label ?? 'Sesión libre',
      items: ref ? buildSessionItems(ref.day) : [],
      updatedAt: now,
      deletedAt: null,
    };
    await db.sessions.put(session);
    return session;
  });
}

export async function logSet(
  input: { dayId: string | null; exercise: Exercise; weight: number; reps: number },
  db: GymDB = defaultDb,
  now = Date.now(),
): Promise<SetEntry> {
  return db.transaction('rw', db.tables, async () => {
    const session = await ensureSession(input.dayId, db, now);
    const entry: SetEntry = {
      id: newId(),
      exerciseId: input.exercise.id,
      sessionId: session.id,
      date: session.date,
      weight: input.exercise.loadType === 'bodyweight' ? 0 : input.weight,
      unit: input.exercise.unit,
      reps: input.reps,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await db.sets.put(entry);
    return entry;
  });
}

export async function updateSet(id: string, patch: { weight: number; reps: number }, db: GymDB = defaultDb): Promise<void> {
  await db.sets.update(id, { ...patch, updatedAt: Date.now() });
}

export async function deleteSet(id: string, db: GymDB = defaultDb): Promise<void> {
  const now = Date.now();
  await db.sets.update(id, { deletedAt: now, updatedAt: now });
}

async function patchSession(db: GymDB, id: string, change: (s: Session) => Partial<Session>): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const s = await db.sessions.get(id);
    if (!s) return;
    await db.sessions.put({ ...s, ...change(s), updatedAt: Date.now() });
  });
}

/** Cambia el día de la sesión en curso. Lo ya registrado que no esté en el nuevo día queda como extra. */
export async function switchSessionDay(sessionId: string, dayId: string, db: GymDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const cycle = await getCycle(db);
    const ref = findDay(cycle, dayId);
    const session = await db.sessions.get(sessionId);
    if (!ref || !session) return;
    const items = buildSessionItems(ref.day);
    const planned = new Set(items.map((i) => i.exerciseId));
    const logged = await db.sets.where('sessionId').equals(sessionId).filter((s) => !s.deletedAt).toArray();
    const extras: SessionItem[] = [];
    for (const s of logged) {
      if (planned.has(s.exerciseId)) continue;
      planned.add(s.exerciseId);
      extras.push({ id: newId(), exerciseId: s.exerciseId, group: 'Extra', source: 'extra' });
    }
    await db.sessions.put({
      ...session,
      dayId: ref.day.id,
      label: ref.label,
      items: [...items, ...extras],
      updatedAt: Date.now(),
    });
  });
}

export async function substituteItem(sessionId: string, itemId: string, exerciseId: string, db: GymDB = defaultDb): Promise<void> {
  await patchSession(db, sessionId, (s) => ({
    items: s.items.map(({ targetSets, ...it }) =>
      it.id === itemId && it.exerciseId !== exerciseId
        // El sustituto vuelve a pedir las series de su propia última vez.
        ? { ...it, exerciseId, source: 'sub' as const, replacesExerciseId: it.replacesExerciseId ?? it.exerciseId }
        : targetSets === undefined ? it : { ...it, targetSets },
    ),
  }));
}

/** Fija cuántas series lleva un ejercicio en esta sesión (mínimo una). */
export async function setItemTargetSets(sessionId: string, itemId: string, targetSets: number, db: GymDB = defaultDb): Promise<void> {
  const count = Math.max(1, Math.floor(targetSets));
  await patchSession(db, sessionId, (s) => ({
    items: s.items.map((it) => (it.id === itemId ? { ...it, targetSets: count } : it)),
  }));
}

export async function addExtraItem(sessionId: string, exerciseId: string, db: GymDB = defaultDb): Promise<void> {
  await patchSession(db, sessionId, (s) => ({
    items: s.items.some((it) => it.exerciseId === exerciseId)
      ? s.items
      : [...s.items, { id: newId(), exerciseId, group: 'Extra', source: 'extra' as const }],
  }));
}

export async function removeItem(sessionId: string, itemId: string, db: GymDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const session = await db.sessions.get(sessionId);
    const item = session?.items.find((it) => it.id === itemId);
    if (!session || !item) return;
    const now = Date.now();
    await db.sets
      .where('sessionId').equals(sessionId)
      .filter((s) => s.exerciseId === item.exerciseId && !s.deletedAt)
      .modify({ deletedAt: now, updatedAt: now });
    await db.sessions.put({ ...session, items: session.items.filter((it) => it.id !== itemId), updatedAt: now });
  });
}

/** Guarda la sesión con su fecha y hace avanzar el ciclo. */
export async function finishSession(sessionId: string, date?: string, db: GymDB = defaultDb, now = Date.now()): Promise<CycleState> {
  return db.transaction('rw', db.tables, async () => {
    const session = await db.sessions.get(sessionId);
    const settings = await readSettings(db);
    if (!session || session.status === 'done') return settings.cycleState;
    const finalDate = date ?? session.date;
    await db.sessions.put({ ...session, date: finalDate, status: 'done', finishedAt: now, updatedAt: now });
    if (finalDate !== session.date) {
      await db.sets.where('sessionId').equals(sessionId).modify({ date: finalDate, updatedAt: now });
    }
    const cycleState = completeDay(await getCycle(db), settings.cycleState, session.dayId);
    await writeSettings(db, { cycleState }, now);
    return cycleState;
  });
}

/** Elimina una sesión y sus series (borrado suave). No cambia las marcas del ciclo. */
export async function deleteSession(sessionId: string, db: GymDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const now = Date.now();
    await db.sets.where('sessionId').equals(sessionId).modify({ deletedAt: now, updatedAt: now });
    await db.sessions.update(sessionId, { deletedAt: now, updatedAt: now });
  });
}

export async function saveExercise(exercise: Exercise, db: GymDB = defaultDb): Promise<void> {
  await db.exercises.put({ ...exercise, updatedAt: Date.now() });
}

/** Quita el ejercicio del catálogo y de la rutina. Su historial se conserva. */
export async function deleteExercise(exerciseId: string, db: GymDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const now = Date.now();
    await db.exercises.update(exerciseId, { deletedAt: now, updatedAt: now });
    const cycle = await getCycle(db);
    const weeks = cycle.weeks.map((w) => ({
      ...w,
      days: w.days.map((d) => ({
        ...d,
        groups: d.groups.map((g) => ({ ...g, items: g.items.filter((it) => it.exerciseId !== exerciseId) })),
      })),
    }));
    await db.cycles.put({ ...cycle, weeks, updatedAt: now });
  });
}

/** Guarda la rutina editada y limpia las marcas de días que ya no existan. */
export async function saveCycle(cycle: Cycle, db: GymDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const now = Date.now();
    const next = { ...cycle, updatedAt: now };
    await db.cycles.put(next);
    const settings = await readSettings(db);
    const ids = new Set(next.weeks.flatMap((w) => w.days.map((d) => d.id)));
    const doneDayIds = settings.cycleState.doneDayIds.filter((id) => ids.has(id));
    const before = settings.cycleState.skippedDayIds ?? [];
    const skippedDayIds = before.filter((id) => ids.has(id));
    if (doneDayIds.length !== settings.cycleState.doneDayIds.length || skippedDayIds.length !== before.length) {
      await writeSettings(db, { cycleState: { ...settings.cycleState, doneDayIds, skippedDayIds } }, now);
    }
  });
}

export type DayStatus = 'pending' | 'done' | 'skipped';

/** Marca a mano un día del ciclo como pendiente, hecho o saltado. Devuelve cómo queda el ciclo. */
export async function setDayStatus(dayId: string, status: DayStatus, db: GymDB = defaultDb): Promise<CycleState> {
  return db.transaction('rw', db.tables, async () => {
    const cycle = await getCycle(db);
    const { cycleState: current } = await readSettings(db);
    const cycleState = status === 'done'
      ? completeDay(cycle, current, dayId)
      : status === 'skipped' ? skipDay(cycle, current, dayId) : uncompleteDay(cycle, current, dayId);
    await writeSettings(db, { cycleState });
    return cycleState;
  });
}

export async function updateSettings(patch: Partial<Settings>, db: GymDB = defaultDb): Promise<void> {
  await writeSettings(db, patch);
}
