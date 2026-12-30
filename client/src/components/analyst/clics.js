/**
 * Los clics de Analyst, sin React: qué ofrece una columna o una celda, con qué valores nace cada
 * paso y cómo se dicen sus avisos. Un paso es `{ tipo, config }`, con el tipo y la configuración
 * de Data Flow (`server/flujos/listaDePasos.js`); aquí no se escribe SQL.
 * Lo prueba `scripts/probarAnalystCliente.mjs`.
 */
import { papelDe, pesoDeMedida } from '../../utils/columnas.js';
import { filas, tipoEnPalabras } from './modelo.js';

export const ENTRADA_SQL = 'previous_step';

export const PASOS = {
    filter: 'Filter', group_aggregate: 'Summarize', sort: 'Sort', calculate: 'Calculate', lookup: 'Combine', first_rows: 'First rows',
    drop_columns: 'Hide columns', rename_columns: 'Rename a column', convert: 'Change the type', deduplicate: 'Remove repeated rows',
    pivot: 'One column per value', compare_periods: 'Compare two years', share_of_total: 'Share of the total', top_per_group: 'Top of each group',
    change_from_previous: 'Change from the row before', sql: 'Custom SQL',
};

// ── Las columnas ────────────────────────────────────────────────────────────

/** De qué clase es: 'numero' · 'fecha' (con `hora`) · 'texto' · 'logico' · 'otro'. */
export function claseDe(tipo) {
    const t = tipoEnPalabras(tipo);
    return { number: 'numero', date: 'fecha', 'date and time': 'fecha', text: 'texto', 'yes or no': 'logico' }[t] || 'otro';
}
export const conHora = (tipo) => tipoEnPalabras(tipo) === 'date and time';
const esEntera = (tipo) => /INT/i.test(tipo);
/** `{ columnas, tipos }` de un resultado como `[{ nombre, tipo }]`. */
export const columnasDe = (d) => (d?.columnas || []).map(nombre => ({ nombre, tipo: d.tipos[nombre] }));
const tipoDe = (cols, nombre) => cols.find(c => c.nombre === nombre)?.tipo;
const de = (cols, clase) => cols.filter(c => claseDe(c.tipo) === clase);

/** El número que más parece lo que se quiere sumar (unas ventas, no un folio ni un año). */
export function mejorMedida(cols, menos = null) {
    const nums = de(cols, 'numero').filter(c => c.nombre !== menos && papelDe({ nombre: c.nombre, numerica: true, entera: esEntera(c.tipo) }) === 'medida');
    return nums.map((c, i) => [c, pesoDeMedida(c.nombre, esEntera(c.tipo)), i]).sort((a, b) => b[1] - a[1] || b[2] - a[2])[0]?.[0] || null;
}
/** La columna por la que más se querrá separar o filtrar. */
const mejorGrupo = (cols) => de(cols, 'texto').find(c => papelDe({ nombre: c.nombre }) === 'dimension') || de(cols, 'texto')[0] || cols[0];

/** Un nombre que no está: «total», «total 2»… Al motor le da igual la mayúscula. */
export function nombreLibre(nombre, usados) {
    const ya = new Set(usados.map(u => String(u).toLowerCase()));
    let n = nombre;
    for (let i = 2; ya.has(n.toLowerCase()); i++) n = `${nombre} ${i}`;
    return n;
}

// ── Los pasos nuevos ────────────────────────────────────────────────────────

const paso = (tipo, config) => ({ tipo, config });
export const valorTipado = (tipo) => { const c = claseDe(tipo); return c === 'otro' ? 'texto' : c; };
const condicion = (c, operator, value) => ({ column: c.nombre, operator, ...(value === undefined ? {} : { value }), tipo: valorTipado(c.tipo) });
export const operadorInicial = (tipo) => ({ numero: '>', fecha: 'YEAR', otro: 'IS NOT NULL' }[claseDe(tipo)] || '=');
const orden = (c, direction) => paso('sort', { sortColumns: [{ column: c.nombre, direction, tipo: valorTipado(c.tipo) }] });

/** Pone los nombres de un resumen: «ventas» si es su suma, y nunca dos iguales. */
export function nombrarResumen(config) {
    const usados = [];
    const poner = (n) => { const x = nombreLibre(n, usados); usados.push(x); return x; };
    const groupColumns = (config.groupColumns || []).map(g => {
        const o = typeof g === 'string' ? { column: g } : g;
        const nombre = o.unit || o.column;
        const alias = poner(nombre);
        return o.unit ? { column: o.column, unit: o.unit, alias } : alias === o.column ? o.column : { column: o.column, alias };
    });
    const solo = (a) => config.aggregations.filter(x => x.column === a.column).length === 1;
    const aggregations = config.aggregations.map(a => ({
        func: a.func, column: a.column,
        alias: poner(a.column === '*' ? 'count' : a.func === 'SUM' && solo(a) ? a.column : `${a.func.toLowerCase()}_${a.column}`),
    }));
    return { ...config, groupColumns, aggregations };
}
const resumen = (groupColumns, aggregations) => paso('group_aggregate', nombrarResumen({ groupColumns, aggregations }));
const CONTAR = { func: 'COUNT', column: '*' };

export const NOMBRE_DE_CALCULO = { '+': 'total', '-': 'difference', '*': 'product', '/': 'ratio' };

/** Un paso recién puesto desde la barra: lo más probable ya elegido, y lo demás por elegir. */
export function nuevoPaso(tipo, cols) {
    const nombres = cols.map(c => c.nombre);
    const medida = mejorMedida(cols) || de(cols, 'numero').at(-1);
    const c0 = cols[0];
    switch (tipo) {
        case 'filter': { const c = mejorGrupo(cols); return paso(tipo, { conditions: [c ? condicion(c, operadorInicial(c.tipo)) : { column: '', operator: '=' }] }); }
        case 'group_aggregate': { const m = mejorMedida(cols); return resumen([], [m ? { func: 'SUM', column: m.nombre } : CONTAR]); }
        case 'sort': { const c = medida || c0; return c ? orden(c, 'DESC') : paso(tipo, { sortColumns: [{ column: '' }] }); }
        case 'calculate': {
            const nums = de(cols, 'numero');
            const a = nums.at(-2) || nums[0], b = nums.at(-1);
            return paso(tipo, { name: nombreLibre('difference', nombres), operator: '-', left: a ? { column: a.nombre } : { value: '' }, right: b && b !== a ? { column: b.nombre } : { value: '' } });
        }
        case 'lookup': return paso(tipo, { source: null, keys: [], columns: [] });
        case 'first_rows': return paso(tipo, { count: 10 });
        case 'drop_columns': return paso(tipo, { columns: [] });
        case 'rename_columns': return paso(tipo, { renames: [{ from: c0?.nombre || '', to: '' }] });
        case 'convert': { const c = de(cols, 'texto')[0] || c0; return convertir(c, 'number'); }
        case 'deduplicate': return paso(tipo, { keyColumns: [] });
        case 'pivot': {
            const textos = de(cols, 'texto').map(c => c.nombre);
            return paso(tipo, { groupColumn: textos[0] || '', pivotColumn: textos[1] || '', valueColumn: medida?.nombre || '', aggFunc: 'SUM' });
        }
        case 'share_of_total': return paso(tipo, { column: medida?.nombre || '', groupColumns: [], name: nombreLibre('share_pct', nombres) });
        case 'top_per_group': { const g = mejorGrupo(cols.filter(c => c !== medida)); return paso(tipo, { groupColumns: g ? [g.nombre] : [], column: medida?.nombre || '', direction: 'DESC', count: 1 }); }
        case 'change_from_previous': {
            // Tras resumir por mes, el mes es un texto: por él van las filas.
            const o = de(cols, 'fecha')[0] || cols.find(c => /^(year|quarter|month|week|day)( \d+)?$/.test(c.nombre)) || cols.find(c => c !== medida);
            return paso(tipo, { column: medida?.nombre || '', orderColumn: o?.nombre || '', as: 'amount', name: nombreLibre('change', nombres) });
        }
        case 'compare_periods': {
            const g = de(cols, 'texto').find(c => papelDe({ nombre: c.nombre }) === 'dimension');
            return paso(tipo, { column: medida?.nombre || '', dateColumn: de(cols, 'fecha')[0]?.nombre || '', groupColumns: g ? [g.nombre] : [], func: 'SUM' });
        }
        default: return { ...paso('sql', { sql: `SELECT *\nFROM ${ENTRADA_SQL}` }), desde: ENTRADA_SQL };
    }
}

/** Cómo están escritas las fechas de una columna de texto, por lo que se ve en ella. */
export function formatoDeFecha(valores) {
    const vs = valores.filter(v => v !== null && v !== undefined && String(v).trim() !== '').map(v => String(v).trim());
    if (vs.length && vs.every(v => /^\d{5}(\.\d+)?$/.test(v))) return 'excel';
    const partes = vs.map(v => /^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}$/.exec(v)).filter(Boolean);
    if (partes.length) return partes.some(p => Number(p[2]) > 12) ? 'mdy' : 'dmy';
    return 'iso';
}
const convertir = (c, to, valores = []) => paso('convert', { column: c?.nombre || '', to, ...(to === 'date' ? { format: formatoDeFecha(valores) } : {}) });

// ── Los menús ───────────────────────────────────────────────────────────────

/** Lo que se puede hacer con una columna: `[{ icono, texto, paso }]`, con '-' entre grupos. `valores`: los que se ven. */
export function menuDeColumna(c, cols, valores = []) {
    const clase = claseDe(c.tipo);
    const medida = mejorMedida(cols, c.nombre);
    const suma = medida ? { func: 'SUM', column: medida.nombre } : CONTAR;
    const m = [];
    const por = (texto, unit) => m.push({ icono: 'resumir', texto, paso: resumen([unit ? { column: c.nombre, unit } : c.nombre], [suma]) });
    if (clase === 'numero') {
        m.push({ icono: 'resumir', texto: 'Add it all up', paso: resumen([], [{ func: 'SUM', column: c.nombre }]) });
        m.push({ icono: 'promedio', texto: 'Average', paso: resumen([], [{ func: 'AVG', column: c.nombre }]) });
        por(`Summarize by ${c.nombre}`);
    } else if (clase === 'fecha') {
        por('Summarize by month', 'month');
        por('Summarize by year', 'year');
    } else if (clase !== 'otro') por(`Summarize by ${c.nombre}`);
    m.push({ icono: 'filtrar', texto: 'Filter…', paso: paso('filter', { conditions: [condicion(c, operadorInicial(c.tipo))] }) }, '-');
    const [baja, sube] = { numero: ['Largest first', 'Smallest first'], fecha: ['Newest first', 'Oldest first'] }[clase] || ['Sort Z to A', 'Sort A to Z'];
    const ambos = [{ icono: 'bajar', texto: baja, paso: orden(c, 'DESC') }, { icono: 'subir', texto: sube, paso: orden(c, 'ASC') }];
    m.push(...(clase === 'texto' ? ambos.reverse() : ambos), '-');
    if (clase === 'texto') m.push({ icono: 'numero', texto: 'Turn into a number', paso: convertir(c, 'number') }, { icono: 'fecha', texto: 'Turn into a date', paso: convertir(c, 'date', valores) });
    if (clase === 'numero') m.push({ icono: 'texto', texto: 'Turn into text', paso: convertir(c, 'text') });
    m.push({ icono: 'nombre', texto: 'Rename…', paso: paso('rename_columns', { renames: [{ from: c.nombre, to: '' }] }) }, { icono: 'ocultar', texto: 'Hide', paso: paso('drop_columns', { columns: [c.nombre] }) });
    return m;
}

const MESES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const corto = (v) => { const t = String(v).replace(/\s+/g, ' '); return t.length > 32 ? `${t.slice(0, 31)}…` : t; };

/** Lo que se puede hacer con un valor. `texto`: como se ve en la tabla. */
export function menuDeCelda(c, valor, texto = String(valor)) {
    const clase = claseDe(c.tipo);
    const filtro = (...cs) => paso('filter', { conditions: cs });
    if (valor === null || valor === undefined) {
        return [{ icono: 'filtrar', texto: 'Keep only the empty ones', paso: filtro(condicion(c, 'IS NULL')) }, { icono: 'quitar', texto: 'Remove the empty ones', paso: filtro(condicion(c, 'IS NOT NULL')) }];
    }
    if (clase === 'otro') return [];
    if (clase === 'fecha') {
        const f = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(valor));
        if (!f) return [];
        const m = [{ icono: 'filtrar', texto: `Keep only ${f[1]}`, paso: filtro(condicion(c, 'YEAR', f[1])) }];
        // El mes, por sus dos orillas: así vale con hora y sin ella.
        const sig = Number(f[2]) === 12 ? `${Number(f[1]) + 1}-01-01` : `${f[1]}-${String(Number(f[2]) + 1).padStart(2, '0')}-01`;
        m.push({ icono: 'filtrar', texto: `Keep only ${MESES[Number(f[2]) - 1]} ${f[1]}`, paso: paso('filter', { conditions: [condicion(c, '>=', `${f[1]}-${f[2]}-01`), condicion(c, '<', sig)], connector: 'AND' }) });
        if (!conHora(c.tipo)) m.push({ icono: 'filtrar', texto: `Keep only ${f[0]}`, paso: filtro(condicion(c, '=', f[0])) });
        return m;
    }
    const t = corto(texto);
    const v = String(valor);
    const m = [{ icono: 'filtrar', texto: `Keep only ${t}`, paso: filtro(condicion(c, '=', v)) }, { icono: 'quitar', texto: `Remove ${t}`, paso: filtro(condicion(c, 'IS DISTINCT FROM', v)) }];
    if (clase === 'numero') m.push('-', { icono: 'filtrar', texto: `Keep ${t} or more`, paso: filtro(condicion(c, '>=', v)) }, { icono: 'filtrar', texto: `Keep ${t} or less`, paso: filtro(condicion(c, '<=', v)) });
    return m;
}

// ── Combinar ────────────────────────────────────────────────────────────────

const llano = (n) => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Una pareja de columnas. Si son de clases distintas, se comparan como texto. */
export const pareja = (left, right, cols, otras) => ({ left, right, ...(left && right && claseDe(tipoDe(cols, left)) !== claseDe(tipoDe(otras, right)) ? { texto: true } : {}) });
/** Las columnas que se traen, sin pisar las que ya hay. */
export function traer(nombres, cols) {
    const usados = cols.map(c => c.nombre);
    return nombres.map(name => { const alias = nombreLibre(name, usados); usados.push(alias); return alias === name ? { name } : { name, alias }; });
}
/** Al elegir el otro archivo: por qué columna coinciden (la que se llama igual) y qué se trae. */
export function emparejar(cols, otras) {
    const comunes = otras.map(o => [cols.find(c => llano(c.nombre) === llano(o.nombre)), o]).filter(([c]) => c);
    // Mejor una categoría o un código que un importe que se llame igual.
    const peso = ([c]) => (claseDe(c.tipo) === 'numero' && papelDe({ nombre: c.nombre, numerica: true, entera: esEntera(c.tipo) }) === 'medida' ? 1 : 0);
    const [k] = comunes.sort((a, b) => peso(a) - peso(b));
    const keys = [k ? pareja(k[0].nombre, k[1].nombre, cols, otras) : { left: '', right: '' }];
    const resto = otras.map(o => o.nombre).filter(n => n !== k?.[1].nombre);
    return { keys, columns: traer(resto.slice(0, 5), cols) };
}

// ── Lo que se dice de un paso ───────────────────────────────────────────────

const n = (x) => Number(x).toLocaleString();
/** El aviso del servidor, corto (para el índice) y entero (para el panel). */
export function textoDeAviso(aviso, p) {
    if (!aviso) return null;
    const ej = aviso.ejemplos?.length ? ` For example: ${aviso.ejemplos.map(corto).join(', ')}.` : '';
    if (aviso.tipo === 'vacias') return { corto: `${n(aviso.n)} could not be read`, entero: `${n(aviso.n)} ${aviso.n === 1 ? 'value' : 'values'} could not be read as a ${p.config.to} and ${aviso.n === 1 ? 'is' : 'are'} now empty.${ej}` };
    const partes = [];
    if (aviso.sin) partes.push([`${n(aviso.sin)} without a match`, `${filas(aviso.sin)} ${aviso.sin === 1 ? 'has' : 'have'} no match${p.config.onlyMatches ? ' and ' + (aviso.sin === 1 ? 'was' : 'were') + ' left out' : ', so what you bring is empty there'}.${ej}`]);
    if (aviso.repetidas) partes.push(['repeats rows', `${n(aviso.repetidas)} ${aviso.repetidas === 1 ? 'value is' : 'values are'} more than once in the other file, so those rows are repeated here. Totals calculated after this step will be too high.`]);
    return { corto: partes.map(x => x[0]).join(' · '), entero: partes.map(x => x[1]).join(' ') };
}
