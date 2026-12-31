# Analyst

**🌐 [English](../../en/analyst/analyst.md) · Español**

> La vista para mirar tus archivos sin escribir SQL: abres un Excel, haces clic en las columnas y te llevas una tabla, un gráfico o una presentación.

<img src="../../images/analyst/start.png" alt="Analyst recién abierto: los archivos del proyecto, la zona para soltar uno y la caja para preguntar" width="100%" />

## Qué es

AmoxSQL tiene dos vistas del **mismo proyecto**:

| Vista | Para |
|---|---|
| **Studio** | Escribir SQL, construir procesos, gráficos y presentaciones: todas las herramientas |
| **Analyst** | Contestar preguntas sobre tus archivos con clics, o preguntándole a la IA |

Se elige en la pantalla de bienvenida (Studio viene marcado) y se cambia cuando quieras con **Studio / Analyst**, en la barra de título. Cada proyecto recuerda la suya, y ninguna de las dos pierde lo que tenías abierto.

Analyst no es una versión reducida: cada clic escribe un paso, y los pasos son SQL que puedes leer, sacar y seguir en Studio.

## Cuándo usarlo

- Te mandaron un Excel o un CSV y quieres saber qué dice.
- Tienes que juntar dos archivos («las ventas con sus metas») y hoy lo haces con BUSCARV.
- Quieres el mismo resumen cada mes sin rehacerlo.
- Para escribir SQL, un proceso programado o un gráfico muy trabajado, usa Studio.

## Cómo usarlo

### Abrir un archivo
Haz clic en uno de **Files**, suéltalo en la ventana o usa **Browse…**. Abre Excel, CSV, TSV, Parquet y JSON, y se ve por páginas, sea cual sea su tamaño. Se abre como una **sesión** nueva; si ya tienes una delante, el archivo entra en ella como otra respuesta.

Desde Studio, **Open in Analyst** está en el menú contextual de un archivo de datos, de un `.sql` y de una tabla, y en el menú de exportar de una consulta. Siempre empieza una sesión nueva.

**Tus archivos nunca se modifican.** Analyst sólo los lee.

### Preguntar con clics

<img src="../../images/analyst/column-menu.png" alt="El menú de la columna region: resumir, filtrar, ordenar, convertir, renombrar y ocultar" width="100%" />

- **Una columna** ofrece lo que tiene sentido con ella: resumir por ella, sumarla, promediarla, filtrar, ordenar, cambiar su tipo, renombrarla u ocultarla.
- **Una celda** ofrece quedarse con su valor o quitarlo.
- **La barra** tiene lo mismo para empezar de cero: **Filter**, **Summarize**, **Sort**, **Calculate** y **Combine**. En **More** están el resto: primeras filas, repetidos, porcentaje del total, lo mayor de cada grupo, cambio contra la fila anterior, una columna por valor, comparar dos periodos y un paso en SQL.

### Los pasos

<img src="../../images/analyst/steps.png" alt="Tres pasos a la izquierda y el formulario de Combine a la derecha, que avisa de una región sin pareja" width="100%" />

Cada clic queda a la izquierda como un paso escrito en palabras, con las filas que deja.

- **Haz clic en un paso** para cambiarlo y para ver el resultado hasta ahí. Los cambios se aplican al momento.
- **Un paso en ámbar avisa de algo.** Al combinar dos archivos dice cuántas filas se quedaron sin pareja y si alguna se repitió, que es lo que suele inflar un total. Al convertir una columna, cuántos valores no se pudieron leer.
- **Ctrl+Z** deshace lo último, y **Ctrl+Shift+Z** lo rehace.

### Una pregunta, una respuesta
Una sesión tiene tantas respuestas como preguntas. **New answer** empieza otra desde un archivo; **Continue in a new answer**, al pie de una tabla, sigue desde ese resultado y deja la primera como estaba.

### Verlo como gráfico
**Table | Chart** cambia la vista de una respuesta. Analyst elige el tipo según lo que haya (una fecha pide una línea, unos nombres pide barras) y puedes cambiarlo. Si no se puede dibujar, dice por qué.

### Llevártelo
**Export…**, o **Deliverables** a la izquierda, guarda en el proyecto las respuestas que elijas:

| Formato | Qué lleva |
|---|---|
| **Notebook** | Un `.sqlnb` con una celda por respuesta. Da los mismos números que ves |
| **SQL** | Un `.sql` por respuesta, con sus pasos comentados |
| **Report Flow** | Una presentación con una lámina por respuesta, que se refresca con los datos |
| **Word** | Un documento con las tablas y los gráficos |

Nunca sobrescribe un archivo: busca un nombre libre.

### Correr un reporte que alguien preparó

<img src="../../images/analyst/report-form.png" alt="Un reporte con dos campos, ya corrido, y el archivo que dejó" width="100%" />

**Reports** aparece en la barra lateral cuando el proyecto tiene alguno. Es un proceso de [Data Flow](../data-flow/data-flow.md) que alguien preparó en Studio: rellenas el formulario, pulsas **Run** y ves los archivos que dejó. **Look at it here** abre el resultado en una sesión, para seguir preguntando.

Para preparar uno: en Studio, abre el proceso → **⋯ → Open as a form** → marca **Always open this process as a form, and list it in Analyst**.

## Referencia

### Dónde se guarda
Cada sesión es un archivo del proyecto, `.amoxsql/analyst/<id>.json`, que se guarda solo mientras trabajas. Lleva los pasos, no los datos: al abrirla se vuelve a calcular con el archivo de hoy. Se listan en **Sessions**.

### Ver el SQL
**See the SQL**, bajo el título, enseña el de una respuesta. **Show SQL**, arriba, lo deja a la vista en toda la sesión.

Un `.sql` exportado se puede volver a abrir en Analyst con sus pasos. Si lo cambiaste a mano en Studio, lo que cambiaste entra como un paso en SQL: tu texto manda.

## Tips y gemas

- **Si un total no cuadra, mira primero los pasos en ámbar.** Casi siempre es un archivo combinado con filas repetidas o sin pareja.
- **La lista de pasos sirve de explicación:** léela en voz alta y es lo que le hiciste a los datos.
- **Si el archivo cambia en el disco,** la sesión lo nota y se vuelve a calcular.
- **La guía corta está dentro:** *What you can do here*, en la pantalla de inicio, o **Help › Analyst**.

## Relacionado

- [Preguntar a la IA en Analyst](asking-ai.md)
- [Data Flow](../data-flow/data-flow.md) · [Report Flow](../reports/report-flow.md) · [Cuadernos](../notebooks/notebooks.md)
- [Formatos de archivo](../reference/file-formats.md) · [La interfaz](../user-guide/interface.md)
