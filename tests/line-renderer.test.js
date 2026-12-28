import assert from "node:assert/strict";
import "../js/solver/solver-base.js";
import "../js/solver/line-solver.js";
import "../js/renderer/renderer-base.js";
import "../js/renderer/line-renderer.js";

const R = MTGLineRenderer;
const svg = R.zeichneAlsSvg;
const versatz = (seed) => ({ zeichnungsversatz: { aktiv: true, seed } });
for (const [typ, meta] of Object.entries(MTGLineSolver.typen)) {
  const e = MTGLineSolver.berechne(typ, meta.beispiel);
  const vorher = JSON.stringify(e);
  const bild = svg(e);
  const skizze = svg(e, versatz(7));
  assert.equal(svg(e, versatz(7)), skizze);
  assert.notEqual(skizze, svg(e, versatz(42)), typ);
  assert.notEqual(skizze, bild);
  assert.equal(svg(e, { zeichnungsversatz: { aktiv: false, seed: 42 } }), bild);
  assert.doesNotMatch(bild + skizze, /NaN|undefined|Infinity|foreignObject/);
  assert.match(R.zeichneAlsTexSvg(e), /foreignObject/);
  for (const key of meta.zeichenmasse) {
    const label = 'data-label="' + key + '#0"';
    assert.ok(bild.includes(label), typ + " " + key);
    assert.ok(skizze.includes(label));
    assert.ok(!svg(e, { beschriftungen: { [key]: false } }).includes(label));
  }
  for (const optionen of [{}, versatz(7), versatz(42)]) {
    const linien = [
      ...svg(e, optionen).matchAll(
        /<line class="mtg-r-bogen"[^>]*y1="([^"]+)"[^>]*y2="([^"]+)"/g,
      ),
    ];
    assert.ok(
      linien.some(([, y1, y2]) => Math.abs(y1 - y2) < 1e-8),
      typ,
    );
  }
  assert.equal(JSON.stringify(e), vorher);
}
const p = MTGLineSolver.berechne("parallelen", { alpha: 55 });
function innenradius(schriftgroesse, stil = {}, winkelradien = {}) {
  const bild = svg(p, {
    stil: { schriftgroesse, ...stil },
    winkelradien,
    einzelnamen: { alpha: false },
    winkelbeschriftung: { alpha: { abstand: "innen" } },
  });
  return Number(bild.match(/ A([\d.]+) /)[1]);
}
assert.ok(innenradius(20) > innenradius(12));
assert.equal(innenradius(20, { winkelradius: 30 }), 30);
assert.equal(innenradius(20, { winkelradius: 30 }, { alpha: 47 }), 47);
assert.throws(() => svg(p, { parallelenabstand: 1 }));
assert.throws(() => svg(p, { parallelenlaenge: 601 }));
function geraden(bild) {
  return [
    ...bild.matchAll(
      /<line class="mtg-r-bogen"[^>]*x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/g,
    ),
  ].map(([, ...punkte]) => punkte.map(Number));
}
const laenge = ([x1, y1, x2, y2]) => Math.hypot(x2 - x1, y2 - y1);
function pruefeBogenenden(bild, typ) {
  const linien = geraden(bild);
  const boegen = [
    ...bild.matchAll(/d="M([^,]+),([^ ]+) A[^"]+? 0 0 0 ([^,]+),([^"]+)"/g),
  ];
  assert.ok(boegen.length, typ);
  for (const [, x, y, u, v] of boegen) {
    for (const [px, py] of [
      [x, y],
      [u, v],
    ]) {
      assert.ok(
        linien.some(([a, b, c, d]) => {
          const t =
            ((px - a) * (c - a) + (py - b) * (d - b)) /
            ((c - a) ** 2 + (d - b) ** 2);
          const f = Math.max(0, Math.min(1, t));
          return Math.hypot(px - a - f * (c - a), py - b - f * (d - b)) < 1e-6;
        }),
        `${typ} Bogenende ${px}, ${py}`,
      );
    }
  }
}
for (const [typ, meta] of Object.entries(MTGLineSolver.typen)) {
  if (["strahlensatz", "sanduhr"].includes(typ)) continue;
  const e = MTGLineSolver.berechne(typ, meta.beispiel);
  for (const optionen of [{}, versatz(7), versatz(42)]) {
    pruefeBogenenden(
      svg(e, {
        ...optionen,
        dreiecksueberstand: 0,
        stil: { winkelradius: 65 },
      }),
      typ,
    );
  }
}
const parallelen = svg(p, {
  parallelenabstand: 200,
  parallelenlaenge: 430,
  schnittgeradenueberstand: 45,
  schnittgeradenbeschriftung: false,
});
const [g, h, k] = geraden(parallelen);
assert.equal(laenge(g), 430);
assert.equal(laenge(h), 430);
assert.equal(h[1] - g[1], 200);
const hinweis = parallelen.match(/<text [^>]*y="([^"]+)"[^>]*>g ∥ h<\/text>/);
assert.equal(Number(hinweis[1]), (g[1] + h[1]) / 2);
assert.doesNotMatch(svg(p, { zeige: { ecken: false } }), /g ∥ h/);
assert.ok(
  Math.abs(laenge(k) - (200 / Math.sin((55 * Math.PI) / 180) + 90)) < 1e-8,
);
assert.doesNotMatch(parallelen, />k<\/text>/);
const kreuzung = MTGLineSolver.berechne("geradenkreuzung", { alpha: 55 });
const [grundgerade, schnittgerade] = geraden(
  svg(kreuzung, {
    ansicht: { breite: 640, hoehe: 244 },
    grundgeradenlaenge: 480,
    schnittgeradenlaenge: 230,
  }),
);
assert.equal(laenge(grundgerade), 480);
assert.ok(Math.abs(laenge(schnittgerade) - 230) < 1e-8);
assert.throws(() => svg(kreuzung, { schnittgeradenlaenge: 0 }));
assert.throws(() => svg(p, { schnittgeradenueberstand: -1 }));
const dreieck = MTGLineSolver.berechne("dreieck", { alpha1: 60, alpha2: 60 });
const schief = MTGLineSolver.berechne("dreieck", { alpha1: 25, alpha2: 70 });
pruefeBogenenden(
  svg(schief, {
    dreieckslaenge: 180,
    dreiecksueberstand: 0.5,
    winkelradien: { gamma2: 95 },
  }),
  "Dreieck mit großem Außenbogen",
);
for (let seed = 1; seed <= 50; seed++) {
  pruefeBogenenden(
    svg(schief, {
      ...versatz(seed),
      dreieckslaenge: 180,
      dreiecksueberstand: 0.5,
      ansicht: { rand: 20 },
      einzelnamen: { gamma1: false, beta2: false },
      winkelbeschriftung: {
        gamma1: { abstand: "innen" },
        beta2: { abstand: "innen" },
      },
      zeige: { werte: true, ecken: false },
    }),
    "Dreieck mit Versatz " + seed,
  );
}
const skizze = {
  dreieckslaenge: 30,
  dreiecksueberstand: 0.5,
  stil: { winkelradius: 50, linienbreite: 2 },
};
// Die verlängerten Geraden sind doppelt so lang wie die eigentlichen Seiten.
for (const linie of geraden(svg(dreieck, skizze))) {
  assert.ok(laenge(linie) / 2 > 100);
}
for (const linie of geraden(svg(dreieck, { ...skizze, dreieckslaenge: 180 }))) {
  assert.ok(Math.abs(laenge(linie) - 360) < 1e-8);
}
assert.equal(svg(dreieck, { dreieckslaenge: 0 }), svg(dreieck));
const m = MTGLineSolver.berechne("strahlensatz", {
  za: 4,
  za2: 6,
  zb: 5,
  ab: 3,
});
const points = [
  ...svg(m).matchAll(/<circle class="mtg-r-punkt" cx="([^"]+)" cy="([^"]+)"/g),
];
const dist = (i, j) =>
  Math.hypot(points[i][1] - points[j][1], points[i][2] - points[j][2]);
assert.ok(Math.abs(dist(1, 3) / dist(0, 1) - 3 / 4) < 0.002);
assert.ok(Math.abs(dist(2, 4) / dist(1, 3) - 1.5) < 0.002);
console.log("Geraden-Renderer bestanden.");

const eingabe = { za: 4, za2: 5.33, zb: 5, ab: 3 };
const exakt = MTGLineSolver.berechne("strahlensatz", eingabe, {
  rundung: "exakt",
});
const gerundet = MTGLineSolver.berechne("strahlensatz", eingabe, {
  rundung: "durchgehend",
  stellen: 0,
});
assert.equal(gerundet.groessen.find((g) => g.schluessel === "zb2").wert, 7);
assert.equal(gerundet.zeichnungsmasse.zb2, exakt.zeichnungsmasse.zb2);
const ohneLabel = {
  zeige: { seiten: false, ecken: false, bezeichnungen: false, werte: false },
};
assert.equal(svg(gerundet, ohneLabel), svg(exakt, ohneLabel));
assert.notEqual(svg(gerundet), svg(exakt));
