import { useEffect, useRef, useState } from 'react';
import { LuArrowUp, LuCircleAlert, LuCloud, LuCpu, LuFileSpreadsheet, LuPlus, LuSearch, LuShieldCheck, LuSparkles, LuSquare, LuX } from 'react-icons/lu';
import { Cargando } from '../base/Estados';
import Menu from '../base/Menu';
import { esDeDatos, nombreDeArchivo, nombreDeOrigen } from './modelo';
import { loQueSeEnvia, NIVELES, PROVEEDORES } from './ia.js';
import { llamadas } from './inmersion.js';

const VISIBLE = 40;

/** Lo último que contestó la IA, encima de la caja: una propuesta por decidir, o un texto. */
function Contestado({ m, onAplicar, onDescartar, onCerrar, onDejarVer }) {
    const b = (clase, texto, hacer) => <button type="button" className={`dda-opcion${clase ? ` dda-opcion--${clase}` : ''}`} onClick={hacer}>{texto}</button>;
    const faltan = m.tipo === 'faltan' ? m.archivos.map(nombreDeArchivo).join(' and ') : null;
    return (
        <div className="dda an-prop" role="region" aria-label="Answer from the AI">
            <span className="dda-et"><LuSparkles size={14} />{m.tipo === 'pasos' ? 'Proposal' : m.tipo === 'faltan' ? 'It needs another file' : m.tipo === 'no' ? 'These data cannot answer it' : 'Answer'}</span>
            {m.tipo === 'pasos' && <p className="dda-pregunta">{m.titulo}</p>}
            {(m.nota || m.texto || m.motivo) && <p className="an-prop-texto">{m.nota || m.texto || m.motivo}</p>}
            {faltan && <p className="dda-porque">{`It only knows the name of ${faltan}. If you let it, it will see it as it sees the others.`}</p>}
            <div className="dda-opciones">
                {m.tipo === 'pasos' ? (
                    <>
                        {m.destino !== 'nueva' && b('prim', 'Apply to this answer', () => onAplicar('esta'))}
                        {b(m.destino === 'nueva' ? 'prim' : '', 'Keep as a new answer', () => onAplicar('nueva'))}
                        {b('fant', 'Discard', onDescartar)}
                    </>
                ) : <>{faltan && b('prim', `Let it see ${faltan}`, onDejarVer)}{b('fant', 'Close', onCerrar)}</>}
            </div>
        </div>
    );
}

/** Un plan de Deep Dive: se quitan los puntos que no interesan, se decide si ve los resultados, y sólo entonces corre. */
function Plan({ m, ia, onEmpezar, onCerrar }) {
    const [puntos, setPuntos] = useState(m.puntos);
    const yaVe = ia.nivel === 'filas';
    const [lee, setLee] = useState(yaVe);
    const quien = PROVEEDORES[ia.proveedor] || ia.proveedor;
    const n = llamadas(puntos.length, lee);
    return (
        <div className="dda an-prop" role="region" aria-label="A plan for Deep Dive">
            <span className="dda-et"><LuSparkles size={14} />A plan for Deep Dive</span>
            {m.texto && <p className="an-prop-texto">{m.texto}</p>}
            <ol className="an-plan">
                {puntos.map(p => <li key={p}><span>{p}</span>{puntos.length > 1 && <button type="button" className="an-icono" title={`Leave out “${p}”`} onClick={() => setPuntos(x => x.filter(y => y !== p))}><LuX size={12} /></button>}</li>)}
            </ol>
            {!yaVe && ia.tope === 'filas' && (
                <button type="button" className={`ddr-interruptor an-plan-ve${lee ? ' ddr-interruptor--on' : ''}`} role="switch" aria-checked={lee} onClick={() => setLee(!lee)}>
                    <i /><span>{`Let it see the results of this Deep Dive, to explain them (up to 50 rows of each, sent to ${quien})`}</span>
                </button>
            )}
            <p className="dda-porque">
                {m.archivos.length > 0 && `It will also see ${m.archivos.map(nombreDeArchivo).join(' and ')}, as it sees the others. `}
                {`Each part becomes a new answer; the ones you have do not change. ${ia.local ? '' : `It uses about ${n} ${n === 1 ? 'call' : 'calls'} to ${quien}.`}`}
                {!lee && ia.tope !== 'filas' && ` The AI policy of ${ia.workspace || 'this workspace'} does not let it see the results, so it will not explain them.`}
            </p>
            <div className="dda-opciones">
                <button type="button" className="dda-opcion dda-opcion--prim" onClick={() => onEmpezar({ puntos, lee })}>Start Deep Dive</button>
                <button type="button" className="dda-opcion dda-opcion--fant" onClick={onCerrar}>Close</button>
            </div>
        </div>
    );
}

/**
 * La caja de preguntar (F5). Lo que se escribe no se pierde si algo falla, y debajo dice siempre
 * qué se envía y a quién.
 */
export default function Preguntar({ ia, visible, m, estado, ideas, vistos, archivos, tablas, onPreguntar, onParar, onConfigurar, onAplicar, onDescartar, onCerrar, onDejarVer, onAnadirArchivo, onQuitarArchivo, onEmpezar, textoVacio = 'Ask a question, or say what to change…' }) {
    const [texto, setTexto] = useState('');
    const [profundo, setProfundo] = useState(false);
    const [menu, setMenu] = useState(null);
    const caja = useRef(null);
    useEffect(() => { const c = caja.current; if (c && visible) { c.style.height = 'auto'; c.style.height = `${Math.min(160, c.scrollHeight)}px`; } }, [texto, visible, ia?.estado]);

    if (!ia) return null;
    if (ia.estado !== 'si') {
        return (
            <div className="ai-diving-composer-wrap"><p className="an-sinia">
                <LuSparkles size={14} /><span>{ia.estado === 'no' ? 'AI is off. Everything else on this screen works without it.' : 'You can also ask in your own words, and the AI proposes the steps.'}</span>
                <button type="button" className="ddr-enlace" onClick={onConfigurar}>Set up AI</button>
            </p></div>
        );
    }
    const pensando = estado?.pensando;
    const enviar = async () => {
        const t = texto.trim();
        if (!t || pensando) return;
        // Se vacía al llegar la contestación, si nadie siguió escribiendo.
        if (await onPreguntar(t, { profundo })) { setTexto(x => (x.trim() === t ? '' : x)); setProfundo(false); }
    };
    const suyos = new Set(vistos.map(v => nombreDeOrigen(v.origen).toLowerCase()));
    const otros = [
        ...(archivos || []).filter(a => esDeDatos(a.ruta) && !suyos.has(a.nombre.toLowerCase())).map(a => ({ texto: a.ruta, hacer: () => onAnadirArchivo({ ruta: a.ruta }) })),
        ...tablas.filter(t => !suyos.has(t.tabla.toLowerCase())).map(t => ({ texto: `${t.tabla} (table)`, hacer: () => onAnadirArchivo({ tabla: t }) })),
    ];
    return (
        <div className="ai-diving-composer-wrap">
            {estado?.error && (
                <div className="dda an-prop an-prop--mal" role="alert">
                    <span className="dda-et"><LuCircleAlert size={14} />The AI could not answer</span>
                    <p className="an-prop-texto">{estado.error.message}</p>
                    <div className="dda-opciones">
                        <button type="button" className="dda-opcion dda-opcion--prim" onClick={() => onPreguntar(estado.pregunta, { profundo: estado.profundo }).then((ok) => { if (ok) setTexto(x => (x.trim() === estado.pregunta ? '' : x)); })}>Try again</button>
                        {['sin_ia', 'proveedor'].includes(estado.error.codigo) && <button type="button" className="dda-opcion" onClick={onConfigurar}>Change the model…</button>}
                        <button type="button" className="dda-opcion dda-opcion--fant" onClick={onParar}>Close</button>
                    </div>
                </div>
            )}
            {!estado?.error && !pensando && m?.tipo === 'plan' && <Plan key={m.id} m={m} ia={ia} onEmpezar={onEmpezar} onCerrar={onCerrar} />}
            {!estado?.error && !pensando && m && m.tipo !== 'plan' && <Contestado m={m} onAplicar={onAplicar} onDescartar={onDescartar} onCerrar={onCerrar} onDejarVer={onDejarVer} />}
            {!m && !estado && !texto && ideas.length > 0 && (
                <div className="an-ideas" role="group" aria-label="Suggested questions">
                    {ideas.map(t => <button key={t} type="button" className="ddr-consultas" onClick={() => { setTexto(t); caja.current?.focus(); }}>{t}</button>)}
                </div>
            )}
            <form className="ai-diving-composer" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
                <div className="ai-composer">
                    <div className="ai-composer-ctx" role="group" aria-label="What the AI can read">
                        {vistos.map(({ origen, anadido }, i) => (
                            <span key={i} className="ai-composer-chip" title={nombreDeOrigen(origen)}>
                                <LuFileSpreadsheet size={12} /><span>{nombreDeOrigen(origen)}</span>
                                {anadido && <button type="button" className="ai-composer-chip-x" title={`Stop showing ${nombreDeOrigen(origen)} to the AI`} onClick={() => onQuitarArchivo(origen)}><LuX size={12} /></button>}
                            </span>
                        ))}
                        {otros.length > 0 && <button type="button" className="ai-composer-model" aria-haspopup="menu" title="Let the AI read another file of this project" onClick={(e) => { const c = e.currentTarget.getBoundingClientRect(); setMenu({ x: c.left, y: c.top }); }}><LuPlus size={12} /><span className="ai-composer-model-text">Add a file</span></button>}
                    </div>
                    <textarea ref={caja} className="ai-textarea" rows={1} aria-label="Ask the AI" placeholder={m?.tipo === 'pasos' ? 'Say what to change in the proposal…' : textoVacio} value={texto} onChange={(e) => setTexto(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
                    <div className="ai-composer-toolbar">
                        <div className="ai-composer-toolbar-left">
                            <button type="button" className="ai-composer-model" onClick={onConfigurar} title="Change the model">{ia.local ? <LuCpu size={12} /> : <LuCloud size={12} />}<span className="ai-composer-model-text">{ia.modelo}</span></button>
                            {!ia.local && <button type="button" className="ai-composer-model" onClick={onConfigurar} title="Change what the AI can see"><LuShieldCheck size={12} /><span className="ai-composer-model-text">{NIVELES.find(n => n.id === ia.nivel)?.corto}</span></button>}
                            {!pensando && <button type="button" className={`ai-composer-model an-pedir-plan${profundo ? ' an-profundo' : ''}`} aria-pressed={profundo} onClick={() => setProfundo(!profundo)} title="Look into it in several parts: it shows you a plan first"><LuSearch size={12} /><span className="ai-composer-model-text">Deep Dive</span></button>}
                        </div>
                        <div className="ai-composer-toolbar-right">
                            {pensando ? <><Cargando enLinea texto={estado.haciendo || 'Thinking…'} /><button type="button" className="ai-composer-send cancel" title={estado.haciendo ? 'Stop the Deep Dive' : 'Stop'} onClick={onParar}><LuSquare size={14} /></button></>
                                : <><span className="ai-composer-hint">Enter ↵</span><button type="submit" className={`ai-composer-send ${texto.trim() ? 'ready' : 'idle'}`} disabled={!texto.trim()} title="Ask"><LuArrowUp size={16} /></button></>}
                        </div>
                    </div>
                </div>
                <p className="an-envio">{estado?.envio || loQueSeEnvia(ia)}</p>
            </form>
            {menu && (
                <Menu x={menu.x} y={menu.y} onCerrar={() => setMenu(null)} etiqueta="Files the AI can read" className="an-menu">
                    {otros.slice(0, VISIBLE).map(o => <div key={o.texto} className="menu-item" onClick={() => { setMenu(null); o.hacer(); }}><LuFileSpreadsheet size={14} /> <span>{o.texto}</span></div>)}
                </Menu>
            )}
        </div>
    );
}
