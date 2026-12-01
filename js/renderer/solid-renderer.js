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
    Basis.registriereRenderer(wurzel, typeof module !== 'undefined' ? module : null, 'MTGKoerperRenderer', api);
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

    const MASSE = [
        'a', 'b', 'c', 'r', 'R', 's', 'h', 'ha', 'hb', 'V',
        'a1', 'b1', 'a2', 'b2', 'A1', 'A2', 'e', 'f'
    ];
    const HILFSLINIEN_SCHLUESSEL = [];

    // Tiefe-Versatz für 3D-Schrägprojektion (kabinettartig)
    const TIEFE_ANG = 45 * RAD;
    const TIEFE_FAKTOR = 0.55;
    function tiefeVersatz(z) {
        return [z * TIEFE_FAKTOR * Math.cos(TIEFE_ANG), -z * TIEFE_FAKTOR * Math.sin(TIEFE_ANG)];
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
        const out = [];
        out.push(b.svgPolygon(k, [v00, v10, v11, v01]));
        out.push(b.svgPolygon(k, [r00, r10, r11, r01]));
        out.push(b.svgLinie(k, v00, r00));
        out.push(b.svgLinie(k, v10, r10));
        out.push(b.svgLinie(k, v11, r11));
        out.push(b.svgLinie(k, v01, r01));
        return out.join('');
    }

    // Etikett für ein Maß an einer Position
    function etikett(k, key, x, y, drehung) {
        return k.label(key, x, y, drehung || 0);
    }

    // Zeichne-Funktionen pro Körper
    function zeichneWuerfel(k, b) {
        const { m } = k;
        return quader3d(m.a, m.a, m.a, k, b, 'figur') +
            etikett(k, 'a', m.a / 2, m.a + 12, 0);
    }

    function zeichneQuader(k, b) {
        const { m } = k;
        return quader3d(m.a, m.b, m.c, k, b, 'figur') +
            etikett(k, 'a', m.a / 2, m.b + 12, 0) +
            etikett(k, 'b', m.a + 12, m.b / 2, 90) +
            etikett(k, 'c', m.a + tiefeVersatz(m.c)[0] / 2, tiefeVersatz(m.c)[1] / 2, 0);
    }

    function zeichneKugel(k, b) {
        const { m } = k;
        const r = m.r;
        return b.svgCircle(k, 0, 0, r) +
            b.svgEllipse(k, 0, 0, r * 0.6, r * 0.25, 'mtg-r-hilfslinie',
                'fill:none;stroke:var(--mtg-r-hilfslinie);stroke-width:' + b.zahl2(k.SW * 0.6) + ';stroke-dasharray:5 3') +
            etikett(k, 'r', r + 12, 0, 0);
    }

    function zeichneZylinder(k, b) {
        const { m } = k;
        const r = m.r;
        const h = m.h;
        const dx = tiefeVersatz(r * 0.6);
        const out = [];
        out.push(b.svgRect(k, -r, 0, 2 * r, h));
        out.push(b.svgEllipse(k, 0, 0, r, r * 0.3));
        out.push(b.svgEllipse(k, dx[0], h + dx[1], r, r * 0.3));
        out.push(b.svgLinie(k, [-r, 0], [-r + dx[0], dx[1]]));
        out.push(b.svgLinie(k, [r, 0], [r + dx[0], dx[1]]));
        out.push(b.svgLinie(k, [-r, h], [-r + dx[0], h + dx[1]]));
        out.push(b.svgLinie(k, [r, h], [r + dx[0], h + dx[1]]));
        return out.join('') +
            etikett(k, 'r', r + 10, h / 2, 0) +
            etikett(k, 'h', -r - 12, h / 2, 90);
    }

    function zeichneHohlzylinder(k, b) {
        const { m } = k;
        const r = m.r;
        const R = m.R;
        const h = m.h;
        const dx = tiefeVersatz(R * 0.6);
        const out = [];
        out.push(b.svgRect(k, -R, 0, 2 * R, h));
        out.push(b.svgRect(k, -r, 0, 2 * r, h, 'mtg-r-flaeche'));
        out.push(b.svgEllipse(k, 0, 0, R, R * 0.3));
        out.push(b.svgEllipse(k, 0, 0, r, r * 0.3));
        out.push(b.svgEllipse(k, dx[0], h + dx[1], R, R * 0.3));
        out.push(b.svgEllipse(k, dx[0], h + dx[1], r, r * 0.3));
        out.push(b.svgLinie(k, [-R, 0], [-R + dx[0], dx[1]]));
        out.push(b.svgLinie(k, [R, 0], [R + dx[0], dx[1]]));
        out.push(b.svgLinie(k, [-R, h], [-R + dx[0], h + dx[1]]));
        out.push(b.svgLinie(k, [R, h], [R + dx[0], h + dx[1]]));
        return out.join('') +
            etikett(k, 'r', r + 10, h / 2, 0) +
            etikett(k, 'R', R + 12, h / 2, 0) +
            etikett(k, 'h', -R - 12, h / 2, 90);
    }

    function zeichneKegel(k, b) {
        const { m } = k;
        const r = m.r;
        const h = m.h;
        return b.svgPolygon(k, [[-r, 0], [r, 0], [0, -h]]) +
            b.svgEllipse(k, 0, 0, r, r * 0.3) +
            b.svgLinie(k, [-r, 0], [0, -h]) +
            b.svgLinie(k, [r, 0], [0, -h]) +
            etikett(k, 'r', r + 10, 0, 0) +
            etikett(k, 'h', 12, -h / 2, 90);
    }

    function zeichneKegelstumpf(k, b) {
        const { m } = k;
        const r = m.r;
        const R = m.R;
        const h = m.h;
        return b.svgPolygon(k, [[-R, 0], [R, 0], [r, -h], [-r, -h]]) +
            b.svgEllipse(k, 0, 0, R, R * 0.3) +
            b.svgEllipse(k, 0, -h, r, r * 0.3) +
            etikett(k, 'r', r + 10, -h, 0) +
            etikett(k, 'R', R + 10, 0, 0) +
            etikett(k, 'h', -R - 12, -h / 2, 90);
    }

    function zeichnePyramide(k, b) {
        const { m } = k;
        const a = m.a;
        const bSeite = m.b || m.a;
        const h = m.h;
        const dx = tiefeVersatz(bSeite * 0.6);
        const out = [];
        out.push(b.svgPolygon(k, [[0, 0], [a, 0], [a + dx[0], dx[1]], [dx[0], dx[1]]]));
        const sx = a / 2 + dx[0] * 0.3;
        const sy = -h + dx[1] * 0.3;
        out.push(b.svgLinie(k, [0, 0], [sx, sy]));
        out.push(b.svgLinie(k, [a, 0], [sx, sy]));
        out.push(b.svgLinie(k, [0, 0], [dx[0], dx[1]]));
        out.push(b.svgLinie(k, [a, 0], [a + dx[0], dx[1]]));
        out.push(b.svgLinie(k, [dx[0], dx[1]], [a + dx[0], dx[1]]));
        return out.join('') +
            etikett(k, 'a', a / 2, 12, 0) +
            etikett(k, 'b', a + 12, dx[1] / 2, 0) +
            etikett(k, 'h', sx + 12, sy / 2, 90);
    }

    function zeichnePyramidenstumpf(k, b) {
        const { m } = k;
        const hatSeiten = typeof m.a1 === 'number' && typeof m.a2 === 'number';
        const a1 = hatSeiten ? m.a1 : Math.sqrt(m.A1);
        const b1 = hatSeiten ? (m.b1 || m.a1) : a1;
        const a2 = hatSeiten ? m.a2 : Math.sqrt(m.A2);
        const b2 = hatSeiten ? (m.b2 || m.a2) : a2;
        const h = m.h;
        const dx = tiefeVersatz(b1 * 0.6);
        const out = [];
        out.push(b.svgPolygon(k, [[0, 0], [a1, 0], [a1 + dx[0], dx[1]], [dx[0], dx[1]]]));
        const ox = (a1 - a2) / 2 + dx[0] * 0.3;
        const oy = -h + dx[1] * 0.3;
        out.push(b.svgPolygon(k, [[ox, oy], [ox + a2, oy], [ox + a2 + dx[0], oy + dx[1]], [ox + dx[0], oy + dx[1]]]));
        out.push(b.svgLinie(k, [0, 0], [ox, oy]));
        out.push(b.svgLinie(k, [a1, 0], [ox + a2, oy]));
        out.push(b.svgLinie(k, [0, 0], [dx[0], dx[1]]));
        out.push(b.svgLinie(k, [a1, 0], [a1 + dx[0], dx[1]]));
        return out.join('') +
            etikett(k, 'a1', a1 / 2, 12, 0) +
            etikett(k, 'a2', ox + a2 / 2, oy - 12, 0) +
            etikett(k, 'h', ox - 12, oy / 2, 90);
    }

    function zeichnePrisma(k, b) {
        const { m } = k;
        const h = m.h;
        const breite = m.a || m.c || m.e || 60;
        const tiefe = m.b || m.d || 20;
        const out = [];
        out.push(b.svgRect(k, 0, 0, breite, h));
        const dx = tiefeVersatz(tiefe);
        out.push(b.svgLinie(k, [0, 0], [dx[0], dx[1]]));
        out.push(b.svgLinie(k, [breite, 0], [breite + dx[0], dx[1]]));
        out.push(b.svgLinie(k, [0, h], [dx[0], h + dx[1]]));
        out.push(b.svgLinie(k, [breite, h], [breite + dx[0], h + dx[1]]));
        return out.join('') +
            etikett(k, 'h', -12, h / 2, 90) +
            etikett(k, 'a', breite / 2, h + 12, 0);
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
        if (k.typ === 'pyramidenstumpf') {
            const m = k.m;
            const hatFlaechen = typeof m.A1 === 'number' && typeof m.A2 === 'number';
            const hatSeiten = typeof m.a1 === 'number' && typeof m.a2 === 'number'
                && typeof m.b1 === 'number' && typeof m.b2 === 'number';
            if (!hatFlaechen && !hatSeiten) {
                throw new Error('Für einen Pyramidenstumpf werden A1 und A2 oder passende Seitenmaße benötigt.');
            }
        }
        const inhalt = fn(k, bausteine);
        const geometrieKeys = ['a', 'b', 'c', 'r', 'R', 's', 'h', 'ha', 'hb', 'a1', 'b1', 'a2', 'b2', 'e', 'f'];
        const maxDim = geometrieKeys.reduce((max, key) => {
            const value = k.m[key];
            return typeof value === 'number' && isFinite(value) ? Math.max(max, value) : max;
        }, 1);
        const faktor = Math.min(1.2, 220 / maxDim);
        return '<g class="mtg-r-koerper" transform="translate(320 350) scale(' + bausteine.zahl2(faktor) + ')">' + inhalt + '</g>';
    }

    return Basis.erzeugeRenderer({
        figur: 'koerper',
        name: 'Koerper',
        masse: MASSE,
        pflichtmasse: typ => ({
            wuerfel: ['a'],
            quader: ['a', 'b', 'c'],
            pyramide: ['a', 'b', 'h'],
            kegel: ['r', 'h'],
            zylinder: ['r', 'h'],
            hohlzylinder: ['r', 'R', 'h'],
            kegelstumpf: ['r', 'R', 'h'],
            pyramidenstumpf: {
                alle: ['h'],
                alternativen: [['A1', 'A2'], ['a1', 'b1', 'a2', 'b2']]
            },
            prisma: ['h'],
            kugel: ['r']
        }[typ] || []),
        hilfslinienSchluessel: HILFSLINIEN_SCHLUESSEL,
        typen: TYPEN,
        zeichne: zeichneKoerper
    });
});
