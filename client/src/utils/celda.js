/**
 * Cómo se lee un valor de datos en CUALQUIER tabla de la app (sistema de
 * diseño S4, docs/dev/guia_sistema_de_diseno.md §4). Antes cada tabla pintaba
 * a su manera: la de resultados formateaba por tipo, la vista previa de una
 * tabla con `String(v)`, la de Data Flow escribía «null» en minúsculas y la
 * tarjeta del Canvas usaba `toLocaleString` con otro criterio.
 *
 * Pura (sin React): la usan `components/base/Celda.jsx` y las pruebas.
 *
 * - `textoDeCelda(valor, tipo)`: el texto (null si es NULL: eso lo pinta Celda).
 * - `esNumerica(tipo)`: si la columna se alinea a la derecha con cifras de ancho fijo.
 * - `tipoDeColumna(filas, columna)`: el tipo cuando la tabla no lo sabe (una
 *   vista previa), deducido de los valores: enteros → BIGINT, decimales con la
 *   misma escala → DECIMAL(38,n), números de JS → DOUBLE.
 */
import { formatearNumero } from './formatoCelda.js';

const NUMERICO = /^(TINYINT|SMALLINT|INTEGER|INT|BIGINT|HUGEINT|UTINYINT|USMALLINT|UINTEGER|UBIGINT|UHUGEINT|FLOAT|REAL|DOUBLE|DECIMAL(\(\s*\d+\s*,\s*\d+\s*\))?|NUMERIC(\(\s*\d+\s*,\s*\d+\s*\))?|INT[1248]|FLOAT[48])$/i;

export const esNumerica = (tipo) => NUMERICO.test(String(tipo || '').trim());

/** El texto de una celda, o null si es NULL. */
export function textoDeCelda(valor, tipo) {
    if (valor === null || valor === undefined) return null;
    try {
        const numero = formatearNumero(valor, tipo);
        if (numero !== null) return numero;
        if (typeof valor === 'string') {
            // Fechas que llegan como ISO: sin la «T» ni la zona de medianoche.
            if (/^\d{4}-\d{2}-\d{2}T00:00:00(\.000)?Z?$/.test(valor)) return valor.split('T')[0];
            if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?$/.test(valor)) return valor.replace('T', ' ').replace(/(\.000)?Z$/, '');
            return valor;
        }
        if (typeof valor === 'object') return JSON.stringify(valor);
        return String(valor);
    } catch {
        return String(valor);
    }
}

/** ¿Lleva título con el valor exacto? (un DOUBLE que se ve redondeado) */
export const necesitaTitulo = (valor) => typeof valor === 'number' && !Number.isInteger(valor);

/** El tipo de una columna deducido de sus valores, cuando la tabla no lo trae. */
export function tipoDeColumna(filas, columna) {
    let enteros = 0; let numeros = 0; let escala = null; let decimales = 0; let otros = 0;
    for (const f of filas || []) {
        const v = Array.isArray(f) ? f[columna] : f?.[columna];
        if (v === null || v === undefined || v === '') continue;
        if (typeof v === 'number') { if (Number.isInteger(v)) enteros++; else numeros++; continue; }
        if (typeof v === 'string' && /^-?\d+$/.test(v)) { enteros++; continue; }
        const m = typeof v === 'string' && /^-?\d+\.(\d+)$/.exec(v);
        if (m) { decimales++; escala = escala === null ? m[1].length : (escala === m[1].length ? escala : -1); continue; }
        otros++;
        if (otros > 0) return null;
    }
    if (numeros) return 'DOUBLE';
    if (decimales) return escala > 0 ? `DECIMAL(38,${escala})` : 'DOUBLE';
    if (enteros) return 'BIGINT';
    return null;
}

/** Los tipos de todas las columnas: los que trae la tabla o, si no, deducidos. */
export function tiposDeColumnas(filas, columnas, tipos = null) {
    const r = {};
    for (const c of columnas || []) r[c] = (tipos && tipos[c]) || tipoDeColumna(filas, c);
    return r;
}
