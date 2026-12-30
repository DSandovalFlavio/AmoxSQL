/**
 * OnboardingHost — mounted once near the app root.
 *
 * Owns ALL tour rendering so any tour can be opened or replayed from anywhere
 * (a feature's first-run, the Command Palette, Settings) regardless of which
 * view is currently mounted. Features call openTour(id); this listens and
 * renders the shared <Tour>, persisting "seen" on close.
 *
 * Tours are queued, not overwritten: if several first-run effects fire at once
 * (e.g. the global welcome plus a panel that mounts), they play one after the
 * other instead of clobbering each other.
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import { Tour } from './Tour';
import { LuX } from 'react-icons/lu';
import { TOURS, OPEN_TOUR_EVENT, OFRECER_TOUR_EVENT, getTour, markTourSeen, hasSeenTour } from './tourRegistry';

export default function OnboardingHost({ sinPista = false }) {
    const [queue, setQueue] = useState([]);     // array of tour ids; queue[0] is active
    const shownThisSession = useRef(new Set());  // avoid re-queuing the same tour repeatedly

    const enqueue = useCallback((id) => {
        if (!getTour(id)) return;
        setQueue((q) => {
            if (shownThisSession.current.has(id) || q.includes(id)) return q;
            shownThisSession.current.add(id);
            return [...q, id];
        });
    }, []);

    useEffect(() => {
        const onOpen = (e) => enqueue(e?.detail?.id);
        window.addEventListener(OPEN_TOUR_EVENT, onOpen);

        // Bridge legacy per-feature replay events (e.g. Settings buttons) so
        // they work globally even when the owning view isn't mounted. A replay
        // is explicit user intent, so clear the session guard to allow re-show.
        const legacyHandlers = TOURS
            .filter((t) => t.legacyReplayEvent)
            .map((t) => {
                const handler = () => { shownThisSession.current.delete(t.id); enqueue(t.id); };
                window.addEventListener(t.legacyReplayEvent, handler);
                return [t.legacyReplayEvent, handler];
            });

        return () => {
            window.removeEventListener(OPEN_TOUR_EVENT, onOpen);
            legacyHandlers.forEach(([evt, handler]) => window.removeEventListener(evt, handler));
        };
    }, [enqueue]);

    const handleClose = useCallback(() => {
        setQueue((q) => {
            if (q[0]) markTourSeen(q[0]);
            return q.slice(1);
        });
    }, []);

    // 6.0 (M4): the offered tour — one at a time, the latest; never while a tour is open.
    const [ofrecido, setOfrecido] = useState(null);
    const ofrecidosEnSesion = useRef(new Set());
    useEffect(() => {
        const alOfrecer = (e) => {
            const id = e?.detail?.id;
            if (!getTour(id) || hasSeenTour(id) || ofrecidosEnSesion.current.has(id)) return;
            ofrecidosEnSesion.current.add(id);
            setOfrecido(id);
        };
        window.addEventListener(OFRECER_TOUR_EVENT, alOfrecer);
        return () => window.removeEventListener(OFRECER_TOUR_EVENT, alOfrecer);
    }, []);

    // La pista se retira sola (6.0, M10 · T18) al pasar a otra pestaña o a los
    // 20 s, sin darla por vista: el tour sigue en Ctrl+K › Tour. Antes la de Data
    // Flow seguía a la vista en un cuaderno, y después de ejecutar el flujo.
    useEffect(() => {
        if (!ofrecido) return undefined;
        let pestana = null;
        const alFoco = (e) => {
            const id = e?.detail?.tabId;
            if (!id) return;
            if (pestana === null) pestana = id;
            else if (id !== pestana) setOfrecido(null);
        };
        const reloj = setTimeout(() => setOfrecido(null), 20000);
        window.addEventListener('amox_foco', alFoco);
        return () => { clearTimeout(reloj); window.removeEventListener('amox_foco', alFoco); };
    }, [ofrecido]);

    const tour = queue[0] ? getTour(queue[0]) : null;
    const pista = !tour && ofrecido ? getTour(ofrecido) : null;
    if (pista && !sinPista) {
        const Icono = pista.brandIcon;
        return (
            <div className="onb-pista" role="status">
                {Icono && <Icono size={14} className="onb-pista__icono" />}
                <span className="onb-pista__texto">{pista.pista || `New to ${pista.brandLabel}?`}</span>
                <button type="button" className="onb-pista__tomar" title={`${pista.steps.length} short steps`} onClick={() => { setOfrecido(null); enqueue(pista.id); }}>
                    Tour
                </button>
                <button type="button" className="onb-pista__cerrar" title="Not now (it stays in Ctrl+K › Tour)"
                    onClick={() => { markTourSeen(pista.id); setOfrecido(null); }}>
                    <LuX size={14} />
                </button>
            </div>
        );
    }
    if (!tour) return null;

    return (
        <Tour
            key={tour.id}
            isOpen
            onClose={handleClose}
            steps={tour.steps}
            brandIcon={tour.brandIcon}
            brandLabel={tour.brandLabel}
            doneLabel={tour.doneLabel}
        />
    );
}
