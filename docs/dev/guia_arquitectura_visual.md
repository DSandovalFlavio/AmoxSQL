# Guía de arquitectura visual

> **Viva y con ejemplos: `biblia_visual.html`** (carga el CSS real de la app).

> Cómo se reparte el espacio en AmoxSQL: la retícula, los bordes que se alinean,
> los niveles de texto y la anatomía de cada pieza (panel, sección, fila, barra,
> diálogo). Complementa a `guia_estilos.md` (colores, temas, clases): aquella dice
> *de qué color*, esta dice *dónde y a qué distancia*.
>
> Auditoría: 2026-11-26 sobre 6.0.2. Plan de implementación:
> `plan_arquitectura_visual.md`. Antes / después: `mockup_arquitectura_visual.html`.

---

## 0. Lo que encontró la auditoría

La guía de estilos ya pedía múltiplos de 4 px y una cabecera de panel canónica,
pero nada lo comprobaba y el código se fue por su lado. Medido sobre los 38
archivos CSS (4 983 reglas) y el JSX:

| Qué | Hoy | Debería |
|---|---|---|
| `padding` / `margin` / `gap` con token `--space-*` | **42 de ≈2 520** (1,7 %) | todos |
| Valores distintos de `padding` | **35** (5, 7, 9, 11, 13 px… fuera de la escala) | 8 |
| Valores distintos de `gap` | 20 | 6 |
| Tamaños de letra distintos | **28** (11,5 · 12,5 · 13,5 · 14,5 · 12,6 px…) | 7 |
| Radios distintos | 22 (3, 5, 7, 9, 10, 13 px…) | 5 |
| Estilos de «etiqueta de sección» en mayúsculas | **46 distintos** en 71 reglas | 1 |
| `style={{…}}` en JSX | 1 377 (648 con espaciado escrito a mano) | sólo lo calculado al pintar |

Y en pantalla (explorador de archivos, medido en la app):

- **Nada separa la barra de dirección de «OPEN EDITORS»: 0 px.** La sección de
  búsqueda lleva `padding: 14px 14px 0` y la cabecera de la sección, `4px 10px`.
- **Bordes izquierdos distintos** en el mismo panel: búsqueda y barra de
  dirección a 14 px, los grupos («Folders», «.sql») a 10 px, la flecha de «OPEN
  EDITORS» pegada al borde y su texto a 28, el icono de cada archivo a 15. El ojo
  no encuentra una línea.
- **Dos estilos de título de sección en el mismo panel**: «OPEN EDITORS» en
  mayúsculas y «Folders» / «.sql» en minúsculas, cada uno con su tamaño y su color.
  El panel Data usa un tercero (verde, semibold); Library ninguno.
- **La cabecera del panel (41 px) y la fila de pestañas del editor (32 px) no
  tienen la misma altura**: «Files» y la pestaña abierta no quedan a la misma
  altura, y la línea de debajo se rompe al cruzar del panel al editor.
- La fila de un archivo mide 32 px y la de «Open Editors» tiene otro relleno
  (`3px 8px 3px 22px`): dos densidades en el mismo panel.

Nada de esto es un error aislado; es la falta de **una retícula**. La guía que
sigue es esa retícula.

---

## 1. La unidad y la escala

**Unidad: 4 px.** Todo espacio es un paso de esta escala, escrito con su token:

| Token | px | Para qué |
|---|---|---|
| `--space-0_5` *(nuevo)* | 2 | Sólo dentro de un control: entre un icono y su contador, el borde de un chip |
| `--space-1` | 4 | Entre filas de una lista; icono ↔ texto en un control pequeño |
| `--space-1_5` *(nuevo)* | 6 | Icono ↔ texto en una fila; botones de una barra entre sí |
| `--space-2` | 8 | Relleno interior de fila y de control; hueco entre controles |
| `--space-3` | 12 | Entre bloques de un mismo panel (búsqueda → contenido) |
| `--space-4` | 16 | **Margen del panel** (gutter); entre secciones |
| `--space-5` | 20 | Relleno de un diálogo |
| `--space-6` | 24 | Entre grupos grandes de un diálogo o de Settings |
| `--space-8` | 32 | Respiración de una página (Settings, workspaces, bienvenida) |

2 y 6 existen porque una interfaz densa los necesita (hoy son 101 y 236 usos),
pero **sólo dentro de un control o una fila**: nunca para separar bloques.
Cualquier otro valor (5, 7, 9, 10, 11, 13, 14, 18 px…) no se escribe.

---

## 2. Las dos líneas verticales

Todo panel tiene **dos líneas** a las que se alinea cada cosa:

```
│← 8 →│← 8 →│
│     │     │
│  ┌──┴─────┴───────────────┐   línea de CAJA     (8 px)  — donde empieza el fondo
│  │  🔍 Search files…       │   línea de CONTENIDO (16 px) — donde empieza el texto
│  └────────────────────────┘
│     OPEN EDITORS          1
│  ┌──────────────────────────┐
│  │  ▣ ventas.sql            │  ← el fondo de la fila empieza en la caja,
│  └──────────────────────────┘    el icono en el contenido
│     FOLDERS               4
```

- **Línea de caja = 8 px** desde el borde del panel: el borde izquierdo de todo lo
  que tiene fondo o borde (fondo de la fila seleccionada, tarjetas, avisos).
- **Línea de control = 12 px** (`--linea-control`, 6.0.2): buscadores, barra de
  dirección y filtros bajo la cabecera. A 8 rozaban el borde y la barra de
  desplazamiento; 4 más adentro que los fondos de las filas se leen como controles.
- **Línea de contenido = 16 px** (caja + 8 de relleno): el primer icono o la
  primera letra de todo lo demás (título del panel, etiquetas de sección, icono de
  cada fila, la lupa del buscador).
- Lo mismo a la derecha: la caja termina a 8 px, el contenido (contadores, kebab)
  a 16 px.
- El sangrado de un árbol es de **16 px por nivel**. En una fila de árbol la
  flecha de plegar es lo primero en la línea de contenido y el icono va detrás;
  en una **etiqueta de sección** plegable (Open Editors, Favorites) la flecha va
  en la línea de contenido, como los iconos de las filas, y el título detrás, sobre
  los nombres (6.0.2: antes colgaba en el margen y no alineaba con nada).
- Dentro de **Library** las pestañas son la cabecera de 36; el título de cada
  panel es una fila de 28, 4 bajo las pestañas, y su buscador va 8 debajo.

Si algo no cae en una de las dos líneas, está mal colocado.

---

## 3. El ritmo vertical

| Pieza | Alto | Notas |
|---|---|---|
| Barra de título | 40 | `--titlebar-height`, sin cambios |
| **Cabecera de panel** y **fila de pestañas del editor** | **36** | La misma altura a los dos lados, para que su línea inferior sea una sola |
| Control (buscador, barra de dirección, select, botón) | 28 | Botón pequeño `btn--peq`: 24 |
| Fila de lista | 28 | Archivos, tablas, conversaciones, snippets, editores abiertos: todas iguales |
| Etiqueta de sección | 32 | 16 de texto + su aire: 12 arriba y 4 abajo (`.etiqueta-seccion`) |
| Botón de icono | 24 × 24 | Icono de 14 px |

Separaciones dentro de un panel, de arriba abajo:

```
cabecera 36  ── línea ──
   12
buscador 28
    8
barra de dirección / filtros 28
   12
SECCIÓN (etiqueta)
    4
fila · fila · fila      (1 px entre filas: sólo el aire de los fondos)
   12
SECCIÓN
```

Regla corta: **12 entre bloques y antes de cada sección, 4 entre la etiqueta y
lo suyo.** (La maqueta proponía 16 antes de cada sección; al aplicarlo, 12 en
todas es una regla más simple y la etiqueta lleva su aire dentro, así que no
depende de qué hay encima.)

---

## 4. Los niveles del texto

Seis papeles, cada uno con UNA receta. Ningún otro tamaño:

| Papel | Tamaño | Peso | Color | Ejemplo |
|---|---|---|---|---|
| Título de vista | 14 (`--text-md`) | 600 | `--text-primary` | Cabecera de un diálogo, de Settings |
| Título de panel | 13 (`--text-base`) | 600 | `--text-primary` | «Files», «Data» |
| **Etiqueta de sección** | 11 (`--text-xs`) | 600, MAYÚSCULAS, `0.06em` | `--text-tertiary` | OPEN EDITORS, FOLDERS, .SQL, SOURCES |
| Texto de fila / cuerpo | 13 (`--text-base`) | 400–500 | `--text-secondary` → `--text-primary` activa | Nombre de archivo, tabla |
| Secundario | 12 (`--text-sm`) | 400 | `--text-secondary` | Descripción, subtítulo |
| Meta | 11 (`--text-xs`) | 400–500 | `--text-tertiary` | Tamaño, fecha, contadores |

Sólo estos tamaños existen en la interfaz: **11, 12, 13, 14, 16, 20, 24**, y **32**
para una cifra grande (un KPI) (las
pantallas de bienvenida y las miniaturas de Settings siguen exentas, como en
`probarTamanoMinimo`). Nada de medios píxeles.

La etiqueta de sección es **una clase**, `.etiqueta-seccion`, con su contador
opcional `.etiqueta-seccion-n` a la derecha. Sustituye a las 46 variantes.

---

## 5. Radios

| Token | px | Para qué |
|---|---|---|
| `--radius-sm` | 4 | Chips, kbd, botón de icono |
| `--radius-md` | 6 | Filas, controles, botones |
| `--radius-lg` | 8 | Tarjetas, avisos, menús |
| `--radius-xl` | 12 | Diálogos, paneles flotantes |
| `--radius-full` | ∞ | Sólo insignias, contadores, avatares, puntos de estado |

Regla anidada: **un elemento dentro de otro lleva un radio menor** (radio de
fuera − relleno). Y nunca una franja de color a la izquierda de algo redondeado
(`probarIndicadorSinCurva`).

---

## 6. Anatomía de las piezas

### 6.1 Panel lateral

```
┌ cabecera 36 ─────────────────────────────┐  título de panel a 16 px, acciones
│ [icono 14] Files              + New ⟳ ⋯ │  a 8 px del borde derecho (24×24)
├──────────────────────────────────────────┤  única línea del panel
│ 12                                        │
│ [buscador 28, control 12→12]              │
│ 8                                         │
│ [barra de dirección / filtros 28]         │
│ 12                                        │
│ ETIQUETA DE SECCIÓN                     n │
│ filas de 28                               │
│ 16                                        │
│ ETIQUETA DE SECCIÓN                     n │
└──────────────────────────────────────────┘
```

- Una sola línea divisoria: bajo la cabecera (ya lo dice `guia_estilos` §7.4).
- Si el panel tiene pestañas (Library, History, dbt), van **en** la cabecera de 36
  como control segmentado, no en lugar de ella: el título del panel sigue a la
  izquierda o la pestaña activa hace de título, pero la altura no cambia.
- Las secciones plegables («Open Editors», «Favorites») son etiquetas de sección
  con flecha: la flecha cuelga en el margen, el texto queda en la línea de contenido.
- La barra de actividad (Files, Search, Data…) no entra en la retícula del panel:
  sus botones llevan el nombre debajo del icono (43 px) y no caben en 36.

### 6.2 Fila de lista

`alto 28 · fondo de 8 a 8 · relleno 0 8 · icono 14 · hueco icono-texto 6 · radio 6`.
Meta y kebab a la derecha, alineados a 16 px. Seleccionada: fondo del acento
(14 %), sin franja. Hover: `--hover-bg`. Foco por teclado: anillo `--focus-ring`
**por dentro** (`outline-offset: -1px`), nunca un contorno que se salga de la fila.

### 6.3 Barra de herramientas (sobre el editor, sobre los resultados)

`alto 36 · relleno 0 12 · grupos separados por 8, botones dentro de un grupo por 4`.
(La guía decía 0 8; al aplicarla, el cuaderno y la barra general ya usaban 12 y la
barra suele empezar con texto —el nombre del archivo—, que a 8 queda pegado.)
A la izquierda lo que dice *dónde estoy* (ruta, nombre), a la derecha lo que
*hago*. Un solo botón primario por vista (`guia_estilos` §3.2 ter).

### 6.4 Diálogo

`radio 12 · título 14 semibold`. Un diálogo grande lleva la cabecera canónica de 48
(`guia_estilos` §7.6) y el cuerpo con relleno 20; uno compacto (confirmar, guardar,
exportar), sin cabecera, lleva relleno 24 en todo el panel — los 23 `.modal-panel`
ya lo hacían. Botones a la derecha, separados por 8. Entre grupos de campos 24;
entre una etiqueta y su control 6; entre campos 16.

### 6.5 Formulario y Settings

Etiqueta encima del control (no a su lado) salvo en interruptores y casillas, que
van en una fila `control · 8 · texto`. La ayuda bajo el control, a 4, en
*secundario*. Una sección de Settings: título de vista + 16 + campos.

### 6.6 Tarjeta y aviso

`relleno 12 · radio 8 · hueco interno 8`. El estado se dice con palabras o con el
fondo (`guia_estilos`), nunca con una franja lateral.

---

## 7. Cómo se comprueba

Como `probarEstilosEnLinea` y `probarTamanoMinimo`: un script rápido con
**techos que sólo bajan**, `scripts/probarArquitecturaVisual.mjs`:

- valores de espaciado fuera de la escala (§1);
- tamaños de letra fuera de §4;
- radios fuera de §5;
- texto en mayúsculas que no sigue la receta de la etiqueta (11 px · 0.06em).

Tras F6 los techos están en lo que queda a propósito: 4 espacios (el canalón del
cuaderno y el hueco de los semáforos de la ventana en Mac, ambos en `calc()`), un
tamaño (el icono de soltar archivos) y un radio (la caja con forma de almacén del
diagrama). Un valor nuevo fuera de la escala hace fallar la suite. Y cada fase se mira en la app real, en un tema oscuro y uno claro, con
captura de antes y después.

## 8. Qué no se toca

- La pantalla de bienvenida (intocable, decisión del autor).
- El contenido de documentos que el usuario diseña: láminas de Report Flow y su
  presentación, la tarjeta del gráfico de Story Flow (título, idea, nota al pie),
  Markdown renderizado. Esta guía es para el *chrome*. La suite los excluye con
  la misma lista (`CONTENIDO`: `deck-slide…`, `mde-preview-body`, lo que mide en
  `--u`).
- Monaco por dentro.
