# Guía del sistema de diseño

> **Viva y con ejemplos: `biblia_visual.html`** (carga el CSS real de la app).

> Las reglas que hacen que AmoxSQL se sienta una sola aplicación y no muchas
> pantallas hechas por separado. Un capítulo por regla, en el orden en que se
> aplican (`plan_sistema_de_diseno.md`). Lo medido antes de cada una está en
> `auditoria_sistema_de_diseno.md`.
>
> Se apoya en `guia_arquitectura_visual.md` (dónde va el espacio) y
> `guia_estilos.md` (colores, temas, clases).

---

## 1. Capas — qué va encima de qué

Cuando dos cosas flotan a la vez —un diálogo y un aviso, un menú dentro de un
diálogo— el que se ve lo decide el `z-index`. AmoxSQL tenía 40 valores, de 0 a
100 000, y los avisos quedaban debajo de once diálogos.

### La regla

**Por debajo de 100, cada componente ordena lo suyo**: el asa de un panel sobre su
contenido, una cabecera pegada, una tarjeta sobre otra. Esos números (1–99) no salen
del componente.

**De 100 para arriba, sólo una capa con nombre**, elegida por lo que el elemento
*hace*, no por cuánto tiene que «ganar»:

| Capa | Valor | Qué va |
|---|---|---|
| `--z-flotante` | 100 | Paneles y avisos flotantes dentro de la app (el historial sobre el editor, el aviso de un nodo de Data Flow, la pista de un recorrido) |
| `--z-arrastre` | 500 | Lo que se ve mientras se arrastra: la pestaña fantasma, la zona donde soltar, la guía del separador |
| `--z-dialogo` | 1000 | Diálogos, pantallas completas (Profiler, gráfico ampliado) y su velo |
| `--z-dialogo-encima` | 1010 | Lo que se abre sobre otro diálogo: confirmar, el aviso de `AlertDialog`, la paleta de comandos, el asistente de workspace, la vista previa de un archivo, la ficha de una ejecución |
| `--z-ventana` | 1050 | La barra de título: sigue a mano con un diálogo abierto (minimizar, mover, cerrar) |
| `--z-menu` | 1100 | Menús contextuales y desplegables, también los que se abren dentro de un diálogo o desde la barra de título |
| `--z-tour` | 1150 | Los recorridos guiados |
| `--z-aviso` | 1200 | Los avisos (toasts): nunca tapados |
| `--z-tooltip` | 1300 | Tooltips, también el de un gráfico |
| `--z-presentacion` | 2000 | La presentación de Report Flow a pantalla completa |

Si algo tiene que quedar justo encima de su propio velo, `calc(var(--z-dialogo) + 1)`
(el vistazo de una celda en resultados).

**En el JSX**, igual: `zIndex: 'var(--z-menu)'`.

### Sombras

Tres niveles, que cada tema ajusta (en uno claro la sombra es suave; en uno oscuro,
honda):

| Token | Para qué |
|---|---|
| `--shadow-sm` | Algo apenas despegado: una tarjeta, un botón flotante |
| `--shadow-md` | Menús, desplegables, tooltips, tarjetas que se arrastran |
| `--shadow-lg` | Diálogos, paneles flotantes grandes |

Una sombra negra escrita a mano (`0 8px 24px rgba(0,0,0,.3)`) no sigue el tema: en
uno claro es una mancha. Los anillos de foco (`0 0 0 2px …`), las sombras hacia un
lado (la de un panel que se despliega) y las interiores (`inset`) no son elevación y
se quedan como están. La auditoría proponía un cuarto nivel (`xl`); al aplicarla no
hizo falta: los diálogos ya usaban `--shadow-lg`.

### Cómo se comprueba

`scripts/probarCapas.mjs` (rápida): ningún `z-index` de 100 o más escrito a mano;
las diez capas existen y guardan su orden (un aviso por encima de cualquier diálogo,
un menú por encima del diálogo que lo contiene, la barra de título por encima de los
diálogos); cada `var(--z-…)` usado existe; ninguna sombra de elevación escrita a
mano. Fuera: la bienvenida y las láminas de Report Flow.

---

## 2. Textos de la interfaz

Una sola manera de escribir lo que el usuario lee: botones, menús, títulos,
tooltips, avisos, campos.

### La regla

- **Mayúscula sólo al inicio** («Add column», «Open in editor», «Save as…»), y en
  los nombres propios: AmoxSQL, DuckDB, SQL, CSV, AI…; los nombres del producto
  (Data Flow, Story Flow, Report Flow, Deep Dive, Canvas, Assistant, Assist,
  Analysis Vault, Chart Gallery, Auto Story, DBT Studio); los temas (Amox Dark…);
  los productos de otros que se integran (Google Sheets, Google Cloud Storage,
  Gemini…); las fuentes tipográficas; los días y meses.
- **Los nombres de los pasos de Data Flow son nombres propios** («Import File»,
  «Export File», «Join Tables»…): el servidor, el historial de cambios, el panel de
  Git y la documentación los usan así. Se escriben como están en `chainNodeTypes.js`.
- **Cuando una frase nombra un botón, una pestaña o una sección**, lleva su
  mayúscula: «switch to Design», «Press Run», «click Compare», «Settings →
  Credentials», «Library › Snippets». Lo que va tras «→» o «›» es un lugar.
- **«…»**, nunca «...». En un botón, sólo si la acción pide algo más antes de
  hacerse («Save as…», «Move to…»); en un estado, siempre («Loading…»).
- **Sin «!»**: «Saved», no «Saved!».
- **En inglés**: nada de español en la interfaz (`probarTextosEnIngles`).
- **El botón dice el verbo**: «Export», «Delete», no «OK».

### Cómo se comprueba

`scripts/probarTextos.mjs` (rápida) usa el detector de
`scripts/lib/textosDeInterfaz.cjs`: Title Case en etiquetas de hasta siete palabras
(una frase más larga suele nombrar cosas por su nombre), «...» y «!» al final. Si es
un nombre propio nuevo, se añade a `PROPIOS` o `FRASES` en ese archivo; con
`--aplicar` corrige solo. `probarTextosEnIngles` mira además las dos ramas de un
`? :` y palabras sueltas sin acento («guardado», «cargando»), que es como se le
escaparon «guardado» / «sin guardar».

## 3. Estados — cargando, vacío, error

Cada sitio que espera datos tiene tres momentos además del normal. Se resuelven con
tres componentes de `client/src/components/base/Estados.jsx`, no con un `<div>` hecho
a mano.

### Cargando

`<Cargando texto="Loading the schema…" />` en el sitio de lo que llega: el icono que
gira y qué se está cargando. `enLinea` dentro de una fila o un texto. Un botón
ocupado no lo usa: cambia su propio texto («Saving…») y se desactiva.

**Un solo giro**: la clase `.girando` (`01-base.css`, 0.9 s). Antes había doce
(`spin`, `dbt-spin`, `ext-spin`, `stg-spin`…) con duraciones de 0.9 a 2 s y cuatro
animaciones iguales con otro nombre.

### Vacío

`<Vacio icono={LuInbox} titulo="No snippets yet" texto="…" accion={…} />`: qué
falta (título en frase, sin punto) y, si se puede, el botón que lo resuelve (un
`btn-primario` y, si hace falta, un `btn-secundario`). `compacto` dentro de una lista
o una sección. Sin «No X found.»: «No tables yet», «No functions match "x"».

### Error

`<Fallo titulo="Couldn't read this folder" detalle={error} onReintentar={cargar} />`:
qué pasó en una línea (desde el punto de vista del usuario), el detalle técnico debajo
(plegado si es largo) y qué hacer («Retry», o una `accion`). Color de
`--color-error`, nunca un literal. Lo usa también el error de la acción de un diálogo
(«Couldn't save», «The import failed»).

Un error de **validación junto a un campo** de un formulario no es un `<Fallo>`: es
el texto de error bajo el campo.

### Cómo se comprueba

`scripts/probarEstados.mjs` (rápida): los tres componentes existen; una sola
animación de giro y ninguna clase vieja; ningún «Loading…» suelto fuera de
`<Cargando>` (salvo la pantalla de arranque del motor de IA y una `<option>`); ningún
error con `color: 'red'`; y un techo para las clases propias de estado vacío que
quedan (64), que baja al convertir cada una a `<Vacio>`.

## 4. Cómo se ven los datos

En una app de datos lo que más se mira son números. Un valor se lee igual en todas
las tablas: resultados, vista previa de una tabla o un archivo, pasos de Data Flow,
tarjetas del Canvas, el chat, comparar.

### La regla

- **Una sola celda**: `<Celda valor tipo />` (`components/base/Celda.jsx`) sobre
  `utils/celda.js`, que usa `utils/formatoCelda.js`. Nunca `String(valor)` ni un
  «NULL» escrito a mano en una tabla.
- **El número, por el tipo de su columna**: separador de miles de la máquina, los
  decimales de su DECIMAL, un BIGINT que no cabe en JavaScript sin perder cifras; un
  DOUBLE redondeado lleva el valor exacto en el título.
- **A la derecha y con cifras de ancho fijo** (`claseDeCelda(tipo)` → `celda-num`),
  también la cabecera de esa columna: así las cifras se comparan de un vistazo.
- **NULL siempre igual**: «NULL», tenue y en cursiva (`celda-nula`); un texto vacío
  se ve vacío.
- **Fechas**: una a medianoche, sin la hora; una marca de tiempo, sin la «T» ni la
  zona.
- **Cuando la tabla no sabe el tipo** (una vista previa, la foto guardada de una
  tarjeta del Canvas), `tiposDeColumnas` lo deduce de los valores: enteros → BIGINT,
  decimales con la misma escala → DECIMAL(38,n), números con decimales → DOUBLE.

Las tablas de metadatos (el detalle de una tabla, comparar esquemas, Operations) no
son datos: no usan `Celda`.

### Cómo se comprueba

`scripts/probarDatos.mjs` (rápida): el formato por tipo, qué es numérico, la
deducción del tipo, y que ningún componente pinte su propio NULL ni `String(valor)`
en una celda.

## 5. Iconos

Todos de la misma familia (Lucide, `react-icons/lu`; nunca emojis), con un tamaño de la
escala y el trazo de serie.

### La regla

| Tamaño | Para qué | Junto a |
|---|---|---|
| 12 | Meta, un aviso pequeño, una etiqueta | texto de 11 |
| 14 | Filas de lista, botones, barras | texto de 13 |
| 16 | Título de una vista o de un diálogo, la X de un diálogo | texto de 14 |
| 20 | Avisos, el icono de un estado vacío | — |
| 24 · 32 · 48 | Sólo lo grande de una página: un vacío de página entera, soltar un archivo | — |

**Trazo**: el de serie (2). En los de 20 o más, `strokeWidth={1.5}` si hace falta que
no pesen. La única excepción es la marca de una casilla (`LuCheck` con trazo de 3 o
más), que tiene que leerse dentro de una caja pequeña.

No son iconos, y quedan fuera: los puntos de estado (un `LuCircle` relleno), el logo
de AmoxSQL y la pantalla de bienvenida.

### Cómo se comprueba

`scripts/probarIconos.mjs` (rápida) con `scripts/lib/iconos.cjs`: ningún icono de
Lucide —ni los que llegan como variable, `<Icon>`, `<Icono>`, `<x.icon>`— con un
tamaño fuera de la escala ni un trazo cambiado. Con `--aplicar` corrige solo.

## 6. Componentes base

Lo que se repite en toda la app es una sola pieza, en `client/src/components/base/`,
para que se comporte igual en todas partes.

### Diálogo — `Dialogo.jsx`

`<Dialogo onCerrar cerrarAlPulsarFuera ancho alto altoMaximo encima relleno etiqueta etiquetadoPor como="form">`.
El velo en su capa; el foco entra al abrir, **no sale con Tab** y vuelve a donde
estaba al cerrar; Escape cierra el de encima. `relleno` (por defecto): panel de 24 con
desplazamiento; `relleno={false}`: una columna con cabecera, cuerpo y pie propios.
Nunca más un `modal-overlay` / `modal-panel` montado a mano.

### Menú — `Menu.jsx`

`<Menu x y onCerrar>` con elementos `.menu-item` (o `role="menuitem"`) y `.menu-sep`.
Se coloca sin salirse de la ventana, en `--z-menu`; se cierra con Escape, al pulsar
fuera o con Tab; **↑ ↓ Inicio Fin** recorren, Enter y Espacio activan. Todas las
clases de elemento que había se ven igual dentro de un `.menu`.

### Tooltip — `Tooltips.jsx`

Montado **una vez** en `App` (ventana principal y emergente). Basta con poner `title`:
el componente lo enseña con el aspecto de la app, a los 400 ms y también al llegar con
el teclado; «Run (Ctrl+Enter)» enseña el atajo como tecla. El `title` se aparta
mientras se ve y vuelve al irse; si el elemento no tiene nombre accesible, el texto
pasa a `aria-label`. Fuera: Monaco y los gráficos, que tienen los suyos.

### Desplegable — el `<select>` nativo, con `color-scheme`

La lista de un `<select>`, el calendario de una fecha y las barras de desplazamiento
sin estilo los pinta Chromium, y siguen al tema sólo si se declara `color-scheme`:
`.mode-dark { color-scheme: dark }`, `.mode-light { color-scheme: light }`
(`03-temas.css`). Sin eso, en un tema oscuro la lista salía blanca. La auditoría
proponía un desplegable propio; con `color-scheme` no hace falta.

### Botón — las tres clases

`btn-primario` (relleno de acento, **uno por vista**), `btn-secundario` (borde),
`btn-texto`, más `btn--peq` (`25-botones.css`). Un `<button>` sin clase se ve como
secundario. Nunca un botón pintado a mano con el acento.

### Cómo se comprueba

`scripts/probarComponentes.mjs` (rápida): las piezas existen y hacen lo suyo (foco,
Escape, flechas); `Tooltips` montado en App; ningún `modal-overlay` / `modal-panel`
en el JSX; menús con su propia capa en línea con techo (4: desplegables pegados a su
control); `color-scheme` por modo; ningún botón primario pintado a mano.

## 7. Accesibilidad y teclado

Todo lo que se hace con el ratón se puede hacer con el teclado, y un lector de
pantalla sabe qué es cada cosa. Para quien trabaja con datos todo el día, el teclado
es lo que más pesa.

### Listas y árboles — `hooks/useListaConTeclado.js`

`useListaConTeclado(ref, { items, rol, rolContenedor, etiqueta, horizontal, onIzquierda, onDerecha, onRenombrar, onBorrar, clave })`
sobre el contenedor de la lista:

| Tecla | Hace |
|---|---|
| Tab | Entra en la lista (una sola parada) y sale de ella |
| ↑ ↓ · Inicio Fin | Se mueve (← → con `horizontal`, en las pestañas) |
| una letra | Salta a la siguiente fila que empieza así |
| Enter · Espacio | Abre (el clic de la fila) |
| → | Abre lo cerrado (`aria-expanded="false"`) o baja a su primer hijo; si no, `onDerecha` |
| ← | Cierra lo abierto; si no, `onIzquierda` (subir de carpeta) |
| Shift+F10 · Menú | Su menú contextual |
| F2 · Supr | `onRenombrar` · `onBorrar` |

Si la lista se pinta de nuevo (abrir una carpeta), el foco no se pierde. La usan el
explorador de archivos, Open Editors y Favorites, el árbol de Data (con las
fuentes), Source Control, las conversaciones y las pestañas del editor. Lo que se
abre y se cierra lleva **`aria-expanded`** (un booleano: `!!valor`).

### Botones

Un elemento que se pulsa es un `<button>`. Un botón de sólo icono lleva nombre:
`aria-label` (o `title`, que el tooltip de la app enseña). Nunca un `<div onClick>`
nuevo fuera de una lista con `useListaConTeclado`.

### El anillo de foco

Sólo con el teclado (`:focus-visible`), al final de la cascada (`26-utilidades.css`)
y con `!important`, porque había 57 `outline: none` sin otro anillo: por fuera en
botones y enlaces, por dentro en las filas (`treeitem`, `option`, `tab`). Un
elemento de menú se ilumina en vez de llevar anillo.

### Ya estaba

Respetar «reducir animaciones» (`01-base.css`), el contraste de cada tema
(`checkThemeContrast`) y Escape en los diálogos (`useEscape`, `Dialogo`).

### Cómo se comprueba

`scripts/probarTeclado.mjs` (rápida): el hook hace lo suyo; las seis listas lo usan;
`aria-expanded` donde algo se abre; ningún botón de icono sin nombre; el anillo de
foco al final; y un techo (99) para los elementos que aún sólo se pulsan con el
ratón fuera de esas listas y de los menús.
