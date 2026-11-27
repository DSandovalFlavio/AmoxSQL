// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Cargando, vacío, error (sistema de diseño, regla 3).
 *
 * Había 25 textos de carga sueltos, 13 clases de giro con duraciones de 0.9 a
 * 2 s, 73 diseños de estado vacío y un error pintado `color: 'red'`. Ahora hay
 * tres componentes (`client/src/components/base/Estados.jsx`: Cargando, Vacio,
 * Fallo) y una sola clase de giro (`.girando`). Esta suite vigila:
 * - una sola animación de giro y ninguna clase de giro vieja;
 * - ningún «Loading…» suelto fuera de <Cargando> (salvo las excepciones de abajo);
 * - ningún error con un color escrito a mano;
 * - las clases de estado vacío que quedan no suben (techo; bajan al convertirlas).
 *
 *   node scripts/probarEstados.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TECHO_VACIOS = 64;
// «Loading…» que no es un estado de un sitio: la pantalla de arranque del
// motor de IA (un icono grande, su propia composición) y una <option>.
const CARGA_PERMITIDA = [/ai[\\/]AiAssistantPanel\.jsx$/, /ai[\\/]AiDivingPanel\.jsx$/, /ExportAiContextModal\.jsx$/];
const VIEJAS = ['stg-spin--muted', 'ai-tool-spinner', 'chain-node-spin', 'amox-spin', 'ext-spin', 'dbt-spin', 'git-spin', 'stg-spin', 'mde-spin', 'spinning', 'lote-gira', 'spin'];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(RAIZ, 'client', 'src');
const FUERA = [/welcome[\\/]/, /WelcomeScreen\.jsx$/];
const js = [];
const css = [];
(function rec(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) rec(p);
        else if (/\.jsx?$/.test(e.name)) js.push(p);
        else if (e.name.endsWith('.css')) css.push(p);
    }
})(SRC);
const rel = (p) => path.relative(SRC, p).replace(/\\/g, '/');
const leer = (p) => fs.readFileSync(p, 'utf8');

let bien = 0;
let mal = 0;
function comprobar(titulo, ok, detalle = []) {
    if (ok) { bien++; console.log(`  ok   ${titulo}`); return; }
    mal++;
    console.log(`  MAL  ${titulo}`);
    for (const d of detalle.slice(0, 12)) console.log(`         ${d}`);
}

// ── los componentes ────────────────────────────────────────────────────────
const estados = leer(path.join(SRC, 'components', 'base', 'Estados.jsx'));
comprobar('Cargando, Vacio y Fallo existen', ['Cargando', 'Vacio', 'Fallo'].every((n) => new RegExp(`export function ${n}\\b`).test(estados)));

// ── el giro ────────────────────────────────────────────────────────────────
const giros = css.flatMap((f) => [...leer(f).matchAll(/@keyframes\s+([\w-]+)\s*\{[^}]*rotate\(\s*360deg/g)].map((m) => `${rel(f)} @keyframes ${m[1]}`));
comprobar('una sola animación de giro (@keyframes spin)', giros.length === 1, giros);
comprobar('la clase de giro es `.girando`', /\.girando\s*\{[^}]*animation:\s*spin/.test(leer(path.join(SRC, 'estilos', '01-base.css'))));
const re = new RegExp(`(["'\`\\s])(${VIEJAS.join('|')})(?=["'\`\\s])`);
const viejas = [];
for (const f of js) {
    for (const m of leer(f).matchAll(/className=("[^"]*"|\{[^{}]*\})/g)) if (re.test(m[1])) viejas.push(`${rel(f)}  ${m[1].slice(0, 70)}`);
}
for (const f of css) for (const m of leer(f).matchAll(new RegExp(`\\.(${VIEJAS.join('|')})(?![\\w-])[^{,]*\\{`, 'g'))) viejas.push(`${rel(f)}  .${m[1]}`);
comprobar('ninguna clase de giro vieja (spin, dbt-spin, ext-spin…)', !viejas.length, viejas);

// ── cargando ───────────────────────────────────────────────────────────────
const sueltos = [];
for (const f of js) {
    const r = rel(f);
    if (FUERA.some((x) => x.test(r)) || CARGA_PERMITIDA.some((x) => x.test(r)) || r.endsWith('base/Estados.jsx')) continue;
    leer(f).split('\n').forEach((l, i) => {
        if (/>\s*Loading[^<{]*</.test(l) || /^\s*Loading [^<{=;'"`]*…\s*\r?$/.test(l)) sueltos.push(`${r}:${i + 1}  ${l.trim().slice(0, 70)}`);
    });
}
comprobar('ningún «Loading…» suelto: se usa <Cargando>', !sueltos.length, sueltos);

// ── error ──────────────────────────────────────────────────────────────────
const rojos = [];
// Sólo componentes (.jsx): un .js puede llevar colores de un gráfico, que son datos.
for (const f of js.filter((x) => x.endsWith('.jsx'))) {
    leer(f).split('\n').forEach((l, i) => {
        if (/\bcolor:\s*['"](red|#f00|#ff0000)['"]/i.test(l)) rojos.push(`${rel(f)}:${i + 1}  ${l.trim().slice(0, 70)}`);
    });
}
comprobar('ningún error pintado con un color escrito a mano (se usa <Fallo>)', !rojos.length, rojos);

// ── vacío ──────────────────────────────────────────────────────────────────
const clasesVacio = new Set();
for (const f of css) for (const m of leer(f).matchAll(/^\.([a-z0-9_-]*(?:empty|vacio|vacia)[a-z0-9_-]*)\s*\{/gm)) clasesVacio.add(m[1]);
const n = clasesVacio.size;
comprobar(`clases propias de estado vacío: ${n} (techo ${TECHO_VACIOS}${n < TECHO_VACIOS ? `; bajó: pon TECHO_VACIOS = ${n}` : ''})`, n <= TECHO_VACIOS,
    ['Usa <Vacio> de components/base/Estados.jsx en vez de una clase nueva.']);

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
