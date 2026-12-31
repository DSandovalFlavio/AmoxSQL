/**
 * Analyst, F0, con el motor: los números de cada paso, contra cuentas hechas aparte en
 * JavaScript; que abrir y guardar un archivo tocado a mano no cambie ni una fila; y los
 * arreglos de `pasos.js` que también gana Data Flow.
 *
 *     node scripts/probarListaDePasosMotor.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amox-lista-'));
process.env.AMOXSQL_HOME = path.join(TMP, 'home');      // ANTES de cargar nada del servidor
process.env.AMOXSQL_LLAVERO_DE_PRUEBA = '1';
fs.mkdirSync(process.env.AMOXSQL_HOME, { recursive: true });
const require = createRequire(import.meta.url);
const { crearInstancia } = require(path.join(RAIZ, 'server/motor.js'));
const { componer, leer } = require(path.join(RAIZ, 'server/flujos/listaDePasos.js'));
const { applyRowLimit } = require(path.join(RAIZ, 'server/_sqlUtils.js'));
const ex = require(path.join(RAIZ, 'server/ChainExecutor.js'));

let bien = 0, mal = 0;
const comprobar = (t, ok, d = '') => { if (ok) { bien++; console.log(`  ok   ${t}`); } else { mal++; console.log(`  MAL  ${t}${d ? `\n         ${d}` : ''}`); } };
const ruta = (f) => path.join(TMP, f).replace(/\\/g, '/');

// Los datos, y las mismas filas en JavaScript para comprobar por otro camino.
let x = 7; const azar = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
const V = Array.from({ length: 3000 }, (_, i) => ({
    id: i, codigo: String(i % 250).padStart(5, '0'), fecha: new Date(Date.UTC(2024, 0, 1 + Math.floor(azar() * 731))).toISOString().slice(0, 10),
    region: ['Norte', 'Centro', 'Sur', 'Occidente', null][Math.floor(azar() * 5)], producto: ['Laptop', 'Tablet', 'Monitor 5" fino'][Math.floor(azar() * 3)],
    ventas: Math.round(azar() * 1e6) / 100, unidades: Math.floor(azar() * 20),
}));
const cita = (v) => (v == null ? '' : /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = (filas) => [Object.keys(filas[0]).join(), ...filas.map(f => Object.values(f).map(cita).join())].join('\n');
fs.writeFileSync(path.join(TMP, 'ventas.csv'), csv(V));
const M = [{ zona: 'Norte', meta: 1000000 }, { zona: 'Centro', meta: 2000000 }, { zona: 'Sur', meta: 0 }];
fs.writeFileSync(path.join(TMP, 'metas.csv'), csv(M));

const con = await (await crearInstancia(':memory:')).connect();
const filas = async (sql) => (await con.runAndReadAll(sql)).getRowsJson();
const correr = async (doc) => filas(applyRowLimit(componer(doc), 100000).sql);
const limpio = (fs_) => JSON.stringify(fs_.map(f => f.map(v => (v == null || v === '' || Number.isNaN(Number(v)) ? v : Math.round(Number(v) * 1e4) / 1e4))));
const casi = (t, a, b) => comprobar(t, limpio(a) === limpio(b), `${limpio(a).slice(0, 300)}\n         ${limpio(b).slice(0, 300)}`);

const O = { tipo: 'archivo', ruta: ruta('ventas.csv') };
const doc = (...pasos) => ({ titulo: 'Prueba', origen: O, pasos });
const paso = (tipo, config) => ({ tipo, config });
const filtro = (...conditions) => paso('filter', { conditions });
const suma = (groupColumns, ...aggregations) => paso('group_aggregate', { groupColumns, aggregations });
const orden = (column, direction = 'ASC') => paso('sort', { sortColumns: [{ column, direction }] });
const agrupar = (xs, k) => { const m = new Map(); xs.forEach(f => m.set(k(f), [...(m.get(k(f)) || []), f])); return [...m].sort(([a], [b]) => (a === null) - (b === null) || (a < b ? -1 : 1)); };
const S = (xs, c = 'ventas') => xs.reduce((a, f) => a + f[c], 0);
const EN = (a) => (f) => f.fecha.startsWith(a);

try {
    console.log('— los números');
    const porRegion = agrupar(V.filter(EN('2025')), f => f.region);
    const S2025 = [filtro({ column: 'fecha', operator: 'YEAR', value: '2025' }), suma(['region'], { func: 'SUM', column: 'ventas', alias: 'ventas' }, { func: 'AVG', column: 'unidades', alias: 'media' }, { func: 'COUNT', column: '*', alias: 'rows' })];
    casi('filtrar un año y resumir por región (y sale ordenado)', await correr(doc(...S2025)), porRegion.map(([r, fs_]) => [r, S(fs_), S(fs_, 'unidades') / fs_.length, fs_.length]));
    casi('las tres mayores', await correr(doc(...S2025, orden('ventas', 'DESC'), paso('first_rows', { count: 3 }))),
        porRegion.map(([r, fs_]) => [r, S(fs_), S(fs_, 'unidades') / fs_.length, fs_.length]).sort((a, b) => b[1] - a[1]).slice(0, 3));
    casi('por mes', await correr(doc(suma([{ column: 'fecha', unit: 'month' }], { func: 'COUNT', column: '*', alias: 'n' }))), agrupar(V, f => f.fecha.slice(0, 7)).map(([k, f]) => [k, f.length]));
    casi('por trimestre', await correr(doc(suma([{ column: 'fecha', unit: 'quarter' }], { func: 'COUNT', column: '*', alias: 'n' }))), agrupar(V, f => `${f.fecha.slice(0, 4)}-Q${Math.ceil(+f.fecha.slice(5, 7) / 3)}`).map(([k, f]) => [k, f.length]));
    casi('comparar 2024 y 2025', await correr(doc(paso('compare_periods', { column: 'ventas', dateColumn: 'fecha', groupColumns: ['producto'], first: 2024, second: 2025 }))),
        agrupar(V, f => f.producto).map(([p, f]) => { const a = S(f.filter(EN('2024'))), b = S(f.filter(EN('2025'))); return [p, a, b, Math.round(1000 * (b - a) / a) / 10]; }));
    const porMes = agrupar(V, f => f.fecha.slice(0, 7)).map(([m, f]) => [m, S(f)]);
    const r1 = (n) => Math.round(n * 10) / 10;
    const MES = suma([{ column: 'fecha', unit: 'month' }], { func: 'SUM', column: 'ventas', alias: 't' });
    casi('el cambio contra el mes anterior, y en %', await correr(doc(MES, paso('change_from_previous', { column: 't', orderColumn: 'month', name: 'c' }), paso('change_from_previous', { column: 't', orderColumn: 'month', as: 'percent', name: 'p' }))),
        porMes.map(([m, t], i) => { const a = porMes[i - 1]?.[1]; return [m, t, i ? t - a : null, i ? r1(100 * (t - a) / a) : null]; }));
    const REGPROD = suma(['region', 'producto'], { func: 'SUM', column: 'ventas', alias: 't' });
    const rp = agrupar(V, f => f.region).map(([r, f]) => [r, agrupar(f, x => x.producto).map(([p, g]) => [r, p, S(g)]), S(f)]);
    casi('el mayor de cada grupo', await correr(doc(REGPROD, paso('top_per_group', { groupColumns: ['region'], column: 't', count: 1 }))), rp.map(([, ps]) => ps.toSorted((a, b) => b[2] - a[2])[0]));
    casi('el % dentro de cada grupo', await correr(doc(REGPROD, paso('share_of_total', { column: 't', groupColumns: ['region'], name: 'x' }))), rp.flatMap(([, ps, t]) => ps.map(p => [...p, r1(100 * p[2] / t)])));
    comprobar('un empate se queda con los dos', (await correr({ titulo: 'x', origen: { tipo: 'sql', sql: 'SELECT * FROM (VALUES (1, 5), (1, 5), (1, 3), (2, NULL)) t(g, v)' }, pasos: [paso('top_per_group', { groupColumns: ['g'], column: 'v', count: 1 })] })).length === 3);
    casi('combinar con las metas y calcular (entre cero, vacío)', await correr(doc(S2025[0], suma(['region'], { func: 'SUM', column: 'ventas', alias: 'ventas' }),
        paso('lookup', { source: { tipo: 'archivo', ruta: ruta('metas.csv') }, keys: [{ left: 'region', right: 'zona' }], columns: ['meta'] }),
        paso('calculate', { name: 'parte', left: { column: 'ventas' }, operator: '/', right: { column: 'meta' } }))),
    porRegion.map(([r, f]) => { const m = M.find(k => k.zona === r)?.meta; return [r, S(f), m ?? null, m ? S(f) / m : null]; }));
    const cuenta = async (...ps) => Number((await correr(doc(...ps, suma([], { func: 'COUNT', column: '*' }))))[0][0]);
    comprobar('«no es» conserva las celdas vacías', await cuenta(filtro({ column: 'region', operator: 'IS DISTINCT FROM', value: 'Sur' })) === V.filter(f => f.region !== 'Sur').length);
    comprobar('«contiene» no distingue mayúsculas y vale con números', await cuenta(filtro({ column: 'producto', operator: 'CONTAINS', value: 'LAP' })) === V.filter(f => f.producto === 'Laptop').length && await cuenta(filtro({ column: 'id', operator: 'CONTAINS', value: '99' })) === V.filter(f => String(f.id).includes('99')).length);
    comprobar('un número con decimales sobre una columna entera no se redondea', await cuenta(filtro({ column: 'unidades', operator: '=', value: '1.5', tipo: 'numero' })) === 0);
    comprobar('una lista con comas dentro', await cuenta(filtro({ column: 'producto', operator: 'IN', value: ['Monitor 5" fino', 'a, b'] })) === V.filter(f => f.producto[0] === 'M').length);
    casi('solo grupos con más de N, aunque el total se llame como su columna', await correr(doc({ ...S2025[0] }, paso('group_aggregate', { groupColumns: ['region'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'ventas' }], having: [{ column: 'ventas', operator: '>', value: String(S(porRegion[0][1]) - 1), tipo: 'numero' }] }))),
        porRegion.map(([r, f]) => [r, S(f)]).filter(f => f[1] > S(porRegion[0][1]) - 1));
    comprobar('pivotar', (await correr(doc(paso('pivot', { groupColumn: 'region', pivotColumn: 'producto', valueColumn: 'ventas' })))).length === 5);

    console.log('— tocado a mano: abrir y guardar no cambia ni una fila');
    const L = [...S2025, orden('ventas', 'DESC'), paso('rename_columns', { renames: [{ from: 'ventas', to: 'total' }] }), paso('first_rows', { count: 4 })];
    const sql = componer(doc(...L));
    const toques = {
        'un filtro': s => s.replace('= 2025', '= 2024'),
        'el resumen': s => s.replace('AVG("unidades")', 'MAX("unidades")'),
        'el orden': s => s.replace(/ORDER BY "ventas" DESC\n/, 'ORDER BY "region"\n'),
        'el final': s => s.replace(/SELECT \* FROM step_5\n/, 'SELECT "total", "region" FROM step_5\n'),
        'el límite': s => s.replace('LIMIT 4', 'LIMIT 2'),
        'un bloque nuevo': s => s.replace('-- Sort by', 'grandes AS (SELECT * FROM step_2 WHERE "ventas" > 100),\n-- Sort by').replace('FROM step_2 AS _src ORDER', 'FROM grandes AS _src ORDER'),
        'un bloque fuera': s => s.replace(/-- Rename[\s\S]*?\n\),\n/, '').replace(/step_4 AS _src/, 'step_3 AS _src').replace(/"total"/g, '"ventas"'),
        'el origen': s => s.replace(/(read_csv\([^)]*\))/, '$1 WHERE id < 1500'),
        'todo': () => sql.replace(/WITH[\s\S]*DESC\n\n(?=\/\*)/, `SELECT region, sum(ventas) FROM '${ruta('ventas.csv')}' GROUP BY 1 ORDER BY 2\n\n`),
        'el formato': s => s.replace(/SELECT/g, 'select').replace(/ FROM/g, '\n    from'),
    };
    for (const [que, f] of Object.entries(toques)) {
        const t = f(sql), v = leer(t);
        if (t === sql || !v.ok) { comprobar(que, false, v.motivo || 'el toque no cambió nada'); continue; }
        const [a, b] = [await filas(t), await filas(componer(v.doc))];
        comprobar(`${que} (${v.doc.pasos.filter(p => p.tipo === 'sql').length} de ${v.doc.pasos.length} en SQL)`, a.length > 0 && JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a).slice(0, 200)}\n         ${JSON.stringify(b).slice(0, 200)}`);
    }

    console.log('— el archivo sirve donde sirve un SELECT');
    for (const [t, q] of [['una tabla', s => `CREATE TEMP TABLE t1 AS ${s}`], ['una vista', s => `CREATE TEMP VIEW v1 AS ${s}`], ['una subconsulta', s => `SELECT count(*) FROM (${s}\n)`], ['un COPY', s => `COPY (${s}) TO '${ruta('sale.parquet')}'`]]) {
        try { await con.run(q(sql)); comprobar(t, true); } catch (e) { comprobar(t, false, e.message.split('\n')[0]); }
    }
    let conPivot = null;
    try { await con.run(`CREATE TEMP VIEW v2 AS ${componer(doc(paso('pivot', { groupColumn: 'region', pivotColumn: 'producto', valueColumn: 'ventas' })))}`); } catch (e) { conPivot = e.message.split('\n')[0]; }
    console.log(`        (con pivotar, una vista: ${conPivot || 'también'})`);

    console.log('— un Excel y una tabla con nombres difíciles');
    await con.run('INSTALL excel; LOAD excel');
    await con.run(`COPY (SELECT * FROM '${ruta('ventas.csv')}') TO '${ruta('ventas.xlsx')}' (FORMAT xlsx, HEADER true)`);
    comprobar('un libro da lo mismo que su CSV', limpio(await correr({ ...doc(...S2025), origen: { tipo: 'archivo', ruta: ruta('ventas.xlsx') } })) === limpio(await correr(doc(...S2025))));
    await con.run(`CREATE TABLE "mis ""ventas""" AS SELECT id, codigo, ventas AS "precio 5"" (€)", region AS "de dónde" FROM '${ruta('ventas.csv')}'`);
    const P5 = 'precio 5" (€)';
    const raros = { origen: { tipo: 'tabla', tabla: 'mis "ventas"' }, pasos: [paso('calculate', { name: 'x"2', left: { column: P5 }, operator: '*', right: { value: '2' } }), suma(['de dónde'], { func: 'SUM', column: 'x"2', alias: 'to"tal' }), orden('to"tal', 'DESC')] };
    casi('comillas en los nombres de tabla y columnas', await correr(raros), agrupar(V, f => f.region).map(([r, f]) => [r, 2 * S(f)]).sort((a, b) => b[1] - a[1]));

    console.log('— lo que gana Data Flow');
    const flujo = async (type, config) => filas(ex.buildNodeSql({ id: 'n', type, config }, ['SELECT * FROM "mis ""ventas"""'], 'f.sqlchain', {}, TMP).replace(/^CREATE OR REPLACE TABLE "[^"]+" AS /, ''));
    comprobar('«00123» es un código, no el 123', (await flujo('filter', { conditions: [{ column: 'codigo', operator: '>=', value: '00248' }] })).length === V.filter(f => f.codigo >= '00248').length);
    comprobar('  y sobre un número sigue comparando números', (await flujo('filter', { conditions: [{ column: 'id', operator: '>', value: '0010' }] })).length === V.filter(f => f.id > 10).length);
    const configs = {
        filter: { conditions: [{ column: P5, operator: '>', value: '10' }] }, group_aggregate: { groupColumns: [P5], aggregations: [{ func: 'COUNT_DISTINCT', column: P5, alias: 'a"b' }] },
        select_columns: { columns: [{ name: P5, alias: 'a"b' }] }, deduplicate: { keyColumns: [P5] }, add_column: { newColumns: [{ name: 'a"b', expression: '1' }] }, sort: { sortColumns: [{ column: P5 }] },
        sample: { sampleType: 'stratified', strataColumn: P5, sampleValue: 1 }, pivot: { groupColumn: 'region"x', pivotColumn: 'k"y', valueColumn: P5 }, unpivot: { valueColumns: [P5], nameColumn: 'n"', valueColumn: 'v"' },
        window_functions: { windows: [{ func: 'SUM', column: P5, partitionBy: [P5], orderBy: [P5], alias: 'w"' }] }, date_ops: { operations: [{ column: 'f"', op: 'extract', part: 'year', alias: 'a"b' }, { column: 'f"', op: 'truncate' }] }, flatten: { column: 'j"', paths: [{ path: '$.a', alias: 'a"b' }] },
    };
    await con.run(`CREATE TABLE raras AS SELECT ventas AS "${P5.replace('"', '""')}", region AS "region""x", (id % 3)::VARCHAR AS "k""y", fecha AS "f""", '{"a": 1}' AS "j""" FROM '${ruta('ventas.csv')}'`);
    const malos = [];
    for (const [type, config] of Object.entries(configs)) {
        try { await filas(ex.buildNodeSql({ id: 'n', type, config }, ['SELECT * FROM raras'], 'f.sqlchain', {}, TMP).replace(/^CREATE OR REPLACE TABLE "[^"]+" AS /, '')); } catch (e) { malos.push(`${type}: ${e.message.split('\n')[0]}`); }
    }
    comprobar(`una comilla en el nombre de la columna, en los ${Object.keys(configs).length} pasos`, Object.keys(configs).length === 12 && !malos.length, malos.join('\n         '));
    comprobar('lo que ya había escrito en un proceso sigue igual', /ORDER BY "id" desc nulls last$/.test(ex.buildNodeSql({ id: 'n', type: 'sort', config: { sortColumns: [{ column: 'id', direction: 'desc nulls last' }] } }, ['SELECT 1 AS id'], 'f', {}, TMP))
        && / or "id" = '2'/.test(ex.buildNodeSql({ id: 'n', type: 'filter', config: { connector: 'or', conditions: [{ column: 'id', operator: '=', value: '1' }, { column: 'id', operator: '=', value: '2' }] } }, ['SELECT 1 AS id'], 'f', {}, TMP))
        && / HAVING COUNT\(\*\) > 1$/.test(ex.buildNodeSql({ id: 'n', type: 'group_aggregate', config: { groupColumns: ['id'], aggregations: [{ func: 'COUNT', column: '*' }], having: ' COUNT(*) > 1 ' } }, ['SELECT 1 AS id'], 'f', {}, TMP)));
} catch (e) {
    comprobar('la suite llega al final', false, e.stack);
}
con.closeSync?.();
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* Windows aún lo suelta */ }
console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
