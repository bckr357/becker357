import assert from "node:assert/strict";
import "../js/solver/fraction-solver.js";
import "../js/renderer/fraction-renderer.js";
import { test } from "node:test";

const { generate, evaluate, issue, check, gcd } = BruchlaborTasks;

test("Zahlenstrahl im Bruchlabor erzeugt echte, unechte und gemischte Aufgaben", (t) => {
  const { generateNumberLine } = BruchlaborTasks;
  for (const [whole, mixed] of [
    [0, false],
    [1, true],
    [2, false],
  ]) {
    for (const level of [0, 1]) {
      const poolSize = level ? 198 : 45;
      const stub = t.mock.method(Math, "random", () => mixed ? 0.25 : 0.75);
      stub.mock.mockImplementationOnce(() => (whole + 0.5) / poolSize);
      const task = generateNumberLine(level);
      const { n, d, k } = task;
      assert.equal(Math.floor(n / d), whole);
      assert.notEqual(n % d, 0);
      assert.equal(task.mixed, mixed);
      assert.equal(check(task, n * k), "Richtig!");
      assert.notEqual(check(task, n * k - 1), "Richtig!");
      assert.notDeepEqual(generateNumberLine(level, task), task);
      const worksheetTask = generate("line", level);
      assert(worksheetTask.n < worksheetTask.d);
      stub.mock.restore();
    }
  }
});
for (const mode of [...BruchlaborTasks.range(0, 8), 16]) {
  for (let level = 0; level < 2; level++) {
    let previous;
    for (let i = 0; i < 10; i++) {
      const t = generate(mode, level, previous);
      assert.notDeepEqual(t, previous);
      previous = t;
      const { n, d, m, e, k } = t;
      assert(n > 0 && n < d && m > 0 && m < e && k > 0);
      assert.equal(issue(t, [12, 36][level]), "");
      const { num, den } = evaluate(t);
      const a = n / d,
        b = m / e;
      const expected =
        mode === 16
          ? a / b
          : [a, a, a, a + b, a - b, Math.sign(a - b), a * k, a / k, a * b][
              mode
            ];
      assert(Math.abs(num / den - expected) < 1e-10);
      if (mode !== 5) assert(num >= 0 && num < den);
      const g = mode <= 2 ? 1 : gcd(num, den);
      const answer =
        mode === 5 ? ["<", "=", ">"][num + 1] : num / g + "/" + den / g;
      assert.equal(check(t, answer), "Richtig!");
      assert.notEqual(check(t, "1+1"), "Richtig!");
    }
  }
}

for (const level of [0, 1]) {
  for (let mode = 9; mode <= 15; mode++) {
    let previous;
    for (let i = 0; i < 60; i++) {
      const t = generate(mode, level, previous);
      assert.notDeepEqual(t, previous);
      previous = t;
      const { n, d, k, items } = t;
      const g = gcd(n, d);
      const verify = (value) => assert.equal(check(t, value), "Richtig!");
      if (mode === 9) verify(n + "/" + d);
      if (mode === 10) {
        assert.equal(items.filter(([a, b]) => a * d === n * b).length, 1);
        verify(items.findIndex(([a, b]) => a * d === n * b));
      }
      if (mode === 11) {
        assert.equal(items.length, level ? 4 : 3);
        verify(
          items
            .map((_, j) => j)
            .sort(
              (a, b) => items[a][0] / items[a][1] - items[b][0] / items[b][1],
            ),
        );
      }
      if (mode === 12) verify(n * k);
      if (mode === 13) verify(d - n + "/" + d);
      if (mode === 14)
        [String(n * k), String(d * k), n / g + "/" + d / g].forEach(
          (value, j) => {
            t.variant = j;
            verify(value);
          },
        );
      if (mode === 15)
        BruchlaborTasks.conversions.forEach(([, to], j) => {
          t.variant = j;
          verify(
            {
              Bruch: n + "/" + d,
              Dezimalzahl: String(n / d).replace(".", ","),
              Prozent: (100 * n) / d + " %",
            }[to],
          );
        });
    }
  }
}
const example = { mode: 4, n: 1, d: 3, m: 1, e: 2, k: 2 };
assert(issue(example));
assert.equal(check({ ...example, e: 3 }, "0"), "Richtig!");
assert(issue({ ...example, mode: 3, n: 2 }));
assert(issue({ ...example, mode: 8, d: 12, e: 12 }));
assert.notEqual(check({ ...example, mode: 1 }, "1/3"), "Richtig!");
assert.notEqual(check({ ...example, mode: 3 }, "10/12"), "Richtig!");
assert.notEqual(check({ ...example, mode: 3 }, "5/0"), "Richtig!");
const { render } = MTGFractionRenderer;
for (const model of ["kreis", "streifen", "rechteck", "strecke"]) {
  const dashed = render(3, 6, { model, group: 3, columns: 2 });
  assert.equal(dashed.match(/stroke-dasharray/g).length, 4);
  assert.equal(
    render(3, 6, { model, crossFrom: 1 }).match(/#881b32/g).length,
    2,
  );
  const marked = render(1, 6, { model, marked: new Set([5]) });
  assert.equal(marked.match(/data-part/g).length, 6);
  assert(marked.includes("#51b6e8"));
  assert(!marked.includes("#ffa65b"));
}
console.log("Bruchlabor OK");
