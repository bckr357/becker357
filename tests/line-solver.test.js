// node tests/line-solver.test.js
import assert from "node:assert/strict";
import "../js/solver/solver-base.js";
import "../js/solver/line-solver.js";
import "../js/solver/../geometrie-aufgaben.js";

const solver = globalThis.MTGLineSolver;
const opt = { formelsatz: "tex", rundung: "exakt" };
const werte = (e) =>
  Object.fromEntries(e.groessen.map((g) => [g.schluessel, g.wert]));
const loese = (typ, m, o = {}) => solver.berechne(typ, m, { ...opt, ...o });
let anzahl = 0;
assert.equal(Object.keys(solver.typen).length, 9);
for (const [typ, meta] of Object.entries(solver.typen)) {
  const basis = werte(loese(typ, meta.beispiel));
  assert.deepEqual(Object.keys(basis).sort(), [...meta.zeichenmasse].sort());
  const vorlage = geometrieAufgaben.geraden.find((v) => v.typ === typ);
  for (const variante of meta.varianten) {
    const m = Object.fromEntries(variante.map((k) => [k, basis[k]]));
    const r = loese(typ, m);
    assert.deepEqual(werte(r), basis, typ + " " + variante);
    assert.equal(r.anzahlLoesungen, 1);
    assert.doesNotMatch(r.html + r.kurzHtml, /NaN|undefined|\[object/);
    for (const g of r.groessen) {
      assert.equal(g.gegeben, variante.includes(g.schluessel));
      assert.equal(g.art, MTGSolverBase.artFuerFeld(g.schluessel));
      assert.ok(r.saetze[g.schluessel]);
      if (!g.gegeben) assert.match(r.kurzLoesungsweg[g.schluessel], /^\\\(/);
    }
    const { eingabe } = generiereExpertenWerte({
      solver,
      vorlage,
      variante,
      optionen: opt,
    });
    assert.deepEqual(Object.keys(eingabe), variante);
    const ziel = r.groessen.find((g) => !g.gegeben).schluessel;
    const auswahl = loese(typ, eingabe, {
      loesungFuer: [ziel],
      rundung: "durchgehend",
    });
    assert.deepEqual(
      auswahl.groessen.filter((g) => g.ziel).map((g) => g.schluessel),
      [ziel],
    );
    anzahl++;
  }
}
assert.deepEqual(werte(loese("geradenkreuzung", { beta: "115°" })), {
  alpha: 65,
  beta: 115,
  gamma: 65,
  delta: 115,
});
assert.equal(werte(loese("geradenkreuzung", { α: "65,5°" })).beta, 114.5);
assert.equal(werte(loese("parallelen", { gammaStrich: 70 })).alpha, 70);
assert.equal(
  werte(loese("dreieckBeweis", { beta3: 120, gamma2: 50 })).epsilon,
  70,
);
assert.equal(
  werte(loese("viereckParallel", { delta4: 65, beta2: 90 })).alpha1,
  65,
);
assert.equal(
  werte(loese("geradenbuendel", { gammaStrich: 80, betaStrich: 65 })).alpha,
  35,
);
const m = { za: 4, za2: 6, zb: 5, ab: 3 };
assert.equal(werte(loese("strahlensatz", m)).bb2, 2.5);
assert.equal(werte(loese("sanduhr", m)).bb2, 12.5);
assert.equal(werte(loese("sanduhr", { ...m, za2: 4 })).aa2, 8);
assert.throws(() => loese("strahlensatz", { ...m, za2: 4 }), /Parallelen/);
assert.throws(
  () => loese("strahlensatz", { ...m, ab: 9 }),
  /Dreiecksungleichung/,
);
assert.throws(() => loese("geradenkreuzung", { alpha: 180 }));
assert.throws(() => loese("geradenkreuzung", { alpha: "2 cm" }));
assert.throws(() => loese("dreieck", { alpha1: 45, beta1: 135 }));
assert.throws(() => loese("dreieck", { alpha1: 110, alpha2: 80 }));
assert.throws(() => loese("viereckParallel", { alpha1: 65, delta4: 65 }));
assert.throws(() =>
  loese("geradenkreuzung", { alpha: 65 }, { loesungFuer: ["unbekannt"] }),
);
console.log(
  anzahl + " Geradenvarianten, Kontrollwerte und Fehlerfälle bestanden.",
);

const gegebenesZiel = loese(
  "geradenkreuzung",
  { alpha: 65 },
  { loesungFuer: ["alpha"] },
);
assert.ok(
  gegebenesZiel.groessen.some(
    (g) => g.schluessel === "alpha" && g.gegeben && g.ziel,
  ),
);
assert.match(gegebenesZiel.hinweise.join(" "), /bereits gegeben/);
assert.match(gegebenesZiel.kurzHtml, /bereits gegeben/);
