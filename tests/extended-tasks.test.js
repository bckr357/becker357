import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const ctx = vm.createContext({ performance });
ctx.window = ctx;
for (const path of [
  "js/utils.js",
  "js/renderer/fraction-renderer.js",
  "js/solver/fraction-solver.js",
  "js/bruchlabor-generator.js",
  "generator/task-types.js",
  "generator/tasks.js",
  "quiz-auto/grading.js",
]) {
  vm.runInContext(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    ctx,
    { filename: path },
  );
}

const { isCorrect } = ctx.quizAutoGrading;
const catalog = ctx.MTGTaskTypes;
const modes = ["default", "calculator", "quiz"];

test("Laufzeit ergibt ganze Monate bei centgenauem Kapital", () => {
  for (const mode of ["default", "calculator"]) {
    for (let i = 0; i < 100; i++) {
      const task = ctx.createTask("zinsen", 8, { mode, variant: "laufzeit" });
      const { values: [capital, rate, interest], result } = task.qualityData;
      assert.ok(Number.isInteger(capital * 100));
      assert.ok(Number.isInteger(result));
      assert.equal(capital * rate * result, interest * 1200);
      assert.doesNotMatch(task.textPrint, /Nachkommastellen/);
      assert.match(task.solution, new RegExp(result + " Monat"));
    }
  }
});

test("Bruchkreis nur zum Ablesen im Quiz", () => {
  const type = "brueche_darstellen";
  assert(!catalog.variantChoices[type].read_kreis);
  assert(catalog.quizVariantChoices[type].read_kreis);
  const task = ctx.createTask(type, 6, { mode: "quiz", variant: "read_kreis" });
  assert.match(task.textDisplay, /A96 96/);
  const [, n, d] = task.solution.match(/(\d+) von je (\d+)/);
  assert(isCorrect(task.answer, n + "/" + d));
});

test("Prozentdiagramme in allen Modi ablesen und markieren", () => {
  const type = "prozentsaetze_darstellen";
  for (const mode of modes) {
    assert(catalog.isAvailable(type, mode, "klasse7"));
    for (const variant of Object.keys(catalog.variantChoices[type])) {
      const task = ctx.createTask(type, 7, { mode, variant });
      const [, n, d] = task.solution.match(/(\d+) von je (\d+)/);
      const rate = (100 * n) / d;
      assert(Number.isInteger(rate));
      assert(task.solution.includes(rate + " %"));
      assert(task.solution.includes("<svg"));
      if (mode !== "quiz") continue;
      if (variant.startsWith("mark")) {
        assert.equal(task.answer.picker.model, variant.split("_")[1]);
        assert(isCorrect(task.answer, n + "/" + d));
      } else {
        assert(isCorrect(task.answer, rate + " %"));
        assert(!isCorrect(task.answer, rate + 1 + " %"));
      }
    }
  }
});

test("Größen erfordern eine der beiden passenden Einheiten", () => {
  for (const variant of ["add", "subtract"]) {
    for (let i = 0; i < 200; i++) {
      const task = ctx.createTask("groessen_plus_minus", 8, {
        mode: "quiz",
        variant,
      });
      const { answer } = task;
      for (const { value, unit } of [answer, answer.alternative]) {
        const number = String(value).replace(".", ",");
        assert(isCorrect(answer, number + " " + unit), number + " " + unit);
        assert(
          task.solution.replaceAll(" ", "").includes(number + unit),
          task.solution,
        );
        assert(!isCorrect(answer, number));
        assert(!isCorrect(answer, number + " €"));
      }
      assert(!isCorrect(answer, answer.value + " " + answer.alternative.unit));
    }
  }
});

test("Zahlenstrahl ohne Grafik, mehrfache Preisänderung nur mit TR", () => {
  for (const mode of modes) {
    assert(catalog.isAvailable("zahlengerade", mode, "klasse7"));
    const task = ctx.createTask("zahlengerade", 7, { mode, variant: "middle" });
    assert(!task.textDisplay.includes("<svg"));
    const [a, b] = task.textDisplay.match(/-?\d+/g).map(Number);
    assert.equal(task.answer?.value ?? task.qualityData.result, (a + b) / 2);
    const price = ctx.createTask("prozentuale_veraenderung", 7, {
      mode,
      variant: "multiple",
    });
    assert.equal(
      price.qualityData?.variant === "multiple",
      mode === "calculator",
    );
  }
});

test("Dreischrittgleichungen haben drei mögliche Lösungsfälle", () => {
  for (const mode of modes) {
    const seen = new Set();
    for (let i = 0; i < 250; i++) {
      const task = ctx.createTask("lineare_gleichungen_beidseitig", 8, {
        mode,
      });
      const kind =
        task.answer?.solutionSet ?? task.qualityData?.variant ?? "unique";
      seen.add(kind);
      if (mode !== "quiz") continue;
      const equation = task.textDisplay.replaceAll("−", "-").replace(/\s/g, "");
      const parts = equation.match(/(-?\d+)x([+-]\d+)=(-?\d+)x([+-]\d+)/);
      assert.ok(parts, task.textDisplay);
      const [a, b, c, d] = parts.slice(1).map(Number);
      const expected = a !== c ? "unique" : b === d ? "all" : "none";
      assert.equal(kind, expected, task.textDisplay);
      if (expected === "unique") {
        const x = task.answer.value;
        assert.equal(a * x + b, c * x + d, task.textDisplay);
      }
      assert.equal(isCorrect(task.answer, "Keine Lösung"), kind === "none");
      assert.equal(
        isCorrect(task.answer, "Unendlich viele Lösungen"),
        kind === "all",
      );
      assert.equal(
        isCorrect(task.answer, String(task.answer.value)),
        kind === "unique",
      );
    }
    assert.deepEqual(seen, new Set(["unique", "none", "all"]));
  }
});

test("Kombinatorik mit drei auswählbaren Zählstrategien", () => {
  const keys = ["kombinieren", "mit", "ohne"];
  assert.deepEqual(Object.keys(catalog.variantChoices.kombinatorik), keys);
  assert.deepEqual(Object.keys(catalog.quizVariantChoices.kombinatorik), keys);
  for (const variant of keys) {
    for (let i = 0; i < 20; i++) {
      const t = ctx.createTask("kombinatorik", 5, { variant });
      const { values, result } = t.qualityData;
      assert.equal(t.qualityData.variant, variant);
      assert.equal(values.reduce((a,b) => a*b), result);
      if (variant === "kombinieren") assert.equal(values.length, 3);
      if (variant === "mit") assert.ok(values.every(v => v === values[0]));
      if (variant === "ohne") assert.ok(values.every((v,k) => v === values[0]-k));
      const q = ctx.createTask("kombinatorik", 5, { variant, mode:"quiz" });
      const numbers = q.textDisplay.match(/\d+/g).map(Number);
      let expected;
      if (variant === "kombinieren") expected = numbers.reduce((a,b) => a*b);
      if (variant === "mit") expected = numbers.at(-1) ** numbers[0];
      if (variant === "ohne") expected = numbers[0] * (numbers[0]-1) * (numbers[1] === 3 ? numbers[0]-2 : 1);
      assert.ok(isCorrect(q.answer, String(expected)));
      assert.ok(!isCorrect(q.answer, String(expected+1)));
    }
  }
});
