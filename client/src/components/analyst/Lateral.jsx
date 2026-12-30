import { useMemo, useRef, useState } from 'react';
import { LuEllipsisVertical, LuFileSpreadsheet, LuFolder, LuMessageSquare, LuMessagesSquare, LuPencil, LuPlay, LuPlus, LuSearch, LuTable, LuTrash2 } from 'react-icons/lu';
import { Cargando, Fallo, Vacio } from '../base/Estados';
import Menu from '../base/Menu';
import { useListaConTeclado } from '../../hooks/useListaConTeclado';
import { porFecha, tamano } from './modelo';

const CON_BUSCADOR = 8;

function Cabecera({ icono: Icono, titulo, accion, onAccion }) {
    return (
        <div className="sidebar-header">
            <span className="fila hueco-2"><Icono size={14} /> {titulo}</span>
            {onAccion && <button type="button" className="fe-header-btn" title={accion} onClick={onAccion}><LuPlus size={14} /></button>}
        </div>
    );
}

function Buscador({ valor, onCambiar, texto }) {
    return (
        <div className="ai-conv-search"><div className="fe-search">
            <LuSearch size={12} className="fe-search-icon" />
            <input type="text" className="fe-search-input" value={valor} onChange={(e) => onCambiar(e.target.value)} placeholder={texto} aria-label={texto} />
        </div></div>
    );
}

export function Archivos({ archivos, tablas, error, onRecargar, onArchivo, onTabla, onExaminar }) {
    const [busca, setBusca] = useState('');
    const lista = useRef(null);
    useListaConTeclado(lista, { items: '.file-item', rol: 'option', rolContenedor: 'listbox', etiqueta: 'Files and tables' });
    const q = busca.trim().toLowerCase();
    const fs = (archivos || []).filter(a => a.ruta.toLowerCase().includes(q));
    const ts = tablas.filter(t => `${t.esquema}.${t.tabla}`.toLowerCase().includes(q));
    const hay = (archivos?.length || 0) + tablas.length;
    return (
        <>
            <Cabecera icono={LuFolder} titulo="Files" accion="Add a file from this computer" onAccion={onExaminar} />
            {hay > CON_BUSCADOR && <Buscador valor={busca} onCambiar={setBusca} texto="Search files and tables…" />}
            <div className="ai-conv-list" ref={lista}>
                {fs.map(a => (
                    <div key={a.ruta} className="file-item" onClick={() => onArchivo(a.ruta)} title={a.ruta}>
                        <LuFileSpreadsheet size={14} /><span className="an-nom">{a.nombre}</span><span className="an-meta">{tamano(a.bytes)}</span>
                    </div>
                ))}
                {ts.length > 0 && <div className="ai-conv-group" role="presentation">Tables</div>}
                {ts.map(t => (
                    <div key={`${t.esquema}.${t.tabla}`} className="file-item" onClick={() => onTabla(t)} title={`${t.esquema}.${t.tabla}`}>
                        <LuTable size={14} /><span className="an-nom">{t.tabla}</span>{t.esquema !== 'main' && <span className="an-meta">{t.esquema}</span>}
                    </div>
                ))}
            </div>
            {error ? <Fallo titulo="The files could not be listed" detalle={error} onReintentar={onRecargar} />
                : !archivos ? <Cargando />
                    : q && !fs.length && !ts.length ? <Vacio compacto titulo="Nothing matches" />
                        : !hay ? <Vacio compacto titulo="No data files yet" texto="Put an Excel, CSV, Parquet or JSON file in the project folder, or add one from this computer." />
                            : <p className="an-pista">Click a file to start a new answer from it. Your files are never changed.</p>}
        </>
    );
}

/** Lo que alguien dejó preparado en Data Flow: aquí sólo se rellena y se corre. */
export function Procesos({ procesos, activo, onAbrir }) {
    const lista = useRef(null);
    useListaConTeclado(lista, { items: '.file-item', rol: 'option', rolContenedor: 'listbox', etiqueta: 'Reports to run' });
    return (
        <>
            <Cabecera icono={LuPlay} titulo="Reports to run" />
            <div className="ai-conv-list" ref={lista}>
                {(procesos || []).map(p => (
                    <div key={p.ruta} className={`file-item${p.ruta === activo ? ' active' : ''}`} aria-selected={p.ruta === activo} onClick={() => onAbrir(p.ruta)} title={p.descripcion || p.ruta}>
                        <LuPlay size={14} /><span className="an-nom">{p.nombre}</span>
                    </div>
                ))}
            </div>
            {!procesos ? <Cargando /> : procesos.length ? <p className="an-pista">Prepared in Studio by someone on your team. You fill in the form and run them.</p>
                : <Vacio compacto titulo="No reports in this project" texto="In Studio, open a Data Flow as a form and tick “Always open this process as a form”." />}
        </>
    );
}

export function Sesiones({ sesiones, activa, onAbrir, onNueva, onRenombrar, onBorrar }) {
    const [menu, setMenu] = useState(null);
    const [busca, setBusca] = useState('');
    const lista = useRef(null);
    useListaConTeclado(lista, {
        items: '.ai-conv-item', rol: 'option', rolContenedor: 'listbox', etiqueta: 'Sessions',
        onRenombrar: (el) => { const s = sesiones.find(x => x.id === el.dataset.id); if (s && !s.error) onRenombrar(s); },
        onBorrar: (el) => { const s = sesiones.find(x => x.id === el.dataset.id); if (s) onBorrar(s); },
    });
    const q = busca.trim().toLowerCase();
    const grupos = useMemo(() => porFecha((sesiones || []).filter(s => s.titulo.toLowerCase().includes(q))), [sesiones, q]);
    const abrirMenu = (e, s) => { e.preventDefault(); e.stopPropagation(); setMenu({ x: e.clientX, y: e.clientY, s }); };
    return (
        <>
            <Cabecera icono={LuMessagesSquare} titulo="Sessions" accion="New session" onAccion={onNueva} />
            {sesiones?.length > CON_BUSCADOR && <Buscador valor={busca} onCambiar={setBusca} texto="Search sessions…" />}
            <div className="ai-conv-list" ref={lista}>
                {grupos.flatMap(([t, l]) => [
                    <div key={t} className="ai-conv-group" role="presentation">{t}</div>,
                    ...l.map(s => (
                        <div key={s.id} data-id={s.id} className={`ai-conv-item${s.id === activa ? ' ai-conv-item--active' : ''}`} aria-selected={s.id === activa}
                            onClick={() => onAbrir(s.id)} onContextMenu={(e) => abrirMenu(e, s)} title={s.error || s.titulo}>
                            <LuMessageSquare size={14} className="ai-conv-item-icon" />
                            <span className="ai-conv-item-title">{s.titulo}</span>
                            <button type="button" className="ai-conv-action-btn" tabIndex={-1} title="Options" onClick={(e) => abrirMenu(e, s)}><LuEllipsisVertical size={14} /></button>
                        </div>
                    )),
                ])}
            </div>
            {!sesiones ? <Cargando /> : !grupos.length && <Vacio compacto titulo={q ? 'No sessions match' : 'No sessions yet'} texto={q ? null : 'What you open is saved here by itself.'} />}
            {menu && (
                <Menu x={menu.x} y={menu.y} onCerrar={() => setMenu(null)}>
                    {!menu.s.error && <div className="menu-item" onClick={() => { setMenu(null); onRenombrar(menu.s); }}><LuPencil size={14} /> Rename…</div>}
                    <div className="menu-item menu-item--peligro" onClick={() => { setMenu(null); onBorrar(menu.s); }}><LuTrash2 size={14} /> Delete…</div>
                </Menu>
            )}
        </>
    );
}
