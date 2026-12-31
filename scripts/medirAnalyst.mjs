/**
 * Cuánto tarda un clic en Analyst (F0): abrir un archivo y añadir pasos, con 1, 10 y 50
 * millones de filas, y con un Excel grande. Compara leer el archivo en cada clic con
 * copiarlo una vez a una tabla temporal (Dec-100).
 *
 *     node scripts/medirAnalyst.mjs [--filas 1000000,10000000,50000000] [--xlsx 200000,1000000]
 *
 * Los archivos se generan en una carpeta temporal que se borra al acabar (50 M: ~1 GB).
 * El CSV se mide hasta 10 M. Cada tiempo es la mediana de tres.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amox-medir-'));
process.env.AMOXSQL_HOME = path.join(TMP, 'home');      // ANTES de cargar nada del servidor
fs.mkdirSync(process.env.AMOXSQL_HOME, { recursive: true });
const require = createRequire(import.meta.url);
const { crearInstancia } = require(path.join(RAIZ, 'server/motor.js'));
const { componer } = require(path.join(RAIZ, 'server/flujos/listaDePasos.js'));
const { applyRowLimit } = require(path.join(RAIZ, 'server/_sqlUtils.js'));
const arg = (n, d) => { const i = process.argv.indexOf(n); return (i > 0 ? process.argv[i + 1] : d).split(',').filter(Boolean).map(Number); };
const ruta = (f) => path.join(TMP, f).replace(/\\/g, '/');
const mb = (f) => `${Math.round(fs.statSync(ruta(f)).size / 1e6)} MB`;

const F = (column, operator, value, tipo) => ({ tipo: 'filter', config: { conditions: [{ column, operator, value, tipo }] } });
const SUMA = { tipo: 'group_aggregate', config: { groupColumns: ['region'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'ventas' }] } };
const ORDEN = { tipo: 'sort', config: { sortColumns: [{ column: 'ventas', direction: 'DESC' }] } };
const CLICS = {
    'ver el archivo': [],
    filtrar: [F('fecha', 'YEAR', '2025')],
    'resumir por región': [SUMA],
    'resumir por mes': [{ tipo: 'group_aggregate', config: { groupColumns: [{ column: 'fecha', unit: 'month' }], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'ventas' }] } }],
    'contar clientes distintos': [{ tipo: 'group_aggregate', config: { groupColumns: ['region'], aggregations: [{ func: 'COUNT_DISTINCT', column: 'cliente', alias: 'clientes' }] } }],
    'ordenar todo': [ORDEN],
    'quitar repetidos por cliente': [{ tipo: 'deduplicate', config: { keyColumns: ['cliente'] } }],
    'cinco pasos': [F('fecha', 'YEAR', '2025'), F('producto', 'CONTAINS', 'prod'), SUMA, ORDEN, { tipo: 'first_rows', config: { count: 3 } }],
};

const crear = async () => (await crearInstancia(ruta(`p${Date.now()}.duckdb`))).connect();
const cron = async (f) => { const t = performance.now(); await f(); return performance.now() - t; };
const bonito = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
async function mediana(f) { const ts = []; for (let i = 0; i < 3; i++) { ts.push(await cron(f)); if (ts[0] > 60000) break; } return ts.sort((a, b) => a - b)[Math.floor(ts.length / 2)]; }

async function medir(nombre, archivo, directo = true) {
    const con = await crear();
    if (archivo.endsWith('xlsx')) await con.run('INSTALL excel; LOAD excel');
    const O = { tipo: 'archivo', ruta: ruta(archivo) };
    const correr = (origen, pasos) => con.runAndReadAll(applyRowLimit(componer({ origen, pasos }), 1000).sql);
    console.log(`\n${nombre} · ${archivo.split('.').pop()} ${mb(archivo)}`);
    const ver = await cron(() => correr(O, []));
    const copia = await cron(() => con.run(`CREATE TEMP TABLE abierto AS ${componer({ origen: O, pasos: [] })}`));
    const mem = (await con.runAndReadAll('SELECT sum(memory_usage_bytes + temporary_storage_bytes) FROM duckdb_memory()')).getRowsJson()[0][0];
    console.log(`  primera vista leyendo el archivo ${bonito(ver)} · copiarlo entero ${bonito(copia)} (${Math.round(mem / 1e6)} MB)`);
    for (const [clic, pasos] of Object.entries(CLICS)) {
        const b = await mediana(() => correr({ tipo: 'tabla', tabla: 'abierto' }, pasos));
        const a = directo ? await mediana(() => correr(O, pasos)) : null;
        console.log(`  ${clic.padEnd(30)} copia ${bonito(b).padStart(8)}${a === null ? '' : `   archivo ${bonito(a).padStart(8)}`}`);
    }
    con.closeSync();
}

try {
    console.log(`${os.cpus()[0].model.trim()} · ${Math.round(os.totalmem() / 2 ** 30)} GB`);
    const datos = (n) => `SELECT i AS id, DATE '2023-01-01' + (random() * 1095)::INTEGER AS fecha, 'Región ' || (random() * 11)::INTEGER AS region,
        'Producto ' || (random() * 400)::INTEGER AS producto, (random() * ${Math.max(1000, n / 50)})::INTEGER AS cliente, round(random() * 5000, 2) AS ventas, (random() * 20)::INTEGER AS unidades FROM range(${n}) t(i)`;
    for (const n of arg('--filas', '1000000,10000000,50000000')) {
        const g = await crear();
        await g.run(`COPY (${datos(n)}) TO '${ruta('v.parquet')}' (FORMAT parquet)`);
        if (n <= 1e7) await g.run(`COPY (FROM '${ruta('v.parquet')}') TO '${ruta('v.csv')}' (HEADER)`);
        g.closeSync();
        await medir(`${n / 1e6} M filas`, 'v.parquet');
        if (n <= 1e7) { await medir(`${n / 1e6} M filas`, 'v.csv'); fs.rmSync(ruta('v.csv')); }
        fs.rmSync(ruta('v.parquet'));
    }
    for (const n of arg('--xlsx', '200000,1000000')) {
        const g = await crear();
        await g.run('INSTALL excel; LOAD excel');
        await g.run(`COPY (${datos(n)}) TO '${ruta('v.xlsx')}' (FORMAT xlsx, HEADER true)`);
        g.closeSync();
        await medir(`${n / 1000} mil filas`, 'v.xlsx', n <= 200000);
    }
} finally {
    try { fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { console.log(`Queda por borrar: ${TMP} (${e.code})`); }
}
