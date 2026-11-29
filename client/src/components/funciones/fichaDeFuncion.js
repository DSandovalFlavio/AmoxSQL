/**
 * La ficha de una función (Functions, 6.0.2): qué se enseña de ella y con qué
 * forma, según CUÁNTO trae. Pura, sin React: `scripts/probarFichaDeFuncion.mjs`.
 *
 * Medido sobre el catálogo (1 173 funciones): el 55 % sólo trae nombre y tipos,
 * el 38 % una frase del motor, el 7 % documentación propia y 5 son «ricas»
 * (read_csv, read_json…: decenas de parámetros, tabla de opciones, ejemplos).
 * Por eso no hay una forma fija: las ricas van en pestañas y el resto apilado,
 * midiendo lo que trae. Ver docs/dev/mockup_detalle_funciones.html.
 */

const limpiarSnippet = (s) => s.replace(/\$\{\d+:([^}]*)\}/g, '$1').replace(/\$\{?\d+\}?/g, '');

/** Los parámetros del motor, en orden: [{ nombre, tipo }]. */
export function parametrosDelMotor(fn) {
    const nombres = Array.isArray(fn?.parameters) ? fn.parameters : [];
    const tipos = Array.isArray(fn?.parameter_types) ? fn.parameter_types : [];
    const n = Math.max(nombres.length, tipos.length);
    const out = [];
    for (let i = 0; i < n; i++) {
        const nombre = nombres[i] || '';
        const tipo = tipos[i] || '';
        if (!nombre && !tipo) continue;
        out.push({ nombre: nombre || `arg${i + 1}`, tipo });
    }
    return out;
}

const quitarComillas = (s) => s.trim().replace(/^`+|`+$/g, '').trim();

/**
 * Lee el `doc` (Markdown) de una función documentada y lo separa en piezas:
 * la firma escrita a mano (`**read_csv**(path, ...options)`), la primera frase,
 * la tabla de parámetros importantes, las listas de valores («Valid parts:
 * `year`, `month`»), los bloques de SQL y lo que quede de texto.
 */
export function leerDoc(doc, nombre = '') {
    const out = { firma: null, resumen: '', texto: '', clave: [], valores: [], ejemplos: [] };
    if (!doc) return out;
    let t = String(doc).replace(/\r\n/g, '\n');

    t = t.replace(/```[a-z]*\n?([\s\S]*?)```/gi, (_, code) => { out.ejemplos.push(code.trim()); return ''; });

    const firma = /^\s*\*\*([\w.]+)\*\*\s*\(([^)\n]*)\)\s*(?:\n|$)/.exec(t);
    if (firma && (!nombre || firma[1] === nombre)) {
        out.firma = { nombre: firma[1], args: firma[2].trim() };
        t = t.slice(firma[0].length);
    }

    // La tabla «Key Parameters» (en el doc va sin línea en blanco antes, por eso
    // se pintaba como un borde vacío): se lee aquí y no se pinta como Markdown.
    const lineas = t.split('\n');
    const resto = [];
    for (let i = 0; i < lineas.length; i++) {
        const l = lineas[i];
        if (/^\s*\|/.test(l) && i + 1 < lineas.length && /^\s*\|[\s:|-]+\|\s*$/.test(lineas[i + 1])) {
            const cab = l.split('|').slice(1, -1).map(c => c.trim().toLowerCase());
            const col = (re) => cab.findIndex(c => re.test(c));
            const iN = col(/param|name|option/), iT = col(/type/), iD = col(/default/), iX = col(/desc/);
            i += 2;
            while (i < lineas.length && /^\s*\|/.test(lineas[i])) {
                const c = lineas[i].split('|').slice(1, -1).map(x => x.trim());
                const nombreP = quitarComillas(c[iN >= 0 ? iN : 0] || '');
                if (nombreP) out.clave.push({
                    nombre: nombreP,
                    tipo: iT >= 0 ? quitarComillas(c[iT] || '') : '',
                    porDefecto: iD >= 0 ? quitarComillas(c[iD] || '') : '',
                    descripcion: iX >= 0 ? (c[iX] || '').trim() : '',
                });
                i++;
            }
            i--;
            // El título que la anunciaba («**Key Parameters:**») sobra sin ella.
            while (resto.length && /^\s*(\*\*[^*]+:\*\*|)\s*$/.test(resto[resto.length - 1])) resto.pop();
            continue;
        }
        const valores = /^\s*([A-Z][\w ]{1,30}):\s*((?:`[^`]+`\s*,?\s*)+)$/.exec(l);
        if (valores) {
            out.valores.push({ etiqueta: valores[1].trim(), valores: [...valores[2].matchAll(/`([^`]+)`/g)].map(m => m[1]) });
            continue;
        }
        resto.push(l);
    }
    const parrafos = resto.join('\n').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
        // 629 docs generados dicen sólo «`x` function.»: eso no es un resumen.
        .filter(p => !/^`?[\w.]+`?\s+function\.?$/i.test(p));
    out.resumen = parrafos.shift() || '';
    out.texto = parrafos.join('\n\n');
    return out;
}

/** El SQL de los ejemplos que vienen fuera del doc (string u objeto). */
function ejemplosSueltos(fn) {
    return (Array.isArray(fn?.examples) ? fn.examples : [])
        .map(ex => (typeof ex === 'string' ? ex : (ex?.query || ex?.sql || ex?.code || '')))
        .map(s => String(s).trim())
        .filter(Boolean);
}

/** Un ejemplo con título si su primera línea es un comentario `-- …`. */
function conTitulo(sql) {
    const m = /^--\s*(.+)\n([\s\S]+)$/.exec(sql);
    return m ? { titulo: m[1].trim(), sql: m[2].trim() } : { titulo: '', sql };
}

/**
 * Cómo se usa, cuando la función no trae ejemplo: una plantilla por su tipo.
 * La interfaz la rotula «template», para no hacerla pasar por un ejemplo real.
 */
export function plantillaDeUso(fn, params = parametrosDelMotor(fn)) {
    const nombre = fn?.function_name || 'f';
    const args = params.length <= 4 ? params.map(p => p.nombre).join(', ') : `${params[0]?.nombre || ''}`;
    const tipo = fn?.function_type;
    if (tipo === 'table' || tipo === 'table_macro') return { titulo: 'In a FROM', sql: `SELECT *\nFROM ${nombre}(${args})` };
    if (tipo === 'pragma') return { titulo: 'Run it on its own', sql: `PRAGMA ${nombre}(${args})` };
    if (tipo === 'aggregate') {
        return { titulo: 'With GROUP BY', sql: `SELECT category,\n       ${nombre}(${args || 'column'})\nFROM my_table\nGROUP BY category` };
    }
    return { titulo: 'In a SELECT', sql: `SELECT ${nombre}(${args})\nFROM my_table` };
}

/** Funciones parecidas: el mismo prefijo primero, luego la misma categoría. */
export function parecidas(fn, todas = [], n = 4) {
    if (!fn) return [];
    const nombre = fn.function_name;
    const prefijo = nombre.includes('_') ? nombre.split('_')[0] + '_' : null;
    const out = [];
    const tomar = (f) => { if (out.length < n && f.function_name !== nombre && !out.includes(f)) out.push(f); };
    if (prefijo) todas.filter(f => f.function_name.startsWith(prefijo)).forEach(tomar);
    if (fn.category) todas.filter(f => f.category === fn.category && f.documented).forEach(tomar);
    return out;
}

/**
 * Todo lo que el detalle enseña de una función, y con qué forma:
 * `rica` (pestañas, 75 % del panel) o `apilada` (una columna que mide lo que trae).
 */
export function fichaDeFuncion(fn, todas = []) {
    if (!fn) return null;
    const motor = parametrosDelMotor(fn);
    const doc = leerDoc(fn.doc, fn.function_name);

    const firmaArgs = doc.firma?.args
        ?? (motor.length ? (motor.length <= 4 ? motor.map(p => p.nombre).join(', ') : `${motor.slice(0, 3).map(p => p.nombre).join(', ')}, …`)
            : (fn.snippet && /\(/.test(fn.snippet) ? (/\(([^)]*)\)/.exec(limpiarSnippet(fn.snippet))?.[1] || '') : ''));
    // Lo que se copia: una llamada para rellenar, no 40 nombres de parámetro.
    const llamada = fn.snippet && /\(/.test(fn.snippet) ? limpiarSnippet(fn.snippet)
        : motor.length && motor.length <= 4 ? `${fn.function_name}(${motor.map(p => p.nombre).join(', ')})`
        : `${fn.function_name}()`;

    const tipoDe = new Map(motor.map(p => [p.nombre.toLowerCase(), p.tipo]));
    // Sólo cuenta como «los que usarás» una tabla que dice algo (para qué sirve
    // o su valor por defecto); la generada, «| Name | Type |», repite al motor.
    const dicenAlgo = doc.clave.some(p => p.descripcion || p.porDefecto);
    const clave = dicenAlgo ? doc.clave.map(p => ({ ...p, tipo: p.tipo || tipoDe.get(p.nombre.toLowerCase()) || '' })) : [];
    const enClave = new Set(clave.map(p => p.nombre.toLowerCase()));
    const otros = motor.filter(p => !enClave.has(p.nombre.toLowerCase()));

    const ejemplos = [...doc.ejemplos, ...ejemplosSueltos(fn)]
        .filter((s, i, a) => a.indexOf(s) === i)
        .map(conTitulo);

    const resumen = doc.resumen || String(fn.description || '').trim();
    const devuelve = fn.function_type === 'table' || fn.function_type === 'table_macro' ? 'table'
        : (fn.return_type ? String(fn.return_type).toLowerCase() : '');

    const rica = motor.length > 10 || clave.length > 5 || ejemplos.length >= 3;
    return {
        forma: rica ? 'rica' : 'apilada',
        nombre: fn.function_name,
        tipo: fn.function_type || '',
        categoria: fn.category || '',
        resumen,
        texto: doc.texto,
        firma: { nombre: fn.function_name, args: firmaArgs },
        devuelve,
        llamada,
        parametros: { clave, otros, total: clave.length + otros.length },
        valores: doc.valores,
        ejemplos,
        plantilla: ejemplos.length ? null : plantillaDeUso(fn, motor),
        parecidas: parecidas(fn, todas),
    };
}

const PALABRAS = new Set(('select from where group by order having limit offset as and or not in is null true false case when then else end ' +
    'join left right inner outer full cross on using with union all distinct over partition rows range between asc desc ' +
    'create table view replace insert into values update set delete pragma call install load copy to describe summarize qualify ' +
    'window filter exclude like ilike similar cast try_cast interval').split(' '));

/**
 * Colores para un ejemplo corto de SQL: [{ texto, clase }] con clase
 * `k` (palabra clave), `s` (texto), `n` (número), `f` (función), `c` (comentario) o ''.
 * Sin dependencias: Monaco no se carga para pintar tres líneas.
 */
export function resaltarSql(sql) {
    const out = [];
    const re = /(--[^\n]*)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w]*)(\s*\()?|(\s+|[^\sA-Za-z_'\d-]+|[\s\S])/g;
    let m;
    while ((m = re.exec(sql))) {
        if (m[1]) out.push({ texto: m[1], clase: 'c' });
        else if (m[2]) out.push({ texto: m[2], clase: 's' });
        else if (m[3]) out.push({ texto: m[3], clase: 'n' });
        else if (m[4]) {
            const kw = PALABRAS.has(m[4].toLowerCase());
            out.push({ texto: m[4], clase: m[5] && !kw ? 'f' : kw ? 'k' : '' });
            if (m[5]) out.push({ texto: m[5], clase: '' });
        } else out.push({ texto: m[0], clase: '' });
    }
    return out;
}
