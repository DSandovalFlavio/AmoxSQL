/**
 * Un diálogo (sistema de diseño S6, docs/dev/guia_sistema_de_diseno.md §6).
 * Antes había 23 montados a mano: cada uno su velo, su capa, su panel, y
 * ninguno retenía el foco (con uno abierto, Tab seguía por lo de detrás).
 *
 *   <Dialogo onCerrar={cerrar} cerrarAlPulsarFuera ancho="440px" etiqueta="Export data">
 *     …
 *   </Dialogo>
 *
 * - El velo en su capa (`--z-dialogo`, o `--z-dialogo-encima` con `encima`).
 * - El foco entra al abrir (el primer control, o el panel), no sale con Tab ni
 *   Shift+Tab, y vuelve a donde estaba al cerrar.
 * - Escape cierra (`useEscape`: sólo el de encima) si hay `onCerrar`.
 * - `relleno` (por defecto): panel con 24 de relleno y desplazamiento; sin él,
 *   el panel es una columna que llena `ancho` × `alto` (cabecera, cuerpo, pie
 *   propios del diálogo).
 * - `como="form"` + `onSubmit` cuando el panel es un formulario.
 */
import { useEffect, useRef } from 'react';
import { useEscape } from '../../hooks/useEscape';

const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

export default function Dialogo({
    children,
    onCerrar = null,
    cerrarAlPulsarFuera = false,
    encima = false,
    relleno = true,
    ancho = null,
    alto = null,
    altoMaximo = null,
    etiqueta = null,
    etiquetadoPor = null,
    como = 'div',
    onSubmit = undefined,
    className = '',
    claseVelo = '',
}) {
    const panelRef = useRef(null);
    useEscape(() => onCerrar?.(), !!onCerrar);

    // El foco: entra, no se escapa, y vuelve al cerrar.
    useEffect(() => {
        const antes = document.activeElement;
        const panel = panelRef.current;
        if (panel && !panel.contains(document.activeElement)) {
            const primero = panel.querySelector('[autofocus]') || panel.querySelector(ENFOCABLES);
            (primero || panel).focus({ preventScroll: true });
        }
        const alTab = (e) => {
            if (e.key !== 'Tab' || !panelRef.current) return;
            const todos = [...panelRef.current.querySelectorAll(ENFOCABLES)].filter((x) => x.offsetParent !== null || x === document.activeElement);
            if (!todos.length) { e.preventDefault(); return; }
            const primero = todos[0];
            const ultimo = todos[todos.length - 1];
            if (!panelRef.current.contains(document.activeElement)) { e.preventDefault(); primero.focus(); return; }
            if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
        };
        document.addEventListener('keydown', alTab, true);
        return () => {
            document.removeEventListener('keydown', alTab, true);
            if (antes && typeof antes.focus === 'function' && document.contains(antes)) antes.focus({ preventScroll: true });
        };
    }, []);

    const Panel = como;
    const medidas = {};
    if (ancho) medidas.width = ancho;
    if (alto) medidas.height = alto;
    if (altoMaximo) medidas.maxHeight = altoMaximo;

    return (
        <div
            className={`dialogo-velo${encima ? ' dialogo-velo--encima' : ''}${claseVelo ? ` ${claseVelo}` : ''}`}
            onMouseDown={cerrarAlPulsarFuera && onCerrar ? (e) => { if (e.target === e.currentTarget) onCerrar(); } : undefined}
        >
            <Panel
                ref={panelRef}
                className={`dialogo-panel${relleno ? ' dialogo-panel--relleno' : ' dialogo-panel--columna'}${className ? ` ${className}` : ''}`}
                role="dialog"
                aria-modal="true"
                aria-label={etiquetadoPor ? undefined : (etiqueta || undefined)}
                aria-labelledby={etiquetadoPor || undefined}
                tabIndex={-1}
                onSubmit={onSubmit}
                style={medidas}
            >
                {children}
            </Panel>
        </div>
    );
}
