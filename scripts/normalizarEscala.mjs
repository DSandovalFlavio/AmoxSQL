/**
 * Lleva el CSS y los style={{…}} del cliente a la escala de
 * docs/dev/guia_arquitectura_visual.md (arquitectura visual F5–F6).
 * Idempotente: lo que ya está en la escala no cambia.
 *
 *   node scripts/normalizarEscala.mjs . [--seco]
 */


import fs from 'node:fs';
import path from 'node:path';

const RAIZ = process.argv[2];
const SECO = process.argv.includes('--seco');
const SRC = path.join(RAIZ, 'client', 'src');
const EXENTOS = [/(^|[\s,>+~])\.ws-/, /\.stg-theme-preview/, /\.stg-layout-preview/];
// El contenido que diseña el usuario no es chrome: láminas, su presentación, el Markdown renderizado, miniaturas de diseños.
const CONTENIDO = /deck-(slide|show|present|portada|kpi|cifra|paso|rank|fila|col|cita|tabla|nota|lamina|titulo|texto|grafico|pie|eyebrow)|mde-preview-body|\.dlp-|\.dsh-/;
const ARCHIVOS_EXENTOS = new Set(['estilos/13-bienvenida.css']);

// ── tablas ────────────────────────────────────────────────────────────────
function espacio(n, esRelleno) {
  const a = Math.abs(n);
  const tabla = {
    3: 4, 5: esRelleno ? 6 : 4, 7: 8, 9: 8, 10: esRelleno ? 12 : 8, 11: 12, 13: 12, 14: 16, 15: 16,
    17: 16, 18: esRelleno ? 20 : 16, 19: 20, 21: 20, 22: esRelleno ? 24 : 20, 23: 24, 25: 24, 26: 24,
    27: 24, 28: esRelleno ? 32 : 24, 29: 32, 30: 32, 31: 32, 33: 32, 34: 32, 35: 32, 36: 40, 37: 40,
    38: 40, 39: 40, 41: 40, 42: 40, 43: 40, 44: 48, 45: 48, 46: 48, 47: 48, 50: 48,
  };
  let r = tabla[a];
  if (r === undefined && !Number.isInteger(a)) {
    const escala = [0, 1, 2, 4, 6, 8, 12, 16, 20, 24, 32];
    r = escala.reduce((m, x) => (Math.abs(x - a) < Math.abs(m - a) ? x : m), 0);
  }
  if (r === undefined) return n;
  return n < 0 ? -r : r;
}
function letra(n) {
  if (n < 11) return 11;
  const tabla = { 11.2: 11, 11.5: 12, 12.5: 13, 12.6: 13, 12.8: 13, 13.5: 14, 14.5: 14, 15: 16, 17: 16, 18: 16, 19: 20, 21: 20, 22: 20, 25: 24, 26: 24, 28: 24, 30: 32, 33: 32 };
  return tabla[n] ?? n;
}
function radio(n) {
  const tabla = { 1: 4, 2: 4, 3: 4, 3.5: 4, 5: 6, 7: 8, 9: 8, 10: 8, 11: 12, 13: 12, 14: 12, 15: 12, 16: 12 };
  return tabla[n] ?? n;
}

// Cambia los «Npx» de un valor, salvo dentro de calc()/min()/max()/clamp().
function cambiarPx(valor, fn) {
  let prof = 0;
  let out = '';
  for (let i = 0; i < valor.length; i++) {
    const resto = valor.slice(i);
    const fun = /^(calc|min|max|clamp)\(/.exec(resto);
    if (fun) { prof++; out += fun[0]; i += fun[0].length - 1; continue; }
    if (valor[i] === '(' ) { if (prof) prof++; out += '('; continue; }
    if (valor[i] === ')') { if (prof) prof--; out += ')'; continue; }
    const m = /^(-?\d+(?:\.\d+)?)px/.exec(resto);
    const antes = valor[i - 1];
    if (m && !prof && !(antes && /[\w.-]/.test(antes) && antes !== ' ' && antes !== '-' )) {
      const n = +m[1];
      const r = fn(n);
      out += `${r}px`;
      i += m[0].length - 1;
      continue;
    }
    out += valor[i];
  }
  return out;
}

const cambios = { espacio: 0, letra: 0, radio: 0, mayusculas: 0, tokens: 0 };
const PROP_ESPACIO = /^(padding|margin)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(row-|column-)?gap$/;
const PROP_RADIO = /^border(-(top|bottom)-(left|right))?-radius$/;

function normalizarCss(texto) {
  // Recorre reglas sin anidar; respeta comentarios.
  const comentarios = [];
  const sin = texto.replace(/\/\*[\s\S]*?\*\//g, (m) => { comentarios.push(m); return `\u0000${comentarios.length - 1}\u0000`; });
  const salida = sin.replace(/([^{}]+)\{([^{}]*)\}/g, (todo, sel, cuerpo) => {
    const selector = sel.replace(/\u0000\d+\u0000/g, '').trim().replace(/\s+/g, ' ');
    if (selector.startsWith('@') || EXENTOS.some((x) => x.test(selector)) || CONTENIDO.test(selector) || /var\(--u\)/.test(cuerpo)) return todo;
    const mayus = /text-transform\s*:\s*uppercase/.test(cuerpo) && !/etiqueta-seccion/.test(selector);
    let nuevo = cuerpo.replace(/(^|;|\n)(\s*)([\w-]+)(\s*:\s*)([^;]*)/g, (d, pre, esp, prop, dos, valor) => {
      if (prop.startsWith('--')) return d;
      let v = valor;
      if (PROP_ESPACIO.test(prop)) {
        const r = cambiarPx(v, (n) => espacio(n, prop.startsWith('padding')));
        if (r !== v) { cambios.espacio++; v = r; }
      } else if (prop === 'font-size') {
        let r = cambiarPx(v, letra);
        r = r.replace(/var\(--text-(2xs|xxs|mini)\)/g, () => { cambios.tokens++; return 'var(--text-xs)'; });
        if (mayus) r = r.replace(/^\s*(\d+(\.\d+)?px|var\(--text-(xs|sm)\))/, 'var(--text-xs)');
        if (r !== v) { cambios.letra++; v = r; }
      } else if (PROP_RADIO.test(prop)) {
        const r = cambiarPx(v, radio);
        if (r !== v) { cambios.radio++; v = r; }
      } else if (mayus && prop === 'letter-spacing') {
        if (!/^0\.06em/.test(v.trim())) { cambios.mayusculas++; v = '0.06em' + (/!important/.test(v) ? ' !important' : ''); }
      }
      return `${pre}${esp}${prop}${dos}${v}`;
    });
    if (mayus && !/letter-spacing/.test(nuevo)) {
      cambios.mayusculas++;
      nuevo = nuevo.replace(/text-transform\s*:\s*uppercase\s*;?/, (m) => `${m.endsWith(';') ? m : m + ';'} letter-spacing: 0.06em;`);
    }
    return `${sel}{${nuevo}}`;
  });
  return salida.replace(/\u0000(\d+)\u0000/g, (_, i) => comentarios[+i]);
}

// style={{ … }} en JSX: sólo literales.
function normalizarJsx(texto) {
  return texto.replace(/style=\{\{([\s\S]*?)\}\}/g, (bloque) => normalizarEstilo(bloque));
}
function normalizarEstilo(texto) {
  return texto.replace(/\b(padding|paddingTop|paddingRight|paddingBottom|paddingLeft|margin|marginTop|marginRight|marginBottom|marginLeft|gap|rowGap|columnGap|fontSize|borderRadius)\s*:\s*('([^'\n]*)'|"([^"\n]*)"|(-?\d+(?:\.\d+)?)(?=\s*[,}\n]))/g,
    (todo, prop, lit, s1, s2, num) => {
      const fn = prop === 'fontSize' ? letra : prop === 'borderRadius' ? radio : (n) => espacio(n, prop.startsWith('padding'));
      const tipo = prop === 'fontSize' ? 'letra' : prop === 'borderRadius' ? 'radio' : 'espacio';
      if (num !== undefined) {
        const n = +num;
        if (!Number.isInteger(n) || (prop !== 'fontSize' && n === 0)) return todo;
        const r = fn(n);
        if (r === n) return todo;
        cambios[tipo]++;
        return `${prop}: ${r}`;
      }
      const s = s1 ?? s2;
      if (/var\(|\$\{/.test(s)) return todo;
      const r = cambiarPx(s, fn);
      if (r === s) return todo;
      cambios[tipo]++;
      const q = s1 !== undefined ? "'" : '"';
      return `${prop}: ${q}${r}${q}`;
    });
}

const tocados = [];
(function rec(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { rec(p); continue; }
    const rel = path.relative(SRC, p).replace(/\\/g, '/');
    if (ARCHIVOS_EXENTOS.has(rel)) continue;
    if (/WelcomeScreen|Bienvenida/i.test(e.name) || rel.startsWith('components/welcome/') || rel === 'components/DataVisualizer/DataVisualizer.jsx' || rel === 'components/deck/deckShow.css') continue;
    let t;
    if (e.name.endsWith('.css')) t = normalizarCss;
    else if (e.name.endsWith('.jsx')) t = normalizarJsx;
    else continue;
    const antes = fs.readFileSync(p, 'utf8');
    const despues = t(antes);
    if (despues !== antes) { tocados.push(rel); if (!SECO) fs.writeFileSync(p, despues); }
  }
})(SRC);
console.log(JSON.stringify(cambios), tocados.length, 'archivos');
