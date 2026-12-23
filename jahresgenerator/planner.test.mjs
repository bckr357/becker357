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

const grouped = {
  standard: ["fixed"], excluded: [], count: 6, size: 4, sheets: 60, seed: 42,
  groups: [
    { name: "Written", exact: true, types: ["a", "b"] },
    { name: "Geometry", exact: false, types: ["c", "d", "e"] },
  ],
};
const keys = ["fixed", "a", "b", "c", "d", "e", "x", "y", "z"];
const plan = (changes = {}, available = keys) =>
  scope.planYear({ ...grouped, ...changes }, available).pages;
const pages = plan();
assert.deepEqual(pages, plan());
for (const page of pages) {
  assert.equal(new Set(page).size, 4);
  assert.equal(page.filter(k => ["a", "b"].includes(k)).length, 1);
  assert.ok(page.filter(k => ["c", "d", "e"].includes(k)).length <= 1);
}
for (const k of ["a", "b", "x", "y", "z"])
  assert.equal(pages.filter(p => p.includes(k)).length, 30);
for (const k of ["c", "d", "e"])
  assert.equal(pages.filter(p => p.includes(k)).length, 10);
assert.throws(() => plan({ size: 1 }), /Pflichtgruppen/);
assert.throws(() => plan({ size: 7, count: 7 }), /Gruppen/);
assert.throws(() => plan({}, ["fixed", "x", "y", "z"]), /Written/);
assert.throws(() => plan({ size: 2, weights: { fixed: 0 } }), /Zusatzaufgaben/);
assert.ok(plan({ size: 2 }, ["fixed", "a"]).every(p => p.includes("a")));
console.log("Gruppenregeln geprueft.");

const releaseConfig = { ...grouped, sheets: 20 };
const releases = { later: 8, latest: 15, excludedNew: 0 };
const released = scope.planYear(releaseConfig, keys, releases).pages;
assert.deepEqual(released, scope.planYear(releaseConfig, keys, releases).pages);
for (const [i, page] of released.entries()) {
  assert.equal(new Set(page).size, 4);
  assert.equal(page.filter(k => ["a", "b"].includes(k)).length, 1);
  assert.ok(page.filter(k => ["c", "d", "e"].includes(k)).length <= 1);
  for (const [key, start] of Object.entries(releases)) {
    if (!start || i + 1 < start) assert.ok(!page.includes(key));
  }
}
assert.ok(released.some(page => page.includes("later")));
assert.ok(released.some(page => page.includes("latest")));
