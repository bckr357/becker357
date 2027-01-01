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
  "quiz-auto/grading.js",
]) {
  vm.runInContext(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    context,
    { filename: path },
  );
}

const variants = [
  "rein",
  "rein_koeffizient",
  "rein_konstante",
  "nullprodukt",
  "normalform",
  "scheitelpunktform",
];
const math = vm.runInContext("Math", context);
const originalRandom = math.random;
const quizVariants = ["rein", "rein_koeffizient", "rein_konstante"];

function createWithOutcome(
  variant,
  outcomeRoll,
  type = "quadratische_gleichungen",
  kindRoll = 0.25,
  mode = "calculator",
) {
  const draws = [kindRoll, outcomeRoll, 0.57, 0.31, 0.74, 0.46];
  let fallbackIndex = 0;
  math.random = () =>
    draws.shift() ?? [0.57, 0.31, 0.74, 0.46][fallbackIndex++ % 4];
  try {
    return context.createTask(type, 9, {
      mode,
      variant,
    });
  } finally {
    math.random = originalRandom;
  }
}

test("Quiz Auto bietet ab Klasse 9 nur die rein quadratischen Varianten an", () => {
  const catalog = context.MTGTaskTypes;
  const definition = catalog.definitions.quadratische_gleichungen;

  assert.deepEqual([...definition.modes], ["calculator", "quiz"]);
  assert.equal(definition.from, "klasse9");
  assert.equal(
    catalog.isAvailable("quadratische_gleichungen", "calculator", "klasse9"),
    true,
  );
  assert.equal(
    catalog.isAvailable("quadratische_gleichungen", "default", "klasse9"),
    false,
  );
  assert.deepEqual(
    Object.keys(catalog.variantChoices.quadratische_gleichungen),
    variants,
  );
  assert.deepEqual(
    Object.keys(catalog.quizVariantChoices.quadratische_gleichungen),
    quizVariants,
  );
  assert.ok(catalog.isAvailable("quadratische_gleichungen", "quiz", "klasse9"));
  assert.ok(!catalog.isAvailable("quadratische_gleichungen", "quiz", "klasse8"));
  assert.deepEqual(
    [...catalog.definitions.quadratische_normalform_umgeformt.modes],
    ["calculator"],
  );
  assert.deepEqual(
    Object.keys(catalog.variantChoices.quadratische_normalform_umgeformt),
    ["q_rechts", "px_rechts", "beides_rechts"],
  );
});

test("Quiz Auto wertet beide ganzzahligen Lösungen in beliebiger Reihenfolge", () => {
  const { isCorrect } = context.quizAutoGrading;
  const equationPatterns = {
    rein: /^x\^\{2\} = [1-9]\d*$/,
    rein_koeffizient: /^\d+x\^\{2\} = [1-9]\d*$/,
    rein_konstante: /^\d+x\^\{2\} - [1-9]\d* = 0$/,
  };
  for (const variant of [...variants, undefined]) {
    const task = createWithOutcome(variant, 0.5, undefined, 0.9, "quiz");
    const [negative, positive] = task.answer.values;
    const equation = task.textDisplay.match(/\\\( (.+) \\\)/)[1];
    if (quizVariants.includes(variant)) {
      assert.match(equation, equationPatterns[variant]);
    } else {
      assert.ok(
        Object.values(equationPatterns).some((pattern) => pattern.test(equation)),
      );
    }
    assert.ok(Number.isInteger(positive) && positive > 0);
    assert.equal(negative, -positive);
    assert.match(task.textDisplay, /Semikolon/);
    assert.ok(isCorrect(task.answer, `${positive}; ${negative}`));
    assert.ok(isCorrect(task.answer, `${negative}; ${positive}`));
    assert.ok(!isCorrect(task.answer, String(positive)));
    assert.ok(!isCorrect(task.answer, `${positive}; ${positive}`));
  }
});

test("Quiz Auto verlangt beim Umstellen eine Gleichung mit isoliertem y", () => {
  const catalog = context.MTGTaskTypes;
  const type = "lineare_gleichungen_umstellen";
  assert.ok(catalog.isAvailable(type, "quiz", "klasse8"));
  assert.ok(!catalog.isAvailable(type, "quiz", "klasse7"));

  const { isCorrect } = context.quizAutoGrading;
  for (let index = 0; index < 20; index++) {
    const task = context.createTask(type, 8, { mode: "quiz" });
    const expression = task.answer.expr.split("=")[1].trim();
    const original = task.textDisplay.match(/\\\( ([^=]+=[^=]+?) \\\)/)[1];
    assert.ok(isCorrect(task.answer, task.answer.expr));
    assert.ok(isCorrect(task.answer, `(${expression}) = y`));
    assert.ok(isCorrect(task.answer, `y = (2 * (${expression})) ⁄ 2`));
    assert.ok(!isCorrect(task.answer, expression));
    assert.ok(!isCorrect(task.answer, original));
    assert.ok(!isCorrect(task.answer, `y = (${expression}) + 1`));
  }
});

test("alle Gleichungsformen erzeugen fachlich vollständige Aufgaben", () => {
  for (const variant of variants) {
    const task = createWithOutcome(variant, 0.5);
    assert.match(task.textDisplay, /Bestimme die Lösungsmenge/);
    assert.match(task.solution, /\\mathbb\{L\}/);
    assert.doesNotMatch(task.textDisplay + task.solution, /undefined|NaN/);
  }
});

test("nur die reguläre Normalform hat Fälle mit einer oder keiner Lösung", () => {
  for (const variant of variants.filter((entry) => entry !== "normalform")) {
    const oneSolution = createWithOutcome(variant, 0.05);
    assert.match(
      oneSolution.solution,
      /\\mathbb\{L\}=\\left\\\{[^;]+;\\,[^}]+\\right\\\}/,
    );

    const noSpecialCase = createWithOutcome(variant, 0.15);
    assert.doesNotMatch(noSpecialCase.solution, /\\mathbb\{L\}=\\varnothing/);
  }

  const oneSolution = createWithOutcome("normalform", 0.05);
  assert.match(
    oneSolution.solution,
    /\\mathbb\{L\}=\\left\\\{[^;]+\\right\\\}/,
  );
  const noSolution = createWithOutcome("normalform", 0.15);
  assert.match(noSolution.solution, /\\mathbb\{L\}=\\varnothing/);

  const normalform = createWithOutcome("normalform", 0.25);
  assert.match(normalform.solution, /p-q-Formel/);
  assert.match(normalform.solution, /x_1/);
  assert.match(normalform.solution, /x_2/);
});

test("Lösungen folgen der 50-30-20-Verteilung", () => {
  for (const variant of variants) {
    for (const [roll, expectedKind] of [
      [0.25, "integer"],
      [0.65, "decimal"],
      [0.9, "rounded"],
    ]) {
      const task = createWithOutcome(variant, 0.5, undefined, roll);
      assert.equal(task.qualityData.features[1], expectedKind);
      if (expectedKind !== "rounded") {
        assert.doesNotMatch(task.solution, /\\approx/);
        assert.doesNotMatch(task.textDisplay, /Runde Dezimalwerte/);
      } else {
        assert.match(task.solution, /\\approx/);
        assert.match(task.qualityData.result, /\\sqrt\{/);
        assert.match(task.textDisplay, /Runde Dezimalwerte/);
      }
    }
  }

  for (const variant of [
    "q_rechts",
    "px_rechts",
    "beides_rechts",
  ]) {
    for (const [roll, expectedKind] of [
      [0.25, "integer"],
      [0.65, "decimal"],
      [0.9, "rounded"],
    ]) {
      const task = createWithOutcome(
        variant,
        0.5,
        "quadratische_normalform_umgeformt",
        roll,
      );
      assert.equal(task.qualityData.features[1], expectedKind);
    }
  }
});

test("Nullprodukte und Scheitelpunktform verwenden direkte Lösungswege", () => {
  const nullProduct = createWithOutcome("nullprodukt", 0.5);
  assert.match(nullProduct.solution, /Satz vom Nullprodukt/);

  const vertex = createWithOutcome("scheitelpunktform", 0.5);
  assert.match(vertex.textDisplay, /\^\{2\}/);
  assert.match(vertex.solution, /x_1/);
  assert.match(vertex.solution, /x_2/);
});

test("umgeformte Normalformen verteilen q, px und beides auf die rechte Seite", () => {
  const examples = [
    ["q_rechts", /x\^\{2\} .*x = /],
    ["px_rechts", /x\^\{2\}[^=]* = [+-]?\d*x/],
    ["beides_rechts", /x\^\{2\} = [+-]?\d*x/],
  ];

  for (const [variant, pattern] of examples) {
    const task = createWithOutcome(
      variant,
      0.05,
      "quadratische_normalform_umgeformt",
    );
    assert.match(task.textDisplay, pattern);
    assert.match(task.solution, /Bringe alle Terme auf eine Seite/);
    assert.match(task.solution, /p-q-Formel/);
    assert.match(task.solution, /x_1/);
    assert.match(task.solution, /x_2/);
  }
});
