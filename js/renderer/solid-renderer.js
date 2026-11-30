/*!
 * solid-renderer.js – MTG Körper-Renderer (Format: RENDERER-FORMAT.md)
 *
 * Zeichnet das Ergebnis von MTGSolidSolver.berechneKoerper(…). Der Renderer rechnet nichts nach:
 * Gelesen werden `figur` (= 'koerper'), `typ`, `masse`, `gegeben` und `einheit`.
 *
 *   zeichneKoerper(ziel, ergebnis, optionen)   → Promise<SVGElement>
 *   zeichneKoerperAlsSvg(ergebnis, optionen)   → SVG-String (synchron, ohne DOM, Klartext-Beschriftung)
 *
 * Optionen: siehe RENDERER-FORMAT.md, Abschnitt „Optionen“ (gemeinsames Schema aller Renderer).
 * Körper-spezifisch:
 *   hilfslinien / spiegeln   keine (Körper haben keine 2D-Hilfslinien im Polygon-Sinn)
 *   winkelbeschriftung       keine
 *   hervorhebungen           a b c r R s h ha hb V a1 b1 a2 b2 e f figur
 *
 * Voraussetzung: renderer-base.js wurde vorher geladen.
 */
(function (wurzel, fabrik) {
    'use strict';
    const Basis = wurzel.MTGRendererBase || (typeof require === 'function' ? require('./renderer-base.js') : null);
    if (!Basis) throw new Error('renderer-base.js muss vor solid-renderer.js geladen werden.');
    const api = fabrik(Basis);
    wurzel.MTGKoerperRenderer = api;
    if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (Basis) {
    'use strict';

    const BAU = Basis.BAUSTEINE;
    const RAD = Math.PI / 180;

    const TYPEN = {
        wuerfel: 'Würfel',
        quader: 'Quader',
        pyramide: 'Pyramide',
        kegel: 'Kreiskegel',
        zylinder: 'Kreiszylinder',
        hohlzylinder: 'Hohlzylinder',
        kegelstumpf: 'Kegelstumpf',
        pyramidenstumpf: 'Pyramidenstumpf',
        prisma: 'Prisma',
        kugel: 'Kugel'
    };

    const MASSE = ['a', 'b', 'c', 'r', 'R', 's', 'h', 'ha', 'hb', 'V', 'a1', 'b1', 'a2', 'b2', 'e', 'f'];
    const HILFSLINIEN_SCHLUESSEL = [];

    // Tiefe-Versatz für 3D-Schrägprojektion (kabinettartig)
    const TIEFE_ANG = 45 * RAD;
    const TIEFE_FAKTOR = 0.55;
    function tiefeVersatz(z) {
        return [z * TIEFE_FAKTOR * Math.cos(TIEFE_ANG), -z * TIEFE_FAKTOR * Math.sin(TIEFE_ANG)];
    }

    function koordStr(p) {
        return BAU.koord(p[0]) + ',' + BAU.koord(p[1]);
    }

    // Ein Rechteck in 3D (Vorderseite + Tiefe) als Quader-Darstellung
    function quader3d(breite, hoehe, tiefe, k, b, klasse) {
        const dx = tiefeVersatz(tiefe);
        const v00 = [0, 0];
        const v10 = [breite, 0];
        const v11 = [breite, hoehe];
        const v01 = [0, hoehe];
        const r00 = [v00[0] + dx[0], v00[1] + dx[1]];
        const r10 = [v10[0] + dx[0], v10[1] + dx[1]];
        const r11 = [v11[0] + dx[0], v11[1] + dx[1]];
        const r01 = [v01[0] + dx[0], v01[1] + dx[1]];
        const fs = k.spec(klasse || 'figur');
        const flaechenStil = 'stroke-width:' + BAU.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        const kantenStil = 'stroke-width:' + BAU.zahl2(k.SW * 0.6) + ';stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3';
        const out = [];
        out.push('<polygon class="mtg-r-flaeche" points="' + [v00, v10, v11, v01].map(koordStr).join(' ') + '" style="' + flaechenStil + '"/>');
        out.push('<polygon class="mtg-r-flaeche" points="' + [r00, r10, r11, r01].map(koordStr).join(' ') + '" style="' + flaechenStil + '"/>');
        out.push('<line x1="' + BAU.koord(v00[0]) + '" y1="' + BAU.koord(v00[1]) + '" x2="' + BAU.koord(r00[0]) + '" y2="' + BAU.koord(r00[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + BAU.koord(v10[0]) + '" y1="' + BAU.koord(v10[1]) + '" x2="' + BAU.koord(r10[0]) + '" y2="' + BAU.koord(r10[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + BAU.koord(v11[0]) + '" y1="' + BAU.koord(v11[1]) + '" x2="' + BAU.koord(r11[0]) + '" y2="' + BAU.koord(r11[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + BAU.koord(v01[0]) + '" y1="' + BAU.koord(v01[1]) + '" x2="' + BAU.koord(r01[0]) + '" y2="' + BAU.koord(r01[1]) + '" style="' + kantenStil + '"/>');
        return out.join('');
    }

    // Etikett für ein Maß an einer Position
    function etikett(k, key, x, y, drehung) {
        return k.label(key, x, y, drehung || 0);
    }

    // Zeichne-Funktionen pro Körper
    function zeichneWuerfel(k, b) {
        const { m } = k;
        return quader3d(m.a, m.a, m.a, k, b, 'figur');
    }

    function zeichneQuader(k, b) {
        const { m } = k;
        return quader3d(m.a, m.b, m.c, k, b, 'figur');
    }

    function zeichneKugel(k, b) {
        const { m } = k;
        const r = m.r;
        const fs = k.spec('figur');
        const flaechenStil = 'stroke-width:' + b.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        return '<circle class="mtg-r-flaeche" cx="' + b.koord(0) + '" cy="' + b.koord(0) + '" r="' + b.koord(r) + '" style="' + flaechenStil + '"/>' +
            '<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(0) + '" cy="' + b.koord(0) + '" rx="' + b.koord(r * 0.6) + '" ry="' + b.koord(r * 0.25) + '" style="fill:none;stroke:var(--mtg-r-hilfslinie);stroke-width:' + b.zahl2(k.SW * 0.6) + ';stroke-dasharray:5 3"/>';
    }

    function zeichneZylinder(k, b) {
        const { m } = k;
        const r = m.r;
        const h = m.h;
        const dx = tiefeVersatz(r * 0.6);
        const fs = k.spec('figur');
        const flaechenStil = 'stroke-width:' + b.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        const kantenStil = 'stroke-width:' + b.zahl2(k.SW * 0.6) + ';stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3';
        const ellStil = 'fill:none;stroke:var(--mtg-r-linie);stroke-width:' + b.zahl2(k.SW * 0.8);
        const out = [];
        out.push('<rect class="mtg-r-flaeche" x="' + b.koord(-r) + '" y="' + b.koord(0) + '" width="' + b.koord(2 * r) + '" height="' + b.koord(h) + '" style="' + flaechenStil + '"/>');
        out.push('<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(0) + '" cy="' + b.koord(0) + '" rx="' + b.koord(r) + '" ry="' + b.koord(r * 0.3) + '" style="' + ellStil + '"/>');
        out.push('<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(dx[0]) + '" cy="' + b.koord(h + dx[1]) + '" rx="' + b.koord(r) + '" ry="' + b.koord(r * 0.3) + '" style="' + ellStil + '"/>');
        out.push('<line x1="' + b.koord(-r) + '" y1="' + b.koord(0) + '" x2="' + b.koord(-r + dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(r) + '" y1="' + b.koord(0) + '" x2="' + b.koord(r + dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(-r) + '" y1="' + b.koord(h) + '" x2="' + b.koord(-r + dx[0]) + '" y2="' + b.koord(h + dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(r) + '" y1="' + b.koord(h) + '" x2="' + b.koord(r + dx[0]) + '" y2="' + b.koord(h + dx[1]) + '" style="' + kantenStil + '"/>');
        return out.join('');
    }

    function zeichneHohlzylinder(k, b) {
        const { m } = k;
        const r = m.r;
        const R = m.R;
        const h = m.h;
        const dx = tiefeVersatz(R * 0.6);
        const fs = k.spec('figur');
        const flaechenStil = 'stroke-width:' + b.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        const kantenStil = 'stroke-width:' + b.zahl2(k.SW * 0.6) + ';stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3';
        const ellStil = 'fill:none;stroke:var(--mtg-r-linie);stroke-width:' + b.zahl2(k.SW * 0.8);
        const out = [];
        out.push('<rect class="mtg-r-flaeche" x="' + b.koord(-R) + '" y="' + b.koord(0) + '" width="' + b.koord(2 * R) + '" height="' + b.koord(h) + '" style="' + flaechenStil + '"/>');
        out.push('<rect x="' + b.koord(-r) + '" y="' + b.koord(0) + '" width="' + b.koord(2 * r) + '" height="' + b.koord(h) + '" style="fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor') + ';stroke-width:' + b.zahl2(k.SW * 0.8) + '"/>');
        out.push('<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(0) + '" cy="' + b.koord(0) + '" rx="' + b.koord(R) + '" ry="' + b.koord(R * 0.3) + '" style="' + ellStil + '"/>');
        out.push('<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(0) + '" cy="' + b.koord(0) + '" rx="' + b.koord(r) + '" ry="' + b.koord(r * 0.3) + '" style="' + ellStil + '"/>');
        out.push('<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(dx[0]) + '" cy="' + b.koord(h + dx[1]) + '" rx="' + b.koord(R) + '" ry="' + b.koord(R * 0.3) + '" style="' + ellStil + '"/>');
        out.push('<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(dx[0]) + '" cy="' + b.koord(h + dx[1]) + '" rx="' + b.koord(r) + '" ry="' + b.koord(r * 0.3) + '" style="' + ellStil + '"/>');
        out.push('<line x1="' + b.koord(-R) + '" y1="' + b.koord(0) + '" x2="' + b.koord(-R + dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(R) + '" y1="' + b.koord(0) + '" x2="' + b.koord(R + dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(-R) + '" y1="' + b.koord(h) + '" x2="' + b.koord(-R + dx[0]) + '" y2="' + b.koord(h + dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(R) + '" y1="' + b.koord(h) + '" x2="' + b.koord(R + dx[0]) + '" y2="' + b.koord(h + dx[1]) + '" style="' + kantenStil + '"/>');
        return out.join('');
    }

    function zeichneKegel(k, b) {
        const { m } = k;
        const r = m.r;
        const h = m.h;
        const fs = k.spec('figur');
        const flaechenStil = 'stroke-width:' + b.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        const kantenStil = 'stroke-width:' + b.zahl2(k.SW * 0.6) + ';stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3';
        const ellStil = 'fill:none;stroke:var(--mtg-r-linie);stroke-width:' + b.zahl2(k.SW * 0.8);
        return '<polygon class="mtg-r-flaeche" points="' + b.koord(-r) + ',' + b.koord(0) + ' ' + b.koord(r) + ',' + b.koord(0) + ' ' + b.koord(0) + ',' + b.koord(-h) + '" style="' + flaechenStil + '"/>' +
            '<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(0) + '" cy="' + b.koord(0) + '" rx="' + b.koord(r) + '" ry="' + b.koord(r * 0.3) + '" style="' + ellStil + '"/>' +
            '<line x1="' + b.koord(-r) + '" y1="' + b.koord(0) + '" x2="' + b.koord(0) + '" y2="' + b.koord(-h) + '" style="' + kantenStil + '"/>' +
            '<line x1="' + b.koord(r) + '" y1="' + b.koord(0) + '" x2="' + b.koord(0) + '" y2="' + b.koord(-h) + '" style="' + kantenStil + '"/>';
    }

    function zeichneKegelstumpf(k, b) {
        const { m } = k;
        const r = m.r;
        const R = m.R;
        const h = m.h;
        const fs = k.spec('figur');
        const flaechenStil = 'stroke-width:' + b.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        const ellStil = 'fill:none;stroke:var(--mtg-r-linie);stroke-width:' + b.zahl2(k.SW * 0.8);
        return '<polygon class="mtg-r-flaeche" points="' + b.koord(-R) + ',' + b.koord(0) + ' ' + b.koord(R) + ',' + b.koord(0) + ' ' + b.koord(r) + ',' + b.koord(-h) + ' ' + b.koord(-r) + ',' + b.koord(-h) + '" style="' + flaechenStil + '"/>' +
            '<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(0) + '" cy="' + b.koord(0) + '" rx="' + b.koord(R) + '" ry="' + b.koord(R * 0.3) + '" style="' + ellStil + '"/>' +
            '<ellipse class="mtg-r-hilfslinie" cx="' + b.koord(0) + '" cy="' + b.koord(-h) + '" rx="' + b.koord(r) + '" ry="' + b.koord(r * 0.3) + '" style="' + ellStil + '"/>';
    }

    function zeichnePyramide(k, b) {
        const { m } = k;
        const a = m.a;
        const bSeite = m.b;
        const h = m.h;
        const fs = k.spec('figur');
        const flaechenStil = 'stroke-width:' + b.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        const kantenStil = 'stroke-width:' + b.zahl2(k.SW * 0.6) + ';stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3';
        const dx = tiefeVersatz(bSeite * 0.6);
        const out = [];
        out.push('<polygon class="mtg-r-flaeche" points="' + b.koord(0) + ',' + b.koord(0) + ' ' + b.koord(a) + ',' + b.koord(0) + ' ' + b.koord(a + dx[0]) + ',' + b.koord(dx[1]) + ' ' + b.koord(dx[0]) + ',' + b.koord(dx[1]) + '" style="' + flaechenStil + '"/>');
        const sx = a / 2 + dx[0] * 0.3;
        const sy = -h + dx[1] * 0.3;
        out.push('<line x1="' + b.koord(0) + '" y1="' + b.koord(0) + '" x2="' + b.koord(sx) + '" y2="' + b.koord(sy) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(a) + '" y1="' + b.koord(0) + '" x2="' + b.koord(sx) + '" y2="' + b.koord(sy) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(0) + '" y1="' + b.koord(0) + '" x2="' + b.koord(dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(a) + '" y1="' + b.koord(0) + '" x2="' + b.koord(a + dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(dx[0]) + '" y1="' + b.koord(dx[1]) + '" x2="' + b.koord(a + dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        return out.join('');
    }

    function zeichnePyramidenstumpf(k, b) {
        const { m } = k;
        const a1 = m.a1;
        const b1 = m.b1;
        const a2 = m.a2;
        const b2 = m.b2;
        const h = m.h;
        const fs = k.spec('figur');
        const flaechenStil = 'stroke-width:' + b.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        const kantenStil = 'stroke-width:' + b.zahl2(k.SW * 0.6) + ';stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3';
        const dx = tiefeVersatz(b1 * 0.6);
        const out = [];
        out.push('<polygon class="mtg-r-flaeche" points="' + b.koord(0) + ',' + b.koord(0) + ' ' + b.koord(a1) + ',' + b.koord(0) + ' ' + b.koord(a1 + dx[0]) + ',' + b.koord(dx[1]) + ' ' + b.koord(dx[0]) + ',' + b.koord(dx[1]) + '" style="' + flaechenStil + '"/>');
        const ox = (a1 - a2) / 2 + dx[0] * 0.3;
        const oy = -h + dx[1] * 0.3;
        out.push('<polygon class="mtg-r-flaeche" points="' + b.koord(ox) + ',' + b.koord(oy) + ' ' + b.koord(ox + a2) + ',' + b.koord(oy) + ' ' + b.koord(ox + a2 + dx[0]) + ',' + b.koord(oy + dx[1]) + ' ' + b.koord(ox + dx[0]) + ',' + b.koord(oy + dx[1]) + '" style="' + flaechenStil + '"/>');
        out.push('<line x1="' + b.koord(0) + '" y1="' + b.koord(0) + '" x2="' + b.koord(ox) + '" y2="' + b.koord(oy) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(a1) + '" y1="' + b.koord(0) + '" x2="' + b.koord(ox + a2) + '" y2="' + b.koord(oy) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(0) + '" y1="' + b.koord(0) + '" x2="' + b.koord(dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(a1) + '" y1="' + b.koord(0) + '" x2="' + b.koord(a1 + dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        return out.join('');
    }

    function zeichnePrisma(k, b) {
        const { m } = k;
        const h = m.h;
        const fs = k.spec('figur');
        const flaechenStil = 'stroke-width:' + b.zahl2(k.SW * (fs.betont ? 1.6 : 1)) + ';fill:' + (fs.flaeche || 'none') + ';stroke:' + (fs.linie || 'currentColor');
        const kantenStil = 'stroke-width:' + b.zahl2(k.SW * 0.6) + ';stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3';
        const out = [];
        out.push('<rect class="mtg-r-flaeche" x="' + b.koord(0) + '" y="' + b.koord(0) + '" width="' + b.koord(60) + '" height="' + b.koord(h) + '" style="' + flaechenStil + '"/>');
        const dx = tiefeVersatz(20);
        out.push('<line x1="' + b.koord(0) + '" y1="' + b.koord(0) + '" x2="' + b.koord(dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(60) + '" y1="' + b.koord(0) + '" x2="' + b.koord(60 + dx[0]) + '" y2="' + b.koord(dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(0) + '" y1="' + b.koord(h) + '" x2="' + b.koord(dx[0]) + '" y2="' + b.koord(h + dx[1]) + '" style="' + kantenStil + '"/>');
        out.push('<line x1="' + b.koord(60) + '" y1="' + b.koord(h) + '" x2="' + b.koord(60 + dx[0]) + '" y2="' + b.koord(h + dx[1]) + '" style="' + kantenStil + '"/>');
        return out.join('');
    }

    const ZEICHNE = {
        wuerfel: zeichneWuerfel,
        quader: zeichneQuader,
        pyramide: zeichnePyramide,
        kegel: zeichneKegel,
        zylinder: zeichneZylinder,
        hohlzylinder: zeichneHohlzylinder,
        kegelstumpf: zeichneKegelstumpf,
        pyramidenstumpf: zeichnePyramidenstumpf,
        prisma: zeichnePrisma,
        kugel: zeichneKugel
    };

    function zeichneKoerper(k, bausteine) {
        const fn = ZEICHNE[k.typ];
        if (!fn) throw new Error('Keine Zeichenroutine für Körper „' + k.typ + '".');
        const inhalt = fn(k, bausteine);
        return '<g class="mtg-r-koerper">' + inhalt + '</g>';
    }

    return Basis.erzeugeRenderer({
        figur: 'koerper',
        name: 'Koerper',
        masse: MASSE,
        pflichtmasse: [],
        hilfslinienSchluessel: HILFSLINIEN_SCHLUESSEL,
        typen: TYPEN,
        zeichne: zeichneKoerper
    });
});
