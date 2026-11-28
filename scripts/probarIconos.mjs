// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Los iconos (sistema de diseño, regla 5).
 *
 * Había 22 tamaños de icono (de 5 a 48 px: 12 ×498, 13 ×441, 14 ×323, 11 ×157,
 * 10 ×98…) y 9 grosores de trazo. La escala (`docs/dev/guia_sistema_de_diseno.md`
 * §5): 12 · 14 · 16 · 20, y 24 · 32 · 48 para lo grande de una página; el trazo
 * de serie, 1.5 en los de 20 o más. El detector y el corrector están en
 * `scripts/lib/iconos.cjs` (`--aplicar` corrige).
 *
 *   node scripts/probarIconos.mjs
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { auditarIconos } = require('./lib/iconos.cjs');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const h = auditarIconos(path.join(RAIZ, 'client', 'src'));

let mal = 0;
for (const [k, que] of [['tamano', 'iconos con un tamaño fuera de 12 · 14 · 16 · 20 · 24 · 32 · 48'], ['trazo', 'iconos con un grosor de trazo cambiado']]) {
    if (!h[k].length) { console.log(`  ok   0 ${que}`); continue; }
    mal++;
    console.log(`  MAL  ${h[k].length} ${que}:`);
    for (const x of h[k].slice(0, 12)) console.log(`         ${x}`);
    console.log('       Corrige con: node scripts/lib/iconos.cjs client/src --aplicar');
}
console.log(`\n${2 - mal} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
