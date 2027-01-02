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
  gleichsetzen: "Gleichsetzungsverfahren",
  einsetzen: "Einsetzungsverfahren",
  addition: "Additionsverfahren",
};
const type = "lineare_gleichungssysteme";

for (const [variant, label] of Object.entries(methods)) {
  test(`${label}: Grundform nennt Verfahren und berechnet zwei ganze Zahlen`, () => {
    for (let index = 0; index < 200; index++) {
      const task = context.createTask(type, 8, { variant });
      assert.equal(task.punkte, 3);
      assert.match(task.textDisplay, new RegExp(label));
      assert.match(task.textDisplay, /\\begin\{cases\}/);
      assert.match(task.solution, /\\mathbb\{L\}=\\\{\(-?\d+\\mid -?\d+\)\\}/);
      assert.match(task.qualityData.result, /^-?\d+\|-?\d+$/);
      if (variant === "gleichsetzen") {
        const [, x, y] = task.solution.match(/\((-?\d+)\\mid (-?\d+)\)/);
        const equations = task.textDisplay.replace(/\s/g, "");
        const rows = [...equations.matchAll(/y=(-?\d*)x([+-]\d+)?(?=\\)/g)];
        assert.equal(rows.length, 2, task.textDisplay);
        for (const [, coefficient, constant] of rows) {
          const slope = coefficient === "-" ? -1 : Number(coefficient || 1);
          assert.equal(slope * Number(x) + Number(constant || 0), Number(y), task.textDisplay);
        }
      }
      assert.equal(task.qualityData.features.at(-1), "normal");
    }
  });

  test(`${label}: schwierige Form erfordert einen oder zwei Umformungsschritte`, () => {
    const counts = new Set();
    for (let index = 0; index < 500; index++) {
      const task = context.createTask(type, 8, { variant: `${variant}_umformen` });
      assert.equal(task.punkte, 4);
      const operationCount = (task.solution.match(/&&\|\\,/g) || []).length;
      assert.ok(operationCount === 1 || operationCount === 2);
      counts.add(operationCount);
      assert.equal(task.qualityData.features.at(-1), "umformen");
    }
    assert.deepEqual([...counts].sort(), [1, 2]);
  });
}

test("Freie Auswahl gibt kein Verfahren in der Aufgabe vor", () => {
  const task = context.createTask(type, 8, { variant: "frei" });
  assert.match(task.textDisplay, /Wähle ein geeignetes Verfahren/);
  assert.equal(task.punkte, 3);
  for (let i = 0; i < 10; i++) {
    const task = context.createTask("lineare_gleichungssysteme", 8, {
      variant: "frei",
    });
    assert.match(task.textDisplay, /Wähle ein geeignetes Verfahren/);
    assert.doesNotMatch(
      task.textDisplay,
      /Gleichsetzungs|Einsetzungs|Additionsverfahren/,
    );
    assert.ok(Object.hasOwn(methods, task.qualityData.variant));
  }
});

test("Der Katalog führt LGS ab Klasse 8 als einen Typ mit sieben Varianten", () => {
  const catalog = context.MTGTaskTypes;
  assert.deepEqual(
    Array.from(catalog.forGrade("calculator", "klasse8")).filter((key) =>
      key.startsWith(type),
    ),
    [type],
  );
  assert.equal(catalog.isAvailable(type, "calculator", "klasse7"), false);
  assert.equal(catalog.isAvailable(type, "default", "klasse8"), false);
  assert.equal(catalog.isAvailable(type, "quiz", "klasse8"), false);
  assert.deepEqual(Object.keys(catalog.variantChoices[type]), [
    "gleichsetzen",
    "gleichsetzen_umformen",
    "einsetzen",
    "einsetzen_umformen",
    "addition",
    "addition_umformen",
    "frei",
  ]);
});
