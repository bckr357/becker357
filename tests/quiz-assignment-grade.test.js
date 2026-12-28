import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const context = vm.createContext({});
const catalogSource = readFileSync(
  new URL("../generator/task-types.js", import.meta.url),
  "utf8",
);
context.window = context;
vm.runInContext(catalogSource, context);
const catalog = context.MTGTaskTypes;

test("Quiz assignments use the catalogue for every class grade", () => {
  for (const grade of [3, 5, 6, 7, 8, 9, 10, 11, 12, 13]) {
    const classId = grade < 5 ? "3GS" : grade + "a";
    const key = grade < 5 ? "grundschule" : "klasse" + Math.min(grade, 10);
    const available = new Set(catalog.forGrade("quiz", key));
    assert.equal(available.has("winkelsaetze"), grade >= 6);
    for (const type of Object.keys(catalog.definitions)) {
      if (available.has(type)) {
        assert.equal(
          catalog.validateQuizAssignment(type, grade, classId),
          grade < 5 ? "GS" : grade,
        );
      } else {
        assert.throws(() =>
          catalog.validateQuizAssignment(type, grade, classId),
        );
      }
    }
  }
});

test("Missing or inconsistent class grades and unknown types are rejected", () => {
  for (const [grade, classId] of [
    [null, "6a"],
    [6, "3GS"],
    [3, "6a"],
    [14, "14a"],
    [6, ""],
  ]) {
    assert.throws(() =>
      catalog.validateQuizAssignment("winkelsaetze", grade, classId),
    );
  }
  assert.throws(() => catalog.validateQuizAssignment("unbekannt", 6, "6a"));
});
