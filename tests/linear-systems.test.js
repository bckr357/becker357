import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const context = vm.createContext({ performance });
context.window = context;
for (const path of [
  "js/utils.js",
  "generator/task-types.js",
  "generator/tasks.js",
]) {
  vm.runInContext(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    context,
    { filename: path },
  );
}

const methods = {
  lineare_gleichungssysteme_gleichsetzen: "Gleichsetzungsverfahren",
  lineare_gleichungssysteme_einsetzen: "Einsetzungsverfahren",
  lineare_gleichungssysteme_addition: "Additionsverfahren",
};

for (const [type, label] of Object.entries(methods)) {
  test(`${label}: Grundform nennt Verfahren und berechnet zwei ganze Zahlen`, () => {
    for (let index = 0; index < 200; index++) {
      const task = context.createTask(type, 8);
      assert.match(task.textDisplay, new RegExp(label));
      assert.match(task.textDisplay, /\\begin\{cases\}/);
      assert.match(task.solution, /\\mathbb\{L\}=\\\{\(-?\d+\\mid -?\d+\)\\}/);
      assert.match(task.qualityData.result, /^-?\d+\|-?\d+$/);
      assert.equal(task.qualityData.features.at(-1), "normal");
    }
  });

  test(`${label}: schwierige Form erfordert einen oder zwei Umformungsschritte`, () => {
    const transformedType = `${type}_umformen`;
    const counts = new Set();
    for (let index = 0; index < 500; index++) {
      const task = context.createTask(transformedType, 8);
      const operationCount = (task.solution.match(/&&\|\\,/g) || []).length;
      assert.ok(operationCount === 1 || operationCount === 2);
      counts.add(operationCount);
      assert.equal(task.qualityData.features.at(-1), "umformen");
    }
    assert.deepEqual([...counts].sort(), [1, 2]);
  });
}

test("Freie Auswahl gibt kein Verfahren in der Aufgabe vor", () => {
  const seenMethods = new Set();
  for (const method of ["gleichsetzen", "einsetzen", "addition"]) {
    const task = context.createTask("lineare_gleichungssysteme_frei", 8, {
      variant: method,
    });
    assert.match(task.textDisplay, /Wähle ein geeignetes Verfahren/);
    assert.doesNotMatch(
      task.textDisplay,
      /Gleichsetzungs|Einsetzungs|Additionsverfahren/,
    );
    assert.equal(task.qualityData.variant, method);
    seenMethods.add(method);
  }
  assert.equal(seenMethods.size, 3);
});
