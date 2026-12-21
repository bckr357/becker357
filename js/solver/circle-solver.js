/*!
 * circle-solver.js – MTG Kreis-Solver (Format: SOLVER-FORMAT.md)
 *
 *   berechneKreisfigur(figur, masse, optionen) → Ergebnis
 *
 * Figuren:  kreis | kreisring | sektor | bogen
 * Optionen: einheit, stellen, zwischenstellen, rundung ('exakt' | 'durchgehend' | 'zwischen'), given, inlineStil, formelsatz,
 *           mehrdeutigErlaubt (wird angenommen; die Lösungen sind hier immer eindeutig)
 * Eingaben pro Figur (genau EINE Variante vollständig angeben, siehe `typen[…].varianten`):
 *   Kreis      { r } | { d } | { u } | { A }
 *   Kreisring  { r, R } | { r, b } | { R, b } | { r, A } | { R, A } | { b, A }     r Innenradius, R Außenradius, b Ringbreite, A Ringfläche
 *   Sektor     { r, alpha } | { r, b } | { r, A } | { alpha, b } | { alpha, A } | { b, A }     alpha Mittelpunktswinkel, b Bogenlänge, A Sektorfläche
 *   Bogen      { r, alpha } | { r, b } | { alpha, b }
 *   (Aliase: α, umfang, flaecheninhalt, durchmesser, bogenlaenge, ringbreite)
 *
 * Ergebnis: { figur: 'kreisfigur', typ, kreisfigur, bezeichnung, einheit, rundung, gegeben, masse, <Kennzahlen>, darstellbar, darstellbarFehlt,
 *             hinweise, schritte, kurzschritte, html, kurzHtml, kurzLoesungsweg, eindeutig, anzahlLoesungen, loesungen, loesungsnummer }
 *   Kennzahlen: Kreis umfang, flaecheninhalt | Kreisring umfang (Außen- plus Innenumfang), flaecheninhalt (Ringfläche)
 *               Sektor umfang (Bogen + 2 · r), flaecheninhalt | Bogen bogenlaenge, sehne
 *
 * Voraussetzung: solver-base.js.
 */
(function (root, factory) {
  const exported = factory();
  root.MTGCircleSolver = exported;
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
        "MTGSolverBase nicht gefunden. Bitte solver-base.js vor circle-solver.js laden.",
      );
    const {
      normalisiereMasse,
      normalizeOptions,
      validateVariants,
      neuerRechenweg,
      buildSolutionSet,
      schritteZuHtml,
      istObjekt,
    } = Base;

    const S = {
      r: "r",
      R: "R",
      b: "b",
      d: "d",
      alpha: "α",
      umfang: "u",
      flaecheninhalt: "A",
      bogenlaenge: "b",
      sehne: "s",
      kreisumfang: "u<sub>K</sub>",
      kreisflaeche: "A<sub>K</sub>",
      umfangAussen: "u<sub>a</sub>",
      umfangInnen: "u<sub>i</sub>",
      flaecheAussen: "A<sub>a</sub>",
      flaecheInnen: "A<sub>i</sub>",
    };
    const ART = {
      alpha: "winkel",
      flaecheninhalt: "flaeche",
      kreisflaeche: "flaeche",
      flaecheAussen: "flaeche",
      flaecheInnen: "flaeche",
    };
    const dfn = (rw) => (key, spec) =>
      rw.def(key, { sym: S[key], art: ART[key] || "laenge", ...spec });
    const PI = Math.PI;
    const FLAECHENNAMEN = { kreisring: "Ringfläche", sektor: "Sektorfläche" };
    const GROESSENNAMEN = {
      bogenlaenge: "Bogenlänge",
      sehne: "Sehnenlänge",
      kreisumfang: "Umfang des ganzen Kreises",
      kreisflaeche: "Flächeninhalt des ganzen Kreises",
      umfangAussen: "Außenumfang",
      umfangInnen: "Innenumfang",
      flaecheAussen: "Flächeninhalt des Außenkreises",
      flaecheInnen: "Flächeninhalt des Innenkreises",
    };

    const TYPEN = {
      kreis: {
        zeichenmasse: ["r"],
        ziele: ["umfang", "flaecheninhalt"],
        bezeichnung: "Kreis",
        felder: ["r", "d", "u", "A"],
        varianten: [["r"], ["d"], ["u"], ["A"]],
        hinweis:
          "Eine einzige Größe genügt: Radius r, Durchmesser d, Umfang u oder Flächeninhalt A.",
        beispiel: { r: 3 },
        beispiele: [
          { name: "Radius", masse: { r: 3 } },
          { name: "Umfang", masse: { u: 20 } },
          { name: "Flächeninhalt", masse: { A: 50 } },
        ],
        labels: {
          r: "Radius r",
          d: "Durchmesser d",
          u: "Umfang u",
          A: "Flächeninhalt A",
        },
      },
      kreisring: {
        zeichenmasse: ["r", "R"],
        ziele: ["umfang", "flaecheninhalt"],
        bezeichnung: "Kreisring",
        felder: ["r", "R", "b", "A"],
        varianten: [
          ["r", "R"],
          ["r", "b"],
          ["R", "b"],
          ["r", "A"],
          ["R", "A"],
          ["b", "A"],
        ],
        hinweis:
          "Zwei Angaben aus Innenradius r, Außenradius R, Ringbreite b = R − r und Ringfläche A. Der Umfang ist die Randlänge (Außen- plus Innenumfang).",
        beispiel: { r: 2, R: 3 },
        beispiele: [
          { name: "Innen- und Außenradius", masse: { r: 2, R: 3 } },
          { name: "Radius und Ringbreite", masse: { R: 5, b: 1.5 } },
          { name: "Ringbreite und Fläche", masse: { b: 2, A: 60 } },
        ],
        labels: {
          r: "Innenradius r",
          R: "Außenradius R",
          b: "Ringbreite b",
          A: `${FLAECHENNAMEN.kreisring} A`,
        },
      },
      sektor: {
        zeichenmasse: ["r", "alpha"],
        ziele: ["umfang", "flaecheninhalt"],
        bezeichnung: "Kreissektor",
        felder: ["r", "alpha", "b", "A"],
        varianten: [
          ["r", "alpha"],
          ["r", "b"],
          ["r", "A"],
          ["alpha", "b"],
          ["alpha", "A"],
          ["b", "A"],
        ],
        hinweis:
          "Zwei Angaben aus Radius r, Mittelpunktswinkel α, Bogenlänge b und Sektorfläche A. Der Umfang ist Bogenlänge plus zwei Radien.",
        beispiel: { r: 5, alpha: 72 },
        beispiele: [
          { name: "Radius und Winkel", masse: { r: 5, alpha: 72 } },
          { name: "Radius und Bogenlänge", masse: { r: 4, b: 6 } },
          { name: "Bogenlänge und Fläche", masse: { b: 6, A: 15 } },
        ],
        labels: {
          r: "Radius r",
          alpha: "Mittelpunktswinkel α",
          b: "Bogenlänge b",
          A: `${FLAECHENNAMEN.sektor} A`,
        },
      },
      bogen: {
        zeichenmasse: ["r", "alpha"],
        ziele: ["bogenlaenge", "sehne"],
        bezeichnung: "Kreisbogen",
        felder: ["r", "alpha", "b"],
        varianten: [
          ["r", "alpha"],
          ["r", "b"],
          ["alpha", "b"],
        ],
        hinweis:
          "Zwei Angaben aus Radius r, Mittelpunktswinkel α und Bogenlänge b. Zusätzlich wird die Sehne s berechnet.",
        beispiel: { r: 4, alpha: 90 },
        beispiele: [
          { name: "Radius und Winkel", masse: { r: 4, alpha: 90 } },
          { name: "Radius und Bogenlänge", masse: { r: 6, b: 8 } },
        ],
        labels: {
          r: "Radius r",
          alpha: "Mittelpunktswinkel α",
          b: "Bogenlänge b",
        },
      },
    };

    // Eingabe-Aliase (zusätzlich zu α → alpha aus solver-base.js)
    const ALIASE = {
      umfang: "u",
      flaecheninhalt: "A",
      durchmesser: "d",
      bogenlaenge: "b",
      ringbreite: "b",
    };

    const KREISWERTE = (rw, D) => {
      D("kreisumfang", {
        abschnitt: "Weitere Maße",
        text: "Umfang und Flächeninhalt des ganzen Kreises",
        formel: "2 · π · {r}",
        fn: (v) => 2 * PI * v.r,
      });
      D("kreisflaeche", {
        abschnitt: "Weitere Maße",
        formel: "π · {r^2}",
        zwischen: (v, f) => [`π · ${f.fl(v.r ** 2)}`],
        fn: (v) => PI * v.r ** 2,
      });
    };
    const SEHNE = (D) =>
      D("sehne", {
        abschnitt: "Sehne s",
        text: "Die Sehne gehört zu einem gleichschenkligen Dreieck mit dem Mittelpunktswinkel α an der Spitze. Die halbe Sehne liegt dem halben Winkel gegenüber.",
        weg: [
          { l: "sin({alpha}/2)", r: "([[sehne]] : 2) : {r}", umf: "· {r}" },
          { l: "{r} · sin({alpha}/2)", r: "[[sehne]] : 2", umf: "· 2" },
        ],
        formel: "2 · {r} · sin({alpha}/2)",
        fn: (v) => 2 * v.r * Math.sin((v.alpha / 2) * Base.DEG_TO_RAD),
      });

    /* ---------------- Kreis ---------------- */
    function kreis(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const k = validateVariants(masse, meta.varianten, meta.bezeichnung)[0];
      if (k === "r") rw.gegeben("r", masse.r);
      else if (k === "d") {
        rw.gegeben("d", masse.d);
        D("r", {
          abschnitt: "Radius r aus dem Durchmesser d",
          text: "Der Durchmesser ist doppelt so lang wie der Radius.",
          weg: [{ l: "{d}", r: "2 · [[r]]", umf: ": 2" }],
          formel: "{d} : 2",
          fn: (v) => v.d / 2,
        });
      } else if (k === "u") {
        rw.gegeben("umfang", masse.u, { eingabe: "u", ziel: true });
        D("r", {
          abschnitt: "Radius r aus dem Umfang u",
          text: "Aus u = 2 · π · r folgt der Radius.",
          weg: [{ l: "{umfang}", r: "2 · π · [[r]]", umf: ": (2 · π)" }],
          formel: "{umfang} : (2 · π)",
          fn: (v) => v.umfang / (2 * PI),
        });
      } else {
        rw.gegeben("flaecheninhalt", masse.A, {
          art: "flaeche",
          eingabe: "A",
          ziel: true,
        });
        D("r", {
          abschnitt: "Radius r aus dem Flächeninhalt A",
          text: "Aus A = π · r² folgt der Radius.",
          weg: [
            { l: "{flaecheninhalt}", r: "π · [[r]]²", umf: ": π" },
            { l: "{flaecheninhalt} : π", r: "[[r]]²", umf: "√" },
          ],
          formel: "√({flaecheninhalt} : π)",
          fn: (v) => Math.sqrt(v.flaecheninhalt / PI),
        });
      }
      if (!rw.hat("d"))
        D("d", {
          abschnitt: "Durchmesser d",
          text: "Der Durchmesser ist doppelt so lang wie der Radius.",
          formel: "2 · {r}",
          fn: (v) => 2 * v.r,
        });
      if (!rw.hat("umfang"))
        D("umfang", {
          abschnitt: "Umfang u",
          ziel: true,
          text: "Der Umfang eines Kreises",
          formel: "2 · π · {r}",
          fn: (v) => 2 * PI * v.r,
        });
      if (!rw.hat("flaecheninhalt")) {
        D("flaecheninhalt", {
          abschnitt: "Flächeninhalt A",
          ziel: true,
          text: "Der Flächeninhalt eines Kreises",
          formel: "π · {r^2}",
          zwischen: (v, f) => [`π · ${f.fl(v.r ** 2)}`],
          fn: (v) => PI * v.r ** 2,
        });
      }
      return rw;
    }

    /* ---------------- Kreisring ---------------- */
    function kreisring(masse, opt, meta) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const variante = validateVariants(
        masse,
        meta.varianten,
        meta.bezeichnung,
      );
      const has = (k) => variante.includes(k);
      if (has("r") && has("R") && masse.R <= masse.r)
        throw new Error(
          "Beim Kreisring muss der Außenradius R größer sein als der Innenradius r.",
        );
      if (has("R") && has("b") && masse.b >= masse.R)
        throw new Error(
          "Die Ringbreite b muss kleiner sein als der Außenradius R.",
        );
      for (const k of ["r", "R", "b"]) if (has(k)) rw.gegeben(k, masse[k]);
      const SA = "A<sub>R</sub>";
      if (has("A"))
        rw.gegeben("flaecheninhalt", masse.A, {
          art: "flaeche",
          eingabe: "A",
          sym: SA,
          ziel: true,
        });

      if (has("r") && has("A")) {
        D("R", {
          abschnitt: "Außenradius R aus der Ringfläche A",
          text: "Die Ringfläche ist die Fläche des Außenkreises minus die Fläche des Innenkreises: A = π · (R² − r²).",
          weg: [
            { l: "{flaecheninhalt}", r: "π · ([[R]]² − {r^2})", umf: ": π" },
            { l: "{flaecheninhalt} : π", r: "[[R]]² − {r^2}", umf: "+ {r^2}" },
            { l: "[[R]]²", r: "{flaecheninhalt} : π + {r^2}", umf: "√" },
          ],
          formel: "√({flaecheninhalt} : π + {r^2})",
          fn: (v) => Math.sqrt(v.flaecheninhalt / PI + v.r ** 2),
        });
      } else if (has("R") && has("A")) {
        D("r", {
          abschnitt: "Innenradius r aus der Ringfläche A",
          text: "Die Ringfläche ist die Fläche des Außenkreises minus die Fläche des Innenkreises: A = π · (R² − r²).",
          pruefe: (v) =>
            v.flaecheninhalt >= PI * v.R ** 2
              ? "Die Ringfläche muss kleiner sein als die Fläche des Außenkreises (π · R²)."
              : null,
          weg: [
            { l: "{flaecheninhalt}", r: "π · ({R^2} − [[r]]²)", umf: ": π" },
            { l: "{flaecheninhalt} : π", r: "{R^2} − [[r]]²", umf: "+ [[r]]²" },
            {
              l: "{flaecheninhalt} : π + [[r]]²",
              r: "{R^2}",
              umf: "− {flaecheninhalt} : π",
            },
            { l: "[[r]]²", r: "{R^2} − {flaecheninhalt} : π", umf: "√" },
          ],
          formel: "√({R^2} − {flaecheninhalt} : π)",
          fn: (v) => Math.sqrt(v.R ** 2 - v.flaecheninhalt / PI),
        });
      } else if (has("b") && has("A")) {
        D("r", {
          abschnitt: "Innenradius r aus Ringbreite b und Ringfläche A",
          text: "Mit R = r + b gilt A = π · ((r + b)² − r²) = π · b · (2 · r + b).",
          pruefe: (v) =>
            v.flaecheninhalt <= PI * v.b ** 2
              ? "Die Ringfläche muss größer sein als π · b², sonst wäre der Innenradius null oder negativ."
              : null,
          weg: [
            {
              l: "{flaecheninhalt}",
              r: "π · {b} · (2 · [[r]] + {b})",
              umf: ": (π · {b})",
            },
            {
              l: "{flaecheninhalt} : (π · {b})",
              r: "2 · [[r]] + {b}",
              umf: "− {b}",
            },
            {
              l: "{flaecheninhalt} : (π · {b}) − {b}",
              r: "2 · [[r]]",
              umf: ": 2",
            },
          ],
          formel: "({flaecheninhalt} : (π · {b}) − {b}) : 2",
          fn: (v) => (v.flaecheninhalt / (PI * v.b) - v.b) / 2,
        });
      }
      if (!rw.hat("R"))
        D("R", {
          abschnitt: "Außenradius R",
          text: "Der Außenradius ist um die Ringbreite größer als der Innenradius.",
          formel: "{r} + {b}",
          fn: (v) => v.r + v.b,
        });
      if (!rw.hat("r"))
        D("r", {
          abschnitt: "Innenradius r",
          text: "Der Innenradius ist um die Ringbreite kleiner als der Außenradius.",
          formel: "{R} − {b}",
          fn: (v) => v.R - v.b,
        });
      if (!rw.hat("b"))
        D("b", {
          abschnitt: "Ringbreite b",
          text: "Die Ringbreite ist der Unterschied der beiden Radien.",
          formel: "{R} − {r}",
          fn: (v) => v.R - v.r,
        });

      const W = "Umfänge und Flächeninhalte von Außen- und Innenkreis";
      D("umfangAussen", {
        abschnitt: W,
        text: "Außenkreis (Radius R) und Innenkreis (Radius r)",
        formel: "2 · π · {R}",
        fn: (v) => 2 * PI * v.R,
      });
      D("umfangInnen", {
        abschnitt: W,
        formel: "2 · π · {r}",
        fn: (v) => 2 * PI * v.r,
      });
      D("flaecheAussen", {
        abschnitt: W,
        formel: "π · {R^2}",
        zwischen: (v, f) => [`π · ${f.fl(v.R ** 2)}`],
        fn: (v) => PI * v.R ** 2,
      });
      D("flaecheInnen", {
        abschnitt: W,
        formel: "π · {r^2}",
        zwischen: (v, f) => [`π · ${f.fl(v.r ** 2)}`],
        fn: (v) => PI * v.r ** 2,
      });
      if (!rw.hat("flaecheninhalt")) {
        D("flaecheninhalt", {
          abschnitt: "Ringfläche A<sub>R</sub>",
          sym: SA,
          ziel: true,
          text: "Ringfläche: Fläche des Außenkreises minus Fläche des Innenkreises",
          formel: "{flaecheAussen} − {flaecheInnen}",
          fn: (v) => v.flaecheAussen - v.flaecheInnen,
        });
      }
      D("umfang", {
        abschnitt: "Randlänge u",
        ziel: true,
        text: "Der Ring hat zwei Ränder: den äußeren und den inneren Kreis.",
        formel: "{umfangAussen} + {umfangInnen}",
        fn: (v) => v.umfangAussen + v.umfangInnen,
      });
      return rw;
    }

    /* ---------------- Sektor und Bogen ---------------- */
    // Gemeinsame Bestimmung von r, α, b (und A beim Sektor); der Bogen ist ein Sektor ohne Fläche.
    function sektorBasis(masse, opt, meta, mitFlaeche) {
      const rw = neuerRechenweg(opt),
        D = dfn(rw);
      const variante = validateVariants(
        masse,
        meta.varianten,
        meta.bezeichnung,
      );
      const has = (k) => variante.includes(k);
      if (has("r")) rw.gegeben("r", masse.r);
      if (has("alpha")) rw.gegeben("alpha", masse.alpha);
      if (has("b"))
        rw.gegeben("bogenlaenge", masse.b, {
          eingabe: "b",
          sym: "b",
          ziel: !mitFlaeche,
        });
      const SA = "A<sub>S</sub>";
      if (has("A"))
        rw.gegeben("flaecheninhalt", masse.A, {
          art: "flaeche",
          eingabe: "A",
          sym: SA,
          ziel: true,
        });
      const KOMPLETT =
        "Der Mittelpunktswinkel muss kleiner als 360° sein: Der Bogen darf nicht länger als der Kreisumfang sein.";

      if (has("r") && has("b")) {
        D("alpha", {
          abschnitt: "Mittelpunktswinkel α aus der Bogenlänge b",
          text: "Der Bogen verhält sich zum Kreisumfang wie der Mittelpunktswinkel zu 360°.",
          pruefe: (v) => (v.bogenlaenge >= 2 * PI * v.r ? KOMPLETT : null),
          weg: [
            {
              l: "[[alpha]] : 360°",
              r: "{bogenlaenge} : (2 · π · {r})",
              umf: "· 360°",
            },
          ],
          formel: "{bogenlaenge} : (2 · π · {r}) · 360°",
          fn: (v) => (v.bogenlaenge / (2 * PI * v.r)) * 360,
        });
      } else if (has("r") && has("A")) {
        D("alpha", {
          abschnitt: "Mittelpunktswinkel α aus der Sektorfläche A",
          text: "Der Sektor verhält sich zum Kreis wie der Mittelpunktswinkel zu 360°.",
          pruefe: (v) =>
            v.flaecheninhalt >= PI * v.r ** 2
              ? "Die Sektorfläche muss kleiner sein als die Kreisfläche (π · r²)."
              : null,
          weg: [
            {
              l: "[[alpha]] : 360°",
              r: "{flaecheninhalt} : (π · {r^2})",
              umf: "· 360°",
            },
          ],
          formel: "{flaecheninhalt} : (π · {r^2}) · 360°",
          fn: (v) => (v.flaecheninhalt / (PI * v.r ** 2)) * 360,
        });
      } else if (has("alpha") && has("b")) {
        D("r", {
          abschnitt: "Radius r aus Winkel α und Bogenlänge b",
          text: "Der Bogen verhält sich zum Kreisumfang wie der Mittelpunktswinkel zu 360°.",
          weg: [
            {
              l: "{alpha} : 360°",
              r: "{bogenlaenge} : (2 · π · [[r]])",
              umf: "· (2 · π · [[r]])",
            },
            {
              l: "{alpha} : 360° · (2 · π · [[r]])",
              r: "{bogenlaenge}",
              umf: "· 360°",
            },
            {
              l: "{alpha} · 2 · π · [[r]]",
              r: "{bogenlaenge} · 360°",
              umf: ": ({alpha} · 2 · π)",
            },
          ],
          formel: "{bogenlaenge} · 360° : ({alpha} · 2 · π)",
          fn: (v) => (v.bogenlaenge * 360) / (v.alpha * 2 * PI),
        });
      } else if (has("alpha") && has("A")) {
        D("r", {
          abschnitt: "Radius r aus Winkel α und Sektorfläche A",
          text: "Der Sektor verhält sich zum Kreis wie der Mittelpunktswinkel zu 360°.",
          weg: [
            {
              l: "{alpha} : 360°",
              r: "{flaecheninhalt} : (π · [[r]]²)",
              umf: "· (π · [[r]]²)",
            },
            {
              l: "{alpha} : 360° · π · [[r]]²",
              r: "{flaecheninhalt}",
              umf: "· 360°",
            },
            {
              l: "{alpha} · π · [[r]]²",
              r: "{flaecheninhalt} · 360°",
              umf: ": ({alpha} · π)",
            },
            {
              l: "[[r]]²",
              r: "{flaecheninhalt} · 360° : ({alpha} · π)",
              umf: "√",
            },
          ],
          formel: "√({flaecheninhalt} · 360° : ({alpha} · π))",
          fn: (v) => Math.sqrt((v.flaecheninhalt * 360) / (v.alpha * PI)),
        });
      } else if (has("b") && has("A")) {
        D("r", {
          abschnitt: "Radius r aus Bogenlänge b und Sektorfläche A",
          text: "Bogenlänge und Sektorfläche haben denselben Anteil am jeweiligen ganzen Kreis. Weil die Kreisfläche gleich Kreisumfang mal Radius durch zwei ist, gilt auch für den Sektor A = b · r : 2.",
          weg: [
            {
              l: "{flaecheninhalt}",
              r: "{bogenlaenge} · [[r]] : 2",
              umf: "· 2",
            },
            {
              l: "2 · {flaecheninhalt}",
              r: "{bogenlaenge} · [[r]]",
              umf: ": {bogenlaenge}",
            },
          ],
          formel: "2 · {flaecheninhalt} : {bogenlaenge}",
          fn: (v) => (2 * v.flaecheninhalt) / v.bogenlaenge,
        });
        D("alpha", {
          abschnitt: "Mittelpunktswinkel α",
          text: "Der Bogen verhält sich zum Kreisumfang wie der Mittelpunktswinkel zu 360°.",
          pruefe: (v) =>
            v.bogenlaenge >= 2 * PI * v.r
              ? "Mit diesen Angaben wäre der Mittelpunktswinkel 360° oder größer. Prüfe Bogenlänge und Sektorfläche."
              : null,
          weg: [
            {
              l: "[[alpha]] : 360°",
              r: "{bogenlaenge} : (2 · π · {r})",
              umf: "· 360°",
            },
          ],
          formel: "{bogenlaenge} : (2 · π · {r}) · 360°",
          fn: (v) => (v.bogenlaenge / (2 * PI * v.r)) * 360,
        });
      }

      if (!rw.hat("bogenlaenge")) {
        if (has("A")) {
          D("bogenlaenge", {
            abschnitt: "Bogenlänge b",
            text: "Aus A = b · r : 2 folgt die Bogenlänge.",
            weg: [
              {
                l: "{flaecheninhalt}",
                r: "[[bogenlaenge]] · {r} : 2",
                umf: "· 2",
              },
              {
                l: "2 · {flaecheninhalt}",
                r: "[[bogenlaenge]] · {r}",
                umf: ": {r}",
              },
            ],
            formel: "2 · {flaecheninhalt} : {r}",
            fn: (v) => (2 * v.flaecheninhalt) / v.r,
          });
        } else {
          D("bogenlaenge", {
            abschnitt: "Bogenlänge b",
            text: "Der Bogen verhält sich zum Kreisumfang wie der Mittelpunktswinkel zu 360°.",
            ziel: !mitFlaeche,
            weg: [
              {
                l: "{alpha} : 360°",
                r: "[[bogenlaenge]] : (2 · π · {r})",
                umf: "· (2 · π · {r})",
              },
            ],
            formel: "{alpha} : 360° · 2 · π · {r}",
            fn: (v) => (v.alpha / 360) * 2 * PI * v.r,
          });
        }
      }
      return { rw, D, has, SA };
    }

    function sektor(masse, opt, meta) {
      const { rw, D, has, SA } = sektorBasis(masse, opt, meta, true);
      if (!rw.hat("flaecheninhalt")) {
        if (has("b")) {
          D("flaecheninhalt", {
            abschnitt: "Sektorfläche A<sub>S</sub>",
            sym: SA,
            ziel: true,
            text: "Die Bogenlänge hat denselben Anteil am Kreisumfang wie die Sektorfläche an der Kreisfläche. Deshalb gilt für den Sektor wie für den ganzen Kreis: Fläche = Randbogen mal Radius durch zwei.",
            formel: "{bogenlaenge} · {r} : 2",
            fn: (v) => (v.bogenlaenge * v.r) / 2,
          });
        } else {
          D("flaecheninhalt", {
            abschnitt: "Sektorfläche A<sub>S</sub>",
            sym: SA,
            ziel: true,
            text: "Der Sektor verhält sich zum Kreis wie der Mittelpunktswinkel zu 360°.",
            weg: [
              {
                l: "{alpha} : 360°",
                r: "[[flaecheninhalt]] : (π · {r^2})",
                umf: "· (π · {r^2})",
              },
            ],
            formel: "{alpha} : 360° · π · {r^2}",
            fn: (v) => (v.alpha / 360) * PI * v.r ** 2,
          });
        }
      }
      KREISWERTE(rw, D);
      SEHNE(D);
      D("umfang", {
        abschnitt: "Umfang u des Sektors",
        ziel: true,
        text: "Der Rand des Sektors besteht aus dem Bogen und den beiden Radien.",
        formel: "{bogenlaenge} + 2 · {r}",
        fn: (v) => v.bogenlaenge + 2 * v.r,
      });
      return rw;
    }

    function bogen(masse, opt, meta) {
      const { rw, D } = sektorBasis(masse, opt, meta, false);
      KREISWERTE(rw, D);
      SEHNE(D);
      return rw;
    }

    const FIGUREN = { kreis, kreisring, sektor, bogen };

    function darstellbarkeit(typ, r) {
      const m = r.masse || {};
      const fehlt = TYPEN[typ].zeichenmasse.filter(
        (k) => typeof m[k] !== "number",
      );
      return { darstellbar: fehlt.length === 0, darstellbarFehlt: fehlt };
    }

    /* ---------------- Einstieg ---------------- */
    function berechneKreisfigur(figur, masse, optionen = {}) {
      return Base.mitExaktenZeichnungsdaten(
        (opt) => berechneKreisfigurIntern(figur, masse, opt),
        optionen,
      );
    }

    function berechneKreisfigurIntern(figur, masse, optionen) {
      if (!istObjekt(masse))
        throw new Error(
          "Die Maße müssen als Objekt mit positiven Zahlen übergeben werden.",
        );
      if (typeof figur !== "string" || !Object.hasOwn(TYPEN, figur)) {
        throw new Error(
          `Unbekannte Kreisfigur: "${figur}". Möglich sind: ${Object.keys(TYPEN).join(", ")}.`,
        );
      }
      const opt = normalizeOptions(optionen);
      const meta = TYPEN[figur];
      const roh = {};
      for (const [k, w] of Object.entries(masse)) {
        const t = k.trim();
        roh[meta.felder.includes(t) ? t : (ALIASE[t] ?? t)] = w;
      }
      opt.eingabeFormate = Base.eingabeFormate(roh);
      const v = normalisiereMasse(roh, {
        bezeichnung: meta.bezeichnung,
        felder: meta.felder,
        labels: meta.labels,
        einheit: opt.einheit,
        winkelMax: { alpha: 360 },
      });
      const rw = FIGUREN[figur](v, opt, meta);
      const flaechenname = FLAECHENNAMEN[figur];
      const labels = { ...meta.labels, ...GROESSENNAMEN };
      if (flaechenname) {
        labels.A = flaechenname;
        labels.flaecheninhalt = flaechenname;
      }
      const erg = rw.ergebnis({
        figur: "kreisfigur",
        typ: figur,
        bezeichnung: meta.bezeichnung,
        labels,
        ziele: meta.ziele,
      });
      return buildSolutionSet([
        Object.assign(erg, darstellbarkeit(figur, erg)),
      ]);
    }

    const api = {
      berechneKreisfigur,
      berechne: berechneKreisfigur,
      schritteZuHtml,
      typen: TYPEN,
    };
    for (const k of Object.keys(FIGUREN))
      api["berechne" + k[0].toUpperCase() + k.slice(1)] = (m, o) =>
        berechneKreisfigur(k, m, o);
    return api;
  },
);
