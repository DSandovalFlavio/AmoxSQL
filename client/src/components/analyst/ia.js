/**
 * La IA de Analyst en la ventana, sin React ni red: lo hablado, la propuesta y cómo se dice qué
 * se envía. Lo prueba `scripts/probarAnalystCliente.mjs`; el servidor es `server/analyst/ia.js`.
 *
 * `sesion.charla`: [{ id, cuando, sobre, pregunta, tipo, estado, enviado, … }]
 *   sobre: la respuesta en la que se preguntó · tipo: 'pasos' | 'respuesta' | 'no' | 'faltan' | 'plan' (de un Deep Dive: `inmersion.js`)
 *   estado: 'pendiente' (una propuesta sin decidir) · 'dicha' (un texto a la vista) · 'aplicada' ·
 *           'descartada' · 'sustituida' (se siguió preguntando sobre ella) · 'cerrada'
 * `sesion.vistos`: otros archivos que la persona dejó ver a la IA.
 */
import { aplanar, conRespuesta, nuevoId, tituloDeOrigen } from './modelo.js';
import { claseDe, mejorMedida } from './clics.js';

export const PROVEEDORES = { anthropic: 'Anthropic', gemini: 'Google Gemini', minimax: 'MiniMax', ollama: 'Ollama' };
export const NIVELES = [
    { id: 'esquema', nombre: 'Only file and column names', nota: 'It builds the steps, but it cannot tell you what the numbers say.', corto: 'Sees names only' },
    { id: 'muestras', nombre: 'Names and 5 sample rows', nota: 'Recommended. It understands your data better, and does not see the results.', corto: 'Sees names and 5 rows' },
    { id: 'filas', nombre: 'The results too', nota: 'It can explain the numbers. Up to 50 rows of the result you are looking at are sent.', corto: 'Sees the results' },
];

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── Lo hablado ──────────────────────────────────────────────────────────────

export const conMensaje = (s, m) => ({ ...s, charla: [...(s.charla || []), m] });
export const conEstado = (s, id, estado) => ({ ...s, charla: (s.charla || []).map(m => (m.id === id ? { ...m, estado } : m)) });
/** Lo último que sigue a la vista en una respuesta: una propuesta por decidir, o un texto sin cerrar. */
export const alaVista = (s, id = s.activa) => (s.charla || []).findLast(m => m.sobre === id && ['pendiente', 'dicha'].includes(m.estado)) || null;
export const propuestaEn = (s, id = s.activa) => (s.charla || []).findLast(m => m.sobre === id && m.estado === 'pendiente') || null;
/** Una propuesta de antes, otra vez delante. Si ya es una respuesta, se abre esa. */
export function verDeNuevo(s, m) {
    if (s.respuestas.some(r => r.id === m.id)) return { ...s, activa: m.id };
    const de = (x) => (x.id === m.id ? (m.tipo === 'pasos' ? 'pendiente' : 'dicha') : x.sobre !== m.sobre ? x.estado : { pendiente: 'sustituida', dicha: 'cerrada' }[x.estado] || x.estado);
    return { ...s, activa: m.sobre, charla: s.charla.map(x => ({ ...x, estado: de(x) })) };
}

/** Lo que contestó el servidor, anotado. Seguir preguntando sobre una propuesta la sustituye, y sigue siendo aparte si lo era. */
export function anotarRespuesta(s, { sobre, pregunta, r, previa = null }) {
    const { tipo, titulo, nota, destino, vista, origen, pasos, texto, motivo, archivos, puntos, enviado } = r;
    const m = {
        id: nuevoId(), cuando: new Date().toISOString(), sobre, pregunta, tipo, enviado, estado: tipo === 'pasos' ? 'pendiente' : 'dicha',
        ...(tipo === 'pasos' ? { titulo, nota, destino: previa?.destino === 'nueva' ? 'nueva' : destino, vista, origen, pasos } : tipo === 'respuesta' ? { texto } : tipo === 'plan' ? { texto, puntos, archivos } : { motivo, ...(archivos ? { archivos } : {}) }),
    };
    // Una sola cosa a la vista por respuesta: un texto no se lleva la propuesta, que sigue por decidir.
    const fuera = (x) => x.sobre === sobre && (x.estado === 'dicha' || (x.estado === 'pendiente' && tipo === 'pasos'));
    return conMensaje({ ...s, charla: (s.charla || []).map(x => (fuera(x) ? { ...x, estado: x.estado === 'pendiente' ? 'sustituida' : 'cerrada' } : x)) }, m);
}

/** De la última a la primera pregunta útil, lo que se le recuerda al modelo. */
export const recuerdo = (s) => (s.charla || []).slice(-6).map(m => ({ pregunta: m.pregunta, titulo: m.titulo || (m.puntos && `Deep Dive: ${m.puntos.join('; ')}`), texto: m.texto || m.nota || m.motivo }));

/** Los archivos y tablas de la sesión que la IA puede leer, sin repetir: los de las respuestas y los añadidos. */
export function origenesDe(s) {
    const salida = [];
    const poner = (o, anadido) => { if (o && o.tipo !== 'respuesta' && o.tipo !== 'sql' && !salida.some(x => igual(x.origen, o))) salida.push({ origen: o, anadido }); };
    for (const r of s.respuestas) { poner(r.origen, false); for (const p of r.pasos) poner(p.config?.source, false); }
    for (const o of s.vistos || []) poner(o, true);
    return salida;
}

// ── La propuesta ────────────────────────────────────────────────────────────

/** La respuesta que nacería de una propuesta. Su id sale del mensaje: al aplicarla, la vista previa es ya ella. */
const nacida = (m) => ({ id: m.id, titulo: m.titulo, origen: m.origen, pasos: m.pasos, vista: m.vista });

/**
 * La sesión con la propuesta puesta: es lo que se ve en «Proposal» y lo que queda al aplicarla.
 * `donde`: 'esta' o 'nueva' (la persona puede quedársela aparte).
 */
export function conPropuesta(s, m, donde = m.destino) {
    const r = s.respuestas.find(x => x.id === m.sobre);
    if (donde === 'nueva' || !r) return s.respuestas.some(x => x.id === m.id) ? s : conRespuesta(s, nacida(m));
    const { previos, pasos } = aplanar(s, r);
    // Si parte de otra respuesta y la propuesta no toca lo que viene de ella, el vínculo sigue. Si lo toca, se suelta.
    const sigue = previos > 0 && igual(m.pasos.slice(0, previos), pasos.slice(0, previos));
    const nueva = {
        ...r, origen: sigue ? r.origen : m.origen, pasos: sigue ? m.pasos.slice(previos) : m.pasos,
        titulo: r.titulo === tituloDeOrigen(r.origen) && !r.pasos.length ? m.titulo : r.titulo,
        vista: m.vista === 'chart' ? 'chart' : r.vista,
    };
    return { ...s, activa: r.id, respuestas: s.respuestas.map(x => (x.id === r.id ? nueva : x)) };
}
export const aplicar = (s, m, donde) => conEstado(conPropuesta(s, m, donde), m.id, 'aplicada');

/** Qué cambia: cuáles de los pasos propuestos son nuevos y cuáles de los de ahora se irían. */
export function cambios(ahora, propuestos) {
    const quedan = [...ahora];
    const nuevos = new Set();
    propuestos.forEach((p, i) => { const k = quedan.findIndex(x => igual(x, p)); if (k < 0) nuevos.add(i); else quedan.splice(k, 1); });
    return { nuevos, quitados: quedan };
}

// ── Cómo se dice ────────────────────────────────────────────────────────────

/** Lo que sale con cada pregunta, siempre escrito bajo la caja. */
export function loQueSeEnvia(ia) {
    if (ia.local) return 'The AI runs on this computer: nothing is sent.';
    const quien = PROVEEDORES[ia.proveedor] || ia.proveedor;
    const base = `${quien} receives your question, your steps and the names of files and columns`;
    return { esquema: `${base}. No rows.`, muestras: `${base}, with 5 rows of each file above. Not the results.`, filas: `${base}, with 5 rows of each file above and up to 50 of the results.` }[ia.nivel];
}
export const loQueSeEnvio = (e, que = null) => (!e ? '' : e.proveedor === 'ollama' ? 'Answered on this computer' : `Sent to ${PROVEEDORES[e.proveedor] || e.proveedor}: ${que || { esquema: 'names only', muestras: 'names and 5 rows', filas: 'names, 5 rows and the result' }[e.nivel]} of ${e.archivos.join(', ')}`);
export const ESTADOS = { pendiente: 'Waiting for you', aplicada: 'Applied', descartada: 'Discarded', sustituida: 'Replaced by the next one' };

/** Tres preguntas que estos datos pueden contestar, sin gastar una llamada en pensarlas. */
export function ideas(cols) {
    const medida = mejorMedida(cols)?.nombre;
    const grupo = cols.find(c => claseDe(c.tipo) === 'texto')?.nombre;
    const fecha = cols.find(c => claseDe(c.tipo) === 'fecha')?.nombre;
    return [
        grupo && (medida ? `Which ${grupo} has the most ${medida}?` : `How many rows are there for each ${grupo}?`),
        medida && fecha && `How did ${medida} change from month to month?`,
        medida && grupo && `What share of ${medida} does each ${grupo} have?`,
    ].filter(Boolean);
}
