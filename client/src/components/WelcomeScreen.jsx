import { useState, useRef, useEffect } from 'react';
import { LuFolderOpen, LuSettings, LuClock, LuTrash2, LuSparkles, LuBrain, LuRocket, LuPencil, LuFolder, LuLayers, LuCode, LuChartColumn, LuCheck } from "react-icons/lu";
import VistaWorkspaces from './workspaces/VistaWorkspaces';
import { listarWorkspaces } from './workspaces/api';
import { useEtiqueta } from '../etiqueta';
import Logo from './Logo';
import AlertDialog from './AlertDialog';
import LogoMorph from './welcome/LogoMorph';
import Atencion from './operacion/Atencion';
import { vistaDeProyecto } from '../utils/vistaDeProyecto';

const RECENT_KEY = 'amoxsql-recent-projects';

// Dec-109: Studio va primero y sale marcado siempre; un proyecto que ya se abrió recuerda la suya.
const MODOS = [
    { id: 'studio', icono: LuCode, nombre: 'Studio', nota: 'Write SQL, build pipelines and charts' },
    { id: 'analyst', icono: LuChartColumn, nombre: 'Analyst', nota: 'Look into your files without writing SQL' },
];

const getRecentProjects = () => {
    try {
        const data = localStorage.getItem(RECENT_KEY);
        return data ? JSON.parse(data) : [];
    } catch { return []; }
};

const WelcomeScreen = ({ initialPath, onSelectWorkspace, onStartSession, onOpenSettings }) => {
    // Step 1 State: Workspace
    const [path, setPath] = useState('');
    const folderInputRef = useRef(null);
    const [recentProjects, setRecentProjects] = useState(getRecentProjects);

    const [modo, setModo] = useState('studio');

    // Step 2 State: Database Config
    const [step, setStep] = useState(1); // 1 = Workspace, 2 = DB
    const [scannedDbs, setScannedDbs] = useState([]);

    const [dbActiveTab, setDbActiveTab] = useState('CREATE'); // EXISTING | CREATE | MEMORY
    const [selectedDbPath, setSelectedDbPath] = useState(null);
    const [dbMode, setDbMode] = useState('READ_WRITE'); // READ_WRITE | READ_ONLY
    const [newDbName, setNewDbName] = useState('');

    const [alertData, setAlertData] = useState({ isOpen: false, message: '' });
    // Abrir un workspace reinicia el motor en el servidor, y dos aperturas a la
    // vez desmontan los mismos objetos nativos de DuckDB (bad_weak_ptr): la
    // conexion queda rota y el proceso muere. Se colaba facil — al hacer clic en
    // un reciente ya se abre y ademas se rellena la ruta, asi que pulsar despues
    // "Open Project" lanzaba una segunda apertura encima de la primera.
    // El servidor ahora tambien coalesce, pero aqui se corta de raiz y de paso
    // deja de parecer que no pasa nada mientras tarda.
    const [opening, setOpening] = useState(false);
    const openingRef = useRef(false);

    // B3 (5.9): la bienvenida no cambia; sólo gana un botón a la vista de
    // workspaces, y sólo cuando hay alguno.
    const etiqueta = useEtiqueta();
    const [vista, setVista] = useState('bienvenida');      // 'bienvenida' | 'workspaces'
    // Operations vive en la vista de workspaces: el botón de la barra lleva ahí.
    const [inicialWorkspaces, setInicialWorkspaces] = useState(null);
    useEffect(() => {
        const abrir = () => { setInicialWorkspaces('operacion'); setVista('workspaces'); };
        window.addEventListener('amox_abrir_operacion', abrir);
        return () => window.removeEventListener('amox_abrir_operacion', abrir);
    }, []);
    const [cuantos, setCuantos] = useState(0);
    useEffect(() => {
        const contar = () => listarWorkspaces().then(l => setCuantos(l.length)).catch(() => setCuantos(0));
        contar();
        window.addEventListener('amox_workspaces_cambiaron', contar);
        return () => window.removeEventListener('amox_workspaces_cambiaron', contar);
    }, []);

    // Handle initialPath passed down
    useEffect(() => {
        if (initialPath) {
            setPath(initialPath);
            processWorkspaceSelection(initialPath, vistaDeProyecto(initialPath));
        }
    }, [initialPath]);

    const processWorkspaceSelection = async (workspacePath, enVista) => {
        if (!workspacePath) return;
        if (openingRef.current) return;   // ya hay una apertura en curso
        openingRef.current = true;
        setOpening(true);
        let result;
        try {
            result = await onSelectWorkspace(workspacePath);
            // Analyst no pregunta por la base (Dec-101): la última que se usó aquí, o ninguna.
            if (result?.success && enVista === 'analyst') {
                await onStartSession((result.dbs || []).find(d => !d.respaldo)?.path || ':memory:', false, 'analyst');
                return;
            }
        } finally {
            openingRef.current = false;
            setOpening(false);
        }
        if (result && result.success) {
            const files = result.dbs || [];
            setScannedDbs(files);

            // Setup default Step 2 state
            if (files.length > 0) {
                setDbActiveTab('EXISTING');
                setSelectedDbPath(files[0].path);
            } else {
                setDbActiveTab('CREATE');
            }
            // Transition to Step 2
            setStep(2);
        }
    };

    const handleSubmitPath = (e) => {
        e.preventDefault();
        if (path.trim()) {
            processWorkspaceSelection(path.trim(), modo);
        }
    };

    const handleBrowseFolder = async () => {
        if (window.electronAPI && window.electronAPI.selectFolder) {
            const selected = await window.electronAPI.selectFolder();
            if (selected) {
                setPath(selected);
            }
        } else {
            folderInputRef.current?.click();
        }
    };

    const handleFolderInputChange = (e) => {
        const files = e.target.files;
        if (files && files.length > 0) {
            const relativePath = files[0].webkitRelativePath;
            if (relativePath) {
                const folderName = relativePath.split('/')[0];
                setPath(folderName);
            }
        }
    };

    const handleClearRecent = () => {
        localStorage.removeItem(RECENT_KEY);
        setRecentProjects([]);
    };

    const handleSubmitConfig = () => {
        if (dbActiveTab === 'MEMORY') {
            onStartSession(':memory:', false);
        } else if (dbActiveTab === 'CREATE') {
            if (!newDbName.trim()) {
                setAlertData({ isOpen: true, message: "Please enter a database name." });
                return;
            }
            let name = newDbName.trim();
            if (!name.endsWith('.duckdb') && !name.endsWith('.db') && !name.endsWith('.ducklake') && !name.endsWith('.ducklake.sqlite')) {
                name += '.duckdb';
            }
            onStartSession(name, false);
        } else {
            // EXISTING
            if (!selectedDbPath) return;
            onStartSession(selectedDbPath, dbMode === 'READ_ONLY');
        }
    };

    const renderDbTabButton = (id, label, icon) => (
        <button
            onClick={() => setDbActiveTab(id)}
            className={`seg-item${dbActiveTab === id ? ' seg-item--active' : ''}`}
            type="button"
        >
            <span style={{ display: 'inline-flex' }}>{icon}</span>
            <span>{label}</span>
        </button>
    );

    if (vista === 'workspaces') {
        return (
            <VistaWorkspaces
                inicial={inicialWorkspaces}
                onVolver={() => { setVista('bienvenida'); setInicialWorkspaces(null); listarWorkspaces().then(l => setCuantos(l.length)).catch(() => {}); }}
                onAbrir={(p) => { setVista('bienvenida'); setInicialWorkspaces(null); setPath(p); processWorkspaceSelection(p, vistaDeProyecto(p)); }}
            />
        );
    }

    return (
        <div className="ws-root">
            {/* ── Mitad izquierda: todo lo accionable, a alto completo ── */}
            <div className="ws-pane">
                <div className="ws-col">
                    <div className="ws-brand ws-enter ws-enter-1">
                        <Logo width={72} height={72} />
                        <div className="ws-brand-text">
                            <span className="ws-brand-name">Amox<span>SQL</span></span>
                            <p className="ws-tagline">The Modern Codex for Local Data Analysis</p>
                        </div>
                    </div>

                    {step === 1 ? (
                        <>
                            <form onSubmit={handleSubmitPath} className="ws-form ws-enter ws-enter-2">
                                <label className="ws-label" htmlFor="ws-path">Open a project</label>
                                <div className="ws-field">
                                    <input
                                        id="ws-path"
                                        type="text"
                                        value={path}
                                        onChange={(e) => setPath(e.target.value)}
                                        placeholder="C:/Users/Dev/MyProject"
                                        autoFocus
                                    />
                                    <button
                                        type="button"
                                        onClick={handleBrowseFolder}
                                        title="Browse for folder"
                                        className="ws-icon-btn"
                                    >
                                        <LuFolderOpen size={18} />
                                    </button>
                                    <input
                                        ref={folderInputRef}
                                        type="file"
                                        webkitdirectory=""
                                        directory=""
                                        style={{ display: 'none' }}
                                        onChange={handleFolderInputChange}
                                    />
                                </div>
                                <p className="ws-hint">Paste the absolute path or click the folder icon to browse.</p>
                                <div className="ws-modo" role="radiogroup" aria-label="How do you want to work?">
                                    {MODOS.map(({ id, icono: Icono, nombre, nota }) => (
                                        <button key={id} type="button" role="radio" aria-checked={modo === id}
                                            className={`wsx-opcion${modo === id ? ' wsx-opcion--on' : ''}`} onClick={() => setModo(id)}>
                                            <Icono size={16} className="wsx-opcion-icono" />
                                            <span className="wsx-opcion-texto"><b>{nombre}</b><small>{nota}</small></span>
                                            <span className="wsx-radio">{modo === id && <LuCheck size={12} />}</span>
                                        </button>
                                    ))}
                                </div>
                                <p className="ws-hint">You can switch at any time from the title bar.</p>
                                <button type="submit" className="ws-cta" disabled={!path.trim() || opening}>
                                    {opening ? 'Opening…' : 'Open Project'}
                                </button>
                            </form>

                            {/* 5.13 (Dec-45), a petición del autor: lo que falló sin nadie
                                delante, con su razón. Si no hay nada, no se pinta. */}
                            <Atencion className="ws-atencion ws-enter ws-enter-2" />

                            {/* Los recientes ya no van dentro de la tarjeta del paso 1: son la
                                lista principal y se quedan con todo el alto que sobra. */}
                            {(recentProjects.length > 0 || cuantos > 0) && (
                                <div className="ws-recent">
                                    <div className="ws-recent-head">
                                        <LuClock size={13} style={{ color: 'var(--accent-primary)' }} />
                                        Recent projects
                                        {cuantos > 0 && (
                                            <button type="button" onClick={() => setVista('workspaces')} className="ws-grupos-btn"
                                                title={`Your ${etiqueta.p}: projects grouped, what ran recently, due dates`}>
                                                <LuLayers size={12} /> {etiqueta.P}<span className="ws-grupos-n">{cuantos}</span>
                                            </button>
                                        )}
                                        {recentProjects.length > 0 && (
                                            <button onClick={handleClearRecent} title="Clear all recent projects" className="ws-clear-btn">
                                                <LuTrash2 size={12} /> Clear
                                            </button>
                                        )}
                                    </div>
                                    <div className="ws-recent-list">
                                        {recentProjects.map((p, i) => {
                                            const folderName = p.split(/[\\/]/).pop() || p;
                                            return (
                                                <button
                                                    key={i}
                                                    onClick={() => { setPath(p); processWorkspaceSelection(p, vistaDeProyecto(p)); }}
                                                    disabled={opening}
                                                    title={p}
                                                    className="ws-recent-item"
                                                >
                                                    <LuFolder size={16} className="ws-recent-icon" />
                                                    <span className="ws-recent-text">
                                                        <span className="ws-recent-name">{folderName}</span>
                                                        <span className="ws-recent-path">{p}</span>
                                                    </span>
                                                    {vistaDeProyecto(p) === 'analyst' && <span className="badge badge-neutral">Analyst</span>}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="ws-step2 ws-enter ws-enter-2">
                            <div className="ws-current">
                                <LuFolderOpen size={16} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                                <span className="ws-current-path">{path}</span>
                                <button onClick={() => setStep(1)} className="ws-edit-btn">
                                    <LuPencil size={12} /> Edit
                                </button>
                            </div>

                            <div className="seg" style={{ display: 'inline-flex' }}>
                                {scannedDbs.length > 0 && renderDbTabButton('EXISTING', 'Open Existing', <LuFolderOpen size={14} />)}
                                {renderDbTabButton('CREATE', 'Create New', <LuSparkles size={14} />)}
                                {renderDbTabButton('MEMORY', 'In-Memory', <LuBrain size={14} />)}
                            </div>

                            <div className="ws-db-body">
                                {dbActiveTab === 'EXISTING' && (
                                    <div className="ws-db-row">
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <label className="ws-label">Database</label>
                                            <select
                                                value={selectedDbPath || ''}
                                                onChange={(e) => setSelectedDbPath(e.target.value)}
                                                className="ws-select"
                                            >
                                                {scannedDbs.map(f => (
                                                    <option key={f.path} value={f.path}>{f.respaldo ? `${f.name} — backup` : f.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="ws-label">Mode</label>
                                            <div className="seg" style={{ display: 'inline-flex' }}>
                                                <button
                                                    type="button"
                                                    onClick={() => setDbMode('READ_WRITE')}
                                                    title="Exclusive lock. Create tables and edit data."
                                                    className={`seg-item${dbMode === 'READ_WRITE' ? ' seg-item--active' : ''}`}
                                                >
                                                    Read / Write
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDbMode('READ_ONLY')}
                                                    title="Safe for browsing. Prevents file locks."
                                                    className={`seg-item${dbMode === 'READ_ONLY' ? ' seg-item--active' : ''}`}
                                                >
                                                    Read Only
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {dbActiveTab === 'CREATE' && (
                                    <>
                                        <div>
                                            <label className="ws-label">New database name</label>
                                            <div className="ws-suffix-field">
                                                <input
                                                    type="text"
                                                    value={newDbName}
                                                    onChange={(e) => setNewDbName(e.target.value)}
                                                    placeholder="my_project_data"
                                                />
                                                <div className="ws-suffix">.duckdb</div>
                                            </div>
                                        </div>
                                        <p className="ws-note">
                                            Creates a new file in your project folder. Opened in <strong>Read / Write</strong> mode.
                                        </p>
                                    </>
                                )}

                                {dbActiveTab === 'MEMORY' && (
                                    <div className="ws-memory">
                                        <div style={{ color: 'var(--text-tertiary)', flexShrink: 0 }}><LuBrain size={32} /></div>
                                        <div>
                                            <h4>In-Memory Session</h4>
                                            <p className="ws-note">
                                                Run queries without creating any files. All data will be lost when you close the app.
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={handleSubmitConfig}
                                className="ws-cta"
                                disabled={dbActiveTab === 'CREATE' && !newDbName.trim()}
                                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                            >
                                {dbActiveTab === 'CREATE' ? 'Create & Connect' : 'Start Session'} <LuRocket size={14} />
                            </button>
                        </div>
                    )}

                    <div className="ws-foot">
                        <button onClick={onOpenSettings} title="Settings" className="ws-settings-btn">
                            <LuSettings size={15} /> Settings
                        </button>
                        <span className="ws-version">
                            v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '?.?.?'}
                        </span>
                    </div>
                </div>
            </div>

            {/* ── Mitad derecha: el lienzo. En la F5 aloja la animación de partículas. ── */}
            <div className="ws-canvas">
                <LogoMorph />
            </div>

            <AlertDialog
                isOpen={alertData.isOpen}
                onClose={() => setAlertData({ ...alertData, isOpen: false })}
                title="Validation Error"
                message={alertData.message}
                type="error"
            />
        </div>
    );
};

export default WelcomeScreen;
