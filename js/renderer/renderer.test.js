'use strict';

const Base = require('./renderer-base.js');
const Triangle = require('./triangle-renderer.js');
const Quadrilateral = require('./quadrilateral-renderer.js');
const Solid = require('./solid-renderer.js');

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

function noInvalidSvg(svg, name) {
    assert(typeof svg === 'string' && svg.startsWith('<svg'), `${name}: kein SVG`);
    assert(!/NaN|undefined|null/.test(svg), `${name}: ungültiges SVG`);
}

noInvalidSvg(Triangle.zeichneDreieckAlsSvg({
    figur: 'dreieck',
    masse: { a: 5, b: 4, c: 3 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: 'cm' }
}), 'dreieck');

const fettGrossSvg = Triangle.zeichneDreieckAlsSvg({
    figur: 'dreieck',
    masse: { a: 5, b: 4, c: 3 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: 'cm' }
}, { formelsatz: 'klartext', stil: { schriftgroesse: 17, schriftgewicht: 700 } });
noInvalidSvg(fettGrossSvg, 'dreieck-fett-gross');
assert(fettGrossSvg.includes('font-size:17px;font-weight:700'), 'fette, größere Beschriftung fehlt');

const beschriftungOhneWerteSvg = Triangle.zeichneDreieckAlsSvg({
    figur: 'dreieck',
    masse: { a: 5, b: 4, c: 3, alpha: 90, beta: 53.13, gamma: 36.87 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: 'cm' }
}, { formelsatz: 'klartext', zeige: { werte: false } });
noInvalidSvg(beschriftungOhneWerteSvg, 'dreieck-beschriftung-ohne-werte');
assert(!beschriftungOhneWerteSvg.includes(' = '), 'Beschriftung enthält unerwartete Zahlenwerte');

const dreieckWaagerecht = Triangle.zeichneDreieckAlsSvg({
    figur: 'dreieck',
    masse: { a: 5, b: 4, c: 3 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: 'cm' }
}, { seitenbeschriftung: 'waagerecht', formelsatz: 'klartext' });
noInvalidSvg(dreieckWaagerecht, 'dreieck-waagerecht');

const winkelInnenSvg = Triangle.zeichneDreieckAlsSvg({
    figur: 'dreieck',
    masse: { a: 7, b: 5, c: 6 },
    gegeben: {},
    einheit: { laenge: 'cm' }
}, {
    formelsatz: 'klartext',
    zeige: { werte: false },
    winkelbeschriftung: { alpha: { position: 0.5, abstand: 0 } },
    stil: { winkelradius: 20 }
});
noInvalidSvg(winkelInnenSvg, 'dreieck-winkelbeschriftung-innen');
const winkelInnenPunkt = winkelInnenSvg.match(/<polygon[^>]*points="([\d.]+),([\d.]+)/);
const winkelInnenLabel = winkelInnenSvg.match(/<text[^>]*x="([\d.]+)" y="([\d.]+)"[^>]*>α<\/text>/);
assert(winkelInnenPunkt && winkelInnenLabel, 'Innenliegende Winkelbeschriftung fehlt');
const winkelInnenAbstand = Math.hypot(
    Number(winkelInnenLabel[1]) - Number(winkelInnenPunkt[1]),
    Number(winkelInnenLabel[2]) - Number(winkelInnenPunkt[2])
);
assert(winkelInnenAbstand > 0 && winkelInnenAbstand < 13, 'Abstand 0 setzt die Winkelbeschriftung nicht kollisionsfrei innerhalb des Bogens');

const dreieckDrehungen = [
    [1, ['B', 'C', 'A']],
    [2, ['C', 'A', 'B']]
];
for (const [eckendrehung, ecken] of dreieckDrehungen) {
    const svg = Triangle.zeichneDreieckAlsSvg({
        figur: 'dreieck',
        masse: { a: 5, b: 4, c: 3 },
        gegeben: { a: true, b: true, c: true },
        einheit: { laenge: 'cm' }
    }, { eckendrehung, formelsatz: 'klartext', seitenbeschriftung: 'waagerecht' });
    noInvalidSvg(svg, `dreieck-drehung-${eckendrehung}`);
    ecken.forEach(ecke => assert(svg.includes(`>${ecke}</text>`), `dreieck-drehung-${eckendrehung}: Ecke ${ecke} fehlt`));
}

noInvalidSvg(Triangle.zeichneDreieckAlsSvg({
    figur: 'dreieck',
    masse: { a: 5, b: 4, c: 3, alpha: 53.13, beta: 36.87, gamma: 90 },
    gegeben: { a: true, c: true, alpha: true },
    einheit: { laenge: 'cm' }
}, { zeichnungsversatz: { aktiv: true, seed: 1234 }, formelsatz: 'klartext' }), 'dreieck-versatz-nur-gegebene');

const originalGeometrie = {
    figur: 'dreieck',
    masse: { a: 5, b: 4, c: 3 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: 'cm' }
};
const variiertGeometrie = {
    figur: 'dreieck',
    masse: { a: 5.8, b: 4.7, c: 3.5 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: 'cm' }
};
const normalSvg = Triangle.zeichneDreieckAlsSvg(originalGeometrie, { formelsatz: 'klartext' });
const variiertSvg = Triangle.zeichneDreieckAlsSvg(variiertGeometrie, {
    formelsatz: 'klartext',
    beschriftungsmasse: originalGeometrie.masse,
    beschriftungsgegeben: originalGeometrie.gegeben
});
const polygon1 = normalSvg.match(/<polygon[^>]*points="([^"]+)"/)?.[1];
const polygon2 = variiertSvg.match(/<polygon[^>]*points="([^"]+)"/)?.[1];
assert(polygon1 && polygon2 && polygon1 !== polygon2, 'Variierte Geometrie ändert die SVG-Dreieckspunkte');

noInvalidSvg(Quadrilateral.zeichneViereckAlsSvg({
    figur: 'viereck',
    typ: 'rechteck',
    masse: { a: 4, b: 3, c: 4, d: 3, alpha: 90, beta: 90, gamma: 90, delta: 90 },
    gegeben: { a: true, b: true },
    einheit: { laenge: 'cm' }
}), 'viereck');

noInvalidSvg(Quadrilateral.zeichneViereckAlsSvg({
    figur: 'viereck',
    typ: 'rechteck',
    masse: { a: 4, b: 3, c: 4, d: 3, alpha: 90, beta: 90, gamma: 90, delta: 90 },
    gegeben: { a: true, b: true },
    einheit: { laenge: 'cm' }
}, { seitenbeschriftung: 'waagerecht', formelsatz: 'klartext' }), 'viereck-waagerecht');

const rechteckGleicheLaengen = Quadrilateral.zeichneViereckAlsSvg({
    figur: 'viereck',
    typ: 'rechteck',
    masse: { a: 4, b: 3, c: 4, d: 3, alpha: 90, beta: 90, gamma: 90, delta: 90 },
    gegeben: { a: true, b: true, c: true, d: true },
    einheit: { laenge: 'cm' }
}, { formelsatz: 'klartext', gleicheLaengen: true, zeige: { werte: false } });
noInvalidSvg(rechteckGleicheLaengen, 'rechteck-gleiche-laengen');
assert(rechteckGleicheLaengen.includes('>A</text>'), 'Rechteck: erste gleiche Seitenlänge fehlt als A');
assert(rechteckGleicheLaengen.includes('>B</text>'), 'Rechteck: zweite gleiche Seitenlänge fehlt als B');
assert(!rechteckGleicheLaengen.includes('>a</text>') && !rechteckGleicheLaengen.includes('>b</text>'), 'Rechteck: alte Seitenbuchstaben bleiben neben der Gruppierung erhalten');

const quadratGleicheLaengen = Quadrilateral.zeichneViereckAlsSvg({
    figur: 'viereck',
    typ: 'quadrat',
    masse: { a: 4, b: 4, c: 4, d: 4, alpha: 90, beta: 90, gamma: 90, delta: 90 },
    gegeben: { a: true, b: true, c: true, d: true },
    einheit: { laenge: 'cm' }
}, { formelsatz: 'klartext', gleicheLaengen: true, zeige: { werte: false } });
noInvalidSvg(quadratGleicheLaengen, 'quadrat-gleiche-laengen');
assert(quadratGleicheLaengen.includes('>A</text>'), 'Quadrat: Seitenlängen fehlen als gemeinsame Beschriftung A');
assert(!quadratGleicheLaengen.includes('>a</text>') && !quadratGleicheLaengen.includes('>b</text>'), 'Quadrat: alte Seitenbuchstaben bleiben neben der Gruppierung erhalten');

noInvalidSvg(Solid.zeichneKoerperAlsSvg({
    figur: 'koerper',
    typ: 'wuerfel',
    masse: { a: 2 },
    gegeben: { a: true },
    einheit: { laenge: 'cm' }
}, { winkelbeschriftung: {} }), 'koerper');

const koerperVarianten = [
    ['quader', { a: 4, b: 3, c: 2 }],
    ['pyramide', { a: 4, b: 3, h: 5 }],
    ['kegel', { r: 3, h: 5 }],
    ['zylinder', { r: 3, h: 6 }],
    ['hohlzylinder', { r: 2, R: 3, h: 6 }],
    ['kegelstumpf', { r: 2, R: 4, h: 5 }],
    ['pyramidenstumpf', { h: 5, A1: 16, A2: 4 }],
    ['pyramidenstumpf', { h: 5, a1: 4, b1: 3, a2: 2, b2: 1.5 }],
    ['prisma', { h: 6, a: 4, b: 3 }],
    ['kugel', { r: 3 }]
];

for (const [typ, masse] of koerperVarianten) {
    for (const darstellung of ['schraegbild', 'netz', 'zweitafelbild']) {
        noInvalidSvg(Solid.zeichneKoerperAlsSvg({
            figur: 'koerper',
            typ,
            masse,
            gegeben: {},
            einheit: { laenge: 'cm' }
        }, { darstellung }), `${typ}-${darstellung}`);
    }
}

const standardGeometrieVarianten = [
    ['wuerfel', { a: 2 }, { a: 7 }],
    ['quader', { a: 4, b: 3, c: 2 }, { a: 7, b: 5, c: 8 }],
    ['pyramide', { a: 4, b: 3, h: 5 }, { a: 8, b: 6, h: 9 }],
    ['kegel', { r: 2, h: 4 }, { r: 5, h: 8 }],
    ['zylinder', { r: 2, h: 4 }, { r: 5, h: 8 }],
    ['hohlzylinder', { r: 1.5, R: 2.5, h: 4 }, { r: 3, R: 5, h: 8 }],
    ['kegelstumpf', { r: 2, R: 3, h: 4 }, { r: 4, R: 6, h: 8 }],
    ['pyramidenstumpf', { h: 4, a1: 5, b1: 4, a2: 3, b2: 2 }, { h: 8, a1: 9, b1: 7, a2: 5, b2: 3 }],
    ['prisma', { h: 4, a: 5, b: 4, c: 6 }, { h: 8, a: 9, b: 7, c: 10 }],
    ['kugel', { r: 2 }, { r: 5 }]
];

for (const [typ, masse1, masse2] of standardGeometrieVarianten) {
    const zeichne = masse => Solid.zeichneKoerperAlsSvg({
        figur: 'koerper',
        typ,
        masse,
        gegeben: Object.fromEntries(Object.keys(masse).map(key => [key, true])),
        einheit: { laenge: 'cm' }
    }, {
        darstellung: 'schraegbild',
        standardgeometrie: true,
        seitenbeschriftung: 'waagerecht',
        hervorhebung: 'keine',
        farben: { text: '#000000', linie: '#000000', hilfslinie: '#000000' },
        formelsatz: 'klartext'
    });
    const svg1 = zeichne(masse1);
    const svg2 = zeichne(masse2);
    noInvalidSvg(svg1, `standardgeometrie-${typ}-1`);
    noInvalidSvg(svg2, `standardgeometrie-${typ}-2`);
    const geometrie = svg => svg
        .replace(/<text\b[^>]*>[\s\S]*?<\/text>/g, '')
        .replace(/\s+/g, '');
    assert(geometrie(svg1) === geometrie(svg2), `${typ}: Standardgeometrie unterscheidet sich trotz anderer Maße`);
    assert(!svg1.includes('mtg-r-gegeben') && !svg1.includes('mtg-r-berechnet'), `${typ}: Beschriftung ist hervorgehoben`);
    assert(!/<polyline[^>]*transform=/i.test(svg1), `${typ}: Beschriftung oder Geometrie wurde gedreht`);
}

const viereckTypen = [
    'quadrat',
    'rechteck',
    'raute',
    'parallelogramm',
    'drachen',
    'gleichschenkliges-trapez',
    'allgemein'
];

for (const typ of viereckTypen) {
    noInvalidSvg(Quadrilateral.zeichneViereckAlsSvg({
        figur: 'viereck',
        typ,
        masse: { a: 4, b: 3, c: 4, d: 3, alpha: 90, beta: 90, gamma: 90, delta: 90, h: 3, ha: 3, hb: 3, e: 5, f: 5 },
        gegeben: { a: true },
        einheit: { laenge: 'cm' }
    }), `viereck-${typ}`);
}

let fehlendesMassAbgelehnt = false;
try {
    Solid.zeichneKoerperAlsSvg({
        figur: 'koerper',
        typ: 'wuerfel',
        masse: {},
        gegeben: {},
        einheit: {}
    });
} catch (error) {
    fehlendesMassAbgelehnt = /Maß „a“/.test(error.message);
}
assert(fehlendesMassAbgelehnt, 'Fehlendes Körpermaß wurde nicht abgelehnt');

assert(typeof Base.registriereRenderer === 'function', 'registriereRenderer fehlt');
console.log('Renderer-Regressionen: OK');
