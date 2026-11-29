import { API_BASE } from '../api.js';
import { useState, useEffect, useMemo, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { LuSearch, LuCopy, LuCheck, LuX, LuBookOpen, LuTriangleAlert, LuSquareFunction, LuChevronDown, LuChevronRight, LuInfo, LuStar, LuTrendingUp, LuClock, LuCompass } from "react-icons/lu";
import { TYPES, STAGES, stageFor, isHidden, STARTERS, discoveryPicks } from './functionTaxonomy';
import { Cargando, Vacio } from './base/Estados';
import './FunctionReference.css';

/**
 * FunctionReference — a searchable browser of DuckDB's function catalog.
 *
 * Powered entirely by /api/functions/catalog, which merges the live
 * duckdb_functions() list with the curated docs bundled in the installer — so
 * this works fully offline. No DB write, no query execution: pure reference,
 * for when you're mid-query and forget a function's name or its parameters.
 *
 * Se ordena por SIGNIFICADO, no por alfabeto. Con 965 entradas en orden
 * alfabético, encontrar la que usas siempre costaba lo mismo que encontrar una
 * que no has usado nunca. Ahora hay dos capas:
 *
 *  - Arriba, hasta 20 funciones "tuyas": las más usadas y las más recientes
 *    salen de tu historial real de queries (/api/functions/usage), no de lo que
 *    pulsas aquí; más cinco para empezar y cinco de descubrimiento que rotan
 *    por semana. Sin repetir entre grupos.
 *  - Abajo, el catálogo entero agrupado por ETAPA del análisis —cargar,
 *    limpiar, transformar, agregar, escribir— con el eje de dominio (String,
 *    Date, Math) todavía disponible, porque para buscar "algo de fechas" sigue
 *    siendo el mejor.
 *
 * La taxonomía vive en functionTaxonomy.js.
 */

// Strip Monaco snippet placeholders (${1:foo} / $1) down to their label.
function cleanSnippet(s) {
    return s.replace(/\$\{\d+:([^}]*)\}/g, '$1').replace(/\$\{?\d+\}?/g, '');
}

// Structured parameter list: [{ name, type }]. Table functions like read_csv
// carry ~40 of these, so they get their own readable list instead of being
// crammed into one unreadable signature line.
function buildParams(fn) {
    const names = Array.isArray(fn.parameters) ? fn.parameters : [];
    const types = Array.isArray(fn.parameter_types) ? fn.parameter_types : [];
    const n = Math.max(names.length, types.length);
    const out = [];
    for (let i = 0; i < n; i++) {
        const name = names[i] || '';
        const type = types[i] || '';
        if (!name && !type) continue;
        out.push({ name: name || `arg${i + 1}`, type });
    }
    return out;
}

// Compact, always-readable call form. With many parameters we elide them —
// the full set is listed below in its own section.
const INLINE_PARAM_LIMIT = 4;
function buildSignature(fn, params) {
    if (params.length) {
        if (params.length <= INLINE_PARAM_LIMIT) {
            return `${fn.function_name}(${params.map(p => p.name).join(', ')})`;
        }
        const head = params.slice(0, INLINE_PARAM_LIMIT).map(p => p.name).join(', ');
        return `${fn.function_name}(${head}, … +${params.length - INLINE_PARAM_LIMIT})`;
    }
    if (fn.snippet && /\(/.test(fn.snippet)) return cleanSnippet(fn.snippet);
    return `${fn.function_name}()`;
}

// A short call template to copy/paste. With a long parameter list we copy just
// the bare call — pasting 40 placeholder names would be noise, not help.
function callTemplate(fn, params) {
    if (fn.snippet && /\(/.test(fn.snippet)) return cleanSnippet(fn.snippet);
    if (params.length && params.length <= INLINE_PARAM_LIMIT) {
        return `${fn.function_name}(${params.map(p => p.name).join(', ')})`;
    }
    return `${fn.function_name}()`;
}

// The curated `doc` field is markdown: a description followed by ```sql fenced
// examples. Split it so we can show prose as text and code as example blocks.
function parseDoc(doc) {
    if (!doc) return { text: '', blocks: [] };
    const blocks = [];
    const text = doc.replace(/```[a-z]*\n?([\s\S]*?)```/gi, (_, code) => {
        blocks.push(code.trim());
        return '';
    }).trim();
    return { text, blocks };
}

const TYPE_LABEL = {
    scalar: 'Scalar', aggregate: 'Aggregate', table: 'Table',
    pragma: 'Pragma', macro: 'Macro',
};

export default function FunctionReference() {
    const [all, setAll] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [q, setQ] = useState('');
    const [category, setCategory] = useState('all');
    const [selected, setSelected] = useState(null);
    const [copied, setCopied] = useState('');
    const searchRef = useRef(null);

    useEffect(() => {
        let cancelled = false;

        // Dedupe by name (the catalog lists one row per overload).
        const dedupe = (functions) => {
            const byName = new Map();
            for (const f of (functions || [])) {
                if (!f.function_name) continue;
                const cur = byName.get(f.function_name);
                if (!cur) byName.set(f.function_name, f);
                else if (!cur.documented && f.documented) byName.set(f.function_name, f);
            }
            // Fuera operadores (%, &&, ->>) y plomeria del motor
            // (__internal_compress_*): no son API para nadie, y al no empezar
            // por letra salian LOS PRIMEROS en la lista alfabetica.
            return [...byName.values()].filter(f => !isHidden(f));
        };

        const load = async ({ allowRefresh } = {}) => {
            try {
                let res = await fetch(`${API_BASE}/api/functions/catalog`);
                let data = await res.json();
                if (data.error) throw new Error(data.error);

                // Without the per-project introspection cache the catalog is
                // curated-only (~95 entries). Build it once from the live engine
                // so the browser lists everything DuckDB actually exposes. Needs
                // a connected DB; if it fails we keep the curated list.
                if (allowRefresh && data.source === 'curated-only') {
                    try {
                        await fetch(`${API_BASE}/api/functions/refresh`, { method: 'POST' });
                        res = await fetch(`${API_BASE}/api/functions/catalog`);
                        const refreshed = await res.json();
                        if (!refreshed.error) data = refreshed;
                    } catch { /* keep curated-only */ }
                }

                if (cancelled) return;
                setAll(dedupe(data.functions));
                setError(null);
            } catch (e) {
                if (!cancelled) setError(e.message || 'Failed to load functions');
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load({ allowRefresh: true });

        // Settings has a "refresh function catalog" action — stay in sync.
        const onRefreshed = () => load();
        window.addEventListener('amox_catalog_refreshed', onRefreshed);
        return () => {
            cancelled = true;
            window.removeEventListener('amox_catalog_refreshed', onRefreshed);
        };
    }, []);

    // Agrupacion de la lista de abajo: por etapa del analisis (lo que pediste)
    // o por dominio (lo que ya existia). Se recuerda porque es una preferencia
    // de lectura, no parte de ningun archivo.
    const [groupBy, setGroupBy] = useState(() => localStorage.getItem('amoxsql-fnref-groupby') || 'stage');
    useEffect(() => { localStorage.setItem('amoxsql-fnref-groupby', groupBy); }, [groupBy]);
    const [openStages, setOpenStages] = useState(() => new Set(['cargar', 'agregar']));
    const [showTypes, setShowTypes] = useState(false);

    // Tu uso real. Si falla, el bloque de arriba se queda con lo que no depende
    // del historial (las de empezar y las de descubrimiento).
    const [usage, setUsage] = useState({ counts: {}, recent: [] });
    useEffect(() => {
        let cancelled = false;
        fetch(`${API_BASE}/api/functions/usage`)
            .then(r => r.json())
            .then(d => { if (!cancelled && d && !d.error) setUsage({ counts: d.counts || {}, recent: d.recent || [] }); })
            .catch(() => { /* el panel funciona sin esto */ });
        return () => { cancelled = true; };
    }, []);

    const categories = useMemo(() => {
        const set = new Set();
        all.forEach(f => { if (f.category) set.add(f.category); });
        return ['all', ...[...set].sort()];
    }, [all]);

    const filtered = useMemo(() => {
        const term = q.trim().toLowerCase();
        let list = category === 'all' ? all : all.filter(f => f.category === category);
        if (term) {
            list = list.filter(f =>
                f.function_name.toLowerCase().includes(term) ||
                (f.description || '').toLowerCase().includes(term)
            );
            list = [...list].sort((a, b) => {
                const an = a.function_name.toLowerCase(), bn = b.function_name.toLowerCase();
                const as = an.startsWith(term) ? 0 : 1, bs = bn.startsWith(term) ? 0 : 1;
                return as - bs || an.localeCompare(bn);
            });
        } else {
            list = [...list].sort((a, b) => a.function_name.localeCompare(b.function_name));
        }
        return list;
    }, [all, q, category]);

    /**
     * Hasta 20 arriba, en cuatro grupos de cinco y SIN repetir entre ellos: si
     * una funcion es de las que mas usas, no tiene sentido volver a ofrecertela
     * como reciente ni como sugerencia. El orden de prioridad decide quien se
     * queda con cual.
     */
    const destacadas = useMemo(() => {
        const porNombre = new Map(all.map(f => [f.function_name, f]));
        const disponibles = new Set(porNombre.keys());
        const usadas = new Set([...Object.keys(usage.counts), ...usage.recent]);
        const tomadas = new Set();

        const tomar = (nombres, n = 5) => {
            const out = [];
            for (const nombre of nombres) {
                if (out.length >= n) break;
                if (tomadas.has(nombre)) continue;
                const fn = porNombre.get(nombre);
                if (!fn) continue;          // el catalogo manda: nada inventado
                tomadas.add(nombre);
                out.push(fn);
            }
            return out;
        };

        const masUsadas = Object.entries(usage.counts)
            .sort((a, b) => b[1] - a[1])
            .map(([n]) => n);

        return [
            { id: 'usadas', label: 'The ones you use most', icon: LuTrendingUp,
              hint: 'Counted in this project’s query history.',
              items: tomar(masUsadas) },
            { id: 'recientes', label: 'Most recently used', icon: LuClock,
              hint: 'In order of the last time they showed up in a query.',
              items: tomar(usage.recent) },
            { id: 'empezar', label: 'To get started', icon: LuStar,
              hint: 'The typical start of an analysis, useful from day one.',
              items: tomar(STARTERS) },
            { id: 'descubrir', label: 'To discover', icon: LuCompass,
              hint: 'They rotate every week and skip the ones you already use.',
              items: tomar(discoveryPicks(disponibles, usadas)) },
        ].filter(g => g.items.length > 0);
    }, [all, usage]);

    /**
     * El catalogo de abajo, agrupado. Solo cuando no hay busqueda: buscando, lo
     * util es una lista plana ordenada por relevancia, no repartida en secciones.
     */
    const grupos = useMemo(() => {
        if (q.trim()) return null;
        const mapa = new Map();
        for (const fn of filtered) {
            const clave = groupBy === 'stage' ? stageFor(fn) : (fn.category || 'Uncategorised');
            if (!mapa.has(clave)) mapa.set(clave, []);
            mapa.get(clave).push(fn);
        }
        if (groupBy === 'stage') {
            return STAGES.filter(e => mapa.has(e.id))
                .map(e => ({ id: e.id, label: e.label, desc: e.desc, items: mapa.get(e.id) }));
        }
        return [...mapa.entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([k, items]) => ({ id: k, label: k, desc: '', items }));
    }, [filtered, groupBy, q]);

    const toggleStage = (id) => setOpenStages(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    // Description + examples for the selected function. Curated entries carry a
    // markdown `doc` with fenced SQL examples inside; engine-only entries just
    // have a plain `description`. Both paths converge here.
    const detail = useMemo(() => {
        if (!selected) return { text: '', examples: [], params: [], signature: '', call: '' };
        const { text, blocks } = parseDoc(selected.doc);
        const extra = (Array.isArray(selected.examples) ? selected.examples : [])
            .map(ex => (typeof ex === 'string' ? ex : (ex.query || ex.sql || ex.code || '')))
            .filter(Boolean);
        const params = buildParams(selected);
        return {
            text: text || selected.description || '',
            examples: [...blocks, ...extra],
            params,
            signature: buildSignature(selected, params),
            call: callTemplate(selected, params),
        };
    }, [selected]);

    const copy = async (text, key) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(key);
            setTimeout(() => setCopied(c => (c === key ? '' : c)), 1500);
        } catch { /* noop */ }
    };

    return (
        <div className="fnref">
            <div className="fnref-header">
                <div className="fnref-title"><LuSquareFunction size={14} /> Functions</div>
                <div className="fnref-search">
                    <LuSearch size={14} />
                    <input
                        ref={searchRef}
                        value={q}
                        onChange={e => setQ(e.target.value)}
                        placeholder="Search functions…"
                        spellCheck={false}
                    />
                    {q && <button className="fnref-clear" onClick={() => { setQ(''); searchRef.current?.focus(); }} title="Clear"><LuX size={12} /></button>}
                </div>
                <div className="fnref-controls">
                    {categories.length > 1 && (
                        <select className="fnref-cat" value={category} onChange={e => setCategory(e.target.value)}>
                            {categories.map(c => <option key={c} value={c}>{c === 'all' ? 'All categories' : c}</option>)}
                        </select>
                    )}
                    {/* Dos ejes distintos: la ETAPA dice cuando la usas, el
                        DOMINIO de que trata. Para "algo de fechas" sigue
                        ganando el dominio, asi que se conservan los dos. */}
                    <select className="fnref-cat" value={groupBy} onChange={e => setGroupBy(e.target.value)} title="How to group the catalogue">
                        <option value="stage">By stage</option>
                        <option value="category">By domain</option>
                    </select>
                    <button
                        className={`fnref-typesbtn${showTypes ? ' fnref-typesbtn--on' : ''}`}
                        onClick={() => setShowTypes(v => !v)}
                        title="What each type means"
                    >
                        <LuInfo size={14} />
                    </button>
                </div>
            </div>

            {/* La etiqueta de tipo llevaba ahi desde siempre sin explicar que
                queria decir SCALAR, MACRO o PRAGMA. */}
            {showTypes && (
                <div className="fnref-types">
                    <table className="fnref-types-tabla">
                        <tbody>
                            {Object.entries(TYPES).map(([id, t]) => (
                                <tr key={id}>
                                    <th scope="row"><span className="fnref-badge">{t.label}</span></th>
                                    <td className="fnref-type-txt"><b>{t.short}</b> {t.long}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {loading ? (
                <Cargando texto="Loading DuckDB functions…" />
            ) : error ? (
                <div className="fnref-empty fnref-error"><LuTriangleAlert size={16} /> {error}</div>
            ) : (
                <div className="fnref-body">
                    <div className="fnref-list">
                        {/* Lo tuyo, arriba. Buscando estorba: si escribes un
                            nombre lo que quieres es el resultado, no atajos. */}
                        {!q.trim() && destacadas.length > 0 && (
                            <div className="fnref-top">
                                {destacadas.map(g => (
                                    <div key={g.id} className="fnref-top-group">
                                        <div className="fnref-top-head" title={g.hint}>
                                            <g.icon size={12} />
                                            <span>{g.label}</span>
                                        </div>
                                        <div className="fnref-top-items">
                                            {g.items.map(fn => (
                                                <button
                                                    key={fn.function_name}
                                                    className={`fnref-chip${selected?.function_name === fn.function_name ? ' fnref-chip--active' : ''}`}
                                                    onClick={() => setSelected(fn)}
                                                    title={fn.description || fn.function_name}
                                                >
                                                    {fn.function_name}
                                                    {g.id === 'usadas' && usage.counts[fn.function_name] > 0 && (
                                                        <span className="fnref-chip-n">{usage.counts[fn.function_name]}</span>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="fnref-count">{filtered.length} function{filtered.length === 1 ? '' : 's'}</div>

                        {grupos ? grupos.map(g => {
                            const abierto = openStages.has(g.id);
                            return (
                                <div key={g.id} className="fnref-group">
                                    <button className="fnref-group-head" onClick={() => toggleStage(g.id)} aria-expanded={abierto}>
                                        {abierto ? <LuChevronDown size={12} /> : <LuChevronRight size={12} />}
                                        <span className="fnref-group-label">{g.label}</span>
                                        <span className="fnref-group-n">{g.items.length}</span>
                                    </button>
                                    {abierto && (
                                        <>
                                            {g.desc && <p className="fnref-group-desc">{g.desc}</p>}
                                            {/* Sangrados y con guía vertical: sin eso el grupo
                                                parecía vacío y las funciones parecían una lista
                                                suelta que venía después, no su contenido. */}
                                            <div className="fnref-group-items">
                                                {g.items.map(fn => (
                                                    <button
                                                        key={fn.function_name}
                                                        className={`fnref-item${selected?.function_name === fn.function_name ? ' fnref-item--active' : ''}`}
                                                        onClick={() => setSelected(fn)}
                                                    >
                                                        <span className="fnref-item-name">{fn.function_name}</span>
                                                        {fn.function_type && <span className="fnref-item-type">{TYPE_LABEL[fn.function_type] || fn.function_type}</span>}
                                                    </button>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            );
                        }) : filtered.map(fn => (
                            <button
                                key={fn.function_name}
                                className={`fnref-item${selected?.function_name === fn.function_name ? ' fnref-item--active' : ''}`}
                                onClick={() => setSelected(fn)}
                            >
                                <span className="fnref-item-name">{fn.function_name}</span>
                                {fn.function_type && <span className="fnref-item-type">{TYPE_LABEL[fn.function_type] || fn.function_type}</span>}
                            </button>
                        ))}
                        {filtered.length === 0 && <Vacio compacto titulo={<>No functions match “{q}”</>} />}
                    </div>

                    {selected && (
                        <div className="fnref-detail">
                            <div className="fnref-detail-head">
                                <span className="fnref-detail-name">{selected.function_name}</span>
                                <div className="fnref-detail-badges">
                                    {selected.function_type && <span className="fnref-badge">{TYPE_LABEL[selected.function_type] || selected.function_type}</span>}
                                    {selected.category && <span className="fnref-badge fnref-badge--cat">{selected.category}</span>}
                                    {selected.documented === false && <span className="fnref-badge fnref-badge--undoc" title="Auto-generated from the engine (no curated doc)">auto</span>}
                                </div>
                                <button className="fnref-detail-close" onClick={() => setSelected(null)} title="Close"><LuX size={14} /></button>
                            </div>

                            <div className="fnref-sig-row">
                                <code className="fnref-sig">{detail.signature}</code>
                                <button className="fnref-copy" onClick={() => copy(detail.call, 'sig')} title="Copy call">
                                    {copied === 'sig' ? <LuCheck size={14} /> : <LuCopy size={14} />}
                                </button>
                            </div>

                            {selected.return_type && (
                                <div className="fnref-ret"><span>Returns</span> <code>{selected.return_type}</code></div>
                            )}

                            {detail.params.length > 0 && (
                                <div className="fnref-params">
                                    <div className="fnref-section-title">Parameters ({detail.params.length})</div>
                                    <div className="fnref-params-list">
                                        {detail.params.map((p, i) => (
                                            <div className="fnref-param" key={`${p.name}-${i}`}>
                                                <code className="fnref-param-name">{p.name}</code>
                                                {p.type && <span className="fnref-param-type">{p.type}</span>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {detail.text && (
                                <div className="fnref-desc">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{detail.text}</ReactMarkdown>
                                </div>
                            )}

                            {detail.examples.length > 0 && (
                                <div className="fnref-examples">
                                    <div className="fnref-section-title">Examples</div>
                                    {detail.examples.map((text, i) => (
                                        <div className="fnref-example" key={i}>
                                            <code>{text}</code>
                                            <button className="fnref-copy" onClick={() => copy(text, `ex${i}`)} title="Copy example">
                                                {copied === `ex${i}` ? <LuCheck size={14} /> : <LuCopy size={14} />}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
