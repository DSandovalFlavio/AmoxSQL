/**
 * Una celda de datos (sistema de diseño S4): la misma en la tabla de
 * resultados, la vista previa de una tabla, los pasos de Data Flow, el Canvas,
 * el chat y comparar.
 *
 *   <td className={claseDeCelda(tipo)}><Celda valor={v} tipo={tipo} /></td>
 *
 * - El número, con el separador de miles de la máquina y los decimales de su
 *   tipo (`utils/formatoCelda.js`); un DOUBLE redondeado lleva el valor exacto
 *   en el título.
 * - `claseDeCelda(tipo)` → `celda-num` para las columnas numéricas: a la
 *   derecha y con cifras de ancho fijo, para que se comparen de un vistazo.
 *   Va también en el <th> de esa columna.
 * - NULL siempre igual: «NULL», tenue y en cursiva (`celda-nula`).
 */
import { esNumerica, necesitaTitulo, textoDeCelda } from '../../utils/celda.js';

export const claseDeCelda = (tipo) => (esNumerica(tipo) ? 'celda-num' : '');

export function Celda({ valor, tipo }) {
    const texto = textoDeCelda(valor, tipo);
    if (texto === null) return <span className="celda-nula">NULL</span>;
    if (necesitaTitulo(valor)) return <span title={String(valor)}>{texto}</span>;
    return texto;
}
