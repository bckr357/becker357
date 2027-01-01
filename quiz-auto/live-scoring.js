// The same rules run in the dashboard and in the deterministic scoring tests.
globalThis.LiveScoring = (() => {
  function schedule(types, random) {
    const queue = [...types];
    if (random)
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    return queue;
  }

  function standings(game) {
    let number = Object.keys(game.scores || {}).length;
    return Object.entries(game.members?.[game.state.id] || {})
      .map(([id, name]) => ({
        id,
        name,
        alias: game.scores?.[id]?.alias || "Spieler " + ++number,
        points: 0,
        streak: 0,
        ...game.scores?.[id],
      }))
      .sort(
        (a, b) => b.points - a.points || a.name.localeCompare(b.name, "de"),
      );
  }

  function evaluate(game, check, checkPartial) {
    const { state, task } = game;
    if (state.phase !== "locked") return;
    const entries = game.entries?.[state.round] || {};
    const rows = standings(game);
    const details = {};
    let longest = 0;
    const answer = JSON.parse(task.answer);
    for (const row of rows) {
      const { input = "", helped = false } = entries[row.id] || {};
      const correct = !!input.trim() && check(answer, input);
      row.streak = correct ? row.streak + 1 : 0;
      longest = Math.max(longest, row.streak);
      details[row.id] = { input, helped, correct };
      if (!correct && checkPartial?.(answer, input)) details[row.id].partial = true;
    }
    const scores = {};
    for (const row of rows) {
      const { correct, helped } = details[row.id];
      const bonus = longest > 0 && row.streak === longest ? 3 : 0;
      const gain = (correct ? (helped ? 1 : 2) * state.factor : 0) + bonus;
      scores[row.id] = {
        alias: row.alias,
        points: row.points + gain,
        streak: row.streak,
        best: Math.max(row.best || 0, row.streak),
        correctCount: (row.correctCount || 0) + Number(correct),
        played: (row.played || 0) + 1,
        correct,
        ...(details[row.id].partial ? { partial: true } : {}),
        helped,
        gain,
        bonus,
        answered: !!details[row.id].input.trim(),
        round: state.round,
      };
    }
    const points = Object.values(scores).map((s) => s.points);
    for (const score of Object.values(scores))
      score.rank = 1 + points.filter((p) => p > score.points).length;
    game.scores = scores;
    game.history ??= {};
    game.history[state.round] = {
      index: Object.keys(game.history).length,
      type: task.type,
      factor: state.factor,
      details,
    };
    state.phase = "result";
    delete game.entries;
    return game;
  }
  return { schedule, standings, evaluate };
})();
