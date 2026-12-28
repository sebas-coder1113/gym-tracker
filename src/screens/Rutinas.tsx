import { useState } from 'react';
import { newId, saveCycle, setDayStatus } from '../db/actions';
import { useAppData } from '../db/useData';
import { duplicateWeek, moveItem, nextPendingDay } from '../lib/cycle';
import type { Cycle, Exercise } from '../lib/types';
import { LOAD_TYPE_LABEL } from '../lib/units';
import { Segmented } from '../ui/bits';
import { ExerciseForm } from '../ui/ExerciseForm';
import { ExercisePicker } from '../ui/ExercisePicker';
import { ConfirmSheet, Sheet } from '../ui/Sheet';
import { toast } from '../ui/toast';

type Overlay =
  | { kind: 'addExercise'; weekId: string; dayId: string; groupId: string; muscle: string; exclude: string[] }
  | { kind: 'groupName'; weekId: string; dayId: string; groupId: string | null; name: string }
  | { kind: 'confirm'; title: string; message: string; run: (c: Cycle) => void }
  | { kind: 'exercise'; exercise: Exercise | null }
  | null;

export function Rutinas() {
  const [view, setView] = useState<'ciclo' | 'catalogo'>('ciclo');
  return (
    <main className="screen">
      <h1>Rutinas</h1>
      <Segmented
        label="Sección"
        value={view}
        onChange={setView}
        options={[{ value: 'ciclo', label: 'Ciclo' }, { value: 'catalogo', label: 'Ejercicios' }]}
      />
      {view === 'ciclo' ? <CycleEditor /> : <Catalog />}
    </main>
  );
}

function CycleEditor() {
  const { cycle, cycleState, exById } = useAppData();
  const pending = nextPendingDay(cycle, cycleState);
  const [openDay, setOpenDay] = useState<string | null>(pending?.day.id ?? null);
  const [overlay, setOverlay] = useState<Overlay>(null);

  /** Aplica un cambio sobre una copia de la rutina y la guarda. */
  const update = (change: (draft: Cycle) => void) => {
    const draft = structuredClone(cycle);
    change(draft);
    void saveCycle(draft);
  };
  const week = (c: Cycle, id: string) => c.weeks.find((w) => w.id === id)!;
  const day = (c: Cycle, weekId: string, dayId: string) => week(c, weekId).days.find((d) => d.id === dayId)!;
  const group = (c: Cycle, weekId: string, dayId: string, groupId: string) =>
    day(c, weekId, dayId).groups.find((g) => g.id === groupId)!;

  return (
    <>
      <p className="hint">El ciclo se repite en orden. Los descansos no se anotan.</p>
      {cycle.weeks.map((w, wi) => (
        <section key={w.id} className="card week">
          <div className="edit-head">
            <h2>Semana {wi + 1}</h2>
            <div className="tools">
              <button className="tool" aria-label={`Subir semana ${wi + 1}`} disabled={wi === 0} onClick={() => update((c) => { c.weeks = moveItem(c.weeks, wi, -1); })}>↑</button>
              <button className="tool" aria-label={`Bajar semana ${wi + 1}`} disabled={wi === cycle.weeks.length - 1} onClick={() => update((c) => { c.weeks = moveItem(c.weeks, wi, 1); })}>↓</button>
              <button className="tool tool-text" onClick={() => { void saveCycle(duplicateWeek(cycle, w.id, newId)); toast(`Semana ${wi + 1} duplicada`); }}>Duplicar</button>
              <button
                className="tool danger"
                aria-label={`Eliminar semana ${wi + 1}`}
                onClick={() => setOverlay({
                  kind: 'confirm', title: `Eliminar Semana ${wi + 1}`,
                  message: 'Se quita la semana con todos sus días. El historial de los ejercicios no se borra.',
                  run: (c) => { c.weeks = c.weeks.filter((x) => x.id !== w.id); },
                })}
              >✕</button>
            </div>
          </div>

          {w.days.map((d, di) => {
            const isOpen = openDay === d.id;
            const done = cycleState.doneDayIds.includes(d.id);
            const skipped = cycleState.skippedDayIds.includes(d.id);
            return (
              <div key={d.id} className={`day${isOpen ? ' open' : ''}`}>
                <button className="day-toggle" aria-expanded={isOpen} onClick={() => setOpenDay(isOpen ? null : d.id)}>
                  <span className="list-main">
                    <span className="list-title">Día {di + 1}</span>
                    <span className="list-sub">{d.groups.map((g) => g.name).join(' · ') || 'Sin ejercicios'}</span>
                  </span>
                  {pending?.day.id === d.id ? <span className="tag tag-accent">Siguiente</span> : done ? <span className="tag">Hecho ✓</span> : skipped ? <span className="tag">Saltado</span> : null}
                  <span className="chevron">{isOpen ? '▾' : '▸'}</span>
                </button>

                {isOpen && (
                  <div className="day-body">
                    <div className="day-status">
                      {done || skipped ? (
                        <button className="tool tool-text" onClick={() => void setDayStatus(d.id, 'pending')}>Marcar pendiente</button>
                      ) : (
                        <>
                          <button className="tool tool-text" onClick={() => void setDayStatus(d.id, 'done')}>Marcar hecho</button>
                          <button
                            className="tool tool-text"
                            onClick={async () => {
                              const next = await setDayStatus(d.id, 'skipped');
                              // Si era el último día pendiente, la vuelta se cierra y todas las marcas se limpian.
                              const restarted = !next.skippedDayIds.includes(d.id);
                              toast(restarted ? `Día ${di + 1} saltado. Empieza una vuelta nueva del ciclo.` : `Día ${di + 1} saltado: ya no se pide en esta vuelta`);
                            }}
                          >Saltar día</button>
                        </>
                      )}
                    </div>
                    <div className="tools tools-row">
                      <button className="tool" aria-label="Subir día" disabled={di === 0} onClick={() => update((c) => { const x = week(c, w.id); x.days = moveItem(x.days, di, -1); })}>↑</button>
                      <button className="tool" aria-label="Bajar día" disabled={di === w.days.length - 1} onClick={() => update((c) => { const x = week(c, w.id); x.days = moveItem(x.days, di, 1); })}>↓</button>
                      <button
                        className="tool danger"
                        aria-label="Eliminar día"
                        onClick={() => setOverlay({
                          kind: 'confirm', title: `Eliminar Día ${di + 1}`,
                          message: 'Se quita el día de la rutina. El historial de los ejercicios no se borra.',
                          run: (c) => { const x = week(c, w.id); x.days = x.days.filter((y) => y.id !== d.id); },
                        })}
                      >✕</button>
                    </div>

                    {d.groups.map((g, gi) => (
                      <div key={g.id} className="edit-group">
                        <div className="edit-head">
                          <button className="group-name" onClick={() => setOverlay({ kind: 'groupName', weekId: w.id, dayId: d.id, groupId: g.id, name: g.name })}>
                            {g.name} <span className="pencil">✎</span>
                          </button>
                          <div className="tools">
                            <button className="tool" aria-label={`Subir grupo ${g.name}`} disabled={gi === 0} onClick={() => update((c) => { const x = day(c, w.id, d.id); x.groups = moveItem(x.groups, gi, -1); })}>↑</button>
                            <button className="tool" aria-label={`Bajar grupo ${g.name}`} disabled={gi === d.groups.length - 1} onClick={() => update((c) => { const x = day(c, w.id, d.id); x.groups = moveItem(x.groups, gi, 1); })}>↓</button>
                            <button
                              className="tool danger"
                              aria-label={`Eliminar grupo ${g.name}`}
                              onClick={() => setOverlay({
                                kind: 'confirm', title: `Eliminar ${g.name}`,
                                message: 'Se quita el grupo y sus ejercicios de este día.',
                                run: (c) => { const x = day(c, w.id, d.id); x.groups = x.groups.filter((y) => y.id !== g.id); },
                              })}
                            >✕</button>
                          </div>
                        </div>
                        {g.items.map((it, ii) => (
                          <div key={it.id} className="edit-item">
                            <span>{exById.get(it.exerciseId)?.name ?? 'Ejercicio eliminado'}</span>
                            <div className="tools">
                              <button className="tool" aria-label="Subir ejercicio" disabled={ii === 0} onClick={() => update((c) => { const x = group(c, w.id, d.id, g.id); x.items = moveItem(x.items, ii, -1); })}>↑</button>
                              <button className="tool" aria-label="Bajar ejercicio" disabled={ii === g.items.length - 1} onClick={() => update((c) => { const x = group(c, w.id, d.id, g.id); x.items = moveItem(x.items, ii, 1); })}>↓</button>
                              <button className="tool danger" aria-label="Quitar ejercicio" onClick={() => update((c) => { const x = group(c, w.id, d.id, g.id); x.items = x.items.filter((y) => y.id !== it.id); })}>✕</button>
                            </div>
                          </div>
                        ))}
                        <button
                          className="btn btn-small btn-dashed"
                          onClick={() => setOverlay({
                            kind: 'addExercise', weekId: w.id, dayId: d.id, groupId: g.id, muscle: g.name,
                            exclude: d.groups.flatMap((x) => x.items.map((y) => y.exerciseId)),
                          })}
                        >+ Ejercicio</button>
                      </div>
                    ))}
                    <button className="btn btn-small btn-dashed" onClick={() => setOverlay({ kind: 'groupName', weekId: w.id, dayId: d.id, groupId: null, name: '' })}>
                      + Grupo muscular
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          <button
            className="btn btn-small btn-dashed"
            onClick={() => {
              const id = newId();
              update((c) => { week(c, w.id).days.push({ id, groups: [] }); });
              setOpenDay(id);
            }}
          >+ Día</button>
        </section>
      ))}
      <button className="btn btn-block btn-dashed" onClick={() => update((c) => { c.weeks.push({ id: newId(), days: [] }); })}>+ Semana</button>

      {overlay?.kind === 'addExercise' && (
        <ExercisePicker
          title="Añadir ejercicio"
          muscle={overlay.muscle}
          excludeIds={overlay.exclude}
          onPick={(e) => update((c) => { group(c, overlay.weekId, overlay.dayId, overlay.groupId).items.push({ id: newId(), exerciseId: e.id }); })}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay?.kind === 'groupName' && (
        <NameSheet
          title={overlay.groupId ? 'Nombre del grupo' : 'Nuevo grupo muscular'}
          initial={overlay.name}
          onSave={(name) => update((c) => {
            if (overlay.groupId) group(c, overlay.weekId, overlay.dayId, overlay.groupId).name = name;
            else day(c, overlay.weekId, overlay.dayId).groups.push({ id: newId(), name, items: [] });
          })}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay?.kind === 'confirm' && (
        <ConfirmSheet title={overlay.title} message={overlay.message} confirmLabel="Eliminar" danger onConfirm={() => update(overlay.run)} onClose={() => setOverlay(null)} />
      )}
    </>
  );
}

function NameSheet({ title, initial, onSave, onClose }: { title: string; initial: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(initial);
  const submit = () => {
    if (!name.trim()) return;
    onSave(name.trim());
    onClose();
  };
  return (
    <Sheet title={title} onClose={onClose}>
      <label className="field">
        <span>Nombre</span>
        <input value={name} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="Ej. Tríceps" />
      </label>
      <button className="btn btn-primary btn-block" disabled={!name.trim()} onClick={submit}>Guardar</button>
    </Sheet>
  );
}

function Catalog() {
  const { exercises } = useAppData();
  const [overlay, setOverlay] = useState<Overlay>(null);
  const muscles = [...new Set(exercises.map((e) => e.muscle || 'Sin grupo'))].sort((a, b) => a.localeCompare(b, 'es'));
  return (
    <>
      <p className="hint">Cada ejercicio guarda su unidad y tipo de carga. Toca uno para editarlo.</p>
      <button className="btn btn-primary btn-block" onClick={() => setOverlay({ kind: 'exercise', exercise: null })}>+ Nuevo ejercicio</button>
      {muscles.map((m) => (
        <div key={m}>
          <h3 className="list-heading">{m}</h3>
          <div className="list">
            {exercises.filter((e) => (e.muscle || 'Sin grupo') === m).map((e) => (
              <button key={e.id} className="list-row" onClick={() => setOverlay({ kind: 'exercise', exercise: e })}>
                <span className="list-main">
                  <span className="list-title">{e.name}</span>
                  <span className="list-sub">
                    {LOAD_TYPE_LABEL[e.loadType]}{e.loadType !== 'bodyweight' && ` · ${e.unit}`}
                  </span>
                </span>
                <span className="chevron">✎</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      {overlay?.kind === 'exercise' && <ExerciseForm exercise={overlay.exercise} onClose={() => setOverlay(null)} />}
    </>
  );
}
