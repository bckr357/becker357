import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const context = { Math: Object.create(Math) };
context.window = context;
runInNewContext(
  readFileSync(new URL("../js/utils.js", import.meta.url), "utf8"),
  context,
);
for (const name of ["task-types", "tasks-sachaufgaben"]) {
  runInNewContext(
    readFileSync(new URL(`../generator/${name}.js`, import.meta.url), "utf8"),
    context,
  );
}
const { MTGSachaufgaben: stories, MTGTaskTypes: catalog } = context.window;
const entries = Object.entries(stories.definitions);

test("Sachaufgaben folgen der Klassenstufe und haben eindeutige Link-IDs", () => {
  const ids = new Set();
  for (const [key, story] of entries) {
    assert.equal(context.window.MTGShareLinkTypeRegistry[key], story.id);
    for (const grade of catalog.GRADES) {
      for (const mode of ["default", "calculator"]) {
        assert.equal(
          catalog.forGrade(mode, grade).includes(key),
          catalog.isAvailable(story.reference, "default", grade),
        );
      }
      assert(!catalog.forGrade("quiz", grade).includes(key));
    }
    assert.ok(!ids.has(story.id));
    ids.add(story.id);
    assert.equal(stories.definitions[story.other].other, key);
    assert.notEqual(stories.definitions[story.other].multi, story.multi);
  }
  const counts = catalog.GRADES.map(
    (grade) =>
      entries.filter(
        ([, story]) =>
          !story.multi &&
          catalog.isAvailable(story.reference, "default", grade),
      ).length,
  );
  assert.deepEqual([...counts], [1, 3, 5, 8, 9, 9, 9]);
});

test("Einzelfragen und feste Teilaufgabenzahlen ohne Grafiken", () => {
  for (const [key, story] of entries) {
    const count = !story.multi
      ? 1
      : ["sach_prozent_teile", "sach_funktionen_teile"].includes(key)
        ? 3
        : 2;
    for (let i = 0; i < 50; i++) {
      const task = stories.create(key, {
        mode: i % 2 ? "standard" : "calculator",
        variant: story.name === "prozent" ? "allgemein" : undefined,
      });
      assert.equal(task.textDisplay, task.textPrint);
      assert.doesNotMatch(
        task.textPrint + task.solution,
        /NaN|undefined|Infinity|<(?:img|svg|canvas)\b/,
      );
      const labels = [...task.solution.matchAll(/(?:^|<br>)([abc])\) /g)].map(
        (m) => m[1],
      );
      assert.equal(labels.join(""), count === 1 ? "" : "abc".slice(0, count));
      for (const part of task.solution.split(/<br>[bc]\) /))
        assert.match(part, /=|<table/);
      if (["proportional", "zinsen", "prozent"].includes(story.name))
        assert.match(task.solution, /class="prop-solution-table"/);
      assert.equal(
        task.textPrint.split("<br>").length,
        count === 1 ? 1 : count + 1,
      );
      assert.equal(task.punkte, count);
    }
  }
});

test("Zwei aufeinanderfolgende Rabatte und Zuschuss nur auf die Unterkunft", () => {
  for (const random of [0, 0.99]) {
    context.Math.random = () => random;
    const task = stories.create("sach_prozent_teile", {});
    const rows = tableRows(task);
    if (random === 0) {
      assert.deepEqual(rows, [
        ["100 %", "48,00 €"],
        ["1 %", "0,48 €"],
        ["10 %", "4,80 €"],
      ]);
      assert.match(task.solution, /48,00 € − 4,80 € \+ 15,00 € = <b>58,20 €/);
    } else {
      assert.deepEqual(
        rows.filter((_, i) => i % 3 === 2),
        [
          ["30 %", "36,00 €"],
          ["100 % − 30 % = 70 %", "84,00 €"],
          ["100 % − 10 % = 90 %", "75,60 €"],
        ],
      );
      assert.deepEqual(rows[6], ["100 %", "84,00 €"]);
    }
  }
});

test("Alltagsprozente ab Klasse 7 mit Teilaufgaben und Quiz-Hilfen", () => {
  for (const path of ["generator/tasks.js", "quiz-auto/grading.js"])
    runInNewContext(readFileSync(new URL("../" + path, import.meta.url), "utf8"), context);
  assert(!catalog.isAvailable("prozent_alltag", "quiz", "klasse6"));
  assert(catalog.isAvailable("prozent_alltag", "quiz", "klasse7"));
  const expected = {
    mwst: [100, "Netto"],
    skonto: [100, "Skonto"],
    angebote: [5, "Differenz"],
    wertverlust: [20000, "Restwert"],
  };
  const old = context.Math.random;
  try {
    context.Math.random = () => 0;
    for (const [variant, [result, term]] of Object.entries(expected)) {
      const options = { variant, mode: "calculator" };
      const sheet = stories.create("sach_prozent_teile", options);
      assert.equal(sheet.punkte, 3);
      assert.match(sheet.textPrint, /<br>a\).*<br>b\).*<br>c\)/);
      assert.doesNotMatch(sheet.solution, /NaN|undefined|Infinity/);
      const quiz = context.createTask("prozent_alltag", 7, { mode: "quiz", variant });
      assert.equal(quiz.textDisplay, stories.create("sach_prozent", options).textPrint);
      assert.equal(quiz.answer.value, result);
      assert.ok(quiz.help.text.includes(term));
      assert.ok(context.quizAutoGrading.isCorrect(quiz.answer, result + " €"));
      assert.ok(!context.quizAutoGrading.isCorrect(quiz.answer, result + 1));
      assert.match(stories.create("sach_prozent", { mode: "standard", variant }).textPrint, /Klassenfahrt/);
    }
    context.Math.random = () => 0.99;
    const discount = stories.percentQuiz("skonto");
    assert.equal(discount.answer.value, 225);
    assert.equal(stories.percentQuiz("wertverlust").answer.value, 54562.5);
  } finally {
    context.Math.random = old;
  }
});

function tableRows(task) {
  return [...task.solution.matchAll(/<tr>(.*?)<\/tr>/gs)].map(([, row]) =>
    [...row.matchAll(/<td>(.*?)<\/td>/gs)].map(([, v]) =>
      v.replace(/<\/?b>/g, "").replace("&nbsp;", " "),
    ),
  );
}

test("Dreisatz, Jahreskapital, Gleichungen und Tarifvergleich", () => {
  context.Math.random = () => 0;
  const solution = (key) =>
    stories.create("sach_" + key + "_teile", { mode: "calculator" });
  assert.deepEqual(tableRows(solution("proportional")).slice(0, 3), [
    ["3 Hefte", "6,00 €"],
    ["1 Heft", "2,00 €"],
    ["5 Hefte", "10,00 €"],
  ]);
  assert.deepEqual(tableRows(solution("zinsen")).slice(-2), [
    ["200,00 €", "2,00 €", "202,00 €"],
    ["202,00 €", "2,02 €", "204,02 €"],
  ]);
  assert.match(
    solution("gleichungen").solution,
    /3x \+ 4 &= 19.*x &= 5.*5x \+ 4 &= 29/s,
  );
  assert.match(
    solution("funktionen").solution,
    /3x \+ 2 &= x \+ 8.*2x &= 6.*x &= 3/s,
  );
  context.Math.random = () => 0.99;
  assert.deepEqual(tableRows(solution("proportional")).slice(0, 3), [
    ["16 Personen", "63,00 €"],
    ["1 Person", "1.008,00 €"],
    ["18 Personen", "56,00 €"],
  ]);
});

test("Jahresgenerator-Links erhalten Einzel- und Teilaufgaben zusammen", () => {
  const window = {
    ...context.window,
    location: { href: "https://example.org/generator/" },
  };
  runInNewContext(
    readFileSync(
      new URL("../js/modules/share-link.js", import.meta.url),
      "utf8",
    ),
    { window, URL, atob, btoa },
  );
  const codec = window.MTGShareLinkModule.createCodec(
    window.MTGShareLinkTypeRegistry,
  );
  for (const taskMode of ["standard", "calculator"]) {
    const types = ["sach_rechnen", "sach_rechnen_teile"];
    const url = codec.write(window.location.href, {
      grade: 8,
      types,
      taskMode,
    });
    assert.deepEqual([...codec.read(url).types], types);
  }
});
