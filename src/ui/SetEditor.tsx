import { useState } from 'react';
import { deleteSet, updateSet } from '../db/actions';
import type { Exercise, SetEntry } from '../lib/types';
import { usesWeight } from '../lib/units';
import { Sheet } from './Sheet';
import { Stepper } from './Stepper';
import { toast } from './toast';

/** Corregir o borrar una serie ya guardada. */
export function SetEditor({ set, exercise, onClose }: { set: SetEntry; exercise: Exercise; onClose: () => void }) {
  const [weight, setWeight] = useState(set.weight);
  const [reps, setReps] = useState(set.reps);
  return (
    <Sheet title={exercise.name} onClose={onClose}>
      <p className="sheet-text">{set.sessionId ? 'Corregir esta serie' : 'Corregir el registro base'}</p>
      <div className="steppers">
        {usesWeight(exercise.loadType) && (
          <Stepper label="peso" unit={set.unit} value={weight} onChange={setWeight} step={exercise.step} />
        )}
        <Stepper label="repeticiones" unit="rep" value={reps} onChange={setReps} step={1} min={1} integer />
      </div>
      <button
        className="btn btn-primary btn-block"
        onClick={async () => {
          await updateSet(set.id, { weight, reps });
          toast('Serie actualizada');
          onClose();
        }}
      >
        Guardar cambios
      </button>
      <button
        className="btn btn-ghost-danger btn-block"
        onClick={async () => {
          await deleteSet(set.id);
          toast('Serie eliminada');
          onClose();
        }}
      >
        Eliminar serie
      </button>
    </Sheet>
  );
}
