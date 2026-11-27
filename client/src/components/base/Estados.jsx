/**
 * Los tres estados de un sitio que espera datos (sistema de diseño S3,
 * docs/dev/guia_sistema_de_diseno.md §3): mientras llegan, cuando no hay
 * nada y cuando algo falló. Antes cada panel resolvía los suyos: 25 textos
 * de carga, 13 clases de giro, 73 diseños de vacío y un error pintado `red`.
 *
 * - <Cargando texto="Loading the schema…" />   en el sitio de lo que llega.
 *   `enLinea` para dentro de una fila o un botón.
 * - <Vacio icono={LuInbox} titulo="No snippets yet" texto="…" accion={…} />
 *   qué falta y, si se puede, el botón para resolverlo.
 * - <Fallo titulo="The folder isn't there anymore" detalle={error}
 *          onReintentar={cargar} />   qué pasó, el detalle plegado y qué hacer.
 */
import { LuLoaderCircle, LuTriangleAlert, LuRotateCw } from 'react-icons/lu';

export function Cargando({ texto = 'Loading…', enLinea = false, className = '' }) {
    const Etiqueta = enLinea ? 'span' : 'div';
    return (
        <Etiqueta className={`estado-cargando${enLinea ? ' estado-cargando--en-linea' : ''}${className ? ` ${className}` : ''}`} role="status" aria-live="polite">
            <LuLoaderCircle size={enLinea ? 12 : 14} className="girando" aria-hidden="true" />
            <span>{texto}</span>
        </Etiqueta>
    );
}

export function Vacio({ icono: Icono = null, titulo, texto = null, accion = null, compacto = false, className = '' }) {
    return (
        <div className={`estado-vacio${compacto ? ' estado-vacio--compacto' : ''}${className ? ` ${className}` : ''}`}>
            {Icono && <Icono size={compacto ? 16 : 20} className="estado-vacio-icono" aria-hidden="true" />}
            {titulo && <div className="estado-vacio-titulo">{titulo}</div>}
            {texto && <div className="estado-vacio-texto">{texto}</div>}
            {accion && <div className="estado-vacio-accion">{accion}</div>}
        </div>
    );
}

export function Fallo({ titulo, detalle = null, onReintentar = null, textoReintentar = 'Retry', accion = null, className = '' }) {
    const textoDetalle = detalle == null ? null : (detalle instanceof Error ? detalle.message : String(detalle));
    // Un detalle corto se lee entero; uno largo (una traza) se pliega.
    const corto = textoDetalle && textoDetalle.length <= 140 && !textoDetalle.includes('\n');
    return (
        <div className={`estado-fallo${className ? ` ${className}` : ''}`} role="alert">
            <div className="estado-fallo-cab">
                <LuTriangleAlert size={14} aria-hidden="true" />
                <span className="estado-fallo-titulo">{titulo}</span>
            </div>
            {corto && <div className="estado-fallo-detalle">{textoDetalle}</div>}
            {textoDetalle && !corto && (
                <details className="estado-fallo-mas">
                    <summary>Details</summary>
                    <pre>{textoDetalle}</pre>
                </details>
            )}
            {(onReintentar || accion) && (
                <div className="estado-fallo-acciones">
                    {onReintentar && (
                        <button type="button" className="btn-secundario btn--peq" onClick={onReintentar}>
                            <LuRotateCw size={12} /> {textoReintentar}
                        </button>
                    )}
                    {accion}
                </div>
            )}
        </div>
    );
}
