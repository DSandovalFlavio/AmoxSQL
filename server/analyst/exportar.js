/**
 * Llevarse una sesión de Analyst (F3, Dec-104): el SQL de cada respuesta elegida, listo para un
 * notebook, un `.sql`, un informe o un documento. No usa IA: sale de los pasos.
 *
 * El texto de cada formato lo monta la ventana, con los mismos escritores que el resto de la app
 * (`client/src/components/analyst/exportar.js`). Aquí, lo que sólo sabe el servidor: el SQL de
 * los pasos, qué nombres están libres, y escribir los archivos sin pisar ninguno.
 */
const fs = require('fs');
const path = require('path');
const { consulta, componer, ordenDe, falta, frase, TIPOS } = require('../flujos/listaDePasos');
const { col } = require('../flujos/pasos');
const { ErrorDeAnalyst } = require('./resultado');

const EXTENSIONES = ['.sqlnb', '.sql', '.amoxdeck', '.docx'];

/** Un nombre de celda legible y que sirva en SQL: «Ventas por región» → `ventas_por_region`. */
function nombreDeCelda(titulo, ocupados) {
    const base = String(titulo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/_+$/, '');
    const n = /^[a-z]/.test(base) ? base : `answer${base ? `_${base}` : ''}`;
    let libre = n;
    for (let k = 2; ocupados.has(libre) || /^(data|step_\d+|previous_step)$/.test(libre); k++) libre = `${n}_${k}`;
    ocupados.add(libre);
    return libre;
}

/** Un paso en una línea: el comentario de la persona, o su frase. */
const enPalabras = (p) => (p.nota?.startsWith('--') ? p.nota.split('\n')[0].slice(2).trim() : '') || frase(p);

/** Los nombres que un bloque o una tabla ya usan dentro de estas respuestas. */
const nombresDentro = (respuestas) => respuestas.flatMap(r => [r.origen, ...r.pasos, ...r.pasos.map(p => p.config?.source)]
    .flatMap(x => [x?.bloque, x?.desde, x?.tabla])).filter(Boolean).map(n => String(n).toLowerCase());

/**
 * Las respuestas elegidas, en su orden: `[{ id, titulo, nombre, lee, frases, todas, celda, materializada, consulta, archivo }]`,
 * o `{ id, titulo, falta }` si un paso está a medias.
 *
 * `respuestas`: todas las de la sesión, aplanadas (`{ id, titulo, origen, pasos, de }`; `de`, el id de la
 * que parte). Si esa también va, `celda` lee de la suya (`lee`) y `frases` son sólo los pasos que se
 * añaden. `todas`, `consulta` y `archivo` son la respuesta entera (`archivo`, con los pasos al final,
 * para volver a abrirla en Analyst).
 */
function respuestasElegidas(respuestas, ids, tablas = []) {
    const porId = new Map(respuestas.map(r => [r.id, r]));
    const ocupados = new Set([...tablas.map(t => String(t).toLowerCase()), ...nombresDentro(respuestas)]);
    const hechas = new Map();
    // Cada una detrás de aquella de la que parte, aunque en la sesión se hayan movido.
    const poner = (id) => {
        const r = porId.get(id);
        if (!r || hechas.has(id)) return;
        hechas.set(id, null);
        const previa = [];
        for (let x = porId.get(r.de); x && previa.length <= respuestas.length; x = porId.get(x.de)) previa.push(x);
        const madre = previa.find(x => ids.includes(x.id)) || null;
        if (madre) poner(madre.id);
        hechas.delete(id);

        const k = r.pasos.findIndex(p => falta(p));
        if (!r.origen || k >= 0) { hechas.set(id, { id, titulo: r.titulo, falta: r.origen ? (TIPOS[r.pasos[k].tipo] ? falta(r.pasos[k]) : 'Unknown step') : 'Choose where the data comes from' }); return; }
        const suya = madre && hechas.get(madre.id);
        const nombre = nombreDeCelda(r.titulo, ocupados);
        const pasos = suya?.nombre ? r.pasos.slice(madre.pasos.length) : r.pasos;
        const celda = consulta(suya?.nombre
            ? { origen: { tipo: 'sql', sql: `SELECT * FROM ${col(suya.nombre)}` }, pasos, orden: ordenDe(madre) }
            : { origen: r.origen, pasos });
        hechas.set(id, {
            id, titulo: r.titulo, nombre, lee: suya?.nombre || null, frases: pasos.map(enPalabras), todas: r.pasos.map(enPalabras), celda,
            // El motor no hace una vista con un pivote que abre sus columnas mirando los datos; una tabla temporal, sí.
            materializada: /\bpivot\b/i.test(celda),
            consulta: consulta({ origen: r.origen, pasos: r.pasos }),
            archivo: componer({ titulo: r.titulo, origen: r.origen, pasos: r.pasos }),
        });
    };
    respuestas.forEach(r => { if (ids.includes(r.id)) poner(r.id); });
    return [...hechas.values()];
}

/** Lo que ocuparía cada formato junto a su nombre: `''` es la carpeta de varios `.sql`. */
const OCUPA = { notebook: ['.sqlnb', '.sqlnb.state.json'], sql: ['.sql', ''], deck: ['.amoxdeck'], word: ['.docx'] };

/** Un nombre que no pise nada de ese formato; un informe, tampoco los gráficos de otro. */
function nombreLibre(raiz, titulo, formato) {
    const ocupa = OCUPA[formato] || Object.values(OCUPA).flat();
    // eslint-disable-next-line no-control-regex
    const base = String(titulo || '').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '') || 'Analysis';
    const deGraficos = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'analysis';
    let hay = [];
    if (formato === 'deck') try { hay = fs.readdirSync(path.join(raiz, 'charts')).map(f => f.toLowerCase()); } catch { /* no hay */ }
    for (let k = 1; ; k++) {
        const n = k === 1 ? base : `${base} ${k}`;
        const g = deGraficos(n);
        if (!ocupa.some(e => fs.existsSync(path.join(raiz, n + e))) && !hay.some(f => new RegExp(`^${g}_\\d+\\.amoxvis$`).test(f))) return { base: n, graficos: `charts/${g}` };
    }
}

async function tablasDe(db) {
    try {
        return (await db.systemQuery('SELECT table_name AS n FROM duckdb_tables() WHERE NOT temporary UNION SELECT view_name FROM duckdb_views() WHERE NOT temporary AND NOT internal')).map(f => f.n);
    } catch { return []; }
}

async function exportar(db, raiz, { titulo, respuestas, ids, formato }) {
    const todas = (Array.isArray(respuestas) ? respuestas : []).map(r => ({ ...r, pasos: Array.isArray(r.pasos) ? r.pasos : [] }));
    return { ...nombreLibre(raiz, titulo, formato), respuestas: respuestasElegidas(todas, Array.isArray(ids) ? ids : [], await tablasDe(db)) };
}

const PERMITIDAS = new Set([...EXTENSIONES, '.amoxvis', '.json']);

/** Escribe los archivos dentro del proyecto, todos o ninguno, y nunca encima de otro. */
async function guardar(raiz, archivos) {
    const lista = (Array.isArray(archivos) ? archivos : []).map((a) => {
        const donde = path.resolve(raiz, String(a.ruta || ''));
        const dentro = path.relative(raiz, donde);
        if (!dentro || dentro.startsWith('..') || path.isAbsolute(dentro) || !PERMITIDAS.has(path.extname(donde).toLowerCase())) throw new ErrorDeAnalyst('ruta', 'That file cannot be written there.');
        return { donde, dentro: dentro.replace(/\\/g, '/'), datos: a.base64 ? Buffer.from(a.base64, 'base64') : String(a.texto ?? '') };
    });
    const hechos = [];
    try {
        for (const a of lista) {
            await fs.promises.mkdir(path.dirname(a.donde), { recursive: true });
            await fs.promises.writeFile(a.donde, a.datos, { flag: 'wx' });
            hechos.push(a.donde);
        }
    } catch (e) {
        for (const h of hechos) await fs.promises.unlink(h).catch(() => { /* ya no está */ });
        if (e.code === 'EEXIST') throw new ErrorDeAnalyst('existe', `${path.basename(e.path)} already exists. Try again to use another name.`);
        throw new ErrorDeAnalyst('escribir', `The file could not be written: ${e.message}`);
    }
    return { rutas: lista.map(a => a.dentro) };
}

module.exports = { exportar, guardar, respuestasElegidas, nombreDeCelda };
