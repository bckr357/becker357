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

test("Getrennte Schriftgrößen an Ästen und Blättern", () => {
  const o = { astSchrift: 15, pfadSchrift: 21, rechenSchrift: 17 };
  const svg = r.zeichneAlsSvg(d, o);
  assert.match(svg, /font-size="15" stroke=/);
  assert.ok(svg.includes('font-size="17"><tspan font-size="21">P(R, R)</tspan> = '));
  const tex = r.zeichneAlsTexSvg(d, o);
  assert.ok(tex.includes('font-size:17px"><span style="font-size:21px">'));
  assert.ok(tex.includes(')\\)</span><span style="margin-left:0.28em">\\( = '));
});

test("Astbrüche folgen der Position in MathJax und SVG", () => {
  for (const astPosition of [20, 50, 80]) {
    const o = { astPosition, astBruch: true, astSchrift: 16, rechnungen: false };
    const tex = r.zeichneAlsTexSvg(d, o);
    assert.match(tex, /\\frac\{3\}\{5\}/);
    const svg = r.zeichneAlsSvg(d, o);
    const x = 46 + 175 * astPosition / 100;
    assert.ok(svg.includes(`translate(${x} `));
    assert.ok(tex.includes(`<foreignObject x="${x - 8.8}"`));
    assert.doesNotMatch(svg, /foreignObject/);
  }
});

test("Druckmodus zeigt weiße Knoten mit größeren schwarzen Buchstaben", () => {
  for (const zeichne of [r.zeichneAlsSvg, r.zeichneAlsTexSvg]) {
    const svg = zeichne(d, { druckmodus: true });
    assert.match(svg, /<ellipse [^>]*fill="#fff" stroke="#000"/);
    assert.match(svg, /fill="#000" font-size="15">R<\/text>/);
    assert.doesNotMatch(svg, /#d62728/);
    assert.match(zeichne(d), /fill="#d62728"/);
  }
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
