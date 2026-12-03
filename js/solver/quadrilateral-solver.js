/*!
 * quadrilateral-solver.js – MTG Viereck-Solver (Format: SOLVER-FORMAT.md)
 *
 * Ecken A, B, C, D gegen den Uhrzeigersinn; a = AB, b = BC, c = CD, d = DA;
 * α, β, γ, δ sind die Innenwinkel bei A, B, C, D; e = AC, f = BD.
 *
 *   berechneViereck(viereck, masse, optionen) → Ergebnis
 *
 * Vierecke:  quadrat | rechteck | raute | parallelogramm | drachen |
 *            gleichschenkliges-trapez | allgemein
 * Maße:      a b c d (Längen), alpha beta gamma (Grad), h (Raute, Trapez), ha hb (Parallelogramm)
 * Optionen:  einheit { laenge, flaeche, volumen }   (Standard cm / cm² / cm³)
 *            stellen            Nachkommastellen im Lösungsweg (Standard 2)
 *            zwischenstellen     2 oder 4 Nachkommastellen für Zwischenergebnisse (Standard 4)
 *            mehrdeutigErlaubt  false → Fehler statt zwei Lösungen (Standard false)
 *            alleHoehen         auch nicht benötigte Höhen (h_b) im Lösungsweg (Standard true)
 *
 * Farbklassen im Lösungsweg-HTML: kg = gegeben, ks = berechnet (siehe CSS_*).
 */

(function (root, factory) {
  const exported = factory();
  root.MTGQuadrilateralSolver = exported;
  if (typeof module === 'object' && module && module.exports) module.exports = exported;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  // -------------------------------------------------------------------------
  // Basis-Utilities laden
  // -------------------------------------------------------------------------
  const Base = (typeof globalThis !== 'undefined' ? globalThis : window).MTGSolverBase;
  if (!Base) {
    throw new Error('MTGSolverBase nicht gefunden. Bitte solver-base.js vor quadrilateral-solver.js laden.');
  }

  const {
    DEG_TO_RAD: R,
    EINHEIT_DEFAULT,
    CSS_GEGEBEN,
    CSS_BERECHNET,
    CSS_HILFS,
    CSS_ERGEBNIS,
    bereinige,
    gerundet,
    fmtZahl,
    fmtWert,
    hatWert,
    istObjekt,
    normalizeOptions,
    createFormatter,
    eq,
    textSchritt,
    abschnitt,
    mitErgebnis,
    schritteZuHtml,
    buildResult,
    validateVariants,
    buildSolutionSet
  } = Base;

  // -------------------------------------------------------------------------
  // Konstanten & Metadaten (viereck-spezifisch)
  // -------------------------------------------------------------------------
  const SEITEN = ['a', 'b', 'c', 'd'];
  const WINKEL = ['alpha', 'beta', 'gamma', 'delta'];

  const ANZEIGE = { a: 'a', b: 'b', c: 'c', d: 'd', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', e: 'e', f: 'f', h: 'h', ha: 'h_a', hb: 'h_b' };
  const SYMBOL = { a: 'a', b: 'b', c: 'c', d: 'd', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', e: 'e', f: 'f', h: 'h', ha: 'h<sub>a</sub>', hb: 'h<sub>b</sub>' };
  const TITEL = {
    a: 'Seite a', b: 'Seite b', c: 'Seite c', d: 'Seite d',
    alpha: 'Winkel α', beta: 'Winkel β', gamma: 'Winkel γ', delta: 'Winkel δ',
    e: 'Diagonale e', f: 'Diagonale f', h: 'Höhe h', ha: 'Höhe h_a', hb: 'Höhe h_b'
  };
  const anz = k => ANZEIGE[k] || k;
  const istWinkel = k => WINKEL.includes(k);
  const hat = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const pol = (x, y, r, grad) => [x + r * Math.cos(grad * R), y + r * Math.sin(grad * R)];

  const ECKENHINWEIS = 'Ecken A, B, C, D gegen den Uhrzeigersinn; a = AB, b = BC, c = CD, d = DA.';
  const TYPEN = {
    quadrat: {
      bezeichnung: 'Quadrat', felder: ['a'], pflicht: ['a'], alternativ: null,
      hinweis: 'Eine Seite a genügt.', beispiel: { a: 5 }
    },
    rechteck: {
      bezeichnung: 'Rechteck', felder: ['a', 'b'], pflicht: ['a', 'b'], alternativ: null,
      hinweis: 'Zwei benachbarte Seiten a (AB) und b (BC).', beispiel: { a: 6, b: 4 }
    },
    raute: {
      bezeichnung: 'Raute', felder: ['a', 'alpha', 'h'], pflicht: ['a'], alternativ: ['alpha', 'h'],
      hinweis: 'Seitenlänge a und Winkel α bei A oder Höhe h.', beispiel: { a: 5, alpha: 60 }
    },
    parallelogramm: {
      bezeichnung: 'Parallelogramm', felder: ['a', 'b', 'alpha', 'ha', 'hb'], pflicht: ['a', 'b'], alternativ: ['alpha', 'ha', 'hb'],
      hinweis: 'Seiten a (AB), b (BC) und Winkel α bei A oder eine Höhe (h_a auf a, h_b auf b).', beispiel: { a: 6, b: 4, alpha: 70 }
    },
    drachen: {
      bezeichnung: 'Drachen', felder: ['a', 'b', 'beta'], pflicht: ['a', 'b', 'beta'], alternativ: null,
      hinweis: 'AB = AD = a, BC = CD = b, Winkel β bei B (zwischen a und b).', beispiel: { a: 4, b: 6, beta: 100 }
    },
    'gleichschenkliges-trapez': {
      bezeichnung: 'Gleichschenkliges Trapez', felder: ['a', 'c', 'alpha', 'h'], pflicht: ['a', 'c'], alternativ: ['alpha', 'h'],
      hinweis: 'Parallele Seiten a (AB) und c (CD), Basiswinkel α bei A oder Höhe h.', beispiel: { a: 8, c: 4, alpha: 65 }
    },
    allgemein: {
      bezeichnung: 'Allgemeines Viereck', felder: ['a', 'b', 'c', 'd', 'alpha', 'beta', 'gamma'], pflicht: ['a', 'b', 'alpha'], alternativ: null,
      hinweis: 'Fünf Angaben sind mindestens nötig (2·4 − 3): entweder a, b, α, β, γ oder a, b, c, d, α.',
      beispiel: { a: 7, b: 5, alpha: 80, beta: 100, gamma: 90 },
      varianten: [
        { name: 'Allgemeines Viereck: a, b, α, β, γ', felder: ['a', 'b', 'alpha', 'beta', 'gamma'],
          hinweis: 'Zwei Seiten und drei Winkel.', beispiel: { a: 7, b: 5, alpha: 80, beta: 100, gamma: 90 } },
        { name: 'Allgemeines Viereck: a, b, c, d, α', felder: ['a', 'b', 'c', 'd', 'alpha'],
          hinweis: 'Alle vier Seiten und ein Winkel. Es kann zwei Lösungen geben.', beispiel: { a: 7, b: 4, c: 5, d: 4, alpha: 75 } }
      ]
    }
  };

  // -------------------------------------------------------------------------
  // Konstruktion (Koordinaten, A = (0,0), B = (a,0), mathematisch y ↑)
  // -------------------------------------------------------------------------
  function gueltig(p) {
    const n = p.length;
    if (p.flat().some(x => !isFinite(x))) return false;
    let F = 0;
    for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; F += p[i][0] * q[1] - q[0] * p[i][1]; }
    if (F / 2 <= 1e-9) return false;
    const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const kreuzt = (a, b, c, d) => kr(a, b, c) * kr(a, b, d) < 0 && kr(c, d, a) * kr(c, d, b) < 0;
    return !(kreuzt(p[0], p[1], p[2], p[3]) || kreuzt(p[1], p[2], p[3], p[0]));
  }

  function konstruiere(viereck, v, variante) {
    const { a, b, c, d, beta, gamma, h, ha, hb } = v;
    let al = v.alpha;
    let P = [];
    if (al == null) {
      if (viereck === 'raute' || viereck === 'parallelogramm') {
        const q = viereck === 'raute' ? h / a : (ha != null ? ha / b : hb / a);
        if (q > 1 + 1e-9) throw new Error('Die Höhe darf nicht größer sein als die zugehörige Seite.');
        al = Math.asin(Math.min(1, q)) / R;
      }
      if (viereck === 'gleichschenkliges-trapez') al = Math.atan2(h, (a - c) / 2) / R;
    }
    switch (viereck) {
      case 'quadrat': P = [[[0, 0], [a, 0], [a, a], [0, a]]]; break;
      case 'rechteck': P = [[[0, 0], [a, 0], [a, b], [0, b]]]; break;
      case 'raute': { const D = pol(0, 0, a, al); P = [[[0, 0], [a, 0], [a + D[0], D[1]], D]]; break; }
      case 'parallelogramm': { const D = pol(0, 0, b, al); P = [[[0, 0], [a, 0], [a + D[0], D[1]], D]]; break; }
      case 'drachen': {
        const B = [a, 0], C = pol(a, 0, b, 180 - beta), l = Math.hypot(C[0], C[1]), u = [C[0] / l, C[1] / l];
        const k = 2 * (B[0] * u[0] + B[1] * u[1]);
        P = [[[0, 0], B, C, [k * u[0] - B[0], k * u[1] - B[1]]]];
        break;
      }
      case 'gleichschenkliges-trapez': {
        const x = (a - c) / 2, hh = h != null ? h : x * Math.tan(al * R);
        P = [[[0, 0], [a, 0], [a - x, hh], [x, hh]]];
        break;
      }
      case 'allgemein':
        if (variante === 1) {
          const C = pol(a, 0, b, 180 - beta), u = [Math.cos(al * R), Math.sin(al * R)];
          const ang = Math.atan2(0 - C[1], a - C[0]) - gamma * R, w = [Math.cos(ang), Math.sin(ang)];
          const kr = (p, q) => p[0] * q[1] - p[1] * q[0], den = kr(u, w);
          if (Math.abs(den) < 1e-9) throw new Error('Die Winkel ergeben parallele Seiten – kein Viereck.');
          const t = kr(C, w) / den, s = kr(C, u) / den;
          if (t <= 0 || s <= 0) throw new Error('Mit diesen Angaben schließen sich die Seiten nicht zu einem Viereck.');
          P = [[[0, 0], [a, 0], C, [t * u[0], t * u[1]]]];
        } else {
          const D = pol(0, 0, d, al), B = [a, 0], dx = D[0] - B[0], dy = D[1] - B[1], dist = Math.hypot(dx, dy);
          if (dist > b + c || dist < Math.abs(b - c) || dist < 1e-9) throw new Error('Mit diesen Längen schließt sich das Viereck nicht.');
          const q = (b * b - c * c + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(0, b * b - q * q));
          const mx = B[0] + q * dx / dist, my = B[1] + q * dy / dist;
          P = [1, -1].map(sg => [[0, 0], B, [mx - sg * hh * dy / dist, my + sg * hh * dx / dist], D]);
          if (hh < 1e-9) P = [P[0]];
        }
        break;
      default: break;
    }
    P = P.filter(gueltig);
    if (!P.length) throw new Error('Mit diesen Angaben ergibt sich keine gültige (überschneidungsfreie) Figur.');
    return P;
  }

  // -------------------------------------------------------------------------
  // Maße aus Koordinaten
  // -------------------------------------------------------------------------
  function messe(p) {
    const w = {};
    for (let i = 0; i < 4; i++) {
      const V = p[i], N = p[(i + 1) % 4], Pr = p[(i + 3) % 4];
      w[SEITEN[i]] = Math.hypot(N[0] - V[0], N[1] - V[1]);
      const a1 = Math.atan2(N[1] - V[1], N[0] - V[0]), a2 = Math.atan2(Pr[1] - V[1], Pr[0] - V[0]);
      let it = (a2 - a1) % (2 * Math.PI);
      if (it < 0) it += 2 * Math.PI;
      w[WINKEL[i]] = it / R;
    }
    w.e = Math.hypot(p[2][0] - p[0][0], p[2][1] - p[0][1]);
    w.f = Math.hypot(p[3][0] - p[1][0], p[3][1] - p[1][1]);
    const kr = (u, z) => Math.abs(u[0] * z[1] - u[1] * z[0]);
    w.ha = kr([p[1][0] - p[0][0], p[1][1] - p[0][1]], [p[3][0] - p[0][0], p[3][1] - p[0][1]]) / w.a;
    w.hb = kr([p[2][0] - p[1][0], p[2][1] - p[1][1]], [p[0][0] - p[1][0], p[0][1] - p[1][1]]) / w.b;
    let F = 0;
    for (let i = 0; i < 4; i++) { const q = p[(i + 1) % 4]; F += p[i][0] * q[1] - q[0] * p[i][1]; }
    w.flaeche = Math.abs(F) / 2;
    return w;
  }

  // Gegebene Werte müssen zur Figur passen (Toleranz: 0,05° bzw. 0,3 %)
  function passtZuGegeben(w, gegeben) {
    for (const k of Object.keys(gegeben)) {
      const gemessen = k === 'h' ? w.ha : w[k];
      const tol = istWinkel(k) ? 0.05 : Math.abs(gegeben[k]) * 0.003;
      if (!(Math.abs(gemessen - gegeben[k]) <= tol)) return k;
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // Eingabe prüfen
  // -------------------------------------------------------------------------
  function pruefeEingabe(viereck, masse) {
    const typ = TYPEN[viereck];
    if (!typ) throw new Error(`Unbekanntes Viereck "${viereck}". Möglich sind: ${Object.keys(TYPEN).join(', ')}.`);
    if (!istObjekt(masse)) throw new Error('Die Maße müssen als Objekt übergeben werden, z. B. { a: 5, alpha: 60 }.');
    const v = {};
    for (const k of Object.keys(masse)) {
      const w = masse[k];
      if (w === undefined || w === null) continue;
      if (!typ.felder.includes(k)) throw new Error(`Für "${typ.bezeichnung}" ist die Angabe "${anz(k)}" nicht vorgesehen. Erlaubt sind: ${typ.felder.map(anz).join(', ')}.`);
      if (typeof w !== 'number' || !isFinite(w)) throw new Error(`Die Angabe "${anz(k)}" muss eine Zahl sein.`);
      if (w <= 0) throw new Error(`Die Angabe "${anz(k)}" muss größer als 0 sein.`);
      if (istWinkel(k) && w >= 180) throw new Error(`Der Winkel ${anz(k)} muss zwischen 0° und 180° liegen.`);
      v[k] = w;
    }
    let variante = null;
    if (viereck === 'allgemein') {
      const v1 = ['a', 'b', 'alpha', 'beta', 'gamma'].every(k => v[k] != null) && v.c == null && v.d == null;
      const v2 = ['a', 'b', 'c', 'd', 'alpha'].every(k => v[k] != null) && v.beta == null && v.gamma == null;
      if (v1) variante = 1;
      else if (v2) variante = 2;
      else throw new Error('Ein allgemeines Viereck braucht genau fünf Angaben: entweder a, b, α, β, γ oder a, b, c, d, α.');
    } else {
      for (const k of typ.pflicht) {
        if (v[k] == null) throw new Error('Bitte alle Pflichtangaben machen: ' + typ.pflicht.map(anz).join(', ') + '.');
      }
      if (typ.alternativ && !typ.alternativ.some(k => v[k] != null)) throw new Error('Bitte ' + typ.alternativ.map(anz).join(' oder ') + ' angeben.');
    }
    return { v, variante };
  }

  // -------------------------------------------------------------------------
  // Lösungsweg bauen
  // -------------------------------------------------------------------------
  function schritteBauen(viereck, variante, p, m, gegeben, kenn, opt) {
    const st = opt.stellen, einh = opt.einheit;
    const g = k => hat(gegeben, k);
    const zahl = x => fmtZahl(x, st);
    const op = x => (gerundet(x, st) ? '≈' : '=');
    const mit = (k, html) => `<span class="${g(k) ? CSS_GEGEBEN : CSS_BERECHNET}">${html}</span>`;
    const ber = html => `<span class="${CSS_BERECHNET}">${html}</span>`;
    const einhL = einh.laenge ? '&nbsp;' + einh.laenge : '';
    const einhF = einh.flaeche ? '&nbsp;' + einh.flaeche : '';
    const wert = k => mit(k, istWinkel(k) ? zahl(m[k]) + '°' : zahl(m[k]) + einhL);
    const nur = k => mit(k, zahl(m[k]));
    const q2 = k => `${nur(k)}<sup>2</sup>`;
    const fl = x => ber(zahl(x) + einhF);
    const z4 = x => fmtZahl(x, opt.zwischenstellen ?? 4);
    const bruch = (z, n) => `<span style="display:inline-block;vertical-align:middle;text-align:center;line-height:1.25"><span style="display:block;padding:0 .25em;border-bottom:1px solid currentColor">${z}</span><span style="display:block;padding:0 .25em">${n}</span></span>`;
    const wurz = x => `√<span style="border-top:1px solid currentColor;padding:0 .15em">${x}</span>`;
    const sym = k => SYMBOL[k];

    const A = [];
    const neu = (titel, ...elemente) => A.push({ titel, elemente });
    const tx = text => ({ typ: 'text', text });
    const gl = (links, zeilen) => ({ typ: 'gleichung', links, zeilen });
    const zl = (ausdruck, operator = '=', ergebnis = false) => ({ operator, ausdruck, ergebnis });

    // Bausteine ---------------------------------------------------------
    const gleich = (k, j, grund) => { if (!g(k)) neu(TITEL[k], tx(grund), gl(sym(k), [zl(sym(j)), zl(wert(j))])); };
    const ergaenzt = (k, j, grund) => {
      if (!g(k)) neu(TITEL[k], tx(grund), gl(sym(k), [zl(`180° − ${sym(j)}`), zl(`180° − ${wert(j)}`), zl(wert(k), op(m[k]))]));
    };
    const rechter = (k, grund) => { if (!g(k)) neu(TITEL[k], tx(grund), gl(sym(k), [zl(ber('90°'))])); };
    const hoeheAusWinkel = () => { // α aus Höhe (Raute, Parallelogramm)
      if (g('alpha')) return;
      if (viereck === 'raute') {
        const q = m.h / m.a;
        neu(TITEL.alpha, tx('Im rechtwinkligen Dreieck mit der Seite a als Hypotenuse gilt sin α = h : a.'),
          gl('sin α', [zl(bruch('h', 'a')), zl(bruch(wert('h'), wert('a'))), zl(z4(q))]),
          gl('α', [zl(`sin<sup>−1</sup>(${z4(q)})`), zl(wert('alpha'), op(m.alpha))]));
      } else {
        const hk = g('ha') ? 'ha' : 'hb', sd = g('ha') ? 'b' : 'a', q = m[hk] / m[sd];
        neu(TITEL.alpha, tx(`Im rechtwinkligen Dreieck mit der Seite ${sd} als Hypotenuse gilt sin α = ${anz(hk)} : ${sd}.`),
          gl('sin α', [zl(bruch(sym(hk), sd)), zl(bruch(wert(hk), wert(sd))), zl(z4(q))]),
          gl('α', [zl(`sin<sup>−1</sup>(${z4(q)})`), zl(wert('alpha'), op(m.alpha))]));
      }
    };
    const kosinussatz = (k, s1, s2, w, grund) => { // k = √(s1² + s2² − 2·s1·s2·cos w)
      neu(TITEL[k], tx(grund), gl(k, [
        zl(wurz(`${s1}<sup>2</sup> + ${s2}<sup>2</sup> − 2 · ${s1} · ${s2} · cos ${sym(w)}`)),
        zl(wurz(`${q2(s1)} + ${q2(s2)} − 2 · ${nur(s1)} · ${nur(s2)} · cos ${wert(w)}`)),
        zl(wert(k), op(m[k]))]));
    };
    const winkelsumme = (k, andere) => {
      neu(TITEL[k], tx('Die Winkelsumme im Viereck beträgt 360°.'), gl(sym(k), [
        zl(`360° − ${andere.map(sym).join(' − ')}`),
        zl(`360° − ${andere.map(wert).join(' − ')}`),
        zl(wert(k), op(m[k]))]));
    };

    // Typspezifisch -----------------------------------------------------
    switch (viereck) {
      case 'quadrat':
        for (const k of ['b', 'c', 'd']) gleich(k, 'a', 'Beim Quadrat sind alle Seiten gleich lang.');
        for (const k of WINKEL) rechter(k, 'Beim Quadrat sind alle Winkel 90° groß.');
        neu(TITEL.e, tx('Die Diagonale teilt das Quadrat in zwei gleichschenklig-rechtwinklige Dreiecke (Satz des Pythagoras).'),
          gl('e', [zl('a · √2'), zl(`${wert('a')} · √2`), zl(wert('e'), op(m.e))]));
        neu(TITEL.f, tx('Beim Quadrat sind beide Diagonalen gleich lang.'), gl('f', [zl('e'), zl(wert('e'))]));
        break;

      case 'rechteck':
        gleich('c', 'a', 'Gegenüberliegende Seiten sind gleich lang.');
        gleich('d', 'b', 'Gegenüberliegende Seiten sind gleich lang.');
        for (const k of WINKEL) rechter(k, 'Beim Rechteck sind alle Winkel 90° groß.');
        neu(TITEL.e, tx('Die Diagonale ist die Hypotenuse eines rechtwinkligen Dreiecks (Satz des Pythagoras).'),
          gl('e', [zl(wurz('a<sup>2</sup> + b<sup>2</sup>')), zl(wurz(`${q2('a')} + ${q2('b')}`)), zl(wert('e'), op(m.e))]));
        neu(TITEL.f, tx('Beim Rechteck sind beide Diagonalen gleich lang.'), gl('f', [zl('e'), zl(wert('e'))]));
        break;

      case 'raute':
        for (const k of ['b', 'c', 'd']) gleich(k, 'a', 'Bei der Raute sind alle Seiten gleich lang.');
        hoeheAusWinkel();
        ergaenzt('beta', 'alpha', 'Benachbarte Winkel ergänzen sich zu 180°.');
        gleich('gamma', 'alpha', 'Gegenüberliegende Winkel sind gleich groß.');
        gleich('delta', 'beta', 'Gegenüberliegende Winkel sind gleich groß.');
        neu(TITEL.e, tx('Die Diagonale e halbiert den Winkel α. Im rechtwinkligen Teildreieck gilt cos(α/2) = (e : 2) : a.'),
          gl('e', [zl('2 · a · cos(α/2)'), zl(`2 · ${wert('a')} · cos(${wert('alpha')}/2)`), zl(wert('e'), op(m.e))]));
        neu(TITEL.f, tx('Die Diagonalen stehen senkrecht aufeinander. Im selben Teildreieck gilt sin(α/2) = (f : 2) : a.'),
          gl('f', [zl('2 · a · sin(α/2)'), zl(`2 · ${wert('a')} · sin(${wert('alpha')}/2)`), zl(wert('f'), op(m.f))]));
        if (!g('h')) {
          neu(TITEL.h, tx('Im rechtwinkligen Dreieck mit der Seite a als Hypotenuse gilt sin α = h : a.'),
            gl('h', [zl('a · sin α'), zl(`${wert('a')} · sin ${wert('alpha')}`), zl(wert('h'), op(m.h))]));
        }
        break;

      case 'parallelogramm':
        gleich('c', 'a', 'Gegenüberliegende Seiten sind gleich lang.');
        gleich('d', 'b', 'Gegenüberliegende Seiten sind gleich lang.');
        hoeheAusWinkel();
        ergaenzt('beta', 'alpha', 'Benachbarte Winkel ergänzen sich zu 180°.');
        gleich('gamma', 'alpha', 'Gegenüberliegende Winkel sind gleich groß.');
        gleich('delta', 'beta', 'Gegenüberliegende Winkel sind gleich groß.');
        if (!g('ha')) {
          neu(TITEL.ha, tx('Im rechtwinkligen Dreieck mit der Seite b als Hypotenuse gilt sin α = h_a : b.'),
            gl(sym('ha'), [zl('b · sin α'), zl(`${wert('b')} · sin ${wert('alpha')}`), zl(wert('ha'), op(m.ha))]));
        }
        if (!g('hb') && opt.alleHoehen) {
          neu(TITEL.hb, tx('Im rechtwinkligen Dreieck mit der Seite a als Hypotenuse gilt sin α = h_b : a.'),
            gl(sym('hb'), [zl('a · sin α'), zl(`${wert('a')} · sin ${wert('alpha')}`), zl(wert('hb'), op(m.hb))]));
        }
        kosinussatz('e', 'a', 'b', 'beta', 'Im Dreieck ABC gilt der Kosinussatz.');
        kosinussatz('f', 'a', 'b', 'alpha', 'Im Dreieck ABD gilt der Kosinussatz (BD = f, AD = b).');
        break;

      case 'drachen': {
        gleich('c', 'b', 'Beim Drachen sind BC und CD gleich lang.');
        gleich('d', 'a', 'Beim Drachen sind AB und AD gleich lang.');
        gleich('delta', 'beta', 'Der Drachen ist symmetrisch zur Diagonalen AC: Die Winkel bei B und D sind gleich groß.');
        kosinussatz('e', 'a', 'b', 'beta', 'Im Dreieck ABC gilt der Kosinussatz.');
        const eps = m.alpha / 2, q = m.b * Math.sin(m.beta * R) / m.e, stumpf = eps > 90.0001;
        neu(TITEL.alpha, tx('Die Diagonale e halbiert den Winkel α. Für den Winkel ε = α : 2 bei A im Dreieck ABC gilt der Sinussatz.'),
          gl('sin ε', [zl(bruch('b · sin β', 'e')), zl(bruch(`${wert('b')} · sin ${wert('beta')}`, wert('e'))), zl(z4(q))]),
          gl('ε', [zl(`${stumpf ? '180° − ' : ''}sin<sup>−1</sup>(${z4(q)})`), zl(ber(zahl(eps) + '°'), op(eps))]),
          gl('α', [zl('2 · ε'), zl(`2 · ${ber(zahl(eps) + '°')}`), zl(wert('alpha'), op(m.alpha))]));
        winkelsumme('gamma', ['alpha', 'beta', 'delta']);
        neu(TITEL.f, tx('Die Diagonalen stehen senkrecht aufeinander. Im Teildreieck gilt sin(α/2) = (f : 2) : a.'),
          gl('f', [zl('2 · a · sin(α/2)'), zl(`2 · ${wert('a')} · sin(${wert('alpha')}/2)`), zl(wert('f'), op(m.f))]));
        break;
      }

      case 'gleichschenkliges-trapez': {
        const x = (m.a - m.c) / 2;
        if (!g('alpha')) {
          const q = Math.abs(m.h / x);
          if (x >= 0) {
            neu(TITEL.alpha, tx('Im rechtwinkligen Teildreieck (Höhe h, Stück (a − c)/2) gilt tan α = h : ((a − c)/2).'),
              gl('tan α', [zl(bruch('h', '(a − c)/2')), zl(bruch(wert('h'), `(${wert('a')} − ${wert('c')})/2`)), zl(z4(q))]),
              gl('α', [zl(`tan<sup>−1</sup>(${z4(q)})`), zl(wert('alpha'), op(m.alpha))]));
          } else {
            neu(TITEL.alpha, tx('Weil c länger ist als a, ist α stumpf. Im rechtwinkligen Teildreieck gilt tan(180° − α) = h : ((c − a)/2).'),
              gl('tan(180° − α)', [zl(bruch('h', '(c − a)/2')), zl(bruch(wert('h'), `(${wert('c')} − ${wert('a')})/2`)), zl(z4(q))]),
              gl('α', [zl(`180° − tan<sup>−1</sup>(${z4(q)})`), zl(wert('alpha'), op(m.alpha))]));
          }
        }
        if (!g('b')) {
          if (Math.abs(Math.cos(m.alpha * R)) < 1e-6) {
            neu(TITEL.b, tx('Wegen a = c stehen die Schenkel senkrecht auf den Grundseiten.'), gl('b', [zl('h'), zl(wert('h'))]));
          } else {
            neu(TITEL.b, tx('Im rechtwinkligen Teildreieck gilt cos α = ((a − c)/2) : b.'),
              gl('b', [zl(bruch('(a − c)/2', 'cos α')), zl(bruch(`(${wert('a')} − ${wert('c')})/2`, `cos ${wert('alpha')}`)), zl(wert('b'), op(m.b))]));
          }
        }
        gleich('d', 'b', 'Im gleichschenkligen Trapez sind die Schenkel gleich lang.');
        gleich('beta', 'alpha', 'Im gleichschenkligen Trapez sind die Basiswinkel gleich groß.');
        ergaenzt('gamma', 'alpha', 'Benachbarte Winkel an den Parallelen ergänzen sich zu 180°.');
        gleich('delta', 'gamma', 'Im gleichschenkligen Trapez sind die Basiswinkel gleich groß.');
        if (!g('h')) {
          neu(TITEL.h, tx('Im rechtwinkligen Teildreieck gilt tan α = h : ((a − c)/2).'),
            gl('h', [zl('(a − c)/2 · tan α'), zl(`(${wert('a')} − ${wert('c')})/2 · tan ${wert('alpha')}`), zl(wert('h'), op(m.h))]));
        }
        neu(TITEL.e, tx('Die Diagonale ist die Hypotenuse eines rechtwinkligen Dreiecks mit den Katheten (a + c)/2 und h.'),
          gl('e', [zl(wurz('((a + c)/2)<sup>2</sup> + h<sup>2</sup>')),
            zl(wurz(`((${nur('a')} + ${nur('c')})/2)<sup>2</sup> + ${q2('h')}`)), zl(wert('e'), op(m.e))]));
        neu(TITEL.f, tx('Im gleichschenkligen Trapez sind die Diagonalen gleich lang.'), gl('f', [zl('e'), zl(wert('e'))]));
        break;
      }

      case 'allgemein':
        if (variante === 1) {
          const eps = Math.atan2(p[2][1], p[2][0]) / R, q = m.b * Math.sin(m.beta * R) / m.e, stumpf = eps > 90.0001;
          const epsH = ber(zahl(eps) + '°');
          kosinussatz('e', 'a', 'b', 'beta', 'Im Dreieck ABC gilt der Kosinussatz.');
          neu('Hilfswinkel ε', tx('ε ist der Winkel BAC im Dreieck ABC (Sinussatz).'),
            gl('sin ε', [zl(bruch('b · sin β', 'e')), zl(bruch(`${wert('b')} · sin ${wert('beta')}`, wert('e'))), zl(z4(q))]),
            gl('ε', [zl(`${stumpf ? '180° − ' : ''}sin<sup>−1</sup>(${z4(q)})`), zl(epsH, op(eps))]));
          winkelsumme('delta', ['alpha', 'beta', 'gamma']);
          neu(TITEL.c, tx('Im Dreieck ACD gilt der Sinussatz (Winkel bei A: α − ε).'),
            gl('c', [zl(bruch('e · sin(α − ε)', 'sin δ')),
              zl(bruch(`${wert('e')} · sin(${wert('alpha')} − ${epsH})`, `sin ${wert('delta')}`)), zl(wert('c'), op(m.c))]));
          neu(TITEL.d, tx('Im Dreieck ACD gilt der Sinussatz (Winkel bei C: γ − (180° − β − ε)).'),
            gl('d', [zl(bruch('e · sin(γ − (180° − β − ε))', 'sin δ')),
              zl(bruch(`${wert('e')} · sin(${wert('gamma')} − (180° − ${wert('beta')} − ${epsH}))`, `sin ${wert('delta')}`)), zl(wert('d'), op(m.d))]));
          kosinussatz('f', 'a', 'd', 'alpha', 'Im Dreieck ABD gilt der Kosinussatz.');
        } else {
          const kl = x => Math.min(1, Math.max(-1, x));
          const psi = Math.acos(kl((m.a * m.a + m.f * m.f - m.d * m.d) / (2 * m.a * m.f))) / R;
          const phi = Math.acos(kl((m.b * m.b + m.f * m.f - m.c * m.c) / (2 * m.b * m.f))) / R;
          const qg = Math.cos(Math.min(m.gamma, 360 - m.gamma) * R);
          kosinussatz('f', 'a', 'd', 'alpha', 'Im Dreieck ABD gilt der Kosinussatz.');
          neu(TITEL.gamma, tx('Im Dreieck BCD gilt der Kosinussatz.'),
            gl('cos γ', [zl(bruch('b<sup>2</sup> + c<sup>2</sup> − f<sup>2</sup>', '2 · b · c')),
              zl(bruch(`${q2('b')} + ${q2('c')} − ${q2('f')}`, `2 · ${nur('b')} · ${nur('c')}`)), zl(z4(qg))]),
            gl('γ', [zl(`${m.gamma > 180 ? '360° − ' : ''}cos<sup>−1</sup>(${z4(qg)})`), zl(wert('gamma'), op(m.gamma))]));
          const plus = Math.abs(psi + phi - m.beta) < 1e-6, minus = Math.abs(Math.abs(psi - phi) - m.beta) < 1e-6;
          const betaZeilen = plus || minus
            ? [gl('β', [zl(plus ? 'ψ + φ' : 'ψ − φ'), zl(plus ? `${ber(zahl(psi) + '°')} + ${ber(zahl(phi) + '°')}` : `${ber(zahl(psi) + '°')} − ${ber(zahl(phi) + '°')}`), zl(wert('beta'), op(m.beta))])]
            : [gl('β', [zl(wert('beta'), op(m.beta))])];
          neu(TITEL.beta, tx('Die Diagonale f teilt den Winkel β in ψ (Dreieck ABD) und φ (Dreieck BCD); jeder Teilwinkel folgt aus dem Kosinussatz.'),
            gl('ψ', [zl(`cos<sup>−1</sup>(${bruch('a<sup>2</sup> + f<sup>2</sup> − d<sup>2</sup>', '2 · a · f')})`),
              zl(`cos<sup>−1</sup>(${bruch(`${q2('a')} + ${q2('f')} − ${q2('d')}`, `2 · ${nur('a')} · ${nur('f')}`)})`), zl(ber(zahl(psi) + '°'), op(psi))]),
            gl('φ', [zl(`cos<sup>−1</sup>(${bruch('b<sup>2</sup> + f<sup>2</sup> − c<sup>2</sup>', '2 · b · f')})`),
              zl(`cos<sup>−1</sup>(${bruch(`${q2('b')} + ${q2('f')} − ${q2('c')}`, `2 · ${nur('b')} · ${nur('f')}`)})`), zl(ber(zahl(phi) + '°'), op(phi))]),
            ...betaZeilen);
          winkelsumme('delta', ['alpha', 'beta', 'gamma']);
          kosinussatz('e', 'a', 'b', 'beta', 'Im Dreieck ABC gilt der Kosinussatz.');
        }
        break;

      default: break;
    }

    // Umfang und Flächeninhalt (Endergebnisse) ---------------------------
    const u = kenn.umfang, F = kenn.flaecheninhalt;
    const uFormel = {
      quadrat: ['4 · a', `4 · ${wert('a')}`], raute: ['4 · a', `4 · ${wert('a')}`],
      rechteck: ['2 · (a + b)', `2 · (${wert('a')} + ${wert('b')})`],
      parallelogramm: ['2 · (a + b)', `2 · (${wert('a')} + ${wert('b')})`],
      drachen: ['2 · (a + b)', `2 · (${wert('a')} + ${wert('b')})`]
    }[viereck] || ['a + b + c + d', SEITEN.map(wert).join(' + ')];
    neu('Umfang u', gl('u', [zl(uFormel[0]), zl(uFormel[1]), zl(ber(zahl(u) + einhL), op(u), true)]));

    const fFormel = {
      quadrat: ['a<sup>2</sup>', `(${wert('a')})<sup>2</sup>`],
      rechteck: ['a · b', `${wert('a')} · ${wert('b')}`],
      raute: ['a · h', `${wert('a')} · ${wert('h')}`],
      parallelogramm: ['a · h<sub>a</sub>', `${wert('a')} · ${wert('ha')}`],
      'gleichschenkliges-trapez': [bruch('a + c', '2') + ' · h', bruch(`${wert('a')} + ${wert('c')}`, '2') + ` · ${wert('h')}`],
      drachen: [bruch('e · f', '2'), bruch(`${wert('e')} · ${wert('f')}`, '2')],
      allgemein: ['½ · a · b · sin β + ½ · c · d · sin δ',
        `½ · ${wert('a')} · ${wert('b')} · sin ${wert('beta')} + ½ · ${wert('c')} · ${wert('d')} · sin ${wert('delta')}`]
    }[viereck];
    const aText = {
      allgemein: 'Die Diagonale e teilt das Viereck in die Dreiecke ABC und ACD.',
      drachen: 'Die Diagonalen stehen senkrecht aufeinander.',
      'gleichschenkliges-trapez': 'Trapezformel: Mittellinie mal Höhe.'
    }[viereck];
    neu('Flächeninhalt A', ...(aText ? [tx(aText)] : []), gl('A', [zl(fFormel[0]), zl(fFormel[1]), zl(fl(F), op(F), true)]));
    return A;
  }

  // -------------------------------------------------------------------------
  // Einstieg
  // -------------------------------------------------------------------------
  function baueErgebnis(viereck, variante, p, gegeben, opt) {
    const w = messe(p);
    const masse = {};
    for (const k of [...SEITEN, ...WINKEL, 'e', 'f']) masse[k] = bereinige(w[k]);
    if (viereck === 'raute' || viereck === 'gleichschenkliges-trapez') masse.h = bereinige(w.ha);
    if (viereck === 'parallelogramm') { masse.ha = bereinige(w.ha); masse.hb = bereinige(w.hb); }
    const umfang = bereinige(SEITEN.reduce((s, k) => s + w[k], 0));
    const flaecheninhalt = bereinige(w.flaeche);
    const schritte = schritteBauen(viereck, variante, p, masse, gegeben, { umfang, flaecheninhalt }, opt);
    const einheit = { laenge: opt.einheit.laenge, flaeche: opt.einheit.flaeche, volumen: opt.einheit.volumen };
    const html = schritteZuHtml(viereck, TYPEN[viereck].bezeichnung, gegeben, schritte, { einheit, stellen: opt.stellen, given: opt.given });
    return buildResult({
      figur: 'viereck',
      typ: viereck,
      bezeichnung: TYPEN[viereck].bezeichnung,
      einheit,
      gegeben: { ...gegeben },
      masse,
      umfang,
      flaecheninhalt,
      schritte,
      html
    });
  }

  function berechneViereck(viereck, masse, optionen = {}) {
    const opt = normalizeOptions(optionen, { mehrdeutigErlaubt: false, alleHoehen: true });
    const { v, variante } = pruefeEingabe(viereck, masse);
    const polygone = konstruiere(viereck, v, variante);

    // Nur Figuren behalten, die zu allen Angaben passen (sonst: Widerspruch)
    const passend = [];
    let falsch = null;
    for (const p of polygone) {
      const k = passtZuGegeben(messe(p), v);
      if (k === null) passend.push(p); else falsch = k;
    }
    if (!passend.length) throw new Error(`Die Angaben widersprechen sich (der Wert ${anz(falsch)} passt nicht zur Figur).`);
    if (!opt.mehrdeutigErlaubt && passend.length > 1) {
      throw new Error('Die Angaben führen zu zwei verschiedenen Vierecken. Gib weitere Angaben an oder erlaube mehrere Lösungen.');
    }

    const loesungen = passend.map(p => baueErgebnis(viereck, variante, p, v, opt));
    return buildSolutionSet(loesungen);
  }

  function berechne(viereck, masse, optionen = {}) {
    return berechneViereck(viereck, masse, optionen);
  }

  return { berechneViereck, berechne, schritteZuHtml, typen: TYPEN, eckenhinweis: ECKENHINWEIS };
});