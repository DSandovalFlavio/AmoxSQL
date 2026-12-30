import { useEffect, useRef, useState } from 'react';
import { Cargando, Fallo } from '../base/Estados';
import { vigilar } from '../../state/vigilante';
import ChainFormulario from '../chains/ChainFormulario';
import { leerProceso } from './api';
import { esDeDatos } from './modelo';

/**
 * Un proceso de Data Flow preparado como formulario (F7), sin salir de Analyst: el mismo formulario
 * que en Studio. Lo que deja, si son datos, se abre aquí en una respuesta. Si alguien lo cambia en
 * Studio, se vuelve a leer; a media ejecución, al terminar.
 */
export default function Proceso({ ruta, onMirar, onEditar }) {
    const [p, setP] = useState(null);       // { version, definicion } | { error }
    const [vez, setVez] = useState(0);
    const corre = useRef(false), pendiente = useRef(false);
    useEffect(() => {
        let vivo = true;
        leerProceso(ruta).then((d) => { if (vivo) setP(d); }, (error) => { if (vivo) setP({ error }); });
        return () => { vivo = false; };
    }, [ruta, vez]);
    useEffect(() => vigilar((aviso) => {
        if (String(aviso.ruta).replace(/\\/g, '/') !== ruta) return;
        if (corre.current) pendiente.current = true; else setVez(v => v + 1);
    }), [ruta]);
    const alCorrer = (si) => {
        corre.current = si;
        if (!si && pendiente.current) { pendiente.current = false; setVez(v => v + 1); }
    };

    if (!p) return <Cargando texto="Opening the report…" />;
    if (p.error) return <Fallo titulo="This report could not be opened" detalle={p.error.message} onReintentar={() => setVez(v => v + 1)} />;
    return <ChainFormulario key={p.version} tipo="Report" chainDefinition={p.definicion} filePath={ruta} onCorre={alCorrer}
        onMirar={(archivo) => (esDeDatos(archivo) ? () => onMirar(archivo) : null)} onEditar={onEditar} textoEditar="Open in Studio" />;
}
