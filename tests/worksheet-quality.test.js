import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = vm.createContext({ performance });
context.window = context;
for (const path of [
  "js/utils.js",
  "generator/task-types.js",
  "quiz-auto/grading.js",
  "js/solver/solver-base.js",
  "js/solver/line-solver.js",
  "js/solver/net-solver.js",
  "js/renderer/net-renderer.js",
  "js/solver/function-solver.js",
  "js/renderer/renderer-base.js",
  "js/renderer/line-renderer.js",
  "js/renderer/triangle-renderer.js",
  "js/renderer/function-renderer.js",
  "js/solver/probability-solver.js",
  "js/renderer/tree-renderer.js",
  "generator/tasks-true-false.js",
  "js/renderer/fraction-renderer.js",
  "js/solver/fraction-solver.js",
  "js/bruchlabor-generator.js",
  "generator/tasks.js",
  "js/modules/worksheet-quality.js",
  "js/modules/task-generation.js",
]) {
  vm.runInContext(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    context,
    { filename: path },
  );
}

const { formatStandaloneMath } = context.formatUtils;
{
  // Gleiche Dezimalgleichung mit positiver und negativer linker Konstante.
  const math = vm.runInContext("Math", context);
  const random = math.random;
  try {
    for (const [index, term, operation, result] of [
      [1055, "+ 5,6", "- 5,6", "-1,12"],
      [944, "- 5,6", "+ 5,6", "-1,67"],
    ]) {
      // Ziehungen für a, c, b, d in Zehnteln. Bei a und b entfällt die Null.
      const draws = [
        225.5 / 518,
        429.5 / 519,
        (index + 0.5) / 2000,
        1284.5 / 2001,
      ];
      math.random = () => draws.shift();
      const task = context.createTask("lineare_gleichungen_beidseitig", 8, {
        mode: "calculator",
      });
      for (const text of [task.textDisplay, task.textPrint]) {
        assert.ok(text.includes(`-3,4x ${term} = 17x + 28,4`));
      }
      assert.ok(
        task.solution.includes(`-20,4x ${term} &= 28,4 &&| \\, ${operation}`),
      );
      assert.ok(task.solution.includes(`x &\\approx ${result}`));
    }
  } finally {
    math.random = random;
  }
}
{
  const math = vm.runInContext("Math", context);
  const random = math.random;
  let seed = 74;
  math.random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32;
  try {
    for (const mode of ["default", "quiz", "calculator"]) {
      const variants = new Set();
      let reverse = 0;
      for (let i = 0; i < 2000; i++) {
        const grade = i % 2 ? 7 : 5;
        const task = context.createTask("geometrie", grade, { mode });
        const text = task.textDisplay;
        if (grade < 7) assert.doesNotMatch(text, /Dreieck/);
        assert.doesNotMatch(text, /gleichschenkligen/);
        if (text.startsWith("Ein ")) {
          reverse++;
          const shape = text.includes("Dreieck") ? "dreieck" : "rechteck";
          const [, goal, value] = text.match(/(A|u) = (\d+)/);
          variants.add(shape + goal);
          const single = mode === "quiz";
          assert.match(
            text,
            single ? /eine Möglichkeit/ : /mindestens zwei verschiedene/,
          );
          const examples = task.solution.split("<br>").slice(1);
          assert.equal(examples.length, single ? 1 : 2);
          const sets = new Set();
          for (const example of examples) {
            const values = [...example.matchAll(/= (\d+)/g)].map((m) => m[1]);
            const answer = task.answer ?? {
              shape,
              goal,
              given: Number(value),
              kind: "geometry",
            };
            assert.ok(
              context.quizAutoGrading.isCorrect(answer, values.join(";")),
              example,
            );
            sets.add(values.sort().join(";"));
          }
          assert.equal(sets.size, examples.length);
          continue;
        }
        if (!text.startsWith("Berechne die ")) continue;
        reverse++;
        const [, symbol, figure, goal] = text.match(
          /\\\( (\w) \\\).*?(Quadrats|Rechtecks|Dreiecks).*?(A|u) =/,
        );
        variants.add([figure, goal, symbol].join());
        const numbers = (str) =>
          [
            ...str
              .replaceAll("{,}", ".")
              .replaceAll(",", ".")
              .matchAll(/= (\d+(?:\.\d+)?)/g),
          ].map((match) => Number(match[1]));
        const [given, known] = numbers(text);
        const result = numbers(task.solution).at(-1);
        const area = goal === "A";
        assert.equal(text.includes("²"), area);
        assert.ok(task.solution.includes(symbol + " ="));
        let expected;
        if (figure === "Quadrats") expected = area ? result ** 2 : 4 * result;
        else if (figure === "Rechtecks")
          expected = area ? result * known : 2 * (result + known);
        else {
          assert.ok(area);
          expected = (result * known) / 2;
        }
        assert.ok(Math.abs(given - expected) < 1e-8, text + task.solution);
        if (mode === "quiz") {
          assert.equal(task.answer.value, result);
          assert.equal(task.answer.unit, text.match(/ (cm|dm|m)²?[. ]/)[1]);
        }
      }
      assert.equal(variants.size, 12);
      assert.ok(reverse > 720 && reverse < 880, String(reverse));
    }
  } finally {
    math.random = random;
  }
}
{
  const math = vm.runInContext("Math", context);
  const random = math.random;
  try {
    // Jede Zielecke mit allen vier Winkelpositionen und gemischten Vorgaben.
    for (let i = 0; i < 12; i++) {
      const values = [0.99, (i + 0.5) / 12, 0.2, 0.4, 0.1, 0.3];
      math.random = () => values.shift() ?? 0.5;
      const task = context.createTask("winkelsaetze", 6, { mode: "quiz" });
      const labels = [
        ...task.textDisplay.matchAll(/<text [^>]*>(.*?)<\/text>/g),
      ].map((match) => match[1].replace(/<[^>]+>/g, ""));
      const corner = Math.floor(i / 4);
      const expected = ["56°", "120°"];
      expected.splice(corner, 0, "αβγδ"[i % 4] + (corner + 1));
      assert.deepEqual(labels, expected);
      assert.equal(task.answer.value, i % 2 ? 116 : 64);
      assert.match(task.solution, /Innenwinkelsumme im Dreieck/);
      assert.doesNotMatch(task.solution, /undefined|NaN/);
    }
  } finally {
    math.random = random;
  }
}
{
  const math = vm.runInContext("Math", context);
  const random = math.random;
  try {
    for (const replace of [false, true]) {
      for (const size of replace ? [2] : [2, 3]) {
        const count = size === 2 ? 6 : 2;
        for (let i = 0; i < count; i++) {
          const values = replace
            ? [0, i / count]
            : [0.9, size === 2 ? 0 : 0.9, i / count];
          math.random = () => values.shift() ?? 0.99;
          const tree = context.createTask("baumdiagramme", 7);
          const numbers = [...tree.textPrint.matchAll(/(\d+) \S+ Kugel/g)].map(
            (match) => Number(match[1]),
          );
          assert.equal(numbers.length, size);
          assert.equal(
            tree.textPrint.includes("mit Zur\u00fccklegen"),
            replace,
          );
          assert.doesNotMatch(
            tree.textPrint,
            /gr\u00fcne.*gelbe|gelbe.*gr\u00fcne/,
          );
          const total = numbers.reduce((a, b) => a + b);
          assert.ok(total >= 3 && total <= 6);
          let paths = 0;
          numbers.forEach((first, j) => {
            numbers.forEach((second, k) => {
              const left = second - Number(!replace && j === k);
              assert.equal(
                tree.solution.includes('data-pfad="' + j + "-" + k + '"'),
                left > 0,
              );
              if (!left) return;
              paths++;
              const denominator = total - Number(!replace);
              const factors =
                "\\frac{" +
                first +
                "}{" +
                total +
                "}\\cdot \\frac{" +
                left +
                "}{" +
                denominator +
                "}";
              assert.ok(tree.solution.includes(factors), tree.solution);
            });
          });
          assert.ok(paths <= 7);
          assert.ok(
            tree.textDisplay.endsWith(
              "Zeichne ein vollständig beschriftetes und berechnetes Baumdiagramm.",
            ),
          );
          assert.doesNotMatch(tree.textDisplay, /orangefarbene/);
          const height = { 3: "2.8", 4: "3.6", 7: "6.0" }[paths];
          assert.ok(tree.textPrint.includes(`margin-bottom: ${height}cm;`));
          assert.equal(tree.solution.match(/<foreignObject/g).length, paths);
          assert.equal(
            tree.solution.match(/paint-order="stroke"/g).length,
            size + paths,
          );
        }
      }
    }
    math.random = () => 0.99;
    assert.doesNotMatch(
      context.createTask("wahrscheinlichkeiten", 7).solution,
      /mtg-tree/,
    );
    assert.ok(
      context.createTask("wahrscheinlichkeiten", 7, { mode: "quiz" }).answer,
    );
  } finally {
    math.random = random;
  }
}
assert.equal(formatStandaloneMath("\\( x = 2 \\)"), "\\[ x = 2 \\]");
for (const mixed of [
  "Berechne \\( 3 + 4 \\)",
  "\\( a \\) und \\( b \\)",
  "<td>\\( a \\)</td>",
]) {
  assert.equal(formatStandaloneMath(mixed), mixed);
}
for (const mode of ["default", "quiz"]) {
  for (const gap of [true, false]) {
    const power = context.createTask("potenzen", 9, {
      mode,
      worksheetColumn: { gap },
    });
    for (const field of [power.textDisplay, power.textPrint, power.solution]) {
      assert.match(field, /^\\\[.*\\\]$/);
      assert.equal(field.includes("\\rightarrow \\; x ="), gap);
    }
  }
}

for (const type of [
  "dezimalbrueche_addieren_subtrahieren",
  "dezimalbrueche_multiplizieren_dividieren",
  "brueche_addieren_subtrahieren",
  "brueche_multiplizieren_dividieren",
  "brueche_kuerzen",
  "potenzen",
  "vorrang",
]) {
  for (const gap of [true, false]) {
    for (const isLeft of [true, false]) {
      const { solution, textDisplay, textPrint } = context.createTask(type, 7, {
        worksheetColumn: { gap, isLeft },
      });
      if (type.startsWith("brueche_")) {
        assert.doesNotMatch(textDisplay + textPrint, /Berechne:/);
      }
      assert.equal(solution.split("\\boldsymbol").length, 2, solution);
      if (!gap)
        assert.match(solution, /\\boldsymbol\{[^=]+\}\s*\\[\])]/, solution);
    }
  }
}

const task = (solution) => ({ textDisplay: solution.split("=")[0], solution });
const first = task("7 \\cdot 8 = 56");
const other = task("3 \\cdot 4 = 12");
for (const similar of [first, task("8 \\cdot 7 = 56"), task("56 : 7 = 8")]) {
  const candidates = [similar, other];
  assert.equal(
    context.createWorksheetQuality([first]).choose(() => candidates.shift()),
    other,
  );
}
const gap = {
  textDisplay: "7 \\cdot \\underline{} = 56",
  solution: first.solution,
};
const candidates = [gap, other];
assert.equal(
  context
    .createWorksheetQuality([first])
    .choose(() => candidates.shift() ?? gap),
  gap,
);
let calls = 0;
context.createWorksheetQuality([first]).choose(() => {
  calls++;
  return first;
});
assert.ok(calls <= 7);

const preferAlternative = (existing, initial, alternative, type) => {
  let attempts = 0;
  const result = context
    .createWorksheetQuality(existing)
    .choose(() => (attempts++ ? alternative : initial), undefined, type);
  assert.equal(result, alternative);
};
const worksheetCells = [task("10 + 11 = 21"), task("15 - 9 = 6"), first];
const renderStoredPair = (field) =>
  '<table class="two-column-task"><tr>' +
  worksheetCells
    .slice(0, 2)
    .map((cell) => `<td class="two-column-task-cell">${cell[field]}</td>`)
    .join("") +
  "</tr></table>";
preferAlternative(
  [
    {
      textDisplay: renderStoredPair("textDisplay"),
      solution: renderStoredPair("solution"),
      worksheetCells,
    },
  ],
  task("56 : 7 = 8"),
  other,
);
preferAlternative([gap], task("10 - 2 = 8"), other);
preferAlternative(
  [other],
  { textDisplay: "36 : \\underline{} = 3", solution: "36 : 12 = 3" },
  { textDisplay: "36 : \\underline{} = 4", solution: "36 : 9 = 4" },
);
preferAlternative(
  [task("1 : 2 = 0{,}50")],
  task("2 : 4 = \\frac{1}{2}"),
  other,
);
preferAlternative([task("\\sqrt{64} = 8")], task("2^3 = 8"), other);
preferAlternative([first], task("8 + 7 = 15"), other);
preferAlternative([first], task("7 - 2 = 5"), other);
{
  const type = "brueche_addieren_subtrahieren";
  const illustrated = (equation) => {
    const entry = task(equation);
    return {
      ...entry,
      type,
      solution: "<div><svg></svg></div>" + entry.solution,
    };
  };
  preferAlternative(
    [illustrated("\\frac{1}{4} + \\frac{1}{4} = \\frac{1}{2}")],
    illustrated("\\frac{1}{6} + \\frac{1}{3} = \\frac{1}{2}"),
    illustrated("\\frac{1}{6} + \\frac{2}{3} = \\frac{5}{6}"),
    type,
  );
}
{
  const type = "brueche_verstehen";
  const lab = context.MTGBruchlabor;
  const original = lab.generateNumberLine;
  const line = (n, d, k, mixed = false) => {
    lab.generateNumberLine = () => ({ n, d, k, mixed });
    return { ...context.createTask(type, 6, { variant: "line" }), type };
  };
  try {
    const first = line(9, 4, 1);
    const samePoint = line(9, 4, 2, true);
    assert.notEqual(first.textDisplay, samePoint.textDisplay);
    preferAlternative([first], samePoint, line(7, 4, 2), type);
  } finally {
    lab.generateNumberLine = original;
  }
}
{
  const type = "wahr_falsch";
  const statement = (textDisplay, solution) => ({
    type,
    textDisplay,
    solution,
  });
  const original = statement("Aussage A", "Wahr. Beispiel A.");
  preferAlternative(
    [original],
    statement("Aussage B", original.solution),
    statement("Aussage C", "Wahr. Beispiel C."),
    type,
  );
}
{
  const type = "lineare_gleichungen";
  const linear = (question, last) => ({
    type,
    textDisplay: question,
    solution: "\\begin{aligned}" + question + "\\\\" + last + "\\end{aligned}",
  });
  preferAlternative(
    [linear("2x + 5 = -1", "x &= -3")],
    linear("-6 = 2x", "-3 &= x"),
    linear("6 = 2x", "3 &= x"),
    type,
  );
  preferAlternative(
    [linear("2y = 4x + 2", "y &= 2x + 1")],
    linear("3y = 6x + 3", "y &= 2x + 1"),
    linear("3y = 6x + 6", "y &= 2x + 2"),
    type,
  );
}
preferAlternative(
  [
    {
      ...task("7 \\cdot 8=56 \\; \\leftrightarrow \\; 56:8=7"),
      type: "umkehraufgabe",
    },
  ],
  task("56:7=8 \\; \\leftrightarrow \\; 7 \\cdot 8=56"),
  task("21:7=3 \\; \\leftrightarrow \\; 7 \\cdot 3=21"),
  "umkehraufgabe",
);
{
  const type = "potenzen";
  const square = { ...task("7^2 = 49"), type };
  const gap = (term, result) => ({
    textDisplay: term + " \\; \\rightarrow \\; x =",
    solution: term + " \\; \\rightarrow \\; x = " + result,
  });
  preferAlternative([square], gap("7^{x}=49", 2), gap("7^{x}=343", 3), type);
  const initial = gap("\\sqrt{x}=7", 49);
  let attempts = 0;
  const chosen = context
    .createWorksheetQuality([square])
    .choose(() => (attempts++ ? task("3^2 = 9") : initial), undefined, type);
  assert.ok(attempts > 1);
  assert.equal(chosen, initial);
}
preferAlternative(
  [
    task("1 + 4 = 5"),
    task("2 + 3 = 5"),
    task("9 + 1 = 10"),
    task("11 + 12 = 23"),
  ],
  task("25 : 5 = 5"),
  task("30 : 3 = 10"),
);
preferAlternative(
  [task("2 - 5 = -3"), task("3 + 5 = 8"), task("7 + 4 = 11")],
  task("20 - 6 = 14"),
  task("6 - 20 = -14"),
);
let rowCalls = 0;
context.createWorksheetQuality([{ ...first, type: "einmaleins_7" }]).choose(
  () => {
    rowCalls++;
    return task("7 \\cdot 3 = 21");
  },
  undefined,
  "einmaleins_7",
);
assert.equal(rowCalls, 1);

{
  const type = "winkelsaetze";
  const math = vm.runInContext("Math", context);
  const random = math.random;
  const angleTask = (variant, angle, seed, givenPosition = 0.2) => {
    const values =
      variant === 0.9
        ? [variant, 0.02, 0.2, angle, 0.1, 0.3, seed]
        : [variant, 0.02, givenPosition, angle, seed];
    math.random = () => values.shift() ?? 0.5;
    return { ...context.createTask(type, 7), type };
  };
  try {
    for (const variant of [0, 0.4, 0.9]) {
      const original = angleTask(variant, 0.4, 0.1);
      const sameAngles = angleTask(variant, 0.4, 0.9);
      const differentAngles = angleTask(variant, 0.8, 0.9);
      assert.ok(original.textDisplay !== sameAngles.textDisplay);
      assert.equal(original.solution, sameAngles.solution);
      preferAlternative([original], sameAngles, differentAngles, type);
    }

    // Ein anderer gegebener Winkel kann trotzdem dieselbe Lösung liefern.
    const original = angleTask(0.4, 0.3, 0.1, 0.5);
    const sameAnswer = angleTask(0.4, 0.695, 0.9);
    assert.match(original.textDisplay, />74°<\/text>/);
    assert.match(sameAnswer.textDisplay, />106°<\/text>/);
    for (const entry of [original, sameAnswer])
      assert.match(entry.solution, /= 74\^\{\\circ\}\\\)$/);
    preferAlternative([original], sameAnswer, angleTask(0.4, 0.8, 0.9), type);
  } finally {
    math.random = random;
  }
}

{
  const type = "baumdiagramme";
  const treeTask = (stock, mode = "mit") => ({
    type,
    textDisplay: `Eine Urne enthält ${stock}. Es werden nacheinander zwei Kugeln ${mode} Zurücklegen gezogen.<br>Zeichne ein Baumdiagramm.`,
    solution: "<svg></svg>",
  });
  const original = treeTask("1 rote Kugel und 2 blaue Kugeln");
  const sameStock = treeTask("2 grüne Kugeln und 1 orange Kugel");
  const differentStock = treeTask("1 rote Kugel und 3 blaue Kugeln");
  preferAlternative([original], sameStock, differentStock, type);
  const sameStockWithoutReplacement = treeTask(
    "2 grüne Kugeln und 1 orange Kugel",
    "ohne",
  );
  preferAlternative(
    [original],
    sameStockWithoutReplacement,
    differentStock,
    type,
  );
  preferAlternative([original], sameStock, sameStockWithoutReplacement, type);

  const candidates = [sameStock, differentStock];
  const generator = context.MTGTaskGenerationModule.createTaskGenerationModule({
    state: {
      tasks: {
        value: [treeTask("2 rote Kugeln und 2 blaue Kugeln"), original],
      },
      taskMode: { value: "standard" },
    },
    createTask: () => candidates.shift() ?? differentStock,
    selectedGrade: { value: 7 },
  });
  assert.equal(
    generator.generateTaskByType(type, "default", {}, 0).textDisplay,
    differentStock.textDisplay,
  );
}

vm.runInContext(
  "let seed = 42; Math.random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296",
  context,
);
const type = "natuerliche_zahlen_addieren_subtrahieren";
const state = Object.fromEntries(
  Object.entries({
    currentView: "worksheet",
    worksheetA5Pages: 1,
    worksheetGroupByType: false,
    individualTaskTypeOrder: [],
    presentationColumns: 2,
    worksheetTitle: "",
    selectedTypes: [type],
    taskCounts: { [type]: 20 },
    taskCount: 20,
    taskWeights: {},
    weights: false,
    taskMode: "standard",
    taskArrangementMode: "ordered",
    tasks: [],
    showSolutions: false,
    showWorksheetSolutions: false,
  }).map(([key, value]) => [key, { value }]),
);
const generator = context.MTGTaskGenerationModule.createTaskGenerationModule({
  state,
  createTask: context.createTask,
  selectedGrade: { value: 7 },
});
let bothGaps = 0;
for (let i = 0; i < 200; i++) {
  if (i === 100) delete state.taskCounts;
  assert.ok(generator.buildTasks());
  assert.equal(state.tasks.value.length, 20);
  for (const entry of state.tasks.value) {
    assert.match(entry.textDisplay, / \+ .*<\/td><td.* - /);
    for (const field of [entry.textDisplay, entry.textPrint, entry.solution]) {
      assert.equal(field.split("\\(").length, 3);
      assert.ok(!field.includes("\\["));
    }
    if (entry.textDisplay.match(/\\underline/g)?.length === 2) bothGaps++;
  }
}
assert.ok(bothGaps > 280 && bothGaps < 440);
for (const [variant, operator] of [
  ["add", " + "],
  ["subtract", " - "],
]) {
  state.variantFilter = () => [variant];
  assert.ok(generator.buildTasks());
  for (const entry of state.tasks.value) {
    for (const cell of entry.worksheetCells) {
      assert.ok(cell.textDisplay.includes(operator), cell.textDisplay);
    }
  }
}
delete state.variantFilter;
const previous = JSON.stringify(state.tasks.value);
generator.generateTaskByType(type, "default", {}, 3);
assert.equal(JSON.stringify(state.tasks.value), previous);
assert.doesNotMatch(
  generator.generateTaskByType(type, "quiz").textDisplay,
  /two-column-task/,
);
for (const type of [
  "brueche_kuerzen",
  "brueche_addieren_subtrahieren",
  "brueche_multiplizieren_dividieren",
  "vorrang",
]) {
  const fraction = type !== "vorrang";
  const initial = {
    textDisplay: fraction ? "\\dfrac{1}{x}=..." : "\\underline{} + 4 = 11",
    solution: fraction
      ? "\\dfrac{1}{\\boldsymbol{7}}=\\dfrac{2}{14}"
      : "\\boldsymbol{7} + 4 = 11",
  };
  const alternative = {
    textDisplay: fraction ? "\\dfrac{2}{x}=..." : "\\underline{} + 5 = 11",
    solution: fraction
      ? "\\dfrac{2}{\\boldsymbol{6}}=\\dfrac{1}{3}"
      : "\\boldsymbol{6} + 5 = 11",
  };
  preferAlternative([task("3 + 4 = 7")], initial, alternative, type);
}

// Gleiche Rechenwege und Lösungsmuster trotz anderer Zahlen oder Fragestellung.
const qualityTask = (type, values, result, variant = type) => ({
  type,
  textDisplay: values.join(" "),
  qualityData: { values, result, variant, features: [] },
});
{
  const type = "zinseszins";
  preferAlternative(
    [qualityTask(type, [1000, 5], 1157.63)],
    qualityTask(type, [1000, 5, 3], 101.2, "kredit"),
    qualityTask(type, [1000, 4, 3], 79.87, "kredit"),
    type,
  );
}
{
  const type = "indirekte_proportionalitaet";
  preferAlternative(
    [qualityTask(type, [2, 12, 4], 6, "zeit")],
    qualityTask(type, [4, 6, 12], 2, "anzahl"),
    qualityTask(type, [4, 9, 12], 3, "anzahl"),
    type,
  );
}
{
  const type = "teilbarkeitsregeln";
  preferAlternative(
    [qualityTask(type, [101, 104], "|2")],
    qualityTask(type, [106, 107], "2|"),
    qualityTask(type, [112, 115], "2|5"),
    type,
  );
}

for (const type of [
  "kgv_ggt",
  "massstab",
  "lineare_gleichungssysteme",
  "quadratische_gleichungen",
  "quadratische_normalform_umgeformt",
  "zinseszins",
  "indirekte_proportionalitaet",
  "teilbarkeitsregeln",
  "runden",
  "ueberschlag",
  "teiler",
  "primzahlen",
  "einheiten",
  "schriftliche_addition_subtraktion",
  "schriftliche_multiplikation_division",
  "prozentrechnung",
  "prozentuale_veraenderung",
  "zinsen",
  "anteile",
  "proportionalitaet",
  "statistik",
  "geometrie",
  "winkel",
  "zahlengerade",
  "lineare_funktionen_zeichnen",
  "additionstabellen",
  "subtraktionstabellen",
  "multiplikationstabellen",
  "brueche_darstellen",
  "brueche_verstehen",
  "brueche_ordnen",
  "brueche_umwandlungstabelle",
]) {
  state.tasks.value = [];
  const first = generator.generateTaskByType(type);
  assert.ok(first.qualityData.values.every(Number.isFinite), type);
  state.tasks.value = [first];
  const [saved] = generator.getTaskExportData();
  assert.deepEqual(saved.qualityData, first.qualityData);
  const similar = { ...first, textDisplay: "Anderer Wortlaut" };
  const alternative = {
    ...first,
    textDisplay: "Andere Zahlen",
    qualityData: { ...first.qualityData, values: [999999], result: 999999 },
  };
  preferAlternative([first], similar, alternative, type);
}
for (let i = 0; i < 100; i++) {
  const { solution } = context.createTask("brueche_umwandlungstabelle", 6);
  const firstRow = solution.split("</tr>")[0];
  const denominators = [...firstRow.matchAll(/\\dfrac\{\d+\}\{(\d+)\}/g)].map(
    (match) => Number(match[1]),
  );
  assert.equal(denominators.length, 3);
  assert.equal(new Set(denominators).size, 3);
}

// Customizer: explicit row variants take precedence over the catalog filter.
state.variantFilter = () => ["add"];
const customized = generator.generateTaskByType(type, "default", {
  variant: "subtract",
});
assert.ok(
  customized.worksheetCells.every((cell) => cell.textDisplay.includes(" - ")),
);
delete state.variantFilter;
const layout = {
  heading: "Rechnen",
  blockTitle: "Teil A",
  pageBreak: true,
  builderVariant: "subtract",
};
state.tasks.value = [{ ...customized, ...layout }];
const importContext = { window: { MTGTaskTypes: context.MTGTaskTypes } };
vm.runInNewContext(
  readFileSync(
    new URL("../js/modules/task-generation.js", import.meta.url),
    "utf8",
  ),
  importContext,
);
const importer =
  importContext.window.MTGTaskGenerationModule.createTaskGenerationModule({
    state,
  });
context.location = { href: "https://example.org/generator/" };
const exported = JSON.parse(JSON.stringify(generator.getTaskExportDocument()));
assert.equal(importer.loadTasksFromJSON(exported.tasks), false);
assert.equal(importer.loadTasksFromJSON({
  ...exported,
  tasks: [{ ...exported.tasks[0], aufgabentyp: "unbekannt" }],
}), false);
assert.ok(importer.loadTasksFromJSON(exported));
for (const [key, value] of Object.entries(layout)) {
  assert.equal(state.tasks.value[0][key], value);
}

const repeated = { textDisplay: "Identisch", solution: "OK" };
const single = { textDisplay: "Einmalig", solution: "OK" };
const formatted = {
  worksheetCells: [single, repeated],
  visibleCells: [single],
};
const audit = context.createWorksheetQuality();
assert.equal(audit.report([repeated, formatted]).length, 0);
const messages = audit.report([
  repeated,
  { ...formatted, visibleCells: [single, repeated] },
  { textDisplay: "Ohne Lösung" },
]);
assert.ok(
  messages.some(
    (hit) => hit.kind === "text" && hit.index === 1 && hit.other === 0,
  ),
);
assert.ok(messages.some((hit) => hit.kind === "missing" && hit.index === 2));
assert.equal(
  audit.report([{ worksheetCells: [repeated, repeated] }])[0].other,
  0,
);
assert.equal(audit.report([repeated]).length, 0);

for (const variant of ["reduce", "reduce_visual", "reduce_gap", "expand_gap"]) {
  const type = "brueche_kuerzen";
  const task = context.createTask(type, 6, {
    variant,
    worksheetColumn: { gap: false },
  });
  assert.ok(Number.isFinite(task.qualityData.result), variant);
  assert.equal(
    audit.report([
      { ...task, type },
      { ...task, type, textDisplay: "Anderer Wortlaut" },
    ])[0].kind,
    "values",
  );
}

for (const gap of [true, false]) {
  const task = context.createTask("brueche_kuerzen", 6, {
    variant: "reduce",
    worksheetColumn: { gap },
  });
  const { values, result } = task.qualityData;
  assert.ok(gap ? values.includes(result) : values[0] === result);
}

const quadratic = context.createTask("quadratische_gleichungen", 9, {
  variant: "normalform",
  mode: "calculator",
});
assert.ok(quadratic.solution.includes(quadratic.qualityData.result));
assert.equal(quadratic.qualityData.variant, "normalform");
assert.equal(
  audit.report([
    { ...quadratic, type: "quadratische_gleichungen" },
    {
      ...quadratic,
      type: "quadratische_normalform_umgeformt",
      textDisplay: "Andere Gleichung",
      qualityData: { ...quadratic.qualityData, values: [999, 888] },
    },
  ])[0].kind,
  "answer",
);

console.log("Arbeitsblattprüfung erfolgreich");
