import { memo, useMemo } from 'react';
import { LuChartColumn, LuListEnd, LuSigma } from 'react-icons/lu';
import FiguraVega from '../DataVisualizer/vega/FiguraVega';
import { deStoryFlow } from '../DataVisualizer/vega/deStoryFlow';
import { coloresDe } from '../DataVisualizer/vega/figura';
import { Vacio } from '../base/Estados';
import { elegir, FILAS_DE_GRAFICO, MAX_GRUPOS } from './grafico.js';
import { columnasDe, nuevoPaso } from './clics';

const FALTA = {
    numero: ['Nothing to measure yet', 'A chart needs a column with numbers and another to compare them by.'],
    grupos: ['One row does not make a chart', 'A chart needs a few groups and a number: for example, sales by region.'],
    filas: ['Summarize first to draw a chart', `A chart needs a few groups and a number: for example, sales by region. This result has more than ${FILAS_DE_GRAFICO} rows.`],
};

/**
 * El gráfico de una respuesta, dibujado como en Story Flow, con los cuatro mandos que hacen
 * falta para leerlo. Lo demás se hace en Story Flow. `g`: lo que da `grafico.graficoDe`.
 */
function Grafico({ g, datos, activa, onElegir, onPaso }) {
    const { config } = g;
    const clave = JSON.stringify(config ?? null);
    const colores = useMemo(() => coloresDe({}), []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const spec = useMemo(() => (config ? deStoryFlow(config, { filas: datos.filas, colores }) : null), [clave, datos.filas, colores]);
    const poner = (cambio) => onElegir(elegir(config, cambio));

    if (g.falta && g.falta !== 'muchos') {
        const [titulo, texto] = FALTA[g.falta];
        return <Vacio icono={LuChartColumn} titulo={titulo} texto={texto} accion={activa && g.falta === 'filas' ? <button type="button" className="btn-secundario btn--peq" onClick={() => onPaso(nuevoPaso('group_aggregate', columnasDe(datos)))}><LuSigma size={12} /> Summarize</button> : null} />;
    }
    return (
        <>
            {activa && (
                <div className="an-mandos" role="group" aria-label="Chart settings">
                    <Mando nombre="Chart" valor={config.chartType} opciones={g.opciones.tipos.map(t => [t.id, t.nombre])} onCambiar={(v) => poner({ chartType: v })} />
                    <Mando nombre={config.chartType === 'donut' ? 'Slices' : 'Across'} valor={config.xAxisKey} opciones={g.opciones.x} onCambiar={(v) => poner({ xAxisKey: v })} />
                    <Mando nombre="Values" valor={config.yAxisKeys[0]} opciones={g.opciones.y} onCambiar={(v) => poner({ yAxisKeys: [v] })} />
                    {(g.opciones.partir.length > 0 || config.splitByKey) && <Mando nombre="Color by" valor={config.splitByKey} opciones={[['', 'Nothing'], ...g.opciones.partir]} onCambiar={(v) => poner({ splitByKey: v })} />}
                </div>
            )}
            {g.falta === 'muchos' ? (
                <Vacio icono={LuChartColumn} titulo={`${g.n} different values of ${g.x} are too many to draw`} texto={`Up to ${MAX_GRUPOS} can be read. Keep the first rows, or choose another column.`}
                    accion={activa ? <button type="button" className="btn-secundario btn--peq" onClick={() => onPaso({ tipo: 'first_rows', config: { count: 20 } })}><LuListEnd size={12} /> Keep the first 20 rows</button> : null} />
            ) : (
                <div className={`ai-chart-area an-figura${activa ? ' an-figura--act' : ''}`} role="img" aria-label={`${config.yAxisKeys.join(', ')} by ${config.xAxisKey}`}>
                    <FiguraVega spec={spec} filas={datos.filas} c={config} colores={colores} fuente="Manrope, Inter, system-ui, sans-serif" />
                </div>
            )}
        </>
    );
}

function Mando({ nombre, valor, opciones, onCambiar }) {
    return (
        <label className="an-mando"><span>{nombre}</span>
            <select value={valor} onChange={(e) => onCambiar(e.target.value)}>
                {opciones.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{t}</option>; })}
            </select>
        </label>
    );
}

export default memo(Grafico);
