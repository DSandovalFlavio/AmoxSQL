import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LuCircleAlert, LuPlus, LuX } from 'react-icons/lu';
import { Cargando } from '../base/Estados';
import { abrirArchivo, columnasDeEntrada, valoresDe } from './api';
import { claseDe, conHora, emparejar, ENTRADA_SQL, formatoDeFecha, NOMBRE_DE_CALCULO, nombrarResumen, nombreLibre, operadorInicial, pareja, PASOS, textoDeAviso, traer, valorTipado } from './clics';
import { ICONO_DE_PASO } from './barra';
import { esDeDatos, filas, nombreDeOrigen } from './modelo';

// ── Pedir algo al servidor para el formulario ───────────────────────────────

/** `{ d, error }` de una petición; se vuelve a pedir cuando cambia `clave` (null: no se pide). */
function usePeticion(clave, pedir) {
    const [r, setR] = useState({ clave: null, d: null, error: null });
    useEffect(() => {
        if (clave === null) return undefined;
        const corte = new AbortController();
        pedir(corte.signal).then((d) => setR({ clave, d, error: null }), (error) => { if (!corte.signal.aborted) setR({ clave, d: null, error }); });
        return () => corte.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave]);
    return r.clave === clave ? r : { d: null, error: null };
}

// ── Las piezas ──────────────────────────────────────────────────────────────

const Campo = ({ nombre, children }) => <label className="an-campo"><span>{nombre}</span>{children}</label>;
const Grupo = ({ nombre, children }) => <div className="an-campo" role="group" aria-label={nombre}><span>{nombre}</span>{children}</div>;

/** Una lista cerrada. `opciones`: textos o `[valor, texto]`. Un valor que ya no está se enseña como falta. */
function Elegir({ valor, opciones, onCambiar, vacio, etiqueta }) {
    const ops = opciones.map(o => (Array.isArray(o) ? o : [o, o]));
    const esta = ops.some(([v]) => String(v) === String(valor ?? ''));
    return (
        <select aria-label={etiqueta} value={valor ?? ''} onChange={(e) => onCambiar(e.target.value)}>
            {!esta && <option value={valor ?? ''} disabled>{valor ? `${valor} (missing)` : vacio || 'Choose…'}</option>}
            {ops.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
    );
}

/** Una caja: se aplica al dejar de escribir, con Enter o al salir. */
function Escribir({ valor, onCambiar, etiqueta, ...resto }) {
    const [texto, setTexto] = useState(String(valor ?? ''));
    const mandado = useRef(String(valor ?? ''));
    const reloj = useRef(null);
    const ultimo = useRef(null);
    useEffect(() => { ultimo.current = onCambiar; });
    // Lo cambió otro (deshacer, un valor por defecto que llegó después).
    useEffect(() => { const v = String(valor ?? ''); if (v !== mandado.current) { clearTimeout(reloj.current); mandado.current = v; setTexto(v); } }, [valor]);
    const mandar = (t) => { clearTimeout(reloj.current); reloj.current = null; if (t !== mandado.current) { mandado.current = t; ultimo.current(t); } };
    const pendiente = useRef(null);
    // Al cerrar el panel, lo escrito no se pierde.
    useEffect(() => () => { if (reloj.current) { clearTimeout(reloj.current); if (pendiente.current !== mandado.current) ultimo.current(pendiente.current); } }, []);
    return (
        <input type="text" aria-label={etiqueta} value={texto} {...resto}
            onChange={(e) => { const t = e.target.value; setTexto(t); pendiente.current = t; clearTimeout(reloj.current); reloj.current = setTimeout(() => mandar(t), 350); }}
            onBlur={() => mandar(texto)} onKeyDown={(e) => { if (e.key === 'Enter') mandar(texto); }} />
    );
}

/** Casillas para elegir varias columnas. */
function Casillas({ opciones, elegidas, onCambiar }) {
    return (
        <div className="an-casillas">
            {opciones.map(o => (
                <label key={o} className="an-casilla">
                    <input type="checkbox" checked={elegidas.includes(o)} onChange={(e) => onCambiar(e.target.checked ? opciones.filter(x => x === o || elegidas.includes(x)) : elegidas.filter(x => x !== o))} />
                    <span title={o}>{o}</span>
                </label>
            ))}
        </div>
    );
}

const Fichas = ({ textos, onQuitar }) => textos.length > 0 && (
    <div className="an-fichas">
        {textos.map((t, i) => <span key={i} className="an-ficha">{t}<button type="button" onClick={() => onQuitar(i)} title={`Remove ${t}`}><LuX size={12} /></button></span>)}
    </div>
);

/** Los valores que hay en una columna, para marcarlos en vez de escribirlos. */
function Valores({ consulta, columna, elegidos, onCambiar }) {
    const [busca, setBusca] = useState('');
    const [buscado, setBuscado] = useState('');
    useEffect(() => { const r = setTimeout(() => setBuscado(busca.trim()), 250); return () => clearTimeout(r); }, [busca]);
    const { d, error } = usePeticion(JSON.stringify([consulta, columna, buscado]), (s) => valoresDe({ ...consulta, columna, busca: buscado }, s));
    const vs = (d?.valores || []).map(v => ({ ...v, valor: String(v.valor) }));
    // Los marcados que no salen en la lista siguen a la vista: si no, no se podrían quitar.
    const sueltos = d ? elegidos.filter(e => !vs.some(v => v.valor === e)) : elegidos;
    const poner = (v, si) => onCambiar(si ? [...elegidos, v] : elegidos.filter(x => x !== v));
    return (
        <div className="an-valores">
            {(d?.mas || buscado || busca || vs.length > 8) && <input type="text" aria-label="Search the values" placeholder="Search…" value={busca} onChange={(e) => setBusca(e.target.value)} />}
            {error ? <p className="ddp-vacio">{error.message}</p> : !d ? <Cargando enLinea texto="Reading the values…" /> : (
                <div className="an-casillas an-casillas--alto">
                    {[...sueltos.map(valor => ({ valor, n: null })), ...vs].map(v => (
                        <label key={v.valor} className="an-casilla">
                            <input type="checkbox" checked={elegidos.includes(v.valor)} onChange={(e) => poner(v.valor, e.target.checked)} />
                            <span title={v.valor}>{v.valor === '' ? '(blank)' : v.valor}</span>
                            {v.n !== null && <small>{v.n.toLocaleString()}</small>}
                        </label>
                    ))}
                    {!vs.length && !sueltos.length && <p className="ddp-vacio">{buscado ? 'No values match.' : 'This column is empty.'}</p>}
                </div>
            )}
            {d?.mas && <p className="ddp-vacio">These are the most common ones. Search to find the rest.</p>}
        </div>
    );
}

/** El año, de los que hay en la columna. */
function Anio({ anios, valor, onCambiar, etiqueta }) {
    return <Elegir etiqueta={etiqueta} valor={valor ? String(valor) : ''} opciones={(anios || []).map(String)} onCambiar={onCambiar} vacio={anios ? 'Choose a year…' : 'Reading the years…'} />;
}
const useAnios = (consulta, columna) => {
    const { d } = usePeticion(columna ? JSON.stringify([consulta, columna, 'anios']) : null, (s) => valoresDe({ ...consulta, columna, anios: true }, s));
    return d ? d.valores.map(v => Number(v.valor)) : null;
};

// ── Los formularios ─────────────────────────────────────────────────────────
// Todos: `config`, `cols` (las columnas que recibe el paso), `consulta` (los pasos de antes) y
// `onCambiar(config, clave?)`: con `clave`, los cambios seguidos se deshacen juntos.

const nombres = (cols) => cols.map(c => c.nombre);
const numericas = (cols) => cols.filter(c => claseDe(c.tipo) === 'numero').map(c => c.nombre);
const deFecha = (cols) => cols.filter(c => claseDe(c.tipo) === 'fecha').map(c => c.nombre);
const tipoDe = (cols, n) => cols.find(c => c.nombre === n)?.tipo;

const VACIOS = [['IS NULL', 'is empty'], ['IS NOT NULL', 'is not empty']];
function condicionesDe(tipo) {
    switch (claseDe(tipo)) {
        case 'numero': return [['>', 'is more than'], ['>=', 'is at least'], ['<', 'is less than'], ['<=', 'is at most'], ['=', 'is'], ['IS DISTINCT FROM', 'is not'], ['BETWEEN', 'is between'], ...VACIOS];
        case 'fecha': return [['YEAR', 'is in the year'], ['>=', 'is on or after'], ['<', 'is before'], ...(conHora(tipo) ? [] : [['=', 'is'], ['BETWEEN', 'is between']]), ...VACIOS];
        case 'texto': return [['=', 'is'], ['IS DISTINCT FROM', 'is not'], ['CONTAINS', 'contains'], ...VACIOS];
        case 'logico': return [['=', 'is'], ...VACIOS];
        default: return VACIOS;
    }
}

function UnaCondicion({ c, i, cols, consulta, onCambiar }) {
    const tipo = tipoDe(cols, c.column);
    const clase = claseDe(tipo);
    const op = c.operator === 'IN' ? '=' : c.operator;
    const anios = useAnios(consulta, op === 'YEAR' && tipo ? c.column : null);
    const valor = (v, clave) => onCambiar({ ...c, ...v }, clave);
    const caja = (k, etiqueta) => (clase === 'fecha'
        ? <input type="date" aria-label={etiqueta} value={String(c[k] ?? '').slice(0, 10)} onChange={(e) => valor({ [k]: e.target.value }, `valor${i}${k}`)} />
        : <Escribir etiqueta={etiqueta} valor={c[k]} inputMode={clase === 'numero' ? 'decimal' : undefined} onCambiar={(v) => valor({ [k]: v }, `valor${i}${k}`)} />);
    return (
        <>
            <Campo nombre="Column"><Elegir valor={c.column} opciones={nombres(cols)} onCambiar={(column) => { const t = tipoDe(cols, column); onCambiar({ column, operator: operadorInicial(t), tipo: valorTipado(t) }); }} /></Campo>
            <Campo nombre="Condition"><Elegir valor={op} opciones={condicionesDe(tipo)} onCambiar={(operator) => {
                const { value: _, value2: __, ...resto } = c;
                // Un año no es una fecha ni al revés; entre «más que» y «menos que» el valor vale igual.
                const sirve = !Array.isArray(c.value) && (operator === 'YEAR') === (op === 'YEAR') && !VACIOS.some(([x]) => x === operator);
                onCambiar({ ...resto, operator, ...(sirve && c.value !== undefined ? { value: c.value } : {}) });
            }} /></Campo>
            {op === 'YEAR' ? <Campo nombre="Year"><Anio anios={anios} valor={c.value} onCambiar={(value) => valor({ value })} /></Campo>
                : VACIOS.some(([x]) => x === op) ? null
                    : clase === 'logico' ? <Campo nombre="Value"><Elegir valor={c.value === undefined ? '' : String(c.value)} opciones={[['true', 'yes'], ['false', 'no']]} onCambiar={(value) => valor({ value })} /></Campo>
                        : clase === 'texto' && op === '=' ? (
                            <Grupo nombre="Values"><Valores consulta={consulta} columna={c.column} elegidos={[].concat(c.value ?? []).map(String)}
                                onCambiar={(vs) => { const { value: _, ...resto } = c; onCambiar(vs.length > 1 ? { ...resto, operator: 'IN', value: vs } : { ...resto, operator: '=', ...(vs.length ? { value: vs[0] } : {}) }, `valores${i}`); }} /></Grupo>
                        ) : op === 'BETWEEN' ? <Grupo nombre="From and to"><div className="an-dos">{caja('value', 'From')}{caja('value2', 'To')}</div></Grupo>
                            : <Campo nombre="Value">{caja('value', 'Value')}</Campo>}
        </>
    );
}

function Filtrar({ config, cols, consulta, onCambiar }) {
    const cs = config.conditions;
    const poner = (conditions, clave) => onCambiar({ ...config, conditions }, clave);
    return (
        <>
            {cs.map((c, i) => (
                <div key={i} className="an-condicion">
                    {i > 0 && <Elegir etiqueta="How the conditions combine" valor={config.connector || 'AND'} opciones={[['AND', 'and'], ['OR', 'or']]} onCambiar={(connector) => onCambiar({ ...config, connector })} />}
                    <UnaCondicion c={c} i={i} cols={cols} consulta={consulta} onCambiar={(x, clave) => poner(cs.map((y, k) => (k === i ? x : y)), clave)} />
                    {cs.length > 1 && <button type="button" className="ddr-enlace ddr-enlace--gris ddr-enlace--suelto" onClick={() => poner(cs.filter((_, k) => k !== i))}>Remove this condition</button>}
                </div>
            ))}
            <button type="button" className="ddr-enlace ddr-enlace--suelto" onClick={() => poner([...cs, { ...cs[cs.length - 1], value: undefined, value2: undefined, operator: operadorInicial(tipoDe(cols, cs[cs.length - 1].column)) }])}><LuPlus size={12} /> Add a condition</button>
        </>
    );
}

const FUNCIONES = [['SUM', 'Sum'], ['AVG', 'Average'], ['MIN', 'Smallest'], ['MAX', 'Largest'], ['MEDIAN', 'Median'], ['COUNT', 'Count']];
const PERIODOS = ['year', 'quarter', 'month', 'week', 'day'];

function Resumir({ config, cols, onCambiar }) {
    const grupos = config.groupColumns || [];
    const poner = (c) => onCambiar(nombrarResumen({ ...config, ...c }));
    const deGrupo = (g) => (typeof g === 'string' ? g : g.unit ? `${g.unit} of ${g.column}` : g.column);
    const deCuenta = (a) => (a.column === '*' ? 'Count of rows' : a.func === 'COUNT_DISTINCT' ? `Different values of ${a.column}` : `${FUNCIONES.find(f => f[0] === a.func)?.[1] || a.func} of ${a.column}`);
    const cuentas = [['COUNT|*', 'Count of rows'], ...cols.flatMap(({ nombre: c, tipo }) => {
        const clase = claseDe(tipo);
        if (clase === 'numero') return [...FUNCIONES.slice(0, 5).map(([f, t]) => [`${f}|${c}`, `${t} of ${c}`]), [`COUNT_DISTINCT|${c}`, `Different values of ${c}`]];
        return [...(clase === 'fecha' ? [[`MIN|${c}`, `Earliest ${c}`], [`MAX|${c}`, `Latest ${c}`]] : []), ...(clase === 'otro' ? [] : [[`COUNT_DISTINCT|${c}`, `Different values of ${c}`]])];
    })].filter(([v]) => !config.aggregations.some(a => `${a.func}|${a.column}` === v));
    const libres = cols.flatMap(({ nombre: c, tipo }) => (claseDe(tipo) === 'fecha' ? PERIODOS.map(u => [`${u}|${c}`, `${u} of ${c}`]) : claseDe(tipo) === 'otro' ? [] : [[`|${c}`, c]]))
        .filter(([v]) => !grupos.some(g => `${g.unit || ''}|${g.column || g}` === v));
    const cortar = (v) => { const i = v.indexOf('|'); return [v.slice(0, i), v.slice(i + 1)]; };
    return (
        <>
            <Grupo nombre="Show">
                <Fichas textos={config.aggregations.map(deCuenta)} onQuitar={(i) => poner({ aggregations: config.aggregations.filter((_, k) => k !== i) })} />
                <Elegir etiqueta="Add a number" valor="" vacio="Add a number…" opciones={cuentas} onCambiar={(v) => { const [func, column] = cortar(v); poner({ aggregations: [...config.aggregations, { func, column }] }); }} />
            </Grupo>
            <Grupo nombre="For each">
                <Fichas textos={grupos.map(deGrupo)} onQuitar={(i) => poner({ groupColumns: grupos.filter((_, k) => k !== i) })} />
                <Elegir etiqueta="Add a column to group by" valor="" vacio="Add a column…" opciones={libres} onCambiar={(v) => { const [unit, column] = cortar(v); poner({ groupColumns: [...grupos, unit ? { column, unit } : column] }); }} />
            </Grupo>
        </>
    );
}

function Ordenar({ config, cols, onCambiar }) {
    const cs = config.sortColumns;
    const poner = (sortColumns) => onCambiar({ ...config, sortColumns });
    const sentidos = (n) => ({ numero: [['DESC', 'Largest first'], ['ASC', 'Smallest first']], fecha: [['DESC', 'Newest first'], ['ASC', 'Oldest first']] }[claseDe(tipoDe(cols, n))] || [['ASC', 'A to Z'], ['DESC', 'Z to A']]);
    const libre = cols.find(c => !cs.some(x => x.column === c.nombre));
    return (
        <>
            {cs.map((c, i) => (
                <div key={i} className="an-condicion">
                    <Campo nombre={i ? 'Then by' : 'Column'}><Elegir valor={c.column} opciones={nombres(cols)} onCambiar={(column) => poner(cs.map((x, k) => (k === i ? { ...x, column, tipo: valorTipado(tipoDe(cols, column)) } : x)))} /></Campo>
                    <Campo nombre="Order"><Elegir valor={c.direction || 'ASC'} opciones={sentidos(c.column)} onCambiar={(direction) => poner(cs.map((x, k) => (k === i ? { ...x, direction } : x)))} /></Campo>
                    {cs.length > 1 && <button type="button" className="ddr-enlace ddr-enlace--gris ddr-enlace--suelto" onClick={() => poner(cs.filter((_, k) => k !== i))}>Remove this column</button>}
                </div>
            ))}
            {libre && <button type="button" className="ddr-enlace ddr-enlace--suelto" onClick={() => poner([...cs, { column: libre.nombre, direction: 'ASC', tipo: valorTipado(libre.tipo) }])}><LuPlus size={12} /> Then by another column</button>}
        </>
    );
}

const OTRO_NUMERO = '\u0000numero';
function Calcular({ config, cols, onCambiar }) {
    const lado = (k, nombre) => {
        const o = config[k] || {};
        const esNumero = o.column == null;
        return (
            <Grupo nombre={nombre}>
                <Elegir etiqueta={nombre} valor={esNumero ? OTRO_NUMERO : o.column} opciones={[...numericas(cols), [OTRO_NUMERO, 'A number…']]} onCambiar={(v) => onCambiar({ ...config, [k]: v === OTRO_NUMERO ? { value: '' } : { column: v } })} />
                {esNumero && <Escribir etiqueta={`${nombre}: number`} valor={o.value} inputMode="decimal" placeholder="For example, 1.16" onCambiar={(value) => onCambiar({ ...config, [k]: { value } }, `calc${k}`)} />}
            </Grupo>
        );
    };
    const deCajon = Object.values(NOMBRE_DE_CALCULO).some(n => config.name === n || config.name?.startsWith(`${n} `));
    return (
        <>
            {lado('left', 'First')}
            <Campo nombre="Operation"><Elegir valor={config.operator} opciones={[['+', 'plus (+)'], ['-', 'minus (−)'], ['*', 'times (×)'], ['/', 'divided by (÷)']]} onCambiar={(operator) => onCambiar({ ...config, operator, ...(deCajon ? { name: nombreLibre(NOMBRE_DE_CALCULO[operator], nombres(cols)) } : {}) })} /></Campo>
            {lado('right', 'Second')}
            <Campo nombre="Name of the new column"><Escribir valor={config.name} onCambiar={(n) => onCambiar({ ...config, name: n.trim() ? nombreLibre(n.trim(), nombres(cols)) : '' }, 'nombre')} /></Campo>
            {!numericas(cols).length && <p className="ddp-vacio">There are no numbers in these columns. If one of them holds numbers as text, turn it into a number first, from its column menu.</p>}
        </>
    );
}

function Combinar({ config, cols, onCambiar, archivos, tablas }) {
    const { source, keys, columns } = config;
    const [fallo, setFallo] = useState(null);
    const clave = source ? JSON.stringify(source) : null;
    const { d, error } = usePeticion(clave, (s) => columnasDeEntrada({ origen: source, pasos: [] }, s));
    const otras = d?.columnas;
    // Recién elegido: por dónde coinciden y qué traer, ya puesto.
    useEffect(() => { if (otras && !keys.length) onCambiar({ ...config, ...emparejar(cols, otras) }, 'mismo'); }, [otras]); // eslint-disable-line react-hooks/exhaustive-deps

    const elegir = async (v) => {
        setFallo(null);
        const [t, x] = [v[0], v.slice(1)];
        try {
            const nuevo = t === 'a' ? (await abrirArchivo(x)).origen : { tipo: 'tabla', ...JSON.parse(x) };
            onCambiar({ ...config, source: nuevo, keys: [], columns: [] });
        } catch (e) { setFallo(e.message); }
    };
    const valor = !source ? '' : source.tipo === 'archivo' ? `a${source.ruta}` : `t${JSON.stringify({ esquema: source.esquema, tabla: source.tabla })}`;
    const opciones = [...(archivos || []).filter(a => esDeDatos(a.ruta)).map(a => [`a${a.ruta}`, a.ruta]), ...tablas.map(t => [`t${JSON.stringify({ esquema: t.esquema, tabla: t.tabla })}`, `${t.tabla} (table)`])];
    if (source && !opciones.some(([v]) => v === valor)) opciones.unshift([valor, nombreDeOrigen(source)]);
    const traidas = columns.map(c => (typeof c === 'string' ? c : c.name));
    return (
        <>
            <Campo nombre="File or table"><Elegir valor={valor} opciones={opciones} onCambiar={elegir} vacio="Choose what to combine with…" /></Campo>
            {d?.hojas?.length > 1 && <Campo nombre="Sheet"><Elegir valor={source.excel?.hoja} opciones={d.hojas} onCambiar={(hoja) => onCambiar({ ...config, source: { ...source, excel: { hoja } }, keys: [], columns: [] })} /></Campo>}
            {(fallo || error) && <p className="an-nota an-nota--error"><LuCircleAlert size={14} /><span>{fallo || error.message}</span></p>}
            {source && !otras && !error && <Cargando enLinea texto={`Reading ${nombreDeOrigen(source)}…`} />}
            {otras && (
                <>
                    <Grupo nombre="Where these match">
                        {keys.map((k, i) => (
                            <div key={i} className="an-pareja">
                                <Elegir etiqueta="Column here" valor={k.left} opciones={nombres(cols)} onCambiar={(left) => onCambiar({ ...config, keys: keys.map((x, j) => (j === i ? pareja(left, x.right, cols, otras) : x)) })} />
                                <Elegir etiqueta="Column in the other file" valor={k.right} opciones={nombres(otras)} onCambiar={(right) => onCambiar({ ...config, keys: keys.map((x, j) => (j === i ? pareja(x.left, right, cols, otras) : x)) })} />
                                {keys.length > 1 && <button type="button" className="an-icono" title="Remove this match" onClick={() => onCambiar({ ...config, keys: keys.filter((_, j) => j !== i) })}><LuX size={12} /></button>}
                            </div>
                        ))}
                        <button type="button" className="ddr-enlace ddr-enlace--suelto" onClick={() => onCambiar({ ...config, keys: [...keys, { left: '', right: '' }] })}><LuPlus size={12} /> Match by another column too</button>
                    </Grupo>
                    <Grupo nombre="Columns to bring"><Casillas opciones={nombres(otras).filter(n => !keys.some(k => k.right === n) || traidas.includes(n))} elegidas={traidas} onCambiar={(ns) => onCambiar({ ...config, columns: traer(ns, cols) })} /></Grupo>
                    <label className="an-casilla"><input type="checkbox" checked={!!config.onlyMatches} onChange={(e) => onCambiar({ ...config, onlyMatches: e.target.checked || undefined })} /><span>Leave out the rows without a match</span></label>
                </>
            )}
        </>
    );
}

function Convertir({ config, cols, consulta, onCambiar }) {
    const { d } = usePeticion(config.to === 'date' && config.column ? JSON.stringify([consulta, config.column]) : null, (s) => valoresDe({ ...consulta, columna: config.column }, s));
    const ver = (to) => onCambiar({ column: config.column, to, ...(to === 'date' ? { format: formatoDeFecha((d?.valores || []).map(v => v.valor)) } : {}) });
    // Elegida «fecha» sin haber visto los valores: cuando llegan, se afina.
    const tocado = useRef(!!config.format && config.format !== 'iso');
    useEffect(() => { if (d && config.to === 'date' && !tocado.current) { const format = formatoDeFecha(d.valores.map(v => v.valor)); if (format !== config.format) onCambiar({ ...config, format }, 'mismo'); } }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
    return (
        <>
            <Campo nombre="Column"><Elegir valor={config.column} opciones={nombres(cols)} onCambiar={(column) => { tocado.current = false; onCambiar({ ...config, column }); }} /></Campo>
            <Campo nombre="Turn it into"><Elegir valor={config.to} opciones={[['number', 'a number'], ['date', 'a date'], ['text', 'text']]} onCambiar={ver} /></Campo>
            {config.to === 'date' && <Campo nombre="How the dates are written"><Elegir valor={config.format || 'iso'} opciones={[['iso', 'Year first: 2025-03-14'], ['dmy', 'Day first: 14/03/2025'], ['mdy', 'Month first: 03/14/2025'], ['excel', 'Excel numbers: 45730']]} onCambiar={(format) => { tocado.current = true; onCambiar({ ...config, format }); }} /></Campo>}
        </>
    );
}

function Pivotar({ config, cols, onCambiar }) {
    const c = (k, nombre, ops) => <Campo nombre={nombre}><Elegir valor={config[k]} opciones={ops} onCambiar={(v) => onCambiar({ ...config, [k]: v })} /></Campo>;
    return (
        <>
            {c('groupColumn', 'One row for each', nombres(cols))}
            {c('pivotColumn', 'One column for each', nombres(cols))}
            {c('valueColumn', 'Fill it with', config.aggFunc === 'COUNT' ? nombres(cols) : numericas(cols))}
            {c('aggFunc', 'Calculated as', FUNCIONES)}
        </>
    );
}

function Comparar({ config, cols, consulta, onCambiar }) {
    const anios = useAnios(consulta, config.dateColumn && tipoDe(cols, config.dateColumn) ? config.dateColumn : null);
    // Los dos últimos, si nadie ha elegido.
    useEffect(() => { if (anios?.length > 1 && !config.first && !config.second) onCambiar({ ...config, first: anios[1], second: anios[0] }, 'mismo'); }, [anios?.join()]); // eslint-disable-line react-hooks/exhaustive-deps
    const c = (k, nombre, ops) => <Campo nombre={nombre}><Elegir valor={config[k]} opciones={ops} onCambiar={(v) => onCambiar({ ...config, [k]: v })} /></Campo>;
    if (!deFecha(cols).length) return <p className="ddp-vacio">Comparing years needs a date column. If one of them holds dates as text, turn it into a date first, from its column menu.</p>;
    const grupos = config.groupColumns || [];
    return (
        <>
            {c('column', 'What to compare', numericas(cols))}
            {c('func', 'Calculated as', FUNCIONES)}
            <Campo nombre="Date"><Elegir valor={config.dateColumn} opciones={deFecha(cols)} onCambiar={(dateColumn) => onCambiar({ ...config, dateColumn, first: undefined, second: undefined })} /></Campo>
            <Grupo nombre="Years"><div className="an-dos">
                <Anio etiqueta="First year" anios={anios} valor={config.first} onCambiar={(v) => onCambiar({ ...config, first: Number(v) })} />
                <Anio etiqueta="Second year" anios={anios} valor={config.second} onCambiar={(v) => onCambiar({ ...config, second: Number(v) })} />
            </div></Grupo>
            {anios?.length === 1 && <p className="ddp-vacio">There is only one year in this column.</p>}
            <Grupo nombre="For each">
                <Fichas textos={grupos} onQuitar={(i) => onCambiar({ ...config, groupColumns: grupos.filter((_, k) => k !== i) })} />
                <Elegir etiqueta="Add a column to group by" valor="" vacio="Add a column…" opciones={cols.filter(x => ['texto', 'numero', 'logico'].includes(claseDe(x.tipo)) && x.nombre !== config.column && !grupos.includes(x.nombre)).map(x => x.nombre)} onCambiar={(v) => onCambiar({ ...config, groupColumns: [...grupos, v] })} />
            </Grupo>
        </>
    );
}

/** Las columnas por las que se separa, como fichas. `fuera`: las que no tiene sentido ofrecer. */
function PorCada({ nombre, vacio, config, cols, fuera = [], onCambiar }) {
    const grupos = config.groupColumns || [];
    return (
        <Grupo nombre={nombre}>
            <Fichas textos={grupos} onQuitar={(i) => onCambiar({ ...config, groupColumns: grupos.filter((_, k) => k !== i) })} />
            <Elegir etiqueta={nombre} valor="" vacio={vacio} opciones={cols.filter(x => claseDe(x.tipo) !== 'otro' && !fuera.includes(x.nombre) && !grupos.includes(x.nombre)).map(x => x.nombre)} onCambiar={(v) => onCambiar({ ...config, groupColumns: [...grupos, v] })} />
        </Grupo>
    );
}
const NombreNuevo = ({ config, cols, onCambiar }) => <Campo nombre="Name of the new column"><Escribir valor={config.name} onCambiar={(n) => onCambiar({ ...config, name: n.trim() ? nombreLibre(n.trim(), nombres(cols)) : '' }, 'nombre')} /></Campo>;

function Parte({ config, cols, onCambiar }) {
    return (
        <>
            <Campo nombre="Number"><Elegir valor={config.column} opciones={numericas(cols)} onCambiar={(column) => onCambiar({ ...config, column })} /></Campo>
            <PorCada nombre="Out of the total of each" vacio="The whole table" config={config} cols={cols} fuera={[config.column]} onCambiar={onCambiar} />
            <NombreNuevo config={config} cols={cols} onCambiar={onCambiar} />
            <p className="ddp-vacio">Each row shows its part of the total, in percent. To see it by group, summarize first.</p>
        </>
    );
}

function MejoresDeCada({ config, cols, onCambiar }) {
    return (
        <>
            <PorCada nombre="For each" vacio="Add a column…" config={config} cols={cols} fuera={[config.column]} onCambiar={onCambiar} />
            <Campo nombre="Keep the rows with the"><Elegir valor={config.direction || 'DESC'} opciones={[['DESC', 'largest'], ['ASC', 'smallest']]} onCambiar={(direction) => onCambiar({ ...config, direction })} /></Campo>
            <Campo nombre="Number"><Elegir valor={config.column} opciones={numericas(cols)} onCambiar={(column) => onCambiar({ ...config, column })} /></Campo>
            <Campo nombre="How many of each"><Escribir valor={config.count} inputMode="numeric" onCambiar={(count) => onCambiar({ ...config, count: count.trim() }, 'filas')} /></Campo>
            <p className="ddp-vacio">If two rows tie, both stay.</p>
        </>
    );
}

function Cambio({ config, cols, onCambiar }) {
    return (
        <>
            <Campo nombre="Number"><Elegir valor={config.column} opciones={numericas(cols)} onCambiar={(column) => onCambiar({ ...config, column })} /></Campo>
            <Campo nombre="Compared with the row before, in order of"><Elegir valor={config.orderColumn} opciones={cols.filter(c => c.nombre !== config.column).map(c => c.nombre)} onCambiar={(orderColumn) => onCambiar({ ...config, orderColumn })} /></Campo>
            <Campo nombre="Shown as"><Elegir valor={config.as || 'amount'} opciones={[['amount', 'the difference'], ['percent', 'a percentage']]} onCambiar={(as) => onCambiar({ ...config, as })} /></Campo>
            <PorCada nombre="Separately for each" vacio="Add a column…" config={config} cols={cols} fuera={[config.column, config.orderColumn]} onCambiar={onCambiar} />
            <NombreNuevo config={config} cols={cols} onCambiar={onCambiar} />
            <p className="ddp-vacio">It needs one row for each month, year or whatever you compare: summarize first.</p>
        </>
    );
}

function EnSql({ config, desde, onCambiar }) {
    const [texto, setTexto] = useState(config.sql);
    const [visto, setVisto] = useState(config.sql);
    if (visto !== config.sql) { setVisto(config.sql); setTexto(config.sql); }
    const correr = () => { if (texto !== config.sql) onCambiar({ sql: texto }); };
    return (
        <>
            <Campo nombre="Query"><textarea className="an-sql" rows={10} spellCheck={false} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); correr(); } }} /></Campo>
            <p className="ddp-vacio">{desde || ENTRADA_SQL} is the result of the step before. It can only read data.</p>
            <button type="button" className="btn-secundario btn--peq an-suelto" disabled={texto === config.sql} onClick={correr}>Apply (Ctrl+Enter)</button>
        </>
    );
}

const FORMULARIOS = {
    filter: Filtrar, group_aggregate: Resumir, sort: Ordenar, calculate: Calcular, lookup: Combinar, convert: Convertir, pivot: Pivotar, compare_periods: Comparar, share_of_total: Parte, top_per_group: MejoresDeCada, change_from_previous: Cambio,
    first_rows: ({ config, onCambiar }) => <Campo nombre="How many rows"><Escribir valor={config.count} inputMode="numeric" onCambiar={(count) => onCambiar({ ...config, count: count.trim() }, 'filas')} /></Campo>,
    drop_columns: ({ config, cols, onCambiar }) => <Grupo nombre="Columns to hide"><Casillas opciones={nombres(cols)} elegidas={config.columns} onCambiar={(columns) => onCambiar({ ...config, columns })} /></Grupo>,
    deduplicate: ({ config, cols, onCambiar }) => (
        <>
            <Grupo nombre="Keep one row for each"><Casillas opciones={nombres(cols)} elegidas={config.keyColumns || []} onCambiar={(keyColumns) => onCambiar({ ...config, keyColumns })} /></Grupo>
            <p className="ddp-vacio">{(config.keyColumns || []).length ? 'The first row of each one stays.' : 'With nothing chosen, only rows that are the same in every column are removed.'}</p>
        </>
    ),
    rename_columns: ({ config, cols, onCambiar }) => config.renames.map((r, i) => (
        <div key={i} className="an-condicion">
            <Campo nombre="Column"><Elegir valor={r.from} opciones={nombres(cols)} onCambiar={(from) => onCambiar({ renames: config.renames.map((x, k) => (k === i ? { ...x, from } : x)) })} /></Campo>
            <Campo nombre="New name"><Escribir valor={r.to} onCambiar={(t) => onCambiar({ renames: config.renames.map((x, k) => (k === i ? { ...x, to: t.trim() ? nombreLibre(t.trim(), nombres(cols).filter(n => n !== r.from)) : '' } : x)) }, `nombre${i}`)} /></Campo>
        </div>
    )),
};

/**
 * El panel de un paso: su formulario, sobre las columnas que recibe (no las que se ven: tras
 * resumir, `ventas` ya no está y aun así se le puede añadir el promedio).
 *
 * `indice`: su sitio entre los pasos de la respuesta. `dicho`: lo que el servidor dice de él.
 */
export default function Paso({ paso, indice, plana, dicho, revisado, archivos, tablas, onCambiar, onQuitar, onCerrar }) {
    const antes = useMemo(() => ({ origen: plana.origen, pasos: plana.pasos.slice(0, plana.previos + indice) }), [plana, indice]);
    const { d, error } = usePeticion(paso.tipo === 'sql' ? null : JSON.stringify(antes), (s) => columnasDeEntrada(antes, s));
    // Mientras se recalculan, las de antes: el formulario no parpadea.
    const [cols, setCols] = useState(null);
    if (d && d.columnas !== cols) setCols(d.columnas);

    const cuerpo = useRef(null);
    const listo = paso.tipo === 'sql' || !!cols;
    useEffect(() => { if (listo) cuerpo.current?.querySelector('select, input, textarea')?.focus({ preventScroll: true }); }, [listo]);
    const cambiar = useCallback((config, clave) => onCambiar(config, clave), [onCambiar]);

    const Icono = ICONO_DE_PASO[paso.tipo] || LuCircleAlert;
    const Formulario = paso.tipo === 'sql' ? EnSql : FORMULARIOS[paso.tipo];
    const aviso = textoDeAviso(revisado?.aviso, paso);
    const estado = dicho?.roto ? 'Cannot be calculated' : dicho?.falta ? 'Not finished yet' : revisado ? `${filas(revisado.filas)} after this step` : dicho?.frase || '';
    return (
        <aside className="ddp" aria-label={`Step ${indice + 1}`} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onCerrar(); } }}>
            <div className="ddp-cab">
                <Icono size={14} />
                <div className="ddp-titulo"><b>{`Step ${indice + 1} · ${PASOS[paso.tipo] || 'Unknown step'}`}</b><span>{estado}</span></div>
                <button type="button" className="ddp-cerrar" onClick={onCerrar} title="Close"><LuX size={14} /></button>
            </div>
            <div className="ddp-cuerpo" ref={cuerpo}>
                {dicho?.roto && <p className="an-nota an-nota--error" role="status"><LuCircleAlert size={14} /><span>{`${dicho.roto}.`}</span></p>}
                {aviso && !dicho?.roto && !dicho?.falta && <p className="an-nota" role="status"><LuCircleAlert size={14} /><span>{aviso.entero}</span></p>}
                {!Formulario ? <p className="ddp-vacio">This step was made with another version of AmoxSQL.</p>
                    : error ? <p className="ddp-vacio">{error.message}</p>
                        : !listo ? <Cargando texto="Reading the columns…" />
                            : <div className="an-form"><Formulario config={paso.config} desde={paso.desde} cols={cols} consulta={antes} archivos={archivos} tablas={tablas} onCambiar={cambiar} /></div>}
            </div>
            <div className="an-pie-panel an-pie-panel--dos">
                <button type="button" className="btn-texto btn--peq" onClick={onQuitar}>Remove step</button>
                <button type="button" className="btn-secundario btn--peq" onClick={onCerrar}>Done</button>
            </div>
        </aside>
    );
}
