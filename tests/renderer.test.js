"use strict";

import "../js/renderer/renderer-base.js";
import "../js/renderer/triangle-renderer.js";
import "../js/renderer/quadrilateral-renderer.js";
import "../js/renderer/solid-renderer.js";
import "../js/renderer/circle-renderer.js";
import "../js/solver/solver-base.js";
import "../js/solver/triangle-solver.js";
import "../js/solver/quadrilateral-solver.js";
import "../js/solver/solid-solver.js";
import "../js/solver/circle-solver.js";

const {
  MTGRendererBase: Base,
  MTGTriangleRenderer: Triangle,
  MTGQuadrilateralRenderer: Quadrilateral,
  MTGKoerperRenderer: Solid,
  MTGSolidSolver: Solver,
  MTGCircleRenderer: Circle,
  MTGCircleSolver: CircleSolver,
} = globalThis;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function noInvalidSvg(svg, name) {
  assert(
    typeof svg === "string" && svg.startsWith("<svg"),
    `${name}: kein SVG`,
  );
  assert(!/NaN|undefined|null/.test(svg), `${name}: ungültiges SVG`);
}

noInvalidSvg(
  Triangle.zeichneAlsSvg({
    figur: "dreieck",
    get zeichnungsmasse() { return this.masse; },
    masse: { a: 5, b: 4, c: 3 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: "cm" },
  }),
  "dreieck",
);

const fettGrossSvg = Triangle.zeichneAlsSvg(
  {
    figur: "dreieck",
    get zeichnungsmasse() { return this.masse; },
    masse: { a: 5, b: 4, c: 3 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: "cm" },
  },
  { formelsatz: "html", stil: { schriftgroesse: 17, schriftgewicht: 700 } },
);
noInvalidSvg(fettGrossSvg, "dreieck-fett-gross");
assert(
  fettGrossSvg.includes("font-size:17px;font-weight:700"),
  "fette, größere Beschriftung fehlt",
);

const beschriftungOhneWerteSvg = Triangle.zeichneAlsSvg(
  {
    figur: "dreieck",
    get zeichnungsmasse() { return this.masse; },
    masse: { a: 5, b: 4, c: 3, alpha: 90, beta: 53.13, gamma: 36.87 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: "cm" },
  },
  { formelsatz: "html", zeige: { werte: false } },
);
noInvalidSvg(beschriftungOhneWerteSvg, "dreieck-beschriftung-ohne-werte");
assert(
  !beschriftungOhneWerteSvg.includes(" = "),
  "Beschriftung enthält unerwartete Zahlenwerte",
);

const dreieckWaagerecht = Triangle.zeichneAlsSvg(
  {
    figur: "dreieck",
    get zeichnungsmasse() { return this.masse; },
    masse: { a: 5, b: 4, c: 3 },
    gegeben: { a: true, b: true, c: true },
    einheit: { laenge: "cm" },
  },
  { seitenbeschriftung: "waagerecht", formelsatz: "html" },
);
noInvalidSvg(dreieckWaagerecht, "dreieck-waagerecht");

const linienTestDaten = {
  figur: "dreieck",
  get zeichnungsmasse() { return this.masse; },
  masse: { a: 5, b: 4, c: 6 },
  gegeben: { a: true, b: true, c: true },
};
const zeichneLinienTest = (position, abstand) =>
  Triangle.zeichneAlsSvg(linienTestDaten, {
    seitenbeschriftung: "waagerecht",
    zeige: { werte: false },
    hilfslinien: { hc: true },
    labelanker: { c: "links", hc: "links" },
    linienbeschriftung: {
      c: { position, abstand },
      hc: { position: 0, abstand: 0 },
    },
  });
const koordinaten = (treffer) => treffer.slice(1).map(Number);
const mitteSvg = zeichneLinienTest(0, 0);
const [ax, ay, bx, by] = koordinaten(
  mitteSvg.match(/<polygon[^>]*points="([\d.]+),([\d.]+) ([\d.]+),([\d.]+)/),
);
const cRechteck = (svg) =>
  koordinaten(
    svg.match(
      /<rect class="mtg-r-label-bg" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*\/><text[^>]*>c(?:<tspan|<\/text>)/,
    ),
  );
const cLabel = (svg, faktor = 0) => {
  const [x, y, breite, hoehe] = cRechteck(svg);
  return [x + breite * faktor, y + hoehe / 2];
};
const nahe = (a, b) =>
  a.length === b.length && a.every((wert, i) => Math.abs(wert - b[i]) <= 0.11);
assert(
  nahe(cLabel(zeichneLinienTest(-1, 0)), [ax, ay]),
  "Position -1 muss am Anfang der Seite liegen",
);
assert(
  nahe(cLabel(zeichneLinienTest(1, 0)), [bx, by]),
  "Position +1 muss am Ende der Seite liegen",
);
assert(
  nahe(cLabel(mitteSvg), [(ax + bx) / 2, ay]),
  "Position und Abstand 0 müssen auf der Seitenmitte liegen",
);
assert(
  nahe(cLabel(zeichneLinienTest(0.2, 10)), [ax + (bx - ax) * 0.6, ay + 10]),
  "Seitenposition und Abstand müssen unabhängig wirken",
);
const [hx, hy, fx, fy] = koordinaten(
  mitteSvg.match(
    /<line class="mtg-r-hilfslinie" x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/,
  ),
);
const [hlx, hly, hlh] = koordinaten(
  mitteSvg.match(
    /<rect class="mtg-r-label-bg" x="([\d.]+)" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"[^>]*\/><text[^>]*>h<tspan[^>]*>c/,
  ),
);
const hcLabel = [hlx, hly + hlh / 2];
assert(
  nahe(hcLabel, [(hx + fx) / 2, (hy + fy) / 2]),
  "Hilfslinienlabel muss auf der Linienmitte liegen",
);
const mitMass = (c, anker) =>
  Triangle.zeichneAlsSvg(
    {
      ...linienTestDaten,
      masse: { ...linienTestDaten.masse, c },
      zeichnungsmasse: { ...linienTestDaten.masse, c },
    },
    {
      standardgeometrie: "allgemein",
      stellen: 5,
      formelsatz: "html",
      seitenbeschriftung: "waagerecht",
      labelanker: { c: anker },
      linienbeschriftung: { c: { position: 0, abstand: 0 } },
    },
  );
for (const [anker, faktor] of [
  ["links", 0],
  ["mitte", 0.5],
  ["rechts", 1],
]) {
  const kurz = cLabel(mitMass(6, anker), faktor);
  const lang = cLabel(mitMass(6.12345, anker), faktor);
  assert(
    nahe(kurz, lang),
    `Der Anker ${anker} muss bei unterschiedlichen Textbreiten gleich bleiben`,
  );
}
assert(
  mitteSvg.includes('fill="white" fill-opacity="0.8"'),
  "Halbtransparenter SVG-Labelhintergrund fehlt",
);

const winkelSvg = (abstand) =>
  Triangle.zeichneAlsSvg(
    {
      figur: "dreieck",
      get zeichnungsmasse() { return this.masse; },
      masse: { a: 7, b: 5, c: 6 },
      gegeben: {},
      einheit: { laenge: "cm" },
    },
    {
      formelsatz: "html",
      zeige: { werte: false },
      winkelbeschriftung: { alpha: { position: 0.5, abstand } },
      stil: { winkelradius: 20 },
    },
  );
assert(winkelSvg(0) === winkelSvg("0%"), "0 % muss auf dem Scheitel liegen");
assert(winkelSvg(20) === winkelSvg("100%"), "100 % muss auf dem Bogen liegen");
assert(
  winkelSvg(25) === winkelSvg("125%"),
  "125 % muss außerhalb des Bogens liegen",
);
const innenAutomatisch = winkelSvg("innen");
noInvalidSvg(innenAutomatisch, "Dreieck mit automatischem Innenabstand");
assert(
  innenAutomatisch !== winkelSvg(null),
  "Innen- und Außenabstand unterscheiden sich",
);
const winkelInnenSvg = winkelSvg("50%");
noInvalidSvg(winkelInnenSvg, "dreieck-winkelbeschriftung-innen");
const winkelInnenPunkt = winkelInnenSvg.match(
  /<polygon[^>]*points="([\d.]+),([\d.]+)/,
);
const winkelInnenLabel = winkelInnenSvg.match(
  /<text[^>]*x="([\d.]+)" y="([\d.]+)"[^>]*>α<\/text>/,
);
assert(
  winkelInnenPunkt && winkelInnenLabel,
  "Innenliegende Winkelbeschriftung fehlt",
);
const winkelInnenAbstand = Math.hypot(
  Number(winkelInnenLabel[1]) - Number(winkelInnenPunkt[1]),
  Number(winkelInnenLabel[2]) - Number(winkelInnenPunkt[2]),
);
assert(
  Math.abs(winkelInnenAbstand - 10) < 0.1,
  "50 % Abstand setzt die Winkelbeschriftung auf den halben Bogenradius",
);

const dreieckDrehungen = [
  [1, ["B", "C", "A"]],
  [2, ["C", "A", "B"]],
];
for (const [eckendrehung, ecken] of dreieckDrehungen) {
  const svg = Triangle.zeichneAlsSvg(
    {
      figur: "dreieck",
      get zeichnungsmasse() { return this.masse; },
      masse: { a: 5, b: 4, c: 3 },
      gegeben: { a: true, b: true, c: true },
      einheit: { laenge: "cm" },
    },
    { eckendrehung, formelsatz: "html", seitenbeschriftung: "waagerecht" },
  );
  noInvalidSvg(svg, `dreieck-drehung-${eckendrehung}`);
  ecken.forEach((ecke) =>
    assert(
      svg.includes(`>${ecke}</text>`),
      `dreieck-drehung-${eckendrehung}: Ecke ${ecke} fehlt`,
    ),
  );
}

noInvalidSvg(
  Triangle.zeichneAlsSvg(
    {
      figur: "dreieck",
      get zeichnungsmasse() { return this.masse; },
      masse: { a: 5, b: 4, c: 3, alpha: 53.13, beta: 36.87, gamma: 90 },
      gegeben: { a: true, c: true, alpha: true },
      einheit: { laenge: "cm" },
    },
    { zeichnungsversatz: { aktiv: true, seed: 1234 }, formelsatz: "html" },
  ),
  "dreieck-versatz-nur-gegebene",
);

const originalGeometrie = {
  figur: "dreieck",
  get zeichnungsmasse() { return this.masse; },
  masse: { a: 5, b: 4, c: 3 },
  gegeben: { a: true, b: true, c: true },
  einheit: { laenge: "cm" },
};
const normalSvg = Triangle.zeichneAlsSvg(originalGeometrie, {
  formelsatz: "html",
});
const variiertSvg = Triangle.zeichneAlsSvg(originalGeometrie, {
  formelsatz: "html",
  zeichnungsversatz: { aktiv: true, seed: 1234 },
});
const polygon1 = normalSvg.match(/<polygon[^>]*points="([^"]+)"/)?.[1];
const polygon2 = variiertSvg.match(/<polygon[^>]*points="([^"]+)"/)?.[1];
assert(
  polygon1 && polygon2 && polygon1 !== polygon2,
  "Variierte Geometrie ändert die SVG-Dreieckspunkte",
);

noInvalidSvg(
  Quadrilateral.zeichneAlsSvg({
    figur: "viereck",
    get zeichnungsmasse() { return this.masse; },
    typ: "rechteck",
    masse: {
      a: 4,
      b: 3,
      c: 4,
      d: 3,
      alpha: 90,
      beta: 90,
      gamma: 90,
      delta: 90,
    },
    gegeben: { a: true, b: true },
    einheit: { laenge: "cm" },
  }),
  "viereck",
);

noInvalidSvg(
  Quadrilateral.zeichneAlsSvg(
    {
      figur: "viereck",
      get zeichnungsmasse() { return this.masse; },
      typ: "rechteck",
      masse: {
        a: 4,
        b: 3,
        c: 4,
        d: 3,
        alpha: 90,
        beta: 90,
        gamma: 90,
        delta: 90,
      },
      gegeben: { a: true, b: true },
      einheit: { laenge: "cm" },
    },
    { seitenbeschriftung: "waagerecht", formelsatz: "html" },
  ),
  "viereck-waagerecht",
);

const rechteckGleicheLaengen = Quadrilateral.zeichneAlsSvg(
  {
    figur: "viereck",
    get zeichnungsmasse() { return this.masse; },
    typ: "rechteck",
    masse: {
      a: 4,
      b: 3,
      c: 4,
      d: 3,
      alpha: 90,
      beta: 90,
      gamma: 90,
      delta: 90,
    },
    gegeben: { a: true, b: true, c: true, d: true },
    einheit: { laenge: "cm" },
  },
  { formelsatz: "html", gleicheLaengen: true, zeige: { werte: false } },
);
noInvalidSvg(rechteckGleicheLaengen, "rechteck-gleiche-laengen");
assert(
  rechteckGleicheLaengen.includes(">a</text>"),
  "Rechteck: erste gleiche Seitenlänge fehlt als a",
);
assert(
  rechteckGleicheLaengen.includes(">b</text>"),
  "Rechteck: zweite gleiche Seitenlänge fehlt als b",
);

const quadratGleicheLaengen = Quadrilateral.zeichneAlsSvg(
  {
    figur: "viereck",
    get zeichnungsmasse() { return this.masse; },
    typ: "quadrat",
    masse: {
      a: 4,
      b: 4,
      c: 4,
      d: 4,
      alpha: 90,
      beta: 90,
      gamma: 90,
      delta: 90,
    },
    gegeben: { a: true, b: true, c: true, d: true },
    einheit: { laenge: "cm" },
  },
  { formelsatz: "html", gleicheLaengen: true, zeige: { werte: false } },
);
noInvalidSvg(quadratGleicheLaengen, "quadrat-gleiche-laengen");
assert(
  quadratGleicheLaengen.includes(">a</text>"),
  "Quadrat: Seitenlängen fehlen als gemeinsame Beschriftung a",
);

noInvalidSvg(
  Solid.zeichneAlsSvg(
    {
      figur: "koerper",
      get zeichnungsmasse() { return this.masse; },
      typ: "wuerfel",
      masse: { a: 2 },
      gegeben: { a: true },
      einheit: { laenge: "cm" },
    },
    { winkelbeschriftung: {} },
  ),
  "koerper",
);

const koerperVarianten = [
  ["quader", { a: 4, b: 3, c: 2 }],
  ["pyramide", { a: 4, b: 3, h: 5 }],
  ["kegel", { r: 3, h: 5 }],
  ["zylinder", { r: 3, h: 6 }],
  ["hohlzylinder", { r: 2, R: 3, h: 6 }],
  ["kegelstumpf", { r: 2, R: 4, h: 5 }],
  ["pyramidenstumpf", { h: 5, a1: 4, b1: 3, a2: 2, b2: 1.5 }],
  ["prisma", { h: 6, a: 4, b: 3, c: 5 }],
  ["kugel", { r: 3 }],
];

for (const [typ, masse] of koerperVarianten) {
  for (const darstellung of ["schraegbild", "netz", "zweitafelbild"]) {
    const ergebnis = Solver.berechne(
      typ,
      masse,
      typ === "prisma" ? { grundflaeche: "dreieck" } : {},
    );
    noInvalidSvg(
      Solid.zeichneAlsSvg(ergebnis, { darstellung }),
      `${typ}-${darstellung}`,
    );
  }
}

const standardGeometrieVarianten = [
  ["wuerfel", { a: 2 }, { a: 7 }],
  ["quader", { a: 4, b: 3, c: 2 }, { a: 7, b: 5, c: 8 }],
  ["pyramide", { a: 4, b: 3, h: 5 }, { a: 8, b: 6, h: 9 }],
  ["kegel", { r: 2, h: 4 }, { r: 5, h: 8 }],
  ["zylinder", { r: 2, h: 4 }, { r: 5, h: 8 }],
  ["hohlzylinder", { r: 1.5, R: 2.5, h: 4 }, { r: 3, R: 5, h: 8 }],
  ["kegelstumpf", { r: 2, R: 3, h: 4 }, { r: 4, R: 6, h: 8 }],
  [
    "pyramidenstumpf",
    { h: 4, a1: 5, b1: 4, a2: 3, b2: 2 },
    { h: 8, a1: 9, b1: 7, a2: 5, b2: 3 },
  ],
  ["prisma", { h: 4, a: 5, b: 4, c: 6 }, { h: 8, a: 9, b: 7, c: 10 }],
  ["kugel", { r: 2 }, { r: 5 }],
];

for (const [typ, masse1, masse2] of standardGeometrieVarianten) {
  const zeichne = (masse) =>
    Solid.zeichneAlsSvg(
      {
        figur: "koerper",
        get zeichnungsmasse() { return this.masse; },
        typ,
        masse,
        gegeben: Object.fromEntries(
          Object.keys(masse).map((key) => [key, true]),
        ),
        einheit: { laenge: "cm" },
      },
      {
        darstellung: "schraegbild",
        standardgeometrie: true,
        seitenbeschriftung: "waagerecht",
        hervorhebung: "keine",
        farben: { text: "#000000", linie: "#000000", hilfslinie: "#000000" },
        formelsatz: "html",
      },
    );
  const svg1 = zeichne(masse1);
  const svg2 = zeichne(masse2);
  noInvalidSvg(svg1, `standardgeometrie-${typ}-1`);
  noInvalidSvg(svg2, `standardgeometrie-${typ}-2`);
  const geometrie = (svg) =>
    svg
      .replace(/<text\b[^>]*>[\s\S]*?<\/text>/g, "")
      .replace(/<rect class="mtg-r-label-bg"[^>]*\/>/g, "")
      .replace(/\s+/g, "");
  assert(
    geometrie(svg1) === geometrie(svg2),
    `${typ}: Standardgeometrie unterscheidet sich trotz anderer Maße`,
  );
  assert(
    !/class="[^"]*\bmtg-r-(gegeben|berechnet)\b/.test(svg1),
    `${typ}: Beschriftung ist hervorgehoben`,
  );
  assert(
    !/<polyline[^>]*transform=/i.test(svg1),
    `${typ}: Beschriftung oder Geometrie wurde gedreht`,
  );
}

const vorlagen = Solid.standardkoerper();
const grundflaechen = Object.entries(Solver.grundflaechenTypen);
assert(
  vorlagen.length ===
    Object.keys(Solver.typen).length - 1 + grundflaechen.length,
  "Alle Koerpertypen und Prisma-Grundflaechen haben eine Standardvorlage",
);
const prismaSkizzen = new Set();
for (const [grundflaechenart, meta] of grundflaechen) {
  const vorlage = vorlagen.find(
    (e) => e.typ === "prisma" && e.grundflaechenart === grundflaechenart,
  );
  assert(vorlage, `Standardprisma fehlt: ${grundflaechenart}`);
  const masse = { ...meta.beispiel, h: 9 };
  const [loesung] = Solver.berechne("prisma", masse, {
    grundflaeche: grundflaechenart,
  }).loesungen;
  const daten = { ...loesung, gegeben: {}, groessen: [] };
  const optionen = {
    zeige: { seiten: false, bezeichnungen: false },
    hervorhebung: "keine",
  };
  const standard = Solid.zeichneAlsSvg(daten, {
    ...optionen,
    standardgeometrie: true,
  });
  const referenz = Solid.zeichneAlsSvg(
    { ...daten, masse: vorlage.masse, zeichnungsmasse: vorlage.masse },
    optionen,
  );
  noInvalidSvg(standard, `standardprisma-${grundflaechenart}`);
  assert(
    standard === referenz,
    `Standardprisma verwendet die falsche Grundflaeche: ${grundflaechenart}`,
  );
  prismaSkizzen.add(standard);
}
assert(
  prismaSkizzen.size === grundflaechen.length,
  "Standardprismen verwenden unterschiedliche Geometrien",
);

const viereckTypen = [
  "quadrat",
  "rechteck",
  "raute",
  "parallelogramm",
  "drachen",
  "gleichschenkliges-trapez",
  "allgemein",
];

for (const typ of viereckTypen) {
  noInvalidSvg(
    Quadrilateral.zeichneAlsSvg({
      figur: "viereck",
      get zeichnungsmasse() { return this.masse; },
      typ,
      masse: {
        a: 4,
        b: 3,
        c: 4,
        d: 3,
        alpha: 90,
        beta: 90,
        gamma: 90,
        delta: 90,
        h: 3,
        ha: 3,
        hb: 3,
        e: 5,
        f: 5,
      },
      gegeben: { a: true },
      einheit: { laenge: "cm" },
    }),
    `viereck-${typ}`,
  );
}

let fehlendesMassAbgelehnt = false;
try {
  Solid.zeichneAlsSvg({
    figur: "koerper",
    get zeichnungsmasse() { return this.masse; },
    typ: "wuerfel",
    masse: {},
    gegeben: {},
    einheit: {},
  });
} catch (error) {
  fehlendesMassAbgelehnt = /Maß „a“/.test(error.message);
}
assert(fehlendesMassAbgelehnt, "Fehlendes Körpermaß wurde nicht abgelehnt");

assert(
  typeof Base.registriereRenderer === "function",
  "registriereRenderer fehlt",
);
console.log("Renderer-Regressionen: OK");

for (const [typ, meta] of Object.entries(CircleSolver.typen)) {
  const ergebnis = CircleSolver.berechne(typ, meta.beispiel);
  const svg = Circle.zeichneAlsSvg(ergebnis, { formelsatz: "html" });
  noInvalidSvg(svg, typ);
  assert(
    svg.includes("mtg-r-svg--kreisfigur") && svg.includes("<text "),
    `${typ}: Figur oder Beschriftung fehlt`,
  );
}

const testKreis = CircleSolver.berechne("kreis", { r: 4 });
const labelOptionen = {
  labelversatz: { "r#0": { x: 13, y: -7 } },
  stil: { labelDeckkraft: 0 },
};
for (const svg of [
  Circle.zeichneAlsSvg(testKreis, labelOptionen),
  Circle.zeichneAlsTexSvg(testKreis, labelOptionen),
]) {
  assert(
    svg.includes('data-label="r#0" transform="translate(13.0 -7.0)"'),
    "Versatz im SVG fehlt",
  );
  assert(svg.includes("--mtg-label-alpha:0"), "Transparenz im SVG fehlt");
}
for (const optionen of [
  { stil: { labelDeckkraft: 1.1 } },
  { labelversatz: { "r#0": { x: NaN, y: 1 } } },
]) {
  let abgelehnt = false;
  try {
    Circle.zeichneAlsSvg(testKreis, optionen);
  } catch {
    abgelehnt = true;
  }
  assert(abgelehnt, "Ungültige Beschriftungsoption wurde akzeptiert");
}
const testPrisma = Solver.berechne(
  "prisma",
  { h: 4, a: 7, b: 5, beta: 100, c: 4, d: 6 },
  { grundflaeche: "allgemein", diagonale: "AC", loesungFuer: ["volumen"] },
);
for (const darstellung of ["netz", "schraegbild", "zweitafelbild"]) {
  const teile = ["ABC", "ACD"].map((aktiveFlaeche) => {
    const svg = Solid.zeichneAlsSvg(testPrisma, { darstellung, aktiveFlaeche });
    noInvalidSvg(svg, darstellung);
    return svg.match(/class="mtg-r-fokus" d="([^"]+)"/)?.[1];
  });
  assert(
    teile.every(Boolean) && teile[0] !== teile[1],
    darstellung + ": Teilflächen des Prismas fehlen",
  );
}

const versatzOption = { zeichnungsversatz: { aktiv: true, seed: 7 } };
const punktliste = (svg) =>
  svg
    .match(/<polygon[^>]*points="([^"]+)"/)[1]
    .split(" ")
    .map((punkt) => punkt.split(",").map(Number));
const abstand = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const fastGleich = (a, b) => Math.abs(a - b) < 0.2;
function innenwinkel(punkte, i) {
  const p = punkte[i];
  const vor = punkte[(i + punkte.length - 1) % punkte.length];
  const nach = punkte[(i + 1) % punkte.length];
  const skalar =
    (vor[0] - p[0]) * (nach[0] - p[0]) + (vor[1] - p[1]) * (nach[1] - p[1]);
  return (
    (Math.acos(skalar / (abstand(p, vor) * abstand(p, nach))) * 180) / Math.PI
  );
}
for (const masse of [
  { a: 6, b: 5, c: 4 },
  { a: 5, b: 4, c: 3 },
  { a: 5, b: 5, c: 6 },
]) {
  const figur = { ...originalGeometrie, masse };
  const vorher = punktliste(Triangle.zeichneAlsSvg(figur));
  for (let seed = 0; seed < 20; seed++) {
    const nachher = punktliste(
      Triangle.zeichneAlsSvg(figur, {
        zeichnungsversatz: { aktiv: true, seed },
      }),
    );
    vorher.forEach((_, i) => {
      const alt = innenwinkel(vorher, i);
      const differenz = Math.abs(innenwinkel(nachher, i) - alt);
      // Die SVG-Koordinaten sind auf Zehntelpixel gerundet.
      assert(
        fastGleich(alt, 90)
          ? differenz < 0.1
          : differenz >= 2.9 && differenz <= 7.1,
        "Dreieck: Winkelversatz bei Seed " + seed,
      );
    });
  }
}
const zeichneViereck = (typ, eingabe, o) =>
  Quadrilateral.zeichneAlsSvg(MTGQuadrilateralSolver.berechne(typ, eingabe), o);

for (const eckendrehung of [0, 1, 2, 3]) {
  const optionen = { ...versatzOption, eckendrehung };
  const drachen = zeichneViereck(
    "drachen",
    { a: 4, b: 6, beta: 100 },
    optionen,
  );
  const P = punktliste(drachen);
  assert(fastGleich(P[0][1], P[1][1]), "Drachen: Grundlinie waagerecht");
  const [a, b, c, d] = P.map((_, i) => P[(i + 4 - eckendrehung) % 4]);
  assert(
    fastGleich(abstand(a, b), abstand(a, d)),
    "Drachen: gleiche kurze Seiten",
  );
  assert(
    fastGleich(abstand(c, b), abstand(c, d)),
    "Drachen: gleiche lange Seiten",
  );

  const trapez = zeichneViereck(
    "gleichschenkliges-trapez",
    { a: 8, c: 4, alpha: 65 },
    optionen,
  );
  const Q = punktliste(trapez);
  assert(fastGleich(Q[0][1], Q[1][1]), "Trapez: Grundlinie waagerecht");
  const [qa, qb, qc, qd] = Q.map((_, i) => Q[(i + 4 - eckendrehung) % 4]);
  assert(
    fastGleich(abstand(qb, qc), abstand(qa, qd)),
    "Trapez: gleiche Schenkel",
  );
  assert(
    fastGleich(abstand(qa, qc), abstand(qb, qd)),
    "Trapez: gleiche Diagonalen",
  );
}

const quadrat = punktliste(zeichneViereck("quadrat", { a: 5 }));
const quadratVersetzt = punktliste(
  zeichneViereck("quadrat", { a: 5 }, versatzOption),
);
const seite = abstand(quadratVersetzt[0], quadratVersetzt[1]);
assert(Quadrilateral.versatzMoeglich("quadrat"), "Quadrat: Versatz erlaubt");
const faktorQuadrat = seite / abstand(quadrat[0], quadrat[1]);
assert(
  faktorQuadrat >= 0.929 && faktorQuadrat <= 0.971,
  "Quadrat: Verkleinerung",
);
assert(
  quadratVersetzt.every((p, i) =>
    fastGleich(abstand(p, quadratVersetzt[(i + 1) % 4]), seite),
  ),
  "Quadrat: alle Seiten bleiben gleich",
);

for (const [typ, meta] of Object.entries(CircleSolver.typen)) {
  const ergebnis = CircleSolver.berechne(typ, meta.beispiel);
  assert(Circle.versatzMoeglich(typ), typ + ": Versatz erlaubt");
  const bogenRadius = (svg) =>
    Number(
      svg
        .match(/class="mtg-r-flaeche"[^>]* r="([^"]+)"|A([\d.]+) /)
        ?.slice(1)
        .find(Boolean),
    );
  const normal = bogenRadius(Circle.zeichneAlsSvg(ergebnis));
  const versetzt = bogenRadius(Circle.zeichneAlsSvg(ergebnis, versatzOption));
  assert(
    fastGleich(versetzt, normal * faktorQuadrat),
    typ + ": gleicher Größenfaktor",
  );
  const gross = bogenRadius(
    Circle.zeichneAlsSvg(ergebnis, {
      zeichnungsversatz: { aktiv: true, seed: 1 },
    }),
  );
  assert(
    gross / normal >= 1.029 && gross / normal <= 1.071,
    typ + ": Vergrößerung",
  );
}
assert(!Solid.versatzMoeglich("quader"), "Quader: Versatz gesperrt");

const nurMasse = Solver.berechne("quader", { V: 6, dichte: 2 });
assert(
  nurMasse.darstellbar === false && nurMasse.darstellbarFehlt.includes("a"),
  "Quader ohne Seitenmaße",
);
for (const darstellung of ["netz", "schraegbild", "zweitafelbild"]) {
  const svg = Solid.zeichneAlsSvg(nurMasse, {
    standardgeometrie: true,
    darstellung,
  });
  noInvalidSvg(svg, "Standardquader ohne Seitenmaße");
  assert(!svg.includes(" = "), "Vorlage darf keine Ersatzmaße beschriften");
}
