# Changelog

All notable changes to AmoxSQL are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)

---

## [6.2.0] — 2026-12-30 — Analyst

Una segunda vista del mismo proyecto, para quien no sabe SQL. Studio sigue igual y sigue siendo la que viene marcada.

### Nuevo
- **Analyst.** Se elige en la pantalla de bienvenida o en la barra de título, y cada proyecto recuerda la suya. Abres un Excel, CSV, Parquet o JSON y ves sus filas por páginas; tus archivos nunca se modifican.
- **Preguntar con clics.** Una columna o una celda ofrecen lo que tiene sentido con ellas: resumir, filtrar, ordenar, calcular, combinar con otro archivo… Cada clic queda como un paso escrito en palabras, con las filas que deja; se cambia, se quita o se deshace.
- **Avisa de lo que suele estropear un total**: al combinar, las filas sin pareja y las repetidas; al convertir una columna, los valores que no se pudieron leer.
- **Preguntar con tus palabras.** La IA contesta con los mismos pasos, y nada cambia hasta que lo aceptas. Eliges qué ve un modelo en la nube (sólo nombres, nombres y 5 filas, o los resultados), y lo que se envía está escrito bajo la caja. Es opcional.
- **Deep Dive dentro de una sesión**, para un «por qué»: propone un plan de hasta cinco partes y cada una queda como una respuesta. Ver los resultados para explicarlos es un permiso aparte, apagado de serie, y las cifras del texto se comparan con las tablas.
- **Llevárselo**: la sesión sale como cuaderno, `.sql`, presentación de Report Flow o Word. Un `.sql` exportado se vuelve a abrir en Analyst con sus pasos.
- **Reports**: un proceso de Data Flow preparado como formulario se corre desde Analyst, y lo que deja se abre ahí mismo.
- **Open in Analyst** en el explorador, en una tabla y en el menú de exportar de una consulta.
- **Guía de Analyst** en Help, y su documentación en español e inglés.

### Cambiado
- El README y la documentación dicen lo que hay: los datos y el motor viven en tu máquina, y la IA corre ahí o en la nube, según elijas.
- **La casilla del formulario de un proceso** dice ahora que también lo pone en Analyst.

### Arreglado
- **Data Flow**: un código como «00123» ya no se compara como número, y un nombre de columna con comillas ya no rompe el paso.
- **Soltar en Studio un archivo de fuera** vuelve a saber su ruta.
- **Un nombre largo en el explorador** ya no pierde un espacio.

### Seguridad
- **dbt con conda**: la ruta de conda y el nombre del entorno se comprueban antes de usarse. Un valor preparado a propósito podía ejecutar otra orden en tu máquina. Se recomienda actualizar.

## [6.1.0] — 2026-11-28 — Una sola aplicación

Una versión de diseño: la interfaz tiene ahora una retícula y un sistema de reglas, y cada pantalla las sigue. Sin cambios de formato ni del motor (sigue DuckDB 2.0.1).

### Nuevo
- **Functions y Extensions vuelven a tener su propio botón** en la barra lateral. Escondidas dentro de Library y al pie de Data no se encontraban. Library se queda con Snippets, History y Saved.
- **El detalle de una función toma la forma de lo que trae.** La llamada es el botón de copiar (con lo que devuelve). Las funciones con mucha documentación (read_csv, read_json…) van en pestañas Examples · Parameters · Details: los parámetros importantes primero con su valor por defecto, un filtro, maximizar y «Open in a new query». Las que traen poco se apilan y miden lo que traen; sin ejemplo, una plantilla de uso según su tipo, rotulada como tal. Los valores válidos («Valid parts: year, month…») salen como fichas. El alto se cambia arrastrando el borde y se recuerda; Esc cierra.
- **Una sola barra para la ruta y la búsqueda** en el explorador: la ruta ocupa la barra y lleva al final la lupa y el filtro; la lupa la vuelve buscador y Esc o la X devuelven la ruta.
- **Todo se usa con el teclado**: el explorador, Open Editors y Favorites, el árbol de Data, Source Control, las conversaciones y las pestañas se recorren con flechas, se saltan con una letra, se abren con Enter y → ←, y tienen su menú con Shift+F10, F2 y Supr. Los botones de sólo icono tienen nombre y el anillo de foco ya no se pierde.
- **Tooltips con el aspecto de la app**, también al llegar con el teclado, y con el atajo como tecla.

### Cambiado
- **La retícula**: una escala de 4 px, la cabecera de cada panel a la misma altura que las pestañas del editor (36), filas y controles de 28, y todo alineado en tres líneas (fondos a 8, buscadores a 12, texto e iconos a 16). Siete tamaños de letra y cinco radios en toda la app; nada de texto por debajo de 11 px.
- **Una sola etiqueta de sección** («OPEN EDITORS», «FOLDERS», «SOURCES»…) en lugar de 46 estilos distintos.
- **Lo seleccionado se marca con el fondo del acento**, sin la franja de color a la izquierda que sobre una fila redondeada se veía como una «C» (explorador, Assistant, extensiones, Settings, Functions…).
- **Las pestañas dentro de un panel son el control segmentado**, como Library y Story Flow.
- **Los números de toda tabla de datos** (resultados, vistas previas, Data Flow, Canvas, chat, comparar) se alinean a la derecha con cifras de ancho fijo, con el formato de su tipo, y NULL se ve igual en todas partes.
- **Diálogos y menús**: un solo diálogo que retiene el foco, lo devuelve al cerrar y cierra con Escape; un solo menú contextual que no se sale de la ventana y se recorre con flechas. Las listas de los `<select>` y los calendarios siguen al tema (salían blancos en los oscuros).
- **Cargando, vacío y error** se ven igual en toda la app, con «Retry» donde se puede reintentar.
- **Textos**: mayúscula sólo al inicio y en nombres propios («Add column», «Open in editor»), «…» y sin «!»; lo que quedaba en español en la interfaz, en inglés.
- **Iconos** en una escala (12 · 14 · 16 · 20) y con el trazo de serie.
- **La barra de actividad** es un poco más ancha y su texto ya no toca los bordes.

### Arreglado
- **Los avisos quedaban debajo de once diálogos.** Ahora cada cosa flota en su capa: un aviso nunca queda tapado y un menú siempre sale encima del diálogo que lo abre.
- **En resultados, el número de fila fijado se volvía transparente** al pasar el ratón con desplazamiento horizontal.
- **Las tarjetas de tema de Settings** salían de alturas distintas y con una columna vacía.
- **El icono de cada archivo** quedaba unos píxeles por encima del nombre.
- **La tabla de parámetros de read_csv y compañía** salía como un borde vacío en Functions.

## [6.0.2] — 2026-11-25 — DuckDB 2.0.1

### Cambiado
- **El motor pasa a DuckDB 2.0.1**, la versión de mantenimiento de la 2.0: arreglos del motor, sin cambios de formato. Las bases de la 6.0 se abren igual y no hay nada que convertir. El entorno de dbt que crea **Set up dbt…** instala `duckdb` 2.0.1 para seguir siendo la misma versión que el motor de AmoxSQL (uno ya creado con la 2.0.0 sigue usándose mientras no se cree el de la 2.0.1: una versión de mantenimiento no cambia el formato de los archivos, y antes subir el motor dejaba a dbt sin entorno hasta volver a pulsar **Set up dbt…**).

### Arreglado
- **El Assistant podía quedarse sin conversaciones toda la sesión** («Table with name conversations does not exist») si se abría una base justo al arrancar con la máquina ocupada: la preparación de sus tablas al arrancar y la de la base que se abría se pisaban sobre la misma conexión. Ahora van en fila.
- **Leyendo un Markdown, la ventana caía con «The window ran into a problem»** (React #31) al pasar el ratón por un enlace a un `.sql` que no se encontraba: la vista previa guardaba el error como objeto y lo pintaba como texto. Ahora dice «x.sql was not found in the project».
- **Los enlaces de un documento se buscan primero desde su carpeta**, como en cualquier visor de Markdown (`vecino.sql`, `../queries/x.sql`); después desde la raíz del proyecto, así que los documentos escritos así siguen funcionando. Uno que empieza por `/` es de la raíz. Antes sólo se buscaban desde la raíz, y en un documento dentro de una subcarpeta casi ningún enlace relativo se encontraba (ni en la vista previa ni al hacer clic).

## [6.0.1] — 2026-11-18 — El cuaderno se escribe de corrido

### Nuevo
- **Extensiones propias (sin firma).** Al pie del panel Extensions, **Allow unsigned extensions** deja cargar una extensión que compilaste tú o que no viene de los repositorios oficial ni community (lo que en la consola del motor es `-unsigned`). Apagado por defecto; al encenderlo se explica el riesgo y el motor se reinicia con la base abierta, porque sólo acepta el ajuste al nacer. Vale para todos los motores de AmoxSQL (Data Flow, ejecuciones programadas, línea de comandos). **Install from file…** instala y carga un `.duckdb_extension`, que desde entonces se carga al abrir. Sin el ajuste, un archivo sin firma lo dice así en vez de con el error del motor.

### Cambiado
- **Extensions ocupa el panel entero** al abrirla: antes compartía la mitad del panel Data con las tablas y se quedaba en un trozo. Se abre con la pieza de la cabecera de Data o con «Extensions» abajo, y «← Data» vuelve a las tablas.
- **La galería de gráficos pasa a Help › Story Flow** (y sigue en Ctrl+K › Open Chart Gallery). Tras la reorganización de la barra lateral sólo se llegaba desde la paleta.

- **La celda del cuaderno pone el código arriba y el resultado debajo**, y mide lo que lleva dentro (las líneas del SQL y hasta diez filas) en vez de 520 px fijos. Lado a lado sigue en el menú «…» de cada celda (**Result next to the code**). Antes, con la barra lateral abierta, el editor se quedaba en 240 px y una línea normal no cabía.
- **Ejecutar como en un cuaderno:** **Shift+Enter** ejecuta y pasa a la celda siguiente (crea una al final), **Alt+Enter** ejecuta e inserta una debajo. Una celda nueva se centra en pantalla con el cursor dentro, también la de **+ SQL / + Text**.
- **Menú «…» de la celda:** Duplicate, Turn into text / into SQL, Clear the result y lado a lado / debajo.
- **Cuaderno nuevo:** se crea en el formato actual, con una celda de SQL vacía y el foco en el título (antes traía una celda «# New Notebook» que competía con él) y una línea que explica que cada celda deja una vista con su nombre; se va al ejecutar la primera.
- **Un parámetro sin valor** (`{{anio}}` sin declarar) ya no llega al motor como «syntax error at or near "{"»: la celda dice cuál falta y deja darle valor ahí mismo (**Set and run**).
- **En una celda de texto, Esc o Ctrl+Enter terminan de escribir.**
- **«Also in the session»** (las vistas de otros cuadernos, en la barra derecha) va plegado.
- **Lectura** ya no enseña el error crudo de una celda que falló ni las celdas vacías.

### Arreglado
- **Ctrl+Shift+Enter («Run all cells») no hacía nada dentro de una celda**: metía un salto de línea. Ahora ejecuta todo lo que no está al día, como dice la ayuda.
- **En un cuaderno, Ctrl+Enter en una celda podía ejecutar otra.** Los atajos de cada editor se registraban para todos los editores de la página y respondía el último creado. Ahora cada editor atiende sólo los suyos (también en los dos paneles divididos).
- **El error de una celda decía «LINE 2» aunque la celda tuviera una sola línea** (contaba la vista que la envuelve). Ahora dice la línea de la celda y la subraya en el editor.
- **Ejecutar ya cierra la lista de autocompletado**, que se quedaba abierta encima del resultado.
- **«Fix with Assist» y las preguntas del menú «…» de una celda** no llegaban al Assistant: llamaban por error a la función que reescribe el cuaderno.
- **«Refresh» contaba una celda vacía** y se paraba en ella como si hubiera fallado.
- **Un cuaderno con varias celdas ejecutadas ya no traba la aplicación.** Con diez celdas de 30 filas, abrir o cerrar la barra lateral bloqueaba 130–280 ms por clic; ahora 0. Tres causas: cada editor medía la página por su cuenta (`automaticLayout`) y obligaba a recalcular todas las tablas; en el cuaderno los diez se redibujaban a la vez en cada fotograma de la animación (ahora el que se ve se ajusta una vez al terminar, y el que no, al volver a verse); y las celdas lejos de la vista se seguían maquetando (ahora llevan `content-visibility: hidden`, sin desmontarse). Además, escribir en una celda o abrir el panel Data ya no vuelve a pintar las demás.
- **Cambiar de pestaña ya no borra los resultados del cuaderno**: al volver, cada celda conserva lo que había devuelto (`memoriaDePestana`), mientras el archivo no haya cambiado por fuera.

---

## [6.0.0] — 2026-11-14 — El motor nuevo (DuckDB 2.0)

AmoxSQL pasa de DuckDB 1.5.6 a **DuckDB 2.0 LTS** (cliente `@duckdb/node-api` 2.0.0-r.1). Se publica con la 2.0.0 sin esperar a la 2.0.1. Plan en `docs/dev/plan_6_0_duckdb_2.md`. Reúne además la 5.16 a la 5.19, que no se publicaron por separado: la última versión publicada era la 5.15.1.

Si vienes de la 5.x, lee antes [Novedades de la 6.0](docs/es/user-guide/whats-new-6.md): las bases nuevas no abren en la 5.x y las lambdas se escriben `lambda x: …`.

### Cambiado
- **El motor es DuckDB 2.0.** Las bases que crea AmoxSQL quedan en el formato de 2.0: una 5.x ya no las abre. Las bases que ya existían se siguen abriendo y siguen abriendo en la 5.x aunque la 6.0 escriba en ellas. Las zonas horarias son más rápidas (−39 % en el proyecto de ejemplo) y las bases ocupan menos (−10 a −17 %).
- **Las lambdas se escriben `lambda x: x + 1`.** DuckDB 2 ya no acepta `x -> x + 1`; junto a ese error, el editor ofrece **Rewrite the lambda** (Ctrl+Z lo deshace). El JSON (`j -> 'clave'`, `->>`) no cambia.
- **El Assistant habla DuckDB 2.0:** su documentación offline es la de 2.0 (lambdas nuevas, VARIANT, triggers, esquemas anidados, NEAREST joins) y sabe lo que cambió (`~` busca coincidencia parcial, `//` entre cero es un error, un `NULL` lleva tipo).
- **Set up dbt…** instala dbt con duckdb 2.0 y pide Python 3.11 a 3.13. Un dbt con DuckDB 1.x (un entorno de antes, o dbt 2.0 con su DuckDB incluido) recibe un aviso: no abrirá lo que crea AmoxSQL.
- **Help, aparte de Settings.** Los atajos de teclado y las guías de Story Flow y Data Flow eran tres pestañas de Settings; ahora son el diálogo **Help** (Ctrl+Shift+/, el menú de la aplicación › Keyboard Shortcuts, o la paleta › Help & Tours). Settings queda para lo que se configura.
- **Los acentos vivos recorren el círculo cromático:** cian, azul, violeta, magenta, rosa, rojo neón, naranja, amarillo, lima y verde (antes, siete azules casi iguales y un violeta). Los sobrios ya no repiten el tono de un vivo: sage, sand, clay, mauve, steel y graphite (un acento sin color). Todos se leen como texto en los diez temas. Si tenías elegido uno que ya no está, pasa al más cercano.
- **Cada tema trae su acento, y la primera muestra del selector es «Theme».** Obsidian trae violeta y Deep Dark rojo neón; los demás, el que ya tenían. Antes «Cyan» hacía de «el del tema», y por eso elegir cian en Nord o en Ember no daba cian; ahora sí. Con el rojo neón en un tema oscuro, los errores pasan a bermellón para no confundir el botón principal con uno de borrar.
- **El código distingue mejor:** en Obsidian y Deep Dark un número ya no tiene el color de una cadena (`2024` y `'2024'`), en Nord el operador y la constante dejan de repetir el color de la palabra clave y del número, en Mist y Amox Light la constante tiene color propio, y los comentarios de Obsidian, Deep Dark y Dark Islands se leen mejor. En Ember el error pasa a bermellón (el rojo de antes se confundía con su coral) y el tipo de dato se separa de la cadena.
- **Más legible:** ningún texto de la interfaz baja de 11 px (había etiquetas y contadores de 8–10 px), y en los temas claros el texto terciario y el deshabilitado tienen más contraste.
- **Settings:** «Store Integrations» se llama **Cloud storage**; las secciones van en tres bloques (la app · datos y dónde trabajas · About), y en la galería de temas la pareja de la marca, Amox Dark y Amox Light, va arriba y más grande.
- **Extensions:** un botón de **Install** relleno por extensión hacía que todo pareciera lo principal; ahora los de la lista son discretos y el relleno queda para instalar lo que escribes en la búsqueda.
- **Data Flow, el diagrama y el Canvas se abren a un tamaño que se lee.** Antes encuadraban todo, y con el lateral y los paneles abiertos un flujo de ocho pasos quedaba al 33 %; ahora, si no cabe a un 75 %, se abre al 75 % por el principio y el resto queda a un desplazamiento (o en el minimapa). **Fit** sigue enseñándolo todo.
- **Report Flow con poco ancho** empieza con el esquema de láminas plegado: la lámina pasa de 537×301 a 763×429 px en una ventana de 1440×900. Desplegarlo se recuerda, como siempre.
- **DBT Studio** enseña sus seis pestañas (antes se veían tres), ofrece **Compile** cuando el linaje está vacío y dice si el entorno elegido encuentra dbt, y qué versión.
- **Workspaces:** las rutas largas se ven por su final, que es lo que distingue un proyecto de otro.

### Nuevo
- **Variables del proyecto, con `$nombre`.** Se declaran una vez en **SQL Snippets › Variables** (nombre, tipo —texto, número, fecha, sí/no, lista—, valor y para qué sirve) y se usan en cualquier consulta, celda, tarjeta del Canvas o proceso de Data Flow como `WHERE region = $region`, sin comillas a mano y con su tipo; ningún valor puede cambiar la consulta. Se guardan con el proyecto (`.amoxsql/variables.json`), así que un gráfico o un proceso guardado con `$region` sigue funcionando. La barra Variables del editor muestra la misma lista; al escribir `$` el editor las ofrece con su descripción; el Assistant las conoce. `${x}` sigue pegando texto, como antes.
- **Actualizar el formato de una base de la 5.x.** El explorador lo ofrece (**Upgrade…**): la copia al formato actual —en el ejemplo, de 22,8 MB a 18,3 MB— con todo lo que tenía, y deja la original al lado como `<nombre>.before-6.duckdb`. Nunca es automático: después, la 5.x ya no abre el archivo actualizado.
- **JSON sin forma fija, como VARIANT.** Al importar un JSON se puede guardar cada registro tal cual en una sola columna (`datos`), aunque los registros no tengan los mismos campos; se lee con `datos.cliente.nombre`. En los resultados, un valor anidado se abre como árbol con un clic, y el perfil dice qué claves hay, en cuántas filas y con qué tipos.
- **El Assistant pregunta antes de una consulta enorme.** Si el motor estima que movería más de 50 millones de filas, no la corre: dice qué leería y pregunta, o propone acotarla.
- **El plan de ejecución dice cuántos bloques de filas leyó** de los que había, y cuando un filtro no se salta ninguno sugiere guardar la tabla ordenada por esa columna.
- **Subesquemas:** **New schema inside…** en el menú de un esquema; los esquemas vacíos también se ven en el explorador.
- **Esquemas anidados** (`CREATE SCHEMA ventas.crudo`): el explorador, el diagrama ER, la vista de una tabla, el Assistant, Data Flow y la importación los muestran con su ruta (`ventas.crudo`), y dos esquemas «crudo» de padres distintos no se mezclan.
- **Abrir un lago DuckLake de la 5.x** lo dice: leerlo no lo cambia; la primera escritura lo deja sólo para la 6.
- **El gráfico acierta a la primera.** Al abrir el gráfico de un resultado, AmoxSQL mira qué es cada columna: una fecha va al eje X como línea; un ranking o un id no es el eje si hay algo mejor; al eje Y va la medida principal (un importe antes que un conteo, nunca un cociente); una lista larga de categorías sale en barras horizontales, de mayor a menor. Dice lo que eligió («Suggested: …») con **Undo**. Un gráfico ya recordado no se toca.

- **Una barra lateral que se entiende.** Quince iconos sin nombre pasan a siete entradas: **Files**, **Search**, **Data** (base, fuentes y destinos, con Extensions plegadas al final), **Library** (Snippets y variables, Functions, History y Saved, en pestañas), **dbt** (sólo en un proyecto de dbt), **Git** (sólo en un repositorio) y **Deep Dive**. La galería de gráficos y New Data Flow, que eran acciones, quedan en el «+» de las pestañas y en la paleta; la paleta también abre cada panel por su nombre. Los nombres bajo los iconos se pueden mostrar (**Appearance › Activity Bar**). Los atajos no cambian.
- **El explorador de archivos:** nueve iconos en la cabecera pasan a **+ New** (un menú con cada tipo de archivo y carpeta), Refresh y **…** (orden). El nombre del archivo manda: tamaño y fecha salen al pasar el ratón, o siempre si el panel es ancho.
- **Amox Dark es el tema de una instalación nueva.** Quien ya eligió un tema lo conserva. El cambio rápido de tema de la paleta va de cualquier oscuro a Amox Light y vuelve a Amox Dark.
- **Una primera sesión con un solo recorrido.** Sólo la bienvenida se abre sola. Las guías de Story Flow, el cuaderno, Data Flow, el Assistant, Deep Dive, Vault, Extensions y AI Context se **ofrecen** con una pista de una línea abajo a la izquierda («New to Story Flow? Tour»), que no tapa nada; cerrarla la da por vista. Cada sección conserva su «?» (el cuaderno estrena el suyo) y todas siguen en Ctrl+K › Tour.
- **La barra de resultados en una fila:** Table · Chart · Profile · Filters a la izquierda; buscar, **Explain** y **Save / Share ▾** a la derecha. El menú reúne Save as table or view…, Save to Analysis Vault…, Store for comparison (antes «Store A»), Compare with the other pane, Pop out y la descarga (CSV, JSON, portapapeles). «Chart it» desaparece: es la pestaña Chart. Un resultado guardado para comparar sigue a la vista con **Compare**.
- **El canalón de una celda del cuaderno** pasa de diez mandos a tres: Run, la vista (un botón que pasa por código y resultado → código → resultado) y **…** con Assist, pantalla completa, materializar, borrador, mover y borrar.
- **Story Flow con poco sitio** (por ejemplo, con el Assistant abierto): los paneles se pliegan a la tira de iconos de las etapas en vez de encoger la figura; una etapa abre su panel encima, y Escape o un clic fuera lo vuelven a plegar.
- **El perfil de datos** usa los mismos papeles de columna que el gráfico y las preguntas sugeridas de Deep Dive: un importe sin dos valores iguales ya no es «Identifier», un ranking 1..n sí lo es, y un año en número es «Category».
- **La primera serie de un gráfico es el cian de la marca**, no violeta (el violeta pasa a tercero). Va fijo en la paleta, no sale del tema: una figura exportada se ve igual en cualquier sitio. Los gráficos guardados con la paleta por defecto cambian de color al abrirlos.
- **Pestañas que se distinguen y se encuentran.** Una pestaña nueva se llama **Query 1.sql**, **Notebook 2.sqlnb**… en vez de ocho «Untitled.sql», y dos con el mismo nombre enseñan su carpeta. La rueda del ratón desplaza la barra, la pestaña activa siempre se ve y, cuando no caben, un botón con cuántas quedan fuera abre la lista de todas con un buscador.
- **Cerrar de golpe y reabrir.** El menú de una pestaña (ahora en inglés, con sus atajos al lado) añade **Close saved**: las que no tienen cambios. Cerrar varias no toca las fijadas y pregunta una sola vez. **Ctrl+Shift+T** también trae de vuelta una pestaña que nunca se guardó, con su texto; al cerrarla, un aviso lo dice y ofrece **Reopen**.
- **El explorador como árbol, si lo prefieres.** **Ajustes → Behavior → Explorer View**: *Folders* (una carpeta cada vez, como hasta ahora y la de serie) o *Tree*, con las carpetas que se despliegan en su sitio, **Collapse all** y el archivo de la pestaña activa revelado y marcado.
- **Buscar en todo el proyecto desde Files.** La búsqueda del explorador ya no mira sólo la carpeta en pantalla: encuentra en cualquier subcarpeta, con la carpeta de cada resultado al lado (con una barra en el texto compara la ruta). Un embudo filtra por tipo: SQL, Notebooks, Charts, Data Flow, decks/canvases/diagramas, datos, Markdown/texto.
- **Open Editors y Favorites** arriba del explorador: las pestañas abiertas de los dos paneles, y los archivos y carpetas que marques con **Add to Favorites** (por proyecto; siguen al archivo si lo renombras).
- **Los gráficos de una consulta, debajo de ella.** Un `.amoxvis` guardado desde un `.sql` de la misma carpeta se ve colgado de él (**Nest Related Files**, activado de serie).
- **Más en el explorador:** arrastrar un archivo al editor lo abre en ese panel (uno de datos se consulta); **Open to the Side**; **Copy Path** (la ruta completa); ordenar por **fecha de modificación**; **Show hidden files** (los que empiezan por punto); los nombres largos se recortan por el medio; una carpeta con cambios de git lleva un punto.

### Seguridad
- **El servidor local sólo atiende a la ventana de AmoxSQL.** Escuchaba en todas las interfaces de red: otra máquina de la red podía consultarlo, y una página web abierta en el navegador también. Ahora escucha sólo en `127.0.0.1`, y rechaza (403) cualquier origen que no sea la app o un `Host` que no sea local. No afecta a otras herramientas locales.
- Una ruta con apóstrofo ya no rompe (ni altera) el SQL de importar, Data Flow o el modo sin herramientas.

### Arreglado
- **Un Canvas abierto solo enseñaba sus títulos sin estilo** y con la almohadilla del ancla (`#`) delante: la hoja de estilos del texto en markdown sólo llegaba si antes se había abierto un cuaderno, un deck o un `.md`.
- **Abrir un proceso de Data Flow ya no lo marca como modificado.**
- **Una entrega vencida aparece en la tarjeta del cliente** («Overdue: …»); antes, si la fecha había pasado sin entregarse, la tarjeta decía «No due dates».
- **Sin modelo de IA**, el Assistant y Deep Dive dicen qué falta y llevan a Settings › AI (antes: «Please select or enter a model name.»); Deep Dive lo avisa antes de preguntar.
- **El registro de Data Flow** pone la hora completa (sólo enseñaba los milisegundos) y pliega el SQL de cada paso a una línea.
- **La ficha de una ejecución** dice con qué valores corrió el proceso, también los suyos propios.
- **«Where you left off»** ya no tapa el documento al recargar la ventana; sale al abrir el proyecto.
- **Settings desde la pantalla de bienvenida** mostraba las preferencias del editor por defecto, no las tuyas, y cambiarlas ahí no hacía nada.
- **Deep Dive vuelve a listar sus sesiones.** La lista daba un error del motor («must appear in the GROUP BY clause») en cuanto la tabla de conversaciones tenía las columnas que añadieron versiones posteriores.
- **Abrir un proyecto grande en una carpeta sincronizada ya no deja la app esperando:** el índice de archivos, el árbol de carpetas, buscar los gráficos de una consulta y lo que sigue a un renombre recorrían el proyecto sin soltar el servidor.
- **El plan de ejecución** lee el formato de DuckDB 2 (con E/S, grupos de filas y las fases del planificador) y ya no deja el perfilado encendido en la conexión. Ya no dice «sin filtro» cuando el `WHERE` va dentro del scan.
- **Una descarga contra un servidor caído tardaba 67 s en fallar** con DuckDB 2 (reintentaba nueve veces con espera creciente). Ahora 3,7 s; los reintentos largos de lo programado siguen igual.
- **Data Flow:** la muestra estratificada fallaba con DuckDB 2; **Deduplicate** con columnas clave no corría (ni en la 5.x) y dejaba una columna `_rn`; **Unpivot** de varias columnas no corría (ni en la 5.x); un paso sin entrada creaba una columna sin tipo.
- **Un lago que viajó con su carpeta** (otra máquina, una carpeta sincronizada) se abre con los datos que tiene al lado, en vez de fallar porque el catálogo recuerda otra ruta.
- **El editor SQL podía quedarse en blanco** al ejecutar, si la pestaña había cambiado mientras el editor terminaba de cargar (al abrir el proyecto con pestañas restauradas): el editor se quedaba con el modelo de una pestaña que ya no existía y ese modelo se desechaba en el siguiente cambio.
- **«Where you left off» ya no le quita el foco al editor.** La tarjeta llega después de una petición y tomaba el foco aunque ya estuvieras escribiendo; ahora sólo lo toma si nadie lo tiene.
- **Un cuaderno**: el hueco bajo una celda de texto era mayor que entre dos celdas (el margen del último párrafo); ahora es el mismo.
- Los textos que quedaban en español en la tabla de resultados (resultado muy ancho, comparar con el otro panel) están en inglés, y el aviso de filas recortadas lleva un icono en vez de un símbolo.
- **El selector de base** pone primero la última que se usó en el proyecto, ya no ofrece el `.wal` y deja al final, marcados como «backup», los respaldos de **Upgrade…**.
- **Un doble clic abre el archivo una vez**, no dos pestañas.
- **El historial de consultas** guarda sólo lo que ejecutas tú (editor y celdas del cuaderno), con tu texto y una vez; las vistas previas, los totales de un gráfico o un deck ya no lo llenan.
- **Los números se muestran según su tipo:** un `DECIMAL` o un entero grande llegaban como texto y se veían sin formato.
- El título del cuaderno se parte en líneas en vez de cortarse; el recorrido de Story Flow sólo empieza con el gráfico a la vista; el explorador oculta `.sqlnb.state.json`, `.wal` y `.amoxtmp`; Intro funciona en los diálogos que piden un nombre y el error de validación se ve; un centenar de textos de la interfaz que seguían en español están en inglés; abrir el editor con muchas tablas ya no hace una consulta por tabla.

### Interno
- **Las capturas de la documentación con una orden:** `scripts/ejemplos/capturas.mjs` recorre unas 50 recetas sobre el proyecto de ejemplo (cada una prepara pestañas, tema y paneles y saca su foto). El capturador ya no devuelve fotogramas viejos (ventana fuera de pantalla, sin estrangular). La documentación de usuario estrena «Novedades de la 6.0» y cuenta las variables `$nombre`, las lambdas, VARIANT, Upgrade…, subesquemas y los bloques de filas del plan.
- `@duckdb/node-api` fijado a `2.0.0-r.1` (Dec-62). `server/planDeEjecucion.js` (Dec-65), `server/esquemas.js` (esquemas anidados por `schema_oid`), `client/src/utils/lambdas.js`, `motor.js` con `http_retry_backoff`. Guardas nuevas: `probarPlanDeEjecucion`, `probarSqlGenerado` (Dec-66: todo el SQL que escribe AmoxSQL contra el motor), `probarEsquemasAnidados`, `probarLagoDeLaCinco`, `probarLambdas`. Fixtures de los dos motores en `scripts/fixtures/planDeEjecucion/` y bases escritas por 1.5.6 en `scripts/fixtures/motor/`.
- **Las pruebas con un comando** (M6): `pnpm test` corre todas las suites `scripts/probar*.mjs`, cada una en su proceso y con un `AMOXSQL_HOME` temporal; `pnpm test:rapidas`, las 28 que no cargan el motor (marca `@suite rapida`, comprobada: corren con `scripts/lib/sinMotor.mjs`, que hace fallar cualquier carga del motor), en unos segundos; `pnpm test:app`, la prueba en Electron real. `--solo <texto>`, `--log <carpeta>` y `--sondear` (qué suites podrían ser rápidas). El workflow `.github/workflows/pruebas.yml` corre las rápidas en cada PR y todas, sin bloquear, en Windows.
- **El servidor por partes** (M7): `server/index.js` pasa de 7 672 a ~670 líneas; las ~300 rutas viven en doce archivos de `server/api/` (una familia cada uno, ninguna URL cambia), con lo compartido en `server/api/compartido.js`. Los doce pasos de transformación de Data Flow se definen una vez (`server/flujos/pasos.js`): lo que corre y el «SQL equivalente» que se exporta ya no pueden separarse. El servidor escribe con nivel y hora (`server/registrador.js`, `AMOXSQL_LOG=error|aviso|info|depurar`). Guardas nuevas: `probarRutasDeArchivos`, `probarRegistrador`, `probarSesionesDeepDive`.
- **El cliente por partes** (M8): el paquete de arranque pasa de 2,99 MB a 1,54 MB — Vega y Vega-Lite, el formateador de SQL y html2canvas se cargan la primera vez que se usan, y seis paneles del lateral, los diálogos de importar, el asistente de proyecto, la ficha de una ejecución y Export project, al abrirlos. Settings, una sección por archivo (`components/settings/`), cada una cargada al entrar; la apariencia sale de `App.jsx` a `shell/Apariencia.jsx`. `index.css` (22 600 líneas) en 25 archivos por tema en `client/src/estilos/`, sin cambiar el orden de la cascada (el CSS compilado salió idéntico), y sin las 438 reglas de 324 clases que nadie pinta; siete archivos sin uso borrados (1 433 líneas). Los 36 eventos de ventana, listados en `client/src/eventos.js` con `emitir`/`escuchar`. Cinco utilidades (`fila`, `columna`, `hueco-N`, `texto-secundario`, `texto-tenue`) para lo que se escribía en `style={{…}}`. Guardas nuevas: `probarEventos`, `probarEstilosEnLinea`; `probarInteraccion` dibuja un gráfico, recorre Settings y Help y cambia el tema.
- **Color y jerarquía** (M9): tres niveles de botón (`btn-primario`, `btn-secundario`, `btn-texto`) y un primario por vista; pisos de contraste con margen y cada acento comprobado en los diez temas; ningún texto por debajo de 11 px. Guardas nuevas: `probarAcentos`, `probarTamanoMinimo`.
- **Lo que salió de la segunda pasada** (M10): el encuadre inicial de los lienzos en `utils/encuadreLegible.js` + `hooks/useEncuadreInicial.js`; comparar un proceso por contenido (`chains/mismoProceso.js`); `comprobarEntorno` de dbt; `utils/rutaCorta.js`. Guardas nuevas: `probarEncuadreLegible`, `probarMismoProceso`, `probarDbtEntorno`.

---

## [5.19.0] — 2026-11-09 — Cada pestaña es suya, y el Assistant trabaja donde está el trabajo

Tres entregas en una: cada pestaña recuerda y controla lo suyo (plan en `docs/dev/plan_5_19_interaccion.md`), los archivos grandes no congelan nada, Deep Dive se lee como un informe, y el Assistant propone cambios en cada tipo de archivo y se revisan en el propio editor (plan en `docs/dev/plan_ux_assistant.md`). El instalador de macOS sigue en beta.

### Nuevo
- **El Assistant propone, tú decides, y nada se escribe sin revisar.** Cada propuesta guarda su estado (pendiente, aplicada, rechazada) y al reabrir la conversación lo recuerda; si esa parte del archivo cambió desde entonces, lo dice y ofrece **Propose again** en lugar de borrar lo que hiciste. Un archivo nuevo se propone con su ruta y se crea solo con **Create**, nunca encima de otro.
- **En un `.sql`, Markdown o un archivo de texto, el Assistant cambia solo las líneas que hacen falta** y el cambio se revisa **dentro del editor**: lo que sale en rojo, lo que entra en verde debajo, y **Accept / Reject** encima; Ctrl+Z lo deshace. Mientras está pendiente, esas líneas no se editan.
- **El Assistant sabe dónde estás:** la selección o la sentencia bajo el cursor en SQL, la sección en Markdown, la celda en un notebook, la lámina en un deck, la etapa de Story Flow en un gráfico, el paso en Data Flow, la tarjeta en un Canvas, la caja en un diagrama. Y el error de la última ejecución.
- **Seleccionar más de una palabra** saca una barra: Explain · Fix · Optimize en SQL, Rewrite · Shorter · Explain · Continue en Markdown, y **Ask…** (o Ctrl+L). **Fix with Assist** junto a un error; **Explain** y **Chart it** en los resultados.
- **Notebook, celda a celda:** el Assistant ve las celdas, lo que lee cada una, las vistas vivas y los parámetros; propone el cambio de una celda (debajo de ella) o una celda nueva (como fantasma en su sitio), y aceptar no toca las demás ni sus resultados. Menú **Assist** en el canalón de cada celda.
- **Report Flow, lámina a lámina:** propone el diseño, el texto, los gráficos o las notas de una lámina, o una lámina nueva; se revisa con **Before / Proposal** sobre la lámina y la nueva aparece como fantasma en el esquema. Sabe qué muestra cada gráfico del deck. Menú **Assist** en la barra de la lámina.
- **Gráficos, por sus paneles:** propone cambios de Story Flow (tipo, ejes, resalte, título, takeaway…), nunca el JSON; un panel que ese tipo no dibuja no se propone. **Before / Proposal** sobre la figura con la lista de cambios. **Assist** en la cabecera de Story Flow con la pregunta de cada etapa; **Auto Story** propone en lugar de escribir encima.
- **Data Flow, por pasos:** la barra de abajo es ya el Assistant de ese archivo. Propone añadir, cambiar, quitar o conectar pasos; se comprueban los tipos y los ciclos, y se ven como fantasmas sobre el lienzo con la lista de cambios. En el menú de un paso: Explain this step · Write the SQL for this step · Fix with Assist.
- **Canvas, tarjeta a tarjeta:** cambia el SQL o el texto de una tarjeta o añade una junto a otra, revisadas como tarjetas fantasma. **Ask a question → cards…** responde con tarjetas. Nunca ve las fotos de las tarjetas.
- **Diagramas:** **Draw with Assist…** dibuja desde una descripción o desde un `.sql` / `.sqlchain`; el diagrama se propone como grafo y siempre se puede seguir editando visualmente.
- **Run en el chat:** una consulta del chat corre ahí mismo, con sus primeras filas y **Open in editor**.
- **Deep Dive no pierde un análisis a medias.** Si el proveedor del modelo limita las solicitudes por minuto (la capa gratuita de Gemini permite 5), el análisis espera lo que pide el proveedor y repite el paso, con una cuenta atrás en el encabezado («Waiting for the quota · resumes in 31 s»). Si aun así se corta (una cuota diaria, un error del proveedor, Stop, o la ventana que se cierra), lo hecho se guarda: los pasos terminados con sus gráficos siguen en el informe, una línea dice dónde y por qué se cortó, y encima de la caja de texto se elige cómo seguir (**Continue**, que en una cuota por minuto puede esperar sola la cuenta atrás; con instrucciones; terminar con lo que hay; dejarlo). El error del proveedor queda plegado en **Details**. Continuar retoma el mismo plan, no lo empieza de nuevo.
- **De Deep Dive a Report Flow en un clic.** **Send to Report Flow**, en el índice, convierte el análisis en un deck: la pregunta y la respuesta de portada, un resumen con los hallazgos, una lámina por gráfico (la conclusión del paso como título; cada gráfico como `.amoxvis` con su consulta, así **Refresh all** lo vuelve a consultar), los siguientes pasos y las salvedades. Desde Report Flow se exporta a PowerPoint o Word.
- **Technical detail** en Deep Dive: un interruptor en el encabezado pone el SQL y sus filas dentro de cada paso, sin abrir el panel. Se recuerda.
- **Deep Dive empieza con preguntas de tu proyecto.** En lugar de «Show all tables», propone preguntas de negocio sacadas de tus métricas (`metrics.yml`), tu glosario y tus columnas, en el idioma del proyecto, y cada una dice de dónde sale («De metrics.yml: venta_total»). Dice también qué tablas puede mirar y cómo trabaja. Sin modelo: no gasta cuota.
- **Deep Dive se dirige mientras trabaja.** Escribir en la caja mientras analiza le da una **indicación** que toma en el paso siguiente (queda en el informe donde la tomó); **Pause** termina el paso en curso y deja seguir después con el mismo plan; **Skip** en el índice salta un paso pendiente también mientras corre. El informe dice qué está haciendo, en palabras y con los segundos («Running a query… 4 s»).
- **La ventana se recupera sola.** Si un error al pintar o una falta de memoria tiran la interfaz, vuelve a tu proyecto con sus pestañas, también las que aún no tienen archivo, en lugar de quedarse sin contenido. Si deja de responder, pregunta si esperar o recargar.
- **El perfil se ve y se cancela.** Dice que está calculando, con **Cancel**, y se detiene al salir de la vista. Los totales del gráfico también se pueden cancelar.
- **Tu consulta va primero.** El perfil y los totales del gráfico ceden ante lo que ejecutas, en vez de hacerte esperar detrás sin explicación.
- **Una consulta por pestaña.** Si ejecutas en otra pestaña mientras una corre, queda en espera, dice de cuál y empieza sola. La pestaña enseña si corre o espera, y un punto si terminó mientras mirabas otra. **Stop** y **Esc** cancelan solo la de la pestaña en la que estás; cerrar la pestaña cancela la suya.
- **La pestaña recuerda:** su altura de resultados, Ctrl+Z, el orden, los filtros, la página, las columnas y el scroll de la tabla, y las variables abiertas.
- **La ventana emergente es de su pestaña.** Solo la actualiza una ejecución de esa pestaña, sin quitarte el foco. Una por pestaña, para comparar. **Pin** conserva sus resultados y avisa de los nuevos. El panel se recoge en una línea en vez de dejar medio panel en blanco.

### Cambiado
- **El chat del Assistant, más corto:** la respuesta va primero y lo que hizo para llegar a ella queda plegado en una línea («Ran 2 queries · looked at 1 table»). Arriba se ve de qué archivo es la conversación, y el historial muestra también las recientes de otros archivos. El gráfico del chat tiene **Apply to this file** y el resto de acciones en un menú.
- **El inicio del Assistant depende del archivo y de su estado** (arreglar el error, explicar la celda, escribir el takeaway…) en lugar de ser siempre el mismo.
- **La política de IA del workspace se aplica también al archivo abierto:** con «solo esquema» o «muestras», un archivo de datos o las filas dentro de un gráfico no salen; un archivo de credenciales nunca va a un modelo en la nube; un archivo muy largo se recorta y el Assistant lo dice.
- **Deep Dive se lee como un informe.** Una columna de lectura con tu pregunta, la **respuesta arriba** en cuanto existe (de qué sale, hallazgos, qué hacer) y debajo cada paso del plan con su narración, **sus gráficos** y su conclusión, sin tener que abrir nada. A la izquierda, el plan es un **índice** que lleva a cada paso y reúne los entregables. **How I got this** abre bajo demanda las consultas, las filas y el razonamiento de esa parte; la lupa de un hallazgo abre la consulta que produjo ese número. Reabrir un análisis terminado lleva a su respuesta. El nombre de la sesión se edita en el encabezado, que dice en qué paso va y tiene **Stop**. Si la ventana es estrecha, la barra lateral se pliega sola.
- **Todo lo que devuelve filas lleva tope**, también `FROM 'x.parquet'`, `VALUES`, `TABLE` o `PIVOT`. Con **Max Rows** en 0 queda un tope de seguridad de 1.000.000 de filas o 256 MB; para más, **Export**.
- Un gráfico guardado no relee su consulta cada vez que vuelves a su pestaña. **Refresh** la relee.
- **Ctrl+K abre siempre la paleta**, también en el editor SQL. **Ctrl+L** abre Assist y **Ctrl+Shift+F** busca en el proyecto también desde el editor. Formatear queda en **Shift+Alt+F**. Los acordes del editor que empezaban por Ctrl+K dejan de existir; en Markdown, Ctrl+K sigue insertando un enlace.
- **Ctrl+Shift+H** (historial) funciona fuera del editor. En Mac, ⌘ sirve para todos los atajos globales.
- La búsqueda del editor queda separada de la barra de acciones.
- **Deep Dive: cuando el analista te necesita, lo dice donde escribes.** Su pregunta, o qué hacer si se quedó sin ciclos, aparece encima de la caja de texto en lugar del panel derecho, y la caja también responde. La pestaña y la lista de conversaciones marcan la sesión que espera tu respuesta, y al reabrirla la pregunta sigue ahí.
- **Deep Dive habla claro.** La pestaña se llama como la sesión. Los pasos tienen su nombre y su número, no `s2`; el hilo cuenta consultas y gráficos, no «steps»; el plan dice «Working on step 3 of 4» en vez de «Iteration 12/50». El icono de papelera del encabezado era «nueva sesión» y ahora lo parece; borrar una conversación pide confirmación.

### Arreglado
- **Las propuestas del Assistant no tenían Accept / Reject** desde que la herramienta cambió de nombre: parecían hechas y no lo estaban.
- **Crear o añadir a un archivo desde el Assistant escribía en disco sin preguntar**, y crear podía pisar un archivo existente.
- **«Apply to chart» cambiaba todos los gráficos abiertos**, también los de otras pestañas y las celdas de un notebook.
- **Aceptar un cambio en Data Flow o en un gráfico no se veía y se perdía** al siguiente gesto: ahora los dos releen su archivo.
- **Apply to editor reemplazaba el archivo entero** con una consulta del chat; ahora **Insert at cursor** la pone donde está el cursor.
- Al cambiar de archivo, el panel del Assistant podía abrir la conversación de otro.
- **Deep Dive marcaba como hechos pasos que nunca se ejecutaron** al concluir. Ahora quedan como no hechos, y un paso que se quedó a medias en un análisis sin terminar dice «interrupted».
- Deep Dive repartía el razonamiento entre los pasos a ojo y podía ponerlo bajo el paso equivocado. Ahora va una vez por respuesta.
- Desde la segunda respuesta, los pasos de Deep Dive se llamaban `s2`, `s3`.
- Textos en español dentro de la interfaz en inglés: «Continuar», «Cancelar», el resumen de un análisis parcial, el razonamiento.
- Elegir una opción del analista sin un modelo elegido borraba la pregunta y la respuesta no llegaba a ningún lado.
- Abrir por su ruta un `.amoxdeck`, un `.amoxdiagram` o un `.amoxcanvas` (desde un enlace de otra pestaña) lo trataba como archivo de datos y abría una consulta sobre él.
- En Deep Dive, un paso saltado con el análisis en pausa se ejecutaba igual al continuar. Y contestar una pregunta del analista empezaba el plan de nuevo.
- En Deep Dive, el botón flotante «Ask about this» se quedaba fijo en pantalla tras seleccionar texto y desplazarse.
- La tarjeta «Where you left off» se quedaba flotando encima de lo que abrieras después; ahora se cierra al abrir una pestaña o con Escape.
- **En macOS la ventana usaba botones de Windows:** ahora lleva los del sistema, a la izquierda, también en los resultados en ventana aparte.
- Traer un archivo grande entero congelaba el servidor hasta 29 s, tanto que Stop no podía llegar, y acababa en `Invalid string length`. Ahora el resultado se convierte y se envía por lotes.
- Con varias consultas en cola, Stop podía no encontrar a la que corría de verdad.
- **Stop nunca interrumpía la consulta en el motor:** liberaba la interfaz y la consulta seguía ocupando la conexión hasta terminar.
- Ejecutar en una segunda pestaña dejaba la primera corriendo sin ningún botón para pararla, y bloqueaba todas las consultas.
- **Ctrl+R recargaba toda la aplicación** y te devolvía a la bienvenida, perdiendo los resultados.
- **Ctrl+Z dejaba de funcionar** al cambiar de pestaña. Lo que trae el asistente o el disco ahora también se puede deshacer.
- **Ctrl+K reformateaba tu SQL** con el foco en el editor.
- La ventana emergente cambiaba de resultados al ejecutar en otra pestaña; **Bring back** la dejaba abierta y huérfana; cerrar la principal la dejaba viva sin forma de volver.
- Con Bloq Mayús activado no respondían Ctrl+S, B, W, N ni L fuera del editor. Ctrl+Shift+/ y Ctrl+\ ya no dependen de la distribución del teclado.
- **Escape** cierra también el plan de ejecución, el historial, exportar, guardar, importar y casi 30 diálogos en total. Se queda fuera en los formularios largos (fuente, contrato, contexto del workspace), para no perder lo escrito.
- El tour de bienvenida no se quedaba con el foco: lo que escribías iba al archivo de detrás.
- La documentación de atajos decía que Ctrl+D duplicaba (selecciona la siguiente coincidencia; duplicar es Shift+Alt+Abajo). Ahora Ajustes y la documentación salen de la misma tabla.

### Interno
- Plan del Assistant (`docs/dev/auditoria_assistant_por_archivo.md`, `docs/dev/plan_ux_assistant.md`, E1–E6): `server/ai/archivoActivo.js` (qué es el archivo activo, qué sale con la política, cómo lo lee el modelo), `server/ai/estructurados.js` (Data Flow, Canvas y diagrama), `propose_change` con un objetivo por tipo y `propose_file` en `server/ai/tools.js`; estado de cada propuesta en su llamada (`POST /api/ai/conversations/:id/propuestas/:toolCallId`). En el cliente, un módulo por tipo en `ai/archivos/` (rango, cuaderno, deck, gráfico, flujo, lienzo, diagrama), la revisión en Monaco (`ai/revision/RevisionEnMonaco.jsx`) y **Antes / Propuesta** (`ai/revision/AntesYPropuesta.jsx`), el foco y el aplicador de cada editor en `memoriaDePestana`. `scripts/probarAssist.mjs` (243 pruebas).
- `utils/colaDeEjecucion.js`, `utils/memoriaDePestana.js`, `utils/atajos.js`, `utils/atajosEnMonaco.js`, `hooks/useEscape.js`. Sin `KeyboardShortcutsModal.jsx`, que era código muerto.
- `scripts/probarInteraccion.mjs`: maneja Electron real con home temporal. `scripts/atajosADocs.mjs`: las tablas de atajos de la documentación.
- Deep Dive, entrega 1 del plan de UX (`docs/dev/auditoria_ux_deep_dive.md`, `docs/dev/plan_ux_deep_dive.md`): `ai/DecisionDelAnalista.jsx`, `planSteps`/`stepTitle` en `deepDiveTurns.js`, estado de paso `not_done`. `scripts/probarDeepDive.mjs`.
- Deep Dive, entrega 2: `ai/informeDeepDive.js` (puro: conversación → preguntas, respuesta y secciones por paso), `ai/deepDive/InformeDeepDive.jsx`, `IndiceDeepDive.jsx`, `ComoLoObtuve.jsx`. Cada llamada a una herramienta guarda `textOffset` (dónde ocurrió en la prosa): una ejecución se guarda como un solo mensaje y sin eso no se sabe qué párrafo narra qué paso. Fuera `DeepDiveTranscript`, `DeepDiveInspector`, `SessionInventory` y `AgentPlanPanel`.
- Deep Dive, F9: `server/ai/errores.js` (puro: reconoce un límite de frecuencia y cuánto esperar, también en el cuerpo del error), la espera y el reintento en `agenticLoop.js` (eventos `esperando-cuota` y `cuota-reanudada`; Stop la corta), `useAiChat.guardarEjecucion` (lo hecho se guarda también al fallar, con una llamada marcador `amox_interrupcion`), `utils/borradorDeAnalisis.js` (punto de control local por paso). `scripts/probarCuotaDeepDive.mjs` corre el bucle real con un modelo falso que devuelve 429.
- Deep Dive, F5–F8: `server/ai/controlEnVuelo.js` (+ `POST /api/ai/conversations/:id/en-vuelo`), `server/ai/preguntasSugeridas.js` (+ `GET /api/ai/preguntas-sugeridas`), `ai/deepDive/InicioDeepDive.jsx`, `ai/deckDeInforme.js` (puro: episodio → `.amoxdeck`). `planoDeGraficoIA` sale de `ChatResultsBlock` para que el gráfico en pantalla y su `.amoxvis` sean la misma figura.

## [5.18.0] — 2026-10-27

**Los gráficos son Vega-Lite.** Story Flow dibuja con la gramática abierta de gráficos y un `.amoxvis` es un Vega-Lite válido: una consulta y su gráfico ya no son de AmoxSQL, se abren en cualquier herramienta que lea Vega-Lite (plan en `docs/dev/plan_graficos_vega_lite.md`). Los paneles y el código editan la misma figura, hay 26 tipos, y un `.sql` recuerda su gráfico. Esta versión reúne la 5.16 y la 5.17, que no se publicaron por separado.

### Un gráfico, un documento

#### Nuevo
- **El gráfico de un `.sql` se recuerda con el archivo.** Pasa los resultados a gráfico, configúralo, cierra el archivo: al volver a abrirlo está igual. No hay nada que guardar ni ninguna pregunta al cerrar; Story Flow lo dice debajo de la cabecera (**Kept with ventas.sql**). Se guarda en `.amoxsql/borradores/` (ignorado por git, fuera del `.amoxproject`) y acompaña al archivo si lo renombras o lo mueves.
- **Save as chart…** en los resultados de un `.sql`: crea un `.amoxvis` vinculado a la consulta, junto al archivo y con su nombre, y lo abre. Los gráficos guardados de ese `.sql` aparecen como **Saved as …** y se abren con un clic.
- **La pestaña de un gráfico dice de dónde sale su consulta**: `ventas.sql › ventas.amoxvis` (el nombre del `.sql` lo abre) u **Own query**. La consulta propia se edita en la misma pestaña, en el panel **Query** (Ctrl+Enter ejecuta, Ctrl+S guarda el gráfico), y **Move to a .sql file…** la lleva a un archivo y deja el gráfico vinculado. «Edit with SQL» del explorador pasa a **Edit query**.
- **Un gráfico vinculado sigue a su consulta**: al guardar el `.sql`, los gráficos que salen de él toman la consulta nueva (también los que están cerrados, y con ellos el deck que los usa). Si el archivo tiene varias consultas y no se sabe cuál seguía, el gráfico pregunta al abrirse. Renombrar el `.sql` actualiza sus gráficos.
- **Paste JSON acepta Vega-Lite** (lo que escribe cualquier asistente): los datos se redirigen al resultado, los paneles toman lo que entienden y, si una columna no existe, avisa antes de aplicar.
- **La skill descargable Data & Viz 4.0** enseña Vega-Lite con `"data": {"name": "dataset"}` en lugar de la configuración interna.
- El asistente: `display_chart` dibuja una banda detrás de la línea (`band_low_key` / `band_high_key`); los skills de storytelling, series de tiempo, exploración inicial, investigación de métricas y calidad de datos conocen los tipos y resaltes nuevos (pendiente, mancuerna, bump, histograma, caja, umbrales, tramos, referencia en la media, etiquetas al final, múltiplos pequeños); los gráficos de un cuaderno generado y el nodo de gráfico de Data Flow ofrecen más tipos.

#### Arreglado
- El gráfico configurado sobre los resultados de un `.sql` volvía a la configuración de fábrica al cambiar de pestaña y volver (se guardaba con un nombre y se leía con otro); un cambio hecho medio segundo antes de cambiar de pestaña se perdía.
- Dos `.amoxvis` abiertos compartían el mismo panel al cambiar de uno a otro, y uno con cambios sin guardar volvía a su versión del disco.
- Abrir un gráfico lo marcaba como modificado.
- **A pantalla completa** el gráfico quedaba detrás de los paneles del editor y parecía transparente; en la pestaña de un `.amoxvis` ni siquiera salía de su panel. Ahora ocupa la ventana, opaco, y **Escape** lo cierra.
- Abrir un `.amoxvis` desde los resultados creaba una consulta sobre el archivo como si fuera un CSV.
- **Save as chart** sobrescribía sin avisar un archivo con el mismo nombre.
- Renombrar un `.sql` dejaba a sus gráficos apuntando a un archivo que ya no existía.

### Story Flow: paneles y código, una sola figura

#### Nuevo
- **El código manda, y vuelve a los paneles.** Panels y Code editan la misma figura. Lo
  que se escribe en código y los paneles saben representar (tipo, columnas, títulos de
  eje, escala, cero, orden, rejilla, meta, referencia, etiquetas al final, facetas…) se
  ve en el panel; lo demás se conserva aunque cambies los paneles, se anuncia al pie
  («This chart has N settings written in code», con *Show in code* y *Remove custom
  code*) y se marca en ámbar en el editor. Un `.amoxvis` editado fuera se reconoce al
  abrirlo.
- **Guardar siempre a la vista**, junto a la guía en la cabecera de Story Flow.
- **Paneles reordenados** en el orden en que se lee una figura, desde una sola tabla de
  lo que admite cada tipo. Data: *Columns → Shape the data → Small multiples*. Format:
  *Numbers → Value axis → Axis titles & labels → Grid & legend → Labels & tooltip →
  marcas → Interaction*. Style: paleta, series (color y **nombre en la leyenda**),
  relleno, tipografía y la tarjeta entera. Story: los textos primero.
- **Cinco tipos nuevos**: Lollipop, Dumbbell, Bump, Density y Strip plot (26 en total).
- **Lo que Vega-Lite abre a los paneles**: pequeños múltiplos (una figura por valor de
  una columna), leyenda interactiva, nombrar cada línea al final, banda de un intervalo
  bajo la línea, columnas extra en el tooltip, escala raíz cuadrada, «empezar en cero»
  y zoom (automático, siempre, nunca).

#### Arreglado
- Opciones que no hacían nada con Vega-Lite: el **eje derecho**, el **% del total** y el
  **cambio frente al anterior** en el tooltip, la **posición de las etiquetas** en las
  barras, los **nombres de serie** en la leyenda, el **trazo** discontinuo de una serie,
  la **anotación sin Y** (ahora se coloca sobre el dato), **Step before / after** y el
  **promedio** en el centro del anillo.
- **Las fechas salían un día antes** en América («31 Dec 2022» por el 1 de enero).
- Fuera: los márgenes y «Hide if space <» (eran del dibujo anterior) y la intensidad de
  etiquetas repetida en Style.

---

### Sal con tu gráfico

#### Nuevo
- **Take it elsewhere** (Export): el gráfico como **Vega-Lite con los datos dentro**,
  como **plantilla con los datos por nombre** (`dataset`, la convención de Deneb en
  Power BI) o como **script de Python** (la consulta en DuckDB y la figura con Altair).
  Con «Keep AmoxSQL's look», el aspecto viaja como `config` de Vega-Lite.
- **Los totales salen de todas las filas**: si el resultado llegó recortado (10 000 filas
  por defecto) y el gráfico suma por X, DuckDB hace la suma sobre la consulta entera; la
  barra del lienzo lo dice.
- **Zoom** con la rueda en las dispersiones y en las series de fechas largas.

#### Arreglado
- Un gráfico sobre una consulta de más de 10 000 filas sumaba solo las primeras 10 000.
- La exportación a Word de un cuaderno no encontraba las figuras.

#### Interno
- **Recharts fuera del proyecto**: el Data Profiler dibuja su distribución con Vega.

---

## [5.17.0] — 2026-10-26 (sin publicar) — Escribe el gráfico

### Nuevo

- **Cuatro tipos nuevos**: **Histogram** (cómo se reparte una columna numérica, con
  media y mediana opcionales), **Box plot** (mediana, cuartiles y atípicos por
  categoría), **Bars + interval** (un valor con su intervalo bajo–alto) y **Slope**
  (cada categoría de un momento a otro). Nueva categoría **Distribution** en Type.
- **Resaltes nuevos**: las barras **bajo o sobre un umbral** y **un tramo de la línea**
  (de una fecha a otra).
- **La línea de referencia y la meta aceptan `mean` / `median`**: se calculan sobre lo
  que dibuja la figura.
- **Recta de regresión de verdad en la dispersión** (y curva suavizada): se ajusta sobre
  el valor de X, no sobre el orden de las filas.
- **Anillo**: «Group Small Slices» agrupa las porciones pequeñas en «Others».
- **Modo Código: Add layer…** añade media, mediana, etiquetas de valor o recta de
  regresión al spec.
- **El asistente** usa los tipos y resaltes nuevos, y para lo que ningún tipo dice puede
  entregar un **Vega-Lite completo**: el servidor lo compila y comprueba sus columnas
  antes de aceptarlo, y si falla le devuelve el error para que lo corrija.

### Arreglado

- Un color `var(--…)` en un gráfico (el resaltado del asistente) salía negro.
- Una serie cuyo nombre lleva una «T» mayúscula perdía el nombre en la leyenda.

---

## [5.16.0] — 2026-10-26 (sin publicar) — Vega-Lite por dentro

Los gráficos de Story Flow se dibujan con **Vega-Lite** y el `.amoxvis` pasa a ser un
Vega-Lite válido: un gráfico de AmoxSQL ya no queda encerrado en AmoxSQL. Plan en
`docs/dev/plan_graficos_vega_lite.md`.

### Nuevo

- **El `.amoxvis` es Vega-Lite (v6).** Los datos llegan por nombre (`dataset`) y lo que
  es de AmoxSQL —la consulta, el `.sql` de origen, el estado de los paneles— va en
  `usermeta.amoxsql`, que el resto de herramientas ignora. El formato anterior se sigue
  abriendo y se guarda en el nuevo. El mapa de rectángulos se guarda como spec de Vega.
- **Paneles o código.** Un interruptor en la cabecera de Story Flow cambia la barra
  lateral por un editor del Vega-Lite de la figura, con validación y autocompletado del
  esquema. Al editar el código, el código manda; un error deja la última figura buena y
  se explica debajo.
- **Las capas de referencia funcionan en todos los gráficos con ejes**: meta, línea de
  referencia, banda y anotaciones son capas de Vega-Lite; la tendencia se dibuja también
  en dispersión y en barras horizontales.
- La figura sigue al tema claro u oscuro y al acento al cambiarlos, sin recargar.

### Arreglado

- **La dispersión sumaba los puntos que compartían X** (100 filas se dibujaban como 41) y
  el límite de 50 filas por defecto cortaba también series diarias y dispersiones; ahora
  solo los rankings tienen límite.
- **El mapa de calor** usa una escala divergente centrada en 0 cuando hay valores de los
  dos signos.
- Con la misma columna en X y en Y, la figura sumaba la X sobre sí misma; la Y por
  defecto ya no repite la X.
- Una pestaña de gráfico restaurada al abrir el proyecto salía «No query».

### Interno

- Recharts sale de Story Flow, del chat del asistente y de la galería (queda en el Data
  Profiler). Las miniaturas de la galería salen directamente de Vega.
- `scripts/probarGraficos.mjs` (101 comprobaciones con la 5.17): cada tipo, cada capa,
  las capas del modo Código, la galería y la ida y vuelta del archivo;
  `scripts/probarGraficoIA.mjs`: la herramienta `display_chart` del asistente.

---

## [5.15.1] — 2026-10-25

Arreglos encontrados al documentar la 5.15 con un proyecto real, la documentación con capturas nuevas y un mockup de la página web (`docs/dev/sitio-web/`).

### Documentación y ejemplos

- **El proyecto de ejemplo** (`scripts/ejemplos/`): tres proyectos de dos clientes con
  datos reales —una tienda con sus CSV mensuales y las metas de Finanzas en Excel, una
  agencia de marketing y un proyecto de dbt— que usan todos los tipos de archivo.
  `crearEjemplos.mjs` los crea en el escritorio con una casa temporal de AmoxSQL. Nueva
  página **Proyecto de ejemplo** (ES/EN).
- **Capturas nuevas** en toda la documentación (44) y en el README, sacadas de ese
  proyecto; el README, al día con la 5.15.

### Arreglado

- **El autocompletado tras `alias.`** ofrecía funciones en vez de columnas: con la
  consulta a medio escribir el árbol no daba los alias, y ahora se leen del texto.
- **El diagrama ER no dibujaba ninguna relación** aunque hubiera llaves foráneas, y
  mezclaba las vistas temporales del cuaderno.
- **Compare** contaba como «Unchanged» una fila con la misma clave y otras cifras; ahora
  hay **Changed**, con el valor anterior tachado.
- **Las tarjetas de la pantalla vacía** se salían del panel en una ventana estrecha o con
  la vista dividida; ahora bajan de fila.
- **Un cuaderno guardado con saltos de línea de Windows** perdía su título y sus
  parámetros al abrirse.
- Con algo programado, **los botones de la ventana** bajaban a una segunda fila de la
  barra de título.
- Al exportar un Canvas a Report Flow, los gráficos se llamaban `_C_mo_va_2024_…`; ahora
  `como_va_2024_…`.
- Textos que quedaban en español en la interfaz (Report Flow Studio, AmoxDiagram,
  ajustes de IA, la paleta, el explorador de archivos).

## [5.15.0] — 2026-10-23

**El Canvas.** Un lienzo infinito para pensar un análisis (plan en
`docs/dev/plan_5_15_lienzo.md`): fuentes, consultas, gráficos, cifras y notas en
tarjetas conectadas. La 6.0 queda para la subida del motor a DuckDB 2.0.

Es la primera versión publicada desde la 5.10.0: reúne también la 5.11 (procesos
que corren solos), la 5.12 (dbt y DuckLake), la 5.13 (flujos fiables) y la 5.14
(el día a día), que fueron etapas internas.

### Las tarjetas

- **Source, Query, Chart, Number, Note, Text y Frame** en un archivo `.amoxcanvas`
  (JSON con orden fijo y el SQL en líneas, para que se lea en git).
- Cada tarjeta de datos deja una **vista con su nombre** y las demás la leen por ese
  nombre: **las flechas salen de lo que lee cada consulta**, con su etiqueta deducida
  («by tienda», «+ metas»), que se puede escribir a mano.
- Arrastrar desde el borde de una tarjeta a un hueco crea la siguiente —**Filter…,
  Group by…, Join with…**, un gráfico o una cifra— ya conectada.
- **Chart** es Story Flow dentro de la tarjeta, con su editor completo encima del
  lienzo; **Number**, una cifra con su variación frente a otra tarjeta.

### Trabajar en el lienzo

- El punto de estado y **Refresh all** del cuaderno: en orden de dependencias, todo o
  una rama; se para en el primer fallo.
- **La foto**: al abrir, cada tarjeta enseña lo último que dio, marcado «as of», sin
  ejecutar nada; **Clear snapshots** la quita.
- Los `{{parámetros}}` en la barra; renombrar reescribe a quien lee la tarjeta;
  marcos que arrastran lo de dentro; buscar con Ctrl+F; soltar fuentes, tablas y
  archivos desde los exploradores.

### Lo que sale del lienzo

- **Present**: los marcos, uno por pantalla.
- **Export**: un marco por lámina a **Report Flow**, el lienzo a un **cuaderno**, una
  rama a **Data Flow** (lista para programarse) y una tarjeta a **SQL**; todo
  autónomo, con lo que necesita dentro.
- **What changed** de un `.amoxcanvas`, en tarjetas y no en JSON, también en el panel
  de Git.

### Ajustes

- **Pantalla completa del cuaderno**: el resultado puede ir **debajo** del código
  (se recuerda en el equipo); la celda de texto en edición usa todo su alto.
- **El editor SQL** sin resultados todavía deja casi todo el sitio al código.
- **Database Schema**: un botón **⋮** en cada tabla, vista y esquema con el menú del
  clic derecho y más: **Rename…**, **Duplicate…**, **Edit view…**, **Drop…**; en un
  esquema, tabla o vista nueva dentro de él y **Drop schema…**; el **+** de la
  cabecera crea tabla, vista o esquema. Los menús nacen donde se hace clic.
- **Operations** pasa a ser una entrada de la barra lateral de Workspaces; desde el IDE
  se abre con el mismo marco, barra lateral en vez de cabecera. Workspaces y
  Operations usan las tarjetas flotantes del editor y la barra de ventana continua.
- Story Flow ya no pone de fábrica la cifra grande encima de cada gráfico.
- Los botones de las tarjetas del Canvas, centrados; textos que quedaban en español,
  en inglés.

### Arreglado

- **En la aplicación instalada, Workspaces, Operations y otras vistas decían «API
  route not found»**: la ruta que atiende lo desconocido se registraba a mitad del
  servidor y tapaba las consultas declaradas después. Ahora va la última.
- En la bienvenida, el menú del icono de la barra de ventana quedaba debajo de la
  pantalla y no se podía elegir nada.

## [5.14.0] — 2026-10-22 (sin publicar)

**El día a día.** El último tramo antes de la 6.0 (plan en
`docs/dev/plan_5_14_el_dia_a_dia.md`): lo que hace falta al volver a un proyecto,
empezar el siguiente, compartir lo que sirve en todos y saber qué cambió. No se publica.

### Donde lo dejaste

- Al volver a abrir un proyecto, una tarjeta cuenta lo que pasó desde la última vez:
  su estado y su entrega, lo que falló sin nadie delante (con la razón), la última
  ejecución de cada proceso, los commits nuevos y de quién, las fuentes que no se leen.
  **Continue** la cierra.
- Las pestañas se recuerdan **por proyecto**: al abrir otro ya no se intentan abrir
  las del anterior.

### Un proyecto en un archivo

- **Export project…** deja un `.amoxproject` con lo del proyecto; los datos se eligen
  (desmarcados, salvo la plantilla de Excel que llena un nodo). Nunca viajan
  credenciales, `.git`, `.env` ni la carpeta de trabajo.
- **Save as template…**, lo mismo sin datos; **From a package…** crea un proyecto
  nuevo y dice lo que le falta en esta máquina.

### La biblioteca del workspace

- Los snippets se guardan en el proyecto o **en el workspace**, y los del workspace se
  ven en todos sus proyectos y viajan en el `.amoxworkspace`.

### El cuaderno limpio

- Una celda **en borrador** sigue corriendo pero no sale en Word ni en el tablero; se
  dice cuántas se quedan fuera.

### Mirar otro proyecto

- **Other projects** en el explorador adjunta la base de otro proyecto del workspace
  **en sólo lectura** con su nombre: `"cierre_norte".main.ventas`.

### Comparar

- Excel, Export File y Publish guardan **la entrega anterior** antes de reemplazarla
  (las 5 últimas, fuera de git). **Compare with the previous one**, en la ficha, dice
  qué filas aparecen, desaparecen o cambian por una clave.
- **Qué cambió en un proceso**, en pasos y no en JSON: en el panel de Git y en Data
  Flow (**What changed**).

## [5.13.0] — 2026-10-22 (sin publicar)

**Flujos fiables.** El primer tramo del camino recortado a la 6.0 (ver
`docs/dev/candidatos_v6.md` → «El recorte del 2026-10-22»; plan en
`docs/dev/plan_5_13_flujos_fiables.md`): un proceso que corre solo no entrega algo
mal sin que nadie se entere. No se publica.

### El contrato de una fuente

- **Lo que el archivo tiene que traer**: columnas con su tipo (texto, número, fecha,
  sí/no) y reglas (sin vacíos, sin repetidos, rango, valores, filas mínimas).
  **Take today's columns** lo propone; **Check now** lo comprueba.
- **Se comprueba al correr**, antes del primer paso de un proceso que lee la fuente y
  antes de dbt: se para (o avisa) y dice qué cambió: «the column "Importe" is missing —
  "Monto" is new: was it renamed?».
- Con contrato, un Excel o un CSV se lee **como texto y se convierte**: una celda
  vacía arriba ya no vuelve texto la columna, y un «N/A» entre números se cuenta y se
  nombra en vez de romper la lectura.

### Lo que falló se ve

- **Needs attention**, en la bienvenida (sólo si hay algo) y en la ficha de cada
  workspace: lo que corrió sin nadie delante y falló o avisó, con la razón, **Open**,
  **Run again** y **Dismiss**. El botón de Operations cuenta lo que falta por mirar.

### Las medidas, usables

- Cada métrica de `metrics.yml` es una **función de SQL** con sus columnas como
  parámetros: `venta_neta(importe, estado)`, igual en todos los proyectos del
  workspace. El editor la completa y la explica; el asistente la usa.

### Lo de fondo y la red

- Con AmoxSQL abierto, lo programado usa **la mitad de los núcleos y el 25 % de la
  memoria** (se cambia en Operations) y va a disco en vez de quedarse sin memoria; con
  AmoxSQL cerrado, sin límites. dbt de fondo, a prioridad baja.
- Los pasos de red **reintentan un fallo pasajero** (2 veces cada 30 s en lo
  programado); un 404 o un permiso, nunca.

### La fecha de los datos

- Lo que se entrega dice de cuándo son sus datos (el archivo más nuevo que se leyó):
  en las propiedades del Excel y, si se pide, bajo cada tabla; en la celda `datos_al`
  de una plantilla; en lo publicado; en el aviso; en un campo nuevo del pie de Report
  Flow.

### Arreglado

- `schema_validation` y `assert` no encontraban una tabla detrás de un nodo de fuente.
- «Recent runs» en la vista de workspaces enseñaba 6 horas menos.
- Editar una fuente perdía su frescura y quién la publica.
- La URL de un paso de descarga no se escapaba (una comilla rompía el SQL).
- La ficha ponía los pasos saltados antes que el resto.
- El aviso de un proceso en aviso hablaba de «tests».

## [5.12.0] — 2026-10-22 (sin publicar)

**dbt y DuckLake.** El cuarto tramo del camino a la 6.0 (plan en
`docs/dev/plan_5_12_dbt_y_ducklake.md`): dbt deja de ser un panel aparte y
pasa a ser parte del editor, del linaje, de las fuentes y de lo programado; un
lago DuckLake se crea, se consulta como estaba y se mantiene sabiendo qué se
borra. Motor: DuckDB 1.5.6, sin cambios. No se publica.

### El entorno y el proyecto

- **Set up dbt…**: AmoxSQL crea su propio entorno de dbt (busca un Python 3.10
  a 3.13) con la misma versión del motor que usa AmoxSQL. O se elige un
  entorno de Python, de Conda o el dbt del PATH. La elección viaja con el
  proyecto.
- **Un proyecto nuevo corre a la primera**: semilla y un modelo por capa
  encadenados con `ref()`, tests, `persist_docs`, `store_failures` y un solo
  *target* `prod`, marcado como producción.
- **El target**: la barra lo dice (PRODUCTION en rojo). **Create a dev target**
  sólo si lo creas; con otro *target* al lado, escribir en producción pide
  teclear su nombre.

### Correr dbt

- **Un solo corredor**, sin consola ni tope de tiempo; **Stop** corta dbt y lo
  que lanzó. Al terminar, **una línea** dice cómo fue («dbt build · 3 models,
  3 tests (1 warning), 1 seed · 9 s») con **Details**: cada ejecución de dbt
  queda en el historial, con cada modelo y test como un paso.
- **Un test en *warn*** se distingue de un «todo bien», también en los avisos.
- **Programar un comando de dbt** como cualquier proceso, y
  `AmoxSQL.exe dbt build --select … --project <carpeta>` sin ventana.
- Plantilla de **snapshot** y una explicación corta de incremental y snapshot.

### En el editor

- **La barra del modelo**: Compiled · Preview (el compilado en el motor de
  AmoxSQL, sin construir; dbt sólo compila si el archivo cambió) · Run ·
  +Upstream · +Downstream · Test.
- **El completado de dbt**: `ref()`, `source()`, macros con su firma,
  `config()` con sus valores, Jinja, `target.`/`this.`, columnas reales tras
  un `ref()`, avisos de lo que no existe («Did you mean …?»), ayuda al pasar el
  ratón y `schema.yml`. Ctrl+clic va a la definición. Nunca lanza dbt.

### Linaje y descripciones

- **Cada nodo con su último resultado**: estado, tiempo, filas, tests y SLOW;
  **See rows** abre las filas que rompen un test; **Run from here** y **Build
  up to here**.
- **Las descripciones** de tablas, vistas y columnas (los comentarios de la
  base, o el YAML de dbt) en el explorador y para el asistente.

### El puente

- **Las fuentes de AmoxSQL en dbt** como `source('amoxsql', 'x')`, sin rutas en
  el proyecto; fuera de AmoxSQL sólo esos modelos fallan, diciendo por qué.
- **Promote to dbt model**: una consulta o una celda de cuaderno pasa a modelo
  con sus `ref()` y `source()`; el original no se toca.

### DuckLake

- **New lake…**: simple o con catálogo SQLite (compartido con dbt, que puede
  escribir mientras AmoxSQL lo tiene abierto).
- **Lake versions**, **As it was** (por versión o fecha) y **What changed**.
- **Mantenimiento** que dice antes cuántas versiones expiran, cuántos archivos
  y MB se borran y desde qué fecha se podrá consultar «como estaba».

### Arreglado

- **Las vistas de dbt** fallaban al abrir su base en AmoxSQL («Catalog "tienda"
  does not exist»): dbt las guarda con el nombre del archivo como catálogo y
  AmoxSQL la adjuntaba como `user_db`. Ahora, si sus vistas lo necesitan, se
  adjunta con ese nombre (también al recuperarla tras correr dbt).
- `project.json` ya no puede nombrar un ejecutable cualquiera como entorno de
  dbt.
- El constructor de comandos mandaba `--target dev` aunque no existiera, y
  «Docs» quedaba como «dbt docs».
- El proyecto dbt se detecta al abrir el panel, sin pulsar refrescar.

## [5.11.0] — 2026-10-21 (sin publicar)

**Procesos que corren solos.** El tercer tramo del camino a la 6.0 (plan en
`docs/dev/plan_5_11_procesos_que_corren_solos.md`): un proceso de Data Flow
corre a su hora o cuando llega un archivo, entrega un Excel de verdad donde
toca, y avisa. No se publica: las versiones hasta la 6.0 son etapas internas.

> **La base de AmoxSQL sube al esquema v4** al abrir esta versión. La 5.10 ya no
> la abre.

### Programar un proceso

- **A su hora**: cada día (o sólo los hábiles), cada semana, cada mes —un día,
  el primer o el último día hábil, el N-ésimo hábil— o cada pocas horas dentro
  de una franja. El diálogo enseña las próximas cinco fechas.
- **Al llegar un archivo** a una fuente de carpeta, con un minuto de espera tras
  el último: diez archivos que bajan juntos son una ejecución. Con AmoxSQL
  abierto.
- **Con AmoxSQL abierto** mira cada minuto lo que toca; **al abrirlo se pone al
  día**: corre sólo la última ocurrencia perdida (nunca una de hace más de 7
  días) y dice cuántas se perdieron. La misma ocurrencia nunca corre dos veces.
- **Con AmoxSQL cerrado**, si lo pides (apagado de inicio): una sola tarea en
  el Programador de tareas de Windows, con tu usuario y sin privilegios, que lo
  despierta a la próxima hora. `AmoxSQL.exe tick` corre lo que toca.
- **El calendario del grupo**: días laborables y festivos, que viajan con el
  workspace. **Pausar todo hasta una fecha** antes de un puente.

### Saber qué pasó

- **Un aviso del sistema** por ejecución (siempre, sólo si falla, nunca), con
  lo que leyó y dejó. Su clic abre **la ficha de la ejecución**: cómo fue, sus
  parámetros, los archivos que dejó (Open, Show in folder), cada paso con sus
  filas y su tiempo, y **Run again**.
- **Operations**: lo de hoy y mañana, todas las programaciones por grupo y la
  bitácora de todos los proyectos. Un botón en la barra de título dice cuántas
  tocan hoy, en rojo si alguna falló.

### Excel de verdad

- **El nodo Excel** escribe un libro con varias hojas, una por consulta, con
  formato según el tipo de cada columna (fechas, decimales, moneda, porcentaje),
  encabezado fijo y filtro. Sin dependencias nuevas.
- **O rellena la plantilla del cliente**: una tabla de Excel que crece o
  encoge con su fila de totales y sus columnas calculadas, o una hoja desde una
  celda. Gráficos, nombres definidos, formatos condicionales y validaciones
  siguen a los datos nuevos.
- Export File en xlsx y la exportación de resultados usan el mismo escritor.

### Parámetros, lotes y formulario

- **Parámetros con tipo** (texto, número, fecha, lista, sí/no). Un valor que
  llega de fuera —línea de comandos, lote, formulario, programación— **nunca
  cambia la consulta**. Los procesos de la 5.10 corren igual.
- **Run for each…** y `--batch`: el mismo proceso para cada tienda, cada mes.
- **El proceso como formulario**: un campo por parámetro y Run, sin ver SQL.

### Destinos de entrega

- **Una carpeta con nombre** donde los procesos dejan sus archivos, con
  subcarpeta y nombre con fecha (`{fecha:AAAA-MM}`). La definición viaja con el
  grupo o el proyecto; la carpeta es de cada máquina. Una unidad desconectada es
  un error con su nombre, nunca una carpeta inventada.

### Arreglado

- El reloj de lo programado iba a los 60 s de abrir la aplicación: lo de las
  7:00 podía correr a las 7:00:59. Ahora corre en el primer segundo del minuto
  (comprobado en la prueba real).

---

## [5.10.0] — 2026-10-21

**Los datos donde están.** El segundo tramo del camino a la 6.0 (plan en
`docs/dev/plan_5_10_datos_donde_estan.md`): leer el dato en su sitio —un Excel
que llega cada semana, una carpeta, un bucket, un lago— sin copiarlo, saber de
dónde salió cada tabla, y dejar un archivo que otros leen por su nombre. Reúne
lo que trajeron 5.10.0-alpha.1 a beta.1; el detalle de cada paso está en sus
entradas, más abajo.

> **Antes de instalarla:** la base de AmoxSQL (`~/.amoxsql/amoxsql.duckdb`)
> sube al esquema v3. La 5.9 ya no la abre: si vuelves a ella, arranca sin tus
> workspaces, tu historial ni tus claves guardadas. Reinstalar la 5.10 lo deja
> todo como estaba.

### Fuentes con nombre

- **Un archivo se define una vez y se usa por su nombre** en todas partes —el
  editor, los cuadernos, Data Flow, el asistente, la línea de comandos—:
  `SELECT * FROM fuentes."ventas-semanales"`. Nada se copia a la base.
- **Cada máquina dice dónde está el archivo**: la definición viaja con el
  workspace o el proyecto; la ruta de esta máquina, no.
- **Una carpeta** lee el archivo más reciente que terminó de llegar —o todos,
  con `_archivo`—; con la aplicación abierta, se entera sola cuando llega uno.
- **Un bucket** (S3 o compatible, Google Cloud Storage) con patrón y
  particiones, o **una tabla de un lago** (Delta, Iceberg, DuckLake), con
  credenciales de nube con nombre, cifradas, que sólo abren su carpeta.

### El Excel tal como llega

- **Importar Excel, rehecho**: la hoja tal como es, un clic en los encabezados
  marca el rango, y ves lo que se va a leer con sus tipos. Rellenar hacia abajo,
  limpiar nombres, unir hojas con `_hoja`. Lo elegido se recuerda en el proyecto.
- **Lo que no es un libro dice qué es**: un `.xls` antiguo, uno con contraseña,
  uno dañado o un CSV con extensión `.xlsx`.

### De dónde salió cada dato

- **Cada tabla cargada desde un archivo lo recuerda** —qué archivo, hoja y
  rango, cuándo y cuántas filas—, en el comentario de la propia tabla. El
  explorador avisa si el archivo cambió después; el asistente lo recibe.

### Publicar un archivo

- **El nodo Publish de Data Flow** deja un Parquet que otros proyectos leen por
  su nombre. Nadie lee nunca medio archivo, lleva dentro su esquema y de dónde
  viene, y un cambio que rompe a quien ya lo lee no se publica.

### dbt sin bloqueos

- `dbt run` ya no choca con AmoxSQL: si va a escribir en la base que tienes
  abierta, AmoxSQL la suelta y la recupera al terminar —también si falla o lo
  cancelas—, sin perder vistas, fuentes ni extensiones.
- **Si dbt usa otra versión del motor, se dice** antes de que corra.

### El motor, a DuckDB 1.5.6

- Con dbt en la misma versión, AmoxSQL lee el lago DuckLake que dbt escribe, y
  dbt escribe en él mientras AmoxSQL lo tiene abierto.
- **DuckDB 2 ya salió**, y un entorno de dbt nuevo lo instala: las bases que ya
  existían siguen funcionando, pero una que DuckDB 2 cree desde cero —y su lago
  DuckLake— no abre en la 1.5. Abrirla lo dice en palabras, y el aviso de dbt
  sale aunque el perfil no use lago. Lo recomendado: DuckDB 1.5.6 en el entorno
  de dbt.
- Las extensiones se descargan por versión del motor: la primera vez que uses
  la de Excel, Iceberg o DuckLake tras actualizar hace falta red, una vez.

### Arreglado (desde la beta.1)

- Un Iceberg escrito por un catálogo (sin `version-hint`) se lee apuntando a su
  carpeta.
- Un DuckLake con catálogo `sqlite:`, `postgres:` o `mysql:` ya no se pega a la
  carpeta del proyecto; un `sqlite:` relativo va relativo al proyecto.
- Un lago escrito por otra versión del motor dice cuál y qué hacer.
- Leer un archivo recién reemplazado ya no falla con «No magic bytes».

### Retirado

- La dependencia que leía las hojas de un Excel (tenía fallos conocidos con
  archivos manipulados): las hojas se leen directamente del archivo.

### Para volver a la 5.9

La 5.9 no abre la base de AmoxSQL en el esquema v3: arrancaría sin workspaces,
historial ni claves. Los proyectos sí: lo que añade la 5.10 —`fuentes/`,
`lecturas` en `project.json`, los comentarios de procedencia— lo ignora sin
romperse.

---

## [5.10.0-beta.1] — 2026-10-02

Primera beta de la 5.10.0: **publicar un archivo**. Con ella está todo lo de
la familia C; desde aquí, sólo arreglos. Prerelease.

### Publicar un archivo

- **El nodo Publish de Data Flow** deja un archivo que otros proyectos leen por
  su nombre: escribe un Parquet en una carpeta (o un bucket) y lo registra como
  fuente del workspace —o del proyecto—, marcada como publicada por ese proceso.
- **Nadie lee nunca medio archivo**: se escribe aparte y se cambia de una vez al
  final; si otro programa tiene el archivo abierto, se reintenta unos segundos y,
  si sigue, se dice quién lo tiene —cuando Office lo deja saber— y el archivo
  publicado queda como estaba.
- **Lleva dentro su esquema, su fecha y de dónde viene** (fuente, proceso,
  workspace, filas): quien lo usa en otra máquina lo sabe sin nada más.
- **Un cambio que rompe a quien ya lo lee no se publica**: una columna que
  desaparece o cambia de tipo detiene la publicación y deja el anterior intacto
  (se puede bajar a aviso). Añadir columnas se permite. Por la línea de comandos
  sale con 1 y el registro dice por qué.
- **Frescura**: una fuente puede avisar si su archivo tiene más de N días.
- CSV también se puede publicar, sin la garantía de esquema.

### Arreglado

- Leer un archivo que acababa de reemplazarse —un Parquet que se vuelve a
  publicar, un archivo que llega con el mismo nombre— podía fallar con «No magic
  bytes» o «Footer length»: el motor servía trozos del archivo anterior. Ya no.

## [5.10.0-alpha.3] — 2026-10-02

Tercera prueba de la 5.10.0: **lagos y buckets**. Prerelease.

- **Una fuente puede estar en la nube**: archivos Parquet, CSV o JSON en un
  bucket (S3 o compatible, Google Cloud Storage), con patrón de ruta y
  particiones *hive* (`anio=2026/`), que pasan a ser columnas.
- **O ser una tabla de un lago**: Delta, Iceberg o DuckLake. Un DuckLake se abre
  en sólo lectura.
- **Credenciales de nube con nombre**, en Settings → Credentials: cifradas con
  el llavero del sistema, y cada una sólo abre la carpeta de su fuente, así que
  dos buckets con claves distintas conviven. Los proyectos sólo anotan su nombre.
- **Explorar un lago** encuentra sus tablas; **probar la conexión** dice qué
  falla —la credencial, el permiso, la ruta, la red, una extensión que hay que
  descargar la primera vez—.
- Una dirección en la nube es la misma en todas las máquinas: se guarda con la
  fuente.
- La línea de comandos sólo se detiene por las fuentes que usa ese proceso.

## [5.10.0-alpha.2] — 2026-10-02

Segunda prueba de la 5.10.0: **el archivo que acaba de llegar** y **de dónde
salió cada dato**. Prerelease.

### El archivo que acaba de llegar

- **Una fuente puede ser una carpeta**: para el archivo que llega con un nombre
  nuevo cada vez (*Ventas Semana 39.xlsx*, *Ventas Semana 40.xlsx*…), la fuente
  lee siempre el más reciente —o todos unidos, con una columna `_archivo`—. Un
  patrón de nombre (`ventas*.xlsx`) y, si se pide, las subcarpetas.
- **Sólo cuenta lo que terminó de llegar**: un archivo cuenta cuando lleva unos
  segundos sin cambiar —una carpeta sincronizada lo escribe en varias pasadas—, y
  nunca los temporales de Office (`~$…`) ni las descargas a medias.
- **Con la aplicación abierta, se entera sola**: al llegar un archivo, la fuente
  ya lo lee y un aviso lo dice. Sin ella abierta, un proceso de Data Flow o de la
  línea de comandos elige el más reciente al empezar.
- El formulario de una fuente enseña lo que hay ahora en la carpeta y cuál se va
  a leer; el explorador y la ficha del workspace dicen qué archivo se lee.

### De dónde salió cada dato

- **Cada tabla cargada desde un archivo lo recuerda**: qué archivo (o archivos),
  con qué hoja y rango, cuándo se leyó y cuántas filas tenía. Vale para importar
  un archivo o un Excel, para Import File e Import Folder de Data Flow, y para
  `CREATE TABLE … AS SELECT … FROM fuentes."x"`. Se guarda en el comentario de la
  propia tabla: viaja con la base.
- El explorador lo dice en una línea, y **avisa si el archivo cambió —o ya no
  está— después de cargarlo**. El asistente lo recibe con el esquema.
- **Import Folder** añade la columna `_archivo`: cada fila sabe de qué archivo
  vino.

## [5.10.0-alpha.1] — 2026-10-02

Primera prueba de la 5.10.0, **los datos donde están** (plan en
`docs/dev/plan_5_10_datos_donde_estan.md`). Trae las fuentes con nombre, el
Excel tal como llega y dbt sin bloqueos. Es una prerelease: se instala aparte
de la carpeta principal y no es la versión recomendada.

> **Antes de instalarla:** sube la base de AmoxSQL (`~/.amoxsql/amoxsql.duckdb`)
> al esquema v3. La 5.9 ya no la abre: si vuelves a ella, arranca sin tus
> workspaces, tu historial ni tus claves guardadas. Reinstalar la 5.10 lo deja
> todo como estaba.

### Fuentes con nombre

- **Un archivo se define una vez y se usa por su nombre** en todas partes —el
  editor, los cuadernos, Data Flow, el asistente, la línea de comandos—:
  `SELECT * FROM fuentes."ventas-semanales"`. El dato se lee del archivo cada
  vez; nada se copia a la base del proyecto.
- Una fuente vive en un **workspace** (la ven todos sus proyectos y viaja en el
  `.amoxworkspace`) o en un **proyecto** (gana la del proyecto con el mismo
  nombre).
- **Cada máquina dice dónde está el archivo.** La definición es la misma en
  todas; la ruta de esta máquina se guarda aparte y no viaja. Un archivo dentro
  del proyecto va con ruta relativa y vale en cualquier máquina sin hacer nada.
- En el explorador de base, una sección **Sources** con sus columnas; en la
  ficha de un workspace, sus fuentes; un formulario con vista previa; y en Data
  Flow, un nodo **Source**.
- Una fuente sin ubicar dice qué hacer al consultarla; al abrir un proyecto en
  otra máquina, el aviso dice cuáles faltan; la línea de comandos sale con 3
  antes de empezar.

### El Excel tal como llega

- **Importar Excel, rehecho.** Ves la hoja tal como es, con letras y números de
  fila; un clic en la fila de los encabezados marca el rango (`A4:E`, hasta la
  primera fila vacía) y ves al momento lo que se va a leer, con sus tipos.
- **Rellenar hacia abajo** las celdas combinadas, **limpiar nombres** de
  columna, y **unir hojas** con la misma forma en una tabla con la columna
  `_hoja`.
- **Lo elegido se recuerda en el proyecto**: la próxima vez sale ya marcado, y
  Data Flow lee ese archivo igual. Las fuentes y el nodo Import File tienen las
  mismas opciones.
- Una columna vacía en la primera fila ya no rompe la lectura cuando abajo llega
  texto.
- **Lo que no es un libro dice qué es**: un `.xls` antiguo o un libro con
  contraseña, uno dañado, o un CSV con extensión `.xlsx` (que se importa como
  CSV).
- Leer un Excel ya no instala ni carga la extensión `spatial`.

### dbt sin bloqueos

- `dbt run` ya no choca con AmoxSQL: si dbt va a escribir en la base que tienes
  abierta, AmoxSQL la suelta y la vuelve a adjuntar al terminar —también si dbt
  falla o lo cancelas—, sin perder las vistas de tus cuadernos, tus fuentes ni
  tus extensiones. Mientras tanto, una consulta dice por qué espera.
- Si dbt no llega a arrancar porque su entorno falla, se dice.

### Retirado

- La dependencia que leía las hojas de un Excel: tenía fallos conocidos con
  archivos manipulados. Las hojas se leen directamente del archivo.

## [5.9.0] — 2026-10-01

**Cimientos y workspaces.** El primer tramo del camino a la 6.0 (plan en
`docs/dev/plan_v6_cimientos_y_workspaces.md`): lo que hace falta para que un
proceso corra solo, y una forma de agrupar el trabajo por cliente, equipo, marca
o producto. Reúne lo que trajeron 5.9.0-alpha.1 a beta.1; el detalle de cada
paso está en sus entradas, más abajo.

### Las claves, en el llavero del sistema

- Las claves de los proveedores de IA y de la nube se cifran con el llavero del
  sistema y se guardan en la base propia de AmoxSQL. **Desde esta versión ya no
  están en `config.json`**: al arrancar, cada copia en claro se borra en cuanto
  se comprueba que se lee bien del llavero (si alguna no se puede descifrar en
  esta máquina, se conserva y se avisa). Un aviso lo cuenta una vez.
- Settings → **Credentials** las lista; ningún valor llega nunca a la interfaz.
- Un proyecto anota en su `project.json` los *nombres* de las credenciales y las
  extensiones que usa, y al abrirlo en otra máquina dice qué falta.
- Arreglada una fuga de la 5.8: las claves de S3/GCS de Data Flow quedaban en
  claro en el historial de consultas del proyecto. Ya no se registran, y las que
  había se tachan.

### Procesos que corren solos

- **La línea de comandos:** `AmoxSQL.exe run <proceso.sqlchain> --project <carpeta>
  [--param nombre=valor]` corre un proceso de Data Flow sin abrir la aplicación —o
  se lo entrega si está abierta—, devuelve un código de salida y deja un registro.
  Con `amoxsql.cmd` y el Programador de tareas de Windows, corre a la hora que
  quieras.
- **Un flujo de archivo a archivo no toca la base del proyecto:** cada flujo dice
  dónde viven sus pasos intermedios (*Auto*, *In memory*, *Work database*,
  *Project database*). El historial de ejecuciones vive en la base de AmoxSQL.
- *Resume* también después de un fallo.

### Workspaces

- **Un proyecto se llama *project*** en toda la interfaz (hasta la 5.8 era
  *workspace*).
- **Un workspace agrupa proyectos** y vive en AmoxSQL. Tú eliges cómo llamarlos:
  *Clients*, *Teams*, *Brands*, *Products* o *Workspaces*. El enlace viaja en el
  `project.json` de cada carpeta.
- **Su contexto** —reglas para el asistente, métricas, glosario, ejemplos,
  skills— vale para todos sus proyectos.
- **Su política de IA** —sólo modelos locales, o qué ve un modelo en la nube:
  sólo el esquema, unas filas de muestra o todo— se aplica en el servidor antes
  de mandar nada.
- **Su marca** —color, paleta, logo— la heredan los decks y gráficos nuevos.
- **La bienvenida no cambia**: gana un botón con tu palabra que lleva a la vista
  de workspaces —lo que corrió, una tarjeta por workspace, estado y entrega de
  cada proyecto, los sueltos y los archivados—.
- **Un workspace se comparte** como archivo `.amoxworkspace`, sin ningún valor de
  credenciales.

### Arreglado

- El chat agéntico con modelos de Anthropic fallaba siempre desde el paso al
  SDK 6.
- Ninguna métrica ni join de `context/` llegaba al asistente.
- A Settings → Credentials le faltaba el título.

### Para volver a la 5.8

La 5.8 sigue abriendo los proyectos, pero ya no encuentra las claves en
`config.json`: habría que volver a escribirlas en ella. Lo demás que añade la 5.9
—la base de AmoxSQL, `project.json`, la clave `config` de un `.sqlchain`— lo
ignora sin romperse.

---

## [5.9.0-beta.1] — 2026-10-01

Primera beta de la 5.9.0: con ella está todo lo que trae la versión. Desde aquí,
sólo arreglos. Prerelease: se instala aparte y no es la versión recomendada.

### La vista de workspaces

- **La bienvenida no cambia.** Cuando tienes algún workspace, la cabecera de los
  proyectos recientes gana un botón con tu palabra —por ejemplo *Clients 4*— que
  lleva a una pantalla aparte, con *Welcome* para volver.
- En ella: lo último que corrió (desde la interfaz o la línea de comandos) con su
  workspace; una tarjeta por workspace con sus proyectos por estado, la próxima
  entrega y su política de IA; los proyectos sin workspace, que se enlazan sin
  abrirlos; los archivados; y un buscador por nombre y carpeta en todos los
  proyectos.
- **Estado y fecha de entrega** de cada proyecto (*In progress*, *In review*,
  *Delivered*, *Paused*), en la ficha del workspace. Se guardan en el
  `project.json` de la carpeta: viajan con ella.

### Compartir un workspace

- **Export** guarda un archivo `.amoxworkspace`: sus datos, su política de IA,
  su marca, sus archivos de contexto y los *nombres* de las credenciales que
  usan sus proyectos —nunca sus valores—.
- **Import…** lo trae con el mismo id, así que las carpetas enlazadas en otra
  máquina lo reconocen. Si ya existe, lo nuevo se añade y tú eliges qué
  archivos distintos reemplazar; o se importa aparte.

---

## [5.9.0-alpha.3] — 2026-10-01

Tercera prueba de la 5.9.0: lo que un workspace aporta a sus proyectos.
Prerelease: se instala aparte y no es la versión recomendada.

### El contexto de un workspace vale para todos sus proyectos

- Reglas para el asistente, métricas, joins, glosario, ejemplos y skills se
  escriben una vez en el workspace —Settings, botón de contexto— y valen para
  todos sus proyectos, aunque no haya ninguno abierto. Cada proyecto puede
  sobrescribir una métrica o un skill usando el mismo nombre; reglas y
  glosario se suman, cada uno bajo su título.
- **Share** sube una métrica del proyecto abierto a su workspace.

### La política de IA del workspace

- Un workspace puede decir **sólo modelos locales**, o qué ve un modelo en la
  nube: **sólo el esquema** (nombres, tipos y recuentos; ningún valor de una
  fila), **unas filas de muestra** o **todo**. AmoxSQL la aplica en el
  servidor, antes de mandar nada: también a los resultados de las
  herramientas y a lo que haya en la conversación. Con un modelo local no se
  limita nada.
- El asistente, Deep Dive y la barra de título enseñan la política que rige.
- El paso de IA de Data Flow no manda filas a la nube si la política no lo
  permite.

### La marca del workspace

- Color, paleta y logo. Un deck nuevo de un proyecto enlazado nace con el
  acento más cercano y el logo en la portada; un gráfico nuevo, con la paleta
  de la marca. Lo que ya existe no cambia.

### Arreglado

- **El chat agéntico con modelos de Anthropic fallaba siempre** desde el paso
  al SDK 6: el prompt de sistema iba en un formato que el SDK rechaza.
- **Ninguna métrica ni join de `context/` llegaba al asistente**, ni siquiera
  los de la plantilla: el lector no reconocía el valor de `sql:` ni de `on:`.

---

## [5.9.0-alpha.2] — 2026-10-01

Segunda prueba de la 5.9.0. Empieza la **familia B**: agrupar proyectos.
Prerelease: se instala aparte y no es la versión recomendada.

### Un proyecto es un *project*

- Hasta la 5.8 la interfaz llamaba *workspace* a la carpeta que abrías. Ahora se
  llama **project** en todas partes: *Recent Projects*, *Close Project*, *Open a
  project*, la sección *Project* de Settings, el asistente de carpetas, la
  galería. Nada se movió en disco.

### Workspaces

- **Un workspace agrupa proyectos** —de un cliente, un equipo, una marca, un
  producto—. Vive en AmoxSQL, no en una carpeta, y las carpetas se le enlazan.
  El enlace se guarda en el `project.json` de la carpeta (id y nombre, nada
  más), así que viaja con ella: en otra máquina, AmoxSQL ofrece crear el
  workspace con el mismo id. Si la carpeta se mueve, se reconoce igual.
- **La palabra la eliges tú**: la primera vez que abres la 5.9 eliges cómo los
  llamas —*Clients*, *Teams*, *Brands*, *Products* o *Workspaces*— y esa
  palabra es la que verás en toda la aplicación y la que usa el asistente de
  IA. Se cambia en Settings.
- Al abrir una carpeta sin enlace, si ya tienes algún workspace, se pregunta a
  cuál pertenece (con *Leave unlinked* y *Don't ask again*). Si no usas
  workspaces, no se pregunta nada.
- Settings tiene una sección con tu palabra para crear, editar (nombre,
  etiqueta, color), archivar y recuperar.
- La barra de título enseña el workspace delante del proyecto, y desde su menú
  se enlaza o se cambia.

### Arreglado

- A Settings → Credentials le faltaba el título.

---

## [5.9.0-alpha.1] — 2026-10-01

Primera prueba de la 5.9.0, que trae los cimientos de la 6.0 (plan en
`docs/dev/plan_v6_cimientos_y_workspaces.md`). Esta alfa cierra la **familia A**:
lo que hace falta para que un proceso corra solo. Es una prerelease: se instala
aparte de la carpeta principal y no es la versión recomendada.

### La base de AmoxSQL

- AmoxSQL tiene ahora su propia base, en `~/.amoxsql/amoxsql.duckdb`, para lo que
  es de todos los proyectos: proyectos, credenciales, ejecuciones. La crea sola
  la primera vez, con migraciones versionadas; si la abre una versión más vieja
  que la que la creó, se niega y no toca nada. Los proyectos recientes se copian
  a ella una vez.

### El llavero

- **Las claves ya no se guardan en claro.** Las de los proveedores de IA y las de
  la nube se cifran con el llavero del sistema y se guardan cifradas en la base
  de AmoxSQL. Settings ya no recibe ninguna clave: donde hay una guardada lo
  dice, y si escribes otra la reemplaza. En esta alfa `config.json` conserva su
  copia en claro, para poder volver a la 5.8; se borrará en la 5.9.0, tras
  comprobar que cada una se lee del llavero.
- **Settings → Credentials**: qué credenciales hay, cuándo se usaron por última
  vez, y borrarlas.
- **Un proyecto dice lo que necesita.** `project.json` anota los *nombres* de las
  credenciales y las extensiones que usa —nunca un valor—, y al abrirlo en otra
  máquina un aviso dice qué falta.
- **Arreglado una fuga de la 5.8**: Data Flow fijaba las claves de S3/GCS con una
  sentencia que quedaba en el historial de consultas del proyecto, en claro. Ya
  no se registra ninguna sentencia que lleve un secreto, y las que ya estaban en
  el historial se tachan al abrir el proyecto.
- Exportar a GCS dejaba S3 apuntando a Google para el resto de la sesión. Ahora
  cada nube usa su propio secreto con nombre, temporal.

### Procesos aislados

- **Un flujo de archivo a archivo ya no escribe en la base del proyecto.** Cada
  flujo de Data Flow dice dónde viven sus pasos intermedios —la etiqueta nueva de
  la barra inferior—: *Auto* (la de los flujos nuevos), *In memory*, *Work
  database* (un archivo propio en `.amoxsql/trabajo/`) o *Project database*
  (como hasta ahora, y donde se quedan los flujos guardados antes de la 5.9).
- El historial de Data Flow pasa a la base de AmoxSQL. El que la 5.8 dejó en el
  proyecto se sigue viendo, marcado *before 5.9*.
- **Resume** también después de un fallo, no sólo en un checkpoint.

### La línea de comandos

- **`AmoxSQL.exe run <proceso.sqlchain> --project <carpeta> [--param nombre=valor]`**
  corre un proceso sin abrir la aplicación —o se lo entrega si ya está abierta—,
  devuelve un código de salida y deja un registro por ejecución en
  `~/.amoxsql/registros/`. Con `amoxsql.cmd`, que se instala en la carpeta
  `resources`, la consola espera y muestra el resultado. La documentación explica
  cómo programarlo con el Programador de tareas de Windows.

---

## [5.8.1] — 2026-09-30

### Arreglado

- **Una viñeta ya no es una tarea.** En la vista previa de markdown, toda viñeta
  (`- texto`) salía con una casilla, y además marcable: al hacer clic escribía `[x]` en el
  documento. Ahora sólo llevan casilla los puntos que la tienen en el texto, `- [ ]` y
  `- [x]`. El panel de tareas ya contaba bien; el fallo era sólo de la vista previa.

Es la última versión de la línea 5.8. La siguiente es la 5.9.0: cimientos y workspaces
(ver `docs/dev/plan_v6_cimientos_y_workspaces.md`).

---

## [5.8.0] — 2026-09-17

### Los temas oscuros, reordenados

Diez temas eran demasiados para el sitio que ocupaban: dos de ellos no hacían
nada que otro no hiciera mejor. El mapa que se generó para decidirlo
(`docs/dev/mapa_temas.html`, que se escribe leyendo el CSS) lo dejó ver de
golpe, y con él se retiran dos, entran dos y el selector pasa a contar algo.

- **Fuera Onyx.** Se llamaba «true black» y no lo era: 0,003 de croma y a 0,009
  de Obsidian en claridad, o sea un gris a medio camino entre dos temas que ya
  hacían mejor su trabajo. Quien lo tuviera puesto pasa a Deep Dark.
- **Fuera Ayu Dark.** Caía a 0,014 de Amox Dark y 0,044 de Obsidian —los tres en
  el mismo azul tinta—. Quien lo tuviera puesto pasa a Amox Dark, que es el azul
  vecino por superficie, que es lo que se ve.
- **Entra Deep Dark**, que sí es negro: croma 0,000 y un recorrido de claridad de
  0,075, el más apretado de la casa detrás de Obsidian. A esa profundidad el
  relleno ya casi no separa, así que la estructura la llevan los filetes y el
  borde sutil está calibrado aparte.
- **Entra Ember**, el primero donde el calor vive en la **sintaxis** y no en el
  fondo. Los otros ocho oscuros pintan el código en azules, violetas y verdes;
  aquí el esqueleto del SQL es coral sobre un gris frío inclinado a 285°.
- **El selector pasa a columnas.** Las tres primeras son parejas —la misma
  paleta en oscuro arriba y en claro abajo—, que es como se elige de verdad:
  nadie compara Amox Light contra Nord, compara Amox contra Sterling. Las dos
  últimas son los temas con carácter propio, de más oscuro a más claro.

Las migraciones se aplican **al leer**, así que también arreglan un perfil
copiado de otra máquina o de una versión anterior.

### Interno

- `scripts/genMapaDeTemas.cjs` genera `docs/dev/mapa_temas.html` leyendo el CSS:
  dos reglas —claridad y croma— con las familias agrupadas por croma y luego por
  tono. Es lo que permitió medir que dos temas sobraban y que un tercer candidato
  chocaba con Nord antes de escribir una sola línea.

---

## [5.7.0] — 2026-09-16

### El cuaderno, reconstruido alrededor de una idea que ya era verdad

**La sesión es el dataframe.** Una vista temporal sobrevive de una consulta a la
siguiente —eso ya pasaba— y la interfaz nunca lo contaba. Ahora sí: se escribe la
consulta, la celda le pone nombre, y la de abajo escribe `FROM ese_nombre`.
**Nadie escribe un `CREATE`.** El comentario de cabecera se convierte en la
descripción de la vista y se guarda en el motor, no sólo en el documento.

- **El cuaderno sabe qué celda lee a cuál**, esté donde esté en el documento: la
  dependencia sale de los nombres, no del orden de la pantalla. «Actualizar»
  ejecuta lo que no está al día en orden de dependencia, y dice cuántas y en qué
  orden antes de empezar. Lo que escribe en disco se aparta y se dice: repetir un
  `INSERT` duplica filas.
- **La barra derecha no describe el documento, describe el motor.** El índice
  sale de los encabezados; las vistas salen de preguntarle al motor qué existe de
  verdad. Reabrir mañana deja el documento intacto y la sesión vacía, y eso antes
  se descubría al fallar una celda de en medio.
- **Modo lectura.** El cuaderno sin el SQL, sin mandos y sin el panel de
  construcción de gráficos: queda el texto y la figura. No es exportar — se
  deshace de un clic. Una figura toma el alto que pide su proporción y una tabla
  el que piden sus filas.
- **Visualmente**, celdas de alto fijo, los mandos en un canalón izquierdo que
  aparece al acercarse, y la prosa sin caja.
- **Formato**: `.sqlnb` pasa a ser markdown con front matter —legible y
  diffeable— y sigue leyendo el JSON v3.0, el v2.0 y los marcadores antiguos.

### Un archivo es un archivo

- **Abrir lo que no es de nadie.** Un `.log`, un `.yml`, un `.txt` se abren como
  texto en vez de rebotar, y el producto recuerda cómo quieres abrir cada tipo.
- **El disco se vigila.** Si algo cambia fuera de AmoxSQL se avisa, y si hay
  cambios sin guardar se pregunta antes de escribir, con tres salidas: guardar
  aparte, sobrescribir o descartar.
- **El editor de código viaja dentro** del instalable en vez de descargarse de
  internet: arranca sin red y no depende de un CDN.

### La interfaz, en un solo idioma

**360 cadenas** pasan al inglés — el cuaderno, el editor de documentos, el Studio
de Report Flow, AmoxDiagram, la lista de atajos, los diálogos y las dos Skills
descargables. No se tocan las claves de formato de los archivos, que son de quien
los escribió.

### Rendimiento

- **Recorrer un cuaderno de dieciséis celdas**: el bloqueo del hilo principal baja
  de 2.073 ms a 206 ms, y deja de repetirse en cada pasada. Las celdas se montan
  una vez y en huecos de inactividad, y los paneles que nadie mira ya no se
  montan.
- **Plegar la barra lateral** con un cuaderno abierto costaba 132 ms *cada vez*
  —ocho fotogramas— porque un `memo` no podía cortar. Ahora, 0.

### Arreglado

- «Materializar» dejaba la celda rota hasta cerrar el proyecto, y `DROP … IF
  EXISTS` resultó no perdonar el desajuste de tipo.
- «Actualizar» se apagaba con el cuaderno entero sin ejecutar al reabrir el
  archivo, y se paraba al primer fallo sin decir dónde.
- Mover dos celdas les intercambiaba el gráfico: el estado visual se guarda por
  nombre, no por posición.
- El aviso de nombre tapado se repetía en cada pasada.

---

## [5.6.0] — 2026-09-15

### AmoxDiagram — un editor visual de diagramas

Un editor con su propia pestaña y su propio archivo, igual que el de documentos.
Se dibuja uno desde cero, o se abre el que ya vive dentro de un `.md` y se
devuelve a su sitio **sin tocar el resto del documento**.

La decisión que ordena todo lo demás: **la geometría no la ponemos nosotros.**
Mermaid calcula las posiciones para dibujar y las publica en el SVG que
devuelve, así que en vez de traerse una librería de disposición y colocar las
cajas a nuestra manera, se le pregunta a quien va a dibujar el diagrama de
verdad. El efecto secundario es el que importa: **el editor enseña exactamente
lo que el documento va a renderizar.** No es que el problema de los dos dibujos
se resuelva; es que deja de existir.

La segunda: **tres niveles de comprensión, no dos.** *Entiendo* (lo edito),
*conservo* (lo dejo literal donde estaba) y *no abro*. El nivel de en medio es
el que permite abrir diagramas reales sin destruir lo que no sabemos leer — un
`click`, un `classDef` raro, un comentario salen por donde entraron.

- **Su formato.** `.amoxdiagram` es front-matter más un bloque de mermaid:
  legible, diffeable y editable a mano. El serializador es **estable** — son
  archivos versionados, y un guardado que reordena líneas convierte cada commit
  en ruido.
- **La vuelta al documento.** Si el diagrama vino de un `.md`, el botón lo dice:
  *Guardar en arquitectura.md*. Se reescribe sólo ese bloque. Si alguien tocó el
  documento mientras editabas, **se avisa antes de escribir** y hay tres salidas:
  cancelar, guardar aparte como archivo propio, o sobrescribir. Todo lo demás en
  este editor se deshace; esto no.
- **Zonas y capas**, que son las dos cosas que convierten un montón de cajas en
  una arquitectura. Una zona agrupa en un recuadro; una capa es un color, y sale
  del `classDef` del propio diagrama y no de una paleta nuestra — así la caja se
  ve en el editor igual que se verá en el documento.
- **Catorce formas**, nombradas por su significado y no por su sintaxis. Y **la
  paleta aprende**: mermaid dibuja bastantes más con nombre propio, y meterlas
  todas la convertiría en un catálogo, así que la base es corta y cada uno se
  queda con las que usa. Si el diagrama trae una desconocida, el editor ofrece
  guardarla — le pregunta a mermaid cómo la dibuja y guarda su contorno.
- **Exportar a SVG y PNG** pidiéndoselos a mermaid, no haciendo una captura del
  lienzo. El SVG para imprimir o ampliar; el PNG para pegarlo en una
  presentación.
- **La salida digna.** Si el bloque no se entiende, el botón no aparece y todo
  se comporta como antes: silencio, no error. Salvo cuando es un flowchart que
  casi entendemos — ahí un aviso discreto que dice **qué línea** no se supo leer.

Antes de escribir una sola línea se plantearon cuarenta preguntas de usabilidad
desde la silla del ingeniero de datos (`docs/dev/auditoria_editor_mermaid.md`), y
una de ellas tumbó una decisión del plan original. El plan es también la
bitácora: cada desvío está escrito en `docs/dev/plan_editor_mermaid.md`.
Documentación de usuario en `docs/es|en/editor/amoxdiagram.md`.

---

## [5.5.0] — 2026-09-15

### El Studio de Report Flow, rediseñado

El deck se podía construir, pero había que saber cómo. Al usarlo de verdad el
problema salió entero: **no se veía dónde se podía escribir.** El lienzo pintaba
una lámina terminada, sin decir qué partes de ella eran editables ni cómo se
llegaba a cada una; el único camino fiable era abrir el markdown completo —
doscientas sesenta líneas para cambiar un título— y buscar a mano la lámina que
tocaba.

El rediseño sale de una auditoría de cincuenta preguntas de usabilidad
(`docs/dev/auditoria_studio_deck.md`) y de un criterio que las ordena: **el
Studio enseña los huecos de la lámina y pone cada control junto al hueco que
toca.**

- **Las regiones se ven.** Cada disposición declara sus huecos —antetítulo,
  afirmación, detalle, figura, columnas— y el lienzo los dibuja en reposo con un
  filete de puntos y su nombre en versalitas. Se pincha para seleccionar,
  <kbd>Tab</kbd> pasa a la siguiente, <kbd>Intro</kbd> entra a editar y
  <kbd>Esc</kbd> sale. <kbd>Ctrl</kbd>+<kbd>.</kbd> apaga el andamiaje sin salir
  de Design, para ver la lámina como se verá.
- **El aviso de desborde señala la región**, no la lámina entera. Saber que algo
  sobra 124 px no sirve de nada si hay cuatro cajas donde puede sobrar.
- **Un inspector a la derecha** que refleja lo que está seleccionado y no tiene
  pestañas: lámina, región de texto o figura. En estado lámina trae la galería de
  las dieciséis disposiciones, el tono y los campos del pie; al cambiar de
  disposición, **avisa de qué se queda huérfano antes de aplicar** — una retícula
  sostiene cuatro figuras y un hallazgo sólo una.
- **La marca del deck, por fin con interfaz.** Título, hilo de sección, autor,
  periodo, fecha de corte, fuente, acento, paleta de figuras y tono. Antes era
  front-matter a mano. La escritura es **línea a línea**: los comentarios, el
  orden y el entrecomillado del archivo sobreviven byte a byte.
- **Comprobación de contraste antes de aplicar un acento.** No se estima: se
  monta una sonda dentro de la propia lámina, se lee el color que el navegador
  resuelve de verdad —que cambia con el tema, con el modo y con el tono de la
  lámina— y se mide contra el lienzo real. El piso es 4,5:1, el mismo que usa la
  aplicación para sus propios acentos.
- **Mandos para escribir dentro de la región:** negrita, cursiva, código,
  enlace, lista y conclusión, todos alternan —vuelven a pulsarse para quitar—, y
  un menú de inserción con <kbd>/</kbd> filtrado a lo que cabe en una lámina.
- **Formularios para los cinco bloques de dato** (`kpis`, `metric`, `steps`,
  `actions`, `rank`), con las reglas del contrato visual dichas en el propio
  formulario: más de cinco KPI no caben, una acción sin responsable no es una
  acción, dos pasos activos a la vez no son un plan. El YAML sigue editándose a
  mano si se prefiere; el formulario es un camino más, no el único.
- **El crudo, de la lámina activa** (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>E</kbd>),
  al lado del lienzo. Nueve líneas en vez de doscientas sesenta, con una leyenda
  que explica las directivas que hay **en esa lámina** y los errores de YAML
  señalados en su línea.
- **Deshacer y rehacer en todo el Studio** (<kbd>Ctrl</kbd>+<kbd>Z</kbd> /
  <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>), que no existía: cambiar una
  disposición por error o borrar una figura no tenía vuelta atrás. Mientras se
  teclea manda el deshacer nativo del cuadro de texto, que es el que espera quien
  está escribiendo.
- **Duplicar lámina** (<kbd>Ctrl</kbd>+<kbd>D</kbd>), también desde el esquema.

El plan completo, con lo que quedó pendiente y por qué, está en
`docs/dev/plan_studio_deck.md`.

### Las etiquetas del treemap ya se leen

Tres cosas distintas encima de la misma etiqueta, y las tres se veían como «esa
letra está rara»:

- **El trazo del gráfico se heredaba al texto.** El `stroke` del treemap dibuja
  el filete entre baldosas, pero en SVG lo heredan los textos hijos: cada letra
  salía contorneada con el color de su propio fondo. A 11 px eso emborrona el
  glifo.
- **Había una etiqueta de más.** El motor pinta el contenido una vez por baldosa
  **y una vez por el conjunto**; esa llamada llega sin nombre y con el total, y
  se dibujaba en blanco justo encima de la primera baldosa. Dos textos
  superpuestos.
- **La tinta se elegía con la fórmula equivocada.** El cálculo decía ser WCAG y
  era YIQ —brillo de televisión analógica, sin linearizar gamma— con un umbral
  encima. De los ocho colores de la paleta editorial fallaba en tres, y eran
  exactamente los tres que no se leían: sobre `#25A08D`, `#D45AC7` y `#5A83D7`
  elegía blanco (3,2:1 · 3,5:1 · 3,7:1) teniendo la tinta oscura a 5,3:1 · 4,9:1
  · 4,6:1.

Ahora se miden las dos tintas y gana la que más contrasta, sin umbral que
afinar. El cálculo vive en un solo sitio, compartido con el deck y con el mapa
de calor —que usaba una tercera copia, con su propio umbral, sobre celdas
interpoladas.

### Correcciones

- **La barra del Studio dejó de tomar prestado su estilo** del editor de
  markdown. Al rediseñarse aquél en la v5.4.0 desaparecieron dos clases que esta
  barra usaba sin declararlas: los controles pasaron a medir 955 px dentro de una
  banda de 735, y **Guardar quedaba fuera de la pantalla**. Los estilos son ahora
  suyos.
- **El diseñador ignoraba la paleta del deck** al pintar la figura: usaba la
  guardada en el `.amoxvis` mientras Review y el pase usaban la del deck, así que
  la misma lámina salía de dos colores según dónde se mirara.
- **La aplicación se congelaba al editar una lámina con figura.** Tres causas
  encadenadas: componentes definidos dentro del render, que se desmontan y
  vuelven a montar en cada pasada; una medición que publicaba un objeto nuevo
  aunque el valor no cambiara; y las variables de una figura comparadas por
  identidad y no por valor. Entre las tres cerraban un ciclo de repintado que
  llegó a disparar dos mil seiscientas peticiones.
- **El cuadro de escritura dejó de salir de dos renglones.** Al envolverlo en un
  contenedor de altura automática, su `min-height: 100%` se quedó sin nada
  contra lo que resolver. Y **la barra de láminas dejó de amontonarse**: un botón
  con texto estaba heredando el ancho fijo de 30 px de los botones de icono.

---

## [5.4.0] — 2026-09-13

### El editor de documentos, en tres columnas

El editor de markdown funcionaba, pero pesaba: antes de escribir una palabra
había veintiún controles del mismo tamaño pidiendo atención, una tira de
metadatos peleando por la misma banda horizontal y la estructura del documento
metida en una tarjeta que flotaba encima del texto. No estaban mal colocados;
es que no había jerarquía que colocar, porque negrita, ancho de columna y dueño
del documento vivían en la misma fila.

Un criterio ordena el rediseño: **cada control vive donde vive lo que toca.**

- **Se va la barra de formato.** Negrita, cursiva, tachado, código y enlace solo
  tienen sentido con algo seleccionado; el resto del tiempo son ruido. Viven en
  la isla que aparece sobre la selección y se va con ella.
- **Los bloques se insertan en el cursor.** El catálogo de 30 entradas responde
  a <kbd>/</kbd> y a una manija nueva en el margen de la línea, que abre el
  mismo menú y lista además las cadenas del proyecto para generar su diagrama.
  Con eso desaparecen el selector de bloque, el botón de tabla y el menú
  «Insertar».
- **Arriba solo queda la sesión:** qué archivo, si está guardado, cómo lo miro y
  el asistente. *Guardar* deja de ser un botón permanente y pasa a ser un estado
  que se vuelve accionable cuando hay algo que guardar; el hueco se reserva para
  que la barra no baile al cambiar.
- **La estructura deja de ser una tarjeta y pasa a ser el margen:** sin fondo,
  sin borde, sin esquinas, con el progreso de cada sección como una barra de
  2 px en vez de una insignia. Se pliega entera — nada de dejar una tira de
  iconos.
- **La columna derecha reúne lo que estaba repartido en tres sitios:** dueño,
  estado y vigencia; las tareas del documento con una pestaña para las de todo
  el proyecto; los enlaces, distinguiendo los que salen de los que entran —la
  pregunta real es a quién rompes si tocas esto—; y las acciones con nombre, no
  iconos mudos. Lo que no tiene contenido no se dibuja.
- **Al escribir, el lienzo pierde el andamiaje:** sin números de línea, sin
  resaltado de línea activa y sin guías de sangría, con medida de lectura fija.
  En vista dividida se conservan, porque ahí sí estás mirando el markdown como
  código.

De veintiún controles permanentes a cinco, y de 64 px de cromo horizontal a 38.

### Lo que se nota al usarlo

- **Las dos mitades van juntas.** En vista dividida el desplazamiento está
  sincronizado, y alineado por contenido en vez de por porcentaje: cada bloque
  de la vista previa sabe de qué línea sale. Una regla de tres sobre la altura
  total parece equivalente y no lo es —un diagrama alto o un bloque de código
  largo ocupan cosas muy distintas a cada lado— y el texto acabaría desfasado
  justo cuando más falta hace que cuadre.
- **El front-matter ya no se lee como un párrafo de YAML.** Es metadato: lo
  enseña la columna derecha con sus fichas.
- **Las columnas laterales se leen.** Estaban en los peldaños más bajos de la
  escala tipográfica; ahora las filas van al mismo tamaño que el árbol de
  archivos.
- **Plegar la barra lateral ya no da tirones.** El contenedor de paneles medía
  su ancho en cada fotograma y avisaba a toda la aplicación, que se redibujaba
  entera durante la animación. Ese ancho solo lo consume la vista dividida, así
  que ahora solo se mide ahí. Medido: los fotogramas largos por plegado pasan de
  cuatro o cinco a uno, con un markdown o con una consulta delante.

### Búsqueda por proyecto

- **Buscar en todos los archivos del proyecto**, desde el panel lateral o desde
  el propio documento. Recorre el código fuente —`.sql`, `.sqlnb`, `.sqlchain`,
  `.amoxvis`, `.amoxdeck`, `.md`— y deja fuera los archivos de datos: un volcado
  de filas se come todos los resultados sin aportar ninguno. Los de texto plano
  se pueden activar aparte cuando hagan falta.
- Respeta el `.gitignore` del proyecto, salta lo binario y corta por tamaño, con
  un tope de resultados por archivo para que uno solo no monopolice la lista.

### Documentos que no mienten

- **Cabecera de vigencia:** dueño, estado, etiquetas y fecha de revisión, como
  fichas en vez de YAML a mano. El aviso de «revisado hace ocho meses» es
  deliberadamente incómodo, y marcarlo pone la fecha de hoy de un clic.
- **Tareas del proyecto:** las casillas de todos los documentos, con responsable
  (`@alguien`) y vencimiento (`vence AAAA-MM-DD`), agrupadas por archivo.
  Marcarlas escribe en el documento, nunca directamente en el disco.
- **Diagramas desde una cadena:** el menú de insertar lista los `.sqlchain` del
  proyecto y genera su diagrama, con forma según el tipo de nodo. Se genera una
  vez y a partir de ahí es markdown editable.
- **Cambios por sección:** cuánto ha cambiado cada parte del documento desde el
  último commit. Solo con el documento guardado — el diff habla del archivo en
  disco y el panel del documento en memoria, así que con cambios pendientes los
  números mentirían.
- **Enlaces entre artefactos:** `@` completa archivos del proyecto y tablas de
  la base, y el documento sabe quién le enlaza a él.

### Exportación

- **PDF de verdad,** por el motor de impresión de Chromium en vez de una captura
  rasterizada: texto seleccionable y buscable, enlaces vivos y saltos de página
  que no parten títulos ni tablas. Sale siempre en claro, porque un PDF oscuro
  es ilegible impreso. Si estás escribiendo, la vista previa se monta sola para
  exportar y se vuelve a dejar como estaba.

### Corregido

- El editor de markdown nunca recibía la ruta del archivo abierto. Eso tenía
  apagados sin hacer ruido los cambios de Git por sección, los enlaces entrantes,
  el nombre del archivo en el PDF exportado y el resaltado del documento actual
  en la lista de pendientes.
- Insertar cualquier cosa con el documento recién abierto partía el front-matter
  en dos y dejaba de ser YAML válido.
- «Ancho completo» solo afectaba a la lectura, así que el editor se veía siempre
  centrado.

---

## [5.3.0] — 2026-09-11

### Report Flow: el pase

Report Flow sabía construir una presentación y exportarla, pero no **darla**. La vista
que enseñaba todas las láminas a la vez se llamaba «Present» y no presentaba nada: servía
para revisar. Ahora presentar es una cosa aparte.

- **Botón `Present` en la barra del Studio.** Una lámina cada vez, a pantalla completa, y
  el teclado como mando: avance y retroceso, primera y última, salto tecleando el número,
  vista general en rejilla, notas del orador, pantalla en negro, cronómetro y una lista de
  atajos dentro del propio pase. El desplegable arranca desde el principio o desde la
  lámina que tengas abierta.
- **La vista de revisión pasa a llamarse «Review»,** que es lo que siempre hizo. La
  preferencia guardada de quien ya la usaba sigue valiendo.
- **El `Esc` tiene dos tiempos:** el primero abandona la pantalla completa y el segundo
  cierra el pase. Salir de las dos cosas de un golpe es justo lo que nadie quiere delante
  de una sala.
- **Se montan tres láminas, no una ni todas.** Cada figura ejecuta su consulta al montarse:
  todas es el bloqueo conocido con N gráficos, y sólo la actual enseña «Loading…» en cada
  avance. Con la anterior y la siguiente montadas, la que viene llega dibujada.
- La lámina se dimensiona con unidades de contenedor —el 16:9 más grande que cabe,
  resuelto por el navegador— y no midiendo con `ResizeObserver`. Medido: 1244 × 699,8 a
  1280 × 760, y 908,8 × 511,2 con las notas abiertas; misma razón, y la escala de diseño
  sigue dando 72 u de margen y 40 u de título en ambos casos.

### Sterling Deep se repinta

El tema pasa del gris azulado al violeta hondo, con acento lima. La escalera entera se
rederiva desde el lienzo conservando los mismos saltos de luminosidad: cambiar sólo el
fondo dejaba los paneles con el matiz anterior y el tema se partía en dos familias de
color. De paso los escalones ganan — el salto de lienzo a panel pasa de 1,025 a 1,048.

Contraste del texto 15,41 / 7,40 / 5,00 contra pisos de 10 / 5,5 / 3; los bordes conservan
exactamente sus 1,13 / 1,24 / 1,56; el acento rinde 13,97 sobre el lienzo.

### Corregido

- **Los iconos estaban aplastados, no eran finos.** Un `<svg>` dentro de un contenedor flex
  es un item más y encoge cuando falta sitio — y a diferencia del texto, encogerlo no lo
  reordena: lo deforma. Medido sobre la interfaz en marcha, **15 de los 148 iconos montados
  salían deformados**: el de enviar del compositor de IA a 8 px de ancho por 18 de alto (un
  44 %), el asa del panel de IA de 10 a 6, los doce de la barra de actividad de 20 a 19. A
  ojo eso no se lee como «aplastado», se lee como «pequeño», que es exactamente como se
  reportó. Un icono ya no encoge nunca.
- **El trazo de los iconos pequeños.** Lucide está dibujado a 24 px con trazo de 2, y el
  trazo se escala con el icono: a 12 px queda en 1 px justo y a 10 px en 0,83 — por debajo
  del píxel, que el navegador resuelve con un gris claro en vez de una línea. Unos 860 de
  los 1.106 iconos de la aplicación viven entre 10 y 14 px. Se compensa con una rampa que
  extiende a todos los tamaños el criterio que ya estaba elegido a mano en la casa (1,5 px
  en pantalla), sin tocar los que alguien había ajustado a propósito ni los de 18 px para
  arriba, donde el trazo de fábrica ya es el correcto.

---

## [5.2.1] — 2026-09-09

### Corregido

Tres fallos del gráfico visto **desde un editor de consultas** — el camino que nunca se
había recorrido de principio a fin, porque siempre se abría desde un `.amoxvis` ya
guardado.

- **La figura se abría recortada.** Una figura 4:3 mide 827 × 620 en su tamaño natural y
  el panel de resultados ronda los 570 de alto: no cabía, el hueco la recortaba, y lo que
  se veía era un gráfico sin bordes y aparentemente ampliado — con el control marcando
  100 %, que además era verdad. Ahora el zoom pedido se acota a lo que cabe, y sólo hacia
  abajo: por encima del tamaño natural no se agranda nunca, y si pides menos se respeta.
  Lo pedido y lo dibujado son el mismo número, así que el control no puede mentir.
- **El PNG salía con un rectángulo opaco alrededor.** El exportador rellenaba la imagen
  entera con el color del tema y dibujaba la tarjeta encima, así que al pegarla en una
  presentación aparecía un cuadrado de fondo con la tarjeta flotando dentro. Ahora lo que
  rodea a la tarjeta es transparente y se pega con sus esquinas redondeadas.
- **La descarga cortaba las etiquetas del eje X.** Tras cambiar el tamaño de la tarjeta se
  esperaban 120 ms fijos, y en ese momento el trabajo no ha terminado: la escala del texto
  se recalcula y el gráfico vuelve a repartir sus márgenes. La captura caía entre medias.
  Ahora se espera hasta que dos fotogramas seguidos midan lo mismo.

---

## [5.2.0] — 2026-09-08

### Report Flow: la diapositiva

Report Flow ya tenía lo difícil de un formato — markdown como fuente única, gráficos vivos
que se refrescan, export a PowerPoint nativo. Lo que no tenía era **la lámina**: era un
preview de markdown con relleno, con el título heredando el filete de un documento, sin
antetítulo, sin pie, sin métricas, sin número, y el gráfico entrando con su tarjeta puesta
dentro de otra tarjeta.

Esta versión la construye entera, siguiendo el contrato visual de
`docs/dev/sistema_deck.html`.

#### El lienzo

- **1600 × 900 unidades, 16:9 fijo.** Cada medida del CSS se lee igual que la
  especificación. El lienzo deja de ser configurable: sostener un segundo formato obligaría
  a duplicar todas las reglas de reparto.
- **Una lámina es una página.** Deja de haber scroll dentro de una diapositiva: si el
  contenido no cabe, no cabe, y el Studio lo avisa. Con scroll el problema se escondía en
  pantalla para reventar en el PDF.

#### La lámina

- **Antetítulo** heredado del deck (`section:`) y sobreescribible lámina a lámina.
- **El título es la afirmación**, con escala propia. Una lámina se lee a tres metros; un
  documento, a medio.
- **Pie de procedencia**: fuente, consulta, filas devueltas, variables activas como chips,
  fecha de refresco y número. Todo derivado, nunca tecleado — un pie que se pueda escribir
  a mano es un pie en el que no se puede confiar. Se elige qué campos aparecen, por deck o
  por lámina. Si el resultado venía truncado, lo dice; si hace más de una semana del último
  refresco, la fecha se marca en ámbar.
- **Quince tipos de lámina** agrupados por familia, de la portada al cierre. Los cinco
  anteriores siguen abriéndose: `title` y `content-chart` se renombran con alias y migran
  solos al editarlos.
- **Tono configurable** (`tone:`): seguir el tema, invertir tinta y papel, o forzar fondo
  oscuro o claro.

#### Los objetos de dato

Cinco bloques nuevos, en la misma línea que los que ya existían: `kpis`, `metric`, `steps`,
`actions` y `rank` (la tabla clasificada, con barra en celda y semáforo).

- **El signo no decide el color de una variación, lo decide el autor.** «+18 %» es bueno en
  ingresos y malo en coste.
- Un bloque mal escrito no rompe la lámina: enseña el error dentro de la diapositiva.
- La tabla avisa si una fila no tiene tantas celdas como columnas — pasa en cuanto alguien
  escribe una coma decimal sin comillas, y los datos se corren en silencio.

#### El gráfico dentro de la lámina

- **La tarjeta se disuelve.** Con una sola figura la lámina YA es la tarjeta: meter otra
  duplicaba borde, fondo, título, conclusión y firma, y sumaba los rellenos. Las piezas no
  desaparecen, cambian de dueño: el título asciende a afirmación —sólo si la lámina no
  escribe la suya—, el KPI se vuelve una métrica y la conclusión conserva su filete.
- **Varias figuras por lámina**, con la escala vertical igualada. Cada `.amoxvis` calculaba
  su propio dominio, así que cuatro small multiples salían con cuatro escalas y la
  comparación mentía. Ahora comparten eje — pero sólo si son comparables: si se diferencian
  en más de 25×, no se impone y la lámina dice por qué.
- **Tema del deck**: `accent` y `palette` en el front-matter, para que una lámina y su
  gráfico no puedan discrepar.

#### El export

- Los cinco bloques nuevos salen al `.pptx` como cajas de texto y tablas nativas. Antes
  `markdownToTextRuns` descartaba todo lo que fuera código y las diapositivas se exportaban
  **sin sus KPIs, sin su cifra y sin su tabla, en silencio**.
- Fórmulas y diagramas Mermaid se capturan ya renderizados, igual que un tipo de gráfico
  sin equivalencia nativa. Las figuras que no eran la primera también: antes se perdían.
- El pie de procedencia viaja al `.pptx` con las mismas reglas que en pantalla.

### Corregido

- **Los bloques cercados no se reconocían en archivos con CRLF**, que es como Windows
  guarda un `.amoxdeck`. La lámina de hallazgo nunca se repartía en dos columnas, y no se
  notaba porque el gráfico se dibujaba igual por otra vía.
- **Las alertas `> [!NOTE]` nunca funcionaron en su forma canónica** —con el marcador en su
  propia línea— en ningún sitio de la aplicación: sólo si el texto iba pegado detrás.
- **Los `$` de moneda se comían el texto.** `remark-math` los tomaba como delimitadores de
  fórmula, así que «**$41,06** por mil clics; Sur, **$36,15**» se renderizaba como
  matemáticas. En una herramienta de análisis el dólar es constante y las fórmulas raras:
  el `$` simple deja de delimitar y las fórmulas siguen con `$$`.
- La vista Design no partía las láminas de dos columnas: enseñaba el marcador `<!-- col -->`
  como texto y las columnas apiladas, mientras Present sí las partía.
- En Design, las piezas de la figura anterior se quedaban al pasar de lámina: un separador
  sin gráfico enseñaba en su pie la nota del hallazgo anterior.
- Un comentario de CSS con un `*/` dentro se cerraba antes de tiempo y el minificador
  avisaba en cada compilación.

---

## [5.1.0] — 2026-09-08

### Los temas, y el panel de funciones

Dos cosas que se usan todos los días y que habían crecido sin que nadie las mirara de
frente: los temas — sobre todo los claros, que arrastraban recetas copiadas del oscuro — y
el panel de funciones, con 918 entradas y ningún orden útil.

#### Temas

- **Tres temas retirados**: Light e Ivory (dos claros genéricos que no aportaban nada sobre
  Amox Light) y Sterling Dark (misma paleta que Sterling Deep, sobre superficies más
  planas). Quedan siete oscuros y tres claros. Si tenías uno de los tres puesto, la
  aplicación abre en su sustituto sin que tengas que tocar nada.
- **Los colores de estado no seguían al tema.** `--color-success` y sus once hermanos se
  declaraban como derivaciones dentro de `:root`, y una propiedad con `var()` dentro
  resuelve en el elemento donde se declara — `:root` es `<html>`, mientras que la clase del
  tema va en `<body>`. Resultado: se quedaban congelados en el verde, rojo y ámbar del tema
  oscuro por defecto. Afectaba a **once de los trece temas**, también a los oscuros con
  paleta propia, y a 275 sitios de la interfaz.
- **El modo claro se leía plano, y no era casualidad.** Las tres pistas de profundidad
  estaban flojas a la vez: superficies separadas por un 5 %, bordes al límite de lo
  perceptible y sombras al 6 % de opacidad. Todas eran la receta del oscuro con el valor
  bajado, y ahí está el error — sobre fondo oscuro un efecto funciona añadiendo luz y sobra
  margen; sobre papel ese margen no existe y hace falta ir hacia arriba, no hacia abajo.
- **El velo de los diálogos era negro al 60 %**, que en un tema claro manda la aplicación
  entera a casi negro. Ahora se tinta con la tinta del propio tema.
- **Cuatro acentos hacían ilegibles los botones en tema claro.** La mitad turquesa de la
  rampa daba entre 3,3 y 4,1 de contraste con el texto blanco encima: un botón “Aqua” no se
  leía. Los veinte acentos pasan ahora el umbral, tanto usados como texto como de relleno.
- **Texto deshabilitado invisible**: los tres temas claros lo tenían entre 1,74 y 2,07 de
  contraste. Y el texto terciario — el nivel más usado de la interfaz — sube al umbral AA.
- **Mist se recalibró entero**: seis colores de sintaxis y cinco de tipos de dato estaban
  por debajo del umbral sobre su propio lienzo. Conservan tono y saturación; solo bajan de
  luminosidad, así que el carácter apagado del tema no cambia.
- **Sterling Light** tenía el fondo de los pozos — entradas, canaleta del editor, celdas
  vacías — mucho más oscuro que el resto de claros, y todo lo que se pintaba dentro perdía
  medio punto de contraste de golpe.
- **Obsidian y Onyx se intercambiaban el fondo del editor** a propósito, para que desde cada
  uno se viera el negro del otro. El efecto era que dentro de un mismo tema el editor no
  pegaba con lo que lo rodea. Cada tema usa ya su propio color.
- **El editor de código se pintaba con colores de respaldo** en los temas cuyos tokens están
  escritos en oklch. La sonda que los resuelve solo entendía `rgb()`, y el navegador
  conserva la notación de origen, así que caían al respaldo sin avisar.
- **Sterling Deep, Ayu y Nord** tenían sus propios cabos sueltos: paneles que no llegaban a
  separarse del lienzo, estados de ratón más flojos que en el resto de oscuros, y el texto
  de error de Nord en 3,05 de contraste sobre la superficie de los diálogos.

#### Funciones

- **El panel se ordena por lo que usas.** Arriba, un máximo de veinte: cinco recomendadas,
  cinco por uso real — sacado de tu propio historial de consultas —, cinco recientes y cinco
  que rotan como descubrimiento. Debajo, el catálogo completo agrupado por para qué sirve
  cada cosa, no por su tipo interno.
- **Las 918 funciones revisadas una por una.** La primera clasificación dejaba 636 en
  “otras” y metía cosas como `checkpoint` en “Cargar datos”. Ahora hay once grupos con
  criterio, y ninguno vacío.

#### Gráficos

- **Crear un `.amoxvis` desde una consulta existente**, en dos pasos en vez de cuatro:
  eliges el archivo `.sql` y, si tiene varias sentencias, cuál de ellas. Los comentarios se
  conservan.
- **El lienzo se quedaba en blanco** si el gráfico se medía antes de tener tamaño: había que
  guardar, cerrar y volver a abrir para verlo.

#### IA

- **La clave de Gemini viajaba en la URL** de las dos peticiones al listado de modelos. Un
  secreto en un *query string* acaba en logs de acceso y en cualquier proxy que inspeccione
  el tráfico. Ahora va en cabecera, como ya hacían Anthropic y MiniMax.

#### Ventana emergente de resultados

- **No seguía tu tema ni tu acento**: salía siempre en oscuro con acento cian, vinieras de
  donde vinieras. Y tenía dos barras de ventana, una encima de la otra. Ahora hereda el
  tema y su cabecera hace de barra.
- Sus botones de minimizar, maximizar y cerrar actuaban sobre la **ventana principal**.

#### Herramientas de desarrollo

- **El verificador de temas medía mucho menos de lo que decía.** Miraba texto y bordes, y
  con eso informaba de que todo estaba bien mientras la mitad de los tokens le salían sin
  resolver, porque no entendía `var()` ni `color-mix`. Ahora resuelve la cascada completa y
  comprueba sintaxis, tipos de dato, feedback, iconos, elevación, estados, velo, sombras y
  los veinte acentos en sus dos usos. Y una regla estructural: ninguna propiedad de `:root`
  puede contener `var()`, que es la trampa que ya había mordido cuatro veces.
- El estado medido de los diez temas y el plan por fases quedan en
  `docs/dev/auditoria_temas_2026-09.md`.

---

## [5.0.1] — 2026-09-07

### Entrar al proyecto, y que lo que configuras se quede

#### Corregido

- **La interfaz colgaba su identidad del puerto.** La ventana se cargaba desde `http://localhost:<puerto>`, y Chromium guarda `localStorage` por origen — donde el puerto forma parte del origen. Si el 3001 estaba ocupado, el servidor cogía otro y la app arrancaba con un perfil vacío: tema, acento, proyectos recientes y tutoriales vistos, todos aparentemente perdidos. No lo estaban: seguían bajo el origen anterior. Se midió un perfil real repartido en **seis orígenes distintos**. La interfaz pasa a servirse desde `amoxsql://app`, una dirección que no depende de ningún puerto. **Esto re-siembra las preferencias una vez**; a partir de ahí la dirección ya no cambia.
- **El Analysis Vault daba HTTP 500.** Pedía `amoxsql_ai.analysis_vault` y reventaba cuando ese esquema no existe — en sesiones de solo lectura y en lakehouse no se crea, a propósito. La lista de conversaciones fallaba igual. Que no haya nada guardado no es un fallo: ahora devuelven una lista vacía.
- **Los botones con relleno de acento se volvían negros e ilegibles** al pasar el ratón. Pintaban su relleno en la regla base y no declaraban fondo en `:hover`, así que ganaba la regla global `button:hover` y cambiaba el relleno dejando el texto oscuro. Doce botones afectados, incluido el principal de la bienvenida.

#### Rendimiento

- **Abrir un proyecto pasó de ~885 ms a 75 ms**, con tres cambios. La garantía de "sesión limpia" se muda a `connect()`, que es donde la sesión empieza de verdad: abrir la carpeta ya no reinicia el motor, algo que era un resto de cuando un workspace podía cambiar de base sin salir. Se retira una espera fija de 200 ms del cliente que estaba encima de algo ya esperado. Y las extensiones se cargan **después** de responder, en vez de bloquear el arranque.
- Al mudar esa garantía se corrige un agujero que la duplicación tapaba: `connect()` solo reiniciaba si había un **archivo** adjunto, así que **las tablas creadas en una sesión en memoria sobrevivían a la siguiente sesión de archivo**.

#### Interfaz

- **El menú de pestañas ofrece los formatos que faltaban**: Data Flow, Report Flow y gráfico. Se podían crear desde hacía tiempo, pero el menú no los listaba.
- **Los títulos de los paneles siguen una sola pauta.** Había tres tamaños, tres colores y dos en mayúsculas con tracking — restos del aspecto de consola que el rediseño no alcanzó. Y cada panel usa en su título **el icono de su propio botón** en la barra lateral; varios no tenían ninguno, y dos usaban uno distinto.

---

## [5.0.0] — 2026-09-07

### El rediseño visual: menos "matrix", más taller

Una versión mayor porque cambia lo primero que ves. La interfaz venía leyéndose como una consola —líneas duras, mayúsculas, cromo fijo por todas partes— y esta versión la lleva a algo más de taller: superficies con profundidad, una barra de ventana que hace de verdad su trabajo, una bienvenida que cabe en la pantalla, y un Data Flow donde lo que ocupa el sitio es el lienzo.

Nada de esto cambia lo que la aplicación *hace*. Cambia dónde está y cuánto estorba.

#### El shell

- **Escala de superficies y caja normal.** Los paneles se separan por elevación en vez de por líneas, y los encabezados dejan las mayúsculas forzadas: se leen como texto, no como etiquetas de sistema.
- **Resplandor de acento en el fondo.** Nace detrás del panel lateral y sube atravesando la barra de ventana, que ahora es transparente. No es una banda pintada encima: es el fondo de la aplicación asomando.
- **Iluminación configurable.** La intensidad del acento pasa a ser un ajuste (por defecto `.730`, rango `.600`–`.950`), y el resplandor se puede llevar a cualquiera de las cinco esquinas y graduar de luminoso a casi imperceptible.
- **La marca sigue al acento.** El degradado del logo se deriva del color de acento con teoría de color en OKLCH: luminosidad anclada, croma al límite del gamut sRGB —no sumado a ciegas, que es lo que ensuciaba los tonos cálidos— y rotación de tono hacia el azul acotada. Sembrado con el cian original devuelve el par original exacto.

#### La barra de ventana

- **Menú de aplicación en el logo**, breadcrumb del proyecto y base de datos, y **omnibox** al centro.
- **Centrado óptico**: los elementos se ven centrados de verdad, no matemáticamente centrados y visualmente altos.

#### La bienvenida

- **Partida 50/50**: a la izquierda la marca, la ruta y los proyectos recientes con sitio para respirar; a la derecha un lienzo con una animación de partículas que se condensa en el icono de AmoxSQL y se reorganiza en las cosas que hace la aplicación —filas, barras, un grafo, celdas de notebook— antes de volver.
- **La división llega hasta arriba**, atravesando la barra de ventana, y cada tema tiña su mitad en vez de descolorirse.
- **Temas claros legibles**: sobre fondo claro un efecto de color no se consigue añadiendo luz sino oscureciendo y tintando. El resplandor se subió en vez de bajarlo, y el degradado del logo tiene anclas propias para claro.

#### Omnibox

- **Busca en tres sitios a la vez**: comandos, archivos del proyecto, y tablas y columnas de la conexión activa.
- **Encuentra una columna sin saber en qué tabla vive** — el resultado dice la tabla y el tipo, y al pulsarlo la previsualiza.
- **Prefijos opcionales**: `>` comandos, `#` tablas y columnas, sin prefijo busca en todo. Se enseñan bajo la lista.

#### Data Flow

- **El estudio es lienzo de arriba abajo.** Desaparecen la barra superior, la franja del asistente y el raíl de nodos de la izquierda. Todo vive en una barra flotante: ejecutar, herramientas, zoom, la tabla, guardar, y un menú para lo secundario. El asistente es su segunda fila.
- **Configurar un nodo tiene dos estados y no tres.** El nodo compacto, y el **mismo nodo expandido y centrado** sobre el lienzo. La ventana anclada anterior nacía pegada a la tarjeta y se cortaba contra el borde; centrada, el tamaño deja de importar.
- **La tabla de datos es hermana del lienzo, no una capa encima**: al abrirse el lienzo se encoge y reencuadra el flujo, así que ningún nodo queda debajo de ella.
- **Una sola línea de cabecera** en la tabla —estado, nombre, pestañas, nº de filas— donde antes había tres.
- **Añadir pasos desde el nodo** con el `+` de su salida, y un botón *Fuente* para los flujos que arrancan de más de un origen.
- El nodo se abre a su tamaño real: encuadrar "a lo que quepa" llevaba un flujo de un solo nodo al 300 %.

### Corregido

- **El servidor podía morir en silencio y dejar la ventana abierta.** No había ninguna red de última instancia: una sola promesa rechazada fuera de un `try/catch` mataba el backend, y la aplicación seguía en pie fingiendo estar viva. Ahora se registra con traza y se sigue, y si el proceso muere de todos modos se avisa.
- **El respaldo de puerto nunca había funcionado.** Con el 3001 ocupado, el arranque se colgaba treinta segundos y la aplicación se cerraba con «El servidor interno no respondió». La causa: el callback de `listen` también se invoca al fallar, y allí `server.address()` es `null`.
- **Al salir, la aplicación podía apagar un servidor ajeno**, porque enviaba la orden al puerto 3001 aunque su propio servidor nunca hubiera confirmado estar ahí.
- **Dos aperturas de proyecto a la vez rompían el motor.** Sin coalescer, dos reinicios simultáneos desmontaban los mismos objetos nativos de DuckDB y el binding caía con `bad_weak_ptr`; a partir de ahí desaparecían los esquemas internos y el proceso acababa muriendo.

---

## [4.2.0] — 2026-09-05

### Data Flow se vuelve accionable, y el análisis deja de quedar atrapado en un solo formato

Dos historias grandes en esta versión: **Data Flow** (el estudio de pipelines) pasa de un lienzo donde solo se conectaban cajas a uno donde cada nodo se configura, previsualiza y ejecuta sin salir de sí mismo; y el trabajo deja de quedar atrapado en el formato donde nació — un gráfico sabe de qué `.sql` salió, un notebook se convierte en deck, y un pipeline puede terminar en un gráfico o un reporte en vez de solo en una tabla.

#### Data Flow — el nodo se vuelve accionable
- **Compilar sin materializar.** Cada nodo puede mostrar sus datos, esquema y SQL compilado sin haber ejecutado nada — encadenando a sus padres como CTEs en vez de exigir una tabla física primero.
- **La barra de acciones vive en el nodo**: Configurar · Ejecutar hasta aquí · Ejecutar desde aquí · Ver datos · menú (Ejecutar solo este, Ver SQL, Duplicar, Deshabilitar, Renombrar, Documentación, Eliminar) — ya no hace falta ir al toolbar ni esperar una corrida completa para actuar sobre un nodo.
- **Panel derecho permanente** con cuatro pestañas (Datos/Esquema/SQL/Log) que siguen la selección, con opción de fijar un nodo para compararlo mientras navegas a otro. La configuración del nodo se abre en un popover anclado a él mismo, no en un cajón fijo.
- **Añadir y conectar sin fricción**: botón "+" en la salida de un nodo para el siguiente paso, arrastrar un nodo desde la paleta con otro seleccionado lo auto-conecta, soltar sobre una conexión existente la intercala, "Ordenar todo" (antes "Layout") es deshacible, y la paleta de 34 tipos de nodo tiene buscador.
- **Estado honesto**: un nodo cuyo resultado quedó desactualizado por un cambio de configuración (propio o de un nodo aguas arriba) se marca visualmente, y una corrida parcial ya no borra el estado de los nodos fuera de su alcance.
- **El asistente de IA para generar pipelines** se movió del canvas (donde flotaba encima de los nodos) a una segunda fila del toolbar, sin competir visualmente con "Run All".

#### Continuidad entre formatos
- **Los exports aterrizan donde trabajas**: PNG de gráfico, Word/HTML de notebook y PPT de deck ahora piden dónde guardar (con carpeta por defecto dentro del proyecto) en vez de caer en silencio a Descargas con un nombre autogenerado.
- **Menú Exportar unificado**: un gráfico suelto exporta a PowerPoint nativo (editable) o SVG; un notebook exporta a PowerPoint completo (una diapositiva por celda).
- **Procedencia real**: guardar un gráfico desde una pestaña `.sql` guardada deja un vínculo a su origen. Si el `.sql` cambia después, el gráfico avisa y ofrece traer los cambios o desvincularse — "Edit SQL" abre el archivo real, no una copia.
- **Conversiones que faltaban**: selección múltiple de archivos → notebook, notebook → deck (con gráficos materializados), gráfico suelto → nueva presentación, y una fila del historial de queries → archivo `.sql`.
- **El slide como lienzo**: notas del orador (exportadas como notas reales de PowerPoint), panel de imágenes, y "New Deck"/"New Chart" en la paleta de comandos.
- **Data Flow cierra el círculo**: nuevos nodos Chart y Report — un pipeline puede terminar en un `.amoxvis` real o en un notebook/deck, con ejes auto-resueltos cuando no se configuran a mano.

#### Gráficos nativos de PowerPoint
- Los colores ahora vienen del tema real del gráfico (antes caían al paleta por defecto de PowerPoint) y un eje secundario (p. ej. ingresos vs. conteo de transacciones) se dibuja como eje independiente de verdad — antes ambas series colapsaban al mismo eje y la de menor rango casi desaparecía.
- El gráfico exportado ahora se ve como en la app: eje de categorías duplicado oculto, colores por serie en vez de por categoría (el error que pintaba cada barra de un color distinto), y las barras del eje secundario ya no tapan las del primario.

---

## [4.1.0] — 2026-09-03

### El área de trabajo — pantalla dividida de verdad, resultados que aguantan todo y DuckLake real

Si la 4.0 fue sobre la IA, esta es sobre **dónde trabajas**: el modo de pantalla dividida deja de ser decorativo y se vuelve un espacio real de dos paneles, la tabla de resultados sobrevive a datasets que antes trababan la app, y `.ducklake` por fin abre lo que debe abrir.

#### Pantalla dividida y pestañas
- **Cada panel es suyo.** Antes, crear un archivo, soltar un CSV o guardar como… en el panel derecho podía terminar afectando al izquierdo: las acciones usaban el "panel activo" en vez del panel donde hiciste el gesto. Ahora cada acción sabe de qué panel viene. También se corrigió que un panel vacío no pudiera recibir el foco, y que arrastrar una pestaña entre paneles la insertara en la posición correcta (incluyendo soltarla en el espacio vacío de la cinta).
- **Divisor arrastrable.** Puedes redimensionar los dos paneles arrastrando la separación, y la proporción se recuerda entre sesiones. Las cintas de pestañas se ajustan al pixel con sus editores.
- **Altura de resultados enlazada.** Un botón entre las dos cintas de pestañas enlaza (o desenlaza) la altura del área de resultados de ambos paneles, para compararlos a la misma escala.
- **Menú contextual de pestañas** (clic derecho): renombrar (o doble clic en el nombre), guardar, guardar como, copiar ruta, revelar en el explorador, mover al otro panel, abrir una copia al lado, y cerrar — las demás, las de la derecha, o todas.
- **Comparar entre paneles.** Botón "Comparar con el otro panel" en resultados, que toma directamente el resultado del panel de al lado.
- **Atajos nuevos**: `Ctrl+Shift+\` duplica la pestaña activa al otro panel, `Ctrl+Shift+R` ejecuta ambos paneles a la vez. Documentados junto a `Ctrl+\` (dividir) y `Ctrl+Alt+Enter` (ejecutar sentencia bajo el cursor) en Ajustes.
- El texto de "Editado / Última ejecución" se oculta solo cuando el panel se angosta, en vez de encimarse con los botones.

#### La tabla de resultados
- **Resultados MUY anchos ya no traban la app.** Caso real: un Excel de ~350 MB con **2700 columnas** congelaba el editor al abrirlo. El pipeline asumía "muchas filas, pocas columnas" y aquí era al revés (50 filas × 2700 columnas = 135 000 celdas, cada una calculando su tooltip en cada render). Ahora: tamaño de página adaptativo por presupuesto de celdas, tooltips calculados solo al pasar el cursor, ventaneo de columnas (máx. 60 visibles con paginador horizontal), selector de columnas con buscador, y un aviso de "Resultado muy ancho". El export y el portapapeles siguen usando **todas** las columnas — solo cambia lo que se dibuja.
- **Número de fila** en un gutter a la izquierda, sticky al desplazarse. Configurable en Ajustes → Editor → Results.
- **Columnas fijables** desde un pin en el encabezado: una columna fijada se estaciona contra el borde por el que iba a salir (izquierda, derecha, o cambiando de lado según el scroll), y varias se apilan sin encimarse.
- **Peek de celda**: triple clic sobre una celda abre el contenido completo en multilínea, seleccionable y copiable — para textos largos o JSON que la celda trunca.
- La barra de resultados ahora dice también cuántas columnas: *"1,234 results × 8 columns (12ms)"*.

#### Panel de referencia de funciones DuckDB
Nuevo panel en la barra lateral (junto a Snippets) para cuando no recuerdas cómo se llama una función o qué parámetros lleva: buscador por nombre y descripción, filtro por categoría, y ficha con **firma completa**, tipo de retorno, descripción y ejemplos, con botones de copiar. Mezcla `duckdb_functions()` del motor con las 95 fichas curadas que viajan en el instalador, así que **funciona sin conexión**. Las funciones de tabla con decenas de parámetros (como `read_csv`) muestran una firma compacta y la lista de parámetros en su propia sección.

#### DuckLake, de verdad
El soporte previo solo reconocía la extensión en los listados: la conexión nunca usaba el prefijo `ducklake:`, así que abría el `.ducklake` como una base DuckDB normal y te mostraba las tablas de metadatos en vez de las lógicas. Ahora se detecta el formato, se hace `INSTALL`/`LOAD` de la extensión y se attacha con `DATA_PATH` correcto; el catálogo interno (`__ducklake_metadata_*`) queda oculto tanto en el explorador como para la IA; y el historial de queries y la persistencia de conversaciones se saltan en modo lakehouse, para no escribir esquemas de AmoxSQL dentro de tus datos.

#### Correcciones
- **Imágenes en Markdown**: las rutas relativas (`./assets/foo.png`) no cargaban porque el preview corre en el origen de la app, no en la carpeta del `.md`. Nuevo endpoint que sirve el archivo con su tipo correcto.
- **Mermaid recortaba las últimas letras** dentro de los nodos: medía el texto con su fuente por defecto y lo dibujaba con la de la app (más ancha), así que la caja quedaba corta.
- **Pan del diagrama en pantalla completa**: el gesto lo robaba el arrastre nativo de la imagen.
- **Data Profiler**: los hallazgos fluyen en grid (antes una sola columna larguísima), el scroll ya no salta al inicio al expandir una columna, y los tooltips de las gráficas muestran el porcentaje del total y se leen en tema oscuro.

---

## [4.0.0] — 2026-07-23

### La IA local, reinventada — rápida, experta en DuckDB y consciente de tu sesión

El salto de capacidad de IA más grande del proyecto. La IA local (Ollama) ahora arranca casi al instante, escribe SQL de DuckDB como una experta apoyándose en el propio motor y en la documentación oficial offline, y —lo más importante— **ve lo que tú estás viendo**: tu resultado en pantalla, la vista activa y el gráfico que armas.

#### Rendimiento AI local casi instantáneo
- **El modelo se queda caliente**: `keep_alive` configurable (4h por defecto) y `num_ctx` estable entre peticiones para no forzar recargas. El primer mensaje tras cambiar de modelo ya no tarda un mundo.
- **Warmup automático**: al elegir un modelo se precarga en segundo plano; si mandas un mensaje antes de que esté listo, ves **"Encendiendo modelo…"** en vez de un "Pensando…" mudo.
- **Razonamiento en vivo estilo Ollama**: cuando el modelo razona, lo ves pensar en una sección plegable con "Pensó durante X s".
- **Modelo pegajoso por modo** y **thinking por modelo** (Auto/On/Off) configurables. Dieta de prompt y contexto acotado para respuestas más ágiles en máquinas modestas.

#### Experta en DuckDB — el motor y los docs como árbitro
- **Documentación de DuckDB offline**: 126 páginas de la documentación oficial empaquetadas en la app. La IA las consulta (`lookup_duckdb_docs`) para acertar sintaxis específica (EXCLUDE, QUALIFY, PIVOT, COLUMNS, list comprehensions) sin conexión. Card en Ajustes → IA con fecha de extracción, botón "Actualizar ahora" y tres modos (offline / manual / automático cada N días).
- **Firmas de función desde el motor**: `lookup_duckdb_function` consulta `duckdb_functions()` de la propia base — firma exacta, versión exacta, imposible de alucinar.
- **Validar antes de mostrar**: la IA valida el SQL antes de proponértelo y no repite una consulta que ya fue rechazada. Cheat sheet de quirks en el prompt (p. ej. excluir columnas por patrón es `SELECT * NOT ILIKE '%plan%'`, no un `WHERE`).

#### El asistente entiende tu archivo y tu sesión
- **Ve tus archivos**: describe automáticamente todo lo que tu query referencia en FROM/JOIN (CSV, JSON, Parquet, Excel) — columnas y tipos — mostrado en **pastillas reactivas** sobre el chat. Adiós al "¿cómo se llama tu tabla?".
- **Ve tu resultado en pantalla**: el asistente ahora conoce el resultado que ya ejecutaste (su id, columnas con tipos y una muestra) y puede **graficarlo o citarlo sin volver a ejecutar** ni pedirte un `query_id` que no podías ver.
- **Sabe qué estás mirando**: distingue si estás en la vista de **tabla, gráfico o perfil**, y ve el gráfico que construyes a mano.
- **Botones de aplicar**: el SQL que genera la IA trae botones para **Reemplazar / Añadir** en tu archivo o **Ejecutar**, y puedes aplicarlo varias veces seguidas.

#### Correcciones
- `write_file` ya no falla cuando el modelo omite la descripción (los modelos pequeños lo omitían y la herramienta fallaba, provocando reintentos).
- "Aplicar al editor" funciona de forma repetida sin tener que cerrar y reabrir el archivo.
- El menú "Reemplazar / Añadir" del bloque de SQL ya no queda recortado ni escondido.

---

## [3.9.0] — 2026-07-22

### Sterling llega a AmoxSQL — temas, paletas y storytelling editorial

Integra aprendizajes del design system open-source **[Sterling](https://github.com/LaMatemaga/sterling)** de **La Matemaga** (MIT), con crédito clickeable a su repo en la app. Los conceptos se re-implementaron sobre el stack de AmoxSQL; no se copió su código.

- **Tres temas nuevos**: **Sterling Light** (papel lavanda), **Sterling Dark** (violeta profundo) y **Sterling Deep** (violeta-gris casi negro, desaturado y sobrio). En el selector de Apariencia.
- **Paletas Sterling** en Story Flow: grupo "Sterling · by La Matemaga" con categóricas light/dark, secuencial, divergente (violeta=positivo, teal=negativo) y heat.
- **Leyendas editoriales**: los labels de leyenda usan un color de *texto legible* (distinto del color de la marca), en TODAS las paletas — no solo las Sterling. Nueva opción de leyenda **inline**, tejida dentro del subtítulo.
- **Mejora del catálogo**: las 19 paletas existentes ahora tienen su par de texto legible (contraste ≥4.5:1) y guía de uso por propósito en el picker.
- **Figure shell editorial**: campo de *fuente* dedicado, *firma* ("Made with AmoxSQL"), *marca QED* (punto en el acento tras el título), y descarga del **CSV de las filas procesadas** que dibuja la figura.
- **IA más editorial**: `display_chart` ahora escribe títulos como afirmación, subtítulos factuales, no inventa fuentes, y puede usar las paletas Sterling + leyenda inline.

---

## [3.8.4] — 2026-07-21

### Scripts SQL multi-statement + fix de extensiones

Un archivo `.sql` con varias sentencias ya no queda bloqueado, y el panel de extensiones vuelve a ser usable. El modelo "una query → una tabla" se mantiene: el render se decide por **tipo de resultado**, no por cantidad de sentencias.

- **Ejecutar como script.** Al correr un `.sql` con varias sentencias aparece un diálogo con tres opciones: **Ejecutar como script** (corre todo en orden y muestra una bitácora — "Table created", "5 rows updated", duración por paso; si la última es un `SELECT`, muestra su tabla), **Convertir a SQL Notebook**, o **Cancelar**. Con checkbox "Recordar para este archivo".
- **Splitter robusto.** El troceo por `;` ahora respeta strings, identificadores, bloques dollar-quoted y comentarios (antes `SELECT ';'` o `$$ … ; … $$` rompían).
- **Extensiones que persisten.** Las extensiones activadas ya no se pierden al abrir/cambiar de base de datos (se re-cargan solas), se auto-cargan al iniciar la app, y una extensión de comunidad se instala aunque no la marques como tal (reintento automático). Acción "Remove from startup" para dejar de auto-cargar.
- **Notebook.** Las celdas DML muestran un resumen ("N rows updated") en vez de una tabla vacía; una celda con varias sentencias corre como mini-script.

---

## [3.8.3] — 2026-07-13

### 🍎 Instalador para macOS (Apple Silicon) — beta

Primera build para **Mac con chips Apple Silicon (M1–M4)**: `AmoxSQL-3.8.3-arm64.dmg`, compilada por GitHub Actions y adjunta a esta release junto al `.exe` de Windows. **Beta: aún no verificada en hardware Mac real** — se agradece feedback vía Issues. Primer arranque (build sin firmar): `xattr -cr /Applications/AmoxSQL.app`. Detalles en la [guía de instalación](docs/es/user-guide/installation.md).

### El export ahora pertenece a la query, no a los resultados

Rediseño de dónde vive y qué exporta el "Export to File" (full export vía DuckDB), más un fix en el export a la nube.

- **Botón "Export" en la toolbar del editor** (después de Save). Exporta la salida completa de la **query actual del editor** (CSV/Parquet/Excel/nube), resolviendo las variables. Antes esto vivía en el área de resultados y re-ejecutaba la **última query ejecutada** — así que si quitabas un `WHERE`/`LIMIT` sin volver a correr, el export salía con el filtro viejo. Ahora es WYSIWYG: siempre exporta lo que ves en el editor.
- **El botón del área de resultados se llama ahora "Download"** y exporta solo **las filas cargadas en la tabla** (CSV/JSON/portapapeles, al instante) + Metadata for AI. Se le quitó el full-export (era redundante ahí).
- **"Export results…" en el menú contextual de un `.sql`** (3 puntitos en el explorador de archivos): lee el archivo y abre el export sobre esa query.
- **Fix — export a la nube rechaza formatos no soportados.** Cloud solo admite CSV/JSON/Parquet; antes un formato distinto (p. ej. `xlsx` arrastrado como estado obsoleto) caía en silencio a Parquet bajo una extensión equivocada. Ahora se valida y se avisa.

### Auditoría de ubicación de botones — bugs y reasignaciones

Auditoría de toda la UI buscando fallos de ubicación como el del export (acción que vive donde no corresponde / usa estado stale). Reporte: `docs/dev/auditoria_ubicacion_botones.md`.

- **Crashes / pérdida de datos:** "Save to Vault" crasheaba (variable fuera de scope) — arreglado; **Import YAML** (Data Flow) reemplazaba toda la chain sin confirmar — ahora confirma; export de **"Image charts"** a PowerPoint producía slides en blanco fuera de la vista Present — ahora se deshabilita salvo en Present; los dos botones "Save AI/Cloud Settings" (que en realidad guardaban TODO) se unificaron a **"Save Settings"**.
- **Reasignaciones por dueño:** **"Metadata for AI"** se movió del menú de resultados (filas) al dropdown **Export** del editor (query); **Analyze** ahora resuelve `${variables}` como Run/Export; la celda de notebook usa el buffer vivo para Vault; "Open in Story Flow" muestra "Export config" cuando no puede abrir Story Flow.
- **Labels y acciones rotas:** "Save to DB" → **"Save as table…"**; "Sort Ascending" ya no alterna a descendente; **"Retry"** del AI ahora recarga de verdad; **Google Sheets "Query Sheet"** ahora abre la pestaña (antes no hacía nada); borrar con **multi-selección** borra toda la selección.
- **Limpieza:** Ctrl+B duplicado y "DBT: New Model"/"Copy Path" redundantes removidos; **Ctrl+Shift+Enter** cablea Run All en notebooks; `.tsv` ahora ofrece Import/Direct Query/Copy Columns; PNG en pantalla completa usa el tamaño real; "To Here" (Data Flow) abre los logs.

---

## [3.8.2] — 2026-07-13

### Export de datos: arreglos y claridad

- **Fix crítico — el Excel exportado ahora abre.** Exportar un resultado a `.xlsx` escribía en realidad contenido **CSV** dentro del archivo (con extensión `.xlsx`), así que Excel no lo podía abrir. Ahora se genera un **`.xlsx` real** vía la extensión `excel` de DuckDB (`COPY ... FORMAT xlsx`). Si el resultado supera el límite de Excel (1,048,576 filas), se avisa claro y se sugiere CSV/Parquet.
- **Fix — el ítem "Copy to Clipboard" ya no aparece pegado en "Exporting…".** Un bug de estado (`action: null` comparado contra el estado en reposo, también `null`) hacía que ese ítem del menú de export mostrara un spinner "Exporting…" permanente.
- **Menú de export más claro.** Cada sección explica qué hace: **Quick Export** ("las filas cargadas aquí — al instante") vs **Full Export** ("re-ejecuta la query — todas las filas, a archivo CSV/Parquet/Excel/nube").
- **"Export for AI…" → "Metadata for AI…"** — nombre más explícito de lo que exporta (schema + muestra + perfil para pegar en un chat de IA).
- **Direct Query en archivos anchos.** El scaffold ya no vuelca 50+ columnas en el comentario: muestra las primeras 20 y anota cuántas quedan (`… (+N columnas más, no mostradas)`).

---

## [3.8.1] — 2026-07-12

### Metadata de archivos casi instantánea (Direct Query / Import)

- **Inspección de columnas y hojas ~300× más rápida en Excel grandes.** Al hacer "Direct Query", "Copy Column Names", "Export for AI" o abrir el modal de import sobre un `.xlsx` de decenas de MB, generar el scaffold con hojas/columnas/tipos pasó de **~30 s a <1 s en frío (típicamente <100 ms) y <5 ms en caché**.
- **Causa raíz:** SheetJS inflaba el archivo ZIP completo (~cientos de MB de XML en el hilo del server, congelándolo) solo para listar los nombres de hojas. Ahora los nombres se leen del directorio central del ZIP inflando únicamente `xl/workbook.xml` (nuevo `server/xlsxMeta.js`), con **fallback a SheetJS** para archivos exóticos.
- **Además:** se eliminó el DESCRIBE duplicado de la hoja objetivo (N+1 → N), la inspección corre en el lane `meta` de DuckDB (ya no se encola detrás de queries del usuario), y se añadió **caché por mtime** para que Direct Query → Import → Export-for-AI del mismo archivo pague el costo una sola vez.
- El server **deja de congelarse** durante la inspección de archivos grandes. Auditoría en `docs/dev/auditoria_metadata_archivos.md`.

---

## [3.8.0] — 2026-07-09

### Deep Dive, reimaginado: analista que narra, cierra bien y grafica con criterio

Una revisión a fondo del modo **Deep Dive** — su ciclo de vida, su voz y sus gráficos — más razonamiento avanzado en MiniMax.

#### Ciclo de vida del análisis
- **Presupuesto de 50 iteraciones con escala dinámica** (antes 25, que se quedaba corto): el plan dimensiona el presupuesto (~5/paso, 25–50) y un **turno de cierre reservado garantiza una síntesis** aunque se agoten los ciclos — nunca más un corte en seco.
- **Cierre veraz**: el último paso ya se marca completo (fix del enum `in_progress`), los pasos interrumpidos se muestran como tal (no spinner eterno), y el badge distingue **Paused** de Done.
- **Selección del inspector estable**: al terminar un análisis ya no se pierde el foco ni parpadea a "Select a step…" (ids de turno estables).
- **Continuación de primera clase**: la tarjeta al agotar ciclos ofrece **Continuar / Con instrucciones… / Finalizar con lo que hay / Cancelar**, y una conversación pausada se puede retomar al reabrirla.

#### Voz narrativa
- El agente **narra con arco**: abre con su hipótesis, cuenta cada hallazgo con su "por qué importa", y cierra con 2–4 párrafos de historia — no un volcado de datos duros. `final_answer` gana el campo **`so_what`** por hallazgo, y la tarjeta de resumen se muestra expandida.

#### Gráficos con teoría del color y storytelling
- El agente **razona la paleta** por análisis: intención + legibilidad + **el tema activo de AmoxSQL** (modo claro/oscuro y acento, enviados en vivo) + teoría del color, eligiendo entre **19 paletas** curadas. Se acabó el arcoíris en rankings (un color + líder resaltado) y el rojo decorativo (rojo reservado a lo negativo; el resaltado sigue tu acento).
- **Storytelling en el gráfico**: `takeaway` (conclusión de una línea) y **anotaciones** (callouts) que el agente pone directo en el chart; viajan intactos al abrir en Story Flow.
- Un **linter de color** avisa al agente de elecciones que engañan (arcoíris, secuencial sin orden, rojo neutro, donut >7).

#### Razonamiento avanzado en MiniMax
- **MiniMax M-series (M3) corre con razonamiento avanzado siempre activo** (`thinking: adaptive`); el razonamiento se muestra en el inspector.

### Fixes
- **Citaciones inline** (`[valor](cite:…)`) ya no recargan la app al hacer clic — abren la consulta fuente en un modal. (Causa: `react-markdown` sanitizaba el protocolo `cite:`.)
- **Gráficos vacíos al reabrir una conversación** ("No data to display"): el emparejado de datos por índice se cambió por emparejado por texto de SQL.
- **Panel ARTIFACTS** mostraba "0" pese a tener gráficos: ahora refresca al crearse y deduplica.

---

## [3.7.2] — 2026-07-06

### Fixes

- **The chart no longer renders blank when you switch to Chart view.** With keep-alive result tabs the chart panel stays mounted while hidden (`display:none`), so Recharts' `ResponsiveContainer` measured a 0×0 box and didn't reliably re-size when shown — leaving the chart blank even though the data was there. The chart now mounts only when its view is actually visible (the same "render when visible" pattern notebook charts already use), so it always measures the real size. Together with the 3.7.1 axis fix, switching to Chart now just works — no restarts.

## [3.7.1] — 2026-07-06

### Story Flow (visualization)

- **Added: "Label Intensity" control.** A new slider under Style → Typography (and mirrored in the Axis panel) sets how strong the chart's text labels are — axis ticks, axis titles, and the legend — as an opacity over the theme's `--text-primary`, so it reads well in **both light and dark modes**. The default was raised from 0.6 to 0.8 so labels are legible out of the box, and the legend now follows the same control (it was previously a fixed muted grey).

### Fixes

- **The chart no longer shows "No data" after running a new query.** With keep-alive result tabs the chart panel persists across query runs, so an axis key derived from a *previous* query could keep pointing at a column that no longer exists — making the chart render "No data to display" even though the table had rows (only a full app restart cleared it). The axis keys are now re-validated against the result's actual columns on every data change, re-deriving only the ones that became invalid (a manual pick is preserved as long as its column still exists).

---

## [3.7.0] — 2026-07-06

### Added

- **New theme: Ayu Dark** — a faithful adaptation of the [ayu-theme/ayu-colors](https://github.com/ayu-theme/ayu-colors) palette. Ink-blue near-black surfaces (`#0D1017`), the signature Ayu gold accent (`#E6B450`, overridable), and warm, readable syntax highlighting (orange keywords, gold functions, blue types, green strings, purple constants) that the Monaco editor picks up live. The theme picker is now **10 themes**. Also corrected the developer style-guide theme table, which still listed the retired Carbon/Graphite/Snow.

---

## [3.6.1] — 2026-07-05

### Fixes

- **The accent color now applies everywhere again.** After the 3.6.0 theming rework, picking a non-default accent (Settings → Appearance → Accent) left many surfaces — the Story Flow chart-type buttons, the active Settings item, the active sidebar icon, action buttons — stuck on the default cyan, most visibly on dark themes. Root cause: the derived accent tokens (`--accent-color-user`, `--accent-muted`, etc.) had been consolidated onto `:root`, but a CSS custom property whose value references `var(--accent-primary)` resolves at its **declaring element** — and the accent class lives on `<body>`, not `:root` (`<html>`). So those tokens froze on the default hue. Moved the accent derivation onto `body` (where the accent class lives, exactly as each theme already redeclares its own tokens), so every derived token now follows the picked accent across all 9 themes and both light/dark modes. Amox Dark's brand cyan stays a *default* that a user pick overrides.

---

## [3.6.0] — 2026-07-05

### Theme system overhaul + two signature brand themes

A ground-up audit and rebuild of AmoxSQL's theming. Colors now react consistently to the active theme, the code editor matches the app, light themes are actually legible, and picking an accent works everywhere. Along the way the least-used, near-duplicate themes were retired and replaced with two designed-from-scratch brand themes.

#### New signature themes
- **Amox Dark** and **Amox Light** — two brand themes built around the AmoxSQL logo gradient (cyan → deep blue). Cool-neutral surfaces so data tables and chart series stay true, with the brand cyan/teal reserved as the single "action/focus" accent (never a data-series color). Designed after studying reference palettes (Tokyo Night, Rosé Pine, Ayu, Catppuccin Latte) and data-viz theming principles.
- Retired the three least-used, near-duplicate themes (Carbon, Graphite, Snow). The theme picker is now **9 curated themes**: Amox Dark, Obsidian, Onyx, Nord Dark, Dark Islands (dark) + Amox Light, Ivory, Mist, Light (light).

#### The code editor now follows the theme
- **The Monaco editor re-themes live with the app** — previously it kept a stale snapshot: switching to another theme (or changing the accent) from a notebook/markdown/deck tab left the editor on the old colors, and opening the editor could even poison the opposite mode's palette. There is now one editor theme, rebuilt from the live design tokens whenever the theme or accent changes, applied from a single place. Notebook cells re-theme too, and cursor/selection follow the accent.
- Obsidian and Onyx now differ where it matters for reading code: they **swap only the editor canvas background** (Obsidian gets the true-black canvas, Onyx the neutral one) while keeping their own app surfaces.

#### Light themes are legible now
- **Fixed washed-out text.** Ivory/Mist secondary/tertiary text sat around 2.5–3.0:1 (the "letters I can barely see" report); every theme now meets shared WCAG contrast floors, verified by a new checker (`scripts/checkThemeContrast.cjs`).
- **Fixed dark artifacts bleeding into light themes** — Ivory, Mist and the rebuilt light themes no longer inherit dark-only values, so info text, lineage/ER nodes (were near-black), file icons and scrollbars are all correct.
- **Data Flow (chains) nodes are readable in light mode** — node colors derive from the theme's surfaces instead of hardcoded dark values.

#### Accents work on every theme
- **Picking an accent now applies on Nord, Dark Islands, and the light themes** — previously the theme's built-in accent silently won and your pick did nothing. Each theme's default accent now yields to a user-picked one. Sober accents got proper light-mode ramps (≥4.5:1) so they're legible on light backgrounds.

#### Under the hood
- A **mode layer** (`.mode-light` / `.mode-dark`) supplies light-vs-dark values to every theme of that mode, so light themes without the `light-theme` class no longer fall through to dark defaults.
- **Single source of truth** for accent derivation (one `color-mix` derivador per mode; accents set only their hue) and for Monaco theming (`client/src/monacoTheme.js`, `client/src/theme.js`). Removed ~35 phantom tokens (panels that rendered with no background/border), dead tokens, and the orphaned `update_css.cjs` generator.

---

## [3.5.0] — 2026-07-04

### Report Flow: editable Word/PowerPoint export + a visual deck studio

Local analysis is meant to be shared. This release adds two ways out of AmoxSQL that stay editable in the tools people actually present with — and a richer Markdown editor underneath.

#### Notebook → Word (.docx)
- **Export any notebook to a native, editable `.docx`** — text cells become styled paragraphs (headings, lists, bold/italic/code, blockquotes, links), result tables become **native Word tables** (with real borders and column widths), and charts export as high-resolution images **forced to the light theme** and **sized to match how you resized the cell** in the notebook.

#### Report Flow — `.amoxdeck` decks with refreshable charts → PowerPoint (.pptx)
- **New `.amoxdeck` file type** — markdown-first "decks": slides separated by `---`, a few simple layouts (`title`, `content`, `content-chart`, `chart-full`, `two-col`), and charts embedded by referencing a saved `.amoxvis` — so the chart's **SQL travels with the deck**.
- **Refresh all** re-runs every chart's query (with the deck's `{{variables}}`) against current data — a saved deck is never stale, without redoing the analysis.
- **Export to PowerPoint** builds **native, editable charts** (bar/line/area/pie/donut/combo) from the query data — double-click them in PowerPoint to edit the data grid — with a toggle to export as an image for pixel-exact fidelity. Text → native text boxes, tables → native tables.
- **Report Flow Studio** — a visual editor that lives inside the deck's own tab (not the global sidebar): edit **one slide at a time** with click-to-edit text, a **Layouts** gallery with previews, a **Charts** picker that inserts a chart into the active slide, and a **Slides** outline to navigate/reorder. The `.amoxdeck` markdown is just the storage format — you never edit it by hand.

#### Richer Markdown editor
- The `.md` editor gained a real preview: syntax-highlighted code with copy, callouts, KaTeX math, a table of contents with anchors and internal links, Mermaid diagrams with fullscreen, centered/width-toggle images, and paste-to-embed images.

#### Fixes
- **Autocomplete no longer floods the console (and lags typing) in multi-cell notebooks** — completions now route to the editor/worker that owns each cell's document, instead of the first-mounted cell answering with the wrong AST. Autocomplete also survives closing that first cell.
- **Deep Dive no longer warns on duplicate React keys** when the agent revisits a step or re-creates its plan.

---

## [3.4.1] — 2026-06-29

### Built-in AI skills now ship with the app

#### Fixes
- **Starter skills are now bundled.** The 14 built-in analysis skills (EDA, data quality, SQL optimization, time series, cohort comparison, metric investigation, data storytelling, and the engineering/pipeline set) are now packaged with the installer and **available in every project out of the box** — no setup wizard required. Previously they only existed in the source repo and never reached an installed copy. Project-level skills in `agent/skills/` still override the built-ins by id.

---

## [3.4.0] — 2026-06-29

### Use AI without an API key — through any external AI chat

Don't have an API key or Ollama? Take AmoxSQL's analysis knowledge to whatever AI chat you already use at work, and bring queries and charts back in.

#### Downloadable Skills
- **AmoxSQL Data Skill** (DuckDB SQL analyst) and **AmoxSQL Data & Viz Skill** (also designs Story Flow charts) — download from **Settings → AI → Skills** and upload to any external AI chat.
- The advanced skill knows every chart type and **recommends the best one** for your data; its chart-config reference is auto-derived from the app so it never drifts.

#### Export for AI
- New **"Export for AI"** action generates a context document (schema + data sample + optional statistical profile) ready to paste into an external chat.
- Available from the **results toolbar** and the **File Explorer** context menu for CSV, TSV, JSON, Parquet and Excel files. **Excel** files show a sheet selector.

#### Charts back into Story Flow
- Story Flow gains **"Paste JSON from AI"** — paste an AI-generated chart configuration and it renders against your loaded data, with light validation of the referenced columns.

#### Discovery
- When no AI is configured, the AI sidebar now explains the downloadable-Skill workflow and links to it.

---

## [3.3.0] — 2026-06-27

### A real execution-plan viewer and a profiler that tells the story

Two analysis tools got a major upgrade: the query plan now shows what actually happened (not just estimates) with optimization tips, and the data profile reads like a guided report instead of a wall of numbers.

#### Query execution plan
- **Estimated vs. Actual** toggle — *Actual* runs `EXPLAIN ANALYZE` to show **real per-operator timing and row counts** (read-only queries only).
- **Readable tree** — friendly operator names ("Read CSV", "Group & aggregate", "Sort"), the slowest step highlighted, and estimate-vs-actual mismatches flagged.
- **Metrics & phase breakdown** — total latency, rows, peak memory, bytes read, plus a Planning · Execution · I/O bar that reveals whether a query is compute- or I/O-bound.
- **Cost view** (operators sorted by time) and a **Graph view** (the plan as a DAG).
- **Optimization hints** — plain-language suggestions (stale-stats estimates, full scans, filter pushdown, expensive sorts, cross products, disk spills, I/O-bound reads).
- **Optimize with AI** — hand the query and its plan to the assistant for tailored advice.

#### Data profile — storytelling redesign
- **Headline verdict** in plain language, a **scorecard** (rows, columns, completeness, duplicates, findings), and a ranked **findings** list with *why it matters* + a suggested action.
- **Compact columns overview** with semantic types (Identifier, Number, Category, Date, Email…), distribution sparklines, missing-value bars, and click-to-expand detail.
- **Plot** a column → opens a new editable chart with a purpose-built query (top values, histogram, or time series). **Narrate with AI**, and **export** the report as HTML or PDF.
- **Richer detection** — real outlier counts, email-by-value typing, date range and gap detection, and candidate composite keys.

#### Fixes
- Toasts now have a close button and always auto-dismiss (the "unsaved draft" prompt no longer gets stuck).
- The AI composer grows as you type and when a prompt is inserted for you.

---

## [3.2.0] — 2026-06-26

### Snappier UI and a smarter SQL editor

A performance and editor pass: the interface feels instant even with heavy charts open, and SQL completion is faster, better ranked, and understands more of your query.

#### Performance
- **Instant panel switching** — the editor and sidebar panels are memoized, so changing activity-bar tabs no longer re-renders the whole IDE.
- **Smooth scrolling over heavy charts** — sidebar and modal scrollers get their own compositor layer; scrolling no longer repaints a fullscreen chart behind them.
- **No more blur cost** — every backdrop blur was removed in favor of a (slightly darker) dim, eliminating compositing jank on modals and overlays.
- **Fluid AI panel** — the assistant panel now opens by revealing a fixed-width layer instead of reflowing its content frame-by-frame.
- **Steadier charts** — chart redraws are debounced during sidebar animations, and the fullscreen chart no longer forces an oversized GPU layer (fixes scrollbar stutter).

#### SQL completion
- **Faster and better ranked** — completions are filtered and re-ranked in place as you type (no per-keystroke round-trip), so the right item surfaces sooner.
- **Context-aware ranking** — columns and aliases in scope rank above keywords; the item you used last for a prefix is pre-selected; columns already used in the statement are boosted (e.g. a `SELECT` column repeated in `GROUP BY`).
- **Robust clause detection** — recognizes the clause even on DuckDB file-based queries (`FROM 'data.csv'`), so functions no longer leak into `GROUP BY`.
- **CTE & subquery columns** — the editor now resolves the real output columns of CTEs and `FROM`-subqueries through the engine, including derived columns like `SELECT a + b AS total`.
- **Less noise** — dbt/Jinja helpers only appear in templated files; the DuckDB function catalog is prefetched so the first suggestion is complete.

---

## [3.1.0] — 2026-06-26

### Data Flow — new nodes, clearer organization, in-app docs, and studio identity

The visual pipeline studio gains new node types, a reorganized palette, per-node documentation, and a guide with a first-run tour. Documents are still chains (`.sqlchain`); the studio is now presented as **Data Flow**, parallel to Story Flow for visualizations.

#### New nodes
- **Date / Time** — parse, extract, truncate, format, add/subtract, diff and age in a single node.
- **Flatten / Unnest** — JSON fields → columns, or arrays → rows.
- **Cloud Bucket** — read CSV/Parquet/JSON from S3 or GCS storage.
- **Google Sheet** — read a sheet (and optional tab) into a table.
- **AI Enrich** — apply the active AI model per row: classify, extract, summarize, redact PII, or a custom instruction.

#### Enhanced nodes
- **Join** — composite keys (multiple `left = right` column pairs).
- **Group & Aggregate** — `HAVING` plus `COUNT DISTINCT`, percentile, median, stddev, variance, `STRING_AGG`, `LIST`, first/last.
- **Filter** `BETWEEN`, **Clean** regex-extract / split / normalize, **Sample** stratified.
- **Add Column** — no-code expression builder (insert columns and function templates).
- **Export** — write to S3/GCS destinations and partitioned output (`PARTITION_BY`).

#### Organization & in-app documentation
- Palette reorganized into 9 intent-based groups: Data Sources, SQL, Filter & Order, Columns, Clean & Format, Reshape & Aggregate, Combine & Enrich, Output, Quality & Control.
- Every node carries built-in docs — a "?" on each palette item opens a reference popover, and a new **Info** tab in the node config panel shows the same documentation in context.

#### Studio identity
- The visual editor is presented as **Data Flow** (a breadcrumb `Data Flow / <document>` in the toolbar).
- In-app **"What is Data Flow?"** guide + first-run tour, plus a **Settings → Data Flow** reference page — consistent with Story Flow.

---

## [3.0.0] — 2026-06-25

### Deep Dive — full redesign + artifact reference layer

A major overhaul of the Deep Dive experience: the agent now communicates its work step by step, and the user can point at any artifact it produced and converse about it.

#### Deep Dive redesign
- **3-region window**: chat (left, with input + conversation context) · step inspector (center) · fixed right bar (Plan + Artifacts), splitting the remaining space 50/50.
- **Conversations moved to the left sidebar**; Deep Dive opens in its own tab.
- **Inspector grouped by plan step in execution order**, each step showing its conclusion, readable SQL + result table, inline charts, and its reasoning.
- **Final synthesis (NarrativeCard) rendered in the chat**, not the inspector.
- Fixes: "+" no longer opens duplicate conversations; long plans continue correctly; context consolidated to the input.

#### Artifact reference layer ("Ask about this")
- Reference any chart, query, plan step or finding and ask about it — the artifact is packaged as turn context (rehydrated server-side from the query cache by `queryId`).
- `@`/`#` mention autocomplete for session artifacts; quick-actions (Explain · Redo differently · Go deeper · Validate); select text/number → floating "Ask about this".

#### UX & robustness fixes
- `.amoxvis` export now uses the canonical flat shape, so the opened chart matches the preview; chart action renamed to **"Open in Story Flow"**.
- Horizontal bar value labels no longer clipped in the inspector.
- Transcript scroll position remembered per conversation.
- **Stall watchdog in the agentic loop**: a frozen model stream is aborted after 90s of silence and the plan resumes, instead of hanging forever.
- Labeled **"Context for this conversation"** bar docked above the input; consistent spacing in the agent message bubble.

---

## [2.2.0] — 2026-05-06

### Data Diving — Agentic Loop v2

The biggest update to Data Diving since its introduction. The agent now behaves like a real analyst partner instead of a rigid script executor.

#### New Features

**Agentic Loop v2**
- **Dynamic iteration budget**: plan complexity drives the max iterations ceiling (steps × 3, clamped to [15–50]). A 10-step analysis no longer hits the 15-iteration wall mid-way.
- **Continue button on loop exhaustion**: when the agent runs out of iterations inside an active plan, it pauses instead of silently warning. The user sees a banner with plan progress and can continue with one click, preserving all context.
- **Plan persistence across turns**: plans survive follow-up messages and continuation requests. The agent picks up from the last completed step, not from zero.
- **build_notebook update mode**: `build_notebook` now supports `mode="update"` to append new sections to an existing `.sqlnb` file. The agent can build the analysis document incrementally across multiple turns.

**DataDiving Agent Behavior**
- **Conversation State Awareness**: the agent now explicitly distinguishes NEW analysis requests from FOLLOW-UPs. On follow-ups it skips re-profiling, re-attaching files already in context, and re-running the full EDA — it jumps directly to the relevant query or chart and references prior findings.
- **Flexible Analysis Patterns**: EDA playbooks rewritten as descriptive guides (not rigid step sequences). Each pattern declares what questions it answers, which tools are relevant, what to skip if already done, and key decisions — giving smaller models room to adapt instead of mechanically following scripts.
- **build_notebook on demand only**: `build_notebook` is no longer auto-called at the end of every EDA. Notebooks are created only on explicit user request ("create a notebook", "save this analysis").
- **create_plan threshold**: default is always "plan for analyses requiring 3+ steps"; only two explicit exceptions (conversational follow-ups, single query+chart answers). Removes the ambiguous "rule of thumb" that caused smaller models to skip planning for full EDAs.

**Infrastructure**
- **Dynamic port assignment**: the Express server prefers port 3001 but automatically falls back to an OS-assigned port if 3001 is busy. No more startup failures in multi-app environments. The actual port is communicated to the renderer at runtime via `process.parentPort`.
- **AI schema initialized at startup**: `amoxsql_ai` schema is created on the server's default in-memory DB at startup, not only when a project DB is connected. DataDiving conversations now persist from the first message regardless of whether a project is open.
- **ConversationList auto-refresh**: the conversation list in the left panel updates immediately when a new conversation is created, without requiring a search change or page reload.

#### Bug Fixes
- Fixed `ReferenceError` in `buildContinuationPrompt` after a rename — the `maxIterations` parameter was renamed but body reference wasn't updated, silently breaking plan execution.
- Fixed unescaped backticks inside template literal in `modes.js` that caused `SyntaxError: Unexpected identifier 'path'` at server startup.
- Fixed malformed template literals in `SettingsModal` after `API_BASE` migration.
- Added `strictPort: true` to Vite dev config to surface port conflicts immediately instead of silently switching ports.

---

## [2.1.1–2.1.5] — 2026-03

### Major Features (since 2.1.1)

**Chains v2 — Visual DAG Builder**
- 7 new node types added (SQL Exec, Notebook, DDL Table, Data Quality, Visualization, Transform, Export)
- SSE-based execution logs with real-time streaming per node
- Schema validation on connections, node preview panel, template library
- File picker integration for data source nodes

**AI Improvements**
- `source_query_id` on findings — every AI finding is now linked to the query that produced it, enabling verification and preventing hallucinated metrics
- Join sanity-check: warns when a JOIN produces unexpected row expansion (fanout detection)
- SQL self-correction loop: agent retries failed queries with error hints before surfacing to the user
- Vertex AI ADC support: Google Cloud Application Default Credentials for enterprise Gemini usage
- MiniMax provider added (M2.7, M2.5, M2-Her)
- Improved analytical communication style and notebook quality in DataDiving

**Design System**
- Full oklch-based CSS token architecture (30+ design tokens, consistent color math)
- Dark Islands theme + Islands Blue accent color
- 8 themes total: Obsidian, Onyx, Carbon, Graphite, Nord Dark, Ivory, Mist, Light

**DataDiving**
- Fixed notebook redirect loop: switching back to the DataDiving tab no longer re-opens the last notebook
- `processedArtifactsRef` pre-populated on mount to prevent re-opening existing artifacts

**Other**
- Project management API: backend endpoints + frontend for project open/switch/Git operations
- AI context handling: drag tables/files into DataDiving context panel, persisted per conversation

---

## [2.1.0] — 2026-01

- Data Diving mode introduced: full 3-column agentic analysis panel
- AI Assistant sidebar separated from Data Diving
- AgentPlanPanel: real-time plan progress visible to user
- Session artifacts (notebooks, charts, vault entries) tracked per conversation
- Conversation history with search, star, delete, pagination
- Agentic loop v1: create_plan → execute → update_plan → final_answer protocol
- NarrativeCard: structured final_answer rendered as analysis card with findings, tldr, suggestions

---

## [2.0.0] — 2025-10

- Initial public release
- Electron + React + Express + DuckDB architecture
- Monaco Editor SQL IDE with autocomplete, CTE debugger, execution plan
- SQL Notebooks (.sqlnb) with markdown + code cells
- DataVisualizer: 12+ chart types via Recharts
- DataProfiler: statistical profiling, null rates, distributions, correlation heatmap
- DBT integration: model editor, schema.yml generator, DAG lineage view
- AI sidebar: Ollama + Gemini provider support, tool-calling, conversation history
