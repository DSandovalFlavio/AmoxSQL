/**
 * En qué vista se abrió cada proyecto por última vez: Studio o Analyst (Dec-109).
 * Es de quien usa esta máquina, como el tema: vive en localStorage, no en el proyecto.
 */
const CLAVE = 'amoxsql-vistas';
export const claveDeProyecto = (ruta) => String(ruta || '').replace(/\\/g, '/').replace(/\/+$/, '');

function todas() {
    try { const o = JSON.parse(localStorage.getItem(CLAVE)); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}

/** 'studio' si nunca se abrió en Analyst. */
export const vistaDeProyecto = (ruta) => (todas()[claveDeProyecto(ruta)] === 'analyst' ? 'analyst' : 'studio');

export function recordarVista(ruta, vista) {
    if (!ruta) return;
    const t = todas();
    if (vista === 'analyst') t[claveDeProyecto(ruta)] = 'analyst';
    else delete t[claveDeProyecto(ruta)];
    try { localStorage.setItem(CLAVE, JSON.stringify(t)); } catch { /* modo privado */ }
}
