// ============================================================
// QUIZ-AUTO-SINGLE: Auswertung von Nutzereingaben gegen ein `answer`-Objekt
// aus generator/tasks.js ({kind:'number'|'fraction'|'either'|'expression'|'equation', ...})
// ============================================================

(function (global) {
  const NUMERIC_TOLERANCE = 1e-6;

  const normalizeRaw = (raw) => String(raw ?? "").trim();

  // Kanonische Einheiten-Normalisierung: akzeptiert u. a. "m^2", "m2", "qm",
  // "Quadratmeter" -> "m²" sowie "m^3", "m3", "cbm", "Kubikmeter" -> "m³".
  const UNIT_ALIASES = {
    "m²": "m²",
    m2: "m²",
    qm: "m²",
    quadratmeter: "m²",
    "m³": "m³",
    m3: "m³",
    cbm: "m³",
    kubikmeter: "m³",
    "cm²": "cm²",
    cm2: "cm²",
    quadratcentimeter: "cm²",
    "cm³": "cm³",
    cm3: "cm³",
    kubikzentimeter: "cm³",
    "mm²": "mm²",
    mm2: "mm²",
    quadratmillimeter: "mm²",
    "mm³": "mm³",
    mm3: "mm³",
    kubikmillimeter: "mm³",
    "dm²": "dm²",
    dm2: "dm²",
    quadratdezimeter: "dm²",
    "dm³": "dm³",
    dm3: "dm³",
    kubikdezimeter: "dm³",
    "km²": "km²",
    km2: "km²",
    quadratkilometer: "km²",
    "km³": "km³",
    km3: "km³",
    kubikkilometer: "km³",
    a: "a",
    ha: "ha",
    ar: "a",
    hektar: "ha",
    grad: "°",
  };

  const normalizeUnit = (unit) => {
    let normalized = String(unit ?? "")
      .trim()
      .toLowerCase();
    if (!normalized) {
      return "";
    }
    normalized = normalized.replace(/\^2/g, "²").replace(/\^3/g, "³");
    return Object.hasOwn(UNIT_ALIASES, normalized)
      ? UNIT_ALIASES[normalized]
      : normalized;
  };

  const stripOuterParentheses = (value) => {
    let text = value.trim();
    while (text.startsWith("(") && text.endsWith(")")) {
      let depth = 0;
      let enclosesWholeValue = true;
      for (let index = 0; index < text.length; index += 1) {
        if (text[index] === "(") depth += 1;
        if (text[index] === ")") depth -= 1;
        if (depth === 0 && index < text.length - 1) {
          enclosesWholeValue = false;
          break;
        }
      }
      if (!enclosesWholeValue || depth !== 0) break;
      text = text.slice(1, -1).trim();
    }
    return text;
  };

  function parseUserAnswer(value) {
    const text = stripOuterParentheses(normalizeRaw(value))
      .replace(/[\u2212\u2013]/g, "-")
      .replace(
        /^([a-z\u03b1-\u03b4](?:[\u2081-\u20831-3])?[\u2032']?)\s*=\s*/i,
        "",
      );
    const match = text.match(
      /^([-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+))(?:\s*[/\u2044\u2215:\u00f7]\s*([-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+)))?\s*(.*?)$/,
    );
    if (!match) return null;
    const [, numerator, denominator, suffix] = match;
    const num = Number(numerator.replace(",", "."));
    if (
      suffix &&
      !/^(?:[%\u00b0\u20ac]|[a-z\u00b5\u03bc]+(?:[\u00b2\u00b3]|\^[23]|[23])?)$/i.test(
        suffix,
      )
    ) {
      return null;
    }
    const unit = normalizeUnit(suffix) || undefined;
    if (!Number.isFinite(num)) return null;
    if (denominator === undefined) return { value: num, unit };
    const den = Number(denominator.replace(",", "."));
    if (!Number.isFinite(den) || den === 0) return null;
    return { num, den, unit };
  }

  const toComparableValue = (parsed) =>
    "value" in parsed ? parsed.value : parsed.num / parsed.den;

  const parseList = (raw, count) => {
    const text = normalizeRaw(raw);
    const readValues = (pieces) => {
      const parsed = pieces.map(parseUserAnswer);
      return parsed.every((entry) => entry && !entry.unit)
        ? parsed.map(toComparableValue)
        : null;
    };
    if (text.includes(";")) return readValues(text.split(";"));
    // Leerzeichen und Semikolon erlauben auch Dezimalkommas in Einzelwerten.
    const single = readValues([text]);
    const commaList =
      count > 1 &&
      /^[-\u2212\u2013+]?\d+(?:\s*,\s*[-\u2212\u2013+]?\d+)+$/.test(text)
        ? readValues(text.split(","))
        : null;
    return commaList ?? single ?? readValues(text.split(/\s+/));
  };

  const getGcd = (a, b) => {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
      [a, b] = [b, a % b];
    }
    return a || 1;
  };

  const normalizeExpressionText = (value) =>
    String(value ?? "")
      .trim()
      .replace(/([A-Za-z])\1/g, "$1^2")
      .replace(/,/g, ".")
      .replace(/−/g, "-")
      .replace(/–/g, "-")
      .replace(/×/g, "*")
      .replace(/·/g, "*")
      .replace(/[÷:⁄∕]/g, "/")
      .replace(/π/g, "Math.PI")
      .replace(/√\(/g, "Math.sqrt(")
      .replace(/\s+/g, "")
      .replace(/²/g, "^2")
      .replace(/³/g, "^3")
      .replace(/⁴/g, "^4")
      .replace(/\^/g, "**")
      .replace(/(\d)([A-Za-z])/g, "$1*$2")
      .replace(/([A-Za-z])(\d)/g, "$1*$2")
      .replace(/(\d|[A-Za-z])\(/g, "$1*(")
      .replace(/\)([A-Za-z])/g, ")*$1");

  const normalizeTermInput = (value) => {
    let normalized = normalizeExpressionText(value);
    normalized = normalized.replace(/\*\*/g, "^");
    normalized = normalized.replace(/\s+/g, "");
    normalized = normalized.replace(/\)([A-Za-z])/g, ")*$1");
    normalized = normalized.replace(/([A-Za-z])\(/g, "$1*(");
    normalized = normalized.replace(/(\d|[A-Za-z])\(/g, "$1*(");
    return normalized;
  };

  const getTermTokens = (value) => {
    const normalized = normalizeTermInput(value);
    if (!normalized) return [];
    const tokens = [];
    let current = "";
    for (const ch of normalized) {
      if ((ch === "+" || ch === "-") && current.length > 0) {
        tokens.push(current);
        current = ch;
      } else {
        current += ch;
      }
    }
    if (current) tokens.push(current);
    return tokens.filter(Boolean);
  };

  const termExpressionStructured = (expr, mode) => {
    if (!expr || !mode) return true;
    const normalized = normalizeTermInput(expr);
    if (mode === "factor") {
      return /\(.+\)/.test(normalized);
    }
    if (/[()]/.test(normalized)) {
      return false;
    }
    const tokens = getTermTokens(normalized).filter((token) => token !== "");
    if (!tokens.length) return false;
    const seen = new Map();
    for (const token of tokens) {
      const rawTerm = token.replace(/^[+-]/, "");
      if (!rawTerm) continue;
      const factors = rawTerm.split("*").filter(Boolean);
      if (!factors.length) return false;
      const variablePowers = new Map();
      for (const factor of factors) {
        if (/^-?\d+(?:\.\d+)?$/.test(factor)) {
          continue;
        }
        const variableMatch = factor.match(/^([A-Za-z])(?:\^(\d+))?$/);
        if (!variableMatch) {
          const numericPrefixMatch = factor.match(/^([A-Za-z])?(\d+)$/);
          if (!numericPrefixMatch) return false;
          const variable = numericPrefixMatch[1] || "";
          if (!variable) continue;
          const oldPower = variablePowers.get(variable) || 0;
          variablePowers.set(variable, oldPower + 1);
          continue;
        }
        const variable = variableMatch[1];
        const power = variableMatch[2] ? Number(variableMatch[2]) : 1;
        const oldPower = variablePowers.get(variable) || 0;
        variablePowers.set(variable, oldPower + power);
      }
      if (variablePowers.size > 1) return false;
      const variableKey =
        variablePowers.size === 1 ? [...variablePowers.keys()][0] : "";
      const power =
        variablePowers.size === 1 ? [...variablePowers.values()][0] : 0;
      const key = variableKey ? `${variableKey}^${power}` : "const";
      if (seen.has(key)) return false;
      seen.set(key, true);
    }
    return true;
  };

  const evaluateExpression = (expr, valueMap) => {
    const keys = Object.keys(valueMap);
    const values = Object.values(valueMap);
    const jsExpression = expr.replace(
      /(^|[(+*/=-])-([a-z]|\d+(?:\.\d+)?)\*\*(\d+)/gi,
      "$1-($2**$3)",
    );
    const fn = new Function(...keys, `return (${jsExpression});`);
    return fn(...values);
  };

  const splitEquation = (normalized) => {
    if (!normalized || !normalized.includes("=")) {
      return null;
    }
    const parts = normalized.split("=");
    if (parts.length !== 2) {
      return null;
    }
    const [lhs, rhs] = parts;
    if (!lhs || !rhs) {
      return null;
    }
    return { lhs, rhs };
  };

  const equationEquivalent = (expectedExpr, userExpr) => {
    const expectedEq = splitEquation(expectedExpr);
    const userEq = splitEquation(userExpr);
    if (!expectedEq || !userEq) {
      return false;
    }
    if (
      !/[yY]/.test(`${expectedEq.lhs}${expectedEq.rhs}`) ||
      !/[yY]/.test(`${userEq.lhs}${userEq.rhs}`)
    ) {
      return false;
    }
    const expectedDiff = `(${expectedEq.lhs})-(${expectedEq.rhs})`;
    const userDiff = `(${userEq.lhs})-(${userEq.rhs})`;
    return (
      expressionEquivalent(expectedDiff, userDiff) ||
      expressionEquivalent(expectedDiff, `-(${userDiff})`)
    );
  };

  const expressionEquivalent = (expectedExpr, userExpr) => {
    const getVariables = (expr) => {
      const identifiers = String(expr ?? "").match(/[A-Za-z]+/g) || [];
      const variableLetters = identifiers
        .filter((identifier) => !["Math", "PI", "sqrt"].includes(identifier))
        .join("");
      return [...new Set(variableLetters)];
    };
    const expectedVars = getVariables(expectedExpr);
    const userVars = getVariables(userExpr);
    const vars = [...new Set([...expectedVars, ...userVars])].sort();
    if (!vars.length) {
      return expectedExpr === userExpr;
    }

    const matchesAt = (valueMap) => {
      const expected = evaluateExpression(expectedExpr, valueMap);
      const actual = evaluateExpression(userExpr, valueMap);
      return (
        Number.isFinite(expected) &&
        Number.isFinite(actual) &&
        Math.abs(expected - actual) <= 1e-6
      );
    };

    // Jede Variable einzeln variieren. Bei festen Abständen bliebe z. B.
    // a + b für alle Proben mit b = a + 1 ununterscheidbar von 2a + 1.
    const samples = [0, 1, -1, 2, -2, 3, -3, 5, -5];
    const values = Object.fromEntries(vars.map((name) => [name, 1]));
    for (const name of vars) {
      for (const sample of samples) {
        values[name] = sample;
        if (!matchesAt(values)) return false;
      }
      values[name] = 1;
    }
    // Auch Produkte mit mehreren gleichzeitig veränderten Faktoren prüfen.
    if (vars.length > 1) {
      for (const sample of samples) {
        vars.forEach((name, index) => {
          values[name] = sample + index;
        });
        if (!matchesAt(values)) return false;
      }
    }
    return true;
  };

  // Umkehraufgaben müssen mit Rechnung und Ergebnis einer der vorgegebenen Varianten entsprechen.
  const normalizeArithmeticEquation = (raw) => {
    const text = normalizeRaw(raw);
    if (/\d\s+\d/.test(text)) return null;
    const sides = text.split("=");
    if (sides.length !== 2 || sides.some((side) => !side.trim())) return null;
    return sides.map((side) =>
      stripOuterParentheses(side)
        .replace(/\s+/g, "")
        .replace(/[−–]/g, "-")
        .replace(/[×·⋅x]/gi, "*")
        .replace(/[:÷⁄∕]/g, "/")
        .replace(/²|\*\*2/g, "^2")
        .replace(/^(-?)(?:√|sqrt)(?:\((\d+)\)|(\d+))$/i, "$1sqrt($2$3)")
        .replace(/^\(([+-]?\d+)\)(?=[+*/-])/, "$1")
        .replace(/^\+(?=\d)/, "")
        .replace(/^(-?\d+[+*/-])(?:\(\+?(\d+)\)|\+(\d+))$/, "$1$2$3")
        .replace(/^(-?\d+[+*/-])(-\d+)$/, "$1($2)")
        .replace(/^\(\+?(\d+)\)\^2$/, "$1^2")
        .replace(/^(-?\d+)\*(?:\1|\(\1\))$/, (_, base) =>
          base.startsWith("-") ? `(${base})^2` : `${base}^2`,
        ),
    );
  };

  function geometryNumbers(raw) {
    return normalizeRaw(raw)
      .replace(/(^|[\s;])[abcghu]\s*(?:=|ist\s+gleich)\s*/gi, "$1")
      .replace(
        /(\d)\s*(?:(?:quadrat)?(?:zenti|dezi|milli|kilo)?meter|[cdmk]?m|qm)(?:²|\^2|2)?(?=$|[\s;])/gi,
        "$1",
      );
  }

  function checkGeometry({ shape, goal, given }, raw) {
    const triangle = shape === "dreieck";
    const parts = geometryNumbers(raw).split(/\s*;\s*|\s+/);
    if (parts.length !== (triangle && goal === "u" ? 3 : 2)) return false;
    const values = parts.map((part) => /^(\d+)(?:[,.](\d+))?$/.exec(part));
    if (values.some((v) => !v)) return false;

    // Gemeinsamer Dezimalmaßstab für exakte Produkte und Dreiecksungleichungen.
    const digits = Math.max(...values.map((v) => v[2]?.length ?? 0));
    const scale = 10n ** BigInt(digits);
    const lengths = values.map((v) =>
      BigInt(v[1] + (v[2] ?? "").padEnd(digits, "0")),
    );
    if (lengths.some((v) => v <= 0n)) return false;
    const [a, b, c] = lengths;
    const target = BigInt(given) * scale;
    if (goal === "A") return a * b === target * scale * (triangle ? 2n : 1n);
    if (!triangle) return 2n * (a + b) === target;
    return a + b + c === target && a + b > c && b + c > a && a + c > b;
  }

  function isCorrect(answer, raw) {
    if (!answer) {
      return false;
    }

    if (answer.kind === "linear") {
      const input = normalizeRaw(raw).toLowerCase().replace(/\s/g, "");
      if (answer.solutionSet === "none")
        return ["∅", "{}", "keinelösung", "keineloesung"].includes(input);
      if (answer.solutionSet === "all")
        return ["ℝ", "r", "unendlichvielelösungen", "unendlichvieleloesungen"].includes(input);
      return isCorrect({ kind: "number", value: answer.value }, input.replace(/^x=/, ""));
    }
    if (answer.kind === "choice") return raw === answer.value;
    if (answer.kind === "truth") return raw === (answer.value ? "Wahr" : "Falsch");
    if (answer.kind === "geometry") return checkGeometry(answer, raw);
    if (answer.kind === "operator") {
      const normalizeOperator = (value) =>
        String(value ?? "")
          .trim()
          .replace(/[−–]/g, "-")
          .replace(/×|·|⋅|\\cdot/g, "*")
          .replace(/÷/g, "/")
          .replace(/:/g, "/")
          .replace(/⁄/g, "/");
      return normalizeOperator(raw) === normalizeOperator(answer.value);
    }
    if (answer.kind === "equation") {
      const sides = normalizeArithmeticEquation(raw);
      if (!sides) return false;
      return answer.options.some(
        (option) =>
          option === sides.join("=") || option === `${sides[1]}=${sides[0]}`,
      );
    }

    if (answer.kind === "expression") {
      const expectedExpr = normalizeExpressionText(answer.expr);
      const userExpr = normalizeExpressionText(raw);
      // Nur Zahlen, einzelne Variablen und mathematische Operatoren auswerten.
      const valid = /^(?:\.(?=\d)|[a-z0-9()+*/=\-])+$/i;
      if (
        !valid.test(expectedExpr) ||
        !valid.test(userExpr) ||
        /\d\s+\d/.test(normalizeRaw(raw)) ||
        /\/\/|\/\*|\*\/|\+\+|--/.test(userExpr)
      ) {
        return false;
      }
      if (answer.termMode) {
        if (!termExpressionStructured(raw, answer.termMode)) {
          return false;
        }
        if (
          answer.termMode === "collect" &&
          !termExpressionStructured(answer.expr, answer.termMode)
        ) {
          return false;
        }
      }
      try {
        if (answer.isolatedVariable) {
          const equation = splitEquation(userExpr.toLowerCase());
          if (!equation) return false;
          const { lhs, rhs } = equation;
          const variable = answer.isolatedVariable;
          const term = lhs === variable ? rhs : rhs === variable ? lhs : null;
          return (
            term !== null &&
            !term.includes(variable) &&
            expressionEquivalent(splitEquation(expectedExpr).rhs, term)
          );
        }
        return expectedExpr.includes("=") || userExpr.includes("=")
          ? equationEquivalent(expectedExpr, userExpr)
          : expressionEquivalent(expectedExpr, userExpr);
      } catch {
        return false;
      }
    }

    if (answer.kind === "list") {
      const actual = parseList(raw, answer.values.length);
      if (!actual || actual.length !== answer.values.length) return false;
      const expected = [...answer.values].sort((a, b) => a - b);
      return actual
        .sort((a, b) => a - b)
        .every(
          (value, index) =>
            Math.abs(value - expected[index]) < NUMERIC_TOLERANCE,
        );
    }

    const parsed = parseUserAnswer(
      answer.geometry ? geometryNumbers(raw) : raw,
    );
    if (!parsed) return false;
    return matchesNumber(answer, parsed);
  }

  function matchesNumber(answer, parsed) {
    const value = toComparableValue(parsed);
    const matches = (expected) =>
      Math.abs(value - expected) < NUMERIC_TOLERANCE;

    if (parsed.unit === "%" && answer.percentValue !== undefined) {
      return matches(answer.percentValue);
    }
    if (answer.alternative && parsed.unit === normalizeUnit(answer.alternative.unit))
      return matches(answer.alternative.value);
    const expectedUnit = normalizeUnit(answer.unit) || undefined;
    if (parsed.unit !== expectedUnit && (parsed.unit || !answer.unitOptional)) {
      return false;
    }

    if (answer.kind === "number") return matches(answer.value);
    if (answer.kind === "either") return answer.options.some(matches);

    if (answer.kind === "fraction") {
      if (answer.bounds) {
        const { num, den } = parsed;
        if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den) || den <= 0)
          return false;
        // Auf den gemeinsamen Nenner bringen, ohne an den Grenzen zu runden.
        const [low, high, common] = answer.bounds.map(BigInt);
        const scaled = BigInt(num) * common;
        return low * BigInt(den) < scaled && scaled < high * BigInt(den);
      }
      if (answer.exact || answer.requireReduced) {
        const num = parsed.num ?? parsed.value;
        const den = parsed.den ?? 1;
        if (
          !Number.isSafeInteger(num) ||
          !Number.isSafeInteger(den) ||
          den <= 0
        ) {
          return false;
        }
        if (answer.exact) return num === answer.num && den === answer.den;
        return getGcd(num, den) === 1 && num * answer.den === answer.num * den;
      }
      return matches(answer.num / answer.den);
    }

    return false;
  }

  function isPartial(answer, raw) {
    if (!answer || isCorrect(answer, raw)) return false;
    if (answer.kind === "list") {
      const actual = parseList(raw, answer.values.length);
      if (!actual?.length || actual.length > answer.values.length) return false;
      const remaining = [...answer.values];
      for (const value of actual) {
        const index = remaining.findIndex(
          (expected) => Math.abs(Math.abs(value) - Math.abs(expected)) < NUMERIC_TOLERANCE,
        );
        if (index < 0) return false;
        remaining.splice(index, 1);
      }
      return true;
    }
    if (answer.kind === "geometry") {
      const positive = geometryNumbers(raw).replace(/(^|[\s;])[-−–](?=\d)/g, "$1");
      return checkGeometry(answer, positive);
    }
    if (answer.kind === "linear") {
      if (answer.solutionSet) return false;
      answer = { kind: "number", value: answer.value };
      raw = normalizeRaw(raw).replace(/\s/g, "").replace(/^x=/i, "");
    }
    if (!["number", "fraction", "either"].includes(answer.kind)) return false;
    const parsed = parseUserAnswer(answer.geometry ? geometryNumbers(raw) : raw);
    if (!parsed) return false;
    const opposite = "value" in parsed
      ? { ...parsed, value: -parsed.value }
      : { ...parsed, num: -parsed.num };
    if (matchesNumber(answer, opposite)) return true;
    if (answer.requireReduced && !answer.exact && parsed.den > 0) {
      return matchesNumber({ ...answer, requireReduced: false }, parsed);
    }
    return false;
  }

  const api = { parseUserAnswer, isCorrect, isPartial };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof global !== "undefined") {
    global.quizAutoGrading = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
