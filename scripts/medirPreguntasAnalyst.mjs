/**
 * Mide un modelo con el banco de preguntas de Analyst (F4). GASTA: cada pregunta es una llamada
 * al modelo por modo, y otra si hay que corregir algo que no corrió.
 *
 *     node scripts/medirPreguntasAnalyst.mjs --modelo <id> [--proveedor gemini | --conector <módulo>]
 *          [--modo pasos|sql|ambos] [--solo id,id] [--a-la-vez 3] [--salida resultado.json]
 *
 * `--proveedor` usa los de AmoxSQL con su clave en el entorno (nunca la configuración del usuario:
 * la casa es temporal). `--conector` es un módulo que exporta `crearModelo(id)`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PREGUNTAS } from './lib/bancoAnalyst.mjs';
import { RAIZ, require, corregir, preguntar, tablas, acabar } from './lib/motorDelBanco.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const id = arg('modelo');
if (!id) { console.log('Falta --modelo'); acabar(2); }
const modelo = arg('conector') ? require(path.resolve(arg('conector'))).crearModelo(id) : require(path.join(RAIZ, 'server/AiManager.js')).getModel(arg('proveedor'), id);
const { generateText } = require('ai');
const solo = arg('solo')?.split(',');
const modos = { ambos: ['pasos', 'sql'] }[arg('modo', 'ambos')] || [arg('modo')];
const tareas = PREGUNTAS.filter(q => !solo || solo.includes(q.id)).flatMap(q => modos.map(modo => ({ q, modo })));

const uso = { entrada: 0, salida: 0, llamadas: 0 };
async function llamar(modo, texto) {
    const r = await generateText({ model: modelo, system: preguntar.instrucciones(modo), prompt: texto, maxRetries: 0 });
    uso.entrada += r.usage.inputTokens || 0; uso.salida += r.usage.outputTokens || 0; uso.llamadas++;
    return r.text;
}
async function intentar(espera, texto) {
    let r; try { r = preguntar.leerRespuesta(texto); } catch (e) { return { bien: false, corre: false, motivo: e.message }; }
    return { ...await corregir(espera, r), pasos: r.pasos, tipo: r.tipo };
}
async function una({ q, modo }) {
    const t0 = Date.now();
    const actual = !q.actual ? null : modo === 'pasos' ? { origen: q.actual.origen, pasos: q.actual.pasos.map(p => ({ tipo: p.type, config: p.config })) }
        : { sql: (await corregir({ filas: [[0]] }, preguntar.leerRespuesta(JSON.stringify({ kind: 'steps', source: q.actual.origen, steps: q.actual.pasos })))).sql };
    const texto = preguntar.mensaje({ pregunta: q.pregunta, tablas, actual });
    try {
        let dijo = await llamar(modo, texto);
        const primera = await intentar(q.espera, dijo);
        let r = primera;
        // Sólo se le devuelve lo que la app sabría: que no corrió y por qué. Nunca que el número está mal.
        if (!primera.corre) { dijo = await llamar(modo, `${texto}\n\nYour previous reply was:\n${dijo}\n\nIt could not run: ${primera.motivo}\nReply again with the corrected JSON object.`); r = await intentar(q.espera, dijo); }
        return { id: q.id, modo, mide: q.mide, bien: r.bien, aLaPrimera: primera.bien, motivo: r.motivo || primera.motivo || null, conSql: modo === 'pasos' ? !!r.pasos?.some(p => p.tipo === 'sql') : undefined, segundos: (Date.now() - t0) / 1000, dijo };
    } catch (e) { return { id: q.id, modo, mide: q.mide, error: e.message }; }
}

const salen = [];
let parar = false;
await Promise.all(Array.from({ length: Number(arg('a-la-vez', 3)) }, async () => {
    while (tareas.length && !parar) {
        const r = await una(tareas.shift());
        salen.push(r);
        if (r.error) parar = true;      // Sin cuota o sin sesión: no se insiste.
        console.log(`  ${r.error ? 'ERROR' : r.bien ? (r.aLaPrimera ? 'bien ' : 'bien*') : 'mal  '} ${r.modo.padEnd(5)} ${r.id.padEnd(12)} ${r.segundos ? `${r.segundos.toFixed(1)} s` : ''} ${r.error || (r.bien ? '' : r.motivo)}`);
    }
}));
for (const m of modos) {
    const xs = salen.filter(r => r.modo === m && !r.error);
    if (xs.length) console.log(`${m}: ${xs.filter(r => r.bien).length}/${xs.length} bien, ${xs.filter(r => r.aLaPrimera).length} a la primera${m === 'pasos' ? `, ${xs.filter(r => r.conSql).length} con un paso SQL` : ''}`);
}
console.log(`${uso.llamadas} llamadas · ${uso.entrada} tokens de entrada · ${uso.salida} de salida${parar ? ' · SE PARÓ por un error' : ''}   (* tras corregirse una vez)`);
if (arg('salida')) fs.writeFileSync(arg('salida'), JSON.stringify({ modelo: id, cuando: new Date().toISOString(), uso, resultados: salen }, null, 1));
acabar(parar ? 1 : 0);
