import { API_BASE } from '../api.js';
import { useState, useEffect, useRef, memo, useDeferredValue, useLayoutEffect, useCallback } from 'react';
import {
    LuFolder, LuFolderPlus, LuFilePlus, LuRefreshCw,
    LuArrowUp, LuEllipsisVertical, LuFileCode, LuBookOpen,
    LuTable, LuDatabase, LuFile, LuSearch, LuFileSpreadsheet, LuChartBar,
    LuPencil, LuTrash2, LuFileText, LuGitBranch, LuCopy, LuClipboard, LuType, LuShare2, LuLayoutDashboard,
    LuLayoutList, LuLayers, LuCode, LuColumns3, LuLoader, LuBrain,
    LuFileCode2, LuPackage, LuBot,
    LuFolderInput, LuEyeOff, LuExternalLink, LuScissors, LuCheck, LuSquare, LuSquareCheck, LuFiles, LuSparkles,
    LuPresentation, LuPlus, LuEllipsis, LuLink,
    LuChartColumn, LuChevronsDownUp, LuChevronRight, LuStar, LuFilter, LuColumns2, LuX,
} from "react-icons/lu";
import DeleteConfirmModal from './DeleteConfirmModal';
import AlertDialog from './AlertDialog';
import FilePreviewModal from './FilePreviewModal';
import ExportAiContextModal from './ExportAiContextModal';
import ExportDataModal from './ExportDataModal';
import GSheetsSection from './GSheetsSection';
import { useDialog } from './dialogs/DialogProvider';
import { comoAbrir, recordarApertura, olvidarApertura, moverPreferencia } from '../utils/preferenciaApertura';
import { tipoDeArchivo } from '../utils/tiposDeArchivo';
import { vigilar } from '../state/vigilante';
import { emitir } from '../eventos.js';
import { leerAmoxvis } from './DataVisualizer/vega/figura';
import { anidarRelacionados } from '../utils/anidarArchivos';
import { TIPOS_DE_FILTRO, buscarEnProyecto, carpetasConCambios } from '../utils/filtroDeArchivos';
import { EditoresAbiertos, Favoritos } from './explorador/SeccionesExplorador';

import { Cargando, Fallo, Vacio } from './base/Estados';
import Menu from './base/Menu';
import { useListaConTeclado } from '../hooks/useListaConTeclado';
/**
 * A partir de aquí se pregunta antes de abrir en el editor.
 *
 * No es el umbral del buscador del proyecto (2 MB) y no debe serlo: aquél lee
 * *todos* los archivos y el coste se multiplica; aquí se lee **uno**, pedido a
 * propósito. Lo que se evita no es el gasto sino la sorpresa.
 */
const AVISO_TAMANO = 5 * 1024 * 1024;

/**
 * «Hace 2 h», no «15/09/2026 13:41».
 *
 * Lo que se quiere saber mirando un árbol de archivos es **cuál se tocó hace
 * poco**, y una fecha absoluta obliga a calcularlo de cabeza en cada fila. La
 * exacta sigue estando al pasar el ratón, que es donde se busca cuando de
 * verdad hace falta.
 */
function haceCuanto(ms) {
    const seg = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (seg < 60) return 'now';
    const min = Math.floor(seg / 60);
    if (min < 60) return `${min} min`;
    const hor = Math.floor(min / 60);
    if (hor < 24) return `${hor} h`;
    const dia = Math.floor(hor / 24);
    if (dia < 7) return `${dia} d`;
    // Pasada una semana el relativo deja de informar —«hace 43 d» no le dice
    // nada a nadie— y la fecha vuelve a ser mejor.
    return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const FileExplorer = ({ editorSettings = {}, projectPath = '', archivoActivo = null, pestanas = null, onActivarPestana, onCerrarPestana, onAbrirAlLado, onFileClick, onFileOpen, onNewFile, onNewFolder, onImportFile, onQueryFile, onQuerySql, onPreviewFile, onEditChart, onEditChartWithSql, onCreateNotebookFromFiles, refreshTrigger }) => {
    const { confirmAsync } = useDialog();
    const [files, setFiles] = useState([]);
    const [currentPath, setCurrentPath] = useState('');

    // ── 6.0 (M11): la vista de árbol (opción de Settings › Behavior), lo oculto
    // y el archivo activo. La vista de serie sigue siendo carpeta a carpeta.
    const vistaArbol = (editorSettings?.explorerVista || 'carpetas') === 'arbol';
    const [mostrarOcultos, setMostrarOcultos] = useState(() => {
        try { return localStorage.getItem('amoxsql-fe-ocultos') === '1'; } catch { return false; }
    });
    const alternarOcultos = () => setMostrarOcultos(v => {
        try { localStorage.setItem('amoxsql-fe-ocultos', v ? '0' : '1'); } catch { /* sólo esta sesión */ }
        return !v;
    });
    // Lo que empieza por punto (.git, .amoxsql, .claude, .tmp…) no es del usuario.
    const esVisible = (f) => mostrarOcultos || !String(f.name).startsWith('.');
    const claveAbiertas = `amoxsql-fe-abiertas:${projectPath}`;
    const [abiertas, setAbiertas] = useState(() => {
        try { return new Set(JSON.parse(localStorage.getItem(claveAbiertas) || '[]')); } catch { return new Set(); }
    });
    const [hijos, setHijos] = useState(() => new Map());   // carpeta → su contenido
    // 6.0 (M11): un .amoxvis bajo el .sql del que sale (Settings › Nest Related Files).
    const anidar = editorSettings?.anidarArchivos ?? true;
    // Qué .sql tienen sus gráficos a la vista (no son carpetas: no se leen ni se recuerdan).
    const [conGraficosAbiertos, setConGraficosAbiertos] = useState(() => new Set());
    const alternarAnidados = (ruta) => setConGraficosAbiertos(prev => {
        const n = new Set(prev);
        if (n.has(ruta)) n.delete(ruta); else n.add(ruta);
        return n;
    });
    const estaAbierta = (f) => (f.isDirectory ? abiertas : conGraficosAbiertos).has(f.path.replace(/\\/g, '/'));
    // 6.0 (M11): favoritos, por proyecto.
    const claveFavoritos = `amoxsql-fe-favoritos:${projectPath}`;
    const [favoritos, setFavoritos] = useState(() => {
        try { return JSON.parse(localStorage.getItem(claveFavoritos) || '[]'); } catch { return []; }
    });
    useEffect(() => {
        try { setFavoritos(JSON.parse(localStorage.getItem(claveFavoritos) || '[]')); } catch { setFavoritos([]); }
    }, [claveFavoritos]);
    const guardarFavoritos = (lista) => {
        setFavoritos(lista);
        try { localStorage.setItem(claveFavoritos, JSON.stringify(lista)); } catch { /* sólo esta sesión */ }
    };
    const rutaNorm = (p) => String(p || '').replace(/\\/g, '/');
    // La ruta en el disco, con las barras del sistema (6.0, M11: «Copy Path»).
    const rutaAbsoluta = (f) => {
        if (f.fullPath) return f.fullPath;
        const base = String(projectPath || '').replace(/[\\/]+$/, '');
        const ruta = `${base}/${rutaNorm(f.path)}`;
        return /^[A-Za-z]:/.test(base) ? ruta.replace(/\//g, '\\') : ruta;
    };
    const esFavorito = (f) => favoritos.some(x => x.path === rutaNorm(f.path));
    const alternarFavorito = (f) => {
        const ruta = rutaNorm(f.path);
        guardarFavoritos(esFavorito(f)
            ? favoritos.filter(x => x.path !== ruta)
            : [...favoritos, { path: ruta, name: f.name, isDirectory: !!f.isDirectory }]);
    };
    const visiblesRef = useRef([]);                        // las filas en pantalla, en orden (para Shift+clic)
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    // 6.0.2: una sola barra. Muestra la ruta; la lupa la vuelve buscador.
    const [modoBusqueda, setModoBusqueda] = useState(false);
    const busquedaRef = useRef(null);
    useEffect(() => { if (modoBusqueda) busquedaRef.current?.focus(); }, [modoBusqueda]);
    const deferredSearchQuery = useDeferredValue(searchQuery);
    // 6.0 (M11): con texto o con un tipo marcado se busca en TODO el proyecto
    // (el índice de /api/files/index), no sólo en la carpeta en pantalla.
    const [tiposFiltro, setTiposFiltro] = useState(() => {
        try { return new Set(JSON.parse(localStorage.getItem('amoxsql-fe-tipos') || '[]')); } catch { return new Set(); }
    });
    const guardarTipos = (n) => {
        try { localStorage.setItem('amoxsql-fe-tipos', JSON.stringify([...n])); } catch { /* sólo esta sesión */ }
        return n;
    };
    const alternarTipo = (id) => setTiposFiltro(prev => {
        const n = new Set(prev);
        if (n.has(id)) n.delete(id); else n.add(id);
        return guardarTipos(n);
    });
    const limpiarTipos = () => setTiposFiltro(guardarTipos(new Set()));
    const [menuFiltro, setMenuFiltro] = useState(false);
    const menuFiltroRef = useRef(null);
    useEffect(() => {
        if (!menuFiltro) return;
        const fuera = (e) => { if (!menuFiltroRef.current?.contains(e.target)) setMenuFiltro(false); };
        const tecla = (e) => { if (e.key === 'Escape') setMenuFiltro(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [menuFiltro]);
    const buscandoEnProyecto = !!deferredSearchQuery.trim() || tiposFiltro.size > 0;
    const [indice, setIndice] = useState(null);
    useEffect(() => {
        if (!buscandoEnProyecto || indice !== null) return;
        let vigente = true;
        fetch(`${API_BASE}/api/files/index`)
            .then(r => (r.ok ? r.json() : []))
            .then(data => { if (vigente) setIndice(limpiarListado(data)); })
            .catch(() => { if (vigente) setIndice([]); });
        return () => { vigente = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [buscandoEnProyecto, indice]);

    // Context Menu State
    const [contextMenu, setContextMenu] = useState(null); // { x, y, file }
    const contextMenuRef = useRef(null);
    const wrapperRef = useRef(null);

    // Auto-reposition context menu if it overflows the viewport
    useLayoutEffect(() => {
        if (!contextMenu || !contextMenuRef.current) return;
        const el = contextMenuRef.current;
        const rect = el.getBoundingClientRect();
        const viewH = window.innerHeight;
        const viewW = window.innerWidth;
        const pad = 8; // safety padding from viewport edges
        let newY = contextMenu.y;
        let newX = contextMenu.x;

        // Flip vertically if overflowing bottom
        if (rect.bottom > viewH - pad) {
            newY = Math.max(pad, contextMenu.y - rect.height);
        }
        // Nudge left if overflowing right
        if (rect.right > viewW - pad) {
            newX = Math.max(pad, viewW - rect.width - pad);
        }

        if (newY !== contextMenu.y || newX !== contextMenu.x) {
            el.style.top = `${newY}px`;
            el.style.left = `${newX}px`;
        }
    }, [contextMenu]);

    // Rename State
    const [renamingFile, setRenamingFile] = useState(null); // file object being renamed
    const [renameValue, setRenameValue] = useState('');

    // Delete Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [fileToDelete, setFileToDelete] = useState(null);
    const [deleteTargets, setDeleteTargets] = useState([]); // bulk delete: all files to remove

    // Alert Modal State
    const [alertData, setAlertData] = useState({ isOpen: false, message: '', title: 'Error', type: 'error' });

    // File Preview State
    const [previewFilePath, setPreviewFilePath] = useState(null);
    const [aiContextFile, setAiContextFile] = useState(null); // { path, name } for Export for AI
    const [exportSqlQuery, setExportSqlQuery] = useState(null); // string SQL for "Export results…" on a .sql file
    const [linkedChartsLoading, setLinkedChartsLoading] = useState(false);
    // Fase 3 — procedencia, reverse lookup: { x, y, charts: [{name, path}] }
    // popover listing the .amoxvis files linked to a .sql file, opened from
    // its context menu when there's more than one (a single match opens
    // directly, no popover needed).
    const [linkedChartsMenu, setLinkedChartsMenu] = useState(null);
    const [exportSqlLoading, setExportSqlLoading] = useState(false);

    // Column Copy Loading State
    const [copyingColumns, setCopyingColumns] = useState(false);

    // Drag & Drop State
    const [dragOverFolder, setDragOverFolder] = useState(null); // path of folder being hovered

    // Multi-select State
    const [selectedFiles, setSelectedFiles] = useState(new Set());
    const [multiSelectMode, setMultiSelectMode] = useState(false);
    const lastClickedRef = useRef(null);

    // Clipboard State (Cut / Copy)
    const [clipboardFiles, setClipboardFiles] = useState([]); // [{path, name, isDirectory}]
    const [clipboardMode, setClipboardMode] = useState(null); // 'cut' | 'copy' | null

    // Move-to modal
    const [moveToModal, setMoveToModal] = useState(null); // { files: [...] }
    const [folderList, setFolderList] = useState([]);

    // Git status badges: Map<relativePath → statusLetter>
    const [gitStatusMap, setGitStatusMap] = useState({});

    // Sort/Group State
    const [sortMode, setSortMode] = useState(() => localStorage.getItem('amoxsql-fe-sort') || editorSettings?.defaultExplorerSort || 'default'); // 'default' | 'type' | 'name'

    useEffect(() => {
        if (editorSettings?.defaultExplorerSort && !localStorage.getItem('amoxsql-fe-sort')) {
            setSortMode(editorSettings.defaultExplorerSort);
        }
    }, [editorSettings?.defaultExplorerSort]);

    // El vigilante vive fuera del ciclo de render y necesita la carpeta ACTUAL
    // sin volver a suscribirse cada vez que navegas.
    const currentPathRef = useRef(currentPath);
    currentPathRef.current = currentPath;

    useEffect(() => {
        fetchFiles(currentPath);
    }, [currentPath]);

    // Refresh when parent triggers (e.g. after folder creation)
    useEffect(() => {
        if (refreshTrigger > 0) fetchFiles(currentPath);
    }, [refreshTrigger]);

    useEffect(() => {
        // Close context menu (and the linked-charts popover) on click outside
        const handleClick = () => { setContextMenu(null); setLinkedChartsMenu(null); };
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);

    /**
     * El arbol se entera solo de lo que aparece y desaparece.
     *
     * Antes habia que pulsar refrescar: un proceso escribia un archivo y no
     * salia hasta que lo pedias, con lo cual «no esta» y «no lo has mirado» se
     * veian igual. Sale gratis del mismo vigilante que protege las pestañas.
     *
     * Se re-lee con retardo y sin spinner: un `git checkout` produce cientos de
     * avisos seguidos, y volver a listar la carpeta en cada uno seria peor que
     * no enterarse. Lo que importa es el estado en que queda, no cada paso.
     */
    useEffect(() => {
        let t = null;
        const quitar = vigilar(() => {
            clearTimeout(t);
            t = setTimeout(() => fetchFiles(currentPathRef.current, { silent: true }), 400);
        });
        return () => { clearTimeout(t); quitar(); };
    }, []);


    const fetchGitStatus = async () => {
        try {
            const res = await fetch(`${API_BASE}/api/git/status`);
            const data = await res.json();
            if (!data.isRepo || !Array.isArray(data.files)) { setGitStatusMap({}); return; }
            const map = {};
            for (const f of data.files) {
                // Normalize separators, use last segment + relative path as key
                const norm = f.path.replace(/\\/g, '/');
                map[norm] = f.status;
            }
            setGitStatusMap(map);
        } catch { /* git unavailable or no repo — silent */ }
    };

    // Lo que el explorador nunca enseña: las bases (van en Data) y lo que AmoxSQL
    // escribe para sí junto a los archivos del usuario (6.0, M1 · F7).
    const limpiarListado = (data) => data
        .filter(f => !f.name.endsWith('.duckdb') && !f.name.endsWith('.db') && !f.name.endsWith('.ducklake') && !f.name.endsWith('.ducklake.sqlite'))
        .filter(f => f.isDirectory || !/(\.sqlnb\.state\.json|\.wal|\.amoxtmp)$/i.test(f.name));

    // ── El árbol (6.0, M11) ──
    const vistaArbolRef = useRef(vistaArbol);
    vistaArbolRef.current = vistaArbol;
    const abiertasRef = useRef(abiertas);
    abiertasRef.current = abiertas;
    const cargarCarpeta = async (ruta) => {
        try {
            const r = await fetch(`${API_BASE}/api/files?path=${encodeURIComponent(ruta)}`);
            if (!r.ok) throw new Error();
            const data = limpiarListado(await r.json());
            setHijos(prev => new Map(prev).set(ruta, data));
        } catch {
            // Ya no existe (la borraron o la movieron): se deja de tener abierta.
            setAbiertas(prev => { if (!prev.has(ruta)) return prev; const n = new Set(prev); n.delete(ruta); return n; });
        }
    };
    const recargarAbiertas = () => { for (const ruta of abiertasRef.current) cargarCarpeta(ruta); };
    useEffect(() => {
        try { localStorage.setItem(claveAbiertas, JSON.stringify([...abiertas])); } catch { /* sólo esta sesión */ }
    }, [abiertas, claveAbiertas]);
    const alternarCarpeta = (ruta) => {
        setAbiertas(prev => {
            const n = new Set(prev);
            if (n.has(ruta)) n.delete(ruta);
            else { n.add(ruta); if (!hijos.has(ruta)) cargarCarpeta(ruta); }
            return n;
        });
    };
    const plegarTodo = () => setAbiertas(new Set());
    // Al pasar a árbol: desde la raíz, y con lo que estaba abierto ya leído.
    useEffect(() => {
        if (!vistaArbol) return;
        if (currentPath) setCurrentPath('');
        recargarAbiertas();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [vistaArbol]);
    // Revelar el archivo activo: en árbol se abren sus carpetas; la fila se marca
    // y se trae a la vista.
    useEffect(() => {
        if (!archivoActivo || !vistaArbol) return;
        const partes = String(archivoActivo).replace(/\\/g, '/').split('/').filter(Boolean);
        const carpetas = partes.slice(0, -1).map((_, i) => partes.slice(0, i + 1).join('/'));
        if (!carpetas.length) return;
        setAbiertas(prev => {
            const faltan = carpetas.filter(c => !prev.has(c));
            if (!faltan.length) return prev;
            faltan.forEach(cargarCarpeta);
            return new Set([...prev, ...faltan]);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [archivoActivo, vistaArbol]);
    const activoNorm = archivoActivo ? String(archivoActivo).replace(/\\/g, '/') : null;
    const listaRef = useRef(null);
    useEffect(() => {
        if (!activoNorm) return;
        const t = setTimeout(() => {
            const fila = listaRef.current?.querySelector(`[data-ruta="${CSS.escape(activoNorm)}"]`);
            fila?.scrollIntoView({ block: 'nearest' });
        }, 150);
        return () => clearTimeout(t);
    }, [activoNorm, hijos]);

    const fetchFiles = async (path, { silent = false } = {}) => {
        if (!silent) setLoading(true);
        setError(null);
        try {
            const response = await fetch(`${API_BASE}/api/files?path=${encodeURIComponent(path)}`);
            if (!response.ok) throw new Error('Failed to fetch files');
            let data = await response.json();

            data = limpiarListado(data);

            // Sort: directories first, then files
            data.sort((a, b) => {
                if (a.isDirectory === b.isDirectory) return a.name.localeCompare(b.name);
                return a.isDirectory ? -1 : 1;
            });
            setFiles(data);
            setIndice(null);   // se vuelve a leer la próxima vez que haga falta
            if (vistaArbolRef.current) recargarAbiertas();
            fetchGitStatus(); // non-blocking — update badges independently
        } catch (err) {
            setError(err.message);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    /**
     * Abre un archivo en el editor de texto, avisando antes si es enorme.
     *
     * El umbral es **mucho más alto que el del buscador del proyecto** (2 MB) y
     * eso es deliberado: el buscador lee *todos* los archivos y el coste se
     * multiplica, mientras que aquí se lee **uno** y el usuario lo ha pedido a
     * propósito. Lo que se evita es distinto — no un gasto, sino una ventana
     * bloqueada durante varios segundos sin que nadie avisara.
     *
     * Se pregunta, no se impide: si alguien quiere abrir un registro de 40 MB,
     * es asunto suyo. Lo que no puede pasar es que se abra solo y parezca que
     * la aplicación se colgó.
     */
    const abrirComoTexto = async (file) => {
        if (file.sizeBytes != null && file.sizeBytes > AVISO_TAMANO) {
            const sigue = await confirmAsync({
                title: 'This is a large file',
                message: `${file.name} is ${formatBytes(file.sizeBytes)}. Opening it may take a while and slow the editor down for a bit.`,
                confirmLabel: 'Open anyway',
                cancelLabel: 'Cancel',
            });
            if (!sigue) return;
        }
        onFileOpen(file.path);
    };

    const handleNavigate = (file) => {
        if (renamingFile) return; // Don't navigate while renaming
        if (file.isDirectory) {
            if (vistaArbol) alternarCarpeta(file.path.replace(/\\/g, '/'));
            else setCurrentPath(file.path.replace(/\\/g, '/'));
        } else {
            const lowerName = file.name.toLowerCase();
            /**
             * **Lo que el usuario dijo de ESTE archivo gana a todo lo demás.**
             *
             * Va lo primero a propósito: si alguien marcó su `config.json` como
             * texto, no hay regla por extensión que deba discutírselo. Es la
             * única forma de resolver que un `.json` sea unas veces datos y
             * otras configuración — por la extensión no se distinguen.
             */
            if (comoAbrir(projectPath, file.path) === 'texto') {
                abrirComoTexto(file);
                return;
            }
            // SQL scripts & notebooks & markdown & deck files → open in editor
            if (lowerName.endsWith('.sql') || lowerName.endsWith('.sqlnb') || lowerName.endsWith('.sqlchain') || lowerName.endsWith('.md') || lowerName.endsWith('.amoxdeck') || lowerName.endsWith('.amoxdiagram') || lowerName.endsWith('.amoxcanvas')) {
                onFileOpen(file.path);
                // Chart configs → open chart editor
            } else if (lowerName.endsWith('.amoxvis')) {
                onEditChart && onEditChart(file.path);
                // Excel -> always open as direct query (SELECT * FROM ... LIMIT 100)
            } else if (lowerName.match(/\.(xlsx|xls)$/)) {
                onQueryFile && onQueryFile(file.path);
                // Structured Data Files → check user settings for preview vs query
            } else if (lowerName.match(/\.(csv|parquet|json)$/)) {
                const action = editorSettings?.defaultDataFileAction || 'preview';
                if (action === 'preview') {
                    setPreviewFilePath(file.path);
                } else {
                    onQueryFile && onQueryFile(file.path);
                }
                // Everything else → open as text
            } else {
                abrirComoTexto(file);
            }
        }
    };



    // Un favorito: el archivo se abre como desde su fila; una carpeta se muestra
    // (en árbol, desplegada con las de encima; si no, se entra en ella).
    const abrirFavorito = (f) => {
        if (!f.isDirectory) { handleNavigate(f); return; }
        if (!vistaArbol) { setCurrentPath(f.path); return; }
        const partes = f.path.split('/').filter(Boolean);
        const carpetas = partes.map((_, i) => partes.slice(0, i + 1).join('/'));
        setAbiertas(prev => {
            const faltan = carpetas.filter(c => !prev.has(c));
            faltan.forEach(cargarCarpeta);
            return new Set([...prev, ...faltan]);
        });
        setTimeout(() => listaRef.current?.querySelector(`[data-ruta="${CSS.escape(f.path)}"]`)?.scrollIntoView({ block: 'nearest' }), 200);
    };

    const handleUp = () => {
        if (!currentPath) return;
        const parts = currentPath.split('/');
        parts.pop();
        setCurrentPath(parts.join('/'));
    };

    const handleContextMenu = (e, file) => {
        e.preventDefault();
        setContextMenu({
            x: e.clientX,
            y: e.clientY,
            file: file
        });
    };

    // Special folder icons for canonical workspace folders
    const SPECIAL_FOLDER_ICONS = {
        queries:   <LuFileCode2 size={14} color="var(--icon-sql)" />,
        notebooks: <LuBookOpen  size={14} color="var(--icon-notebook)" />,
        charts:    <LuChartBar  size={14} color="var(--icon-parquet)" />,
        chains:    <LuGitBranch size={14} color="var(--accent-primary)" />,
        data:      <LuDatabase  size={14} color="var(--icon-sql)" />,
        exports:   <LuPackage   size={14} color="var(--text-muted)" />,
        context:   <LuBrain     size={14} color="var(--accent-primary)" />,
        agent:     <LuBot       size={14} color="var(--accent-primary)" />,
    };

    const getIcon = (file) => {
        const lowerName = file.name.toLowerCase();
        if (file.isDirectory) {
            if (SPECIAL_FOLDER_ICONS[lowerName]) return SPECIAL_FOLDER_ICONS[lowerName];
            return <LuFolder size={14} color="var(--icon-folder)" />;
        }
        if (lowerName.endsWith('.sql')) return <LuFileCode size={14} color="var(--icon-sql)" />;
        if (lowerName.endsWith('.sqlnb')) return <LuBookOpen size={14} color="var(--icon-notebook)" />;
        if (lowerName.endsWith('.sqlchain')) return <LuGitBranch size={14} color="var(--accent-primary)" />;
        if (lowerName.endsWith('.md')) return <LuFileText size={14} color="var(--icon-md)" />;
        if (lowerName.endsWith('.amoxdeck')) return <LuPresentation size={14} color="var(--accent-primary)" />;
        if (lowerName.endsWith('.amoxdiagram')) return <LuShare2 size={14} color="var(--accent-primary)" />;
        if (lowerName.endsWith('.amoxcanvas')) return <LuLayoutDashboard size={14} color="var(--accent-primary)" />;
        if (lowerName.endsWith('.amoxvis')) return <LuChartBar size={14} color="var(--icon-parquet)" />;
        if (lowerName.match(/\.(xlsx|xls)$/i)) return <LuFileSpreadsheet size={14} color="var(--icon-excel)" />;
        if (lowerName.match(/\.csv$/i)) return <LuFileSpreadsheet size={14} color="var(--icon-csv)" />;
        if (lowerName.match(/\.parquet$/i)) return <LuTable size={14} color="var(--icon-parquet)" />;
        if (lowerName.match(/\.json$/i)) return <LuTable size={14} color="var(--icon-json)" />;
        if (lowerName.match(/\.(duckdb|db)$/i)) return <LuDatabase size={14} color="var(--icon-default)" />;
        /**
         * Lo que la tabla reconoce como texto lleva icono, aunque no sea de los
         * nuestros. Antes un `profiles.yml`, un `carga.py` y un binario
         * compartían el mismo icono genérico: el árbol no distinguía **lo que
         * se puede leer de lo que no**, que es lo primero que se mira.
         */
        const info = tipoDeArchivo(file.name);
        if (info.tipo === 'texto') {
            if (info.idioma === 'python' || info.idioma === 'r' || info.idioma === 'javascript'
                || info.idioma === 'typescript' || info.idioma === 'shell' || info.idioma === 'powershell'
                || info.idioma === 'bat') {
                return <LuCode size={14} color="var(--icon-default)" />;
            }
            if (info.idioma === 'yaml' || info.idioma === 'ini' || info.idioma === 'dockerfile'
                || info.idioma === 'makefile' || info.idioma === 'xml') {
                return <LuFileCode2 size={14} color="var(--icon-default)" />;
            }
            return <LuFileText size={14} color="var(--icon-default)" />;
        }
        return <LuFile size={14} color="var(--icon-default)" />;
    };

    const formatBytes = (bytes) => {
        if (bytes === 0) return '0 B';
        const k = 1024, sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    // --- Sort / Group helpers ---
    const SORT_MODES = ['default', 'name', 'modified', 'type', 'extension', 'size'];
    const SORT_LABELS = {
        default: 'Default (dirs first)',
        name: 'By name (A→Z)',
        modified: 'By date modified (newest first)',
        type: 'By Category',
        extension: 'By Extension',
        size: 'By Size (largest first)'
    };

    const getFileTypeGroup = (file) => {
        if (file.isDirectory) return '0_Folders';
        const n = file.name.toLowerCase();
        if (n.endsWith('.sql')) return '1_SQL Scripts';
        if (n.endsWith('.sqlnb')) return '2_Notebooks';
        if (n.endsWith('.sqlchain')) return '3_Chains';
        if (n.match(/\.(csv|tsv|parquet)$/)) return '4_Tabular Data';
        if (n.match(/\.(json|jsonl|ndjson)$/)) return '5_JSON Data';
        if (n.match(/\.(xlsx|xls)$/)) return '6_Excel';
        if (n.endsWith('.amoxvis')) return '7_Charts';
        if (n.endsWith('.amoxdeck')) return '7b_Decks';
        if (n.endsWith('.amoxdiagram')) return '7c_Diagrams';
        if (n.endsWith('.amoxcanvas')) return '7d_Canvases';
        if (n.match(/\.(md|mdx|txt|rst)$/)) return '8_Documentation';
        if (n.match(/\.(yml|yaml|toml|ini|env|cfg|conf)$/)) return '9_Config';
        return 'A_Other';
    };

    const getExtGroup = (file) => {
        if (file.isDirectory) return '0_Folders';
        const ext = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
        return ext ? `1_.${ext}` : '2_No extension';
    };

    // Ordena una lista (la carpeta actual, o un nivel del árbol).
    const ordenarLista = (filtered) => {
        if (sortMode === 'modified') {
            return [...filtered].sort((a, b) => {
                if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
                return (b.mtimeMs || 0) - (a.mtimeMs || 0) || a.name.localeCompare(b.name);
            });
        }
        if (sortMode === 'name') {
            return [...filtered].sort((a, b) => {
                if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
                return a.name.localeCompare(b.name);
            });
        }
        if (sortMode === 'type') {
            return [...filtered].sort((a, b) => {
                const ga = getFileTypeGroup(a), gb = getFileTypeGroup(b);
                if (ga !== gb) return ga.localeCompare(gb);
                return a.name.localeCompare(b.name);
            });
        }
        if (sortMode === 'extension') {
            return [...filtered].sort((a, b) => {
                const ea = getExtGroup(a), eb = getExtGroup(b);
                if (ea !== eb) return ea.localeCompare(eb);
                return a.name.localeCompare(b.name);
            });
        }
        if (sortMode === 'size') {
            return [...filtered].sort((a, b) => {
                if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
                return (b.sizeBytes || 0) - (a.sizeBytes || 0);
            });
        }
        // default: dirs first, then alpha
        return [...filtered].sort((a, b) => (a.isDirectory === b.isDirectory ? a.name.localeCompare(b.name) : (a.isDirectory ? -1 : 1)));
    };
    const sortedFiles = ordenarLista(files.filter(esVisible).filter(f => f.name.toLowerCase().includes(deferredSearchQuery.toLowerCase())));

    // Group files when in 'type' or 'extension' mode
    const groupedFiles = (() => {
        if (vistaArbol || (sortMode !== 'type' && sortMode !== 'extension')) return null;
        const groupFn = sortMode === 'type' ? getFileTypeGroup : getExtGroup;
        const groups = {};
        sortedFiles.forEach(f => {
            const g = groupFn(f);
            const label = g.replace(/^\w+_/, ''); // strip sort prefix
            if (!groups[label]) groups[label] = [];
            groups[label].push(f);
        });
        return groups;
    })();

    const elegirOrden = (modo) => {
        setSortMode(modo);
        try { localStorage.setItem('amoxsql-fe-sort', modo); } catch { /* sin almacenamiento, sólo esta sesión */ }
    };

    // The header's menus («+ New» and «…»): one open at a time; a click outside or Escape closes it.
    const [menuCabecera, setMenuCabecera] = useState(null);
    const menuCabeceraRef = useRef(null);
    useEffect(() => {
        if (!menuCabecera) return;
        const fuera = (e) => { if (!menuCabeceraRef.current?.contains(e.target)) setMenuCabecera(null); };
        const tecla = (e) => { if (e.key === 'Escape') setMenuCabecera(null); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [menuCabecera]);

    // --- Rename Logic ---
    const startRename = (file) => {
        setRenamingFile(file);
        setRenameValue(file.name);
        setContextMenu(null);
    };

    const commitRename = async () => {
        if (!renamingFile || !renameValue.trim() || renameValue === renamingFile.name) {
            setRenamingFile(null);
            return;
        }

        try {
            const oldPath = renamingFile.path;
            // Build new path: same directory, new name
            const pathParts = oldPath.replace(/\\/g, '/').split('/');
            pathParts[pathParts.length - 1] = renameValue.trim();
            const newPath = pathParts.join('/');

            const response = await fetch(`${API_BASE}/api/file/rename`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ oldPath, newPath })
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || 'Rename failed');
            }

            // La preferencia de apertura va con el archivo: se guardó contra su
            // ruta, y sin esto renombrar un `config.json` marcado como texto lo
            // devolvería a abrirse como tabla sin que nadie lo pidiera.
            moverPreferencia(projectPath, oldPath, newPath);
            // Un favorito sigue al archivo (o a lo que había dentro de la carpeta).
            const viejo = rutaNorm(oldPath);
            if (favoritos.some(x => x.path === viejo || x.path.startsWith(viejo + '/'))) {
                guardarFavoritos(favoritos.map(x => x.path === viejo
                    ? { ...x, path: newPath, name: renameValue.trim() }
                    : x.path.startsWith(viejo + '/') ? { ...x, path: newPath + x.path.slice(viejo.length) } : x));
            }

            setRenamingFile(null);
            fetchFiles(currentPath, { silent: true });
        } catch (err) {
            setAlertData({ isOpen: true, message: `Rename failed: ${err.message}`, title: 'Rename error', type: 'error' });
            setRenamingFile(null);
        }
    };

    // --- Delete Logic ---
    const handleDeleteClick = (file) => {
        setContextMenu(null);
        // If the clicked file is part of a multi-selection, delete the whole selection.
        const targets = (selectedFiles.size > 1 && selectedFiles.has(file.path))
            ? getSelectedFileObjects()
            : [file];
        setDeleteTargets(targets);
        setFileToDelete(file);
        setDeleteModalOpen(true);
    };

    const confirmDelete = async () => {
        const targets = deleteTargets.length > 0 ? deleteTargets : (fileToDelete ? [fileToDelete] : []);
        if (targets.length === 0) return;
        const failures = [];
        for (const t of targets) {
            try {
                const response = await fetch(`${API_BASE}/api/file/delete`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: t.path, isDirectory: t.isDirectory })
                });
                if (!response.ok) {
                    const data = await response.json();
                    failures.push(`${t.name}: ${data.error || 'delete failed'}`);
                }
            } catch (err) {
                failures.push(`${t.name}: ${err.message}`);
            }
        }
        fetchFiles(currentPath);
        setFileToDelete(null);
        setDeleteTargets([]);
        setSelectedFiles(new Set());
        if (failures.length > 0) throw new Error(failures.join('\n'));
    };

    // --- Duplicate ---
    const duplicateFile = async (file) => {
        setContextMenu(null);
        try {
            const res = await fetch(`${API_BASE}/api/file/copy`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sourcePath: file.path })
            });
            if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
            fetchFiles(currentPath, { silent: true });
        } catch (err) {
            setAlertData({ isOpen: true, message: `Duplicate failed: ${err.message}`, title: 'Error', type: 'error' });
        }
    };

    // --- Add to .gitignore ---
    const addToGitignore = async (file) => {
        setContextMenu(null);
        const pattern = file.isDirectory ? `${file.path.replace(/\\/g, '/')}/` : file.path.replace(/\\/g, '/');
        try {
            const res = await fetch(`${API_BASE}/api/git/ignore`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pattern })
            });
            const data = await res.json();
            if (data.alreadyExists) {
                setAlertData({ isOpen: true, message: `"${pattern}" is already in .gitignore`, title: 'Info', type: 'info' });
            }
        } catch (err) {
            setAlertData({ isOpen: true, message: `Failed: ${err.message}`, title: 'Error', type: 'error' });
        }
    };

    // --- Reveal in OS Explorer ---
    const revealInExplorer = async (file) => {
        setContextMenu(null);
        try {
            await fetch(`${API_BASE}/api/file/reveal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filePath: file.path })
            });
        } catch { /* silent */ }
    };

    // --- Move To... (opens folder picker) ---
    const openMoveTo = async (filesToMove) => {
        setContextMenu(null);
        try {
            const res = await fetch(`${API_BASE}/api/folders`);
            const folders = await res.json();
            setFolderList(folders);
            setMoveToModal({ files: filesToMove });
        } catch { /* silent */ }
    };

    const executeMoveToFolder = async (destPath) => {
        if (!moveToModal) return;
        try {
            for (const f of moveToModal.files) {
                await fetch(`${API_BASE}/api/file/move`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ sourcePath: f.path, destinationDir: destPath })
                });
            }
            fetchFiles(currentPath, { silent: true });
            setSelectedFiles(new Set());
        } catch (err) {
            setAlertData({ isOpen: true, message: `Move failed: ${err.message}`, title: 'Error', type: 'error' });
        } finally {
            setMoveToModal(null);
        }
    };

    // --- Drag & Drop to move ---
    const handleFolderDrop = async (e, targetFolder) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOverFolder(null);
        try {
            const jsonData = e.dataTransfer.getData('application/json');
            if (!jsonData) return;
            const { path: sourcePath } = JSON.parse(jsonData);
            if (!sourcePath) return;
            const destDir = targetFolder.path;
            // Prevent dropping on self
            if (sourcePath === destDir || sourcePath.startsWith(destDir + '/')) return;

            // Optimistic removal — file disappears instantly
            setFiles(prev => prev.filter(f => f.path !== sourcePath));

            const res = await fetch(`${API_BASE}/api/file/move`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sourcePath, destinationDir: destDir })
            });
            if (!res.ok) {
                const d = await res.json();
                setAlertData({ isOpen: true, message: d.error, title: 'Move error', type: 'error' });
            }
            fetchFiles(currentPath, { silent: true });
        } catch { /* silent */ }
    };

    // --- Multi-select helpers ---
    const handleFileClick = (e, file) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            e.stopPropagation();
            setMultiSelectMode(true);
            setSelectedFiles(prev => {
                const next = new Set(prev);
                if (next.has(file.path)) next.delete(file.path);
                else next.add(file.path);
                return next;
            });
            lastClickedRef.current = file.path;
            return true; // signal: don't navigate
        }
        if (e.shiftKey && lastClickedRef.current) {
            e.preventDefault();
            e.stopPropagation();
            setMultiSelectMode(true);
            const allPaths = (vistaArbol || buscandoEnProyecto ? visiblesRef.current : sortedFiles).map(f => f.path);
            const fromIdx = allPaths.indexOf(lastClickedRef.current);
            const toIdx = allPaths.indexOf(file.path);
            if (fromIdx >= 0 && toIdx >= 0) {
                const [start, end] = fromIdx < toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
                setSelectedFiles(prev => {
                    const next = new Set(prev);
                    for (let i = start; i <= end; i++) next.add(allPaths[i]);
                    return next;
                });
            }
            return true;
        }
        // Normal click: clear selection
        if (selectedFiles.size > 0) {
            setSelectedFiles(new Set());
            setMultiSelectMode(false);
        }
        lastClickedRef.current = file.path;
        return false;
    };

    const getSelectedFileObjects = () => (vistaArbol || buscandoEnProyecto ? visiblesRef.current : sortedFiles).filter(f => selectedFiles.has(f.path));

    // Fase 4 — consolidar: turn a multi-selection of .sql / .amoxvis / .md
    // files into one notebook. Each becomes a cell in the SAME order they're
    // listed in the explorer; the notebook opens unsaved in the editor (the
    // editor itself is the preview — the user reviews/reorders/saves from
    // there, same as any other new file) rather than a bespoke dialog.
    const [creatingNotebook, setCreatingNotebook] = useState(false);
    const createNotebookFromSelection = async (files) => {
        if (creatingNotebook || !onCreateNotebookFromFiles) return;
        const supported = files.filter(f => !f.isDirectory && /\.(sql|amoxvis|md)$/i.test(f.name));
        if (supported.length === 0) {
            setAlertData({ isOpen: true, title: 'Create notebook', type: 'info', message: 'None of the selected files can become notebook cells — pick .sql, .amoxvis, or .md files.' });
            return;
        }
        setCreatingNotebook(true);
        try {
            const cells = [];
            for (const f of supported) {
                const res = await fetch(`${API_BASE}/api/file?path=${encodeURIComponent(f.path)}`);
                const data = await res.json();
                if (data.error) continue; // skip unreadable files rather than failing the whole batch
                const id = Date.now().toString() + Math.random().toString(36).slice(2, 8);
                if (f.name.toLowerCase().endsWith('.amoxvis')) {
                    let config = {};
                    config = leerAmoxvis(data.content); // un archivo ilegible queda en {} y la celda sin consulta
                    const { query, ...chartConfig } = config;
                    cells.push({ id, type: 'code', content: query || '', state: { chartConfig, viewMode: 'chart' } });
                } else if (f.name.toLowerCase().endsWith('.md')) {
                    cells.push({ id, type: 'markdown', content: data.content });
                } else {
                    cells.push({ id, type: 'code', content: data.content });
                }
            }
            if (cells.length === 0) {
                setAlertData({ isOpen: true, title: 'Create notebook', type: 'error', message: 'Could not read any of the selected files.' });
                return;
            }
            const payload = JSON.stringify({ version: '3.0', cells, environment: {} }, null, 2);
            onCreateNotebookFromFiles(payload);
            setContextMenu(null);
            setSelectedFiles(new Set());
            setMultiSelectMode(false);
        } catch (err) {
            setAlertData({ isOpen: true, title: 'Create notebook', type: 'error', message: err.message });
        } finally {
            setCreatingNotebook(false);
        }
    };

    // --- Clipboard Cut/Copy/Paste ---
    const cutFiles = (filesToCut) => {
        setClipboardFiles(filesToCut.map(f => ({ path: f.path, name: f.name, isDirectory: f.isDirectory })));
        setClipboardMode('cut');
        setContextMenu(null);
    };
    const copyFiles = (filesToCopy) => {
        setClipboardFiles(filesToCopy.map(f => ({ path: f.path, name: f.name, isDirectory: f.isDirectory })));
        setClipboardMode('copy');
        setContextMenu(null);
    };
    const pasteFiles = async () => {
        setContextMenu(null);
        if (clipboardFiles.length === 0) return;
        try {
            for (const f of clipboardFiles) {
                const endpoint = clipboardMode === 'cut' ? '/api/file/move' : '/api/file/copy';
                await fetch(`${API_BASE}${endpoint}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ sourcePath: f.path, destinationDir: currentPath })
                });
            }
            if (clipboardMode === 'cut') { setClipboardFiles([]); setClipboardMode(null); }
            fetchFiles(currentPath, { silent: true });
            setSelectedFiles(new Set());
        } catch (err) {
            setAlertData({ isOpen: true, message: `Paste failed: ${err.message}`, title: 'Error', type: 'error' });
        }
    };

    // --- Keyboard shortcuts ---
    useEffect(() => {
        const el = wrapperRef.current;
        if (!el) return;
        const handler = (e) => {
            // Only handle when this panel is focused
            if (!el.contains(document.activeElement) && document.activeElement !== el) return;
            if (e.key === 'F2' && selectedFiles.size === 1) {
                const f = sortedFiles.find(f => selectedFiles.has(f.path));
                if (f) { e.preventDefault(); startRename(f); }
            }
            if (e.key === 'Delete' && selectedFiles.size > 0) {
                e.preventDefault();
                const items = getSelectedFileObjects();
                // handleDeleteClick detects the multi-selection and deletes all of it.
                if (items.length > 0) handleDeleteClick(items[0]);
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'c' && selectedFiles.size > 0) {
                e.preventDefault(); copyFiles(getSelectedFileObjects());
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'x' && selectedFiles.size > 0) {
                e.preventDefault(); cutFiles(getSelectedFileObjects());
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'v' && clipboardFiles.length > 0) {
                e.preventDefault(); pasteFiles();
            }
        };
        el.addEventListener('keydown', handler);
        return () => el.removeEventListener('keydown', handler);
    }, [selectedFiles, clipboardFiles, clipboardMode, sortedFiles]);

    // Clear selection when navigating
    useEffect(() => {
        setSelectedFiles(new Set());
        setMultiSelectMode(false);
    }, [currentPath]);

    // Sistema de diseño S7: la lista se recorre con el teclado.
    const archivoDe = (el) => files.find((x) => x.path.replace(/\\/g, '/') === el?.dataset?.ruta) || null;
    useListaConTeclado(listaRef, {
        items: '.file-item',
        etiqueta: 'Files',
        // → en una carpeta (vista de carpetas) entra; en un .sql con gráficos, los despliega.
        onDerecha: (el) => {
            if (el.dataset.carpeta !== undefined) { el.click(); return; }
            el.querySelector('.fe-flecha:not(.fe-flecha--abierta):not(.fe-flecha--hueco)')?.click();
        },
        onIzquierda: () => { if (!vistaArbol && currentPath) handleUp(); },
        onRenombrar: (el) => { const a = archivoDe(el); if (a) startRename(a); },
        onBorrar: (el) => { const a = archivoDe(el); if (a) handleDeleteClick(a); },
    });

    return (
        <div ref={wrapperRef} className="fe-raiz" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Header */}
            <div className="sidebar-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <LuFolder size={14} /> Files
                </span>
                {/* 6.0 (M3, U4): nine icons → «+ New», Refresh and «…». The same actions,
                    named in a menu instead of guessed from a 13px icon. */}
                <div className="fe-header-actions" ref={menuCabeceraRef}>
                    <button
                        onClick={() => setMenuCabecera(m => (m === 'nuevo' ? null : 'nuevo'))}
                        title="New file or folder"
                        className="fe-header-nuevo"
                        aria-haspopup="menu"
                        aria-expanded={menuCabecera === 'nuevo'}
                    >
                        <LuPlus size={14} /> New
                    </button>
                    <button onClick={() => fetchFiles(currentPath)} title="Refresh" className="fe-header-btn">
                        <LuRefreshCw size={14} />
                    </button>
                    <button
                        onClick={() => setMenuCabecera(m => (m === 'mas' ? null : 'mas'))}
                        title="More"
                        className="fe-header-btn"
                        aria-haspopup="menu"
                        aria-expanded={menuCabecera === 'mas'}
                        style={{ color: sortMode !== 'default' ? 'var(--accent-primary)' : undefined }}
                    >
                        <LuEllipsis size={14} />
                    </button>
                    {menuCabecera === 'nuevo' && (
                        <div className="fe-header-menu" role="menu">
                            {[
                                ['sql', LuFilePlus, 'SQL query'],
                                ['sqlnb', LuBookOpen, 'SQL notebook'],
                                ['sqlchain', LuLink, 'Data Flow'],
                                ['amoxdeck', LuPresentation, 'Report Flow deck'],
                                ['amoxcanvas', LuLayoutDashboard, 'Canvas'],
                                ['amoxdiagram', LuShare2, 'Diagram'],
                                ['md', LuFileText, 'Markdown'],
                            ].map(([tipo, Icono, nombre]) => (
                                <button key={tipo} role="menuitem" className="fe-header-menu-item"
                                    onClick={() => { setMenuCabecera(null); onNewFile(currentPath, tipo); }}>
                                    <Icono size={14} /> {nombre}
                                </button>
                            ))}
                            <div className="fe-header-menu-sep" />
                            <button role="menuitem" className="fe-header-menu-item"
                                onClick={() => { setMenuCabecera(null); onNewFolder(currentPath); }}>
                                <LuFolderPlus size={14} /> Folder
                            </button>
                        </div>
                    )}
                    {menuCabecera === 'mas' && (
                        <div className="fe-header-menu fe-header-menu--derecha" role="menu">
                            <div className="fe-header-menu-titulo">Sort</div>
                            {SORT_MODES.map(modo => (
                                <button key={modo} role="menuitemradio" aria-checked={sortMode === modo} className="fe-header-menu-item"
                                    onClick={() => { setMenuCabecera(null); elegirOrden(modo); }}>
                                    {sortMode === modo ? <LuCheck size={14} /> : <span style={{ width: 13 }} />} {SORT_LABELS[modo]}
                                </button>
                            ))}
                            <div className="fe-header-menu-sep" />
                            <button role="menuitemcheckbox" aria-checked={mostrarOcultos} className="fe-header-menu-item"
                                onClick={() => { setMenuCabecera(null); alternarOcultos(); }}>
                                {mostrarOcultos ? <LuCheck size={14} /> : <span className="fe-hueco-icono" />} Show hidden files
                            </button>
                            {vistaArbol && (
                                <button role="menuitem" className="fe-header-menu-item" onClick={() => { setMenuCabecera(null); plegarTodo(); }}>
                                    <LuChevronsDownUp size={14} /> Collapse all
                                </button>
                            )}
                            {currentPath && !vistaArbol && (
                                <>
                                    <div className="fe-header-menu-sep" />
                                    <button role="menuitem" className="fe-header-menu-item" onClick={() => { setMenuCabecera(null); handleUp(); }}>
                                        <LuArrowUp size={14} /> Go up
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Breadcrumb + Search */}
            <div className="fe-nav-section">
                {/* 6.0.2: la ruta y el buscador son UNA barra. Con texto o con un tipo
                    marcado la lista es de todo el proyecto, así que la barra sigue
                    buscando; en la vista de árbol no hay ruta y siempre busca. */}
                {(() => {
                    const buscando = vistaArbol || modoBusqueda || !!searchQuery || tiposFiltro.size > 0;
                    const cerrarBusqueda = () => { setSearchQuery(''); setModoBusqueda(false); };
                    return (
                        <div className={`fe-barra${buscando ? ' fe-barra--buscando' : ''}`}>
                            {buscando ? (
                                <>
                                    <LuSearch size={12} className="fe-barra-lupa" />
                                    <input
                                        ref={busquedaRef}
                                        type="text"
                                        placeholder={vistaArbol ? 'Search files…' : 'Search in the project…'}
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Escape' && !vistaArbol) { e.preventDefault(); cerrarBusqueda(); } }}
                                        onBlur={(e) => {
                                            if (e.currentTarget.closest('.fe-barra')?.contains(e.relatedTarget)) return;
                                            if (!searchQuery) setModoBusqueda(false);
                                        }}
                                        className="fe-barra-input"
                                        aria-label="Search files"
                                    />
                                    {!vistaArbol && (
                                        <button type="button" className="fe-barra-boton" onClick={cerrarBusqueda} title="Back to the path (Esc)" aria-label="Back to the path">
                                            <LuX size={12} />
                                        </button>
                                    )}
                                </>
                            ) : (
                                <>
                                    {currentPath && (
                                        <button onClick={handleUp} className="fe-breadcrumb-up" title="Go up">
                                            <LuArrowUp size={12} />
                                        </button>
                                    )}
                                    <div className="fe-barra-ruta">
                                        {(() => {
                                            const parts = currentPath ? currentPath.split('/').filter(Boolean) : [];
                                            const crumbs = [{ label: '/', path: '' }, ...parts.map((seg, idx) => ({
                                                label: seg, path: parts.slice(0, idx + 1).join('/'),
                                            }))];
                                            const total = crumbs.length;
                                            return crumbs.map((c, i) => {
                                                const isLast = i === total - 1;
                                                const pct = total > 1 ? Math.round((i / (total - 1)) * 100) : 100;
                                                const color = `color-mix(in oklch, var(--text-primary) ${pct}%, var(--text-tertiary))`;
                                                return (
                                                    <span key={c.path || 'root'} className="fe-breadcrumb-part">
                                                        {i > 0 && <span className="fe-breadcrumb-sep">/</span>}
                                                        <span
                                                            onClick={() => { if (!isLast) setCurrentPath(c.path); }}
                                                            className={`fe-breadcrumb-segment${isLast ? ' active' : ''}`}
                                                            style={{ color, fontWeight: isLast ? 600 : 400 }}
                                                            title={c.label}
                                                        >
                                                            {c.label}
                                                        </span>
                                                    </span>
                                                );
                                            });
                                        })()}
                                    </div>
                                    <button type="button" className="fe-barra-boton" onClick={() => setModoBusqueda(true)} title="Search files" aria-label="Search files">
                                        <LuSearch size={12} />
                                    </button>
                                </>
                            )}
                            <div className="fe-filtro" ref={menuFiltroRef}>
                                <button
                                    type="button"
                                    className={`fe-filtro-boton${tiposFiltro.size ? ' fe-filtro-boton--activo' : ''}`}
                                    title="Filter by type"
                                    aria-expanded={menuFiltro}
                                    onClick={() => setMenuFiltro(v => !v)}
                                >
                                    <LuFilter size={12} />
                                    {tiposFiltro.size > 0 && <span>{tiposFiltro.size}</span>}
                                </button>
                                {menuFiltro && (
                                    <div className="fe-filtro-menu" role="menu">
                                        <div className="fe-filtro-titulo">Show only</div>
                                        {TIPOS_DE_FILTRO.map(t => (
                                            <button key={t.id} type="button" role="menuitemcheckbox" aria-checked={tiposFiltro.has(t.id)} className="fe-filtro-opcion" onClick={() => alternarTipo(t.id)}>
                                                {tiposFiltro.has(t.id) ? <LuCheck size={14} /> : <span className="fe-hueco-icono" />} {t.etiqueta}
                                            </button>
                                        ))}
                                        {tiposFiltro.size > 0 && (
                                            <button type="button" className="fe-filtro-opcion fe-filtro-opcion--limpiar" onClick={() => { limpiarTipos(); setMenuFiltro(false); }}>
                                                <span className="fe-hueco-icono" /> Show all types
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })()}
            </div>
            <div className="fe-secciones">
                <EditoresAbiertos
                    pestanas={pestanas}
                    icono={getIcon}
                    onActivar={(pane, id) => onActivarPestana?.(pane, id)}
                    onCerrar={(id) => onCerrarPestana?.(id)}
                />
                <Favoritos
                    favoritos={favoritos}
                    icono={getIcon}
                    archivoActivo={activoNorm}
                    onAbrir={abrirFavorito}
                    onQuitar={alternarFavorito}
                />
            </div>
            <ul className="file-list" ref={listaRef}>
                {loading && <Cargando />}
                {error && <Fallo titulo="Couldn't read this folder" detalle={error} onReintentar={() => fetchFiles(currentPath)} />}
                {!loading && !error && files.length === 0 && (
                    <Vacio
                        icono={LuFolder}
                        titulo="This folder is empty"
                        accion={<>
                            <button type="button" className="btn-primario btn--peq" onClick={() => onNewFile(currentPath, 'sql')}>New SQL file</button>
                            <button type="button" className="btn-secundario btn--peq" onClick={() => onNewFolder(currentPath)}>New folder</button>
                        </>}
                    />
                )}
                {!loading && !error && (() => {
                    // Con flecha: en árbol, o si en esta carpeta hay algún .sql con gráficos (alinea los nombres).
                    let conFlechas = vistaArbol;
                    const carpetasGit = carpetasConCambios(Object.keys(gitStatusMap));
                    const renderFileItem = (file, nivel = 0, conHijos = false, conCarpeta = false) => (
                        <li
                            key={file.path}
                            data-ruta={file.path.replace(/\\/g, '/')}
                            data-carpeta={file.isDirectory ? '' : undefined}
                            aria-expanded={vistaArbol && file.isDirectory ? estaAbierta(file) : undefined}
                            aria-selected={selectedFiles.has(file.path) || undefined}
                            style={vistaArbol || nivel > 0 ? { paddingLeft: 8 + nivel * 16 } : undefined}
                            className={`file-item${activoNorm && file.path.replace(/\\/g, '/') === activoNorm ? ' file-item--activo' : ''}${selectedFiles.has(file.path) ? ' file-item--selected' : ''}${clipboardMode === 'cut' && clipboardFiles.some(c => c.path === file.path) ? ' file-item--cut' : ''}${dragOverFolder === file.path ? ' file-item--drop-target' : ''}`}
                            draggable
                            onDragStart={(e) => {
                                e.dataTransfer.setData('text/plain', file.name);
                                e.dataTransfer.setData('application/json', JSON.stringify({ type: file.isDirectory ? 'folder' : 'file', path: file.path, name: file.name }));
                                // 6.0 (M11): soltado sobre el editor, se abre ahí.
                                if (!file.isDirectory) e.dataTransfer.setData('application/x-amox-archivo', file.path);
                                e.dataTransfer.effectAllowed = 'copyMove';
                            }}
                            onDragOver={file.isDirectory ? (e) => { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; setDragOverFolder(file.path); } : undefined}
                            onDragLeave={file.isDirectory ? () => setDragOverFolder(null) : undefined}
                            onDrop={file.isDirectory ? (e) => handleFolderDrop(e, file) : undefined}
                            onClick={(e) => { if (!handleFileClick(e, file)) handleNavigate(file); }}
                            onContextMenu={(e) => handleContextMenu(e, file)}
                            title={file.name}
                        >
                            {(conFlechas || conHijos || nivel > 0) && (
                                <span
                                    className={`fe-flecha${file.isDirectory || conHijos ? '' : ' fe-flecha--hueco'}${estaAbierta(file) ? ' fe-flecha--abierta' : ''}`}
                                    onClick={conHijos ? (e) => { e.stopPropagation(); alternarAnidados(file.path.replace(/\\/g, '/')); } : undefined}
                                    title={conHijos ? 'Charts saved from this query' : undefined}
                                >
                                    {(file.isDirectory || conHijos) && <LuChevronRight size={12} />}
                                </span>
                            )}
                            <span className="icon">
                                {multiSelectMode
                                    ? (selectedFiles.has(file.path)
                                        ? <LuSquareCheck size={14} color="var(--accent-primary)" />
                                        : <LuSquare size={14} color="var(--text-muted)" />)
                                    : getIcon(file)
                                }
                            </span>
                            {renamingFile && renamingFile.path === file.path ? (
                                <input
                                    autoFocus
                                    type="text"
                                    value={renameValue}
                                    onChange={(e) => setRenameValue(e.target.value)}
                                    onBlur={commitRename}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') commitRename();
                                        if (e.key === 'Escape') setRenamingFile(null);
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                    style={{
                                        flex: 1,
                                        background: 'var(--input-bg)',
                                        color: 'var(--text-active)',
                                        border: '1px solid var(--accent-color-user)',
                                        borderRadius: '4px',
                                        padding: '1px 4px',
                                        fontSize: '13px',
                                        outline: 'none',
                                        minWidth: 0
                                    }}
                                />
                            ) : (() => {
                                const lastDot = file.name.lastIndexOf('.');
                                const hasExt = !file.isDirectory && lastDot > 0;
                                const baseName = hasExt ? file.name.substring(0, lastDot) : file.name;
                                const extName = hasExt ? file.name.substring(lastDot) : '';
                                // Compute git status badge for this file
                                const fileNorm = file.path.replace(/\\/g, '/');
                                // Match by exact path or by filename only (for root-level files)
                                const gitStatus = gitStatusMap[fileNorm]
                                    || gitStatusMap[file.name]
                                    || (Object.keys(gitStatusMap).find(k => k.endsWith('/' + file.name)) ? gitStatusMap[Object.keys(gitStatusMap).find(k => k.endsWith('/' + file.name))] : undefined);
                                const GIT_BADGE_COLORS = { M: 'var(--color-warning)', A: 'var(--color-success)', D: 'var(--color-error)', '?': undefined };
                                return (
                                <>
                                    <span className="fe-nombre">
                                        {/* Cortado por el medio (6.0, M11): el final del nombre
                                            suele ser lo que lo distingue. */}
                                        <span className={`fe-nombre-cabeza${baseName.length > 16 ? ' fe-nombre-cabeza--larga' : ''}`}>{baseName.length > 16 ? baseName.slice(0, -6) : baseName}</span>
                                        <span className="fe-nombre-cola">{baseName.length > 16 ? baseName.slice(-6) : ''}{extName}</span>
                                        {conCarpeta && fileNorm.includes('/') && (
                                            <span className="fe-carpeta-pista">{fileNorm.slice(0, fileNorm.lastIndexOf('/'))}</span>
                                        )}
                                    </span>
                                    {file.isDirectory && carpetasGit.has(fileNorm) && (
                                        <span className="fe-git-punto" title="Has changes" />
                                    )}
                                    {gitStatus && (
                                        <span
                                            className={`fe-git-badge fe-git-badge--${gitStatus}`}
                                            style={{ color: GIT_BADGE_COLORS[gitStatus] || 'var(--text-muted)', flexShrink: 0 }}
                                            title={gitStatus === 'M' ? 'Modified' : gitStatus === 'A' ? 'Added' : gitStatus === 'D' ? 'Deleted' : 'Untracked'}
                                        >
                                            {gitStatus}
                                        </span>
                                    )}
                                    {(editorSettings?.showFileSizes ?? true) && file.sizeBytes != null && (
                                        <span className="fe-meta" style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '6px', flexShrink: 0 }}>
                                            {formatBytes(file.sizeBytes)}
                                        </span>
                                    )}
                                    {/* «Cuál toqué ayer» es la pregunta más
                                        frecuente sobre un árbol de archivos, y
                                        sólo se podía CONTESTAR ordenando. El
                                        dato estaba; faltaba enseñarlo. Va en
                                        relativo —«hace 2 h»— porque es lo que
                                        se quiere saber; la fecha exacta, al
                                        pasar el ratón. */}
                                    {file.mtimeMs != null && (
                                        <span
                                            className="fe-meta"
                                            style={{ fontSize: '11px', color: 'var(--text-disabled)', marginLeft: '6px', flexShrink: 0 }}
                                            title={new Date(file.mtimeMs).toLocaleString()}
                                        >
                                            {haceCuanto(file.mtimeMs)}
                                        </span>
                                    )}
                                    <span
                                        style={{ marginLeft: 'auto', flexShrink: 0, fontSize: '12px', color: 'var(--text-muted)', cursor: 'context-menu', padding: '0 0 0 6px', display: 'flex', alignItems: 'center' }}
                                        onClick={(e) => { e.stopPropagation(); handleContextMenu(e, file); }}
                                    >
                                        <LuEllipsisVertical size={14} />
                                    </span>
                                </>
                                );
                            })()}
                        </li>
                    );

                    if (buscandoEnProyecto) {
                        if (!indice) return <div className="fe-aviso-lista texto-tenue">Searching the project…</div>;
                        const hallados = buscarEnProyecto(indice, deferredSearchQuery, tiposFiltro).filter(esVisible);
                        visiblesRef.current = hallados;
                        if (!hallados.length) return <div className="fe-aviso-lista texto-tenue">Nothing in the project matches.</div>;
                        return hallados.map(f => renderFileItem(f, 0, false, true));
                    }
                    if (vistaArbol) {
                        const q = deferredSearchQuery.trim().toLowerCase();
                        const filas = [];
                        const coincide = (f, ruta) => {
                            if (!q || f.name.toLowerCase().includes(q)) return true;
                            if (!f.isDirectory) return false;
                            return (hijos.get(ruta) || []).filter(esVisible).some(h => coincide(h, h.path.replace(/\\/g, '/')));
                        };
                        const nivel = (lista, profundidad) => {
                            const visibles = ordenarLista(lista.filter(esVisible));
                            const { sueltos, anidados } = anidar && !q ? anidarRelacionados(visibles) : { sueltos: visibles, anidados: new Map() };
                            for (const f of sueltos) {
                                const ruta = f.path.replace(/\\/g, '/');
                                if (!coincide(f, ruta)) continue;
                                const suyos = anidados.get(ruta);
                                filas.push([f, profundidad, !!suyos]);
                                if (suyos && conGraficosAbiertos.has(ruta)) suyos.forEach(h => filas.push([h, profundidad + 1, false]));
                                if (f.isDirectory && abiertas.has(ruta) && hijos.has(ruta)) nivel(hijos.get(ruta), profundidad + 1);
                            }
                        };
                        nivel(files, 0);
                        visiblesRef.current = filas.map(([f]) => f);
                        return filas.map(([f, prof, conHijos]) => renderFileItem(f, prof, conHijos));
                    }
                    if (groupedFiles) {
                        // Grouped view (type or extension)
                        return Object.entries(groupedFiles).map(([groupLabel, groupItems]) => (
                            <div key={groupLabel}>
                                <div className="etiqueta-seccion">
                                    <span className="etiqueta-seccion-titulo">{groupLabel}</span>
                                    <span className="etiqueta-seccion-n">{groupItems.length}</span>
                                </div>
                                {groupItems.map(f => renderFileItem(f))}
                            </div>
                        ));
                    }
                    if (anidar && !deferredSearchQuery.trim()) {
                        const { sueltos, anidados } = anidarRelacionados(sortedFiles);
                        conFlechas = anidados.size > 0;
                        return sueltos.flatMap(f => {
                            const ruta = f.path.replace(/\\/g, '/');
                            const suyos = anidados.get(ruta);
                            if (!suyos) return [renderFileItem(f)];
                            return [renderFileItem(f, 0, true), ...(conGraficosAbiertos.has(ruta) ? suyos.map(h => renderFileItem(h, 1)) : [])];
                        });
                    }
                    return sortedFiles.map(f => renderFileItem(f));
                })()}
            </ul>

            {/* Context Menu Overlay */}
            {contextMenu && (
                <Menu x={contextMenu.x} y={contextMenu.y} onCerrar={() => setContextMenu(null)} ref={contextMenuRef}>
                    {/* ── Multi-selection: consolidate into a notebook (Fase 4) ── */}
                    {selectedFiles.size > 1 && selectedFiles.has(contextMenu.file.path) && onCreateNotebookFromFiles && (
                        <>
                            <div
                                onClick={() => createNotebookFromSelection(getSelectedFileObjects())}
                                className="context-menu-item"
                            >
                                {creatingNotebook ? <LuLoader size={14} className="girando" /> : <LuBookOpen size={14} />} Create Notebook from Selection ({selectedFiles.size})
                            </div>
                            <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 8px' }} />
                        </>
                    )}
                    {/* ── Type-specific actions ── */}
                    {/**
                      * «Abrir como texto» va **la primera y para todos**.
                      *
                      * Es la salida que no existía: un `.json` de configuración
                      * no es un conjunto de datos, y hasta ahora la aplicación
                      * insistía en previsualizarlo como tabla sin dejar otra
                      * opción. Por la extensión los dos casos no se distinguen,
                      * así que la distinción la hace quien sí puede — y una vez
                      * hecha, se recuerda.
                      *
                      * Para un binario no se ofrece: abrirlo como texto sólo
                      * enseñaría ruido, y ofrecer algo que no va a servir es
                      * otra forma de mentir.
                      */}
                    {!contextMenu.file.isDirectory && onAbrirAlLado && !['binario', 'datos'].includes(tipoDeArchivo(contextMenu.file.name).tipo) && (
                        <div onClick={() => { const f = contextMenu.file; setContextMenu(null); onAbrirAlLado(f.path); }} className="context-menu-item">
                            <LuColumns2 size={14} /> Open to the side
                        </div>
                    )}
                    {tipoDeArchivo(contextMenu.file.name).tipo !== 'binario' && (
                        <div
                            onClick={() => {
                                recordarApertura(projectPath, contextMenu.file.path, 'texto');
                                const f = contextMenu.file;
                                setContextMenu(null);
                                abrirComoTexto(f);
                            }}
                            className="context-menu-item"
                            title="It will open this way from now on"
                        >
                            <LuFileText size={14} /> Open as text
                        </div>
                    )}
                    {contextMenu.file.name.match(/\.(csv|tsv|parquet|json|xlsx|xls)$/i) && (
                        <div onClick={() => { olvidarApertura(projectPath, contextMenu.file.path); onImportFile(contextMenu.file.path, false); }} className="context-menu-item">
                            <LuDatabase size={14} /> Import to database…
                        </div>
                    )}
                    {contextMenu.file.name.match(/\.(csv|parquet|json)$/i) && (
                        <div onClick={() => { olvidarApertura(projectPath, contextMenu.file.path); setPreviewFilePath(contextMenu.file.path); setContextMenu(null); }} className="context-menu-item">
                            <LuFileSpreadsheet size={14} /> Quick preview
                        </div>
                    )}
                    {/* Consultar es una elección tan explícita como «abrir como
                        texto»: si el usuario lo hace sobre un archivo que había
                        marcado como texto, manda esto. La aplicación no se queda
                        discutiendo con él. Lo mismo vale para las dos de arriba. */}
                    {contextMenu.file.name.match(/\.(csv|tsv|xlsx|xls|parquet|json)$/i) && (
                        <div onClick={() => { olvidarApertura(projectPath, contextMenu.file.path); onQueryFile(contextMenu.file.path); setContextMenu(null); }} className="context-menu-item">
                            <LuSearch size={14} /> Direct query
                        </div>
                    )}
                    {/\.(csv|tsv|xlsx|xlsm|parquet|json|jsonl|ndjson|sql)$/i.test(contextMenu.file.name) && !contextMenu.file.isDirectory && (
                        <div onClick={() => { emitir('amox_abrir_en_analyst', { ruta: contextMenu.file.path }); setContextMenu(null); }} className="context-menu-item">
                            <LuChartColumn size={14} /> Open in Analyst
                        </div>
                    )}
                    {contextMenu.file.name.match(/\.(csv|tsv|xlsx|xls|parquet|json)$/i) && (
                        <div
                            onClick={async () => {
                                if (copyingColumns) return;
                                setCopyingColumns(true);
                                try {
                                    const res = await fetch(`${API_BASE}/api/files/inspect-columns?path=${encodeURIComponent(contextMenu.file.path)}`);
                                    const data = await res.json();
                                    const fName = contextMenu.file.name;
                                    let comment = '';
                                    if (data.sheetsWithColumns) {
                                        const sheetLines = Object.entries(data.sheetsWithColumns).map(([sheet, cols]) => {
                                            const colNames = cols.map(c => c.name).join(', ');
                                            return `-- Sheet "${sheet}": ${colNames}`;
                                        }).join('\n');
                                        comment = `-- Columns from: ${fName}\n${sheetLines}`;
                                    } else if (data.columns && data.columns.length > 0) {
                                        const colNames = data.columns.map(c => c.name).join(', ');
                                        comment = `-- Columns from: ${fName}\n-- ${colNames}`;
                                    } else {
                                        comment = `-- No columns found for: ${fName}`;
                                    }
                                    await navigator.clipboard.writeText(comment);
                                } catch (err) {
                                    console.error('Failed to copy column names:', err);
                                    await navigator.clipboard.writeText(`-- Error reading columns: ${err.message}`);
                                } finally { setCopyingColumns(false); setContextMenu(null); }
                            }}
                            className="context-menu-item"
                            style={copyingColumns ? { cursor: 'wait' } : undefined}
                        >
                            {copyingColumns ? <LuLoader size={14} className="girando" /> : <LuColumns3 size={14} />} {copyingColumns ? 'Reading…' : 'Copy column names'}
                        </div>
                    )}
                    {contextMenu.file.name.match(/\.(csv|tsv|txt|json|parquet|xlsx|xls)$/i) && (
                        <div
                            onClick={() => { setAiContextFile({ path: contextMenu.file.path, name: contextMenu.file.name }); setContextMenu(null); }}
                            className="context-menu-item"
                        >
                            <LuSparkles size={14} /> Metadata for AI…
                        </div>
                    )}
                    {contextMenu.file.name.endsWith('.amoxvis') && (
                        <>
                            <div onClick={() => onEditChart && onEditChart(contextMenu.file.path)} className="context-menu-item">
                                <LuChartBar size={14} /> Open chart
                            </div>
                            <div onClick={() => onEditChartWithSql && onEditChartWithSql(contextMenu.file.path)} className="context-menu-item">
                                <LuCode size={14} /> Edit query
                            </div>
                        </>
                    )}
                    {/* .sql — export the query's results to a file (reads the file from disk) */}
                    {contextMenu.file.name.match(/\.sql$/i) && (
                        <div
                            onClick={async () => {
                                if (exportSqlLoading) return;
                                const filePath = contextMenu.file.path;
                                setContextMenu(null);
                                setExportSqlLoading(true);
                                try {
                                    const res = await fetch(`${API_BASE}/api/file?path=${encodeURIComponent(filePath)}`);
                                    const data = await res.json();
                                    setExportSqlQuery(data.content || '');
                                } catch (err) {
                                    console.error('Failed to read SQL file for export:', err);
                                    setExportSqlQuery('');
                                } finally { setExportSqlLoading(false); }
                            }}
                            className="context-menu-item"
                        >
                            {exportSqlLoading ? <LuLoader size={14} className="girando" /> : <LuFileSpreadsheet size={14} />} Export results…
                        </div>
                    )}
                    {/* .sql — Fase 3 reverse lookup: which charts point back at this query */}
                    {contextMenu.file.name.match(/\.sql$/i) && (
                        <div
                            onClick={async (e) => {
                                if (linkedChartsLoading) return;
                                const filePath = contextMenu.file.path;
                                const anchor = { x: contextMenu.x, y: contextMenu.y };
                                setContextMenu(null);
                                setLinkedChartsLoading(true);
                                try {
                                    const res = await fetch(`${API_BASE}/api/charts/using-source?path=${encodeURIComponent(filePath)}`);
                                    const charts = await res.json();
                                    if (!Array.isArray(charts) || charts.length === 0) {
                                        setAlertData({ isOpen: true, message: 'No charts are linked to this query yet.', title: 'Charts using this query', type: 'info' });
                                    } else if (charts.length === 1) {
                                        onEditChart && onEditChart(charts[0].path);
                                    } else {
                                        setLinkedChartsMenu({ ...anchor, charts });
                                    }
                                } catch (err) {
                                    setAlertData({ isOpen: true, message: 'Failed to look up linked charts: ' + err.message, title: 'Error', type: 'error' });
                                } finally {
                                    setLinkedChartsLoading(false);
                                }
                            }}
                            className="context-menu-item"
                        >
                            {linkedChartsLoading ? <LuLoader size={14} className="girando" /> : <LuChartBar size={14} />} Charts using this query…
                        </div>
                    )}
                    {contextMenu.file.isDirectory && (
                        <div onClick={() => onImportFile(contextMenu.file.path, true)} className="context-menu-item">
                            <LuDatabase size={14} /> Import folder to database…
                        </div>
                    )}

                    {/* ── Folder: New File / New Folder Here ── */}
                    {contextMenu.file.isDirectory && (
                        <>
                            <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 8px' }} />
                            <div onClick={() => { setContextMenu(null); onNewFile(contextMenu.file.path, 'sql'); }} className="context-menu-item">
                                <LuFilePlus size={14} /> New file here…
                            </div>
                            <div onClick={() => { setContextMenu(null); onNewFolder(contextMenu.file.path); }} className="context-menu-item">
                                <LuFolderPlus size={14} /> New folder here
                            </div>
                        </>
                    )}

                    {/* ── File operations separator ── */}
                    <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 8px' }} />

                    {/* Cut / Copy / Paste */}
                    <div onClick={() => cutFiles([contextMenu.file])} className="context-menu-item">
                        <LuScissors size={14} /> Cut
                    </div>
                    <div onClick={() => copyFiles([contextMenu.file])} className="context-menu-item">
                        <LuFiles size={14} /> Copy
                    </div>
                    {clipboardFiles.length > 0 && (
                        <div onClick={pasteFiles} className="context-menu-item">
                            <LuClipboard size={14} /> Paste {clipboardMode === 'cut' ? '(Move)' : '(Copy)'}
                        </div>
                    )}

                    {/* Duplicate / Move To / Rename */}
                    <div onClick={() => duplicateFile(contextMenu.file)} className="context-menu-item">
                        <LuCopy size={14} /> Duplicate
                    </div>
                    <div onClick={() => openMoveTo([contextMenu.file])} className="context-menu-item">
                        <LuFolderInput size={14} /> Move to…
                    </div>
                    <div onClick={() => startRename(contextMenu.file)} className="context-menu-item">
                        <LuPencil size={14} /> Rename
                    </div>

                    {/* ── Destructive separator ── */}
                    <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 8px' }} />

                    <div onClick={() => addToGitignore(contextMenu.file)} className="context-menu-item">
                        <LuEyeOff size={14} /> Add to .gitignore
                    </div>
                    <div onClick={() => handleDeleteClick(contextMenu.file)} className="context-menu-item context-menu-item--danger">
                        <LuTrash2 size={14} /> Delete
                    </div>

                    {/* ── Utility separator ── */}
                    <div style={{ height: '1px', backgroundColor: 'var(--border-default)', margin: '4px 8px' }} />

                    <div onClick={() => { alternarFavorito(contextMenu.file); setContextMenu(null); }} className="context-menu-item">
                        <LuStar size={14} /> {esFavorito(contextMenu.file) ? 'Remove from favorites' : 'Add to favorites'}
                    </div>
                    <div onClick={() => revealInExplorer(contextMenu.file)} className="context-menu-item">
                        <LuExternalLink size={14} /> Reveal in Explorer
                    </div>
                    {/* "Copy Path" (backslash identity regex) was a redundant duplicate of the
                        normalized relative path below, and its label implied an absolute path it
                        never produced — removed. */}
                    <div onClick={() => { navigator.clipboard.writeText(rutaAbsoluta(contextMenu.file)); setContextMenu(null); }} className="context-menu-item">
                        <LuClipboard size={14} /> Copy path
                    </div>
                    <div onClick={() => { navigator.clipboard.writeText(contextMenu.file.path.replace(/\\/g, '/')); setContextMenu(null); }} className="context-menu-item">
                        <LuClipboard size={14} /> Copy relative path
                    </div>
                    <div onClick={() => { navigator.clipboard.writeText(contextMenu.file.name); setContextMenu(null); }} className="context-menu-item">
                        <LuType size={14} /> Copy name
                    </div>
                </Menu>
            )}

            {/* Fase 3 — procedencia, reverse lookup popover: which charts are
                linked to the .sql file just right-clicked. Only shown when
                there's more than one match (a single match opens directly). */}
            {linkedChartsMenu && (
                <Menu x={linkedChartsMenu.x} y={linkedChartsMenu.y} onCerrar={() => setLinkedChartsMenu(null)} etiqueta="Charts that use this query">
                    <div className="etiqueta-seccion">{linkedChartsMenu.charts.length} charts use this query</div>
                    {linkedChartsMenu.charts.map((c) => (
                        <div
                            key={c.path}
                            onClick={() => { onEditChart && onEditChart(c.path); setLinkedChartsMenu(null); }}
                            className="context-menu-item"
                        >
                            <LuChartBar size={14} /> {c.name}
                        </div>
                    ))}
                </Menu>
            )}

            <DeleteConfirmModal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                onConfirm={confirmDelete}
                itemName={deleteTargets.length > 1 ? `${deleteTargets.length} items` : fileToDelete?.name}
                itemType={deleteTargets.length > 1 ? 'Items' : (fileToDelete?.isDirectory ? 'Folder' : 'File')}
            />

            <AlertDialog
                isOpen={alertData.isOpen}
                onClose={() => setAlertData(prev => ({ ...prev, isOpen: false }))}
                title={alertData.title}
                message={alertData.message}
                type={alertData.type}
            />

            {previewFilePath && (
                <FilePreviewModal
                    filePath={previewFilePath}
                    onClose={() => setPreviewFilePath(null)}
                />
            )}

            <ExportDataModal
                isOpen={exportSqlQuery !== null}
                onClose={() => setExportSqlQuery(null)}
                query={exportSqlQuery || ''}
            />

            <ExportAiContextModal
                isOpen={!!aiContextFile}
                onClose={() => setAiContextFile(null)}
                fileRef={aiContextFile}
            />

            {/* Move To... Modal */}
            {moveToModal && (
                <div className="fe-move-modal-overlay" onClick={() => setMoveToModal(null)}>
                    <div className="fe-move-modal" onClick={e => e.stopPropagation()}>
                        <h4 style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                            Move {moveToModal.files.length === 1 ? `"${moveToModal.files[0].name}"` : `${moveToModal.files.length} items`} to…
                        </h4>
                        <div className="fe-move-folder-list">
                            {folderList.map(f => (
                                <div
                                    key={f.path}
                                    className="fe-move-folder-item"
                                    onClick={() => executeMoveToFolder(f.path)}
                                >
                                    <LuFolder size={14} color="var(--icon-folder)" />
                                    <span>{f.path || '/ (Root)'}</span>
                                </div>
                            ))}
                        </div>
                        <button
                            onClick={() => setMoveToModal(null)}
                            style={{ marginTop: 8, padding: '6px 16px', fontSize: 12, background: 'var(--surface-inset)', border: '1px solid var(--border-default)', borderRadius: 6, color: 'var(--text-primary)', cursor: 'pointer' }}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Google Sheets section */}
            <GSheetsSection
                onQuerySheet={(sql) => {
                    // Open a new SQL tab seeded with the read_gsheet query.
                    // (onQueryFile expects a file PATH and rejects non-strings — use onQuerySql.)
                    onQuerySql?.(sql);
                }}
            />
        </div>
    );
};

export default memo(FileExplorer);
