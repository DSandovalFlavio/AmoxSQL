import { useCallback, useEffect, useRef, useState } from 'react';
import { explicarIA, preguntarIA } from './api';
import { origenesDe } from './ia.js';
import { buscar, claveDe, conHallazgo, conInforme, conInmersion, conPunto, deshecha, hallazgosDe } from './inmersion.js';

/** Fallos de un punto que no impiden mirar los demás. */
const DEL_PUNTO = ['no_sirve', 'motor'];

/**
 * El que hace los puntos de un Deep Dive, uno tras otro: cada uno puede apoyarse en lo que dejaron los
 * de antes. Lo hecho se guarda en la sesión al momento; parar, o cerrar, no pierde nada.
 */
export default function useInmersion(guardada, cambiar) {
    const [marcha, setMarcha] = useState(null);     // { id, punto, explicando }
    const [error, setError] = useState(null);       // { id, error }
    const corte = useRef(null);
    useEffect(() => () => corte.current?.abort(), []);
    const parar = useCallback(() => corte.current?.abort(), []);

    /** Cambia la sesión y devuelve cómo queda: `cambiar` la da siempre al día. */
    const hacer = useCallback((fn, clave) => { let s = null; cambiar((x) => { s = fn(x); return s; }, clave); return s; }, [cambiar]);

    const correr = useCallback(async (id, { soloExplicar = false } = {}) => {
        if (corte.current) return;
        const c = new AbortController();
        corte.current = c;
        setError(null);
        const clave = claveDe(id);
        const vivo = () => !c.signal.aborted;
        try {
            let s = hacer(x => conInmersion(x, id, soloExplicar ? {} : { estado: 'corriendo' }));
            let d = buscar(s, id);
            for (let i = 0; !soloExplicar && i < d.puntos.length; i++) {
                if (d.puntos[i].estado !== 'pendiente') continue;
                setMarcha({ id, punto: i });
                let hecho;
                try {
                    const { base } = d;
                    const r = await preguntarIA({
                        pregunta: d.puntos[i].texto, ...base, origenes: origenesDe(s).map(x => x.origen), resultados: d.lee,
                        inmersion: { pregunta: d.pregunta, puntos: d.puntos.map(p => p.texto), hallazgos: hallazgosDe(s, d) },
                    }, c.signal);
                    hecho = r.tipo === 'pasos' ? (x) => conHallazgo(x, id, i, r)
                        : (x) => conPunto(x, id, i, { estado: 'sin_respuesta', motivo: [r.motivo, r.archivos && `It would need ${r.archivos.join(', ')}.`].filter(Boolean).join(' ') });
                } catch (e) {
                    if (!vivo() || !DEL_PUNTO.includes(e.codigo)) throw e;
                    hecho = (x) => conPunto(x, id, i, { estado: 'fallo', motivo: e.message });
                }
                if (!vivo()) throw new Error('Stopped');
                // Quien deshace a media marcha no quiere que siga.
                s = hacer(x => (deshecha(x, buscar(x, id)) ? conInmersion(x, id, { estado: 'detenida' }) : hecho(x)), clave);
                d = buscar(s, id);
                if (d.estado === 'detenida') return;
            }
            const hallazgos = hallazgosDe(s, d);
            if ((soloExplicar || d.lee) && hallazgos.length) {
                setMarcha({ id, explicando: true });
                const r = await explicarIA({ pregunta: d.pregunta, hallazgos, resultados: true }, c.signal);
                hacer(x => conInforme(x, id, r), clave);
            } else hacer(x => conInmersion(x, id, { estado: 'hecha' }));
        } catch (e) {
            if (vivo()) setError({ id, error: e });
            hacer(x => conInmersion(x, id, { estado: buscar(x, id).puntos.some(p => p.estado === 'pendiente') ? 'detenida' : 'hecha' }));
        } finally { corte.current = null; setMarcha(null); }
    }, [hacer]);

    return { marcha, error, correr, parar };
}
