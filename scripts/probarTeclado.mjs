// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Accesibilidad y teclado (sistema de diseño, regla 7).
 *
 * Había 256 elementos que se pulsaban con el ratón y no con el teclado (las
 * filas del explorador, del árbol de Data, de Git, las pestañas…), 47 botones
 * de sólo icono sin nombre y 57 `outline: none` que quitaban el anillo de foco.
 * Ahora: `hooks/useListaConTeclado.js` en las listas y árboles principales,
 * `aria-expanded` donde algo se abre, un nombre en cada botón de icono y el
 * anillo de foco al final de la cascada. Aquí se vigila.
 *
 *   node scripts/probarTeclado.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Elementos con onClick que el teclado no alcanza, fuera de las listas y los
// menús que ya se recorren. El número sólo baja (se convierten en <button> o
// entran en una lista con useListaConTeclado).
const TECHO_SOLO_RATON = 99;
// Clases de fila que recorre useListaConTeclado o un <Menu>: no cuentan.
const CUBIERTAS = /file-item|fe-seccion-fila|db-(schema|table|column)-row|git-(file-row|section-header)|ai-conv-item|tab-item|menu-item|context-menu-item|ctx-menu-item|column-context-menu-item/;

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(RAIZ, 'client', 'src');
const jsx = [];
(function rec(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) rec(p); else if (e.name.endsWith('.jsx')) jsx.push(p);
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

// ── la pieza ───────────────────────────────────────────────────────────────
const hook = leer(path.join(SRC, 'hooks', 'useListaConTeclado.js'));
comprobar('useListaConTeclado: flechas, Inicio/Fin, Enter, → ← en árbol, menú con Shift+F10, una parada de Tab',
    ['ArrowDown', 'ArrowUp', "'Home'", "'End'", "'Enter'", "aria-expanded", "'ContextMenu'", 'tabIndex = e === actual ? 0 : -1'].every((x) => hook.includes(x)));

// ── las listas que la usan ─────────────────────────────────────────────────
const LISTAS = {
    'components/FileExplorer.jsx': "items: '.file-item'",
    'components/explorador/SeccionesExplorador.jsx': "items: '.fe-seccion-fila'",
    'components/DatabaseExplorer.jsx': "items: '.db-schema-row, .db-table-row",
    'components/GitPanel.jsx': "items: '.git-section-header, .git-file-row'",
    'components/ai/ConversationList.jsx': "items: '.ai-conv-item'",
    'components/TabBar.jsx': "items: '.tab-item'",
};
const faltan = Object.entries(LISTAS).filter(([f, marca]) => !leer(path.join(SRC, f)).includes(marca)).map(([f]) => f);
comprobar('el explorador, Open Editors, Data, Git, las conversaciones y las pestañas se recorren con el teclado', !faltan.length, faltan);
const expandibles = [
    ['components/FileExplorer.jsx', /aria-expanded=\{vistaArbol && file\.isDirectory/],
    ['components/DatabaseExplorer.jsx', /aria-expanded=\{!!isSchemaExpanded\}/],
    ['components/DatabaseExplorer.jsx', /aria-expanded=\{!!isExpanded\}/],
    ['components/GitPanel.jsx', /aria-expanded=\{!!expanded\}/],
].filter(([f, re]) => !re.test(leer(path.join(SRC, f)))).map(([f, re]) => `${f}  ${re}`);
comprobar('lo que se abre y se cierra dice si está abierto (aria-expanded)', !expandibles.length, expandibles);

// ── botones de sólo icono, con nombre ──────────────────────────────────────
const sinNombre = [];
for (const f of jsx) {
    const t = leer(f);
    for (const m of t.matchAll(/<button\b((?:=>|[^<>])*?)>\s*<(?:Lu\w+|Icon\w*|Icono)[^<>]*\/>\s*<\/button>/g)) {
        if (!/aria-label|\btitle=/.test(m[1])) sinNombre.push(`${rel(f)}:${t.slice(0, m.index).split('\n').length}`);
    }
}
comprobar('ningún botón de sólo icono sin nombre (aria-label o title)', !sinNombre.length, sinNombre);

// ── el anillo de foco ──────────────────────────────────────────────────────
const util = leer(path.join(SRC, 'estilos', '26-utilidades.css'));
comprobar('el anillo de foco vuelve aunque una regla ponga outline: none',
    /:is\(button, a\[href\], \[role="button"\], summary\):focus-visible\s*\{[^}]*outline:[^;]*!important/.test(util)
    && /\[role="treeitem"\][^{]*:focus-visible\s*\{[^}]*outline-offset:\s*-2px/.test(util));
comprobar('«reducir animaciones» se respeta en toda la app', /prefers-reduced-motion:\s*reduce/.test(leer(path.join(SRC, 'estilos', '01-base.css'))));

// ── lo que sólo se pulsa con el ratón ──────────────────────────────────────
let soloRaton = 0;
const muestras = [];
for (const f of jsx) {
    const t = leer(f);
    for (const m of t.matchAll(/<(div|span|li|tr|td)\b((?:=>|[^<>])*?)>/g)) {
        const a = m[2];
        if (!/\sonClick=/.test(a) || /tabIndex|role="(button|menuitem|option|tab|treeitem|row|link)"/.test(a) || CUBIERTAS.test(a)) continue;
        // Un onClick que sólo frena la propagación no es algo que se pulse.
        if (/onClick=\{\s*\(?\w*\)?\s*=>\s*\w+\.stopPropagation\(\)\s*\}/.test(a)) continue;
        soloRaton++;
        if (muestras.length < 8) muestras.push(`${rel(f)}:${t.slice(0, m.index).split('\n').length}`);
    }
}
comprobar(`elementos que sólo se pulsan con el ratón: ${soloRaton} (techo ${TECHO_SOLO_RATON}${soloRaton < TECHO_SOLO_RATON ? `; bajó: pon TECHO_SOLO_RATON = ${soloRaton}` : ''})`,
    soloRaton <= TECHO_SOLO_RATON, ['Un elemento que se pulsa es un <button>, o entra en una lista con useListaConTeclado.', ...muestras]);

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
