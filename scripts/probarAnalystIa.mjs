/**
 * La IA de Analyst (F5) por sus rutas y con el motor, y un modelo de mentira: qué se le enseña
 * con cada nivel, qué se acepta de lo que contesta y qué no. No gasta nada.
 *
 *     node scripts/probarAnalystIa.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amox-analyst-ia-'));
process.env.AMOXSQL_HOME = path.join(TMP, 'home');      // ANTES de cargar nada del servidor
process.env.AMOXSQL_LLAVERO_DE_PRUEBA = '1';
fs.mkdirSync(process.env.AMOXSQL_HOME, { recursive: true });
const require = createRequire(import.meta.url);

let bien = 0, mal = 0;
const comprobar = (t, ok, d = '') => { if (ok) { bien++; console.log(`  ok   ${t}`); } else { mal++; console.log(`  MAL  ${t}${d === '' ? '' : ` → ${typeof d === 'string' ? d : JSON.stringify(d).slice(0, 600)}`}`); } };

const P = path.join(TMP, 'proyecto');
fs.mkdirSync(P, { recursive: true });
fs.writeFileSync(path.join(P, 'ventas.csv'), `Region,fecha,ventas,codigo\n${Array.from({ length: 60 }, (_, i) => `${['Norte', 'Centro', 'Sur'][i % 3]},2025-0${(i % 6) + 1}-10,${(i + 1) * 7},00${i}`).join('\n')}\nMARCAFINAL,2025-06-10,1,x\n`);
fs.writeFileSync(path.join(P, 'metas.csv'), 'region,meta\nNorte,5000\nCentro,4000\nSur,3000\n');
fs.writeFileSync(path.join(P, 'secreto.csv'), 'clave\nNOSEDEBEVER\n');

const { startServer } = require(path.join(RAIZ, 'server/index.js'));
const ai = require(path.join(RAIZ, 'server/AiManager.js'));
const politica = require(path.join(RAIZ, 'server/ai/politica.js'));
const { port } = await startServer(0);
const pedir = async (metodo, q, b, signal) => {
    const r = await fetch(`http://127.0.0.1:${port}${q}`, { method: metodo, signal, headers: { 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) });
    return { estado: r.status, ...(await r.json()) };
};

// El modelo de mentira: apunta lo que le llega y contesta lo que toque.
let respuestas = [], vistos = [], alLlamar = null;
ai._crearModelo = (_p, modelId) => ({
    specificationVersion: 'v3', provider: 'mentira', modelId, supportedUrls: {},
    doGenerate: async ({ prompt, abortSignal }) => {
        vistos.push(prompt.map(m => (typeof m.content === 'string' ? m.content : m.content.map(x => x.text).join(''))).join('\n§\n'));
        if (alLlamar) await alLlamar(abortSignal);
        const r = respuestas.shift();
        if (r instanceof Error) throw r;
        return { content: [{ type: 'text', text: typeof r === 'string' ? r : JSON.stringify(r) }], finishReason: { unified: 'stop', raw: 'stop' }, usage: { inputTokens: { total: 100 }, outputTokens: { total: 20 } }, warnings: [] };
    },
});
const V = { tipo: 'archivo', ruta: 'ventas.csv' };
const M = { tipo: 'archivo', ruta: 'metas.csv' };
const paso = (tipo, config) => ({ tipo, config });
const pasos = (steps, mas = {}) => ({ kind: 'steps', title: 'T', note: 'N', target: 'this', view: 'table', source: 'ventas.csv', steps, ...mas });
const s = (type, config) => ({ type, config });
const TOTAL = s('group_aggregate', { groupColumns: ['Region'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'total' }] });
const MIO = paso('group_aggregate', { groupColumns: ['Region'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'total' }] });
/** Pregunta con estas contestaciones preparadas. `prompt`: lo que vio en la última. */
async function preguntar(contesta, cuerpo = {}) {
    respuestas = [].concat(contesta); vistos = [];
    const r = await pedir('POST', '/api/analyst/preguntar', { pregunta: 'ventas por región', origen: V, pasos: [], titulo: 'ventas', ...cuerpo });
    return { ...r, llamadas: vistos.length, prompt: vistos.at(-1) || '' };
}

try {
    await pedir('POST', '/api/project/open', { path: P });
    console.log('— la primera vez');
    let c = await pedir('GET', '/api/analyst/ia');
    comprobar('nadie ha dicho nada, y lo de serie son 5 filas', c.estado === null && c.ve === 'muestras' && c.tope === 'filas', c);
    comprobar('sin configurar no se llama a nadie', await preguntar([pasos([TOTAL])]).then(r => r.codigo === 'sin_ia' && !r.llamadas));
    const antes = ai.getConfig().provider;
    c = await pedir('PUT', '/api/analyst/ia', { estado: 'si', proveedor: 'anthropic', modelo: 'mentira-1', ve: 'muestras' });
    comprobar('se guarda, sin cambiar el asistente de Studio', c.estado === 'si' && c.modelo === 'mentira-1' && ai.getConfig().provider === antes, c);
    comprobar('un valor raro no entra', await pedir('PUT', '/api/analyst/ia', { ve: 'todo', proveedor: 'x' }).then(x => x.ve === 'muestras' && x.proveedor === 'anthropic'));

    console.log('— lo que ve');
    let r = await preguntar([pasos([TOTAL])], { pasos: [MIO] });
    comprobar('columnas, tipos y 5 filas; ni la última ni el resultado', /Region \(VARCHAR\)/.test(r.prompt) && (r.prompt.match(/"fecha":/g) || []).length === 5 && !/MARCAFINAL|Current result/.test(r.prompt), r.prompt);
    comprobar('de los otros archivos, sólo el nombre', /metas\.csv/.test(r.prompt) && !/NOSEDEBEVER|5000/.test(r.prompt));
    comprobar('y se dice qué salió', r.enviado?.nivel === 'muestras' && r.enviado.proveedor === 'anthropic' && r.enviado.archivos.join() === 'ventas.csv', r);
    await pedir('PUT', '/api/analyst/ia', { ve: 'esquema' });
    r = await preguntar([pasos([TOTAL])], { charla: [{ pregunta: 'antes', titulo: 'TITULO', texto: 'CIFRA 123' }] });
    comprobar('sólo nombres: ni una fila', !/Sample rows:|Norte/.test(r.prompt) && /ventas \(/.test(r.prompt));
    comprobar('de lo hablado, el título y no lo que se contestó', /TITULO/.test(r.prompt) && !/CIFRA/.test(r.prompt));
    await pedir('PUT', '/api/analyst/ia', { ve: 'filas' });
    r = await preguntar([{ kind: 'answer', text: 'Sur es la mayor.' }], { pasos: [MIO] });
    comprobar('todos los resultados: ve lo que hay en pantalla y puede contestar', /Current result \(all its rows\)/.test(r.prompt) && /MARCAFINAL/.test(r.prompt) && r.tipo === 'respuesta' && r.texto === 'Sur es la mayor.', r);
    politica.fijar({ proveedores: 'nube', datos: 'esquema' }, { nombre: 'Acme' });
    r = await preguntar([pasos([TOTAL])], { pasos: [MIO] });
    comprobar('la política del workspace manda sobre lo elegido', !/Sample rows:|MARCAFINAL|Norte/.test(r.prompt) && r.enviado.nivel === 'esquema');
    comprobar('y la pantalla lo sabe', await pedir('GET', '/api/analyst/ia').then(x => x.tope === 'esquema' && x.nivel === 'esquema' && x.ve === 'filas' && x.workspace === 'Acme'));
    politica.fijar({ proveedores: 'local', datos: 'filas' }, { nombre: 'Acme' });
    r = await preguntar([pasos([TOTAL])]);
    comprobar('sólo local: a la nube no sale nada', !r.llamadas && /only allows local/.test(r.error), r);
    politica.fijar(null);
    await pedir('PUT', '/api/analyst/ia', { ve: 'muestras' });

    console.log('— lo que propone');
    r = await preguntar([pasos([s('filter', { conditions: [{ column: 'REGION', operator: '=', value: 'Norte' }, { column: 'ventas', operator: '>', value: 100 }] }), TOTAL, s('sort', { sortColumns: [{ column: 'TOTAL', direction: 'DESC' }] })], { view: 'chart' })]);
    comprobar('los pasos, terminados como los de un clic', r.tipo === 'pasos' && r.pasos[0].config.conditions[0].column === 'Region' && r.pasos[0].config.conditions[0].tipo === 'texto' && r.pasos[0].config.conditions[1].tipo === 'numero' && r.pasos[2].config.sortColumns[0].column === 'total', r);
    comprobar('en esta respuesta, como gráfico', r.destino === 'esta' && r.vista === 'chart' && r.nota === 'N');
    const conBloque = { ...MIO, bloque: 'por_region' };
    r = await preguntar([pasos([TOTAL, s('first_rows', { count: 2 })])], { pasos: [conBloque] });
    comprobar('un paso que ya estaba se queda como era', r.pasos?.[0].bloque === 'por_region' && r.pasos.length === 2, r);
    comprobar('otra pregunta va aparte', await preguntar([pasos([TOTAL], { target: 'new' })], { pasos: [MIO] }).then(x => x.destino === 'nueva'));
    comprobar('pero la primera llena la respuesta abierta', await preguntar([pasos([TOTAL], { target: 'new' })]).then(x => x.destino === 'esta'));
    comprobar('lo que no se entiende se dice sin tecnicismos', await preguntar(['hola', 'hola']).then(x => x.codigo === 'no_sirve' && !/JSON/.test(x.error)));
    r = await preguntar([pasos([TOTAL, s('lookup', { source: 'metas.csv', keys: [{ left: 'region', right: 'region' }], columns: ['meta'] })])], { origenes: [M] });
    comprobar('combina con un archivo que se le dejó ver', r.pasos?.[1].config.source.ruta === 'metas.csv' && r.pasos[1].config.keys[0].left === 'Region', r);
    comprobar('y se puede correr', await pedir('POST', '/api/analyst/ver', { origen: r.origen, pasos: r.pasos }).then(x => x.total === 4 && !x.aMedias));
    r = await preguntar([{ kind: 'files', files: ['metas.csv', '../otro.csv'], reason: 'Las metas' }]);
    comprobar('si le falta un archivo lo pide, sin leerlo', r.tipo === 'faltan' && r.archivos.join() === 'metas.csv' && r.llamadas === 1, r);
    comprobar('si los datos no lo dicen, lo dice', await preguntar([{ kind: 'cannot', reason: 'No hay costos' }]).then(x => x.tipo === 'no' && x.motivo === 'No hay costos'));

    console.log('— lo que no se acepta');
    r = await preguntar([pasos([s('filter', { conditions: [{ column: 'pais', operator: '=', value: 'x' }] })]), pasos([TOTAL])]);
    comprobar('una columna que no existe: se le dice y lo corrige', r.tipo === 'pasos' && r.llamadas === 2 && /no column “pais”/.test(r.prompt) && r.uso.llamadas === 2, r);
    r = await preguntar(['no es json', 'tampoco']);
    comprobar('a la segunda se deja, y se explica', r.estado === 422 && r.codigo === 'no_sirve' && r.llamadas === 2, r);
    const enSql = async (sql) => (await preguntar([pasos([s('sql', { sql })]), { kind: 'cannot', reason: 'fin' }]));
    comprobar('un paso SQL que lee el de antes, sí', await enSql('WITH a AS (SELECT * FROM previous_step) SELECT "Region", max(ventas) AS m FROM a GROUP BY 1').then(x => x.tipo === 'pasos' && x.pasos[0].desde === 'previous_step'));
    const ruta = path.join(P, 'secreto.csv').replace(/\\/g, '/');
    for (const [t, sql] of [
        ['un archivo', `SELECT * FROM '${ruta}'`], ['read_text', `SELECT content FROM read_text('${ruta}')`], ['uno metido en una subconsulta', `SELECT *, (SELECT max(clave) FROM read_csv('${ruta}')) AS k FROM previous_step`],
        ['uno con un WITH que se llama igual', `SELECT * FROM "${ruta}", (WITH "${ruta}" AS (SELECT 1) SELECT * FROM "${ruta}")`], ['otra tabla', 'SELECT * FROM information_schema.tables'], ['las funciones del catálogo', 'SELECT * FROM duckdb_secrets()'],
        ['la red', "SELECT * FROM read_csv('https://example.com/a.csv')"], ['un ajuste de la sesión', "SELECT current_setting('home_directory') AS x FROM previous_step"], ['algo que no es leer', 'DROP TABLE x'],
    ]) comprobar(`un paso SQL no puede leer ${t}`, await enSql(sql).then(x => x.tipo === 'no' && x.llamadas === 2 && !/NOSEDEBEVER/.test(x.prompt)));
    comprobar('ni combinar con un archivo que no se le enseñó', await preguntar([pasos([s('lookup', { source: 'secreto.csv', keys: [{ left: 'Region', right: 'clave' }], columns: ['clave'] })]), { kind: 'cannot', reason: 'x' }]).then(x => /no table “secreto.csv”/.test(x.prompt)));
    comprobar('ni pisar una columna', await preguntar([pasos([s('calculate', { name: 'VENTAS', left: { column: 'ventas' }, operator: '*', right: { value: 2 } })]), { kind: 'cannot', reason: 'x' }]).then(x => /already a column/.test(x.prompt)));
    comprobar('ni un número con comas', await preguntar([pasos([s('filter', { conditions: [{ column: 'ventas', operator: '>', value: '1,000' }] })]), { kind: 'cannot', reason: 'x' }]).then(x => /without commas/.test(x.prompt)));

    console.log('— cuando falla');
    r = await preguntar([Object.assign(new Error('Your quota per day is over'), { statusCode: 429, isRetryable: false })]);
    comprobar('sin cuota, dicho en palabras', r.codigo === 'proveedor' && /no quota/.test(r.error), r);
    comprobar('un archivo que ya no está', await preguntar([pasos([TOTAL])], { origen: { tipo: 'archivo', ruta: 'nada.csv' } }).then(x => x.codigo === 'no_existe' && !x.llamadas));
    comprobar('sin pregunta, nada', await preguntar([], { pregunta: '  ' }).then(x => x.codigo === 'pregunta'));
    let cortada = false;
    const corte = new AbortController();
    alLlamar = (signal) => new Promise((_, no) => { signal.addEventListener('abort', () => { cortada = true; no(new Error('abort')); }); setTimeout(() => corte.abort(), 20); });
    await pedir('POST', '/api/analyst/preguntar', { pregunta: 'x', origen: V, pasos: [] }, corte.signal).catch(() => {});
    await new Promise(ok => setTimeout(ok, 150));
    alLlamar = null;
    comprobar('si la persona lo para, el modelo también', cortada);

    console.log('— Deep Dive (F6)');
    const plan = (mas = {}) => ({ kind: 'plan', text: 'Hay que mirar varias cosas.', questions: ['Uno', 'Dos', ' Dos ', '', 'Tres', 'Cuatro', 'Cinco', 'Seis'], files: ['metas.csv', 'inventado.csv'], ...mas });
    r = await preguntar([plan()], { pregunta: '¿por qué bajó?' });
    comprobar('un porqué se contesta con un plan: sin repetir, 5 puntos como mucho, y sólo archivos que hay', r.tipo === 'plan' && r.puntos.join() === 'Uno,Dos,Tres,Cuatro,Cinco' && r.archivos.join() === 'metas.csv' && r.llamadas === 1, r);
    r = await preguntar([pasos([TOTAL]), plan()], { profundo: true });
    comprobar('si la persona lo pide, tiene que ser un plan', r.tipo === 'plan' && r.llamadas === 2 && /wants a Deep Dive/.test(r.prompt), r);
    const H = { id: 'h1', titulo: 'PRIMERO', origen: V, pasos: [MIO] };
    const punto = (mas = {}) => ({ pregunta: 'Dos', inmersion: { pregunta: '¿por qué bajó?', puntos: ['Uno', 'Dos'], hallazgos: [H] }, ...mas });
    r = await preguntar([pasos([TOTAL])], punto());
    comprobar('un punto sabe del resto por el título, no por sus filas', r.tipo === 'pasos' && /PRIMERO/.test(r.prompt) && /1\. Uno 2\. Dos/.test(r.prompt) && !/MARCAFINAL/.test(r.prompt) && r.enviado.nivel === 'muestras', r.prompt);
    r = await preguntar([pasos([TOTAL])], punto({ resultados: true }));
    comprobar('con permiso para ese Deep Dive, sí', /Finding 1: PRIMERO \(all its rows\)/.test(r.prompt) && /MARCAFINAL/.test(r.prompt) && r.enviado.nivel === 'filas');
    comprobar('y lo elegido no cambia', await pedir('GET', '/api/analyst/ia').then(x => x.ve === 'muestras'));
    comprobar('un punto no se contesta con otro plan ni con un texto', await preguntar([plan(), { kind: 'answer', text: 'x' }], punto()).then(x => x.codigo === 'no_sirve' && x.llamadas === 2 && !/kind/.test(x.error)));
    const visto = await pedir('POST', '/api/analyst/ver', { origen: V, pasos: [MIO], cuantas: 500 });
    const cifra = visto.filas.find(f => f.Region === 'Sur').total;
    const informe = (answer, finding = `Sur vendió ${cifra}.`, missing = '') => ({ kind: 'report', answer, findings: [finding], missing });
    const explicar = async (contesta, cuerpo = {}) => { respuestas = [].concat(contesta); vistos = []; return { ...await pedir('POST', '/api/analyst/explicar', { pregunta: '¿por qué bajó?', hallazgos: [H], ...cuerpo }), llamadas: vistos.length, prompt: vistos.at(-1) || '' }; };
    comprobar('sin permiso no se explica: ni se llama', await explicar([informe('x')]).then(x => x.codigo === 'sin_permiso' && !x.llamadas));
    r = await explicar([informe('Sur va primero.')], { resultados: true });
    comprobar('con él, una frase por hallazgo y con qué resultado se escribió', r.texto === 'Sur va primero.' && r.hallazgos[0].id === 'h1' && r.hallazgos[0].huella === visto.huella && !!visto.huella && !r.sinComprobar.length && r.enviado.nivel === 'filas', r);
    r = await explicar([informe('Bajó un 37 %.'), informe('Sur va primero.')], { resultados: true });
    comprobar('una cifra que no está en las tablas se le devuelve', r.llamadas === 2 && /not in the tables.*37 %/.test(r.prompt) && r.texto === 'Sur va primero.' && !r.sinComprobar.length, r);
    comprobar('y si insiste, se avisa', await explicar([informe('Bajó un 37 %.'), informe('Bajó un 41 %.')], { resultados: true }).then(x => x.sinComprobar.join() === '41 %'));
    politica.fijar({ proveedores: 'nube', datos: 'muestras' }, { nombre: 'Acme' });
    comprobar('el permiso no pasa por encima del workspace', await explicar([informe('x')], { resultados: true }).then(x => x.codigo === 'sin_permiso' && !x.llamadas) && await preguntar([pasos([TOTAL])], punto({ resultados: true })).then(x => !/MARCAFINAL/.test(x.prompt)));
    politica.fijar(null);
    const otra = await pedir('POST', '/api/analyst/ver', { origen: V, pasos: [MIO], cuantas: 50 });
    const menos = await pedir('POST', '/api/analyst/ver', { origen: V, pasos: [paso('filter', { conditions: [{ column: 'ventas', operator: '>', value: 20, tipo: 'numero' }], connector: 'AND' }), MIO] });
    comprobar('la huella: igual si nada cambió, otra si cambian las filas', otra.huella === visto.huella && menos.huella !== visto.huella);

    console.log('— la sesión');
    const id = 'sesion-ia-1';
    await pedir('PUT', `/api/analyst/sesiones/${id}`, { titulo: 'x', respuestas: [{ id: 'resp-1', titulo: 't', origen: V, pasos: [], inmersion: 'd1', hallazgo: { texto: 'H', huella: 'x' } }], inmersiones: [{ id: 'd1', puntos: [] }, 'basura'], charla: [{ id: 'a', pregunta: 'p' }, 'basura'], vistos: [M] });
    const leida = await pedir('GET', `/api/analyst/sesiones/${id}`);
    comprobar('guarda lo hablado y los archivos que puede leer', leida.charla?.length === 1 && leida.inmersiones?.length === 1 && leida.respuestas[0].hallazgo?.texto === 'H' && leida.respuestas[0].inmersion === 'd1' && leida.vistos?.[0].ruta === 'metas.csv', leida);
} catch (e) { mal++; console.log('  MAL  se cayó', e); }
console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
