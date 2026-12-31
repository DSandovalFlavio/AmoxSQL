/**
 * Las rutas /api/analyst/*: la vista Analyst (6.2). Las sesiones son archivos del proyecto
 * (`analyst/sesiones.js`); lo que se ve en cada respuesta sale de `analyst/resultado.js`.
 */
const crypto = require('crypto');
const express = require('express');
const dbManager = require('../DatabaseManager');
const registrador = require('../registrador');
const { leerLimite } = require('../ai/errores');
const sesiones = require('../analyst/sesiones');
const archivos = require('../analyst/archivos');
const resultado = require('../analyst/resultado');
const exportacion = require('../analyst/exportar');
const ia = require('../analyst/ia');
const aiManager = require('../AiManager');
const ctx = require('./compartido');

const rutas = express.Router();

const ESTADOS = { no_existe: 404, id: 400, ruta: 400, danada: 422, version: 409, ocupada: 409, sin_proyecto: 409 };
function responderError(res, e) {
    if (res.headersSent || res.destroyed) return;
    if (/Interrupted/i.test(e?.message || '')) return res.status(499).json({ error: 'Stopped', codigo: 'parada' });
    if (!e?.codigo) registrador.error('[analyst]', e);
    res.status(ESTADOS[e?.codigo] || (e?.codigo ? 422 : 500)).json({ error: String(e?.message || e).split('\n')[0], codigo: e?.codigo || null });
}
/** Con un proyecto abierto: sin él, ROOT_DIR es la carpeta de instalación y nada debe escribir ahí. */
const conProyecto = (fn) => async (req, res) => {
    try {
        if (!ctx.PROYECTO_ABIERTO) throw new sesiones.ErrorDeSesion('sin_proyecto', 'Open a project first.');
        const r = await fn(req, res);
        if (r !== undefined && !res.destroyed) res.json(r);
    } catch (e) { responderError(res, e); }
};

rutas.get('/api/analyst/archivos', conProyecto(() => archivos.listar(ctx.ROOT_DIR)));

/** Los procesos de Data Flow preparados como formulario, y uno entero. Se corren por `/api/chains/run`. */
rutas.get('/api/analyst/procesos', conProyecto(() => archivos.procesos(ctx.ROOT_DIR)));
rutas.post('/api/analyst/proceso', conProyecto((req) => archivos.proceso(ctx.ROOT_DIR, req.body?.ruta)));

rutas.get('/api/analyst/sesiones', conProyecto(() => sesiones.listar(ctx.ROOT_DIR)));
rutas.get('/api/analyst/sesiones/:id', conProyecto((req) => sesiones.leer(ctx.ROOT_DIR, req.params.id)));
rutas.put('/api/analyst/sesiones/:id', conProyecto((req) => {
    const s = sesiones.guardar(ctx.ROOT_DIR, req.params.id, req.body);
    return { id: s.id, actualizada: s.actualizada };
}));
rutas.delete('/api/analyst/sesiones/:id', conProyecto((req) => { sesiones.borrar(ctx.ROOT_DIR, req.params.id); return { ok: true }; }));

/** Un archivo como punto de partida: `{ origen, hojas? }`. */
rutas.post('/api/analyst/abrir', conProyecto((req) => resultado.abrir(ctx.ROOT_DIR, req.body?.ruta)));
/** Una consulta de Studio (`sql`, o el `.sql` de `ruta`): `{ titulo, origen, pasos }`. */
rutas.post('/api/analyst/abrir-sql', conProyecto((req) => resultado.abrirSql(ctx.ROOT_DIR, req.body || {})));

/** Llevarse la sesión: el SQL de las respuestas elegidas y un nombre libre; y escribir los archivos. */
rutas.post('/api/analyst/exportar', conProyecto((req) => exportacion.exportar(dbManager, ctx.ROOT_DIR, req.body || {})));
rutas.post('/api/analyst/exportar/guardar', conProyecto((req) => exportacion.guardar(ctx.ROOT_DIR, req.body?.archivos)));

/** Una consulta de la pantalla: si la ventana deja de esperarla, se corta. */
const consulta = (fn) => conProyecto(async (req, res) => {
    const { origen, pasos, titulo } = req.body || {};
    // Un archivo se lee aunque dbt tenga la base; una tabla de esa base, no.
    const { hallazgos = req.body?.inmersion?.hallazgos } = req.body || {};
    const deTabla = [{ origen, pasos }, ...(Array.isArray(hallazgos) ? hallazgos : [])]
        .some(d => [d?.origen, ...(Array.isArray(d?.pasos) ? d.pasos : []).map(p => p?.config?.source)].some(o => o?.tipo === 'tabla'));
    if (deTabla && dbManager.prestada) throw new resultado.ErrorDeAnalyst('ocupada', 'dbt is using this database. It will be back as soon as dbt finishes.');
    const trackId = crypto.randomUUID();
    let cancelada = false;
    const corte = new AbortController();
    res.on('close', () => {
        if (res.writableFinished) return;
        cancelada = true;
        corte.abort();
        // Sólo si es la que corre: un aviso sin dueño se lo lleva la consulta siguiente.
        if (dbManager.isRunning(resultado.CARRIL, trackId)) dbManager.interruptQuery(resultado.CARRIL);
    });
    return fn({ origen, pasos, titulo }, req.body, { trackId, cancelada: () => cancelada }, corte.signal);
});

/** Una página de una respuesta. */
rutas.post('/api/analyst/ver', consulta((doc, { desde, cuantas, contar, hasta }, o) => resultado.ver(dbManager, ctx.ROOT_DIR, doc, { desde, cuantas, contar, hasta, ...o })));
/** Las filas que deja cada paso, y lo que conviene saber de él. */
rutas.post('/api/analyst/revisar', consulta((doc, _, o) => resultado.revisar(dbManager, ctx.ROOT_DIR, doc, o)));
/** Para editar un paso: las columnas que recibe (`pasos`: los de antes) y los valores de una. */
rutas.post('/api/analyst/columnas', consulta((doc, _, o) => resultado.columnas(dbManager, ctx.ROOT_DIR, doc, o)));
rutas.post('/api/analyst/valores', consulta((doc, { columna, anios, busca }, o) => resultado.valores(dbManager, ctx.ROOT_DIR, doc, { columna, anios, busca }, o)));

// ── La IA (F5) ──────────────────────────────────────────────────────────────

/** Dónde corre y qué ve. Es de Analyst: cambiarlo aquí no cambia el asistente de Studio. */
rutas.get('/api/analyst/ia', conProyecto(() => ia.comoEsta(aiManager.getConfig())));
rutas.put('/api/analyst/ia', conProyecto((req) => {
    const config = ia.cambiar(aiManager.getConfig(), req.body || {});
    aiManager.saveConfig(config);
    return ia.comoEsta(config);
}));
/** Lo que habla con el modelo. Si la ventana deja de esperar, se corta. */
const conModelo = (fn) => consulta(async (_, cuerpo, o, signal) => {
    const { estado, proveedor, modelo, ve } = ia.ajustes(aiManager.getConfig());
    if (estado !== 'si') throw new resultado.ErrorDeAnalyst('sin_ia', 'Set up AI first.');
    let llm;
    try { llm = aiManager.getModel(proveedor, modelo); } catch (e) { throw new resultado.ErrorDeAnalyst('sin_ia', e.message); }
    const { generateText } = require('ai');
    const generar = async (pedido) => {
        try {
            const r = await generateText({ model: llm, system: pedido.system, prompt: pedido.prompt, abortSignal: pedido.signal, maxRetries: 1 });
            if (proveedor === 'gemini') aiManager.trackUsage(modelo, r.usage);
            return r;
        } catch (e) {
            if (signal.aborted) throw new Error('Interrupted');
            registrador.aviso('[analyst] el proveedor de IA falló:', String(e?.message || e).split('\n')[0]);
            const l = leerLimite(e);
            throw new resultado.ErrorDeAnalyst('proveedor', l.esLimite ? `${modelo} has no quota left right now${l.segundos && !l.diaria ? `. Try again in ${l.segundos} seconds` : ''}.` : `${modelo || proveedor} did not answer: ${String(e?.message || e).split('\n')[0].slice(0, 300)}`);
        }
    };
    return fn(dbManager, ctx.ROOT_DIR, cuerpo, { proveedor, ve, generar, signal, ...o });
});
/** Una pregunta: contesta una propuesta, un plan o un texto; no cambia nada. */
rutas.post('/api/analyst/preguntar', conModelo(ia.preguntar));
/** El cierre de un Deep Dive: qué dicen sus resultados. */
rutas.post('/api/analyst/explicar', conModelo(ia.explicar));

/** La copia de trabajo de un archivo (`refrescar`: de nuevo, porque cambió). Contesta cuando está. */
rutas.post('/api/analyst/preparar', conProyecto((req) => resultado.preparar(dbManager, ctx.ROOT_DIR, req.body?.origen, { refrescar: req.body?.refrescar === true })));

module.exports = rutas;
