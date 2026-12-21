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
  };

  const normalizeUnit = (unit) => {
    let normalized = String(unit ?? "")
      .trim()
      .replace(/\s+/g, "")
      .toLowerCase();
    if (!normalized) {
      return "";
    }
    normalized = normalized.replace(/\^2/g, "²").replace(/\^3/g, "³");
    return UNIT_ALIASES[normalized] || normalized;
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

  const parseSingleNumber = (value) => {
    const rawText = stripOuterParentheses(String(value ?? "").trim());
    if (!rawText) {
      return null;
    }

    const normalizedDecimalText = rawText
      .replace(/,/g, ".")
      .replace(/[−–]/g, "-");
    const stripped = normalizedDecimalText
      .replace(/^([A-Za-z]+)\s*=\s*/i, "")
      .trim();
    if (!stripped) {
      return null;
    }

    const isPercent = /%/i.test(stripped);
    const percentRemoved = stripped.replace(/%/gi, "").trim();
    const hasExplicitUnit = /[A-Za-z€$£¥µ²³°]/.test(percentRemoved);
    const match = percentRemoved.match(
      /^([-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:\/(?:[-+]?(?:\d+(?:\.\d+)?|\.\d+)))?)(.*)$/,
    );
    if (!match) {
      return null;
    }

    const [, numericPart, unitPart = ""] = match;
    const unit = normalizeUnit(unitPart);
    const normalized = numericPart.replace(",", ".");
    if (
      !/^(?:[-+]?(?:\d+(?:\.\d+)?|\.\d+))(?:\/(?:[-+]?(?:\d+(?:\.\d+)?|\.\d+)))?$/.test(
        normalized,
      )
    ) {
      return null;
    }

    if (normalized.includes("/")) {
      const parts = normalized.split("/");
      if (parts.length !== 2) {
        return null;
      }
      const num = Number(parts[0]);
      const den = Number(parts[1]);
      if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
        return null;
      }
      return { num, den, isPercent, unit: unit || undefined };
    }

    const parsedValue = Number(normalized);
    if (!Number.isFinite(parsedValue)) {
      return null;
    }
    return { value: parsedValue, isPercent, unit: unit || undefined };
  };

  // Liefert die Zahl aus einer Eingabe mit optionaler Einheit zurück, z. B. "12m", "12 m", "3/4kg".
  const extractNumericPart = (value) => {
    const match = String(value ?? "").match(
      /[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:\/[-+]?(?:\d+(?:\.\d+)?|\.\d+))?/,
    );
    return match ? match[0] : "";
  };

  // Parst "3", "-3.5", "42%", "3/4", "-3/4", "x=3" und Listen wie "3, 5", "5,3" oder "3 5".
  function parseUserAnswer(raw) {
    const rawText = normalizeRaw(raw);
    if (!rawText) {
      return null;
    }

    let stripped = rawText.replace(/^([A-Za-z]+)\s*=\s*/i, "").trim();
    if (!stripped) {
      return null;
    }

    stripped = stripped
      .replace(/\s*%\s*/gi, "%")
      .replace(/\s*\/\s*/g, "/")
      .replace(/\s*:\s*/g, "/")
      .replace(/,/g, ".");

    const singleValue = parseSingleNumber(stripped);
    if (singleValue) {
      return singleValue;
    }

    const hasSeparator = /[,;]|\s+/.test(stripped);
    if (
      hasSeparator &&
      !/[A-Za-z]/.test(stripped.replace(/[\d\s,;.%+\-\/]/g, ""))
    ) {
      const pieces =
        stripped.includes(",") || stripped.includes(";")
          ? stripped.split(/[;,]+/)
          : stripped.split(/\s+/);
      const parsedPieces = pieces
        .map((piece) => parseSingleNumber(piece))
        .filter(Boolean);
      if (parsedPieces.length !== pieces.filter(Boolean).length) {
        return null;
      }
      return { values: parsedPieces };
    }

    return null;
  }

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
      .replace(/÷/g, "/")
      .replace(/:/g, "/")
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
    const normalized = normalizeExpressionText(expr);
    const keys = Object.keys(valueMap);
    const values = Object.values(valueMap);
    const fn = new Function(...keys, `return (${normalized});`);
    return fn(...values);
  };

  const splitEquation = (expr) => {
    const normalized = normalizeExpressionText(expr);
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
    const normalize = (expr) =>
      normalizeExpressionText(expr).replace(/\*\*/g, "^");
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
      return normalize(expectedExpr) === normalize(userExpr);
    }

    const samples = [0, 1, -1, 2, -2, 3, -3, 5, -5];
    for (const sample of samples) {
      const valueMap = Object.fromEntries(
        vars.map((variable, index) => [variable, sample + index]),
      );
      const expected = evaluateExpression(expectedExpr, valueMap);
      const actual = evaluateExpression(userExpr, valueMap);
      if (
        !Number.isFinite(expected) ||
        !Number.isFinite(actual) ||
        Math.abs(expected - actual) > 1e-6
      ) {
        return false;
      }
    }
    return true;
  };

  const toComparableValue = (parsed) => {
    if (!parsed) {
      return null;
    }
    if ("value" in parsed) {
      return parsed.isPercent ? parsed.value / 100 : parsed.value;
    }
    return parsed.isPercent
      ? parsed.num / parsed.den / 100
      : parsed.num / parsed.den;
  };

  // Prüft, ob zwei Bruchdarstellungen wertgleich sind (Kreuzprodukt-Vergleich).
  const fractionsEqual = (num1, den1, num2, den2) =>
    num1 * den2 === num2 * den1;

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

  function isCorrect(answer, raw) {
    if (!answer) {
      return false;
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
      if (!expectedExpr || !userExpr) {
        return false;
      }
      if (expectedExpr.includes("=") || userExpr.includes("=")) {
        return equationEquivalent(expectedExpr, userExpr);
      }
      if (answer.termMode) {
        if (!termExpressionStructured(userExpr, answer.termMode)) {
          return false;
        }
        if (
          answer.termMode === "collect" &&
          !termExpressionStructured(expectedExpr, answer.termMode)
        ) {
          return false;
        }
      }
      return expressionEquivalent(expectedExpr, userExpr);
    }

    const parsed =
      answer.kind === "list"
        ? parseUserAnswer(raw)
        : (parseSingleNumber(raw) ?? parseUserAnswer(raw));
    if (!parsed) {
      return false;
    }

    const userValue =
      "value" in parsed ? parsed.value : parsed.num / parsed.den;
    const equivalentValues = parsed.isPercent
      ? [userValue, userValue / 100]
      : [userValue];

    if (answer.kind === "number") {
      if (answer.unit) {
        const expectedUnit = normalizeUnit(answer.unit);
        const parsedUnit = normalizeUnit(
          parsed.unit ?? (parsed.isPercent ? "%" : ""),
        );
        if (!parsedUnit || parsedUnit !== expectedUnit) {
          return false;
        }
      }
      return equivalentValues.some(
        (v) => Math.abs(v - answer.value) < NUMERIC_TOLERANCE,
      );
    }

    if (answer.kind === "either") {
      return answer.options.some((option) =>
        equivalentValues.some(
          (value) => Math.abs(value - option) < NUMERIC_TOLERANCE,
        ),
      );
    }

    if (answer.kind === "list") {
      const actualValues = ("values" in parsed ? parsed.values : [parsed]).map(
        toComparableValue,
      );
      if (actualValues.length !== answer.values.length) {
        return false;
      }
      const expectedValues = [...answer.values].sort((a, b) => a - b);
      const actualSorted = [...actualValues].sort((a, b) => a - b);
      return actualSorted.every(
        (value, index) =>
          Math.abs(value - expectedValues[index]) < NUMERIC_TOLERANCE,
      );
    }

    if (answer.kind === "fraction") {
      const expectedValue = answer.num / answer.den;
      if ("value" in parsed) {
        if (
          equivalentValues.some(
            (v) => Math.abs(v - expectedValue) < NUMERIC_TOLERANCE,
          )
        ) {
          return true;
        }
        return false;
      }
      if (parsed.isPercent) {
        if (
          equivalentValues.some(
            (v) => Math.abs(v - expectedValue) < NUMERIC_TOLERANCE,
          )
        ) {
          return true;
        }
      }
      if (!fractionsEqual(parsed.num, parsed.den, answer.num, answer.den)) {
        return false;
      }
      if (answer.requireReduced) {
        return getGcd(parsed.num, parsed.den) === 1;
      }
      if (answer.exact) {
        return parsed.num === answer.num && parsed.den === answer.den;
      }
      return true;
    }

    return false;
  }

  const api = { parseUserAnswer, isCorrect };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof global !== "undefined") {
    global.quizAutoGrading = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
