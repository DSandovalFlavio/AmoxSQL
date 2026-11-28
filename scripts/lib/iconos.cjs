/**
 * Los iconos de la interfaz (sistema de diseño S5,
 * docs/dev/guia_sistema_de_diseno.md §5): un tamaño de la escala y el trazo
 * de serie.
 *
 * Escala: 12 (meta, junto a texto de 11), 14 (filas y botones, texto de 13),
 * 16 (títulos de vista y de diálogo), 20 (avisos, estados vacíos); 24, 32 y 48
 * sólo para lo grande de una página (un estado vacío de página entera, soltar
 * un archivo). Trazo: el de serie (2); 1.5 en iconos de 20 px o más.
 *
 * Mira los iconos de Lucide (`<LuX …>`) y los que llegan como variable
 * (`<Icon …>`, `<Icono …>`, `<x.icon …>`). Fuera: la bienvenida y los puntos de
 * estado (un `LuCircle` relleno, que no es un icono). La marca de una casilla
 * (`LuCheck` con trazo de 3 o más) puede llevar su trazo grueso.
 *
 *   node scripts/lib/iconos.cjs client/src             cuenta
 *   node scripts/lib/iconos.cjs client/src --lista     y dónde
 *   node scripts/lib/iconos.cjs client/src --aplicar   corrige
 *
 * Lo usa scripts/probarIconos.mjs.
 */
const fs = require('fs');
const path = require('path');

const ESCALA = [12, 14, 16, 20, 24, 32, 48];
const TABLA = { 5: 12, 8: 12, 9: 12, 10: 12, 11: 12, 13: 14, 15: 16, 17: 16, 18: 16, 19: 20, 21: 20, 22: 20, 26: 24, 28: 24, 30: 32, 36: 32, 40: 32, 44: 48 };
const FUERA = [/^components\/welcome\//, /WelcomeScreen\.jsx$/];
// Etiquetas que son iconos.
const ICONO = /^(Lu[A-Za-z0-9]+|Icon\w*|Icono\w*|[A-Z]\w*Icon|\w+\.icon|\w+\.Icono|IconComp)$/;

function auditarIconos(SRC, { aplicar = false } = {}) {
  const hallazgos = { tamano: [], trazo: [] };
  const archivos = [];
  (function rec(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) rec(p); else if (e.name.endsWith('.jsx')) archivos.push(p);
    }
  })(SRC);
  for (const f of archivos) {
    const rel = path.relative(SRC, f).replace(/\\/g, '/');
    if (FUERA.some((x) => x.test(rel))) continue;
    const antes = fs.readFileSync(f, 'utf8');
    const t = antes.replace(/<([A-Za-z][\w.]*)\b([^<>]*?)\/?>/g, (etiqueta, nombre, attrs) => {
      if (!ICONO.test(nombre)) return etiqueta;
      if (nombre === 'LuCircle' && /\bfill=/.test(attrs)) return etiqueta;   // un punto de estado
      let nuevo = etiqueta;
      let tamano = null;
      // size={N} o size={c ? N : M}
      nuevo = nuevo.replace(/\bsize=\{([^{}]*)\}/, (m, expr) => {
        const e2 = expr.replace(/\b(\d+)\b/g, (x, n) => {
          const v = +n;
          tamano = tamano ?? v;
          if (ESCALA.includes(v)) return x;
          hallazgos.tamano.push(`${rel}: <${nombre} size ${v}>`);
          return String(TABLA[v] ?? ESCALA.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)));
        });
        return `size={${e2}}`;
      });
      const final = (() => { const m = /\bsize=\{(\d+)\}/.exec(nuevo); return m ? +m[1] : null; })();
      nuevo = nuevo.replace(/\s*\bstrokeWidth=\{?([\d.]+)\}?/, (m, w) => {
        // 1.5 en un icono grande; la marca de una casilla (LuCheck dentro de una caja
        // pequeña) necesita trazo grueso para leerse.
        const permitido = (final !== null && final >= 20 && +w === 1.5) || (nombre === 'LuCheck' && +w >= 3);
        if (permitido) return m;
        hallazgos.trazo.push(`${rel}: <${nombre} strokeWidth ${w}>`);
        return final !== null && final >= 20 ? ' strokeWidth={1.5}' : '';
      });
      return nuevo;
    });
    if (aplicar && t !== antes) fs.writeFileSync(f, t);
  }
  return hallazgos;
}

module.exports = { auditarIconos, ESCALA };

if (require.main === module) {
  const h = auditarIconos(process.argv[2] || 'client/src', { aplicar: process.argv.includes('--aplicar') });
  console.log(`tamaño fuera de la escala: ${h.tamano.length} · trazo cambiado: ${h.trazo.length}`);
  if (process.argv.includes('--lista')) for (const [k, v] of Object.entries(h)) if (v.length) console.log(`\n— ${k}\n${v.join('\n')}`);
}
