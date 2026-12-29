import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const context = { window: {} };
for (const name of ["task-types", "tasks-sachaufgaben"]) {
  runInNewContext(
    readFileSync(new URL(`../generator/${name}.js`, import.meta.url), "utf8"),
    context,
  );
}
const { MTGSachaufgaben: stories, MTGTaskTypes: catalog } = context.window;
const entries = Object.entries(stories.definitions);

test("Sachaufgaben folgen der Klassenstufe und haben eindeutige Link-IDs", () => {
  const ids = new Set(Object.values(context.window.MTGShareLinkTypeRegistry));
  for (const [key, story] of entries) {
    assert.ok(!ids.has(story.id));
    ids.add(story.id);
    assert.equal(stories.definitions[story.other].other, key);
    assert.notEqual(stories.definitions[story.other].multi, story.multi);
  }
  const counts = catalog.GRADES.map(
    (grade) =>
      entries.filter(
        ([, story]) =>
          !story.multi &&
          catalog.isAvailable(story.reference, "default", grade),
      ).length,
  );
  assert.deepEqual([...counts], [1, 3, 5, 8, 9, 9, 9]);
});

test("Einzelfragen und feste Teilaufgabenzahlen ohne Grafiken", () => {
  for (const [key, story] of entries) {
    const count = !story.multi
      ? 1
      : ["sach_prozent_teile", "sach_funktionen_teile"].includes(key)
        ? 3
        : 2;
    for (let i = 0; i < 50; i++) {
      const task = stories.create(key, {
        mode: i % 2 ? "standard" : "calculator",
      });
      assert.equal(task.textDisplay, task.textPrint);
      assert.doesNotMatch(
        task.textPrint + task.solution,
        /NaN|undefined|Infinity|<(?!br>)/,
      );
      assert.equal(task.solution.split("<br>").length, count);
      for (const line of task.solution.split("<br>")) assert.match(line, / = /);
      assert.equal(
        task.textPrint.split("<br>").length,
        count === 1 ? 1 : count + 1,
      );
      assert.equal(task.punkte, count);
    }
  }
});

test("Zwei aufeinanderfolgende Rabatte und Zuschuss nur auf die Unterkunft", () => {
  for (const random of [0, 0.99]) {
    context.Math = { floor: Math.floor, random: () => random };
    const task = stories.create("sach_prozent_teile", {});
    assert.equal(
      task.solution,
      random === 0
        ? "a) 2 · 24,00 € = 48,00 €<br>b) 48,00 € · 10 % = 4,80 €<br>c) 48,00 € − 4,80 € + 15,00 € = 58,20 €"
        : "a) 120,00 € · 30 % = 36,00 €<br>b) 120,00 € − 36,00 € = 84,00 €<br>c) 84,00 € · 90 % = 75,60 €",
    );
  }
});
