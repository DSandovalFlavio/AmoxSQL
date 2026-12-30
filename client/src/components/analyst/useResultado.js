import { useCallback, useEffect, useRef, useState } from 'react';
import { prepararArchivo, verRespuesta } from './api';
import { claveDeDatos, nombreDeArchivo } from './modelo';
import { vigilar } from '../../state/vigilante';

// Dos respuestas del mismo archivo: si una lo refresca, la otra también lo ve.
const alRefrescar = new Set();

/**
 * Lo que se ve de una respuesta: su página, el total y si el archivo cambió.
 *
 * - Mientras llega una página nueva se sigue viendo la de antes (`esperando`).
 * - Un archivo grande enseña sus primeras filas al momento. La copia y el total llegan
 *   después, y sólo si la respuesta está abierta (`activa`): las demás no copian nada.
 * - Con Analyst escondido (`visible` false) no se pide nada.
 */
export default function useResultado(respuesta, { activa, visible, cuantas }) {
    const { origen, pasos, titulo } = respuesta;
    const clave = claveDeDatos(respuesta);
    const [donde, setDonde] = useState({ clave, pagina: 0 });
    const pagina = donde.clave === clave ? donde.pagina : 0;
    const [vuelta, setVuelta] = useState(0);
    const [r, setR] = useState({ clave: null, datos: null, error: null });
    const [esperando, setEsperando] = useState(true);
    const [refrescando, setRefrescando] = useState(false);
    const hecho = useRef(null);

    const peticion = `${pagina}|${vuelta}|${clave}`;
    useEffect(() => {
        if (!visible || hecho.current === peticion) return undefined;
        const corte = new AbortController();
        setEsperando(true);
        // Lo último que se sabe de estas mismas filas: su total no se vuelve a contar al pasar página.
        const antes = r.clave === clave ? r.datos : null;
        const sabido = antes && antes.vuelta === vuelta ? antes.total : null;
        verRespuesta({ origen, pasos, titulo, desde: pagina * cuantas, cuantas, contar: sabido === null }, corte.signal)
            .then((d) => { hecho.current = peticion; setR({ clave, error: null, datos: { ...d, total: d.total ?? sabido, vuelta } }); setEsperando(false); })
            .catch((e) => { if (corte.signal.aborted) return; hecho.current = peticion; setR({ clave, datos: null, error: e }); setEsperando(false); });
        return () => corte.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [peticion, visible, cuantas]);

    const datos = r.datos;
    const pendiente = activa && visible && r.clave === clave && datos?.copia === 'pendiente';
    useEffect(() => {
        if (!pendiente) return undefined;
        let vivo = true;
        const seguir = () => { if (vivo) setVuelta(v => v + 1); };
        // Que no se pueda copiar no estorba: el servidor lo sabe y contará leyendo el archivo.
        prepararArchivo(origen).then(seguir, seguir);
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pendiente, clave]);

    // El archivo cambió en el disco: se mira de nuevo. Si hay copia, el servidor dirá que es de antes.
    const suyo = origen?.tipo === 'archivo' ? nombreDeArchivo(origen.ruta).toLowerCase() : null;
    useEffect(() => {
        if (!suyo) return undefined;
        let espera;
        const quitar = vigilar((aviso) => {
            if (nombreDeArchivo(aviso.ruta).toLowerCase() !== suyo) return;
            clearTimeout(espera);
            espera = setTimeout(() => setVuelta(v => v + 1), 600);      // una carpeta sincronizada escribe en varias veces
        });
        const otra = (nombre) => { if (nombre === suyo) setVuelta(v => v + 1); };
        alRefrescar.add(otra);
        return () => { clearTimeout(espera); quitar(); alRefrescar.delete(otra); };
    }, [suyo]);

    const refrescar = useCallback(async () => {
        setRefrescando(true);
        try { await prepararArchivo(origen, true); setDonde({ clave, pagina: 0 }); for (const f of alRefrescar) f(suyo); } finally { setRefrescando(false); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave]);

    return {
        datos, error: r.clave === clave ? r.error : null, pagina, esperando, preparando: pendiente, refrescando, refrescar,
        irA: useCallback((p) => setDonde({ clave, pagina: Math.max(0, p) }), [clave]),
        reintentar: useCallback(() => setVuelta(v => v + 1), []),
    };
}
