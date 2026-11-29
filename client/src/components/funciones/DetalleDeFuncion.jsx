/**
 * El detalle de una función en Functions (6.0.2). La forma la decide
 * `fichaDeFuncion`: las ricas (read_csv…) en pestañas y al 75 % del panel; el
 * resto apilado, midiendo lo que trae (import_database ocupa una ficha corta y
 * la lista sigue a la vista). La llamada es el botón de copiar.
 * Maqueta: docs/dev/mockup_detalle_funciones.html.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { LuCopy, LuCheck, LuX, LuMaximize2, LuMinimize2, LuExternalLink, LuSearch } from 'react-icons/lu';
import { fichaDeFuncion, resaltarSql } from './fichaDeFuncion';
import { Vacio } from '../base/Estados';

const CLAVE_ALTO = 'amoxsql-fnref-alto';
const CLAVE_PESTANA = 'amoxsql-fnref-pestana';
const TIPO = { scalar: 'Scalar', aggregate: 'Aggregate', table: 'Table', pragma: 'Pragma', macro: 'Macro', table_macro: 'Table macro' };

const leer = (k, def) => { try { return localStorage.getItem(k) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sólo esta sesión */ } };

function Sql({ sql }) {
    return (
        <pre className="fnd-sql">
            {resaltarSql(sql).map((p, i) => (p.clase ? <span key={i} className={`fnd-sql-${p.clase}`}>{p.texto}</span> : p.texto))}
        </pre>
    );
}

function Ejemplo({ titulo, sql, nota, copiar, copiado, clave, onAbrirConsulta }) {
    return (
        <div className={`fnd-ejemplo${titulo ? '' : ' fnd-ejemplo--sin-titulo'}`}>
            <div className="fnd-ejemplo-cab">
                {titulo && <span className="fnd-ejemplo-titulo">{titulo}</span>}
                {nota && <span className="fnd-nota">{nota}</span>}
                <button type="button" className="fnd-icono" onClick={() => copiar(sql, clave)} title="Copy" aria-label="Copy">
                    {copiado === clave ? <LuCheck size={12} /> : <LuCopy size={12} />}
                </button>
                {onAbrirConsulta && (
                    <button type="button" className="fnd-icono" onClick={() => onAbrirConsulta(sql)} title="Open in a new query" aria-label="Open in a new query">
                        <LuExternalLink size={12} />
                    </button>
                )}
            </div>
            <Sql sql={sql} />
        </div>
    );
}

function Parametros({ ficha, filtrar }) {
    const [filtro, setFiltro] = useState('');
    useEffect(() => { setFiltro(''); }, [ficha.nombre]);
    const f = filtro.trim().toLowerCase();
    const pasa = (p) => !f || p.nombre.toLowerCase().includes(f) || (p.descripcion || '').toLowerCase().includes(f);
    const clave = ficha.parametros.clave.filter(pasa);
    const otros = ficha.parametros.otros.filter(pasa);
    const conClave = ficha.parametros.clave.length > 0;
    // La etiqueta sólo separa: sin «otros», no hay nada que separar.
    const conEtiquetas = conClave && ficha.parametros.otros.length > 0;
    return (
        <div className="fnd-seccion">
            {filtrar && (
                <label className="fnd-filtro">
                    <LuSearch size={12} />
                    <input value={filtro} onChange={e => setFiltro(e.target.value)} placeholder={`Filter ${ficha.parametros.total} parameters…`} spellCheck={false} />
                </label>
            )}
            {conClave && (
                <>
                    {conEtiquetas && <div className="fnd-etiqueta"><span>The ones you will use</span><span>{clave.length}</span></div>}
                    <table className="fnd-tabla"><tbody>
                        {clave.map(p => (
                            <tr key={p.nombre}>
                                <td><span className="fnd-param">{p.nombre}</span>{p.tipo && <span className="fnd-tipo">{p.tipo}</span>}</td>
                                <td className="fnd-desc">
                                    {p.descripcion}
                                    {p.porDefecto && <span className="fnd-defecto">default <code>{p.porDefecto}</code></span>}
                                </td>
                            </tr>
                        ))}
                    </tbody></table>
                </>
            )}
            {otros.length > 0 && (
                <>
                    {conEtiquetas && <div className="fnd-etiqueta"><span>All the others</span><span>{otros.length}</span></div>}
                    <div className="fnd-lista">
                        {otros.map((p, i) => (
                            <div key={`${p.nombre}-${i}`} className="fnd-fila"><span className="fnd-param">{p.nombre}</span><span className="fnd-tipo-fila">{p.tipo}</span></div>
                        ))}
                    </div>
                </>
            )}
            {f && !clave.length && !otros.length && <Vacio compacto titulo={<>No parameter matches “{filtro}”</>} />}
        </div>
    );
}

function Valores({ ficha }) {
    return ficha.valores.map(v => (
        <div key={v.etiqueta} className="fnd-seccion">
            <div className="fnd-etiqueta"><span>{v.etiqueta}</span></div>
            <div className="fnd-fichas">{v.valores.map(x => <code key={x} className="fnd-ficha">{x}</code>)}</div>
        </div>
    ));
}

function Ejemplos({ ficha, copiar, copiado, onAbrirConsulta, titulo = true }) {
    if (ficha.ejemplos.length) {
        return (
            <div className="fnd-seccion">
                {titulo && <div className="fnd-etiqueta"><span>{ficha.ejemplos.length === 1 ? 'Example' : 'Examples'}</span></div>}
                {ficha.ejemplos.map((e, i) => (
                    <Ejemplo key={i} titulo={e.titulo} sql={e.sql} copiar={copiar} copiado={copiado} clave={`ej${i}`} onAbrirConsulta={onAbrirConsulta} />
                ))}
            </div>
        );
    }
    // Sin ejemplo: una plantilla por su tipo, dicha como tal.
    return (
        <div className="fnd-seccion">
            <div className="fnd-etiqueta"><span>How to use it</span><span className="fnd-nota">Template from its type</span></div>
            <Ejemplo titulo={ficha.plantilla.titulo} sql={ficha.plantilla.sql} copiar={copiar} copiado={copiado} clave="plantilla" onAbrirConsulta={onAbrirConsulta} />
        </div>
    );
}

function Detalles({ ficha, onElegir }) {
    return (
        <>
            {ficha.texto && <div className="fnd-texto"><ReactMarkdown remarkPlugins={[remarkGfm]}>{ficha.texto}</ReactMarkdown></div>}
            {ficha.parecidas.length > 0 && (
                <div className="fnd-seccion">
                    <div className="fnd-etiqueta"><span>Similar</span></div>
                    <div className="fnd-fichas">
                        {ficha.parecidas.map(f => (
                            <button key={f.function_name} type="button" className="fnd-ficha fnd-ficha--boton" onClick={() => onElegir(f)} title={f.description || f.function_name}>{f.function_name}</button>
                        ))}
                    </div>
                </div>
            )}
        </>
    );
}

export default function DetalleDeFuncion({ fn, todas, onCerrar, onElegir, onAbrirConsulta, maximizado, onMaximizar }) {
    const ficha = useMemo(() => fichaDeFuncion(fn, todas), [fn, todas]);
    const raizRef = useRef(null);
    const [copiado, setCopiado] = useState('');
    const [pestana, setPestana] = useState(() => leer(CLAVE_PESTANA, 'ejemplos'));

    // El alto (fracción del panel) se recuerda; se arrastra desde el asa.
    useEffect(() => {
        const v = parseFloat(leer(CLAVE_ALTO, '0.75'));
        raizRef.current?.style.setProperty('--fnd-alto', `${Math.round((Number.isFinite(v) ? v : 0.75) * 100)}%`);
    }, []);
    const arrastrar = (ev) => {
        const raiz = raizRef.current;
        const cuerpo = raiz?.parentElement;
        if (!raiz || !cuerpo) return;
        ev.preventDefault();
        const caja = cuerpo.getBoundingClientRect();
        let fraccion = null;
        const mover = (e) => {
            fraccion = Math.min(0.95, Math.max(0.2, (caja.bottom - e.clientY) / caja.height));
            raiz.style.setProperty('--fnd-alto', `${Math.round(fraccion * 100)}%`);
            raiz.classList.add('fnd--fijo');
        };
        const soltar = () => {
            window.removeEventListener('pointermove', mover);
            window.removeEventListener('pointerup', soltar);
            if (fraccion != null) guardar(CLAVE_ALTO, fraccion.toFixed(2));
        };
        window.addEventListener('pointermove', mover);
        window.addEventListener('pointerup', soltar);
    };

    const copiar = async (texto, clave) => {
        try {
            await navigator.clipboard.writeText(texto);
            setCopiado(clave);
            setTimeout(() => setCopiado(c => (c === clave ? '' : c)), 1500);
        } catch { /* sin portapapeles */ }
    };

    if (!ficha) return null;
    const rica = ficha.forma === 'rica';
    const pestanas = rica ? [
        { id: 'ejemplos', nombre: 'Examples', n: ficha.ejemplos.length || null },
        ficha.parametros.total > 0 && { id: 'parametros', nombre: 'Parameters', n: ficha.parametros.total },
        (ficha.texto || ficha.parecidas.length > 0) && { id: 'detalles', nombre: 'Details' },
    ].filter(Boolean) : [];
    const activa = pestanas.some(p => p.id === pestana) ? pestana : pestanas[0]?.id;
    const elegirPestana = (id) => { setPestana(id); guardar(CLAVE_PESTANA, id); };

    return (
        <div
            ref={raizRef}
            className={`fnd fnd--${ficha.forma}${maximizado ? ' fnd--max' : ''}`}
            onKeyDown={(e) => {
                if (e.key !== 'Escape') return;
                e.stopPropagation();
                if (maximizado) onMaximizar(false); else onCerrar();
            }}
        >
            {!maximizado && <div className="fnd-asa" onPointerDown={arrastrar} title="Drag to resize" aria-hidden="true" />}
            <div className="fnd-cab">
                <div className="fnd-fila1">
                    <span className="fnd-nombre">{ficha.nombre}</span>
                    {ficha.tipo && <span className="fnref-badge">{TIPO[ficha.tipo] || ficha.tipo}</span>}
                    {ficha.categoria && <span className="fnref-badge fnref-badge--cat">{ficha.categoria}</span>}
                    <div className="fnd-acciones">
                        {rica && (
                            <button type="button" className="fnd-icono" onClick={() => onMaximizar(!maximizado)} title={maximizado ? 'Restore (Esc)' : 'Maximize'} aria-label={maximizado ? 'Restore' : 'Maximize'}>
                                {maximizado ? <LuMinimize2 size={14} /> : <LuMaximize2 size={14} />}
                            </button>
                        )}
                        <button type="button" className="fnd-icono" onClick={onCerrar} title="Close (Esc)" aria-label="Close"><LuX size={14} /></button>
                    </div>
                </div>
                {ficha.resumen && <div className="fnd-resumen"><ReactMarkdown remarkPlugins={[remarkGfm]}>{ficha.resumen}</ReactMarkdown></div>}
                <button
                    type="button"
                    className={`fnd-llamada${copiado === 'llamada' ? ' fnd-llamada--copiada' : ''}`}
                    onClick={() => copiar(ficha.llamada, 'llamada')}
                    title={`Copy ${ficha.llamada}`}
                >
                    <span className="fnd-llamada-firma"><span className="fnd-sql-f">{ficha.firma.nombre}</span>(<span className="fnd-llamada-args">{ficha.firma.args}</span>)</span>
                    {ficha.devuelve && <span className="fnd-llamada-devuelve">→ {ficha.devuelve}</span>}
                    {copiado === 'llamada' ? <LuCheck size={14} className="fnd-llamada-icono" /> : <LuCopy size={14} className="fnd-llamada-icono" />}
                </button>
                {rica && (
                    <div className="fnd-pestanas seg seg--fill" role="tablist" aria-label={`${ficha.nombre} details`}>
                        {pestanas.map(p => (
                            <button key={p.id} type="button" role="tab" aria-selected={activa === p.id}
                                className={`seg-item${activa === p.id ? ' seg-item--active' : ''}`} onClick={() => elegirPestana(p.id)}>
                                {p.nombre}{p.n != null && <span className="fnd-pestana-n">{p.n}</span>}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="fnd-cuerpo">
                {rica ? (
                    <>
                        {activa === 'ejemplos' && <Ejemplos ficha={ficha} copiar={copiar} copiado={copiado} onAbrirConsulta={onAbrirConsulta} titulo={false} />}
                        {activa === 'parametros' && <><Parametros ficha={ficha} filtrar={ficha.parametros.total > 8} /><Valores ficha={ficha} /></>}
                        {activa === 'detalles' && <Detalles ficha={ficha} onElegir={onElegir} />}
                    </>
                ) : (
                    <>
                        {ficha.parametros.total > 0 && <Parametros ficha={ficha} filtrar={ficha.parametros.total > 8} />}
                        <Valores ficha={ficha} />
                        <Ejemplos ficha={ficha} copiar={copiar} copiado={copiado} onAbrirConsulta={onAbrirConsulta} />
                        <Detalles ficha={ficha} onElegir={onElegir} />
                    </>
                )}
            </div>
        </div>
    );
}
