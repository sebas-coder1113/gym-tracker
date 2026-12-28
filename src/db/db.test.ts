import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { nextPendingDay } from '../lib/cycle';
import { buildCsv } from '../lib/csv';
import {
  addExtraItem, applyDesignDefaults, deleteSession, discardEmptyStaleSession, ensureSeed, ensureSession, finishSession, logSet, readSettings, resetAll,
  setDayStatus, setItemTargetSets, substituteItem, switchSessionDay,
} from './actions';
import { exportBackup, importBackup, parseBackup } from './backup';
import { GymDB } from './db';
import { CYCLE_ID } from './seedData';

let db: GymDB;
let counter = 0;

beforeEach(async () => {
  db = new GymDB(`prueba-${++counter}`);
  await ensureSeed(db, 1000);
});

const exercise = async (id: string) => (await db.exercises.get(id))!;
const pending = async () => nextPendingDay((await db.cycles.get(CYCLE_ID))!, (await readSettings(db)).cycleState)!;

describe('sesiones y avance del ciclo en la base de datos', () => {
  it('cargar los datos iniciales dos veces no duplica nada', async () => {
    const before = await db.sets.count();
    await ensureSeed(db, 2000);
    expect(await db.sets.count()).toBe(before);
    expect(await db.exercises.count()).toBe(39);
  });

  it('registrar una serie crea la sesión del día pendiente con la fecha de hoy', async () => {
    const day = await pending();
    const ex = await exercise('ex-curl-barra-polea');
    const set = await logSet({ dayId: day.day.id, exercise: ex, weight: 18, reps: 10 }, db);
    const session = (await db.sessions.get(set.sessionId!))!;
    expect(session.label).toBe('Semana 2 · Día 4');
    expect(session.status).toBe('active');
    expect(session.items).toHaveLength(6);
    expect(set).toMatchObject({ unit: 'kg', weight: 18, reps: 10, date: session.date });
    await logSet({ dayId: day.day.id, exercise: ex, weight: 20, reps: 8 }, db);
    expect(await db.sessions.count()).toBe(1);
  });

  it('al terminar la sesión queda guardada con su fecha y el ciclo avanza', async () => {
    const day = await pending();
    const set = await logSet({ dayId: day.day.id, exercise: await exercise('ex-curl-barra-polea'), weight: 18, reps: 10 }, db);
    await finishSession(set.sessionId!, '2026-12-15', db);
    const session = (await db.sessions.get(set.sessionId!))!;
    expect(session).toMatchObject({ status: 'done', date: '2026-12-15' });
    expect((await db.sets.get(set.id))!.date).toBe('2026-12-15');
    expect((await pending()).label).toBe('Semana 2 · Día 5');
  });

  it('completar el último día cierra el ciclo y vuelve a Semana 1 · Día 1', async () => {
    for (const dayId of ['w2d4', 'w2d5']) {
      const session = await ensureSession(dayId, db);
      await finishSession(session.id, undefined, db);
    }
    expect((await readSettings(db)).cycleState).toEqual({ doneDayIds: [], skippedDayIds: [], cyclesCompleted: 1 });
    expect((await pending()).label).toBe('Semana 1 · Día 1');
  });

  it('permite cambiar de día, sustituir un ejercicio y añadir uno extra', async () => {
    const session = await ensureSession('w2d4', db);
    await logSet({ dayId: 'w2d4', exercise: await exercise('ex-curl-barra-polea'), weight: 18, reps: 10 }, db);
    await switchSessionDay(session.id, 'w2d5', db);
    let s = (await db.sessions.get(session.id))!;
    expect(s.label).toBe('Semana 2 · Día 5');
    expect(s.items.at(-1)).toMatchObject({ exerciseId: 'ex-curl-barra-polea', source: 'extra' });

    const first = s.items[0];
    await substituteItem(session.id, first.id, 'ex-sentadilla-smith', db);
    await addExtraItem(session.id, 'ex-pantorrilla', db);
    s = (await db.sessions.get(session.id))!;
    expect(s.items[0]).toMatchObject({ exerciseId: 'ex-sentadilla-smith', source: 'sub', replacesExerciseId: first.exerciseId });
    expect(s.items.at(-1)).toMatchObject({ exerciseId: 'ex-pantorrilla', source: 'extra' });

    await finishSession(session.id, undefined, db);
    expect((await pending()).label).toBe('Semana 2 · Día 4');
  });

  it('saltar un día lo saca de pendientes sin marcarlo hecho; entrenarlo después lo deja hecho', async () => {
    expect((await pending()).label).toBe('Semana 2 · Día 4');
    let s = await setDayStatus('w2d4', 'skipped', db);
    expect(s.skippedDayIds).toEqual(['w2d4']);
    expect(s.doneDayIds).not.toContain('w2d4');
    expect((await pending()).label).toBe('Semana 2 · Día 5');

    s = await setDayStatus('w2d4', 'pending', db);
    expect(s.skippedDayIds).toEqual([]);
    expect((await pending()).label).toBe('Semana 2 · Día 4');

    await setDayStatus('w2d4', 'skipped', db);
    const session = await ensureSession('w2d4', db);
    s = await finishSession(session.id, undefined, db);
    expect(s.skippedDayIds).toEqual([]);
    expect(s.doneDayIds).toContain('w2d4');
  });

  it('las series de un ejercicio se pueden bajar hasta una; al sustituirlo se olvida el ajuste', async () => {
    const session = await ensureSession('w1d1', db);
    const [first, second] = session.items;
    await setItemTargetSets(session.id, first.id, 2, db);
    await setItemTargetSets(session.id, second.id, 0, db);
    let s = (await db.sessions.get(session.id))!;
    expect(s.items[0].targetSets).toBe(2);
    expect(s.items[1].targetSets).toBe(1);
    expect(s.items[2].targetSets).toBeUndefined();

    await substituteItem(session.id, first.id, 'ex-pantorrilla', db);
    s = (await db.sessions.get(session.id))!;
    expect(s.items[0]).toMatchObject({ exerciseId: 'ex-pantorrilla', source: 'sub' });
    expect(s.items[0].targetSets).toBeUndefined();
    expect(s.items[1].targetSets).toBe(1);
  });

  it('al abrir la app descarta una sesión vacía de otro día, pero no una con series', async () => {
    const empty = await ensureSession('w2d4', db);
    await discardEmptyStaleSession(db, '2099-01-01');
    expect((await db.sessions.get(empty.id))!.deletedAt).not.toBeNull();

    const set = await logSet({ dayId: 'w2d4', exercise: await exercise('ex-curl-barra-polea'), weight: 18, reps: 10 }, db);
    await discardEmptyStaleSession(db, '2099-01-01');
    expect((await db.sessions.get(set.sessionId!))!.deletedAt).toBeNull();
  });

  it('quien viene del diseño anterior pasa una sola vez al tema claro', async () => {
    await db.meta.delete('uiVersion');
    await db.meta.put({ key: 'theme', value: 'dark', updatedAt: 1 });
    await applyDesignDefaults(db);
    expect((await readSettings(db)).theme).toBe('light');
    await db.meta.put({ key: 'theme', value: 'dark', updatedAt: 2 });
    await applyDesignDefaults(db);
    expect((await readSettings(db)).theme).toBe('dark');
  });

  it('eliminar una sesión borra sus series sin tocar los registros base', async () => {
    const set = await logSet({ dayId: 'w2d4', exercise: await exercise('ex-curl-barra-polea'), weight: 18, reps: 10 }, db);
    await finishSession(set.sessionId!, undefined, db);
    await deleteSession(set.sessionId!, db);
    expect((await db.sets.get(set.id))!.deletedAt).not.toBeNull();
    expect((await db.sets.get('base-curl-barra-polea-2'))!.deletedAt).toBeNull();
  });
});

describe('exportar e importar', () => {
  async function fillSomeData() {
    const a = await logSet({ dayId: 'w2d4', exercise: await exercise('ex-curl-barra-polea'), weight: 20, reps: 9 }, db);
    await logSet({ dayId: 'w2d4', exercise: await exercise('ex-vuelos-parado-polea'), weight: 14.5, reps: 10 }, db);
    await finishSession(a.sessionId!, '2026-12-16', db);
    await logSet({ dayId: 'w2d5', exercise: await exercise('ex-abductores'), weight: 155, reps: 10 }, db);
  }

  it('exportar, borrar todo e importar deja los datos intactos', async () => {
    await fillSomeData();
    const original = await exportBackup(db);
    const file = JSON.stringify(original);

    await resetAll(db, 5000);
    expect(await db.sessions.count()).toBe(0);
    expect((await pending()).label).toBe('Semana 2 · Día 4');

    await importBackup(db, parseBackup(file));
    const restored = await exportBackup(db);
    expect(restored.data).toEqual(original.data);
    expect(await db.sessions.count()).toBe(2);
    expect((await pending()).label).toBe('Semana 2 · Día 5');
  });

  it('la copia incluye rutina, catálogo, sesiones, series y ajustes', async () => {
    await fillSomeData();
    const { data, app, schemaVersion } = await exportBackup(db);
    expect(app).toBe('gym-tracker');
    expect(schemaVersion).toBe(2);
    expect(data.exercises).toHaveLength(39);
    expect(data.cycles).toHaveLength(1);
    expect(data.sessions).toHaveLength(2);
    expect(data.sets.filter((s) => s.sessionId).length).toBe(3);
    expect(data.meta.map((m) => m.key)).toContain('cycleState');
  });

  it('rechaza archivos que no son una copia válida y no toca los datos', async () => {
    expect(() => parseBackup('no es json')).toThrow('JSON válido');
    expect(() => parseBackup('{"hola":1}')).toThrow('no es una copia');
    expect(() => parseBackup(JSON.stringify({ app: 'gym-tracker', schemaVersion: 99, data: {} }))).toThrow('más nueva');
    expect(() => parseBackup(JSON.stringify({ app: 'gym-tracker', schemaVersion: 1, data: { exercises: [] } }))).toThrow('falta');
    expect(await db.exercises.count()).toBe(39);
  });

  it('exporta el historial en CSV con el peso tal como se anotó', async () => {
    await fillSomeData();
    const csv = buildCsv(
      await db.sets.toArray(), await db.exercises.toArray(), await db.sessions.toArray(),
    );
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('Fecha,Sesión,Ejercicio,Grupo muscular,Serie,Peso,Unidad,Tipo de carga,Repeticiones,1RM estimado (Epley),Tipo de registro');
    expect(lines).toHaveLength(1 + (await db.sets.count()));
    expect(lines).toContain('2026-12-16,Semana 2 · Día 4,Curl barra en polea,Bíceps,1,20,kg,Peso total,9,26,Sesión');
    expect(lines).toContain(',,Abductores,Femoral,1,150,lb,Peso total,10,200,Registro base');
    expect(lines).toContain(',,Elevación de piernas colgado,Abs,1,,,Peso corporal,14,,Registro base');
  });
});
