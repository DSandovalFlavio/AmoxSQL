// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Las capas: qué va encima de qué (sistema de diseño, regla 1).
 *
 * Había 40 valores de `z-index`, de 0 a 100 000, y los avisos (9999) quedaban
 * debajo de once diálogos (10000). Ahora:
 * - de 100 para arriba sólo se escribe una capa con nombre (`--z-*`, en
 *   `client/src/estilos/01-base.css`); por debajo de 100 cada componente ordena
 *   lo suyo;
 * - las capas guardan su orden: un aviso nunca queda debajo de un diálogo, un
 *   menú se abre encima del diálogo que lo contiene, la barra de título sigue a
 *   mano con un diálogo abierto;
 * - las sombras de elevación usan `--shadow-sm/md/lg` (siguen el tema: en uno
 *   claro, una sombra negra escrita a mano es una mancha).
 *
 * Fuera: la bienvenida (no se toca) y las láminas de Report Flow (contenido).
 *
 *   node scripts/probarCapas.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(RAIZ, 'client', 'src');
const FUERA = [/^components\/welcome\//, /WelcomeScreen\.jsx$/, /^estilos\/13-bienvenida\.css$/];
const FUERA_SOMBRAS = [...FUERA, /^components\/deck\//, /DataVisualizer\/DataVisualizer\.jsx$/];

let bien = 0;
let mal = 0;
function comprobar(titulo, ok, detalle = '') {
    if (ok) { bien++; console.log(`  ok   ${titulo}`); return; }
    mal++;
    console.log(`  MAL  ${titulo}${detalle ? `\n${detalle}` : ''}`);
}

const archivos = [];
(function rec(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) rec(p);
        else if (/\.(css|jsx?)$/.test(e.name)) archivos.push(p);
    }
})(SRC);
const rel = (p) => path.relative(SRC, p).replace(/\\/g, '/');

// ── ningún número de capa global escrito a mano ────────────────────────────
const altos = [];
for (const f of archivos) {
    const r = rel(f);
    if (FUERA.some((x) => x.test(r))) continue;
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        const m = /z-?[iI]ndex\s*:\s*'?(\d+)/.exec(l);
        if (m && +m[1] >= 100) altos.push(`       ${r}:${i + 1}  ${l.trim().slice(0, 80)}`);
    });
}
comprobar('de 100 para arriba, sólo capas con nombre (var(--z-…))', !altos.length,
    `${altos.join('\n')}\n       Usa la capa de lo que hace el elemento: docs/dev/guia_sistema_de_diseno.md §1.`);

// ── las capas existen y guardan su orden ───────────────────────────────────
const base = fs.readFileSync(path.join(SRC, 'estilos', '01-base.css'), 'utf8');
const z = {};
for (const m of base.matchAll(/--z-([\w-]+)\s*:\s*(\d+)/g)) z[m[1]] = +m[2];
const nombres = ['flotante', 'arrastre', 'dialogo', 'dialogo-encima', 'ventana', 'menu', 'tour', 'aviso', 'tooltip', 'presentacion'];
const faltan = nombres.filter((n) => z[n] === undefined);
comprobar('las diez capas están definidas', !faltan.length, `       faltan: ${faltan.join(' ')}`);
if (!faltan.length) {
    const orden = (a, b, por) => comprobar(`${a} por encima de ${b} (${por})`, z[a] > z[b], `       --z-${a} ${z[a]} ≤ --z-${b} ${z[b]}`);
    comprobar('todas de 100 para arriba (por debajo es de cada componente)', nombres.every((n) => z[n] >= 100));
    orden('dialogo', 'flotante', 'un diálogo tapa lo flotante');
    orden('dialogo-encima', 'dialogo', 'confirmar dentro de un diálogo');
    orden('ventana', 'dialogo-encima', 'la barra de título sigue a mano');
    orden('menu', 'ventana', 'los menús de la barra de título se ven');
    orden('aviso', 'menu', 'un aviso nunca queda tapado');
    orden('aviso', 'dialogo-encima', 'el fallo que había: avisos bajo los diálogos');
    orden('tooltip', 'aviso', 'el tooltip de un aviso');
    orden('presentacion', 'tooltip', 'la presentación cubre la ventana');
}

// ── usos: cada var(--z-x) es una capa que existe ───────────────────────────
const desconocidas = [];
for (const f of archivos) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/var\(--z-([\w-]+)\)/g)) if (z[m[1]] === undefined) desconocidas.push(`${rel(f)} --z-${m[1]}`);
}
comprobar('cada var(--z-…) usado existe', !desconocidas.length, desconocidas.map((d) => `       ${d}`).join('\n'));

// ── sombras de elevación: del tema ─────────────────────────────────────────
const NEGRO = String.raw`(?:rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*[\d.]+\s*\)|rgb\(\s*0\s+0\s+0\s*\/\s*[\d.]+%?\s*\)|oklch\(\s*0\s+0\s+0\s*\/\s*[\d.]+%?\s*\))`;
const UNA = new RegExp(String.raw`^0\s+\d+px\s+\d+px\s+` + NEGRO + String.raw`(\s*!important)?$`);
const sombras = [];
for (const f of archivos) {
    const r = rel(f);
    if (FUERA_SOMBRAS.some((x) => x.test(r))) continue;
    const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/(?:box-shadow\s*:\s*([^;}\n]+))|(?:boxShadow\s*:\s*'([^']+)')/g)) {
        const v = (m[1] ?? m[2]).trim();
        if (UNA.test(v) || /var\(--shadow-(sm|md|lg),/.test(v)) sombras.push(`       ${r}  ${v}`);
    }
}
comprobar('las sombras de elevación son --shadow-sm/md/lg', !sombras.length, sombras.join('\n'));

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
