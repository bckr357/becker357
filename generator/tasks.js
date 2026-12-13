// ==========================================================
// AUFGABEN-GENERATOR
// ==========================================================
// Gemeinsam genutzte Bausteine stehen in utils.js:
//   randInt, rnd, trueDec, pick, chance, randDistinct, fisherYatesShuffle,
//   mathUtils, formatUtils, htmlUtils (blank/space/karo/Lösungstabelle),
//   answerUtils (Quiz-Antworten), writtenCalc (schriftliche Verfahren), svgUtils.

const fmt = formatUtils.wrapNegative;
// Dezimalkomma, bis zu 10 Nachkommastellen: schneidet Gleitkomma-Rauschen ab,
// behält aber echte Stellen (früher: nur 2 Stellen → falsche Zahlen bei 0,0025 o. Ä.).
const comma = (val) => formatUtils.formatNumber(Number(val), { maxDecimals: 10 });
const formatDecimal = (val, maxDecimals = 2) => formatUtils.formatNumber(val, { maxDecimals });
const { blank, space, karo } = htmlUtils;
const {
	number: numericAnswer,
	fraction: fractionAnswer,
	list: listAnswer,
	expression: expressionAnswer,
	probability: probabilityAnswer
} = answerUtils;

/* TODO / Roadmap
 - Grafik-Modus
 - Bild für Geradenkreuzung oder IWS einbinden
 - Funktionen einbauen
 - Berechnungen an Körpern etc. auf einer Website (excel sheet ersetzen)
 - Aufgaben mit Hilfsmitteln einbauen (z. B. Berechnungen an Flächen und Körpern, Funktionen)
 - Funktionen (Fktswert, Arguemnt, Punktprobe, fehlende Koordninaten berechnen, Wertetaeblle, Graoh zeichnen, Nullstellen usw.)
 - Verschiedenes mit Bildern zum Einbinden (z. B. Geometrie, Funktionen, Statistik)
 - Zahl zwischen Brüchen
 - Bruch zwischen zwei Brüchen
*/

// ----------------------------------------------------------
// Bausteine für Operationstabellen (Additions-, Subtraktions-, Multiplikationstabelle)
// ----------------------------------------------------------
const OP_TABLE_COLS = 5;

// Nur gegebene Werte anzeigen, alle anderen Felder bleiben leer.
const valueOrBlank = (value, isGiven) => (isGiven ? `${value}` : '');

const buildOpTableHTML = ({
	colHeaders,
	rowHeaders,
	cellValues,
	givenColHeader,
	givenRowHeader,
	givenCells,
	opSymbol,
	solution = false
}) => {
	const cell = (value, isGiven) => (solution ? `${value}` : valueOrBlank(value, isGiven));
	const headerCells = colHeaders.map((val, index) =>
		`<th>${cell(val, Boolean(givenColHeader[index]))}</th>`
	).join('');

	const bodyRows = rowHeaders.map((rowVal, rowIndex) => {
		const rowHeader = `<th>${cell(rowVal, Boolean(givenRowHeader[rowIndex]))}</th>`;
		const rowCells = colHeaders.map((_, colIndex) =>
			`<td>${cell(cellValues[rowIndex][colIndex], Boolean(givenCells[`${rowIndex}-${colIndex}`]))}</td>`
		).join('');
		return `<tr>${rowHeader}${rowCells}</tr>`;
	}).join('');

	return `
		<div class="op-table-wrap">
			<table class="op-table${solution ? ' op-table--solution' : ''}">
				<tr><th class="op-corner">${opSymbol}</th>${headerCells}</tr>
				${bodyRows}
			</table>
		</div>
	`;
};

// Gemeinsame Aufgabe für alle drei Operationstabellen: In der letzten Zeile fehlt ein Kopfwert
// (Spalte zufällig), zwei Hinweisfelder machen ihn eindeutig berechenbar.
const buildOpTableTask = ({ rowHeaders, colHeaders, cellValues, opSymbol }) => {
	const hiddenRowIndex = rowHeaders.length - 1;
	const hiddenColIndex = randInt(2, colHeaders.length - 1);
	const clueRowIndex = hiddenRowIndex === 0 ? 1 : 0;
	const clueColIndex = hiddenColIndex === 0 ? 1 : 0;

	const givenRowHeader = rowHeaders.map(() => true);
	const givenColHeader = colHeaders.map(() => true);
	givenRowHeader[hiddenRowIndex] = false;
	givenColHeader[hiddenColIndex] = false;
	const givenCells = {
		[`${hiddenRowIndex}-${clueColIndex}`]: true,
		[`${clueRowIndex}-${hiddenColIndex}`]: true
	};
	const common = { colHeaders, rowHeaders, cellValues, givenColHeader, givenRowHeader, givenCells, opSymbol };
	return {
		display: buildOpTableHTML(common),
		solution: buildOpTableHTML({ ...common, solution: true })
	};
};

// Leere Dreisatz-Tabelle für Arbeitsblätter
const buildEmptyRatioTable = () => htmlUtils.buildSolutionTable(
	[['', ''], ['', ''], ['', '']],
	'prop-solution-table prop-solution-table--empty',
	true
);

// ----------------------------------------------------------
// Figuren mit den MTG-Renderern (renderer-base.js + solid-/triangle-/quadrilateral-renderer.js)
// ----------------------------------------------------------
// Die Renderer sind optional: Fehlt einer auf der Seite (oder wirft er einen Fehler), liefert die Funktion
// einen leeren String und die Aufgabe fällt auf ihre bisherige Lösung ohne Zeichnung zurück.
// `rendererName`: globaler Name, z. B. 'MTGKoerperRenderer'; `maxBreite`: CSS-Breite der Zeichnung.
const zeichneFigurAlsSvg = (rendererName, ergebnis, optionen = {}, maxBreite = '24rem') => {
	const renderer = typeof globalThis !== 'undefined' ? globalThis[rendererName] : null;
	if (!renderer || typeof renderer.zeichneAlsSvg !== 'function') return '';
	try {
		const svg = renderer.zeichneAlsSvg(ergebnis, optionen);
		return `<div class="figur-loesung" style="max-width:${maxBreite};margin:0.4em 0;">${svg}</div>`;
	} catch (e) {
		console.warn(`Figur konnte nicht gezeichnet werden (${rendererName}):`, e.message);
		return '';
	}
};

// Solver: Browser → Global (per <script> geladen), Node → require. Optional: ohne Solver liefert die Funktion null.
const findeSolver = (name, datei) => {
	if (typeof globalThis !== 'undefined' && globalThis[name]) return globalThis[name];
	if (typeof require === 'function') { try { return require(datei); } catch (e) { return null; } }
	return null;
};
// Wie findeSolver, aber mit klarer Fehlermeldung, wenn der Solver fehlt.
const holeSolver = (name, datei) => {
	const solver = findeSolver(name, datei);
	if (!solver) throw new Error(`${datei.split('/').pop()} nicht geladen`);
	return solver;
};

// Alle Hilfslinien des Körper-Renderers aus – einzelne lassen sich gezielt einschalten.
const KOERPER_OHNE_HILFSLINIEN = Object.freeze({
	h: false, r: false, R: false, mantellinie: false, seitenkante: false, ha: false, hb: false,
	flaechendiagonale: false, raumdiagonale: false, diagonalen: false
});

// Schrägbild (Kavalierperspektive 45°, Faktor ½, Kreise als Ellipsen) mit Ecken- und Maßbeschriftung.
// Keine Hilfslinien – außer den Maßlinien für ein gegebenes h (Pyramide, Zylinder, Kegel) bzw. r (Zylinder, Kegel):
// An ihnen hängt die Beschriftung dieser Maße; ohne sie wären h und r in der Zeichnung nicht ablesbar.
// Die Maße kommen – wenn geladen – vom MTGSolidSolver (alle Kanten, Höhen, Mantellinie …); sonst genügen die gegebenen Maße.
const zeichneSchraegbild = (typ, masse) => {
	const Solid = findeSolver('MTGSolidSolver', '../js/solver/solid-solver.js');
	let ergebnis;
	try {
		ergebnis = Solid
			? Solid.berechneKoerper(typ, masse, { einheit: { laenge: 'cm' }, rundung: 'exakt' })
			: null;
	} catch (e) {
		console.warn('MTGSolidSolver konnte den Körper nicht berechnen:', e.message);
	}
	return zeichneFigurAlsSvg(
		'MTGKoerperRenderer',
		ergebnis || {
			figur: 'koerper', typ, masse,
			gegeben: Object.fromEntries(Object.keys(masse).map((k) => [k, true])),
			einheit: { laenge: 'cm' }
		},
		{
			darstellung: 'schraegbild',
			standardgeometrie: true,
			seitenbeschriftung: 'waagerecht',
			hervorhebung: 'keine',
			farben: { text: '#000000', linie: '#000000', hilfslinie: '#000000' },
			hilfslinien: { ...KOERPER_OHNE_HILFSLINIEN, h: 'h' in masse, r: 'r' in masse },
			ansicht: { breite: 520, hoehe: 380, rand: 60 }
		},
		'26rem'
	);
};

function createTask(type, grade = 5, options = {}) {
	if (options?.mode === 'calculator' && typeof createCalculatorTask === 'function') {
		const calculatorTask = createCalculatorTask(type, grade, options);
		if (calculatorTask) return calculatorTask;
		return createTask(type, grade, { ...options, mode: 'default' });
	}
	const isQuizMode = options?.mode === 'quiz';
	if (typeof grade === 'string') {
		const parsed = parseInt(grade.replace(/\D/g, ''), 10);
		grade = Number.isFinite(parsed) ? parsed : 5;
	} else if (!Number.isFinite(grade)) {
		grade = 5;
	}

	let answer = null;
	let taskHelp = null;

	let s = '';
	let textDisplay = '', textPrint = '';

	let rd;
	switch (type) {

		case 'additionstabellen':
		case 'multiplikationstabellen': {
			const isAdd = type === 'additionstabellen';
			const isPositiveOnly = grade <= 6;
			const min = isPositiveOnly ? (isAdd ? 20 : 2) : (isAdd ? -50 : -13);
			const max = isPositiveOnly ? (isAdd ? 100 : 12) : (isAdd ? 50 : 13);
			const allValues = randDistinct(min, max, 2 + OP_TABLE_COLS);
			const rowHeaders = allValues.slice(0, 2);
			const colHeaders = allValues.slice(2);
			const cellValues = rowHeaders.map(r => colHeaders.map(c => isAdd ? r + c : r * c));

			({ display: textDisplay, solution: s } = buildOpTableTask({
				rowHeaders, colHeaders, cellValues, opSymbol: isAdd ? '+' : '×'
			}));
			break;
		}

		case 'subtraktionstabellen': {
			let rowHeaders;
			let colHeaders;
			if (grade <= 6) {
				const maxSubtrahend = randInt(20, 50);
				const firstRow = maxSubtrahend + randInt(10, 30);
				const secondRow = firstRow + randInt(10, 20);
				rowHeaders = [firstRow, secondRow];
				colHeaders = randDistinct(0, maxSubtrahend, OP_TABLE_COLS);
			} else {
				const allValues = randDistinct(-50, 50, 2 + OP_TABLE_COLS);
				rowHeaders = allValues.slice(0, 2);
				colHeaders = allValues.slice(2);
			}
			const cellValues = rowHeaders.map(r => colHeaders.map(c => r - c));

			({ display: textDisplay, solution: s } = buildOpTableTask({
				rowHeaders, colHeaders, cellValues, opSymbol: '&#8210'
			}));
			break;
		}

		case 'termtabellen': {
			const useNaturalNumbers = grade <= 7;
			const useMultiplicationDots = grade <= 8;
			const formatLinearExpr = (a, b) => {
				if (useMultiplicationDots) {
					if (b === 0) return `${a}\\cdot x`;
					return `${a}\\cdot x ${b >= 0 ? '+' : '-'} ${Math.abs(b)}`;
				}
				if (b === 0) return `${a}x`;
				return `${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)}`;
			};
			const formatQuadraticExpr = (a, b) => {
				if (useMultiplicationDots) {
					if (b === 0) return `${a}\\cdot x^2`;
					return `${a}\\cdot x^2 ${b >= 0 ? '+' : '-'} ${Math.abs(b)}`;
				}
				if (b === 0) return `${a}x^2`;
				return `${a}x^2 ${b >= 0 ? '+' : '-'} ${Math.abs(b)}`;
			};
			const formatMixedExpr = (a, b) => {
				const termA = useMultiplicationDots ? `${a}\\cdot x` : `${a}x`;
				const termB = useMultiplicationDots ? `${Math.abs(b)}\\cdot x^2` : `${Math.abs(b)}x^2`;
				if (b === 0) return termA;
				return `${termA} ${b >= 0 ? '+' : '-'} ${termB}`;
			};

			const createTermDescriptor = (patternIndex = null) => {
				const patterns = [
					() => {
						const a = useNaturalNumbers ? randInt(2, 6) : rnd(-6, 6);
						const b = useNaturalNumbers ? randInt(3, 20) : rnd(-20, 20);
						const expr = formatLinearExpr(a, b);
						return {
							expr,
							evalFn: x => a * x + b,
							substitute: x => b >= 0 ? `${a*x} + ${Math.abs(b)}` : `${a*x} - ${Math.abs(b)}`,
						};
					},
					() => {
						const a = useNaturalNumbers ? randInt(2, 6) : rnd(-6, 6);
						const b = useNaturalNumbers ? randInt(3, 20) : rnd(-20, 20);
						const expr = formatQuadraticExpr(a, b);
						return {
							expr,
							evalFn: x => a * x * x + b,
							substitute: x => b >= 0 ? `${a*x*x} + ${Math.abs(b)}` : `${a*x*x} - ${Math.abs(b)}`,
						};
					},
					() => {
						const a = useNaturalNumbers ? randInt(2, 6) : rnd(-6, 6);
						const b = useNaturalNumbers ? randInt(3, 20) : rnd(-20, 20);
						const expr = formatMixedExpr(a, b);
						return {
							expr,
							evalFn: x => a * x + (b >= 0 ? 1 : -1) * Math.abs(b) * x * x,
							substitute: x => b >= 0 ? `${a*x} + ${Math.abs(b)*x*x}` : `${a*x} - ${Math.abs(b)*x*x}`,
						};
					}
				];

				if (patternIndex === null) {
					patternIndex = randInt(0, patterns.length - 1);
				}

				return patterns[patternIndex]();
			};

			const term1 = createTermDescriptor(0);
			const term2 = createTermDescriptor(randInt(1, 2));

			// Natürliche Zahlen: zwei verschiedene Werte; sonst ein positiver und ein negativer Wert.
			const xValues = useNaturalNumbers ? randDistinct(2, 5, 2) : [rnd(2, 5), rnd(-5, -2)];
			const rawResults = [
				[term1.evalFn(xValues[0]), term2.evalFn(xValues[0])],
				[term1.evalFn(xValues[1]), term2.evalFn(xValues[1])]
			];

			const resultTable = rawResults.map(row => row.map(val => Number.isInteger(val) ? val : Number(val.toFixed(2))));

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
							<td>\\( ${term1.substitute(xValues[0])} = ${resultTable[0][0]} \\)</td>
							<td>\\( ${term2.substitute(xValues[0])} = ${resultTable[0][1]} \\)</td>
						</tr>
						<tr>
							<th>${xValues[1]}</th>
							<td>\\( ${term1.substitute(xValues[1])} = ${resultTable[1][0]} \\)</td>
							<td>\\( ${term2.substitute(xValues[1])} = ${resultTable[1][1]} \\)</td>
						</tr>
					</table>
				</div>
			`;
			break;
		}

	case 'dezimalbrueche_addieren_subtrahieren': {
		// Gerechnet wird in Hundertsteln (ganze Zahlen): keine Gleitkomma-Reste, keine negativen "Summanden".
		const aTenths = randIntWhere(2, 150, n => n % 10 !== 0);               // a: 0,2 … 15 (nie ganzzahlig)
		const bMaxTenths = grade >= 7 ? 130 : aTenths - 1;                      // bis Klasse 6: Subtrahend < a
		let b100 = randIntWhere(1, bMaxTenths, n => n % 10 !== 0) * 10;
		if (chance(0.3)) b100 -= randInt(1, 9);                                 // 30 %: zweite Nachkommastelle
		const a100 = aTenths * 10;
		const isAddition = chance(0.5);
		const operator = isAddition ? '+' : '-';
		const result100 = isAddition ? a100 + b100 : a100 - b100;
		const a = a100 / 100, b = b100 / 100, result = result100 / 100;
		textDisplay = `\\[ ${comma(a)} ${operator} ${comma(b)} = \\]`;
		s = `\\[ ${comma(a)} ${operator} ${comma(b)} = ${comma(result)} \\]`;
		answer = numericAnswer(result);
		break;
	}
	case 'dezimalbrueche_multiplizieren_dividieren': {
		const allowNegativeDecimals = grade >= 7;
		const rdLocal = Math.random();
		if (rdLocal > 0.7) {
			const a = allowNegativeDecimals ? trueDec(-9, 9) : trueDec(0, 9);
			const b = allowNegativeDecimals ? rnd(-7, 7) : rnd(1, 7);
			const result = a * b;
			textDisplay = `\\( ${comma(a)} \\cdot ${fmt(comma(b))} =\\)`;
			s = `\\( ${comma(a)} \\cdot ${fmt(comma(b))} = ${comma(result.toFixed(1))} \\)`;
			answer = numericAnswer(Number(result.toFixed(1)));
		} else if (rdLocal > 0.4) {
			const a = allowNegativeDecimals ? trueDec(-1.5, 1.5) : trueDec(0, 1.5);
			const b = allowNegativeDecimals ? trueDec(-1.5, 1.5) : trueDec(0, 1.5);
			const result = a * b;
			textDisplay = `\\[ ${comma(a)} \\cdot ${fmt(comma(b))} = \\]`;
			s = `\\[ ${comma(a)} \\cdot ${fmt(comma(b))} = ${comma(result.toFixed(2))} \\]`;
			answer = numericAnswer(Number(result.toFixed(2)));
		} else {
			const res = allowNegativeDecimals ? trueDec(-1.5, 1.5) : trueDec(0, 1.5);
			let b = allowNegativeDecimals ? rnd(-9, 9) : rnd(2, 9);
			while (b === 0) {
				b = allowNegativeDecimals ? rnd(-9, 9) : rnd(2, 9);
			}
			const a = res * b;
			textDisplay = `\\[ ${comma(a.toFixed(1))} : ${fmt(comma(b))} = \\]`;
			s = `\\[ ${comma(a.toFixed(1))} : ${fmt(comma(b))} = ${comma(res.toFixed(1))} \\]`;
			answer = numericAnswer(Number(res.toFixed(1)));
		}
		break;
	}
	case 'natuerliche_zahlen_addieren_subtrahieren': {
		const isAddition = Math.random() < 0.5;
		const isGapTask = Math.random() < 0.3;
		if (isGapTask) {
			if (isAddition) {
				const v1 = randInt(20, 300);
				const v2 = randInt(20, 300);
				const sum = v1 + v2;
				textDisplay = `\\[ ${v1} + \\underline{\\hspace{${2}cm}} = ${sum} \\]`;
				s = `\\[ ${v1} + ${v2} = ${sum} \\]`;
				answer = numericAnswer(v2);
			} else {
				const v1 = randInt(70, 300);
				const v2 = randInt(20, v1);
				const diff = v1 - v2;
				textDisplay = `\\[ ${v1} - \\underline{\\hspace{${2}cm}} = ${diff} \\]`;
				s = `\\[ ${v1} - ${v2} = ${diff} \\]`;
				answer = numericAnswer(v2);
			}
		} else {
			if (isAddition) {
				if (Math.random() < 0.5) {
					// Übertrag-Aufgabe: erstes bis 5-stellig, zweites 2-stellig, Übertrag über mehrere Stellen.
					// Summe = 10^k + Überhang (Überhang < v2 garantiert den Übertrag; v2 = 1 ergibt genau 10^k).
					let v1, v2;
					do {
						v2 = randInt(1, 99);
						v1 = Math.pow(10, randInt(2, 5)) - v2 + randInt(0, Math.min(20, v2 - 1));
					} while (v1 < 20);
					const sum = v1 + v2;
					textDisplay = `\\[ ${v1} + ${v2} = \\]`;
					s = `\\[ ${v1} + ${v2} = ${sum} \\]`;
					answer = numericAnswer(sum);
				} else {
					const v1 = randInt(20, 300);
					const v2 = randInt(20, 300);
					const sum = v1 + v2;
					textDisplay = `\\[ ${v1} + ${v2} = \\]`;
					s = `\\[ ${v1} + ${v2} = ${sum} \\]`;
					answer = numericAnswer(sum);
				}
			} else {
				if (Math.random() < 0.5) {
					// Große Zahl minus kleine (z. B. 1001 - 3): erstes bis 5-stellig, zweites höchstens 2-stellig
					const v2 = randInt(1, 99);
					const v1 = Math.pow(10, randInt(2,5)) + v2 - randInt(1,20)
					const diff = v1 - v2;
					textDisplay = `\\[ ${v1} - ${v2} = \\]`;
					s = `\\[ ${v1} - ${v2} = ${diff} \\]`;
					answer = numericAnswer(diff);
				} else {
					const v1 = randInt(70, 300);
					const v2 = randInt(20, v1);
					const diff = v1 - v2;
					textDisplay = `\\[ ${v1} - ${v2} = \\]`;
					s = `\\[ ${v1} - ${v2} = ${diff} \\]`;
					answer = numericAnswer(diff);
				}
			}
		}
		break;
	}
	case 'ganze_zahlen_addieren_subtrahieren': {
		const isGapTask = Math.random() < 0.3;
		const createNumberLineHelp = (first, second, operation, includeText, result) => {
			let tickCount = 7;
			let firstPosition = 3;
			let resultPosition = 3;
			let gapValues = null;
			let labels = {};
			if (includeText) {
				for (let index = 0; index < tickCount; index++) {
					labels[index] = String(first + index - 3);
				}
			} else {
				gapValues = [...new Set([0, first, result])].sort((a, b) => a - b);
				tickCount = gapValues.length;
				for (let index = 0; index < tickCount; index++) {
					labels[index] = String(gapValues[index]);
				}
				firstPosition = gapValues.indexOf(first);
				resultPosition = gapValues.indexOf(result);
			}

			const labelColors = { [firstPosition]: '#0284c7' };
			const labelWeights = { [firstPosition]: '700' };
			const gapMode = !includeText;
			const markers = gapMode
				? [{ position: first, positionType: 'value', style: 'arrow', color: '#0284c7' }]
				: [{ position: firstPosition, style: 'arrow', color: '#0284c7' }];

			const help = {
				graphic: svgUtils.renderNumberLine({
					tickCount,
					tickValues: gapMode ? gapValues : null,
					tickValueMin: gapMode ? gapValues[0] : null,
					tickValueMax: gapMode ? gapValues[gapValues.length - 1] : null,
					labels,
					labelColors,
					labelWeights,
					markers,
					ticksAtEdges: !includeText,
					viewBoxWidth: 440,
					viewBoxHeight: 95,
					axisY: 52,
					renderWidthCm: 9,
					renderHeightCm: 2,
					scale: 1.1
				})
			};
			if (includeText) {
				const movement = operation === '+' ? second : -second;
				const directionText = movement === 0
					? 'Der zweite Operand ist 0. Der Wert bleibt unverändert.'
					: operation === '+'
						? (second < 0
							? 'Addition einer negativen Zahl: Bewegung nach links.'
							: 'Addition einer positiven Zahl: Bewegung nach rechts.')
						: (second < 0
							? 'Subtraktion einer negativen Zahl: Bewegung nach rechts.'
							: 'Subtraktion einer positiven Zahl: Bewegung nach links.');
				help.text = directionText;
			}
			return help;
		};
		if (Math.random() > 0.5) {
			let first, second;
			do {
				first = rnd(-20, 20);
				second = rnd(-20, 20);
			} while (!(first < 0 || second < 0 || (first + second) < 0));
			const sum = first + second;
			const solution = second < 0
				? `\\[ ${first} + ${fmt(second)} = ${first} - ${Math.abs(second)} = ${sum} \\]`
				: `\\[ ${first} + ${fmt(second)} = ${sum} \\]`;
			if (isGapTask) {
				textDisplay = `\\[ ${first} + \\underline{\\hspace{2cm}} = ${sum} \\]`;
				answer = numericAnswer(second);
			} else {
				textDisplay = `\\[ ${first} + ${fmt(second)} = \\]`;
				answer = numericAnswer(sum);
			}
			if (isQuizMode) {
				taskHelp = createNumberLineHelp(first, second, '+', !isGapTask, sum);
			}
			s = solution;
		} else {
			let first, second;
			do {
				first = rnd(-20, 20);
				second = rnd(-20, 20);
			} while (!(first < 0 || second < 0 || (first - second) < 0));
			const diff = first - second;
			const solution = second < 0
				? `\\[ ${first} - ${fmt(second)} = ${first} + ${Math.abs(second)} = ${diff} \\]`
				: `\\[ ${first} - ${fmt(second)} = ${diff} \\]`;
			if (isGapTask) {
				textDisplay = `\\[ ${first} - \\underline{\\hspace{2cm}} = ${diff} \\]`;
				answer = numericAnswer(second);
			} else {
				textDisplay = `\\[ ${first} - ${fmt(second)} = \\]`;
				answer = numericAnswer(diff);
			}
			if (isQuizMode) {
				taskHelp = createNumberLineHelp(first, second, '-', !isGapTask, diff);
			}
			s = solution;
		}
		break;
	}
	case 'natuerliche_zahlen_multiplizieren_dividieren': {
		const isGapTask = Math.random() < 0.3;
		if (Math.random() < 0.6) {
			if (Math.random() < 0.3) {
				const factorCount = Math.random() < 0.5 ? 3 : 4;
				let factors;
				let product;
				do {
					factors = Array.from({ length: factorCount }, () => Math.random() < 0.05 ? 0 : randInt(0, 10));
					product = factors.reduce((result, factor) => result * factor, 1);
				} while (product > 400);
				const factorText = factors.join(' \\cdot ');
				textDisplay = `\\[ ${factorText} = \\]`;
				s = `\\[ ${factorText} = ${product} \\]`;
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
				s = `\\[ ${v1} \\cdot ${v2} = ${product} \\]`;
			}
		} else {
			const divisor = Math.random() < 0.5 ? randInt(1, 13) : randInt(2, 9);
			const quotient = divisor >= 11 ? rnd(2, 5) : rnd(2, 12);
			const dividend = divisor * quotient;
			if (isGapTask) {
				textDisplay = `\\[ ${dividend} : \\underline{\\hspace{1.5cm}} = ${quotient} \\]`;
				answer = numericAnswer(divisor);
			} else {
				textDisplay = `\\[ ${dividend} : ${divisor} = \\]`;
				answer = numericAnswer(quotient);
			}
			s = `\\[ ${dividend} : ${divisor} = ${quotient} \\]`;
		}
		break;
	}
	case 'einmaleins_2':
	case 'einmaleins_3':
	case 'einmaleins_4':
	case 'einmaleins_5':
	case 'einmaleins_6':
	case 'einmaleins_7':
	case 'einmaleins_8':
	case 'einmaleins_9':
	case 'einmaleins_10':
	case 'geteilt_durch_2':
	case 'geteilt_durch_3':
	case 'geteilt_durch_4':
	case 'geteilt_durch_5':
	case 'geteilt_durch_6':
	case 'geteilt_durch_7':
	case 'geteilt_durch_8':
	case 'geteilt_durch_9':
	case 'geteilt_durch_10':
	case 'addition_bis_10':
	case 'addition_bis_20':
	case 'addition_bis_50':
	case 'addition_bis_100':
	case 'addition_bis_1000':
	case 'subtraktion_bis_10':
	case 'subtraktion_bis_20':
	case 'subtraktion_bis_50':
	case 'subtraktion_bis_100':
	case 'subtraktion_bis_1000':
	case 'kleines_1x1_multiplikation':
	case 'kleines_1x1_division':
	case 'kleines_1x1_komplett':
	case 'addition_subtraktion_bis_20':
	case 'addition_subtraktion_bis_100':
	case 'addition_subtraktion_bis_1000': {
		let expr, solution;
		if (type.startsWith('einmaleins_')) {
			const row = Number(type.slice('einmaleins_'.length));
			const otherFactor = Math.random() < 0.5 ? randInt(2,9) : randInt(1, 10);
			const factorsReversed = Math.random() < 0.5;
			const firstFactor = factorsReversed ? otherFactor : row;
			const secondFactor = factorsReversed ? row : otherFactor;
			const product = firstFactor * secondFactor;
			expr = `\\[ ${firstFactor} \\cdot ${secondFactor} = \\]`;
			solution = `\\[ ${firstFactor} \\cdot ${secondFactor} = ${product} \\]`;
			answer = numericAnswer(product);
		} else if (type.startsWith('geteilt_durch_')) {
			const divisor = Number(type.slice('geteilt_durch_'.length));
			const quotient = Math.random() < 0.5 ? randInt(2,9) : randInt(1, 10);
			const dividend = divisor * quotient;
			expr = `\\[ ${dividend} : ${divisor} = \\]`;
			solution = `\\[ ${dividend} : ${divisor} = ${quotient} \\]`;
			answer = numericAnswer(quotient);
		} else if (type.startsWith('addition_bis_')) {
			const limit = Number(type.slice('addition_bis_'.length));
			const firstAddend = randInt(0, limit);
			const secondAddend = randInt(0, limit - firstAddend);
			const sum = firstAddend + secondAddend;
			expr = `\\[ ${firstAddend} + ${secondAddend} = \\]`;
			solution = `\\[ ${firstAddend} + ${secondAddend} = ${sum} \\]`;
			answer = numericAnswer(sum);
		} else if (type.startsWith('subtraktion_bis_')) {
			const limit = Number(type.slice('subtraktion_bis_'.length));
			const minuend = randInt(0, limit);
			const subtrahend = randInt(0, minuend);
			const difference = minuend - subtrahend;
			expr = `\\[ ${minuend} - ${subtrahend} = \\]`;
			solution = `\\[ ${minuend} - ${subtrahend} = ${difference} \\]`;
			answer = numericAnswer(difference);
		} else if (type.startsWith('kleines_1x1_')) {
			const isMultiplication = type === 'kleines_1x1_multiplikation'
				|| (type === 'kleines_1x1_komplett' && Math.random() < 0.5);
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
			const limit = Number(type.slice('addition_subtraktion_bis_'.length));
			const isAddition = Math.random() < 0.5;
			const firstNumber = randInt(0, limit);
			const secondNumber = isAddition
				? randInt(0, limit - firstNumber)
				: randInt(0, firstNumber);
			const result = isAddition
				? firstNumber + secondNumber
				: firstNumber - secondNumber;
			const operator = isAddition ? '+' : '-';
			expr = `\\[ ${firstNumber} ${operator} ${secondNumber} = \\]`;
			solution = `\\[ ${firstNumber} ${operator} ${secondNumber} = ${result} \\]`;
			answer = numericAnswer(result);
		}
		textDisplay = expr;
		s = solution;
		break;
	}
	case 'ganze_zahlen_multiplizieren_dividieren': {
		// Negative Zahlen (und negative Ergebnisse) erst ab Klasse 7.
		const allowNegative = grade >= 7;

		// Zufallsfaktor wie rnd(), für Klasse <= 6 aber nur positiv (2..max).
		const randFactor = (max) => (allowNegative ? rnd(-max, max) : randInt(2, max));

		// Quotient: rnd(-9,9) bzw. für Klasse <= 6 nur positiv (2..9).
		const randQuotient = () => (allowNegative ? rnd(-9, 9) : randInt(2, 9));

		// Divisor: Betrag 2..12, Vorzeichen nur ab Klasse 7 zufällig negativ.
		const randDivisor = () => {
			const d = randInt(2, 12);
			return allowNegative && Math.random() < 0.5 ? -d : d;
		};

		// Produkt aus 3-4 Faktoren (nur Standard-Modus) – zuvor doppelt implementiert.
		const buildFactorProduct = () => {
			const factorCount = Math.random() < 0.5 ? 3 : 4;
			let factors;
			let product;
			do {
				factors = Array.from({ length: factorCount }, () => {
					const factor = Math.random() < 0.05 ? 0 : randInt(0, 10);
					return allowNegative && Math.random() < 0.5 ? -factor : factor;
				});
				product = factors.reduce((acc, f) => acc * f, 1);
			} while (product < -400 || product > 400 || (allowNegative && !factors.some(f => f < 0)));
			return { factors, product };
		};

		let expr;
		let solution;

		if (Math.random() > 0.5) {
			// Multiplikation
			if (!isQuizMode && Math.random() < 0.3) {
				const { factors, product } = buildFactorProduct();
				const factorText = factors.map(f => fmt(f)).join(' \\cdot ');
				expr = `\\[ ${factorText} = \\]`;
				solution = `\\[ ${factorText} = ${product} \\]`;
			} else {
				let v1;
				let v2;
				do {
					v1 = randFactor(15);
					v2 = randFactor(9);
				} while (allowNegative && !(v1 < 0 || v2 < 0));
				const product = v1 * v2;
				if (Math.random() < 0.5) {
					expr = `\\[ ${v1} \\cdot \\underline{\\hspace{1.5cm}} = ${product} \\]`;
					if (isQuizMode) {
						answer = numericAnswer(v2);
					}
				} else {
					expr = `\\[ ${v1} \\cdot ${fmt(v2)} = \\]`;
					if (isQuizMode) {
						answer = numericAnswer(product);
					}
				}
				solution = `\\[ ${v1} \\cdot ${fmt(v2)} = ${product} \\]`;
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
			if (Math.random() < 0.5) {
				expr = `\\[ ${v1} : \\underline{\\hspace{1.5cm}} = ${res} \\]`;
				if (isQuizMode) {
					answer = numericAnswer(v2);
				}
			} else {
				expr = `\\[ ${v1} : ${fmt(v2)} = \\]`;
				if (isQuizMode) {
					answer = numericAnswer(res);
				}
			}
			solution = `\\[ ${v1} : ${fmt(v2)} = ${res} \\]`;
		}

		textDisplay = expr;
		s = solution;
		break;
	}
	case 'zehnerpotenzen_multiplizieren_dividieren': {
		const normalizeDecimalString = (value) => {
			let [intPart, fracPart = ''] = value.split('.');
			intPart = intPart.replace(/^0+(?=\d)/, '');
			if (intPart === '') {
				intPart = '0';
			}
			fracPart = fracPart.replace(/0+$/, '');
			return fracPart ? `${intPart}.${fracPart}` : intPart;
		};

		const fromScaledInteger = (raw, decimals) => {
			if (decimals <= 0) {
				return String(raw) + (decimals < 0 ? '0'.repeat(-decimals) : '');
			}
			const sign = raw < 0 ? '-' : '';
			const absStr = String(Math.abs(raw)).padStart(decimals + 1, '0');
			const intPart = absStr.slice(0, -decimals);
			const fracPart = absStr.slice(-decimals);
			return `${sign}${normalizeDecimalString(`${intPart}.${fracPart}`)}`;
		};

		const appendZeros = (value, count) => String(value) + '0'.repeat(count);

		// Modusabhängige Parameter (Quiz vs. Standard) – halten die früheren
		// Abweichungen zwischen beiden Zweigen an einer Stelle fest.
		const integerOnly = grade <= 5;
		const multProbability = 0.6;   						// Wahrscheinlichkeit für Multiplikation
		const minBase = 2;               					// Untergrenze der Basiszahlen (nur integerOnly)
		const naturalOperandMax = 12;   					// Obergrenze natürlicher Operand (advanced Mult)

		let expr;
		let solution;
		let resultValue;

		if (integerOnly) {
			const isMult = Math.random() < multProbability;
			const secondZeros = randInt(1, 2);
			let operandStrRaw;
			let stepStrRaw;

			if (isMult) {
				const firstZeros = randInt(0, 2);
				const firstBase = randInt(minBase, 12);
				const secondBase = randInt(1, 12);
				operandStrRaw = appendZeros(firstBase, firstZeros);
				stepStrRaw = appendZeros(secondBase, secondZeros);
				resultValue = Number(operandStrRaw) * Number(stepStrRaw);
			} else {
				// Erste Nullanzahl nicht kleiner als die zweite, damit die Division ganzzahlig bleibt.
				const firstZeros = randInt(secondZeros, 2);
				const quotientBase = randInt(minBase, 12);
				const divisorBase = randInt(1, 12);
				operandStrRaw = appendZeros(quotientBase * divisorBase, firstZeros);
				stepStrRaw = appendZeros(divisorBase, secondZeros);
				resultValue = quotientBase * Math.pow(10, firstZeros - secondZeros);
			}

			const op = isMult ? '\\cdot' : ':';
			const operandFormatted = comma(operandStrRaw);
			const stepFormatted = comma(stepStrRaw);
			const resultFormatted = comma(String(resultValue));
			expr = `\\[ ${operandFormatted} ${op} ${stepFormatted} =\\]`;
			solution = `\\[ ${operandFormatted} ${op} ${stepFormatted} = ${resultFormatted} \\]`;
		} else {
			// Stufenzahl / Zehnerpotenz mit Vorfaktor (1 oder 2), z. B. 0.01, 0.5, 10, 200, 3000
			const coeff = [1, 2][randInt(0, 1)];
			const exponentOptions = [-2, -1, 1, 2, 3];
			const exponent = pick(exponentOptions);
			const stepStrRaw = fromScaledInteger(coeff, -exponent);
			const isMult = Math.random() < multProbability;
			let operandStrRaw;
			let resultStrRaw;

			if (isMult) {
				// MULTIPLIKATION: operand * step = result
				let mOperand;
				let dOperand;
				if (Math.random() < 0.6) {
					// Dezimalbruch mit 1 oder 2 Nachkommastellen
					dOperand = (coeff === 1 && (exponent === 1 || exponent === 2) && Math.random() > 0.5) ? 2 : 1;
					mOperand = dOperand === 2 ? rnd(11, 250) : rnd(2, 95);
				} else {
					// Natürliche Zahl
					dOperand = 0;
					mOperand = rnd(2, naturalOperandMax);
				}

				operandStrRaw = fromScaledInteger(mOperand, dOperand);
				const rawResult = mOperand * coeff;
				resultStrRaw = fromScaledInteger(rawResult, dOperand - exponent);
			} else {
				// DIVISION: operand : step = result (glatter Quotient, damit exakt aufgeht)
				let mQuotient;
				let dQuotient;
				if (Math.random() < 0.6) {
					dQuotient = 1;
					mQuotient = rnd(2, 45);
				} else {
					dQuotient = 0;
					mQuotient = rnd(2, 35);
				}

				resultStrRaw = fromScaledInteger(mQuotient, dQuotient);
				operandStrRaw = fromScaledInteger(mQuotient * coeff, dQuotient - exponent);
			}

			const op = isMult ? '\\cdot' : ':';
			const operandFormatted = comma(operandStrRaw);
			const stepFormatted = comma(stepStrRaw);
			const resultFormatted = comma(resultStrRaw);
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
	case 'brueche_addieren_subtrahieren': {
		// Erster Bruch: gekürzt, Zähler 1..9, Nenner 2..9 (Zähler 1 ist ausdrücklich erlaubt).
		let [z1, n1] = mathUtils.generateCoprimeFraction({ minNum: 1, maxNum: 9, minDen: 2, maxDen: 9 });

		// In ca. 40 % der Aufgaben muss nur ein Bruch erweitert werden: zweiter Nenner = Teiler oder Vielfaches.
		const relatedDenominators = [];
		for (let d = 2; d <= 9; d++) {
			if (d !== n1 && (d % n1 === 0 || n1 % d === 0)) relatedDenominators.push(d);
		}
		const useRelated = relatedDenominators.length > 0 && chance(0.4);

		// Zweiter Bruch: ebenfalls gekürzt, aber mit anderem Nenner.
		let [z2, n2] = mathUtils.generateCoprimeFraction({
			minNum: 1, maxNum: 8, minDen: 2, maxDen: 9,
			forbiddenDen: n1,
			denominators: useRelated ? relatedDenominators : null
		});

		const isAdd = chance(0.5);
		// Bei Subtraktion soll das Ergebnis positiv bleiben.
		if (!isAdd && z1 * n2 <= z2 * n1) {
			[z1, z2] = [z2, z1];
			[n1, n2] = [n2, n1];
		}

		const hn = mathUtils.getLcm(n1, n2);          // Hauptnenner
		const f1 = hn / n1, f2 = hn / n2;
		const ez1 = z1 * f1, ez2 = z2 * f2;
		const op = isAdd ? '+' : '-';
		const finalZ = isAdd ? ez1 + ez2 : ez1 - ez2;
		const reduced = mathUtils.reduceFraction(finalZ, hn);

		textDisplay = `Berechne: \\( \\quad \\dfrac{${z1}}{${n1}} ${op} \\dfrac{${z2}}{${n2}} = \\)`;

		// Lösungsweg: erweitern → rechnen → (kürzen)
		let step1 = '';
		if (f1 > 1 && f2 > 1) {
			step1 = `\\frac{${z1} \\cdot ${f1} ${op} ${z2} \\cdot ${f2}}{${n1} \\cdot ${f1}} = \\frac{${ez1} ${op} ${ez2}}{${hn}}`;
		} else if (f1 > 1) {
			step1 = `\\frac{${z1} \\cdot ${f1}}{${n1} \\cdot ${f1}} ${op} \\frac{${z2}}{${n2}} = \\frac{${ez1} ${op} ${ez2}}{${hn}}`;
		} else {
			step1 = `\\frac{${z1}}{${n1}} ${op} \\frac{${z2} \\cdot ${f2}}{${n2} \\cdot ${f2}} = \\frac{${ez1} ${op} ${ez2}}{${hn}}`;
		}
		let kuerzStep = '';
		if (reduced.num !== finalZ || reduced.den !== hn) {
			kuerzStep = reduced.den === 1 ? ` = ${reduced.num}` : ` = \\frac{${reduced.num}}{${reduced.den}}`;
		}
		s = `\\[ \\frac{${z1}}{${n1}} ${op} \\frac{${z2}}{${n2}} = ${step1} = \\frac{${finalZ}}{${hn}}${kuerzStep} \\]`;
		answer = fractionAnswer(reduced.num, reduced.den, false);
		break;
	}
	case 'brueche_multiplizieren_dividieren': {
		let Z1, N1, Z2, N2, z1_base, n1_base, z2_base, n2_base, isMult;
		const getGcd = mathUtils.getGcd;
		const useNaturalNumberVariant = Math.random() < 0.30;

		if (useNaturalNumberVariant) {
			let n, resultZ, resultN;
			isMult = Math.random() > 0.5;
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

			const op = isMult ? '\\cdot' : ':';
			const step1 = isMult
				? `\\frac{${Z1}}{${N1}} \\cdot \\frac{${n}}{1}`
				: `\\frac{${Z1}}{${N1}} \\cdot \\frac{1}{${n}}`;

			textDisplay = `Berechne: \\( \\quad \\dfrac{${Z1}}{${N1}} ${op} ${n} = \\)`;
			s = `\\[ \\frac{${Z1}}{${N1}} ${op} ${n} = ${step1} = \\frac{${resultZ}}{${resultN}} \\]`;
			if (isQuizMode) {
				answer = fractionAnswer(resultZ, resultN, false);
			}
		} else if (isQuizMode) {
			isMult = Math.random() > 0.5;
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

			const op = isMult ? '\\cdot' : ':';
			const step1 = isMult ? '' : `\\frac{${Z1}}{${N1}} \\cdot \\frac{${N2}}{${Z2}} = `;

			textDisplay = `Berechne: \\( \\quad \\dfrac{${Z1}}{${N1}} ${op} \\dfrac{${Z2}}{${N2}} = \\)`;
			s = `\\[ \\frac{${Z1}}{${N1}} ${op} \\frac{${Z2}}{${N2}} = ${step1} \\frac{${finalZ}}{${finalN}} \\]`;
			answer = fractionAnswer(finalZ, finalN, false);
		} else {
			do {
				isMult = Math.random() > 0.5;

				// 1. Erzeuge zwei Brüche, die in sich NICHT kürzbar sind
				let ta1 = rnd(6, 27), tb1 = rnd(6, 27);
				while (getGcd(ta1, tb1) > 1) { ta1 = rnd(6, 27); tb1 = rnd(6, 27); }

				let ta2 = rnd(6, 27), tb2 = rnd(6, 27);
				while (getGcd(ta2, tb2) > 1 || (ta1 == ta2 && tb1 == tb2)) { ta2 = rnd(6, 27); tb2 = rnd(6, 27); }

				// Zuweisung der "großen" Zahlen
				Z1 = ta1; N1 = tb1; Z2 = ta2; N2 = tb2;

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

			const op = isMult ? '\\cdot' : ':';
			const resZ = z1_base * z2_base;
			const resN = n1_base * n2_base;

			// Kehrwert-Schritt (nur bei Division)
			let stepKehrwert = "";
			if (!isMult) {
				stepKehrwert = `\\frac{${Z1}}{${N1}} \\cdot \\frac{${N2}}{${Z2}} = `;
			}

			// MidStep nutzt die gekürzten Werte
			const midStep = `\\frac{${z1_base}}{${n1_base}} \\cdot \\frac{${z2_base}}{${n2_base}}`;

			textDisplay = `Berechne: \\( \\quad \\dfrac{${Z1}}{${N1}} ${op} \\dfrac{${Z2}}{${N2}} = \\)`;
			s = `\\[ \\frac{${Z1}}{${N1}} ${op} \\frac{${Z2}}{${N2}} = ${stepKehrwert}${midStep} = \\frac{${resZ}}{${resN}} \\]`;
		}
		break;
	}

	case 'brueche_kuerzen': {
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
		} while (Z === N || getGcd(z_base, n_base) > 1 || Z % N === 0 || N % Z === 0);

		textDisplay = `Kürze vollständig: \\( \\quad\\dfrac{${Z}}{${N}} = \\)`;
		answer = fractionAnswer(z_base, n_base, true);

		// Lösungsweg mit \underset unter dem Gleichheitszeichen
		let solutionSteps = `\\frac{${Z}}{${N}}`;
		let currentZ = Z;
		let currentN = N;

		pFactors.forEach(p => {
			currentZ /= p;
			currentN /= p;
			// Hier wird die Zahl p unter das Gleichheitszeichen gesetzt
			solutionSteps += ` \\underset{${p}}{=} \\frac{${currentZ}}{${currentN}}`;
		});

		s = `\\[ ${solutionSteps} \\]`;
		break;
	}

	case 'brueche_ordnen': {
		const getGcd = mathUtils.getGcd;

		const mainDenominators = isQuizMode
			? [12, 15, 18, 20, 24, 30, 36]
			: [12, 15, 18, 20, 24, 30, 36, 40, 60];

		const hn = pick(mainDenominators);

		const buildCloseExtendedSet = () => {
			const useImproper = Math.random() < 0.35;
			const maxImproperDelta = Math.max(1, Math.floor(hn * 0.10));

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

			extNums = extNums.map(value => Math.max(1, value));
			if (new Set(extNums).size !== 3) return null;
			if (Math.max(...extNums) - Math.min(...extNums) > 4) return null;

			return extNums;
		};

		const toReducedFraction = extNum => {
			const g = getGcd(extNum, hn);
			return [extNum / g, hn / g];
		};

		let fracs = null;
		let retries = 0;
		do {
			const extNums = buildCloseExtendedSet();
			if (!extNums) {
				retries += 1;
				continue;
			}

			const candidateFracs = extNums.map(extNum => ({
				orig: toReducedFraction(extNum),
				ext: extNum
			}));

			const uniqueFracCount = new Set(candidateFracs.map(f => `${f.orig[0]}/${f.orig[1]}`)).size;
			const denominatorVariety = new Set(candidateFracs.map(f => f.orig[1])).size;
			const improperFractions = candidateFracs.filter(f => f.orig[0] > f.orig[1]);
			const improperNearOne = improperFractions.every(f => (f.orig[0] / f.orig[1]) <= 1.15);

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
			fracs = fallbackExt.map(extNum => ({
				orig: toReducedFraction(extNum),
				ext: extNum
			}));
		}

		// Zufällig mischen für die Aufgabenstellung
		const displayOrder = fisherYatesShuffle(fracs);
		// Aufsteigend sortiert für die Lösung
		const sortedAsc = [...fracs].sort((a, b) => a.ext - b.ext);

		const fmtFrac = ([n, d]) => `\\dfrac{${n}}{${d}}`;

		// Aufgabe: Brüche in zufälliger Reihenfolge, Lücken zum Eintragen
		const displayStr = displayOrder.map(f => fmtFrac(f.orig)).join(' \\quad ');

		if (isQuizMode) {
			// Nur der kleinste Bruch wird als Antwort bewertet.
			const exactSmallest = sortedAsc[0].orig;
			answer = { kind: 'fraction', num: exactSmallest[0], den: exactSmallest[1], exact: true };
			textDisplay = `Welcher Bruch ist am kleinsten? \\( \\quad ${displayStr} \\)`;
		} else {
			textDisplay = `Ordne von klein nach groß: \\( \\quad ${displayStr} \\)`;
		}

		// Erweiterungsschritt in der Reihenfolge der Aufgabenstellung.
		const extStep = displayOrder.map(f => {
			const factor = hn / f.orig[1];
			if (factor === 1) return fmtFrac(f.orig);
			return `${fmtFrac(f.orig)} \\overset{${factor}}{=} \\dfrac{${f.ext}}{${hn}}`;
		}).join(' \\quad ');

		// Sortierte Lösung
		const sortedStr = sortedAsc.map(f => fmtFrac(f.orig)).join(' < ');

		s = `\\[ ${sortedStr} \\quad \\left(${extStep}\\right) \\]`;
		break;
	}

	case 'brueche_umwandeln': {
		// Hilfsfunktionen für diesen Case
		const getGcd = mathUtils.getGcd;

		// Ermittelt den passenden Zehnerpotenz-Nenner (10 oder 100)
		const getP10 = (n) => (10 % n === 0) ? 10 : 100;

		// Erlaubte Nenner (garantieren saubere Zehnerpotenzen ohne Periode)
		const allowedDenoms = [2, 4, 5, 20, 25, 50];

		// Umwandlungspfade. Im Quiz-Modus entfällt 'frac_to_mixed',
		// da dort keine gemischte Zahl als Antwort ausgewertet wird.
		const paths = [
			'frac_to_dec', 'dec_to_frac',
			'frac_to_perc', 'perc_to_frac',
			'mixed_to_frac',
			'dec_to_perc', 'perc_to_dec'
		];
		if (!isQuizMode) {
			paths.splice(paths.indexOf('mixed_to_frac'), 0, 'frac_to_mixed');
		}

		// Zufälligen Pfad auswählen
		const path = pick(paths);
		const maxZFactor = isQuizMode ? 2 : 3;

		switch (path) {
			// ---------------------------------------------------------
			// 1. Bruch <> Dezimalbruch
			// ---------------------------------------------------------
			case 'frac_to_dec': {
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
				let decStr = formatDecimal(z / n, 4);
				const convertedValue = z / n;

				textDisplay = `als Dezimalbruch: \\( \\quad \\dfrac{${z}}{${n}} = \\)`;

				s = `\\[ \\frac{${z}}{${n}} \\overset{${mult}}{=} \\frac{${z * mult}}{${p10}} = ${decStr} \\]`;
				if (isQuizMode) {
					answer = numericAnswer(convertedValue);
				}
				break;
			}

			case 'dec_to_frac': {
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
						if (attempts > 50) { z = 1; break; }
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
				let decStr = formatDecimal(z / n, 4);

				// Der Zähler des ungekürzten Zehnerbruchs (z. B. 35 bei 0,35)
				let z_p10 = z * mult;

				// 3. Aufgabenstellung
				textDisplay = `als max. gekürzter gem. Bruch: \\( \\quad ${decStr} = \\)`;

				// 4. Lösungsweg (Rückwärts: Dezimal -> Zehnerbruch -> Kürzen -> Ergebnis)
				// Fall: Bruch muss gekürzt werden. Wir zeigen den Kürzungsfaktor explizit (z. B. : 5)
				s = `\\[ ${decStr} = \\frac{${z_p10}}{${p10}} \\underset{${mult}}{=} \\frac{${z}}{${n}} \\]`;
				if (isQuizMode) {
					answer = fractionAnswer(z, n, true);
				}
				break;
			}

			// ---------------------------------------------------------
			// 2. Bruch <> Prozent
			// ---------------------------------------------------------
			case 'frac_to_perc': {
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
						if (attempts > 50) { z = 1; break; }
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
				let percStr = percentageValue.toString() + '\\,\\%';

				textDisplay = `in Prozent: \\( \\quad \\dfrac{${z}}{${n}} = \\)`;
				s = `\\[ \\frac{${z}}{${n}} \\overset{${mult}}{=} \\frac{${z * mult}}{100} = ${percStr} \\]`;
				if (isQuizMode) {
					answer = numericAnswer(percentageValue);
				}

				break;
			}
			case 'perc_to_frac': {
				// 1. Spezialfälle: 100% und 200% (Wahrscheinlichkeit hier auf 10% = 0.1 eingestellt)
				const probSpecial = 0.3; // 30% Chance, in die Spezialfall-Logik zu gehen (kann angepasst werden)

				if (Math.random() < probSpecial) {
					// Mit 50/50 Chance entweder 100% oder 200% wählen
					let is200 = Math.random() < 0.5;
					let percVal = is200 ? 200 : 100;
					let resultVal = is200 ? 2 : 1; // Das gekürzte Ergebnis als ganze Zahl

					textDisplay = `als max. gekürzter gem. Bruch: \\( \\quad ${percVal}\\,\\% = \\)`;
					s = `\\[ ${percVal}\\,\\% = \\frac{${percVal}}{100} = ${resultVal} \\]`;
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
						if (attempts > 50) { z = 1; break; }
					} while (getGcd(z, n) !== 1);

					// Veto-Checks für zu häufige/einfache Aufgaben
					if (z === 1 && n === 2) { // 50 %
						if (Math.random() > 0.25) continue; // 75% Chance für Neustart
					}
					if (z === 1 && n === 10) { // 10 %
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
				let percStr = percVal.toString() + '\\,\\%';

				// 4. Strings für Aufgabe und Lösung bauen
				textDisplay = `als max. gekürzter gem. Bruch: \\( \\quad ${percStr} = \\)`;

				// Didaktischer Lösungsweg: Start bei /100, dann explizit durch den Kürzungsfaktor teilen
				s = `\\[ ${percStr} = \\frac{${percVal}}{100} \\underset{${mult}}{=} \\frac{${z}}{${n}} \\]`;
				if (isQuizMode) {
					answer = fractionAnswer(z, n, true);
				}
				break;
			}

			// ---------------------------------------------------------
			// 3. Bruch <> Gemischte Schreibweise
			// ---------------------------------------------------------
			case 'frac_to_mixed': {
				let n = pick(allowedDenoms);
				let w = Math.floor(Math.random() * 3) + 2;
				let rem = Math.floor(Math.random() * (n - 1)) + 1;
				let z = w * n + rem; // Garantiert unechter Bruch (>1)
				let g = getGcd(z, n); z /= g; n /= g;

				let w_simp = Math.floor(z / n);
				let rem_simp = z % n;

				textDisplay = `in gemischter Schreibweise: \\( \\quad \\dfrac{${z}}{${n}} = \\)`;
				s = `\\[ \\frac{${z}}{${n}} = \\frac{${w_simp * n}}{${n}} + \\frac{${rem_simp}}{${n}} = ${w_simp} \\frac{${rem_simp}}{${n}} \\]`;
				break;
			}
			case 'mixed_to_frac': {
				let n = pick(allowedDenoms);
				let w = Math.floor(Math.random() * 3) + 2;
				let rem = Math.floor(Math.random() * (n - 1)) + 1;
				let z = w * n + rem;
				let g = getGcd(z, n); z /= g; n /= g;

				let w_simp = Math.floor(z / n);
				let rem_simp = z % n;

				textDisplay = `als gemeiner Bruch: \\( \\quad ${w_simp} \\dfrac{${rem_simp}}{${n}} = \\)`;
				s = `\\[ ${w_simp} \\frac{${rem_simp}}{${n}} = \\frac{${w_simp * n}}{${n}} + \\frac{${rem_simp}}{${n}} = \\frac{${z}}{${n}} \\]`;
				if (isQuizMode) {
					answer = fractionAnswer(z, n, false);
				}
				break;
			}

			// ---------------------------------------------------------
			// 4. Dezimalbruch <> Prozent (Spezialfall)
			// ---------------------------------------------------------
			case 'dec_to_perc': {
				let p = (Math.floor(Math.random() * 400) + 1) / 2; // Schritte von 0,5%
				let decStr = formatDecimal(p / 100, 4);
				let percStr = p.toString().replace('.', ',') + '\\,\\%';

				textDisplay = `in Prozent: \\( \\quad ${decStr} = \\)`;
				s = `\\( ${decStr} = ${percStr} \\)`;
				if (isQuizMode) {
					answer = numericAnswer(p);
				}
				break;
			}
			case 'perc_to_dec': {
				let p = (Math.floor(Math.random() * 400) + 1) / 2;
				let decStr = formatDecimal(p / 100, 4);
				let percStr = p.toString().replace('.', ',') + '\\,\\%';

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

	case 'prozentrechnung': {
		let p;
		let pVal;
		let result;
		let answerUnit;
		let answerValue;
		let percentageConfig;
		switch (options?.mode) {
			case 'quiz':
				percentageConfig = {
					percentageOfBase: [3, 4, 5, 6, 7, 8, 9, 11, 12, 20, 25, 30, 35, 40, 60, 70, 80, 90],
					baseFromPercentage: [20, 25, 30, 40, 50, 60, 70, 80, 90],
					percentageFromValues: [2, 3, 5, 10, 20, 25, 50, 75, 80, 90],
					multiplierMin: 2,
					multiplierMax: 10
				};
				break;
			case 'calculator':
				percentageConfig = {
					percentageOfBase: [rnd(2, 99)],
					baseFromPercentage: [rnd(2, 99)],
					percentageFromValues: [rnd(2, 99)],
					multiplierMin: 2,
					multiplierMax: 20
				};
				break;
			default:
				percentageConfig = {
					percentageOfBase: [3, 4, 5, 6, 7, 8, 9, 11, 12, 20, 25, 30, 35, 40, 60, 70, 80, 90],
					baseFromPercentage: [20, 25, 30, 40, 50, 60, 70, 80, 90],
					percentageFromValues: [2, 3, 5, 10, 15, 20, 25, 40, 50, 75, 80, 90, 95],
					multiplierMin: 2,
					multiplierMax: 12
				};
				break;
		}
		const einheit = pick(EINHEITEN_ALLTAG);
		rd = Math.random();

		if (rd > 0.5) {
			pVal = rnd(2, 11) * 100;
			p = percentageConfig.percentageOfBase[randInt(0, percentageConfig.percentageOfBase.length - 1)];
			result = (pVal / 100) * p;
			textDisplay = `${p} % von ${pVal} ${einheit} sind ${blank(3)}`;
			if (!isQuizMode) {
				textPrint = `Berechne mit dem Dreisatz: ${p} % von ${pVal} ${einheit} sind . . .<br>${buildEmptyRatioTable()}`;
			}
			s = htmlUtils.buildSolutionTable([
				[`100 %`, `${comma(pVal)} ${einheit}`],
				[`1 %`, `${comma(pVal / 100)} ${einheit}`],
				[`${p} %`, `<b>${comma(result)} ${einheit}</b>`]
			]);
			answerValue = result;
			answerUnit = einheit;
		} else if (rd > 0.25) {
			p = percentageConfig.baseFromPercentage[randInt(0, percentageConfig.baseFromPercentage.length - 1)];
			pVal = rnd(2, 9) * p;
			result = (pVal / p) * 100;
			if (Math.random() < (isQuizMode ? 0.5 : 0.4)) {
				textDisplay = `${p} % sind ${pVal} ${einheit} von ${blank(3)}`;
				if (!isQuizMode) {
					textPrint = `Berechne mit dem Dreisatz: ${p} % sind ${pVal} ${einheit} von . . .<br>${buildEmptyRatioTable()}`;
				}
			} else {
				textDisplay = `${pVal} ${einheit} sind ${p} % von ${blank(3)}`;
				if (!isQuizMode) {
					textPrint = `Berechne mit dem Dreisatz: ${pVal} ${einheit} sind ${p} % von . . .<br>${buildEmptyRatioTable()}`;
				}
			}
			s = htmlUtils.buildSolutionTable(isQuizMode
				? [
					[`${p} %`, `${comma(pVal)} ${einheit}`],
					[`1 %`, `${comma(pVal / p)} ${einheit}`],
					[`100 %`, `<b>${comma(result)} ${einheit}</b>`]
				]
				: [
					[`100 %`, `<b>${comma(result)} ${einheit}</b>`],
					[`1 %`, `${comma(pVal / p)} ${einheit}`],
					[`${p} %`, `${comma(pVal)} ${einheit}`]
				]);
			answerValue = result;
			answerUnit = einheit;
		} else {
			p = percentageConfig.percentageFromValues[randInt(0, percentageConfig.percentageFromValues.length - 1)];
			const multiplier = rnd(percentageConfig.multiplierMin, percentageConfig.multiplierMax);
			const percentageValue = p * multiplier;
			const baseValue = (percentageValue * 100) / p;
			result = p;

			textDisplay = `${comma(percentageValue)} ${einheit} von ${comma(baseValue)} ${einheit} sind ${blank(2)} % `;
			if (!isQuizMode) {
				textPrint = `Berechne mit dem Dreisatz: ${comma(percentageValue)} ${einheit} von ${comma(baseValue)} ${einheit} sind . . . %<br>${buildEmptyRatioTable()}`;
			}
			s = htmlUtils.buildSolutionTable([
				[`100 %`, `${comma(baseValue)} ${einheit}`],
				[`1 %`, `${comma(baseValue / 100)} ${einheit}`],
				[`<b>${p} %</b>`, `${comma(percentageValue)} ${einheit}`]
			]);
			answerValue = result;
			answerUnit = '%';
		}

		if (isQuizMode) {
			answer = { kind: 'number', value: answerValue, unit: answerUnit };
		}
		break;
	}
	case 'prozentuale_veraenderung': {
		const einheit = pick(EINHEITEN_ALLTAG);
		let pConfig;
		switch (options?.mode) {
			case 'quiz':
				pConfig = [3, 4, 5, 6, 7, 10, 20, 25, 50];
				break;
			case 'calculator':
				pConfig = [randInt(2,99)];
				break;
			default:
				pConfig = [3, 4, 5, 6, 7, 10, 20, 25, 50];
				break;
		}
		const p = pick(pConfig);
		const pVal = rnd(2, 11) * 100;
		const pvType = randInt(0, 5);

		switch (pvType) {
			case 0: {
				const result = pVal + (pVal / 100 * p);
				textDisplay = `${pVal} ${einheit} um ${p} % erhöht sind ${blank(3)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(pVal)} ${einheit}`],
					[`1 %`, `${comma(pVal / 100)} ${einheit}`],
					[isQuizMode ? `${100 + p} %` : `100 % + ${p} % = ${100 + p} %`, `<b>${comma(result)} ${einheit}</b>`]
				]);
				if (isQuizMode) answer = { kind: 'number', value: result, unit: einheit };
				break;
			}
			case 1: {
				const result = pVal - (pVal / 100 * p);
				textDisplay = `${pVal} ${einheit} um ${p} % reduziert sind ${blank(3)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(pVal)} ${einheit}`],
					[`1 %`, `${comma(pVal / 100)} ${einheit}`],
					[isQuizMode ? `${100 - p} %` : `100 % - ${p} % = ${100 - p} %`, `<b>${comma(result)} ${einheit}</b>`]
				]);
				if (isQuizMode) answer = { kind: 'number', value: result, unit: einheit };
				break;
			}
			case 2: {
				const result = pVal + (pVal / 100 * p);
				textDisplay = `${pVal} ${einheit} auf ${100 + p} % erhöht sind ${blank(3)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(pVal)} ${einheit}`],
					[`1 %`, `${comma(pVal / 100)} ${einheit}`],
					[`${100 + p} %`, `<b>${comma(result)} ${einheit}</b>`]
				]);
				if (isQuizMode) answer = { kind: 'number', value: result, unit: einheit };
				break;
			}
			case 3: {
				const result = pVal - (pVal / 100 * p);
				textDisplay = `${pVal} ${einheit} auf ${100 - p} % reduziert sind ${blank(3)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(pVal)} ${einheit}`],
					[`1 %`, `${comma(pVal / 100)} ${einheit}`],
					[`${100 - p} %`, `<b>${comma(result)} ${einheit}</b>`]
				]);
				if (isQuizMode) answer = { kind: 'number', value: result, unit: einheit };
				break;
			}
			case 4: {
				const rabattConfig = [3, 4, 5, 6, 7, 10, 20, 25];
				const rabatt = pick(rabattConfig);
				const originalPrice = pVal;
				const discountedPrice = originalPrice - (originalPrice / 100 * rabatt);
				textDisplay = isQuizMode
					? `${rabatt} % Rabatt auf ${originalPrice} €. Neuer Preis: ${blank(3)}`
					: `${rabatt} % Rabatt auf ${originalPrice} €. <br>Berechne den neuen Preis.`;
				textPrint = isQuizMode ? undefined : `${rabatt} % Rabatt auf ${originalPrice} €. Neuer Preis: ${blank(3)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(originalPrice)} €`],
					[`1 %`, `${comma(originalPrice / 100)} €`],
					[isQuizMode ? `${100 - rabatt} %` : `100 % - ${rabatt} % = ${100 - rabatt} %`, `<b>${comma(discountedPrice)} €</b>`]
				]);
				if (isQuizMode) answer = { kind: 'number', value: discountedPrice, unit: '€' };
				break;
			}
			case 5: {
				const rabattConfig = [3, 4, 5, 6, 7, 10, 20, 25];
				const rabatt = pick(rabattConfig);
				const originalPrice = pVal;
				const discountedPrice = originalPrice - (originalPrice / 100 * rabatt);
				textDisplay = isQuizMode
					? `Preissenkung von ${originalPrice} € auf ${discountedPrice} €. Rabatt: ${blank(2)} %`
					: `Preissenkung von ${originalPrice} € auf ${discountedPrice} €. <br>Berechne den Rabatt.`;
				textPrint = isQuizMode ? undefined : `Preissenkung von ${originalPrice} € auf ${discountedPrice} €. Rabatt: ${blank(1)} %`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(originalPrice)} €`],
					[`1 %`, `${comma(originalPrice / 100)} €`],
					isQuizMode
						? [`${rabatt} %`, `<b>${comma(originalPrice - discountedPrice)} €</b>`]
						: [`<b>${rabatt} %</b>`, `${comma(originalPrice)} € - ${comma(discountedPrice)} € = ${comma(originalPrice - discountedPrice)} €`]
				]);
				if (isQuizMode) answer = { kind: 'number', value: rabatt, unit: '%' };
				break;
			}
		}
		break;
	}
	case 'zinsen': {
		// Fünf Aufgabenarten (vorher: zwei verschiedene Listen für Quiz und Arbeitsblatt mit doppelten Varianten).
		const subType = pick(['jahreszinsen', 'endkapital', 'zinssatz', 'kapital', 'monate']);
		const pList = [2, 3, 4, 5, 6, 7, 8];
		const kBase = [450, 650, 750, 850, 1200, 1400, 1500, 1600, 1750, 1800, 2400, 2500, 3200, 3500, 4200, 4500, 5400, 6500];
		const factors = [14, 15, 16, 18, 22, 24, 25, 28, 32, 35, 42, 45, 48, 54, 55, 64, 65];   // K = factor · 100
		const p = pick(pList);

		if (subType === 'jahreszinsen') {
				const K = pick(kBase);
				const Z = (K * p) / 100;
				textDisplay = isQuizMode
					? `${comma(K)} € mit ${p} % Zinsen. Jahreszinsen Z = ${blank(3)}`
					: `Ein Kapital von ${comma(K)} € wird zu einem Zinssatz von ${p} % angelegt. <br>Berechne die Jahreszinsen.`;
				textPrint = isQuizMode ? '' : `${comma(K)} € mit ${p} % Zinsen. Jahreszinsen Z = ${blank(3)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(K)} €`],
					[`1 %`, `${comma(K / 100)} €`],
					[`${p} %`, `<b>${comma(Z)} €</b>`]
				]);
				answer = numericAnswer(Z, { unit: '€' });
		} else if (subType === 'endkapital') {
				const K = pick(kBase);
				const Z = (K * p) / 100;
				const K1 = K + Z;
				textDisplay = isQuizMode
					? `${comma(K)} € mit ${p} % Zinsen. Kapital am Jahresende: ${blank(3)}`
					: `Ein Kapital von ${comma(K)} € wird für 1 Jahr zu einem Zinssatz von ${p} % angelegt. <br>Berechne das Kapital nach einem Jahr.`;
				textPrint = isQuizMode ? '' : `${comma(K)} € mit ${p} % Zinsen. Kapital am Jahresende: ${blank(3)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(K)} €`],
					[`1 %`, `${comma(K / 100)} €`],
					[`${100 + p} %`, `<b>${comma(K1)} €</b> (${comma(K)} € + ${comma(Z)} €)`]
				]);
				answer = numericAnswer(K1, { unit: '€' });
		} else if (subType === 'zinssatz') {
				const factor = pick(factors);
				const K = factor * 100, Z = factor * p;
				textDisplay = `Für ${comma(K)} € Kapital gibt es ${comma(Z)} € Jahreszinsen. <br>Zinssatz p % = ${blank(2)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(K)} €`],
					[`1 %`, `${comma(factor)} €`],
					[`<b>${p} %</b>`, `${comma(Z)} €`]
				]);
				answer = numericAnswer(p, { unit: '%' });
		} else if (subType === 'kapital') {
				const factor = pick(factors);
				const K = factor * 100, Z = factor * p;
				textPrint = `Bei ${p} % gibt es ${comma(Z)} € Jahreszinsen. Kapital K = ${blank(3)}`;
				textDisplay = isQuizMode
					? textPrint
					: `Ein Sparguthaben bringt bei einem Zinssatz von ${p} % nach einem Jahr genau ${comma(Z)} € Zinsen. <br>Berechne das Anfangskapital.`;
				s = htmlUtils.buildSolutionTable([
					[`${p} %`, `${comma(Z)} €`],
					[`1 %`, `${comma(factor)} €`],
					[`100 %`, `<b>${comma(K)} €</b>`]
				]);
				answer = numericAnswer(K, { unit: '€' });
		} else { // 'monate': Zinsen für einen Teil des Jahres
				const m = randInt(1, 11);
				const pMonat = pick([2, 3, 4, 5, 6, 8]);
				let zMonat;
				if (pMonat === 5) zMonat = pick([5, 10, 15, 20]);
				else if (pMonat === 8) zMonat = pick([4, 6, 8, 10, 12]);
				else zMonat = randInt(3, 12);
				const zJahr = zMonat * 12;
				const KMonat = (zJahr * 100) / pMonat;
				const zTotal = zMonat * m;
				const monateWord = m === 1 ? '1 Monat' : `${m} Monate`;
				textDisplay = `${comma(KMonat)} € werden zu ${pMonat} % für ${monateWord} angelegt. <br>Zinsen Z = ${blank(3)}`;
				s = htmlUtils.buildSolutionTable([
					[`100 %`, `${comma(KMonat)} €`],
					[`1 %`, `${comma(KMonat / 100)} €`],
					[`${pMonat} % (Jahreszinsen)`, `${comma(zJahr)} €`],
					[`1 Monat (: 12)`, `${comma(zMonat)} €`],
					[`${monateWord}`, `<b>${comma(zTotal)} €</b>`]
				]);
				answer = numericAnswer(zTotal, { unit: '€' });
		}
		break;
	}
		case 'schriftliche_addition_subtraktion': {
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
					v2 = chance(0.5)
						? trueDec(10, 999.9, 1)
						: trueDec(10, 999.99, 2);
				} else {
					v1 = trueDec(200, 500);               // 1 Nachkommastelle
					v2 = trueDec(55.55, 144.44, 2);       // 2 Nachkommastellen
				}
			}
			const task = `${comma(v1)} ${isAdd ? '+' : '-'} ${comma(v2)}`;
			textDisplay = `Berechne schriftlich: \\( \\quad ${task} \\)`;
			textPrint = `Berechne schriftlich: \\( \\quad ${task} \\)<br>${karo(5, 12)}`;
			s = writtenCalc.addSub(v1, v2, isAdd);      // Lösungstabelle mit Überträgen und Rechenschritten
			break;
		}

		case 'schriftliche_multiplikation_division': {
			const isMultiplication = chance(0.5);
			let task, tableHtml, rows;
			const digitCount = (value) => comma(value).replace(/[^0-9]/g, '').length;

			if (isMultiplication) {
				let v1, v2;
				if (grade <= 5) {
					// 1. Faktor: 3- oder 4-stellig, 2. Faktor: 1- bis 3-stellig
					v1 = randInt(100, 9999);
					v2 = randInt(0, 1) * randInt(1, 5) * 100 + randInt(1, 5) * 10 + randInt(1, 4);
				} else {
					// Dezimalzahlen mit je 1-2 Nachkommastellen (Produkt: höchstens 4 Stellen);
					// nur der 2. Faktor enthält ausschließlich die Ziffern 0 bis 6.
					const digits0to6 = (minDigits, maxDigits) => {
						let str = String(randInt(1, 6));
						for (let i = 1; i < randInt(minDigits, maxDigits); i++) str += String(randInt(0, 6));
						return Number(str);
					};
					do {
						const places = randInt(1, 2);
						v1 = places === 1
							? trueDec(1.1, 49.9, places)
							: trueDec(0.11, 4.99, places);
						v2 = digits0to6(2, 3) / Math.pow(10, randInt(1, 2));
					} while (Number.isInteger(v1) && Number.isInteger(v2));
				}
				task = `${comma(v1)} \\cdot ${comma(v2)}`;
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
					const result = places === 0
						? trueDec(10, 299, 0)
						: places === 1
							? trueDec(10.1, 299.9, 1)
							: trueDec(10.01, 299.99, 2);
					dividend = result * divisor;
				}
				const quotientDigits = String(Math.floor(dividend / divisor)).length + (grade <= 5 ? 0 : 2);
				task = `${comma(dividend)} : ${divisor}`;
				rows = Math.max(4, quotientDigits * 2 + 3);
				tableHtml = writtenCalc.div(dividend, divisor, !Number.isInteger(dividend));
			}
			textDisplay = `Berechne schriftlich: \\( \\quad ${task} \\)`;
			textPrint = `Berechne schriftlich: \\( \\quad ${task} \\)<br>${karo(rows, 16)}`;
			s = tableHtml;                               // Lösungstabelle mit Zwischenschritten
			break;
		}

	case 'einheiten': {
		const toCleanString = (val) => formatUtils.formatNumber(val, { maxDecimals: 3 });
		const getDisplayVolumeUnits = (units) => {
			if (Math.random() < 0.5) {
				return units;
			}
			return units.map((unit) => {
				if (unit === 'cm³') return 'ml';
				if (unit === 'dm³') return 'l';
				return unit;
			});
		};

		// 1. Definition der Einheiten-Ketten (geordnet von klein nach groß)
		let unitGroups = [
			{ units: ['mm', 'cm', 'dm', 'm', 'km'], factors: [10, 10, 10, 1000], type: 'Länge' },
			{ units: ['mm²', 'cm²', 'dm²', 'm²', 'a', 'ha', 'km²'], factors: [100, 100, 100, 100, 100, 100], type: 'Fläche' },
			{ units: ['mm³', 'cm³', 'dm³', 'm³'], factors: [1000, 1000, 1000], type: 'Volumen' },
			{ units: ['mg', 'g', 'kg', 't'], factors: [1000, 1000, 1000], type: 'Masse' },
			{ units: ['s', 'min', 'h'], factors: [60, 60], type: 'Zeit' }
		];

		if (grade <= 5) {
			unitGroups = unitGroups.filter(g => g.type !== 'Fläche' && g.type !== 'Volumen');
		}

		// 2. Zufällige Gruppe wählen
		const group = pick(unitGroups);
		const displayUnits = group.type === 'Volumen' ? getDisplayVolumeUnits(group.units) : group.units;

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
			case 'Zeit':
				if (direction === 0) {
					// In nächstkleinere Einheit (Zahl wird größer)
					toUnit = displayUnits[unitIndex - 1];
					const f = group.factors[unitIndex - 1];
					operation = `· ${f}`;
					startValue = [0.1, 0.25, 0.5, 1.5, 2.25, 2.5, 2.75, 3.5, 4][randInt(0, 8)];
					result = toCleanString(startValue * f);
				} else {
					toUnit = displayUnits[unitIndex + 1];
					const f = group.factors[unitIndex];
					operation = `: ${f}`;
					startValue = [0.1, 0.25, 0.5, 1.5, 2.25, 2.5, 2.75, 3.5, 4][randInt(0, 8)] * f;
					result = toCleanString(startValue / f);
				}
				break;
			default:
				const factor = (direction === 0) ? group.factors[unitIndex - 1] : group.factors[unitIndex];
				toUnit = (direction === 0) ? displayUnits[unitIndex - 1] : displayUnits[unitIndex + 1];
				operation = (direction === 0) ? `· ${factor}` : `: ${factor}`;

				if (direction === 0) {
					// Zahl wird größer (Multiplikation)
					// Wir erzeugen einen Startwert mit 0 bis 2 Nachkommastellen
					const places = randInt(0, 2);
					startValue = places === 0
						? trueDec(2, 5000, 0)
						: places === 1
							? trueDec(0.2, 499.9, 1)
							: trueDec(0.02, 49.99, 2);
					result = toCleanString(startValue * factor);
				} else {
					// Zahl wird kleiner (Division)
					// Wir bestimmen erst das Ergebnis (bis zu 3 Stellen), damit keine unendlichen Brüche entstehen
					const places = randInt(1, 3);
					const resNum = places === 1
						? trueDec(0.2, 199.9, 1)
						: places === 2
							? trueDec(0.02, 19.99, 2)
							: trueDec(0.002, 1.999, 3);
					startValue = resNum * factor;
					result = toCleanString(resNum);
				}
				break;
		}

		textDisplay = `${toCleanString(startValue)} ${fromUnit} = ${blank(3)} ${toUnit}`;
		s = `${toCleanString(startValue)} ${fromUnit} = ${result} ${toUnit} &emsp; ( ${operation} )`;
		if (isQuizMode) {
			const numericResult = Number(String(result).replace(',', '.'));
			answer = numericAnswer(numericResult);
		}
		break;
	}

	case 'geometrie': {
		const shapeType = randInt(0, grade >= 7 ? 2 : 1);
		const goal = Math.random() > 0.5 ? 'A' : 'u';
		const lengthUnits = ['cm', 'dm', 'm'];
		const unit = pick(lengthUnits);
		let sideA, sideB;

		if (shapeType === 0) { // QUADRAT
			sideA = rnd(3, 12);
			if (goal === 'A') {
				textDisplay = `Berechne den Flächeninhalt eines Quadrats mit \\( a = ${sideA} \\) ${unit}.`;
				s = `\\( A = a \\cdot a = ${sideA} \\cdot ${sideA} = ${sideA * sideA} \\text{ ${unit}}^2 \\)`;
			} else {
				textDisplay = `Berechne den Umfang eines Quadrats mit \\( a = ${sideA} \\) ${unit}.`;
				s = `\\( u = 4 \\cdot a = 4 \\cdot ${sideA} = ${sideA * 4} \\text{ ${unit}} \\)`;
			}
		}
		else if (shapeType === 1) { // RECHTECK
			sideA = rnd(2, 12); sideB = rnd(3, 7);
			if (sideA === sideB) { sideB++ }
			if (goal === 'A') {
				textDisplay = `Berechne den Flächeninhalt eines Rechtecks mit <br>\\( a = ${sideA} \\) ${unit} und \\( b = ${sideB} \\) ${unit}.`;
				s = `\\( A = a \\cdot b = ${sideA} \\cdot ${sideB} = ${sideA * sideB} \\text{ ${unit}}^2 \\)`;
			} else {
				textDisplay = `Berechne den Umfang eines Rechtecks mit <br>\\( a = ${sideA} \\) ${unit} und \\( b = ${sideB} \\) ${unit}.`;
				s = `\\( u = 2 \\cdot (a+b) = 2 \\cdot (${sideA} + ${sideB}) = ${2 * (sideA + sideB)} \\text{ ${unit}} \\)`;
			}
		}
		else { // DREIECK
			sideA = rnd(2, 12); sideB = rnd(3, 7);
			textDisplay = `Berechne den Flächeninhalt eines Dreiecks mit <br>Grundseite \\( g = ${sideA} \\) ${unit} und Höhe \\( h = ${sideB} \\) ${unit}.`;
			s = `\\( A = \\frac{1}{2} \\cdot g \\cdot h = \\frac{1}{2} \\cdot ${sideA} \\cdot ${sideB} = ${comma((sideA * sideB) / 2)} \\text{ ${unit}}^2 \\)`;
		}
		const geometryResult = shapeType === 0 ? (goal === 'A' ? sideA * sideA : sideA * 4)
			: shapeType === 1 ? (goal === 'A' ? sideA * sideB : 2 * (sideA + sideB))
			: (sideA * sideB) / 2;
		if (isQuizMode) {
			answer = { kind: 'number', value: geometryResult };
		}
		break;
	}
		
	case 'potenzen': {
		const rdLocal = Math.random() + (grade <= 7 ? 0.21 : 0);
		if (rdLocal > 0.6) {
			const value = grade <= 7 ? randInt(0, 13) : randInt(-13, 13);
			const result = value * value;
			const expr = isQuizMode
				? (value < 0 ? `\\[ (${value})^2 = \\]` : `\\[ ${value}^2 = \\]`)
				: (value < 0 ? `\\( (${value})^2 = \\)` : `\\( ${value}^2 = \\)`);
			textDisplay = expr;
			s = isQuizMode
				? (value < 0 ? `\\[ (${value})^2 = ${result} \\]` : `\\[ ${value}^2 = ${result} \\]`)
				: (value < 0 ? `\\( (${value})^2 = ${result} \\)` : `\\( ${value}^2 = ${result} \\)`);
			answer = numericAnswer(result);
		} else if (rdLocal > 0.40) {
			const value = randInt(3, 13);
			textDisplay = isQuizMode
				? `\\[ \\sqrt{${value * value}} = \\]`
				: `\\( \\sqrt{${value * value}} = \\)`;
			s = isQuizMode
				? (grade <= 7
					? `\\[ \\sqrt{${value * value}} = ${value} \\]`
					: `\\[ \\sqrt{${value * value}} = \\pm ${value} \\]`)
				: (grade <= 7
					? `\\( \\sqrt{${value * value}} = ${value} \\)`
					: `\\( \\sqrt{${value * value}} = \\pm ${value} \\)`);
			answer = grade <= 7
				? numericAnswer(value)
				: { kind: 'either', options: [value, -value] };
		} else if (rdLocal > 0.2) {
			const value = randInt(0, 9);
			const result = Math.pow(2, value);
			textDisplay = isQuizMode ? `\\[ 2^${value} = \\]` : `\\( 2^${value} = \\)`;
			s = isQuizMode
				? `\\[ 2^${value} = ${result} \\]`
				: `\\( 2^${value} = ${result} \\)`;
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
				{ expr: `5^4`, result: Math.pow(5, 4) }
			];
			const randomTask = pick(staticTasks);
			const expr = isQuizMode
				? `\\[ ${randomTask.expr} = \\]`
				: `\\( ${randomTask.expr} = \\)`;
			const solution = isQuizMode
				? `\\[ ${randomTask.expr} = ${randomTask.result} \\]`
				: `\\( ${randomTask.expr} = ${randomTask.result} \\)`;
			textDisplay = expr;
			s = solution;
			answer = numericAnswer(randomTask.result);
		}
		break;
	}
	case 'teiler': {
		// 1. Pool an Zahlen mit interessanten Teilermengen 
		const pool = isQuizMode
			? [8, 10, 12, 13, 15, 16, 18, 19, 20, 25, 27, 28, 29, 30, 33, 35]
			: [12, 15, 16, 18, 20, 28, 30, 32, 33, 34, 35, 37, 40, 45, 50];
		const n = pick(pool);
		// 2. Alle Teiler berechnen
		let teilerArray = [];
		for (let i = 1; i <= n; i++) {
			if (n % i === 0) {
				teilerArray.push(i);
			}
		}
		textDisplay = `Nenne alle Teiler der Zahl ${n}.`;
		let teilerListe = teilerArray.join(', ');
		s = `\\[ T_{${n}} = \\{ ${teilerListe} \\} \\]`;
		if (isQuizMode) {
			answer = listAnswer(teilerArray);
		}
		break;
	}
	case 'runden': {
		const useNaturalNumberRound = grade <= 5 || (grade >= 6 && Math.random() < 0.25);
		if (useNaturalNumberRound) {
			const unitNames = ['Zehner', 'Hunderter', 'Tausender'];
			const unit = pick(unitNames);
			const factor = unit === 'Zehner' ? 10 : unit === 'Hunderter' ? 100 : 1000;
			const value = randInt(10, 9999);
			const result = Math.round(value / factor) * factor;
			const decisionDigit = factor === 10
				? value % 10
				: factor === 100
					? Math.floor(value / 10) % 10
					: Math.floor(value / 100) % 10;
			const decisionPlace = factor === 10 ? 'Einer' : factor === 100 ? 'Zehner' : 'Hunderter';
			const roundingAction = decisionDigit >= 5 ? 'aufrunden' : 'abrunden';
			textDisplay = `Runde auf ${unit}: \\( \\quad ${comma(value)} \\approx \\)`;
			s = `\\[
				${comma(value)} \\approx ${comma(result)}
				\\quad(\\text{${decisionDigit} ${decisionPlace}}
				\\;\\rightarrow\\; \\text{${roundingAction}})
			\\]`;
			answer = { kind: 'number', value: result };
			break;
		}

		const carryBias = 0.4;
		rd = Math.random();
		const intPart = randInt(0, 9);
		let d1, d2, d3;
		const useCarryCase = Math.random() < carryBias;
		if (rd > 0.8) {
			d1 = randInt(2, 9);
			d2 = randInt(0, 9);
			d3 = randInt(0, 9);
		} else if (rd > 0.4) {
			useCarryCase ? d1 = 9 : d1 = randInt(0, 9);
			d2 = randInt(2, 9);
			d3 = randInt(1, 9);
		} else {
			d1 = randInt(0, 9);
			useCarryCase ? d2 = 9 : d2 = randInt(0, 9);
			d3 = randInt(2, 9);
		}
		const v1 = intPart + (d1 * 100 + d2 * 10 + d3) / 1000;
		let target, result, digits;
		if (rd > 0.8) {
			target = 'Ganze';
			result = Math.round(v1);
			digits = 0;
		} else if (rd > 0.4) {
			target = 'Zehntel';
			result = Math.round(v1 * 10) / 10;
			digits = 1;
	} else {
			target = 'Hundertstel';
			result = Math.round(v1 * 100) / 100;
			digits = 2;
		}
		const decisionDigit = rd > 0.8 ? d1 : rd > 0.4 ? d2 : d3;
		const decisionPlace = rd > 0.8 ? 'Zehntel' : rd > 0.4 ? 'Hundertstel' : 'Tausendstel';
		const roundingAction = decisionDigit >= 5 ? 'aufrunden' : 'abrunden';
		textDisplay = `Runde auf ${target}: \\( \\quad ${v1.toFixed(3).replace('.', ',')} \\approx \\) ${blank(2)}`;
		s = `\\[
			${v1.toFixed(3).replace('.', ',')} \\approx ${result.toFixed(digits).replace('.', ',')}
			\\quad(\\text{${decisionDigit} ${decisionPlace}}
			\\;\\rightarrow\\; \\text{${roundingAction}})
		\\]`;
		answer = { kind: 'number', value: result };
		break;
	}
		case 'ueberschlag': {
			const fmtNum = (value) => formatUtils.formatNumber(value, { decimals: 1 });
			const fmtInt = (value) => formatUtils.formatNumber(value, { decimals: 0 });

			// Einheitlicher Abweichungskorridor für alle Zahlen und beide Modi.
			const maxOffset = (value) => {
				if (value < 10) return 1.5;
				if (value < 50) return 3;
				if (value <= 100) return 5;
				return 10;
			};

			// Verschiebt base leicht mit einer echten Nachkommastelle (nie ganzzahlig).
			const nudge = (base) => {
				const mo = maxOffset(base);
				const minDelta = Math.max(0.05, mo * 0.2);
				const sign = Math.random() < 0.5 ? -1 : 1;
				let delta = Math.random() * (mo - minDelta) + minDelta;
				let roundedDelta = Number((sign * delta).toFixed(1));
				if (roundedDelta % 1 === 0) roundedDelta += sign * 0.1;
				const shifted = base + roundedDelta;
				return shifted > 0 ? shifted : base - roundedDelta;
			};

			const allowedDivisors = [5, 10, 20, 30, 50, 100, 200];
			const mode = ['mul', 'div'][randInt(0, 1)];
			let taskExpr = '';
			let roundedExpr = '';
			let estimateResult = 0;

			if (mode === 'mul') {
				const digitA = randInt(2, 9);
				const digitB = randInt(2, 9);
				const scaleOptions = [
					[10, 10], [10, 10], [1, 10], [10, 1],
					[1, 100], [100, 1], [10, 100], [100, 10]
				];
				const [scaleA, scaleB] = pick(scaleOptions);
				const baseA = digitA * scaleA;
				const baseB = digitB * scaleB;

				const taskA = nudge(baseA);
				const taskB = nudge(baseB);

				estimateResult = baseA * baseB;

				taskExpr = `${fmtNum(taskA)} \\cdot ${fmtNum(taskB)}`;
				roundedExpr = `${baseA} \\cdot ${baseB}`;
			} else {
				const baseDivisor = pick(allowedDivisors);
				const quotientDigit = randInt(2, 9);
				const factor = [1, 10][randInt(0, 1)];
				const baseDividend = quotientDigit * baseDivisor * factor;

				const taskDivisor = nudge(baseDivisor);
				const taskDividend = nudge(baseDividend);

				estimateResult = baseDividend / baseDivisor;

				taskExpr = `${fmtNum(taskDividend)} : ${fmtNum(taskDivisor)}`;
				roundedExpr = `${baseDividend} : ${baseDivisor}`;
			}

			textDisplay = `Überschlage (mit LW): <br>\\( ${taskExpr} \\)`;
			textPrint = `Überschlage (mit LW):  \\( \\quad ${taskExpr} \\approx \\)`;
			s = `z. B. \\( ${taskExpr} \\approx ${roundedExpr} \\approx ${fmtInt(estimateResult)} \\)`;
			break;
		}
		
	case 'lineare_gleichungen': {
		const formType = randInt(0, 3);
		let x, a, b, c;

		if (formType === 0) {
			x = rnd(-12, 12);
			a = rnd(-12, 12);
			b = rnd(-20, 20);
			c = a * x + b;
			const bPart = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
			const cMinusB = c - b;
			textDisplay = `Löse die Gleichung schrittweise: <br> \\( ${a}x ${bPart} = ${c} \\)`;
			textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${a}x ${bPart} = ${c} \\qquad |\\)${space(1.5)}`;
			s = `\\[ \\begin{aligned}
			${a}x ${bPart} &= ${c} &&| \\, ${b >= 0 ? '-' : '+'} ${Math.abs(b)} \\\\
			${a}x &= ${cMinusB} &&| \\, : ${fmt(a)} \\\\
			x &= ${comma(x)}
			\\end{aligned} \\]`;
		} else if (formType === 1) {
			x = rnd(-12, 12);
			a = rnd(-10, 10);
			let b;
			do {
				b = rnd(-10, 10);
			} while (Math.abs(a - b) < 2 || b === 0);
			c = (a - b) * x;
			const cPart = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
			const op1 = b >= 0 ? `- ${b}x` : `+ ${Math.abs(b)}x`;
			const aMinusB = a - b;
			const divOp = fmt(aMinusB);
			textDisplay = `Löse die Gleichung schrittweise:<br>\\( ${a}x = ${b}x ${cPart} \\)`;
			textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${a}x = ${b}x ${cPart} \\qquad | \\)${space(2)}`;
			s = `\\[ \\begin{aligned}
			${a}x &= ${b}x ${cPart} &&| \\, ${op1} \\\\
			${aMinusB}x &= ${c} &&| \\, : ${divOp} \\\\
			x &= ${comma(x)}
			\\end{aligned} \\]`;
		} else if (formType === 2) {
			x = rnd(-12, 12);
			a = rnd(-10, 10);
			let c;
			do {
				c = rnd(-10, 10);
			} while (Math.abs(a - c) < 2 || c === 0);
			b = (c - a) * x;
			const bPart = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
			const op1 = c >= 0 ? `- ${c}x` : `+ ${Math.abs(c)}x`;
			const aMinusC = a - c;
			const divOp = fmt(aMinusC);
			const op2 = b >= 0 ? `- ${b}` : `+ ${Math.abs(b)}`;
			textDisplay = `Löse die Gleichung schrittweise:<br>\\( ${a}x ${bPart} = ${c}x \\)`;
			textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${a}x ${bPart} = ${c}x \\qquad | \\)${space(2)}`;
			s = `\\[ \\begin{aligned}
			${a}x ${bPart} &= ${c}x &&| \\, ${op1} \\\\
			${aMinusC}x ${bPart} &= 0 &&| \\, ${op2} \\\\
			${aMinusC}x &= ${-b} &&| \\, : ${divOp} \\\\
			x &= ${comma(x)}
			\\end{aligned} \\]`;
		} else {
			x = rnd(-12, 12);
			do {
				b = rnd(-10, 10);
			} while (b === 0);
			c = rnd(-20, 20);
			a = b * x + c;
			const cPart = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
			const aMinusC = a - c;
			textDisplay = `Löse die Gleichung schrittweise: <br> \\( ${a} = ${b}x ${cPart} \\)`;
			textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${a} = ${b}x ${cPart} \\qquad |\\)${space(1.5)}`;
			s = `\\[ \\begin{aligned}
			${a} &= ${b}x ${cPart} &&| \\, ${c >= 0 ? '-' : '+'} ${Math.abs(c)} \\\\
			${aMinusC} &= ${b}x &&| \\, : ${fmt(b)} \\\\
			${comma(x)} &= x
			\\end{aligned} \\]`;
		}
		answer = numericAnswer(x);
		break;
	}
	case 'lineare_gleichungen_beidseitig': {
		const x = rnd(-13, 13);
		const a = rnd(-10, 10);
		let c;
		do {
			c = rnd(-10, 10);
		} while (Math.abs(a - c) < 2 || c === 0);
		const b = rnd(-30, 30);
		const d = (a - c) * x + b;
		const bPart = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
		const dPart = d >= 0 ? `+ ${d}` : `- ${Math.abs(d)}`;
		const op1 = c >= 0 ? `- ${c}x` : `+ ${Math.abs(c)}x`;
		const aMinusC = a - c;
		const op2 = b >= 0 ? `- ${b}` : `+ ${Math.abs(b)}`;
		const dMinusB = d - b;
		const divOp = fmt(aMinusC);
		textDisplay = `Löse die Gleichung schrittweise:<br>\\( ${a}x ${bPart} = ${c}x ${dPart} \\)`;
		textPrint = `Löse die Gleichung schrittweise: \\(\\quad ${a}x ${bPart} = ${c}x ${dPart} \\qquad | \\)${space(2)}`;
		s = `\\[ \\begin{aligned}
		${a}x ${bPart} &= ${c}x ${dPart} &&| \\, ${op1} \\\\
		${aMinusC}x ${bPart} &= ${d} &&| \\, ${op2} \\\\
		${aMinusC}x &= ${dMinusB} &&| \\, : ${divOp} \\\\
		x &= ${comma(x)}
		\\end{aligned} \\]`;
		answer = numericAnswer(x);
		break;
	}
	case 'lineare_gleichungen_umstellen': {
		const forms = ['ax+by=c', 'ax+c=by', 'ax=by+c', 'by=ax+c'];
		const form = pick(forms);

		const formatHalf = (val) => Number.isInteger(val) ? `${val}` : comma(val.toFixed(1));
		const cleanHalf = (val) => Math.round(val * 2) / 2;
		const varTerm = (coef, variable, withSign = false) => {
			const abs = Math.abs(coef);
			const base = abs === 1 ? variable : `${abs}${variable}`;
			if (withSign) return `${coef >= 0 ? '+' : '-'} ${base}`;
			return coef < 0 ? `-${base}` : base;
		};
		const invTermOp = (coef, variable) => coef >= 0 ? `- ${varTerm(coef, variable)}` : `+ ${varTerm(-coef, variable)}`;
		const formatLinearExpr = (m, n) => {
			const mm = cleanHalf(m);
			const nn = cleanHalf(n);
			const xPart = mm === 1 ? 'x' : (mm === -1 ? '-x' : `${formatHalf(mm)}x`);
			if (nn === 0) return xPart;
			return `${xPart} ${nn > 0 ? '+' : '-'} ${formatHalf(Math.abs(nn))}`;
		};

		const pickValidForB = (b) => {
			const absB = Math.abs(b);
			const vals = [];
			for (let n = -40; n <= 40; n++) {
				if (n === 0) continue;
				if ((n) % absB === 0) vals.push(n);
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

		const aTerm = varTerm(a_lin, 'x');
		const bTerm = varTerm(b_lin, 'y');
		const absATerm = varTerm(Math.abs(a_lin), 'x');
		const cSigned = c_lin >= 0 ? `+ ${Math.abs(c_lin)}` : `- ${Math.abs(c_lin)}`;
		const cOppSigned = c_lin >= 0 ? `- ${Math.abs(c_lin)}` : `+ ${Math.abs(c_lin)}`;

		let textEquation = '';
		let step1 = '';
		let step2 = '';
		let finalStep = '';
		let finalAnswerExpression = '';

		switch (form) {
			case 'ax+by=c': {
				textEquation = `${aTerm} ${varTerm(b_lin, 'y', true)} = ${c_lin}`;
				step1 = `${aTerm} ${varTerm(b_lin, 'y', true)} &= ${c_lin} &&| \\, ${invTermOp(a_lin, 'x')}`;
				step2 = `${bTerm} &= ${c_lin} ${a_lin >= 0 ? '-' : '+'} ${absATerm} &&| \\, : ${fmt(b_lin)}`;
				finalStep = `y &= ${formatLinearExpr(-a_lin / b_lin, c_lin / b_lin)}`;
				finalAnswerExpression = `y = ${formatLinearExpr(-a_lin / b_lin, c_lin / b_lin)}`;
				break;
			}
			case 'ax+c=by': {
				textEquation = `${aTerm} ${cSigned} = ${bTerm}`;
				step1 = `${aTerm} ${cSigned} &= ${bTerm} &&| \\, : ${fmt(b_lin)}`;
				finalStep = `y &= ${formatLinearExpr(a_lin / b_lin, c_lin / b_lin)}`;
				finalAnswerExpression = `y = ${formatLinearExpr(a_lin / b_lin, c_lin / b_lin)}`;
				break;
			}
			case 'ax=by+c': {
				textEquation = `${aTerm} = ${bTerm} ${cSigned}`;
				step1 = `${aTerm} &= ${bTerm} ${cSigned} &&| \\, ${cOppSigned}`;
				step2 = `${aTerm} ${cOppSigned} &= ${bTerm} &&| \\, : ${fmt(b_lin)}`;
				finalStep = `y &= ${formatLinearExpr(a_lin / b_lin, -c_lin / b_lin)}`;
				finalAnswerExpression = `y = ${formatLinearExpr(a_lin / b_lin, -c_lin / b_lin)}`;
				break;
			}
			default: {
				textEquation = `${bTerm} = ${aTerm} ${cSigned}`;
				step1 = `${bTerm} &= ${aTerm} ${cSigned} &&| \\, : ${fmt(b_lin)}`;
				finalStep = `y &= ${formatLinearExpr(a_lin / b_lin, c_lin / b_lin)}`;
				finalAnswerExpression = `y = ${formatLinearExpr(a_lin / b_lin, c_lin / b_lin)}`;
				break;
			}
		}

		textDisplay = `Stelle die Gleichung nach \\( y \\) um: <br>\\( ${textEquation} \\)`;
		textPrint = `Stelle nach \\( y \\) um: \\(\\quad ${textEquation} \\qquad |\\)${space(2)}`;
		s = `\\[ \\begin{aligned}
		${step1} \\\\
		${step2 ? `${step2} \\\\` : ''}
		${finalStep}
		\\end{aligned} \\]`;
		if (isQuizMode) {
			answer = expressionAnswer(finalAnswerExpression);
		}
		break;
	}
			case 'formel_umstellen': {
				const formeln = [
				// --- FLÄCHENINHALT DREIECK ---
				{
					textPrint: `Stelle nach \\( g \\) um: \\( \\quad A = \\frac{1}{2} \\, g \\, h \\quad | \\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( g \\) um: \\( \\quad A = \\frac{1}{2} \\, g \\, h \\)`,
					steps: [
						{ eq: `A &= \\tfrac{1}{2} \\, g \\, h`,   op: `\\cdot 2` },
						{ eq: `2\\,A &= g \\, h`,               op: `: h` },
						{ eq: `2\\,A : h &= g`,            op: null }
					]
				},
				{
					textPrint: `Stelle nach \\( h \\) um: \\( \\quad A = \\frac{1}{2} \\, g \\, h \\quad |\\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( h \\) um: \\( \\quad A = \\frac{1}{2} \\, g \\, h \\)`,
					steps: [
						{ eq: `A &= \\tfrac{1}{2} \\, g \\, h`,   op: `\\cdot 2` },
						{ eq: `2\\,A &= g \\, h`,               op: `: g` },
						{ eq: `2\\,A : g &= h`,            op: null }
					]
				},
				// --- KREISFLÄCHE ---
				{
					textPrint: `Stelle nach \\( r \\) um: \\( \\quad A = \\pi \\cdot r^2 \\quad | \\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( r \\) um: \\( \\quad A = \\pi \\cdot r^2 \\)`,
					steps: [
						{ eq: `A &= \\pi \\cdot r^2`,            op: `: \\pi` },
						{ eq: `A : \\pi &= r^2`,         op: `\\sqrt{\\phantom{0}}` },
						{ eq: `\\sqrt{A : \\pi} &= r`,   op: null }
					]
				},
				// --- KREISUMFANG ---
				{
					textPrint: `Stelle nach \\( r \\) um: \\( \\quad u = 2 \\cdot \\pi \\cdot r \\quad | \\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( r \\) um: \\( \\quad u = 2 \\cdot \\pi \\cdot r \\)`,
					steps: [
						{ eq: `u &= 2 \\cdot \\pi \\cdot r`,    op: `: 2` },
						{ eq: `\\dfrac{u}{2} &= \\pi \\cdot r`, op: `: \\pi` },
						{ eq: `\\dfrac{u}{2\\pi} &= r`,          op: null }
					]
				},
				// --- TRAPEZ ---
				{
					textPrint: `Stelle nach \\( a \\) um: \\( \\quad A = \\frac{1}{2} (a+c) \\cdot h \\quad | \\) ${space(2)}`,
					textDisplay: `Stelle nach \\( a \\) um: \\( \\quad A = \\frac{1}{2} (a+c) \\cdot h \\)`,
					steps: [
						{ eq: `A &= \\tfrac{1}{2} (a+c) \\cdot h`, op: `\\cdot 2` },
						{ eq: `2 \\, A &= (a + c) \\cdot h`,             op: `: h` },
						{ eq: `2 \\, A : h &= a + c`,            op: `- c` },
						{ eq: `2 \\, A : h - c &= a`,            op: null }
					]
				},
				{
					textPrint: `Stelle nach \\( h \\) um: \\( \\quad A = \\frac{1}{2} (a+c) \\cdot h \\quad | \\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( h \\) um: \\( \\quad A = \\frac{1}{2} (a+c) \\cdot h \\)`,
					steps: [
						{ eq: `A &= \\tfrac{1}{2} (a+c) \\cdot h`, op: `\\cdot 2` },
						{ eq: `2 \\, A &= (a + c) \\cdot h`,       op: `: (a+c)` },
						{ eq: `\\dfrac{2 \\, A}{a+c} &= h`,              op: null }
					]
				},
				// --- RECHTECKUMFANG ---
				{
					textPrint: `Stelle nach \\( a \\) um: \\( \\quad u = 2 \\, (a + b) \\quad | \\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( a \\) um: \\( \\quad u = 2 \\, (a + b) \\)`,
					steps: [
						{ eq: `u &= 2 \\, (a + b)`,           op: `: 2` },
						{ eq: `u : 2 &= a + b`,          op: `- b` },
						{ eq: `u : 2 - b &= a`,          op: null }
					]
				},
				// --- KUGELOBERFLÄCHE ---
				{
					textPrint: `Stelle nach \\( r \\) um: \\( \\quad A_O = 4 \\, \\pi \\, r^2 \\quad | \\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( r \\) um: \\( \\quad A_O = 4 \\, \\pi \\, r^2 \\)`,
					steps: [
						{ eq: `A_O &= 4 \\, \\pi \\, r^2`,       op: `: (4\\,\\pi)` },
						{ eq: `A_O : (4\\,\\pi) &= r^2`,             op: `\\sqrt{\\phantom{0}}` },
						{ eq: `\\sqrt{A_O : (4\\,\\pi)} &= r`,       op: null }
					]
				},
				// --- QUADERVOLUMEN ---
				{
					textPrint: `Stelle nach \\( a \\) um: \\( \\quad V = a \\cdot b \\cdot c \\quad | \\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( a \\) um: \\( \\quad V = a \\cdot b \\cdot c \\)`,
					steps: [
						{ eq: `V &= a \\cdot b \\cdot c`,            op: `: b` },
						{ eq: `V : b &= a \\cdot c`,         op: `: c` },
						{ eq: `V : b : c &= a`,         op: null }
					]
				},
				// --- ZYLINDERVOLUMEN nach h ---
				{
					textPrint: `Stelle nach \\( h \\) um: \\( \\quad V = \\pi \\cdot r^2 \\cdot h \\quad | \\) ${space(1.5)}`,
					textDisplay: `Stelle nach \\( h \\) um: \\( \\quad V = \\pi \\cdot r^2 \\cdot h \\)`,
					steps: [
						{ eq: `V &= \\pi \\cdot r^2 \\cdot h`,       op: `: r^2` },
						{ eq: `\\dfrac{V}{r^2} &= \\pi \\cdot h`,    op: `: \\pi` },
						{ eq: `\\dfrac{V}{\\pi r^2} &= h`,            op: null }
					]
				},
				// --- KEGELVOLUMEN nach r ---
				{
					textPrint: `Stelle nach \\( r \\) um: \\( \\quad V = \\tfrac{1}{3} \\, \\pi \\, r^2 \\, h \\quad | \\) ${space(2)}`,
					textDisplay: `Stelle nach \\( r \\) um: \\( \\quad V = \\tfrac{1}{3} \\, \\pi \\, r^2 \\, h \\)`,
					steps: [
						{ eq: `V &= \\tfrac{1}{3} \\, \\pi \\, r^2 \\, h`, op: `\\cdot 3` },
						{ eq: `3 \\, V &= \\pi \\, r^2 \\, h`,             op: `: (\\pi \\, h)` },
						{ eq: `3 \\, V : (\\pi \\, h) &= r^2`,                 op: `\\sqrt{\\phantom{0}}` },
						{ eq: `\\sqrt{3 \\, V : (\\pi \\, h)} &= r`,           op: null }
					]
				},
				// --- PYTHAGORAS ---
				{
					textPrint: `Stelle nach \\( a \\) um: \\( \\quad a^2 + b^2 = c^2 \\quad |\\) ${space(1.4)}`,
					textDisplay: `Stelle nach \\( a \\) um: \\( \\quad a^2 + b^2 = c^2 \\)`,
					steps: [
						{ eq: `a^2 + b^2 &= c^2`,                 op: `- b^2` },
						{ eq: `a^2 &= c^2 - b^2`,                  op: `\\sqrt{\\phantom{0}}` },
						{ eq: `a &= \\sqrt{c^2 - b^2}`,            op: null }
					]
				},
				// --- GESCHWINDIGKEIT ---
				{
					textPrint: `Stelle nach \\( t \\) um: \\( \\quad v = \\frac{s}{t} \\quad | \\) ${space(1.4)}`,
					textDisplay: `Stelle nach \\( t \\) um: \\( \\quad v = \\frac{s}{t} \\)`,
					steps: [
						{ eq: `v &= \\dfrac{s}{t}`,                op: `\\cdot t` },
						{ eq: `v \\cdot t &= s`,                    op: `: v` },
						{ eq: `\\dfrac{s}{v} &= t`,                 op: null }
					]
				},
				// --- WEG-ZEIT-BESCHLEUNIGUNG ---
				{
					textPrint: `Stelle nach \\( a \\) um: \\( \\quad s = \\frac{1}{2} \\cdot a \\cdot t^2 \\quad | \\) ${space(1.4)}`,
					textDisplay: `Stelle nach \\( a \\) um: \\( \\quad s = \\frac{1}{2} \\cdot a \\cdot t^2 \\)`,
					steps: [
						{ eq: `s &= \\tfrac{1}{2} \\cdot a \\cdot t^2`, op: `\\cdot 2` },
						{ eq: `2\\,s &= a \\cdot t^2`,                       op: `: t^2` },
						{ eq: `2\\,s : t^2 &= a`,                    op: null }
					]
				},
				// --- Sinus ---
				{
					textPrint: `Stelle nach \\( \\beta \\) um: \\( \\quad a = \\dfrac{b}{\\sin \\beta} \\quad | \\) ${space(2)}`,
					textDisplay: `Stelle nach \\( \\beta \\) um: \\( \\quad a = \\dfrac{b}{\\sin \\beta} \\)`,
					steps: [
						{ eq: `a &= \\dfrac{b}{\\sin \\beta}`,          op: `\\cdot \\sin \\beta` },
						{ eq: `a \\cdot \\sin \\beta &= b`,             op: `: a` },
						{ eq: `\\sin \\beta &= \\dfrac{b}{a}`,          op: `\\sin^{-1}` },
						{ eq: `\\sin^{-1} \\left( \\dfrac{b}{a} \\right) &= \\beta`, op: null }
					]
				}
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
			const alignLines = f.steps.map(step =>
				step.op !== null
					? `${step.eq} &&| \\, ${step.op}`
					: step.eq
			).join(' \\\\\n\t\t\t\t');

			textDisplay = f.textDisplay;
			textPrint = f.textPrint;
			
			s = `\\[ \\begin{aligned}\n\t\t\t\t${alignLines}\n\t\t\t\\end{aligned} \\]`;
			break;
		}
		
	case 'terme_zusammenfassen':
	case 'terme_umformen':
	case 'terme': {
		const vars = ['x', 'y', 'z', 'a', 'b'];
		let selectedVars = fisherYatesShuffle(vars).slice(0, 2);
		if (Math.random() < 0.5) selectedVars[1] = '';

		const isSummaryTask = type === 'terme_zusammenfassen';
		const isLegacyTask = type === 'terme';
		// Benannte Modi statt Zahlen: collect = zusammenfassen, expand = ausmultiplizieren, factor = ausklammern,
		// expandCollect = Klammer auflösen und zusammenfassen (nur Arbeitsblatt), minusBracket = Minusklammer.
		let modePool;
		if (isSummaryTask) modePool = ['collect'];
		else if (isLegacyTask) {
			if (isQuizMode) modePool = grade >= 8 ? ['collect', 'expand', 'factor', 'minusBracket'] : ['collect'];
			else modePool = grade >= 9 ? ['collect', 'expand', 'factor', 'expandCollect', 'minusBracket'] : ['collect'];
		} else {
			modePool = isQuizMode ? ['expand', 'factor', 'minusBracket'] : ['expand', 'factor', 'expandCollect', 'minusBracket'];
		}
		const mode = pick(modePool);
		let taskStr, resStr;

		const buildCollect = () => {
			const useThreeTermTypes = Math.random() < 0.35;
			const termTypes = useThreeTermTypes
				? [selectedVars[0], selectedVars[1] || fisherYatesShuffle(vars.filter(v => v !== selectedVars[0]))[0], '']
				: [selectedVars[0], selectedVars[1]];
			const numGlieder = useThreeTermTypes ? 5 : randInt(4, 5);
			const typeSequence = useThreeTermTypes
				? [0, 0, 1, 1, 2]
				: numGlieder === 4 ? [0, 0, 1, 1] : [0, 0, 1, 1, 0];
			let glieder = [];
			let usedCombinations = new Set();
			let counts = Object.fromEntries(termTypes.map(v => [v, 0]));

			for (let i = 0; i < numGlieder; i++) {
				const v = termTypes[typeSequence[i]];

				let val, combo;
				do {
					let coef = randInt(1, 12);
					let sign = Math.random() < 0.5 ? 1 : -1;
					val = coef * sign;
					combo = `${val}${v}`;
				} while (usedCombinations.has(combo));

				usedCombinations.add(combo);
				counts[v] += val;
				let absCoef = Math.abs(val);
				let coefStr = (absCoef === 1 && v !== '') ? '' : absCoef;
				glieder.push({ val: val, v: v, text: `${coefStr}${v}` });
			}

			glieder = fisherYatesShuffle(glieder);

			const taskStr = glieder.map((g, idx) => {
				let sStr = g.val > 0 ? '+ ' : '- ';
				if (idx === 0) sStr = g.val > 0 ? '' : '-';
				return `${sStr}${g.text}`;
			}).join(' ').trim();

			let resParts = [];
			termTypes.forEach(v => {
				let total = counts[v];
				if (total !== 0) {
					let sStr = total > 0 ? (resParts.length === 0 ? '' : '+ ') : '- ';
					if (resParts.length === 0 && total < 0) sStr = '-';
					let absT = Math.abs(total);
					let cStr = (absT === 1 && v !== '') ? '' : absT;
					resParts.push(`${sStr}${cStr}${v}`);
				}
			});
			const resStr = resParts.length === 0 ? '0' : resParts.join(' ').trim();

			return {
				taskStr,
				resStr,
				textDisplay: `Fasse zusammen: <br>\\( ${taskStr} \\)`,
				textPrint: `Fasse zusammen: \\(\\quad ${taskStr} = \\)`
			};
		};

		const buildExpand = () => {
			let v = selectedVars[0] || 'x';
			let cVarCoef = rnd(-9, 9);
			let cNum = rnd(-12, 12);

			const useVarFactor = v !== '' && Math.random() < 0.5;
			const fmtFactorVar = (coef, variable) => {
				if (coef === 1) return variable;
				if (coef === -1) return fmt(`-${variable}`);
				return fmt(`${coef}${variable}`);
			};
			const fmtProductFactor = (factorText, termText) => `${fmt(factorText)} \\cdot ${fmt(termText)}`;

			let factorCoef, fDisplay;
			if (useVarFactor) {
				factorCoef = rnd(-5, 5);
				while (factorCoef === 0) factorCoef = rnd(-5, 5);
				fDisplay = fmtFactorVar(factorCoef, v);
			} else {
				factorCoef = rnd(-7, 7);
				while (factorCoef === 0) factorCoef = rnd(-7, 7);
				fDisplay = fmt(factorCoef);
			}

			const taskStr = `${fDisplay} (${cVarCoef}${v} ${cNum > 0 ? '+' : '-'} ${Math.abs(cNum)})`;

			let step, finalRes;
			if (useVarFactor) {
				const resVV = factorCoef * cVarCoef;
				const resV = factorCoef * cNum;
				const term1 = fmtProductFactor(fDisplay, `${cVarCoef}${v}`);
				const term2 = fmtProductFactor(fDisplay, Math.abs(cNum));
				let p1 = resVV === 1 ? `${v}^2`
					: resVV === -1 ? `-${v}^2`
					: `${resVV}${v}^2`;
				let p2 = resV === 0 ? ''
					: resV > 0 ? ` + ${resV}${v}`
					: ` - ${Math.abs(resV)}${v}`;
				step = cNum > 0 ? `${term1} + ${term2}` : `${term1} - ${term2}`;
				finalRes = `${p1}${p2}`.trim();
			} else {
				const resV = factorCoef * cVarCoef;
				const resN = factorCoef * cNum;
				const term1 = fmtProductFactor(fDisplay, `${cVarCoef}${v}`);
				const term2 = fmtProductFactor(fDisplay, Math.abs(cNum));
				let p1 = resV === 1 ? v
					: resV === -1 ? `-${v}`
					: `${resV}${v}`;
				let p2 = resN > 0 ? `+ ${resN}` : `- ${Math.abs(resN)}`;
				step = cNum > 0 ? `${term1} + ${term2}` : `${term1} - ${term2}`;
				finalRes = `${p1} ${p2}`.trim();
			}

			return {
				taskStr,
				step,
				finalRes,
				resStrQuiz: `${step} = ${finalRes}`,
				resStrNonQuiz: `${taskStr} = ${step} \\\\ = ${finalRes}`,
				textDisplay: `Löse die Klammer auf: <br>\\( ${taskStr} \\)`,
				textPrint: `Löse die Klammer auf: \\(\\quad ${taskStr} = \\)`
			};
		};

		const buildFactor = () => {
			let v = selectedVars[0] || 'x';
			let w = selectedVars[1] || '';
			const getGcd = mathUtils.getGcd;
			const commonCoef = rnd(2, 6);
			let a, b;
			do {
				a = rnd(2, 9);
				b = rnd(2, 9);
			} while (getGcd(a, b) !== 1);
			const sign = Math.random() < 0.5 ? 1 : -1;
			const commonFactorHasVar = w !== '' && Math.random() < 0.5;
			const extraInFirst = w !== '' && Math.random() < 0.5;
			let term1Vars, term2Vars;

			if (w === '') {
				term1Vars = v;
				term2Vars = '';
			} else if (commonFactorHasVar) {
				term1Vars = v + (extraInFirst ? w : '');
				term2Vars = v + (!extraInFirst ? w : '');
			} else {
				term1Vars = extraInFirst ? w : v;
				term2Vars = !extraInFirst ? w : v;
			}
			const term1Coef = commonCoef * a;
			const term2Coef = commonCoef * b;

			const fmtInner = (coef, variable) => {
				if (variable === '') return `${coef}`;
				if (coef === 1) return variable;
				return `${coef}${variable}`;
			};

			const term1Text = `${fmt(term1Coef)}${term1Vars}`;
			const term2Text = `${fmt(term2Coef)}${term2Vars}`;
			const taskStr = `${term1Text} ${sign === 1 ? '+' : '-'} ${term2Text}`;

			const commonFactorText = commonFactorHasVar ? `${fmt(commonCoef)}${v}` : fmt(commonCoef);
			const inner1 = fmtInner(a, commonFactorHasVar ? (extraInFirst ? w : '') : term1Vars);
			const inner2 = fmtInner(b, commonFactorHasVar ? (!extraInFirst ? w : '') : term2Vars);
			const innerSign = sign === 1 ? '+' : '-';
			const resStr = `${commonFactorText}(${inner1} ${innerSign} ${inner2})`;

			return {
				taskStr,
				resStr,
				textDisplay: `Klammere vollständig aus: <br>\\( ${taskStr} \\)`,
				textPrint: `Klammere vollständig aus: \\(\\quad ${taskStr} = \\)`
			};
		};

		const buildMinusBracket = () => {
			let v = selectedVars[0] || 'x';
			const termText = (coef, variable) => {
				if (variable === '') return `${coef}`;
				if (coef === 1) return variable;
				if (coef === -1) return `-${variable}`;
				return `${coef}${variable}`;
			};

			const plusInside = Math.random() < 0.5;
			const a = rnd(2, 9);
			const b = rnd(2, 9);

			const rightTerm = termText(b, v);
			const taskStr = `-(${a} ${plusInside ? '+' : '-'} ${rightTerm})`;
			const resStr = `-${a} ${plusInside ? '-' : '+'} ${rightTerm}`;

			return {
				taskStr,
				resStr,
				textDisplay: `Löse die Minusklammer auf: <br>\\( ${taskStr} \\)`,
				textPrint: `Löse die Minusklammer auf: \\(\\quad ${taskStr} = \\)`
			};
		};

		const buildExpandAndCollect = () => {
			let v = selectedVars[0] || 'x';
			const useMinusBracket = Math.random() < 0.5;
			let factor, a, b, c, d;
			let coeff, constTerm;
			let expandedStr;
			const formatTerms = (terms) => terms.map(({ sign, text }, index) => {
				if (index === 0) return sign < 0 ? `-${text}` : text;
				return `${sign < 0 ? '-' : '+'} ${text}`;
			}).join(' ');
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
						text: `(${a}${v} ${b >= 0 ? '+' : '-'} ${termB})`,
						expanded: [
							{ sign: -1, text: `${a}${v}` },
							{ sign: b >= 0 ? -1 : 1, text: `${termB}` }
						]
					},
					{
						sign: Math.sign(c),
						text: `${termC}${v}`,
						expanded: [{ sign: Math.sign(c), text: `${termC}${v}` }]
					},
					{
						sign: Math.sign(d),
						text: `${termD}`,
						expanded: [{ sign: Math.sign(d), text: `${termD}` }]
					}
				];
				const bracketTerm = terms.shift();
				terms.splice(randInt(0, terms.length), 0, bracketTerm);
				taskStr = formatTerms(terms);
				expandedStr = formatTerms(terms.flatMap(term => term.expanded));
			} else {
				do {
					factor = rnd(2, 6) * (Math.random() < 0.7 ? -1 : 1);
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
						text: `${Math.abs(factor)}(${a}${v} ${b >= 0 ? '+' : '-'} ${termB})`,
						expanded: [
							{ sign: Math.sign(factor), text: `${Math.abs(factor) * a}${v}` },
							{ sign: Math.sign(factor) * (b >= 0 ? 1 : -1), text: `${Math.abs(factor) * termB}` }
						]
					},
					{
						sign: Math.sign(c),
						text: `${termC}${v}`,
						expanded: [{ sign: Math.sign(c), text: `${termC}${v}` }]
					},
					{
						sign: Math.sign(d),
						text: `${termD}`,
						expanded: [{ sign: Math.sign(d), text: `${termD}` }]
					}
				];
				const bracketTerm = terms.shift();
				terms.splice(randInt(0, terms.length), 0, bracketTerm);
				taskStr = formatTerms(terms);
				expandedStr = formatTerms(terms.flatMap(term => term.expanded));
			}

			let resParts = [];
			if (coeff !== 0) {
				let sStr = coeff > 0 ? (resParts.length === 0 ? '' : '+ ') : '- ';
				if (resParts.length === 0 && coeff < 0) sStr = '-';
				const absCoeff = Math.abs(coeff);
				const cStr = (absCoeff === 1 && v !== '') ? '' : absCoeff;
				resParts.push(`${sStr}${cStr}${v}`);
			}
			if (constTerm !== 0) {
				let sStr = constTerm > 0 ? (resParts.length === 0 ? '' : '+ ') : '- ';
				if (resParts.length === 0 && constTerm < 0) sStr = '-';
				resParts.push(`${sStr}${Math.abs(constTerm)}`);
			}
			const combinedStr = resParts.length === 0 ? '0' : resParts.join(' ').trim();
			const resStr = `${taskStr} = ${expandedStr} \\\\ = ${combinedStr}`;

			return {
				taskStr,
				resStr,
				textDisplay: `Löse die Klammer auf und fasse zusammen: <br>\\( ${taskStr} \\)`,
				textPrint: `Vereinfache maximal: \\(\\quad ${taskStr} = \\) ${space(0.5)}`
			};
		};

		const builder = {
			collect: buildCollect, expand: buildExpand, factor: buildFactor,
			expandCollect: buildExpandAndCollect, minusBracket: buildMinusBracket
		}[mode]();
		taskStr = builder.taskStr;
		textDisplay = builder.textDisplay;
		textPrint = builder.textPrint;
		resStr = (mode === 'expand') ? (isQuizMode ? builder.resStrQuiz : builder.resStrNonQuiz) : builder.resStr;
		if (mode === 'collect') textPrint += isQuizMode ? space(0.5) : '';
		if (mode === 'factor') textPrint += isQuizMode ? '' : space(0.5);
		if (isQuizMode) {
			answer = {
				collect: () => expressionAnswer(resStr, { termMode: 'collect' }),
				expand: () => expressionAnswer(builder.finalRes, { termMode: 'expand' }),
				factor: () => expressionAnswer(resStr, { termMode: 'factor' }),
				minusBracket: () => expressionAnswer(resStr, { termMode: 'expand' })
			}[mode]?.() ?? null;
		}

		// expand/expandCollect liefern den Rechenweg bereits inklusive Aufgabe
		s = (!isQuizMode && (mode === 'expand' || mode === 'expandCollect'))
			? `\\[ ${resStr} \\]`
			: `\\[ ${taskStr} \\\\= ${resStr} \\]`;

		break;
	}
	case 'wortterme': {
		const templates = [
			{ text: (a, b) => `Addiere ${a} und ${b}.`, symbol: '+', compute: (a, b) => a + b },
			{ text: (a, b) => `Subtrahiere ${b} von ${a}.`, symbol: '-', compute: (a, b) => a - b },
			{ text: (a, b) => `Multipliziere ${a} und ${b}.`, symbol: '\\cdot', compute: (a, b) => a * b },
			{ text: (a, b) => `Dividiere ${a} durch ${b}.`, symbol: ':', compute: (a, b) => a / b },
			{ text: (a, b) => `Berechne die Summe von ${a} und ${b}.`, symbol: '+', compute: (a, b) => a + b },
			{ text: (a, b) => `Berechne die Differenz von ${a} und ${b}.`, symbol: '-', compute: (a, b) => a - b },
			{ text: (a, b) => `Berechne das Produkt von ${a} und ${b}.`, symbol: '\\cdot', compute: (a, b) => a * b },
			{ text: (a, b) => `Berechne den Quotienten von ${a} und ${b}.`, symbol: ':', compute: (a, b) => a / b }
		];

		const template = pick(templates);

		let a = rnd(1, 15);
		let b = rnd(1, 15);
		if (template.symbol === ':') {
			// Division ganzzahlig halten: a = b * q, damit a / b ohne Rest aufgeht.
			// randInt(2, 12) garantiert einen Teiler ungleich 0 (rnd() würde 0/1 ohnehin ausschließen).
			b = randInt(2, 12);
			const q = randInt(2, 12);
			a = b * q;
		} else if (grade <= 6 && template.symbol === '-' && a < b) {
			// Bis einschließlich Klasse 6 keine negativen Ergebnisse: Operanden so tauschen, dass a >= b.
			[a, b] = [b, a];
		}

		const result = template.compute(a, b);
		const prompt = template.text(a, b);

		textDisplay = prompt;
		textPrint = prompt;
		s = `\\[ ${fmt(a)} ${template.symbol} ${fmt(b)} = ${result} \\]`;

		if (isQuizMode) {
			answer = numericAnswer(result);
		}
		break;
	}
	case 'primzahlen': {
		const isPrim = mathUtils.isPrime;
		const start = randInt(0, 8) * 5;
		const prims = [];
		for (let i = start; i <= start + 10; i++) {
			if (isPrim(i)) prims.push(i);
		}
		textDisplay = `Nenne alle Primzahlen von ${start} bis ${start + 10}.`;
		s = `Primzahlen ${start} - ${start + 10}: \\( \\quad ${prims.join(', ')}\\)`;
		answer = listAnswer(prims);
		break;
	}
	case 'lineare_funktionen_zeichnen': {
		// Generiere eine zufällige lineare Funktion
		// Steigung m ≠ 0 (früher möglich → Nullstelle "Infinity") und eine ablesbare Nullstelle (ganz- oder halbzahlig, |x₀| ≤ 5).
		let m, b;
		for (let attempt = 0; ; attempt++) {
			b = randInt(-8, 8) / 2;
			if (b >= 2) m = randInt(-6, -2) / 2;
			else if (b <= -2) m = randInt(2, 6) / 2;
			else m = randIntWhere(-6, 6, (n) => n !== 0) / 2;
			const x0 = -b / m;
			if ((Number.isInteger(x0 * 2) && Math.abs(x0) <= 5) || attempt > 200) break;
		}

		// Funktion
		const f = (x) => m * x + b;
		
		// Markante Punkte
		const yIntercept = b;
		const xIntercept = -b / m; // Nullstelle
		
		// SVG-Grafik für Koordinatensystem
		const svgWidth = 345;
		const svgHeight = 285;
		const centerX = 360 / 2 - 15; 
		const centerY = 300 / 2;
		const scale = 30; // Pixel pro Einheit
		
		// Konvertiere Koordinaten von mathematisch zu SVG
		const toSVG = (x, y) => ({
			x: centerX + x * scale,
			y: centerY - y * scale  // SVG y ist invertiert
		});
		
		// Erstelle SVG
		let svgContent = `<svg width="${svgWidth}" height="${svgHeight}" xmlns="http://www.w3.org/2000/svg" style="border: 1px solid #ccc; background: white;">`;
		
		// Gitter: kariertes Papier mit 2 Kästchen pro Einheit
		for (let i = -11; i <= 12; i++) {
			const posX = toSVG(i / 2, 0);
			svgContent += `<line x1="${posX.x}" y1="${centerY - 150}" x2="${posX.x}" y2="${centerY + 150}" stroke="${i % 2 === 0 ? '#bbb' : '#bbb'}" stroke-width="0.5"/>`;
		}
		for (let i = -9; i <= 10; i++) {
			const posY = toSVG(0, i / 2);
			svgContent += `<line x1="0" y1="${posY.y}" x2="${svgWidth}" y2="${posY.y}" stroke="${i % 2 === 0 ? '#bbb' : '#bbb'}" stroke-width="0.5"/>`;
		}
		
		// Achsen
		// Zeichne die x-Achse als horizontale Linie
		svgContent += `<line x1="0" y1="${centerY}" x2="${svgWidth}" y2="${centerY}" stroke="black" stroke-width="2"/>`;
		// Zeichne die y-Achse als vertikale Linie
		svgContent += `<line x1="${centerX}" y1="0" x2="${centerX}" y2="${svgHeight}" stroke="black" stroke-width="2"/>`;
		// Pfeilspitze für die x-Achse nach rechts
		svgContent += `<polygon points="${svgWidth - 10},${centerY - 6} ${svgWidth},${centerY} ${svgWidth - 10},${centerY + 6}" fill="black"/>`;
		// Pfeilspitze für die y-Achse nach oben
		svgContent += `<polygon points="${centerX - 6},10 ${centerX},0 ${centerX + 6},10" fill="black"/>`;
		// Beschriftung für die x-Achse im Quadranten IV
		svgContent += `<text x="${svgWidth - 5}" y="${centerY + 16}" text-anchor="end" font-size="14" fill="black">x</text>`;
		// Beschriftung für die y-Achse im Quadranten II
		svgContent += `<text x="${centerX - 10}" y="10" text-anchor="end" font-size="14" fill="black">y</text>`;
		
		// Achsenticks für ganze Zahlen auf x- und y-Achse
		for (let i = -5; i <= 5; i++) {
			if (i !== 0) {
				const xPos = toSVG(i, 0);
				svgContent += `<line x1="${xPos.x}" y1="${centerY - 4}" x2="${xPos.x}" y2="${centerY + 4}" stroke="black" stroke-width="1"/>`;
			}
		}
		for (let i = -4; i <= 4; i++) {
			if (i !== 0) {
				const yPos = toSVG(0, i);
				svgContent += `<line x1="${centerX - 4}" y1="${yPos.y}" x2="${centerX + 4}" y2="${yPos.y}" stroke="black" stroke-width="1"/>`;
			}
		}
		
		// Achsen-Beschriftungen (ganze Zahlen)
		for (let i = -5; i <= 5; i++) {
			if (i !== 0) {
				const xPos = toSVG(i, 0);
				svgContent += `<text x="${xPos.x}" y="${centerY + 15}" text-anchor="middle" font-size="11" fill="black">${i}</text>`;
			}
		}
		for (let i = -4; i <= 4; i++) {
			if (i !== 0) {
				const yPos = toSVG(0, i);
				svgContent += `<text x="${centerX - 15}" y="${yPos.y + 4}" text-anchor="end" font-size="11" fill="black">${i}</text>`;
			}
		}
		
		// Gerade zeichnen
		const leftPoint = toSVG(-6, f(-6));
		const rightPoint = toSVG(6, f(6));
		svgContent += `<line x1="${leftPoint.x}" y1="${leftPoint.y}" x2="${rightPoint.x}" y2="${rightPoint.y}" stroke="#e74c3c" stroke-width="2.5"/>`;
		
		// y-Achsenabschnitt markieren
		const yIntPos = toSVG(0, yIntercept);
		svgContent += `<circle cx="${yIntPos.x}" cy="${yIntPos.y}" r="3" fill="#3498db" stroke="#2980b9" stroke-width="2"/>`;
		
		// Horizontale Strecke von (0,b) nach (1,b)
		const rightFromYAxis = toSVG(1, yIntercept);
		svgContent += `<line x1="${yIntPos.x}" y1="${yIntPos.y}" x2="${rightFromYAxis.x}" y2="${rightFromYAxis.y}" stroke="#2980b9" stroke-width="2"/>`;
		svgContent += `<polygon points="${rightFromYAxis.x - 6},${rightFromYAxis.y - 4} ${rightFromYAxis.x},${rightFromYAxis.y} ${rightFromYAxis.x - 6},${rightFromYAxis.y + 4}" fill="#2980b9"/>`;
		svgContent += `<text x="${(yIntPos.x + rightFromYAxis.x) / 2}" y="${yIntPos.y - 6}" text-anchor="middle" font-size="16" fill="#2980b9">1</text>`;
		
		// Vertikale Strecke von (1,b) nach (1,b+m)
		const upFromPoint = toSVG(1, yIntercept + m);
		svgContent += `<line x1="${rightFromYAxis.x}" y1="${rightFromYAxis.y}" x2="${upFromPoint.x}" y2="${upFromPoint.y}" stroke="#2980b9" stroke-width="2"/>`;
		if (m >= 0) {
			svgContent += `<polygon points="${upFromPoint.x - 4},${upFromPoint.y + 6} ${upFromPoint.x},${upFromPoint.y} ${upFromPoint.x + 4},${upFromPoint.y + 6}" fill="#2980b9"/>`;
			svgContent += `<text x="${upFromPoint.x + 12}" y="${(rightFromYAxis.y + upFromPoint.y) / 2 + 6}" text-anchor="start" font-size="16" fill="#2980b9">${comma(m)}</text>`;
		} else {
			svgContent += `<polygon points="${upFromPoint.x - 4},${upFromPoint.y - 6} ${upFromPoint.x},${upFromPoint.y} ${upFromPoint.x + 4},${upFromPoint.y - 6}" fill="#2980b9"/>`;
			svgContent += `<text x="${upFromPoint.x + 12}" y="${(rightFromYAxis.y + upFromPoint.y) / 2 + 6}" text-anchor="start" font-size="16" fill="#2980b9">${comma(m)}</text>`;
		}
		
		// Punkt bei x = 1 markieren (1, b + m)
		const highlightPos = toSVG(1, f(1));
		svgContent += `<circle cx="${highlightPos.x}" cy="${highlightPos.y}" r="3" fill="#27ae60" stroke="#229954" stroke-width="2"/>`;
		
		// Ursprung
		svgContent += `<circle cx="${centerX}" cy="${centerY}" r="3" fill="black"/>`;
		
		svgContent += `</svg>`;
		
		// Funktionsgleichung
		const mStr = m === 1 ? 'x' : (m === -1 ? '-x' : `${comma(m)}x`);
		const funcStr = b === 0
			? `f(x) = ${mStr}`
			: b > 0
				? `f(x) = ${mStr} + ${comma(b)}`
				: `f(x) = ${mStr} - ${comma(Math.abs(b))}`;

		textDisplay = `Zeichne den Graphen und gib die Nullstelle an: \\( ${funcStr} \\)`;
		textPrint = `Zeichne und gib die Nullstelle an: \\( \\; ${funcStr} \\) ${karo(11, 20)}` ;

		const x0 = comma(Number(xIntercept.toFixed(2)));
		s = `<div style="display:flex; justify-content: center; align-items:center; gap:20px;">
			<div style="min-width:180px;">
				<span>\\( ${funcStr} \\)</span><br><br>
				<span>Nst. \\( \\; x_0 = ${x0} \\)</span>
			</div>
			<div>${svgContent}</div>
		</div>`;
		if (isQuizMode) {
			answer = { kind: 'number', value: xIntercept };
		}
		break;
	}
	case 'zahlengerade': {
		// Gemeinsamer Aufbau für Arbeitsblatt- und Quiz-Modus; nur die Fragestellung unterscheidet sich.
		const cleanFloat = (value) => Number(value.toFixed(6));
		let lineVariant;
		if (grade <= 6) lineVariant = 'zero';
		else if (grade === 7) lineVariant = pick(['zero', 'section']);
		else lineVariant = pick(['zero', 'section', 'negative']);
		const isZeroBasedLine = lineVariant === 'zero';
		const isNegativeLine = lineVariant === 'negative';
		const variantAllowsDecimals = grade >= 6 && !(grade === 8 && isNegativeLine);

		// Die Quiz-Variante lässt den Teilstrichabstand 1·10^k weg und erlaubt dafür 0,05.
		const tickBases = variantAllowsDecimals ? (isQuizMode ? [2, 3, 4, 5] : [1, 2, 3, 4, 5]) : [2, 3, 5];
		const tickFactors = variantAllowsDecimals
			? (isQuizMode ? [0.01, 0.05, 0.1, 0.5, 1, 5, 10, 50, 100] : [0.01, 0.1, 0.5, 1, 5, 10, 50, 100])
			: [1, 5, 10, 50, 100];
		const tickDistance = cleanFloat(pick(tickBases) * pick(tickFactors));
		const tickCount = randInt(5, 7);
		let startValue = 0;
		if (isNegativeLine) startValue = cleanFloat(randInt(-3, -1) * tickDistance);
		else if (!isZeroBasedLine) startValue = cleanFloat(randInt(1, 4) * tickDistance);
		const endValue = cleanFloat(startValue + tickDistance * (tickCount - 1));
		const getValueAt = (position) => cleanFloat(startValue + position * tickDistance);
		const formatValue = (value) => formatDecimal(cleanFloat(value), 4);

		const geometry = isQuizMode
			? { viewBoxWidth: 520, viewBoxHeight: 100, axisY: 56, renderHeightCm: 2.2 }
			: { viewBoxWidth: 480, viewBoxHeight: 96, axisY: 52, renderHeightCm: 2 };
		const renderLine = (options = {}) => svgUtils.renderNumberLine({
			tickCount, zeroBased: isZeroBasedLine, ...geometry, ...options
		});
		// Bildschirm (groß) und Druck (11 cm breit)
		const renderBoth = (options = {}) => ({
			display: renderLine({ ...options, scale: 1.7 }),
			print: renderLine({ ...options, scale: 1, widthCm: 11 })
		});
		const greenFor = (positions, value) => positions.reduce((acc, pos) => { acc[pos] = value; return acc; }, {});

		// Zwei vorgegebene Beschriftungen (bei Zahlenstrahl ab 0 ist die erste die 0).
		const isEmptyZeroLine = !isQuizMode && isZeroBasedLine && chance(0.3);
		let givenPosA = isZeroBasedLine ? 0 : randInt(0, tickCount - 1);
		let givenPosB;
		if (isEmptyZeroLine) {
			givenPosB = tickCount - 1;
		} else if (isZeroBasedLine) {
			givenPosB = randInt(2, tickCount - 1);
		} else {
			do { givenPosB = randInt(0, tickCount - 1); } while (Math.abs(givenPosA - givenPosB) <= 1);
		}
		const taskLabels = {
			[givenPosA]: formatValue(getValueAt(givenPosA)),
			[givenPosB]: formatValue(getValueAt(givenPosB))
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
			const lineTitle = isZeroBasedLine ? 'dem Zahlenstrahl' : (isNegativeLine ? 'der Zahlengeraden' : 'dem Zahlenstrahl-Abschnitt');
			const taskInstruction = `Welche Zahl ist durch den Pfeil auf ${lineTitle} markiert?`;
			const arrowMarker = { position: targetPos, positionType: 'tick', style: 'arrow', color: '#d32f2f' };
			const task = renderBoth({ labels: taskLabels, marker: arrowMarker });
			const solution = renderBoth({
				labels: solutionLabels,
				labelColors: { [targetPos]: '#2e7d32' },
				labelWeights: { [targetPos]: '700' },
				marker: arrowMarker
			});
			const solutionHead = `Gesuchte Zahl: \\( \\mathbf{${formatValue(targetValue)}} \\)<br>`;
			textDisplay = `${taskInstruction}<br>${task.display}`;
			textPrint = `${taskInstruction} ${blank(2)}<br>${task.print}`;
			s = `<span class="number-line-solution-display">${solutionHead}${solution.display}</span>`
				+ `<span class="number-line-solution-print">${solutionHead}${solution.print}</span>`;
			answer = numericAnswer(targetValue);
		} else {
			// Arbeitsblatt: Zahlenstrahl vervollständigen – oder (30 %) eine Zahl auf leerem Zahlenstrahl markieren
			let targetValue = null;
			if (isEmptyZeroLine) {
				const targetDecimals = (endValue < 10 && !Number.isInteger(tickDistance)) ? 1 : 0;
				let attempts = 0;
				do {
					targetValue = Number((endValue * (0.05 + Math.random() * 0.9)).toFixed(targetDecimals));
					attempts++;
				} while ((targetValue <= endValue * 0.05 || targetValue >= endValue * 0.95) && attempts < 100);
				if (targetValue <= endValue * 0.05 || targetValue >= endValue * 0.95) targetValue = cleanFloat(endValue / 2);
			}
			const lineTitle = isZeroBasedLine ? 'den Zahlenstrahl' : (isNegativeLine ? 'die Zahlengerade' : 'den Zahlenstrahl-Abschnitt');
			const taskInstruction = isEmptyZeroLine
				? `Markiere die Zahl \\( ${formatValue(targetValue)} \\) auf dem Zahlenstrahl:`
				: `Vervollständige ${lineTitle}:`;
			const task = renderBoth({ labels: taskLabels, showIntermediateTicks: !isEmptyZeroLine });
			const solution = renderBoth({
				labels: solutionLabels,
				labelColors: greenFor(missingPositions, '#2e7d32'),
				labelWeights: greenFor(missingPositions, '700'),
				marker: targetValue === null ? null : {
					position: targetValue / endValue, positionType: 'ratio', style: 'pointer',
					color: '#2e7d32', label: formatValue(targetValue)
				}
			});
			textDisplay = `${taskInstruction}<br>${task.display}`;
			textPrint = `${taskInstruction}<br>${task.print}`;
			s = `<span class="number-line-solution-display">${solution.display}</span><span class="number-line-solution-print">${solution.print}</span>`;
		}
		break;
	}
	case 'wahrscheinlichkeiten': {
		let mode = randInt(0, 4); // 0: Urne (3 Farben), 1: Rel. Häufigkeit, 2: 12-seitiger Würfel, 3: Glücksrad, 4: Würfel 
		let taskStr, resStr, answerValue;
		
		if (mode === 0) {
			// --- TYP: LAPLACE URNE (3 FARBEN) ---
			const farben = ['rote', 'blaue', 'grüne', 'gelbe'];
			let w = fisherYatesShuffle(farben);
			let n1 = randInt(3, 9);
			let n2 = randInt(3, 9);
			let n3 = randInt(3, 9);
			let gesamt = n1 + n2 + n3;
			answerValue = n1 / gesamt;
			
			// Grammatik-Fix: "rote" -> "Rot", "grüne" -> "Grün"
			let farbeSubst = w[0].charAt(0).toUpperCase() + w[0].slice(1, -1);
			
			taskStr = `Eine Urne enthält ${n1} ${w[0]}, ${n2} ${w[1]} und ${n3} ${w[2]} Kugeln. Nenne die Wahrscheinlichkeit, eine ${w[0]} Kugel zu ziehen?`;
			
			// In der Lösung nutzen wir jetzt die substantivierte Form
			resStr = `P(${farbeSubst}) = \\( \\dfrac{${n1}}{${gesamt}} \\)`;
		} else if (mode === 1) {
			// --- TYP: RELATIVE HÄUFIGKEIT (KONTEXT-SPEZIFISCH) ---
			const szenarien = [
				{ txt: 'Basketball: Von', einheit: 'Würfen wurden', e: 'getroffen' },
				{ txt: 'Qualitätskontrolle: Von', einheit: 'Bauteilen sind', e: 'defekt' },
				{ txt: 'Umfrage: Von', einheit: 'Personen antworten', e: 'mit "Ja"' },
				{ txt: 'Torwart: Von', einheit: 'Schüssen werden', e: 'gehalten' }
			];
			const sz = pick(szenarien);
			let gesamt = pick([10, 20, 25, 40, 50]);
			let treffer = Math.floor(gesamt * randInt(2, 9) / 10 + 1e-9);
			answerValue = treffer / gesamt;
			
			taskStr = `${sz.txt} ${gesamt} ${sz.einheit} ${treffer} ${sz.e}.<br>Nenne die relative Häufigkeit in %.`;
			let prozent = (treffer / gesamt) * 100;
			resStr = `h = \\( \\dfrac{${treffer}}{${gesamt}} \\) = ${comma(prozent)} %`;
			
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
				resStr = `P(x > ${limit}) = \\( \\dfrac{${count}}{12} \\)`;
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
				resStr = `P(durch ${auswahl} teilbar) = \\( \\dfrac{${treffer}}{12} = ${gekuerzt}\\) `;
			}

		} else if (mode === 3) {
			// --- TYP: GLÜCKSRAD (2 Farben, zweimal drehen) ---
			const farben = ['rote', 'blaue', 'grüne', 'gelbe'];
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
			resStr = `P(${f1Subst}, ${f1Subst}) = \\( \\dfrac{${n1}}{${gesamt}} \\cdot \\dfrac{${n1}}{${gesamt}} = \\dfrac{${zaehler}}{${nenner}} \\)`;
			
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
			const frac = den === 1 ? `${num}` : `\\dfrac{${num}}{${den}}`;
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
	case 'funktionen': {
		const subType = isQuizMode ? randInt(0, 1) : randInt(0, 2);   // Wertetabelle hat keine Quiz-Antwort
		const isLinear = randInt(0, 1) === 0;
		const m = rnd(-8, 8) / 2;
		const b = rnd(-5, 5);

		let funcStr;
		let calcF;
		if (isLinear) {
			calcF = x => m * x + b;
			const mStr = m === 1 ? '' : (m === -1 ? '-' : comma(m));
			const bStr = b > 0 ? ` + ${comma(b)}` : (b < 0 ? ` - ${comma(Math.abs(b))}` : '');
			funcStr = `f(x) = ${mStr}x${bStr}`;
		} else {
			const quadType = randInt(0, 1);
			if (quadType === 0) {
				calcF = x => x * x + b;
				const bStr = b > 0 ? ` + ${comma(b)}` : (b < 0 ? ` - ${comma(Math.abs(b))}` : '');
				funcStr = `f(x) = x^2${bStr}`;
			} else {
				const a = randInt(2, 4) * (randInt(0, 1) === 0 ? 1 : -1);
				calcF = x => a * x * x;
				funcStr = `f(x) = ${comma(a)}x^2`;
			}
		}
		switch (subType) {
			case 0: {
				const xVal = randInt(-4, 4);
				const rhs = funcStr.replace('f(x) = ', '');
				textDisplay = `Berechne bei der Funktion \\( ${funcStr} \\) den Funktionswert zum Argument \\( ${comma(xVal)} \\).`;
				s = `\\( f(${comma(xVal)}) = ${rhs.replace(/x/g, `(${comma(xVal)})`)} = ${comma(calcF(xVal))} \\)`;
				answer = numericAnswer(calcF(xVal));
				break;
			}
			case 1: {
				const px = randInt(-4, 4);
				const py = calcF(px);
				const rhs = funcStr.replace('f(x) = ', '');
				textDisplay = `\\( P(\\;${comma(px)} \\;|\\; y\\;) \\) liegt auf \\( ${funcStr} \\).<br>Bestimme \\( y \\).`;
				s = `\\( y = f(${comma(px)}) = ${rhs.replace(/x/g, `(${comma(px)})`)} = ${comma(py)} \\)`;
				answer = numericAnswer(py);
				break;
			}
			default: {
				const xValues = [-2, -1, 0, 1, 2];
				const buildValueTable = (isFilled, isCentered = true) => {
					const xRow = xValues.map((x, idx) =>
						`<td style="padding:6px 10px; text-align:center; min-width:40px; border-bottom:1px solid #333; ${idx < xValues.length - 1 ? 'border-right:1px solid #333;' : ''}">${comma(x)}</td>`
					).join('');
					const yRow = xValues.map(x => {
						const value = isFilled ? `${comma(calcF(x))}` : '&nbsp;';
						return `<td style="padding:6px 10px; text-align:center; min-width:34px; ${x < xValues[xValues.length - 1] ? 'border-right:1px solid #333;' : ''}">${value}</td>`;
					}).join('');
					return `<table style="border-collapse:separate; border-spacing:0; margin:${isCentered ? '8px auto 0 auto' : '8px 0 0 0'};">`
						+ `<tr><th style="padding:6px 10px; min-width:30px; font-weight:400; border-right:1px solid #333; border-bottom:1px solid #333;">x</th>${xRow}</tr>`
						+ `<tr><th style="padding:6px 10px; min-width:30px; font-weight:400; border-right:1px solid #333;">y</th>${yRow}</tr>`
						+ `</table>`;
				};
				textDisplay = `Fülle die Wertetabelle für \\( ${funcStr} \\) aus.<br>${buildValueTable(false)}`;
				textPrint = `Fülle die Wertetabelle für \\( ${funcStr} \\) aus.<br>${buildValueTable(false, false)}`;
				s = `${buildValueTable(true)}<br>Kontrolle: Trage z. B. die Punkte \\( P(-1|${comma(calcF(-1))}) \\), \\( Q(0|${comma(calcF(0))}) \\) und \\( R(1|${comma(calcF(1))}) \\) in das Koordinatensystem ein.`;
				break;
			}
		}
		break;
	}
	case 'statistik': {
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
			const targetRemainder = (n === 6 && Math.random() < 0.5) ? 3 : 0;
			const diff = (targetRemainder - (currentSum % n) + n) % n;
			let lastVal = diff;
			while (used.has(lastVal) || lastVal === 0) {
				lastVal += n;
			}
			data.push(lastVal);
			sum = currentSum + lastVal;
			mean = (sum / n).toString().replace('.', ',');
			if (lastVal <= 13 && (sum % n === 0 || (n === 6 && sum % n === 3))) {
				break;
			}
		} while (true);
		data = fisherYatesShuffle(data);
		const sortedData = [...data].sort((a, b) => a - b);
		if (data.every((value, index) => value === sortedData[index])) {
			const swapIndex = sortedData.findIndex((value, index) => index > 0 && value !== sortedData[index - 1]);
			[data[swapIndex - 1], data[swapIndex]] = [data[swapIndex], data[swapIndex - 1]];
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
					: `${sortedData.join(' + ')} = ${sum}<br>arithmetische Mittel = ${sum} : ${n} = ${mean}`;
				break;
			case 1:
				taskName = "den Zentralwert (Median)";
				if (n === 5) {
					resultValue = sortedData[2];
					loesung = `geordnete Liste: ${sortedData.join(', ')}<br>Zentralwert (Median) = ${resultValue}`;
				} else {
					resultValue = (sortedData[2] + sortedData[3]) / 2;
					loesung = `geordnete Liste: ${sortedData.join(', ')}<br>Zentralwert = (${sortedData[2]} + ${sortedData[3]}) : 2 = ${resultValue.toString().replace('.', ',')}`;
				}
				break;
			case 2:
				taskName = "den Modalwert";
				resultValue = modeVal;
				loesung = isQuizMode
					? `Modalwert = ${modeVal}`
					: `${displayData.join(', ')}<br>Modalwert = ${modeVal}`;
				break;
			default:
				taskName = "die Spannweite";
				resultValue = sortedData[n - 1] - sortedData[0];
				loesung = isQuizMode
					? `Spannweite = ${sortedData[n - 1]} - ${sortedData[0]} = ${resultValue}`
					: `${displayData.join(', ')}<br>Spannweite = ${sortedData[n - 1]} - ${sortedData[0]} = ${resultValue}`;
				break;
		}
		textPrint = `Bestimme ${taskName}: \\( \\quad ${displayData.join(', ')} \\)`;
		textDisplay = `Bestimme ${taskName}: <br>${displayData.join(', ')}`;
		s = loesung;
		answer = { kind: 'number', value: resultValue };
		break;
	}
	case 'winkel': {
		// Ein gemeinsamer Aufgabenpool: das Quiz nimmt nur die Aufgaben mit Zahlenantwort.
		const mode = pick(isQuizMode ? ['uhr', 'kreis', 'dreieck'] : ['uhr', 'kreis', 'winkelart', 'winkel', 'dreieck', 'dreiecksart']);

		if (mode === 'uhr') {
			// 0:00 und 12:00 ergeben 0° bzw. 360° und werden nicht gefragt.
			const displayHour = randIntWhere(1, 23, (h) => h % 12 !== 0);
			const stepCount = Math.min(displayHour % 12, 12 - (displayHour % 12));
			const smallerAngle = stepCount * 30;
			const largerAngle = 360 - smallerAngle;
			textDisplay = `Welche Winkel bilden die Uhr-Zeiger um ${displayHour}:00 Uhr?`;
			s = smallerAngle === largerAngle
				? `${displayHour}:00 Uhr ➝ ${smallerAngle}°`
				: `${displayHour}:00 Uhr ➝ ${smallerAngle}° und ${largerAngle}°`;
			answer = answerUtils.either(smallerAngle, largerAngle);

		} else if (mode === 'kreis') {
			const p = pick([5, 10, 20, 25, 30, 40, 50, 60, 75, 80]);
			const result = (p / 100) * 360;
			textDisplay = `Welchen Winkel haben ${p} % in einem Kreisdiagramm?`;
			s = `10 % ≙ 36° &#x2192; ${p} % ≙ ${result}°`;
			answer = numericAnswer(result);

		} else if (mode === 'winkelart') {
			const pools = [
				{ min: 1, max: 89, name: 'spitzen Winkel' },
				{ val: 90, name: 'rechten Winkel' },
				{ min: 91, max: 179, name: 'stumpfen Winkel' },
				{ val: 180, name: 'gestreckten Winkel' },
				{ min: 181, max: 359, name: 'überstumpfen Winkel' }
			];
			const choice = pick(pools);
			const nominative = choice.name.replace('en ', 'er ');
			textDisplay = `Zeichne einen ${choice.name}.`;
			textPrint = `Zeichne einen ${choice.name}.${space(2.5)}`;
			s = choice.val !== undefined ? `${nominative}: ${choice.val}°` : `${nominative}: ${choice.min}° bis ${choice.max}°`;

		} else if (mode === 'winkel') {
			const grad = chance(0.5) ? randInt(15, 50) : randInt(130, 230);
			let art = 'spitzer Winkel (kleiner als 90°)';
			if (grad > 90 && grad < 180) art = 'stumpfer Winkel (zwischen 90° und 180°)';
			else if (grad > 180) art = 'überstumpfer Winkel (größer als 180°)';
			textDisplay = `Zeichne den Winkel \\(\\alpha\\) = ${grad}°.`;
			textPrint = `Zeichne den Winkel \\(\\alpha\\) = ${grad}°.${space(2.5)}`;
			s = `Kontrolle mit dem Geodreieck: \\(\\alpha\\) = ${grad}° – ${art}`;

		} else if (mode === 'dreieck') {
			const a = rnd(25, 45), b = rnd(61, 129);
			textPrint = `Dreieck mit Winkeln \\( \\alpha = ${a}° \\) und \\( \\beta = ${b}°. \\quad \\gamma = \\) ${blank(1.5)} `;
			textDisplay = `Dreieck mit Winkeln \\( \\alpha = ${a}° \\) und \\( \\beta = ${b}°\\). Winkel \\(\\gamma \\)?`;
			s = `\\( \\gamma = 180° - ${a}° - ${b}° = ${180 - a - b}° \\)`;
			answer = numericAnswer(180 - a - b);

		} else {
			const definitions = {
				spitzwinkliges: 'Alle Winkel kleiner als 90°.',
				stumpfwinkliges: 'Ein Winkel größer als 90°.',
				gleichschenkliges: 'Zwei Seiten gleich lang.',
				gleichseitiges: 'Alle Seiten gleich lang.'
			};
			const type = pick(Object.keys(definitions));
			textDisplay = `Zeichne ein ${type} Dreieck.`;
			textPrint = `Zeichne ein ${type} Dreieck.${space(2.5)}`;
			s = `Kontrolle: ${definitions[type]}`;
		}
		break;
	}
		case 'dreiecke_zeichnen': {
			// Permutation bleibt: Zuordnung von Seiten-/Winkelnamen wird zufaellig gemischt.
			const p = fisherYatesShuffle([0, 1, 2]);

			const Tri = (typeof require === 'function')
				? require('../js/solver/triangle-solver.js')
				: (typeof MTGTriangleSolver !== 'undefined' ? MTGTriangleSolver : null);
			if (!Tri) throw new Error('triangle-solver.js nicht geladen');
			const SK = ['a', 'b', 'c'];
			const AK = ['alpha', 'beta', 'gamma'];
			
			const type = randInt(0, 3); // 0: SSS, 1: SWS, 2: WSW, 3: SsW
			const kongruenzsatz = ['SSS', 'SWS', 'WSW', 'SsW'][type];
			const cm = (x) => formatDecimal(x, 1);
			// Länge in cm mit genau einer Nachkommastelle (nie ganzzahlig), Grenzen in Zehntel
			const pickDecNoZeroTenth = (minTenths, maxTenths) =>
				trueDec(minTenths / 10, maxTenths / 10, 1);

			let givenStr = '';
			let givenSides = [false, false, false];
			let givenAngles = [false, false, false];
			let s1, s2, s3, a1, a2, a3, triangleHeight;
			const loeseUndLies = (masse, gegeben) => {
				try {
					const loesung = Tri.berechneDreieck(masse, { rundung: 'exakt' }).loesungen[0];
					// Solver-Format: Maße stehen unter `masse` (ältere Solver lieferten sie flach im Ergebnis)
					const sol = loesung.masse || loesung;
					const grundseitenIndex = [0, 1, 2].filter(i => gegeben[i]).reduce(
						(max, i) => sol[SK[i]] > sol[SK[max]] ? i : max
					);
					return {
						s1: sol[SK[p[0]]], s2: sol[SK[p[1]]], s3: sol[SK[p[2]]],
						a1: Math.round(sol[AK[p[0]]]), a2: Math.round(sol[AK[p[1]]]), a3: Math.round(sol[AK[p[2]]]),
						triangleHeight: [sol.ha, sol.hb, sol.hc][grundseitenIndex] || 0
					};
				} catch (e) {
					return null;
				}
			};
			const buildGivenStr = () => {
				const parts = [];
				if (givenSides[0]) parts.push(`a=${cm(resS[0])}\\,\\text{cm}`);
				if (givenSides[1]) parts.push(`b=${cm(resS[1])}\\,\\text{cm}`);
				if (givenSides[2]) parts.push(`c=${cm(resS[2])}\\,\\text{cm}`);
				if (givenAngles[0]) parts.push(`\\alpha=${resA[0]}^\\circ`);
				if (givenAngles[1]) parts.push(`\\beta=${resA[1]}^\\circ`);
				if (givenAngles[2]) parts.push(`\\gamma=${resA[2]}^\\circ`);
				return parts.length ? `\\( \\; ${parts.join('; \\; \\; ')} \\; \\)` : '';
			};

			if (type === 0) {
				// SSS
				for (let attempt = 0; ; attempt++) {
					if (attempt > 2000) throw new Error('kongruenz: keine passende Aufgabe gefunden');
					s1 = pickDecNoZeroTenth(31, 69);
					s2 = pickDecNoZeroTenth(31, 69);
					const minS3 = Math.abs(s1 - s2) + 1.5;
					const maxS3 = Math.min(s1 + s2 - 1.5, 10);
					const minS3Tenths = Math.ceil(minS3 * 10);
					const maxS3Tenths = Math.floor(maxS3 * 10);
					if (minS3Tenths > maxS3Tenths) continue;
					s3 = pickDecNoZeroTenth(minS3Tenths, maxS3Tenths);
					givenSides = [true, true, true];
					const loesung = loeseUndLies({
						[SK[p[0]]]: s1, [SK[p[1]]]: s2, [SK[p[2]]]: s3
					}, givenSides);
					if (!loesung) continue;
					({ s1, s2, s3, a1, a2, a3, triangleHeight } = loesung);
					if (!(Math.max(s1, s2, s3) > 9 || triangleHeight > 4 || triangleHeight < 2)) break;
				}

			} else if (type === 1) {
				// SWS
				for (let attempt = 0; ; attempt++) {
					if (attempt > 2000) throw new Error('kongruenz: keine passende Aufgabe gefunden');
					givenSides = [false, false, false];
					givenAngles = [false, false, false];
					s1 = pickDecNoZeroTenth(31, 69);
					s2 = pickDecNoZeroTenth(31, 69);
					a3 = randInt(25, 125);
					givenSides[p[0]] = true;
					givenSides[p[1]] = true;
					givenAngles[p[2]] = true;
					const loesung = loeseUndLies({
						[SK[p[0]]]: s1, [SK[p[1]]]: s2, [AK[p[2]]]: a3
					}, givenSides);
					if (!loesung) continue;
					({ s1, s2, s3, a1, a2, a3, triangleHeight } = loesung);
					if (!(Math.max(s1, s2, s3) > 9 || a2 <= 0 || triangleHeight > 4 || triangleHeight < 2)) break;
				}
			} else if (type === 2) {
				// WSW
				for (let attempt = 0; ; attempt++) {
					if (attempt > 2000) throw new Error('kongruenz: keine passende Aufgabe gefunden');
					givenSides = [false, false, false];
					givenAngles = [false, false, false];
					s3 = pickDecNoZeroTenth(31, 69);
					a1 = randInt(25, 50);
					a2 = randInt(90, 120);
					a3 = 180 - a1 - a2;
					givenSides[p[2]] = true;
					givenAngles[p[0]] = true;
					givenAngles[p[1]] = true;
					const loesung = loeseUndLies({
						[SK[p[2]]]: s3, [AK[p[0]]]: a1, [AK[p[1]]]: a2
					}, givenSides);
					if (!loesung) continue;
					({ s1, s2, s3, a1, a2, a3, triangleHeight } = loesung);
					if (!(a3 < 10 || Math.max(s1, s2, s3) > 9 || triangleHeight > 4 || triangleHeight < 2)) break;
				}

			} else {
				// SsW
				for (let attempt = 0; ; attempt++) {
					if (attempt > 2000) throw new Error('kongruenz: keine passende Aufgabe gefunden');
					givenSides = [false, false, false];
					givenAngles = [false, false, false];
					s1 = pickDecNoZeroTenth(51, 69);
					s2 = pickDecNoZeroTenth(31, 49);
					a1 = randInt(25, 110);
					givenSides[p[0]] = true;
					givenSides[p[1]] = true;
					givenAngles[p[0]] = true;
					const loesung = loeseUndLies({
						[SK[p[0]]]: s1, [SK[p[1]]]: s2, [AK[p[0]]]: a1
					}, givenSides);
					if (!loesung) continue;
					({ s1, s2, s3, a1, a2, a3, triangleHeight } = loesung);
					if (!(!Number.isFinite(s3) || a3 < 10 || Math.max(s1, s2, s3) > 9 || triangleHeight > 4 || triangleHeight < 2)) break;
				}

			}

			const resS = [], resA = [];
			resS[p[0]] = s1; resS[p[1]] = s2; resS[p[2]] = s3;
			resA[p[0]] = a1; resA[p[1]] = a2; resA[p[2]] = a3;

			givenStr = buildGivenStr();

			const reservedHeight = Number(triangleHeight + 0.5).toFixed(1);
			const gegebeneSeiten = SK.filter((_, i) => givenSides[i]);
			const untereSeite = kongruenzsatz === 'SsW'
				? gegebeneSeiten.reduce((kurz, key) => resS[SK.indexOf(key)] < resS[SK.indexOf(kurz)] ? key : kurz)
				: gegebeneSeiten.reduce((lang, key) => resS[SK.indexOf(key)] > resS[SK.indexOf(lang)] ? key : lang);
			const eckendrehung = { c: 0, a: 1, b: 2 }[untereSeite];
			
			textDisplay = `Skizziere eine Planfigur, zeichne und beschrifte das Dreieck und miss alle Größen: <br>${givenStr}`;
			textPrint = `Skizziere eine Planfigur, zeichne und beschrifte das Dreieck und miss alle Größen: ${givenStr}${space(reservedHeight)}`;
			// Lösungsskizze: gegebene Größen grün, berechnete blau; Längen auf 1 Stelle, Winkel ganzzahlig (wie im Text)
			const skizze = zeichneFigurAlsSvg('MTGTriangleRenderer', {
				figur: 'dreieck', typ: 'dreieck',
				masse: { a: resS[0], b: resS[1], c: resS[2], alpha: resA[0], beta: resA[1], gamma: resA[2] },
				gegeben: Object.fromEntries([
					...SK.filter((_, i) => givenSides[i]).map((k) => [k, true]),
					...AK.filter((_, i) => givenAngles[i]).map((k) => [k, true])
				]),
				einheit: { laenge: 'cm' }
			}, {
				stellen: 1,
				zeige: { werte: false },
				hilfslinien: { ha: false, hb: false, hc: false },
				ansicht: { breite: 480, hoehe: 320, rand: 30 },
				eckendrehung,
				seitenbeschriftung: 'waagerecht',
				hervorhebung: 'keine',
				farben: { text: '#000000', linie: '#000000', flaeche: 'none', hilfslinie: '#000000' },
				winkelbeschriftung: {
					alpha: { position: 0.5, abstand: 25 },
					beta: { position: 0.5, abstand: 25 },
					gamma: { position: 0.5, abstand: 25 }
				},
				hervorhebungen: { figur: { flaeche: 'none' } },
				stil: { schriftgroesse: 18, schriftgewicht: 500, winkelradius: 45 }
			}, '300px');
			const planfigur = zeichneFigurAlsSvg('MTGTriangleRenderer', {
				figur: 'dreieck', typ: 'dreieck',
				masse: { a: 2, b: 2, c: 2 },
				gegeben: Object.fromEntries([
					...SK.filter((_, i) => givenSides[i]).map((k) => [k, true]),
					...AK.filter((_, i) => givenAngles[i]).map((k) => [k, true])
				]),
				einheit: { laenge: 'cm' }
			}, {
				stellen: 1,
				zeige: { seiten: true, winkel: true, ecken: true, werte: false, berechneteWerte: false, bezeichnungen: true },
				hilfslinien: { ha: false, hb: false, hc: false },
				ansicht: { breite: 240, hoehe: 180, rand: 42 },
				eckendrehung,
				seitenbeschriftung: 'waagerecht',
				hervorhebung: 'rolle',
				farben: { gegeben: '#b42318', berechnet: '#000000', text: '#000000', linie: '#000000', flaeche: 'none', hilfslinie: '#000000' },
				winkelbeschriftung: {
					alpha: { position: 0.5, abstand: 20 },
					beta: { position: 0.5, abstand: 20 },
					gamma: { position: 0.5, abstand: 20 }
				},
				hervorhebungen: {
					figur: { flaeche: 'none' },
				},
				stil: { schriftgroesse: 18, schriftgewicht: 500, winkelradius: 33 }
			}, '160px');
			const kongruenzloesung = `<div class="kongruenz-loesung" style="display:flex;align-items:center;gap:8px;width:468px;max-width:100%;margin:0.4em 0;">` +
				`<div style="flex:0 0 160px;width:160px;">${planfigur}</div>` +
				`<div style="flex:1 1 auto;min-width:0;">${skizze}</div></div>`;
			const formatSeite = (index, bezeichnung) => givenSides[index]
				? `${bezeichnung} &= ${cm(resS[index])}\\,\\text{cm}`
				: `\\boldsymbol{${bezeichnung}} &= \\boldsymbol{${cm(resS[index])}\\,\\mathrm{cm}}`;
			const formatWinkel = (index, bezeichnung) => givenAngles[index]
				? `${bezeichnung} &= ${resA[index]}^\\circ`
				: `\\boldsymbol{${bezeichnung}} &= \\boldsymbol{${resA[index]}^\\circ}`;
			s = `${kongruenzloesung}Kongruenzsatz ${kongruenzsatz}, alle Maße:<br>\\[ \\begin{aligned}
				${formatSeite(0, 'a')}; &\\quad ${formatSeite(1, 'b')}; &\\quad ${formatSeite(2, 'c')} \\\\ ${formatWinkel(0, '\\alpha')}; &\\quad ${formatWinkel(1, '\\beta')}; &\\quad ${formatWinkel(2, '\\gamma')}
			\\end{aligned} \\]`;
			break;
		}

		case 'vierecke_zeichnen': {
			// Zeichenaufgabe wie 'kongruenz': Planfigur skizzieren, Viereck aus den gegebenen Stücken zeichnen und
			// beschriften, alle Größen messen. Der MTGQuadrilateralSolver liefert alle Maße und der
			// MTGQuadrilateralRenderer erzeugt Plan- und Echtfigur.
			const Quad = holeSolver('MTGQuadrilateralSolver', '../js/solver/quadrilateral-solver.js');
			const RAD = Math.PI / 180;
			const cm = (x) => comma(Number(x.toFixed(1)));
			// Länge mit genau einer Nachkommastelle, nie ganzzahlig (Angabe in Zehntel)
			const lengthDec = (minTenths, maxTenths) =>
				trueDec(minTenths / 10, maxTenths / 10, 1);
			const acuteOrObtuse = () => (chance(0.5) ? randInt(50, 80) : randInt(100, 130));
			const ANGLE_KEYS = ['alpha', 'beta', 'gamma', 'delta'];
			const TEX_NAME = { ha: 'h_a', hb: 'h_b' };

			// Jede Art liefert: Name (mit Artikel, Akkusativ), Viereckart, gegebene Stücke (`eingabe`) und die Hilfslinien,
			// an denen gegebene Höhen bzw. Diagonalen beschriftet sind (sonst keine Hilfslinien).
			const builders = {
				quadrat: () => ({ name: 'das Quadrat', typ: 'quadrat', eingabe: { a: lengthDec(31, 69) } }),
				rechteck: () => {
					let a, b;
					do { a = lengthDec(41, 79); b = lengthDec(25, 49); } while (Math.abs(a - b) < 0.5);
					return { name: 'das Rechteck', typ: 'rechteck', eingabe: { a, b } };
				},
				parallelogramm: () => {
					const a = lengthDec(41, 79), b = lengthDec(25, 49);
					return { name: 'das Parallelogramm', typ: 'parallelogramm', eingabe: { a, b, alpha: acuteOrObtuse() } };
				},
				raute: () => {
					if (chance(0.5)) return { name: 'die Raute', typ: 'raute', eingabe: { a: lengthDec(31, 59), alpha: acuteOrObtuse() } };
					return { name: 'die Raute', typ: 'raute', eingabe: { e: lengthDec(51, 89), f: lengthDec(31, 49) }, hilfslinien: { e: true, f: true } };
				},
				'gleichschenkliges-trapez': () => {
					for (let attempt = 0; attempt < 500; attempt++) {
						const a = lengthDec(61, 89), c = lengthDec(25, Math.floor(a * 10) - 20);
						if (chance(0.5)) {            // a, c, α
							const alpha = randInt(55, 80), b = (a - c) / (2 * Math.cos(alpha * RAD));
							if (b >= 2 && b <= 5 && b * Math.sin(alpha * RAD) <= 4.5) {
								return { name: 'das gleichschenklige Trapez', typ: 'gleichschenkliges-trapez', eingabe: { a, c, alpha } };
							}
						} else {                      // a, c, Höhe h
							const h = lengthDec(21, 44), b = Math.hypot((a - c) / 2, h);
							if (b >= 2 && b <= 5.5) {
								return { name: 'das gleichschenklige Trapez', typ: 'gleichschenkliges-trapez', eingabe: { a, c, h }, hilfslinien: { h: true } };
							}
						}
					}
					throw new Error('vierecke_zeichnen: kein passendes gleichschenkliges Trapez gefunden');
				}
			};
			const quad = builders[pick(Object.keys(builders))]();

			// Alle Maße vom Solver (Rundung 'exakt': Zeichnung und Beschriftung kommen aus den ungerundeten Werten)
			const ergebnis = Quad.berechneViereck(quad.typ, quad.eingabe, {
				einheit: { laenge: 'cm' },
				rundung: 'exakt'
			});
			const m = ergebnis.masse;
			const zeichenhoehe = Math.max(m.d * Math.sin(m.alpha * RAD), m.b * Math.sin(m.beta * RAD));

			const givenStr = Object.entries(quad.eingabe).map(([key, value]) => (
				ANGLE_KEYS.includes(key) ? `\\${key} = ${value}^\\circ` : `${TEX_NAME[key] ?? key} = ${cm(value).replace(',', '{,}')}\\,\\text{cm}`
			)).join('; \\; \\; ');
			textDisplay = `Skizziere eine Planfigur, zeichne und beschrifte ${quad.name} und miss alle Größen: \\( \\; ${givenStr} \\)`;
			textPrint = `${textDisplay}${space((zeichenhoehe + 1).toFixed(1))}`;

			const hilfslinien = { h: false, ha: false, hb: false, e: false, f: false, ...quad.hilfslinien };
			const spiegeln = { h: quad.typ === 'gleichschenkliges-trapez', ha: false, hb: false, e: false, f: false };
			const skizze = zeichneFigurAlsSvg('MTGQuadrilateralRenderer', ergebnis, {
				stellen: 1,
				zeige: { werte: false },
				gleicheLaengen: true,
				hilfslinien,
				spiegeln,
				ansicht: { breite: 480, hoehe: 320, rand: 30 },
				seitenbeschriftung: 'waagerecht',
				hervorhebung: 'keine',
				farben: { text: '#000000', linie: '#000000', flaeche: 'none', hilfslinie: '#000000' },
				winkelbeschriftung: {
					alpha: { position: 0.5, abstand: 0 },
					beta:  { position: 0.5, abstand: 0 },
					gamma: { position: 0.5, abstand: 0 },
					delta: { position: 0.5, abstand: 0 },
				},
				hervorhebungen: { figur: { flaeche: 'none' } },
				stil: { schriftgroesse: 18, schriftgewicht: 500, winkelradius: 45 }
			}, '300px');
			const planfigur = zeichneFigurAlsSvg('MTGQuadrilateralRenderer', ergebnis, {
				stellen: 1,
				zeige: { seiten: true, winkel: true, ecken: true, werte: false, berechneteWerte: false, bezeichnungen: true },
				gleicheLaengen: true,
				hilfslinien,
				spiegeln,
				ansicht: { breite: 240, hoehe: 180, rand: 42 },
				seitenbeschriftung: 'waagerecht',
				hervorhebung: 'rolle',
				farben: { gegeben: '#b42318', berechnet: '#000000', text: '#000000', linie: '#000000', flaeche: 'none', hilfslinie: '#000000' },
				winkelbeschriftung: {
					alpha: { position: 0.5, abstand: 0 },
					beta: { position: 0.5, abstand: 0 },
					gamma: { position: 0.5, abstand: 0 },
					delta: { position: 0.5, abstand: 0 }
				},
				hervorhebungen: { figur: { flaeche: 'none' } },
				stil: { schriftgroesse: 18, schriftgewicht: 500, winkelradius: 33 }
			}, '160px');
			const viereckloesung = `<div class="kongruenz-loesung" style="display:flex;align-items:center;gap:8px;width:468px;max-width:100%;margin:0.4em 0;">` +
				`<div style="flex:0 0 160px;width:160px;">${planfigur}</div>` +
				`<div style="flex:1 1 auto;min-width:0;">${skizze}</div></div>`;
			const istGegeben = (key) => Object.prototype.hasOwnProperty.call(quad.eingabe, key);
			const formatVierecksseite = (key, bezeichnung) => istGegeben(key)
				? `${bezeichnung} &= ${cm(m[key]).replace(',', '{,}')}\\,\\text{cm}`
				: `\\boldsymbol{${bezeichnung}} &= \\boldsymbol{${cm(m[key]).replace(',', '{,}')}\\,\\mathrm{cm}}`;
			const formatViereckswinkel = (key, bezeichnung) => istGegeben(key)
				? `${bezeichnung} &= ${comma(Number(m[key].toFixed(1)))}^\\circ`
				: `\\boldsymbol{${bezeichnung}} &= \\boldsymbol{${comma(Number(m[key].toFixed(1)))}^\\circ}`;
			s = `${viereckloesung}alle Maße:<br>\\[ \\begin{aligned}
				${formatVierecksseite('a', 'a')}; &\\quad ${formatVierecksseite('b', 'b')}; &\\quad ${formatVierecksseite('c', 'c')}; &\\quad ${formatVierecksseite('d', 'd')} \\\\
				${formatViereckswinkel('alpha', '\\alpha')}; &\\quad ${formatViereckswinkel('beta', '\\beta')}; &\\quad ${formatViereckswinkel('gamma', '\\gamma')}; &\\quad ${formatViereckswinkel('delta', '\\delta')}
			\\end{aligned} \\]`;
			break;
		}
		case 'schraegbild': {
			// 0: Quader, 1: Pyramide, 2: Zylinder, 3: Kegel, 4: Würfel
			const type = randInt(0, 4);
			const half = (x) => comma(x / 2);
			let figure = '', drawingHint = '';

			if (type === 0) {
				// --- QUADER ---
				const a = randInt(2, 5), b = randInt(2, 4), c = randInt(2, 6);
				textDisplay = `Zeichne das Schrägbild eines Quaders mit<br> a = ${a} cm, b = ${b} cm, c = ${c} cm.`;
				textPrint = `Zeichne das Schrägbild eines Quaders mit a = ${a} cm, b = ${b} cm, c = ${c} cm. ${space(a + 1)}`;
				figure = zeichneSchraegbild('quader', { a, b, c });
				drawingHint = `Vorderfläche als Rechteck ${a} cm × ${c} cm zeichnen. Die Tiefe b = ${b} cm wird halbiert (${half(b)} cm) und unter 45° nach hinten gezeichnet.`;

			} else if (type === 1) {
				// --- PYRAMIDE (rechteckige Grundfläche) ---
				const a = randInt(2, 5), b = randInt(2, 6), h = randInt(3, 6);
				textDisplay = `Zeichne das Schrägbild einer Pyramide mit<br> a = ${a} cm, b = ${b} cm, h = ${h} cm.`;
				textPrint = `Zeichne das Schrägbild einer Pyramide mit a = ${a} cm, b = ${b} cm, h = ${h} cm. ${space(b / 2 + h + 1)}`;
				figure = zeichneSchraegbild('pyramide', { a, b, h });
				drawingHint = `Grundfläche als Parallelogramm: Vorderkante a = ${a} cm, Tiefe b = ${b} cm halbiert (${half(b)} cm) unter 45°. Die Spitze liegt ${h} cm senkrecht über dem Schnittpunkt der Diagonalen.`;

			} else if (type === 2) {
				// --- ZYLINDER ---
				const r = randInt(1, 2), h = randInt(3, 5);
				textDisplay = `Zeichne das Schrägbild eines Zylinders mit<br> r = ${r} cm, h = ${h} cm.`;
				textPrint = `Zeichne das Schrägbild eines Zylinders mit r = ${r} cm, h = ${h} cm. ${space(r + 1)}`;
				figure = zeichneSchraegbild('zylinder', { r, h });
				drawingHint = `Grundkreis als Ellipse: Breite 2r = ${2 * r} cm, Höhe halbiert (${comma(r)} cm). Deckkreis ${h} cm darüber, Seitenlinien senkrecht.`;

			} else if (type === 3) {
				// --- KREISKEGEL ---
				const r = randInt(1, 3), h = randInt(2, 4);
				textDisplay = `Zeichne das Schrägbild eines Kegels mit<br> r = ${r} cm, h = ${h} cm.`;
				textPrint = `Zeichne das Schrägbild eines Kegels mit r = ${r} cm, h = ${h} cm. ${space(r + h)}`;
				figure = zeichneSchraegbild('kegel', { r, h });
				drawingHint = `Grundkreis als Ellipse: Breite 2r = ${2 * r} cm, Höhe halbiert (${comma(r)} cm). Die Spitze liegt ${h} cm senkrecht über dem Mittelpunkt; die Mantellinien berühren die Ellipse.`;

			} else {
				// --- WÜRFEL ---
				const a = randInt(2, 5);
				textDisplay = `Zeichne das Schrägbild eines Würfels mit<br> a = ${a} cm.`;
				textPrint = `Zeichne das Schrägbild eines Würfels mit a = ${a} cm. ${space(a + 1)}`;
				figure = zeichneSchraegbild('wuerfel', { a });
				drawingHint = `Vorderfläche als Quadrat ${a} cm × ${a} cm. Die Tiefenkanten werden halbiert (${half(a)} cm) und unter 45° nach hinten gezeichnet.`;
			}

			if (figure) {
				s = `${figure}<div class="figur-hinweis" style="font-size:0.85em;">Kavalierperspektive (45°, Tiefe halbiert); verdeckte Kanten gestrichelt.<br>${drawingHint}</div>`;
			} else {
				// Fallback ohne Renderer: wie bisher (Quader mit festem Bild, sonst Platz zum Zeichnen)
				s = type === 0
					? `<img src="../img/schraegbild_quader.png" alt="Quader" style="max-width:40%; height:auto;">`
					: `${space(5)}`;
			}
			break;
		}
	case 'anteile': {
		let einheit = pick(EINHEITEN_ALLTAG);
		let rd = Math.random();

		// 1. Definition "schöner" Brüche (Zähler z, Nenner n)
		const fractions = [
			{ z: 2, n: 3 }, { z: 3, n: 4 }, { z: 2, n: 5 }, { z: 3, n: 5 }, { z: 4, n: 5 },
			{ z: 5, n: 6 }, { z: 3, n: 8 }, { z: 3, n: 10 }, { z: 7, n: 10 }, { z: 9, n: 10 }
		];

		// Wähle einen zufälligen Bruch aus dem Pool
		let frac = pick(fractions);
		let z = frac.z;
		let n = frac.n;

		// Multiplikator-Bereiche je Modus und Typ
		let mult1, mult2, mult3;
		if (isQuizMode) {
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
			// Damit es glatt aufgeht, muss das Ganze ein Vielfaches des Nenners sein.
			let G = n * mult1 * scale; // Das Ganze (Grundwert)
			let W = (G / n) * z;            // Der Anteil (Prozentwert)
			const fracCmd = isQuizMode ? '\\dfrac' : '\\frac';
			textDisplay = `\\( ${fracCmd}{${z}}{${n}} \\) von ${comma(G)} ${einheit} sind ${blank(3)}`;
			s = `\\( ${fracCmd}{${z}}{${n}} \\) von ${comma(G)}  ${einheit} sind <b>${comma(W)} ${einheit}</b><br>
			\\((${comma(G)} : ${n} \\cdot ${z} = ${comma(W)})\\)`;
			if (isQuizMode) {
				answer = { kind: 'number', value: W, unit: einheit };
			}

		} else if (rd > 0.25) {
			// TYP 2: Ganzes berechnen (Bruch sind Anteil von...)
			// Damit es glatt aufgeht, muss der Anteil ein Vielfaches des Zählers sein.
			let W = z * mult2 * scale; // Der Anteil
			let G = (W / z) * n;            // Das Ganze
			if (Math.random() < 0.5) {textDisplay = `\\( \\frac{${z}}{${n}} \\)  sind ${comma(W)} ${einheit} von ${blank(3)}`;} 
			else {textDisplay = `${comma(W)} ${einheit} sind \\( \\frac{${z}}{${n}} \\) von ${blank(3)}`;}
			s = `\\( \\frac{${z}}{${n}} \\) sind ${comma(W)} ${einheit} von <b>${comma(G)} ${einheit}</b><br>
			\\((${comma(W)} : ${z} \\cdot ${n} = ${comma(G)})\\)`;
			if (isQuizMode) {
				answer = { kind: 'number', value: G, unit: einheit };
			}

		} else {
			// TYP 3: Bruch berechnen (Anteil von Ganzem sind...)
			// Wir nehmen den generierten Bruch und erzeugen dazu passende glatte Werte.
			let W = z * mult3;
			let G = n * mult3;
			textDisplay = `${comma(W)} ${einheit} von ${comma(G)}  ${einheit} sind ${blank(3)} (als gekürzter Bruch)`;
			s = `${comma(W)}  ${einheit} von  ${comma(G)}  ${einheit} sind  \\(\\dfrac{${comma(W)}}{${comma(G)}} \\underset{${mult3}}{=} \\mathbf{\\dfrac{${z}}{${n}}}\\)`;
			if (isQuizMode) {
				answer = { kind: 'fraction', num: z, den: n, requireReduced: true };
			}
		}
		break;
	}
	case 'proportionalitaet': {
		const szenarien = [
			{ einheit1: 'kg Äpfel', einheit2: '€', objekt: 'Äpfel', type: 'food' },
			{ einheit1: 'Brötchen', einheit2: '€', objekt: 'Brötchen', type: 'food' },
			{ einheit1: 'Liter Saft', einheit2: '€', objekt: 'Saft', type: 'food' },
			{ einheit1: 'Stunden', einheit2: '€', objekt: 'ein Azubi', type: 'job' },
			{ einheit1: 'Minuten', einheit2: 'Seiten', objekt: 'ein Drucker', type: 'print' }
		];
		const sz = pick(szenarien);
		const de = num => {
			const rounded = Number(num.toFixed(2));
			if (Number.isInteger(rounded)) return formatUtils.formatNumber(rounded, { maxDecimals: 0 });
			return formatUtils.formatNumber(rounded, { decimals: 2, separator: ',' });
		};

		const menge1 = randInt(3, 6);
		let menge2;
		do {
			menge2 = menge1 + randInt(1, 6);
		} while (menge2 % menge1 === 0);

		let einzelwert;
		if (sz.type === 'print') {
			einzelwert = isQuizMode ? randInt(5, 15) : randInt(5, 20);
		} else if (sz.type === 'job') {
			einzelwert = isQuizMode
				? randInt(5, 9)
				: randInt(5, 9) + (Math.random() < 0.5 ? 0.5 : 0);
		} else {
			einzelwert = isQuizMode
				? randInt(1, 6) * 0.5
				: randInt(1, 7) * 0.2;
		}

		const wert1 = Number((menge1 * einzelwert).toFixed(2));
		const wert2 = Number((menge2 * einzelwert).toFixed(2));
		const reverseQuestion = Math.random() < 0.3;
		const einheitSingular = sz.einheit1 === 'Brötchen'
			? 'Brötchen'
			: sz.einheit1.replace('en', 'e');
		let s1, sFrage;

		if (!reverseQuestion) {
			if (sz.type === 'job') {
				s1 = `${de(wert1)} ${sz.einheit2} verdient ${sz.objekt} in ${menge1} ${sz.einheit1}`;
				sFrage = `Wie viel verdient er in ${menge2} ${sz.einheit1}?`;
			} else if (sz.type === 'print') {
				s1 = `${de(wert1)} ${sz.einheit2} schafft ${sz.objekt} in ${menge1} ${sz.einheit1}`;
				sFrage = `Wie viele ${sz.einheit2} schafft er in ${menge2} ${sz.einheit1}?`;
			} else {
				s1 = `${menge1} ${sz.einheit1} kosten ${de(wert1)} ${sz.einheit2}`;
				sFrage = `Wie viel kosten ${menge2} ${sz.einheit1}?`;
			}
		} else if (sz.type === 'job') {
			s1 = `${de(wert1)} ${sz.einheit2} verdient ${sz.objekt} in ${menge1} ${sz.einheit1}`;
			sFrage = `Wie viele ${sz.einheit1} muss er für ${de(wert2)} ${sz.einheit2} arbeiten?`;
		} else if (sz.type === 'print') {
			s1 = `${de(wert1)} ${sz.einheit2} schafft ${sz.objekt} in ${menge1} ${sz.einheit1}`;
			sFrage = `Wie viele ${sz.einheit1} braucht er für ${de(wert2)} ${sz.einheit2}?`;
		} else {
			s1 = `${menge1} ${sz.einheit1} kosten ${de(wert1)} ${sz.einheit2}`;
			sFrage = `Wie viele ${sz.einheit1} bekommt man für ${de(wert2)} ${sz.einheit2}?`;
		}

		textDisplay = `${s1}.<br> ${sFrage}`;
		if (reverseQuestion) {
			s = htmlUtils.buildSolutionTable([
			[`${menge1} ${sz.einheit1}`, `${de(wert1)} ${sz.einheit2}`],
			[`1 ${einheitSingular}`, `${de(einzelwert)} ${sz.einheit2}`],
			[`<b>${menge2} ${sz.einheit1}</b>`, `${de(wert2)} ${sz.einheit2}`]
			]);
		} else { 
			s = htmlUtils.buildSolutionTable([
			[`${menge1} ${sz.einheit1}`, `${de(wert1)} ${sz.einheit2}`],
			[`1 ${einheitSingular}`, `${de(einzelwert)} ${sz.einheit2}`],
			[`${menge2} ${sz.einheit1}`, `<b>${de(wert2)} ${sz.einheit2}</b>`]
			]);
		}	
		if (isQuizMode) {
			answer = { kind: 'number', value: reverseQuestion ? menge2 : wert2 };
		}
		break;
	}
	case 'vorrang': {
		// Klasse 5 und 6: nur positive Zahlen, nur positive Zwischenergebnisse und positives Endergebnis
		const positiveOnly = grade <= 6;
		const numberMin = 2;
		const numberMax = 13;

		const f = fmt;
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
						taskStr = `${f(n[0])} - ${f(n[1])} \\cdot ${f(n[2])}`;
						step1 = `${f(n[0])} - ${f(n[1] * n[2])}`;
						res = n[0] - (n[1] * n[2]);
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
						taskStr = `${f(n[1])}^2 - ${f(n[0])} \\cdot ${f(n[2])}`;
						step1 = `${f(square)} - ${f(prod)}`;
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
						taskStr = `${f(n[0])} \\cdot (${f(n[1])}^2 - ${f(n[2])})`;
						step1 = `${f(n[0])} \\cdot ${f(inner)}`;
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
						taskStr = `${f(n[0])} \\cdot ${f(n[1])} - ${f(n[2])} \\cdot ${f(n[3])}`;
						step1 = `${f(n[0] * n[1])} - ${f(n[2] * n[3])}`;
						res = (n[0] * n[1]) - (n[2] * n[3]);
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
						taskStr = `${f(n[1])} \\cdot (${f(n[0])} + ${f(n[2])}) - ${f(n[3])}`;
						step1 = `${f(prod)} - ${f(n[3])}`;
						res = r;
					}
					break;
			}

			valid = ok;
		}

		textDisplay = `\\( ${taskStr} = \\)`;
		s = `\\[ ${taskStr} = ${step1} = ${res} \\]`;
		if (isQuizMode) {
			answer = numericAnswer(res);
		}
	break;
	}

	// case 'einheiten_umrechnen': (entfernt – ersetzt durch den Typ 'einheiten'; Label bleibt hier für die Typ-Validierung)


	case 'terme_berechnen': {
		// Term mit einer Variablen (Vorrangregeln) – jetzt in beiden Modi; nur das Quiz liefert eine Antwort.
		const n = randDistinct(2, 13, 4).sort((x, y) => x - y);
		const xValue = randIntWhere(-5, 5, (v) => v !== 0);
		const xSubstitution = fmt(xValue);                      // negative Zahl in Klammern
		const f = fmt;
		const coefficientTerm = (number) => grade >= 8 ? `${number}x` : `${number} \\cdot x`;
		let termStr, substitutedTermStr, step1, result;

		switch (randInt(0, 4)) {
			case 0:
				termStr = `${n[0]} - ${coefficientTerm(n[2])}`;
				substitutedTermStr = `${n[0]} - ${xSubstitution} \\cdot ${n[2]}`;
				step1 = `${n[0]} - ${f(xValue * n[2])}`;
				result = n[0] - xValue * n[2];
				break;
			case 1:
				termStr = `x^2 - ${n[0]} \\cdot ${n[2]}`;
				substitutedTermStr = `${xSubstitution}^2 - ${n[0]} \\cdot ${n[2]}`;
				step1 = `${xValue * xValue} - ${n[0] * n[2]}`;
				result = xValue * xValue - n[0] * n[2];
				break;
			case 2:
				termStr = `${n[0]} \\cdot (x^2 - ${n[2]})`;
				substitutedTermStr = `${n[0]} \\cdot (${xSubstitution}^2 - ${n[2]})`;
				step1 = `${n[0]} \\cdot ${f(xValue * xValue - n[2])}`;
				result = n[0] * (xValue * xValue - n[2]);
				break;
			case 3:
				termStr = `${coefficientTerm(n[1])} - ${n[2]} \\cdot ${n[3]}`;
				substitutedTermStr = `${xSubstitution} \\cdot ${n[1]} - ${n[2]} \\cdot ${n[3]}`;
				step1 = `${xValue * n[1]} - ${n[2] * n[3]}`;
				result = xValue * n[1] - n[2] * n[3];
				break;
			default:
				termStr = `${n[1]} \\cdot (${n[0]} + x) - ${n[2]}`;
				substitutedTermStr = `${n[1]} \\cdot (${n[0]} + ${xSubstitution}) - ${n[2]}`;
				step1 = `${n[1]} \\cdot ${f(n[0] + xValue)} - ${n[2]}`;
				result = (n[0] + xValue) * n[1] - n[2];
				break;
		}

		textDisplay = `Berechne \\( ${termStr} \\; \\) mit \\( \\; x = ${xValue}\\).`;
		s = `\\[ ${substitutedTermStr} = ${step1} = ${result} \\]`;
		if (isQuizMode) answer = numericAnswer(result);
		break;
	}
		default:
			console.warn(`MTG: Unbekannter Aufgabentyp "${type}" – keine Aufgabe generiert.`);
	}
	
	if (!textPrint) {
		textPrint = textDisplay;
	}
	if (!textDisplay) {
		textDisplay = textPrint;
	}

	const taskResult = { textDisplay, textPrint, solution: s };
	if (isQuizMode) taskResult.answer = answer;
	if (taskHelp) taskResult.help = taskHelp;
	return taskResult;
};

if (typeof window !== 'undefined' && window.MTGTaskTypes?.validateCases) {
	const taskCases = new Set(
		[...createTask.toString().matchAll(/\bcase\s+(['"])([^'"]+)\1\s*:/g)]
			.map(match => match[2])
	);
	window.MTGTaskTypes.validateCases(taskCases);
}