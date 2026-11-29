// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * La retícula no se ensancha (arquitectura visual, F0).
 *
 * `docs/dev/guia_arquitectura_visual.md` fija lo único que se puede escribir:
 * espacios de la escala de 4 px (2 y 6 dentro de un control), siete tamaños de
 * letra, cinco radios y una sola receta para lo que va en mayúsculas. Hoy la app
 * tiene mucho fuera de eso; no se persigue de golpe. Esta suite es el
 * trinquete, como `probarEstilosEnLinea`: cada cuenta tiene un techo; si sube,
 * falla; si baja, dice el número nuevo para bajar el techo. Cada fase del plan
 * (`plan_arquitectura_visual.md`) baja los techos.
 *
 * Fuera: la pantalla de bienvenida (no se toca), las miniaturas de Settings
 * que dibujan una ventana en pequeño y el contenido del usuario (láminas,
 * Markdown renderizado).
 *
 *   node scripts/probarArquitecturaVisual.mjs            las cuentas y los techos
 *   node scripts/probarArquitecturaVisual.mjs --lista    además, dónde está cada caso
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TECHOS = {
    espacio: 4,
    letra: 1,
    radio: 1,
    mayusculas: 0,
};

const ESPACIOS = new Set([0, 1, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48]);
const LETRAS = new Set([11, 12, 13, 14, 16, 20, 24, 32]);   // 32: una cifra grande (KPI)
const TOKENS_DE_LETRA_FUERA = new Set(['2xs', 'xxs', 'mini', '4xl']);
const RADIOS = new Set([0, 4, 6, 8, 12]);
const EXENTOS = [/(^|[\s,>+~])\.ws-/, /\.stg-theme-preview/, /\.stg-layout-preview/];
const ARCHIVOS_EXENTOS = new Set(['estilos/13-bienvenida.css', 'components/deck/deckShow.css']);
// El contenido que diseña el usuario no es chrome (guía §8): las láminas de
// Report Flow (lo que mide en `--u`), el Markdown renderizado, las miniaturas.
const CONTENIDO = /deck-(slide|show|present|portada|kpi|cifra|paso|rank|fila|col|cita|tabla|nota|lamina|titulo|texto|grafico|pie|eyebrow)|mde-preview-body|\.dlp-|\.dsh-/;

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(RAIZ, 'client', 'src');
const archivos = [];
(function rec(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) rec(p);
        else if (e.name.endsWith('.css')) archivos.push(p);
    }
})(SRC);

const casos = { espacio: [], letra: [], radio: [], mayusculas: [] };
const px = (v) => [...v.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((m) => Math.abs(+m[1]));

for (const f of archivos) {
    const rel = path.relative(SRC, f).replace(/\\/g, '/');
    if (ARCHIVOS_EXENTOS.has(rel)) continue;
    const texto = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(texto))) {
        const selector = m[1].trim().replace(/\s+/g, ' ');
        if (selector.startsWith('@') || EXENTOS.some((x) => x.test(selector)) || CONTENIDO.test(selector) || /var\(--u\)/.test(m[2])) continue;
        const donde = `${rel}:${texto.slice(0, m.index + m[1].length).split('\n').length}  ${selector.slice(0, 70)}`;
        for (const d of m[2].split(';')) {
            const i = d.indexOf(':');
            if (i < 0) continue;
            const prop = d.slice(0, i).trim();
            const valor = d.slice(i + 1).trim();
            if (prop.startsWith('--')) continue;   // la definición de un token no es un uso
            if (/^(padding|margin)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(row-|column-)?gap$/.test(prop)) {
                const fuera = px(valor).filter((n) => !ESPACIOS.has(n));
                if (fuera.length) casos.espacio.push(`${donde}  ${prop}: ${valor}`);
            } else if (prop === 'font-size') {
                const fuera = px(valor).filter((n) => !LETRAS.has(n));
                const token = /var\(--text-([\w-]+)\)/.exec(valor);
                if (fuera.length || (token && TOKENS_DE_LETRA_FUERA.has(token[1]))) casos.letra.push(`${donde}  ${valor}`);
            } else if (/^border(-(top|bottom)-(left|right))?-radius$/.test(prop)) {
                const fuera = px(valor).filter((n) => !RADIOS.has(n) && n < 99);
                if (fuera.length) casos.radio.push(`${donde}  ${valor}`);
            }
        }
        // Las MAYÚSCULAS siguen la receta de la etiqueta de sección: 11 px y 0.06em.
        const cuerpo = m[2];
        if (/text-transform\s*:\s*uppercase/.test(cuerpo) && !/etiqueta-seccion/.test(selector)) {
            const tam = /(?:^|[;\s])font-size\s*:\s*([^;!]+)/.exec(cuerpo)?.[1].trim();
            const esp = /letter-spacing\s*:\s*([^;!]+)/.exec(cuerpo)?.[1].trim();
            if ((tam && tam !== 'var(--text-xs)' && tam !== '11px') || esp !== '0.06em') casos.mayusculas.push(`${donde}  ${tam || '-'} · ${esp || '-'}`);
        }
    }
}

const QUE = {
    espacio: 'espacios fuera de la escala (2·4·6·8·12·16·20·24·32…)',
    letra: 'tamaños de letra fuera de 11·12·13·14·16·20·24',
    radio: 'radios fuera de 4·6·8·12·redondo',
    mayusculas: 'MAYÚSCULAS fuera de la receta de la etiqueta (11 px · 0.06em)',
};
const lista = process.argv.includes('--lista');
let mal = 0;
let bajo = false;
for (const k of Object.keys(TECHOS)) {
    const n = casos[k].length;
    if (n > TECHOS[k]) {
        mal++;
        console.log(`  MAL  ${QUE[k]}: ${n} (techo ${TECHOS[k]})`);
        console.log('       Usa la escala de docs/dev/guia_arquitectura_visual.md. Los últimos en el archivo:');
        for (const c of casos[k].slice(-5)) console.log('         ' + c);
    } else {
        if (n < TECHOS[k]) bajo = true;
        console.log(`  ok   ${QUE[k]}: ${n} (techo ${TECHOS[k]})${n < TECHOS[k] ? ` — bajó: pon ${k}: ${n}` : ''}`);
    }
    if (lista) for (const c of casos[k]) console.log('         ' + c);
}

// La etiqueta de sección existe y los tokens de la retícula también.
const base = fs.readFileSync(path.join(SRC, 'estilos', '01-base.css'), 'utf8');
const utilidades = fs.readFileSync(path.join(SRC, 'estilos', '26-utilidades.css'), 'utf8');
const faltan = ['--linea-caja', '--linea-contenido', '--alto-cabecera', '--alto-control', '--alto-fila', '--space-0_5', '--space-1_5']
    .filter((t) => !base.includes(`${t}:`));
if (!/\.etiqueta-seccion\s*\{/.test(utilidades)) faltan.push('.etiqueta-seccion');
if (faltan.length) { mal++; console.log('  MAL  faltan:', faltan.join(' ')); }
else console.log('  ok   los tokens de la retícula y .etiqueta-seccion existen');

if (bajo) console.log('\n  (Bajó alguna cuenta: actualiza TECHOS en este archivo.)');
console.log(`\n${mal ? 'MAL' : 'bien'}: ${mal} fallos`);
process.exit(mal ? 1 : 0);
