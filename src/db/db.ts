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
  }
}

export const db = new GymDB();
