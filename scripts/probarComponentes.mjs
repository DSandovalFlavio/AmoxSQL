// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Los componentes base (sistema de diseño, regla 6).
 *
 * Había 23 diálogos montados a mano (ninguno retenía el foco), 9 menús
 * contextuales distintos, 756 tooltips del sistema operativo, desplegables que
 * salían blancos en un tema oscuro y botones primarios pintados a mano. Ahora:
 * `components/base/Dialogo.jsx`, `Menu.jsx`, `Tooltips.jsx` (montado una vez en
 * App), `color-scheme` por modo y las clases de botón. Aquí se vigila que nadie
 * vuelva a montar un diálogo o un menú a mano.
 *
 *   node scripts/probarComponentes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Desplegables pegados a su control (no menús contextuales) que aún llevan su
// propia capa en línea. El número sólo baja.
const TECHO_MENUS_EN_LINEA = 4;

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(RAIZ, 'client', 'src');
const leer = (...p) => fs.readFileSync(path.join(SRC, ...p), 'utf8');
const jsx = [];
(function rec(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) rec(p); else if (e.name.endsWith('.jsx')) jsx.push(p);
    }
})(SRC);
const rel = (p) => path.relative(SRC, p).replace(/\\/g, '/');

let bien = 0;
let mal = 0;
function comprobar(titulo, ok, detalle = []) {
    if (ok) { bien++; console.log(`  ok   ${titulo}`); return; }
    mal++;
    console.log(`  MAL  ${titulo}`);
    for (const d of detalle.slice(0, 12)) console.log(`         ${d}`);
}
const buscar = (re) => jsx.flatMap((f) => leer(path.relative(SRC, f)).split('\n').map((l, i) => (re.test(l) ? `${rel(f)}:${i + 1}  ${l.trim().slice(0, 80)}` : null)).filter(Boolean));

// ── las piezas ─────────────────────────────────────────────────────────────
const dialogo = leer('components', 'base', 'Dialogo.jsx');
comprobar('Dialogo retiene el foco, lo devuelve y cierra con Escape',
    /e\.key !== 'Tab'/.test(dialogo) && /antes\.focus/.test(dialogo) && /useEscape\(/.test(dialogo) && /aria-modal="true"/.test(dialogo));
const menu = leer('components', 'base', 'Menu.jsx');
comprobar('Menu se recorre con flechas, se cierra con Escape y al pulsar fuera',
    /ArrowDown/.test(menu) && /ArrowUp/.test(menu) && /useEscape\(/.test(menu) && /'mousedown', fuera/.test(menu) && /role="menu"/.test(menu));
comprobar('Tooltips está montado en App (ventana principal y emergente)',
    (leer('App.jsx').match(/<Tooltips \/>/g) || []).length >= 2);

// ── nadie monta un diálogo o un menú a mano ────────────────────────────────
comprobar('ningún diálogo hecho a mano (modal-overlay / modal-panel): se usa <Dialogo>', !buscar(/className="modal-(overlay|panel)/).length, buscar(/className="modal-(overlay|panel)/));
const enLinea = buscar(/zIndex:\s*'var\(--z-menu\)'/);
comprobar(`menús con su propia capa en línea: ${enLinea.length} (techo ${TECHO_MENUS_EN_LINEA}${enLinea.length < TECHO_MENUS_EN_LINEA ? `; bajó: pon TECHO_MENUS_EN_LINEA = ${enLinea.length}` : ''})`,
    enLinea.length <= TECHO_MENUS_EN_LINEA, ['Un menú contextual va en <Menu> (components/base/Menu.jsx).', ...enLinea]);

// ── desplegables del sistema y botones ─────────────────────────────────────
const temas = leer('estilos', '03-temas.css');
comprobar('color-scheme declarado por modo (las listas de un <select> siguen al tema)',
    /\.mode-dark\s*\{\s*color-scheme:\s*dark/.test(temas) && /\.mode-light\s*\{\s*color-scheme:\s*light/.test(temas));
const primarios = jsx.flatMap((f) => {
    const t = leer(path.relative(SRC, f));
    return [...t.matchAll(/<button\b[^>]*?style=\{\{[^{}]*background(?:Color)?:\s*'var\(--accent-(?:primary|color-user)\)'/g)].map(() => rel(f));
});
comprobar('ningún botón primario pintado a mano: se usa btn-primario', !primarios.length, primarios);

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
