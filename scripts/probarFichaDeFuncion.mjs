// @suite rapida: no carga el motor; corre en cada PR (pnpm test:rapidas).
/**
 * La ficha de una función en Functions (6.0.2):
 * `client/src/components/funciones/fichaDeFuncion.js`.
 *
 * El detalle elige su forma por lo que trae cada función: casi todas traen sólo
 * nombre y tipos, y sólo unas pocas (read_csv…) traen tabla de opciones y
 * ejemplos. Se comprueba que se lea bien la documentación (la tabla que antes
 * salía rota, los valores válidos, la firma escrita a mano), que la forma sea la
 * que toca y que haya siempre una manera de usarla.
 *
 *   node scripts/probarFichaDeFuncion.mjs
 */
import { fichaDeFuncion, leerDoc, plantillaDeUso, parecidas, resaltarSql } from '../client/src/components/funciones/fichaDeFuncion.js';

let bien = 0;
let mal = 0;
function comprobar(titulo, ok, detalle = '') {
    if (ok) { bien++; console.log(`  ok   ${titulo}`); return; }
    mal++;
    console.log(`  MAL  ${titulo}${detalle ? `\n         ${detalle}` : ''}`);
}

const READ_CSV_DOC = '**read_csv**(path, ...options)\n\nRead a CSV file into a table.\n\n**Key Parameters:**\n| Parameter | Type | Default | Description |\n|-----------|------|---------|-------------|\n| `header` | BOOL | `true` | First row contains column names |\n| `delim` | VARCHAR | `,` | Column delimiter |\n| `quote` | VARCHAR | `"` | Quote character |\n| `escape` | VARCHAR | `"` | Escape character |\n| `columns` | STRUCT | auto | Explicit column name→type mapping |\n| `skip` | INTEGER | `0` | Number of header rows to skip |';
const motor46 = ['col0', 'filename', 'skip', 'comment', 'sep', 'delim', 'new_line', 'normalize_names', 'escape', 'encoding', 'nullstr', 'parallel', 'columns', 'header', 'quote'];
const readCsv = {
    function_name: 'read_csv', function_type: 'table', category: 'I/O', documented: true,
    parameters: motor46, parameter_types: motor46.map(() => 'VARCHAR'),
    doc: READ_CSV_DOC,
    examples: ["SELECT * FROM read_csv('data.csv')", "SELECT * FROM read_csv('data.tsv', delim = '\\t', header = true)", "SELECT * FROM read_csv('data/*.csv', union_by_name = true)"],
};

// ── leer la documentación ──────────────────────────────────────────────────
const d = leerDoc(READ_CSV_DOC, 'read_csv');
comprobar('la firma escrita a mano gana a la del motor', d.firma?.args === 'path, ...options');
comprobar('la primera frase es el resumen', d.resumen === 'Read a CSV file into a table.', d.resumen);
comprobar('la tabla «Key Parameters» se lee entera (antes salía como un borde vacío)',
    d.clave.length === 6 && d.clave[0].nombre === 'header' && d.clave[0].porDefecto === 'true' && d.clave[1].porDefecto === ',' && d.clave[4].descripcion.startsWith('Explicit'),
    JSON.stringify(d.clave.slice(0, 2)));
comprobar('y no queda su título suelto en el texto', !/Key Parameters/.test(d.texto) && !/\|/.test(d.texto), d.texto);

const dt = leerDoc('Truncate date/timestamp to specified precision.\n\nValid parts: `year`, `quarter`, `month`, `week`, `day`, `hour`, `minute`, `second`', 'date_trunc');
comprobar('«Valid parts: `year`, …» se vuelve una lista de valores', dt.valores.length === 1 && dt.valores[0].etiqueta === 'Valid parts' && dt.valores[0].valores.length === 8 && !dt.texto, JSON.stringify(dt));
const cnt = leerDoc('Count rows.\n\n```sql\nSELECT count(*) FROM t\n```', 'count');
comprobar('un bloque ```sql del doc es un ejemplo', cnt.ejemplos.length === 1 && cnt.ejemplos[0] === 'SELECT count(*) FROM t' && cnt.resumen === 'Count rows.');

// ── la forma, por lo que trae ──────────────────────────────────────────────
const f1 = fichaDeFuncion(readCsv);
comprobar('read_csv es rica (pestañas): muchos parámetros, tabla y ejemplos', f1.forma === 'rica');
comprobar('sus parámetros: los de la tabla primero, el resto sin repetir',
    f1.parametros.clave.length === 6 && f1.parametros.otros.length === motor46.length - 6 && !f1.parametros.otros.some(p => p.nombre === 'header'));
comprobar('devuelve «table» y no trae plantilla (tiene ejemplos)', f1.devuelve === 'table' && f1.plantilla === null && f1.ejemplos.length === 3);

const importDb = { function_name: 'import_database', function_type: 'pragma', parameters: ['path'], parameter_types: ['VARCHAR'], description: '' };
const f2 = fichaDeFuncion(importDb);
comprobar('import_database (sólo la firma) va apilada, sin resumen inventado', f2.forma === 'apilada' && f2.resumen === '' && f2.firma.args === 'path');
comprobar('y trae una plantilla por su tipo: PRAGMA', f2.plantilla?.sql === 'PRAGMA import_database(path)', f2.plantilla?.sql);

const listAgg = { function_name: 'list_aggregate', function_type: 'scalar', category: 'List', parameters: ['list', 'function_name'], parameter_types: ['ANY[]', 'VARCHAR'], return_type: 'ANY', description: 'Executes the aggregate function.' };
const f3 = fichaDeFuncion(listAgg);
comprobar('una escalar con una frase: apilada, la frase del motor como resumen', f3.forma === 'apilada' && f3.resumen === 'Executes the aggregate function.' && f3.devuelve === 'any');
comprobar('la llamada que se copia lleva sus parámetros', f3.llamada === 'list_aggregate(list, function_name)', f3.llamada);

comprobar('plantilla de una agregada: con GROUP BY', /GROUP BY/.test(plantillaDeUso({ function_name: 'sum', function_type: 'aggregate', parameters: ['arg'] }).sql));
comprobar('plantilla de una de tabla: en el FROM', /FROM range\(/.test(plantillaDeUso({ function_name: 'range', function_type: 'table', parameters: ['start'] }).sql));

const muchos = Array.from({ length: 20 }, (_, i) => `p${i}`);
const f4 = fichaDeFuncion({ function_name: 'x', function_type: 'table', parameters: muchos, parameter_types: muchos.map(() => 'ANY') });
comprobar('con muchos parámetros la llamada no copia 20 nombres', f4.llamada === 'x()' && f4.firma.args === 'p0, p1, p2, …' && f4.forma === 'rica');

const generado = { function_name: 'import_database', function_type: 'pragma', parameters: ['path'], parameter_types: ['VARCHAR'], doc: '`import_database` function.\n\n**Parameters:**\n| Name | Type |\n|------|------|\n| `path` | VARCHAR |\n' };
const f5 = fichaDeFuncion(generado);
comprobar('un doc generado («`x` function.» + tabla de nombre y tipo) no inventa resumen ni «los que usarás»',
    f5.resumen === '' && f5.parametros.clave.length === 0 && f5.parametros.otros.length === 1 && f5.forma === 'apilada', JSON.stringify({ r: f5.resumen, c: f5.parametros.clave }));

// ── parecidas ──────────────────────────────────────────────────────────────
const todas = [readCsv, { function_name: 'read_json', category: 'I/O', documented: true }, { function_name: 'read_parquet', category: 'I/O' }, { function_name: 'glob', category: 'I/O', documented: true }, { function_name: 'upper', category: 'String', documented: true }];
const p = parecidas(readCsv, todas).map(f => f.function_name);
comprobar('parecidas: el mismo prefijo primero, luego la categoría, nunca ella misma', p[0] === 'read_json' && p[1] === 'read_parquet' && p.includes('glob') && !p.includes('read_csv') && !p.includes('upper'), p.join(','));

// ── colores del SQL ────────────────────────────────────────────────────────
const sql = "SELECT * FROM read_csv('data.tsv', delim = '\\t', header = true) -- fin\nWHERE x > 10";
const piezas = resaltarSql(sql);
comprobar('el resaltado no pierde ni un carácter', piezas.map(x => x.texto).join('') === sql);
const clase = (t) => piezas.find(x => x.texto === t)?.clase;
comprobar('palabras clave, funciones, textos, números y comentarios', clase('SELECT') === 'k' && clase('read_csv') === 'f' && clase("'data.tsv'") === 's' && clase('10') === 'n' && clase('-- fin') === 'c' && clase('true') === 'k');
comprobar('un texto sin cerrar no se come el resto', resaltarSql("SELECT 'abc").map(x => x.texto).join('') === "SELECT 'abc");

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
