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

// ── F2: los clics ──
const c = await import('../client/src/components/analyst/clics.js');
const { createRequire } = await import('node:module');
const { falta, frase } = createRequire(import.meta.url)('../server/flujos/listaDePasos.js');
const COLS = [['fecha', 'DATE'], ['region', 'VARCHAR'], ['producto', 'VARCHAR'], ['folio', 'BIGINT'], ['ventas', 'DECIMAL(12,2)'], ['unidades', 'BIGINT'], ['alta', 'TIMESTAMP'], ['nota', 'VARCHAR[]'], ['activo', 'BOOLEAN']].map(([nombre, tipo]) => ({ nombre, tipo }));
const col = (n) => COLS.find(x => x.nombre === n);
const menuDe = (n, vs) => c.menuDeColumna(col(n), COLS, vs).filter(x => x !== '-');
const elegir = (n, t) => menuDe(n).find(x => x.texto === t).paso;
igual('resumir por región suma las ventas, no el folio', elegir('region', 'Summarize by region').config, { groupColumns: ['region'], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'ventas' }] });
igual('y se lee así', frase(elegir('fecha', 'Summarize by month')), 'Sum of ventas by month of fecha');
igual('ordenar se dice según lo que hay', ['fecha', 'ventas', 'region'].map(n => frase(menuDe(n).find(x => x.icono === 'bajar').paso)), ['Sort by fecha, newest first', 'Sort by ventas, largest first', 'Sort by region, Z to A']);
const acabados = COLS.flatMap(x => menuDe(x.nombre)).filter(x => !['Filter…', 'Rename…'].includes(x.texto));
igual('lo que no lleva puntos suspensivos sale terminado', acabados.filter(x => falta(x.paso)).map(x => x.texto), []);
igual('lo que los lleva, por terminar', ['region', 'ventas', 'fecha'].map(n => falta(elegir(n, 'Filter…'))), ['Choose a value', 'Choose a value', 'Choose a value']);
const celda = (n, valor) => c.menuDeCelda(col(n), valor).filter(x => x !== '-');
igual('una celda se queda o se quita', celda('region', 'Sur').map(x => frase(x.paso)), ['Keep rows where region is Sur', 'Keep rows where region is not Sur']);
igual('una fecha: su año, su mes y su día', celda('fecha', '2025-12-09').map(x => frase(x.paso)), ['Keep rows where fecha is in 2025', 'Keep rows where fecha is on or after 2025-12-01 and fecha is before 2026-01-01', 'Keep rows where fecha is 2025-12-09']);
igual('con hora, sin el día', celda('alta', '2025-12-09 10:00:00').length, 2);
igual('una vacía', celda('ventas', null).map(x => falta(x.paso)), [null, null]);
igual('una lista no se filtra', celda('nota', '[1]'), []);
igual('todos los de celda salen terminados', COLS.filter(x => x.nombre !== 'nota').flatMap(x => celda(x.nombre, { fecha: '2025-01-02', alta: '2025-01-02 03:04:05' }[x.nombre] ?? '7')).filter(x => falta(x.paso)), []);
igual('cada paso nuevo se puede construir o dice qué falta', Object.keys(c.PASOS).map(t => [t, falta(c.nuevoPaso(t, COLS))]).filter(([, f]) => f), [['filter', 'Choose a value'], ['lookup', 'Choose what to combine with'], ['drop_columns', 'Choose the columns to hide'], ['rename_columns', 'Give the column a new name'], ['compare_periods', 'Choose two different years']]);
igual('y sin columnas tampoco se cae', Object.keys(c.PASOS).filter(t => { try { falta(c.nuevoPaso(t, [])); return false; } catch { return true; } }), []);
igual('dos cuentas de la misma columna no se llaman igual', c.nombrarResumen({ groupColumns: ['ventas', { column: 'f', unit: 'month' }, { column: 'g', unit: 'month' }], aggregations: [{ func: 'SUM', column: 'ventas' }, { func: 'AVG', column: 'ventas' }, { func: 'COUNT', column: '*' }] }),
    { groupColumns: ['ventas', { column: 'f', unit: 'month', alias: 'month' }, { column: 'g', unit: 'month', alias: 'month 2' }], aggregations: [{ func: 'SUM', column: 'ventas', alias: 'sum_ventas' }, { func: 'AVG', column: 'ventas', alias: 'avg_ventas' }, { func: 'COUNT', column: '*', alias: 'count' }] });
igual('cómo están escritas las fechas', [['14/03/2025', '01/02/2025'], ['01/14/2025'], ['45730.0', null], ['2025-01-02'], []].map(c.formatoDeFecha), ['dmy', 'mdy', 'excel', 'iso', 'iso']);
igual('combinar: por la que se llama igual, y sin pisar', c.emparejar(COLS, [{ nombre: 'Región', tipo: 'VARCHAR' }, { nombre: 'meta', tipo: 'BIGINT' }, { nombre: 'producto', tipo: 'VARCHAR' }].slice(0, 2)), { keys: [{ left: 'region', right: 'Región' }], columns: [{ name: 'meta' }] });
igual('de clases distintas, como texto', c.pareja('folio', 'clave', COLS, [{ nombre: 'clave', tipo: 'VARCHAR' }]), { left: 'folio', right: 'clave', texto: true });
igual('lo que se llama igual trae otro nombre', c.traer(['Ventas', 'meta'], COLS), [{ name: 'Ventas', alias: 'Ventas 2' }, { name: 'meta' }]);
igual('el aviso de parejas', c.textoDeAviso({ tipo: 'parejas', sin: 2, repetidas: 1, ejemplos: ['Sur'] }, { config: {} }).corto, '2 without a match · repeats rows');

// Una respuesta que parte de otra.
const A = { ...m.nuevaRespuesta(O), pasos: [1, 2] };
let h = m.conRespuesta(m.nuevaSesion(A), { ...m.continuacion(A), pasos: [3] });
const B = h.respuestas[1];
igual('parte de la otra y lleva sus pasos', [m.aplanar(h, B).pasos, m.aplanar(h, B).previos, m.aplanar(h, B).origen], [[1, 2, 3], 2, O]);
igual('si se quita la primera, la segunda queda igual', [m.sinRespuesta(h, A.id).respuestas[0].pasos, m.sinRespuesta(h, A.id).respuestas[0].origen], [[1, 2, 3], O]);
igual('en círculo no se cuelga', m.aplanar({ respuestas: [{ id: 'x', origen: { tipo: 'respuesta', id: 'x' }, pasos: [] }] }, { id: 'x', origen: { tipo: 'respuesta', id: 'x' }, pasos: [] }).origen, null);

// Deshacer.
const con = (x) => ({ titulo: 'T', respuestas: [x], activa: null });
let H = m.HISTORIA;
H = m.anotar(H, con(0)); H = m.anotar(H, con(1), 'caja'); H = m.anotar(H, con(2), 'caja'); H = m.anotar(H, con(3), 'mismo');
igual('escribir en una caja es un solo cambio', H.atras.map(x => x.respuestas[0]), [0, 1]);
const v1 = m.volver(H, { ...con(4), titulo: 'Otro' });
igual('deshacer vuelve, y el nombre de la sesión no', [v1.sesion.respuestas, v1.sesion.titulo], [[1], 'Otro']);
igual('y rehacer', m.volver(v1.historia, v1.sesion, false).sesion.respuestas, [4]);
igual('sin nada que deshacer', m.volver(m.HISTORIA, con(0)), null);
igual('un cambio nuevo olvida lo rehecho', m.anotar(v1.historia, con(1)).adelante, []);

// El gráfico de una respuesta.
const g = await import('../client/src/components/analyst/grafico.js');
const REG = { columnas: ['region', 'ventas'], tipos: { region: 'VARCHAR', ventas: 'DOUBLE' }, filas: [{ region: 'Sur', ventas: 9 }, { region: 'Norte', ventas: 5 }, { region: 'Centro', ventas: 1 }], hayMas: false };
const barras = g.graficoDe(undefined, REG);
igual('sin elegir nada: barras, y en el orden de la tabla', [barras.config.chartType, barras.config.xAxisKey, barras.config.yAxisKeys, barras.config.sortMode, barras.repite], ['bar', 'region', ['ventas'], 'natural', false]);
const MES = { columnas: ['mes', 'ventas'], tipos: { mes: 'DATE', ventas: 'DOUBLE' }, filas: Array.from({ length: 9 }, (_, i) => ({ mes: `2025-0${i + 1}-01`, ventas: 100 + i })), hayMas: false };
igual('con fechas, una línea en orden', [g.graficoDe(null, MES).config.chartType, g.graficoDe(null, MES).config.sortMode], ['line', 'x-asc']);
igual('un área empieza en cero', g.graficoDe({ chartType: 'area' }, MES).config.zeroBaseline, 'on');
igual('una columna que ya no está se cambia por otra', g.graficoDe({ chartType: 'line', xAxisKey: 'canal', yAxisKeys: ['meta'], splitByKey: 'x' }, REG).config.yAxisKeys, ['ventas']);
igual('puntos con texto en el eje no se puede', g.graficoDe({ chartType: 'scatter', xAxisKey: 'region', yAxisKeys: ['ventas'] }, REG).config.chartType, 'bar');
igual('demasiadas filas', g.graficoDe(null, { ...REG, hayMas: true }).falta, 'filas');
igual('ningún número', g.graficoDe(null, { columnas: ['a', 'b'], tipos: { a: 'VARCHAR', b: 'VARCHAR' }, filas: [{ a: 1, b: 2 }, { a: 3, b: 4 }] }).falta, 'numero');
igual('una sola fila', g.graficoDe(null, { ...REG, filas: REG.filas.slice(1, 2) }).falta, 'grupos');
const MUCHOS = { ...REG, filas: Array.from({ length: 60 }, (_, i) => ({ region: `r${i}`, ventas: i })) };
igual('demasiadas barras, y se puede cambiar', [g.graficoDe(null, MUCHOS).falta, g.graficoDe(null, MUCHOS).n, !!g.graficoDe(null, MUCHOS).config], ['muchos', 60, true]);
igual('si suma filas del mismo grupo, lo dice', g.graficoDe({ chartType: 'bar', xAxisKey: 'region', yAxisKeys: ['ventas'], splitByKey: '' }, { ...REG, filas: [...REG.filas, REG.filas[0]] }).repite, true);
igual('elegir guarda lo que se ve', g.elegir(barras.config, { chartType: 'donut' }), { chartType: 'donut', xAxisKey: 'region', yAxisKeys: ['ventas'], splitByKey: '' });

// Cancelar mientras se lee la respuesta es cancelar, y no una respuesta vacía (la ventana caía).
const dice = (r) => m.loQueDice(r).catch(x => `${x.name}: ${x.message}`);
igual('un corte a mitad de la respuesta', await dice({ ok: true, json: async () => { throw new DOMException('cortada', 'AbortError'); } }), 'AbortError: cortada');
igual('un error sin JSON', await dice({ ok: false, status: 502, json: async () => { throw new SyntaxError('x'); } }), 'Error: The server answered 502');

// Exportar.
const e = await import('../client/src/components/analyst/exportar.js');
const { leerCuaderno } = await import('../client/src/utils/cuadernoFile.js');
const { parseDeck } = await import('../client/src/utils/deckParser.js');
const RX = { id: 'a', titulo: '¿Qué *vendió* más?', nombre: 'que_vendio', origen: O, frases: ['Sum of `x` | y'], todas: ['Sum of `x` | y'], celda: 'SELECT 1', consulta: 'SELECT 1', archivo: 'SELECT 1', materializada: true, lee: null, grafico: barras.config };
const RY = { ...RX, id: 'b', titulo: 'Otra', nombre: 'otra', lee: 'que_vendio', grafico: null, materializada: false };
const nb = e.aNotebook({ titulo: 'Mi *sesión*', respuestas: [RX, RY] });
const leido = leerCuaderno(nb.texto).celdas;
igual('el notebook: texto y celda por respuesta (el título va con el primer texto)', leido.map(x => x.tipo), ['texto', 'sql', 'texto', 'sql']);
igual('sus celdas', leido.filter(x => x.tipo === 'sql').map(x => [x.nombre, !!x.materializada]), [['que_vendio', true], ['otra', false]]);
igual('un asterisco del título es un asterisco', leido[0].contenido.includes('## ¿Qué \\*vendió\\* más?'), true);
igual('la que continúa dice de cuál', leido[2].contenido.includes('Starts from “¿Qué'), true);
igual('el gráfico va en el estado de su celda', Object.keys(nb.estado.celdas), ['n:que_vendio']);
const datosX = { ...REG, filas: [...REG.filas, { region: 'a|b', ventas: null }], total: 40 };
const dk = e.aDeck({ titulo: 'T: "x"', graficos: 'charts/t', respuestas: [{ ...RX, datos: datosX }, { ...RY, datos: datosX }], escribirGrafico: (c) => JSON.stringify(c), fecha: new Date(2026, 0, 2) });
const deck = parseDeck(dk.texto);
igual('el informe: portada y una lámina por respuesta', [deck.slides.length, deck.meta?.title ?? deck.frontMatter?.title], [3, 'T: "x"']);
igual('el gráfico, con su consulta', [dk.graficos[0].ruta, JSON.parse(dk.graficos[0].texto).query], ['charts/t_1.amoxvis', 'SELECT 1']);
igual('la tabla dice cuánto falta y no se rompe con una barra', [dk.texto.includes('*Showing 4 of 40 rows.*'), dk.texto.includes('a\\|b')], [true, true]);
igual('los nombres de los .sql', e.aSql({ base: 'B', respuestas: [RX, { ...RX }] }).map(x => x.ruta), ['B/¿Qué vendió más.sql', 'B/¿Qué vendió más 2.sql']);

// ── La IA: lo hablado, la propuesta y cómo se dice ──
{
    const ia = await import('../client/src/components/analyst/ia.js');
    const suma = { tipo: 'group_aggregate', config: { groupColumns: ['zona'], aggregations: [{ func: 'SUM', column: 'importe', alias: 'total' }] } };
    const filtro = { tipo: 'filter', config: { condition: 'x' } }, orden = { tipo: 'sort', config: { sortColumns: [{ column: 'total', direction: 'DESC' }] } };
    const a = { ...m.nuevaRespuesta(O), id: 'a' };
    const base = { ...m.nuevaSesion(a), charla: [] };
    const E = { proveedor: 'anthropic', nivel: 'muestras', archivos: ['ventas 2025.xlsx'] };
    const P = (mas = {}) => ({ tipo: 'pasos', titulo: 'Por zona', nota: 'n', destino: 'esta', vista: 'table', origen: O, pasos: [suma], enviado: E, ...mas });
    let s1 = ia.anotarRespuesta(base, { sobre: 'a', pregunta: '¿?', r: P() });
    const p1 = ia.propuestaEn(s1);
    igual('una propuesta no cambia las respuestas', [s1.respuestas === base.respuestas, p1.estado], [true, 'pendiente']);
    let v1 = ia.conPropuesta(s1, p1);
    igual('se ve puesta, con su título si no tenía otro', [v1.respuestas.length, v1.respuestas[0].pasos, v1.respuestas[0].titulo], [1, [suma], 'Por zona']);
    igual('un título escrito por la persona se queda', ia.conPropuesta({ ...s1, respuestas: [{ ...a, titulo: 'Mío' }] }, p1).respuestas[0].titulo, 'Mío');
    const dos = ia.aplicar(s1, p1);
    igual('al aplicarla queda igual que se vio y ya no espera', [dos.respuestas, ia.propuestaEn(dos)], [v1.respuestas, null]);
    const aparte = ia.aplicar(s1, p1, 'nueva');
    igual('o aparte: la de antes no se toca', [aparte.respuestas[0] === a, aparte.respuestas[1].pasos, aparte.activa === aparte.respuestas[1].id], [true, [suma], true]);
    igual('verla de nuevo abre la que ya se guardó', ia.verDeNuevo({ ...aparte, activa: 'a' }, p1).activa, p1.id);
    s1 = ia.anotarRespuesta(ia.anotarRespuesta(base, { sobre: 'a', pregunta: '1', r: P({ destino: 'nueva' }) }), { sobre: 'a', pregunta: '2', r: P({ pasos: [suma, orden] }), previa: { destino: 'nueva' } });
    igual('seguir preguntando la sustituye, y sigue aparte', s1.charla.map(x => [x.estado, x.destino]), [['sustituida', 'nueva'], ['pendiente', 'nueva']]);
    s1 = ia.anotarRespuesta(s1, { sobre: 'a', pregunta: '3', r: { tipo: 'respuesta', texto: 't', enviado: E } });
    igual('un texto no se lleva la propuesta', [ia.propuestaEn(s1)?.pregunta, ia.alaVista(s1).tipo], ['2', 'respuesta']);
    igual('y al cerrarlo vuelve a verse ella', ia.alaVista(ia.conEstado(s1, ia.alaVista(s1).id, 'cerrada')).pregunta, '2');
    igual('ver de nuevo la primera deja sólo una pendiente', ia.verDeNuevo(s1, s1.charla[0]).charla.map(x => x.estado), ['pendiente', 'sustituida', 'cerrada']);

    // Una respuesta que parte de otra: el vínculo sigue si no se toca lo que viene de ella.
    const b = { id: 'b', titulo: 'B', origen: { tipo: 'respuesta', id: 'a' }, pasos: [], vista: 'table' };
    const s2 = { ...base, activa: 'b', respuestas: [{ ...a, pasos: [suma] }, b] };
    const cual = (pasos) => { const x = ia.conPropuesta(s2, { ...P({ pasos }), id: 'q', sobre: 'b' }).respuestas[1]; return [x.origen.tipo, x.pasos]; };
    igual('el vínculo sigue', cual([suma, orden]), ['respuesta', [orden]]);
    igual('o se suelta, con todos los pasos', cual([filtro, suma, orden]), ['archivo', [filtro, suma, orden]]);
    igual('una propuesta de una respuesta borrada se guarda aparte', ia.conPropuesta({ ...base, respuestas: [], activa: null }, { ...P(), id: 'z', sobre: 'a' }).respuestas.map(x => x.id), ['z']);

    // ── Deep Dive (F6) ──
    const im = await import('../client/src/components/analyst/inmersion.js');
    const d0 = im.nuevaInmersion({ pregunta: '¿por qué?', texto: 't', puntos: ['u', 'd', 't'], lee: false, base: { origen: a.origen, pasos: [], titulo: 'A' } });
    const con0 = { ...m.conRespuesta(base, { ...a, id: 'z' }), activa: 'a', inmersiones: [d0] };
    igual('sin hallazgos, el Deep Dive se ve al final', im.enBloques(con0).map(b => b.tipo), ['respuesta', 'respuesta', 'inmersion']);
    let h1 = im.conHallazgo(con0, d0.id, 0, P({ titulo: 'H1' }));
    h1 = m.conRespuesta(h1, { ...a, id: 'mia' });
    h1 = im.conHallazgo(im.conPunto(h1, d0.id, 1, { estado: 'sin_respuesta', motivo: 'no' }), d0.id, 2, P({ titulo: 'H3' }));
    igual('sus hallazgos van juntos y no tocan ni mueven a las demás', im.enBloques(h1).map(b => b.r?.titulo || b.d.id), [a.titulo, a.titulo, d0.id, 'H1', 'H3', a.titulo]);
    igual('la abierta sigue siendo la misma, y las de antes', [h1.activa, h1.respuestas[0] === con0.respuestas[0]], ['mia', true]);
    const dd = im.buscar(h1, d0.id);
    igual('el estado de cada punto', dd.puntos.map(p => p.estado), ['hecho', 'sin_respuesta', 'hecho']);
    const [i1, i3] = im.hallazgosDe(h1, dd).map(x => x.id);
    const inf = im.conInforme(h1, d0.id, { texto: 'R', falta: '', sinComprobar: [], enviado: E, hallazgos: [{ id: i1, texto: 'F1', huella: 'x' }, { id: i3, texto: '', huella: 'y' }] });
    const di = im.buscar(inf, d0.id);
    igual('explicarlo pone cada frase en su hallazgo', [di.estado, inf.respuestas.find(r => r.id === i1).hallazgo, inf.respuestas.find(r => r.id === i3).hallazgo], ['hecha', { texto: 'F1', huella: 'x' }, undefined]);
    igual('si el resultado cambia, se dice', [im.informeAlDia(inf, di, { [i1]: { huella: 'x' } }), im.informeAlDia(inf, di, { [i1]: { huella: 'otra' } }), im.informeAlDia(inf, di, {})], [true, false, true]);
    const ex = im.paraExportar(inf, ['a', i1, i3], { [i1]: { huella: 'x' } });
    igual('al exportar, la contestación va con el primero de los suyos', [ex.a.inmersion, ex[i1].dicho, ex[i1].inmersion.texto, ex[i3].inmersion], [undefined, 'F1', 'R', undefined]);
    igual('y lo que ya no vale no sale', im.paraExportar(inf, [i1], { [i1]: { huella: 'otra' } }), { [i1]: { dicho: '' } });
    const menosUno = m.sinRespuesta(inf, i1);
    igual('quitar uno a mano se nota', [im.deshecha(menosUno, di), im.informeAlDia(menosUno, di, {})], [true, false]);
    const nada = im.sinInmersion(inf, d0.id);
    igual('quitarlo se lleva los suyos, y deja de verse', [nada.respuestas.map(r => r.id), im.enBloques(nada).length], [['a', 'z', 'mia'], 3]);
    igual('quitar uno que no encontró nada también', im.enBloques(im.sinInmersion(con0, d0.id)).map(b => b.tipo), ['respuesta', 'respuesta']);
    const pl = ia.anotarRespuesta(base, { sobre: 'a', pregunta: 'p', r: { tipo: 'plan', texto: 't', puntos: ['u'], archivos: [], enviado: E } });
    igual('un plan se ve sin ser una propuesta de pasos', [ia.alaVista(pl)?.tipo, ia.alaVista(pl)?.puntos, ia.propuestaEn(pl)], ['plan', ['u'], null]);
    const cerrado = ia.conEstado(pl, pl.charla[0].id, 'cerrada');
    igual('cerrado, se puede volver a ver', [ia.alaVista(cerrado), ia.alaVista(ia.verDeNuevo(cerrado, cerrado.charla[0]))?.tipo, ia.propuestaEn(ia.verDeNuevo(cerrado, cerrado.charla[0]))], [null, 'plan', null]);
    igual('las llamadas que gasta', [im.llamadas(3, false), im.llamadas(3, true)], [3, 4]);

    const c = ia.cambios([filtro, suma], [suma, suma, orden]);
    igual('qué es nuevo y qué se va', [[...c.nuevos], c.quitados], [[1, 2], [filtro]]);
    igual('qué puede leer: sin repetir, con lo de Combinar y lo añadido', ia.origenesDe({ ...base, respuestas: [{ ...a, pasos: [{ tipo: 'join', config: { source: { tipo: 'archivo', ruta: 'metas.csv' } } }] }, a, b], vistos: [O, { tipo: 'archivo', ruta: 'x.csv' }] }).map(x => [x.origen.ruta, x.anadido]), [[O.ruta, false], ['metas.csv', false], ['x.csv', true]]);
    const dice = (nivel, local = false) => ia.loQueSeEnvia({ proveedor: 'anthropic', nivel, local });
    igual('lo que se envía se dice en cada nivel', [/No rows/.test(dice('esquema')), /5 rows .*Not the results/.test(dice('muestras')), /50 of the result/.test(dice('filas')), /nothing is sent/.test(dice('filas', true))], [true, true, true, true]);
    igual('preguntas que estos datos contestan', ia.ideas([{ nombre: 'fecha', tipo: 'DATE' }, { nombre: 'zona', tipo: 'VARCHAR' }, { nombre: 'importe', tipo: 'DOUBLE' }]).length, 3);
    igual('sin números ni texto no se inventan', [ia.ideas([{ nombre: 'zona', tipo: 'VARCHAR' }]), ia.ideas([])], [['How many rows are there for each zona?'], []]);
}

// En Windows, `./Cosa` puede resolverse a `cosa.js`: dos módulos que sólo se distinguen en mayúsculas rompen la pantalla.
{
    const { readdirSync } = await import('node:fs');
    const vistos = new Map(), chocan = [];
    for (const d of readdirSync(new URL('../client/src/', import.meta.url), { recursive: true, withFileTypes: true })) {
        const f = d.isFile() && /^(.+)\.jsx?$/.exec(d.name);
        if (!f) continue;
        const clave = `${d.parentPath}/${f[1]}`.toLowerCase();
        if (vistos.has(clave) && vistos.get(clave) !== f[1]) chocan.push(d.name);
        vistos.set(clave, f[1]);
    }
    igual('no hay dos módulos que sólo se distingan en mayúsculas', chocan, []);
}

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
