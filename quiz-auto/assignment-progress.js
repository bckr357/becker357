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
