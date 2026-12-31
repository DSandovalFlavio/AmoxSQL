/**
 * Lo que enseña una respuesta de Analyst: una página de su tabla, el total de filas, la frase
 * de cada paso y el SQL.
 *
 * El SQL que se corre es el del archivo (`listaDePasos.js`), con dos diferencias que no cambian
 * el resultado: lee de la copia de trabajo si la hay (`copias.js`), y desempata el orden, para
 * que al pasar de página no se repita ni falte una fila.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const excel = require('../excel');
const { formatoDe } = require('../fuentes');
const { construir, componer, abrir: abrirLista, falta, frase, sqlDeOrigen, columnasQueUsa, mismoNombre, TIPOS } = require('../flujos/listaDePasos');
const { col, juntaDe, convertido } = require('../flujos/pasos');
const copias = require('./copias');

const CARRIL = 'analyst';
const POR_PAGINA = 50;
const MAX_POR_PAGINA = 500;
const MAX_COLUMNAS_PIVOTE = 100;
const MAX_VALORES = 200;

/** Un fallo que la persona puede entender: `codigo` dice a la pantalla qué ofrecer. */
class ErrorDeAnalyst extends Error {
    constructor(codigo, mensaje) { super(mensaje); this.name = 'ErrorDeAnalyst'; this.codigo = codigo; }
}

const nombre = (ruta) => String(ruta).split(/[\\/]/).pop();

/** El origen tal como se lee aquí: la ruta absoluta y el formato dicho. */
function enEstaMaquina(origen, raiz) {
    if (origen?.tipo !== 'archivo' || !origen.ruta) return origen;
    const ruta = path.isAbsolute(origen.ruta) ? origen.ruta : path.join(raiz, origen.ruta);
    return { ...origen, ruta, formato: origen.formato || formatoDe(ruta) || 'csv' };
}
const pasosAqui = (pasos, raiz) => pasos.map(p => (p.tipo === 'lookup' && p.config?.source ? { ...p, config: { ...p.config, source: enEstaMaquina(p.config.source, raiz) } } : p));

function bytesDe(origen, raiz) {
    try {
        const s = fs.statSync(origen.ruta);
        if (s.isFile()) return s.size;
    } catch { /* abajo */ }
    const clave = excel.claveDeLectura(raiz, origen.ruta);
    const donde = path.isAbsolute(clave) ? path.dirname(clave) : clave.includes('/') ? path.posix.dirname(clave) : 'the project folder';
    throw new ErrorDeAnalyst('no_existe', `${nombre(origen.ruta)} was moved, renamed or deleted. It was in ${donde}.`);
}

/** El error del motor, en una línea y sin su apellido. */
function explicar(e, origen) {
    if (e instanceof ErrorDeAnalyst || /Interrupted/i.test(e?.message || '')) return e;
    if (origen?.formato === 'xlsx') {
        const x = excel.explicar(e, origen.ruta);
        return new ErrorDeAnalyst(x.codigo || 'motor', x.message);
    }
    return new ErrorDeAnalyst('motor', String(e?.message || e).split('\n')[0].replace(/^[A-Za-z ]+ Error: /, ''));
}

/** Abrir un archivo en una respuesta nueva: su origen, y las hojas si es un libro. */
function abrir(raiz, ruta) {
    const o = enEstaMaquina({ tipo: 'archivo', ruta: String(ruta || '') }, raiz);
    if (!ruta) throw new ErrorDeAnalyst('ruta', 'Which file?');
    bytesDe(o, raiz);
    if (!formatoDe(o.ruta) && !/\.xls$/i.test(o.ruta)) throw new ErrorDeAnalyst('formato', `${nombre(o.ruta)} is not a file Analyst can open. It opens Excel, CSV, Parquet and JSON.`);
    const origen = { tipo: 'archivo', ruta: excel.claveDeLectura(raiz, o.ruta) };
    if (formatoDe(o.ruta) !== 'xlsx') {
        if (/\.xls$/i.test(o.ruta)) try { excel.comprobarLibro(o.ruta); } catch (e) { throw explicar(e, { formato: 'xlsx', ruta: o.ruta }); }
        return { origen };
    }
    try {
        const hojas = excel.hojas(o.ruta);
        // Como se leyó la última vez en este proyecto (la importación, Data Flow).
        const antes = excel.recordado(raiz, o.ruta);
        const opciones = antes && (!antes.hoja || hojas.includes(antes.hoja)) ? antes : {};
        return { origen: { ...origen, excel: { ...opciones, ...(opciones.hoja || opciones.hojas ? {} : { hoja: hojas[0] }) } }, hojas };
    } catch (e) { throw explicar(e, o); }
}

/** Una consulta en una respuesta nueva: los pasos que lleva, si la escribió Analyst, o ella entera de partida. */
function abrirSql(raiz, { ruta, sql }) {
    let texto = sql;
    if (ruta) {
        const donde = path.isAbsolute(ruta) ? ruta : path.join(raiz, ruta);
        try { texto = fs.readFileSync(donde, 'utf8'); } catch { throw new ErrorDeAnalyst('no_existe', `${nombre(ruta)} could not be read.`); }
    }
    const r = abrirLista(texto);
    if (!r.ok) throw new ErrorDeAnalyst('formato', `Analyst starts from one query that reads data. ${r.motivo}.`);
    return { titulo: r.doc.titulo || (ruta ? nombre(ruta).replace(/\.sql$/i, '') : ''), origen: r.doc.origen, pasos: r.doc.pasos };
}

/** Las hojas de un libro, o nada: no poder leerlas ya lo dirá la tabla. */
function hojasDe(origen) {
    if (origen?.formato !== 'xlsx') return null;
    try { return excel.hojas(origen.ruta); } catch { return null; }
}

/**
 * El `WITH … SELECT` de una página. Tras ordenar, las filas empatadas salen en cualquier
 * orden, y distinto en cada página: se desempata con todas las columnas. Un paso que quita
 * repetidos o junta filas tampoco promete ninguno.
 */
function sqlDePagina(partes, pasos, desde, cuantas) {
    const con = `${conBloques(partes)}\n`;
    const limite = `LIMIT ${cuantas} OFFSET ${desde}`;
    if (partes.propio) return `${con}SELECT * FROM (\n${partes.cierre}\n) AS _fin ${limite}`;
    const final = partes.bloques[partes.bloques.length - 1].nombreSql;
    const sinOrden = pasos.some(p => p.tipo === 'deduplicate');
    const orden = partes.orden ? `ORDER BY ${partes.orden}${pasos.some(p => p.tipo === 'sort') ? ', COLUMNS(*)' : ''}` : sinOrden ? 'ORDER BY ALL' : '';
    return `${con}SELECT * FROM ${final} ${orden} ${limite}`;
}
const sqlDeCuenta = (partes) => `${conBloques(partes)}\nSELECT count(*) AS n FROM ${finDe(partes)} AS _fin`;

/**
 * De dónde se lee un archivo: su copia si está, él mismo si no.
 * `copia`: 'lista' · 'pendiente' · 'no' (se lee directo).
 */
async function fuenteDe(db, origen, raiz) {
    if (origen?.tipo !== 'archivo') return { fuente: origen, copia: 'no', cambio: false };
    const bytes = bytesDe(origen, raiz);
    if (origen.formato === 'xlsx') try { excel.comprobarLibro(origen.ruta); } catch (e) { throw explicar(e, origen); }
    if (!copias.seCopia(origen, bytes) || copias.fallo(db, origen)) return { fuente: origen, copia: 'no', cambio: false };
    let c = copias.lista(db, origen);
    if (!c && copias.esChico(origen, bytes)) {
        try { await copias.preparar(db, origen, sqlDeOrigen(origen)); } catch (e) { throw explicar(e, origen); }
        c = copias.lista(db, origen);
    }
    return c ? { fuente: { tipo: 'sql', sql: `SELECT * FROM ${c.tabla}` }, copia: 'lista', cambio: c.cambio } : { fuente: origen, copia: 'pendiente', cambio: false };
}

/**
 * El documento, listo para correr: el origen y los archivos que se combinan apuntan a sus
 * copias. `pasos` son los que se pueden calcular: hasta el primero a medias, o hasta el primero
 * cuyo archivo no se puede leer.
 */
async function resolver(db, raiz, doc) {
    const todos = pasosAqui(Array.isArray(doc?.pasos) ? doc.pasos : [], raiz);
    const origen = enEstaMaquina(doc?.origen, raiz);
    const faltas = todos.map(falta);
    let corte = faltas.findIndex(Boolean);
    let motivo = corte < 0 ? null : faltas[corte];
    let roto = false;

    const { fuente, copia, cambio } = await fuenteDe(db, origen, raiz);
    const cambiados = cambio ? [nombre(origen.ruta)] : [];
    const pasos = [];
    for (const [i, p] of (corte < 0 ? todos : todos.slice(0, corte)).entries()) {
        if (p.tipo !== 'lookup') { pasos.push(p); continue; }
        const otro = p.config.source;
        try {
            const x = await fuenteDe(db, otro, raiz);
            if (x.cambio && !cambiados.includes(nombre(otro.ruta))) cambiados.push(nombre(otro.ruta));
            // Uno grande se copia por detrás; mientras, se lee directo.
            if (x.copia === 'pendiente') copias.preparar(db, otro, sqlDeOrigen(otro)).catch(() => { /* se seguirá leyendo directo */ });
            pasos.push({ ...p, config: { ...p.config, source: x.fuente } });
        } catch (e) { corte = i; motivo = explicar(e, otro).message; roto = true; break; }
    }
    return { origen, fuente, todos, pasos, faltas, corte, motivo, roto, copia, cambiados };
}

const conBloques = (partes) => `WITH ${partes.bloques.map(b => `${b.nombreSql} AS (\n${b.sql}\n)`).join(',\n')}`;
const finDe = (partes) => (partes.propio ? `(\n${partes.cierre}\n)` : partes.bloques[partes.bloques.length - 1].nombreSql);

/** Un pivote abre una columna por valor: con miles, la tabla no se puede ni leer. */
async function comprobarPivotes(q, fuente, pasos) {
    for (const [i, p] of pasos.entries()) {
        if (p.tipo !== 'pivot') continue;
        const partes = construir({ origen: fuente, pasos: pasos.slice(0, i) });
        const n = Number((await q(`${conBloques(partes)}\nSELECT count(DISTINCT ${col(p.config.pivotColumn)}) AS n FROM ${finDe(partes)} AS _fin`)).rows[0].n);
        if (n > MAX_COLUMNAS_PIVOTE) throw Object.assign(new Error(`${p.config.pivotColumn} has ${n.toLocaleString('en-US')} different values, and each one would be a column (up to ${MAX_COLUMNAS_PIVOTE})`), { paso: i });
    }
}

/** Tras un error del motor: qué paso lo causa y por qué, probando uno más cada vez. Null si es el origen. */
async function culpable(q, fuente, pasos, n) {
    let columnas = [];
    for (let i = 0; i <= pasos.length; i++) {
        const hasta = pasos.slice(0, i);
        try {
            if (i && hasta[i - 1].tipo === 'pivot') await comprobarPivotes(q, fuente, hasta);
            columnas = Object.keys((await q(sqlDePagina(construir({ origen: fuente, pasos: hasta }), hasta, 0, n))).types);
        } catch (e) {
            if (/Interrupted/i.test(e.message)) throw e;
            if (!i) return null;
            const sin = columnasQueUsa(pasos[i - 1]).find(c => !columnas.some(x => mismoNombre(x, c)));
            return { paso: i - 1, motivo: sin === undefined ? explicar(e).message : `It needs the column “${sin}”, which is not there anymore` };
        }
    }
    return null;
}

/**
 * Con qué comparar si un resultado sigue siendo el que era: lo que se escribió sobre él (un hallazgo)
 * deja de valer si cambia. Cabe entero en una página: sus filas, sin mirar el orden ni la última cifra
 * de una suma, que baila de una vez a otra. Si no: las columnas y el total. `null`: aún no se sabe.
 */
function huellaDe({ columnas, filas, total }) {
    if (total === null || total === undefined || (total <= POR_PAGINA && filas.length !== total)) return null;
    const fijo = (v) => (typeof v === 'number' ? Number(v.toPrecision(9)) : typeof v === 'bigint' ? String(v) : v);
    const cuerpo = total <= POR_PAGINA ? filas.map(f => JSON.stringify(columnas.map(c => fijo(f[c])))).sort() : [];
    return crypto.createHash('sha1').update(JSON.stringify([columnas, total, cuerpo])).digest('hex').slice(0, 16);
}

/**
 * Una página de una respuesta.
 *
 * `total` es null mientras no se sabe sin leer el archivo entero: lo sabrá la copia.
 * `copia`: 'lista' · 'pendiente' (la pantalla pide `preparar` y vuelve) · 'no' (se lee directo).
 * `aMedias`: el primer paso sin terminar, o que ya no se puede calcular (`roto`); la tabla es la
 * de los pasos de antes.
 * `hasta`: ver el resultado tras ese paso (su índice), sin dejar de decir los demás.
 */
async function ver(db, raiz, doc, { desde = 0, cuantas = POR_PAGINA, contar = true, hasta = null, trackId, cancelada } = {}) {
    const n = Math.min(Math.max(1, Math.trunc(Number(cuantas)) || POR_PAGINA), MAX_POR_PAGINA);
    const d = Math.max(0, Math.trunc(Number(desde)) || 0);
    const x = await resolver(db, raiz, doc);
    const { origen, fuente, todos, faltas, copia } = x;
    let { corte, motivo, roto } = x;
    let pasos = Number.isInteger(hasta) ? x.pasos.slice(0, hasta + 1) : x.pasos;

    const opciones = { lane: CARRIL, trackId, cancelada };
    const q = (sql) => db.queryWithMetadata(sql, opciones);
    const pagina = async () => {
        await comprobarPivotes(q, fuente, pasos);
        const partes = construir({ origen: fuente, pasos });
        const r = await q(sqlDePagina(partes, pasos, d, n + 1));
        const hayMas = r.rows.length > n;
        const filas = hayMas ? r.rows.slice(0, n) : r.rows;
        let total = !hayMas && (filas.length || !d) ? d + filas.length : null;
        if (total === null && contar && copia !== 'pendiente') total = Number((await q(sqlDeCuenta(partes))).rows[0].n);
        return { columnas: Object.keys(r.types), tipos: r.types, filas, desde: d, hayMas, total };
    };
    try {
        let r;
        try { r = await pagina(); } catch (e) {
            if (!pasos.length || /Interrupted/i.test(e.message)) throw e;
            const c = await culpable(q, fuente, pasos, n + 1);
            if (!c) throw e;
            corte = c.paso; motivo = c.motivo; roto = true;
            pasos = pasos.slice(0, corte);
            r = await pagina();
        }
        // Con `hasta`, los de después no se han probado: sólo se dice lo que se sabe.
        return {
            ...r, huella: huellaDe(r), copia, cambio: x.cambiados.length > 0, cambiados: x.cambiados, hojas: hojasDe(origen),
            pasos: todos.map((p, i) => ({ frase: faltas[i] ? (TIPOS[p.tipo] ? faltas[i] : 'Unknown step') : frase(p), falta: faltas[i], ...(roto && i === corte ? { roto: motivo } : {}) })),
            aMedias: corte < 0 ? null : { paso: corte, motivo, roto },
            sql: faltas.some(Boolean) ? null : componer({ titulo: doc.titulo, origen: doc.origen, pasos: doc.pasos || [] }),
        };
    } catch (e) { throw explicar(e, origen); }
}

// ── Para editar un paso ─────────────────────────────────────────────────────

/** El resultado de los pasos dados, como `{ con, fin }` para consultar encima. Lanza si alguno no se puede calcular. */
async function encima(db, raiz, doc) {
    const x = await resolver(db, raiz, doc);
    if (x.corte >= 0) throw new ErrorDeAnalyst('antes', 'Finish the steps before this one first.');
    const partes = construir({ origen: x.fuente, pasos: x.pasos });
    return { con: conBloques(partes), fin: finDe(partes), x };
}

/**
 * Las columnas que recibe el paso que viene detrás de `doc.pasos`: `[{ nombre, tipo }]`.
 * `crudo`: si no se puede, el motivo del motor y no «arregla el de antes» (lo lee la IA).
 */
async function columnas(db, raiz, doc, { crudo = false, ...opciones } = {}) {
    const { con, fin, x } = await encima(db, raiz, doc);
    try {
        const r = await db.queryWithMetadata(`${con}\nSELECT * FROM ${fin} AS _fin LIMIT 0`, { lane: CARRIL, ...opciones });
        return { columnas: Object.entries(r.types).map(([nombre, tipo]) => ({ nombre, tipo })), hojas: hojasDe(x.origen) };
    } catch (e) {
        if (!crudo && doc.pasos?.length && !/Interrupted/i.test(e.message)) throw new ErrorDeAnalyst('antes', 'A step before this one cannot be calculated. Fix it first.');
        throw explicar(e, x.origen);
    }
}

/**
 * Los valores distintos de una columna, los más repetidos primero (de una fecha, sus años).
 * `busca`: sólo los que lo contienen. `mas`: hay más de los que caben.
 */
async function valores(db, raiz, doc, { columna, anios = false, busca = '' }, opciones = {}) {
    const { con, fin, x } = await encima(db, raiz, doc);
    const v = anios ? `year(${col(columna)})` : col(columna);
    const filtro = busca ? ` AND contains(lower(${col(columna)}::VARCHAR), lower('${String(busca).replace(/'/g, "''")}'))` : '';
    try {
        const r = await db.queryWithMetadata(`${con}\nSELECT ${v} AS valor, count(*) AS n FROM ${fin} AS _fin WHERE ${v} IS NOT NULL${filtro} GROUP BY 1 ORDER BY ${anios ? '1 DESC' : 'n DESC, 1'} LIMIT ${MAX_VALORES + 1}`, { lane: CARRIL, ...opciones });
        return { valores: r.rows.slice(0, MAX_VALORES).map(f => ({ valor: f.valor, n: Number(f.n) })), mas: r.rows.length > MAX_VALORES };
    } catch (e) { throw explicar(e, x.origen); }
}

/** Los que dejan las mismas filas que había: no hace falta contarlas. */
const NO_CAMBIAN_FILAS = new Set(['sort', 'calculate', 'convert', 'drop_columns', 'rename_columns', 'share_of_total', 'change_from_previous']);

/**
 * Cuántas filas deja cada paso, y lo que conviene saber de él: `[{ filas, aviso? }]`.
 *   aviso: { tipo: 'parejas', sin, repetidas, ejemplos } · { tipo: 'vacias', n, ejemplos }
 * `origen`: las filas de partida. Se calla lo que no se pueda calcular.
 */
async function revisar(db, raiz, doc, opciones = {}) {
    const x = await resolver(db, raiz, doc);
    const q = (sql) => db.queryWithMetadata(sql, { lane: CARRIL, ...opciones });
    const pasos = [];
    if (x.copia === 'pendiente') return { origen: null, pasos };
    let origen = null;
    try {
        const contar = async (hasta) => Number((await q(sqlDeCuenta(construir({ origen: x.fuente, pasos: x.pasos.slice(0, hasta) })))).rows[0].n);
        let antes = origen = await contar(0);
        for (const [i, p] of x.pasos.entries()) {
            const filas = NO_CAMBIAN_FILAS.has(p.tipo) ? antes : await contar(i + 1);
            const aviso = await avisoDe(q, x.fuente, x.pasos.slice(0, i), p);
            pasos.push({ filas, ...(aviso ? { aviso } : {}) });
            antes = filas;
        }
    } catch (e) { if (/Interrupted/i.test(e.message)) throw e; /* el paso que no se puede calcular ya lo dice `ver` */ }
    return { origen, pasos };
}

async function avisoDe(q, fuente, antes, p) {
    if (p.tipo !== 'lookup' && !(p.tipo === 'convert' && p.config.to !== 'text')) return null;
    const partes = construir({ origen: fuente, pasos: antes });
    const con = conBloques(partes);
    const fin = finDe(partes);
    if (p.tipo === 'convert') {
        const k = col(p.config.column);
        const mal = `FROM ${fin} AS _src WHERE trim(${k}::VARCHAR) <> '' AND ${convertido(p.config)} IS NULL`;
        const n = Number((await q(`${con}\nSELECT count(*) AS n ${mal}`)).rows[0].n);
        if (!n) return null;
        const e = await q(`${con}\nSELECT DISTINCT ${k}::VARCHAR AS v ${mal} ORDER BY 1 LIMIT 3`);
        return { tipo: 'vacias', n, ejemplos: e.rows.map(f => f.v) };
    }
    const { keys, source } = p.config;
    const otro = `(${sqlDeOrigen(source)})`;
    const junta = juntaDe(keys);
    const suyas = keys.map(k => `_other.${col(k.right)}`).join(', ');
    const sin = `FROM ${fin} AS _src WHERE NOT EXISTS (SELECT 1 FROM ${otro} AS _other WHERE ${junta})`;
    const n = Number((await q(`${con}\nSELECT count(*) AS n ${sin}`)).rows[0].n);
    // Una pareja que sale dos veces en el otro archivo repite la fila de aquí: los totales saldrían de más.
    const rep = Number((await q(`${con}\nSELECT count(*) AS n FROM (SELECT ${suyas} FROM ${otro} AS _other WHERE EXISTS (SELECT 1 FROM ${fin} AS _src WHERE ${junta}) GROUP BY ${suyas} HAVING count(*) > 1)`)).rows[0].n);
    if (!n && !rep) return null;
    const e = n ? await q(`${con}\nSELECT DISTINCT concat_ws(' · ', ${keys.map(k => `coalesce(_src.${col(k.left)}::VARCHAR, '(empty)')`).join(', ')}) AS v ${sin} ORDER BY 1 LIMIT 3`) : { rows: [] };
    return { tipo: 'parejas', sin: n, repetidas: rep, ejemplos: e.rows.map(f => f.v) };
}

/** Hacer la copia de un archivo, o rehacerla. Que no se pueda no es un error: se seguirá leyendo directo. */
async function preparar(db, raiz, origenDado, { refrescar = false } = {}) {
    const origen = enEstaMaquina(origenDado, raiz);
    if (origen?.tipo !== 'archivo' || !copias.seCopia(origen, bytesDe(origen, raiz))) return { copia: 'no' };
    try {
        return { copia: 'lista', ...(await copias.preparar(db, origen, sqlDeOrigen(origen), { refrescar })) };
    } catch (e) {
        if (/Interrupted/i.test(e.message)) throw e;
        if (refrescar) throw explicar(e, origen);
        return { copia: 'no', motivo: explicar(e, origen).message };
    }
}

module.exports = { ver, columnas, valores, revisar, preparar, abrir, abrirSql, ErrorDeAnalyst, CARRIL, POR_PAGINA };
