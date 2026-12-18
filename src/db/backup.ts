import type { Cycle, Exercise, MetaRow, Session, SetEntry } from '../lib/types';
import type { GymDB } from './db';

export const BACKUP_APP = 'gym-tracker';
export const BACKUP_VERSION = 1;

export interface Backup {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  exportedAt: string;
  data: {
    exercises: Exercise[];
    cycles: Cycle[];
    sessions: Session[];
    sets: SetEntry[];
    meta: MetaRow[];
  };
}

const TABLES = ['exercises', 'cycles', 'sessions', 'sets', 'meta'] as const;

/** Copia completa, incluidos los registros borrados "suavemente", ordenada para que sea estable. */
export async function exportBackup(db: GymDB, now = new Date()): Promise<Backup> {
  const [exercises, cycles, sessions, sets, meta] = await db.transaction('r', db.tables, () =>
    Promise.all([
      db.exercises.orderBy('id').toArray(),
      db.cycles.orderBy('id').toArray(),
      db.sessions.orderBy('id').toArray(),
      db.sets.orderBy('id').toArray(),
      db.meta.orderBy('key').toArray(),
    ]),
  );
  return {
    app: BACKUP_APP,
    schemaVersion: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: { exercises, cycles, sessions, sets, meta },
  };
}

/** Revisa que el archivo sea una copia válida. Lanza un error con mensaje claro si no lo es. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const b = raw as Partial<Backup> | null;
  if (!b || typeof b !== 'object' || b.app !== BACKUP_APP || !b.data) {
    throw new Error('Este archivo no es una copia de seguridad de Gym Tracker.');
  }
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > BACKUP_VERSION) {
    throw new Error('La copia fue creada con una versión más nueva de la app. Actualiza la app e inténtalo de nuevo.');
  }
  for (const t of TABLES) {
    const rows = (b.data as Record<string, unknown>)[t];
    if (!Array.isArray(rows)) throw new Error(`A la copia le falta la sección "${t}".`);
    const keyField = t === 'meta' ? 'key' : 'id';
    if (rows.some((r) => !r || typeof r !== 'object' || typeof (r as Record<string, unknown>)[keyField] !== 'string')) {
      throw new Error(`La sección "${t}" de la copia está dañada.`);
    }
  }
  if (b.data.cycles.length === 0) throw new Error('La copia no contiene ninguna rutina.');
  return b as Backup;
}

/** Reemplaza todos los datos por los de la copia, en una sola operación (todo o nada). */
export async function importBackup(db: GymDB, backup: Backup): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.exercises.bulkPut(backup.data.exercises);
    await db.cycles.bulkPut(backup.data.cycles);
    await db.sessions.bulkPut(backup.data.sessions);
    await db.sets.bulkPut(backup.data.sets);
    await db.meta.bulkPut(backup.data.meta);
  });
}
