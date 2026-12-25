import { useState } from 'react';
import type { AppData } from '../db/useData';
import { daysBetween } from '../lib/dates';
import { goTab } from './router';

/** Aviso para hacer copia de seguridad cuando ya pasó el plazo elegido en Perfil. */
export function BackupReminder({ data }: { data: AppData }) {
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
        <button className="btn btn-small btn-primary" onClick={() => goTab('perfil')}>Hacer copia</button>
        <button className="btn btn-small" onClick={() => setHidden(true)}>Luego</button>
      </span>
    </div>
  );
}
