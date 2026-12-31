import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const context = vm.createContext({ performance });
context.window = context;
for (const path of [
  "js/utils.js",
  "quiz-auto/grading.js",
  "generator/tasks-true-false.js",
  "generator/tasks.js",
  "generator/task-types.js",
]) {
  vm.runInContext(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    context,
    { filename: path },
  );
}

const blanks = (text) =>
  (text.match(/\\underline\{\\hspace\{1cm\}\}/g) ?? []).length;

test("Zahlenfolgen verwenden das Generator- und Quiz-Lückenschema", () => {
  for (const variant of [
    "add",
    "sub",
    "mul",
    "div",
    "add_sub",
    "add_mul",
    "mul_sub",
    "add_div",
  ]) {
    const worksheet = context.createTask("zahlenfolgen", 5, { variant });
    const quiz = context.createTask("zahlenfolgen", 5, {
      variant,
      mode: "quiz",
    });
    assert.equal(blanks(worksheet.textDisplay), 3, variant);
    assert.equal(blanks(quiz.textDisplay), 1, variant);
    assert.match(worksheet.textDisplay, /;\\; [^;]+\\\)$/);
    assert.equal(quiz.answer.kind, "number");
    assert.ok(Number.isInteger(quiz.answer.value), variant);
  }
});

test("Rechenzeichen können im Quiz ausgewertet werden", () => {
  for (let i = 0; i < 100; i++) {
    const task = context.createTask("rechenzeichen", 5, { mode: "quiz" });
    const aliases = {
      "+": ["+", "+"],
      "-": ["-", "–"],
      "\\cdot": ["*", "·"],
      ":": [":", "÷"],
    };
    for (const input of aliases[task.answer.value]) {
      assert.equal(context.quizAutoGrading.isCorrect(task.answer, input), true);
    }
  }
});

test("Zahlenmauern zeigen Spitze als Kontrolle und nutzen klassengerechte Zahlen", () => {
  for (const grade of [5, 6, 7, 10]) {
    for (let i = 0; i < 100; i++) {
      const task = context.createTask("zahlenmauern", grade);
      const numbers = [...task.solution.matchAll(/<text [^>]*>(-?\d+)<\/text>/g)]
        .map((match) => Number(match[1]));
      assert.equal(numbers.length, 6);
      assert.equal(
        numbers[5],
        numbers[0] + 2 * numbers[1] + numbers[2],
      );
      if (grade <= 6) assert.ok(numbers.every((value) => value >= 0));
      const shown = [...task.textDisplay.matchAll(/<text [^>]*>(-?\d+)<\/text>/g)]
        .map((match) => Number(match[1]));
      assert.equal(shown.at(-1), numbers[5]);
      assert.ok(shown.length >= 3 && shown.length <= 5);
    }
  }
});

test("Magische Quadrate bleiben klein beziehungsweise können ganze Zahlen enthalten", () => {
  for (const grade of [5, 7]) {
    let sawNegative = false;
    for (let i = 0; i < 100; i++) {
      const task = context.createTask("magische_quadrate", grade);
      const values = [...task.solution.matchAll(/<text [^>]*>(-?\d+)<\/text>/g)]
        .map((match) => Number(match[1]));
      const sum = values[0] + values[1] + values[2];
      assert.equal(values[3] + values[4] + values[5], sum);
      assert.equal(values[6] + values[7] + values[8], sum);
      assert.equal(values[0] + values[3] + values[6], sum);
      assert.equal(values[0] + values[4] + values[8], sum);
      if (values.some((value) => value < 0)) sawNegative = true;
      if (grade <= 6) {
        assert.ok(sum <= 45, `Summe ${sum} ist zu groß`);
        assert.ok(values.every((value) => value >= 0));
      }
    }
    if (grade >= 7) assert.ok(sawNegative);
  }
});

test("Neue Quiztypen sind ab Klasse 5 registriert", () => {
  for (const grade of [5, 6, 7]) {
    const types = context.MTGTaskTypes.forGrade("quiz", `klasse${grade}`);
    assert.ok(types.includes("zahlenfolgen"));
    assert.ok(types.includes("rechenzeichen"));
  }
});
