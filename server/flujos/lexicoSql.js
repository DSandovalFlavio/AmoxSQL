/**
 * Un SQL partido en piezas, lo justo para reconocer su forma (Analyst, F0).
 *
 * No entiende la consulta: sabe dónde empiezan y acaban las cadenas ('…', E'…', $$…$$),
 * los nombres citados ("…") y los comentarios (los de bloque se anidan, como en el motor),
 * que es lo que hace falta para no confundir un paréntesis de un texto con uno de verdad.
 */

const PALABRA = /[\p{L}_][\p{L}\p{N}_$]*/uy;
const NUMERO = /(\d[\d_]*(\.\d*)?|\.\d+)(e[-+]?\d+)?/iy;
const DOLAR = /\$([\p{L}_][\p{L}\p{N}_]*)?\$/uy;

const en = (re, s, i) => { re.lastIndex = i; const m = re.exec(s); return m ? m[0] : null; };

/**
 * Las piezas de un texto: `{ tipo, texto, i, f }`, con `tipo` ∈ comentario · cadena ·
 * nombre (citado) · palabra · numero · simbolo. Los espacios no salen.
 * Lanza si algo se queda abierto.
 */
function piezas(sql) {
    const s = String(sql ?? '');
    const out = [];
    let i = 0;
    const poner = (tipo, f) => { out.push({ tipo, texto: s.slice(i, f), i, f }); i = f; };
    const hasta = (comilla, escapes) => {
        let k = i + (s[i] === comilla ? 1 : 2);
        for (; k < s.length; k++) {
            if (escapes && s[k] === '\\') { k++; continue; }
            if (s[k] !== comilla) continue;
            if (s[k + 1] === comilla) { k++; continue; }
            return k + 1;
        }
        throw new Error(`Unclosed ${comilla} in the SQL`);
    };
    while (i < s.length) {
        const c = s[i];
        if (/\s/.test(c)) { i++; continue; }
        if (c === '-' && s[i + 1] === '-') {
            let fin = s.indexOf('\n', i);
            if (fin < 0) fin = s.length;
            poner('comentario', s[fin - 1] === '\r' ? fin - 1 : fin);
        } else if (c === '/' && s[i + 1] === '*') {
            let k = i + 2;
            for (let dentro = 1; dentro > 0;) {
                if (k >= s.length) throw new Error('Unclosed comment in the SQL');
                if (s[k] === '*' && s[k + 1] === '/') { dentro--; k += 2; } else if (s[k] === '/' && s[k + 1] === '*') { dentro++; k += 2; } else k++;
            }
            poner('comentario', k);
        } else if (c === "'") poner('cadena', hasta("'", false));
        else if ((c === 'e' || c === 'E') && s[i + 1] === "'") poner('cadena', hasta("'", true));
        else if (c === '"') poner('nombre', hasta('"', false));
        else {
            const d = c === '$' ? en(DOLAR, s, i) : null;
            const w = en(PALABRA, s, i) || null;
            const n = w ? null : en(NUMERO, s, i);
            if (d) {
                const fin = s.indexOf(d, i + d.length);
                if (fin < 0) throw new Error(`Unclosed ${d} in the SQL`);
                poner('cadena', fin + d.length);
            } else if (w) poner('palabra', i + w.length);
            else if (n) poner('numero', i + n.length);
            else poner('simbolo', i + 1);
        }
    }
    return out;
}

/** El nombre que dice una pieza (`"Mi tabla"` → `Mi tabla`), o null si no es un nombre. */
const nombreDe = (p) => (p?.tipo === 'nombre' ? p.texto.slice(1, -1).replace(/""/g, '"') : p?.tipo === 'palabra' ? p.texto : null);

/** El motor no distingue mayúsculas en los nombres, ni citados. */
const mismoNombre = (a, b) => a != null && b != null && String(a).toLowerCase() === String(b).toLowerCase();

/**
 * Lo que dice un SQL sin contar cómo está puesto: ni los espacios ni las mayúsculas de lo
 * que no va entre comillas. Los comentarios sí cuentan: son de quien los escribió.
 */
const esencia = (sql) => piezas(sql).map(p => (p.tipo === 'palabra' || p.tipo === 'numero' ? p.texto.toLowerCase() : p.texto)).join('\u0001');

module.exports = { piezas, nombreDe, mismoNombre, esencia };
