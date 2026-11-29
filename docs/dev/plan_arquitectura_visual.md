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
- 2026-11-26 — **F0 hecha.** Tokens `--space-0_5`, `--space-1_5`, `--linea-caja`,
  `--linea-contenido`, `--alto-cabecera`, `--alto-control`, `--alto-fila` en
  `01-base.css`; `.etiqueta-seccion` en `26-utilidades.css` (va ahí y no en un
  archivo nuevo: las utilidades tienen que ser el último `@import`);
  `scripts/probarArquitecturaVisual.mjs` con techos espacio 911 · letra 219 ·
  radio 158 · mayúsculas 105 (antes de F1, espacio era 917).
- 2026-11-26 — **F1 hecha.** Cabecera de panel a 36 y la fila de pestañas a 35
  dentro de su tarjeta (con el borde de la tarjeta acaban en la misma línea, medido:
  y = 82 las dos); la tarjeta del lateral pierde su `padding-top: 6px`. Título de
  panel a 13 primario en todos los paneles (la regla común de `19-flujos-reparto`).
  Explorador: buscador y barra de dirección de 28 en la línea de caja, 12 / 8 / 12;
  «Open Editors», «Favorites» y los grupos con `.etiqueta-seccion`; filas de 28
  (también las de «Open Editors», a 13 px); árbol a 16 por nivel. Medido en la app:
  título, lupa, texto de cada etiqueta e icono de cada fila a 16 px del borde.
  `pnpm test:rapidas` 43/43, `pnpm test:app` 115/115.
  Decisiones al aplicar: 12 (no 16) antes de cada sección; la flecha de una fila de
  árbol va en la línea de contenido; la barra de actividad queda fuera (sus botones
  con nombre miden 43). Lo que cambia también fuera de Files (sin relleno arriba en
  el lateral, título a 13) deja a Data y Library a medias hasta F2.
- 2026-11-26 — **F2 hecha.** Las cabeceras de Data, Source Control, Saved, dbt,
  Search y Functions a 36 con el título a 13 primario (bloque al final de
  `19-flujos-reparto.css`; Search y Functions en su propio CSS, que se carga
  después); los buscadores 12 bajo la cabecera, en la línea de caja y de 28
  (Snippets y History dejan su `style` por `.fe-nav-section`); el árbol de Data
  con filas de 28. **Library**: sus pestañas son la cabecera de 36 del grupo y la
  cabecera de cada panel de dentro queda sin línea. Medido: todas las cabeceras
  36, el buscador 12 por debajo.
- 2026-11-26 — **F3 hecha.** Las barras de SQL, Markdown, `.amoxvis`, Canvas y
  diagrama a 36 con 12 a los lados (las medí: 36 todas); la barra de resultados con
  36 de mínimo. El cuaderno ya estaba (`.cdn-cab` 36). Report Flow se parte en dos
  filas cuando no cabe, como antes. La guía pasa a «relleno 0 12» en las barras.
- 2026-11-26 — **F4 hecha.** Los 23 `.modal-panel` ya compartían radio 12 y relleno
  24; sus títulos pasan de 16 a 14 (11 diálogos). Settings ya seguía la cabecera
  canónica.
- 2026-11-26 — **F5 y F6 hechas, de una vez**, con un convertidor
  (`scripts/normalizarEscala.mjs`, idempotente: se puede volver a pasar): cada `padding` / `margin` / `gap` / `font-size` / `border-radius` en px
  del CSS y de los `style={{…}}` del JSX va al paso de la escala más cercano
  (empate: relleno hacia arriba, hueco y margen hacia abajo; 14 → 16 porque es la
  línea de contenido); los tokens de 8–10 px (`--text-2xs/xxs/mini`) a 11; todo
  lo que va en mayúsculas a la receta de la etiqueta. Nunca dentro de `calc()`,
  ni en la bienvenida, ni en el contenido del usuario. ≈1 200 espacios, ≈300
  tamaños, ≈200 radios y 99 reglas en mayúsculas. Los píldoras de 20 px pasan a
  `--radius-full`. Techos finales: espacio 4 · letra 1 · radio 1 · mayúsculas 0.
  Primer intento descartado: cambiaba números que no eran estilos (el `padding`
  de `fitView`) y perdía `!important`; el bueno sólo toca dentro de `style={{…}}`.
- Queda fuera, a propósito: la barra de actividad (sus botones con nombre miden
  43), el canalón del cuaderno y los semáforos de Mac (en `calc()`), y los 1 373
  `style={{…}}` que siguen en el JSX (ya con valores de la escala; pasan a clases
  al tocar cada componente, como dice `probarEstilosEnLinea`).
