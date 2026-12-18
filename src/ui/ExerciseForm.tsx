import { useState } from 'react';
import { deleteExercise, newId, saveExercise } from '../db/actions';
import { useAppData } from '../db/useData';
import type { Exercise, LoadType, Unit } from '../lib/types';
import { LOAD_TYPE_LABEL } from '../lib/units';
import { Segmented } from './bits';
import { ConfirmSheet, Sheet } from './Sheet';
import { toast } from './toast';

interface Props {
  /** Ejercicio a editar, o null para crear uno nuevo. */
  exercise: Exercise | null;
  defaultMuscle?: string;
  defaultName?: string;
  onClose: () => void;
  onSaved?: (exercise: Exercise) => void;
}

const STEPS = [0.5, 1, 2, 2.5, 5, 10];

export function ExerciseForm({ exercise, defaultMuscle, defaultName, onClose, onSaved }: Props) {
  const { exercises } = useAppData();
  const [name, setName] = useState(exercise?.name ?? defaultName ?? '');
  const [muscle, setMuscle] = useState(exercise?.muscle ?? defaultMuscle ?? '');
  const [unit, setUnit] = useState<Unit>(exercise?.unit ?? 'kg');
  const [loadType, setLoadType] = useState<LoadType>(exercise?.loadType ?? 'total');
  const [step, setStep] = useState(exercise?.step ?? 1);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const muscles = [...new Set(exercises.map((e) => e.muscle).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const trimmed = name.trim();
  const duplicate = exercises.some((e) => e.id !== exercise?.id && e.name.toLowerCase() === trimmed.toLowerCase());

  const save = async () => {
    if (!trimmed || duplicate) return;
    const next: Exercise = {
      id: exercise?.id ?? newId(),
      name: trimmed,
      muscle: muscle.trim(),
      unit,
      loadType,
      step,
      updatedAt: Date.now(),
      deletedAt: null,
    };
    await saveExercise(next);
    toast(exercise ? 'Ejercicio actualizado' : 'Ejercicio creado');
    onSaved?.(next);
    onClose();
  };

  return (
    <Sheet title={exercise ? 'Editar ejercicio' : 'Nuevo ejercicio'} onClose={onClose} tall>
      <label className="field">
        <span>Nombre</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Press de banca con barra" />
        {duplicate && <small className="error">Ya existe un ejercicio con ese nombre.</small>}
      </label>
      <label className="field">
        <span>Grupo muscular</span>
        <input value={muscle} onChange={(e) => setMuscle(e.target.value)} list="muscles" placeholder="Ej. Pecho medio" />
        <datalist id="muscles">{muscles.map((m) => <option key={m} value={m} />)}</datalist>
      </label>
      <div className="field">
        <span>Tipo de carga</span>
        <div className="choice-list">
          {(Object.keys(LOAD_TYPE_LABEL) as LoadType[]).map((t) => (
            <button key={t} type="button" className={`choice${t === loadType ? ' on' : ''}`} aria-pressed={t === loadType} onClick={() => setLoadType(t)}>
              {LOAD_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
      </div>
      {loadType !== 'bodyweight' && (
        <>
          <div className="field">
            <span>Unidad</span>
            <Segmented label="Unidad" value={unit} onChange={setUnit} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
            {exercise && unit !== exercise.unit && (
              <small>El historial anterior se queda en {exercise.unit}; no se convierte.</small>
            )}
          </div>
          <div className="field">
            <span>Cada toque de +/− cambia</span>
            <Segmented label="Paso" value={step} onChange={setStep} options={STEPS.map((s) => ({ value: s, label: String(s).replace('.', ',') }))} />
          </div>
        </>
      )}
      <button className="btn btn-primary btn-block" disabled={!trimmed || duplicate} onClick={save}>
        Guardar
      </button>
      {exercise && (
        <button className="btn btn-ghost-danger btn-block" onClick={() => setConfirmDelete(true)}>
          Eliminar del catálogo
        </button>
      )}
      {confirmDelete && exercise && (
        <ConfirmSheet
          title="Eliminar ejercicio"
          message={<>Se quita <b>{exercise.name}</b> del catálogo y de la rutina. Su historial se conserva en las sesiones ya guardadas.</>}
          confirmLabel="Eliminar"
          danger
          onConfirm={async () => {
            await deleteExercise(exercise.id);
            toast('Ejercicio eliminado');
            onClose();
          }}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </Sheet>
  );
}
