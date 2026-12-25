import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { applyDesignDefaults, discardEmptyStaleSession, ensureSeed } from './db/actions';
import './styles.css';

// Funciona sin conexión: la app se guarda en el celular y se actualiza sola.
registerSW({ immediate: true });

// Pide al navegador que no borre los datos automáticamente.
void navigator.storage?.persist?.();

const root = createRoot(document.getElementById('root')!);

ensureSeed()
  .then(() => applyDesignDefaults())
  .then(() => discardEmptyStaleSession())
  .then(() => root.render(<App />))
  .catch((e: unknown) => {
    root.render(
      <div className="loading">
        No se pudo abrir la base de datos de la app.
        <br />
        {e instanceof Error ? e.message : String(e)}
      </div>,
    );
  });
