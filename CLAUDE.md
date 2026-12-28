# Gym Tracker

PWA personal para registrar entrenamientos de gimnasio (reemplaza una hoja de Google Sheets). Un solo usuario, Android, sin backend: datos en IndexedDB, funciona sin conexión. Interfaz en español, pensada para usar con una mano entre series.

## Estado

- Hecho (MVP, dic 2026): Entrenar, Rutinas, Progreso, Constancia, Datos; pruebas de lógica; publicada en GitHub Pages.
- Rediseño "A · Claro y limpio" (25 dic 2026, aprobado con mockups): pestañas Inicio, Rutinas, Entrenar (botón central), Progreso (incluye Constancia) y Perfil (antes Datos). Entrenar usa tabla de series y oculta la barra inferior.
- Fuera del MVP (no añadir sin pedirlo): cuentas, sincronización, temporizador de descanso, nutrición, social, recomendaciones.

## Reglas

- Registrar debe tomar segundos: no añadir pasos ni ventanas al flujo de "Entrenar".
- En Entrenar las filas salen ya rellenadas (tantas como series se hicieron la última vez) y un toque en ✓ guarda la serie; no cambiar eso por formularios.
- Cambios de diseño o estructura: primero mockups con varias versiones y esperar aprobación.
- El ciclo avanza por orden, no por calendario: siguiente pendiente = primer día sin marcar de la vuelta actual. Un día puede estar pendiente, hecho o saltado (se marca en Rutinas): el saltado no cuenta como hecho, pero ya no se pide; la vuelta se cierra cuando no queda ninguno pendiente.
- Cada serie guarda el peso y la unidad tal como se anotó; nunca convertir el historial, solo comparar en kg.
- Récord = más peso, o el mismo peso con más repeticiones. El 1RM (Epley) siempre se etiqueta como estimación.
- Todo registro lleva `id`, `updatedAt`, `deletedAt` (borrado suave) pensando en sincronizar después. Si cambia el esquema: nueva `version()` en Dexie y subir `BACKUP_VERSION`.
- Después de cambiar lógica: `npm test` y `npm run build` deben pasar.

## Dónde está cada cosa

- `src/lib/`: lógica pura con sus pruebas (`cycle`, `records`, `units`, `stats`, `dates`, `csv`). Leer solo si se toca una regla de negocio.
- `src/db/`: Dexie (`db.ts`), rutina inicial (`seedData.ts`), escrituras (`actions.ts`), copias (`backup.ts`), lectura en vivo (`useData.tsx`).
- `src/screens/`: una pantalla por pestaña. `src/ui/`: componentes compartidos (ventanas inferiores, +/−, gráfico, navegación).
- `src/styles.css`: todo el diseño (variables de tema arriba; claro por defecto, oscuro en Perfil). Letra Inter en `src/assets/`. Íconos en `src/ui/Icon.tsx` (sin emojis).
- Mockups del rediseño: https://claude.ai/artifact/RCJK3VPwDxf6sGgrpxGuf9
- `scripts/make-icons.mjs`: regenera los íconos. `scripts/publicar.sh`: prueba y sube `main`.

## Datos clave

- Publicar: es automático. Todo lo que llega a `main` se prueba, compila y publica solo (`.github/workflows/publicar.yml`); si una prueba falla, no se publica. Desde el ordenador, `npm run publicar` prueba y sube `main`. La ruta base `/gym-tracker/` está en `vite.config.ts`.
- Los cambios se pueden pedir desde el ordenador o desde Claude en la web/celular; en ambos casos un cambio solo llega al celular cuando está en `main`.

## Sesiones en la nube (pedidos desde el celular)

- El usuario no es técnico y suele escribir desde el gimnasio: responder corto, en lenguaje simple, y hacer todos los pasos técnicos sin pedirle comandos.
- Al empezar: `npm ci`. Antes de dar un cambio por terminado: `npm test` y `npm run build`.
- Al terminar un cambio, preguntar si lo publica. Publicar = llevar el cambio a `main` y subirlo. Si no se puede subir a `main` directamente, crear el pull request y decirle con clics cómo aceptarlo (botón Merge en GitHub).
- No publicar a medias: `main` siempre debe quedar con pruebas y compilación en verde.
- Repositorio: github.com/sebas-coder1113/gym-tracker · App: https://sebas-coder1113.github.io/gym-tracker/
- Vista previa local: `.claude/launch.json` (`gym-dev` en 5183, `gym-preview` en 4183).
