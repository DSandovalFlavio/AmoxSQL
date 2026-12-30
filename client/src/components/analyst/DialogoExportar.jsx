import { useEffect, useMemo, useState } from 'react';
import { LuShare2 } from 'react-icons/lu';
import Dialogo from '../base/Dialogo';
import { Cargando, Fallo } from '../base/Estados';
import { useToast } from '../ToastProvider';
import { emitir } from '../../eventos.js';
import { textoAmoxvis, coloresDe } from '../DataVisualizer/vega/figura';
import { deStoryFlow } from '../DataVisualizer/vega/deStoryFlow';
import { guardarExportados, prepararExportacion, verRespuesta } from './api';
import { aDeck, aNotebook, aSql, aWord, FILAS_DE_INFORME } from './exportar.js';
import { FILAS_DE_GRAFICO, graficoDe } from './grafico.js';
import { FORMATOS } from './formatos';
import { paraExportar } from './inmersion.js';
import { nombreDeOrigen } from './modelo';

const enBase64 = (blob) => new Promise((ok, mal) => {
    const l = new FileReader();
    l.onload = () => ok(String(l.result).split(',')[1]);
    l.onerror = () => mal(l.error);
    l.readAsDataURL(blob);
});

/**
 * Llevarse la sesión (Dec-104): se eligen las respuestas y el formato, y AmoxSQL escribe el
 * archivo en el proyecto a partir de los pasos. Lo que se ve a la derecha es lo que se escribe.
 * `planas`: cada respuesta con todos sus pasos. `datos`: lo que ya se sabe de cada una.
 */
export default function Exportar({ sesion, planas, datos, formato: inicial, onCerrar, onAbrir }) {
    const toast = useToast();
    const { respuestas } = sesion;
    // Una que no se puede calcular no se exporta: saldría un archivo que falla.
    const impide = (r) => { const d = datos[r.id]; return !planas[r.id].origen || d?.fallo ? 'It cannot be calculated now' : d?.aMedias ? (d.aMedias.roto ? 'It has a step to fix' : 'It has a step to finish') : null; };
    const [formato, setFormato] = useState(inicial);
    const [fuera, setFuera] = useState(() => {
        // Un archivo abierto y sin tocar no contesta nada: no va, si hay otras que sí.
        const conAlgo = respuestas.filter(r => planas[r.id].pasos.length || r.vista === 'chart');
        return new Set(conAlgo.length ? respuestas.filter(r => !conAlgo.includes(r)).map(r => r.id) : []);
    });
    const van = respuestas.filter(r => !fuera.has(r.id) && !impide(r));
    const [guardando, setGuardando] = useState(false);
    const [p, setP] = useState({ clave: null });

    const titulo = formato === 'sql' && van.length === 1 ? van[0].titulo : sesion.titulo;
    const ids = van.map(r => r.id).join('|');
    const clave = `${formato}|${titulo}|${ids}`;
    useEffect(() => {
        if (!ids) return undefined;
        let vivo = true;
        prepararExportacion({ titulo, formato, ids: ids.split('|'), respuestas: respuestas.map(r => ({ id: r.id, titulo: r.titulo, origen: planas[r.id].origen, pasos: planas[r.id].pasos, de: planas[r.id].de?.id ?? null })) })
            .then((d) => { if (vivo) setP({ clave, ...d }); }, (error) => { if (vivo) setP({ clave, error }); });
        return () => { vivo = false; };
    }, [clave, ids, titulo, formato, respuestas, planas]);
    const listo = p.clave === clave && !p.error;

    /** Las del servidor, con lo que es de la ventana: de dónde salen y su gráfico, si se puede dibujar. */
    const dichos = useMemo(() => (listo ? paraExportar(sesion, p.respuestas.filter(x => !x.falta).map(x => x.id), datos) : {}), [listo, p, sesion, datos]);
    const completas = useMemo(() => (listo ? p.respuestas.filter(x => !x.falta).map((x) => {
        const r = respuestas.find(y => y.id === x.id);
        const d = datos[x.id];
        const g = r.vista === 'chart' && d?.columnas ? graficoDe(r.grafico, d) : null;
        return { ...x, ...dichos[x.id], origen: planas[x.id].origen, grafico: g && !g.falta ? g.config : null };
    }) : []), [listo, p, respuestas, planas, datos, dichos]);

    const { ext } = FORMATOS.find(f => f.id === formato);
    const destino = !listo ? '' : formato === 'sql' && completas.length > 1 ? `${p.base}/` : `${p.base}${ext}`;
    const vista = useMemo(() => {
        if (!completas.length) return '';
        if (formato === 'notebook') return aNotebook({ titulo, respuestas: completas }).texto;
        if (formato === 'sql') return aSql({ base: p.base, respuestas: completas }).map(a => (completas.length > 1 ? `── ${a.ruta}\n\n${a.texto}` : a.texto)).join('\n');
        return null;
    }, [completas, formato, titulo, p]);

    const exportar = async () => {
        setGuardando(true);
        try {
            let archivos;
            if (formato === 'notebook') {
                const { texto, estado } = aNotebook({ titulo, respuestas: completas });
                archivos = [{ ruta: destino, texto }, ...(estado ? [{ ruta: `${destino}.state.json`, texto: JSON.stringify(estado, null, 2) }] : [])];
            } else if (formato === 'sql') archivos = aSql({ base: p.base, respuestas: completas });
            else {
                // Las filas se piden ahora: en pantalla puede estar otra página, o el resultado tras un paso.
                const conDatos = [];
                for (const x of completas) {
                    const { origen, pasos } = planas[x.id];
                    const d = await verRespuesta({ origen, pasos, cuantas: x.grafico ? FILAS_DE_GRAFICO : FILAS_DE_INFORME });
                    const g = x.grafico ? graficoDe(respuestas.find(r => r.id === x.id).grafico, d) : null;
                    conDatos.push({ ...x, datos: d, grafico: g && !g.falta ? g.config : null });
                }
                if (formato === 'deck') {
                    const { texto, graficos } = aDeck({ titulo, respuestas: conDatos, graficos: p.graficos, escribirGrafico: textoAmoxvis });
                    archivos = [...graficos, { ruta: destino, texto }];
                } else {
                    const [{ generateWordReport }, { pngDeFigura }] = await Promise.all([import('../../utils/generateWordReport'), import('../DataVisualizer/vega/imagen')]);
                    for (const x of conDatos) if (x.grafico) {
                        const colores = coloresDe(x.grafico);
                        x.figura = await pngDeFigura(deStoryFlow(x.grafico, { filas: x.datos.filas, colores }), x.datos.filas, { c: x.grafico, colores });
                    }
                    const { celdas, resultados } = aWord({ respuestas: conDatos });
                    const blob = await generateWordReport(celdas, resultados, true, '', { titulo, devolver: true });
                    archivos = [{ ruta: destino, base64: await enBase64(blob) }];
                }
            }
            await guardarExportados(archivos);
            emitir('amox_files_changed');
            const abrir = onAbrir(formato === 'sql' ? archivos[0].ruta : destino);
            toast.success(`Saved ${formato === 'sql' && archivos.length > 1 ? `${archivos.length} files in “${p.base}”` : `“${destino}”`} in the project`, abrir ? { action: { label: formato === 'word' ? 'Open' : 'Open in Studio', onClick: abrir } } : undefined);
            onCerrar();
        } catch (e) {
            toast.error(e.message);
            setGuardando(false);
            setP({ clave: null });      // el nombre ya no está libre: se busca otro
        }
    };

    const n = completas.length;
    return (
        <Dialogo onCerrar={onCerrar} relleno={false} ancho="min(960px, calc(100vw - 48px))" alto="min(640px, calc(100vh - 48px))" etiquetadoPor="an-exp-titulo" className="an-exp">
            <div className="ww-header">
                <div className="ww-header-icon"><LuShare2 size={20} /></div>
                <div className="ww-header-text">
                    <h2 className="ww-title" id="an-exp-titulo">Export session</h2>
                    <p className="ww-subtitle">Choose the answers worth keeping. AmoxSQL writes the file from your steps, without using AI.</p>
                </div>
            </div>
            <div className="an-exp-cuerpo">
                <div className="an-exp-lista" role="group" aria-label="Answers to export">
                    {respuestas.map((r) => {
                        const mal = impide(r);
                        const k = planas[r.id].pasos.length;
                        return (
                            <label key={r.id} className={`an-exp-resp${mal ? ' an-exp-resp--no' : ''}`}>
                                <input type="checkbox" checked={!mal && !fuera.has(r.id)} disabled={!!mal} onChange={() => setFuera((f) => { const x = new Set(f); if (!x.delete(r.id)) x.add(r.id); return x; })} />
                                <span><b>{r.titulo}</b><small>{mal || `${r.vista === 'chart' ? 'Chart' : 'Table'} · ${k ? `${k} ${k === 1 ? 'step' : 'steps'}` : 'no steps'}`}</small></span>
                            </label>
                        );
                    })}
                </div>
                <div className="an-exp-vista">
                    <div className="seg seg--fill" role="tablist" aria-label="Format">
                        {FORMATOS.map(f => <button key={f.id} type="button" role="tab" aria-selected={formato === f.id} className={`seg-item${formato === f.id ? ' seg-item--active' : ''}`} onClick={() => setFormato(f.id)}><f.Icono size={14} /> {f.nombre}</button>)}
                    </div>
                    <p className="an-exp-dice">{FORMATOS.find(f => f.id === formato).dice}</p>
                    <div className="an-exp-previa" tabIndex={0} role="region" aria-label="What it writes">
                        {!van.length ? <p className="ddp-vacio">Choose at least one answer.</p>
                            : p.clave === clave && p.error ? <Fallo titulo="The file could not be prepared" detalle={p.error.message} onReintentar={() => setP({ clave: null })} />
                                : !listo ? <Cargando />
                                    : vista !== null ? <pre className="an-codigo">{vista}</pre>
                                        : (
                                            <ol className="an-exp-partes">
                                                {formato === 'deck' && <li><b>{titulo}</b><small>Cover</small></li>}
                                                {completas.map(x => <li key={x.id}><b>{x.titulo}</b><small>{x.grafico ? 'Chart' : `Table, its first ${formato === 'deck' ? 10 : FILAS_DE_INFORME} rows`} · {x.todas.length ? `${x.todas.length} ${x.todas.length === 1 ? 'step' : 'steps'} ${formato === 'deck' ? 'in the speaker notes' : 'explained below'}` : `from ${nombreDeOrigen(x.origen)}`}</small></li>)}
                                            </ol>
                                        )}
                    </div>
                </div>
            </div>
            <div className="an-exp-pie">
                <span className="an-exp-destino">{n > 0 && destino && <>In the project: <b>{destino}</b></>}</span>
                <button type="button" className="btn-secundario" onClick={onCerrar}>Cancel</button>
                <button type="button" className="btn-primario" disabled={!n || guardando} onClick={exportar}>{guardando ? 'Exporting…' : `Export ${n} ${n === 1 ? 'answer' : 'answers'}`}</button>
            </div>
        </Dialogo>
    );
}
