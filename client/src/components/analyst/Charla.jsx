import { useEffect, useRef } from 'react';
import { LuMessagesSquare, LuX } from 'react-icons/lu';
import { Vacio } from '../base/Estados';
import { ESTADOS, loQueSeEnvio } from './ia.js';

/** Lo que se preguntó en la sesión, qué fue de ello y qué se envió. Una propuesta se puede volver a ver. */
export default function Charla({ charla, respuestas, onVer, onCerrar }) {
    // Se abre por lo último, y lo nuevo se ve al llegar.
    const fin = useRef(null);
    useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }); }, [charla.length]);
    return (
        <aside className="ddp" aria-label="Conversation">
            <div className="ddp-cab">
                <LuMessagesSquare size={14} />
                <div className="ddp-titulo"><b>Conversation</b><span>What you asked in this session</span></div>
                <button type="button" className="ddp-cerrar" onClick={onCerrar} title="Close"><LuX size={14} /></button>
            </div>
            <div className="ddp-cuerpo">
                {!charla.length ? <Vacio icono={LuMessagesSquare} titulo="No questions yet" texto="What you ask, and what the AI proposed, stays here." /> : (
                    <ol className="an-charla">
                        {charla.map(m => (
                            <li key={m.id}>
                                <p className="an-yo">{m.pregunta}</p>
                                <div className="an-ella">
                                    {m.titulo && <b>{m.titulo}</b>}
                                    <p>{m.nota || m.texto || m.motivo || (m.archivos ? `It asked for ${m.archivos.join(', ')}` : '')}</p>
                                    {m.puntos && <ol className="an-plan">{m.puntos.map(p => <li key={p}>{p}</li>)}</ol>}
                                    <small>{[m.tipo === 'plan' && m.estado === 'aplicada' ? 'Started' : ESTADOS[m.estado], loQueSeEnvio(m.enviado)].filter(Boolean).join(' · ')}</small>
                                    {['pasos', 'plan'].includes(m.tipo) && !['pendiente', 'dicha'].includes(m.estado) && respuestas.some(r => r.id === m.sobre) && <button type="button" className="ddr-enlace an-ella-ver" onClick={() => onVer(m)}>{m.tipo === 'plan' ? 'See this plan again' : 'See this proposal again'}</button>}
                                </div>
                            </li>
                        ))}
                        <li ref={fin} aria-hidden="true" />
                    </ol>
                )}
            </div>
        </aside>
    );
}
