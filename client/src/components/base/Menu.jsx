/**
 * Un menú contextual o desplegable (sistema de diseño S6,
 * docs/dev/guia_sistema_de_diseno.md §6). Antes cada panel montaba el suyo
 * (posición, capa, sombra, cierre) y ninguno se recorría con el teclado.
 *
 *   {menu && (
 *     <Menu x={menu.x} y={menu.y} onCerrar={() => setMenu(null)}>
 *       <div className="menu-item" onClick={…}><LuCopy size={14} /> Copy</div>
 *       <div className="menu-sep" />
 *     </Menu>
 *   )}
 *
 * - Se coloca en (x, y) sin salirse de la ventana, en la capa `--z-menu`.
 * - Se cierra con Escape, al pulsar fuera o con Tab.
 * - ↑ ↓ Inicio Fin recorren sus elementos; Enter o Espacio los activan. Un
 *   elemento es `.menu-item` (o una de las clases viejas, o `role="menuitem"`).
 */
import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useEscape } from '../../hooks/useEscape';

export const ELEMENTOS_DE_MENU = '.menu-item, .context-menu-item, .ctx-menu-item, .column-context-menu-item, .chain-node-menu-item, [role="menuitem"]';

const Menu = forwardRef(function Menu({ x, y, onCerrar, className = '', children, etiqueta = undefined }, refExterno) {
    const ref = useRef(null);
    const [pos, setPos] = useState({ left: x, top: y });
    useEscape(() => onCerrar?.(), !!onCerrar);

    const fijarRef = (nodo) => {
        ref.current = nodo;
        if (typeof refExterno === 'function') refExterno(nodo);
        else if (refExterno) refExterno.current = nodo;
    };

    // Dentro de la ventana: si no cabe a la derecha o abajo, se abre hacia el otro lado.
    useLayoutEffect(() => {
        const m = ref.current;
        if (!m) return;
        const r = m.getBoundingClientRect();
        const margen = 8;
        let left = x;
        let top = y;
        if (left + r.width > window.innerWidth - margen) left = Math.max(margen, x - r.width);
        if (top + r.height > window.innerHeight - margen) top = Math.max(margen, window.innerHeight - margen - r.height);
        setPos({ left, top });
    }, [x, y]);

    // Teclado y pulsar fuera.
    useEffect(() => {
        const m = ref.current;
        if (!m) return undefined;
        const items = () => [...m.querySelectorAll(ELEMENTOS_DE_MENU)].filter((e) => e.offsetParent !== null && !e.hasAttribute('disabled') && e.getAttribute('aria-disabled') !== 'true');
        for (const it of m.querySelectorAll(ELEMENTOS_DE_MENU)) {
            if (!it.hasAttribute('tabindex')) it.setAttribute('tabindex', '-1');
            if (!it.getAttribute('role')) it.setAttribute('role', 'menuitem');
        }
        items()[0]?.focus({ preventScroll: true });
        const alPulsar = (e) => {
            const lista = items();
            if (!lista.length) return;
            const i = lista.indexOf(document.activeElement);
            if (e.key === 'ArrowDown') { e.preventDefault(); lista[(i + 1) % lista.length].focus(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); lista[(i - 1 + lista.length) % lista.length].focus(); }
            else if (e.key === 'Home') { e.preventDefault(); lista[0].focus(); }
            else if (e.key === 'End') { e.preventDefault(); lista[lista.length - 1].focus(); }
            else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) { e.preventDefault(); lista[i].click(); }
            else if (e.key === 'Tab') { onCerrar?.(); }
        };
        const fuera = (e) => { if (!m.contains(e.target)) onCerrar?.(); };
        m.addEventListener('keydown', alPulsar);
        document.addEventListener('mousedown', fuera, true);
        return () => {
            m.removeEventListener('keydown', alPulsar);
            document.removeEventListener('mousedown', fuera, true);
        };
    }, [onCerrar]);

    return (
        <div
            ref={fijarRef}
            className={`menu${className ? ` ${className}` : ''}`}
            role="menu"
            aria-label={etiqueta}
            style={{ left: pos.left, top: pos.top }}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
        >
            {children}
        </div>
    );
});

export default Menu;
