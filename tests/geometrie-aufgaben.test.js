import assert from "node:assert/strict";
import test from "node:test";
import "../js/solver/solver-base.js";
import "../js/solver/triangle-solver.js";
import "../js/solver/quadrilateral-solver.js";
import "../js/solver/solid-solver.js";
import "../js/solver/circle-solver.js";
import "../js/geometrie-aufgaben.js";

const optionen = {
  einheit: { laenge: "cm" },
  rundung: "exakt",
  formelsatz: "tex",
};

test("Expertenaufgaben übernehmen die ausgewählte Eingabevariante", () => {
  for (const [dom, solver, typ, variante, opt] of [
    ["kreis", MTGCircleSolver, "kreis", ["d"], {}],
    ["koerper", MTGSolidSolver, "pyramide", ["a", "b", "s"], {}],
    [
      "koerper",
      MTGSolidSolver,
      "prisma",
      ["AM", "a", "b", "c", "alpha", "beta", "gamma", "ha", "hb", "hc"],
      { grundflaeche: "dreieck" },
    ],
  ]) {
    const vorlage = geometrieAufgaben[dom].find((v) => v.typ === typ);
    const { eingabe } = generiereExpertenWerte({
      vorlage,
      solver,
      variante,
      optionen: { ...optionen, ...opt },
      freieGrundflaeche: typ === "prisma",
    });
    assert.deepEqual(
      Object.keys(eingabe),
      typ === "prisma" ? ["AM", "a", "b", "c"] : variante,
    );
    assert.ok(
      solver.berechne(typ, eingabe, { ...optionen, ...opt }).loesungen.length,
    );
  }
});

test("Standardrundung verwendet gerundete Flächen, für Winkel aber vierstellige Verhältnisse", () => {
  const vorlage = { typ: "zylinder", werte: () => ({ r: 3.5, h: 8 }) };
  const { loesung } = generiereGeometrieAufgabe({
    dom: "koerper",
    vorlage,
    ziel: "oberflaecheninhalt",
    schwer: false,
  });
  assert.equal(loesung.masse.grundflaeche, 38.48);
  assert.equal(loesung.masse.mantelflaeche, 175.93);
  assert.equal(loesung.oberflaecheninhalt, 252.89);
  const dreieck = MTGTriangleSolver.berechne(
    "dreieck",
    { a: 3, b: 5, alpha: 30 },
    { rundung: "durchgehend" },
  );
  assert.match(dreieck.html, /0,8333/);
  assert.equal(dreieck.masse.beta, 56.44);
});

test("Jede Expertenfigur hat eine Vorlage mit erneut lösbaren Eingaben", () => {
  for (const [dom, solver] of Object.entries({
    dreieck: MTGTriangleSolver,
    viereck: MTGQuadrilateralSolver,
    kreis: MTGCircleSolver,
    koerper: MTGSolidSolver,
  })) {
    const vorlagen = geometrieAufgaben[dom];
    assert.deepEqual(
      new Set(vorlagen.map((v) => v.typ)),
      new Set(Object.keys(solver.typen)),
    );
    for (const vorlage of vorlagen) {
      const { typ } = vorlage;
      const opt =
        typ === "prisma"
          ? { grundflaeche: "allgemein", diagonale: "BD" }
          : typ === "allgemein"
            ? { diagonale: "BD" }
            : {};
      const aufgabe = generiereGeometrieAufgabe({
        dom,
        solver,
        vorlage,
        ziel: "volumen",
        schwer: true,
        ...opt,
      });
      const eingabe = Object.fromEntries(
        Object.entries(aufgabe.eingabe).map(([k, v]) => [
          k,
          MTGSolverBase.fmtZahl(v, 8),
        ]),
      );
      assert.equal(aufgabe.loesung.rundung.modus, "durchgehend");
      const l = solver.berechne(typ, eingabe, {
        ...optionen,
        ...opt,
        rundung: "durchgehend",
      });
      for (const ziel of aufgabe.ziele) {
        const wert = (x) => x.groessen.find((g) => g.schluessel === ziel).wert;
        assert.ok(Math.abs(wert(l) - wert(aufgabe.loesung)) < 1e-8, typ);
      }
    }
  }
});

test("Expertenmodus ersetzt ein durch Zwischenrundung unlösbares Dreieck", () => {
  const vorlage = geometrieAufgaben.dreieck.find((v) => v.name.includes("SWS"));
  const daten = [
    { a: 8, b: 4, gamma: 60 },
    { a: 5, b: 6, gamma: 50 },
  ];
  const aufgabe = generiereGeometrieAufgabe({
    dom: "dreieck",
    solver: MTGTriangleSolver,
    rundung: "zwischen",
    vorlage: { ...vorlage, werte: () => daten.shift() },
  });
  assert.equal(aufgabe.eingabe.gamma, 50);
});

test("Pyramide zeigt beide Dreiecke vor dem Mantel in beiden Lösungswegen", () => {
  const opt = { ...optionen, loesungFuer: ["oberflaecheninhalt"] };
  for (const eingabe of [
    { a: 18, b: 10, h: 12 },
    { a: 18, b: 10, ha: 13, hb: 15 },
  ]) {
    const l = MTGSolidSolver.berechne("pyramide", eingabe, opt);
    assert.equal(l.masse.seitenflaeche1, 117);
    assert.equal(l.masse.seitenflaeche2, 75);
    assert.equal(l.masse.mantelflaeche, 384);
    assert.equal(l.oberflaecheninhalt, 564);
    for (const html of [l.html, l.kurzHtml]) {
      assert.match(
        html,
        /A_\{1\}.*A_\{2\}.*A_\{M\}.*2\\cdot .*A_\{1\}.*\+ 2\\cdot .*A_\{2\}.*A_\{O\}/s,
      );
    }
    const volumen = MTGSolidSolver.berechne("pyramide", eingabe, {
      ...optionen,
      loesungFuer: ["volumen"],
    });
    assert.doesNotMatch(volumen.html + volumen.kurzHtml, /A_\{[12M]\}/);
  }
});

test("Pyramidenstumpf addiert zwei Paare von Trapezen", () => {
  const l = MTGSolidSolver.berechne(
    "pyramidenstumpf",
    { a1: 12, b1: 8, a2: 6, b2: 4, h: 4 },
    optionen,
  );
  assert.equal(l.masse.seitenflaeche3, 9 * Math.sqrt(20));
  assert.equal(l.masse.seitenflaeche4, 30);
  assert.equal(l.oberflaecheninhalt, 96 + 24 + 2 * (9 * Math.sqrt(20) + 30));
});

test("Kugel berechnet die Oberfläche direkt aus dem Radius", () => {
  const l = MTGSolidSolver.berechne(
    "kugel",
    { r: 3 },
    { ...optionen, loesungFuer: ["oberflaecheninhalt"] },
  );
  assert.equal(l.oberflaecheninhalt, 36 * Math.PI);
  assert.equal(
    l.groessen.find((g) => g.schluessel === "grosskreisFlaeche").benoetigt,
    false,
  );
});

test("Prismen berechnen den Mantel aus Grundflächenumfang und Höhe", () => {
  for (const [grundflaeche, g] of Object.entries(
    MTGSolidSolver.grundflaechenTypen,
  )) {
    const basis = g.beispiel || g.beispiele[0].masse;
    const l = MTGSolidSolver.berechne(
      "prisma",
      { ...basis, h: 5 },
      { ...optionen, grundflaeche, loesungFuer: ["oberflaecheninhalt"] },
    );
    assert.ok(
      !l.groessen.some((g) => g.schluessel.startsWith("seitenflaeche")),
    );
    assert.ok(
      l.groessen.find((g) => g.schluessel === "umfangGrundflaeche").benoetigt,
    );
    assert.ok(
      Math.abs(l.masse.mantelflaeche - l.masse.umfangGrundflaeche * 5) < 1e-9,
    );
  }
});

test("Alle Prisma-Grundflächen unterstützen beide Stufen und alle drei Ziele", (t) => {
  const vorlage = geometrieAufgaben.koerper.find((v) => v.typ === "prisma");
  const zufall = t.mock.method(Math, "random");
  for (const grundflaeche of Object.keys(MTGSolidSolver.grundflaechenNamen)) {
    for (const ziel of ["volumen", "oberflaecheninhalt", "koerpermasse"]) {
      for (const schwer of [false, true]) {
        for (const n of [0, 0.43, 0.99999]) {
          zufall.mock.mockImplementation(() => n);
          const { loesung: l, bild } = koerperAufgabe(vorlage, ziel, schwer, {
            ...optionen,
            grundflaeche,
          });
          assert.equal(bild.grundflaechenart, grundflaeche);
          assert.ok(bild.darstellbar && l[ziel] > 0);
          assert.doesNotMatch(l.html + l.kurzHtml, /NaN|undefined|Infinity/);
          if (ziel === "koerpermasse" && !schwer) continue;
          const { h, grundflaeche: G, umfangGrundflaeche: u } = l.masse;
          assert.ok(Math.abs(l.volumen - G * h) < 1e-8);
          assert.ok(Math.abs(l.oberflaecheninhalt - (2 * G + u * h)) < 1e-8);
          if (grundflaeche !== "dreieck" && schwer && ziel !== "koerpermasse") {
            assert.ok(!Object.hasOwn(l.gegeben, "h"));
            assert.ok(l.gegeben[ziel === "volumen" ? "AM" : "V"] > 0);
            assert.match(l.html, /Prismenhöhe aus/);
          }
        }
      }
    }
  }
});

test("Neue Eingaben liefern die gleichen Körper wie ihre Grundmaße", () => {
  for (const [typ, eingabe, basis] of [
    ["wuerfel", { AO: 54 }, { a: 3 }],
    ["quader", { a: 6, c: 7, u: 20 }, { a: 6, b: 4, c: 7 }],
    ["pyramide", { a: 18, b: 10, ha: 13, hb: 15 }, { a: 18, b: 10, h: 12 }],
    ["zylinder", { d: 6, h: 4 }, { r: 3, h: 4 }],
    ["kugel", { d: 6 }, { r: 3 }],
    ["hohlzylinder", { R: 5, wand: 2, h: 4 }, { R: 5, r: 3, h: 4 }],
    ["kegelstumpf", { R: 5, r: 2, s: 5 }, { R: 5, r: 2, h: 4 }],
    ["pyramidenstumpf", { a1: 10, a2: 4, ha: 5 }, { a1: 10, a2: 4, h: 4 }],
  ]) {
    const direkt = MTGSolidSolver.berechne(typ, basis, optionen);
    const alternativ = MTGSolidSolver.berechne(typ, eingabe, optionen);
    assert.ok(alternativ.darstellbar);
    assert.equal(alternativ.volumen, direkt.volumen);
    assert.equal(alternativ.oberflaecheninhalt, direkt.oberflaecheninhalt);
    assert.deepEqual(alternativ.gegeben, eingabe);
  }
});

test("Widersprüchliche oder entartete Maße werden abgelehnt", () => {
  for (const [typ, eingabe] of [
    ["pyramide", { a: 18, b: 10, ha: 13, hb: 14 }],
    ["quader", { a: 6, c: 7, u: 12 }],
    ["hohlzylinder", { R: 5, wand: 5, h: 4 }],
    ["kegelstumpf", { R: 5, r: 2, s: 3 }],
    ["pyramidenstumpf", { a1: 10, a2: 4, ha: 3 }],
    ["kugel", { d: 0 }],
    ["prisma", { V: -1, dichte: 2 }],
  ])
    assert.throws(() => MTGSolidSolver.berechne(typ, eingabe, optionen));
});

test("Masse aus Volumen und Dichte berücksichtigt die Einheit", () => {
  const l = MTGSolidSolver.berechne(
    "zylinder",
    { V: 500, dichte: 2.7 },
    {
      ...optionen,
      einheit: { laenge: "cm", dichte: "kg/dm³" },
      loesungFuer: ["koerpermasse"],
    },
  );
  assert.ok(Math.abs(l.koerpermasse - 1.35) < 1e-12);
  assert.equal(l.darstellbar, false);
  assert.ok(l.nurMasse);
});

test("Gegebene Größen behalten ihre Dezimalstellen und verlangen passende Einheiten", () => {
  const l = MTGSolidSolver.berechne(
    "zylinder",
    { V: "50,000 cm^3", dichte: "0,9970 g/cm³" },
    optionen,
  );
  assert.equal(
    l.groessen.find((g) => g.schluessel === "volumen").anzeige,
    "50,000\u00a0cm³",
  );
  assert.equal(
    l.groessen.find((g) => g.schluessel === "dichte").anzeige,
    "0,9970\u00a0g/cm³",
  );
  assert.match(l.kurzLoesungsweg.koerpermasse, /0\{,\}9970/);
  assert.throws(
    () => MTGSolidSolver.berechne("wuerfel", { a: "2 m" }, optionen),
    /Erwartete Einheit: cm/,
  );
  assert.throws(
    () =>
      MTGCircleSolver.berechne("sektor", { r: 3, alpha: "60 cm" }, optionen),
    /Erwartete Einheit: °/,
  );
  assert.throws(
    () =>
      MTGSolidSolver.berechne(
        "zylinder",
        { V: 500, dichte: 2.7 },
        { ...optionen, einheit: { laenge: "" } },
      ),
    /Volumeneinheit/,
  );
});

test("Umrechnungen behalten zwei signifikante Stellen und zeigen kleine Massen in g oder mg", () => {
  const opt = {
    ...optionen,
    rundung: "durchgehend",
    einheit: { laenge: "cm", dichte: "kg/m³" },
  };
  const l = MTGSolidSolver.berechne(
    "zylinder",
    { V: 51.23, dichte: 2700 },
    opt,
  );
  assert.equal(l.koerpermasse, 0.1377);
  assert.equal(
    l.groessen.find((g) => g.schluessel === "koerpermasse").anzeige,
    "137,7\u00a0g",
  );
  assert.match(
    l.kurzLoesungsweg.koerpermasse,
    /0\{,\}000051.*mathrm\{m\}.*137\{,\}7.*mathrm\{g\}/,
  );
  for (const html of [l.html, l.kurzHtml])
    assert.match(html, /51\{,\}23.*0\{,\}000051/s);
  const gas = MTGSolidSolver.berechne(
    "zylinder",
    { V: 500, dichte: 1.29 },
    opt,
  );
  assert.equal(
    gas.groessen.find((g) => g.schluessel === "koerpermasse").anzeige,
    "645\u00a0mg",
  );
});

test("Zwischenwerte und trigonometrische Verhältnisse behalten die Genauigkeit des Rechenwegs", () => {
  const opt = { ...optionen, rundung: "zwischen" };
  const l = MTGCircleSolver.berechne("kreis", { A: 10 }, opt);
  assert.equal(
    l.groessen.find((g) => g.schluessel === "r").anzeige,
    "1,7841\u00a0cm",
  );
  assert.match(l.kurzLoesungsweg.umfang, /1\{,\}7841/);
  const t = MTGTriangleSolver.berechne(
    "dreieck",
    { a: 3, b: 5, alpha: 30 },
    opt,
  );
  assert.match(t.kurzLoesungsweg.beta, /0\{,\}8333/);
});

test("TeX setzt Wurzeln mit Zahlen, geklammerten Ausdrücken und Kubikwurzeln", () => {
  const l = MTGSolidSolver.berechne("wuerfel", { V: 27 }, optionen);
  assert.match(l.kurzLoesungsweg.a, /\\sqrt\[3\]\{/);
  assert.match(l.kurzLoesungsweg.flaechendiagonale, /\\sqrt\{2\}/);
  assert.match(l.kurzLoesungsweg.raumdiagonale, /\\sqrt\{3\}/);
  assert.equal(
    MTGSolverBase.texAusHtml("√(2 + ∛8)"),
    "\\sqrt{2 + \\sqrt[3]{8}}",
  );
});

test("Kurzlösungen zeigen den Ansatz vor den Zahlen und markieren nur das gesuchte Ergebnis", () => {
  const l = MTGTriangleSolver.berechne(
    "dreieck",
    { a: 3, b: 5, alpha: 30 },
    { ...optionen, loesungFuer: ["beta"], rundung: "durchgehend" },
  );
  const gleichung = l.kurzschritte
    .flatMap((s) => s.elemente)
    .find((e) => e.links === "β");
  assert.match(gleichung.zeilen[0].ausdruck, /sin⁻¹.*>b<.*>α<.*>a</);
  assert.match(gleichung.zeilen[1].ausdruck, /5.*30°.*3/);
  assert.match(gleichung.zeilen[2].ausdruck, /0,8333/);
  assert.deepEqual(
    gleichung.zeilen.map((z) => z.ergebnis),
    [false, false, false, true],
  );
  const wuerfel = MTGSolidSolver.berechne(
    "wuerfel",
    { a: 3 },
    { ...optionen, loesungFuer: ["volumen"] },
  );
  assert.doesNotMatch(wuerfel.kurzHtml, /Weitere Größen|A_\{G\}/);
  assert.equal(
    wuerfel.groessen.find((g) => g.schluessel === "grundflaeche").benoetigt,
    false,
  );
  assert.ok(wuerfel.kurzLoesungsweg.grundflaeche);
});

test("Das Prisma verwendet im Lösungsweg nur die für das Körperziel benötigten Grundflächengrößen", () => {
  const basis = { a: 5, b: 4, c: 6, d: 7, beta: 90 };
  const opt = {
    ...optionen,
    grundflaeche: "allgemein",
    rundung: "durchgehend",
  };
  const volumen = MTGSolidSolver.berechne(
    "prisma",
    { ...basis, h: 7 },
    { ...opt, loesungFuer: ["volumen"] },
  );
  const voll = MTGSolidSolver.berechne("prisma", { ...basis, h: 7 }, opt);
  assert.deepEqual(volumen.masse, voll.masse);
  assert.deepEqual(volumen.grundflaechenMasse, voll.grundflaechenMasse);
  assert.match(
    volumen.html,
    /Diagonale.*Teildreieck ABC.*Teildreieck ACD.*Addiere.*Volumen V/s,
  );
  assert.doesNotMatch(
    volumen.html + volumen.kurzHtml,
    /Umfang u|Hilfsdreieck|Oberflächeninhalt/,
  );
  assert.ok(volumen.zwischenwerte.some((g) => g.schluessel === "flaeche1"));
  assert.ok(volumen.zwischenwerte.some((g) => g.schluessel === "alpha2"));
  assert.ok(
    volumen.zwischenwerte.every(
      (g) => g.benoetigt && volumen.kurzLoesungsweg[g.schluessel],
    ),
  );
  assert.match(volumen.kurzLoesungsweg.e, /\\sqrt/);
  const oberflaeche = MTGSolidSolver.berechne(
    "prisma",
    { ...basis, AM: 88 },
    { ...opt, loesungFuer: ["oberflaecheninhalt"] },
  );
  assert.doesNotMatch(
    oberflaeche.html + oberflaeche.kurzHtml,
    /Umfang u|Prismenhöhe/,
  );
  const vAusMantel = MTGSolidSolver.berechne(
    "prisma",
    { ...basis, AM: 88 },
    { ...opt, loesungFuer: ["volumen"] },
  );
  assert.match(vAusMantel.html, /Umfang u.*Prismenhöhe.*Volumen V/s);
});

for (const vorlage of geometrieAufgaben.koerper) {
  for (const ziel of ["volumen", "oberflaecheninhalt", "koerpermasse"]) {
    for (const schwer of [false, true]) {
      test(`${vorlage.typ} / ${ziel} / ${schwer ? "Fortgeschritten" : "Standard"}`, (t) => {
        const zufall = t.mock.method(Math, "random");
        for (const n of [0, 0.41, 0.99999]) {
          zufall.mock.mockImplementation(() => n);
          const { loesung, bild, stoff } = koerperAufgabe(
            vorlage,
            ziel,
            schwer,
            optionen,
          );
          const { gegeben, groessen, kurzLoesungsweg } = loesung;
          assert.deepEqual(
            groessen.filter((g) => g.ziel).map((g) => g.schluessel),
            [ziel],
          );
          assert.ok(!Object.hasOwn(gegeben, ziel));
          assert.doesNotMatch(loesung.html, /NaN|undefined|Infinity/);
          assert.ok(
            loesung.html.includes("\\(") && loesung.kurzHtml.includes("\\("),
          );
          assert.ok(bild.darstellbar);
          assert.ok(kurzLoesungsweg[ziel]);
          const opt =
            vorlage.typ === "prisma"
              ? { ...optionen, grundflaeche: "dreieck" }
              : optionen;
          const einheit = stoff
            ? { laenge: loesung.einheit.laenge, dichte: stoff.einheit }
            : opt.einheit;
          const direkt = MTGSolidSolver.berechne(vorlage.typ, gegeben, {
            ...opt,
            einheit,
            loesungFuer: [ziel],
          });
          assert.equal(loesung.html, direkt.html);
          assert.equal(loesung.kurzHtml, direkt.kurzHtml);
          if (ziel === "oberflaecheninhalt")
            assert.ok(!loesung.html.includes("Volumen V"));
          for (const [key, wert] of Object.entries(gegeben)) {
            if (key === "dichte") continue;
            assert.ok(
              wert > 0 && Math.abs(wert * 100 - Math.round(wert * 100)) < 1e-8,
            );
          }
          if (ziel === "koerpermasse") {
            assert.equal(
              stoff,
              MTGSolidSolver.stoffe[
                Math.floor(n * MTGSolidSolver.stoffe.length)
              ],
            );
            assert.equal(gegeben.dichte, stoff.dichte);
            assert.equal(loesung.einheit.dichte, stoff.einheit);
            assert.equal(bild.einheit.laenge, loesung.einheit.laenge);
            assert.ok(gegeben.dichte > 0);
            assert.equal(Object.hasOwn(gegeben, "V"), !schwer);
            const volumen = schwer ? bild.volumen : gegeben.V;
            assert.ok(
              Math.abs(loesung[ziel] - volumen * gegeben.dichte) < 1e-8,
            );
          } else {
            assert.equal(stoff, null);
            assert.equal(loesung[ziel], bild[ziel]);
          }
          if (vorlage.typ === "pyramide") {
            assert.equal(Object.hasOwn(gegeben, "s"), schwer && n < 0.5);
            if (gegeben.s) {
              assert.deepEqual(
                Object.keys(gegeben).filter((k) => k !== "dichte"),
                ["a", "b", "s"],
              );
              assert.match(loesung.html, /Höhe h aus der Seitenkante s/);
              assert.ok(groessen.find((g) => g.schluessel === "h").benoetigt);
            } else if (ziel === "oberflaecheninhalt") {
              assert.deepEqual(
                Object.keys(gegeben),
                schwer ? ["a", "b", "h"] : ["a", "b", "ha", "hb"],
              );
              assert.equal(loesung.html.includes("Pythagoras"), schwer);
            }
          }
        }
      });
    }
  }
}
