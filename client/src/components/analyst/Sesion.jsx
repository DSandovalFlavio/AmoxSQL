import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LuChartColumn, LuCircleAlert, LuCircleCheck, LuCircleDashed, LuCopy, LuCornerDownRight, LuCircleMinus, LuCirclePlus, LuFileSpreadsheet, LuMessagesSquare, LuPencil, LuPlus, LuShare2, LuSparkles, LuTable, LuX, LuCode } from 'react-icons/lu';
import { Cargando, Vacio } from '../base/Estados';
import Menu from '../base/Menu';
import { useToast } from '../ToastProvider';
import { resaltarSql } from '../funciones/fichaDeFuncion';
import Respuesta, { MenuDeClics } from './Respuesta';
import { pasosQueHay } from './barra';
import Paso from './Paso';
import Preguntar from './Preguntar';
import Charla from './Charla';
import { abrirArchivo, preguntarIA } from './api';
import { alaVista, anotarRespuesta, aplicar, cambios, conEstado, conPropuesta, ideas, origenesDe, propuestaEn, recuerdo, verDeNuevo } from './ia.js';
import { FORMATOS } from './formatos';
import { sinPasos } from './exportar.js';
import { emitir } from '../../eventos.js';
import { columnasDe, PASOS, textoDeAviso } from './clics';
import { aplanar, conCambio, conRespuesta, continuacion, filas, nombreDeOrigen } from './modelo';

// El editor de láminas, Word y el gráfico pesan: se cargan al exportar.
const Exportar = lazy(() => import('./DialogoExportar'));

/**
 * Una sesión, compuesta como Deep Dive (Dec-106): el índice con las respuestas y los pasos de la
 * abierta, la columna de lectura, y a la derecha —sólo si se pide— el paso que se edita, el SQL o
 * la conversación.
 *
 * `guardada` es la sesión; `sesion`, la que se ve: con una propuesta de la IA delante, la misma con
 * la propuesta puesta (`ia.conPropuesta`). Mientras se mira no se edita nada.
 */
function Sesion({ sesion: guardada, ia, onConfigurarIA, visible, cambiar: cambiarLa, historia, archivos, tablas, onDeshacer, onOrigen, onOtroArchivo, onBuscarArchivo, onBorrarRespuesta, onAbrirEnStudio }) {
    const toast = useToast();
    const { id: idSesion } = guardada;
    // La propuesta de la respuesta abierta, y si se está mirando lo de antes.
    const propuesta = propuestaEn(guardada);
    const [antesDe, setAntesDe] = useState(null);
    const antes = !!propuesta && antesDe === propuesta.id;
    const sesion = useMemo(() => (propuesta && !antes ? conPropuesta(guardada, propuesta) : guardada), [guardada, propuesta, antes]);
    const cambiar = useCallback((fn, clave) => cambiarLa(idSesion, fn, clave), [cambiarLa, idSesion]);
    const deshacer = useCallback((atras) => onDeshacer(idSesion, atras), [onDeshacer, idSesion]);
    const buscarArchivo = useMemo(() => onBuscarArchivo && ((id) => onBuscarArchivo(idSesion, id)), [onBuscarArchivo, idSesion]);
    const [verSql, setVerSql] = useState(false);
    const [verCharla, setVerCharla] = useState(false);
    // El paso que se edita y hasta cuál se ve el resultado (-1: el archivo, sin pasos). Son de la respuesta abierta.
    const [foco, setFoco] = useState({ de: null, paso: null, hasta: null });
    const [nombrando, setNombrando] = useState(null);
    const [menu, setMenu] = useState(null);
    const [exportando, setExportando] = useState(null);
    const [menuPasos, setMenuPasos] = useState(null);
    const cerrarMenuPasos = useCallback(() => setMenuPasos(null), []);
    // De cada respuesta, lo que el índice y el panel necesitan de su resultado.
    const [datos, setDatos] = useState({});
    const alLlegar = useCallback((id, d) => setDatos(x => (x[id] === d ? x : { ...x, [id]: d })), []);
    const informe = useRef(null);
    const activa = sesion.respuestas.find(r => r.id === sesion.activa) || null;

    const { respuestas } = sesion;
    const planas = useMemo(() => Object.fromEntries(respuestas.map(r => [r.id, aplanar({ respuestas }, r)])), [respuestas]);
    const total = activa?.pasos.length ?? 0;
    const editando = !propuesta && foco.de === sesion.activa && foco.paso !== null && foco.paso < total ? foco.paso : null;
    const hasta = !propuesta && foco.de === sesion.activa && foco.hasta !== null && foco.hasta < total ? foco.hasta : null;
    const ponerHasta = useCallback((h) => setFoco(f => ({ ...f, de: sesion.activa, hasta: h, ...(h === null ? { paso: null } : {}) })), [sesion.activa]);
    const cerrarPaso = useCallback(() => setFoco({ de: null, paso: null, hasta: null }), []);

    /** Un paso nuevo va detrás de lo que se está viendo: el del final, o el de en medio que se mira. */
    const anadir = useCallback((id, paso, antesDe = null) => {
        const r = sesion.respuestas.find(x => x.id === id);
        const i = Math.max(0, Math.min(r.pasos.length, hasta !== null ? hasta + 1 : antesDe ?? r.pasos.length));
        cambiar(s => conCambio(s, id, { pasos: r.pasos.toSpliced(i, 0, paso) }));
        setVerSql(false);
        setVerCharla(false);
        setFoco({ de: id, paso: i, hasta: null });
    }, [cambiar, sesion.respuestas, hasta]);
    const quitar = (i) => { cambiar(s => conCambio(s, activa.id, { pasos: activa.pasos.toSpliced(i, 1) })); cerrarPaso(); };
    const editar = (i) => { if (editando === i) cerrarPaso(); else { setVerSql(false); setVerCharla(false); setFoco({ de: sesion.activa, paso: i, hasta: i }); } };
    const cambiarPaso = useCallback((config, clave) => cambiar(s => {
        const r = s.respuestas.find(x => x.id === foco.de);
        if (!r?.pasos[foco.paso]) return s;
        return conCambio(s, r.id, { pasos: r.pasos.with(foco.paso, { ...r.pasos[foco.paso], config }) });
    }, clave && clave !== 'mismo' ? `${foco.de}|${foco.paso}|${clave}` : clave), [cambiar, foco.de, foco.paso]);
    const continuar = useCallback((id) => { cambiar(s => conRespuesta(s, continuacion(s.respuestas.find(r => r.id === id)))); cerrarPaso(); }, [cambiar, cerrarPaso]);

    const cambiarRespuesta = useCallback((id, cambios, clave) => cambiar(s => conCambio(s, id, cambios), clave), [cambiar]);
    const activar = useCallback((id) => cambiar(s => (s.activa === id ? s : { ...s, activa: id })), [cambiar]);
    const enStoryFlow = useCallback((r, config, sql) => emitir('amox_create_chart', { title: r.titulo, query: sinPasos(sql), config: { ...config, chartTitle: r.titulo, ...(/[.?!…]$/.test(r.titulo) ? { titleMark: false } : {}) } }), []);
    const mostrarSql = useCallback(() => { setVerSql(v => !v || editando !== null); setVerCharla(false); cerrarPaso(); }, [editando, cerrarPaso]);
    const mostrarCharla = useCallback(() => { setVerCharla(v => !v || editando !== null); setVerSql(false); cerrarPaso(); }, [editando, cerrarPaso]);

    // ── Preguntar ──
    const [pregunta, setPregunta] = useState(null);     // { pensando, pregunta, error, corte }
    const enCurso = useRef(null);
    useEffect(() => () => enCurso.current?.abort(), []);
    const parar = useCallback(() => { enCurso.current?.abort(); enCurso.current = null; setPregunta(null); }, []);
    const vistos = useMemo(() => origenesDe(guardada), [guardada]);
    /** Contesta si llegó algo: la caja sólo se vacía entonces. `s`: la sesión, si acaba de cambiar. */
    const preguntar = async (texto, s = guardada) => {
        const previa = propuestaEn(s);
        const r = s.respuestas.find(x => x.id === s.activa);
        if (!r) return false;
        const de = previa || { ...aplanar(s, r), titulo: r.titulo };
        parar();
        const corte = new AbortController();
        enCurso.current = corte;
        setPregunta({ pensando: true, pregunta: texto });
        cerrarPaso();
        try {
            const d = await preguntarIA({ pregunta: texto, origen: de.origen, pasos: de.pasos, titulo: de.titulo, origenes: origenesDe(s).map(x => x.origen), charla: recuerdo(s) }, corte.signal);
            cambiar(x => anotarRespuesta(x, { sobre: r.id, pregunta: texto, r: d, previa }));
            setPregunta(null);
            return true;
        } catch (error) {
            if (!corte.signal.aborted) setPregunta({ pregunta: texto, error });
            return false;
        } finally { if (enCurso.current === corte) enCurso.current = null; }
    };
    const dejarVer = async (rutas, tabla = null) => {
        try {
            const nuevos = tabla ? [{ tipo: 'tabla', ...tabla }] : (await Promise.all(rutas.map(abrirArchivo))).map(x => x.origen);
            const poner = (s) => ({ ...s, vistos: [...(s.vistos || []), ...nuevos] });
            cambiar(poner);
            return poner(guardada);
        } catch (e) { toast.error(e.message); return null; }
    };
    const contestado = alaVista(guardada);
    const decidir = (donde) => { cambiar(s => aplicar(s, contestado, donde)); setAntesDe(null); };

    // La abierta, a la vista: al elegirla y cuando llega su tabla (antes no tiene alto).
    const conTabla = !!datos[sesion.activa];
    useEffect(() => {
        if (sesion.activa) informe.current?.querySelector(`#r-${CSS.escape(sesion.activa)}`)?.scrollIntoView({ block: 'start' });
    }, [sesion.activa, conTabla]);

    const renombrar = () => { const t = nombrando?.trim(); setNombrando(null); if (t && t !== sesion.titulo) cambiar(s => ({ ...s, titulo: t })); };
    const suyos = activa ? datos[activa.id] : null;
    const mirarPropuesta = useMemo(() => (propuesta ? { antes, onAntes: (v) => setAntesDe(v ? propuesta.id : null) } : null), [propuesta, antes]);
    const suyosAntes = (id) => guardada.respuestas.find(r => r.id === id)?.pasos || [];
    // Cómo se decía cada paso la última vez que se vio: uno que la propuesta quita ya no viene en su resultado.
    const [frases, setFrases] = useState({});
    const dichos = suyos?.pasos && suyos.de ? suyos : null;
    useEffect(() => {
        if (dichos) setFrases(f => { const n = { ...f }; dichos.de.forEach((p, i) => { if (dichos.pasos[i] && !dichos.pasos[i].falta) n[JSON.stringify(p)] = dichos.pasos[i].frase; }); return n; });
    }, [dichos?.pasos]); // eslint-disable-line react-hooks/exhaustive-deps
    const usados = [...new Map(sesion.respuestas.map(r => planas[r.id].origen).filter(Boolean).map(o => [nombreDeOrigen(o), o])).values()];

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
                {ia?.estado === 'si' && !ia.local && <span className="ai-badge-cloud" title="The AI model runs in the cloud">CLOUD</span>}
                <span className="ddr-cab-der">
                    <button type="button" className="btn-secundario btn--peq" disabled={!respuestas.length || !!propuesta} title={propuesta ? 'Decide on the proposal first' : undefined} onClick={() => setExportando('notebook')}><LuShare2 size={12} /> Export…</button>
                    <button type="button" className={`ddr-interruptor${verSql && editando === null ? ' ddr-interruptor--on' : ''}`} role="switch" aria-checked={verSql && editando === null} onClick={mostrarSql}><i /> Show SQL</button>
                    {(ia?.estado === 'si' || guardada.charla?.length > 0) && <button type="button" className="an-icono an-icono--cab" onClick={mostrarCharla} aria-pressed={verCharla && editando === null} title="Conversation"><LuMessagesSquare size={16} /></button>}
                </span>
            </header>

            <div className={`ddr-zonas${(verSql || verCharla || editando !== null) && activa ? ' ddr-zonas--panel' : ''}`}>
                <nav className="ddr-indice" aria-label="Answers and steps">
                    <div className="ddr-ind-scroll">
                        {sesion.respuestas.map((r) => {
                            const abierta = r.id === sesion.activa;
                            const d = datos[r.id];
                            const { previos, de } = planas[r.id];
                            const cuentas = d?.revision?.alDia ? d.revision : null;
                            const mirando = abierta && propuesta ? cambios(suyosAntes(r.id), r.pasos) : null;
                            const partida = previos ? cuentas?.pasos[previos - 1]?.filas : cuentas?.origen;
                            return (
                                <div key={r.id} className={`ddr-ind-ep ${abierta ? 'an-ind-act' : 'an-ind-otra'}`}>
                                    <div className="ddr-ind-paso">
                                        <button type="button" className="ddr-ind-preg" onClick={() => { if (r.id === guardada.activa) { if (propuesta) setAntesDe(propuesta.id); } else activar(r.id); }} aria-current={abierta || undefined} title={r.titulo}>{propuestaEn(guardada, r.id) || r.id === propuesta?.id ? <LuSparkles size={12} /> : r.vista === 'chart' ? <LuChartColumn size={12} /> : <LuTable size={12} />}<span>{r.titulo}</span></button>
                                        {!propuesta && <button type="button" className="an-icono an-icono--fila" onClick={() => onBorrarRespuesta(idSesion, r)} title="Remove this answer"><LuX size={12} /></button>}
                                    </div>
                                    {abierta && (
                                        <ol className="ddr-ind-pasos">
                                            <li className={`ddr-ind-paso ddr-ind-paso--gris${hasta === -1 ? ' an-paso-sel' : ''}`}>
                                                <button type="button" className={`ddr-ind-item${r.pasos.length ? '' : ' an-fijo'}`} disabled={!r.pasos.length || !!propuesta} aria-pressed={hasta === -1} onClick={() => { const h = hasta === -1 ? null : -1; cerrarPaso(); if (h !== null) ponerHasta(h); }} title={r.pasos.length ? 'See it before any step' : undefined}>
                                                    {de ? <LuCornerDownRight size={14} /> : <LuFileSpreadsheet size={14} />}
                                                    <span className="ddr-ind-txt">{de ? de.titulo : nombreDeOrigen(planas[r.id].origen)}{r.pasos.length ? (partida != null && <small>{filas(partida)}</small>) : d?.total != null && <small>{filas(d.total)}</small>}</span>
                                                </button>
                                            </li>
                                            {mirando?.quitados.map((p, i) => (
                                                <li key={`fuera${i}`} className="ddr-ind-paso ddr-ind-paso--gris an-paso-fuera"><span className="ddr-ind-item an-fijo"><LuCircleMinus size={14} /><span className="an-paso-txt"><span className="ddr-ind-txt">{frases[JSON.stringify(p)] || PASOS[p.tipo] || 'Unknown step'}</span><small>Would be removed</small></span></span></li>
                                            ))}
                                            {r.pasos.map((p, i) => {
                                                // Con una propuesta delante, los pasos cambian de golpe: hasta que llegue lo suyo no se dice lo del que estaba ahí.
                                                const suyo = !propuesta || JSON.stringify(d?.de?.[previos + i]) === JSON.stringify(p);
                                                const x = suyo ? d?.pasos?.[previos + i] : null;
                                                const cuenta = cuentas?.pasos[previos + i];
                                                const aviso = textoDeAviso(cuenta?.aviso, p);
                                                const esNuevo = propuesta?.destino === 'esta' && mirando?.nuevos.has(i);
                                                const estado = esNuevo && !x?.roto && !aviso ? 'vivo' : x?.roto ? 'error' : x?.falta ? 'aviso' : aviso ? 'aviso' : 'ok';
                                                const abierto = editando === i;
                                                return (
                                                    <li key={i} className={`ddr-ind-paso ddr-ind-paso--${estado}${abierto ? ' an-paso-sel' : ''}`}>
                                                        <button type="button" className={`ddr-ind-item${propuesta ? ' an-fijo' : ''}`} disabled={!!propuesta} aria-expanded={abierto} onClick={() => editar(i)}>
                                                            {x?.roto ? <LuCircleAlert size={14} /> : x?.falta ? <LuCircleDashed size={14} /> : esNuevo ? <LuCirclePlus size={14} /> : <LuCircleCheck size={14} />}
                                                            <span className="ddr-ind-num">{i + 1}</span>
                                                            <span className="an-paso-txt"><span className="ddr-ind-txt">{x && !x.falta ? x.frase : (!x && frases[JSON.stringify(p)]) || PASOS[p.tipo] || 'Unknown step'}</span><small>{x?.roto || (x?.falta ? 'Not finished yet' : [cuenta && filas(cuenta.filas), esNuevo && 'new', aviso?.corto].filter(Boolean).join(' · ')) || '\u00a0'}</small></span>
                                                        </button>
                                                        {!propuesta && <button type="button" className="an-icono an-icono--fila" onClick={() => quitar(i)} title="Remove this step"><LuX size={12} /></button>}
                                                    </li>
                                                );
                                            })}
                                            {!propuesta && <li className="ddr-ind-paso"><button type="button" className="ddr-ind-item ddr-ind-item--accion" aria-haspopup="menu" disabled={!d || d.fallo}
                                                onClick={(e) => { const c = e.currentTarget.getBoundingClientRect(); setMenuPasos({ x: c.left, y: c.bottom + 4, etiqueta: 'Add a step', items: pasosQueHay(columnasDe(d), true), antesDe: d.aMedias ? d.aMedias.paso - previos : null }); }}><LuPlus size={14} /><span>Add a step</span></button></li>}
                                        </ol>
                                    )}
                                </div>
                            );
                        })}
                        <button type="button" disabled={!!propuesta} className="ddr-ind-item ddr-ind-item--accion an-nueva" aria-haspopup="menu" onClick={(e) => { const c = e.currentTarget.getBoundingClientRect(); setMenu({ x: c.left, y: c.bottom + 4 }); }}>
                            <LuPlus size={14} /><span>New answer</span>
                        </button>
                    </div>
                    {respuestas.length > 0 && (
                        <div className="ddr-ind-salidas">
                            <div className="ddr-ind-t">Deliverables</div>
                            {FORMATOS.map(f => <button key={f.id} type="button" className="ddr-ind-item" disabled={!!propuesta} onClick={() => setExportando(f.id)}><f.Icono size={14} /><span>{f.accion}</span></button>)}
                        </div>
                    )}
                </nav>

                <section className="ddr-informe" ref={informe}>
                    <div className="ai-diving-messages ddr-scroll">
                        <div className="ddr-hoja">
                            {!sesion.respuestas.length && <Vacio icono={LuFileSpreadsheet} titulo="No answers in this session" texto="Open a file to start one." />}
                            {sesion.respuestas.map(r => (
                                <Respuesta key={r.id} respuesta={r} plana={planas[r.id]} activa={r.id === sesion.activa} visible={visible} hasta={r.id === sesion.activa ? hasta : null} historia={r.id === sesion.activa ? historia : null} propuesta={r.id === sesion.activa ? mirarPropuesta : null}
                                    onActivar={activar} onCambiar={cambiarRespuesta} onAnadir={anadir} onHasta={ponerHasta} onContinuar={continuar} onDeshacer={deshacer}
                                    onVerSql={mostrarSql} onBuscarArchivo={buscarArchivo} onStoryFlow={enStoryFlow} onDatos={alLlegar} />
                            ))}
                        </div>
                    </div>
                    {activa && (
                        <Preguntar ia={ia} visible={visible} m={contestado} estado={pregunta} ideas={activa.pasos.length || !suyos?.columnas ? [] : ideas(columnasDe(suyos))} vistos={vistos} archivos={archivos} tablas={tablas}
                            onPreguntar={preguntar} onParar={parar} onConfigurar={onConfigurarIA} onAplicar={decidir}
                            onDescartar={() => cambiar(s => conEstado(s, contestado.id, 'descartada'))} onCerrar={() => cambiar(s => conEstado(s, contestado.id, 'cerrada'))}
                            onDejarVer={async () => { const s = await dejarVer(contestado.archivos); if (s) preguntar(contestado.pregunta, s); }}
                            onAnadirArchivo={({ ruta, tabla }) => dejarVer([ruta], tabla)} onQuitarArchivo={(o) => cambiar(s => ({ ...s, vistos: (s.vistos || []).filter(x => JSON.stringify(x) !== JSON.stringify(o)) }))} />
                    )}
                </section>

                {editando !== null && (
                    <Paso key={`${activa.id}|${editando}|${activa.pasos[editando].tipo}`} paso={activa.pasos[editando]} indice={editando} plana={planas[activa.id]} archivos={archivos} tablas={tablas}
                        dicho={suyos?.pasos?.[planas[activa.id].previos + editando]} revisado={suyos?.revision?.alDia ? suyos.revision.pasos[planas[activa.id].previos + editando] : null}
                        onCambiar={cambiarPaso} onQuitar={() => quitar(editando)} onCerrar={cerrarPaso} />
                )}
                {verCharla && editando === null && activa && (
                    <Charla charla={guardada.charla || []} respuestas={guardada.respuestas} onCerrar={mostrarCharla}
                        onVer={(m) => { setAntesDe(null); cambiar(s => verDeNuevo(s, m)); }} />
                )}
                {verSql && editando === null && activa && (
                    <aside className="ddp" aria-label="SQL behind this answer">
                        <div className="ddp-cab">
                            <LuCode size={14} />
                            <div className="ddp-titulo"><b>SQL behind this answer</b><span>{activa.titulo}</span></div>
                            <button type="button" className="ddp-cerrar" onClick={mostrarSql} title="Close"><LuX size={14} /></button>
                        </div>
                        <div className="ddp-cuerpo">
                            {suyos?.sql ? <pre className="an-codigo">{resaltarSql(sinPasos(suyos.sql)).map((p, i) => (p.clase ? <span key={i} className={`fnd-sql-${p.clase}`}>{p.texto}</span> : p.texto))}</pre>
                                : suyos?.pasos?.some(p => p.falta) ? <p className="ddp-vacio">A step is not finished yet, so there is no query for the whole answer.</p>
                                    : suyos ? <p className="ddp-vacio">There is no query to show while this answer cannot be calculated.</p> : <Cargando />}
                        </div>
                        {suyos?.sql && (
                            <div className="an-pie-panel">
                                <button type="button" className="btn-texto btn--peq" onClick={() => emitir('amox_nueva_consulta', { sql: suyos.sql })}><LuCode size={12} /> Open in Studio</button>
                                <button type="button" className="btn-secundario btn--peq" onClick={() => navigator.clipboard.writeText(suyos.sql).then(() => toast.success('SQL copied'), () => toast.error('The SQL could not be copied'))}><LuCopy size={12} /> Copy</button>
                            </div>
                        )}
                    </aside>
                )}
            </div>

            {exportando && <Suspense fallback={null}><Exportar sesion={sesion} planas={planas} datos={datos} formato={exportando} onCerrar={() => setExportando(null)} onAbrir={onAbrirEnStudio} /></Suspense>}
            {menuPasos && <MenuDeClics menu={menuPasos} onCerrar={cerrarMenuPasos} onPaso={(p) => anadir(activa.id, p, menuPasos.antesDe)} />}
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
