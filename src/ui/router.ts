import { useSyncExternalStore } from 'react';

export type Tab = 'inicio' | 'rutinas' | 'entrenar' | 'progreso' | 'perfil';
const TABS: Tab[] = ['inicio', 'rutinas', 'entrenar', 'progreso', 'perfil'];
/** Direcciones de la versión anterior de la app. */
const OLD: Record<string, { tab: Tab; param: string | null }> = {
  constancia: { tab: 'progreso', param: 'constancia' },
  datos: { tab: 'perfil', param: null },
};

export interface Route {
  tab: Tab;
  param: string | null;
}

function current(): string {
  return window.location.hash;
}

function subscribe(cb: () => void): () => void {
  window.addEventListener('hashchange', cb);
  window.addEventListener('popstate', cb);
  return () => {
    window.removeEventListener('hashchange', cb);
    window.removeEventListener('popstate', cb);
  };
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, current);
  const [tab, param] = hash.replace(/^#\/?/, '').split('/');
  if (OLD[tab]) return OLD[tab];
  return { tab: TABS.includes(tab as Tab) ? (tab as Tab) : 'inicio', param: param ? decodeURIComponent(param) : null };
}

let depth = 0;

/** Cambia de pestaña sin acumular historial (atrás sale de la app). */
export function goTab(tab: Tab, param?: string): void {
  depth = 0;
  history.replaceState(null, '', `#/${tab}${param ? `/${encodeURIComponent(param)}` : ''}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  window.scrollTo(0, 0);
}

/** Abre una pantalla de detalle; el botón atrás del celular vuelve a la lista. */
export function goDetail(tab: Tab, param: string): void {
  depth++;
  window.location.hash = `#/${tab}/${encodeURIComponent(param)}`;
  window.scrollTo(0, 0);
}

export function goBack(fallback: Tab): void {
  if (depth > 0) {
    depth--;
    history.back();
  } else goTab(fallback);
}
