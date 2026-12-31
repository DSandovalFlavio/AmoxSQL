// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * Analyst, F0: una lista de pasos ⇄ un `.sql` (`server/flujos/listaDePasos.js`, Dec-98).
 *
 *     node scripts/probarListaDePasos.mjs
 *
 * Ida y vuelta idéntica, un bloque tocado a mano sobrevive como paso SQL, y Analyst no
 * escribe el SQL de ningún paso (lo da `pasos.js`). Lo que necesita el motor está en
 * `probarListaDePasosMotor.mjs`.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { componer, leer, falta, frase, TIPOS } = require('../server/flujos/listaDePasos.js');
const { piezas, esencia } = require('../server/flujos/lexicoSql.js');
const { PASOS } = require('../server/flujos/pasos.js');
const { splitSqlStatements } = await import('../client/src/utils/sqlSplitter.js');

let bien = 0, mal = 0;
const comprobar = (t, ok, d = '') => { if (ok) { bien++; console.log(`  ok   ${t}`); } else { mal++; console.log(`  MAL  ${t}${d ? `\n         ${d}` : ''}`); } };
const igual = (t, a, b) => comprobar(t, a === b, `\n${a}\n— se esperaba —\n${b}`);

const T = { tipo: 'tabla', tabla: 'ventas' };
const SUMA = { tipo: 'group_aggregate', config: { groupColumns: ['region'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'ventas' }] } };
const F2025 = { tipo: 'filter', config: { conditions: [{ column: 'fecha', operator: 'YEAR', value: '2025', tipo: 'fecha' }] } };
const ORDEN = { tipo: 'sort', config: { sortColumns: [{ column: 'ventas', direction: 'DESC' }] } };
const TRES = { tipo: 'first_rows', config: { count: 3 } };
const TODOS = [
    F2025, SUMA, ORDEN, TRES,
    { tipo: 'filter', config: { connector: 'OR', conditions: [{ column: 'region', operator: 'IN', value: ['Norte', 'Sur, este'], tipo: 'texto' }, { column: 'nota', operator: 'IS NULL' }] } },
    { tipo: 'group_aggregate', config: { groupColumns: [{ column: 'fecha', unit: 'month' }], aggregations: [{ func: 'COUNT', column: '*', alias: 'rows' }], having: [{ column: 'rows', operator: '>', value: '2', tipo: 'numero' }] } },
    { tipo: 'calculate', config: { name: '% de la meta', left: { column: 'ventas' }, operator: '/', right: { column: 'meta' } } },
    { tipo: 'drop_columns', config: { columns: ['nota'] } },
    { tipo: 'convert', config: { column: 'importe', to: 'number' } },
    { tipo: 'convert', config: { column: 'alta', to: 'date', format: 'dmy' } },
    { tipo: 'rename_columns', config: { renames: [{ from: 'ventas', to: 'total */ /* 5" pantalla' }] } },
    { tipo: 'deduplicate', config: { keyColumns: ['region'] } },
    { tipo: 'pivot', config: { groupColumn: 'region', pivotColumn: 'producto', valueColumn: 'ventas' } },
    { tipo: 'lookup', config: { source: { tipo: 'tabla', tabla: 'metas' }, keys: [{ left: 'region', right: 'zona' }], columns: ['meta'] } },
    { tipo: 'compare_periods', config: { column: 'ventas', dateColumn: 'fecha', groupColumns: ['region'], first: 2024, second: 2025 } },
    { tipo: 'share_of_total', config: { column: 'ventas', groupColumns: ['region'], name: 'parte' } },
    { tipo: 'top_per_group', config: { groupColumns: ['region'], column: 'ventas', direction: 'DESC', count: 2 } },
    { tipo: 'change_from_previous', config: { column: 'ventas', orderColumn: 'fecha', groupColumns: ['region'], as: 'percent', name: 'cambio' } },
    { tipo: 'sql', config: { sql: "SELECT *, ')' AS raro -- un ) suelto\nFROM {antes}" } },
];
const doc = (...pasos) => ({ titulo: '¿Qué región vendió más?', origen: T, pasos });

console.log('— el archivo que sale');
const base = componer(doc(F2025, SUMA, ORDEN));
comprobar('se lee como SQL normal', base.startsWith(`-- ¿Qué región vendió más?
WITH data AS (
  SELECT * FROM "ventas"
),
-- Keep rows where fecha is in 2025
step_1 AS (
  SELECT * FROM data AS _src WHERE year("fecha") = 2025
),
-- Sum of ventas by region
step_2 AS (
  SELECT "region", SUM("ventas") AS "ventas" FROM step_1 AS _src GROUP BY "region"
),
-- Sort by ventas, largest first
step_3 AS (
  SELECT * FROM step_2 AS _src ORDER BY "ventas" DESC
)
SELECT * FROM step_3
ORDER BY "ventas" DESC

/* amoxsql:analyst
{`), base);
comprobar('el editor lo ve como una sola consulta', splitSqlStatements(base).length === 1);
comprobar('el orden sobrevive a ocultar y renombrar', /ORDER BY "total" DESC\n\n/.test(componer(doc(SUMA, ORDEN, { tipo: 'rename_columns', config: { renames: [{ from: 'ventas', to: 'total' }] } }))));
comprobar('  y no ordena por una columna que ya no está', !/ORDER BY/.test(componer(doc(ORDEN, { tipo: 'drop_columns', config: { columns: ['Ventas'] } })).split('step_2 AS')[1]));
comprobar('las primeras filas llevan su orden dentro', /ORDER BY "ventas" DESC LIMIT 3/.test(componer(doc(SUMA, ORDEN, TRES))));

console.log('— ida y vuelta');
const tipos = new Set(TODOS.map(p => p.tipo));
comprobar('se prueban todos los tipos de paso', Object.keys(TIPOS).every(t => tipos.has(t)), Object.keys(TIPOS).filter(t => !tipos.has(t)).join());
for (const p of TODOS) {
    const paso = p.tipo === 'sql' ? { ...p, desde: 'step_1', config: { sql: p.config.sql.replace('{antes}', 'step_1') } } : p;
    const a = componer(doc(F2025, paso));
    const v = leer(a);
    comprobar(`${p.tipo}: vuelve igual y visual`, v.ok && v.aMano === 0 && v.doc.pasos[1].tipo === p.tipo && JSON.stringify(v.doc.pasos[1].config) === JSON.stringify(paso.config) && componer(v.doc) === a, JSON.stringify(v).slice(0, 400));
}
{
    // Listas al azar (semilla fija): cualquier mezcla vuelve idéntica.
    let x = 11; const azar = (n) => { x = (x * 16807) % 2147483647; return x % n; };
    let malas = 0;
    for (let k = 0; k < 400; k++) {
        const ps = Array.from({ length: azar(9) }, (_, i) => { const p = TODOS[azar(TODOS.length)], d = i ? `step_${i}` : 'data'; return p.tipo === 'sql' ? { ...p, desde: d, config: { sql: p.config.sql.replace('{antes}', d) } } : p; });
        const a = componer(doc(...ps)), v = leer(a);
        if (!v.ok || v.aMano || componer(v.doc) !== a || v.doc.pasos.map(p => p.tipo).join() !== ps.map(p => p.tipo).join()) malas++;
    }
    comprobar('400 listas al azar', malas === 0, `${malas} malas`);
}
igual('con otro espaciado, mayúsculas y saltos de Windows sigue siendo visual', componer(leer(base.replace(/SELECT/g, 'select').replace(/ FROM/g, '\n     from').replace(/\n/g, '\r\n')).doc), base);
igual('con un ; al final también', componer(leer(base.replace('\n\n/* amox', ';\n\n/* amox')).doc), base);

console.log('— editado a mano');
{
    const v = leer(base.replace('= 2025', '>= 2024'));
    comprobar('el bloque tocado pasa a SQL y el resto sigue visual', v.ok && v.aMano === 1 && v.doc.pasos.map(p => p.tipo).join() === 'sql,group_aggregate,sort', JSON.stringify(v.doc?.pasos));
    comprobar('  su texto queda tal cual', v.doc.pasos[0].config.sql === 'SELECT * FROM data AS _src WHERE year("fecha") >= 2024');
    comprobar('  sin la frase, que ya no lo describe', !componer(v.doc).includes('is in 2025'));
    const otra = componer(v.doc);
    igual('  y desde ahí ya es estable', componer(leer(otra).doc), otra);
    comprobar('  sin volver a contar como tocado', leer(otra).aMano === 0);
}
{
    const v = leer(base.replace('FROM step_1 AS _src GROUP', 'FROM step_1 AS _src -- sólo activos\n GROUP'));
    comprobar('un comentario dentro de un bloque no se pierde', componer(v.doc).includes('-- sólo activos'));
    const w = leer(base.replace('-- Sum of ventas by region', '-- lo que pidió Ana\n/* ojo */'));
    comprobar('un comentario propio se queda y el paso sigue visual', w.doc.pasos[1].tipo === 'group_aggregate' && w.aMano === 0 && componer(w.doc).includes('-- lo que pidió Ana\n/* ojo */\nstep_2'));
}
{
    const v = leer(base.replace('SELECT * FROM step_3\nORDER BY "ventas" DESC', "SELECT region FROM step_3\nWHERE region <> 'Sur;)'"));
    comprobar('la consulta del final tocada es un paso más', v.doc.pasos[3]?.final && v.doc.pasos[3].tipo === 'sql');
    const c = componer(v.doc);
    comprobar('  y se queda al final, sin envolver', c.includes("\n)\nSELECT region FROM step_3\nWHERE region <> 'Sur;)'\n\n/*") && componer(leer(c).doc) === c, c);
    const d = componer({ ...v.doc, pasos: [...v.doc.pasos, TRES] });
    comprobar('  con otro paso encima pasa a ser un bloque', /step_4 AS \(\n  SELECT region FROM step_3/.test(d) && /FROM step_4 AS _src LIMIT 3/.test(d), d);
}
{
    const v = leer(base.replace('-- Sort by', 'solo_norte AS (\n  SELECT * FROM step_2 WHERE region = \'Norte\'\n),\n-- Sort by').replace('FROM step_2 AS _src ORDER', 'FROM solo_norte AS _src ORDER'));
    comprobar('un bloque añadido a mano entra en su sitio con su nombre', v.doc.pasos.map(p => p.bloque).join() === 'step_1,step_2,solo_norte,step_3' && componer(v.doc).includes('FROM solo_norte AS _src ORDER BY'));
    comprobar('  y el siguiente, que ahora lee de él, sigue visual', v.doc.pasos[3].tipo === 'sort');
    const suelto = leer(base.replace('-- Sort by', 'extra AS (SELECT 1 AS a),\n-- Sort by'));
    comprobar('un bloque que nadie lee no se mete en medio', /step_\d AS \(\n  SELECT \* FROM step_2 AS _src ORDER/.test(componer(suelto.doc)) && suelto.doc.pasos[3].tipo === 'sql', componer(suelto.doc));
}
{
    // El orden venía de un paso que ya no es visual: el LIMIT no puede perderlo.
    const a = componer(doc(SUMA, ORDEN, TRES)).replace('SELECT * FROM step_1 AS _src ORDER BY "ventas" DESC\n', 'SELECT * FROM step_1 WHERE ventas > 5 ORDER BY "ventas" DESC\n');
    comprobar('primeras filas tras un orden tocado: conserva su ORDER BY', leer(a).doc.pasos[1].tipo === 'sql' && /ORDER BY "ventas" DESC LIMIT 3/.test(componer(leer(a).doc)), componer(leer(a).doc));
}
{
    const a = componer(doc(F2025, { tipo: 'sql', desde: 'step_1', config: { sql: 'SELECT s.step_1, s.* FROM "step_1" s JOIN data d USING (id)' } }));
    const v = leer(a).doc;
    const metido = componer({ ...v, pasos: [v.pasos[0], TRES, v.pasos[1]] });
    comprobar('meter un paso antes de uno SQL le cambia la entrada, no las columnas', metido.includes('SELECT s.step_1, s.* FROM step_2 s JOIN data d USING (id)'), metido);
    comprobar('quitar el de antes también', componer({ ...v, pasos: [v.pasos[1]] }).includes('SELECT s.step_1, s.* FROM data s JOIN data d'));
}
{
    const viejo = JSON.stringify(TODOS[1].config);
    const a = base.replace(viejo.slice(1, -1), viejo.slice(1, -1).replace('SUM', 'MAX'));
    comprobar('si se toca el comentario y no el SQL, manda el SQL', a !== base && leer(a).doc.pasos[1].tipo === 'sql' && leer(a).doc.pasos[1].config.sql.includes('SUM'));
}

console.log('— un archivo de otra versión');
{
    // Como si una versión anterior hubiera escrito de otra manera el mismo paso.
    const original = PASOS.group_aggregate.select;
    PASOS.group_aggregate.select = (c, d) => original(c, d).replace('GROUP BY "region"', 'GROUP BY ALL');
    const viejo = componer(doc(F2025, SUMA, ORDEN));
    PASOS.group_aggregate.select = original;
    const v = leer(viejo);
    comprobar('mejorar el SQL de un paso no lo da por «tocado a mano»', viejo.includes('GROUP BY ALL') && v.aMano === 0 && v.doc.pasos[1].tipo === 'group_aggregate' && componer(v.doc) === base);
    comprobar('uno más nuevo no se adivina', leer(base.replace('"v":1', '"v":2')).ok === false);
    const raro = base.replace(/"tipo":"sort"/, '"tipo":"del_futuro"');
    comprobar('un tipo que no conoce queda como SQL', leer(raro).doc.pasos[2].tipo === 'sql');
}

console.log('— lo que no tiene nuestra forma');
{
    const marca = base.slice(base.indexOf('/* amox'));
    for (const [t, sql] of [['reescrita entera', 'SELECT region, sum(ventas)\nFROM ventas GROUP BY 1 -- fin'], ['recursiva', 'WITH RECURSIVE t(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM t WHERE n < 5) SELECT * FROM t'], ['materializada', 'WITH a AS MATERIALIZED (SELECT 1 AS x) SELECT * FROM a']]) {
        const v = leer(`-- título\n${sql}\n\n${marca}`);
        const c = v.ok ? componer(v.doc) : '';
        comprobar(`${t}: se conserva letra por letra`, v.ok && c.startsWith(`-- título\n${sql}\n\n/*`) && componer(leer(c).doc) === c && leer(c).aMano === 0, JSON.stringify(v));
        comprobar('  y se le puede poner un paso encima', componer({ ...v.doc, pasos: [TRES] }).includes(`WITH data AS (\n  ${sql}\n),`));
    }
    for (const [t, sql] of [['sin marca', 'SELECT 1'], ['dos consultas', `SELECT 1; SELECT 2\n${marca}`], ['escribe', `DROP TABLE ventas\n${marca}`], ['comilla abierta', `SELECT 'a\n${marca}`], ['pasos rotos', base.replace('"pasos":[', '"pasos":[{')]]) comprobar(`${t}: no es un análisis, y dice por qué`, leer(sql).ok === false && !!leer(sql).motivo);
    comprobar('una marca dentro de un texto no cuenta', leer("SELECT '/* amoxsql:analyst {} */'").ok === false);
}

console.log('— un paso a medias o imposible');
{
    const mal1 = (p, re) => { const f = falta(p); comprobar(`${p.tipo}: ${f}`, re.test(f || '')); };
    mal1({ tipo: 'filter', config: { conditions: [{ column: 'a', operator: '=', value: '' }] } }, /value/);
    mal1({ tipo: 'filter', config: { conditions: [{ column: 'a', operator: '<>', value: '1' }] } }, /condition/);
    mal1({ tipo: 'group_aggregate', config: { groupColumns: ['ventas'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'Ventas' }] } }, /Two columns/);
    mal1({ tipo: 'group_aggregate', config: { aggregations: [{ func: 'SUM(1)) --', column: 'a' }] } }, /calculate/);
    mal1({ tipo: 'calculate', config: { name: 'x', left: { value: '1; DROP' }, operator: '+', right: { value: 2 } } }, /two values/);
    mal1({ tipo: 'compare_periods', config: { column: 'v', dateColumn: 'f', first: 2024, second: 2024 } }, /different/);
    mal1({ tipo: 'top_per_group', config: { groupColumns: ['r'], column: 'v', count: 0 } }, /how many/);
    mal1({ tipo: 'top_per_group', config: { groupColumns: ['r'], column: 'v', count: 1, direction: '; DROP' } }, /which/);
    mal1({ tipo: 'change_from_previous', config: { column: 'v', name: 'x' } }, /order/);
    mal1({ tipo: 'share_of_total', config: { column: 'v', name: ' ' } }, /name/);
    mal1({ tipo: 'first_rows', config: { count: '3 OFFSET 1' } }, /how many/);
    mal1({ tipo: 'sql', config: { sql: 'SELECT 1) , x AS (SELECT 2' } }, /without its/);
    mal1({ tipo: 'sql', config: { sql: 'DELETE FROM ventas' } }, /only read/);
    mal1({ tipo: 'constructor', config: {} }, /Unknown/);
    let e; try { componer(doc(SUMA, { tipo: 'sort', config: {} })); } catch (x) { e = x; }
    comprobar('componer avisa de cuál es, en vez de saltárselo', e?.name === 'ErrorDePaso' && e.paso === 1);
    comprobar('la frase es una sola línea', !/\n/.test(frase({ tipo: 'drop_columns', config: { columns: ['a\nb'] } })));
}

console.log('— el léxico');
comprobar('cadenas, dólares, comentarios anidados', piezas("SELECT E'a\\'b', $x$ ' $x$, 'it''s' /* a /* b */ c */ -- fin").map(p => p.tipo).join() === 'palabra,cadena,simbolo,cadena,simbolo,cadena,comentario,comentario');
comprobar('los textos y nombres citados distinguen mayúsculas', esencia("SELECT 'A'") !== esencia("SELECT 'a'") && esencia('Select "A"') !== esencia('select "a"') && esencia('SELECT A') === esencia('select a'));

console.log('— una sola fuente del SQL');
{
    // Aquí sólo se escribe el armazón (WITH y la consulta del final) y el SELECT * del origen.
    const codigo = fs.readFileSync(new URL('../server/flujos/listaDePasos.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    const selects = codigo.match(/`SELECT[^`]*/g) || [];
    comprobar('listaDePasos no escribe el SQL de ningún paso', selects.length === 4 && selects.every(s => s.startsWith('`SELECT * FROM ')) && !/GROUP BY|WHERE|JOIN|LIMIT|PIVOT/.test(codigo), selects.join(' · '));
}

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
