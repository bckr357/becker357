// Bruchlabor für Arbeitsblatt und Quiz. Die Grenzen für Nenner und echte
// Brüche gelten nur für die visuellen Einstiegsaufgaben.
(() => {
  "use strict";
  const { calculate } = MTGBruchlabor;
  const { printNumber, wrapNegative } = formatUtils;
  const { blank } = htmlUtils;
  const { number: numericAnswer, fraction: fractionAnswer } = answerUtils;

  function fractionHelp(example, rule = "") {
    const formula = "\\(\\displaystyle " + example + "\\)";
    return { text: rule ? rule + "\n" + formula : formula };
  }

  function fractionProductHelp(isMult, natural, numerator) {
    const alternate = numerator === 2;
    let example;
    if (natural && isMult) {
      example = alternate
        ? "\\frac34 \\cdot 5 = \\frac34 \\cdot \\frac51 = \\frac{15}4"
        : "\\frac25 \\cdot 3 = \\frac25 \\cdot \\frac31 = \\frac65";
    } else if (natural) {
      example = alternate
        ? "\\frac34 : 5 = \\frac34 \\cdot \\frac15 = \\frac3{20}"
        : "\\frac25 : 3 = \\frac25 \\cdot \\frac13 = \\frac2{15}";
    } else if (isMult) {
      example = alternate
        ? "\\frac34 \\cdot \\frac27 = \\frac32 \\cdot \\frac17 = \\frac3{14}"
        : "\\frac23 \\cdot \\frac35 = \\frac21 \\cdot \\frac15 = \\frac25";
    } else {
      example = alternate
        ? "\\frac34 : \\frac27 = \\frac34 \\cdot \\frac72 = \\frac{21}8"
        : "\\frac23 : \\frac45 = \\frac23 \\cdot \\frac54 = \\frac56";
    }
    const rule = isMult
      ? "Zähler mal Zähler, Nenner mal Nenner."
      : "Mit dem Kehrwert des zweiten Bruchs multiplizieren.";
    const help = fractionHelp(example, rule + " Kürze, wenn möglich.");
    const [n, d] = alternate ? [3, 4] : natural ? [2, 5] : [2, 3];
    if (natural)
      help.graphic = diagrams(
        strip(n, d),
        isMult ? "·" : ":",
        alternate ? "5" : "3",
      );
    else {
      const [m, e] = alternate ? [2, 7] : isMult ? [3, 5] : [4, 5];
      help.graphic = diagrams(
        strip(n, d),
        isMult ? "·" : ":",
        strip(m, e, { orange: true }),
      );
    }
    return help;
  }

  const frac = (n, d) => formatUtils.formatFraction(n, d, { inline: true });
  const math = (expression) => `\\( ${expression} \\)`;
  const strip = (num, den, settings = {}) =>
    MTGBruchlabor.render({ num, den }, { compact: true, ...settings });
  const diagrams = (...parts) =>
    `<div style="display:flex;align-items:center;gap:0.35em;flex-wrap:wrap;justify-content:center">${parts.join("")}</div>`;

  function properNumerator(d) {
    return pick(
      MTGBruchlabor.range(1, d - 1).filter((n) => mathUtils.getGcd(n, d) === 1),
    );
  }

  function understanding(variant, quiz, recordQuality) {
    const operation =
      (quiz && variant === "common" ? null : variant) ||
      pick([
        "compare",
        "complement",
        "equivalent",
        "line",
        "reduce_gap",
        "expand_gap",
        "between",
        ...(quiz ? [] : ["common"]),
      ]);
    if (operation === "between" || operation === "common") {
      // Verschiedene gekürzte Brüche, beide müssen erweitert werden.
      const [d, e] = pick([
        [2, 3],
        [3, 4],
        [4, 6],
        [3, 5],
        [4, 5],
        [6, 9],
        [6, 8],
        [8, 12],
        [5, 6],
      ]);
      const n = properNumerator(d);
      const m = properNumerator(e);
      const { x, y, common } = calculate("compare", { n, d, m, e });
      const ordered =
        x < y
          ? [
              [n, d],
              [m, e],
            ]
          : [
              [m, e],
              [n, d],
            ];
      const [[a, b], [c, f]] = ordered;
      const left = frac(a, b);
      const right = frac(c, f);
      const picture = diagrams(strip(a, b), strip(c, f));
      const low = Math.min(x, y);
      const high = Math.max(x, y);
      const values = [a / b, c / f];
      if (operation === "common") {
        recordQuality(values, common, operation, [low, high]);
        return {
          textDisplay:
            "Erweitere beide Brüche auf den kleinsten gemeinsamen Nenner. " +
            math(left + "\\quad " + right) +
            picture,
          s:
            "Hauptnenner: " +
            common +
            ". " +
            math(
              left +
                " = " +
                frac(low, common) +
                "\\qquad " +
                right +
                " = " +
                frac(high, common),
            ) +
            diagrams(strip(low, common), strip(high, common)),
          answer: numericAnswer(common),
          taskHelp: { text: "Bestimme das kgV der beiden Nenner." },
        };
      }
      const mid = frac(x + y, 2 * common);
      recordQuality(values, (x + y) / (2 * common), operation);
      return {
        textDisplay:
          "Finde einen Bruch dazwischen. " +
          math(left + " \\lt \\square \\lt " + right) +
          picture,
        s:
          "Zum Beispiel " +
          math(left + " \\lt " + mid + " \\lt " + right) +
          picture,
        answer: {
          ...fractionAnswer(x + y, 2 * common),
          bounds: [low, high, common],
        },
        taskHelp: {
          text: "Erweitere auf einen gemeinsamen Nenner. Liegen die Zähler direkt nebeneinander, erweitere beide Brüche nochmals mit 2.",
        },
      };
    }
    if (operation === "reduce_gap" || operation === "expand_gap") {
      const reduce = operation === "reduce_gap";
      const d = randInt(2, 9);
      const n = properNumerator(d);
      const k = randInt(2, Math.floor(24 / d));
      const [a, b, x, y] = reduce ? [n * k, d * k, n, d] : [n, d, n * k, d * k];
      const top = chance(0.5);
      const missing = top ? x : y;
      const gap = top ? frac("\\square", y) : frac(x, "\\square");
      recordQuality([a, b, top ? y : x], missing, operation, [
        top ? "num" : "den",
      ]);
      return {
        textDisplay:
          (reduce ? "Kürze" : "Erweitere") +
          " und ergänze die fehlende Zahl. " +
          math(frac(a, b) + " = " + gap) +
          strip(a, b),
        s: math(frac(a, b) + " = " + frac(x, y)) + strip(x, y),
        answer: numericAnswer(missing),
        taskHelp: {
          text: reduce
            ? "Teile Zähler und Nenner durch dieselbe Zahl."
            : "Multipliziere Zähler und Nenner mit derselben Zahl.",
        },
      };
    }
    const level = operation === "compare" ? 0 : pick([0, 1]);
    const task =
      operation === "line"
        ? MTGBruchlabor.generateNumberLine(level)
        : MTGBruchlabor.generate(operation, level);
    const { n, d, k, items } = task;
    const fraction = math(frac(n, d));
    const result = (
      textDisplay,
      s,
      answer,
      text,
      values = [n / d],
      solution = answer.num / answer.den,
      features = [],
    ) => {
      recordQuality(values, solution, operation, features);
      return { textDisplay, s, answer, taskHelp: { text } };
    };
    if (operation === "complement") {
      return result(
        `Ergänze auf 1. ${math(frac(n, d) + " + \\square = 1")} ${strip(n, d)}`,
        `${math(frac(n, d) + " + " + frac(d - n, d) + " = 1")} ${strip(d, d, { first: n })}`,
        fractionAnswer(d - n, d),
        "Zähle die freien Teile. Der Nenner bleibt gleich.",
      );
    }
    if (operation === "line") {
      const unit = d * k;
      const position = n * k;
      const labels = { 0: 0, [unit]: 1, [2 * unit]: 2, [3 * unit]: 3 };
      const line = (marked) =>
        svgUtils.renderNumberLine({
          tickCount: 3 * unit + 1,
          zeroBased: true,
          labels,
          labeledTickHeight: 12,
          marker: marked
            ? { position, style: "point", color: "#2465a3" }
            : null,
          axisY: 15,
          viewBoxHeight: 50,
          renderWidthCm: 9.6,
          renderHeightCm: 1,
        });
      const mixed = n > d ? Math.floor(n / d) + "\\," + frac(n % d, d) : "";
      const forms = [frac(n, d)];
      if (mixed) forms.unshift(mixed);
      if (k > 1) forms.push(frac(position, unit));
      return result(
        quiz
          ? "Welcher Bruch liegt am Punkt? " + line(true)
          : `Markiere ${task.mixed ? math(mixed) : fraction} auf dem Zahlenstrahl. ${line(false)}`,
        math(forms.join(" = ")) + " " + line(true),
        fractionAnswer(n, d),
        "Zähle zuerst die Abschnitte zwischen 0 und 1. Beginne dann bei 0.",
      );
    }
    if (operation === "equivalent") {
      const choices = items.map(([a, b]) => frac(a, b)).join("\\qquad ");
      const match = math(frac(n, d) + " = " + frac(n * k, d * k));
      return result(
        `Welcher Bruch ist gleichwertig zu ${fraction}? ${strip(n, d)} ${math(choices)}`,
        match + " " + strip(n * k, d * k, { group: k }),
        { ...fractionAnswer(n * k, d * k), exact: true },
        "Gib den passenden Bruch aus der Auswahl ein. Zähler und Nenner müssen mit derselben Zahl multipliziert werden.",
      );
    }
    // Include both equal numerators and unrelated denominators.
    const e = pick([3, 4, 5, 6].filter((v) => v !== d));
    const m = pick(
      MTGBruchlabor.range(1, e - 1).filter((v) => !quiz || v * d !== n * e),
    );
    const { x, y, common } = calculate("compare", { n, d, m, e });
    const sign = x === y ? "=" : x < y ? "\\lt" : "\\gt";
    const question = quiz
      ? "Nenne den größeren Bruch."
      : "Setze &lt;, &gt; oder = ein.";
    return result(
      question +
        " " +
        math(
          frac(n, d) +
            (quiz ? "\\quad\\text{oder}\\quad " : " \\square ") +
            frac(m, e),
        ) +
        diagrams(strip(n, d), strip(m, e)),
      math(frac(n, d) + " " + sign + " " + frac(m, e)) +
        diagrams(
          strip(x, common, { group: common / d }),
          strip(y, common, { group: common / e }),
        ),
      x > y ? fractionAnswer(n, d) : fractionAnswer(m, e),
      "Vergleiche, wie weit die Färbung bei gleich langen Streifen reicht.",
      [n / d, m / e],
      `${n / d} ${sign} ${m / e}`,
      [sign],
    );
  }

  function visualArithmetic(operation, grade, recordQuality) {
    const task = MTGBruchlabor.generate(
      operation,
      grade >= 7 || chance(0.35) ? 1 : 0,
    );
    const { n, d, m, e, k } = task;
    const { num, den, reduced, common, x, y } = calculate(operation, task);
    const left = frac(n, d);
    const right = frac(m, e);
    const symbols = {
      add: "+",
      subtract: "-",
      multiply: "\\cdot",
      divide: ":",
      scale: "\\cdot",
      share: ":",
    };
    const single = operation === "scale" || operation === "share";
    const reducing = operation === "reduce";
    const values = reducing ? [n / d] : [n / d, single ? k : m / e];
    recordQuality(values, reduced.num / reduced.den, operation);
    const term = reducing
      ? left
      : left + " " + symbols[operation] + " " + (single ? k : right);
    const problem = reducing
      ? "Kürze vollständig. " + math(left)
      : math(term + " =");
    const images = [strip(n, d)];
    if (!single && !reducing)
      images.push(
        operation === "multiply" ? "·" : symbols[operation],
        strip(m, e, { orange: true }),
      );
    if (operation === "add" || operation === "subtract") {
      images[0] = strip(x, common, { group: common / d });
      images[2] = strip(y, common, { group: common / e, orange: true });
    }
    if (single) images.push((operation === "scale" ? "· " : ": ") + k);
    let step;
    if (reducing) {
      const factor = MTGBruchlabor.gcd(n, d);
      step = frac(n + " : " + factor, d + " : " + factor);
    } else if (operation === "add" || operation === "subtract")
      step = frac(x + " " + symbols[operation] + " " + y, common);
    else if (operation === "divide") step = left + " \\cdot " + frac(e, m);
    else if (operation === "multiply")
      step = frac(n + " \\cdot " + m, d + " \\cdot " + e);
    else
      step =
        operation === "scale"
          ? frac(n + " \\cdot " + k, d)
          : frac(n, d + " \\cdot " + k);
    const chain = [term, step];
    if (!reducing) chain.push(frac(num, den));
    if (reducing || den !== reduced.den)
      chain.push(frac(reduced.num, reduced.den));
    return {
      textDisplay: problem + diagrams(...images),
      s: math(chain.join(" = ")),
      answer: fractionAnswer(reduced.num, reduced.den, reducing),
      task,
    };
  }

  function illustration(operation, task) {
    const { n, d, m, e, k } = task;
    const { common, x, y, num, den, reduced } = calculate(operation, task);
    const fits = (a, b) => a <= 2 * b && b <= 36;
    if (operation === "reduce" && fits(n, d))
      return diagrams(
        strip(n, d, { group: MTGBruchlabor.gcd(n, d) }),
        "=",
        strip(reduced.num, reduced.den),
      );
    if (operation === "add" && fits(num, den))
      return diagrams(strip(num, den, { first: x }));
    if (operation === "subtract" && fits(x, common))
      return diagrams(strip(x, common, { first: num, crossFrom: num }));
    if (operation === "scale" && fits(num, den))
      return diagrams(strip(num, den, { alternate: n }));
    if (operation === "share" && fits(n * k, den))
      return diagrams(
        strip(n * k, den, { alternate: n }),
        "→",
        strip(num, den),
      );
    if (operation === "multiply" && n <= d && m <= e && d <= 16 && e <= 16)
      return diagrams(
        MTGFractionRenderer.productArea(n, d, m, e, true, true).svg,
        "Grün ist die gemeinsame Fläche.",
      );
    if (operation === "divide" && fits(x, y))
      return diagrams(strip(x, y), math(frac(x, y)));
    if (fits(reduced.num, reduced.den))
      return diagrams(
        strip(reduced.num, reduced.den),
        math(frac(reduced.num, reduced.den)),
      );
    return diagrams(
      MTGFractionRenderer.interval(reduced),
      math(frac(reduced.num, reduced.den)),
    );
  }

  const calculatorFractions = Array.from({ length: 19 }, (_, index) => {
    const n = index + 7;
    return Array.from({ length: n - 2 }, (_, index) => ({
      z: index + 2,
      n,
    })).filter(({ z }) => mathUtils.getGcd(z, n) === 1);
  }).flat();

  function createFractionTask(type, selectedGrade = 5, options = {}) {
    const {
      grade,
      isQuizMode,
      isCalculatorMode,
      formatTaskResult,
      highlight,
      column,
      useFirstOperation,
      chooseGap,
      recordQuality,
      fillGap,
      line,
      gapSpace,
      finish,
    } = createTaskContext(type, selectedGrade, options);
    let textDisplay = "",
      textPrint = "",
      s = "",
      answer = null,
      taskHelp = null;

    const decimalGap = (a, op, b, result) => {
      // Bei einem Nullfaktor darf nur dieser selbst fehlen.
      const left = b !== 0 && (a === 0 || chance(0.5));
      const show = (x) => (x < 0 ? `(${printNumber(x)})` : printNumber(x));
      fillGap(
        left ? a : b,
        (gap) =>
          `${left ? gap : printNumber(a)} ${op} ${left ? show(b) : b < 0 ? `(${gap})` : gap} = ${printNumber(result)}`,
        line(2),
      );
    };

    const fractionGap = (z, n, op, otherZ, otherN, result = "") => {
      const index = randInt(0, otherN === 1 ? 1 : 3);
      const numbers = [z, n, otherZ, otherN];
      if (type === "brueche_kuerzen") {
        recordQuality(
          numbers,
          numbers[index],
          z > otherZ ? "reduce_gap" : "expand_gap",
        );
      }
      fillGap(
        numbers[index],
        (gap) => {
          const [a, b, c, d] = numbers.map((v, i) => (i === index ? gap : v));
          const right = d === 1 ? c : formatUtils.formatFraction(c, d);
          return `${formatUtils.formatFraction(a, b)} ${op} ${right}${result}`;
        },
        "x",
        gapSpace(0.93),
      );
    };

    const reduction =
      type === "brueche_kuerzen"
        ? options.variant ||
          (column
            ? "reduce"
            : pick(["reduce", "reduce_visual", "reduce_gap", "expand_gap"]))
        : null;
    if (type === "brueche_verstehen" || reduction?.endsWith("_gap")) {
      const exercise = understanding(
        reduction || options.variant,
        isQuizMode && !options.manualQuiz,
        recordQuality,
      );
      return finish({ ...exercise, textPrint: "" });
    }
    const visualVariant = reduction || options.variant;
    if (visualVariant?.endsWith("_visual")) {
      const operation = visualVariant.slice(0, -7);
      const exercise = visualArithmetic(operation, grade, recordQuality);
      const graphic = illustration(operation, exercise.task);
      const hints = {
        reduce:
          "Fasse gleich viele Teile zusammen. Teile Zähler und Nenner durch dieselbe Zahl.",
        add: "Teile beide Streifen in gleich große Stücke. Addiere dann die Zähler.",
        subtract:
          "Teile beide Streifen in gleich große Stücke. Ziehe dann die Zähler voneinander ab.",
        scale: "Lege den Anteil mehrfach hintereinander.",
        share: "Teile jeden Abschnitt in gleich viele kleinere Stücke.",
        multiply: "Bestimme den ersten Bruchteil der zweiten Fläche.",
        divide: "Multipliziere mit dem Kehrwert des zweiten Bruchs.",
      };
      return finish({
        ...exercise,
        textPrint: "",
        s: exercise.s + graphic,
        taskHelp: { text: hints[operation] },
      });
    }
    let graphic = "";
    switch (type) {
      case "prozentsaetze_darstellen":
      case "brueche_darstellen": {
        const percent = type === "prozentsaetze_darstellen";
        const quiz = isQuizMode && !options.manualQuiz;
        const catalog = quiz ? MTGTaskTypes.quizVariantChoices : MTGTaskTypes.variantChoices;
        const choices = catalog[type];
        const selected = Object.hasOwn(choices, options.variant)
          ? options.variant : pick(Object.keys(choices));
        const [action, shape] = selected.split("_");
        const { num, den, direction, model } = MTGBruchlabor.modelTask({
          percent,
          direction: action,
          model: shape,
          grade,
        });
        const variant = direction + "_" + model;
        const mark = direction === "mark";
        const interactive = mark && isQuizMode && !options.manualQuiz;
        const picture = (value) =>
          MTGBruchlabor.render(
            { num: value, den },
            {
              model,
              compact: !isQuizMode,
              template: mark && value === 0,
              endpoints: false,
            },
          );
        const rate = (100 * num) / den;
        const fraction = percent ? `${rate} %` : `\\( ${formatUtils.formatFraction(num, den)} \\)`;
        const prompt = mark
          ? `Markiere ${fraction}.`
          : percent ? "Gib den dargestellten Anteil in Prozent an." : "Nenne den dargestellten Bruch.";
        textDisplay = interactive
          ? prompt
          : `${prompt} ${picture(mark ? 0 : num)}`;
        s = percent
          ? `1 Teil = ${100 / den} % → ${num} · ${100 / den} % = ${rate} % ${picture(num)}`
          : `${fraction} ${picture(num)}`;
        answer = percent && !mark
          ? numericAnswer(rate, { unit: "%", unitOptional: true })
          : fractionAnswer(num, den);
        if (mark) answer.exact = true;
        if (interactive) answer.picker = { model, den };
        recordQuality([num, den], num / den, variant, [model, direction]);
        break;
      }
      case "dezimalbrueche_addieren_subtrahieren": {
        // Gerechnet wird in Hundertsteln (ganze Zahlen): keine Gleitkomma-Reste, keine negativen "Summanden".
        const aTenths = randIntWhere(2, 150, (n) => n % 10 !== 0); // a: 0,2 … 15 (nie ganzzahlig)
        const bMaxTenths = grade >= 7 ? 130 : aTenths - 1; // bis Klasse 6: Subtrahend < a
        let b100 = randIntWhere(1, bMaxTenths, (n) => n % 10 !== 0) * 10;
        if (chance(0.3)) b100 -= randInt(1, 9); // 30 %: zweite Nachkommastelle
        const a100 = aTenths * 10;
        const isAddition = useFirstOperation ?? chance(0.5);
        const operator = isAddition ? "+" : "-";
        const result100 = isAddition ? a100 + b100 : a100 - b100;
        const a = a100 / 100,
          b = b100 / 100,
          result = result100 / 100;
        if (chooseGap(0.3)) {
          decimalGap(a, operator, b, result);
          break;
        }
        textDisplay = `\\[ ${printNumber(a)} ${operator} ${printNumber(b)} = \\]`;
        s = `\\[ ${printNumber(a)} ${operator} ${printNumber(b)} = ${highlight(printNumber(result))} \\]`;
        answer = numericAnswer(result);
        break;
      }
      case "dezimalbrueche_multiplizieren_dividieren": {
        const allowNegativeDecimals = grade >= 7;
        // Beide Multiplikationsvarianten bleiben links gleich wahrscheinlich.
        const rdLocal = Math.random();
        if (useFirstOperation == null ? rdLocal > 0.7 : useFirstOperation && rdLocal > 0.5) {
          const a = allowNegativeDecimals ? trueDec(-9, 9) : trueDec(0, 9);
          const b = allowNegativeDecimals ? rnd(-7, 7) : rnd(1, 7);
          if (chooseGap(0.3)) {
            decimalGap(a, "\\cdot", b, Number((a * b).toFixed(1)));
            break;
          }
          const result = a * b;
          textDisplay = `\\( ${printNumber(a)} \\cdot ${wrapNegative(printNumber(b))} =\\)`;
          s = `\\( ${printNumber(a)} \\cdot ${wrapNegative(printNumber(b))} = ${highlight(printNumber(result.toFixed(1)))} \\)`;
          answer = numericAnswer(Number(result.toFixed(1)));
        } else if (useFirstOperation ?? rdLocal > 0.4) {
          const a = allowNegativeDecimals
            ? trueDec(-1.5, 1.5)
            : trueDec(0, 1.5);
          const b = allowNegativeDecimals
            ? trueDec(-1.5, 1.5)
            : trueDec(0, 1.5);
          if (chooseGap(0.3)) {
            decimalGap(a, "\\cdot", b, Number((a * b).toFixed(2)));
            break;
          }
          const result = a * b;
          textDisplay = `\\[ ${printNumber(a)} \\cdot ${wrapNegative(printNumber(b))} = \\]`;
          s = `\\[ ${printNumber(a)} \\cdot ${wrapNegative(printNumber(b))} = ${highlight(printNumber(result.toFixed(2)))} \\]`;
          answer = numericAnswer(Number(result.toFixed(2)));
        } else {
          const res = allowNegativeDecimals
            ? trueDec(-1.5, 1.5)
            : trueDec(0, 1.5);
          let b = allowNegativeDecimals ? rnd(-9, 9) : rnd(2, 9);
          while (b === 0) {
            b = allowNegativeDecimals ? rnd(-9, 9) : rnd(2, 9);
          }
          if (chooseGap(0.3)) {
            decimalGap(Number((res * b).toFixed(1)), ":", b, res);
            break;
          }
          const a = res * b;
          textDisplay = `\\[ ${printNumber(a.toFixed(1))} : ${wrapNegative(printNumber(b))} = \\]`;
          s = `\\[ ${printNumber(a.toFixed(1))} : ${wrapNegative(printNumber(b))} = ${highlight(printNumber(res.toFixed(1)))} \\]`;
          answer = numericAnswer(Number(res.toFixed(1)));
        }
        break;
      }
      case "brueche_addieren_subtrahieren": {
        // Erster Bruch: gekürzt, Zähler 1..9, Nenner 2..9 (Zähler 1 ist ausdrücklich erlaubt).
        let [z1, n1] = mathUtils.generateCoprimeFraction({
          minNum: 1,
          maxNum: 9,
          minDen: 2,
          maxDen: 9,
        });

        // In ca. 40 % der Aufgaben muss nur ein Bruch erweitert werden: zweiter Nenner = Teiler oder Vielfaches.
        const relatedDenominators = [];
        for (let d = 2; d <= 9; d++) {
          if (d !== n1 && (d % n1 === 0 || n1 % d === 0))
            relatedDenominators.push(d);
        }
        const useRelated = relatedDenominators.length > 0 && chance(0.4);

        // Zweiter Bruch: ebenfalls gekürzt, aber mit anderem Nenner.
        let [z2, n2] = mathUtils.generateCoprimeFraction({
          minNum: 1,
          maxNum: 8,
          minDen: 2,
          maxDen: 9,
          forbiddenDen: n1,
          denominators: useRelated ? relatedDenominators : null,
        });

        const isAdd = options.variant ? options.variant === "add" : chance(0.5);
        // Bei Subtraktion soll das Ergebnis positiv bleiben.
        if (!isAdd && z1 * n2 <= z2 * n1) {
          [z1, z2] = [z2, z1];
          [n1, n2] = [n2, n1];
        }

        const {
          common: hn,
          x: ez1,
          y: ez2,
          num: finalZ,
          reduced,
        } = calculate(isAdd ? "add" : "subtract", {
          n: z1,
          d: n1,
          m: z2,
          e: n2,
        });
        const f1 = hn / n1,
          f2 = hn / n2;
        graphic = illustration(isAdd ? "add" : "subtract", {
          n: z1,
          d: n1,
          m: z2,
          e: n2,
        });
        const op = isAdd ? "+" : "-";
        const example =
          n1 === 3 || n2 === 3
            ? `\\frac34 ${op} \\frac12 = \\frac34 ${op} \\frac{1 \\cdot 2}{2 \\cdot 2} = \\frac{3 ${op} 2}4 = \\frac{${isAdd ? 5 : 1}}4`
            : `\\frac12 ${op} \\frac13 = \\frac{1 \\cdot 3 ${op} 1 \\cdot 2}{2 \\cdot 3} = \\frac{3 ${op} 2}6 = \\frac{${isAdd ? 5 : 1}}6`;
        taskHelp = fractionHelp(
          example,
          "Zuerst auf einen gemeinsamen Nenner erweitern.",
        );
        taskHelp.graphic =
          n1 === 3 || n2 === 3
            ? diagrams(strip(3, 4), op, strip(2, 4, { group: 2, orange: true }))
            : diagrams(
                strip(3, 6, { group: 3 }),
                op,
                strip(2, 6, { group: 2, orange: true }),
              );

        textDisplay = `\\[ ${formatUtils.formatFraction(z1, n1)} ${op} ${formatUtils.formatFraction(z2, n2)} = \\]`;

        if (chooseGap(0.25)) {
          fractionGap(
            z1,
            n1,
            op,
            z2,
            n2,
            ` = ${reduced.den === 1 ? reduced.num : formatUtils.formatFraction(reduced.num, reduced.den)}`,
          );
          break;
        }

        // Lösungsweg: erweitern → rechnen → (kürzen)
        let step1 = "";
        if (f1 > 1 && f2 > 1) {
          step1 = `${formatUtils.formatFraction(`${z1} \\cdot ${f1} ${op} ${z2} \\cdot ${f2}`, `${n1} \\cdot ${f1}`, { inline: true })} = ${formatUtils.formatFraction(`${ez1} ${op} ${ez2}`, hn, { inline: true })}`;
        } else if (f1 > 1) {
          step1 = `${formatUtils.formatFraction(`${z1} \\cdot ${f1}`, `${n1} \\cdot ${f1}`, { inline: true })} ${op} ${formatUtils.formatFraction(z2, n2, { inline: true })} = ${formatUtils.formatFraction(`${ez1} ${op} ${ez2}`, hn, { inline: true })}`;
        } else {
          step1 = `${formatUtils.formatFraction(z1, n1, { inline: true })} ${op} ${formatUtils.formatFraction(`${z2} \\cdot ${f2}`, `${n2} \\cdot ${f2}`, { inline: true })} = ${formatUtils.formatFraction(`${ez1} ${op} ${ez2}`, hn, { inline: true })}`;
        }
        let kuerzStep = "";
        if (reduced.num !== finalZ || reduced.den !== hn) {
          kuerzStep =
            reduced.den === 1
              ? ` = ${highlight(reduced.num)}`
              : ` = ${highlight(formatUtils.formatFraction(reduced.num, reduced.den, { inline: true }))}`;
        }
        s = `\\[ ${formatUtils.formatFraction(z1, n1, { inline: true })} ${op} ${formatUtils.formatFraction(z2, n2, { inline: true })} = ${step1} = ${highlight(formatUtils.formatFraction(finalZ, hn, { inline: true }), !kuerzStep)}${kuerzStep} \\]`;
        answer = fractionAnswer(reduced.num, reduced.den, false);
        break;
      }
      case "brueche_multiplizieren_dividieren": {
        let Z1, N1, Z2, N2, z1_base, n1_base, z2_base, n2_base, isMult;
        const getGcd = mathUtils.getGcd;
        const useNaturalNumberVariant = options.variant
          ? ["scale", "share"].includes(options.variant)
          : chance(0.3);
        const fixedProduct = options.variant
          ? ["multiply", "scale"].includes(options.variant)
          : undefined;

        if (useNaturalNumberVariant) {
          let n, resultZ, resultN;
          isMult = fixedProduct ?? Math.random() > 0.5;
          const maxFractionValue = isQuizMode ? 9 : 12;
          const maxNaturalValue = isQuizMode ? 9 : 10;

          do {
            Z1 = rnd(2, maxFractionValue);
            N1 = rnd(2, maxFractionValue);
            n = rnd(2, maxNaturalValue);

            ({ num: resultZ, den: resultN } = calculate(
              isMult ? "scale" : "share",
              { n: Z1, d: N1, k: n },
            ));
          } while (
            getGcd(Z1, N1) > 1 ||
            getGcd(N1, n) > 1 ||
            getGcd(Z1, n) > 1 ||
            getGcd(resultZ, resultN) > 1
          );

          const op = isMult ? "\\cdot" : ":";
          taskHelp = fractionProductHelp(isMult, useNaturalNumberVariant, Z1);
          graphic = illustration(isMult ? "scale" : "share", {
            n: Z1,
            d: N1,
            k: n,
          });
          if (chooseGap(0.25)) {
            fractionGap(
              Z1,
              N1,
              op,
              n,
              1,
              ` = ${formatUtils.formatFraction(resultZ, resultN)}`,
            );
            break;
          }
          const step1 = isMult
            ? `${formatUtils.formatFraction(Z1, N1, { inline: true })} \\cdot ${formatUtils.formatFraction(n, 1, { inline: true })}`
            : `${formatUtils.formatFraction(Z1, N1, { inline: true })} \\cdot ${formatUtils.formatFraction(1, n, { inline: true })}`;

          textDisplay = `\\[ ${formatUtils.formatFraction(Z1, N1)} ${op} ${n} = \\]`;
          s = `\\[ ${formatUtils.formatFraction(Z1, N1, { inline: true })} ${op} ${n} = ${step1} = ${highlight(formatUtils.formatFraction(resultZ, resultN, { inline: true }))} \\]`;
          if (isQuizMode) {
            answer = fractionAnswer(resultZ, resultN, false);
          }
        } else if (isQuizMode) {
          isMult = fixedProduct ?? Math.random() > 0.5;
          let finalZ;
          let finalN;

          do {
            Z1 = rnd(2, 9);
            N1 = rnd(2, 9);
            Z2 = rnd(2, 9);
            N2 = rnd(2, 9);

            ({ num: finalZ, den: finalN } = calculate(
              isMult ? "multiply" : "divide",
              { n: Z1, d: N1, m: Z2, e: N2 },
            ));
          } while (
            new Set([Z1, N1, Z2, N2]).size < 4 ||
            getGcd(Z1, N1) > 1 ||
            getGcd(Z2, N2) > 1 ||
            getGcd(finalZ, finalN) > 1
          );

          const op = isMult ? "\\cdot" : ":";
          taskHelp = fractionProductHelp(isMult, useNaturalNumberVariant, Z1);
          graphic = illustration(isMult ? "multiply" : "divide", {
            n: Z1,
            d: N1,
            m: Z2,
            e: N2,
          });
          if (chooseGap(0.25)) {
            fractionGap(
              Z1,
              N1,
              op,
              Z2,
              N2,
              ` = ${formatUtils.formatFraction(finalZ, finalN)}`,
            );
            break;
          }
          const step1 = isMult
            ? ""
            : `${formatUtils.formatFraction(Z1, N1, { inline: true })} \\cdot ${formatUtils.formatFraction(N2, Z2, { inline: true })} = `;

          textDisplay = `\\[ ${formatUtils.formatFraction(Z1, N1)} ${op} ${formatUtils.formatFraction(Z2, N2)} = \\]`;
          s = `\\[ ${formatUtils.formatFraction(Z1, N1, { inline: true })} ${op} ${formatUtils.formatFraction(Z2, N2, { inline: true })} = ${step1} ${highlight(formatUtils.formatFraction(finalZ, finalN, { inline: true }))} \\]`;
          answer = fractionAnswer(finalZ, finalN, false);
        } else {
          do {
            isMult = fixedProduct ?? Math.random() > 0.5;

            // 1. Erzeuge zwei Brüche, die in sich NICHT kürzbar sind
            let ta1 = rnd(6, 27),
              tb1 = rnd(6, 27);
            while (getGcd(ta1, tb1) > 1) {
              ta1 = rnd(6, 27);
              tb1 = rnd(6, 27);
            }

            let ta2 = rnd(6, 27),
              tb2 = rnd(6, 27);
            while (getGcd(ta2, tb2) > 1 || (ta1 == ta2 && tb1 == tb2)) {
              ta2 = rnd(6, 27);
              tb2 = rnd(6, 27);
            }

            // Zuweisung der "großen" Zahlen
            Z1 = ta1;
            N1 = tb1;
            Z2 = ta2;
            N2 = tb2;

            // 2. Bestimme die Kürzungs-Partner basierend auf der Operation
            // Bei Mult: Z1 mit N2 und N1 mit Z2
            // Bei Div:  Z1 mit Z2 und N1 mit N2 (wegen Kehrwert)
            let g1 = isMult ? getGcd(Z1, N2) : getGcd(Z1, Z2);
            let g2 = isMult ? getGcd(N1, Z2) : getGcd(N1, N2);

            // BEDINGUNGEN:
            // - g1 und g2 müssen > 1 sein (es MUSS über Kreuz kürzbar sein)
            // - Alle 4 Zahlen verschieden
            if (g1 > 1 && g2 > 1 && new Set([Z1, N1, Z2, N2]).size === 4) {
              // Berechne die Werte für den "midStep" (die gekürzten Zahlen)
              z1_base = Z1 / g1;
              n2_base = isMult ? N2 / g1 : Z2 / g1;
              n1_base = N1 / g2;
              z2_base = isMult ? Z2 / g2 : N2 / g2;
              break;
            }
          } while (true);

          const op = isMult ? "\\cdot" : ":";
          taskHelp = fractionProductHelp(isMult, useNaturalNumberVariant, Z1);
          graphic = illustration(isMult ? "multiply" : "divide", {
            n: Z1,
            d: N1,
            m: Z2,
            e: N2,
          });
          const { num: resZ, den: resN } = calculate("multiply", {
            n: z1_base,
            d: n1_base,
            m: z2_base,
            e: n2_base,
          });

          if (chooseGap(0.25)) {
            fractionGap(
              Z1,
              N1,
              op,
              Z2,
              N2,
              ` = ${formatUtils.formatFraction(resZ, resN)}`,
            );
            break;
          }
          // Kehrwert-Schritt (nur bei Division)
          let stepKehrwert = "";
          if (!isMult) {
            stepKehrwert = `${formatUtils.formatFraction(Z1, N1, { inline: true })} \\cdot ${formatUtils.formatFraction(N2, Z2, { inline: true })} = `;
          }

          // MidStep nutzt die gekürzten Werte
          const midStep = `${formatUtils.formatFraction(z1_base, n1_base, { inline: true })} \\cdot ${formatUtils.formatFraction(z2_base, n2_base, { inline: true })}`;

          textDisplay = `\\[ ${formatUtils.formatFraction(Z1, N1)} ${op} ${formatUtils.formatFraction(Z2, N2)} = \\]`;
          s = `\\[ ${formatUtils.formatFraction(Z1, N1, { inline: true })} ${op} ${formatUtils.formatFraction(Z2, N2, { inline: true })} = ${stepKehrwert}${midStep} = ${highlight(formatUtils.formatFraction(resZ, resN, { inline: true }))} \\]`;
        }
        break;
      }

      case "brueche_kuerzen": {
        const factors = isQuizMode
          ? [3, 4, 6, 8, 9, 12, 15, 20, 25]
          : [3, 4, 5, 6, 8, 9, 12, 15, 18, 20, 25];

        const getGcd = mathUtils.getGcd;
        const getPrimeFactors = mathUtils.getPrimeFactors;

        const k = pick(factors);
        const pFactors = getPrimeFactors(k);

        let z_base, n_base, Z, N;

        do {
          z_base = rnd(2, 12);
          n_base = rnd(2, 12);
          ({ num: Z, den: N } = calculate("expand", {
            n: z_base,
            d: n_base,
            k,
          }));
        } while (
          Z === N ||
          getGcd(z_base, n_base) > 1 ||
          Z % N === 0 ||
          N % Z === 0
        );
        taskHelp = fractionHelp(
          z_base === 2
            ? "\\frac{20}{28} \\underset{2}{=} \\frac{10}{14} \\underset{2}{=} \\frac57"
            : "\\frac{12}{18} \\underset{2}{=} \\frac69 \\underset{3}{=} \\frac23",
          "Zähler und Nenner durch dieselbe Zahl teilen.",
        );

        taskHelp.graphic =
          z_base === 2
            ? strip(20, 28, { group: 4 })
            : strip(12, 18, { group: 6 });
        graphic = illustration("reduce", { n: Z, d: N, k });
        if (chooseGap(0.4)) {
          if (chance(0.5)) fractionGap(Z, N, "=", z_base, n_base);
          else fractionGap(z_base, n_base, "=", Z, N);
          break;
        }

        textDisplay = `Kürze vollständig: \\( \\quad${formatUtils.formatFraction(Z, N)} = \\)`;
        recordQuality([Z / N], z_base / n_base, "reduce");
        answer = fractionAnswer(z_base, n_base, true);

        // Lösungsweg mit \underset unter dem Gleichheitszeichen
        let solutionSteps = `${formatUtils.formatFraction(Z, N, { inline: true })}`;
        let currentZ = Z;
        let currentN = N;

        pFactors.forEach((p, index) => {
          ({ num: currentZ, den: currentN } = calculate("reduce", {
            n: currentZ,
            d: currentN,
            k: p,
          }));
          // Hier wird die Zahl p unter das Gleichheitszeichen gesetzt
          solutionSteps += ` \\underset{${p}}{=} ${highlight(formatUtils.formatFraction(currentZ, currentN, { inline: true }), index === pFactors.length - 1)}`;
        });

        s = `\\[ ${solutionSteps} \\]`;
        break;
      }

      case "brueche_ordnen": {
        taskHelp = {
          text: "Bringe alle Brüche auf denselben Nenner. Der kleinere Zähler ergibt den kleineren Bruch.",
        };
        const mainDenominators = isQuizMode
          ? [12, 15, 18, 20, 24, 30, 36]
          : [12, 15, 18, 20, 24, 30, 36, 40, 60];

        const hn = pick(mainDenominators);

        const buildCloseExtendedSet = () => {
          const useImproper = chance(0.35);
          const maxImproperDelta = Math.max(1, Math.floor(hn * 0.1));

          let extNums;
          if (useImproper) {
            const improper = hn + randInt(1, maxImproperDelta);
            const properHigh = hn - randInt(1, 3);
            const properLow = properHigh - randInt(1, 2);
            extNums = [properLow, properHigh, improper];
          } else {
            const high = hn - randInt(1, 3);
            const mid = high - randInt(1, 2);
            const low = mid - randInt(1, 2);
            extNums = [low, mid, high];
          }

          extNums = extNums.map((value) => Math.max(1, value));
          if (new Set(extNums).size !== 3) return null;
          if (Math.max(...extNums) - Math.min(...extNums) > 4) return null;

          return extNums;
        };

        const toReducedFraction = (extNum) => {
          const { num, den } = mathUtils.reduceFraction(extNum, hn);
          return [num, den];
        };

        let fracs = null;
        let retries = 0;
        do {
          const extNums = buildCloseExtendedSet();
          if (!extNums) {
            retries += 1;
            continue;
          }

          const candidateFracs = extNums.map((extNum) => ({
            orig: toReducedFraction(extNum),
            ext: extNum,
          }));

          const uniqueFracCount = new Set(
            candidateFracs.map((f) => `${f.orig[0]}/${f.orig[1]}`),
          ).size;
          const denominatorVariety = new Set(
            candidateFracs.map((f) => f.orig[1]),
          ).size;
          const improperFractions = candidateFracs.filter(
            (f) => f.orig[0] > f.orig[1],
          );
          const improperNearOne = improperFractions.every(
            (f) => f.orig[0] / f.orig[1] <= 1.15,
          );

          if (
            uniqueFracCount === 3 &&
            denominatorVariety >= 2 &&
            improperFractions.length <= 1 &&
            improperNearOne
          ) {
            fracs = candidateFracs;
          }

          retries += 1;
        } while (!fracs && retries < 120);

        if (!fracs) {
          const fallbackExt = [hn - 3, hn - 2, hn - 1];
          fracs = fallbackExt.map((extNum) => ({
            orig: toReducedFraction(extNum),
            ext: extNum,
          }));
        }

        // Zufällig mischen für die Aufgabenstellung
        const displayOrder = fisherYatesShuffle(fracs);
        // Aufsteigend sortiert für die Lösung
        const sortedAsc = calculate("order", {
          items: fracs.map((f) => f.orig),
        }).ordered.map((pair) => fracs.find((f) => f.orig === pair));

        const values = sortedAsc.map(({ ext }) => ext / hn);
        recordQuality(values, values.join("|"), "aufsteigend", [hn]);
        const fmtFrac = ([n, d]) => formatUtils.formatFraction(n, d);

        // Aufgabe: Brüche in zufälliger Reihenfolge, Lücken zum Eintragen
        const displayStr = displayOrder
          .map((f) => fmtFrac(f.orig))
          .join(" \\quad ");

        if (isQuizMode) {
          // Nur der kleinste Bruch wird als Antwort bewertet.
          const exactSmallest = sortedAsc[0].orig;
          answer = {
            kind: "fraction",
            num: exactSmallest[0],
            den: exactSmallest[1],
            exact: true,
          };
          textDisplay = `Welcher Bruch ist am kleinsten? \\( \\quad ${displayStr} \\)`;
        } else {
          textDisplay = `Ordne von klein nach groß: \\( \\quad ${displayStr} \\)`;
        }

        // Erweiterungsschritt in der Reihenfolge der Aufgabenstellung.
        const extStep = displayOrder
          .map((f) => {
            const factor = hn / f.orig[1];
            if (factor === 1) return fmtFrac(f.orig);
            return `${fmtFrac(f.orig)} \\overset{${factor}}{=} ${formatUtils.formatFraction(f.ext, hn)}`;
          })
          .join(" \\quad ");

        // Sortierte Lösung
        const sortedStr = sortedAsc.map((f) => fmtFrac(f.orig)).join(" < ");

        s = `\\[ ${sortedStr} \\quad \\left(${extStep}\\right) \\]`;
        break;
      }

      case "brueche_umwandeln": {
        // Hilfsfunktionen für diesen Case
        const getGcd = mathUtils.getGcd;

        // Ermittelt den passenden Zehnerpotenz-Nenner (10 oder 100)
        const getP10 = (n) => (10 % n === 0 ? 10 : 100);

        // Erlaubte Nenner (garantieren saubere Zehnerpotenzen ohne Periode)
        const allowedDenoms = [2, 4, 5, 20, 25, 50];

        // Umwandlungspfade. Im Quiz-Modus entfällt 'frac_to_mixed',
        // da dort keine gemischte Zahl als Antwort ausgewertet wird.
        const paths = [
          "frac_to_dec",
          "dec_to_frac",
          "frac_to_perc",
          "perc_to_frac",
          "mixed_to_frac",
          "dec_to_perc",
          "perc_to_dec",
        ];
        if (!isQuizMode) {
          paths.splice(paths.indexOf("mixed_to_frac"), 0, "frac_to_mixed");
        }

        // Zufälligen Pfad auswählen
        const path = paths.includes(options.variant)
          ? options.variant
          : pick(paths);
        const maxZFactor = isQuizMode ? 2 : 3;

        switch (path) {
          // ---------------------------------------------------------
          // 1. Bruch <> Dezimalbruch
          // ---------------------------------------------------------
          case "frac_to_dec": {
            let n, z, maxZ;
            let isTooEasy = true;

            // Gesamte Wahl von n und z wiederholen, wenn es "zu oft" 1/2 ist
            while (isTooEasy) {
              n = pick(allowedDenoms);
              maxZ = n * maxZFactor;

              // Zähler teilerfremd zu n würfeln
              do {
                z = randInt(1, maxZ);
              } while (getGcd(z, n) !== 1);

              // Veto-Check: Wenn der Bruch 1/2 ist, würfle mit 75% Chance neu
              if (z === 1 && n === 2) {
                if (Math.random() > 0.25) continue; // 75% Wahrscheinlichkeit für Neustart
              }

              isTooEasy = false; // Wir haben einen akzeptablen Bruch gefunden
            }

            let p10 = getP10(n);
            let mult = p10 / n;
            let decStr = formatUtils.formatNumber(z / n, { maxDecimals: 4 });
            const convertedValue = calculate("convert", { n: z, d: n }).decimal;
            taskHelp = fractionHelp(
              n === 4
                ? "\\frac38 \\overset{125}{=} \\frac{375}{1000} = 0{,}375"
                : "\\frac34 \\overset{25}{=} \\frac{75}{100} = 0{,}75",
              "Erweitere auf den Nenner 10, 100 oder 1000.",
            );

            textDisplay = `als Dezimalbruch: \\( \\quad ${formatUtils.formatFraction(z, n)} = \\)`;

            s = `\\[ ${formatUtils.formatFraction(z, n, { inline: true })} \\overset{${mult}}{=} ${formatUtils.formatFraction(z * mult, p10, { inline: true })} = ${decStr} \\]`;
            if (isQuizMode) {
              answer = numericAnswer(convertedValue);
            }
            break;
          }

          case "dec_to_frac": {
            let n, z;
            let isTooEasy = true;

            // 1. Exakt gleiche Generierungs-Logik wie bei frac_to_dec
            while (isTooEasy) {
              n = pick(allowedDenoms);
              let maxZ = n * maxZFactor;

              let attempts = 0;
              do {
                z = randInt(1, maxZ);
                attempts++;
                if (attempts > 50) {
                  z = 1;
                  break;
                }
              } while (getGcd(z, n) !== 1);

              // Veto-Check für 1/2
              if (z === 1 && n === 2) {
                if (Math.random() > 0.25) continue;
              }

              isTooEasy = false;
            }

            // 2. Werte für den Dezimalbruch und den Zwischenschritt berechnen
            let p10 = getP10(n);
            let mult = p10 / n; // Das ist jetzt unser Kürzungsfaktor
            let decStr = formatUtils.formatNumber(z / n, { maxDecimals: 4 });
            taskHelp = fractionHelp(
              z / n === 0.35
                ? "0{,}75 = \\frac{75}{100} \\underset{25}{=} \\frac34"
                : "0{,}35 = \\frac{35}{100} \\underset{5}{=} \\frac7{20}",
            );

            // Der Zähler des ungekürzten Zehnerbruchs (z. B. 35 bei 0,35)
            let z_p10 = z * mult;

            // 3. Aufgabenstellung
            textDisplay = `als max. gekürzter gem. Bruch: \\( \\quad ${decStr} = \\)`;

            // 4. Lösungsweg (Rückwärts: Dezimal -> Zehnerbruch -> Kürzen -> Ergebnis)
            // Fall: Bruch muss gekürzt werden. Wir zeigen den Kürzungsfaktor explizit (z. B. : 5)
            s = `\\[ ${decStr} = ${formatUtils.formatFraction(z_p10, p10, { inline: true })} \\underset{${mult}}{=} ${formatUtils.formatFraction(z, n, { inline: true })} \\]`;
            if (isQuizMode) {
              answer = fractionAnswer(z, n, true);
            }
            break;
          }

          // ---------------------------------------------------------
          // 2. Bruch <> Prozent
          // ---------------------------------------------------------
          case "frac_to_perc": {
            let n, z;
            let isTooEasy = true;

            while (isTooEasy) {
              n = pick(allowedDenoms);

              let maxZ = 2 * n - 1;

              let attempts = 0;
              do {
                z = randInt(1, maxZ);
                attempts++;
                // Sicherheitsnetz: Falls z.B. n=2, ist maxZ=1. Es gibt nur z=1.
                if (attempts > 50) {
                  z = 1;
                  break;
                }
              } while (getGcd(z, n) !== 1);

              // Veto-Check für 1/2 (kommt sonst bei n=2 zu 100% vor)
              if (z === 1 && n === 2) {
                if (Math.random() > 0.25) continue; // 75% Chance für Neustart
              }

              // Optionaler didaktischer Veto-Check für 1/10 (oft etwas zu leicht)
              if (z === 1 && n === 10) {
                if (Math.random() > 0.5) continue; // 50% Chance für Neustart
              }

              isTooEasy = false;
            }

            // Bei Prozent ist das Ziel für das Erweitern immer 100
            let p10 = 100;
            let mult = p10 / n; // Erweiterungsfaktor
            const percentageValue = calculate("convert", {
              n: z,
              d: n,
            }).percent;

            // Da wir auf 100 erweitern, ist der neue Zähler direkt die Prozentzahl
            let percStr = percentageValue.toString() + "\\,\\%";
            taskHelp = fractionHelp(
              z / n === 0.6
                ? "\\frac14 \\overset{25}{=} \\frac{25}{100} = 25\\,\\%"
                : "\\frac35 \\overset{20}{=} \\frac{60}{100} = 60\\,\\%",
            );

            textDisplay = `in Prozent: \\( \\quad ${formatUtils.formatFraction(z, n)} = \\)`;
            s = `\\[ ${formatUtils.formatFraction(z, n, { inline: true })} \\overset{${mult}}{=} ${formatUtils.formatFraction(z * mult, 100, { inline: true })} = ${percStr} \\]`;
            if (isQuizMode) {
              answer = numericAnswer(percentageValue, {
                unit: "%",
                unitOptional: true,
              });
            }

            break;
          }
          case "perc_to_frac": {
            taskHelp = fractionHelp(
              "35\\,\\% = \\frac{35}{100} \\underset{5}{=} \\frac7{20}",
            );
            // 1. Spezialfälle: 100% und 200% (Wahrscheinlichkeit hier auf 10% = 0.1 eingestellt)
            const probSpecial = 0.3; // 30% Chance, in die Spezialfall-Logik zu gehen (kann angepasst werden)

            if (chance(probSpecial)) {
              // Mit 50/50 Chance entweder 100% oder 200% wählen
              let is200 = chance(0.5);
              let percVal = is200 ? 200 : 100;
              let resultVal = is200 ? 2 : 1; // Das gekürzte Ergebnis als ganze Zahl

              textDisplay = `als max. gekürzter gem. Bruch: \\( \\quad ${percVal}\\,\\% = \\)`;
              s = `\\[ ${percVal}\\,\\% = ${formatUtils.formatFraction(percVal, 100, { inline: true })} = ${resultVal} \\]`;
              if (isQuizMode) {
                answer = numericAnswer(resultVal);
              }

              // Hinweis: Wenn dein System zwingend eine Bruch-Schreibweise als Lösung erwartet,
              // müsstest du resultVal auf "2/1" bzw. "1/1" ändern.
              break;
            }

            // 2. Normale Generierung
            let n, z;
            let isTooEasy = true;

            while (isTooEasy) {
              n = pick(allowedDenoms);

              // Da bis zu 200% erlaubt sind, darf der Zähler doppelt so groß wie der Nenner werden
              let maxZ = n * 2;

              let attempts = 0;
              do {
                z = randInt(1, maxZ);
                attempts++;
                if (attempts > 50) {
                  z = 1;
                  break;
                }
              } while (getGcd(z, n) !== 1);

              // Veto-Checks für zu häufige/einfache Aufgaben
              if (z === 1 && n === 2) {
                // 50 %
                if (Math.random() > 0.25) continue; // 75% Chance für Neustart
              }
              if (z === 1 && n === 10) {
                // 10 %
                if (Math.random() > 0.5) continue; // 50% Chance für Neustart
              }
              // Verhindert, dass regulär nochmal 100% oder 200% generiert werden (sind ja schon im Spezialfall)
              if (z === n || z === n * 2) {
                continue;
              }

              isTooEasy = false;
            }

            // 3. Werte berechnen
            let p10 = 100;
            let mult = p10 / n; // Das ist der Kürzungsfaktor für den Lösungsweg

            // Die Prozentzahl berechnet sich aus Zähler mal Erweiterungsfaktor
            let percVal = z * mult;
            let percStr = percVal.toString() + "\\,\\%";
            taskHelp = fractionHelp(
              percVal === 35
                ? "60\\,\\% = \\frac{60}{100} \\underset{20}{=} \\frac35"
                : "35\\,\\% = \\frac{35}{100} \\underset{5}{=} \\frac7{20}",
            );

            // 4. Strings für Aufgabe und Lösung bauen
            textDisplay = `als max. gekürzter gem. Bruch: \\( \\quad ${percStr} = \\)`;

            // Didaktischer Lösungsweg: Start bei /100, dann explizit durch den Kürzungsfaktor teilen
            s = `\\[ ${percStr} = ${formatUtils.formatFraction(percVal, 100, { inline: true })} \\underset{${mult}}{=} ${formatUtils.formatFraction(z, n, { inline: true })} \\]`;
            if (isQuizMode) {
              answer = fractionAnswer(z, n, true);
            }
            break;
          }

          // ---------------------------------------------------------
          // 3. Bruch <> Gemischte Schreibweise
          // ---------------------------------------------------------
          case "frac_to_mixed": {
            let n = pick(allowedDenoms);
            let w = Math.floor(Math.random() * 3) + 2;
            let rem = Math.floor(Math.random() * (n - 1)) + 1;
            let z = w * n + rem; // Garantiert unechter Bruch (>1)
            let g = getGcd(z, n);
            z /= g;
            n /= g;

            let w_simp = calculate("convert", { n: z, d: n }).whole;
            let rem_simp = z % n;
            taskHelp = fractionHelp(
              z === 17
                ? "\\frac{11}4 = 2\\frac34 \\quad (11 : 4 = 2 \\text{ Rest } 3)"
                : "\\frac{17}5 = 3\\frac25 \\quad (17 : 5 = 3 \\text{ Rest } 2)",
            );

            textDisplay = `in gemischter Schreibweise: \\( \\quad ${formatUtils.formatFraction(z, n)} = \\)`;
            s = `\\[ ${formatUtils.formatFraction(z, n, { inline: true })} = ${formatUtils.formatFraction(w_simp * n, n, { inline: true })} + ${formatUtils.formatFraction(rem_simp, n, { inline: true })} = ${w_simp} ${formatUtils.formatFraction(rem_simp, n, { inline: true })} \\]`;
            break;
          }
          case "mixed_to_frac": {
            let n = pick(allowedDenoms);
            let w = Math.floor(Math.random() * 3) + 2;
            let rem = Math.floor(Math.random() * (n - 1)) + 1;
            let z = w * n + rem;
            let g = getGcd(z, n);
            z /= g;
            n /= g;

            let w_simp = calculate("convert", { n: z, d: n }).whole;
            let rem_simp = z % n;
            taskHelp = fractionHelp(
              z === 11
                ? "3\\frac25 = \\frac{3 \\cdot 5 + 2}5 = \\frac{17}5"
                : "2\\frac34 = \\frac{2 \\cdot 4 + 3}4 = \\frac{11}4",
            );

            textDisplay = `als gemeiner Bruch: \\( \\quad ${w_simp} ${formatUtils.formatFraction(rem_simp, n)} = \\)`;
            s = `\\[ ${w_simp} ${formatUtils.formatFraction(rem_simp, n, { inline: true })} = ${formatUtils.formatFraction(w_simp * n, n, { inline: true })} + ${formatUtils.formatFraction(rem_simp, n, { inline: true })} = ${formatUtils.formatFraction(z, n, { inline: true })} \\]`;
            if (isQuizMode) {
              answer = fractionAnswer(z, n, false);
            }
            break;
          }

          // ---------------------------------------------------------
          // 4. Dezimalbruch <> Prozent (Spezialfall)
          // ---------------------------------------------------------
          case "dec_to_perc": {
            let p = (Math.floor(Math.random() * 400) + 1) / 2; // Schritte von 0,5%
            let decStr = formatUtils.formatNumber(p / 100, { maxDecimals: 4 });
            taskHelp = fractionHelp(
              p === 45 ? "0{,}35 = 35\\,\\%" : "0{,}45 = 45\\,\\%",
            );
            let percStr = formatUtils.toDecimalComma(p) + "\\,\\%";

            textDisplay = `in Prozent: \\( \\quad ${decStr} = \\)`;
            s = `\\( ${decStr} = ${percStr} \\)`;
            if (isQuizMode) {
              answer = numericAnswer(p, { unit: "%", unitOptional: true });
            }
            break;
          }
          case "perc_to_dec": {
            let p = (Math.floor(Math.random() * 400) + 1) / 2;
            let decStr = formatUtils.formatNumber(p / 100, { maxDecimals: 4 });
            taskHelp = fractionHelp(
              p === 35 ? "45\\,\\% = 0{,}45" : "35\\,\\% = 0{,}35",
            );
            let percStr = formatUtils.toDecimalComma(p) + "\\,\\%";

            textDisplay = `als Dezimalbruch: \\( \\quad ${percStr} = \\)`;
            s = `\\( ${percStr} = ${decStr} \\)`;
            if (isQuizMode) {
              answer = numericAnswer(p / 100);
            }
            break;
          }
        }
        break;
      }

      case "brueche_umwandlungstabelle": {
        // Hilfsfunktionen für diesen Case
        const getGcd = mathUtils.getGcd;

        // Ermittelt den passenden Zehnerpotenz-Nenner (10 oder 100)
        const getP10 = (n) => (10 % n === 0 ? 10 : 100);

        // Erlaubte Nenner (garantieren saubere Zehnerpotenzen ohne Periode)
        const allowedDenoms = [2, 4, 5, 20, 25, 50];

        const rowLabels = [
          "gekürzter gem. Bruch",
          "Zehnerbruch",
          "Dezimalbruch",
          "Prozent",
          "gemischte Schreibweise",
        ];
        const givenRows = fisherYatesShuffle(
          rowLabels.map((_, index) => index),
        );
        // Ein echter Bruch und zwei unechte Brüche aus verschiedenen Zahlenbereichen.
        // Beim echten Bruch muss der Startwert oberhalb der letzten Zeile stehen.
        const properGivenRow = givenRows.find(
          (row) => row < rowLabels.length - 1,
        );
        const [firstMixedGivenRow, secondMixedGivenRow] = givenRows.filter(
          (row) => row !== properGivenRow,
        );
        let properDenom = pick(allowedDenoms);
        if (properDenom === 2 && chance(0.75)) {
          properDenom = pick(allowedDenoms.slice(1));
        }
        const [firstDenom, secondDenom] = fisherYatesShuffle(
          allowedDenoms.filter((n) => n !== properDenom),
        );
        const columns = fisherYatesShuffle([
          { whole: 0, givenRow: properGivenRow, n: properDenom },
          { whole: 1, givenRow: firstMixedGivenRow, n: firstDenom },
          { whole: 2, givenRow: secondMixedGivenRow, n: secondDenom },
        ]).map(({ whole, givenRow, n }) => {
          const rest = randIntWhere(1, n - 1, (z) => getGcd(z, n) === 1);
          const z = whole * n + rest;
          const p10 = getP10(n);
          const { decimal, percent } = calculate("convert", { n: z, d: n });
          return {
            decimal,
            givenRow,
            values: [
              formatUtils.formatFraction(z, n),
              formatUtils.formatFraction(z * (p10 / n), p10),
              formatUtils.formatNumber(decimal, { maxDecimals: 2 }),
              `${percent}\\,\\%`,
              whole ? `${whole}${formatUtils.formatFraction(rest, n)}` : null,
            ],
          };
        });
        const values = columns
          .map(({ decimal }) => decimal)
          .sort((a, b) => a - b);
        recordQuality(values, values.join("|"), type);

        const buildTable = (solution) => {
          const rows = rowLabels.map((label, row) => {
            const needsFractionSpace = row === 0 || row === 1 || row === 4;
            const emptyCell = needsFractionSpace
              ? "\\(\\vphantom{\\dfrac{1}{2}}\\)"
              : "";
            const cells = columns.map(({ givenRow, values }) => {
              const isGiven = givenRow === row;
              const value = values[row];
              const content =
                value === null
                  ? "<b>–</b>"
                  : `\\( ${highlight(value, !isGiven)} \\)`;
              return `<td>${solution || isGiven ? content : emptyCell}</td>`;
            });
            return `<tr><th scope="row" style="width:42%;min-width:0;max-width:none">${label}</th>${cells.join("")}</tr>`;
          });
          return renderAdaptiveTaskTable(rows.join(""), solution);
        };

        textDisplay = `Wandle in die fehlenden Darstellungen um. ${buildTable(false)}`;
        s = buildTable(true);
        break;
      }

      case "anteile": {
        let einheit = pick(EINHEITEN_ALLTAG);
        let rd = Math.random();

        // 1. Definition "schöner" Brüche (Zähler z, Nenner n)
        const fractions = [
          { z: 2, n: 3 },
          { z: 3, n: 4 },
          { z: 2, n: 5 },
          { z: 3, n: 5 },
          { z: 4, n: 5 },
          { z: 5, n: 6 },
          { z: 3, n: 8 },
          { z: 3, n: 10 },
          { z: 7, n: 10 },
          { z: 9, n: 10 },
        ];

        // Wähle einen zufälligen Bruch aus dem Pool
        const { z, n } = isCalculatorMode
          ? pick(calculatorFractions)
          : pick(fractions);

        // Multiplikator-Bereiche je Modus und Typ
        let mult1, mult2, mult3;
        if (isCalculatorMode) {
          mult1 = randInt(13, 150);
          mult2 = randInt(13, 150);
          mult3 = randInt(13, 150);
        } else if (isQuizMode) {
          mult1 = rnd(2, 9);
          mult2 = rnd(2, 9);
          mult3 = rnd(2, 9);
        } else {
          mult1 = rnd(3, 13);
          mult2 = rnd(3, 13);
          mult3 = rnd(2, 10);
        }

        let scale = Math.random() > 0.5 ? 10 : 1;

        if (rd > 0.6) {
          // TYP 1: Anteil berechnen (Bruch von Ganzem)
          const G = isCalculatorMode
            ? n * mult1 + randInt(0, n - 1)
            : n * mult1 * scale; // Das Ganze (Grundwert)
          const { part: W } = calculate("quantity", { n: z, d: n, whole: G });
          const fraction = formatUtils.formatFraction(z, n, {
            inline: !isQuizMode,
          });
          textDisplay = `\\( ${fraction} \\) von ${printNumber(G)} ${einheit} sind ${blank(3)}`;
          s = `\\( ${printNumber(G)} : ${n} \\cdot ${z} ${formatTaskResult(W, true)} \\) ${einheit}`;
          recordQuality([G, W], W, "anteil", [z / n]);
          if (isQuizMode) {
            answer = numericAnswer(W, { unit: einheit });
          }
        } else if (rd > 0.25) {
          // TYP 2: Ganzes berechnen (Bruch sind Anteil von...)
          const W = isCalculatorMode
            ? z * mult2 + randInt(0, z - 1)
            : z * mult2 * scale; // Der Anteil
          const { whole: G } = calculate("quantity", { n: z, d: n, part: W });
          if (chance(0.5)) {
            textDisplay = `\\( ${formatUtils.formatFraction(z, n, { inline: true })} \\)  sind ${printNumber(W)} ${einheit} von ${blank(3)}`;
          } else {
            textDisplay = `${printNumber(W)} ${einheit} sind \\( ${formatUtils.formatFraction(z, n, { inline: true })} \\) von ${blank(3)}`;
          }
          s = `\\( ${printNumber(W)} : ${z} \\cdot ${n} ${formatTaskResult(G, true)} \\) ${einheit}`;
          recordQuality([G, W], G, "ganzes", [z / n]);
          if (isQuizMode) {
            answer = numericAnswer(G, { unit: einheit });
          }
        } else {
          // TYP 3: Bruch berechnen (Anteil von Ganzem sind...)
          // Wir nehmen den generierten Bruch und erzeugen dazu passende glatte Werte.
          let W = z * mult3;
          let G = n * mult3;
          textDisplay = `${printNumber(W)} ${einheit} von ${printNumber(G)}  ${einheit} sind ${blank(3)} (als gekürzter Bruch)`;
          s = `${printNumber(W)}  ${einheit} von  ${printNumber(G)}  ${einheit} sind  \\(${formatUtils.formatFraction(printNumber(W), printNumber(G))} \\underset{${mult3}}{=} \\mathbf{${formatUtils.formatFraction(z, n)}}\\)`;
          recordQuality([G, W], z / n, "bruch", [z / n]);
          if (isQuizMode) {
            answer = fractionAnswer(z, n, true);
          }
        }
        break;
      }
      case "bruchterme_berechnen": {
        taskHelp = fractionHelp(
          "0{,}5 + \\frac34 \\cdot 2 = 0{,}5 + 1{,}5 = 2",
          "Einheitliche Schreibweise. Klammer vor Punkt vor Strich.",
        );
        // Positive Dezimalzahlen als Text mit Punkt.
        const dezimalbrueche = [
          "0.1",
          "0.2",
          "0.25",
          "0.3",
          "0.4",
          "0.5",
          "0.75",
          "0.8",
          "1.2",
          "1.25",
          "1.5",
          "1.75",
          "2.5",
        ];
        // [Zähler, Nenner] mit höchstens drei Dezimalstellen nach der Umwandlung.
        const gemeineBrueche = [
          [1, 2],
          [1, 4],
          [3, 4],
          [1, 5],
          [2, 5],
          [3, 5],
          [4, 5],
          [3, 2],
          [5, 4],
          [4, 5],
          [1, 10],
          [3, 10],
        ];

        const { reduceFraction } = mathUtils;
        const { formatFraction } = formatUtils;
        const asDecimal = ({ num, den }) => printNumber(num / den);
        const isShortDecimal = ({ den }) => 1000 % den === 0;
        const decimals = dezimalbrueche.map((value) => {
          const [whole, digits] = value.split(".");
          const den = 10 ** digits.length;
          return {
            ...reduceFraction(Number(whole + digits), den),
            text: printNumber(value),
          };
        });
        const fractions = gemeineBrueche
          .map(([num, den]) => ({
            ...reduceFraction(num, den),
            text: formatFraction(num, den),
          }))
          .filter(isShortDecimal);
        const pool = [...decimals, ...fractions];
        const combine = (operation) => (a, b) =>
          calculate(operation, { n: a.num, d: a.den, m: b.num, e: b.den })
            .reduced;
        const addSubtract = { "+": combine("add"), "-": combine("subtract") };
        const multiply = combine("multiply");
        const variants = [
          ([a, b, c], strich) => {
            const right = multiply(b, c);
            return {
              render: (fmt) => `${fmt(a)} ${strich} ${fmt(b)} \\cdot ${fmt(c)}`,
              step: `${asDecimal(a)} ${strich} ${asDecimal(right)}`,
              intermediate: right,
              result: addSubtract[strich](a, right),
            };
          },
          ([a, b, c], strich) => {
            const inner = addSubtract[strich](b, c);
            const innerDecimal = asDecimal(inner);
            const factor =
              inner.num < 0 ? `\\left(${innerDecimal}\\right)` : innerDecimal;
            return {
              render: (fmt) =>
                `${fmt(a)} \\cdot \\left(${fmt(b)} ${strich} ${fmt(c)}\\right)`,
              step: `${asDecimal(a)} \\cdot ${factor}`,
              intermediate: inner,
              result: multiply(a, inner),
            };
          },
        ];

        let term;
        for (let attempt = 0; attempt < 100; attempt++) {
          const operands = [pick(decimals), pick(fractions), pick(pool)];
          const candidate = pick(variants)(
            fisherYatesShuffle(operands),
            pick(["+", "-"]),
          );
          const values = [candidate.intermediate, candidate.result];
          if (
            values.every(
              (value) =>
                isShortDecimal(value) &&
                Math.abs(value.num / value.den) <= 12 &&
                (grade >= 7 || value.num > 0),
            )
          ) {
            term = candidate;
            break;
          }
        }
        if (!term) {
          // Ein Faktor in Zehnteln hält das Produkt mit den Standardwerten kurz.
          const tenths = decimals.filter(({ den }) => 10 % den === 0);
          const factor = pick(tenths.length ? tenths : decimals);
          term = variants[0]([pick(fractions), factor, pick(pool)], "+");
        }

        const expression = term.render((value) => value.text);
        textDisplay = `\\( ${expression} = \\)`;
        s = `\\[ \\begin{aligned}
          &${expression} = ${term.render(asDecimal)} \\\\
          &{}= ${term.step} = ${asDecimal(term.result)}
        \\end{aligned} \\]`;
        if (isQuizMode)
          answer = fractionAnswer(term.result.num, term.result.den);
        break;
      }
      default:
        throw new Error("Unbekannte Bruchaufgabe: " + type);
    }
    const result = finish({ textDisplay, textPrint, s, answer, taskHelp });
    if (graphic) result.solution = graphic + result.solution;
    return result;
  }

  MTGBruchlabor.createTask = createFractionTask;
})();
