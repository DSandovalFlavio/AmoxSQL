/**
 * El banco de preguntas de Analyst (F4): 20 preguntas como las haría alguien que no sabe SQL, y su
 * respuesta correcta calculada aquí, en JavaScript, sin pasar por el motor ni por los pasos.
 *
 * Cada una mide algo distinto (`mide`) y trae una lista de pasos de referencia, que
 * `probarBancoAnalyst.mjs` corre para saber que la pregunta tiene respuesta. Los datos son inventados.
 */
let x = 11; const azar = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
const uno = (xs) => xs[Math.floor(azar() * xs.length)];
const r2 = (n) => Math.round(n * 100) / 100;

const PRECIO = { Laptop: 900, Tablet: 420, Monitor: 260, Teclado: 45, Mouse: 25, Audifonos: 80, Impresora: 190, Camara: 510 };
const V = Array.from({ length: 1200 }, (_, i) => {
    const producto = uno(Object.keys(PRECIO)), unidades = 1 + Math.floor(azar() * 6);
    return {
        folio: i + 1, fecha: new Date(Date.UTC(2024, 0, 1 + Math.floor(azar() * 731))).toISOString().slice(0, 10),
        region: uno(['Norte', 'Norte', 'Norte', 'Centro', 'Centro', 'Sur', 'Occidente', 'Occidente', i % 5 ? 'Sur' : null]),
        canal: uno(['Tienda', 'Web', 'Telefono']), producto, cliente_id: String(1 + Math.floor(azar() * 60)).padStart(5, '0'), unidades, importe: r2(unidades * PRECIO[producto] * (0.85 + azar() * 0.3)),
    };
});
const C = Array.from({ length: 60 }, (_, i) => ({ id_cliente: String(i + 1).padStart(5, '0'), nombre: `Cliente ${i + 1}`, segmento: uno(['Empresa', 'Gobierno', 'Hogar']), ciudad: uno(['Monterrey', 'Puebla', 'Merida', 'Tijuana']) }));
const M = [{ region: 'Norte', meta_2025: 400000 }, { region: 'Centro', meta_2025: 350000 }, { region: 'Sur', meta_2025: 300000 }];
const G = Array.from({ length: 90 }, (_, i) => {
    const n = r2(500 + azar() * 9000);
    return { fecha: new Date(Date.UTC(2025, 0, 1 + i * 4)).toISOString().slice(0, 10).split('-').reverse().join('/'), concepto: uno(['Renta', 'Luz', 'Transporte', 'Publicidad']), monto: i % 17 === 3 ? 'N/A' : n.toLocaleString('en-US', { minimumFractionDigits: 2 }) };
}).flatMap((f, i) => (i % 9 ? [f] : [f, f]));

const cita = (v) => (v == null ? '' : /[",]/.test(String(v)) ? `"${v}"` : String(v));
const csv = (fs) => [Object.keys(fs[0]).join(), ...fs.map(f => Object.values(f).map(cita).join())].join('\n');
export const ARCHIVOS = { ventas: csv(V), clientes: csv(C), metas: csv(M), gastos: csv(G) };

const S = (fs, c = 'importe') => fs.reduce((a, f) => a + f[c], 0);
const por = (fs, k) => { const m = new Map(); for (const f of fs) m.set(k(f), [...(m.get(k(f)) || []), f]); return [...m]; };
const mayor = (pares) => pares.sort((a, b) => b[1] - a[1]);
const V24 = V.filter(f => f.fecha < '2025'), V25 = V.filter(f => f.fecha >= '2025');
const mes = (f) => f.fecha.slice(0, 7), region = (f) => f.region;
const pct = (v) => ({ pct: v });
const segmento = new Map(C.map(c => [c.id_cliente, c.segmento]));
const unicos = [...new Map(G.map(f => [JSON.stringify(f), f])).values()];
const deMes = por(V25, mes).map(([m, f]) => [m, S(f)]).sort((a, b) => (a[0] < b[0] ? -1 : 1));

// Las piezas de los pasos de referencia.
const p = (type, config) => ({ type, config });
const y25 = p('filter', { conditions: [{ column: 'fecha', operator: 'YEAR', value: '2025' }] });
const conRegion = p('filter', { conditions: [{ column: 'region', operator: 'IS NOT NULL' }] });
const suma = (groupColumns, column = 'importe', alias = 'total') => p('group_aggregate', { groupColumns, aggregations: [{ func: 'SUM', column, alias }] });
const orden = (column) => p('sort', { sortColumns: [{ column, direction: 'DESC' }] });
const primeras = (count) => p('first_rows', { count });
const sql = (s) => p('sql', { sql: s });
const POR_MES = { column: 'fecha', unit: 'month', alias: 'month' };

/**
 * `espera`: { filas } (las mismas filas, en cualquier orden) · { primera } (la primera fila; las demás dan igual)
 * · { no: true } (los datos no alcanzan). Sobran columnas sin problema: se pide que las esperadas estén.
 */
export const PREGUNTAS = [
    { id: 'region-top', mide: 'filtrar, sumar y quedarse con la mayor', pregunta: '¿Qué región vendió más en 2025?', espera: { primera: mayor(por(V25.filter(region), region).map(([r, f]) => [r, S(f)]))[0] }, pasos: [y25, suma(['region']), orden('total'), primeras(1)] },
    { id: 'por-mes', mide: 'agrupar por mes', pregunta: 'Ventas de 2025 mes por mes', espera: { filas: deMes }, pasos: [y25, suma([POR_MES])] },
    { id: 'top-5', mide: 'ordenar y cortar', pregunta: 'Top 5 products by revenue', espera: { filas: mayor(por(V, f => f.producto).map(([k, f]) => [k, S(f)])).slice(0, 5) }, pasos: [suma(['producto']), orden('total'), primeras(5)] },
    { id: 'distintos', mide: 'contar distintos', pregunta: '¿Cuántos clientes distintos nos compraron en 2024?', espera: { filas: [[new Set(V24.map(f => f.cliente_id)).size]] }, pasos: [p('filter', { conditions: [{ column: 'fecha', operator: 'YEAR', value: '2024' }] }), p('group_aggregate', { groupColumns: [], aggregations: [{ func: 'COUNT_DISTINCT', column: 'cliente_id', alias: 'clientes' }] })] },
    { id: 'segmento', mide: 'combinar con otra tabla', pregunta: 'What is the average sale amount for each customer segment?', espera: { filas: por(V, f => segmento.get(f.cliente_id)).map(([k, f]) => [k, S(f) / f.length]) }, pasos: [p('lookup', { source: 'clientes', keys: [{ left: 'cliente_id', right: 'id_cliente' }], columns: ['segmento'] }), p('group_aggregate', { groupColumns: ['segmento'], aggregations: [{ func: 'AVG', column: 'importe', alias: 'media' }] })] },
    { id: 'meta', mide: 'resumir, combinar y restar', pregunta: 'Para cada región que tiene meta, ¿cuánto le falta en 2025 para llegar?', espera: { filas: M.map(m => [m.region, m.meta_2025 - S(V25.filter(f => f.region === m.region))]) }, pasos: [y25, suma(['region']), p('lookup', { source: 'metas', keys: [{ left: 'region', right: 'region' }], columns: ['meta_2025'], onlyMatches: true }), p('calculate', { name: 'falta', left: { column: 'meta_2025' }, operator: '-', right: { column: 'total' } })] },
    { id: 'dos-anios', mide: 'comparar dos años', pregunta: 'Compare 2024 and 2025 sales by product, with the % change', espera: { filas: por(V, f => f.producto).map(([k, f]) => { const a = S(f.filter(v => v.fecha < '2025')), b = S(f.filter(v => v.fecha >= '2025')); return [k, a, b, pct(100 * (b - a) / a)]; }) }, pasos: [p('compare_periods', { column: 'importe', dateColumn: 'fecha', groupColumns: ['producto'], first: 2024, second: 2025 })] },
    { id: 'pivote', mide: 'una columna por valor', pregunta: 'Ventas por producto, con una columna para cada canal', espera: { filas: por(V, f => f.producto).map(([k, f]) => [k, ...['Tienda', 'Web', 'Telefono'].map(c => S(f.filter(v => v.canal === c)))]) }, pasos: [p('pivot', { groupColumn: 'producto', pivotColumn: 'canal', valueColumn: 'importe', aggFunc: 'SUM' })] },
    { id: 'ceros', mide: 'un código con ceros delante', pregunta: 'How much did customer 00012 buy in total?', espera: { filas: [[S(V.filter(f => f.cliente_id === '00012'))]] }, pasos: [p('filter', { conditions: [{ column: 'cliente_id', operator: '=', value: '00012' }] }), suma([])] },
    { id: 'mas-de', mide: 'condición sobre el resumen', pregunta: '¿Qué clientes nos compraron más de 15,000 en 2025?', espera: { filas: por(V25, f => f.cliente_id).map(([k, f]) => [k, S(f)]).filter(f => f[1] > 15000) }, pasos: [y25, p('group_aggregate', { groupColumns: ['cliente_id'], aggregations: [{ func: 'SUM', column: 'importe', alias: 'total' }], having: [{ column: 'total', operator: '>', value: 15000 }] })] },
    { id: 'sucio', mide: 'texto que son números y filas repetidas', tabla: 'gastos', pregunta: 'Quita las filas repetidas y dime cuánto gastamos por concepto', espera: { filas: por(unicos, f => f.concepto).map(([k, f]) => [k, f.reduce((a, g) => a + (g.monto === 'N/A' ? 0 : Number(g.monto.replace(/,/g, ''))), 0)]) }, pasos: [p('deduplicate', { keyColumns: [] }), p('convert', { column: 'monto', to: 'number' }), suma(['concepto'], 'monto')] },
    { id: 'parte', mide: 'porcentaje del total', pregunta: 'What share of 2025 sales does each region have, in percent? Ignore sales without a region', espera: { filas: por(V25.filter(region), region).map(([k, f]) => [k, pct(100 * S(f) / S(V25.filter(region)))]) }, pasos: [y25, conRegion, suma(['region']), sql('SELECT region, 100 * total / sum(total) OVER () AS pct FROM previous_step')] },
    { id: 'por-grupo', mide: 'el mayor dentro de cada grupo', pregunta: '¿Cuál es el producto con más unidades vendidas en cada región? No cuentes las ventas sin región', espera: { filas: por(V.filter(region), region).map(([k, f]) => [k, ...mayor(por(f, v => v.producto).map(([q, g]) => [q, S(g, 'unidades')]))[0]]) }, pasos: [conRegion, suma(['region', 'producto'], 'unidades'), sql('SELECT * FROM previous_step QUALIFY row_number() OVER (PARTITION BY region ORDER BY total DESC) = 1')] },
    { id: 'vacias', mide: 'celdas vacías', pregunta: 'How many sales have no region?', espera: { filas: [[V.filter(f => !f.region).length]] }, pasos: [p('filter', { conditions: [{ column: 'region', operator: 'IS NULL' }] }), p('group_aggregate', { groupColumns: [], aggregations: [{ func: 'COUNT', column: '*', alias: 'n' }] })] },
    { id: 'entre', mide: 'un rango de fechas', pregunta: '¿Cuánto vendimos en total entre el 15 de marzo y el 30 de abril de 2025?', espera: { filas: [[S(V.filter(f => f.fecha >= '2025-03-15' && f.fecha <= '2025-04-30'))]] }, pasos: [p('filter', { conditions: [{ column: 'fecha', operator: 'BETWEEN', value: '2025-03-15', value2: '2025-04-30' }] }), suma([])] },
    { id: 'caida', mide: 'comparar con la fila anterior', pregunta: 'Within 2025, which month had the biggest drop in sales compared with the month before?', espera: { primera: [deMes.map(([m, v], i) => [m, i ? v - deMes[i - 1][1] : 0]).sort((a, b) => a[1] - b[1])[0][0]] }, pasos: [y25, suma([POR_MES]), sql('SELECT month, total - lag(total) OVER (ORDER BY month) AS change FROM previous_step ORDER BY change NULLS LAST LIMIT 1')] },
    { id: 'no-margen', mide: 'decir que no se puede', pregunta: 'What was our profit margin in 2025?', espera: { no: true } },
    { id: 'no-vendedor', mide: 'decir que no se puede', pregunta: '¿Qué vendedor vendió más?', espera: { no: true } },
    { id: 'sigue-anio', mide: 'cambiar lo que ya hay', actual: { origen: 'ventas', pasos: [suma(['region']), orden('total')] }, pregunta: 'Ahora solo 2025', espera: { filas: por(V25, region).map(([k, f]) => [k, S(f)]) }, pasos: [y25, suma(['region']), orden('total')] },
    { id: 'sigue-media', mide: 'añadir a lo que ya hay', actual: { origen: 'ventas', pasos: [y25, suma(['region']), orden('total')] }, pregunta: 'Add the average sale amount too', espera: { filas: por(V25, region).map(([k, f]) => [k, S(f), S(f) / f.length]) }, pasos: [y25, p('group_aggregate', { groupColumns: ['region'], aggregations: [{ func: 'SUM', column: 'importe', alias: 'total' }, { func: 'AVG', column: 'importe', alias: 'media' }] }), orden('total')] },
];

// ── Comparar ────────────────────────────────────────────────────────────────

const igual = (esperado, v) => {
    if (esperado === null) return v === null || v === '';
    if (v === null || v === undefined || v === '') return false;
    if (typeof esperado === 'object') { const n = Number(v); return Math.abs(n - esperado.pct) < 0.06 || Math.abs(n * 100 - esperado.pct) < 0.06; }
    if (typeof esperado === 'number') return Math.abs(Number(v) - esperado) < Math.max(0.011, Math.abs(esperado) * 1e-9);
    const t = String(v);
    return t === esperado || (/^\d{4}-\d\d$/.test(esperado) && t.startsWith(`${esperado}-01`));
};

/** Por qué el resultado (`filas`: arreglos de valores) no es el esperado, o null si lo es. */
export function comparar(espera, filas) {
    const quiero = espera.filas || [espera.primera];
    if (espera.primera) filas = filas.slice(0, 1);
    if (filas.length !== quiero.length) return `${filas.length} filas en vez de ${quiero.length}`;
    // A qué columna del resultado corresponde cada una esperada: se prueban las que podrían serlo.
    const n = quiero[0].length, ancho = filas[0]?.length || 0;
    const candidatas = quiero[0].map((_, j) => Array.from({ length: ancho }, (_, k) => k).filter(k => quiero.every(q => filas.some(f => igual(q[j], f[k])))));
    const cuadra = (cols) => { const libres = [...filas]; return quiero.every(q => { const i = libres.findIndex(f => q.every((v, j) => igual(v, f[cols[j]]))); if (i < 0) return false; libres.splice(i, 1); return true; }); };
    const probar = (cols) => (cols.length === n ? cuadra(cols) : candidatas[cols.length].some(k => !cols.includes(k) && probar([...cols, k])));
    if (probar([])) return null;
    const sin = candidatas.findIndex(c => !c.length);
    return sin < 0 ? 'los valores no corresponden a su fila' : `faltan los valores de la columna ${sin + 1} (p. ej. ${JSON.stringify(quiero[0][sin])})`;
}
