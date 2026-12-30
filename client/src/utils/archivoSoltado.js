/**
 * La ruta de un archivo que se suelta en la ventana desde el escritorio. `file.path` ya no
 * existe en Electron: la da el puente. Fuera de Electron sólo se sabe su nombre.
 */
export const rutaDeArchivoSoltado = (file) => window.electronAPI?.rutaDeArchivo?.(file) || file?.path || file?.name || '';
