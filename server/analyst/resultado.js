/**
 * Lo que enseña una respuesta de Analyst: una página de su tabla, el total de filas, la frase
 * de cada paso y el SQL.
 *
 * El SQL que se corre es el del archivo (`listaDePasos.js`), con dos diferencias que no cambian
 * el resultado: lee de la copia de trabajo si la hay (`copias.js`), y desempata el orden, para
 * que al pasar de página no se repita ni falte una fila.
 */
const fs = require('fs');
const path = require('path');
const excel = require('../excel');
const { formatoDe } = require('../fuentes');
const { construir, componer, falta, frase, sqlDeOrigen, TIPOS } = require('../flujos/listaDePasos');
const copias = require('./copias');

const CARRIL = 'analyst';
const POR_PAGINA = 50;
const MAX_POR_PAGINA = 500;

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
    const con = `WITH ${partes.bloques.map(b => `${b.nombreSql} AS (\n${b.sql}\n)`).join(',\n')}\n`;
    const limite = `LIMIT ${cuantas} OFFSET ${desde}`;
    if (partes.propio) return `${con}SELECT * FROM (\n${partes.cierre}\n) AS _fin ${limite}`;
    const final = partes.bloques[partes.bloques.length - 1].nombreSql;
    const sinOrden = pasos.some(p => p.tipo === 'deduplicate');
    const orden = partes.orden ? `ORDER BY ${partes.orden}${pasos.some(p => p.tipo === 'sort') ? ', COLUMNS(*)' : ''}` : sinOrden ? 'ORDER BY ALL' : '';
    return `${con}SELECT * FROM ${final} ${orden} ${limite}`;
}
const sqlDeCuenta = (partes) => `WITH ${partes.bloques.map(b => `${b.nombreSql} AS (\n${b.sql}\n)`).join(',\n')}\nSELECT count(*) AS n FROM ${partes.propio ? `(\n${partes.cierre}\n) AS _fin` : partes.bloques[partes.bloques.length - 1].nombreSql}`;

/**
 * Una página de una respuesta.
 *
 * `total` es null mientras no se sabe sin leer el archivo entero: lo sabrá la copia.
 * `copia`: 'lista' · 'pendiente' (la pantalla pide `preparar` y vuelve) · 'no' (se lee directo).
 * `aMedias`: el primer paso sin terminar; la tabla es la de los pasos de antes.
 */
async function ver(db, raiz, doc, { desde = 0, cuantas = POR_PAGINA, contar = true, trackId, cancelada } = {}) {
    const todos = pasosAqui(Array.isArray(doc?.pasos) ? doc.pasos : [], raiz);
    const origen = enEstaMaquina(doc?.origen, raiz);
    const n = Math.min(Math.max(1, Math.trunc(Number(cuantas)) || POR_PAGINA), MAX_POR_PAGINA);
    const d = Math.max(0, Math.trunc(Number(desde)) || 0);

    const faltas = todos.map(falta);
    const corte = faltas.findIndex(Boolean);
    const pasos = corte < 0 ? todos : todos.slice(0, corte);

    // De dónde se lee: la copia si está, el archivo si no.
    let fuente = origen;
    let copia = 'no';
    let cambio = false;
    if (origen?.tipo === 'archivo') {
        const bytes = bytesDe(origen, raiz);
        if (origen.formato === 'xlsx') try { excel.comprobarLibro(origen.ruta); } catch (e) { throw explicar(e, origen); }
        if (copias.seCopia(origen, bytes) && !copias.fallo(db, origen)) {
            let c = copias.lista(db, origen);
            if (!c && copias.esChico(origen, bytes)) {
                try { await copias.preparar(db, origen, sqlDeOrigen(origen)); } catch (e) { throw explicar(e, origen); }
                c = copias.lista(db, origen);
            }
            copia = c ? 'lista' : 'pendiente';
            if (c) { fuente = { tipo: 'sql', sql: `SELECT * FROM ${c.tabla}` }; cambio = c.cambio; }
        }
    }

    const opciones = { lane: CARRIL, trackId, cancelada };
    try {
        const partes = construir({ origen: fuente, pasos });
        const r = await db.queryWithMetadata(sqlDePagina(partes, pasos, d, n + 1), opciones);
        const hayMas = r.rows.length > n;
        const filas = hayMas ? r.rows.slice(0, n) : r.rows;
        let total = !hayMas && (filas.length || !d) ? d + filas.length : null;
        if (total === null && contar && copia !== 'pendiente') total = Number((await db.queryWithMetadata(sqlDeCuenta(partes), opciones)).rows[0].n);
        return {
            columnas: Object.keys(r.types), tipos: r.types, filas, desde: d, hayMas, total, copia, cambio,
            hojas: hojasDe(origen),
            pasos: todos.map((p, i) => ({ frase: faltas[i] ? (TIPOS[p.tipo] ? faltas[i] : 'Unknown step') : frase(p), falta: faltas[i] })),
            aMedias: corte < 0 ? null : { paso: corte, motivo: faltas[corte] },
            sql: corte < 0 ? componer({ titulo: doc.titulo, origen: doc.origen, pasos: doc.pasos || [] }) : null,
        };
    } catch (e) { throw explicar(e, origen); }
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

module.exports = { ver, preparar, abrir, ErrorDeAnalyst, CARRIL, POR_PAGINA };
