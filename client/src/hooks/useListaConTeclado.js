/**
 * Una lista o un árbol que se recorre con el teclado (sistema de diseño S7,
 * docs/dev/guia_sistema_de_diseno.md §7). Antes las filas del explorador, del
 * árbol de Data, de Git o de las conversaciones sólo se pulsaban con el ratón:
 * Tab no llegaba y las flechas no hacían nada.
 *
 *   const ref = useRef(null);
 *   useListaConTeclado(ref, { items: '.file-item', etiqueta: 'Files' });
 *   <ul ref={ref}>…<li className="file-item" aria-expanded={…}>…</li>…</ul>
 *
 * - **Una parada de Tab** para toda la lista (tabindex itinerante): Tab entra en
 *   la fila de antes (o la activa) y sale de la lista.
 * - ↑ ↓ Inicio Fin se mueven; una letra salta a la siguiente fila que empieza
 *   así; Enter o Espacio la abren (su clic).
 * - En un árbol, → abre lo que está cerrado (`aria-expanded="false"`) o baja a su
 *   primer hijo, ← cierra lo abierto o llama a `onIzquierda` (subir de carpeta).
 *   Con `horizontal` (pestañas), ← → se mueven.
 * - Shift+F10 o la tecla de menú abren su menú contextual; F2 → `onRenombrar`,
 *   Supr → `onBorrar`.
 * - Si la lista se vuelve a pintar (abrir una carpeta) el foco sigue dentro.
 */
import { useEffect, useRef } from 'react';

export function useListaConTeclado(ref, {
    items,
    rol = 'treeitem',
    rolContenedor = 'tree',
    etiqueta = undefined,
    horizontal = false,
    onIzquierda = null,
    onDerecha = null,
    onRenombrar = null,
    onBorrar = null,
    clave = null,       // cambia cuando el contenedor aparece o desaparece (una sección plegable)
} = {}) {
    const cb = useRef({});
    cb.current = { onIzquierda, onDerecha, onRenombrar, onBorrar };

    useEffect(() => {
        const cont = ref.current;
        if (!cont) return undefined;
        cont.setAttribute('role', rolContenedor);
        if (etiqueta) cont.setAttribute('aria-label', etiqueta);
        if (horizontal) cont.setAttribute('aria-orientation', 'horizontal');

        const lista = () => [...cont.querySelectorAll(items)].filter((e) => e.offsetParent !== null);
        let actual = null;
        let tecladoHasta = 0;            // hasta cuándo se considera que el foco lo lleva el teclado
        let busqueda = ''; let busquedaHasta = 0;

        const marcar = (l) => { for (const e of l) e.tabIndex = e === actual ? 0 : -1; };
        const sincronizar = () => {
            const l = lista();
            for (const e of l) if (!e.getAttribute('role')) e.setAttribute('role', rol);
            if (!l.length) return;
            if (!actual || !l.includes(actual)) {
                actual = l.find((e) => /--activ|\bactive\b|--seleccion/.test(e.className) || e.getAttribute('aria-selected') === 'true') || l[0];
            }
            marcar(l);
            // Se pintó de nuevo mientras se usaba el teclado (abrir una carpeta): el foco no se pierde.
            if (Date.now() < tecladoHasta && !cont.contains(document.activeElement)) actual.focus({ preventScroll: true });
        };
        const mover = (el) => {
            if (!el) return;
            actual = el; marcar(lista());
            el.focus({ preventScroll: true });
            el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        };
        sincronizar();
        const obs = new MutationObserver(sincronizar);
        obs.observe(cont, { childList: true, subtree: true });

        const alPulsar = (ev) => {
            if (ev.target.matches('input, textarea, select, [contenteditable="true"]')) return;
            const el = ev.target.closest(items);
            if (!el || !cont.contains(el)) return;
            const l = lista();
            const i = l.indexOf(el);
            const sig = horizontal ? 'ArrowRight' : 'ArrowDown';
            const ant = horizontal ? 'ArrowLeft' : 'ArrowUp';
            tecladoHasta = Date.now() + 1500;
            const hecho = () => { ev.preventDefault(); ev.stopPropagation(); };
            if (ev.key === sig) { hecho(); mover(l[Math.min(i + 1, l.length - 1)]); return; }
            if (ev.key === ant) { hecho(); mover(l[Math.max(i - 1, 0)]); return; }
            if (ev.key === 'Home') { hecho(); mover(l[0]); return; }
            if (ev.key === 'End') { hecho(); mover(l[l.length - 1]); return; }
            if (ev.key === 'Enter' || ev.key === ' ') { hecho(); tecladoHasta = Date.now() + 5000; el.click(); return; }
            if (!horizontal && ev.key === 'ArrowRight') {
                hecho();
                const exp = el.getAttribute('aria-expanded');
                if (exp === 'false') el.click();
                else if (exp === 'true') mover(l[i + 1]);
                else { tecladoHasta = Date.now() + 5000; cb.current.onDerecha?.(el); }
                return;
            }
            if (!horizontal && ev.key === 'ArrowLeft') {
                hecho();
                if (el.getAttribute('aria-expanded') === 'true') el.click();
                else { tecladoHasta = Date.now() + 5000; cb.current.onIzquierda?.(el); }
                return;
            }
            if (ev.key === 'ContextMenu' || (ev.key === 'F10' && ev.shiftKey)) {
                hecho();
                const r = el.getBoundingClientRect();
                el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 24, clientY: r.bottom }));
                return;
            }
            if (ev.key === 'F2' && cb.current.onRenombrar) { hecho(); cb.current.onRenombrar(el); return; }
            if (ev.key === 'Delete' && cb.current.onBorrar) { hecho(); cb.current.onBorrar(el); return; }
            // Escribir salta a la fila que empieza así.
            if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey && /\S/.test(ev.key)) {
                const ahora = Date.now();
                busqueda = (ahora < busquedaHasta ? busqueda : '') + ev.key.toLowerCase();
                busquedaHasta = ahora + 700;
                const orden = [...l.slice(i + (busqueda.length === 1 ? 1 : 0)), ...l.slice(0, i + 1)];
                const hallado = orden.find((e) => e.textContent.trim().toLowerCase().startsWith(busqueda));
                if (hallado) { hecho(); mover(hallado); }
            }
        };
        const alEnfocar = (ev) => {
            const el = ev.target.closest?.(items);
            if (el && cont.contains(el) && el !== actual) { actual = el; marcar(lista()); }
        };
        cont.addEventListener('keydown', alPulsar);
        cont.addEventListener('focusin', alEnfocar);
        return () => {
            obs.disconnect();
            cont.removeEventListener('keydown', alPulsar);
            cont.removeEventListener('focusin', alEnfocar);
        };
    }, [ref, items, rol, rolContenedor, etiqueta, horizontal, clave]);
}
