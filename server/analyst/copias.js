/**
 * La copia de trabajo de un archivo lento de leer (Dec-100 y Dec-108).
 *
 * Un Excel, un CSV o un JSON se copian una vez a una tabla en memoria y cada clic lee de ahí;
 * un Parquet o una tabla se leen donde están. El archivo nunca se toca.
 *
 * Las copias viven en su propio catálogo, `amox_analyst`, y no en tablas temporales: una
 * temporal sólo la ve la conexión que la crea, y aquí copia un carril y lee otro, para que
 * la primera vista no espere a la copia. Se olvidan solas si el motor se reinicia, y al abrir
 * otro proyecto (`soltarTodo`).
 */
const fs = require('fs');
const registrador = require('../registrador');

const CATALOGO = 'amox_analyst';
const CARRIL = 'copias';
const MAXIMAS = 8;
const TOPE_BYTES = 2 * 1024 ** 3;
// Por debajo de esto se copia antes de contestar: tarda menos que pintar dos veces.
const CHICO = { csv: 8 * 1024 ** 2, json: 4 * 1024 ** 2, xlsx: 300 * 1024 };

let instancia = null;
let copias = new Map();     // clave → { tabla, firma, filas, usada } y/o { promesa, error }
let serie = 0;
let epoca = 0;

const claveDe = (origen) => JSON.stringify([origen.ruta, origen.formato || null, origen.excel || null, origen.csv || null]);
const firmaDe = (ruta) => { const s = fs.statSync(ruta); return `${s.mtimeMs}:${s.size}`; };

/** Las de otra instancia del motor ya no existen. */
function alDia(db) {
    if (instancia !== db.instance) { instancia = db.instance; copias = new Map(); epoca++; }
}

/** ¿Se copia este archivo? `origen.formato` ya resuelto. */
function seCopia(origen, bytes) {
    return Object.hasOwn(CHICO, origen.formato) && bytes <= TOPE_BYTES;
}
const esChico = (origen, bytes) => bytes <= (CHICO[origen.formato] ?? 0);

/** La copia lista de un origen: `{ tabla, filas, cambio }` (`cambio`: el archivo es otro desde entonces), o null. */
function lista(db, origen) {
    alDia(db);
    const c = copias.get(claveDe(origen));
    if (!c?.tabla) return null;
    c.usada = ++serie;
    let cambio = false;
    try { cambio = firmaDe(origen.ruta) !== c.firma; } catch { cambio = true; }
    return { tabla: c.tabla, filas: c.filas, cambio };
}

/** ¿Falló ya al copiarse, con el archivo tal como está? Entonces se lee directo y no se insiste. */
function fallo(db, origen) {
    alDia(db);
    const c = copias.get(claveDe(origen));
    try { return !!c?.error && c.error.firma === firmaDe(origen.ruta); } catch { return false; }
}

/**
 * Copiar (una vez: quien la pide mientras tanto espera a la misma). `refrescar`: otra vez,
 * aunque ya haya; la de antes sirve hasta que la nueva está lista.
 */
function preparar(db, origen, select, { refrescar = false } = {}) {
    alDia(db);
    const clave = claveDe(origen);
    const c = copias.get(clave) || {};
    if (c.promesa) return c.promesa;
    if (c.tabla && !refrescar) return Promise.resolve({ filas: c.filas });
    const mia = epoca;
    const vieja = c.tabla;
    const firma = firmaDe(origen.ruta);     // antes de leer: si cambia a mitad, se nota
    const tabla = `${CATALOGO}.main.amox_copia_${++serie}`;
    const q = (sql) => db.queryWithMetadata(sql, { lane: CARRIL, trackId: tabla, cancelada: () => mia !== epoca });
    c.promesa = (async () => {
        try {
            await q(`ATTACH IF NOT EXISTS ':memory:' AS ${CATALOGO}`);
            await q(`CREATE TABLE ${tabla} AS ${select}`);
            const filas = Number((await q(`SELECT count(*) AS n FROM ${tabla}`)).rows[0].n);
            if (mia !== epoca) throw new Error('INTERRUPT Error: Interrupted!');
            Object.assign(c, { tabla, firma, filas, usada: ++serie });
            delete c.error;
            if (vieja) await soltar(db, vieja);
            await aligerar(db);
            return { filas };
        } catch (e) {
            await soltar(db, tabla);
            if (mia === epoca) c.error = { firma, mensaje: e.message };
            throw e;
        } finally {
            delete c.promesa;
        }
    })();
    copias.set(clave, c);
    return c.promesa;
}

const soltar = (db, tabla) => db.query(`DROP TABLE IF EXISTS ${tabla}`, { lane: CARRIL }).catch(e => registrador.aviso('[analyst] drop:', String(e.message).split('\n')[0]));

/** Nunca más de `MAXIMAS`: se va la que hace más que no se usa. */
async function aligerar(db) {
    const listas = [...copias].filter(([, c]) => c.tabla && !c.promesa).sort((a, b) => a[1].usada - b[1].usada);
    for (const [clave, c] of listas.slice(0, Math.max(0, listas.length - MAXIMAS + 1))) {
        copias.delete(clave);
        await soltar(db, c.tabla);
    }
}

/** Al abrir otro proyecto: la que esté a medias se corta y las demás se sueltan. */
async function soltarTodo(db) {
    alDia(db);
    const tablas = [...copias.values()].map(c => c.tabla).filter(Boolean);
    const corriendo = db._running?.[CARRIL];
    epoca++;
    copias = new Map();
    if (corriendo) db.interruptQuery(CARRIL);
    for (const t of tablas) await soltar(db, t);
}

module.exports = { CATALOGO, lista, fallo, preparar, seCopia, esChico, soltarTodo };
