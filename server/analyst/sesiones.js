/**
 * Una sesión de Analyst es un archivo: `<proyecto>/.amoxsql/analyst/<id>.json` (Dec-99).
 *
 * Así vale con una base de sólo lectura, con un lago o sin base, y viaja con el proyecto.
 *
 *   { formato: 'amoxanalyst', version: 1, id, titulo, creada, actualizada, activa,
 *     respuestas: [{ id, titulo, origen, pasos, vista, grafico, inmersion?: id, hallazgo?: { texto, huella } }],
 *     inmersiones: [los Deep Dive: su plan y lo que contestaron],
 *     charla: [lo que se preguntó a la IA y qué fue de ello], vistos: [otros archivos que puede leer] }
 *
 * `origen` y `pasos` son los de `flujos/listaDePasos.js`; un paso a medias también se guarda
 * (en un `.sql` no cabría). `vista`: 'table' o 'chart'; `grafico`: lo elegido, con las claves de Story Flow. Las rutas de los archivos van relativas al proyecto.
 *
 * Puro disco: no toca el motor.
 */
const fs = require('fs');
const path = require('path');

const FORMATO = 'amoxanalyst';
const VERSION = 1;
const MAX_CHARLA = 200;
const ID = /^[a-z0-9][a-z0-9-]{5,63}$/i;

class ErrorDeSesion extends Error {
    constructor(codigo, mensaje) { super(mensaje); this.name = 'ErrorDeSesion'; this.codigo = codigo; }
}

const carpeta = (raiz) => path.join(raiz, '.amoxsql', 'analyst');
function archivoDe(raiz, id) {
    if (!ID.test(String(id ?? ''))) throw new ErrorDeSesion('id', 'That is not a session.');
    return path.join(carpeta(raiz), `${id}.json`);
}

const texto = (v, max = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

/** Lo que llega de la ventana, sólo con lo que es de una sesión. */
function normalizar(x, id) {
    const respuestas = (Array.isArray(x?.respuestas) ? x.respuestas : [])
        .filter(r => objeto(r) && ID.test(String(r.id ?? '')) && objeto(r.origen))
        .map(r => ({
            id: r.id, titulo: texto(r.titulo) || 'Untitled', origen: r.origen,
            pasos: Array.isArray(r.pasos) ? r.pasos.filter(objeto) : [],
            ...(r.vista ? { vista: texto(r.vista, 20) } : {}),
            ...(objeto(r.grafico) ? { grafico: r.grafico } : {}),
            ...(typeof r.inmersion === 'string' ? { inmersion: r.inmersion } : {}),
            ...(objeto(r.hallazgo) ? { hallazgo: r.hallazgo } : {}),
        }));
    return {
        formato: FORMATO, version: VERSION, id,
        titulo: texto(x?.titulo) || 'Untitled',
        creada: Number.isNaN(Date.parse(x?.creada)) ? new Date().toISOString() : x.creada,
        actualizada: new Date().toISOString(),
        activa: respuestas.some(r => r.id === x?.activa) ? x.activa : respuestas[0]?.id ?? null,
        respuestas,
        ...(Array.isArray(x?.charla) && x.charla.length ? { charla: x.charla.filter(m => objeto(m) && m.id).slice(-MAX_CHARLA) } : {}),
        ...(Array.isArray(x?.inmersiones) && x.inmersiones.length ? { inmersiones: x.inmersiones.filter(d => objeto(d) && d.id && Array.isArray(d.puntos)).slice(-50) } : {}),
        ...(Array.isArray(x?.vistos) && x.vistos.length ? { vistos: x.vistos.filter(objeto).slice(0, 20) } : {}),
    };
}

function leer(raiz, id) {
    const archivo = archivoDe(raiz, id);
    let crudo;
    try { crudo = fs.readFileSync(archivo, 'utf8'); } catch { throw new ErrorDeSesion('no_existe', 'This session is not in the project anymore.'); }
    let s;
    try { s = JSON.parse(crudo.replace(/^\uFEFF/, '')); } catch { throw new ErrorDeSesion('danada', 'This session cannot be read: its file is damaged.'); }
    if (s?.formato !== FORMATO || !Array.isArray(s.respuestas)) throw new ErrorDeSesion('danada', 'This session cannot be read: its file is damaged.');
    if (s.version > VERSION) throw new ErrorDeSesion('version', 'This session was made with a newer version of AmoxSQL.');
    return { ...s, id };
}

/** Guardar entera. Aparte y renombrado: un corte a mitad no deja el archivo a medias. */
function guardar(raiz, id, sesion) {
    const archivo = archivoDe(raiz, id);
    if (fs.existsSync(archivo)) {
        // Una de otra versión, o que no se pudo leer, no se pisa.
        leer(raiz, id);
    }
    const s = normalizar(sesion, id);
    fs.mkdirSync(carpeta(raiz), { recursive: true });
    const tmp = `${archivo}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(s, null, 2)}\n`, 'utf8');
    fs.renameSync(tmp, archivo);
    return s;
}

function borrar(raiz, id) {
    fs.rmSync(archivoDe(raiz, id), { force: true });
}

/** Las sesiones del proyecto, la última que se tocó primero. Una que no se puede leer también sale, y lo dice. */
function listar(raiz) {
    let nombres;
    try { nombres = fs.readdirSync(carpeta(raiz)); } catch { return []; }
    return nombres.filter(n => n.endsWith('.json') && ID.test(n.slice(0, -5))).map(n => {
        const id = n.slice(0, -5);
        try {
            const s = leer(raiz, id);
            return { id, titulo: s.titulo, creada: s.creada, actualizada: s.actualizada, respuestas: s.respuestas.length };
        } catch (e) {
            let cuando = null;
            try { cuando = fs.statSync(path.join(carpeta(raiz), n)).mtime.toISOString(); } catch { /* ya no está */ }
            return { id, titulo: id, actualizada: cuando, respuestas: 0, error: e.message };
        }
    }).sort((a, b) => String(b.actualizada).localeCompare(String(a.actualizada)));
}

module.exports = { listar, leer, guardar, borrar, normalizar, carpeta, ErrorDeSesion, VERSION };
