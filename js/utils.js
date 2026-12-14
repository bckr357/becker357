// ============================================================
// ZENTRALE UTILITY-FUNKTIONEN & FORMATIERUNG
// ============================================================
// Aufbau:
//   1. Konstanten
//   2. Zufallszahlen-Generatoren
//   3. mathUtils      (Mathematik)
//   4. formatUtils    (Zahlenformatierung)
//   5. htmlUtils      (HTML-Bausteine), answerUtils (Antwort-Objekte für den Quiz-Modus)
//   6. writtenCalc    (schriftliche Rechenverfahren als Lösungstabelle)
//   7. svgUtils       (Zahlenstrahl)
//   8. Import-Sicherheit, Parsing, Shuffle
//   9. Veraltete Aliase (Abwärtskompatibilität)
//  10. Exporte
// ============================================================

// ============================================================
// 1. KONSTANTEN
// ============================================================

const EINHEIT_DEFAULT = { laenge: 'cm', flaeche: 'cm²', volumen: 'cm³' };

// Geschütztes Leerzeichen: verhindert Zeilenumbruch zwischen Zahl und Einheit.
const NBSP = '\u00A0';

// Minuszeichen der Ausgabe. Für typografisches Minus auf '\u2212' setzen.
const MINUS_SIGN = '-';

// Einheiten für Textaufgaben (Prozent, Anteile, ...): ein gemeinsamer Pool statt drei Kopien.
const EINHEITEN_ALLTAG = ['€', 'm', 'kg', 't', 'g', 'm²', 'm³', 'ha', 's', 'h', 'l', 'cm', 'mm', 'km', 'dm'];

// Veraltete Funktionsnamen: einmalige Warnung in der Konsole (false = still).
const DEPRECATION_WARNINGS = true;


// ============================================================
// 2. ZUFALLSZAHLEN-GENERATOREN
// ============================================================

/** Ganzzahl in [min, max] (beide inklusive). Wirft RangeError bei leerem Bereich. */
const randInt = (min, max) => {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    if (!(lo <= hi)) throw new RangeError(`randInt: leerer Bereich [${min}, ${max}]`);
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
};

/**
 * Ganzzahl in [min, max], die `pred` erfüllt.
 * Terminiert immer; wirft RangeError, wenn keine Zahl passt.
 */
const randIntWhere = (min, max, pred = () => true) => {
    const pool = [];
    for (let i = Math.ceil(min); i <= Math.floor(max); i++) {
        if (pred(i)) pool.push(i);
    }
    if (!pool.length) {
        throw new RangeError(`randIntWhere: keine gültige Zahl in [${min}, ${max}]`);
    }
    return pool[Math.floor(Math.random() * pool.length)];
};

/** Ganzzahl in [min, max] mit |n| ≥ 2 (schließt -1, 0, 1 aus). */
const rnd = (min, max) => randIntWhere(min, max, n => Math.abs(n) > 1);

/** Dezimalzahl in [min, max] mit genau `places` Nachkommastellen, deren letzte Stelle nicht 0 ist (z. B. 2,3 – nie 2,0). */
const trueDec = (min, max, places = 1) => {
    if (!Number.isInteger(places) || places < 0 || places > 10) {
        throw new RangeError('trueDec: places muss eine ganze Zahl von 0 bis 10 sein');
    }
    const scale = 10 ** places;
    const pred = places === 0 ? () => true : n => n % 10 !== 0;
    return randIntWhere(Math.round(min * scale), Math.round(max * scale), pred) / scale;
};


/** Zufälliges Element eines Arrays (wirft RangeError bei leerem Array). */
const pick = (items) => {
    if (!items.length) throw new RangeError('pick: leeres Array');
    return items[Math.floor(Math.random() * items.length)];
};

/** true mit Wahrscheinlichkeit p (0..1). */
const chance = (p) => Math.random() < p;

/** `count` verschiedene Ganzzahlen aus [min, max] in zufälliger Reihenfolge (weniger, wenn der Bereich zu klein ist). */
const randDistinct = (min, max, count) => {
    const lo = Math.ceil(min), hi = Math.floor(max);
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || !Number.isFinite(count) || hi < lo) return [];
    const range = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    return fisherYatesShuffle(range).slice(0, Math.max(0, count));
};


// ============================================================
// 3. MATHEMATISCHE FUNKTIONEN
// ============================================================

const mathUtils = {
    /** Größter gemeinsamer Teiler (immer ≥ 0). */
    getGcd: (a, b) => {
        a = Math.abs(a);
        b = Math.abs(b);
        while (b) [a, b] = [b, a % b];
        return a;
    },

    /** Primfaktorzerlegung, aufsteigend. Für Nicht-Ganzzahlen und Zahlen < 2: []. */
    getPrimeFactors: (num) => {
        if (!Number.isInteger(num) || num < 2) return [];
        const primes = [];
        let n = num;
        for (let d = 2; d * d <= n; d += (d === 2 ? 1 : 2)) {
            while (n % d === 0) {
                primes.push(d);
                n /= d;
            }
        }
        if (n > 1) primes.push(n);
        return primes;
    },

    /** Kleinstes gemeinsames Vielfaches (≥ 0). */
    getLcm: (a, b) => (a === 0 || b === 0) ? 0 : Math.abs(a * b) / mathUtils.getGcd(a, b),

    /** Bruch vollständig kürzen. Nenner 0 → {num: 0, den: 1}. Das Vorzeichen bleibt im Zähler. */
    reduceFraction: (num, den) => {
        if (den === 0) return { num: 0, den: 1 };
        const g = mathUtils.getGcd(num, den) || 1;
        const sign = den < 0 ? -1 : 1;
        return { num: sign * num / g, den: sign * den / g };
    },

    isPrime: (num) => {
        if (!Number.isInteger(num) || num < 2) return false;
        if (num % 2 === 0) return num === 2;
        for (let i = 3; i * i <= num; i += 2) {
            if (num % i === 0) return false;
        }
        return true;
    },

    /**
     * Zufälliger Bruch mit gcd(zähler, nenner) = 1.
     * Wirft RangeError, wenn die Konfiguration keinen gültigen Bruch zulässt.
     * Optionen: minNum/maxNum, minDen/maxDen, forbiddenDen (Zahl oder Array), denominators (Array).
     * @returns {Array} [zähler, nenner]
     */
    generateCoprimeFraction: ({
        minNum = 1, maxNum = 12,
        minDen = 2, maxDen = 12,
        forbiddenDen = [],
        denominators = null          // optional: nur diese Nenner zulassen (statt minDen..maxDen)
    } = {}) => {
        const forbidden = [].concat(forbiddenDen ?? []);
        const dens = denominators ?? Array.from({ length: Math.max(0, maxDen - minDen + 1) }, (_, i) => minDen + i);
        const pairs = [];
        for (let z = minNum; z <= maxNum; z++) {
            for (const n of dens) {
                if (!forbidden.includes(n) && mathUtils.getGcd(z, n) === 1) {
                    pairs.push([z, n]);
                }
            }
        }
        if (!pairs.length) {
            throw new RangeError('generateCoprimeFraction: keine gültige Kombination');
        }
        return pairs[randInt(0, pairs.length - 1)];
    }
};


// ============================================================
// 4. ZENTRALE FORMATIERUNGS-FUNKTIONEN
// ============================================================

// ------------------------------------------------------------------
// Kernfunktion: Zahl → formatierter String
// ------------------------------------------------------------------
// Optionen:
//   decimals     exakt n Nachkommastellen (inkl. Trailing-Nullen: 3,50)
//   maxDecimals  bis zu n Nachkommastellen, Nullen am Ende entfallen (3,5);
//                gilt, wenn `decimals` fehlt. Default: 2
//   separator    Dezimaltrennzeichen ',' oder '.'
//   sign         'auto' (nur Minus bei negativen Werten) | '+' (Plus bei positiven Werten)
//   parentheses  negative Werte in Klammern setzen: (-5)
//   absolute     Betrag formatieren (Vorzeichen ignorieren)
//   noZero       leeren String zurückgeben, wenn der gerundete Wert 0 ist
//   unit         Einheit anhängen (z. B. 'cm', '°', '€'), getrennt durch NBSP
//
// Nicht-endliche Werte (NaN, ±Infinity, Nicht-Zahlen) werden unverändert
// als String zurückgegeben. Gerundet wird mit toFixed (Gleitkomma-Grenzfälle
// wie 1,005 → 1,00 sind damit möglich).
// ------------------------------------------------------------------
const formatNumber = (value, {
    decimals,
    maxDecimals = 2,
    separator = ',',
    sign = 'auto',
    parentheses = false,
    absolute = false,
    noZero = false,
    unit = ''
} = {}) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return String(value);

    const digits = decimals ?? maxDecimals;
    // Erst runden, dann Vorzeichen bestimmen: -0.001 wird so zu 0, nicht zu "-0".
    const rounded = Number((absolute ? Math.abs(value) : value).toFixed(digits));
    if (noZero && rounded === 0) return '';

    const fixed = Math.abs(rounded).toFixed(digits);
    let body = decimals !== undefined ? fixed : String(Number(fixed));
    if (separator === ',') body = body.replace('.', ',');

    const negative = rounded < 0;
    let out = body;
    if (negative) out = MINUS_SIGN + body;
    else if (sign === '+' && rounded > 0) out = '+' + body;

    if (negative && parentheses) out = `(${out})`;
    return unit ? `${out}${NBSP}${unit}` : out;
};

const formatUtils = {
    formatNumber,

    // Wie formatNumber, aber Rückgabe { text, raw } für Solver-Schritte
    formatValue: (value, unit = '', options = {}) => {
        const text = formatNumber(value, { ...options, unit });
        return { text, raw: typeof value === 'number' ? value : 0 };
    },

    // Fabrik: wiederverwendbarer Formatierer-Kontext (einmalig pro Solver-Aufruf)
    //   stellen  Standard-Nachkommastellen; jede fmt*-Funktion akzeptiert ein
    //            optionales zweites Argument `s`, das `stellen` überschreibt
    //   fix      true: exakt `stellen` Stellen (3,50); false: bis zu `stellen` (3,5)
    createFormatter: ({ einheit, stellen = 2, separator = ',', fix = false } = {}) => {
        const e = { ...EINHEIT_DEFAULT, ...einheit };
        const num = (x, unit = '', s = stellen) =>
            formatNumber(x, { [fix ? 'decimals' : 'maxDecimals']: s, separator, unit });

        return {
            einheit: e,
            stellen,
            separator,
            FL: e.flaeche,
            LE: e.laenge,
            VO: e.volumen,
            fmtZahl:    (x, s) => num(x, '', s),
            fmtWert:    (x, u = '', s) => ({ text: num(x, u, s), raw: typeof x === 'number' ? x : 0 }),
            fmtLaenge:  (x, s) => num(x, e.laenge, s),
            fmtFlaeche: (x, s) => num(x, e.flaeche, s),
            fmtVolumen: (x, s) => num(x, e.volumen, s),
            fmtWinkel:  (x, s) => num(x, '°', s),
        };
    },

    // Vorzeichen / Klammern für Terme.
    // Rundet nicht auf 2 Stellen: Standard ist bis zu 10 Nachkommastellen.
    // Weitere Optionen (decimals, maxDecimals, separator, unit) werden durchgereicht.
    formatSigned: (value, { prefix = false, maxDecimals = 10, ...rest } = {}) =>
        formatNumber(value, { ...rest, maxDecimals, sign: prefix ? '+' : 'auto' }),

    // Negative Werte (Zahl oder String) in Klammern setzen: -5 → "(-5)". Rückgabe: String.
    wrapNegative: (value) => {
        if (typeof value === 'number') {
            return formatNumber(value, { maxDecimals: 10, parentheses: true });
        }
        const s = String(value).trim();
        if (s.startsWith('(') && s.endsWith(')')) return String(value);
        return (s.startsWith('-') || s.startsWith('\u2212')) ? `(${s})` : String(value);
    },

    // Prozentwert mit fester Nachkommastellenzahl: 5 → "5,00 %"
    formatPercent: (val, decimals = 2) =>
        formatNumber(val, { decimals, unit: '%' }),
};


// ============================================================
// 5. HTML-BAUSTEINE UND ANTWORT-OBJEKTE
// ============================================================

const htmlUtils = {
    // Lückenlinie für MathJax: \\( ___ \\), `cm` = Breite in cm.
    blank: (cm = 3) => `\\(\\underline{\\hspace{${cm}cm}}\\)`,

    // Leerer Platz zum Rechnen (Druck): `cm` = Höhe in cm.
    space: (cm = 1) => `<div style="margin-bottom: ${cm}cm;"></div>`,

    // Karo-Kästchen für Arbeitsblätter (Stil über CSS-Klasse .karo-placeholder).
    karo: (rows = 4, cols = 10, cellSizeCm = 0.5) => {
        const row = '<tr>' + '<td></td>'.repeat(cols) + '</tr>';
        return `<table class="karo-placeholder" style="--karo-rows:${rows}; --karo-cols:${cols}; --karo-size:${cellSizeCm}cm;">`
            + `<tbody>${row.repeat(rows)}</tbody></table>`;
    },

    // Kompakte 2-Spalten-Lösungstabelle (vertikale Trennlinie, oberer Rand per CSS-Klasse).
    // ACHTUNG: `label` und `value` werden NICHT escaped und müssen vertrauenswürdiges HTML sein.
    buildSolutionTable: (rows, className = 'prop-solution-table', isEmpty = false) => `
        <table class="${className}">
            ${rows.map(([label, value]) => `
                <tr>
                    <td>${isEmpty ? '&nbsp;' : label}</td>
                    <td>${isEmpty ? '&nbsp;' : value}</td>
                </tr>
            `).join('')}
        </table>
    `
};


// Antwort-Objekte für den Quiz-Modus (werden von der Quiz-Auswertung gelesen).
const answerUtils = {
    number: (value, extra = {}) => ({ kind: 'number', value, ...extra }),
    fraction: (num, den, requireReduced = false) => ({ kind: 'fraction', num, den, requireReduced }),
    list: (values) => ({ kind: 'list', values: values.map(Number) }),
    expression: (expr, options = {}) => ({ kind: 'expression', expr: String(expr), ...options }),
    // beliebige der Werte gilt als richtig (z. B. ±√ oder zwei Zeigerwinkel)
    either: (...options) => ({ kind: 'either', options: options.flat() }),
    // Wahrscheinlichkeit: Dezimalzahl (0,25) oder Prozent (25) werden akzeptiert
    probability: (value) => ({
        kind: 'either',
        options: [...new Set([value, value * 100].map((v) => Number(v.toFixed(12))))]
    })
};

// ============================================================
// 6. SCHRIFTLICHE RECHENVERFAHREN (Lösungstabellen)
// ============================================================
// Liefert reine Tabellen (HTML, inline gestylt, daher ohne CSS-Datei und druckfähig – ohne erklärenden Text):
//   writtenCalc.addSub(v1, v2, isAdd)            Addition / Subtraktion (Ergänzungsverfahren)
//                                                Überträge (rot) stehen unter den Operanden, über dem Ergebnisstrich
//   writtenCalc.mul(v1, v2)                      Multiplikation (auch mit Dezimalzahlen), Komma wie in der Aufgabe
//   writtenCalc.div(dividend, divisor, allowDecimals)
//                                                Division durch eine natürliche Zahl, ohne Linien
// Gerechnet wird mit ganzen Zahlen (Dezimalzahlen werden verschoben): keine Gleitkomma-Rundungsfehler.
// Alle Linien haben die Textfarbe (currentColor); der Dezimaltrenner wird als normales Zeichen hinter der Einerziffer dargestellt.
// Farben (grau, rot, blau) liegen auf den Ziffern, nie auf den Zellen – so bleiben die Linien einfarbig.
const writtenCalc = (() => {
    const decimalsOf = (x) => {
        const t = (+x).toFixed(8).replace(/0+$/, '');
        const i = t.indexOf('.');
        return (i < 0 || i === t.length - 1) ? 0 : t.length - i - 1;
    };

    const newGrid = (rows, cols) =>
        Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ t: '' })));

    // Zelleninhalt: Farben und Auszeichnungen als <span> um die Ziffer (nicht auf der Zelle, wegen der Rahmenfarbe)
    const cellInner = (c) => {
        let inner = c.t === '' ? '&nbsp;' : String(c.t);
        if (c.commaAfter) {   // Komma direkt hinter der Ziffer (Einer), ohne die Spaltenbreite zu verändern
            inner = `<span style="position:relative;display:inline-block;">${inner}`
                + `<span style="position:absolute;left:100%;bottom:0;margin-left:-0.04em;">,</span></span>`;
        }
        if (c.small) inner = `<span style="font-size:0.7em;color:#c0392b;font-weight:bold;">${inner}</span>`;
        if (c.ghost) inner = `<span style="color:#999;">${inner}</span>`;
        if (c.blue) inner = `<span style="color:#1565c0;">${inner}</span>`;
        if (c.bold) inner = `<b>${inner}</b>`;
        return inner;
    };

    const cellStyle = (c) => {
        let st = 'min-width:1.05em;height:1.2em;padding:0 1px;line-height:1.2;vertical-align:middle;text-align:'
            + (c.left ? 'left' : 'center') + ';';
        if (c.line) st += 'border-bottom:1px solid currentColor;';
        if (c.comma) st += 'border-left:1px solid currentColor;';
        if (c.nowrap) st += 'white-space:nowrap;';
        return st;
    };

    const render = (grid) => {
        let h = '<table class="sw-table" style="border-collapse:collapse;margin:0.3em 0;font-variant-numeric:tabular-nums;">';
        for (const row of grid) {
            h += '<tr>';
            for (const c of row) h += `<td style="${cellStyle(c)}">${cellInner(c)}</td>`;
            h += '</tr>';
        }
        return h + '</table>';
    };

    // ---------- Addition / Subtraktion (Ergänzungsverfahren) ----------
    const addSub = (v1, v2, isAdd = true) => {
        const d1 = decimalsOf(v1), d2 = decimalsOf(v2), d = Math.max(d1, d2);
        const sc = 10 ** d;
        const A = Math.round(v1 * sc), B = Math.round(v2 * sc);
        if (!isAdd && B > A) throw new RangeError('writtenCalc.addSub: Minuend ist kleiner als Subtrahend');
        const R = isAdd ? A + B : A - B;
        const pad = (x) => String(x).padStart(d + 1, '0');
        const n = Math.max(pad(A).length, pad(B).length, pad(R).length);
        const a = pad(A).padStart(n, '0'), b = pad(B).padStart(n, '0');

        const res = new Array(n).fill(0), carry = new Array(n).fill(0);
        let c = 0;
        for (let i = n - 1; i >= 0; i--) {
            const x = +a[i], y = +b[i];
            if (isAdd) {
                const sum = x + y + c;
                res[i] = sum % 10; c = Math.floor(sum / 10);
            } else {
                const sub = y + c;
                if (x < sub) { res[i] = x + 10 - sub; c = 1; } else { res[i] = x - sub; c = 0; }
            }
            if (i > 0 && c > 0) carry[i - 1] = c;
        }

        // Zeilen: 0 erster Operand, 1 zweiter Operand, 2 Überträge (rot), 3 Ergebnis – Strich zwischen 2 und 3
        const grid = newGrid(4, n + 1);   // Spalte 0 = Rechenzeichen
        const fill = (row, x, ownDecimals) => {
            const t = pad(x);
            for (let k = 0; k < t.length; k++) {
                const cell = grid[row][1 + n - t.length + k];
                cell.t = t[k];
                if (t.length - 1 - k < d - ownDecimals) cell.ghost = true;   // aufgefüllte Endnull (grau)
            }
        };
        fill(0, A, d1);
        fill(1, B, d2);
        grid[1][0].t = isAdd ? '+' : '−';
        for (let i = 0; i < n; i++) if (carry[i] > 0) { grid[2][1 + i].t = carry[i]; grid[2][1 + i].small = true; }
        grid[2].forEach((cell) => { cell.line = true; });

        let lead = res.findIndex((x) => x !== 0);
        if (lead < 0) lead = n - 1;
        lead = Math.min(lead, n - (d + 1));
        for (let i = lead; i < n; i++) { grid[3][1 + i].t = res[i]; grid[3][1 + i].bold = true; }
        if (d > 0) {
            for (const r of [0, 1, 3]) grid[r][n - d].commaAfter = true;
        }
        return render(grid);
    };

    // ---------- Multiplikation ----------
    const mul = (v1, v2) => {
        const p1 = decimalsOf(v1), p2 = decimalsOf(v2), dec = p1 + p2;
        const A = Math.round(v1 * 10 ** p1), B = Math.round(v2 * 10 ** p2);
        const R = A * B;
        const aS = String(A), bS = String(B), m = bS.length;                       // Rechenziffern
        const aHead = aS.padStart(p1 + 1, '0'), bHead = bS.padStart(p2 + 1, '0');  // wie in der Aufgabe (mit führender 0)
        const rS = String(R).padStart(dec + 1, '0');
        const parts = [...bS].map((ch) => String(A * Number(ch)));
        const headLen = aHead.length + 1 + bHead.length;
        const W = Math.max(headLen, rS.length, ...parts.map((p, k) => p.length + (m - 1 - k)));

        // Zeilen: 0 Aufgabe (Strich darunter), Teilprodukte, Überträge (rot), Ergebnis – Strich zwischen Überträgen und Ergebnis
        const grid = newGrid(m > 1 ? m + 3 : 2, W);
        [...aHead].forEach((ch, k) => { grid[0][k].t = ch; });
        if (p1 > 0) grid[0][aHead.length - p1 - 1].commaAfter = true;
        grid[0][aHead.length].t = '·';
        [...bHead].forEach((ch, k) => { grid[0][aHead.length + 1 + k].t = ch; });
        if (p2 > 0) grid[0][aHead.length + 1 + bHead.length - p2 - 1].commaAfter = true;
        grid[0].forEach((cell) => { cell.line = true; });

        let resRow = 1;
        if (m > 1) {
            parts.forEach((p, k) => {
                const e = W - 1 - (m - 1 - k), st = e - p.length + 1;
                [...p].forEach((ch, j) => { grid[1 + k][st + j].t = ch; });
            });
            let c = 0;
            const carry = new Array(W).fill(0);
            for (let col = W - 1; col >= 0; col--) {
                let sum = c;
                parts.forEach((p, k) => {
                    const e = W - 1 - (m - 1 - k), st = e - p.length + 1;
                    if (col >= st && col <= e) sum += Number(p[col - st]);
                });
                c = Math.floor(sum / 10);
                if (col > 0 && c > 0) carry[col - 1] = c;
            }
            carry.forEach((v, col) => { if (v > 0) { grid[m + 1][col].t = v; grid[m + 1][col].small = true; } });
            grid[m + 1].forEach((cell) => { cell.line = true; });
            resRow = m + 2;
        }
        const st0 = W - rS.length;
        [...rS].forEach((ch, k) => { grid[resRow][st0 + k].t = ch; grid[resRow][st0 + k].bold = true; });
        if (dec > 0) grid[resRow][W - dec - 1].commaAfter = true;
        return render(grid);
    };

    // ---------- Division durch eine natürliche Zahl (ohne Linien) ----------
    const div = (dividend, divisor, allowDecimals = false) => {
        if (!Number.isInteger(divisor) || divisor < 1) throw new RangeError('writtenCalc.div: Divisor muss eine natürliche Zahl sein');
        dividend = Math.round(dividend * 1e6) / 1e6;
        const q = decimalsOf(dividend);
        const A = Math.round(dividend * 10 ** q);
        const aStr = String(A).padStart(q + 1, '0');
        const intLen = aStr.length - q;
        const D = [...aStr].map(Number);

        const stepList = [];
        let rem = 0, i = 0;
        while (i < D.length || (allowDecimals && rem !== 0 && i - D.length < 8)) {
            const cur = rem * 10 + (i < D.length ? D[i] : 0);
            const qd = Math.floor(cur / divisor);
            stepList.push({ i, cur, qd, prod: qd * divisor, rem: cur - qd * divisor });
            rem = cur - qd * divisor;
            i++;
        }
        const nDig = i;
        let s = stepList.findIndex((st) => st.cur >= divisor);
        if (s < 0) s = stepList.length - 1;

        let intQ = '', decQ = '';
        stepList.forEach((st, j) => {
            if (st.i < intLen) { if (j >= s) intQ += st.qd; } else decQ += st.qd;
        });
        if (intQ === '') intQ = '0';
        const hasComma = nDig > intLen;
        const hasRest = rem > 0 && !allowDecimals;
        const qStr = intQ + (hasComma ? ',' + decQ : '') + (hasRest ? ' Rest ' + rem : '');

        const body = stepList.slice(s);
        const grid = newGrid(1 + body.length * 2, nDig + 2);   // Spalte 0 = Minus, letzte Spalte = ": Divisor = Ergebnis"

        D.forEach((dg, k) => { grid[0][k + 1].t = dg; });
        for (let k = D.length; k < nDig; k++) { grid[0][k + 1].t = '0'; grid[0][k + 1].ghost = true; }
        const last = grid[0][nDig + 1];
        last.t = `&nbsp;: ${divisor} = ${qStr}`; last.left = true; last.bold = true; last.nowrap = true;

        const firstNonZero = Math.max(D.findIndex((x) => x !== 0), 0);
        body.forEach((st, jj) => {
            const r1 = 1 + jj * 2, r2 = r1 + 1;
            // Breite der Zahl, von der subtrahiert wird: Rest des Vorschritts (auch eine 0) plus heruntergeholte Ziffer
            const w = jj === 0 ? st.i - firstNonZero + 1 : String(body[jj - 1].rem).length + 1;
            const pS = String(st.prod);
            [...pS].forEach((ch, k) => { grid[r1][1 + st.i - pS.length + 1 + k].t = ch; });
            const minusColumn = st.i - w + 1;
            grid[r1][minusColumn].t = '−';
            for (let col = minusColumn; col <= 1 + st.i; col++) grid[r1][col].line = true;

            const hasNext = st.i + 1 < nDig;
            const remStr = String(st.rem);   // eine 0 bleibt stehen und steht dann vor der heruntergeholten Ziffer
            [...remStr].forEach((ch, k) => {
                const cell = grid[r2][1 + st.i - remStr.length + 1 + k];
                cell.t = ch; cell.bold = !hasNext;
            });
            if (hasNext) {
                const cell = grid[r2][1 + st.i + 1];
                cell.t = (st.i + 1 < D.length) ? D[st.i + 1] : '0';
                cell.blue = true;
                if (st.i + 1 >= D.length) cell.ghost = true;
            }
        });
        if (hasComma) grid.forEach((row) => { row[1 + intLen].comma = true; });
        return render(grid);
    };

    return { addSub, mul, div, decimalsOf };
})();

// ============================================================
// 7. SVG-BAUSTEINE
// ============================================================

const svgUtils = {
    renderNumberLine: ({
        tickCount,
        tickValues = null,
        tickValueMin = null,
        tickValueMax = null,
        labels = {},
        labelColors = {},
        labelWeights = {},
        zeroBased = false,
        ticksAtEdges = false,
        showIntermediateTicks = true,
        marker = null,
        markers = null,
        viewBoxWidth = 480,
        viewBoxHeight = 96,
        axisY = 52,
        renderWidthCm = 10,
        renderHeightCm = 2,
        scale = 1,
        widthCm
    } = {}) => {
        const margin = 10;
        const arrowSize = 10;
        const lineStart = margin;
        const lineEnd = viewBoxWidth - margin - arrowSize;
        const tickLineEnd = zeroBased ? lineEnd - 12 : lineEnd;
        const alignTicksAtEdges = zeroBased || ticksAtEdges;
        const tickStart = ticksAtEdges ? lineStart + 22 : lineStart;
        const tickEnd = ticksAtEdges ? tickLineEnd - 22 : tickLineEnd;
        const unitPx = (tickEnd - tickStart) / (alignTicksAtEdges ? tickCount - 1 : tickCount);
        const tickOffset = alignTicksAtEdges ? 0 : unitPx / 2;
        const getX = (position) => tickStart + tickOffset + position * unitPx;
        const valueMin = Number.isFinite(tickValueMin)
            ? Number(tickValueMin)
            : (Array.isArray(tickValues) && tickValues.length > 0 ? Math.min(...tickValues) : 0);
        const valueMax = Number.isFinite(tickValueMax)
            ? Number(tickValueMax)
            : (Array.isArray(tickValues) && tickValues.length > 0 ? Math.max(...tickValues) : valueMin);
        const getValueX = (value) => {
            const span = valueMax - valueMin;
            if (!Number.isFinite(span) || span === 0) return tickStart + (tickEnd - tickStart) / 2;
            const ratio = (Number(value) - valueMin) / span;
            return tickStart + ratio * (tickEnd - tickStart);
        };
        const renderWidth = `${(widthCm ?? (renderWidthCm * scale))}cm`;
        const renderHeight = `${renderHeightCm * scale}cm`;
        let content = `<svg class="number-line-svg" width="${renderWidth}" height="${renderHeight}" viewBox="0 0 ${viewBoxWidth} ${viewBoxHeight}" xmlns="http://www.w3.org/2000/svg" style="display:block; color:currentColor;">`;
        content += `<line x1="${lineStart}" y1="${axisY}" x2="${lineEnd}" y2="${axisY}" stroke="currentColor" stroke-width="2"/>`;
        content += `<polygon points="${viewBoxWidth - margin},${axisY} ${lineEnd},${axisY - 6} ${lineEnd},${axisY + 6}" fill="currentColor"/>`;

        const tickEntries = Array.isArray(tickValues)
            ? tickValues.map((value, i) => ({ i, value, x: getValueX(value) }))
            : Array.from({ length: tickCount }, (_, i) => ({ i, value: null, x: getX(i) }));
        for (const tickEntry of tickEntries) {
            const i = tickEntry.i;
            if (!showIntermediateTicks && i !== 0 && i !== tickCount - 1) continue;
            const x = tickEntry.x;
            content += `<line x1="${x}" y1="${axisY - 8}" x2="${x}" y2="${axisY + 8}" stroke="currentColor" stroke-width="1"/>`;
            const label = labels[i];
            if (label !== undefined) {
                const labelColor = labelColors[i] || 'currentColor';
                const labelWeight = labelWeights[i] || '400';
                content += `<text x="${x}" y="${axisY + 27}" text-anchor="middle" font-size="17" font-weight="${labelWeight}" fill="${labelColor}">${label}</text>`;
            }
        }

        for (const markerConfig of markers ?? (marker ? [marker] : [])) {
            const markerX = markerConfig.positionType === 'ratio'
                ? lineStart + markerConfig.position * (tickLineEnd - lineStart)
                : markerConfig.positionType === 'value'
                    ? getValueX(markerConfig.position)
                : getX(markerConfig.position);
            if (markerConfig.style === 'arrow') {
                content += `<line x1="${markerX}" y1="${axisY - 36}" x2="${markerX}" y2="${axisY - 14}" stroke="${markerConfig.color}" stroke-width="3"/>`;
                content += `<polygon points="${markerX - 6},${axisY - 17} ${markerX},${axisY - 9} ${markerX + 6},${axisY - 17}" fill="${markerConfig.color}"/>`;
            } else {
                content += `<line x1="${markerX}" y1="${axisY - 30}" x2="${markerX}" y2="${axisY - 10}" stroke="${markerConfig.color}" stroke-width="3"/>`;
                content += `<polygon points="${markerX - 6},${axisY - 13} ${markerX},${axisY - 5} ${markerX + 6},${axisY - 13}" fill="${markerConfig.color}"/>`;
                if (markerConfig.label !== null && markerConfig.label !== undefined) {
                    content += `<text x="${markerX}" y="${axisY - 36}" text-anchor="middle" font-size="15" font-weight="700" fill="${markerConfig.color}">${markerConfig.label}</text>`;
                }
            }
        }

        return `${content}</svg>`;
    }
};

// ============================================================
// 8. IMPORT-SICHERHEIT, PARSING UND SHUFFLE
// ============================================================

const safeJSONParse = (jsonText) => {
    try {
        return { ok: true, data: JSON.parse(jsonText), error: null };
    } catch (error) {
        return { ok: false, data: null, error };
    }
};

// Whitelist: nur diese CSS-Properties überleben den Import. Bei Bedarf erweitern.
const ALLOWED_CSS_PROPS = new Set([
    'color', 'background-color',
    'font-weight', 'font-style', 'font-size', 'line-height', 'font-variant-numeric',
    'text-align', 'text-decoration', 'vertical-align', 'white-space',
    'display', 'flex', 'align-items', 'gap',
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
    'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
    'border-color', 'border-style', 'border-width', 'border-collapse', 'border-radius'
]);

const ALLOWED_SVG_CSS_PROPS = new Set([
    'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity',
    'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray'
]);

const RENDERER_COLOR_PROPS = new Set([
    '--mtg-r-text', '--mtg-r-linie', '--mtg-r-hilfslinie', '--mtg-r-flaeche',
    '--mtg-r-gegeben', '--mtg-r-berechnet'
]);

// Erlaubte Zeichen in Werten: keine Anführungszeichen, Backslashes, Doppelpunkte, '@', '!' usw.
const SAFE_CSS_VALUE = /^[\w\s.,%#()+\-/*]*$/;

/** Gibt den bereinigten style-String zurück (nur Whitelist-Properties), sonst ''. */
const sanitizeStyleValue = (styleValue, { isSvg = false, isRendererSvg = false } = {}) => {
    const kept = [];
    String(styleValue ?? '').split(';').forEach(decl => {
        const idx = decl.indexOf(':');
        if (idx < 0) return;
        const prop = decl.slice(0, idx).trim().toLowerCase();
        const val = decl.slice(idx + 1).trim();
        const allowed = ALLOWED_CSS_PROPS.has(prop)
            || (isSvg && ALLOWED_SVG_CSS_PROPS.has(prop))
            || (isRendererSvg && RENDERER_COLOR_PROPS.has(prop));
        if (!allowed || !val || !SAFE_CSS_VALUE.test(val)) return;
        if (/\/\*|(?:url|image-set|expression)\s*\(/i.test(val)) return;
        kept.push(`${prop}: ${val}`);
    });
    return kept.join('; ');
};

const IMPORT_ALLOWED_TAGS = new Set([
    'br', 'b', 'strong', 'i', 'em', 'u', 'sup', 'sub', 'span', 'div', 'p',
    'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
    // Zahlenstrahl / Grafik-Inhalte, die Aufgaben-Lösungen enthalten können
    'svg', 'line', 'polygon', 'polyline', 'text', 'tspan', 'path', 'circle', 'ellipse', 'rect', 'g', 'defs', 'use', 'marker'
]);

// Diese Tags werden samt Inhalt entfernt; alle anderen nicht erlaubten Tags
// werden "ausgepackt" (Tag weg, bereinigte Kinder bleiben).
const IMPORT_DROP_TAGS = new Set([
    'script', 'style', 'iframe', 'object', 'embed', 'link', 'meta',
    'noscript', 'math', 'template'
]);

const IMPORT_ALLOWED_ATTRIBUTES = new Set([
    'class', 'colspan', 'rowspan', 'style', 'title', 'role',
    // SVG-Präsentationsattribute (Zahlenstrahl etc.). Keine Event-Handler,
    // kein href/xlink:href (keine javascript:-URIs).
    'width', 'height', 'viewbox', 'xmlns',
    'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r',
    'x', 'y', 'rx', 'ry', 'transform',
    'stroke', 'stroke-width', 'fill',
    'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin',
    'stroke-dasharray', 'preserveaspectratio',
    'points', 'd',
    'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'baseline-shift'
]);

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** Bereinigt importiertes HTML. Benötigt einen DOM (Browser); wirft sonst einen Error. */
const sanitizeImportedHtml = (input) => {
    const raw = String(input ?? '');
    if (!raw) return '';
    if (typeof document === 'undefined') {
        throw new Error('sanitizeImportedHtml benötigt einen DOM (document).');
    }

    const template = document.createElement('template');
    template.innerHTML = raw;

    const walk = (node) => {
        if (node.nodeType === Node.TEXT_NODE) return;
        if (node.nodeType !== Node.ELEMENT_NODE) {   // Kommentare u. Ä.
            node.remove();
            return;
        }

        const tagName = node.tagName.toLowerCase();
        if (!IMPORT_ALLOWED_TAGS.has(tagName)) {
            if (IMPORT_DROP_TAGS.has(tagName)) {
                node.remove();
                return;
            }
            [...node.childNodes].forEach(walk);       // Kinder zuerst bereinigen
            node.replaceWith(...node.childNodes);     // dann Tag auspacken
            return;
        }

        const isSvg = node.namespaceURI === SVG_NAMESPACE;
        const isRendererSvg = isSvg && tagName === 'svg' && node.classList.contains('mtg-r-svg');

        [...node.attributes].forEach(attr => {
            const name = attr.name.toLowerCase();
            const allowed = IMPORT_ALLOWED_ATTRIBUTES.has(name)
                || name.startsWith('aria-')
                || name.startsWith('data-');

            if (!allowed) {
                node.removeAttribute(attr.name);
                return;
            }
            if (name === 'style') {
                const safeStyle = sanitizeStyleValue(attr.value, { isSvg, isRendererSvg });
                if (safeStyle) node.setAttribute('style', safeStyle);
                else node.removeAttribute('style');
            }
        });

        [...node.childNodes].forEach(walk);

        // Renderer-SVGs bleiben auch beim erneuten Export eigenständig. Importierte Stylesheets werden oben entfernt.
        const rendererCss = isRendererSvg && globalThis.MTGRendererBase?.CSS;
        if (rendererCss) {
            const style = document.createElementNS(SVG_NAMESPACE, 'style');
            style.textContent = rendererCss;
            node.prepend(style);
        }
    };

    [...template.content.childNodes].forEach(walk);
    return template.innerHTML;
};

const fisherYatesShuffle = (items) => {
    const arr = Array.isArray(items) ? [...items] : [];
    for (let index = arr.length - 1; index > 0; index--) {
        const swapIndex = randInt(0, index);
        [arr[index], arr[swapIndex]] = [arr[swapIndex], arr[index]];
    }
    return arr;
};


// ============================================================
// 9. VERALTETE ALIASE (Abwärtskompatibilität)
// ============================================================
// Alte Namen funktionieren weiter, melden sich aber einmalig in der Konsole.
// Nach der Migration der Aufrufer diesen Abschnitt löschen.

const _deprecationWarned = new Set();
const deprecated = (oldName, newName, fn) => (...args) => {
    if (DEPRECATION_WARNINGS && !_deprecationWarned.has(oldName)) {
        _deprecationWarned.add(oldName);
        console.warn(`[utils] ${oldName} ist veraltet – bitte ${newName} verwenden.`);
    }
    return fn(...args);
};

Object.assign(formatUtils, {
    comma: deprecated('formatUtils.comma', 'formatNumber (separator: \',\')',
        (val) => String(val).replace('.', ',')),

    fmt: deprecated('formatUtils.fmt', 'formatUtils.wrapNegative',
        (value) => formatUtils.wrapNegative(value)),

    formatDecimal: deprecated('formatUtils.formatDecimal', 'formatNumber(val, { maxDecimals })',
        (val, maxDecimals = 2) => formatNumber(val, { maxDecimals })),

    formatFixedDecimal: deprecated('formatUtils.formatFixedDecimal', 'formatNumber(val, { decimals })',
        (val, decimals = 2) => formatNumber(val, { decimals })),

    toCleanString: deprecated('formatUtils.toCleanString', 'formatNumber(val, { maxDecimals: 3 })',
        (val) => formatNumber(val, { maxDecimals: 3 })),

    formatSignedValue: deprecated('formatUtils.formatSignedValue', 'formatUtils.formatSigned',
        (value, options = {}) => formatUtils.formatSigned(value, options)),

    formatByUnit: deprecated('formatUtils.formatByUnit', 'formatNumber(val, { decimals | maxDecimals, unit })',
        (val, unit, maxDecimals = 2) => unit === '€'
            ? formatNumber(val, { decimals: 2 })
            : formatNumber(val, { maxDecimals })),

    buildSolutionTable: deprecated('formatUtils.buildSolutionTable', 'htmlUtils.buildSolutionTable',
        (...args) => htmlUtils.buildSolutionTable(...args)),

    generateCoprimeFraction: deprecated('formatUtils.generateCoprimeFraction', 'mathUtils.generateCoprimeFraction',
        (...args) => mathUtils.generateCoprimeFraction(...args)),
});


// ============================================================
// 10. GEOMETRIE-HILFEN (Zahlentripel, Aufzählungen)
// ============================================================

const geoUtils = (() => {
    const cache = new Map();

    /**
     * Alle ganzzahligen pythagoreischen Tripel [k1, k2, c] mit k1 < k2 und c ≤ maxC (inklusive Vielfache),
     * aufsteigend nach c. Beispiel: pythagoreanTriples(13) → [[3,4,5],[6,8,10],[5,12,13]]
     */
    const pythagoreanTriples = (maxC = 30) => {
        const limit = Math.max(0, Math.floor(maxC));
        if (!cache.has(limit)) {
            const list = [];
            for (let c = 5; c <= limit; c++) {
                for (let a = 3; a < c; a++) {
                    const b = Math.round(Math.sqrt(c * c - a * a));
                    if (a < b && a * a + b * b === c * c) list.push([a, b, c]);
                }
            }
            cache.set(limit, list);
        }
        return cache.get(limit).map((t) => [...t]);
    };

    /**
     * Zu einer Kathete `leg` alle ganzzahligen Partner [andere Kathete, Hypotenuse] mit Hypotenuse ≤ maxC.
     * Beispiel: legPartners(12, 20) → [[5,13],[9,15],[16,20]]
     */
    const legPartners = (leg, maxC = 30) => pythagoreanTriples(maxC).flatMap(([a, b, c]) => {
        if (a === leg) return [[b, c]];
        if (b === leg) return [[a, c]];
        return [];
    });

    /** Tripel in beiden Kathetenreihenfolgen: [[3,4,5],[4,3,5],…]; `filter(k1, k2, c)` schränkt ein. */
    const tripleOrders = (maxC = 30, filter = () => true) => pythagoreanTriples(maxC)
        .flatMap(([a, b, c]) => [[a, b, c], [b, a, c]])
        .filter(([a, b, c]) => filter(a, b, c));

    /** Deutsche Aufzählung: ['A'] → 'A', ['A','B'] → 'A und B', ['A','B','C'] → 'A, B und C' */
    const listJoin = (items, word = 'und') => {
        const list = items.filter((x) => x !== null && x !== undefined && x !== '');
        if (list.length <= 1) return list.join('');
        return `${list.slice(0, -1).join(', ')} ${word} ${list[list.length - 1]}`;
    };

    return { pythagoreanTriples, legPartners, tripleOrders, listJoin };
})();


// ============================================================
// 11. EXPORTE
// ============================================================

const _utilsExports = {
    EINHEIT_DEFAULT, EINHEITEN_ALLTAG, NBSP,
    mathUtils, formatUtils, htmlUtils, answerUtils, writtenCalc, svgUtils,
    randInt, randIntWhere, rnd, trueDec, pick, chance, randDistinct,
    safeJSONParse, sanitizeStyleValue, sanitizeImportedHtml, fisherYatesShuffle,
    geoUtils
};

if (typeof window !== 'undefined') {
    Object.assign(window, _utilsExports);
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = _utilsExports;
}