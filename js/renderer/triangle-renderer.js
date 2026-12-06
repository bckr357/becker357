/*!
 * triangle-renderer.js – MTG Dreieck-Renderer (Format: RENDERER-FORMAT.md)
 *
 * Zeichnet das Ergebnis von MTGTriangleSolver.berechneDreieck(…). Der Renderer rechnet nichts nach:
 * Gelesen werden `figur` (= 'dreieck'), `typ`, `masse`, `gegeben`, `einheit`, `rundung.stellen` und – bei mehreren
 * Lösungen – `loesungen`. Die Ecken liegen gegen den Uhrzeigersinn: A = (0|0), B = (c|0), C ergibt sich aus a, b, c.
 *
 *   zeichneDreieck(ziel, ergebnis, optionen)   → Promise<SVGElement>
 *   zeichneDreieckAlsSvg(ergebnis, optionen)   → SVG-String (synchron, ohne DOM, Klartext-Beschriftung)
 *
 * Optionen: siehe RENDERER-FORMAT.md, Abschnitt „Optionen“ (gemeinsames Schema aller Renderer).
 * Dreieck-spezifisch:
 *   hilfslinien / spiegeln     ha, hb, hc      Höhen auf die Seiten a, b, c
 *                              (Standard null = automatisch: eine gegebene Höhe wird gezeichnet; true/false erzwingt)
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
    Basis.registriereRenderer(wurzel, typeof module !== 'undefined' ? module : null, 'MTGTriangleRenderer', api);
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

    // Der Solver kann durch Rundung (z. B. „alles auf 2 Stellen“) beinahe entartete Dreiecke liefern, bei denen a + b = c gilt.
    // Solche Dreiecke werden als sehr flaches Dreieck gezeichnet; nur eine deutliche Verletzung der
    // Dreiecksungleichung (mehr als 1 % der längsten Seite) gilt als Fehler. Die Toleranz ist relativ, damit auch sehr kleine Maße gehen.
    function punkte(m, o) {
        const { a, b, c } = m;
        const laengste = Math.max(a, b, c);
        const toleranz = 0.01 * laengste;
        if (a + b < c - toleranz || a + c < b - toleranz || b + c < a - toleranz) {
            throw new Error('Mit diesen Seitenlängen ist kein gültiges Dreieck möglich (Dreiecksungleichung verletzt).');
        }
        if (o && o.eckendrehung === 1) {
            const x = (a * a + c * c - b * b) / (2 * a);
            const y2 = c * c - x * x;
            const mindesthoehe = 0.01 * laengste;
            return [[0, 0], [a, 0], [x, Math.sqrt(Math.max(y2, mindesthoehe * mindesthoehe))]];
        }
        if (o && o.eckendrehung === 2) {
            const x = (b * b + a * a - c * c) / (2 * b);
            const y2 = a * a - x * x;
            const mindesthoehe = 0.01 * laengste;
            return [[0, 0], [b, 0], [x, Math.sqrt(Math.max(y2, mindesthoehe * mindesthoehe))]];
        }
        const x = (b * b + c * c - a * a) / (2 * c);
        const y2 = b * b - x * x;
        const mindesthoehe = 0.01 * laengste;
        return [[0, 0], [c, 0], [x, Math.sqrt(Math.max(y2, mindesthoehe * mindesthoehe))]];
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
