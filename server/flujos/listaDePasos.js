/**
 * Una lista de pasos ⇄ un `.sql` normal (Analyst, F0; Dec-98).
 *
 * Cada paso es un bloque `WITH` con su frase como comentario, y los pasos viajan en un
 * comentario al final. Así el archivo lo corre cualquiera, y Analyst lo vuelve a abrir como
 * pasos. **Manda el SQL**: al abrir, un bloque que alguien tocó a mano deja de ser visual y
 * pasa a ser un paso `sql` con su texto tal cual. Nada se pierde y nada se adivina.
 *
 *     -- Which region sold the most?
 *     WITH data AS (
 *       SELECT * FROM read_csv('ventas.csv')
 *     ),
 *     -- Sum of ventas by region
 *     step_1 AS (
 *       SELECT "region", SUM("ventas") AS "ventas" FROM data AS _src GROUP BY "region"
 *     )
 *     SELECT * FROM step_1
 *     ORDER BY "region" ASC
 *
 *     (y el comentario `amoxsql:analyst`, con los pasos en JSON)
 *
 * El documento:
 *   { titulo, origen, pasos: [{ tipo, config, bloque?, nota?, desde?, final? }] }
 *   - `origen`: { tipo: 'archivo', ruta, formato?, excel?, csv? } · { tipo: 'tabla', esquema?, tabla }
 *     · { tipo: 'fuente', nombre } · { tipo: 'sql', sql, entera? }
 *   - un paso usa el tipo y la configuración de Data Flow. Aquí no se escribe SQL de ningún
 *     paso: lo da `pasos.js`.
 *   - `bloque`: su nombre en el archivo (también en `origen`); `nota`: el comentario, si no es la frase del paso.
 *   - sólo en los `sql`: `desde`, el nombre con el que su texto llama a la entrada (si se mete
 *     un paso antes, se reescribe); `final`: es la consulta del final, no un bloque.
 *
 * Puro: no toca el motor ni el disco.
 */
const crypto = require('crypto');
const { PASOS, PASOS_DE_LISTA, PERIODOS, ordenar, nombreDeGrupo, col } = require('./pasos');
const { piezas, nombreDe, mismoNombre, esencia } = require('./lexicoSql');

const VERSION = 1;
const MARCA = 'amoxsql:analyst';
const NUESTRO = /^(data|step_\d+)$/i;

// ── Los tipos de paso que hay en una lista ──────────────────────────────────

const FUNCIONES = { SUM: 'Sum', AVG: 'Average', MIN: 'Smallest', MAX: 'Largest', MEDIAN: 'Median', COUNT: 'Count', COUNT_DISTINCT: 'Different values' };
const OPERADORES = {
    '=': 'is', 'IS DISTINCT FROM': 'is not', '>': 'is more than', '>=': 'is at least', '<': 'is less than', '<=': 'is at most',
    CONTAINS: 'contains', YEAR: 'is in', IN: 'is one of', BETWEEN: 'is between', 'IS NULL': 'is empty', 'IS NOT NULL': 'is not empty',
};
const SIN_VALOR = new Set(['IS NULL', 'IS NOT NULL']);
const vacio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
const y = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs.join(''));

const deAgregado = (a) => (a.func === 'COUNT' && a.column === '*' ? 'Count of rows' : `${FUNCIONES[a.func]} of ${a.column}`);
const deGrupo = (g) => (typeof g === 'string' ? g : g.unit ? `${g.unit} of ${g.column}` : g.column);
const deOperando = (o) => (o.column != null ? o.column : o.value);
// De una fecha se dice «on or after», no «at least».
const DE_FECHA = { '>': 'is after', '>=': 'is on or after', '<': 'is before', '<=': 'is on or before' };
const deCondicion = (c) => `${c.column} ${(c.tipo === 'fecha' && DE_FECHA[c.operator]) || OPERADORES[c.operator]}${SIN_VALOR.has(c.operator) ? '' : c.operator === 'BETWEEN' ? ` ${c.value} and ${c.value2}` : ` ${[].concat(c.value).join(', ')}`}`;
const nombreDeAgregado = (a) => a.alias || (a.column === '*' ? 'count' : `${String(a.func).toLowerCase()}_${a.column}`);

function repetido(nombres) {
    const vistos = new Set();
    return nombres.find(n => { const k = String(n).toLowerCase(); if (vistos.has(k)) return true; vistos.add(k); return false; }) ?? null;
}

const PRIMERO = { numero: ['smallest first', 'largest first'], fecha: ['oldest first', 'newest first'], texto: ['A to Z', 'Z to A'] };

/**
 * Cada tipo: su definición en `pasos.js`, la frase que lee la persona, y lo que la lista
 * exige de más (`falta`): Data Flow deja escribir una función o un operador cualquiera; aquí
 * uno desconocido sería un clic que hace otra cosa.
 */
const TIPOS = {
    filter: {
        paso: PASOS.filter,
        frase: (c) => `Keep rows where ${c.conditions.map(deCondicion).join(c.connector === 'OR' ? ' or ' : ' and ')}`,
        falta: (c) => (c.conditions.some(x => !x.column || !Object.hasOwn(OPERADORES, x.operator)) || !['AND', 'OR', undefined].includes(c.connector) ? 'Choose a column and a condition'
            : c.conditions.some(x => (!SIN_VALOR.has(x.operator) && vacio(x.value)) || (x.operator === 'BETWEEN' && vacio(x.value2))) ? 'Choose a value'
                : c.conditions.some(x => x.operator === 'YEAR' && !/^\d{1,4}$/.test(String(x.value))) ? 'Choose a year'
                    : c.conditions.some(x => x.tipo === 'numero' && !SIN_VALOR.has(x.operator) && [].concat(x.value, x.operator === 'BETWEEN' ? x.value2 : []).some(v => !/^-?(\d+(\.\d+)?|\.\d+)$/.test(String(v).trim()))) ? 'Write a number, without commas'
                        : c.conditions.some(x => x.tipo === 'fecha' && ['=', '>', '>=', '<', '<=', 'BETWEEN'].includes(x.operator) && [x.value, x.operator === 'BETWEEN' ? x.value2 : x.value].some(v => !/^\d{4}-\d\d-\d\d/.test(String(v)))) ? 'Choose a date' : null),
    },
    group_aggregate: {
        paso: PASOS.group_aggregate,
        frase: (c) => `${c.aggregations.map(deAgregado).join(', ')}${(c.groupColumns || []).length ? ` by ${y(c.groupColumns.map(deGrupo))}` : ' in total'}${(c.having || []).length ? `, only where ${c.having.map(deCondicion).join(c.havingConnector === 'OR' ? ' or ' : ' and ')}` : ''}`,
        falta: (c) => {
            if (c.aggregations.some(a => !a.column || !Object.hasOwn(FUNCIONES, a.func) || (a.column === '*' && a.func !== 'COUNT'))) return 'Choose what to calculate';
            if ((c.groupColumns || []).some(g => (typeof g === 'string' ? !g : !g.column || (g.unit && !Object.hasOwn(PERIODOS, g.unit))))) return 'Choose what to group by';
            if (c.having && (!Array.isArray(c.having) || c.having.some(x => !x.column || !Object.hasOwn(OPERADORES, x.operator)))) return 'Choose a column and a condition';
            const doble = repetido([...(c.groupColumns || []).map(nombreDeGrupo), ...c.aggregations.map(nombreDeAgregado)]);
            return doble === null ? null : `Two columns would be called “${doble}”: rename one`;
        },
        orden: (c) => (c.groupColumns || []).map(g => ({ column: nombreDeGrupo(g), direction: 'ASC' })),
    },
    sort: {
        paso: PASOS.sort,
        frase: (c) => `Sort by ${c.sortColumns.map(x => `${x.column}, ${(PRIMERO[x.tipo] || PRIMERO.numero)[x.direction === 'DESC' ? 1 : 0]}`).join(', then ')}`,
        falta: (c) => (c.sortColumns.some(x => !x.column || !['ASC', 'DESC', undefined].includes(x.direction)) ? 'Choose the column to sort by' : null),
        orden: (c) => c.sortColumns.map(x => ({ column: x.column, direction: x.direction || 'ASC' })),
    },
    convert: {
        paso: PASOS_DE_LISTA.convert,
        frase: (c) => `Turn ${c.column} into ${{ number: 'a number', date: 'a date', text: 'text' }[c.to]}`,
        orden: (c, antes) => antes,
    },
    first_rows: { paso: PASOS_DE_LISTA.first_rows, frase: (c) => `Keep the first ${c.count} rows`, orden: (c, antes) => antes },
    calculate: {
        paso: PASOS_DE_LISTA.calculate,
        frase: (c) => `Add ${c.name} = ${deOperando(c.left)} ${{ '+': '+', '-': '−', '*': '×', '/': '÷' }[c.operator]} ${deOperando(c.right)}`,
        orden: (c, antes) => antes,
    },
    drop_columns: {
        paso: PASOS_DE_LISTA.drop_columns,
        frase: (c) => `Hide ${y(c.columns)}`,
        // Se ordena por lo que queda: si se ocultó la primera columna del orden, no hay con qué.
        orden: (c, antes) => { const k = antes.findIndex(o => c.columns.some(x => mismoNombre(x, o.column))); return k < 0 ? antes : antes.slice(0, k); },
    },
    rename_columns: {
        paso: PASOS_DE_LISTA.rename_columns,
        frase: (c) => `Rename ${y(c.renames.map(r => `${r.from} to ${r.to}`))}`,
        orden: (c, antes) => antes.map(o => ({ ...o, column: c.renames.find(r => mismoNombre(r.from, o.column))?.to ?? o.column })),
    },
    deduplicate: { paso: PASOS.deduplicate, frase: (c) => ((c.keyColumns || []).length ? `Keep one row for each ${y(c.keyColumns)}` : 'Remove repeated rows') },
    pivot: {
        paso: PASOS.pivot,
        frase: (c) => `${FUNCIONES[c.aggFunc || 'SUM']} of ${c.valueColumn} by ${c.groupColumn}, one column for each ${c.pivotColumn}`,
        falta: (c) => (Object.hasOwn(FUNCIONES, c.aggFunc || 'SUM') && c.aggFunc !== 'COUNT_DISTINCT' ? null : 'Choose what to calculate'),
        orden: (c) => [{ column: c.groupColumn, direction: 'ASC' }],
    },
    lookup: {
        paso: PASOS_DE_LISTA.lookup,
        frase: (c) => `Bring ${y(c.columns.map(x => (typeof x === 'string' ? x : x.alias || x.name)))} from ${nombreDeOrigen(c.source)}, matching ${y(c.keys.map(k => (k.left === k.right ? k.left : `${k.left} with ${k.right}`)))}`,
        falta: (c) => faltaOrigen(c.source),
        orden: (c, antes) => antes,
    },
    compare_periods: {
        paso: PASOS_DE_LISTA.compare_periods,
        frase: (c) => `Compare ${c.column}${(c.groupColumns || []).length ? ` by ${y(c.groupColumns)}` : ''}: ${c.first} and ${c.second}`,
        falta: (c) => (Object.hasOwn(FUNCIONES, c.func || 'SUM') && c.func !== 'COUNT_DISTINCT' ? null : 'Choose what to calculate'),
        orden: (c) => (c.groupColumns || []).map(column => ({ column, direction: 'ASC' })),
    },
    share_of_total: {
        paso: PASOS_DE_LISTA.share_of_total,
        frase: (c) => `Add ${c.name} = % of the total ${c.column}${(c.groupColumns || []).length ? ` of each ${y(c.groupColumns)}` : ''}`,
        orden: (c, antes) => antes,
    },
    top_per_group: {
        paso: PASOS_DE_LISTA.top_per_group,
        frase: (c) => `Keep the ${Number(c.count) === 1 ? '' : `${c.count} `}${c.direction === 'ASC' ? 'smallest' : 'largest'} ${c.column} for each ${y(c.groupColumns)}`,
        falta: (c) => (['ASC', 'DESC', undefined].includes(c.direction) ? null : 'Choose which ones to keep'),
        orden: (c) => [...c.groupColumns.map(column => ({ column, direction: 'ASC' })), { column: c.column, direction: c.direction || 'DESC' }],
    },
    change_from_previous: {
        paso: PASOS_DE_LISTA.change_from_previous,
        frase: (c) => `Add ${c.name} = ${c.as === 'percent' ? '% change' : 'change'} in ${c.column} from the ${c.orderColumn} before${(c.groupColumns || []).length ? `, for each ${y(c.groupColumns)}` : ''}`,
        orden: (c, antes) => (antes.length ? antes : [...(c.groupColumns || []), c.orderColumn].map(column => ({ column, direction: 'ASC' }))),
    },
    sql: { frase: () => 'Custom SQL', falta: (c) => faltaSql(c.sql) },
};
TIPOS.filter.orden = (c, antes) => antes;

/** Una consulta que cabe dentro de un bloque: una sola, que lee, y con sus paréntesis cerrados. */
const LEE = /^(select|with|from|values|table|pivot|unpivot)$/i;
function faltaSql(sql) {
    let ps;
    try { ps = piezas(sql).filter(p => p.tipo !== 'comentario'); } catch (e) { return e.message; }
    if (!ps.length) return 'Write the query of this step';
    let dentro = 0;
    for (const p of ps) {
        if (p.texto === '(') dentro++;
        if (p.texto === ')' && --dentro < 0) return 'There is a ) without its (';
        if (p.texto === ';') return 'A step is a single query';
    }
    if (dentro) return 'There is a ( without its )';
    return LEE.test(ps.find(p => p.texto !== '(')?.texto || '') ? null : 'A step can only read: start with SELECT';
}

/** Por qué un paso no se puede construir todavía, o null. */
function falta(paso) {
    const t = Object.hasOwn(TIPOS, paso?.tipo ?? '') ? TIPOS[paso.tipo] : null;
    if (!t) return `Unknown step “${paso?.tipo}”`;
    const c = paso.config || {};
    try { return (t.paso ? t.paso.falta(c) : null) || (t.falta ? t.falta(c) : null); } catch { return 'This step is incomplete'; }
}

/** La frase del paso: lo que lee la persona y el comentario de su bloque. Una sola línea. */
const frase = (paso) => TIPOS[paso.tipo].frase(paso.config || {}).replace(/\s+/g, ' ').trim();

/** Las columnas de su entrada que un paso necesita: si un paso de antes las quitó, no se puede calcular. */
function columnasQueUsa(paso) {
    const c = paso.config || {};
    const nombres = (xs) => (xs || []).map(x => (typeof x === 'string' ? x : x?.column));
    switch (paso.tipo) {
        case 'filter': return nombres(c.conditions);
        case 'group_aggregate': return [...nombres(c.groupColumns), ...nombres(c.aggregations).filter(x => x !== '*')];
        case 'sort': return nombres(c.sortColumns);
        case 'convert': return [c.column];
        case 'calculate': return [c.left?.column, c.right?.column].filter(x => x != null);
        case 'drop_columns': return c.columns || [];
        case 'rename_columns': return (c.renames || []).map(r => r.from);
        case 'deduplicate': return c.keyColumns || [];
        case 'pivot': return [c.groupColumn, c.pivotColumn, c.valueColumn];
        case 'lookup': return (c.keys || []).map(k => k.left);
        case 'share_of_total': case 'top_per_group': return [c.column, ...(c.groupColumns || [])];
        case 'change_from_previous': return [c.column, c.orderColumn, ...(c.groupColumns || [])];
        case 'compare_periods': return [c.column, c.dateColumn, ...(c.groupColumns || [])];
        default: return [];
    }
}

// ── De dónde salen los datos ────────────────────────────────────────────────

function nombreDeOrigen(o) {
    if (o.tipo === 'archivo') return String(o.ruta).split(/[\\/]/).pop();
    if (o.tipo === 'fuente') return o.nombre;
    if (o.tipo === 'tabla') return o.tabla;
    return 'a query';
}

function faltaOrigen(o) {
    switch (o?.tipo) {
        case 'archivo': return o.ruta ? null : 'Choose a file';
        case 'tabla': return o.tabla ? null : 'Choose a table';
        case 'fuente': return o.nombre ? null : 'Choose a source';
        case 'sql': return faltaSql(o.sql);
        default: return 'Choose where the data comes from';
    }
}

/** El SELECT del origen. Un archivo se lee como en el resto de la app: lo compone `fuentes.js`. */
function sqlDeOrigen(o) {
    switch (o.tipo) {
        case 'tabla': return `SELECT * FROM ${require('../esquemas').referencia(o.esquema || null, o.tabla)}`;
        case 'fuente': return `SELECT * FROM fuentes.${col(o.nombre)}`;
        case 'sql': return String(o.sql).trim();
        default: return require('../fuentes').sqlDeLectura({ tipo: 'archivo', formato: o.formato, excel: o.excel, csv: o.csv }, o.ruta);
    }
}

// ── Escribir ────────────────────────────────────────────────────────────────

class ErrorDePaso extends Error {
    /** `paso`: el índice, o -1 si es el origen. */
    constructor(mensaje, paso) { super(mensaje); this.name = 'ErrorDePaso'; this.paso = paso; }
}

/** El orden de las filas tras cada paso: el último ORDER BY que sigue teniendo sentido. `orden`: el que traen de antes. */
function ordenes(pasos, orden = []) {
    return pasos.map(p => { const t = TIPOS[p.tipo]; orden = t.orden ? t.orden(p.config || {}, orden) : []; return orden; });
}

/** Un nombre de bloque, citado sólo si hace falta. */
const citar = (n) => (/^[a-z_][a-z0-9_]*$/i.test(n) ? n : col(n));

/**
 * Los nombres de los bloques: los nuestros se numeran por su sitio; los que puso la persona
 * se quedan, y los nuestros los esquivan.
 */
function nombrar(doc) {
    const suyos = [doc.origen, ...doc.pasos].map(b => (b.bloque && !NUESTRO.test(b.bloque) ? b.bloque : null));
    const usados = new Set(suyos.filter(Boolean).map(n => n.toLowerCase()));
    let k = 0;
    return suyos.map((n, i) => {
        if (n) return n;
        if (i === 0) return 'data';
        do k = Math.max(k + 1, i); while (usados.has(`step_${k}`));
        return `step_${k}`;
    });
}

/** Cambia en un SQL los nombres de bloque que han cambiado. `t.step_1` es una columna: no se toca. */
function renombrar(sql, cambios) {
    if (!cambios.size) return sql;
    const ps = piezas(sql);
    let out = '', hasta = 0;
    ps.forEach((p, i) => {
        const nuevo = cambios.get(nombreDe(p)?.toLowerCase());
        if (nuevo === undefined || ps[i - 1]?.texto === '.') return;
        out += sql.slice(hasta, p.i) + citar(nuevo);
        hasta = p.f;
    });
    return out + sql.slice(hasta);
}

/**
 * Los bloques de un documento: `[{ nombre, nombreSql, nota, sql }]` (el origen, el primero), la
 * consulta del final y su `orden` (las columnas del ORDER BY, o null). `doc.orden`: el que ya
 * traen las filas del origen, si es el resultado de otra lista (`ordenDe`).
 */
function construir(doc) {
    const malOrigen = faltaOrigen(doc.origen);
    if (malOrigen) throw new ErrorDePaso(malOrigen, -1);
    doc.pasos.forEach((p, i) => { const f = falta(p); if (f) throw new ErrorDePaso(f, i); });

    const nombres = nombrar(doc);
    const cambios = new Map();
    [doc.origen, ...doc.pasos].forEach((b, i) => { if (b.bloque && b.bloque !== nombres[i]) cambios.set(b.bloque.toLowerCase(), nombres[i]); });
    const orden = ordenes(doc.pasos, doc.orden);

    const bloques = [{ nombre: nombres[0], nota: doc.origen.nota || '', sql: sqlDeOrigen(doc.origen) }];
    doc.pasos.forEach((p, i) => {
        const desde = nombres[i];
        const c = p.config || {};
        let sql;
        if (p.tipo === 'sql') {
            // Su texto llama a la entrada `desde`; si ahora hay otro paso antes, ése es su entrada.
            const suyos = new Map(cambios);
            if (p.desde) { if (p.desde === desde) suyos.delete(p.desde.toLowerCase()); else suyos.set(p.desde.toLowerCase(), desde); }
            sql = renombrar(String(c.sql).trim(), suyos);
        } else {
            sql = TIPOS[p.tipo].paso.select(c, citar(desde), {
                orden: i ? orden[i - 1] : doc.orden || [],
                lectura: p.tipo === 'lookup' ? sqlDeOrigen(c.source) : undefined,
            });
        }
        bloques.push({ nombre: nombres[i + 1], nota: p.nota || (p.tipo === 'sql' ? '' : `-- ${frase(p)}`), sql });
    });

    bloques.forEach(b => { b.nombreSql = citar(b.nombre); });
    const ultimo = doc.pasos[doc.pasos.length - 1];
    if (ultimo?.final) return { bloques: bloques.slice(0, -1), cierre: bloques[bloques.length - 1].sql, propio: true, orden: null };
    const o = orden[orden.length - 1] || doc.orden || [];
    return { bloques, cierre: `SELECT * FROM ${citar(nombres[nombres.length - 1])}${o.length ? `\nORDER BY ${ordenar(o)}` : ''}`, propio: false, orden: o.length ? ordenar(o) : null };
}

const huella = (...partes) => crypto.createHash('sha1').update(partes.join('\u0002')).digest('hex').slice(0, 10);
/** De un bloque: lo que dice su SQL, de quién lee y la configuración que lo generó. */
const huellaDe = (sql, antes, config) => huella(esencia(sql), String(antes).toLowerCase(), JSON.stringify(config));

// El JSON del comentario. Un cierre de comentario dentro de un valor lo cortaría, y una
// apertura lo dejaría abierto (se anidan): el asterisco va escapado.
const enComentario = (v) => JSON.stringify(v).replace(/\*(?=\/)|(?<=\/)\*/g, '\\u002a');

/** El origen sin lo que es del archivo y no suyo. */
const soloOrigen = ({ bloque, nota, h, ...o }) => o;

/** Con qué orden salen las filas de una lista: `[{ column, direction }]`. */
const ordenDe = (doc) => ordenes(doc.pasos, doc.orden).at(-1) || doc.orden || [];

const enTexto = ({ bloques, cierre }) => `WITH${bloques[0].nota ? '\n' : ' '}${bloques.map(b => `${b.nota ? `${b.nota}\n` : ''}${b.nombreSql} AS (\n  ${b.sql}\n)`).join(',\n')}\n${cierre}`;

/** Sólo la consulta: sin título y sin los pasos al final. Si no hay ningún paso, la del origen. */
function consulta(doc) {
    const partes = construir(doc);
    return !doc.pasos.length && !partes.orden ? partes.bloques[0].sql : enTexto(partes);
}

/** El documento como un `.sql`. Lanza `ErrorDePaso` si un paso está a medias. */
function componer(doc) {
    const pasos = doc.pasos || [];
    const cabeza = [doc.titulo ? `-- ${String(doc.titulo).replace(/\s+/g, ' ').trim()}` : null, doc.nota || null].filter(Boolean).join('\n');
    // Una consulta que no tiene nuestra forma, sin pasos encima: tal cual.
    const entera = doc.origen?.tipo === 'sql' && doc.origen.entera && !pasos.length;
    const partes = construir({ ...doc, pasos });
    const { bloques, cierre, propio } = partes;
    const cuerpo = entera ? bloques[0].sql : enTexto(partes);

    // Lo que un paso `sql` dice ya está en su bloque: el comentario no lo repite.
    const origen = doc.origen.tipo === 'sql' ? { tipo: 'sql', ...(entera ? { entera: true } : {}) } : soloOrigen(doc.origen);
    const filas = pasos.map((p, i) => enComentario({
        bloque: propio && i === pasos.length - 1 ? null : bloques[i + 1].nombre,
        tipo: p.tipo,
        ...(p.tipo === 'sql' ? {} : { config: p.config || {}, h: huellaDe(bloques[i + 1].sql, bloques[i].nombre, p.config || {}) }),
    }));
    const datos = [
        `"v":${VERSION}`,
        `"origen":${enComentario({ bloque: bloques[0].nombre, ...origen, h: huellaDe(bloques[0].sql, '', origen) })}`,
        `"pasos":[${filas.length ? `\n${filas.join(',\n')}\n` : ''}]`,
        `"cierre":${propio || entera ? 'null' : `"${huella(esencia(cierre))}"`}`,
    ];
    return `${cabeza ? `${cabeza}\n` : ''}${cuerpo}\n\n/* ${MARCA}\n{${datos.join(',\n')}}\n*/\n`;
}

// ── Leer ────────────────────────────────────────────────────────────────────

/**
 * Un `WITH a AS (…), b AS (…) <consulta>` en bloques, o null si no tiene esa forma
 * (recursivo, MATERIALIZED, con lista de columnas…). `desde`: dónde empieza en `ps`.
 */
function enBloques(sql, ps, desde) {
    let i = desde;
    const texto = (k) => ps[k]?.texto.toLowerCase();
    if (texto(i++) !== 'with') return null;
    const bloques = [];
    for (;;) {
        const nota = [];
        while (ps[i]?.tipo === 'comentario') nota.push(ps[i++]);
        const nombre = nombreDe(ps[i]);
        if (nombre === null || texto(i + 1) !== 'as' || texto(i + 2) !== '(') return null;
        const abre = i + 2;
        let dentro = 1;
        for (i = abre + 1; i < ps.length && dentro; i++) {
            if (ps[i].texto === '(') dentro++;
            if (ps[i].texto === ')') dentro--;
        }
        if (dentro || bloques.some(b => mismoNombre(b.nombre, nombre))) return null;
        bloques.push({
            nombre,
            nota: [...(bloques.sobra || []), ...nota].map(p => p.texto).join('\n'),
            sql: sql.slice(ps[abre].f, ps[i - 1].i).trim(),
        });
        // Un comentario entre `)` y `,` es del bloque que viene.
        let k = i;
        while (ps[k]?.tipo === 'comentario') k++;
        if (texto(k) !== ',') return { bloques, cierre: sql.slice(ps[i - 1].f).trim() };
        bloques.sobra = ps.slice(i, k);
        i = k + 1;
    }
}

/**
 * Un `.sql` como documento: `{ ok: true, doc, aMano }`, con `aMano` = cuántas partes se
 * tocaron fuera de Analyst; o `{ ok: false, motivo }` si no es un análisis o ya no es una
 * sola consulta que lee (se abre como cualquier `.sql`).
 */
function leer(archivo) {
    const todo = String(archivo ?? '').replace(/^\uFEFF/, '');
    let ps;
    try { ps = piezas(todo); } catch (e) { return { ok: false, motivo: e.message }; }
    const marca = ps.findLast(p => p.tipo === 'comentario' && new RegExp(`^/\\*\\s*${MARCA}\\s`).test(p.texto));
    if (!marca) return { ok: false, motivo: 'This file is not an analysis' };
    let datos;
    try { datos = JSON.parse(marca.texto.slice(marca.texto.indexOf(MARCA) + MARCA.length, -2)); } catch { return { ok: false, motivo: 'The steps saved in this file cannot be read' }; }
    if (!(datos?.v <= VERSION)) return { ok: false, motivo: 'This analysis was made with a newer version of AmoxSQL' };
    if (!datos.origen || !Array.isArray(datos.pasos)) return { ok: false, motivo: 'The steps saved in this file cannot be read' };

    // El SQL, sin nuestro comentario ni el `;` del final. Lo que haya detrás se conserva.
    let sql = `${todo.slice(0, marca.i).trimEnd()}\n${todo.slice(marca.f).trim()}`.trim();
    ps = piezas(sql);
    const puntos = ps.filter(p => p.texto === ';');
    const ultima = ps.findLast(p => p.tipo !== 'comentario');
    if (puntos.length === 1 && puntos[0] === ultima) {
        sql = `${sql.slice(0, ultima.i).trimEnd()}${sql.slice(ultima.f)}`.trim();
        ps = piezas(sql);
    } else if (puntos.length) return { ok: false, motivo: 'This file has more than one query' };

    const primera = ps.findIndex(p => p.tipo !== 'comentario');
    if (primera < 0) return { ok: false, motivo: 'This file has no query' };
    const cabeza = ps.slice(0, primera).map(p => p.texto);
    const doc = { titulo: cabeza[0]?.startsWith('--') ? cabeza.shift().slice(2).trim() : '', origen: null, pasos: [] };
    if (cabeza.length) doc.nota = cabeza.join('\n');

    const entera = () => {
        const resto = sql.slice(ps[primera].i);
        const mal = faltaSql(resto);
        if (mal) return { ok: false, motivo: mal };
        const igual = datos.origen.entera && !datos.pasos.length && datos.origen.h === huellaDe(resto, '', soloOrigen(datos.origen));
        return { ok: true, doc: { ...doc, origen: { tipo: 'sql', sql: resto, entera: true }, pasos: [] }, aMano: igual ? 0 : 1 };
    };
    const partes = enBloques(sql, ps, primera);
    if (!partes) return entera();

    const [b0, ...resto] = partes.bloques;
    let aMano = 0;
    // El origen.
    {
        const o = soloOrigen(datos.origen);
        let igual = false;
        if (mismoNombre(datos.origen.bloque, b0.nombre) && o.tipo !== 'sql') {
            igual = datos.origen.h === huellaDe(b0.sql, '', o);
            if (!igual) try { igual = !faltaOrigen(o) && esencia(sqlDeOrigen(o)) === esencia(b0.sql); } catch { /* no es el suyo */ }
        }
        if (!igual && !(o.tipo === 'sql' && datos.origen.h === huellaDe(b0.sql, '', o))) aMano++;
        doc.origen = { ...(igual ? o : { tipo: 'sql', sql: b0.sql }), bloque: b0.nombre, ...(b0.nota ? { nota: b0.nota } : {}) };
    }

    // Los pasos. Un bloque es visual si dice lo que su paso generaría hoy, o si no se ha
    // tocado desde que se escribió (la huella): así, mejorar el SQL de un paso en una
    // versión nueva no convierte en «a mano» los archivos de antes.
    let orden = [];
    resto.forEach((b, i) => {
        const antes = partes.bloques[i].nombre;
        const g = datos.pasos.find(p => p && mismoNombre(p.bloque, b.nombre));
        const suFrase = (paso) => { try { return falta(paso) ? null : `-- ${frase(paso)}`; } catch { return null; } };
        if (g && g.tipo !== 'sql' && !falta(g)) {
            const t = TIPOS[g.tipo];
            const c = g.config || {};
            let igual = g.h === huellaDe(b.sql, antes, c);
            // Las primeras filas llevan dentro el orden de antes: si eso cambió, la huella no basta.
            if (!igual || (aMano && g.tipo === 'first_rows')) {
                const hoy = t.paso.select(c, citar(antes), { orden, lectura: g.tipo === 'lookup' ? sqlDeOrigen(c.source) : undefined });
                igual = esencia(hoy) === esencia(b.sql);
            }
            if (igual) {
                const paso = { tipo: g.tipo, config: c, bloque: b.nombre };
                if (b.nota && b.nota !== suFrase(paso)) paso.nota = b.nota;
                doc.pasos.push(paso);
                orden = t.orden ? t.orden(c, orden) : [];
                return;
            }
        }
        // La frase que escribimos nosotros ya no describe lo que hace: sólo se guarda la de la persona.
        const nota = b.nota && b.nota !== (g ? suFrase(g) : null) ? b.nota : null;
        if (g?.tipo !== 'sql') aMano++;
        doc.pasos.push({ tipo: 'sql', config: { sql: b.sql }, bloque: b.nombre, desde: antes, ...(nota ? { nota } : {}) });
        orden = [];
    });
    aMano += datos.pasos.filter(p => p?.bloque && !resto.some(b => mismoNombre(b.nombre, p.bloque))).length;

    // La consulta del final: la nuestra, o un paso más con lo que escribió la persona.
    const ultimo = partes.bloques[partes.bloques.length - 1].nombre;
    const esperado = `SELECT * FROM ${citar(ultimo)}${orden.length ? ` ORDER BY ${ordenar(orden)}` : ''}`;
    if (esencia(partes.cierre) !== esencia(esperado) && !(aMano === 0 && datos.cierre === huella(esencia(partes.cierre)))) {
        if (datos.cierre) aMano++;
        doc.pasos.push({ tipo: 'sql', final: true, config: { sql: partes.cierre }, desde: ultimo });
    }
    if ([doc.origen.tipo === 'sql' && faltaSql(doc.origen.sql), ...doc.pasos.map(falta)].some(Boolean)) return entera();
    return { ok: true, doc, aMano };
}

/**
 * Cualquier consulta como punto de partida: la lista que lleva dentro, si la escribió Analyst, o
 * ella entera como origen. `{ ok, doc, aMano }`, o `{ ok: false, motivo }`.
 */
function abrir(archivo) {
    const r = leer(archivo);
    if (r.ok) return r;
    let sql = String(archivo ?? '').replace(/^\uFEFF/, '').trim();
    try {
        const ps = piezas(sql);
        const ultima = ps.findLast(p => p.tipo !== 'comentario');
        if (ultima?.texto === ';') sql = `${sql.slice(0, ultima.i).trimEnd()}${sql.slice(ultima.f)}`.trim();
    } catch { /* lo dice faltaSql */ }
    const mal = faltaSql(sql);
    return mal ? { ok: false, motivo: mal } : { ok: true, doc: { titulo: '', origen: { tipo: 'sql', sql, entera: true }, pasos: [] }, aMano: 0 };
}

module.exports = { componer, consulta, ordenDe, leer, abrir, falta, frase, construir, sqlDeOrigen, columnasQueUsa, mismoNombre, ErrorDePaso, TIPOS, VERSION };
