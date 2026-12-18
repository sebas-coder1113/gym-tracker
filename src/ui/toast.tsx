import { useSyncExternalStore } from 'react';

let message: string | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(text: string): void {
  message = text;
  emit();
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    message = null;
    emit();
  }, 2600);
}

export function Toast() {
  const text = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => message,
  );
  return text ? <div className="toast" role="status">{text}</div> : null;
}
