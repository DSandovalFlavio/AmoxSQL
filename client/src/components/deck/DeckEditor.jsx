/**
 * DeckEditor — Report Flow Studio (.amoxdeck) editor.
 *
 * The `.amoxdeck` markdown is only the STORAGE format — the user edits through
 * a visual interface and never touches the raw file, exactly like Story Flow
 * builds a chart visually and saves `.amoxvis` JSON underneath.
 *
 * Views:
 *   - Design (default): edits ONE active slide at a time. Prose is click-to-
 *     edit; the chart is a live slot; the side panel's Layouts/Charts act on
 *     the ACTIVE slide (picking a chart replaces this slide's chart — it is
 *     never appended to the end of the file).
 *   - Review: all slides rendered read-only (revisión + the DOM source for
 *     image-mode PowerPoint export). Se llamaba «Present», y el nombre estaba
 *     ocupando el de la cosa que de verdad presenta: ahora presentar es
 *     `DeckShow`, un overlay a pantalla completa con el teclado por mando.
 *     La clave guardada en localStorage sigue siendo `present` para no
 *     invalidar la preferencia de quien ya la tuviera.
 *   - Source: the raw markdown in Monaco, for power users.
 *
 * Shell: a toolbar + a two-column body — an in-tab side panel
 * (Slides/Layouts/Charts, collapsible) beside the active view. The panel lives
 * INSIDE this tab (not the app's global activity bar), mirroring Data Flow's
 * node palette and Story Flow's control sidebar.
 *
 * "Refresh all" re-runs every chart's query against the deck's current
 * variables; "Export to PowerPoint" builds native, editable charts where a
 * mapping exists (image fallback needs Present view mounted).
 */
import { useState, useRef, useCallback, useMemo, useEffect, useLayoutEffect } from 'react';
import Editor from '@monaco-editor/react';
import {
    LuPencilLine, LuPresentation, LuRefreshCw, LuSave, LuChevronDown,
    LuMonitorPlay, LuLoaderCircle, LuLayoutTemplate, LuCode, LuPlay, LuSparkles,
    LuWandSparkles, LuHeading, LuNotebookPen, LuCopyPlus } from 'react-icons/lu';
import { registerMonaco, MONACO_THEME_NAME } from '../../monacoTheme.js';
import { parseDeck, serializeDeck, setFrontMatterKeys } from '../../utils/deckParser';
import { buildSlideSnippet, buildSlideRaw, splitSlideContent } from '../../utils/deckTemplates';
import DeckSidePanel from './DeckSidePanel';
import SlideDesigner from './SlideDesigner';
import SlidePreview from './SlidePreview';
import DeckShow from './DeckShow';
import DeckInspector from './DeckInspector';
import { useHistorial, esAtajoDeHistorial } from '../../hooks/useHistorial';
import DeckSlideRaw from './DeckSlideRaw';
import { fijarProveedorDeFoco, fijarAplicador } from '../../utils/memoriaDePestana';
import { suscribirPropuestas } from '../ai/propuestasEnEditor.js';
import {
    estructuraDeDeck, ubicarLamina, aplicarALaminas, laminaPropuesta, cambiosDeLamina, describirLamina, esDeLamina,
} from '../ai/archivos/deck.js';
import AntesYPropuesta from '../ai/revision/AntesYPropuesta.jsx';
import { useToast } from '../ToastProvider';
import { slideTitle } from '../../utils/deckTemplates';
import '../MarkdownEditor.css';
import './deck.css';
import { emitir } from '../../eventos.js';

// Por debajo de este ancho del editor, el esquema de láminas empieza plegado.
const ANCHO_HOLGADO = 1100;

// El lienzo no es configurable: 16:9 y nada más. Cada reparto del contrato
// visual (docs/dev/sistema_deck.html) está calculado sobre 1600 x 900, y
// sostener un segundo formato obligaría a duplicar todas esas reglas. El
// front-matter puede seguir trayendo `aspect` de decks antiguos; se ignora.
const SLIDE_ASPECT = '16 / 9';
const VALID_VIEWS = ['design', 'present', 'source'];

const DeckEditor = ({
    content,
    onChange,
    onSave,
    onRequestSaveAs,
    theme,
    editorSettings,
    onToggleAi,
    showAiSidebar,
    isActive,
    onOpenFile,
    tabId = null,
    filePath = null,
}) => {
    const toast = useToast();
    const [viewMode, setViewMode] = useState(() => {
        const saved = localStorage.getItem('amoxsql-deck-view-mode');
        return VALID_VIEWS.includes(saved) ? saved : 'design';
    });
    // 'layouts' desaparecio del panel izquierdo al mudarse al inspector, pero
    // sigue guardado en quien lo tuviera elegido: cae al esquema.
    const [activePanel, setActivePanel] = useState(() => {
        const guardado = localStorage.getItem('amoxsql-deck-panel');
        return ['slides', 'charts', 'images'].includes(guardado) ? guardado : 'slides';
    });
    const [sidePanelCollapsed, setSidePanelCollapsed] = useState(() => localStorage.getItem('amoxsql-deck-panel-collapsed') === '1');
    // Con poco ancho la lámina se quedaba en 537×301 px (6.0, M10 · T7): entre el
    // esquema y el inspector, la columna central no pasaba de ~540 px. Si nunca
    // se eligió (no hay nada guardado) y el editor mide menos de ANCHO_HOLGADO,
    // el esquema empieza plegado; plegarlo o desplegarlo a mano se recuerda como
    // siempre. Se mide antes de pintar para que la lámina no salte.
    const estudioRef = useRef(null);
    useLayoutEffect(() => {
        if (localStorage.getItem('amoxsql-deck-panel-collapsed') !== null) return;
        const ancho = estudioRef.current?.getBoundingClientRect().width || 0;
        if (ancho > 0 && ancho < ANCHO_HOLGADO) setSidePanelCollapsed(true);
    }, []);
    const [activeSlideIndex, setActiveSlideIndex] = useState(0);
    const [refreshToken, setRefreshToken] = useState(0);
    // Marca de refresco para las láminas SIN figura: las que la tienen usan la
    // hora real en que se ejecutó su consulta, que es más honesta.
    const [refreshedAt, setRefreshedAt] = useState(() => Date.now());
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [showSaveMenu, setShowSaveMenu] = useState(false);
    const [showPptxMenu, setShowPptxMenu] = useState(false);
    // Desde qué lámina arranca la presentación; `null` es "no se está
    // presentando". Un número y no un booleano porque «desde la actual» y
    // «desde el principio» son la misma acción con distinto punto de partida.
    const [presentandoDesde, setPresentandoDesde] = useState(null);
    const [showPresentMenu, setShowPresentMenu] = useState(false);
    // La seleccion de region vive AQUI y no en el diseñador: el inspector es
    // una columna hermana del lienzo, no un hijo suyo, y los dos tienen que
    // estar mirando lo mismo.
    const [selRegionId, setSelRegionId] = useState(null);
    const [inspectorColapsado, setInspectorColapsado] = useState(() => localStorage.getItem('amoxsql-deck-inspector-colapsado') === '1');
    // La procedencia la reporta la figura al terminar; el inspector la enseña.
    const [procedenciaActiva, setProcedenciaActiva] = useState(null);
    // El crudo de la lamina activa, al lado del lienzo. La vista Source del
    // archivo entero se queda como estaba: son dos cosas distintas y la queja
    // era tener que buscar una lamina entre 260 lineas.
    const [crudoAbierto, setCrudoAbierto] = useState(false);
    const [isExportingPptx, setIsExportingPptx] = useState(false);
    const saveMenuRef = useRef(null);
    const pptxMenuRef = useRef(null);
    const presentMenuRef = useRef(null);
    const presentRef = useRef(null);
    const editorRef = useRef(null);
    const slideCardRefs = useRef(new Map());

    const deck = useMemo(() => parseDeck(content || ''), [content]);
    const aspectRatio = SLIDE_ASPECT;

    // Toda escritura del Studio pasa por `escribir`, que es lo que da el
    // deshacer. La vista Source NO: Monaco tiene el suyo por pulsación y dos
    // historiales encima del mismo documento se pelean.
    const historial = useHistorial(content, onChange);
    const escribir = historial.escribir;

    // El antetítulo de una lámina: el suyo si lo declara —incluso vacío, que
    // significa "aquí no"— y si no, el hilo del deck.
    const seccionDelDeck = deck.frontMatter?.section || '';
    const antetituloDe = useCallback(
        (slide) => ((slide?.eyebrow === null || slide?.eyebrow === undefined) ? seccionDelDeck : slide.eyebrow),
        [seccionDelDeck],
    );

    // Un deck escrito antes de fijar el lienzo puede traer `aspect`. Se ignora,
    // pero se dice una vez para que nadie crea que la clave sigue haciendo algo.
    const aspectDeclarado = deck.frontMatter?.aspect;
    useEffect(() => {
        if (aspectDeclarado && aspectDeclarado !== '16:9') {
            console.warn(`Report Flow: "aspect: ${aspectDeclarado}" is ignored — slides are always 16:9.`);
        }
    }, [aspectDeclarado]);

    // Keep the active slide index within bounds as slides are added/removed.
    useEffect(() => {
        if (activeSlideIndex > deck.slides.length - 1) {
            setActiveSlideIndex(Math.max(0, deck.slides.length - 1));
        }
    }, [deck.slides.length, activeSlideIndex]);

    // Los tres menús de la barra se cierran al pinchar fuera. Los `ref` ya
    // estaban puestos desde el primer día pero nadie los leía: un menú abierto
    // se quedaba abierto hasta volver a pulsar su propio chevron.
    useEffect(() => {
        if (!showSaveMenu && !showPptxMenu && !showPresentMenu) return undefined;
        const fuera = (e) => {
            if (!saveMenuRef.current?.contains(e.target)) setShowSaveMenu(false);
            if (!pptxMenuRef.current?.contains(e.target)) setShowPptxMenu(false);
            if (!presentMenuRef.current?.contains(e.target)) setShowPresentMenu(false);
        };
        document.addEventListener('mousedown', fuera);
        return () => document.removeEventListener('mousedown', fuera);
    }, [showSaveMenu, showPptxMenu, showPresentMenu]);

    const switchView = (mode) => {
        setViewMode(mode);
        localStorage.setItem('amoxsql-deck-view-mode', mode);
    };
    const changePanel = (key) => {
        setActivePanel(key);
        localStorage.setItem('amoxsql-deck-panel', key);
    };
    const toggleSidePanel = () => {
        setSidePanelCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem('amoxsql-deck-panel-collapsed', next ? '1' : '0');
            return next;
        });
    };

    const handleRefreshAll = useCallback(() => {
        setIsRefreshing(true);
        setRefreshedAt(Date.now());
        setRefreshToken((t) => t + 1);
        setTimeout(() => setIsRefreshing(false), 600);
    }, []);

    const handleExportPptx = useCallback(async (chartMode) => {
        if (isExportingPptx) return;
        setShowPptxMenu(false);
        setIsExportingPptx(true);
        try {
            const { generatePptxReport } = await import('../../utils/generatePptxReport');
            const slideCardEls = new Map();
            presentRef.current?.querySelectorAll('[data-slide-id]').forEach((el) => {
                slideCardEls.set(el.getAttribute('data-slide-id'), el);
            });
            await generatePptxReport(deck, { chartMode, slideCardEls });
        } catch (err) {
            console.error('PowerPoint export failed:', err);
        } finally {
            setIsExportingPptx(false);
        }
    }, [deck, isExportingPptx]);

    // ─── Whole-deck writes (everything routes through onChange) ───

    const appendSlide = useCallback((layout) => {
        const snippet = buildSlideSnippet(layout);
        const trimmed = (content || '').replace(/\s*$/, '');
        const next = trimmed.length > 0 ? `${trimmed}\n\n---\n\n${snippet}\n` : `${snippet}\n`;
        escribir(next);
        // Focus the new slide (it becomes the last one).
        setActiveSlideIndex(deck.slides.length);
    }, [content, escribir, deck.slides.length]);

    /** Patch one slide (prose / layout / chartSrc / notes) and re-serialize losslessly. */
    const updateSlideAt = useCallback((index, patch) => {
        const slide = deck.slides[index];
        if (!slide) {
            // No slide to patch (e.g. empty deck) — seed one carrying the patch.
            const layout = patch.layout || 'content';
            const raw = buildSlideRaw({ layout, prose: patch.prose || '', chartSrc: patch.chartSrc || null, notes: patch.notes || '' });
            escribir(serializeDeck(deck.frontMatterText, [{ raw }]));
            setActiveSlideIndex(0);
            return;
        }
        const current = splitSlideContent(slide.markdown);
        const raw = buildSlideRaw({
            layout: patch.layout !== undefined ? patch.layout : slide.layout,
            eyebrow: patch.eyebrow !== undefined ? patch.eyebrow : slide.eyebrow,
            footer: patch.footer !== undefined ? patch.footer : slide.footer,
            tone: patch.tone !== undefined ? patch.tone : slide.tone,
            prose: patch.prose !== undefined ? patch.prose : current.prose,
            charts: patch.charts !== undefined ? patch.charts : current.charts,
            chartSrc: patch.chartSrc !== undefined ? patch.chartSrc : current.chartSrc,
            notes: patch.notes !== undefined ? patch.notes : current.notes,
        });
        const nextSlides = deck.slides.map((s, i) => (i === index ? { ...s, raw } : s));
        escribir(serializeDeck(deck.frontMatterText, nextSlides));
    }, [deck, escribir]);

    const handleEditProse = useCallback((prose) => updateSlideAt(activeSlideIndex, { prose }), [updateSlideAt, activeSlideIndex]);
    const handleEditNotes = useCallback((notes) => updateSlideAt(activeSlideIndex, { notes }), [updateSlideAt, activeSlideIndex]);
    const handleApplyLayout = useCallback((layout) => updateSlideAt(activeSlideIndex, { layout }), [updateSlideAt, activeSlideIndex]);
    const handleRemoveChart = useCallback(() => updateSlideAt(activeSlideIndex, { charts: [] }), [updateSlideAt, activeSlideIndex]);
    const handleSetTone = useCallback((tone) => updateSlideAt(activeSlideIndex, { tone }), [updateSlideAt, activeSlideIndex]);
    /**
     * Escribe en la cabecera del archivo. Pasa por `setFrontMatterKeys` y no
     * por un volcado de YAML: lo que no se toca tiene que volver byte a byte,
     * comentarios y orden incluidos. Ver la nota de esa funcion.
     */
    const handleSetFrontMatter = useCallback((cambios) => {
        escribir(serializeDeck(setFrontMatterKeys(deck.frontMatterText, cambios), deck.slides));
    }, [deck, escribir]);
    const handleSetFooter = useCallback((footer) => updateSlideAt(activeSlideIndex, { footer }), [updateSlideAt, activeSlideIndex]);
    const alternarInspector = useCallback(() => {
        setInspectorColapsado((prev) => {
            const next = !prev;
            localStorage.setItem('amoxsql-deck-inspector-colapsado', next ? '1' : '0');
            return next;
        });
    }, []);

    /** Quita UNA figura de una lámina que tiene varias. */
    const handleRemoveChartAt = useCallback((i) => {
        const slide = deck.slides[activeSlideIndex];
        if (!slide) return;
        const { charts } = splitSlideContent(slide.markdown);
        updateSlideAt(activeSlideIndex, { charts: charts.filter((_, k) => k !== i) });
    }, [deck.slides, activeSlideIndex, updateSlideAt]);

    const handleInsertChart = useCallback((src) => {
        // Set/replace the chart on the ACTIVE slide (never append to the file).
        // A plain 'content' slide gains a chart slot by promoting it to
        // content-chart so the chart has somewhere to render.
        const slide = deck.slides[activeSlideIndex];
        // En una lámina de varias figuras la nueva se AÑADE; en las demás
        // reemplaza, que es lo que se espera de un hueco único.
        const varias = slide && (slide.layout === 'chart-grid' || slide.layout === 'compare');
        if (varias) {
            const { charts } = splitSlideContent(slide.markdown);
            const tope = slide.layout === 'compare' ? 2 : 4;
            updateSlideAt(activeSlideIndex, { charts: [...charts, { src }].slice(0, tope) });
            return;
        }
        const patch = { charts: [{ src }] };
        if (slide && slide.layout === 'content') patch.layout = 'finding';
        updateSlideAt(activeSlideIndex, patch);
    }, [deck.slides, activeSlideIndex, updateSlideAt]);

    // Fase 5 — el slide como lienzo: append an image reference to the active
    // slide's prose (project-root-relative path, same convention as chart
    // references — see ImagesPanel). Never replaces existing prose; a slide
    // can carry more than one image, unlike the single chart slot.
    const handleInsertImage = useCallback((path) => {
        const slide = deck.slides[activeSlideIndex];
        const current = slide ? splitSlideContent(slide.markdown) : { prose: '' };
        const sep = current.prose.trim() ? '\n\n' : '';
        updateSlideAt(activeSlideIndex, { prose: `${current.prose}${sep}![](${path})` });
    }, [deck.slides, activeSlideIndex, updateSlideAt]);

    const handleAddSlide = useCallback(() => appendSlide('content'), [appendSlide]);

    const handleNavigateSlide = useCallback((slide) => {
        const idx = deck.slides.findIndex((s) => s.id === slide.id);
        if (idx < 0) return;
        setActiveSlideIndex(idx);
        if (viewMode === 'present') {
            slideCardRefs.current.get(slide.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (viewMode === 'source' && editorRef.current) {
            editorRef.current.revealLineInCenter(slide.startLine);
            editorRef.current.setPosition({ lineNumber: slide.startLine, column: 1 });
            editorRef.current.focus();
        }
    }, [deck.slides, viewMode]);

    const handleMoveSlide = useCallback((index, direction) => {
        const target = index + direction;
        if (target < 0 || target >= deck.slides.length) return;
        const next = [...deck.slides];
        [next[index], next[target]] = [next[target], next[index]];
        escribir(serializeDeck(deck.frontMatterText, next));
        setActiveSlideIndex(target);
    }, [deck, escribir]);

    /** Duplicar: la copia entra justo detras y queda activa. */
    const handleDuplicateSlide = useCallback((index) => {
        const slide = deck.slides[index];
        if (!slide) return;
        const next = [...deck.slides];
        next.splice(index + 1, 0, { raw: slide.raw });
        escribir(serializeDeck(deck.frontMatterText, next));
        setActiveSlideIndex(index + 1);
    }, [deck, escribir]);

    /** El crudo de UNA lamina, sustituido en su sitio. */
    const handleEditRaw = useCallback((raw) => {
        const next = deck.slides.map((s, i) => (i === activeSlideIndex ? { ...s, raw } : s));
        escribir(serializeDeck(deck.frontMatterText, next));
    }, [deck, escribir, activeSlideIndex]);

    const handleDeleteSlide = useCallback((index) => {
        const next = deck.slides.filter((_, i) => i !== index);
        escribir(serializeDeck(deck.frontMatterText, next));
    }, [deck, escribir]);

    const goToSlide = useCallback((idx) => {
        setActiveSlideIndex(Math.max(0, Math.min(idx, deck.slides.length - 1)));
    }, [deck.slides.length]);

    const requestAddChart = useCallback(() => { changePanel('charts'); setSidePanelCollapsed(false); }, []);

    // ── El Assistant en el deck (plan del Assistant, E4) ────────────────────
    // Lo último de cada cosa, para que el Assistant lo lea al enviar sin que el
    // Studio se repinte por ello.
    const alDia = useRef({});
    alDia.current = { deck, activeSlideIndex, content, escribir };

    // El foco: la lámina activa (por su número, el mismo que ve el modelo) y el
    // deck lámina por lámina. Los gráficos los resume el servidor (R3).
    useEffect(() => fijarProveedorDeFoco(tabId, () => {
        const { deck: d, activeSlideIndex: i } = alDia.current;
        return {
            lamina: d.slides[i] ? { n: i + 1 } : null,
            deck: estructuraDeDeck(d),
        };
    }), [tabId]);

    /** Una pregunta sobre la lámina activa, al panel. */
    const asistir = useCallback((accion) => {
        emitir('amox_asistir', { accion, tabId });
    }, [tabId]);

    // Aceptar: con el historial del Studio (Ctrl+Z lo deshace), cambiando solo esa lámina.
    const [revision, setRevision] = useState(null);   // { id, vista: 'antes' | 'propuesta' }
    useEffect(() => fijarAplicador(tabId, (resultado) => {
        const { content: texto, escribir: escribirAhora } = alDia.current;
        const r = aplicarALaminas(texto, resultado);
        if (r.error) return { error: r.error };
        escribirAhora(r.texto);
        setActiveSlideIndex(r.donde.indice);
        setRevision(null);
        toast.info(`Applied: ${describirLamina(resultado, r.donde)}. Ctrl+Z undoes it.`);
        return { ok: true };
    }), [tabId, toast]);

    // Las propuestas pendientes de este deck, y cómo aceptarlas o rechazarlas.
    const [propuestas, setPropuestas] = useState({ propuestas: [], acciones: null });
    useEffect(() => (filePath ? suscribirPropuestas(filePath, (p) => setPropuestas({
        propuestas: (p.propuestas || []).filter(tc => esDeLamina(tc.result)),
        acciones: p.acciones,
    })) : undefined), [filePath]);

    // Dónde cae hoy cada una: un cambio, en su lámina; una lámina nueva, en su hueco.
    const ubicadas = useMemo(() => propuestas.propuestas
        .map(tc => ({ tc, donde: ubicarLamina(deck.slides, tc.result) }))
        .filter(x => x.donde), [propuestas.propuestas, deck.slides]);
    const marcadas = useMemo(() => new Set(ubicadas.filter(x => !x.donde.insertar).map(x => x.donde.indice)), [ubicadas]);
    const fantasmas = useMemo(() => ubicadas.filter(x => x.donde.insertar).map(x => {
        const l = laminaPropuesta(content, x.tc.result);
        return { id: x.tc.toolCallId, indice: x.donde.indice, titulo: l ? slideTitle(l.markdown) : 'New slide', layout: l?.layout || 'content' };
    }), [ubicadas, content]);

    // La que se revisa: la elegida (Review, un fantasma) o la del cambio de la lámina activa.
    const enRevision = useMemo(() => {
        // Solo mientras se está en su lámina (o en la de antes, si es una nueva).
        const suya = (x) => (x.donde.insertar ? Math.max(0, x.donde.indice - 1) : x.donde.indice) === activeSlideIndex;
        const elegida = revision && ubicadas.find(x => x.tc.toolCallId === revision.id && suya(x));
        if (elegida) return { ...elegida, vista: revision.vista };
        const aqui = ubicadas.find(x => !x.donde.insertar && x.donde.indice === activeSlideIndex);
        return aqui ? { ...aqui, vista: 'antes' } : null;
    }, [revision, ubicadas, activeSlideIndex]);

    const revisar = useCallback((id) => {
        const x = ubicadas.find(u => u.tc.toolCallId === id);
        if (!x) return;
        switchView('design');
        setActiveSlideIndex(x.donde.insertar ? Math.max(0, x.donde.indice - 1) : x.donde.indice);
        setRevision({ id, vista: 'propuesta' });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ubicadas]);
    const revisarRef = useRef(revisar);
    revisarRef.current = revisar;
    useEffect(() => {
        const alRevisar = (e) => revisarRef.current(e.detail?.toolCallId);
        window.addEventListener('amox_revisar_propuesta', alRevisar);
        return () => window.removeEventListener('amox_revisar_propuesta', alRevisar);
    }, []);

    // Los atajos del Studio. Van en captura sobre el contenedor de la pestaña y
    // no en `window`: con dos pestañas abiertas, el deshacer de una no puede
    // tocar el deck de la otra.
    useEffect(() => {
        const el = document.querySelector('.deck-studio.active') || null;
        const onKey = (e) => {
            const accion = esAtajoDeHistorial(e);
            if (accion === 'deshacer') { e.preventDefault(); historial.deshacer(); return; }
            if (accion === 'rehacer') { e.preventDefault(); historial.rehacer(); return; }
            if ((e.ctrlKey || e.metaKey) && !e.altKey) {
                const k = (e.key || '').toLowerCase();
                const enTexto = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
                if (k === 'd' && !enTexto) { e.preventDefault(); handleDuplicateSlide(activeSlideIndex); return; }
                if (k === 'e' && e.shiftKey) { e.preventDefault(); setCrudoAbierto((v) => !v); }
            }
        };
        el?.addEventListener('keydown', onKey, true);
        return () => el?.removeEventListener('keydown', onKey, true);
    }, [historial, handleDuplicateSlide, activeSlideIndex, isActive]);


    const handleEditorWillMount = useCallback((monaco) => {
        registerMonaco(monaco);
    }, []);

    const handleEditorMount = useCallback((editor, monaco) => {
        editorRef.current = editor;
        const { CtrlCmd } = monaco.KeyMod;
        const { KeyS } = monaco.KeyCode;
        editor.addCommand(CtrlCmd | KeyS, () => onSave?.());
    }, [onSave]);

    const monacoOptions = {
        fontSize: editorSettings?.fontSize || 14,
        fontFamily: editorSettings?.fontFamily || "'JetBrains Mono', 'Consolas', monospace",
        wordWrap: 'on',
        lineNumbers: editorSettings?.lineNumbers || 'on',
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        renderWhitespace: 'none',
        padding: { top: 16, bottom: 16 },
        contextmenu: false,
        overviewRulerLanes: 0,
        hideCursorInOverviewRuler: true,
    };

    const activeSlide = deck.slides[activeSlideIndex] || null;
    // Lo que el inspector necesita de la lamina activa, troceado una sola vez.
    const { prose: activeProse, chartSrc: activeChartSrc, charts: activeCharts } = useMemo(
        () => (activeSlide ? splitSlideContent(activeSlide.markdown) : { prose: '', chartSrc: null, charts: [] }),
        [activeSlide],
    );
    const showExport = viewMode !== 'source' && deck.slides.length > 0;

    // La barra Antes / Propuesta y, en «Proposal», la lámina como quedaría.
    let barraRevision = null;
    let lienzoPropuesto = null;
    if (enRevision && activeSlide) {
        const { tc, donde, vista } = enRevision;
        const propuesta = laminaPropuesta(content, tc.result);
        const nueva = donde.insertar;
        const indice = ubicadas.findIndex(u => u.tc.toolCallId === tc.toolCallId);
        barraRevision = (
            <AntesYPropuesta
                key={tc.toolCallId}
                tc={tc}
                acciones={propuestas.acciones}
                titulo={describirLamina(tc.result, donde)}
                resumen={tc.result.resumen}
                cambios={cambiosDeLamina(nueva ? null : deck.slides[donde.indice], tc.result)}
                vista={vista}
                onVista={(v) => setRevision({ id: tc.toolCallId, vista: v })}
                indice={indice}
                total={ubicadas.length}
                onSiguiente={() => revisar(ubicadas[(indice + 1) % ubicadas.length].tc.toolCallId)}
            />
        );
        if (vista === 'propuesta' && propuesta) {
            lienzoPropuesto = (
                <SlidePreview
                    slide={propuesta}
                    eyebrow={antetituloDe(propuesta)}
                    deckFooter={deck.frontMatter?.footer}
                    slideNumber={donde.indice + 1}
                    refreshedAt={refreshedAt}
                    frontMatter={deck.frontMatter}
                    variables={deck.frontMatter?.variables}
                    refreshToken={refreshToken}
                    onOpenFile={onOpenFile}
                    theme={theme}
                />
            );
        }
    }

    // El mando Assist de la lámina (R2): lo que se le pide a la lámina activa.
    const mandoAsistir = tabId && activeSlide ? (
        <MandoAsistir
            opciones={[
                ['lamina_ajustar', LuWandSparkles, 'Tighten the text'],
                ...(activeChartSrc ? [['lamina_titular', LuHeading, 'Write the headline from the chart']] : []),
                ['lamina_notas', LuNotebookPen, 'Speaker notes'],
                ['lamina_despues', LuCopyPlus, 'Add a slide after'],
            ]}
            onElegir={asistir}
        />
    ) : null;

    return (
        <div className={`deck-studio${isActive ? ' active' : ''}`} ref={estudioRef}>
            <div className="ep-editor-card deck-studio-card">

                {/* ── Toolbar ── */}
                <div className="ep-action-bar deck-toolbar">
                    <div className="ep-action-left">
                        <span className="deck-title-badge" title="Deck title (from front matter)">
                            <LuPresentation size={13} />
                            {deck.frontMatter?.title || 'Untitled Deck'}
                        </span>
                        <span className="deck-slide-count">{deck.slides.length} slide{deck.slides.length === 1 ? '' : 's'}</span>
                    </div>

                    <div className="ep-action-right">
                        <div className="ep-action-group">
                            <button
                                className="ep-action-btn"
                                title="Re-run every chart's query with the deck's current variables"
                                onClick={handleRefreshAll}
                                disabled={isRefreshing}
                            >
                                <LuRefreshCw size={13} className={isRefreshing ? 'girando' : ''} /> Refresh all
                            </button>
                        </div>

                        {deck.slides.length > 0 && (
                            <div className="ep-action-group" ref={presentMenuRef}>
                                <button
                                    className="ep-action-btn ep-action-btn--primary"
                                    title="Present — full screen, one slide at a time"
                                    onClick={() => { setShowPresentMenu(false); setPresentandoDesde(0); }}
                                >
                                    <LuPlay size={13} /> Present
                                </button>
                                <button className="ep-action-chevron" onClick={() => setShowPresentMenu((v) => !v)}>
                                    <LuChevronDown size={10} />
                                </button>
                                {showPresentMenu && (
                                    <div className="ep-action-dropdown" style={{ right: 0, left: 'auto' }}>
                                        <div className="ep-action-dropdown-item" onClick={() => { setShowPresentMenu(false); setPresentandoDesde(0); }}>
                                            From the beginning
                                        </div>
                                        <div className="ep-action-dropdown-item" onClick={() => { setShowPresentMenu(false); setPresentandoDesde(activeSlideIndex); }}>
                                            From slide {activeSlideIndex + 1}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {showExport && (
                            <>
                                <span className="deck-sep" />
                                <div className="ep-action-group" ref={pptxMenuRef}>
                                    <button
                                        className="ep-action-btn"
                                        title="Export to PowerPoint"
                                        onClick={() => handleExportPptx('native')}
                                        disabled={isExportingPptx}
                                    >
                                        {isExportingPptx ? <LuLoaderCircle size={13} className="girando" /> : <LuMonitorPlay size={13} />}
                                        {isExportingPptx ? 'Exporting…' : 'Export PowerPoint'}
                                    </button>
                                    <button className="ep-action-chevron" onClick={() => setShowPptxMenu((v) => !v)}>
                                        <LuChevronDown size={10} />
                                    </button>
                                    {showPptxMenu && (
                                        <div className="ep-action-dropdown" style={{ right: 0, left: 'auto' }}>
                                            <div className="ep-action-dropdown-item" onClick={() => handleExportPptx('native')}>
                                                Native charts (editable)
                                            </div>
                                            <div
                                                className="ep-action-dropdown-item"
                                                onClick={() => { if (viewMode === 'present') handleExportPptx('image'); }}
                                                aria-disabled={viewMode !== 'present'}
                                                title={viewMode === 'present'
                                                    ? 'Export chart images'
                                                    : 'Switch to the Review view so the charts are mounted and can be captured'}
                                                style={viewMode !== 'present' ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                                            >
                                                Image charts {viewMode !== 'present' ? '(switch to Review)' : ''}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        <span className="deck-sep" />

                        <div className="seg deck-view-seg">
                            <button
                                className={`seg-item${viewMode === 'design' ? ' seg-item--active' : ''}`}
                                title="Design — edit slide by slide"
                                onClick={() => switchView('design')}
                            >
                                <LuLayoutTemplate size={13} /> Design
                            </button>
                            <button
                                className={`seg-item${viewMode === 'present' ? ' seg-item--active' : ''}`}
                                title="Review — every slide at once"
                                onClick={() => switchView('present')}
                            >
                                <LuPresentation size={13} /> Review
                            </button>
                            <button
                                className={`seg-item${viewMode === 'source' ? ' seg-item--active' : ''}`}
                                title="Source — raw markdown"
                                onClick={() => switchView('source')}
                            >
                                <LuCode size={13} /> Source
                            </button>
                        </div>

                        <div className="ep-action-group" ref={saveMenuRef}>
                            <button className="ep-action-btn" onClick={onSave} title="Save (Ctrl+S)">
                                <LuSave size={13} /> Save
                            </button>
                            <button className="ep-action-chevron" onClick={() => setShowSaveMenu((v) => !v)}>
                                <LuChevronDown size={10} />
                            </button>
                            {showSaveMenu && (
                                <div className="ep-action-dropdown" style={{ right: 0, left: 'auto' }}>
                                    <div className="ep-action-dropdown-item" onClick={() => { onSave?.(); setShowSaveMenu(false); }}>Save</div>
                                    <div className="ep-action-dropdown-item" onClick={() => { onRequestSaveAs?.(); setShowSaveMenu(false); }}>Save as…</div>
                                </div>
                            )}
                        </div>

                        {onToggleAi && (
                            <button
                                className={`ep-action-ai${showAiSidebar ? ' active' : ''}`}
                                onClick={onToggleAi}
                                title="Assist (Ctrl+L)"
                                aria-pressed={!!showAiSidebar}
                            >
                                <LuSparkles size={13} />
                                <span>Assist</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* ── Body: side panel + main content ── */}
                <div className="deck-studio-body">
                    <DeckSidePanel
                        collapsed={sidePanelCollapsed}
                        onToggleCollapsed={toggleSidePanel}
                        activePanel={activePanel}
                        onChangePanel={changePanel}
                        slides={deck.slides}
                        activeSlideIndex={activeSlideIndex}
                        onNavigateSlide={handleNavigateSlide}
                        onMoveSlide={handleMoveSlide}
                        onDeleteSlide={handleDeleteSlide}
                        onAddSlide={handleAddSlide}
                        onDuplicateSlide={handleDuplicateSlide}
                        onInsertChart={handleInsertChart}
                        onInsertImage={handleInsertImage}
                        marcadas={marcadas}
                        fantasmas={fantasmas}
                        onAbrirFantasma={revisar}
                    />

                    <div className="deck-main">
                        {viewMode === 'source' ? (
                            <div className="deck-main-editor">
                                <Editor
                                    value={content}
                                    language="markdown"
                                    theme={MONACO_THEME_NAME}
                                    onChange={onChange}
                                    beforeMount={handleEditorWillMount}
                                    onMount={handleEditorMount}
                                    options={monacoOptions}
                                />
                            </div>
                        ) : viewMode === 'present' ? (
                            <div className="deck-present" ref={presentRef}>
                                {deck.slides.length === 0 ? (
                                    <div className="deck-present-empty">No slides yet — switch to Design and add one from the Layouts panel.</div>
                                ) : (
                                    deck.slides.map((slide) => (
                                        <div
                                            key={slide.id}
                                            data-slide-id={slide.id}
                                            ref={(el) => {
                                                if (el) slideCardRefs.current.set(slide.id, el);
                                                else slideCardRefs.current.delete(slide.id);
                                            }}
                                            className="deck-slide-card"
                                            style={{ aspectRatio }}
                                        >
                                            <SlidePreview
                                                slide={slide}
                                                eyebrow={antetituloDe(slide)}
                                                deckFooter={deck.frontMatter?.footer}
                                                slideNumber={deck.slides.indexOf(slide) + 1}
                                                refreshedAt={refreshedAt}
                                                frontMatter={deck.frontMatter}
                                                variables={deck.frontMatter?.variables}
                                                refreshToken={refreshToken}
                                                onOpenFile={onOpenFile}
                                                theme={theme}
                                            />
                                        </div>
                                    ))
                                )}
                            </div>
                        ) : (
                            /* Design */
                            deck.slides.length === 0 || !activeSlide ? (
                                <div className="deck-present-empty">
                                    No slides yet — add one from the <strong>Layouts</strong> panel, or click <strong>+ Add slide</strong> in the Slides panel.
                                </div>
                            ) : (
                                <SlideDesigner
                                    slide={activeSlide}
                                    eyebrow={antetituloDe(activeSlide)}
                                    deckFooter={deck.frontMatter?.footer}
                                    slideNumber={activeSlideIndex + 1}
                                    refreshedAt={refreshedAt}
                                    frontMatter={deck.frontMatter}
                                    index={activeSlideIndex}
                                    total={deck.slides.length}
                                    aspectRatio={aspectRatio}
                                    variables={deck.frontMatter?.variables}
                                    refreshToken={refreshToken}
                                    theme={theme}
                                    onOpenFile={onOpenFile}
                                    onEditProse={handleEditProse}
                                    onEditNotes={handleEditNotes}
                                    onRemoveChart={handleRemoveChart}
                                    onRemoveChartAt={handleRemoveChartAt}
                                    onRequestAddChart={requestAddChart}
                                    onPrev={() => { setRevision(null); goToSlide(activeSlideIndex - 1); }}
                                    onNext={() => { setRevision(null); goToSlide(activeSlideIndex + 1); }}
                                    asistir={mandoAsistir}
                                    revision={barraRevision}
                                    lienzoPropuesto={lienzoPropuesto}
                                    selRegionId={selRegionId}
                                    onSelectRegion={setSelRegionId}
                                    onProcedenciaChange={setProcedenciaActiva}
                                    crudoAbierto={crudoAbierto}
                                    onAlternarCrudo={() => setCrudoAbierto((v) => !v)}
                                    crudo={crudoAbierto ? (
                                        <DeckSlideRaw
                                            raw={activeSlide.raw}
                                            numero={activeSlideIndex + 1}
                                            onEditar={handleEditRaw}
                                            onCerrar={() => setCrudoAbierto(false)}
                                        />
                                    ) : null}
                                />
                            )
                        )}
                    </div>

                    {/* El inspector es columna hermana del lienzo, no hija: en
                        Review y en Source no hay seleccion de la que hablar. */}
                    {viewMode === 'design' && (
                        <DeckInspector
                            colapsado={inspectorColapsado}
                            onAlternarColapso={alternarInspector}
                            slide={activeSlide}
                            layout={activeSlide?.layout}
                            prose={activeProse}
                            chartSrc={activeChartSrc}
                            charts={activeCharts}
                            onEditProse={handleEditProse}
                            frontMatter={deck.frontMatter}
                            deckFooter={deck.frontMatter?.footer}
                            seleccion={selRegionId}
                            procedencia={procedenciaActiva}
                            onApplyLayout={handleApplyLayout}
                            onSetTone={handleSetTone}
                            onSetFooter={handleSetFooter}
                            onSetFrontMatter={handleSetFrontMatter}
                            onRemoveChart={handleRemoveChart}
                            onRequestAddChart={requestAddChart}
                            onOpenFile={onOpenFile}
                        />
                    )}
                </div>
            </div>

            {/* La presentación se monta fuera del cuerpo del Studio (portal a
                <body> dentro del propio componente) y sólo mientras dura. */}
            {presentandoDesde !== null && (
                <DeckShow
                    slides={deck.slides}
                    frontMatter={deck.frontMatter}
                    eyebrowOf={antetituloDe}
                    deckFooter={deck.frontMatter?.footer}
                    refreshedAt={refreshedAt}
                    refreshToken={refreshToken}
                    variables={deck.frontMatter?.variables}
                    theme={theme}
                    startIndex={presentandoDesde}
                    onClose={() => setPresentandoDesde(null)}
                />
            )}
        </div>
    );
};

/** El mando Assist de la barra de la lámina: un menú corto de lo que se le pide. */
function MandoAsistir({ opciones, onElegir }) {
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (!ref.current?.contains(e.target)) setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        return () => document.removeEventListener('mousedown', fuera);
    }, [abierto]);
    return (
        <div className="deck-asistir" ref={ref}>
            <button type="button" className={`deck-design-limpia${abierto ? ' deck-design-limpia--on' : ''}`} onClick={() => setAbierto(v => !v)}
                title="Ask Assist about this slide" aria-haspopup="menu" aria-expanded={abierto}>
                <LuSparkles size={14} /> Assist
            </button>
            {abierto && (
                <div className="deck-asistir-menu" role="menu">
                    {opciones.map(([accion, Icono, etiqueta]) => (
                        <button key={accion} type="button" role="menuitem" onClick={() => { setAbierto(false); onElegir(accion); }}>
                            <Icono size={13} /> {etiqueta}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export default DeckEditor;
