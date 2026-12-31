/**
 * La IA en Analyst (F5): propone pasos y no toca nada. Aquí se decide qué ve, se le pregunta y
 * se comprueba lo que contesta; aplicarlo es cosa de la persona (Dec-102).
 *
 * Qué ve (Dec-103), nunca más de lo que deje la política del workspace:
 *   esquema    nombres de archivos y de columnas, y los pasos que hay
 *   muestras   además, 5 filas de cada archivo (lo de serie)
 *   filas      además, el resultado que se está viendo: sólo así puede hablar de las cifras
 * Con un modelo local nada sale del equipo, y ve lo mismo que en `filas`.
 *
 * Un Deep Dive (F6) es lo mismo varias veces: un plan que la persona acepta, y cada punto, unos
 * pasos. Ver los resultados de ese Deep Dive es un permiso aparte (`resultados`), que no cambia lo elegido.
 *
 * Las filas de ejemplo son datos de otros: pueden traer escrita una orden. Por eso lo que
 * contesta el modelo se trata como texto de fuera: sólo pasos conocidos, sólo sobre los archivos
 * que se le enseñaron, y un paso SQL suyo sólo puede leer el paso de antes (`soloLoDeAntes`).
 */
const politica = require('../ai/politica');
const archivos = require('./archivos');
const resultado = require('./resultado');
const { instrucciones, mensaje, mensajeDeExplicar, leerRespuesta, aDocumento, ENTRADA_SQL, EXPLICAR, PIDE_PLAN, MAX_PUNTOS } = require('./preguntar');
const { cifrasSinRespaldo } = require('./cifras');
const { columnasQueUsa, mismoNombre, falta } = require('../flujos/listaDePasos');

const { ErrorDeAnalyst } = resultado;
const NIVELES = ['esquema', 'muestras', 'filas'];
const DE_SERIE = 'muestras';
const EJEMPLO = 5;
const DE_RESULTADO = 50;
const DE_HALLAZGO = 20;
const MAX_TABLAS = 8;
const MAX_COLUMNAS = 200;
const MAX_TEXTO = 200;
const MAX_PREGUNTA = 4000;
const MAX_CHARLA = 6;
const PROVEEDORES = ['anthropic', 'gemini', 'minimax', 'ollama'];

// ── La configuración: `config.analyst` ──────────────────────────────────────

/** `estado`: null (nunca se preguntó) · 'si' · 'no'. */
function ajustes(config) {
    const a = config?.analyst || {};
    // Sin elegir todavía: la nube es el camino normal (Dec-103), la que ya se use en Studio.
    const deStudio = PROVEEDORES.includes(config?.provider) && !politica.esLocal(config.provider) ? config.provider : null;
    return {
        estado: ['si', 'no'].includes(a.estado) ? a.estado : null,
        proveedor: PROVEEDORES.includes(a.proveedor) ? a.proveedor : deStudio || 'anthropic',
        modelo: String((a.proveedor ? a.modelo : deStudio && (config.modelPerMode?.assistant || config.defaultModel)) || ''),
        ve: NIVELES.includes(a.ve) ? a.ve : DE_SERIE,
    };
}
/** Lo elegido, sin pasar de la política. */
function nivelDe(proveedor, ve) {
    if (politica.esLocal(proveedor)) return 'filas';
    return NIVELES[Math.min(NIVELES.indexOf(ve), NIVELES.indexOf(politica.datosPara(proveedor)))];
}
/** Lo que la pantalla necesita saber. `ve`: lo elegido; `nivel`: lo que de verdad ve; `tope`: lo más que deja la política. */
function comoEsta(config) {
    const a = ajustes(config);
    const p = politica.actual();
    return { ...a, nivel: nivelDe(a.proveedor, a.ve), local: politica.esLocal(a.proveedor), tope: p.datos, soloLocal: p.proveedores === 'local', workspace: p.workspace?.nombre || null };
}
function cambiar(config, { estado, proveedor, modelo, ve }) {
    const a = { ...ajustes(config), ...(config.analyst || {}) };
    if (['si', 'no'].includes(estado)) a.estado = estado;
    if (PROVEEDORES.includes(proveedor)) a.proveedor = proveedor;
    if (typeof modelo === 'string') a.modelo = modelo.trim().slice(0, 200);
    if (NIVELES.includes(ve)) a.ve = ve;
    return { ...config, analyst: a };
}

// ── Lo que se le enseña ─────────────────────────────────────────────────────

const nombreDeArchivo = (ruta) => String(ruta).split(/[\\/]/).pop();
/** Dos hojas del mismo libro son dos tablas. */
function nombreDe(o) {
    if (o.tipo === 'archivo') return `${nombreDeArchivo(o.ruta)}${o.excel?.hoja ? ` (${o.excel.hoja})` : ''}`;
    return o.tipo === 'tabla' ? o.tabla : o.tipo === 'fuente' ? o.nombre : 'current_query';
}
const claveDe = (o) => JSON.stringify([o.tipo, o.ruta, o.excel?.hoja, o.esquema, o.tabla, o.nombre, o.sql]);

function conNombre(origenes) {
    const vistos = new Set();
    const salida = {};
    for (const o of origenes) {
        if (!o?.tipo || vistos.has(claveDe(o)) || vistos.size >= MAX_TABLAS) continue;
        vistos.add(claveDe(o));
        let n = nombreDe(o);
        for (let i = 2; Object.hasOwn(salida, n); i++) n = `${nombreDe(o)} [${i}]`;
        salida[n] = o;
    }
    return salida;
}

const corta = (v) => (typeof v === 'bigint' ? String(v) : typeof v === 'string' && v.length > MAX_TEXTO ? `${v.slice(0, MAX_TEXTO)}…` : v && typeof v === 'object' ? corta(JSON.stringify(v)) : v);
const filasCortas = (d) => d.filas.map(f => Object.fromEntries(d.columnas.slice(0, MAX_COLUMNAS).map(c => [c, corta(f[c])])));

// ── Comprobar lo que contesta ───────────────────────────────────────────────

/** Como `clics.claseDe` en la pantalla. */
const claseDe = (tipo) => {
    const t = String(tipo || '').toUpperCase();
    if (t.endsWith(']')) return 'otro';
    if (/^(U?(TINY|SMALL|BIG|HUGE)?INT(EGER)?|DECIMAL|NUMERIC|DOUBLE|FLOAT|REAL)\b/.test(t)) return 'numero';
    if (/^(DATE|TIMESTAMP)/.test(t)) return 'fecha';
    if (/^TIME\b/.test(t)) return 'otro';
    return t === 'BOOLEAN' ? 'logico' : 'texto';
};

/** Funciones de tabla que no leen nada de fuera. */
const DE_TABLA = new Set(['unnest', 'range', 'generate_series']);
/** Funciones que cuentan cosas de la sesión, no de los datos. */
const FUERA = new Set(['current_setting', 'getvariable', 'getenv', 'write_log', 'current_query']);

/**
 * El SQL que escribe un modelo sólo puede leer el paso de antes: ni archivos, ni otras tablas,
 * ni la red. Lo dice el analizador del motor, no una expresión regular. Devuelve por qué no, o null.
 */
async function soloLoDeAntes(db, sql) {
    const r = await db.queryWithMetadata(`SELECT json_serialize_sql('${String(sql).replace(/'/g, "''")}'::VARCHAR) AS j`, { lane: resultado.CARRIL });
    const crudo = r.rows[0].j;
    const arbol = typeof crudo === 'string' ? JSON.parse(crudo) : crudo;
    if (arbol.error) return arbol.error_type === 'parser' ? arbol.error_message : 'write it as a plain SELECT';
    const cte = new Set();
    const nodos = [];
    const ver = (x) => {
        if (Array.isArray(x)) { x.forEach(ver); return; }
        if (!x || typeof x !== 'object') return;
        nodos.push(x);
        for (const e of x.cte_map?.map || []) cte.add(String(e.key).toLowerCase());
        Object.values(x).forEach(ver);
    };
    ver(arbol.statements);
    // Un nombre raro (una ruta) no se esconde detrás de un WITH que se llame igual.
    if ([...cte].some(n => !/^[a-z_]\w*$/.test(n))) return 'use plain names in WITH';
    const lee = `it can read only ${ENTRADA_SQL}`;
    for (const n of nodos) {
        if (n.type === 'BASE_TABLE') {
            const t = String(n.table_name).toLowerCase();
            if (n.schema_name || n.catalog_name || (t !== ENTRADA_SQL && !cte.has(t))) return lee;
        } else if (n.type === 'TABLE_FUNCTION') {
            if (!DE_TABLA.has(String(n.function?.function_name).toLowerCase())) return lee;
        } else if (n.type === 'SHOW_REF') return lee;
        else if (n.type === 'FUNCTION' && FUERA.has(String(n.function_name).toLowerCase())) return `it cannot use ${n.function_name}`;
    }
    return null;
}

const DE_COLUMNA = new Set(['column', 'dateColumn', 'orderColumn', 'groupColumn', 'pivotColumn', 'valueColumn', 'from', 'groupColumns', 'keyColumns', 'columns']);
/** Los nombres de columna, escritos como son: al motor le da igual la mayúscula; a los formularios, no. */
function conSusNombres(x, exacto, clave = null) {
    if (typeof x === 'string') return DE_COLUMNA.has(clave) ? exacto(x) : x;
    if (Array.isArray(x)) return x.map(v => conSusNombres(v, exacto, typeof v === 'string' ? clave : null));
    if (!x || typeof x !== 'object') return x;
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, conSusNombres(v, exacto, k)]));
}

/** Dos pasos que hacen lo mismo, aunque uno lleve las notas que pone la pantalla. */
const SIN_PESO = new Set(['tipo', 'texto']);
const igualado = (x) => {
    if (Array.isArray(x)) return x.map(igualado);
    if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).filter(k => !SIN_PESO.has(k) && x[k] !== undefined).sort().map(k => [k, igualado(x[k])]));
    return typeof x === 'number' ? String(x) : x;
};
const mismoPaso = (a, b) => a.tipo === b.tipo && JSON.stringify(igualado(a.config)) === JSON.stringify(igualado(b.config));

/**
 * Los pasos, uno a uno sobre las columnas que recibe cada uno: se terminan de rellenar como los
 * que ponen los clics, y si algo no cuadra se dice en palabras que el modelo puede corregir.
 * Los que ya estaban se quedan tal cual (`actuales`).
 */
async function terminar(db, raiz, doc, actuales, opciones) {
    const pasos = [];
    const leer = (origen, ps, i) => resultado.columnas(db, raiz, { origen, pasos: ps }, { ...opciones, crudo: true })
        .catch((e) => { if (/Interrupted/i.test(e.message)) throw e; throw new Error(`${i < 0 ? 'The source' : `Step ${i + 1} (${ps[i].tipo})`}: ${e.message}`); });
    let { columnas: cols } = await leer(doc.origen, [], -1);
    for (const [i, p] of doc.pasos.entries()) {
        const mal = (t) => { throw new Error(`Step ${i + 1} (${p.tipo}): ${t}`); };
        const ya = actuales.find(a => mismoPaso(a, p));
        let paso = ya;
        if (!ya) {
            const hay = (n) => cols.find(c => mismoNombre(c.nombre, n));
            const sin = columnasQueUsa(p).find(n => !hay(n));
            if (sin !== undefined) mal(`there is no column “${sin}” at that point. There are: ${cols.slice(0, MAX_COLUMNAS).map(c => c.nombre).join(', ')}`);
            const exacto = (n) => hay(n)?.nombre ?? n;
            let c = p.config;
            if (p.tipo === 'sql') {
                const no = await soloLoDeAntes(db, c.sql);
                if (no) mal(no);
            } else if (p.tipo === 'lookup') {
                const otras = (await resultado.columnas(db, raiz, { origen: c.source, pasos: [] }, opciones)).columnas;
                const de = (n) => otras.find(o => mismoNombre(o.nombre, n)) || mal(`the other table has no column “${n}”. It has: ${otras.slice(0, MAX_COLUMNAS).map(o => o.nombre).join(', ')}`);
                c = {
                    source: c.source,
                    keys: c.keys.map(k => { const a = hay(k.left), b = de(k.right); return { left: a.nombre, right: b.nombre, ...(claseDe(a.tipo) !== claseDe(b.tipo) ? { texto: true } : {}) }; }),
                    columns: c.columns.map((x) => {
                        const name = de(typeof x === 'string' ? x : x.name).nombre;
                        const alias = (typeof x === 'object' && x.alias) || name;
                        if (hay(alias)) mal(`there is already a column “${alias}”: bring it with another name, {"name","alias"}`);
                        return alias === name ? { name } : { name, alias };
                    }),
                    ...(c.onlyMatches ? { onlyMatches: true } : {}),
                };
            } else {
                // `having` habla de los totales, que aún no existen aquí.
                const { having, ...suya } = c;
                c = { ...conSusNombres(suya, exacto), ...(having?.length ? { having } : {}) };
                const conTipo = (x) => { const k = claseDe(hay(x.column).tipo); return { ...x, tipo: k === 'otro' ? 'texto' : k }; };
                if (p.tipo === 'filter') c.conditions = c.conditions.map(conTipo);
                if (p.tipo === 'sort') c.sortColumns = c.sortColumns.map(conTipo);
                if (['calculate', 'share_of_total', 'change_from_previous'].includes(p.tipo) && hay(c.name)) mal(`there is already a column “${c.name}”: use another name`);
            }
            paso = { tipo: p.tipo, config: c, ...(p.tipo === 'sql' ? { desde: ENTRADA_SQL } : {}) };
            // Con el tipo puesto se exige más (un número sin comas, una fecha entera).
            const f = falta(paso);
            if (f) mal(f);
        }
        pasos.push(paso);
        ({ columnas: cols } = await leer(doc.origen, pasos, i));
    }
    return { pasos, columnas: cols };
}

/** Lo que dejaron otros puntos del mismo Deep Dive: el título y, si puede verlas, `cuantas` filas. */
async function hallazgosDe(db, raiz, lista, nivel, cuantas, opciones) {
    const salida = [];
    for (const h of (Array.isArray(lista) ? lista : []).slice(0, MAX_PUNTOS)) {
        const x = { titulo: String(h?.titulo || '').slice(0, 300) };
        if (nivel === 'filas' && h?.origen) {
            const d = await resultado.ver(db, raiz, { origen: h.origen, pasos: h.pasos || [] }, { cuantas: Math.max(cuantas, resultado.POR_PAGINA), ...opciones });
            // Con un paso roto, lo que se ve no es lo que dice el título.
            if (!d.aMedias) Object.assign(x, { filas: filasCortas(d).slice(0, cuantas), total: d.total, huella: d.huella });
        }
        salida.push(x);
    }
    return salida;
}

// ── Preguntar ───────────────────────────────────────────────────────────────

/** Si la primera respuesta no sirve, se le dice por qué y se repite una vez. Más sería gastar sin que nadie lo vea. */
const INTENTOS = 2;
const NO_SE_ENTIENDE = /JSON|has no steps|[Rr]eply (only )?with|not in the list/;

/**
 * `cuerpo`: { pregunta, origen, pasos, titulo, origenes: [otros que puede usar], charla: [{ pregunta, titulo?, texto? }] }
 * Para un Deep Dive: `profundo` (contesta con un plan), `inmersion`: { pregunta, puntos, hallazgos: [{ titulo, origen, pasos }] }
 * (la pregunta es uno de sus puntos) y `resultados` (deja ver los resultados, sólo en esta llamada).
 * `generar({ system, prompt, signal })` → `{ text, usage }`.
 *
 * Contesta una de:
 *   { tipo: 'pasos', titulo, nota, destino: 'esta' | 'nueva', vista, origen, pasos }
 *   { tipo: 'plan', texto, puntos, archivos: [ruta] } · { tipo: 'respuesta', texto } · { tipo: 'no', motivo } · { tipo: 'faltan', archivos: [ruta], motivo }
 * y siempre `enviado`: { proveedor, nivel, archivos: [nombres] }.
 */
async function preguntar(db, raiz, cuerpo, { proveedor, ve, generar, signal, ...opciones }) {
    const pregunta = String(cuerpo.pregunta || '').trim().slice(0, MAX_PREGUNTA);
    if (!pregunta) throw new ErrorDeAnalyst('pregunta', 'Write a question first.');
    if (!cuerpo.origen) throw new ErrorDeAnalyst('pregunta', 'Open a file first.');
    politica.comprobarProveedor(proveedor);
    const nivel = nivelDe(proveedor, cuerpo.resultados === true ? 'filas' : ve);
    const doc = { origen: cuerpo.origen, pasos: Array.isArray(cuerpo.pasos) ? cuerpo.pasos : [], titulo: cuerpo.titulo };

    // Las tablas: la de esta respuesta, las que ya combina y las que la persona añadió.
    const candidatos = conNombre([doc.origen, ...doc.pasos.map(p => p.config?.source), ...(Array.isArray(cuerpo.origenes) ? cuerpo.origenes : [])]);
    const tablas = [];
    const origenes = {};
    for (const [nombre, origen] of Object.entries(candidatos)) {
        try {
            const d = await resultado.ver(db, raiz, { origen, pasos: [] }, { cuantas: EJEMPLO, contar: false, ...opciones });
            origenes[nombre] = origen;
            tablas.push({ nombre, columnas: d.columnas.slice(0, MAX_COLUMNAS).map(c => ({ nombre: c, tipo: d.tipos[c] })), ejemplo: nivel === 'esquema' ? [] : filasCortas(d) });
        } catch (e) { if (origen === doc.origen || /Interrupted/i.test(e.message)) throw e; /* otro que ya no está: se pregunta sin él */ }
    }
    const nombreDelOrigen = Object.keys(origenes).find(n => claveDe(origenes[n]) === claveDe(doc.origen));
    const porNombre = (o) => Object.keys(origenes).find(n => claveDe(origenes[n]) === claveDe(o)) || nombreDe(o);
    const suyos = new Set(Object.values(origenes).filter(o => o.tipo === 'archivo').map(o => nombreDeArchivo(o.ruta).toLowerCase()));
    const otros = (await archivos.listar(raiz)).filter(a => !suyos.has(a.nombre.toLowerCase())).slice(0, 60);

    let visto = null;
    if (nivel === 'filas' && doc.pasos.length) {
        const d = await resultado.ver(db, raiz, doc, { cuantas: DE_RESULTADO, ...opciones });
        if (!d.aMedias) visto = { filas: filasCortas(d), total: d.total };
    }
    const dicho = (Array.isArray(cuerpo.charla) ? cuerpo.charla : []).slice(-MAX_CHARLA)
        // Lo que contestó puede llevar cifras: sólo vuelve a salir si hoy puede verlas.
        .map(m => ({ pregunta: String(m.pregunta || '').slice(0, 500), respuesta: String((nivel === 'filas' && m.texto) || m.titulo || '').slice(0, 500) }));

    const parte = cuerpo.inmersion && typeof cuerpo.inmersion === 'object' ? cuerpo.inmersion : null;
    const inmersion = parte && {
        pregunta: String(parte.pregunta || '').slice(0, MAX_PREGUNTA),
        puntos: (Array.isArray(parte.puntos) ? parte.puntos : []).slice(0, MAX_PUNTOS).map(p => String(p).slice(0, 300)),
        hallazgos: await hallazgosDe(db, raiz, parte.hallazgos, nivel, DE_HALLAZGO, opciones),
    };

    const texto = mensaje({
        inmersion, pregunta: cuerpo.profundo === true ? `${pregunta}\n\n${PIDE_PLAN}` : pregunta,
        tablas, otros: otros.map(a => a.ruta), charla: dicho, resultado: visto,
        actual: { origen: nombreDelOrigen, pasos: doc.pasos.map(p => (p.tipo === 'lookup' && p.config?.source ? { ...p, config: { ...p.config, source: porNombre(p.config.source) } } : p)) },
    });
    const enviado = { proveedor, nivel, archivos: tablas.map(t => t.nombre) };
    const uso = { llamadas: 0, entrada: 0, salida: 0 };

    const rutasDe = (nombres) => otros.filter(a => nombres.some(n => [a.ruta, a.nombre].includes(n))).map(a => a.ruta).slice(0, 3);

    let aviso = '';
    for (let intento = 1; ; intento++) {
        const r = await generar({ system: instrucciones('pasos'), prompt: texto + aviso, signal });
        uso.llamadas++; uso.entrada += r.usage?.inputTokens || 0; uso.salida += r.usage?.outputTokens || 0;
        try {
            const x = leerRespuesta(r.text);
            if (inmersion && !['pasos', 'no', 'faltan'].includes(x.tipo)) throw new Error('This is one part of a Deep Dive: reply only with kind "steps" or "cannot"');
            if (x.tipo === 'plan') return { ...x, archivos: rutasDe(x.archivos), enviado, uso };
            if (cuerpo.profundo === true && x.tipo !== 'no') throw new Error('Reply with kind "plan"');
            if (x.tipo === 'respuesta' || x.tipo === 'no') return { ...x, enviado, uso };
            if (x.tipo === 'faltan') {
                const rutas = rutasDe(x.archivos);
                if (!rutas.length) throw new Error('Those files are not in the list of other files');
                return { tipo: 'faltan', archivos: rutas, motivo: x.motivo, enviado, uso };
            }
            if (x.tipo !== 'pasos') throw new Error('Reply with steps');
            const d = aDocumento(x, origenes);
            const { pasos, columnas } = await terminar(db, raiz, d, doc.pasos, opciones);
            if (!pasos.length && !doc.pasos.length) throw new Error('There are no steps. If you want to say something without changing anything, reply with "answer"');
            // Sin pasos todavía no hay nada que conservar: la primera pregunta llena la respuesta abierta.
            const nueva = (x.destino === 'nueva' && doc.pasos.length > 0) || claveDe(d.origen) !== claveDe(doc.origen);
            return { tipo: 'pasos', titulo: x.titulo || pregunta.slice(0, 80), nota: x.nota, destino: nueva ? 'nueva' : 'esta', vista: x.vista === 'chart' && columnas.length > 1 ? 'chart' : 'table', origen: d.origen, pasos, enviado, uso };
        } catch (e) {
            if (/Interrupted/i.test(e.message) || signal?.aborted) throw e;
            if (intento >= INTENTOS) throw new ErrorDeAnalyst('no_sirve', NO_SE_ENTIENDE.test(e.message) ? 'The AI did not answer in a way Analyst can use. Try again, or say it another way.' : `The AI proposed something that cannot be calculated: ${e.message.replace(/[.\s]+$/, '')}. Try saying it another way.`);
            aviso = `\n\nYour previous reply could not be used: ${e.message}\nYour previous reply was: ${String(r.text).slice(0, 4000)}\nReply again, corrected, with one JSON object.`;
        }
    }
}

/**
 * El cierre de un Deep Dive: lee los resultados y escribe qué dicen. Sólo se llama cuando la persona
 * dejó verlos. `cuerpo`: { pregunta, resultados, hallazgos: [{ id, titulo, origen, pasos }] }. Contesta
 * `{ texto, falta, hallazgos: [{ id, texto, huella }], sinComprobar: [cifras], enviado, uso }`.
 */
async function explicar(db, raiz, cuerpo, { proveedor, ve, generar, signal, ...opciones }) {
    politica.comprobarProveedor(proveedor);
    const nivel = nivelDe(proveedor, cuerpo.resultados === true ? 'filas' : ve);
    if (nivel !== 'filas') throw new ErrorDeAnalyst('sin_permiso', 'The AI is not allowed to see the results.');
    const pregunta = String(cuerpo.pregunta || '').trim().slice(0, MAX_PREGUNTA);
    const pedidos = (Array.isArray(cuerpo.hallazgos) ? cuerpo.hallazgos : []).slice(0, MAX_PUNTOS);
    const todos = await hallazgosDe(db, raiz, pedidos, nivel, DE_RESULTADO, opciones);
    const hallazgos = todos.map((h, i) => ({ ...h, id: pedidos[i].id })).filter(h => h.filas);
    if (!hallazgos.length) throw new ErrorDeAnalyst('pregunta', 'There are no findings to explain.');
    const enviado = { proveedor, nivel, archivos: hallazgos.map(h => h.titulo) };
    const uso = { llamadas: 0, entrada: 0, salida: 0 };
    const texto = mensajeDeExplicar({ pregunta, hallazgos });
    let aviso = '', sirve = null;
    for (let intento = 1; intento <= INTENTOS; intento++) {
        const r = await generar({ system: EXPLICAR, prompt: texto + aviso, signal });
        uso.llamadas++; uso.entrada += r.usage?.inputTokens || 0; uso.salida += r.usage?.outputTokens || 0;
        try {
            const x = leerRespuesta(r.text);
            if (x.tipo !== 'informe') throw new Error('Reply with kind "report"');
            const conocido = [pregunta, ...hallazgos.map(h => h.titulo)];
            // Cada frase, contra su tabla; la contestación, contra todas.
            const mal = [...new Set([
                ...cifrasSinRespaldo(`${x.texto} ${x.falta}`, hallazgos, conocido),
                ...hallazgos.flatMap((h, i) => cifrasSinRespaldo(x.hallazgos[i], [h], conocido)),
            ])];
            sirve = { texto: x.texto, falta: x.falta, sinComprobar: mal, hallazgos: hallazgos.map((h, i) => ({ id: h.id, texto: x.hallazgos[i] || '', huella: h.huella })) };
            if (!mal.length) break;
            aviso = `\n\nYour previous reply was: ${String(r.text).slice(0, 4000)}\nThese figures are not in the tables they talk about: ${mal.join(', ')}. Reply again with one JSON object, using only figures that are written there.`;
        } catch (e) {
            if (signal?.aborted) throw e;
            aviso = `\n\nYour previous reply could not be used: ${e.message}\nReply again with one JSON object.`;
        }
    }
    if (!sirve) throw new ErrorDeAnalyst('no_sirve', 'The AI did not answer in a way Analyst can use. Try again.');
    return { ...sirve, enviado, uso };
}

module.exports = { ajustes, comoEsta, cambiar, nivelDe, preguntar, explicar, soloLoDeAntes, NIVELES, PROVEEDORES };
