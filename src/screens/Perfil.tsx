import { useEffect, useRef, useState } from 'react';
import { resetAll, updateSettings } from '../db/actions';
import { exportBackup, importBackup, parseBackup, type Backup } from '../db/backup';
import { db } from '../db/db';
import { useAppData } from '../db/useData';
import { buildCsv } from '../lib/csv';
import { daysBetween, formatDate, toISO, todayISO } from '../lib/dates';
import type { Theme } from '../lib/types';
import { Segmented } from '../ui/bits';
import { ConfirmSheet } from '../ui/Sheet';
import { toast } from '../ui/toast';

function download(filename: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Perfil() {
  const { settings, sessions, sets, exById } = useAppData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);

  const backupName = `gym-tracker-copia-${todayISO()}.json`;
  const makeBackup = async () => JSON.stringify(await exportBackup(db), null, 2);
  const markBackup = () => updateSettings({ lastBackupAt: Date.now() });

  const saveBackup = async () => {
    download(backupName, await makeBackup(), 'application/json');
    await markBackup();
    toast('Copia descargada');
  };

  const canShare = typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File(['{}'], backupName, { type: 'application/json' })] });
  const shareBackup = async () => {
    const file = new File([await makeBackup()], backupName, { type: 'application/json' });
    try {
      await navigator.share({ files: [file], title: 'Copia de Gym Tracker' });
      await markBackup();
      toast('Copia compartida');
    } catch {
      // El usuario cerró la ventana de compartir: no pasa nada.
    }
  };

  const onFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    try {
      setPending(parseBackup(await file.text()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer el archivo.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const exportCsv = () => {
    const csv = buildCsv(sets, [...exById.values()], sessions);
    download(`gym-tracker-historial-${todayISO()}.csv`, '﻿' + csv, 'text/csv;charset=utf-8');
    toast('Historial exportado');
  };

  const askPersist = async () => {
    const ok = (await navigator.storage?.persist?.()) ?? false;
    setPersisted(ok);
    toast(ok ? 'Almacenamiento protegido' : 'El navegador no lo concedió todavía. Instala la app y vuelve a intentarlo.');
  };

  const lastBackup = settings.lastBackupAt;
  const doneCount = sessions.filter((s) => s.status === 'done').length;

  return (
    <main className="screen">
      <h1>Perfil</h1>

      <section className="card">
        <label className="field">
          <span>Tu nombre</span>
          <input
            type="text"
            autoComplete="given-name"
            maxLength={24}
            placeholder="Para saludarte en Inicio"
            defaultValue={settings.userName}
            onBlur={(e) => {
              const userName = e.target.value.trim();
              if (userName !== settings.userName) void updateSettings({ userName });
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        </label>
        <div className="field">
          <span>Apariencia</span>
          <Segmented<Theme>
            label="Tema"
            value={settings.theme}
            onChange={(v) => void updateSettings({ theme: v })}
            options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }, { value: 'system', label: 'Automático' }]}
          />
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>Copia de seguridad</h2></div>
        <p className="sheet-text">
          Tus datos viven solo en este celular. Guarda una copia de vez en cuando (por ejemplo en Google Drive) para no perderlos.
        </p>
        <p className="status-line">
          Última copia: <b>{lastBackup ? `${formatDate(toISO(new Date(lastBackup)))} (hace ${daysBetween(lastBackup, Date.now())} días)` : 'nunca'}</b>
        </p>
        {canShare && <button className="btn btn-primary btn-block" onClick={shareBackup}>Compartir copia (Drive, correo…)</button>}
        <button className={`btn btn-block${canShare ? '' : ' btn-primary'}`} onClick={saveBackup}>Descargar copia (JSON)</button>
        <button className="btn btn-block" onClick={() => fileRef.current?.click()}>Importar copia…</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        {error && <p className="error">{error}</p>}
        <div className="field">
          <span>Recordarme hacer copia</span>
          <Segmented
            label="Recordatorio de copia"
            value={settings.backupEveryDays}
            onChange={(v) => void updateSettings({ backupEveryDays: v })}
            options={[{ value: 7, label: '7 días' }, { value: 14, label: '14 días' }, { value: 30, label: '30 días' }, { value: 0, label: 'Nunca' }]}
          />
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>Historial en hoja de cálculo</h2></div>
        <p className="sheet-text">Un archivo CSV con todos tus registros ({sets.length}) para abrir en Google Sheets o Excel.</p>
        <button className="btn btn-block" onClick={exportCsv}>Exportar historial (CSV)</button>
      </section>

      <section className="card">
        <div className="card-head"><h2>Almacenamiento</h2></div>
        <p className="status-line">
          Protegido contra borrado automático: <b>{persisted === null ? 'no disponible' : persisted ? 'sí' : 'todavía no'}</b>
        </p>
        {persisted === false && (
          <>
            <p className="hint">El navegador lo concede más fácil cuando la app está instalada en la pantalla de inicio.</p>
            <button className="btn btn-block" onClick={askPersist}>Pedir protección</button>
          </>
        )}
      </section>

      <section className="card">
        <div className="card-head"><h2>Zona de cuidado</h2></div>
        <p className="sheet-text">Borra todas las sesiones y vuelve a la rutina inicial. Haz una copia antes.</p>
        <button className="btn btn-ghost-danger btn-block" onClick={() => setConfirmReset(true)}>Borrar todos los datos</button>
      </section>

      <p className="version">Gym Tracker · versión {__APP_VERSION__}</p>

      {pending && (
        <ConfirmSheet
          title="Importar copia"
          message={
            <>
              La copia del <b>{formatDate(toISO(new Date(pending.exportedAt)))}</b> tiene{' '}
              <b>{plural(pending.data.sessions.filter((s) => !s.deletedAt).length, 'sesión', 'sesiones')}</b> y{' '}
              <b>{plural(pending.data.sets.filter((s) => !s.deletedAt).length, 'registro', 'registros')}</b>. Reemplaza todo lo que hay
              ahora en la app ({plural(doneCount, 'sesión', 'sesiones')}).
            </>
          }
          confirmLabel="Importar"
          onConfirm={async () => {
            await importBackup(db, pending);
            toast('Copia importada');
          }}
          onClose={() => setPending(null)}
        />
      )}
      {confirmReset && (
        <ConfirmSheet
          title="Borrar todos los datos"
          message="Se borran todas las sesiones, series y cambios a la rutina. La app vuelve al estado inicial. Esto no se puede deshacer."
          confirmLabel="Borrar todo"
          danger
          onConfirm={async () => {
            await resetAll();
            toast('Datos borrados');
          }}
          onClose={() => setConfirmReset(false)}
        />
      )}
    </main>
  );
}
