// ==========================================================
// AUFGABEN-GENERATOR
// ==========================================================
// Gemeinsam genutzte Bausteine stehen in utils.js:
//   randInt, rnd, trueDec, pick, chance, randDistinct, fisherYatesShuffle,
//   mathUtils, formatUtils, htmlUtils (blank/space/karo/Lösungstabelle),
//   answerUtils (Quiz-Antworten), writtenCalc (schriftliche Verfahren), svgUtils.

const { wrapNegative, printNumber, formatTenths } = formatUtils;
const { blank, space, karo } = htmlUtils;

function renderAdaptiveTaskTable(rows, solution) {
  const topSpacing = solution ? "" : ' style="margin-top:0.2cm"';
  return `<div class="op-table-wrap op-table-wrap--adaptive"${topSpacing}><table class="op-table${solution ? " op-table--solution" : ""}" style="min-width:0"><tbody>${rows}</tbody></table></div>`;
}

const {
  number: numericAnswer,
  fraction: fractionAnswer,
  list: listAnswer,
  expression: expressionAnswer,
  probability: probabilityAnswer,
} = answerUtils;

/* TODO / Roadmap
 - Grafik-Modus
 - Bild für IWS einbinden
 - Funktionen einbauen
 - Berechnungen an Körpern etc. auf einer Website (excel sheet ersetzen)
 - Aufgaben mit Hilfsmitteln einbauen (z. B. Berechnungen an Flächen und Körpern, Funktionen)
 - Funktionen (Fktswert, Arguemnt, Punktprobe, fehlende Koordninaten berechnen, Wertetaeblle, Graoh zeichnen, Nullstellen usw.)
 - Verschiedenes mit Bildern zum Einbinden (z. B. Geometrie, Funktionen, Statistik)
 - Zahl zwischen Brüchen
 - Bruch zwischen zwei Brüchen
*/

function unitTableHelp(group) {
  const title = group.type === "Fläche" ? "Flächeninhalt" : group.type;
  const rows = [];
  const addRow = (from, factor, to) => {
    rows.push(`1\\,\\text{${from}} & = & ${factor}\\,\\text{${to}}`);
  };
  if (group.type === "Zeit") addRow("d", 24, "h");
  for (let i = group.units.length - 1; i > 0; i--) {
    addRow(group.units[i], group.factors[i - 1], group.units[i - 1]);
  }
  if (group.type === "Volumen") {
    addRow("l", 1000, "ml");
    addRow("l", 1, "dm³");
    addRow("ml", 1, "cm³");
  }
  return {
    text: `${title}\n\\(\\begin{array}{lcl}\\hline ${rows.join(" \\\\ ")} \\\\ \\hline\\end{array}\\)`,
  };
}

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
  return fractionHelp(example, rule + " Kürze, wenn möglich.");
}

const calculatorFractions = Array.from({ length: 19 }, (_, index) => {
  const n = index + 7;
  return Array.from({ length: n - 2 }, (_, index) => ({
    z: index + 2,
    n,
  })).filter(({ z }) => mathUtils.getGcd(z, n) === 1);
}).flat();

function createTask(type, grade = 5, options = {}) {
  if (type.startsWith("sach_"))
    return window.MTGSachaufgaben.create(type, options);
  const isQuizMode = options?.mode === "quiz";
  const isCalculatorMode = options?.mode === "calculator";
  const formatTaskResult = (value, inFormula = false) => {
    if (!isCalculatorMode) return (inFormula ? "= " : "") + printNumber(value);
    const rounded =
      (Math.sign(value) * Math.round(Math.abs(value) * 100 + 1e-9)) / 100;
    const formatted = formatUtils.formatNumber(rounded, { decimals: 2 });
    const approximate = Math.abs(value - rounded) > 1e-10;
    if (inFormula) return (approximate ? "\\approx " : "= ") + formatted;
    return (approximate ? "≈ " : "") + formatted;
  };
  const highlight = (value, requested = true) =>
    requested && !isQuizMode ? `\\boldsymbol{${value}}` : value;
  // Nur bei Aufgabenpaaren die Rechenart vorgeben und die Lückenwahl je Zelle behalten.
  const column = options?.worksheetColumn;
  const useFirstOperation = column?.isLeft;
  const chooseGap = (probability) =>
    column ? (column.gap ??= chance(probability)) : chance(probability);
  if (typeof grade === "string") {
    const parsed = parseInt(grade.replace(/\D/g, ""), 10);
    grade = Number.isFinite(parsed) ? parsed : 5;
  } else if (!Number.isFinite(grade)) {
    grade = 5;
  }

  const coefficientSeparator = grade <= 7 ? " \\cdot " : "";
  let answer = null;
  let qualityData;
  let punkte;
  const recordQuality = (values, result, variant, features = []) => {
    if (!isQuizMode) qualityData = { values, result, variant, features };
  };
  let taskHelp = null;

  let s = "";
  let textDisplay = "",
    textPrint = "";

  // Freie Schreibfläche mit eigener Höhe auch in Brüchen und Exponenten.
  const gapSpace = (width) => `\\vphantom{\\Large 8}\\hspace{${width}cm}`;
  const line = (width) => `\\underline{${gapSpace(width)}}`;
  const fillGap = (value, render, blank = line(1.6), printBlank = blank) => {
    // Nur direkte Klammern um die Lücke entfernen. Termklammern bleiben erhalten.
    const question = render(blank).replace(`(${blank})`, blank);
    textDisplay = `\\( ${question} \\)`;
    if (printBlank !== blank) textPrint = `\\( ${render(printBlank)} \\)`;
    s = `\\( ${render(highlight(printNumber(value)))} \\)`;
    answer = numericAnswer(value);
  };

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

  let rd;
  switch (type) {
    case "wahr_falsch":
      ({ textDisplay, textPrint, solution: s } = createTrueFalseTask(grade));
      break;
    case "umkehraufgabe": {
      const withSign = (value) => (grade >= 7 && chance(0.5) ? -value : value);
      const [summandA, summandB] = randDistinct(12, 65, 2);
      const [factorA, factorB] = randDistinct(3, 12, 2).map(withSign);
      const sum = summandA + summandB;
      const product = factorA * factorB;
      const base = withSign(randInt(3, 15));
      const magnitude = Math.abs(base);
      const square = base ** 2;
      const additions = [
        `${summandA}+${summandB}=${sum}`,
        `${summandB}+${summandA}=${sum}`,
      ];
      const subtractions = [
        `${sum}-${summandA}=${summandB}`,
        `${sum}-${summandB}=${summandA}`,
      ];
      const difference = summandA - sum;
      const subtractionTask =
        grade >= 7 && chance(0.5)
          ? [
              [`${summandA}-${sum}=${difference}`],
              [
                `${sum}+${wrapNegative(difference)}=${summandA}`,
                `${difference}+${sum}=${summandA}`,
              ],
            ]
          : [subtractions, additions];
      const multiplications = [
        `${factorA}*${wrapNegative(factorB)}=${product}`,
        `${factorB}*${wrapNegative(factorA)}=${product}`,
      ];
      const divisions = [
        `${product}/${wrapNegative(factorA)}=${factorB}`,
        `${product}/${wrapNegative(factorB)}=${factorA}`,
      ];
      const squareEquation = `${wrapNegative(base)}^2=${square}`;
      const root = `sqrt(${square})`;
      const rootEquation = `${root}=${magnitude}`;
      const productExample =
        product === 42
          ? ["4 · 8 = 32", "32 : 8 = 4"]
          : ["6 · 7 = 42", "42 : 7 = 6"];
      const variants = [
        [additions, subtractions, false, "8 + 5 = 13 ↔ 13 − 5 = 8"],
        [...subtractionTask, true, "13 − 5 = 8 ↔ 8 + 5 = 13"],
        [multiplications, divisions, false, productExample.join(" ↔ ")],
        [
          divisions,
          multiplications,
          true,
          productExample.slice().reverse().join(" ↔ "),
        ],
        [
          [rootEquation],
          [`${magnitude}^2=${square}`],
          false,
          square === 64 ? "√36 = 6 ↔ 6² = 36" : "√64 = 8 ↔ 8² = 64",
        ],
      ];
      if (!isQuizMode || options.allowRootAnswers) {
        variants.push([
          [squareEquation],
          [`${root}=${base}`],
          false,
          square === 36 ? "8² = 64 ↔ √64 = 8" : "6² = 36 ↔ √36 = 6",
        ]);
      }
      const [givenVariants, inverses, commutativeInverse, example] =
        pick(variants);
      taskHelp = { text: example };
      const given = pick(givenVariants);
      const givenLatex = formatUtils.formatEquation(given);
      const displayedInverses = commutativeInverse
        ? [inverses[givenVariants.indexOf(given)]]
        : inverses;
      const inverseLatex = displayedInverses
        .map(formatUtils.formatEquation)
        .join(" \\;\\; \\text{oder} \\;\\; ");
      textPrint = `Bilde eine Umkehraufgabe: \\( \\; ${givenLatex} \\;\\leftrightarrow \\)`;
      textDisplay = `Bilde eine Umkehraufgabe: \\[ \\; ${givenLatex} \\]`;
      s = `\\( ${givenLatex} \\; \\leftrightarrow \\; ${inverseLatex} \\)`;
      answer = answerUtils.equation(inverses);
      break;
    }

    case "additionstabellen":
    case "multiplikationstabellen": {
      const isAdd = type === "additionstabellen";
      const isPositiveOnly = grade <= 6;
      const min = isPositiveOnly ? (isAdd ? 20 : 2) : isAdd ? -50 : -13;
      const max = isPositiveOnly ? (isAdd ? 100 : 12) : isAdd ? 50 : 13;
      const allValues = randDistinct(min, max, 2 + htmlUtils.OP_TABLE_COLS);
      const rowHeaders = allValues.slice(0, 2);
      const colHeaders = allValues.slice(2);
      const cellValues = rowHeaders.map((r) =>
        colHeaders.map((c) => (isAdd ? r + c : r * c)),
      );

      const results = cellValues.flat().sort((a, b) => a - b);
      recordQuality(allValues, results.join("|"), isAdd ? "+" : "*", results);
      ({ display: textDisplay, solution: s } = htmlUtils.buildOpTableTask({
        rowHeaders,
        colHeaders,
        cellValues,
        opSymbol: isAdd ? "+" : "×",
      }));
      break;
    }

    case "subtraktionstabellen": {
      let rowHeaders;
      let colHeaders;
      if (grade <= 6) {
        const maxSubtrahend = randInt(20, 50);
        const firstRow = maxSubtrahend + randInt(10, 30);
        const secondRow = firstRow + randInt(10, 20);
        rowHeaders = [firstRow, secondRow];
        colHeaders = randDistinct(0, maxSubtrahend, htmlUtils.OP_TABLE_COLS);
      } else {
        const allValues = randDistinct(-50, 50, 2 + htmlUtils.OP_TABLE_COLS);
        rowHeaders = allValues.slice(0, 2);
        colHeaders = allValues.slice(2);
      }
      const cellValues = rowHeaders.map((r) => colHeaders.map((c) => r - c));

      const results = cellValues.flat().sort((a, b) => a - b);
      recordQuality(
        [...rowHeaders, ...colHeaders],
        results.join("|"),
        "-",
        results,
      );
      ({ display: textDisplay, solution: s } = htmlUtils.buildOpTableTask({
        rowHeaders,
        colHeaders,
        cellValues,
        opSymbol: "&#8210",
      }));
      break;
    }

    case "termtabellen": {
      const useNaturalNumbers = grade <= 6;
      const createTermDescriptor = (patternIndex = null) => {
        const patterns = [
          () => {
            const a = useNaturalNumbers ? randInt(2, 6) : rnd(-6, 6);
            const b = useNaturalNumbers ? randInt(3, 20) : rnd(-20, 20);
            const expr = formatUtils.appendSignedTerm(
              formatUtils.formatCoefficient(a, "x", {
                separator: coefficientSeparator,
                showOne: true,
              }),
              b,
            );
            return {
              expr,
              evalFn: (x) => a * x + b,
              substitute: (x) => formatUtils.appendSignedTerm(a * x, b),
            };
          },
          () => {
            const a = useNaturalNumbers ? randInt(2, 6) : rnd(-6, 6);
            const b = useNaturalNumbers ? randInt(3, 20) : rnd(-20, 20);
            const expr = formatUtils.appendSignedTerm(
              formatUtils.formatCoefficient(a, "x^2", {
                separator: coefficientSeparator,
                showOne: true,
              }),
              b,
            );
            return {
              expr,
              evalFn: (x) => a * x * x + b,
              substitute: (x) => formatUtils.appendSignedTerm(a * x * x, b),
            };
          },
          () => {
            const a = useNaturalNumbers ? randInt(2, 6) : rnd(-6, 6);
            const b = useNaturalNumbers ? randInt(3, 20) : rnd(-20, 20);
            const expr = formatUtils.appendSignedTerm(
              formatUtils.formatCoefficient(a, "x", {
                separator: coefficientSeparator,
                showOne: true,
              }),
              b,
              (abs) =>
                formatUtils.formatCoefficient(abs, "x^2", {
                  separator: coefficientSeparator,
                  showOne: true,
                }),
            );
            return {
              expr,
              evalFn: (x) => a * x + (b >= 0 ? 1 : -1) * Math.abs(b) * x * x,
              substitute: (x) =>
                b >= 0
                  ? `${a * x} + ${Math.abs(b) * x * x}`
                  : `${a * x} - ${Math.abs(b) * x * x}`,
            };
          },
        ];

        if (patternIndex === null) {
          patternIndex = randInt(0, patterns.length - 1);
        }

        return patterns[patternIndex]();
      };

      const term1 = createTermDescriptor(0);
      const term2 = createTermDescriptor(randInt(1, 2));

      // Natürliche Zahlen: zwei verschiedene Werte; sonst ein positiver und ein negativer Wert.
      const xValues = useNaturalNumbers
        ? randDistinct(2, 5, 2)
        : [rnd(2, 5), rnd(-5, -2)];
      const rawResults = [
        [term1.evalFn(xValues[0]), term2.evalFn(xValues[0])],
        [term1.evalFn(xValues[1]), term2.evalFn(xValues[1])],
      ];

      const resultTable = rawResults.map((row) =>
        row.map((val) =>
          Number.isInteger(val) ? val : Number(val.toFixed(2)),
        ),
      );

      textDisplay = `
				<div class="op-table-wrap">
					<table class="op-table op-table--terms">
						<tr>
							<th class="op-corner">\\( x \\)</th>
							<th>\\( ${term1.expr} \\)</th>
							<th>\\( ${term2.expr} \\)</th>
						</tr>
						<tr>
							<th>${xValues[0]}</th>
							<td> </td>
							<td> </td>
						</tr>
						<tr>
							<th>${xValues[1]}</th>
							<td> </td>
							<td> </td>
						</tr>
					</table>
				</div>
			`;

      s = `
				<div class="op-table-wrap">
					<table class="op-table op-table--solution op-table--terms">
						<tr>
							<th class="op-corner">\\( x \\)</th>
							<th>\\( ${term1.expr} \\)</th>
							<th>\\( ${term2.expr} \\)</th>
						</tr>
						<tr>
							<th>${xValues[0]}</th>
							<td>\\( ${term1.substitute(xValues[0])} = ${highlight(resultTable[0][0])} \\)</td>
							<td>\\( ${term2.substitute(xValues[0])} = ${highlight(resultTable[0][1])} \\)</td>
						</tr>
						<tr>
							<th>${xValues[1]}</th>
							<td>\\( ${term1.substitute(xValues[1])} = ${highlight(resultTable[1][0])} \\)</td>
							<td>\\( ${term2.substitute(xValues[1])} = ${highlight(resultTable[1][1])} \\)</td>
						</tr>
					</table>
				</div>
			`;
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
      if (column ? useFirstOperation && rdLocal > 0.5 : rdLocal > 0.7) {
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
        const a = allowNegativeDecimals ? trueDec(-1.5, 1.5) : trueDec(0, 1.5);
        const b = allowNegativeDecimals ? trueDec(-1.5, 1.5) : trueDec(0, 1.5);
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
    case "natuerliche_zahlen_addieren_subtrahieren": {
      const isAddition = useFirstOperation ?? chance(0.5);
      const isGapTask = chooseGap(0.3);
      if (isGapTask) {
        if (isAddition) {
          const v1 = randInt(20, 300);
          const v2 = randInt(20, 300);
          const sum = v1 + v2;
          textDisplay = `\\[ ${v1} + \\underline{\\hspace{${2}cm}} = ${sum} \\]`;
          s = `\\[ ${v1} + ${highlight(v2)} = ${sum} \\]`;
          answer = numericAnswer(v2);
        } else {
          const v1 = randInt(70, 300);
          const v2 = randInt(20, v1);
          const diff = v1 - v2;
          textDisplay = `\\[ ${v1} - \\underline{\\hspace{${2}cm}} = ${diff} \\]`;
          s = `\\[ ${v1} - ${highlight(v2)} = ${diff} \\]`;
          answer = numericAnswer(v2);
        }
      } else {
        if (isAddition) {
          if (chance(0.5)) {
            // Übertrag-Aufgabe: erstes bis 5-stellig, zweites 2-stellig, Übertrag über mehrere Stellen.
            // Summe = 10^k + Überhang (Überhang < v2 garantiert den Übertrag; v2 = 1 ergibt genau 10^k).
            let v1, v2;
            do {
              v2 = randInt(1, 99);
              v1 =
                Math.pow(10, randInt(2, 5)) -
                v2 +
                randInt(0, Math.min(20, v2 - 1));
            } while (v1 < 20);
            const sum = v1 + v2;
            textDisplay = `\\[ ${v1} + ${v2} = \\]`;
            s = `\\[ ${v1} + ${v2} = ${highlight(sum)} \\]`;
            answer = numericAnswer(sum);
          } else {
            const v1 = randInt(20, 300);
            const v2 = randInt(20, 300);
            const sum = v1 + v2;
            textDisplay = `\\[ ${v1} + ${v2} = \\]`;
            s = `\\[ ${v1} + ${v2} = ${highlight(sum)} \\]`;
            answer = numericAnswer(sum);
          }
        } else {
          if (chance(0.5)) {
            // Große Zahl minus kleine (z. B. 1001 - 3): erstes bis 5-stellig, zweites höchstens 2-stellig
            const v2 = randInt(1, 99);
            const v1 = Math.pow(10, randInt(2, 5)) + v2 - randInt(1, 20);
            const diff = v1 - v2;
            textDisplay = `\\[ ${v1} - ${v2} = \\]`;
            s = `\\[ ${v1} - ${v2} = ${highlight(diff)} \\]`;
            answer = numericAnswer(diff);
          } else {
            const v1 = randInt(70, 300);
            const v2 = randInt(20, v1);
            const diff = v1 - v2;
            textDisplay = `\\[ ${v1} - ${v2} = \\]`;
            s = `\\[ ${v1} - ${v2} = ${highlight(diff)} \\]`;
            answer = numericAnswer(diff);
          }
        }
      }
      break;
    }
    case "ganze_zahlen_addieren_subtrahieren": {
      const isGapTask = chooseGap(0.3);
      const isAddition = options.variant
        ? options.variant === "add"
        : (useFirstOperation ?? Math.random() > 0.5);
      if (isAddition) {
        let first, second;
        do {
          first = rnd(-20, 20);
          second = rnd(-20, 20);
        } while (!(first < 0 || second < 0 || first + second < 0));
        const sum = first + second;
        const solution =
          second < 0
            ? `\\[ ${first} + ${highlight(wrapNegative(second), isGapTask)} = ${first} - ${Math.abs(second)} = ${highlight(sum, !isGapTask)} \\]`
            : `\\[ ${first} + ${highlight(wrapNegative(second), isGapTask)} = ${highlight(sum, !isGapTask)} \\]`;
        if (isGapTask) {
          textDisplay = `\\[ ${first} + \\underline{\\hspace{2cm}} = ${sum} \\]`;
          answer = numericAnswer(second);
        } else {
          textDisplay = `\\[ ${first} + ${wrapNegative(second)} = \\]`;
          answer = numericAnswer(sum);
        }
        if (isQuizMode) {
          taskHelp = svgUtils.createNumberLineHelp(
            first,
            second,
            "+",
            !isGapTask,
            sum,
          );
        }
        s = solution;
      } else {
        let first, second;
        do {
          first = rnd(-20, 20);
          second = rnd(-20, 20);
        } while (!(first < 0 || second < 0 || first - second < 0));
        const diff = first - second;
        const solution =
          second < 0
            ? `\\[ ${first} - ${highlight(wrapNegative(second), isGapTask)} = ${first} + ${Math.abs(second)} = ${highlight(diff, !isGapTask)} \\]`
            : `\\[ ${first} - ${highlight(wrapNegative(second), isGapTask)} = ${highlight(diff, !isGapTask)} \\]`;
        if (isGapTask) {
          textDisplay = `\\[ ${first} - \\underline{\\hspace{2cm}} = ${diff} \\]`;
          answer = numericAnswer(second);
        } else {
          textDisplay = `\\[ ${first} - ${wrapNegative(second)} = \\]`;
          answer = numericAnswer(diff);
        }
        if (isQuizMode) {
          taskHelp = svgUtils.createNumberLineHelp(
            first,
            second,
            "-",
            !isGapTask,
            diff,
          );
        }
        s = solution;
      }
      break;
    }
    case "natuerliche_zahlen_multiplizieren_dividieren": {
      const isGapTask = chooseGap(0.3);
      if (useFirstOperation ?? chance(0.6)) {
        if (chance(0.3)) {
          const factorCount = chance(0.5) ? 3 : 4;
          let factors;
          let product;
          do {
            factors = Array.from({ length: factorCount }, () =>
              chance(0.05) ? 0 : randInt(0, 10),
            );
            product = factors.reduce((result, factor) => result * factor, 1);
          } while (product > 400);
          const factorText = factors.join(" \\cdot ");
          textDisplay = `\\[ ${factorText} = \\]`;
          s = `\\[ ${factorText} = ${highlight(product)} \\]`;
          answer = numericAnswer(product);
        } else {
          const v1 = rnd(2, 10);
          const v2 = rnd(2, 9);
          const product = v1 * v2;
          if (isGapTask) {
            textDisplay = `\\[ ${v1} \\cdot \\underline{\\hspace{1.5cm}} = ${product} \\]`;
            answer = numericAnswer(v2);
          } else {
            textDisplay = `\\[ ${v1} \\cdot ${v2} = \\]`;
            answer = numericAnswer(product);
          }
          s = `\\[ ${v1} \\cdot ${highlight(v2, isGapTask)} = ${highlight(product, !isGapTask)} \\]`;
        }
      } else {
        const divisor = chance(0.5) ? randInt(1, 13) : randInt(2, 9);
        const quotient = divisor >= 11 ? rnd(2, 5) : rnd(2, 12);
        const dividend = divisor * quotient;
        if (isGapTask) {
          textDisplay = `\\[ ${dividend} : \\underline{\\hspace{1.5cm}} = ${quotient} \\]`;
          answer = numericAnswer(divisor);
        } else {
          textDisplay = `\\[ ${dividend} : ${divisor} = \\]`;
          answer = numericAnswer(quotient);
        }
        s = `\\[ ${dividend} : ${highlight(divisor, isGapTask)} = ${highlight(quotient, !isGapTask)} \\]`;
      }
      break;
    }
    case "einmaleins_2":
    case "einmaleins_3":
    case "einmaleins_4":
    case "einmaleins_5":
    case "einmaleins_6":
    case "einmaleins_7":
    case "einmaleins_8":
    case "einmaleins_9":
    case "einmaleins_10":
    case "geteilt_durch_2":
    case "geteilt_durch_3":
    case "geteilt_durch_4":
    case "geteilt_durch_5":
    case "geteilt_durch_6":
    case "geteilt_durch_7":
    case "geteilt_durch_8":
    case "geteilt_durch_9":
    case "geteilt_durch_10":
    case "addition_bis_10":
    case "addition_bis_20":
    case "addition_bis_50":
    case "addition_bis_100":
    case "addition_bis_1000":
    case "subtraktion_bis_10":
    case "subtraktion_bis_20":
    case "subtraktion_bis_50":
    case "subtraktion_bis_100":
    case "subtraktion_bis_1000":
    case "kleines_1x1_multiplikation":
    case "kleines_1x1_division":
    case "kleines_1x1_komplett":
    case "addition_subtraktion_bis_20":
    case "addition_subtraktion_bis_100":
    case "addition_subtraktion_bis_1000": {
      let expr, solution;
      if (type.startsWith("einmaleins_")) {
        const row = Number(type.slice("einmaleins_".length));
        const otherFactor = chance(0.5) ? randInt(2, 9) : randInt(1, 10);
        const factorsReversed = chance(0.5);
        const firstFactor = factorsReversed ? otherFactor : row;
        const secondFactor = factorsReversed ? row : otherFactor;
        const product = firstFactor * secondFactor;
        expr = `\\[ ${firstFactor} \\cdot ${secondFactor} = \\]`;
        solution = `\\[ ${firstFactor} \\cdot ${secondFactor} = ${product} \\]`;
        answer = numericAnswer(product);
      } else if (type.startsWith("geteilt_durch_")) {
        const divisor = Number(type.slice("geteilt_durch_".length));
        const quotient = chance(0.5) ? randInt(2, 9) : randInt(1, 10);
        const dividend = divisor * quotient;
        expr = `\\[ ${dividend} : ${divisor} = \\]`;
        solution = `\\[ ${dividend} : ${divisor} = ${quotient} \\]`;
        answer = numericAnswer(quotient);
      } else if (type.startsWith("addition_bis_")) {
        const limit = Number(type.slice("addition_bis_".length));
        const firstAddend = randInt(0, limit);
        const secondAddend = randInt(0, limit - firstAddend);
        const sum = firstAddend + secondAddend;
        expr = `\\[ ${firstAddend} + ${secondAddend} = \\]`;
        solution = `\\[ ${firstAddend} + ${secondAddend} = ${sum} \\]`;
        answer = numericAnswer(sum);
      } else if (type.startsWith("subtraktion_bis_")) {
        const limit = Number(type.slice("subtraktion_bis_".length));
        const minuend = randInt(0, limit);
        const subtrahend = randInt(0, minuend);
        const difference = minuend - subtrahend;
        expr = `\\[ ${minuend} - ${subtrahend} = \\]`;
        solution = `\\[ ${minuend} - ${subtrahend} = ${difference} \\]`;
        answer = numericAnswer(difference);
      } else if (type.startsWith("kleines_1x1_")) {
        const isMultiplication =
          type === "kleines_1x1_multiplikation" ||
          (type === "kleines_1x1_komplett" &&
            (useFirstOperation ?? chance(0.5)));
        const firstFactor = randInt(1, 10);
        const secondFactor = randInt(1, 10);
        const product = firstFactor * secondFactor;
        if (isMultiplication) {
          expr = `\\[ ${firstFactor} \\cdot ${secondFactor} = \\]`;
          solution = `\\[ ${firstFactor} \\cdot ${secondFactor} = ${product} \\]`;
          answer = numericAnswer(product);
        } else {
          expr = `\\[ ${product} : ${secondFactor} = \\]`;
          solution = `\\[ ${product} : ${secondFactor} = ${firstFactor} \\]`;
          answer = numericAnswer(firstFactor);
        }
      } else {
        const limit = Number(type.slice("addition_subtraktion_bis_".length));
        const isAddition = useFirstOperation ?? chance(0.5);
        const firstNumber = randInt(0, limit);
        const secondNumber = isAddition
          ? randInt(0, limit - firstNumber)
          : randInt(0, firstNumber);
        const result = isAddition
          ? firstNumber + secondNumber
          : firstNumber - secondNumber;
        const operator = isAddition ? "+" : "-";
        expr = `\\[ ${firstNumber} ${operator} ${secondNumber} = \\]`;
        solution = `\\[ ${firstNumber} ${operator} ${secondNumber} = ${result} \\]`;
        answer = numericAnswer(result);
      }
      textDisplay = expr;
      s = solution;
      break;
    }
    case "ganze_zahlen_multiplizieren_dividieren": {
      taskHelp = {
        text: "Gleiche Vorzeichen ergeben Plus, verschiedene Vorzeichen ergeben Minus.",
      };
      // Negative Zahlen (und negative Ergebnisse) erst ab Klasse 7.
      const allowNegative = grade >= 7;

      // Zufallsfaktor wie rnd(), für Klasse <= 6 aber nur positiv (2..max).
      const randFactor = (max) =>
        allowNegative ? rnd(-max, max) : randInt(2, max);

      // Quotient: rnd(-9,9) bzw. für Klasse <= 6 nur positiv (2..9).
      const randQuotient = () => (allowNegative ? rnd(-9, 9) : randInt(2, 9));

      // Divisor: Betrag 2..12, Vorzeichen nur ab Klasse 7 zufällig negativ.
      const randDivisor = () => {
        const d = randInt(2, 12);
        return allowNegative && chance(0.5) ? -d : d;
      };

      // Produkt aus 3-4 Faktoren (nur Standard-Modus) – zuvor doppelt implementiert.
      const buildFactorProduct = () => {
        const factorCount = chance(0.5) ? 3 : 4;
        let factors;
        let product;
        do {
          factors = Array.from({ length: factorCount }, () => {
            const factor = chance(0.05) ? 0 : randInt(0, 10);
            return allowNegative && chance(0.5) ? -factor : factor;
          });
          product = factors.reduce((acc, f) => acc * f, 1);
        } while (
          product < -400 ||
          product > 400 ||
          (allowNegative && !factors.some((f) => f < 0))
        );
        return { factors, product };
      };

      let expr;
      let solution;

      if (useFirstOperation ?? Math.random() > 0.5) {
        // Multiplikation
        if (!isQuizMode && chance(0.3)) {
          const { factors, product } = buildFactorProduct();
          const factorText = formatUtils.formatProduct(...factors);
          expr = `\\[ ${factorText} = \\]`;
          solution = `\\[ ${factorText} = ${highlight(product)} \\]`;
        } else {
          let v1;
          let v2;
          do {
            v1 = randFactor(15);
            v2 = randFactor(9);
          } while (allowNegative && !(v1 < 0 || v2 < 0));
          const product = v1 * v2;
          const isGapTask = chooseGap(0.5);
          if (isGapTask) {
            expr = `\\[ ${v1} \\cdot \\underline{\\hspace{1.5cm}} = ${product} \\]`;
            if (isQuizMode) {
              answer = numericAnswer(v2);
            }
          } else {
            expr = `\\[ ${v1} \\cdot ${wrapNegative(v2)} = \\]`;
            if (isQuizMode) {
              answer = numericAnswer(product);
            }
          }
          solution = `\\[ ${v1} \\cdot ${highlight(wrapNegative(v2), isGapTask)} = ${highlight(product, !isGapTask)} \\]`;
        }
      } else {
        // Division
        let res;
        let v2;
        do {
          res = randQuotient();
          v2 = randDivisor();
        } while (allowNegative && !(res < 0 || v2 < 0));
        const v1 = res * v2;
        const isGapTask = chooseGap(0.5);
        if (isGapTask) {
          expr = `\\[ ${v1} : \\underline{\\hspace{1.5cm}} = ${res} \\]`;
          if (isQuizMode) {
            answer = numericAnswer(v2);
          }
        } else {
          expr = `\\[ ${v1} : ${wrapNegative(v2)} = \\]`;
          if (isQuizMode) {
            answer = numericAnswer(res);
          }
        }
        solution = `\\[ ${v1} : ${highlight(wrapNegative(v2), isGapTask)} = ${highlight(res, !isGapTask)} \\]`;
      }

      textDisplay = expr;
      s = solution;
      break;
    }
    case "zehnerpotenzen_multiplizieren_dividieren": {
      // Modusabhängige Parameter (Quiz vs. Standard) – halten die früheren
      // Abweichungen zwischen beiden Zweigen an einer Stelle fest.
      const integerOnly = grade <= 5;
      const multProbability = 0.6; // Wahrscheinlichkeit für Multiplikation
      const minBase = 2; // Untergrenze der Basiszahlen (nur integerOnly)
      const naturalOperandMax = 12; // Obergrenze natürlicher Operand (advanced Mult)

      let expr;
      let solution;
      let resultValue;

      if (integerOnly) {
        const isMult = useFirstOperation ?? chance(multProbability);
        const secondZeros = randInt(1, 2);
        let operandStrRaw;
        let stepStrRaw;

        if (isMult) {
          const firstZeros = randInt(0, 2);
          const firstBase = randInt(minBase, 12);
          const secondBase = randInt(1, 12);
          operandStrRaw = formatUtils.formatScaledInteger(
            firstBase,
            -firstZeros,
          );
          stepStrRaw = formatUtils.formatScaledInteger(
            secondBase,
            -secondZeros,
          );
          resultValue = Number(operandStrRaw) * Number(stepStrRaw);
        } else {
          // Erste Nullanzahl nicht kleiner als die zweite, damit die Division ganzzahlig bleibt.
          const firstZeros = randInt(secondZeros, 2);
          const quotientBase = randInt(minBase, 12);
          const divisorBase = randInt(1, 12);
          operandStrRaw = formatUtils.formatScaledInteger(
            quotientBase * divisorBase,
            -firstZeros,
          );
          stepStrRaw = formatUtils.formatScaledInteger(
            divisorBase,
            -secondZeros,
          );
          resultValue = quotientBase * Math.pow(10, firstZeros - secondZeros);
        }

        const op = isMult ? "\\cdot" : ":";
        const operandFormatted = printNumber(operandStrRaw);
        const stepFormatted = printNumber(stepStrRaw);
        const resultFormatted = printNumber(String(resultValue));
        expr = `\\[ ${operandFormatted} ${op} ${stepFormatted} =\\]`;
        solution = `\\[ ${operandFormatted} ${op} ${stepFormatted} = ${resultFormatted} \\]`;
      } else {
        // Stufenzahl / Zehnerpotenz mit Vorfaktor (1 oder 2), z. B. 0.01, 0.5, 10, 200, 3000
        const coeff = [1, 2][randInt(0, 1)];
        const exponentOptions = [-2, -1, 1, 2, 3];
        const exponent = pick(exponentOptions);
        const stepStrRaw = formatUtils.formatScaledInteger(coeff, -exponent);
        const isMult = useFirstOperation ?? chance(multProbability);
        let operandStrRaw;
        let resultStrRaw;

        if (isMult) {
          // MULTIPLIKATION: operand * step = result
          let mOperand;
          let dOperand;
          if (chance(0.6)) {
            // Dezimalbruch mit 1 oder 2 Nachkommastellen
            dOperand =
              coeff === 1 &&
              (exponent === 1 || exponent === 2) &&
              Math.random() > 0.5
                ? 2
                : 1;
            mOperand = dOperand === 2 ? rnd(11, 250) : rnd(2, 95);
          } else {
            // Natürliche Zahl
            dOperand = 0;
            mOperand = rnd(2, naturalOperandMax);
          }

          operandStrRaw = formatUtils.formatScaledInteger(mOperand, dOperand);
          const rawResult = mOperand * coeff;
          resultStrRaw = formatUtils.formatScaledInteger(
            rawResult,
            dOperand - exponent,
          );
        } else {
          // DIVISION: operand : step = result (glatter Quotient, damit exakt aufgeht)
          let mQuotient;
          let dQuotient;
          if (chance(0.6)) {
            dQuotient = 1;
            mQuotient = rnd(2, 45);
          } else {
            dQuotient = 0;
            mQuotient = rnd(2, 35);
          }

          resultStrRaw = formatUtils.formatScaledInteger(mQuotient, dQuotient);
          operandStrRaw = formatUtils.formatScaledInteger(
            mQuotient * coeff,
            dQuotient - exponent,
          );
        }

        const op = isMult ? "\\cdot" : ":";
        const operandFormatted = printNumber(operandStrRaw);
        const stepFormatted = printNumber(stepStrRaw);
        const resultFormatted = printNumber(resultStrRaw);
        expr = `\\[ ${operandFormatted} ${op} ${stepFormatted} =\\]`;

        // Lösung mit Hilfestellung bei Zehnerpotenzen < 1
        if (coeff === 1 && exponent < 0 && isMult) {
          solution = `\\[ ${operandFormatted} ${op} ${stepFormatted} = ${resultFormatted} \\quad ( : ${Math.pow(10, -exponent)} )\\]`;
        } else if (coeff === 1 && exponent < 0 && !isMult) {
          solution = `\\[ ${operandFormatted} ${op} ${stepFormatted} = ${resultFormatted} \\quad ( \\cdot ${Math.pow(10, -exponent)} )\\]`;
        } else {
          solution = `\\[ ${operandFormatted} ${op} ${stepFormatted} = ${resultFormatted} \\]`;
        }

        resultValue = Number(resultStrRaw);
      }

      textDisplay = expr;
      s = solution;
      answer = numericAnswer(resultValue);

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

      const isAdd = chance(0.5);
      // Bei Subtraktion soll das Ergebnis positiv bleiben.
      if (!isAdd && z1 * n2 <= z2 * n1) {
        [z1, z2] = [z2, z1];
        [n1, n2] = [n2, n1];
      }

      const hn = mathUtils.getLcm(n1, n2); // Hauptnenner
      const f1 = hn / n1,
        f2 = hn / n2;
      const ez1 = z1 * f1,
        ez2 = z2 * f2;
      const op = isAdd ? "+" : "-";
      const finalZ = isAdd ? ez1 + ez2 : ez1 - ez2;
      const example =
        n1 === 3 || n2 === 3
          ? `\\frac34 ${op} \\frac12 = \\frac34 ${op} \\frac{1 \\cdot 2}{2 \\cdot 2} = \\frac{3 ${op} 2}4 = \\frac{${isAdd ? 5 : 1}}4`
          : `\\frac12 ${op} \\frac13 = \\frac{1 \\cdot 3 ${op} 1 \\cdot 2}{2 \\cdot 3} = \\frac{3 ${op} 2}6 = \\frac{${isAdd ? 5 : 1}}6`;
      taskHelp = fractionHelp(
        example,
        "Zuerst auf einen gemeinsamen Nenner erweitern.",
      );
      const reduced = mathUtils.reduceFraction(finalZ, hn);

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

          resultZ = isMult ? Z1 * n : Z1;
          resultN = isMult ? N1 : N1 * n;
        } while (
          getGcd(Z1, N1) > 1 ||
          getGcd(N1, n) > 1 ||
          getGcd(Z1, n) > 1 ||
          getGcd(resultZ, resultN) > 1
        );

        const op = isMult ? "\\cdot" : ":";
        taskHelp = fractionProductHelp(isMult, useNaturalNumberVariant, Z1);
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

          finalZ = isMult ? Z1 * Z2 : Z1 * N2;
          finalN = isMult ? N1 * N2 : N1 * Z2;
        } while (
          new Set([Z1, N1, Z2, N2]).size < 4 ||
          getGcd(Z1, N1) > 1 ||
          getGcd(Z2, N2) > 1 ||
          getGcd(finalZ, finalN) > 1
        );

        const op = isMult ? "\\cdot" : ":";
        taskHelp = fractionProductHelp(isMult, useNaturalNumberVariant, Z1);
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
        const resZ = z1_base * z2_base;
        const resN = n1_base * n2_base;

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
        Z = z_base * k;
        N = n_base * k;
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

      if (chooseGap(0.4)) {
        if (chance(0.5)) fractionGap(Z, N, "=", z_base, n_base);
        else fractionGap(z_base, n_base, "=", Z, N);
        break;
      }

      textDisplay = `Kürze vollständig: \\( \\quad${formatUtils.formatFraction(Z, N)} = \\)`;
      answer = fractionAnswer(z_base, n_base, true);

      // Lösungsweg mit \underset unter dem Gleichheitszeichen
      let solutionSteps = `${formatUtils.formatFraction(Z, N, { inline: true })}`;
      let currentZ = Z;
      let currentN = N;

      pFactors.forEach((p, index) => {
        currentZ /= p;
        currentN /= p;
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
        const denominatorVariety = new Set(candidateFracs.map((f) => f.orig[1]))
          .size;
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
      const sortedAsc = [...fracs].sort((a, b) => a.ext - b.ext);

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
          const convertedValue = z / n;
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
          const percentageValue = z * mult;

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

          let w_simp = Math.floor(z / n);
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

          let w_simp = Math.floor(z / n);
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
      const givenRows = fisherYatesShuffle(rowLabels.map((_, index) => index));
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
        return {
          givenRow,
          values: [
            formatUtils.formatFraction(z, n),
            formatUtils.formatFraction(z * (p10 / n), p10),
            formatUtils.formatNumber(z / n, { maxDecimals: 2 }),
            `${z * (100 / n)}\\,\\%`,
            whole ? `${whole}${formatUtils.formatFraction(rest, n)}` : null,
          ],
        };
      });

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

    case "prozentrechnung": {
      let p;
      let pVal;
      let result;
      let answerUnit;
      let answerValue;
      let percentageConfig;
      switch (options?.mode) {
        case "quiz":
          percentageConfig = {
            percentageOfBase: [
              3, 4, 5, 6, 7, 8, 9, 11, 12, 20, 25, 30, 35, 40, 60, 70, 80, 90,
            ],
            baseFromPercentage: [20, 25, 30, 40, 50, 60, 70, 80, 90],
            percentageFromValues: [2, 3, 5, 10, 20, 25, 50, 75, 80, 90],
            multiplierMin: 2,
            multiplierMax: 10,
          };
          break;
        default:
          percentageConfig = {
            percentageOfBase: [
              3, 4, 5, 6, 7, 8, 9, 11, 12, 20, 25, 30, 35, 40, 60, 70, 80, 90,
            ],
            baseFromPercentage: [20, 25, 30, 40, 50, 60, 70, 80, 90],
            percentageFromValues: [
              2, 3, 5, 10, 15, 20, 25, 40, 50, 75, 80, 90, 95,
            ],
            multiplierMin: 2,
            multiplierMax: 12,
          };
          break;
      }
      const einheit = pick(EINHEITEN_ALLTAG);
      rd = Math.random();

      if (rd > 0.5) {
        pVal = isCalculatorMode ? randInt(50, 5000) : rnd(2, 11) * 100;
        p = isCalculatorMode
          ? randInt(1, 99)
          : percentageConfig.percentageOfBase[
              randInt(0, percentageConfig.percentageOfBase.length - 1)
            ];
        result = (pVal / 100) * p;
        textDisplay = `${p} % von ${printNumber(pVal)} ${einheit} sind ${blank(3)}`;
        if (!isQuizMode) {
          textPrint = `Berechne mit dem Dreisatz: ${p} % von ${printNumber(pVal)} ${einheit} sind . . .<br>${htmlUtils.buildEmptyRatioTable()}`;
        }
        s = htmlUtils.buildSolutionTable([
          [`100 %`, `${printNumber(pVal)} ${einheit}`],
          [`1 %`, `${printNumber(pVal / 100)} ${einheit}`],
          [`${p} %`, `<b>${formatTaskResult(result)} ${einheit}</b>`],
        ]);
        recordQuality([pVal, p, result], result, "wert");
        answerValue = result;
        answerUnit = einheit;
      } else if (rd > 0.25) {
        p = isCalculatorMode
          ? randInt(1, 99)
          : percentageConfig.baseFromPercentage[
              randInt(0, percentageConfig.baseFromPercentage.length - 1)
            ];
        pVal = isCalculatorMode
          ? randInt(50 * p, 5000 * p) / 100
          : rnd(2, 9) * p;
        result = (pVal / p) * 100;
        if (chance(isQuizMode ? 0.5 : 0.4)) {
          textDisplay = `${p} % sind ${printNumber(pVal)} ${einheit} von ${blank(3)}`;
          if (!isQuizMode) {
            textPrint = `Berechne mit dem Dreisatz: ${p} % sind ${printNumber(pVal)} ${einheit} von . . .<br>${htmlUtils.buildEmptyRatioTable()}`;
          }
        } else {
          textDisplay = `${printNumber(pVal)} ${einheit} sind ${p} % von ${blank(3)}`;
          if (!isQuizMode) {
            textPrint = `Berechne mit dem Dreisatz: ${printNumber(pVal)} ${einheit} sind ${p} % von . . .<br>${htmlUtils.buildEmptyRatioTable()}`;
          }
        }
        s = htmlUtils.buildSolutionTable(
          isQuizMode
            ? [
                [`${p} %`, `${printNumber(pVal)} ${einheit}`],
                [`1 %`, `${formatTaskResult(pVal / p)} ${einheit}`],
                [`100 %`, `<b>${formatTaskResult(result)} ${einheit}</b>`],
              ]
            : [
                [`100 %`, `<b>${formatTaskResult(result)} ${einheit}</b>`],
                [`1 %`, `${formatTaskResult(pVal / p)} ${einheit}`],
                [`${p} %`, `${printNumber(pVal)} ${einheit}`],
              ],
        );
        recordQuality([result, p, pVal], result, "grundwert");
        answerValue = result;
        answerUnit = einheit;
      } else {
        p = isCalculatorMode
          ? randInt(1, 99)
          : percentageConfig.percentageFromValues[
              randInt(0, percentageConfig.percentageFromValues.length - 1)
            ];
        const baseValue = isCalculatorMode
          ? randInt(50, 5000)
          : rnd(
              percentageConfig.multiplierMin,
              percentageConfig.multiplierMax,
            ) * 100;
        const percentageValue = (baseValue * p) / 100;
        result = p;

        textDisplay = `${printNumber(percentageValue)} ${einheit} von ${printNumber(baseValue)} ${einheit} sind ${blank(2)} % `;
        if (!isQuizMode) {
          textPrint = `Berechne mit dem Dreisatz: ${printNumber(percentageValue)} ${einheit} von ${printNumber(baseValue)} ${einheit} sind . . . %<br>${htmlUtils.buildEmptyRatioTable()}`;
        }
        s = htmlUtils.buildSolutionTable([
          [`100 %`, `${printNumber(baseValue)} ${einheit}`],
          [`1 %`, `${printNumber(baseValue / 100)} ${einheit}`],
          [
            `<b>${formatTaskResult(result)} %</b>`,
            `${printNumber(percentageValue)} ${einheit}`,
          ],
        ]);
        recordQuality([baseValue, p, percentageValue], p, "satz");
        answerValue = result;
        answerUnit = "%";
      }

      if (isQuizMode) {
        answer = numericAnswer(answerValue, { unit: answerUnit });
      }
      break;
    }
    case "prozentuale_veraenderung": {
      const einheit = pick(EINHEITEN_ALLTAG);
      const pConfig = isCalculatorMode
        ? [randInt(2, 85)]
        : [3, 4, 5, 6, 7, 10, 20, 25, 50];
      const p = pick(pConfig);
      const pVal = isCalculatorMode ? randInt(30, 5000) : rnd(2, 11) * 100;
      const pvType = randInt(0, 5);

      switch (pvType) {
        case 0: {
          const result = pVal + (pVal / 100) * p;
          textDisplay = `${pVal} ${einheit} um ${p} % erhöht sind ${blank(3)}`;
          s = htmlUtils.buildSolutionTable([
            [`100 %`, `${printNumber(pVal)} ${einheit}`],
            [`1 %`, `${printNumber(pVal / 100)} ${einheit}`],
            [
              isQuizMode ? `${100 + p} %` : `100 % + ${p} % = ${100 + p} %`,
              `<b>${formatTaskResult(result)} ${einheit}</b>`,
            ],
          ]);
          recordQuality([pVal, p], result, "erhoehen");
          if (isQuizMode) answer = numericAnswer(result, { unit: einheit });
          break;
        }
        case 1: {
          const result = pVal - (pVal / 100) * p;
          textDisplay = `${pVal} ${einheit} um ${p} % reduziert sind ${blank(3)}`;
          s = htmlUtils.buildSolutionTable([
            [`100 %`, `${printNumber(pVal)} ${einheit}`],
            [`1 %`, `${printNumber(pVal / 100)} ${einheit}`],
            [
              isQuizMode ? `${100 - p} %` : `100 % - ${p} % = ${100 - p} %`,
              `<b>${formatTaskResult(result)} ${einheit}</b>`,
            ],
          ]);
          recordQuality([pVal, p], result, "senken");
          if (isQuizMode) answer = numericAnswer(result, { unit: einheit });
          break;
        }
        case 2: {
          const result = pVal + (pVal / 100) * p;
          textDisplay = `${pVal} ${einheit} auf ${100 + p} % erhöht sind ${blank(3)}`;
          s = htmlUtils.buildSolutionTable([
            [`100 %`, `${printNumber(pVal)} ${einheit}`],
            [`1 %`, `${printNumber(pVal / 100)} ${einheit}`],
            [`${100 + p} %`, `<b>${formatTaskResult(result)} ${einheit}</b>`],
          ]);
          recordQuality([pVal, p], result, "erhoehen");
          if (isQuizMode) answer = numericAnswer(result, { unit: einheit });
          break;
        }
        case 3: {
          const result = pVal - (pVal / 100) * p;
          textDisplay = `${pVal} ${einheit} auf ${100 - p} % reduziert sind ${blank(3)}`;
          s = htmlUtils.buildSolutionTable([
            [`100 %`, `${printNumber(pVal)} ${einheit}`],
            [`1 %`, `${printNumber(pVal / 100)} ${einheit}`],
            [`${100 - p} %`, `<b>${formatTaskResult(result)} ${einheit}</b>`],
          ]);
          recordQuality([pVal, p], result, "senken");
          if (isQuizMode) answer = numericAnswer(result, { unit: einheit });
          break;
        }
        case 4: {
          const rabattConfig = [3, 4, 5, 6, 7, 10, 20, 25];
          const rabatt = isCalculatorMode ? p : pick(rabattConfig);
          const originalPrice =
            isCalculatorMode && chance(0.5) ? randInt(1, 50) * 100 - 1 : pVal;
          const discountedPrice =
            originalPrice - (originalPrice / 100) * rabatt;
          textDisplay = isQuizMode
            ? `${rabatt} % Rabatt auf ${originalPrice} €. Neuer Preis: ${blank(3)}`
            : `${rabatt} % Rabatt auf ${originalPrice} €. <br>Berechne den neuen Preis.`;
          textPrint = isQuizMode
            ? undefined
            : `${rabatt} % Rabatt auf ${originalPrice} €. Neuer Preis: ${blank(3)}`;
          s = htmlUtils.buildSolutionTable([
            [`100 %`, `${printNumber(originalPrice)} €`],
            [`1 %`, `${printNumber(originalPrice / 100)} €`],
            [
              isQuizMode
                ? `${100 - rabatt} %`
                : `100 % - ${rabatt} % = ${100 - rabatt} %`,
              `<b>${formatTaskResult(discountedPrice)} €</b>`,
            ],
          ]);
          recordQuality([originalPrice, rabatt], discountedPrice, "senken");
          if (isQuizMode)
            answer = numericAnswer(discountedPrice, { unit: "€" });
          break;
        }
        case 5: {
          const rabattConfig = [3, 4, 5, 6, 7, 10, 20, 25];
          const rabatt = isCalculatorMode ? p : pick(rabattConfig);
          const originalPrice =
            isCalculatorMode && chance(0.5) ? randInt(1, 50) * 100 - 1 : pVal;
          const discountedPrice =
            originalPrice - (originalPrice / 100) * rabatt;
          textDisplay = isQuizMode
            ? `Preissenkung von ${originalPrice} € auf ${printNumber(discountedPrice)} €. Rabatt: ${blank(2)} %`
            : `Preissenkung von ${originalPrice} € auf ${printNumber(discountedPrice)} €. <br>Berechne den Rabatt.`;
          textPrint = isQuizMode
            ? undefined
            : `Preissenkung von ${originalPrice} € auf ${printNumber(discountedPrice)} €. Rabatt: ${blank(1)} %`;
          s = htmlUtils.buildSolutionTable([
            [`100 %`, `${printNumber(originalPrice)} €`],
            [`1 %`, `${printNumber(originalPrice / 100)} €`],
            isQuizMode
              ? [
                  `${rabatt} %`,
                  `<b>${printNumber(originalPrice - discountedPrice)} €</b>`,
                ]
              : [
                  `<b>${formatTaskResult(rabatt)} %</b>`,
                  `${printNumber(originalPrice)} € - ${printNumber(discountedPrice)} € = ${printNumber(originalPrice - discountedPrice)} €`,
                ],
          ]);
          recordQuality([originalPrice, rabatt], rabatt, "rabatt");
          if (isQuizMode) answer = numericAnswer(rabatt, { unit: "%" });
          break;
        }
      }
      break;
    }
    case "zinseszins": {
      const isLoan =
        (options.variant ?? pick(["anlage", "kredit"])) === "kredit";
      const initial = randInt(5, 50) * 100;
      const duration = isLoan ? randInt(3, 4) : 3;
      const rateTenths = randInt(15, 75);
      const annualRate = rateTenths / 1000;
      // Annuität auf volle 10 € aufrunden, damit die letzte Rate ausreicht.
      const payment = isLoan
        ? Math.ceil(
            (initial * annualRate) / (1 - (1 + annualRate) ** -duration) / 10,
          ) * 10
        : 0;
      const rate = formatUtils.formatNumber(rateTenths / 10, { decimals: 1 });
      const money = (cents) =>
        formatUtils.formatNumber(cents / 100, { decimals: 2 }) + "&nbsp;€";
      let balance = initial * 100;
      const years = Array.from({ length: duration }, () => {
        const start = balance;
        const interest = Math.round((start * rateTenths) / 1000);
        balance = Math.max(0, start + interest - payment * 100);
        return [start, interest, balance];
      });
      const table = (solution) => {
        const rows = years
          .map((year, i) => {
            const cells = year
              .map((amount, j) => {
                const given = i === 0 && j === 0;
                return `<td>${solution || given ? money(amount) : ""}</td>`;
              })
              .join("");
            return `<tr><th scope="row">${i + 1}</th>${cells}</tr>`;
          })
          .join("");
        const labels = isLoan
          ? ["Schulden", "Jahres<wbr>zinsen", "Rest<wbr>schuld"]
          : ["Start<wbr>kapital", "Jahres<wbr>zinsen", "End<wbr>kapital"];
        const columns = labels
          .map((label) => `<th scope="col">${label}</th>`)
          .join("");
        const header = `<tr><th scope="col" class="op-corner">Jahr</th>${columns}</tr>`;
        return renderAdaptiveTaskTable(header + rows, solution);
      };
      const prompt = isLoan
        ? `Bei einem Kredit über ${printNumber(initial)} € zu ${rate} % Zinsen beträgt die jährliche Kreditrate ${printNumber(payment)} €.`
        : `${printNumber(initial)} € werden für 3 Jahre zu ${rate} % angelegt.`;
      textDisplay = `${prompt} Ergänze die Tabelle.${table(false)}`;
      s = table(true);
      if (isLoan) {
        const totalInterest = years.reduce((sum, year) => sum + year[1], 0);
        recordQuality(
          [initial, rateTenths / 10, duration],
          totalInterest / 100,
          "kredit",
        );
      } else {
        recordQuality([initial, rateTenths / 10], balance / 100, type);
      }
      break;
    }
    case "zinsen": {
      // Fünf Aufgabenarten (vorher: zwei verschiedene Listen für Quiz und Arbeitsblatt mit doppelten Varianten).
      const subType = pick([
        "jahreszinsen",
        "endkapital",
        "zinssatz",
        "kapital",
        "monate",
      ]);
      const pList = [2, 3, 4, 5, 6, 7, 8];
      const kBase = [
        450, 650, 750, 850, 1200, 1400, 1500, 1600, 1750, 1800, 2400, 2500,
        3200, 3500, 4200, 4500, 5400, 6500,
      ];
      const factors = [
        14, 15, 16, 18, 22, 24, 25, 28, 32, 35, 42, 45, 48, 54, 55, 64, 65,
      ]; // K = factor · 100
      const p = isCalculatorMode ? randInt(25, 899) / 100 : pick(pList);

      if (subType === "jahreszinsen") {
        const K = isCalculatorMode ? randInt(500, 25000) : pick(kBase);
        const Z = (K * p) / 100;
        textDisplay = isQuizMode
          ? `${printNumber(K)} € mit ${printNumber(p)} % Zinsen. Jahreszinsen Z = ${blank(3)}`
          : `Ein Kapital von ${printNumber(K)} € wird zu einem Zinssatz von ${printNumber(p)} % angelegt. <br>Berechne die Jahreszinsen.`;
        textPrint = isQuizMode
          ? ""
          : `${printNumber(K)} € mit ${printNumber(p)} % Zinsen. Jahreszinsen Z = ${blank(3)}`;
        s = htmlUtils.buildSolutionTable([
          [`100 %`, `${printNumber(K)} €`],
          [`1 %`, `${printNumber(K / 100)} €`],
          [`${printNumber(p)} %`, `<b>${formatTaskResult(Z)} €</b>`],
        ]);
        recordQuality([K, p], Z, subType);
        answer = numericAnswer(Z, { unit: "€" });
      } else if (subType === "endkapital") {
        const K = isCalculatorMode ? randInt(500, 25000) : pick(kBase);
        const Z = (K * p) / 100;
        const K1 = K + Z;
        textDisplay = isQuizMode
          ? `${printNumber(K)} € mit ${printNumber(p)} % Zinsen. Kapital am Jahresende: ${blank(3)}`
          : `Ein Kapital von ${printNumber(K)} € wird für 1 Jahr zu einem Zinssatz von ${printNumber(p)} % angelegt. <br>Berechne das Kapital nach einem Jahr.`;
        textPrint = isQuizMode
          ? ""
          : `${printNumber(K)} € mit ${printNumber(p)} % Zinsen. Kapital am Jahresende: ${blank(3)}`;
        s = htmlUtils.buildSolutionTable([
          [`100 %`, `${printNumber(K)} €`],
          [`1 %`, `${printNumber(K / 100)} €`],
          [
            `${printNumber(100 + p)} %`,
            `<b>${formatTaskResult(K1)} €</b> (${printNumber(K)} € + ${formatTaskResult(Z)} €)`,
          ],
        ]);
        recordQuality([K, p], K1, subType);
        answer = numericAnswer(K1, { unit: "€" });
      } else if (subType === "zinssatz") {
        const K = isCalculatorMode ? randInt(500, 25000) : pick(factors) * 100;
        const factor = K / 100;
        const Z = isCalculatorMode
          ? Math.round(K * p + 1e-9) / 100
          : factor * p;
        const rate = isCalculatorMode ? (Z / K) * 100 : p;
        textDisplay = `Für ${printNumber(K)} € Kapital gibt es ${printNumber(Z)} € Jahreszinsen. <br>Zinssatz p % = ${blank(2)}`;
        s = htmlUtils.buildSolutionTable([
          [`100 %`, `${printNumber(K)} €`],
          [`1 %`, `${formatTaskResult(factor)} €`],
          [`<b>${formatTaskResult(rate)} %</b>`, `${printNumber(Z)} €`],
        ]);
        recordQuality([K, isCalculatorMode ? Z : p], rate, subType);
        answer = numericAnswer(rate, { unit: "%" });
      } else if (subType === "kapital") {
        const selectedCapital = isCalculatorMode
          ? randInt(501, 24999)
          : pick(factors) * 100;
        const Z = isCalculatorMode
          ? Math.round(selectedCapital * p + 1e-9) / 100
          : (selectedCapital / 100) * p;
        const factor = Z / p;
        const K = factor * 100;
        textPrint = `Bei ${printNumber(p)} % gibt es ${printNumber(Z)} € Jahreszinsen. Kapital K = ${blank(3)}`;
        textDisplay = isQuizMode
          ? textPrint
          : `Ein Sparguthaben bringt bei einem Zinssatz von ${printNumber(p)} % nach einem Jahr genau ${printNumber(Z)} € Zinsen. <br>Berechne das Anfangskapital.`;
        s = htmlUtils.buildSolutionTable([
          [`${printNumber(p)} %`, `${printNumber(Z)} €`],
          [`1 %`, `${formatTaskResult(factor)} €`],
          [`100 %`, `<b>${formatTaskResult(K)} €</b>`],
        ]);
        recordQuality([K, p], K, subType);
        answer = numericAnswer(K, { unit: "€" });
      } else {
        // 'monate': Zinsen für einen Teil des Jahres
        const m = randInt(1, 11);
        const pMonat = isCalculatorMode ? p : pick([2, 3, 4, 5, 6, 8]);
        let KMonat, zJahr, zMonat;
        if (isCalculatorMode) {
          KMonat = randInt(500, 25000);
          zJahr = (KMonat * pMonat) / 100;
          zMonat = zJahr / 12;
        } else {
          if (pMonat === 5) zMonat = pick([5, 10, 15, 20]);
          else if (pMonat === 8) zMonat = pick([4, 6, 8, 10, 12]);
          else zMonat = randInt(3, 12);
          zJahr = zMonat * 12;
          KMonat = (zJahr * 100) / pMonat;
        }
        const zTotal = zMonat * m;
        const monateWord = m === 1 ? "1 Monat" : `${m} Monate`;
        textDisplay = `${printNumber(KMonat)} € werden zu ${printNumber(pMonat)} % für ${monateWord} angelegt. <br>Zinsen Z = ${blank(3)}`;
        s = htmlUtils.buildSolutionTable([
          [`100 %`, `${printNumber(KMonat)} €`],
          [`1 %`, `${printNumber(KMonat / 100)} €`],
          [
            `${printNumber(pMonat)} % (Jahreszinsen)`,
            `${formatTaskResult(zJahr)} €`,
          ],
          [`1 Monat (: 12)`, `${formatTaskResult(zMonat)} €`],
          [`${monateWord}`, `<b>${formatTaskResult(zTotal)} €</b>`],
        ]);
        recordQuality([KMonat, pMonat, m], zTotal, subType);
        answer = numericAnswer(zTotal, { unit: "€" });
      }
      break;
    }
    case "schriftliche_addition_subtraktion": {
      const isAdd = chance(0.5);
      let v1, v2;
      if (grade <= 5) {
        // Natürliche Zahlen: Summand 4- bzw. 5-stellig, Minuend 5-stellig und Subtrahend bis 4-stellig
        v1 = isAdd ? randInt(333, 9999) : randInt(11111, 99999);
        v2 = isAdd ? randInt(3333, 99999) : randInt(111, 9999);
      } else {
        if (chance(0.3)) {
          // Auch ab Klasse 6 kommen in 30 Prozent der Fälle natürliche Zahlen vor.
          v1 = isAdd ? randInt(333, 9999) : randInt(11111, 99999);
          v2 = isAdd ? randInt(3333, 99999) : randInt(111, 9999);
        } else if (isAdd) {
          // Erste Summand: 3 Nachkommastellen; zweiter Summand: 1 oder 2 Nachkommastellen.
          v1 = trueDec(10, 99.999, 3);
          v2 = chance(0.5) ? trueDec(10, 999.9, 1) : trueDec(10, 999.99, 2);
        } else {
          v1 = trueDec(200, 500); // 1 Nachkommastelle
          v2 = trueDec(55.55, 144.44, 2); // 2 Nachkommastellen
        }
      }
      recordQuality([v1, v2], isAdd ? v1 + v2 : v1 - v2, isAdd ? "+" : "-");
      const task = `${printNumber(v1)} ${isAdd ? "+" : "-"} ${printNumber(v2)}`;
      textDisplay = `Berechne schriftlich: \\( \\quad ${task} \\)`;
      textPrint = `Berechne schriftlich: \\( \\quad ${task} \\)<br>${karo(5, 12)}`;
      s = writtenCalc.addSub(v1, v2, isAdd); // Lösungstabelle mit Überträgen und Rechenschritten
      break;
    }

    case "schriftliche_multiplikation_division": {
      const isMultiplication = options.variant
        ? options.variant === "multiply"
        : chance(0.5);
      let task, tableHtml, rows;
      const digitCount = (value) =>
        printNumber(value).replace(/[^0-9]/g, "").length;

      if (isMultiplication) {
        let v1, v2;
        if (grade <= 5) {
          // 1. Faktor: 3- oder 4-stellig, 2. Faktor: 1- bis 3-stellig
          v1 = randInt(100, 9999);
          v2 =
            randInt(0, 1) * randInt(1, 5) * 100 +
            randInt(1, 5) * 10 +
            randInt(1, 4);
        } else {
          // Dezimalzahlen mit je 1-2 Nachkommastellen (Produkt: höchstens 4 Stellen);
          // nur der 2. Faktor enthält ausschließlich die Ziffern 0 bis 6.
          const digits0to6 = (minDigits, maxDigits) => {
            let str = String(randInt(1, 6));
            for (let i = 1; i < randInt(minDigits, maxDigits); i++)
              str += String(randInt(0, 6));
            return Number(str);
          };
          do {
            const places = randInt(1, 2);
            v1 =
              places === 1
                ? trueDec(1.1, 49.9, places)
                : trueDec(0.11, 4.99, places);
            v2 = digits0to6(2, 3) / Math.pow(10, randInt(1, 2));
          } while (Number.isInteger(v1) && Number.isInteger(v2));
        }
        recordQuality([v1, v2], v1 * v2, "multiply");
        task = `${printNumber(v1)} \\cdot ${printNumber(v2)}`;
        rows = digitCount(v2) + 3;
        tableHtml = writtenCalc.mul(v1, v2);
      } else {
        let dividend, divisor;
        if (grade <= 5) {
          divisor = randInt(2, 9);
          dividend = randInt(1000, 9999);
        } else {
          divisor = rnd(3, 9);
          const places = randInt(0, 2);
          const result =
            places === 0
              ? trueDec(10, 299, 0)
              : places === 1
                ? trueDec(10.1, 299.9, 1)
                : trueDec(10.01, 299.99, 2);
          dividend = result * divisor;
        }
        const quotient = dividend / divisor;
        const remainder = Number.isInteger(dividend) ? dividend % divisor : 0;
        recordQuality(
          [dividend, divisor],
          remainder ? Math.floor(quotient) + " R " + remainder : quotient,
          "divide",
        );
        const quotientDigits =
          String(Math.floor(dividend / divisor)).length + (grade <= 5 ? 0 : 2);
        task = `${printNumber(dividend)} : ${divisor}`;
        rows = Math.max(4, quotientDigits * 2 + 3);
        tableHtml = writtenCalc.div(
          dividend,
          divisor,
          !Number.isInteger(dividend),
        );
      }
      textDisplay = `Berechne schriftlich: \\( \\quad ${task} \\)`;
      textPrint = `Berechne schriftlich: \\( \\quad ${task} \\)<br>${karo(rows, 16)}`;
      s = tableHtml; // Lösungstabelle mit Zwischenschritten
      break;
    }

    case "einheiten": {
      const getDisplayVolumeUnits = (units) => {
        if (chance(0.5)) {
          return units;
        }
        return units.map((unit) => {
          if (unit === "cm³") return "ml";
          if (unit === "dm³") return "l";
          return unit;
        });
      };

      // 1. Definition der Einheiten-Ketten (geordnet von klein nach groß)
      let unitGroups = [
        {
          units: ["mm", "cm", "dm", "m", "km"],
          factors: [10, 10, 10, 1000],
          type: "Länge",
        },
        {
          units: ["mm²", "cm²", "dm²", "m²", "a", "ha", "km²"],
          factors: [100, 100, 100, 100, 100, 100],
          type: "Fläche",
        },
        {
          units: ["mm³", "cm³", "dm³", "m³"],
          factors: [1000, 1000, 1000],
          type: "Volumen",
        },
        {
          units: ["mg", "g", "kg", "t"],
          factors: [1000, 1000, 1000],
          type: "Masse",
        },
        { units: ["s", "min", "h"], factors: [60, 60], type: "Zeit" },
      ];

      if (grade <= 5) {
        unitGroups = unitGroups.filter(
          (g) => g.type !== "Fläche" && g.type !== "Volumen",
        );
      }

      // 2. Zufällige Gruppe wählen
      const group = pick(unitGroups);
      taskHelp = unitTableHelp(group);
      const displayUnits =
        group.type === "Volumen"
          ? getDisplayVolumeUnits(group.units)
          : group.units;

      // 3. Einen Index innerhalb der Gruppe wählen
      const unitIndex = randInt(0, group.units.length - 1);

      // 4. Richtung bestimmen: 0 = in nächstkleinere, 1 = in nächstgrößere
      let direction;
      if (unitIndex === 0) direction = 1;
      else if (unitIndex === group.units.length - 1) direction = 0;
      else direction = Math.random() > 0.5 ? 1 : 0;

      const fromUnit = displayUnits[unitIndex];
      let toUnit, startValue, result, operation;

      switch (group.type) {
        case "Zeit":
          if (direction === 0) {
            // In nächstkleinere Einheit (Zahl wird größer)
            toUnit = displayUnits[unitIndex - 1];
            const f = group.factors[unitIndex - 1];
            operation = `· ${f}`;
            startValue = [0.1, 0.25, 0.5, 1.5, 2.25, 2.5, 2.75, 3.5, 4][
              randInt(0, 8)
            ];
            result = formatUtils.formatNumber(startValue * f, {
              maxDecimals: 3,
            });
          } else {
            toUnit = displayUnits[unitIndex + 1];
            const f = group.factors[unitIndex];
            operation = `: ${f}`;
            startValue =
              [0.1, 0.25, 0.5, 1.5, 2.25, 2.5, 2.75, 3.5, 4][randInt(0, 8)] * f;
            result = formatUtils.formatNumber(startValue / f, {
              maxDecimals: 3,
            });
          }
          break;
        default:
          const factor =
            direction === 0
              ? group.factors[unitIndex - 1]
              : group.factors[unitIndex];
          toUnit =
            direction === 0
              ? displayUnits[unitIndex - 1]
              : displayUnits[unitIndex + 1];
          operation = direction === 0 ? `· ${factor}` : `: ${factor}`;

          if (direction === 0) {
            // Zahl wird größer (Multiplikation)
            // Wir erzeugen einen Startwert mit 0 bis 2 Nachkommastellen
            const places = randInt(0, 2);
            startValue =
              places === 0
                ? trueDec(2, 5000, 0)
                : places === 1
                  ? trueDec(0.2, 499.9, 1)
                  : trueDec(0.02, 49.99, 2);
            result = formatUtils.formatNumber(startValue * factor, {
              maxDecimals: 3,
            });
          } else {
            // Zahl wird kleiner (Division)
            // Wir bestimmen erst das Ergebnis (bis zu 3 Stellen), damit keine unendlichen Brüche entstehen
            const places = randInt(1, 3);
            const resNum =
              places === 1
                ? trueDec(0.2, 199.9, 1)
                : places === 2
                  ? trueDec(0.02, 19.99, 2)
                  : trueDec(0.002, 1.999, 3);
            startValue = resNum * factor;
            result = formatUtils.formatNumber(resNum, { maxDecimals: 3 });
          }
          break;
      }

      textDisplay = `${formatUtils.formatNumber(startValue, { maxDecimals: 3 })} ${fromUnit} = ${blank(3)} ${toUnit}`;
      s = `${formatUtils.formatNumber(startValue, { maxDecimals: 3 })} ${fromUnit} = ${isQuizMode ? result : `<b>${result}</b>`} ${toUnit} &emsp; ( ${operation} )`;
      recordQuality(
        [startValue],
        Number(result.replace(",", ".")),
        fromUnit + ">" + toUnit,
        [operation],
      );
      if (isQuizMode) {
        const numericResult = Number(String(result).replace(",", "."));
        answer = numericAnswer(numericResult, {
          unit: toUnit,
          unitOptional: true,
        });
      }
      break;
    }

    case "geometrie": {
      const shapeType = randInt(0, grade >= 7 ? 2 : 1);
      const goal = Math.random() > 0.5 ? "A" : "u";
      const lengthUnits = ["cm", "dm", "m"];
      const unit = pick(lengthUnits);
      const shape = ["quadrat", "rechteck", "dreieck"][shapeType];
      const reverse = chance(0.4);
      const triangle = shapeType === 2;
      const area = goal === "A";
      const trianglePerimeter = triangle && !area;
      if (reverse && shapeType !== 0 && (trianglePerimeter || chance(0.5))) {
        const single = isQuizMode && !options.manualQuiz;
        const n = randInt(4, isCalculatorMode ? 30 : 12);
        // Beide Beispiele unterscheiden sich auch nach Sortieren der Maße.
        const examples = area
          ? [
              [2, 3 * n],
              [3, 2 * n],
            ]
          : triangle
            ? [
                [n, n, n],
                [n - 1, n, n + 1],
              ]
            : [
                [n - 1, n + 1],
                [n - 2, n + 2],
              ];
        const given = area ? (triangle ? 3 : 6) * n : (triangle ? 3 : 4) * n;
        const symbols = trianglePerimeter
          ? ["a", "b", "c"]
          : triangle
            ? ["g", "h"]
            : ["a", "b"];
        const measures =
          triangle && area
            ? "Grundseite g und zugehörige Höhe h"
            : triangle
              ? "Seitenlängen a, b und c"
              : "Seitenlängen a und b";
        textDisplay = `Ein ${triangle ? "Dreieck" : "Rechteck"} hat ${area ? "den Flächeninhalt" : "den Umfang"} \\( ${goal} = ${given} \\) ${unit}${area ? "²" : ""}.<br>`;
        textDisplay += `Gib für ${measures} ${single ? "eine Möglichkeit" : "mindestens zwei verschiedene Möglichkeiten"} in ${unit} an.`;
        textDisplay += single
          ? " Trenne die Zahlen durch Leerzeichen oder Semikolons."
          : " Vertauschen der Werte zählt nur einmal.";
        s =
          "Zum Beispiel<br>" +
          examples
            .slice(0, single ? 1 : 2)
            .map(
              (values) =>
                "\\( " +
                values
                  .map(
                    (value, i) => `${symbols[i]} = ${value}\\,\\text{${unit}}`,
                  )
                  .join(",\\; ") +
                " \\)",
            )
            .join("<br>");
        recordQuality([given], given, shape, [goal, "offen"]);
        if (isQuizMode) answer = { kind: "geometry", shape, goal, given, unit };
        break;
      }
      const minA = shapeType === 0 ? 3 : 2;
      const sideA = isCalculatorMode
        ? randInt(minA * 100, 2599) / 100
        : rnd(minA, 12);
      let sideB;
      if (shapeType !== 0) {
        sideB = isCalculatorMode ? randInt(301, 1799) / 100 : rnd(3, 7);
        if (shapeType === 1 && sideA === sideB) sideB++;
      }

      if (reverse) {
        const figure = ["Quadrats", "Rechtecks", "Dreiecks"][shapeType];
        const labels = [
          [["Seitenlänge", "a"]],
          [
            ["Seite", "a"],
            ["Seite", "b"],
          ],
          [
            ["Grundseite", "g"],
            ["Höhe", "h"],
          ],
        ][shapeType];
        const index = shapeType === 0 ? 0 : randInt(0, 1);
        const [name, symbol] = labels[index];
        const result = index === 0 ? sideA : sideB;
        const known = index === 0 ? sideB : sideA;
        let given, formula, calculation;
        if (shapeType === 0) {
          given = area ? sideA ** 2 : 4 * sideA;
          formula = area ? "\\sqrt{A}" : "u : 4";
          calculation = area
            ? `\\sqrt{${printNumber(given)}}`
            : `${printNumber(given)} : 4`;
        } else {
          const other = labels[1 - index][1];
          const value = printNumber(known);
          if (area) {
            const factor = shapeType === 2 ? "2 \\cdot " : "";
            given = (sideA * sideB) / (shapeType === 2 ? 2 : 1);
            formula = `${factor}A : ${other}`;
            calculation = `${factor}${printNumber(given)} : ${value}`;
          } else {
            given = 2 * (sideA + sideB);
            formula = `u : 2 - ${other}`;
            calculation = `${printNumber(given)} : 2 - ${value}`;
          }
        }
        textDisplay = `Berechne die ${name} \\( ${symbol} \\) eines ${figure} mit <br>${area ? "Flächeninhalt" : "Umfang"} \\( ${goal} = ${printNumber(given)} \\) ${unit}${area ? "²" : ""}`;
        if (shapeType !== 0) {
          const [otherName, otherSymbol] = labels[1 - index];
          textDisplay += ` und ${otherName} \\( ${otherSymbol} = ${printNumber(known)} \\) ${unit}`;
        }
        textDisplay += ".";
        if (isCalculatorMode)
          textDisplay += "<br>Gib das Ergebnis mit zwei Nachkommastellen an.";
        s = `\\( ${symbol} = ${formula} = ${calculation} ${formatTaskResult(result, true)} \\text{ ${unit}} \\)`;
        recordQuality(
          shapeType === 0 ? [given] : [given, known],
          result,
          shape,
          [goal, symbol],
        );
        if (isQuizMode)
          answer = numericAnswer(result, {
            unit,
            unitOptional: true,
            geometry: true,
          });
        break;
      }

      if (shapeType === 0) {
        if (goal === "A") {
          textDisplay = `Berechne den Flächeninhalt eines Quadrats mit \\( a = ${printNumber(sideA)} \\) ${unit}.`;
          s = `\\( A = a \\cdot a = ${printNumber(sideA)} \\cdot ${printNumber(sideA)} ${formatTaskResult(sideA * sideA, true)} \\text{ ${unit}}^2 \\)`;
        } else {
          textDisplay = `Berechne den Umfang eines Quadrats mit \\( a = ${printNumber(sideA)} \\) ${unit}.`;
          s = `\\( u = 4 \\cdot a = 4 \\cdot ${printNumber(sideA)} ${formatTaskResult(sideA * 4, true)} \\text{ ${unit}} \\)`;
        }
      } else if (shapeType === 1) {
        // RECHTECK
        if (goal === "A") {
          textDisplay = `Berechne den Flächeninhalt eines Rechtecks mit <br>\\( a = ${printNumber(sideA)} \\) ${unit} und \\( b = ${printNumber(sideB)} \\) ${unit}.`;
          s = `\\( A = a \\cdot b = ${printNumber(sideA)} \\cdot ${printNumber(sideB)} ${formatTaskResult(sideA * sideB, true)} \\text{ ${unit}}^2 \\)`;
        } else {
          textDisplay = `Berechne den Umfang eines Rechtecks mit <br>\\( a = ${printNumber(sideA)} \\) ${unit} und \\( b = ${printNumber(sideB)} \\) ${unit}.`;
          s = `\\( u = 2 \\cdot (a+b) = 2 \\cdot (${printNumber(sideA)} + ${printNumber(sideB)}) ${formatTaskResult(2 * (sideA + sideB), true)} \\text{ ${unit}} \\)`;
        }
      } else {
        // DREIECK
        textDisplay = `Berechne den Flächeninhalt eines Dreiecks mit <br>Grundseite \\( g = ${printNumber(sideA)} \\) ${unit} und Höhe \\( h = ${printNumber(sideB)} \\) ${unit}.`;
        s = `\\( A = \\frac{1}{2} \\cdot g \\cdot h = \\frac{1}{2} \\cdot ${printNumber(sideA)} \\cdot ${printNumber(sideB)} ${formatTaskResult((sideA * sideB) / 2, true)} \\text{ ${unit}}^2 \\)`;
      }
      if (isCalculatorMode)
        textDisplay += "<br>Gib das Ergebnis mit zwei Nachkommastellen an.";
      const geometryResult =
        shapeType === 0
          ? goal === "A"
            ? sideA * sideA
            : sideA * 4
          : shapeType === 1
            ? goal === "A"
              ? sideA * sideB
              : 2 * (sideA + sideB)
            : (sideA * sideB) / 2;
      recordQuality(
        shapeType === 0 ? [sideA] : [sideA, sideB],
        geometryResult,
        shape,
        [shapeType === 2 ? "A" : goal],
      );
      if (isQuizMode) {
        answer = numericAnswer(geometryResult, {
          geometry: true,
          unit: shapeType === 2 || goal === "A" ? unit + "²" : unit,
          unitOptional: true,
        });
      }
      break;
    }

    case "potenzen": {
      if (chooseGap(0.3)) {
        const equation = (term, value) => {
          textDisplay = `\\[ ${term} \\; \\rightarrow \\; x = \\hspace{1.5cm} \\]`;
          s = `\\[ ${term} \\; \\rightarrow \\; x = ${highlight(value)} \\]`;
          answer = numericAnswer(value);
        };
        if (chance(0.35)) {
          const root = randInt(3, 13);
          equation(`\\sqrt{x} = ${root}`, root * root);
        } else if (grade >= 8 && chance(0.5)) {
          // Ungerader Exponent für eine eindeutige Basis.
          const base = pick([-5, -4, -3, -2, 2, 3, 4, 5]);
          equation(`x^3 = ${base ** 3}`, base);
        } else {
          const base = randInt(2, 5);
          const exponent = randInt(grade <= 7 ? 1 : 0, base === 2 ? 9 : 4);
          equation(`${base}^{x} = ${base ** exponent}`, exponent);
        }
        break;
      }
      const rdLocal = Math.random() + (grade <= 7 ? 0.21 : 0);
      if (rdLocal > 0.6) {
        const value = grade <= 7 ? randInt(0, 13) : randInt(-13, 13);
        const result = value * value;
        const expr = `${wrapNegative(value)}^2`;
        textDisplay = `\\[ ${expr} = \\]`;
        s = `\\[ ${expr} = ${highlight(result)} \\]`;
        answer = numericAnswer(result);
      } else if (rdLocal > 0.4) {
        const value = randInt(3, 13);
        const expr = `\\sqrt{${value * value}}`;
        textDisplay = `\\[ ${expr} = \\]`;
        s = `\\[ ${expr} = ${highlight(value)} \\]`;
        if (isQuizMode) answer = answerUtils.either(value, -value);
      } else if (rdLocal > 0.2) {
        const value = randInt(0, 9);
        const result = Math.pow(2, value);
        textDisplay = `\\[ 2^${value} = \\]`;
        s = `\\[ 2^${value} = ${highlight(result)} \\]`;
        answer = numericAnswer(result);
      } else {
        const staticTasks = [
          { expr: `3^3`, result: Math.pow(3, 3) },
          { expr: `(-3)^3`, result: Math.pow(-3, 3) },
          { expr: `3^4`, result: Math.pow(3, 4) },
          { expr: `(-3)^4`, result: Math.pow(-3, 4) },
          { expr: `4^3`, result: Math.pow(4, 3) },
          { expr: `(-4)^3`, result: Math.pow(-4, 3) },
          { expr: `5^3`, result: Math.pow(5, 3) },
          { expr: `(-5)^3`, result: Math.pow(-5, 3) },
          { expr: `5^4`, result: Math.pow(5, 4) },
        ];
        const randomTask = pick(staticTasks);
        textDisplay = `\\[ ${randomTask.expr} = \\]`;
        s = `\\[ ${randomTask.expr} = ${highlight(randomTask.result)} \\]`;
        answer = numericAnswer(randomTask.result);
      }
      break;
    }
    case "teilbarkeitsregeln": {
      const divisors = [2, 3, 5, 6, 9];
      const matches = (n) => divisors.filter((d) => n % d === 0);
      const first = randInt(100, 999);
      const hits = matches(first);
      if (isQuizMode) {
        textDisplay = `Durch welche der Zahlen 2, 3, 5, 6 und 9 ist ${first} teilbar? Trenne mehrere Zahlen mit Kommas. Gib 0 ein, wenn keine passt.`;
        answer = listAnswer(hits.length ? hits : [0]);
        s = hits.length
          ? hits.join(", ")
          : "Keine der genannten Zahlen (Eingabe 0).";
        taskHelp = {
          text: "Prüfe für 2 die letzte Ziffer auf Geradheit und für 5 auf 0 oder 5. Für 3 und 9 prüfe die Quersumme. Für 6 müssen die Regeln für 2 und 3 zugleich gelten.",
        };
        break;
      }

      let second = randInt(100, 999);
      if (matches(second).join() === hits.join()) {
        // Eine Nachbarzahl hat immer eine andere Teilbarkeit durch 2.
        second += second === 999 ? -1 : 1;
      }
      const numbers = [first, second];
      const table = (solution) => {
        const header = divisors
          .map((d) => `<th scope="col">${d}</th>`)
          .join("");
        const rows = numbers
          .map((n) => {
            const cells = divisors
              .map((d) => `<td>${solution && n % d === 0 ? "✓" : ""}</td>`)
              .join("");
            return `<tr><th scope="row">${n}</th>${cells}</tr>`;
          })
          .join("");
        return renderAdaptiveTaskTable(
          `<tr><th scope="col" class="op-corner">Zahl</th>${header}</tr>${rows}`,
          solution,
        );
      };
      recordQuality(
        numbers,
        numbers.map((n) => matches(n).join(",")).join("|"),
        type,
      );
      textDisplay = `Setze ein Häkchen, wenn die Zahl links durch die Zahl oben teilbar ist. ${table(false)}`;
      s = table(true);
      break;
    }
    case "teiler": {
      // 1. Pool an Zahlen mit interessanten Teilermengen
      const pool = isQuizMode
        ? [8, 10, 12, 13, 15, 16, 18, 19, 20, 25, 27, 28, 29, 30, 33, 35]
        : [12, 15, 16, 18, 20, 28, 30, 32, 33, 34, 35, 37, 40, 45, 50];
      const n = pick(pool);
      taskHelp = {
        text:
          n === 12
            ? "Suche Faktorpaare. 18 = 1 · 18 = 2 · 9 = 3 · 6"
            : "Suche Faktorpaare. 12 = 1 · 12 = 2 · 6 = 3 · 4",
      };
      // 2. Alle Teiler berechnen
      let teilerArray = [];
      for (let i = 1; i <= n; i++) {
        if (n % i === 0) {
          teilerArray.push(i);
        }
      }
      recordQuality(
        [n],
        teilerArray.join("|"),
        "teiler",
        teilerArray.slice(1, -1),
      );
      textDisplay = `Nenne alle Teiler der Zahl ${n}.`;
      let teilerListe = teilerArray.join(", ");
      s = `\\[ T_{${n}} = \\{ ${teilerListe} \\} \\]`;
      if (isQuizMode) {
        answer = listAnswer(teilerArray);
      }
      break;
    }
    case "runden": {
      taskHelp = {
        text: "Die Ziffer direkt rechts der Rundungsstelle entscheidet. 0–4 → abrunden, 5–9 → aufrunden.",
      };
      const useNaturalNumberRound = grade <= 5 || (grade >= 6 && chance(0.25));
      if (useNaturalNumberRound) {
        const unitNames = ["Zehner", "Hunderter", "Tausender"];
        const unit = pick(unitNames);
        const factor =
          unit === "Zehner" ? 10 : unit === "Hunderter" ? 100 : 1000;
        const value = randInt(10, 9999);
        const result = Math.round(value / factor) * factor;
        const decisionDigit =
          factor === 10
            ? value % 10
            : factor === 100
              ? Math.floor(value / 10) % 10
              : Math.floor(value / 100) % 10;
        const decisionPlace =
          factor === 10 ? "Einer" : factor === 100 ? "Zehner" : "Hunderter";
        recordQuality([value], result, unit);
        const roundingAction = decisionDigit >= 5 ? "aufrunden" : "abrunden";
        textDisplay = `Runde auf ${unit}: \\( \\quad ${printNumber(value)} \\approx \\)`;
        s = `\\[
				${printNumber(value)} \\approx ${highlight(printNumber(result))}
				\\quad(\\text{${decisionDigit} ${decisionPlace}}
				\\;\\rightarrow\\; \\text{${roundingAction}})
			\\]`;
        answer = numericAnswer(result);
        break;
      }

      const carryBias = 0.4;
      rd = Math.random();
      const intPart = randInt(0, 9);
      let d1, d2, d3;
      const useCarryCase = chance(carryBias);
      if (rd > 0.8) {
        d1 = randInt(2, 9);
        d2 = randInt(0, 9);
        d3 = randInt(0, 9);
      } else if (rd > 0.4) {
        useCarryCase ? (d1 = 9) : (d1 = randInt(0, 9));
        d2 = randInt(2, 9);
        d3 = randInt(1, 9);
      } else {
        d1 = randInt(0, 9);
        useCarryCase ? (d2 = 9) : (d2 = randInt(0, 9));
        d3 = randInt(2, 9);
      }
      const v1 = intPart + (d1 * 100 + d2 * 10 + d3) / 1000;
      let target, result, digits;
      if (rd > 0.8) {
        target = "Ganze";
        result = Math.round(v1);
        digits = 0;
      } else if (rd > 0.4) {
        target = "Zehntel";
        result = Math.round(v1 * 10) / 10;
        digits = 1;
      } else {
        target = "Hundertstel";
        result = Math.round(v1 * 100) / 100;
        digits = 2;
      }
      const decisionDigit = rd > 0.8 ? d1 : rd > 0.4 ? d2 : d3;
      const decisionPlace =
        rd > 0.8 ? "Zehntel" : rd > 0.4 ? "Hundertstel" : "Tausendstel";
      recordQuality([v1], result, target);
      const roundingAction = decisionDigit >= 5 ? "aufrunden" : "abrunden";
      textDisplay = `Runde auf ${target}: \\( \\quad ${formatUtils.toDecimalComma(v1.toFixed(3))} \\approx \\) ${blank(2)}`;
      s = `\\[
			${formatUtils.toDecimalComma(v1.toFixed(3))} \\approx ${highlight(formatUtils.toDecimalComma(result.toFixed(digits)))}
			\\quad(\\text{${decisionDigit} ${decisionPlace}}
			\\;\\rightarrow\\; \\text{${roundingAction}})
		\\]`;
      answer = numericAnswer(result);
      break;
    }
    case "ueberschlag": {
      // Einheitlicher Abweichungskorridor für alle Zahlen und beide Modi.
      const maxOffset = (value) => {
        if (value < 10) return 0.4;
        if (value < 50) return 2;
        if (value <= 100) return 3;
        return 10;
      };

      // Verschiebt base leicht mit einer echten Nachkommastelle (nie ganzzahlig).
      const nudge = (base) => {
        const mo = maxOffset(base);
        const minDelta = Math.max(0.05, mo * 0.2);
        const sign = chance(0.5) ? -1 : 1;
        let delta = Math.random() * (mo - minDelta) + minDelta;
        let roundedDelta = Number((sign * delta).toFixed(1));
        if (roundedDelta % 1 === 0) roundedDelta += sign * 0.1;
        const shifted = base + roundedDelta;
        return shifted > 0 ? shifted : base - roundedDelta;
      };

      const allowedDivisors = [5, 10, 20, 30, 50, 100, 200];
      const mode = ["mul", "div"][randInt(0, 1)];
      taskHelp = {
        text:
          mode === "mul"
            ? "Runde auf einfache Faktoren. 39,8 · 5,1 ≈ 40 · 5 = 200"
            : "Runde auf gut teilbare Zahlen. 78,9 : 19,7 ≈ 80 : 20 = 4",
      };
      let taskExpr = "";
      let roundedExpr = "";
      let estimateResult = 0;

      if (mode === "mul") {
        const digitA = randInt(2, 9);
        const digitB = randInt(2, 9);
        const scaleOptions = [
          [10, 10],
          [10, 10],
          [1, 10],
          [10, 1],
          [1, 100],
          [100, 1],
          [10, 100],
          [100, 10],
        ];
        const [scaleA, scaleB] = pick(scaleOptions);
        const baseA = digitA * scaleA;
        const baseB = digitB * scaleB;

        const taskA = nudge(baseA);
        const taskB = nudge(baseB);

        estimateResult = baseA * baseB;

        recordQuality([taskA, taskB], estimateResult, mode, [baseA, baseB]);
        taskExpr = `${formatUtils.formatNumber(taskA, { decimals: 1 })} \\cdot ${formatUtils.formatNumber(taskB, { decimals: 1 })}`;
        roundedExpr = `${baseA} \\cdot ${baseB}`;
      } else {
        const baseDivisor = pick(allowedDivisors);
        const quotientDigit = randInt(2, 9);
        const factor = [1, 10][randInt(0, 1)];
        const baseDividend = quotientDigit * baseDivisor * factor;

        const taskDivisor = nudge(baseDivisor);
        const taskDividend = nudge(baseDividend);

        estimateResult = baseDividend / baseDivisor;

        recordQuality([taskDividend, taskDivisor], estimateResult, mode, [
          baseDividend,
          baseDivisor,
        ]);
        taskExpr = `${formatUtils.formatNumber(taskDividend, { decimals: 1 })} : ${formatUtils.formatNumber(taskDivisor, { decimals: 1 })}`;
        roundedExpr = `${baseDividend} : ${baseDivisor}`;
      }

      textDisplay = `Überschlage (mit LW): <br>\\( ${taskExpr} \\)`;
      textPrint = `Überschlage (mit LW):  \\( \\quad ${taskExpr} \\approx \\)`;
      s = `z. B. \\( ${taskExpr} \\approx ${roundedExpr} \\approx ${formatUtils.formatNumber(estimateResult, { decimals: 0 })} \\)`;
      break;
    }

    case "lineare_gleichungen_einfach":
    case "lineare_gleichungen": {
      const formType =
        type === "lineare_gleichungen_einfach" ? 0 : randInt(0, 3);
      const coefficientTerm = (number) =>
        formatUtils.formatCoefficient(number, "x", {
          separator: coefficientSeparator,
        });
      const useFraction = isCalculatorMode && type === "lineare_gleichungen";
      let x, a, b, c, numerator, denominator;
      const divisionNumerator = (divisor) => {
        if (!useFraction) return divisor * x;
        let dividend;
        do {
          dividend = randInt(-100, 100);
        } while (dividend % divisor === 0);
        numerator = dividend;
        denominator = divisor;
        x = dividend / divisor;
        return dividend;
      };
      const fractionSolution = () => {
        const gcd = mathUtils.getGcd(numerator, denominator);
        const sign = x < 0 ? "-" : "";
        const fraction = formatUtils.formatFraction(
          Math.abs(numerator) / gcd,
          Math.abs(denominator) / gcd,
        );
        return sign + fraction + " " + formatTaskResult(x, true);
      };

      if (formType === 0) {
        if (!useFraction) x = rnd(-12, 12);
        a = rnd(-12, 12);
        b = rnd(-20, 20);
        c = divisionNumerator(a) + b;
        const bPart = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
        const cMinusB = c - b;
        textDisplay = `Löse die Gleichung schrittweise: <br> \\( ${coefficientTerm(a)} ${bPart} = ${c} \\)`;
        textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${coefficientTerm(a)} ${bPart} = ${c} \\qquad |\\)${space(1.5)}`;
        s = `\\[ \\begin{aligned}
			${coefficientTerm(a)} ${bPart} &= ${c} &&| \\, ${b >= 0 ? "-" : "+"} ${Math.abs(b)} \\\\
			${coefficientTerm(a)} &= ${cMinusB} &&| \\, : ${wrapNegative(a)} \\\\
			x &= ${useFraction ? fractionSolution() : printNumber(x)}
			\\end{aligned} \\]`;
      } else if (formType === 1) {
        if (!useFraction) x = rnd(-12, 12);
        a = rnd(-10, 10);
        let b;
        do {
          b = rnd(-10, 10);
        } while (Math.abs(a - b) < 2 || b === 0);
        c = divisionNumerator(a - b);
        const cPart = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
        const op1 =
          b >= 0
            ? `- ${coefficientTerm(b)}`
            : `+ ${coefficientTerm(Math.abs(b))}`;
        const aMinusB = a - b;
        const divOp = wrapNegative(aMinusB);
        textDisplay = `Löse die Gleichung schrittweise:<br>\\( ${coefficientTerm(a)} = ${coefficientTerm(b)} ${cPart} \\)`;
        textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${coefficientTerm(a)} = ${coefficientTerm(b)} ${cPart} \\qquad | \\)${space(2)}`;
        s = `\\[ \\begin{aligned}
			${coefficientTerm(a)} &= ${coefficientTerm(b)} ${cPart} &&| \\, ${op1} \\\\
			${coefficientTerm(aMinusB)} &= ${c} &&| \\, : ${divOp} \\\\
			x &= ${useFraction ? fractionSolution() : printNumber(x)}
			\\end{aligned} \\]`;
      } else if (formType === 2) {
        if (!useFraction) x = rnd(-12, 12);
        a = rnd(-10, 10);
        let c;
        do {
          c = rnd(-10, 10);
        } while (Math.abs(a - c) < 2 || c === 0);
        const cMinusA = c - a;
        b = divisionNumerator(cMinusA);
        const bPart = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
        const op1 =
          a >= 0
            ? `- ${coefficientTerm(a)}`
            : `+ ${coefficientTerm(Math.abs(a))}`;
        const divOp = wrapNegative(cMinusA);
        textDisplay = `Löse die Gleichung schrittweise:<br>\\( ${coefficientTerm(a)} ${bPart} = ${coefficientTerm(c)} \\)`;
        textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${coefficientTerm(a)} ${bPart} = ${coefficientTerm(c)} \\qquad | \\)${space(2)}`;
        s = `\\[ \\begin{aligned}
			${coefficientTerm(a)} ${bPart} &= ${coefficientTerm(c)} &&| \\, ${op1} \\\\
			${b} &= ${coefficientTerm(cMinusA)} &&| \\, : ${divOp} \\\\
			${useFraction ? `x &= ${fractionSolution()}` : `${printNumber(x)} &= x`}
			\\end{aligned} \\]`;
      } else {
        if (!useFraction) x = rnd(-12, 12);
        do {
          b = rnd(-10, 10);
        } while (b === 0 || (useFraction && Math.abs(b) === 1));
        c = rnd(-20, 20);
        a = divisionNumerator(b) + c;
        const cPart = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
        const aMinusC = a - c;
        textDisplay = `Löse die Gleichung schrittweise: <br> \\( ${a} = ${coefficientTerm(b)} ${cPart} \\)`;
        textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${a} = ${coefficientTerm(b)} ${cPart} \\qquad |\\)${space(1.5)}`;
        s = `\\[ \\begin{aligned}
			${a} &= ${coefficientTerm(b)} ${cPart} &&| \\, ${c >= 0 ? "-" : "+"} ${Math.abs(c)} \\\\
			${aMinusC} &= ${coefficientTerm(b)} &&| \\, : ${wrapNegative(b)} \\\\
			${useFraction ? `x &= ${fractionSolution()}` : `${printNumber(x)} &= x`}
			\\end{aligned} \\]`;
      }
      if (useFraction) {
        const note =
          "<br>Gib die Lösung als gekürzten Bruch und als Dezimalzahl mit zwei Nachkommastellen an.";
        textDisplay += note;
        textPrint += note;
      }
      answer = numericAnswer(x);
      break;
    }

    case "lineare_gleichungen_beidseitig": {
      const integerSolution = isCalculatorMode ? null : rnd(-13, 13);
      const scale = isCalculatorMode ? 10 : 1;
      const a = isCalculatorMode
        ? randIntWhere(-259, 259, (value) => value !== 0)
        : rnd(-10, 10);
      let c;
      do {
        c = isCalculatorMode ? randInt(-259, 259) : rnd(-10, 10);
      } while (c === 0 || Math.abs(a - c) < (isCalculatorMode ? 1 : 2));
      const b = isCalculatorMode
        ? randIntWhere(-1000, 1000, (value) => value !== 0)
        : rnd(-30, 30);
      let d;
      if (isCalculatorMode) {
        do {
          d = randInt(-1000, 1000);
        } while (d === b || d === 0);
      } else {
        d = (a - c) * integerSolution + b;
      }
      const x = isCalculatorMode ? (d - b) / (a - c) : integerSolution;
      const format = (value) => printNumber(value / scale);
      const bPart = b >= 0 ? `+ ${format(b)}` : `- ${format(Math.abs(b))}`;
      const dPart = d >= 0 ? `+ ${format(d)}` : `- ${format(Math.abs(d))}`;
      const op1 = c >= 0 ? `- ${format(c)}x` : `+ ${format(Math.abs(c))}x`;
      const aMinusC = a - c;
      const op2 = b >= 0 ? `- ${format(b)}` : `+ ${format(Math.abs(b))}`;
      const dMinusB = d - b;
      const divOp = wrapNegative(aMinusC / scale);
      textDisplay = `Löse die Gleichung schrittweise:<br>\\( ${format(a)}x ${bPart} = ${format(c)}x ${dPart} \\)`;
      textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${format(a)}x ${bPart} = ${format(c)}x ${dPart} \\qquad | \\)${space(2)}`;
      s = `\\[ \\begin{aligned}
		${format(a)}x ${bPart} &= ${format(c)}x ${dPart} &&| \\, ${op1} \\\\
		${format(aMinusC)}x ${bPart} &= ${format(d)} &&| \\, ${op2} \\\\
		${format(aMinusC)}x &= ${format(dMinusB)} &&| \\, : ${divOp} \\\\
		x &${isCalculatorMode ? formatTaskResult(x, true) : `= ${printNumber(x)}`}
		\\end{aligned} \\]`;
      if (isCalculatorMode) {
        const note = "<br>Gib die Lösung mit zwei Nachkommastellen an.";
        textDisplay += note;
        textPrint += note;
      }
      answer = numericAnswer(x);
      break;
    }
    case "lineare_gleichungen_umstellen": {
      const forms = ["ax+by=c", "ax+c=by", "ax=by+c", "by=ax+c"];
      const form = pick(forms);

      const cleanHalf = (val) => Math.round(val * 2) / 2;
      const invTermOp = (coef, variable) =>
        formatUtils.formatCoefficient(-coef, variable, { signed: true });
      const formatLinearExpr = (m, n) => {
        const mm = cleanHalf(m);
        const nn = cleanHalf(n);
        return formatUtils.appendSignedTerm(
          formatUtils.formatCoefficient(mm, "x", { format: formatTenths }),
          nn,
          formatTenths,
        );
      };

      const pickValidForB = (b) => {
        const absB = Math.abs(b);
        const vals = [];
        for (let n = -40; n <= 40; n++) {
          if (n === 0) continue;
          if (n % absB === 0) vals.push(n);
        }
        return vals;
      };

      let b_lin, a_lin, c_lin;
      do {
        b_lin = rnd(-12, 12);
        const valid = pickValidForB(b_lin);
        a_lin = pick(valid);
        c_lin = pick(valid);
      } while (!a_lin || !b_lin || !c_lin);

      const aTerm = formatUtils.formatCoefficient(a_lin, "x");
      const bTerm = formatUtils.formatCoefficient(b_lin, "y");
      const absATerm = formatUtils.formatCoefficient(Math.abs(a_lin), "x");
      const cSigned =
        c_lin >= 0 ? `+ ${Math.abs(c_lin)}` : `- ${Math.abs(c_lin)}`;
      const cOppSigned =
        c_lin >= 0 ? `- ${Math.abs(c_lin)}` : `+ ${Math.abs(c_lin)}`;

      let textEquation = "";
      let step1 = "";
      let step2 = "";
      let finalStep = "";
      let finalAnswerExpression = "";

      switch (form) {
        case "ax+by=c": {
          textEquation = `${aTerm} ${formatUtils.formatCoefficient(b_lin, "y", { signed: true })} = ${c_lin}`;
          step1 = `${aTerm} ${formatUtils.formatCoefficient(b_lin, "y", { signed: true })} &= ${c_lin} &&| \\, ${invTermOp(a_lin, "x")}`;
          step2 = `${bTerm} &= ${c_lin} ${a_lin >= 0 ? "-" : "+"} ${absATerm} &&| \\, : ${wrapNegative(b_lin)}`;
          finalStep = `y &= ${formatLinearExpr(-a_lin / b_lin, c_lin / b_lin)}`;
          finalAnswerExpression = `y = ${formatLinearExpr(-a_lin / b_lin, c_lin / b_lin)}`;
          break;
        }
        case "ax+c=by": {
          textEquation = `${aTerm} ${cSigned} = ${bTerm}`;
          step1 = `${aTerm} ${cSigned} &= ${bTerm} &&| \\, : ${wrapNegative(b_lin)}`;
          finalStep = `y &= ${formatLinearExpr(a_lin / b_lin, c_lin / b_lin)}`;
          finalAnswerExpression = `y = ${formatLinearExpr(a_lin / b_lin, c_lin / b_lin)}`;
          break;
        }
        case "ax=by+c": {
          textEquation = `${aTerm} = ${bTerm} ${cSigned}`;
          step1 = `${aTerm} &= ${bTerm} ${cSigned} &&| \\, ${cOppSigned}`;
          step2 = `${aTerm} ${cOppSigned} &= ${bTerm} &&| \\, : ${wrapNegative(b_lin)}`;
          finalStep = `y &= ${formatLinearExpr(a_lin / b_lin, -c_lin / b_lin)}`;
          finalAnswerExpression = `y = ${formatLinearExpr(a_lin / b_lin, -c_lin / b_lin)}`;
          break;
        }
        default: {
          textEquation = `${bTerm} = ${aTerm} ${cSigned}`;
          step1 = `${bTerm} &= ${aTerm} ${cSigned} &&| \\, : ${wrapNegative(b_lin)}`;
          finalStep = `y &= ${formatLinearExpr(a_lin / b_lin, c_lin / b_lin)}`;
          finalAnswerExpression = `y = ${formatLinearExpr(a_lin / b_lin, c_lin / b_lin)}`;
          break;
        }
      }

      textDisplay = `Stelle die Gleichung nach \\( y \\) um: <br>\\( ${textEquation} \\)`;
      textPrint = `Stelle nach \\( y \\) um: \\(\\quad ${textEquation} \\qquad |\\)${space(2)}`;
      s = `\\[ \\begin{aligned}
		${step1} \\\\
		${step2 ? `${step2} \\\\` : ""}
		${finalStep}
		\\end{aligned} \\]`;
      if (isQuizMode) {
        answer = expressionAnswer(finalAnswerExpression);
      }
      break;
    }
    case "formel_umstellen": {
      const formeln = [
        // --- FLÄCHENINHALT DREIECK ---
        {
          textPrint: `Stelle nach \\( g \\) um: \\( \\quad A = \\frac{1}{2} \\, g \\, h \\quad | \\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( g \\) um: \\( \\quad A = \\frac{1}{2} \\, g \\, h \\)`,
          steps: [
            { eq: `A &= \\tfrac{1}{2} \\, g \\, h`, op: `\\cdot 2` },
            { eq: `2\\,A &= g \\, h`, op: `: h` },
            { eq: `2\\,A : h &= g`, op: null },
          ],
        },
        {
          textPrint: `Stelle nach \\( h \\) um: \\( \\quad A = \\frac{1}{2} \\, g \\, h \\quad |\\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( h \\) um: \\( \\quad A = \\frac{1}{2} \\, g \\, h \\)`,
          steps: [
            { eq: `A &= \\tfrac{1}{2} \\, g \\, h`, op: `\\cdot 2` },
            { eq: `2\\,A &= g \\, h`, op: `: g` },
            { eq: `2\\,A : g &= h`, op: null },
          ],
        },
        // --- KREISFLÄCHE ---
        {
          textPrint: `Stelle nach \\( r \\) um: \\( \\quad A = \\pi \\cdot r^2 \\quad | \\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( r \\) um: \\( \\quad A = \\pi \\cdot r^2 \\)`,
          steps: [
            { eq: `A &= \\pi \\cdot r^2`, op: `: \\pi` },
            { eq: `A : \\pi &= r^2`, op: `\\sqrt{\\phantom{0}}` },
            { eq: `\\sqrt{A : \\pi} &= r`, op: null },
          ],
        },
        // --- KREISUMFANG ---
        {
          textPrint: `Stelle nach \\( r \\) um: \\( \\quad u = 2 \\cdot \\pi \\cdot r \\quad | \\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( r \\) um: \\( \\quad u = 2 \\cdot \\pi \\cdot r \\)`,
          steps: [
            { eq: `u &= 2 \\cdot \\pi \\cdot r`, op: `: 2` },
            { eq: `\\dfrac{u}{2} &= \\pi \\cdot r`, op: `: \\pi` },
            { eq: `\\dfrac{u}{2\\pi} &= r`, op: null },
          ],
        },
        // --- TRAPEZ ---
        {
          textPrint: `Stelle nach \\( a \\) um: \\( \\quad A = \\frac{1}{2} (a+c) \\cdot h \\quad | \\) ${space(2)}`,
          textDisplay: `Stelle nach \\( a \\) um: \\( \\quad A = \\frac{1}{2} (a+c) \\cdot h \\)`,
          steps: [
            { eq: `A &= \\tfrac{1}{2} (a+c) \\cdot h`, op: `\\cdot 2` },
            { eq: `2 \\, A &= (a + c) \\cdot h`, op: `: h` },
            { eq: `2 \\, A : h &= a + c`, op: `- c` },
            { eq: `2 \\, A : h - c &= a`, op: null },
          ],
        },
        {
          textPrint: `Stelle nach \\( h \\) um: \\( \\quad A = \\frac{1}{2} (a+c) \\cdot h \\quad | \\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( h \\) um: \\( \\quad A = \\frac{1}{2} (a+c) \\cdot h \\)`,
          steps: [
            { eq: `A &= \\tfrac{1}{2} (a+c) \\cdot h`, op: `\\cdot 2` },
            { eq: `2 \\, A &= (a + c) \\cdot h`, op: `: (a+c)` },
            { eq: `\\dfrac{2 \\, A}{a+c} &= h`, op: null },
          ],
        },
        // --- RECHTECKUMFANG ---
        {
          textPrint: `Stelle nach \\( a \\) um: \\( \\quad u = 2 \\, (a + b) \\quad | \\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( a \\) um: \\( \\quad u = 2 \\, (a + b) \\)`,
          steps: [
            { eq: `u &= 2 \\, (a + b)`, op: `: 2` },
            { eq: `u : 2 &= a + b`, op: `- b` },
            { eq: `u : 2 - b &= a`, op: null },
          ],
        },
        // --- KUGELOBERFLÄCHE ---
        {
          textPrint: `Stelle nach \\( r \\) um: \\( \\quad A_O = 4 \\, \\pi \\, r^2 \\quad | \\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( r \\) um: \\( \\quad A_O = 4 \\, \\pi \\, r^2 \\)`,
          steps: [
            { eq: `A_O &= 4 \\, \\pi \\, r^2`, op: `: (4\\,\\pi)` },
            { eq: `A_O : (4\\,\\pi) &= r^2`, op: `\\sqrt{\\phantom{0}}` },
            { eq: `\\sqrt{A_O : (4\\,\\pi)} &= r`, op: null },
          ],
        },
        // --- QUADERVOLUMEN ---
        {
          textPrint: `Stelle nach \\( a \\) um: \\( \\quad V = a \\cdot b \\cdot c \\quad | \\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( a \\) um: \\( \\quad V = a \\cdot b \\cdot c \\)`,
          steps: [
            { eq: `V &= a \\cdot b \\cdot c`, op: `: b` },
            { eq: `V : b &= a \\cdot c`, op: `: c` },
            { eq: `V : b : c &= a`, op: null },
          ],
        },
        // --- ZYLINDERVOLUMEN nach h ---
        {
          textPrint: `Stelle nach \\( h \\) um: \\( \\quad V = \\pi \\cdot r^2 \\cdot h \\quad | \\) ${space(1.5)}`,
          textDisplay: `Stelle nach \\( h \\) um: \\( \\quad V = \\pi \\cdot r^2 \\cdot h \\)`,
          steps: [
            { eq: `V &= \\pi \\cdot r^2 \\cdot h`, op: `: r^2` },
            { eq: `\\dfrac{V}{r^2} &= \\pi \\cdot h`, op: `: \\pi` },
            { eq: `\\dfrac{V}{\\pi r^2} &= h`, op: null },
          ],
        },
        // --- KEGELVOLUMEN nach r ---
        {
          textPrint: `Stelle nach \\( r \\) um: \\( \\quad V = \\tfrac{1}{3} \\, \\pi \\, r^2 \\, h \\quad | \\) ${space(2)}`,
          textDisplay: `Stelle nach \\( r \\) um: \\( \\quad V = \\tfrac{1}{3} \\, \\pi \\, r^2 \\, h \\)`,
          steps: [
            { eq: `V &= \\tfrac{1}{3} \\, \\pi \\, r^2 \\, h`, op: `\\cdot 3` },
            { eq: `3 \\, V &= \\pi \\, r^2 \\, h`, op: `: (\\pi \\, h)` },
            { eq: `3 \\, V : (\\pi \\, h) &= r^2`, op: `\\sqrt{\\phantom{0}}` },
            { eq: `\\sqrt{3 \\, V : (\\pi \\, h)} &= r`, op: null },
          ],
        },
        // --- PYTHAGORAS ---
        {
          textPrint: `Stelle nach \\( a \\) um: \\( \\quad a^2 + b^2 = c^2 \\quad |\\) ${space(1.4)}`,
          textDisplay: `Stelle nach \\( a \\) um: \\( \\quad a^2 + b^2 = c^2 \\)`,
          steps: [
            { eq: `a^2 + b^2 &= c^2`, op: `- b^2` },
            { eq: `a^2 &= c^2 - b^2`, op: `\\sqrt{\\phantom{0}}` },
            { eq: `a &= \\sqrt{c^2 - b^2}`, op: null },
          ],
        },
        // --- GESCHWINDIGKEIT ---
        {
          textPrint: `Stelle nach \\( t \\) um: \\( \\quad v = \\frac{s}{t} \\quad | \\) ${space(1.4)}`,
          textDisplay: `Stelle nach \\( t \\) um: \\( \\quad v = \\frac{s}{t} \\)`,
          steps: [
            { eq: `v &= \\dfrac{s}{t}`, op: `\\cdot t` },
            { eq: `v \\cdot t &= s`, op: `: v` },
            { eq: `\\dfrac{s}{v} &= t`, op: null },
          ],
        },
        // --- WEG-ZEIT-BESCHLEUNIGUNG ---
        {
          textPrint: `Stelle nach \\( a \\) um: \\( \\quad s = \\frac{1}{2} \\cdot a \\cdot t^2 \\quad | \\) ${space(1.4)}`,
          textDisplay: `Stelle nach \\( a \\) um: \\( \\quad s = \\frac{1}{2} \\cdot a \\cdot t^2 \\)`,
          steps: [
            { eq: `s &= \\tfrac{1}{2} \\cdot a \\cdot t^2`, op: `\\cdot 2` },
            { eq: `2\\,s &= a \\cdot t^2`, op: `: t^2` },
            { eq: `2\\,s : t^2 &= a`, op: null },
          ],
        },
        // --- Sinus ---
        {
          textPrint: `Stelle nach \\( \\beta \\) um: \\( \\quad a = \\dfrac{b}{\\sin \\beta} \\quad | \\) ${space(2)}`,
          textDisplay: `Stelle nach \\( \\beta \\) um: \\( \\quad a = \\dfrac{b}{\\sin \\beta} \\)`,
          steps: [
            { eq: `a &= \\dfrac{b}{\\sin \\beta}`, op: `\\cdot \\sin \\beta` },
            { eq: `a \\cdot \\sin \\beta &= b`, op: `: a` },
            { eq: `\\sin \\beta &= \\dfrac{b}{a}`, op: `\\sin^{-1}` },
            {
              eq: `\\sin^{-1} \\left( \\dfrac{b}{a} \\right) &= \\beta`,
              op: null,
            },
          ],
        },
        // --- Kosinussatz ---
        // {
        // 	textPrint: `Stelle nach \\( \\gamma \\) um: \\( \\quad c^2 = a^2 + b^2 - 2 \\, a \\, b \\, \\cos \\gamma \\quad | \\) ${space(2)}`,
        // 	textDisplay: `Stelle nach \\( \\gamma \\) um: \\( \\quad c^2 = a^2 + b^2 - 2 \\, a \\, b \\, \\cos \\gamma \\)`,
        // 	steps: [
        // 		{ eq: `c^2 &= a^2 + b^2 - 2 \\, a \\, b \\, \\cos \\gamma`, op: `- a^2 -b^2` },
        // 		{ eq: `c^2 -a^2 - b^2 &= - 2 \\, a \\, b \\, \\cos \\gamma`, op: `: - (2 \\, a \\, b)` },
        // 		{ eq: `\\dfrac{c^2 -a^2 - b^2}{- (2 \\, a \\, b)} &= \\cos \\gamma`, op: `\\cos^{-1}` },
        // 		{ eq: `\\cos^{-1} \\left( \\dfrac{c^2 -a^2 - b^2}{- (2 \\, a \\, b)} \\right) &= \\gamma`, op: null }
        // 	]
        // }
      ];

      const f = pick(formeln);
      const alignLines = f.steps
        .map((step) =>
          step.op !== null ? `${step.eq} &&| \\, ${step.op}` : step.eq,
        )
        .join(" \\\\\n\t\t\t\t");

      textDisplay = f.textDisplay;
      textPrint = f.textPrint;

      s = `\\[ \\begin{aligned}\n\t\t\t\t${alignLines}\n\t\t\t\\end{aligned} \\]`;
      break;
    }

    case "terme_zusammenfassen":
    case "terme_umformen":
    case "terme": {
      const vars = ["x", "y", "z", "a", "b"];
      let selectedVars = fisherYatesShuffle(vars).slice(0, 2);
      if (chance(0.5)) selectedVars[1] = "";

      const isSummaryTask = type === "terme_zusammenfassen";
      const isLegacyTask = type === "terme";
      // Benannte Modi statt Zahlen: collect = zusammenfassen, expand = ausmultiplizieren, factor = ausklammern,
      // expandCollect = Klammer auflösen und zusammenfassen (nur Arbeitsblatt), minusBracket = Minusklammer.
      let modePool;
      if (isSummaryTask) modePool = ["collect"];
      else if (isLegacyTask) {
        if (isQuizMode)
          modePool =
            grade >= 8
              ? ["collect", "expand", "factor", "minusBracket"]
              : ["collect"];
        else
          modePool =
            grade >= 9
              ? ["collect", "expand", "factor", "expandCollect", "minusBracket"]
              : ["collect"];
      } else {
        modePool = isQuizMode
          ? ["expand", "factor", "minusBracket"]
          : ["expand", "factor", "expandCollect", "minusBracket"];
      }
      const mode = pick(modePool);
      let taskStr, resStr;

      const buildCollect = () => {
        const useThreeTermTypes = chance(0.35);
        const termTypes = useThreeTermTypes
          ? [
              selectedVars[0],
              selectedVars[1] ||
                fisherYatesShuffle(
                  vars.filter((v) => v !== selectedVars[0]),
                )[0],
              "",
            ]
          : [selectedVars[0], selectedVars[1]];
        const numGlieder = useThreeTermTypes ? 5 : randInt(4, 5);
        const typeSequence = useThreeTermTypes
          ? [0, 0, 1, 1, 2]
          : numGlieder === 4
            ? [0, 0, 1, 1]
            : [0, 0, 1, 1, 0];
        let glieder = [];
        let usedCombinations = new Set();
        let counts = Object.fromEntries(termTypes.map((v) => [v, 0]));

        for (let i = 0; i < numGlieder; i++) {
          const v = termTypes[typeSequence[i]];

          let val, combo;
          do {
            let coef = randInt(1, 12);
            let sign = chance(0.5) ? 1 : -1;
            val = coef * sign;
            combo = `${val}${v}`;
          } while (usedCombinations.has(combo));

          usedCombinations.add(combo);
          counts[v] += val;
          glieder.push({
            sign: val,
            text: formatUtils.formatCoefficient(Math.abs(val), v),
          });
        }

        const taskStr = formatUtils.formatTerms(fisherYatesShuffle(glieder));
        const resultTerms = termTypes
          .filter((v) => counts[v] !== 0)
          .map((v) => ({
            sign: counts[v],
            text: formatUtils.formatCoefficient(Math.abs(counts[v]), v),
          }));
        const resStr = formatUtils.formatTerms(resultTerms) || "0";

        return {
          taskStr,
          resStr,
          textDisplay: `Fasse zusammen: <br>\\( ${taskStr} \\)`,
          textPrint: `Fasse zusammen: \\(\\quad ${taskStr} = \\)`,
        };
      };

      const buildExpand = () => {
        let v = selectedVars[0] || "x";
        let cVarCoef = rnd(-9, 9);
        let cNum = rnd(-12, 12);

        const useVarFactor = v !== "" && chance(0.5);

        let factorCoef, fDisplay;
        if (useVarFactor) {
          factorCoef = rnd(-5, 5);
          while (factorCoef === 0) factorCoef = rnd(-5, 5);
          fDisplay = wrapNegative(formatUtils.formatCoefficient(factorCoef, v));
        } else {
          factorCoef = rnd(-7, 7);
          while (factorCoef === 0) factorCoef = rnd(-7, 7);
          fDisplay = wrapNegative(factorCoef);
        }

        const taskStr = `${fDisplay} (${cVarCoef}${v} ${cNum > 0 ? "+" : "-"} ${Math.abs(cNum)})`;

        const term1 = formatUtils.formatProduct(fDisplay, `${cVarCoef}${v}`);
        const term2 = formatUtils.formatProduct(fDisplay, Math.abs(cNum));
        const step = formatUtils.appendSignedTerm(term1, cNum, () => term2);

        const degreeTerm = useVarFactor ? `${v}^2` : v;
        const first = formatUtils.formatCoefficient(
          factorCoef * cVarCoef,
          degreeTerm,
        );
        const finalRes = formatUtils.appendSignedTerm(
          first,
          factorCoef * cNum,
          (magnitude) =>
            formatUtils.formatCoefficient(magnitude, useVarFactor ? v : "", {
              showOne: true,
            }),
        );

        return {
          taskStr,
          step,
          finalRes,
          resStrQuiz: `${step} = ${finalRes}`,
          resStrNonQuiz: `${taskStr} = ${step} \\\\ = ${finalRes}`,
          textDisplay: `Löse die Klammer auf: <br>\\( ${taskStr} \\)`,
          textPrint: `Löse die Klammer auf: \\(\\quad ${taskStr} = \\)`,
        };
      };

      const buildFactor = () => {
        let v = selectedVars[0] || "x";
        let w = selectedVars[1] || "";
        const getGcd = mathUtils.getGcd;
        const commonCoef = rnd(2, 6);
        let a, b;
        do {
          a = rnd(2, 9);
          b = rnd(2, 9);
        } while (getGcd(a, b) !== 1);
        const sign = chance(0.5) ? 1 : -1;
        const commonFactorHasVar = w !== "" && chance(0.5);
        const extraInFirst = w !== "" && chance(0.5);
        let term1Vars, term2Vars;

        if (w === "") {
          term1Vars = v;
          term2Vars = "";
        } else if (commonFactorHasVar) {
          term1Vars = v + (extraInFirst ? w : "");
          term2Vars = v + (!extraInFirst ? w : "");
        } else {
          term1Vars = extraInFirst ? w : v;
          term2Vars = !extraInFirst ? w : v;
        }
        const term1Coef = commonCoef * a;
        const term2Coef = commonCoef * b;

        const term1Text = `${wrapNegative(term1Coef)}${term1Vars}`;
        const term2Text = `${wrapNegative(term2Coef)}${term2Vars}`;
        const taskStr = `${term1Text} ${sign === 1 ? "+" : "-"} ${term2Text}`;

        const commonFactorText = commonFactorHasVar
          ? `${wrapNegative(commonCoef)}${v}`
          : wrapNegative(commonCoef);
        const inner1 = formatUtils.formatCoefficient(
          a,
          commonFactorHasVar ? (extraInFirst ? w : "") : term1Vars,
        );
        const inner2 = formatUtils.formatCoefficient(
          b,
          commonFactorHasVar ? (!extraInFirst ? w : "") : term2Vars,
        );
        const innerSign = sign === 1 ? "+" : "-";
        const resStr = `${commonFactorText}(${inner1} ${innerSign} ${inner2})`;

        return {
          taskStr,
          resStr,
          textDisplay: `Klammere vollständig aus: <br>\\( ${taskStr} \\)`,
          textPrint: `Klammere vollständig aus: \\(\\quad ${taskStr} = \\)`,
        };
      };

      const buildMinusBracket = () => {
        let v = selectedVars[0] || "x";

        const plusInside = chance(0.5);
        const a = rnd(2, 9);
        const b = rnd(2, 9);

        const rightTerm = formatUtils.formatCoefficient(b, v);
        const taskStr = `-(${a} ${plusInside ? "+" : "-"} ${rightTerm})`;
        const resStr = `-${a} ${plusInside ? "-" : "+"} ${rightTerm}`;

        return {
          taskStr,
          resStr,
          textDisplay: `Löse die Minusklammer auf: <br>\\( ${taskStr} \\)`,
          textPrint: `Löse die Minusklammer auf: \\(\\quad ${taskStr} = \\)`,
        };
      };

      const buildExpandAndCollect = () => {
        let v = selectedVars[0] || "x";
        const useMinusBracket = chance(0.5);
        let factor, a, b, c, d;
        let coeff, constTerm;
        let expandedStr;
        if (useMinusBracket) {
          do {
            a = rnd(2, 9);
            b = rnd(-8, 8);
            while (b === 0) b = rnd(-8, 8);
            c = rnd(-9, 9);
            while (c === 0) c = rnd(-9, 9);
            d = rnd(-9, 9);
            while (d === 0) d = rnd(-9, 9);
            coeff = -a + c;
            constTerm = -b + d;
          } while (coeff === 0 || constTerm === 0);

          const termB = Math.abs(b);
          const termC = Math.abs(c);
          const termD = Math.abs(d);
          const terms = [
            {
              sign: -1,
              text: `(${a}${v} ${b >= 0 ? "+" : "-"} ${termB})`,
              expanded: [
                { sign: -1, text: `${a}${v}` },
                { sign: b >= 0 ? -1 : 1, text: `${termB}` },
              ],
            },
            {
              sign: Math.sign(c),
              text: `${termC}${v}`,
              expanded: [{ sign: Math.sign(c), text: `${termC}${v}` }],
            },
            {
              sign: Math.sign(d),
              text: `${termD}`,
              expanded: [{ sign: Math.sign(d), text: `${termD}` }],
            },
          ];
          const bracketTerm = terms.shift();
          terms.splice(randInt(0, terms.length), 0, bracketTerm);
          taskStr = formatUtils.formatTerms(terms);
          expandedStr = formatUtils.formatTerms(
            terms.flatMap((term) => term.expanded),
          );
        } else {
          do {
            factor = rnd(2, 6) * (chance(0.7) ? -1 : 1);
            a = rnd(2, 9);
            b = rnd(-8, 8);
            while (b === 0) b = rnd(-8, 8);
            c = rnd(-9, 9);
            while (c === 0) c = rnd(-9, 9);
            d = rnd(-9, 9);
            while (d === 0) d = rnd(-9, 9);
            coeff = factor * a + c;
            constTerm = factor * b + d;
          } while (coeff === 0 || constTerm === 0);

          const termB = Math.abs(b);
          const termC = Math.abs(c);
          const termD = Math.abs(d);
          const terms = [
            {
              sign: Math.sign(factor),
              text: `${Math.abs(factor)}(${a}${v} ${b >= 0 ? "+" : "-"} ${termB})`,
              expanded: [
                {
                  sign: Math.sign(factor),
                  text: `${Math.abs(factor) * a}${v}`,
                },
                {
                  sign: Math.sign(factor) * (b >= 0 ? 1 : -1),
                  text: `${Math.abs(factor) * termB}`,
                },
              ],
            },
            {
              sign: Math.sign(c),
              text: `${termC}${v}`,
              expanded: [{ sign: Math.sign(c), text: `${termC}${v}` }],
            },
            {
              sign: Math.sign(d),
              text: `${termD}`,
              expanded: [{ sign: Math.sign(d), text: `${termD}` }],
            },
          ];
          const bracketTerm = terms.shift();
          terms.splice(randInt(0, terms.length), 0, bracketTerm);
          taskStr = formatUtils.formatTerms(terms);
          expandedStr = formatUtils.formatTerms(
            terms.flatMap((term) => term.expanded),
          );
        }

        const resultTerms = [
          {
            sign: coeff,
            text: formatUtils.formatCoefficient(Math.abs(coeff), v),
          },
          { sign: constTerm, text: String(Math.abs(constTerm)) },
        ].filter((term) => term.sign !== 0);
        const combinedStr = formatUtils.formatTerms(resultTerms) || "0";
        const resStr = `${taskStr} = ${expandedStr} \\\\ = ${combinedStr}`;

        return {
          taskStr,
          resStr,
          textDisplay: `Löse die Klammer auf und fasse zusammen: <br>\\( ${taskStr} \\)`,
          textPrint: `Vereinfache maximal: \\(\\quad ${taskStr} = \\) ${space(0.5)}`,
        };
      };

      const builder = {
        collect: buildCollect,
        expand: buildExpand,
        factor: buildFactor,
        expandCollect: buildExpandAndCollect,
        minusBracket: buildMinusBracket,
      }[mode]();
      taskStr = builder.taskStr;
      textDisplay = builder.textDisplay;
      textPrint = builder.textPrint;
      resStr =
        mode === "expand"
          ? isQuizMode
            ? builder.resStrQuiz
            : builder.resStrNonQuiz
          : builder.resStr;
      if (mode === "collect") textPrint += isQuizMode ? space(0.5) : "";
      if (mode === "factor") textPrint += isQuizMode ? "" : space(0.5);
      if (isQuizMode) {
        answer =
          {
            collect: () => expressionAnswer(resStr, { termMode: "collect" }),
            expand: () =>
              expressionAnswer(builder.finalRes, { termMode: "expand" }),
            factor: () => expressionAnswer(resStr, { termMode: "factor" }),
            minusBracket: () =>
              expressionAnswer(resStr, { termMode: "expand" }),
          }[mode]?.() ?? null;
      }

      // expand/expandCollect liefern den Rechenweg bereits inklusive Aufgabe
      s =
        !isQuizMode && (mode === "expand" || mode === "expandCollect")
          ? `\\[ ${resStr} \\]`
          : `\\[ ${taskStr} \\\\= ${resStr} \\]`;

      break;
    }
    case "wortterme": {
      taskHelp = {
        text: "Summand + Summand = Summe\nMinuend − Subtrahend = Differenz\nFaktor · Faktor = Produkt\nDividend : Divisor = Quotient",
      };
      const templates = [
        {
          text: (a, b) => `Addiere ${a} und ${b}.`,
          symbol: "+",
          compute: (a, b) => a + b,
        },
        {
          text: (a, b) => `Subtrahiere ${b} von ${a}.`,
          symbol: "-",
          compute: (a, b) => a - b,
        },
        {
          text: (a, b) => `Multipliziere ${a} und ${b}.`,
          symbol: "\\cdot",
          compute: (a, b) => a * b,
        },
        {
          text: (a, b) => `Dividiere ${a} durch ${b}.`,
          symbol: ":",
          compute: (a, b) => a / b,
        },
        {
          text: (a, b) => `Berechne die Summe von ${a} und ${b}.`,
          symbol: "+",
          compute: (a, b) => a + b,
        },
        {
          text: (a, b) => `Berechne die Differenz von ${a} und ${b}.`,
          symbol: "-",
          compute: (a, b) => a - b,
        },
        {
          text: (a, b) => `Berechne das Produkt von ${a} und ${b}.`,
          symbol: "\\cdot",
          compute: (a, b) => a * b,
        },
        {
          text: (a, b) => `Berechne den Quotienten von ${a} und ${b}.`,
          symbol: ":",
          compute: (a, b) => a / b,
        },
      ];

      const template = pick(templates);

      let a = rnd(1, 15);
      let b = rnd(1, 15);
      if (template.symbol === ":") {
        // Division ganzzahlig halten: a = b * q, damit a / b ohne Rest aufgeht.
        // randInt(2, 12) garantiert einen Teiler ungleich 0 (rnd() würde 0/1 ohnehin ausschließen).
        b = randInt(2, 12);
        const q = randInt(2, 12);
        a = b * q;
      } else if (grade <= 6 && template.symbol === "-" && a < b) {
        // Bis einschließlich Klasse 6 keine negativen Ergebnisse: Operanden so tauschen, dass a >= b.
        [a, b] = [b, a];
      }

      const result = template.compute(a, b);
      const prompt = template.text(a, b);

      textDisplay = prompt;
      textPrint = prompt;
      s = `\\[ ${wrapNegative(a)} ${template.symbol} ${wrapNegative(b)} = ${result} \\]`;

      if (isQuizMode) {
        answer = numericAnswer(result);
      }
      break;
    }
    case "primzahlen": {
      taskHelp = {
        text: "Eine Primzahl hat genau zwei verschiedene positive Teiler – 1 und sich selbst.",
      };
      const isPrim = mathUtils.isPrime;
      const start = randInt(0, 8) * 5;
      const prims = [];
      for (let i = start; i <= start + 10; i++) {
        if (isPrim(i)) prims.push(i);
      }
      recordQuality([start, start + 10], prims.join("|"), "primzahlen", prims);
      textDisplay = `Nenne alle Primzahlen von ${start} bis ${start + 10}.`;
      s = `Primzahlen ${start} - ${start + 10}: \\( \\quad ${prims.join(", ")}\\)`;
      answer = listAnswer(prims);
      break;
    }
    case "lineare_funktionen_zeichnen": {
      // Generiere eine zufällige lineare Funktion
      // Steigung m ≠ 0 (früher möglich → Nullstelle "Infinity") und eine ablesbare Nullstelle (ganz- oder halbzahlig, |x₀| ≤ 5).
      let m, b;
      for (let attempt = 0; ; attempt++) {
        b = randInt(-8, 8) / 2;
        if (b >= 2) m = randInt(-6, -2) / 2;
        else if (b <= -2) m = randInt(2, 6) / 2;
        else m = randIntWhere(-6, 6, (n) => n !== 0) / 2;
        const x0 = -b / m;
        if ((Number.isInteger(x0 * 2) && Math.abs(x0) <= 5) || attempt > 200)
          break;
      }

      const xIntercept = -b / m; // Nullstelle

      // Funktionsgleichung
      const mStr = formatUtils.formatCoefficient(m, "x", {
        format: printNumber,
      });
      const funcStr = `f(x) = ${formatUtils.appendSignedTerm(mStr, b, printNumber)}`;

      textDisplay = `Zeichne den Graphen und gib die Nullstelle an: \\( ${funcStr} \\)`;
      textPrint = `Zeichne und gib die Nullstelle an: \\( \\; ${funcStr} \\) ${karo(11, 20)}`;

      const x0 = formatUtils.formatNumber(xIntercept, { maxDecimals: 2 });
      s = `<div style="display:flex; justify-content: center; align-items:center; gap:20px;">
			<div style="min-width:180px;">
				<span>\\( ${funcStr} \\)</span><br><br>
				<span>Nst. \\( \\; x_0 = ${x0} \\)</span>
			</div>
			<div>${svgUtils.renderLinearGraph(m, b)}</div>
		</div>`;
      recordQuality([m, b], xIntercept, "linear", ["m=" + m, "b=" + b]);
      if (isQuizMode) {
        answer = numericAnswer(xIntercept);
      }
      break;
    }
    case "zahlengerade": {
      // Gemeinsamer Aufbau für Arbeitsblatt- und Quiz-Modus; nur die Fragestellung unterscheidet sich.
      const cleanFloat = (value) => Number(value.toFixed(6));
      let lineVariant;
      if (grade <= 6) lineVariant = "zero";
      else if (grade === 7) lineVariant = pick(["zero", "section"]);
      else lineVariant = pick(["zero", "section", "negative"]);
      const isZeroBasedLine = lineVariant === "zero";
      const isNegativeLine = lineVariant === "negative";
      const variantAllowsDecimals =
        grade >= 6 && !(grade === 8 && isNegativeLine);

      // Die Quiz-Variante lässt den Teilstrichabstand 1·10^k weg und erlaubt dafür 0,05.
      const tickBases = variantAllowsDecimals
        ? isQuizMode
          ? [2, 3, 4, 5]
          : [1, 2, 3, 4, 5]
        : [2, 3, 5];
      const tickFactors = variantAllowsDecimals
        ? isQuizMode
          ? [0.01, 0.05, 0.1, 0.5, 1, 5, 10, 50, 100]
          : [0.01, 0.1, 0.5, 1, 5, 10, 50, 100]
        : [1, 5, 10, 50, 100];
      const tickDistance = cleanFloat(pick(tickBases) * pick(tickFactors));
      const tickCount = randInt(5, 7);
      let startValue = 0;
      if (isNegativeLine)
        startValue = cleanFloat(randInt(-3, -1) * tickDistance);
      else if (!isZeroBasedLine)
        startValue = cleanFloat(randInt(1, 4) * tickDistance);
      const endValue = cleanFloat(startValue + tickDistance * (tickCount - 1));
      const getValueAt = (position) =>
        cleanFloat(startValue + position * tickDistance);
      const formatValue = (value) =>
        formatUtils.formatNumber(cleanFloat(value), { maxDecimals: 4 });

      const geometry = isQuizMode
        ? {
            viewBoxWidth: 520,
            viewBoxHeight: 100,
            axisY: 56,
            renderHeightCm: 2.2,
          }
        : {
            viewBoxWidth: 480,
            viewBoxHeight: 96,
            axisY: 52,
            renderHeightCm: 2,
          };
      const renderLine = (options = {}) =>
        svgUtils.renderNumberLine({
          tickCount,
          zeroBased: isZeroBasedLine,
          ...geometry,
          ...options,
        });
      // Bildschirm (groß) und Druck (11 cm breit)
      const renderBoth = (options = {}) => ({
        display: renderLine({ ...options, scale: 1.7 }),
        print: renderLine({ ...options, scale: 1, widthCm: 11 }),
      });
      const greenFor = (positions, value) =>
        positions.reduce((acc, pos) => {
          acc[pos] = value;
          return acc;
        }, {});

      // Zwei vorgegebene Beschriftungen (bei Zahlenstrahl ab 0 ist die erste die 0).
      const isEmptyZeroLine = !isQuizMode && isZeroBasedLine && chance(0.3);
      let givenPosA = isZeroBasedLine ? 0 : randInt(0, tickCount - 1);
      let givenPosB;
      if (isEmptyZeroLine) {
        givenPosB = tickCount - 1;
      } else if (isZeroBasedLine) {
        givenPosB = randInt(2, tickCount - 1);
      } else {
        do {
          givenPosB = randInt(0, tickCount - 1);
        } while (Math.abs(givenPosA - givenPosB) <= 1);
      }
      const taskLabels = {
        [givenPosA]: formatValue(getValueAt(givenPosA)),
        [givenPosB]: formatValue(getValueAt(givenPosB)),
      };
      const solutionLabels = {};
      const missingPositions = [];
      for (let i = 0; i < tickCount; i++) {
        solutionLabels[i] = formatValue(getValueAt(i));
        if (i !== givenPosA && i !== givenPosB) missingPositions.push(i);
      }

      if (isQuizMode) {
        // Quiz: Welche Zahl markiert der Pfeil?
        const targetPos = pick(missingPositions);
        const targetValue = getValueAt(targetPos);
        const lineTitle = isZeroBasedLine
          ? "dem Zahlenstrahl"
          : isNegativeLine
            ? "der Zahlengeraden"
            : "dem Zahlenstrahl-Abschnitt";
        const taskInstruction = `Welche Zahl ist durch den Pfeil auf ${lineTitle} markiert?`;
        const arrowMarker = {
          position: targetPos,
          positionType: "tick",
          style: "arrow",
          color: "#d32f2f",
        };
        const task = renderBoth({ labels: taskLabels, marker: arrowMarker });
        const solution = renderBoth({
          labels: solutionLabels,
          labelColors: { [targetPos]: "#2e7d32" },
          labelWeights: { [targetPos]: "700" },
          marker: arrowMarker,
        });
        const solutionHead = `Gesuchte Zahl: \\( \\mathbf{${formatValue(targetValue)}} \\)<br>`;
        textDisplay = `${taskInstruction}<br>${task.display}`;
        textPrint = `${taskInstruction} ${blank(2)}<br>${task.print}`;
        s =
          `<span class="number-line-solution-display">${solutionHead}${solution.display}</span>` +
          `<span class="number-line-solution-print">${solutionHead}${solution.print}</span>`;
        answer = numericAnswer(targetValue);
      } else {
        // Arbeitsblatt: Zahlenstrahl vervollständigen – oder (30 %) eine Zahl auf leerem Zahlenstrahl markieren
        let targetValue = null;
        if (isEmptyZeroLine) {
          const targetDecimals =
            endValue < 10 && !Number.isInteger(tickDistance) ? 1 : 0;
          let attempts = 0;
          do {
            targetValue = Number(
              (endValue * (0.05 + Math.random() * 0.9)).toFixed(targetDecimals),
            );
            attempts++;
          } while (
            (targetValue <= endValue * 0.05 ||
              targetValue >= endValue * 0.95) &&
            attempts < 100
          );
          if (targetValue <= endValue * 0.05 || targetValue >= endValue * 0.95)
            targetValue = cleanFloat(endValue / 2);
        }
        const lineTitle = isZeroBasedLine
          ? "den Zahlenstrahl"
          : isNegativeLine
            ? "die Zahlengerade"
            : "den Zahlenstrahl-Abschnitt";
        const given = [getValueAt(givenPosA), getValueAt(givenPosB)];
        recordQuality(
          given,
          targetValue ?? missingPositions.map(getValueAt).join("|"),
          isEmptyZeroLine ? "markieren" : lineVariant,
          ["abstand=" + tickDistance],
        );
        if (!isEmptyZeroLine) punkte = 2;
        const taskInstruction = isEmptyZeroLine
          ? `Markiere die Zahl \\( ${formatValue(targetValue)} \\) auf dem Zahlenstrahl:`
          : `Vervollständige ${lineTitle}:`;
        const task = renderBoth({
          labels: taskLabels,
          showIntermediateTicks: !isEmptyZeroLine,
        });
        const solution = renderBoth({
          labels: solutionLabels,
          labelColors: greenFor(missingPositions, "#2e7d32"),
          labelWeights: greenFor(missingPositions, "700"),
          marker:
            targetValue === null
              ? null
              : {
                  position: targetValue / endValue,
                  positionType: "ratio",
                  style: "pointer",
                  color: "#2e7d32",
                  label: formatValue(targetValue),
                },
        });
        textDisplay = `${taskInstruction}<br>${task.display}`;
        textPrint = `${taskInstruction}<br>${task.print}`;
        s = `<span class="number-line-solution-display">${solution.display}</span><span class="number-line-solution-print">${solution.print}</span>`;
      }
      break;
    }
    case "baumdiagramme": {
      const zuruecklegen = chance(0.5);
      let anzahl;
      if (isCalculatorMode) {
        anzahl = Array.from({ length: randInt(2, 3) }, () => randInt(3, 10));
      } else {
        // Zwei Einzelkugeln lassen bei drei Farben genau sieben Pfade übrig.
        const bestaende =
          zuruecklegen || chance(0.5)
            ? [
                [1, 2],
                [1, 3],
                [1, 4],
                [2, 2],
                [2, 3],
                [2, 4],
              ]
            : [
                [1, 1, 2],
                [1, 1, 3],
              ];
        anzahl = fisherYatesShuffle(pick(bestaende));
      }
      const farben = fisherYatesShuffle([
        ["Rot", "#d62728"],
        ["Blau", "#1f77b4"],
        chance(0.5) ? ["Grün", "#2ca02c"] : ["Gelb", "#facc15"],
        ["Orange", "#ff8c00"],
      ]).slice(0, anzahl.length);
      const ergebnisse = farben.map(([name], i) => ({
        name,
        anzahl: anzahl[i],
      }));
      const liste = ergebnisse.map(({ name, anzahl }) => {
        const farbe = name === "Orange" ? "orange" : name.toLowerCase() + "e";
        return `${anzahl} ${farbe} ${anzahl === 1 ? "Kugel" : "Kugeln"}`;
      });
      const art = zuruecklegen ? "mit" : "ohne";
      textDisplay = `Eine Urne enthält ${liste.slice(0, -1).join(", ")} und ${liste.at(-1)}. Es werden nacheinander zwei Kugeln ${art} Zurücklegen gezogen.<br>Zeichne ein vollständig beschriftetes und berechnetes Baumdiagramm.`;
      if (isCalculatorMode) {
        textDisplay +=
          "<br>Gib jede Pfadwahrscheinlichkeit als Bruch und als Dezimalzahl mit zwei Nachkommastellen an.";
      }
      const versuch = MTGProbabilitySolver.berechne("urne", {
        ergebnisse,
        zuege: 2,
        zuruecklegen,
      });
      textPrint =
        textDisplay + space((versuch.pfade.length * 0.8 + 0.4).toFixed(1));
      s = MTGTreeRenderer.zeichneAlsTexSvg(versuch, {
        farben: farben.map(([, farbe]) => farbe),
        stufenabstand: 135,
        rechenbreite: isCalculatorMode ? 330 : 245,
        dezimal: isCalculatorMode,
        gekuerzt: true,
      });
      break;
    }
    case "wahrscheinlichkeiten": {
      const mode = randInt(0, 4);
      let taskStr, resStr, answerValue;

      if (mode === 0) {
        const farben = ["rote", "blaue", "grüne", "gelbe"];
        let w = fisherYatesShuffle(farben);
        let n1 = randInt(3, 9);
        let n2 = randInt(3, 9);
        let n3 = randInt(3, 9);
        taskStr = `Eine Urne enthält ${n1} ${w[0]}, ${n2} ${w[1]} und ${n3} ${w[2]} Kugeln.`;
        const gesamt = n1 + n2 + n3;
        answerValue = n1 / gesamt;
        const farbeSubst = w[0].charAt(0).toUpperCase() + w[0].slice(1, -1);
        taskStr += ` Nenne die Wahrscheinlichkeit, eine ${w[0]} Kugel zu ziehen?`;
        resStr = `P(${farbeSubst}) = \\( ${formatUtils.formatFraction(n1, gesamt)} \\)`;
      } else if (mode === 1) {
        // --- TYP: RELATIVE HÄUFIGKEIT (KONTEXT-SPEZIFISCH) ---
        const szenarien = [
          { txt: "Basketball: Von", einheit: "Würfen wurden", e: "getroffen" },
          {
            txt: "Qualitätskontrolle: Von",
            einheit: "Bauteilen sind",
            e: "defekt",
          },
          { txt: "Umfrage: Von", einheit: "Personen antworten", e: 'mit "Ja"' },
          { txt: "Torwart: Von", einheit: "Schüssen werden", e: "gehalten" },
        ];
        const sz = pick(szenarien);
        let gesamt = pick([10, 20, 25, 40, 50]);
        let treffer = Math.floor((gesamt * randInt(2, 9)) / 10 + 1e-9);
        answerValue = treffer / gesamt;

        taskStr = `${sz.txt} ${gesamt} ${sz.einheit} ${treffer} ${sz.e}.<br>Nenne die relative Häufigkeit in %.`;
        let prozent = (treffer / gesamt) * 100;
        resStr = `h = \\( ${formatUtils.formatFraction(treffer, gesamt)} \\) = ${printNumber(prozent)} %`;
      } else if (mode === 2) {
        // --- TYP: 12-SEITIGER WÜRFEL (D12) ---
        let subMode = randInt(0, 2);
        let ereignis, guenstige;

        if (subMode === 0) {
          ereignis = "eine Primzahl";
          taskStr = `Nenne die Wahrscheinlichkeit für ${ereignis} bei einem 12-seitigen Spielwürfel?`;
          answerValue = 5 / 12;
          resStr = `P(Primzahl) = \\( \\dfrac{5}{12} \\)`;
        } else if (subMode === 1) {
          let limit = randInt(7, 10);
          ereignis = `eine Zahl größer als ${limit}`;
          let count = 12 - limit;
          taskStr = `Nenne die Wahrscheinlichkeit für ${ereignis} bei einem 12-seitigen Spielwürfel?`;
          answerValue = count / 12;
          resStr = `P(x > ${limit}) = \\( ${formatUtils.formatFraction(count, 12)} \\)`;
        } else {
          // Würfeln: Teilbarkeit durch 3, 4 oder 5
          let auswahl = [3, 4, 5][randInt(0, 2)];
          let treffer, gekuerzt;

          if (auswahl === 3) {
            treffer = 4; // {3, 6, 9, 12}
            gekuerzt = "\\dfrac{1}{3}";
          } else if (auswahl === 4) {
            treffer = 3; // {4, 8, 12}
            gekuerzt = "\\dfrac{1}{4}";
          } else {
            treffer = 2; // {5, 10}
            gekuerzt = "\\dfrac{1}{6}";
          }

          let ereignis = `eine durch ${auswahl} teilbare Zahl`;
          taskStr = `Nenne die Wahrscheinlichkeit für ${ereignis} bei einem 12-seitigen Spielwürfel?`;
          answerValue = treffer / 12;
          resStr = `P(durch ${auswahl} teilbar) = \\( ${formatUtils.formatFraction(treffer, 12)} = ${gekuerzt}\\) `;
        }
      } else if (mode === 3) {
        // --- TYP: GLÜCKSRAD (2 Farben, zweimal drehen) ---
        const farben = ["rote", "blaue", "grüne", "gelbe"];
        let w = fisherYatesShuffle(farben);
        let f1 = w[0]; // Die gesuchte Farbe (z.B. "rote")
        let f2 = w[1]; // Die andere Farbe

        let n1 = randInt(2, 5); // Felder Farbe 1
        let n2 = randInt(2, 5); // Felder Farbe 2
        let gesamt = n1 + n2;
        answerValue = (n1 / gesamt) * (n1 / gesamt);

        // Grammatik-Anpassung für die Farbe im Satz (Substantiviert)
        let f1Subst = f1.charAt(0).toUpperCase() + f1.slice(1, -1); // "rote" -> "Rot"

        taskStr = `Ein Glücksrad hat ${n1} ${f1} und ${n2} ${f2} gleich große Felder. Nenne die Wahrscheinlichkeit, dass 2-mal in Folge ${f1Subst} gedreht wird.`;

        // Berechnung: (n1/gesamt) * (n1/gesamt)
        let zaehler = n1 * n1;
        let nenner = gesamt * gesamt;

        // Lösungsweg mit Pfadregel
        resStr = `P(${f1Subst}, ${f1Subst}) = \\( ${formatUtils.formatFraction(n1, gesamt)} \\cdot ${formatUtils.formatFraction(n1, gesamt)} = ${formatUtils.formatFraction(zaehler, nenner)} \\)`;
      } else if (mode === 4) {
        // --- TYP: 2 WÜRFEL - AUGENSUMME ---
        const target = randInt(2, 12);
        let count = 0;
        for (let a = 1; a <= 6; a++) {
          for (let b = 1; b <= 6; b++) {
            if (a + b === target) count++;
          }
        }

        const num = count;
        const den = 36;
        answerValue = num / den;
        const frac =
          den === 1 ? String(num) : formatUtils.formatFraction(num, den);
        taskStr = `Zwei Würfel werden geworfen.<br>Nenne die Wahrscheinlichkeit für die Augensumme ${target}.`;
        resStr = `P(Summe = ${target}) = \\( ${frac} \\)`;
      }
      textDisplay = taskStr;
      s = `${resStr}`;
      if (isQuizMode) {
        answer = probabilityAnswer(answerValue);
      }
      break;
    }
    case "funktionen": {
      const subType = isQuizMode ? randInt(0, 1) : randInt(0, 2); // Wertetabelle hat keine Quiz-Antwort
      const isLinear = randInt(0, 1) === 0;
      const m = rnd(-8, 8) / 2;
      const b = rnd(-5, 5);

      let funcStr;
      let calcF;
      if (isLinear) {
        calcF = (x) => m * x + b;
        const linearTerm = formatUtils.formatCoefficient(m, "x", {
          format: printNumber,
        });
        funcStr = `f(x) = ${formatUtils.appendSignedTerm(linearTerm, b, printNumber)}`;
      } else {
        const quadType = randInt(0, 1);
        if (quadType === 0) {
          calcF = (x) => x * x + b;
          funcStr = `f(x) = ${formatUtils.appendSignedTerm("x^2", b, printNumber)}`;
        } else {
          const a = randInt(2, 4) * (randInt(0, 1) === 0 ? 1 : -1);
          calcF = (x) => a * x * x;
          funcStr = `f(x) = ${printNumber(a)}x^2`;
        }
      }
      switch (subType) {
        case 0: {
          const xVal = randInt(-4, 4);
          const rhs = funcStr.replace("f(x) = ", "");
          textDisplay = `Berechne bei der Funktion \\( ${funcStr} \\) den Funktionswert zum Argument \\( ${printNumber(xVal)} \\).`;
          s = `\\( f(${printNumber(xVal)}) = ${formatUtils.substituteValue(rhs, "x", xVal)} = ${printNumber(calcF(xVal))} \\)`;
          answer = numericAnswer(calcF(xVal));
          break;
        }
        case 1: {
          const px = randInt(-4, 4);
          const py = calcF(px);
          const rhs = funcStr.replace("f(x) = ", "");
          textDisplay = `\\( P(\\;${printNumber(px)} \\;|\\; y\\;) \\) liegt auf \\( ${funcStr} \\).<br>Bestimme \\( y \\).`;
          s = `\\( y = f(${printNumber(px)}) = ${formatUtils.substituteValue(rhs, "x", px)} = ${printNumber(py)} \\)`;
          answer = numericAnswer(py);
          break;
        }
        default: {
          const xValues = [-2, -1, 0, 1, 2];
          textDisplay = `Fülle die Wertetabelle für \\( ${funcStr} \\) aus.<br>${htmlUtils.buildValueTable(xValues, calcF)}`;
          textPrint = `Fülle die Wertetabelle für \\( ${funcStr} \\) aus.<br>${htmlUtils.buildValueTable(xValues, calcF, { centered: false })}`;
          s = `${htmlUtils.buildValueTable(xValues, calcF, { filled: true })}<br>Kontrolle: Trage z. B. die Punkte \\( P(-1|${printNumber(calcF(-1))}) \\), \\( Q(0|${printNumber(calcF(0))}) \\) und \\( R(1|${printNumber(calcF(1))}) \\) in das Koordinatensystem ein.`;
          break;
        }
      }
      break;
    }
    case "statistik": {
      let n = randInt(5, 6);
      let data, sum, mean, modeVal;
      do {
        data = [];
        const used = new Set();
        modeVal = randInt(1, 9);
        data.push(modeVal, modeVal);
        used.add(modeVal);
        while (data.length < n - 1) {
          const num = randInt(1, 12);
          if (!used.has(num)) {
            data.push(num);
            used.add(num);
          }
        }
        const currentSum = data.reduce((a, b) => a + b, 0);
        const targetRemainder = n === 6 && chance(0.5) ? 3 : 0;
        const diff = (targetRemainder - (currentSum % n) + n) % n;
        let lastVal = diff;
        while (used.has(lastVal) || lastVal === 0) {
          lastVal += n;
        }
        data.push(lastVal);
        sum = currentSum + lastVal;
        mean = formatUtils.toDecimalComma(sum / n);
        if (lastVal <= 13 && (sum % n === 0 || (n === 6 && sum % n === 3))) {
          break;
        }
      } while (true);
      data = fisherYatesShuffle(data);
      const sortedData = [...data].sort((a, b) => a - b);
      if (data.every((value, index) => value === sortedData[index])) {
        const swapIndex = sortedData.findIndex(
          (value, index) => index > 0 && value !== sortedData[index - 1],
        );
        [data[swapIndex - 1], data[swapIndex]] = [
          data[swapIndex],
          data[swapIndex - 1],
        ];
      }
      const displayData = data;
      const taskType = randInt(0, 3);
      let taskName, loesung, resultValue;
      switch (taskType) {
        case 0:
          taskName = "das arithmetische Mittel";
          resultValue = sum / n;
          loesung = isQuizMode
            ? `Summe = ${sum}<br>arithmetisches Mittel = ${sum} : ${n} = ${mean}`
            : `${sortedData.join(" + ")} = ${sum}<br>arithmetische Mittel = ${sum} : ${n} = ${mean}`;
          break;
        case 1:
          taskName = "den Zentralwert (Median)";
          if (n === 5) {
            resultValue = sortedData[2];
            loesung = `geordnete Liste: ${sortedData.join(", ")}<br>Zentralwert (Median) = ${resultValue}`;
          } else {
            resultValue = (sortedData[2] + sortedData[3]) / 2;
            loesung = `geordnete Liste: ${sortedData.join(", ")}<br>Zentralwert = (${sortedData[2]} + ${sortedData[3]}) : 2 = ${formatUtils.toDecimalComma(resultValue)}`;
          }
          break;
        case 2:
          taskName = "den Modalwert";
          resultValue = modeVal;
          loesung = isQuizMode
            ? `Modalwert = ${modeVal}`
            : `${displayData.join(", ")}<br>Modalwert = ${modeVal}`;
          break;
        default:
          taskName = "die Spannweite";
          resultValue = sortedData[n - 1] - sortedData[0];
          loesung = isQuizMode
            ? `Spannweite = ${sortedData[n - 1]} - ${sortedData[0]} = ${resultValue}`
            : `${displayData.join(", ")}<br>Spannweite = ${sortedData[n - 1]} - ${sortedData[0]} = ${resultValue}`;
          break;
      }
      textPrint = `Bestimme ${taskName}: \\( \\quad ${displayData.join(", ")} \\)`;
      textDisplay = `Bestimme ${taskName}: <br>${displayData.join(", ")}`;
      recordQuality(sortedData, resultValue, taskName);
      s = loesung;
      answer = numericAnswer(resultValue);
      break;
    }
    case "winkelsaetze": {
      const typ = pick(["parallelen", "geradenkreuzung", "dreieck"]);
      const parallel = typ === "parallelen";
      const triangle = typ === "dreieck";
      const keys = MTGLineSolver.typen[typ].felder;
      const target = pick(keys);
      const given = {};
      const minAngle = 50;
      if (triangle) {
        // Pro übriger Ecke einen Winkel wählen und für die Zielecke mindestens 50° lassen.
        const corners = ["1", "2", "3"].filter((n) => !target.endsWith(n));
        const first = randInt(minAngle, 180 - 2 * minAngle);
        const angles = [first, randInt(minAngle, 180 - minAngle - first)];
        corners.forEach((n, i) => {
          const key = pick(keys.filter((k) => k.endsWith(n)));
          given[key] = /^(beta|delta)/.test(key) ? 180 - angles[i] : angles[i];
        });
      } else {
        const key = pick(
          keys.filter((k) =>
            parallel
              ? k.endsWith("Strich") !== target.endsWith("Strich")
              : k !== target,
          ),
        );
        given[key] = randIntWhere(minAngle, 180 - minAngle, (n) => n !== 90);
      }
      const result = MTGLineSolver.berechne(typ, given, {
        formelsatz: "tex",
        loesungFuer: [target],
      });
      const zielsymbol = result.groessen.find(
        (g) => g.schluessel === target,
      ).symbol;
      const sketch = geoUtils.zeichneFigurAlsSvg(
        "MTGLineRenderer",
        result,
        {
          beschriftungen: Object.fromEntries(
            keys.map((key) => [key, key in given || key === target]),
          ),
          ansicht: triangle
            ? { rand: 20 }
            : { breite: 640, hoehe: parallel ? 280 : 245 },
          ...(triangle
            ? { dreieckslaenge: 180, dreiecksueberstand: 0.5 }
            : parallel
              ? {
                  parallelenabstand: 120,
                  parallelenlaenge: 500,
                  schnittgeradenbeschriftung: false,
                }
              : { grundgeradenlaenge: 480, schnittgeradenlaenge: 230 }),
          zeichnungsversatz: { aktiv: true, seed: randInt(1, 2147483647) },
          zeige: { werte: true, berechneteWerte: false, ecken: !triangle },
          einzelnamen: Object.fromEntries(
            Object.keys(given).map((key) => [key, false]),
          ),
          // Gradangaben und gesuchten Winkel innerhalb des Bogens zentrieren.
          winkelbeschriftung: Object.fromEntries(
            [...Object.keys(given), target].map((key) => [
              key,
              { abstand: "innen" },
            ]),
          ),
          stil: { schriftgroesse: 22, linienbreite: 2, labelDeckkraft: 0 },
        },
        "20rem",
        { mathJax: true },
      );
      if (!sketch) throw new Error("Winkelskizze konnte nicht erzeugt werden.");
      textDisplay = `Berechne \\(${MTGSolverBase.texAusHtml(zielsymbol)}\\).${sketch}`;
      s = result.kurzschritte
        .flatMap((step) =>
          step.elemente
            .filter((item) => item.typ === "gleichung")
            .map(
              ({ schluessel }) =>
                `${result.saetze[schluessel]}<br>${result.kurzLoesungsweg[schluessel]}`,
            ),
        )
        .join("<br>");
      answer = numericAnswer(result[target], { unit: "°", unitOptional: true });
      taskHelp = {
        text: triangle
          ? "Innenwinkel: \\(\\alpha_1+\\alpha_2+\\alpha_3=180^\\circ\\)."
          : parallel
            ? "Suche ein Stufenwinkelpaar, z. B. \\(\\alpha=\\alpha'\\)."
            : "Nebenwinkel: \\(\\alpha+\\beta=180^\\circ\\).",
      };
      break;
    }
    case "winkel": {
      // Ein gemeinsamer Aufgabenpool: das Quiz nimmt nur die Aufgaben mit Zahlenantwort.
      const mode = pick(
        isQuizMode
          ? ["uhr", "kreis", "dreieck"]
          : ["uhr", "kreis", "winkelart", "winkel", "dreieck", "dreiecksart"],
      );

      if (mode === "uhr") {
        // 0:00 und 12:00 ergeben 0° bzw. 360° und werden nicht gefragt.
        const displayHour = randIntWhere(1, 23, (h) => h % 12 !== 0);
        const stepCount = Math.min(displayHour % 12, 12 - (displayHour % 12));
        const smallerAngle = stepCount * 30;
        const largerAngle = 360 - smallerAngle;
        textDisplay = `Welche Winkel bilden die Uhr-Zeiger um ${displayHour}:00 Uhr?`;
        s =
          smallerAngle === largerAngle
            ? `${displayHour}:00 Uhr ➝ ${smallerAngle}°`
            : `${displayHour}:00 Uhr ➝ ${smallerAngle}° und ${largerAngle}°`;
        recordQuality([displayHour], smallerAngle, mode, [largerAngle]);
        answer = {
          ...answerUtils.either(smallerAngle, largerAngle),
          unit: "°",
          unitOptional: true,
        };
      } else if (mode === "kreis") {
        const p = pick([5, 10, 20, 25, 30, 40, 50, 60, 75, 80]);
        const result = (p / 100) * 360;
        textDisplay = `Welchen Winkel haben ${p} % in einem Kreisdiagramm?`;
        s = `10 % ≙ 36° &#x2192; ${p} % ≙ ${result}°`;
        recordQuality([p], result, mode);
        answer = numericAnswer(result, { unit: "°", unitOptional: true });
      } else if (mode === "winkelart") {
        const pools = [
          { min: 1, max: 89, name: "spitzen Winkel" },
          { val: 90, name: "rechten Winkel" },
          { min: 91, max: 179, name: "stumpfen Winkel" },
          { val: 180, name: "gestreckten Winkel" },
          { min: 181, max: 359, name: "überstumpfen Winkel" },
        ];
        const choice = pick(pools);
        const nominative = choice.name.replace("en ", "er ");
        recordQuality(
          choice.val === undefined ? [choice.min, choice.max] : [choice.val],
          choice.val ?? choice.name,
          mode,
          [choice.name],
        );
        textDisplay = `Zeichne einen ${choice.name}.`;
        textPrint = `Zeichne einen ${choice.name}.${space(2.5)}`;
        s =
          choice.val !== undefined
            ? `${nominative}: ${choice.val}°`
            : `${nominative}: ${choice.min}° bis ${choice.max}°`;
      } else if (mode === "winkel") {
        const grad = chance(0.5) ? randInt(15, 50) : randInt(130, 230);
        let art = "spitzer Winkel (kleiner als 90°)";
        if (grad > 90 && grad < 180)
          art = "stumpfer Winkel (zwischen 90° und 180°)";
        else if (grad > 180) art = "überstumpfer Winkel (größer als 180°)";
        else if (grad === 180) art = "gestreckter Winkel (180?)";
        recordQuality([grad], grad, mode, [art]);
        textDisplay = `Zeichne den Winkel \\(\\alpha\\) = ${grad}°.`;
        textPrint = `Zeichne den Winkel \\(\\alpha\\) = ${grad}°.${space(2.5)}`;
        s = `Kontrolle mit dem Geodreieck: \\(\\alpha\\) = ${grad}° – ${art}`;
      } else if (mode === "dreieck") {
        const a = rnd(25, 45),
          b = rnd(61, 129);
        textPrint = `Dreieck mit Winkeln \\( \\alpha = ${a}° \\) und \\( \\beta = ${b}°. \\quad \\gamma = \\) ${blank(1.5)} `;
        textDisplay = `Dreieck mit Winkeln \\( \\alpha = ${a}° \\) und \\( \\beta = ${b}°\\). Winkel \\(\\gamma \\)?`;
        s = `\\( \\gamma = 180° - ${a}° - ${b}° = ${highlight(180 - a - b)}° \\)`;
        recordQuality([a, b], 180 - a - b, mode);
        answer = numericAnswer(180 - a - b, { unit: "°", unitOptional: true });
      } else {
        const definitions = {
          spitzwinkliges: "Alle Winkel kleiner als 90°.",
          stumpfwinkliges: "Ein Winkel größer als 90°.",
          gleichschenkliges: "Zwei Seiten gleich lang.",
          gleichseitiges: "Alle Seiten gleich lang.",
        };
        const type = pick(Object.keys(definitions));
        recordQuality([], type, mode);
        textDisplay = `Zeichne ein ${type} Dreieck.`;
        textPrint = `Zeichne ein ${type} Dreieck.${space(2.5)}`;
        s = `Kontrolle: ${definitions[type]}`;
      }
      break;
    }
    case "dreiecke_zeichnen": {
      // Permutation bleibt: Zuordnung von Seiten-/Winkelnamen wird zufaellig gemischt.
      const p = fisherYatesShuffle([0, 1, 2]);

      const Tri =
        typeof require === "function"
          ? require("../js/solver/triangle-solver.js")
          : typeof MTGTriangleSolver !== "undefined"
            ? MTGTriangleSolver
            : null;
      if (!Tri) throw new Error("triangle-solver.js nicht geladen");
      const SK = ["a", "b", "c"];
      const AK = ["alpha", "beta", "gamma"];

      const type = randInt(0, 3); // 0: SSS, 1: SWS, 2: WSW, 3: SsW
      const kongruenzsatz = ["SSS", "SWS", "WSW", "SsW"][type];
      // Länge in cm mit genau einer Nachkommastelle (nie ganzzahlig), Grenzen in Zehntel
      const pickDecNoZeroTenth = (minTenths, maxTenths) =>
        trueDec(minTenths / 10, maxTenths / 10, 1);

      let givenStr = "";
      let givenSides = [false, false, false];
      let givenAngles = [false, false, false];
      let s1, s2, s3, a1, a2, a3, triangleHeight;
      const loeseUndLies = (masse, gegeben) => {
        try {
          const loesung = Tri.berechne("dreieck", masse, { rundung: "exakt" })
            .loesungen[0];
          // Solver-Format: Maße stehen unter `masse` (ältere Solver lieferten sie flach im Ergebnis)
          const sol = loesung.masse || loesung;
          const grundseitenIndex = [0, 1, 2]
            .filter((i) => gegeben[i])
            .reduce((max, i) => (sol[SK[i]] > sol[SK[max]] ? i : max));
          return {
            s1: sol[SK[p[0]]],
            s2: sol[SK[p[1]]],
            s3: sol[SK[p[2]]],
            a1: Math.round(sol[AK[p[0]]]),
            a2: Math.round(sol[AK[p[1]]]),
            a3: Math.round(sol[AK[p[2]]]),
            triangleHeight: [sol.ha, sol.hb, sol.hc][grundseitenIndex] || 0,
          };
        } catch (e) {
          return null;
        }
      };
      const buildGivenStr = () => {
        const parts = [];
        if (givenSides[0])
          parts.push(`a=${formatTenths(resS[0])}\\,\\text{cm}`);
        if (givenSides[1])
          parts.push(`b=${formatTenths(resS[1])}\\,\\text{cm}`);
        if (givenSides[2])
          parts.push(`c=${formatTenths(resS[2])}\\,\\text{cm}`);
        if (givenAngles[0]) parts.push(`\\alpha=${resA[0]}^\\circ`);
        if (givenAngles[1]) parts.push(`\\beta=${resA[1]}^\\circ`);
        if (givenAngles[2]) parts.push(`\\gamma=${resA[2]}^\\circ`);
        return parts.length ? `\\( ${parts.join("; \\; \\; ")} \\; \\)` : "";
      };

      if (type === 0) {
        // SSS
        for (let attempt = 0; ; attempt++) {
          if (attempt > 2000)
            throw new Error("kongruenz: keine passende Aufgabe gefunden");
          s1 = pickDecNoZeroTenth(31, 69);
          s2 = pickDecNoZeroTenth(31, 69);
          const minS3 = Math.abs(s1 - s2) + 1.5;
          const maxS3 = Math.min(s1 + s2 - 1.5, 10);
          const minS3Tenths = Math.ceil(minS3 * 10);
          const maxS3Tenths = Math.floor(maxS3 * 10);
          if (minS3Tenths > maxS3Tenths) continue;
          s3 = pickDecNoZeroTenth(minS3Tenths, maxS3Tenths);
          givenSides = [true, true, true];
          const loesung = loeseUndLies(
            {
              [SK[p[0]]]: s1,
              [SK[p[1]]]: s2,
              [SK[p[2]]]: s3,
            },
            givenSides,
          );
          if (!loesung) continue;
          ({ s1, s2, s3, a1, a2, a3, triangleHeight } = loesung);
          if (!(
            Math.max(s1, s2, s3) > 9 ||
            triangleHeight > 4 ||
            triangleHeight < 2
          ))
            break;
        }
      } else if (type === 1) {
        // SWS
        for (let attempt = 0; ; attempt++) {
          if (attempt > 2000)
            throw new Error("kongruenz: keine passende Aufgabe gefunden");
          givenSides = [false, false, false];
          givenAngles = [false, false, false];
          s1 = pickDecNoZeroTenth(31, 69);
          s2 = pickDecNoZeroTenth(31, 69);
          a3 = randInt(25, 125);
          givenSides[p[0]] = true;
          givenSides[p[1]] = true;
          givenAngles[p[2]] = true;
          const loesung = loeseUndLies(
            {
              [SK[p[0]]]: s1,
              [SK[p[1]]]: s2,
              [AK[p[2]]]: a3,
            },
            givenSides,
          );
          if (!loesung) continue;
          ({ s1, s2, s3, a1, a2, a3, triangleHeight } = loesung);
          if (!(
            Math.max(s1, s2, s3) > 9 ||
            a2 <= 0 ||
            triangleHeight > 4 ||
            triangleHeight < 2
          ))
            break;
        }
      } else if (type === 2) {
        // WSW
        for (let attempt = 0; ; attempt++) {
          if (attempt > 2000)
            throw new Error("kongruenz: keine passende Aufgabe gefunden");
          givenSides = [false, false, false];
          givenAngles = [false, false, false];
          s3 = pickDecNoZeroTenth(31, 69);
          a1 = randInt(25, 50);
          a2 = randInt(90, 120);
          a3 = 180 - a1 - a2;
          givenSides[p[2]] = true;
          givenAngles[p[0]] = true;
          givenAngles[p[1]] = true;
          const loesung = loeseUndLies(
            {
              [SK[p[2]]]: s3,
              [AK[p[0]]]: a1,
              [AK[p[1]]]: a2,
            },
            givenSides,
          );
          if (!loesung) continue;
          ({ s1, s2, s3, a1, a2, a3, triangleHeight } = loesung);
          if (!(
            a3 < 10 ||
            Math.max(s1, s2, s3) > 9 ||
            triangleHeight > 4 ||
            triangleHeight < 2
          ))
            break;
        }
      } else {
        // SsW
        for (let attempt = 0; ; attempt++) {
          if (attempt > 2000)
            throw new Error("kongruenz: keine passende Aufgabe gefunden");
          givenSides = [false, false, false];
          givenAngles = [false, false, false];
          s1 = pickDecNoZeroTenth(51, 69);
          s2 = pickDecNoZeroTenth(31, 49);
          a1 = randInt(25, 110);
          givenSides[p[0]] = true;
          givenSides[p[1]] = true;
          givenAngles[p[0]] = true;
          const loesung = loeseUndLies(
            {
              [SK[p[0]]]: s1,
              [SK[p[1]]]: s2,
              [AK[p[0]]]: a1,
            },
            givenSides,
          );
          if (!loesung) continue;
          ({ s1, s2, s3, a1, a2, a3, triangleHeight } = loesung);
          if (!(
            !Number.isFinite(s3) ||
            a3 < 10 ||
            Math.max(s1, s2, s3) > 9 ||
            triangleHeight > 4 ||
            triangleHeight < 2
          ))
            break;
        }
      }

      const resS = [],
        resA = [];
      resS[p[0]] = s1;
      resS[p[1]] = s2;
      resS[p[2]] = s3;
      resA[p[0]] = a1;
      resA[p[1]] = a2;
      resA[p[2]] = a3;

      givenStr = buildGivenStr();

      const reservedHeight = Number(triangleHeight + 0.5).toFixed(1);
      const gegebeneSeiten = SK.filter((_, i) => givenSides[i]);
      const untereSeite =
        kongruenzsatz === "SsW"
          ? gegebeneSeiten.reduce((kurz, key) =>
              resS[SK.indexOf(key)] < resS[SK.indexOf(kurz)] ? key : kurz,
            )
          : gegebeneSeiten.reduce((lang, key) =>
              resS[SK.indexOf(key)] > resS[SK.indexOf(lang)] ? key : lang,
            );
      const eckendrehung = { c: 0, a: 1, b: 2 }[untereSeite];

      textDisplay = `Skizziere eine Planfigur, zeichne und beschrifte das Dreieck und miss die fehlenden Größen: <br>${givenStr}`;
      textPrint = `Skizziere eine Planfigur, zeichne und beschrifte das Dreieck und miss die fehlenden Größen: <br>${givenStr}${space(reservedHeight)}`;
      // Lösungsskizze: gegebene Größen grün, berechnete blau; Längen auf 1 Stelle, Winkel ganzzahlig (wie im Text)
      const skizze = geoUtils.zeichneFigurAlsSvg(
        "MTGTriangleRenderer",
        {
          figur: "dreieck",
          typ: "dreieck",
          masse: {
            a: resS[0],
            b: resS[1],
            c: resS[2],
            alpha: resA[0],
            beta: resA[1],
            gamma: resA[2],
          },
          gegeben: Object.fromEntries([
            ...SK.filter((_, i) => givenSides[i]).map((k) => [k, true]),
            ...AK.filter((_, i) => givenAngles[i]).map((k) => [k, true]),
          ]),
          einheit: { laenge: "cm" },
        },
        {
          stellen: 1,
          zeige: { werte: false, rechteWinkelbeschriftung: false },
          hilfslinien: { ha: false, hb: false, hc: false },
          ansicht: { breite: 480, hoehe: 320, rand: 30 },
          eckendrehung,
          seitenbeschriftung: "waagerecht",
          hervorhebung: "keine",
          farben: {
            text: "#000000",
            linie: "#000000",
            flaeche: "none",
            hilfslinie: "#000000",
            rechtwinkelpunkt: "#000000",
          },
          winkelbeschriftung: {
            alpha: { position: 0.5, abstand: 25 },
            beta: { position: 0.5, abstand: 25 },
            gamma: { position: 0.5, abstand: 25 },
          },
          hervorhebungen: { figur: { flaeche: "none" } },
          stil: {
            labelDeckkraft: 0.5,
            schriftgroesse: 18,
            schriftgewicht: 500,
            winkelradius: 45,
          },
        },
        "300px",
        { mathJax: true },
      );
      const planfigur = geoUtils.zeichneFigurAlsSvg(
        "MTGTriangleRenderer",
        {
          figur: "dreieck",
          typ: "dreieck",
          masse: { a: 2, b: 2, c: 2 },
          gegeben: Object.fromEntries([
            ...SK.filter((_, i) => givenSides[i]).map((k) => [k, true]),
            ...AK.filter((_, i) => givenAngles[i]).map((k) => [k, true]),
          ]),
          einheit: { laenge: "cm" },
        },
        {
          stellen: 1,
          zeige: {
            seiten: true,
            winkel: true,
            ecken: true,
            werte: false,
            berechneteWerte: false,
            bezeichnungen: true,
            rechteWinkelbeschriftung: false,
          },
          hilfslinien: { ha: false, hb: false, hc: false },
          ansicht: { breite: 240, hoehe: 180, rand: 42 },
          eckendrehung,
          seitenbeschriftung: "waagerecht",
          hervorhebung: "rolle",
          farben: {
            gegeben: "#b42318",
            berechnet: "#000000",
            text: "#000000",
            linie: "#000000",
            flaeche: "none",
            hilfslinie: "#000000",
            rechtwinkelpunkt: "#000000",
          },
          winkelbeschriftung: {
            alpha: { position: 0.5, abstand: 20 },
            beta: { position: 0.5, abstand: 20 },
            gamma: { position: 0.5, abstand: 20 },
          },
          hervorhebungen: {
            figur: { flaeche: "none" },
          },
          stil: {
            labelDeckkraft: 0.5,
            schriftgroesse: 18,
            schriftgewicht: 500,
            winkelradius: 33,
          },
        },
        "160px",
        { mathJax: true },
      );
      const kongruenzloesung =
        `<div class="kongruenz-loesung" style="display:flex;align-items:center;gap:8px;width:468px;max-width:100%;margin:0.4em 0;">` +
        `<div style="flex:0 0 160px;width:160px;">${planfigur}</div>` +
        `<div style="flex:1 1 auto;min-width:0;">${skizze}</div></div>`;
      const formatSeite = (index, label) =>
        formatUtils.formatAlignedMeasure(
          label,
          formatTenths(resS[index]),
          givenSides[index],
          "cm",
        );
      const formatWinkel = (index, label) =>
        formatUtils.formatAlignedMeasure(
          label,
          resA[index],
          givenAngles[index],
        );
      s = `${kongruenzloesung}Kongruenzsatz ${kongruenzsatz}, alle Maße:<br>\\[ \\begin{aligned}
				${formatSeite(0, "a")}; &\\quad ${formatSeite(1, "b")}; &\\quad ${formatSeite(2, "c")} \\\\ ${formatWinkel(0, "\\alpha")}; &\\quad ${formatWinkel(1, "\\beta")}; &\\quad ${formatWinkel(2, "\\gamma")}
			\\end{aligned} \\]`;
      break;
    }

    case "vierecke_zeichnen": {
      // Zeichenaufgabe wie 'kongruenz': Planfigur skizzieren, Viereck aus den gegebenen Stücken zeichnen und
      // beschriften, alle Größen messen. Der MTGQuadrilateralSolver liefert alle Maße und der
      // MTGQuadrilateralRenderer erzeugt Plan- und Echtfigur.
      const Quad = geoUtils.holeSolver(
        "MTGQuadrilateralSolver",
        "../js/solver/quadrilateral-solver.js",
      );
      const RAD = Math.PI / 180;
      // Länge mit genau einer Nachkommastelle, nie ganzzahlig (Angabe in Zehntel)
      const lengthDec = (minTenths, maxTenths) =>
        trueDec(minTenths / 10, maxTenths / 10, 1);
      const acuteOrObtuse = () =>
        chance(0.5) ? randInt(50, 80) : randInt(100, 130);
      const ANGLE_KEYS = ["alpha", "beta", "gamma", "delta"];
      const TEX_NAME = { ha: "h_a", hb: "h_b" };

      // Jede Art liefert: Name (mit Artikel, Akkusativ), Viereckart, gegebene Stücke (`eingabe`) und die Hilfslinien,
      // an denen gegebene Höhen bzw. Diagonalen beschriftet sind (sonst keine Hilfslinien).
      const builders = {
        quadrat: () => ({
          name: "das Quadrat",
          typ: "quadrat",
          eingabe: { a: lengthDec(31, 69) },
        }),
        rechteck: () => {
          let a, b;
          do {
            a = lengthDec(41, 79);
            b = lengthDec(31, 49);
          } while (Math.abs(a - b) < 0.5);
          return { name: "das Rechteck", typ: "rechteck", eingabe: { a, b } };
        },
        parallelogramm: () => {
          const a = lengthDec(41, 79),
            b = lengthDec(31, 49);
          return {
            name: "das Parallelogramm",
            typ: "parallelogramm",
            eingabe: { a, b, alpha: acuteOrObtuse() },
          };
        },
        raute: () => {
          if (chance(0.5))
            return {
              name: "die Raute",
              typ: "raute",
              eingabe: { a: lengthDec(31, 59), alpha: acuteOrObtuse() },
            };
          return {
            name: "die Raute",
            typ: "raute",
            eingabe: { e: lengthDec(51, 89), f: lengthDec(31, 49) },
            hilfslinien: { e: true, f: true },
          };
        },
        "gleichschenkliges-trapez": () => {
          for (let attempt = 0; attempt < 500; attempt++) {
            const a = lengthDec(61, 89),
              c = lengthDec(31, Math.floor(a * 10) - 20);
            if (chance(0.5)) {
              // a, c, α
              const alpha = randInt(55, 80),
                b = (a - c) / (2 * Math.cos(alpha * RAD));
              if (b >= 2 && b <= 5 && b * Math.sin(alpha * RAD) <= 4.5) {
                return {
                  name: "das gleichschenklige Trapez",
                  typ: "gleichschenkliges-trapez",
                  eingabe: { a, c, alpha },
                };
              }
            } else {
              // a, c, Höhe h
              const h = lengthDec(25, 44),
                b = Math.hypot((a - c) / 2, h);
              if (b >= 2 && b <= 5.5) {
                return {
                  name: "das gleichschenklige Trapez",
                  typ: "gleichschenkliges-trapez",
                  eingabe: { a, c, h },
                  hilfslinien: { h: true },
                };
              }
            }
          }
          throw new Error(
            "vierecke_zeichnen: kein passendes gleichschenkliges Trapez gefunden",
          );
        },
      };
      const quad = builders[pick(Object.keys(builders))]();

      // Alle Maße vom Solver (Rundung 'exakt': Zeichnung und Beschriftung kommen aus den ungerundeten Werten)
      const ergebnis = Quad.berechne(quad.typ, quad.eingabe, {
        einheit: { laenge: "cm" },
        rundung: "exakt",
      });
      const m = ergebnis.masse;
      const zeichenhoehe = Math.max(
        m.d * Math.sin(m.alpha * RAD),
        m.b * Math.sin(m.beta * RAD),
      );

      const givenStr = Object.entries(quad.eingabe)
        .map(([key, value]) =>
          ANGLE_KEYS.includes(key)
            ? `\\${key} = ${value}^\\circ`
            : `${TEX_NAME[key] ?? key} = ${formatTenths(value).replace(",", "{,}")}\\,\\text{cm}`,
        )
        .join("; \\; \\; ");
      textDisplay = `Skizziere eine Planfigur, zeichne und beschrifte ${quad.name} und miss die fehlenden Größen: <br>\\( ${givenStr} \\)`;
      textPrint = `${textDisplay}${space((zeichenhoehe + 1).toFixed(1))}`;

      const hilfslinien = {
        h: false,
        ha: false,
        hb: false,
        e: false,
        f: false,
        ...quad.hilfslinien,
      };
      const spiegeln = {
        h: quad.typ === "gleichschenkliges-trapez",
        ha: false,
        hb: false,
        e: false,
        f: false,
      };
      const skizze = geoUtils.zeichneFigurAlsSvg(
        "MTGQuadrilateralRenderer",
        ergebnis,
        {
          stellen: 1,
          zeige: { werte: false, rechteWinkelbeschriftung: false },
          gleicheLaengen: true,
          hilfslinien,
          spiegeln,
          ansicht: { breite: 480, hoehe: 320, rand: 30 },
          seitenbeschriftung: "waagerecht",
          hervorhebung: "keine",
          farben: {
            text: "#000000",
            linie: "#000000",
            flaeche: "none",
            hilfslinie: "#000000",
            rechtwinkelpunkt: "#000000",
          },
          winkelbeschriftung: {
            alpha: { position: 0.5, abstand: 25 },
            beta: { position: 0.5, abstand: 25 },
            gamma: { position: 0.5, abstand: 25 },
            delta: { position: 0.5, abstand: 25 },
          },
          hervorhebungen: { figur: { flaeche: "none" } },
          stil: {
            labelDeckkraft: 0.5,
            schriftgroesse: 18,
            schriftgewicht: 500,
            winkelradius: 45,
          },
        },
        "300px",
        { mathJax: true },
      );
      const planfigur = geoUtils.zeichneFigurAlsSvg(
        "MTGQuadrilateralRenderer",
        ergebnis,
        {
          stellen: 1,
          zeige: {
            seiten: true,
            winkel: true,
            ecken: true,
            werte: false,
            berechneteWerte: false,
            bezeichnungen: true,
            rechteWinkelbeschriftung: false,
          },
          gleicheLaengen: true,
          hilfslinien,
          spiegeln,
          ansicht: { breite: 240, hoehe: 180, rand: 42 },
          seitenbeschriftung: "waagerecht",
          hervorhebung: "rolle",
          farben: {
            gegeben: "#b42318",
            berechnet: "#000000",
            text: "#000000",
            linie: "#000000",
            flaeche: "none",
            hilfslinie: "#000000",
            rechtwinkelpunkt: "#000000",
          },
          winkelbeschriftung: {
            alpha: { position: 0.5, abstand: 20 },
            beta: { position: 0.5, abstand: 20 },
            gamma: { position: 0.5, abstand: 20 },
            delta: { position: 0.5, abstand: 20 },
          },
          hervorhebungen: { figur: { flaeche: "none" } },
          stil: {
            labelDeckkraft: 0.5,
            schriftgroesse: 18,
            schriftgewicht: 500,
            winkelradius: 33,
          },
        },
        "160px",
        { mathJax: true },
      );
      const viereckloesung =
        `<div class="kongruenz-loesung" style="display:flex;align-items:center;gap:8px;width:468px;max-width:100%;margin:0.4em 0;">` +
        `<div style="flex:0 0 160px;width:160px;">${planfigur}</div>` +
        `<div style="flex:1 1 auto;min-width:0;">${skizze}</div></div>`;
      const istGegeben = (key) =>
        Object.prototype.hasOwnProperty.call(quad.eingabe, key);
      const formatVierecksseite = (key, label) =>
        formatUtils.formatAlignedMeasure(
          label,
          formatTenths(m[key]).replace(",", "{,}"),
          istGegeben(key),
          "cm",
        );
      const formatViereckswinkel = (key, label) =>
        formatUtils.formatAlignedMeasure(
          label,
          formatTenths(m[key]),
          istGegeben(key),
        );
      s = `${viereckloesung}alle Maße:<br>\\[ \\begin{aligned}
				${formatVierecksseite("a", "a")}; &\\quad ${formatVierecksseite("b", "b")}; &\\quad ${formatVierecksseite("c", "c")}; &\\quad ${formatVierecksseite("d", "d")} \\\\
				${formatViereckswinkel("alpha", "\\alpha")}; &\\quad ${formatViereckswinkel("beta", "\\beta")}; &\\quad ${formatViereckswinkel("gamma", "\\gamma")}; &\\quad ${formatViereckswinkel("delta", "\\delta")}
			\\end{aligned} \\]`;
      break;
    }
    case "schraegbild": {
      const koerper = ["quader", "wuerfel"];
      if (grade >= 8) koerper.push("zylinder");
      if (grade >= 9) koerper.push("pyramide", "kegel");
      const koerpertyp = pick(koerper);
      let figure = "";

      if (koerpertyp === "quader") {
        // --- QUADER ---
        const a = randInt(2, 5),
          b = randInt(2, 4),
          c = randInt(2, 6);
        const masse = { a, b, c };
        const [breite, tiefe, hoehe] = Object.keys(masse).sort(
          (links, rechts) => masse[rechts] - masse[links],
        );
        const lage = `${breite}${hoehe}-${tiefe}`;
        textDisplay = `Zeichne das Schrägbild eines Quaders mit<br> a = ${a} cm, b = ${b} cm, c = ${c} cm.`;
        textPrint = `Zeichne das Schrägbild eines Quaders mit a = ${a} cm, b = ${b} cm, c = ${c} cm. ${space(masse[hoehe] + masse[tiefe] / 2 + 1)}`;
        figure = geoUtils.zeichneSchraegbild("quader", masse, [lage]);
      } else if (koerpertyp === "pyramide") {
        // --- PYRAMIDE (rechteckige Grundfläche) ---
        const a = randInt(2, 5),
          b = randInt(2, 6),
          h = randInt(3, 6);
        textDisplay = `Zeichne das Schrägbild einer Pyramide mit<br> a = ${a} cm, b = ${b} cm, h = ${h} cm.`;
        textPrint = `Zeichne das Schrägbild einer Pyramide mit a = ${a} cm, b = ${b} cm, h = ${h} cm. ${space(Math.max(a, b) / 2 + h + 1)}`;
        figure = geoUtils.zeichneSchraegbild("pyramide", { a, b, h }, [
          "a-vorn",
          "b-vorn",
        ]);
      } else if (koerpertyp === "zylinder") {
        // --- ZYLINDER ---
        const r = randInt(1, 2),
          h = randInt(3, 5);
        textDisplay = `Zeichne das Schrägbild eines Zylinders mit<br> r = ${r} cm, h = ${h} cm.`;
        textPrint = `Zeichne das Schrägbild eines Zylinders mit r = ${r} cm, h = ${h} cm. ${space(h + r + 1)}`;
        figure = geoUtils.zeichneSchraegbild("zylinder", { r, h }, [
          "stehend",
          "liegend",
        ]);
      } else if (koerpertyp === "kegel") {
        // --- KREISKEGEL ---
        const r = randInt(1, 3),
          h = randInt(2, 4);
        textDisplay = `Zeichne das Schrägbild eines Kegels mit<br> r = ${r} cm, h = ${h} cm.`;
        textPrint = `Zeichne das Schrägbild eines Kegels mit r = ${r} cm, h = ${h} cm. ${space(r + h)}`;
        figure = geoUtils.zeichneSchraegbild("kegel", { r, h });
      } else {
        // --- WÜRFEL ---
        const a = randInt(2, 5);
        textDisplay = `Zeichne das Schrägbild eines Würfels mit<br> a = ${a} cm.`;
        textPrint = `Zeichne das Schrägbild eines Würfels mit a = ${a} cm. ${space(a + a / 2 + 1)}`;
        figure = geoUtils.zeichneSchraegbild("wuerfel", { a });
      }

      s = `${figure}`;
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
        let W = (G / n) * z; // Der Anteil (Prozentwert)
        const fraction = formatUtils.formatFraction(z, n, {
          inline: !isQuizMode,
        });
        textDisplay = `\\( ${fraction} \\) von ${printNumber(G)} ${einheit} sind ${blank(3)}`;
        s = `\\( ${fraction} \\) von ${printNumber(G)}  ${einheit} sind <b>${formatTaskResult(W)} ${einheit}</b><br>
			\\((${printNumber(G)} : ${n} \\cdot ${z} ${formatTaskResult(W, true)})\\)`;
        recordQuality([G, W], W, "anteil", [z / n]);
        if (isQuizMode) {
          answer = numericAnswer(W, { unit: einheit });
        }
      } else if (rd > 0.25) {
        // TYP 2: Ganzes berechnen (Bruch sind Anteil von...)
        const W = isCalculatorMode
          ? z * mult2 + randInt(0, z - 1)
          : z * mult2 * scale; // Der Anteil
        let G = (W / z) * n; // Das Ganze
        if (chance(0.5)) {
          textDisplay = `\\( ${formatUtils.formatFraction(z, n, { inline: true })} \\)  sind ${printNumber(W)} ${einheit} von ${blank(3)}`;
        } else {
          textDisplay = `${printNumber(W)} ${einheit} sind \\( ${formatUtils.formatFraction(z, n, { inline: true })} \\) von ${blank(3)}`;
        }
        s = `\\( ${formatUtils.formatFraction(z, n, { inline: true })} \\) sind ${printNumber(W)} ${einheit} von <b>${formatTaskResult(G)} ${einheit}</b><br>
			\\((${printNumber(W)} : ${z} \\cdot ${n} ${formatTaskResult(G, true)})\\)`;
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
    case "proportionalitaet": {
      const szenarien = [
        { einheit1: "kg Äpfel", einheit2: "€", objekt: "Äpfel", type: "food" },
        {
          einheit1: "Brötchen",
          einheit2: "€",
          objekt: "Brötchen",
          type: "food",
        },
        { einheit1: "Liter Saft", einheit2: "€", objekt: "Saft", type: "food" },
        {
          einheit1: "Stunden",
          einheit2: "€",
          objekt: "ein Azubi",
          type: "job",
        },
        {
          einheit1: "Minuten",
          einheit2: "Seiten",
          objekt: "ein Drucker",
          type: "print",
        },
      ];
      const sz = pick(szenarien);

      let menge1, menge2, einzelwert;
      if (isCalculatorMode) {
        const rateInCents =
          sz.type === "print"
            ? randInt(13, 87) * 100
            : sz.type === "job"
              ? randInt(34, 99) * 25
              : randInt(2, 39) * 25;
        einzelwert = rateInCents / 100;
        // Beide Mengen so w?hlen, dass der zugeh?rige Betrag ganzzahlig ist.
        const step = 100 / mathUtils.getGcd(rateInCents, 100);
        const max =
          sz.type === "job"
            ? 40
            : sz.type === "food" && sz.einheit1 !== "Brötchen"
              ? 25
              : 50;
        const count = Math.floor(max / step);
        const first = randInt(Math.ceil(3 / step), count - 1);
        menge1 = first * step;
        menge2 = randInt(first + 1, count) * step;
      } else {
        menge1 = randInt(3, 6);
        do {
          menge2 = menge1 + randInt(1, 6);
        } while (menge2 % menge1 === 0);

        if (sz.type === "print") {
          einzelwert = isQuizMode ? randInt(5, 15) : randInt(5, 20);
        } else if (sz.type === "job") {
          einzelwert = isQuizMode
            ? randInt(5, 9)
            : randInt(5, 9) + (chance(0.5) ? 0.5 : 0);
        } else {
          einzelwert = isQuizMode ? randInt(1, 6) * 0.5 : randInt(1, 7) * 0.2;
        }
      }

      const wert1 = Number((menge1 * einzelwert).toFixed(2));
      const wert2 = Number((menge2 * einzelwert).toFixed(2));
      const reverseQuestion = chance(0.3);
      const einheitSingular =
        sz.einheit1 === "Brötchen"
          ? "Brötchen"
          : sz.einheit1.replace("en", "e");
      let s1, sFrage;

      if (!reverseQuestion) {
        if (sz.type === "job") {
          s1 = `${formatUtils.formatWholeOrFixed(wert1)} ${sz.einheit2} verdient ${sz.objekt} in ${menge1} ${sz.einheit1}`;
          sFrage = `Wie viel verdient er in ${menge2} ${sz.einheit1}?`;
        } else if (sz.type === "print") {
          s1 = `${formatUtils.formatWholeOrFixed(wert1)} ${sz.einheit2} schafft ${sz.objekt} in ${menge1} ${sz.einheit1}`;
          sFrage = `Wie viele ${sz.einheit2} schafft er in ${menge2} ${sz.einheit1}?`;
        } else {
          s1 = `${menge1} ${sz.einheit1} kosten ${formatUtils.formatWholeOrFixed(wert1)} ${sz.einheit2}`;
          sFrage = `Wie viel kosten ${menge2} ${sz.einheit1}?`;
        }
      } else if (sz.type === "job") {
        s1 = `${formatUtils.formatWholeOrFixed(wert1)} ${sz.einheit2} verdient ${sz.objekt} in ${menge1} ${sz.einheit1}`;
        sFrage = `Wie viele ${sz.einheit1} muss er für ${formatUtils.formatWholeOrFixed(wert2)} ${sz.einheit2} arbeiten?`;
      } else if (sz.type === "print") {
        s1 = `${formatUtils.formatWholeOrFixed(wert1)} ${sz.einheit2} schafft ${sz.objekt} in ${menge1} ${sz.einheit1}`;
        sFrage = `Wie viele ${sz.einheit1} braucht er für ${formatUtils.formatWholeOrFixed(wert2)} ${sz.einheit2}?`;
      } else {
        s1 = `${menge1} ${sz.einheit1} kosten ${formatUtils.formatWholeOrFixed(wert1)} ${sz.einheit2}`;
        sFrage = `Wie viele ${sz.einheit1} bekommt man für ${formatUtils.formatWholeOrFixed(wert2)} ${sz.einheit2}?`;
      }

      textDisplay = `${s1}.<br> ${sFrage}`;
      if (reverseQuestion) {
        s = htmlUtils.buildSolutionTable([
          [
            `${menge1} ${sz.einheit1}`,
            `${formatUtils.formatWholeOrFixed(wert1)} ${sz.einheit2}`,
          ],
          [
            `1 ${einheitSingular}`,
            `${formatUtils.formatWholeOrFixed(einzelwert)} ${sz.einheit2}`,
          ],
          [
            `<b>${menge2} ${sz.einheit1}</b>`,
            `${formatUtils.formatWholeOrFixed(wert2)} ${sz.einheit2}`,
          ],
        ]);
      } else {
        s = htmlUtils.buildSolutionTable([
          [
            `${menge1} ${sz.einheit1}`,
            `${formatUtils.formatWholeOrFixed(wert1)} ${sz.einheit2}`,
          ],
          [
            `1 ${einheitSingular}`,
            `${formatUtils.formatWholeOrFixed(einzelwert)} ${sz.einheit2}`,
          ],
          [
            `${menge2} ${sz.einheit1}`,
            `<b>${formatUtils.formatWholeOrFixed(wert2)} ${sz.einheit2}</b>`,
          ],
        ]);
      }
      recordQuality(
        [menge1, menge2, einzelwert],
        reverseQuestion ? menge2 : wert2,
        reverseQuestion ? "menge" : "wert",
        [wert1, wert2],
      );
      if (isQuizMode) {
        answer = numericAnswer(reverseQuestion ? menge2 : wert2);
      }
      break;
    }
    case "indirekte_proportionalitaet": {
      const [singular, plural, arbeit, einheit] = pick([
        ["Arbeiter", "Arbeiter", "eine Mauer zu bauen", "Tage"],
        ["Maschine", "Maschinen", "einen Auftrag zu erledigen", "Stunden"],
        ["Pumpe", "Pumpen", "ein Becken zu leeren", "Minuten"],
        ["Drucker", "Drucker", "alle Flyer zu drucken", "Minuten"],
        ["Mähdrescher", "Mähdrescher", "ein Feld abzuernten", "Stunden"],
      ]);
      const [anzahl1, anzahl2] = randDistinct(2, isCalculatorMode ? 15 : 8, 2);
      // Das gemeinsame Arbeitsvolumen ist durch beide Anzahlen teilbar.
      const faktor = isCalculatorMode
        ? randInt(7, 18)
        : randInt(1, isQuizMode ? 3 : 5);
      const zeit1 = anzahl2 * faktor;
      const zeit2 = anzahl1 * faktor;
      const gesamt = anzahl1 * zeit1;
      const sucheAnzahl = chance(0.3);
      const frage = sucheAnzahl
        ? `Wie viele ${plural} werden benötigt, um dieselbe Arbeit in ${zeit2} ${einheit} zu schaffen?`
        : `Wie viele ${einheit} brauchen ${anzahl2} ${plural} für dieselbe Arbeit?`;
      const gruppe =
        singular === "Arbeiter"
          ? `${anzahl1} gleich schnelle ${plural}`
          : `${anzahl1} gleiche ${plural}`;
      textDisplay = `${gruppe} brauchen ${zeit1} ${einheit}, um ${arbeit}.<br> ${frage}`;
      const zielAnzahl = `${anzahl2} ${plural}`;
      const zielZeit = `${zeit2} ${einheit}`;
      s = htmlUtils.buildSolutionTable([
        [`${anzahl1} ${plural}`, `${zeit1} ${einheit}`],
        [`1 ${singular}`, `${gesamt} ${einheit}`],
        sucheAnzahl
          ? [`<b>${zielAnzahl}</b>`, zielZeit]
          : [zielAnzahl, `<b>${zielZeit}</b>`],
      ]);
      const ergebnis = sucheAnzahl ? anzahl2 : zeit2;
      recordQuality(
        [anzahl1, zeit1, sucheAnzahl ? zeit2 : anzahl2],
        ergebnis,
        sucheAnzahl ? "anzahl" : "zeit",
        [plural, gesamt],
      );
      if (isQuizMode) answer = numericAnswer(ergebnis);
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
      const addSubtract = {
        "+": (a, b) =>
          reduceFraction(a.num * b.den + b.num * a.den, a.den * b.den),
        "-": (a, b) =>
          reduceFraction(a.num * b.den - b.num * a.den, a.den * b.den),
      };
      const multiply = (a, b) => reduceFraction(a.num * b.num, a.den * b.den);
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
      s = `\\[ ${expression} = ${term.render(asDecimal)} = ${term.step} = ${asDecimal(term.result)} \\]`;
      if (isQuizMode) answer = fractionAnswer(term.result.num, term.result.den);
      break;
    }
    case "vorrang": {
      // Klasse 5 und 6: nur positive Zahlen, nur positive Zwischenergebnisse und positives Endergebnis
      const positiveOnly = grade <= 6;
      const numberMin = 2;
      const numberMax = 13;

      let vorrangType;
      let taskStr, step1, res;
      let valid = false;
      let attempts = 0;

      while (!valid && attempts < 300) {
        attempts++;
        // 4 eindeutige Zahlen generieren und aufsteigend sortieren
        let nums = [];
        while (nums.length < 4) {
          let r = randInt(numberMin, numberMax);
          if (!nums.includes(r)) nums.push(r);
        }
        nums.sort((x, y) => x - y);
        if (!positiveOnly) {
          // Ab Klasse 7 genau einer der vier Werte negativ.
          const negativeIndex = randInt(0, 3);
          nums[negativeIndex] = -nums[negativeIndex];
        }
        const n = nums;

        vorrangType = randInt(0, 4);
        let ok = true;

        switch (vorrangType) {
          case 0:
            if (positiveOnly) {
              // Mittel * Groß - Klein (immer positiv)
              const prod = n[1] * n[2];
              taskStr = `${n[1]} \\cdot ${n[2]} - ${n[0]}`;
              step1 = `${prod} - ${n[0]}`;
              res = prod - n[0];
            } else {
              // Typ: Klein - (Mittel * Groß)
              taskStr = `${wrapNegative(n[0])} - ${wrapNegative(n[1])} \\cdot ${wrapNegative(n[2])}`;
              step1 = `${wrapNegative(n[0])} - ${wrapNegative(n[1] * n[2])}`;
              res = n[0] - n[1] * n[2];
            }
            break;

          case 1:
            {
              // Typ: Mittel^2 - (Klein * Groß)
              const square = n[1] * n[1];
              const prod = n[0] * n[2];
              const r = square - prod;
              if (positiveOnly && r <= 0) {
                ok = false;
                break;
              }
              taskStr = `${wrapNegative(n[1])}^2 - ${wrapNegative(n[0])} \\cdot ${wrapNegative(n[2])}`;
              step1 = `${wrapNegative(square)} - ${wrapNegative(prod)}`;
              res = r;
            }
            break;

          case 2:
            {
              // Typ: Klein * (Mittel^2 - Groß)
              const inner = n[1] * n[1] - n[2];
              const r = n[0] * inner;
              if (positiveOnly && (inner <= 0 || r <= 0)) {
                ok = false;
                break;
              }
              taskStr = `${wrapNegative(n[0])} \\cdot (${wrapNegative(n[1])}^2 - ${wrapNegative(n[2])})`;
              step1 = `${wrapNegative(n[0])} \\cdot ${wrapNegative(inner)}`;
              res = r;
            }
            break;

          case 3:
            if (positiveOnly) {
              // Groß * Extra - Klein * Mittel (immer positiv)
              const p1 = n[2] * n[3];
              const p2 = n[0] * n[1];
              taskStr = `${n[2]} \\cdot ${n[3]} - ${n[0]} \\cdot ${n[1]}`;
              step1 = `${p1} - ${p2}`;
              res = p1 - p2;
            } else {
              // Typ: (Klein * Mittel) - (Groß * Extra)
              taskStr = `${wrapNegative(n[0])} \\cdot ${wrapNegative(n[1])} - ${wrapNegative(n[2])} \\cdot ${wrapNegative(n[3])}`;
              step1 = `${wrapNegative(n[0] * n[1])} - ${wrapNegative(n[2] * n[3])}`;
              res = n[0] * n[1] - n[2] * n[3];
            }
            break;

          case 4:
            {
              // Typ: Mittel * (Klein + Groß) - Extra
              const sum = n[0] + n[2];
              const prod = n[1] * sum;
              const r = prod - n[3];
              if (positiveOnly && r <= 0) {
                ok = false;
                break;
              }
              taskStr = `${wrapNegative(n[1])} \\cdot (${wrapNegative(n[0])} + ${wrapNegative(n[2])}) - ${wrapNegative(n[3])}`;
              step1 = `${wrapNegative(prod)} - ${wrapNegative(n[3])}`;
              res = r;
            }
            break;
        }

        valid = ok;
      }

      if (chooseGap(0.25)) {
        // Weder Quadratbasis noch Exponent verdecken. Bei Produkt 0
        // ist der äußere Faktor nicht aus dem Ergebnis bestimmbar.
        const operands = [...taskStr.matchAll(/-?\d+/g)].filter(
          ({ index, 0: number }) =>
            taskStr[index - 1] !== "^" &&
            !taskStr.slice(index + number.length).startsWith(")^") &&
            taskStr[index + number.length] !== "^",
        );
        if (vorrangType === 2 && res === 0) operands.shift();
        const { index, 0: number } = pick(operands);
        fillGap(
          Number(number),
          (gap) =>
            `${taskStr.slice(0, index)}${gap}${taskStr.slice(index + number.length)} = ${res}`,
        );
        break;
      }

      textDisplay = `\\( ${taskStr} = \\)`;
      s = `\\[ ${taskStr} = ${step1} = ${highlight(res)} \\]`;
      if (isQuizMode) {
        answer = numericAnswer(res);
      }
      break;
    }

    // case 'einheiten_umrechnen': (entfernt – ersetzt durch den Typ 'einheiten'; Label bleibt hier für die Typ-Validierung)

    case "terme_berechnen": {
      const useNaturalNumbers = grade <= 6;
      const n = randDistinct(2, 13, 4)
        .sort((x, y) => x - y)
        .map((value) => (!useNaturalNumbers && chance(0.5) ? -value : value));
      const xValue = useNaturalNumbers ? randInt(2, 5) : rnd(-5, 5);
      const xSubstitution = wrapNegative(xValue);
      const coefficientTerm = (number) =>
        formatUtils.formatCoefficient(number, "x", {
          separator: coefficientSeparator,
        });
      const { appendSignedTerm, formatProduct } = formatUtils;
      const differenceSign = (left, right) =>
        useNaturalNumbers && left < right ? 1 : -1;
      let termStr, substitutedTermStr, step1, result;

      switch (randInt(0, 4)) {
        case 0: {
          const coefficient = differenceSign(n[0], xValue * n[2]) * n[2];
          termStr = appendSignedTerm(n[0], coefficient, coefficientTerm);
          substitutedTermStr = appendSignedTerm(n[0], coefficient, (abs) =>
            formatProduct(abs, xValue),
          );
          step1 = appendSignedTerm(n[0], coefficient * xValue);
          result = n[0] + coefficient * xValue;
          break;
        }
        case 1: {
          const product = n[0] * n[2];
          const sign = differenceSign(xValue ** 2, product);
          const productText = formatProduct(n[0], n[2]);
          termStr = appendSignedTerm("x^2", sign, () => productText);
          substitutedTermStr = appendSignedTerm(
            `${xSubstitution}^2`,
            sign,
            () => productText,
          );
          step1 = appendSignedTerm(xValue ** 2, sign * product);
          result = xValue ** 2 + sign * product;
          break;
        }
        case 2: {
          const constant = differenceSign(xValue ** 2, n[2]) * n[2];
          const inner = xValue ** 2 + constant;
          termStr = `${n[0]}${coefficientSeparator}(${appendSignedTerm("x^2", constant)})`;
          substitutedTermStr = `${n[0]}${coefficientSeparator}(${appendSignedTerm(`${xSubstitution}^2`, constant)})`;
          step1 = `${n[0]} \\cdot ${wrapNegative(inner)}`;
          result = n[0] * inner;
          break;
        }
        case 3: {
          const product = n[2] * n[3];
          const sign = differenceSign(xValue * n[1], product);
          const productText = formatProduct(n[2], n[3]);
          termStr = appendSignedTerm(
            coefficientTerm(n[1]),
            sign,
            () => productText,
          );
          substitutedTermStr = appendSignedTerm(
            formatProduct(xValue, n[1]),
            sign,
            () => productText,
          );
          step1 = appendSignedTerm(xValue * n[1], sign * product);
          result = xValue * n[1] + sign * product;
          break;
        }
        default: {
          const product = (n[0] + xValue) * n[1];
          const constant = differenceSign(product, n[2]) * n[2];
          termStr = appendSignedTerm(
            `${n[1]}${coefficientSeparator}(${n[0]} + x)`,
            constant,
          );
          substitutedTermStr = appendSignedTerm(
            `${n[1]}${coefficientSeparator}(${appendSignedTerm(n[0], xValue)})`,
            constant,
          );
          step1 = appendSignedTerm(
            `${n[1]} \\cdot ${wrapNegative(n[0] + xValue)}`,
            constant,
          );
          result = product + constant;
          break;
        }
      }

      textDisplay = `Berechne \\( ${termStr} \\; \\) mit \\( \\; x = ${xValue}\\).`;
      s = `\\[ ${substitutedTermStr} = ${step1} = ${result} \\]`;
      if (isQuizMode) answer = numericAnswer(result);
      break;
    }
    default:
      console.warn(
        `MTG: Unbekannter Aufgabentyp "${type}" – keine Aufgabe generiert.`,
      );
  }

  if (!textPrint) {
    textPrint = textDisplay;
  }
  if (!textDisplay) {
    textDisplay = textPrint;
  }

  if (
    isCalculatorMode &&
    (type === "prozentrechnung" ||
      type === "prozentuale_veraenderung" ||
      type === "zinsen" ||
      (type === "anteile" && qualityData?.variant !== "bruch"))
  ) {
    const roundingNote = "<br>Gib das Ergebnis mit zwei Nachkommastellen an.";
    textDisplay += roundingNote;
    textPrint += roundingNote;
  }

  const taskResult = {
    textDisplay: formatUtils.formatStandaloneMath(textDisplay),
    textPrint: formatUtils.formatStandaloneMath(textPrint),
    solution: formatUtils.formatStandaloneMath(s),
  };
  if (punkte !== undefined) taskResult.punkte = punkte;
  if (qualityData) taskResult.qualityData = qualityData;
  if (isQuizMode) taskResult.answer = answer;
  if (isQuizMode && taskHelp) taskResult.help = taskHelp;
  return taskResult;
}

if (typeof window !== "undefined" && window.MTGTaskTypes?.validateCases) {
  const taskCases = new Set(
    [...createTask.toString().matchAll(/\bcase\s+(['"])([^'"]+)\1\s*:/g)].map(
      (match) => match[2],
    ),
  );
  window.MTGTaskTypes.validateCases(taskCases);
}
