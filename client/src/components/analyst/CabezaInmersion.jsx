import { useEffect, useState } from 'react';
import { LuCircleCheck, LuCloudOff, LuEye, LuRotateCw, LuSparkles, LuTriangleAlert } from 'react-icons/lu';
import { Cargando } from '../base/Estados';
import { loQueSeEnvio, PROVEEDORES } from './ia.js';
import { ESTADO_DE_PUNTO } from './inmersion.js';

/** Lo que hace ahora, con los segundos: una consulta larga no parece parada. */
function Trabajando({ texto }) {
    const [seg, setSeg] = useState(0);
    useEffect(() => { const t = setInterval(() => setSeg(x => x + 1), 1000); return () => clearInterval(t); }, []);
    return <p className="ddr-trabajando"><Cargando enLinea texto={texto} />{seg >= 2 && <span className="ddr-trabajando-t">{seg} s</span>}</p>;
}

/**
 * La cabeza de un Deep Dive en la columna de lectura: la pregunta y, cuando existe, lo que contesta.
 * Debajo van sus hallazgos, que son respuestas como las demás.
 * `marcha`: { punto, explicando } mientras corre aquí. `alDia`: los resultados son los que leyó la IA.
 */
export default function CabezaInmersion({ d, ia, marcha, error, alDia, onSeguir, onExplicar }) {
    const hechos = d.puntos.filter(p => p.estado === 'hecho').length;
    const fuera = d.puntos.filter(p => ['sin_respuesta', 'fallo'].includes(p.estado));
    const quedan = d.puntos.some(p => p.estado === 'pendiente');
    const conIA = ia?.estado === 'si' && !marcha;
    const quien = PROVEEDORES[ia?.proveedor] || 'The AI';
    const puedeVer = ia?.tope === 'filas';
    return (
        <article className="ddr-ep an-inm" id={`inm-${d.id}`}>
            <h2 className="ddr-pregunta">{d.pregunta}</h2>
            {marcha && <Trabajando key={marcha.explicando ? 'fin' : marcha.punto} texto={marcha.explicando ? 'Reading the results…' : `Part ${marcha.punto + 1} of ${d.puntos.length}: ${d.puntos[marcha.punto].texto}`} />}
            {d.informe && (
                <div className="ddr-respuesta">
                    <span className="ddr-respuesta-et"><LuSparkles size={14} /> Answer</span>
                    <p className="an-inm-texto">{d.informe.texto}</p>
                    {d.informe.falta && <p className="an-inm-falta">{d.informe.falta}</p>}
                    <div className="ddr-confianza">
                        <span className={`ddr-chip${fuera.length ? ' ddr-chip--aviso' : ''}`}>{fuera.length ? <LuTriangleAlert size={12} /> : <LuCircleCheck size={12} />}{`${hechos} of ${d.puntos.length} parts answered`}</span>
                        {d.informe.sinComprobar?.length > 0 && <span className="ddr-chip ddr-chip--aviso"><LuTriangleAlert size={12} />{`Not found in the results: ${d.informe.sinComprobar.join(', ')}`}</span>}
                        {!alDia && <span className="ddr-chip ddr-chip--aviso"><LuTriangleAlert size={12} />The results changed after this was written</span>}
                    </div>
                    <p className="an-inm-envio">{`Written by the AI from the results below. ${loQueSeEnvio(d.informe.enviado, 'the results')}`}</p>
                    {!alDia && conIA && hechos > 0 && <button type="button" className="ddr-enlace an-ella-ver" onClick={onExplicar}><LuRotateCw size={12} /> Read them again</button>}
                </div>
            )}
            {!marcha && quedan && (
                <div className="ddr-corte">
                    <LuCloudOff size={14} />
                    <span><b>Stopped here. </b>{error ? `${error.message} ` : ''}{hechos ? 'Everything below is kept.' : ''}</span>
                    {conIA && <button type="button" className="btn-secundario btn--peq" onClick={onSeguir}>Continue</button>}
                </div>
            )}
            {!marcha && !quedan && !d.informe && (
                <div className="ddr-corte">
                    {hechos ? <LuEye size={14} /> : <LuCloudOff size={14} />}
                    {!hechos ? <span><b>No findings. </b>None of its parts could be answered with these data.</span>
                        : error ? <span><b>The findings are ready. </b>{error.message}</span>
                            : <span><b>The findings are ready. </b>{puedeVer ? `The AI has not seen their numbers. If you let it, up to 50 rows of each one are sent to ${quien} and it explains them.` : `The AI cannot see their numbers: the AI policy of ${ia?.workspace || 'this workspace'} does not allow it.`}</span>}
                    {hechos > 0 && conIA && puedeVer && <button type="button" className="btn-secundario btn--peq" onClick={onExplicar}>{error ? 'Try again' : 'Explain them'}</button>}
                </div>
            )}
            {fuera.length > 0 && !marcha && (
                <ul className="an-inm-fuera">
                    {fuera.map(p => <li key={p.texto}><b>{p.texto}</b> {p.motivo || ESTADO_DE_PUNTO[p.estado]}</li>)}
                </ul>
            )}
            {hechos > 0 && <div className="ddr-camino">What it found</div>}
        </article>
    );
}
