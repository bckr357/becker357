// ==========================================================
// AUFGABEN-GENERATOR
// ==========================================================
// Gemeinsam genutzte Bausteine stehen in utils.js:
//   randInt, rnd, trueDec, pick, chance, randDistinct, fisherYatesShuffle,
//   mathUtils, formatUtils, htmlUtils (blank/space/karo/Lösungstabelle),
//   answerUtils (Quiz-Antworten), writtenCalc (schriftliche Verfahren), svgUtils.

const { wrapNegative, printNumber, formatTenths } = formatUtils;
const { blank, space, karo } = htmlUtils;

const {
  number: numericAnswer,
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
*/
function createTask(type, selectedGrade = 5, options = {}) {
  if (type.startsWith("sach_"))
    return window.MTGSachaufgaben.create(type, options);
  switch (type) {
    case "prozent_alltag":
      return window.MTGSachaufgaben.percentQuiz(options.variant);
    case "dezimalbrueche_addieren_subtrahieren":
    case "dezimalbrueche_multiplizieren_dividieren":
    case "brueche_addieren_subtrahieren":
    case "brueche_multiplizieren_dividieren":
    case "brueche_kuerzen":
    case "brueche_ordnen":
    case "brueche_umwandeln":
    case "brueche_umwandlungstabelle":
    case "anteile":
    case "bruchterme_berechnen":
    case "prozentsaetze_darstellen":
    case "brueche_darstellen":
    case "brueche_verstehen":
      return MTGBruchlabor.createTask(type, selectedGrade, options);
  }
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
    finish,
  } = createTaskContext(type, selectedGrade, options);
  let textDisplay = "",
    textPrint = "",
    s = "",
    answer = null,
    taskHelp = null;
  const coefficientSeparator = grade <= 7 ? " \\cdot " : "";
  let punkte;
  let rd;
  switch (type) {
    case "zahlenfolgen": {
      const key = pick([
        "add", "add_sub", "mul_sub", "double_minus",
        "increasing_add", "decreasing_add", "previous_sum",
      ]);
      const negative = grade >= 7 && chance(0.5);
      const preferCrossing = negative && chance(0.75);
      const step = randInt(2, 9);
      const factor = key === "double_minus" ? 2 : 3;
      const larger = step + randInt(1, 5);
      const decreasing = key === "decreasing_add";
      const firstTerm = decreasing ? randInt(8, 12) : randInt(1, 5);
      let start = negative ? -randInt(1, 30) : randInt(1, 30);
      let crossingLimit = 30;
      let rule;
      switch (key) {
        case "add":
          crossingLimit = 4 * step - 1;
          rule = `Immer \\(+${step}\\).`;
          break;
        case "add_sub":
          crossingLimit = 2 * (larger - step) - 1;
          rule = `Abwechselnd \\(+${larger}\\) und \\(-${step}\\).`;
          break;
        case "mul_sub":
          start = negative ? -randInt(1, 5) : step * 2 + randInt(1, 5);
          rule = `Abwechselnd \\(\\cdot${factor}\\) und \\(-${step}\\).`;
          break;
        case "double_minus":
          start = negative ? -randInt(1, 3) : step + randInt(1, 3);
          rule = `Abwechselnd verdoppeln und ${step} abziehen.`;
          break;
        case "increasing_add":
        case "decreasing_add":
          crossingLimit = 4 * firstTerm + (decreasing ? -6 : 6) - 1;
          rule = `Zuerst ${firstTerm} addieren. Der Summand wird jedes Mal um 1 ${decreasing ? "kleiner" : "größer"}.`;
          break;
        case "previous_sum":
          start = negative ? -randInt(1, 9) : randInt(1, 9);
          rule = "Immer die beiden vorherigen Zahlen addieren.";
          break;
      }
      if (preferCrossing && start < -crossingLimit) {
        start = -randInt(1, crossingLimit);
      }
      const values = [start];
      if (key === "previous_sum") {
        values.push(
          preferCrossing ? randInt(Math.floor(-start / 2) + 1, -start) : randInt(1, 9),
        );
      }
      const calculations = [];
      const length = isQuizMode ? 7 : 9;
      const alternatesMultiplication = key === "mul_sub" || key === "double_minus";
      while (values.length < length) {
        const i = values.length - 1;
        const a = values[i];
        let value;
        let expression;
        if (key === "previous_sum") {
          value = values[i - 1] + a;
          expression = `${values[i - 1]} + ${wrapNegative(a)}`;
        } else if ((alternatesMultiplication || key === "add_sub") && i % 2) {
          value = a - step;
          expression = `${a} - ${step}`;
        } else if (alternatesMultiplication) {
          value = a * factor;
          expression = `${a} \\cdot ${factor}`;
        } else {
          let summand = step;
          if (key === "add_sub") summand = larger;
          if (key === "increasing_add") summand = firstTerm + i;
          if (decreasing) summand = firstTerm - i;
          value = a + summand;
          expression = `${a} + ${summand}`;
        }
        values.push(value);
        if (values.length > 5 && values.length < length) {
          calculations.push(`\\(${expression} = \\boldsymbol{${value}}\\)`);
        }
      }

      const hiddenValues = values.slice(5, -1);
      const shown = [
        ...values.slice(0, 5),
        ...hiddenValues.map(() => "\\underline{\\hspace{1cm}}"),
        values.at(-1),
      ];
      return finish({
        textDisplay: `Ergänze die Folge.<br>\\(${shown.join(";\\; ")}\\)`,
        s: `${rule}<br>${calculations.join("; ")}`,
        answer: isQuizMode
          ? numericAnswer(values[5])
          : listAnswer(hiddenValues),
      });
    }
    case "rechenzeichen": {
      const op = pick(["+", "-", "\\cdot", ":"]);
      const b = randInt(3, 10);
      const a =
        op === "+"
          ? randInt(3, 12)
          : op === "-"
            ? randInt(3, 12) + b
            : op === "\\cdot"
              ? randInt(3, 12)
              : randInt(2, 12) * b;
      const result = { "+": a + b, "-": a - b, "\\cdot": a * b, ":": a / b }[op];
      return finish({
        textDisplay: `Setze \\(+, -, \\cdot\\) oder \\(:\\) ein.<br>\\(${a}\\; \\square \\;${b} = ${result}\\)`,
        s: `\\(${a} \\boldsymbol{${op}} ${b} = ${result}\\)`,
        answer: { kind: "operator", value: op },
      });
    }
    case "uhrzeit": {
      const hour = randInt(1, 12);
      const minute = chance(0.5) ? 5 * randInt(0, 11) : randInt(0, 59);
      // Winkel im Uhrzeigersinn ab 12 Uhr, Stundenzeiger kontinuierlich mitführen.
      const point = (angle, radius) => {
        const rad = angle * Math.PI / 180;
        return [(80 + radius * Math.sin(rad)).toFixed(2), (80 - radius * Math.cos(rad)).toFixed(2)];
      };
      const line = (angle, start, end, width) => {
        const [x1, y1] = point(angle, start);
        const [x2, y2] = point(angle, end);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${width}" stroke-linecap="round"/>`;
      };
      let face = '<circle cx="80" cy="80" r="77" fill="none" stroke="currentColor" stroke-width="2"/>';
      for (let i = 0; i < 60; i++) {
        const major = i % 5 === 0;
        face += line(i * 6, major ? 65 : 70, 74, major ? 2 : 1);
        if (major) {
          const [x, y] = point(i * 6, 55);
          face += `<text x="${x}" y="${Number(y) + 5}" text-anchor="middle" font-size="15" fill="currentColor">${i / 5 || 12}</text>`;
        }
      }
      face += line(hour * 30 + minute / 2, 0, 38, 5);
      face += line(minute * 6, 0, 68, 2.5);
      face += '<circle cx="80" cy="80" r="4" fill="currentColor"/>';
      const minutes = String(minute).padStart(2, "0");
      return finish({
        textDisplay: `Lies die Uhrzeit ab.<br><svg xmlns="http://www.w3.org/2000/svg" width="36mm" height="36mm" viewBox="0 0 160 160" role="img" aria-label="Analoguhr">${face}</svg>`,
        s: `Kurzer Zeiger: ${hour} Uhr<br>Langer Zeiger: ${minute} min<br><strong>${hour}:${minutes} Uhr</strong>`,
      });
    }
    case "zahlenmauern": {
      const baseValues =
        grade >= 7
          ? Array.from({ length: 3 }, () => randInt(-20, 20))
          : Array.from({ length: 3 }, () => randInt(2, 30));
      if (grade >= 7 && baseValues.every((value) => value >= 0)) {
        baseValues[randInt(0, 2)] = randInt(-20, -1);
      }
      const [a, b, c] = baseValues;
      const values = [a, b, c, a + b, b + c, a + 2 * b + c];
      // Die Spitze bleibt eine unabhängige Probe, auch bei zwei Lücken.
      const gaps = pick([[3, 4], [0], [1], [2], [0, 4], [1, 3], [2, 3]]);
      const calculations = [
        [a + b, "-", b],
        [b + c, "-", c],
        [b + c, "-", b],
        [a, "+", b],
        [b, "+", c],
      ];
      const steps = gaps.map((index) => {
        const [left, op, right] = calculations[index];
        return `\\(${left}${op}${wrapNegative(right)}=\\boldsymbol{${values[index]}}\\)`;
      });
      return finish({
        textDisplay:
          "Ergänze die Zahlenmauer. Prüfe mit der Spitze.<br>" +
          puzzleGrid(values, gaps, true, false),
        s:
          puzzleGrid(values, gaps, true, true) +
          "<br>" + steps.join("; ") +
          `<br>Probe: \\(${a + b}+${wrapNegative(b + c)}=${values[5]}\\)`,
      });
    }
    case "magische_quadrate": {
      // Verschiebung, Skalierung und Spiegelungen erhalten die magische Summe.
      const offset = grade >= 7 ? randInt(-15, -6) : randInt(0, 3);
      const step = grade >= 7 ? randInt(1, 4) : randInt(1, 2);
      const square = [[8, 1, 6], [3, 5, 7], [4, 9, 2]];
      if (chance(0.5)) square.reverse();
      if (chance(0.5)) square.forEach(row => row.reverse());
      const values = square.flat().map(n => offset + step * n);
      const sum = values[0] + values[1] + values[2];
      // Die erste Zeile liefert die Summe. Danach ist je eine Lücke lösbar.
      const plan = pick([
        [[7,1,4], [6,7,8], [3,0,6], [5,3,4]],
        [[4,0,8], [7,1,4], [5,2,8], [3,4,5]],
      ]);
      const gaps = plan.map(([i]) => i);
      const operand = (value) => (value < 0 ? `(${value})` : `${value}`);
      const steps = plan.map(
        ([i, j, k]) =>
          `\\(${sum}-${operand(values[j])}-${operand(values[k])}=\\boldsymbol{${values[i]}}\\)`,
      );
      return finish({
        textDisplay:
          "Ergänze das magische Quadrat. Alle Zeilen, Spalten und Diagonalen haben dieselbe Summe.<br>" +
          puzzleGrid(values, gaps, false, false),
        s:
          puzzleGrid(values, gaps, false, true) +
          `<br>Summe: \\(${values.slice(0, 3).map(operand).join("+")}=${sum}\\)<br>` +
          steps.slice(0, 2).join(", ") +
          "<br>" +
          steps.slice(2).join(", "),
      });
    }
    case "kombinatorik": {
      const variants = ["kombinieren", "mit", "ohne"];
      const variant = variants.includes(options.variant)
        ? options.variant
        : pick(variants);
      let factors, reason;
      if (variant === "kombinieren") {
        const a = randInt(2, 5), b = randInt(2, 6), c = randInt(2, 4);
        const context = pick([
          ["Hosen", "Oberteile", "Paar Schuhe", "Outfits"],
          ["Vorspeisen", "Hauptgerichte", "Nachspeisen", "Menüs"],
          ["Brotsorten", "Beläge", "Soßen", "Sandwiches"],
        ]);
        textDisplay = "Zur Wahl stehen " + a + " " + context[0] + ", " +
          b + " " + context[1] + " und " + c + " " + context[2] +
          ". Du wählst aus jeder Gruppe genau eine Möglichkeit. Wie viele verschiedene " +
          context[3] + " sind möglich?";
        factors = [a, b, c];
        reason = "Zu jeder Wahl aus der ersten Gruppe passen alle Kombinationen der beiden anderen Gruppen.";
      } else {
        const n = randInt(3, 6);
        if (variant === "mit") {
          const length = randInt(2, 4);
          const [name, symbols] = pick([
            ["Zahlencode", "die Ziffern von 1 bis " + n],
            ["Buchstabencode", "die ersten " + n + " Buchstaben des Alphabets"],
            ["Farbcode", n + " Farben"],
          ]);
          textDisplay = "Ein " + name + " hat " + length +
            " Stellen. Für jede Stelle stehen " + symbols +
            " zur Wahl. Wiederholungen sind erlaubt. Wie viele Codes sind möglich?";
          factors = Array(length).fill(n);
          reason = "Für jede Stelle gibt es " + n + " Möglichkeiten.";
        } else {
          const places = randInt(2, 3);
          textDisplay = pick([
            "Bei einem Rennen starten " + n + " Kinder.",
            "Bei einem Turnier treten " + n + " Teams an.",
            "Bei einem Wettbewerb werden " + n + " Fotos bewertet.",
          ]) + " Wie viele Möglichkeiten gibt es, die ersten " + places +
            " Plätze zu vergeben? Es gibt keine Gleichstände.";
          factors = Array.from({ length: places }, (_, i) => n - i);
          reason = "Für jeden weiteren Platz bleibt eine Möglichkeit weniger.";
        }
      }
      const result = factors.reduce((product, factor) => product * factor, 1);
      textPrint = textDisplay + space(1.5);
      s = reason + "<br>\\(" + factors.join(" \\cdot ") + " = " + result + "\\) Möglichkeiten";
      answer = numericAnswer(result);
      recordQuality(factors, result, variant);
      break;
    }
    case "koerper": {
      const variants = isQuizMode
        ? ["netz", "anzahl"]
        : ["netz", "schraegbild", "anzahl"];
      const mode = variants.includes(options.variant) ? options.variant : pick(variants);
      if (mode === "schraegbild") {
        punkte = 2;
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
      if (mode === "netz") {
        const nets = MTGNetSolver;
        const name = pick(nets.names);
        const base = name === "Prisma" ? pick(nets.quizBases) : "Dreieck";
        const variant = randInt(0, nets.varianten(name).length - 1);
        const net = nets.berechne(name, { base, variant });
        textDisplay = "Zu welchem Körper gehört dieses Netz?" +
          MTGNetRenderer.zeichneAlsSvg(net);
        textPrint = textDisplay + blank(4);
        s = name;
        answer = { kind: "choice", choices: nets.names, value: name };
        recordQuality([nets.names.indexOf(name), variant, nets.quizBases.indexOf(base)], name, mode);
      } else {
        // Körper, Ecken, Kanten, Flächen
        const bodies = [
          ["ein Würfel", 8, 12, 6],
          ["ein Quader", 8, 12, 6],
          ["ein dreiseitiges Prisma", 6, 9, 5],
          ["ein fünfseitiges Prisma", 10, 15, 7],
          ["eine dreiseitige Pyramide", 4, 6, 4],
          ["eine quadratische Pyramide", 5, 8, 5],
          ["ein Zylinder", 0, 2, 3],
          ["ein Kegel", 1, 1, 2],
          ["eine Kugel", 0, 0, 1],
        ];
        const property = pick(["ecken", "kanten", "flaechen"]);
        const [column, label] = {
          ecken: [1, "Ecken"], kanten: [2, "Kanten"], flaechen: [3, "Flächen"],
        }[property];
        const body = pick(bodies);
        const count = body[column];
        textDisplay = "Wie viele " + label + " hat " + body[0] + "?";
        if (body[0] === "ein Kegel" && property === "ecken")
          textDisplay += " Zähle die Spitze als Ecke.";
        textPrint = textDisplay + " " + blank(1.2);
        s = count + " " + (count === 1 ? label.slice(0, -1) : label);
        answer = numericAnswer(count);
        recordQuality([bodies.indexOf(body), column], count, property);
      }
      break;
    }
    case "wahr_falsch":
      ({ textDisplay, textPrint, solution: s, answer } = createTrueFalseTask(
        grade,
        isQuizMode,
      ));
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
          textPrint = `Berechne mit dem Dreisatz: ${p} % von ${printNumber(pVal)} ${einheit} sind . . .`;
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
            textPrint = `Berechne mit dem Dreisatz: ${p} % sind ${printNumber(pVal)} ${einheit} von . . .`;
          }
        } else {
          textDisplay = `${printNumber(pVal)} ${einheit} sind ${p} % von ${blank(3)}`;
          if (!isQuizMode) {
            textPrint = `Berechne mit dem Dreisatz: ${printNumber(pVal)} ${einheit} sind ${p} % von . . .`;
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
          textPrint = `Berechne mit dem Dreisatz: ${printNumber(percentageValue)} ${einheit} von ${printNumber(baseValue)} ${einheit} sind . . . %`;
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
      if (isCalculatorMode && (options.variant === "multiple" || (!options.variant && chance(0.25)))) {
        const start = randInt(25, 800);
        const changes = Array.from({ length: pick([2, 3]) }, () =>
          randInt(2, 35) * pick([-1, 1]));
        const factors = changes.map((p) => (100 + p) / 100);
        // Erst nach der letzten Änderung auf ganze Cent runden.
        const exactCents = changes.reduce((v, p) => v * (100 + p), start)
          / 100 ** (changes.length - 1);
        const cents = Math.round(exactCents);
        const steps = changes.map((p) => (p > 0 ? "+" : "−") + Math.abs(p) + " %");
        textDisplay = `Startpreis ${start} €. Nacheinander ${steps.join(", ")}. Endpreis? Runde erst am Ende auf Cent.`;
        s = start + " € · " + factors.map((f) => printNumber(f)).join(" · ") +
          (cents === exactCents ? " = " : " ≈ ") + (cents / 100).toFixed(2).replace(".", ",") + " €";
        recordQuality([start, ...changes], cents, "multiple");
        return finish({ textDisplay, s });
      }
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
            ? `${rabatt} % Rabatt auf ${originalPrice} €. Neuer Preis: ${blank(2.4)}`
            : `${rabatt} % Rabatt auf ${originalPrice} €. <br>Berechne den neuen Preis.`;
          textPrint = isQuizMode
            ? undefined
            : `${rabatt} % Rabatt auf ${originalPrice} €. Neuer Preis: ${blank(2.4)}`;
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
      let balance = initial * 100;
      const years = Array.from({ length: duration }, () => {
        const start = balance;
        const interest = Math.round((start * rateTenths) / 1000);
        balance = Math.max(0, start + interest - payment * 100);
        return [start, interest, balance];
      });
      const table = (solution) => renderInterestTable(years, isLoan, solution);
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
      const types = ["jahreszinsen", "endkapital", "zinssatz", "kapital", "monate", "laufzeit"];
      const subType = types.includes(options.variant) ? options.variant : pick(types);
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
          ? `${printNumber(K)} € mit ${printNumber(p)} % Zinsen. Endkapital nach 1 Jahr: ${blank(3)}`
          : `Ein Kapital von ${printNumber(K)} € wird für 1 Jahr zu einem Zinssatz von ${printNumber(p)} % angelegt. <br>Berechne das Kapital nach einem Jahr.`;
        textPrint = isQuizMode
          ? ""
          : `${printNumber(K)} € zu ${printNumber(p)} %. Kapital nach 1 Jahr: ${blank(2.4)}`;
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
        textPrint = `${printNumber(Z)} € Jahreszinsen bei ${printNumber(p)} %. K = ${blank(2)}`;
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
        const m = randInt(1, 11);
        // Bei gesuchter Laufzeit muss das aus ganzen Monatszinsen
        // zurückgerechnete Kapital centgenau sein.
        const pMonat = isCalculatorMode && subType !== "laufzeit"
          ? p
          : pick([2, 3, 4, 5, 6, 8]);
        let KMonat, zJahr, zMonat;
        if (isCalculatorMode && subType !== "laufzeit") {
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
        if (subType === "laufzeit") {
          textDisplay = `${printNumber(KMonat)} € zu ${printNumber(pMonat)} % p. a. ergeben ${zTotal} € Zinsen. Wie viele Monate?`;
          s = `${printNumber(KMonat)} € · ${printNumber(pMonat)} : 100 = ${zJahr} € im Jahr<br>` +
            `${zJahr} € : 12 = ${zMonat} € im Monat<br>${zTotal} : ${zMonat} = <b>${monateWord}</b>`;
          recordQuality([KMonat, pMonat, zTotal], m, subType);
          answer = numericAnswer(m);
          break;
        }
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
      const isAdd = useFirstOperation ?? chance(0.5);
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

    case "groessen_plus_minus": {
      const pairs = [
        ["cm", "mm", 10], ["m", "cm", 100], ["km", "m", 1000],
        ["kg", "g", 1000], ["t", "kg", 1000], ["l", "ml", 1000],
        ["h", "min", 60], ["min", "s", 60],
      ];
      if (grade >= 6) pairs.push(["m²", "dm²", 100], ["dm³", "cm³", 1000]);
      const [large, small, factor] = pick(pairs);
      const add = options.variant ? options.variant === "add" : chance(0.5);
      const a = randInt(2, 20);
      const step = factor === 60 ? 3 : grade === 5 ? factor / 10 : 1;
      const b = randInt(1, factor / step - 1) * step;
      const result = a * factor + (add ? b : -b);
      const op = add ? "+" : "−";
      const smallResult = result + " " + small;
      const largeResult = formatUtils.formatNumber(result / factor, { maxDecimals: 3 }) + " " + large;
      const terms = [a + " " + large, b + " " + small];
      if (add && chance(0.5)) terms.reverse();
      textDisplay = terms.join(" " + op + " ") + " =";
      if (isQuizMode) textDisplay += "<br>Gib das Ergebnis mit einer der beiden Einheiten an.";
      s = a * factor + " " + small + " " + op + " " + b + " " + small +
        " = " + smallResult + " = " + largeResult;
      answer = numericAnswer(result, {
        unit: small,
        alternative: { unit: large, value: result / factor },
      });
      recordQuality([a, b], smallResult, add ? "add" : "subtract", [large, small]);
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
      const unitType = window.MTGTaskTypes?.variantChoices?.einheiten?.[options.variant];
      const group = unitGroups.find((entry) => entry.type === unitType) ?? pick(unitGroups);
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
      taskHelp = {
        text: `${title}\n\\(\\begin{array}{lcl}\\hline ${rows.join(" \\\\ ")} \\\\ \\hline\\end{array}\\)`,
      };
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
      const [figure, target] = (options.variant ?? "").split("_");
      const index = ["quadrat", "rechteck", "dreieck"].indexOf(figure);
      const maximum = grade >= 7 ? 2 : 1;
      const fixed = index >= 0 && index <= maximum;
      const shapeType = fixed ? index : randInt(0, maximum);
      const goal = fixed && (target === "A" || target === "u")
        ? target
        : fixed && figure === "dreieck" && target === "seite"
          ? "A"
          : pick(["A", "u"]);
      const lengthUnits = ["cm", "dm", "m"];
      const unit = pick(lengthUnits);
      const shape = ["quadrat", "rechteck", "dreieck"][shapeType];
      const reverse = fixed ? ["seite", "offen"].includes(target) : chance(0.4);
      const triangle = shapeType === 2;
      const area = goal === "A";
      const trianglePerimeter = triangle && !area;
      const open = fixed ? target === "offen" : reverse && shapeType !== 0 && (trianglePerimeter || chance(0.5));
      if (open) {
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
    case "kgv_ggt": {
      const variant = options.variant ?? pick(["kgv", "ggt"]);
      const isLcm = variant === "kgv";
      // Kleine Faktoren halten die Vielfachenlisten überschaubar.
      const factor = randInt(1, isLcm ? 5 : 10);
      const first = randInt(2, 8);
      const a = factor * first;
      const b = factor * randInt(first + 1, 10);
      const result = isLcm ? mathUtils.getLcm(a, b) : mathUtils.getGcd(a, b);
      const name = isLcm ? "kgV" : "ggT";
      const target = isLcm
        ? "das kleinste gemeinsame Vielfache"
        : "den größten gemeinsamen Teiler";
      textDisplay = `Bestimme ${target} (${name}) von ${a} und ${b}.`;

      const list = (n) => {
        const values = [];
        if (isLcm) {
          for (let i = n; i <= result; i += n) values.push(i);
        } else {
          for (let i = 1; i <= n; i++) {
            if (n % i === 0) values.push(i);
          }
        }
        const entries = values.map((value) =>
          value === result ? `<strong>${value}</strong>` : value,
        );
        return isLcm
          ? `Vielfache von ${n}: ${entries.join(", ")}, …`
          : `Teiler von ${n}: ${entries.join(", ")}`;
      };
      s = `${list(a)}<br>${list(b)}<br><strong>${name}(${a}, ${b}) = ${result}</strong>`;
      recordQuality([a, b], result, variant);
      if (isQuizMode) answer = numericAnswer(result);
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
      const special = Math.random();
      if (special < 0.2) {
        const all = special >= 0.1;
        const rhs = all ? b : d;
        const fmt = (n) => printNumber(n / scale);
        const side = (n) => fmt(a) + "x " + (n < 0 ? "− " : "+ ") + fmt(Math.abs(n));
        const equation = side(b) + " = " + side(rhs);
        const conclusion = all ? "Unendlich viele Lösungen" : "Keine Lösung";
        textDisplay = "Löse die Gleichung schrittweise:<br>" + equation;
        textPrint = textDisplay + space(2);
        s = equation + "<br>Auf beiden Seiten " + fmt(a) + "x abziehen:<br>" +
          fmt(b) + " = " + fmt(rhs) + (all ? " ist immer wahr." : " ist falsch.") +
          "<br>" + conclusion + ".";
        answer = { kind: "linear", solutionSet: all ? "all" : "none" };
        recordQuality([a, b, rhs], conclusion, answer.solutionSet);
        break;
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
      answer = { kind: "linear", value: x };
      break;
    }
    case "lineare_gleichungssysteme": {
      const methods = {
        gleichsetzen: "Gleichsetzungsverfahren",
        einsetzen: "Einsetzungsverfahren",
        addition: "Additionsverfahren",
      };
      const variants = Object.keys(
        window.MTGTaskTypes.variantChoices.lineare_gleichungssysteme,
      );
      const variant = variants.includes(options.variant)
        ? options.variant
        : pick(variants);
      const [baseMethod, transformation] = variant.split("_");
      const isFree = variant === "frei";
      const transformed = transformation === "umformen";
      const method = isFree ? pick(Object.keys(methods)) : baseMethod;
      const x = randInt(-9, 9);
      const y = randInt(-9, 9);
      const randomNonzero = () =>
        randIntWhere(-7, 7, (value) => value !== 0);
      let ready;
      let masks = null;
      let solution;
      let qualityValues = [x, y];

      if (method === "gleichsetzen") {
        const firstSlope = randomNonzero();
        let secondSlope = randomNonzero();
        while (firstSlope === secondSlope) secondSlope = randomNonzero();
        const firstConstant = y - firstSlope * x;
        const secondConstant = y - secondSlope * x;
        qualityValues.push(
          firstSlope,
          firstConstant,
          secondSlope,
          secondConstant,
        );
        ready = [
          linearSystemIsolatedEquation(firstSlope, firstConstant),
          linearSystemIsolatedEquation(secondSlope, secondConstant),
        ];
        if (transformed) {
          const count = randInt(1, 2);
          const indices = count === 2 ? [0, 1] : [randInt(0, 1)];
          masks = [];
          indices.forEach((index) => {
            masks[index] = linearSystemMaskIsolated(
              ready[index],
              index === 0 ? firstSlope : secondSlope,
              index === 0 ? firstConstant : secondConstant,
            );
          });
        }
        const coefficient = firstSlope - secondSlope;
        solution = `Gleichsetzen:
      \\[ \\begin{aligned}
        ${ready[0].right} &= ${ready[1].right} \\\\
        ${linearSystemVariableTerm(coefficient, "x")} &= ${secondConstant - firstConstant}
        ${Math.abs(coefficient) === 1 && coefficient > 0 ? "" : `\\\\ x &= ${x}`}
      \\end{aligned} \\]
      In I einsetzen:
      \\[ y = ${firstSlope}\\cdot (${x}) ${firstConstant >= 0 ? "+" : "-"} ${Math.abs(firstConstant)} = ${y}. \\]`;
      } else if (method === "einsetzen") {
        const slope = randomNonzero();
        const constant = y - slope * x;
        let a = randomNonzero();
        const b = randomNonzero();
        while (a + b * slope === 0) a = randomNonzero();
        const rhs = a * x + b * y;
        const coefficient = a + b * slope;
        qualityValues.push(slope, constant, a, b, rhs);
        ready = [
          linearSystemIsolatedEquation(slope, constant),
          linearSystemStandardEquation(a, b, rhs),
        ];
        if (transformed) {
          const count = randInt(1, 2);
          const indices = count === 2 ? [0, 1] : [randInt(0, 1)];
          masks = [];
          indices.forEach((index) => {
            masks[index] =
              index === 0
                ? linearSystemMaskIsolated(ready[index], slope, constant)
                : linearSystemMaskStandard(
                    ready[index],
                    a,
                    b,
                    rhs,
                  );
          });
        }
        solution = `I in II einsetzen:
      \\[ \\begin{aligned}
        ${linearSystemVariableTerm(a, "x")} ${b >= 0 ? "+" : "-"} ${Math.abs(b)}\\cdot\\left(${ready[0].right}\\right) &= ${ready[1].right} \\\\
        ${linearSystemExpression(
          { coefficient, variable: "x" },
          { coefficient: b * constant },
        )} &= ${ready[1].right} \\\\
        ${linearSystemVariableTerm(coefficient, "x")} &= ${rhs - b * constant}
        ${Math.abs(coefficient) === 1 && coefficient > 0 ? "" : `\\\\ x &= ${x}`}
      \\end{aligned} \\]
      In I einsetzen:
      \\[ y = ${slope}\\cdot (${x}) ${constant >= 0 ? "+" : "-"} ${Math.abs(constant)} = ${y}. \\]`;
      } else {
        const a = randomNonzero();
        const b = randomNonzero();
        let secondY = randomNonzero();
        while (b + secondY === 0) secondY = randomNonzero();
        const firstRhs = a * x + b * y;
        const secondRhs = -a * x + secondY * y;
        qualityValues.push(a, b, firstRhs, -a, secondY, secondRhs);
        ready = [
          linearSystemStandardEquation(a, b, firstRhs),
          linearSystemStandardEquation(-a, secondY, secondRhs),
        ];
        if (transformed) {
          const count = randInt(1, 2);
          const indices = count === 2 ? [0, 1] : [randInt(0, 1)];
          masks = [];
          indices.forEach((index) => {
            masks[index] = linearSystemMaskStandard(
              ready[index],
              index === 0 ? a : -a,
              index === 0 ? b : secondY,
              index === 0 ? firstRhs : secondRhs,
            );
          });
        }
        const sumCoefficient = b + secondY;
        solution = `I + II eliminiert \\(x\\):
      \\[ \\begin{aligned}
        ${linearSystemVariableTerm(sumCoefficient, "y")} &= ${firstRhs + secondRhs}
        ${Math.abs(sumCoefficient) === 1 && sumCoefficient > 0 ? "" : `\\\\ y &= ${y}`}
      \\end{aligned} \\]
      In I einsetzen:
      \\[ \\begin{aligned}
        ${linearSystemVariableTerm(a, "x")} ${b >= 0 ? "+" : "-"} ${Math.abs(b)}\\cdot (${y}) &= ${firstRhs} \\\\
        ${linearSystemVariableTerm(a, "x")} &= ${firstRhs - b * y} \\\\
        x &= ${x}
      \\end{aligned} \\]`;
      }

      const system = linearSystemSteps(ready, masks);
      const instruction =
        isFree
          ? "Löse das System. Wähle ein geeignetes Verfahren:"
          : `Löse mit dem ${methods[method]}:`;
      recordQuality(qualityValues, `${x}|${y}`, method, [
        method,
        transformed ? "umformen" : "normal",
      ]);
      return finish({
        textDisplay: `${instruction}<br>\\(${system.display}\\)`,
        textPrint: `${instruction}<br>\\(${system.display}\\)${space(2)}`,
        s: `${system.preparation}${solution}
      Lösung: \\(\\boldsymbol{\\mathbb{L}=\\{(${x}\\mid ${y})\\}}\\).`,
        answer: null,
        punkte: transformed ? 4 : 3,
      });
    }
    case "quadratische_gleichungen":
    case "quadratische_normalform_umgeformt": {
      const rearrangedNormalForm = type === "quadratische_normalform_umgeformt";
      if (isQuizMode && rearrangedNormalForm) return null;
      const variants = rearrangedNormalForm
        ? ["q_rechts", "px_rechts", "beides_rechts"]
        : Object.keys(
            (isQuizMode
              ? window.MTGTaskTypes.quizVariantChoices
              : window.MTGTaskTypes.variantChoices
            ).quadratische_gleichungen,
          );
      const variant = variants.includes(options.variant)
        ? options.variant
        : pick(variants);
      const exactNumber = (value) =>
        formatUtils.formatNumber(value, { maxDecimals: 4 });
      const signedConstant = (value) =>
        value >= 0
          ? `+ ${exactNumber(value)}`
          : `- ${exactNumber(Math.abs(value))}`;
      const linearFactor = (value) =>
        value === 0
          ? "x"
          : `x ${value > 0 ? "-" : "+"} ${exactNumber(Math.abs(value))}`;
      let roots;
      let exactRoots;
      const radicalPair = (center, radicand) => {
        const offset = center ? exactNumber(center) : "";
        const radical = `\\sqrt{${exactNumber(radicand)}}`;
        return [offset + "-" + radical, offset + (center ? "+" : "") + radical];
      };
      const roundedResult = (value) =>
        ` ${formatTaskResult(value, true)}`.trim();
      const solutionKindRoll = Math.random();
      const drawnSolutionKind =
        isQuizMode || solutionKindRoll < 0.5
          ? "integer"
          : solutionKindRoll < 0.8
            ? "decimal"
            : "rounded";
      const randomDecimal = () => {
        let numerator;
        do {
          numerator = randInt(11, 999);
        } while (numerator % 100 === 0);
        return numerator / 100;
      };
      const randomNonSquare = () => {
        let value;
        do {
          value = randInt(2, 500);
        } while (Number.isInteger(Math.sqrt(value)));
        return value;
      };
      const outcomeRoll = Math.random();
      const outcome =
        variant === "normalform"
          ? outcomeRoll < 0.1
            ? "one"
            : outcomeRoll < 0.2
              ? "none"
              : "two"
          : "two";
      const solutionKind =
        outcome === "one"
          ? "integer"
          : outcome === "none"
            ? "none"
            : drawnSolutionKind;
      let equation = "";
      let valuesForQuality = [];

      if (
        variant === "rein" ||
        variant === "rein_koeffizient" ||
        variant === "rein_konstante"
      ) {
        const coefficient = variant === "rein" ? 1 : randInt(2, 12);
        const root =
          solutionKind === "integer"
            ? randInt(1, isQuizMode ? 12 : 20)
            : solutionKind === "decimal"
              ? randomDecimal()
              : Math.sqrt(randomNonSquare());
        const quotient = root ** 2;
        const rightHandSide = coefficient * quotient;
        const constant = -rightHandSide;

        if (variant === "rein") {
          equation = `x^{2} = ${exactNumber(quotient)}`;
        } else if (variant === "rein_koeffizient") {
          equation = `${coefficient}x^{2} = ${exactNumber(rightHandSide)}`;
        } else {
          equation =
            constant === 0
              ? `${coefficient}x^{2} = 0`
              : `${coefficient}x^{2} ${signedConstant(constant)} = 0`;
        }

        const isolationSteps =
          variant === "rein"
            ? `x^{2} &= ${exactNumber(quotient)}`
            : variant === "rein_koeffizient"
              ? `${coefficient}x^{2} &= ${exactNumber(rightHandSide)}
                &&|\\,: ${coefficient} \\\\
                x^{2} &= ${exactNumber(quotient)}`
              : constant === 0
                ? `${coefficient}x^{2} &= 0
                  &&|\\,: ${coefficient} \\\\
                  x^{2} &= 0`
                : `${coefficient}x^{2} ${signedConstant(constant)} &= 0
                  &&|\\,${signedConstant(-constant)} \\\\
                  ${coefficient}x^{2} &= ${exactNumber(rightHandSide)}
                  &&|\\,: ${coefficient} \\\\
                  x^{2} &= ${exactNumber(quotient)}`;

        valuesForQuality = [coefficient, rightHandSide];
        {
          s = `\\[ \\begin{aligned}
            ${isolationSteps} \\\\
            x_{1,2} &= \\pm\\sqrt{${exactNumber(quotient)}} \\\\
            x_1 &${roundedResult(root)} \\\\
            x_2 &${roundedResult(-root)}
          \\end{aligned} \\]`;
          if (solutionKind === "rounded") exactRoots = radicalPair(0, quotient);
          roots = [-root, root];
        }
      } else if (variant === "nullprodukt") {
        let firstRoot;
        let secondRoot;
        let first;
        let second;
        if (solutionKind === "rounded") {
          const radicand = randomNonSquare();
          const root = Math.sqrt(radicand);
          exactRoots = radicalPair(0, radicand);
          firstRoot = -root;
          secondRoot = root;
          first = `x + \\sqrt{${radicand}}`;
          second = `x - \\sqrt{${radicand}}`;
        } else {
          const createRoot = () => {
            if (solutionKind === "integer") return randInt(-12, 12);
            return randomDecimal() * pick([-1, 1]);
          };
          firstRoot = createRoot();
          do {
            secondRoot = createRoot();
          } while (secondRoot === firstRoot);
          first = linearFactor(firstRoot);
          second = linearFactor(secondRoot);
        }
        equation = `(${first})(${second}) = 0`;
        valuesForQuality = [firstRoot, secondRoot];
        s = `Nach dem Satz vom Nullprodukt muss mindestens ein Faktor null sein.
          \\[ \\begin{aligned}
            ${first} &= 0 &&\\text{oder}& ${second} &= 0 \\\\
            x_1 &${roundedResult(firstRoot)} &&& x_2 &${roundedResult(secondRoot)}
          \\end{aligned} \\]`;
        roots = [firstRoot, secondRoot];
      } else if (variant === "normalform" || rearrangedNormalForm) {
        const center = randIntWhere(-10, 10, (value) => value !== 0);
        const p = -2 * center;
        const radicand =
          outcome === "one"
            ? 0
            : outcome === "none"
              ? -randInt(1, 20)
              : solutionKind === "integer"
                ? randInt(1, 20) ** 2
                : solutionKind === "decimal"
                  ? Math.round(randomDecimal() ** 2 * 10000) / 10000
                  : randomNonSquare();
        const q = p ** 2 / 4 - radicand;
        const actualRadicand = radicand;
        const pxTerm = formatUtils.formatCoefficient(p, "x", {
          format: exactNumber,
          signed: true,
        });
        const qTerm = signedConstant(q);
        if (variant === "q_rechts") {
          equation = `x^{2} ${pxTerm} = ${exactNumber(-q)}`;
        } else if (variant === "px_rechts") {
          equation = `x^{2}${q === 0 ? "" : ` ${qTerm}`} = ${formatUtils.formatCoefficient(-p, "x", { format: exactNumber })}`;
        } else if (variant === "beides_rechts") {
          const rightSide = `${formatUtils.formatCoefficient(-p, "x", { format: exactNumber })}${q === 0 ? "" : ` ${signedConstant(-q)}`}`;
          equation = `x^{2} = ${rightSide}`;
        } else {
          equation = `x^{2} ${pxTerm}` + (q === 0 ? "" : ` ${qTerm}`) + " = 0";
        }
        valuesForQuality = [p, q];
        const transform = rearrangedNormalForm
          ? `Bringe alle Terme auf eine Seite:
              \\[ x^{2} ${pxTerm}${q === 0 ? "" : ` ${qTerm}`} = 0. \\]
              `
          : "";
        const formula = `${transform}Mit der p-q-Formel gilt:
          \\[ x_{1,2}=-\\frac{p}{2}\\pm
          \\sqrt{\\left(\\frac{p}{2}\\right)^{2}-q}. \\]`;
        if (actualRadicand < 0) {
          s = `${formula}
            Mit \\(p=${exactNumber(p)}\\) und \\(q=${exactNumber(q)}\\) folgt
            \\[
              x_{1,2}
              = ${exactNumber(center)}
              \\pm\\sqrt{${exactNumber(actualRadicand)}}.
            \\]
            Unter der Wurzel steht eine negative Zahl. Daher gibt es keine reelle Lösung.<br>`;
          roots = [];
        } else if (actualRadicand === 0) {
          s = `${formula}
            Mit \\(p=${exactNumber(p)}\\) und \\(q=${exactNumber(q)}\\) folgt
            \\[
              x=${exactNumber(center)}\\pm\\sqrt{0}
              =${exactNumber(center)}.
            \\]
            Die Diskriminante ist null. Es gibt genau eine Lösung.<br>`;
          roots = [center];
        } else {
          const rootDelta = Math.sqrt(actualRadicand);
          const firstResult = center - rootDelta;
          const secondResult = center + rootDelta;
          s = `${formula}
            Mit \\(p=${exactNumber(p)}\\) und \\(q=${exactNumber(q)}\\) folgt
            \\[ \\begin{aligned}
              x_1
              &=${exactNumber(center)}-\\sqrt{${exactNumber(actualRadicand)}}
              ${roundedResult(firstResult)} \\\\
              x_2
              &=${exactNumber(center)}+\\sqrt{${exactNumber(actualRadicand)}}
              ${roundedResult(secondResult)}
            \\end{aligned} \\]`;
          if (solutionKind === "rounded") exactRoots = radicalPair(center, actualRadicand);
          roots = [firstResult, secondResult];
        }
      } else {
        const coefficient = randInt(1, 6);
        const center = randInt(-10, 10);
        const quotient =
          solutionKind === "integer"
            ? randInt(1, 20) ** 2
            : solutionKind === "decimal"
              ? Math.round(randomDecimal() ** 2 * 10000) / 10000
              : randomNonSquare();
        const constant = -coefficient * quotient;
        const factor = `(${linearFactor(center)})^{2}`;
        equation = `${coefficient === 1 ? "" : coefficient}${factor} ${signedConstant(constant)} = 0`;
        valuesForQuality = [coefficient, center, constant];
        {
          const root = Math.sqrt(quotient);
          const firstResult = center - root;
          const secondResult = center + root;
          s = `\\[ \\begin{aligned}
            ${coefficient === 1 ? "" : `${coefficient}\\,`}${factor}
            ${signedConstant(constant)} &= 0 &&|\\,${signedConstant(
              -constant,
            )} \\\\
            ${coefficient === 1 ? "" : `${coefficient}\\,${factor} &= ${exactNumber(-constant)} &&|\\,: ${coefficient} \\\\`}
            ${factor} &= ${exactNumber(quotient)} \\\\
            ${linearFactor(center)} &= \\pm\\sqrt{${exactNumber(quotient)}} \\\\
            x_1 &${roundedResult(firstResult)} \\\\
            x_2 &${roundedResult(secondResult)}
          \\end{aligned} \\]`;
          if (solutionKind === "rounded") exactRoots = radicalPair(center, quotient);
          roots = [firstResult, secondResult];
        }
      }

      const solutionSet = roots.length
        ? `\\mathbb{L}=\\left\\{${(exactRoots ?? roots.sort((a, b) => a - b).map(exactNumber))
            .join(";\\,")}\\right\\}`
        : "\\mathbb{L}=\\varnothing";
      s += `\n          \\(\\boldsymbol{${solutionSet}}\\)`;
      const roundingNote =
        solutionKind === "rounded"
          ? "<br>Runde Dezimalwerte auf zwei Nachkommastellen."
          : "";
      textDisplay = `Bestimme die Lösungsmenge.<br>\\( ${equation} \\)${roundingNote}`;
      if (isQuizMode) {
        textDisplay +=
          "<br>Gib beide Lösungen mit einem Semikolon dazwischen ein.";
        answer = listAnswer(roots);
      }
      textPrint = `Bestimme die Lösungsmenge: \\( ${equation} \\)${roundingNote}${space(2)}`;
      recordQuality(valuesForQuality, solutionSet, variant, [
        outcome,
        solutionKind,
      ]);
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
        textDisplay += "<br>Gib die Gleichung in der Form \\(y = \\ldots\\) ein.";
        answer = expressionAnswer(finalAnswerExpression, {
          isolatedVariable: "y",
        });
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
    case "terme_umformen": {
      const vars = ["x", "y", "z", "a", "b"];
      let selectedVars = fisherYatesShuffle(vars).slice(0, 2);
      if (chance(0.5)) selectedVars[1] = "";

      const isSummaryTask = type === "terme_zusammenfassen";
      // Benannte Modi statt Zahlen: collect = zusammenfassen, expand = ausmultiplizieren, factor = ausklammern,
      // expandCollect = Klammer auflösen und zusammenfassen (nur Arbeitsblatt), minusBracket = Minusklammer.
      let modePool;
      if (isSummaryTask) modePool = ["collect"];
      else {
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
    case "potenzfunktionen":
    case "exponentialfunktionen":
    case "sinusfunktionen": {
      const md = type === "potenzfunktionen" ? "p" : type === "sinusfunktionen" ? "s" : "e";
      const sinus = md === "s";
      const variants = window.MTGTaskTypes.functionVariants(type, options.mode);
      const goal = Object.hasOwn(variants, options.variant)
        ? options.variant : pick(Object.keys(variants));
      const solver = MTGFunctionSolver;
      const math = term => "\\(" + term + "\\)";
      const num = v => solver.tex(solver.fd(v));
      const sign = pick([-1, 1]);
      const valueTask = goal === "wert";
      const f = { a: sign * pick([1, 2]) };
      let xs = [-2, -1, 0, 1, 2];
      let x = pick([-2, -1, 2, 3]);
      if (md === "p") {
        f.n = pick([-2, -1, 2, 3]);
        if (valueTask) {
          if (isCalculatorMode) {
            f.a = sign * randInt(5, 28) / 10;
            x = pick([-1, 1]) * randInt(12, 35) / 10;
          } else if (f.n < 0) x = pick([-2, -1, 1, 2]);
        } else if (f.n < 0) {
          f.a = sign;
          xs = [-2, -1, -0.5, 0.5, 1, 2];
        } else {
          f.a = sign * (f.n === 3 ? 0.5 : pick([0.5, 1]));
        }
      } else if (md === "e") {
        f.a = valueTask ? pick([1, 2, 3]) : 1;
        f.b = pick([0.5, 2]);
        if (goal === "ablesen") f.a = pick([0.5, 1, 1.5]);
        if (isCalculatorMode && valueTask) {
          f.b = randInt(101, 175) / 100;
          x = randInt(2, 6);
        } else if (isCalculatorMode && goal === "zeichnen") {
          f.b = pick([0.6, 0.8, 1.25, 1.5, 2]);
        }
      } else {
        f.b = pick([0.5, 1, 2]);
        x = randInt(3, 29) / 10;
        xs = [0, 0.5, 1, 1.5, 2];
      }
      const result = solver.berechne(md, f, xs);
      const fn = solver.fnOf(md, f);
      const equation = math("f(x)=" + result.tex);
      const angle = sinus ? " (Bogenmaß)" : "";
      const rounding = " Runde bei Bedarf auf zwei Nachkommastellen.";
      const values = [f.a, f.n ?? f.b];
      let solutionKey = result.tex;
      punkte = 1;
      if (valueTask) {
        const y = fn(x);
        const exact = Math.abs(y - Math.round(y * 100) / 100) < 1e-9;
        textDisplay = equation + angle + "<br>" + math("f(" + num(x) + ")=") + blank(1.8);
        if (!exact) textDisplay += rounding;
        const term = result.tex.replace("x", md === "e" ? "{" + num(x) + "}" : "(" + num(x) + ")");
        s = math("f(" + num(x) + ")=" + term + (exact ? "=" : "\\approx ") + solver.dd(y));
        values.push(x);
        solutionKey = solver.dd(y);
      } else if (goal === "ablesen") {
        const form = {p:"ax^n", e:"a\\cdot b^x", s:"a\\sin(bx),\\ b>0"}[md];
        textDisplay = "Lies die Funktionsgleichung der Form " + math("f(x)=" + form) + " ab" + angle + ".";
        s = equation;
        punkte = 2;
      } else {
        const draw = goal === "zeichnen";
        const table = !sinus || !draw;
        textDisplay = (table ? "Ergänze die Wertetabelle für " : "Zeichne den Graphen von ") + equation + angle;
        textDisplay += table && draw ? " und zeichne den Graphen." : ".";
        if (table) {
          const render = filled => htmlUtils.buildValueTable(xs, v => Math.round(fn(v)*100)/100, {filled, centered:false});
          if (sinus || (md === "e" && isCalculatorMode)) textDisplay += rounding;
          textDisplay += render(false);
          s = render(true);
        }
        if (draw) punkte = table ? 3 : 2;
      }
      if (goal === "zeichnen" || goal === "ablesen") {
        // Zwei Kästchen Reserve an jeder Seite, auch bei asymmetrischen Graphen.
        const unitX = sinus ? Math.PI / 2 : 1;
        const left = sinus ? -unitX : -3;
        const right = sinus ? 2 * Math.PI + unitX : 3;
        const ys = sinus ? [-Math.abs(f.a), Math.abs(f.a)] : result.werte;
        const top = Math.ceil(2 * Math.max(0, ...ys)) / 2 + 1;
        const bottom = Math.floor(2 * Math.min(0, ...ys)) / 2 - 1;
        const sc = 30;
        const svg = MTGFunctionRenderer.zeichneAlsSvg(result, {
          W: Math.round(sc * (right-left)), H: sc * (top-bottom),
          ox: -left * sc, oy: top * sc, sc, step: 1, gridStep: 0.5,
          angularGrid: sinus, labels: false, details: false,
        });
        if (goal === "ablesen") {
          textDisplay += "<br>" + svg;
          textPrint = textDisplay + space(0.6);
        } else {
          textDisplay += sinus
            ? "<br>" + math("0\\le x\\le 2\\pi") + ", 2 Kästchen entsprechen auf der x-Achse " + math("\\pi/2") + ", auf der y-Achse 1."
            : "<br>" + math("-2\\le x\\le 2" + (f.n < 0 ? ",\\ x\\ne 0" : "")) + ", 1 Einheit = 2 Kästchen.";
          textPrint = textDisplay + "<br>" + karo(2*(top-bottom), Math.round(2*(right-left)/unitX));
          s += "<br>" + svg;
        }
      }
      recordQuality(values, solutionKey, goal);
      break;
    }
    case "lineare_funktionen_zeichnen":
    case "funktionen": {
      const solver = MTGFunctionSolver;
      const linear = type === "lineare_funktionen_zeichnen";
      const md = linear ? "l" : "q";
      const variants = window.MTGTaskTypes.functionVariants(type, options.mode);
      const variant = Object.hasOwn(variants, options.variant)
        ? options.variant
        : pick(Object.keys(variants));
      const goal = variant.split("_")[1];
      const tr = isCalculatorMode;
      const math = (term) => "\\(" + term + "\\)";
      const n = (value) => solver.tex(solver.fd(value));
      const par = (value) => (value < 0 ? "(" + n(value) + ")" : n(value));
      const sign = pick([-1, 1]);
      const graph =
        goal === "graph" ||
        goal === "ablesen" ||
        (!linear && goal === "tabelle");
      const x = tr
        ? (randInt(2, 35) / 10) * pick([-1, 1])
        : pick([-3, -2, -1, 1, 2, 3]);
      let f;
      if (linear) {
        if (graph) {
          const a = sign * pick([0.5, 1, 1.5]);
          const root = pick([-2, -1, 0, 1, 2]);
          f = { a, b: -a * root };
        } else if (goal === "null") {
          const a = sign * (tr ? randInt(6, 29) / 10 : pick([1, 2, 3, 4, 5]));
          const root =
            (tr ? randInt(5, 55) / 10 : randInt(1, 6)) * pick([-1, 1]);
          f = { a, b: -a * root };
        } else {
          f = {
            a: sign * (tr ? randInt(4, 32) / 10 : pick([1, 2, 3, 4])),
            b: tr ? randInt(-65, 65) / 10 : randInt(-6, 6),
          };
        }
      } else if (graph) {
        // Fünf Stützstellen symmetrisch zum Scheitel, alle auf dem Halbraster.
        f = {
          form: "w",
          a: sign * pick([0.5, 1]),
          b: pick([-2, -1, 1, 2]),
          c: tr ? randInt(-4, 4) / 2 : randInt(-2, 2),
        };
      } else if (goal === "normal") {
        const p = pick([-7, -5, -4, -3, -2, 2, 3, 4, 5, 7]);
        f = { form: "g", a: 1, b: p, c: pick([-1, 1]) * randInt(1, 10) };
      } else if (goal === "null") {
        const a = sign * (tr ? pick([0.5, 2, 4]) : pick([1, 2, 3]));
        const r = tr ? randInt(2, 9) / 2 : randInt(1, 4);
        const form = pick(
          tr
            ? ["pure", "factor", "vertex", "general"]
            : ["pure", "factor", "vertex"],
        );
        if (form === "vertex")
          f = { form: "w", a, b: pick([-3, -2, -1, 1, 2, 3]), c: -a * r * r };
        if (form === "pure") f = { form: "g", a, b: 0, c: -a * r * r };
        if (form === "factor") f = { form: "g", a, b: -a * r, c: 0 };
        if (form === "general")
          f = {
            form: "g",
            a,
            b: pick([-5, -3, 3, 5]),
            c: -sign * randInt(1, 8),
          };
      } else if (goal === "scheitel") {
        const a = sign * pick([0.5, 1, 1.5, 2, 2.5]);
        f = {
          form: "g",
          a,
          b: a * pick([-7, -5, -3, 3, 5, 7]),
          c: randInt(-50, 50) / 10,
        };
      } else {
        f = {
          form: "g",
          a: sign * (tr ? randInt(5, 25) / 10 : pick([1, 2])),
          b: 0,
          c: tr ? randInt(-50, 50) / 10 : randInt(-5, 5),
        };
      }
      const center = !linear && graph ? -f.b : 0;
      const xs = [-2, -1, 0, 1, 2].map((v) => center + v);
      const result = solver.berechne(md, f, xs);
      const fn = solver.fnOf(md, f);
      const y = Math.round(fn(x) * 1e4) / 1e4;
      const equation = math("f(x)=" + result.tex);
      const substitution = result.tex.replace("x", "(" + n(x) + ")");
      const evaluation = "f(" + n(x) + ")=" + substitution + "=" + n(y);
      let qualityResult = null;
      const values = linear ? [f.a, f.b] : solver.co(f);
      punkte = 1;

      if (goal === "wert") {
        textDisplay = equation + "<br>" + math("f(" + n(x) + ")=") + blank(1.7);
        s = math(evaluation);
        qualityResult = y;
        values.push(x);
      } else if (goal === "punkt") {
        const inverse = chance(0.5);
        const coord = inverse ? "x\\mid " + n(y) : n(x) + "\\mid y";
        textDisplay =
          "Ergänze " +
          math("P(" + coord + ")") +
          " auf dem Graphen von " +
          equation +
          ".";
        if (!inverse) {
          textDisplay += "<br>" + math("y=") + blank(1.7);
          s = math(evaluation);
          qualityResult = y;
        } else {
          textDisplay += linear
            ? "<br>" + math("x=") + blank(1.7)
            : " Gib alle möglichen Werte für x an.";
          s = math(
            result.tex +
              "=" +
              n(y) +
              "\\Rightarrow " +
              (linear ? "x" : "x^2") +
              "=\\frac{" +
              n(y) +
              "-" +
              par(linear ? f.b : f.c) +
              "}{" +
              n(f.a) +
              "}=" +
              n(linear ? x : x * x),
          );
          if (!linear) s += math("\\Rightarrow x=\\pm " + n(Math.abs(x)));
          qualityResult = linear ? x : Math.abs(x);
        }
        values.push(inverse ? y : x);
      } else if (goal === "probe") {
        const onGraph = chance(0.5);
        const test = y + (onGraph ? 0 : pick([-2, -1, 1, 2]));
        qualityResult = onGraph ? "ja" : "nein";
        textDisplay =
          "Liegt " +
          math("P(" + n(x) + "\\mid " + n(test) + ")") +
          " auf dem Graphen von " +
          equation +
          "?";
        textPrint = textDisplay + space(0.6);
        s =
          math(evaluation + (onGraph ? "" : "\\ne " + n(test))) +
          (onGraph ? " – ja." : " – nein.");
        values.push(x, test);
      } else if (goal === "tabelle") {
        const table = (filled) =>
          htmlUtils.buildValueTable(xs, (v) => Math.round(fn(v) * 100) / 100, {
            filled,
            centered: false,
          });
        textDisplay =
          "Ergänze die Wertetabelle für " +
          equation +
          (linear ? "." : " und zeichne den Graphen.") +
          table(false);
        s = table(true);
        qualityResult = result.werte.map(n).join("|");
        punkte = linear ? 1 : 3;
      } else if (goal === "graph") {
        textDisplay =
          "Zeichne den Graphen von " + equation + " und gib die Nullstelle an.";
        qualityResult = result.roots[0];
        s = math("x_0=" + n(qualityResult));
        punkte = 2;
      } else if (goal === "ablesen") {
        textDisplay = linear
          ? "Lies die Funktionsgleichung ab."
          : "Lies die Funktionsgleichung in Scheitelpunktform ab.";
        s = equation;
        qualityResult = result.tex;
        punkte = 2;
      } else if (goal === "scheitel") {
        const { x: h, y: k } = result.vertex;
        qualityResult = n(h) + "|" + n(k);
        textDisplay = "Berechne den Scheitelpunkt von " + equation + ".";
        s =
          math(
            "x_S=\\frac{-(" + n(f.b) + ")}{2\\cdot " + par(f.a) + "}=" + n(h),
          ) +
          "<br>" +
          math(
            "y_S=f(" +
              n(h) +
              ")=" +
              n(k) +
              "\\Rightarrow S(" +
              n(h) +
              "\\mid " +
              n(k) +
              ")",
          );
        punkte = 2;
      } else if (linear) {
        textDisplay =
          "Berechne die Nullstelle von " +
          equation +
          ".<br>" +
          math("x_0=") +
          blank(1.7);
        qualityResult = result.roots[0];
        s = math(
          result.tex +
            "=0\\Rightarrow x_0=\\frac{" +
            n(-f.b) +
            "}{" +
            n(f.a) +
            "}=" +
            n(qualityResult),
        );
      } else {
        const rounded = result.roots.some(
          (v) => Math.abs(v * 100 - Math.round(v * 100)) > 1e-8,
        );
        textDisplay =
          "Berechne die Nullstellen von " +
          equation +
          "." +
          (rounded ? " Runde auf zwei Nachkommastellen." : "");
        s = math(result.tex + "=0") + "<br>";
        if (f.form === "w" || f.b === 0) {
          const base =
            f.form === "w" ? "(x" + (f.b > 0 ? "+" : "") + n(f.b) + ")" : "x";
          s += math(
            base +
              "^2=" +
              n(-f.c / f.a) +
              "\\Rightarrow " +
              base +
              "=\\pm " +
              n(Math.sqrt(-f.c / f.a)),
          );
        } else if (!f.c) {
          s += math("x(" + solver.ts("l", { a: f.a, b: f.b }) + ")=0");
        } else {
          const half = -f.b / (2 * f.a);
          const rad = half * half - f.c / f.a;
          if (f.a !== 1)
            s +=
              math(
                solver.ts("q", {
                  form: "g",
                  a: 1,
                  b: f.b / f.a,
                  c: f.c / f.a,
                }) + "=0",
              ) + "<br>";
          s +=
            rad < 0
              ? math(
                  "(" + n(half) + ")^2-" + par(f.c / f.a) + "=" + n(rad) + "<0",
                )
              : math("x_{1,2}=" + n(half) + "\\pm\\sqrt{" + n(rad) + "}");
        }
        qualityResult = result.roots.map(solver.dd).sort().join("|") || "keine";
        s +=
          "<br>" +
          (result.roots.length
            ? result.roots
                .map((v, i) =>
                  math(
                    "x_" +
                      (i + 1) +
                      (rounded ? "\\approx " : "=") +
                      solver.dd(v),
                  ),
                )
                .join(", ")
            : "Keine reellen Nullstellen.");
        punkte = 2;
      }

      if (graph) {
        const extentX = linear ? [-2, 2] : xs;
        const extentY = extentX.map(fn);
        const left = Math.min(0, ...extentX) - 1;
        const right = Math.max(0, ...extentX) + 1;
        const bottom = Math.min(0, ...extentY) - 1;
        const top = Math.max(0, ...extentY) + 1;
        const sc = 32;
        const svg = MTGFunctionRenderer.zeichneAlsSvg(result, {
          W: sc * (right - left),
          H: sc * (top - bottom),
          ox: -left * sc,
          oy: top * sc,
          sc,
          step: 1,
          gridStep: 0.5,
          labels: false,
          tri: linear && goal === "graph",
          markSlope: true,
          zero: goal === "graph",
          details: goal !== "ablesen",
        });
        if (goal === "ablesen") {
          textDisplay += "<br>" + svg;
          textPrint = textDisplay + space(0.6);
        } else {
          const limits = math(
            n(extentX[0]) + "\\le x\\le " + n(extentX.at(-1)),
          );
          textDisplay += "<br>" + limits + ", 1 Einheit = 2 Kästchen.";
          textPrint =
            textDisplay + "<br>" + karo(2 * (top - bottom), 2 * (right - left));
          s += "<br>" + svg;
        }
      }
      recordQuality(values, qualityResult, variant);
      break;
    }
    case "zahlengerade": {
      if (options.variant === "middle" || (!options.variant && chance(0.3))) {
        const left = randInt(grade >= 7 ? -50 : 0, 40);
        const half = randInt(1, 25);
        const right = left + 2 * half;
        const middle = left + half;
        textDisplay = "Welche Zahl steht auf dem Zahlenstrahl in der Mitte zwischen " +
          left + " und " + right + "?";
        s = "Halber Abstand: " + (right - left) + " : 2 = " + half +
          "<br>Mitte: " + left + " + " + half + " = " + middle;
        answer = numericAnswer(middle);
        recordQuality([left, right], middle, "middle");
        break;
      }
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
        astSchrift: 21,
        rechenbreite: isCalculatorMode ? 380 : 295,
        dezimal: isCalculatorMode,
        gekuerzt: true,
      });
      break;
    }
    case "wahrscheinlichkeiten": {
      const modes = { urne: 0, relativ: 1, prim: 2, groesser: 2, teilbar: 2, rad: 3, summe: 4 };
      const mode = modes[options.variant] ?? randInt(0, 4);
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
        const events = { prim: 0, groesser: 1, teilbar: 2 };
        const subMode = events[options.variant] ?? randInt(0, 2);
        const faces = Array.from({ length: 12 }, (_, i) => i + 1);
        let event, outcomes;
        if (subMode === 0) {
          event = "eine Primzahl";
          outcomes = [2, 3, 5, 7, 11];
        } else if (subMode === 1) {
          const limit = randInt(7, 10);
          event = `eine Zahl größer als ${limit}`;
          outcomes = faces.filter((x) => x > limit);
        } else {
          const divisor = pick([3, 4, 5]);
          event = `eine durch ${divisor} teilbare Zahl`;
          outcomes = faces.filter((x) => x % divisor === 0);
        }
        taskStr = `Nenne die Wahrscheinlichkeit für ${event} bei einem 12-seitigen Spielwürfel.`;
        answerValue = outcomes.length / 12;
        resStr = diceSolution(outcomes, 12);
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
        const pairs = [];
        for (let a = 1; a <= 6; a++) {
          const b = target - a;
          if (b >= 1 && b <= 6) pairs.push(`(${a}; ${b})`);
        }
        answerValue = pairs.length / 36;
        taskStr = `Zwei Würfel werden geworfen.<br>Nenne die Wahrscheinlichkeit für die Augensumme ${target}.`;
        resStr = diceSolution(pairs, 36);
      }
      textDisplay = taskStr;
      s = `${resStr}`;
      if (isQuizMode) {
        answer = probabilityAnswer(answerValue);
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
      const metrics = ["mittel", "median", "modal", "spanne"];
      const taskType = metrics.includes(options.variant)
        ? metrics.indexOf(options.variant)
        : randInt(0, 3);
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
      const angleExamples = [
        ["spitz", 45],
        ["recht", 90],
        ["stumpf", 120],
        ["gestreckt", 180],
        ["überstumpf", 240],
      ];

      // Feste Muster mit horizontaler Grundseite. Gleiche Striche markieren gleiche Seiten.
      const triangleExamples = {
        spitzwinkliges: [55, 105, "Alle Winkel kleiner als 90°."],
        rechtwinkliges: [0, 100, "Ein Winkel gleich 90°."],
        stumpfwinkliges: [58, 54, "Ein Winkel größer als 90°."],
        gleichschenkliges: [85, 112, "Zwei Seiten gleich lang."],
        gleichseitiges: [85, 85 * Math.sqrt(3), "Alle Seiten gleich lang."],
      };

      const angleSketch = (alpha, solution = true) => geoUtils.zeichneFigurAlsSvg(
        "MTGLineRenderer",
        { figur: "geraden", typ: "winkel", masse: { alpha }, zeichnungsmasse: { alpha } },
        {
          ansicht: { breite: 310, hoehe: 210, rand: 10 },
          zeige: { werte: solution },
          einzelnamen: { alpha: !solution },
          winkelbeschriftung: { alpha: { abstand: "innen" } },
          winkelradien: alpha === 90 ? { alpha: 50 } : {},
          stil: { schriftgroesse: 15, linienbreite: 1.8, labelDeckkraft: 0 },
        },
        "19rem",
      );
      const triangleSketch = (kind) => {
        const [x, h] = triangleExamples[kind];
        const masse = { a: Math.hypot(170 - x, h), b: Math.hypot(x, h), c: 170 };
        const sides = kind.startsWith("gleich");
        return geoUtils.zeichneFigurAlsSvg(
          "MTGTriangleRenderer",
          {
            figur: "dreieck",
            masse,
            zeichnungsmasse: masse,
          },
          {
            ansicht: { breite: 190, hoehe: Math.max(100, h + 20), rand: 10 },
            zeige: {
              ecken: false, seiten: false, winkel: !sides,
              winkeltexte: false, gleichheitsstriche: sides,
            },
            stil: { winkelradius: 19, linienbreite: 1.8 },
          },
          "12rem",
        );
      };
      // Ein gemeinsamer Aufgabenpool: das Quiz nimmt nur die Aufgaben mit Zahlenantwort.
      const mode = pick(
        isQuizMode
          ? ["uhr", "kreis", "dreieck"]
          : [
              "uhr",
              "kreis",
              "winkelart",
              "winkel",
              "dreieck",
              "dreiecksart",
              "messen",
              "winkelart_erkennen",
              "dreiecksart_erkennen",
            ],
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
      } else if (mode === "messen") {
        const grad = 5 * randInt(4, 52);
        recordQuality([grad], grad, mode);
        textDisplay = `Miss den markierten Winkel α.${angleSketch(grad, false)}`;
        textPrint = textDisplay + String.raw`\( \alpha = \) ${blank(1.5)}`;
        s = `α = ${grad}°${angleSketch(grad)}`;
      } else if (mode === "winkelart_erkennen") {
        const [kind, grad] = pick(angleExamples);
        recordQuality([grad], kind, mode);
        textDisplay = `Bestimme die Winkelart von α.${angleSketch(grad, false)}`;
        textPrint = textDisplay + blank(4);
        s = `${kind}er Winkel${angleSketch(grad)}`;
      } else if (mode === "dreiecksart_erkennen") {
        const type = pick([
          "spitzwinkliges",
          "rechtwinkliges",
          "stumpfwinkliges",
        ]);
        recordQuality([], type, mode);
        textDisplay = `Bestimme die Dreiecksart anhand der Winkel.${triangleSketch(type)}`;
        textPrint = textDisplay + blank(4);
        s = `${type} Dreieck<br>${triangleExamples[type][2]}`;
      } else if (mode === "winkelart") {
        const [kind, grad] = pick(angleExamples);
        recordQuality([grad], kind, mode);
        textDisplay = `Zeichne einen ${kind}en Winkel.`;
        textPrint = textDisplay + space(2.5);
        s = `${kind}er Winkel${grad % 90 ? " (Beispiel)" : ""}${angleSketch(grad)}`;
      } else if (mode === "winkel") {
        const grad = chance(0.5) ? randInt(15, 50) : randInt(130, 230);
        const art =
          grad < 90
            ? "spitzer Winkel"
            : grad === 90
              ? "rechter Winkel"
              : grad < 180
                ? "stumpfer Winkel"
                : grad === 180
                  ? "gestreckter Winkel"
                  : "überstumpfer Winkel";
        recordQuality([grad], grad, mode, [art]);
        textDisplay = `Zeichne den Winkel \\(\\alpha\\) = ${grad}°.`;
        textPrint = `Zeichne den Winkel \\(\\alpha\\) = ${grad}°.${space(2.5)}`;
        s = `${art}${angleSketch(grad)}`;
      } else if (mode === "dreieck") {
        const a = rnd(25, 45),
          b = rnd(61, 129);
        textPrint = `Dreieck mit Winkeln \\( \\alpha = ${a}° \\) und \\( \\beta = ${b}°. \\quad \\gamma = \\) ${blank(1.5)} `;
        textDisplay = `Dreieck mit Winkeln \\( \\alpha = ${a}° \\) und \\( \\beta = ${b}°\\). Winkel \\(\\gamma \\)?`;
        s = `\\( \\gamma = 180° - ${a}° - ${b}° = ${highlight(180 - a - b)}° \\)`;
        recordQuality([a, b], 180 - a - b, mode);
        answer = numericAnswer(180 - a - b, { unit: "°", unitOptional: true });
      } else {
        const type = pick(Object.keys(triangleExamples));
        recordQuality([], type, mode);
        textDisplay = `Zeichne ein ${type} Dreieck.`;
        textPrint = `Zeichne ein ${type} Dreieck.${space(2.5)}`;
        s = `${triangleSketch(type)}${triangleExamples[type][2]}`;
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
          const sol = loesung.masse;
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
          get zeichnungsmasse() { return this.masse; },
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
          get zeichnungsmasse() { return this.masse; },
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
				${formatVierecksseite("a", "a")}; &\\quad ${formatVierecksseite("b", "b")} \\\\
                ${formatVierecksseite("c", "c")}; &\\quad ${formatVierecksseite("d", "d")} \\\\
				${formatViereckswinkel("alpha", "\\alpha")}; &\\quad ${formatViereckswinkel("beta", "\\beta")} \\\\
                ${formatViereckswinkel("gamma", "\\gamma")}; &\\quad ${formatViereckswinkel("delta", "\\delta")}
			\\end{aligned} \\]`;
      break;
    }
    case "massstab": {
      const variants = Object.keys(window.MTGTaskTypes.variantChoices.massstab);
      const variant = variants.includes(options.variant)
        ? options.variant
        : pick(variants);
      if (variant === "groesser") {
        const object = pick(["Eine Ameise", "Ein Reiskorn", "Eine Blattlaus"]);
        const mm = object === "Eine Blattlaus" ? randInt(2, 4) : randInt(5, 9);
        const factor = pick([10, 20, 30]);
        const cm = (mm * factor) / 10;
        textDisplay = `${object} ist ${mm} mm lang. Auf einem Foto beträgt die Länge ${cm} cm. Bestimme die fehlende Zahl im Maßstab □ : 1.`;
        s = `${cm} cm = ${cm * 10} mm<br>Bild : Original = ${cm * 10} : ${mm} = ${factor} : 1`;
        recordQuality([mm, cm], factor, variant);
        if (isQuizMode) answer = numericAnswer(factor);
        break;
      }

      // Die Schrittweite ergibt ganzzahlige Längen in beiden Einheiten.
      const [object, place, unit, cmPerUnit, scale] = pick([
        [
          "Ein Wanderweg",
          "auf der Wanderkarte",
          "km",
          100000,
          pick([25000, 50000, 100000]),
        ],
        [
          "Eine Bahnstrecke",
          "auf der Landkarte",
          "km",
          100000,
          pick([200000, 500000, 1000000]),
        ],
        ["Eine Wand", "im Grundriss", "m", 100, pick([50, 100])],
        ["Ein Gartenweg", "auf dem Lageplan", "m", 100, pick([200, 500])],
        ["Eine Brücke", "im Modell", "m", 100, pick([100, 200, 500])],
      ]);
      const step = cmPerUnit / mathUtils.getGcd(cmPerUnit, scale);
      const image = step * randInt(2, Math.floor(16 / step));
      const realCm = image * scale;
      const real = realCm / cmPerUnit;
      const ratio = `1 : ${scale}`;
      const conversion = `${real} ${unit} = ${realCm} cm`;
      let result;
      if (variant === "original") {
        textDisplay = `${object} ist ${place} ${image} cm lang. Der Maßstab beträgt ${ratio}. Wie lang ist die Strecke in Wirklichkeit (in ${unit})?`;
        s = `${image} cm · ${scale} = ${realCm} cm = ${real} ${unit}`;
        result = real;
      } else if (variant === "bild") {
        textDisplay = `${object} ist in Wirklichkeit ${real} ${unit} lang. Wie lang ist die Strecke ${place} im Maßstab ${ratio} (in cm)?`;
        s = `${conversion}<br>${realCm} cm : ${scale} = ${image} cm`;
        result = image;
      } else {
        textDisplay = `${object} ist ${place} ${image} cm lang und in Wirklichkeit ${real} ${unit} lang. Bestimme die fehlende Zahl im Maßstab 1 : □.`;
        s = `${conversion}<br>Bild : Original = ${image} : ${realCm} = ${ratio}`;
        result = scale;
      }
      recordQuality([image, real, scale], result, variant);
      if (isQuizMode) answer = numericAnswer(result);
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

  const calculatorRatioTable =
    isCalculatorMode &&
    [
      "proportionalitaet",
      "indirekte_proportionalitaet",
      "prozentrechnung",
      "prozentuale_veraenderung",
      "zinsen",
    ].includes(type);
  if (calculatorRatioTable || (type === "prozentrechnung" && !isQuizMode)) {
    const table = `<br>${htmlUtils.buildEmptyRatioTable()}`;
    textPrint = (textPrint || textDisplay) + table;
    if (calculatorRatioTable) textDisplay += table;
  }
  return finish({ textDisplay, textPrint, s, answer, taskHelp, punkte });
}

if (typeof window !== "undefined" && window.MTGTaskTypes?.validateCases) {
  const taskCases = new Set(
    [...createTask.toString().matchAll(/\bcase\s+(['"])([^'"]+)\1\s*:/g)].map(
      (match) => match[2],
    ),
  );
  window.MTGTaskTypes.validateCases(taskCases);
}
