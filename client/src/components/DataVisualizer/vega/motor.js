/**
 * El motor de la figura, sin React: registrar el formato de Story Flow, preparar
 * las filas y compilar un spec con el tema. Separado del componente para poder
 * probarlo en Node (scripts/probarGraficos.mjs). Pesa lo que pesa Vega: el
 * componente lo carga la primera vez que dibuja.
 */
import * as vega from 'vega';
import { compile } from 'vega-lite';
import { formatNumber } from '../utils/numberFormat';
import { esVegaCompleto } from './figura';
import { FORMATO_AMOX } from './deStoryFlow';
import { unirConfig } from './tema';

// El formato de número de Story Flow, disponible para cualquier spec como
// `formatType: "amoxNumero"` con `format: "<tipo>|<decimales>"`.
vega.expressionFunction(FORMATO_AMOX, (valor, formato) => {
    const [tipo, decimales] = String(formato ?? 'compact|-1').split('|');
    const n = Number(valor);
    return isNaN(n) ? String(valor ?? '') : formatNumber(n, tipo || 'compact', Number(decimales ?? -1));
});

/** Cuánto ocupa un valor del eje ya escrito, en letras. Una fecha, lo que diga su formato. */
const letrasDe = (v, formato) => (formato ? String(formato).replace(/%Y/g, '0000').replace(/%b/g, 'Mmm').replace(/%[a-zA-Z]/g, '00') : String(v ?? '')).length;
// El ángulo automático de las categorías: horizontales si la más larga cabe en su hueco; si no, en vertical.
vega.expressionFunction('amoxAngulo', (dominio, ancho, letra, limite, formato) => {
    if (!dominio?.length) return 0;
    const larga = Math.max(...dominio.map(v => letrasDe(v, formato))) * letra * 0.58;
    return Math.min(larga, limite) + letra * 0.6 <= ancho / dominio.length ? 0 : 270;
});

export { prepararFilas, resolverVariables } from './filas';

// Para quien carga el motor bajo demanda (FiguraVega): el mismo Vega con el formato registrado.
export { vega };

const MARCAS = ['arc', 'area', 'bar', 'boxplot', 'circle', 'errorband', 'errorbar', 'geoshape', 'image', 'line', 'point', 'rect', 'rule', 'square', 'text', 'tick', 'trail'];

/** Vega-Lite responde a una marca desconocida con un error interno ilegible; esto lo dice claro. */
function revisarMarcas(s) {
    if (!s || typeof s !== 'object') return;
    const t = typeof s.mark === 'string' ? s.mark : s.mark?.type;
    if (s.mark && !MARCAS.includes(t)) throw new Error(`Unknown mark type "${t}". Use one of: ${MARCAS.join(', ')}.`);
    for (const k of ['layer', 'hconcat', 'vconcat', 'concat']) (s[k] || []).forEach(revisarMarcas);
    if (s.spec) revisarMarcas(s.spec);
}

/**
 * Las categorías del eje X de Story Flow (sus capas, `amox_*`; el código ajeno se deja como está):
 * sin ángulo puesto, el automático; en horizontal a propósito, se quitan las que se encimarían.
 */
function acomodarEtiquetas(s, letra) {
    const categorias = (Array.isArray(s.layer) ? s.layer : []).filter(c => String(c?.name || '').startsWith('amox_') && ['nominal', 'ordinal'].includes(c.encoding?.x?.type) && c.encoding.x.axis !== null);
    if (!categorias.length) return s;
    const eje = (c) => c.encoding.x.axis || {};
    // Todas comparten el eje: se pone en una sola, o Vega-Lite avisa de que no coinciden.
    const conAngulo = categorias.find(c => eje(c).labelAngle !== undefined);
    const una = conAngulo || categorias.find(c => eje(c).format) || categorias[0];
    const a = eje(una);
    if (conAngulo && (Number(a.labelAngle) !== 0 || a.labelOverlap !== undefined)) return s;
    const angulo = `amoxAngulo(domain('x'), width, ${letra}, ${Number(a.labelLimit) || 180}, ${JSON.stringify(una.encoding.x.timeUnit ? a.format ?? '' : '')})`;
    // Con un ángulo que es una expresión, Vega-Lite no centra las horizontales bajo su marca.
    const pone = conAngulo ? { labelOverlap: true }
        : { labelAngle: { expr: angulo }, labelAlign: { expr: `${angulo} ? 'right' : 'center'` }, labelBaseline: { expr: `${angulo} ? 'middle' : 'top'` } };
    return { ...s, layer: s.layer.map(c => (c === una ? { ...c, encoding: { ...c.encoding, x: { ...c.encoding.x, axis: { ...a, ...pone } } } } : c)) };
}

const tieneComposicion = (s) => !!(s.hconcat || s.vconcat || s.concat || s.facet || s.repeat);

/** Spec + tema + tamaño → spec de Vega listo para `parse`. */
export function compilarFigura(spec, { tema, ancho, alto, avisos = [] }) {
    if (esVegaCompleto(spec)) {
        const { title, config, ...resto } = spec;
        return {
            ...resto,
            ...(resto.width == null ? { width: ancho } : {}),
            ...(resto.height == null ? { height: alto } : {}),
            autosize: resto.autosize || { type: 'fit', contains: 'padding' },
            config: unirConfig(tema, config),
        };
    }
    revisarMarcas(spec);
    const { title, config, ...resto } = spec;
    const llena = !tieneComposicion(resto);
    const s = {
        // En pequeños múltiplos el ancho es de cada panel y no se sabe aquí: se quedan como estaban.
        ...(llena ? acomodarEtiquetas(resto, tema?.axis?.labelFontSize || 11) : resto),
        ...(llena && resto.width == null ? { width: ancho } : {}),
        ...(llena && resto.height == null ? { height: alto } : {}),
        ...(llena && !resto.autosize ? { autosize: { type: 'fit', contains: 'padding' } } : {}),
    };
    const logger = {
        level() { return this; },
        warn: (...a) => avisos.push(a.join(' ')),
        info() { }, debug() { },
        error: (...a) => avisos.push(a.join(' ')),
    };
    return compile(s, { config: unirConfig(tema, config), logger }).spec;
}
