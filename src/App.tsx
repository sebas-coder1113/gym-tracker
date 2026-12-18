import { useEffect } from 'react';
import { DataProvider, useAppData } from './db/useData';
import { Constancia } from './screens/Constancia';
import { Datos } from './screens/Datos';
import { Entrenar } from './screens/Entrenar';
import { Progreso } from './screens/Progreso';
import { Rutinas } from './screens/Rutinas';
import { goTab, useRoute, type Tab } from './ui/router';
import { Toast } from './ui/toast';

const TABS: { tab: Tab; label: string; icon: string }[] = [
  { tab: 'entrenar', label: 'Entrenar', icon: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10' },
  { tab: 'rutinas', label: 'Rutinas', icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01' },
  { tab: 'progreso', label: 'Progreso', icon: 'M4 18l5-6 4 3 7-9M15 6h5v5' },
  { tab: 'constancia', label: 'Constancia', icon: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4M9 15l2 2 4-4' },
  { tab: 'datos', label: 'Datos', icon: 'M12 4v10M8 10l4 4 4-4M5 19h14' },
];

function Shell() {
  const route = useRoute();
  const { settings } = useAppData();

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.tab, route.param]);

  return (
    <>
      {route.tab === 'entrenar' && <Entrenar />}
      {route.tab === 'rutinas' && <Rutinas />}
      {route.tab === 'progreso' && <Progreso exerciseId={route.param} />}
      {route.tab === 'constancia' && <Constancia />}
      {route.tab === 'datos' && <Datos />}
      <nav className="tabbar" aria-label="Secciones">
        {TABS.map((t) => (
          <button key={t.tab} className={route.tab === t.tab ? 'on' : ''} aria-current={route.tab === t.tab ? 'page' : undefined} onClick={() => goTab(t.tab)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <Toast />
    </>
  );
}

export default function App() {
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  );
}
