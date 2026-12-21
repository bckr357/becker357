/*!
 * quadrilateral-renderer.js – MTG Viereck-Renderer (Format: RENDERER-FORMAT.md)
 *
 * Zeichnet das Ergebnis von MTGQuadrilateralSolver.berechneViereck(…). Der Renderer rechnet nichts
 * nach: Gelesen werden `figur` (= 'viereck'), `typ`, `masse`, `gegeben` und `einheit`. Die Eckpunkte folgen aus
 * a, b, d, α, β (A = (0|0), B = (a|0), Ecken gegen den Uhrzeigersinn).
 *
 *   zeichneViereck(ziel, ergebnis, optionen)        → Promise<SVGElement>
 *   zeichneViereckAlsSvg(ergebnis, optionen)        → SVG-String (synchron, ohne DOM, Klartext-Beschriftung)
 *
 * Optionen: siehe RENDERER-FORMAT.md, Abschnitt „Optionen“ (gemeinsames Schema aller Renderer).
 * Viereck-spezifisch:
 *   hilfslinien / spiegeln     h (Raute, Gleichschenkliges Trapez), ha und hb (Parallelogramm),
 *                              e und f (Diagonalen von Raute und Drachen)
 *   winkelbeschriftung         alpha, beta, gamma, delta
 *   hervorhebungen             a b c d alpha beta gamma delta e f h ha hb figur
 *
 * Hilfslinien, die zum Viereck nicht passen (z. B. hilfslinien.ha bei der Raute), haben keine Wirkung –
 * wie die ausgeblendeten Schalter in der Oberfläche.
 *
 * Voraussetzung: renderer-base.js wurde vorher geladen.
 */
(function (wurzel, fabrik) {
  "use strict";
  const Basis =
    wurzel.MTGRendererBase ||
    (typeof require === "function" ? require("./renderer-base.js") : null);
  if (!Basis)
    throw new Error(
      "renderer-base.js muss vor quadrilateral-renderer.js geladen werden.",
    );
  const api = fabrik(Basis);
  Basis.registriereRenderer(
    wurzel,
    typeof module !== "undefined" ? module : null,
    "MTGQuadrilateralRenderer",
    api,
  );
})(
  typeof globalThis !== "undefined"
    ? globalThis
    : typeof window !== "undefined"
      ? window
      : this,
  function (Basis) {
    "use strict";

    const RAD = Math.PI / 180;
    const SEITEN = ["a", "b", "c", "d"]; // Seite von A→B, B→C, C→D, D→A
    const WINKEL = ["alpha", "beta", "gamma", "delta"]; // Winkel an A, B, C, D

    const NAMEN = {
      quadrat: "Quadrat",
      rechteck: "Rechteck",
      raute: "Raute",
      parallelogramm: "Parallelogramm",
      drachen: "Drachen",
      "gleichschenkliges-trapez": "Gleichschenkliges Trapez",
      allgemein: "Allgemeines Viereck",
    };

    // Hilfslinien je Typ. Höhe: Lot von Ecke (ecke) auf die Gerade durch die Ecken von und bis.
    const HOEHE = { schluessel: "h", art: "hoehe", ecke: 3, von: 0, bis: 1 };
    const DIAGONALE_E = {
      schluessel: "e",
      art: "diagonale",
      von: 0,
      bis: 2,
      t: 0.3,
      senkrecht: true,
    };
    const DIAGONALE_F = {
      schluessel: "f",
      art: "diagonale",
      von: 1,
      bis: 3,
      t: 0.3,
      senkrecht: true,
    };
    const HILFSLINIEN = {
      raute: [HOEHE, DIAGONALE_E, DIAGONALE_F],
      drachen: [DIAGONALE_E, DIAGONALE_F],
      "gleichschenkliges-trapez": [HOEHE],
      parallelogramm: [
        { schluessel: "ha", art: "hoehe", ecke: 3, von: 0, bis: 1 },
        { schluessel: "hb", art: "hoehe", ecke: 0, von: 1, bis: 2 },
      ],
    };

    // Eckpunkte aus den Maßen (A = (0|0), B = (a|0), mathematisch y nach oben)
    function punkte(m) {
      const P = [
        [0, 0],
        [m.a, 0],
        [m.a - m.b * Math.cos(m.beta * RAD), m.b * Math.sin(m.beta * RAD)],
        [m.d * Math.cos(m.alpha * RAD), m.d * Math.sin(m.alpha * RAD)],
      ];
      const gross = Math.max(m.a, m.b, m.c, m.d);
      if (
        Math.abs(Math.hypot(P[2][0] - P[3][0], P[2][1] - P[3][1]) - m.c) >
        0.01 * gross
      ) {
        throw new Error(
          "Die Maße im Ergebnis passen nicht zusammen (|CD| ≠ c).",
        );
      }
      let flaeche = 0;
      for (let i = 0; i < 4; i++) {
        const q = P[(i + 1) % 4];
        flaeche += P[i][0] * q[1] - q[0] * P[i][1];
      }
      if (flaeche <= 1e-9)
        throw new Error("Die Maße im Ergebnis ergeben keine gültige Figur.");
      return P;
    }

    return Basis.erzeugeRenderer({
      figur: "viereck",
      name: "Viereck",
      ecken: ["A", "B", "C", "D"],
      seiten: SEITEN,
      winkel: WINKEL,
      masse: [...SEITEN, ...WINKEL, "e", "f", "h", "ha", "hb"],
      pflichtmasse: [...SEITEN, ...WINKEL],
      hilfslinienSchluessel: ["h", "ha", "hb", "e", "f"],
      typen: NAMEN,
      // Übergangsweise: ältere Solver-Ergebnisse { viereck: '<typ>' } werden weiter gelesen
      punkte,
      // Zeichnung verziehen (Schüleransicht): Quadrat bleibt unverändert; Rechteck und Parallelogramm bleiben Parallelogramme,
      // die Raute bleibt gleichseitig; rechte Winkel bleiben in jedem Fall rechte Winkel.
      versatzArt: (typ) =>
        ({
          quadrat: "ohne",
          rechteck: "parallelogramm",
          parallelogramm: "parallelogramm",
          raute: "raute",
        })[typ] || "frei",
      hilfslinien: (typ) => HILFSLINIEN[typ] || [],
    });
  },
);
