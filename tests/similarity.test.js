import test from "node:test";
import assert from "node:assert/strict";
import "../js/solver/solver-base.js";
import "../js/solver/line-solver.js";
import "../js/solver/similarity-solver.js";
import "../js/renderer/renderer-base.js";
import "../js/renderer/similarity-renderer.js";
import "../js/geometrie-aufgaben.js";

const solver = MTGSimilaritySolver,
  renderer = MTGSimilarityRenderer;
const optionen = { rundung: "exakt", formelsatz: "tex" };
for (const [typ, meta] of Object.entries(solver.typen)) {
  test(typ + " – Eingabevarianten, Zielauswahl und Arbeitsblatt", () => {
    const vorlage = geometrieAufgaben.aehnlichkeit.find((v) => v.typ === typ);
    const generated = generiereGeometrieAufgabe({
      dom: "aehnlichkeit",
      solver,
      vorlage,
    });
    assert.equal(generated.bild.figur, "aehnlichkeit");
    assert.deepEqual(generated.ziele, vorlage.ziele);
    for (const variante of meta.varianten) {
      const ziel = meta.zeichenmasse.find((k) => !variante.includes(k));
      const { eingabe, ziele } = generiereGeometrieAufgabe({
        dom: "aehnlichkeit",
        vorlage,
        solver,
        variante,
        ziel,
        rundung: "exakt",
      });
      assert.deepEqual(ziele, [ziel]);
      assert.deepEqual(Object.keys(eingabe), variante);
      for (const key of meta.zeichenmasse.filter(
        (k) => !variante.includes(k),
      )) {
        const e = solver.berechne(typ, eingabe, {
          ...optionen,
          loesungFuer: [key],
        });
        assert.deepEqual(
          e.groessen.filter((g) => g.ziel).map((g) => g.schluessel),
          [key],
        );
        assert.ok(e.zeichnungsmasse[key] > 0);
        const before = JSON.stringify(e);
        const svg = renderer.zeichneAlsSvg(e, {
          zeige: { berechneteWerte: false },
        });
        const tex = renderer.zeichneAlsTexSvg(e.loesungen[0]);
        assert.match(svg, /mtg-r-svg--aehnlichkeit/);
        assert.match(tex, /foreignObject/);
        assert.doesNotMatch(svg + tex + e.html, /NaN|undefined|Infinity/);
        assert.equal(JSON.stringify(e), before);
      }
    }
  });
}
test("Faktoren, Einheiten und Rückrechnung", () => {
  const e = solver.berechneWuerfel({ a: "3 cm", bildA: 6 });
  assert.equal(e.k, 2);
  assert.equal(e.volumen, 27);
  assert.equal(e.bildVolumen, 216);
  assert.equal(e.groessen.find((g) => g.schluessel === "k").einheit, "");
  assert.equal(solver.berechneQuadrat({ a: 3, k: "0,5" }).bildFlaeche, 2.25);
  const d = solver.berechneDreieck({ a: 3, b: 4, c: 5, k: 2 });
  assert.equal(d.bildFlaeche, 24);
  assert.equal(d.bildUmfang, 24);
  assert.throws(() => solver.berechneDreieck({ a: 1, b: 2, c: 3, k: 2 }));
  assert.throws(() => solver.berechneWuerfel({ a: 1, k: "2 cm" }));
  assert.throws(() => solver.berechneWuerfel({ a: 1, k: 2, bildA: 3 }));
});
test("Gegenprobe ohne Parallelität", () => {
  const e = solver.berechneStrahlensatz({ za: 4, za2: 8, zb: 3, ab: 5 });
  const m = solver.strahlen(e.zeichnungsmasse, 1.5);
  assert.equal(m.zb2, 4.5);
  assert.equal(m.ab2, Math.hypot(8, 4.5));
  assert.equal(e.zeichnungsmasse.ab2, 10);
  assert.equal(solver.strahlen(e.zeichnungsmasse, 1.5, true).bb2, 7.5);
});
