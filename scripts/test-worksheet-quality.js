import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = vm.createContext({ performance });
context.window = context;
for (const path of [
  "js/utils.js",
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
      const { solution } = context.createTask(type, 7, {
        worksheetColumn: { gap, isLeft },
      });
      assert.equal(solution.split("\\boldsymbol").length, 2, solution);
      if (!gap) assert.match(solution, /\\boldsymbol\{[^=]+\}\s*\\[\])]/, solution);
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

const preferAlternative = (existing, initial, alternative) => {
  let attempts = 0;
  const result = context
    .createWorksheetQuality(existing)
    .choose(() => (attempts++ ? alternative : initial));
  assert.equal(result, alternative);
};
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

vm.runInContext(
  "let seed = 42; Math.random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296",
  context,
);
const type = "natuerliche_zahlen_addieren_subtrahieren";
const state = Object.fromEntries(
  Object.entries({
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
    if (entry.textDisplay.match(/\\underline/g)?.length === 2) bothGaps++;
  }
}
assert.ok(bothGaps > 280 && bothGaps < 440);
const previous = JSON.stringify(state.tasks.value);
generator.generateTaskByType(type, "default", {}, 3);
assert.equal(JSON.stringify(state.tasks.value), previous);
assert.doesNotMatch(
  generator.generateTaskByType(type, "quiz").textDisplay,
  /two-column-task/,
);
console.log("Arbeitsblattprüfung erfolgreich");
