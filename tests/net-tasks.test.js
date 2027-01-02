import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ performance });
ctx.window = ctx;
for (const path of [
  "js/utils.js",
  "js/solver/net-solver.js",
  "js/renderer/net-renderer.js",
  "generator/task-types.js",
  "generator/tasks.js",
  "quiz-auto/grading.js",
])
  vm.runInContext(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    ctx,
    { filename: path },
  );

const { MTGNetSolver: S, MTGNetRenderer: R, quizAutoGrading: G } = ctx;
test("Flache Animation und SVG verwenden dieselben Flächen", () => {
  assert.equal(S.varianten("Würfel").length, 11);
  assert.equal(S.varianten("Quader").length, 11);
  assert.equal(S.names.length, 6);
  for (const name of Object.keys(S.types)) {
    for (const base of name === "Prisma" ? Object.keys(S.bases) : ["Dreieck"]) {
      S.varianten(name).forEach((_, variant) => {
        const net = S.berechne(name, { base, variant });
        const parts = net.model(1);
        assert.ok(
          parts.every((p) => p.points.every(([, , z]) => Math.abs(z) < 1e-8)),
        );
        const svg = R.zeichneAlsSvg(net);
        assert.doesNotMatch(svg, /NaN|Infinity|undefined|<image/);
        const count = parts.some((p) => p.skin)
          ? 1 + parts.filter((p) => p.radius).length
          : parts.length;
        assert.equal(svg.match(/<(polygon|circle) /g).length, count);
      });
    }
  }
});
test("Körpernetz mit genau einer kleinen Grafik und sechs Antwortmöglichkeiten", () => {
  for (let i = 0; i < 6; i++) {
    vm.runInContext("Math.random=()=>" + (i + 0.5) / 6, ctx);
    const t = ctx.createTask("koerper", 5, { mode: "quiz", variant: "netz" });
    assert.equal(t.answer.value, S.names[i]);
    assert.equal(t.answer.choices.length, 6);
    for (const name of t.answer.choices) {
      assert.doesNotMatch(name, /stumpf/);
      assert.equal(G.isCorrect(t.answer, name), name === S.names[i]);
    }
    assert.equal(t.textDisplay.match(/<svg /g).length, 1);
    assert.match(t.textDisplay, /width="148" height="108"/);
    const sheet = ctx.createTask("koerper", 5, { variant: "netz" });
    assert.match(sheet.textPrint, /<svg /);
    assert.equal(sheet.solution, t.answer.value);
  }
});
test("Ecken, Kanten und Flächen der angebotenen Körper", () => {
  const counts = new Map([
    ["Würfel", [8, 12, 6]],
    ["Quader", [8, 12, 6]],
    ["dreiseitiges Prisma", [6, 9, 5]],
    ["fünfseitiges Prisma", [10, 15, 7]],
    ["dreiseitige Pyramide", [4, 6, 4]],
    ["quadratische Pyramide", [5, 8, 5]],
    ["Zylinder", [0, 2, 3]],
    ["Kegel", [1, 1, 2]],
    ["Kugel", [0, 0, 1]],
  ]);
  const seen = new Set();
  for (let i = 0; i < counts.size; i++) {
    ["Ecken", "Kanten", "Flächen"].forEach((label, j) => {
      const draws = [(j + 0.5) / 3, (i + 0.5) / counts.size];
      ctx.draw = () => draws.shift() ?? 0;
      vm.runInContext("Math.random = draw", ctx);
      const t = ctx.createTask("koerper", 5, { mode: "quiz", variant: "anzahl" });
      assert.ok(t.textDisplay.includes(label));
      const body = t.textDisplay.match(/ hat eine? (.+?)\?/)[1];
      const row = counts.get(body);
      assert.ok(row, t.textDisplay);
      seen.add(body + label);
      assert.equal(t.answer.value, row[j]);
      assert.ok(G.isCorrect(t.answer, String(row[j])));
      assert.ok(!G.isCorrect(t.answer, String(row[j] + 1)));
    });
  }
  assert.equal(seen.size, counts.size * 3);
});
