import { useState } from 'react';
import { LuChartColumn, LuFileSpreadsheet, LuListChecks, LuTable, LuUpload } from 'react-icons/lu';
import { emitir } from '../../eventos.js';
import { nombreDeOrigen, tamano } from './modelo';
import Preguntar from './Preguntar';

const cuando = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Una sesión que aún no empieza: qué abrir, o qué preguntar. No existe en el disco hasta que se abre algo.
 * La pregunta va sobre los archivos elegidos: de partida, el último que cambió.
 */
export default function Inicio({ archivos, tablas, ia, visible, onAbrir, onExaminar, onConfigurarIA, onPreguntar }) {
    const recientes = [...(archivos || [])].sort((a, b) => b.modificado.localeCompare(a.modificado)).slice(0, 6);
    const [elegidos, setElegidos] = useState(null);
    const [abriendo, setAbriendo] = useState(false);
    const suyos = elegidos || (recientes[0] ? [{ tipo: 'archivo', ruta: recientes[0].ruta }] : []);
    const preguntar = async (texto, opciones) => {
        if (!suyos.length) return false;
        setAbriendo(true);
        const ok = await onPreguntar(suyos, texto, opciones);
        if (!ok) setAbriendo(false);
        return ok;
    };
    return (
        <div className="ai-diving ddr an-hoja">
            <header className="ddr-cab"><LuChartColumn size={16} /><span className="ddr-nombre an-fijo"><span>New session</span></span></header>
            <div className="ddr-zonas ddr-zonas--vacio">
                <section className="ddr-informe">
                    <div className="ai-diving-messages ddr-scroll">
                        <div className="ddi0">
                            <div className="ddi0-cab">
                                <LuChartColumn size={20} className="ddi0-icono" />
                                <h2>Which file do you want to look at?</h2>
                                <p>Open one and see what is inside, however big it is. Your files stay as they are: nothing here changes them.</p>
                            </div>
                            <div className="an-soltar">
                                <LuUpload size={16} /><span>Drop an Excel, CSV, Parquet or JSON file here</span>
                                {onExaminar && <button type="button" className="btn-secundario btn--peq" onClick={onExaminar}>Browse…</button>}
                            </div>
                            {recientes.length > 0 && (
                                <div className="ddi0-ideas" role="list" aria-label="Latest files in this project">
                                    {recientes.map(a => (
                                        <button key={a.ruta} type="button" role="listitem" className="ddi0-idea an-idea" onClick={() => onAbrir(a.ruta)} title={a.ruta}>
                                            <LuFileSpreadsheet size={16} /><span><b>{a.nombre}</b><small>{`${tamano(a.bytes)} · ${cuando(a.modificado)}`}</small></span>
                                        </button>
                                    ))}
                                </div>
                            )}
                            <ul className="ddi0-como">
                                <li><LuFileSpreadsheet size={14} /><b>Open a file</b><span>From this project or from anywhere on this computer.</span></li>
                                <li><LuTable size={14} /><b>See its rows</b><span>Page by page, with the total and every sheet.</span></li>
                                <li><LuListChecks size={14} /><b>Come back to it</b><span>The session is saved as you go and opens where you left it.</span></li>
                            </ul>
                            <button type="button" className="ddr-enlace an-guia" onClick={() => emitir('amox_abrir_ayuda', 'analyst')}>What you can do here</button>
                        </div>
                    </div>
                    {ia?.estado === 'si' && (suyos.length > 0 || elegidos || tablas.length > 0) && (
                        <Preguntar ia={ia} visible={visible} m={null} estado={abriendo ? { pensando: true, haciendo: 'Opening the file…' } : null} ideas={[]} archivos={archivos} tablas={tablas}
                            vistos={suyos.map(origen => ({ origen, anadido: true }))} textoVacio={suyos.length ? `Ask about ${nombreDeOrigen(suyos[0])}…` : 'Add the file you want to ask about…'}
                            onPreguntar={preguntar} onParar={() => {}} onConfigurar={onConfigurarIA}
                            onAnadirArchivo={({ ruta, tabla }) => setElegidos([...suyos, tabla ? { tipo: 'tabla', ...tabla } : { tipo: 'archivo', ruta }])} onQuitarArchivo={(o) => setElegidos(suyos.filter(x => x !== o))} />
                    )}
                </section>
            </div>
        </div>
    );
}
