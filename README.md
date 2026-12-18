# Gym Tracker

App web instalable (PWA) para registrar entrenamientos de gimnasio desde el celular. Uso personal, sin cuentas ni servidor: los datos viven en el dispositivo (IndexedDB) y la app funciona sin conexión.

- **Entrenar**: siguiente día pendiente del ciclo, registro rápido con +/− y "igual que la última vez".
- **Rutinas**: editor del ciclo y catálogo de ejercicios (kg/lb, tipo de carga).
- **Progreso**: gráfico de la mejor serie, 1RM estimado (Epley), historial y récords.
- **Constancia**: calendario, meta semanal, racha y ciclos completados.
- **Datos**: copia de seguridad en JSON, historial en CSV.

## Desarrollo

```bash
npm install
npm run dev        # servidor local
npm test           # pruebas de la lógica
npm run build      # compilación
npm run publicar   # prueba, compila y publica en GitHub Pages
```

Hecho con Vite, React, TypeScript, Dexie y vite-plugin-pwa.
