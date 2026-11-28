# Plan: el sistema de diseño

> Las siete reglas de `auditoria_sistema_de_diseno.md`, en el orden que se eligió.
> Cada una deja su capítulo en `guia_sistema_de_diseno.md` y una prueba que no deja
> volver atrás. Antes / después: `mockup_sistema_de_diseno.html`.

| # | Regla | Estado |
|---|---|---|
| S1 | Capas y elevación | **Hecha** (2026-11-26) |
| S2 | Textos de la interfaz | **Hecha** (2026-11-26) |
| S3 | Estados: cargando, vacío, error | **Hecha** (2026-11-26) |
| S4 | Cómo se ven los datos | **Hecha** (2026-11-27) |
| S5 | Iconos | **Hecha** (2026-11-27) |
| S6 | Componentes base | **Hecha** (2026-11-27) |
| S7 | Accesibilidad y teclado | **Hecha** (2026-11-27) |

Cómo se trabaja cada una (como la arquitectura visual): la regla y su prueba primero;
luego aplicar, con un convertidor cuando se pueda y a mano cuando no; mirarlo en la app
real; `pnpm test:rapidas` y `pnpm test:app`.

---

## S1 · Capas y elevación — hecha

- Diez capas en `01-base.css` (`--z-flotante` 100 … `--z-presentacion` 2000).
- Los 72 `z-index` de 100 o más, cada uno a la capa de lo que hace (no a la del número
  que tenía): 29 diálogos y pantallas completas (y el vistazo de una celda, uno por
  encima de su velo), 9 que se abren encima de otro diálogo, 19 menús, 4 de arrastrar,
  4 flotantes, la barra de título (2 reglas), los avisos, el tooltip del gráfico, el
  recorrido guiado y la presentación. Los de menos de 100 se quedan: son
  de cada componente.
- 19 sombras de elevación escritas a mano pasan a `--shadow-sm/md/lg` según su
  difuminado (≤ 4 px sm, ≤ 20 px md, más lg); 4 `var(--shadow-x, respaldo)` pierden el
  respaldo, que nunca se usaba.
- `scripts/probarCapas.mjs`: 13 comprobaciones; con el código de antes fallan tres.
- Comprobado en la app: con Settings abierto (velo a `--z-dialogo`), un aviso sale por
  encima. El fallo de los once diálogos a 10000 lo cierra el orden de las capas, que la
  prueba vigila.

## S2 · Textos de la interfaz — hecha

- Detector y corrector en `scripts/lib/textosDeInterfaz.cjs`: texto JSX (entre
  etiquetas, en su línea, tras un icono), atributos (`title`, `placeholder`,
  `aria-label`, `label`, `brandLabel`…), propiedades de objetos de interfaz
  (`label:`, `title:`…), avisos (`toast.*`), las dos ramas de un `? :`.
- Medido antes (textos distintos): 402 en Title Case, 75 con «...», 7 con «!».
  Después: 0, 0, 0.
- Decisiones al aplicar: los nombres de los pasos de Data Flow se quedan (nombres
  propios, también en el servidor y la documentación); las frases de más de siete
  palabras no se tocan (nombran botones y secciones); «Reveal in Explorer» es el
  Explorador de Windows; «Auto Story» es una función.
- Español que quedaba: «guardado / sin guardar» (barra del Markdown), «Salir del
  foco / Foco», el aviso de filas de una tabla en Report Flow y el tooltip de
  «enlazar la altura de resultados». `probarTextosEnIngles` amplía su búsqueda.
- El código que comparaba con una etiqueta vieja, los guiones de capturas
  (`capturas.mjs`) y 64 citas en negrita de la documentación (`docs/en`, `docs/es`)
  siguen a la etiqueta nueva. Los títulos de conversación «New Conversation» no se
  tocan: es el título que guarda el servidor.
- `scripts/probarTextos.mjs`: con el código de antes falla en las tres cuentas.

## S3 · Estados — hecha

- `components/base/Estados.jsx`: `Cargando`, `Vacio`, `Fallo`; su CSS al final de
  `24-seis.css`, con la retícula (texto en la línea de contenido, fallo en la de caja).
- **Giro**: 97 usos de doce clases pasan a `.girando`; se van las doce reglas y cuatro
  `@keyframes` repetidos (queda `spin`). `sp-spin` conserva su color; `stg-spin--muted`
  pasa a `girando texto-tenue`.
- **Cargando**: 36 sitios pasan a `<Cargando>` (paneles, listas, diálogos, los
  `Suspense` de App y del editor). Quedan fuera, a propósito, la pantalla de arranque
  del motor de IA, el «Thinking…» del chat y la carga de un gráfico dentro de una
  lámina (contenido).
- **Error**: 8 sitios pasan a `<Fallo>`, 3 con «Retry» (la carpeta del explorador,
  Operations, la ficha de una ejecución); el `color: 'red'` del explorador se va.
  Los errores de validación de formularios se quedan como texto bajo el campo.
- **Vacío**: 15 pasan a `<Vacio>` (la carpeta vacía del explorador con sus dos
  botones, Data, Saved, conversaciones, historial de ejecuciones, registro de Data Flow,
  memorias, skills, galería, comparar, dbt, Functions). Quedan 64 clases propias, con
  techo en la prueba.
- 22 reglas CSS que se quedaron sin uso, fuera.
- Con el código de antes, `probarEstados` falla en seis de sus siete comprobaciones.

## S4 · Cómo se ven los datos — hecha

- `utils/celda.js` (puro: `textoDeCelda`, `esNumerica`, `tipoDeColumna`,
  `tiposDeColumnas`) y `components/base/Celda.jsx` (`Celda`, `claseDeCelda`); CSS
  `celda-num` / `celda-nula` al final de `05-resultados.css`.
- **13 tablas** pasan a `<Celda>`: resultados, vista previa de una tabla y de un
  archivo (con el tipo deducido), los dos de Data Flow (vista previa de un paso e
  inspector), la tarjeta del Canvas, tres del chat (resultado, auditoría de una
  consulta, actividad SQL), las dos de comparar, la vista previa de una fuente y la
  lectura de Excel.
- **Corrección a la auditoría**: decía que la tabla de resultados ya alineaba a la
  derecha; no: formateaba por tipo pero alineaba todo a la izquierda. Ahora sus
  columnas numéricas (celdas y cabecera, con el fijar y el orden a su izquierda) van
  a la derecha con cifras de ancho fijo. Comprobado en la app: 88 celdas numéricas
  en una consulta de 22 filas, `text-align: right` y `tabular-nums`.
- 6 clases de NULL propias (`rt-null`, `ai-null-value`, `cr-null`,
  `chain-inspector-null`, `lz-null`, `fnt-nulo`) y `rt-float`, fuera.
- `scripts/probarDatos.mjs`: con el código de antes encuentra 11 tablas que pintaban
  su propio NULL o `String(valor)`.

## S5 · Iconos — hecha

- `scripts/lib/iconos.cjs` (detector y corrector) y `scripts/probarIconos.mjs`.
- 837 tamaños fuera de la escala pasan al paso más cercano: 8–11 → 12, 13 → 14, 15–18
  → 16, 19–22 → 20, 26–28 → 24, 30–40 → 32. Quedan 12 ×769, 14 ×763, 16 ×156,
  20 ×30, 24 ×20, 32 ×7, 48 ×1.
- 49 trazos cambiados (2.2–2.5 en el editor de diagramas y en Report Flow, 1.6, 1.9)
  vuelven al de serie. Se queda la marca de la casilla del Markdown (3.5).
- Comprobado en la app: los iconos visibles miden 12, 14, 16, 20 y 24; el de 18 es
  el logo de la barra de título (no es un icono).
- Con el código de antes, `probarIconos` encuentra los 837 y los 49.

## S6 · Componentes base — hecha

- **`color-scheme`** por modo: la lista de los 121 `<select>`, los calendarios y las
  barras de desplazamiento del sistema siguen al tema. No se hizo el desplegable propio
  que proponía la auditoría: con esto ya no hace falta.
- **`Dialogo`**: 23 diálogos migrados (22 con un convertidor que empareja velo y
  panel y saca medidas, capa y cierre; la ficha de una ejecución a mano). Todos
  retienen el foco y lo devuelven; los que se cerraban al pulsar fuera lo siguen
  haciendo (ahora al pulsar, no al soltar, para no cerrar al arrastrar una selección).
- **`Menu`**: 9 menús contextuales migrados (pestañas, columnas de resultados,
  archivos, «charts using this query», Data, fuentes, Git, conversaciones,
  extensiones). Un solo aspecto para las cuatro familias de elemento que había.
  Quedan 4 desplegables pegados a su control con su capa en línea (techo).
- **`Tooltips`**: los 756 `title=` salen ya con el aspecto de la app, sin tocarlos.
- **Botones**: 12 primarios pintados a mano pasan a `btn-primario`.
- De paso: «N elementos» en el diálogo de borrar varios archivos (español) → «N items».
- Comprobado en la app: el menú de una tabla en Data abre con el foco en su primer
  elemento; ↓ y Enter abren la vista previa; el diálogo tiene el foco dentro, Tab no
  sale, Escape lo cierra; un tooltip sale en la capa 1300 y su `title` vuelve al irse.

## S7 · Accesibilidad y teclado — hecha

- `hooks/useListaConTeclado.js` en seis listas: explorador de archivos, Open Editors /
  Favorites, árbol de Data (con las fuentes), Source Control, conversaciones y
  pestañas del editor. `aria-expanded` en carpetas (vista de árbol), esquemas,
  tablas, fuentes y secciones de Git; `aria-selected` en pestañas y archivos.
- 46 botones de sólo icono sin nombre lo tienen ahora (la auditoría decía 11: contaba
  sólo los de una línea). Casi todos: «Close», «Remove», «Dismiss», «Clear».
- El anillo de foco vuelve aunque una regla ponga `outline: none`.
- Comprobado en la app: el explorador es un árbol con una parada de Tab; ↓, una letra
  («q» → queries), Enter entra en la carpeta con el foco en su primer archivo, ← sube
  sin perderlo. En Data, → abre una tabla y baja a su primera columna, ← la cierra.
  En las pestañas, ← → se mueven.
- Queda: 99 elementos que sólo se pulsan con el ratón fuera de esas listas (techo).

## El cierre

Las siete reglas están hechas. Cada una tiene su capítulo en
`guia_sistema_de_diseno.md` y una prueba rápida que no deja volver atrás:
`probarCapas`, `probarTextos` (+ `probarTextosEnIngles`), `probarEstados`,
`probarDatos`, `probarIconos`, `probarComponentes`, `probarTeclado`. Lo que queda con
techo (y baja al tocar cada componente): 64 clases propias de estado vacío, 4
desplegables con su capa en línea, 99 elementos que sólo se pulsan con el ratón y los
`style={{…}}` del JSX (`probarEstilosEnLinea`).

## Bitácora

- 2026-11-26 — Auditoría de las siete; el autor elige el orden recomendado.
- 2026-11-26 — S1 hecha.
- 2026-11-26 — S2 hecha.
- 2026-11-26 — S3 hecha.
- 2026-11-27 — S4 hecha.
- 2026-11-27 — S5 hecha.
- 2026-11-27 — S6 hecha.
- 2026-11-27 — S7 hecha: el sistema de diseño completo.
