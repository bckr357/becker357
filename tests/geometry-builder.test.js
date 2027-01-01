import test from "node:test";
import assert from "node:assert/strict";
import "../js/solver/solver-base.js";
import "../js/solver/line-solver.js";
import "../js/solver/triangle-solver.js";
import "../js/solver/quadrilateral-solver.js";
import "../js/solver/circle-solver.js";
import "../js/solver/solid-solver.js";
import "../js/renderer/renderer-base.js";
import "../js/renderer/line-renderer.js";
import "../js/renderer/triangle-renderer.js";
import "../js/renderer/quadrilateral-renderer.js";
import "../js/renderer/circle-renderer.js";
import "../js/renderer/solid-renderer.js";
import "../js/geometrie-aufgaben.js";
import "../js/geometrie-ausgabe.js";
import "../generator/geometry-builder.js";

const builder = globalThis.MTGGeometryBuilder;
test("Geometrie-Baukasten erzeugt alle Vorlagen einschließlich der Prismengrundflächen", () => {
  for (const { id, typ } of builder.figures) {
    for (const gf of typ === "prisma"
      ? Object.keys(builder.bases)
      : ["dreieck"]) {
      const task = builder.generate(builder.defaults(id, gf));
      assert.match(task.textPrint, /<svg /, id);
      assert.match(task.textPrint, /class="mtg-r-tex-inner"/, id);
      assert.match(task.solution, /geo-step/, id);
      assert.doesNotMatch(task.solution + task.textPrint, /undefined|NaN/, id);
      const restored = JSON.parse(JSON.stringify(task.geometry));
      const table = builder.generate({ ...restored, mode: "table" });
      assert.deepEqual(table.geometry.values, task.geometry.values);
      assert.match(table.solution, /Gesucht/);
      assert.match(table.solution, /Gegeben/);
    }
  }
});
test("Rechtwinkliges Dreieck mit eigenen Werten und mehreren Zielen", () => {
  const config = {
    ...builder.defaults("dreieck-0"),
    manual: true,
    values: { a: "3,0", b: "4" },
    goals: ["c", "flaecheninhalt"],
    draw: false,
    mode: "table",
  };
  const task = builder.generate(config);
  assert.match(task.textPrint, /γ = 90°/);
  assert.doesNotMatch(task.textPrint, /<svg/);
  assert.match(task.solution, /5\s*cm/);
  assert.match(task.solution, /6\s*cm²/);
  const long = builder.generate({ ...config, mode: "long" });
  assert.equal(long.textPrint, task.textPrint);
  assert.match(long.solution, /class="eq"/);
  assert.doesNotMatch(long.solution, /<h2/);
  assert.throws(() => builder.generate({ ...config, goals: ["a"] }));
});
test("Eingabevarianten, Masse und fehlende Maße", () => {
  const config = {
    ...builder.defaults(),
    given: ["d", "h"],
    goals: ["koerpermasse"],
    material: "Aluminium",
  };
  const task = builder.generate(config);
  assert.match(task.textPrint, /Aluminium/);
  assert.match(task.textPrint, /d = /);
  assert.throws(() => builder.generate({ ...config, given: ["r"] }));
  const circle = builder.generate({
    ...builder.defaults("kreis-kreis"),
    given: ["A"],
    goals: ["umfang"],
  });
  assert.match(circle.textPrint, /A = /);
});

test("Beschriftungen nutzen MathJax und zeigen nur gegebene Maße", () => {
  const config = {
    ...builder.defaults(),
    manual: true,
    values: { r: 3, h: 5 },
    fontSize: 32,
    offsets: { "r#0": { x: 17.5, y: -8 } },
  };
  const labels = (mode) => {
    const task = builder.generate({ ...config, labels: mode });
    const copy = builder.generate(JSON.parse(JSON.stringify(task.geometry)));
    assert.equal(copy.textPrint, task.textPrint);
    assert.match(
      copy.textPrint,
      /data-label="r#0" transform="translate\(17\.5 -8(?:\.0)?\)"/,
    );
    assert.match(copy.textPrint, /font-size:32px/);
    return [...copy.textPrint.matchAll(/class="mtg-r-tex-inner">(.+?)<\/div>/g)]
      .map((m) => m[1])
      .join(" ");
  };
  assert.doesNotMatch(labels("name"), /cm/);
  assert.match(labels("value"), /3.*cm/);
  assert.doesNotMatch(labels("value"), /=/);
  assert.match(labels("both"), /r = 3/);
  const triangle = builder.generate({
    ...builder.defaults("dreieck-0"),
    labels: "both",
    manual: true,
    values: { a: 3, b: 4 },
  });
  assert.doesNotMatch(triangle.textPrint, /c = 5/);
});

test("Die Zeichnungsbreite bleibt beim Bearbeiten erhalten", () => {
  const task = builder.generate({ ...builder.defaults(), width: 65 });
  const copy = builder.generate(JSON.parse(JSON.stringify(task.geometry)));
  assert.match(
    copy.textPrint,
    /class="geo-text".*class="geo-sketch" style="width:65%"/,
  );
  assert.equal(copy.textPrint, copy.textDisplay);
  const plain = builder.generate({ ...task.geometry, draw: false });
  assert.doesNotMatch(plain.textPrint, /geo-task|geo-sketch/);
});
