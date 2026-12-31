import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  LuDatabase, LuBrain, LuChevronDown, LuX, LuFolder, LuClock,
  LuSearch, LuSettings, LuKeyboard, LuRefreshCw, LuLayers, LuCalendarClock, LuPackage, LuLayoutTemplate,
} from 'react-icons/lu';
import { useEnlace, pedirEnlazar } from './workspaces/WorkspacesHost';
import PoliticaIAChip from './workspaces/PoliticaIAChip';
import { BotonOperacion } from './operacion/VistaOperacion';
import { useEtiqueta } from '../etiqueta';
import { emitir } from '../eventos.js';

const RECENT_KEY = 'amoxsql-recent-projects';

// La marca de AmoxSQL a tamaño de icono: los mismos paths que Logo.jsx.
//
// El viewBox va CEÑIDO al trazo real, no al 0 0 400 400 del original. Los paths
// ocupan x 115-285 e y 60-285 (el 60 y el 270 son los vértices de las curvas
// cuadráticas, que no coinciden con sus puntos de control), así que en un lienzo
// de 400 la marca queda pequeña y descentrada hacia arriba. Aquí el cuadro es
// cuadrado y centrado en (200, 172.5) con lado 260, más el margen del grosor de
// trazo: la marca llena la caja y queda centrada de verdad.
//
// Va en currentColor a propósito: AQUI la marca sigue al acento (.wtb-appmenu lo
// fija), a diferencia de la bienvenida, que conserva el degradado de marca. Sin
// el glow, que a este tamaño solo emborrona.
const LogoMark = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="70 42 260 260" aria-hidden="true">
    <g stroke="currentColor" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M 135 285 Q 125 290 115 275 L 185 75 Q 200 45 215 75 L 285 275 Q 275 290 265 285" />
      <path d="M 130 210 Q 200 330 270 210" />
    </g>
  </svg>
);

const WindowTitleBar = ({
  projectPath, currentDb, readOnly, onCloseProject, onSwitchProject,
  onOpenCommandPalette, onOpenSettings, onOpenShortcuts, vista = null, onVista = null,
}) => {
  // Un solo menú abierto a la vez: 'app' | 'workspace' | null.
  const [openMenu, setOpenMenu] = useState(null);
  const [recentProjects, setRecentProjects] = useState([]);
  const appRef = useRef(null);
  const wsRef = useRef(null);

  const projectName = projectPath ? projectPath.split(/[/\\]/).pop() : '';
  // El workspace de la carpeta abierta (B1) y la palabra del usuario (B8).
  const enlace = useEnlace();
  const etiqueta = useEtiqueta();
  const grupo = enlace?.estado === 'enlazado' ? enlace.workspace : null;

  const isAttached = currentDb && typeof currentDb === 'string' && currentDb !== ':memory:';
  const dbName = isAttached ? currentDb.split(/[/\\]/).pop() : 'In-Memory';
  const modeLabel = isAttached ? (readOnly ? 'RO' : 'RW') : 'MEM';
  const modeClass = isAttached
    ? (readOnly ? 'wtb-mode--readonly' : 'wtb-mode--readwrite')
    : 'wtb-mode--memory';

  useEffect(() => {
    if (openMenu !== 'workspace') return;
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      setRecentProjects(saved.filter(p => p !== projectPath));
    } catch { setRecentProjects([]); }
  }, [openMenu, projectPath]);

  // Un único cierre para los dos menús: se cierra si el clic cae fuera de ambos.
  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e) => {
      if (appRef.current?.contains(e.target)) return;
      if (wsRef.current?.contains(e.target)) return;
      setOpenMenu(null);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpenMenu(null); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const runAndClose = useCallback((fn) => () => { setOpenMenu(null); fn?.(); }, []);

  const handleSwitchToRecent = (path) => { setOpenMenu(null); onSwitchProject?.(path); };
  const handleCloseWorkspace = () => { setOpenMenu(null); onCloseProject?.(); };

  return (
    <div className="window-title-bar">
      {/* Izquierda: menú de aplicación + breadcrumb del workspace */}
      <div className="drag-region wtb-left">
        <div className="wtb-menu-anchor" ref={appRef}>
          <button
            className={`wtb-appmenu${openMenu === 'app' ? ' wtb-appmenu--open' : ''}`}
            onClick={() => setOpenMenu(m => (m === 'app' ? null : 'app'))}
            title="AmoxSQL"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'app'}
          >
            <LogoMark size={18} />
          </button>

          {openMenu === 'app' && (
            <div className="wtb-dropdown wtb-dropdown--app" role="menu">
              <button className="wtb-dropdown-item" role="menuitem" onClick={runAndClose(onOpenCommandPalette)}>
                <LuSearch size={14} className="wtb-dropdown-item-icon" />
                <span>Command palette</span>
                <span className="wtb-dropdown-item-key">Ctrl K</span>
              </button>
              <button className="wtb-dropdown-item" role="menuitem" onClick={runAndClose(onOpenSettings)}>
                <LuSettings size={14} className="wtb-dropdown-item-icon" />
                <span>Settings</span>
                <span className="wtb-dropdown-item-key">Ctrl ,</span>
              </button>
              <button className="wtb-dropdown-item" role="menuitem" onClick={runAndClose(onOpenShortcuts)}>
                <LuKeyboard size={14} className="wtb-dropdown-item-icon" />
                <span>Keyboard shortcuts</span>
              </button>
              <button className="wtb-dropdown-item" role="menuitem" onClick={runAndClose(() => emitir('amox_abrir_operacion'))}>
                <LuCalendarClock size={14} className="wtb-dropdown-item-icon" />
                <span>Operations</span>
              </button>
              <div className="wtb-dropdown-divider" />
              <button className="wtb-dropdown-item" role="menuitem" onClick={runAndClose(() => window.location.reload())}>
                <LuRefreshCw size={14} className="wtb-dropdown-item-icon" />
                <span>Reload window</span>
              </button>
            </div>
          )}
        </div>

        {projectPath && (
          <div className="wtb-menu-anchor" ref={wsRef}>
            <button
              className="wtb-crumb"
              onClick={() => setOpenMenu(m => (m === 'workspace' ? null : 'workspace'))}
              title={projectPath}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'workspace'}
            >
              {grupo && (
                <>
                  <span className="wtb-crumb-ws">
                    <span className="wtb-crumb-ws-dot" style={{ background: grupo.color || 'var(--text-tertiary)' }} />
                    {grupo.nombre}
                    <PoliticaIAChip compacto />
                  </span>
                  <span className="wtb-crumb-sep">/</span>
                </>
              )}
              <span className="wtb-crumb-project">{projectName}</span>
              {/* En Analyst no se elige base, así que tampoco se enseña (Dec-101). */}
              {vista !== 'analyst' && (
                <>
                  <span className="wtb-crumb-sep">/</span>
                  <span className="wtb-crumb-db">{dbName}</span>
                  <span className={`wtb-mode-badge ${modeClass}`}>{modeLabel}</span>
                </>
              )}
              <LuChevronDown size={12} className={`wtb-chevron ${openMenu === 'workspace' ? 'wtb-chevron--open' : ''}`} />
            </button>

            {openMenu === 'workspace' && (
              <div className="wtb-dropdown" role="menu">
                <div className="wtb-dropdown-section-label">Current project</div>
                <div className="wtb-dropdown-current">
                  <div className="wtb-dropdown-current-row">
                    <LuFolder size={14} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                    <span className="wtb-dropdown-current-name">{projectName}</span>
                  </div>
                  <div className="wtb-dropdown-current-row wtb-dropdown-current-db">
                    {isAttached
                      ? <LuDatabase size={12} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                      : <LuBrain size={12} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                    }
                    <span>{dbName}</span>
                    <span className={`wtb-mode-badge ${modeClass}`}>{modeLabel}</span>
                  </div>
                </div>
                <button className="wtb-dropdown-item" role="menuitem" onClick={runAndClose(pedirEnlazar)}>
                  <LuLayers size={12} className="wtb-dropdown-item-icon" />
                  {grupo
                    ? <><span>{etiqueta.S}: {grupo.nombre}</span><span className="wtb-dropdown-item-key">Change</span></>
                    : <span>Link to a {etiqueta.s}…</span>}
                </button>

                {recentProjects.length > 0 && (
                  <>
                    <div className="wtb-dropdown-divider" />
                    <div className="wtb-dropdown-section-label">Recent projects</div>
                    {recentProjects.map((path, i) => {
                      const name = path.split(/[/\\]/).pop();
                      return (
                        <button
                          key={i}
                          className="wtb-dropdown-item"
                          role="menuitem"
                          onClick={() => handleSwitchToRecent(path)}
                          title={path}
                        >
                          <LuClock size={12} className="wtb-dropdown-item-icon" />
                          <span className="wtb-dropdown-item-name">{name}</span>
                          <span className="wtb-dropdown-item-path">{path}</span>
                        </button>
                      );
                    })}
                  </>
                )}

                <div className="wtb-dropdown-divider" />
                {/* 5.14 (G2 + G3): el proyecto en un archivo, con o sin datos. */}
                <button className="wtb-dropdown-item" role="menuitem" onClick={() => { setOpenMenu(null); emitir('amox_exportar_proyecto', { plantilla: false }); }}>
                  <LuPackage size={12} className="wtb-dropdown-item-icon" />
                  <span>Export project…</span>
                </button>
                <button className="wtb-dropdown-item" role="menuitem" onClick={() => { setOpenMenu(null); emitir('amox_exportar_proyecto', { plantilla: true }); }}>
                  <LuLayoutTemplate size={12} className="wtb-dropdown-item-icon" />
                  <span>Save as template…</span>
                </button>
                <div className="wtb-dropdown-divider" />
                <button className="wtb-dropdown-item wtb-dropdown-item--danger" role="menuitem" onClick={handleCloseWorkspace}>
                  <LuX size={12} className="wtb-dropdown-item-icon" />
                  <span>Close project</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Centro: omnibox. Por ahora solo comandos — el texto no promete archivos
          ni tablas hasta que esa búsqueda exista (fase 8 del plan). */}
      <div className="drag-region wtb-center">
        {projectPath && (
          <button className="wtb-omnibox" onClick={() => onOpenCommandPalette?.()}>
            <LuSearch size={14} className="wtb-omnibox-icon" />
            <span className="wtb-omnibox-text">Search commands…</span>
            <span className="wtb-omnibox-kbd">Ctrl K</span>
          </button>
        )}
      </div>

      {/* Derecha: lo programado de hoy (5.11, D7) y los controles de ventana, en UNA
          columna de la rejilla: sueltos, el botón era un cuarto hijo y los controles
          bajaban a una segunda fila en cuanto había algo programado. */}
      <div className="wtb-right">
      {onVista && (
        <div className="seg wtb-vista" role="group" aria-label="View">
          <button type="button" className={`seg-item${vista === 'studio' ? ' seg-item--active' : ''}`} aria-pressed={vista === 'studio'} onClick={() => onVista('studio')} title="The full SQL studio">Studio</button>
          <button type="button" className={`seg-item${vista === 'analyst' ? ' seg-item--active' : ''}`} aria-pressed={vista === 'analyst'} onClick={() => onVista('analyst')} title="Answers from your files, without writing SQL">Analyst</button>
        </div>
      )}
      <BotonOperacion />
      <div className="window-controls">
        <button onClick={() => window.electronAPI?.windowControl?.minimize()} className="control-btn minimize" title="Minimize">
          <svg width="12" height="12" viewBox="0 0 12 12">
            <rect fill="currentColor" width="10" height="1" x="1" y="6" />
          </svg>
        </button>
        <button onClick={() => window.electronAPI?.windowControl?.maximize()} className="control-btn maximize" title="Maximize">
          <svg width="12" height="12" viewBox="0 0 12 12">
            <path fill="currentColor" d="M2,2 L10,2 L10,10 L2,10 L2,2 Z M3,3 L9,3 L9,9 L3,9 L3,3 Z" />
          </svg>
        </button>
        <button onClick={() => window.electronAPI?.windowControl?.close()} className="control-btn close" title="Close">
          <svg width="12" height="12" viewBox="0 0 12 12">
            <path fill="currentColor" d="M1,1 L11,11 M1,11 L11,1 Z" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
      </div>
      </div>
    </div>
  );
};

// Memoized: App re-renders must not reconcile the window chrome when props are stable.
export default React.memo(WindowTitleBar);
