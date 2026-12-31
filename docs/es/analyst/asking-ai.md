# Preguntar a la IA en Analyst

**🌐 [English](../../en/analyst/asking-ai.md) · Español**

> Escribes la pregunta con tus palabras y la IA contesta con pasos, los mismos que harías con clics. Nada cambia hasta que lo aceptas, y siempre ves qué se envía.

<img src="../../images/analyst/proposal.png" alt="La IA propone tres pasos para sacar el porcentaje de cada región, con Apply, Keep as a new answer y Discard" width="100%" />

## Qué es

La IA **no calcula**: propone los pasos y los números los saca el motor, en tu máquina. Por eso puedes revisar cómo salió cada cifra y corregir un paso con un clic.

Es opcional. Sin configurarla, Analyst funciona entero con clics.

## Configurarla

La primera vez, **Set up AI** pregunta dos cosas:

1. **Dónde corre.** Un **modelo en la nube**, con tu propia clave (se pone en **Settings › AI**), o **en esta máquina** con Ollama.
2. **Qué puede ver** un modelo en la nube:

| Nivel | Qué recibe además de tu pregunta |
|---|---|
| **Only file and column names** | Los nombres. Arma los pasos, pero no puede decirte qué dicen los números |
| **Names and 5 sample rows** *(el de serie)* | Los nombres y 5 filas de cada archivo. Entiende mejor tus datos y no ve los resultados |
| **The results too** | También hasta 50 filas del resultado que estás mirando, para explicarlo |

La línea **bajo la caja** dice en cada momento quién recibe qué. Los demás archivos del proyecto van sólo por su nombre: si la IA necesita uno, te lo pide.

Si el workspace tiene una [política de IA](../user-guide/workspaces.md), manda sobre esta elección. Lo elegido vale para Analyst; el Assistant y Deep Dive de Studio tienen lo suyo.

## Cómo usarlo

### Preguntar
Escribe en la caja, también desde la pantalla de inicio sin haber abierto nada. Sobre la caja están los archivos de los que va la pregunta: quítalos o añade otros con **Add a file**.

La respuesta llega como una **propuesta**: ves el resultado antes de aceptarlo y **Before / Proposal** lo compara con lo que tenías.

- **Apply to this answer** la pone en la respuesta abierta.
- **Keep as a new answer** la guarda aparte.
- **Discard** la descarta. También puedes escribir qué cambiarle.

**Ctrl+Z** también deshace lo que aplicaste.

### Deep Dive, para un «por qué»

<img src="../../images/analyst/deep-dive-plan.png" alt="Un plan de Deep Dive de tres partes, con el permiso para ver los resultados apagado" width="100%" />

Una pregunta como «¿por qué cayeron las ventas?» no cabe en una tabla. La IA propone entonces un plan de hasta cinco partes; también lo pides tú con **Deep Dive**, en la caja. Quita las partes que no quieras y pulsa **Start Deep Dive**. Antes, no se ejecuta nada, y dice cuántas llamadas hará más o menos.

Cada parte queda como una respuesta más de la sesión, con sus pasos, y las que ya tenías no cambian.

<img src="../../images/analyst/deep-dive.png" alt="Un Deep Dive terminado: la conclusión arriba y cada hallazgo como una respuesta" width="100%" />

**Para que escriba la conclusión tiene que ver los resultados**, y eso es un permiso aparte que viene apagado: *Let it see the results of this Deep Dive*. Sin él, tienes todas las tablas y sacas tú la conclusión; puedes pedirle que la escriba después.

Las cifras de ese texto se comparan con las tablas, y si alguna no aparece en ellas, lo dice. Si más tarde cambia un resultado, avisa de que el texto se escribió antes.

## Referencia

| Cosa | Detalle |
|---|---|
| Qué puede hacer la IA | Proponer pasos, contestar con un texto, proponer un Deep Dive o pedir un archivo. No escribe archivos ni cambia nada por su cuenta |
| Si propone algo que no se puede calcular | AmoxSQL lo comprueba antes de enseñártelo y le pide corregirlo una vez |
| Gasto | Cada pregunta es una llamada a tu proveedor, o dos si tuvo que corregir. Un Deep Dive, una por parte y otra para la conclusión |
| Dónde se guarda | La conversación va con la sesión, en `.amoxsql/analyst/`. La configuración, en `config.json` |

## Tips y gemas

- **Lee los pasos antes de aplicar.** «Importe» puede no ser la columna que tenías en mente.
- **Nombra las cosas como en tu archivo:** «importe por región» acierta más que «cómo vamos».
- **¿Datos sensibles?** Usa *Only file and column names*, o un modelo en tu máquina.
- **Ver la charla:** el botón de la conversación, arriba a la derecha, enseña todo lo que se preguntó en la sesión.

## Relacionado

- [Analyst](analyst.md)
- [Proveedores y modelos](../ai/providers-and-models.md) · [Deep Dive de Studio](../ai/deep-dive.md)
- [Workspaces](../user-guide/workspaces.md) · [Local-first](../concepts/local-first.md)
