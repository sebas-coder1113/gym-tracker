import { useAppData } from '../db/useData';
import { buildSessionItems, findDay, groupTitle, nextPendingDay, orderedDays } from '../lib/cycle';
import { relativeDay, todayISO, weekStart } from '../lib/dates';
import { recordEvents } from '../lib/records';
import { sessionsPerWeek, weekStreak } from '../lib/stats';
import { formatGain, formatSet } from '../lib/units';
import { BackupReminder } from '../ui/BackupReminder';
import { Icon } from '../ui/Icon';
import { goDetail, goTab } from '../ui/router';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Inicio() {
  const data = useAppData();
  const { cycle, cycleState, active, sessions, sets, settings, exById, setsByExercise } = data;
  const today = todayISO();
  const name = settings.userName.trim();

  const days = orderedDays(cycle);
  const pending = nextPendingDay(cycle, cycleState);
  const ref = active ? findDay(cycle, active.dayId) : pending;
  const items = active ? active.items : ref ? buildSessionItems(ref.day) : [];
  const title = groupTitle(items.map((it) => it.group), active?.label ?? ref?.label ?? '');
  const registered = active
    ? items.filter((it) => sets.some((s) => s.sessionId === active.id && s.exerciseId === it.exerciseId)).length
    : 0;

  const done = sessions.filter((s) => s.status === 'done');
  const trainedToday = done.some((s) => s.date === today);
  const lastTime = ref ? done.filter((s) => s.dayId === ref.day.id).at(-1) : undefined;

  const perWeek = sessionsPerWeek(done);
  const thisWeek = perWeek.get(weekStart(today)) ?? 0;
  const streak = weekStreak(perWeek, settings.weeklyGoal, today);
  const records = recordEvents(setsByExercise.values());
  const recordsThisMonth = records.filter((r) => r.date.slice(0, 7) === today.slice(0, 7)).length;

  const week = pending ? cycle.weeks[pending.weekIndex] : null;

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">{active ? active.label : (pending?.label ?? 'Gym Tracker')}</p>
          <h1>{name ? `Hola, ${name}` : 'Hola'}</h1>
        </div>
        <button className="round-btn" aria-label="Perfil" onClick={() => goTab('perfil')}>
          {name ? name[0].toUpperCase() : <Icon name="user" size={20} />}
        </button>
      </header>

      <BackupReminder data={data} />

      {days.length === 0 ? (
        <section className="hero">
          <div>
            <p className="eyebrow">Para empezar</p>
            <h2>Crea tu rutina</h2>
            <p className="hero-sub">Tu rutina no tiene días todavía.</p>
          </div>
          <button className="hero-btn" onClick={() => goTab('rutinas')}>Crear mi rutina <Icon name="arrow" size={20} /></button>
        </section>
      ) : (
        <section className="hero">
          <div>
            <p className="eyebrow">{active ? 'Sesión en curso' : trainedToday ? 'Siguiente · hoy ya entrenaste' : 'Hoy toca'}</p>
            <h2>{title}</h2>
            <p className="hero-sub">
              {active
                ? `${registered} de ${plural(items.length, 'ejercicio registrado', 'ejercicios registrados')}`
                : `${plural(items.length, 'ejercicio', 'ejercicios')}${lastTime ? ` · la última vez ${relativeDay(lastTime.date, today)}` : ''}`}
            </p>
          </div>
          <button className="hero-btn" onClick={() => goTab('entrenar')}>
            {active ? 'Continuar entrenamiento' : 'Empezar entrenamiento'} <Icon name="arrow" size={20} />
          </button>
        </section>
      )}

      {week && pending && (
        <section className="card">
          <div className="card-head">
            <h2>Tu ciclo</h2>
            <span>Semana {pending.weekIndex + 1} de {cycle.weeks.length}</span>
          </div>
          <div className="cycle-days">
            {week.days.map((d, i) => {
              const isDone = cycleState.doneDayIds.includes(d.id);
              const isSkipped = cycleState.skippedDayIds.includes(d.id);
              const isNext = d.id === pending.day.id;
              return (
                <div
                  key={d.id}
                  className={`cycle-day${isDone ? ' done' : isSkipped ? ' skipped' : isNext ? ' next' : ''}`}
                  role="img"
                  aria-label={`Día ${i + 1}${isDone ? ', hecho' : isSkipped ? ', saltado' : isNext ? ', siguiente' : ', pendiente'}`}
                >
                  {isDone ? <Icon name="check" size={20} /> : isSkipped ? <Icon name="minus" size={20} /> : i + 1}
                </div>
              );
            })}
          </div>
          <p className="hint">
            {cycleState.doneDayIds.length} de {plural(days.length, 'día', 'días')} del ciclo hechos
            {cycleState.skippedDayIds.length > 0 && ` · ${plural(cycleState.skippedDayIds.length, 'saltado', 'saltados')}`}
            {cycleState.cyclesCompleted > 0 && ` · ${plural(cycleState.cyclesCompleted, 'ciclo completado', 'ciclos completados')}`}
          </p>
        </section>
      )}

      <div className="stats">
        <div className="stat">
          <span>Esta semana</span>
          <b>{thisWeek}/{settings.weeklyGoal}</b>
          <span>sesiones</span>
        </div>
        <div className="stat">
          <span>Récords</span>
          <b className={recordsThisMonth > 0 ? 'good' : ''}>{recordsThisMonth > 0 ? `+${recordsThisMonth}` : '0'}</b>
          <span>este mes</span>
        </div>
        <div className="stat">
          <span>Racha</span>
          <b>{streak}</b>
          <span>{streak === 1 ? 'semana' : 'semanas'}</span>
        </div>
      </div>

      <section>
        <div className="section-head">
          <h2>Récords recientes</h2>
          <button className="link" onClick={() => goTab('progreso')}>Ver todo</button>
        </div>
        {records.length === 0 ? (
          <p className="card hint" style={{ marginTop: 10 }}>Cuando superes una marca, tu récord aparecerá aquí.</p>
        ) : (
          <div className="rows" style={{ marginTop: 10 }}>
            {records.slice(0, 3).map((r) => {
              const ex = exById.get(r.exerciseId);
              return (
                <button key={r.set.id} className="row" onClick={() => goDetail('progreso', r.exerciseId)}>
                  <span className="tile-icon gold"><Icon name="trophy" size={18} /></span>
                  <span className="row-main">
                    <span className="row-title">{ex?.name ?? 'Ejercicio eliminado'}</span>
                    <span className="row-sub">{formatSet(r.set, ex?.loadType ?? 'total')} · {relativeDay(r.date, today)}</span>
                  </span>
                  <span className="pill pill-up">{formatGain(r.set, r.previous)}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
