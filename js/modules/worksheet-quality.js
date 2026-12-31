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

  const sortedNumbers = (values) => [...values].sort((a, b) => a - b).join("|");

  const isGap = (text, type) => {
    if (type === "potenzen") return text.includes("\\rightarrow");
    if (type?.startsWith("brueche_") && /\bx\b/.test(text)) return true;
    return text.includes("\\underline");
  };

  // Rechenartefakte wie 0.1 + 0.2 auf dieselbe Genauigkeit bringen.
  const canonical = (value) =>
    typeof value === "number" ? Number(value.toPrecision(12)) : value;

  const fingerprint = (task, type = "") => {
    // Umgestellte Normalformen gehören zu denselben quadratischen Gleichungen.
    if (type === "quadratische_normalform_umgeformt")
      type = "quadratische_gleichungen";
    const text = task.textDisplay || task.textPrint || "";
    const keys = new Set([
      "text:" + (text.includes("<") ? text : normalize(text)),
    ]);

    if (task.qualityData) {
      const { values, result, variant, features } = task.qualityData;
      const valid = (value) =>
        Number.isFinite(value) || typeof value === "string";
      if (
        Array.isArray(values) &&
        values.every(Number.isFinite) &&
        Array.isArray(features) &&
        features.every(valid) &&
        valid(result) &&
        typeof variant === "string"
      ) {
        const numbers = values.map(canonical);
        if (numbers.length) {
          const combination = sortedNumbers(numbers);
          keys.add("values:" + type + ":" + combination);
          keys.add("family:" + type + ":" + variant + ":" + combination);
        }
        let answer = canonical(result);
        if (type === "zinseszins" && numbers.length >= 2) {
          // Das erste Zinsjahr ist bei Anlage und Kredit gleich.
          keys.add("pair:zinseszins:" + numbers.slice(0, 2).join("|"));
        } else if (
          type === "indirekte_proportionalitaet" &&
          numbers.length === 3 &&
          Number.isFinite(answer)
        ) {
          // Beide Paare aus Anzahl und Zeit unabhängig von Fragerichtung und Kontext.
          const [count, time, target] = numbers;
          const second =
            variant === "anzahl" ? [answer, target] : [target, answer];
          const pairs = [[count, time], second]
            .map((pair) => pair.join("/"))
            .sort();
          keys.add(
            "values:indirekte_proportionalitaet:paare:" + pairs.join("|"),
          );
        } else if (
          type === "teilbarkeitsregeln" &&
          typeof answer === "string"
        ) {
          // Auch leere Häkchenzeilen bleiben beim Sortieren erhalten.
          const rows = answer.split("|").sort();
          answer = rows.join("|");
          for (const row of rows)
            keys.add("operand:teilbarkeitsregeln:zeile:" + row);
        }
        keys.add("answer:" + type + ":" + answer);
        keys.add("operand:" + type + ":variant:" + variant);
        for (const value of numbers) keys.add("operand:" + type + ":" + value);
        for (const feature of features)
          keys.add("operand:" + type + ":feature:" + canonical(feature));
        return keys;
      }
    }

    // Aus der Aufgabenanzeige lesen, damit auch importierte Aufgaben zählen.
    if (type === "winkelsaetze") {
      const given = [...text.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)]
        .map(([, label]) => label.replace(/<[^>]*>/g, "").trim())
        .filter((label) => /^\d+°$/.test(label))
        .map((label) => Number(label.slice(0, -1)));
      const answer =
        typeof task.solution === "string"
          ? task.solution.match(/=\s*(\d+)\^\{\\circ\}\s*\\[)\]]\s*$/)
          : null;
      if (given.length) {
        keys.add("values:winkelsaetze:" + sortedNumbers(given));
        for (const angle of given) keys.add("operand:winkelsaetze:" + angle);
        if (answer) {
          keys.add(
            "family:winkelsaetze:" +
              sortedNumbers([...given, Number(answer[1])]),
          );
        }
      }
      if (answer) keys.add("answer:winkelsaetze:" + Number(answer[1]));
      return keys;
    }

    if (type === "baumdiagramme") {
      const counts = [...text.matchAll(/(\d+)\s+\p{L}+\s+Kugeln?\b/gu)].map(
        ([, count]) => Number(count),
      );
      const mode = text.match(/\b(mit|ohne)\s+Zurücklegen\b/);
      if (counts.length) {
        const stock = sortedNumbers(counts);
        keys.add("values:baumdiagramme:" + stock);
        if (mode) keys.add("family:baumdiagramme:" + mode[1] + ":" + stock);
      }
      return keys;
    }

    if (typeof task.solution !== "string" || !task.solution) return keys;
    if (type === "wahr_falsch") {
      keys.add("answer:wahr_falsch:" + normalize(task.solution));
      return keys;
    }

    // Bei Bruchrechnungen kann vor dem bisherigen Lösungsweg ein Bild stehen.
    const solution =
      type?.startsWith("brueche_") && task.solution.startsWith("<div")
        ? task.solution.split("</div>").at(-1)
        : task.solution;
    if (solution.includes("<")) return keys;
    let equation = normalize(solution)
      .replace(/\\boldsymbol\{((?:[^{}]|\{[^{}]*\})*)\}/g, "$1")
      .replace(/[()]/g, "")
      .split("\\quad")[0]
      .replace(/\\underset\{[^{}]*\}\{=\}/g, "=");
    if (type?.startsWith("lineare_gleichungen")) {
      // Im letzten Schritt kann x auf beiden Seiten des Gleichheitszeichens stehen.
      const last = equation
        .split("\\\\")
        .at(-1)
        .replace(/\\end\{aligned\}$/, "");
      const [left, right] = last.split("&=");
      if (left === "y" && right) keys.add("answer:linear:" + right);
      if (left !== "x" && right !== "x") return keys;
      equation = "x=" + (left === "x" ? right : left);
    }
    if (type === "umkehraufgabe") {
      equation = equation.split("\\leftrightarrow")[0].replace(/\\;/g, "");
    }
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
      // Für Lücken die vollständige Potenz rekonstruieren, x bleibt der Lösungswert.
      const term =
        type === "potenzen" && answer !== null
          ? expression.replace("x", String(answer))
          : expression;
      const power = term.match(/^(-?\d+)\^\{?(\d+)\}?$/);
      const root = term.match(/^\\sqrt(?:\[(\d+)\])?\{(-?\d+)\}$/);
      if (power || root) {
        const result = numeric((parts[1] ?? "").split("\\;")[0]);
        const base = power ? Number(power[1]) : result;
        const value = power ? result : Number(root[2]);
        const exponent = power ? power[2] : root[1] || 2;
        if (value !== null) keys.add("family:power:" + exponent + ":" + value);
        if (base !== null) keys.add("operand:base:" + Math.abs(base));
      }
      if (/^-?\d+(?:\\cdot-?\d+){2,}$/.test(expression)) {
        for (const n of expression.split("\\cdot")) keys.add("operand:" + n);
      }
    }
    // Bei Bruch- und Vorranglücken steht das gesuchte Ergebnis im Term.
    if (isGap(text, type)) {
      const inserted = normalize(solution).match(
        /\\boldsymbol\{\(?(-?\d+(?:\.\d+)?)\)?\}/,
      );
      if (inserted) answer = Number(inserted[1]);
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
  const visit = (task, index, record) => {
    for (const cell of task.worksheetCells || [task])
      record(fingerprint(cell, task.type), index);
  };
  tasks.forEach((task, index) => visit(task, index, remember));

  // Use the generator's fingerprints and row scoring without changing its index.
  const report = (rows) => {
    const index = window.createWorksheetQuality();
    const findings = [];
    rows.forEach((row, i) => {
      const cells = row.visibleCells || row.worksheetCells || [row];
      if (cells.some((cell) => !String(cell.solution ?? "").trim()))
        findings.push({ index: i, kind: "missing" });
      const matches = new Map();
      visit(
        { ...row, worksheetCells: row.visibleCells || row.worksheetCells },
        i,
        (keys) => {
          for (const hit of index.inspect(keys)) {
            if (
              !matches.has(hit.other) ||
              matches.get(hit.other).cost < hit.cost
            )
              matches.set(hit.other, hit);
          }
        },
      );
      for (const hit of matches.values()) findings.push({ index: i, ...hit });
      index.nextRow();
    });
    return findings;
  };
  const inspect = (keys) => {
    const hits = [];
    for (const key of keys) {
      const kind = key.split(":", 1)[0];
      if (
        !seen.has(key) ||
        !["text", "values", "pair", "family", "answer"].includes(kind)
      )
        continue;
      hits.push({ kind, other: seen.get(key).index, cost: score([key]) });
    }
    remember(keys, position);
    return hits;
  };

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
        case "values":
          cost += 200 + count * 20 + (near ? 50 : 0);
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
    // Bei Sachaufgaben markiert eine Unterstreichung auch das normale Antwortfeld.
    const gap = !best.qualityData && isGap(best.textDisplay ?? "", type);
    // Wenige Zusatzversuche, bei kleinen erschöpften Zahlenräumen begrenzt.
    for (let i = 0; cost && i < 15; i++) {
      if (
        !penalty &&
        (i >= (cost >= 30 ? 6 : 2) || performance.now() - start > 300)
      )
        break;
      const candidate = generate();
      if (
        !candidate.qualityData &&
        isGap(candidate.textDisplay ?? "", type) !== gap
      )
        continue;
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
    report,
    inspect,
    nextRow: () => {
      position++;
    },
  };
};
