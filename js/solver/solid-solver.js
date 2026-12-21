/*!
 * solid-solver.js – MTG Körper-Solver (Format: SOLVER-FORMAT.md)
 *
 *   berechneKoerper(koerper, masse, optionen) → Ergebnis
 *
 * Körper:   wuerfel | quader | pyramide | kegel | zylinder | hohlzylinder | kegelstumpf | pyramidenstumpf | prisma | kugel
 * Optionen: einheit, stellen, zwischenstellen, rundung ('exakt' | 'durchgehend' | 'zwischen'), given, inlineStil,
 *           mehrdeutigErlaubt (Standard true: alle Lösungen, relevant beim Prisma mit mehrdeutiger Grundfläche),
 *           einheit.dichte ('g/cm³' | 'kg/dm³' | 'kg/m³' | 't/m³'; Standard je nach Längeneinheit)
 *           diagonale (nur Prisma mit Grundfläche 'allgemein': 'AC' | 'BD' | 'auto')
 *           grundflaeche (nur Prisma: 'dreieck' | Viereck-Typ, siehe quadrilateral-solver.js)
 *
 * Optional bei jedem Körper: masse.dichte (ρ) → zusätzlich Ergebnis `koerpermasse` (Masse m = ρ · V), Stoffliste in `stoffe`.
 * Eingaben pro Körper (genau EINE Variante vollständig angeben, siehe `typen[…].varianten`):
 *   Alle Körper { V, dichte } für die Masse ohne weitere Maße
 *   Würfel { a } | { V } | { AO }              Quader { a, b, c } | { a, b, V } | { a, c, u }
 *   Pyramide { a, b, h | ha | hb | s | V } | { a, b, ha, hb }
 *   Kreiskegel { r, h | s | V }                Kreiszylinder { r, h | V } | { d, h }
 *   Hohlzylinder { r, R, h } | { R, wand, h }  Kreiskegelstumpf { r, R, h | s }
 *   Pyramidenstumpf { a1, a2, h | ha } | { a1, b1, a2, b2, h } | { A1, A2, h }     Kugel { r } | { d }
 *   Prisma { h | V | AM, …Maße der Grundfläche } – die Grundfläche wird vom Dreieck- bzw. Viereck-Solver berechnet.
 *          Die Höhe der Grundfläche (Raute, Trapez) heißt hier hG, weil h die Prismenhöhe ist.
 *
 * Ergebnis: { figur, typ, koerper, bezeichnung, einheit, rundung, gegeben, masse, volumen, oberflaecheninhalt,
 *             darstellbar, darstellbarFehlt (für Renderer: reichen die Maße zum Zeichnen?), hinweise, schritte, kurzschritte, html, kurzHtml, kurzLoesungsweg, eindeutig, anzahlLoesungen, loesungen }
 *
 * Voraussetzung: solver-base.js; für das Prisma zusätzlich triangle-solver.js und quadrilateral-solver.js.
 */
(function (root, factory) {
  const exported = factory();
  root.MTGSolidSolver = exported;
  if (typeof module === "object" && module && module.exports)
    module.exports = exported;
})(
  typeof globalThis !== "undefined"
    ? globalThis
    : typeof window !== "undefined"
      ? window
      : this,
  function () {
    "use strict";

    const Base =
      (typeof globalThis !== "undefined" && globalThis.MTGSolverBase) ||
      (typeof require === "function" ? require("./solver-base.js") : null);
    if (!Base)
      throw new Error(
        "MTGSolverBase nicht gefunden. Bitte solver-base.js vor solid-solver.js laden.",
      );
    const {
      normalisiereMasse,
      normalizeOptions,
      validateVariants,
      neuerRechenweg,
      buildSolutionSet,
      schritteZuHtml,
      istObjekt,
      pruefePositiv,
    } = Base;

    // Verschachtelte Solver erst beim Aufruf auflösen (Ladereihenfolge egal).
    const hole = (name, datei) => {
      const g = typeof globalThis !== "undefined" ? globalThis : {};
      if (g[name]) return g[name];
      if (typeof require === "function") {
        try {
          require(datei);
        } catch (e) {
          /* unten Fehlermeldung */
        }
      }
      if (!g[name])
        throw new Error(
          `${name} nicht gefunden. Bitte ${datei.replace("./", "")} vor solid-solver.js laden.`,
        );
      return g[name];
    };

    const S = {
      grundflaeche: "A<sub>G</sub>",
      mantelflaeche: "A<sub>M</sub>",
      oberflaecheninhalt: "A<sub>O</sub>",
      volumen: "V",
      durchmesser: "d",
      umfangGrundkreis: "u",
      flaechendiagonale: "d<sub>F</sub>",
      raumdiagonale: "d<sub>R</sub>",
      mantellinie: "s",
      seitenkante: "s",
      sektorwinkelGrad: "α",
      ringflaeche: "A<sub>R</sub>",
      grundflaecheAussen: "A<sub>A</sub>",
      grundflaecheInnen: "A<sub>I</sub>",
      umfangGrundkreisAussen: "u<sub>A</sub>",
      umfangGrundkreisInnen: "u<sub>I</sub>",
      mantelflaecheAussen: "A<sub>MA</sub>",
      mantelflaecheInnen: "A<sub>MI</sub>",
      grundflaecheOben: "A<sub>2</sub>",
      grundflaecheUnten: "A<sub>1</sub>",
      geometrischesMittel: "√(A<sub>1</sub> · A<sub>2</sub>)",
      grosskreisUmfang: "u",
      grosskreisFlaeche: "A<sub>K</sub>",
      umfangGrundflaeche: "u",
    };
    const ART = {
      grundflaeche: "flaeche",
      mantelflaeche: "flaeche",
      oberflaecheninhalt: "flaeche",
      volumen: "volumen",
      ringflaeche: "flaeche",
      flaechendiagonale: "laenge",
      sektorwinkelGrad: "winkel",
      grundflaecheAussen: "flaeche",
      grundflaecheInnen: "flaeche",
      mantelflaecheAussen: "flaeche",
      mantelflaecheInnen: "flaeche",
      grundflaecheOben: "flaeche",
      grundflaecheUnten: "flaeche",
      geometrischesMittel: "flaeche",
      grosskreisFlaeche: "flaeche",
    };
    const grundflaechen = [
      "grundflaeche",
      "grundflaecheOben",
      "grundflaecheUnten",
      "grundflaecheAussen",
      "grundflaecheInnen",
      "ringflaeche",
    ];
    const dfn = (rw) => (key, spec) =>
      rw.def(key, {
        sym: S[key],
        art: ART[key] || "laenge",
        ...spec,
      });
    const groessenNamen = {
      volumen: "Volumen",
      volumenD: "Umgerechnetes Volumen",
      seitenkante: "Seitenkante",
      grundflaeche: "Grundfläche",
      grundflaecheOben: "Obere Grundfläche",
      grundflaecheUnten: "Untere Grundfläche",
      grundflaecheAussen: "Äußere Grundfläche",
      grundflaecheInnen: "Innere Grundfläche",
      oberflaecheninhalt: "Oberflächeninhalt",
      mantelflaeche: "Mantelfläche",
      mantelflaecheAussen: "Außenmantelfläche",
      mantelflaecheInnen: "Innenmantelfläche",
      umfangGrundflaeche: "Umfang der Grundfläche",
      umfangGrundkreis: "Umfang des Grundkreises",
      umfangGrundkreisAussen: "Umfang des äußeren Grundkreises",
      umfangGrundkreisInnen: "Umfang des inneren Grundkreises",
      flaechendiagonale: "Flächendiagonale",
      raumdiagonale: "Raumdiagonale",
      durchmesser: "Durchmesser",
      mantellinie: "Mantellinie",
      sektorwinkelGrad: "Mittelpunktswinkel des Mantelsektors",
      ringflaeche: "Ringfläche",
      geometrischesMittel: "Geometrisches Mittel der Grundflächen",
      grosskreisUmfang: "Umfang des Großkreises",
      grosskreisFlaeche: "Flächeninhalt des Großkreises",
    };
    const AO = `${groessenNamen.oberflaecheninhalt} ${S.oberflaecheninhalt}`;
    const ZIELE = ["volumen", "oberflaecheninhalt"];

    const seitenLabels = {
      seitenflaeche1: "Seitenfläche A_1",
      seitenflaeche2: "Seitenfläche A_2",
      seitenflaeche3: "Seitenfläche A_3",
      seitenflaeche4: "Seitenfläche A_4",
    };

    function seitenflaeche(D, nummer, text, formel, fn) {
      D("seitenflaeche" + nummer, {
        abschnitt: "Seitenflächen",
        art: "flaeche",
        sym: "A<sub>" + nummer + "</sub>",
        text,
        formel,
        fn,
      });
    }

    function mantelAusPaaren(D, erste, zweite, text) {
      D("mantelflaeche", {
        abschnitt: "Mantelfläche",
        text,
        formel: `2 · {${erste}} + 2 · {${zweite}}`,
        fn: (v) => 2 * v[erste] + 2 * v[zweite],
      });
    }

    const KOERPER_META = {
      wuerfel: {
        zeichenmasse: ["a"],
        bezeichnung: "Würfel",
        felder: ["a", "V", "AO"],
        varianten: [["a"], ["V"], ["AO"]],
        hinweis: "Kantenlänge, Volumen oder Oberflächeninhalt.",
        beispiel: { a: 3 },
        labels: { a: "Kantenlänge a", AO: "Oberflächeninhalt A_O" },
      },
      quader: {
        zeichenmasse: ["a", "b", "c"],
        bezeichnung: "Quader",
        felder: ["a", "b", "c", "V", "u"],
        varianten: [
          ["a", "b", "c"],
          ["a", "b", "V"],
          ["a", "c", "u"],
        ],
        hinweis:
          "Drei Kanten, a und b mit Volumen oder a und c mit Grundflächenumfang u.",
        beispiel: { a: 2, b: 3, c: 4 },
        labels: {
          a: "Kante a",
          b: "Kante b",
          c: "Kante c",
          u: "Umfang der Grundfläche u",
        },
      },
      pyramide: {
        zeichenmasse: ["a", "b", "h"],
        bezeichnung: "Pyramide",
        felder: ["a", "b", "h", "ha", "hb", "s", "V"],
        varianten: [
          ["a", "b", "h"],
          ["a", "b", "ha"],
          ["a", "b", "hb"],
          ["a", "b", "s"],
          ["a", "b", "V"],
          ["a", "b", "ha", "hb"],
        ],
        hinweis:
          "Gerade Pyramide (Spitze über der Mitte) mit rechteckiger Grundfläche a × b und einer passenden Höhen- oder Volumenangabe.",
        beispiel: { a: 4, b: 6, h: 5 },
        labels: {
          a: "Grundkante a",
          b: "Grundkante b",
          h: "Körperhöhe h",
          ha: "Seitenhöhe h_a",
          hb: "Seitenhöhe h_b",
          s: "Seitenkante s",
        },
      },
      kegel: {
        zeichenmasse: ["r", "h"],
        bezeichnung: "Kreiskegel",
        felder: ["r", "h", "s", "V"],
        varianten: [
          ["r", "h"],
          ["r", "s"],
          ["r", "V"],
        ],
        hinweis:
          "Gerader Kreiskegel: Radius r und eine zweite geeignete Angabe.",
        beispiel: { r: 3, h: 4 },
        labels: { s: "Mantellinie s" },
      },
      zylinder: {
        zeichenmasse: ["r", "h"],
        bezeichnung: "Kreiszylinder",
        felder: ["r", "h", "V", "d"],
        varianten: [
          ["r", "h"],
          ["r", "V"],
          ["d", "h"],
        ],
        labels: { d: "Durchmesser d" },
        hinweis:
          "Radius mit Höhe oder Volumen, alternativ Durchmesser mit Höhe.",
        beispiel: { r: 3, h: 4 },
      },
      hohlzylinder: {
        zeichenmasse: ["r", "R", "h"],
        bezeichnung: "Hohlzylinder",
        felder: ["r", "R", "h", "wand"],
        varianten: [
          ["r", "R", "h"],
          ["R", "wand", "h"],
        ],
        hinweis: "Außenradius R, Höhe h und Innenradius r oder Wandstärke w.",
        beispiel: { r: 2, R: 3, h: 4 },
        labels: {
          r: "Innenradius r",
          R: "Außenradius R",
          wand: "Wandstärke w",
        },
      },
      kegelstumpf: {
        zeichenmasse: ["r", "R", "h"],
        bezeichnung: "Kreiskegelstumpf",
        felder: ["r", "R", "h", "s"],
        varianten: [
          ["r", "R", "h"],
          ["r", "R", "s"],
        ],
        hinweis:
          "Gerader Kreiskegelstumpf: oberer Radius r, unterer Radius R (größer als r) und Höhe h oder Mantellinie s.",
        beispiel: { r: 2, R: 4, h: 3 },
        labels: {
          r: "Oberer Radius r",
          R: "Unterer Radius R",
          s: "Mantellinie s",
        },
      },
      pyramidenstumpf: {
        zeichenmasse: ["a1", "b1", "a2", "b2", "h"],
        bezeichnung: "Pyramidenstumpf",
        felder: ["a1", "b1", "a2", "b2", "A1", "A2", "h", "ha"],
        varianten: [
          ["a1", "a2", "h"],
          ["a1", "b1", "a2", "b2", "h"],
          ["A1", "A2", "h"],
          ["a1", "a2", "ha"],
        ],
        hinweis:
          "Gerader Pyramidenstumpf: Seiten der beiden ähnlichen Rechteck-Grundflächen (ohne b₁, b₂: quadratisch) oder nur die Grundflächen A₁ und A₂ (dann ohne Oberfläche).",
        beispiel: { a1: 6, b1: 4, a2: 3, b2: 2, h: 4 },
        labels: {
          a1: "Untere Seite a₁",
          b1: "Untere Seite b₁",
          a2: "Obere Seite a₂",
          b2: "Obere Seite b₂",
          A1: "Untere Grundfläche A₁",
          A2: "Obere Grundfläche A₂",
          ha: "Seitenhöhe h_a",
        },
      },
      prisma: {
        zeichenmasse: ["h"],
        bezeichnung: "Prisma",
        felder: ["h", "grundflaeche"],
        varianten: null,
        hinweis:
          "Gerades Prisma: Prismenhöhe h und eine Grundfläche (Dreieck oder Viereck) mit ihren Maßen.",
        beispiel: { h: 5, a: 3, b: 4, c: 5 },
        labels: { h: "Prismenhöhe h", hG: "Höhe h_G der Grundfläche" },
        grundflaecheStandard: "dreieck",
      },
      kugel: {
        zeichenmasse: ["r"],
        bezeichnung: "Kugel",
        felder: ["r", "d"],
        varianten: [["r"], ["d"]],
        labels: { d: "Durchmesser d" },
        hinweis: "Radius oder Durchmesser.",
        beispiel: { r: 3 },
      },
    };

    // Wertetafel: nur Stoffe mit einem einzelnen Dichtewert.
    const SOLID_LIQUID_DENSITY_UNIT = "g/cm³";
    const GAS_DENSITY_UNIT = "kg/m³";
    const STOFFE = [
      // Feste Stoffe bei 25 °C, sofern beim Stoff keine andere Temperatur steht.
      ["Aluminium", 2.7],
      ["Beton", 2.3],
      ["Blei", 11.34],
      ["Diamant", 3.51],
      ["Eis (bei 0 °C)", 0.917],
      ["Eisen", 7.86],
      ["Glas (Quarzglas)", 2.2],
      ["Gold", 19.3],
      ["Graphit", 2.26],
      ["Konstantan", 8.8],
      ["Kupfer", 8.96],
      ["Magnesium", 1.74],
      ["Silber", 10.5],
      ["Stahl", 7.8],
      ["Zink", 7.14],
      ["Zinn", 7.28],
      // Flüssigkeiten bei 25 °C.
      ["Aceton", 0.79],
      ["Dieselkraftstoff", 0.84],
      ["Glycerin", 1.26],
      ["Petroleum", 0.76],
      ["Quecksilber", 13.53],
      ["Spiritus", 0.83],
      ["Wasser (destilliert)", 0.997],
      ["Wasser (Meerwasser)", 1.02],
      // Gase bei 101,3 kPa und 0 °C.
      ["Ammoniak", 0.77, GAS_DENSITY_UNIT],
      ["Chlor", 3.214, GAS_DENSITY_UNIT],
      ["Helium", 0.179, GAS_DENSITY_UNIT],
      ["Kohlenstoffdioxid", 1.977, GAS_DENSITY_UNIT],
      ["Luft", 1.29, GAS_DENSITY_UNIT],
      ["Propan", 2.01, GAS_DENSITY_UNIT],
      ["Sauerstoff", 1.429, GAS_DENSITY_UNIT],
      ["Stickstoff", 1.251, GAS_DENSITY_UNIT],
      ["Wasserstoff", 0.0899, GAS_DENSITY_UNIT],
    ].map(([name, dichte, einheit = SOLID_LIQUID_DENSITY_UNIT]) => ({
      name,
      dichte,
      einheit,
    }));

    function stoffdichte(stoff, einheit) {
      if (!Object.hasOwn(Base.DICHTEEINHEITEN, einheit))
        throw new Error("Unbekannte Dichteeinheit.");
      if (stoff.einheit === GAS_DENSITY_UNIT)
        return einheit === GAS_DENSITY_UNIT
          ? stoff.dichte
          : stoff.dichte / 1000;
      return einheit === GAS_DENSITY_UNIT ? stoff.dichte * 1000 : stoff.dichte;
    }

    /** Masse m = ρ · V; rechnet das Volumen bei Bedarf in die Volumeneinheit der Dichte um. */
    function ergaenzeMasse(rw, opt, dichte) {
      const e = opt.einheit;
      const laenge = /^(mm|cm|dm|m|km)³$/.exec(e.volumen)?.[1];
      if (!laenge)
        throw new Error(
          "Wähle für die Massenberechnung eine Volumeneinheit (z. B. cm³).",
        );
      rw.gegeben("dichte", dichte, { art: "dichte", sym: "ρ" });
      const von = Base.LAENGE_IN_M[laenge],
        nach = Base.LAENGE_IN_M[e.dichteVolumen.slice(0, -1)];
      const exponent = 3 * (Math.log10(von) - Math.log10(nach));
      let vol = "volumen";
      if (exponent !== 0) {
        const faktor = 10 ** exponent;
        rw.def("volumenD", {
          abschnitt: "Masse m",
          art: "volumenD",
          sym: "V",
          hilfs: true,
          text: `Die Dichte ist in ${e.dichte} angegeben, deshalb wird das Volumen in ${e.dichteVolumen} umgerechnet.`,
          formel: `{volumen} · ${Base.fmtZahl(faktor, Math.max(0, -exponent))}`,
          stellen: (wert) =>
            Base.signifikanteStellen(wert) + (opt.rundung === "exakt" ? 10 : 0),
          fn: (v) => v.volumen * faktor,
        });
        vol = "volumenD";
      }
      rw.def("koerpermasse", {
        abschnitt: "Masse m",
        art: "masse",
        sym: "m",
        ziel: true,
        text: "Aus der Dichte ρ = m : V folgt m = ρ · V.",
        formel: `{dichte} · {${vol}}`,
        pruefe: (v) =>
          v[vol] <= 0
            ? "Das Volumen ist bei der gewählten Rundung 0 und damit auch die Masse. Wähle eine kleinere Längeneinheit (z. B. dm statt m) oder mehr Nachkommastellen."
            : null,
        ausgabe: (wert, stellen) => {
          if (wert >= 1) return undefined;
          const einheiten = ["t", "kg", "g", "mg"];
          let index = einheiten.indexOf(e.masse),
            faktor = 1;
          while (wert * faktor < 1 && index < einheiten.length - 1) {
            index++;
            faktor *= 1000;
          }
          if (faktor === 1) return undefined;
          return {
            faktor,
            einheit: einheiten[index],
            stellen: Math.max(stellen, Base.signifikanteStellen(wert * faktor)),
          };
        },
        fn: (v) => v.dichte * v[vol],
      });
    }

    const GRUNDFLAECHE_ALT = {
      al: "dreieck",
      pa: "parallelogramm",
      tr: "gleichschenkliges-trapez",
      ra: "raute",
    };
    function grundflaechenNamen() {
      const Q = hole("MTGQuadrilateralSolver", "./quadrilateral-solver.js");
      return {
        dreieck: "Dreieck",
        ...Object.fromEntries(
          Object.entries(Q.typen).map(([k, t]) => [k, t.bezeichnung]),
        ),
      };
    }

    /**
     * Grundflächen des Prismas mit allen Angaben für Oberflächen: je Typ bezeichnung, felder, varianten, labels, hinweis, beispiel(e)
     * (die Höhe der Grundfläche heißt hier hG, weil h die Prismenhöhe ist).
     */
    function grundflaechenTypen() {
      const Q = hole("MTGQuadrilateralSolver", "./quadrilateral-solver.js");
      const T = hole("MTGTriangleSolver", "./triangle-solver.js");
      const ren = (k) => (k === "h" ? "hG" : k);
      const kopie = (t, istDreieck) => {
        if (istDreieck) return JSON.parse(JSON.stringify(t));
        const c = JSON.parse(JSON.stringify(t));
        c.felder = c.felder.map(ren);
        if (c.varianten) c.varianten = c.varianten.map((v) => v.map(ren));
        if (c.labels)
          c.labels = Object.fromEntries(
            Object.entries(c.labels).map(([k, v]) => [ren(k), v]),
          );
        const mass = (m) =>
          Object.fromEntries(Object.entries(m).map(([k, v]) => [ren(k), v]));
        if (c.beispiel) c.beispiel = mass(c.beispiel);
        if (c.beispiele)
          c.beispiele = c.beispiele.map((b) => ({
            ...b,
            masse: mass(b.masse),
          }));
        return c;
      };
      return {
        dreieck: kopie(T.typen.dreieck, true),
        ...Object.fromEntries(
          Object.entries(Q.typen).map(([k, t]) => [k, kopie(t, false)]),
        ),
      };
    }

    // Lässt sich die Lösung zeichnen? (alle Zeichenmaße vorhanden; beim Prisma zusätzlich die der Grundfläche)
    function darstellbarkeit(koerper, r) {
      const m = r.masse || {};
      const fehlt = [...(KOERPER_META[koerper].zeichenmasse || [])].filter(
        (k) => typeof m[k] !== "number",
      );
      if (koerper === "prisma") {
        const gm = r.grundflaechenMasse || {};
        const noetig =
          r.grundflaechenart === "dreieck"
            ? ["a", "b", "c"]
            : ["a", "b", "c", "d", "alpha", "beta"];
        fehlt.push(...noetig.filter((k) => typeof gm[k] !== "number"));
      }
      return { darstellbar: fehlt.length === 0, darstellbarFehlt: fehlt };
    }

    const gegebenAus = (masse, variante) =>
      Object.fromEntries(variante.map((k) => [k, masse[k]]));

    /* ---------------- Körper ---------------- */
    function wuerfel(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const variante = validateVariants(
        masse,
        meta.varianten,
        meta.bezeichnung,
      );
      if (variante.includes("AO")) {
        rw.gegeben("oberflaecheninhalt", masse.AO, {
          art: "flaeche",
          sym: S.oberflaecheninhalt,
          eingabe: "AO",
          ziel: true,
        });
        D("a", {
          abschnitt: "Kantenlänge aus dem Oberflächeninhalt",
          text: "Ein Würfel hat sechs gleich große Quadrate. Teile den Oberflächeninhalt durch sechs und ziehe aus der Fläche eines Quadrats die Quadratwurzel.",
          formel: "√({oberflaecheninhalt} : 6)",
          fn: (v) => Math.sqrt(v.oberflaecheninhalt / 6),
        });
      } else if (variante.includes("V")) {
        rw.gegeben("volumen", masse.V, {
          art: "volumen",
          sym: "V",
          eingabe: "V",
          ziel: true,
        });
        D("a", {
          abschnitt: "Kantenlänge a aus dem Volumen",
          sym: "a",
          text: "Das Würfelvolumen ist a³. Die Kubikwurzel liefert daher die Kantenlänge.",
          formel: "∛({volumen})",
          fn: (v) => Math.cbrt(v.volumen),
        });
      } else rw.gegeben("a", masse.a);
      const W = "Weitere Maße des Würfels";
      D("grundflaeche", {
        abschnitt: W,
        text: "Grundfläche, Mantelfläche und Diagonalen aus der Kantenlänge a",
        formel: "{a^2}",
        fn: (v) => v.a ** 2,
      });
      D("mantelflaeche", {
        abschnitt: W,
        formel: "4 · {a^2}",
        fn: (v) => 4 * v.a ** 2,
      });
      D("flaechendiagonale", {
        abschnitt: W,
        formel: "{a} · √2",
        fn: (v) => v.a * Math.SQRT2,
      });
      D("raumdiagonale", {
        abschnitt: W,
        formel: "{a} · √3",
        fn: (v) => v.a * Math.sqrt(3),
      });
      if (!rw.hat("volumen"))
        D("volumen", {
          abschnitt: "Volumen V",
          ziel: true,
          text: "Länge, Breite und Höhe entsprechen beim Würfel derselben Kantenlänge.",
          formel: "{a^3}",
          zwischen: (v, f) => [f.eingesetzt("{a} · {a} · {a}")],
          fn: (v) => v.a ** 3,
        });
      if (!rw.hat("oberflaecheninhalt"))
        D("oberflaecheninhalt", {
          abschnitt: AO,
          ziel: true,
          text: "Der Würfel wird von 6 gleich großen Quadraten begrenzt.",
          formel: "6 · {a^2}",
          zwischen: (v, f) => [`6 · ${f.fl(v.a ** 2)}`],
          fn: (v) => 6 * v.a ** 2,
        });
      return rw;
    }

    function quader(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const variante = validateVariants(
        masse,
        meta.varianten,
        meta.bezeichnung,
      );
      rw.gegeben("a", masse.a);
      if (variante.includes("u")) {
        rw.gegeben("umfangGrundflaeche", masse.u, { sym: "u", eingabe: "u" });
        D("b", {
          abschnitt: "Breite aus dem Grundflächenumfang",
          text: "Gegenüberliegende Rechteckseiten sind gleich lang. Der halbe Umfang ist a + b.",
          formel: "{umfangGrundflaeche} : 2 − {a}",
          pruefe: (v) =>
            v.umfangGrundflaeche <= 2 * v.a
              ? "Der Umfang muss größer als 2a sein."
              : null,
          fn: (v) => v.umfangGrundflaeche / 2 - v.a,
        });
      } else rw.gegeben("b", masse.b);
      if (variante.includes("V")) {
        rw.gegeben("volumen", masse.V, {
          art: "volumen",
          sym: "V",
          eingabe: "V",
          ziel: true,
        });
        D("grundflaeche", {
          abschnitt: "Kantenlänge c aus dem Volumen",
          text: "Grundfläche",
          formel: "{a} · {b}",
          fn: (v) => v.a * v.b,
        });
        D("c", {
          abschnitt: "Kantenlänge c aus dem Volumen",
          sym: "c",
          text: "Aus V = A<sub>G</sub> · c folgt",
          formel: "{volumen} : {grundflaeche}",
          fn: (v) => v.volumen / v.grundflaeche,
        });
      } else rw.gegeben("c", masse.c);
      const W = "Weitere Maße des Quaders";
      if (!rw.hat("grundflaeche"))
        D("grundflaeche", {
          abschnitt: W,
          text: "Grundfläche, Mantelfläche und Raumdiagonale",
          formel: "{a} · {b}",
          fn: (v) => v.a * v.b,
        });
      if (!rw.hat("umfangGrundflaeche"))
        D("umfangGrundflaeche", {
          abschnitt: W,
          formel: "2 · ({a} + {b})",
          fn: (v) => 2 * (v.a + v.b),
        });
      D("mantelflaeche", {
        abschnitt: W,
        formel: "{umfangGrundflaeche} · {c}",
        fn: (v) => v.umfangGrundflaeche * v.c,
      });
      D("raumdiagonale", {
        abschnitt: W,
        formel: "√({a^2} + {b^2} + {c^2})",
        zwischen: (v, f) => [
          `√(${f.fl(v.a ** 2)} + ${f.fl(v.b ** 2)} + ${f.fl(v.c ** 2)})`,
        ],
        fn: (v) => Math.sqrt(v.a ** 2 + v.b ** 2 + v.c ** 2),
      });
      if (!rw.hat("volumen"))
        D("volumen", {
          abschnitt: "Volumen V",
          ziel: true,
          text: "Die rechteckige Grundfläche hat den Inhalt a · b. Multipliziere ihn mit der Höhe c.",
          formel: "{a} · {b} · {c}",
          fn: (v) => v.a * v.b * v.c,
        });
      D("oberflaecheninhalt", {
        abschnitt: AO,
        ziel: true,
        text: "Der Quader hat drei Paare gleich großer Rechtecke.",
        formel: "2 · ({a} · {b} + {a} · {c} + {b} · {c})",
        zwischen: (v, f) => [
          `2 · (${f.fl(v.a * v.b)} + ${f.fl(v.a * v.c)} + ${f.fl(v.b * v.c)})`,
          `2 · ${f.fl(v.a * v.b + v.a * v.c + v.b * v.c)}`,
        ],
        fn: (v) => 2 * (v.a * v.b + v.a * v.c + v.b * v.c),
      });
      return rw;
    }

    function pyramide(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const variante = validateVariants(
        masse,
        meta.varianten,
        meta.bezeichnung,
      );
      rw.gegeben("a", masse.a);
      rw.gegeben("b", masse.b);
      if (variante.includes("h")) rw.gegeben("h", masse.h);
      else if (variante.includes("ha")) {
        rw.gegeben("ha", masse.ha);
        if (variante.includes("hb")) {
          const h2 = masse.ha ** 2 - (masse.b / 2) ** 2;
          const vergleich = masse.hb ** 2 - (masse.a / 2) ** 2;
          if (
            vergleich <= 0 ||
            Math.abs(h2 - vergleich) > 1e-8 * Math.max(h2, vergleich)
          ) {
            throw new Error(
              "Die beiden Seitenhöhen passen nicht zu den Grundkanten.",
            );
          }
          rw.gegeben("hb", masse.hb);
        }
        D("h", {
          abschnitt: "Höhe h aus der Seitenhöhe h<sub>a</sub>",
          text: "Satz des Pythagoras im Dreieck aus h, b/2 und h<sub>a</sub>",
          pruefe: (v) =>
            v.ha <= v.b / 2
              ? "Die Seitenhöhe ha muss größer sein als b/2."
              : null,
          weg: [
            { l: "[[h]]² + ({b} : 2)²", r: "{ha^2}", umf: "− ({b} : 2)²" },
            { l: "[[h]]²", r: "{ha^2} − ({b} : 2)²", umf: "√" },
          ],
          formel: "√({ha^2} − ({b} : 2)²)",
          zwischen: (v, f) => [
            `√(${f.fl(v.ha ** 2)} − ${f.fl((v.b / 2) ** 2)})`,
          ],
          fn: (v) => Math.sqrt(v.ha ** 2 - (v.b / 2) ** 2),
        });
      } else if (variante.includes("hb")) {
        rw.gegeben("hb", masse.hb);
        D("h", {
          abschnitt: "Höhe h aus der Seitenhöhe h<sub>b</sub>",
          text: "Satz des Pythagoras im Dreieck aus h, a/2 und h<sub>b</sub>",
          pruefe: (v) =>
            v.hb <= v.a / 2
              ? "Die Seitenhöhe hb muss größer sein als a/2."
              : null,
          weg: [
            { l: "[[h]]² + ({a} : 2)²", r: "{hb^2}", umf: "− ({a} : 2)²" },
            { l: "[[h]]²", r: "{hb^2} − ({a} : 2)²", umf: "√" },
          ],
          formel: "√({hb^2} − ({a} : 2)²)",
          zwischen: (v, f) => [
            `√(${f.fl(v.hb ** 2)} − ${f.fl((v.a / 2) ** 2)})`,
          ],
          fn: (v) => Math.sqrt(v.hb ** 2 - (v.a / 2) ** 2),
        });
      } else if (variante.includes("s")) {
        rw.gegeben("seitenkante", masse.s, { eingabe: "s", sym: "s" });
        D("h", {
          abschnitt: "Höhe h aus der Seitenkante s",
          text: "Satz des Pythagoras im Dreieck aus h, halber Grundflächendiagonale und s",
          pruefe: (v) =>
            v.seitenkante <= Math.hypot(v.a, v.b) / 2
              ? "Die Seitenkante s muss größer sein als die halbe Diagonale der Grundfläche."
              : null,
          weg: [
            {
              l: "[[h]]² + ({a} : 2)² + ({b} : 2)²",
              r: "{seitenkante^2}",
              umf: "− ({a} : 2)² − ({b} : 2)²",
            },
            {
              l: "[[h]]²",
              r: "{seitenkante^2} − ({a} : 2)² − ({b} : 2)²",
              umf: "√",
            },
          ],
          formel: "√({seitenkante^2} − ({a} : 2)² − ({b} : 2)²)",
          zwischen: (v, f) => [
            `√(${f.fl(v.seitenkante ** 2)} − ${f.fl((v.a / 2) ** 2)} − ${f.fl((v.b / 2) ** 2)})`,
          ],
          fn: (v) =>
            Math.sqrt(v.seitenkante ** 2 - (v.a / 2) ** 2 - (v.b / 2) ** 2),
        });
      } else {
        rw.gegeben("volumen", masse.V, {
          art: "volumen",
          sym: "V",
          eingabe: "V",
          ziel: true,
        });
        D("grundflaeche", {
          abschnitt: "Höhe h aus dem Volumen",
          text: "Grundfläche (Rechteck)",
          formel: "{a} · {b}",
          fn: (v) => v.a * v.b,
        });
        D("h", {
          abschnitt: "Höhe h aus dem Volumen",
          sym: "h",
          text: "Aus V = ⅓ · A<sub>G</sub> · h folgt",
          formel: "3 · {volumen} : {grundflaeche}",
          fn: (v) => (3 * v.volumen) / v.grundflaeche,
        });
      }
      if (!rw.hat("grundflaeche") || !rw.hat("volumen")) {
        if (!rw.hat("grundflaeche"))
          D("grundflaeche", {
            abschnitt: opt.loesungFuer ? "Grundfläche" : "Volumen V",
            text: "Grundfläche (Rechteck)",
            formel: "{a} · {b}",
            fn: (v) => v.a * v.b,
          });
        if (!rw.hat("volumen"))
          D("volumen", {
            abschnitt: "Volumen V",
            ziel: true,
            text: "Die Pyramide hat ein Drittel des Volumens eines Prismas mit gleicher Grundfläche und gleicher Höhe.",
            ...(opt.direkteFormel
              ? {
                  formel: "⅓ · {a} · {b} · {h}",
                  fn: (v) => (v.a * v.b * v.h) / 3,
                }
              : {
                  formel: "⅓ · {grundflaeche} · {h}",
                  fn: (v) => (v.grundflaeche * v.h) / 3,
                }),
          });
      }
      const M = "Seitenhöhen und Seitenkante";
      if (!rw.hat("ha")) {
        D("ha", {
          abschnitt: opt.loesungFuer
            ? "Seitenhöhen mit dem Satz des Pythagoras"
            : M,
          text: "Höhe der Seitenflächen über der Kante a",
          formel: "√({h^2} + ({b} : 2)²)",
          zwischen: (v, f) => [
            `√(${f.fl(v.h ** 2)} + ${f.fl((v.b / 2) ** 2)})`,
          ],
          fn: (v) => Math.hypot(v.h, v.b / 2),
        });
      }
      if (!rw.hat("hb")) {
        D("hb", {
          abschnitt: opt.loesungFuer
            ? "Seitenhöhen mit dem Satz des Pythagoras"
            : M,
          text: "Höhe der Seitenflächen über der Kante b",
          formel: "√({h^2} + ({a} : 2)²)",
          zwischen: (v, f) => [
            `√(${f.fl(v.h ** 2)} + ${f.fl((v.a / 2) ** 2)})`,
          ],
          fn: (v) => Math.hypot(v.h, v.a / 2),
        });
      }
      if (!rw.hat("seitenkante"))
        D("seitenkante", {
          abschnitt: M,
          text: "Seitenkante s",
          formel: "√({h^2} + ({a} : 2)² + ({b} : 2)²)",
          fn: (v) => Math.sqrt(v.h ** 2 + (v.a / 2) ** 2 + (v.b / 2) ** 2),
        });
      seitenflaeche(
        D,
        1,
        "Fläche eines Dreiecks mit der Grundseite a",
        "½ · {a} · {ha}",
        (v) => (v.a * v.ha) / 2,
      );
      seitenflaeche(
        D,
        2,
        "Fläche eines Dreiecks mit der Grundseite b",
        "½ · {b} · {hb}",
        (v) => (v.b * v.hb) / 2,
      );
      mantelAusPaaren(
        D,
        "seitenflaeche1",
        "seitenflaeche2",
        "Gegenüberliegende Dreiecke sind gleich groß. Deshalb zählen wir jede der beiden Flächen zweimal.",
      );
      D("oberflaecheninhalt", {
        abschnitt: AO,
        ziel: true,
        text: "Die Oberfläche besteht aus der rechteckigen Grundfläche und den vier Dreiecken des Mantels.",
        ...(opt.direkteFormel
          ? {
              formel: "{a} · {b} + {a} · {ha} + {b} · {hb}",
              fn: (v) => v.a * v.b + v.a * v.ha + v.b * v.hb,
            }
          : {
              formel: "{grundflaeche} + {mantelflaeche}",
              fn: (v) => v.grundflaeche + v.mantelflaeche,
            }),
      });
      return rw;
    }

    function kegel(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const variante = validateVariants(
        masse,
        meta.varianten,
        meta.bezeichnung,
      );
      rw.gegeben("r", masse.r);
      if (variante.includes("h")) rw.gegeben("h", masse.h);
      else if (variante.includes("s")) {
        rw.gegeben("mantellinie", masse.s, { eingabe: "s", sym: "s" });
        D("h", {
          abschnitt: "Höhe h aus der Mantellinie s",
          text: "Satz des Pythagoras im Achsenschnitt (r, h, s)",
          pruefe: (v) =>
            v.mantellinie <= v.r
              ? "Die Mantellinie s muss größer sein als der Radius r."
              : null,
          weg: [
            { l: "{r^2} + [[h]]²", r: "{mantellinie^2}", umf: "− {r^2}" },
            { l: "[[h]]²", r: "{mantellinie^2} − {r^2}", umf: "√" },
          ],
          formel: "√({mantellinie^2} − {r^2})",
          zwischen: (v, f) => [
            `√(${f.fl(v.mantellinie ** 2)} − ${f.fl(v.r ** 2)})`,
          ],
          fn: (v) => Math.sqrt(v.mantellinie ** 2 - v.r ** 2),
        });
      } else {
        rw.gegeben("volumen", masse.V, {
          art: "volumen",
          sym: "V",
          eingabe: "V",
          ziel: true,
        });
        D("grundflaeche", {
          abschnitt: "Höhe h aus dem Volumen",
          text: "Grundfläche",
          formel: "π · {r^2}",
          fn: (v) => Math.PI * v.r ** 2,
        });
        D("h", {
          abschnitt: "Höhe h aus dem Volumen",
          sym: "h",
          text: "Aus V = ⅓ · A<sub>G</sub> · h folgt",
          formel: "3 · {volumen} : {grundflaeche}",
          fn: (v) => (3 * v.volumen) / v.grundflaeche,
        });
      }
      if (!rw.hat("volumen")) {
        D("volumen", {
          abschnitt: "Volumen V",
          ziel: true,
          text: "Der Kegel hat ein Drittel des Volumens eines Zylinders mit gleicher Kreisfläche und gleicher Höhe.",
          formel: "⅓ · π · {r^2} · {h}",
          zwischen: (v, f) => [
            `⅓ · π · ${f.fl(v.r ** 2)} · ${f.eingesetzt("{h}")}`,
          ],
          fn: (v) => (Math.PI * v.r ** 2 * v.h) / 3,
        });
      }
      const M = "Mantellinie, weitere Maße und Oberflächeninhalt A<sub>O</sub>";
      if (!rw.hat("mantellinie")) {
        D("mantellinie", {
          abschnitt: M,
          text: "Mantellinie s",
          formel: "√({r^2} + {h^2})",
          zwischen: (v, f) => [`√(${f.fl(v.r ** 2)} + ${f.fl(v.h ** 2)})`],
          fn: (v) => Math.hypot(v.r, v.h),
        });
      }
      D("durchmesser", {
        abschnitt: M,
        text: "Durchmesser, Grundkreisumfang und Mittelpunktswinkel des Netzes",
        formel: "2 · {r}",
        fn: (v) => 2 * v.r,
      });
      D("umfangGrundkreis", {
        abschnitt: M,
        formel: "2 · π · {r}",
        fn: (v) => 2 * Math.PI * v.r,
      });
      D("sektorwinkelGrad", {
        abschnitt: M,
        formel: "360° · {r} : {mantellinie}",
        fn: (v) => (360 * v.r) / v.mantellinie,
      });
      if (!rw.hat("grundflaeche"))
        D("grundflaeche", {
          abschnitt: M,
          text: "Grundfläche",
          formel: "π · {r^2}",
          fn: (v) => Math.PI * v.r ** 2,
        });
      D("mantelflaeche", {
        abschnitt: M,
        text: "Mantelfläche",
        formel: "π · {r} · {mantellinie}",
        fn: (v) => Math.PI * v.r * v.mantellinie,
      });
      D("oberflaecheninhalt", {
        abschnitt: M,
        ziel: true,
        text: "Die Oberfläche besteht aus der kreisförmigen Grundfläche und dem Mantel, der sich zu einem Kreissektor abwickeln lässt.",
        formel: "{grundflaeche} + {mantelflaeche}",
        fn: (v) => v.grundflaeche + v.mantelflaeche,
      });
      return rw;
    }

    function radius(rw, masse) {
      if (masse.d === undefined) return rw.gegeben("r", masse.r);
      rw.gegeben("durchmesser", masse.d, { sym: "d", eingabe: "d" });
      rw.def("r", {
        abschnitt: "Radius aus dem Durchmesser",
        text: "Der Durchmesser besteht aus zwei Radien.",
        formel: "{durchmesser} : 2",
        fn: (v) => v.durchmesser / 2,
      });
    }

    function zylinder(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const variante = validateVariants(
        masse,
        meta.varianten,
        meta.bezeichnung,
      );
      radius(rw, masse);
      if (variante.includes("h")) rw.gegeben("h", masse.h);
      else {
        rw.gegeben("volumen", masse.V, {
          art: "volumen",
          sym: "V",
          eingabe: "V",
          ziel: true,
        });
        D("grundflaeche", {
          abschnitt: "Höhe h aus dem Volumen",
          text: "Grundfläche",
          formel: "π · {r^2}",
          fn: (v) => Math.PI * v.r ** 2,
        });
        D("h", {
          abschnitt: "Höhe h aus dem Volumen",
          sym: "h",
          text: "Aus V = A<sub>G</sub> · h folgt",
          formel: "{volumen} : {grundflaeche}",
          fn: (v) => v.volumen / v.grundflaeche,
        });
      }
      if (!rw.hat("volumen")) {
        D("volumen", {
          abschnitt: "Volumen V",
          ziel: true,
          text: "Der Querschnitt ist auf jeder Höhe ein gleich großer Kreis. Multipliziere seinen Flächeninhalt mit der Höhe.",
          formel: "π · {r^2} · {h}",
          zwischen: (v, f) => [
            `π · ${f.fl(v.r ** 2)} · ${f.eingesetzt("{h}")}`,
          ],
          fn: (v) => Math.PI * v.r ** 2 * v.h,
        });
      }
      const M = "Weitere Maße und Oberflächeninhalt A<sub>O</sub>";
      if (!rw.hat("durchmesser"))
        D("durchmesser", {
          abschnitt: M,
          text: "Durchmesser und Grundkreisumfang",
          formel: "2 · {r}",
          fn: (v) => 2 * v.r,
        });
      D("umfangGrundkreis", {
        abschnitt: M,
        formel: "2 · π · {r}",
        fn: (v) => 2 * Math.PI * v.r,
      });
      if (!rw.hat("grundflaeche"))
        D("grundflaeche", {
          abschnitt: M,
          text: "Grund- und Deckfläche (zwei gleiche Kreise)",
          formel: "π · {r^2}",
          fn: (v) => Math.PI * v.r ** 2,
        });
      D("mantelflaeche", {
        abschnitt: M,
        text: "Mantelfläche (Rechteck mit Umfang 2πr und Höhe h)",
        formel: "2 · π · {r} · {h}",
        fn: (v) => 2 * Math.PI * v.r * v.h,
      });
      D("oberflaecheninhalt", {
        abschnitt: M,
        ziel: true,
        text: "Zur Mantelfläche kommen die beiden gleich großen Kreisflächen.",
        formel: "2 · {grundflaeche} + {mantelflaeche}",
        fn: (v) => 2 * v.grundflaeche + v.mantelflaeche,
      });
      return rw;
    }

    function hohlzylinder(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      validateVariants(masse, meta.varianten, meta.bezeichnung);
      if (masse.R <= masse.r)
        throw new Error(
          "Beim Hohlzylinder muss der Außenradius R größer sein als der Innenradius r.",
        );
      rw.gegeben("R", masse.R);
      rw.gegeben("h", masse.h);
      if (masse.wand !== undefined) {
        rw.gegeben("wand", masse.wand, { sym: "w" });
        D("r", {
          abschnitt: "Innenradius aus der Wandstärke",
          formel: "{R} − {wand}",
          pruefe: (v) =>
            v.wand >= v.R
              ? "Die Wandstärke muss kleiner als der Außenradius sein."
              : null,
          fn: (v) => v.R - v.wand,
        });
      } else rw.gegeben("r", masse.r);
      const V = opt.loesungFuer ? "Grundflächen" : "Volumen V";
      D("grundflaecheAussen", {
        abschnitt: V,
        text: "Grundfläche des Ringes (Außenkreis minus Innenkreis)",
        formel: "π · {R^2}",
        fn: (v) => Math.PI * v.R ** 2,
      });
      D("grundflaecheInnen", {
        abschnitt: V,
        formel: "π · {r^2}",
        fn: (v) => Math.PI * v.r ** 2,
      });
      D("ringflaeche", {
        abschnitt: V,
        formel: "{grundflaecheAussen} − {grundflaecheInnen}",
        fn: (v) => v.grundflaecheAussen - v.grundflaecheInnen,
      });
      D("volumen", {
        abschnitt: "Volumen V",
        ziel: true,
        text: "Der Querschnitt ist über die ganze Höhe derselbe Kreisring. Multipliziere seinen Flächeninhalt mit der Höhe.",
        formel: "{ringflaeche} · {h}",
        fn: (v) => v.ringflaeche * v.h,
      });
      const M = "Weitere Maße und Oberflächeninhalt A<sub>O</sub>";
      D("durchmesser", {
        abschnitt: M,
        text: "Durchmesser, Umfänge der Grundkreise",
        formel: "2 · {R}",
        fn: (v) => 2 * v.R,
      });
      D("umfangGrundkreisAussen", {
        abschnitt: M,
        formel: "2 · π · {R}",
        fn: (v) => 2 * Math.PI * v.R,
      });
      D("umfangGrundkreisInnen", {
        abschnitt: M,
        formel: "2 · π · {r}",
        fn: (v) => 2 * Math.PI * v.r,
      });
      D("mantelflaecheAussen", {
        abschnitt: M,
        text: "Außen- und Innenmantelfläche",
        formel: "2 · π · {R} · {h}",
        fn: (v) => 2 * Math.PI * v.R * v.h,
      });
      D("mantelflaecheInnen", {
        abschnitt: M,
        formel: "2 · π · {r} · {h}",
        fn: (v) => 2 * Math.PI * v.r * v.h,
      });
      D("mantelflaeche", {
        abschnitt: M,
        formel: "{mantelflaecheAussen} + {mantelflaecheInnen}",
        fn: (v) => v.mantelflaecheAussen + v.mantelflaecheInnen,
      });
      D("oberflaecheninhalt", {
        abschnitt: M,
        ziel: true,
        text: "Zum inneren und äußeren Mantel kommen die beiden Kreisringe an den Enden.",
        formel: "2 · {ringflaeche} + {mantelflaeche}",
        fn: (v) => 2 * v.ringflaeche + v.mantelflaeche,
      });
      return rw;
    }

    function kegelstumpf(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      validateVariants(masse, meta.varianten, meta.bezeichnung);
      if (masse.R <= masse.r)
        throw new Error(
          "Beim Kreiskegelstumpf muss der untere Radius R größer sein als der obere Radius r.",
        );
      rw.gegeben("r", masse.r);
      rw.gegeben("R", masse.R);
      if (masse.s !== undefined) {
        rw.gegeben("mantellinie", masse.s, { sym: "s", eingabe: "s" });
        D("h", {
          abschnitt: "Körperhöhe mit dem Satz des Pythagoras",
          formel: "√({mantellinie^2} − ({R} − {r})²)",
          pruefe: (v) =>
            v.mantellinie <= v.R - v.r
              ? "Die Mantellinie muss größer als R − r sein."
              : null,
          fn: (v) => Math.sqrt(v.mantellinie ** 2 - (v.R - v.r) ** 2),
        });
      } else rw.gegeben("h", masse.h);
      const V = opt.loesungFuer ? "Grundflächen" : "Volumen V";
      D("grundflaecheOben", {
        abschnitt: V,
        text: "Grundflächen",
        formel: "π · {r^2}",
        fn: (v) => Math.PI * v.r ** 2,
        sym: "A<sub>o</sub>",
      });
      D("grundflaecheUnten", {
        abschnitt: V,
        formel: "π · {R^2}",
        fn: (v) => Math.PI * v.R ** 2,
        sym: "A<sub>u</sub>",
      });
      D("volumen", {
        abschnitt: "Volumen V",
        ziel: true,
        text: "Der Kegelstumpf entsteht, wenn man vom großen Kegel die Spitze abschneidet. Die Formel für die Volumendifferenz verwendet beide Radien und die Höhe des Stumpfes.",
        formel: "⅓ · π · {h} · ({R^2} + {R} · {r} + {r^2})",
        zwischen: (v, f) => [
          `⅓ · π · ${f.eingesetzt("{h}")} · (${f.fl(v.R ** 2)} + ${f.fl(v.R * v.r)} + ${f.fl(v.r ** 2)})`,
        ],
        fn: (v) => ((Math.PI * v.h) / 3) * (v.R ** 2 + v.R * v.r + v.r ** 2),
      });
      const M = "Mantellinie, Mantelfläche und Oberflächeninhalt A<sub>O</sub>";
      if (!rw.hat("mantellinie"))
        D("mantellinie", {
          abschnitt: M,
          text: "Mantellinie s",
          formel: "√(({R} − {r})² + {h^2})",
          zwischen: (v, f) => [
            `√(${f.fl((v.R - v.r) ** 2)} + ${f.fl(v.h ** 2)})`,
          ],
          fn: (v) => Math.hypot(v.R - v.r, v.h),
        });
      D("mantelflaeche", {
        abschnitt: M,
        text: "Mantelfläche",
        formel: "π · ({r} + {R}) · {mantellinie}",
        fn: (v) => Math.PI * (v.r + v.R) * v.mantellinie,
      });
      D("oberflaecheninhalt", {
        abschnitt: M,
        ziel: true,
        text: "Zum Mantel kommen der obere und der untere Kreis.",
        formel: "{grundflaecheOben} + {grundflaecheUnten} + {mantelflaeche}",
        fn: (v) => v.grundflaecheOben + v.grundflaecheUnten + v.mantelflaeche,
      });
      return rw;
    }

    function pyramidenstumpf(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const variante = validateVariants(
        masse,
        meta.varianten,
        meta.bezeichnung,
      );
      const name = meta.bezeichnung;
      const V = opt.loesungFuer ? "Grundflächen" : "Volumen V";
      if (Base.hatWert(masse.b1) !== Base.hatWert(masse.b2)) {
        throw new Error(
          `Für "${name}" müssen b1 und b2 zusammen angegeben werden (oder beide weggelassen, dann gelten quadratische Grundflächen).`,
        );
      }
      if (variante.includes("A1")) {
        if (masse.A2 >= masse.A1)
          throw new Error(
            "Beim Pyramidenstumpf muss die obere Grundfläche A2 kleiner sein als die untere Grundfläche A1.",
          );
        rw.gegeben("grundflaecheUnten", masse.A1, {
          eingabe: "A1",
          sym: "A<sub>1</sub>",
          art: "flaeche",
        });
        rw.gegeben("grundflaecheOben", masse.A2, {
          eingabe: "A2",
          sym: "A<sub>2</sub>",
          art: "flaeche",
        });
        rw.gegeben("h", masse.h);
      } else {
        const { a1, a2 } = masse;
        const b1 = masse.b1 ?? a1,
          b2 = masse.b2 ?? a2;
        if (a2 >= a1 || b2 >= b1)
          throw new Error(
            "Beim Pyramidenstumpf muss die obere Grundfläche kleiner sein als die untere (a2 < a1 und b2 < b1).",
          );
        if (Math.abs(a2 * b1 - a1 * b2) > 1e-9 * a1 * b1)
          throw new Error(
            "Die obere Grundfläche muss zur unteren ähnlich sein (a2 : a1 = b2 : b1).",
          );
        ["a1", "a2"].forEach((k) => rw.gegeben(k, masse[k]));
        if (variante.includes("ha")) {
          rw.gegeben("ha", masse.ha);
          D("h", {
            abschnitt: "Körperhöhe mit dem Satz des Pythagoras",
            formel: "√({ha^2} − (({a1} − {a2}) : 2)²)",
            pruefe: (v) =>
              v.ha <= (v.a1 - v.a2) / 2
                ? "Die Seitenhöhe muss größer als (a₁ − a₂)/2 sein."
                : null,
            fn: (v) => Math.sqrt(v.ha ** 2 - ((v.a1 - v.a2) / 2) ** 2),
          });
        } else rw.gegeben("h", masse.h);
        if (Base.hatWert(masse.b1)) {
          rw.gegeben("b1", masse.b1);
          rw.gegeben("b2", masse.b2);
        } else {
          D("b1", {
            abschnitt: V,
            text: "Quadratische Grundflächen: b₁ = a₁ und b₂ = a₂",
            formel: "{a1}",
            ohneEinges: true,
            fn: (v) => v.a1,
          });
          D("b2", {
            abschnitt: V,
            formel: "{a2}",
            ohneEinges: true,
            fn: (v) => v.a2,
          });
        }
        D("grundflaecheUnten", {
          abschnitt: V,
          text: "Untere und obere Grundfläche (Rechtecke)",
          formel: "{a1} · {b1}",
          fn: (v) => v.a1 * v.b1,
        });
        D("grundflaecheOben", {
          abschnitt: V,
          formel: "{a2} · {b2}",
          fn: (v) => v.a2 * v.b2,
        });
      }
      D("geometrischesMittel", {
        abschnitt: V,
        text: "Geometrisches Mittel der Grundflächen",
        formel: "√({grundflaecheUnten} · {grundflaecheOben})",
        fn: (v) => Math.sqrt(v.grundflaecheUnten * v.grundflaecheOben),
      });
      D("volumen", {
        abschnitt: "Volumen V",
        ziel: true,
        text: "Vom Volumen der ganzen Pyramide wird das Volumen der abgeschnittenen Spitze abgezogen. In der Stumpfformel stehen deshalb die beiden Grundflächen und ihr geometrisches Mittel.",
        formel:
          "⅓ · {h} · ({grundflaecheUnten} + {geometrischesMittel} + {grundflaecheOben})",
        fn: (v) =>
          (v.h / 3) *
          (v.grundflaecheUnten + v.geometrischesMittel + v.grundflaecheOben),
      });
      if (variante.includes("A1"))
        return {
          rw,
          ziele: ["volumen"],
          hinweise: [
            "Aus den Grundflächen A₁ und A₂ allein lässt sich der Oberflächeninhalt nicht berechnen.",
          ],
        };
      const M = "Seitenhöhen und Seitenkante";
      if (!rw.hat("ha"))
        D("ha", {
          abschnitt: M,
          text: "Höhe der Trapeze über den Kanten a (h<sub>a</sub>) und b (h<sub>b</sub>)",
          formel: "√({h^2} + (({b1} − {b2}) : 2)²)",
          fn: (v) => Math.hypot(v.h, (v.b1 - v.b2) / 2),
        });
      if (variante.includes("ha"))
        D("hb", {
          abschnitt: M,
          text: "Die vier Trapeze sind gleich hoch.",
          formel: "{ha}",
          fn: (v) => v.ha,
        });
      else
        D("hb", {
          abschnitt: M,
          formel: "√({h^2} + (({a1} − {a2}) : 2)²)",
          fn: (v) => Math.hypot(v.h, (v.a1 - v.a2) / 2),
        });
      D("seitenkante", {
        abschnitt: M,
        text: "Seitenkante s",
        formel: "√({h^2} + (({a1} − {a2}) : 2)² + (({b1} − {b2}) : 2)²)",
        fn: (v) =>
          Math.sqrt(
            v.h ** 2 + ((v.a1 - v.a2) / 2) ** 2 + ((v.b1 - v.b2) / 2) ** 2,
          ),
      });
      seitenflaeche(
        D,
        3,
        "Fläche eines Trapezes mit den parallelen Seiten a₁ und a₂",
        "½ · ({a1} + {a2}) · {ha}",
        (v) => ((v.a1 + v.a2) * v.ha) / 2,
      );
      seitenflaeche(
        D,
        4,
        "Fläche eines Trapezes mit den parallelen Seiten b₁ und b₂",
        "½ · ({b1} + {b2}) · {hb}",
        (v) => ((v.b1 + v.b2) * v.hb) / 2,
      );
      mantelAusPaaren(
        D,
        "seitenflaeche3",
        "seitenflaeche4",
        "Gegenüberliegende Trapeze sind gleich groß. Deshalb zählt jede Trapezfläche zweimal.",
      );
      D("oberflaecheninhalt", {
        abschnitt: AO,
        ziel: true,
        text: "Zur Fläche der vier Manteltrapeze kommen die beiden Grundflächen.",
        formel: "{grundflaecheUnten} + {grundflaecheOben} + {mantelflaeche}",
        fn: (v) => v.grundflaecheUnten + v.grundflaecheOben + v.mantelflaeche,
      });
      return rw;
    }

    function kugel(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      validateVariants(masse, meta.varianten, meta.bezeichnung);
      radius(rw, masse);
      const W = "Weitere Maße der Kugel";
      if (!rw.hat("durchmesser"))
        D("durchmesser", {
          abschnitt: W,
          text: "Durchmesser, Großkreisumfang und Großkreisfläche",
          formel: "2 · {r}",
          fn: (v) => 2 * v.r,
        });
      D("grosskreisUmfang", {
        abschnitt: W,
        formel: "2 · π · {r}",
        fn: (v) => 2 * Math.PI * v.r,
      });
      D("grosskreisFlaeche", {
        abschnitt: W,
        formel: "π · {r^2}",
        fn: (v) => Math.PI * v.r ** 2,
      });
      D("volumen", {
        abschnitt: "Volumen V",
        ziel: true,
        text: "Die Kugel füllt zwei Drittel eines Zylinders mit demselben Radius und der Höhe 2r.",
        formel: "(4/3) · π · {r^3}",
        zwischen: (v, f) => [`(4/3) · π · ${f.vo(v.r ** 3)}`],
        fn: (v) => (4 / 3) * Math.PI * v.r ** 3,
      });
      D("oberflaecheninhalt", {
        abschnitt: AO,
        ziel: true,
        text: "Die Kugeloberfläche ist viermal so groß wie die Fläche des Kreises mit demselben Radius.",
        formel: "4 · π · {r^2}",
        zwischen: (v, f) => [`4 · π · ${f.fl(v.r ** 2)}`],
        fn: (v) => 4 * Math.PI * v.r ** 2,
      });
      return rw;
    }

    /* ---------------- Prisma: Grundfläche kommt vom Dreieck-/Viereck-Solver ---------------- */
    function prisma(masse, opt, meta) {
      const Q = hole("MTGQuadrilateralSolver", "./quadrilateral-solver.js");
      const namen = grundflaechenNamen();
      const roh = opt.grundflaeche ?? masse.grundflaeche;
      if (!roh)
        throw new Error(
          `Bitte eine Grundfläche für das Prisma wählen: ${Object.keys(namen).join(", ")}.`,
        );
      const gf = GRUNDFLAECHE_ALT[roh] ?? roh;
      if (!Object.hasOwn(namen, gf))
        throw new Error(
          `Unbekannte Grundfläche für Prisma: "${roh}". Möglich sind: ${Object.keys(namen).join(", ")}.`,
        );
      if (
        opt.grundflaeche !== undefined &&
        masse.grundflaeche !== undefined &&
        (GRUNDFLAECHE_ALT[masse.grundflaeche] ?? masse.grundflaeche) !== gf
      ) {
        throw new Error(
          "Die Grundfläche ist widersprüchlich angegeben (Option und Maße).",
        );
      }

      const Tri =
        gf === "dreieck"
          ? hole("MTGTriangleSolver", "./triangle-solver.js")
          : null;
      const basisFelder = gf === "dreieck" ? Tri.felder : Q.typen[gf].felder;
      const felder = [
        "h",
        "V",
        "AM",
        ...(basisFelder.includes("h") ? ["hG"] : []),
        ...basisFelder.filter((k) => k !== "h"),
      ];
      const { grundflaeche: _ignoriert, ...zahlen } = masse;
      const v = normalisiereMasse(zahlen, {
        bezeichnung: `Prisma mit ${namen[gf]} als Grundfläche`,
        felder,
        labels: meta.labels,
        einheit: opt.einheit,
      });
      const { h, V, AM, ...rest } = v;
      const angaben = Object.keys(v).filter((k) =>
        ["h", "V", "AM"].includes(k),
      );
      if (angaben.length !== 1)
        throw new Error(
          "Bitte genau eine Angabe für das Prisma wählen (Prismenhöhe h, Volumen V oder Mantelfläche).",
        );
      const vorgabe = angaben[0];
      pruefePositiv({ [vorgabe]: v[vorgabe] });
      const basis = {};
      for (const [k, w] of Object.entries(rest))
        basis[k === "hG" ? "h" : k] = opt.eingabeFormate[k] ?? w;

      const subOpt = {
        symbole: { flaecheninhalt: S.grundflaeche, h: "h<sub>G</sub>" },
        einheit: {
          laenge: opt.einheit.laenge,
          flaeche: opt.einheit.flaeche,
          volumen: opt.einheit.volumen,
          dichte: opt.einheit.dichte,
        },
        stellen: opt.stellen,
        zwischenstellen: opt.zwischenstellen,
        rundung: opt.rundung,
        mehrdeutigErlaubt: opt.mehrdeutigErlaubt,
      };
      if (opt.diagonale !== undefined) {
        if (gf !== "allgemein")
          throw new Error(
            'Die Option "diagonale" gilt nur für ein allgemeines Viereck als Grundfläche.',
          );
        subOpt.diagonale = opt.diagonale;
      }
      const solver = gf === "dreieck" ? Tri : Q;
      const sub = solver.berechne(gf, basis, subOpt);
      const grundziele = {
        grundflaeche: "flaecheninhalt",
        umfangGrundflaeche: "umfang",
      };
      const varianten = new Map();
      const grundflaechenAnsicht = (noetig, index) => {
        if (!noetig) return sub.loesungen[index];
        const ziele = Object.keys(grundziele)
          .filter((k) => noetig.has(k))
          .map((k) => grundziele[k]);
        if (!ziele.length) return null;
        const kennung = ziele.join(",");
        if (!varianten.has(kennung))
          varianten.set(
            kennung,
            solver.berechne(gf, basis, { ...subOpt, loesungFuer: ziele })
              .loesungen,
          );
        return varianten.get(kennung)[index];
      };

      return sub.loesungen.map((s, index) => {
        const rw = neuerRechenweg(opt),
          D = dfn(rw);
        if (h !== undefined) rw.gegeben("h", h);
        if (V !== undefined)
          rw.gegeben("volumen", V, {
            sym: "V",
            art: "volumen",
            eingabe: "V",
            ziel: true,
          });
        if (AM !== undefined)
          rw.gegeben("mantelflaeche", AM, {
            sym: S.mantelflaeche,
            art: "flaeche",
            eingabe: "AM",
          });
        const keys = {
          flaecheninhalt: "grundflaeche",
          umfang: "umfangGrundflaeche",
          h: "hG",
        };
        const ohneHervorhebung = (sek) =>
          sek.map((sec) => ({
            titel: `Grundfläche (${s.bezeichnung}) · ${sec.titel}`,
            elemente: sec.elemente.map((el) => Base.teilGleichung(el, keys)),
          }));
        const kurzTextGrundflaeche = {
          grundflaeche: s.kurzLoesungsweg?.flaecheninhalt || "–",
          umfangGrundflaeche: s.kurzLoesungsweg?.umfang || "–",
        };
        for (const [k, w] of Object.entries(s.masse)) {
          if (typeof w !== "number") continue;
          const key = gf !== "dreieck" && k === "h" ? "hG" : k;
          kurzTextGrundflaeche[key] = Object.prototype.hasOwnProperty.call(
            s.gegeben,
            k,
          )
            ? "gegeben"
            : s.kurzLoesungsweg?.[k] || "–";
        }
        for (const g of s.zwischenwerte)
          kurzTextGrundflaeche[g.schluessel] = s.kurzLoesungsweg[g.schluessel];
        rw.block({
          werte: {
            grundflaeche: {
              wert: s.flaecheninhalt,
              art: "flaeche",
              sym: "A<sub>G</sub>",
            },
            umfangGrundflaeche: { wert: s.umfang, art: "laenge", sym: "u" },
          },
          sektionen: (noetig) =>
            ohneHervorhebung(grundflaechenAnsicht(noetig, index).schritte),
          kurzSektionen: (noetig) =>
            ohneHervorhebung(grundflaechenAnsicht(noetig, index).kurzschritte),
          formeln: Object.fromEntries(
            Object.entries(s.formeln).map(([k, el]) => [
              keys[k] ?? k,
              Base.teilGleichung(el, keys),
            ]),
          ),
          kurzText: kurzTextGrundflaeche,
        });
        if (V !== undefined)
          D("h", {
            abschnitt: "Prismenhöhe aus dem Volumen",
            text: "Beim Prisma gilt V = A<sub>G</sub> · h. Teile das Volumen durch die Grundfläche.",
            formel: "{volumen} : {grundflaeche}",
            fn: (x) => x.volumen / x.grundflaeche,
          });
        if (AM !== undefined)
          D("h", {
            abschnitt: "Prismenhöhe aus der Mantelfläche",
            text: "Der abgewickelte Mantel ist ein Rechteck. Teile seine Fläche durch den Grundflächenumfang, um die Höhe zu erhalten.",
            formel: "{mantelflaeche} : {umfangGrundflaeche}",
            fn: (x) => x.mantelflaeche / x.umfangGrundflaeche,
          });
        if (!rw.hat("volumen"))
          D("volumen", {
            abschnitt: "Volumen V",
            ziel: true,
            text: "Alle Schnitte parallel zur Grundfläche sind gleich groß. Multipliziere den Grundflächeninhalt mit der senkrechten Prismenhöhe.",
            formel: "{grundflaeche} · {h}",
            fn: (x) => x.grundflaeche * x.h,
          });
        if (!rw.hat("mantelflaeche"))
          D("mantelflaeche", {
            abschnitt: "Mantelfläche",
            text: "Alle Seitenrechtecke haben die Höhe h. Ihre Breiten addieren sich zum Umfang der Grundfläche.",
            formel: "{umfangGrundflaeche} · {h}",
            fn: (x) => x.umfangGrundflaeche * x.h,
          });
        D("oberflaecheninhalt", {
          abschnitt: AO,
          ziel: true,
          text: "Zur Mantelfläche kommen die beiden gleich großen Grundflächen.",
          formel: "2 · {grundflaeche} + {mantelflaeche}",
          fn: (x) => 2 * x.grundflaeche + x.mantelflaeche,
        });

        const gegeben = { [vorgabe]: v[vorgabe] };
        const info = {};
        for (const [k, w] of Object.entries(s.gegeben)) {
          const key = gf !== "dreieck" && k === "h" ? "hG" : k;
          gegeben[key] = w;
          if (key === "hG")
            info.hG = {
              sym: "h<sub>G</sub>",
              art: "laenge",
              text: opt.eingabeFormate[key],
            };
          else if (opt.eingabeFormate[key])
            info[key] = {
              sym: s.groessen.find((g) => g.schluessel === k)?.symbol,
              text: opt.eingabeFormate[key],
            };
        }
        const masseZusatz = {};
        for (const [k, w] of Object.entries(s.masse))
          masseZusatz[gf !== "dreieck" && k === "h" ? "hG" : k] = w;
        const groessenZusatz = (noetig) => {
          const auswahl = grundflaechenAnsicht(noetig, index);
          const relevant = new Set(
            auswahl?.groessen
              .filter((g) => g.benoetigt)
              .map((g) => g.schluessel),
          );
          const basisgroessen = s.groessen
            .filter((g) => !Object.values(grundziele).includes(g.schluessel))
            .map((g) => {
              const benoetigt = relevant.has(g.schluessel);
              if (g.schluessel === "h" && gf !== "dreieck") {
                return [
                  "hG",
                  {
                    ...g,
                    symbol: "h<sub>G</sub>",
                    bezeichnung: "Höhe der Grundfläche h<sub>G</sub>",
                    benoetigt,
                  },
                ];
              }
              return [g.schluessel, { ...g, benoetigt }];
            });
          for (const g of auswahl?.zwischenwerte || [])
            basisgroessen.push([g.schluessel, { ...g, hilfs: true }]);
          return Object.fromEntries(basisgroessen);
        };
        return {
          rw,
          ziele: ZIELE,
          gegeben,
          gegebenInfo: info,
          masseZusatz,
          groessenZusatz,
          extra: {
            grundflaechenart: gf,
            grundflaechenBezeichnung: s.bezeichnung,
            grundflaechenMasse: s.masse,
          },
        };
      });
    }

    const KOERPER = {
      wuerfel,
      quader,
      pyramide,
      kegel,
      zylinder,
      hohlzylinder,
      kegelstumpf,
      pyramidenstumpf,
      kugel,
    };

    /* ---------------- Einstieg ---------------- */
    function berechneKoerper(koerper, masse, optionen = {}) {
      return Base.mitExaktenZeichnungsdaten(
        (opt) => berechneKoerperIntern(koerper, masse, opt),
        optionen,
      );
    }

    function berechneKoerperIntern(koerper, masse, optionen) {
      if (!istObjekt(masse))
        throw new Error(
          "Die Körpermaße müssen als Objekt mit positiven Zahlen übergeben werden.",
        );
      if (
        typeof koerper !== "string" ||
        !Object.hasOwn(KOERPER_META, koerper)
      ) {
        throw new Error(
          `Unbekannter Körper: "${koerper}". Möglich sind: ${Object.keys(KOERPER_META).join(", ")}.`,
        );
      }
      const opt = normalizeOptions(optionen, {
        erlaubt: ["grundflaeche", "diagonale", "direkteFormel"],
      });
      if (
        optionen?.direkteFormel !== undefined &&
        typeof optionen.direkteFormel !== "boolean"
      )
        throw new Error("direkteFormel muss true oder false sein.");
      opt.direkteFormel = optionen?.direkteFormel === true;
      opt.eingabeFormate = Base.eingabeFormate(masse);
      if (
        koerper !== "prisma" &&
        (opt.grundflaeche !== undefined || opt.diagonale !== undefined)
      )
        throw new Error(
          'Die Optionen "grundflaeche" und "diagonale" gelten nur für das Prisma.',
        );
      const meta = KOERPER_META[koerper];
      let dichte;
      if (Base.hatWert(masse.dichte) && masse.dichte !== "") {
        dichte = Base.zahlAus(masse.dichte, "Dichte ρ", opt.einheit.dichte);
        if (dichte <= 0)
          throw new Error("Die Dichte ρ muss größer als 0 sein.");
      }
      masse = Object.fromEntries(
        Object.entries(masse).filter(([k]) => k !== "dichte"),
      );

      let rohListe;
      // Beim Würfel bestimmt V bereits alle Maße. Die vorhandene Variante bleibt erhalten.
      if (
        koerper !== "wuerfel" &&
        dichte !== undefined &&
        Object.keys(masse).length === 1 &&
        Base.hatWert(masse.V)
      ) {
        const rw = neuerRechenweg(opt);
        const volumen = Base.zahlAus(masse.V, "Volumen V", opt.einheit.volumen);
        pruefePositiv({ V: volumen });
        rw.gegeben("volumen", volumen, {
          sym: "V",
          art: "volumen",
          eingabe: "V",
          ziel: true,
        });
        rohListe = [{ rw, ziele: ["volumen"], extra: { nurMasse: true } }];
      } else if (koerper === "prisma") {
        rohListe = prisma(masse, opt, meta);
      } else {
        const v = normalisiereMasse(masse, {
          bezeichnung: meta.bezeichnung,
          felder: meta.felder,
          labels: meta.labels,
          einheit: opt.einheit,
        });
        const r = KOERPER[koerper](v, opt, meta);
        rohListe = [r.rw ? r : { rw: r, ziele: ZIELE }];
      }
      const loesungen = rohListe.map((r) => {
        let ziele = r.ziele || ZIELE;
        if (dichte !== undefined) {
          ergaenzeMasse(r.rw, opt, dichte);
          ziele = [...ziele, "koerpermasse"];
          if (r.gegeben) r.gegeben = { ...r.gegeben, dichte };
        }
        const erg = r.rw.ergebnis({
          figur: "koerper",
          typ: koerper,
          bezeichnung: meta.bezeichnung,
          ziele,
          kurzZusatz: grundflaechen,
          gegeben: r.gegeben,
          gegebenInfo: r.gegebenInfo,
          labels: {
            ...seitenLabels,
            ...meta.labels,
            ...groessenNamen,
            AO: groessenNamen.oberflaecheninhalt,
            AM: groessenNamen.mantelflaeche,
          },
          groessenZusatz: r.groessenZusatz,
          masseZusatz: r.masseZusatz,
          hinweise: r.hinweise,
          extra: r.extra,
        });
        // Für Renderer: sind alle Maße zum Zeichnen vorhanden (z. B. nicht bei Pyramidenstumpf aus A₁, A₂)?
        return Object.assign(erg, darstellbarkeit(koerper, erg));
      });
      return buildSolutionSet(loesungen);
    }

    const api = {
      berechneKoerper,
      berechne: berechneKoerper,
      schritteZuHtml,
      typen: KOERPER_META,
      stoffe: STOFFE,
      stoffdichte,
      get grundflaechenNamen() {
        return grundflaechenNamen();
      },
      get grundflaechenTypen() {
        return grundflaechenTypen();
      },
    };
    for (const k of Object.keys(KOERPER)) {
      const name = "berechne" + k[0].toUpperCase() + k.slice(1);
      api[name] = (m, o) => berechneKoerper(k, m, o);
    }
    api.berechnePrisma = (gf, m, o) =>
      berechneKoerper("prisma", m, { ...(o || {}), grundflaeche: gf });
    return api;
  },
);
