/**
 * solver-base.js – Gemeinsame Basis-Utilities für alle MTG-Solver.
 * 
 * Bietet: Optionen-Normalisierung, Formatierung, Schritt-Struktur, HTML-Generierung,
 * Ergebnis-Objekt-Aufbau, Validierungs-Helfer.
 */

(function (root, factory) {
  const exported = factory();
  root.MTGSolverBase = exported;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
}(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  // Referenz zur zentralen Formatbibliothek (utils.js)
  /* ------------------------------------------------------------------ */
  const formatUtils = (typeof window !== 'undefined' ? window.formatUtils : null)
    || (typeof globalThis !== 'undefined' ? globalThis.formatUtils : null)
    || null;

  /* ------------------------------------------------------------------ */
  /* Konstanten & Defaults                                               */
  /* ------------------------------------------------------------------ */
  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;
  const ALLOWED_UNITS = ['', 'mm', 'cm', 'dm', 'm', 'km'];
  const INTERMEDIATE_DECIMALS = 4;
  const EINHEIT_DEFAULT = { laenge: 'cm', flaeche: 'cm²', volumen: 'cm³' };

  const CSS_GEGEBEN = 'kg';
  const CSS_BERECHNET = 'ks';
  const CSS_HILFS = 'kh';
  const CSS_ERGEBNIS = 'res';
  const ALLOWED_OPTION_KEYS = [
    'einheit',
    'stellen',
    'zwischenstellen',
    'mehrdeutigErlaubt',
    'alleHoehen',
    'given',
    'inlineStil',
    'grundflaeche'
  ];

  /* ------------------------------------------------------------------ */
  /* Grundlegende Helfer                                                 */
  /* ------------------------------------------------------------------ */
  function bereinige(x) {
    const n = +x;
    return Math.abs(n - Math.round(n)) < 1e-9 ? Math.round(n) : n;
  }

  function gerundet(x, stellen = 2) {
    return Math.abs(+((+x).toFixed(stellen)) - x) > 1e-9 * Math.max(1, Math.abs(x));
  }

  function fmtZahl(x, stellen = 2, dezimalTrenn = ',') {
    if (formatUtils) {
      return formatUtils.formatNumber(x, { decimals: stellen, separator: dezimalTrenn });
    }
    if (x == null || !isFinite(x)) return '';
    if (Math.abs(x) < 1e-11) x = 0;
    let s = Number(x).toFixed(stellen);
    if (s.includes('.')) {
      s = s.replace(/0+$/, '').replace(/\.$/, '');
    }
    if (s === '-0') s = '0';
    return dezimalTrenn === ',' ? s.replace('.', ',') : s;
  }

  function fmtWert(wert, einheit = '', stellen = 2) {
    if (formatUtils) {
      return formatUtils.formatValue(wert, einheit, { decimals: stellen });
    }
    if (wert === undefined || wert === null) return { text: '', raw: 0 };
    if (typeof wert !== 'number' || !isFinite(wert)) {
      return { text: `${wert}${einheit ? ' ' + einheit : ''}`, raw: wert };
    }
    const ger = Number(wert.toFixed(stellen));
    const txt = ger === 0 ? '0' : ger.toString().replace('.', ',');
    return { text: `${txt} ${einheit}`.trim(), raw: ger };
  }

  function hatWert(v) {
    return v !== undefined && v !== null;
  }

  function pruefePositiv(obj, kontext = '') {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
        throw new Error(`${kontext ? kontext + ': ' : ''}Ungültiger Wert für "${k}": Erwartet wird eine positive Zahl.`);
      }
    }
  }

  function istObjekt(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
  }

  function einheitFuerFeld(k, einheit) {
    const key = String(k);
    if (['alpha', 'beta', 'gamma', 'delta', 'al', 'be', 'ga'].includes(key)) return '\u00B0';
    if (key === 'V' || key === 'volumen' || key.toLowerCase().includes('volumen')) return einheit.volumen;
    const lower = key.toLowerCase();
    if (
      lower === 'flaecheninhalt'
      || lower === 'oberflaecheninhalt'
      || lower.includes('flaeche')
      || lower.includes('inhalt')
      || lower === 'area'
      || lower.startsWith('a1')
      || lower.startsWith('a2')
      || ['ag', 'am', 'ao', 'ak', 'ar', 'aa', 'ai'].includes(lower)
    ) return einheit.flaeche;
    return einheit.laenge;
  }

  /* ------------------------------------------------------------------ */
  /* Optionen-Normalisierung                                             */
  /* ------------------------------------------------------------------ */
  function normalizeOptions(options = {}, defaults = {}) {
    if (!istObjekt(options)) throw new Error('Die Optionen müssen ein Objekt sein.');
    if (!istObjekt(defaults)) throw new Error('Die Standardoptionen müssen ein Objekt sein.');
    for (const key of Object.keys(options)) {
      if (!ALLOWED_OPTION_KEYS.includes(key)) {
        throw new Error(`Unbekannte Option "${key}".`);
      }
    }
    const o = { ...defaults, ...options };

    // Einheit
    let einheit = { ...EINHEIT_DEFAULT };
    if (o.einheit !== undefined) {
      const e = o.einheit;
      if (!istObjekt(e)) throw new Error('Die Option "einheit" muss ein Objekt sein.');
      for (const k of Object.keys(e)) {
        if (!['laenge', 'flaeche', 'volumen'].includes(k)) {
          throw new Error(`Unbekannte Einheit "einheit.${k}".`);
        }
        if (typeof e[k] !== 'string' || e[k].length > 12) {
          throw new Error(`Die Einheit "${k}" muss ein kurzer Text sein.`);
        }
      }
      if (e.laenge !== undefined && !ALLOWED_UNITS.includes(e.laenge)) {
        throw new Error(`Unbekannte Längeneinheit "${e.laenge}". Erlaubt sind: ${ALLOWED_UNITS.join(', ').replace(/^, /, '') || 'eine leere Einheit'}.`);
      }
      einheit = { ...einheit, ...e };
      // Fallback: flaeche aus laenge ableiten, wenn nur laenge gegeben
      if (e.laenge !== undefined && e.flaeche === undefined) {
        einheit.flaeche = e.laenge ? e.laenge + '\u00B2' : '';
      }
      if (e.laenge !== undefined && e.volumen === undefined) {
        einheit.volumen = e.laenge ? e.laenge + '\u00B3' : '';
      }
    }

    // Stellen
    let stellen = 2;
    if (o.stellen !== undefined) {
      if (!Number.isInteger(o.stellen) || o.stellen < 0 || o.stellen > 10) {
        throw new Error('Die Option "stellen" muss eine ganze Zahl von 0 bis 10 sein.');
      }
      stellen = o.stellen;
    }

    let zwischenstellen = 4;
    if (o.zwischenstellen !== undefined) {
      if (o.zwischenstellen !== 2 && o.zwischenstellen !== 4) {
        throw new Error('Die Option "zwischenstellen" muss 2 oder 4 sein.');
      }
      zwischenstellen = o.zwischenstellen;
    }

    // Boolean-Optionen
    const bool = (name, std) => {
      if (o[name] === undefined) return std;
      if (typeof o[name] !== 'boolean') throw new Error(`Die Option "${name}" muss true oder false sein.`);
      return o[name];
    };

    return {
      einheit,
      stellen,
      zwischenstellen,
      mehrdeutigErlaubt: bool('mehrdeutigErlaubt', false),
      alleHoehen: bool('alleHoehen', true),
      given: bool('given', true),
      inlineStil: bool('inlineStil', false),
      grundflaeche: o.grundflaeche
    };
  }

  /* ------------------------------------------------------------------ */
  /* Formatter-Kontext (pro Aufruf, kein globaler Zustand)              */
  /* ------------------------------------------------------------------ */
  function createFormatter(einheit, stellen = 2, zwischenstellen = 4) {
    const e = einheit || EINHEIT_DEFAULT;
    const st = stellen;
    const zw = zwischenstellen;
    
    const fZ = (x, s = st) => fmtZahl(x, s);
    const fW = (x, u, s = st) => fmtWert(x, u, s);
    
    const makeVal = (cssClass, unit) => (x) => {
      const formatted = fW(x, unit);
      return `<span class="${cssClass}">${formatted.text}</span>`;
    };
    
    return {
      einheit: e,
      stellen: st,
      FL: e.flaeche,
      LE: e.laenge,
      VO: e.volumen,
      fmtZahl: fZ,
      fmtZwischenZahl: (x) => fmtZahl(x, zw),
      fmtWert: fW,
      fmtLaenge: (x, s = st) => fW(x, e.laenge, s).text,
      fmtFlaeche: (x, s = st) => fW(x, e.flaeche, s).text,
      fmtVolumen: (x, s = st) => fW(x, e.volumen, s).text,
      fmtWinkel: (x, s = st) => fW(x, '\u00B0', s).text,
      gVal: makeVal(CSS_GEGEBEN, e.laenge),
      sVal: makeVal(CSS_BERECHNET, e.laenge),
      hVal: makeVal(CSS_HILFS, e.laenge),
      vVal: makeVal(CSS_GEGEBEN, e.volumen),
      wVal: makeVal(CSS_GEGEBEN, '\u00B0')
    };
  }

  /* ------------------------------------------------------------------ */
  /* Schritt-Struktur: Builder-Funktionen                               */
  /* ------------------------------------------------------------------ */
  function eq(links, zeilen, ergebnisHervorheben = false) {
    return {
      typ: 'gleichung',
      links,
      zeilen: zeilen.map((roh, idx) => {
        const istLetzte = idx === zeilen.length - 1;
        const operator = (roh && roh.operator) ? roh.operator : '=';
        const ausdruck = (roh && roh.text) ? roh.text : roh;
        return {
          operator,
          ausdruck,
          ergebnis: Boolean(ergebnisHervorheben && istLetzte)
        };
      })
    };
  }

  function textSchritt(text) {
    return { typ: 'text', text };
  }

  function abschnitt(titel, elemente) {
    return { titel, elemente };
  }

  function mitErgebnis(elemente) {
    return elemente.map((el, i) => {
      if (el.typ !== 'gleichung' || i !== elemente.length - 1) return el;
      return { ...el, zeilen: el.zeilen.map((z, j, arr) => ({ ...z, ergebnis: j === arr.length - 1 })) };
    });
  }

  function plainText(html) {
    return String(html == null ? '' : html)
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&sup[123];/gi, '')
      .replace(/&minus;/gi, '-')
      .replace(/&amp;/gi, '&')
      .replace(/&deg;/gi, '°')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function kurzschluesselAusLinks(links, titel = '') {
    const exaktRaw = plainText(links || '').replace(/\s+/g, '').trim();
    if (exaktRaw === 'A') return 'flaecheninhalt';
    const exakt = exaktRaw.toLowerCase()
      .replace(/[_²³]/g, '')
      .replace(/\s+/g, '');
    const exactMap = {
      a: 'a', b: 'b', c: 'c', d: 'd', e: 'e', f: 'f', h: 'h',
      ha: 'ha', hb: 'hb', hc: 'hc', r: 'r', u: 'umfang', v: 'volumen',
      V: 'volumen',
      al: 'al', be: 'be', ga: 'ga',
      alpha: 'alpha', beta: 'beta', gamma: 'gamma', delta: 'delta',
      ag: 'grundflaeche', am: 'mantelflaeche', ao: 'oberflaecheninhalt',
      ak: 'grosskreisflaeche', df: 'flaechendiagonale', dr: 'raumdiagonale',
      a1: 'a1', b1: 'b1', a2: 'a2', b2: 'b2',
      'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta'
    };
    if (exactMap[exakt]) return exactMap[exakt];

    const text = plainText(`${links || ''} ${titel}`).toLowerCase()
      .replace(/[_²³]/g, '')
      .replace(/\s+/g, '');
    const paare = [
      ['oberflaecheninhalt', ['oberflächeninhalt', 'ao', 'a_o']],
      ['grundflaeche', ['grundfläche', 'grundflaeche', 'ag', 'a_g']],
      ['mantelflaeche', ['mantelfläche', 'mantelflaeche', 'am', 'a_m']],
      ['grosskreisflaeche', ['großkreisfläche', 'grosskreisflache', 'ak', 'a_k']],
      ['grosskreisumfang', ['großkreisumfang', 'grosskreisumfang']],
      ['flaechendiagonale', ['flächendiagonale', 'flaechendiagonale', 'df', 'd_f']],
      ['raumdiagonale', ['raumdiagonale', 'dr', 'd_r']],
      ['flaecheninhalt', ['flächeninhalt', 'flaecheninhalt', 'fläche', 'flaeche', 'a']],
      ['oberflaecheninhalt', ['a_o', 'ao']],
      ['volumen', ['volumen', 'v']],
      ['umfang', ['umfang', 'u']],
      ['durchmesser', ['durchmesser', 'd']],
      ['perimeter', ['umfang', 'u']],
      ['area', ['flächeninhalt', 'flaecheninhalt', 'a']],
      ['ha', ['ha', 'hₐ', 'h_a']],
      ['hb', ['hb', 'hᵦ', 'h_b']],
      ['hc', ['hc', 'h₀', 'h_c']],
      ['alpha', ['alpha', 'α']],
      ['beta', ['beta', 'β']],
      ['gamma', ['gamma', 'γ']],
      ['delta', ['delta', 'δ']],
      ['al', ['al', 'alpha', 'α']],
      ['be', ['be', 'beta', 'β']],
      ['ga', ['ga', 'gamma', 'γ']],
      ['a1', ['a1', 'a₁', 'a_1']],
      ['b1', ['b1', 'b₁', 'b_1']],
      ['a2', ['a2', 'a₂', 'a_2']],
      ['b2', ['b2', 'b₂', 'b_2']],
      ['A1', ['a1', 'a₁', 'a_1']],
      ['A2', ['a2', 'a₂', 'a_2']],
      ['e', ['diagonalee', 'e']],
      ['f', ['diagonalef', 'f']],
      ['h', ['höhe', 'hoehe', 'h']],
      ['R', ['außenradius', 'außen radius']],
      ['r', ['radius', 'r']],
      ['s', ['seite s', 'mantellinie', 's']],
      ['a', ['seitea', 'a']],
      ['b', ['seiteb', 'b']],
      ['c', ['seitec', 'c']],
      ['d', ['seited', 'd']]
    ];
    for (const [key, namen] of paare) {
      if (namen.some(name => text === name || text.startsWith(name) || text.includes(name))) return key;
    }
    return null;
  }

  function kurzLoesungAusSchritten(masse = {}, umfang, flaecheninhalt, volumen, oberflaecheninhalt, schritte = []) {
    const result = {};

    for (const sec of schritte || []) {
      for (const el of sec.elemente || []) {
        if (!el || el.typ !== 'gleichung') continue;
        const zeilen = el.zeilen || [];
        if (!zeilen.length) continue;

        const ergebnisIndex = zeilen.findIndex(z => z.ergebnis);
        const index = ergebnisIndex >= 0
          ? Math.max(0, ergebnisIndex - 1)
          : Math.max(0, zeilen.length - 2);
        const z = zeilen[index];
        const key = kurzschluesselAusLinks(el.links, sec.titel);
        if (!key) continue;

        result[key] = `${el.links || ''}${z.operator || '='}${z.ausdruck || ''}`;
      }
    }

    if (umfang != null) result.umfang = result.umfang || result.u || '';
    if (flaecheninhalt != null) result.flaecheninhalt = result.flaecheninhalt || result.area || '';
    if (volumen != null) result.volumen = result.volumen || '';
    if (oberflaecheninhalt != null) result.oberflaecheninhalt = result.oberflaecheninhalt || '';

    for (const [key, value] of Object.entries(masse || {})) {
      if (result[key] == null) result[key] = '';
    }
    return result;
  }

  /* ------------------------------------------------------------------ */
  /* HTML-Generierung (zentral für alle Solver)                         */
  /* ------------------------------------------------------------------ */
  function schritteZuHtml(typ, bezeichnung, gegeben, schritte, optionen = {}) {
    const einheit = optionen.einheit || EINHEIT_DEFAULT;
    const st = optionen.stellen ?? 2;
    const gegebenText = Object.entries(gegeben || {})
      .map(([k, v]) => {
        const u = einheitFuerFeld(k, einheit);
        const name = {
          alpha: '\u03B1', beta: '\u03B2', gamma: '\u03B3', delta: '\u03B4',
          al: '\u03B1', be: '\u03B2', ga: '\u03B3',
          ha: 'h<sub>a</sub>', hb: 'h<sub>b</sub>', hc: 'h<sub>c</sub>'
        }[k] ?? k;
        return `${name} = ${fmtWert(v, u, st).text}`;
      })
      .join(', ');

    const secHtml = (schritte || []).map(sec => {
      const body = (sec.elemente || []).map(el => {
        if (el.typ === 'text') {
          return `<p class="st">${el.text}</p>`;
        }
        if (el.typ === 'gleichung') {
          const rows = el.zeilen.map((z, i) => {
            const rhs = z.ergebnis ? `<span class="${CSS_ERGEBNIS}">${z.ausdruck}</span>` : z.ausdruck;
            return `<tr><td class="l">${i === 0 ? el.links : ''}</td><td>${z.operator}</td><td>${rhs}</td></tr>`;
          }).join('');
          return `<table class="eq">${rows}</table>`;
        }
        throw new Error(`Unbekanntes Element "${el.typ}" im Lösungsweg.`);
      }).join('');
      return `<section class="sec"><h3>${sec.titel}</h3>${body}</section>`;
    }).join('');

    const gegebenBlock = (gegebenText && optionen.given !== false) ? `<p class="st">Gegeben: ${gegebenText}</p>` : '';
    return `<h2 class="lw">Lösungsweg – ${bezeichnung}</h2>${gegebenBlock}${secHtml}`;
  }

  /* ------------------------------------------------------------------ */
  /* Ergebnis-Objekt bauen (vereinheitlicht)                            */
  /* ------------------------------------------------------------------ */
  function buildResult(params) {
    const {
      figur,                    // 'dreieck' | 'viereck' | 'koerper'
      typ,                      // spezifischer Typ: 'raute', 'wuerfel', 'kegel' etc. (optional)
      bezeichnung,              // 'Dreieck', 'Raute', 'Würfel' etc.
      einheit,
      gegeben,
      masse,
      umfang,
      flaecheninhalt,
      volumen,
      oberflaecheninhalt,
      schritte,
      html,
      kurzLoesungsweg,
      eindeutig = true,
      anzahlLoesungen = 1,
      loesungen = [],
      extra = {}
    } = params;

    if (!figur) throw new Error('buildResult: "figur" ist Pflichtfeld.');

    const result = {
      figur,
      typ: typ || figur,
      bezeichnung,
      einheit,
      gegeben: { ...gegeben },
      masse: { ...masse },
      schritte,
      html,
      kurzLoesungsweg: {
        ...kurzLoesungAusSchritten(masse, umfang, flaecheninhalt, volumen, oberflaecheninhalt, schritte),
        ...(kurzLoesungsweg || {})
      },
      eindeutig,
      anzahlLoesungen,
      loesungen
    };
    result.kurzloesungsweg = result.kurzLoesungsweg;

    if (umfang !== undefined && umfang !== null) result.umfang = umfang;
    if (flaecheninhalt !== undefined && flaecheninhalt !== null) result.flaecheninhalt = flaecheninhalt;
    if (volumen !== undefined && volumen !== null) result.volumen = volumen;
    if (oberflaecheninhalt !== undefined && oberflaecheninhalt !== null) result.oberflaecheninhalt = oberflaecheninhalt;

    Object.assign(result, extra);
    return result;
  }

  function buildSolutionSet(loesungen) {
    if (!Array.isArray(loesungen) || loesungen.length === 0) {
      throw new Error('Für buildSolutionSet muss mindestens eine Lösung vorhanden sein.');
    }
    if (loesungen.length === 1) {
      return { ...loesungen[0], eindeutig: true, anzahlLoesungen: 1, loesungen: [] };
    }
    return {
      ...loesungen[0],
      eindeutig: false,
      anzahlLoesungen: loesungen.length,
      loesungen
    };
  }

  /* ------------------------------------------------------------------ */
  /* Validierungs-Helper (Schema-basiert)                               */
  /* ------------------------------------------------------------------ */
  function validateVariants(masse, variants, typName) {
    const matching = variants.filter(v => v.every(k => hatWert(masse[k])));
    if (matching.length === 0) {
      const liste = variants.map(v => v.join(', ')).join('  oder  ');
      throw new Error(`Unvollständige Angaben für "${typName}". Erlaubt sind: ${liste}.`);
    }
    if (matching.length > 1) {
      const liste = variants.map(v => v.join(', ')).join('  oder  ');
      throw new Error(`Die Angaben für "${typName}" sind überbestimmt. Bitte genau eine Variante verwenden: ${liste}.`);
    }
    const chosen = matching[0];
    pruefePositiv(Object.fromEntries(chosen.map(k => [k, masse[k]])), typName);
    return chosen;
  }

  /* ------------------------------------------------------------------ */
  /* Export                                                              */
  /* ------------------------------------------------------------------ */
  return {
    // Konstanten
    DEG_TO_RAD,
    RAD_TO_DEG,
    ALLOWED_UNITS,
    INTERMEDIATE_DECIMALS,
    EINHEIT_DEFAULT,
    CSS_GEGEBEN,
    CSS_BERECHNET,
    CSS_HILFS,
    CSS_ERGEBNIS,
    ALLOWED_OPTION_KEYS,

    // Helfer
    bereinige,
    gerundet,
    fmtZahl,
    fmtWert,
    hatWert,
    pruefePositiv,
    istObjekt,
    einheitFuerFeld,

    // Optionen & Formatierung
    normalizeOptions,
    createFormatter,

    // Schritt-Builder
    eq,
    textSchritt,
    abschnitt,
    mitErgebnis,
    kurzLoesungAusSchritten,

    // HTML
    schritteZuHtml,

    // Ergebnis
    buildResult,
    buildSolutionSet,

    // Validierung
    validateVariants
  };
}));