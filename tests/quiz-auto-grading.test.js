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
  "generator/tasks.js",
  "quiz-auto/grading.js",
  "quiz-auto/mathKeyInput.js",
]) {
  vm.runInContext(readFileSync(new URL("../" + path, import.meta.url), "utf8"), context, { filename: path });
}
const { isCorrect } = context.quizAutoGrading;

test("Mathe-Tastatur behält bei Fokuswechsel die Eingabereihenfolge und Cursorposition", () => {
  const component = context.MathKeyInputComponent;
  let focused = false;
  const input = {
    selectionStart: 0,
    selectionEnd: 0,
    focus() { focused = true; },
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
  for (const input of valid) assert.equal(isCorrect(answer, input), true, input);
  for (const input of invalid) assert.equal(isCorrect(answer, input), false, input);
}

test("Zahlen und Winkel pruefen den ganzen Ausdruck und die passende Einheit", () => {
  const invalid = ["70 cm", "70%", "7000%", "70%%", "7%0", "70 80", "70+10", "70abc", "71", ""];
  check({ kind: "number", value: 70 }, ["70", "x = 70", "140 / 2"], [...invalid, "70\u00b0"]);
  check({ kind: "number", value: 70, unit: "\u00b0", unitOptional: true },
    ["70", "70 \u00b0", "70,0", "70.0\u00b0", "70 Grad", "\u03b1\u2081 = 70\u00b0"], invalid);
  check({ kind: "number", value: 70, unit: "m\u00b2" },
    ["70 qm", "70m^2", "70 m\u00b2"], ["70", "70 m", "70 cm2", "70 m 2", "70 m2%"]);
  check({ kind: "number", value: 25, unit: "%", unitOptional: true },
    ["25", "25%"], ["2500%", "25%%", "0,25%"]);
  check({ kind: "either", options: [0.25, 25], percentValue: 25 },
    ["0,25", "1/4", "25", "25%"], ["0,25%", "25 cm", "2%5"]);
  check({ kind: "either", options: [-7, 7] }, ["\u22127", "7"], ["7%","7m","7 8"]);
});

test("Brueche und Listen lassen nur gueltige Werte und angeforderte Schreibweisen zu", () => {
  check({ kind: "fraction", num: 1, den: 2 },
    ["2 / 4", "0,5", "1:2"], ["1/2kg", "1/2 + 1", "50%", "1/0"]);
  check({ kind: "fraction", num: 1, den: 2, requireReduced: true },
    ["1 / 2"], ["2/4", "0,5", "0.5/1", "-1/-2"]);
  check({ kind: "list", values: [2, 3, 5] },
    ["5, 2, 3", "5,2,3", "5 2 3", "5; 2; 3"], ["5; 2; 3cm", "5;;2;3", "5;2;3;", "5 2 2", "5;2;300%"]);
  check({ kind: "list", values: [] }, [], ["", "Keine"]);
});

test("Terme und Gleichungen verarbeiten Potenzen und weisen ungueltige Syntax zurueck", () => {
  check({ kind: "expression", expr: "2x^2-x" },
    ["2x\u00b2-x", "-x+2*x**2"], ["2x^2-x+", "2x^2-x//2", "2x^2-x cm"]);
  check({ kind: "expression", expr: "-x^2" }, ["-x^2", "-(x*x)"], ["x^2", "x^"]);
  check({ kind: "expression", expr: "y=2x+3" }, ["y = 2*x+3", "2x+3=y"], ["y=2x+", "y=2x+30"]);
  check({ kind: "equation", options: ["42/6=7"] }, ["42 : 6 = 7", "7 = 42/6"], ["42/6=7%", "4 2/6=7"]);
});

test("Erzeugte Winkelaufgaben akzeptieren Grad und lehnen Prozent ab", () => {
  for (const type of ["winkel", "winkelsaetze"]) {
    for (let i = 0; i < 30; i++) {
      const { answer } = context.createTask(type, 6, { mode: "quiz" });
      for (const value of answer.options ?? [answer.value]) {
        check(answer, [String(value), value + "\u00b0", value + " Grad"], [value + "%", value + "cm"]);
      }
    }
  }
});
