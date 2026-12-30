/**
 * La sesión de Analyst, sin React ni red: lo que se guarda, las pestañas abiertas, la cola de
 * guardado y cómo se dice cada cosa. Lo prueba `scripts/probarAnalystCliente.mjs`.
 *
 * Una sesión: { id, titulo, creada, actualizada, activa, respuestas: [{ id, titulo, origen, pasos, vista }] }
 */
import { claveDeProyecto } from '../../utils/vistaDeProyecto.js';

export const nuevoId = () => crypto.randomUUID();

const FORMATOS = /\.(csv|tsv|parquet|json|jsonl|ndjson|xlsx|xlsm)(\.gz)?$/i;
/** ¿Es un archivo que Analyst abre? (un `.txt` también se puede, pero no se ofrece) */
export const esDeDatos = (ruta) => FORMATOS.test(String(ruta || ''));

export const nombreDeArchivo = (ruta) => String(ruta || '').split(/[\\/]/).pop();
export const nombreDeOrigen = (o) => (o?.tipo === 'archivo' ? nombreDeArchivo(o.ruta) : o?.tipo === 'tabla' ? o.tabla : o?.tipo === 'fuente' ? o.nombre : 'Custom SQL');
export const tituloDeOrigen = (o) => (o?.tipo === 'archivo' ? nombreDeOrigen(o).replace(FORMATOS, '') : nombreDeOrigen(o)) || 'Untitled';

export const nuevaRespuesta = (origen, titulo) => ({ id: nuevoId(), titulo: titulo || tituloDeOrigen(origen), origen, pasos: [], vista: 'table' });
export function nuevaSesion(respuesta) {
    const ahora = new Date().toISOString();
    return { id: nuevoId(), titulo: respuesta.titulo, creada: ahora, actualizada: ahora, activa: respuesta.id, respuestas: [respuesta] };
}

export const conRespuesta = (s, r) => ({ ...s, activa: r.id, respuestas: [...s.respuestas, r] });
export const conCambio = (s, id, cambios) => ({ ...s, respuestas: s.respuestas.map(r => (r.id === id ? { ...r, ...cambios } : r)) });
/** Sin una respuesta: la abierta pasa a ser su vecina. */
export function sinRespuesta(s, id) {
    const i = s.respuestas.findIndex(r => r.id === id);
    const respuestas = s.respuestas.filter(r => r.id !== id);
    return { ...s, respuestas, activa: s.activa === id ? (respuestas[i] || respuestas[i - 1])?.id ?? null : s.activa };
}

/** Lo que decide qué filas se ven: si no cambia, no hay nada que volver a pedir. */
export const claveDeDatos = (r) => JSON.stringify([r.origen, r.pasos]);

// ── Las pestañas ────────────────────────────────────────────────────────────

const CLAVE = (proyecto) => `amoxsql-analyst-v1:${claveDeProyecto(proyecto)}`;
/** Las sesiones abiertas en este proyecto y la que se veía (`null`: la de empezar). */
export function leerPestanas(proyecto) {
    try {
        const p = JSON.parse(localStorage.getItem(CLAVE(proyecto)));
        const abiertas = (Array.isArray(p?.abiertas) ? p.abiertas : []).filter(x => typeof x === 'string');
        return { abiertas, activa: abiertas.includes(p?.activa) ? p.activa : null };
    } catch { return { abiertas: [], activa: null }; }
}
export function guardarPestanas(proyecto, { abiertas, activa }) {
    try { localStorage.setItem(CLAVE(proyecto), JSON.stringify({ abiertas, activa })); } catch { /* modo privado */ }
}
/** Cerrar una: si era la que se veía, se ve la de al lado. */
export function sinPestana({ abiertas, activa }, id) {
    const i = abiertas.indexOf(id);
    const quedan = abiertas.filter(x => x !== id);
    return { abiertas: quedan, activa: activa === id ? quedan[i] ?? quedan[i - 1] ?? null : activa };
}

// ── Guardar ─────────────────────────────────────────────────────────────────

/**
 * Cada cambio se guarda al momento, de uno en uno por sesión: si llegan varios mientras uno
 * viaja, sólo sale el último. `olvidar` espera al que viaja, para poder borrar el archivo sin
 * que un guardado rezagado lo vuelva a crear.
 */
export function crearColaDeGuardado(enviar, alFallar = () => {}) {
    const vivas = new Map();
    const correr = async (id, x) => {
        while (x.sesion) {
            const s = x.sesion;
            x.sesion = null;
            try { await enviar(id, s); } catch (e) { alFallar(e, s); }
        }
        vivas.delete(id);
    };
    return {
        poner(id, sesion) {
            const x = vivas.get(id);
            if (x) { x.sesion = sesion; return; }
            const nueva = { sesion };
            vivas.set(id, nueva);
            nueva.promesa = correr(id, nueva);
        },
        async olvidar(id) {
            const x = vivas.get(id);
            if (!x) return;
            x.sesion = null;
            await x.promesa;
        },
    };
}

// ── Cómo se dice ────────────────────────────────────────────────────────────

const numero = (n) => Number(n).toLocaleString();
export const filas = (n) => `${numero(n)} ${Number(n) === 1 ? 'row' : 'rows'}`;
/** «Rows 51–100 of 1,204»; sin el total, sólo las que se ven. */
export function textoDePagina({ desde, cuantas, total, hayMas }) {
    if (!cuantas) return desde ? 'No more rows' : 'No rows';
    if (total !== null && total !== undefined && !desde && !hayMas) return filas(total);
    return `Rows ${numero(desde + 1)}–${numero(desde + cuantas)}${total === null || total === undefined ? '' : ` of ${numero(total)}`}`;
}

export const tamano = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(1)} GB`);

/** El tipo de una columna, para quien no sabe de tipos. */
export function tipoEnPalabras(tipo) {
    const t = String(tipo || '').toUpperCase();
    if (t.endsWith(']')) return 'list';
    if (/^(U?(TINY|SMALL|BIG|HUGE)?INT(EGER)?|DECIMAL|NUMERIC|DOUBLE|FLOAT|REAL)\b/.test(t)) return 'number';
    if (t === 'DATE') return 'date';
    if (/^TIMESTAMP|^DATETIME/.test(t)) return 'date and time';
    if (/^TIME\b/.test(t)) return 'time';
    if (t === 'BOOLEAN') return 'yes or no';
    if (/^(VARCHAR|CHAR|TEXT|STRING|UUID|ENUM)\b/.test(t)) return 'text';
    return 'other';
}

/** Las sesiones por cuándo se tocaron: `[[etiqueta, sesiones]]`, sin grupos vacíos. */
export function porFecha(sesiones, ahora = new Date()) {
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const hace = (dias) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dias);
    const grupos = [['Today', hoy], ['Yesterday', hace(1)], ['This week', hace(7)], ['This month', hace(30)], ['Older', new Date(0)]].map(([t, d]) => [t, d, []]);
    for (const s of sesiones) (grupos.find(([, d]) => new Date(s.actualizada || 0) >= d) || grupos[4])[2].push(s);
    return grupos.filter(([, , l]) => l.length).map(([t, , l]) => [t, l]);
}
