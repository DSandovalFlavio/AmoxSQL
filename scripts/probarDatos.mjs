// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Cómo se ven los datos (sistema de diseño, regla 4).
 *
 * Había cuatro tablas con cuatro formas de pintar un número y un NULL: la de
 * resultados formateaba por el tipo (pero sin alinear), la vista previa de una
 * tabla con `String(v)` a la izquierda, la de Data Flow escribía «null» en
 * minúsculas, la tarjeta del Canvas usaba otro redondeo. Ahora todas usan
 * `components/base/Celda.jsx` sobre `client/src/utils/celda.js`.
 *
 * Aquí: lo que hace `utils/celda.js` (formato por tipo, deducir el tipo cuando
 * la tabla no lo trae) y que ninguna tabla pinte su propio NULL ni un número
 * con `String(valor)` en una celda.
 *
 *   node scripts/probarDatos.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { esNumerica, textoDeCelda, tipoDeColumna, tiposDeColumnas } from '../client/src/utils/celda.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(RAIZ, 'client', 'src');

let bien = 0;
let mal = 0;
function comprobar(titulo, real, esperado) {
    const a = JSON.stringify(real);
    const b = JSON.stringify(esperado);
    if (a === b) { bien++; return; }
    mal++;
    console.log(`  MAL  ${titulo}\n       esperado ${b}\n       real     ${a}`);
}

// El separador de miles de la máquina (no se fija: la app usa el del sistema).
const partes = new Intl.NumberFormat().formatToParts(12345.6);
const M = partes.find((p) => p.type === 'group')?.value ?? ',';
const D = partes.find((p) => p.type === 'decimal')?.value ?? '.';

// ── formato por tipo ───────────────────────────────────────────────────────
comprobar('NULL no tiene texto (lo pinta Celda)', textoDeCelda(null, 'INTEGER'), null);
comprobar('un BIGINT que llega como texto lleva miles', textoDeCelda('1234567', 'BIGINT'), `1${M}234${M}567`);
comprobar('un DECIMAL lleva sus decimales', textoDeCelda('5553900.5', 'DECIMAL(18,2)'), `5${M}553${M}900${D}50`);
comprobar('un entero de JS lleva miles', textoDeCelda(1204, 'INTEGER'), `1${M}204`);
comprobar('una fecha a medianoche, sin la hora', textoDeCelda('2024-03-05T00:00:00.000Z', 'DATE'), '2024-03-05');
comprobar('una marca de tiempo, sin la «T» ni la zona', textoDeCelda('2024-03-05T14:30:00Z', 'TIMESTAMP'), '2024-03-05 14:30:00');
comprobar('un objeto, como JSON', textoDeCelda({ a: 1 }, 'STRUCT(a INTEGER)'), '{"a":1}');
comprobar('un texto, tal cual', textoDeCelda('Laptop 14', 'VARCHAR'), 'Laptop 14');

// ── qué columnas son numéricas ─────────────────────────────────────────────
comprobar('numéricas', ['BIGINT', 'DOUBLE', 'DECIMAL(18,2)', 'HUGEINT', 'FLOAT'].map(esNumerica), [true, true, true, true, true]);
comprobar('no numéricas', ['VARCHAR', 'DATE', 'TIMESTAMP', 'BOOLEAN', '', null].map(esNumerica), [false, false, false, false, false, false]);

// ── deducir el tipo (vistas previas sin tipos) ─────────────────────────────
comprobar('enteros → BIGINT', tipoDeColumna([{ x: 1 }, { x: '20' }, { x: null }], 'x'), 'BIGINT');
comprobar('decimales con la misma escala → DECIMAL', tipoDeColumna([{ x: '12.50' }, { x: '3.10' }], 'x'), 'DECIMAL(38,2)');
comprobar('números de JS con decimales → DOUBLE', tipoDeColumna([{ x: 1.5 }, { x: 2 }], 'x'), 'DOUBLE');
comprobar('un texto entre números → sin tipo', tipoDeColumna([{ x: 1 }, { x: 'abc' }], 'x'), null);
comprobar('filas como listas (la foto del Canvas)', tipoDeColumna([[1, 'a'], [2, 'b']], 0), 'BIGINT');
comprobar('los tipos que trae la tabla ganan', tiposDeColumnas([{ x: 1 }], ['x'], { x: 'DOUBLE' }), { x: 'DOUBLE' });

// ── ninguna tabla pinta su propio NULL ni `String(valor)` en una celda ─────
const malos = [];
(function rec(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) { rec(p); continue; }
        if (!e.name.endsWith('.jsx') || p.endsWith(path.join('base', 'Celda.jsx'))) continue;
        const r = path.relative(SRC, p).replace(/\\/g, '/');
        const t = fs.readFileSync(p, 'utf8');
        t.split('\n').forEach((l, i) => {
            if (/['"]NULL['"]\s*[:)]|>NULL</.test(l) && !/'IS', 'NULL'/.test(l)) malos.push(`${r}:${i + 1}  ${l.trim().slice(0, 80)}`);
        });
        for (const m of t.matchAll(/<td\b[^>]*>\s*\{?\s*String\((row|f|fila)\[/g)) malos.push(`${r}  <td>…String(${m[1]}[…])`);
    }
})(SRC);
comprobar('ninguna tabla pinta su NULL ni String(valor) en una celda: usa <Celda>', malos, []);

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
