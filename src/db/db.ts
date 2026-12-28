import Dexie, { type Table } from 'dexie';
import type { Cycle, Exercise, MetaRow, Session, SetEntry } from '../lib/types';

export class GymDB extends Dexie {
  declare exercises: Table<Exercise, string>;
  declare cycles: Table<Cycle, string>;
  declare sessions: Table<Session, string>;
  declare sets: Table<SetEntry, string>;
  declare meta: Table<MetaRow, string>;

  constructor(name = 'gym-tracker') {
    super(name);
    this.version(1).stores({
      exercises: 'id',
      cycles: 'id',
      sessions: 'id, date, status',
      sets: 'id, exerciseId, sessionId',
      meta: 'key',
    });
    // v2: el estado del ciclo guarda los días saltados (`skippedDayIds`). Las tablas no cambian.
    this.version(2).upgrade(async (tx) => {
      await tx.table('meta').where('key').equals('cycleState').modify((row: MetaRow) => {
        const value = row.value as { skippedDayIds?: string[] } | null;
        if (value && typeof value === 'object' && !Array.isArray(value.skippedDayIds)) value.skippedDayIds = [];
      });
    });
  }
}

export const db = new GymDB();
