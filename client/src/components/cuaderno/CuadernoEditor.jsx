/**
 * El cuaderno.
 *
 * Sigue siendo una lista de celdas que se recorre hacia abajo —quitar eso fue un
 * error de la primera versión del rediseño: en pleno análisis hace falta echar
 * la vista atrás a ver qué clasificó aquel `CASE`—. Lo que cambia es que **las
 * celdas miden todas lo mismo**, que cada una decide qué enseña, y que a la
 * derecha hay un índice que se mantiene solo.
 *
 * ## La vista implícita
 *
 * Es lo que justifica que el cuaderno sea un formato y no un `.sql` con adornos:
 * **nadie escribe `CREATE OR REPLACE TEMP VIEW`**. Se escribe la consulta, la
 * celda le pone nombre —uno puesto a mano, o `paso_N` si se ejecuta sin él— y la
 * celda de abajo ya puede escribir `FROM ese_nombre`. El comentario de arriba de
 * la consulta se convierte en la descripción de la vista, y se guarda en el
 * motor, no sólo en el documento.
 *
 * Esto no inventa nada: la sesión de AmoxSQL ya era una conexión viva donde una
 * vista temporal sobrevive de una consulta a la siguiente. Lo único que faltaba
 * era que la interfaz lo contara.
 *
 * ## El estado visual va aparte, y por identidad
 *
 * El modo, el reparto y la configuración del gráfico se guardan en el archivo de
 * estado (`.state.json`), **nunca en el documento**: son del que mira, no del
 * análisis.
 *
 * La clave con la que se guardan es el nombre de la celda, y la posición sólo
 * mientras no tenga uno; el porqué y el cómo están en `claves.js`. Lo que
 * importa aquí es que **la posición, cuando se usa, se reescribe al reordenar**
 * — la notebook de hoy no lo hace, y por eso mover dos celdas les intercambia
 * el gráfico.
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    LuPlus, LuFileText, LuSave, LuRefreshCw, LuFileType2, LuPresentation, LuLoaderCircle,
    LuBookOpen, LuPencil, LuSparkles, LuCircleHelp } from 'react-icons/lu';
import { API_BASE } from '../../api.js';
import { leerCuaderno, escribirCuaderno, indiceDe, tituloDe } from '../../utils/cuadernoFile.js';
import { analizarCelda } from '../../utils/celdaSql.js';
import { componerCelda, nombrePorOmision } from '../../utils/vistaDeCelda.js';
import { useDialog } from '../dialogs/DialogProvider';
import { useToast } from '../ToastProvider';
import { openTour, hasSeenTour, ofrecerTour } from '../onboarding/tourRegistry';
import Celda from './Celda.jsx';
import Barra from './Barra.jsx';
import CeldaTexto from './CeldaTexto.jsx';
import Canalon from './Canalon.jsx';
import PantallaCompleta from './PantallaCompleta.jsx';
import { claveDeCelda, reclavar } from './claves.js';
import { cruzarVistas, parametrosUsados, sustituirParametros } from './vistasVivas.js';
import { construirGrafo, frescura, queActualizar, celdasEnCiclo } from './grafo.js';
import { borradores, celdasParaExportar, graficosQueNoSalen, planDeTablero } from './exportar.js';
import { buildSlideRaw } from '../../utils/deckTemplates';
import { serializeDeck } from '../../utils/deckParser';
import './cuaderno.css';
import { PromoverAModelo } from '../dbt/PuenteDbt';
import { fijarProveedorDeFoco, fijarAplicador, recordarCuaderno, cuadernoRecordado } from '../../utils/memoriaDePestana.js';
import { suscribirPropuestas } from '../ai/propuestasEnEditor.js';
import { estructuraDeCuaderno, ubicarCelda, aplicarACeldas, esDeCelda, describirCelda } from '../ai/archivos/cuaderno.js';
import { RevisionDeCelda, CeldaFantasma } from './PropuestaEnCuaderno.jsx';
import { desfaseDeEnvoltorio, lineaDelError, parametrosSinValor } from './errores.js';
// Con otro nombre: dentro del componente, `emitir` es la que escribe el documento.
import { emitir as emitirEvento } from '../../eventos.js';

const idNuevo = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/**
 * Una llamada al servidor que **explica lo que pasó** cuando no pasa lo previsto.
 *
 * Sin esto, un servidor que no conoce la ruta devuelve su página de error en
 * HTML, `r.json()` se atraganta con el primer `<`, y lo que llega a la celda es
 * «Unexpected token '<'». Eso no dice nada de lo que hay que hacer.
 *
 * Y el caso no es raro: el servidor vive en un proceso aparte que **no se
 * recarga en caliente**, así que una aplicación abierta desde antes de que la
 * ruta existiera tiene el cliente al día y el servidor de ayer. Merece la pena
 * decirlo con esas palabras.
 */
async function pedirJson(ruta, opciones) {
    let r;
    try {
        r = await fetch(`${API_BASE}${ruta}`, opciones);
    } catch (e) {
        throw new Error(`Could not reach the AmoxSQL server (${API_BASE}). ${e?.message || e}`);
    }
    const tipo = r.headers.get('content-type') || '';
    if (!tipo.includes('application/json')) {
        if (r.status === 404) {
            throw new Error(
                `The server does not know "${ruta}". That usually means the app has been `
                + 'open since before that route existed: the server runs in a separate process '
                + 'and does not reload on its own. Close AmoxSQL and open it again.',
            );
        }
        throw new Error(`The server answered ${r.status} with no JSON for "${ruta}".`);
    }
    const cuerpo = await r.json();
    // Un 500 del endpoint SÍ trae JSON con `error`: eso se devuelve tal cual,
    // porque es el mensaje del motor y es lo que hay que leer.
    return cuerpo;
}

const CuadernoEditor = ({
    content,
    onChange,
    onEjecutada,      // () -> solo para la marca de tiempo de la pestana
    onSave,
    filePath = null,
    theme,
    editorSettings,
    onToggleAi,
    showAiSidebar,
    onCreateNew,
    onOpenFile,
    tabId = null,     // E3: la pestaña, para que el Assistant sepa en qué celda está
}) => {
    // 6.0.1: al volver a la pestaña, lo que tenía en memoria (ver `memoriaDePestana`).
    const [recordado] = useState(() => cuadernoRecordado(tabId, content));
    const [doc, setDoc] = useState(() => recordado?.doc ?? leerCuaderno(content));
    // 5.12 (I6): ¿el cuaderno está en un proyecto dbt? Entonces una celda se puede promover a modelo.
    const [proyectoDbt, setProyectoDbt] = useState(false);
    const [promoviendo, setPromoviendo] = useState(null);   // la celda
    useEffect(() => {
        if (!filePath) return;
        fetch(`${API_BASE}/api/dbt/modelo?archivo=${encodeURIComponent(filePath)}`).then(r => r.json()).then(d => setProyectoDbt(!!(d?.proyectoDbt || d?.esDbt))).catch(() => {});
    }, [filePath]);
    const [resultados, setResultados] = useState(() => recordado?.resultados ?? {});
    const [estados, setEstados] = useState(() => recordado?.estados ?? {});
    const [corriendo, setCorriendo] = useState(null);
    const [seleccionada, setSeleccionada] = useState(null);
    /**
     * Lo que está vivo en la sesión ahora mismo.
     *
     * No se deduce del documento, **se le pregunta al motor**: una vista existe
     * porque alguien ejecutó la celda, no porque esté escrita. Un cuaderno
     * recién abierto tiene todas sus celdas y ninguna vista, y enseñar lo
     * contrario sería mentir sobre lo que se puede consultar.
     */
    const [vivas, setVivas] = useState([]);
    /**
     * Qué se ejecutó y cuándo: `id -> {en, sql}`, con el SQL **ya resuelto**.
     *
     * Vive sólo en memoria y a propósito. Guardarlo en disco haría que al
     * reabrir mañana las celdas se dieran por ejecutadas mientras la sesión está
     * vacía — la mentira exacta que la barra derecha existe para no contar.
     */
    const [ejecuciones, setEjecuciones] = useState(() => recordado?.ejecuciones ?? {});
    /** La celda que ocupa la pestaña entera, o `null`. */
    const [aPantalla, setAPantalla] = useState(null);
    /** `null`, `'word'` o `'tablero'` mientras se saca algo del cuaderno. */
    const [sacando, setSacando] = useState(null);
    /** La celda de texto que se está escribiendo ahora, o `null`. */
    const [escribiendo, setEscribiendo] = useState(null);
    /**
     * Lectura: el cuaderno sin el SQL, sin mandos y sin panel de edición.
     *
     * Un análisis se escribe una vez y se lee muchas —uno mismo la semana que
     * viene, o alguien a quien se le enseña—, y para leerlo sobra todo lo que
     * sirve para hacerlo: la consulta, los botones del canalón, el constructor
     * de gráficos de 320 px. Lo que queda es el texto y la figura, que es lo que
     * se quería contar.
     *
     * Esto NO es exportar. Un documento de Word se va y deja de estar vivo; aquí
     * se puede volver a editar de un clic, y «Actualizar» sigue a mano porque un
     * cuaderno recién abierto no tiene resultados que enseñar hasta que corre.
     *
     * Es estado del que mira, así que va al archivo de estado y no al documento.
     */
    const [lectura, setLectura] = useState(() => recordado?.lectura ?? false);
    /** 6.0.1 (U1): un cuaderno recién creado pone el foco en su título. */
    const [recienCreado] = useState(() => !recordado && !doc.meta?.titulo
        && doc.celdas.length <= 1 && !String(doc.celdas[0]?.contenido || '').trim());
    /** Nombres que ya se aceptó tapar en este cuaderno; ver `ejecutar`. */
    const tapadosOk = useRef(new Set());
    const dialog = useDialog();
    const toast = useToast();

    const refrescarVistas = useCallback(() => {
        pedirJson('/api/cuaderno/vistas')
            .then((v) => setVivas(Array.isArray(v) ? v : []))
            // Sin listado se sigue trabajando: la barra dira que no hay vistas
            // vivas, que es menos util pero no impide nada.
            .catch(() => setVivas([]));
    }, []);

    useEffect(() => { refrescarVistas(); }, [refrescarVistas]);

    // El recorrido de la primera vez lo lanzaba el componente anterior; al
    // retirarlo se quedaba sin quien lo abriera.
    useEffect(() => {
        ofrecerTour('notebooks');
    }, []);

    /**
     * El texto del documento se rehace al cambiar las celdas, no al revés.
     *
     * `content` sólo se vuelve a leer cuando llega **de fuera** —abrir el
     * archivo, traerlo del disco tras un cambio ajeno—; si se releyera en cada
     * pulsación, el cursor saltaría al principio a cada letra.
     */
    const ultimoTexto = useRef(content);
    useEffect(() => {
        if (content === ultimoTexto.current) return;
        ultimoTexto.current = content;
        setDoc(leerCuaderno(content));
    }, [content]);
    // Va DESPUÉS del efecto de arriba: `ultimoTexto` ya es el texto de este `doc`.
    useEffect(() => {
        recordarCuaderno(tabId, { contenido: ultimoTexto.current, doc, resultados, ejecuciones, estados, lectura });
    }, [tabId, doc, resultados, ejecuciones, estados, lectura]);

    // ── el estado visual, en su archivo aparte ──────────────────────────────
    const guardarEstado = useRef(null);
    /**
     * Lo que ya habia en el archivo de estado y no es nuestro.
     *
     * El endpoint **reescribe el archivo entero**, no fusiona. El cuaderno
     * guarda su estado bajo `celdas`, pero el mismo archivo lleva el `cells`
     * indexado por posicion de la notebook anterior: escribir sin conservarlo
     * borraria del disco los graficos que alguien configuro alli, y quien
     * abriera su cuaderno de siempre perderia ese trabajo por el mero hecho de
     * abrirlo. Se guarda lo ajeno al leer y se devuelve intacto al escribir.
     */
    const ajeno = useRef({});
    /** Se lee desde el temporizador, que puede dispararse después del cambio. */
    const lecturaRef = useRef(lectura);
    lecturaRef.current = lectura;
    const persistirEstado = useCallback((mapa) => {
        if (!filePath) return;
        clearTimeout(guardarEstado.current);
        guardarEstado.current = setTimeout(() => {
            fetch(`${API_BASE}/api/notebook-state`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    path: filePath,
                    state: { ...ajeno.current, celdas: mapa, lectura: lecturaRef.current },
                }),
            }).catch(() => { /* que no se guarde una preferencia no rompe nada */ });
        }, 800);
    }, [filePath]);

    useEffect(() => {
        if (!filePath) return;
        let vivo = true;
        ajeno.current = {};
        pedirJson(`/api/notebook-state?path=${encodeURIComponent(filePath)}`)
            .then((s) => {
                if (!vivo || !s || typeof s !== 'object') return;
                const { celdas, lectura: guardada, ...resto } = s;
                ajeno.current = resto;
                // Al volver a la pestaña manda la memoria: el archivo de estado se
                // escribe 800 ms después y puede no tener aún el último cambio.
                if (recordado) return;
                if (celdas) setEstados(celdas);
                if (typeof guardada === 'boolean') setLectura(guardada);
            })
            .catch(() => { /* sin estado guardado se empieza por omisión */ });
        return () => { vivo = false; };
    }, [filePath]);

    /** `id -> clave`, para no recorrer las celdas en cada cambio de estado. */
    const claves = useMemo(() => {
        const mapa = {};
        doc.celdas.forEach((c, i) => { mapa[c.id] = claveDeCelda(c, i); });
        return mapa;
    }, [doc.celdas]);

    /**
     * Toda modificacion del documento pasa por aqui, y aqui se **reclava** el
     * estado visual.
     *
     * Anadir, borrar, mover y renombrar cambian las claves de las celdas, asi
     * que el mapa se reescribe aqui —una sola vez, en el unico sitio por el que
     * pasan los cuatro— en lugar de un parche por operacion. El porque de las
     * claves esta en `claves.js`.
     */
    // 6.0.1: el documento más reciente, también entre `emitir` y el pintado
    // siguiente (Shift+Enter bautiza una celda y añade otra en el mismo turno).
    const docVivo = useRef(doc);
    docVivo.current = doc;
    const emitir = useCallback((siguiente) => {
        const antes = docVivo.current.celdas;
        docVivo.current = siguiente;
        setDoc(siguiente);
        const texto = escribirCuaderno(siguiente);
        ultimoTexto.current = texto;
        onChange?.(texto);

        setEstados((prev) => {
            const salida = reclavar(antes, siguiente.celdas, prev);
            if (salida === prev) return prev;
            persistirEstado(salida);
            return salida;
        });
    }, [doc.celdas, onChange, persistirEstado]);

    /**
     * `cambiarEstado` NO puede cambiar de identidad, y por eso lee las claves de
     * una referencia en vez de depender de ellas.
     *
     * Las claves se recalculan al cambiar `doc.celdas`, o sea en **cada
     * pulsación** dentro de un editor. Si la identidad de esta función cambiara
     * con ellas, cambiaría también la de los callbacks que se le pasan a
     * `ResultsTable`; y el avisador de cambios de Story Flow depende de esa
     * identidad, así que se re-armaría en cada pintado y acabaría escribiendo
     * una configuración de gráfico, que provoca otro pintado. En bucle, en las
     * dieciséis celdas a la vez.
     */
    const clavesRef = useRef(claves);
    clavesRef.current = claves;

    const cambiarEstado = useCallback((id, parcial) => {
        const clave = clavesRef.current[id];
        if (!clave) return;
        setEstados((prev) => {
            const antes = prev[clave];
            const siguiente = { ...(antes || {}), ...parcial };
            // Si no cambia nada, no se toca el estado: un `setEstados` que
            // devuelve contenido igual sigue provocando un pintado.
            if (antes && Object.keys(siguiente).every(
                (k) => JSON.stringify(antes[k]) === JSON.stringify(siguiente[k]),
            )) return prev;
            const mapa = { ...prev, [clave]: siguiente };
            persistirEstado(mapa);
            return mapa;
        });
    }, [persistirEstado]);

    const indice = useMemo(() => indiceDe(doc), [doc]);

    /**
     * Las celdas se van montando solas mientras nadie está esperando.
     *
     * ## El problema que resuelve
     *
     * Montar el panel de resultados de una celda cuesta unos 60-90 ms —medido, y
     * es coste fijo: con cuarenta filas cuesta lo mismo que con cinco mil, así
     * que no es la tabla, es el panel—. Montarlas al acercarse está bien hasta
     * que alguien baja de corrido: entonces se pagan quince de golpe, una por
     * cada celda que entra, y el desplazamiento da tirones de un cuarto de
     * segundo justo mientras se mira.
     *
     * Aquí se le da turno a una celda por **hueco de inactividad**. Si hay algo
     * que hacer —escribir, desplazarse, ejecutar— el navegador no concede el
     * turno y esto no corre; cuando se para, monta una y vuelve a ponerse a la
     * cola. El trabajo sigue siendo el mismo, pero se hace mientras se lee la
     * primera celda en vez de mientras se baja a la décima.
     *
     * Una por turno a propósito: encadenar varias sin soltar el hilo reconstruye
     * el mismo tirón que esto viene a quitar.
     */
    const [calientes, setCalientes] = useState(() => new Set());
    /** Sólo la LISTA de celdas de SQL, para que teclear no rearme el turno. */
    const idsSql = useMemo(
        () => doc.celdas.filter((c) => c.tipo === 'sql').map((c) => c.id).join(','),
        [doc.celdas],
    );
    useEffect(() => {
        const ids = idsSql ? idsSql.split(',') : [];
        if (!ids.length) return undefined;
        // `requestIdleCallback` no existe en todas partes; el respaldo es un
        // temporizador holgado, que no es lo mismo pero tampoco estorba.
        const pedir = window.requestIdleCallback
            ? (f) => window.requestIdleCallback(f, { timeout: 3000 })
            : (f) => setTimeout(f, 300);
        const soltar = window.cancelIdleCallback
            ? (h) => window.cancelIdleCallback(h)
            : (h) => clearTimeout(h);

        let i = 0;
        let turno = null;
        let vivo = true;
        const paso = () => {
            if (!vivo || i >= ids.length) return;
            const id = ids[i++];
            setCalientes((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
            turno = pedir(paso);
        };
        turno = pedir(paso);
        return () => { vivo = false; soltar(turno); };
    }, [idsSql]);

    // ── análisis de cada celda: de aquí salen la descripción y el grafo. Se
    //    recalcula sólo cuando cambia el SQL. ─────────────────────────────────
    //    6.0.1: y una celda cuyo SQL no cambió conserva SU objeto: si no, una
    //    tecla en una celda le daba un análisis «nuevo» a las diez y las diez se
    //    volvían a pintar.
    const analisisPrevio = useRef({ textos: {}, mapa: {} });
    const analisis = useMemo(() => {
        const antes = analisisPrevio.current;
        const mapa = {};
        const textos = {};
        for (const c of doc.celdas) {
            if (c.tipo !== 'sql') continue;
            textos[c.id] = c.contenido;
            mapa[c.id] = antes.textos[c.id] === c.contenido && antes.mapa[c.id]
                ? antes.mapa[c.id]
                : analizarCelda(c.contenido);
        }
        analisisPrevio.current = { textos, mapa };
        return mapa;
    }, [doc.celdas]);

    /**
     * El SQL de cada celda con los parámetros ya dentro.
     *
     * Es lo que se manda al motor y lo que se compara para saber si algo se ha
     * quedado viejo: cambiar un parámetro cambia la consulta sin tocar una letra
     * de la celda.
     */
    const textos = useMemo(() => {
        const mapa = {};
        for (const c of doc.celdas) {
            if (c.tipo === 'sql') mapa[c.id] = sustituirParametros(c.contenido, doc.meta?.parametros);
        }
        return mapa;
    }, [doc.celdas, doc.meta]);

    /** Lo que el documento declara, cruzado con lo que el motor tiene vivo. */
    const vistas = useMemo(() => cruzarVistas(doc.celdas, vivas), [doc.celdas, vivas]);
    const estanVivas = useMemo(
        () => new Set(vistas.propias.filter((v) => v.viva).map((v) => v.nombre.toLowerCase())),
        [vistas],
    );
    const usados = useMemo(() => parametrosUsados(doc.celdas), [doc.celdas]);

    // ── el grafo, y qué se ha quedado viejo ─────────────────────────────────
    const grafo = useMemo(() => construirGrafo(doc.celdas, analisis), [doc.celdas, analisis]);

    // ── El Assistant en el cuaderno (plan del Assistant, E3) ────────────────
    // Lo último de cada cosa, para que el Assistant lo lea al enviar sin que el
    // cuaderno se repinte por ello.
    const alDia = useRef({});
    alDia.current = { doc, resultados, analisis, vivas, seleccionada };

    /**
     * El foco: la celda activa (por su número, el mismo que ve el modelo), el
     * cuaderno celda por celda, y el resultado o el error de esa celda. Una celda
     * de texto toma el resultado de la de SQL de arriba: es de lo que se escribe.
     */
    useEffect(() => fijarProveedorDeFoco(tabId, () => {
        const { doc: d, resultados: res, analisis: an, vivas: vv, seleccionada: sel } = alDia.current;
        const i = d.celdas.findIndex(c => c.id === sel);
        const c = i >= 0 ? d.celdas[i] : null;
        const fuente = c?.tipo === 'sql' ? c : (c && i > 0 && d.celdas[i - 1].tipo === 'sql' ? d.celdas[i - 1] : null);
        const r = fuente ? res[fuente.id] : null;
        return {
            celda: c ? { n: i + 1 } : null,
            cuaderno: estructuraDeCuaderno(d, { analisis: an, resultados: res, vivas: vv }),
            resultado: r && !r.error && r.data ? r : null,
            error: r?.error && fuente === c ? r.error : null,
        };
    }), [tabId]);

    /** Una pregunta sobre una celda: la deja activa y se lo pide al panel. */
    const asistirCelda = useCallback((id, accion) => {
        alDia.current = { ...alDia.current, seleccionada: id };
        setSeleccionada(id);
        emitirEvento('amox_asistir', { accion, tabId });
    }, [tabId]);

    /**
     * Aceptar una propuesta: sobre el documento de este editor, no reescribiendo
     * el archivo. Así las demás celdas conservan su `id` y, con él, su resultado
     * y su gráfico; releer el archivo los habría perdido todos.
     */
    const emitirRef = useRef(null);
    emitirRef.current = emitir;
    useEffect(() => fijarAplicador(tabId, (resultado) => {
        const d = alDia.current.doc;
        const r = aplicarACeldas(d.celdas, resultado, idNuevo);
        if (r.error) return { error: r.error };
        emitirRef.current({ ...d, celdas: r.celdas });
        setSeleccionada(r.id);
        requestAnimationFrame(() => document.getElementById(`cdn-${r.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
        toast.info(`Applied: ${describirCelda(resultado, r.donde)}.`);
        return { ok: true };
    }), [tabId, toast]);

    // Las propuestas pendientes de este cuaderno, y cómo aceptarlas o rechazarlas.
    const [propuestas, setPropuestas] = useState({ propuestas: [], acciones: null });
    useEffect(() => (filePath ? suscribirPropuestas(filePath, (p) => setPropuestas({
        propuestas: (p.propuestas || []).filter(tc => esDeCelda(tc.result)),
        acciones: p.acciones,
    })) : undefined), [filePath]);

    // «Review» en el chat: la propuesta, a la vista.
    useEffect(() => {
        const alRevisar = (e) => {
            const el = document.getElementById(`amx-prop-${e.detail?.toolCallId}`);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        };
        window.addEventListener('amox_revisar_propuesta', alRevisar);
        return () => window.removeEventListener('amox_revisar_propuesta', alRevisar);
    }, []);

    // Dónde cae hoy cada propuesta: un cambio, bajo su celda; una celda nueva, en su hueco.
    const { cambios, nuevas } = useMemo(() => {
        const cambios = new Map();   // índice de la celda → [tc]
        const nuevas = new Map();    // índice donde entra → [tc]
        for (const tc of propuestas.propuestas) {
            const donde = ubicarCelda(doc.celdas, tc.result);
            if (!donde) continue;
            const mapa = donde.insertar ? nuevas : cambios;
            mapa.set(donde.indice, [...(mapa.get(donde.indice) || []), tc]);
        }
        return { cambios, nuevas };
    }, [propuestas, doc.celdas]);
    const frescuras = useMemo(
        () => frescura(doc.celdas, grafo, ejecuciones, textos),
        [doc.celdas, grafo, ejecuciones, textos],
    );
    /**
     * Qué celdas enseñan algo AHORA MISMO.
     *
     * Va a `queActualizar` porque «ya está puesto» y «ya se ve» dejaron de ser
     * lo mismo: cerrar la pestaña y reabrir el archivo sin cerrar la aplicación
     * conserva las vistas de la sesión y no los resultados, que viven en memoria
     * a propósito. Sin esto, «Actualizar» se apagaba entero mientras todas las
     * celdas decían «Sin ejecutar».
     */
    const conResultado = useMemo(() => new Set(Object.keys(resultados)), [resultados]);
    const pendientes = useMemo(
        () => queActualizar(doc.celdas, grafo, frescuras, {
            vivas: new Set(vistas.propias.filter((v) => v.viva).map((v) => v.nombre.toLowerCase())),
            analisis,
            conResultado,
        }),
        [doc.celdas, grafo, frescuras, vistas, analisis, conResultado],
    );
    const ciclos = useMemo(() => celdasEnCiclo(doc.celdas, grafo), [doc.celdas, grafo]);
    const parametros = doc.meta?.parametros || {};

    /**
     * Los parámetros viven en la cabecera del archivo, no en el estado visual.
     *
     * Son parte del análisis —cambiarlos cambia el resultado— así que viajan con
     * el documento y llegan a quien lo abra. El modo de una celda no; un valor
     * de parámetro sí.
     */
    /**
     * El título y la descripción del documento, en la cabecera del archivo.
     *
     * El título ya existía (`titulo:`) y no se veía en ningún sitio; la
     * descripción es nueva y va al mismo sitio. Los dos viajan con el archivo,
     * que es lo que los distingue del estado visual.
     */
    const cambiarMeta = useCallback((clave, valor) => {
        emitir({ ...doc, meta: { ...(doc.meta || {}), [clave]: valor } });
    }, [doc, emitir]);

    const cambiarParametro = useCallback((nombre, valor) => {
        const previos = { ...(doc.meta?.parametros || {}) };
        if (valor === null) delete previos[nombre];
        else previos[nombre] = valor;
        emitir({ ...doc, meta: { ...(doc.meta || {}), parametros: previos } });
    }, [doc, emitir]);

    // ── operaciones sobre las celdas ────────────────────────────────────────
    /**
     * Llevar la vista a una celda y darle el foco (6.0.1).
     *
     * Una celda nueva o la siguiente tras Shift+Enter se CENTRA: lo que se acaba
     * de pedir tiene que verse sin buscarlo. El foco del editor se pide con un
     * número que cambia —`focoPedido`— porque la celda puede estar lejos y aún
     * sin editor: lo toma al montarse.
     */
    const [foco, setFoco] = useState({ id: null, n: 0 });
    const enfocar = useCallback((id, editor = true) => {
        setSeleccionada(id);
        if (editor) setFoco((f) => ({ id, n: f.n + 1 }));
        // Tras el pintado: hasta entonces la celda nueva no está en el DOM.
        requestAnimationFrame(() => {
            document.getElementById(`cdn-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }, []);

    const cambiarCelda = useCallback((id, campos) => {
        emitir({ ...doc, celdas: doc.celdas.map((c) => (c.id === id ? { ...c, ...campos } : c)) });
    }, [doc, emitir]);

    /**
     * Una celda nueva, **donde se pidió**.
     *
     * `donde` viene del hueco que se pulsó, así que la celda nace entre las dos
     * de al lado. Antes había una sola barra al final del cuaderno: meter una
     * celda entre la tercera y la cuarta obligaba a bajar hasta abajo, crearla y
     * subirla a mano.
     */
    const anadir = useCallback((tipo, donde, base = null) => {
        const nueva = base ? { ...base, id: idNuevo() } : tipo === 'texto'
            ? { id: idNuevo(), tipo: 'texto', contenido: '' }
            : { id: idNuevo(), tipo: 'sql', nombre: '', materializada: false, contenido: '' };
        const d = docVivo.current;
        const celdas = [...d.celdas];
        const i = Number.isInteger(donde) ? donde : celdas.length;
        celdas.splice(Math.min(Math.max(i, 0), celdas.length), 0, nueva);
        emitir({ ...d, celdas });
        // Una celda de texto recién creada entra escribiendo: nadie la crea para
        // mirarla vacía, y sin caja no hay nada que pulsar para empezar.
        if (nueva.tipo === 'texto') setEscribiendo(nueva.id);
        enfocar(nueva.id, nueva.tipo === 'sql');
        return nueva.id;
    }, [doc, emitir, enfocar]);

    /** 6.0.1 (U19): una copia justo debajo, sin nombre (el suyo ya es de la otra). */
    const duplicar = useCallback((id) => {
        const i = doc.celdas.findIndex((c) => c.id === id);
        if (i < 0) return;
        const c = doc.celdas[i];
        anadir(c.tipo, i + 1, c.tipo === 'sql' ? { ...c, nombre: '' } : { ...c });
    }, [doc.celdas, anadir]);

    /** 6.0.1 (U19): SQL a texto y al revés; el contenido se queda. */
    const convertir = useCallback((id) => {
        emitir({
            ...doc,
            celdas: doc.celdas.map((c) => {
                if (c.id !== id) return c;
                return c.tipo === 'sql'
                    ? { id: c.id, tipo: 'texto', contenido: c.contenido || '' }
                    : { id: c.id, tipo: 'sql', nombre: '', materializada: false, contenido: c.contenido || '' };
            }),
        });
        setResultados((prev) => { if (!prev[id]) return prev; const n = { ...prev }; delete n[id]; return n; });
    }, [doc, emitir]);

    /** 6.0.1 (U19): quitar lo que enseña. La vista sigue en la sesión. */
    const limpiar = useCallback((id) => {
        setResultados((prev) => { if (!prev[id]) return prev; const n = { ...prev }; delete n[id]; return n; });
    }, []);

    // Se puede borrar la última: el hueco del final siempre está visible, así que
    // de un cuaderno vacío se sale añadiendo. Antes había que dejar una celda
    // huérfana porque no había otra forma de volver a tener una.
    const borrar = useCallback((id) => {
        emitir({ ...doc, celdas: doc.celdas.filter((c) => c.id !== id) });
    }, [doc, emitir]);

    const mover = useCallback((id, delta) => {
        const i = doc.celdas.findIndex((c) => c.id === id);
        const j = i + delta;
        if (i < 0 || j < 0 || j >= doc.celdas.length) return;
        const celdas = [...doc.celdas];
        [celdas[i], celdas[j]] = [celdas[j], celdas[i]];
        emitir({ ...doc, celdas });
    }, [doc, emitir]);

    // Envueltas para que su identidad no cambie en cada pintado: `Canalon` es
    // `memo`, y una flecha escrita en el render lo deja sin efecto.
    const subir = useCallback((id) => mover(id, -1), [mover]);
    const bajar = useCallback((id) => mover(id, 1), [mover]);

    /**
     * Ejecuta una celda dejando su vista puesta.
     *
     * Ésta es la fase que justifica el formato: **nadie escribe un `CREATE`**.
     * Si la celda se puede envolver y no tiene nombre, se le pone uno aquí y
     * **se escribe en el documento**, porque a partir de ese momento existe de
     * verdad en la sesión y la celda de abajo puede escribir `FROM ese_nombre`.
     * Un nombre que viviera sólo en la memoria sería una vista fantasma.
     */
    const ejecutar = useCallback(async (id) => {
        const celda = doc.celdas.find((c) => c.id === id);
        if (!celda || celda.tipo !== 'sql' || !celda.contenido.trim()) return;

        // 6.0.1 (U17): un `{{x}}` sin valor no se manda al motor, que sólo sabría
        // decir «syntax error at or near "{"». La celda dice qué falta.
        const faltan = parametrosSinValor(celda.contenido, doc.meta?.parametros);
        if (faltan.length) {
            setResultados((prev) => ({ ...prev, [id]: { faltan, consulta: celda.contenido } }));
            return false;
        }

        // Los parámetros entran ANTES de analizar y de componer: lo que se
        // guarda en la vista es la consulta ya resuelta. Cambiar un parámetro
        // después no cambia la vista puesta, y por eso la celda pasa a estar
        // desactualizada y «Actualizar» la vuelve a poner.
        const texto = sustituirParametros(celda.contenido, doc.meta?.parametros);
        const an = analizarCelda(texto);

        // El bautizo, si hace falta, y antes de componer nada.
        let nombre = String(celda.nombre || '').trim();
        if (an.envolvible && !nombre) {
            const usados = doc.celdas.filter((c) => c.id !== id).map((c) => c.nombre);
            nombre = nombrePorOmision(usados);
            cambiarCelda(id, { nombre });
        }

        const { preparacion, lector, vista, deja } = componerCelda({
            sql: texto,
            analisis: an,
            nombre,
            descripcion: an.comentario,
            materializar: !!celda.materializada,
        });

        setCorriendo(id);
        onEjecutada?.();
        try {
            const pedir = (aceptarTapado) => pedirJson('/api/cuaderno/celda', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    preparacion,
                    lector,
                    vista,
                    historial: texto,
                    // Que va a dejar puesto: el servidor lo necesita para saber
                    // si hay que relevar un objeto temporal del otro tipo.
                    deja,
                    aceptarTapado,
                    limit: editorSettings?.queryResultLimit ?? 10000,
                }),
            });

            // Un nombre que ya se aceptó tapar no se vuelve a preguntar. El
            // aviso es para enterarse, no para pedir permiso cada vez: sin esto,
            // «Actualizar» pregunta lo mismo en cada pasada, y lo que empezó
            // siendo una advertencia útil acaba siendo un botón más que pulsar.
            // Vive en el editor, así que al cerrar el cuaderno vuelve a avisar.
            let r = await pedir(tapadosOk.current.has(vista?.toLowerCase()));

            // El nombre tapa algo real. Se pregunta ANTES de haber ejecutado
            // nada: una vista temporal esconde a la tabla del mismo nombre
            // incluso escribiendo `main.ventas`, así que hacerlo en silencio
            // dejaría a quien escriba `FROM ventas` más abajo leyendo otra cosa
            // sin un solo error.
            if (r?.tapado) {
                const seguir = await dialog.confirmAsync({
                    title: `${r.tapado.tipo === 'tabla' ? 'A table' : 'A view'} named "${r.tapado.nombre}" already exists`,
                    message: 'If this cell uses that name, it shadows it for the whole session: '
                        + `anything reading "FROM ${r.tapado.nombre}" sees this cell result and not `
                        + `the original ${r.tapado.tipo === 'tabla' ? 'table' : 'view'}, `
                        + 'not even by writing the schema in front. '
                        + 'Nothing is deleted, and closing the project puts it all back.',
                    confirmLabel: 'Shadow it anyway',
                    cancelLabel: 'I will rename it',
                    destructive: true,
                });
                // `null` y no `false`: quien cancela no ha fallado, ha decidido.
                // «Actualizar» necesita distinguirlo para decir lo que pasó.
                if (!seguir) { setCorriendo(null); return null; }
                if (vista) tapadosOk.current.add(vista.toLowerCase());
                r = await pedir(true);
            }

            // 6.0.1 (U12): la línea del error es la de la celda, no la del envoltorio.
            const fallo = r?.error ? lineaDelError(r.error, desfaseDeEnvoltorio(deja)) : null;
            setResultados((prev) => ({
                ...prev,
                [id]: { ...(r || {}), ...(fallo ? { error: fallo.mensaje, lineaError: fallo.linea } : {}), consulta: texto, deja, vista },
            }));
            // Se anota lo ejecutado SÓLO si salió bien. Una celda que falló no
            // dejó su vista puesta, así que darla por ejecutada haría que las de
            // abajo se creyeran al día sobre algo que no existe.
            if (!r?.error) {
                setEjecuciones((prev) => ({ ...prev, [id]: { en: Date.now(), sql: texto } }));
            }
            if (preparacion) refrescarVistas();
            return !r?.error;
        } catch (e) {
            const fallo = lineaDelError(e?.message || String(e), desfaseDeEnvoltorio(deja));
            setResultados((prev) => ({ ...prev, [id]: { error: fallo.mensaje, lineaError: fallo.linea, consulta: texto, deja } }));
            return false;
        } finally {
            setCorriendo(null);
        }
    }, [doc.celdas, doc.meta, cambiarCelda, dialog, editorSettings, refrescarVistas, onEjecutada]);

    /**
     * Lo que reciben las celdas, con identidad fija (6.0.1).
     *
     * `cambiarCelda` y `ejecutar` dependen del documento —cambian con cada
     * tecla— y, por `onChange`, de cada pintado de la pestaña. Pasados tal cual,
     * escribir una letra en una celda volvía a pintar las diez, con su editor
     * dentro, y abrir el panel Data también. Estas dos llaman siempre a la
     * versión al día, así que nunca cambian.
     */
    const alDiaCeldas = useRef(null);
    alDiaCeldas.current = { cambiarCelda, ejecutar, anadir, duplicar, convertir };
    const cambiarCeldaFija = useCallback((id, campos) => alDiaCeldas.current.cambiarCelda(id, campos), []);
    const ejecutarFija = useCallback((id) => alDiaCeldas.current.ejecutar(id), []);
    const duplicarFija = useCallback((id) => alDiaCeldas.current.duplicar(id), []);
    const convertirFija = useCallback((id) => alDiaCeldas.current.convertir(id), []);

    /**
     * Shift+Enter (6.0.1, U7): ejecutar y pasar a la siguiente, como en todo
     * cuaderno. En la última, se crea una debajo. No se espera al resultado: se
     * sigue escribiendo mientras corre.
     */
    const seguir = useCallback((id) => {
        const { doc: d } = alDia.current;
        // `ejecutar` bautiza la celda (cambia el documento) antes de esperar al
        // motor; la celda nueva se añade tras ese pintado, sobre el documento
        // ya bautizado. Añadirla antes lo pisaba con el de antes, sin nombre.
        alDiaCeldas.current.ejecutar(id);
        const i = d.celdas.findIndex((c) => c.id === id);
        const sig = d.celdas[i + 1];
        if (!sig) { setTimeout(() => alDiaCeldas.current.anadir('sql', i + 1), 0); return; }
        if (sig.tipo === 'texto') { enfocar(sig.id, false); return; }
        enfocar(sig.id);
    }, [enfocar]);

    /** Alt+Enter (6.0.1): ejecutar e insertar una celda debajo. */
    const insertarDebajo = useCallback((id) => {
        const { doc: d } = alDia.current;
        alDiaCeldas.current.ejecutar(id);   // ver `seguir`: añadir tras el bautizo
        const i = d.celdas.findIndex((c) => c.id === id);
        setTimeout(() => alDiaCeldas.current.anadir('sql', i + 1), 0);
    }, []);

    /**
     * Dar valor a los parámetros que faltaban y volver a ejecutar la celda
     * (6.0.1, U17). Todo en una sola escritura de la cabecera; la ejecución
     * espera al pintado, que es cuando `ejecutar` ya ve los valores nuevos.
     */
    const darParametros = useCallback((valores, idCelda) => {
        const d = alDia.current.doc;
        const previos = { ...(d.meta?.parametros || {}), ...valores };
        emitirRef.current({ ...d, meta: { ...(d.meta || {}), parametros: previos } });
        if (idCelda) setTimeout(() => alDiaCeldas.current.ejecutar(idCelda), 0);
    }, []);

    /**
     * Ejecuta lo que no está al día, en orden de dependencia.
     *
     * ## Por qué esto sustituye a «ejecutar todo» y a «ejecutar hacia abajo»
     *
     * Los dos suponían que **el orden de la pantalla es el de dependencia**, y
     * no lo es: una celda puede leer una vista que crea otra celda escrita más
     * abajo. Aquí el orden sale del grafo, así que da igual dónde estén.
     *
     * ## Por qué se dice antes de empezar
     *
     * Porque lo que va a pasar no se deduce mirando: son N celdas, en un orden
     * que no es el que se ve, y algunas quizá caras. Un botón que arranca a
     * ejecutar sin decir qué obliga a mirar el reloj y esperar a ver.
     */
    const actualizar = useCallback(async () => {
        const { orden, apartadas } = pendientes;
        if (!orden.length && !apartadas.length) return;

        const nombreDe = (id) => {
            const c = doc.celdas.find((x) => x.id === id);
            return String(c?.nombre || '').trim() || 'unnamed';
        };

        const lineas = orden.map((id, i) => `${i + 1}. ${nombreDe(id)}`).join('\n');
        const aviso = apartadas.length
            ? `\n\nLeft out: ${apartadas.length === 1 ? 'the cell' : `${apartadas.length} cells`} `
              + `${apartadas.map((x) => `"${nombreDe(x.id)}"`).join(', ')}. `
              + 'They write to disk, and running them again is not harmless. '
              + 'Run them by hand if you need to.'
            : '';

        // Sin nada que ejecutar el botón está apagado y esto no se alcanza; se
        // comprueba igual porque un botón apagado no es una garantía.
        if (!orden.length) return;

        const seguir = await dialog.confirmAsync({
            title: orden.length === 1 ? 'Refresh one cell' : `Refresh ${orden.length} cells`,
            message: `In this order, which is their dependency order and not the order on screen:\n\n${lineas}${aviso}`,
            confirmLabel: 'Refresh',
        });
        if (!seguir) return;

        for (let i = 0; i < orden.length; i++) {
            // En serie y parando al primer fallo: seguir ejecutando lo que
            // cuelga de algo que acaba de romperse sólo produce más errores, y
            // entierra el primero, que es el que explica todos los demás.
            const salida = await ejecutar(orden[i]);
            if (salida === true) continue;

            // Pararse está bien; **callarlo no**. Quien pulsó «Actualizar 16»
            // ve unas cuantas celdas llenas y el resto en blanco, y nada en
            // pantalla dice dónde se cortó ni por qué. El error está en la
            // celda, pero puede estar a diez pantallas de aquí.
            const quedaban = orden.length - i - 1;
            const cola = quedaban
                ? ` ${quedaban === 1 ? 'One cell is' : `${quedaban} cells are`} left unrun.`
                : '';
            if (salida === null) {
                toast.info(`Stopped at "${nombreDe(orden[i])}": rename it and try again.${cola}`);
            } else {
                toast.error(`"${nombreDe(orden[i])}" failed, so it stopped there: whatever hangs off it would have failed too. The error is in the cell.${cola}`);
            }
            return;
        }
    }, [pendientes, doc.celdas, dialog, ejecutar, toast]);
    const actualizarAlDia = useRef(actualizar);
    actualizarAlDia.current = actualizar;
    const actualizarFijo = useCallback(() => actualizarAlDia.current(), []);

    /**
     * Abrir y cerrar la pantalla completa, **volviendo por donde se estaba**.
     *
     * El desplazamiento de la lista se guarda al salir y se repone al volver.
     * Sin esto, ampliar la celda catorce y cerrar te devuelve al principio del
     * cuaderno, y hay que volver a buscarla: el precio de mirar una cosa de
     * cerca sería perder el sitio, que es exactamente lo que no debe costar.
     */
    const desplazamiento = useRef(0);
    const ampliar = useCallback((id) => {
        desplazamiento.current = document.querySelector('.cdn-lista')?.scrollTop ?? 0;
        setAPantalla(id);
    }, []);

    const volver = useCallback(() => {
        setAPantalla(null);
        // Tras el siguiente pintado: la lista todavía no existe en el DOM.
        requestAnimationFrame(() => {
            const lista = document.querySelector('.cdn-lista');
            if (lista) lista.scrollTop = desplazamiento.current;
        });
    }, []);

    const irA = useCallback((idCelda) => {
        // Desde la pantalla completa, ir a otra celda devuelve al cuaderno: es
        // lo que se está pidiendo al pulsar en el índice. Y el desplazamiento
        // espera al siguiente pintado, porque hasta entonces la lista no existe
        // en el DOM y `getElementById` devolvería nada.
        setAPantalla(null);
        setSeleccionada(idCelda);
        requestAnimationFrame(() => {
            document.getElementById(`cdn-${idCelda}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }, []);

    /**
     * A un documento de Word.
     *
     * Se queda de todo lo que exportaba la notebook anterior, y es el unico que
     * se queda: **un tablero se proyecta, un documento circula**. Se comenta, se
     * firma, se adjunta, y el expediente de un analisis acaba muchas veces ahi.
     */
    const aWord = useCallback(async () => {
        if (sacando) return;

        // El exportador captura las figuras del DOM vivo, asi que una celda
        // plegada en «solo el codigo» no tiene nada que capturar. Se dice antes
        // y no despues: un grafico que falta en el documento no da ningun error
        // y se descubre cuando ya lo esta leyendo otra persona.
        const mudas = graficosQueNoSalen(doc.celdas, claves, estados);
        // `chooseAsync` y no `confirmAsync` porque hacen falta TRES salidas: con
        // el codigo, sin el, y no exportar. Con una pregunta de si o no, pulsar
        // Escape contaria como «sin el codigo» y el documento saldria igual.
        const elegido = await dialog.chooseAsync({
            title: 'Export to Word',
            options: [
                { value: 'con', label: 'With the queries', primary: true, description: 'The document carries the SQL of every cell, as an appendix to the analysis.' },
                { value: 'sin', label: 'Text and results only', description: 'For whoever reads the conclusions and not the path.' },
            ],
            cancelLabel: 'Not now',
            message: (mudas.length
                ? `${mudas.length === 1 ? 'Cell' : 'Cells'} ${mudas.map((n) => `"${n}"`).join(', ')} `
                  + `${mudas.length === 1 ? 'has' : 'have'} a chart but ${mudas.length === 1 ? 'is' : 'are'} folded to "code only", `
                  + 'so the figure cannot be captured. Open it first if you want it in the document.\n\n'
                : '')
                + 'Each cell contributes its text and its table or its figure.'
                + (borradores(doc.celdas) ? `\n\n${borradores(doc.celdas)} draft cell${borradores(doc.celdas) === 1 ? ' stays' : 's stay'} out of the document.` : ''),
        });
        if (!elegido?.value) return;

        setSacando('word');
        try {
            const { generateWordReport } = await import('../../utils/generateWordReport');
            await generateWordReport(
                celdasParaExportar(doc.celdas),
                resultados,
                elegido.value === 'sin',
                tituloDe(doc),
            );
        } catch (e) {
            toast.error(`Could not export: ${e?.message || e}`);
        } finally {
            setSacando(null);
        }
    }, [sacando, doc, claves, estados, resultados, dialog, toast]);

    /**
     * A un tablero de Report Flow.
     *
     * El texto se vuelve prosa y cada celda con grafico una diapositiva de
     * figura. **Que celdas tienen grafico se lee del estado, no de la pantalla**:
     * el puente anterior miraba el DOM, asi que una celda plegada o fuera de
     * vista no entraba y nadie sabia por que.
     */
    const aTablero = useCallback(async () => {
        if (sacando) return;
        const plan = planDeTablero(doc.celdas, claves, estados, resultados, tituloDe(doc));
        if (!plan.trozos.length) {
            toast.info(
                'A deck is made from the text cells and from the ones with a chart '
                + 'configured and run. Write something or build a figure first.',
            );
            return;
        }

        const fuera = borradores(doc.celdas);
        if (fuera) toast.info(`${fuera} draft cell${fuera === 1 ? ' stays' : 's stay'} out of the deck.`);

        setSacando('tablero');
        try {
            const diapositivas = [];
            let carpeta = false;
            for (const t of plan.trozos) {
                if (t.clase === 'prosa') {
                    diapositivas.push({ raw: buildSlideRaw({ layout: 'content', prose: t.texto }) });
                    continue;
                }
                if (!carpeta) {
                    await fetch(`${API_BASE}/api/folder`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ path: 'charts' }),
                    });
                    carpeta = true;
                }
                await fetch(`${API_BASE}/api/file`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: t.archivo, content: t.contenido }),
                });
                diapositivas.push({ raw: buildSlideRaw({ layout: 'chart-full', chartSrc: t.archivo }) });
            }
            const cabecera = `---\ntitle: ${plan.nombre}\ntheme: dark\naspect: "16:9"\n---`;
            onCreateNew?.('amoxdeck', serializeDeck(cabecera, diapositivas));
        } catch (e) {
            toast.error(`Could not convert: ${e?.message || e}`);
        } finally {
            setSacando(null);
        }
    }, [sacando, doc, claves, estados, resultados, toast, onCreateNew]);

    const ampliada = aPantalla ? doc.celdas.find((c) => c.id === aPantalla) : null;

    /**
     * Ctrl+Shift+Enter ejecuta todo (6.0.1, U8) desde cualquier sitio del
     * cuaderno. Dentro de un editor lo atiende el propio editor y el evento ya
     * llega con `defaultPrevented`.
     */
    const teclaDelCuaderno = (e) => {
        if (e.defaultPrevented || lectura) return;
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.shiftKey) {
            e.preventDefault();
            actualizar();
        }
    };

    if (ampliada) {
        // La barra derecha se queda: el índice y las vistas vivas siguen siendo
        // útiles mientras se trabaja una celda de cerca, y quitarla convertiría
        // la pantalla completa en un sitio del que hay que salir para orientarse.
        return (
            <div className="cdn">
                <PantallaCompleta
                    celda={ampliada}
                    analisis={analisis[ampliada.id]}
                    resultado={resultados[ampliada.id]}
                    estado={estados[claves[ampliada.id]]}
                    corriendo={corriendo === ampliada.id}
                    theme={theme}
                    editorSettings={editorSettings}
                    onCambiar={cambiarCeldaFija}
                    onEstado={cambiarEstado}
                    onEjecutar={ejecutarFija}
                    onCerrar={volver}
                    onCreateNew={onCreateNew}
                />
                <Barra
                    indice={indice}
                    vistas={vistas}
                    frescuras={frescuras}
                    usados={usados}
                    parametros={parametros}
                    onIrA={irA}
                    onRefrescar={refrescarVistas}
                    onParametro={cambiarParametro}
                />
            </div>
        );
    }

    /** El hueco entre dos celdas, que es donde se añade. */
    const hueco = (indice, fin = false) => (
        <div className={`cdn-hueco${fin ? ' cdn-hueco--fin' : ''}`} key={`h${indice}`}>
            <div className="cdn-hueco-btns">
                <button type="button" className="cdn-btn" onClick={() => anadir('sql', indice)}>
                    <LuPlus size={11} /> SQL
                </button>
                <button type="button" className="cdn-btn" onClick={() => anadir('texto', indice)}>
                    <LuFileText size={11} /> Text
                </button>
            </div>
        </div>
    );

    return (
        <div className="cdn" onKeyDown={teclaDelCuaderno}>
            <div className={`cdn-lista${lectura ? ' cdn-lista--lectura' : ''}`}>

                {/* ── la cabecera del documento ──────────────────────────────
                    Un cuaderno abierto dice primero cómo se llama y de qué va.
                    Las acciones del documento viven aquí y no al final de la
                    lista, donde flotaban a media página debajo de la última
                    celda. */}
                <div className="cdn-doc">
                    <div className="cdn-doc-txt">
                        {/* 6.0 (M1, F4): un `textarea` como la descripción, para que un
                            título largo pase a dos líneas en vez de cortarse («Ventas 20»). */}
                        <textarea
                            className="cdn-doc-titulo"
                            rows={1}
                            value={doc.meta?.titulo || ''}
                            readOnly={lectura}
                            placeholder={lectura ? '' : 'Untitled'}
                            autoFocus={recienCreado}
                            onChange={(e) => cambiarMeta('titulo', e.target.value.replace(/\s*[\r\n]+\s*/g, ' '))}
                            onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                            ref={(el) => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }}
                        />
                        {/* Un `textarea` y no un `input`: una descripción larga
                            en un input se corta a media palabra, y lo único que
                            tiene que hacer esta línea es decirse entera de un
                            vistazo. Los saltos se quitan porque la cabecera del
                            archivo es de una línea por clave. */}
                        <textarea
                            className="cdn-doc-desc"
                            rows={1}
                            value={doc.meta?.descripcion || ''}
                            readOnly={lectura}
                            placeholder={lectura ? '' : 'Add a description…'}
                            onChange={(e) => cambiarMeta('descripcion', e.target.value.replace(/\s*[\r\n]+\s*/g, ' '))}
                            ref={(el) => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }}
                        />
                    </div>
                    <div className="cdn-doc-acciones">
                        {/* Sustituye a «ejecutar todo» y a «ejecutar hacia
                            abajo», que suponían que el orden de la pantalla es
                            el de dependencia. Aquí el orden lo pone el grafo. */}
                        {/* Primero porque no es una acción, es en qué estás. */}
                        <button
                            type="button"
                            className={`cdn-btn${lectura ? ' cdn-btn--modo' : ''}`}
                            onClick={() => {
                                const siguiente = !lectura;
                                setLectura(siguiente);
                                lecturaRef.current = siguiente;
                                persistirEstado(estados);
                                // Salir de una celda a medio escribir: en lectura
                                // no hay dónde seguir escribiéndola.
                                if (siguiente) setEscribiendo(null);
                            }}
                            title={lectura
                                ? 'Back to editing: the SQL, the controls and the chart builder'
                                : 'Read it without the SQL: just the text and the figures'}
                        >
                            {lectura ? <LuPencil size={12} /> : <LuBookOpen size={12} />}
                            {lectura ? 'Edit' : 'Reading'}
                        </button>
                        <button
                            type="button"
                            className={`cdn-btn${pendientes.orden.length ? ' cdn-btn--pend' : ''}`}
                            onClick={actualizar}
                            disabled={!pendientes.orden.length}
                            title={pendientes.orden.length
                                ? 'Run what is not up to date, in dependency order'
                                : pendientes.apartadas.length
                                    ? 'All that is left writes to disk: that one runs by hand'
                                    : 'Everything is up to date'}
                        >
                            <LuRefreshCw size={12} />
                            Refresh
                            {pendientes.orden.length > 0 && <span className="cdn-n">{pendientes.orden.length}</span>}
                        </button>
                        <button type="button" className="cdn-btn" onClick={() => onSave?.()} title="Save (Ctrl+S)">
                            <LuSave size={12} /> Save
                        </button>
                        <div className="cdn-grupo">
                            <button
                                type="button"
                                className="cdn-btn"
                                onClick={aWord}
                                disabled={!!sacando}
                                title="A document that travels: it gets commented on, signed, attached"
                            >
                                {sacando === 'word' ? <LuLoaderCircle size={12} className="girando" /> : <LuFileType2 size={12} />}
                                Word
                            </button>
                            <button
                                type="button"
                                className="cdn-btn"
                                onClick={aTablero}
                                disabled={!!sacando}
                                title="Take the text and the figures to a Report Flow deck"
                            >
                                {sacando === 'tablero' ? <LuLoaderCircle size={12} className="girando" /> : <LuPresentation size={12} />}
                                Deck
                            </button>
                        </div>
                        {onToggleAi && (
                            <button type="button" className={`cdn-btn${showAiSidebar ? ' cdn-btn--activo' : ''}`} onClick={onToggleAi} title="Assist (Ctrl+L)" aria-pressed={!!showAiSidebar}>
                                <LuSparkles size={12} />
                                Assist
                            </button>
                        )}
                        {/* 6.0 (M4): the notebook tour is offered once; here it is always at hand. */}
                        <button type="button" className="cdn-btn cdn-btn--icono" onClick={() => openTour('notebooks')} title="How notebooks work (tour)" aria-label="How notebooks work">
                            <LuCircleHelp size={13} />
                        </button>
                    </div>
                </div>

                {/* 6.0.1 (U2, U10): lo que hace distinto a un cuaderno, dicho una vez,
                    mientras no se haya ejecutado nada. */}
                {!lectura && !Object.keys(ejecuciones).length && (
                    <p className="cdn-pista">
                        Each SQL cell leaves a view with its name, so the next cell can read <code>FROM paso_1</code>.
                        {' '}<kbd>Ctrl+Enter</kbd> runs a cell, <kbd>Shift+Enter</kbd> runs it and moves to the next.
                    </p>
                )}

                {doc.celdas.map((c, i) => (lectura && c.tipo === 'sql' && !String(c.contenido || '').trim()) ? null : (
                    <Fragment key={c.id}>
                        {i > 0 && !lectura && hueco(i)}
                        {/* E3: una celda nueva que propone el Assistant, en su sitio. */}
                        {!lectura && (nuevas.get(i) || []).map(tc => <CeldaFantasma key={tc.toolCallId} tc={tc} acciones={propuestas.acciones} />)}
                        {/* `data-cell-id` es lo que busca el exportador a Word
                            para capturar la figura de cada celda. Sin el, el
                            documento sale con las tablas y sin ninguna figura, y
                            sin ningun error. */}
                        <div
                            id={`cdn-${c.id}`}
                            data-cell-id={c.id}
                            className={`cdn-fila${seleccionada === c.id ? ' cdn-fila--sel' : ''}${c.borrador ? ' cdn-fila--borrador' : ''}`}
                            onFocusCapture={() => setSeleccionada(c.id)}
                            onMouseDown={() => setSeleccionada(c.id)}
                        >
                            {/* El hueco del canalón se queda aunque no haya
                                mandos: así entrar en lectura no desplaza el
                                documento hacia un lado. */}
                            {lectura ? <div /> : <Canalon
                                celda={c}
                                analisis={analisis[c.id]}
                                resultado={resultados[c.id]}
                                frescura={frescuras.get(c.id)}
                                estado={estados[claves[c.id]]}
                                corriendo={corriendo === c.id}
                                onEstado={cambiarEstado}
                                onEjecutar={ejecutarFija}
                                onCambiar={cambiarCeldaFija}
                                onSubir={subir}
                                onBajar={bajar}
                                onBorrar={borrar}
                                onAmpliar={ampliar}
                                onDuplicar={duplicarFija}
                                onConvertir={convertirFija}
                                onLimpiar={limpiar}
                                onAsistir={tabId ? asistirCelda : undefined}
                                resultadoArriba={c.tipo === 'texto' && i > 0 && doc.celdas[i - 1].tipo === 'sql' && !!resultados[doc.celdas[i - 1].id]?.data?.length}
                            />}
                            {c.tipo === 'texto' ? (
                                <CeldaTexto
                                    celda={c}
                                    estado={estados[claves[c.id]]}
                                    escribiendo={escribiendo === c.id}
                                    lectura={lectura}
                                    onCambiar={cambiarCeldaFija}
                                    onEscribir={setEscribiendo}
                                    onAsistir={tabId ? asistirCelda : undefined}
                                    resultadoArriba={i > 0 && doc.celdas[i - 1].tipo === 'sql' && !!resultados[doc.celdas[i - 1].id]?.data?.length}
                                />
                            ) : (
                                <Celda
                                    celda={c}
                                    analisis={analisis[c.id]}
                                    resultado={resultados[c.id]}
                                    viva={estanVivas.has(String(c.nombre || '').toLowerCase())}
                                    frescura={frescuras.get(c.id)}
                                    enCiclo={ciclos.includes(c.id)}
                                    precalentada={calientes.has(c.id)}
                                    lectura={lectura}
                                    estado={estados[claves[c.id]]}
                                    theme={theme}
                                    editorSettings={editorSettings}
                                    onCambiar={cambiarCeldaFija}
                                    onEstado={cambiarEstado}
                                    onEjecutar={ejecutarFija}
                                    onCreateNew={onCreateNew}
                                    onPromover={proyectoDbt && !lectura ? setPromoviendo : null}
                                    onAsistir={tabId ? asistirCelda : null}
                                    onSeguir={seguir}
                                    onInsertar={insertarDebajo}
                                    onTodo={actualizarFijo}
                                    onParametro={darParametros}
                                    focoPedido={foco.id === c.id ? foco.n : 0}
                                />
                            )}
                            {/* E3: el cambio que propone el Assistant para ESTA celda, debajo de ella. */}
                            {!lectura && (cambios.get(i) || []).map(tc => <RevisionDeCelda key={tc.toolCallId} tc={tc} acciones={propuestas.acciones} />)}
                            {promoviendo?.id === c.id && (
                                <PromoverAModelo sql={c.contenido || ''} origen={c.nombre || 'a notebook cell'} onOpenFile={onOpenFile} onCerrar={() => setPromoviendo(null)} />
                            )}
                        </div>
                    </Fragment>
                ))}

                {/* El último hueco se queda siempre visible: es el «añadir al
                    final», y sin él un cuaderno vacío no tendría por dónde
                    empezar. */}
                {!lectura && (nuevas.get(doc.celdas.length) || []).map(tc => <CeldaFantasma key={tc.toolCallId} tc={tc} acciones={propuestas.acciones} />)}
                {!lectura && hueco(doc.celdas.length, true)}
            </div>

            <Barra
                indice={indice}
                vistas={vistas}
                frescuras={frescuras}
                usados={usados}
                parametros={parametros}
                onIrA={irA}
                onRefrescar={refrescarVistas}
                onParametro={cambiarParametro}
            />
        </div>
    );
};

export default CuadernoEditor;
