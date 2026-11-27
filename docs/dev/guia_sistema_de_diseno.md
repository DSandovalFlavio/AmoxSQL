# Guía del sistema de diseño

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

*Pendiente.*

## 4. Cómo se ven los datos

*Pendiente.*

## 5. Iconos

*Pendiente.*

## 6. Componentes base

*Pendiente.*

## 7. Accesibilidad y teclado

*Pendiente.*
