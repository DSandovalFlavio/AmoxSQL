# Auditoría del sistema de diseño

> Siete reglas que una aplicación profesional sigue además de la retícula de
> espacios (`guia_arquitectura_visual.md`, ya aplicada). Para cada una: qué es, lo
> medido en el código de hoy, qué nota el usuario, la regla que propongo y cuánto
> cuesta. Sirve para decidir el orden; la guía y el plan de cada una se escriben
> cuando se elija.
>
> Auditoría: 2026-11-26 sobre la rama `claude/indicador-sin-c` (6.0.2 + la
> arquitectura visual). Antes / después: `mockup_sistema_de_diseno.html`.
> Medición: un script que recorre `client/src` (254 `.jsx`, 38 `.css`).

---

## Resumen

| # | Regla | Lo más grave que encontré | Se nota | Esfuerzo | Riesgo |
|---|---|---|---|---|---|
| 1 | Capas y elevación | 40 valores de `z-index` sin escala; los avisos (9999) quedan **debajo** de 11 diálogos (10000) | Al fallar algo | Pequeño | Bajo |
| 2 | Componentes base | 17 diálogos montados a mano, 9 menús contextuales distintos, 756 tooltips del sistema, ningún foco atrapado | Siempre | Grande | Medio |
| 3 | Estados (cargando, vacío, error) | 25 textos de carga, 13 clases de «girando», 73 diseños de vacío; un error pintado `red` | Siempre | Medio | Bajo |
| 4 | Textos de la interfaz | Mayúsculas mezcladas en botones (13 de 34 en Title Case); «...» ×83 junto a «…» ×256; «guardado» en la barra del Markdown | Siempre | Pequeño | Nulo |
| 5 | Iconos | 22 tamaños (de 5 a 48 px) y 9 grosores de trazo | Poco a poco | Pequeño (automático) | Bajo |
| 6 | Accesibilidad y teclado | 256 elementos que se pulsan con el ratón y no con el teclado; el explorador y el árbol de Data no se recorren con flechas | Al usar teclado | Medio | Medio |
| 7 | Cómo se ven los datos | Cuatro tablas con cuatro formas de pintar un número y un `NULL` | En cada consulta | Medio | Bajo |

**Orden que recomiendo:** 1 → 4 → 3 → 7 → 5 → 2 → 6. Lo explico al final.

**Estado:** el autor eligió este orden y las siete están hechas (2026-11-26/27) — ver
`guia_sistema_de_diseno.md` y `plan_sistema_de_diseno.md`. Dos correcciones al aplicarlas:
la tabla de resultados no alineaba los números a la derecha (§7) y los botones de icono
sin nombre eran 47, no 11 (§6).

---

## 1. Capas y elevación — qué va encima de qué

**Qué es.** Cuando dos cosas flotan a la vez (un diálogo y un aviso, un menú dentro
de un panel), el navegador decide cuál se ve con el `z-index`. Sin una escala, cada
componente pone un número «suficientemente alto» y tarde o temprano dos chocan.

**Lo medido.**
- **40 valores distintos**, de 0 a 100 000: `1×18 9999×17 1000×12 10000×11 10×10 2000×10 …
  10001 10002 10050 99998 99999 100000`. No hay ningún token `--z-*`.
- Los avisos (`ToastProvider.jsx`) van a **9999**; once diálogos (`ExportDataModal`,
  `ImportModal`, `AlertDialog`, `DialogProvider`, `PasteJsonModal`…) a **10000**. Por los
  números, un aviso que salta con uno de esos diálogos abiertos queda **debajo** de su
  fondo oscuro (lo dice el código; no lo reproduje).
- El menú de una pestaña está a 99999 (`App.jsx`), el de un archivo a 9999
  (`FileExplorer.jsx`), la presentación de Report Flow a 100000.
- **57 sombras distintas**; 87 de 153 usan uno de los tres tokens (`--shadow-sm/md/lg`).

**La regla.** Siete capas con nombre y nada más:

| Token | Valor | Qué va |
|---|---|---|
| `--z-contenido` | 0 | lo normal |
| `--z-pegado` | 10 | cabeceras pegajosas, barras dentro de un panel |
| `--z-flotante` | 100 | paneles flotantes, desplegables dentro de un panel |
| `--z-dialogo` | 1000 | diálogos y su fondo |
| `--z-menu` | 1100 | menús contextuales y desplegables (también sobre un diálogo) |
| `--z-aviso` | 1200 | avisos: siempre por encima |
| `--z-tooltip` | 1300 | tooltips |

La presentación a pantalla completa es una ventana aparte en espíritu: `--z-presentacion`
2000. Sombras: los tres tokens de hoy más `--shadow-xl` para diálogos; nada más.

**Cómo.** Casi automático: cada número va a la capa de lo que hace (el valor dice poco;
el componente, todo). Una prueba con techo como las demás.

---

## 2. Componentes base — una sola pieza para cada cosa que se repite

**Qué es.** Un diálogo, un menú, un tooltip o un botón se comportan igual en toda la
app porque son *el mismo componente*: cerrar con Escape, devolver el foco, la
animación, el fondo. Si cada sitio monta el suyo, cada uno se porta un poco distinto.

**Lo medido.**
- **17 diálogos** con `modal-overlay`, 13 con su propio estilo en línea (posición, color
  de fondo, `z-index`); 33 `position: 'fixed'` escritos a mano en el JSX.
- **9 componentes** con menú contextual propio (`FileExplorer`, `DatabaseExplorer`,
  `TabBar`, `ResultsTable`, `GitPanel`…); algunos usan la clase común
  `context-menu-item` (47 veces), el contenedor lo monta cada uno.
- **756 tooltips** con `title=`: el del sistema operativo, que tarda ~1 s en salir, no
  sigue el tema y no se puede leer con el teclado. No hay un componente `Tooltip`.
- **Ningún diálogo atrapa el foco**: con uno abierto, Tab sigue recorriendo lo de
  detrás. Escape sí está en 32 componentes (`useEscape`).
- **121 `<select>` nativos**: su lista desplegable la pinta Windows, en blanco o gris
  del sistema, no con el tema.
- Botones: 272 `<button>` sin clase; las tres clases de la 6.0 (`btn-primario`,
  `btn-secundario`, `btn-texto`) se usan 15 veces en total.

**La regla.** Cinco piezas en `client/src/components/base/`: `Dialogo` (fondo, capa,
foco atrapado y devuelto, Escape, cabecera canónica, pie), `Menu` (contextual y
desplegable, flechas y Enter), `Tooltip` (300 ms, del tema, también al enfocar),
`Seleccion` (un desplegable del tema en vez del `<select>`) y `Boton` (los tres niveles).

**Cómo.** A mano, componente por componente; es el cambio más grande y el que más se
nota en «se siente sólida». Empezar por `Dialogo` (17 sitios) y `Menu` (9).

---

## 3. Estados — cargando, vacío, error

**Qué es.** Cada lugar que espera datos tiene tres momentos además del normal: mientras
llegan, cuando no hay nada y cuando algo falló. Si cada uno se resuelve distinto, la app
parece hecha por varias personas.

**Lo medido.**
- **25 textos de carga** distintos: «Loading...» ×12, «Loading…» ×8, «Loading
  preview...», «Loading AI Engine...», «Loading DuckDB functions…», «Loading Story
  Flow…»…; con tres puntos o con «…», con o sin qué se carga.
- **13 clases de «girando»** (`spin`, `amox-spin`, `ext-spin`, `dbt-spin`, `git-spin`,
  `stg-spin`, `mde-spin`, `sp-spin`, `chain-node-spin`…) y 5 animaciones de giro.
- **73 clases de estado vacío** (`db-empty`, `vault-empty`, `git-empty-title`,
  `ai-empty-state`, `cdn-vacio`, `lz-vacio`…), cada una con su icono, tamaño y texto.
- Errores: sólo 9 ofrecen «Retry / Try again»; el explorador pinta su error con
  `color: 'red'` (no sigue el tema ni el contraste).
- 2 esqueletos de carga en toda la app.

**La regla.**
- **Cargando:** `<Cargando>` en el sitio de lo que llega (nunca un texto suelto
  «Loading...»); si tarda más de 1 s dice qué hace. Una sola animación.
- **Vacío:** `<Vacio icono titulo accion>`: qué falta y el botón para resolverlo.
- **Error:** `<Fallo>`: qué pasó en una línea, el detalle plegado y qué hacer
  (reintentar, abrir ajustes…). Color de `--color-error`, nunca un literal.

**Cómo.** Tres componentes y sustituir: los textos de carga se encuentran solos; los
vacíos, uno por uno (73).

---

## 4. Textos de la interfaz

**Qué es.** Una sola manera de escribir: mayúsculas, puntos suspensivos, verbos en los
botones, el mismo nombre para la misma cosa.

**Lo medido.**
- Botones: de 34 etiquetas de varias palabras, **13 en Title Case** («Add Column», «Add
  Aggregation», «Save Snippet», «Open Project») y **21 en frase** («Add layer», «Open in
  editor», «Refresh all», «Add slide»). Hay «Open in Editor» y «Open in editor».
- **«...» ×83** junto a **«…» ×256**.
- **Español en la interfaz:** la barra del Markdown dice «guardado» / «sin guardar»
  (`MarkdownEditor.jsx:1175`). `probarTextosEnIngles` no lo vio porque busca acentos y
  palabras como «de» / «para», y estas no las tienen.
- 15 textos terminados en «!».

**La regla.** Frase (mayúscula sólo al inicio y en nombres propios: Data Flow, Story
Flow, DuckDB…); «…» siempre, y sólo cuando la acción pide algo más antes de hacerse
(«Save as…»); los botones dicen el verbo («Export», no «OK»); sin «!». Una lista de
nombres de cosas (Data Flow, no «chain»; Assistant, no «AI chat»).

**Cómo.** Casi automático con revisión; `probarTextosEnIngles` amplía su lista con las
palabras sin acento («guardado», «cargando»…) y una prueba nueva vigila mayúsculas y
«...».

---

## 5. Iconos

**Qué es.** Un icono tiene el tamaño del texto al que acompaña, y todos el mismo trazo.

**Lo medido.**
- **22 tamaños**: 12 px ×499, 13 ×441, 14 ×323, 11 ×157, 10 ×98, 16 ×84, 15 ×40,
  18 ×36, 20 ×24, 9 ×15, 24 ×15, 28 ×9, 32 ×7, 22 ×6, 8 ×3… y uno de 5.
- **9 grosores de trazo** (2.3 ×28, 2.2, 2.4, 2.5, 1, 1.9, 2.1, 3.5, 1.6); el resto, el de
  serie.
- 1 769 iconos, 233 distintos, todos de la misma familia (bien). 35 SVG a mano.

**La regla.** Cuatro tamaños atados al texto: **12** (meta, 11 px), **14** (fila y
botones, 13 px), **16** (títulos de vista, cabecera de diálogo), **20** (vacíos, avisos
grandes); 32 y 48 sólo en estados vacíos de página. Un trazo: el de serie (2), salvo
1.5 en 20 px o más.

**Cómo.** Automático, como la escala de espacios (10–11 → 12, 13 → 14, 15–18 → 16…), y
una prueba con techo.

---

## 6. Accesibilidad y teclado

**Qué es.** Que todo lo que se hace con el ratón se pueda hacer con el teclado y que un
lector de pantalla sepa qué es cada cosa. Para quien trabaja con datos todo el día, el
teclado es lo que más pesa.

**Lo medido.**
- **256 `<div>` / `<span>` / `<li>` con `onClick`** (las filas del explorador, del árbol
  de Data, del historial…); sólo 6 elementos con `tabIndex` y 1 con `role="button"`: no
  se llega a ellos con Tab.
- El **explorador de archivos y el árbol de Data no se recorren con flechas** (sí la
  paleta de comandos, el chat y algunos selectores: 13 componentes).
- **11 botones de sólo icono sin nombre** (ni `aria-label` ni `title`); 84 con sólo
  `title`.
- 57 `outline: none` y 39 reglas `:focus-visible`: hay anillo de foco global, pero
  algunos controles lo quitan.
- Bien: hay una regla global de «reducir animaciones» (`01-base.css`) y el contraste ya
  se comprueba (`checkThemeContrast`).

**La regla.** Lo que se pulsa es un `<button>` o tiene `role` y `tabIndex`; las listas
y árboles se recorren con flechas, Enter abre y el menú contextual sale también con
Shift+F10; ningún botón sin nombre; nadie quita el anillo de foco sin poner otro.

**Cómo.** Medio y a mano; mejor junto con «Componentes base» (el `Menu` y una
`ListaNavegable` resuelven la mayoría).

---

## 7. Cómo se ven los datos

**Qué es.** En una app de datos lo que más se mira son números. Un número se lee
igual en todas partes: alineado a la derecha, con cifras del mismo ancho, con el mismo
separador de miles y los mismos decimales para el mismo tipo, y un `NULL` que no se
confunda con un texto vacío.

**Lo medido.**
- **Cuatro tablas, cuatro maneras**:

| Dónde | Número | NULL |
|---|---|---|
| Resultados (`ResultsTable`) | por el **tipo** de la columna (`formatoCelda.js`): miles, decimales del DECIMAL — pero **a la izquierda** y sin cifras de ancho fijo (al aplicar S4 se vio que esta línea de la auditoría estaba mal) | «NULL» gris cursiva |
| Vista previa de una tabla (`TablePreviewModal`) | `String(valor)` tal cual, **a la izquierda**, sin miles | «NULL» en color tenue |
| Vista previa de un paso de Data Flow (`ChainDataPreview`) | sin formato | «null» en **minúsculas**, cursiva, 11 px |
| Tarjeta del Canvas (`lienzo/Tarjetas`) | `toLocaleString` con hasta 4 decimales (otro criterio) | «NULL» con su clase |

- `formatoCelda.js` —el bueno— sólo lo usa la tabla de resultados.
- Cifras de ancho fijo (`tabular-nums`) en 14 archivos; falta en las otras tres tablas.

**La regla.** Una sola función, `formatoCelda`, para toda celda de datos que vea el
usuario; un solo componente `<Celda>` (número a la derecha y de ancho fijo, `NULL`
igual en todas partes, fechas con un formato). Las tablas pequeñas (vista previa,
Data Flow, Canvas, chat) lo usan.

**Cómo.** Medio: un componente y cuatro sitios. Es lo que más dice «esto es una
herramienta de datos seria».

---

## El orden y por qué

1. **Capas (1)** — pequeña y arregla un fallo real (avisos tapados).
2. **Textos (4)** — barata, cero riesgo, se ve en cada pantalla; incluye el «guardado».
3. **Estados (3)** — tres componentes y mucho reemplazo; la app deja de «parecer hecha
   por varias personas».
4. **Datos (7)** — la identidad de la app; un componente y cuatro tablas.
5. **Iconos (5)** — automático, como la escala de espacios.
6. **Componentes base (2)** — el salto grande; con 1, 3 y 4 hechos, cada pieza nace ya
   con sus capas, sus estados y sus textos.
7. **Teclado (6)** — encima de los componentes base, que resuelven la mitad.

Cada una, como la arquitectura visual: guía, maqueta, plan, y una prueba con techo que
sólo baja.
