import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const context = vm.createContext({ performance });
context.window = context;
for (const path of [
  "js/utils.js",
  "js/solver/solver-base.js",
  "js/solver/line-solver.js",
  "js/renderer/renderer-base.js",
  "js/renderer/line-renderer.js",
  "js/renderer/fraction-renderer.js",
  "js/solver/fraction-solver.js",
  "js/bruchlabor-generator.js",
  "generator/tasks.js",
  "quiz-auto/grading.js",
  "quiz-auto/mathKeyInput.js",
]) {
  vm.runInContext(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    context,
    { filename: path },
  );
}
const { isCorrect } = context.quizAutoGrading;

test("Teilweise richtig bei fehlenden Werten, Vorzeichen und Kürzen", () => {
  const { isPartial } = context.quizAutoGrading;
  for (const [answer, partial, wrong, correct] of [
    [{ kind: "list", values: [-3, 3] }, "3", "3;4", "-3;3"],
    [{ kind: "list", values: [2, 3, 6, 9] }, "2, 3", "2, 2", "2 3 6 9"],
    [{ kind: "number", value: -4 }, "4", "5", "-4"],
    [{ kind: "number", value: 4, unit: "m" }, "−4 m", "-4 cm", "4 m"],
    [{ kind: "linear", value: 4 }, "x=-4", "x=-5", "x=4"],
    [{ kind: "fraction", num: 1, den: 2, requireReduced: true }, "2/4", "2/5", "1/2"],
    [{ kind: "fraction", num: -1, den: 2 }, "1/2", "1/3", "-1/2"],
    [{ kind: "either", options: [4, -4] }, null, "5", "-4"],
  ]) {
    if (partial) {
      assert.equal(isCorrect(answer, partial), false);
      assert.equal(isPartial(answer, partial), true, partial);
    }
    assert.equal(isPartial(answer, wrong), false, wrong);
    assert.equal(isCorrect(answer, correct), true, correct);
    assert.equal(isPartial(answer, correct), false, correct);
    assert.equal(isPartial(answer, ""), false);
  }
});

test("Mathe-Tastatur behält bei Fokuswechsel die Eingabereihenfolge und Cursorposition", () => {
  const component = context.MathKeyInputComponent;
  let focused = false;
  const input = {
    selectionStart: 0,
    selectionEnd: 0,
    focus() {
      focused = true;
    },
    setSelectionRange(start, end) {
      // Auf Touch-Geräten springt die Auswahl ohne Eingabefokus zurück.
      this.selectionStart = focused ? start : 0;
      this.selectionEnd = focused ? end : 0;
    },
  };
  const keyboard = {
    ...component.methods,
    keyboardOpen: true,
    modelValue: "",
    $refs: { input },
    $nextTick: (callback) => callback(),
    $emit(event, value) {
      assert.equal(event, "update:modelValue");
      this.modelValue = value;
    },
  };
  for (const key of ["1", "8", "⌫", "7", "←", "0"]) {
    focused = false;
    keyboard.handleKey(key);
  }
  assert.equal(keyboard.modelValue, "107");
  assert.ok(isCorrect({ kind: "number", value: 107 }, keyboard.modelValue));
});

function check(answer, valid, invalid) {
  for (const input of valid)
    assert.equal(isCorrect(answer, input), true, input);
  for (const input of invalid)
    assert.equal(isCorrect(answer, input), false, input);
}

test("Zahlen und Winkel pruefen den ganzen Ausdruck und die passende Einheit", () => {
  const invalid = [
    "70 cm",
    "70%",
    "7000%",
    "70%%",
    "7%0",
    "70 80",
    "70+10",
    "70abc",
    "71",
    "",
  ];
  check(
    { kind: "number", value: 70 },
    ["70", "x = 70", "140 / 2"],
    [...invalid, "70\u00b0"],
  );
  check(
    { kind: "number", value: 70, unit: "\u00b0", unitOptional: true },
    [
      "70",
      "70 \u00b0",
      "70,0",
      "70.0\u00b0",
      "70 Grad",
      "\u03b1\u2081 = 70\u00b0",
    ],
    invalid,
  );
  check(
    { kind: "number", value: 70, unit: "m\u00b2" },
    ["70 qm", "70m^2", "70 m\u00b2"],
    ["70", "70 m", "70 cm2", "70 m 2", "70 m2%"],
  );
  check(
    { kind: "number", value: 25, unit: "%", unitOptional: true },
    ["25", "25%"],
    ["2500%", "25%%", "0,25%"],
  );
  check(
    { kind: "either", options: [0.25, 25], percentValue: 25 },
    ["0,25", "1/4", "25", "25%"],
    ["0,25%", "25 cm", "2%5"],
  );
  check(
    { kind: "either", options: [-7, 7] },
    ["\u22127", "7"],
    ["7%", "7m", "7 8"],
  );
});

test("Brueche und Listen lassen nur gueltige Werte und angeforderte Schreibweisen zu", () => {
  check(
    { kind: "fraction", num: 1, den: 2 },
    ["2 / 4", "0,5", "1:2"],
    ["1/2kg", "1/2 + 1", "50%", "1/0"],
  );
  check(
    { kind: "fraction", num: 1, den: 2, requireReduced: true },
    ["1 / 2"],
    ["2/4", "0,5", "0.5/1", "-1/-2"],
  );
  check(
    { kind: "list", values: [2, 3, 5] },
    ["5, 2, 3", "5,2,3", "5 2 3", "5; 2; 3"],
    ["5; 2; 3cm", "5;;2;3", "5;2;3;", "5 2 2", "5;2;300%"],
  );
  check({ kind: "list", values: [] }, [], ["", "Keine"]);
});

test("Termproben unterscheiden unabhängig veränderliche Variablen", () => {
  check(
    { kind: "expression", expr: "-5x - 1", termMode: "collect" },
    ["-1-5x"],
    ["-5y+4"],
  );
  check(
    { kind: "expression", expr: "-49b + 42", termMode: "expand" },
    ["42-49b"],
    ["-49a-7"],
  );
  check(
    { kind: "expression", expr: "a+b", termMode: "collect" },
    ["b+a"],
    ["2a+1", "2b-1"],
  );
  check({ kind: "expression", expr: "y=2x+1" }, ["2x+1=y"], ["y=x+y"]);
});

test("Terme und Gleichungen verarbeiten Potenzen und weisen ungueltige Syntax zurueck", () => {
  check(
    { kind: "expression", expr: "2x^2-x" },
    ["2x\u00b2-x", "-x+2*x**2"],
    ["2x^2-x+", "2x^2-x//2", "2x^2-x cm"],
  );
  check(
    { kind: "expression", expr: "-x^2" },
    ["-x^2", "-(x*x)"],
    ["x^2", "x^"],
  );
  check(
    { kind: "expression", expr: "y=2x+3" },
    ["y = 2*x+3", "2x+3=y"],
    ["y=2x+", "y=2x+30"],
  );
  check(
    { kind: "equation", options: ["42/6=7"] },
    ["42 : 6 = 7", "7 = 42/6"],
    ["42/6=7%", "4 2/6=7"],
  );
});

test("Erzeugte Winkelaufgaben akzeptieren Grad und lehnen Prozent ab", () => {
  for (const type of ["winkel", "winkelsaetze"]) {
    for (let i = 0; i < 30; i++) {
      const { answer } = context.createTask(type, 6, { mode: "quiz" });
      for (const value of answer.options ?? [answer.value]) {
        check(
          answer,
          [String(value), value + "\u00b0", value + " Grad"],
          [value + "%", value + "cm"],
        );
      }
    }
  }
});

test("Offene Geometrie prüft genau einen vollständigen Maßsatz", () => {
  for (const [shape, goal, valid, invalid] of [
    [
      "rechteck",
      "A",
      ["1;12", "2,5 cm;4,8 cm", "3 m;4 m", "a=2,5 dm b=4,8m"],
      ["2;5", "-3;-4", "3;4;3;4"],
    ],
    ["rechteck", "u", ["1;5", "2,5;3,5"], ["0;6", "3+1;2", "2;10"]],
    ["dreieck", "A", ["8;3", "1,5;16"], ["4;3", "6;4;2"]],
    [
      "dreieck",
      "u",
      [
        "3;4;5",
        "4;4;4",
        "3 4 5",
        "A = 3 Zentimeter B = 4 C = 5",
        "a=3cm b=4 m c=5dm",
        "A ist gleich 3 Zentimeter B ist gleich 4 C ist gleich 5",
      ],
      ["6;3;3", "1;7;4", "3;4;4", "3;9", "3 4 5 6", "3+0 4 5", "3cm4m5dm"],
    ],
  ]) {
    const answer = { kind: "geometry", shape, goal, given: 12, unit: "cm" };
    for (const input of valid) assert.ok(isCorrect(answer, input), input);
    for (const input of [...invalid, "12", "", "2;;4"])
      assert.ok(!isCorrect(answer, input), input);
  }
});

test("Geometrie wechselt die Vorgaben und ignoriert Maßeinheiten nur bei der Eingabe", () => {
  const units = new Set();
  for (let i = 0; i < 500; i++) {
    const { answer, textDisplay } = context.createTask("geometrie", 7, {
      mode: "quiz",
    });
    const unit = answer.unit.replace("²", "");
    units.add(unit);
    assert.ok(textDisplay.includes(" " + unit));
    if (answer.kind === "number") {
      assert.ok(isCorrect(answer, answer.value + " Zentimeter"));
      assert.ok(isCorrect(answer, "A = " + answer.value + " m²"));
      assert.ok(!isCorrect(answer, answer.value + " 2"));
    }
  }
  assert.deepEqual(units, new Set(["cm", "dm", "m"]));
  assert.ok(!isCorrect({ kind: "number", value: 3, unit: "cm" }, "3 m"));
});
