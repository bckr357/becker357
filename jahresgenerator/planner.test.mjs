import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const scope = {};
runInNewContext(
  readFileSync(new URL("./planner.js", import.meta.url), "utf8"),
  scope,
);
function check(n, slots, sheets, seed, pairBaseline = 0) {
  const pool = Array.from({ length: n }, (_, i) => i);
  const available = ["always", "never", ...pool];
  const config = {
    standard: ["always"],
    excluded: ["never"],
    count: slots + 3,
    size: slots + 1,
    sheets,
    seed,
  };

  const { pages } = scope.planYear(config, available);
  assert.deepEqual(pages, scope.planYear(config, available).pages);
  const freq = Array(n).fill(0),
    last = [];
  for (const [i, page] of pages.entries()) {
    assert.equal(page.length, slots + 1);
    assert.equal(new Set(page).size, page.length);
    assert.equal(page[0], "always");
    assert(!page.includes("never"));
    for (const k of page.slice(1)) {
      freq[k]++;
      if (last[k] != null && n >= 2 * slots) {
        const gap = i - last[k],
          delta = Number(n % slots === 0);
        assert(
          gap >= Math.max(2, Math.floor(n / slots) - delta) &&
            gap <= Math.ceil(n / slots) + delta,
        );
      }
      last[k] = i;
    }
    if (i)
      assert.equal(
        page.filter((k) => pages[i - 1].includes(k)).length,
        1 + Math.max(0, 2 * slots - n),
      );
  }
  if (n) assert(Math.max(...freq) - Math.min(...freq) <= 1);
  if (pairBaseline) {
    const pairs = (rows) =>
      new Set(
        rows.flatMap((row) =>
          row
            .slice(1)
            .flatMap((x) => row.filter((y) => x < y).map((y) => x * n + y)),
        ),
      ).size;
    assert(pairs(pages) > pairBaseline);
    assert.equal(
      new Set(pages.map((row) => row.slice(1).sort().join())).size,
      sheets,
    );
  }
}
// Gemessene Paaranzahlen des ersten 30-Blatt-Tests für Klasse 6 bis 10.
for (const [n, k, baseline] of [
  [21, 9, 147],
  [29, 8, 203],
  [37, 7, 215],
  [43, 7, 237],
  [44, 7, 250],
])
  for (let seed = 0; seed < 10; seed++) check(n, k, 30, seed, baseline);
for (let n = 0; n <= 15; n++)
  for (let k = 0; k <= n; k++) check(n, k, 18, n + k);
console.log("Verteilung, Abstände, Paare und Reproduzierbarkeit geprüft.");
