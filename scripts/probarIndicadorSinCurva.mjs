// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Ninguna franja de color a la izquierda de algo redondeado (6.0.2).
 *
 * Un `border-left` grueso de color, o un `box-shadow: inset Npx 0 0`, sobre un
 * elemento con la esquina izquierda redondeada sigue la curva y se ve como una
 * «C» abierta (el archivo abierto en el explorador, la conversación activa, las
 * tarjetas de extensiones…). Lo seleccionado se marca con el fondo del acento;
 * una nota, con su fondo teñido. Una franja recta sólo donde el lado izquierdo
 * no está redondeado (una cita, una línea añadida en el editor).
 *
 * El radio se busca en la misma regla y en las reglas de las clases del
 * selector (también la clase sin su modificador `--x`).
 *
 *   node scripts/probarIndicadorSinCurva.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const archivos = [];
(function recorrer(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) recorrer(p);
        else if (p.endsWith('.css')) archivos.push(p);
    }
})(path.join(raiz, 'client', 'src'));

const reglas = [];
for (const f of archivos) {
    const texto = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(texto))) {
        const linea = texto.slice(0, m.index + m[1].length).split('\n').length;
        reglas.push({ archivo: path.relative(raiz, f), selector: m[1].trim(), cuerpo: m[2], linea });
    }
}

// ¿Alguna esquina izquierda redondeada? (arriba-izquierda y abajo-izquierda)
function izquierdaRedondeada(valor) {
    const v = valor.split('/')[0].trim().split(/\s+(?![^(]*\))/);
    const ai = v[0];
    const bi = v[3] ?? v[1] ?? v[0];
    const cero = (x) => /^0(px|rem|em|%)?$/.test(x);
    return !cero(ai) || !cero(bi);
}

const radioDe = {};
for (const r of reglas) {
    const rad = /border-radius:\s*([^;]+)/.exec(r.cuerpo);
    if (!rad) continue;
    for (const c of r.selector.match(/\.[\w-]+/g) || []) radioDe[c] = rad[1].trim();
}

const malas = [];
for (const r of reglas) {
    const borde = /border-left:\s*([2-9](?:\.\d+)?px)\s+solid/.test(r.cuerpo);
    const sombra = /inset\s+[2-9](?:\.\d+)?px\s+0\s+0\s+(?!-)/.test(r.cuerpo);
    if (!borde && !sombra) continue;
    const propio = /border-radius:\s*([^;]+)/.exec(r.cuerpo);
    let radio = propio ? propio[1].trim() : null;
    if (!radio) {
        for (const c of r.selector.match(/\.[\w-]+/g) || []) {
            radio = radioDe[c] ?? radioDe[c.replace(/--[\w-]+$/, '')] ?? null;
            if (radio) break;
        }
    }
    if (radio && izquierdaRedondeada(radio)) {
        malas.push(`${r.archivo}:${r.linea}  ${r.selector.replace(/\s+/g, ' ')}  (radio ${radio})`);
    }
}

// Lo seleccionado marcado con una raya del acento a la izquierda: aunque la
// regla no declare radio, un <button> lo trae de la hoja global y la raya sale
// curva (la función abierta en Library › Functions, 6.0.2).
for (const r of reglas) {
    if (!/--(activ|activa|active|selected|seleccion)/.test(r.selector)) continue;
    if (/border-left(-color)?:\s*[^;]*var\(--accent/.test(r.cuerpo)) {
        malas.push(`${r.archivo}:${r.linea}  ${r.selector.replace(/\s+/g, ' ')}  (raya del acento en lo seleccionado)`);
    }
    // Ni subrayada: las pestañas dentro de un panel son el control segmentado
    // (.seg / .seg-item--active). La raya de abajo sólo la llevan las pestañas
    // de documento del editor (.tab-item.active), que no pasan por aquí.
    if (/border-bottom(-color)?:\s*[^;]*var\(--accent/.test(r.cuerpo)) {
        malas.push(`${r.archivo}:${r.linea}  ${r.selector.replace(/\s+/g, ' ')}  (pestaña subrayada: usa .seg / .seg-item--active)`);
    }
}

if (malas.length) {
    console.error('Franja de color a la izquierda de algo redondeado (se ve como una «C»):');
    for (const m of malas) console.error('  ' + m);
    console.error('Márcalo con el fondo del acento, o deja recta la esquina izquierda.');
    process.exit(1);
}
console.log(`${reglas.length} reglas revisadas: ninguna franja sobre una esquina redondeada.`);
