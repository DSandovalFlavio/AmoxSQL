import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { LuFolder, LuMessagesSquare, LuPanelLeftClose, LuPanelLeftOpen, LuPlay, LuSettings, LuUpload } from 'react-icons/lu';
import TabBar from '../TabBar';
import { useToast } from '../ToastProvider';
import { useDialog } from '../dialogs/DialogProvider';
import { vigilar } from '../../state/vigilante';
import { rutaDeArchivoSoltado } from '../../utils/archivoSoltado';
import Inicio from './Inicio';
import Sesion from './Sesion';
import DialogoIA from './DialogoIA';
import Proceso from './Proceso';
import { Archivos, Procesos, Sesiones } from './Lateral';
import { abrirArchivo, abrirSql, borrarSesion, guardarSesion, leerIA, leerSesion, listarArchivos, listarProcesos, listarSesiones, listarTablas } from './api';
import { coincide, teclasDe } from '../../utils/atajos';
import { anotar, conCambio, conRespuesta, crearColaDeGuardado, esDeDatos, guardarPestanas, leerPestanas, nuevaRespuesta, nuevaSesion, HISTORIA, sinPestana, sinRespuesta, volver } from './modelo';

const NUEVA = 'nueva';
/** La pestaña de un proceso: su ruta, con esto delante. Las demás son ids de sesión. */
const DE_PROCESO = 'proceso:';
const rutaDeProceso = (id) => (id?.startsWith(DE_PROCESO) ? id.slice(DE_PROCESO.length) : null);
const ENTRADAS = [
    { id: 'files', icono: LuFolder, nombre: 'Files' },
    { id: 'sessions', icono: LuMessagesSquare, nombre: 'Sessions' },
    { id: 'reports', icono: LuPlay, nombre: 'Reports' },
];
const FILTROS = [{ name: 'Data files', extensions: ['xlsx', 'xlsm', 'csv', 'tsv', 'parquet', 'json', 'jsonl', 'ndjson', 'gz'] }, { name: 'All files', extensions: ['*'] }];

/**
 * Analyst (docs/dev/plan_analyst.md): la vista para quien no sabe SQL, hermana de Studio en la
 * misma ventana. Las sesiones son archivos del proyecto y se guardan con cada cambio; las
 * pestañas abiertas son de esta máquina.
 *
 * `ref`: lo que la ventana le pide desde el teclado y la paleta.
 */
function Analyst({ ref, projectPath, visible, conNombres, onAjustes, onAbrirEnStudio }) {
    const toast = useToast();
    const dialogo = useDialog();
    const [panel, setPanel] = useState('files');
    const [plegado, setPlegado] = useState(false);
    const [archivos, setArchivos] = useState(null);
    const [errorArchivos, setErrorArchivos] = useState(null);
    const [tablas, setTablas] = useState([]);
    const [procesos, setProcesos] = useState(null);
    const [lista, setLista] = useState(null);
    const [pestanas, setPestanas] = useState({ abiertas: [], activa: null });
    const [sesiones, setSesiones] = useState({});      // id → sesión, las abiertas
    const [soltando, setSoltando] = useState(false);

    // Lo último, para las acciones que terminan después de un viaje al servidor.
    const ahora = useRef({ sesiones: {}, pestanas });
    const ponerSesiones = useCallback((fn) => { ahora.current.sesiones = fn(ahora.current.sesiones); setSesiones(ahora.current.sesiones); }, []);
    const recordar = useRef(false);     // hasta leer las de antes no se pisan
    const ponerPestanas = useCallback((fn) => {
        ahora.current.pestanas = fn(ahora.current.pestanas);
        setPestanas(ahora.current.pestanas);
        if (recordar.current) guardarPestanas(projectPath, ahora.current.pestanas);
    }, [projectPath]);

    const [cola] = useState(() => crearColaDeGuardado(guardarSesion, (e) => toast.error(`The session could not be saved: ${e.message}`)));

    const ponerEnLista = useCallback((s) => setLista(l => [
        { id: s.id, titulo: s.titulo, creada: s.creada, actualizada: s.actualizada, respuestas: s.respuestas.length },
        ...(l || []).filter(x => x.id !== s.id),
    ]), []);

    // Lo que se puede deshacer de cada sesión abierta. No se guarda: es de este rato.
    const [historias, setHistorias] = useState({});
    const suHistoria = useRef({});
    const ponerHistoria = useCallback((id, h) => { suHistoria.current = { ...suHistoria.current, [id]: h }; setHistorias(suHistoria.current); }, []);

    /**
     * El único camino por el que cambia una sesión: la pantalla, la lista y el disco. Lo que toca
     * a sus respuestas se puede deshacer; `clave`, como en `modelo.anotar`.
     */
    const cambiar = useCallback((id, fn, clave) => {
        const antes = ahora.current.sesiones[id];
        const despues = antes && fn(antes);
        if (!despues || despues === antes) return;
        if (despues.respuestas !== antes.respuestas && clave !== 'sinHistoria') ponerHistoria(id, anotar(suHistoria.current[id] || HISTORIA, antes, clave));
        const s = { ...despues, actualizada: new Date().toISOString() };
        ponerSesiones(x => ({ ...x, [id]: s }));
        cola.poner(id, s);
        ponerEnLista(s);
    }, [cola, ponerEnLista, ponerHistoria, ponerSesiones]);
    const deshacer = useCallback((id, atras) => {
        const s = ahora.current.sesiones[id];
        const v = s && volver(suHistoria.current[id] || HISTORIA, s, atras);
        if (!v) return;
        ponerHistoria(id, v.historia);
        cambiar(id, () => v.sesion, 'sinHistoria');
    }, [cambiar, ponerHistoria]);

    const abrirSesion = useCallback(async (id) => {
        if (!ahora.current.sesiones[id]) {
            try {
                const s = await leerSesion(id);
                ponerSesiones(x => (x[id] ? x : { ...x, [id]: s }));
            } catch (e) {
                toast.error(e.message);
                if (e.codigo === 'no_existe') setLista(l => l?.filter(s => s.id !== id) ?? l);
                return;
            }
        }
        ponerPestanas(p => ({ abiertas: p.abiertas.includes(id) ? p.abiertas : [...p.abiertas, id], activa: id }));
    }, [ponerPestanas, ponerSesiones, toast]);

    // ── Al entrar: la lista, y las sesiones que se quedaron abiertas ──
    const cargarLista = useCallback(() => listarSesiones().then(setLista).catch((e) => { setLista([]); toast.error(e.message); }), [toast]);
    useEffect(() => {
        let vivo = true;
        cargarLista();
        const antes = leerPestanas(projectPath);
        Promise.all(antes.abiertas.filter(id => !rutaDeProceso(id)).map(id => leerSesion(id).catch((e) => { if (vivo && e.codigo !== 'no_existe') toast.error(e.message); return null; }))).then((leidas) => {
            if (!vivo) return;
            const s = leidas.filter(Boolean);
            ponerSesiones(x => ({ ...Object.fromEntries(s.map(y => [y.id, y])), ...x }));
            recordar.current = true;
            // Si mientras tanto ya se abrió otra, se queda delante.
            ponerPestanas(p => {
                const leidos = new Set(s.map(y => y.id));
                const ids = antes.abiertas.filter(id => rutaDeProceso(id) || leidos.has(id));
                return { abiertas: [...ids, ...p.abiertas.filter(id => !ids.includes(id))], activa: p.activa ?? (ids.includes(antes.activa) ? antes.activa : null) };
            });
        });
        return () => { vivo = false; };
    }, [projectPath, cargarLista, ponerPestanas, ponerSesiones, toast]);

    // ── Los archivos y las tablas: al volver a esta vista, y cuando el disco cambia ──
    const cargarArchivos = useCallback(() => {
        listarArchivos().then((a) => { setArchivos(a); setErrorArchivos(null); }).catch((e) => setErrorArchivos(e.message));
        listarTablas().then(setTablas).catch(() => setTablas([]));
        listarProcesos().then(setProcesos).catch(() => setProcesos([]));
    }, []);
    useEffect(() => {
        if (!visible) return undefined;
        cargarArchivos();
        let espera;
        const quitar = vigilar((aviso) => {
            if (!esDeDatos(aviso.ruta) && !/\.sqlchain$/i.test(aviso.ruta)) return;
            clearTimeout(espera);
            espera = setTimeout(cargarArchivos, 500);
        });
        return () => { clearTimeout(espera); quitar(); };
    }, [visible, cargarArchivos]);

    // ── La IA: dónde corre y qué ve. Al volver, puede haber cambiado el workspace o Settings ──
    const [ia, setIa] = useState(null);
    const [configurando, setConfigurando] = useState(false);
    const configurarIA = useCallback(() => setConfigurando(true), []);
    useEffect(() => {
        if (!visible) return undefined;
        const leer = () => leerIA().then(setIa, () => { /* sin ella, la caja no sale */ });
        leer();
        window.addEventListener('amox_settings_updated', leer);
        return () => window.removeEventListener('amox_settings_updated', leer);
    }, [visible]);

    // ── Empezar una respuesta ──
    const empezarSesion = useCallback((r, mas = {}) => {
        const s = { ...nuevaSesion(r), ...mas };
        ponerSesiones(x => ({ ...x, [s.id]: s }));
        cola.poner(s.id, s);
        ponerEnLista(s);
        ponerPestanas(p => ({ abiertas: [...p.abiertas, s.id], activa: s.id }));
    }, [cola, ponerEnLista, ponerPestanas, ponerSesiones]);
    /** En la sesión que se ve; si no hay ninguna, en una nueva. */
    const empezar = useCallback((origen) => {
        const r = nuevaRespuesta(origen);
        const id = ahora.current.pestanas.activa;
        if (id && ahora.current.sesiones[id]) cambiar(id, s => conRespuesta(s, r)); else empezarSesion(r);
    }, [cambiar, empezarSesion]);

    /**
     * Preguntar sin haber abierto nada: se empieza una sesión con el primero de los elegidos, los demás
     * quedan a la vista de la IA, y la sesión hace la pregunta al nacer (`primera`).
     */
    const [primera, setPrimera] = useState(null);       // { id, texto, profundo }
    const preguntarDeCero = useCallback(async (elegidos, texto, { profundo }) => {
        try {
            const [origen, ...vistos] = await Promise.all(elegidos.map(async (o) => (o.tipo === 'archivo' ? (await abrirArchivo(o.ruta)).origen : o)));
            const r = nuevaRespuesta(origen);
            setPrimera({ id: r.id, texto, profundo });
            empezarSesion(r, { titulo: texto.length > 60 ? `${texto.slice(0, 59).trim()}…` : texto, ...(vistos.length ? { vistos } : {}) });
            return true;
        } catch (e) { toast.error(e.message); return false; }
    }, [empezarSesion, toast]);

    const abriendo = useRef(false);     // un doble clic no son dos respuestas
    const conArchivo = useCallback(async (ruta, hacer) => {
        if (abriendo.current) return;
        abriendo.current = true;
        try { await hacer(await abrirArchivo(ruta)); } catch (e) { toast.error(e.message); } finally { abriendo.current = false; }
    }, [toast]);
    const abrir = useCallback((ruta) => conArchivo(ruta, ({ origen }) => empezar(origen)), [conArchivo, empezar]);
    const abrirTabla = useCallback(({ esquema, tabla }) => empezar({ tipo: 'tabla', esquema, tabla }), [empezar]);

    /** Lo que llega de Studio (`amox_abrir_en_analyst`) siempre empieza una sesión: no se mete en la que hubiera. */
    const desdeStudio = useCallback(async ({ ruta, sql, titulo, esquema, tabla }) => {
        try {
            if (tabla) { empezarSesion(nuevaRespuesta({ tipo: 'tabla', esquema, tabla })); return; }
            if (sql === undefined && !/\.sql$/i.test(ruta)) { empezarSesion(nuevaRespuesta((await abrirArchivo(ruta)).origen)); return; }
            const d = await abrirSql(sql === undefined ? { ruta } : { sql });
            empezarSesion({ ...nuevaRespuesta(d.origen, d.titulo || titulo), pasos: d.pasos });
        } catch (e) { toast.error(e.message); }
    }, [empezarSesion, toast]);
    /** Cómo se abre un archivo recién exportado, o null si aquí no se puede. */
    const alAbrirExportado = useCallback((ruta) => {
        if (!/\.docx$/i.test(ruta)) return () => onAbrirEnStudio(ruta);
        return window.electronAPI?.openPath ? () => window.electronAPI.openPath(`${projectPath.replace(/[\\/]+$/, '')}/${ruta}`) : null;
    }, [onAbrirEnStudio, projectPath]);

    const enElectron = !!window.electronAPI?.openFileDialog;
    const elegir = useCallback(async () => {
        const r = await window.electronAPI.openFileDialog({ title: 'Open a data file', filters: FILTROS, defaultPath: projectPath });
        return r?.canceled ? null : r?.filePaths?.[0] || null;
    }, [projectPath]);
    const examinar = useCallback(async () => { const ruta = await elegir(); if (ruta) abrir(ruta); }, [abrir, elegir]);

    /** El archivo de una respuesta ya no está donde estaba: se dice dónde está ahora. */
    const buscarArchivo = useCallback(async (idSesion, idRespuesta) => {
        const ruta = await elegir();
        if (!ruta) return;
        conArchivo(ruta, ({ origen, hojas }) => cambiar(idSesion, (s) => {
            const antes = s.respuestas.find(r => r.id === idRespuesta)?.origen?.excel;
            const mismaHoja = antes?.hoja && hojas?.includes(antes.hoja);
            return conCambio(s, idRespuesta, { origen: mismaHoja ? { ...origen, excel: antes } : origen });
        }));
    }, [cambiar, conArchivo, elegir]);

    // ── Sesiones ──
    const abrirProceso = useCallback((ruta) => { const id = DE_PROCESO + ruta; ponerPestanas(p => ({ abiertas: p.abiertas.includes(id) ? p.abiertas : [...p.abiertas, id], activa: id })); }, [ponerPestanas]);
    const nueva = useCallback(() => ponerPestanas(p => ({ ...p, activa: null })), [ponerPestanas]);
    const cerrar = useCallback((id) => {
        if (id === NUEVA) { ponerPestanas(p => ({ ...p, activa: p.abiertas.at(-1) ?? null })); return; }
        ponerPestanas(p => sinPestana(p, id));
        // Ya está en el disco, o en la cola: al volver a abrirla se lee de ahí.
        ponerSesiones(({ [id]: _, ...resto }) => resto);
        ponerHistoria(id, undefined);
    }, [ponerHistoria, ponerPestanas, ponerSesiones]);

    const renombrar = useCallback(async ({ id, titulo }) => {
        const t = (await dialogo.promptAsync({ title: 'Rename session', defaultValue: titulo, confirmLabel: 'Rename' }))?.trim();
        if (!t || t === titulo) return;
        if (ahora.current.sesiones[id]) { cambiar(id, s => ({ ...s, titulo: t })); return; }
        try {
            const s = { ...(await leerSesion(id)), titulo: t };
            await guardarSesion(id, s);
            ponerEnLista({ ...s, actualizada: new Date().toISOString() });
        } catch (e) { toast.error(`The session could not be renamed: ${e.message}`); }
    }, [cambiar, dialogo, ponerEnLista, toast]);

    const borrar = useCallback(async ({ id, titulo }) => {
        if (!await dialogo.confirmAsync({ title: 'Delete this session?', message: `"${titulo}" and its answers are deleted from this project. Your data files are not touched.`, confirmLabel: 'Delete', destructive: true })) return;
        cerrar(id);
        try {
            await cola.olvidar(id);
            await borrarSesion(id);
            setLista(l => l?.filter(s => s.id !== id) ?? l);
        } catch (e) { toast.error(`The session could not be deleted: ${e.message}`); }
    }, [cerrar, cola, dialogo, toast]);

    const borrarRespuesta = useCallback(async (id, r) => {
        if (r.pasos.length && !await dialogo.confirmAsync({ title: 'Remove this answer?', message: `"${r.titulo}" and its steps are removed from this session.`, confirmLabel: 'Remove', destructive: true })) return;
        cambiar(id, s => sinRespuesta(s, r.id));
    }, [cambiar, dialogo]);

    // ── Lo que pide la ventana ──
    const { abiertas, activa } = pestanas;
    useImperativeHandle(ref, () => ({
        nueva,
        abrirArchivo: abrir,
        abrirTabla,
        desdeStudio,
        cerrarActiva: () => { if (activa) cerrar(activa); else if (abiertas.length) cerrar(NUEVA); },
        navegar: (d) => { if (abiertas.length) ponerPestanas(p => ({ ...p, activa: p.abiertas[(p.abiertas.indexOf(p.activa) + (p.activa || d > 0 ? d : 0) + p.abiertas.length) % p.abiertas.length] })); },
        alternarLateral: () => setPlegado(v => !v),
        mostrar: (id) => { setPanel(id); setPlegado(false); },
    }), [nueva, abrir, abrirTabla, desdeStudio, cerrar, activa, abiertas, ponerPestanas]);

    // Ctrl+Z en la sesión. En una caja de texto, la tecla es de la caja; con un diálogo delante, de nadie.
    useEffect(() => {
        if (!visible || !activa) return undefined;
        const alPulsar = (e) => {
            const atras = coincide(e, teclasDe('deshacerPaso'));
            if ((!atras && !coincide(e, teclasDe('rehacerPaso'))) || e.defaultPrevented) return;
            if (e.target.closest?.('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable]') || document.querySelector('[aria-modal="true"]')) return;
            e.preventDefault();
            deshacer(activa, atras);
        };
        window.addEventListener('keydown', alPulsar);
        return () => window.removeEventListener('keydown', alPulsar);
    }, [visible, activa, deshacer]);

    const enBarra = useMemo(() => [
        ...abiertas.filter(id => sesiones[id] || rutaDeProceso(id)).map((id) => {
            const ruta = rutaDeProceso(id);
            return { id, name: ruta ? procesos?.find(p => p.ruta === ruta)?.nombre || ruta.split('/').pop().replace(/\.sqlchain$/i, '') : sesiones[id].titulo };
        }),
        ...(activa ? [] : [{ id: NUEVA, name: 'New session', sinCierre: !abiertas.length }]),
    ], [abiertas, activa, procesos, sesiones]);

    // Como dbt y Git en Studio: la entrada sale si el proyecto tiene algo ahí.
    const entradas = ENTRADAS.filter(x => x.id !== 'reports' || procesos?.length || panel === 'reports');
    const alSoltar = (e) => {
        e.preventDefault();
        setSoltando(false);
        const ruta = rutaDeArchivoSoltado(e.dataTransfer.files?.[0] || {});
        if (ruta) abrir(ruta);
    };
    const traeArchivos = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    const pulsar = (id) => { if (panel === id && !plegado) setPlegado(true); else { setPanel(id); setPlegado(false); } };

    return (
        <div className={`app-container app-enter an-raiz${visible ? '' : ' an-oculto'}`}>
            <div className="left-panel-card">
                <div className={`activity-bar${conNombres ? ' activity-bar--nombres' : ''}`}>
                    {entradas.map(({ id, icono: Icono, nombre }) => (
                        <button key={id} type="button" className={`activity-bar-btn${panel === id && !plegado ? ' activity-bar-btn--active' : ''}`} onClick={() => pulsar(id)} title={nombre} aria-label={nombre}>
                            <Icono size={20} />{conNombres && <span className="activity-bar-nombre">{nombre}</span>}
                        </button>
                    ))}
                    <div className="activity-bar-spacer" />
                    <div className="activity-bar-separator" />
                    <button type="button" className="activity-bar-collapse-btn" onClick={() => setPlegado(v => !v)} title={plegado ? 'Show sidebar (Ctrl+B)' : 'Hide sidebar (Ctrl+B)'}>
                        {plegado ? <LuPanelLeftOpen size={16} /> : <LuPanelLeftClose size={16} />}
                    </button>
                    <button type="button" className="activity-bar-btn activity-bar-btn--bottom" onClick={onAjustes} title="Settings (Ctrl+,)"><LuSettings size={20} /></button>
                </div>
                <div className={`sidebar${plegado ? ' sidebar--collapsed' : ''}`}>
                    {panel === 'files'
                        ? <Archivos archivos={archivos} tablas={tablas} error={errorArchivos} onRecargar={cargarArchivos} onArchivo={abrir} onTabla={abrirTabla} onExaminar={enElectron ? examinar : null} />
                        : panel === 'reports' ? <Procesos procesos={procesos} activo={rutaDeProceso(activa)} onAbrir={abrirProceso} />
                            : <Sesiones sesiones={lista} activa={activa} onAbrir={abrirSesion} onNueva={nueva} onRenombrar={renombrar} onBorrar={borrar} />}
                </div>
            </div>

            <div className="main-content">
                <div className="an-pestanas">
                    <div className="tab-bar-card">
                        <TabBar tabs={enBarra} activeTabId={activa || NUEVA} paneId="analyst" etiqueta="Open sessions" onNueva={nueva} tituloNueva="New session"
                            onTabClick={(id) => ponerPestanas(p => ({ ...p, activa: id === NUEVA ? null : id }))} onTabClose={cerrar}
                            onTabRename={(id) => { if (sesiones[id]) renombrar(sesiones[id]); }} />
                    </div>
                </div>
                <div className="an-marco"
                    onDragOver={(e) => { if (traeArchivos(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setSoltando(true); } }}
                    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSoltando(false); }}
                    onDrop={alSoltar}>
                    {!activa && <Inicio archivos={archivos} tablas={tablas} ia={ia} visible={visible} onAbrir={abrir} onExaminar={enElectron ? examinar : null} onConfigurarIA={configurarIA} onPreguntar={preguntarDeCero} />}
                    {abiertas.filter(rutaDeProceso).map(id => (
                        <div key={id} className={id === activa ? 'an-sesion' : 'an-oculto'}>
                            <div className="an-hoja"><Proceso ruta={rutaDeProceso(id)} onMirar={abrir} onEditar={() => onAbrirEnStudio(rutaDeProceso(id))} /></div>
                        </div>
                    ))}
                    {/* Las abiertas siguen montadas: al volver a una está en la misma página. */}
                    {abiertas.filter(id => sesiones[id]).map(id => (
                        <div key={id} className={id === activa ? 'an-sesion' : 'an-oculto'}>
                            <Sesion sesion={sesiones[id]} visible={visible && id === activa} cambiar={cambiar} historia={historias[id]} archivos={archivos} tablas={tablas} ia={ia} primera={primera} onConfigurarIA={configurarIA} onDeshacer={deshacer} onOrigen={empezar} onOtroArchivo={enElectron ? examinar : () => { setPanel('files'); setPlegado(false); }}
                                onBuscarArchivo={enElectron ? buscarArchivo : null} onBorrarRespuesta={borrarRespuesta} onAbrirEnStudio={alAbrirExportado} />
                        </div>
                    ))}
                    {soltando && <div className="an-suelta"><LuUpload size={20} /><span>{activa ? 'Drop it to start a new answer' : 'Drop it to start a session'}</span></div>}
                </div>
            </div>
            {configurando && ia && <DialogoIA ia={ia} onCerrar={() => setConfigurando(false)} onListo={(x) => { setIa(x); setConfigurando(false); }} />}
        </div>
    );
}

export default memo(Analyst);
