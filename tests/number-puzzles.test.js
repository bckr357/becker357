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

test("Maßstab ergibt in allen Varianten exakte Lösungen ohne Grafik", () => {
  for (const variant of ["bild", "original", "kleiner", "groesser"]) {
    for (const mode of ["default", "calculator", "quiz"]) {
      for (let i = 0; i < 50; i++) {
        const task = context.createTask("massstab", 5, { variant, mode });
        const text = task.textDisplay;
        assert.doesNotMatch(text + task.solution, /<(svg|img|table)/i);
        const numbers = text.match(/\d+/g).map(Number);
        const cm = text.includes("km") ? 100000 : 100;
        const [a, b, c] = numbers;
        const expected = {
          bild: (a * cm) / c,
          original: (a * c) / cm,
          kleiner: (b * cm) / a,
          groesser: (b * 10) / a,
        }[variant];
        assert.ok(Number.isInteger(expected) && expected > 0, text);
        assert.ok(task.solution.includes(String(expected)), text);
        if (mode === "quiz") assert.equal(task.answer.value, expected, text);
      }
    }
  }
});

test("kgV und ggT berücksichtigen die gewählte Variante in allen Modi", () => {
  for (const variant of ["kgv", "ggt"]) {
    for (const mode of ["default", "calculator", "quiz"]) {
      for (let i = 0; i < 50; i++) {
        const task = context.createTask("kgv_ggt", 5, { variant, mode });
        const [a, b] = task.textDisplay.match(/\d+/g).map(Number);
        assert.ok(a > 1 && a < b);
        const name = variant === "kgv" ? "kgV" : "ggT";
        assert.ok(task.textDisplay.includes(name));
        let expected = variant === "kgv" ? b : a;
        if (variant === "kgv") {
          while (expected % a) expected += b;
        } else {
          while (a % expected || b % expected) expected--;
        }
        assert.ok(
          task.solution.includes(
            name + "(" + a + ", " + b + ") = " + expected + "<",
          ),
          task.solution,
        );
        if (mode === "quiz") assert.equal(task.answer.value, expected);
      }
    }
  }
});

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

test("Die Zeiger der Analoguhr passen minutengenau zur Lösung", () => {
  for (let i = 0; i < 120; i++) {
    const task = context.createTask("uhrzeit", 5);
    const [, h, m] = task.solution.match(/<strong>(\d+):(\d\d) Uhr/);
    const lines = [...task.textPrint.matchAll(/<line [^>]*x2="([\d.]+)" y2="([\d.]+)"/g)];
    assert.equal(lines.length, 62);
    const hands = [[30 * h + m / 2, 38], [6 * m, 68]];
    lines.slice(-2).forEach(([, x, y], index) => {
      const [angle, length] = hands[index];
      const radians = angle * Math.PI / 180;
      assert.ok(Math.abs(x - 80 - length * Math.sin(radians)) < 0.01);
      assert.ok(Math.abs(y - 80 + length * Math.cos(radians)) < 0.01);
    });
  }
});

test("Die Lücken der Mauer sind ohne die Spitze der Reihe nach lösbar", () => {
  for (let i = 0; i < 120; i++) {
    const task = context.createTask("zahlenmauern", 8);
    const cells = task.textPrint.split("<rect ").slice(1).map(cell => {
      const match = cell.match(/<text [^>]*>(-?\d+)<\/text>/);
      return match ? Number(match[1]) : null;
    });
    const top = cells.pop();
    const results = [...task.solution.matchAll(/\\boldsymbol\{(-?\d+)\}/g)];
    assert.equal(results.length, cells.filter(n => n === null).length);
    for (const [, result] of results) cells[cells.indexOf(null)] = Number(result);
    assert.equal(cells[0] + cells[1], cells[3]);
    assert.equal(cells[1] + cells[2], cells[4]);
    assert.equal(cells[3] + cells[4], top);
    assert.match(task.solution, /Probe:/);
  }
});

test("Neue Quiztypen sind ab Klasse 5 registriert", () => {
  for (const grade of [5, 6, 7]) {
    const types = context.MTGTaskTypes.forGrade("quiz", `klasse${grade}`);
    assert.ok(types.includes("zahlenfolgen"));
    assert.ok(types.includes("rechenzeichen"));
  }
});
