import { useCallback, useEffect, useRef, useState } from 'react';
import { prepararArchivo, revisarPasos, verRespuesta } from './api';
import { claveDeDatos, nombreDeArchivo } from './modelo';
import { vigilar } from '../../state/vigilante';

// Dos respuestas del mismo archivo: si una lo refresca, la otra también lo ve.
const alRefrescar = new Set();

/**
 * Lo que se ve de una respuesta: su página, el total y si el archivo cambió.
 *
 * - Mientras llega una página nueva se sigue viendo la de antes (`esperando`). `datos.de`: los pasos
 *   de los que salió, que pueden no ser ya los de ahora.
 * - Un archivo grande enseña sus primeras filas al momento. La copia y el total llegan
 *   después, y sólo si la respuesta está abierta (`activa`): las demás no copian nada.
 * - `hasta`: el resultado tras ese paso, en vez del final. `revision`: las filas que deja cada
 *   paso y sus avisos; se piden después de la tabla, para no hacerla esperar.
 * - Con Analyst escondido (`visible` false) no se pide nada.
 */
export default function useResultado(respuesta, { activa, visible, cuantas, hasta = null }) {
    const { origen, pasos, titulo } = respuesta;
    const clave = claveDeDatos(respuesta, hasta);
    const [donde, setDonde] = useState({ clave, pagina: 0 });
    const pagina = donde.clave === clave ? donde.pagina : 0;
    const [vuelta, setVuelta] = useState(0);
    const [r, setR] = useState({ clave: null, datos: null, error: null });
    const [esperando, setEsperando] = useState(true);
    const [refrescando, setRefrescando] = useState(false);
    const hecho = useRef(null);

    const peticion = `${pagina}|${cuantas}|${vuelta}|${clave}`;
    useEffect(() => {
        if (!visible) return undefined;
        // Lo último que se sabe de estas mismas filas: su total no se vuelve a contar al pasar página.
        const antes = r.clave === clave ? r.datos : null;
        // De tabla a gráfico y al revés, si ya estaban todas no hay nada que pedir.
        const todas = antes && antes.vuelta === vuelta && !pagina && !antes.desde && !antes.hayMas && antes.filas.length <= cuantas;
        // Ya está: también al volver a la de antes sin haber esperado a la otra.
        if (hecho.current === peticion || todas) { hecho.current = peticion; setEsperando(false); return undefined; }
        const corte = new AbortController();
        setEsperando(true);
        const sabido = antes && antes.vuelta === vuelta ? antes.total : null;
        verRespuesta({ origen, pasos, titulo, hasta, desde: pagina * cuantas, cuantas, contar: sabido === null }, corte.signal)
            .then((d) => { hecho.current = peticion; setR({ clave, error: null, datos: { ...d, de: pasos, total: d.total ?? sabido, vuelta } }); setEsperando(false); })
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

    // Las cuentas de cada paso, cuando la tabla ya está. No dependen de cuál se esté viendo.
    const [revision, setRevision] = useState({ clave: null });
    const deRevision = `${vuelta}|${claveDeDatos(respuesta)}`;
    const toca = activa && visible && pasos.length > 0 && r.clave === clave && datos && datos.vuelta === vuelta && !pendiente && revision.clave !== deRevision;
    useEffect(() => {
        if (!toca) return undefined;
        const corte = new AbortController();
        revisarPasos({ origen, pasos }, corte.signal)
            .then((x) => setRevision({ ...x, clave: deRevision }))
            .catch(() => { if (!corte.signal.aborted) setRevision({ clave: deRevision, origen: null, pasos: [] }); });
        return () => corte.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [toca, deRevision]);

    // El archivo cambió en el disco: se mira de nuevo. Si hay copia, el servidor dirá que es de antes.
    const archivos = [origen, ...pasos.map(p => p.config?.source)].filter(o => o?.tipo === 'archivo');
    const suyos = [...new Set(archivos.map(o => nombreDeArchivo(o.ruta).toLowerCase()))].join('|');
    useEffect(() => {
        if (!suyos) return undefined;
        const lista = suyos.split('|');
        let espera;
        const quitar = vigilar((aviso) => {
            if (!lista.includes(nombreDeArchivo(aviso.ruta).toLowerCase())) return;
            clearTimeout(espera);
            espera = setTimeout(() => setVuelta(v => v + 1), 600);      // una carpeta sincronizada escribe en varias veces
        });
        const otra = (otros) => { if (otros.some(n => lista.includes(n))) setVuelta(v => v + 1); };
        alRefrescar.add(otra);
        return () => { clearTimeout(espera); quitar(); alRefrescar.delete(otra); };
    }, [suyos]);

    const refrescar = useCallback(async () => {
        setRefrescando(true);
        const cambiados = datos?.cambiados || [];
        try {
            for (const o of archivos) if (cambiados.includes(nombreDeArchivo(o.ruta))) await prepararArchivo(o, true);
            setDonde({ clave, pagina: 0 });
            for (const f of alRefrescar) f(cambiados.map(n => n.toLowerCase()));
        } finally { setRefrescando(false); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave, datos]);

    return {
        datos, error: r.clave === clave ? r.error : null, pagina, esperando,
        // Mientras llega la nueva, la de antes; sus filas pueden no ser las de ahora.
        revision: revision.clave ? { ...revision, alDia: revision.clave === deRevision } : null, preparando: pendiente, refrescando, refrescar,
        irA: useCallback((p) => setDonde({ clave, pagina: Math.max(0, p) }), [clave]),
        reintentar: useCallback(() => setVuelta(v => v + 1), []),
    };
}
