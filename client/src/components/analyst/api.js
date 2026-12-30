import { API_BASE } from '../../api.js';

async function pedir(metodo, ruta, cuerpo, signal) {
    const r = await fetch(`${API_BASE}/api/analyst/${ruta}`, {
        method: metodo, signal,
        ...(cuerpo === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || `The server answered ${r.status}`), { codigo: d.codigo || null });
    return d;
}

export const listarArchivos = () => pedir('GET', 'archivos');
export const listarSesiones = () => pedir('GET', 'sesiones');
export const leerSesion = (id) => pedir('GET', `sesiones/${id}`);
export const guardarSesion = (id, sesion) => pedir('PUT', `sesiones/${id}`, sesion);
export const borrarSesion = (id) => pedir('DELETE', `sesiones/${id}`);
export const abrirArchivo = (ruta) => pedir('POST', 'abrir', { ruta });
export const verRespuesta = (cuerpo, signal) => pedir('POST', 'ver', cuerpo, signal);
export const revisarPasos = (cuerpo, signal) => pedir('POST', 'revisar', cuerpo, signal);
export const columnasDeEntrada = (cuerpo, signal) => pedir('POST', 'columnas', cuerpo, signal);
export const valoresDe = (cuerpo, signal) => pedir('POST', 'valores', cuerpo, signal);
export const prepararArchivo = (origen, refrescar = false) => pedir('POST', 'preparar', { origen, refrescar });

/** Las tablas de la base abierta: `[{ esquema, tabla }]`. */
export async function listarTablas() {
    const r = await fetch(`${API_BASE}/api/db/schemas`);
    const d = await r.json();
    return (Array.isArray(d) ? d : []).flatMap(s => (s.tables || []).map(t => ({ esquema: s.schema, tabla: t.name })));
}
