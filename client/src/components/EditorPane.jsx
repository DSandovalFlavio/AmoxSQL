import { API_BASE } from '../api.js';
import React, { useState, useRef, useEffect, useCallback, lazy, Suspense, memo } from 'react';
import { LuPlay, LuHourglass, LuExternalLink, LuActivity, LuSave, LuChevronDown, LuCode, LuFilePlus, LuFolder, LuSquare, LuHistory, LuFileDown, LuGitBranch, LuPresentation, LuShare2, LuLayoutDashboard, LuSparkles, LuWrench } from "react-icons/lu";
import DebugResultModal from './DebugResultModal';
import SqlEditor from './SqlEditor';
import ResultsTable from './ResultsTable';
import FalloDeInterfaz from './FalloDeInterfaz';
import ScriptRunSummary from './ScriptRunSummary';
import ExportDataModal from './ExportDataModal';
import ExportAiContextModal from './ExportAiContextModal';
import { VariablesToggle, VariablesPanel, resolveVariables } from './VariablesBar';
import { idiomaDe } from '../utils/tiposDeArchivo';
import { rutaDeArchivoSoltado } from '../utils/archivoSoltado';

// Lazy pane types (G10): each of these pulls a heavy dependency tree
// (Recharts, mermaid/katex/highlight via MarkdownPreview, @xyflow/react…).
// SqlEditor + ResultsTable stay eager — they are the default editor path.
const ErDiagram = lazy(() => import('./ErDiagram'));
const DbtLineageGraph = lazy(() => import('./DbtLineageGraph'));
const AmoxvisPane = lazy(() => import('./AmoxvisPane'));
const MarkdownEditor = lazy(() => import('./MarkdownEditor'));
const DeckEditor = lazy(() => import('./deck/DeckEditor'));
const DiagramEditor = lazy(() => import('./diagram/DiagramEditor'));
const LienzoEditor = lazy(() => import('./lienzo/LienzoEditor'));
const ChainEditor = lazy(() => import('./chains/ChainEditor'));
const TextEditor = lazy(() => import('./TextEditor'));
const CuadernoEditor = lazy(() => import('./cuaderno/CuadernoEditor'));
import AiDivingPanel from './ai/AiDivingPanel';
import BarraModelo from './dbt/BarraModelo';
import { textoAmoxvis, mismoGrafico } from './DataVisualizer/vega/figura';
import { guardarBorrador } from '../utils/borradorGrafico';
import { reescribirLambdas, esErrorDeFlecha } from '../utils/lambdas';
import { editorDe } from '../utils/memoriaDePestana';
import { emitir } from '../eventos.js';

import { Cargando } from './base/Estados';
// Discreet fallback while a lazy pane chunk loads (matches ChainEditor's style)
/**
 * Los resultados de UNA pestaña. La configuración del gráfico se toma al
 * montar y después manda el propio gráfico: dársela en vivo la recargaba con
 * cada aviso y se comía lo que se cambiaba entre aviso y aviso. Antes se montaba
 * con `initialChartConfig` y se guardaba en `chartConfig`, así que al volver de
 * otra pestaña el gráfico salía de fábrica (Dec-79).
 */
const ResultadosDePestana = ({ tab, ...resto }) => {
    const [inicial] = useState(() => tab.chartConfig || tab.initialChartConfig || null);
    return (
        <FalloDeInterfaz compacto>
            <ResultsTable initialChartConfig={inicial} initialViewMode={tab.viewMode} clavePestana={tab.id} {...resto} />
        </FalloDeInterfaz>
    );
};

const PaneLoading = ({ label = 'Loading…' }) => (
    <Cargando texto={label} />
);

const formatTimeAgo = (date) => {
    if (!date) return '—';
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    if (diff < 5) return 'just now';
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// "Edited Xs ago · Ran Xs ago" label. Timestamps live in refs (updated in the
// edit/run handlers, no setState per keystroke); this tiny memoized component
// owns a low-frequency tick so only IT re-renders to refresh the label.
const PaneTimestamps = memo(({ lastEditRef, lastRunRef }) => {
    const [, setTick] = useState(0);
    useEffect(() => {
        const id = setInterval(() => setTick(t => t + 1), 10000);
        return () => clearInterval(id);
    }, []);
    return (
        <span className="ep-action-timestamps">
            Edited {formatTimeAgo(lastEditRef.current)} · Ran {formatTimeAgo(lastRunRef.current)}
        </span>
    );
});

const EditorPane = ({
    paneId,
    tabs,
    activeTabId,
    onTabClick,
    onPaneFocus,      // () -> mark this pane active even when it has no tabs
    onTabClose,
    onContentChange, // (tabId, newContent)
    onConversationChange, // (tabId, convId, { name?, espera? }) — Deep Dive: remember the conversation without marking dirty
    onRunQuery,      // (tabId, queryToRun) -> returns Promise<Result>
    onSave,           // Trigger save needed? Actually App handles save button. This is just for internal updates.
    onAnalyze,
    onDbChange,
    onDragStart,
    onReorder,
    onFileDrop,       // (filePath) -> handle dropped file
    onArchivoSoltado, // (ruta) -> un archivo arrastrado desde el explorador (6.0, M11)
    isActive,
    theme,
    editorLayout,
    editorSettings,
    variables,
    onVariablesChange,
    onCreateNew,      // (type) -> create new file from TabBar
    onRequestSaveAs,  // () -> open save-as modal
    showAiSidebar,    // boolean — AI sidebar visible?
    onToggleAi,       // () -> toggle AI sidebar
    onOpenFile,       // (filePath) -> open a file in a new tab (used by ChainEditor)
    onBuscarProyecto, // abre el panel de busqueda del proyecto (editor de markdown)
    onAbrirDiagrama,  // ({archivo, indice, original, mermaid}) -> abre AmoxDiagram sobre un bloque de ESTE documento
    availableTables,  // Data Diving only
    onExportNotebook, // Data Diving only
    onExportAmoxvis, // Data Diving chart export
    onCancelQuery,    // (tabId) -> cancel that tab's query, running or waiting
    onAbrirEmergente, // (tabId) -> open that tab's results in their own window
    onShowHistory,    // () -> navigate left sidebar to 'history' tab
    onOpenAmoxvisAsSql, // (tab) -> switch amoxvis tab to SQL editor mode
    onPersistUiState, // (pane, tabId, patch) -> persist view state to the tab (for AI session-awareness)
    resultsRatio = 0.35,       // 0-1 share of the pane the results panel takes (height when horizontal, width when vertical) — owned by LayoutManager so two split panes can link
    onResultsRatioChange,      // (ratio) -> commit the new ratio, called once on drag-release, never per mousemove
    splitEnabled,              // boolean — split view is on (gates the "Comparar con el otro panel" button)
    onGetOtherPaneResults,     // (paneId) -> {data, label} | null — on-demand snapshot of the OTHER pane's current results, NOT a reactive prop (see LayoutManager's getOtherPaneResults)
}) => {
    const isVertical = editorLayout === 'vertical';

    const isResizing = useRef(false);
    const containerRef = useRef(null);
    const ghostRef = useRef(null);

    // CTE Debug State
    const [debugModalOpen, setDebugModalOpen] = useState(false);
    const [debugCteName, setDebugCteName] = useState(null);
    const [debugResult, setDebugResult] = useState(null);
    const [debugQuery, setDebugQuery] = useState('');

    // File Drop State
    const [showDropZone, setShowDropZone] = useState(false);
    const dropCounterRef = useRef(0);

    const activeTab = tabs.find(t => t.id === activeTabId);
    // Latest active tab, readable from stable callbacks/getters without
    // changing their identity per keystroke (G4).
    const activeTabRef = useRef(null);
    activeTabRef.current = activeTab;

    // Action bar state (must be before any early return)
    const [showSaveMenu, setShowSaveMenu] = useState(false);
    const [showExport, setShowExport] = useState(false);
    const [showAiMeta, setShowAiMeta] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const saveMenuRef = useRef(null);
    const exportMenuRef = useRef(null);
    // Edit/run timestamps as refs — updating them must NOT re-render the pane
    // on every keystroke; PaneTimestamps refreshes the label on its own tick.
    const lastEditTimeRef = useRef(null);
    const lastRunTimeRef = useRef(null);
    // De la pestaña, como la altura: abrir las variables en una no las abre en otra.
    const varsExpanded = !!activeTab?.variablesAbiertas;
    const setVarsExpanded = (abiertas) => {
        if (activeTab && onPersistUiState) onPersistUiState(paneId, activeTab.id, { variablesAbiertas: abiertas });
    };

    // Close save dropdown on outside click
    useEffect(() => {
        if (!showSaveMenu) return;
        const handler = (e) => {
            if (saveMenuRef.current && !saveMenuRef.current.contains(e.target)) setShowSaveMenu(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showSaveMenu]);

    // Close export dropdown on outside click
    useEffect(() => {
        if (!showExportMenu) return;
        const handler = (e) => {
            if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) setShowExportMenu(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showExportMenu]);

    // La emergente es de la pestaña (Dec-86): LayoutManager la abre, la actualiza
    // con las ejecuciones de esa pestaña y sabe cuándo se cierra.
    const handlePopout = useCallback(() => {
        const tab = activeTabRef.current;
        if (tab?.results) onAbrirEmergente?.(tab.id);
    }, [onAbrirEmergente]);

    // Stable getter for the live editor content — passed to ResultsTable instead
    // of the content string itself, so its memo survives keystrokes (G4).
    const getCurrentEditorQuery = useCallback(() => activeTabRef.current?.content || '', []);

    // Stable wrapper around the on-demand getter — paneId never changes for a
    // mounted EditorPane instance and onGetOtherPaneResults is itself stable,
    // so this identity never changes either (keeps ResultsTable's memo intact).
    const handleGetOtherPaneResults = useCallback(
        () => (onGetOtherPaneResults ? onGetOtherPaneResults(paneId) : null),
        [onGetOtherPaneResults, paneId]
    );

    // Resizing Logic specific to this pane
    const startResizing = (e) => {
        e.preventDefault();
        isResizing.current = true;
        document.body.style.cursor = isVertical ? 'col-resize' : 'row-resize';
        document.body.style.userSelect = 'none';

        if (ghostRef.current && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            ghostRef.current.style.display = 'block';
            if (isVertical) {
                ghostRef.current.style.left = `${e.clientX - rect.left}px`;
                ghostRef.current.style.top = '0px';
                ghostRef.current.style.width = '4px';
                ghostRef.current.style.height = '100%';
            } else {
                ghostRef.current.style.top = `${e.clientY - rect.top}px`;
                ghostRef.current.style.left = '0px';
                ghostRef.current.style.height = '4px';
                ghostRef.current.style.width = '100%';
            }
        }
    };

    const stopResizing = (e) => {
        if (!isResizing.current) return;
        isResizing.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';

        if (ghostRef.current) {
            ghostRef.current.style.display = 'none';
        }

        const container = containerRef.current;
        if (!container || !onResultsRatioChange) return;
        const rect = container.getBoundingClientRect();

        if (isVertical) {
            // Vertical layout: resize width from the right
            const newWidth = rect.right - e.clientX;
            const clamped = Math.min(Math.max(newWidth, 200), Math.max(200, rect.width - 200));
            if (rect.width > 0) onResultsRatioChange(clamped / rect.width);
        } else {
            // Horizontal layout (default): resize height relative to the container, not window
            const newHeight = rect.bottom - e.clientY;
            const maxHeight = rect.height * 0.80; // Never exceed 80% of the container
            const clamped = Math.min(Math.max(newHeight, 50), maxHeight);
            if (rect.height > 0) onResultsRatioChange(clamped / rect.height);
        }
    };

    const resize = (e) => {
        if (!isResizing.current) return;
        if (ghostRef.current && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            if (isVertical) {
                ghostRef.current.style.left = `${e.clientX - rect.left}px`;
            } else {
                ghostRef.current.style.top = `${e.clientY - rect.top}px`;
            }
        }
    };

    useEffect(() => {
        window.addEventListener('mousemove', resize);
        window.addEventListener('mouseup', stopResizing);
        return () => {
            window.removeEventListener('mousemove', resize);
            window.removeEventListener('mouseup', stopResizing);
        };
    }, [isVertical]);

    const handleDebugCte = async (cteName, content) => {
        // Reuse logic from NotebookCell? Ideally this logic should be a shared utility.
        // For now, duplicate logic (simplified)

        let query = content || activeTab.content;

        setDebugCteName(cteName);
        setDebugModalOpen(true);
        setDebugResult(null);

        try {
            console.log("Debugging CTE:", cteName);

            const cteStartRegex = new RegExp(`\\b${cteName}\\s+AS\\s*\\(`, 'i');
            const match = cteStartRegex.exec(query);

            console.log("Regex:", cteStartRegex);
            console.log("Match Result:", match);

            if (!match) {
                console.error("Match failed. Content slice searching for:", cteName);
                throw new Error("Could not find CTE definition.");
            }

            let parenCount = 0;
            let foundStart = false;
            let cutIndex = -1;

            for (let i = match.index; i < query.length; i++) {
                if (query[i] === '(') {
                    parenCount++;
                    foundStart = true;
                } else if (query[i] === ')') {
                    parenCount--;
                    if (foundStart && parenCount === 0) {
                        cutIndex = i + 1;
                        break;
                    }
                }
            }

            if (cutIndex === -1) throw new Error("Could not parse CTE bounds.");

            const partialQuery = query.substring(0, cutIndex);
            const debugQ = `${partialQuery} SELECT * FROM ${cteName} LIMIT 100`;
            setDebugQuery(debugQ);

            const response = await fetch(`${API_BASE}/api/query`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: debugQ }),
            });
            const data = await response.json();

            if (response.ok) {
                setDebugResult({ data: data.data, types: data.types, executionTime: data.executionTime });
            } else {
                setDebugResult({ error: data.error });
            }

        } catch (e) {
            setDebugResult({ error: e.message });
        }
    };

    // Una pestaña sin archivo que se guarda como .sql se lleva su gráfico: el
    // borrador empieza a recordarse con el archivo nuevo, sin esperar a que se
    // vuelva a tocar el gráfico.
    const rutaPreviaRef = useRef({});
    useEffect(() => {
        if (!activeTab) return;
        const ruta = activeTab.path || null;
        const previa = rutaPreviaRef.current[activeTab.id];
        rutaPreviaRef.current[activeTab.id] = ruta;
        if (previa === undefined || previa === ruta || !ruta || !/\.sql$/i.test(ruta) || activeTab.type !== 'sql') return;
        const grafico = activeTab.chartConfig || activeTab.initialChartConfig;
        if (grafico || activeTab.viewMode) {
            guardarBorrador(ruta, { ...(grafico ? { grafico } : {}), ...(activeTab.viewMode ? { vista: activeTab.viewMode } : {}) });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab?.id, activeTab?.path]);

    if (!activeTab) {
        return (
            <div
                className="ep-container"
                onClickCapture={() => onPaneFocus && onPaneFocus()}
            >
                <div className="ep-empty-state">
                    <p className="ep-empty-subtitle">Create a new file to get started</p>
                    <div className="ep-empty-cards">
                        <button className="ep-empty-card" onClick={() => onCreateNew && onCreateNew('sql')}>
                            <LuCode size={24} />
                            <span className="ep-empty-card-title">SQL query</span>
                            <span className="ep-empty-card-desc">Write and execute SQL</span>
                        </button>
                        <button className="ep-empty-card" onClick={() => onCreateNew && onCreateNew('notebook')}>
                            <LuFilePlus size={24} />
                            <span className="ep-empty-card-title">SQL notebook</span>
                            <span className="ep-empty-card-desc">Cells with code & markdown</span>
                        </button>
                        {/* Los estudios tenian el mismo hueco que el menu del "+":
                            se podian crear desde hacia tiempo, pero aqui no se
                            ofrecian. Mismos iconos que el explorador de archivos. */}
                        <button className="ep-empty-card" onClick={() => onCreateNew && onCreateNew('sqlchain')}>
                            <LuGitBranch size={24} />
                            <span className="ep-empty-card-title">Data Flow</span>
                            <span className="ep-empty-card-desc">Pipelines as connected steps</span>
                        </button>
                        <button className="ep-empty-card" onClick={() => onCreateNew && onCreateNew('amoxdeck')}>
                            <LuPresentation size={24} />
                            <span className="ep-empty-card-title">Report Flow</span>
                            <span className="ep-empty-card-desc">Slides from your analyses</span>
                        </button>
                        {/* Esta tarjeta faltaba, y no estaba en la lista de diez
                            sitios del plan: es la PRIMERA pantalla de un proyecto
                            recién abierto, donde todavía no hay barra de pestañas
                            en la que buscar el «+». */}
                        {/* 5.15: el Canvas, para pensar un análisis en un lienzo. */}
                        <button className="ep-empty-card" onClick={() => onCreateNew && onCreateNew('amoxcanvas')}>
                            <LuLayoutDashboard size={24} />
                            <span className="ep-empty-card-title">Canvas</span>
                            <span className="ep-empty-card-desc">Sources, queries and notes, connected</span>
                        </button>
                        <button className="ep-empty-card" onClick={() => onCreateNew && onCreateNew('amoxdiagram')}>
                            <LuShare2 size={24} />
                            <span className="ep-empty-card-title">Diagram</span>
                            <span className="ep-empty-card-desc">Architectures and processes</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const isNotebook = activeTab.name.endsWith('.sqlnb') || activeTab.type === 'sqlnb';
    const isChain = activeTab.name.endsWith('.sqlchain') || activeTab.type === 'sqlchain';
    const isErDiagram = activeTab.type === 'er-diagram';
    const isDbtLineage = activeTab.type === 'dbt-lineage';
    const isDataDiving = activeTab.type === 'datadiving';
    const isAmoxvis = activeTab.type === 'amoxvis';
    const isMarkdown = activeTab.type === 'md' || activeTab.name?.endsWith('.md');
    const isDeck = activeTab.type === 'amoxdeck' || activeTab.name?.endsWith('.amoxdeck');
    const isDiagram = activeTab.type === 'amoxdiagram' || activeTab.name?.endsWith('.amoxdiagram');
    const isCanvas = activeTab.type === 'amoxcanvas' || activeTab.name?.endsWith('.amoxcanvas');
    /**
     * Texto llano. **Aquí cae todo lo que antes se declaraba SQL por descarte**:
     * un `.yml`, un `.py`, un `.json` de configuración, un archivo sin
     * extensión. No lleva `endsWith` como sus vecinos porque la lista sería la
     * de todo lo que existe; lo decide `tiposDeArchivo`, que es quien puso el
     * tipo en la pestaña.
     */
    const isTexto = activeTab.type === 'texto';
    // La consulta de ESTA pestaña; la de otra no le cambia nada aquí (Dec-84).
    const ejecucion = activeTab.ejecucion || null;
    const isRunning = !!ejecucion;
    const enEmergente = !!activeTab.emergente;
    // Con el resultado en su ventana, el panel se recoge igual que sin resultados:
    // un aviso que ocupaba media pantalla le quitaba el sitio al código (Dec-87).
    const resultadosVacios = enEmergente
        || (!activeTab.results && !activeTab.resultsError && !activeTab.scriptRun && !isRunning);

    // Track last edit time on content change — ref only, no setState per keystroke
    const handleContentChangeWithTimestamp = (tabId, newContent) => {
        lastEditTimeRef.current = new Date();
        onContentChange(tabId, newContent);
    };

    // Track last run time
    // 5.12 (I2): Ctrl+clic en ref('x') / source('a', 'b') abre el archivo que lo define.
    const irADbt = async (destino) => {
        const qs = destino.ref ? `ref=${encodeURIComponent(destino.ref)}` : `source=${encodeURIComponent(destino.source)}`;
        try {
            const r = await fetch(`${API_BASE}/api/dbt/definicion?${qs}`);
            const d = await r.json();
            if (r.ok && d.archivo && onOpenFile) onOpenFile(d.archivo);
        } catch { /* sin servidor: nada */ }
    };

    const handleRunWithTimestamp = async (tabId, query) => {
        lastRunTimeRef.current = new Date();
        return onRunQuery(tabId, query);
    };

    // El gráfico de un .sql guardado se recuerda con el archivo (Dec-79). Una
    // pestaña sin archivo lo conserva mientras está abierta; una con
    // procedencia escribe en otro archivo y no es «este .sql».
    const recordarGrafico = !!(activeTab && activeTab.type === 'sql' && activeTab.path
        && /\.sql$/i.test(activeTab.path) && !activeTab.procedencia);

    // The doors to Assist from the error and the results (plan del Assistant, E2).
    // App opens the panel; the panel turns the action into the question.
    const asistir = (accion) => emitir('amox_asistir', { accion, tabId: activeTab.id });

    // 6.0 (Dec-67): DuckDB 2 rejects `x -> …`; the editor offers to write `lambda x: …`.
    // One edit in Monaco, so Ctrl+Z gives the old text back.
    const reescribirFlechas = () => {
        const { sql: nuevo, cambios } = reescribirLambdas(activeTab.content || '');
        if (!cambios) return;
        const ed = editorDe(activeTab.id);
        const modelo = ed?.getModel?.();
        if (modelo) {
            ed.pushUndoStop();
            ed.executeEdits('amox-lambdas', [{ range: modelo.getFullModelRange(), text: nuevo }]);
            ed.pushUndoStop();
        } else {
            onContentChange(activeTab.id, nuevo);
        }
    };
    const flechas = activeTab.resultsError && esErrorDeFlecha(activeTab.resultsError)
        ? reescribirLambdas(activeTab.content || '').cambios : 0;

    // Results panel content (shared between both layouts)
    const resultsContent = (
        <>
            {ejecucion?.estado === 'en_espera' && (
                <div className="ep-espera" role="status">
                    <LuHourglass size={14} />
                    <span>Waiting for <strong>{ejecucion.tras}</strong> to finish. Queries run one at a time.</span>
                    <button type="button" onClick={() => onCancelQuery(activeTab.id)}>Cancel</button>
                </div>
            )}

            {activeTab.resultsError && (
                <div className="ep-error">
                    <span className="ep-error-texto">Error: {activeTab.resultsError}</span>
                    {flechas > 0 && (
                        <button type="button" className="ep-error-asistir" onClick={reescribirFlechas}
                            title="DuckDB 2 writes lambdas as lambda x: … — rewrite the arrows in this query">
                            <LuWrench size={12} /> Rewrite {flechas === 1 ? 'the lambda' : `${flechas} lambdas`}
                        </button>
                    )}
                    {/* E2: the error is a door to Assist — it already knows the error and the query. */}
                    {activeTab.type === 'sql' && activeTab.path && (
                        <button type="button" className="ep-error-asistir" onClick={() => asistir('arreglar_error')}>
                            <LuWrench size={12} /> Fix with Assist
                        </button>
                    )}
                </div>
            )}

            {activeTab.scriptRun && <ScriptRunSummary scriptRun={activeTab.scriptRun} compact={!!activeTab.results} />}

            {activeTab.results && (
                <>
                    {!enEmergente && (
                        <ResultadosDePestana
                            key={activeTab.id}
                            tab={activeTab}
                            data={activeTab.results.data}
                            types={activeTab.results.types}
                            executionTime={activeTab.results.executionTime}
                            query={activeTab.resultsQuery || activeTab.content}
                            sourcePath={activeTab.type === 'sql' ? activeTab.path : null}
                            currentEditorQuery={getCurrentEditorQuery}
                            onCreateNew={onCreateNew}
                            onDbChange={onDbChange}
                            editorSettings={editorSettings}
                            onPopout={handlePopout}
                            truncated={activeTab.results.truncated}
                            rowLimit={activeTab.results.rowLimit}
                            /* Lift view state to the tab so the AI assistant knows
                               which surface the user is on and what chart they're
                               building (session-awareness). View state only — no dirty. */
                            onViewModeChange={(m) => {
                                if (recordarGrafico && m !== (activeTab.viewMode || 'table')) guardarBorrador(activeTab.path, { vista: m });
                                if (onPersistUiState) onPersistUiState(paneId, activeTab.id, { viewMode: m });
                            }}
                            onConfigChange={(cfg) => {
                                if (recordarGrafico) guardarBorrador(activeTab.path, { grafico: cfg });
                                if (onPersistUiState) onPersistUiState(paneId, activeTab.id, { chartConfig: cfg });
                            }}
                            recordadoCon={recordarGrafico ? activeTab.name : null}
                            onAbrirArchivo={onOpenFile}
                            onAsistir={activeTab.type === 'sql' && activeTab.path ? asistir : undefined}
                            splitEnabled={splitEnabled}
                            onGetOtherPaneResults={handleGetOtherPaneResults}
                        />
                    )}

                    {enEmergente && (
                        <div className="ep-emergente" role="status">
                            <LuExternalLink size={14} />
                            <span>Results are in a separate window.</span>
                            <button type="button" onClick={() => window.electronAPI?.focusPopout?.(activeTab.id)}>Show</button>
                            <button type="button" onClick={() => window.electronAPI?.closePopout?.(activeTab.id)}>Bring back</button>
                        </div>
                    )}
                </>
            )}

            {!activeTab.results && !activeTab.resultsError && !activeTab.scriptRun && (
                <div className="ep-no-results">
                    {ejecucion?.estado === 'corriendo' ? 'Running…' : (ejecucion ? null : 'Run query (Ctrl+Enter) to see results.')}
                </div>
            )}
        </>
    );

    return (
        <div
            className="ep-container"
            // An empty pane has no activeTabId, so onTabClick (which also flips
            // activePane as a side effect) had nothing to fire — clicking into
            // an empty pane could never make it the active one. onPaneFocus
            // covers that case directly.
            onClickCapture={() => {
                if (activeTabId && onTabClick) onTabClick(activeTabId);
                else if (onPaneFocus) onPaneFocus();
            }}
            onDragEnter={(e) => {
                if (e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes('application/x-amox-archivo')) {
                    e.preventDefault();
                    dropCounterRef.current++;
                    setShowDropZone(true);
                }
            }}
            onDragOver={(e) => {
                if (e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes('application/x-amox-archivo')) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'copy';
                }
            }}
            onDragLeave={(e) => {
                dropCounterRef.current--;
                if (dropCounterRef.current <= 0) {
                    dropCounterRef.current = 0;
                    setShowDropZone(false);
                }
            }}
            onDrop={(e) => {
                e.preventDefault();
                dropCounterRef.current = 0;
                setShowDropZone(false);
                const delExplorador = e.dataTransfer.getData('application/x-amox-archivo');
                if (delExplorador) { onArchivoSoltado?.(delExplorador); return; }
                const files = e.dataTransfer.files;
                if (files && files.length > 0 && onFileDrop) {
                    for (const file of files) {
                        onFileDrop(rutaDeArchivoSoltado(file));
                    }
                }
            }}
        >
            <div ref={containerRef} className="ep-inner">

                {/* Content Area */}
                {isAmoxvis ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`} style={{ backgroundColor: 'var(--surface-base)' }}>
                        <Suspense fallback={<PaneLoading />}>
                            <AmoxvisPane
                                key={activeTab.id}
                                tab={activeTab}
                                onActualizarPestana={onPersistUiState ? (cambios) => onPersistUiState(paneId, activeTab.id, cambios) : undefined}
                                onRunQuery={onRunQuery}
                                onSave={onSave}
                                onOpenAsSql={(tab) => onOpenAmoxvisAsSql && onOpenAmoxvisAsSql(tab)}
                                onConfigChange={(config) => {
                                    // Story Flow avisa también al dibujar por primera vez; si el
                                    // archivo queda igual, la pestaña no tiene cambios.
                                    const texto = textoAmoxvis(config);
                                    if (!mismoGrafico(texto, activeTab.content)) onContentChange(activeTab.id, texto);
                                }}
                                onCreateNew={onCreateNew}
                            />
                        </Suspense>
                    </div>
                ) : isDataDiving ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`} style={{ backgroundColor: 'var(--surface-base)' }}>
                        <AiDivingPanel
                            key={activeTab.id}
                            width="100%"
                            onRunSql={(sql) => onCreateNew && onCreateNew('sql', sql)}
                            onExportNotebook={onExportNotebook}
                            onExportAmoxvis={onExportAmoxvis}
                            onOpenFile={onOpenFile}
                            availableTables={availableTables}
                            startConversationId={activeTab?.content || null}
                            onConversationChange={(cid, nombre) => onConversationChange?.(activeTab.id, cid, nombre ? { name: nombre } : {})}
                            onEsperaChange={(espera) => onConversationChange?.(activeTab.id, null, { espera })}
                        />
                    </div>
                ) : isErDiagram ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`} style={{ backgroundColor: 'var(--surface-base)' }}>
                        <Suspense fallback={<PaneLoading />}>
                            <ErDiagram schema={activeTab.content || ''} onCreateTab={(ddl) => onCreateNew('sql', ddl)} />
                        </Suspense>
                    </div>
                ) : isDbtLineage ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`} style={{ backgroundColor: 'var(--surface-base)', height: '100%' }}>
                        <Suspense fallback={<PaneLoading />}>
                            <DbtLineageGraph onFileOpen={onOpenFile} />
                        </Suspense>
                    </div>
                ) : isChain ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`}>
                        <Suspense fallback={<Cargando texto="Loading Data Flow…" />}>
                            <ChainEditor
                                key={activeTab.id}
                                content={activeTab.content}
                                onChange={(val) => onContentChange(activeTab.id, val)}
                                filePath={activeTab.path || null}
                                onOpenFile={onOpenFile}
                                onSave={onSave}
                                tabId={activeTab.id}
                            />
                        </Suspense>
                    </div>
                ) : isDeck ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`}>
                        <Suspense fallback={<PaneLoading />}>
                        <DeckEditor
                            key={activeTab.id}
                            content={activeTab.content}
                            onChange={(val) => handleContentChangeWithTimestamp(activeTab.id, val)}
                            onSave={onSave}
                            onRequestSaveAs={onRequestSaveAs}
                            theme={theme}
                            editorSettings={editorSettings}
                            onToggleAi={onToggleAi}
                            showAiSidebar={showAiSidebar}
                            isActive={isActive}
                            onOpenFile={onOpenFile}
                            tabId={activeTab.id}
                            filePath={activeTab.path}
                        />
                        </Suspense>
                    </div>
                ) : isCanvas ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`}>
                        <Suspense fallback={<PaneLoading />}>
                            <LienzoEditor
                                key={activeTab.id}
                                content={activeTab.content}
                                onChange={(val) => handleContentChangeWithTimestamp(activeTab.id, val)}
                                onSave={onSave}
                                theme={theme}
                                editorSettings={editorSettings}
                                isActive={isActive}
                                filePath={activeTab.path || null}
                                onCreateNew={onCreateNew}
                                tabId={activeTab.id}
                            />
                        </Suspense>
                    </div>
                ) : isDiagram ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`}>
                        <Suspense fallback={<PaneLoading />}>
                        <DiagramEditor
                            key={activeTab.id}
                            content={activeTab.content}
                            onChange={(val) => handleContentChangeWithTimestamp(activeTab.id, val)}
                            onSave={onSave}
                            onRequestSaveAs={onRequestSaveAs}
                            theme={theme}
                            filePath={activeTab.path || null}
                            isDirty={!!activeTab.dirty}
                            // De dónde viene el diagrama cuando se abrió desde un
                            // markdown. Lo rellena la fase 3; hasta entonces toda
                            // pestaña es un archivo propio.
                            procedencia={activeTab.procedencia || null}
                            onOpenFile={onOpenFile}
                            tabId={activeTab.id}
                        />
                        </Suspense>
                    </div>
                ) : isMarkdown ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`}>
                        <Suspense fallback={<PaneLoading />}>
                        <MarkdownEditor
                            key={activeTab.id}
                            tabId={activeTab.id}
                            content={activeTab.content}
                            onChange={(val) => handleContentChangeWithTimestamp(activeTab.id, val)}
                            onSave={onSave}
                            onRequestSaveAs={onRequestSaveAs}
                            theme={theme}
                            editorSettings={editorSettings}
                            onToggleAi={onToggleAi}
                            showAiSidebar={showAiSidebar}
                            isActive={isActive}
                            onOpenFile={onOpenFile}
                            onBuscarProyecto={onBuscarProyecto}
                            filePath={activeTab.path || null}
                            isDirty={!!activeTab.dirty}
                            onAbrirDiagrama={onAbrirDiagrama}
                        />
                        </Suspense>
                    </div>
                ) : isTexto ? (
                    /* Sin panel de resultados y sin barra de ejecutar: no es un
                       recorte, es el arreglo. Lo que había era la promesa de que
                       un archivo de configuración se podía correr. */
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`}>
                        <Suspense fallback={<PaneLoading />}>
                            <TextEditor
                                key={activeTab.id}
                                tab={activeTab}
                                onChange={(val) => handleContentChangeWithTimestamp(activeTab.id, val)}
                                editorSettings={editorSettings}
                            />
                        </Suspense>
                    </div>
                ) : isNotebook ? (
                    <div className={`ep-notebook-wrapper${isActive ? ' active' : ''}`}>
                        <Suspense fallback={<PaneLoading />}>
                        <CuadernoEditor
                            key={activeTab.id}
                            tabId={activeTab.id}
                            content={activeTab.content}
                            onChange={(val) => handleContentChangeWithTimestamp(activeTab.id, val)}
                            /* El cuaderno ejecuta por su cuenta —tiene que mandar la vista
                               junto a la consulta—, asi que de aqui solo se lleva la marca
                               de tiempo que alimenta el «Ran hace X» de la pestana. */
                            onEjecutada={() => { lastRunTimeRef.current = new Date(); }}
                            onSave={() => onSave && onSave()}
                            filePath={activeTab.path || null}
                            onOpenFile={onOpenFile}
                            theme={theme}
                            editorSettings={editorSettings}
                            onToggleAi={onToggleAi}
                            showAiSidebar={showAiSidebar}
                            onCreateNew={onCreateNew}
                        />
                        </Suspense>
                    </div>
                ) : (
                    <div className={`ep-editor-area${isVertical ? ' vertical' : ''}`}>
                        {/* Editor Card — "message box" style with rounded borders */}
                        <div className="ep-editor-card">
                            {/* Action Bar — header of the card */}
                            <div className="ep-action-bar">
                                <div className="ep-action-left">
                                    {/* Run + Analyze group */}
                                    <div className="ep-action-group">
                                        {isRunning ? (
                                            <button
                                                className="ep-action-run sql-btn-stop"
                                                onClick={() => onCancelQuery(activeTab.id)}
                                                title="Cancel (Esc)"
                                                aria-label="Cancel running query"
                                            >
                                                <LuSquare size={14} fill="currentColor" /> Stop
                                            </button>
                                        ) : (
                                            <button
                                                className="ep-action-run"
                                                onClick={() => handleRunWithTimestamp(activeTab.id, activeTab.content)}
                                                title="Run (Ctrl+Enter)"
                                                aria-label="Run query"
                                            >
                                                <LuPlay size={14} fill="currentColor" /> Run
                                            </button>
                                        )}
                                        <button
                                            className="ep-action-btn"
                                            onClick={() => onAnalyze && onAnalyze()}
                                            title="Analyze query plan (Ctrl+Shift+A)"
                                            aria-label="Analyze query plan"
                                        >
                                            <LuActivity size={14} />
                                        </button>
                                    </div>

                                    {/* Save group */}
                                    <div className="ep-action-group" ref={saveMenuRef}>
                                        <button
                                            className="ep-action-btn"
                                            onClick={() => onSave && onSave()}
                                            title="Save (Ctrl+S)"
                                            aria-label="Save file"
                                        >
                                            <LuSave size={14} /> Save
                                        </button>
                                        <button
                                            className="ep-action-chevron"
                                            onClick={() => setShowSaveMenu(v => !v)}
                                            title="Save options"
                                            aria-label="Save options"
                                        >
                                            <LuChevronDown size={12} />
                                        </button>
                                        {showSaveMenu && (
                                            <div className="ep-action-dropdown">
                                                <div className="ep-action-dropdown-item" onClick={() => { onSave && onSave(); setShowSaveMenu(false); }}>
                                                    Save
                                                </div>
                                                <div className="ep-action-dropdown-item" onClick={() => { onRequestSaveAs && onRequestSaveAs(); setShowSaveMenu(false); }}>
                                                    Save as…
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Export — query-level exports (data file / AI metadata). Tied to the
                                        query, not the shown results: always uses the latest editor text, so it
                                        never exports a stale (last-run) version. */}
                                    <div className="ep-action-group" ref={exportMenuRef}>
                                        <button
                                            className="ep-action-btn"
                                            onClick={() => setShowExport(true)}
                                            title="Export query data to a file"
                                            aria-label="Export query data"
                                        >
                                            <LuFileDown size={14} /> Export
                                        </button>
                                        <button
                                            className="ep-action-chevron"
                                            onClick={() => setShowExportMenu(v => !v)}
                                            title="Export options"
                                            aria-label="Export options"
                                        >
                                            <LuChevronDown size={12} />
                                        </button>
                                        {showExportMenu && (
                                            <div className="ep-action-dropdown">
                                                <div className="ep-action-dropdown-item" onClick={() => { setShowExport(true); setShowExportMenu(false); }}>
                                                    Export data to file…
                                                </div>
                                                <div className="ep-action-dropdown-item" onClick={() => { setShowAiMeta(true); setShowExportMenu(false); }}>
                                                    Metadata for AI…
                                                </div>
                                                <button type="button" className="ep-action-dropdown-item" onClick={() => { emitir('amox_abrir_en_analyst', { sql: activeTab.content, titulo: String(activeTab.name || '').replace(/\.sql$/i, '') }); setShowExportMenu(false); }}>
                                                    Open in Analyst
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {/* History button — opens the History tab in the left sidebar */}
                                    <div className="ep-action-group">
                                        <button
                                            className="ep-action-btn"
                                            onClick={() => onShowHistory && onShowHistory()}
                                            title="Query history (Ctrl+Shift+H)"
                                            aria-label="Query history"
                                        >
                                            <LuHistory size={14} />
                                        </button>
                                    </div>

                                    {/* Variables toggle */}
                                    <VariablesToggle
                                        count={(variables || []).length}
                                        isExpanded={varsExpanded}
                                        onToggle={() => setVarsExpanded(!varsExpanded)}
                                        onAdd={() => {
                                            const vars = variables || [];
                                            const name = `var_${vars.length + 1}`;
                                            onVariablesChange && onVariablesChange([...vars, { name, value: '', type: 'text' }]);
                                            if (!varsExpanded) setVarsExpanded(true);
                                        }}
                                    />
                                </div>

                                <div className="ep-action-right">
                                    <PaneTimestamps lastEditRef={lastEditTimeRef} lastRunRef={lastRunTimeRef} />

                                    {/* AI Toggle per editor */}
                                    {onToggleAi && (
                                        <button
                                            className={`ep-action-ai${showAiSidebar ? ' active' : ''}`}
                                            onClick={onToggleAi}
                                            title="Assist (Ctrl+L)"
                                            aria-pressed={!!showAiSidebar}
                                        >
                                            <LuSparkles size={14} />
                                            <span>Assist</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Variables panel — expandable row below action bar */}
                            {varsExpanded && (variables || []).length > 0 && (
                                <VariablesPanel variables={variables || []} onChange={onVariablesChange || (() => { })} />
                            )}

                            {/* Query-level export modals — both use the CURRENT editor query (variables resolved). */}
                            <ExportDataModal
                                isOpen={showExport}
                                onClose={() => setShowExport(false)}
                                query={resolveVariables(activeTab?.content || '', variables)}
                            />
                            <ExportAiContextModal
                                isOpen={showAiMeta}
                                onClose={() => setShowAiMeta(false)}
                                query={resolveVariables(activeTab?.content || '', variables)}
                            />

                            {/* 5.12 (I2): con un modelo de dbt abierto, su barra */}
                            {/\.sql$/i.test(activeTab.path || '') && (
                                <BarraModelo
                                    archivo={activeTab.path}
                                    onRunSql={(sql) => handleRunWithTimestamp(activeTab.id, sql)}
                                    version={activeTab.dirty ? 1 : 2}
                                    contenido={activeTab.content}
                                    onOpenFile={onOpenFile}
                                />
                            )}

                            {/* Editor Section — body of the card */}
                            <div className="ep-editor-section">
                                <div className={`ep-editor-wrapper${isActive ? ' active' : ''}`}>
                                    <SqlEditor
                                        tabId={activeTab.id}
                                        modeloPorPestana
                                        value={activeTab.content}
                                        // La línea que era toda la premisa:
                                        // `md ? 'markdown' : 'sql'`. Lo dice la
                                        // tabla, que además no se queda atrás
                                        // cuando aparece un tipo nuevo.
                                        language={idiomaDe(activeTab.path || activeTab.name)}
                                        onChange={(val) => handleContentChangeWithTimestamp(activeTab.id, val)}
                                        onDebugCte={(cteName) => handleDebugCte(cteName, activeTab.content)}
                                        onIrADbt={irADbt}
                                        rutaArchivo={activeTab.path}
                                        onRunQuery={(overrideQuery) => handleRunWithTimestamp(activeTab.id, overrideQuery || activeTab.content)}
                                        onSave={() => onSave && onSave()}
                                        onAnalyze={() => onAnalyze && onAnalyze()}
                                        onShowHistory={() => onShowHistory && onShowHistory()}
                                        theme={theme}
                                        errorMarker={activeTab.errorMarker}
                                        editorSettings={editorSettings}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Resizer Handle — pill-style drag indicator */}
                        <div
                            className={`ep-resizer${isVertical ? ' vertical' : ''}`}
                            onMouseDown={startResizing}
                        />

                        {/* Results Card — rounded container for results. Sized as a
                            PERCENTAGE (not px) of the pane so it survives window
                            resizes and AI-sidebar toggles without a resize observer,
                            and so LayoutManager can drive two panes to the same
                            fraction when their results heights are linked. */}
                        {/* Sin nada que enseñar todavía, los resultados son una
                            franja y el editor se queda con el sitio: al abrir un
                            .sql lo que importa es el código. Al ejecutar vuelve
                            el reparto guardado. */}
                        <div
                            className={`ep-results${isVertical ? ' vertical' : ''}${resultadosVacios ? ' ep-results--vacio' : ''}`}
                            style={resultadosVacios ? undefined : (isVertical ? { width: `${resultsRatio * 100}%` } : { height: `${resultsRatio * 100}%` })}
                        >
                            {resultsContent}
                        </div>
                    </div>
                )}

                {/* Ghost Splitter Line */}
                <div ref={ghostRef} className="ep-ghost" />
            </div>

            {/* Query History is in the left sidebar — use the History button to navigate there */}

            <DebugResultModal
                isOpen={debugModalOpen}
                onClose={() => setDebugModalOpen(false)}
                cteName={debugCteName}
                result={debugResult}
                query={debugQuery}
            />

            {/* File Drop Overlay */}
            {showDropZone && (
                <div className="ep-drop-overlay">
                    <div className="ep-drop-content">
                        <span className="ep-drop-icon"><LuFolder size={48} /></span>
                        Drop files to import
                        <span className="ep-drop-subtitle">CSV, Parquet, XLSX, JSON, SQL</span>
                    </div>
                </div>
            )}
        </div>
    );
};

export default memo(EditorPane);
