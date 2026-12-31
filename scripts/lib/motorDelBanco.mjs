/** Lo que comparten la prueba y el medidor del banco de Analyst: los archivos, el motor y corregir una respuesta. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ARCHIVOS, comparar } from './bancoAnalyst.mjs';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amox-banco-'));
process.env.AMOXSQL_HOME = path.join(TMP, 'home');      // ANTES de cargar nada del servidor
process.env.AMOXSQL_LLAVERO_DE_PRUEBA = '1';
fs.mkdirSync(process.env.AMOXSQL_HOME, { recursive: true });
export const require = createRequire(import.meta.url);
const { crearInstancia } = require(path.join(RAIZ, 'server/motor.js'));
const lista = require(path.join(RAIZ, 'server/flujos/listaDePasos.js'));
export const preguntar = require(path.join(RAIZ, 'server/analyst/preguntar.js'));

const con = await (await crearInstancia(':memory:')).connect();
const origenes = {};
export const tablas = [];
for (const [nombre, texto] of Object.entries(ARCHIVOS)) {
    const ruta = path.join(TMP, `${nombre}.csv`).replace(/\\/g, '/');
    fs.writeFileSync(ruta, texto);
    origenes[nombre] = { tipo: 'tabla', tabla: nombre };
    await con.run(`CREATE TABLE ${nombre} AS ${lista.sqlDeOrigen({ tipo: 'archivo', ruta })}`);
    const r = await con.runAndReadAll(`SELECT * FROM ${nombre} LIMIT 5`);
    tablas.push({ nombre, columnas: r.columnNames().map((c, i) => ({ nombre: c, tipo: String(r.columnTypes()[i]) })), ejemplo: r.getRowsJson() });
}
// Lo que escriba un modelo no puede abrir ningún archivo de este equipo.
await con.run('SET enable_external_access = false');

/** Corrige una respuesta ya leída: `{ bien, motivo?, corre, sql? }`. `corre`: se pudo ejecutar. */
export async function corregir(espera, r) {
    if (r.tipo === 'no') return espera.no ? { bien: true, corre: true } : { bien: false, corre: true, motivo: `dijo que no se puede: ${r.motivo}` };
    let sql, filas;
    try {
        sql = r.tipo === 'sql' ? r.sql : lista.consulta(preguntar.aDocumento(r, origenes));
        // Lo que escribe un modelo sólo puede leer: la misma regla que un paso SQL.
        const f = lista.falta({ tipo: 'sql', config: { sql } });
        if (f) throw new Error(f);
        filas = (await con.runAndReadAll(sql)).getRowsJson();
    } catch (e) { return { bien: false, corre: false, motivo: e.message.split('\n')[0], sql }; }
    if (espera.no) return { bien: false, corre: true, motivo: 'contestó algo que los datos no dicen', sql };
    const motivo = comparar(espera, filas);
    return { bien: !motivo, corre: true, motivo, sql };
}
export function acabar(codigo) { try { con.closeSync(); } catch { /* ya */ } try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* lo limpia el sistema */ } process.exit(codigo); }
