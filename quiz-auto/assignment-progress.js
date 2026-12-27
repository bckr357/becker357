export function assignmentTargetMode(setting) {
  return setting.targetMode === "streak" ? "streak" : "correct";
}

export function assignmentGoalProgress(setting, values) {
  if (assignmentTargetMode(setting) === "correct")
    return Number(values.correct) || 0;
  const bestStreak = Number(values.bestStreak) || 0;
  return bestStreak >= setting.target ? bestStreak : Number(values.streak) || 0;
}

export function assignmentGoalPercent(progress, target) {
  if (!(target > 0)) return 0;
  if (progress >= target) return 100;
  return Math.min(99, Math.round((progress / target) * 100));
}

export function updateAssignmentProgress(current, setting, correct, now) {
  const value = {
    attempted: 0,
    correct: 0,
    wrong: 0,
    streak: 0,
    bestStreak: 0,
    ...current,
  };
  value.attempted++;
  value.lastSeen = now;
  if (correct) {
    value.correct++;
    value.streak++;
    value.bestStreak = Math.max(value.bestStreak, value.streak);
  } else {
    value.wrong++;
    value.streak = 0;
  }
  const reachedGoal =
    setting.target > 0 &&
    assignmentGoalProgress(setting, value) >= setting.target;
  value.completedAt = reachedGoal ? value.completedAt || now : null;
  return value;
}

// Keep a separate assignmentId per type for progress, event history and scoring.
export function assignmentGroups(settings) {
  const groups = new Map();
  for (const [taskType, setting] of Object.entries(settings)) {
    const key = setting.groupId || taskType;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...setting, taskType });
  }
  return [...groups.values()];
}

export function groupProgress(parts, progress) {
  return parts.reduce(
    (sum, part) =>
      sum +
      Math.min(
        part.target,
        assignmentGoalProgress(
          part,
          progress?.[part.assignmentId]?.[part.taskType] || {},
        ),
      ),
    0,
  );
}

export function groupChanges(settings, input, grades, uuid, now, choices = {}) {
  const old = settings[input.taskType];
  if ((old?.groupId || null) !== (input.groupId || null))
    throw new Error("Auftrag geändert. Bitte neu laden.");
  const parts = [input, ...input.parts];
  const changes = {};
  if (old?.groupId) {
    for (const [type, item] of Object.entries(settings))
      if (item.groupId === old.groupId) changes[type] = null;
  }
  if (
    !input.studentIds?.length ||
    new Set(parts.map((p) => p.taskType)).size !== parts.length
  )
    throw new Error("Bitte Schüler und unterschiedliche Typen wählen.");
  const groupId = parts.length > 1 ? old?.groupId || uuid() : null;
  for (const part of parts) {
    const type = part.taskType;
    const previous = settings[type];
    if (previous && (!old?.groupId || previous.groupId !== old.groupId))
      throw new Error(
        "Dieser Typ ist bereits vergeben. Bitte zuerst den bestehenden Auftrag bearbeiten oder löschen.",
      );
    if (!Number.isSafeInteger(part.target) || part.target < 1)
      throw new Error("Jede Anzahl muss eine ganze Zahl ab 1 sein.");
    const targetMode = assignmentTargetMode(part);
    const options = Object.keys(choices[type] ?? {});
    const selected = options.filter((id) => part.variants?.includes(id));
    if (options.length && part.variants && !selected.length)
      throw new Error("Bitte mindestens einen Untertyp auswählen.");
    const variants =
      selected.length && selected.length < options.length ? selected : null;
    const keep =
      previous &&
      !(input.enabled && !previous.enabled) &&
      assignmentTargetMode(previous) === targetMode &&
      JSON.stringify(previous.variants || null) === JSON.stringify(variants);
    changes[type] = {
      groupId,
      targetMode,
      variants,
      target: part.target,
      helpDisabled: !!input.helpDisabled,
      enabled: !!input.enabled,
      assignedStudentIds: input.studentIds,
      minimumGrade: grades[type] ?? null,
      assignmentId: keep ? previous.assignmentId : uuid(),
      assignedAt: input.enabled ? (keep && previous.assignedAt) || now : null,
      dueAt: input.dueAt || null,
      effectiveUntil: input.dueAt || null,
    };
  }
  return changes;
}
