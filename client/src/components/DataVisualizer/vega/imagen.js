/**
 * Una figura como PNG, sin montarla en la pantalla: para un documento. Siempre sobre blanco,
 * con los colores claros, sea cual sea el tema de la ventana.
 */
import { temaVega, TOKENS_CLAROS } from './tema';
import { resolverVariables } from './filas';

export async function pngDeFigura(spec, filas, { c = {}, colores, ancho = 720, alto = 400, escala = 2, fuente = 'Manrope, Inter, system-ui, sans-serif' } = {}) {
    const { vega, compilarFigura, prepararFilas } = await import('./motor');
    const tema = { ...temaVega(document.body, { fuente, colores, c, tokens: TOKENS_CLAROS }), background: '#ffffff', padding: 8 };
    const estilo = getComputedStyle(document.body);
    const vg = compilarFigura(resolverVariables(spec, (n) => TOKENS_CLAROS[n] || estilo.getPropertyValue(n).trim()), { tema, ancho, alto });
    const vista = new vega.View(vega.parse(vg), { renderer: 'none', logLevel: vega.Error });
    try {
        vista.data('dataset', prepararFilas(filas));
        await vista.runAsync();
        return { dataUrl: await vista.toImageURL('png', escala), width: ancho, height: alto };
    } finally { vista.finalize(); }
}
