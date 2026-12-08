// ============================================================
// ZENTRALE UTILITY-FUNKTIONEN & FORMATIERUNG
// ============================================================
// Aufbau:
//   1. Konstanten
//   2. Zufallszahlen-Generatoren
//   3. mathUtils      (Mathematik)
//   4. formatUtils    (Zahlenformatierung)
//   5. htmlUtils      (HTML-Bausteine)
//   6. Import-Sicherheit, Parsing, Shuffle
//   7. Veraltete Aliase (Abwärtskompatibilität)
//   8. Exporte
// ============================================================

// ============================================================
// 1. KONSTANTEN
// ============================================================

const EINHEIT_DEFAULT = { laenge: 'cm', flaeche: 'cm²', volumen: 'cm³' };

// Geschütztes Leerzeichen: verhindert Zeilenumbruch zwischen Zahl und Einheit.
const NBSP = '\u00A0';

// Minuszeichen der Ausgabe. Für typografisches Minus auf '\u2212' setzen.
const MINUS_SIGN = '-';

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

/** Dezimalzahl in [min, max] mit genau einer Nachkommastelle, die nicht 0 ist (z. B. 2,3 – nie 2,0). */
const trueDec = (min, max) =>
    randIntWhere(Math.round(min * 10), Math.round(max * 10), n => n % 10 !== 0) / 10;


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
     * @returns {Array} [zähler, nenner]
     */
    generateCoprimeFraction: ({
        minNum = 1, maxNum = 12,
        minDen = 2, maxDen = 12,
        forbiddenDen = []
    } = {}) => {
        const pairs = [];
        for (let z = minNum; z <= maxNum; z++) {
            for (let n = minDen; n <= maxDen; n++) {
                if (!forbiddenDen.includes(n) && mathUtils.getGcd(z, n) === 1) {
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
// 5. HTML-BAUSTEINE
// ============================================================

const htmlUtils = {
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
// 6. IMPORT-SICHERHEIT, PARSING UND SHUFFLE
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
    'font-weight', 'font-style', 'font-size', 'line-height',
    'text-align', 'text-decoration', 'vertical-align', 'white-space',
    'display',
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
    'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
    'border-color', 'border-style', 'border-width', 'border-collapse', 'border-radius'
]);

// Erlaubte Zeichen in Werten: keine Anführungszeichen, Backslashes, Doppelpunkte, '@', '!' usw.
const SAFE_CSS_VALUE = /^[\w\s.,%#()+\-/*]*$/;

/** Gibt den bereinigten style-String zurück (nur Whitelist-Properties), sonst ''. */
const sanitizeStyleValue = (styleValue) => {
    const kept = [];
    String(styleValue ?? '').split(';').forEach(decl => {
        const idx = decl.indexOf(':');
        if (idx < 0) return;
        const prop = decl.slice(0, idx).trim().toLowerCase();
        const val = decl.slice(idx + 1).trim();
        if (!val || !ALLOWED_CSS_PROPS.has(prop) || !SAFE_CSS_VALUE.test(val)) return;
        const lower = val.toLowerCase();
        if (lower.includes('url(') || lower.includes('image-set(') || lower.includes('expression(')) return;
        kept.push(`${prop}: ${val}`);
    });
    return kept.join('; ');
};

const IMPORT_ALLOWED_TAGS = new Set([
    'br', 'b', 'strong', 'i', 'em', 'u', 'sup', 'sub', 'span', 'div', 'p',
    'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
    // Zahlenstrahl / Grafik-Inhalte, die Aufgaben-Lösungen enthalten können
    'svg', 'line', 'polygon', 'text', 'path', 'circle', 'rect', 'g', 'defs', 'use', 'marker'
]);

// Diese Tags werden samt Inhalt entfernt; alle anderen nicht erlaubten Tags
// werden "ausgepackt" (Tag weg, bereinigte Kinder bleiben).
const IMPORT_DROP_TAGS = new Set([
    'script', 'style', 'iframe', 'object', 'embed', 'link', 'meta',
    'noscript', 'math', 'template'
]);

const IMPORT_ALLOWED_ATTRIBUTES = new Set([
    'class', 'colspan', 'rowspan', 'style', 'title',
    // SVG-Präsentationsattribute (Zahlenstrahl etc.). Keine Event-Handler,
    // kein href/xlink:href (keine javascript:-URIs).
    'width', 'height', 'viewbox', 'xmlns',
    'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r',
    'x', 'y', 'rx', 'ry', 'transform',
    'stroke', 'stroke-width', 'fill',
    'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin',
    'stroke-dasharray', 'preserveaspectratio',
    'points', 'd',
    'font-size', 'font-weight', 'text-anchor', 'dominant-baseline'
]);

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
                const safeStyle = sanitizeStyleValue(attr.value);
                if (safeStyle) node.setAttribute('style', safeStyle);
                else node.removeAttribute('style');
            }
        });

        [...node.childNodes].forEach(walk);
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
// 7. VERALTETE ALIASE (Abwärtskompatibilität)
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
// 8. EXPORTE
// ============================================================

const _utilsExports = {
    EINHEIT_DEFAULT, NBSP,
    mathUtils, formatUtils, htmlUtils, svgUtils,
    randInt, randIntWhere, rnd, trueDec,
    safeJSONParse, sanitizeStyleValue, sanitizeImportedHtml, fisherYatesShuffle
};

if (typeof window !== 'undefined') {
    Object.assign(window, _utilsExports);
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = _utilsExports;
}