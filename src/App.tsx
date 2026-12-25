import { useEffect } from 'react';
import { DataProvider, useAppData } from './db/useData';
import { Entrenar } from './screens/Entrenar';
import { Inicio } from './screens/Inicio';
import { Perfil } from './screens/Perfil';
import { Progreso } from './screens/Progreso';
import { Rutinas } from './screens/Rutinas';
import { Icon, type IconName } from './ui/Icon';
import { goTab, useRoute, type Tab } from './ui/router';
import { Toast } from './ui/toast';

const TABS: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: 'inicio', label: 'Inicio', icon: 'home' },
  { tab: 'rutinas', label: 'Rutinas', icon: 'list' },
  { tab: 'entrenar', label: 'Entrenar', icon: 'dumbbell' },
  { tab: 'progreso', label: 'Progreso', icon: 'chart' },
  { tab: 'perfil', label: 'Perfil', icon: 'user' },
];

function Shell() {
  const route = useRoute();
  const { settings, active } = useAppData();

  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme = settings.theme;
      // La barra del sistema toma el color de fondo del tema.
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
    };
    apply();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme]);

  // Al abrir la app con una sesión en curso se entra directo a seguir registrando.
  const hadActive = active !== null;
  useEffect(() => {
    if (hadActive && !window.location.hash) goTab('entrenar');
    // Solo al abrir: después manda la navegación del usuario.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.tab, route.param]);

  return (
    <>
      {route.tab === 'inicio' && <Inicio />}
      {route.tab === 'rutinas' && <Rutinas />}
      {route.tab === 'entrenar' && <Entrenar />}
      {route.tab === 'progreso' && <Progreso param={route.param} />}
      {route.tab === 'perfil' && <Perfil />}
      {route.tab !== 'entrenar' && (
        <nav className="tabbar" aria-label="Secciones">
          <div className="tabbar-inner">
            {TABS.map((t) =>
              t.tab === 'entrenar' ? (
                <button key={t.tab} className="tab-fab" aria-label={active ? 'Seguir entrenando' : 'Entrenar'} onClick={() => goTab(t.tab)}>
                  <Icon name={t.icon} size={26} />
                </button>
              ) : (
                <button key={t.tab} className={route.tab === t.tab ? 'on' : ''} aria-current={route.tab === t.tab ? 'page' : undefined} onClick={() => goTab(t.tab)}>
                  <Icon name={t.icon} />
                  <span>{t.label}</span>
                </button>
              ),
            )}
          </div>
        </nav>
      )}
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
