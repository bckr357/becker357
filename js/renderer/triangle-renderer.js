/*!
 * triangle-renderer.js – MTG Dreieck-Renderer (Format: RENDERER-FORMAT.md)
 *
 * Zeichnet das Ergebnis von MTGTriangleSolver.berechneDreieck(…). Der Renderer rechnet nichts nach:
 * Gelesen werden `figur` (= 'dreieck'), `masse`, `gegeben` und `einheit`. Die Ecken liegen gegen den Uhrzeigersinn:
 * A = (0|0), B = (c|0), C ergibt sich aus a, b, c.
 *
 *   zeichneDreieck(ziel, ergebnis, optionen)   → Promise<SVGElement>
 *   zeichneDreieckAlsSvg(ergebnis, optionen)   → SVG-String (synchron, ohne DOM, Klartext-Beschriftung)
 *
 * Optionen: siehe RENDERER-FORMAT.md, Abschnitt „Optionen“ (gemeinsames Schema aller Renderer).
 * Dreieck-spezifisch:
 *   hilfslinien / spiegeln     ha, hb, hc      Höhen auf die Seiten a, b, c
 *   winkelbeschriftung         alpha, beta, gamma
 *   hervorhebungen             a b c alpha beta gamma ha hb hc figur
 *
 * Voraussetzung: renderer-base.js wurde vorher geladen.
 */
(function (wurzel, fabrik) {
    'use strict';
    const Basis = wurzel.MTGRendererBase || (typeof require === 'function' ? require('./renderer-base.js') : null);
    if (!Basis) throw new Error('renderer-base.js muss vor triangle-renderer.js geladen werden.');
    const api = fabrik(Basis);
    wurzel.MTGTriangleRenderer = api;
    if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (Basis) {
    'use strict';

    const SEITEN = ['c', 'a', 'b'];             // Seite von A→B, B→C, C→A
    const WINKEL = ['alpha', 'beta', 'gamma'];  // Winkel an A, B, C

    // Höhe h_x: Lot von der Ecke x auf die gegenüberliegende Seite. hc liegt standardmäßig innen (seite: -1).
    const HILFSLINIEN = [
        { schluessel: 'ha', art: 'hoehe', ecke: 0, von: 1, bis: 2 },
        { schluessel: 'hb', art: 'hoehe', ecke: 1, von: 2, bis: 0 },
        { schluessel: 'hc', art: 'hoehe', ecke: 2, von: 0, bis: 1, seite: -1 }
    ];

    function punkte(m) {
        const { a, b, c } = m;
        const x = (b * b + c * c - a * a) / (2 * c);
        const y2 = b * b - x * x;
        if (y2 <= 1e-9) throw new Error('Mit diesen Seitenlängen ist kein gültiges Dreieck möglich.');
        return [[0, 0], [c, 0], [x, Math.sqrt(y2)]];
    }

    return Basis.erzeugeRenderer({
        figur: 'dreieck',
        name: 'Dreieck',
        ecken: ['A', 'B', 'C'],
        seiten: SEITEN,
        winkel: WINKEL,
        masse: [...SEITEN, ...WINKEL, 'ha', 'hb', 'hc'],
        pflichtmasse: ['a', 'b', 'c'],
        hilfslinienSchluessel: ['ha', 'hb', 'hc'],
        typen: { dreieck: 'Dreieck' },
        punkte,
        hilfslinien: () => HILFSLINIEN
    });
});
