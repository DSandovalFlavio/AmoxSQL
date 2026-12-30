/**
 * Los pasos de transformación de Data Flow, definidos UNA vez (6.0, M7; auditoría E2).
 *
 * Hasta la 5.19 cada uno estaba escrito dos veces en `ChainExecutor`: en `executeNode`
 * (lo que corre) y en `buildNodeSql` (el «SQL equivalente» que se exporta). Las dos
 * copias se habían separado: un operador desconocido del filtro era `=` al correr y el
 * operador tal cual al exportar, y el nombre de una ventana sin alias podía romper sólo
 * en uno de los caminos. Ahora los dos leen de aquí; donde diferían, manda lo que hacía
 * la ejecución, que es lo que el usuario recibía.
 *
 * Cada paso:
 *   - `select(config, desde)`: el SELECT del paso. `desde` es la entrada: una consulta
 *     entre paréntesis (`(SELECT …)`, Data Flow) o el nombre de un bloque (Analyst).
 *   - `falta(config)`: por qué no se puede construir (el texto del error al correr), o
 *     null. Al exportar, un paso al que le falta algo no da SQL (como antes).
 *   - `sinEntrada`: el error cuando no hay nada conectado.
 *   - `resumen(config)`: lo que el paso añade al resumen de su ejecución.
 *   - `despues(tabla, dbManager)`: lo que corre tras crear la tabla, si algo.
 *
 * Si se materializa como vista o como tabla lo decide `ChainExecutor.materializeTarget`
 * (VIEW_ELIGIBLE_NODE_TYPES); aquí sólo vive el SQL.
 *
 * Fuera de aquí, a propósito: `type_cast` y `clean` (al correr leen el esquema de la
 * entrada para conservar el orden de las columnas), `join_tables` y `merge_tables` (dos
 * o más entradas), y los pasos que no son SQL (importar, exportar, gráficos…).
 *
 * `PASOS` son los de Data Flow. `PASOS_DE_LISTA` (Analyst, F0) son los que sólo existen en
 * una lista de pasos (`listaDePasos.js`): Data Flow no los ofrece ni los corre.
 */

const comilla = (v) => String(v ?? '').replace(/'/g, "''");
// Una comilla dentro del nombre se dobla: sin eso, una columna llamada `5" pantalla` rompía
// el paso.
const col = (c) => `"${String(c ?? '').replace(/"/g, '""')}"`;

/**
 * Un valor escrito en una caja: número si lo parece, texto si no. «00123» es un código, no
 * el 123: con ceros delante va entre comillas (y sobre una columna numérica el motor lo
 * convierte igual).
 */
const valorSuelto = (value) => {
    const v = String(value ?? '');
    return /^-?\d+(\.\d+)?$/.test(v) && !/^-?0\d+$/.test(v) ? v : `'${comilla(v)}'`;
};

/** El mismo valor cuando se sabe de qué tipo es la columna (`c.tipo`, lo pone Analyst). */
const valorDe = (c, value) => {
    if (c.tipo === 'numero' && ES_NUMERO.test(String(value).trim())) return String(value).trim();
    return c.tipo ? `'${comilla(value)}'` : valorSuelto(value);
};
const ES_NUMERO = /^-?(\d+(\.\d+)?|\.\d+)$/;

const condicion = (c) => {
    const k = col(c.column);
    // Sin tipo, la igualdad compara con un texto, como siempre en Data Flow. Con tipo, el
    // número va como número: `= '1.5'` sobre una columna entera se redondea y acierta el 2.
    const igual = c.tipo ? valorDe(c, c.value) : `'${comilla(c.value || '')}'`;
    switch (c.operator) {
        case '=': return `${k} = ${igual}`;
        case '!=': return `${k} != ${igual}`;
        case 'IS DISTINCT FROM': return `${k} IS DISTINCT FROM ${igual}`;
        case '>': case '>=': case '<': case '<=': return `${k} ${c.operator} ${valorDe(c, c.value)}`;
        case 'LIKE': return `${k} LIKE '${comilla(c.value || '')}'`;
        case 'NOT LIKE': return `${k} NOT LIKE '${comilla(c.value || '')}'`;
        case 'CONTAINS': return `contains(lower(${k}::VARCHAR), lower('${comilla(c.value)}'))`;
        case 'YEAR': return `year(${k}) = ${parseInt(c.value, 10) || 0}`;
        case 'IS NULL': return `${k} IS NULL`;
        case 'IS NOT NULL': return `${k} IS NOT NULL`;
        case 'IN': {
            // Una lista de verdad (`['Norte', 'Sur, este']`) o el texto separado por comas.
            const vals = Array.isArray(c.value)
                ? c.value.map(v => valorDe({ tipo: c.tipo || 'texto' }, v)).join(', ')
                : (c.value || '').split(',').map(v => `'${comilla(v.trim())}'`).join(', ');
            return `${k} IN (${vals})`;
        }
        case 'BETWEEN': return `${k} BETWEEN ${valorDe(c, c.value)} AND ${valorDe(c, c.value2)}`;
        default: return `${k} = ${igual}`;
    }
};
const condiciones = (lista, conector) => lista.map(condicion).join(` ${conector || 'AND'} `);

const agregado = (a) => {
    const func = a.func || 'COUNT';
    const c = a.column;
    const alias = a.alias || `${String(func).toLowerCase()}_${c}`;
    let e;
    if (func === 'COUNT' && c === '*') e = 'COUNT(*)';
    else if (func === 'COUNT_DISTINCT') e = `COUNT(DISTINCT ${col(c)})`;
    else if (func === 'PERCENTILE') e = `PERCENTILE_CONT(${parseFloat(a.percentile) || 0.5}) WITHIN GROUP (ORDER BY ${col(c)})`;
    else if (func === 'STRING_AGG') e = `STRING_AGG(${col(c)}, '${comilla(a.sep || ', ')}')`;
    else e = `${func}(${col(c)})`;
    return `${e} AS ${col(alias === '*' ? 'count' : alias)}`;
};

/**
 * Por qué se agrupa: una columna, o el periodo de una fecha (`{ column, unit, alias }`).
 * El mes y el trimestre salen como texto que ordena bien («2025-03», «2025-Q1»).
 */
const PERIODOS = {
    year: (k) => `year(${k})`,
    quarter: (k) => `strftime(${k}, '%Y') || '-Q' || quarter(${k})`,
    month: (k) => `strftime(${k}, '%Y-%m')`,
    week: (k) => `date_trunc('week', ${k})::DATE`,
    day: (k) => `${k}::DATE`,
};
const nombreDeGrupo = (g) => (typeof g === 'string' ? g : g.alias || (g.unit ? g.unit : g.column));
const exprDeGrupo = (g) => (typeof g === 'string' ? col(g) : PERIODOS[g.unit] ? PERIODOS[g.unit](col(g.column)) : col(g.column));

const ordenar = (columnas) => (columnas || []).map(x => `${col(x.column)} ${x.direction || 'ASC'}`).join(', ');

const fechas = (config, desde) => {
    const exprs = [];
    const replaced = [];
    for (const o of config.operations || []) {
        if (!o.column || !o.op) continue;
        const k = col(o.column);
        const alias = (o.alias && o.alias.trim()) ? o.alias.trim() : `${o.column}_${o.op}`;
        let expr;
        switch (o.op) {
            case 'parse':    expr = o.format ? `TRY_STRPTIME(${k}, '${comilla(o.format)}')` : `TRY_CAST(${k} AS TIMESTAMP)`; break;
            case 'extract':  expr = `date_part('${comilla(o.part || 'year')}', ${k})`; break;
            case 'truncate': expr = `date_trunc('${comilla(o.unit || 'month')}', ${k})`; break;
            case 'format':   expr = `strftime(${k}, '${comilla(o.format || '%Y-%m-%d')}')`; break;
            case 'add':      expr = `(${k} + (${parseInt(o.amount) || 0} * INTERVAL '1 ${comilla(o.unit || 'day')}'))`; break;
            case 'diff':     expr = `date_diff('${comilla(o.unit || 'day')}', ${k}, ${col(o.column2 || o.column)})`; break;
            case 'age':      expr = `date_diff('${comilla(o.unit || 'day')}', ${k}, current_date)`; break;
            default: continue;
        }
        exprs.push(`${expr} AS ${col(alias)}`);
        if (alias === o.column) replaced.push(k);
    }
    if (exprs.length === 0) return `SELECT * FROM ${desde} AS _src`;
    const exclude = replaced.length ? ` EXCLUDE (${[...new Set(replaced)].join(', ')})` : '';
    return `SELECT *${exclude}, ${exprs.join(', ')} FROM ${desde} AS _src`;
};

const aplanar = (config, desde) => {
    const k = col(config.column);
    if (config.mode === 'explode') {
        const alias = (config.alias && config.alias.trim()) ? config.alias.trim() : `${config.column}_item`;
        return `SELECT *, UNNEST(${k}) AS ${col(alias)} FROM ${desde} AS _src`;
    }
    const paths = (config.paths || []).filter(p => p && p.path);
    if (paths.length === 0) return `SELECT * FROM ${desde} AS _src`;
    const exprs = paths.map(p => {
        const alias = (p.alias && p.alias.trim()) ? p.alias.trim() : String(p.path).replace(/[^a-zA-Z0-9_]/g, '_');
        return `json_extract_string(${k}, '${comilla(p.path)}') AS ${col(alias)}`;
    });
    return `SELECT *, ${exprs.join(', ')} FROM ${desde} AS _src`;
};

const ventana = (w) => {
    const partBy = w.partitionBy && w.partitionBy.length > 0 ? `PARTITION BY ${w.partitionBy.map(col).join(', ')}` : '';
    const orderBy = w.orderBy && w.orderBy.length > 0 ? `ORDER BY ${w.orderBy.map(col).join(', ')}` : '';
    const over = `OVER (${[partBy, orderBy].filter(Boolean).join(' ')})`;
    const c = w.column && w.column !== '*' ? col(w.column) : (w.column === '*' ? '*' : '');
    const func = ['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE'].includes(w.func)
        ? `${w.func}()`
        : c ? `${w.func}(${c})` : `${w.func}()`;
    return `${func} ${over} AS ${col(w.alias || String(w.func || '').toLowerCase())}`;
};

const PASOS = {
    filter: {
        sinEntrada: 'Filter node: no upstream data source connected and no source table specified',
        falta: (c) => ((c.conditions || []).length ? null : 'Filter node: at least one filter condition is required'),
        select: (c, desde) => `SELECT * FROM ${desde} AS _src WHERE ${condiciones(c.conditions || [], c.connector)}`,
        resumen: (c) => ({ conditionCount: (c.conditions || []).length }),
    },

    group_aggregate: {
        sinEntrada: 'Group/Aggregate node: no upstream data source connected',
        falta: (c) => ((c.aggregations || []).length ? null : 'Group/Aggregate node: at least one aggregation is required'),
        select: (c, desde) => {
            const grupos = c.groupColumns || [];
            const de = (g) => (typeof g === 'string' ? col(g) : `${exprDeGrupo(g)} AS ${col(nombreDeGrupo(g))}`);
            const partes = [...grupos.map(de), ...(c.aggregations || []).map(agregado)];
            const base = `SELECT ${partes.join(', ')} FROM ${desde} AS _src${grupos.length ? ` GROUP BY ${grupos.map(exprDeGrupo).join(', ')}` : ''}`;
            // Condiciones sobre el resultado, como las de un filtro. Van por fuera: dentro,
            // un total llamado como su columna (`SUM("ventas") AS "ventas"`) sería la columna.
            if (Array.isArray(c.having)) return c.having.length ? `SELECT * FROM (${base}) AS _grupos WHERE ${condiciones(c.having, c.havingConnector)}` : base;
            // El texto libre de siempre en Data Flow.
            return base + ((c.having && c.having.trim()) ? ` HAVING ${c.having.trim()}` : '');
        },
    },

    select_columns: {
        sinEntrada: 'Select Columns node: no upstream data source connected',
        falta: (c) => ((c.columns || []).length ? null : 'Select Columns node: at least one column must be selected'),
        select: (c, desde) => `SELECT ${(c.columns || []).map(x => (x.alias && x.alias !== x.name) ? `${col(x.name)} AS ${col(x.alias)}` : col(x.name)).join(', ')} FROM ${desde} AS _src`,
        resumen: (c) => ({ columnCount: (c.columns || []).length }),
    },

    deduplicate: {
        sinEntrada: 'Deduplicate node: no upstream data source connected',
        falta: () => null,
        select: (c, desde) => {
            const claves = c.keyColumns || [];
            if (!claves.length) return `SELECT DISTINCT * FROM ${desde} AS _src`;
            const orden = c.keep === 'last' ? 'DESC' : 'ASC';
            return `SELECT * EXCLUDE (_rn, _orden) FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY ${claves.map(col).join(', ')} ORDER BY _orden ${orden}) AS _rn FROM (SELECT *, row_number() OVER () AS _orden FROM ${desde} AS _src0) AS _src) WHERE _rn = 1`;
        },
        // Resto de una versión que dejaba `_rn`: no hace nada si no está.
        despues: async (tabla, dbManager) => { try { await dbManager.query(`ALTER TABLE "${tabla}" DROP COLUMN IF EXISTS _rn`); } catch { /* sin columna */ } },
    },

    add_column: {
        sinEntrada: 'Add Column node: no upstream data source connected',
        falta: (c) => ((c.newColumns || []).length ? null : 'Add Column node: at least one column definition is required'),
        select: (c, desde) => `SELECT *, ${(c.newColumns || []).map(x => `(${x.expression}) AS ${col(x.name)}`).join(', ')} FROM ${desde} AS _src`,
        resumen: (c) => ({ addedColumns: (c.newColumns || []).length }),
    },

    sort: {
        sinEntrada: 'Sort node: no upstream data source connected',
        falta: (c) => ((c.sortColumns || []).length ? null : 'Sort node: at least one sort column is required'),
        select: (c, desde) => `SELECT * FROM ${desde} AS _src ORDER BY ${ordenar(c.sortColumns)}`,
    },

    sample: {
        sinEntrada: 'Sample node: no upstream data source connected',
        falta: () => null,
        select: (c, desde) => {
            const v = parseInt(c.sampleValue) || 100;
            const tipo = c.sampleType || 'rows';
            if (tipo === 'percent') return `SELECT * FROM ${desde} AS _src USING SAMPLE ${Math.min(v, 100)}%`;
            if (tipo === 'stratified' && c.strataColumn) return `SELECT * EXCLUDE (_rn, _azar) FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY ${col(c.strataColumn)} ORDER BY _azar) AS _rn FROM (SELECT *, random() AS _azar FROM ${desde} AS _src0) AS _src) WHERE _rn <= ${v}`;
            return `SELECT * FROM ${desde} AS _src LIMIT ${v}`;
        },
        resumen: (c) => ({ sampleType: c.sampleType || 'rows', sampleValue: parseInt(c.sampleValue) || 100 }),
    },

    pivot: {
        sinEntrada: 'Pivot node: no upstream data source connected',
        falta: (c) => ((c.groupColumn && c.pivotColumn && c.valueColumn) ? null : 'Pivot node: group column, pivot column, and value column are all required'),
        select: (c, desde) => `PIVOT ${desde} ON ${col(c.pivotColumn)} USING ${c.aggFunc || 'SUM'}(${col(c.valueColumn)}) GROUP BY ${col(c.groupColumn)}`,
    },

    unpivot: {
        sinEntrada: 'Unpivot node: no upstream data source connected',
        falta: (c) => ((c.valueColumns || []).length ? null : 'Unpivot node: at least one value column is required'),
        select: (c, desde) => `UNPIVOT ${desde} ON ${(c.valueColumns || []).map(col).join(', ')} INTO NAME ${col(c.nameColumn || 'variable')} VALUE ${col(c.valueColumn || 'value')}`,
    },

    window_functions: {
        sinEntrada: 'Window Functions node: no upstream data source connected',
        falta: (c) => ((c.windows || []).length ? null : 'Window Functions node: at least one window function is required'),
        select: (c, desde) => `SELECT *, ${(c.windows || []).map(ventana).join(', ')} FROM ${desde} AS _src`,
    },

    date_ops: {
        sinEntrada: 'Date/Time node: no upstream data source connected',
        falta: (c) => ((c.operations || []).length ? null : 'Date/Time node: at least one operation is required'),
        select: fechas,
        resumen: (c) => ({ opsApplied: (c.operations || []).length }),
    },

    flatten: {
        sinEntrada: 'Flatten node: no upstream data source connected',
        falta: (c) => (c.column ? null : 'Flatten node: a source column is required'),
        select: aplanar,
    },
};

// ── Los que sólo existen en una lista de pasos (Analyst) ────────────────────────────

const operando = (o) => (o && o.column != null ? col(o.column) : String(o?.value).trim());
const hayOperando = (o) => !!o && ((o.column != null && o.column !== '') || ES_NUMERO.test(String(o.value ?? '').trim()));
const por = (columnas) => ((columnas || []).length ? `PARTITION BY ${columnas.map(col).join(', ')}` : '');
const ANIO = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

/** Con qué coinciden dos archivos. `texto`: las dos columnas son de tipos distintos y se comparan como se leen. */
const juntaDe = (keys) => keys.map(k => { const t = k.texto ? '::VARCHAR' : ''; return `_src.${col(k.left)}${t} = _other.${col(k.right)}${t}`; }).join(' AND ');

/**
 * Un texto como número o como fecha; lo que no se entiende queda vacío. Las comas sólo se
 * quitan donde van las de los miles («1,234.50»): en «12,5» no se adivina.
 */
const FORMATOS_DE_FECHA = { iso: null, dmy: ['%d/%m/%Y', '%d-%m-%Y', '%d.%m.%Y'], mdy: ['%m/%d/%Y', '%m-%d-%Y', '%m.%d.%Y'], excel: null };
const convertido = (c) => {
    const k = col(c.column);
    if (c.to === 'text') return `${k}::VARCHAR`;
    const t = `trim(${k}::VARCHAR)`;
    if (c.to === 'number') {
        const n = `regexp_replace(${t}, '[$] ?', '')`;
        return `TRY_CAST(CASE WHEN regexp_full_match(${n}, '-?[0-9]{1,3}(,[0-9]{3})+([.][0-9]+)?') THEN replace(${n}, ',', '') ELSE ${n} END AS DOUBLE)`;
    }
    if (c.format === 'excel') return `(DATE '1899-12-30' + TRY_CAST(floor(TRY_CAST(${t} AS DOUBLE)) AS INTEGER))`;
    const f = FORMATOS_DE_FECHA[c.format];
    return f ? `TRY_STRPTIME(${t}, ['${f.join("', '")}'])::DATE` : `TRY_CAST(TRY_CAST(${t} AS TIMESTAMP) AS DATE)`;
};

const PASOS_DE_LISTA = {
    convert: {
        falta: (c) => (!c.column ? 'Choose a column' : !['number', 'date', 'text'].includes(c.to) ? 'Choose what to turn it into'
            : c.to === 'date' && !Object.hasOwn(FORMATOS_DE_FECHA, c.format || 'iso') ? 'Choose how the dates are written' : null),
        select: (c, desde) => `SELECT * REPLACE (${convertido(c)} AS ${col(c.column)}) FROM ${desde} AS _src`,
    },

    calculate: {
        falta: (c) => (!String(c.name || '').trim() ? 'Give the new column a name'
            : !['+', '-', '*', '/'].includes(c.operator) ? 'Choose an operation'
                : !hayOperando(c.left) || !hayOperando(c.right) ? 'Choose the two values to calculate with' : null),
        // Dividir entre cero deja la celda vacía en vez de romper la consulta.
        select: (c, desde) => `SELECT *, ${operando(c.left)} ${c.operator} ${c.operator === '/' ? `nullif(${operando(c.right)}, 0)` : operando(c.right)} AS ${col(c.name)} FROM ${desde} AS _src`,
    },

    first_rows: {
        falta: (c) => (Number.isInteger(Number(c.count)) && Number(c.count) > 0 ? null : 'Say how many rows to keep'),
        // `orden` lo pone la lista: el de los pasos de antes. Unas «primeras filas» sin su
        // ORDER BY en la misma consulta dependen de cómo la reparta el motor.
        select: (c, desde, { orden = [] } = {}) => `SELECT * FROM ${desde} AS _src${orden.length ? ` ORDER BY ${ordenar(orden)}` : ''} LIMIT ${Number(c.count)}`,
    },

    drop_columns: {
        falta: (c) => ((c.columns || []).length ? null : 'Choose the columns to hide'),
        select: (c, desde) => `SELECT * EXCLUDE (${c.columns.map(col).join(', ')}) FROM ${desde} AS _src`,
    },

    rename_columns: {
        falta: (c) => ((c.renames || []).length && c.renames.every(r => r.from && String(r.to || '').trim()) ? null : 'Give the column a new name'),
        select: (c, desde) => `SELECT * RENAME (${c.renames.map(r => `${col(r.from)} AS ${col(r.to)}`).join(', ')}) FROM ${desde} AS _src`,
    },

    lookup: {
        falta: (c) => (!c.source ? 'Choose what to combine with'
            : !(c.keys || []).length || !c.keys.every(k => k.left && k.right) ? 'Choose the columns that match'
                : !(c.columns || []).length ? 'Choose the columns to bring' : null),
        // `lectura`: el SELECT del otro archivo, que lo da la lista.
        select: (c, desde, { lectura } = {}) => {
            const trae = c.columns.map(x => (typeof x === 'string' ? `_other.${col(x)}` : `_other.${col(x.name)} AS ${col(x.alias || x.name)}`));
            return `SELECT _src.*, ${trae.join(', ')} FROM ${desde} AS _src ${c.onlyMatches ? 'INNER' : 'LEFT'} JOIN (${lectura}) AS _other ON ${juntaDe(c.keys)}`;
        },
    },

    compare_periods: {
        falta: (c) => (!c.column || !c.dateColumn ? 'Choose what to compare and its date'
            : !ANIO(c.first) || !ANIO(c.second) || Number(c.first) === Number(c.second) ? 'Choose two different years' : null),
        select: (c, desde) => {
            const f = c.func || 'SUM';
            const de = (anio) => `${f}(${col(c.column)}) FILTER (WHERE year(${col(c.dateColumn)}) = ${Number(anio)})`;
            const [a, b] = [de(c.first), de(c.second)];
            const por = (c.groupColumns || []).map(col);
            return `SELECT ${[...por, `${a} AS ${col(`${c.column}_${c.first}`)}`, `${b} AS ${col(`${c.column}_${c.second}`)}`,
                `round(100.0 * (${b} - ${a}) / nullif(${a}, 0), 1) AS "change_pct"`].join(', ')} FROM ${desde} AS _src${por.length ? ` GROUP BY ${por.join(', ')}` : ''}`;
        },
    },

    // Los tres de la F5: antes pedían un paso SQL (lo midió el banco de la F4).
    share_of_total: {
        falta: (c) => (!c.column ? 'Choose the number to share out' : !String(c.name || '').trim() ? 'Give the new column a name' : null),
        select: (c, desde) => `SELECT *, round(100.0 * ${col(c.column)} / nullif(sum(${col(c.column)}) OVER (${por(c.groupColumns)}), 0), 1) AS ${col(c.name)} FROM ${desde} AS _src`,
    },

    top_per_group: {
        falta: (c) => (!(c.groupColumns || []).length ? 'Choose what to group by' : !c.column ? 'Choose the number that decides'
            : Number.isInteger(Number(c.count)) && Number(c.count) > 0 ? null : 'Say how many rows to keep for each one'),
        // Un empate deja a los dos: elegir uno sería al azar.
        select: (c, desde) => `SELECT * FROM ${desde} AS _src QUALIFY rank() OVER (${por(c.groupColumns)} ORDER BY ${col(c.column)} ${c.direction === 'ASC' ? 'ASC' : 'DESC'} NULLS LAST) <= ${Number(c.count)}`,
    },

    change_from_previous: {
        falta: (c) => (!c.column ? 'Choose the number to compare' : !c.orderColumn ? 'Choose what puts the rows in order'
            : !['amount', 'percent', undefined].includes(c.as) ? 'Choose how to show the change' : !String(c.name || '').trim() ? 'Give the new column a name' : null),
        select: (c, desde) => {
            const k = col(c.column);
            const antes = `lag(${k}) OVER (${[por(c.groupColumns), `ORDER BY ${col(c.orderColumn)}`].filter(Boolean).join(' ')})`;
            return `SELECT *, ${c.as === 'percent' ? `round(100.0 * (${k} - ${antes}) / nullif(${antes}, 0), 1)` : `${k} - ${antes}`} AS ${col(c.name)} FROM ${desde} AS _src`;
        },
    },
};

module.exports = { PASOS, PASOS_DE_LISTA, PERIODOS, ordenar, nombreDeGrupo, col, juntaDe, convertido };
