import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = vm.createContext({ Math: Object.create(Math) });
context.window = context;
for (const path of [
  "js/utils.js",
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
assert.equal(
  vm.runInContext("taskTypeDefinitions.wahr_falsch.punkte", context),
  1,
);
assert.ok(bank.length >= 97);
assert.equal(new Set(bank.map((row) => row[3])).size, bank.length);
for (let grade = 5; grade <= 10; grade++) {
  const rows = bank.filter(([minimum]) => minimum <= grade);
  assert.equal(new Set(rows.map((row) => row[2])).size, 2);
  assert.equal(new Set(rows.map((row) => row[1])).size, 2);
  rows.forEach(([, format, truth, statement, example], index) => {
    context.Math.random = () => (index + 0.5) / rows.length;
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
