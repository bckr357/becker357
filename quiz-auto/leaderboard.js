import { assignmentTargetMode } from "./assignment-progress.js";

export async function buildClassLeaderboard(read, classId, dateKey) {
  const dateMatch = /^\d{4}-\d{2}-\d{2}$/.exec(String(dateKey || ""));
  if (!dateMatch) throw new Error("Bitte ein gültiges Datum auswählen.");

  const [year, month, day] = dateKey.split("-").map(Number);
  const dayStart = new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
  const dayEnd = new Date(year, month - 1, day, 23, 59, 59, 999).getTime();

  const [members, classSettings] = await Promise.all([
    read(`classes/${classId}/memberIds`),
    read(`classTaskSettings/${classId}`),
  ]);
  const memberIds = Object.keys(members || {});
  const settings = classSettings || {};

  const activeSettings = Object.entries(settings).filter(([, setting]) => {
    if (!setting.enabled) return false;
    const assignedAt = setting.assignedAt || 0;
    const effectiveUntil = setting.effectiveUntil || setting.dueAt || null;
    return (
      assignedAt <= dayEnd && (!effectiveUntil || effectiveUntil >= dayStart)
    );
  });

  const leaderboard = [];
  for (const studentId of memberIds) {
    const [profile, results] = await Promise.all([
      read(`students/${studentId}/profile`),
      read(`students/${studentId}/results`),
    ]);
    if (!profile?.active) continue;
    if (profile.classId && profile.classId !== classId) continue;

    const recipientSettings = activeSettings.filter(([, setting]) => {
      const recipientIds = setting.assignedStudentIds;
      if (recipientIds == null) return true;
      return Array.isArray(recipientIds)
        ? recipientIds.includes(studentId)
        : !!recipientIds[studentId];
    });
    if (!recipientSettings.length) continue;

    const settingByAssignment = new Map(
      recipientSettings.map(([taskType, setting]) => [
        setting.assignmentId || `legacy-${taskType}`,
        { taskType, setting },
      ]),
    );
    const settingByLegacyTask = new Map(
      recipientSettings.map(([taskType, setting]) => [
        taskType,
        {
          assignmentId: setting.assignmentId || `legacy-${taskType}`,
          taskType,
          setting,
        },
      ]),
    );
    const events = Object.values(results || {})
      .filter((event) => {
        if (!event || event.timestamp < dayStart || event.timestamp > dayEnd)
          return false;

        if (event.countedForAssignment === false) return false;

        if (settingByAssignment.has(event.assignmentId)) return true;

        const legacySetting = event.assignmentId
          ? null
          : settingByLegacyTask.get(event.taskType);
        return !!legacySetting && event.countedForAssignment !== false;
      })
      .sort((left, right) => (left.timestamp || 0) - (right.timestamp || 0));

    if (!events.length) continue;

    const assignmentStats = new Map();
    let longestStreak = 0;
    for (const event of events) {
      const key = event.assignmentId;
      if (!assignmentStats.has(key)) {
        assignmentStats.set(key, {
          attempted: 0,
          correct: 0,
          streak: 0,
          longestStreak: 0,
        });
      }
      const values = assignmentStats.get(key);
      values.attempted++;
      if (event.correct) {
        values.correct++;
        values.streak++;
        values.longestStreak = Math.max(values.longestStreak, values.streak);
        longestStreak = Math.max(longestStreak, values.longestStreak);
      } else {
        values.streak = 0;
      }
    }

    const assignments = [];
    let score = 0;
    let totalAttempted = 0;
    let totalCorrect = 0;
    for (const [assignmentId, values] of assignmentStats) {
      const assignment = settingByAssignment.get(assignmentId);
      if (!assignment) continue;
      const target = Math.max(1, Number(assignment.setting.target) || 1);
      const targetProgress =
        assignmentTargetMode(assignment.setting) === "streak"
          ? values.longestStreak
          : values.correct;
      const completion = Math.min(1, targetProgress / target) * 50;
      const accuracy = values.correct / values.attempted;
      const accuracyBonus = values.attempted >= 5 ? accuracy * 40 : 0;
      const streakPoints = Math.min(10, values.longestStreak);
      const points = Math.round(completion + accuracyBonus) + streakPoints;
      const completionPoints = Math.round(completion);
      // Die angezeigten Anteile sollen sich zur gerundeten Gesamtpunktzahl addieren.
      const accuracyPoints = points - completionPoints - streakPoints;

      assignments.push({
        assignmentId,
        taskType: assignment.taskType,
        correct: values.correct,
        attempted: values.attempted,
        accuracyPercent: Math.round(accuracy * 100),
        longestStreak: values.longestStreak,
        completionPoints,
        accuracyPoints,
        streakPoints,
        points,
      });
      score += points;
      totalAttempted += values.attempted;
      totalCorrect += values.correct;
    }
    const accuracyPercent = totalAttempted
      ? Math.round((totalCorrect / totalAttempted) * 100)
      : 0;

    leaderboard.push({
      studentId,
      name: profile.displayName || studentId,
      score,
      assignments,
      correct: totalCorrect,
      attempted: totalAttempted,
      accuracyPercent,
      longestStreak,
    });
  }

  return leaderboard.sort(
    (left, right) =>
      right.score - left.score ||
      right.accuracyPercent - left.accuracyPercent ||
      right.longestStreak - left.longestStreak ||
      left.name.localeCompare(right.name, "de"),
  );
}
