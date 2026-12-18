import { useState } from 'react';
import { useAppData } from '../db/useData';
import { formatDate } from '../lib/dates';
import { bestSet, buildHistory } from '../lib/records';
import type { Exercise, SetEntry } from '../lib/types';
import { convertWeight, epley1RM, formatNumber, formatSet, LOAD_TYPE_LABEL } from '../lib/units';
import { RecordBadge, Segmented, TrendBadge } from '../ui/bits';
import { LineChart, type ChartPoint } from '../ui/LineChart';
import { goBack, goDetail } from '../ui/router';
import { SetEditor } from '../ui/SetEditor';

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function Progreso({ exerciseId }: { exerciseId: string | null }) {
  const { exById } = useAppData();
  const exercise = exerciseId ? exById.get(exerciseId) : undefined;
  return exercise ? <ExerciseDetail exercise={exercise} /> : <ExerciseList />;
}

function ExerciseList() {
  const { exercises, setsByExercise } = useAppData();
  const [query, setQuery] = useState('');
  const q = plain(query.trim());
  const shown = exercises.filter((e) => !q || plain(`${e.name} ${e.muscle}`).includes(q));
  const muscles = [...new Set(shown.map((e) => e.muscle || 'Sin grupo'))].sort((a, b) => a.localeCompare(b, 'es'));

  return (
    <main className="screen">
      <h1>Progreso</h1>
      <input className="search" type="search" placeholder="Buscar ejercicio…" value={query} onChange={(e) => setQuery(e.target.value)} />
      {muscles.map((m) => (
        <div key={m}>
          <h3 className="list-heading">{m}</h3>
          <div className="list">
            {shown.filter((e) => (e.muscle || 'Sin grupo') === m).map((e) => {
              const history = buildHistory(setsByExercise.get(e.id) ?? []);
              const latest = history.at(-1);
              return (
                <button key={e.id} className="list-row" onClick={() => goDetail('progreso', e.id)}>
                  <span className="list-main">
                    <span className="list-title">{e.name}</span>
                    <span className="list-sub">
                      {latest ? `${formatSet(latest.best, e.loadType)} · ${latest.date ? formatDate(latest.date, false) : 'registro base'}` : 'Sin registros'}
                    </span>
                  </span>
                  {latest && history.length > 1 && <TrendBadge trend={latest.trend} />}
                  <span className="chevron">›</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {shown.length === 0 && <p className="empty">No hay ejercicios que coincidan.</p>}
    </main>
  );
}

type Metric = 'best' | 'e1rm';

function ExerciseDetail({ exercise }: { exercise: Exercise }) {
  const { setsByExercise, sessions } = useAppData();
  const [metric, setMetric] = useState<Metric>('best');
  const [editing, setEditing] = useState<SetEntry | null>(null);

  const history = buildHistory(setsByExercise.get(exercise.id) ?? []);
  const latest = history.at(-1);
  const previous = history.at(-2);
  // El récord es la mejor serie de todo el historial; si se repite, cuenta la primera vez.
  const recordSet = bestSet(history.flatMap((e) => e.sets));
  const recordEntry = history.find((e) => recordSet !== null && e.sets.includes(recordSet));
  const bodyweight = exercise.loadType === 'bodyweight';
  // El 1RM estimado solo tiene sentido cuando el peso anotado es toda la carga.
  const canEstimate = exercise.loadType === 'total' || exercise.loadType === 'per_side';
  const inUnit = (s: SetEntry) => convertWeight(s.weight, s.unit, exercise.unit);
  const e1rm = (s: SetEntry) => epley1RM(inUnit(s), s.reps);
  const bestE1rm = canEstimate && history.length ? Math.max(...history.map((e) => Math.max(...e.sets.map(e1rm)))) : null;
  const sessionLabel = new Map(sessions.map((s) => [s.id, s.label]));
  const suffix = exercise.loadType === 'per_side' ? `${exercise.unit}/lado` : exercise.unit;

  const showE1rm = metric === 'e1rm' && canEstimate;
  const points: ChartPoint[] = history.map((e) => {
    const label = e.date ? formatDate(e.date, false) : 'Base';
    if (bodyweight) return { label, value: e.best.reps, detail: `${e.best.reps} rep`, record: e.isRecord };
    if (showE1rm) {
      const v = Math.max(...e.sets.map(e1rm));
      return { label, value: v, detail: `≈ ${formatNumber(Math.round(v * 10) / 10)} ${suffix} (estimado)`, record: e.isRecord };
    }
    return { label, value: inUnit(e.best), detail: formatSet(e.best, exercise.loadType), record: e.isRecord };
  });

  return (
    <main className="screen">
      <button className="back" onClick={() => goBack('progreso')}>‹ Progreso</button>
      <h1>{exercise.name}</h1>
      <p className="day-groups">
        {exercise.muscle || 'Sin grupo'} · {LOAD_TYPE_LABEL[exercise.loadType]}{!bodyweight && ` · ${exercise.unit}`}
        {exercise.deletedAt ? ' · eliminado del catálogo' : ''}
      </p>

      {history.length === 0 ? (
        <p className="empty">Todavía no hay registros de este ejercicio.</p>
      ) : (
        <>
          <div className="tiles tiles-2">
            <div className="tile">
              <span className="tile-label">Récord</span>
              <b>{recordSet ? formatSet(recordSet, exercise.loadType) : '—'}</b>
              <span className="tile-sub">{recordEntry?.date ? formatDate(recordEntry.date, false) : 'registro base'}</span>
            </div>
            <div className="tile">
              <span className="tile-label">Último</span>
              <b>{latest ? formatSet(latest.best, exercise.loadType) : '—'}</b>
              <span className="tile-sub">
                {previous && latest ? <TrendBadge trend={latest.trend} withLabel /> : latest?.date ? formatDate(latest.date, false) : 'registro base'}
              </span>
            </div>
            {bestE1rm !== null && (
              <div className="tile">
                <span className="tile-label">1RM estimado</span>
                <b>≈ {formatNumber(Math.round(bestE1rm * 10) / 10)} {suffix}</b>
                <span className="tile-sub">estimación (Epley)</span>
              </div>
            )}
            <div className="tile">
              <span className="tile-label">Sesiones</span>
              <b>{history.filter((e) => e.sessionId).length}</b>
              <span className="tile-sub">registradas</span>
            </div>
          </div>

          <section className="card">
            <div className="card-head">
              <h2>{bodyweight ? 'Repeticiones' : showE1rm ? '1RM estimado' : 'Mejor serie'}</h2>
              {canEstimate && (
                <Segmented label="Qué mostrar" value={metric} onChange={setMetric} options={[{ value: 'best', label: 'Peso' }, { value: 'e1rm', label: '1RM est.' }]} />
              )}
            </div>
            <LineChart points={points} unit={bodyweight ? 'repeticiones' : suffix} />
            {showE1rm && <p className="hint">El 1RM es una estimación con la fórmula de Epley, no una marca real.</p>}
          </section>

          <section>
            <h2 className="group-title">Historial</h2>
            <div className="list">
              {[...history].reverse().map((e) => (
                <div key={e.key} className="history-row">
                  <div className="history-head">
                    <span className="list-title">{e.date ? formatDate(e.date) : 'Registro base'}</span>
                    <span className="history-badges">
                      {e.isRecord && <RecordBadge />}
                      {e.trend !== 'new' && <TrendBadge trend={e.trend} />}
                    </span>
                  </div>
                  {e.sessionId && <span className="list-sub">{sessionLabel.get(e.sessionId) ?? ''}</span>}
                  <div className="logged">
                    {e.sets.map((s) => (
                      <button key={s.id} className={`chip${s.id === e.best.id && e.sets.length > 1 ? ' chip-best' : ''}`} onClick={() => setEditing(s)}>
                        {formatSet(s, exercise.loadType)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="hint">Toca una serie para corregirla. El peso se muestra tal como lo anotaste.</p>
          </section>
        </>
      )}
      {editing && <SetEditor set={editing} exercise={exercise} onClose={() => setEditing(null)} />}
    </main>
  );
}
