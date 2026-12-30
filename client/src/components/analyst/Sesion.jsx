import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LuChartColumn, LuCircleCheck, LuCircleDashed, LuCopy, LuFileSpreadsheet, LuPencil, LuPlus, LuTable, LuX, LuCode } from 'react-icons/lu';
import { Cargando, Vacio } from '../base/Estados';
import Menu from '../base/Menu';
import { useToast } from '../ToastProvider';
import { resaltarSql } from '../funciones/fichaDeFuncion';
import Respuesta from './Respuesta';
import { conCambio, filas, nombreDeOrigen } from './modelo';

/**
 * Una sesión, compuesta como Deep Dive (Dec-106): el índice con las respuestas y los pasos de la
 * abierta, la columna de lectura, y a la derecha —sólo si se pide— el SQL.
 */
function Sesion({ sesion, visible, cambiar: cambiarLa, onOrigen, onOtroArchivo, onBuscarArchivo, onBorrarRespuesta }) {
    const toast = useToast();
    const { id: idSesion } = sesion;
    const cambiar = useCallback((fn) => cambiarLa(idSesion, fn), [cambiarLa, idSesion]);
    const buscarArchivo = useMemo(() => onBuscarArchivo && ((id) => onBuscarArchivo(idSesion, id)), [onBuscarArchivo, idSesion]);
    const [verSql, setVerSql] = useState(false);
    const [nombrando, setNombrando] = useState(null);
    const [menu, setMenu] = useState(null);
    // De cada respuesta, lo que el índice y el panel necesitan de su resultado.
    const [datos, setDatos] = useState({});
    const alLlegar = useCallback((id, d) => setDatos(x => (x[id] === d ? x : { ...x, [id]: d })), []);
    const informe = useRef(null);
    const activa = sesion.respuestas.find(r => r.id === sesion.activa) || null;

    const cambiarRespuesta = useCallback((id, cambios) => cambiar(s => conCambio(s, id, cambios)), [cambiar]);
    const activar = useCallback((id) => cambiar(s => (s.activa === id ? s : { ...s, activa: id })), [cambiar]);
    const mostrarSql = useCallback(() => setVerSql(v => !v), []);

    // La abierta, a la vista: al elegirla y cuando llega su tabla (antes no tiene alto).
    const conTabla = !!datos[sesion.activa];
    useEffect(() => {
        if (sesion.activa) informe.current?.querySelector(`#r-${CSS.escape(sesion.activa)}`)?.scrollIntoView({ block: 'start' });
    }, [sesion.activa, conTabla]);

    const renombrar = () => { const t = nombrando?.trim(); setNombrando(null); if (t && t !== sesion.titulo) cambiar(s => ({ ...s, titulo: t })); };
    const suyos = activa ? datos[activa.id] : null;
    const usados = [...new Map(sesion.respuestas.map(r => [nombreDeOrigen(r.origen), r.origen])).values()];

    return (
        <div className="ai-diving ddr an-hoja">
            <header className="ddr-cab">
                <LuChartColumn size={16} />
                {nombrando === null ? (
                    <button type="button" className="ddr-nombre" onClick={() => setNombrando(sesion.titulo)} title="Rename this session"><span>{sesion.titulo}</span><LuPencil size={12} className="ddr-nombre-lapiz" /></button>
                ) : (
                    <input className="ddr-nombre-input" autoFocus aria-label="Session name" value={nombrando} onChange={(e) => setNombrando(e.target.value)} onBlur={renombrar}
                        onKeyDown={(e) => { if (e.key === 'Enter') renombrar(); else if (e.key === 'Escape') { e.stopPropagation(); setNombrando(null); } }} />
                )}
                <span className="ddr-cab-der">
                    <button type="button" className={`ddr-interruptor${verSql ? ' ddr-interruptor--on' : ''}`} role="switch" aria-checked={verSql} onClick={mostrarSql}><i /> Show SQL</button>
                </span>
            </header>

            <div className={`ddr-zonas${verSql && activa ? ' ddr-zonas--panel' : ''}`}>
                <nav className="ddr-indice" aria-label="Answers and steps">
                    <div className="ddr-ind-scroll">
                        {sesion.respuestas.map((r) => {
                            const abierta = r.id === sesion.activa;
                            const d = datos[r.id];
                            return (
                                <div key={r.id} className={`ddr-ind-ep ${abierta ? 'an-ind-act' : 'an-ind-otra'}`}>
                                    <div className="ddr-ind-paso">
                                        <button type="button" className="ddr-ind-preg" onClick={() => activar(r.id)} aria-current={abierta || undefined} title={r.titulo}><LuTable size={12} /><span>{r.titulo}</span></button>
                                        <button type="button" className="an-icono an-icono--fila" onClick={() => onBorrarRespuesta(idSesion, r)} title="Remove this answer"><LuX size={12} /></button>
                                    </div>
                                    {abierta && (
                                        <ol className="ddr-ind-pasos">
                                            <li className="ddr-ind-paso ddr-ind-paso--gris"><span className="ddr-ind-item an-fijo">
                                                <LuFileSpreadsheet size={14} /><span className="ddr-ind-txt">{nombreDeOrigen(r.origen)}{d && !r.pasos.length && d.total !== null && <small>{filas(d.total)}</small>}</span>
                                            </span></li>
                                            {(d?.pasos || []).map((p, i) => (
                                                <li key={i} className={`ddr-ind-paso ddr-ind-paso--${p.falta ? 'aviso' : 'ok'}`}><span className="ddr-ind-item an-fijo">
                                                    {p.falta ? <LuCircleDashed size={14} /> : <LuCircleCheck size={14} />}
                                                    <span className="ddr-ind-num">{i + 1}</span><span className="ddr-ind-txt">{p.frase}{p.falta && <small>Not finished yet</small>}</span>
                                                </span></li>
                                            ))}
                                        </ol>
                                    )}
                                </div>
                            );
                        })}
                        <button type="button" className="ddr-ind-item ddr-ind-item--accion an-nueva" aria-haspopup="menu" onClick={(e) => { const c = e.currentTarget.getBoundingClientRect(); setMenu({ x: c.left, y: c.bottom + 4 }); }}>
                            <LuPlus size={14} /><span>New answer</span>
                        </button>
                    </div>
                </nav>

                <section className="ddr-informe" ref={informe}>
                    <div className="ai-diving-messages ddr-scroll">
                        <div className="ddr-hoja">
                            {!sesion.respuestas.length && <Vacio icono={LuFileSpreadsheet} titulo="No answers in this session" texto="Open a file to start one." />}
                            {sesion.respuestas.map(r => (
                                <Respuesta key={r.id} respuesta={r} activa={r.id === sesion.activa} visible={visible} onActivar={activar} onCambiar={cambiarRespuesta}
                                    onVerSql={mostrarSql} onBuscarArchivo={buscarArchivo} onDatos={alLlegar} />
                            ))}
                        </div>
                    </div>
                </section>

                {verSql && activa && (
                    <aside className="ddp" aria-label="SQL behind this answer">
                        <div className="ddp-cab">
                            <LuCode size={14} />
                            <div className="ddp-titulo"><b>SQL behind this answer</b><span>{activa.titulo}</span></div>
                            <button type="button" className="ddp-cerrar" onClick={mostrarSql} title="Close"><LuX size={14} /></button>
                        </div>
                        <div className="ddp-cuerpo">
                            {suyos?.sql ? <pre className="an-codigo">{resaltarSql(suyos.sql.split('\n/* amoxsql:analyst')[0].trim()).map((p, i) => (p.clase ? <span key={i} className={`fnd-sql-${p.clase}`}>{p.texto}</span> : p.texto))}</pre>
                                : suyos?.aMedias ? <p className="ddp-vacio">A step is not finished yet, so there is no query for the whole answer.</p>
                                    : suyos ? <p className="ddp-vacio">There is no query to show while this answer cannot be calculated.</p> : <Cargando />}
                        </div>
                        {suyos?.sql && (
                            <div className="an-pie-panel">
                                <button type="button" className="btn-secundario btn--peq" onClick={() => navigator.clipboard.writeText(suyos.sql).then(() => toast.success('SQL copied'), () => toast.error('The SQL could not be copied'))}><LuCopy size={12} /> Copy</button>
                            </div>
                        )}
                    </aside>
                )}
            </div>

            {menu && (
                <Menu x={menu.x} y={menu.y} onCerrar={() => setMenu(null)} etiqueta="New answer from">
                    {usados.map((o) => <div key={nombreDeOrigen(o)} className="menu-item" onClick={() => { setMenu(null); onOrigen(o); }}><LuFileSpreadsheet size={14} /> {nombreDeOrigen(o)}</div>)}
                    {usados.length > 0 && <div className="menu-sep" />}
                    <div className="menu-item" onClick={() => { setMenu(null); onOtroArchivo(); }}><LuPlus size={14} /> Another file…</div>
                </Menu>
            )}
        </div>
    );
}

export default memo(Sesion);
