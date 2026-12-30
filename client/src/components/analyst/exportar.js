/**
 * La sesión, en otros formatos (F3, Dec-104). Sin IA: los pasos ya dicen qué se hizo.
 *
 * El servidor da el SQL de cada respuesta (`server/analyst/exportar.js`); aquí se monta el texto
 * con los mismos escritores que usan el notebook y Report Flow. Puro: lo prueban
 * `scripts/probarAnalystCliente.mjs` y `probarAnalystExportar.mjs`.
 */
import { escribirCuaderno } from '../../utils/cuadernoFile.js';
import { buildSlideRaw } from '../../utils/deckTemplates.js';
import { serializeDeck } from '../../utils/deckParser.js';
import { esNumerica, textoDeCelda } from '../../utils/celda.js';
import { nombreDeOrigen } from './modelo.js';

export const FILAS_DE_LAMINA = 10;
export const COLUMNAS_DE_LAMINA = 8;
export const FILAS_DE_INFORME = 50;

/** Un texto de la persona dentro de un markdown, sin que un `*` o un `<` signifiquen otra cosa. */
export const enMarkdown = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().replace(/[\\`*<[\]|~]/g, '\\$&');
/** El SQL que se lee, sin el comentario del final donde viajan los pasos. */
export const sinPasos = (sql) => String(sql).split('\n/* amoxsql:analyst')[0].trim();
const lista = (xs) => xs.map((x, i) => `${i + 1}. ${enMarkdown(x)}`).join('\n');

/** La contestación de un Deep Dive, con quién la escribió y las cifras que no se encontraron. */
const deInmersion = (i, nivel) => [`${nivel} ${enMarkdown(i.pregunta)}`, enMarkdown(i.texto), i.falta && enMarkdown(i.falta),
    `*Written by the AI from the results that follow.${i.sinComprobar.length ? ` Not found in them: ${i.sinComprobar.map(enMarkdown).join(', ')}.` : ''}*`].filter(Boolean).join('\n\n');

/** De dónde sale una respuesta, en una línea. `madre`: el título de la que continúa, si también va. */
const deDonde = (x, madre) => (madre ? `Starts from “${enMarkdown(madre)}”.` : `From ${enMarkdown(nombreDeOrigen(x.origen))}.`);

/**
 * El notebook: por respuesta, su título y sus pasos en palabras, y una celda que se llama como ella.
 * `respuestas`: las del servidor con su `origen` y, si se ve como gráfico, `grafico` (claves de Story Flow).
 * `dicho` e `inmersion`, si vienen: lo que un Deep Dive dijo de ella (`inmersion.paraExportar`).
 * Devuelve `{ texto, estado }`; `estado` es el `.sqlnb.state.json` (null si no hay ningún gráfico).
 */
export function aNotebook({ titulo, respuestas }) {
    const porCelda = new Map(respuestas.map(x => [x.nombre, x.titulo]));
    const celdas = [{ tipo: 'texto', contenido: `# ${enMarkdown(titulo)}` }];
    const estado = {};
    for (const x of respuestas) {
        if (x.inmersion) celdas.push({ tipo: 'texto', contenido: deInmersion(x.inmersion, '##') });
        celdas.push({ tipo: 'texto', contenido: [`## ${enMarkdown(x.titulo)}`, x.dicho && enMarkdown(x.dicho), deDonde(x, x.lee && porCelda.get(x.lee)), lista(x.frases)].filter(Boolean).join('\n\n') });
        celdas.push({ tipo: 'sql', nombre: x.nombre, materializada: x.materializada, contenido: x.celda });
        if (x.grafico) estado[`n:${x.nombre}`] = { vista: 'chart', grafico: x.grafico };
    }
    return { texto: escribirCuaderno({ meta: { titulo }, celdas }), estado: Object.keys(estado).length ? { celdas: estado } : null };
}

/** Las primeras filas como tabla de markdown, con lo que se dejó fuera dicho debajo. */
export function tablaEnMarkdown(datos, filas = FILAS_DE_LAMINA, columnas = COLUMNAS_DE_LAMINA) {
    const cols = datos.columnas.slice(0, columnas);
    const cuerpo = datos.filas.slice(0, filas);
    if (!cuerpo.length) return '*No rows.*';
    const fila = (xs) => `| ${xs.join(' | ')} |`;
    const total = datos.total ?? null;
    const fuera = [
        total === null ? (datos.hayMas || datos.filas.length > filas) && `the first ${cuerpo.length} rows` : total > cuerpo.length && `${cuerpo.length} of ${total.toLocaleString('en-US')} rows`,
        datos.columnas.length > cols.length && `${cols.length} of ${datos.columnas.length} columns`,
    ].filter(Boolean);
    return [
        [fila(cols.map(enMarkdown)), fila(cols.map(c => (esNumerica(datos.tipos[c]) ? '---:' : '---'))),
            ...cuerpo.map(f => fila(cols.map(c => enMarkdown(textoDeCelda(f[c], datos.tipos[c]) ?? '') || ' ')))].join('\n'),
        ...(fuera.length ? [`*Showing ${fuera.join(' and ')}.*`] : []),
    ].join('\n\n');
}

/**
 * El informe de Report Flow: portada y una lámina por respuesta; sus pasos van en las notas.
 * `respuestas` trae además `datos` (sus filas). `escribirGrafico(config)` da el texto de un `.amoxvis`.
 * Devuelve `{ texto, graficos: [{ ruta, texto }] }`.
 */
export function aDeck({ titulo, respuestas, graficos, escribirGrafico, fecha = new Date() }) {
    const archivos = [];
    const origenes = [...new Set(respuestas.map(x => nombreDeOrigen(x.origen)))].map(enMarkdown).join(', ');
    const laminas = [{ raw: buildSlideRaw({ layout: 'cover', prose: `# ${enMarkdown(titulo)}\n\n## ${origenes} · ${fecha.toLocaleDateString('en-US', { dateStyle: 'long' })}` }) }];
    for (const x of respuestas) {
        const notes = [`From ${nombreDeOrigen(x.origen)}.`, ...x.todas.map((f, i) => `${i + 1}. ${f}`)].join('\n');
        if (x.inmersion) laminas.push({ raw: buildSlideRaw({ layout: 'content', prose: deInmersion(x.inmersion, '##'), notes: 'The next slides show the results it is based on.' }) });
        const cabeza = [`## ${enMarkdown(x.titulo)}`, x.dicho && enMarkdown(x.dicho)].filter(Boolean).join('\n\n');
        if (x.grafico) {
            const ruta = `${graficos}_${archivos.length + 1}.amoxvis`;
            archivos.push({ ruta, texto: escribirGrafico({ ...x.grafico, query: x.consulta }) });
            laminas.push({ raw: buildSlideRaw({ layout: 'chart-full', prose: cabeza, chartSrc: ruta, notes }) });
        } else laminas.push({ raw: buildSlideRaw({ layout: 'content', prose: `${cabeza}\n\n${tablaEnMarkdown(x.datos)}`, notes }) });
    }
    return { texto: serializeDeck(['---', `title: ${JSON.stringify(titulo)}`, 'theme: dark', 'aspect: "16:9"', '---'].join('\n'), laminas), graficos: archivos };
}

/**
 * Lo que `generateWordReport` necesita: `{ celdas, resultados }`. La figura llega ya dibujada
 * (`figura`), y los valores, como se leen en la tabla.
 */
export function aWord({ respuestas }) {
    const celdas = [];
    const resultados = {};
    for (const x of respuestas) {
        if (x.inmersion) celdas.push({ id: `${x.id}-i`, type: 'markdown', content: deInmersion(x.inmersion, '##') });
        celdas.push({ id: `${x.id}-t`, type: 'markdown', content: [`## ${enMarkdown(x.titulo)}`, x.dicho && enMarkdown(x.dicho)].filter(Boolean).join('\n\n') });
        const { datos } = x;
        celdas.push(datos.filas.length ? { id: x.id, type: 'code', content: '' } : { id: x.id, type: 'markdown', content: '*No rows.*' });
        resultados[x.id] = {
            data: datos.filas.slice(0, FILAS_DE_INFORME).map(f => Object.fromEntries(datos.columnas.map(c => [c, textoDeCelda(f[c], datos.tipos[c]) ?? '']))),
            total: datos.total ?? datos.filas.length, derecha: datos.columnas.filter(c => esNumerica(datos.tipos[c])),
            ...(x.figura ? { figura: x.figura } : {}),
        };
        celdas.push({ id: `${x.id}-p`, type: 'markdown', content: [`**How this was calculated.** From ${enMarkdown(nombreDeOrigen(x.origen))}.`, lista(x.todas)].filter(Boolean).join('\n\n') });
    }
    return { celdas, resultados };
}

/** Un `.sql` por respuesta, que Analyst vuelve a abrir como pasos: suelto si es una, en su carpeta si son varias. */
export function aSql({ base, respuestas }) {
    if (respuestas.length === 1) return [{ ruta: `${base}.sql`, texto: respuestas[0].archivo }];
    const usados = new Set();
    return respuestas.map((x) => {
        // eslint-disable-next-line no-control-regex
        const n = x.titulo.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '') || 'Untitled';
        let libre = n;
        for (let k = 2; usados.has(libre.toLowerCase()); k++) libre = `${n} ${k}`;
        usados.add(libre.toLowerCase());
        return { ruta: `${base}/${libre}.sql`, texto: x.archivo };
    });
}
