/**
 * DataVisualizer — Main Orchestrator
 *
 * This is the slim entry point that composes all sub-modules:
 * - useChartState for state management
 * - Panel components for the sidebar UI
 * - FiguraVega: the figure, drawn from a Vega-Lite spec (vega/)
 * - HeadlineOverlay for KPI display
 * - Export utilities for PNG/config saving
 *
 * Props:
 *   data - Array of row objects from query results
 *   isReportMode - Boolean, hides controls for embedded reports
 *   query - SQL query string, saved with chart config
 *   initialChartConfig - Loaded config object (from .amoxvis)
 *   onConfigChange - Callback when config changes
 */
import { memo, useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE } from '../../api';
import { LuDownload, LuMaximize, LuMinimize, LuSave, LuUpload, LuChartColumn, LuDatabase, LuSettings2, LuRuler, LuPalette, LuPenLine, LuInfo, LuX, LuClipboardPaste, LuSlidersHorizontal, LuCode, LuBraces, LuHistory, LuSparkles } from 'react-icons/lu';
import SaveQueryModal from '../SaveQueryModal';
import AlertDialog from '../AlertDialog';

// Core modules
import { useChartState } from './useChartState';
import { COLOR_PALETTES, EXPORT_PRESETS, FONT_OPTIONS, BACKGROUND_TONES, CANVAS_SIZES, resolveLayout } from './constants';
import { processChartData, isDateColumn, computeHeadline } from './utils/dataProcessing';
import { exportChartAsPng, exportChartAsSvg, exportChartAsPptx, saveChartConfig, copyChartToClipboard } from './utils/exportChart';
import { buildSlideRaw } from '../../utils/deckTemplates';
import { serializeDeck } from '../../utils/deckParser';
import { renderRichText } from './utils/richText';
import { formatNumber } from './utils/numberFormat';
import { getLegendTextColors } from './utils/legendColors';
import InlineLegend from './InlineLegend';

// Panels
import ChartTypeSelector from './panels/ChartTypeSelector';
import DataPanel from './panels/DataPanel';
import FormatPanel from './panels/FormatPanel';
import ThemePanel from './panels/ThemePanel';
import StoryPanel from './panels/StoryPanel';
import ExportPanel from './panels/ExportPanel';
import PasteJsonModal from './panels/PasteJsonModal';

// Renderers & Overlays
import FiguraVega from './vega/FiguraVega';
import EditorCodigo from './vega/EditorCodigo';
import { especFinal, asimilarCodigo, describirExtras } from './vega/codigo';
import { sqlDeAgregado } from './vega/agregar';
import { specDeSalida, scriptDePython } from './vega/salida';
import { escribirAmoxvis } from './vega/figura';
import { prepararFilas } from './vega/filas';
import { temaVega, TOKENS_CLAROS } from './vega/tema';
import HeadlineOverlay from './overlays/HeadlineOverlay';
import { StoryFlowGuide } from './StoryFlowGuide';
import { openTour, hasSeenTour, ofrecerTour } from '../onboarding/tourRegistry';
import { perfilarColumnas, ejesPorDefecto, tipoSugerido } from '../../utils/columnas';

// ─── Tab definitions ─────────────────────────────────────────
const TABS = [
    { key: 'type', icon: LuChartColumn, title: 'Type', hint: 'What shape tells the story?' },
    { key: 'data', icon: LuDatabase, title: 'Data', hint: 'What goes where?' },
    { key: 'format', icon: LuSettings2, title: 'Format', hint: 'Make it readable' },
    { key: 'style', icon: LuPalette, title: 'Style', hint: 'Make it look good' },
    { key: 'story', icon: LuPenLine, title: 'Story', hint: 'Make it speak' },
    { key: 'export', icon: LuDownload, title: 'Export', hint: 'Ship it' },
];

/** La pregunta de cada etapa (plan del Assistant, E4, V3). */
const PREGUNTAS_DE_ETAPA = {
    type: 'Which chart tells this best?',
    data: 'What goes where?',
    format: 'Make it readable',
    style: 'Make it readable in a slide',
    story: 'Write the takeaway',
    export: 'Is it ready to share?',
};

/** Assist en la cabecera de Story Flow: la pregunta de la etapa y «Explain this chart». */
function MandoAsistirGrafico({ etapa, onElegir }) {
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (!ref.current?.contains(e.target)) setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        return () => document.removeEventListener('mousedown', fuera);
    }, [abierto]);
    const elegir = (accion) => { setAbierto(false); onElegir(accion); };
    return (
        <div className="deck-asistir" ref={ref}>
            <button type="button" className="sf-cabecera-btn sf-asistir" onClick={() => setAbierto(v => !v)}
                title="Ask Assist about this chart" aria-haspopup="menu" aria-expanded={abierto}>
                <LuSparkles size={13} /> <span className="sf-asistir-texto">Assist</span>
            </button>
            {abierto && (
                <div className="deck-asistir-menu" role="menu">
                    {etapa && PREGUNTAS_DE_ETAPA[etapa] && (
                        <button type="button" role="menuitem" onClick={() => elegir(`grafico_${etapa}`)}>
                            <LuSparkles size={13} /> {PREGUNTAS_DE_ETAPA[etapa]}
                        </button>
                    )}
                    {etapa !== 'type' && (
                        <button type="button" role="menuitem" onClick={() => elegir('grafico_type')}>
                            <LuChartColumn size={13} /> {PREGUNTAS_DE_ETAPA.type}
                        </button>
                    )}
                    {etapa !== 'story' && (
                        <button type="button" role="menuitem" onClick={() => elegir('grafico_story')}>
                            <LuPenLine size={13} /> {PREGUNTAS_DE_ETAPA.story}
                        </button>
                    )}
                    <button type="button" role="menuitem" onClick={() => elegir('grafico_explicar')}>
                        <LuInfo size={13} /> Explain this chart
                    </button>
                </div>
            )}
        </div>
    );
}

// ─── Component ───────────────────────────────────────────────
/**
 * Coloca las siete piezas de la tarjeta según el modo de composición.
 *
 * `stacked`      — columna. Lo de siempre, y lo que usa el panel del IDE.
 * `split-header` — título y subtítulo a la izquierda, KPI a la derecha, en la
 *                  misma fila. Recupera el alto que el lienzo necesita cuando
 *                  la tarjeta es ancha y baja.
 * `side`         — texto en una columna y lienzo en la otra. Es el modo de 16:9
 *                  y banner: se lee la frase y luego se mira la prueba, sin
 *                  desplazarse en vertical.
 *
 * `retiradas` es el conjunto de piezas que no caben; se comprueba aquí y no en
 * cada rama para que el orden de retirada sea el mismo en las tres.
 */
function componerFigura(modo, piezas, retiradas, kpiEnCabecera, desnuda) {
    const hay = (k) => !retiradas.has(k);
    const p = (k) => (hay(k) ? piezas[k] : null);

    /* Figura desnuda: sólo el lienzo. Dentro de una lámina de Report Flow la
       tarjeta se disuelve —la lámina YA es la tarjeta: pone fondo, borde,
       título, conclusión y firma— y sus piezas suben de nivel a través de
       `onPiezas`. Meter aquí otra tarjeta duplicaría las cinco y sumaría los
       rellenos, dejando al dibujo poco más de la mitad del hueco.
       Ver docs/dev/sistema_deck.html, apartado 05. */
    if (desnuda) return piezas.lienzo;

    /* La cifra va donde tú digas, no donde la deje la maqueta. Antes el modo
       'split-header' la mandaba a la derecha por su cuenta y saltaba de sitio al
       cambiar el ancho del panel: se sentía como que el gráfico se movía solo.
       Ahora la posición es una opción (headline.position) y la maqueta la
       respeta en los tres modos. */
    const cabecera = kpiEnCabecera ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '20px', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>{piezas.titulo}{p('sub')}</div>
            <div style={{ flex: 'none' }}>{piezas.kpi}</div>
        </div>
    ) : (
        <>{piezas.titulo}{p('sub')}{piezas.kpi}</>
    );

    if (modo === 'side') {
        return (
            <div style={{
                flex: 1, minHeight: 0, display: 'grid',
                gridTemplateColumns: 'minmax(0, 34%) minmax(0, 1fr)',
                gap: '0 26px', alignItems: 'start',
            }}>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    {cabecera}{p('takeaway')}{p('nota')}{p('firma')}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, height: '100%' }}>
                    {piezas.lienzo}
                </div>
            </div>
        );
    }

    /* 'split-header' ya no es un modo aparte: era exactamente "el KPI a la
       derecha del título", que ahora es una opción del KPI. Se mantiene el valor
       para no romper los .amoxvis guardados con él, y hace lo mismo que apilado
       con la cifra en cabecera. */
    return (
        <>
            {cabecera}{piezas.lienzo}{p('takeaway')}{p('nota')}{p('firma')}
        </>
    );
}

/**
 * Qué piezas se retiran cuando no hay alto.
 *
 * Por UMBRALES y no midiendo bloque a bloque: medir cada pieza obliga a pintar,
 * medir y volver a pintar, y con el lienzo dentro eso son dos reflujos por
 * cambio de tamaño. Con umbrales el resultado es el mismo y es predecible.
 * El orden es fijo — nota al pie, subtítulo, fuente y firma, conclusión — y
 * título, KPI y lienzo no se retiran nunca.
 */
/**
 * El ancho NATURAL de una tarjeta con esa proporción: su tamaño al 100 %.
 *
 * 880×620 es la caja de diseño. Se toma el ancho, pero acotado por el alto: una
 * tarjeta muy apaisada no puede medir 880 de ancho y quedarse en 460 de alto sin
 * dejar de parecerse a las demás, y una vertical no puede medir 880 de ancho
 * porque no cabría de alto en ninguna pantalla.
 */
const ANCHO_DISENO = 880;
const ALTO_DISENO = 620;
const anchoBase = (razon) => Math.min(ANCHO_DISENO, ALTO_DISENO * razon);

function calcularRetiradas(alto) {
    if (!alto || alto >= 420) return new Set();
    if (alto >= 340) return new Set(['nota']);
    if (alto >= 280) return new Set(['nota', 'sub']);
    if (alto >= 230) return new Set(['nota', 'sub', 'firma']);
    return new Set(['nota', 'sub', 'firma', 'takeaway']);
}

const DataVisualizer = memo(({ data, tipos = null, isReportMode = false, lectura = false, query = '', sourcePath = null, initialChartConfig = null, onConfigChange = null, isActive = true, onCreateNew = null, chrome = 'card', onPiezas = null, incluirSpec = false, truncado = false, onGuardar = null, recordadoCon = null, onAbrirArchivo = null, destinoIa = null, onFoco = null, onAsistir = null }) => {
    /**
     * Sin mandos, pero NO empotrada.
     *
     * El modo lectura del cuaderno y una lamina de Report Flow coinciden en una
     * cosa —ninguno quiere botones— y se separan en otra: una lamina tiene el
     * tamano que tiene y quiere TODAS las piezas, mientras que una celda de
     * cuaderno mide 520 px y ahi caben la figura o el adorno, no los dos.
     *
     * Reusar `isReportMode` para las dos cosas apagaba `calcularRetiradas`, y el
     * lienzo se quedaba en sesenta pixeles con el titulo, el KPI y la conclusion
     * comiendose el resto. Se veia como un grafico aplastado, que es justo lo que
     * esa funcion existe para evitar.
     */
    const sinMandos = isReportMode || lectura;
    // 'none' disuelve la tarjeta y deja sólo el lienzo: lo que necesita una
    // lámina de Report Flow, que ya aporta el marco. `isReportMode` NO sirve
    // para esto — sólo oculta los controles y transparenta el fondo.
    const desnuda = chrome === 'none';
    // ── State ──
    const {
        state, setField, setFields, loadConfig, resetConfig,
        effectiveChartType, effectiveBarStackMode, isHorizontal,
        useConfigChangeNotifier, getConfigForSave,
    } = useChartState(initialChartConfig);

    const [activeTab, setActiveTab] = useState('type');
    const [isFullscreen, setIsFullscreen] = useState(false);
    // A pantalla completa la tarjeta sale a <body>. Dentro, su `position: fixed`
    // quedaba en el contexto de apilamiento del editor: los paneles se pintaban
    // encima y el gráfico parecía transparente; en la pestaña de un .amoxvis,
    // el `contain: paint` del panel la dejaba encerrada en él.
    const aPantallaCompleta = (nodo) => (isFullscreen ? createPortal(nodo, document.body) : nodo);
    useEffect(() => {
        if (!isFullscreen) return undefined;
        const alTeclear = (e) => { if (e.key === 'Escape') setIsFullscreen(false); };
        window.addEventListener('keydown', alTeclear);
        return () => window.removeEventListener('keydown', alTeclear);
    }, [isFullscreen]);
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [isPasteJsonOpen, setIsPasteJsonOpen] = useState(false);
    const [alertData, setAlertData] = useState({ isOpen: false, message: '' });
    const [showGuide, setShowGuide] = useState(false);

    const chartRef = useRef(null);
    /* La TARJETA entera, con su filete, sus esquinas y su aire. Es lo que hay que
       capturar al exportar: `chartRef` apunta al div de dentro, así que el PNG
       salía sin tarjeta — el gráfico al ras y el texto pegado arriba. */
    const cardRef = useRef(null);
    /* El área donde vive la tarjeta. Se mide para poder darle a la tarjeta su
       tamaño real dentro de ella en vez de dejar que se estire. */
    const areaRef = useRef(null);
    const [area, setArea] = useState({ w: 0, h: 0 });
    /* El tamaño REAL de la tarjeta, medido. De aquí sale la escala del texto, y
       por eso funciona igual en el editor y durante la exportación (donde la
       tarjeta recibe medidas mucho mayores). */
    const [tamMedido, setTamMedido] = useState({ w: 0, h: 0 });
    const [zoom, setZoom] = useState(1);
    const fileInputRef = useRef(null);

    // ── Columns ──
    const columns = useMemo(() => data && data.length > 0 ? Object.keys(data[0]) : [], [data]);

    // ── Auto-derive x/y keys, re-validating against the data's actual columns ──
    // Runs on mount AND whenever the result columns change (a new query with a
    // different schema). Only fills in axes that are missing or no longer valid,
    // so a user's manual pick survives as long as its column still exists.
    // This MUST be a real effect (not a useMemo side-effect) and MUST re-validate:
    // with keep-alive tabs the DataVisualizer persists across query runs, so a
    // stale axis from a previous query would keep pointing at a column that no
    // longer exists → processChartData returns nothing → the chart shows
    // "No data" until a full app restart. (Reported bug.)
    // 6.0 (M2, R1/R2): the axes come from what each column IS (utils/columnas.js),
    // not from its position: «lugar, producto, …» used to chart units by rank.
    const [sugerido, setSugerido] = useState(null);   // { chartType, motivo, antes }
    useEffect(() => {
        if (columns.length === 0) return;
        const xValid = state.xAxisKey && columns.includes(state.xAxisKey);
        const yValid = state.yAxisKeys?.length > 0 && state.yAxisKeys.every(k => columns.includes(k));
        const spInvalid = state.splitByKey && !columns.includes(state.splitByKey);
        if (xValid && yValid && !spInvalid) return;
        const perfil = perfilarColumnas(data, tipos);
        const ejes = ejesPorDefecto(perfil, data);
        const x = xValid ? state.xAxisKey : (ejes.x || columns[0]);
        const fallbackY = ejes.y.length && !ejes.y.includes(x) ? ejes.y : [columns.find(c => c !== x) || columns[0]];
        const patch = {
            xAxisKey:  x,
            yAxisKeys: yValid ? state.yAxisKeys : fallbackY,
        };
        if (spInvalid) patch.splitByKey = '';
        // A brand-new chart (nothing chosen and nothing loaded) also gets the type that
        // tells this result best — said in one line, with one click to undo it.
        const nuevo = !xValid && !yValid && !initialChartConfig?.chartType && !lectura;
        if (nuevo) {
            if (!state.splitByKey && ejes.partir) patch.splitByKey = ejes.partir;
            const t = tipoSugerido(perfil, { x, y: patch.yAxisKeys }, data);
            if (t && t.chartType !== state.chartType) {
                patch.chartType = t.chartType;
                if (t.sortMode) patch.sortMode = t.sortMode;
                setSugerido({ ...t, antes: { chartType: state.chartType, sortMode: state.sortMode } });
            } else setSugerido(null);
        } else setSugerido(null);
        setFields(patch);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [columns]);

    // ── Derived data ──
    const isDateCol = useMemo(() => isDateColumn(data, state.xAxisKey), [data, state.xAxisKey]);

    /* ── La suma la hace DuckDB (5.18) ──
       Si el resultado llegó recortado (o es muy grande) y el tipo suma por X, se
       pide a DuckDB la misma agregación sobre la consulta entera. Mientras llega,
       y si falla, la figura dibuja las filas que hay. */
    // Un extra que toca la agregación (otra operación que no sea sumar) no se
    // puede adelantar en DuckDB: sumar dos veces ya no daría lo mismo.
    const extrasAgregan = !!state.extras && /"(transform|aggregate|op)"/.test(JSON.stringify(state.extras));
    const sqlMotor = useMemo(
        () => ((truncado || (data?.length || 0) > 20000) && !extrasAgregan ? sqlDeAgregado(state, query, { xEsFecha: isDateCol }) : null),
        [truncado, data, state, query, isDateCol, extrasAgregan]);
    const [agregadas, setAgregadas] = useState(null);
    const [sumando, setSumando] = useState(false);
    // Los totales que pidieron no calcular: no se vuelven a lanzar solos.
    const [sinTotales, setSinTotales] = useState(null);
    useEffect(() => {
        if (!sqlMotor || !isActive || sinTotales === sqlMotor || agregadas?.sql === sqlMotor) return undefined;
        const peticion = new AbortController();
        let espera = null;
        let intentos = 0;
        const pedir = async () => {
            setSumando(true);
            try {
                const res = await fetch(`${API_BASE}/api/query`, {
                    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: peticion.signal,
                    body: JSON.stringify({ query: sqlMotor, limit: 100000, deFondo: true }),
                });
                const r = await res.json();
                if (res.ok && r?.data && !r.truncated) {
                    setAgregadas({ sql: sqlMotor, filas: r.data });
                } else if (/Interrupted/i.test(r?.error || '') && ++intentos <= 3) {
                    // Cedió ante otra consulta. Sin los totales, un resultado
                    // recortado dibujaría de menos: se vuelve a la cola.
                    espera = setTimeout(pedir, 1500);
                    return;
                }
                setSumando(false);
            } catch {
                // Se queda con las filas del resultado.
                if (!peticion.signal.aborted) setSumando(false);
            }
        };
        // Cambiar varios mandos seguidos no lanza una lectura del archivo por cada uno.
        espera = setTimeout(pedir, 400);
        return () => { clearTimeout(espera); peticion.abort(); setSumando(false); };
    }, [sqlMotor, isActive, sinTotales, agregadas]);
    const filasFigura = (agregadas && agregadas.sql === sqlMotor) ? agregadas.filas : data;
    const enMotor = filasFigura !== data;

    const { processedData, finalSeriesKeys } = useMemo(() =>
        processChartData({
            data: filasFigura, xAxisKey: state.xAxisKey, yAxisKeys: state.yAxisKeys,
            splitByKey: state.splitByKey, isDate: isDateCol,
            dateAggregation: state.dateAggregation, bubbleSizeKey: state.bubbleSizeKey,
            chartType: state.chartType, isCumulative: state.isCumulative,
            sortMode: state.sortMode, limit: state.limit,
        }),
        [filasFigura, state.xAxisKey, state.yAxisKeys, state.splitByKey, isDateCol,
            state.dateAggregation, state.bubbleSizeKey, state.chartType,
            state.isCumulative, state.sortMode, state.limit]
    );

    // ── Active colors ──
    const activeColors = useMemo(() =>
        (state.colorTheme === 'brand' && Array.isArray(state.brandColors) && state.brandColors.length
            ? state.brandColors
            : COLOR_PALETTES[state.colorTheme] || COLOR_PALETTES.default),
        [state.colorTheme, state.brandColors]
    );

    /* ── La figura: lo de los paneles + lo escrito en código (Dec-77) ──
       `especFinal` = deStoryFlow(paneles) con los extras del código aplicados
       encima. Sin título: lo pone la tarjeta, y así teclearlo no vuelve a dibujar
       la figura en cada letra. */
    const opFigura = useMemo(() => ({ filas: filasFigura || [], colores: activeColors }), [filasFigura, activeColors]);
    const pendiente = state.modo === 'codigo' && state.spec;
    const especMostrada = useMemo(() => especFinal(state, opFigura), [state, opFigura]);
    const specActual = pendiente ? state.spec : especMostrada;
    const specRef = useRef(specActual);
    specRef.current = specActual;
    const [estadoFigura, setEstadoFigura] = useState(null);
    /* Barra lateral: los paneles o el editor. Es solo la VISTA: los dos editan la
       misma figura, y lo que se escribe en código vuelve a los paneles. */
    const [lateral, setLateral] = useState(() => (state.modo === 'codigo' ? 'codigo' : 'paneles'));
    const estadoRef = useRef(state);
    estadoRef.current = state;
    const aplicarCodigo = useCallback(
        (obj) => setFields(asimilarCodigo(obj, estadoRef.current, opFigura)),
        [setFields, opFigura]);
    const aplicarCodigoRef = useRef(aplicarCodigo);
    aplicarCodigoRef.current = aplicarCodigo;
    /* Un Vega-Lite que llega entero (un archivo de fuera, el asistente, el
       formato anterior en modo código) se asimila en cuanto hay datos: los
       paneles leen lo que entienden y el resto queda como extras. */
    useEffect(() => {
        if (pendiente && data?.length) aplicarCodigo(state.spec);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pendiente, data?.length]);
    const extrasDescritos = useMemo(
        () => (state.extras ? describirExtras(state.extras, especMostrada) : []),
        [state.extras, especMostrada]);
    const [confirmarQuitarExtras, setConfirmarQuitarExtras] = useState(false);

    // ── Inline legend items (legendPosition 'inline' — Sterling-style, woven
    // into the subtitle). Built from the series that actually render; series
    // color overrides win, label text uses the palette's legend twin. Donut/pie
    // encode categories per-row, not per-series, so they keep box legends.
    const inlineLegendItems = useMemo(() => {
        if (state.legendPosition !== 'inline') return null;
        if (state.chartType === 'donut') return null;
        // Distribución e intervalos: una sola medida, sin series que nombrar.
        if (['histogram', 'boxplot', 'errorbar'].includes(state.chartType)) return null;
        if (!finalSeriesKeys || finalSeriesKeys.length === 0) return null;
        /* Intenté esconderla con una sola serie por considerarla ruido. Error:
           en los gráficos donde la categoría va por fila — treemap, barras por
           categoría — hay UNA sola clave de serie y la leyenda es justo lo que
           da sentido a los colores. Se queda como estaba. */
        const twins = getLegendTextColors(state.colorTheme);
        return finalSeriesKeys.map((key, i) => {
            const custom = state.seriesConfig?.[key]?.color;
            return {
                label: state.seriesConfig?.[key]?.label || key,
                color: custom || activeColors[i % activeColors.length],
                textColor: custom ? null : (twins ? twins[i % twins.length] : null),
                shapeIndex: i,
            };
        });
    }, [state.legendPosition, state.chartType, state.colorTheme, state.seriesConfig, finalSeriesKeys, activeColors]);

    // ── Headline computation ──
    const headlineData = useMemo(() =>
        computeHeadline(processedData, state.yAxisKeys, state.headline.metric, state.headline.compareWith, state.headline.window),
        [processedData, state.yAxisKeys, state.headline.metric, state.headline.compareWith, state.headline.window]
    );

    /* ── Las piezas de la tarjeta, hacia arriba ──
       Cuando la tarjeta se disuelve dentro de una lámina, sus piezas no
       desaparecen: suben de nivel y las coloca la lámina (el título pasa a ser
       la afirmación, el KPI entra en la tira, la conclusión se queda con su
       filete). Se emiten desde aquí y no se recalculan fuera a propósito: la
       matriz de validez del KPI vive en `computeHeadline` y duplicarla ya
       costó una ronda de correcciones.
       El número va ya formateado para que quien lo reciba no necesite conocer
       `numberFormat` ni `decimalPlaces`. */
    const onPiezasRef = useRef(onPiezas);
    useEffect(() => { onPiezasRef.current = onPiezas; }, [onPiezas]);
    useEffect(() => {
        if (!onPiezasRef.current) return;
        const fmt = (v) => formatNumber(v, state.numberFormat, state.decimalPlaces);
        const hayKpi = state.headline?.visible && headlineData?.value !== null && headlineData?.value !== undefined;
        onPiezasRef.current({
            title: state.chartTitle || '',
            subtitle: state.chartSubtitle || '',
            takeaway: state.takeaway || '',
            footnote: state.chartFootnote || '',
            kpi: hayKpi ? {
                label: (state.yAxisKeys && state.yAxisKeys[0]) || '',
                value: fmt(headlineData.value),
                deltaPercent: headlineData.deltaPercent,
                delta: headlineData.deltaPercent !== null ? fmt(Math.abs(headlineData.delta)) : null,
                compareLabel: headlineData.compareLabel || null,
            } : null,
        });
    }, [
        state.chartTitle, state.chartSubtitle, state.takeaway, state.chartFootnote,
        state.headline, state.numberFormat, state.decimalPlaces, state.yAxisKeys, headlineData,
    ]);

    // ── Config change notification ──
    // En modo código el spec ES la figura y siempre viaja. El generado por los
    // paneles solo lo pide quien escribe un .amoxvis (`incluirSpec`): así el
    // archivo lleva el mismo Vega-Lite que se dibujó, con los tipos de columna ya
    // resueltos, y el estado de un cuaderno o un lienzo no carga con él.
    const alCambiarConfig = useMemo(() => (onConfigChange
        ? (cfg) => {
            const { spec, ...resto } = cfg;
            if (cfg.modo === 'codigo') onConfigChange({ ...resto, spec });
            else onConfigChange(incluirSpec ? { ...resto, spec: specRef.current } : resto);
        }
        : null), [onConfigChange, incluirSpec]);
    useConfigChangeNotifier(alCambiarConfig);

    // ── «Apply to chart» from a chart in the Assistant ──
    // Merges AI changes into the current state via setFields, preserving
    // user-selected axes and other fields not included in the AI's partial update.
    // Only the chart named as the destination takes it (`destinoIa`, the tab id
    // of a .sql's results): before, every chart on screen changed at once.
    useEffect(() => {
        if (!destinoIa) return undefined;
        const handler = (event) => {
            const d = event.detail || {};
            if (d.tabId !== destinoIa) return;
            // E4: an accepted Vega-Lite spec goes in as if typed in the Code view;
            // a file changed from outside (X3) replaces the whole state.
            if (d.spec) { aplicarCodigoRef.current(d.spec); return; }
            if (d.reemplazar) { loadConfig(d.reemplazar); return; }
            if (d.changes) setFields(d.changes);
        };
        window.addEventListener('amox_update_chart_config', handler);
        return () => window.removeEventListener('amox_update_chart_config', handler);
    }, [setFields, loadConfig, destinoIa]);

    // E4: where the user is in Story Flow (the stage, or the Code view), for the Assistant.
    useEffect(() => { if (onFoco) onFoco({ etapa: activeTab, vista: lateral }); }, [onFoco, activeTab, lateral]);

    // First-run Story Flow tour (editor only, not report mode). Rendering +
    // replay are owned by the global OnboardingHost via the tour registry.
    // 6.0 (M1, F6): only when the chart is actually in view. The visualizer is
    // mounted with every result, also while the user is looking at the table.
    useEffect(() => {
        if (sinMandos || !isActive) return;
        ofrecerTour('storyflow');
    }, [sinMandos, isActive]);

    /* 6.0 (M5, U7): with little width (the Assistant open beside it), the panels fold
       to a strip of the stage icons before the figure shrinks: at 1440 px with the
       sidebar and the Assistant, the figure fell to 42 % on its own. A stage opens
       its panel ON TOP of the figure; a click outside or Escape folds it again. */
    const raizRef = useRef(null);
    const [anchoRaiz, setAnchoRaiz] = useState(0);
    useEffect(() => {
        const el = raizRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver(([e]) => {
            const w = Math.round(e.contentRect.width);
            setAnchoRaiz(prev => (Math.abs(prev - w) < 4 ? prev : w));
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const estrecho = !sinMandos && lateral === 'paneles' && anchoRaiz > 0 && anchoRaiz < 760;
    const [encima, setEncima] = useState(false);
    const panelRef = useRef(null);
    useEffect(() => { if (!estrecho) setEncima(false); }, [estrecho]);
    useEffect(() => {
        if (!encima) return undefined;
        const fuera = (e) => {
            if (panelRef.current?.contains(e.target) || e.target.closest?.('.sf-tira')) return;
            setEncima(false);
        };
        const tecla = (e) => { if (e.key === 'Escape') setEncima(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [encima]);

    // ── Font family resolution ──
    const fontFamily = useMemo(() => {
        const f = FONT_OPTIONS.find(f => f.value === state.fontFamily);
        return f ? f.family : FONT_OPTIONS[0].family;
    }, [state.fontFamily]);

    // ── Background tone resolution ──
    const bgStyle = useMemo(() => {
        switch (state.backgroundTone) {
            case 'darker': return { filter: 'brightness(0.85)' };
            case 'lighter': return { filter: 'brightness(1.15)' };
            case 'warm': return { filter: 'sepia(0.15) brightness(1.02)' };
            case 'cool': return { filter: 'hue-rotate(10deg) brightness(1.02)' };
            case 'custom': return { backgroundColor: state.customBgColor || 'var(--chart-bg)' };
            default: return {};
        }
    }, [state.backgroundTone, state.customBgColor]);

    // ── Border style resolution ──
    const borderCss = useMemo(() => {
        if (state.borderStyle === 'none') return {};
        const color = state.borderColor || 'var(--border-color)';
        const style = state.borderStyle === 'subtle' ? 'solid' : state.borderStyle;
        const width = state.borderStyle === 'subtle' ? '1px' : '2px';
        return { border: `${width} ${style} ${color}`, borderRadius: '8px' };
    }, [state.borderStyle, state.borderColor]);

    // ── Card styling (shadow / radius / gradient background) ──
    const cardCss = useMemo(() => {
        const c = state.cardStyle || {};
        const s = {};
        if (c.radius != null) s.borderRadius = `${c.radius}px`;
        if (c.shadow) s.boxShadow = 'var(--shadow-lg)';
        if (c.gradient) s.background = `linear-gradient(160deg, ${c.gradientFrom || '#1e1f29'}, ${c.gradientTo || '#0f1015'})`;
        return s;
    }, [state.cardStyle]);

    // ── Handlers ──
    const handleYAxisChange = useCallback((col) => {
        const keys = state.yAxisKeys.includes(col)
            ? state.yAxisKeys.filter(k => k !== col)
            : [...state.yAxisKeys, col];
        if (keys.length > 0) setField('yAxisKeys', keys);
    }, [state.yAxisKeys, setField]);

    const handleDownload = useCallback(async (preset) => {
        try {
            await exportChartAsPng(cardRef.current || chartRef.current, preset, state.chartType, state.chartTitle);
        } catch {
            setAlertData({ isOpen: true, message: 'Could not export chart.' });
        }
        setShowExportMenu(false);
    }, [state.chartType, state.chartTitle]);

    const handleExportSvg = useCallback(() => {
        try {
            exportChartAsSvg(cardRef.current || chartRef.current, state.chartType, state.chartTitle);
        } catch (err) {
            setAlertData({ isOpen: true, title: 'SVG', type: 'error', message: err.message || 'Could not export chart as SVG.' });
        }
        setShowExportMenu(false);
    }, [state.chartType, state.chartTitle]);

    const [isExportingPptx, setIsExportingPptx] = useState(false);
    const handleExportPptx = useCallback(async () => {
        if (isExportingPptx) return;
        setIsExportingPptx(true);
        try {
            // En modo código no hay tipo de Story Flow que traducir a un gráfico nativo: va como imagen.
            await exportChartAsPptx(chartRef.current, getConfigForSave(), processedData, state.extras ? 'vega' : state.chartType, state.chartTitle, activeColors);
        } catch (err) {
            setAlertData({ isOpen: true, title: 'PowerPoint', type: 'error', message: err.message || 'Could not export chart as PowerPoint.' });
        } finally {
            setIsExportingPptx(false);
        }
        setShowExportMenu(false);
    }, [isExportingPptx, getConfigForSave, processedData, state.chartType, state.chartTitle, activeColors]);

    const handleCopy = useCallback(async () => {
        try {
            await copyChartToClipboard(cardRef.current || chartRef.current);
            setAlertData({ isOpen: true, title: 'Copied', type: 'success', message: 'Chart copied to clipboard as an image.' });
        } catch {
            setAlertData({ isOpen: true, title: 'Clipboard', type: 'error', message: 'Could not copy chart to clipboard.' });
        }
    }, []);

    // Export the PROCESSED rows behind the figure as CSV (Sterling idea, MIT ©
    // La Matemaga): the exact aggregated/pivoted rows the chart draws, so the
    // summary is inspectable — not the untouched source query.
    const handleExportData = useCallback(() => {
        const rows = processedData;
        if (!rows || rows.length === 0) {
            setAlertData({ isOpen: true, title: 'No data', type: 'error', message: 'There are no processed rows to export yet.' });
            return;
        }
        const cols = Array.from(rows.reduce((set, r) => { Object.keys(r).forEach(k => set.add(k)); return set; }, new Set()));
        const esc = (v) => {
            if (v == null) return '';
            const s = String(v);
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const csv = [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n');
        const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const base = (state.chartTitle || 'chart').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 40) || 'chart';
        a.href = url;
        a.download = `${base}-data.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }, [processedData, state.chartTitle]);

    /* ── Sal con tu gráfico (5.18) ──
       Vega-Lite con los datos dentro, la plantilla con los datos por nombre, o un
       script de Python. `conAspecto` lleva el aspecto de AmoxSQL como `config`,
       con los colores de un fondo claro (fuera, casi siempre es blanco). */
    const descargar = useCallback((texto, nombre, tipo) => {
        const blob = new Blob([texto], { type: tipo });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = nombre; a.click();
        URL.revokeObjectURL(url);
    }, []);
    const handleExportarFuera = useCallback((formato, { conAspecto = true } = {}) => {
        const archivo = escribirAmoxvis({ ...state, query, spec: specRef.current }, { filas: filasFigura });
        const config = conAspecto ? temaVega(null, { fuente: fontFamily, colores: activeColors, c: state, tokens: TOKENS_CLAROS }) : null;
        const base = (state.chartTitle || 'chart').replace(/[^\p{L}\d]+/gu, '-').toLowerCase().replace(/^-|-$/g, '').slice(0, 40) || 'chart';
        if (formato === 'python') {
            const py = scriptDePython(archivo, { config });
            if (py) descargar(py, `${base}.py`, 'text/x-python;charset=utf-8');
            return;
        }
        const spec = specDeSalida(archivo, { datos: formato === 'plantilla' ? 'nombre' : 'valores', filas: prepararFilas(filasFigura), config });
        descargar(JSON.stringify(spec, null, 2), `${base}${formato === 'plantilla' ? '.template' : ''}.vl.json`, 'application/json;charset=utf-8');
    }, [state, query, filasFigura, fontFamily, activeColors, descargar]);

    // 'save' — the plain "Save as .amoxvis" flow. 'presentation' — Fase 4:
    // "Add to new presentation" reuses the same save step (a deck slide has
    // to reference a real .amoxvis file, so there's no way around saving
    // one) and then, once it exists on disk, builds a one-slide deck around
    // it and opens that as a new unsaved tab for the user to name and save.
    const [saveIntent, setSaveIntent] = useState('save');

    // ── El gráfico de un .sql (Dec-79) ──
    // Se recuerda solo con el archivo; guardarlo como gráfico lo convierte en un
    // documento (.amoxvis) vinculado a la consulta, que sí va a un deck, al
    // Lienzo o a otra persona. Aquí se ve cuáles hay ya.
    const nombreBase = sourcePath ? sourcePath.split(/[/\\]/).pop().replace(/\.sql$/i, '') : 'my_chart';
    const carpetaBase = sourcePath ? sourcePath.replace(/\\/g, '/').split('/').slice(0, -1).join('/') : '';
    const [vinculados, setVinculados] = useState([]);
    const cargarVinculados = useCallback(async () => {
        if (!sourcePath || !recordadoCon) return;
        try {
            const r = await fetch(`${API_BASE}/api/charts/using-source?path=${encodeURIComponent(sourcePath)}`);
            if (r.ok) setVinculados(await r.json());
        } catch { /* sin la lista, el gráfico sigue igual */ }
    }, [sourcePath, recordadoCon]);
    useEffect(() => { cargarVinculados(); }, [cargarVinculados]);
    const nombreLibre = useMemo(() => {
        const usados = new Set(vinculados.map(v => v.path.replace(/\\/g, '/').toLowerCase()));
        const en = (n) => (carpetaBase ? `${carpetaBase}/${n}` : n).toLowerCase();
        let n = `${nombreBase}.amoxvis`;
        for (let i = 2; usados.has(en(n)); i++) n = `${nombreBase}_${i}.amoxvis`;
        return n;
    }, [vinculados, nombreBase, carpetaBase]);

    const performSaveConfig = useCallback(async (filename) => {
        // sourcePath links the new .amoxvis back to the .sql file this query
        // came from (Fase 3 — procedencia), so editing the query later can
        // go to that file instead of a copy embedded in the chart. Only set
        // for charts built from a saved .sql tab — an ad-hoc/notebook query
        // has no such file to point at.
        const chartFile = filename.endsWith('.amoxvis') ? filename : `${filename}.amoxvis`;
        // Guardar como no pisa otro archivo sin decirlo.
        const existe = await fetch(`${API_BASE}/api/file?path=${encodeURIComponent(chartFile)}`).then(r => r.json()).catch(() => ({ error: true }));
        if (!existe.error) return { success: false, error: `${chartFile.split(/[/\\]/).pop()} already exists. Choose another name.` };
        const result = await saveChartConfig(filename, { ...getConfigForSave(), spec: specRef.current }, query, sourcePath);
        if (result.success) {
            setIsSaveModalOpen(false);
            cargarVinculados();
            // El documento recién creado se abre al lado: es donde se edita.
            if (saveIntent === 'save' && onAbrirArchivo) onAbrirArchivo(chartFile);
            if (saveIntent === 'presentation' && onCreateNew) {
                const chartPath = filename.endsWith('.amoxvis') ? filename : `${filename}.amoxvis`;
                const title = (state.chartTitle || chartPath.split(/[/\\]/).pop().replace(/\.amoxvis$/, '')).replace(/[^\w\s-]+/g, '');
                const frontMatterText = `---\ntitle: ${title}\ntheme: dark\naspect: "16:9"\n---`;
                const deckMarkdown = serializeDeck(frontMatterText, [{ raw: buildSlideRaw({ layout: 'chart-full', chartSrc: chartPath }) }]);
                onCreateNew('amoxdeck', deckMarkdown);
            }
        }
        return result;
    }, [getConfigForSave, query, sourcePath, saveIntent, onCreateNew, state.chartTitle, cargarVinculados, onAbrirArchivo]);

    const handleGenerateStory = useCallback(async () => {
        if (!data || data.length === 0 || !state.xAxisKey || !state.yAxisKeys?.[0]) return null;
        const res = await fetch(`${API_BASE}/api/ai/chart-story`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                data: data.slice(0, 500),
                xKey: state.xAxisKey,
                yKey: state.yAxisKeys[0],
                chartType: state.chartType,
                // El servidor tiene que saber que esto es un recorte: si no, el
                // subtitulo dice el rango de las 500 primeras filas como si
                // fuera el del conjunto entero.
                truncated: data.length > 500,
            }),
        });
        if (!res.ok) return { error: 'Server error generating story.' };
        return res.json();
    }, [data, state.xAxisKey, state.yAxisKeys, state.chartType]);

    const handleLoadConfig = useCallback((event) => {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const cfg = JSON.parse(e.target.result);
                loadConfig(cfg);
            } catch (err) {
                console.error('Error loading config:', err);
                setAlertData({ isOpen: true, message: 'Failed to parse configuration file.' });
            }
        };
        reader.readAsText(file);
        event.target.value = null;
    }, [loadConfig]);

    // ── Early exit ──
    if (!data || data.length === 0) return <div>No data to visualize</div>;

    /* ── El hueco de la figura, medido ──
       Hace falta para dos cosas: elegir el modo cuando `layout` es 'auto', y
       saber qué piezas no caben. Un ResizeObserver sobre el propio contenedor
       de la tarjeta; se ignora en modo informe y a pantalla completa, donde
       sobra el alto y no queremos que nada se retire. */
    const [hueco, setHueco] = useState({ w: 0, h: 0 });
    useEffect(() => {
        const el = chartRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(([entrada]) => {
            const { width, height } = entrada.contentRect;
            setHueco(prev => (Math.abs(prev.w - width) < 4 && Math.abs(prev.h - height) < 4)
                ? prev : { w: width, h: height });
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    /* ── El TAMAÑO NATURAL, y la escala del texto que se deriva de él ──
       Al 100 % la figura mide su tamaño de diseño y la tipografía va a su tamaño
       real: 18 px son 18 px. El zoom multiplica la tarjeta ENTERA — caja, texto y
       dibujo a la vez — así que al 150 % todo es un 50 % mayor y las proporciones
       no se mueven. Es lo que uno espera de un zoom.

       Antes el 100 % significaba «lo más grande que quepa», y como la tipografía
       escalaba con el tamaño, la figura se veía siempre ampliada aunque el
       control marcara 100 %. Eran dos ideas peleándose.

       Al exportar la tarjeta recibe medidas mucho mayores, y como la escala sale
       del tamaño MEDIDO, el texto crece con ella y las proporciones aguantan
       igual a 1920 que en el editor. */
    const carta = tamMedido;
    const escalaTexto = useMemo(() => {
        if (!carta.w || !carta.h) return state.textScale || 1;
        const base = anchoBase(carta.w / carta.h);
        return (state.textScale || 1) * (carta.w / base);
    }, [carta.w, carta.h, state.textScale]);

    /* ── El tamaño REAL de la tarjeta ──
       La figura deja de estirarse para llenar el hueco. Tiene su proporción y se
       dibuja al mayor tamaño que quepa dentro del área, por el zoom. Lo que sobra
       queda vacío, igual que la mesa alrededor de una hoja.

       Esto arregla algo que no era evidente: como la tarjeta se estiraba, la
       misma figura se exportaba distinta según si el explorador de archivos
       estaba abierto o cerrado. Con la proporción fija, lo que ves es lo que se
       descarga. */
    /* El zoom que hace que la figura quepa entera. Es lo que hace el botón
       «Ajustar»; ya no es lo que significa el 100 %. */
    const zoomQueCabe = useMemo(() => {
        const prop = CANVAS_SIZES.find(c => c.label === (state.canvasSize || '4:3'));
        if (!prop || !prop.w || !prop.h || !area.w || !area.h) return 1;
        const razon = prop.w / prop.h;
        const cabe = Math.min(area.w, area.h * razon);
        return Math.max(0.3, Math.min(3, cabe / anchoBase(razon)));
    }, [state.canvasSize, area.w, area.h]);

    /* ── Abrir cabiendo ──
       El 100 % sigue siendo el tamaño natural. Pero el natural de una figura
       4:3 son 827 x 620, y el panel de resultados de un editor de consultas
       mide unos 570 de alto: la tarjeta no cabía, el hueco la recortaba, y lo
       que se veía era una figura sin bordes y aparentemente ampliada — con el
       control marcando 100 %, que además era verdad.

       El arreglo no es corregir el zoom con un efecto al medir el hueco: eso es
       una carrera con el ResizeObserver. Se acota lo PEDIDO a lo que cabe, de
       forma derivada, y sólo hacia abajo: si pides menos de lo que cabe se
       respeta, y por encima del natural no se agranda nunca. Así lo pedido y lo
       dibujado son el mismo número —el control no puede mentir— y no existe el
       estado en el que la figura se abre recortada. */
    const zoomEfectivo = Math.min(zoom, zoomQueCabe);

    const tamCarta = useMemo(() => {
        const prop = CANVAS_SIZES.find(c => c.label === (state.canvasSize || '4:3'));
        if (!prop || !prop.w || !prop.h) return null;          // 'Free': ocupa el hueco
        const razon = prop.w / prop.h;
        const base = anchoBase(razon);
        const w = base * zoomEfectivo;
        return { width: `${Math.round(w)}px`, height: `${Math.round(w / razon)}px`, flex: 'none' };
    }, [state.canvasSize, zoomEfectivo]);

    useEffect(() => {
        if (typeof ResizeObserver === 'undefined') return;
        const observadores = [];
        const medir = (el, set) => {
            if (!el) return;
            const ro = new ResizeObserver(([e]) => {
                const { width, height } = e.contentRect;
                set(p => (Math.abs(p.w - width) < 3 && Math.abs(p.h - height) < 3) ? p : { w: width, h: height });
            });
            ro.observe(el);
            observadores.push(ro);
        };
        medir(areaRef.current, setArea);
        medir(cardRef.current, setTamMedido);
        return () => observadores.forEach(o => o.disconnect());
    }, []);

    const modoLayout = useMemo(
        () => resolveLayout(state.layout, hueco.w, hueco.h),
        [state.layout, hueco.w, hueco.h]);

    const retiradas = useMemo(
        () => ((isReportMode || isFullscreen) ? new Set() : calcularRetiradas(hueco.h)),
        [isReportMode, isFullscreen, hueco.h]);

    /* ── Las siete piezas de la tarjeta ──
       Ninguna lleva sangria propia. Antes los bloques de texto metian 50 px por
       la izquierda para alinearse con las etiquetas del eje, y el lienzo no: el
       gráfico se salía 50 px por fuera del texto y la tarjeta se veía
       descuadrada. Ahora todo comparte el padding de la tarjeta y los cantos
       coinciden — que es lo que hace que se lea como UNA figura y no como dos
       cosas apiladas.
       Se declaran aquí y se COLOCAN abajo según el modo de composición, en vez
       de escribirse en el orden del render. Así el orden vive en un solo sitio
       y no hay tres copias del mismo JSX para tres maquetas. */
    const piezas = {
        titulo: (<>
            {/* Title */}
            {state.chartTitle && (
                <h2 style={{
                    textAlign: state.textAlign,
                    margin: `0 0 ${Math.round(state.titleSpacing * escalaTexto)}px 0`,
                    color: 'var(--text-active)',
                    fontSize: `${Math.round(18 * escalaTexto)}px`,
                    fontWeight: '600',
                }}>
                    {renderRichText(state.chartTitle)}
                    {/* QED-like title mark (Sterling): a period in the accent color */}
                    {state.titleMark && <span style={{ color: 'var(--accent-color-user)' }}>.</span>}
                </h2>
            )}
        </>),
        sub: (<>
            {(state.chartSubtitle || inlineLegendItems) && (
                <h3 style={{
                    textAlign: state.textAlign,
                    margin: `0 0 ${Math.round(state.titleSpacing * escalaTexto)}px 0`,
                    color: 'var(--text-muted)',
                    fontSize: `${Math.round(14 * escalaTexto)}px`,
                    fontWeight: '400',
                }}>
                    {state.chartSubtitle ? renderRichText(state.chartSubtitle) : null}
                    {inlineLegendItems && (
                        <>
                            {state.chartSubtitle ? ' ' : null}
                            <InlineLegend
                                items={inlineLegendItems}
                                fontSize={Math.round(14 * escalaTexto)}
                            />
                        </>
                    )}
                </h3>
            )}

            {/* Headline KPI */}
        </>),
        /* En donut la cifra vive en el centro del anillo (donutCenterKpi), asi
           que repetirla en la cabecera sobra: son el mismo numero dos veces. */
        kpi: (<>{state.chartType !== 'donut' && (<>
            <HeadlineOverlay
                headline={state.headline}
                headlineData={headlineData}
                numberFormat={state.numberFormat}
                decimalPlaces={state.decimalPlaces}
                textScale={escalaTexto}
                textAlign={state.textAlign}
            />
        </>)}
        </>),
        lienzo: (<>
            {/* Chart — only mount the ResponsiveContainer when this view is
                actually visible. With keep-alive result tabs the whole
                DataVisualizer stays mounted even while the chart panel is
                display:none; if Recharts' ResponsiveContainer mounts in a
                0×0 (hidden) box it measures 0 and doesn't reliably re-size
                when shown → a blank chart. Gating the mount on isActive means
                it always measures the real, visible size. (Config state lives
                on DataVisualizer, which stays mounted — nothing is lost.) */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '10px', minWidth: '10px', width: '100%', height: '100%' }}>
                {(isActive || isReportMode) && specActual && (
                    <FiguraVega
                        spec={specActual}
                        filas={filasFigura}
                        c={state}
                        colores={activeColors}
                        fuente={fontFamily}
                        escala={escalaTexto}
                        onEstado={setEstadoFigura}
                    />
                )}
            </div>
        </>),
        takeaway: (<>
            {/* Takeaway */}
            {state.takeaway && (
                <div style={{
                    marginTop: `${Math.round(state.titleSpacing * escalaTexto)}px`,
                    color: 'var(--text-secondary)',
                    fontSize: `${Math.round(13 * escalaTexto)}px`,
                    lineHeight: 1.5,
                    borderLeft: '3px solid var(--accent-color-user)',
                    paddingLeft: '10px',
                    textAlign: state.textAlign,
                    whiteSpace: 'pre-wrap',
                }}>{renderRichText(state.takeaway)}</div>
            )}
        </>),
        nota: (<>
            {/* Footnote */}
            {state.chartFootnote && (
                <div style={{
                    textAlign: state.textAlign,
                    marginTop: `${Math.round(state.titleSpacing * escalaTexto)}px`,
                    color: 'var(--text-muted)',
                    fontSize: `${Math.round(12 * escalaTexto)}px`,
                    fontStyle: 'italic',
                    borderTop: '1px solid var(--border-color)',
                    paddingTop: '5px',
                    whiteSpace: 'pre-wrap',
                }}>{state.chartFootnote}</div>
            )}
        </>),
        firma: (<>
            {/* Editorial caption row (Sterling figure shell): Source + signature.
                Mono, muted, split left/right — the publication contract at the foot. */}
            {(state.chartSource || state.signature?.visible) && (
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '12px',
                    flexWrap: 'wrap',
                    marginTop: `${Math.round(state.titleSpacing * escalaTexto)}px`,
                    paddingTop: '5px',
                    borderTop: state.chartFootnote ? 'none' : '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                    fontFamily: 'var(--font-mono, ui-monospace, monospace)',
                    fontSize: `${Math.round(11 * escalaTexto)}px`,
                }}>
                    <span>
                        {state.chartSource && (
                            <><span style={{ color: 'var(--text-secondary)' }}>Source:</span> {state.chartSource}</>
                        )}
                    </span>
                    {state.signature?.visible && (
                        <span style={{ color: 'var(--text-secondary)', textAlign: 'right' }}>
                            {state.signature.author
                                ? `Made by ${state.signature.author} with AmoxSQL`
                                : 'Made with AmoxSQL'}
                        </span>
                    )}
                </div>
            )}
        </>),
    };

    // ─── RENDER ──────────────────────────────────────────────
    return (
        <div ref={raizRef} style={{ display: 'flex', height: '100%', width: '100%', overflow: 'hidden', position: 'relative', fontFamily }}>
            <SaveQueryModal
                isOpen={isSaveModalOpen}
                onClose={() => setIsSaveModalOpen(false)}
                onSave={performSaveConfig}
                initialName={nombreLibre}
                initialFolder={carpetaBase}
                title={saveIntent === 'presentation' ? 'Save Chart — then add to a new presentation' : (recordadoCon ? `Save as a chart linked to ${recordadoCon}` : 'Save as chart')}
                placeholder="my_chart.amoxvis"
                hideDescription={true}
            />

            {/* ━━━ Controls Panel ━━━ */}
            {estrecho && (
                <div className="sf-tira" role="tablist" aria-label="Story Flow stages">
                    {TABS.map(tab => {
                        const IconComp = tab.icon;
                        const activo = encima && activeTab === tab.key;
                        return (
                            <button key={tab.key} type="button" role="tab" aria-selected={activo} title={tab.title}
                                className={`sf-tira-btn${activo ? ' sf-tira-btn--activo' : ''}`}
                                onClick={() => { if (activo) setEncima(false); else { setActiveTab(tab.key); setEncima(true); } }}>
                                <IconComp size={15} />
                            </button>
                        );
                    })}
                </div>
            )}
            {!sinMandos && (!estrecho || encima) && (
                <div ref={panelRef} style={{
                    width: lateral === 'codigo' ? '440px' : '320px', flexShrink: 0, borderRight: '1px solid var(--border-color)',
                    padding: '12px', overflowY: 'auto',
                    ...(estrecho ? { position: 'absolute', left: 44, top: 0, bottom: 0, zIndex: 6, maxWidth: 'calc(100% - 44px)', boxShadow: '8px 0 24px rgba(0, 0, 0, 0.3)' } : {}),
                    backgroundColor: 'var(--panel-bg)',
                    display: 'flex', flexDirection: 'column',
                }}>
                    {/* ── Header ── */}
                    <div className="sf-cabecera" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <h3 className="sf-titulo" style={{
                            margin: 0, fontSize: '12px', fontWeight: '600',
                            color: 'var(--text-active)', textTransform: 'uppercase', letterSpacing: '0.5px'
                        }}>Story Flow</h3>
                        <input type="file" accept=".json,.amoxvis" ref={fileInputRef} style={{ display: 'none' }} onChange={handleLoadConfig} />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {/* Interfaz | Código (Dec-76): la barra lateral cambia de paneles a editor. */}
                            <div className="seg sf-interruptor" role="tablist" aria-label="How to edit the chart">
                                <button type="button" role="tab" aria-selected={lateral === 'paneles'} title="Edit with the panels"
                                    className={`seg-item${lateral === 'paneles' ? ' seg-item--active' : ''}`} onClick={() => setLateral('paneles')}>
                                    <LuSlidersHorizontal size={13} /> <span>Panels</span>
                                </button>
                                <button type="button" role="tab" aria-selected={lateral === 'codigo'} title="Edit the Vega-Lite spec"
                                    className={`seg-item${lateral === 'codigo' ? ' seg-item--active' : ''}`} onClick={() => setLateral('codigo')}>
                                    <LuCode size={13} /> <span>Code</span>
                                </button>
                            </div>
                            {/* Guardar, siempre a la vista: antes estaba al fondo de Export. */}
                            <button
                                onClick={() => { if (onGuardar) onGuardar(); else { setSaveIntent('save'); setIsSaveModalOpen(true); } }}
                                title={onGuardar ? 'Save the chart (Ctrl+S)' : 'Save as chart… — an .amoxvis you can put in a deck, a canvas or share'}
                                className="sf-cabecera-btn">
                                <LuSave size={13} />
                            </button>
                            <button onClick={() => setShowGuide(true)} title="What is Story Flow?" className="sf-cabecera-btn">
                                <LuInfo size={13} />
                            </button>
                            {/* E4: Assist, with the question of the stage you are in. */}
                            {onAsistir && (
                                <MandoAsistirGrafico etapa={lateral === 'codigo' ? null : activeTab} onElegir={onAsistir} />
                            )}
                        </div>
                    </div>

                    {recordadoCon && (
                        <div className="sf-recordado">
                            <LuHistory size={12} />
                            <span title={`This chart is remembered with ${recordadoCon} on this computer. Save it as a chart to put it in a deck, a canvas or share it.`}>
                                Kept with {recordadoCon}
                            </span>
                            {vinculados.length > 0 && (<>
                                <span aria-hidden="true">·</span>
                                <span>Saved as</span>
                                {vinculados.map(v => (
                                    <button key={v.path} type="button" className="sf-recordado-chip" title={`Open ${v.path}`}
                                        onClick={() => onAbrirArchivo && onAbrirArchivo(v.path)}>
                                        <LuChartColumn size={11} /> {v.name}
                                    </button>
                                ))}
                            </>)}
                        </div>
                    )}

                    {lateral === 'codigo' ? (
                        <EditorCodigo
                            spec={specActual}
                            onAplicar={aplicarCodigo}
                            estado={estadoFigura}
                            extras={state.extras}
                        />
                    ) : (<>

                    {/* ── Tab Navigation — segmented control ── */}
                    <div className="seg seg--fill" style={{ marginBottom: '12px' }}>
                        {TABS.map(tab => {
                            const IconComp = tab.icon;
                            return (
                                <button key={tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                    title={tab.title}
                                    className={`seg-item${activeTab === tab.key ? ' seg-item--active' : ''}`}>
                                    <IconComp size={14} />
                                </button>
                            );
                        })}
                    </div>

                    {/* ── Tab hint ── */}
                    {(() => {
                        const cur = TABS.find(t => t.key === activeTab);
                        return cur?.hint ? (
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '-4px 0 10px 0', fontStyle: 'italic' }}>
                                {cur.hint}
                            </div>
                        ) : null;
                    })()}

                    {/* 6.0 (M2): the type chosen for this result, and the way back. */}
                    {sugerido && activeTab === 'type' && state.chartType === sugerido.chartType && (
                        <div className="sf-sugerido" role="status">
                            <span>Suggested: <strong>{sugerido.motivo}</strong></span>
                            <button type="button" onClick={() => { setFields(sugerido.antes); setSugerido(null); }}>Undo</button>
                        </div>
                    )}

                    {/* ── Tab Content ── */}
                    <div style={{ flex: 1, overflowY: 'auto', scrollbarGutter: 'stable', paddingRight: '4px' }}>
                        {activeTab === 'type' && (() => {
                            // Compute the effective visual type including stack mode
                            let effectiveType = state.chartType;
                            if (state.chartType === 'bar' && state.barStackMode === 'stack') effectiveType = 'bar-stacked';
                            else if (state.chartType === 'bar' && state.barStackMode === 'expand') effectiveType = 'bar-100';
                            else if (state.chartType === 'bar-horizontal' && state.barStackMode === 'stack') effectiveType = 'bar-horizontal-stacked';
                            else if (state.chartType === 'bar-horizontal' && state.barStackMode === 'expand') effectiveType = 'bar-horizontal-100';

                            return (
                                <ChartTypeSelector
                                    currentType={effectiveType}
                                    onTypeChange={type => {
                                        // Handle compound types
                                        if (type === 'bar-stacked') setFields({ chartType: 'bar', barStackMode: 'stack' });
                                        else if (type === 'bar-100') setFields({ chartType: 'bar', barStackMode: 'expand' });
                                        else if (type === 'bar-horizontal-stacked') setFields({ chartType: 'bar-horizontal', barStackMode: 'stack' });
                                        else if (type === 'bar-horizontal-100') setFields({ chartType: 'bar-horizontal', barStackMode: 'expand' });
                                        else if (type === 'bubble') setFields({ chartType: 'scatter' });
                                        else setFields({ chartType: type, barStackMode: type === 'bar' || type === 'bar-horizontal' ? 'none' : state.barStackMode });
                                    }}
                                />
                            );
                        })()}

                        {activeTab === 'data' && (
                            <DataPanel
                                state={state}
                                columns={columns}
                                isDateColumn={isDateCol}
                                setField={setField}
                                onYAxisChange={handleYAxisChange}
                            />
                        )}

                        {activeTab === 'format' && (
                            <FormatPanel
                                state={state}
                                setField={setField}
                                finalSeriesKeys={finalSeriesKeys}
                                columns={columns}
                            />
                        )}

                        {activeTab === 'style' && (
                            <ThemePanel
                                state={state}
                                setField={setField}
                                activeColors={activeColors}
                                seriesKeys={finalSeriesKeys}
                                donutData={state.chartType === 'donut' ? processedData : []}
                            />
                        )}

                        {activeTab === 'story' && (
                            <StoryPanel
                                state={state}
                                setField={setField}
                                onGenerateStory={handleGenerateStory}
                                xValues={[...new Set(processedData.map(d => d[state.xAxisKey]))]}
                            />
                        )}

                        {activeTab === 'export' && (
                            <ExportPanel
                                onExport={handleDownload}
                                onExportSvg={handleExportSvg}
                                onExportPptx={handleExportPptx}
                                isExportingPptx={isExportingPptx}
                                onOpenSave={() => { setSaveIntent('save'); setIsSaveModalOpen(true); }}
                                onAddToPresentation={onCreateNew ? () => { setSaveIntent('presentation'); setIsSaveModalOpen(true); } : null}
                                onLoadFile={() => fileInputRef.current.click()}
                                onCopy={handleCopy}
                                onPasteJson={() => setIsPasteJsonOpen(true)}
                                onExportData={handleExportData}
                                onExportarFuera={handleExportarFuera}
                                esVega={specActual?.$schema?.includes('/vega/v')}
                                chartRef={chartRef}
                            />
                        )}
                    </div>

                    {/* Lo escrito en código que los paneles no saben mostrar (Dec-77). */}
                    {extrasDescritos.length > 0 && (
                        <div className="sf-aviso-codigo">
                            <LuBraces size={14} />
                            <div>
                                <p>
                                    <strong>This chart has {extrasDescritos.length === 1 ? 'a setting' : `${extrasDescritos.length} settings`} written in code</strong> that the panels don't show:
                                </p>
                                <ul className="sf-aviso-lista">
                                    {extrasDescritos.slice(0, 4).map(f => <li key={f}>{f}</li>)}
                                    {extrasDescritos.length > 4 && <li>…and {extrasDescritos.length - 4} more</li>}
                                </ul>
                                {confirmarQuitarExtras ? (
                                    <div className="sf-aviso-codigo-acciones">
                                        <span>Remove what was written in code? The panels stay as they are.</span>
                                        <button type="button" className="sf-aviso-btn sf-aviso-btn--peligro" onClick={() => { setField('extras', null); setConfirmarQuitarExtras(false); }}>Remove</button>
                                        <button type="button" className="sf-aviso-btn" onClick={() => setConfirmarQuitarExtras(false)}>Cancel</button>
                                    </div>
                                ) : (
                                    <div className="sf-aviso-codigo-acciones">
                                        <button type="button" className="sf-aviso-btn" onClick={() => setLateral('codigo')}>Show in code</button>
                                        <button type="button" className="sf-aviso-btn" onClick={() => setConfirmarQuitarExtras(true)}>Remove custom code</button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                    </>)}
                </div>
            )}

            {/* ━━━ Chart Area ━━━
                La tarjeta se separa de los bordes del panel. Pegada al ras no se
                leía como tarjeta: el filete y el redondeo quedaban comidos por el
                borde del contenedor y parecía un panel más. El margen es lo que la
                convierte en un objeto sobre una mesa.
                No aplica en modo informe (allí la maqueta la pone el documento) ni
                a pantalla completa, que ya trae sus 40 px. */}
            {/* Columna: el lienzo arriba y su barra debajo. Sin esta columna la
                barra se colocaba como una TERCERA COLUMNA a la derecha del
                gráfico, porque el contenedor de DataVisualizer es una fila
                (panel de opciones | zona del gráfico). */}
            <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div ref={areaRef} style={{
                flex: 1, minHeight: 0, minWidth: 0, display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                overflow: 'auto', padding: (isReportMode || isFullscreen) ? 0 : '12px',
            }}>
            {aPantallaCompleta(<div ref={cardRef} style={{
                ...(tamCarta && !isReportMode && !isFullscreen
                    ? tamCarta
                    : { flex: 1, height: '100%' }),
                display: 'flex', flexDirection: 'column', minWidth: 0,
                position: 'relative',   // ancla de la barra de botones flotante
                backgroundColor: (isReportMode || desnuda) ? 'transparent' : 'var(--chart-bg)',
                overflow: isReportMode ? 'visible' : 'hidden',
                ...((!isReportMode && !isFullscreen) ? { margin: '14px 16px 16px' } : {}),
                // Desnuda: ni fondo, ni filete, ni sombra, ni radio. Los pone la lámina.
                ...(desnuda ? {} : bgStyle),
                ...(desnuda ? {} : borderCss),
                ...(desnuda ? {} : cardCss),
                ...(isFullscreen ? {
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    zIndex: 'var(--z-dialogo)', padding: '40px',
                } : {}),
            }}>
                {!sinMandos && (
                    /* data-export-hide: la fila de botones no sale en la foto. Sin
                       esto, aunque html2canvas ignora los <button>, el contenedor
                       seguiría reservando su alto y el PNG saldría con una banda
                       vacía arriba. */
                    /* Flotante en la esquina, no en el flujo. Si ocupa alto, el
                       aire de arriba depende de si los botones están o no — y en
                       la exportación no están, así que la tarjeta salía con el
                       título pegado al borde. Así el padding manda solo. */
                    <div data-export-hide="true" style={{
                        position: 'absolute', top: '8px', right: '10px', zIndex: 2,
                        display: 'flex', justifyContent: 'flex-end', gap: '8px',
                    }}>
                        {isFullscreen && (
                            <button onClick={() => handleDownload({ label: 'original', width: chartRef.current?.offsetWidth, height: chartRef.current?.offsetHeight })} title="Download Chart as PNG"
                                style={{
                                    background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-muted)',
                                    cursor: 'pointer', padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                                    display: 'flex', alignItems: 'center', gap: '4px',
                                }}>
                                <LuDownload size={14} /> PNG
                            </button>
                        )}
                        <button
                            onClick={() => setIsFullscreen(!isFullscreen)}
                            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                            style={{
                                background: 'transparent', border: 'none', color: 'var(--text-muted)',
                                cursor: 'pointer', padding: '4px', borderRadius: '4px',
                                display: 'flex', alignItems: 'center',
                            }}>
                            {isFullscreen ? <LuMinimize size={18} /> : <LuMaximize size={16} />}
                        </button>
                    </div>
                )}

                <div ref={chartRef} style={{
                    /* El aire interior de la tarjeta. 28 a los lados y no 20: con la
                       tarjeta ya separada del panel, un margen corto hacía que el
                       lienzo tocara casi el filete y se perdía la sensación de
                       figura. A pantalla completa se abre más, que hay sitio. */
                    flex: 1,
                    /* Mismo aire por los cuatro lados. Arriba iba en 10 contra 34
                       de los lados, y el contenido se veía pegado al filete —
                       sobre todo al exportar, donde la barra de botones no sale y
                       ese hueco desaparece del todo. */
                    padding: desnuda
                        ? 0
                        : (isFullscreen
                            ? '48px 48px 40px'
                            : `${Math.round(30 * escalaTexto)}px ${Math.round(34 * escalaTexto)}px ${Math.round(30 * escalaTexto)}px`),
                    display: 'flex', flexDirection: 'column',
                    minHeight: desnuda ? 0 : '300px',
                    fontFamily,
                    // Contain layout/paint so the chart's internal reflow stays local,
                    // without forcing a giant GPU texture (translateZ) — a fullscreen SVG
                    // layer saturates the compositor and makes scrollbars stutter.
                    contain: 'layout paint',
                }}>
                    {componerFigura(modoLayout, piezas, retiradas, (state.headline?.position || 'below') === 'header-right' || modoLayout === 'split-header', desnuda)}
                </div>
            </div>)}
            </div>

            {/* ── Barra del lienzo ──
                La forma a la que se dibuja la figura y el zoom para mirarla de
                cerca. El zoom es solo para VER: no entra en la exportación, que
                usa siempre la proporción elegida aquí. */}
            {!sinMandos && !isFullscreen && (
                <div data-export-hide="true" style={{
                    display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
                    padding: '6px 16px 10px', flex: 'none',
                }}>
                    {enMotor && (
                        <span className="sf-en-motor" title="The result was cut at the row limit, so DuckDB added up the whole query for this chart">
                            Totals from all rows (DuckDB)
                        </span>
                    )}
                    {sumando && !enMotor && (
                        <span className="sf-en-motor" title="The result was cut at the row limit. Until the totals arrive, the chart draws the rows you have.">
                            Adding up all rows…
                            <button type="button" className="sf-en-motor-cancelar" onClick={() => setSinTotales(sqlMotor)}>Cancel</button>
                        </span>
                    )}
                    <span style={{ fontSize: '11px', letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Size</span>
                    <div style={{ display: 'flex', gap: '3px' }}>
                        {CANVAS_SIZES.map(c => (
                            <button key={c.label} onClick={() => setField('canvasSize', c.label)}
                                style={{
                                    background: state.canvasSize === c.label ? 'var(--accent-muted)' : 'transparent',
                                    border: `1px solid ${state.canvasSize === c.label ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                                    color: state.canvasSize === c.label ? 'var(--accent-primary)' : 'var(--text-muted)',
                                    borderRadius: '5px', padding: '3px 8px', fontSize: '11px', cursor: 'pointer',
                                }}>{c.label}</button>
                        ))}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginLeft: 'auto' }}>
                        <span style={{ fontSize: '11px', letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Zoom</span>
                        <input type="range" min={40} max={220} step={5}
                            value={Math.round(zoomEfectivo * 100)}
                            onChange={e => setZoom(Number(e.target.value) / 100)}
                            style={{ width: '120px', accentColor: 'var(--accent-primary)' }} />
                        <button onClick={() => setZoom(zoomEfectivo >= zoomQueCabe - 0.01 ? 1 : zoomQueCabe)}
                            title={zoomEfectivo >= zoomQueCabe - 0.01 ? 'Back to actual size (100 %)' : 'Ajustar al hueco'}
                            style={{
                                background: 'transparent', border: '1px solid var(--border-color)',
                                color: 'var(--text-muted)', borderRadius: '5px', padding: '3px 7px',
                                fontSize: '11px', cursor: 'pointer', fontFamily: 'var(--font-mono)',
                                minWidth: '48px',
                            }}>{Math.round(zoomEfectivo * 100)}%</button>
                    </div>
                </div>
            )}
            </div>

            {showGuide && (
                <div onClick={() => setShowGuide(false)} style={{ position: 'fixed', inset: 0, background: 'var(--overlay-bg)', zIndex: 'var(--z-dialogo-encima)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
                    <div onClick={e => e.stopPropagation()} style={{ position: 'relative', background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: '12px', width: '100%', maxWidth: '560px', maxHeight: '80vh', overflowY: 'auto', padding: '20px 22px' }}>
                        <button onClick={() => setShowGuide(false)} title="Close"
                            style={{ position: 'absolute', top: '12px', right: '12px', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}>
                            <LuX size={18} />
                        </button>
                        <h2 style={{ margin: '0 0 12px', fontSize: '15px', color: 'var(--text-active)', display: 'flex', alignItems: 'center', gap: '7px' }}>
                            <LuInfo size={16} /> Story Flow
                        </h2>
                        <StoryFlowGuide />
                    </div>
                </div>
            )}

            <PasteJsonModal
                isOpen={isPasteJsonOpen}
                onClose={() => setIsPasteJsonOpen(false)}
                onApply={(cfg) => { loadConfig(cfg); setAlertData({ isOpen: true, title: 'Chart applied', type: 'success', message: 'The pasted chart now draws this result.' }); }}
                columns={columns}
            />

            <AlertDialog
                isOpen={alertData.isOpen}
                onClose={() => setAlertData(prev => ({ ...prev, isOpen: false }))}
                title={alertData.title || 'Chart'}
                message={alertData.message}
                type={alertData.type || 'error'}
            />
        </div>
    );
});

DataVisualizer.displayName = 'DataVisualizer';

export default DataVisualizer;
