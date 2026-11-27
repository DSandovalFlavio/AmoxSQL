import { API_BASE } from '../../api.js';
import { Children, useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import rehypeSlug from 'rehype-slug';
import { renderMermaid, idDeRender } from './mermaidRuntime';
// Sus clases (.mde-preview-body, el ancla de los encabezados…) viven ahí. Antes
// llegaban porque el editor de Markdown, el cuaderno o el deck ya la habían
// cargado; desde que los paneles se cargan al abrirlos (6.0, M8), un Canvas
// abierto solo pintaba su texto sin estilos y con la almohadilla del ancla a la vista.
import '../MarkdownEditor.css';
import { parsearFlujo } from './mermaidFlow';
import { frontmatterRange } from './markdownModel.js';
import 'katex/dist/katex.min.css';
import {
    LuMaximize2, LuX, LuCopy, LuCheck, LuInfo, LuTriangleAlert, LuLightbulb,
    LuOctagonAlert, LuCircleAlert, LuZoomIn, LuZoomOut, LuRotateCcw, LuFileCode2, LuEye, LuShare2,
} from 'react-icons/lu';
import { nodeToText, remarkAlerts, isExternalHref, cleanRelPath, rutasDeEnlace, INTERNAL_LINK_RE } from './markdownUtils';
import { isLightTheme } from '../../theme.js';

import { Cargando } from '../base/Estados';
// ── Fullscreen zoom/pan viewer (portal) ─────────────────────────────────────
function FullscreenViewer({ onClose, children }) {
    const [scale, setScale] = useState(1);
    const [pos, setPos] = useState({ x: 0, y: 0 });
    const dragRef = useRef(null);
    const stageRef = useRef(null);
    // Refs mirror state so the wheel/pan handlers always read the latest values
    // without depending on a fresh closure between rapid events.
    const scaleRef = useRef(1);
    const posRef = useRef({ x: 0, y: 0 });
    useEffect(() => { scaleRef.current = scale; }, [scale]);
    useEffect(() => { posRef.current = pos; }, [pos]);

    const clamp = (s) => Math.min(8, Math.max(0.2, s));

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    // Zoom anchored to the cursor: keep the point under the mouse fixed while
    // scaling (instead of always zooming toward the center).
    const onWheel = (e) => {
        e.preventDefault();
        const rect = stageRef.current?.getBoundingClientRect();
        const s = scaleRef.current;
        const ns = clamp(s * (e.deltaY < 0 ? 1.12 : 0.89));
        if (rect && ns !== s) {
            const ux = e.clientX - rect.left - rect.width / 2;
            const uy = e.clientY - rect.top - rect.height / 2;
            const p = posRef.current;
            setPos({ x: ux - (ns / s) * (ux - p.x), y: uy - (ns / s) * (uy - p.y) });
        }
        setScale(ns);
    };

    // Pan with pointer capture so the drag survives fast moves and the pointer
    // leaving the stage. The child <img>/<svg> have pointer-events:none + no
    // native drag (CSS), so the gesture is never hijacked by image-drag or
    // text-selection.
    const onPointerDown = (e) => {
        e.preventDefault();
        dragRef.current = { id: e.pointerId, x: e.clientX - posRef.current.x, y: e.clientY - posRef.current.y };
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* noop */ }
    };
    const onPointerMove = (e) => {
        const d = dragRef.current;
        if (!d || d.id !== e.pointerId) return;
        setPos({ x: e.clientX - d.x, y: e.clientY - d.y });
    };
    const endDrag = (e) => {
        const d = dragRef.current;
        if (d && e?.currentTarget?.releasePointerCapture) {
            try { e.currentTarget.releasePointerCapture(d.id); } catch { /* noop */ }
        }
        dragRef.current = null;
    };
    const reset = () => { setScale(1); setPos({ x: 0, y: 0 }); };

    return createPortal(
        <div className="mde-fs-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="mde-fs-toolbar">
                <button onClick={() => setScale((s) => clamp(s * 1.2))} title="Zoom in"><LuZoomIn size={16} /></button>
                <button onClick={() => setScale((s) => clamp(s * 0.83))} title="Zoom out"><LuZoomOut size={16} /></button>
                <button onClick={reset} title="Reset"><LuRotateCcw size={15} /></button>
                <button onClick={onClose} title="Close (Esc)"><LuX size={16} /></button>
            </div>
            <div
                ref={stageRef}
                className="mde-fs-stage"
                onWheel={onWheel}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
            >
                <div
                    className="mde-fs-content"
                    style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})` }}
                >
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
}

// ── Mermaid diagram with fullscreen ─────────────────────────────────────────
// La configuración de mermaid vive en `mermaidRuntime.js` desde que AmoxDiagram
// pasó a ser un segundo consumidor: `mermaid.initialize()` es global al módulo,
// así que la caché de «último tema aplicado» que había aquí dejó de ser cierta
// en cuanto otro sitio configuró por su cuenta.
function MermaidDiagram({ code, theme, onEditar }) {
    const [svg, setSvg] = useState('');
    const [fs, setFs] = useState(false);
    // El boton de editar solo aparece si el diagrama SE PUEDE abrir. Un boton
    // que a veces da error es peor que un boton que a veces no esta: un
    // `sequenceDiagram` no es un fallo, es otro tipo de diagrama.
    const editable = !!onEditar && !!parsearFlujo(code);

    useEffect(() => {
        let cancelled = false;
        renderMermaid(idDeRender(), code, { oscuro: !isLightTheme(theme) })
            .then((r) => { if (!cancelled) setSvg(r.svg); })
            .catch(() => {
                if (!cancelled) setSvg('<div class="mde-mermaid-error">Mermaid syntax error</div>');
            });
        return () => { cancelled = true; };
    }, [code, theme]);

    return (
        <>
            <div className="mde-mermaid-wrap">
                {editable && (
                    <button className="mde-mermaid-edit" title="Edit in AmoxDiagram" onClick={onEditar}>
                        <LuShare2 size={12} /> Editar
                    </button>
                )}
                <button className="mde-mermaid-expand" title="Expand diagram" onClick={() => setFs(true)}>
                    <LuMaximize2 size={13} />
                </button>
                <div className="mermaid-diagram" dangerouslySetInnerHTML={{ __html: svg }} />
            </div>
            {fs && (
                <FullscreenViewer onClose={() => setFs(false)}>
                    <div className="mde-fs-mermaid" dangerouslySetInnerHTML={{ __html: svg }} />
                </FullscreenViewer>
            )}
        </>
    );
}

// ── Image src resolution ─────────────────────────────────────────────────────
// A relative image reference in a .md file (./assets/foo.png, ../img/d.svg) is
// relative to the file's own directory on disk — NOT to the app's origin, where
// the preview actually runs. So we rewrite relative srcs to the raw-file
// endpoint, resolved against the markdown file's directory. External/data/blob
// and root-absolute URLs pass through untouched. SVG and PNG both work.
function resolveAssetSrc(src, baseDir) {
    if (!src || /^(https?:|data:|blob:|\/)/i.test(src)) return src;
    const rel = src.replace(/^\.\//, '');
    const joined = baseDir ? `${baseDir}/${rel}` : rel;
    const parts = [];
    for (const seg of joined.replace(/\\/g, '/').split('/')) {
        if (seg === '' || seg === '.') continue;
        if (seg === '..') { parts.pop(); continue; }
        parts.push(seg);
    }
    return `${API_BASE}/api/file/raw?path=${encodeURIComponent(parts.join('/'))}`;
}

// ── Zoomable image ──────────────────────────────────────────────────────────
function ZoomableImage({ src, alt, baseDir, ...props }) {
    const [fs, setFs] = useState(false);
    const resolved = resolveAssetSrc(src, baseDir);
    return (
        <>
            <img src={resolved} alt={alt} {...props} className="mde-img" onClick={() => setFs(true)} title="Click to expand" />
            {fs && (
                <FullscreenViewer onClose={() => setFs(false)}>
                    <img src={resolved} alt={alt} draggable={false} style={{ maxWidth: 'none' }} />
                </FullscreenViewer>
            )}
        </>
    );
}

// ── Code block with copy + language label ───────────────────────────────────
function CodeBlock({ lang, raw, children }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(raw);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        } catch { /* noop */ }
    };
    return (
        <div className="mde-codeblock">
            <div className="mde-codeblock-head">
                <span className="mde-codeblock-lang">{lang || 'text'}</span>
                <button className="mde-codeblock-copy" onClick={copy} title="Copy code">
                    {copied ? <LuCheck size={12} /> : <LuCopy size={12} />}
                    {copied ? 'Copied' : 'Copy'}
                </button>
            </div>
            <pre>{children}</pre>
        </div>
    );
}

// ── Alert / callout ─────────────────────────────────────────────────────────
const ALERT_META = {
    note: { Icon: LuInfo, label: 'Note' },
    tip: { Icon: LuLightbulb, label: 'Tip' },
    important: { Icon: LuCircleAlert, label: 'Important' },
    warning: { Icon: LuTriangleAlert, label: 'Warning' },
    caution: { Icon: LuOctagonAlert, label: 'Caution' },
};

// ── File link with hover preview + open-in-app ──────────────────────────────
/**
 * El primer sitio donde el archivo de un enlace existe (6.0.2), con su
 * contenido; null si en ninguno. Ver `rutasDeEnlace`.
 */
async function leerEnlace(href, baseDir) {
    for (const ruta of rutasDeEnlace(href, baseDir)) {
        try {
            const res = await fetch(`${API_BASE}/api/file?path=${encodeURIComponent(ruta)}`);
            if (!res.ok) continue;
            const data = await res.json();
            if (data && !data.error && typeof data.content === 'string') return { ruta, content: data.content };
        } catch { /* la siguiente */ }
    }
    return null;
}

function FileLink({ href, children, onOpenFile, baseDir }) {
    const [showPopover, setShowPopover] = useState(false);
    const [previewContent, setPreviewContent] = useState(null);
    const [loading, setLoading] = useState(false);
    const isSql = href?.endsWith('.sql');
    const isAmoxvis = href?.endsWith('.amoxvis');
    const isInternal = href && !isExternalHref(href) && INTERNAL_LINK_RE.test(href);

    const handleMouseEnter = async () => {
        if (!isSql && !isAmoxvis) return;
        setShowPopover(true);
        if (previewContent || loading) return;
        setLoading(true);
        try {
            const data = await leerEnlace(href, baseDir);
            if (!data) throw new Error('not found');
            if (isSql) {
                const lines = data.content.split('\n');
                setPreviewContent(lines.slice(0, 20).join('\n') + (lines.length > 20 ? '\n...' : ''));
            } else if (isAmoxvis) {
                setPreviewContent(JSON.parse(data.content));
            }
        } catch {
            // 6.0.2: lo que se guarda aquí se pinta como texto; un objeto tiraba
            // la ventana entera (React #31) al pasar por un enlace roto.
            setPreviewContent({ error: `${href.split('#')[0]} was not found in the project.` });
        } finally {
            setLoading(false);
        }
    };

    const handleClick = async (e) => {
        if (isInternal && onOpenFile) {
            e.preventDefault();
            // El que existe; si ninguno, el de la carpeta del documento (el
            // editor dirá que no está).
            const hallado = await leerEnlace(href, baseDir);
            onOpenFile(hallado?.ruta || rutasDeEnlace(href, baseDir)[0] || cleanRelPath(href));
        } else if (isExternalHref(href)) {
            e.preventDefault();
            if (window.electronAPI?.openExternal) window.electronAPI.openExternal(href);
            else window.open(href, '_blank', 'noopener');
        }
    };

    return (
        <span className="mde-link-wrapper" onMouseEnter={handleMouseEnter} onMouseLeave={() => setShowPopover(false)} style={{ position: 'relative', display: 'inline-block' }}>
            <a href={href} onClick={handleClick} style={{ textDecoration: 'underline', color: 'var(--accent-primary)', cursor: 'pointer' }}>{children}</a>
            {showPopover && (isSql || isAmoxvis) && (
                <span className="mde-link-popover" style={{
                    position: 'absolute', bottom: '100%', left: 0, marginBottom: 8, padding: 12,
                    background: 'var(--surface-overlay)', border: '1px solid var(--border-default)',
                    borderRadius: 8, zIndex: 'var(--z-menu)', width: 350, boxShadow: 'var(--shadow-md)',
                    fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--text-color)', textAlign: 'left', display: 'block',
                }}>
                    <span style={{ fontWeight: 600, marginBottom: 8, color: 'var(--text-active)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        {isSql ? <LuFileCode2 size={14} /> : <LuEye size={14} />} Preview: {href.split('/').pop()}
                    </span>
                    {loading ? <Cargando texto="Loading preview…" enLinea /> : isSql && typeof previewContent === 'string' ? (
                        <span style={{ margin: 0, padding: 8, background: 'var(--surface-base)', borderRadius: 4, fontSize: 11, fontFamily: 'var(--font-mono)', border: '1px solid var(--border-default)', display: 'block', whiteSpace: 'pre-wrap' }}>
                            {previewContent}
                        </span>
                    ) : isAmoxvis && previewContent && !previewContent.error ? (
                        <span style={{ background: 'var(--surface-base)', borderRadius: 4, padding: 12, border: '1px solid var(--border-default)', display: 'block' }}>
                            <span style={{ fontWeight: 500, color: 'var(--text-primary)', marginBottom: 4, display: 'block' }}>Chart configuration</span>
                            <span style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, opacity: 0.8 }}>
                                <span><strong>Type:</strong> {previewContent.config?.chartType || previewContent.chartType || 'Auto'}</span>
                                <span><strong>X-Axis:</strong> {previewContent.config?.xAxisKey || previewContent.xAxisKey || '-'}</span>
                                <span style={{ gridColumn: 'span 2' }}><strong>Y-Axis:</strong> {(previewContent.config?.yAxisKeys || previewContent.yAxisKeys || []).join(', ') || '-'}</span>
                            </span>
                        </span>
                    ) : (
                        <span style={{ color: 'var(--color-error)', display: 'block' }}>{previewContent?.error || 'Error loading preview'}</span>
                    )}
                </span>
            )}
        </span>
    );
}

// ── Task list item ──────────────────────────────────────────────────────────
// La casilla de la vista previa escribe en el documento: es la interacción
// principal de un runbook o una lista de pendientes, y hasta ahora era decorado.
// La línea sale de la posición del <li> en el original, así que no hace falta
// ningún estado paralelo — el markdown sigue siendo la única verdad.
function TaskItem({ node, className, children, onToggleTask, ...props }) {
    const line = node?.position?.start?.line;
    const kids = Children.toArray(children);
    const box = kids.find(c => c?.props?.type === 'checkbox');
    const rest = kids.filter(c => c !== box);
    const checked = !!box?.props?.checked;

    // Sin `!box` esto le ponia casilla a TODA vinuta. TaskItem es el renderer de
    // cualquier <li>, no solo de las tareas, y la guarda solo miraba si habia con
    // que escribir en el documento —no si el punto era una tarea—. Como
    // MarkdownEditor siempre pasa onToggleTask, no saltaba nunca: un `- texto`
    // normal salia con casilla, y encima marcable.
    // `box` es el discriminador correcto porque remark-gfm solo mete un hijo
    // <input type="checkbox"> cuando el original lleva `- [ ]` o `- [x]`.
    if (!box || !onToggleTask || !line) {
        return <li className={className} {...props}>{children}</li>;
    }

    return (
        <li className={`${className || ''} mde-task`} {...props}>
            <input
                type="checkbox"
                className="mde-task-box"
                checked={checked}
                onChange={() => onToggleTask(line)}
            />
            {rest}
        </li>
    );
}

// ── Heading with anchor ─────────────────────────────────────────────────────
function makeHeading(level, progress) {
    const Tag = `h${level}`;
    return function Heading({ node, children, ...props }) {
        const id = props.id || node?.properties?.id;
        const onAnchor = (e) => {
            e.preventDefault();
            if (!id) return;
            const el = document.getElementById(id);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        // Cuántas casillas lleva hechas la sección. Una sección de trabajo sin
        // avance lo dice aquí, que es donde se mira.
        const avance = progress?.get(node?.position?.start?.line);
        return (
            <Tag {...props} id={id} className="mde-heading">
                {id && <a href={`#${id}`} className="mde-anchor" onClick={onAnchor} aria-hidden="true">#</a>}
                {children}
                {avance?.total > 0 && (
                    <span className="mde-progress" title={`${avance.done} de ${avance.total} hechas`}>
                        <span className="mde-progress-rail">
                            <span className="mde-progress-fill" style={{ width: `${(avance.done / avance.total) * 100}%` }} />
                        </span>
                        {avance.done}/{avance.total}
                    </span>
                )}
            </Tag>
        );
    };
}

/**
 * Marca cada bloque de primer nivel con la línea del documento de la que sale.
 *
 * Es lo que permite sincronizar el desplazamiento en vista dividida alineando
 * por CONTENIDO y no por porcentaje: un diagrama alto o un bloque de código
 * largo ocupan cosas muy distintas a cada lado, y una regla de tres deja el
 * texto desfasado justo cuando más falta hace que cuadre.
 */
function rehypeLineas() {
    return (tree) => {
        for (const nodo of tree.children || []) {
            const linea = nodo.position?.start?.line;
            if (nodo.type === 'element' && linea) {
                nodo.properties = { ...nodo.properties, 'data-line': linea };
            }
        }
    };
}

// ── Main preview ────────────────────────────────────────────────────────────
// `renderChartBlock`, when provided, renders fenced ```amoxchart blocks (used
// by Report Flow decks to embed a live, refreshable .amoxvis chart) — it
// receives the raw fenced-block body (YAML-ish text) and returns a ReactNode.
// Without it, an ```amoxchart block just renders as a normal code block.
// `renderBlock(lang, raw)` is the generic version of the same idea: it may
// claim any other fenced language and returns null to decline. Report Flow uses
// it for the slide's data objects (```kpis, ```metric, ```steps, ```actions,
// ```rank), which stay plain code blocks anywhere else in the app.
const MarkdownPreview = ({ content, theme, onOpenFile, widthMode = 'compact', bodyRef, renderChartBlock, renderBlock, filePath, onToggleTask, taskProgress, onEditarDiagrama }) => {
    // El front-matter es metadato, no documento: ya lo enseña la columna
    // derecha con sus fichas, y aquí salía como un párrafo suelto de YAML.
    //
    // Se sustituye por líneas VACÍAS en vez de recortarlo. Las casillas
    // escriben en el documento por número de línea (`node.position.start.line`),
    // así que recortar movería todas las líneas y marcar una casilla acabaría
    // escribiendo en la de al lado.
    const cuerpo = useMemo(() => {
        const fm = frontmatterRange(content || '');
        if (!fm) return content || '';
        const lineas = (content || '').split(/\r?\n/);
        for (let n = fm.startLine - 1; n < fm.endLine && n < lineas.length; n++) lineas[n] = '';
        return lineas.join('\n');
    }, [content]);

    const baseDir = useMemo(() => {
        if (!filePath) return '';
        const norm = filePath.replace(/\\/g, '/');
        const idx = norm.lastIndexOf('/');
        return idx >= 0 ? norm.slice(0, idx) : '';
    }, [filePath]);

    const components = useMemo(() => ({
        a: (p) => <FileLink {...p} onOpenFile={onOpenFile} baseDir={baseDir} />,
        img: (p) => <ZoomableImage {...p} baseDir={baseDir} />,
        li: (p) => <TaskItem {...p} onToggleTask={onToggleTask} />,
        h1: makeHeading(1, taskProgress), h2: makeHeading(2, taskProgress), h3: makeHeading(3, taskProgress),
        h4: makeHeading(4, taskProgress), h5: makeHeading(5, taskProgress), h6: makeHeading(6, taskProgress),
        code: ({ node, className, children, ...props }) => (
            <code className={className} {...props}>{children}</code>
        ),
        pre: ({ node, children }) => {
            const codeNode = node?.children?.find((c) => c.tagName === 'code');
            const cls = codeNode?.properties?.className || [];
            const arr = Array.isArray(cls) ? cls : [cls];
            const langClass = arr.find((c) => typeof c === 'string' && c.startsWith('language-'));
            const lang = langClass ? langClass.replace('language-', '') : '';
            const raw = codeNode ? nodeToText(codeNode).replace(/\n$/, '') : '';
            if (lang === 'mermaid') {
                // `data-line` lo pone `rehypeLineas` en cada bloque de primer
                // nivel. Es como el editor sabe DE CUAL de los diagramas del
                // documento se trata cuando hay varios.
                const linea = Number(node?.properties?.['data-line']) || 0;
                return (
                    <MermaidDiagram
                        code={raw}
                        theme={theme}
                        onEditar={onEditarDiagrama ? () => onEditarDiagrama(raw, linea) : null}
                    />
                );
            }
            if (lang === 'amoxchart' && renderChartBlock) return renderChartBlock(raw);
            // Gancho genérico: quien monta el preview puede reclamar otros
            // lenguajes cercados (Report Flow usa ```kpis, ```metric, ```steps,
            // ```actions y ```rank). Devolver null deja el bloque como código,
            // que es el comportamiento correcto donde nadie los reclama.
            if (renderBlock) {
                const custom = renderBlock(lang, raw);
                if (custom) return custom;
            }
            return <CodeBlock lang={lang} raw={raw}>{children}</CodeBlock>;
        },
        blockquote: ({ node, className, children, ...props }) => {
            const type = node?.properties?.dataAlert || node?.properties?.['data-alert'];
            if (type && ALERT_META[type]) {
                const { Icon, label } = ALERT_META[type];
                return (
                    <blockquote className={className} {...props}>
                        <div className="mde-alert-head"><Icon size={15} /> {label}</div>
                        {children}
                    </blockquote>
                );
            }
            return <blockquote className={className} {...props}>{children}</blockquote>;
        },
    }), [onOpenFile, theme, renderChartBlock, renderBlock, baseDir, onToggleTask, taskProgress, onEditarDiagrama]);

    return (
        <div className={`mde-preview-body mde-preview-body--${widthMode}`} ref={bodyRef}>
            {cuerpo?.trim() ? (
                <ReactMarkdown
                    remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: false }], remarkAlerts]}
                    rehypePlugins={[rehypeSlug, rehypeLineas, rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
                    components={components}
                >
                    {cuerpo}
                </ReactMarkdown>
            ) : (
                <span className="mde-preview-empty">Empty document — switch to Edit to start writing.</span>
            )}
        </div>
    );
};

export default MarkdownPreview;
