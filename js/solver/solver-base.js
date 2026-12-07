/*!
 * solver-base.js – gemeinsame Basis aller MTG-Solver (Format: SOLVER-FORMAT.md)
 *
 * Kern ist der „Rechenweg“ (neuerRechenweg): Jede Größe wird mit def(…) genau einmal beschrieben
 * (Formel-Vorlage + Rechenfunktion). Daraus entstehen zugleich
 *   – der Zahlenwert (nach dem gewählten Rundungsmodus),
 *   – der ausführliche Lösungsweg (Formel → eingesetzt → Ergebnis),
 *   – der Kurzlösungsweg (nur Größen, von denen die Endergebnisse tatsächlich abhängen).
 * Dadurch stimmen angezeigte und verwendete Zahlen immer überein.
 *
 * Rundungsmodi (Option `rundung`):
 *   'exakt'        exakt rechnen, nur die Anzeige auf `stellen` runden
 *   'durchgehend'  jede Größe auf `stellen` runden und mit dem gerundeten Wert weiterrechnen
 *   'zwischen'     Zwischenergebnisse auf `zwischenstellen`, Endergebnisse auf `stellen` runden
 *                  und jeweils damit weiterrechnen (Standard: 4 bzw. 2 Stellen)
 *
 * Vorlagen-Sprache in def(…): {a} = Größe a (symbolisch bzw. eingesetzt mit Einheit),
 * {a^2} / {a^3} = Potenz (eingesetzt in Klammern), alles andere ist freier HTML-Text.
 */
(function (root, factory) {
  const exported = factory();
  root.MTGSolverBase = exported;
  if (typeof module === 'object' && module && module.exports) module.exports = exported;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  /* ---------------------------------------------------------------- */
  /* Konstanten                                                        */
  /* ---------------------------------------------------------------- */
  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;
  const ALLOWED_UNITS = ['', 'mm', 'cm', 'dm', 'm', 'km'];
  const EINHEIT_DEFAULT = { laenge: 'cm', flaeche: 'cm²', volumen: 'cm³', dichte: 'g/cm³', masse: 'g', dichteVolumen: 'cm³' };
  // Dichteeinheit → Masseneinheit und Volumeneinheit, mit der gerechnet wird
  const DICHTEEINHEITEN = { 'g/cm³': { masse: 'g', laenge: 'cm' }, 'kg/dm³': { masse: 'kg', laenge: 'dm' }, 'kg/m³': { masse: 'kg', laenge: 'm' }, 't/m³': { masse: 't', laenge: 'm' } };
  const LAENGE_IN_M = { mm: 1e-3, cm: 1e-2, dm: 1e-1, m: 1, km: 1e3 };
  const RUNDUNGSMODI = ['exakt', 'durchgehend', 'zwischen'];
  const CSS_GEGEBEN = 'kg';   // gegebene Größe
  const CSS_BERECHNET = 'ks'; // berechnete Größe
  const CSS_HILFS = 'kh';     // eingesetzter Hilfswert (z. B. Quadrat einer Zahl)
  const CSS_ERGEBNIS = 'res'; // Endergebnis
  const BASIS_OPTIONEN = ['einheit', 'stellen', 'zwischenstellen', 'rundung', 'given', 'inlineStil', 'mehrdeutigErlaubt'];

  const SYMBOLE = {
    a: 'a', b: 'b', c: 'c', d: 'd', e: 'e', f: 'f', h: 'h', r: 'r', R: 'R', s: 's', V: 'V',
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', psi: 'ψ', phi: 'φ',
    ha: 'h<sub>a</sub>', hb: 'h<sub>b</sub>', hc: 'h<sub>c</sub>',
    a1: 'a<sub>1</sub>', b1: 'b<sub>1</sub>', a2: 'a<sub>2</sub>', b2: 'b<sub>2</sub>',
    A1: 'A<sub>1</sub>', A2: 'A<sub>2</sub>',
    umfang: 'u', flaecheninhalt: 'A', volumen: 'V', oberflaecheninhalt: 'A<sub>O</sub>', dichte: 'ρ', koerpermasse: 'm'
  };

  const FELDER = {
    a: ['Seite a', 'laenge'], b: ['Seite b', 'laenge'], c: ['Seite c', 'laenge'], d: ['Seite d', 'laenge'],
    e: ['Diagonale e', 'laenge'], f: ['Diagonale f', 'laenge'], h: ['Höhe h', 'laenge'],
    ha: ['Höhe h_a', 'laenge'], hb: ['Höhe h_b', 'laenge'], hc: ['Höhe h_c', 'laenge'],
    s: ['Länge s', 'laenge'], r: ['Radius r', 'laenge'], R: ['Radius R', 'laenge'],
    a1: ['Seite a₁', 'laenge'], b1: ['Seite b₁', 'laenge'], a2: ['Seite a₂', 'laenge'], b2: ['Seite b₂', 'laenge'],
    A1: ['Grundfläche A₁', 'flaeche'], A2: ['Grundfläche A₂', 'flaeche'], V: ['Volumen V', 'volumen'],
    alpha: ['Winkel α', 'winkel'], beta: ['Winkel β', 'winkel'], gamma: ['Winkel γ', 'winkel'], delta: ['Winkel δ', 'winkel'],
    dichte: ['Dichte ρ', 'dichte']
  };

  const ALIASE = {
    'α': 'alpha', al: 'alpha', 'β': 'beta', be: 'beta', 'γ': 'gamma', ga: 'gamma', 'δ': 'delta', de: 'delta',
    h_a: 'ha', h_b: 'hb', h_c: 'hc', a_1: 'a1', b_1: 'b1', a_2: 'a2', b_2: 'b2', A_1: 'A1', A_2: 'A2'
  };

  /* ---------------------------------------------------------------- */
  /* Zahlen & Formatierung                                             */
  /* ---------------------------------------------------------------- */
  function bereinige(x) {
    const n = +x;
    return Math.abs(n - Math.round(n)) < 1e-9 ? Math.round(n) : n;
  }

  // Kaufmännisch runden (0,5 weg von Null), unempfindlich gegen binäre Darstellungsfehler (1,005 → 1,01).
  function runde(x, stellen = 2) {
    if (!Number.isFinite(x)) return x;
    const ax = Math.abs(x);
    if (ax >= 1e15 || ax < 1e-7) return Number(x.toFixed(stellen));
    const r = Number(Math.round(Number(ax + 'e' + stellen)) + 'e-' + stellen);
    return x < 0 ? -r : r;
  }

  function gerundet(x, stellen = 2) {
    return Math.abs(runde(x, stellen) - x) > 1e-9 * Math.max(1, Math.abs(x));
  }

  function fmtZahl(x, stellen = 2) {
    if (x === undefined || x === null || !Number.isFinite(+x)) return '';
    let s = runde(+x, stellen).toFixed(stellen);
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (/^-0$/.test(s)) s = '0';
    return s.replace('.', ',').replace(/^-/, '−');
  }

  // Text mit Einheit; Winkel ohne Leerzeichen („60°“), sonst mit festem Leerzeichen.
  function fmtWert(x, einheit = '', stellen = 2) {
    const z = fmtZahl(x, stellen);
    if (!einheit) return z;
    return einheit === '°' ? `${z}°` : `${z}\u00A0${einheit}`;
  }

  const hatWert = v => v !== undefined && v !== null;
  const istObjekt = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const plain = html => String(html ?? '').replace(/<sub>(.*?)<\/sub>/g, '$1').replace(/<[^>]+>/g, '');
  const span = (klasse, html) => `<span class="${klasse}">${html}</span>`;

  function pruefePositiv(obj, kontext = '') {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
        throw new Error(`${kontext ? kontext + ': ' : ''}Ungültiger Wert für "${k}": Erwartet wird eine positive Zahl.`);
      }
    }
  }

  function artFuerFeld(k) {
    if (FELDER[k]) return FELDER[k][1];
    if (/^(alpha|beta|gamma|delta|al|be|ga)$/.test(k)) return 'winkel';
    if (/volumen/i.test(k)) return 'volumen';
    if (/flaeche|inhalt/i.test(k)) return 'flaeche';
    return 'laenge';
  }
  const einheitFuerArt = (art, einheit) => ({ laenge: einheit.laenge, flaeche: einheit.flaeche, volumen: einheit.volumen, winkel: '°', dichte: einheit.dichte, masse: einheit.masse, volumenD: einheit.dichteVolumen }[art] || '');
  const feldName = (k, labels) => (labels && labels[k]) || (FELDER[k] && FELDER[k][0]) || k;

  /* ---------------------------------------------------------------- */
  /* Eingaben & Optionen                                               */
  /* ---------------------------------------------------------------- */
  function zahlAus(roh, name) {
    let x = roh;
    if (typeof roh === 'string') {
      const t = roh.trim().replace(/\s+/g, '').replace(',', '.').replace(/(°|mm|cm|dm|km|m)$/i, '');
      x = t === '' ? NaN : Number(t);
    }
    if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error(`Die Angabe "${name}" muss eine Zahl sein.`);
    return x;
  }

  /**
   * Prüft ein Maße-Objekt und liefert kanonische Schlüssel (α→alpha, h_a→ha …).
   * cfg: { bezeichnung, felder: [erlaubte Schlüssel], labels?, winkelMax? }
   */
  function normalisiereMasse(masse, cfg) {
    if (!istObjekt(masse)) throw new Error('Die Maße müssen als Objekt übergeben werden, z. B. { a: 5, alpha: 60 }.');
    const out = {};
    for (const [roh, wert] of Object.entries(masse)) {
      if (wert === undefined || wert === null || wert === '') continue;
      const k = ALIASE[roh.trim()] ?? roh.trim();
      if (!cfg.felder.includes(k)) {
        throw new Error(`Für "${cfg.bezeichnung}" ist die Angabe "${roh}" nicht vorgesehen. Erlaubt sind: ${cfg.felder.join(', ')}.`);
      }
      const name = feldName(k, cfg.labels);
      const x = zahlAus(wert, name);
      if (x <= 0) throw new Error(`Der Wert für "${name}" muss größer als 0 sein.`);
      if (artFuerFeld(k) === 'winkel') {
        const max = (cfg.winkelMax && cfg.winkelMax[k]) || 180;
        if (x >= max) throw new Error(`${name} muss zwischen 0° und ${max}° liegen.`);
      }
      if (out[k] !== undefined && Math.abs(out[k] - x) > 1e-9) throw new Error(`Widersprüchliche Mehrfachangabe für ${name}.`);
      out[k] = x;
    }
    return out;
  }

  /**
   * Optionen prüfen. erweiterung: { erlaubt: [weitere Schlüssel], standard: { … } }
   * Standard: rundung 'zwischen', stellen 2, zwischenstellen 4, mehrdeutigErlaubt true (alle Lösungen).
   */
  function normalizeOptions(options = {}, erweiterung = {}) {
    if (!istObjekt(options)) throw new Error('Die Optionen müssen ein Objekt sein.');
    const erlaubt = [...BASIS_OPTIONEN, ...(erweiterung.erlaubt || [])];
    for (const key of Object.keys(options)) {
      if (!erlaubt.includes(key)) throw new Error(`Unbekannte Option "${key}".`);
    }
    const o = { ...(erweiterung.standard || {}), ...options };

    let einheit = { ...EINHEIT_DEFAULT };
    if (o.einheit !== undefined) {
      const e = o.einheit;
      if (!istObjekt(e)) throw new Error('Die Option "einheit" muss ein Objekt sein.');
      for (const k of Object.keys(e)) {
        if (!['laenge', 'flaeche', 'volumen', 'dichte'].includes(k)) throw new Error(`Unbekannte Einheit "einheit.${k}".`);
        if (typeof e[k] !== 'string' || e[k].length > 12) throw new Error(`Die Einheit "${k}" muss ein kurzer Text sein.`);
      }
      if (e.laenge !== undefined && !ALLOWED_UNITS.includes(e.laenge)) {
        throw new Error(`Unbekannte Längeneinheit "${e.laenge}". Erlaubt sind: mm, cm, dm, m, km oder eine leere Einheit.`);
      }
      einheit = { ...einheit, ...e };
      if (e.laenge !== undefined && e.flaeche === undefined) einheit.flaeche = e.laenge ? e.laenge + '²' : '';
      if (e.laenge !== undefined && e.volumen === undefined) einheit.volumen = e.laenge ? e.laenge + '³' : '';
      if (e.dichte !== undefined && !DICHTEEINHEITEN[e.dichte]) {
        throw new Error(`Unbekannte Dichteeinheit "${e.dichte}". Erlaubt sind: ${Object.keys(DICHTEEINHEITEN).join(', ')}.`);
      }
      if (e.dichte === undefined && e.laenge !== undefined) einheit.dichte = e.laenge === 'dm' ? 'kg/dm³' : e.laenge === 'm' ? 'kg/m³' : 'g/cm³';
    }
    einheit.masse = DICHTEEINHEITEN[einheit.dichte].masse;
    einheit.dichteVolumen = DICHTEEINHEITEN[einheit.dichte].laenge + '³';

    const ganz = (name, std, min, max) => {
      const w = o[name] === undefined ? std : o[name];
      if (!Number.isInteger(w) || w < min || w > max) throw new Error(`Die Option "${name}" muss eine ganze Zahl von ${min} bis ${max} sein.`);
      return w;
    };
    const stellen = ganz('stellen', 2, 0, 10);
    const zwischenstellen = ganz('zwischenstellen', 4, 0, 10);
    if (zwischenstellen < stellen) throw new Error('Die Option "zwischenstellen" darf nicht kleiner sein als "stellen".');

    const rundung = o.rundung === undefined ? 'zwischen' : o.rundung;
    if (!RUNDUNGSMODI.includes(rundung)) throw new Error(`Die Option "rundung" muss "${RUNDUNGSMODI.join('", "')}" sein.`);

    const bool = (name, std) => {
      if (o[name] === undefined) return std;
      if (typeof o[name] !== 'boolean') throw new Error(`Die Option "${name}" muss true oder false sein.`);
      return o[name];
    };

    const norm = {
      einheit, stellen, zwischenstellen, rundung,
      mehrdeutigErlaubt: bool('mehrdeutigErlaubt', true),
      given: bool('given', true),
      inlineStil: bool('inlineStil', false)
    };
    for (const k of erweiterung.erlaubt || []) if (o[k] !== undefined) norm[k] = o[k];
    return norm;
  }

  function validateVariants(masse, variants, typName) {
    const liste = variants.map(v => v.join(', ')).join('  oder  ');
    const vollstaendig = variants.filter(v => v.every(k => hatWert(masse[k])));
    // Eine Variante, die ganz in einer größeren (ebenfalls vollständigen) enthalten ist, zählt nicht extra.
    const passend = vollstaendig.filter(v => !vollstaendig.some(w => w.length > v.length && v.every(k => w.includes(k))));
    if (passend.length === 0) throw new Error(`Unvollständige Angaben für "${typName}". Erlaubt sind: ${liste}.`);
    if (passend.length > 1) throw new Error(`Die Angaben für "${typName}" sind überbestimmt. Bitte genau eine Variante verwenden: ${liste}.`);
    const gewaehlt = passend[0];
    const zuviel = Object.keys(masse).filter(k => hatWert(masse[k]) && !gewaehlt.includes(k));
    if (zuviel.length) throw new Error(`Die Angaben für "${typName}" sind überbestimmt (überzählig: ${zuviel.join(', ')}). Bitte genau eine Variante verwenden: ${liste}.`);
    pruefePositiv(Object.fromEntries(gewaehlt.map(k => [k, masse[k]])), typName);
    return gewaehlt;
  }

  /* ---------------------------------------------------------------- */
  /* Schritt-Bausteine (Format-Elemente)                               */
  /* ---------------------------------------------------------------- */
  const textSchritt = text => ({ typ: 'text', text });
  const abschnitt = (titel, elemente) => ({ titel, elemente });
  const eq = (links, zeilen, ergebnisHervorheben = false) => ({
    typ: 'gleichung',
    links,
    zeilen: zeilen.map((roh, i) => {
      const istZeile = roh !== null && typeof roh === 'object';
      return {
        operator: (istZeile && roh.operator) || '=',
        ausdruck: istZeile ? (roh.text ?? roh.ausdruck ?? '') : roh,
        ergebnis: Boolean(ergebnisHervorheben && i === zeilen.length - 1)
      };
    })
  });
  const mitErgebnis = elemente => elemente.map((el, i) => (el.typ !== 'gleichung' || i !== elemente.length - 1
    ? el
    : { ...el, zeilen: el.zeilen.map((z, j, arr) => ({ ...z, ergebnis: j === arr.length - 1 })) }));

  /* ---------------------------------------------------------------- */
  /* Rechenweg-Engine                                                  */
  /* ---------------------------------------------------------------- */
  const ZIELTITEL = { volumen: 'Volumen V', oberflaecheninhalt: 'Oberflächeninhalt A<sub>O</sub>', umfang: 'Umfang u', flaecheninhalt: 'Flächeninhalt A' };
  const TOKEN = /\{([A-Za-z0-9_]+)(?:\^([23]))?\}/g;
  const HOCH = { 2: '²', 3: '³' };
  const zeile = (operator, ausdruck, ergebnis = false) => ({ operator, ausdruck, ergebnis });

  function neuerRechenweg(opt) {
    const einh = opt.einheit;
    const zs = opt.rundung === 'zwischen' ? opt.zwischenstellen : opt.stellen; // Stellen für Zwischenwerte
    const q = Object.create(null);     // Größen
    const werte = Object.create(null); // verwendete Zahlenwerte
    const eintraege = [];
    const unit = art => einheitFuerArt(art, einh);

    const verfolgt = deps => new Proxy(werte, {
      get(t, k) {
        if (typeof k !== 'string') return undefined;
        if (!(k in t)) throw new Error(`Interner Fehler: Größe "${k}" ist noch nicht berechnet.`);
        deps.add(k);
        return t[k];
      }
    });
    const tokenKeys = tpl => { const out = []; String(tpl || '').replace(TOKEN, (m, k) => { out.push(k); return m; }); return out; };
    const pruefeKey = k => { if (!q[k]) throw new Error(`Interner Fehler: Größe "${k}" ist noch nicht definiert.`); };
    const klasse = k => (q[k].rolle === 'g' ? CSS_GEGEBEN : CSS_BERECHNET);
    const anzeige = k => fmtWert(q[k].wert, unit(q[k].art), q[k].ds);

    const symbolisch = tpl => String(tpl).replace(TOKEN, (m, k, e) => { pruefeKey(k); return span(klasse(k), q[k].sym + (e ? HOCH[e] : '')); });
    const eingesetzt = tpl => String(tpl).replace(TOKEN, (m, k, e) => {
      pruefeKey(k);
      const s = span(klasse(k), anzeige(k));
      return e ? `(${s})${HOCH[e]}` : s;
    });

    // Hilfswerte für freie Zwischenzeilen (Quadrate usw.), gezeigt mit Zwischenstellen
    const f = {
      zs,
      n: x => span(CSS_HILFS, fmtZahl(x, zs)),
      l: x => span(CSS_HILFS, fmtWert(x, unit('laenge'), zs)),
      fl: x => span(CSS_HILFS, fmtWert(x, unit('flaeche'), zs)),
      vo: x => span(CSS_HILFS, fmtWert(x, unit('volumen'), zs)),
      w: x => span(CSS_HILFS, fmtWert(x, '°', zs))
    };

    const verwendet = (roh, ziel) => {
      if (opt.rundung === 'exakt') return roh;
      return runde(roh, ziel || opt.rundung === 'durchgehend' ? opt.stellen : opt.zwischenstellen);
    };

    function registriere(key, art, sym, roh, ziel, deps, hilfs) {
      const ds = ziel ? opt.stellen : zs;
      const wert = verwendet(roh, ziel);
      q[key] = { wert, roh, art, sym, rolle: 'b', deps, ds, ziel, hilfs: !!hilfs, inMasse: true };
      werte[key] = wert;
      return q[key];
    }

    function ergebnisZeile(key, roh) {
      const g = q[key];
      return zeile(gerundet(roh, g.ds) ? '≈' : '=', fmtWert(g.wert, unit(g.art), g.ds), g.ziel);
    }

    function linksFuer(key) {
      return q[key].ziel ? q[key].sym : span(CSS_BERECHNET, q[key].sym);
    }

    /** Gegebene Größe. o: { art, sym, eingabe (Schlüssel in `gegeben`), inMasse } */
    function gegeben(key, wert, o = {}) {
      if (q[key]) throw new Error(`Interner Fehler: Größe "${key}" doppelt definiert.`);
      q[key] = {
        wert, roh: wert, art: o.art || artFuerFeld(key), sym: o.sym ?? SYMBOLE[key] ?? key, rolle: 'g',
        deps: new Set(), ds: 10, ziel: !!o.ziel, hilfs: false, inMasse: o.inMasse !== false, eingabe: o.eingabe || key
      };
      werte[key] = wert;
    }

    /** Abgeleitete Größe. spec: { abschnitt, text, formel, fn, art, sym, ziel, hilfs, zwischen, ohneEinges, nurErgebnis, pruefe, fehler } */
    function def(key, spec) {
      if (q[key]) throw new Error(`Interner Fehler: Größe "${key}" doppelt definiert.`);
      const art = spec.art || 'laenge';
      const sym = spec.sym ?? SYMBOLE[key] ?? key;
      const deps = new Set(tokenKeys(spec.formel));
      deps.forEach(pruefeKey);
      const v = verfolgt(deps);
      if (spec.pruefe) {
        const meldung = spec.pruefe(v);
        if (meldung) throw new Error(meldung);
      }
      const roh = bereinige(spec.fn(v));
      if (!Number.isFinite(roh)) throw new Error(spec.fehler || `Die Größe ${plain(sym)} lässt sich mit diesen Angaben nicht berechnen.`);
      const g = registriere(key, art, sym, roh, !!spec.ziel, deps, spec.hilfs);

      const ergZ = ergebnisZeile(key, roh);
      const zeilen = [];
      let kurzZeilen;
      if (spec.nurErgebnis) {
        zeilen.push(ergZ);
        kurzZeilen = [ergZ];
      } else {
        zeilen.push(zeile('=', symbolisch(spec.formel)));
        if (!spec.ohneEinges) zeilen.push(zeile('=', eingesetzt(spec.formel)));
        if (spec.zwischen) {
          for (const z of spec.zwischen(v, f)) zeilen.push(typeof z === 'string' ? zeile('=', z) : zeile(z.operator || '=', z.ausdruck));
        }
        zeilen.push(ergZ);
        kurzZeilen = [zeile('=', spec.ohneEinges ? symbolisch(spec.formel) : eingesetzt(spec.formel)), ergZ];
      }
      const elemente = [];
      if (spec.text) elemente.push(textSchritt(spec.text));
      elemente.push({ typ: 'gleichung', links: linksFuer(key), zeilen });
      eintraege.push({
        typ: 'def', key, abschnitt: spec.abschnitt, elemente,
        kurz: { typ: 'gleichung', links: linksFuer(key), zeilen: kurzZeilen }
      });
      return g;
    }

    /**
     * Winkel über Umkehrfunktion. spec: { abschnitt, text, fkt: 'sin'|'cos'|'tan', formel (Verhältnis),
     *   q(v) (Verhältnis), umrechnung?: { text: '180° − ', f: w => 180 - w }, links?: 'tan(180° − §)' (§ = Winkel), sym, hilfs, fehler }
     */
    function defWinkel(key, spec) {
      if (q[key]) throw new Error(`Interner Fehler: Größe "${key}" doppelt definiert.`);
      const sym = spec.sym ?? SYMBOLE[key] ?? key;
      const deps = new Set(tokenKeys(spec.formel));
      deps.forEach(pruefeKey);
      const v = verfolgt(deps);
      const fehlerText = spec.fehler || `Der Winkel ${plain(sym)} lässt sich mit diesen Angaben nicht berechnen.`;
      const qRoh = bereinige(spec.q(v));
      if (!Number.isFinite(qRoh)) throw new Error(fehlerText);
      // Das Verhältnis in sin⁻¹/cos⁻¹/tan⁻¹ wird mit mindestens 4 Stellen gerundet (auch bei 'durchgehend'):
      // Zwei Stellen würden den Winkel um bis zu etwa 0,6° verfälschen.
      // Liegt das Verhältnis nahe bei ±1 (Winkel nahe 90° bzw. 0°/180°), ist die Umkehrfunktion sehr empfindlich:
      // dann werden 7 Stellen verwendet, sonst würde z. B. sin(89,5°) = 0,99996 zu 1 und der Winkel zu 90°.
      let qz = Math.max(zs, 4);
      if (spec.fkt !== 'tan' && Math.abs(qRoh) > 0.999 && Math.abs(qRoh) <= 1 + 1e-9) qz = Math.max(qz, 7);
      const qWert = opt.rundung === 'exakt' ? qRoh : runde(qRoh, qz);
      if (spec.fkt !== 'tan' && Math.abs(qWert) > 1 + 1e-9) {
        throw new Error(opt.rundung === 'exakt' ? fehlerText
          : `${fehlerText} Durch das Runden der Zwischenwerte wird ein Verhältnis größer als 1 benötigt; wähle mehr Nachkommastellen oder den Rundungsmodus „zwischen“ bzw. „exakt“.`);
      }
      const umkehr = { sin: Math.asin, cos: Math.acos, tan: Math.atan }[spec.fkt];
      const w0 = umkehr(spec.fkt === 'tan' ? qWert : Math.max(-1, Math.min(1, qWert))) * RAD_TO_DEG;
      const roh = bereinige(spec.umrechnung ? spec.umrechnung.f(w0) : w0);
      const g = registriere(key, 'winkel', sym, roh, false, deps, spec.hilfs);

      const qText = fmtZahl(qWert, qz);
      const qOp = gerundet(qRoh, qz) ? '≈' : '=';
      const selbst = linksFuer(key);
      const links1 = (spec.links || `${spec.fkt}(§)`).replace('§', selbst);
      const praefix = spec.umrechnung ? spec.umrechnung.text : '';
      const ergZ = ergebnisZeile(key, roh);
      const elemente = [];
      if (spec.text) elemente.push(textSchritt(spec.text));
      elemente.push({
        typ: 'gleichung', links: links1,
        zeilen: [zeile('=', symbolisch(spec.formel)), zeile('=', eingesetzt(spec.formel)), zeile(qOp, qText)]
      });
      elemente.push({
        typ: 'gleichung', links: selbst,
        zeilen: [zeile('=', `${praefix}${spec.fkt}⁻¹(${qText})`), ergZ]
      });
      eintraege.push({
        typ: 'def', key, abschnitt: spec.abschnitt, elemente,
        kurz: { typ: 'gleichung', links: selbst, zeilen: [zeile('=', `${praefix}${spec.fkt}⁻¹(${eingesetzt(spec.formel)})`), ergZ] }
      });
      return g;
    }

    /** Fremder Rechenweg (z. B. Grundfläche eines Prismas aus dem Dreieck-/Viereck-Solver). */
    function block(b) {
      for (const [key, w] of Object.entries(b.werte)) {
        (b.deps || []).forEach(pruefeKey);
        q[key] = { wert: w.wert, roh: w.wert, art: w.art, sym: w.sym, rolle: 'b', deps: new Set(b.deps || []), ds: w.ds !== undefined ? w.ds : opt.stellen, ziel: false, hilfs: !!w.hilfs, inMasse: true };
        werte[key] = w.wert;
      }
      eintraege.push({ typ: 'block', keys: Object.keys(b.werte), sektionen: b.sektionen, kurzSektionen: b.kurzSektionen, kurzText: b.kurzText || {} });
    }

    function vorfahren(keys) {
      const menge = new Set();
      const besuche = k => {
        if (menge.has(k) || !q[k]) return;
        menge.add(k);
        q[k].deps.forEach(besuche);
      };
      keys.forEach(besuche);
      return menge;
    }

    function schritte() {
      const out = [];
      for (const e of eintraege) {
        if (e.typ === 'block') { out.push(...e.sektionen); continue; }
        const letzte = out[out.length - 1];
        const titel = e.abschnitt || (letzte && letzte.titel) || `Größe ${plain(q[e.key].sym)}`;
        if (letzte && letzte.titel === titel) letzte.elemente.push(...e.elemente);
        else out.push({ titel, elemente: [...e.elemente] });
      }
      return out;
    }

    function kurz(ziele) {
      const noetig = vorfahren(ziele);
      const vor = [];
      const zielSektionen = [];
      const bloecke = [];
      const text = {};
      const textAusSektionen = (key, sektionen) => {
        const sym = plain(q[key] && q[key].sym);
        for (const sec of sektionen || []) {
          for (const el of sec.elemente || []) {
            if (el.typ !== 'gleichung') continue;
            if (sym && plain(el.links) !== sym) continue;
            const zl = el.zeilen || [];
            return `${el.links} ${zl.map((z, i) => (i ? `${z.operator} ` : '= ') + z.ausdruck).join(' ')}`;
          }
        }
        return `${q[key] && q[key].sym ? q[key].sym : key} = berechnet`;
      };
      for (const e of eintraege) {
        if (e.typ === 'block') {
          Object.assign(text, e.kurzText);
          const blockKurz = typeof e.kurzSektionen === 'function' ? e.kurzSektionen(noetig) : e.kurzSektionen;
          for (const key of e.keys) if (!text[key]) text[key] = textAusSektionen(key, blockKurz);
          if (e.keys.some(k => noetig.has(k))) bloecke.push(...blockKurz);
          continue;
        }
        if (q[e.key].rolle === 'g') continue;
        const zl = e.kurz.zeilen;
        text[e.key] = `${e.kurz.links} ${zl.map((z, i) => (i ? `${z.operator} ` : '= ') + z.ausdruck).join(' ')}`;
        if (!noetig.has(e.key)) continue;
        if (q[e.key].ziel) {
          zielSektionen.push({ titel: ZIELTITEL[e.key] || e.abschnitt || `Größe ${plain(q[e.key].sym)}`, elemente: [{ ...e.kurz, zeilen: zl.map((z, i) => ({ ...z, ergebnis: i === zl.length - 1 })) }] });
        } else {
          vor.push(e.kurz);
        }
      }
      const sektionen = [...bloecke];
      if (vor.length) sektionen.push({ titel: 'Benötigte Größen', elemente: vor });
      sektionen.push(...zielSektionen);
      return { sektionen, text };
    }

    function masse(ziele = []) {
      const out = {};
      for (const k of Object.keys(q)) {
        if (ziele.includes(k) || q[k].ziel || q[k].hilfs || !q[k].inMasse) continue;
        out[k] = q[k].wert;
      }
      return out;
    }

    function gegebenMap() {
      const out = {};
      for (const k of Object.keys(q)) if (q[k].rolle === 'g') out[q[k].eingabe || k] = q[k].wert;
      return out;
    }
    function gegebenInfo() {
      const out = {};
      for (const k of Object.keys(q)) if (q[k].rolle === 'g') out[q[k].eingabe || k] = { sym: q[k].sym, art: q[k].art };
      return out;
    }

    /** Fertiges Ergebnisobjekt. p: { figur, typ, bezeichnung, ziele, extra, hinweise, gegeben? } */
    function ergebnis(p) {
      const sch = schritte();
      const k = kurz(p.kurzZiele || p.ziele);
      const geg = p.gegeben || gegebenMap();
      const info = { ...gegebenInfo(), ...(p.gegebenInfo || {}) };
      const htmlOpt = { einheit: einh, stellen: opt.stellen, given: opt.given, inlineStil: opt.inlineStil, gegebenInfo: info };
      const kennzahlen = {};
      for (const z of p.ziele) if (q[z]) kennzahlen[z] = q[z].wert;
      return buildResult({
        figur: p.figur, typ: p.typ, bezeichnung: p.bezeichnung, einheit: einh,
        rundung: { modus: opt.rundung, stellen: opt.stellen, zwischenstellen: opt.zwischenstellen },
        gegeben: geg, masse: { ...(p.masseZusatz || {}), ...masse(p.ziele) }, kennzahlen,
        schritte: sch, kurzschritte: k.sektionen,
        html: schritteZuHtml(p.typ, p.bezeichnung, geg, sch, htmlOpt),
        kurzHtml: schritteZuHtml(p.typ, p.bezeichnung, geg, k.sektionen, { ...htmlOpt, titel: 'Kurzlösungsweg' }),
        kurzLoesungsweg: k.text,
        hinweise: p.hinweise || [],
        extra: p.extra
      });
    }

    return {
      gegeben, def, defWinkel, block, f, zs,
      hat: k => !!q[k], wert: k => q[k] && q[k].wert,
      vorfahren, schritte, kurz, masse, ergebnis,
      kosten: keys => [...vorfahren(keys)].filter(k => q[k].rolle !== 'g').length
    };
  }

  // Abhängigkeit zur Laufzeit holen (Browser: vorher laden; Node: require).
  function braucht(name, datei) {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    if (!g[name] && typeof require === 'function') { try { require(datei); } catch (e) { /* Meldung unten */ } }
    if (!g[name]) throw new Error(`${name} nicht gefunden. Bitte ${String(datei).replace('./', '')} laden.`);
    return g[name];
  }

  /* ---------------------------------------------------------------- */
  /* HTML                                                              */
  /* ---------------------------------------------------------------- */
  const INLINE_STILE = {
    lw: 'font-size:1.15em;margin:0 0 .5em', sec: 'margin:.8em 0', st: 'margin:.3em 0',
    eq: 'border-collapse:collapse;margin:.3em 0', l: 'text-align:right;padding-right:.4em;white-space:nowrap',
    res: 'font-weight:700', kg: 'color:#1d4ed8', ks: 'color:#b91c1c', kh: 'color:#15803d'
  };

  // Aufruf: schritteZuHtml(typ, gegeben, schritte, optionen) oder schritteZuHtml(typ, bezeichnung, gegeben, schritte, optionen)
  function schritteZuHtml(typ, ...rest) {
    let bezeichnung, gegeben, schritte, optionen;
    if (typeof rest[0] === 'string') [bezeichnung, gegeben, schritte, optionen = {}] = rest;
    else { [gegeben, schritte, optionen = {}] = rest; bezeichnung = optionen.bezeichnung || typ; }
    const einheit = optionen.einheit || EINHEIT_DEFAULT;
    const info = optionen.gegebenInfo || {};

    const gegebenText = Object.entries(gegeben || {}).map(([k, v]) => {
      const art = (info[k] && info[k].art) || artFuerFeld(k);
      const sym = (info[k] && info[k].sym) ?? SYMBOLE[k] ?? k;
      const wert = typeof v === 'number' ? fmtWert(v, einheitFuerArt(art, einheit), 10) : String(v);
      return `${span(CSS_GEGEBEN, sym)} = ${span(CSS_GEGEBEN, wert)}`;
    }).join(', ');

    const body = (schritte || []).map(sec => {
      const inhalt = (sec.elemente || []).map(el => {
        if (el.typ === 'text') return `<p class="st">${el.text}</p>`;
        if (el.typ === 'gleichung') {
          const rows = el.zeilen.map((z, i) => {
            const rhs = z.ergebnis ? `<span class="${CSS_ERGEBNIS}">${z.ausdruck}</span>` : z.ausdruck;
            return `<tr><td class="l">${i === 0 ? el.links : ''}</td><td>${z.operator}</td><td>${rhs}</td></tr>`;
          }).join('');
          return `<table class="eq">${rows}</table>`;
        }
        throw new Error(`Unbekanntes Element "${el.typ}" im Lösungsweg.`);
      }).join('');
      return `<section class="sec"><h3>${sec.titel}</h3>${inhalt}</section>`;
    }).join('');

    const block = (gegebenText && optionen.given !== false) ? `<p class="st">Gegeben: ${gegebenText}</p>` : '';
    const html = `<h2 class="lw">${optionen.titel || 'Lösungsweg'} – ${bezeichnung}</h2>${block}${body}`;
    if (!optionen.inlineStil) return html;
    return html.replace(/ class="(lw|sec|st|eq|l|res|kg|ks|kh)"/g, (m, c) => `${m} style="${INLINE_STILE[c]}"`);
  }

  /* ---------------------------------------------------------------- */
  /* Ergebnisobjekt                                                    */
  /* ---------------------------------------------------------------- */
  function buildResult(p) {
    if (!p.figur) throw new Error('buildResult: "figur" ist Pflichtfeld.');
    const typ = p.typ || p.figur;
    const r = {
      figur: p.figur, typ, [p.figur]: typ,
      bezeichnung: p.bezeichnung, einheit: p.einheit, rundung: p.rundung,
      gegeben: { ...p.gegeben }, masse: { ...p.masse }
    };
    for (const [k, v] of Object.entries(p.kennzahlen || {})) if (hatWert(v)) r[k] = v;
    Object.assign(r, {
      hinweise: p.hinweise || [],
      schritte: p.schritte, kurzschritte: p.kurzschritte || [],
      html: p.html, kurzHtml: p.kurzHtml || '', kurzLoesungsweg: p.kurzLoesungsweg || {}
    }, p.extra || {});
    return r;
  }

  // Alle Lösungen: oberste Ebene = erste Lösung + Kennung; `loesungen` enthält immer alle (auch bei nur einer).
  function buildSolutionSet(loesungen) {
    if (!Array.isArray(loesungen) || loesungen.length === 0) throw new Error('Es muss mindestens eine Lösung vorhanden sein.');
    const alle = loesungen.map((l, i) => ({ ...l, loesungsnummer: i + 1 }));
    return { ...alle[0], eindeutig: alle.length === 1, anzahlLoesungen: alle.length, loesungen: alle };
  }

  return {
    DEG_TO_RAD, RAD_TO_DEG, ALLOWED_UNITS, EINHEIT_DEFAULT, RUNDUNGSMODI, BASIS_OPTIONEN,
    CSS_GEGEBEN, CSS_BERECHNET, CSS_HILFS, CSS_ERGEBNIS, SYMBOLE, FELDER, ALIASE, DICHTEEINHEITEN, LAENGE_IN_M,
    bereinige, runde, gerundet, fmtZahl, fmtWert, hatWert, istObjekt, plain, pruefePositiv,
    artFuerFeld, einheitFuerArt, feldName, zahlAus,
    normalisiereMasse, normalizeOptions, validateVariants,
    eq, textSchritt, abschnitt, mitErgebnis,
    neuerRechenweg, schritteZuHtml, buildResult, buildSolutionSet, braucht
  };
});
