// Permite que el botón "atrás" del celular cierre la ventana abierta en vez de salir de la app.
const stack: Array<() => void> = [];
const waiting: Array<() => void> = [];
let ignore = 0;

window.addEventListener('popstate', () => {
  if (ignore > 0) {
    ignore--;
    if (ignore === 0) waiting.splice(0).forEach((fn) => fn());
    return;
  }
  stack.pop()?.();
});

/** Registra una ventana abierta. Devuelve la función para avisar que se cerró desde la interfaz. */
export function pushBackHandler(onBack: () => void): () => void {
  stack.push(onBack);
  history.pushState({ overlay: true }, '');
  return () => {
    const i = stack.indexOf(onBack);
    if (i < 0) return;
    stack.splice(i, 1);
    // Solo se retrocede si la entrada actual del historial es la de la ventana;
    // si ya se navegó a otra pantalla, retroceder desharía esa navegación.
    if ((history.state as { overlay?: boolean } | null)?.overlay) {
      ignore++;
      history.back();
    }
  };
}

/** Ejecuta `fn` cuando las ventanas que se están cerrando ya soltaron el historial. */
export function afterOverlaysClose(fn: () => void): void {
  setTimeout(() => {
    if (ignore === 0) fn();
    else waiting.push(fn);
  }, 0);
}
