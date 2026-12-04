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

const dreieckWaagerecht = Triangle.zeichneDreieckAlsSvg({
    figur: 'dreieck',
    masse: { a: 5, b: 4, c: 3 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: 'cm' }
}, { seitenbeschriftung: 'waagerecht', formelsatz: 'klartext' });
noInvalidSvg(dreieckWaagerecht, 'dreieck-waagerecht');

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
