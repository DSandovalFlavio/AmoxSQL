// ─── Color Palettes ─────────────────────────────────────────
export const COLOR_PALETTES = {
    // AmoxSQL signature palette. 6.0 (D3): the first series is the brand accent
    // (the default cyan, oklch(0.73 0.155 195)), fixed here so an exported figure
    // doesn't depend on the theme; the violet moves to third.
    default: ['#00c4c6', '#f87171', '#9b87f5', '#fbbf24', '#34d399', '#f472b6', '#60a5fa', '#fb923c'],
    // Modern data-viz palettes
    vivid: [
        '#3366CC', '#DC3912', '#FF9900', '#109618', '#990099', '#3B3EAC', '#0099C6',
        '#DD4477', '#66AA00', '#B82E2E', '#316395', '#994499', '#22AA99', '#AAAA11',
        '#6633CC', '#E67300', '#8B0707', '#329262', '#5574A6'
    ],
    // Qualitative
    set1: ['#e41a1c', '#377eb8', '#4daf4a', '#984ea3', '#ff7f00', '#ffff33', '#a65628', '#f781bf'],
    set2: ['#66c2a5', '#fc8d62', '#8da0cb', '#e78ac3', '#a6d854', '#ffd92f', '#e5c494', '#b3b3b3'],
    pastel: ['#b3e2cd', '#fdcdac', '#cbd5e8', '#f4cae4', '#e6f5c9', '#fff2ae', '#f1e2cc', '#cccccc'],
    dark2: ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e', '#e6ab02', '#a6761d', '#666666'],
    // Sequential
    blues: ['#084594', '#2171b5', '#4292c6', '#6baed6', '#9ecae1', '#c6dbef', '#deebf7', '#f7fbff'],
    greens: ['#005a32', '#238b45', '#41ab5d', '#74c476', '#a1d99b', '#c7e9c0', '#e5f5e0', '#f7fcf5'],
    reds: ['#99000d', '#cb181d', '#ef3b2c', '#fb6a4a', '#fc9272', '#fcbba1', '#fee0d2', '#fff5f0'],
    purples: ['#3f007d', '#54278f', '#6a51a3', '#807dba', '#9e9ac8', '#bcbddc', '#dadaeb', '#f2f0f7'],
    ylorbr: ['#8c2d04', '#cc4c02', '#ec7014', '#fe9929', '#fec44f', '#fee391', '#fff7bc', '#ffffe5'],
    // Diverging
    spectral: ['#d53e4f', '#f46d43', '#fdae61', '#fee08b', '#e6f598', '#abdda4', '#66c2a5', '#3288bd'],
    rdylbu: ['#d73027', '#f46d43', '#fdae61', '#fee090', '#e0f3f8', '#abd9e9', '#74add1', '#4575b4'],
    rdylgn: ['#d73027', '#f46d43', '#fdae61', '#fee08b', '#d9ef8b', '#a6d96a', '#66bd63', '#1a9850'],
    piyg: ['#c51b7d', '#e9a3c9', '#fde0ef', '#e6f5d0', '#a1d76a', '#4d9221'],
    // Brand-friendly
    ocean: ['#0077b6', '#00b4d8', '#48cae4', '#90e0ef', '#ade8f4', '#caf0f8'],
    sunset: ['#ff6b6b', '#ee5a24', '#f0932b', '#f9ca24', '#6ab04c', '#22a6b3'],
    corporate: ['#2c3e50', '#34495e', '#7f8c8d', '#95a5a6', '#bdc3c7', '#ecf0f1'],
    neon: ['#ff00ff', '#00ffff', '#ff6600', '#00ff00', '#ff3366', '#6633ff'],
    // Sterling — editorial palette system from Sterling (MIT) © La Matemaga
    // https://github.com/LaMatemaga/sterling
    // Eight named categoricals (Violet, Teal, Orchid, Amber, Blue, Coral, Moss,
    // Payne), calibrated per surface: `sterling` for light chart backgrounds,
    // `sterlingDark` for dark ones. Ramps preserve Sterling's semantics: the
    // diverging scale reads violet=positive <-> teal=negative.
    sterling: ['#9A79E7', '#25A08D', '#D45AC7', '#E4A43A', '#5A83D7', '#E87864', '#96AB51', '#536B78'],
    sterlingDark: ['#B69AF2', '#5EC9AE', '#E88BDD', '#F2C46D', '#86A8E8', '#F29A88', '#B7C974', '#B7C8D1'],
    sterlingSequential: ['#4D357A', '#563C87', '#684AA1', '#7B59BC', '#8E68D8', '#9A79E7', '#A889ED', '#B69AF2', '#D5C3F6', '#F1ECFA'],
    sterlingDiverging: ['#4D357A', '#7B59BC', '#9A79E7', '#B69AF2', '#F1ECFA', '#F6F3FB', '#E4F4EF', '#5EC9AE', '#25A08D', '#1E796C', '#164D47'],
    sterlingHeat: ['#4D357A', '#684AA1', '#4666AF', '#4F73C6', '#218C7C', '#4E9670', '#879347', '#B0953A', '#D39A32', '#E4B85C', '#F5DEA0'],
};

// ─── Legend text twins ──────────────────────────────────────
// Sterling's key legibility idea (MIT © La Matemaga): a mark color and the TEXT
// that labels it are not the same color. Each categorical has a hue-matched twin
// — darkened for light surfaces, lightened for dark ones — so legend labels read
// as TEXT (>= 4.5:1 against the chart surface), not as a mark tone tuned for area.
//
// The `sterling`/`sterlingDark` twins are La Matemaga's own hand-designed legend
// values. The rest were generated once (scripts/gen_twins — OKLCH lightness walk
// keeping hue, chroma nudged so darkened tones don't go muddy) targeting 4.5:1
// against a light paper (#f6f3fb) and a dark chart bg (#101319), then reviewed.
//
// Only legend TEXT color is affected — mark colors and saved .amoxvis charts are
// untouched. Palettes without an entry fall back to the default text color.
export const LEGEND_PAIRS = {
    sterling: {
        light: ['#6945B8', '#147568', '#A43A99', '#855700', '#365DA5', '#A94230', '#5D6F19', '#445762'],
        dark:  ['#C7B3F7', '#78D8C1', '#F0A0E7', '#F5CB7C', '#9BB9EF', '#F6AA9A', '#C5D486', '#C6D5DC'],
    },
    sterlingDark: {
        light: ['#6945B8', '#147568', '#A43A99', '#855700', '#365DA5', '#A94230', '#5D6F19', '#445762'],
        dark:  ['#C7B3F7', '#78D8C1', '#F0A0E7', '#F5CB7C', '#9BB9EF', '#F6AA9A', '#C5D486', '#C6D5DC'],
    },
    default: {
        light: ['#755ad2', '#cd3741', '#1c70cb', '#9e5e00', '#007e45', '#c53488', '#7a56cf', '#bc4c00'],
        dark:  ['#9c83ff', '#ff686b', '#56a4ff', '#ffbd00', '#00d695', '#fc69b8', '#a887ff', '#ff8d1d'],
    },
    vivid: {
        light: ['#2a63d7', '#dd1300', '#b84b00', '#008200', '#9f00a0', '#3a38b7', '#0075a6', '#d41d67', '#347f00', '#c01c24', '#29639b', '#9e3c9e', '#007c6b', '#767300', '#6824d9', '#c44500', '#920000', '#007e4a', '#4e70a8'],
        dark:  ['#3f7af0', '#f33500', '#ff9400', '#009800', '#d036cf', '#6772f5', '#009acd', '#e63475', '#5fac00', '#e24441', '#4983be', '#b957b9', '#00ac9a', '#abaa00', '#905cff', '#ee6c00', '#dd4f42', '#1d945e', '#5b7eb7'],
    },
    set1: {
        light: ['#e10000', '#1b73b4', '#008000', '#9c48a9', '#c83a00', '#776f00', '#ac5218', '#bb3c85'],
        dark:  ['#fc0011', '#2e82c3', '#3eb13c', '#b35ec0', '#ff7700', '#faf900', '#c0642f', '#fe7ac1'],
    },
    set2: {
        light: ['#007d60', '#bd4608', '#5a6d9a', '#ac4a8a', '#4a7a00', '#906500', '#896733', '#6e6e6e'],
        dark:  ['#59c4a4', '#ff8756', '#8ba0d0', '#ed85c6', '#a2da3d', '#ffd800', '#e8c38d', '#b3b3b3'],
    },
    pastel: {
        light: ['#487a66', '#936442', '#646e80', '#8b627c', '#677549', '#7c6e1f', '#7d6e58', '#707070'],
        dark:  ['#aee3cc', '#ffcba6', '#cad5ea', '#f7c8e5', '#e5f6c4', '#fff0a3', '#f3e2c9', '#cccccc'],
    },
    dark2: {
        light: ['#007f56', '#c83e00', '#6e67b2', '#d60075', '#387f00', '#9d5e00', '#976200', '#666666'],
        dark:  ['#00a075', '#e15700', '#7c75c1', '#f5008e', '#60a800', '#eca900', '#aa7400', '#7e7e7e'],
    },
    blues: {
        light: ['#00439d', '#0571bd', '#0075ae', '#2677a2', '#46758d', '#5a7083', '#63707b', '#6c7074'],
        dark:  ['#3c7edd', '#2683d1', '#3392cd', '#62afdc', '#99cbe5', '#c4dbf2', '#ddebf9', '#ebeff3'],
    },
    greens: {
        light: ['#005c2f', '#008233', '#008029', '#1c7e28', '#417c3c', '#53754d', '#62725d', '#6c716a'],
        dark:  ['#378d5d', '#089141', '#2dad55', '#6bc66e', '#9cdb95', '#c4eabc', '#e3f5dd', '#ebf0e9'],
    },
    reds: {
        light: ['#a00000', '#d40003', '#de0000', '#d42f00', '#b84926', '#9e5d42', '#85685b', '#776e69'],
        dark:  ['#e54640', '#f3292b', '#f92014', '#ff603b', '#ff8d69', '#ffb99b', '#ffdfcf', '#f7ece6'],
    },
    purples: {
        light: ['#410086', '#561e97', '#6b4eaa', '#6b66a9', '#706a9b', '#6c6c8c', '#6e6e7f', '#6f6d74'],
        dark:  ['#9365ea', '#9365df', '#8a6ece', '#807cc0', '#9e99cd', '#bcbddf', '#dadaed', '#efedf5'],
    },
    ylorbr: {
        light: ['#922400', '#cc3900', '#ca4000', '#bb4f00', '#9d6000', '#866a00', '#786f30', '#707056'],
        dark:  ['#cf5e37', '#e14e00', '#f56800', '#ff9400', '#ffc231', '#ffe385', '#faf1af', '#f1f1d4'],
    },
    spectral: {
        light: ['#d52242', '#cd3600', '#aa5900', '#8a6b00', '#697400', '#487c42', '#007d60', '#0076b1'],
        dark:  ['#eb3c53', '#fd6432', '#ffab51', '#ffdf7e', '#e6f68c', '#a6df9f', '#59c4a4', '#1e88c4'],
    },
    rdylbu: {
        light: ['#dc060c', '#cd3600', '#aa5900', '#8a6b00', '#5d7075', '#447585', '#35769c', '#3a71b8'],
        dark:  ['#f23027', '#fd6432', '#ffab51', '#ffdf84', '#def3f9', '#a6daec', '#6daed6', '#497fc7'],
    },
    rdylgn: {
        light: ['#dc060c', '#cd3600', '#aa5900', '#8a6b00', '#647600', '#497b00', '#077f11', '#008030'],
        dark:  ['#f23027', '#fd6432', '#ffab51', '#ffdf7e', '#d8f07e', '#a2db5b', '#5bbf59', '#009a49'],
    },
    piyg: {
        light: ['#cd007e', '#9f5780', '#846877', '#677550', '#477d00', '#2e7e00'],
        dark:  ['#e72594', '#eea0cb', '#ffdff0', '#e5f6cc', '#9dd95b', '#459400'],
    },
    ocean: {
        light: ['#0073ba', '#0079a0', '#007994', '#0c7b8b', '#367884', '#4d757d'],
        dark:  ['#0086ce', '#00b6de', '#26cce9', '#86e2f3', '#a6e9f7', '#c6f1fa'],
    },
    sunset: {
        light: ['#d42b39', '#d42700', '#b65200', '#956200', '#2e7e00', '#007b8a'],
        dark:  ['#ff6064', '#f74e00', '#f78f00', '#fec900', '#63b23e', '#00a8b7'],
    },
    corporate: {
        light: ['#2a3e52', '#314961', '#627071', '#627374', '#696f73', '#696d6e'],
        dark:  ['#6b8299', '#66809a', '#7e8c8d', '#93a5a7', '#bcc3c8', '#ebeff0'],
    },
    neon: {
        light: ['#c200c7', '#007d80', '#d92400', '#008100', '#dc003e', '#6814ff'],
        dark:  ['#ff00ff', '#00ffff', '#ff5a00', '#00ff00', '#ff0060', '#8c5fff'],
    },
};

// ─── Palette purpose guidance ────────────────────────────────
// Sterling's usage contract, as a picker hint: pick by the reading task, not by
// looks. Categorical for distinct groups, sequential for ordered magnitude,
// diverging around a meaningful midpoint.
export const PALETTE_PURPOSE = {
    Modern: 'Categorical — distinct groups with no order.',
    Qualitative: 'Categorical — distinct groups (ColorBrewer).',
    Sequential: 'Ordered magnitude — low to high on one scale.',
    Diverging: 'Around a meaningful midpoint (e.g. above/below zero).',
    Brand: 'Categorical, brand-leaning accents.',
};

// ─── Chart Type Registry ─────────────────────────────────────
// Each type has: key, label, category, icon (SVG path or emoji), supports (features list)
// Grouped by narrative INTENT (what the chart is meant to communicate),
// not by geometry. Order within each intent goes simple → complex.
export const CHART_TYPES = [
    // Compare — magnitudes side by side
    { key: 'bar', label: 'Column', category: 'compare', description: 'Vertical bars' },
    { key: 'bar-horizontal', label: 'Bar', category: 'compare', description: 'Horizontal bars' },
    // Trend — change over a continuum
    { key: 'line', label: 'Line', category: 'trend', description: 'Line series' },
    { key: 'area', label: 'Stacked area', category: 'trend', description: 'Filled area stacked' },
    { key: 'combo', label: 'Combo', category: 'trend', description: 'Bar + Line combined' },
    { key: 'bump', label: 'Bump', category: 'trend', description: 'How the ranking of each category changes over time' },
    // Composition — parts of a whole
    { key: 'bar-stacked', label: 'Stacked column', category: 'composition', description: 'Stacked vertically' },
    { key: 'bar-100', label: '100% stacked', category: 'composition', description: 'Proportional stacked' },
    { key: 'bar-horizontal-stacked', label: 'Stacked bar', category: 'composition', description: 'Horizontal stacked' },
    { key: 'bar-horizontal-100', label: '100% stacked bar', category: 'composition', description: 'Horizontal proportional' },
    { key: 'donut', label: 'Donut', category: 'composition', description: 'Donut ring chart' },
    { key: 'pie', label: 'Pie', category: 'composition', description: 'Full pie chart' },
    { key: 'treemap', label: 'Treemap', category: 'composition', description: 'Hierarchical rectangles' },
    // Relationship — how variables relate
    { key: 'scatter', label: 'Scatter', category: 'relation', description: 'XY scatter plot' },
    { key: 'bubble', label: 'Bubble', category: 'relation', description: 'Scatter with size' },
    { key: 'heatmap', label: 'Heatmap', category: 'relation', description: 'Color intensity matrix' },
    { key: 'lollipop', label: 'Lollipop', category: 'compare', description: 'A ranking with less ink than bars' },
    { key: 'dumbbell', label: 'Dumbbell', category: 'compare', description: 'Two values per category, joined (before / after, plan / actual)' },
    { key: 'errorbar', label: 'Bars + interval', category: 'compare', description: 'Bars with a low–high interval (confidence, range)' },
    { key: 'slope', label: 'Slope', category: 'compare', description: 'From one moment to another, one line per category' },
    // Distribution — how values spread
    { key: 'histogram', label: 'Histogram', category: 'distribution', description: 'How many rows fall in each range of a number' },
    { key: 'boxplot', label: 'Box plot', category: 'distribution', description: 'Median, quartiles and outliers per category' },
    { key: 'density', label: 'Density', category: 'distribution', description: 'The smooth shape of a distribution, one curve per group' },
    { key: 'strip', label: 'Strip plot', category: 'distribution', description: 'Every row as a tick in its category' },
    // Flow — stages / pipeline
    { key: 'funnel', label: 'Funnel', category: 'flow', description: 'Funnel / pipeline' },
    { key: 'waterfall', label: 'Waterfall', category: 'flow', description: 'Cumulative bridge' },
];

/**
 * ¿Este tipo de gráfico tiene ejes cartesianos?
 *
 * Se usa para no ofrecer controles que no hacen nada. Antes cada panel decidía
 * por su cuenta con `!isDonut`, así que la tarta, el treemap, el embudo y el
 * mapa de calor — que tampoco tienen ejes — seguían enseñando rejilla, escala
 * logarítmica y títulos de eje. Opciones presentes que no aplican son peor que
 * opciones ausentes: se tocan, no pasa nada, y uno cree que algo está roto.
 */
const SIN_EJES = new Set(['donut', 'pie', 'treemap', 'funnel', 'heatmap']);
export const tieneEjes = (chartType) => !SIN_EJES.has(chartType);

export const CHART_CATEGORIES = [
    { key: 'compare', label: 'Compare' },
    { key: 'trend', label: 'Trend' },
    { key: 'composition', label: 'Composition' },
    { key: 'distribution', label: 'Distribution' },
    { key: 'relation', label: 'Relationship' },
    { key: 'flow', label: 'Flow' },
];

// ─── Export Presets ───────────────────────────────────────────
/* ─── Modos de composición de la tarjeta ───────────────────────
   La misma figura repartida de tres maneras según la forma del hueco. Es lo que
   permite que algo pensado para un panel vertical funcione en una diapositiva
   apaisada sin que el lienzo se quede sin alto. */
export const LAYOUT_MODES = [
    { value: 'stacked', label: 'Stacked', desc: 'Everything in one column. The normal mode.' },
    { value: 'side',    label: 'Side by side', desc: 'Text on one side and chart on the other. For very wide slots.' },
    { value: 'auto',    label: 'Automatic', desc: 'Changes with the shape of the slot. It rearranges itself on resize.' },
];
/* 'split-header' ya no está en la lista: era "el KPI a la derecha del título", y
   eso ahora es una opción del propio KPI (headline.position). El valor se sigue
   aceptando para no romper los .amoxvis guardados con él. */

/**
 * Con 'auto', el modo sale de la proporción del hueco. Es la ÚNICA fuente: al
 * exportar, la tarjeta se re-maqueta a la proporción de destino y esta función
 * elige sola, así que los presets no necesitan declarar su maqueta (y un campo
 * que nadie lee es peor que no tenerlo).
 *
 * Dónde caen los formatos con estos cortes:
 *   16:9 (1.78) y banner (1.91) → lateral
 *   4:3 (1.33), 1:1 y 9:16      → apilado
 *   panel del IDE, típicamente 1.4–1.7 → cabecera partida
 *
 * Un modo elegido a mano siempre gana, también al exportar.
 */
export const resolveLayout = (mode, width, height) => {
    if (mode && mode !== 'auto') return mode;
    if (!width || !height) return 'stacked';
    const r = width / height;
    if (r >= 1.75) return 'side';
    if (r >= 1.40) return 'split-header';
    return 'stacked';
};

/* Antes la exportación capturaba la pantalla tal cual y la encajaba en el lienzo
   de destino preservando proporción: o sea, con bandas. Un 9:16 salía apaisado
   con dos franjas de fondo. Ahora la figura se re-maqueta a la proporción de
   destino antes de capturarla, y resolveLayout() elige el reparto solo — por eso
   aquí solo hacen falta las medidas. */
/* El lienzo de trabajo: la PROPORCIÓN a la que se dibuja la figura en el editor.
   Antes la tarjeta se estiraba para llenar el hueco, así que la misma figura
   salía distinta según si el explorador de archivos estaba abierto o cerrado, y
   lo exportado no era lo que se veía. Ahora la tarjeta tiene su forma y lo que
   sobra, sobra: lo que ves es lo que se descarga. */
export const CANVAS_SIZES = [
    { label: '4:3',    w: 4,    h: 3   },
    { label: '16:9',   w: 16,   h: 9   },
    { label: '1:1',    w: 1,    h: 1   },
    { label: '9:16',   w: 9,    h: 16  },
    { label: 'Banner', w: 1200, h: 628 },
    { label: 'Free',   w: 0,    h: 0   },   // como antes: ocupa todo el hueco
];

export const EXPORT_PRESETS = [
    { label: 'PowerPoint 16:9', width: 1920, height: 1080 },
    { label: 'PowerPoint 4:3', width: 1440, height: 1080 },
    { label: 'Square (1:1)', width: 1080, height: 1080 },
    { label: 'Phone story (9:16)', width: 1080, height: 1920 },
    { label: 'Wide banner', width: 1200, height: 628 },
];

// ─── Font Options ────────────────────────────────────────────
// Curated for data-viz storytelling: high legibility at small sizes, clear
// numerals, and a range of voices (neutral / humanist / technical / editorial).
// All families below are loaded via the Google Fonts link in index.html.
export const FONT_OPTIONS = [
    { value: 'system', label: 'System default', family: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
    { value: 'inter', label: 'Inter — clean & neutral', family: '"Inter", sans-serif' },
    { value: 'lato', label: 'Lato — warm & humanist', family: '"Lato", sans-serif' },
    { value: 'ibm-plex', label: 'IBM Plex Sans — technical', family: '"IBM Plex Sans", sans-serif' },
    { value: 'manrope', label: 'Manrope — modern dashboard', family: '"Manrope", sans-serif' },
    { value: 'space-grotesk', label: 'Space Grotesk — bold headlines', family: '"Space Grotesk", sans-serif' },
    { value: 'lora', label: 'Lora — editorial serif', family: '"Lora", Georgia, serif' },
    { value: 'jetbrains', label: 'JetBrains Mono — numeric', family: '"JetBrains Mono", monospace' },
];

// ─── Background Tonal Options ────────────────────────────────
export const BACKGROUND_TONES = [
    { value: 'default', label: 'Default (IDE)' },
    { value: 'darker', label: 'Darker' },
    { value: 'lighter', label: 'Lighter' },
    { value: 'warm', label: 'Warm tint' },
    { value: 'cool', label: 'Cool tint' },
    { value: 'custom', label: 'Custom color' },
];

// ─── Number Format Options ───────────────────────────────────
export const NUMBER_FORMAT_OPTIONS = [
    { value: 'compact', label: 'Auto (compact — 1.2k)' },
    { value: 'standard', label: 'Standard (1,234.56)' },
    { value: 'currency', label: 'Currency ($1,234)' },
    { value: 'thousands', label: 'Thousands (1.2k)' },
    { value: 'millions', label: 'Millions (1.2M)' },
    { value: 'billions', label: 'Billions (1.2B)' },
    { value: 'percent', label: 'Percentage (45.2%)' },
    { value: 'raw', label: 'Raw (1234.56)' },
];

// ─── Default Chart Config ────────────────────────────────────
export const DEFAULT_CONFIG = {
    /* Quién define la figura (Dec-76, plan_graficos_vega_lite.md): 'interfaz' —
       los paneles, que generan el spec de Vega-Lite— o 'codigo' —el spec que el
       usuario escribió, en `spec`—. En modo interfaz `spec` no se guarda en el
       estado: se vuelve a generar desde los paneles. */
    modo: 'interfaz',
    spec: null,

    // Core
    chartType: 'bar',
    xAxisKey: '',
    yAxisKeys: [],
    rightYAxisKey: '',
    splitByKey: '',
    bubbleSizeKey: '',

    // Data processing
    dateAggregation: 'none',
    sortMode: 'x-asc',
    limit: 50,

    // Labels & Tooltips
    showLabels: false,
    dataLabelPosition: 'top',
    dataLabelSize: 11,
    tooltipShowPercent: false,
    tooltipMode: 'standard', // 'standard' | 'rich'

    /* ═══ LA TARJETA, DE FÁBRICA ═══
       Los valores de abajo hacen que un gráfico RECIÉN CREADO salga ya con la
       cara del contrato (docs/dev/sistema_graficos.html) sin tocar un panel:
       tarjeta con filete y esquinas redondeadas, título con su punto, cifra,
       leyenda tejida, rejilla punteada sin ejes, y el pie con la firma.

       Cambiar estos valores NO toca los .amoxvis que ya existen: al guardar se
       escribe el estado completo, así que un archivo guardado trae todas sus
       claves y gana sobre el defecto. Solo cambia lo que nazca a partir de ahora.

       Y sigue siendo todo ajustable: es un punto de partida, no una jaula. */

    // Colors & Theme
    colorTheme: 'default',
    // La paleta de la marca del workspace (5.9, B5): viaja dentro del archivo,
    // así la figura se ve igual fuera de ese workspace. Se usa con colorTheme 'brand'.
    brandColors: null,
    backgroundTone: 'default',
    customBgColor: '',
    borderStyle: 'subtle',   // filete de 1 px: la tarjeta se lee como objeto
    borderColor: '',
    fontFamily: 'manrope',   // la fuente de la aplicación, para que hablen igual
    textScale: 1,

    // Fill & card styling
    fillStyle: 'gradient', // 'gradient' | 'solid' (area/line fill)
    /* radius 12 y no 8: la figura se lee como algo exportable, no como un panel
       más del IDE. La sombra es lo que la despega del fondo. */
    cardStyle: { shadow: true, radius: 12, gradient: false, gradientFrom: '#1e1f29', gradientTo: '#0f1015' },

    // Number format
    numberFormat: 'compact',
    decimalPlaces: -1, // -1 = auto

    // Grid & Axes
    gridMode: 'horizontal',
    /* Sin lineas de eje: con la rejilla horizontal puesta, el eje solo anade
       dos lados de una caja que no hace falta. Las etiquetas flotan. */
    showAxisLines: false,
    axisLabelOpacity: 0.8, // "Label Intensity" — ticks + axis titles + legend, over --text-primary (mode-aware). 0.2–1
    axisLabelSize: 11,     // axis tick label font size (px)
    axisLabelGap: 5,       // gap between tick labels and the axis (tickMargin)
    axisLabelMaxChars: 0,  // 0 = auto truncation; >0 = truncate long labels to N chars
    yLogScale: false,
    yAxisDomain: ['auto', 'auto'],
    rightYAxisDomain: ['auto', 'auto'],
    /* Sin títulos de eje. En una serie de fechas, «mes» debajo de las fechas no
       añade nada, y casi siempre la unidad se deduce del título o de las propias
       etiquetas. Donde SÍ hacen falta — dispersión y burbujas, con dos variables
       que no se deducen solas — se encienden a mano. */
    showXAxisTitle: false,
    showYAxisTitle: false,
    customAxisTitles: { x: '', y: '' },
    xAxisLabelAngle: 0,                        // 0 automático (horizontal si caben) | 'horizontal' | 45 | 90

    // Line specific
    lineType: 'monotone',
    lineAreaFill: true,   // el degradado bajo la línea, discreto
    /* Los puntos vuelven por defecto: con el umbral de MAX_PUNTOS en el
       renderizador ya no ensucian las series largas, y en las cortas son lo que
       deja ver donde cae cada dato. */
    showDots: true,
    isCumulative: false,

    // Bar specific
    barStackMode: 'none',
    barRadius: 3,
    barColorMode: 'series',

    // Donut specific
    donutThickness: 60,
    donutLabelContent: 'name_percent',
    donutLabelPosition: 'outside',
    donutGroupingThreshold: 0,
    /* El total, en el centro del anillo. Es el sitio donde la cifra no compite
       con nada y donde el hueco del donut deja de ser un agujero. Con esto, la
       cifra de la cabecera se omite en donut: repetirla arriba sobra. */
    donutCenterKpi: 'total',

    // Scatter specific
    scatterQuadrants: false,

    // Distribución e intervalos (5.17)
    binCount: 20,              // histograma: cuántos cubos como máximo
    histogramStats: [],        // histograma: ['mean', 'median'] dibuja esas reglas
    errorLowKey: '',           // barras con intervalo: columna del mínimo…
    errorHighKey: '',          // …y del máximo
    orientation: 'horizontal', // caja, franjas, intervalo, piruleta, mancuerna: categorías a la izquierda

    // Lo que Vega-Lite abre a los paneles (Dec-78)
    facetKey: '',          // pequeños múltiplos: una figura por cada valor de esta columna
    facetColumns: 3,
    tooltipFields: [],     // columnas extra en el tooltip
    interactiveLegend: false, // clic en la leyenda resalta una serie
    zoomMode: 'auto',      // auto | on | off
    zeroBaseline: 'auto',  // auto | on | off: el eje de valores empieza en cero
    yScaleType: 'linear',  // linear | log | sqrt (yLogScale se lee como 'log')
    endLabels: false,      // el nombre de cada serie al final de su línea
    bandLowKey: '',        // banda de un intervalo bajo la línea…
    bandHighKey: '',       // …mínimo y máximo
    extras: null,          // lo escrito en código que los paneles no muestran (vega/codigo.js)

    // Combo specific
    comboLineKeys: [],

    // Highlight
    // type: none | max | min | exact | below | above (umbral en `value`) | range (de `value` a `value2` en X)
    highlightConfig: { type: 'none', value: '', value2: '', color: '#ff0000' },

    // Series colors/styles
    seriesConfig: {},

    /* Leyenda TEJIDA, no en caja aparte: va en la línea del subtítulo, con los
       colores gemelos de texto para que se lea como texto y no como mancha. */
    legendPosition: 'inline',

    // Storytelling
    chartTitle: '',
    chartSubtitle: '',
    chartFootnote: '',
    takeaway: '',
    textAlign: 'left',

    // Editorial figure shell (Sterling idea, MIT © La Matemaga): a dedicated
    // source line, a portable signature, and a QED-like title mark keep charts
    // publication-ready. All off/empty by default — nothing changes until used.
    chartSource: '',                          // "Source: X" caption at the foot
    signature: { visible: true, author: '' },  // "Made with AmoxSQL" / "by X"
    titleMark: true,                           // el punto de acento tras el titulo

    // Reference elements
    refLine: { value: '', label: '', color: '#ff4444', style: 'dashed' },
    refArea: { x1: '', x2: '', y1: '', y2: '', color: '#ffffff', opacity: 0.1 },

    // Annotations — free-form callouts anchored to data
    // [{ id, type:'text'|'box', x, y, x2, y2, text, color }]
    annotations: [],

    // Goal line
    goalLine: { enabled: false, value: '', label: 'Goal', color: '#22c55e', style: 'dashed' },

    // Trend line
    trendLine: { type: 'none', color: '#fbbf24', windowSize: 3 }, // none, linear, moving-average

    // Headline number
    /* metric 'last' + compareWith 'previous': en una serie temporal la pregunta
       suele ser "como vamos respecto al periodo anterior", y ese par SI es
       comparable. Con 'total' hace falta ademas una `window` (N ultimos puntos)
       para que exista un periodo anterior contra el que medir; con 'all' no lo
       hay y computeHeadline omite la pastilla en vez de inventarsela.
       `visible` se queda en false: encenderlo haria aparecer un numero grande
       en todos los graficos que ya existen, y eso lo decide el usuario. */
    /* `position` dice DÓNDE cae la cifra, y es una elección tuya, no algo que
       decida la maqueta: 'below' debajo del subtítulo (por defecto) o
       'header-right' a la derecha del título, en su misma línea. */
    /* Apagado de fábrica (decisión del autor, 2026-10-23): una cifra grande encima
       de CADA gráfico, con una comparación que no siempre significa algo, es ruido.
       Quien la quiera la enciende en Story → Show Headline KPI. */
    headline: { visible: false, metric: 'last', compareWith: 'previous', window: 'all', position: 'below', size: 'auto', customSize: 28 },

    // Composición de la tarjeta
    /* Apilado por defecto, y no 'auto'. Con auto la tarjeta se reorganizaba sola
       al cambiar el ancho del panel y el KPI saltaba de sitio mientras trabajabas:
       desconcertante y sin ganancia. Los otros modos siguen disponibles, pero se
       eligen a mano. */
    layout: 'stacked',
    /* La proporción del lienzo en el editor. 4:3 por defecto: es la forma en la
       que la figura se lee bien y la que menos desentona con el resto de la
       interfaz. 'Free' recupera el comportamiento de ocupar todo el hueco. */
    canvasSize: '4:3',

    // Aire entre el título y la figura (la tarjeta)
    titleSpacing: 10,
};
