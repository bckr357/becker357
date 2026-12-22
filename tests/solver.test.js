/* Tests für alle MTG-Solver – Aufruf: node tests/solver.test.js */
"use strict";
import "../js/solver/solver-base.js";
import "../js/solver/triangle-solver.js";
import "../js/solver/quadrilateral-solver.js";
import "../js/solver/solid-solver.js";

const {
  MTGSolverBase: Base,
  MTGTriangleSolver: Tri,
  MTGQuadrilateralSolver: Quad,
  MTGSolidSolver: Solid,
} = globalThis;

let fehler = 0,
  gesamt = 0;
const ok = (bedingung, text) => {
  gesamt++;
  if (!bedingung) {
    fehler++;
    console.log("FEHLER:", text);
  }
};
const wirft = (fn, teil, text) => {
  gesamt++;
  try {
    fn();
    fehler++;
    console.log("FEHLER (kein Fehler geworfen):", text);
  } catch (e) {
    if (teil && !e.message.includes(teil)) {
      fehler++;
      console.log(`FEHLER (falsche Meldung bei ${text}):`, e.message);
    }
  }
};
const nachkomma = (x) => {
  const s = String(Math.round(x * 1e9) / 1e9);
  return s.includes(".") ? s.split(".")[1].length : 0;
};
const nah = (a, b, tol = 1e-9) =>
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

/* ---------- Fälle aller Solver ---------- */
const FAELLE = [
  ["dreieck", null, { a: 3, b: 4, c: 5 }],
  ["dreieck", null, { a: 5, b: 6, gamma: 50 }],
  ["dreieck", null, { c: 7, alpha: 40, beta: 65 }],
  ["dreieck", null, { a: 5, b: 6, alpha: 50 }],
  ["dreieck", null, { a: 6, ha: 4, b: 5 }],
  ["viereck", "quadrat", { a: 5 }],
  ["viereck", "rechteck", { a: 6, b: 4 }],
  ["viereck", "raute", { a: 5, alpha: 60 }],
  ["viereck", "raute", { e: 6, f: 8 }],
  ["viereck", "parallelogramm", { a: 6, b: 4, alpha: 70 }],
  ["viereck", "drachen", { a: 4, b: 6, beta: 100 }],
  ["viereck", "gleichschenkliges-trapez", { a: 8, c: 4, alpha: 65 }],
  ["viereck", "allgemein", { a: 7, b: 5, alpha: 80, beta: 100, gamma: 90 }],
  ["viereck", "allgemein", { a: 5, b: 4, c: 3, d: 4, alpha: 70 }],
  ["viereck", "allgemein", { a: 6, b: 3.61, beta: 33.69, c: 3.16, d: 5 }],
  ["viereck", "allgemein", { a: 8, b: 7, c: 4, e: 8, alpha: 62 }],
  [
    "viereck",
    "allgemein",
    {
      a: 7,
      b: 5,
      c: 4,
      d: 6,
      alpha: 49.66,
      beta: 100,
      gamma: 74.96,
      delta: 135.38,
      e: 9.28,
      f: 5.53,
    },
  ],
  ["koerper", "wuerfel", { a: 3 }],
  ["koerper", "wuerfel", { V: 27 }],
  ["koerper", "quader", { a: 2, b: 3, c: 4 }],
  ["koerper", "quader", { a: 2, b: 3, V: 24 }],
  ["koerper", "pyramide", { a: 4, b: 6, h: 5 }],
  ["koerper", "pyramide", { a: 4, b: 6, s: 6 }],
  ["koerper", "kegel", { r: 3, h: 4 }],
  ["koerper", "kegel", { r: 3, V: 40 }],
  ["koerper", "zylinder", { r: 3, h: 4 }],
  ["koerper", "hohlzylinder", { r: 2, R: 3, h: 4 }],
  ["koerper", "kegelstumpf", { r: 2, R: 4, h: 3 }],
  ["koerper", "pyramidenstumpf", { a1: 6, b1: 4, a2: 3, b2: 2, h: 4 }],
  ["koerper", "pyramidenstumpf", { a1: 6, a2: 3, h: 4 }],
  ["koerper", "pyramidenstumpf", { A1: 24, A2: 6, h: 4 }],
  ["koerper", "kugel", { r: 3 }],
  [
    "koerper",
    "prisma",
    { h: 5, a: 3, b: 4, c: 5 },
    { grundflaeche: "dreieck" },
  ],
  ["koerper", "prisma", { h: 5, a: 5, alpha: 60 }, { grundflaeche: "raute" }],
  [
    "koerper",
    "prisma",
    { h: 4, a: 8, c: 4, hG: 3 },
    { grundflaeche: "gleichschenkliges-trapez" },
  ],
];
const rechne = (fig, typ, masse, opt) =>
  fig === "dreieck"
    ? Tri.berechneDreieck(masse, opt)
    : fig === "viereck"
      ? Quad.berechneViereck(typ, masse, opt)
      : Solid.berechneKoerper(typ, masse, opt);
const KENN = ["umfang", "flaecheninhalt", "volumen", "oberflaecheninhalt"];

for (const [fig, typ, masse, extra] of FAELLE) {
  const name = `${fig}/${typ || "-"} ${JSON.stringify(masse)}`;
  const exakt = rechne(fig, typ, masse, { rundung: "exakt", ...extra });
  for (const modus of ["exakt", "durchgehend", "zwischen"]) {
    const r = rechne(fig, typ, masse, { rundung: modus, ...extra });
    ok(
      r.figur === fig && r.typ === (typ || fig) && Array.isArray(r.groessen),
      `${name} [${modus}]: figur/typ/groessen`,
    );
    ok(
      r.loesungen.length === r.anzahlLoesungen &&
        r.eindeutig === (r.anzahlLoesungen === 1),
      `${name}: loesungen/eindeutig`,
    );
    ok(
      !/undefined|NaN|\[object/.test(r.html + r.kurzHtml),
      `${name} [${modus}]: kaputtes HTML`,
    );
    ok(
      r.kurzHtml.length > 0 && r.kurzschritte.length > 0,
      `${name}: Kurzlösungsweg vorhanden`,
    );
    ok(
      r.html.length > r.kurzHtml.length - 60,
      `${name}: ausführlich nicht kürzer als kurz`,
    );
    r.loesungen.forEach((l, i) => {
      for (const g of l.groessen) {
        ok(
          g.bezeichnung.includes(g.symbol) &&
            !g.bezeichnung.startsWith(`${g.schluessel} `),
          `${name}: Beschriftung für ${g.schluessel}`,
        );
      }
      const kenn = KENN.filter((k) => l[k] !== undefined);
      ok(
        kenn.length >= 1 &&
          kenn.every((k) => Number.isFinite(l[k]) && l[k] > 0),
        `${name}: Kennzahlen endlich und positiv`,
      );
      const ex = exakt.loesungen[i];
      if (ex)
        for (const k of kenn) {
          const tol =
            modus === "exakt" ? 1e-9 : modus === "zwischen" ? 2e-3 : 5e-2; // durchgehend: grob
          ok(
            nah(l[k], ex[k], tol),
            `${name} [${modus}]: ${k} ${l[k]} weicht von exakt ${ex[k]} ab`,
          );
        }
      if (modus === "durchgehend") {
        for (const k of kenn)
          ok(
            nachkomma(l[k]) <= 2,
            `${name}: ${k}=${l[k]} hat mehr als 2 Stellen`,
          );
        for (const [k, w] of Object.entries(l.masse))
          if (!(k in l.gegeben) && typeof w === "number")
            ok(
              nachkomma(w) <= 2,
              `${name}: Maß ${k}=${w} hat mehr als 2 Stellen`,
            );
      }
      if (modus === "zwischen") {
        for (const k of kenn)
          ok(
            nachkomma(l[k]) <= 2,
            `${name}: Endergebnis ${k}=${l[k]} hat mehr als 2 Stellen`,
          );
        for (const [k, w] of Object.entries(l.masse))
          if (!(k in l.gegeben) && typeof w === "number")
            ok(
              nachkomma(w) <= 4,
              `${name}: Zwischenwert ${k}=${w} hat mehr als 4 Stellen`,
            );
      }
      // Kurzlösungsweg enthält jede Kennzahl als hervorgehobene Zeile
      ok(
        (l.kurzHtml.match(/class="res"/g) || []).length >=
          kenn.filter((k) => !(k === "volumen" && "V" in l.gegeben)).length,
        `${name}: Kurzlösungsweg zeigt nicht alle Endergebnisse`,
      );
      for (const [k, w] of Object.entries(l.masse)) {
        const givenAlias =
          k === "seitenkante"
            ? "s"
            : k === "mantellinie"
              ? "s"
              : k === "grundflaecheUnten"
                ? "A1"
                : k === "grundflaecheOben"
                  ? "A2"
                  : null;
        if (
          typeof w === "number" &&
          !Object.prototype.hasOwnProperty.call(l.gegeben, k) &&
          !(
            givenAlias &&
            Object.prototype.hasOwnProperty.call(l.gegeben, givenAlias)
          )
        ) {
          ok(
            typeof l.kurzLoesungsweg[k] === "string" &&
              l.kurzLoesungsweg[k].length > 0,
            `${name}: berechnete Größe ${k} hat einen Kurzlösungsweg`,
          );
        }
      }
    });
  }
}

/* ---------- Mehrere Lösungen ---------- */
ok(
  Tri.berechneDreieck({ a: 5, b: 6, alpha: 50 }).anzahlLoesungen === 2,
  "SsW liefert zwei Dreiecke",
);
ok(
  Quad.berechneViereck("allgemein", { a: 8, b: 7, c: 4, e: 8, alpha: 62 })
    .anzahlLoesungen === 2,
  "Viereck a,b,c,e,α liefert zwei Vierecke (SsW im Teildreieck)",
);
wirft(
  () =>
    Tri.berechneDreieck(
      { a: 5, b: 6, alpha: 50 },
      { mehrdeutigErlaubt: false },
    ),
  "nicht eindeutig",
  "SsW ohne mehrdeutigErlaubt",
);
ok(
  Solid.berechneKoerper(
    "prisma",
    { h: 5, a: 5, b: 6, alpha: 50 },
    { grundflaeche: "dreieck" },
  ).anzahlLoesungen === 2,
  "Prisma mit SsW-Dreieck liefert zwei Prismen",
);

/* ---------- Rundung: bekannte Zahlen ---------- */
{
  const e = Solid.berechneKoerper(
    "zylinder",
    { r: 3.3, h: 4.1 },
    { rundung: "exakt" },
  );
  const d = Solid.berechneKoerper(
    "zylinder",
    { r: 3.3, h: 4.1 },
    { rundung: "durchgehend" },
  );
  const z = Solid.berechneKoerper(
    "zylinder",
    { r: 3.3, h: 4.1 },
    { rundung: "zwischen" },
  );
  ok(nah(e.volumen, Math.PI * 3.3 * 3.3 * 4.1), "exakt: V = π r² h");
  ok(
    d.volumen ===
      Base.runde(d.masse.grundflaeche === undefined ? d.volumen : d.volumen, 2),
    "durchgehend: V hat 2 Stellen",
  );
  ok(
    z.volumen === 140.27 && e.volumen > 140.2 && e.volumen < 140.3,
    "zwischen: V gerundet auf 2 Stellen",
  );
  ok(
    Base.fmtZahl(1.005, 2) === "1,01" && Base.fmtZahl(2.5, 2) === "2,5",
    "Rundung kaufmännisch, ohne Nullen am Ende",
  );
}

/* ---------- Dichte und Masse ---------- */
{
  const g = Solid.berechneKoerper("wuerfel", { a: 3, dichte: 19.32 });
  ok(
    g.koerpermasse === 521.64 && g.einheit.masse === "g",
    "Würfel aus Gold: 521,64 g",
  );
  const mm = Solid.berechneKoerper(
    "wuerfel",
    { a: 30, dichte: 19.32 },
    { einheit: { laenge: "mm" } },
  );
  ok(
    mm.koerpermasse === 521.64 && mm.html.includes("0,001"),
    "Umrechnung mm³ → cm³ im Lösungsweg",
  );
  const kg = Solid.berechneKoerper(
    "kugel",
    { r: 1, dichte: 7850 },
    { rundung: "exakt", einheit: { laenge: "dm", dichte: "kg/m³" } },
  );
  ok(
    Math.abs(kg.koerpermasse - 32.89) < 0.01 && kg.einheit.masse === "kg",
    "Kugel Stahl: kg über m³-Umrechnung",
  );
  ok(
    Solid.berechneKoerper(
      "prisma",
      { h: 5, a: 3, b: 4, c: 5, dichte: 2.7 },
      { grundflaeche: "dreieck" },
    ).koerpermasse === 81,
    "Prisma mit Dichte",
  );
  ok(
    Solid.berechneKoerper("quader", { a: 2, b: 3, V: 24, dichte: 1 })
      .koerpermasse === 24,
    "Masse bei gegebenem Volumen",
  );
  ok(
    !Object.hasOwn(Solid.berechneKoerper("wuerfel", { a: 3 }), "koerpermasse"),
    "ohne Dichte keine Masse",
  );
  ok(
    Solid.stoffe.some((s) => s.name === "Gold" && s.dichte === 19.3),
    "Stoffliste enthält Gold",
  );
  wirft(
    () => Solid.berechneKoerper("wuerfel", { a: 2, dichte: -1 }),
    "größer als 0",
    "negative Dichte",
  );
  wirft(
    () =>
      Solid.berechneKoerper(
        "wuerfel",
        { a: 2, dichte: 1 },
        { einheit: { dichte: "g/l" } },
      ),
    "Dichteeinheit",
    "unbekannte Dichteeinheit",
  );
  wirft(
    () =>
      Solid.berechneKoerper(
        "kugel",
        { r: 0.1, dichte: 7850 },
        { einheit: { laenge: "m", dichte: "kg/m³" } },
      ),
    "Rundung",
    "Volumen rundet auf 0",
  );
}

/* ---------- Formeln im Kurzlösungsweg und in der Übersicht ---------- */
{
  const formelGroessen = new Set([
    "volumen",
    "oberflaecheninhalt",
    "koerpermasse",
    "grundflaeche",
    "grundflaecheOben",
    "grundflaecheUnten",
    "grundflaecheAussen",
    "grundflaecheInnen",
    "ringflaeche",
  ]);
  const gleichung = (schritte, symbol) =>
    schritte
      .flatMap((s) => s.elemente)
      .find(
        (el) =>
          el.typ === "gleichung" && Base.plain(el.links) === Base.plain(symbol),
      );
  const pruefeFormeln = (r, name) => {
    for (const g of r.groessen.filter(
      (g) => formelGroessen.has(g.schluessel) && !g.gegeben,
    )) {
      const ausfuehrlich = gleichung(r.schritte, g.symbol);
      const kurz = gleichung(r.kurzschritte, g.symbol);
      const formel = Base.plain(ausfuehrlich.zeilen[0].ausdruck);
      ok(
        kurz?.zeilen.length === 3 &&
          Base.plain(kurz.zeilen[0].ausdruck) === formel,
        `${name}: ${g.schluessel} beginnt im Kurzlösungsweg mit der Formel`,
      );
      ok(
        Base.plain(r.kurzLoesungsweg[g.schluessel]).startsWith(
          `${Base.plain(g.symbol)} = ${formel} = `,
        ),
        `${name}: ${g.schluessel} beginnt in der Übersicht mit der Formel`,
      );
    }
  };
  for (const [typ, meta] of Object.entries(Solid.typen)) {
    if (typ === "prisma") continue;
    pruefeFormeln(Solid.berechne(typ, { ...meta.beispiel, dichte: 2 }), typ);
  }
  for (const [grundflaeche, meta] of Object.entries(Solid.grundflaechenTypen)) {
    pruefeFormeln(
      Solid.berechne(
        "prisma",
        { ...meta.beispiel, h: 5, dichte: 2 },
        { grundflaeche },
      ),
      `Prisma mit ${grundflaeche}`,
    );
  }
  const gegeben = Solid.berechne(
    "quader",
    { V: 3, dichte: 2 },
    { loesungFuer: ["koerpermasse"] },
  );
  ok(
    gegeben.kurzLoesungsweg.volumen === undefined,
    "Für gegebenes Volumen gibt es keine Berechnung",
  );
  ok(
    Base.plain(gegeben.kurzLoesungsweg.koerpermasse).startsWith("m = ρ · V = "),
    "Massenformel auch bei gegebenem Volumen",
  );
}

/* ---------- Farben für eingesetzte Werte ---------- */
{
  const berechnet = Solid.berechne("pyramide", { a: 4, b: 6, h: 4 });
  const gegeben = Solid.berechne("pyramide", { a: 4, b: 6, ha: 5 });
  for (const [result, klasse] of [
    [berechnet, "ks"],
    [gegeben, "kg"],
  ]) {
    const text = result.kurzLoesungsweg.seitenflaeche1;
    ok(
      text.startsWith("A<sub>1</sub> = "),
      "Formelzeichen A₁ links bleibt neutral",
    );
    ok(
      text.includes(`<span class="${klasse}">h<sub>a</sub></span>`) &&
        text.includes(`<span class="${klasse}">5\u00A0cm</span>`),
      "Symbol und eingesetzte Seitenhöhe verwenden ihre Rollenfarbe",
    );
    ok(
      text.endsWith("= 10\u00A0cm²"),
      "Ergebnis der Seitenfläche bleibt neutral",
    );
  }
}

/* ---------- Optionen und Eingaben ---------- */
wirft(
  () => Tri.berechneDreieck({ a: 3, b: 4, c: 5 }, { foo: 1 }),
  "Unbekannte Option",
  "unbekannte Option",
);
wirft(
  () =>
    Solid.berechneKoerper("kegel", { r: 3, h: 4 }, { grundflaeche: "raute" }),
  "nur für das Prisma",
  "grundflaeche bei Kegel",
);
wirft(
  () => Tri.berechneDreieck({ a: 3, b: 4, c: 5 }, { rundung: "schnell" }),
  "rundung",
  "ungültige Rundung",
);
wirft(
  () => Tri.berechneDreieck({ a: 3, b: 4, x: 5 }),
  "nicht vorgesehen",
  "unbekanntes Feld",
);
wirft(
  () => Tri.berechneDreieck({ a: 1, b: 1, c: 5 }),
  "Dreiecksungleichung",
  "Dreiecksungleichung",
);
wirft(
  () => Quad.berechneViereck("raute", { a: 5, alpha: 60, h: 3 }),
  "überbestimmt",
  "Raute überbestimmt",
);
wirft(
  () => Quad.berechneViereck("kreis", { a: 5 }),
  "Unbekanntes Viereck",
  "unbekanntes Viereck",
);
wirft(
  () => Solid.berechneKoerper("kegel", { r: 3, s: 2 }),
  "Mantellinie",
  "Kegel s < r",
);
wirft(
  () => Solid.berechneKoerper("kegel", { r: 3 }),
  "Unvollständige",
  "Kegel unvollständig",
);
wirft(
  () => Solid.berechneKoerper("kugel", { r: -1 }),
  "größer als 0",
  "negativer Radius",
);
wirft(
  () => Solid.berechneKoerper("prisma", { h: 5, a: 3 }, {}),
  "Grundfläche",
  "Prisma ohne Grundfläche",
);
ok(
  Solid.berechneKoerper("wuerfel", { a: "3,5 cm" }).masse.a === 3.5,
  "Zahl aus Text mit Komma und Einheit",
);
ok(
  Tri.berechneDreieck({ al: 50, be: 60, c: 5 }).gegeben.alpha === 50,
  "Alias al → alpha",
);
ok(
  Solid.berechneKoerper(
    "wuerfel",
    { a: 2 },
    { einheit: { laenge: "m" } },
  ).html.includes("m³"),
  "Einheit m → m³",
);

/* ---------- Allgemeines Viereck: Teildreiecke, Diagonale, Gegenprobe (Zufall) ---------- */
{
  const R = Math.PI / 180,
    rnd = (a, b) => a + Math.random() * (b - a);
  const kr = (o, a, b) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const kreuzt = (a, b, c, d) =>
    kr(a, b, c) * kr(a, b, d) < 0 && kr(c, d, a) * kr(c, d, b) < 0;
  const flaeche = (P) => {
    let F = 0;
    for (let i = 0; i < 4; i++) {
      const n = P[(i + 1) % 4];
      F += P[i][0] * n[1] - n[0] * P[i][1];
    }
    return F / 2;
  };
  function zufall() {
    // einfaches Viereck (konvex oder konkav) mit allen 10 Werten
    for (;;) {
      const P = [0, 1, 2, 3].map(() => [rnd(0, 10), rnd(0, 10)]);
      if (flaeche(P) < 0) P.reverse();
      if (
        kreuzt(P[0], P[1], P[2], P[3]) ||
        kreuzt(P[1], P[2], P[3], P[0]) ||
        flaeche(P) < 5
      )
        continue;
      const w = {},
        S = ["a", "b", "c", "d"],
        W = ["alpha", "beta", "gamma", "delta"];
      for (let i = 0; i < 4; i++) {
        const V = P[i],
          N = P[(i + 1) % 4],
          Pr = P[(i + 3) % 4];
        w[S[i]] = Math.hypot(N[0] - V[0], N[1] - V[1]);
        let it =
          (Math.atan2(Pr[1] - V[1], Pr[0] - V[0]) -
            Math.atan2(N[1] - V[1], N[0] - V[0])) %
          (2 * Math.PI);
        if (it < 0) it += 2 * Math.PI;
        w[W[i]] = it / R;
      }
      w.e = Math.hypot(P[2][0] - P[0][0], P[2][1] - P[0][1]);
      w.f = Math.hypot(P[3][0] - P[1][0], P[3][1] - P[1][1]);
      if (Math.min(w.a, w.b, w.c, w.d) < 0.8) continue;
      return w;
    }
  }
  const KEYS = [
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
  ];
  let gel = 0,
    konkav = 0,
    volle = 0,
    volleOk = 0;
  for (let i = 0; i < 700; i++) {
    const w = zufall();
    const ks = [...KEYS]
      .sort(() => Math.random() - 0.5)
      .slice(0, 5 + Math.floor(Math.random() * 3));
    let r;
    try {
      r = Quad.berechneViereck(
        "allgemein",
        Object.fromEntries(ks.map((k) => [k, w[k]])),
        { rundung: "exakt" },
      );
    } catch (e) {
      continue;
    }
    gel++;
    if (Math.max(w.alpha, w.beta, w.gamma, w.delta) > 180) konkav++;
    for (const l of r.loesungen) {
      ok(
        ["AC", "BD"].includes(l.diagonale),
        "Ergebnis nennt die benutzte Diagonale",
      );
      for (const k of ks)
        ok(
          Math.abs(l.masse[k] - w[k]) <=
            (k.length > 2 && k !== "e" ? 0.05 : 0.01 * Math.max(1, w[k])),
          `Angabe ${k} bleibt erhalten`,
        );
      let x = 0,
        y = 0,
        h = 0,
        u = 0;
      const S = ["a", "b", "c", "d"],
        W = ["beta", "gamma", "delta", "alpha"];
      const px = [0],
        py = [0];
      for (let j = 0; j < 4; j++) {
        x += l.masse[S[j]] * Math.cos(h);
        y += l.masse[S[j]] * Math.sin(h);
        px.push(x);
        py.push(y);
        u += l.masse[S[j]];
        h += (180 - l.masse[W[j]]) * R;
      }
      ok(
        Math.hypot(x, y) < (ks.length === 5 ? 1e-6 : 1.5e-2) * u,
        "nachgezeichnetes Viereck schließt sich",
      );
      let F = 0;
      for (let j = 0; j < 4; j++) F += px[j] * py[j + 1] - px[j + 1] * py[j];
      ok(
        nah(Math.abs(F) / 2, l.flaecheninhalt, ks.length === 5 ? 1e-6 : 3e-2),
        "Fläche = Summe der Teilflächen = Nachzeichnung",
      );
      ok(
        ks.includes("e") ||
          nah(
            l.masse.e,
            Math.hypot(px[2], py[2]),
            ks.length === 5 ? 1e-6 : 1.5e-2,
          ),
        "Diagonale e stimmt",
      );
    }
    // alle 10 Werte, auf 2 Stellen gerundet (wie aus einer Zeichnung abgelesen)
    volle++;
    try {
      Quad.berechneViereck(
        "allgemein",
        Object.fromEntries(KEYS.map((k) => [k, Math.round(w[k] * 100) / 100])),
      );
      volleOk++;
    } catch (e) {
      /* entartete Fälle */
    }
  }
  ok(
    gel > 150 && konkav > 40,
    `genug (konkave) Vierecke gelöst: ${gel}/${konkav}`,
  );
  ok(
    volleOk / volle > 0.85,
    `Volleingabe (10 gerundete Werte) wird in über 85 % der Fälle gelöst: ${volleOk}/${volle}`,
  );

  const k = Quad.berechneViereck(
    "allgemein",
    { a: 6, b: 3.61, beta: 33.69, c: 3.16, d: 5 },
    { diagonale: "AC" },
  );
  ok(
    k.diagonale === "AC" && k.masse.gamma > 180,
    "konkaves Viereck: überstumpfer Winkel γ an der Diagonale A–C",
  );
  ok(
    k.html.includes("Teildreieck ABC") && k.html.includes("Teildreieck ACD"),
    "Lösungsweg enthält beide Teildreiecke",
  );
  ok(
    /A.*=.*A.*\+.*A/.test(Base.plain(k.kurzHtml)) &&
      !/Teildreieck ABC: Umfang/.test(Base.plain(k.kurzHtml)),
    "Kurzweg ohne unnötigen Teildreiecks-Umfang",
  );
  ok(
    Quad.berechneViereck("allgemein", { a: 5, b: 4, c: 3, d: 4, alpha: 70 })
      .diagonale === "BD",
    "automatische Wahl: a,b,c,d,α → Diagonale B–D",
  );
  wirft(
    () =>
      Quad.berechneViereck(
        "allgemein",
        { a: 5, b: 4, c: 3, d: 4, alpha: 70 },
        { diagonale: "AC" },
      ),
    "andere Diagonale",
    "Diagonale A–C reicht nicht",
  );
  wirft(
    () =>
      Quad.berechneViereck(
        "allgemein",
        { a: 5, b: 4, c: 3, d: 4, beta: 250 },
        { diagonale: "AC" },
      ),
    "überstumpf",
    "überstumpfes β bei Diagonale A–C",
  );
  wirft(
    () => Quad.berechneViereck("allgemein", { a: 5, b: 4, c: 3, d: 4 }),
    "mindestens 5",
    "zu wenige Angaben",
  );
  wirft(
    () =>
      Quad.berechneViereck("allgemein", {
        a: 5,
        b: 4,
        c: 3,
        d: 4,
        e: 1.1,
        f: 20,
      }),
    "widersprechen",
    "widersprüchliche Diagonalen",
  );
  wirft(
    () =>
      Quad.berechneViereck(
        "allgemein",
        { a: 5, b: 4, c: 3, d: 4, alpha: 70 },
        { diagonale: "x" },
      ),
    "diagonale",
    "ungültige Diagonale",
  );
  wirft(
    () =>
      Quad.berechneViereck("raute", { a: 5, alpha: 60 }, { diagonale: "AC" }),
    "allgemeine",
    "diagonale bei Raute",
  );
  ok(
    Solid.berechneKoerper(
      "prisma",
      { h: 4, a: 7, b: 5, beta: 100, c: 4, d: 6 },
      { grundflaeche: "allgemein", diagonale: "AC" },
    ).volumen > 0,
    "Prisma mit allgemeinem Viereck als Grundfläche",
  );
}

for (const [diagonale, winkel, teile] of [
  ["AC", { beta: 90 }, ["ABC", "ACD"]],
  ["BD", { alpha: 90 }, ["ABD", "BCD"]],
]) {
  const prisma = Solid.berechne(
    "prisma",
    { a: 5, b: 4, c: 5, d: 4, h: 7, ...winkel },
    { grundflaeche: "allgemein", diagonale, loesungFuer: ["volumen"] },
  );
  const rechnung = prisma.schritte
    .flatMap((s) => s.elemente)
    .filter((el) => el.typ === "gleichung");
  for (const el of rechnung) {
    ok(
      el.schluessel && el.kurz.schluessel === el.schluessel,
      "Kurzschritt zur Gleichung " + el.schluessel,
    );
    ok(
      prisma.formeln[el.schluessel]?.zeilen.length === 1,
      "Einzelformel für " + el.schluessel,
    );
  }
  teile.forEach((teil, i) =>
    ok(
      rechnung.find((el) => el.schluessel === "flaeche" + (i + 1))
        ?.teilflaeche === teil,
      "Gleich große Teildreiecke sind eindeutig zugeordnet " + teil,
    ),
  );
  ok(
    rechnung.at(-1).abhaengigkeiten.includes("grundflaeche"),
    "Volumen benötigt Grundfläche",
  );
  ok(
    prisma.formeln.oberflaecheninhalt &&
      !rechnung.some((el) => el.schluessel === "oberflaecheninhalt"),
    "Tabellenformeln unabhängig vom gewählten Rechenweg",
  );
}

console.log(
  fehler === 0
    ? `Alle ${gesamt} Prüfungen bestanden.`
    : `${fehler} von ${gesamt} Prüfungen fehlgeschlagen.`,
);
const aluminium = Solid.stoffe.find((s) => s.name === "Aluminium");
const dichte = Solid.stoffdichte(aluminium, "kg/m³");
const wuerfel = Solid.berechne(
  "wuerfel",
  { a: 1, dichte },
  { einheit: { laenge: "m" } },
);
ok(wuerfel.koerpermasse === 2700, "Stoffdichte in kg/m³");
const stumpf = Solid.berechne("pyramidenstumpf", { h: 4, A1: 25, A2: 9 });
ok(
  stumpf.groessen.find((g) => g.schluessel === "grundflaecheUnten").gegeben,
  "A1 ist als gegebene Grundfläche markiert",
);
ok(
  stumpf.groessen.find((g) => g.schluessel === "grundflaecheOben").einheit ===
    "cm²",
  "Einheit der oberen Grundfläche",
);
const wasserstoff = Solid.stoffe.find((s) => s.name === "Wasserstoff");
ok(
  wasserstoff.einheit === "kg/m³" && wasserstoff.dichte === 0.0899,
  "Gasdichte hat die Einheit der Wertetafel",
);
ok(
  Math.abs(Solid.stoffdichte(wasserstoff, "g/cm³") - 0.0000899) < 1e-14,
  "Gasdichte in g/cm³",
);
ok(
  !Solid.stoffe.some((s) => s.name === "Benzin"),
  "Stoffe mit Dichtespannweite entfallen",
);
const direkteOberflaeche = Solid.berechne(
  "pyramide",
  { a: 6, b: 8, ha: 5, hb: Math.sqrt(18) },
  { direkteFormel: true, loesungFuer: ["oberflaecheninhalt"] },
);
const direkt = direkteOberflaeche.schritte
  .flatMap((s) => s.elemente)
  .filter((e) => e.typ === "gleichung");
ok(
  direkt.length === 1 && direkt[0].abhaengigkeiten.join(",") === "a,b,ha,hb",
  "Pyramidenoberfläche lässt sich mit gegebenen Seitenhöhen direkt einsetzen",
);
const ausKoerperhoehe = Solid.berechne(
  "pyramide",
  { a: 6, b: 8, h: 12 },
  { direkteFormel: true, loesungFuer: ["oberflaecheninhalt"] },
);
const reihenfolge = ausKoerperhoehe.schritte
  .flatMap((s) => s.elemente)
  .filter((e) => e.typ === "gleichung")
  .map((e) => e.schluessel);
ok(
  reihenfolge.join(",") === "ha,hb,oberflaecheninhalt",
  "Seitenhöhen vor der Pyramidenoberfläche berechnen",
);
process.exit(fehler === 0 ? 0 : 1);
