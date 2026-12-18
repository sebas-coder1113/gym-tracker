import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, type ReactNode } from 'react';
import { normalizeState } from '../lib/cycle';
import type { Cycle, CycleState, Exercise, Session, SetEntry, Settings } from '../lib/types';
import { readSettings } from './actions';
import { db } from './db';
import { CYCLE_ID } from './seedData';

export interface AppData {
  /** Ejercicios del catálogo (sin los eliminados), por nombre. */
  exercises: Exercise[];
  /** Incluye los eliminados, para poder nombrar historial antiguo. */
  exById: Map<string, Exercise>;
  cycle: Cycle;
  cycleState: CycleState;
  sessions: Session[];
  active: Session | null;
  sets: SetEntry[];
  setsByExercise: Map<string, SetEntry[]>;
  settings: Settings;
}

async function load(): Promise<AppData | null> {
  const [allExercises, cycle, allSessions, allSets, settings] = await Promise.all([
    db.exercises.toArray(),
    db.cycles.get(CYCLE_ID),
    db.sessions.toArray(),
    db.sets.toArray(),
    readSettings(db),
  ]);
  if (!cycle) return null;
  const sessions = allSessions.filter((s) => !s.deletedAt).sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);
  const sets = allSets.filter((s) => !s.deletedAt);
  const setsByExercise = new Map<string, SetEntry[]>();
  for (const s of sets) {
    const list = setsByExercise.get(s.exerciseId);
    if (list) list.push(s);
    else setsByExercise.set(s.exerciseId, [s]);
  }
  return {
    exercises: allExercises.filter((e) => !e.deletedAt).sort((a, b) => a.name.localeCompare(b.name, 'es')),
    exById: new Map(allExercises.map((e) => [e.id, e])),
    cycle,
    cycleState: normalizeState(cycle, settings.cycleState),
    sessions,
    active: sessions.find((s) => s.status === 'active') ?? null,
    sets,
    setsByExercise,
    settings,
  };
}

const DataContext = createContext<AppData | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const data = useLiveQuery(load);
  if (!data) return <div className="loading">Cargando…</div>;
  return <DataContext.Provider value={data}>{children}</DataContext.Provider>;
}

export function useAppData(): AppData {
  const data = useContext(DataContext);
  if (!data) throw new Error('Datos no disponibles');
  return data;
}
