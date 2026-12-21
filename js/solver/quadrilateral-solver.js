/*!
 * quadrilateral-solver.js – MTG Viereck-Solver (Format: SOLVER-FORMAT.md)
 *
 * Ecken A, B, C, D gegen den Uhrzeigersinn; a = AB, b = BC, c = CD, d = DA;
 * α, β, γ, δ sind die Innenwinkel bei A, B, C, D; e = AC, f = BD.
 *
 *   berechneViereck(viereck, masse, optionen) → Ergebnis
 *
 * Vierecke:  quadrat | rechteck | raute | parallelogramm | drachen | gleichschenkliges-trapez | allgemein
 * Maße:      a b c d (Längen), alpha beta gamma delta (Grad), h (Raute, Trapez), ha hb (Parallelogramm), e f (Raute, allgemein)
 * Optionen:  einheit, stellen, zwischenstellen, rundung ('exakt' | 'durchgehend' | 'zwischen'), given, inlineStil,
 *            mehrdeutigErlaubt (Standard true: alle Lösungen), alleHoehen (Standard true: auch h_b im ausführlichen Weg),
 *            diagonale (nur 'allgemein'): 'AC' | 'BD' | 'auto' (Standard) – an welcher Diagonale geteilt wird
 * Ergebnis:  { figur, typ, viereck, bezeichnung, einheit, rundung, gegeben, masse, umfang, flaecheninhalt,
 *              hinweise, schritte, kurzschritte, html, kurzHtml, kurzLoesungsweg, eindeutig, anzahlLoesungen, loesungen }
 *
 * Das allgemeine Viereck wird an einer Diagonale in zwei Teildreiecke geteilt; der Dreieck-Solver löst sie, ihre Rückgaben
 * liefern die Werte des Vierecks (Teilwinkel addieren sich, Fläche = A₁ + A₂).
 *
 * Voraussetzung: solver-base.js (MTGSolverBase); für das allgemeine Viereck zusätzlich triangle-solver.js.
 */
(function (root, factory) {
  const exported = factory();
  root.MTGQuadrilateralSolver = exported;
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
        "MTGSolverBase nicht gefunden. Bitte solver-base.js vor quadrilateral-solver.js laden.",
      );
    const {
      DEG_TO_RAD: R,
      normalisiereMasse,
      normalizeOptions,
      validateVariants,
      neuerRechenweg,
      buildSolutionSet,
      schritteZuHtml,
    } = Base;

    const FIGUR = "viereck";
    const SEITEN = ["a", "b", "c", "d"];
    const WINKEL = ["alpha", "beta", "gamma", "delta"];
    const TITEL = {
      a: "Seite a",
      b: "Seite b",
      c: "Seite c",
      d: "Seite d",
      alpha: "Winkel α",
      beta: "Winkel β",
      gamma: "Winkel γ",
      delta: "Winkel δ",
      e: "Diagonale e",
      f: "Diagonale f",
      h: "Höhe h",
      ha: "Höhe h<sub>a</sub>",
      hb: "Höhe h<sub>b</sub>",
    };
    const LABELS = {
      h: "Höhe h",
      ha: "Höhe h_a (auf a)",
      hb: "Höhe h_b (auf b)",
      e: "Diagonale e = AC",
      f: "Diagonale f = BD",
    };
    const istWinkel = (k) => WINKEL.includes(k);
    const art = (k) => (istWinkel(k) ? "winkel" : "laenge");
    const pol = (x, y, r, grad) => [
      x + r * Math.cos(grad * R),
      y + r * Math.sin(grad * R),
    ];
    const sn = (d) => Math.sin(d * R);
    const cs = (d) => Math.cos(d * R);
    const ECKENHINWEIS =
      "Ecken A, B, C, D gegen den Uhrzeigersinn; a = AB, b = BC, c = CD, d = DA.";

    const TYPEN = {
      quadrat: {
        bezeichnung: "Quadrat",
        felder: ["a"],
        pflicht: ["a"],
        alternativ: null,
        varianten: [["a"]],
        hinweis: "Eine Seite a genügt.",
        beispiel: { a: 5 },
      },
      rechteck: {
        bezeichnung: "Rechteck",
        felder: ["a", "b"],
        pflicht: ["a", "b"],
        alternativ: null,
        varianten: [["a", "b"]],
        hinweis: "Zwei benachbarte Seiten a (AB) und b (BC).",
        beispiel: { a: 6, b: 4 },
      },
      raute: {
        bezeichnung: "Raute",
        felder: ["a", "alpha", "h", "e", "f"],
        pflicht: null,
        alternativ: null,
        varianten: [
          ["a", "alpha"],
          ["a", "h"],
          ["e", "f"],
        ],
        hinweis:
          "Seitenlänge a und Winkel α bei A oder Höhe h – oder beide Diagonalen e und f.",
        beispiel: { a: 5, alpha: 60 },
      },
      parallelogramm: {
        bezeichnung: "Parallelogramm",
        felder: ["a", "b", "alpha", "ha", "hb"],
        pflicht: ["a", "b"],
        alternativ: ["alpha", "ha", "hb"],
        varianten: [
          ["a", "b", "alpha"],
          ["a", "b", "ha"],
          ["a", "b", "hb"],
        ],
        hinweis:
          "Seiten a (AB), b (BC) und Winkel α bei A oder eine Höhe (h_a auf a, h_b auf b).",
        beispiel: { a: 6, b: 4, alpha: 70 },
      },
      drachen: {
        bezeichnung: "Drachen",
        felder: ["a", "b", "beta"],
        pflicht: ["a", "b", "beta"],
        alternativ: null,
        varianten: [["a", "b", "beta"]],
        hinweis: "AB = AD = a, BC = CD = b, Winkel β bei B (zwischen a und b).",
        beispiel: { a: 4, b: 6, beta: 100 },
      },
      "gleichschenkliges-trapez": {
        bezeichnung: "Gleichschenkliges Trapez",
        felder: ["a", "c", "alpha", "h"],
        pflicht: ["a", "c"],
        alternativ: ["alpha", "h"],
        varianten: [
          ["a", "c", "alpha"],
          ["a", "c", "h"],
        ],
        hinweis:
          "Parallele Seiten a (AB) und c (CD), Basiswinkel α bei A oder Höhe h.",
        beispiel: { a: 8, c: 4, alpha: 65 },
      },
      allgemein: {
        bezeichnung: "Allgemeines Viereck",
        felder: [
          "a",
          "b",
          "c",
          "d",
          "alpha",
          "beta",
          "gamma",
          "delta",
          "e",
          "f",
        ],
        pflicht: null,
        alternativ: null,
        varianten: null,
        mindestAngaben: 5,
        hinweis:
          "Beliebige Angaben aus a–d, α–δ und den Diagonalen e (A–C) und f (B–D); mit 5 unabhängigen Werten ist das Viereck bestimmt, weitere werden auf Widerspruch geprüft. Das Viereck wird an der gewählten Diagonale in zwei Teildreiecke geteilt, die der Dreieck-Solver löst; die Diagonale soll im Viereck liegen (bei einem überstumpfen Winkel: die Diagonale von dieser Ecke aus).",
        beispiel: { a: 7, b: 5, beta: 100, c: 4, d: 6 },
        beispiele: [
          {
            name: "a, b, β, c, d (konvex)",
            masse: { a: 7, b: 5, beta: 100, c: 4, d: 6 },
          },
          {
            name: "konkav: überstumpfer Winkel bei C (Diagonale A–C)",
            masse: { a: 6, b: 3.61, beta: 33.69, c: 3.16, d: 5 },
          },
          {
            name: "a, b, c, d, α (Diagonale B–D)",
            masse: { a: 5, b: 4, c: 3, d: 4, alpha: 70 },
          },
          {
            name: "a, b, α, β, γ",
            masse: { a: 7, b: 5, alpha: 80, beta: 100, gamma: 90 },
          },
          {
            name: "vier Seiten und Diagonale e",
            masse: { a: 6, b: 5, c: 4, d: 5, e: 7 },
          },
        ],
      },
    };
    for (const t of Object.values(TYPEN)) t.labels = LABELS;

    /* ---------------- Konstruktion (exakt): Gültigkeit und Mehrdeutigkeit ---------------- */
    function gueltig(p) {
      if (p.flat().some((x) => !isFinite(x))) return false;
      let F = 0;
      for (let i = 0; i < 4; i++) {
        const q = p[(i + 1) % 4];
        F += p[i][0] * q[1] - q[0] * p[i][1];
      }
      if (F / 2 <= 1e-9) return false;
      const kr = (o, a, b) =>
        (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const kreuzt = (a, b, c, d) =>
        kr(a, b, c) * kr(a, b, d) < 0 && kr(c, d, a) * kr(c, d, b) < 0;
      return !(
        kreuzt(p[0], p[1], p[2], p[3]) || kreuzt(p[1], p[2], p[3], p[0])
      );
    }

    function konstruiere(viereck, v) {
      let { a, b, c, d, beta, gamma, h, ha, hb } = v;
      let al = v.alpha;
      let P = [];
      if (viereck === "raute" && v.e != null) {
        a = Math.hypot(v.e / 2, v.f / 2);
        al = (2 * Math.atan2(v.f, v.e)) / R;
      }
      if (al == null) {
        if (viereck === "raute" || viereck === "parallelogramm") {
          const q = viereck === "raute" ? h / a : ha != null ? ha / b : hb / a;
          if (q > 1 + 1e-9)
            throw new Error(
              "Die Höhe darf nicht größer sein als die zugehörige Seite.",
            );
          al = Math.asin(Math.min(1, q)) / R;
        }
        if (viereck === "gleichschenkliges-trapez")
          al = Math.atan2(h, (a - c) / 2) / R;
      }
      switch (viereck) {
        case "quadrat":
          P = [
            [
              [0, 0],
              [a, 0],
              [a, a],
              [0, a],
            ],
          ];
          break;
        case "rechteck":
          P = [
            [
              [0, 0],
              [a, 0],
              [a, b],
              [0, b],
            ],
          ];
          break;
        case "raute": {
          const D = pol(0, 0, a, al);
          P = [[[0, 0], [a, 0], [a + D[0], D[1]], D]];
          break;
        }
        case "parallelogramm": {
          const D = pol(0, 0, b, al);
          P = [[[0, 0], [a, 0], [a + D[0], D[1]], D]];
          break;
        }
        case "drachen": {
          const B = [a, 0],
            C = pol(a, 0, b, 180 - beta),
            l = Math.hypot(C[0], C[1]),
            u = [C[0] / l, C[1] / l];
          const k = 2 * (B[0] * u[0] + B[1] * u[1]);
          P = [[[0, 0], B, C, [k * u[0] - B[0], k * u[1] - B[1]]]];
          break;
        }
        case "gleichschenkliges-trapez": {
          const x = (a - c) / 2,
            hh = h != null ? h : x * Math.tan(al * R);
          P = [
            [
              [0, 0],
              [a, 0],
              [a - x, hh],
              [x, hh],
            ],
          ];
          break;
        }
        default:
          break;
      }
      P = P.filter(gueltig);
      if (!P.length)
        throw new Error(
          "Mit diesen Angaben ergibt sich keine gültige (überschneidungsfreie) Figur.",
        );
      return P;
    }

    function messe(p) {
      const w = {};
      for (let i = 0; i < 4; i++) {
        const V = p[i],
          N = p[(i + 1) % 4],
          Pr = p[(i + 3) % 4];
        w[SEITEN[i]] = Math.hypot(N[0] - V[0], N[1] - V[1]);
        const a1 = Math.atan2(N[1] - V[1], N[0] - V[0]),
          a2 = Math.atan2(Pr[1] - V[1], Pr[0] - V[0]);
        let it = (a2 - a1) % (2 * Math.PI);
        if (it < 0) it += 2 * Math.PI;
        w[WINKEL[i]] = it / R;
      }
      w.e = Math.hypot(p[2][0] - p[0][0], p[2][1] - p[0][1]);
      w.f = Math.hypot(p[3][0] - p[1][0], p[3][1] - p[1][1]);
      const kr = (u, z) => Math.abs(u[0] * z[1] - u[1] * z[0]);
      w.ha =
        kr(
          [p[1][0] - p[0][0], p[1][1] - p[0][1]],
          [p[3][0] - p[0][0], p[3][1] - p[0][1]],
        ) / w.a;
      w.hb =
        kr(
          [p[2][0] - p[1][0], p[2][1] - p[1][1]],
          [p[0][0] - p[1][0], p[0][1] - p[1][1]],
        ) / w.b;
      let F = 0;
      for (let i = 0; i < 4; i++) {
        const q = p[(i + 1) % 4];
        F += p[i][0] * q[1] - q[0] * p[i][1];
      }
      w.flaeche = Math.abs(F) / 2;
      return w;
    }

    function passtZuGegeben(w, gegeben) {
      for (const k of Object.keys(gegeben)) {
        const gemessen = k === "h" ? w.ha : w[k];
        const tol = istWinkel(k) ? 0.05 : Math.abs(gegeben[k]) * 0.003;
        if (!(Math.abs(gemessen - gegeben[k]) <= tol)) return k;
      }
      return null;
    }

    /* ---------------- Rechenweg ---------------- */
    function baueRechenweg(viereck, p, v, opt) {
      const m = messe(p); // exakte Werte: nur für Fallunterscheidungen (stumpf/spitz, Vorzeichen)
      const rw = neuerRechenweg(opt);
      for (const [k, w] of Object.entries(v))
        rw.gegeben(k, w, { art: art(k), sym: opt.symbole?.[k] });
      const hat = (k) => rw.hat(k);

      const gleich = (k, j, grund) => {
        if (!hat(k))
          rw.def(k, {
            abschnitt: TITEL[k],
            art: art(k),
            text: grund,
            formel: `{${j}}`,
            ohneEinges: true,
            fn: (x) => x[j],
          });
      };
      const ergaenzt = (k, j, grund) => {
        if (!hat(k))
          rw.def(k, {
            abschnitt: TITEL[k],
            art: "winkel",
            text: grund,
            formel: `180° − {${j}}`,
            fn: (x) => 180 - x[j],
          });
      };
      const rechter = (k, grund) => {
        if (!hat(k))
          rw.def(k, {
            abschnitt: TITEL[k],
            art: "winkel",
            text: grund,
            formel: "90°",
            nurErgebnis: true,
            fn: () => 90,
          });
      };
      const kosinussatz = (k, s1, s2, w, grund) =>
        rw.def(k, {
          abschnitt: TITEL[k],
          art: "laenge",
          text: grund,
          formel: `√({${s1}^2} + {${s2}^2} − 2 · {${s1}} · {${s2}} · cos({${w}}))`,
          fn: (x) =>
            Math.sqrt(x[s1] ** 2 + x[s2] ** 2 - 2 * x[s1] * x[s2] * cs(x[w])),
          weg: [
            {
              l: `[[${k}]]²`,
              r: `{${s1}^2} + {${s2}^2} − 2 · {${s1}} · {${s2}} · cos({${w}})`,
              umf: "√",
            },
          ],
        });
      const winkelsumme = (k, andere) =>
        rw.def(k, {
          abschnitt: TITEL[k],
          art: "winkel",
          text: "Die Winkelsumme im Viereck beträgt 360°.",
          formel: `360° − ${andere.map((o) => `{${o}}`).join(" − ")}`,
          fn: (x) => 360 - andere.reduce((s, o) => s + x[o], 0),
        });
      const alphaAusHoehe = () => {
        if (hat("alpha")) return;
        if (viereck === "raute") {
          rw.defWinkel("alpha", {
            abschnitt: TITEL.alpha,
            fkt: "sin",
            formel: "{h} : {a}",
            q: (x) => x.h / x.a,
            text: "Im rechtwinkligen Dreieck mit der Seite a als Hypotenuse gilt sin α = h : a.",
            fehler: "Die Höhe darf nicht größer sein als die zugehörige Seite.",
          });
        } else {
          const hk = hat("ha") ? "ha" : "hb",
            sd = hat("ha") ? "b" : "a";
          rw.defWinkel("alpha", {
            abschnitt: TITEL.alpha,
            fkt: "sin",
            formel: `{${hk}} : {${sd}}`,
            q: (x) => x[hk] / x[sd],
            text: `Im rechtwinkligen Dreieck mit der Seite ${sd} als Hypotenuse gilt sin α = h<sub>${hk.slice(1)}</sub> : ${sd}.`,
            fehler: "Die Höhe darf nicht größer sein als die zugehörige Seite.",
          });
        }
      };
      // Flächenformel mit dem kürzesten Rechenweg
      const besteFlaeche = (optionen, text) => {
        const brauchbar = optionen.filter((o) => o.keys.every(hat));
        brauchbar.sort((x, y) => rw.kosten(x.keys) - rw.kosten(y.keys));
        return { ...brauchbar[0], text };
      };

      switch (viereck) {
        case "quadrat":
          for (const k of ["b", "c", "d"])
            gleich(k, "a", "Beim Quadrat sind alle Seiten gleich lang.");
          for (const k of WINKEL)
            rechter(k, "Beim Quadrat sind alle Winkel 90° groß.");
          rw.def("e", {
            abschnitt: TITEL.e,
            text: "Die Diagonale teilt das Quadrat in zwei gleichschenklig-rechtwinklige Dreiecke (Satz des Pythagoras).",
            formel: "{a} · √2",
            fn: (x) => x.a * Math.SQRT2,
          });
          gleich("f", "e", "Beim Quadrat sind beide Diagonalen gleich lang.");
          break;

        case "rechteck":
          gleich("c", "a", "Gegenüberliegende Seiten sind gleich lang.");
          gleich("d", "b", "Gegenüberliegende Seiten sind gleich lang.");
          for (const k of WINKEL)
            rechter(k, "Beim Rechteck sind alle Winkel 90° groß.");
          rw.def("e", {
            abschnitt: TITEL.e,
            text: "Die Diagonale ist die Hypotenuse eines rechtwinkligen Dreiecks (Satz des Pythagoras).",
            formel: "√({a^2} + {b^2})",
            fn: (x) => Math.sqrt(x.a ** 2 + x.b ** 2),
          });
          gleich("f", "e", "Beim Rechteck sind beide Diagonalen gleich lang.");
          break;

        case "raute":
          if (!hat("a")) {
            rw.def("a", {
              abschnitt: TITEL.a,
              text: "Die Diagonalen halbieren sich und stehen senkrecht aufeinander (Satz des Pythagoras im Teildreieck).",
              formel: "√(({e} : 2)² + ({f} : 2)²)",
              fn: (x) => Math.hypot(x.e / 2, x.f / 2),
            });
          }
          for (const k of ["b", "c", "d"])
            gleich(k, "a", "Bei der Raute sind alle Seiten gleich lang.");
          if (!hat("alpha") && hat("e")) {
            rw.defWinkel("alpha", {
              abschnitt: TITEL.alpha,
              fkt: "tan",
              formel: "{f} : {e}",
              q: (x) => x.f / x.e,
              links: "tan(§/2)",
              umrechnung: { text: "2 · ", f: (w) => 2 * w, umf: "· 2" },
              text: "Die Diagonale e halbiert den Winkel α. Im rechtwinkligen Teildreieck gilt tan(α/2) = (f : 2) : (e : 2).",
            });
          } else alphaAusHoehe();
          ergaenzt(
            "beta",
            "alpha",
            "Benachbarte Winkel ergänzen sich zu 180°.",
          );
          gleich(
            "gamma",
            "alpha",
            "Gegenüberliegende Winkel sind gleich groß.",
          );
          gleich("delta", "beta", "Gegenüberliegende Winkel sind gleich groß.");
          if (!hat("e")) {
            rw.def("e", {
              abschnitt: TITEL.e,
              text: "Die Diagonale e halbiert den Winkel α. Im rechtwinkligen Teildreieck gilt cos(α/2) = (e : 2) : a.",
              formel: "2 · {a} · cos({alpha}/2)",
              fn: (x) => 2 * x.a * cs(x.alpha / 2),
              weg: [
                { l: "cos({alpha}/2)", r: "([[e]] : 2) : {a}", umf: "· {a}" },
                { l: "{a} · cos({alpha}/2)", r: "[[e]] : 2", umf: "· 2" },
              ],
            });
            rw.def("f", {
              abschnitt: TITEL.f,
              text: "Die Diagonalen stehen senkrecht aufeinander. Im selben Teildreieck gilt sin(α/2) = (f : 2) : a.",
              formel: "2 · {a} · sin({alpha}/2)",
              fn: (x) => 2 * x.a * sn(x.alpha / 2),
              weg: [
                { l: "sin({alpha}/2)", r: "([[f]] : 2) : {a}", umf: "· {a}" },
                { l: "{a} · sin({alpha}/2)", r: "[[f]] : 2", umf: "· 2" },
              ],
            });
          }
          if (!hat("h")) {
            rw.def("h", {
              sym: opt.symbole?.h,
              abschnitt: TITEL.h,
              text: "Im rechtwinkligen Dreieck mit der Seite a als Hypotenuse gilt sin α = h : a.",
              formel: "{a} · sin({alpha})",
              fn: (x) => x.a * sn(x.alpha),
              weg: [{ l: "sin({alpha})", r: "[[h]] : {a}", umf: "· {a}" }],
            });
          }
          break;

        case "parallelogramm":
          gleich("c", "a", "Gegenüberliegende Seiten sind gleich lang.");
          gleich("d", "b", "Gegenüberliegende Seiten sind gleich lang.");
          alphaAusHoehe();
          ergaenzt(
            "beta",
            "alpha",
            "Benachbarte Winkel ergänzen sich zu 180°.",
          );
          gleich(
            "gamma",
            "alpha",
            "Gegenüberliegende Winkel sind gleich groß.",
          );
          gleich("delta", "beta", "Gegenüberliegende Winkel sind gleich groß.");
          if (!hat("ha"))
            rw.def("ha", {
              abschnitt: TITEL.ha,
              text: "Im rechtwinkligen Dreieck mit der Seite b als Hypotenuse gilt sin α = h<sub>a</sub> : b.",
              formel: "{b} · sin({alpha})",
              fn: (x) => x.b * sn(x.alpha),
              weg: [{ l: "sin({alpha})", r: "[[ha]] : {b}", umf: "· {b}" }],
            });
          if (!hat("hb") && opt.alleHoehen)
            rw.def("hb", {
              abschnitt: TITEL.hb,
              text: "Im rechtwinkligen Dreieck mit der Seite a als Hypotenuse gilt sin α = h<sub>b</sub> : a.",
              formel: "{a} · sin({alpha})",
              fn: (x) => x.a * sn(x.alpha),
              weg: [{ l: "sin({alpha})", r: "[[hb]] : {a}", umf: "· {a}" }],
            });
          kosinussatz(
            "e",
            "a",
            "b",
            "beta",
            "Im Dreieck ABC gilt der Kosinussatz.",
          );
          kosinussatz(
            "f",
            "a",
            "b",
            "alpha",
            "Im Dreieck ABD gilt der Kosinussatz (BD = f, AD = b).",
          );
          break;

        case "drachen": {
          gleich("c", "b", "Beim Drachen sind BC und CD gleich lang.");
          gleich("d", "a", "Beim Drachen sind AB und AD gleich lang.");
          gleich(
            "delta",
            "beta",
            "Der Drachen ist symmetrisch zur Diagonalen AC: Die Winkel bei B und D sind gleich groß.",
          );
          kosinussatz(
            "e",
            "a",
            "b",
            "beta",
            "Im Dreieck ABC gilt der Kosinussatz.",
          );
          rw.defWinkel("epsilon", {
            abschnitt: TITEL.alpha,
            hilfs: true,
            sym: "ε",
            fkt: "sin",
            formel: "({b} · sin({beta})) : {e}",
            q: (x) => (x.b * sn(x.beta)) / x.e,
            weg: [
              {
                l: "sin([[epsilon]]) : {b}",
                r: "sin({beta}) : {e}",
                umf: "· {b}",
              },
            ],
            umrechnung:
              m.alpha / 2 > 90.0001
                ? { text: "180° − ", f: (w) => 180 - w }
                : undefined,
            text: "Die Diagonale e halbiert den Winkel α. Für den Winkel ε = α : 2 bei A im Dreieck ABC gilt der Sinussatz.",
          });
          rw.def("alpha", {
            abschnitt: TITEL.alpha,
            art: "winkel",
            formel: "2 · {epsilon}",
            fn: (x) => 2 * x.epsilon,
          });
          winkelsumme("gamma", ["alpha", "beta", "delta"]);
          rw.def("f", {
            abschnitt: TITEL.f,
            text: "Die Diagonalen stehen senkrecht aufeinander. Im Teildreieck gilt sin(α/2) = (f : 2) : a.",
            formel: "2 · {a} · sin({alpha}/2)",
            fn: (x) => 2 * x.a * sn(x.alpha / 2),
            weg: [
              { l: "sin({alpha}/2)", r: "([[f]] : 2) : {a}", umf: "· {a}" },
              { l: "{a} · sin({alpha}/2)", r: "[[f]] : 2", umf: "· 2" },
            ],
          });
          break;
        }

        case "gleichschenkliges-trapez": {
          const x0 = (m.a - m.c) / 2;
          if (!hat("alpha")) {
            if (Math.abs(x0) < 1e-9) {
              rw.def("alpha", {
                abschnitt: TITEL.alpha,
                art: "winkel",
                text: "Wegen a = c stehen die Schenkel senkrecht auf den Grundseiten.",
                formel: "90°",
                nurErgebnis: true,
                fn: () => 90,
              });
            } else if (x0 > 0) {
              rw.defWinkel("alpha", {
                abschnitt: TITEL.alpha,
                fkt: "tan",
                formel: "{h} : (({a} − {c}) : 2)",
                q: (x) => x.h / ((x.a - x.c) / 2),
                text: "Im rechtwinkligen Teildreieck (Höhe h, Stück (a − c)/2) gilt tan α = h : ((a − c)/2).",
              });
            } else {
              rw.defWinkel("alpha", {
                abschnitt: TITEL.alpha,
                fkt: "tan",
                formel: "{h} : (({c} − {a}) : 2)",
                q: (x) => x.h / ((x.c - x.a) / 2),
                links: "tan(180° − §)",
                umrechnung: { text: "180° − ", f: (w) => 180 - w },
                text: "Weil c länger ist als a, ist α stumpf. Im rechtwinkligen Teildreieck gilt tan(180° − α) = h : ((c − a)/2).",
              });
            }
          } else if (!hat("h")) {
            rw.def("h", {
              sym: opt.symbole?.h,
              abschnitt: TITEL.h,
              text: "Im rechtwinkligen Teildreieck gilt tan α = h : ((a − c)/2).",
              formel: "(({a} − {c}) : 2) · tan({alpha})",
              fn: (x) => ((x.a - x.c) / 2) * Math.tan(x.alpha * R),
              weg: [
                {
                  l: "tan({alpha})",
                  r: "[[h]] : (({a} − {c}) : 2)",
                  umf: "· (({a} − {c}) : 2)",
                },
              ],
            });
          }
          if (Math.abs(cs(m.alpha)) < 1e-6) {
            rw.def("b", {
              abschnitt: TITEL.b,
              text: "Wegen a = c stehen die Schenkel senkrecht auf den Grundseiten.",
              formel: "{h}",
              ohneEinges: true,
              fn: (x) => x.h,
            });
          } else {
            rw.def("b", {
              abschnitt: TITEL.b,
              text: "Im rechtwinkligen Teildreieck gilt cos α = ((a − c)/2) : b.",
              formel: "(({a} − {c}) : 2) : cos({alpha})",
              fn: (x) => (x.a - x.c) / 2 / cs(x.alpha),
              weg: [
                {
                  l: "cos({alpha})",
                  r: "(({a} − {c}) : 2) : [[b]]",
                  umf: "· [[b]]",
                },
                {
                  l: "[[b]] · cos({alpha})",
                  r: "({a} − {c}) : 2",
                  umf: ": cos({alpha})",
                },
              ],
            });
          }
          gleich(
            "d",
            "b",
            "Im gleichschenkligen Trapez sind die Schenkel gleich lang.",
          );
          gleich(
            "beta",
            "alpha",
            "Im gleichschenkligen Trapez sind die Basiswinkel gleich groß.",
          );
          ergaenzt(
            "gamma",
            "alpha",
            "Benachbarte Winkel an den Parallelen ergänzen sich zu 180°.",
          );
          gleich(
            "delta",
            "gamma",
            "Im gleichschenkligen Trapez sind die Basiswinkel gleich groß.",
          );
          rw.def("e", {
            abschnitt: TITEL.e,
            text: "Die Diagonale ist die Hypotenuse eines rechtwinkligen Dreiecks mit den Katheten (a + c)/2 und h.",
            formel: "√((({a} + {c}) : 2)² + {h^2})",
            fn: (x) => Math.hypot((x.a + x.c) / 2, x.h),
          });
          gleich(
            "f",
            "e",
            "Im gleichschenkligen Trapez sind die Diagonalen gleich lang.",
          );
          break;
        }

        default:
          break;
      }

      // Endergebnisse
      const umf =
        {
          quadrat: "4 · {a}",
          raute: "4 · {a}",
          rechteck: "2 · ({a} + {b})",
          parallelogramm: "2 · ({a} + {b})",
          drachen: "2 · ({a} + {b})",
        }[viereck] || "{a} + {b} + {c} + {d}";
      rw.def("umfang", {
        abschnitt: "Umfang u",
        art: "laenge",
        ziel: true,
        sym: "u",
        formel: umf,
        fn: (x) =>
          umf === "4 · {a}"
            ? 4 * x.a
            : umf === "2 · ({a} + {b})"
              ? 2 * (x.a + x.b)
              : x.a + x.b + x.c + x.d,
      });

      const F = {
        quadrat: { formel: "{a^2}", fn: (x) => x.a ** 2 },
        rechteck: { formel: "{a} · {b}", fn: (x) => x.a * x.b },
        raute: besteFlaeche(
          [
            { keys: ["a", "h"], formel: "{a} · {h}", fn: (x) => x.a * x.h },
            {
              keys: ["e", "f"],
              formel: "({e} · {f}) : 2",
              fn: (x) => (x.e * x.f) / 2,
            },
          ],
          "Der Flächeninhalt der Raute ist Grundseite mal Höhe – oder die Hälfte des Produkts der Diagonalen.",
        ),
        parallelogramm: besteFlaeche(
          [
            { keys: ["a", "ha"], formel: "{a} · {ha}", fn: (x) => x.a * x.ha },
            { keys: ["b", "hb"], formel: "{b} · {hb}", fn: (x) => x.b * x.hb },
          ],
          "Der Flächeninhalt des Parallelogramms ist Grundseite mal zugehörige Höhe.",
        ),
        "gleichschenkliges-trapez": {
          formel: "(({a} + {c}) : 2) · {h}",
          fn: (x) => ((x.a + x.c) / 2) * x.h,
          text: "Trapezformel: Mittellinie mal Höhe.",
        },
        drachen: {
          formel: "({e} · {f}) : 2",
          fn: (x) => (x.e * x.f) / 2,
          text: "Die Diagonalen stehen senkrecht aufeinander.",
        },
      }[viereck];
      rw.def("flaecheninhalt", {
        abschnitt: "Flächeninhalt " + (opt.symbole?.flaecheninhalt || "A"),
        art: "flaeche",
        ziel: true,
        sym: opt.symbole?.flaecheninhalt || "A",
        text: F.text,
        formel: F.formel,
        fn: F.fn,
      });
      return rw;
    }

    /* ---------------- Allgemeines Viereck: Zerlegung in zwei Teildreiecke ----------------
     * Die gewählte Diagonale liegt im Viereck; die beiden Teildreiecke liegen auf verschiedenen Seiten.
     *   A–C:  Dreieck ABC (a, b, e; ∠A=α₁, ∠B=β, ∠C=γ₁)   und  Dreieck ACD (e, c, d; ∠A=α₂, ∠C=γ₂, ∠D=δ)   α = α₁ + α₂,  γ = γ₁ + γ₂
     *   B–D:  Dreieck ABD (a, d, f; ∠A=α, ∠B=β₁, ∠D=δ₁)   und  Dreieck BCD (b, c, f; ∠B=β₂, ∠C=γ, ∠D=δ₂)   β = β₁ + β₂,  δ = δ₁ + δ₂
     * Die Winkel an den Endpunkten der Diagonale dürfen überstumpf sein (konkaves Viereck). Die andere Diagonale
     * wird zuletzt in einem Hilfsdreieck berechnet.
     * Ablauf: (1) Zahlen: Schritt für Schritt Teilwinkel/Winkelsumme/Teildreiecke (Dreieck-Solver) anwenden, bis alles bekannt ist
     * (Verzweigung bei mehreren Dreieckslösungen); (2) Lösungsweg: dieselben Schritte mit der gewählten Rundung nachbauen. */
    const SYMQ = {
      a: "a",
      b: "b",
      c: "c",
      d: "d",
      e: "e",
      f: "f",
      alpha: "α",
      beta: "β",
      gamma: "γ",
      delta: "δ",
      alpha1: "α<sub>1</sub>",
      alpha2: "α<sub>2</sub>",
      gamma1: "γ<sub>1</sub>",
      gamma2: "γ<sub>2</sub>",
      beta1: "β<sub>1</sub>",
      beta2: "β<sub>2</sub>",
      delta1: "δ<sub>1</sub>",
      delta2: "δ<sub>2</sub>",
      alphaK: "α′",
      betaK: "β′",
      flaeche1: "A<sub>1</sub>",
      flaeche2: "A<sub>2</sub>",
      umfang1: "u<sub>1</sub>",
      umfang2: "u<sub>2</sub>",
    };
    const istW = (k) => /alpha|beta|gamma|delta/.test(k);
    const istTeil = (k) =>
      /^(alpha|beta|gamma|delta)[12]$/.test(k) ||
      /^(flaeche|umfang)[12]$/.test(k) ||
      /K$/.test(k);
    const TITEL_Q = (k) =>
      /^(alpha|beta|gamma|delta)[12]$/.test(k)
        ? `Teilwinkel ${SYMQ[k]}`
        : istW(k)
          ? `Winkel ${SYMQ[k]}`
          : `Diagonale ${SYMQ[k]}`;
    const TOL_L = 1e-2,
      TOL_W = 1; // Toleranz bei überbestimmten Angaben (auf 2 Stellen gerundete Eingaben, auch bei schlanken Vierecken): 1 % + 0,02 bzw. 1°
    // Toleranz bei überbestimmten Angaben: auf 2 Stellen gerundete Eingaben sollen noch zusammenpassen
    const passt = (x, y, k) =>
      istW(k)
        ? Math.abs(x - y) <= TOL_W
        : Math.abs(x - y) <= 0.02 + TOL_L * Math.abs(y);
    // Abweichung in Toleranz-Einheiten (0 = exakt, 1 = gerade noch erlaubt)
    const abw = (x, y, k) =>
      istW(k)
        ? Math.abs(x - y) / TOL_W
        : Math.abs(x - y) / (0.02 + TOL_L * Math.abs(y));
    const SEITE_T = ["a", "b", "c"],
      WINKEL_T = ["alpha", "beta", "gamma"],
      GEGEN = { a: "alpha", b: "beta", c: "gamma" };

    /** Mögliche Dreiergruppen bestimmender Werte eines Teildreiecks, beste zuerst (SSS vor SWS vor WSW, SsW zuletzt). */
    function tripelListe(known) {
      const ks = Object.keys(known);
      const liste = [];
      for (let i = 0; i < ks.length; i++)
        for (let j = i + 1; j < ks.length; j++)
          for (let k = j + 1; k < ks.length; k++) {
            const t = [ks[i], ks[j], ks[k]];
            const s = t.filter((x) => SEITE_T.includes(x)),
              w = t.filter((x) => WINKEL_T.includes(x));
            let rang;
            if (s.length === 3) rang = 0;
            else if (s.length === 2 && w.length === 1) {
              const dritte = SEITE_T.find((x) => !s.includes(x));
              rang = GEGEN[dritte] === w[0] ? 1 : 3; // eingeschlossener Winkel = Winkel gegenüber der dritten Seite
            } else if (s.length === 1 && w.length === 2) rang = 2;
            else continue; // drei Winkel bestimmen kein Dreieck
            liste.push({ t, rang });
          }
      return liste.sort((x, y) => x.rang - y.rang).map((x) => x.t);
    }
    const HAUPT = [...SEITEN, "e", "f", ...WINKEL];

    const ZERL = {
      AC: {
        key: "AC",
        name: "A–C",
        diag: "e",
        aussen: "f",
        ueberstumpf: ["alpha", "gamma"],
        innen: ["beta", "delta"],
        anderer: "B–D",
        tri: [
          {
            name: "ABC",
            nr: 1,
            map: {
              a: "b",
              b: "e",
              c: "a",
              alpha: "alpha1",
              beta: "beta",
              gamma: "gamma1",
            },
          },
          {
            name: "ACD",
            nr: 2,
            map: {
              a: "c",
              b: "d",
              c: "e",
              alpha: "alpha2",
              beta: "gamma2",
              gamma: "delta",
            },
          },
        ],
        teile: [
          ["alpha", "alpha1", "alpha2"],
          ["gamma", "gamma1", "gamma2"],
        ],
        hilfs: {
          name: "ABD",
          winkel: "alpha",
          ein: [
            ["b", "d"],
            ["c", "a"],
          ],
          winkelTri: "alpha",
          aus: "a",
          symbole: { a: "f", b: "d", c: "a", beta: "∠ABD", gamma: "∠ADB" },
        },
      },
      BD: {
        key: "BD",
        name: "B–D",
        diag: "f",
        aussen: "e",
        ueberstumpf: ["beta", "delta"],
        innen: ["alpha", "gamma"],
        anderer: "A–C",
        tri: [
          {
            name: "ABD",
            nr: 1,
            map: {
              a: "f",
              b: "d",
              c: "a",
              alpha: "alpha",
              beta: "beta1",
              gamma: "delta1",
            },
          },
          {
            name: "BCD",
            nr: 2,
            map: {
              a: "c",
              b: "f",
              c: "b",
              alpha: "beta2",
              beta: "gamma",
              gamma: "delta2",
            },
          },
        ],
        teile: [
          ["beta", "beta1", "beta2"],
          ["delta", "delta1", "delta2"],
        ],
        hilfs: {
          name: "ABC",
          winkel: "beta",
          ein: [
            ["a", "b"],
            ["c", "a"],
          ],
          winkelTri: "beta",
          aus: "b",
          symbole: { a: "b", b: "e", c: "a", alpha: "∠BAC", gamma: "∠BCA" },
        },
      },
    };

    const nichtLoesbar = (msg) =>
      /Unzureichende|Drei Winkel|mindestens 3/.test(msg);

    function triSymbole(tri) {
      const s = {};
      for (const [tk, qk] of Object.entries(tri.map)) s[tk] = SYMQ[qk];
      s.umfang = SYMQ["umfang" + tri.nr];
      s.flaecheninhalt = SYMQ["flaeche" + tri.nr];
      return s;
    }

    /** Phase 1: exakte Zahlen. Liefert { loesungen: [{ V, schritte }], gruende: [{ typ, text }] }. */
    function zerlege(cfg, geg, Tri) {
      for (const k of cfg.innen) {
        if (geg[k] !== undefined && geg[k] >= 180) {
          const e = new Error(
            `Der Winkel ${SYMQ[k]} ist größer als 180°. Das Viereck muss an der Diagonale ${cfg.anderer} geteilt werden – sie geht von der überstumpfen Ecke aus.`,
          );
          e.hinweis = true;
          throw e;
        }
      }
      const gruende = [];
      const loeseTri = (known) => {
        try {
          return {
            sols: Tri.berechne("dreieck", known, {
              rundung: "exakt",
              zwischenergebnis: true,
            }).loesungen,
          };
        } catch (e) {
          return nichtLoesbar(e.message) ? null : { fehler: e.message };
        }
      };
      const start = {
        V: { ...geg },
        schritte: [],
        geloest: [false, false],
        aussenFertig: false,
        score: 0,
      };
      const stack = [start],
        fertig = [];
      let guard = 0;
      const klon = (z, neu, schritt) => ({
        V: { ...z.V, ...neu },
        schritte: [...z.schritte, schritt],
        geloest: [...z.geloest],
        aussenFertig: z.aussenFertig,
        score: z.score,
      });
      const tot = (typ, text) => {
        gruende.push({ typ, text });
        return [];
      };

      function advance(z) {
        const { V } = z;
        const hat = (k) => V[k] !== undefined;
        // 1) Teilwinkel
        for (const [g, p1, p2] of cfg.teile) {
          if (hat(g) && hat(p1) && hat(p2)) {
            if (!passt(V[p1] + V[p2], V[g], g))
              return tot(
                "widerspruch",
                `Die Teilwinkel ${SYMQ[p1]} und ${SYMQ[p2]} ergeben nicht den Winkel ${SYMQ[g]}.`,
              );
            if (!z.geprueft) z.geprueft = {};
            if (!z.geprueft[g]) {
              z.geprueft[g] = true;
              z.score += abw(V[p1] + V[p2], V[g], g);
            }
            continue;
          }
          if (hat(p1) && hat(p2)) {
            return [
              klon(
                z,
                { [g]: V[p1] + V[p2] },
                { typ: "summe", ziel: g, p1, p2 },
              ),
            ];
          }
          for (const [bek, ges] of [
            [p1, p2],
            [p2, p1],
          ]) {
            if (hat(g) && hat(bek) && !hat(ges)) {
              const w = V[g] - V[bek];
              if (!(w > 1e-9 && w < 180))
                return tot(
                  "widerspruch",
                  `Der Teilwinkel ${SYMQ[ges]} = ${SYMQ[g]} − ${SYMQ[bek]} ist nicht möglich.`,
                );
              return [
                klon(
                  z,
                  { [ges]: w },
                  { typ: "diff", ziel: ges, g, bekannt: bek },
                ),
              ];
            }
          }
        }
        // 2) Winkelsumme 360°
        const bekW = WINKEL.filter(hat);
        if (
          bekW.length === 4 &&
          Math.abs(WINKEL.reduce((s, k) => s + V[k], 0) - 360) > TOL_W
        )
          return tot("widerspruch", "Die vier Winkel ergeben nicht 360°.");
        if (bekW.length === 3) {
          const fehlt = WINKEL.find((k) => !hat(k));
          const w = 360 - bekW.reduce((s, k) => s + V[k], 0);
          const grenze = cfg.innen.includes(fehlt) ? 180 : 360;
          if (!(w > 1e-9 && w < grenze))
            return tot(
              "widerspruch",
              `Aus der Winkelsumme 360° ergibt sich für ${SYMQ[fehlt]} kein möglicher Wert.`,
            );
          return [
            klon(
              z,
              { [fehlt]: w },
              { typ: "summe360", ziel: fehlt, andere: bekW },
            ),
          ];
        }
        // 3) Teildreiecke
        for (let i = 0; i < 2; i++) {
          if (z.geloest[i]) continue;
          const tri = cfg.tri[i];
          const alle = {};
          for (const [tk, qk] of Object.entries(tri.map))
            if (hat(qk)) alle[tk] = V[qk];
          if (Object.keys(alle).length < 3) continue;
          let r = null,
            known,
            ein,
            ersterFehler = null;
          for (const tripel of tripelListe(alle)) {
            const k = Object.fromEntries(tripel.map((tk) => [tk, alle[tk]]));
            const res = loeseTri(k);
            if (res === null) continue;
            if (res.fehler) {
              ersterFehler = ersterFehler || res.fehler;
              continue;
            }
            r = res;
            known = k;
            ein = tripel.map((tk) => tri.map[tk]);
            break;
          }
          if (r === null) {
            if (ersterFehler)
              return tot(
                "widerspruch",
                `Teildreieck ${tri.name}: ${ersterFehler}`,
              );
            continue;
          }
          const nachf = [];
          for (const sol of r.sols) {
            const neu = {};
            let ok = true,
              score = 0;
            for (const [tk, qk] of Object.entries(tri.map)) {
              const w = sol.masse[tk];
              if (hat(qk)) {
                if (!passt(V[qk], w, qk)) {
                  ok = false;
                  break;
                }
                score += abw(V[qk], w, qk);
              } else neu[qk] = w;
            }
            if (!ok) continue;
            neu["flaeche" + tri.nr] = sol.flaecheninhalt;
            neu["umfang" + tri.nr] = sol.umfang;
            const n = klon(z, neu, {
              typ: "tri",
              i,
              ein,
              neu: Object.keys(neu).filter((k) => !istW(k) || true),
              ref: {
                masse: { ...sol.masse },
                flaeche: sol.flaecheninhalt,
                umfang: sol.umfang,
              },
            });
            n.geloest[i] = true;
            n.score += score;
            nachf.push(n);
          }
          if (!nachf.length)
            return tot(
              "widerspruch",
              `Die Angaben passen nicht zum Teildreieck ${tri.name}.`,
            );
          return nachf;
        }
        // 4) andere Diagonale über das Hilfsdreieck
        if (z.geloest[0] && z.geloest[1] && !z.aussenFertig) {
          const h = cfg.hilfs;
          const reflex = V[h.winkel] > 180 + 1e-9;
          if (reflex && !hat(h.winkel + "K"))
            return [
              klon(
                z,
                { [h.winkel + "K"]: 360 - V[h.winkel] },
                { typ: "konvex", von: h.winkel, ziel: h.winkel + "K" },
              ),
            ];
          const wk = reflex ? h.winkel + "K" : h.winkel;
          const known = { [h.winkelTri]: V[wk] };
          const ein = [wk];
          for (const [tk, qk] of h.ein) {
            known[tk] = V[qk];
            ein.push(qk);
          }
          const r = loeseTri(known);
          if (r === null)
            return tot(
              "zuwenig",
              "Die andere Diagonale lässt sich nicht berechnen.",
            );
          if (r.fehler)
            return tot("widerspruch", `Hilfsdreieck ${h.name}: ${r.fehler}`);
          const w = r.sols[0].masse[h.aus];
          if (hat(cfg.aussen)) {
            if (!passt(V[cfg.aussen], w, cfg.aussen))
              return tot(
                "widerspruch",
                `Die Diagonale ${SYMQ[cfg.aussen]} passt nicht zu den übrigen Angaben.`,
              );
            const n = klon(z, {}, { typ: "pruef" });
            n.schritte.pop();
            n.aussenFertig = true;
            n.score += abw(V[cfg.aussen], w, cfg.aussen);
            return [n];
          }
          const n = klon(
            z,
            { [cfg.aussen]: w },
            {
              typ: "aussen",
              ein,
              ziel: cfg.aussen,
              ref: { masse: { ...r.sols[0].masse } },
            },
          );
          n.aussenFertig = true;
          return [n];
        }
        return null;
      }

      const vollstaendig = (z) =>
        HAUPT.every((k) => z.V[k] !== undefined) &&
        z.geloest[0] &&
        z.geloest[1] &&
        z.aussenFertig;
      const L = [];
      while (stack.length && guard++ < 500) {
        const z = stack.pop();
        const nachf = advance(z);
        if (nachf === null) {
          if (vollstaendig(z) && schliesst(z.V)) L.push(z);
          else if (!vollstaendig(z))
            gruende.push({
              typ: "zuwenig",
              text: "Die Angaben reichen nicht aus.",
            });
          else
            gruende.push({
              typ: "widerspruch",
              text: "Die Angaben ergeben kein geschlossenes Viereck.",
            });
        } else nachf.forEach((n) => stack.push(n));
      }
      return { loesungen: L.reverse(), gruende };
    }

    // Gegenprobe: Viereck mit allen Seiten und Winkeln nachzeichnen (Innenwinkel, gegen den Uhrzeigersinn)
    function schliesst(V) {
      let x = 0,
        y = 0,
        h = 0;
      const seiten = ["a", "b", "c", "d"],
        winkel = ["beta", "gamma", "delta", "alpha"];
      let umfang = 0;
      for (let i = 0; i < 4; i++) {
        x += V[seiten[i]] * Math.cos(h);
        y += V[seiten[i]] * Math.sin(h);
        umfang += V[seiten[i]];
        h += (180 - V[winkel[i]]) * R;
      }
      const dreh = Math.abs((((h / R) % 360) + 360) % 360);
      return Math.hypot(x, y) <= 0.02 * umfang && (dreh < 1 || dreh > 359);
    }

    /** Phase 2: Lösungsweg mit der gewählten Rundung; Teildreiecke laufen durch den Dreieck-Solver. */
    function baueAllgemein(cfg, L, geg, opt, Tri) {
      const rw = neuerRechenweg(opt);
      const e = opt.einheit;
      const art = (k) => (istW(k) ? "winkel" : "laenge");
      for (const [k, w] of Object.entries(geg))
        rw.gegeben(k, w, { art: art(k), sym: SYMQ[k] });
      const triOpt = {
        rundung: opt.rundung,
        stellen: opt.stellen,
        zwischenstellen: opt.zwischenstellen,
        einheit: { laenge: e.laenge, flaeche: e.flaeche, volumen: e.volumen },
        zwischenergebnis: true,
      };
      const naechste = (loesungen, ref) => {
        let best = loesungen[0],
          bd = Infinity;
        for (const l of loesungen) {
          const d = Object.keys(ref).reduce(
            (s, k) =>
              s +
              Math.abs((l.masse[k] ?? 0) - ref[k]) /
                Math.max(1, Math.abs(ref[k])),
            0,
          );
          if (d < bd) {
            bd = d;
            best = l;
          }
        }
        return best;
      };
      const sektionen = (sek, titel, keys, teil) =>
        sek.map((s) => ({
          titel: `${titel}: ${s.titel}`,
          elemente: s.elemente.map((el) => Base.teilGleichung(el, keys, teil)),
        }));
      const uebergabe = (titel, ein) => {
        const teile = ein
          .map((qk) => {
            const angabe = `${SYMQ[qk]} = ${rw.anzeige(qk)}`;
            return Object.hasOwn(geg, qk)
              ? `<span class="${Base.CSS_GEGEBEN}">${angabe}</span>`
              : angabe;
          })
          .join(", ");
        return {
          titel,
          elemente: [
            { typ: "text", text: `Für dieses Dreieck verwenden wir ${teile}.` },
          ],
        };
      };
      const teildreieckAnsicht = (known, o, res, sol, tks) =>
        Tri.berechne("dreieck", known, { ...o, loesungFuer: tks }).loesungen[
          res.loesungen.indexOf(sol)
        ];

      for (const st of L.schritte) {
        if (st.typ === "summe") {
          rw.def(st.ziel, {
            abschnitt: TITEL_Q(st.ziel),
            art: "winkel",
            sym: SYMQ[st.ziel],
            hilfs: istTeil(st.ziel),
            text: "Der Winkel setzt sich aus den Teilwinkeln der beiden Teildreiecke zusammen.",
            formel: `{${st.p1}} + {${st.p2}}`,
            fn: (v) => v[st.p1] + v[st.p2],
          });
        } else if (st.typ === "diff") {
          rw.def(st.ziel, {
            abschnitt: TITEL_Q(st.ziel),
            art: "winkel",
            sym: SYMQ[st.ziel],
            hilfs: istTeil(st.ziel),
            text: "Der Teilwinkel ist der Gesamtwinkel minus der andere Teilwinkel.",
            formel: `{${st.g}} − {${st.bekannt}}`,
            fn: (v) => v[st.g] - v[st.bekannt],
          });
        } else if (st.typ === "summe360") {
          rw.def(st.ziel, {
            abschnitt: TITEL_Q(st.ziel),
            art: "winkel",
            sym: SYMQ[st.ziel],
            text: "Die Winkelsumme im Viereck beträgt 360°.",
            formel: `360° − ${st.andere.map((k) => `{${k}}`).join(" − ")}`,
            fn: (v) => 360 - st.andere.reduce((s, k) => s + v[k], 0),
          });
        } else if (st.typ === "konvex") {
          rw.def(st.ziel, {
            abschnitt: `Hilfswinkel ${SYMQ[st.ziel]}`,
            art: "winkel",
            sym: SYMQ[st.ziel],
            hilfs: true,
            text: `Der Winkel ${SYMQ[st.von]} ist überstumpf; im Hilfsdreieck gilt der Winkel 360° − ${SYMQ[st.von]}.`,
            formel: `360° − {${st.von}}`,
            fn: (v) => 360 - v[st.von],
          });
        } else if (st.typ === "tri") {
          const tri = cfg.tri[st.i];
          const known = {};
          for (const [tk, qk] of Object.entries(tri.map))
            if (st.ein.includes(qk))
              known[tk] = opt.eingabeFormate[qk] ?? rw.wert(qk);
          const berechneteEingaben = Object.entries(tri.map)
            .filter(
              ([tk, qk]) => Object.hasOwn(known, tk) && !Object.hasOwn(geg, qk),
            )
            .map(([tk]) => tk);
          const o = { ...triOpt, symbole: triSymbole(tri), berechneteEingaben };
          const res = Tri.berechne("dreieck", known, o);
          const ref = { ...st.ref.masse };
          const sol = naechste(res.loesungen, ref);
          const werte = {};
          for (const [tk, qk] of Object.entries(tri.map))
            if (!rw.hat(qk))
              werte[qk] = {
                wert: sol.masse[tk],
                art: art(qk),
                sym: SYMQ[qk],
                hilfs: istTeil(qk),
                ds: rw.zs,
                bezeichnung: istTeil(qk)
                  ? `Teilwinkel im Dreieck ${tri.name}`
                  : undefined,
              };
          werte["flaeche" + tri.nr] = {
            wert: sol.flaecheninhalt,
            art: "flaeche",
            sym: SYMQ["flaeche" + tri.nr],
            hilfs: true,
            ds: rw.zs,
            bezeichnung: `Flächeninhalt des Teildreiecks ${tri.name}`,
          };
          werte["umfang" + tri.nr] = {
            wert: sol.umfang,
            art: "laenge",
            sym: SYMQ["umfang" + tri.nr],
            hilfs: true,
            ds: rw.zs,
            bezeichnung: `Umfang des Teildreiecks ${tri.name}`,
          };
          const titel = `Teildreieck ${tri.name}`;
          const keys = {
            ...tri.map,
            flaecheninhalt: "flaeche" + tri.nr,
            umfang: "umfang" + tri.nr,
          };
          const rueck = Object.fromEntries(
            Object.entries(keys).map(([tk, qk]) => [qk, tk]),
          );
          let gefiltert, letzteZiele;
          const ansicht = (noetig) => {
            if (!noetig) return sol;
            const tks = Object.keys(werte)
              .filter((k) => noetig.has(k))
              .map((k) => rueck[k]);
            const ziele = tks.join(",");
            if (ziele !== letzteZiele) {
              gefiltert = teildreieckAnsicht(known, o, res, sol, tks);
              letzteZiele = ziele;
            }
            return gefiltert;
          };
          rw.block({
            werte,
            deps: st.ein,
            formeln: Object.fromEntries(
              Object.keys(werte)
                .filter((k) => sol.formeln[rueck[k]])
                .map((k) => [
                  k,
                  Base.teilGleichung(sol.formeln[rueck[k]], keys, tri.name),
                ]),
            ),
            sektionen: (noetig) => {
              const einleitung = uebergabe(titel, st.ein);
              einleitung.elemente.unshift({
                typ: "text",
                text: `Die Diagonale ${cfg.name} teilt das Viereck in die Teildreiecke ${cfg.tri.map((t) => t.name).join(" und ")}.`,
              });
              return [
                einleitung,
                ...sektionen(ansicht(noetig).schritte, titel, keys, tri.name),
              ];
            },
            kurzText: Object.fromEntries(
              Object.keys(werte).map((qk) => [
                qk,
                sol.kurzLoesungsweg?.[rueck[qk]] || "–",
              ]),
            ),
            kurzSektionen: (noetig) =>
              sektionen(ansicht(noetig).kurzschritte, titel, keys, tri.name),
            zwischenwerte: (noetig) => {
              const gebraucht = new Set(
                ansicht(noetig)
                  .groessen.filter((g) => g.benoetigt)
                  .map((g) => g.schluessel),
              );
              return Object.keys(werte).filter((k) => gebraucht.has(rueck[k]));
            },
          });
        } else if (st.typ === "aussen") {
          const h = cfg.hilfs;
          const reflex = rw.hat(h.winkel + "K");
          const wk = reflex ? h.winkel + "K" : h.winkel;
          const known = {
            [h.winkelTri]: opt.eingabeFormate[wk] ?? rw.wert(wk),
          };
          for (const [tk, qk] of h.ein)
            known[tk] = opt.eingabeFormate[qk] ?? rw.wert(qk);
          const symbole = {
            ...h.symbole,
            [h.winkelTri]: SYMQ[wk],
            umfang: "u<sub>h</sub>",
            flaecheninhalt: "A<sub>h</sub>",
          };
          const berechneteEingaben = [[h.winkelTri, wk], ...h.ein]
            .filter(([, qk]) => !Object.hasOwn(geg, qk))
            .map(([tk]) => tk);
          const o = { ...triOpt, symbole, berechneteEingaben };
          const res = Tri.berechne("dreieck", known, o);
          const sol = naechste(res.loesungen, st.ref.masse);
          let gefiltert;
          const ansicht = () =>
            (gefiltert ??= teildreieckAnsicht(known, o, res, sol, [h.aus]));
          const titel = `Hilfsdreieck ${h.name} (für ${SYMQ[st.ziel]})`;
          const keys = {
            ...Object.fromEntries(h.ein),
            [h.winkelTri]: wk,
            [h.aus]: st.ziel,
          };
          rw.block({
            formeln: {
              [st.ziel]: Base.teilGleichung(sol.formeln[h.aus], keys, h.name),
            },
            werte: {
              [st.ziel]: {
                wert: sol.masse[h.aus],
                art: "laenge",
                sym: SYMQ[st.ziel],
                ds: rw.zs,
              },
            },
            deps: st.ein,
            sektionen: (noetig) => [
              uebergabe(titel, st.ein),
              ...sektionen(
                (noetig ? ansicht() : sol).schritte,
                titel,
                keys,
                h.name,
              ),
            ],
            kurzText: { [st.ziel]: sol.kurzLoesungsweg?.[h.aus] || "–" },
            kurzSektionen: () =>
              sektionen(ansicht().kurzschritte, titel, keys, h.name),
          });
        }
      }
      rw.def("umfang", {
        abschnitt: "Umfang u",
        art: "laenge",
        ziel: true,
        sym: "u",
        text: "Der Umfang ist die Summe der vier Seiten.",
        formel: "{a} + {b} + {c} + {d}",
        fn: (v) => v.a + v.b + v.c + v.d,
      });
      rw.def("flaecheninhalt", {
        abschnitt: "Flächeninhalt " + (opt.symbole?.flaecheninhalt || "A"),
        art: "flaeche",
        ziel: true,
        sym: opt.symbole?.flaecheninhalt || "A",
        text: `Die beiden Teildreiecke ${cfg.tri.map((t) => t.name).join(" und ")} füllen das Viereck. Addiere ihre Flächeninhalte.`,
        formel: "{flaeche1} + {flaeche2}",
        fn: (v) => v.flaeche1 + v.flaeche2,
      });
      return rw;
    }

    function normDiagonale(d) {
      if (d === undefined) return "auto";
      const t = String(d)
        .replace(/[–\-\s]/g, "")
        .toUpperCase();
      if (t === "AUTO") return "auto";
      if (t === "AC" || t === "E") return "AC";
      if (t === "BD" || t === "F") return "BD";
      throw new Error(
        'Die Option "diagonale" muss "AC", "BD" oder "auto" sein.',
      );
    }

    function berechneAllgemein(masse, opt) {
      const Tri = Base.braucht("MTGTriangleSolver", "./triangle-solver.js");
      const typ = TYPEN.allgemein;
      const geg = normalisiereMasse(masse, {
        bezeichnung: typ.bezeichnung,
        felder: typ.felder,
        labels: LABELS,
        einheit: opt.einheit,
        winkelMax: { alpha: 360, beta: 360, gamma: 360, delta: 360 },
      });
      if (Object.keys(geg).length < 5)
        throw new Error(
          "Für ein allgemeines Viereck sind mindestens 5 voneinander unabhängige Angaben nötig (2·4 − 3).",
        );
      const bekW = WINKEL.filter((k) => geg[k] !== undefined);
      if (
        bekW.length === 4 &&
        Math.abs(bekW.reduce((s, k) => s + geg[k], 0) - 360) > TOL_W
      ) {
        throw new Error(
          `Die Winkelsumme beträgt ${Base.fmtZahl(
            bekW.reduce((s, k) => s + geg[k], 0),
            2,
          )}°, muss aber 360° ergeben.`,
        );
      }
      const modi = opt.diagonale === "auto" ? ["AC", "BD"] : [opt.diagonale];
      const alle = [];
      const gruende = [];
      for (const m of modi) {
        const cfg = ZERL[m];
        try {
          const r = zerlege(cfg, geg, Tri);
          for (const l of r.loesungen) {
            const dup = alle.some((x) =>
              ["a", "b", "c", "d", ...WINKEL].every((k) =>
                passt(x.l.V[k], l.V[k], k),
              ),
            );
            if (!dup) alle.push({ cfg, l });
          }
          r.gruende.forEach((g) => gruende.push({ ...g, modus: cfg.name }));
        } catch (err) {
          gruende.push({
            typ: err.hinweis ? "hinweis" : "widerspruch",
            text: err.message,
            modus: cfg.name,
          });
        }
      }
      if (alle.length > 1) {
        // Nebenlösungen, die die überzähligen Angaben deutlich schlechter treffen, verwerfen
        const best = Math.min(...alle.map((x) => x.l.score));
        for (let i = alle.length - 1; i >= 0; i--)
          if (alle[i].l.score > 3 * best + 0.02) alle.splice(i, 1);
      }
      if (!alle.length) {
        const wid = gruende.find((g) => g.typ === "widerspruch");
        const hin = gruende.find((g) => g.typ === "hinweis");
        const einzeln = opt.diagonale !== "auto";
        if (wid && Object.keys(geg).length > 5)
          throw new Error(
            `Die Angaben widersprechen sich: ${wid.text.replace(/^Die Angaben /, "")}`,
          );
        if (hin)
          throw new Error(
            `${hin.text} Mit dieser Diagonale reichen die Angaben aber nicht aus – jedes Teildreieck braucht drei Werte.`,
          );
        if (wid) {
          throw new Error(
            `Mit diesen Angaben ergibt sich bei Teilung an ${einzeln ? "der Diagonale " + ZERL[opt.diagonale].name : "einer der beiden Diagonalen"} kein gültiges Viereck (${wid.text.replace(/<[^>]+>/g, "")}). Die Diagonale muss im Viereck liegen; versuche ${einzeln ? "die andere Diagonale (" + ZERL[opt.diagonale].anderer + ")" : "andere Angaben"}.`,
          );
        }
        throw new Error(
          einzeln
            ? `Mit der Diagonale ${ZERL[opt.diagonale].name} reichen die Angaben nicht aus (jedes Teildreieck braucht drei Werte). Wähle die andere Diagonale (${ZERL[opt.diagonale].anderer}) oder gib weitere Werte an.`
            : "Mit diesen Angaben lässt sich das Viereck weder an der Diagonale A–C noch an B–D in lösbare Teildreiecke teilen. Gib weitere Werte an (5 unabhängige; jedes Teildreieck braucht drei).",
        );
      }
      if (!opt.mehrdeutigErlaubt && alle.length > 1)
        throw new Error(
          "Die Angaben führen zu mehreren verschiedenen Vierecken. Gib weitere Angaben an oder erlaube mehrere Lösungen.",
        );
      return buildSolutionSet(
        alle.map(({ cfg, l }) =>
          baueAllgemein(cfg, l, geg, opt, Tri).ergebnis({
            figur: FIGUR,
            typ: "allgemein",
            bezeichnung: typ.bezeichnung,
            ziele: ["umfang", "flaecheninhalt"],
            extra: { diagonale: cfg.key, diagonaleBezeichnung: cfg.name },
            hinweise:
              l.score > 0.5
                ? [
                    "Die überzähligen Angaben passen nur näherungsweise zusammen (Rundung oder Messfehler?). Berechnet wurde aus den jeweils bestimmenden Angaben der Teildreiecke.",
                  ]
                : [],
          }),
        ),
      );
    }

    /* ---------------- Einstieg ---------------- */
    function pruefeEingabe(viereck, masse, einheit) {
      const typ = TYPEN[viereck];
      if (!typ)
        throw new Error(
          `Unbekanntes Viereck "${viereck}". Möglich sind: ${Object.keys(TYPEN).join(", ")}.`,
        );
      const v = normalisiereMasse(masse, {
        bezeichnung: typ.bezeichnung,
        felder: typ.felder,
        labels: LABELS,
        einheit,
      });
      validateVariants(v, typ.varianten, typ.bezeichnung);
      return { v };
    }

    function berechneViereck(viereck, masse, optionen = {}) {
      return Base.mitExaktenZeichnungsdaten(
        (opt) => berechneViereckIntern(viereck, masse, opt),
        optionen,
      );
    }

    function berechneViereckIntern(viereck, masse, optionen) {
      const opt = normalizeOptions(optionen, {
        erlaubt: ["alleHoehen", "diagonale", "symbole"],
        standard: { alleHoehen: true },
      });
      opt.eingabeFormate = Base.eingabeFormate(masse);
      if (typeof opt.alleHoehen !== "boolean")
        throw new Error('Die Option "alleHoehen" muss true oder false sein.');
      if (viereck !== "allgemein" && optionen.diagonale !== undefined)
        throw new Error(
          'Die Option "diagonale" gilt nur für das allgemeine Viereck.',
        );
      opt.diagonale = normDiagonale(opt.diagonale);
      if (viereck === "allgemein") return berechneAllgemein(masse, opt);
      const { v } = pruefeEingabe(viereck, masse, opt.einheit);
      const passend = [];
      let falsch = null;
      for (const p of konstruiere(viereck, v)) {
        const k = passtZuGegeben(messe(p), v);
        if (k === null) passend.push(p);
        else falsch = k;
      }
      if (!passend.length)
        throw new Error(
          `Die Angaben widersprechen sich (der Wert ${falsch} passt nicht zur Figur).`,
        );
      if (!opt.mehrdeutigErlaubt && passend.length > 1) {
        throw new Error(
          "Die Angaben führen zu zwei verschiedenen Vierecken. Gib weitere Angaben an oder erlaube mehrere Lösungen.",
        );
      }
      const loesungen = passend.map((p) =>
        baueRechenweg(viereck, p, v, opt).ergebnis({
          figur: FIGUR,
          typ: viereck,
          bezeichnung: TYPEN[viereck].bezeichnung,
          labels: LABELS,
          ziele: ["umfang", "flaecheninhalt"],
        }),
      );
      return buildSolutionSet(loesungen);
    }

    return {
      berechneViereck,
      berechne: berechneViereck,
      schritteZuHtml,
      typen: TYPEN,
      eckenhinweis: ECKENHINWEIS,
    };
  },
);
