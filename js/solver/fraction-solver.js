(() => {
  "use strict";
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const range = (start, end) =>
    Array.from({ length: end - start + 1 }, (_, i) => start + i);
  const proper = (max) =>
    range(2, max).flatMap((d) => range(1, d - 1).map((n) => [n, d]));
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const binary = (mode) => [3, 4, 5, 8, 16].includes(mode);
  const divisors = (n, d) => range(2, d).filter((k) => !(n % k || d % k));

  const operations = [
    "show",
    "expand",
    "reduce",
    "add",
    "subtract",
    "compare",
    "scale",
    "share",
    "multiply",
    "read",
    "equivalent",
    "order",
    "line",
    "complement",
    "quantity",
    "convert",
    "divide",
  ];

  function calculate(operation, values) {
    if (operation === "order") {
      const { items } = values;
      if (
        !Array.isArray(items) ||
        items.some(
          (pair) =>
            !Array.isArray(pair) ||
            !Number.isSafeInteger(pair[0]) ||
            !Number.isSafeInteger(pair[1]) ||
            pair[1] <= 0,
        )
      )
        throw new RangeError("Ungültige Bruchliste");
      return { ordered: [...items].sort(([a, b], [v, w]) => a * w - v * b) };
    }
    const { n, d, m = 1, e = 1, k = 1 } = values;
    if (![n, d, m, e, k].every(Number.isSafeInteger) || d <= 0 || e <= 0)
      throw new RangeError("Ungültige Bruchwerte");
    const common = (d * e) / gcd(d, e);
    const x = n * (common / d);
    const y = m * (common / e);
    const result = {
      show: [n, d],
      read: [n, d],
      expand: [n * k, d * k],
      reduce: [n / k, d / k],
      add: [x + y, common],
      subtract: [x - y, common],
      compare: [Math.sign(x - y), 1],
      scale: [n * k, d],
      share: [n, d * k],
      multiply: [n * m, d * e],
      divide: [n * e, d * m],
      equivalent: [n * k, d * k],
      line: [n * k, d * k],
      complement: [d - n, d],
      quantity: [n, d],
      convert: [n, d],
    }[operation];
    if (!Array.isArray(result))
      throw new TypeError("Unbekannte Bruchoperation");
    const [num, den] = result;
    if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den) || !den)
      throw new RangeError("Ungültiger Faktor oder Divisor");
    const factor = gcd(num, den) * Math.sign(den);
    const answer = {
      common,
      x,
      y,
      num,
      den,
      reduced: { num: num / factor, den: den / factor },
    };
    if (operation === "convert") {
      answer.decimal = n / d;
      answer.percent = (100 * n) / d;
      answer.whole = Math.trunc(n / d);
      answer.remainder = n % d;
    }
    if (operation === "quantity") {
      const unit =
        values.whole != null
          ? values.whole / d
          : values.part != null
            ? values.part / n
            : k;
      if (!Number.isFinite(unit))
        throw new RangeError("Das Ganze ist nicht bestimmbar.");
      answer.part = values.part ?? unit * n;
      answer.whole = values.whole ?? unit * d;
    }
    return answer;
  }

  function evaluate(task) {
    return calculate(operations[task.mode], task);
  }

  function render({ num, den }, options) {
    return globalThis.MTGFractionRenderer.render(num, den, options);
  }

  // Both directions use the same partition, including unreduced fractions.
  function modelTask({
    model = pick(["rechteck", "streifen", "strecke"]),
    direction = pick(["mark", "read"]),
    percent = false,
    grade = 5,
  } = {}) {
    if (
      !["rechteck", "streifen", "strecke", "kreis"].includes(model) ||
      !["mark", "read"].includes(direction)
    )
      throw new TypeError("Ungültige Modellaufgabe");
    const max = grade <= 5 ? 8 : 12;
    const den = percent ? pick(model === "rechteck" ? [4, 10, 20] : [2, 4, 5, 10, 20]) : pick(
      range(2, max).filter(
        (d) => model !== "rechteck" || [4, 6, 8, 9, 10, 12].includes(d),
      ),
    );
    const num = pick(range(1, den - 1));
    return { model, direction, num, den };
  }

  function issue(task, limit = 36) {
    const { mode, n, d, k } = task;
    if (mode >= 9 && mode <= 15) return "";
    if (mode === 2 && !divisors(n, d).includes(k))
      return "Dieser Bruch ist vollständig gekürzt. Probiere 4/6.";
    const { num, den, common } = evaluate(task);
    if (mode === 4 && num < 0)
      return "Der erste Bruch muss mindestens so groß sein wie der zweite.";
    if (mode === 16 && num >= den)
      return "Wähle als ersten Bruch einen kleineren Anteil als den zweiten.";
    if (mode === 16 && common > limit)
      return "Wähle Nenner mit weniger gemeinsamen Teilstücken.";
    if (mode !== 5 && num >= den)
      return "Das Ergebnis soll kleiner als 1 sein. Wähle kleinere Werte.";
    if ((mode === 5 ? common : den) > limit)
      return "Zu viele Teile zum Ablesen. Wähle kleinere Nenner oder einen kleineren Faktor.";
    return "";
  }

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  function generateExtra(mode, level, previous, lineLimit = 1) {
    const max = level ? 12 : 6;
    const pool = proper(max).filter(([a, b]) => {
      if (mode === 15) return 1000 % b === 0 && gcd(a, b) === 1;
      if (mode === 11) return b >= (level ? 5 : 4);
      return true;
    });
    const fractions =
      mode === 12 && lineLimit > 1
        ? pool.flatMap(([n, d]) =>
            range(0, lineLimit - 1).map((whole) => [whole * d + n, d]),
          )
        : pool;
    const [n, d] = pick(
      fractions.filter(([a, b]) => a !== previous?.n || b !== previous?.d),
    );
    const task = {
      mode,
      n,
      d,
      k: pick(level ? [3, 4, 5, 6] : [2, 3]),
      variant: previous?.variant ?? 0,
    };
    if (mode === 12) task.k = level && d <= 6 ? 2 : 1;
    if (mode === 10) {
      task.k = Math.min(task.k, Math.floor(36 / d));
      const a = n * task.k,
        b = d * task.k;
      const wrong = shuffle(
        [
          [a - 1, b],
          [a + 1, b],
          [n, b],
          [a, b + 1],
          [a, b - 1],
        ].filter(
          ([v, w], i, list) =>
            v < w &&
            w <= 36 &&
            list.findIndex(([x, y]) => x === v && y === w) === i,
        ),
      );
      task.items = shuffle([[a, b], ...wrong.slice(0, level ? 3 : 2)]);
    }
    if (mode === 11) {
      const items = [[n, d]];
      for (const [a, b] of shuffle(proper(max))) {
        if (level ? 36 % b || b === d : b !== d) continue;
        if (items.every(([v, w]) => v * b !== a * w)) items.push([a, b]);
        if (items.length === (level ? 4 : 3)) break;
      }
      task.items = shuffle(items);
      if (
        items.every(
          ([v, w], i) => !i || items[i - 1][0] * w < v * items[i - 1][1],
        )
      )
        items.reverse();
    }
    if (mode === 14)
      task.k = pick(level ? [7, 8, 9, 10, 12, 15] : [2, 3, 4, 5]);
    return task;
  }

  function generateNumberLine(level, previous) {
    const task = generateExtra(12, level, previous, 3);
    return { ...task, mixed: task.n > task.d && Math.random() < 0.5 };
  }

  const taskPools = new Map();
  function generate(mode, level = 0, previous) {
    if (typeof mode === "string") mode = operations.indexOf(mode);
    if (!Number.isInteger(mode) || !operations[mode] || ![0, 1].includes(level))
      throw new RangeError("Unbekannte Aufgabe oder Schwierigkeit");
    if (mode >= 9 && mode <= 15) return generateExtra(mode, level, previous);
    const key = mode + "/" + level;
    if (!taskPools.has(key)) taskPools.set(key, buildPool(mode, level));
    const pool = taskPools.get(key);
    const choices = previous
      ? pool.filter(
          ({ n, d, m, e, k }) =>
            n !== previous.n ||
            d !== previous.d ||
            (binary(mode) && (m !== previous.m || e !== previous.e)) ||
            ([1, 2, 6, 7].includes(mode) && k !== previous.k),
        )
      : pool;
    // The lab edits the selected values in place.
    return { ...pick(choices) };
  }

  function buildPool(mode, level) {
    const max = [6, 12][level];
    const limit = [12, 36][level];
    const fractions = proper(max);
    const candidates = [];
    for (const [n, d] of fractions) {
      const base = { mode, n, d, m: 1, e: 3, k: 2 };
      const consider = (task) => {
        if (issue(task, limit)) return;
        const { m, e, k } = task;
        if ((mode >= 3 && mode <= 5) || mode === 16) {
          if (level === 0 ? d !== e : d === e) return;
          if (mode === 4 && n * e === m * d) return;
        }
        if (mode === 8 && level && gcd(n, e) * gcd(m, d) === 1) return;
        candidates.push(task);
      };
      if (binary(mode)) {
        for (const [m, e] of fractions) consider({ ...base, m, e });
      } else if (mode === 2) {
        const factors = divisors(n, d);
        if (level && factors.length < 2) continue;
        for (const k of factors) consider({ ...base, k });
      } else if (mode === 0) consider(base);
      else for (const k of range(2, [3, 6][level])) consider({ ...base, k });
    }
    return candidates;
  }

  const conversions = [
    ["Bruch", "Dezimalzahl"],
    ["Bruch", "Prozent"],
    ["Dezimalzahl", "Bruch"],
    ["Dezimalzahl", "Prozent"],
    ["Prozent", "Bruch"],
    ["Prozent", "Dezimalzahl"],
  ];
  function checkExtra({ mode, n, d, k, items, variant }, input) {
    const ok = "Richtig!";
    if (mode === 10) {
      const choice = items[input];
      return choice && choice[0] * d === choice[1] * n
        ? ok
        : "Suche denselben Anteil am Ganzen.";
    }
    if (mode === 11) {
      if (input.length !== items.length || new Set(input).size !== items.length)
        return "Wähle alle Brüche aus.";
      const ordered = input.map((i) => items[i]);
      return ordered.every(
        ([a, b], i) => !i || ordered[i - 1][0] * b < a * ordered[i - 1][1],
      )
        ? ok
        : "Beginne mit dem kleinsten Anteil.";
    }
    if (mode === 12) return input === n * k ? ok : "Zähle die Abschnitte ab 0.";
    const value = input.trim();
    if (mode === 14 && variant !== 2)
      return value === String(k * (variant === 0 ? n : d))
        ? ok
        : "Berechne zuerst den Wert eines Teils.";
    if (mode === 15 && conversions[variant][1] !== "Bruch") {
      const percent = conversions[variant][1] === "Prozent";
      const text = (percent ? value.replace(/\s*%$/, "") : value).replace(
        ",",
        ".",
      );
      return /^\d{1,3}(?:\.\d{1,6})?$/.test(text) &&
        Number(text) === (n * (percent ? 100 : 1)) / d
        ? ok
        : "Prüfe das Komma und die Einheit.";
    }
    const match = /^(\d{1,3})\s*\/\s*([1-9]\d{0,2})$/.exec(value);
    if (!match) return "Gib einen Bruch wie 2/3 ein.";
    const a = +match[1],
      b = +match[2];
    if (a * d !== b * (mode === 13 ? d - n : n))
      return "Prüfe den Anteil noch einmal.";
    if (mode === 9 && b !== d)
      return "Der Wert stimmt. Lies die Einteilung direkt ab.";
    if ((mode === 14 || mode === 15) && gcd(a, b) !== 1)
      return "Der Wert stimmt. Kürze noch vollständig.";
    return ok;
  }

  function check(task, input) {
    if (task.mode >= 9 && task.mode <= 15) return checkExtra(task, input);
    const { num, den } = evaluate(task);
    const value = input.trim();
    if (task.mode === 5)
      return value === ["<", "=", ">"][num + 1]
        ? "Richtig!"
        : "Vergleiche die Anteile noch einmal.";
    const match = /^(\d{1,3})(?:\s*\/\s*([1-9]\d{0,2}))?$/.exec(value);
    if (!match) return "Gib einen Bruch wie 2/3 oder eine ganze Zahl ein.";
    const a = +match[1],
      b = +(match[2] || 1);
    if (a * den !== b * num) return "Prüfe Zähler und Nenner noch einmal.";
    if ([1, 2].includes(task.mode) && b !== den)
      return "Der Wert stimmt. Verwende genau den angegebenen Faktor.";
    if (task.mode >= 3 && gcd(a, b) !== 1)
      return "Der Wert stimmt. Kürze noch vollständig.";
    return "Richtig!";
  }
  globalThis.MTGBruchlabor = globalThis.BruchlaborTasks = {
    calculate,
    render,
    modelTask,
    operations,
    gcd,
    range,
    binary,
    divisors,
    evaluate,
    issue,
    generate,
    generateNumberLine,
    check,
    conversions,
  };
})();
