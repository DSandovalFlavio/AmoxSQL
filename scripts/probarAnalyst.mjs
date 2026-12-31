/**
 * Analyst, F1, por sus rutas y con el motor: abrir un archivo, la copia de trabajo, pasar
 * páginas sin repetir ni saltar filas, un archivo que cambia o desaparece, y que las copias
 * no se vean fuera de Analyst.
 *
 *     node scripts/probarAnalyst.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amox-analyst-'));
process.env.AMOXSQL_HOME = path.join(TMP, 'home');      // ANTES de cargar nada del servidor
process.env.AMOXSQL_LLAVERO_DE_PRUEBA = '1';
fs.mkdirSync(process.env.AMOXSQL_HOME, { recursive: true });
const require = createRequire(import.meta.url);

let bien = 0, mal = 0;
const comprobar = (t, ok, d = '') => { if (ok) { bien++; console.log(`  ok   ${t}`); } else { mal++; console.log(`  MAL  ${t}${d === '' ? '' : ` → ${typeof d === 'string' ? d : JSON.stringify(d).slice(0, 400)}`}`); } };

const P = path.join(TMP, 'proyecto');
fs.mkdirSync(path.join(P, 'datos'), { recursive: true });
fs.mkdirSync(path.join(P, 'node_modules', 'x'), { recursive: true });
const REGIONES = ['Norte', 'Centro', 'Sur'];
const linea = (i) => `${i},${REGIONES[i % 3]},${i * 2}`;
const csv = (n) => `id,region,ventas\n${Array.from({ length: n }, (_, i) => linea(i)).join('\n')}\n`;
fs.writeFileSync(path.join(P, 'datos', 'ventas.csv'), csv(1204));
fs.writeFileSync(path.join(P, 'node_modules', 'x', 'no.csv'), 'a\n1\n');
fs.writeFileSync(path.join(P, 'notas.txt'), 'hola\n');
fs.writeFileSync(path.join(P, '~$ventas.xlsx'), 'x');
fs.writeFileSync(path.join(P, 'roto.xlsx'), 'esto no es un libro');
fs.writeFileSync(path.join(P, 'mal.json'), '{"a": ');

const { startServer } = require(path.join(RAIZ, 'server/index.js'));
const db = require(path.join(RAIZ, 'server/DatabaseManager.js'));
const copias = require(path.join(RAIZ, 'server/analyst/copias.js'));
const { port } = await startServer(0);
const pedir = async (metodo, q, b) => {
    const r = await fetch(`http://127.0.0.1:${port}${q}`, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) });
    return { estado: r.status, ...(await r.json().then(x => (Array.isArray(x) ? { lista: x } : x))) };
};
const post = (q, b) => pedir('POST', `/api/analyst/${q}`, b);
const O = { tipo: 'archivo', ruta: 'datos/ventas.csv' };
const paso = (tipo, config) => ({ tipo, config });

try {
    comprobar('sin proyecto no hay sesiones', (await pedir('GET', '/api/analyst/sesiones')).estado === 409);
    await pedir('POST', '/api/project/open', { path: P });

    console.log('— los procesos');
    {
        const cadena = (mas) => JSON.stringify({ name: 'Cierre', description: 'Del mes', nodes: [], edges: [], ...mas });
        fs.mkdirSync(path.join(P, 'flujos'), { recursive: true });
        fs.writeFileSync(path.join(P, 'flujos', 'cierre.sqlchain'), cadena({ vista: 'formulario' }));
        fs.writeFileSync(path.join(P, 'flujos', 'interno.sqlchain'), cadena({ name: 'Interno' }));
        fs.writeFileSync(path.join(P, 'flujos', 'roto.sqlchain'), '{');
        const ps = (await pedir('GET', '/api/analyst/procesos')).lista;
        comprobar('sólo los preparados como formulario; uno roto no estorba', ps.length === 1 && ps[0].ruta === 'flujos/cierre.sqlchain' && ps[0].nombre === 'Cierre' && ps[0].descripcion === 'Del mes', ps);
        const uno = await pedir('POST', '/api/analyst/proceso', { ruta: 'flujos/cierre.sqlchain' });
        comprobar('se lee entero', uno.definicion?.vista === 'formulario' && !!uno.version, uno);
        const malos = await Promise.all(['../fuera.sqlchain', 'flujos/no.sqlchain', 'flujos/roto.sqlchain', 'ventas.csv'].map(ruta => pedir('POST', '/api/analyst/proceso', { ruta }).then(x => x.codigo)));
        comprobar('y nada de fuera del proyecto', malos.join() === 'ruta,no_existe,danada,ruta', malos);
        fs.rmSync(path.join(P, 'flujos'), { recursive: true });
    }

    console.log('— los archivos');
    const lista = (await pedir('GET', '/api/analyst/archivos')).lista;
    comprobar('sólo los de datos', lista.map(a => a.ruta).join() === 'datos/ventas.csv,mal.json,roto.xlsx', lista);
    comprobar('con su tamaño', lista[0].bytes === fs.statSync(path.join(P, 'datos/ventas.csv')).size);
    const libro = path.join(P, 'libro.xlsx').replace(/\\/g, '/');
    await db.query('INSTALL excel; LOAD excel').catch(() => {});
    await db.query(`COPY (SELECT i AS n, 'x' || i AS t FROM range(10) r(i)) TO '${libro}' (FORMAT xlsx, HEADER true, SHEET 'Hoja A')`);
    const ab = await post('abrir', { ruta: path.join(P, 'libro.xlsx') });
    comprobar('un libro: ruta relativa y su primera hoja', ab.origen?.ruta === 'libro.xlsx' && ab.origen.excel.hoja === 'Hoja A' && ab.hojas.length === 1, ab);
    const vx = await post('ver', { origen: ab.origen, pasos: [] });
    comprobar('y se lee', vx.total === 10 && vx.columnas.join() === 'n,t' && vx.hojas[0] === 'Hoja A', vx);
    comprobar('uno que no es un libro lo dice', /not|damaged/i.test((await post('abrir', { ruta: 'roto.xlsx' })).error || ''));
    comprobar('uno que no se abre', (await post('abrir', { ruta: 'notas.md' })).estado === 404 && (await post('abrir', { ruta: 'node_modules' })).estado === 404);
    const mj = await post('ver', { origen: { tipo: 'archivo', ruta: 'mal.json' }, pasos: [] });
    comprobar('un JSON roto da un error de una línea', mj.estado === 422 && mj.error && !mj.error.includes('\n'), mj);

    console.log('— las páginas');
    const v = await post('ver', { origen: O, pasos: [], titulo: 'Ventas' });
    comprobar('la primera, con el total', v.filas.length === 50 && v.total === 1204 && v.hayMas && v.copia === 'lista' && v.filas[0].id === '0', { ...v, filas: v.filas?.length });
    comprobar('el SQL es el del archivo, no el de la copia', v.sql.includes("'datos/ventas.csv'") && !/amox_/.test(v.sql), v.sql);
    const u = await post('ver', { origen: O, pasos: [], desde: 1200 });
    comprobar('la última', u.filas.length === 4 && u.total === 1204 && !u.hayMas);
    for (const [t, pasos, n] of [
        ['ordenada con empates', [paso('sort', { sortColumns: [{ column: 'region', direction: 'DESC' }] })], 1204],
        ['quitando repetidos', [paso('deduplicate', { keyColumns: [] })], 1204],
        ['filtrada', [paso('filter', { conditions: [{ column: 'region', operator: '=', value: 'Sur' }] })], 401],
    ]) {
        const vistos = [];
        for (let d = 0; d < n; d += 50) vistos.push(...(await post('ver', { origen: O, pasos, desde: d, contar: false })).filas.map(f => f.id));
        comprobar(`${t}: ${n} filas, ninguna repetida`, vistos.length === n && new Set(vistos).size === n, `${vistos.length} / ${new Set(vistos).size}`);
    }
    const suma = [paso('group_aggregate', { groupColumns: ['region'], aggregations: [{ column: 'ventas', func: 'SUM', alias: 'ventas' }] })];
    const s = await post('ver', { origen: O, pasos: suma });
    comprobar('un resumen, con su frase', s.total === 3 && s.pasos[0].frase === 'Sum of ventas by region' && s.filas.map(f => f.region).join() === 'Centro,Norte,Sur', s);
    const am = await post('ver', { origen: O, pasos: [...suma, paso('filter', { conditions: [{ column: 'region', operator: '=' }] })] });
    comprobar('con un paso a medias se ve lo de antes', am.total === 3 && am.aMedias.paso === 1 && am.sql === null && am.pasos[1].falta, am);
    const vacia = await post('ver', { origen: O, pasos: [paso('filter', { conditions: [{ column: 'id', operator: '>', value: 99999 }] })] });
    comprobar('sin filas quedan las columnas', vacia.total === 0 && vacia.columnas.length === 3, vacia);
    const final = await post('ver', { origen: O, pasos: [{ tipo: 'sql', final: true, desde: 'data', config: { sql: 'SELECT region FROM data ORDER BY id DESC LIMIT 60' } }], desde: 50 });
    comprobar('una consulta propia al final conserva su orden', final.total === 60 && final.filas.length === 10 && final.filas[0].region === REGIONES[(1203 - 50) % 3], final);

    console.log('— el archivo cambia');
    await new Promise(r => setTimeout(r, 20));
    fs.writeFileSync(path.join(P, 'datos', 'ventas.csv'), csv(10));
    const c1 = await post('ver', { origen: O, pasos: [] });
    comprobar('se avisa y se sigue viendo lo de antes', c1.cambio === true && c1.total === 1204, { cambio: c1.cambio, total: c1.total });
    const [r1, r2] = await Promise.all([post('preparar', { origen: O, refrescar: true }), post('preparar', { origen: O, refrescar: true })]);
    const c2 = await post('ver', { origen: O, pasos: [] });
    comprobar('refrescar lo pone al día', r1.filas === 10 && r2.filas === 10 && c2.total === 10 && !c2.cambio, { r1, r2, total: c2.total });
    fs.rmSync(path.join(P, 'datos', 'ventas.csv'));
    const c3 = await post('ver', { origen: O, pasos: [] });
    comprobar('si desaparece se dice, con su código', c3.estado === 404 && c3.codigo === 'no_existe', c3);

    console.log('— un archivo grande');
    await db.query(`COPY (SELECT i AS id, 'abcdefghij' || i AS t FROM range(600000) r(i)) TO '${P.replace(/\\/g, '/')}/grande.csv' (HEADER)`);
    const G = { tipo: 'archivo', ruta: 'grande.csv' };
    const g1 = await post('ver', { origen: G, pasos: [] });
    comprobar('la primera vista sale sin esperar a la copia', g1.copia === 'pendiente' && g1.total === null && g1.hayMas && g1.filas.length === 50, { copia: g1.copia, total: g1.total });
    const g2 = await post('preparar', { origen: G });
    const g3 = await post('ver', { origen: G, pasos: [] });
    comprobar('la copia trae el total', g2.filas === 600000 && g3.total === 600000 && g3.copia === 'lista' && JSON.stringify(g3.filas) === JSON.stringify(g1.filas));

    console.log('— una tabla del proyecto');
    const tabla = path.join(P, 'tienda.duckdb');
    await pedir('POST', '/api/db/connect', { path: tabla });
    await db.query('CREATE TABLE clientes AS SELECT i AS id FROM range(70) r(i)');
    const t1 = await post('ver', { origen: { tipo: 'tabla', esquema: 'main', tabla: 'clientes' }, pasos: [] });
    comprobar('se lee donde está', t1.total === 70 && t1.copia === 'no', t1);
    const g4 = await post('ver', { origen: G, pasos: [], contar: false });
    comprobar('con otro motor, la copia se vuelve a hacer', g4.filas.length === 50, g4);
    await post('preparar', { origen: G });
    const esquemas = JSON.stringify((await pedir('GET', '/api/db/schemas')).lista);
    comprobar('las copias no salen entre las tablas', esquemas.includes('clientes') && !esquemas.includes('amox_copia'), esquemas);
    const ia = JSON.stringify(await require(path.join(RAIZ, 'server/ai/tools.js')).createTools({ dbManager: db, db }).list_tables.execute({}));
    comprobar('ni el asistente las ve', ia.includes('clientes') && !ia.includes('amox_copia'), ia);
    comprobar('ni cuentan como trabajo sin guardar', !JSON.stringify(await db.query("SELECT table_name FROM information_schema.tables WHERE table_catalog = 'memory'")).includes('amox_copia'));

    console.log('— los clics (F2)');
    fs.writeFileSync(path.join(P, 'tienda.csv'), 'fecha,region,ventas,importe,alta\n2024-05-01,Norte,10,"1,200.50",14/03/2025\n2025-01-10,Norte,30,$5,15/03/2025\n2025-02-11,Sur,20,abc,x\n2025-03-12,Centro,50,7,16/03/2025\n');
    fs.writeFileSync(path.join(P, 'metas.csv'), 'Region,meta\nNorte,40\nSur,10\nSur,15\n');
    const T = { tipo: 'archivo', ruta: 'tienda.csv' }, M = { tipo: 'archivo', ruta: 'metas.csv' };
    const en25 = paso('filter', { conditions: [{ column: 'fecha', operator: 'YEAR', value: 2025, tipo: 'fecha' }] });
    const porRegion = paso('group_aggregate', { groupColumns: ['region'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'ventas' }] });
    const mayor = paso('sort', { sortColumns: [{ column: 'ventas', direction: 'DESC', tipo: 'numero' }] });
    const metas = paso('lookup', { source: M, keys: [{ left: 'region', right: 'Region' }], columns: [{ name: 'meta', alias: 'meta' }] });
    const q1 = await post('ver', { origen: T, pasos: [en25, porRegion, mayor] });
    comprobar('tarea 1: qué región vendió más en 2025', q1.filas?.map(f => `${f.region}:${f.ventas}`).join() === 'Centro:50,Norte:30,Sur:20', q1);
    const trasUno = await post('ver', { origen: T, pasos: [en25, porRegion, mayor], hasta: 0 });
    comprobar('el resultado tras un paso, con las frases de todos', trasUno.total === 3 && trasUno.columnas.length === 5 && trasUno.pasos.length === 3 && !!trasUno.sql, trasUno);
    comprobar('y el del archivo, sin ninguno', (await post('ver', { origen: T, pasos: [en25], hasta: -1 })).total === 4);
    const falta2 = paso('calculate', { name: 'falta', operator: '-', left: { column: 'meta' }, right: { column: 'ventas' } });
    const q2 = await post('ver', { origen: T, pasos: [en25, porRegion, paso('lookup', { ...metas.config }), falta2] });
    comprobar('tarea 2: cuánto le falta a cada una', q2.filas?.some(f => f.region === 'Norte' && Number(f.falta) === 10) && q2.filas.some(f => f.region === 'Centro' && f.meta === null), q2);
    const rv = await post('revisar', { origen: T, pasos: [en25, porRegion, metas, falta2] });
    comprobar('cuántas filas deja cada paso', rv.origen === 4 && rv.pasos?.map(p => p.filas).join() === '3,3,4,4', rv);
    comprobar('combinar avisa de las que no tienen pareja y de las que se repiten', JSON.stringify(rv.pasos?.[2].aviso) === JSON.stringify({ tipo: 'parejas', sin: 1, repetidas: 1, ejemplos: ['Centro'] }), rv.pasos?.[2]);
    const roto = await post('ver', { origen: T, pasos: [en25, porRegion, paso('sort', { sortColumns: [{ column: 'importe' }] }), mayor] });
    comprobar('un paso que se quedó sin su columna lo dice, y se ve lo de antes', roto.total === 3 && roto.aMedias?.paso === 2 && roto.aMedias.roto && /“importe”/.test(roto.pasos[2].roto) && !roto.pasos[3].roto, roto);
    const sinOtro = await post('ver', { origen: T, pasos: [porRegion, paso('lookup', { ...metas.config, source: { tipo: 'archivo', ruta: 'no-esta.csv' } })] });
    comprobar('si falta el otro archivo, se dice cuál', sinOtro.total === 3 && /no-esta\.csv/.test(sinOtro.pasos?.[1].roto || ''), sinOtro);
    const cs = await post('columnas', { origen: T, pasos: [en25, porRegion] });
    comprobar('las columnas que recibe un paso', cs.columnas?.map(c => c.nombre).join() === 'region,ventas', cs);
    comprobar('con uno a medias antes, no se inventan', (await post('columnas', { origen: T, pasos: [paso('filter', {})] })).codigo === 'antes');
    const vs = await post('valores', { origen: T, pasos: [], columna: 'region' });
    comprobar('los valores de una columna, los más repetidos primero', vs.valores?.map(v => `${v.valor}:${v.n}`).join() === 'Norte:2,Centro:1,Sur:1' && vs.mas === false, vs);
    comprobar('buscando entre ellos', (await post('valores', { origen: T, pasos: [], columna: 'region', busca: "SU'" })).valores?.length === 0 && (await post('valores', { origen: T, pasos: [], columna: 'region', busca: 'SU' })).valores?.length === 1);
    comprobar('y los años de una fecha', (await post('valores', { origen: T, pasos: [], columna: 'fecha', anios: true })).valores?.map(v => Number(v.valor)).join() === '2025,2024');
    const conv = [paso('convert', { column: 'importe', to: 'number' }), paso('convert', { column: 'alta', to: 'date', format: 'dmy' })];
    const vc = await post('ver', { origen: T, pasos: conv });
    comprobar('texto a número y a fecha', vc.tipos?.importe === 'DOUBLE' && vc.tipos.alta === 'DATE' && Number(vc.filas[0].importe) === 1200.5 && vc.filas[0].alta === '2025-03-14', vc);
    const rc = await post('revisar', { origen: T, pasos: conv });
    comprobar('y dice las que no se entendieron', rc.pasos?.[0].aviso?.n === 1 && rc.pasos[0].aviso.ejemplos[0] === 'abc' && rc.pasos[1].aviso?.ejemplos[0] === 'x', rc);
    fs.writeFileSync(path.join(P, 'muchos.csv'), csv(1204));
    const pv = await post('ver', { origen: { tipo: 'archivo', ruta: 'muchos.csv' }, pasos: [paso('pivot', { groupColumn: 'region', pivotColumn: 'id', valueColumn: 'id', aggFunc: 'COUNT' })] });
    comprobar('un pivote de mil columnas no se corre', /different values/.test(pv.pasos?.[0].roto || '') && pv.total > 1000 && pv.columnas.length === 3, { total: pv.total, c: pv.columnas, m: pv.aMedias });
    const pb = await post('ver', { origen: T, pasos: [paso('pivot', { groupColumn: 'fecha', pivotColumn: 'region', valueColumn: 'ventas', aggFunc: 'SUM' })] });
    comprobar('uno normal, sí', pb.columnas?.includes('Norte') && pb.total === 4, pb);
    const rp = await post('revisar', { origen: T, pasos: [paso('pivot', { groupColumn: 'region', pivotColumn: 'region', valueColumn: 'ventas' }), paso('first_rows', { count: 2 })] });
    comprobar('y se cuenta', rp.pasos?.map(p => p.filas).join() === '3,2', rp);
    const ps = await post('ver', { origen: T, pasos: [en25, { ...paso('sql', { sql: 'SELECT region FROM previous_step WHERE ventas > 25' }), desde: 'previous_step' }] });
    comprobar('un paso en SQL lee del de antes', ps.total === 2 && /FROM step_1/.test(ps.sql), ps);

    console.log('— las sesiones');
    const id = 'sesion-uno';
    const sesion = { titulo: 'Ventas de 2025', activa: 'resp-02', respuestas: [{ id: 'resp-01', titulo: 'Todo', origen: O, pasos: [] }, { id: 'resp-02', titulo: 'Por región', origen: O, pasos: [...suma, paso('filter', {})], vista: 'table' }] };
    comprobar('se guarda', (await pedir('PUT', `/api/analyst/sesiones/${id}`, sesion)).id === id);
    const l = await pedir('GET', `/api/analyst/sesiones/${id}`);
    comprobar('y vuelve igual, paso a medias incluido', l.titulo === sesion.titulo && l.activa === 'resp-02' && JSON.stringify(l.respuestas) === JSON.stringify(sesion.respuestas), l);
    comprobar('sale en la lista', (await pedir('GET', '/api/analyst/sesiones')).lista[0]?.respuestas === 2);

    console.log('— otro proyecto');
    const Q = path.join(TMP, 'otro'); fs.mkdirSync(Q);
    await pedir('POST', '/api/project/open', { path: Q });
    await new Promise(r => setTimeout(r, 200));
    const quedan = await db.query(`SELECT count(*) AS n FROM duckdb_tables() WHERE database_name = '${copias.CATALOGO}'`);
    comprobar('las copias del anterior se sueltan', Number(quedan[0].n) === 0, quedan);
    comprobar('y no se ven sus sesiones', (await pedir('GET', '/api/analyst/sesiones')).lista.length === 0);
} catch (e) { mal++; console.log('  MAL  la prueba se cayó →', e); }

console.log(`\n${bien} bien, ${mal} mal`);
process.chdir(RAIZ);
setTimeout(() => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* lo retiene el motor */ } process.exit(mal ? 1 : 0); }, 300);
