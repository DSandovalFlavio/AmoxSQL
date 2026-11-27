// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Cómo se escriben los textos de la interfaz (sistema de diseño, regla 2).
 *
 * Había botones en dos estilos («Add Column» junto a «Add layer»), «...» ×83
 * junto a «…» ×256 y textos terminados en «!». La regla
 * (`docs/dev/guia_sistema_de_diseno.md` §2): mayúscula sólo al inicio y en los
 * nombres propios (AmoxSQL, DuckDB, Data Flow, Story Flow…, los nombres de los
 * pasos de Data Flow), «…» siempre, sin «!». El detector y su lista de nombres
 * propios están en `scripts/lib/textosDeInterfaz.cjs`; con `--aplicar` corrige.
 *
 * Que no haya español lo vigila `probarTextosEnIngles.mjs`.
 *
 *   node scripts/probarTextos.mjs
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { auditarTextos } = require('./lib/textosDeInterfaz.cjs');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { hallazgos } = auditarTextos(path.join(RAIZ, 'client', 'src'));

let mal = 0;
const QUE = {
    title: 'textos con mayúscula en cada palabra (Title Case) en vez de sólo al inicio',
    puntos: 'textos con «...» en vez de «…»',
    exclama: 'textos que terminan en «!»',
};
for (const [k, lista] of Object.entries(hallazgos)) {
    const unicos = [...new Set(lista)];
    if (!unicos.length) { console.log(`  ok   0 ${QUE[k]}`); continue; }
    mal++;
    console.log(`  MAL  ${unicos.length} ${QUE[k]}:`);
    for (const h of unicos.slice(0, 15)) console.log(`         ${h}`);
    console.log('       Corrige con: node scripts/lib/textosDeInterfaz.cjs client/src --aplicar');
    console.log('       (si es un nombre propio, añádelo a PROPIOS o FRASES en ese archivo).');
}
console.log(`\n${3 - mal} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
