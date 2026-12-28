// Rutina inicial: ciclo de 2 semanas con las marcas actuales como registro base.
import type { Cycle, Exercise, LoadType, SetEntry, Settings, Unit } from '../lib/types';

type ExDef = [name: string, unit: Unit, loadType: LoadType, muscle: string, step?: number];

const EX: Record<string, ExDef> = {
  // Tríceps
  'polea-vertical-apoyado': ['Polea en vertical apoyado', 'kg', 'total', 'Tríceps'],
  'polea-trasnuca': ['Polea trasnuca', 'kg', 'total', 'Tríceps'],
  'fondos': ['Fondos peso libre', 'kg', 'bodyweight_plus', 'Tríceps'],
  'polea-agarre-v': ['Polea con agarre en V', 'lb', 'total', 'Tríceps'],
  // Pecho medio
  'press-banca-neutro-mancuerna': ['Press de banca neutro con mancuerna', 'kg', 'per_side', 'Pecho medio'],
  'vuelo-maquina-polea': ['Vuelo en máquina con polea', 'lb', 'total', 'Pecho medio'],
  'press-polea': ['Press en polea', 'kg', 'total', 'Pecho medio'],
  'press-banca-barra': ['Press de banca con barra', 'kg', 'per_side', 'Pecho medio', 2.5],
  // Hombro
  'elev-laterales-mancuerna': ['Elevaciones laterales con mancuerna', 'kg', 'total', 'Hombro'],
  'press-militar-mancuerna': ['Press militar con mancuerna', 'kg', 'total', 'Hombro'],
  'press-militar-polea': ['Press militar en máquina polea', 'kg', 'total', 'Hombro'],
  'deltoides-post-polea': ['Deltoides posteriores en polea', 'kg', 'total', 'Hombro'],
  'elev-laterales-polea': ['Elevaciones laterales en polea', 'kg', 'total', 'Hombro'],
  // Espalda
  'dominadas-ancho': ['Dominadas con agarre ancho', 'kg', 'bodyweight_plus', 'Espalda'],
  'dominadas-angosto': ['Dominadas con agarre angosto', 'kg', 'bodyweight_plus', 'Espalda'],
  'remo-polea': ['Remo en polea', 'lb', 'total', 'Espalda'],
  'jalon-pecho': ['Jalón al pecho', 'lb', 'total', 'Espalda'],
  // Abs
  'crunch-polea-alta': ['Crunch parado en polea alta', 'lb', 'total', 'Abs'],
  'elev-piernas-colgado': ['Elevación de piernas colgado', 'kg', 'bodyweight', 'Abs'],
  'elev-piernas-acostado': ['Elevación de piernas acostado', 'kg', 'bodyweight', 'Abs'],
  'pantorrilla': ['Pantorrilla', 'kg', 'per_side', 'Pantorrilla', 2.5],
  // Cuádriceps
  'sentadilla-libre': ['Sentadilla peso libre', 'kg', 'per_side', 'Cuádriceps', 2.5],
  'sentadilla-smith': ['Sentadilla en Smith', 'kg', 'per_side', 'Cuádriceps', 2.5],
  'extension-cuadriceps': ['Extensión de cuádriceps', 'lb', 'total', 'Cuádriceps'],
  'aductores': ['Aductores', 'lb', 'total', 'Cuádriceps'],
  'pendulo-discos': ['Máquina péndulo con discos de frente', 'kg', 'per_side', 'Cuádriceps', 2.5],
  // Bíceps
  'curl-barra-polea': ['Curl barra en polea', 'kg', 'total', 'Bíceps'],
  'predicador-mancuerna': ['Predicador con mancuerna', 'kg', 'per_side', 'Bíceps'],
  'curl-mancuerna': ['Curl con mancuerna', 'kg', 'total', 'Bíceps'],
  'predicador-barra-w': ['Predicador con barra W', 'kg', 'per_side', 'Bíceps', 2.5],
  // Pecho alto
  'press-inclinado-barra': ['Press de banca inclinado con barra', 'kg', 'per_side', 'Pecho alto', 2.5],
  'press-inclinado-mancuerna': ['Press de banca inclinado con mancuerna', 'kg', 'per_side', 'Pecho alto'],
  'vuelos-parado-polea': ['Vuelos parado con polea', 'kg', 'total', 'Pecho alto'],
  'elev-polea-baja': ['Elevaciones con polea baja', 'kg', 'total', 'Pecho alto'],
  // Oblicuos
  'mancuerna-lado-a-lado': ['Mancuerna de lado a lado inclinado', 'kg', 'total', 'Oblicuos'],
  'polea-lado-a-lado': ['Máquina polea parado y de lado a lado', 'kg', 'total', 'Oblicuos'],
  // Femoral
  'abductores': ['Abductores', 'lb', 'total', 'Femoral'],
  'curl-femoral': ['Curl de femoral', 'kg', 'total', 'Femoral'],
  'hip-thrust': ['Hip thrust', 'kg', 'total', 'Femoral'],
};

type Mark = [exercise: keyof typeof EX & string, weight: number, reps: number];
type GroupDef = [name: string, marks: Mark[]];

const WEEKS: GroupDef[][][] = [
  // SEMANA 1
  [
    [
      ['Tríceps', [['polea-vertical-apoyado', 11, 8], ['polea-trasnuca', 16, 10], ['fondos', 15, 12]]],
      ['Pecho medio', [['press-banca-neutro-mancuerna', 26, 10], ['vuelo-maquina-polea', 120, 12], ['press-polea', 54, 11]]],
    ],
    [
      ['Hombro', [['elev-laterales-mancuerna', 12, 10], ['press-militar-mancuerna', 20, 11], ['deltoides-post-polea', 36, 10]]],
      ['Espalda', [['dominadas-ancho', 10, 10], ['remo-polea', 130, 12], ['jalon-pecho', 115, 12]]],
    ],
    [
      ['Abs', [['crunch-polea-alta', 60, 14], ['elev-piernas-colgado', 0, 14], ['pantorrilla', 60, 12]]],
      ['Cuádriceps', [['sentadilla-libre', 30, 11], ['extension-cuadriceps', 110, 12], ['aductores', 120, 10]]],
    ],
    [
      ['Bíceps', [['curl-barra-polea', 18, 12], ['predicador-mancuerna', 12, 10], ['curl-mancuerna', 10, 10]]],
      ['Pecho alto', [['press-inclinado-barra', 20, 10], ['vuelos-parado-polea', 14, 10], ['elev-polea-baja', 9, 10]]],
    ],
    [
      ['Oblicuos', [['mancuerna-lado-a-lado', 16, 15], ['polea-lado-a-lado', 9, 15]]],
      ['Femoral', [['abductores', 150, 10], ['curl-femoral', 70, 12], ['hip-thrust', 30, 12]]],
    ],
  ],
  // SEMANA 2
  [
    [
      ['Tríceps', [['polea-agarre-v', 55, 12], ['polea-trasnuca', 16, 10], ['fondos', 15, 14]]],
      ['Pecho medio', [['press-banca-barra', 20, 10], ['vuelo-maquina-polea', 120, 12], ['press-polea', 54, 11]]],
    ],
    [
      ['Hombro', [['elev-laterales-polea', 11, 10], ['press-militar-mancuerna', 20, 11], ['deltoides-post-polea', 36, 10]]],
      ['Espalda', [['dominadas-angosto', 10, 10], ['remo-polea', 130, 12], ['jalon-pecho', 115, 10]]],
    ],
    [
      ['Abs', [['crunch-polea-alta', 60, 14], ['elev-piernas-acostado', 0, 13], ['pantorrilla', 60, 12]]],
      ['Cuádriceps', [['extension-cuadriceps', 110, 11], ['pendulo-discos', 50, 10], ['aductores', 120, 10]]],
    ],
    [
      ['Bíceps', [['curl-barra-polea', 18, 10], ['predicador-barra-w', 5, 12], ['curl-mancuerna', 10, 10]]],
      ['Pecho alto', [['press-inclinado-mancuerna', 26, 10], ['vuelos-parado-polea', 14, 10], ['elev-polea-baja', 9, 10]]],
    ],
    [
      ['Oblicuos', [['mancuerna-lado-a-lado', 16, 15], ['polea-lado-a-lado', 10, 14]]],
      ['Femoral', [['abductores', 150, 10], ['curl-femoral', 70, 12], ['hip-thrust', 30, 12]]],
    ],
  ],
];

/** Estado actual: Semana 1 completa y Semana 2 con los días 1, 2 y 3 hechos. */
const DONE_DAYS = ['w1d1', 'w1d2', 'w1d3', 'w1d4', 'w1d5', 'w2d1', 'w2d2', 'w2d3'];

export const CYCLE_ID = 'main';
/** Sube cuando un rediseño cambia valores por defecto de la interfaz (ver applyDesignDefaults). */
export const DESIGN_VERSION = 2;

export interface SeedData {
  exercises: Exercise[];
  cycle: Cycle;
  sets: SetEntry[];
  settings: Settings;
}

export function buildSeed(now: number): SeedData {
  const exId = (key: string) => `ex-${key}`;
  const exercises: Exercise[] = Object.entries(EX).map(([key, [name, unit, loadType, muscle, step]]) => ({
    id: exId(key),
    name,
    muscle,
    unit,
    loadType,
    step: step ?? (unit === 'lb' ? 5 : 1),
    updatedAt: now,
    deletedAt: null,
  }));

  const cycle: Cycle = {
    id: CYCLE_ID,
    name: 'Mi rutina',
    updatedAt: now,
    deletedAt: null,
    weeks: WEEKS.map((days, w) => ({
      id: `w${w + 1}`,
      days: days.map((groups, d) => ({
        id: `w${w + 1}d${d + 1}`,
        groups: groups.map(([name, marks], g) => ({
          id: `w${w + 1}d${d + 1}g${g + 1}`,
          name,
          items: marks.map(([key], i) => ({ id: `w${w + 1}d${d + 1}g${g + 1}i${i + 1}`, exerciseId: exId(key) })),
        })),
      })),
    })),
  };

  // Un registro base por ejercicio. Si la marca cambia entre semanas se guardan las
  // dos, en orden: así la mejor queda como récord y la de la Semana 2 como último registro.
  const sets: SetEntry[] = [];
  const seen = new Map<string, string>();
  WEEKS.forEach((days, w) =>
    days.forEach((groups) =>
      groups.forEach(([, marks]) =>
        marks.forEach(([key, weight, reps]) => {
          const signature = `${weight}x${reps}`;
          if (seen.get(key) === signature) return;
          seen.set(key, signature);
          sets.push({
            id: `base-${key}-${w + 1}`,
            exerciseId: exId(key),
            sessionId: null,
            date: null,
            weight,
            unit: EX[key][1],
            reps,
            createdAt: w,
            updatedAt: now,
            deletedAt: null,
          });
        }),
      ),
    ),
  );

  const settings: Settings = {
    weeklyGoal: 5,
    cycleState: { doneDayIds: [...DONE_DAYS], skippedDayIds: [], cyclesCompleted: 0 },
    lastBackupAt: null,
    backupEveryDays: 14,
    theme: 'light',
    userName: '',
    uiVersion: DESIGN_VERSION,
    seededAt: now,
  };

  return { exercises, cycle, sets, settings };
}
