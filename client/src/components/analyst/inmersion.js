/**
 * Un Deep Dive dentro de la sesión (F6), sin React ni red. Lo prueba `scripts/probarAnalystCliente.mjs`.
 *
 * `sesion.inmersiones`: [{ id, cuando, pregunta, texto, base: { origen, pasos, titulo }, lee, estado, puntos, informe? }]
 *   puntos: [{ texto, estado: 'pendiente' | 'hecho' | 'sin_respuesta' | 'fallo', respuesta?: id, motivo? }]
 *   lee: la persona dejó que la IA viera los resultados de ESTE Deep Dive
 *   estado: 'corriendo' | 'detenida' | 'hecha' · informe: { texto, falta, sinComprobar, enviado }
 *
 * Lo que encuentra cada punto es una respuesta más (`respuesta.inmersion`: de cuál es;
 * `respuesta.hallazgo`: { texto, huella }, lo que la IA dijo de ella): se edita, se deshace y se
 * exporta como todas. Un Deep Dive nunca cambia una respuesta que ya estaba.
 */
import { aplanar, nuevoId, sinRespuesta } from './modelo.js';

export const nuevaInmersion = ({ pregunta, texto, puntos, lee, base }) => ({
    id: nuevoId(), cuando: new Date().toISOString(), pregunta, texto, base, lee, estado: 'corriendo', puntos: puntos.map(t => ({ texto: t, estado: 'pendiente' })),
});
export const claveDe = (id) => `inmersion|${id}`;

export const buscar = (s, id) => (s.inmersiones || []).find(d => d.id === id) || null;
export const conInmersion = (s, id, cambios) => ({ ...s, inmersiones: (s.inmersiones || []).map(d => (d.id === id ? { ...d, ...cambios } : d)) });
export const conPunto = (s, id, i, cambios) => conInmersion(s, id, { puntos: buscar(s, id).puntos.map((p, k) => (k === i ? { ...p, ...cambios } : p)) });

/** Lo que encontró un punto, detrás de lo que ya encontraron los otros. La respuesta abierta no cambia. */
export function conHallazgo(s, id, i, r) {
    const nueva = { id: nuevoId(), titulo: r.titulo, origen: r.origen, pasos: r.pasos, vista: r.vista, inmersion: id };
    const ultima = s.respuestas.findLastIndex(x => x.inmersion === id);
    const respuestas = s.respuestas.toSpliced(ultima < 0 ? s.respuestas.length : ultima + 1, 0, nueva);
    return conPunto({ ...s, respuestas }, id, i, { estado: 'hecho', respuesta: nueva.id, motivo: undefined });
}
/** Lo que dijo la IA al ver los resultados. */
export function conInforme(s, id, r) {
    const de = new Map(r.hallazgos.map(h => [h.id, h]));
    return conInmersion({ ...s, respuestas: s.respuestas.map(x => (de.get(x.id)?.texto ? { ...x, hallazgo: { texto: de.get(x.id).texto, huella: de.get(x.id).huella } } : x)) },
        id, { estado: 'hecha', lee: true, informe: { texto: r.texto, falta: r.falta, sinComprobar: r.sinComprobar, enviado: r.enviado } });
}
/** Lo encontrado hasta ahora, dicho entero, como lo pide el servidor. */
export const hallazgosDe = (s, d) => d.puntos.map(p => s.respuestas.find(r => r.id === p.respuesta)).filter(Boolean)
    .map((r) => { const { origen, pasos } = aplanar(s, r); return { id: r.id, titulo: r.titulo, origen, pasos }; });

const hechos = (d) => d.puntos.filter(p => p.respuesta);
/** Quitados todos sus hallazgos (o deshecho entero), deja de verse. Si no encontró nada, se ve para poder decirlo. */
export const seVe = (s, d) => d.estado !== 'quitada' && (!hechos(d).length || hechos(d).some(p => s.respuestas.some(r => r.id === p.respuesta)));
/** ¿Deshicieron algo mientras corría? Entonces no se sigue. */
export const deshecha = (s, d) => hechos(d).some(p => !s.respuestas.some(r => r.id === p.respuesta));
export const sinInmersion = (s, id) => conInmersion(s.respuestas.filter(r => r.inmersion === id).reduce((x, r) => sinRespuesta(x, r.id), s), id, hechos(buscar(s, id)).length ? {} : { estado: 'quitada' });

/** Cómo se lee la sesión: las respuestas en orden, y cada Deep Dive delante de lo suyo. */
export function enBloques(s) {
    const salida = [];
    const puestas = new Set();
    for (const r of s.respuestas) {
        const d = r.inmersion && !puestas.has(r.inmersion) ? buscar(s, r.inmersion) : null;
        if (d) { puestas.add(d.id); salida.push({ tipo: 'inmersion', d }); }
        salida.push({ tipo: 'respuesta', r });
    }
    for (const d of s.inmersiones || []) if (!puestas.has(d.id) && seVe(s, d)) salida.push({ tipo: 'inmersion', d });
    return salida;
}

/** ¿Lo que se escribió sobre un resultado sigue hablando de ese resultado? Sin poder saberlo todavía, sí. */
export const alDia = (r, datos) => !r?.hallazgo?.huella || !datos?.huella || datos.huella === r.hallazgo.huella;
/** La contestación se apoya en todos los suyos: con que cambie uno, o falte, ya no vale igual. */
export const informeAlDia = (s, d, datos) => !deshecha(s, d) && hechos(d).every(p => alDia(s.respuestas.find(r => r.id === p.respuesta), datos[p.respuesta]));

/**
 * Lo que un Deep Dive añade a un documento, por respuesta: `{ dicho, inmersion? }`. La contestación va
 * con la primera de las suyas que se lleva. Lo que ya no habla de estos resultados, no sale.
 */
export function paraExportar(s, ids, datos) {
    const puestas = new Set();
    return Object.fromEntries(ids.map((id) => {
        const r = s.respuestas.find(x => x.id === id);
        const d = r.inmersion && !puestas.has(r.inmersion) ? buscar(s, r.inmersion) : null;
        if (d) puestas.add(d.id);
        return [id, {
            dicho: r.hallazgo?.texto && alDia(r, datos[id]) ? r.hallazgo.texto : '',
            ...(d?.informe && informeAlDia(s, d, datos) ? { inmersion: { pregunta: d.pregunta, texto: d.informe.texto, falta: d.informe.falta, sinComprobar: d.informe.sinComprobar || [] } } : {}),
        }];
    }));
}

/** Cuántas veces se llama al modelo, como mucho y sin contar correcciones. */
export const llamadas = (puntos, lee) => puntos + (lee ? 1 : 0);
/** Las frases de un punto en el índice. */
export const ESTADO_DE_PUNTO = { pendiente: 'Not looked at yet', sin_respuesta: 'These data cannot answer it', fallo: 'It could not be calculated' };
