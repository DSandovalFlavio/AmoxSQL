/**
 * Lo que llega de la interfaz para hablar con conda, comprobado antes de que
 * toque una línea de órdenes (6.2.0).
 *
 * `/api/dbt/conda-envs` y `/api/dbt/check-env-dbt` lanzan conda con `exec`,
 * que pasa por el shell: una ruta o un nombre de entorno con `"`, `&`, `|`…
 * habría ejecutado lo que trajera detrás. Ahora sólo pasa:
 *   - la ruta: `conda` a secas, o la ruta absoluta de un conda que existe
 *     (`conda`, `conda.exe` o `conda.bat`), sin caracteres que el shell lea;
 *   - el nombre del entorno: letras, números, `_`, `-` y `.` (como ya exigía
 *     `/api/dbt/execute`).
 * Cualquier otra cosa lanza un error y la ruta responde 400.
 */
const fs = require('fs');
const path = require('path');

// Lo que cmd.exe o un shell POSIX interpretan aunque vaya entre comillas.
const PELIGROSOS = /["%!`$\r\n\0^&|<>;]/;

function rutaDeConda(valor) {
    if (valor == null || valor === '' || valor === 'conda') return 'conda';
    if (typeof valor !== 'string' || PELIGROSOS.test(valor)) throw new Error('Invalid conda path.');
    if (!path.isAbsolute(valor)) throw new Error('Invalid conda path.');
    if (!/^conda(\.exe|\.bat)?$/i.test(path.basename(valor))) throw new Error('Invalid conda path.');
    let esArchivo = false;
    try { esArchivo = fs.statSync(valor).isFile(); } catch { /* no existe */ }
    if (!esArchivo) throw new Error('Invalid conda path.');
    return valor;
}

function nombreDeEntorno(valor) {
    if (typeof valor !== 'string' || !/^[\w.-]+$/.test(valor)) throw new Error('Invalid conda environment name.');
    return valor;
}

module.exports = { rutaDeConda, nombreDeEntorno };
