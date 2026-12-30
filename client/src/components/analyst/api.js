import { API_BASE } from '../../api.js';
import { loQueDice } from './modelo.js';

async function pedir(metodo, ruta, cuerpo, signal) {
    const r = await fetch(`${API_BASE}/api/analyst/${ruta}`, {
        method: metodo, signal,
        ...(cuerpo === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }),
    });
    return loQueDice(r);
}

export const listarArchivos = () => pedir('GET', 'archivos');
export const listarProcesos = () => pedir('GET', 'procesos');
export const leerProceso = (ruta) => pedir('POST', 'proceso', { ruta });
export const listarSesiones = () => pedir('GET', 'sesiones');
export const leerSesion = (id) => pedir('GET', `sesiones/${id}`);
export const guardarSesion = (id, sesion) => pedir('PUT', `sesiones/${id}`, sesion);
export const borrarSesion = (id) => pedir('DELETE', `sesiones/${id}`);
export const abrirArchivo = (ruta) => pedir('POST', 'abrir', { ruta });
export const verRespuesta = (cuerpo, signal) => pedir('POST', 'ver', cuerpo, signal);
export const revisarPasos = (cuerpo, signal) => pedir('POST', 'revisar', cuerpo, signal);
export const columnasDeEntrada = (cuerpo, signal) => pedir('POST', 'columnas', cuerpo, signal);
export const valoresDe = (cuerpo, signal) => pedir('POST', 'valores', cuerpo, signal);
export const abrirSql = (cuerpo) => pedir('POST', 'abrir-sql', cuerpo);
export const prepararExportacion = (cuerpo) => pedir('POST', 'exportar', cuerpo);
export const guardarExportados = (archivos) => pedir('POST', 'exportar/guardar', { archivos });
export const prepararArchivo = (origen, refrescar = false) => pedir('POST', 'preparar', { origen, refrescar });

// ── La IA ──
export const leerIA = () => pedir('GET', 'ia');
export const guardarIA = (cambios) => pedir('PUT', 'ia', cambios);
export const preguntarIA = (cuerpo, signal) => pedir('POST', 'preguntar', cuerpo, signal);
export const explicarIA = (cuerpo, signal) => pedir('POST', 'explicar', cuerpo, signal);
/** Los modelos de un proveedor. `listo`: hay con qué preguntarle (una clave, o Ollama con algún modelo). */
export async function modelosDe(proveedor) {
    if (proveedor === 'ollama') {
        const d = await (await fetch(`${API_BASE}/api/settings/ollama/models`)).json();
        const modelos = (d.models || []).map(m => ({ id: m.name, label: m.name }));
        return { modelos, listo: modelos.length > 0 };
    }
    const [d, c] = await Promise.all([`models/${proveedor}`, 'config'].map(q => fetch(`${API_BASE}/api/settings/${q}`).then(r => r.json())));
    // Sin clave la lista es de relleno. Gemini también vale con la cuenta de Google Cloud de este equipo.
    const conClave = !!c[`${proveedor}ApiKey`] || (proveedor === 'gemini' && !!c.gcpProject);
    return { modelos: d.models || [], listo: conClave || !['fallback', 'error'].includes(d.source) };
}

/** Las tablas de la base abierta: `[{ esquema, tabla }]`. */
export async function listarTablas() {
    const r = await fetch(`${API_BASE}/api/db/schemas`);
    const d = await r.json();
    return (Array.isArray(d) ? d : []).flatMap(s => (s.tables || []).map(t => ({ esquema: s.schema, tabla: t.name })));
}
