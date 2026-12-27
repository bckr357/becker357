import test from "node:test";
import assert from "node:assert/strict";
import {
  assignmentGroups,
  groupChanges,
  groupProgress,
  assignmentGoalPercent,
  updateAssignmentProgress,
} from "../quiz-auto/assignment-progress.js";

const input = {
  taskType: "a",
  target: 2,
  enabled: true,
  studentIds: ["one"],
  helpDisabled: true,
  parts: [{ taskType: "b", targetMode: "streak", target: 3 }],
};
let id = 0;
const save = (settings, data = input) =>
  groupChanges(settings, data, { a: 5, b: 6 }, () => String(++id), 100);

test("Sammelauftrag trennt Serien und Gesamtzahl und begrenzt jedes Teilziel", () => {
  const settings = save({});
  const [parts, single] = assignmentGroups({ ...settings, c: { target: 1 } });
  assert.equal(parts.length, 2);
  assert.equal(single.length, 1);
  const [a, b] = parts;
  assert.notEqual(a.assignmentId, b.assignmentId);
  assert.ok(
    parts.every((p) => p.helpDisabled && p.assignedStudentIds[0] === "one"),
  );
  const progress = {
    [a.assignmentId]: { a: { correct: 100 } },
    [b.assignmentId]: {},
  };
  const answer = (correct) => {
    const record = progress[b.assignmentId];
    record.b = updateAssignmentProgress(record.b, b, correct, 200);
    return assignmentGoalPercent(groupProgress(parts, progress), 5);
  };
  assert.deepEqual(
    [true, true, false, true, true, true, false].map(answer),
    [60, 80, 40, 60, 80, 100, 100],
  );
});

test("Zielartwechsel startet nur das geaenderte Teilziel neu", () => {
  const settings = save({});
  const changed = save(settings, {
    ...input,
    groupId: settings.a.groupId,
    parts: [{ taskType: "b", target: 4 }],
  });
  assert.equal(changed.a.assignmentId, settings.a.assignmentId);
  assert.notEqual(changed.b.assignmentId, settings.b.assignmentId);
  assert.equal(changed.b.groupId, settings.a.groupId);
  const reduced = save(settings, {
    ...input,
    groupId: settings.a.groupId,
    parts: [],
  });
  assert.equal(reduced.b, null);
  assert.equal(reduced.a.groupId, null);
});

test("Keine Typkonflikte, doppelten Typen oder ungueltigen Ziele", () => {
  assert.throws(() => save({ b: { target: 1 } }));
  assert.throws(() => save(save({})));
  assert.throws(() => save({}, { ...input, parts: [input] }));
  assert.throws(() => save({}, { ...input, target: 0 }));
  assert.throws(() => save({}, { ...input, studentIds: [] }));
});
