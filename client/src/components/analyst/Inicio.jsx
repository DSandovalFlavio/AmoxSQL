import { LuChartColumn, LuFileSpreadsheet, LuListChecks, LuTable, LuUpload } from 'react-icons/lu';
import { tamano } from './modelo';

const cuando = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Una sesión que aún no empieza: qué abrir. No existe en el disco hasta que se abre algo. */
export default function Inicio({ archivos, onAbrir, onExaminar }) {
    const recientes = [...(archivos || [])].sort((a, b) => b.modificado.localeCompare(a.modificado)).slice(0, 6);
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
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
