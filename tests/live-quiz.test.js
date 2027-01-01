import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import "../quiz-auto/live-scoring.js";
import "../quiz-auto/grading.js";

const { evaluate, schedule, standings } = globalThis.LiveScoring;
const check = globalThis.quizAutoGrading.isCorrect;
function game() {
  return {
    state: { id: "game", round: "r", phase: "locked", factor: 1 },
    members: { game: { a: "Anna", b: "Ben", c: "Clara", d: "David" } },
    task: {
      type: "test",
      answer: JSON.stringify({ kind: "number", value: 7 }),
    },
    entries: {
      r: {
        a: { input: "7" },
        b: { input: "7", helped: true },
        c: { input: "10" },
      },
    },
  };
}

test("Live: Vorzeichenfehler gibt weder Punkte noch Serienbonus", () => {
  const g = game();
  g.entries.r.a.input = "-7";
  evaluate(g, check, globalThis.quizAutoGrading.isPartial);
  assert.equal(g.scores.a.partial, true);
  assert.equal(g.scores.a.correct, false);
  assert.equal(g.scores.a.streak, 0);
  assert.equal(g.scores.a.gain, 0);
});

test("Live: Gleichstand der Serien, Hilfe, kein Zeitbonus und einmalige Wertung", () => {
  const g = game();
  evaluate(g, check);
  assert.deepEqual(
    standings(g).map((r) => [r.points, r.bonus, r.rank]),
    [
      [5, 3, 1],
      [4, 3, 2],
      [0, 0, 3],
      [0, 0, 3],
    ],
  );
  assert.equal(evaluate(g, check), undefined);
  assert.equal(g.scores.a.points, 5);
  assert.equal(g.history.r.details.b.helped, true);
  assert.equal(g.scores.d.answered, false);
});

test("Live: doppelte Grundpunkte, fester Bonus, Serienende und neuer Einstieg", () => {
  const g = game();
  evaluate(g, check);
  g.state = { ...g.state, phase: "locked", round: "next", factor: 2 };
  g.entries = {
    next: {
      a: { input: "7" },
      b: { input: "0" },
      c: { input: "7", helped: true },
      d: { input: "7" },
    },
  };
  evaluate(g, check);
  assert.deepEqual(
    standings(g).map((r) => [r.name, r.points, r.streak, r.rank]),
    [
      ["Anna", 12, 2, 1],
      ["Ben", 4, 0, 2],
      ["David", 4, 1, 2],
      ["Clara", 2, 1, 4],
    ],
  );
  assert.equal(g.scores.b.best, 1);
  assert.equal(g.scores.a.gain, 7);
  assert.equal(g.scores.c.gain, 2);
});

test("Live: keine richtige Antwort, kein Bonus, keine Wertung vor Sperre", () => {
  const g = game();
  g.state.phase = "open";
  assert.equal(evaluate(g, check), undefined);
  g.state.phase = "locked";
  g.entries = { r: { a: { input: " " }, b: { input: "6" } } };
  evaluate(g, check);
  assert.ok(standings(g).every((r) => r.rank === 1 && !r.bonus && !r.points));
});

test("Live: Reihenfolge und gleichmäßige Zufallsdurchgänge", () => {
  const types = ["b", "c", "a"];
  assert.deepEqual(schedule(types, false), types);
  assert.deepEqual(schedule(types, true).sort(), ["a", "b", "c"]);
  assert.deepEqual(types, ["b", "c", "a"]);
});

test("Live: Quiz-Auto-Katalog und Varianten erzeugen speicherbare Antworten", () => {
  const ctx = vm.createContext({ performance });
  ctx.window = ctx;
  const html = readFileSync("quiz-auto/index.html", "utf8");
  for (const [, file] of html.matchAll(
    /<script src="\.\.\/((?:js|generator)\/[^"?]+\.js)/g,
  )) {
    if (file.includes("site-")) continue;
    vm.runInContext(readFileSync(file, "utf8"), ctx, { filename: file });
  }
  const catalog = ctx.MTGTaskTypes;
  for (const grade of ["GS", 5, 6, 7, 8, 9, 10]) {
    for (const type of catalog.forGrade("quiz", catalog.quizGradeKey(grade))) {
      for (const variant of [
        undefined,
        ...Object.keys(catalog.quizVariantChoices[type] || {}),
      ]) {
        const task = ctx.createTask(type, grade, { mode: "quiz", variant });
        assert.ok(
          task.textDisplay && task.answer != null,
          [grade, type, variant].join(" "),
        );
        const saved = JSON.parse(JSON.stringify(task.answer));
        assert.equal(typeof check(saved, "123"), "boolean");
      }
    }
  }
});
