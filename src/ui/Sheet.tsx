import { useEffect, useRef, type ReactNode } from 'react';
import { pushBackHandler } from './backStack';
import { Icon } from './Icon';

let open = 0;

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Ocupa casi toda la pantalla (listas largas). */
  tall?: boolean;
}

/** Ventana que sube desde abajo, al alcance del pulgar. */
export function Sheet({ title, onClose, children, tall }: SheetProps) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const release = pushBackHandler(() => closeRef.current());
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    open++;
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      if (--open === 0) document.body.classList.remove('no-scroll');
      release();
    };
  }, []);

  return (
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet${tall ? ' sheet-tall' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="close" size={20} /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmProps {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmSheet({ title, message, confirmLabel, danger, onConfirm, onClose }: ConfirmProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="sheet-text">{message}</p>
      <div className="row-buttons">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => { onConfirm(); onClose(); }}>
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
