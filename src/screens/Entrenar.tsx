import { useState } from 'react';
import {
  addExtraItem, deleteSession, ensureSession, finishSession, logSet, removeItem, setItemTargetSets, substituteItem,
  switchSessionDay,
} from '../db/actions';
import { useAppData, type AppData } from '../db/useData';
import { buildSessionItems, findDay, groupTitle, nextPendingDay, orderedDays, targetSetCount } from '../lib/cycle';
import { formatDate, todayISO } from '../lib/dates';
import { bestSet, buildHistory, isPersonalRecord } from '../lib/records';
import type { Exercise, SessionItem, SetEntry } from '../lib/types';
import { formatNumber, formatSet, usesWeight } from '../lib/units';
import { afterOverlaysClose } from '../ui/backStack';
import { ExercisePicker } from '../ui/ExercisePicker';
import { Icon } from '../ui/Icon';
import { NumField } from '../ui/NumField';
import { goDetail, goTab } from '../ui/router';
import { SetEditor } from '../ui/SetEditor';
import { ConfirmSheet, Sheet } from '../ui/Sheet';
import { toast } from '../ui/toast';

type Overlay =
  | { kind: 'days' }
  | { kind: 'menu'; item: SessionItem }
  | { kind: 'substitute'; item: SessionItem }
  | { kind: 'extra' }
  | { kind: 'editSet'; set: SetEntry }
  | { kind: 'finish' }
  | { kind: 'discard' }
  | { kind: 'done'; title: string; exercises: number; records: number; next: string; cycleDone: boolean }
  | null;

const itemKey = (it: SessionItem) => `${it.id}:${it.exerciseId}`;

/** Todo el historial del ejercicio menos la sesión en curso (los registros base sí cuentan). */
function priorSets(data: AppData, exerciseId: string): SetEntry[] {
  const all = data.setsByExercise.get(exerciseId) ?? [];
  const activeId = data.active?.id;
  return activeId ? all.filter((s) => s.sessionId !== activeId) : all;
}

/** Series de la última vez que se hizo el ejercicio, sin contar la sesión en curso. */
function previousSets(data: AppData, exerciseId: string): SetEntry[] {
  return buildHistory(priorSets(data, exerciseId)).at(-1)?.sets ?? [];
}

export function Entrenar() {
  const data = useAppData();
  const { cycle, cycleState, active, exById } = data;
  const [previewDayId, setPreviewDayId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  // undefined: se abre solo el siguiente ejercicio por hacer · null: todos cerrados · texto: el que eligió el usuario
  const [picked, setPicked] = useState<string | null | undefined>(undefined);

  const pending = nextPendingDay(cycle, cycleState);
  const dayRef = active ? findDay(cycle, active.dayId) : (findDay(cycle, previewDayId) ?? pending);
  const dayId = dayRef?.day.id ?? null;
  const items = active ? active.items : dayRef ? buildSessionItems(dayRef.day) : [];
  const label = active ? active.label : (dayRef?.label ?? '');
  const title = groupTitle(items.map((it) => it.group), label);
  const sessionSets = active ? data.sets.filter((s) => s.sessionId === active.id) : [];
  const setsOf = (exerciseId: string) =>
    sessionSets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.createdAt - b.createdAt);

  // Un ejercicio queda completo cuando no le quedan filas por marcar: salen tantas como la última vez,
  // y se pueden quitar o agregar (mínimo una).
  const rows = items.map((it) => {
    const logged = setsOf(it.exerciseId);
    const planned = targetSetCount(it, previousSets(data, it.exerciseId).length);
    return { item: it, key: itemKey(it), logged, planned, complete: logged.length >= planned };
  });
  const doneCount = rows.filter((r) => r.logged.length > 0).length;
  const completeCount = rows.filter((r) => r.complete).length;
  const autoKey = rows.find((r) => !r.complete)?.key ?? null;
  const openKey = picked === undefined ? autoKey : picked;
  const today = todayISO();

  const withSession = async () => (await ensureSession(dayId)).id;

  const finish = async (date: string) => {
    if (!active) return;
    const records = rows.filter((r) => {
      const best = bestSet(r.logged);
      return best !== null && isPersonalRecord(best, priorSets(data, r.item.exerciseId));
    }).length;
    const state = await finishSession(active.id, date);
    const next = nextPendingDay(cycle, state);
    setPreviewDayId(null);
    setPicked(undefined);
    setOverlay({
      kind: 'done',
      title,
      exercises: doneCount,
      records,
      next: next ? groupTitle(next.day.groups.map((g) => g.name), next.label) : '',
      cycleDone: state.cyclesCompleted > cycleState.cyclesCompleted,
    });
  };

  const closeDone = () => {
    setOverlay(null);
    afterOverlaysClose(() => goTab('inicio'));
  };

  if (orderedDays(cycle).length === 0) {
    return (
      <main className="screen screen-focus">
        <header className="train-head">
          <button className="round-btn" aria-label="Volver al inicio" onClick={() => goTab('inicio')}><Icon name="back" /></button>
          <div className="train-title"><h1>Entrenar</h1></div>
        </header>
        <p className="empty">Tu rutina no tiene días todavía.</p>
        <button className="btn btn-primary btn-block" onClick={() => goTab('rutinas')}>Crear mi rutina</button>
      </main>
    );
  }

  const canFinish = active !== null && sessionSets.length > 0;

  return (
    <main className="screen screen-focus">
      <header className="train-head">
        <button className="round-btn" aria-label="Volver al inicio" onClick={() => goTab('inicio')}><Icon name="back" /></button>
        <div className="train-title">
          <h1>{title}</h1>
          <button className="train-day" onClick={() => setOverlay({ kind: 'days' })} aria-label={`${label}. Cambiar día`}>
            {label} <Icon name="down" size={14} />
          </button>
        </div>
        <button className="btn btn-dark btn-pill" disabled={!canFinish} onClick={() => setOverlay({ kind: 'finish' })}>Terminar</button>
      </header>

      {active && active.date !== today && (
        <div className="notice">
          Tienes una sesión sin terminar del <b>{formatDate(active.date)}</b>. Termínala o descártala para empezar otra.
        </div>
      )}

      <div className="seg-progress" aria-label={`${completeCount} de ${items.length} ejercicios completos`}>
        <div aria-hidden="true">
          {rows.map((r) => (
            <i key={r.key} className={r.key === openKey && !r.complete ? 'now' : r.logged.length > 0 ? 'done' : ''} />
          ))}
        </div>
        <span>{completeCount} de {items.length}</span>
      </div>

      {rows.map((r, i) => {
        const exercise = exById.get(r.item.exerciseId);
        if (!exercise) return null;
        return (
          <ExerciseCard
            key={r.key}
            item={r.item}
            index={i}
            exercise={exercise}
            data={data}
            logged={r.logged}
            open={r.key === openKey}
            onToggle={() => setPicked(r.key === openKey ? null : r.key)}
            onLog={async (weight, reps, finished) => {
              await logSet({ dayId, exercise, weight, reps });
              navigator.vibrate?.(20);
              // Al marcar la última fila se pasa solo al siguiente ejercicio por hacer.
              setPicked(finished ? undefined : r.key);
            }}
            onTarget={async (count) => {
              await setItemTargetSets(await withSession(), r.item.id, count);
              // Si al quitar filas ya no queda ninguna por marcar, se pasa al siguiente ejercicio por hacer.
              if (r.logged.length > 0 && r.logged.length >= count) setPicked(undefined);
            }}
            onMenu={() => setOverlay({ kind: 'menu', item: r.item })}
            onEditSet={(set) => setOverlay({ kind: 'editSet', set })}
          />
        );
      })}

      <div className="train-foot">
        <button className="btn btn-block btn-dashed" onClick={() => setOverlay({ kind: 'extra' })}>
          <Icon name="plus" size={18} /> Añadir ejercicio extra
        </button>
        {!canFinish && <p className="hint" style={{ textAlign: 'center', marginTop: 8 }}>Marca al menos una serie para poder terminar.</p>}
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
                        setPicked(undefined);
                        setOverlay(null);
                        window.scrollTo(0, 0);
                      }}
                    >
                      <span className="list-main">
                        <span className="list-title">Día {d + 1}</span>
                        <span className="list-sub">{day.groups.map((g) => g.name).join(' · ') || 'Sin ejercicios'}</span>
                      </span>
                      {day.id === pending?.day.id ? <span className="tag tag-accent">Siguiente</span> : done ? <span className="tag tag-done">Hecho</span> : cycleState.skippedDayIds.includes(day.id) ? <span className="tag">Saltado</span> : null}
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
            setPicked(undefined);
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
            setPicked(undefined);
            toast('Sesión descartada');
          }}
          onClose={() => setOverlay(null)}
        />
      )}

      {overlay?.kind === 'done' && (
        <Sheet title="¡Sesión guardada!" onClose={closeDone}>
          <div className="done-summary">
            <div className="done-check"><Icon name="check" size={32} /></div>
            <p className="done-label">{overlay.title}</p>
            <p className="sheet-text">
              {overlay.exercises} {overlay.exercises === 1 ? 'ejercicio registrado' : 'ejercicios registrados'}
              {overlay.records > 0 && <> · <b>{overlay.records} {overlay.records === 1 ? 'récord' : 'récords'}</b></>}
            </p>
            {overlay.cycleDone && <p className="done-cycle">¡Ciclo completado!</p>}
            {overlay.next && <p className="sheet-text">Siguiente: <b>{overlay.next}</b></p>}
          </div>
          <button className="btn btn-primary btn-block btn-big" onClick={closeDone}>Listo</button>
        </Sheet>
      )}
    </main>
  );
}

interface CardProps {
  item: SessionItem;
  index: number;
  exercise: Exercise;
  data: AppData;
  logged: SetEntry[];
  open: boolean;
  onToggle: () => void;
  /** `finished`: era la última fila pendiente del ejercicio. */
  onLog: (weight: number, reps: number, finished: boolean) => Promise<void>;
  /** Cambia cuántas filas de series tiene el ejercicio en esta sesión. */
  onTarget: (count: number) => Promise<void>;
  onMenu: () => void;
  onEditSet: (set: SetEntry) => void;
}

function ExerciseCard({ item, index, exercise, data, logged, open, onToggle, onLog, onTarget, onMenu, onEditSet }: CardProps) {
  const allSets = data.setsByExercise.get(exercise.id) ?? [];
  const prior = priorSets(data, exercise.id);
  const lastSets = previousSets(data, exercise.id);
  const last = bestSet(lastSets);
  const record = bestSet(prior);
  const weighted = usesWeight(exercise.loadType);

  // Sin historial propio (p. ej. un sustituto nuevo): parte de la marca del ejercicio que reemplaza.
  const replaced = item.replacesExerciseId ? data.exById.get(item.replacesExerciseId) : undefined;
  const fallback = replaced && replaced.unit === exercise.unit ? bestSet(previousSets(data, replaced.id)) : null;

  // Lo que el usuario escribió en la fila activa; se descarta al guardarla.
  const [typed, setTyped] = useState<{ row: number; weight?: number; reps?: number }>({ row: -1 });
  const [busy, setBusy] = useState(false);

  const planned = targetSetCount(item, lastSets.length);
  const total = Math.max(planned, logged.length);
  const complete = logged.length >= planned;
  const best = bestSet(logged);
  const isRecord = best !== null && isPersonalRecord(best, prior);

  // El peso sigue al de la última serie de hoy; las repeticiones, a las de esa misma serie la última vez.
  const prefill = (row: number) => ({
    weight: logged.at(-1)?.weight ?? lastSets[row]?.weight ?? lastSets.at(-1)?.weight ?? fallback?.weight ?? 0,
    reps: lastSets[row]?.reps ?? logged.at(-1)?.reps ?? lastSets.at(-1)?.reps ?? fallback?.reps ?? 10,
  });
  const activeRow = logged.length;
  const mine = typed.row === activeRow ? typed : { row: activeRow };
  const draft = {
    weight: weighted ? (mine.weight ?? prefill(activeRow).weight) : 0,
    unit: exercise.unit,
    reps: mine.reps ?? prefill(activeRow).reps,
  };
  const wouldBeRecord = isPersonalRecord(draft, allSets);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onLog(draft.weight, draft.reps, logged.length + 1 >= total);
    } finally {
      setBusy(false);
    }
  };

  const unitLabel = exercise.loadType === 'per_side'
    ? `${exercise.unit}/lado`
    : exercise.loadType === 'bodyweight_plus' ? `Lastre (${exercise.unit})` : exercise.unit;
  const summary = logged.length > 0 && best
    ? `${logged.length} ${logged.length === 1 ? 'serie' : 'series'} · mejor ${formatSet(best, exercise.loadType)}`
    : last ? `Última vez ${formatSet(last, exercise.loadType)}` : 'Sin registros todavía';

  if (!open) {
    return (
      <article className="ex-card">
        <button className="ex-head" onClick={onToggle} aria-expanded={false}>
          {complete ? (
            <span className="ex-num done"><Icon name="check" size={18} label="Hecho" /></span>
          ) : (
            <span className={`ex-num${logged.length > 0 ? ' part' : ''}`}>{index + 1}</span>
          )}
          <span className="row-main">
            <span className="row-title">{exercise.name}</span>
            <span className="row-sub">{summary}</span>
          </span>
          {isRecord && <span className="pill pill-gold">Récord</span>}
          <span className="chev"><Icon name="down" size={18} /></span>
        </button>
      </article>
    );
  }

  const gridClass = `set-grid${weighted ? '' : ' no-weight'}`;
  return (
    <article className="ex-card open">
      <div className="ex-top">
        <button className="ex-head" onClick={onToggle} aria-expanded={true}>
          <span className="tile-icon accent"><Icon name="dumbbell" size={26} /></span>
          <span className="row-main">
            <span className="ex-name">{exercise.name}</span>
            {item.source === 'sub' && replaced && <span className="sub-note">En lugar de {replaced.name}</span>}
            <span className="list-sub">
              {exercise.muscle || 'Sin grupo'} · {last ? `Última vez ${formatSet(last, exercise.loadType)}` : 'Sin registros todavía'}
            </span>
          </span>
        </button>
        <button className="icon-btn" onClick={onMenu} aria-label={`Opciones de ${exercise.name}`}><Icon name="more" /></button>
      </div>

      <div className={`${gridClass} set-labels`} aria-hidden="true">
        <span>Serie</span>
        {weighted && <span>{unitLabel[0].toUpperCase() + unitLabel.slice(1)}</span>}
        <span>Reps</span>
        <span>Hecha</span>
      </div>

      {Array.from({ length: total }, (_, row) => {
        const done = logged[row];
        if (done) {
          const edit = () => onEditSet(done);
          const text = `Serie ${row + 1}: ${formatSet(done, exercise.loadType)}. Tocar para corregir`;
          return (
            <div key={done.id} className={`${gridClass} done`}>
              <span className="set-n">{row + 1}</span>
              {weighted && <button className="set-cell" onClick={edit} aria-label={text}>{formatNumber(done.weight)}</button>}
              <button className="set-cell" onClick={edit} aria-label={weighted ? `Repeticiones de la serie ${row + 1}` : text}>{done.reps}</button>
              <button className="check-btn done" onClick={edit} aria-label={`Serie ${row + 1} hecha. Tocar para corregir`}><Icon name="check" size={20} /></button>
            </div>
          );
        }
        if (row === activeRow) {
          return (
            <div key="activa" className={gridClass}>
              <span className="set-n">{row + 1}</span>
              {weighted && (
                <NumField label={`Peso de la serie ${row + 1}, en ${unitLabel}`} value={draft.weight} onChange={(weight) => setTyped({ ...mine, weight })} />
              )}
              <NumField label={`Repeticiones de la serie ${row + 1}`} value={draft.reps} onChange={(reps) => setTyped({ ...mine, reps })} integer min={1} />
              <button className="check-btn" onClick={save} disabled={busy} aria-label={`Guardar serie ${row + 1}: ${formatSet(draft, exercise.loadType)}`}>
                <Icon name="check" size={20} />
              </button>
            </div>
          );
        }
        const next = prefill(row);
        return (
          <div key={`pendiente-${row}`} className={gridClass} aria-hidden="true">
            <span className="set-n">{row + 1}</span>
            {weighted && <span className="set-cell">{formatNumber(next.weight)}</span>}
            <span className="set-cell">{next.reps}</span>
            <span className="check-btn wait"><Icon name="check" size={20} /></span>
          </div>
        );
      })}

      {logged.length < total && wouldBeRecord && (
        <p className="record-hint"><Icon name="trophy" size={16} /> Con esta serie superas tu récord{record ? ` de ${formatSet(record, exercise.loadType)}` : ''}</p>
      )}
      {isRecord && logged.length >= total && (
        <p className="record-hint"><Icon name="trophy" size={16} /> Nuevo récord: {formatSet(best, exercise.loadType)}</p>
      )}

      <div className="set-actions">
        {total > Math.max(1, logged.length) && (
          <button className="add-set drop" onClick={() => onTarget(total - 1)}>
            <Icon name="minus" size={18} /> Quitar serie
          </button>
        )}
        <button className="add-set" onClick={() => onTarget(total + 1)}>
          <Icon name="plus" size={18} /> Agregar serie
        </button>
      </div>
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
