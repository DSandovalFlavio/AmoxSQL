import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
    LuArrowDown, LuArrowUp, LuCalendar, LuChartColumn, LuChevronDown, LuChevronLeft, LuChevronRight, LuCopy, LuCornerDownRight, LuDivide, LuEye, LuEyeOff, LuFileSearch, LuFileSpreadsheet,
    LuFilter, LuFilterX, LuHash, LuInbox, LuLightbulb, LuPencil, LuRedo2, LuRefreshCw, LuSigma, LuSparkles, LuTable, LuTriangleAlert, LuType, LuUndo2,
} from 'react-icons/lu';
import { Celda, claseDeCelda } from '../base/Celda';
import { Cargando, Fallo, Vacio } from '../base/Estados';
import Menu from '../base/Menu';
import { textoDeCelda } from '../../utils/celda.js';
import useResultado from './useResultado';
import Grafico from './VistaGrafico';
import { FILAS_DE_GRAFICO, graficoDe } from './grafico.js';
import { EN_LA_BARRA, ICONO_DE_PASO, pasosQueHay } from './barra';
import { columnasDe, menuDeCelda, menuDeColumna, nuevoPaso, PASOS } from './clics';
import { alDia } from './inmersion.js';
import { filas as contarFilas, nombreDeOrigen, textoDePagina, tipoEnPalabras } from './modelo';

const POR_PAGINA = 50;
const DE_MUESTRA = 6;
const CON_FALLO = { fallo: true, pasos: [], total: null };

const ICONO_DE_CLIC = {
    resumir: LuSigma, promedio: LuDivide, filtrar: LuFilter, quitar: LuFilterX, bajar: LuArrowDown, subir: LuArrowUp, numero: LuHash, fecha: LuCalendar, texto: LuType,
    nombre: LuPencil, ocultar: LuEyeOff, copiar: LuCopy,
};
const debajoDe = (el) => { const c = el.getBoundingClientRect(); return { x: c.left, y: c.bottom + 4 }; };

/** Un menú de clics: cada elemento pone un paso, o hace lo suyo. */
export function MenuDeClics({ menu, onCerrar, onPaso }) {
    return (
        <Menu x={menu.x} y={menu.y} onCerrar={onCerrar} etiqueta={menu.etiqueta} className="an-menu">
            {menu.items.map((x, i) => (x === '-' ? <div key={i} className="menu-sep" /> : (
                <div key={i} className="menu-item" onClick={() => { onCerrar(); if (x.hacer) x.hacer(); else onPaso(x.paso); }}><x.Icono size={14} /> <span>{x.texto}</span></div>
            )))}
        </Menu>
    );
}
const conIcono = (items) => items.map(x => (x === '-' ? x : { ...x, Icono: ICONO_DE_CLIC[x.icono] }));

/**
 * Una respuesta de la sesión: su pregunta, de dónde sale y su tabla. En la abierta, cada clic
 * —la barra, una columna, una celda— añade un paso; las demás enseñan unas filas.
 * `plana`: la respuesta entera, con los pasos de la que parte (`modelo.aplanar`).
 * `propuesta`: `{ antes, onAntes }` mientras hay una de la IA por decidir: se mira, no se toca.
 */
function Respuesta({ respuesta, plana, activa, visible, hasta, historia, propuesta = null, onActivar, onCambiar, onAnadir, onHasta, onContinuar, onDeshacer, onVerSql, onBuscarArchivo, onStoryFlow, onDatos }) {
    const { previos, de } = plana;
    const viva = activa && !propuesta;
    const verHasta = activa && hasta !== null ? previos + hasta : null;
    const enGrafico = respuesta.vista === 'chart';
    const { datos, error, pagina, esperando, preparando, refrescando, refrescar, irA, reintentar, revision } = useResultado({ ...plana, titulo: respuesta.titulo }, { activa, visible, cuantas: enGrafico ? FILAS_DE_GRAFICO : POR_PAGINA, hasta: verHasta });
    const [falloRefresco, setFalloRefresco] = useState(null);
    const [menu, setMenu] = useState(null);
    const revisado = revision?.clave;
    useEffect(() => { onDatos(respuesta.id, datos || error ? { ...(datos || CON_FALLO), revision } : null); }, [respuesta.id, datos, error, onDatos, revisado, revision?.alDia]); // eslint-disable-line react-hooks/exhaustive-deps

    const origen = plana.origen;
    const { pasos } = respuesta;
    const nombre = de ? de.titulo : nombreDeOrigen(origen);
    const deArchivo = !de && origen?.tipo === 'archivo';
    const Icono = de ? LuCornerDownRight : deArchivo ? LuFileSpreadsheet : LuTable;
    const suyos = (datos?.pasos || []).slice(previos, verHasta === null ? undefined : verHasta + 1);
    const roto = datos?.aMedias ? datos.aMedias.paso - previos : null;
    const calculados = (roto === null ? suyos : suyos.slice(0, Math.max(0, roto))).filter(p => !p.falta);
    const ultima = calculados.at(-1)?.frase;
    const hoja = deArchivo ? origen?.excel?.hoja : null;
    const alRefrescar = () => { setFalloRefresco(null); refrescar().catch(setFalloRefresco); };
    const cambiados = datos?.cambiados || [];

    const poner = useCallback((paso) => onAnadir(respuesta.id, paso, datos?.aMedias ? datos.aMedias.paso - previos : null), [onAnadir, respuesta.id, datos, previos]);
    const cerrarMenu = useCallback(() => setMenu(null), []);
    const alPulsar = useCallback((e) => {
        const th = e.target.closest('button[data-col]');
        const td = th ? null : e.target.closest('td[data-col]');
        if (!th && !td) return;
        const cols = columnasDe(datos);
        const c = cols[Number((th || td).dataset.col)];
        if (th) { setMenu({ ...debajoDe(th), etiqueta: c.nombre, items: conIcono(menuDeColumna(c, cols, datos.filas.map(f => f[c.nombre]))) }); return; }
        if (window.getSelection()?.toString()) return;      // está copiando texto
        const valor = datos.filas[Number(td.parentElement.dataset.fila)][c.nombre];
        const texto = textoDeCelda(valor, c.tipo);
        const items = conIcono(menuDeCelda(c, valor, texto ?? ''));
        if (texto !== null) items.push(...(items.length ? ['-'] : []), { Icono: LuCopy, texto: 'Copy', hacer: () => navigator.clipboard.writeText(String(valor)).catch(() => { /* sin permiso */ }) });
        setMenu({ x: e.clientX, y: e.clientY, etiqueta: c.nombre, items });
    }, [datos]);

    const cols = columnasDe(datos);
    // Mientras llegan las filas que faltan, lo que hay es una página de la tabla: aún no se dibuja.
    const g = useMemo(() => (enGrafico && datos && !(datos.hayMas && datos.filas.length < FILAS_DE_GRAFICO) && !datos.desde ? graficoDe(respuesta.grafico, datos) : null), [enGrafico, datos, respuesta.grafico]);
    const ver = (vista) => { if (vista !== respuesta.vista) onCambiar(respuesta.id, { vista }, `vista|${respuesta.id}`); };
    const tarjeta = (
        <div className="ai-chart">
            <div className="ai-chart-header">
                <div className="ai-chart-titleblock">
                    <span className="ai-chart-title">{ultima || nombre}</span>
                    <span className="ai-chart-subtitle">{ultima ? nombre : de ? 'All its rows' : 'All rows'}</span>
                </div>
                {esperando && datos && <span className="an-esperando"><Cargando enLinea texto="Updating…" /></span>}
                {viva && datos && (
                    <div className="seg an-vistas" role="tablist" aria-label="See it as">
                        {[['table', LuTable, 'Table'], ['chart', LuChartColumn, 'Chart']].map(([id, I, t]) => <button key={id} type="button" role="tab" aria-selected={enGrafico === (id === 'chart')} className={`seg-item${enGrafico === (id === 'chart') ? ' seg-item--active' : ''}`} onClick={() => ver(id)}><I size={12} /> {t}</button>)}
                    </div>
                )}
            </div>

            {viva && datos && (
                <div className="an-acciones" role="toolbar" aria-label="Add a step">
                    {EN_LA_BARRA.map((t) => { const I = ICONO_DE_PASO[t]; return <button key={t} type="button" className="btn-texto btn--peq" onClick={() => poner(nuevoPaso(t, cols))}><I size={12} /> {PASOS[t]}</button>; })}
                    <button type="button" className="btn-texto btn--peq" aria-haspopup="menu" onClick={(e) => setMenu({ ...debajoDe(e.currentTarget), etiqueta: 'More steps', items: pasosQueHay(cols, false) })}>More <LuChevronDown size={12} /></button>
                    <span className="an-acciones-fin">
                        <button type="button" className="an-icono" title="Undo (Ctrl+Z)" disabled={!historia?.atras.length} onClick={() => onDeshacer(true)}><LuUndo2 size={14} /></button>
                        <button type="button" className="an-icono" title="Redo (Ctrl+Shift+Z)" disabled={!historia?.adelante.length} onClick={() => onDeshacer(false)}><LuRedo2 size={14} /></button>
                    </span>
                </div>
            )}

            {activa && propuesta && (
                <div className="an-aviso" role="status">
                    <LuSparkles size={12} />
                    <span>{propuesta.antes ? 'This is what you have now.' : 'Nothing has changed yet.'}</span>
                    <div className="seg an-antes" role="tablist" aria-label="Before or proposal">
                        {[[true, 'Before'], [false, 'Proposal']].map(([v, t]) => <button key={t} type="button" role="tab" aria-selected={propuesta.antes === v} className={`seg-item${propuesta.antes === v ? ' seg-item--active' : ''}`} onClick={() => propuesta.onAntes(v)}>{t}</button>)}
                    </div>
                </div>
            )}
            {activa && datos?.cambio && (
                <div className="an-aviso" role="status">
                    <LuRefreshCw size={12} />
                    <span>{falloRefresco ? falloRefresco.message : `${cambiados.join(' and ')} changed. You are still seeing what it had before.`}</span>
                    <button type="button" className="btn-secundario btn--peq" onClick={alRefrescar} disabled={refrescando}>{refrescando ? 'Refreshing…' : 'Refresh'}</button>
                </div>
            )}
            {activa && verHasta !== null && hasta < pasos.length - 1 && (
                <div className="an-aviso" role="status">
                    <LuEye size={12} />
                    <span>{hasta < 0 ? `${nombre}, before any step` : `The result after step ${hasta + 1} of ${pasos.length}`}</span>
                    <button type="button" className="btn-secundario btn--peq" onClick={() => onHasta(null)}>Show the final result</button>
                </div>
            )}
            {datos?.aMedias && (verHasta === null || datos.aMedias.paso <= verHasta) && (
                <div className="an-aviso an-aviso--ojo" role="status">
                    <LuTriangleAlert size={12} />
                    <span>{roto < 0 ? `“${nombre}” has a step to finish or fix first. ` : `Step ${roto + 1} ${datos.aMedias.roto ? 'cannot be calculated' : 'is not finished'}: ${datos.aMedias.motivo}. `}{roto > 0 ? `This is the result after step ${roto}.` : 'These are the rows before it.'}</span>
                </div>
            )}

            {error ? (
                <Fallo titulo={error.codigo === 'no_existe' ? 'The file is not there anymore' : 'This result could not be calculated'} detalle={error.message} onReintentar={reintentar}
                    accion={deArchivo && onBuscarArchivo ? <button type="button" className="btn-secundario btn--peq" onClick={(e) => { e.stopPropagation(); onBuscarArchivo(respuesta.id); }}><LuFileSearch size={12} /> Find the file…</button> : null} />
            ) : !datos ? <Cargando texto={`Reading ${nombre}…`} /> : (
                <>
                    {!enGrafico ? <Tabla datos={datos} cuantas={activa ? POR_PAGINA : DE_MUESTRA} viva={viva} onPulsar={viva ? alPulsar : undefined} />
                        : g ? <Grafico g={g} datos={datos} activa={viva} onElegir={(grafico) => onCambiar(respuesta.id, { grafico })} onPaso={poner} /> : <Cargando texto="Drawing…" />}
                    <div className="ai-chart-footer">
                        <span className="ai-chart-meta an-pagina" aria-live="polite">
                            {enGrafico ? (g && !g.falta ? `Based on ${contarFilas(datos.filas.length)}${g.repite ? `, adding up those with the same ${g.config.xAxisKey}` : ''}` : '') : activa ? textoDePagina({ desde: datos.desde, cuantas: datos.filas.length, total: datos.total, hayMas: datos.hayMas })
                                : textoDePagina({ desde: datos.desde, cuantas: Math.min(DE_MUESTRA, datos.filas.length), total: datos.total, hayMas: datos.hayMas || datos.filas.length > DE_MUESTRA })}
                            {activa && !enGrafico && (datos.hayMas || pagina > 0) && (
                                <>
                                    <button type="button" className="an-icono" title="Previous page" disabled={!pagina || esperando} onClick={() => irA(pagina - 1)}><LuChevronLeft size={12} /></button>
                                    <button type="button" className="an-icono" title="Next page" disabled={!datos.hayMas || esperando} onClick={() => irA(pagina + 1)}><LuChevronRight size={12} /></button>
                                </>
                            )}
                            {preparando && <Cargando enLinea texto="Reading the whole file…" />}
                        </span>
                        {viva && pasos.length > 0 && (
                            <div className="ai-chart-footer-actions">
                                {enGrafico && g && !g.falta && datos.sql && verHasta === null && <button type="button" className="ai-chart-btn" onClick={() => onStoryFlow(respuesta, g.config, datos.sql)} title="Make a chart file from it, to change anything else about it"><LuPencil size={12} /> Edit in Story Flow</button>}
                                <button type="button" className="ai-chart-btn" onClick={() => onContinuar(respuesta.id)} title="Keep this one and start another from its result"><LuCornerDownRight size={12} /> Continue in a new answer</button>
                            </div>
                        )}
                    </div>
                </>
            )}
            {menu && <MenuDeClics menu={menu} onCerrar={cerrarMenu} onPaso={poner} />}
        </div>
    );

    const { hallazgo } = respuesta;
    const dicho = hallazgo?.texto && verHasta === null && !propuesta ? (
        <p className="ddr-concl"><LuLightbulb size={14} /><span>{hallazgo.texto}{!alDia(respuesta, datos) && <em className="an-viejo"> The result changed after this was written.</em>}</span></p>
    ) : null;

    if (!activa) {
        return (
            <article className="ddr-ep an-ep--otra" id={`r-${respuesta.id}`} onClick={() => onActivar(respuesta.id)}>
                <h2 className="ddr-pregunta"><button type="button" className="an-abrir" onClick={() => onActivar(respuesta.id)}>{respuesta.titulo}</button></h2>
                {tarjeta}
                {dicho}
            </article>
        );
    }
    return (
        <article className="ddr-ep an-ep--act" id={`r-${respuesta.id}`}>
            {propuesta ? <h2 className="ddr-pregunta">{respuesta.titulo}</h2> : <Titulo key={respuesta.titulo} valor={respuesta.titulo} onCambiar={(titulo) => onCambiar(respuesta.id, { titulo })} />}
            <div className="an-origen">
                <button type="button" className="ddr-consultas" onClick={onVerSql}>
                    <Icono size={12} />
                    <span>{`${de ? `From “${nombre}”` : nombre}${pasos.length ? ` · ${pasos.length} ${pasos.length === 1 ? 'step' : 'steps'}` : ''}`}</span>
                    <span className="ddr-consultas-ver">See the SQL</span>
                </button>
                {propuesta && !propuesta.antes && <span className="ddr-chip ddr-chip--vivo"><LuSparkles size={12} /> Preview</span>}
                {viva && datos?.hojas?.length > 1 && hoja && (
                    <label className="an-hoja-libro">Sheet
                        <select value={hoja} onChange={(e) => onCambiar(respuesta.id, { origen: { ...respuesta.origen, excel: { hoja: e.target.value } } })}>
                            {datos.hojas.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                    </label>
                )}
            </div>
            {tarjeta}
            {dicho}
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

/** `viva`: la cabecera y las celdas abren su menú. Los clics los atiende la tabla, no cada celda. */
const Tabla = memo(function Tabla({ datos, cuantas, viva, onPulsar }) {
    if (!datos.filas.length && !viva) return <Vacio icono={LuInbox} titulo="No rows" texto={datos.pasos.length ? 'A step removed everything.' : 'There is nothing in here.'} />;
    return (
        <div className="an-vista" tabIndex={0} role="region" aria-label="Rows" onClick={onPulsar}>
            <table className={`rt-table${viva ? ' an-viva' : ''}`}>
                <thead className="rt-thead">
                    <tr>{datos.columnas.map((c, i) => {
                        const cab = <span className="rt-th-col"><span className="rt-th-name">{c}</span><span className="rt-th-type">{tipoEnPalabras(datos.tipos[c])}</span></span>;
                        return (
                            <th key={c} className={`rt-th ${claseDeCelda(datos.tipos[c])}`} title={viva ? undefined : c}>
                                {viva ? <button type="button" className="an-col" data-col={i} aria-haspopup="menu" title={c.length > 20 ? c : undefined}>{cab}<LuChevronDown size={12} className="an-col-abre" /></button> : cab}
                            </th>
                        );
                    })}</tr>
                </thead>
                <tbody>
                    {datos.filas.slice(0, cuantas).map((f, i) => (
                        <tr key={datos.desde + i} data-fila={i}>{datos.columnas.map((c, k) => {
                            const largo = typeof f[c] === 'string' && f[c].length > 40 ? f[c].slice(0, 1000) : undefined;
                            return <td key={c} data-col={k} className={`rt-td ${claseDeCelda(datos.tipos[c])}`} title={largo}><Celda valor={f[c]} tipo={datos.tipos[c]} /></td>;
                        })}</tr>
                    ))}
                </tbody>
            </table>
            {!datos.filas.length && <Vacio icono={LuInbox} titulo="No rows" texto={datos.pasos.length ? 'A step removed everything. Change it or remove it in the list of steps.' : 'There is nothing in here.'} />}
        </div>
    );
});

export default memo(Respuesta);
