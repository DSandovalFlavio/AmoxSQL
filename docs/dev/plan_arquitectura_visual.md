# Plan: arquitectura visual

> Llevar toda la interfaz a la retícula de `guia_arquitectura_visual.md`: una
> escala de espacio, dos líneas verticales por panel, un ritmo vertical, seis
> niveles de texto. Antes / después: `mockup_arquitectura_visual.html`.
> Abierto el 2026-11-26 tras la «C» del indicador (rama `claude/indicador-sin-c`).

## Principios del trabajo

- **Primero la regla, luego los sitios.** Fase 0 deja los tokens, la clase de
  etiqueta de sección y el script con techos; cada fase siguiente sólo aplica.
- **Por zonas de pantalla, no por archivo CSS**: el usuario ve un panel entero; un
  panel a medias se ve peor que uno sin tocar.
- **Cada fase se mira en la app real** (Electron con home temporal, o
  `localhost:5173/?apiPort=…`), en Amox Dark y en un tema claro, con capturas antes
  / después en la descripción del PR. `pnpm test` completo al final de cada fase.
- **Los techos sólo bajan.** Al tocar un componente, sus `style={{…}}` de
  espaciado pasan a clases (`probarEstilosEnLinea` baja con ellos).
- Fuera de alcance: la bienvenida, el contenido que diseña el usuario (láminas,
  gráficos, Markdown renderizado), Monaco por dentro.

---

## F0 · La regla, medible

- `01-base.css`: `--space-0_5` (2 px) y `--space-1_5` (6 px); tokens de forma:
  `--alto-cabecera: 36px`, `--alto-control: 28px`, `--alto-fila: 28px`,
  `--linea-caja: var(--space-2)`, `--linea-contenido: var(--space-4)`.
- `26-utilidades.css` (o `27-arquitectura.css` al final de la lista):
  `.etiqueta-seccion` + `.etiqueta-seccion-n`, `.cabecera-panel`, `.fila-lista`,
  `.barra-herramientas` con la anatomía de la guía §6.
- `scripts/probarArquitecturaVisual.mjs` (`@suite rapida`): cuenta espaciados
  fuera de escala, tamaños de letra fuera de los 7, radios fuera de los 5 y reglas
  en mayúsculas que no son la etiqueta; techos = lo de hoy.
- `guia_estilos.md` §6 y §7.2 apuntan a la guía nueva (se quitan los valores que
  la contradicen: «padding 8px 14px», «14px 14px 8px»).

**Hecho cuando**: la suite pasa con los techos de hoy y la app se ve igual.

## F1 · El explorador de archivos y la cáscara (lo de la captura)

- Cabecera de panel a 36 y fila de pestañas del editor a 36: una sola línea
  horizontal de lado a lado (`.sidebar-header`, `.tab-bar`, `.lm-*`).
- Explorador: buscador y barra de dirección en la línea de caja; 12 entre
  bloques; «OPEN EDITORS» / «FAVORITES» y los grupos («FOLDERS», «.SQL»,
  «.AMOXVIS») con `.etiqueta-seccion` (el grupo deja de ser un `style={{…}}`
  en `FileExplorer.jsx`); filas de 28 con el icono en la línea de contenido,
  también las de «Open Editors»; árbol con sangrado de 16.
- Foco por teclado de la fila por dentro (hoy un contorno de acento rodea la
  fila al hacer clic).
- Barra de actividad: su primer botón alineado con la cabecera del panel.

**Hecho cuando**: en el explorador sólo hay dos bordes izquierdos (medido con
`getBoundingClientRect`, se deja como comprobación en `probarInteraccion`).

## F2 · Los demás paneles laterales

Data (explorador de base, fuentes, destinos, Extensions), Library (Snippets,
Functions, History, Saved), Assistant (historial), Deep Dive, dbt, Git,
Operations. Cada uno: cabecera de 36 (las pestañas de Library van **en** la
cabecera), etiquetas de sección únicas (Data deja su título verde), filas de 28,
dos líneas verticales.

## F3 · La zona del editor

Fila de pestañas, la barra sobre cada editor (SQL, notebook, `.amoxvis`,
Report Flow, Data Flow, Canvas, diagrama), la barra de resultados y su paginación,
los paneles derechos de configuración (Story Flow, nodos de Data Flow, barra
lateral del notebook). Anatomía de barra de herramientas (§6.3): 36 de alto,
grupos a 8, botones a 4.

## F4 · Diálogos y Settings

Todos los diálogos con la cabecera canónica (§7.6 de estilos) y el cuerpo / pie
de la guía §6.4; formularios con la etiqueta encima y 16 entre campos; Settings
con su título de vista, 24 entre grupos. Importar datos, exportar, Export
project, workspaces, fuentes, programaciones, la ficha de una ejecución.

## F5 · Texto y radios en toda la app

Los 28 tamaños de letra a 7 (los medios píxeles: 11,5 → 11 o 12 según el papel;
12,5 → 12 o 13) y los 22 radios a 5. Es la fase más mecánica y la que más se nota
en conjunto; va después de F1–F4 para no cambiar dos veces lo mismo.

## F6 · La cola

Assistant (mensajes, bloques de herramientas, propuestas), Canvas (tarjetas),
Operations, galería, menús contextuales, toasts, tours. Los techos de
`probarArquitecturaVisual` llegan a 0 en espaciado y texto, y la suite pasa a
exigir la escala sin techo.

---

## Orden y tamaño

| Fase | Se nota | Esfuerzo | Riesgo |
|---|---|---|---|
| F0 | nada (a propósito) | pequeño | nulo |
| F1 | **mucho**: es lo que se ve siempre | medio | bajo |
| F2 | mucho | medio-grande | bajo |
| F3 | medio | grande | medio (cada editor es distinto) |
| F4 | medio | medio | bajo |
| F5 | en conjunto | medio, mecánico | bajo |
| F6 | poco a poco | grande, repartido | bajo |

F0 + F1 caben en una entrega y ya arreglan lo de la captura; F2–F6 pueden ir en
la 6.1 o repartidas.

## Bitácora

- 2026-11-26 — Auditoría, guía, maqueta y este plan.
