/**
 * Analyst, F3: llevarse la sesión. El notebook que se exporta corre de arriba abajo, por las
 * mismas rutas que usa el notebook, y da los mismos números que la pantalla; el `.sql` vuelve
 * a abrirse como pasos; lo que se escribe no pisa nada.
 *
 *     node scripts/probarAnalystExportar.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amox-analyst-exp-'));
process.env.AMOXSQL_HOME = path.join(TMP, 'home');      // ANTES de cargar nada del servidor
process.env.AMOXSQL_LLAVERO_DE_PRUEBA = '1';
fs.mkdirSync(process.env.AMOXSQL_HOME, { recursive: true });
const require = createRequire(import.meta.url);
const { leerCuaderno } = await import('../client/src/utils/cuadernoFile.js');
const { analizarCelda } = await import('../client/src/utils/celdaSql.js');
const { componerCelda } = await import('../client/src/utils/vistaDeCelda.js');
const { aNotebook, aSql } = await import('../client/src/components/analyst/exportar.js');
const { aplanar } = await import('../client/src/components/analyst/modelo.js');

let bien = 0, mal = 0;
const comprobar = (t, ok, d = '') => { if (ok) { bien++; console.log(`  ok   ${t}`); } else { mal++; console.log(`  MAL  ${t}${d === '' ? '' : ` → ${typeof d === 'string' ? d : JSON.stringify(d).slice(0, 700)}`}`); } };

const P = path.join(TMP, 'proyecto');
fs.mkdirSync(path.join(P, 'datos'), { recursive: true });
const REGIONES = ['Norte', 'Centro', 'Sur', "O'Higgins"];
fs.writeFileSync(path.join(P, 'datos', 'ventas 2025.csv'), `fecha,region,canal,ventas\n${Array.from({ length: 3000 }, (_, i) => `202${4 + (i % 2)}-0${1 + (i % 9)}-15,${REGIONES[(i * 7) % 4]},${i % 3 ? 'web' : 'tienda'},${(i * 37) % 501}.${i % 100}`).join('\n')}\n`);
fs.writeFileSync(path.join(P, 'metas.csv'), "Region,meta\nNorte,40000\nCentro,90000\nSur,50000\nO'Higgins,1000\n");

const { startServer } = require(path.join(RAIZ, 'server/index.js'));
const db = require(path.join(RAIZ, 'server/DatabaseManager.js'));
const { port } = await startServer(0);
const pedir = async (metodo, q, b) => { const r = await fetch(`http://127.0.0.1:${port}${q}`, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) }); return { estado: r.status, ...(await r.json()) }; };
const post = (q, b) => pedir('POST', `/api/analyst/${q}`, b);
const paso = (tipo, config) => ({ tipo, config });

try {
    await pedir('POST', '/api/project/open', { path: P });
    await pedir('POST', '/api/db/connect', { path: path.join(P, 'tienda.duckdb') });
    await db.query("CREATE TABLE pedidos AS SELECT i AS id, 'c' || (i % 5) AS cliente, i * 2 AS importe FROM range(100) r(i)");

    const O = { tipo: 'archivo', ruta: 'datos/ventas 2025.csv' };
    const en25 = paso('filter', { conditions: [{ column: 'fecha', operator: 'YEAR', value: 2025, tipo: 'fecha' }] });
    const porRegion = paso('group_aggregate', { groupColumns: ['region'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'ventas' }] });
    const mayor = paso('sort', { sortColumns: [{ column: 'ventas', direction: 'DESC', tipo: 'numero' }] });
    const respuestas = [
        { id: 'a', titulo: '¿Qué región vendió más en 2025?', origen: O, pasos: [en25, porRegion, mayor], vista: 'chart' },
        { id: 'b', titulo: 'Cuánto falta para la meta', origen: { tipo: 'respuesta', id: 'a' }, pasos: [
            paso('lookup', { source: { tipo: 'archivo', ruta: 'metas.csv' }, keys: [{ left: 'region', right: 'Region' }], columns: [{ name: 'meta', alias: 'meta' }] }),
            paso('calculate', { name: 'falta', left: { column: 'meta' }, operator: '-', right: { column: 'ventas' } })] },
        // Las tres primeras de algo que ordenó OTRA respuesta: sin su orden serían tres cualesquiera.
        { id: 'c', titulo: 'Las 3 primeras', origen: { tipo: 'respuesta', id: 'b' }, pasos: [paso('first_rows', { count: 3 })] },
        { id: 'd', titulo: 'Por canal, a lo ancho', origen: O, pasos: [paso('pivot', { groupColumn: 'region', pivotColumn: 'canal', valueColumn: 'ventas', aggFunc: 'SUM' })] },
        { id: 'e', titulo: 'Sólo las que pasan', origen: { tipo: 'respuesta', id: 'd' }, pasos: [paso('filter', { conditions: [{ column: 'web', operator: '>', value: '1000', tipo: 'numero' }] })] },
        { id: 'f', titulo: 'pedidos', origen: { tipo: 'tabla', esquema: 'main', tabla: 'pedidos' }, pasos: [paso('group_aggregate', { groupColumns: ['cliente'], aggregations: [{ func: 'SUM', column: 'importe', alias: 'importe' }] })] },
        { id: 'g', titulo: 'data', origen: O, pasos: [] },
        { id: 'h', titulo: 'A medias', origen: O, pasos: [paso('sort', { sortColumns: [{ column: '' }] })] },
    ];
    const planas = Object.fromEntries(respuestas.map(r => [r.id, aplanar({ respuestas }, r)]));
    const paraServidor = respuestas.map(r => ({ id: r.id, titulo: r.titulo, origen: planas[r.id].origen, pasos: planas[r.id].pasos, de: planas[r.id].de?.id ?? null }));
    const preparar = (ids, titulo = 'Ventas: ¿cómo vamos?') => post('exportar', { titulo, respuestas: paraServidor, ids });
    const orden = (r) => r.columnas.map(c => r.filas.map(f => f[c]));

    /** Corre un cuaderno como lo hace su pantalla, celda a celda. */
    const correr = async (texto) => {
        const { celdas } = leerCuaderno(texto);
        const salidas = [];
        for (const c of celdas.filter(x => x.tipo === 'sql')) {
            const p = componerCelda({ sql: c.contenido, analisis: analizarCelda(c.contenido), nombre: c.nombre, materializar: c.materializada });
            const r = await pedir('POST', '/api/cuaderno/celda', { ...p, limit: 1000 });
            salidas.push({ nombre: c.nombre, deja: p.deja, error: r.error || r.details || (r.tapado ? `tapa a ${r.tapado.nombre}` : null), filas: r.data });
        }
        return salidas;
    };

    for (const [que, ids] of [['toda la sesión', ['a', 'b', 'c', 'd', 'e', 'f', 'g']], ['sin las de en medio', ['a', 'c', 'e']], ['desordenadas', ['c', 'b']]]) {
        console.log(`— el notebook: ${que}`);
        const x = await preparar(ids);
        comprobar('las elegidas', x.respuestas?.length === ids.length, x);
        const { texto } = aNotebook({ titulo: 'Ventas', respuestas: x.respuestas.map(y => ({ ...y, origen: planas[y.id].origen })) });
        const salidas = await correr(texto);
        for (const [i, y] of x.respuestas.entries()) {
            const s = salidas[i];
            const v = await post('ver', { ...planas[y.id], cuantas: 500 });
            const suyas = (s?.filas || []).slice(0, 500);
            comprobar(`«${y.titulo}» corre y da lo mismo`, !s.error && s.deja !== 'nada' && suyas.length === v.filas.length && JSON.stringify(orden({ columnas: v.columnas, filas: suyas })) === JSON.stringify(orden(v)), { ...s, filas: s?.filas?.slice(0, 3), ver: v.filas?.slice(0, 3) });
        }
    }
    const x = await preparar(['a', 'b', 'c', 'd', 'f', 'g', 'h']);
    const de = Object.fromEntries(x.respuestas.map(y => [y.id, y]));
    comprobar('la que continúa lee de la celda de la otra', de.b.lee === de.a.nombre && de.b.celda.includes(`FROM "${de.a.nombre}"`) && !de.b.celda.includes('ventas 2025.csv') && de.b.frases.length === 2 && de.b.todas.length === 5, de.b);
    comprobar('sin ella, lleva todos sus pasos', (await preparar(['b'])).respuestas[0].celda.includes('ventas 2025.csv'));
    comprobar('un pivote pide tabla; lo demás, no', de.d.materializada && !de.a.materializada);
    comprobar('un nombre que no tapa una tabla ni un bloque', de.f.nombre === 'pedidos_2' && de.g.nombre === 'data_2' && de.a.nombre === 'que_region_vendio_mas_en_2025', x.respuestas.map(y => y.nombre));
    comprobar('una a medias no lleva SQL y lo dice', de.h.falta && !de.h.celda, de.h);
    comprobar('las rutas van relativas al proyecto', !de.a.celda.includes(TMP) && de.a.celda.includes("'datos/ventas 2025.csv'"), de.a.celda);

    console.log('— los archivos');
    comprobar('un nombre que vale para un archivo', x.base === 'Ventas ¿cómo vamos', x.base);
    const unSql = aSql({ base: x.base, respuestas: [de.b] });
    const g = await post('exportar/guardar', { archivos: unSql });
    comprobar('se escribe en el proyecto', g.rutas?.[0] === `${x.base}.sql` && fs.existsSync(path.join(P, g.rutas[0])), g);
    const nombre = async (formato) => (await post('exportar', { titulo: 'Ventas: ¿cómo vamos?', respuestas: paraServidor, ids: ['a'], formato })).base;
    comprobar('el siguiente .sql tiene otro nombre; los demás formatos, el suyo', await nombre('sql') === `${x.base} 2` && await nombre('notebook') === x.base && await nombre('word') === x.base);
    fs.mkdirSync(path.join(P, 'charts')); fs.writeFileSync(path.join(P, 'charts/ventas_como_vamos_1.amoxvis'), '{}');
    comprobar('un informe no pisa los gráficos de otro', await nombre('deck') === `${x.base} 2`);
    fs.writeFileSync(path.join(P, 'nb.sqlnb.state.json'), '{}');
    comprobar('el estado de un notebook no sale como datos', !JSON.stringify(await pedir('GET', '/api/analyst/archivos')).includes('state.json'));
    const pisa = await post('exportar/guardar', { archivos: [{ ruta: 'charts/nuevo_1.amoxvis', texto: '{}' }, ...unSql] });
    comprobar('nunca pisa uno, y no deja la mitad', pisa.estado === 422 && !fs.existsSync(path.join(P, 'charts/nuevo_1.amoxvis')), pisa);
    for (const ruta of ['../fuera.sql', path.join(TMP, 'x.sql'), 'malo.exe', '']) comprobar(`no se escribe «${ruta.replace(TMP, '…')}»`, (await post('exportar/guardar', { archivos: [{ ruta, texto: 'x' }] })).estado === 400);
    comprobar('fuera no quedó nada', !fs.existsSync(path.join(TMP, 'fuera.sql')) && !fs.existsSync(path.join(TMP, 'x.sql')));
    const varios = aSql({ base: 'V', respuestas: [de.a, { ...de.b, titulo: de.a.titulo }] }).map(a => a.ruta);
    comprobar('varios .sql, en su carpeta y sin repetir nombre', varios.join() === 'V/¿Qué región vendió más en 2025.sql,V/¿Qué región vendió más en 2025 2.sql', varios);

    console.log('— abrir en Analyst');
    const vuelta = await post('abrir-sql', { ruta: g.rutas[0] });
    comprobar('su .sql vuelve como pasos', vuelta.titulo === de.b.titulo && vuelta.pasos?.length === 5 && vuelta.pasos.every(p => p.tipo !== 'sql') && vuelta.origen.ruta === O.ruta, vuelta);
    const antes = await post('ver', planas.b), despues = await post('ver', { origen: vuelta.origen, pasos: vuelta.pasos });
    comprobar('y da lo mismo', JSON.stringify(antes.filas) === JSON.stringify(despues.filas));
    const suelta = await post('abrir-sql', { sql: "-- las grandes\nSELECT cliente, sum(importe) AS total FROM pedidos GROUP BY ALL; -- fin" });
    comprobar('cualquier consulta sirve de partida', suelta.origen?.entera && !suelta.pasos.length, suelta);
    const encima = await post('ver', { origen: suelta.origen, pasos: [paso('sort', { sortColumns: [{ column: 'total', direction: 'DESC' }] })] });
    comprobar('y se le ponen pasos encima', encima.filas?.length === 5 && Number(encima.filas[0].total) >= Number(encima.filas[4].total), encima);
    comprobar('dos consultas, no', (await post('abrir-sql', { sql: 'SELECT 1; SELECT 2' })).estado === 422);
    comprobar('algo que escribe, tampoco', (await post('abrir-sql', { sql: 'DROP TABLE pedidos' })).estado === 422);

    console.log('— la sesión');
    const id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    await pedir('PUT', `/api/analyst/sesiones/${id}`, { titulo: 'x', respuestas: [{ id: 'r-11111', titulo: 'r', origen: O, pasos: [], vista: 'chart', grafico: { chartType: 'line' } }] });
    comprobar('guarda el gráfico elegido', (await pedir('GET', `/api/analyst/sesiones/${id}`)).respuestas?.[0]?.grafico?.chartType === 'line');
} catch (e) { mal++; console.error(e); }

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
