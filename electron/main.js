/**
 * AmoxSQL - The Modern Codex for Local Data Analysis
 * Copyright (c) 2026 Flavio Sandoval. All rights reserved.
 * Licensed under the AmoxSQL Community License. See LICENSE in the project root.
 */
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, utilityProcess, protocol, net, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// ─── Origen fijo de la interfaz ───────────────────────────────────────────────
// La ventana NO puede cargarse desde http://localhost:<puerto>. Chromium guarda
// localStorage por ORIGEN, y el puerto forma parte del origen: si el 3001 esta
// ocupado el servidor coge otro, y la app arranca con un perfil vacio — tema,
// acento, proyectos recientes y tutoriales vistos, todos "perdidos" (en realidad
// intactos, pero bajo el origen anterior). Visto en un perfil real repartido en
// seis origenes distintos.
//
// Antes de la 5.0.0 esto no se notaba porque el respaldo de puerto ni siquiera
// funcionaba: la app no arrancaba y punto. Al arreglarlo, el fallo ruidoso se
// convirtio en uno silencioso.
//
// La correccion es darle a la interfaz una direccion propia que no dependa de
// ningun puerto. El servidor sigue en el puerto que sea; solo cambia desde donde
// se carga la interfaz. Las llamadas a la API usan window.__API_PORT__, que ya
// es una URL absoluta.
const APP_SCHEME = 'amoxsql';
const APP_ORIGIN = `${APP_SCHEME}://app`;

// `standard` hace que el esquema tenga origen con host (sin el, no hay
// localStorage); `secure` lo trata como contexto seguro. Tiene que registrarse
// ANTES de que la app este lista, o no surte efecto.
protocol.registerSchemesAsPrivileged([{
    scheme: APP_SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
}]);

// ─── Un home aparte es otro AmoxSQL ───────────────────────────────────────────
// La instancia única se decide por la carpeta de datos de Electron. Con un
// AMOXSQL_HOME propio (pruebas, una alfa en desarrollo) esa carpeta va dentro
// de él: si no, la prueba entregaría sus órdenes a la aplicación del autor.
// `--home <carpeta>` hace lo mismo desde la línea de comandos: es lo que pone
// la tarea del sistema de un AmoxSQL con home propio (no puede pasar variables).
const { home: homeDeLaOrden } = require('../server/ejecucion/ordenes').leerHome(process.argv);
if (homeDeLaOrden) process.env.AMOXSQL_HOME = homeDeLaOrden;
if ((process.env.AMOXSQL_HOME || '').trim()) {
    app.setPath('userData', path.join(path.resolve(process.env.AMOXSQL_HOME.trim()), 'electron'));
}

// ─── La línea de comandos (A3) ────────────────────────────────────────────────
//     AmoxSQL.exe run <proceso.sqlchain> --project <ruta> [--param nombre=valor]…
// Se lee ANTES del bloqueo de instancia única, porque viaja dentro de él: si
// AmoxSQL ya está abierto, la orden se le entrega y este arranque sólo espera
// el resultado; si no, este arranque la corre sin ventana (Dec-1).
const ordenes = require('../server/ejecucion/ordenes');
// Lo programado (5.11): la tarea del sistema (opcional) y los avisos.
const programadorSistema = require('./programador');
// Los avisos del sistema en Windows se agrupan por este id (el del instalador).
if (process.platform === 'win32') app.setAppUserModelId('com.amoxsql.ide');
const ordenInicial = ordenes.leerArgumentos(process.argv, { desde: app.isPackaged ? 1 : 2 });

// El texto para la consola. Con --informe (lo pasa amoxsql.cmd) va SÓLO a ese
// archivo, que el .cmd enseña al terminar: si fuera también a stdout, la
// consola del .cmd lo vería dos veces. Sin él, a stdout/stderr, que es lo que
// lee un script que lance el ejecutable y redirija su salida.
function informar(orden, texto, alError = false) {
    if (orden?.informe) {
        try { fs.writeFileSync(orden.informe, texto); return; } catch { /* sin archivo: a la consola */ }
    }
    try { (alError ? process.stderr : process.stdout).write(texto); } catch { /* sin consola */ }
}

// Una orden se lee en la consola: lo que el proceso principal cuenta de sí
// mismo («Starting Local Server…») no es para quien la lanzó.
if (ordenInicial) {
    console.log = () => {};
    console.warn = () => {};
}

let headless = false;          // corre una orden sin ventana
let quedarse = false;          // ...pero el usuario abrió AmoxSQL entre medias
const pendientes = new Map();  // id → orden entregada al servidor y sin terminar
const enEspera = [];           // órdenes que llegaron antes de que hubiera servidor
let gotTheLock = false;

if (ordenInicial?.error) {
    informar(ordenInicial, ordenInicial.error + '\n', true);
    app.exit(ordenes.CODIGO.argumentos);
} else if (ordenInicial && ordenes.comprobarQueExiste(ordenInicial)) {
    informar(ordenInicial, ordenes.comprobarQueExiste(ordenInicial) + '\n', true);
    app.exit(ordenes.CODIGO.noExiste);
} else {
    if (ordenInicial) ordenInicial.id = ordenes.nuevoId();
    // Prevents opening the same .duckdb file from two instances simultaneously,
    // which would cause race conditions and potential data corruption.
    gotTheLock = app.requestSingleInstanceLock(ordenInicial ? { amoxsql: 'run', orden: ordenInicial } : {});
    if (!gotTheLock) {
        if (ordenInicial) esperarALaAbierta(ordenInicial);
        else app.quit();       // Another instance is already running — hand focus to it and exit.
    } else if (ordenInicial) {
        headless = true;
        enEspera.push(ordenInicial);
    }
}

/**
 * AmoxSQL ya estaba abierto y se le entregó la orden. Al recibirla escribe un
 * acuse en el archivo del resultado; si en 30 s no hay ni eso, no contestó (4).
 * Con el acuse, se espera lo que haga falta: un proceso puede tardar.
 */
function esperarALaAbierta(orden) {
    const ruta = ordenes.rutaDelResultado(orden.id);
    const inicio = Date.now();
    const mirar = () => {
        const r = ordenes.leerJson(ruta);
        if (r && typeof r.codigo === 'number') {
            try { fs.unlinkSync(ruta); } catch { /* ya no está */ }
            informar(orden, ordenes.textoDelResultado(r), r.codigo !== 0);
            app.exit(r.codigo);
            return;
        }
        if (!r && Date.now() - inicio > 30000) {
            informar(orden, 'AmoxSQL is open but did not answer in 30 s. Try again, or close it and run the command again.\n', true);
            app.exit(ordenes.CODIGO.sinRespuesta);
            return;
        }
        setTimeout(mirar, 250);
    };
    mirar();
}

/** Entrega una orden al servidor, o la guarda hasta que lo haya. */
function entregar(orden) {
    pendientes.set(orden.id, orden);
    if (serverReady && serverProcess) serverProcess.postMessage({ type: 'ejecutar', orden });
    else if (!enEspera.includes(orden)) enEspera.push(orden);
}

/** Termina una orden: el sin-ventana sale con su código cuando no queda nada. */
async function ordenTerminada(id, codigo) {
    const orden = pendientes.get(id);
    pendientes.delete(id);
    if (orden && orden === ordenInicial) {
        const ruta = ordenes.rutaDelResultado(id);
        const r = ordenes.leerJson(ruta) || { codigo, proceso: orden.proceso, mensaje: 'The process ended without a result.' };
        try { fs.unlinkSync(ruta); } catch { /* ya no está */ }
        informar(orden, ordenes.textoDelResultado(r), r.codigo !== 0);
        codigoDeSalida = r.codigo;
    }
    if (headless && !quedarse && pendientes.size === 0) await salir(codigoDeSalida);
}

let codigoDeSalida = 0;
async function salir(codigo) {
    quitting = true;
    // Que se vean los avisos de lo que corrió antes de salir (un tick sin ventana).
    await programadorSistema.esperarAvisos();
    await shutdownServer();
    if (serverProcess) { serverProcess.kill(); serverProcess = null; }
    app.exit(codigo);
}

// IPC Handler: Open native folder picker dialog
// Synchronous IPC so the preload can read the port before the React app loads
ipcMain.on('server:get-port', (event) => {
    event.returnValue = actualServerPort;
});

ipcMain.handle('dialog:selectFolder', async () => {
    const result = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        title: 'Select Project Folder'
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
});

// IPC Handler: Open file picker dialog
ipcMain.handle('dialog:openFile', async (_event, opts = {}) => {
    const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        title: opts.title || 'Select File',
        filters: opts.filters || [{ name: 'All Files', extensions: ['*'] }],
        defaultPath: opts.defaultPath,
    });
    return result;
});

// IPC Handler: Save file picker dialog
ipcMain.handle('dialog:saveFile', async (_event, opts = {}) => {
    const result = await dialog.showSaveDialog({
        title: opts.title || 'Save file',
        filters: opts.filters || [{ name: 'All Files', extensions: ['*'] }],
        defaultPath: opts.defaultPath,
    });
    return result;
});

// IPC Handler: Open URL in the system's default browser
ipcMain.handle('shell:openExternal', async (_event, url) => {
    if (typeof url === 'string' && url.startsWith('https://')) {
        await shell.openExternal(url);
    }
});

// IPC Handler: Export HTML to a real, paginated PDF.
//
// La exportación anterior rasterizaba la vista previa con html2canvas: el
// resultado era una imagen dentro de un PDF — texto no seleccionable, no
// buscable, enlaces muertos y cortes de página a ciegas. printToPDF usa el
// motor de impresión de Chromium, que es el mismo que produce un PDF de
// verdad: texto real, enlaces vivos y paginación que respeta los saltos.
//
// Se hace en una ventana oculta y no en la del usuario para poder imponer el
// ancho de página sin deformarle la interfaz mientras exporta.
ipcMain.handle('export:pdf', async (_event, { html, landscape = false } = {}) => {
    if (typeof html !== 'string' || !html) return { error: 'Sin contenido que exportar' };

    const ventana = new BrowserWindow({
        show: false,
        webPreferences: { offscreen: true, javascript: false },
    });

    try {
        await ventana.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
        // Un respiro para que se apliquen las fuentes antes de medir las páginas.
        await new Promise(r => setTimeout(r, 350));
        const pdf = await ventana.webContents.printToPDF({
            printBackground: true,
            landscape,
            margins: { top: 0.6, bottom: 0.6, left: 0.6, right: 0.6 },
            pageSize: 'A4',
        });
        return { data: pdf.toString('base64') };
    } catch (err) {
        console.error('[export] printToPDF failed:', err.message);
        return { error: err.message };
    } finally {
        ventana.destroy();
    }
});

// IPC Handler: Reveal a file in the OS file manager (Explorer/Finder) —
// used by the tab context menu's "Reveal in Explorer".
// Abrir con su programa un archivo que dejó un proceso (5.11, D5: el formulario).
// Sólo documentos que existen: nunca un ejecutable ni un acceso directo.
const ABRIBLES = /\.(xlsx|xlsm|xls|csv|tsv|txt|json|pdf|docx|pptx|html|md|parquet)$/i;
ipcMain.handle('shell:openPath', async (_event, itemPath) => {
    if (typeof itemPath !== 'string' || !itemPath) return 'No file';
    const ruta = path.resolve(itemPath);
    if (!ABRIBLES.test(ruta) || !fs.existsSync(ruta) || !fs.statSync(ruta).isFile()) return 'That file cannot be opened from here';
    return shell.openPath(ruta);
});

ipcMain.handle('shell:showItemInFolder', (_event, itemPath) => {
    if (typeof itemPath === 'string' && itemPath) {
        shell.showItemInFolder(path.resolve(itemPath));
    }
});

// ─── Export downloads: native Save dialog + project-relative defaults ─────────
// The renderer reports its current project root here (see 'project:set-root')
// so the `will-download` handler below can default exports into the project
// (charts/ for images, reports/ for documents) instead of the OS Downloads
// folder. Kept synchronous and main-process-local — no HTTP round-trip to the
// server needed at download time.
let currentProjectRoot = null;
ipcMain.on('project:set-root', (_event, rootPath) => {
    currentProjectRoot = (typeof rootPath === 'string' && rootPath) ? rootPath : null;
});

// Which project subfolder each export type defaults into — the same
// canonical folder ids the Workspace Wizard scaffolds (server/projectScaffolder.js:
// SCAFFOLD_FOLDERS), so an export lands next to the .amoxvis/.sqlnb it came
// from instead of inventing a new folder convention. Anything not listed
// here (csv/json/parquet/xlsx — already routed through their own
// project-relative server endpoints, not the browser download path) is left
// untouched: no dialog, default Electron download behavior.
const EXPORT_SUBFOLDER = { png: 'charts', docx: 'exports', pptx: 'exports', html: 'exports' };

// Last folder actually used per export extension, persisted across restarts
// so "Save As" remembers where you put the last chart/report even after a
// full app restart.
const exportFoldersFile = () => path.join(app.getPath('userData'), 'export-folders.json');
let lastExportFolders = {};
try {
    lastExportFolders = JSON.parse(fs.readFileSync(exportFoldersFile(), 'utf8'));
} catch { /* first run, or file doesn't exist yet — start empty */ }

function rememberExportFolder(ext, folder) {
    lastExportFolders[ext] = folder;
    try {
        fs.writeFileSync(exportFoldersFile(), JSON.stringify(lastExportFolders, null, 2));
    } catch { /* non-critical — just won't remember across restarts */ }
}

// IPC Handler: Window controls
// Los controles actuan sobre la ventana QUE LOS PIDE, no sobre la principal.
// Con la emergente sin marco esto deja de ser un detalle: su boton de cerrar
// habria cerrado la ventana principal.
const senderWindow = (event) => BrowserWindow.fromWebContents(event.sender);

ipcMain.on('window-control:minimize', (event) => {
    senderWindow(event)?.minimize();
});

ipcMain.on('window-control:maximize', (event) => {
    const win = senderWindow(event);
    if (win) {
        if (win.isMaximized()) {
            win.unmaximize();
        } else {
            win.maximize();
        }
    }
});

ipcMain.on('window-control:close', (event) => {
    senderWindow(event)?.close();
});

/**
 * Sin menú de aplicación (Dec-89). El de serie de Electron, aunque esté oculto,
 * sigue atendiendo sus teclas: Ctrl+R recargaba la aplicación entera y te dejaba
 * en la bienvenida sin un resultado. En macOS hace falta el de Edición para que
 * copiar y pegar funcionen; en Windows y Linux los atiende el propio motor.
 */
function ponerMenu() {
    Menu.setApplicationMenu(process.platform === 'darwin'
        ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
        : null);
}

/**
 * Las teclas de ventana, en todas las ventanas de la app: zoom y, solo en
 * desarrollo, las herramientas de depuración (ya no las trae el menú).
 */
function atajosDeVentana(win) {
    const conDepuracion = !app.isPackaged || process.env.AMOX_DEVTOOLS === '1';
    win.webContents.setVisualZoomLevelLimits(1, 1);
    win.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown') return;
        if (conDepuracion && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) {
            event.preventDefault();
            win.webContents.toggleDevTools();
            return;
        }
        if (input.control && !input.shift && !input.alt) {
            let factor = null;
            if (input.key === '=' || input.key === '+') factor = Math.min(win.webContents.getZoomFactor() + 0.1, 2.0);
            else if (input.key === '-') factor = Math.max(win.webContents.getZoomFactor() - 0.1, 0.5);
            else if (input.key === '0') factor = 1.0;
            if (factor === null) return;
            event.preventDefault();
            win.webContents.setZoomFactor(factor);
            win.webContents.send('zoom:changed', factor);
        }
    });
}

let mainWindow;
/**
 * **Nunca atrapado** (fase 5). Si el proceso de la ventana muere —falta de memoria,
 * un fallo del motor de pintado— la ventana se quedaba abierta y muerta, con el
 * servidor vivo. Se recarga sola y vuelve a la sesión (`?reanudar=1`, App.jsx). Si
 * muere una y otra vez, va a la bienvenida para no entrar en bucle.
 */
const recuperaciones = [];
function urlDeLaVentana() {
    return !app.isPackaged
        ? (process.env.AMOX_DEV_URL || 'http://localhost:5173')
        : `${APP_ORIGIN}/index.html`;
}
function vigilarVentana(win) {
    win.webContents.on('render-process-gone', (_e, detalle) => {
        if (detalle.reason === 'clean-exit' || win.isDestroyed()) return;
        console.error('[Main] Window process gone:', detalle.reason, detalle.exitCode);
        const ahora = Date.now();
        while (recuperaciones.length && ahora - recuperaciones[0] > 120000) recuperaciones.shift();
        recuperaciones.push(ahora);
        if (recuperaciones.length >= 3) {
            dialog.showErrorBox('AmoxSQL', 'The window keeps stopping, so AmoxSQL went back to the start. Your files are safe.');
            win.loadURL(urlDeLaVentana()).catch(() => {});
            return;
        }
        win.loadURL(`${urlDeLaVentana()}?reanudar=1&motivo=ventana`).catch(() => {});
    });

    let preguntando = false;
    win.on('unresponsive', async () => {
        if (preguntando || win.isDestroyed()) return;
        preguntando = true;
        const { response } = await dialog.showMessageBox(win, {
            type: 'warning',
            title: 'AmoxSQL',
            message: 'The window is not responding',
            detail: 'A large result may still be loading. You can wait, or reload to go back to your tabs (results will need to run again).',
            buttons: ['Wait', 'Reload'],
            defaultId: 0,
            cancelId: 0,
        });
        preguntando = false;
        if (response === 1 && !win.isDestroyed()) win.webContents.forcefullyCrashRenderer();
    });
}

// Una ventana emergente por pestaña (Dec-86): tabId → { win, pendiente }.
const emergentes = new Map();
let serverProcess = null;
// Distingue "el servidor se murio" de "lo estamos matando nosotros al salir":
// solo el primer caso merece avisar al usuario.
let quitting = false;
// Solo es cierto cuando NUESTRO servidor nos ha dicho en que puerto escucha.
// Mientras sea falso, actualServerPort es una suposicion, no un dato.
let serverReady = false;
const SERVER_PORT = 3001;
let actualServerPort = SERVER_PORT;

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
    app.quit();
}

// ─── Graceful shutdown helper ─────────────────────────────────────────────────
// Asks the Express server to cleanly close all DuckDB connections before exit.
// Tolerates failures silently (e.g. server already dead) so quit always proceeds.
async function shutdownServer() {
    // Sin el 'ready' no sabemos que hay en ese puerto. Antes se enviaba igual, y
    // si otro programa ocupaba el 3001 la app le ordenaba apagarse al salir:
    // comprobado, tumbaba a un servidor ajeno que no habia hecho nada.
    if (!serverReady) {
        console.warn('[Main] No hubo confirmacion del servidor — no se envia apagado al puerto ' + actualServerPort);
        return;
    }
    try {
        await fetch(`http://127.0.0.1:${actualServerPort}/api/shutdown`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(4000),
        });
    } catch {
        // Best-effort — server may already be shutting down
    }
}

/**
 * El marco de cada sistema. En Windows y Linux la ventana no tiene marco y la
 * barra de la app dibuja sus controles. En macOS `frame: false` quitaría también
 * los botones nativos: se oculta solo la barra y ellos quedan encima de la nuestra,
 * centrados en ella (`y`: su alto es de 14 px).
 */
const marcoDeVentana = (y) => (process.platform === 'darwin'
    ? { titleBarStyle: 'hidden', trafficLightPosition: { x: 14, y } }
    : { frame: false });

/**
 * En pantalla completa macOS esconde sus botones: la barra deja de reservarles sitio.
 * También al terminar de cargar, porque una recarga pierde la marca.
 */
function seguirPantallaCompleta(win) {
    if (process.platform !== 'darwin') return;
    const avisar = () => {
        if (!win.isDestroyed()) win.webContents.send('ventana:pantalla-completa', win.isFullScreen());
    };
    win.on('enter-full-screen', avisar);
    win.on('leave-full-screen', avisar);
    win.webContents.on('did-finish-load', avisar);
}

const createWindow = () => {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        icon: path.join(__dirname, '../assets/icon.ico'),
        ...marcoDeVentana(16),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
            backgroundThrottling: false, // queries en background no se ralentizan
            spellcheck: false,
        },
        autoHideMenuBar: true,
        backgroundColor: '#0F1012'
    });
    seguirPantallaCompleta(mainWindow);

    // === EXPORT DOWNLOADS ===
    // Every export in the app (chart PNG, HTML/Word report, PowerPoint deck)
    // goes out as a plain browser download (`<a download>` on a data:/blob:
    // URL). Left alone, Electron saves those silently to the OS Downloads
    // folder with whatever auto-generated name the export code picked — the
    // work stays in the project, the deliverable ends up somewhere else with
    // no trace of which analysis produced it.
    //
    // Intercepting `will-download` once here fixes that for all of them at
    // once: a native Save As dialog, defaulted into the project's charts/ or
    // reports/ folder (or wherever the user last saved that type), with the
    // suggested filename the export code already chose.
    mainWindow.webContents.session.on('will-download', (_event, item) => {
        const suggestedName = item.getFilename();
        const ext = path.extname(suggestedName).toLowerCase().replace('.', '');
        const subfolder = EXPORT_SUBFOLDER[ext];
        if (!subfolder) return; // not one of ours — default Electron behavior

        let targetDir = lastExportFolders[ext];
        if (!targetDir && currentProjectRoot) {
            targetDir = path.join(currentProjectRoot, subfolder);
        }
        if (targetDir) {
            try { fs.mkdirSync(targetDir, { recursive: true }); } catch { /* best-effort */ }
        }

        item.setSaveDialogOptions({
            title: 'Guardar como',
            defaultPath: targetDir ? path.join(targetDir, suggestedName) : suggestedName,
            filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
        });

        item.once('done', (_doneEvent, state) => {
            if (state !== 'completed') return;
            const savedPath = item.getSavePath();
            if (!savedPath) return;
            rememberExportFolder(ext, path.dirname(savedPath));
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('export:download-completed', {
                    path: savedPath,
                    filename: path.basename(savedPath),
                });
            }
        });
    });

    // === ZOOM SYSTEM ===
    // Zoom is managed centrally from main process via webContents.setZoomFactor().
    // We intercept Ctrl+Plus/Minus/0, preventDefault to stop Chromium's default,
    // then apply our own zoom factor and notify the renderer to sync UI state.
    atajosDeVentana(mainWindow);
    vigilarVentana(mainWindow);

    // Sin la principal no hay forma de volver: las emergentes se van con ella.
    mainWindow.on('closed', () => cerrarEmergentes());

    // Load the App
    if (!app.isPackaged) {
        // AMOX_DEV_URL lets a second checkout/worktree run alongside another
        // Vite instance without fighting over the default port.
        mainWindow.loadURL(process.env.AMOX_DEV_URL || 'http://localhost:5173');
        // DevTools degrades typing/rendering noticeably; opt in with AMOX_DEVTOOLS=1
        // (or open manually with Ctrl+Shift+I).
        if (process.env.AMOX_DEVTOOLS === '1') {
            mainWindow.webContents.openDevTools();
        }
    } else {
        console.log(`[Main] Loading content from ${APP_ORIGIN} (server on port ${actualServerPort})`);
        mainWindow.loadURL(`${APP_ORIGIN}/index.html`)
            .catch(e => {
                console.error("Failed to load app content:", e);
            });
    }
};

// --- Pop-out Results Window IPC ---
// Cada ventana es de una pestaña: solo la actualiza una ejecución de esa pestaña.

const entradaDe = (tabId) => {
    const e = emergentes.get(tabId);
    return e && !e.win.isDestroyed() ? e : null;
};

ipcMain.handle('popout:open', async (_event, data) => {
    const tabId = data?.tabId;
    if (!tabId) return false;
    const abierta = entradaDe(tabId);
    if (abierta) {
        abierta.win.show();
        abierta.win.focus();
        abierta.win.webContents.send('popout:data', data);
        return true;
    }

    // Mismo origen que la ventana principal: si no, la emergente tendria su
    // propio localStorage y sus propios ajustes.
    const baseUrl = !app.isPackaged
        ? (process.env.AMOX_DEV_URL || 'http://localhost:5173')
        : `${APP_ORIGIN}/index.html`;

    const win = new BrowserWindow({
        width: 1000,
        height: 700,
        // Sin marco, igual que la principal: la cabecera de PopoutResultsPage
        // hace de barra de ventana. Con marco nativo salian DOS barras, una
        // encima de la otra, y la de arriba no seguia el tema.
        ...marcoDeVentana(12),
        autoHideMenuBar: true,
        backgroundColor: '#0F1012',
        icon: path.join(__dirname, '../assets/icon.ico'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
            backgroundThrottling: false,
            spellcheck: false,
        }
    });
    emergentes.set(tabId, { win, pendiente: data });
    seguirPantallaCompleta(win);

    atajosDeVentana(win);
    win.loadURL(`${baseUrl}?popout=true`);

    win.on('closed', () => {
        emergentes.delete(tabId);
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('popout:closed', tabId);
        }
    });

    return true;
});

// Una ejecución nueva de la pestaña: sin robar el foco, que estás en la principal.
ipcMain.handle('popout:update', (_event, data) => {
    entradaDe(data?.tabId)?.win.webContents.send('popout:data', data);
});

ipcMain.handle('popout:focus', (_event, tabId) => {
    const e = entradaDe(tabId);
    if (e) { e.win.show(); e.win.focus(); }
});

ipcMain.handle('popout:close', (_event, tabId) => {
    entradaDe(tabId)?.win.close();
});

function cerrarEmergentes() {
    for (const { win } of emergentes.values()) {
        if (!win.isDestroyed()) win.close();
    }
}

// Al montarse la interfaz (recarga, otro proyecto): las pestañas son otras, así
// que las ventanas de antes ya no son de nadie.
ipcMain.handle('popout:closeAll', () => cerrarEmergentes());

// Child window requests its initial data after React mounts
ipcMain.handle('popout:requestData', (event) => {
    for (const e of emergentes.values()) {
        if (!e.win.isDestroyed() && e.win.webContents === event.sender) {
            const data = e.pendiente;
            e.pendiente = null;
            return data;
        }
    }
    return null;
});

ipcMain.handle('popout:isPopout', (event) => {
    for (const e of emergentes.values()) {
        if (!e.win.isDestroyed() && e.win.webContents === event.sender) return true;
    }
    return false;
});

// Start Server & App
/**
 * Sirve la interfaz compilada desde el esquema propio.
 *
 * Vite compila con rutas absolutas (base '/'), asi que un `/assets/x.js` llega
 * aqui como amoxsql://app/assets/x.js y se resuelve contra client/dist. Todo lo
 * que no sea un archivo real cae a index.html, que es lo que necesita una SPA
 * para que recargar en una ruta interna no de un 404.
 */
const registerAppProtocol = () => {
    const root = path.join(__dirname, '../client/dist');

    protocol.handle(APP_SCHEME, async (request) => {
        const { pathname } = new URL(request.url);
        const rel = decodeURIComponent(pathname).replace(/^\/+/, '');
        let file = path.join(root, rel);

        // Nadie sale de client/dist por mucho ../ que ponga en la ruta.
        if (!file.startsWith(root)) file = path.join(root, 'index.html');
        if (!rel || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
            file = path.join(root, 'index.html');
        }

        try {
            return await net.fetch(pathToFileURL(file).toString());
        } catch (e) {
            console.error('[Main] No se pudo servir', file, e);
            return new Response('Not found', { status: 404 });
        }
    });
};

/**
 * El llavero, para el servidor (A1).
 *
 * `safeStorage` —DPAPI en Windows, Keychain en macOS— sólo existe en el proceso
 * principal, y el servidor corre en un utilityProcess. Así que se lo pide por
 * mensaje: `{ type: 'secreto', id, op, valor }`, y aquí se contesta con
 * `{ type: 'secreto:respuesta', id, ok, valor | error }`. Lo cifrado viaja en
 * base64. El valor en claro existe sólo en este proceso y en la memoria del
 * servidor; nunca en disco.
 */
const responderSecreto = (destino, msg) => {
    const responder = (r) => {
        try { destino?.postMessage({ type: 'secreto:respuesta', id: msg.id, ...r }); } catch { /* el servidor ya no está */ }
    };
    try {
        const hay = safeStorage.isEncryptionAvailable();
        if (msg.op === 'disponible') return responder({ ok: true, valor: hay });
        if (!hay) return responder({ ok: false, error: 'El llavero del sistema no está disponible.' });
        if (msg.op === 'cifrar') {
            return responder({ ok: true, valor: safeStorage.encryptString(String(msg.valor)).toString('base64') });
        }
        if (msg.op === 'descifrar') {
            return responder({ ok: true, valor: safeStorage.decryptString(Buffer.from(String(msg.valor), 'base64')) });
        }
        responder({ ok: false, error: `Operación de llavero desconocida: ${msg.op}` });
    } catch (e) {
        responder({ ok: false, error: e.message });
    }
};

const initApp = () => {
    registerAppProtocol();
    console.log("Starting Local Server in utility process...");

    serverProcess = utilityProcess.fork(
        path.join(__dirname, 'server-worker.js'),
        [],
        {
            serviceName: 'AmoxSQL Server',
            env: {
                ...process.env,
                NODE_ENV: app.isPackaged ? 'production' : (process.env.NODE_ENV || 'development'),
            },
        }
    );

    // Safety net: if server never sends 'ready' within 30 s, show an error dialog
    // instead of leaving the user with a blank screen / no window.
    // OJO: esto es "ya avisamos", NO "el servidor arranco". Antes ambas cosas
    // compartian bandera, y marcar el fallo como listo habilitaba el apagado
    // contra un puerto que no era nuestro.
    let startupReported = false;
    const startupTimeout = setTimeout(() => {
        if (!startupReported) {
            startupReported = true;
            console.error('[Main] Server startup timed out after 30 s');
            if (headless && !quedarse) {
                informar(ordenInicial, 'AmoxSQL could not start its server in 30 s.\n', true);
                app.exit(ordenes.CODIGO.fallo);
                return;
            }
            dialog.showErrorBox(
                'AmoxSQL — Error de inicio',
                'El servidor interno no respondió en 30 segundos.\n\n' +
                'Esto puede deberse a un conflicto en el puerto 3001 o a un problema ' +
                'con el módulo de base de datos.\n\n' +
                'La aplicación se cerrará. Revisa el registro de errores si el problema persiste.'
            );
            app.quit();
        }
    }, 30000);

    serverProcess.on('message', (msg) => {
        if (msg.type === 'secreto') {
            responderSecreto(serverProcess, msg);
            return;
        }
        if (msg.type === 'aviso') {
            programadorSistema.avisar(msg, mainWindow);
            return;
        }
        if (msg.type === 'programador') {
            programadorSistema.aplicar(msg.proxima, msg.activo).then((r) => {
                if (r?.error) console.warn('[Programador] La tarea del sistema:', r.error);
            });
            return;
        }
        if (msg.type === 'ready') {
            serverReady = true;
            startupReported = true;
            clearTimeout(startupTimeout);
            actualServerPort = msg.port || SERVER_PORT;
            if (!headless || quedarse) {
                console.log(`Server ready on port ${actualServerPort}. Creating window...`);
                createWindow();
            }
            // Las órdenes que esperaban al servidor (la de este arranque, u otras
            // que llegaron mientras arrancaba).
            for (const orden of enEspera.splice(0)) entregar(orden);
        } else if (msg.type === 'ejecutado') {
            ordenTerminada(msg.id, msg.codigo);
        } else if (msg.type === 'error') {
            startupReported = true;   // evita el doble dialogo, sin fingir que hay servidor
            clearTimeout(startupTimeout);
            console.error("Server failed to start:", msg.message);
            if (headless && !quedarse) {
                informar(ordenInicial, `AmoxSQL could not start its server: ${msg.message}\n`, true);
                app.exit(ordenes.CODIGO.fallo);
                return;
            }
            dialog.showErrorBox(
                'AmoxSQL — Error de inicio',
                `El servidor interno no pudo iniciarse:\n\n${msg.message}\n\nLa aplicación se cerrará.`
            );
            app.quit();
        }
    });

    // Si el servidor se muere, la ventana se queda abierta y en apariencia sana,
    // pero ya no hay backend: cada clic falla sin explicacion. Antes esto solo se
    // escribia en una consola que el usuario nunca ve. Ahora se dice.
    serverProcess.on('exit', (code) => {
        serverProcess = null;
        if (code === 0 || quitting) return;
        console.error(`Server process exited unexpectedly (code ${code})`);
        if (headless && !quedarse) {
            informar(ordenInicial, `AmoxSQL's server stopped unexpectedly (code ${code}).\n`, true);
            app.exit(ordenes.CODIGO.fallo);
            return;
        }
        dialog.showErrorBox(
            'AmoxSQL — El servidor interno se detuvo',
            `El servidor interno se detuvo de forma inesperada (codigo ${code}).

` +
            'La ventana sigue abierta pero ya no puede consultar datos ni guardar. ' +
            'Cierra AmoxSQL y vuelve a abrirlo.'
        );
    });

    // El reloj de lo programado, sólo con ventana: un arranque sin ventana
    // corre su orden (run o tick) y sale.
    serverProcess.postMessage({ type: 'start', port: SERVER_PORT, reloj: !headless || quedarse });
};

// ─── Second-instance handler ──────────────────────────────────────────────────
// If the user tries to open a second instance, focus the existing main window.
app.on('second-instance', (_event, _argv, _cwd, datos) => {
    // Una orden de la línea de comandos: acuse de recibo y al servidor.
    if (datos?.amoxsql === 'run' && datos.orden?.id) {
        try { ordenes.escribirJson(ordenes.rutaDelResultado(datos.orden.id), { id: datos.orden.id, estado: 'recibida' }); } catch { /* el que espera dará 4 */ }
        entregar({ ...datos.orden, entregada: true });
        return;
    }
    // El usuario abre AmoxSQL mientras corre una orden sin ventana: se abre
    // la ventana y este proceso se queda.
    if (headless && !mainWindow) {
        quedarse = true;
        if (serverReady) {
            createWindow();
            serverProcess?.postMessage({ type: 'reloj' });
        }
        return;
    }
    if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
    }
});

// ─── Graceful quit ────────────────────────────────────────────────────────────
// Give DuckDB time to flush any in-flight writes before the process dies.
app.on('before-quit', async (event) => {
    event.preventDefault();
    quitting = true;
    await shutdownServer();
    if (serverProcess) {
        serverProcess.kill();
        serverProcess = null;
    }
    app.removeAllListeners('before-quit');
    app.quit();
});

app.whenReady().then(() => {
    ponerMenu();
    // Sin el bloqueo, este arranque sólo entrega una orden y espera (o ya salió).
    if (!gotTheLock) return;
    initApp();
});

app.on('window-all-closed', () => {
    // Con órdenes en marcha no se sale: al terminar la última, sale solo.
    if (pendientes.size > 0) { headless = true; quedarse = false; return; }
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
