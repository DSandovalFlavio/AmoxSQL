// @suite rapida
/**
 * Analyst en la ventana, lo que no necesita React ni red: la sesión, las pestañas, la cola de
 * guardado, la vista de cada proyecto y cómo se dicen las cosas.
 *
 *     node scripts/probarAnalystCliente.mjs
 */
const almacen = new Map();
globalThis.localStorage = { getItem: (k) => almacen.get(k) ?? null, setItem: (k, v) => almacen.set(k, String(v)), removeItem: (k) => almacen.delete(k) };
const m = await import('../client/src/components/analyst/modelo.js');
const v = await import('../client/src/utils/vistaDeProyecto.js');

let bien = 0, mal = 0;
const igual = (t, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) { bien++; console.log(`  ok   ${t}`); } else { mal++; console.log(`  MAL  ${t} → ${x} ≠ ${y}`); } };

const O = { tipo: 'archivo', ruta: 'datos/ventas 2025.xlsx' };
const r = m.nuevaRespuesta(O);
let s = m.nuevaSesion(r);
igual('el título sale del archivo', [s.titulo, s.activa === r.id], ['ventas 2025', true]);
igual('y de una tabla', m.tituloDeOrigen({ tipo: 'tabla', esquema: 'main', tabla: 'pedidos' }), 'pedidos');
const r2 = m.nuevaRespuesta({ tipo: 'tabla', esquema: 'main', tabla: 'pedidos' });
s = m.conRespuesta(s, r2);
igual('la nueva queda abierta', [s.respuestas.length, s.activa === r2.id], [2, true]);
igual('al quitarla se abre la vecina', m.sinRespuesta(s, r2.id).activa, r.id);
igual('al quitar otra no se mueve', m.sinRespuesta(s, r.id).activa, r2.id);
igual('sin ninguna', m.sinRespuesta(m.sinRespuesta(s, r.id), r2.id).activa, null);
igual('cambiar el título no vuelve a pedir datos', m.claveDeDatos(r) === m.claveDeDatos({ ...r, titulo: 'x' }), true);
igual('qué archivos', ['a.csv', 'b.CSV.gz', 'c.xlsx', 'd.txt', 'e.sql', 'f.parquet'].filter(m.esDeDatos), ['a.csv', 'b.CSV.gz', 'c.xlsx', 'f.parquet']);

m.guardarPestanas('C:\\p\\uno\\', { abiertas: ['a', 'b'], activa: 'b' });
igual('las pestañas vuelven, con cualquier barra', m.leerPestanas('C:/p/uno'), { abiertas: ['a', 'b'], activa: 'b' });
igual('otro proyecto no las ve', m.leerPestanas('C:/p/dos'), { abiertas: [], activa: null });
igual('cerrar la abierta pasa a la de al lado', m.sinPestana({ abiertas: ['a', 'b', 'c'], activa: 'b' }, 'b'), { abiertas: ['a', 'c'], activa: 'c' });
igual('cerrar la última pasa a la anterior', m.sinPestana({ abiertas: ['a', 'b'], activa: 'b' }, 'b').activa, 'a');
almacen.set('amoxsql-analyst-v1:C:/p/roto', '{');
igual('un registro roto no estorba', m.leerPestanas('C:/p/roto'), { abiertas: [], activa: null });

igual('un proyecto nuevo es de Studio', v.vistaDeProyecto('C:/p'), 'studio');
v.recordarVista('C:\\p', 'analyst');
igual('recuerda Analyst', v.vistaDeProyecto('C:/p/'), 'analyst');
v.recordarVista('C:/p', 'studio');
igual('y vuelve a Studio', v.vistaDeProyecto('C:/p'), 'studio');

// La cola: de uno en uno, sólo el último, y borrar espera.
const enviados = []; let soltar = [];
const cola = m.crearColaDeGuardado((id, x) => { enviados.push(x); return new Promise(ok => soltar.push(ok)); });
const paso = () => new Promise(ok => setTimeout(ok, 0));
cola.poner('s', 1); cola.poner('s', 2); cola.poner('s', 3);
igual('sale uno', enviados, [1]);
soltar.shift()(); await paso();
igual('y luego el último', enviados, [1, 3]);
let olvidada = false;
cola.poner('s', 4);
const fin = cola.olvidar('s').then(() => { olvidada = true; });
await paso();
igual('olvidar espera al que viaja', olvidada, false);
soltar.shift()(); await fin; await paso();
igual('y el que esperaba ya no sale', enviados, [1, 3]);
const fallos = [];
const cola2 = m.crearColaDeGuardado(async (id, x) => { if (x === 'mal') throw new Error('disco'); enviados.push(x); }, (e) => fallos.push(e.message));
cola2.poner('t', 'mal'); await paso(); cola2.poner('t', 'bien'); await paso();
igual('un fallo se dice y no atasca', [fallos, enviados.at(-1)], [['disco'], 'bien']);

igual('la página', m.textoDePagina({ desde: 50, cuantas: 50, total: 1204, hayMas: true }), `Rows 51–100 of ${(1204).toLocaleString()}`);
igual('sin el total', m.textoDePagina({ desde: 0, cuantas: 50, total: null, hayMas: true }), 'Rows 1–50');
igual('si caben todas', [m.textoDePagina({ desde: 0, cuantas: 1, total: 1, hayMas: false }), m.textoDePagina({ desde: 0, cuantas: 0, total: 0, hayMas: false })], ['1 row', 'No rows']);
igual('los tipos en palabras', ['BIGINT', 'DECIMAL(12,2)', 'DATE', 'TIMESTAMP WITH TIME ZONE', 'BOOLEAN', 'VARCHAR', 'VARCHAR[]', 'STRUCT(a INTEGER)', 'INTERVAL', 'TIME'].map(m.tipoEnPalabras),
    ['number', 'number', 'date', 'date and time', 'yes or no', 'text', 'list', 'other', 'other', 'time']);
igual('el tamaño', [900, 2048, 5 * 1048576, 2 * 1073741824].map(m.tamano), ['900 B', '2 KB', '5.0 MB', '2.0 GB']);
const ahora = new Date(2026, 11, 30, 10);
const en = (d, h = 9) => ({ actualizada: new Date(2026, 11, d, h).toISOString() });
igual('por fecha', m.porFecha([en(30), en(29, 23), en(25), en(2), { actualizada: '2020-01-01' }, {}], ahora).map(([t, l]) => [t, l.length]),
    [['Today', 1], ['Yesterday', 1], ['This week', 1], ['This month', 1], ['Older', 2]]);

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
