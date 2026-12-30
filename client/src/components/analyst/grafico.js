/**
 * El gráfico de una respuesta (F3): qué se dibuja si la persona no ha elegido nada, y qué se
 * puede elegir. Lo elegido se guarda con las claves de Story Flow, así que el mismo gráfico
 * viaja a un `.amoxvis`, a un notebook o a un informe sin traducir nada. Puro.
 */
import { ejesPorDefecto, perfilarColumnas, tipoSugerido } from '../../utils/columnas.js';
import { claseDe, columnasDe } from './clics.js';

/** Hasta aquí se piden filas para dibujar: un gráfico de media tabla mentiría. */
export const FILAS_DE_GRAFICO = 500;
/** Más barras que éstas no se leen. */
export const MAX_GRUPOS = 40;

export const TIPOS_DE_GRAFICO = [
    { id: 'bar', nombre: 'Column' }, { id: 'bar-horizontal', nombre: 'Bar' }, { id: 'line', nombre: 'Line' },
    { id: 'area', nombre: 'Stacked area' }, { id: 'donut', nombre: 'Donut' }, { id: 'scatter', nombre: 'Scatter' },
];
const PARTEN = new Set(['bar', 'bar-horizontal', 'line', 'area', 'scatter']);
const POR_GRUPO = new Set(['bar', 'bar-horizontal', 'donut']);

/**
 * El gráfico que toca con este resultado: `{ config, opciones, repite, partido }`, o `{ falta }`:
 * 'filas' (hay demasiadas), 'numero' (ninguna columna que medir), 'grupos' (una sola fila) o
 * 'muchos' (demasiados valores distintos: `n` de `x`).
 *
 * `elegido`: lo que se guardó en la respuesta. Una columna que ya no está se cambia por la de por omisión.
 */
export function graficoDe(elegido, datos) {
    const cols = columnasDe(datos);
    const numeros = cols.filter(c => claseDe(c.tipo) === 'numero').map(c => c.nombre);
    if (datos.hayMas) return { falta: 'filas' };
    if (!numeros.length || cols.length < 2) return { falta: 'numero' };
    if (datos.filas.length < 2) return { falta: 'grupos' };

    const e = elegido || {};
    const hay = (n) => cols.some(c => c.nombre === n);
    const perfil = perfilarColumnas(datos.filas, datos.tipos);
    const ejes = ejesPorDefecto(perfil, datos.filas);
    let x = hay(e.xAxisKey) ? e.xAxisKey : ejes.x;
    const suyas = (e.yAxisKeys || []).filter(n => numeros.includes(n) && n !== x);
    let y = suyas.length ? suyas : ejes.y.filter(n => numeros.includes(n) && n !== x);
    if (!y.length) y = numeros.filter(n => n !== x).slice(0, 1);
    if (!y.length) { y = [x]; x = cols.find(c => c.nombre !== x).nombre; }

    let sugerido = tipoSugerido(perfil, { x, y }, datos.filas)?.chartType;
    if (sugerido === 'area') sugerido = 'line';     // apilar es algo que se elige: una sola serie se lee mejor en línea
    let tipo = TIPOS_DE_GRAFICO.some(t => t.id === e.chartType) ? e.chartType : TIPOS_DE_GRAFICO.some(t => t.id === sugerido) ? sugerido : 'bar';
    if (tipo === 'scatter' && !numeros.includes(x)) tipo = 'bar';

    // Sin elegir nada, lo que la forma del resultado pide; `''` es «no partir», elegido.
    const partirPorOmision = e.splitByKey === undefined && !elegido?.xAxisKey && ejes.partir !== x ? ejes.partir : '';
    const partir = PARTEN.has(tipo) && y.length === 1 ? (hay(e.splitByKey) && e.splitByKey !== x && !y.includes(e.splitByKey) ? e.splitByKey : partirPorOmision) : '';

    const opciones = {
        x: (tipo === 'scatter' ? cols.filter(c => numeros.includes(c.nombre)) : cols.filter(c => claseDe(c.tipo) !== 'otro')).map(c => c.nombre),
        y: numeros.filter(n => n !== x),
        // Por una columna de muchos valores saldría una leyenda ilegible.
        partir: PARTEN.has(tipo) ? cols.map(c => c.nombre).filter(n => n !== x && !y.includes(n) && new Set(datos.filas.map(f => String(f[n]))).size <= 12) : [],
        tipos: TIPOS_DE_GRAFICO.filter(t => t.id !== 'scatter' || numeros.length > 1),
    };
    if (!opciones.x.includes(x)) opciones.x.unshift(x);
    const esFecha = claseDe(cols.find(c => c.nombre === x).tipo) === 'fecha';
    const grupos = new Set(datos.filas.map(f => String(f[x])));
    const letras = [...grupos].reduce((n, g) => n + (esFecha ? 8 : g.length) + 2, 0);
    const config = {
        chartType: tipo, xAxisKey: x, yAxisKeys: y, splitByKey: partir, sortMode: esFecha ? 'x-asc' : 'natural',
        ...(tipo === 'scatter' ? { showXAxisTitle: true, showYAxisTitle: true } : {}),
        ...(tipo === 'area' ? { zeroBaseline: 'on' } : {}),     // un área cortada por abajo exagera
        // Texto y no número: para `deStoryFlow` un 0 es «sin decir», y salen en vertical aunque quepan.
        ...(tipo !== 'bar-horizontal' && tipo !== 'scatter' && letras <= 120 ? { xAxisLabelAngle: '0' } : {}),
    };
    if (POR_GRUPO.has(tipo) && grupos.size > MAX_GRUPOS) return { falta: 'muchos', n: grupos.size, x, config, opciones };
    // La figura suma las filas de un mismo grupo: si las hay, se dice.
    const repite = tipo !== 'scatter' && new Set(datos.filas.map(f => JSON.stringify([f[x], partir ? f[partir] : null]))).size < datos.filas.length;
    return { config, opciones, repite };
}

/** Cambiar un mando: se guarda lo que se ve, no sólo lo tocado, para que lo demás no se mueva. */
export function elegir(config, cambio) {
    const { chartType, xAxisKey, yAxisKeys, splitByKey } = { ...config, ...cambio };
    return { chartType, xAxisKey, yAxisKeys, splitByKey };
}
