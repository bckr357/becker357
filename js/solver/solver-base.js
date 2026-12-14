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
  const BASIS_OPTIONEN = ['loesungFuer', 'einheit', 'stellen', 'zwischenstellen', 'rundung', 'given', 'inlineStil', 'mehrdeutigErlaubt', 'formelsatz'];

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
    s: ['Länge s', 'laenge'], r: ['Radius r', 'laenge'], R: ['Radius R', 'laenge'], u: ['Umfang u', 'laenge'], A: ['Flächeninhalt A', 'flaeche'],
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
      inlineStil: bool('inlineStil', false),
      formelsatz: o.formelsatz === undefined ? 'html' : o.formelsatz
    };
    if (!['html', 'tex'].includes(norm.formelsatz)) throw new Error('Die Option "formelsatz" muss "html" oder "tex" sein.');
    for (const k of erweiterung.erlaubt || []) if (o[k] !== undefined) norm[k] = o[k];
    if (o.loesungFuer !== undefined) {
      if (!Array.isArray(o.loesungFuer) || !o.loesungFuer.length || o.loesungFuer.some(k => typeof k !== 'string')) {
        throw new Error('loesungFuer muss eine nicht leere Liste von Größen sein.');
      }
      norm.loesungFuer = o.loesungFuer;
    }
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

    // Äquivalenzumformung: Vorlagen mit {größe} (Symbol bzw. eingesetzter Wert) und [[größe]] (gesuchte Größe, bleibt Symbol)
    const WEGTOKEN = /\{([A-Za-z0-9_]+)(?:\^([23]))?\}|\[\[([A-Za-z0-9_]+)\]\]/g;
    const wegSym = tpl => String(tpl).replace(WEGTOKEN, (m, k, e, u) => {
      const key = k || u; pruefeKey(key);
      return span(klasse(key), q[key].sym + (k && e ? HOCH[e] : ''));
    });
    const wegNum = tpl => String(tpl).replace(WEGTOKEN, (m, k, e, u) => {
      if (u) { pruefeKey(u); return span(klasse(u), q[u].sym); }
      pruefeKey(k);
      const s = span(klasse(k), anzeige(k));
      return e ? `(${s})${HOCH[e]}` : s;
    });
    /** Zeilen des Ansatzes und der Umformungen. weg = [{ l, r, umf?, op? }, …]: Zeile 1 ist der Ansatz (erst mit Symbolen, dann mit Werten). */
    function wegZeilen(weg) {
      const out = [{ links: wegSym(weg[0].l), operator: '=', ausdruck: wegSym(weg[0].r), ergebnis: false }];
      for (const r of weg) {
        out.push({ links: wegNum(r.l), operator: r.op || '=', ausdruck: wegNum(r.r), ergebnis: false, ...(r.umf ? { umformung: wegNum(r.umf) } : {}) });
      }
      return out;
    }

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

    // Die Auswahl ändert die Hervorhebung, nicht den Rechenwert oder die Rundung.
    const istZiel = key => opt.loesungFuer ? opt.loesungFuer.includes(key) : q[key].ziel;
    function ergebnisZeile(key, roh) {
      const g = q[key];
      return zeile(gerundet(roh, g.ds) ? '≈' : '=', fmtWert(g.wert, unit(g.art), g.ds), istZiel(key));
    }

    function linksFuer(key) {
      return istZiel(key) ? q[key].sym : span(CSS_BERECHNET, q[key].sym);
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

    /** Abgeleitete Größe. spec: { abschnitt, text, formel, fn, art, sym, ziel, hilfs, zwischen, ohneEinges, nurErgebnis, pruefe, fehler,
     *   weg?: [{ l, r, umf? }] (Ansatz + Äquivalenzumformungen im ausführlichen Weg; die aufgelöste Zeile folgt automatisch aus formel) } */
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
        if (spec.weg && spec.weg.length) {
          // Ansatz, Äquivalenzumformungen, aufgelöste Gleichung (mit eingesetzten Werten)
          zeilen.push(...wegZeilen(spec.weg));
          zeilen.push({ links: linksFuer(key), operator: '=', ausdruck: eingesetzt(spec.formel), ergebnis: false });
        } else {
          zeilen.push(zeile('=', symbolisch(spec.formel)));
          if (!spec.ohneEinges) zeilen.push(zeile('=', eingesetzt(spec.formel)));
        }
        if (spec.zwischen) {
          for (const z of spec.zwischen(v, f)) zeilen.push(typeof z === 'string' ? zeile('=', z) : zeile(z.operator || '=', z.ausdruck));
        }
        zeilen.push(spec.weg && spec.weg.length ? { ...ergZ, links: '' } : ergZ);
        kurzZeilen = [zeile('=', spec.ohneEinges ? symbolisch(spec.formel) : eingesetzt(spec.formel)), ergZ];
        if (spec.kurzMitFormel && !spec.ohneEinges) kurzZeilen.unshift(zeile('=', symbolisch(spec.formel)));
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
     *   q(v) (Verhältnis), umrechnung?: { text: '180° − ', f: w => 180 - w, umf? }, links?: 'tan(180° − §)' (§ = Winkel), weg? (Ansatz wie bei def), sym, hilfs, fehler }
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

      // Ausführlich als Äquivalenzumformung: Ansatz → Werte einsetzen → Umkehrfunktion anwenden
      const inv = `${spec.fkt}⁻¹`;
      const zeilen = [];
      if (spec.weg && spec.weg.length) {
        zeilen.push(...wegZeilen(spec.weg));
        zeilen.push({ links: links1, operator: '=', ausdruck: eingesetzt(spec.formel), ergebnis: false });
      } else {
        zeilen.push({ links: links1, operator: '=', ausdruck: symbolisch(spec.formel), ergebnis: false });
        zeilen.push({ links: links1, operator: '=', ausdruck: eingesetzt(spec.formel), ergebnis: false });
      }
      const innen = spec.links ? (/^[A-Za-z]+\((.*)\)$/.exec(spec.links) || [])[1] : null; // z. B. '§/2' oder '180° − §'
      const nebenwinkel = !innen && spec.umrechnung;
      zeilen.push({ links: links1, operator: qOp, ausdruck: qText, ergebnis: false, umformung: nebenwinkel ? `${inv} (Nebenwinkel)` : inv });
      if (innen) {
        const links2 = innen.replace('§', selbst);
        zeilen.push({ links: links2, operator: '=', ausdruck: `${inv}(${qText})`, ergebnis: false, umformung: spec.umrechnung && spec.umrechnung.umf ? spec.umrechnung.umf : 'umstellen' });
        zeilen.push({ links: selbst, operator: '=', ausdruck: `${praefix}${inv}(${qText})`, ergebnis: false });
        zeilen.push({ ...ergZ, links: '' });
      } else if (praefix) {
        zeilen.push({ links: selbst, operator: '=', ausdruck: `${praefix}${inv}(${qText})`, ergebnis: false });
        zeilen.push({ ...ergZ, links: '' });
      } else {
        zeilen.push({ ...ergZ, links: selbst });
      }
      elemente.push({ typ: 'gleichung', links: links1, zeilen });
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

    function schritte(noetig) {
      const out = [];
      for (const e of eintraege) {
        if (e.typ === 'block') {
          if (!noetig || e.keys.some(k => noetig.has(k))) out.push(...e.sektionen);
          continue;
        }
        if (noetig && !noetig.has(e.key)) continue;
        const letzte = out[out.length - 1];
        const titel = (noetig && ZIELTITEL[e.key]) || e.abschnitt || (letzte && letzte.titel) || `Größe ${plain(q[e.key].sym)}`;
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
        if (istZiel(e.key)) {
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
      const auswahl = opt.loesungFuer;
      if (auswahl && auswahl.some(key => !Object.hasOwn(q, key))) {
        throw new Error('Das gewählte Lösungsziel ist für diese Figur nicht verfügbar.');
      }
      const noetig = auswahl && vorfahren(auswahl);
      const sch = schritte(noetig);
      const k = kurz(auswahl || p.kurzZiele || p.ziele);
      const geg = p.gegeben || gegebenMap();
      const info = { ...gegebenInfo(), ...(p.gegebenInfo || {}) };
      const htmlOpt = { einheit: einh, stellen: opt.stellen, given: opt.given, inlineStil: opt.inlineStil, formelsatz: opt.formelsatz, gegebenInfo: info };
      const kennzahlen = {};
      const masswerte = { ...(p.masseZusatz || {}), ...masse(p.ziele) };
      for (const z of p.ziele) if (q[z]) kennzahlen[z] = q[z].wert;
      const groessen = Object.entries({ ...masswerte, ...kennzahlen }).map(([schluessel, wert]) => {
        const g = q[schluessel];
        const eingabe = g?.eingabe || schluessel;
        const meta = p.groessenZusatz?.[schluessel] || info[eingabe];
        const art = g?.art || meta?.art || artFuerFeld(schluessel);
        return {
          schluessel, wert, art, einheit: einheitFuerArt(art, einh),
          symbol: g?.sym || meta?.symbol || meta?.sym || SYMBOLE[schluessel] || schluessel,
          bezeichnung: meta?.bezeichnung || feldName(eingabe, p.labels),
          gegeben: Object.hasOwn(geg, eingabe), ziel: auswahl ? auswahl.includes(schluessel) : Object.hasOwn(kennzahlen, schluessel),
          ...(noetig && { benoetigt: noetig.has(schluessel) })
        };
      });
      return buildResult({
        figur: p.figur, typ: p.typ, bezeichnung: p.bezeichnung, einheit: einh,
        rundung: { modus: opt.rundung, stellen: opt.stellen, zwischenstellen: opt.zwischenstellen },
        gegeben: geg, masse: masswerte, kennzahlen, groessen,
        schritte: sch, kurzschritte: k.sektionen,
        html: schritteZuHtml(p.typ, p.bezeichnung, geg, sch, htmlOpt),
        kurzHtml: schritteZuHtml(p.typ, p.bezeichnung, geg, k.sektionen, { ...htmlOpt, titel: 'Kurzlösungsweg' }),
        kurzLoesungsweg: opt.formelsatz === 'tex' ? Object.fromEntries(Object.entries(k.text).map(([key, t]) => [key, texKurzzeile(t)])) : k.text,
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
  /* TeX-Satz (Option formelsatz: 'tex')                               */
  /* ---------------------------------------------------------------- */
  // Wandelt die HTML-Formelzeilen der Solver (span-Klassen, <sub>, Unicode-Zeichen, „:“ als Bruch) in TeX für MathJax um.
  // Gelingt die Umwandlung einer Zelle nicht, bleibt sie unverändert als HTML stehen.
  const TEX_GRIECHISCH = { 'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta', 'ε': '\\varepsilon', 'ψ': '\\psi', 'φ': '\\varphi', 'ρ': '\\rho', 'π': '\\pi', 'θ': '\\theta', 'λ': '\\lambda', 'σ': '\\sigma', 'ω': '\\omega', 'Δ': '\\Delta' };
  const TEX_BRUCH = { '½': '\\frac{1}{2}', '⅓': '\\frac{1}{3}', '⅔': '\\frac{2}{3}', '¼': '\\frac{1}{4}', '¾': '\\frac{3}{4}' };
  const TEX_EINHEIT = /^(?:(?:mm|cm|dm|m|km)[²³]?|(?:g|kg|t)(?:\/(?:cm|dm|m)³)?)$/;
  const TEX_FKT = ['sin', 'cos', 'tan'];

  function texBaum(html) {
    const wurzel = { kinder: [] };
    const stack = [wurzel];
    const re = /<span class="([^"]+)">|<\/span>|<sub>|<\/sub>|<[^>]*>|[^<]+/g;
    let m;
    while ((m = re.exec(html))) {
      const t = m[0];
      const oben = stack[stack.length - 1];
      if (m[1]) { const n = { typ: 'span', klasse: m[1], kinder: [] }; oben.kinder.push(n); stack.push(n); }
      else if (t === '<sub>') { const n = { typ: 'sub', kinder: [] }; oben.kinder.push(n); stack.push(n); }
      else if (t === '</span>' || t === '</sub>') { if (stack.length < 2) throw new Error('tex'); stack.pop(); }
      else if (t[0] === '<') throw new Error('tex');
      else oben.kinder.push({ typ: 'text', text: t });
    }
    if (stack.length !== 1) throw new Error('tex');
    return wurzel;
  }

  function texEinheit(u) {
    const exp = /[²³]$/.test(u) ? (u.endsWith('²') ? '2' : '3') : '';
    const basis = u.replace(/[²³]$/, '');
    return `\\mathrm{${basis}}${exp ? `^{${exp}}` : ''}`;
  }

  function texTokens(knoten, umf, out) {
    for (const k of knoten) {
      if (k.typ === 'span') {
        out.push({ t: 'a', tex: `\\class{${k.klasse}}{${texAusKnoten(k.kinder, umf)}}` });
      } else if (k.typ === 'sub') {
        const roh = k.kinder.map(x => { if (x.typ !== 'text') throw new Error('tex'); return x.text; }).join('');
        if (!/^[A-Za-z0-9]+$/.test(roh)) throw new Error('tex');
        out.push({ t: 'sub', tex: roh.length > 1 && /[A-Za-z]{2,}/.test(roh) ? `\\mathrm{${roh}}` : roh });
      } else {
        texText(k.text, umf, out);
      }
    }
    return out;
  }

  function texText(text, umf, out) {
    let i = 0;
    while (i < text.length) {
      const c = text[i];
      const rest = text.slice(i);
      let m;
      if (/\s/.test(c)) { i++; continue; }
      if ((m = /^\d+(?:,\d+)?/.exec(rest))) {
        let tex = m[0].replace(',', '{,}');
        i += m[0].length;
        const nach = text.slice(i);
        let u;
        if (nach[0] === '°') { tex += '^{\\circ}'; i++; }
        else if ((u = /^\u00A0([a-z]+(?:\/[a-z]+)?[²³]?)/.exec(nach)) && TEX_EINHEIT.test(u[1])) { tex += `\\,${texEinheit(u[1])}`; i += u[0].length; }
        out.push({ t: 'a', tex, zahl: true });
        continue;
      }
      if ((m = /^[A-Za-z]+/.exec(rest))) {
        const w = m[0];
        if (TEX_FKT.includes(w)) { out.push({ t: 'fn', name: w }); i += w.length; continue; }
        if (umf && w.length >= 4) { out.push({ t: 'a', tex: `\\text{${w}}` }); i += w.length; continue; }
        out.push({ t: 'a', tex: w[0], buchstabe: true });
        i += 1;
        continue;
      }
      if (TEX_GRIECHISCH[c]) { out.push({ t: 'a', tex: TEX_GRIECHISCH[c], buchstabe: true }); i++; continue; }
      if (TEX_BRUCH[c]) { out.push({ t: 'a', tex: TEX_BRUCH[c] }); i++; continue; }
      if (c === '∠') { out.push({ t: 'a', tex: '\\angle', buchstabe: true }); i++; continue; }
      if (c === '²' || c === '³') { out.push({ t: 'sup', tex: c === '²' ? '2' : '3' }); i++; continue; }
      if (rest.startsWith('⁻¹')) { out.push({ t: 'sup', tex: '-1' }); i += 2; continue; }
      if (c === '°') { out.push({ t: 'sup', tex: '\\circ' }); i++; continue; }
      if (c >= '₀' && c <= '₉') { out.push({ t: 'sub', tex: String(c.charCodeAt(0) - 0x2080) }); i++; continue; }
      if ('·:/+−-'.includes(c)) { out.push({ t: 'op', v: c === '-' ? '−' : c }); i++; continue; }
      if (c === '=' || c === '≈') { out.push({ t: 'rel', v: c }); i++; continue; }
      if (c === '(' || c === ')') { out.push({ t: c }); i++; continue; }
      if (c === '√') { out.push({ t: 'sqrt' }); i++; continue; }
      throw new Error('tex');
    }
    return out;
  }

  function texParse(tokens, umf) {
    let p = 0;
    const peek = () => tokens[p];
    const next = () => tokens[p++];
    const istOp = (t, ...vs) => t && t.t === 'op' && vs.includes(t.v);

    function gruppe() {
      if (!peek() || peek().t !== '(') throw new Error('tex');
      next();
      const innen = summe();
      if (!peek() || peek().t !== ')') throw new Error('tex');
      next();
      return { tex: `\\left(${innen.tex}\\right)`, innen: innen.tex };
    }
    function faktor() {
      const t = next();
      if (!t) throw new Error('tex');
      let f;
      if (t.t === 'sqrt') {
        if (peek() && peek().t === '(') f = { tex: `\\sqrt{${gruppe().innen}}` };
        else if (umf) f = { tex: '\\sqrt{\\,\\,\\,}' };
        else throw new Error('tex');
      } else if (t.t === '(') {
        p--;
        f = gruppe();
      } else if (t.t === 'fn') {
        let sup = '';
        while (peek() && peek().t === 'sup') sup += `^{${next().tex}}`;
        if (peek() && peek().t === '(') f = { tex: `\\${t.name}${sup}${gruppe().tex}` };
        else if (umf) f = { tex: `\\${t.name}${sup}` };
        else throw new Error('tex');
      } else if (t.t === 'a') {
        f = { tex: t.tex, buchstabe: !!t.buchstabe };
      } else throw new Error('tex');
      while (peek() && (peek().t === 'sup' || peek().t === 'sub')) {
        const x = next();
        f = { tex: `${f.tex}${x.t === 'sup' ? '^' : '_'}{${x.tex}}` };
      }
      return f;
    }
    function term() {
      let f;
      if (istOp(peek(), '−')) { next(); f = { tex: `-${faktor().tex}` }; } else f = faktor();
      for (;;) {
        const t = peek();
        if (istOp(t, '·')) { next(); f = { tex: `${f.tex}\\cdot ${faktor().tex}` }; }
        else if (istOp(t, ':', '/')) {
          next();
          const g = faktor();
          f = umf ? { tex: `${f.tex}\\mathbin{:}${g.tex}` } : { tex: `\\frac{${f.innen ?? f.tex}}{${g.innen ?? g.tex}}` };
        } else if (t && t.t === 'a' && t.buchstabe) { f = { tex: `${f.tex} ${faktor().tex}` }; }
        else break;
      }
      return f;
    }
    function summe() {
      let r;
      if (umf && istOp(peek(), '·', ':', '+', '−', '/')) {
        const op = next().v;
        const tex = { '·': '\\cdot\\,', ':': ':\\,', '/': '/\\,', '+': '+\\,', '−': '-' }[op];
        if (!peek()) return { tex: tex.replace(/\\,$/, '') };
        r = { tex: tex + summe().tex };
        return r;
      }
      r = term();
      while (istOp(peek(), '+', '−')) {
        const op = next().v;
        r = { tex: `${r.tex} ${op === '+' ? '+' : '-'} ${term().tex}` };
      }
      return r;
    }
    let tex = summe().tex;
    while (peek() && peek().t === 'rel') {
      const rel = next().v === '≈' ? '\\approx' : '=';
      tex += ` ${rel} ${summe().tex}`;
    }
    if (p !== tokens.length) throw new Error('tex');
    return tex;
  }

  function texAusKnoten(kinder, umf) { return texParse(texTokens(kinder, umf, []), umf); }

  /** HTML-Formel → TeX (ohne Trennzeichen) oder null, wenn sich die Zeile nicht umwandeln lässt. */
  function texAusHtml(html, umf = false) {
    try {
      const s = String(html ?? '');
      if (/\\\(/.test(s)) return null;
      return texAusKnoten(texBaum(s).kinder, umf);
    } catch (e) { return null; }
  }
  const texZelle = (html, o = {}) => {
    if (html === '' || html === undefined || html === null) return '';
    const tex = texAusHtml(html, o.umf);
    if (tex === null) return null;
    return `\\(${o.umf ? '\\mid\\;' : ''}${tex}\\)`;
  };
  /** Ganze Kurzzeile (z. B. „A = … ≈ …“) als TeX; bleibt HTML, wenn nicht umwandelbar. */
  const texKurzzeile = html => { const z = texZelle(html); return z === null || z === '' ? html : z; };

  /* ---------------------------------------------------------------- */
  /* HTML                                                              */
  /* ---------------------------------------------------------------- */
  const INLINE_STILE = {
    lw: 'font-size:1.15em;margin:0 0 .5em', sec: 'margin:.8em 0', st: 'margin:.3em 0',
    eq: 'border-collapse:collapse;margin:.3em 0', l: 'text-align:right;padding-right:.4em;white-space:nowrap',
    um: 'padding-left:1.5em;white-space:nowrap', res: 'display:inline-block;border-bottom:3px double currentColor',
    leg: 'margin:.3em 0 .65em;font-size:.85em', kg: 'color:#1d4ed8', ks: 'color:#b91c1c'
  };

  // Aufruf: schritteZuHtml(typ, gegeben, schritte, optionen) oder schritteZuHtml(typ, bezeichnung, gegeben, schritte, optionen)
  function schritteZuHtml(typ, ...rest) {
    let bezeichnung, gegeben, schritte, optionen;
    if (typeof rest[0] === 'string') [bezeichnung, gegeben, schritte, optionen = {}] = rest;
    else { [gegeben, schritte, optionen = {}] = rest; bezeichnung = optionen.bezeichnung || typ; }
    const einheit = optionen.einheit || EINHEIT_DEFAULT;
    const info = optionen.gegebenInfo || {};
    const tex = optionen.formelsatz === 'tex';

    const gegebenText = Object.entries(gegeben || {}).map(([k, v]) => {
      const art = (info[k] && info[k].art) || artFuerFeld(k);
      const sym = (info[k] && info[k].sym) ?? SYMBOLE[k] ?? k;
      const wert = typeof v === 'number' ? fmtWert(v, einheitFuerArt(art, einheit), 10) : String(v);
      const zeile = `${span(CSS_GEGEBEN, sym)} = ${span(CSS_GEGEBEN, wert)}`;
      return tex ? texKurzzeile(zeile) : zeile;
    }).join(', ');

    const body = (schritte || []).map(sec => {
      const inhalt = (sec.elemente || []).map(el => {
        if (el.typ === 'text') return `<p class="st">${el.text}</p>`;
        if (el.typ === 'gleichung') {
          // Äquivalenzumformung: Zeilen dürfen eine eigene linke Seite (links) und die Umformung hinter dem senkrechten Strich (umformung) haben.
          const mitUmf = el.zeilen.some(z => z.umformung);
          const rows = el.zeilen.map((z, i) => {
            let links = z.links !== undefined ? z.links : (i === 0 ? el.links : '');
            let op = z.operator;
            let rhs = z.ausdruck;
            let umfText = z.umformung ? `| ${z.umformung}` : '';
            if (tex) { // MathJax: jede Zelle einzeln als \( … \); Zellen, die sich nicht umwandeln lassen, bleiben HTML
              const l = texZelle(links); if (l !== null) links = l;
              op = `\\(${z.operator === '≈' ? '\\approx' : '='}\\)`;
              const r = texZelle(z.ausdruck); if (r !== null) rhs = r;
              if (z.umformung) { const u = texZelle(z.umformung, { umf: true }); if (u !== null) umfText = u; }
            }
            if (z.ergebnis) rhs = span(CSS_ERGEBNIS, rhs);
            const umf = mitUmf ? `<td class="um">${umfText}</td>` : '';
            return `<tr><td class="l">${links}</td><td>${op}</td><td>${rhs}</td>${umf}</tr>`;
          }).join('');
          return `<table class="eq">${rows}</table>`;
        }
        throw new Error(`Unbekanntes Element "${el.typ}" im Lösungsweg.`);
      }).join('');
      return `<section class="sec"><h3>${sec.titel}</h3>${inhalt}</section>`;
    }).join('');

    const block = (gegebenText && optionen.given !== false) ? `<p class="st">Gegeben: ${gegebenText}</p>` : '';
    const legende = body ? `<p class="leg">${span(CSS_GEGEBEN, 'Blau')}: gegebene Werte · ${span(CSS_BERECHNET, 'Rot')}: berechnete Größen</p>` : '';
    const html = `<h2 class="lw">${optionen.titel || 'Lösungsweg'} – ${bezeichnung}</h2>${block}${legende}${body}`;
    if (!optionen.inlineStil) return html;
    return html
      .replace(/ class="(lw|sec|st|eq|l|um|res|leg|kg|ks)"/g, (m, c) => `${m} style="${INLINE_STILE[c]}"`)
      .replace(/\\class\{(kg|ks)\}/g, (_, c) => `\\style{${INLINE_STILE[c]}}`);
  }

  /* ---------------------------------------------------------------- */
  /* Ergebnisobjekt                                                    */
  /* ---------------------------------------------------------------- */
  function buildResult(p) {
    if (!p.figur) throw new Error('buildResult: "figur" ist Pflichtfeld.');
    const typ = p.typ || p.figur;
    const r = {
      figur: p.figur, typ, groessen: p.groessen || [],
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
    neuerRechenweg, schritteZuHtml, buildResult, buildSolutionSet, braucht, texAusHtml
  };
});
