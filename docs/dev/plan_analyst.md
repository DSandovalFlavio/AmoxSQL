# Plan · Analyst: analizar con clics y preguntas

> Escrito el 2026-12-30 leyendo `main` en `a39fb3f` (6.1.0). Estado: **F0 hecha** (sin pantalla todavía); el resto, propuesta.
> Mockup que se puede usar: [`mockup_analyst.html`](mockup_analyst.html) (IA simulada, datos inventados).

## 1. Qué es y para quién

**Analyst** es otra forma de abrir el mismo proyecto, para quien tiene datos y preguntas pero no SQL. La app de
hoy pasa a llamarse **Studio** y no cambia.

> Una sesión de análisis donde haces clics o preguntas, y al final te llevas un `.sql`, un notebook o un informe.

| Se ve en Analyst | No se ve |
|---|---|
| Archivos y fuentes del proyecto | dbt, Git, Extensions, Functions, Snippets |
| Las respuestas de la sesión y las sesiones anteriores (una pestaña por sesión) | El editor de SQL y los demás tipos de archivo |
| Tabla, gráfico, pasos y conversación | El lienzo de Data Flow |
| Procesos ya preparados, como formulario | Settings avanzados |

**Lo que lo distingue:** la IA responde con **pasos** que cualquiera puede leer, comprobar y cambiar, y los clics
escriben en esa misma lista. Sin IA, la pantalla sigue siendo útil entera.

## 2. Las palabras

| Palabra | Qué es |
|---|---|
| **Session** | Un análisis de principio a fin: sus respuestas y su conversación. Se guarda sola |
| **Answer** | Una pregunta resuelta: de dónde parte, sus pasos, su tabla o gráfico |
| **Step** | Una transformación en una frase («Sum of ventas by region») y su SQL |

Una respuesta nueva nace al abrir un archivo, con **Continue in a new answer** (parte del resultado de otra) o
cuando la IA contesta algo distinto de lo que se está viendo.

## 3. Lo que el código ya da, y lo que no

| Pieza | Sirve para | Qué le falta |
|---|---|---|
| `server/flujos/pasos.js` | El SQL de 12 pasos, ya probado | El filtro trata «00123» como número; los nombres de columna con comillas no se escapan; `having` es texto libre. Se arregla ahí, y Data Flow lo gana |
| `server/ai/estructurados.js` | Propuestas de la IA por operaciones, validadas en el servidor | Aplicarlo a una lista de pasos en vez de a un grafo |
| `server/excel.js`, `fuentes.js`, `llegadas.js` | Leer Excel difíciles, fuentes con nombre, avisar de un archivo nuevo | Nada |
| Story Flow (`deStoryFlow.js`) | El gráfico | Una elección por defecto y pocos controles a la vista |
| `cuadernoFile.js`, Report Flow | Exportar | Montar el archivo desde los pasos |
| Deep Dive (`InformeDeepDive`) | Preguntas grandes | Abrirse dentro de la sesión. Sigue **sin probar a fondo con un modelo real** |
| `politica.js` | Qué ve un modelo en la nube, aplicado en el servidor | Hoy es por workspace y, sin configurar, permite **todas las filas** |
| `App.jsx` (`PHASE`) | Bienvenida → IDE | Una segunda pantalla; hoy todo el shell es el IDE |

**Tres cosas que salieron al hacer el mockup:**
1. **Resumir se edita sobre las columnas de antes.** Tras agrupar por región ya no existe `ventas`, así que
   «añade también el promedio» no puede salir de la tabla que se ve: el paso ofrece las columnas de su entrada.
2. **El orden se repite al final.** Un `ORDER BY` dentro de un bloque no garantiza el orden del resultado.
3. **La privacidad cambia lo que la IA puede decir.** Con «5 filas de ejemplo» no ve el resultado y no debe citar
   cifras. La pantalla lo dice en vez de disimularlo.

## 4. Decisiones propuestas

- **Dec-97 · Una vista, no otra app.** Analyst y Studio abren el mismo proyecto; se cambia desde la barra de título
  y se recuerda por proyecto.
- **Dec-98 · Un `.sql` normal.** Cada paso es un bloque `WITH` con su frase como comentario. Los pasos viajan en un
  comentario al final. Al abrir, cada bloque se compara con lo que su paso generaría: si coincide, es visual; si se
  editó a mano, pasa a ser un **paso SQL**. Nada se pierde y manda el SQL (como en Dec-77).
- **Dec-99 · La sesión es un archivo** (`.amoxsql/analyst/<id>.json`), no una tabla de la base: así funciona con una
  base de solo lectura, un DuckLake o sin base.
- **Dec-100 · Los archivos no se tocan.** Los pasos solo leen. La primera vez que se abre, el archivo se copia a una
  tabla temporal para que cada clic sea rápido; si el archivo cambia, se avisa y se ofrece **Refresh**.
- **Dec-101 · Sin preguntar por la base de datos.** Analyst abre la del proyecto, o trabaja en memoria si no hay.
  Con varias, usa la última. «Read / Write» no es una pregunta para esta persona.
- **Dec-102 · La IA propone, la persona aplica.** Con vista previa **Before / Proposal**, como en el resto de la app.
  Si la pregunta es otra, la propuesta va a una respuesta nueva.
- **Dec-103 · Nube como camino normal, local como opción.** El motor y los archivos siempre son locales. La primera
  vez se pregunta dónde corre la IA y qué ve; la opción marcada es nombres de columnas y 5 filas. Si el workspace
  ya tiene una política, manda esa.
- **Dec-104 · Exportar no usa IA.** El notebook, el `.sql` y el informe se montan con los pasos. Se elige qué
  respuestas entran.
- **Dec-105 · No se promete «todo SQL».** Primera versión: filtrar, resumir, ordenar, calcular, combinar, primeras
  filas, ocultar, renombrar, quitar repetidos, pivotar y comparar periodos. Lo demás, un paso SQL.

- **Dec-106 · Se ve como Deep Dive.** La sesión es un informe que se lee de arriba abajo, con las clases que ya
  existen (`ddr-*`, `ai-chart`, `dda`, `ai-composer`): a la izquierda las preguntas y los pasos de la abierta, en el
  centro cada respuesta en su tarjeta, y a la derecha, sólo si se pide, el paso que se edita, el SQL o la
  conversación. La regla general queda en [`biblia_visual.html`](biblia_visual.html) § Composición.
- **Dec-107 · Una frase calculada bajo cada resultado** («Centro is the highest…: 34 % of the total»). La escribe
  AmoxSQL con reglas fijas, sin IA, y calla cuando no aplica (varios grupos, tras un filtro del resultado…).
- **Dec-108 · Se copia lo que es lento de leer** (matiza la Dec-100, con los tiempos de la F0). Excel, CSV y JSON se
  copian a una tabla temporal, por detrás de la primera vista; Parquet y las tablas se leen donde están: ahí la copia
  ahorra poco y 50 millones de filas ocupan 3,3 GB de memoria.
- **Dec-109 · Studio es lo predeterminado** (decidido por el autor). En la bienvenida, Studio va primero y sale marcado
  siempre; no recuerda lo elegido la vez anterior. Un proyecto reciente abre en la última vista que se usó en él, que se
  lee en su etiqueta; si nunca se abrió en Analyst, es Studio.

- **Dec-110 · Un clic termina el paso; el panel sólo lo afina.** Lo que ofrece un menú o la barra nace con lo más
  probable ya elegido y se ve al momento, y su panel se abre al lado por si hay que cambiarlo. Lo que no se puede
  adivinar («Filter…») queda «Not finished yet» y se enseña lo de antes. No hay botón de aplicar, salvo en el paso SQL.
- **Dec-111 · Un paso roto no borra nada.** Si se queda sin la columna o el archivo que usa, se dice cuál es y por qué,
  y se ve el resultado hasta el anterior. Nunca se quita ni se arregla solo.
- **Dec-112 · «Continue in a new answer» es un vínculo, no una copia.** La respuesta nueva parte del resultado de la otra
  y cambia con ella. Al quitar la primera, sus pasos pasan a la segunda y el resultado queda igual.
- **Dec-113 · Deshacer es de la sesión abierta.** Unos 60 cambios, en memoria; se pierde al cerrarla. Vale también para
  una respuesta quitada, no para el nombre de la sesión.
- **Dec-114 · Analyst sólo elige lo que hace falta para leer el gráfico.** Tipo (seis), eje, valores y color. Se guarda
  con las claves de Story Flow, así que el mismo gráfico viaja al notebook, al informe y a un `.amoxvis`; lo demás se
  cambia allí («Edit in Story Flow»). Con más de 500 filas o 40 grupos no se dibuja media verdad: se dice y se ofrece
  resumir o quedarse con las primeras. Un área empieza en cero.
- **Dec-115 · Exportar escribe archivos nuevos del proyecto, y nunca encima de otro.** El nombre sale de la sesión y se
  enseña antes; si ya existe, lleva un número. Es una foto: cambiar luego la sesión no cambia el archivo.
- **Dec-116 · Una celda por respuesta, no por paso.** Los pasos van en palabras encima y como comentarios dentro. La que
  continúa otra lee de su celda, si también va; si no, lleva todos sus pasos. Un pivote pide celda `materializada`.
- **Dec-117 · Lo que llega de Studio empieza una sesión.** Nunca se mete en la que hubiera abierta. Un `.sql` de Analyst
  vuelve como pasos; cualquier otra consulta de lectura es el punto de partida.

## 5. Las fases

### Entrega 1 · Analyst sin IA (publicable)

**F0 · Los pasos.** Módulo puro: lista de pasos → SQL y vuelta (Dec-98), con `pasos.js` como única fuente del SQL.
Arreglos de `pasos.js` del §3. Medir un clic con 1, 10 y 50 millones de filas, y un Excel grande.
*Cierra cuando:* ida y vuelta idéntica, un bloque editado a mano sobrevive, y hay tiempos medidos. **Hecha**
(`server/flujos/listaDePasos.js`).

| Mediana por clic, leyendo la copia (leyendo el archivo) | 1 M CSV | 10 M CSV | 50 M Parquet | Excel 200 mil | Excel 1 M |
|---|---|---|---|---|---|
| Copiarlo entero, una vez | 0,2 s | 1,5 s | 4,9 s | 1,4 s | 6,1 s |
| Filtrar (las primeras 1.000 filas) | 7 ms (83 ms) | 9 ms (111 ms) | 13 ms (50 ms) | 7 ms (51 ms) | 8 ms |
| Resumir por región | 13 ms (149 ms) | 94 ms (850 ms) | 0,7 s (0,6 s) | 9 ms (1,3 s) | 14 ms |
| Ordenar todo | 95 ms (290 ms) | 1,1 s (2,4 s) | 11,4 s (15,3 s) | 34 ms (1,3 s) | 94 ms |
| Cinco pasos | 17 ms (205 ms) | 69 ms (1,0 s) | 0,3 s (1,3 s) | 14 ms (1,3 s) | 16 ms |

En un i3-8100 con 16 GB (`scripts/medirAnalyst.mjs`). No incluye contar el total de filas ni pintar la tabla: eso se
mide en la F1. La primera vista del archivo sale en 0,1 s o menos en todos los casos.

**Lo que hereda cada fase:** los pasos a medias no caben en el `.sql` (`componer` dice cuál es), así que la sesión los
guarda aparte (F1); las rutas se escriben como llegan, y para que el archivo viaje tendrán que ser relativas al proyecto
(F1); quien edite un paso con comentario propio debe decidir si el comentario sigue valiendo (F2); y el motor no deja
hacer una vista con un paso de pivotar, que es lo que hace una celda del notebook (F3).

**F1 · La pantalla.** Analyst junto al IDE, la elección en la bienvenida y el interruptor de la barra de título (Dec-109), archivos, sesiones (Dec-99),
la tabla paginada y la sesión nueva.
*Cierra cuando:* se abre un proyecto, se cierra la app y la sesión vuelve igual. **Hecha** (`server/analyst/`,
`server/api/analyst.js`, `client/src/components/analyst/`).

| Lo que tarda el servidor en responder | CSV 50 mil | Excel 200 mil | CSV 10 M (308 MB) | Parquet 10 M |
|---|---|---|---|---|
| Primera vista | 83 ms | 36 ms | 79 ms | 53 ms |
| Copiarlo, por detrás | con la primera vista | 0,7 s | 0,9 s | no se copia |
| Página con el total de filas | 8 ms | 8 ms | 7 ms | 17 ms |
| Una página a la mitad | 7 ms | 7 ms | 6 ms | 24 ms |
| Primera página, ordenada | 26 ms | 27 ms | 0,4 s | 0,5 s |
| A la mitad, ordenada | 24 ms | 52 ms | 1,7 s | 1,4 s |

Una sola medida de cada, en la misma máquina, con cuatro columnas. En la ventana, pasar de página (pedirla y pintarla) tarda unos 80 ms.

**Lo que hereda la F2:** una columna de Excel cuya primera celda viene vacía llega como texto (así lee el motor el
Excel), y entonces no se puede sumar: hay que ofrecer convertirla en el menú de la columna.

**F2 · Los clics.** *(Hecha el 2026-12-30.)* Menú de columna y de celda, la barra, la edición de cada paso, deshacer, ver el resultado tras
un paso, combinar con otro archivo (avisa si faltan parejas o si se duplican filas).
*Cierra cuando:* las tareas 1 y 2 del §6 se hacen sin escribir SQL (la 3, mandar el resultado, necesita la exportación de la F3).

**F3 · Ver y llevarse.** *(Hecha el 2026-12-30.)* Gráfico con Story Flow, **Export session** (notebook, `.sql`, Report Flow, Word),
«Open in Analyst» en Studio.
*Cierra cuando:* el notebook exportado corre de arriba abajo y da los mismos números.

### Entrega 2 · Preguntar

**F4 · Un banco de preguntas.** Unas 40 preguntas reales con su resultado correcto, para medir modelos antes de
construir encima: uno de nube por proveedor y dos locales. Mide si los pasos aciertan más que el SQL libre.
Necesita claves del autor y tiene un coste de uso.

*(Hecha el 2026-12-30.)*
- **Dec-118 · 20 preguntas, no 40** (el autor pidió gastar menos). Cada una mide algo distinto; dos no tienen
  respuesta en los datos (acertar es decirlo) y dos siguen a una respuesta anterior. `scripts/lib/bancoAnalyst.mjs`.
- La respuesta correcta se calcula en JavaScript, aparte del motor y de los pasos. `probarBancoAnalyst.mjs` lo
  comprueba sin IA, y que una respuesta mala no pase por buena.
- `server/analyst/preguntar.js` es lo que se le dice al modelo y cómo se lee lo que contesta: la F5 parte de ahí.
  Ve columnas, tipos y 5 filas (Dec-103).
- `medirPreguntasAnalyst.mjs` compara pasos con SQL libre. Acepta los proveedores de AmoxSQL o un conector de fuera.
  Sólo se le da otra oportunidad si algo no corrió, con el error que vería la app.
- Primera prueba: Haiku 5.5, 3 preguntas con pasos, 3 bien a la primera; unos 2.500 tokens de entrada y 400 de
  salida por pregunta. Es sólo una muestra para saber cuánto gasta.
- **Medición (Sonnet, 12 preguntas que cubren todo lo que mide el banco):** pasos 12/12 y SQL libre 12/12, todas a la
  primera; 4,2 s y 3,8 s de media; 24 llamadas, 48.128 tokens de entrada y 5.358 de salida. El empate dice que los
  pasos no pierden aciertos, no que acierten más: el banco se le queda fácil a este modelo, y los datos son limpios y
  con nombres claros. No se midieron otros proveedores ni modelos locales.
- **Dec-119 · La F5 propone pasos.** A igual acierto, los pasos se pueden leer, comprobar y cambiar con clics. El SQL
  libre queda como un paso más.
- **Lo que hoy obliga a un paso SQL** (3 de las 12): el porcentaje del total, el mayor dentro de cada grupo y el cambio
  contra la fila anterior. Son preguntas corrientes y su paso no se entiende sin saber SQL: candidatos a tener su
  propio paso en la F5.

**F5 · La IA en la lista.** La caja, la propuesta, la conversación, la configuración de la primera vez (Dec-103).
*Cierra cuando:* el banco pasa el listón que se fije con los datos de F4.

*Hecha el 2026-12-30.* Lo que se decidió al hacerla:

- **Dec-120 · Tres pasos más, por clics y para la IA:** parte del total (`share_of_total`), lo mayor de cada grupo
  (`top_per_group`; si empatan, salen los dos) y cambio contra la fila anterior (`change_from_previous`). Son los tres
  que la F4 obligaba a escribir en SQL.
- **Dec-121 · De serie, la nube ve nombres y 5 filas de muestra** (lo eligió el autor). Se puede bajar a sólo nombres o
  subir a los resultados; la política del workspace manda. A la IA de Analyst se le elige modelo aparte: cambiarlo no
  cambia el asistente de Studio. De los demás archivos del proyecto sólo sale el nombre; si necesita uno, lo pide.
- **Dec-122 · Una propuesta no cambia nada hasta que se acepta.** Vive en `sesion.charla` con su estado, así que
  sobrevive a cerrar la app; mientras se mira, la respuesta no se edita. Seguir preguntando la sustituye. Una pregunta
  distinta va a una respuesta nueva, salvo que la abierta aún no tenga pasos. Aplicar se deshace con Ctrl+Z.
- **Falta:** preguntar desde la pantalla de sesión nueva sin haber abierto un archivo (está en el mockup), y volver a
  pasar el banco entero con las instrucciones de ahora, que son más largas que las que se midieron en la F4.

### Entrega 3 · Preguntas grandes

**F6 · Deep Dive dentro de la sesión.** Se ofrece, nunca arranca solo; sus hallazgos entran como respuestas.

*Hecha el 2026-12-30.* Lo que se decidió al hacerla:

- **Dec-123 · Corre sobre los pasos de Analyst, no sobre el Deep Dive de Studio.** Aquél lee los resultados y escribe SQL
  libre: rompería lo que la nube ve de serie (Dec-121) y dejaría respuestas que no se pueden tocar con clics. De él se
  toma el aspecto. Cada punto del plan es una pregunta más, y lo que encuentra, una respuesta corriente.
- **Dec-124 · Se ofrece con un plan.** La IA contesta un plan a un «por qué» o a una pregunta amplia, o la persona lo pide
  con el botón **Deep Dive** de la caja. Se quitan puntos, dice qué archivos más leerá y cuántas llamadas gasta, y no
  arranca hasta pulsar **Start Deep Dive**. Son 5 puntos como mucho. Las respuestas que ya había no cambian; Ctrl+Z lo
  quita entero; parar o cerrar la app guarda lo hecho y **Continue** sigue por donde iba.
- **Dec-125 · Ver los resultados es un permiso aparte, por Deep Dive.** De serie corre sin que la IA vea un número: deja
  las respuestas, sin conclusión. Se le puede dejar en el plan o al final (**Explain them**, hasta 50 filas de cada
  una); lo elegido para las demás preguntas no cambia, y la política del workspace manda.
- **Dec-126 · Las cifras que escribe se comprueban** contra las tablas (`server/analyst/cifras.js`). Si una no está, se le
  devuelve una vez; si insiste, se avisa. Si el resultado cambia después de escribirse la frase, también se dice, y no se
  exporta.
- **Falta:** probarlo con un modelo de verdad (se ha hecho con uno de mentira, para no gastar el plan del autor).

**F7 · Cerrar.** Procesos como formulario, guía, docs ES/EN, README (hoy dice que «hasta la IA» vive en tu máquina)
y versión.

El gráfico y la exportación pasan a la entrega 1 respecto a lo hablado: sin ellos, la primera versión no deja
llevarse nada.

Hecha el 2026-12-30:

- **Dec-127 · Un reporte es un proceso de Data Flow marcado como formulario** (`vista: 'formulario'`), nada nuevo que guardar.
  Sale en **Reports**, que sólo está en la barra si el proyecto tiene alguno, y se corre con el mismo `ChainFormulario`.
  Los datos que deja se abren en una sesión (**Look at it here**).
- **Dec-128 · Se puede preguntar antes de abrir nada**: la caja está en la pantalla de inicio (sólo con la IA puesta) con el
  archivo más reciente ya elegido y a la vista. La primera pregunta da nombre a la sesión.
- **Dec-129 · Versión 6.2.0**, puesta en local. El CHANGELOG dice «Sin publicar» hasta que el autor diga cuándo.
- La guía vive en **Help › Analyst** y la documentación en `docs/{es,en}/analyst/`. Las capturas usan un modelo de prueba:
  sus textos no los escribió una IA real.

## 6. Cómo sabremos que es sencillo

Tres tareas, con alguien que no sepa SQL y sin ayuda:

1. «¿Qué región vendió más en 2025?», desde un Excel.
2. «¿Y cuánto le falta a cada una para su meta?», con otro archivo.
3. «Mándame eso» (un informe o un notebook).

Si se atascan, se cambia la pantalla antes de seguir. El mockup ya permite probar la 1 y la 2.

## 7. Riesgos

| Riesgo | Qué lo cubre |
|---|---|
| Acaba siendo otra app que mantener | Mismo motor, mismos formatos y componentes; una prueba falla si Analyst escribe su propio SQL |
| Se confunde con Data Flow | Analyst responde una pregunta; Data Flow repite un proceso. Convertir uno en otro queda para después |
| La IA acierta poco | Entrega 1 no depende de ella; F4 mide antes de construir |
| Un número mal calculado con cara de correcto | Cada paso dice en una frase qué hizo y cuántas filas dejó; combinar avisa de duplicados |
| Datos en la nube sin que la persona lo sepa | Se pregunta la primera vez y queda siempre escrito bajo la caja |

## 8. Decisiones del autor (todas contestadas)

1. **La bienvenida.** *Decidido el 2026-12-30:* sí, con la elección del mockup, **Studio primero y marcado siempre** al
   abrir la app (Dec-109).
2. **Qué se marca por defecto para la nube.** *Decidido el 2026-12-30:* nombres y 5 filas de muestra (Dec-121).
3. **Quién abre en Analyst.** *Decidido el 2026-12-30:* los proyectos que ya usas siguen en Studio, y cada uno recuerda
   la última vista que usaste (Dec-109).
4. **Cuándo se publica.** *Decidido el 2026-12-30:* no antes de terminar todas las fases.

## 9. Bitácora

| Fecha | Fase | Qué |
|---|---|---|
| 2026-12-30 | — | Plan y mockup. El SQL que enseña el mockup se corrió en DuckDB en cinco casos (filtrar, resumir, comparar, combinar y calcular) y da lo mismo que la pantalla |
| 2026-12-30 | — | El autor aprueba las opciones y rechaza el aspecto del primer mockup: usaba los tokens, pero no la composición de la app. Rehecho sobre el armazón real y Deep Dive (Dec-106); la biblia visual gana la sección Composición. La lógica de los pasos no cambió y vuelve a dar lo mismo que DuckDB en los cinco casos |
| 2026-12-30 | F0 | `listaDePasos.js` (lista ⇄ `.sql`), `lexicoSql.js` y seis pasos propios en `pasos.js` (calcular, primeras filas, ocultar, renombrar, combinar, comparar). Una huella por bloque, para que mejorar el SQL de un paso en otra versión no dé por «tocados» los archivos de antes. En Data Flow: «00123» deja de ser un número, las comillas en los nombres de columna ya no rompen el paso y `having` admite condiciones (falta su pantalla); 1.340 configuraciones de antes dan el mismo SQL, letra por letra. Dec-108 |
| 2026-12-30 | F1 | La pantalla: bienvenida con Studio primero, interruptor en la barra de título (las dos vistas siguen abiertas), archivos, sesiones en `.amoxsql/analyst/<id>.json`, tabla de 50 en 50 y el SQL a la vista. Excel, CSV y JSON se copian por detrás de la primera vista; si el archivo cambia, avisa y ofrece Refresh. De paso: soltar un archivo del sistema en Studio vuelve a saber su ruta, y la prueba con Electron levanta su propio Vite si el 5173 es de otro proyecto. Sesión que vuelve igual tras recargar, comprobado en Electron; soltar y Browse con el ratón, sin probar a mano |
| 2026-12-30 | F2 | Los clics: menú de columna y de celda, barra (Filter, Summarize, Sort, Calculate, Combine, More), un panel por paso, filas y avisos de cada uno en el índice, ver el resultado tras un paso, deshacer y rehacer, continuar en otra respuesta. Paso nuevo `convert` (texto a número o fecha, con las que no se entendieron contadas), que hereda de la F1. Combinar dice cuántas filas quedan sin pareja y si alguna se repite. Las tareas 1 y 2 del §6 pasan en Electron sin escribir SQL; resumir un Parquet de un millón de filas por mes tardó 54 ms del clic a la pantalla. La frase calculada (Dec-107) no está: sigue por decidir. Los menús de celda sólo se abren con el ratón; con el teclado, el filtro de la columna hace lo mismo. Dec-110 a 113 |
| 2026-12-30 | F3 | Gráfico en cada respuesta (Table / Chart), **Export session** en notebook, `.sql`, Report Flow y Word, y «Open in Analyst» / «Open in Studio». `probarAnalystExportar.mjs` corre el notebook exportado por las rutas del notebook y compara cada celda con la pantalla: siete respuestas, con continuaciones, un orden heredado, un pivote y un cruce, dan los mismos números (también sin las de en medio y desordenadas). De paso: un nombre largo en el explorador ya no pierde un espacio. Sin resolver: «las primeras N» con empates en el orden puede elegir otras filas empatadas |
| 2026-12-30 | F5 | La caja de preguntar, Before / Proposal, la conversación y la configuración de la primera vez. `probarAnalystIa.mjs` (modelo de mentira), la fase `analyst` de `probarInteraccion.mjs` contra un servidor con el protocolo de Anthropic, y cuatro preguntas reales con el modelo más ligero, las cuatro bien a la primera. Al probarla salió que los pasos propuestos enseñaban un instante el texto de los de antes: cada resultado lleva ahora de qué pasos salió |
| 2026-12-30 | F6 | Deep Dive en la sesión: el plan, los puntos uno a uno, parar y seguir, explicar con permiso, y la contestación y sus frases en el notebook, Report Flow y Word. `probarCifras.mjs`, y más casos en `probarAnalystIa.mjs`, `probarAnalystCliente.mjs` y la fase `analyst` de `probarInteraccion.mjs`. Una prueba impide ya que dos módulos se distingan sólo en mayúsculas: volvió a pasar y dejaba la ventana en blanco |
| 2026-12-30 | F7 | Reports, preguntar desde la pantalla de inicio, guía en Help, documentación ES/EN con siete capturas, READMEs y versión 6.2.0. Al probarla en Electron salió que, con el doble montaje de React en desarrollo, la primera pregunta se cancelaba y no se repetía. Sin hacer: un Deep Dive con un modelo real |
