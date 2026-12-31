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
const lab = ctx.MTGBruchlabor;
const type = "brueche_darstellen";
const catalog = ctx.MTGTaskTypes;
const { isCorrect } = ctx.quizAutoGrading;

test("Lücken beim Kürzen und Erweitern erhalten den Bruchwert", () => {
  for (const variant of ["reduce_gap", "expand_gap"]) {
    for (let i = 0; i < 50; i++) {
      const task = ctx.createTask(
        i % 2 ? "brueche_verstehen" : "brueche_kuerzen",
        6,
        {
          variant,
          mode: "quiz",
        },
      );
      const filled = task.textDisplay.replace("\\square", task.answer.value);
      const [, a, b, x, y] = filled
        .match(/\\frac{(\d+)}{(\d+)} = \\frac{(\d+)}{(\d+)}/)
        .map(Number);
      assert.equal(a * y, b * x);
      assert(variant === "reduce_gap" ? b > y : b < y);
      assert(!isCorrect(task.answer, String(task.answer.value + 1)));
    }
  }
});

test("Hauptnenner bleibt im manuellen Quiz und Zwischenbrüche im automatischen Quiz", () => {
  assert(!("common" in catalog.quizVariantChoices.brueche_verstehen));
  const automatic = ctx.createTask("brueche_verstehen", 6, {
    variant: "common",
    mode: "quiz",
  });
  assert.doesNotMatch(automatic.textDisplay, /gemeinsamen Nenner/);
  for (const variant of ["common", "between"]) {
    const sheet = ctx.createTask("brueche_verstehen", 6, { variant });
    assert.match(
      sheet.textPrint,
      variant === "common" ? /gemeinsamen Nenner/ : /dazwischen/,
    );
    for (let i = 0; i < 50; i++) {
      const task = ctx.createTask("brueche_verstehen", 6, {
        variant,
        mode: "quiz",
        manualQuiz: variant === "common",
      });
      const [[a, b], [c, d]] = [
        ...task.textDisplay.matchAll(/\\frac{(\d+)}{(\d+)}/g),
      ].map((match) => match.slice(1).map(Number));
      assert(!isCorrect(task.answer, a + "/" + b));
      if (variant === "common") {
        assert.match(task.textDisplay, /gemeinsamen Nenner/);
        const den = task.answer.value;
        assert(isCorrect(task.answer, String(den)));
        assert(!isCorrect(task.answer, String(2 * den)));
        assert.equal((den % b) + (den % d), 0);
        for (let k = 1; k < den; k++) assert(k % b || k % d);
      } else {
        assert(a * d < b * c);
        assert(isCorrect(task.answer, a * d + b * c + "/" + 2 * b * d));
        assert(isCorrect(task.answer, a + c + "/" + (b + d)));
        assert(isCorrect(task.answer, 2 * (a + c) + "/" + 2 * (b + d)));
        for (const input of [c + "/" + d, "0/1", "1/1", "1/0", "abc"])
          assert(!isCorrect(task.answer, input));
      }
    }
  }
});

test("Zahlenstrahlen zeigen drei Einheiten und markieren gemischte Zahlen korrekt", () => {
  const original = lab.generateNumberLine;
  lab.generateNumberLine = () => ({ n: 9, d: 4, k: 2, mixed: true });
  try {
    const sheet = lab.createTask("brueche_verstehen", 6, { variant: "line" });
    const quiz = lab.createTask("brueche_verstehen", 6, {
      variant: "line",
      mode: "quiz",
    });
    assert.ok(sheet.textPrint.includes("2\\,\\frac{1}{4}"));
    for (const html of [sheet.textPrint, sheet.solution, quiz.textDisplay]) {
      assert.deepEqual(
        [...html.matchAll(/>(\d)<\/text>/g)].map((m) => m[1]),
        ["0", "1", "2", "3"],
      );
      const ticks = [...html.matchAll(/<line x1="([^"]+)"/g)].slice(1);
      assert.equal(ticks.length, 25);
      if (html !== sheet.textPrint)
        assert.ok(html.includes(`<circle cx="${ticks[18][1]}"`));
    }
    assert(isCorrect(quiz.answer, "9/4"));
    assert(isCorrect(quiz.answer, "18/8"));
    assert(!isCorrect(quiz.answer, "1/4"));
  } finally {
    lab.generateNumberLine = original;
  }
});

test("Verständnisaufgaben und Bildvarianten in Arbeitsblatt und Quiz", () => {
  for (const type of [
    "brueche_verstehen",
    "brueche_kuerzen",
    "brueche_addieren_subtrahieren",
    "brueche_multiplizieren_dividieren",
  ]) {
    for (const variant of Object.keys(catalog.variantChoices[type])) {
      const illustrated =
        type === "brueche_verstehen" || variant.endsWith("_visual") ||
        variant.endsWith("_gap");
      for (const grade of [6, 7]) {
        const sheet = ctx.createTask(type, grade, { variant });
        assert.equal(sheet.textPrint.includes("<svg"), illustrated, variant);
        assert.match(sheet.solution, /<svg/);
        if (illustrated) {
          assert.ok(sheet.qualityData.values.every(Number.isFinite), variant);
          assert.ok(
            variant === "compare"
              ? typeof sheet.qualityData.result === "string"
              : Number.isFinite(sheet.qualityData.result),
            variant,
          );
        }
        const quiz = ctx.createTask(type, grade, { variant, mode: "quiz" });
        assert.equal(quiz.textDisplay.includes("<svg"), illustrated, variant);
        assert.match(quiz.solution, /<svg/);
        assert(quiz.help.text);
        const a = quiz.answer;
        const input =
          a.kind === "fraction" ? a.num + "/" + a.den : String(a.value);
        assert(isCorrect(a, input), variant);
        if (variant === "line") {
          assert.doesNotMatch(sheet.textPrint, /<circle/);
          assert.match(quiz.textDisplay, /<circle/);
        }
        if (variant === "subtract_visual")
          assert.match(sheet.solution, /#881b32/);
        if (variant === "multiply_visual")
          assert.match(sheet.solution, /#53c599/);
      }
    }
  }
});

test("Alle Laborvarianten liefern ohne Oberfläche eine auswertbare Aufgabe", () => {
  for (const operation of lab.operations) {
    const task = lab.generate(operation, 1);
    const result = lab.evaluate(task);
    if (operation === "order")
      assert.equal(result.ordered.length, task.items.length);
    else assert(Number.isInteger(result.num) && result.den > 0);
  }
  assert.equal(lab.calculate("quantity", { n: 3, d: 4, part: 12 }).whole, 16);
  assert.equal(lab.calculate("convert", { n: 1, d: 8 }).percent, 12.5);
  assert.throws(() => lab.calculate("divide", { n: 1, d: 2, m: 0, e: 3 }));
  assert.match(
    lab.render(lab.calculate("add", { n: 1, d: 2, m: 1, e: 3 })),
    /5 von je 6/,
  );
});

test("Brüche darstellen ab Klasse 5 mit sechs Varianten in Blatt und Quiz", () => {
  const variants = Object.keys(catalog.variantChoices[type]);
  assert.equal(variants.length, 6);
  assert(catalog.isAvailable(type, "default", "klasse5"));
  assert(catalog.isAvailable(type, "quiz", "klasse5"));
  assert(!catalog.isAvailable(type, "default", "grundschule"));
  for (const variant of variants) {
    const [direction, model] = variant.split("_");
    const mark = direction === "mark";
    for (const grade of [5, 6]) {
      const worksheet = ctx.createTask(type, grade, { variant });
      const [n, d] = worksheet.qualityData.values;
      assert(n > 0 && n < d && d <= (grade === 5 ? 8 : 12));
      assert.equal(worksheet.qualityData.variant, variant);
      assert.match(
        worksheet.textPrint,
        new RegExp((mark ? 0 : n) + " von je " + d),
      );
      assert.match(worksheet.solution, new RegExp(n + " von je " + d));
      assert.match(worksheet.textPrint, /width="(34|43|48)mm"/);
      assert.equal(worksheet.textPrint.includes("frac{"), mark);
      assert.doesNotMatch(
        worksheet.textPrint + worksheet.solution,
        / ab 0|<text /,
      );
      assert.match(worksheet.solution, /#a4d5ef/);
      if (mark) {
        assert.doesNotMatch(worksheet.textPrint, /<rect |#a4d5ef/);
        const paths = worksheet.textPrint.match(/<path /g).length;
        if (model === "rechteck")
          assert.equal(paths, d === 9 || d === 12 ? 3 : 2);
        else assert.equal(paths, model === "strecke" ? 3 : 1);
      } else {
        assert.match(worksheet.textPrint, /^Nenne den dargestellten Bruch\. /);
        assert.match(worksheet.textPrint, /#a4d5ef/);
        assert.match(worksheet.textPrint, /<\/svg>$/);
      }
      const manual = lab.createTask(type, grade, {
        mode: "quiz",
        manualQuiz: true,
        variant,
      });
      assert.match(manual.textDisplay, /<svg/);
      assert(!manual.answer.picker);
      const quiz = ctx.createTask(type, grade, { mode: "quiz", variant });
      const { num, den } = quiz.answer;
      assert.equal(quiz.textDisplay.includes("<svg"), !mark);
      assert.equal(quiz.answer.picker?.model, mark ? model : undefined);
      assert(isCorrect(quiz.answer, num + "/" + den));
      assert.equal(isCorrect(quiz.answer, 2 * num + "/" + 2 * den), !mark);
      assert(!isCorrect(quiz.answer, num + 1 + "/" + den));
      assert(!isCorrect(quiz.answer, ""));
    }
  }
});

test("Beim Ablesen von 3/6 zählt auch 1/2, beim Markieren bleibt die Einteilung fest", () => {
  const original = lab.modelTask;
  try {
    lab.modelTask = ({ direction, model }) => ({
      direction,
      model,
      num: 3,
      den: 6,
    });
    for (const variant of Object.keys(catalog.variantChoices[type])) {
      const { answer } = ctx.createTask(type, 6, { mode: "quiz", variant });
      assert.equal(isCorrect(answer, "1/2"), variant.startsWith("read_"));
      assert(isCorrect(answer, "3/6"));
      assert(!isCorrect(answer, "2/6"));
    }
  } finally {
    lab.modelTask = original;
  }
});
