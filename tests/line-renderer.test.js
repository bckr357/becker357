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
  assert.equal(JSON.stringify(e), vorher);
}
const p = MTGLineSolver.berechne("parallelen", { alpha: 55 });
assert.throws(() => svg(p, { parallelenabstand: 1 }));
assert.throws(() => svg(p, { parallelenlaenge: 601 }));
assert.notEqual(
  svg(p),
  svg(p, { parallelenabstand: 200, parallelenlaenge: 430 }),
);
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
