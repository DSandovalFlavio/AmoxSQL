/**
 * Los textos de la interfaz (sistema de diseño S2): mayúscula sólo al inicio
 * (salvo nombres propios), «…» y no «...», sin «!» al final.
 *
 * Busca el texto que ve el usuario en el JSX (entre etiquetas, en su línea,
 * tras un icono), en los atributos (title, placeholder, aria-label, label…),
 * en las propiedades de objetos de interfaz (label:, title:…), en los avisos
 * (toast.*) y en las dos ramas de un `? : `. Fuera: la bienvenida, los datos de
 * ejemplo (data/) y los nombres de los pasos de Data Flow (chainNodeTypes.js),
 * que son nombres propios del producto.
 *
 *   node scripts/lib/textosDeInterfaz.cjs client/src            cuenta
 *   node scripts/lib/textosDeInterfaz.cjs client/src --lista    y dónde
 *   node scripts/lib/textosDeInterfaz.cjs client/src --aplicar  los corrige
 *
 * Lo usa scripts/probarTextos.mjs.
 */
const fs = require('fs'), path = require('path');
const FUERA = [/^data\//, /chainNodeTypes\.js$/, /^components\/welcome\//, /WelcomeScreen\.jsx$/, /ai[\\/]exportConversation\.js$/, /AiSidebar\.jsx$/];

// Nombres propios: se quedan con su mayúscula.
const PROPIOS = new Set(`Story Analyst AmoxSQL DuckDB DuckLake SQL CSV TSV JSON JSONL Excel Parquet PowerPoint Word Markdown Python Vega Vega-Lite Canvas Assistant AmoxDiagram Mermaid Monaco Git GitHub Google Sheets Gemini Anthropic OpenAI Ollama Vertex MiniMax Windows Mac macOS S3 HTTP HTTPS URL URLs API AI ID IDs KPI KPIs NULL ER CTE CTEs UTF-8 PDF PNG SVG XLSX ZIP UI OK I Delta Iceberg dbt Ctrl Shift Alt Enter Esc F1 F2 F5 F10 Cmd Assist Claude Sonnet Opus Haiku Flash Flash-Lite M2 Her GPT IBM Plex Grotesk Inter Manrope JetBrains Fira Roboto Georgia Lora Playfair Merriweather January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday World Sterling La Matemaga GCP AWS Azure Recharts Altair IBM SELECT FROM WHERE JOIN GROUP BY ORDER HAVING LIMIT CREATE TABLE VIEW INSERT UPDATE DELETE WITH AS ON AND OR NOT IN IS LIKE CASE WHEN THEN ELSE END DISTINCT UNION ALL PIVOT UNPIVOT QUALIFY DESCRIBE SUMMARIZE COPY TO Jan Feb Mar Apr Jun Jul Aug Sep Sept Oct Nov Dec`.split(/\s+/).filter(Boolean));
// Frases propias de varias palabras (se comparan antes de partir).
const FRASES = ["DBT Studio", "Before / Proposal", "Google Sheet", "Google Cloud Storage", "Flash Lite", "Fira Code", "Cascadia Code", "Source Code Pro", "JetBrains Mono", "IBM Plex Sans", "IBM Plex Mono", "Space Grotesk", "Space Mono", "Source Sans", "Source Serif", "Playfair Display", "Roboto Mono", "Report Flow Studio", 'Amox Dark', 'Amox Light', 'Nord Dark', 'Deep Dark', 'Dark Islands', 'Sterling Light', 'Sterling Deep', 'Analysis Vault', 'Chart Gallery', 'Data Flow', 'Story Flow', 'Report Flow', 'Deep Dive', 'Google Sheets', 'Source Control', 'Vega-Lite', 'Report Flow Studio', 'Data Profiler', 'Switch to Studio', 'Open in Studio', 'Open in Analyst'];

const esTitle = (t) => {
  let s = t;
  for (const f of FRASES) s = s.split(f).join(f.replace(/ /g, '_'));
  const palabras = s.split(/\s+/).filter(Boolean);
  if (palabras.length < 2 || palabras.length > 7) return false;   // una frase larga nombra cosas por su nombre
  // Title Case: alguna palabra después de la primera empieza con mayúscula y no es propia.
  return palabras.slice(1).some((w, i) => {
    if (/^(→|›)$/.test(palabras[i + 2] || '')) return false;            // un lugar: «Settings → …»
    if (/^[«"“]/.test(w)) return false;                                 // una etiqueta citada
    if (/[.!?:]["»”)]?$/.test(palabras[i]) || /^(→|›|\/|—|–|·|\|)$/.test(palabras[i])) return false;   // empieza otra frase o otra etiqueta
    if (/[+\d]/.test(w)) return false;                                   // atajos (Ctrl+L), versiones
    const limpio = w.replace(/^[("«'“]+|[)"»'”.,:;!?…]+$/g, '').replace(/'s$/, '');
    return /^[A-Z][a-z]/.test(limpio) && !PROPIOS.has(limpio) && !limpio.includes('_');
  });
};
const aFrase = (t) => {
  let s = t;
  const guardadas = [];
  for (const f of FRASES) s = s.split(f).join(`\u0001${guardadas.push(f) - 1}\u0001`);
  const partes = s.split(/(\s+)/);
  const soloPalabras = partes.filter((x) => x && !/^\s+$/.test(x));
  let idx = -1; const siguientes = soloPalabras.slice(1).concat(['']);
  let primera = true; let prev = '';
  const out = partes.map((w) => {
    if (/^\s+$/.test(w) || !w) return w;
    idx++;
    if (primera) { if (/[A-Za-z]/.test(w)) primera = false; prev = w; return w; }
    const tras = /[.!?:]["»”)]?$/.test(prev) || /^(→|›|\/|—|–|·|\|)$/.test(prev); prev = w;
    if (/[+\d]/.test(w)) return w;
    if (/^(→|›)$/.test(siguientes[idx] || '') || /^[«"“]/.test(w)) return w;
    if (tras) return w;
    const limpio = w.replace(/^[("«'“]+|[)"»'”.,:;!?…]+$/g, '').replace(/'s$/, '');
    if (PROPIOS.has(limpio) || w.includes('\u0001') || !/^[A-Z][a-z]/.test(limpio)) return w;
    // tras «:» o «.» sigue mayúscula
    return w.replace(limpio, limpio[0].toLowerCase() + limpio.slice(1));
  }).join('');
  return out.replace(/\u0001(\d+)\u0001/g, (_, i) => guardadas[+i]).replace(/(\S\s)Word wrap/g, '$1word wrap');
};

const EXCLUIDOS = new Set(["The Modern Codex for Local Data Analysis.", "Select a Source, a Query, a Chart or a Number first.", "A deck is made from the frames (and the charts in them). Add a Frame first.", "Add a Frame around what you want to show: each frame is one slide.", "Which cities sell the most in the South?", "No slides yet — switch to Design and add one from the Layouts panel.", "No operator timings — switch to Actual mode to measure.", "This process asks for nothing. Press Run.", "This step failed. Switch to Edit to see why.", "Stored. Run another query, then click Compare.", "Pick one from the Charts panel", "Vertex AI User", "shared with the Service Account email", "No DBT project found. Go to Setup to initialize one.", "Drag from the edge of a Source or a Query onto this card to show its data.", "Click \"Initialize Project\" above", "From Latin America to the World.", "Group slices under (%) into «Others»", "Go to Config tab to customize profiles.yml", "Go to Models tab to create your first model", "Go to Commands tab to run", "Clean view — turns the regions off without leaving Design (Ctrl+.)", "Empty document — switch to Edit to start writing.", "Keep these rows, run another query, then Compare", "Files, Search, Data, Library… written under each icon of the left strip", "Pick at least 2 values in Data."]);

// Dónde hay texto de interfaz:
//  1. Texto JSX entre etiquetas: >Texto<
//  2. Atributos: title / placeholder / aria-label / label / alt / confirmLabel / cancelLabel / tooltip
//  3. Propiedades de objetos de UI: label: '…', title: '…', titulo: '…', etiqueta: '…', description: '…', placeholder: '…'
//  4. toast.x('…')
const PATRONES = [
  { re: />([^<>{}\n]*[A-Za-z][^<>{}\n]*)</g, grupo: 1, jsx: true },
  { re: /\b(?:title|placeholder|aria-label|label|alt|confirmLabel|cancelLabel|tooltip|brandLabel|doneLabel|pista)="([^"\n]+)"/g, grupo: 1 },
  { re: /\b(?:title|placeholder|aria-label|label|alt|confirmLabel|cancelLabel|tooltip|brandLabel|doneLabel|pista)=\{'([^'\n]+)'\}/g, grupo: 1 },
  { re: /\b(?:label|title|titulo|etiqueta|placeholder|confirmLabel|cancelLabel|hint|tooltip|brandLabel|doneLabel|pista)\s*:\s*'([^'\n]+)'/g, grupo: 1 },
  { re: /\btoast\.(?:success|error|info|warning|warn)\(\s*'([^'\n]+)'/g, grupo: 1 },
  { re: /\btoast\.(?:success|error|info|warning|warn)\(\s*`([^`$\n]+)`/g, grupo: 1 },
  { re: />[ \t]*\r?\n[ \t]*([A-Za-z][^<>{}\r\n]*?)[ \t]*\r?\n[ \t]*</g, grupo: 1, jsx: true },
  { re: /\/>[ \t]+([A-Za-z][^<>{}\r\n]*?)[ \t]*(?:\r?\n|<)/g, grupo: 1, jsx: true },
  { re: /\}>[ \t]*\r?\n[ \t]*([A-Za-z][^<>{}\r\n]*?)[ \t]*\r?\n/g, grupo: 1, jsx: true },
  { re: /\?\s*'([A-Z][a-z]+(?: [A-Za-z][\w-]*)+…?)'\s*:\s*'[^'\n]*'/g, grupo: 1 },
  { re: /\?\s*'[^'\n]*'\s*:\s*'([A-Z][a-z]+(?: [A-Za-z][\w-]*)+…?)'/g, grupo: 1 },
  { re: /,\s*'([A-Z][a-z]+(?: [A-Za-z][\w-]*)+)'\]/g, grupo: 1 },
];

function auditarTextos(SRC, { aplicar = false } = {}) {
const APLICAR = aplicar;
const hallazgos = { title: [], puntos: [], exclama: [] };
const cambios = new Map();
const archivos = [];
(function rec(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) rec(p);
    else if (/\.(jsx|js)$/.test(e.name)) archivos.push(p);
  }
})(SRC);

for (const f of archivos) {
  const rel = path.relative(SRC, f).replace(/\\/g, '/');
  if (FUERA.some((x) => x.test(rel))) continue;
  let t = fs.readFileSync(f, 'utf8');
  // fuera comentarios para medir (se aplican cambios sólo a las coincidencias)
  const sinComentarios = t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/[^\n]*/g, (m, a) => a + ' '.repeat(m.length - a.length));
  const reemplazos = [];
  for (const { re, grupo, jsx } of PATRONES) {
    for (const m of sinComentarios.matchAll(re)) {
      const texto = m[grupo];
      const tt = texto.trim();
      if (!tt || /^[\s\d\W]*$/.test(tt)) continue;
      if (/^e\.g\./i.test(tt)) continue;
      if (EXCLUIDOS.has(tt)) continue;
      if (/^\+ /.test(tt)) continue;                                    // «+» es el icono; lo que sigue es la etiqueta
      if (['Select a Source or a Query first', 'Switch it to Manual or Automatic to update', 'AmoxSQL Data Skill', 'Reveal in Explorer',
           'Switch to the Review view so the charts are mounted and can be captured'].includes(tt)) continue;
      if (/,/.test(tt) && tt.split(/,\s*/).every((x) => /^[A-Z][a-z]+$/.test(x))) continue;   // lista de nombres de ejemplo                               // ejemplos de lo que escribe el usuario
      if (jsx && /[=;()]|=>|&&|\|\|/.test(tt)) continue;              // código, no texto
      if (/^[a-z0-9_.-]+$/.test(tt)) continue;                        // claves
      if (/\.(sql|sqlnb|amoxvis|amoxdeck|md|json|csv|xlsx|sqlchain)\b/.test(tt) && tt.split(' ').length < 2) continue;
      const inicio = m.index + m[0].indexOf(texto);
      let nuevo = texto;
      if (esTitle(tt)) { hallazgos.title.push(`${rel}: ${tt}`); nuevo = nuevo.replace(tt, aFrase(tt)); }
      if (/\w\.\.\.(\s|$)/.test(tt) || /\.\.\.$/.test(tt)) { hallazgos.puntos.push(`${rel}: ${tt}`); nuevo = nuevo.replace(/\.\.\./g, '…'); }
      if (/!$/.test(tt) && !/[=!]=/.test(tt)) { hallazgos.exclama.push(`${rel}: ${tt}`); nuevo = nuevo.replace(/!(\s*)$/, '$1'); }
      if (nuevo !== texto) { reemplazos.push([inicio, texto, nuevo]); if (aFrase(tt) !== tt) cambios.set(tt.replace(/\.\.\./g, '…'), aFrase(tt).replace(/\.\.\./g, '…')); }
    }
  }
  if (APLICAR && reemplazos.length) {
    reemplazos.sort((a, b) => b[0] - a[0]);
    const vistos = new Set();
    for (const [i, viejo, nuevo] of reemplazos) {
      if (vistos.has(i)) continue; vistos.add(i);
      if (t.slice(i, i + viejo.length) !== viejo) continue;
      t = t.slice(0, i) + nuevo + t.slice(i + viejo.length);
    }
    fs.writeFileSync(f, t);
  }
}
return { hallazgos, cambios };
}

module.exports = { auditarTextos };

if (require.main === module) {
  const { hallazgos } = auditarTextos(process.argv[2] || 'client/src', { aplicar: process.argv.includes('--aplicar') });
  console.log(`Title Case: ${hallazgos.title.length} · «...»: ${hallazgos.puntos.length} · «!»: ${hallazgos.exclama.length}`);
  if (process.argv.includes('--lista')) {
    for (const [k, v] of Object.entries(hallazgos)) if (v.length) console.log(`\n— ${k}\n${[...new Set(v)].join('\n')}`);
  }
}
