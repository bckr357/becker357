/**
 * MTGSolidSolver – Berechnungen für geometrische Körper mit ausführlichem Lösungsweg.
 * 
 * Nutzt MTGSolverBase für gemeinsame Utilities (Formatierung, Schritte, HTML, Optionen).
 * 
 * Einstieg: berechneKoerper(koerper, masse, optionen)
 *   koerper:  'wuerfel' | 'quader' | 'pyramide' | 'kegel' | 'zylinder' | 
 *             'hohlzylinder' | 'kegelstumpf' | 'pyramidenstumpf' | 'prisma' | 'kugel'
 *   masse:    Körpermaße (hängt vom Typ ab, siehe unten)
 *   optionen: { einheit: { laenge, flaeche, volumen }, stellen, zwischenstellen, grundflaeche (nur Prisma) }
 *             zwischenstellen: 2 oder 4 Nachkommastellen für Zwischenergebnisse (Standard 4)
 * 
 * Eingaben pro Körper (genau EINE Variante vollständig angeben):
 * - Würfel:          { a }  |  { V }
 * - Quader:          { a, b, c }  |  { a, b, V }
 * - Pyramide:        { a, b, h }  |  { a, b, ha }  |  { a, b, hb }  |  { a, b, s }  |  { a, b, V }
 * - Kreiskegel:      { r, h }  |  { r, s }  |  { r, V }
 * - Kreiszylinder:   { r, h }  |  { r, V }
 * - Hohlzylinder:    { r, R, h }
 * - Kreiskegelstumpf: { r, R, h }
 * - Pyramidenstumpf: { a1, b1, a2, b2, h } | { a1, a2, h } | { A1, A2, h }
 * - Prisma:          { h, ...grundflaeche }  mit grundflaeche: 'pa'|'tr'|'ra'|'al'
 * - Kugel:           { r }
 * 
 * Ergebnis:
 *   { typ, bezeichnung, einheit, gegeben, masse, volumen, oberflaecheninhalt, schritte, html }
 * 
 * Bereitgestellt über window.MTGSolidSolver bzw. globalThis.MTGSolidSolver und module.exports.
 */

(function (root, factory) {
  const exported = factory();
  root.MTGSolidSolver = exported;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
}(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  // -------------------------------------------------------------------------
  // Basis-Utilities laden
  // -------------------------------------------------------------------------
  const Base = (typeof globalThis !== 'undefined' ? globalThis : window).MTGSolverBase;
  if (!Base) {
    throw new Error('MTGSolverBase nicht gefunden. Bitte solver-base.js vor solid-solver.js laden.');
  }

  const {
    DEG_TO_RAD,
    RAD_TO_DEG,
    EINHEIT_DEFAULT,
    CSS_GEGEBEN,
    CSS_BERECHNET,
    CSS_HILFS,
    CSS_ERGEBNIS,
    bereinige,
    gerundet,
    fmtZahl,
    fmtWert,
    hatWert,
    pruefePositiv,
    istObjekt,
    normalizeOptions,
    createFormatter,
    eq,
    textSchritt,
    abschnitt,
    mitErgebnis,
    schritteZuHtml,
    buildResult,
    validateVariants
  } = Base;

  // Referenz zur zentralen Formatbibliothek (utils.js)
  const formatUtils = (typeof globalThis !== 'undefined' ? globalThis.formatUtils : null)
    || (typeof window !== 'undefined' ? window.formatUtils : null)
    || null;

  // -------------------------------------------------------------------------
  // Körper-spezifische Konstanten & Helfer
  // -------------------------------------------------------------------------
  const GRUNDFLAECHEN_NAMEN = {
    al: 'Allgemeines Dreieck',
    pa: 'Parallelogramm',
    tr: 'Gleichschenkliges Trapez',
    ra: 'Raute'
  };

// Symbol-Funktion für linke Seite von Gleichungen (nur Symbol, keine Formatierung)
  function sym(key) {
    const symMap = {
      a: 'a', b: 'b', c: 'c', d: 'd', h: 'h',
      r: 'r', R: 'R',
      a1: 'a₁', b1: 'b₁', a2: 'a₂', b2: 'b₂',
      ha: 'hₐ', hb: 'hᵦ', hs: 'hₛ',
      'h<sub>a</sub>': 'hₐ', 'h<sub>b</sub>': 'hᵦ',
      'h<sub>b</sub>': 'hᵦ',
      s: 's', V: 'V',
      'A<sub>G</sub>': 'A<sub>G</sub>', 'A<sub>M</sub>': 'A<sub>M</sub>', 'A<sub>O</sub>': 'A<sub>O</sub>',
      'A<sub>o</sub>': 'A<sub>o</sub>', 'A<sub>u</sub>': 'A<sub>u</sub>',
      'A<sub>R</sub>': 'A<sub>R</sub>', 'A<sub>A</sub>': 'A<sub>A</sub>', 'A<sub_I</sub>': 'A<sub_I</sub>',
      'A<sub_1</sub>': 'A<sub_1</sub>', 'A<sub_2</sub>': 'A<sub_2</sub>',
      'u<sub_A</sub>': 'u<sub_A</sub>', 'u<sub_I</sub>': 'u<sub_I</sub>',
      'A<sub_MA</sub>': 'A<sub_MA</sub>', 'A<sub_MI</sub>': 'A<sub_MI</sub>',
      'A<sub_K</sub>': 'A<sub_K</sub>',
      d: 'd', u: 'u', e: 'e', f: 'f', α: 'α', β: 'β', γ: 'γ',
      'd<sub_F</sub>': 'd<sub_F</sub>', 'd<sub_R</sub>': 'd<sub_R</sub>',
      'h<sub_a</sub>': 'h<sub_a</sub>', 'h<sub_b</sub>': 'h<sub_b</sub>',
      'h<sub_b</sub>': 'h<sub_b</sub>',
      'U': 'U',
      'a<sub_1</sub>': 'a<sub_1</sub>', 'b<sub_1</sub>': 'b<sub_1</sub>',
      'a<sub_2</sub>': 'a<sub_2</sub>', 'b<sub_2</sub>': 'b<sub_2</sub>'
    };
    return symMap[key] || key;
  }

// Hilfsfunktion: Erzeugt Formatierer für Formeln (gibt Strings zurück, keine Objekte)
function createStringFormatter(einheit, stellen) {
  const fmt = formatUtils ? formatUtils.createFormatter({ einheit, stellen }) : createFormatter(einheit, stellen);
  return {
    g: (x) => fmt.gVal(x),
    s: (x) => fmt.sVal(x),
    h: (x) => fmt.hVal(x),
    v: (x) => fmt.vVal(x),
    fmtLaenge: (x) => fmt.fmtLaenge(x),
    fmtFlaeche: (x) => fmt.fmtFlaeche(x),
    fmtVolumen: (x) => fmt.fmtVolumen(x),
    fmtWert: (x, u) => fmt.fmtWert(x, u).text,
    FL: fmt.FL,
    LE: fmt.LE,
    VO: fmt.VO
  };
}

  const KOERPER_META = {
    wuerfel: { name: 'Würfel', genitiv: 'des Würfels', felder: ['a', 'V'], pflicht: null, alternativ: ['a', 'V'], hinweis: 'Entweder Kantenlänge a oder Volumen V.', beispiel: { a: 3 } },
    quader: { name: 'Quader', genitiv: 'des Quaders', felder: ['a', 'b', 'c', 'V'], pflicht: ['a', 'b'], alternativ: ['c', 'V'], hinweis: 'Entweder alle drei Kanten oder a, b und das Volumen.', beispiel: { a: 2, b: 3, c: 4 } },
    pyramide: { name: 'Pyramide', genitiv: 'der Pyramide', felder: ['a', 'b', 'h', 'ha', 'hb', 's', 'V'], pflicht: ['a', 'b'], alternativ: ['h', 'ha', 'hb', 's', 'V'], hinweis: 'Grundkanten a, b und eine passende Höhen- oder Volumenangabe.', beispiel: { a: 4, b: 6, h: 5 } },
    kegel: { name: 'Kreiskegel', genitiv: 'des Kreiskegels', felder: ['r', 'h', 's', 'V'], pflicht: ['r'], alternativ: ['h', 's', 'V'], hinweis: 'Radius r und eine zweite geeignete Angabe.', beispiel: { r: 3, h: 4 } },
    zylinder: { name: 'Kreiszylinder', genitiv: 'des Kreiszylinders', felder: ['r', 'h', 'V'], pflicht: ['r'], alternativ: ['h', 'V'], hinweis: 'Radius r und entweder Höhe h oder Volumen V.', beispiel: { r: 3, h: 4 } },
    hohlzylinder: { name: 'Hohlzylinder', genitiv: 'des Hohlzylinders', felder: ['r', 'R', 'h'], pflicht: ['r', 'R', 'h'], alternativ: null, hinweis: 'Innenradius r, Außenradius R und Höhe h.', beispiel: { r: 2, R: 3, h: 4 } },
    kegelstumpf: { name: 'Kreiskegelstumpf', genitiv: 'des Kreiskegelstumpfes', felder: ['r', 'R', 'h'], pflicht: ['r', 'R', 'h'], alternativ: null, hinweis: 'Oberer Radius r, unterer Radius R und Höhe h.', beispiel: { r: 2, R: 4, h: 3 } },
    pyramidenstumpf: { name: 'Pyramidenstumpf', genitiv: 'des Pyramidenstumpfes', felder: ['a1', 'b1', 'a2', 'b2', 'A1', 'A2', 'h'], pflicht: ['h'], alternativ: ['a1', 'a2', 'A1', 'A2'], hinweis: 'Seiten der beiden Rechteckgrundflächen oder Grundflächen A1 und A2.', beispiel: { a1: 6, b1: 4, a2: 3, b2: 2, h: 4 } },
    prisma: { name: 'Prisma', genitiv: 'des Prismas', felder: ['h', 'grundflaeche'], pflicht: ['h', 'grundflaeche'], alternativ: null, hinweis: 'Prismenhöhe h und eine Grundfläche auswählen.', beispiel: { h: 5 } },
    kugel: { name: 'Kugel', genitiv: 'der Kugel', felder: ['r'], pflicht: ['r'], alternativ: null, hinweis: 'Radius r genügt.', beispiel: { r: 3 } }
  };

  const R = DEG_TO_RAD;
  const rad = (g) => g * R;
  const grad = (r) => r * RAD_TO_DEG;

  function gegebenAus(masse, variante) {
    return Object.fromEntries(variante.map((k) => [k, masse[k]]));
  }

  function pruefeWinkel(name, w, max = 180) {
    if (!(w > 0 && w < max)) {
      throw new Error(`Ungültiger Wert für "${name}": Der Winkel muss zwischen 0° und ${max}° liegen.`);
    }
  }

// -------------------------------------------------------------------------
  // 1. Würfel
  // -------------------------------------------------------------------------
  function berechneWuerfel(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const f = createStringFormatter(optionen.einheit, optionen.stellen);
    const variante = validateVariants(masse, [['a'], ['V']], 'Würfel');
    const ausVolumen = variante.includes('V');
    const a = ausVolumen ? Math.cbrt(masse.V) : masse.a;

    const herleitung = ausVolumen
      ? [abschnitt('Kantenlänge a aus dem Volumen', [
          eq(f.h(a), [`∛${f.v(masse.V)}`, `∛(${f.v(masse.V)})`, f.fmtLaenge(a)])
        ])]
      : [];

    const grundflaecheFlaeche = a * a;
    const mantelflaeche = 4 * a * a;
    const oberflaecheninhalt = 6 * a * a;
    const volumen = ausVolumen ? masse.V : a ** 3;
    const flaechendiagonale = a * Math.SQRT2;
    const raumdiagonale = a * Math.sqrt(3);

    const schritte = [
      ...herleitung,
      abschnitt('Weitere Maße des Würfels', [
        textSchritt('Grundfläche, Mantelfläche und Diagonalen aus der Kantenlänge a'),
        eq(f.g('A<sub>G</sub>'), [f.g('a²'), `(${f.g(a)})²`, f.fmtFlaeche(grundflaecheFlaeche)]),
        eq(f.s('A<sub>M</sub>'), [`4 · ${f.g('a²')}`, `4 · (${f.g(a)})²`, f.fmtFlaeche(mantelflaeche)]),
        eq(sym('d<sub>F</sub>'), [`${f.g(a)} · √2`, `${f.g(a)} · √2`, f.fmtLaenge(flaechendiagonale)]),
        eq(sym('d<sub>R</sub>'), [`${f.g(a)} · √3`, `${f.g(a)} · √3`, f.fmtLaenge(raumdiagonale)])
      ]),
      abschnitt('Volumen V', [
        eq(sym('V'), [f.g('a³'), `(${f.g(a)})³`, `${f.g(a)} · ${f.g(a)} · ${f.g(a)}`, f.fmtVolumen(volumen)], true)
      ]),
      abschnitt('Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Der Würfel wird von 6 gleich großen Quadraten begrenzt.'),
        eq(sym('A<sub>O</sub>'), [`6 · ${f.g('a²')}`, `6 · (${f.g(a)})²`, `6 · ${f.fmtWert(grundflaecheFlaeche, f.FL)}`, f.fmtFlaeche(oberflaecheninhalt)], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'wuerfel',
      bezeichnung: KOERPER_META.wuerfel.name,
      einheit: optionen.einheit,
      gegeben: gegebenAus(masse, variante),
      masse: { a, grundflaeche: grundflaecheFlaeche, mantelflaeche, flaechendiagonale, raumdiagonale },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('wuerfel', KOERPER_META.wuerfel.name, gegebenAus(masse, variante), schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 2. Quader
  // -------------------------------------------------------------------------
  function berechneQuader(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const variante = validateVariants(masse, [['a', 'b', 'c'], ['a', 'b', 'V']], 'Quader');
    const ausVolumen = variante.includes('V');
    const { a, b } = masse;
    const c = ausVolumen ? masse.V / (a * b) : masse.c;

    const herleitung = ausVolumen
      ? [abschnitt('Kantenlänge c aus dem Volumen', [
          textSchritt('Grundfläche'),
          eq(gVal('A<sub>G</sub>'), [`${gVal('a')} · ${gVal('b')}`, `${gVal(a)} · ${gVal(b)}`, fmtFlaeche(a * b)]),
          textSchritt('Aus V = A<sub>G</sub> · c folgt'),
          eq(hVal('c'), [`${gVal('V')} : ${gVal('A<sub>G</sub>')}`, `${vVal(masse.V)} : ${fmtFlaeche(a * b)}`, fmtLaenge(c)])
        ])]
      : [];

    const grundflaecheFlaeche = a * b;
    const umfangGrundflaeche = 2 * (a + b);
    const mantelflaeche = umfangGrundflaeche * c;
    const oberflaecheninhalt = 2 * (a * b + a * c + b * c);
    const volumen = ausVolumen ? masse.V : a * b * c;
    const raumdiagonale = Math.hypot(a, b, c);

    const schritte = [
      ...herleitung,
      abschnitt('Weitere Maße des Quaders', [
        textSchritt('Grundfläche, Umfang der Grundfläche, Mantelfläche und Raumdiagonale'),
        eq(gVal('A<sub>G</sub>'), [`${gVal('a')} · ${gVal('b')}`, `${gVal(a)} · ${gVal(b)}`, fmtFlaeche(grundflaecheFlaeche)]),
        eq(sVal('A<sub>M</sub>'), [`2 · (${gVal('a')} + ${gVal('b')}) · ${hVal('c')}`, `2 · (${gVal(a)} + ${gVal(b)}) · ${gVal(c)}`, fmtFlaeche(mantelflaeche)]),
        eq('d', [`√(${gVal('a²')} + ${gVal('b²')} + ${hVal('c²')})`, `√(${fmtZahl(a * a)} ${FL} + ${fmtZahl(b * b)} ${FL} + ${fmtZahl(c * c)} ${FL})`, fmtLaenge(raumdiagonale)])
      ]),
      abschnitt('Volumen V', [
        eq('V', [`${gVal('a')} · ${gVal('b')} · ${hVal('c')}`, `${gVal(a)} · ${gVal(b)} · ${gVal(c)}`, fmtVolumen(volumen)], true)
      ]),
      abschnitt('Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Der Quader hat drei Paare gleich großer Rechtecke.'),
        eq('A<sub>O</sub>', [
          `2 · (${gVal('a')}·${gVal('b')} + ${gVal('a')}·${hVal('c')} + ${gVal('b')}·${hVal('c')})`,
          `2 · (${gVal(a)}·${gVal(b)} + ${gVal(a)}·${gVal(c)} + ${gVal(b)}·${gVal(c)})`,
          `2 · (${fmtZahl(a * b)} ${FL} + ${fmtZahl(a * c)} ${FL} + ${fmtZahl(b * c)} ${FL})`,
          `2 · ${fmtZahl(a * b + a * c + b * c)} ${FL}`,
          fmtFlaeche(oberflaecheninhalt)
        ], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'quader',
      bezeichnung: KOERPER_META.quader.name,
      einheit: optionen.einheit,
      gegeben: gegebenAus(masse, variante),
      masse: { a, b, c, grundflaeche: grundflaecheFlaeche, umfangGrundflaeche, mantelflaeche, raumdiagonale },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('quader', KOERPER_META.quader.name, gegebenAus(masse, variante), schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 3. Pyramide (rechteckige Grundfläche a × b, Höhe h)
  // -------------------------------------------------------------------------
  function berechnePyramide(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const variante = validateVariants(masse, [
      ['a', 'b', 'h'],
      ['a', 'b', 'ha'],
      ['a', 'b', 'hb'],
      ['a', 'b', 's'],
      ['a', 'b', 'V']
    ], 'Pyramide');
    const { a, b } = masse;
    const ausVolumen = variante.includes('V');
    let h;
    let herleitung = [];

    if (variante.includes('h')) {
      h = masse.h;
    } else if (variante.includes('ha')) {
      if (masse.ha <= b / 2) throw new Error('Die Seitenhöhe ha muss größer sein als b/2.');
      h = Math.sqrt(masse.ha * masse.ha - (b * b) / 4);
      herleitung = [abschnitt('Höhe h aus der Seitenhöhe h<sub>a</sub>', [
        textSchritt('Satz des Pythagoras im Dreieck aus h, b/2 und h<sub>a</sub>'),
        eq(hVal('h'), [`√(${sVal('h<sub>a</sub>²')} − (${gVal('b')}/2)²)`, `√((${sVal(masse.ha)})² − (${gVal(b / 2)})²)`, `√(${fmtZahl(masse.ha * masse.ha)} ${FL} − ${fmtZahl((b * b) / 4)} ${FL})`, fmtLaenge(h)])
      ])];
    } else if (variante.includes('hb')) {
      if (masse.hb <= a / 2) throw new Error('Die Seitenhöhe hb muss größer sein als a/2.');
      h = Math.sqrt(masse.hb * masse.hb - (a * a) / 4);
      herleitung = [abschnitt('Höhe h aus der Seitenhöhe h<sub>b</sub>', [
        textSchritt('Satz des Pythagoras im Dreieck aus h, a/2 und h<sub>b</sub>'),
        eq(hVal('h'), [`√(${sVal('h<sub>b</sub>²')} − (${gVal('a')}/2)²)`, `√((${sVal(masse.hb)})² − (${gVal(a / 2)})²)`, `√(${fmtZahl(masse.hb * masse.hb)} ${FL} − ${fmtZahl((a * a) / 4)} ${FL})`, fmtLaenge(h)])
      ])];
    } else if (variante.includes('s')) {
      if (masse.s <= Math.hypot(a, b) / 2) throw new Error('Die Seitenkante s muss größer sein als die halbe Diagonale der Grundfläche.');
      h = Math.sqrt(masse.s * masse.s - (a * a + b * b) / 4);
      herleitung = [abschnitt('Höhe h aus der Seitenkante s', [
        textSchritt('Satz des Pythagoras im Dreieck aus h, halber Grundflächendiagonale und s'),
        eq(hVal('h'), [`√(${sVal('s²')} − (${gVal('a')}/2)² − (${gVal('b')}/2)²)`, `√((${sVal(masse.s)})² − (${gVal(a / 2)})² − (${gVal(b / 2)})²)`, `√(${fmtZahl(masse.s * masse.s)} ${FL} − ${fmtZahl((a * a) / 4)} ${FL} − ${fmtZahl((b * b) / 4)} ${FL})`, fmtLaenge(h)])
      ])];
    } else {
      h = (3 * masse.V) / (a * b);
      herleitung = [abschnitt('Höhe h aus dem Volumen', [
        textSchritt('Grundfläche (Rechteck)'),
        eq(gVal('A<sub>G</sub>'), [`${gVal('a')} · ${gVal('b')}`, `${gVal(a)} · ${gVal(b)}`, fmtFlaeche(a * b)]),
        textSchritt('Aus V = ⅓ · A<sub>G</sub> · h folgt'),
        eq(hVal('h'), [`3 · ${gVal('V')} : ${gVal('A<sub>G</sub>')}`, `3 · ${vVal(masse.V)} : ${fmtFlaeche(a * b)}`, fmtLaenge(h)])
      ])];
    }

    const grundflaecheFlaeche = a * b;
    const ha = Math.hypot(h, b / 2);
    const hb = Math.hypot(h, a / 2);
    const seitenkante = Math.hypot(h, Math.hypot(a, b) / 2);
    const mantelflaeche = a * ha + b * hb;
    const oberflaecheninhalt = grundflaecheFlaeche + mantelflaeche;
    const volumen = ausVolumen ? masse.V : (grundflaecheFlaeche * h) / 3;

    const schritte = [
      ...herleitung,
      abschnitt('Volumen V', [
        textSchritt('Grundfläche (Rechteck)'),
        eq(gVal('A<sub>G</sub>'), [`${gVal('a')} · ${gVal('b')}`, `${gVal(a)} · ${gVal(b)}`, fmtFlaeche(grundflaecheFlaeche)]),
        textSchritt('Volumen der Pyramide'),
        eq('V', [`⅓ · ${gVal('A<sub>G</sub>')} · ${hVal('h')}`, `⅓ · ${fmtZahl(grundflaecheFlaeche)} ${FL} · ${hVal(h)}`, fmtVolumen(volumen)], true)
      ]),
      abschnitt('Seitenhöhen, Seitenkanten und Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Höhe der Seitenflächen über der Kante a'),
        eq(sVal('h<sub>a</sub>'), [`√(${hVal('h²')} + (${gVal('b')}/2)²)`, `√((${hVal(h)})² + (${gVal(b / 2)})²)`, `√(${fmtZahl(h * h)} ${FL} + ${fmtZahl((b * b) / 4)} ${FL})`, fmtLaenge(ha)]),
        textSchritt('Höhe der Seitenflächen über der Kante b'),
        eq(sVal('h<sub>b</sub>'), [`√(${hVal('h²')} + (${gVal('a')}/2)²)`, `√((${hVal(h)})² + (${gVal(a / 2)})²)`, `√(${fmtZahl(h * h)} ${FL} + ${fmtZahl((a * a) / 4)} ${FL})`, fmtLaenge(hb)]),
        textSchritt('Seitenkante s'),
        eq(sVal('s'), [`√(${hVal('h²')} + (${gVal('a')}/2)² + (${gVal('b')}/2)²)`, `√((${hVal(h)})² + (${gVal(a / 2)})² + (${gVal(b / 2)})²)`, fmtLaenge(seitenkante)]),
        textSchritt('Mantel: zwei Paare gleicher Dreiecke'),
        eq(sVal('A<sub>M</sub>'), [`2 · ½ · ${gVal('a')} · ${sVal('h<sub>a</sub>')} + 2 · ½ · ${gVal('b')} · ${sVal('h<sub>b</sub>')}`, `${gVal('a')} · ${sVal('h<sub>a</sub>')} + ${gVal('b')} · ${sVal('h<sub>b</sub>')}`, `${gVal(a)} · ${sVal(ha)} + ${gVal(b)} · ${sVal(hb)}`, fmtFlaeche(mantelflaeche)]),
        textSchritt('Oberflächeninhalt'),
        eq('A<sub>O</sub>', [`${gVal('A<sub>G</sub>')} + ${sVal('A<sub>M</sub>')}`, `${fmtZahl(grundflaecheFlaeche)} ${FL} + ${fmtZahl(mantelflaeche)} ${FL}`, fmtFlaeche(oberflaecheninhalt)], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'pyramide',
      bezeichnung: KOERPER_META.pyramide.name,
      einheit: optionen.einheit,
      gegeben: gegebenAus(masse, variante),
      masse: { a, b, h, grundflaeche: grundflaecheFlaeche, ha, hb, seitenkante, mantelflaeche },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('pyramide', KOERPER_META.pyramide.name, gegebenAus(masse, variante), schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 4. Kreiskegel
  // -------------------------------------------------------------------------
  function berechneKegel(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const variante = validateVariants(masse, [['r', 'h'], ['r', 's'], ['r', 'V']], 'Kreiskegel');
    const { r } = masse;
    const ausVolumen = variante.includes('V');
    let h;
    let herleitung = [];

    if (variante.includes('h')) {
      h = masse.h;
    } else if (variante.includes('s')) {
      if (masse.s <= r) throw new Error('Die Mantellinie s muss größer sein als der Radius r.');
      h = Math.sqrt(masse.s * masse.s - r * r);
      herleitung = [abschnitt('Höhe h aus der Mantellinie s', [
        textSchritt('Satz des Pythagoras im Achsenschnitt (r, h, s)'),
        eq(hVal('h'), [`√(${sVal('s²')} − ${gVal('r²')})`, `√((${sVal(masse.s)})² − (${gVal(r)})²)`, `√(${fmtZahl(masse.s * masse.s)} ${FL} − ${fmtZahl(r * r)} ${FL})`, fmtLaenge(h)])
      ])];
    } else {
      h = (3 * masse.V) / (Math.PI * r * r);
      herleitung = [abschnitt('Höhe h aus dem Volumen', [
        textSchritt('Grundfläche'),
        eq(gVal('A<sub>G</sub>'), [`π · ${gVal('r²')}`, `π · (${gVal(r)})²`, fmtFlaeche(Math.PI * r * r)]),
        textSchritt('Aus V = ⅓ · A<sub>G</sub> · h folgt'),
        eq(hVal('h'), [`3 · ${gVal('V')} : ${gVal('A<sub>G</sub>')}`, `3 · ${vVal(masse.V)} : ${fmtFlaeche(Math.PI * r * r)}`, fmtLaenge(h)])
      ])];
    }

    const durchmesser = 2 * r;
    const umfangGrundkreis = 2 * Math.PI * r;
    const mantellinie = Math.hypot(r, h);
    const sektorwinkelGrad = (360 * r) / mantellinie;
    const grundflaecheFlaeche = Math.PI * r * r;
    const mantelflaeche = Math.PI * r * mantellinie;
    const oberflaecheninhalt = grundflaecheFlaeche + mantelflaeche;
    const volumen = ausVolumen ? masse.V : (grundflaecheFlaeche * h) / 3;

    const schritte = [
      ...herleitung,
      abschnitt('Volumen V', [
        eq('V', [`⅓ · π · ${gVal('r²')} · ${hVal('h')}`, `⅓ · π · (${gVal(r)})² · ${hVal(h)}`, `⅓ · π · ${fmtZahl(r * r)} ${FL} · ${hVal(h)}`, fmtVolumen(volumen)], true)
      ]),
      abschnitt('Mantellinie, weitere Maße und Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Mantellinie s'),
        eq(sVal('s'), [`√(${gVal('r²')} + ${hVal('h²')})`, `√((${gVal(r)})² + (${hVal(h)})²)`, `√(${fmtZahl(r * r)} ${FL} + ${fmtZahl(h * h)} ${FL})`, fmtLaenge(mantellinie)]),
        textSchritt('Durchmesser, Grundkreisumfang und Mittelpunktswinkel des Netzes'),
        eq(gVal('d'), [`2 · ${gVal('r')}`, `2 · ${gVal(r)}`, fmtLaenge(durchmesser)]),
        eq(gVal('u'), [`2 · π · ${gVal('r')}`, `2 · π · ${gVal(r)}`, fmtLaenge(umfangGrundkreis)]),
        eq(sVal('α'), [`360° · ${gVal('r')} : ${sVal('s')}`, `360° · ${fmtZahl(r)} : ${fmtZahl(mantellinie)}`, fmtWert(sektorwinkelGrad, '°')]),
        textSchritt('Grundfläche'),
        eq(gVal('A<sub>G</sub>'), [`π · ${gVal('r²')}`, `π · (${gVal(r)})²`, fmtFlaeche(grundflaecheFlaeche)]),
        textSchritt('Mantelfläche'),
        eq(sVal('A<sub>M</sub>'), [`π · ${gVal('r')} · ${sVal('s')}`, `π · ${gVal(r)} · ${sVal(mantellinie)}`, fmtFlaeche(mantelflaeche)]),
        textSchritt('Oberflächeninhalt'),
        eq('A<sub>O</sub>', [`${gVal('A<sub>G</sub>')} + ${sVal('A<sub>M</sub>')}`, `${fmtZahl(grundflaecheFlaeche)} ${FL} + ${fmtZahl(mantelflaeche)} ${FL}`, fmtFlaeche(oberflaecheninhalt)], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'kegel',
      bezeichnung: KOERPER_META.kegel.name,
      einheit: optionen.einheit,
      gegeben: gegebenAus(masse, variante),
      masse: { r, h, durchmesser, umfangGrundkreis, mantellinie, sektorwinkelGrad, grundflaeche: grundflaecheFlaeche, mantelflaeche },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('kegel', KOERPER_META.kegel.name, gegebenAus(masse, variante), schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 5. Kreiszylinder
  // -------------------------------------------------------------------------
  function berechneZylinder(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const variante = validateVariants(masse, [['r', 'h'], ['r', 'V']], 'Kreiszylinder');
    const { r } = masse;
    const ausVolumen = variante.includes('V');
    const h = ausVolumen ? masse.V / (Math.PI * r * r) : masse.h;

    const herleitung = ausVolumen
      ? [abschnitt('Höhe h aus dem Volumen', [
          textSchritt('Grundfläche'),
          eq(gVal('A<sub>G</sub>'), [`π · ${gVal('r²')}`, `π · (${gVal(r)})²`, fmtFlaeche(Math.PI * r * r)]),
          textSchritt('Aus V = A<sub>G</sub> · h folgt'),
          eq(hVal('h'), [`${gVal('V')} : ${gVal('A<sub>G</sub>')}`, `${vVal(masse.V)} : ${fmtFlaeche(Math.PI * r * r)}`, fmtLaenge(h)])
        ])]
      : [];

    const durchmesser = 2 * r;
    const umfangGrundkreis = 2 * Math.PI * r;
    const grundflaecheFlaeche = Math.PI * r * r;
    const mantelflaeche = 2 * Math.PI * r * h;
    const oberflaecheninhalt = 2 * grundflaecheFlaeche + mantelflaeche;
    const volumen = ausVolumen ? masse.V : grundflaecheFlaeche * h;

    const schritte = [
      ...herleitung,
      abschnitt('Volumen V', [
        eq('V', [`π · ${gVal('r²')} · ${hVal('h')}`, `π · (${gVal(r)})² · ${hVal(h)}`, `π · ${fmtZahl(r * r)} ${FL} · ${hVal(h)}`, fmtVolumen(volumen)], true)
      ]),
      abschnitt('Weitere Maße und Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Durchmesser und Grundkreisumfang'),
        eq(gVal('d'), [`2 · ${gVal('r')}`, `2 · ${gVal(r)}`, fmtLaenge(durchmesser)]),
        eq(gVal('u'), [`2 · π · ${gVal('r')}`, `2 · π · ${gVal(r)}`, fmtLaenge(umfangGrundkreis)]),
        textSchritt('Grund- und Deckfläche (zwei gleiche Kreise)'),
        eq(gVal('A<sub>G</sub>'), [`π · ${gVal('r²')}`, `π · (${gVal(r)})²`, fmtFlaeche(grundflaecheFlaeche)]),
        textSchritt('Mantelfläche (Rechteck mit Umfang 2πr und Höhe h)'),
        eq(sVal('A<sub>M</sub>'), [`2 · π · ${gVal('r')} · ${hVal('h')}`, `2 · π · ${gVal(r)} · ${hVal(h)}`, fmtFlaeche(mantelflaeche)]),
        textSchritt('Oberflächeninhalt'),
        eq('A<sub>O</sub>', [`2 · ${gVal('A<sub>G</sub>')} + ${sVal('A<sub>M</sub>')}`, `2 · ${fmtZahl(grundflaecheFlaeche)} ${FL} + ${fmtZahl(mantelflaeche)} ${FL}`, fmtFlaeche(oberflaecheninhalt)], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'zylinder',
      bezeichnung: KOERPER_META.zylinder.name,
      einheit: optionen.einheit,
      gegeben: gegebenAus(masse, variante),
      masse: { r, h, durchmesser, umfangGrundkreis, grundflaeche: grundflaecheFlaeche, mantelflaeche },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('zylinder', KOERPER_META.zylinder.name, gegebenAus(masse, variante), schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 6. Hohlzylinder
  // -------------------------------------------------------------------------
  function berechneHohlzylinder(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const { r, R, h } = masse;
    pruefePositiv({ r, R, h });
    if (R <= r) throw new Error('Beim Hohlzylinder muss der Außenradius R größer sein als der Innenradius r.');

    const durchmesser = 2 * R;
    const umfangGrundkreisAussen = 2 * Math.PI * R;
    const umfangGrundkreisInnen = 2 * Math.PI * r;
    const grundflaecheAussen = Math.PI * R * R;
    const grundflaecheInnen = Math.PI * r * r;
    const ringflaeche = grundflaecheAussen - grundflaecheInnen;
    const mantelflaecheAussen = 2 * Math.PI * R * h;
    const mantelflaecheInnen = 2 * Math.PI * r * h;
    const mantelflaeche = mantelflaecheAussen + mantelflaecheInnen;
    const oberflaecheninhalt = 2 * ringflaeche + mantelflaeche;
    const volumen = ringflaeche * h;

    const schritte = [
      abschnitt('Volumen V', [
        textSchritt('Grundfläche des Ringes (Außenkreis minus Innenkreis)'),
        eq(gVal('A<sub>R</sub>'), [
          `${gVal('A<sub>A</sub>')} − ${gVal('A<sub>I</sub>')}`,
          `π · ${gVal('R²')} − π · ${gVal('r²')}`,
          `π · (${gVal(R)})² − π · (${gVal(r)})²`,
          `π · ${fmtZahl(R * R)} ${FL} − π · ${fmtZahl(r * r)} ${FL}`,
          fmtFlaeche(ringflaeche)
        ]),
        textSchritt('Volumen des Hohlzylinders'),
        eq('V', [`${gVal('A<sub>R</sub>')} · ${hVal('h')}`, `${fmtWert(ringflaeche, FL, 4)} · ${hVal(h)}`, fmtVolumen(volumen)], true)
      ]),
      abschnitt('Weitere Maße und Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Durchmesser, Umfänge der Grundkreise'),
        eq(gVal('d'), [`2 · ${gVal('R')}`, `2 · ${gVal(R)}`, fmtLaenge(durchmesser)]),
        eq(gVal('u<sub>A</sub>'), [`2 · π · ${gVal('R')}`, `2 · π · ${gVal(R)}`, fmtLaenge(umfangGrundkreisAussen)]),
        eq(gVal('u<sub>I</sub>'), [`2 · π · ${gVal('r')}`, `2 · π · ${gVal(r)}`, fmtLaenge(umfangGrundkreisInnen)]),
        textSchritt('Außen- und Innenmantelfläche'),
        eq(sVal('A<sub>MA</sub>'), [`2 · π · ${gVal('R')} · ${hVal('h')}`, `2 · π · ${gVal(R)} · ${gVal(h)}`, fmtFlaeche(mantelflaecheAussen)]),
        eq(sVal('A<sub>MI</sub>'), [`2 · π · ${gVal('r')} · ${hVal('h')}`, `2 · π · ${gVal(r)} · ${gVal(h)}`, fmtFlaeche(mantelflaecheInnen)]),
        textSchritt('Oberflächeninhalt'),
        eq('A<sub>O</sub>', [
          `2 · ${gVal('A<sub>R</sub>')} + ${sVal('A<sub>MA</sub>')} + ${sVal('A<sub>MI</sub>')}`,
          `2 · ${fmtZahl(ringflaeche)} ${FL} + ${fmtZahl(mantelflaecheAussen)} ${FL} + ${fmtZahl(mantelflaecheInnen)} ${FL}`,
          fmtFlaeche(oberflaecheninhalt)
        ], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'hohlzylinder',
      bezeichnung: KOERPER_META.hohlzylinder.name,
      einheit: optionen.einheit,
      gegeben: { r, R, h },
      masse: { r, R, h, durchmesser, umfangGrundkreisAussen, umfangGrundkreisInnen, grundflaecheAussen, grundflaecheInnen, ringflaeche, mantelflaecheAussen, mantelflaecheInnen, mantelflaeche },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('hohlzylinder', KOERPER_META.hohlzylinder.name, { r, R, h }, schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 7. Kreiskegelstumpf
  // -------------------------------------------------------------------------
  function berechneKegelstumpf(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const { r, R, h } = masse;
    pruefePositiv({ r, R, h });
    if (R <= r) throw new Error('Beim Kreiskegelstumpf muss der untere Radius R größer sein als der obere Radius r.');

    const grundflaecheOben = Math.PI * r * r;
    const grundflaecheUnten = Math.PI * R * R;
    const mantellinie = Math.hypot(R - r, h);
    const mantelflaeche = Math.PI * (r + R) * mantellinie;
    const oberflaecheninhalt = grundflaecheOben + grundflaecheUnten + mantelflaeche;
    const volumen = (Math.PI * h / 3) * (R * R + R * r + r * r);

    const schritte = [
      abschnitt('Volumen V', [
        textSchritt('Grundflächen'),
        eq(gVal('A<sub>o</sub>'), [`π · ${gVal('r²')}`, `π · (${gVal(r)})²`, fmtFlaeche(grundflaecheOben)]),
        eq(gVal('A<sub>u</sub>'), [`π · ${gVal('R²')}`, `π · (${gVal(R)})²`, fmtFlaeche(grundflaecheUnten)]),
        textSchritt('Mantellinie s'),
        eq(sVal('s'), [`√((${gVal('R')} − ${gVal('r')})² + ${hVal('h²')})`, `√((${gVal(R - r)})² + (${gVal(h)})²)`, `√(${fmtZahl((R - r) ** 2)} ${FL} + ${fmtZahl(h * h)} ${FL})`, fmtLaenge(mantellinie)]),
        textSchritt('Volumen des Kegelstumpfes'),
        eq('V', [`⅓ · π · ${hVal('h')} · (${gVal('R²')} + ${gVal('R')}·${gVal('r')} + ${gVal('r²')})`, `⅓ · π · ${hVal(h)} · (${fmtZahl(R * R)} ${FL} + ${fmtZahl(R * r)} ${FL} + ${fmtZahl(r * r)} ${FL})`, fmtVolumen(volumen)], true)
      ]),
      abschnitt('Mantelfläche und Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Mantelfläche (Ableitung aus dem Kegelstumpf-Mantel)'),
        eq(sVal('A<sub>M</sub>'), [`π · (${gVal('r')} + ${gVal('R')}) · ${sVal('s')}`, `π · (${gVal(r)} + ${gVal(R)}) · ${sVal(mantellinie)}`, fmtFlaeche(mantelflaeche)]),
        textSchritt('Oberflächeninhalt'),
        eq('A<sub>O</sub>', [`${gVal('A<sub>o</sub>')} + ${gVal('A<sub>u</sub>')} + ${sVal('A<sub>M</sub>')}`, `${fmtZahl(grundflaecheOben)} ${FL} + ${fmtZahl(grundflaecheUnten)} ${FL} + ${fmtZahl(mantelflaeche)} ${FL}`, fmtFlaeche(oberflaecheninhalt)], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'kegelstumpf',
      bezeichnung: KOERPER_META.kegelstumpf.name,
      einheit: optionen.einheit,
      gegeben: { r, R, h },
      masse: { r, R, h, grundflaecheOben, grundflaecheUnten, mantellinie, mantelflaeche },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('kegelstumpf', KOERPER_META.kegelstumpf.name, { r, R, h }, schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 8. Pyramidenstumpf
  // -------------------------------------------------------------------------
  function berechnePyramidenstumpf(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const { A1, A2, h, a1, b1, a2, b2 } = masse;
    const hatSeiten = a1 !== undefined || a2 !== undefined;

    if (!hatSeiten) {
      pruefePositiv({ A1, A2, h });
      if (A2 >= A1) throw new Error('Beim Pyramidenstumpf muss die obere Grundfläche A2 kleiner sein als die untere Grundfläche A1.');
      const mittel = Math.sqrt(A1 * A2);
      const volumen = (h / 3) * (A1 + mittel + A2);
      const schritte = [
        abschnitt('Volumen V', [
          textSchritt('Geometrisches Mittel der Grundflächen'),
          eq('√(A<sub>1</sub> · A<sub>2</sub>)', [`√(${fmtZahl(A1)} ${FL} · ${fmtZahl(A2)} ${FL})`, fmtFlaeche(mittel)]),
          textSchritt('Volumen des Pyramidenstumpfes'),
          eq('V', [`⅓ · ${hVal('h')} · (A<sub>1</sub> + √(A<sub>1</sub> · A<sub_2</sub>) + A<sub>2</sub>)`, `⅓ · ${hVal(h)} · (${fmtZahl(A1)} ${FL} + ${fmtFlaeche(mittel, 4)} + ${fmtZahl(A2)} ${FL})`, fmtVolumen(volumen)], true)
        ])
      ];
      return buildResult({
        figur: 'koerper',
        typ: 'pyramidenstumpf',
        bezeichnung: KOERPER_META.pyramidenstumpf.name,
        einheit: optionen.einheit,
        gegeben: { h },
        masse: { A1, A2, h, geometrischesMittel: mittel },
        volumen,
        oberflaecheninhalt: null,
        schritte,
        html: schritteZuHtml('pyramidenstumpf', KOERPER_META.pyramidenstumpf.name, { h }, schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
      });
    }

    const _b1 = b1 ?? a1;
    const _b2 = b2 ?? a2;
    pruefePositiv({ a1, b1: _b1, a2, b2: _b2, h });
    if (a2 >= a1 || _b2 >= _b1) throw new Error('Beim Pyramidenstumpf muss die obere Grundfläche kleiner sein als die untere (a2 < a1 und b2 < b1).');
    if (Math.abs(a2 * _b1 - a1 * _b2) > 1e-9 * a1 * _b1) throw new Error('Die obere Grundfläche muss zur unteren ähnlich sein (a2 : a1 = b2 : b1).');

    const A1g = a1 * _b1;
    const A2g = a2 * _b2;
    const mittel = Math.sqrt(A1g * A2g);
    const volumen = (h / 3) * (A1g + mittel + A2g);
    const hsa = Math.hypot(h, (_b1 - _b2) / 2);
    const hsb = Math.hypot(h, (a1 - a2) / 2);
    const seitenkante = Math.hypot(h, Math.hypot(a1 - a2, _b1 - _b2) / 2);
    const mantelflaeche = (a1 + a2) * hsa + (_b1 + _b2) * hsb;
    const oberflaecheninhalt = A1g + A2g + mantelflaeche;
    const U = FL;

    const schritte = [
      abschnitt('Volumen V', [
        textSchritt('Untere und obere Grundfläche (Rechtecke)'),
        eq(gVal('A<sub>1</sub>'), [`${gVal('a<sub>1</sub>')} · ${gVal('b<sub_1</sub>')}`, `${gVal(a1)} · ${gVal(_b1)}`, fmtFlaeche(A1g)]),
        eq(gVal('A<sub_2</sub>'), [`${gVal('a<sub_2</sub>')} · ${gVal('b<sub_2</sub>')}`, `${gVal(a2)} · ${gVal(_b2)}`, fmtFlaeche(A2g)]),
        textSchritt('Volumen des Pyramidenstumpfes'),
        eq('V', [
          `⅓ · ${hVal('h')} · (A<sub_1</sub> + √(A<sub_1</sub> · A<sub_2</sub>) + A<sub_2</sub>)`,
          `⅓ · ${hVal(h)} · (${fmtZahl(A1g)} ${U} + √(${fmtZahl(A1g)} ${U} · ${fmtZahl(A2g)} ${U}) + ${fmtZahl(A2g)} ${U})`,
          `⅓ · ${hVal(h)} · (${fmtZahl(A1g)} ${U} + ${fmtFlaeche(mittel, 4)} + ${fmtZahl(A2g)} ${U})`,
          fmtVolumen(volumen)
        ], true)
      ]),
      abschnitt('Seitenhöhen, Seitenkante und Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Höhe der Trapeze über den Kanten a (h<sub>a</sub>) und b (h<sub>b</sub>)'),
        eq(sVal('h<sub>a</sub>'), [`√(${hVal('h²')} + ((${gVal('b<sub_1</sub>')} − ${gVal('b<sub_2</sub>')})/2)²)`, `√((${hVal(h)})² + (${gVal((_b1 - _b2) / 2)})²)`, fmtLaenge(hsa)]),
        eq(sVal('h<sub_b</sub>'), [`√(${hVal('h²')} + ((${gVal('a<sub_1</sub>')} − ${gVal('a<sub_2</sub>')})/2)²)`, `√((${hVal(h)})² + (${gVal((a1 - a2) / 2)})²)`, fmtLaenge(hsb)]),
        textSchritt('Seitenkante s'),
        eq(sVal('s'), [`√(${hVal('h²')} + ((${gVal('a<sub_1</sub>')} − ${gVal('a<sub_2</sub>')})/2)² + ((${gVal('b<sub_1</sub>')} − ${gVal('b<sub_2</sub>')})/2)²)`, fmtLaenge(seitenkante)]),
        textSchritt('Mantel: zwei Paare gleicher Trapeze'),
        eq(sVal('A<sub>M</sub>'), [`(${gVal('a<sub_1</sub>')} + ${gVal('a<sub_2</sub>')}) · ${sVal('h<sub>a</sub>')} + (${gVal('b<sub_1</sub>')} + ${gVal('b<sub_2</sub>')}) · ${sVal('h<sub_b</sub>')}`, `(${gVal(a1)} + ${gVal(a2)}) · ${sVal(hsa)} + (${gVal(_b1)} + ${gVal(_b2)}) · ${sVal(hsb)}`, fmtFlaeche(mantelflaeche)]),
        textSchritt('Oberflächeninhalt'),
        eq('A<sub>O</sub>', [`${gVal('A<sub_1</sub>')} + ${gVal('A<sub_2</sub>')} + ${sVal('A<sub>M</sub>')}`, `${fmtZahl(A1g)} ${U} + ${fmtZahl(A2g)} ${U} + ${fmtZahl(mantelflaeche)} ${U}`, fmtFlaeche(oberflaecheninhalt)], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'pyramidenstumpf',
      bezeichnung: KOERPER_META.pyramidenstumpf.name,
      einheit: optionen.einheit,
      gegeben: { a1, b1: _b1, a2, b2: _b2, h },
      masse: { a1, b1: _b1, a2, b2: _b2, h, grundflaecheUnten: A1g, grundflaecheOben: A2g, hsa, hsb, seitenkante, mantelflaeche },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('pyramidenstumpf', KOERPER_META.pyramidenstumpf.name, { a1, b1: _b1, a2, b2: _b2, h }, schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 9. Prisma
  // -------------------------------------------------------------------------
  function berechnePrisma(grundflaeche, masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    if (!GRUNDFLAECHEN_NAMEN[grundflaeche]) throw new Error(`Unbekannte Grundfläche für Prisma: "${grundflaeche}".`);
    if (!masse || typeof masse !== 'object') throw new Error('Für das Prisma werden positive Maße als Objekt erwartet.');
    pruefePositiv({ h: masse.h });
    const h = masse.h;

    let variante;
    let grundText;
    let grundflaecheFlaeche;
    let umfangGrundflaeche;
    let weitereMasse;
    const grundSchritte = [];
    let formelGrund;
    let formelUmfang;
    const D = '°';

    if (grundflaeche === 'pa') {
      variante = validateVariants(masse, [['a', 'b', 'ha'], ['a', 'b', 'alpha']], 'Dreieckiges Prisma');
      const { a, b } = masse;
      let ha, alpha;
      if (variante.includes('ha')) {
        ha = masse.ha;
        if (ha > b * (1 + 1e-12)) throw new Error('Beim Parallelogramm darf die Höhe ha nicht größer sein als die Seite b.');
        alpha = grad(Math.asin(Math.min(1, ha / b)));
        grundSchritte.push(textSchritt('Spitzer Winkel α zwischen den Seiten a und b'), eq(sVal('α'), [`sin⁻¹(${gVal('h<sub>a</sub>')} : ${gVal('b')})`, `sin⁻¹(${gVal(ha)} : ${gVal(b)})`, fmtWert(alpha, D)]));
      } else {
        alpha = masse.alpha;
        pruefeWinkel('alpha', alpha);
        ha = b * Math.sin(rad(alpha));
        grundSchritte.push(textSchritt('Höhe h<sub>a</sub> aus Seite b und Winkel α'), eq(gVal('h<sub>a</sub>'), [`${gVal('b')} · sin(${sVal('α')})`, `${gVal(b)} · sin(${fmtZahl(alpha)}${D})`, fmtLaenge(ha)]));
      }
      const beta = 180 - alpha;
      grundSchritte.push(textSchritt('Gegenwinkel β'), eq(sVal('β'), [`180${D} − ${sVal('α')}`, `180${D} − ${fmtZahl(alpha)}${D}`, fmtWert(beta, D)]));
      grundText = 'Parallelogramm';
      grundflaecheFlaeche = a * ha;
      umfangGrundflaeche = 2 * (a + b);
      formelGrund = [`${gVal('a')} · ${gVal('h<sub>a</sub>')}`, `${gVal(a)} · ${gVal(ha)}`, fmtFlaeche(grundflaecheFlaeche)];
      formelUmfang = [`2 · (${gVal('a')} + ${gVal('b')})`, `2 · (${gVal(a)} + ${gVal(b)})`, fmtLaenge(umfangGrundflaeche)];
      weitereMasse = { a, b, ha, alpha, beta };
    } else if (grundflaeche === 'tr') {
      variante = validateVariants(masse, [['a', 'c', 'ha'], ['a', 'c', 'alpha']], 'Trapezförmiges Prisma');
      const { a, c } = masse;
      if (a <= c) throw new Error('Beim gleichschenkligen Trapez muss a die längere (untere) Grundseite sein: a > c.');
      const halbDiff = (a - c) / 2;
      let ha, alpha;
      if (variante.includes('ha')) {
        ha = masse.ha;
        alpha = grad(Math.atan2(ha, halbDiff));
        grundSchritte.push(textSchritt('Basiswinkel α an der Grundseite a'), eq(sVal('α'), [`tan⁻¹(${gVal('h<sub>a</sub>')} : ((${gVal('a')} − ${gVal('c')})/2))`, `tan⁻¹(${gVal(ha)} : ${gVal(halbDiff)})`, fmtWert(alpha, D)]));
      } else {
        alpha = masse.alpha;
        pruefeWinkel('alpha', alpha, 90);
        ha = halbDiff * Math.tan(rad(alpha));
        grundSchritte.push(textSchritt('Höhe h<sub>a</sub> aus dem Basiswinkel α'), eq(gVal('h<sub>a</sub>'), [`((${gVal('a')} − ${gVal('c')})/2) · tan(${sVal('α')})`, `${gVal(halbDiff)} · tan(${fmtZahl(alpha)}${D})`, fmtLaenge(ha)]));
      }
      const d = Math.hypot(halbDiff, ha);
      const beta = 180 - alpha;
      grundSchritte.push(textSchritt('Schenkel d'), eq(sVal('d'), [`√(((${gVal('a')} − ${gVal('c')})/2)² + ${gVal('h<sub_a</sub>²')})`, `√((${gVal(halbDiff)})² + (${gVal(ha)})²)`, fmtLaenge(d)]), textSchritt('Winkel β an der Grundseite c'), eq(sVal('β'), [`180${D} − ${sVal('α')}`, `180${D} − ${fmtZahl(alpha)}${D}`, fmtWert(beta, D)]));
      grundText = 'Gleichschenkliges Trapez';
      grundflaecheFlaeche = ((a + c) / 2) * ha;
      umfangGrundflaeche = a + c + 2 * d;
      formelGrund = [`½ · (${gVal('a')} + ${gVal('c')}) · ${gVal('h<sub_a</sub>')}`, `½ · (${gVal(a)} + ${gVal(c)}) · ${gVal(ha)}`, fmtFlaeche(grundflaecheFlaeche)];
      formelUmfang = [`${gVal('a')} + ${gVal('c')} + 2 · ${sVal('d')}`, `${gVal(a)} + ${gVal(c)} + 2 · ${sVal(d)}`, fmtLaenge(umfangGrundflaeche)];
      weitereMasse = { a, c, ha, d, alpha, beta };
    } else if (grundflaeche === 'al') {
      const TriangleSolver = globalThis.MTGTriangleSolver;
      if (!TriangleSolver) throw new Error('Der TriangleSolver (triangle-solver.js) ist nicht verfügbar. Bitte laden Sie triangle-solver.js vor solid-solver.js.');
      const DREIECK_KEYS = ['a', 'b', 'c', 'al', 'be', 'ga', 'alpha', 'beta', 'gamma', 'ha', 'hb', 'hc'];
      const triangleInputs = {};
      for (const key of DREIECK_KEYS) if (hatWert(masse[key])) triangleInputs[key] = masse[key];
      variante = Object.keys(triangleInputs);

      const einheitDreieck = ['mm', 'cm', 'dm', 'm', 'km'].includes(einheit.laenge) ? einheit : { laenge: '', flaeche: '', volumen: '' };
      const dreieck = TriangleSolver.berechneDreieck(triangleInputs, {
        einheit: einheitDreieck,
        stellen: 2,
        zwischenstellen: optionen.zwischenstellen ?? 4,
        mehrdeutigErlaubt: false
      });
      if (!(Number.isFinite(dreieck.flaecheninhalt) && dreieck.flaecheninhalt > 0 && Number.isFinite(dreieck.umfang))) throw new Error('Das Dreieck konnte nicht berechnet werden.');

      grundflaecheFlaeche = dreieck.flaecheninhalt;
      umfangGrundflaeche = dreieck.umfang;

      for (const sec of dreieck.schritte) {
        if (sec.titel === 'Umfang u') continue;
        for (const el of sec.elemente) {
          grundSchritte.push(el.typ === 'gleichung' ? { ...el, zeilen: el.zeilen.map(z => ({ ...z, ergebnis: false })) } : el);
        }
      }

      grundText = 'Allgemeines Dreieck';
      formelGrund = [fmtFlaeche(grundflaecheFlaeche)];
      formelUmfang = [fmtLaenge(umfangGrundflaeche)];
      const { a: da, b: db, c: dc } = dreieck.masse;
      if ([da, db, dc].every(Number.isFinite)) {
        formelUmfang = [`${gVal('a')} + ${gVal('b')} + ${gVal('c')}`, `${gVal(da)} + ${gVal(db)} + ${gVal(dc)}`, fmtLaenge(umfangGrundflaeche)];
      }
      weitereMasse = { ...dreieck.masse };
    } else {
      // 'ra' Raute
      variante = validateVariants(masse, [['e', 'f'], ['a', 'alpha']], 'Rautenförmiges Prisma');
      let e, f, a, alpha;
      if (variante.includes('e')) {
        e = masse.e; f = masse.f;
        a = Math.hypot(e / 2, f / 2);
        alpha = 2 * grad(Math.atan2(f, e));
        grundSchritte.push(textSchritt('Seitenlänge a'), eq(gVal('a'), [`√((${gVal('e')}/2)² + (${gVal('f')}/2)²)`, `√((${gVal(e / 2)})² + (${gVal(f / 2)})²)`, fmtLaenge(a)]), textSchritt('Winkel α (wird von der Diagonale e halbiert)'), eq(sVal('α'), [`2 · tan⁻¹(${gVal('f')} : ${gVal('e')})`, `2 · tan⁻¹(${gVal(f)} : ${gVal(e)})`, fmtWert(alpha, D)]));
      } else {
        a = masse.a; alpha = masse.alpha;
        pruefeWinkel('alpha', alpha);
        e = 2 * a * Math.cos(rad(alpha / 2));
        f = 2 * a * Math.sin(rad(alpha / 2));
        grundSchritte.push(textSchritt('Diagonalen e (halbiert den Winkel α) und f'), eq(gVal('e'), [`2 · ${gVal('a')} · cos(${sVal('α')}/2)`, `2 · ${gVal(a)} · cos(${fmtZahl(alpha / 2)}${D})`, fmtLaenge(e)]), eq(gVal('f'), [`2 · ${gVal('a')} · sin(${sVal('α')}/2)`, `2 · ${gVal(a)} · sin(${fmtZahl(alpha / 2)}${D})`, fmtLaenge(f)]));
      }
      const beta = 180 - alpha;
      grundSchritte.push(textSchritt('Gegenwinkel β'), eq(sVal('β'), [`180${D} − ${sVal('α')}`, `180${D} − ${fmtZahl(alpha)}${D}`, fmtWert(beta, D)]));
      grundText = 'Raute';
      grundflaecheFlaeche = (e * f) / 2;
      umfangGrundflaeche = 4 * a;
      formelGrund = [`½ · ${gVal('e')} · ${gVal('f')}`, `½ · ${gVal(e)} · ${gVal(f)}`, fmtFlaeche(grundflaecheFlaeche)];
      formelUmfang = [`4 · ${gVal('a')}`, `4 · ${gVal(a)}`, fmtLaenge(umfangGrundflaeche)];
      weitereMasse = { a, e, f, alpha, beta };
    }

    const mantelflaeche = umfangGrundflaeche * h;
    const oberflaecheninhalt = 2 * grundflaecheFlaeche + mantelflaeche;
    const volumen = grundflaecheFlaeche * h;

    const schritte = [
      abschnitt(`Grundfläche A<sub>G</sub> (${grundText})`, [...grundSchritte, eq(gVal('A<sub>G</sub>'), formelGrund)]),
      abschnitt('Volumen V', [eq('V', [`${gVal('A<sub>G</sub>')} · ${hVal('h')}`, `${fmtZahl(grundflaecheFlaeche)} ${FL} · ${hVal(h)}`, fmtVolumen(volumen)], true)]),
      abschnitt('Oberflächeninhalt A<sub>O</sub>', [
        textSchritt('Umfang der Grundfläche'),
        eq(gVal('U'), formelUmfang),
        textSchritt('Mantelfläche (Rechtecke nebeneinander)'),
        eq(sVal('A<sub>M</sub>'), [`${gVal('U')} · ${hVal('h')}`, `${fmtZahl(umfangGrundflaeche)} ${LE} · ${hVal(h)}`, fmtFlaeche(mantelflaeche)]),
        textSchritt('Oberflächeninhalt'),
        eq('A<sub>O</sub>', [`2 · ${gVal('A<sub_G</sub>')} + ${sVal('A<sub_M</sub>')}`, `2 · ${fmtZahl(grundflaecheFlaeche)} ${FL} + ${fmtZahl(mantelflaeche)} ${FL}`, fmtFlaeche(oberflaecheninhalt)], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'prisma',
      bezeichnung: KOERPER_META.prisma.name,
      einheit: optionen.einheit,
      gegeben: { ...gegebenAus(masse, variante), h },
      masse: { ...weitereMasse, h, grundflaeche: grundflaecheFlaeche, umfangGrundflaeche, mantelflaeche },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('prisma', KOERPER_META.prisma.name, { ...gegebenAus(masse, variante), h }, schritte, { grundflaeche, einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // 10. Kugel
  // -------------------------------------------------------------------------
  function berechneKugel(masse, optionen) {
    const { einheit, FL, LE, VO, stellen, fmtLaenge, fmtFlaeche, fmtVolumen, gVal, sVal, hVal, vVal } = 
      createFormatter(optionen.einheit, optionen.stellen);
    const { r } = masse;
    pruefePositiv({ r });

    const durchmesser = 2 * r;
    const grosskreisUmfang = 2 * Math.PI * r;
    const grosskreisFlaeche = Math.PI * r * r;
    const volumen = (4 / 3) * Math.PI * r ** 3;
    const oberflaecheninhalt = 4 * Math.PI * r * r;

    const schritte = [
      abschnitt('Weitere Maße der Kugel', [
        textSchritt('Durchmesser, Großkreisumfang und Großkreisfläche'),
        eq(gVal('d'), [`2 · ${gVal('r')}`, `2 · ${gVal(r)}`, fmtLaenge(durchmesser)]),
        eq(gVal('u'), [`2 · π · ${gVal('r')}`, `2 · π · ${gVal(r)}`, fmtLaenge(grosskreisUmfang)]),
        eq(gVal('A<sub>K</sub>'), [`π · ${gVal('r²')}`, `π · (${gVal(r)})²`, fmtFlaeche(grosskreisFlaeche)])
      ]),
      abschnitt('Volumen V', [
        eq('V', [`(4/3) · π · ${gVal('r³')}`, `(4/3) · π · (${gVal(r)})³`, `(4/3) · π · ${fmtZahl(r ** 3)} ${VO}`, fmtVolumen(volumen)], true)
      ]),
      abschnitt('Oberflächeninhalt A<sub>O</sub>', [
        eq('A<sub>O</sub>', [`4 · π · ${gVal('r²')}`, `4 · π · (${gVal(r)})²`, `4 · π · ${fmtZahl(r * r)} ${FL}`, fmtFlaeche(oberflaecheninhalt)], true)
      ])
    ];

    return buildResult({
      figur: 'koerper',
      typ: 'kugel',
      bezeichnung: KOERPER_META.kugel.name,
      einheit: optionen.einheit,
      gegeben: { r },
      masse: { r, durchmesser, grosskreisUmfang, grosskreisFlaeche },
      volumen,
      oberflaecheninhalt,
      schritte,
      html: schritteZuHtml('kugel', KOERPER_META.kugel.name, { r }, schritte, { einheit: optionen.einheit, stellen: optionen.stellen, given: optionen.given })
    });
  }

  // -------------------------------------------------------------------------
  // Zentrale Einstiegsfunktionen
  // -------------------------------------------------------------------------
  function berechneKoerper(koerper, masse, optionen = {}) {
    if (!masse || typeof masse !== 'object') throw new Error('Die Körpermaße müssen als Objekt mit positiven Zahlen übergeben werden.');
    if (!optionen || typeof optionen !== 'object') throw new Error('Die Körperoptionen müssen als Objekt übergeben werden.');

    const opt = normalizeOptions(optionen);
    if (!KOERPER_META[koerper]) throw new Error(`Unbekannter Körper: "${koerper}".`);
    const allowed = new Set(KOERPER_META[koerper].felder);
    if (koerper === 'prisma') {
      const gf = opt.grundflaeche ?? masse.grundflaeche;
      if (gf) {
        const gfKeys = {
          pa: ['a', 'b', 'ha', 'alpha', 'h'],
          tr: ['a', 'c', 'ha', 'alpha', 'h'],
          ra: ['e', 'f', 'a', 'alpha', 'h'],
          al: ['a', 'b', 'c', 'al', 'be', 'ga', 'alpha', 'beta', 'gamma', 'ha', 'hb', 'hc', 'h']
        }[gf];
        if (gfKeys) gfKeys.forEach(k => allowed.add(k));
      }
    }
    for (const key of Object.keys(masse)) {
      if (!allowed.has(key) && key !== 'grundflaeche') {
        throw new Error(`Unbekannte Angabe "${key}" für "${KOERPER_META[koerper].name}". Erlaubt sind: ${[...allowed].join(', ')}.`);
      }
    }
    const extra = {
      einheit: opt.einheit,
      stellen: opt.stellen,
      zwischenstellen: opt.zwischenstellen,
      given: opt.given,
      mehrdeutigErlaubt: opt.mehrdeutigErlaubt,
      alleHoehen: opt.alleHoehen,
      inlineStil: opt.inlineStil,
      grundflaeche: opt.grundflaeche
    };

    switch (koerper) {
      case 'wuerfel': return berechneWuerfel(masse, extra);
      case 'quader': return berechneQuader(masse, extra);
      case 'pyramide': return berechnePyramide(masse, extra);
      case 'kegel': return berechneKegel(masse, extra);
      case 'zylinder': return berechneZylinder(masse, extra);
      case 'hohlzylinder': return berechneHohlzylinder(masse, extra);
      case 'kegelstumpf': return berechneKegelstumpf(masse, extra);
      case 'pyramidenstumpf': return berechnePyramidenstumpf(masse, extra);
      case 'prisma': {
        const gf = opt.grundflaeche ?? masse.grundflaeche;
        if (!gf) throw new Error(`Bitte eine Grundfläche für das Prisma wählen: ${Object.keys(GRUNDFLAECHEN_NAMEN).join(', ')}.`);
        return berechnePrisma(gf, masse, extra);
      }
      case 'kugel': return berechneKugel(masse, extra);
      default: throw new Error(`Unbekannter Körper: "${koerper}".`);
    }
  }

  // Einheits-Alias für Konsistenz mit anderen Solvern
  function berechne(typ, masse, optionen = {}) {
    return berechneKoerper(typ, masse, optionen);
  }

  const api = {
    berechneKoerper,
    berechne,
    berechneWuerfel: (m, o) => berechneKoerper('wuerfel', m, o),
    berechneQuader: (m, o) => berechneKoerper('quader', m, o),
    berechnePyramide: (m, o) => berechneKoerper('pyramide', m, o),
    berechneKegel: (m, o) => berechneKoerper('kegel', m, o),
    berechneZylinder: (m, o) => berechneKoerper('zylinder', m, o),
    berechneHohlzylinder: (m, o) => berechneKoerper('hohlzylinder', m, o),
    berechneKegelstumpf: (m, o) => berechneKoerper('kegelstumpf', m, o),
    berechnePyramidenstumpf: (m, o) => berechneKoerper('pyramidenstumpf', m, o),
    berechnePrisma: (gf, m, o) => berechneKoerper('prisma', m, { ...(o || {}), grundflaeche: gf }),
    berechneKugel: (m, o) => berechneKoerper('kugel', m, o),
    schritteZuHtml,
    typen: KOERPER_META,
    grundflaechenNamen: GRUNDFLAECHEN_NAMEN
  };

  return api;
}));