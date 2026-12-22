import test from "node:test";
import assert from "node:assert/strict";
import "../js/solver/probability-solver.js";
import "../js/renderer/tree-renderer.js";

const s = globalThis.MTGProbabilitySolver,
  r = globalThis.MTGTreeRenderer;
const d = s.berechne("urne", s.typen.urne.beispiel);

test("Aufgabe und Lösung aus demselben Ergebnis", () => {
  const vorher = JSON.stringify(d);
  const aufgabe = r.zeichneAlsSvg(d, { rechnungen: false, verdeckt: ["0"] });
  assert.match(aufgabe, />\?<\/text>/);
  assert.doesNotMatch(aufgabe, /P\(/);
  assert.match(r.zeichneAlsSvg(d), /P\(R, R\)/);
  assert.match(r.zeichneAlsTexSvg(d), /\\frac\{3\}\{5\}/);
  assert.equal(JSON.stringify(d), vorher);
});

test("Dynamische Höhe und 64 Endknoten", () => {
  const gross = s.berechne("frei", {
    ergebnisse: Array(4).fill({ anzahl: 1 }),
    zuege: 3,
    zuruecklegen: true,
  });
  const svg = r.zeichneAlsSvg(gross, { abstand: 140 });
  assert.match(svg, /height="8898"/);
  assert.equal(svg.match(/data-pfad=/g).length, 64);
});

test("Freitext wird maskiert, Farben werden validiert", () => {
  const frei = s.berechne("frei", {
    ...s.typen.frei.beispiel,
    ergebnisse: [{ name: "<x>&", anzahl: 1 }],
  });
  for (const svg of [r.zeichneAlsSvg(frei), r.zeichneAlsTexSvg(frei)]) {
    assert.doesNotMatch(svg, /<x>/);
    assert.match(svg, /&lt;x&gt;&amp;/);
  }
  assert.throws(() => r.zeichneAlsSvg(d, { farben: ['"'] }));
});
