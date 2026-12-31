/**
 * ¿Las cifras de un texto están en las tablas de las que habla? (F6). Un modelo puede escribir un
 * número con buena cara y mal: lo que no se encuentra se le devuelve para corregir y, si insiste,
 * se avisa a la persona. Puro.
 *
 * Se da por buena una cifra redondeada («1.3 millones» por 1 284 300), un porcentaje escrito como
 * fracción en la tabla, y los números que ya vienen como texto (un año, un código, una fecha).
 */
const VECES = { k: 1e3, mil: 1e3, thousand: 1e3, m: 1e6, millon: 1e6, millones: 1e6, million: 1e6, millions: 1e6, b: 1e9, billion: 1e9, billions: 1e9, 'mil millones': 1e9 };
const CIFRA = /(?<![\p{L}\d_])(\d+(?:[.,\u00a0\u202f ]\d{3})*(?:[.,]\d+)?)(?:\s*(%)|\s*(mil millones|millones|mill[oó]n|mil|thousand|millions?|billions?)(?!\p{L})|([kmb])(?![\p{L}\d]))?/giu;
/** Por debajo de esto suele contar cosas del propio texto («las tres regiones», «2 de cada 10»). */
const PEQUENO = 12;

/** Cómo puede leerse «1.234» o «12,5»: el separador de miles y el decimal cambian con el idioma. */
function lecturas(t) {
    const s = t.replace(/[\s\u00a0\u202f]/g, '');
    const salida = new Map();       // valor → decimales escritos
    const poner = (x) => { if (/^\d+(\.\d+)?$/.test(x)) salida.set(Number(x), (x.split('.')[1] || '').length); };
    for (const [miles, decimal] of [[',', '.'], ['.', ',']]) {
        const [entero, ...resto] = s.split(decimal);
        if (resto.length < 2 && !resto[0]?.includes(miles) && (!entero.includes(miles) || /^\d{1,3}([.,]\d{3})+$/.test(entero))) poner([entero.split(miles).join(''), ...resto].join('.'));
    }
    return [...salida];
}

/** `tablas`: [{ filas, total }]. `conocido`: textos de los que se puede repetir un número (la pregunta, los títulos). */
function cifrasSinRespaldo(texto, tablas, conocido = []) {
    const numeros = [];
    const textos = [...conocido];
    for (const t of tablas) {
        if (t.total !== null && t.total !== undefined) numeros.push(Number(t.total));
        for (const f of t.filas) {
            for (const v of Object.values(f)) {
                if (v === null || v === undefined || v === '') continue;
                if (typeof v !== 'boolean' && Number.isFinite(Number(v))) numeros.push(Math.abs(Number(v)));
                else textos.push(String(v));
            }
        }
    }
    const escritos = new Set(textos.join(' ').match(/\d+/g) || []);
    const mal = [];
    for (const [entera, n, pct, palabra, letra] of String(texto || '').matchAll(CIFRA)) {
        const veces = VECES[(palabra || letra || '').toLowerCase().replace('ó', 'o')] || 1;
        const vale = lecturas(n).some(([v, decimales]) => {
            if (!pct && veces === 1 && !decimales && (v <= PEQUENO || escritos.has(String(v)))) return true;
            const x = v * veces;
            const margen = Math.max(0.5 * 10 ** -decimales * veces, 1e-9) * 1.0001;
            return numeros.some(c => Math.abs(c - x) <= margen || (pct && Math.abs(c * 100 - x) <= margen));
        });
        if (!vale) mal.push(entera.trim());
    }
    return [...new Set(mal)];
}

module.exports = { cifrasSinRespaldo };
