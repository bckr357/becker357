import test from "node:test";
import assert from "node:assert/strict";
import "../js/solver/function-solver.js";
import "../js/renderer/function-renderer.js";
import "../generator/function-builder.js";
const S = globalThis.MTGFunctionSolver,
  R = globalThis.MTGFunctionRenderer,
  B = globalThis.MTGFunctionBuilder;

test("Jede angebotene Kombination aus Vorgabe und Einzelziel ist reproduzierbar", () => {
  for (const md of Object.keys(B.types)) {
    for (const second of md === "l" ? [true, false] : [false]) {
      for (const source of Object.keys(B.sourceOptions({ md }))) {
        const base = {
          md,
          source,
          second,
          b: 2,
          graph: false,
          analysis: false,
        };
        const { basic, properties } = B.options(base);
        for (const key of Object.keys({ ...basic, ...properties })) {
          const task = B.generate({ ...base, [key]: true });
          assert.doesNotMatch(
            task.textPrint + task.solution,
            /NaN|Infinity|undefined/,
          );
          assert.deepEqual(
            B.generate(JSON.parse(JSON.stringify(task.functionConfig))),
            task,
          );
          if (source === "match") {
            assert.match(task.textPrint, />A<\/text>/);
            assert.match(task.textPrint, />B<\/text>/);
          }
        }
      }
    }
  }
});

test("Umkehraufgabe, Scheitelpunkt und Nullstellen sind getrennt wählbar", () => {
  const q = { md: "q", a: 1, b: -4, c: 3, graph: false, analysis: false };
  const task = B.generate({ ...q, inverse: true, x: 1 });
  assert.match(task.solution, /x=1.*oder.*x=3/);
  assert.doesNotMatch(
    B.generate({ ...q, inverse: true, x: 2 }).solution,
    /oder/,
  );
  const vertex = B.generate({ ...q, source: "vertex", vertex: true });
  assert.match(vertex.textPrint, /Lies den Scheitelpunkt/);
  assert.doesNotMatch(vertex.solution, /Nullstelle/);
  assert.doesNotMatch(
    B.generate({ ...q, roots: true }).solution,
    /Scheitelpunkt/,
  );
});

test("Geraden, Punktprobe und Transformation berücksichtigen Sonderfälle", () => {
  const line = {
    graph: false,
    analysis: false,
    second: true,
    m: 2,
    plotHit: true,
  };
  assert.match(B.generate(line).solution, /kein Schnittpunkt/);
  assert.match(B.generate({ ...line, d: 1 }).solution, /unendlich/);
  assert.match(B.generate({ ...line, m: -1 }).textPrint, /<svg.*grafisch/);
  assert.match(
    B.generate({ manual: true, probe: true, testY: 5 }).solution,
    /ja\./,
  );
  assert.match(
    B.generate({ manual: true, probe: true, testY: 4 }).solution,
    /nein\./,
  );
  assert.match(
    B.generate({ transform: true, factor: -0.5, shift: -3 }).solution,
    /Spiegelung.*Stauchung.*unten/,
  );
});

test("Ablesen zeigt nur den Graphen und löst die Gleichung separat auf", () => {
  for (const md of Object.keys(B.types)) {
    const task = B.generate({ md, b: 2, readEquation: true, analysis: false });
    assert.equal(task.functionConfig.graph, false);
    assert.equal(task.textPrint, task.textDisplay);
    assert.match(task.textPrint, /<svg.*>f<\/text>/);
    assert.doesNotMatch(task.textPrint, /f\(x\)|Zeichne|NaN|Infinity/);
    assert.match(task.solution, /f\(x\)=/);
    assert.deepEqual(B.generate(task.functionConfig), task);
  }
  const pair = B.generate({ readEquation: true, second: true, table: true });
  assert.match(pair.textDisplay, />g<\/text>.*<table/);
  assert.match(pair.solution, /g\(x\)=-x \+ 4/);
});

test("Geraden, Schnittpunkt und vollständiger Lösungsweg ohne DOM", () => {
  const a = { a: 2, b: 1 },
    b = { a: -1, b: 7 };
  assert.deepEqual(S.lineIntersection(a, b), { x: 2, y: 5 });
  assert.equal(S.lineIntersection(a, a), null);
  assert.deepEqual(S.berechne("l", a, [1, 4]).werte, [3, 9]);
  assert.match(S.loesung("l", [a, b]), /S\\left\(2\\mid 5/);
  assert.equal(S.pruefe("l", a, S.parseF("x+x+1")).ok, true);
  assert.equal(S.pruefe("l", a, S.parseF("x+x+2")).ok, false);
  assert.equal(S.pruefe("l", a, S.parseF("2x+x/x")).ok, false);
});
test("Parabel behält Scheitel, Nullstellen und Werte beim Formwechsel", () => {
  const f = { a: 2, b: -8, c: 6, form: "g" };
  S.setQuadForm(f, "w");
  const result = S.berechne("q", f, [0, 1, 2]);
  assert.deepEqual(result.vertex, { x: 2, y: -2 });
  assert.deepEqual(result.roots.sort(), [1, 3]);
  assert.deepEqual(result.werte, [6, 0, -2]);
  assert.match(S.loesung("q", [f]), /Scheitelpunkt/);
});
test("Winkelmaß, Definitionslücken und unabhängige Optionen", () => {
  const deg = S.create({ unit: "deg" });
  const f = { a: 1, b: 1 };
  assert.equal(deg.berechne("s", f, [90]).werte[0], 1);
  assert.notEqual(S.berechne("s", f, [90]).werte[0], 1);
  assert.ok(Number.isNaN(S.berechne("p", { a: 1, n: -1 }, [0]).werte[0]));
  assert.equal(S.domainOf("z", { a: 1, type: "i" }).contains(-1), false);
});
test("SVG und TeX-SVG für alle sechs Funktionsarten", () => {
  for (const md of Object.keys(B.types)) {
    const result = S.berechne(md, {
      a: 1,
      b: 2,
      c: 1,
      n: -1,
      type: "i",
      show: true,
    });
    const svg = R.zeichneAlsSvg(result, {
      tri: true,
      zero: true,
      par: true,
      pts: [{ x: 1, y: 3 }],
    });
    assert.match(svg, /^<svg .*<path .*<\/svg>$/);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|foreignObject|<image/);
    assert.match(R.zeichneAlsTexSvg(result), /foreignObject/);
  }
});
test("Baukasten kombiniert Ziele, erhält Konfiguration und meldet Eingabefehler", () => {
  for (const md of Object.keys(B.types)) {
    const task = B.generate({
      md,
      manual: true,
      second: true,
      table: true,
      value: true,
      a: "1,5",
      b: 2,
      c: -2,
    });
    assert.match(task.textPrint, /<table/);
    assert.match(task.solution, /<svg/);
    assert.doesNotMatch(task.solution, /NaN|Infinity|undefined/);
    assert.deepEqual(
      B.generate(JSON.parse(JSON.stringify(task.functionConfig))),
      task,
    );
  }
  assert.throws(() => B.generate({ graph: false, analysis: false }), /Ziel/);
  assert.throws(() => B.generate({ md: "e", b: 1 }), /Basis/);
  assert.throws(() => B.generate({ a: "" }), /Zahlen/);
});
