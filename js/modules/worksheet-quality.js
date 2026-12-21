// Ein Index pro Arbeitsblatt. Die Merkmale werden weder gespeichert noch gedruckt.
window.createWorksheetQuality = (tasks = [], position = tasks.length) => {
  const seen = new Map();
  const start = performance.now();
  const normalize = (value) =>
    String(value ?? "")
      .replace(/\\[\[\]()]/g, "")
      .replace(/\\,|\s/g, "")
      .replace(/\{,\}|,/g, ".");

  const numeric = (value) => {
    if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
    const fraction = value.match(/^(-?)\\[dt]?frac\{(-?\d+)\}\{(\d+)\}$/);
    if (fraction && Number(fraction[3])) {
      return (
        ((fraction[1] ? -1 : 1) * Number(fraction[2])) / Number(fraction[3])
      );
    }
    return null;
  };

  const fingerprint = (task, type = "") => {
    const text = task.textDisplay || task.textPrint || "";
    const keys = new Set([
      "text:" + (text.includes("<") ? text : normalize(text)),
    ]);
    if (typeof task.solution !== "string" || task.solution.includes("<"))
      return keys;
    const equation = normalize(task.solution)
      .replace(/\\boldsymbol\{((?:[^{}]|\{[^{}]*\})*)\}/g, "$1")
      .replace(/[()]/g, "")
      .split("\\quad")[0]
      .replace(/\\underset\{[^{}]*\}\{=\}/g, "=");
    const parts = equation.split("=");
    const expression = parts[0];
    let answer = numeric(parts.at(-1));
    const binary = expression.match(
      /^(-?\d+(?:\.\d+)?)([+:-]|\\cdot)(-?\d+(?:\.\d+)?)$/,
    );
    if (binary) {
      const [, first, op, second] = binary;
      const a = Number(first),
        b = Number(second);
      const group = op === "+" || op === "-" ? "sum" : "product";
      if (answer !== null)
        keys.add("family:" + group + [a, b, answer].sort().join("|"));
      keys.add("pair:" + [a, b].sort().join("|"));
      // Die vorgegebene Reihe bzw. der feste Divisor darf sich wiederholen.
      const fixed = type?.match(/^(?:einmaleins|geteilt_durch)_(\d+)$/);
      for (const n of [a, b]) {
        if (!fixed || n !== Number(fixed[1])) keys.add("operand:" + n);
      }
      const question = normalize(text).split("=")[0];
      if (question.includes("\\underline"))
        answer = question.startsWith("\\underline") ? a : b;
    } else {
      const power = expression.match(/^(-?\d+)\^\{?(\d+)\}?$/);
      const root = expression.match(/^\\sqrt(?:\[(\d+)\])?\{(-?\d+)\}$/);
      if (power) keys.add("family:power:" + power[2] + ":" + answer);
      if (root) keys.add("family:power:" + (root[1] || 2) + ":" + root[2]);
      if (/^-?\d+(?:\\cdot-?\d+){2,}$/.test(expression)) {
        for (const n of expression.split("\\cdot")) keys.add("operand:" + n);
      }
    }
    if (answer !== null) {
      keys.add("answer:" + answer);
      keys.add("block:" + type + ":" + answer);
      if (answer) keys.add((answer > 0 ? "positive:" : "negative:") + type);
    }
    return keys;
  };

  const remember = (keys, index) =>
    keys.forEach((key) => {
      const old = seen.get(key);
      const closer =
        old && Math.abs(position - old.index) < Math.abs(position - index);
      seen.set(key, {
        count: (old?.count ?? 0) + 1,
        index: closer ? old.index : index,
      });
    });

  // Beim Austausch auch die Nachbarn rechts und unterhalb berücksichtigen.
  const cells = (value) =>
    [
      ...String(value).matchAll(
        /<td class="two-column-task-cell">([\s\S]*?)<\/td>/g,
      ),
    ].map((match) => match[1]);
  tasks.forEach((task, index) => {
    const texts = cells(task.textDisplay);
    if (!texts.length) return remember(fingerprint(task, task.type), index);
    const solutions = cells(task.solution);
    texts.forEach((textDisplay, i) =>
      remember(
        fingerprint({ textDisplay, solution: solutions[i] }, task.type),
        index,
      ),
    );
  });

  const score = (keys) => {
    let cost = 0;
    for (const key of keys) {
      const hit = seen.get(key);
      if (!hit) continue;
      const distance = Math.abs(position - hit.index);
      const near = distance <= 1;
      const count = hit.count;
      switch (key.split(":", 1)[0]) {
        case "text":
          cost += 1000 + count * 10 + (near ? 100 : 0);
          break;
        case "family":
          cost += 50 + (near ? 30 : 0);
          break;
        case "answer":
          cost += 40 * count + (distance === 0 ? 300 : near ? 80 : 0);
          break;
        case "block":
          cost += 30;
          break;
        case "pair":
          cost += 35 + (near ? 20 : 0);
          break;
        case "operand":
          cost += Math.min(8, count - 1) + (near ? 4 : 0);
          break;
        case "positive":
        case "negative": {
          // Erst nach dem ersten Auftreten beider Vorzeichen ausgleichen.
          const opposite = seen.get(
            key.startsWith("positive:")
              ? key.replace("positive:", "negative:")
              : key.replace("negative:", "positive:"),
          );
          if (opposite && count > opposite.count)
            cost += Math.min(20, 5 * (count - opposite.count));
          break;
        }
      }
    }
    return cost;
  };

  const choose = (generate, pairPenalty = () => 0, type = "") => {
    let best = generate();
    let keys = fingerprint(best, type);
    let penalty = pairPenalty(best);
    let cost = score(keys) + penalty;
    const gap = best.textDisplay?.includes("\\underline");
    // Wenige Zusatzversuche, bei kleinen erschöpften Zahlenräumen begrenzt.
    for (let i = 0; cost && i < 15; i++) {
      if (
        !penalty &&
        (i >= (cost >= 30 ? 6 : 2) || performance.now() - start > 300)
      )
        break;
      const candidate = generate();
      if (candidate.textDisplay?.includes("\\underline") !== gap) continue;
      const nextKeys = fingerprint(candidate, type);
      const nextPenalty = pairPenalty(candidate);
      const nextCost = score(nextKeys) + nextPenalty;
      // Ein passendes Spaltenpaar hat Vorrang vor früheren Zeilen.
      if (
        nextPenalty < penalty ||
        (nextPenalty === penalty && nextCost < cost)
      ) {
        best = candidate;
        keys = nextKeys;
        penalty = nextPenalty;
        cost = nextCost;
      }
    }
    remember(keys, position);
    return best;
  };
  return {
    choose,
    nextRow: () => {
      position++;
    },
  };
};
