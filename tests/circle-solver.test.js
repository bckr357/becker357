/* circle-solver.test.js – Rückrechnungstest für den Kreis-Solver. Aufruf: node tests/circle-solver.test.js */
"use strict";
import "../js/solver/solver-base.js";
import "../js/solver/circle-solver.js";

const C = globalThis.MTGCircleSolver;
const PI = Math.PI;
let fehler = 0,
  zaehler = 0;
const ok = (bed, text) => {
  zaehler++;
  if (!bed) {
    fehler++;
    console.log("FEHLER:", text);
  }
};
const nah = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

// Wahre Werte je Figur (aus einem vollständigen Satz berechnet)
function wahr(figur, g) {
  if (figur === "kreis")
    return {
      r: g.r,
      d: 2 * g.r,
      umfang: 2 * PI * g.r,
      flaecheninhalt: PI * g.r ** 2,
    };
  if (figur === "kreisring") {
    const R = g.r + g.b;
    return {
      r: g.r,
      R,
      b: g.b,
      flaecheninhalt: PI * (R ** 2 - g.r ** 2),
      umfang: 2 * PI * (R + g.r),
      umfangAussen: 2 * PI * R,
      umfangInnen: 2 * PI * g.r,
    };
  }
  const b = (PI * g.r * g.alpha) / 180,
    A = (PI * g.r ** 2 * g.alpha) / 360;
  const t = {
    r: g.r,
    alpha: g.alpha,
    bogenlaenge: b,
    sehne: 2 * g.r * Math.sin(((g.alpha / 2) * PI) / 180),
    kreisumfang: 2 * PI * g.r,
    kreisflaeche: PI * g.r ** 2,
  };
  if (figur === "sektor") {
    t.flaecheninhalt = A;
    t.umfang = b + 2 * g.r;
  } else t.bogenlaenge = b;
  return t;
}
// Eingabeschlüssel je Variante → Schlüssel der wahren Werte
const EING = {
  r: "r",
  R: "R",
  b: null,
  alpha: "alpha",
  A: "flaecheninhalt",
  d: "d",
  u: "umfang",
};
const geben = (figur, w, k) =>
  k === "b" ? (figur === "kreisring" ? w.b : w.bogenlaenge) : w[EING[k]];

const FAELLE = {
  kreis: [{ r: 3 }, { r: 0.7 }],
  kreisring: [
    { r: 2, b: 1 },
    { r: 0.5, b: 4 },
  ],
  sektor: [
    { r: 5, alpha: 72 },
    { r: 5, alpha: 250 },
    { r: 1.2, alpha: 12 },
  ],
  bogen: [
    { r: 4, alpha: 90 },
    { r: 6, alpha: 300 },
  ],
};

for (const [figur, saetze] of Object.entries(FAELLE)) {
  const meta = C.typen[figur];
  for (const g of saetze) {
    const w = wahr(figur, g);
    for (const v of meta.varianten) {
      const eingabe = Object.fromEntries(v.map((k) => [k, geben(figur, w, k)]));
      const name = `${figur} ${JSON.stringify(g)} aus ${v.join("+")}`;
      let r;
      try {
        r = C.berechneKreisfigur(figur, eingabe, { rundung: "exakt" });
      } catch (e) {
        ok(false, `${name}: ${e.message}`);
        continue;
      }
      for (const g of r.groessen) {
        ok(
          g.bezeichnung.includes(g.symbol) &&
            !g.bezeichnung.startsWith(`${g.schluessel} `),
          `${name}: Beschriftung für ${g.schluessel}`,
        );
      }
      const alle = { ...r.masse, ...r };
      for (const [k, soll] of Object.entries(w))
        if (alle[k] !== undefined)
          ok(
            nah(alle[k], soll),
            `${name}: ${k} = ${alle[k]}, erwartet ${soll}`,
          );
      for (const k of meta.ziele)
        ok(typeof r[k] === "number", `${name}: Kennzahl ${k} fehlt`);
      for (const modus of ["exakt", "durchgehend", "zwischen"])
        for (const fs of ["html", "tex"]) {
          const x = C.berechneKreisfigur(figur, eingabe, {
            rundung: modus,
            formelsatz: fs,
          });
          ok(
            x.html.includes("<table") && x.kurzHtml.length > 0,
            `${name}: leerer Lösungsweg (${modus}, ${fs})`,
          );
          ok(
            (fs === "tex") === x.html.includes("\\("),
            `${name}: formelsatz ${fs}`,
          );
        }
    }
  }
}

for (const [figur, eingabe, bezeichnung, symbol] of [
  ["kreisring", { r: 2, R: 3 }, "Ringfläche", "A<sub>R</sub>"],
  ["sektor", { r: 5, alpha: 72 }, "Sektorfläche", "A<sub>S</sub>"],
]) {
  const berechnet = C.berechne(figur, eingabe, {
    rundung: "exakt",
    loesungFuer: ["flaecheninhalt"],
  });
  const gegeben = C.berechne(
    figur,
    { r: eingabe.r, A: berechnet.flaecheninhalt },
    { rundung: "exakt" },
  );
  for (const ergebnis of [berechnet, gegeben]) {
    const flaeche = ergebnis.groessen.find(
      (g) => g.schluessel === "flaecheninhalt",
    );
    ok(
      flaeche?.bezeichnung === `${bezeichnung} ${symbol}` &&
        flaeche.symbol === symbol,
      `${figur}: Bezeichnung und Symbol der Fläche`,
    );
  }
  ok(
    berechnet.kurzschritte.some((s) => s.titel === `${bezeichnung} ${symbol}`),
    `${figur}: Titel im Kurzlösungsweg`,
  );
}

// Fehlerfälle (deutsche Meldungen, kein stilles Ignorieren)
const wirft = (f, teil, text) => {
  try {
    f();
    ok(false, `${text}: kein Fehler`);
  } catch (e) {
    ok(e.message.includes(teil), `${text}: "${e.message}"`);
  }
};
wirft(
  () => C.berechneKreisfigur("kugel", {}),
  "Unbekannte Kreisfigur",
  "unbekannte Figur",
);
wirft(
  () => C.berechneKreis({ r: 3, d: 6 }),
  "überbestimmt",
  "überbestimmter Kreis",
);
wirft(() => C.berechneKreis({}), "Unvollständig", "leere Eingabe");
wirft(() => C.berechneKreis({ r: -1 }), "größer als 0", "negativer Radius");
wirft(() => C.berechneKreis({ x: 1 }), "nicht vorgesehen", "unbekanntes Feld");
wirft(
  () => C.berechneKreisring({ r: 3, R: 2 }),
  "Außenradius",
  "R kleiner als r",
);
wirft(
  () => C.berechneKreisring({ R: 2, b: 2 }),
  "Ringbreite",
  "b nicht kleiner als R",
);
wirft(
  () => C.berechneKreisring({ R: 2, A: 20 }),
  "Außenkreises",
  "Ringfläche zu groß",
);
wirft(
  () => C.berechneKreisring({ b: 2, A: 10 }),
  "größer sein als",
  "Ringfläche zu klein",
);
wirft(
  () => C.berechneSektor({ r: 2, b: 13 }),
  "360°",
  "Bogen länger als Kreisumfang",
);
wirft(
  () => C.berechneSektor({ r: 2, A: 13 }),
  "Kreisfläche",
  "Sektor größer als Kreis",
);
wirft(() => C.berechneSektor({ r: 2, alpha: 360 }), "360°", "Winkel 360°");
wirft(
  () => C.berechneBogen({ r: 2, alpha: 90 }, { rundung: "x" }),
  "rundung",
  "unbekannter Rundungsmodus",
);
// Aliase
const a = C.berechneSektor({ α: "72°", r: "5 cm" });
ok(nah(a.masse.alpha, 72) && nah(a.masse.r, 5), "Aliase und Texte");
const b = C.berechneKreis({ umfang: 20 }, { rundung: "exakt" });
ok(nah(b.masse.r, 20 / (2 * PI)), "Alias umfang");

console.log(
  fehler === 0
    ? `Alle ${zaehler} Prüfungen bestanden.`
    : `${fehler} von ${zaehler} Prüfungen fehlgeschlagen.`,
);
process.exit(fehler ? 1 : 0);
