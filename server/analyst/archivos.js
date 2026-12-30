/**
 * Lo que Analyst enseña del proyecto: sus archivos de datos, con su tamaño y su fecha (sin abrir
 * ninguno: contar las filas de un CSV sería leerlo entero), y los procesos preparados como formulario.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { formatoDe } = require('../fuentes');
const { ErrorDeAnalyst } = require('./resultado');

const TOPE = 2000;
// `.files`: los datos de un lago, que se leen por su catálogo.
const FUERA = (n) => n.startsWith('.') || n === 'node_modules' || n === '__pycache__' || n.endsWith('.files');

/** Recorre el proyecto; `hacer(nombre, abs)` contesta qué se queda, o nada. */
async function recorrer(raiz, hacer) {
    const salida = [];
    const rec = async (dir) => {
        let items;
        try { items = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
        for (const it of items) {
            if (salida.length >= TOPE) return;
            const abs = path.join(dir, it.name);
            if (it.isDirectory()) { if (!FUERA(it.name)) await rec(abs); continue; }
            if (it.name.startsWith('.')) continue;
            let x = null;
            try { x = await hacer(it.name, abs); } catch { /* desapareció mientras se miraba, o no se entiende */ }
            if (x) salida.push({ ruta: path.relative(raiz, abs).split(path.sep).join('/'), ...x });
        }
    };
    await rec(raiz);
    return salida.sort((a, b) => a.ruta.localeCompare(b.ruta));
}

const listar = (raiz) => recorrer(raiz, async (nombre, abs) => {
    const formato = formatoDe(nombre);
    // Un `.txt` casi nunca son datos; `~$libro.xlsx` es el cerrojo de Excel, y
    // `.sqlnb.state.json`, cómo se ve un notebook.
    if (!formato || /\.txt(\.gz)?$/i.test(nombre) || nombre.startsWith('~$') || nombre.endsWith('.sqlnb.state.json')) return null;
    const st = await fs.promises.stat(abs);
    return { nombre, formato, bytes: st.size, modificado: st.mtime.toISOString() };
});

const nombreDe = (cadena, archivo) => String(cadena.name || '').trim() || path.basename(archivo).replace(/\.sqlchain$/i, '');
/** Sólo los que alguien marcó para abrirse como formulario: los demás son de quien los construye. */
const procesos = async (raiz) => (await recorrer(raiz, async (nombre, abs) => {
    if (!/\.sqlchain$/i.test(nombre)) return null;
    const c = JSON.parse(await fs.promises.readFile(abs, 'utf8'));
    return c?.vista === 'formulario' ? { nombre: nombreDe(c, nombre), descripcion: String(c.description || '') } : null;
})).sort((a, b) => a.nombre.localeCompare(b.nombre));

/** Uno, entero: `{ nombre, version, definicion }`. `version` cambia si cambia el archivo. */
async function proceso(raiz, ruta) {
    const abs = path.resolve(raiz, String(ruta || ''));
    const dentro = path.relative(raiz, abs);
    if (!/\.sqlchain$/i.test(abs) || dentro.startsWith('..') || path.isAbsolute(dentro)) throw new ErrorDeAnalyst('ruta', 'That is not a process of this project.');
    let texto;
    try { texto = await fs.promises.readFile(abs, 'utf8'); } catch { throw new ErrorDeAnalyst('no_existe', `${path.basename(abs)} was moved, renamed or deleted.`); }
    let definicion;
    try { definicion = JSON.parse(texto); } catch { throw new ErrorDeAnalyst('danada', `${path.basename(abs)} is damaged: it could not be read.`); }
    return { nombre: nombreDe(definicion, abs), version: crypto.createHash('sha1').update(texto).digest('hex').slice(0, 16), definicion };
}

module.exports = { listar, procesos, proceso };
