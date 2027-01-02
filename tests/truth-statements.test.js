import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = vm.createContext({ Math: Object.create(Math) });
context.window = context;
for (const path of [
  "js/utils.js",
  "quiz-auto/grading.js",
  "generator/task-types.js",
  "generator/tasks-true-false.js",
  "js/renderer/fraction-renderer.js",
  "js/solver/fraction-solver.js",
  "js/bruchlabor-generator.js",
  "generator/tasks.js",
]) {
  vm.runInContext(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    context,
  );
}

const bank = vm.runInContext("truthStatements", context);
// Unabhängige Stichprobe aus dem Katalog.
const f = (x) => (x - 4) ** 2;
for (const [statement, expected] of [
  ["Der Graph von \\(f(x)=(x-4)^2\\) ist eine Gerade.", f(4) - f(3) === f(5) - f(4)],
  ["\\(f(x)=(x-4)^2\\) hat bei \\(x=4\\) eine Nullstelle.", f(4) === 0],
  ["Ein fünfseitiges Prisma hat zehn Kanten.", 2 * 5 + 5 === 10],
]) {
  const row = bank.find((entry) => entry[3] === statement);
  assert.equal(row?.[2], expected, statement);
}
assert.equal(
  vm.runInContext("taskTypeDefinitions.wahr_falsch.punkte", context),
  1,
);
assert.ok(bank.length >= 95);
assert.equal(new Set(bank.map((row) => row[3])).size, bank.length);
for (let grade = 5; grade <= 10; grade++) {
  const rows = bank.filter(([minimum]) => minimum <= grade);
  assert.equal(new Set(rows.map((row) => row[2])).size, 2);
  assert.equal(new Set(rows.map((row) => row[1])).size, 2);
  rows.forEach(([, format, truth, statement, example], index) => {
    context.Math.random = () => (index + 0.5) / (rows.length + 1);
    const quiz = context.createTask("wahr_falsch", "klasse" + grade, {
      mode: "quiz",
    });
    assert.equal(quiz.textDisplay, "Entscheide, ob die Aussage wahr oder falsch ist.<br>" + statement);
    assert.equal(quiz.answer.kind, "truth");
    assert.equal(context.quizAutoGrading.isCorrect(quiz.answer, "Wahr"), truth);
    assert.equal(context.quizAutoGrading.isCorrect(quiz.answer, "Falsch"), !truth);
    for (const mode of ["default", "calculator"]) {
      const task = context.createTask("wahr_falsch", "klasse" + grade, {
        mode,
      });
      const prompt = "Entscheide, ob die Aussage wahr oder falsch ist.";
      const extra =
        format === "example"
          ? " Belege oder widerlege sie mit einem Beispiel."
          : "";
      assert.equal(task.textDisplay, prompt + extra + "<br>" + statement);
      const space =
        format === "example" ? '<div style="height: 0.8cm;"></div>' : "";
      assert.equal(task.textPrint, task.textDisplay + space);
      assert.ok(example.trim());
      assert.equal(task.solution, (truth ? "Wahr. " : "Falsch. ") + example);
    }
  });
}

const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];
for (let n = 2; n <= 50; n++) {
  for (const mode of ["default", "calculator", "quiz"]) {
    const draws = [0.99999, (n - 1.5) / 49];
    context.Math.random = () => draws.shift() ?? 0;
    const task = context.createTask("wahr_falsch", "klasse5", { mode });
    assert.ok(task.textDisplay.endsWith("<br>" + n + " ist eine Primzahl."));
    assert.ok(task.solution.startsWith(primes.includes(n) ? "Wahr." : "Falsch."));
    if (mode === "quiz") assert.equal(task.answer.value, primes.includes(n));
  }
}
