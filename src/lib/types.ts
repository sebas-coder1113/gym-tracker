// Modelo de datos. Todo registro lleva id único, fecha de modificación y borrado
// "suave" (deletedAt) para poder añadir sincronización en la nube más adelante.

export type Unit = 'kg' | 'lb';

/** total: peso completo · per_side: peso por lado · bodyweight: sin peso · bodyweight_plus: peso corporal + lastre */
export type LoadType = 'total' | 'per_side' | 'bodyweight' | 'bodyweight_plus';

export interface SyncMeta {
  id: string;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Exercise extends SyncMeta {
  name: string;
  /** Grupo muscular, solo para ordenar y sugerir sustitutos. */
  muscle: string;
  unit: Unit;
  loadType: LoadType;
  /** Cuánto suma o resta cada toque de +/-. */
  step: number;
}

export interface CycleItem {
  id: string;
  exerciseId: string;
}
export interface CycleGroup {
  id: string;
  name: string;
  items: CycleItem[];
}
export interface CycleDay {
  id: string;
  groups: CycleGroup[];
}
export interface CycleWeek {
  id: string;
  days: CycleDay[];
}
export interface Cycle extends SyncMeta {
  name: string;
  weeks: CycleWeek[];
}

export interface SessionItem {
  id: string;
  exerciseId: string;
  group: string;
  source: 'plan' | 'sub' | 'extra';
  replacesExerciseId?: string;
  /** Series de este ejercicio en esta sesión cuando se quitaron o agregaron filas a mano. Si falta: tantas como la última vez. */
  targetSets?: number;
}

export interface Session extends SyncMeta {
  /** Fecha local AAAA-MM-DD. */
  date: string;
  status: 'active' | 'done';
  startedAt: number;
  finishedAt: number | null;
  dayId: string | null;
  /** Texto guardado en el momento, p. ej. "Semana 2 · Día 4". */
  label: string;
  items: SessionItem[];
}

export interface SetEntry extends SyncMeta {
  exerciseId: string;
  /** null = registro base (marca inicial sin fecha de sesión). */
  sessionId: string | null;
  date: string | null;
  /** Tal como se anotó, en `unit`. En "por lado" es el peso por lado; en lastre, el lastre. */
  weight: number;
  unit: Unit;
  reps: number;
  createdAt: number;
}

export interface CycleState {
  /** Días ya hechos en la vuelta actual del ciclo. */
  doneDayIds: string[];
  /** Días que se dejaron pasar en la vuelta actual: no cuentan como hechos, pero ya no se piden. */
  skippedDayIds: string[];
  cyclesCompleted: number;
}

export type Theme = 'dark' | 'light' | 'system';

export interface Settings {
  weeklyGoal: number;
  cycleState: CycleState;
  lastBackupAt: number | null;
  /** 0 = sin recordatorio. */
  backupEveryDays: number;
  theme: Theme;
  /** Para el saludo de Inicio; puede estar vacío. */
  userName: string;
  /** Versión del diseño ya aplicada en este celular (ver applyDesignDefaults). */
  uiVersion: number;
  seededAt: number;
}

export interface MetaRow {
  key: string;
  value: unknown;
  updatedAt: number;
}
