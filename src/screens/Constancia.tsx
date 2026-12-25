import { useState } from 'react';
import { deleteSession, updateSettings } from '../db/actions';
import { useAppData } from '../db/useData';
import { formatDate, MONTH_NAMES, monthGrid, parseISO, todayISO, weekStart } from '../lib/dates';
import { recentWeeks, sessionsPerWeek, trainedDates, weekStreak } from '../lib/stats';
import type { Session } from '../lib/types';
import { formatSet } from '../lib/units';
import { Icon } from '../ui/Icon';
import { ConfirmSheet, Sheet } from '../ui/Sheet';
import { toast } from '../ui/toast';

export function Constancia() {
  const { sessions, sets, settings, cycleState, exById } = useAppData();
  const today = todayISO();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Session | null>(null);

  const done = sessions.filter((s) => s.status === 'done');
  const perWeek = sessionsPerWeek(done);
  const goal = settings.weeklyGoal;
  const thisWeek = perWeek.get(weekStart(today)) ?? 0;
  const streak = weekStreak(perWeek, goal, today);
  const trained = trainedDates(done);
  const weeks = recentWeeks(perWeek, today, 8);
  const maxBar = Math.max(goal, ...weeks.map((w) => w.count), 1);
  const grid = monthGrid(cursor.year, cursor.month);
  const shift = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };
  const monthCount = done.filter((s) => {
    const d = parseISO(s.date);
    return d.getFullYear() === cursor.year && d.getMonth() === cursor.month;
  }).length;
  const daySessions = openDate ? done.filter((s) => s.date === openDate) : [];

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h2>Esta semana</h2>
          <span className={`tag${thisWeek >= goal ? ' tag-accent' : ''}`}>{thisWeek >= goal ? 'Meta cumplida' : `Faltan ${goal - thisWeek}`}</span>
        </div>
        <p className="big-number">{thisWeek}<span> / {goal} sesiones</span></p>
        <div className="dots" aria-hidden="true">
          {Array.from({ length: Math.max(goal, thisWeek) }, (_, i) => <span key={i} className={i < thisWeek ? 'on' : ''} />)}
        </div>
        <div className="goal-row">
          <span>Meta semanal</span>
          <div className="mini-stepper">
            <button aria-label="Bajar meta" disabled={goal <= 1} onClick={() => void updateSettings({ weeklyGoal: goal - 1 })}>−</button>
            <b>{goal}</b>
            <button aria-label="Subir meta" disabled={goal >= 7} onClick={() => void updateSettings({ weeklyGoal: goal + 1 })}>+</button>
          </div>
        </div>
      </section>

      <div className="tiles">
        <div className="tile">
          <span className="tile-label">Racha</span>
          <b>{streak}</b>
          <span className="tile-sub">{streak === 1 ? 'semana cumplida' : 'semanas cumplidas'}</span>
        </div>
        <div className="tile">
          <span className="tile-label">Ciclos</span>
          <b>{cycleState.cyclesCompleted}</b>
          <span className="tile-sub">{cycleState.cyclesCompleted === 1 ? 'completado' : 'completados'}</span>
        </div>
        <div className="tile">
          <span className="tile-label">Sesiones</span>
          <b>{done.length}</b>
          <span className="tile-sub">en total</span>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <button className="icon-btn" aria-label="Mes anterior" onClick={() => shift(-1)}><Icon name="back" size={20} /></button>
          <h2>{MONTH_NAMES[cursor.month]} {cursor.year}</h2>
          <button className="icon-btn" aria-label="Mes siguiente" onClick={() => shift(1)}><Icon name="right" size={20} /></button>
        </div>
        <div className="calendar">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <span key={d} className="cal-head">{d}</span>)}
          {grid.flat().map((iso, i) =>
            iso === null ? <span key={i} /> : (
              <button
                key={iso}
                className={`cal-day${trained.has(iso) ? ' trained' : ''}${iso === today ? ' today' : ''}`}
                disabled={!trained.has(iso)}
                aria-label={`${formatDate(iso)}${trained.has(iso) ? ', entrenado' : ''}`}
                onClick={() => setOpenDate(iso)}
              >
                {parseISO(iso).getDate()}
              </button>
            ),
          )}
        </div>
        <p className="hint">{monthCount} {monthCount === 1 ? 'día entrenado' : 'sesiones'} este mes. Toca un día marcado para ver la sesión.</p>
      </section>

      <section className="card">
        <div className="card-head"><h2>Últimas 8 semanas</h2></div>
        <div className="bars">
          <div className="goal-line" style={{ bottom: `${(goal / maxBar) * 100}%` }}><span>meta {goal}</span></div>
          {weeks.map((w) => (
            <div key={w.week} className="bar-col" title={`Semana del ${formatDate(w.week, false)}: ${w.count}`}>
              <div className={`bar${w.count >= goal ? ' met' : ''}`} style={{ height: `${(w.count / maxBar) * 100}%` }}>
                {w.count > 0 && <span>{w.count}</span>}
              </div>
            </div>
          ))}
        </div>
        <div className="bar-labels">
          {weeks.map((w) => <span key={w.week}>{parseISO(w.week).getDate()}/{parseISO(w.week).getMonth() + 1}</span>)}
        </div>
      </section>

      {openDate && (
        <Sheet title={formatDate(openDate)} onClose={() => setOpenDate(null)} tall>
          {daySessions.length === 0 && <p className="empty">No hay sesiones este día.</p>}
          {daySessions.map((s) => {
            const mine = sets.filter((x) => x.sessionId === s.id).sort((a, b) => a.createdAt - b.createdAt);
            const ids = [...new Set(mine.map((x) => x.exerciseId))];
            return (
              <div key={s.id} className="session-detail">
                <h3 className="list-heading">{s.label}</h3>
                <div className="list">
                  {ids.map((id) => {
                    const ex = exById.get(id);
                    return (
                      <div key={id} className="history-row">
                        <span className="list-title">{ex?.name ?? 'Ejercicio eliminado'}</span>
                        <div className="logged">
                          {mine.filter((x) => x.exerciseId === id).map((x) => <span key={x.id} className="chip">{formatSet(x, ex?.loadType ?? 'total')}</span>)}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button className="btn btn-ghost-danger btn-block" onClick={() => setToDelete(s)}>Eliminar esta sesión</button>
              </div>
            );
          })}
        </Sheet>
      )}
      {toDelete && (
        <ConfirmSheet
          title="Eliminar sesión"
          message={`Se borra la sesión "${toDelete.label}" del ${formatDate(toDelete.date)} y sus series. El ciclo no retrocede; puedes marcar el día como pendiente en Rutinas.`}
          confirmLabel="Eliminar"
          danger
          onConfirm={async () => {
            await deleteSession(toDelete.id);
            toast('Sesión eliminada');
            setOpenDate(null);
          }}
          onClose={() => setToDelete(null)}
        />
      )}
    </>
  );
}
