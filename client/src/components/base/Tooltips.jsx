/**
 * Los tooltips de toda la app (sistema de diseño S6,
 * docs/dev/guia_sistema_de_diseno.md §6). Había 756 `title=`: el tooltip del
 * sistema operativo, que tarda, no sigue el tema y no sale con el teclado. En
 * vez de cambiarlos uno a uno, este componente (montado una vez, en App) toma
 * el `title` del elemento al pasar el ratón o al enfocarlo y lo enseña como un
 * tooltip de la app:
 *
 * - sale a los 400 ms (antes que el del sistema, que así no llega a salir) y
 *   también al llegar con el teclado;
 * - el `title` se aparta mientras se ve y vuelve al irse; si el elemento no
 *   tiene nombre accesible, el texto pasa a `aria-label` para no perderlo;
 * - «Run (Ctrl+Enter)» se enseña con el atajo como tecla;
 * - en la capa `--z-tooltip`, debajo o encima del elemento según quepa.
 *
 * Quedan fuera Monaco (tiene los suyos) y los gráficos (Vega pone los suyos).
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const RETRASO = 400;
const FUERA = '.monaco-editor, .vega-embed, .figura-vega, [data-sin-tooltip]';

function partir(texto) {
    const m = /^(.*?)\s*\(((?:Ctrl|Shift|Alt|Cmd|F\d{1,2}|Esc|Enter|Tab)[^()]*)\)\s*$/.exec(texto);
    return m && m[1] ? { texto: m[1], atajo: m[2] } : { texto, atajo: null };
}

export default function Tooltips() {
    const [tip, setTip] = useState(null);   // { texto, atajo, rect }
    const actual = useRef(null);            // { el, title, puseAria }
    const temporizador = useRef(null);
    const tipRef = useRef(null);
    const [pos, setPos] = useState(null);

    useEffect(() => {
        const devolver = () => {
            clearTimeout(temporizador.current);
            const a = actual.current;
            if (a) {
                if (a.title != null && !a.el.hasAttribute('title')) a.el.setAttribute('title', a.title);
                if (a.puseAria) a.el.removeAttribute('aria-label');
                actual.current = null;
            }
            setTip(null);
        };
        const objetivo = (nodo) => {
            const el = nodo?.closest?.('[title]');
            if (!el || el.closest(FUERA) || el instanceof SVGElement) return null;
            return el;
        };
        const mostrar = (el) => {
            const title = el.getAttribute('title');
            if (!title || !title.trim()) return;
            el.removeAttribute('title');
            let puseAria = false;
            if (!el.hasAttribute('aria-label') && !el.textContent.trim()) { el.setAttribute('aria-label', title); puseAria = true; }
            actual.current = { el, title, puseAria };
            setTip({ ...partir(title), rect: el.getBoundingClientRect() });
        };
        const entrar = (e, inmediato = false) => {
            const el = objetivo(e.target);
            if (!el) return;
            if (actual.current?.el === el) return;
            devolver();
            // Algunos ponen el `title` al entrar (la celda de resultados): se lee al mostrar.
            const titleAhora = el.getAttribute('title');
            if (titleAhora) { el.removeAttribute('title'); actual.current = { el, title: titleAhora, puseAria: false }; }
            temporizador.current = setTimeout(() => {
                const a = actual.current;
                if (a?.el === el) { el.setAttribute('title', a.title); actual.current = null; }
                if (document.contains(el)) mostrar(el);
            }, inmediato ? 0 : RETRASO);
        };
        const salir = (e) => {
            const a = actual.current;
            if (!a) return;
            if (e.relatedTarget && a.el.contains(e.relatedTarget)) return;
            devolver();
        };
        const alEnfocar = (e) => { if (e.target.matches?.(':focus-visible')) entrar(e, false); };
        const alTeclear = (e) => { if (e.key === 'Escape') devolver(); };
        document.addEventListener('pointerover', entrar, true);
        document.addEventListener('pointerout', salir, true);
        document.addEventListener('focusin', alEnfocar, true);
        document.addEventListener('focusout', devolver, true);
        document.addEventListener('pointerdown', devolver, true);
        document.addEventListener('keydown', alTeclear, true);
        window.addEventListener('scroll', devolver, true);
        window.addEventListener('blur', devolver);
        return () => {
            devolver();
            document.removeEventListener('pointerover', entrar, true);
            document.removeEventListener('pointerout', salir, true);
            document.removeEventListener('focusin', alEnfocar, true);
            document.removeEventListener('focusout', devolver, true);
            document.removeEventListener('pointerdown', devolver, true);
            document.removeEventListener('keydown', alTeclear, true);
            window.removeEventListener('scroll', devolver, true);
            window.removeEventListener('blur', devolver);
        };
    }, []);

    // Colocarlo: debajo del elemento, centrado; encima si abajo no cabe; dentro de la ventana.
    useEffect(() => {
        if (!tip || !tipRef.current) { setPos(null); return; }
        const t = tipRef.current.getBoundingClientRect();
        const r = tip.rect;
        const margen = 6;
        let top = r.bottom + margen;
        if (top + t.height > window.innerHeight - 4) top = Math.max(4, r.top - margen - t.height);
        let left = r.left + r.width / 2 - t.width / 2;
        left = Math.max(4, Math.min(left, window.innerWidth - t.width - 4));
        setPos({ top, left });
    }, [tip]);

    if (!tip) return null;
    return createPortal(
        <div
            ref={tipRef}
            className="tooltip"
            role="tooltip"
            style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden', top: 0, left: 0 }}
        >
            <span>{tip.texto}</span>
            {tip.atajo && <kbd>{tip.atajo}</kbd>}
        </div>,
        document.body,
    );
}
