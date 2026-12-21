/*!
 * solid-renderer.js – MTG Körper-Renderer (Format: RENDERER-FORMAT.md)
 *
 * Zeichnet das Ergebnis von MTGSolidSolver.berechneKoerper(…) als reine Linienzeichnung:
 *   schraegbild    Kavalierperspektive (Standard 45°, Faktor ½), verdeckte Kanten gestrichelt
 *   netz           ein Netz des Körpers (die Lage hat hier keine Wirkung)
 *   zweitafelbild  Aufriss (oben) und Grundriss (unten) mit Rissachse, beide mit Abstand zur Achse
 *
 * Aufbau: Jeder Körper wird als kleines 3D-Modell beschrieben (x = Breite, y = Tiefe, z = Höhe). Kanten kennen die
 * Normalen ihrer Nachbarflächen; ob eine Kante in einer Ansicht verdeckt ist, folgt allein daraus (sichtbar, wenn
 * mindestens eine Nachbarfläche zum Betrachter zeigt). Kreise werden abgetastet, die Umrisslinien von Zylinder, Kegel,
 * Stümpfen und der Kugel analytisch berechnet. Der Renderer rechnet keine Körpermaße nach.
 *
 *   zeichneKoerper(ziel, ergebnis, optionen)       → Promise<SVGElement>
 *   zeichneKoerperAlsSvg(ergebnis, optionen)       → SVG-String (synchron, Klartext-Beschriftung)
 *   MTGKoerperRenderer.lagen(typ, darstellung)     → [{ wert, bezeichnung }] (leer: keine Auswahl)
 *
 * Zusatzoptionen (neben den gemeinsamen Optionen, siehe RENDERER-FORMAT.md):
 *   darstellung       'schraegbild' (Standard) | 'netz' | 'zweitafelbild'
 *   lage              Lage des Körpers (siehe lagen()); null = erste Lage; beim Netz ohne Wirkung
 *   schraegbild       { winkel: 45, faktor: 0.5, richtung: 'rechts' | 'links', kreise: 'schule' | 'kavalier' }
 *                     kreise 'schule' (Standard): Kreise von Zylinder, Kegel, Stümpfen, Kugel als achsenparallele Ellipsen (Tiefe
 *                     senkrecht bzw. bei liegenden Körpern waagerecht, Seitenlinien durch die äußeren Eckpunkte); 'kavalier': wie die Kanten
 *   verdeckteKanten   true | false (gestrichelte Kanten zeigen)
 *   zweitafelbild     { abstand: 0.2 } (Abstand beider Ansichten zur Rissachse, Anteil der größten Ausdehnung)
 *   hilfslinien       h r R mantellinie seitenkante ha hb flaechendiagonale raumdiagonale (null = wenn gegeben)
 *   standardgeometrie true | false: feste Geometrie, Beschriftungswerte bleiben die übergebenen Maße
 *
 * Voraussetzung: renderer-base.js wurde vorher geladen (für das Prisma auch triangle- und quadrilateral-renderer.js).
 */
(function (wurzel, fabrik) {
  "use strict";
  const Basis =
    wurzel.MTGRendererBase ||
    (typeof require === "function" ? require("./renderer-base.js") : null);
  if (!Basis)
    throw new Error(
      "renderer-base.js muss vor solid-renderer.js geladen werden.",
    );
  const api = fabrik(Basis, wurzel);
  Basis.registriereRenderer(
    wurzel,
    typeof module !== "undefined" ? module : null,
    "MTGKoerperRenderer",
    api,
  );
})(
  typeof globalThis !== "undefined"
    ? globalThis
    : typeof window !== "undefined"
      ? window
      : this,
  function (Basis, wurzel) {
    "use strict";

    const B = Basis.BAUSTEINE;
    const RAD = Math.PI / 180;
    const EPS = 1e-9;

    const TYPEN = {
      wuerfel: "Würfel",
      quader: "Quader",
      pyramide: "Pyramide",
      kegel: "Kreiskegel",
      zylinder: "Kreiszylinder",
      hohlzylinder: "Hohlzylinder",
      kegelstumpf: "Kegelstumpf",
      pyramidenstumpf: "Pyramidenstumpf",
      prisma: "Prisma",
      kugel: "Kugel",
    };
    const PFLICHT = {
      wuerfel: ["a"],
      quader: ["a", "b", "c"],
      pyramide: ["a", "b", "h"],
      kegel: ["r", "h"],
      zylinder: ["r", "h"],
      hohlzylinder: ["r", "R", "h"],
      kegelstumpf: ["r", "R", "h"],
      pyramidenstumpf: ["a1", "b1", "a2", "b2", "h"],
      prisma: ["h"],
      kugel: ["r"],
    };
    const MASSE = [
      "a",
      "b",
      "c",
      "d",
      "r",
      "R",
      "h",
      "mantellinie",
      "seitenkante",
      "ha",
      "hb",
      "a1",
      "b1",
      "a2",
      "b2",
      "flaechendiagonale",
      "raumdiagonale",
      "umfangGrundkreis",
      "umfangGrundkreisAussen",
      "umfangGrundkreisInnen",
      "sektorwinkelGrad",
      "hG",
    ];
    const HILFSLINIEN = [
      "h",
      "r",
      "R",
      "mantellinie",
      "seitenkante",
      "ha",
      "hb",
      "flaechendiagonale",
      "raumdiagonale",
      "diagonalen",
    ];
    // Hilfslinien ohne Maß im Ergebnis: werden nur gezeichnet (nie beschriftet) und nur auf Wunsch
    const OHNE_MASS = ["diagonalen"];

    // ---------------------------------------------------------------- Lagen
    const QUADER_LAGEN = [
      ["ac-b", "Grundfläche a × b, Höhe c"],
      ["bc-a", "Grundfläche b × a, Höhe c"],
      ["ab-c", "Grundfläche a × c, Höhe b"],
      ["ca-b", "Grundfläche c × b, Höhe a"],
      ["cb-a", "Grundfläche c × a, Höhe b"],
      ["ba-c", "Grundfläche b × c, Höhe a"],
    ];
    function lagen(typ, darstellung) {
      const d = darstellung || "schraegbild";
      if (!TYPEN[typ]) throw new Error(`Unbekannter Körper „${typ}“.`);
      if (d === "netz" || typ === "wuerfel" || typ === "kugel") return [];
      if (typ === "quader") {
        const nur =
          d === "zweitafelbild"
            ? ["ac-b", "ab-c", "ba-c"]
            : QUADER_LAGEN.map((x) => x[0]);
        return QUADER_LAGEN.filter((x) => nur.includes(x[0])).map(
          ([wert, bezeichnung]) => ({
            wert,
            bezeichnung:
              d === "zweitafelbild"
                ? bezeichnung
                : `vorne ${wert[0]} × ${wert[1]} (breit × hoch), Tiefe ${wert[3]}`,
          }),
        );
      }
      if (typ === "pyramide" || typ === "pyramidenstumpf") {
        return [
          { wert: "a-vorn", bezeichnung: "a in der Breite, b in der Tiefe" },
          { wert: "b-vorn", bezeichnung: "b in der Breite, a in der Tiefe" },
        ];
      }
      if (typ === "prisma")
        return [
          { wert: "stehend", bezeichnung: "stehend (Grundfläche unten)" },
          { wert: "liegend", bezeichnung: "liegend (Grundfläche vorne)" },
        ];
      return [
        { wert: "stehend", bezeichnung: "stehend (Achse senkrecht)" },
        { wert: "liegend", bezeichnung: "liegend (Achse waagerecht)" },
        {
          wert: "liegend-vorn",
          bezeichnung: "liegend, Kreis vorne (Achse nach hinten)",
        },
      ];
    }

    // ---------------------------------------------------------------- Vektoren
    const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
    const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    const mul = (p, s) => [p[0] * s, p[1] * s, p[2] * s];
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const len = (p) => Math.hypot(p[0], p[1], p[2]);
    const unit = (p) => {
      const l = len(p) || 1;
      return [p[0] / l, p[1] / l, p[2] / l];
    };
    const mittel = (arr) =>
      mul(
        arr.reduce((s, p) => add(s, p), [0, 0, 0]),
        1 / arr.length,
      );
    function newell(pts) {
      const n = [0, 0, 0];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const q = pts[(i + 1) % pts.length];
        n[0] += (p[1] - q[1]) * (p[2] + q[2]);
        n[1] += (p[2] - q[2]) * (p[0] + q[0]);
        n[2] += (p[0] - q[0]) * (p[1] + q[1]);
      }
      return unit(n);
    }
    const mat = (M, p) => [dot(M[0], p), dot(M[1], p), dot(M[2], p)];
    const LAGE_MATRIX = {
      stehend: [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
      liegend: [
        [0, 0, 1],
        [0, 1, 0],
        [-1, 0, 0],
      ], // Achse nach rechts
      "liegend-vorn": [
        [1, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
      ], // Achse nach hinten, Grundfläche/Kreis vorne
    };

    // ---------------------------------------------------------------- Modelle
    function polyeder(P, F) {
      const c = mittel(Object.values(P));
      const kanten = new Map();
      for (const f of F) {
        const pts = f.map((n) => P[n]);
        let n = newell(pts);
        if (dot(n, sub(mittel(pts), c)) < 0) n = mul(n, -1);
        for (let i = 0; i < f.length; i++) {
          const a = f[i];
          const b = f[(i + 1) % f.length];
          const key = [a, b].sort().join("|");
          const e = kanten.get(key) || { a: P[a], b: P[b], ns: [] };
          e.ns.push(n);
          kanten.set(key, e);
        }
      }
      return [...kanten.values()];
    }

    function modellQuader(m, typ, lage) {
      const wuerfel = typ === "wuerfel";
      const d = wuerfel ? { a: m.a } : { a: m.a, b: m.b, c: m.c };
      const l = wuerfel ? "aa-a" : lage || "ac-b";
      const [kx, kz, ky] = [l[0], l[1], l[3]];
      const dx = d[kx];
      const dy = d[ky];
      const dz = d[kz];
      const P = {
        A: [0, 0, 0],
        B: [dx, 0, 0],
        C: [dx, dy, 0],
        D: [0, dy, 0],
        E: [0, 0, dz],
        F: [dx, 0, dz],
        G: [dx, dy, dz],
        H: [0, dy, dz],
      };
      return {
        pts: P,
        kanten: polyeder(P, [
          ["A", "B", "C", "D"],
          ["E", "F", "G", "H"],
          ["A", "B", "F", "E"],
          ["D", "C", "G", "H"],
          ["A", "D", "H", "E"],
          ["B", "C", "G", "F"],
        ]),
        seiten: [
          { key: kx, a: P.A, b: P.B },
          { key: ky, a: P.B, b: P.C },
          { key: kz, a: P.A, b: P.E },
        ],
        hilfs: {
          flaechendiagonale: { a: P.A, b: P.C },
          raumdiagonale: { a: P.A, b: P.G },
        },
      };
    }

    function modellPyramide(m, lage) {
      const aVorn = lage !== "b-vorn";
      const dx = aVorn ? m.a : m.b;
      const dy = aVorn ? m.b : m.a;
      const P = {
        A: [0, 0, 0],
        B: [dx, 0, 0],
        C: [dx, dy, 0],
        D: [0, dy, 0],
        S: [dx / 2, dy / 2, m.h],
      };
      const ueberX = [dx / 2, 0, 0]; // Mitte der vorderen Grundkante (Länge dx)
      const ueberY = [dx, dy / 2, 0]; // Mitte der rechten Grundkante (Länge dy)
      return {
        pts: P,
        kanten: polyeder(P, [
          ["A", "B", "C", "D"],
          ["A", "B", "S"],
          ["B", "C", "S"],
          ["C", "D", "S"],
          ["D", "A", "S"],
        ]),
        seiten: [
          { key: aVorn ? "a" : "b", a: P.A, b: P.B },
          { key: aVorn ? "b" : "a", a: P.B, b: P.C },
        ],
        hilfs: {
          h: { a: P.S, b: [dx / 2, dy / 2, 0] },
          seitenkante: { a: P.S, b: P.B },
          diagonalen: { a: P.A, b: P.C, plus: [{ a: P.B, b: P.D }] },
          [aVorn ? "ha" : "hb"]: { a: P.S, b: ueberX },
          [aVorn ? "hb" : "ha"]: { a: P.S, b: ueberY },
        },
      };
    }

    function modellPyramidenstumpf(m, lage) {
      const aVorn = lage !== "b-vorn";
      const [x1, y1, x2, y2] = aVorn
        ? [m.a1, m.b1, m.a2, m.b2]
        : [m.b1, m.a1, m.b2, m.a2];
      const ox = (x1 - x2) / 2;
      const oy = (y1 - y2) / 2;
      const P = {
        A: [0, 0, 0],
        B: [x1, 0, 0],
        C: [x1, y1, 0],
        D: [0, y1, 0],
        E: [ox, oy, m.h],
        F: [ox + x2, oy, m.h],
        G: [ox + x2, oy + y2, m.h],
        H: [ox, oy + y2, m.h],
      };
      const sx = aVorn ? ["a1", "b1", "a2", "b2"] : ["b1", "a1", "b2", "a2"];
      return {
        pts: P,
        kanten: polyeder(P, [
          ["A", "B", "C", "D"],
          ["E", "F", "G", "H"],
          ["A", "B", "F", "E"],
          ["B", "C", "G", "F"],
          ["C", "D", "H", "G"],
          ["D", "A", "E", "H"],
        ]),
        seiten: [
          { key: sx[0], a: P.A, b: P.B },
          { key: sx[1], a: P.B, b: P.C },
          { key: sx[2], a: P.E, b: P.F },
          { key: sx[3], a: P.F, b: P.G },
        ],
        hilfs: {
          h: { a: [ox + x2 / 2, oy + y2 / 2, m.h], b: [x1 / 2, y1 / 2, 0] },
          seitenkante: { a: P.F, b: P.B },
          diagonalen: { a: P.A, b: P.C, plus: [{ a: P.B, b: P.D }] },
          [aVorn ? "ha" : "hb"]: {
            a: [ox + x2 / 2, oy, m.h],
            b: [x1 / 2, 0, 0],
          },
          [aVorn ? "hb" : "ha"]: {
            a: [ox + x2, oy + y2 / 2, m.h],
            b: [x1, y1 / 2, 0],
          },
        },
      };
    }

    // Eckpunkte der Grundfläche (y nach oben). Eigene Berechnung wie in triangle-/quadrilateral-renderer.js, damit das Prisma
    // auch ohne diese Dateien (und unabhängig von ihrer Version) gezeichnet wird.
    function grundflaechePunkte(m) {
      const viereck = typeof m.d === "number";
      let P2;
      if (viereck) {
        P2 = [
          [0, 0],
          [m.a, 0],
          [m.a - m.b * Math.cos(m.beta * RAD), m.b * Math.sin(m.beta * RAD)],
          [m.d * Math.cos(m.alpha * RAD), m.d * Math.sin(m.alpha * RAD)],
        ];
      } else {
        const x = (m.b * m.b + m.c * m.c - m.a * m.a) / (2 * m.c);
        P2 = [
          [0, 0],
          [m.c, 0],
          [x, Math.sqrt(Math.max(m.b * m.b - x * x, 1e-6 * m.c * m.c))],
        ];
      }
      if (P2.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1])))
        throw B.fehler("Die Maße der Grundfläche ergeben keine gültige Figur.");
      return {
        P2,
        schluessel: viereck ? ["a", "b", "c", "d"] : ["c", "a", "b"],
      };
    }

    function modellPrisma(m, lage) {
      const { P2, schluessel } = grundflaechePunkte(m);
      const n = P2.length;
      const T = LAGE_MATRIX[lage === "liegend" ? "liegend-vorn" : "stehend"];
      const welt = (p, z) => mat(T, [p[0], p[1], z]);
      const namen = "ABCDEFGH".split("");
      const P = {};
      P2.forEach((p, i) => {
        P[namen[i]] = welt(p, 0);
        P[namen[n + i]] = welt(p, m.h);
      });
      const unten = namen.slice(0, n);
      const oben = namen.slice(n, 2 * n);
      const F = [unten, oben];
      for (let i = 0; i < n; i++)
        F.push([unten[i], unten[(i + 1) % n], oben[(i + 1) % n], oben[i]]);
      const seiten = P2.map((_, i) => ({
        key: schluessel[i],
        a: P[unten[i]],
        b: P[unten[(i + 1) % n]],
      }));
      seiten.push({ key: "h", a: P[unten[0]], b: P[oben[0]] });
      return { pts: P, kanten: polyeder(P, F), seiten, hilfs: {} };
    }

    // Drehfläche: Achse a (Einheitsvektor von der Grundfläche zur Spitze), Radius R0 unten, R1 oben (0 = Spitze)
    function drehflaeche(c0, a, u, w, R0, R1, h, innen, schule) {
      const er = (t) => add(mul(u, Math.cos(t)), mul(w, Math.sin(t)));
      const lat = innen
        ? (t) => mul(er(t), -1)
        : (t) => unit(add(mul(er(t), h), mul(a, R0 - R1)));
      return {
        c0,
        a,
        u,
        w,
        R0,
        R1,
        h,
        innen: !!innen,
        er,
        lat,
        schule: !!schule,
      };
    }

    function modellDreh(m, typ, lage, schule) {
      const T = LAGE_MATRIX[lage || "stehend"] || LAGE_MATRIX.stehend;
      const a = unit(mat(T, [0, 0, 1]));
      const u = unit(mat(T, [1, 0, 0]));
      const w = unit(mat(T, [0, 1, 0]));
      const h = m.h;
      const c0 = [0, 0, 0];
      const c1 = mul(a, h);
      const kurven = [];
      const pts = {};
      const hilfs = {};
      const punktAuf = (c, r, t) =>
        add(c, mul(add(mul(u, Math.cos(t)), mul(w, Math.sin(t))), r));
      const R = {
        zylinder: [m.r, m.r],
        hohlzylinder: [m.R, m.R],
        kegel: [m.r, 0],
        kegelstumpf: [m.R, m.r],
      }[typ];
      const aussen = drehflaeche(c0, a, u, w, R[0], R[1], h, false, schule);
      const flaechen = [aussen];
      kurven.push({ c: c0, r: R[0], u, w, kap: mul(a, -1), lat: aussen.lat });
      if (R[1] > 0)
        kurven.push({ c: c1, r: R[1], u, w, kap: a, lat: aussen.lat });
      if (typ === "hohlzylinder") {
        const innen = drehflaeche(c0, a, u, w, m.r, m.r, h, true, schule);
        flaechen.push(innen);
        kurven.push({ c: c1, r: m.r, u, w, kap: a, lat: innen.lat });
        kurven.push({
          c: c0,
          r: m.r,
          u,
          w,
          kap: mul(a, -1),
          lat: innen.lat,
          offen: { c: c1, a, r: m.r },
        });
      }
      hilfs.h = { a: c1, b: c0 };
      if (typ === "kegel") {
        pts.M = c0;
        pts.S = c1;
        hilfs.r = { a: c0, b: punktAuf(c0, m.r, 0) };
        hilfs.mantellinie = { a: c1, b: punktAuf(c0, m.r, 0) };
      } else {
        pts.M1 = c0;
        pts.M2 = c1;
        if (typ === "kegelstumpf") {
          hilfs.R = { a: c0, b: punktAuf(c0, m.R, 0) };
          hilfs.r = { a: c1, b: punktAuf(c1, m.r, 0) };
          hilfs.mantellinie = {
            a: punktAuf(c1, m.r, 0),
            b: punktAuf(c0, m.R, 0),
          };
        } else if (typ === "hohlzylinder") {
          hilfs.R = { a: c1, b: punktAuf(c1, m.R, 0) };
          hilfs.r = { a: c1, b: punktAuf(c1, m.r, Math.PI) };
        } else {
          hilfs.r = { a: c1, b: punktAuf(c1, m.r, 0) };
        }
      }
      return {
        pts,
        kanten: [],
        seiten: [],
        hilfs,
        drehflaechen: flaechen,
        kurven,
      };
    }

    function modellKugel(m, schule) {
      const c = [0, 0, 0];
      return {
        pts: { M: c },
        kanten: [],
        seiten: [],
        hilfs: { r: { a: c, b: [m.r, 0, 0] } },
        kugel: { c, r: m.r, schule: !!schule },
        kurven: [],
      };
    }

    function baueModell(typ, m, lage, schule) {
      if (typ === "wuerfel" || typ === "quader")
        return modellQuader(m, typ, lage);
      if (typ === "pyramide") return modellPyramide(m, lage);
      if (typ === "pyramidenstumpf") return modellPyramidenstumpf(m, lage);
      if (typ === "prisma") return modellPrisma(m, lage);
      if (typ === "kugel") return modellKugel(m, schule);
      return modellDreh(m, typ, lage, schule);
    }

    // ---------------------------------------------------------------- Ansichten
    const N = 96;
    function ansichtSchraeg(o, winkel) {
      const s = o.schraegbild;
      const wg = winkel === undefined ? s.winkel : winkel;
      const vorz = s.richtung === "links" ? -1 : 1;
      const w = wg * RAD;
      return {
        proj: (p) =>
          B.kavalier(p, { winkel: wg, faktor: s.faktor, richtung: s.richtung }),
        w: [vorz * s.faktor * Math.cos(w), -1, s.faktor * Math.sin(w)], // Richtung zum Betrachter
      };
    }
    const ANSICHT_AUFRISS = { proj: (p) => [p[0], p[2]], w: [0, -1, 0] };
    const ANSICHT_GRUNDRISS = { proj: (p) => [p[0], p[1]], w: [0, 0, 1] };
    const sichtbar = (ns, w) => ns.some((n) => n && dot(n, w) > EPS);

    // Abgetastete Kurve in zusammenhängende sichtbare/verdeckte Teilstücke zerlegen (Randpunkte gehören beiden an)
    function laeufe(samp) {
      const out = [];
      let akt = { pts: [samp[0].p], vis: samp[0].v };
      for (let i = 1; i < samp.length; i++) {
        if (samp[i].v === akt.vis) akt.pts.push(samp[i].p);
        else {
          akt.pts.push(samp[i].p);
          out.push(akt);
          akt = { pts: [samp[i].p], vis: samp[i].v };
        }
      }
      out.push(akt);
      // Geschlossene Kurve: Anfang und Ende gehören zusammen, wenn sie gleich sichtbar sind (kein Strichmuster-Bruch)
      if (out.length > 1 && out[0].vis === out[out.length - 1].vis) {
        const letzte = out.pop();
        out[0].pts = letzte.pts.concat(out[0].pts.slice(1));
      }
      return out;
    }

    // Alle Linien einer Ansicht in der Ebene (mathematisch, y nach oben): { pts: [[x, y], …], vis }
    function linienDerAnsicht(modell, ans) {
      const L = [];
      const pr = ans.proj;
      for (const e of modell.kanten)
        L.push({ pts: [pr(e.a), pr(e.b)], vis: sichtbar(e.ns, ans.w) });
      for (const kv of modell.kurven || []) {
        const samp = [];
        for (let i = 0; i <= N; i++) {
          const t = (2 * Math.PI * i) / N;
          const p = add(
            kv.c,
            mul(add(mul(kv.u, Math.cos(t)), mul(kv.w, Math.sin(t))), kv.r),
          );
          let v = sichtbar([kv.kap, kv.lat(t)], ans.w);
          if (v && kv.offen) {
            // Innenkreis unten: nur sichtbar, wenn die Sichtlinie durch die obere Öffnung geht
            const aw = dot(kv.offen.a, ans.w);
            if (aw <= EPS) v = false;
            else {
              const q = add(
                p,
                mul(ans.w, dot(kv.offen.a, sub(kv.offen.c, p)) / aw),
              );
              const rad = sub(q, kv.offen.c);
              v =
                len(sub(rad, mul(kv.offen.a, dot(rad, kv.offen.a)))) <
                kv.offen.r - 1e-9;
            }
          }
          samp.push({ p: pr(p), v });
        }
        laeufe(samp).forEach((l) => L.push(l));
      }
      for (const fl of modell.drehflaechen || []) {
        // Umrisslinien: Mantellinien mit n(θ) · w = 0, also A·cos θ + B·sin θ = C
        const f = fl.innen ? 1 : fl.h;
        const A = f * dot(fl.u, ans.w);
        const Bq = f * dot(fl.w, ans.w);
        const C = fl.innen ? 0 : -(fl.R0 - fl.R1) * dot(fl.a, ans.w);
        const r = Math.hypot(A, Bq);
        if (r < 1e-9 || Math.abs(C) > r - 1e-9) continue;
        const t0 = Math.atan2(Bq, A);
        const d = Math.acos(C / r);
        for (const t of [t0 + d, t0 - d]) {
          const unten = add(fl.c0, mul(fl.er(t), fl.R0));
          const oben = add(add(fl.c0, mul(fl.a, fl.h)), mul(fl.er(t), fl.R1));
          L.push({
            pts: [pr(unten), pr(oben)],
            vis: !fl.innen,
            sil: !fl.innen,
          });
        }
      }
      if (modell.kugel) {
        const { c, r } = modell.kugel;
        const e1 = unit(
          Math.abs(ans.w[2]) < 0.9
            ? [-ans.w[1], ans.w[0], 0]
            : [0, -ans.w[2], ans.w[1]],
        );
        const e2 = unit([
          ans.w[1] * e1[2] - ans.w[2] * e1[1],
          ans.w[2] * e1[0] - ans.w[0] * e1[2],
          ans.w[0] * e1[1] - ans.w[1] * e1[0],
        ]);
        if (modell.kugel.schule) {
          // Schulansicht: Umriss ist ein Kreis, der Äquator eine achsenparallele Ellipse (vordere Hälfte durchgezogen)
          const m0 = pr(c);
          const k0 = [];
          for (let i = 0; i <= N; i++) {
            const t = (2 * Math.PI * i) / N;
            k0.push({
              p: [m0[0] + r * Math.cos(t), m0[1] + r * Math.sin(t)],
              v: true,
            });
          }
          laeufe(k0).forEach((l) => L.push(l));
          const ae = [];
          for (let i = 0; i <= N; i++) {
            const t = (2 * Math.PI * i) / N;
            const er = [Math.cos(t), Math.sin(t), 0];
            ae.push({ p: pr(add(c, mul(er, r))), v: dot(er, ans.w) > EPS });
          }
          laeufe(ae).forEach((l) => L.push(l));
          return L;
        }
        const kontur = [];
        const aequ = [];
        for (let i = 0; i <= N; i++) {
          const t = (2 * Math.PI * i) / N;
          kontur.push({
            p: pr(
              add(c, mul(add(mul(e1, Math.cos(t)), mul(e2, Math.sin(t))), r)),
            ),
            v: true,
          });
          const er = [Math.cos(t), Math.sin(t), 0];
          aequ.push({ p: pr(add(c, mul(er, r))), v: dot(er, ans.w) > EPS });
        }
        laeufe(kontur).forEach((l) => L.push(l));
        laeufe(aequ).forEach((l) => L.push(l));
      }
      return L;
    }

    // Hilfslinien: gewählte Linien in 3D mit Schlüssel (null = nur, wenn das Maß gegeben ist)
    function gewaehlteHilfslinien(modell, k) {
      const res = [];
      for (const key of HILFSLINIEN) {
        const h = modell.hilfs[key];
        const ohne = OHNE_MASS.includes(key);
        if (!h || (!ohne && !k.hatMass(key))) continue;
        const flag = k.o.hilfslinien[key];
        if (flag === true || (flag === null && !ohne && k.istGegeben(key)))
          res.push({ key, a: h.a, b: h.b, plus: h.plus || [], ohne });
      }
      return res;
    }

    function ausdehnung(modell) {
      const P = [...Object.values(modell.pts)];
      for (const e of modell.kanten) P.push(e.a, e.b);
      for (const kv of modell.kurven || []) {
        for (let i = 0; i < 24; i++) {
          const t = (2 * Math.PI * i) / 24;
          P.push(
            add(
              kv.c,
              mul(add(mul(kv.u, Math.cos(t)), mul(kv.w, Math.sin(t))), kv.r),
            ),
          );
        }
      }
      if (modell.kugel)
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const v = [0, 0, 0];
            v[i] = s * modell.kugel.r;
            P.push(add(modell.kugel.c, v));
          }
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (const p of P)
        for (let i = 0; i < 3; i++) {
          lo[i] = Math.min(lo[i], p[i]);
          hi[i] = Math.max(hi[i], p[i]);
        }
      return { lo, hi };
    }

    // ---------------------------------------------------------------- Szene (Punkte, Linien, Beschriftungen)
    function neueSzene() {
      const P = [];
      const linien = [];
      const texte = [];
      const reg = (p) => {
        P.push([p[0], p[1]]);
        return P.length - 1;
      };
      return {
        P,
        linien,
        texte,
        markierungen: [],
        markiere(pts, loch) {
          this.markierungen.push({
            aussen: pts.map(reg),
            innen: loch?.map(reg),
          });
        },
        linie(pts, vis, stil, gruppe) {
          linien.push({
            idx: pts.map(reg),
            vis,
            stil: stil || "kante",
            gruppe: gruppe || 0,
          });
        },
        punkt: reg,
        ecke(name, p, gruppe) {
          texte.push({ art: "ecke", name, i: reg(p), gruppe });
        },
        seite(key, a, b, gruppe, meide) {
          texte.push({
            art: "seite",
            key,
            ia: reg(a),
            ib: reg(b),
            gruppe,
            meide: meide || 0,
          });
        },
        text(inhalt, p, gruppe) {
          texte.push({ art: "text", inhalt, i: reg(p), gruppe });
        },
      };
    }

    function zeichneSzene(k, sz) {
      const o = k.o;
      const S = B.abbildung(sz.P, o.ansicht);
      const out = [];
      const sw = k.SW;
      const stile = {
        kante: `fill:none;stroke:var(--mtg-r-linie);stroke-width:${B.zahl2(sw)};stroke-linejoin:round;stroke-linecap:round`,
        verdeckt: `fill:none;stroke:var(--mtg-r-linie);stroke-width:${B.zahl2(sw * 0.75)};stroke-dasharray:5 3`,
        hilfs: `fill:none;stroke:var(--mtg-r-hilfslinie);stroke-width:${B.zahl2(sw * 0.8)};stroke-dasharray:1.5 3;stroke-linecap:round`,
        achse: `fill:none;stroke:var(--mtg-r-linie);stroke-width:${B.zahl2(sw * 0.7)}`,
      };
      const linie = (l) =>
        `<polyline points="${l.idx.map((i) => `${B.koord(S[i][0])},${B.koord(S[i][1])}`).join(" ")}" style="${stile[l.vis ? l.stil : "verdeckt"]}"/>`;
      for (const { aussen, innen } of sz.markierungen) {
        out.push(
          B.fokusPolygon(
            aussen.map((i) => S[i]),
            innen?.map((i) => S[i]),
          ),
        );
      }
      // Verdecktes zuerst, damit sichtbare Linien darüber liegen
      if (o.verdeckteKanten)
        for (const l of sz.linien) if (!l.vis) out.push(linie(l));
      for (const l of sz.linien)
        if (l.vis && l.stil !== "hilfs") out.push(linie(l));
      for (const l of sz.linien)
        if (l.vis && l.stil === "hilfs") out.push(linie(l));

      // Schwerpunkt je Ansicht in Bildschirmkoordinaten, damit Beschriftungen nach außen gesetzt werden
      const schwer = {};
      for (const l of sz.linien) {
        if (l.stil === "achse") continue;
        const s = (schwer[l.gruppe] = schwer[l.gruppe] || { x: 0, y: 0, n: 0 });
        for (const i of l.idx) {
          s.x += S[i][0];
          s.y += S[i][1];
          s.n++;
        }
      }
      const sch = (g) =>
        schwer[g] && schwer[g].n
          ? [schwer[g].x / schwer[g].n, schwer[g].y / schwer[g].n]
          : [o.ansicht.breite / 2, o.ansicht.hoehe / 2];
      const abstand = k.FS * 0.5 + o.stil.seitenabstand; // seitenabstand 0: Beschriftung berührt die Linie fast

      if (o.zeige.ecken) {
        // Punkte, die in der Ansicht zusammenfallen, bekommen ein gemeinsames Etikett (A′=E′)
        const gr = new Map();
        for (const t of sz.texte) {
          if (t.art !== "ecke") continue;
          const p = S[t.i];
          const key = `${t.gruppe}|${Math.round(p[0] * 2)}|${Math.round(p[1] * 2)}`;
          const e = gr.get(key) || { p, namen: [], gruppe: t.gruppe };
          e.namen.push(t.name);
          gr.set(key, e);
        }
        for (const e of gr.values()) {
          const c = sch(e.gruppe);
          let dx = e.p[0] - c[0];
          let dy = e.p[1] - c[1];
          const l = Math.hypot(dx, dy) || 1;
          dx /= l;
          dy /= l;
          k.freitext(
            e.namen.join("="),
            e.p[0] + dx * k.FS * 0.85,
            e.p[1] + dy * k.FS * 0.85,
            k.FS,
            600,
          );
        }
      }
      for (const t of sz.texte) {
        if (t.art === "text") {
          const p = S[t.i];
          k.freitext(t.inhalt, p[0], p[1], k.FS * 0.85);
        } else if (t.art === "seite") {
          const a = S[t.ia];
          const b = S[t.ib];
          const mx = (a[0] + b[0]) / 2;
          const my = (a[1] + b[1]) / 2;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const dx = (b[0] - a[0]) / l;
          const dy = (b[1] - a[1]) / l;
          let nx = -dy;
          let ny = dx;
          const c = sch(t.gruppe);
          let sgn = (mx - c[0]) * nx + (my - c[1]) * ny;
          if (Math.abs(sgn) < 2) sgn = nx >= 0 ? 1 : -1; // Linien durch die Mitte: zur Seite ausweichen
          if (sgn < 0) {
            nx = -nx;
            ny = -ny;
          }
          if (t.meide && ny * t.meide > 0.5) {
            nx = -nx;
            ny = -ny;
          } // nicht zur Rissachse hin beschriften
          const waag = o.seitenbeschriftung === "waagerecht";
          let rot = 0;
          if (!waag) {
            rot = Math.atan2(dy, dx) / RAD;
            if (rot > 90) rot -= 180;
            if (rot <= -90) rot += 180;
          }
          const extra =
            waag && o.linienbeschriftung[t.key]?.position == null
              ? Math.abs(nx) * k.klarLaenge(t.key) * k.FS * 0.28
              : 0;
          const p = k.linienparameter(t.key, 0.5, abstand + extra);
          const versatz = o.spiegeln[t.key] ? -p.abstand : p.abstand;
          k.label(
            t.key,
            a[0] + (b[0] - a[0]) * p.t + nx * versatz,
            a[1] + (b[1] - a[1]) * p.t + ny * versatz,
            rot,
          );
        }
      }
      return out.join("");
    }

    // ---------------------------------------------------------------- Schrägbild und Zweitafelbild
    // Die Markierung nutzt dieselbe Projektion wie Kanten und Hilfslinien.
    function markiereAnsicht(sz, k, modell, eben, ls, av) {
      const ziel = k.o.aktiveFlaeche;
      if (!ziel) return;
      const alles = ziel === "oberflaecheninhalt";
      const P = modell.pts;
      if (modell.kugel) {
        if (alles || ziel === "grosskreisFlaeche")
          sz.markiere(ls[0].pts.map(av.versch || ((p) => p)));
        return;
      }
      if (modell.kurven) {
        const kreis = (kv) =>
          Array.from({ length: N }, (_, i) => {
            const t = (2 * Math.PI * i) / N;
            return eben(
              add(
                kv.c,
                mul(add(mul(kv.u, Math.cos(t)), mul(kv.w, Math.sin(t))), kv.r),
              ),
            );
          });
        const [unten, oben, , innen] = modell.kurven;
        if (
          ["grundflaeche", "grundflaecheUnten", "grundflaecheAussen"].includes(
            ziel,
          )
        )
          sz.markiere(kreis(unten));
        if (ziel === "grundflaecheOben" && oben) sz.markiere(kreis(oben));
        if (ziel === "grundflaecheInnen" && innen) sz.markiere(kreis(innen));
        if (ziel === "ringflaeche" && innen)
          sz.markiere(kreis(unten), kreis(innen));
        if (alles || ziel.startsWith("mantelflaeche")) {
          for (const fl of modell.drehflaechen) {
            if (
              ziel === (fl.innen ? "mantelflaecheAussen" : "mantelflaecheInnen")
            )
              continue;
            // Nur die zugewandte Mantelhälfte füllen. Sonst heben sich Vorder-
            // und Rückseite in der Projektion bei gerader Sicht gegenseitig auf.
            const mitte =
              Math.atan2(dot(fl.w, av.ans.w), dot(fl.u, av.ans.w)) +
              (fl.innen ? Math.PI : 0);
            const tangente =
              fl.h * Math.hypot(dot(fl.w, av.ans.w), dot(fl.u, av.ans.w));
            const grenze = fl.innen ? 0 : (fl.R1 - fl.R0) * dot(fl.a, av.ans.w);
            if (grenze >= tangente) continue;
            const halb =
              grenze <= -tangente ? Math.PI : Math.acos(grenze / tangente);
            const rand = Array.from({ length: N + 1 }, (_, i) =>
              fl.er(mitte + ((2 * i) / N - 1) * halb),
            );
            const c1 = add(fl.c0, mul(fl.a, fl.h));
            sz.markiere([
              ...rand.map((v) => eben(add(fl.c0, mul(v, fl.R0)))),
              ...rand.reverse().map((v) => eben(add(c1, mul(v, fl.R1)))),
            ]);
          }
          if (alles && oben)
            sz.markiere(kreis(oben), innen && kreis(modell.kurven[2]));
        }
        return;
      }
      let unten = "ABCD",
        oben = "EFGH";
      if (k.typ === "pyramide") oben = "SSSS";
      if (k.typ === "prisma" && !P.G) {
        unten = "ABC";
        oben = "DEF";
      }
      if (k.typ === "quader") {
        // Die Kante c kann je nach Lage in jede der drei Achsen zeigen.
        const achse = modell.seiten.findIndex((s) => s.key === "c");
        if (achse === 0) {
          unten = "ADHE";
          oben = "BCGF";
        }
        if (achse === 1) {
          unten = "ABFE";
          oben = "DCGH";
        }
      }
      const markieren = (namen) =>
        sz.markiere([...namen].map((n) => eben(P[n])));
      if (/^(ABC|ACD|ABD|BCD)$/.test(ziel) && unten.length === 4)
        markieren(ziel);
      if (alles || ["grundflaeche", "grundflaecheUnten"].includes(ziel))
        markieren(unten);
      if ((alles || ziel === "grundflaecheOben") && !P.S) markieren(oben);
      for (let i = 0; i < unten.length; i++) {
        const j = (i + 1) % unten.length;
        const nr =
          (P.S ? 1 : 3) + (modell.seiten[i % 2].key.startsWith("b") ? 1 : 0);
        if (
          alles ||
          ziel === "mantelflaeche" ||
          ziel === "seitenflaeche" + nr
        ) {
          markieren(unten[i] + unten[j] + oben[j] + oben[i]);
        }
      }
    }

    function szeneAnsichten(k, modell, ansichten) {
      const sz = neueSzene();
      const hl = gewaehlteHilfslinien(modell, k);
      const benutzt = new Set();
      ansichten.forEach((av, gi) => {
        const versch = av.versch || ((p) => p);
        const eben = (p) => versch(av.ans.proj(p));
        const ls = linienDerAnsicht(modell, av.ans);
        markiereAnsicht(sz, k, modell, eben, ls, av);
        for (const l of ls) sz.linie(l.pts.map(versch), l.vis, "kante", gi);
        // Mantellinie bei Drehkörpern: die rechte Umrisslinie (Tangente an die Ellipsen)
        const sils = ls.filter((l) => l.sil).map((l) => l.pts.map(versch));
        const rechts = sils.length
          ? sils.reduce((x, y) =>
              x[0][0] + x[1][0] >= y[0][0] + y[1][0] ? x : y,
            )
          : null;
        const dyn = (h) => h.key === "mantellinie" && modell.drehflaechen;
        for (const h of hl) {
          if (dyn(h)) {
            if (rechts) sz.linie(rechts, true, "hilfs", gi);
            continue;
          }
          sz.linie([eben(h.a), eben(h.b)], true, "hilfs", gi);
          for (const q of h.plus)
            sz.linie([eben(q.a), eben(q.b)], true, "hilfs", gi);
        }
        const label = (key, a, b) => {
          if (av.wahr) {
            // Zweitafelbild: nur Strecken beschriften, die in dieser Ansicht in wahrer Länge erscheinen, und jede nur einmal
            if (benutzt.has(key)) return;
            const pa = av.ans.proj(a);
            const pb = av.ans.proj(b);
            if (
              Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) <
              0.99 * len(sub(a, b))
            )
              return;
            benutzt.add(key);
          }
          sz.seite(key, eben(a), eben(b), gi, av.meide);
        };
        for (const s of modell.seiten) label(s.key, s.a, s.b);
        for (const h of hl) {
          if (h.ohne) continue;
          if (dyn(h)) {
            if (!rechts) continue;
            if (
              av.wahr &&
              (benutzt.has(h.key) ||
                Math.hypot(
                  rechts[0][0] - rechts[1][0],
                  rechts[0][1] - rechts[1][1],
                ) <
                  0.99 * k.m.mantellinie)
            )
              continue;
            benutzt.add(h.key);
            sz.seite(h.key, rechts[0], rechts[1], gi, av.meide);
          } else label(h.key, h.a, h.b);
        }
        for (const [name, p] of Object.entries(modell.pts))
          sz.ecke(av.wahr ? name + av.strich : name, eben(p), gi);
      });
      return sz;
    }

    function zeichneSchraegbild(k, modell, lage) {
      // Schulansicht der Drehkörper: Tiefe senkrecht (stehend: 90°) bzw. waagerecht (liegend: 0°), Kreise werden achsenparallele Ellipsen
      const winkel = modell.schule ? (lage === "liegend" ? 0 : 90) : undefined;
      return zeichneSzene(
        k,
        szeneAnsichten(k, modell, [
          { ans: ansichtSchraeg(k.o, winkel), wahr: false },
        ]),
      );
    }

    function zeichneZweitafel(k, modell) {
      const { lo, hi } = ausdehnung(modell);
      const gross = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
      const g = k.o.zweitafelbild.abstand * gross;
      // Oben der Aufriss (Blick von vorn), unten der Grundriss (Blick von oben); die Vorderseite liegt im Grundriss unten
      const aufriss = {
        ans: ANSICHT_AUFRISS,
        wahr: true,
        strich: "″",
        meide: 1,
        versch: (p) => [p[0] - lo[0], p[1] - lo[2] + g],
      };
      const grundriss = {
        ans: ANSICHT_GRUNDRISS,
        wahr: true,
        strich: "′",
        meide: -1,
        versch: (p) => [p[0] - lo[0], p[1] - hi[1] - g],
      };
      const sz = szeneAnsichten(k, modell, [aufriss, grundriss]);
      const breite = hi[0] - lo[0];
      const rand = 0.08 * gross;
      sz.linie(
        [
          [-rand, 0],
          [breite + rand, 0],
        ],
        true,
        "achse",
        2,
      );
      return zeichneSzene(k, sz);
    }

    // ---------------------------------------------------------------- Netze
    function kreisPunkte(c, r, t0, t1, n) {
      const P = [];
      for (let i = 0; i <= n; i++) {
        const t = t0 + ((t1 - t0) * i) / n;
        P.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]);
      }
      return P;
    }
    const rechteck = (x, y, w, h) => [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
      [x, y],
    ];
    const vollkreis = (c, r) => kreisPunkte(c, r, 0, 2 * Math.PI, 72);

    function zeichneNetz(k) {
      const m = k.m;
      const typ = k.typ;
      const sz = neueSzene();
      const ziel = k.o.aktiveFlaeche;
      const F = (pts, rolle = "mantelflaeche", loch) => {
        sz.linie(pts, true);
        if (!ziel) return;
        if (
          ziel === "oberflaecheninhalt" ||
          ziel === rolle ||
          (ziel === "mantelflaeche" &&
            /^(seitenflaeche|mantelflaeche)/.test(rolle))
        )
          sz.markiere(pts, loch);
        if (
          typ === "prisma" &&
          rolle === "grundflaeche" &&
          /^(ABC|ACD|ABD|BCD)$/.test(ziel)
        ) {
          sz.markiere([...ziel].map((n) => pts["ABCD".indexOf(n)]));
        }
      };
      const S = (key, a, b) => sz.seite(key, a, b, 0);
      const hl = (key, a, b) => {
        if (!k.hatMass(key)) return;
        const flag = k.o.hilfslinien[key];
        if (flag === true || (flag === null && k.istGegeben(key))) {
          sz.linie([a, b], true, "hilfs");
          S(key, a, b);
        }
      };
      if (typ === "wuerfel") {
        const a = m.a;
        for (let i = 0; i < 4; i++) F(rechteck(i * a, 0, a, a));
        F(rechteck(a, a, a, a), "grundflaeche");
        F(rechteck(a, -a, a, a), "deckflaeche");
        S("a", [0, 0], [a, 0]);
        S("a", [0, 0], [0, a]);
        S("a", [a, 2 * a], [2 * a, 2 * a]);
      } else if (typ === "quader") {
        const { a, b, c } = m;
        F(rechteck(0, 0, a, c));
        F(rechteck(a, 0, b, c));
        F(rechteck(a + b, 0, a, c));
        F(rechteck(2 * a + b, 0, b, c));
        F(rechteck(0, c, a, b), "grundflaeche");
        F(rechteck(0, -b, a, b), "deckflaeche");
        S("a", [0, 0], [a, 0]);
        S("c", [0, 0], [0, c]);
        S("b", [a, c], [a, c + b]);
      } else if (typ === "pyramide") {
        const { a, b, ha, hb } = m;
        F(rechteck(0, 0, a, b), "grundflaeche");
        F(
          [
            [0, 0],
            [a, 0],
            [a / 2, -ha],
            [0, 0],
          ],
          "seitenflaeche1",
        );
        F(
          [
            [0, b],
            [a, b],
            [a / 2, b + ha],
            [0, b],
          ],
          "seitenflaeche1",
        );
        F(
          [
            [0, 0],
            [0, b],
            [-hb, b / 2],
            [0, 0],
          ],
          "seitenflaeche2",
        );
        F(
          [
            [a, 0],
            [a, b],
            [a + hb, b / 2],
            [a, 0],
          ],
          "seitenflaeche2",
        );
        S("a", [0, b], [a, b]);
        S("b", [a, 0], [a, b]);
        if (k.o.hilfslinien.diagonalen === true) {
          sz.linie(
            [
              [0, 0],
              [a, b],
            ],
            true,
            "hilfs",
          );
          sz.linie(
            [
              [a, 0],
              [0, b],
            ],
            true,
            "hilfs",
          );
        }
        hl("ha", [a / 2, -ha], [a / 2, 0]);
        hl("hb", [a + hb, b / 2], [a, b / 2]);
        hl("seitenkante", [0, 0], [a / 2, -ha]);
      } else if (typ === "pyramidenstumpf") {
        const { a1, b1, a2, b2, ha, hb } = m;
        const dxa = (a1 - a2) / 2;
        const dyb = (b1 - b2) / 2;
        F(rechteck(0, 0, a1, b1), "grundflaecheUnten");
        F(
          [
            [0, 0],
            [a1, 0],
            [a1 - dxa, -ha],
            [dxa, -ha],
            [0, 0],
          ],
          "seitenflaeche3",
        );
        F(
          [
            [0, b1],
            [a1, b1],
            [a1 - dxa, b1 + ha],
            [dxa, b1 + ha],
            [0, b1],
          ],
          "seitenflaeche3",
        );
        F(
          [
            [0, 0],
            [0, b1],
            [-hb, b1 - dyb],
            [-hb, dyb],
            [0, 0],
          ],
          "seitenflaeche4",
        );
        F(
          [
            [a1, 0],
            [a1, b1],
            [a1 + hb, b1 - dyb],
            [a1 + hb, dyb],
            [a1, 0],
          ],
          "seitenflaeche4",
        );
        F(rechteck(dxa, b1 + ha, a2, b2), "grundflaecheOben");
        if (k.o.hilfslinien.diagonalen === true) {
          sz.linie(
            [
              [0, 0],
              [a1, b1],
            ],
            true,
            "hilfs",
          );
          sz.linie(
            [
              [a1, 0],
              [0, b1],
            ],
            true,
            "hilfs",
          );
        }
        S("a1", [0, 0], [a1, 0]);
        S("b1", [a1, 0], [a1, b1]);
        S("a2", [dxa, b1 + ha], [dxa + a2, b1 + ha]);
        S("b2", [dxa + a2, b1 + ha], [dxa + a2, b1 + ha + b2]);
        hl("ha", [a1 / 2, 0], [a1 / 2, -ha]);
        hl("hb", [a1, b1 / 2], [a1 + hb, b1 / 2]);
        hl("seitenkante", [0, 0], [dxa, -ha]);
      } else if (typ === "prisma") {
        const { P2, schluessel } = grundflaechePunkte(m);
        const n = P2.length;
        let x = 0;
        P2.forEach((p, i) => {
          const q = P2[(i + 1) % n];
          const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
          F(rechteck(x, 0, l, m.h));
          S(schluessel[i], [x, m.h], [x + l, m.h]);
          x += l;
        });
        F(
          [...P2.map((p) => [p[0], p[1] + m.h]), [P2[0][0], P2[0][1] + m.h]],
          "grundflaeche",
        );
        F(
          [...P2.map((p) => [p[0], -p[1]]), [P2[0][0], -P2[0][1]]],
          "deckflaeche",
        );
        S("h", [0, 0], [0, m.h]);
      } else if (typ === "zylinder") {
        const u = m.umfangGrundkreis;
        F(rechteck(0, 0, u, m.h));
        F(vollkreis([u / 2, m.h + m.r], m.r), "grundflaeche");
        F(vollkreis([u / 2, -m.r], m.r), "deckflaeche");
        S("umfangGrundkreis", [0, 0], [u / 2 - m.r, 0]);
        S("h", [0, 0], [0, m.h]);
        hl("r", [u / 2, m.h + m.r], [u / 2 + m.r, m.h + m.r]);
      } else if (typ === "hohlzylinder") {
        const { R, r, h } = m;
        const ua = m.umfangGrundkreisAussen;
        const ui = m.umfangGrundkreisInnen;
        const x0 = ua + 0.4 * R;
        F(rechteck(0, 0, ua, h), "mantelflaecheAussen");
        for (const cy of [h + R, -R]) {
          const aussen = vollkreis([ua / 2, cy], R),
            innen = vollkreis([ua / 2, cy], r);
          F(aussen, "ringflaeche", innen);
          sz.linie(innen, true);
          if (ziel === "grundflaecheInnen") sz.markiere(innen);
          if (ziel === "grundflaecheAussen") sz.markiere(aussen);
        }
        F(rechteck(x0, 0, ui, h), "mantelflaecheInnen");
        S("umfangGrundkreisAussen", [0, 0], [ua / 2 - R, 0]);
        S("umfangGrundkreisInnen", [x0, h], [x0 + ui, h]);
        S("h", [0, 0], [0, h]);
        hl("R", [ua / 2, h + R], [ua / 2 + R, h + R]);
        hl("r", [ua / 2, -R], [ua / 2 - r, -R]);
      } else if (typ === "kegel") {
        const s = m.mantellinie;
        const al = m.sektorwinkelGrad * RAD;
        const t0 = -Math.PI / 2 - al / 2;
        F([[0, 0], ...kreisPunkte([0, 0], s, t0, t0 + al, 72), [0, 0]]);
        F(vollkreis([0, -s - m.r], m.r), "grundflaeche");
        S("mantellinie", [0, 0], [s * Math.cos(t0), s * Math.sin(t0)]);
        S("sektorwinkelGrad", [0, 0], [0, -s * 0.35]);
        hl("r", [0, -s - m.r], [m.r, -s - m.r]);
      } else if (typ === "kegelstumpf") {
        const s2 = (m.mantellinie * m.R) / (m.R - m.r);
        const s1 = s2 - m.mantellinie;
        const al = ((360 * m.R) / s2) * RAD;
        const t0 = -Math.PI / 2 - al / 2;
        const aussen = kreisPunkte([0, 0], s2, t0, t0 + al, 72);
        F([...aussen, ...kreisPunkte([0, 0], s1, t0 + al, t0, 72), aussen[0]]);
        F(vollkreis([0, -s2 - m.R], m.R), "grundflaecheUnten");
        const cx = s2 * Math.sin(Math.min(al, Math.PI) / 2) + m.r + 0.3 * m.R;
        const cy = -(s1 + s2) / 2;
        F(vollkreis([cx, cy], m.r), "grundflaecheOben");
        S(
          "mantellinie",
          [s1 * Math.cos(t0), s1 * Math.sin(t0)],
          [s2 * Math.cos(t0), s2 * Math.sin(t0)],
        );
        hl("R", [0, -s2 - m.R], [m.R, -s2 - m.R]);
        hl("r", [cx, cy], [cx + m.r, cy]);
      } else {
        sz.punkt([0, 0]);
        sz.punkt([1, 1]);
        sz.text("Die Kugel hat kein Netz.", [0.15, 0.5], 0);
      }
      return zeichneSzene(k, sz);
    }

    // ---------------------------------------------------------------- Zeichenroutine
    const NETZ_MASSE = {
      kegel: ["mantellinie", "sektorwinkelGrad"],
      zylinder: ["umfangGrundkreis"],
      hohlzylinder: ["umfangGrundkreisAussen", "umfangGrundkreisInnen"],
      kegelstumpf: ["mantellinie"],
      pyramide: ["ha", "hb"],
      pyramidenstumpf: ["ha", "hb"],
    };
    function pruefeDarstellbar(k) {
      const m = k.m;
      const fehlt = [];
      if (k.typ === "prisma" && typeof m.a !== "number")
        fehlt.push("Maße der Grundfläche");
      if (k.o.darstellung === "netz")
        for (const key of NETZ_MASSE[k.typ] || [])
          if (typeof k.m[key] !== "number") fehlt.push(key);
      if (fehlt.length)
        throw B.fehler(
          `Dieser Körper lässt sich nicht zeichnen: Es fehlen die Maße ${fehlt.join(", ")}.`,
        );
    }

    function zeichne(k) {
      pruefeDarstellbar(k);
      const o = k.o;
      if (o.darstellung === "netz") return zeichneNetz(k);
      const erlaubt = lagen(k.typ, o.darstellung).map((l) => l.wert);
      let lage = o.lage;
      if (erlaubt.length) {
        if (lage === null) lage = erlaubt[0];
        else if (!erlaubt.includes(lage))
          throw B.fehler(
            `Die Lage „${lage}“ gibt es bei dieser Figur nicht (erlaubt: ${erlaubt.join(", ")}).`,
          );
      }
      const rund = ![
        "wuerfel",
        "quader",
        "pyramide",
        "pyramidenstumpf",
        "prisma",
      ].includes(k.typ);
      const schule =
        o.darstellung === "schraegbild" &&
        rund &&
        o.schraegbild.kreise === "schule" &&
        lage !== "liegend-vorn";
      const modell = baueModell(k.typ, k.m, lage, schule);
      modell.schule = schule;
      return o.darstellung === "zweitafelbild"
        ? zeichneZweitafel(k, modell)
        : zeichneSchraegbild(k, modell, lage);
    }

    const pruefeZahl = (v, name, a, b) => {
      if (typeof v !== "number" || !Number.isFinite(v) || v < a || v > b)
        throw B.fehler(
          `Die Option „${name}“ muss eine Zahl von ${a} bis ${b} sein.`,
        );
      return v;
    };
    const objekt = (v, name, erlaubt) => {
      if (!v || typeof v !== "object" || Array.isArray(v))
        throw B.fehler(`Die Option „${name}“ muss ein Objekt sein.`);
      for (const key of Object.keys(v))
        if (!erlaubt.includes(key))
          throw B.fehler(`Unbekannte Option „${name}.${key}“.`);
      return v;
    };
    const zusatzoptionen = {
      lage: {
        standard: null,
        pruefe: (v) => {
          if (v !== null && typeof v !== "string")
            throw B.fehler("Die Option „lage“ muss ein Text oder null sein.");
          return v;
        },
      },
      standardgeometrie: {
        standard: false,
        pruefe: (v) => {
          if (typeof v !== "boolean")
            throw B.fehler(
              "Die Option „standardgeometrie“ muss true oder false sein.",
            );
          return v;
        },
      },
      schraegbild: {
        standard: {
          winkel: 45,
          faktor: 0.5,
          richtung: "rechts",
          kreise: "schule",
        },
        pruefe: (v) => {
          const r = {
            winkel: 45,
            faktor: 0.5,
            richtung: "rechts",
            kreise: "schule",
            ...objekt(v, "schraegbild", [
              "winkel",
              "faktor",
              "richtung",
              "kreise",
            ]),
          };
          if (r.kreise !== "schule" && r.kreise !== "kavalier")
            throw B.fehler(
              "Die Option „schraegbild.kreise“ muss 'schule' oder 'kavalier' sein.",
            );
          pruefeZahl(r.winkel, "schraegbild.winkel", 10, 80);
          pruefeZahl(r.faktor, "schraegbild.faktor", 0.1, 1);
          if (r.richtung !== "rechts" && r.richtung !== "links")
            throw B.fehler(
              "Die Option „schraegbild.richtung“ muss 'rechts' oder 'links' sein.",
            );
          return r;
        },
      },
      verdeckteKanten: {
        standard: true,
        pruefe: (v) => {
          if (typeof v !== "boolean")
            throw B.fehler(
              "Die Option „verdeckteKanten“ muss true oder false sein.",
            );
          return v;
        },
      },
      zweitafelbild: {
        standard: { abstand: 0.2 },
        pruefe: (v) => ({
          abstand: pruefeZahl(
            objekt(v, "zweitafelbild", ["abstand"]).abstand === undefined
              ? 0.2
              : v.abstand,
            "zweitafelbild.abstand",
            0.02,
            0.6,
          ),
        }),
      },
    };

    function viereckmasse(punkte) {
      const kanten = punkte.map(([x, y], i) => {
        const [nx, ny] = punkte[(i + 1) % punkte.length];
        return [nx - x, ny - y];
      });
      const [a, b, c, d] = kanten.map(([x, y]) => Math.hypot(x, y));
      const innenwinkel = ([x, y], [nx, ny]) =>
        Math.atan2(Math.abs(x * ny - y * nx), -(x * nx + y * ny)) / RAD;
      return {
        a,
        b,
        c,
        d,
        alpha: innenwinkel(kanten[3], kanten[0]),
        beta: innenwinkel(kanten[0], kanten[1]),
      };
    }

    const standardprismen = [
      ["dreieck", "Dreieck", { a: 5, b: 4, c: 6 }],
      [
        "quadrat",
        "Quadrat",
        viereckmasse([
          [0, 0],
          [5, 0],
          [5, 5],
          [0, 5],
        ]),
      ],
      [
        "rechteck",
        "Rechteck",
        viereckmasse([
          [0, 0],
          [6, 0],
          [6, 4],
          [0, 4],
        ]),
      ],
      [
        "raute",
        "Raute",
        viereckmasse([
          [0, 0],
          [5, 0],
          [8, 4],
          [3, 4],
        ]),
      ],
      [
        "parallelogramm",
        "Parallelogramm",
        viereckmasse([
          [0, 0],
          [6, 0],
          [8, 4],
          [2, 4],
        ]),
      ],
      [
        "drachen",
        "Drachen",
        viereckmasse([
          [0, 0],
          [4, 0],
          [4, 3],
          [28 / 25, 96 / 25],
        ]),
      ],
      [
        "gleichschenkliges-trapez",
        "Gleichschenkliges Trapez",
        viereckmasse([
          [0, 0],
          [8, 0],
          [6, 4],
          [2, 4],
        ]),
      ],
      [
        "allgemein",
        "Allgemeines Viereck",
        viereckmasse([
          [0, 0],
          [7, 0],
          [6, 4],
          [1, 3],
        ]),
      ],
    ].map(([grundflaechenart, bezeichnung, masse]) => ({
      id: `prisma-${grundflaechenart}`,
      typ: "prisma",
      name: `Prisma mit Grundfläche: ${bezeichnung}`,
      grundflaechenart,
      masse: { h: 5, ...masse },
    }));

    const standardkoerper = [
      { id: "wuerfel", masse: { a: 5 } },
      { id: "quader", masse: { a: 6, b: 4, c: 5 } },
      ...standardprismen,
      { id: "pyramide", masse: { a: 4, b: 4, h: 4 } },
      { id: "kegel", masse: { r: 3, h: 5 } },
      { id: "zylinder", masse: { r: 3, h: 6 } },
      { id: "kugel", masse: { r: 3 } },
      { id: "hohlzylinder", masse: { r: 2, R: 3, h: 6 } },
      { id: "kegelstumpf", masse: { r: 2, R: 4, h: 5 } },
      { id: "pyramidenstumpf", masse: { a1: 6, b1: 5, a2: 3, b2: 2.5, h: 5 } },
    ].map(({ id, typ = id, name = TYPEN[typ], ...daten }) => ({
      id,
      typ,
      name,
      ...daten,
    }));

    function zeichenmasse(daten, optionen) {
      const { typ, m } = daten;
      if (!optionen.standardgeometrie) return m;
      const grundflaechenart =
        typ === "prisma"
          ? (daten.grundflaechenart ??
            (typeof m.d === "number" ? "rechteck" : "dreieck"))
          : undefined;
      const vorlage = standardkoerper.find(
        (e) => e.typ === typ && e.grundflaechenart === grundflaechenart,
      )?.masse;
      if (!vorlage) return m;
      const { a, b, a1, a2, b1, b2, h, r, R } = vorlage;
      switch (typ) {
        case "pyramide":
          return {
            ...vorlage,
            ha: Math.hypot(h, b / 2),
            hb: Math.hypot(h, a / 2),
          };
        case "pyramidenstumpf":
          return {
            ...vorlage,
            ha: Math.hypot(h, (b1 - b2) / 2),
            hb: Math.hypot(h, (a1 - a2) / 2),
          };
        case "zylinder":
          return { ...vorlage, umfangGrundkreis: 2 * Math.PI * r };
        case "hohlzylinder":
          return {
            ...vorlage,
            umfangGrundkreisAussen: 2 * Math.PI * R,
            umfangGrundkreisInnen: 2 * Math.PI * r,
          };
        case "kegel": {
          const mantellinie = Math.hypot(h, r);
          return {
            ...vorlage,
            mantellinie,
            sektorwinkelGrad: (360 * r) / mantellinie,
          };
        }
        case "kegelstumpf":
          return { ...vorlage, mantellinie: Math.hypot(h, R - r) };
        default:
          return vorlage;
      }
    }

    const renderer = Basis.erzeugeRenderer({
      figur: "koerper",
      name: "Koerper",
      masse: MASSE,
      versatzArt: () => "ohne",
      pflichtmasse: (typ) => PFLICHT[typ] || [],
      hilfslinienSchluessel: HILFSLINIEN,
      typen: TYPEN,
      darstellungen: ["schraegbild", "netz", "zweitafelbild"],
      zusatzoptionen,
      zeichenmasse,
      zeichne,
    });
    renderer.lagen = lagen;
    renderer.standardkoerper = () =>
      standardkoerper.map((e) => ({ ...e, masse: { ...e.masse } }));
    return renderer;
  },
);
