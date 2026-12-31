import { useEffect, useState } from 'react';
import { LuCheck, LuCloud, LuCpu, LuEye, LuKeyRound, LuSparkles, LuTable, LuType } from 'react-icons/lu';
import Dialogo from '../base/Dialogo';
import { emitir } from '../../eventos.js';
import { guardarIA, modelosDe } from './api';
import { NIVELES, PROVEEDORES } from './ia.js';

const ICONO = { esquema: LuType, muestras: LuTable, filas: LuEye };
const ORDEN = NIVELES.map(n => n.id);
const EN_LA_NUBE = ['anthropic', 'gemini', 'minimax'];
const OTRO = '\u0000otro';

function Opcion({ si, Icono, nombre, nota, disabled, onElegir }) {
    return (
        <button type="button" role="radio" aria-checked={si} disabled={disabled} className={`wsx-opcion${si ? ' wsx-opcion--on' : ''}`} onClick={onElegir}>
            <Icono size={16} className="wsx-opcion-icono" />
            <span className="wsx-opcion-texto"><b>{nombre}</b><small>{nota}</small></span>
            <span className="wsx-radio">{si && <LuCheck size={12} />}</span>
        </button>
    );
}

/**
 * Dónde corre la IA y qué ve (Dec-103). Se abre la primera vez que alguien quiere preguntar, y
 * desde la caja cuando quiera cambiarlo. Si el workspace tiene una política, lo que no deja no
 * se puede elegir.
 */
export default function DialogoIA({ ia, onCerrar, onListo }) {
    const [local, setLocal] = useState(ia.soloLocal || (ia.estado === 'si' && ia.local));
    const [nube, setNube] = useState(EN_LA_NUBE.includes(ia.proveedor) ? ia.proveedor : EN_LA_NUBE[0]);
    const proveedor = local ? 'ollama' : nube;
    const [elegido, setElegido] = useState({ [ia.proveedor]: ia.modelo });      // cada proveedor recuerda el suyo
    const [ve, setVe] = useState(ORDEN.indexOf(ia.ve) > ORDEN.indexOf(ia.tope) ? ia.tope : ia.ve);
    const [lista, setLista] = useState({ de: null });
    const [aMano, setAMano] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        let vivo = true;
        const pedir = () => modelosDe(proveedor).then((d) => { if (vivo) setLista({ de: proveedor, ...d }); }, () => { if (vivo) setLista({ de: proveedor, modelos: [], listo: false }); });
        pedir();
        // Vuelve de Settings con su clave puesta.
        window.addEventListener('amox_settings_updated', pedir);
        return () => { vivo = false; window.removeEventListener('amox_settings_updated', pedir); };
    }, [proveedor]);

    const cargada = lista.de === proveedor ? lista : null;
    const modelo = elegido[proveedor] || cargada?.modelos[0]?.id || '';
    const suelto = aMano || (cargada && (!cargada.modelos.length || (modelo && !cargada.modelos.some(m => m.id === modelo))));
    const ponerModelo = (m) => setElegido(e => ({ ...e, [proveedor]: m }));

    const guardar = async (cambios) => {
        setError(null);
        try { onListo(await guardarIA(cambios)); } catch (e) { setError(e.message); }
    };
    return (
        <Dialogo onCerrar={onCerrar} ancho="560px" altoMaximo="calc(100vh - 48px)" etiqueta="Set up AI for Analyst" className="an-ia">
            <div className="ww-header">
                <div className="ww-header-icon"><LuSparkles size={20} /></div>
                <div className="ww-header-text"><h2 className="ww-title">Set up AI for Analyst</h2><p className="ww-subtitle">Every calculation stays on this computer. You choose where the AI runs and what it can see.</p></div>
            </div>
            <div className="wsx-opciones" role="radiogroup" aria-label="Where the AI runs">
                <Opcion si={!local} Icono={LuCloud} nombre="Cloud model" nota={ia.soloLocal ? `The AI policy of ${ia.workspace || 'this workspace'} only allows local models.` : 'With your own key. The best answers on any computer.'} disabled={ia.soloLocal} onElegir={() => { setLocal(false); setAMano(false); }} />
                <Opcion si={local} Icono={LuCpu} nombre="On this computer" nota="With Ollama. Nothing is sent; speed and quality depend on this computer." onElegir={() => { setLocal(true); setAMano(false); }} />
            </div>
            <div className="an-form an-ia-modelo">
                <div className={local ? undefined : 'an-dos'}>
                    {!local && <label className="an-campo"><span>Provider</span><select value={nube} onChange={(e) => { setNube(e.target.value); setAMano(false); }}>{EN_LA_NUBE.map(p => <option key={p} value={p}>{PROVEEDORES[p]}</option>)}</select></label>}
                    <label className="an-campo"><span>Model</span>
                        {suelto ? <input type="text" value={elegido[proveedor] ?? ''} placeholder="Name of the model" onChange={(e) => ponerModelo(e.target.value)} />
                            : <select value={cargada ? modelo : ''} disabled={!cargada} onChange={(e) => { if (e.target.value === OTRO) { setAMano(true); ponerModelo(''); } else ponerModelo(e.target.value); }}>
                                {cargada ? <>{cargada.modelos.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}<option value={OTRO}>Another model…</option></> : <option value="">Reading the list…</option>}
                            </select>}
                    </label>
                </div>
                {cargada && !cargada.listo && (
                    <p className="an-nota an-ia-clave"><LuKeyRound size={14} /><span>{local ? 'Ollama has no models here, or it is not running. ' : `There is no ${PROVEEDORES[proveedor]} key yet. `}<button type="button" className="ddr-enlace" onClick={() => emitir('amox_abrir_ajustes', 'ai')}>Open Settings › AI</button></span></p>
                )}
            </div>
            {!local && (
                <>
                    <div className="etiqueta-seccion an-ia-etiqueta" id="an-ia-ve">What the cloud model can see</div>
                    <div className="wsx-opciones" role="radiogroup" aria-labelledby="an-ia-ve">
                        {NIVELES.map((n, i) => {
                            const no = i > ORDEN.indexOf(ia.tope);
                            return <Opcion key={n.id} si={ve === n.id} Icono={ICONO[n.id]} nombre={n.nombre} nota={no ? `Not allowed by the AI policy of ${ia.workspace || 'this workspace'}.` : n.nota} disabled={no} onElegir={() => setVe(n.id)} />;
                        })}
                    </div>
                </>
            )}
            {error && <p className="an-nota an-nota--error" role="alert"><span>{error}</span></p>}
            <div className="an-ia-pie">
                <button type="button" className="btn-texto" onClick={() => guardar({ estado: 'no' })}>{ia.estado === 'si' ? 'Turn AI off' : 'Continue without AI'}</button>
                <button type="button" className="btn-primario" disabled={!modelo.trim()} onClick={() => guardar({ estado: 'si', proveedor, modelo, ...(local ? {} : { ve }) })}>{ia.estado === 'si' ? 'Save' : 'Continue'}</button>
            </div>
        </Dialogo>
    );
}
