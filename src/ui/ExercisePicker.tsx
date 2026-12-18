import { useState } from 'react';
import { useAppData } from '../db/useData';
import { summarize } from '../lib/records';
import type { Exercise } from '../lib/types';
import { formatSet } from '../lib/units';
import { ExerciseForm } from './ExerciseForm';
import { Sheet } from './Sheet';

interface Props {
  title: string;
  /** Grupo muscular cuyos ejercicios se muestran primero. */
  muscle?: string;
  excludeIds?: string[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function ExercisePicker({ title, muscle, excludeIds = [], onPick, onClose }: Props) {
  const { exercises, setsByExercise } = useAppData();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const q = plain(query.trim());
  const available = exercises.filter((e) => !excludeIds.includes(e.id) && (!q || plain(`${e.name} ${e.muscle}`).includes(q)));
  const suggested = muscle && !q ? available.filter((e) => e.muscle === muscle) : [];
  const rest = available.filter((e) => !suggested.includes(e));

  const row = (e: Exercise) => {
    const { last } = summarize(setsByExercise.get(e.id) ?? []);
    return (
      <button key={e.id} className="list-row" onClick={() => { onPick(e); onClose(); }}>
        <span className="list-main">
          <span className="list-title">{e.name}</span>
          <span className="list-sub">{e.muscle || 'Sin grupo'} · {last ? formatSet(last, e.loadType) : 'sin registros'}</span>
        </span>
      </button>
    );
  };

  return (
    <Sheet title={title} onClose={onClose} tall>
      <input className="search" type="search" placeholder="Buscar ejercicio…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <button className="btn btn-block btn-dashed" onClick={() => setCreating(true)}>+ Crear ejercicio nuevo</button>
      {suggested.length > 0 && (
        <>
          <h3 className="list-heading">{muscle}</h3>
          <div className="list">{suggested.map(row)}</div>
          <h3 className="list-heading">Todos</h3>
        </>
      )}
      <div className="list">{rest.map(row)}</div>
      {available.length === 0 && <p className="empty">No hay ejercicios que coincidan.</p>}
      {creating && (
        <ExerciseForm
          exercise={null}
          defaultMuscle={muscle}
          defaultName={query.trim()}
          onClose={() => setCreating(false)}
          onSaved={(e) => { onPick(e); onClose(); }}
        />
      )}
    </Sheet>
  );
}
