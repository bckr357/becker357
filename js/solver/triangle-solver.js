/*!
 * triangle-solver.js – MTG Dreieck-Solver (Format: SOLVER-FORMAT.md)
 *
 *   berechneDreieck(masse, optionen) → Ergebnis
 *
 * Maße:     Seiten a, b, c; Winkel alpha, beta, gamma (Grad; Kurzformen al, be, ga, α, β, γ gehen auch);
 *           höchstens eine Höhe ha, hb oder hc auf einer gegebenen Seite. Mindestens 3 Angaben.
 * Interne Optionen für Teildreiecke in anderen Solvern: symbole ({ a: 'b', alpha: 'α<sub>1</sub>', … }), kurzFuer ([Größen]),
 *           zwischenergebnis (true: Umfang/Fläche zählen als Zwischenergebnis).
 * Optionen: einheit, stellen, zwischenstellen, rundung ('exakt' | 'durchgehend' | 'zwischen'),
 *           given, inlineStil, mehrdeutigErlaubt (Standard true: alle Lösungen, z. B. SsW).
 * Ergebnis: { figur, typ, dreieck, bezeichnung, einheit, rundung, gegeben, masse, umfang, flaecheninhalt,
 *             hinweise, schritte, kurzschritte, html, kurzHtml, kurzLoesungsweg,
 *             eindeutig, anzahlLoesungen, loesungen }
 *
 * Voraussetzung: solver-base.js (MTGSolverBase) ist geladen.
 */
(function (root, factory) {
  const exported = factory();
  root.MTGTriangleSolver = exported;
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
        "MTGSolverBase nicht gefunden. Bitte solver-base.js vor triangle-solver.js laden.",
      );
    const {
      DEG_TO_RAD: DEG,
      RAD_TO_DEG: RAD,
      SYMBOLE: SYM,
      fmtZahl,
      normalisiereMasse,
      normalizeOptions,
      neuerRechenweg,
      buildSolutionSet,
      schritteZuHtml,
    } = Base;

    const FIGUR = "dreieck";
    const BEZEICHNUNG = "Dreieck";
    const SK = ["a", "b", "c"];
    const AK = ["alpha", "beta", "gamma"];
    const HK = ["ha", "hb", "hc"];
    const FELDER = [...SK, ...AK, ...HK];
    const LABELS = {
      a: "Seite a",
      b: "Seite b",
      c: "Seite c",
      alpha: "Winkel α",
      beta: "Winkel β",
      gamma: "Winkel γ",
      ha: "Höhe h_a",
      hb: "Höhe h_b",
      hc: "Höhe h_c",
    };
    // Höhe → [ [andere Seite, anliegender Winkel], … ]  (h_a = b · sin γ = c · sin β)
    const HP = {
      ha: [
        ["b", "gamma"],
        ["c", "beta"],
      ],
      hb: [
        ["a", "gamma"],
        ["c", "alpha"],
      ],
      hc: [
        ["a", "beta"],
        ["b", "alpha"],
      ],
    };
    const HS = { ha: "a", hb: "b", hc: "c" };
    const OPP = { a: "alpha", b: "beta", c: "gamma" };

    const TYPEN = {
      dreieck: {
        bezeichnung: BEZEICHNUNG,
        felder: FELDER,
        pflicht: null,
        alternativ: null,
        labels: LABELS,
        hinweis:
          "Mindestens drei Angaben (SSS, SWS, WSW, WWS, SsW oder eine Höhe auf einer gegebenen Seite).",
        beispiel: { a: 3, b: 4, c: 5 },
        beispiele: [
          { name: "SSS", masse: { a: 3, b: 4, c: 5 } },
          { name: "SWS", masse: { a: 5, b: 6, gamma: 50 } },
          { name: "WSW", masse: { c: 7, alpha: 40, beta: 65 } },
          { name: "SsW (zwei Lösungen)", masse: { a: 5, b: 6, alpha: 50 } },
          { name: "Seite, Höhe, Seite", masse: { a: 6, ha: 4, b: 5 } },
        ],
      },
    };

    /* ---------------- Exakter Kern: Eindeutigkeit und Mehrdeutigkeit ---------------- */
    function pruefeHoehen(norm) {
      const hoehen = HK.filter((h) => norm[h] != null);
      if (hoehen.length > 1)
        throw new Error("Es darf maximal eine Höhe gegeben sein.");
      if (hoehen.length === 1) {
        const hx = hoehen[0];
        const seite = HS[hx];
        if (norm[seite] == null)
          throw new Error(
            `Die ${LABELS[hx]} steht auf ${LABELS[seite]}. Diese Seite muss ebenfalls gegeben sein.`,
          );
        if (norm[OPP[seite]] != null) {
          throw new Error(
            `Die Kombination aus ${LABELS[hx]}, ${LABELS[seite]} und dem gegenüberliegenden ${LABELS[OPP[seite]]} wird nicht unterstützt.`,
          );
        }
      }
    }

    function loeseHoehe(v) {
      const hx = HK.find((h) => v[h] != null);
      if (!hx) return { zustaende: [v], fehler: null };
      const zustaende = [];
      let fehler = null;
      for (const [S, A] of HP[hx]) {
        if (v[S] != null && v[A] == null) {
          const qq = v[hx] / v[S];
          if (qq > 1 + 1e-9) {
            fehler = new Error(
              `Mit diesen Angaben gibt es kein Dreieck (${LABELS[hx]} ist größer als ${LABELS[S]}).`,
            );
            continue;
          }
          const w = Math.asin(Math.min(1, qq)) * RAD;
          zustaende.push({ ...v, [A]: w });
          if (qq < 1 - 1e-9) zustaende.push({ ...v, [A]: 180 - w });
          return { zustaende, fehler: null };
        }
        if (v[A] != null && v[S] == null) {
          zustaende.push({ ...v, [S]: v[hx] / Math.sin(v[A] * DEG) });
          return { zustaende, fehler: null };
        }
      }
      return { zustaende: [v], fehler };
    }

    function loeseKern(v) {
      const seiten = SK.map((k) => v[k]);
      const winkel = AK.map((k) => v[k]);
      let nW = winkel.filter((x) => x != null).length;
      if (nW === 2) {
        const fehlt = winkel.findIndex((x) => x == null);
        winkel[fehlt] = 180 - winkel.reduce((s, x) => s + (x ?? 0), 0);
        if (winkel[fehlt] <= 1e-4)
          throw new Error(
            "Die Winkelsumme der gegebenen Winkel ist bereits größer oder gleich 180°.",
          );
      } else if (nW === 3) {
        const summe = winkel[0] + winkel[1] + winkel[2];
        if (Math.abs(summe - 180) > 0.05)
          throw new Error(
            `Die Winkelsumme beträgt ${fmtZahl(summe, 2)}°, muss aber 180° ergeben.`,
          );
      }
      nW = winkel.filter((x) => x != null).length;
      const nS = seiten.filter((x) => x != null).length;
      const kandidaten = [];

      if (nW === 3) {
        if (nS === 0)
          throw new Error(
            "Drei Winkel (WWW) allein legen die Größe des Dreiecks nicht eindeutig fest – bitte mindestens eine Seite angeben.",
          );
        const i = seiten.findIndex((x) => x != null);
        const faktor = seiten[i] / Math.sin(winkel[i] * DEG);
        kandidaten.push(winkel.map((w) => faktor * Math.sin(w * DEG)));
      } else if (nS === 3) {
        const [sa, sb, sc] = seiten;
        if (
          sa + sb <= sc + 1e-9 ||
          sa + sc <= sb + 1e-9 ||
          sb + sc <= sa + 1e-9
        ) {
          throw new Error(
            "Die Dreiecksungleichung ist verletzt (die Summe zweier Seiten muss größer als die dritte Seite sein).",
          );
        }
        kandidaten.push([...seiten]);
      } else if (nS === 2 && nW === 1) {
        const fehltS = seiten.findIndex((x) => x == null);
        const wI = winkel.findIndex((x) => x != null);
        if (wI === fehltS) {
          // SWS
          const [p, qq] = [0, 1, 2]
            .filter((j) => j !== fehltS)
            .map((j) => seiten[j]);
          const c2 = p * p + qq * qq - 2 * p * qq * Math.cos(winkel[wI] * DEG);
          if (c2 <= 1e-9)
            throw new Error(
              "Mit diesen Angaben kann kein gültiges Dreieck berechnet werden.",
            );
          const res = [...seiten];
          res[fehltS] = Math.sqrt(c2);
          kandidaten.push(res);
        } else {
          // SsW
          const andere = [0, 1, 2].find((j) => j !== fehltS && j !== wI);
          const sinW =
            (seiten[andere] * Math.sin(winkel[wI] * DEG)) / seiten[wI];
          if (sinW > 1 + 1e-9)
            throw new Error(
              "Mit diesen Angaben gibt es kein Dreieck (Sinuswert überschreitet 1).",
            );
          const w1 = Math.asin(Math.min(1, sinW)) * RAD;
          const optionen = [w1];
          if (sinW < 1 - 1e-9) optionen.push(180 - w1);
          for (const w of optionen) {
            const rest = 180 - winkel[wI] - w;
            if (rest <= 1e-6) continue;
            const wk = [...winkel];
            wk[andere] = w;
            wk[fehltS] = rest;
            const faktor = seiten[wI] / Math.sin(winkel[wI] * DEG);
            kandidaten.push(wk.map((x) => faktor * Math.sin(x * DEG)));
          }
        }
      } else if (nS === 1 && nW >= 2) {
        // WSW / WWS
        const i = seiten.findIndex((x) => x != null);
        const faktor = seiten[i] / Math.sin(winkel[i] * DEG);
        kandidaten.push(winkel.map((w) => faktor * Math.sin(w * DEG)));
      } else {
        throw new Error(
          "Unzureichende oder nicht eindeutige Angaben. Bitte mindestens 3 Bestimmungsstücke (z. B. SSS, SWS, WSW, WWS, SsW oder mit passender Höhe) angeben.",
        );
      }

      const res = [];
      for (const [a, b, c] of kandidaten) {
        if (a <= 1e-9 || b <= 1e-9 || c <= 1e-9) continue;
        if (a + b <= c + 1e-9 || a + c <= b + 1e-9 || b + c <= a + 1e-9)
          continue;
        const w = (x) => Math.acos(Math.max(-1, Math.min(1, x))) * RAD;
        const alpha = w((b * b + c * c - a * a) / (2 * b * c));
        const beta = w((a * a + c * c - b * b) / (2 * a * c));
        const gamma = w((a * a + b * b - c * c) / (2 * a * b));
        res.push({
          a,
          b,
          c,
          alpha,
          beta,
          gamma,
          ha: b * Math.sin(gamma * DEG),
          hb: a * Math.sin(gamma * DEG),
          hc: b * Math.sin(alpha * DEG),
        });
      }
      if (!res.length)
        throw new Error("Kein gültiges Dreieck mit diesen Parametern möglich.");
      return res;
    }

    function passtZuEingabe(sol, norm) {
      for (const [k, ziel] of Object.entries(norm)) {
        if (sol[k] == null) return false;
        const tol = AK.includes(k)
          ? 0.05
          : Math.max(1e-4, Math.abs(ziel) * 1e-4);
        if (Math.abs(sol[k] - ziel) > tol) return false;
      }
      return true;
    }

    function ohneDuplikate(loesungen) {
      const out = [];
      for (const s of loesungen) {
        if (
          !out.some(
            (u) =>
              Math.abs(u.a - s.a) < 1e-4 &&
              Math.abs(u.b - s.b) < 1e-4 &&
              Math.abs(u.c - s.c) < 1e-4,
          )
        )
          out.push(s);
      }
      return out;
    }

    function loese(norm, opt) {
      if (Object.keys(norm).length < 3)
        throw new Error(
          "Bitte mindestens 3 Bestimmungsstücke (Seiten, Winkel oder eine Höhe) angeben.",
        );
      pruefeHoehen(norm);
      const { zustaende, fehler } = loeseHoehe(norm);
      if (fehler && zustaende.length === 1 && zustaende[0] === norm)
        throw fehler;
      let alle = [];
      let letzter = fehler;
      for (const z of zustaende) {
        try {
          alle.push(...loeseKern(z));
        } catch (err) {
          letzter = err;
        }
      }
      alle = ohneDuplikate(alle.filter((s) => passtZuEingabe(s, norm)));
      if (!alle.length)
        throw (
          letzter ||
          new Error(
            "Mit diesen Angaben existiert kein gültiges Dreieck (Widerspruch in den Daten).",
          )
        );
      if (alle.length > 1 && !opt.mehrdeutigErlaubt) {
        throw new Error(
          `Das Dreieck ist mit diesen Angaben nicht eindeutig bestimmt (es existieren ${alle.length} mögliche Lösungen, z. B. SsW-Fall).`,
        );
      }
      return alle;
    }

    /* ---------------- Rechenweg ---------------- */
    const sn = (d) => Math.sin(d * DEG);
    const cs = (d) => Math.cos(d * DEG);
    const titelVon = (k, S) =>
      (SK.includes(k) ? "Seite " : AK.includes(k) ? "Winkel " : "Höhe ") + S(k);
    const artVon = (k) => (AK.includes(k) ? "winkel" : "laenge");
    const stumpf = { text: "180° − ", f: (w) => 180 - w };

    function kandidaten(known, sol, rw, S, direkteWinkel) {
      const out = [];
      const hat = (k) => known.has(k);
      const rechterIdx = AK.findIndex((k) => Math.abs(sol[k] - 90) < 1e-5);
      const rechtwinklig = rechterIdx >= 0 && hat(AK[rechterIdx]);

      const seite = (key, prio, text, formel, fn, weg) =>
        out.push({
          key,
          prio,
          run: () =>
            rw.def(key, {
              abschnitt: titelVon(key, S),
              sym: S(key),
              art: "laenge",
              text,
              formel,
              fn,
              weg,
            }),
        });
      const winkelAus = (key, prio, fkt, text, formel, qf, weg) =>
        out.push({
          key,
          prio,
          run: () =>
            rw.defWinkel(key, {
              abschnitt: titelVon(key, S),
              sym: S(key),
              fkt,
              text,
              formel,
              q: qf,
              weg,
              umrechnung:
                fkt === "sin" && sol[key] > 90.0001 ? stumpf : undefined,
            }),
        });

      // A0) Rechter Winkel bekannt: Zwei Höhen fallen mit Katheten zusammen
      const rechterBekannt = AK.findIndex(
        (k) => hat(k) && Math.abs(sol[k] - 90) < 1e-6,
      );
      if (rechterBekannt >= 0) {
        const [s1, s2] = [0, 1, 2]
          .filter((j) => j !== rechterBekannt)
          .map((j) => SK[j]);
        for (const [hx, kathete] of [
          [`h${s1}`, s2],
          [`h${s2}`, s1],
        ]) {
          if (!hat(hx) && hat(kathete)) {
            out.push({
              key: hx,
              prio: 0,
              run: () =>
                rw.def(hx, {
                  abschnitt: titelVon(hx, S),
                  sym: S(hx),
                  art: "laenge",
                  ohneEinges: true,
                  text: `Das Dreieck hat bei ${["A", "B", "C"][rechterBekannt]} einen rechten Winkel: Die Höhe ${S(hx)} fällt mit der Kathete ${S(kathete)} zusammen.`,
                  formel: `{${kathete}}`,
                  fn: (v) => v[kathete],
                }),
            });
          }
        }
      }

      // A) Höhen
      for (const hx of HK) {
        const sx = HS[hx];
        for (const hy of HK) {
          const sy = HS[hy];
          if (hy !== hx && hat(hx) && hat(sx) && hat(sy) && !hat(hy)) {
            out.push({
              key: hy,
              prio: 2,
              run: () =>
                rw.def(hy, {
                  abschnitt: titelVon(hy, S),
                  sym: S(hy),
                  art: "laenge",
                  text: `Berechnung der Höhe ${S(hy)} über die Flächengleichheit (${S(sx)} · ${S(hx)} = ${S(sy)} · ${S(hy)}).`,
                  formel: `({${sx}} · {${hx}}) : {${sy}}`,
                  fn: (v) => (v[sx] * v[hx]) / v[sy],
                  weg: [
                    {
                      l: `{${sx}} · {${hx}}`,
                      r: `{${sy}} · [[${hy}]]`,
                      umf: `: {${sy}}`,
                    },
                  ],
                }),
            });
          }
        }
        for (const [Sd, A] of HP[hx]) {
          if (hat(hx) && hat(A) && !hat(Sd)) {
            seite(
              Sd,
              0,
              `Berechnung der Seite ${S(Sd)} im rechtwinkligen Teildreieck über sin(${S(A)}) = ${S(hx)} : ${S(Sd)}.`,
              `{${hx}} : sin({${A}})`,
              (v) => v[hx] / sn(v[A]),
              [
                {
                  l: `sin({${A}})`,
                  r: `{${hx}} : [[${Sd}]]`,
                  umf: `· [[${Sd}]]`,
                },
                {
                  l: `[[${Sd}]] · sin({${A}})`,
                  r: `{${hx}}`,
                  umf: `: sin({${A}})`,
                },
              ],
            );
          }
          if (hat(hx) && hat(Sd) && !hat(A)) {
            winkelAus(
              A,
              1,
              "sin",
              `Berechnung des Winkels ${S(A)} im rechtwinkligen Teildreieck über sin(${S(A)}) = ${S(hx)} : ${S(Sd)}.${sol[A] > 90.0001 ? " Das Dreieck ist hier stumpfwinklig, deshalb wird der Nebenwinkel 180° − sin⁻¹(…) verwendet." : ""}`,
              `{${hx}} : {${Sd}}`,
              (v) => v[hx] / v[Sd],
            );
          }
          if (hat(Sd) && hat(A) && !hat(hx)) {
            out.push({
              key: hx,
              prio: 3,
              run: () =>
                rw.def(hx, {
                  abschnitt: titelVon(hx, S),
                  sym: S(hx),
                  art: "laenge",
                  text: `Berechnung der Höhe ${S(hx)} über das rechtwinklige Teildreieck (${S(hx)} = ${S(Sd)} · sin(${S(A)})).`,
                  formel: `{${Sd}} · sin({${A}})`,
                  fn: (v) => v[Sd] * sn(v[A]),
                  weg: [
                    {
                      l: `sin({${A}})`,
                      r: `[[${hx}]] : {${Sd}}`,
                      umf: `· {${Sd}}`,
                    },
                  ],
                }),
            });
          }
        }
      }

      // B) Winkel und Seiten
      for (let i = 0; i < 3; i++) {
        const k = AK[i],
          o1 = AK[(i + 1) % 3],
          o2 = AK[(i + 2) % 3];
        if (!hat(k)) {
          if (hat(o1) && hat(o2)) {
            out.push({
              key: k,
              prio: 0,
              run: () =>
                rw.def(k, {
                  abschnitt: titelVon(k, S),
                  sym: S(k),
                  art: "winkel",
                  text: `Berechnung des Winkels ${S(k)} über die Innenwinkelsumme im Dreieck (180°).`,
                  formel: `180° − {${o1}} − {${o2}}`,
                  fn: (v) => 180 - v[o1] - v[o2],
                }),
            });
            continue;
          }
          if (rechtwinklig && i !== rechterIdx) {
            const hyp = SK[rechterIdx],
              opp = SK[i],
              adj = SK[3 - rechterIdx - i];
            const prio = direkteWinkel.includes(k) ? -1 : 1;
            if (hat(opp) && hat(hyp))
              winkelAus(
                k,
                prio,
                "sin",
                `Berechnung des Winkels ${S(k)} mit dem Sinus im rechtwinkligen Dreieck.`,
                `{${opp}} : {${hyp}}`,
                (v) => v[opp] / v[hyp],
              );
            else if (hat(adj) && hat(hyp))
              winkelAus(
                k,
                prio,
                "cos",
                `Berechnung des Winkels ${S(k)} mit dem Kosinus im rechtwinkligen Dreieck.`,
                `{${adj}} : {${hyp}}`,
                (v) => v[adj] / v[hyp],
              );
            else if (hat(opp) && hat(adj))
              winkelAus(
                k,
                prio,
                "tan",
                `Berechnung des Winkels ${S(k)} mit dem Tangens im rechtwinkligen Dreieck.`,
                `{${opp}} : {${adj}}`,
                (v) => v[opp] / v[adj],
              );
          }
          if (hat(SK[i])) {
            for (let j = 0; j < 3; j++) {
              if (j !== i && hat(SK[j]) && hat(AK[j])) {
                const si = SK[i],
                  sj = SK[j],
                  aj = AK[j];
                winkelAus(
                  k,
                  2,
                  "sin",
                  `Berechnung des Winkels ${S(k)} mithilfe des Sinussatzes.${sol[k] > 90.0001 ? " Da der Winkel stumpf (> 90°) ist, gilt die Nebenwinkelbeziehung 180° − sin⁻¹(…)." : ""}`,
                  `({${si}} · sin({${aj}})) : {${sj}}`,
                  (v) => (v[si] * sn(v[aj])) / v[sj],
                  [
                    {
                      l: `sin([[${k}]]) : {${si}}`,
                      r: `sin({${aj}}) : {${sj}}`,
                      umf: `· {${si}}`,
                    },
                  ],
                );
                break;
              }
            }
          }
          if (SK.every(hat)) {
            const s1 = SK[i],
              s2 = SK[(i + 1) % 3],
              s3 = SK[(i + 2) % 3];
            winkelAus(
              k,
              1.5,
              "cos",
              `Berechnung des Winkels ${S(k)} mithilfe des Kosinussatzes.`,
              `({${s2}^2} + {${s3}^2} − {${s1}^2}) : (2 · {${s2}} · {${s3}})`,
              (v) =>
                (v[s2] ** 2 + v[s3] ** 2 - v[s1] ** 2) / (2 * v[s2] * v[s3]),
              [
                {
                  l: `{${s1}^2}`,
                  r: `{${s2}^2} + {${s3}^2} − 2 · {${s2}} · {${s3}} · cos([[${k}]])`,
                  umf: `+ 2 · {${s2}} · {${s3}} · cos([[${k}]]) − {${s1}^2}`,
                },
                {
                  l: `2 · {${s2}} · {${s3}} · cos([[${k}]])`,
                  r: `{${s2}^2} + {${s3}^2} − {${s1}^2}`,
                  umf: `: (2 · {${s2}} · {${s3}})`,
                },
              ],
            );
          }
        }
        const sk = SK[i];
        if (!hat(sk)) {
          if (rechtwinklig) {
            const hyp = SK[rechterIdx];
            if (sk === hyp) {
              const [c1, c2] = [0, 1, 2]
                .filter((j) => j !== rechterIdx)
                .map((j) => SK[j]);
              if (hat(c1) && hat(c2))
                seite(
                  sk,
                  0,
                  `Berechnung der Hypotenuse ${S(sk)} mit dem Satz des Pythagoras.`,
                  `√({${c1}^2} + {${c2}^2})`,
                  (v) => Math.sqrt(v[c1] ** 2 + v[c2] ** 2),
                  [{ l: `[[${sk}]]²`, r: `{${c1}^2} + {${c2}^2}`, umf: "√" }],
                );
            } else {
              const andere = SK[3 - rechterIdx - i];
              if (hat(hyp) && hat(andere))
                seite(
                  sk,
                  0,
                  `Berechnung der Kathete ${S(sk)} mit dem Satz des Pythagoras.`,
                  `√({${hyp}^2} − {${andere}^2})`,
                  (v) => Math.sqrt(v[hyp] ** 2 - v[andere] ** 2),
                  [
                    {
                      l: `[[${sk}]]² + {${andere}^2}`,
                      r: `{${hyp}^2}`,
                      umf: `− {${andere}^2}`,
                    },
                    {
                      l: `[[${sk}]]²`,
                      r: `{${hyp}^2} − {${andere}^2}`,
                      umf: "√",
                    },
                  ],
                );
            }
          }
          if (hat(AK[i])) {
            for (let j = 0; j < 3; j++) {
              if (j !== i && hat(SK[j]) && hat(AK[j])) {
                const sj = SK[j],
                  ai = AK[i],
                  aj = AK[j];
                seite(
                  sk,
                  1,
                  `Berechnung der Seite ${S(sk)} mithilfe des Sinussatzes.`,
                  `({${sj}} · sin({${ai}})) : sin({${aj}})`,
                  (v) => (v[sj] * sn(v[ai])) / sn(v[aj]),
                  [
                    {
                      l: `[[${sk}]] : sin({${ai}})`,
                      r: `{${sj}} : sin({${aj}})`,
                      umf: `· sin({${ai}})`,
                    },
                  ],
                );
                break;
              }
            }
          }
          const s2 = SK[(i + 1) % 3],
            s3 = SK[(i + 2) % 3],
            ai = AK[i];
          if (hat(s2) && hat(s3) && hat(ai)) {
            seite(
              sk,
              1,
              `Berechnung der Seite ${S(sk)} mithilfe des Kosinussatzes.`,
              `√({${s2}^2} + {${s3}^2} − 2 · {${s2}} · {${s3}} · cos({${ai}}))`,
              (v) =>
                Math.sqrt(
                  v[s2] ** 2 + v[s3] ** 2 - 2 * v[s2] * v[s3] * cs(v[ai]),
                ),
              [
                {
                  l: `[[${sk}]]²`,
                  r: `{${s2}^2} + {${s3}^2} − 2 · {${s2}} · {${s3}} · cos({${ai}})`,
                  umf: "√",
                },
              ],
            );
          }
        }
      }
      return out;
    }

    function flaecheMitHoehe(g, h, S) {
      return {
        keys: [g, h],
        formel: `½ · {${g}} · {${h}}`,
        fn: (v) => 0.5 * v[g] * v[h],
        text: `Der Flächeninhalt A wird mit der Grundseite ${S(g)} und der zugehörigen Höhe ${S(h)} berechnet.`,
      };
    }

    function baueRechenweg(sol, norm, opt) {
      const rw = neuerRechenweg(opt);
      const eigene = opt.symbole || {};
      // Höhen heißen nach ihrer Grundseite (h_<Seitenname>), alles andere nach Tabelle bzw. Standard
      const S = (k) =>
        eigene[k] ??
        (HK.includes(k) && eigene[HS[k]]
          ? `h<sub>${Base.plain(eigene[HS[k]])}</sub>`
          : SYM[k]);
      for (const [k, w] of Object.entries(norm))
        rw.gegeben(k, w, { art: artVon(k), sym: S(k) });
      const known = new Set(Object.keys(norm));
      const direkteWinkel =
        SK.filter((k) => known.has(k)).length >= 2 ? opt.loesungFuer || [] : [];
      for (let runde = 0; runde < 16; runde++) {
        if (FELDER.every((k) => known.has(k))) break;
        const kand = kandidaten(known, sol, rw, S, direkteWinkel);
        if (!kand.length) break;
        kand.sort((x, y) => x.prio - y.prio);
        kand[0].run();
        known.add(kand[0].key);
      }
      if (!FELDER.every((k) => known.has(k)))
        throw new Error(
          "Mit diesen Angaben lässt sich das Dreieck nicht vollständig berechnen.",
        );

      rw.def("umfang", {
        abschnitt: `Umfang ${S("umfang")}`,
        art: "laenge",
        ziel: !opt.zwischenergebnis,
        sym: S("umfang"),
        text: `Der Umfang ${S("umfang")} ist die Summe aller drei Seitenlängen.`,
        formel: "{a} + {b} + {c}",
        fn: (v) => v.a + v.b + v.c,
      });

      // Flächenformel mit dem kürzesten Rechenweg (wenige abzuleitende Größen)
      const optionen = [
        ...HK.map((h) => flaecheMitHoehe(HS[h], h, S)),
        ...[
          ["a", "b", "gamma"],
          ["b", "c", "alpha"],
          ["a", "c", "beta"],
        ].map(([x, y, w]) => ({
          keys: [x, y, w],
          formel: `½ · {${x}} · {${y}} · sin({${w}})`,
          fn: (v) => 0.5 * v[x] * v[y] * sn(v[w]),
          text: `Der Flächeninhalt ${S("flaecheninhalt")} folgt aus den Seiten ${S(x)} und ${S(y)} und dem eingeschlossenen Winkel ${S(w)}.`,
        })),
      ];
      const rechter = AK.findIndex((k) => Math.abs(sol[k] - 90) < 1e-6);
      if (rechter >= 0) {
        const [k1, k2] = [0, 1, 2]
          .filter((j) => j !== rechter)
          .map((j) => SK[j]);
        optionen.unshift({
          keys: [k1, k2],
          formel: `½ · {${k1}} · {${k2}}`,
          fn: (v) => 0.5 * v[k1] * v[k2],
          text: `Der Flächeninhalt ${S("flaecheninhalt")} wird mit den beiden Katheten ${S(k1)} und ${S(k2)} berechnet (rechter Winkel).`,
        });
      }
      optionen.sort((p, q) => rw.kosten(p.keys) - rw.kosten(q.keys));
      const best = optionen[0];
      rw.def("flaecheninhalt", {
        abschnitt: `Flächeninhalt ${S("flaecheninhalt")}`,
        art: "flaeche",
        ziel: !opt.zwischenergebnis,
        sym: S("flaecheninhalt"),
        text: best.text.replace(
          "Der Flächeninhalt A ",
          `Der Flächeninhalt ${S("flaecheninhalt")} `,
        ),
        formel: best.formel,
        fn: best.fn,
      });
      return rw;
    }

    /* ---------------- Einstieg ---------------- */
    function berechneDreieck(masse, optionen = {}) {
      const ergebnis = berechneDreieckIntern(masse, optionen);
      if (ergebnis.schematisch) return ergebnis;
      return Base.mitExaktenZeichnungsdaten(
        (opt) =>
          opt === optionen ? ergebnis : berechneDreieckIntern(masse, opt),
        optionen,
      );
    }

    function berechneDreieckIntern(masse, optionen) {
      const opt = normalizeOptions(optionen, {
        erlaubt: [
          "symbole",
          "kurzFuer",
          "zwischenergebnis",
          "berechneteEingaben",
        ],
      });
      opt.eingabeFormate = Base.eingabeFormate(masse);
      const norm = normalisiereMasse(masse, {
        bezeichnung: BEZEICHNUNG,
        felder: FELDER,
        labels: LABELS,
        einheit: opt.einheit,
      });
      const h =
        Object.keys(norm).length === 2 &&
        HK.find((k) => norm[k] != null && norm[HS[k]] != null);
      if (h) {
        const g = HS[h];
        const S = (k) => opt.symbole?.[k] ?? SYM[k];
        const rw = neuerRechenweg(opt);
        for (const k of [g, h])
          rw.gegeben(k, norm[k], { art: "laenge", sym: S(k) });
        const { formel, fn, text } = flaecheMitHoehe(g, h, S);
        rw.def("flaecheninhalt", {
          abschnitt: `Flächeninhalt ${S("flaecheninhalt")}`,
          art: "flaeche",
          sym: S("flaecheninhalt"),
          formel,
          fn,
          text: text.replace(
            "Flächeninhalt A ",
            `Flächeninhalt ${S("flaecheninhalt")} `,
          ),
        });
        // Die gedachte Spitze liegt über der Mitte der Grundseite. Die übrigen Seiten sind nur Zeichenmaße.
        const schenkel = Math.hypot(norm[g] / 2, norm[h]);
        const zeichnungsmasse = Object.fromEntries(
          SK.map((k) => [k, k === g ? norm[g] : schenkel]),
        );
        return buildSolutionSet([
          rw.ergebnis({
            figur: FIGUR,
            typ: FIGUR,
            bezeichnung: BEZEICHNUNG,
            labels: LABELS,
            ziele: ["flaecheninhalt"],
            extra: {
              schematisch: true,
              zeichnungsmasse: { ...zeichnungsmasse, [h]: norm[h] },
            },
          }),
        ]);
      }
      const loesungen = loese(norm, opt).map((sol) =>
        baueRechenweg(sol, norm, opt).ergebnis({
          figur: FIGUR,
          typ: FIGUR,
          bezeichnung: BEZEICHNUNG,
          labels: LABELS,
          ziele: ["umfang", "flaecheninhalt"],
          kurzZiele: opt.kurzFuer,
        }),
      );
      return buildSolutionSet(loesungen);
    }

    return {
      berechneDreieck,
      berechne(typ, masse, optionen) {
        if (typ !== FIGUR)
          throw new Error(`Unbekannter Dreieckstyp: "${typ}".`);
        return berechneDreieck(masse, optionen);
      },
      schritteZuHtml,
      typen: TYPEN,
      felder: FELDER,
      LABELS,
    };
  },
);
