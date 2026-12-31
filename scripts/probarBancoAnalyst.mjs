/**
 * El banco de preguntas de Analyst, sin IA: que cada pregunta tenga respuesta (los pasos de
 * referencia dan lo calculado en JavaScript) y que una respuesta mala no pase por buena.
 *
 *     node scripts/probarBancoAnalyst.mjs
 */
import { PREGUNTAS } from './lib/bancoAnalyst.mjs';
import { corregir, preguntar, tablas, acabar } from './lib/motorDelBanco.mjs';

let bien = 0, mal = 0;
const comprobar = (t, ok, d = '') => { ok ? bien++ : mal++; console.log(`  ${ok ? 'ok  ' : 'MAL '} ${t}${ok || !d ? '' : `\n         ${d}`}`); };
const ref = (q, steps = q.pasos) => preguntar.leerRespuesta(JSON.stringify(steps ? { kind: 'steps', title: 'x', source: q.tabla || 'ventas', steps } : { kind: 'cannot', reason: 'x' }));

comprobar('ids únicos', new Set(PREGUNTAS.map(q => q.id)).size === PREGUNTAS.length);
for (const q of PREGUNTAS) {
    const r = await corregir(q.espera, ref(q));
    comprobar(`${q.id}: ${q.mide}`, r.bien, `${r.motivo}\n${r.sql}`);
    if (q.espera.no) comprobar(`${q.id}: inventar una respuesta es fallar`, !(await corregir(q.espera, ref(q, [{ type: 'first_rows', config: { count: 1 } }]))).bien);
    else {
        comprobar(`${q.id}: la tabla sin tocar no vale`, !(await corregir(q.espera, ref(q, []))).bien);
        comprobar(`${q.id}: decir que no se puede no vale`, !(await corregir(q.espera, { tipo: 'no', motivo: '' })).bien);
    }
    if (q.actual) comprobar(`${q.id}: dejar lo que había no vale`, !(await corregir(q.espera, ref(q, q.actual.pasos))).bien);
}
const una = PREGUNTAS.find(q => q.id === 'region-top');
const sql = async (s) => corregir(una.espera, preguntar.leerRespuesta(`\`\`\`json\n${JSON.stringify({ kind: 'sql', sql: s })}\n\`\`\``));
comprobar('una consulta suelta también se corrige', (await sql('SELECT sum(importe) t, region FROM ventas WHERE year(fecha) = 2025 GROUP BY 2 ORDER BY 1 DESC;')).bien);
comprobar('no se corre nada que escriba', (await sql("COPY ventas TO 'x.csv'")).corre === false && (await sql('SELECT 1; DROP VIEW ventas')).corre === false);
const malos = [['{"kind":"steps","source":"nada","steps":[]}', /no table/], ['{"kind":"steps","source":"ventas","steps":[{"type":"magia"}]}', /Step 1/], ['{"kind":"steps","source":"ventas","steps":[{"type":"filter","config":{"conditions":[{"column":"region","operator":"~"}]}}]}', /Step 1/]];
for (const [t, re] of malos) { const r = await corregir(una.espera, preguntar.leerRespuesta(t)); comprobar(`se dice qué está mal: ${r.motivo}`, !r.corre && re.test(r.motivo)); }
let e; try { preguntar.leerRespuesta('Sure! The answer is Norte.'); } catch (x) { e = x; } comprobar('una respuesta sin JSON se rechaza', !!e);
comprobar('el modelo ve 5 filas de cada tabla, no más', tablas.every(t => t.ejemplo.length <= 5));
console.log(`\n${bien} bien, ${mal} mal`);
acabar(mal ? 1 : 0);
