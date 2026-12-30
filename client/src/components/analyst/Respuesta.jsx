import { memo, useEffect, useState } from 'react';
import { LuChevronLeft, LuChevronRight, LuFileSearch, LuFileSpreadsheet, LuInbox, LuRefreshCw, LuTable, LuTriangleAlert } from 'react-icons/lu';
import { Celda, claseDeCelda } from '../base/Celda';
import { Cargando, Fallo, Vacio } from '../base/Estados';
import useResultado from './useResultado';
import { nombreDeOrigen, textoDePagina, tipoEnPalabras } from './modelo';

const POR_PAGINA = 50;
const DE_MUESTRA = 6;
const CON_FALLO = { fallo: true, pasos: [], total: null };

/** Una respuesta de la sesión: su pregunta, de dónde sale y su tabla. La abierta se pagina; las demás enseñan unas filas. */
function Respuesta({ respuesta, activa, visible, onActivar, onCambiar, onVerSql, onBuscarArchivo, onDatos }) {
    const { datos, error, pagina, esperando, preparando, refrescando, refrescar, irA, reintentar } = useResultado(respuesta, { activa, visible, cuantas: POR_PAGINA });
    const [falloRefresco, setFalloRefresco] = useState(null);
    useEffect(() => { onDatos(respuesta.id, datos || (error ? CON_FALLO : null)); }, [respuesta.id, datos, error, onDatos]);

    const { origen, pasos } = respuesta;
    const nombre = nombreDeOrigen(origen);
    const deArchivo = origen?.tipo === 'archivo';
    const Icono = deArchivo ? LuFileSpreadsheet : LuTable;
    const ultima = datos?.pasos?.findLast(p => !p.falta)?.frase;
    const hoja = origen?.excel?.hoja;
    const alRefrescar = () => { setFalloRefresco(null); refrescar().catch(setFalloRefresco); };

    const tarjeta = (
        <div className="ai-chart">
            <div className="ai-chart-header">
                <div className="ai-chart-titleblock">
                    <span className="ai-chart-title">{ultima || nombre}</span>
                    <span className="ai-chart-subtitle">{ultima ? nombre : 'All rows'}</span>
                </div>
                {esperando && datos && <span className="an-esperando"><Cargando enLinea texto="Updating…" /></span>}
            </div>

            {activa && datos?.cambio && (
                <div className="an-aviso" role="status">
                    <LuRefreshCw size={12} />
                    <span>{falloRefresco ? falloRefresco.message : `${nombre} changed. You are still seeing what it had before.`}</span>
                    <button type="button" className="btn-secundario btn--peq" onClick={alRefrescar} disabled={refrescando}>{refrescando ? 'Refreshing…' : 'Refresh'}</button>
                </div>
            )}
            {datos?.aMedias && (
                <div className="an-aviso" role="status">
                    <LuTriangleAlert size={12} />
                    <span>{`Step ${datos.aMedias.paso + 1} is not finished: ${datos.aMedias.motivo}. ${datos.aMedias.paso ? `This is the result after step ${datos.aMedias.paso}.` : 'These are all the rows.'}`}</span>
                </div>
            )}

            {error ? (
                <Fallo titulo={error.codigo === 'no_existe' ? 'The file is not there anymore' : 'This result could not be calculated'} detalle={error.message} onReintentar={reintentar}
                    accion={deArchivo && onBuscarArchivo ? <button type="button" className="btn-secundario btn--peq" onClick={(e) => { e.stopPropagation(); onBuscarArchivo(respuesta.id); }}><LuFileSearch size={12} /> Find the file…</button> : null} />
            ) : !datos ? <Cargando texto={`Reading ${nombre}…`} /> : (
                <>
                    <Tabla datos={datos} cuantas={activa ? POR_PAGINA : DE_MUESTRA} />
                    <div className="ai-chart-footer">
                        <span className="ai-chart-meta an-pagina" aria-live="polite">
                            {activa ? textoDePagina({ desde: datos.desde, cuantas: datos.filas.length, total: datos.total, hayMas: datos.hayMas })
                                : textoDePagina({ desde: datos.desde, cuantas: Math.min(DE_MUESTRA, datos.filas.length), total: datos.total, hayMas: datos.hayMas || datos.filas.length > DE_MUESTRA })}
                            {activa && (datos.hayMas || pagina > 0) && (
                                <>
                                    <button type="button" className="an-icono" title="Previous page" disabled={!pagina || esperando} onClick={() => irA(pagina - 1)}><LuChevronLeft size={12} /></button>
                                    <button type="button" className="an-icono" title="Next page" disabled={!datos.hayMas || esperando} onClick={() => irA(pagina + 1)}><LuChevronRight size={12} /></button>
                                </>
                            )}
                            {preparando && <Cargando enLinea texto="Reading the whole file…" />}
                        </span>
                    </div>
                </>
            )}
        </div>
    );

    if (!activa) {
        return (
            <article className="ddr-ep an-ep--otra" id={`r-${respuesta.id}`} onClick={() => onActivar(respuesta.id)}>
                <h2 className="ddr-pregunta"><button type="button" className="an-abrir" onClick={() => onActivar(respuesta.id)}>{respuesta.titulo}</button></h2>
                {tarjeta}
            </article>
        );
    }
    return (
        <article className="ddr-ep an-ep--act" id={`r-${respuesta.id}`}>
            <Titulo key={respuesta.titulo} valor={respuesta.titulo} onCambiar={(titulo) => onCambiar(respuesta.id, { titulo })} />
            <div className="an-origen">
                <button type="button" className="ddr-consultas" onClick={onVerSql}>
                    <Icono size={12} />
                    <span>{`${nombre}${pasos.length ? ` · ${pasos.length} ${pasos.length === 1 ? 'step' : 'steps'}` : ''}`}</span>
                    <span className="ddr-consultas-ver">See the SQL</span>
                </button>
                {datos?.hojas?.length > 1 && hoja && (
                    <label className="an-hoja-libro">Sheet
                        <select value={hoja} onChange={(e) => onCambiar(respuesta.id, { origen: { ...origen, excel: { hoja: e.target.value } } })}>
                            {datos.hojas.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                    </label>
                )}
            </div>
            {tarjeta}
        </article>
    );
}

/** El título se escribe encima. Se guarda al salir o con Enter; Escape lo deja como estaba. */
function Titulo({ valor, onCambiar }) {
    const [texto, setTexto] = useState(valor);
    const cerrar = () => { const t = texto.trim(); if (t && t !== valor) onCambiar(t); else setTexto(valor); };
    return (
        <input className="an-titulo" type="text" aria-label="Answer title" value={texto} onChange={(e) => setTexto(e.target.value)} onBlur={cerrar}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { e.stopPropagation(); setTexto(valor); } }} />
    );
}

const Tabla = memo(function Tabla({ datos, cuantas }) {
    if (!datos.filas.length) return <Vacio icono={LuInbox} titulo="No rows" texto={datos.pasos.length ? 'A step removed everything.' : 'There is nothing in here.'} />;
    return (
        <div className="an-vista" tabIndex={0} role="region" aria-label="Rows">
            <table className="rt-table">
                <thead className="rt-thead">
                    <tr>{datos.columnas.map(c => (
                        <th key={c} className={`rt-th ${claseDeCelda(datos.tipos[c])}`} title={c}>
                            <span className="rt-th-col"><span className="rt-th-name">{c}</span><span className="rt-th-type">{tipoEnPalabras(datos.tipos[c])}</span></span>
                        </th>
                    ))}</tr>
                </thead>
                <tbody>
                    {datos.filas.slice(0, cuantas).map((f, i) => (
                        <tr key={datos.desde + i}>{datos.columnas.map(c => {
                            const largo = typeof f[c] === 'string' && f[c].length > 40 ? f[c].slice(0, 1000) : undefined;
                            return <td key={c} className={`rt-td ${claseDeCelda(datos.tipos[c])}`} title={largo}><Celda valor={f[c]} tipo={datos.tipos[c]} /></td>;
                        })}</tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
});

export default memo(Respuesta);
