import { useEffect, useRef, useState } from 'react';
import { LuArrowUp, LuCircleAlert, LuCloud, LuCpu, LuFileSpreadsheet, LuPlus, LuShieldCheck, LuSparkles, LuSquare, LuX } from 'react-icons/lu';
import { Cargando } from '../base/Estados';
import Menu from '../base/Menu';
import { esDeDatos, nombreDeArchivo, nombreDeOrigen } from './modelo';
import { loQueSeEnvia, NIVELES } from './ia.js';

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

/**
 * La caja de preguntar (F5). Lo que se escribe no se pierde si algo falla, y debajo dice siempre
 * qué se envía y a quién.
 */
export default function Preguntar({ ia, visible, m, estado, ideas, vistos, archivos, tablas, onPreguntar, onParar, onConfigurar, onAplicar, onDescartar, onCerrar, onDejarVer, onAnadirArchivo, onQuitarArchivo }) {
    const [texto, setTexto] = useState('');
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
        if (await onPreguntar(t)) setTexto(x => (x.trim() === t ? '' : x));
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
                        <button type="button" className="dda-opcion dda-opcion--prim" onClick={() => onPreguntar(estado.pregunta).then((ok) => { if (ok) setTexto(x => (x.trim() === estado.pregunta ? '' : x)); })}>Try again</button>
                        {['sin_ia', 'proveedor'].includes(estado.error.codigo) && <button type="button" className="dda-opcion" onClick={onConfigurar}>Change the model…</button>}
                        <button type="button" className="dda-opcion dda-opcion--fant" onClick={onParar}>Close</button>
                    </div>
                </div>
            )}
            {!estado?.error && !pensando && m && <Contestado m={m} onAplicar={onAplicar} onDescartar={onDescartar} onCerrar={onCerrar} onDejarVer={onDejarVer} />}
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
                    <textarea ref={caja} className="ai-textarea" rows={1} aria-label="Ask the AI" placeholder={m?.tipo === 'pasos' ? 'Say what to change in the proposal…' : 'Ask a question, or say what to change…'} value={texto} onChange={(e) => setTexto(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
                    <div className="ai-composer-toolbar">
                        <div className="ai-composer-toolbar-left">
                            <button type="button" className="ai-composer-model" onClick={onConfigurar} title="Change the model">{ia.local ? <LuCpu size={12} /> : <LuCloud size={12} />}<span className="ai-composer-model-text">{ia.modelo}</span></button>
                            {!ia.local && <button type="button" className="ai-composer-model" onClick={onConfigurar} title="Change what the AI can see"><LuShieldCheck size={12} /><span className="ai-composer-model-text">{NIVELES.find(n => n.id === ia.nivel)?.corto}</span></button>}
                        </div>
                        <div className="ai-composer-toolbar-right">
                            {pensando ? <><Cargando enLinea texto="Thinking…" /><button type="button" className="ai-composer-send cancel" title="Stop" onClick={onParar}><LuSquare size={14} /></button></>
                                : <><span className="ai-composer-hint">Enter ↵</span><button type="submit" className={`ai-composer-send ${texto.trim() ? 'ready' : 'idle'}`} disabled={!texto.trim()} title="Ask"><LuArrowUp size={16} /></button></>}
                        </div>
                    </div>
                </div>
                <p className="an-envio">{loQueSeEnvia(ia)}</p>
            </form>
            {menu && (
                <Menu x={menu.x} y={menu.y} onCerrar={() => setMenu(null)} etiqueta="Files the AI can read" className="an-menu">
                    {otros.slice(0, VISIBLE).map(o => <div key={o.texto} className="menu-item" onClick={() => { setMenu(null); o.hacer(); }}><LuFileSpreadsheet size={14} /> <span>{o.texto}</span></div>)}
                </Menu>
            )}
        </div>
    );
}
