/**
 * Los archivos de datos del proyecto que Analyst puede abrir, con su tamaño y su fecha.
 * No abre ninguno: contar las filas de un CSV sería leerlo entero.
 */
const fs = require('fs');
const path = require('path');
const { formatoDe } = require('../fuentes');

const TOPE = 2000;
// `.files`: los datos de un lago, que se leen por su catálogo.
const FUERA = (n) => n.startsWith('.') || n === 'node_modules' || n === '__pycache__' || n.endsWith('.files');

async function listar(raiz) {
    const salida = [];
    const rec = async (dir) => {
        let items;
        try { items = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
        for (const it of items) {
            if (salida.length >= TOPE) return;
            const abs = path.join(dir, it.name);
            if (it.isDirectory()) { if (!FUERA(it.name)) await rec(abs); continue; }
            const formato = formatoDe(it.name);
            // Un `.txt` casi nunca son datos; `~$libro.xlsx` es el cerrojo de Excel, y
            // `.sqlnb.state.json`, cómo se ve un notebook.
            if (!formato || /\.txt(\.gz)?$/i.test(it.name) || it.name.startsWith('~$') || it.name.endsWith('.sqlnb.state.json') || it.name.startsWith('.')) continue;
            try {
                const st = await fs.promises.stat(abs);
                salida.push({ nombre: it.name, ruta: path.relative(raiz, abs).split(path.sep).join('/'), formato, bytes: st.size, modificado: st.mtime.toISOString() });
            } catch { /* desapareció mientras se miraba */ }
        }
    };
    await rec(raiz);
    return salida.sort((a, b) => a.ruta.localeCompare(b.ruta));
}

module.exports = { listar };
