import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

function generator() {
  const ctx = vm.createContext({});
  ctx.window = ctx;
  for (const file of ["js/utils.js", "generator/tasks.js"])
    vm.runInContext(
      readFileSync(new URL("../" + file, import.meta.url), "utf8"),
      ctx,
    );
  vm.runInContext(
    "let seed=357; Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296",
    ctx,
  );
  return ctx.createTask;
}

test("Würfel: alle günstigen Ergebnisse und zugehöriger Bruch", () => {
  const create = generator(),
    cases = new Set();
  for (let i = 0; i < 2000; i++) {
    const { textDisplay: q, solution: s } = create("wahrscheinlichkeiten", 9);
    const sum = q.match(/Augensumme (\d+)/);
    let list, total;
    if (sum) {
      total = 36;
      list = [];
      for (let a = 1; a <= 6; a++)
        for (let b = 1; b <= 6; b++)
          if (a + b === Number(sum[1])) list.push(`(${a}; ${b})`);
    } else if (q.includes("12-seitigen")) {
      total = 12;
      const limit = q.match(/größer als (\d+)/),
        divisor = q.match(/durch (\d+)/);
      list = Array.from({ length: 12 }, (_, i) => i + 1).filter((x) =>
        limit
          ? x > +limit[1]
          : divisor
            ? x % divisor[1] === 0
            : [2, 3, 5, 7, 11].includes(x),
      );
    } else continue;
    cases.add(q);
    assert.equal(s.split("<br>")[0], "Günstige Ergebnisse: " + list.join(", "));
    assert.ok(s.includes(String.raw`\dfrac{${list.length}}{${total}}`));
  }
  assert.equal(cases.size, 19);
});

test("Winkel: maßhaltige Schenkel, feste Dreiecke und verdeckte Lösungen", () => {
  const create = generator(),
    types = new Map(),
    classified = new Set(),
    angles = new Set();
  for (let i = 0; i < 1500; i++) {
    const {
      qualityData: { variant, result },
      textDisplay,
      textPrint,
      solution,
    } = create("winkel", 6);
    if (
      ["messen", "winkelart_erkennen", "dreiecksart_erkennen"].includes(variant)
    ) {
      for (const q of [textDisplay, textPrint]) {
        assert.match(q, /<svg/);
        assert.doesNotMatch(q, /°|spitz|stumpf|rechtwinklig/);
      }
    }
    if (variant === "dreiecksart_erkennen") {
      classified.add(result);
      assert.ok(solution.includes(result));
    }
    if (variant === "dreiecksart") {
      if (types.has(result)) assert.equal(types.get(result), solution);
      types.set(result, solution);
      assert.match(solution, /<svg/);
    }
    if (variant === "winkelart") angles.add(result);
    if (
      ["winkel", "messen", "winkelart", "winkelart_erkennen"].includes(variant)
    ) {
      const degrees = Number(solution.match(/>(\d+)°<\/text>/)[1]);
      const svg =
        variant === "messen" || variant === "winkelart_erkennen"
          ? textDisplay
          : solution;
      const [, x, y] = svg.match(/M112 0 L0 0 L([-\d.]+) ([-\d.]+)/);
      const actual = (360 + (Math.atan2(-y, x) * 180) / Math.PI) % 360;
      assert.ok(Math.abs(actual - degrees) < 0.001);
      if (variant === "messen" || variant === "winkel")
        assert.equal(degrees, result);
    }
  }
  assert.equal(types.size, 5);
  assert.equal(angles.size, 5);
  assert.deepEqual([...classified].sort(), [
    "rechtwinkliges",
    "spitzwinkliges",
    "stumpfwinkliges",
  ]);
});
