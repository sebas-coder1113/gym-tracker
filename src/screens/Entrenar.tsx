import { useState } from 'react';
import {
  addExtraItem, deleteSession, ensureSession, finishSession, logSet, removeItem, substituteItem, switchSessionDay,
} from '../db/actions';
import { useAppData, type AppData } from '../db/useData';
import { buildSessionItems, findDay, nextPendingDay, orderedDays } from '../lib/cycle';
import { daysBetween, formatDate, todayISO } from '../lib/dates';
import { bestSet, isPersonalRecord, summarize, trendVs } from '../lib/records';
import type { Exercise, SessionItem, SetEntry } from '../lib/types';
import { formatSet, usesWeight } from '../lib/units';
import { afterOverlaysClose } from '../ui/backStack';
import { RecordBadge, TrendBadge } from '../ui/bits';
import { ExercisePicker } from '../ui/ExercisePicker';
import { goDetail, goTab } from '../ui/router';
import { SetEditor } from '../ui/SetEditor';
import { ConfirmSheet, Sheet } from '../ui/Sheet';
import { Stepper } from '../ui/Stepper';
import { toast } from '../ui/toast';

type Overlay =
  | { kind: 'days' }
  | { kind: 'menu'; item: SessionItem }
  | { kind: 'substitute'; item: SessionItem }
  | { kind: 'extra' }
  | { kind: 'editSet'; set: SetEntry }
  | { kind: 'finish' }
  | { kind: 'discard' }
  | { kind: 'done'; label: string; exercises: number; records: number; next: string; cycleDone: boolean }
  | null;

export function Entrenar() {
  const data = useAppData();
  const { cycle, cycleState, active, exById } = data;
  const [previewDayId, setPreviewDayId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);

  const pending = nextPendingDay(cycle, cycleState);
  const dayRef = active ? findDay(cycle, active.dayId) : (findDay(cycle, previewDayId) ?? pending);
  const dayId = dayRef?.day.id ?? null;
  const items = active ? active.items : dayRef ? buildSessionItems(dayRef.day) : [];
  const label = active ? active.label : (dayRef?.label ?? '');
  const sessionSets = active ? data.sets.filter((s) => s.sessionId === active.id) : [];
  const setsOf = (exerciseId: string) =>
    sessionSets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.createdAt - b.createdAt);

  const groups: { name: string; items: SessionItem[] }[] = [];
  for (const it of items) {
    const g = groups.find((x) => x.name === it.group);
    if (g) g.items.push(it);
    else groups.push({ name: it.group, items: [it] });
  }
  const doneCount = items.filter((it) => setsOf(it.exerciseId).length > 0).length;
  const isPending = !active && dayRef?.day.id === pending?.day.id;
  const today = todayISO();
  const trainedToday = data.sessions.some((s) => s.status === 'done' && s.date === today);

  const withSession = async () => (await ensureSession(dayId)).id;

  const finish = async (date: string) => {
    if (!active) return;
    const records = items.filter((it) => {
      const mine = setsOf(it.exerciseId);
      const best = bestSet(mine);
      const prior = (data.setsByExercise.get(it.exerciseId) ?? []).filter((s) => s.sessionId !== active.id);
      return best !== null && isPersonalRecord(best, prior);
    }).length;
    const state = await finishSession(active.id, date);
    const next = nextPendingDay(cycle, state);
    setPreviewDayId(null);
    setOverlay({
      kind: 'done',
      label: active.label,
      exercises: doneCount,
      records,
      next: next?.label ?? '',
      cycleDone: state.cyclesCompleted > cycleState.cyclesCompleted,
    });
  };

  const closeDone = () => {
    setOverlay(null);
    requestAnimationFrame(() => window.scrollTo(0, 0));
  };

  if (orderedDays(cycle).length === 0) {
    return (
      <main className="screen">
        <h1>Entrenar</h1>
        <p className="empty">Tu rutina no tiene días todavía.</p>
        <button className="btn btn-primary btn-block" onClick={() => goTab('rutinas')}>Crear mi rutina</button>
      </main>
    );
  }

  return (
    <main className="screen">
      <BackupReminder data={data} />
      {active && active.date !== today && (
        <div className="notice">
          Tienes una sesión sin terminar del <b>{formatDate(active.date)}</b>. Termínala o descártala para empezar otra.
        </div>
      )}

      <header className="day-head">
        <div>
          <p className="eyebrow">
            {active ? 'Sesión en curso' : isPending ? 'Siguiente entrenamiento' : 'Día elegido'}
            {!active && trainedToday && ' · hoy ya entrenaste ✓'}
          </p>
          <h1>{label}</h1>
          <p className="day-groups">{groups.filter((g) => g.name !== 'Extra').map((g) => g.name).join(' · ')}</p>
        </div>
        <button className="btn btn-small" onClick={() => setOverlay({ kind: 'days' })}>Cambiar día</button>
      </header>

      <div className="progress" aria-label={`${doneCount} de ${items.length} ejercicios registrados`}>
        <div className="progress-bar"><div style={{ width: `${items.length ? (doneCount / items.length) * 100 : 0}%` }} /></div>
        <span>{doneCount}/{items.length}</span>
      </div>

      {groups.map((g) => (
        <section key={g.name} className="group">
          <h2 className="group-title">{g.name}</h2>
          {g.items.map((it) => {
            const exercise = exById.get(it.exerciseId);
            if (!exercise) return null;
            return (
              <ExerciseCard
                key={`${it.id}:${it.exerciseId}`}
                item={it}
                exercise={exercise}
                data={data}
                logged={setsOf(it.exerciseId)}
                onLog={async (weight, reps) => {
                  await logSet({ dayId, exercise, weight, reps });
                  navigator.vibrate?.(20);
                }}
                onMenu={() => setOverlay({ kind: 'menu', item: it })}
                onEditSet={(set) => setOverlay({ kind: 'editSet', set })}
              />
            );
          })}
        </section>
      ))}

      <button className="btn btn-block btn-dashed" onClick={() => setOverlay({ kind: 'extra' })}>+ Añadir ejercicio extra</button>

      <div className="finish">
        <button className="btn btn-primary btn-block btn-big" disabled={!active || sessionSets.length === 0} onClick={() => setOverlay({ kind: 'finish' })}>
          Terminar sesión
        </button>
        {!active || sessionSets.length === 0 ? (
          <p className="hint">Registra al menos un ejercicio para poder terminar.</p>
        ) : null}
        {active && (
          <button className="btn btn-ghost-danger btn-block" onClick={() => setOverlay({ kind: 'discard' })}>Descartar sesión</button>
        )}
      </div>

      {overlay?.kind === 'days' && (
        <Sheet title="Elegir día" onClose={() => setOverlay(null)} tall>
          {cycle.weeks.map((week, w) => (
            <div key={week.id}>
              <h3 className="list-heading">Semana {w + 1}</h3>
              <div className="list">
                {week.days.map((day, d) => {
                  const done = cycleState.doneDayIds.includes(day.id);
                  const current = day.id === dayId;
                  return (
                    <button
                      key={day.id}
                      className={`list-row${current ? ' current' : ''}`}
                      onClick={async () => {
                        if (active) await switchSessionDay(active.id, day.id);
                        else setPreviewDayId(day.id);
                        setOverlay(null);
                        window.scrollTo(0, 0);
                      }}
                    >
                      <span className="list-main">
                        <span className="list-title">Día {d + 1}</span>
                        <span className="list-sub">{day.groups.map((g) => g.name).join(' · ') || 'Sin ejercicios'}</span>
                      </span>
                      {day.id === pending?.day.id ? <span className="tag tag-accent">Siguiente</span> : done ? <span className="tag">Hecho ✓</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </Sheet>
      )}

      {overlay?.kind === 'menu' && (
        <Sheet title={exById.get(overlay.item.exerciseId)?.name ?? 'Ejercicio'} onClose={() => setOverlay(null)}>
          <div className="list">
            <button className="list-row" onClick={() => setOverlay({ kind: 'substitute', item: overlay.item })}>
              <span className="list-main"><span className="list-title">Sustituir por otro ejercicio</span><span className="list-sub">Solo en esta sesión; la rutina no cambia</span></span>
            </button>
            <button className="list-row" onClick={() => { const id = overlay.item.exerciseId; setOverlay(null); afterOverlaysClose(() => goDetail('progreso', id)); }}>
              <span className="list-main"><span className="list-title">Ver progreso e historial</span></span>
            </button>
            <button
              className="list-row danger"
              onClick={async () => {
                await removeItem(await withSession(), overlay.item.id);
                setOverlay(null);
              }}
            >
              <span className="list-main"><span className="list-title">Quitar de esta sesión</span></span>
            </button>
          </div>
        </Sheet>
      )}

      {overlay?.kind === 'substitute' && (
        <ExercisePicker
          title="Sustituir por…"
          muscle={exById.get(overlay.item.exerciseId)?.muscle}
          excludeIds={items.map((it) => it.exerciseId)}
          onPick={async (e) => {
            await substituteItem(await withSession(), overlay.item.id, e.id);
            toast(`Sustituido por ${e.name}`);
          }}
          onClose={() => setOverlay(null)}
        />
      )}

      {overlay?.kind === 'extra' && (
        <ExercisePicker
          title="Añadir ejercicio extra"
          excludeIds={items.map((it) => it.exerciseId)}
          onPick={async (e) => {
            await addExtraItem(await withSession(), e.id);
            toast(`${e.name} añadido`);
          }}
          onClose={() => setOverlay(null)}
        />
      )}

      {overlay?.kind === 'editSet' && exById.get(overlay.set.exerciseId) && (
        <SetEditor set={overlay.set} exercise={exById.get(overlay.set.exerciseId)!} onClose={() => setOverlay(null)} />
      )}

      {overlay?.kind === 'finish' && active && (
        <FinishSheet
          defaultDate={active.date}
          done={doneCount}
          total={items.length}
          onFinish={finish}
          onClose={() => setOverlay(null)}
        />
      )}

      {overlay?.kind === 'discard' && active && (
        <ConfirmSheet
          title="Descartar sesión"
          message="Se borra lo registrado en esta sesión y el ciclo no avanza."
          confirmLabel="Descartar"
          danger
          onConfirm={async () => {
            await deleteSession(active.id);
            setPreviewDayId(null);
            toast('Sesión descartada');
          }}
          onClose={() => setOverlay(null)}
        />
      )}

      {overlay?.kind === 'done' && (
        <Sheet title="¡Sesión guardada!" onClose={closeDone}>
          <div className="done-summary">
            <div className="done-check">✓</div>
            <p className="done-label">{overlay.label}</p>
            <p className="sheet-text">
              {overlay.exercises} {overlay.exercises === 1 ? 'ejercicio registrado' : 'ejercicios registrados'}
              {overlay.records > 0 && <> · 🏆 {overlay.records} {overlay.records === 1 ? 'récord' : 'récords'}</>}
            </p>
            {overlay.cycleDone && <p className="done-cycle">🎉 ¡Ciclo completado!</p>}
            <p className="sheet-text">Siguiente: <b>{overlay.next}</b></p>
          </div>
          <button className="btn btn-primary btn-block" onClick={closeDone}>Listo</button>
        </Sheet>
      )}
    </main>
  );
}

interface CardProps {
  item: SessionItem;
  exercise: Exercise;
  data: AppData;
  logged: SetEntry[];
  onLog: (weight: number, reps: number) => Promise<void>;
  onMenu: () => void;
  onEditSet: (set: SetEntry) => void;
}

function ExerciseCard({ item, exercise, data, logged, onLog, onMenu, onEditSet }: CardProps) {
  const activeId = data.active?.id ?? null;
  const allSets = data.setsByExercise.get(exercise.id) ?? [];
  const { last, record } = summarize(allSets, activeId);
  const weighted = usesWeight(exercise.loadType);

  // Sin historial propio (p. ej. un sustituto nuevo): parte de la marca del ejercicio que reemplaza.
  const replaced = item.replacesExerciseId ? data.exById.get(item.replacesExerciseId) : undefined;
  const fallback = replaced && replaced.unit === exercise.unit
    ? summarize(data.setsByExercise.get(replaced.id) ?? [], activeId).last
    : null;
  const start = last ?? fallback;

  const [weight, setWeight] = useState(start?.weight ?? 0);
  const [reps, setReps] = useState(start?.reps ?? 10);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const draft = { weight: weighted ? weight : 0, unit: exercise.unit, reps };
  const sameAsLast = last !== null && last.unit === exercise.unit && last.weight === draft.weight && last.reps === reps;
  const wouldBeRecord = isPersonalRecord(draft, allSets);
  const done = logged.length > 0;
  const best = bestSet(logged);
  const prior = allSets.filter((s) => s.sessionId !== activeId);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onLog(draft.weight, reps);
      setAdding(false);
    } finally {
      setBusy(false);
    }
  };

  const steppers = (
    <div className="steppers">
      {weighted && <Stepper label="peso" unit={exercise.loadType === 'per_side' ? `${exercise.unit}/lado` : exercise.unit} value={weight} onChange={setWeight} step={exercise.step} />}
      <Stepper label="repeticiones" unit="rep" value={reps} onChange={setReps} step={1} min={1} integer />
    </div>
  );

  return (
    <article className={`card exercise${done ? ' done' : ''}`}>
      <div className="exercise-head">
        <div>
          <h3>{done && <span className="check">✓ </span>}{exercise.name}</h3>
          {item.source === 'sub' && replaced && <p className="sub-note">En lugar de {replaced.name}</p>}
          <p className="marks">
            <span>Último: <b>{last ? formatSet(last, exercise.loadType) : '—'}</b></span>
            <span>Récord: <b>{record ? formatSet(record, exercise.loadType) : '—'}</b></span>
          </p>
        </div>
        <button className="icon-btn" onClick={onMenu} aria-label={`Opciones de ${exercise.name}`}>⋯</button>
      </div>

      {done ? (
        <>
          <div className="logged">
            {logged.map((s, i) => (
              <button key={s.id} className="chip" onClick={() => onEditSet(s)} aria-label={`Serie ${i + 1}: ${formatSet(s, exercise.loadType)}. Tocar para corregir`}>
                {formatSet(s, exercise.loadType)}
              </button>
            ))}
            {best && <TrendBadge trend={trendVs(best, last)} withLabel />}
            {best && isPersonalRecord(best, prior) && <RecordBadge />}
          </div>
          {adding ? (
            <>
              {steppers}
              <div className="row-buttons">
                <button className="btn" onClick={() => setAdding(false)}>Cancelar</button>
                <button className="btn btn-primary" onClick={save} disabled={busy}>Guardar serie</button>
              </div>
            </>
          ) : (
            <button className="btn btn-small" onClick={() => setAdding(true)}>+ Otra serie</button>
          )}
        </>
      ) : (
        <>
          {steppers}
          <button className={`btn btn-primary btn-block btn-big${wouldBeRecord ? ' btn-record' : ''}`} onClick={save} disabled={busy}>
            {sameAsLast ? (
              <>✓ Igual que la última vez</>
            ) : (
              <>{wouldBeRecord ? '🏆 Guardar ' : 'Guardar '}{formatSet(draft, exercise.loadType)}</>
            )}
          </button>
        </>
      )}
    </article>
  );
}

function FinishSheet({ defaultDate, done, total, onFinish, onClose }: {
  defaultDate: string; done: number; total: number; onFinish: (date: string) => Promise<void>; onClose: () => void;
}) {
  const [date, setDate] = useState(defaultDate);
  const today = todayISO();
  return (
    <Sheet title="Terminar sesión" onClose={onClose}>
      <p className="sheet-text">
        Registraste <b>{done} de {total}</b> ejercicios.
        {done < total && ' Los que faltan quedan sin registro.'}
      </p>
      <label className="field">
        <span>Fecha del entrenamiento</span>
        <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </label>
      <button className="btn btn-primary btn-block btn-big" onClick={() => onFinish(date)}>Guardar y terminar</button>
    </Sheet>
  );
}

function BackupReminder({ data }: { data: AppData }) {
  const { settings, sessions } = data;
  const [hidden, setHidden] = useState(false);
  const done = sessions.filter((s) => s.status === 'done');
  if (hidden || settings.backupEveryDays <= 0 || done.length === 0) return null;
  const since = settings.lastBackupAt ?? done[0].startedAt;
  const days = daysBetween(since, Date.now());
  if (days < settings.backupEveryDays) return null;
  return (
    <div className="notice notice-action">
      <span>
        {settings.lastBackupAt ? `Hace ${days} días que no haces copia de seguridad.` : 'Todavía no has hecho una copia de seguridad.'}
      </span>
      <span className="notice-buttons">
        <button className="btn btn-small btn-primary" onClick={() => goTab('datos')}>Hacer copia</button>
        <button className="btn btn-small" onClick={() => setHidden(true)}>Luego</button>
      </span>
    </div>
  );
}
