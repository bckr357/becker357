# MTG Solver Interface Dokumentation

## Überblick

Alle MTG-Solver folgen einem einheitlichen Interface, basierend auf `solver-base.js`. Die folgenden Solver sind verfügbar.

- **Triangle**: `MTGTriangleSolver.berechneDreieck(masse, optionen)`
- **Quadrilateral**: `MTGQuadrilateralSolver.berechneViereck(typ, masse, optionen)`
- **Solid**: `MTGSolidSolver.berechneKoerper(koerper, masse, optionen)` / `berechne()`
- **Circle** – `MTGCircleSolver.berechne(typ, masse, optionen)`
- **Line (neu am 19.12.2026)** – `MTGLineSolver.berechne(typ, masse, optionen)` für Geraden, Winkel und Strahlensätze. Die [Formatdokumentation](../js/solver/SOLVER-FORMAT.md) beschreibt die Typen, das Zusatzfeld `saetze` und die Erweiterungen der Winkel- und TeX-Erkennung.

---

Die gemeinsame Ausgabe für Zeichnungen und der Umgang mit gegebenen Lösungszielen stehen im Abschnitt [Exakte Zeichnungsmaße und gegebene Ziele](../js/solver/SOLVER-FORMAT.md#exakte-zeichnungsmaße-und-gegebene-ziele).

## 1. Eingabe: Masse-Objekt

Die `masse` enthält **nur die geometrischen Eingabewerte** (Seiten, Winkel, Radien, Höhen, Volumen). Keys sind kanonisch:

| Solver | Typische Keys |
|--------|--------------|
| Triangle | `a, b, c, alpha, beta, gamma, ha, hb, hc, area` |
| Quadrilateral | `a, b, c, d, alpha, beta, gamma, delta, e, f, h, ha, hb` |
| Solid | `a, b, c, h, r, R, s, ha, hb, V, a1, b1, a2, b2, e, f, grundflaeche` |

**Regeln:**
- Nur **eine** gültige Variante vollständig angeben (Solver validiert)
- Werte: positive Zahlen (`> 0`), Winkel in Grad (`0 < w < 180`)
- Einheit der Eingabe ist **egal** (intern dimensionslos), Ausgabe-Einheit über Optionen

---

## 2. Eingabe: Optionen-Objekt

```javascript
{
  einheit: {
    laenge: 'cm',      // Default: 'cm'
    flaeche: 'cm²',    // Default: 'cm²' (oder laenge + '²')
    volumen: 'cm³'     // Default: 'cm³' (nur Solid)
  },
  stellen: 2,           // Nachkommastellen 0-10, Default: 2
  mehrdeutigErlaubt: false, // Nur Triangle: bei SsW zwei Lösungen zulassen
  alleHoehen: true,     // Nur Triangle: alle drei Höhen berechnen
  given: true           // Gegeben-Block im HTML ausblenden (false)
}
```

**Normalisierung** erfolgt zentral in `solver-base.js` → `normalizeOptions()`.

---

## 3. Ausgabe: Ergebnis-Objekt

Alle Solver geben exakt diese Struktur zurück:

```javascript
{
  // Identifikation
  figur: 'dreieck' | 'viereck' | 'koerper',  // Hauptkategorie
  typ: 'raute' | 'wuerfel' | 'kegel' | ...,   // spezifischer Typ (optional, fehlt bei Dreieck)
  bezeichnung: 'Dreieck' | 'Raute' | 'Würfel' | ..., // anzeigbar

  // Einheiten (gespiegelt aus Optionen)
  einheit: { laenge: 'cm', flaeche: 'cm²', volumen: 'cm³' },

  // Eingabe (kanonisch, nur die tatsächlich verwendeten Keys)
  gegeben: { a: 5, b: 4, ... },

  // Alle berechneten Maße (dimensionslos, Rohwerte)
  masse: { a: 5, b: 4, c: 6.4, alpha: 30, beta: 60, gamma: 90, ha: 3.2, ... },

  // 2D/3D-Hauptgrößen
  umfang: 15.4,              // nur 2D-Solver
  flaecheninhalt: 9.6,       // 2D-Solver
  volumen: 125,              // nur Solid-Solver
  oberflaecheninhalt: 150,   // nur Solid-Solver

  // Lösungsweg (strukturiert für HTML-Generierung)
  schritte: [
    { titel: 'Abschnittstitel', elemente: [
      { typ: 'text', text: 'Erklärungstext' },
      { typ: 'gleichung', links: 'A', zeilen: [
        { operator: '=', ausdruck: 'a · b', ergebnis: false },
        { operator: '=', ausdruck: '5 · 4', ergebnis: false },
        { operator: '=', ausdruck: '20 cm²', ergebnis: true }
      ]}
    ]}
  ],

  // Fertiges HTML (für direkte Anzeige)
  html: '<h2 class="lw">Lösungsweg – Dreieck</h2><p class="st">Gegeben: ...</p>...',

  // Mehrdeutigkeit (immer vorhanden, Defaults für 2D/3D)
  eindeutig: true,           // false nur bei Triangle SsW mit mehrdeutigErlaubt
  anzahlLoesungen: 1,        // 1 oder >1
  loesungen: []              // [] oder [{ masse, html, schritte, umfang, flaecheninhalt/volumen, oberflaecheninhalt }, ...]
}
```

**Wichtig:** Bei `eindeutig: true` sind die Haupteigenschaften (`masse`, `html`, `schritte`, `umfang`, `flaecheninhalt`, `volumen`, `oberflaecheninhalt`) identisch mit `loesungen[0]`. Das Array `loesungen` ist bei Viereck/Körper **leer** (Performance), bei Triangle **immer befüllt** (auch bei 1 Lösung).

**Beispiele:**

| Solver | figur | typ | bezeichnung |
|--------|-------|-----|-------------|
| Triangle | `'dreieck'` | *(fehlt)* | `'Dreieck'` |
| Quadrilateral | `'viereck'` | `'raute'` | `'Raute'` |
| Solid | `'koerper'` | `'wuerfel'` | `'Würfel'` |

---

## 4. Solver-Base Utilities (`solver-base.js`)

### Konstanten
```javascript
DEG_TO_RAD, RAD_TO_DEG          // Grad ↔ Bogenmaß
ALLOWED_UNITS                   // Erlaubte Einheiten-Keys
INTERMEDIATE_DECIMALS: 4        // Genauigkeit für Zwischenschritte
EINHEIT_DEFAULT: { laenge: 'cm', flaeche: 'cm²', volumen: 'cm³' }
CSS_GEGEBEN: 'kg', CSS_BERECHNET: 'ks', CSS_HILFS: 'kh', CSS_ERGEBNIS: 'res'
```

### Helfer
```javascript
bereinige(x)                    // -0 → 0, endliche Prüfung
gerundet(x, stellen)            // true wenn x auf stellen Stellen gerundet ≠ x
fmtZahl(x, stellen, dezimalTrenn=',')  // Zahl → String (ohne Einheit, trailing zeros entfernt)
fmtWert(wert, einheit, stellen) // { text: '5 cm', raw: 5 } oder { text: 'a cm', raw: 'a' }
hatWert(v)                      // v !== undefined && v !== null
pruefePositiv(obj, kontext)     // wirft bei ≤0 oder nicht-Zahl
istObjekt(x)                    // plain object check
```

### Optionen & Formatierung
```javascript
normalizeOptions(options, defaults)  // → { einheit, stellen, mehrdeutigErlaubt, alleHoehen, given }
createFormatter(einheit, stellen)    // → Formatierer-Kontext (siehe unten)
```

**Formatierer-Kontext** (pro Solver-Aufruf neu erzeugen):
```javascript
const fmt = createFormatter(optionen.einheit, optionen.stellen);
// Eigenschaften:
fmt.einheit, fmt.stellen, fmt.FL, fmt.LE, fmt.VO
fmt.fmtZahl(x, s)          // → String (Zahl formatiert)
fmt.fmtWert(x, einheit, s) // → { text, raw }
fmt.fmtLaenge(x, s)        // → { text, raw } mit Längeneinheit
fmt.fmtFlaeche(x, s)       // → { text, raw } mit Flächeneinheit
fmt.fmtVolumen(x, s)       // → { text, raw } mit Volumeneinheit
fmt.fmtWinkel(x, s)        // → { text, raw } mit °
fmt.gVal(x)                // → '<span class="kg">5 cm</span>' (gegeben)
fmt.sVal(x)                // → '<span class="ks">5 cm</span>' (berechnet)
fmt.hVal(x)                // → '<span class="kh">5 cm</span>' (Hilfsgröße)
fmt.vVal(x)                // → '<span class="kg">5 cm³</span>' (Volumen gegeben)
fmt.wVal(x)                // → '<span class="kg">30°</span>' (Winkel gegeben)
```

**Wichtig:** `x` kann Zahl **oder** String (Symbol wie `'a'`, `'a²'`). Strings werden mit Einheit konkateniert, Zahlen formatiert.

### Schritt-Builder
```javascript
span(klasse, inhalt)                    // → '<span class="...">...</span>'
eq(links, zeilen, ergebnisHervorheben)  // → { typ: 'gleichung', links, zeilen: [...] }
textSchritt(text)                       // → { typ: 'text', text }
abschnitt(titel, elemente)             // → { titel, elemente }
mitErgebnis(elemente)                   // letzte Zeile letzter Gleichung → ergebnis:true
```

### HTML-Generierung
```javascript
schritteZuHtml(typ, bezeichnung, gegeben, schritte, optionen)
// optionen: { einheit, stellen, given }
// → fertiger HTML-String mit Klassen: .lw, .st, .sec, .eq, .kg, .ks, .kh, .res
```

### Ergebnis bauen
```javascript
buildResult(params)  // params siehe Ausgabe-Objekt oben
// Validiert Pflichtfelder, setzt Defaults für eindeutig/anzahlLoesungen/loesungen
```

### Validierung
```javascript
validateRequired(masse, pflichtFelder, typName)      // wirft bei fehlenden
validateVariants(masse, varianten, typName)          // genau eine Variante, → chosen Array
// varianten: [['a','b','c'], ['a','b','V']] etc.
```

---

## 5. Neuer Solver implementieren (Checkliste)

### 5.1 Datei-Struktur
```javascript
// js/mein-solver.js
(function (root, factory) {
  const exported = factory();
  root.MTGM einSolver = exported;
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
}(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // 1. Base laden
  const Base = globalThis.MTGSolverBase;
  if (!Base) throw new Error('MTGSolverBase nicht gefunden.');

  const { 
    // benötigte Exports aus solver-base.js
    DEG_TO_RAD, RAD_TO_DEG, EINHEIT_DEFAULT,
    CSS_GEGEBEN, CSS_BERECHNET, CSS_HILFS, CSS_ERGEBNIS,
    bereinige, gerundet, fmtZahl, fmtWert, hatWert, pruefePositiv, istObjekt,
    normalizeOptions, createFormatter, eq, textSchritt, abschnitt, mitErgebnis,
    schritteZuHtml, buildResult, validateRequired, validateVariants
  } = Base;

  // 2. Konstanten & Metadaten (solver-spezifisch)
  const TYPEN = { ... };  // oder KOERPER_META etc.

  // 3. Hilfsfunktionen (Variantenwahl, gegeben-Extraktion, etc.)
  function waehleVariante(masse, varianten) { ... }
  function gegebenAus(masse, variante) { ... }

  // 4. Haupt-Berechnungsfunktionen pro Typ/Körper
  function berechneTypA(masse, optionen) { ... }
  function berechneTypB(masse, optionen) { ... }

  // 5. Öffentliche API
  function berechneMeins(typ, masse, optionen) {
    const opts = normalizeOptions(optionen);
    const variante = waehleVariante(masse, ERLAUBTE_VARIANTEN[typ]);
    return TYP_FUNKTIONEN[typ](masse, opts);
  }

  return { berechneMeins };
}));
```

### 5.2 Berechnungsfunktion Muster
```javascript
function berechneTypA(masse, optionen) {
  // Formatter holen
  const { 
    FL, LE, VO, fmtLaenge, fmtFlaeche, fmtVolumen, 
    gVal, sVal, hVal, vVal, fmtWert 
  } = createFormatter(optionen.einheit, optionen.stellen);

  // Variante wählen (validiert Eingabe)
  const variante = waehleVariante(masse, [['a','b','c'], ['a','b','V']]);
  const ausVolumen = variante.includes('V');

  // Gegeben extrahieren (für HTML)
  const gegeben = gegebenAus(masse, variante);

  // Berechnungen (dimensionslos)
  const a = masse.a, b = masse.b;
  const c = ausVolumen ? masse.V / (a * b) : masse.c;

  // Herleitungsschritte (optional)
  const herleitung = ausVolumen ? [abschnitt('Titel', [
    textSchritt('Erklärung'),
    eq(gVal('A_G'), [`${gVal('a')} · ${gVal('b')}`, `${gVal(a)} · ${gVal(b)}`, fmtFlaeche(a * b)]),
    eq(hVal('c'), [`${vVal('V')} : ${gVal('A_G')}`, `${vVal(masse.V)} : ${fmtFlaeche(a * b)}`, fmtLaenge(c)])
  ])] : [];

  // Hauptberechnungen
  const flaeche = a * b;
  const volumen = ausVolumen ? masse.V : a * b * c;

  // Lösungsweg zusammenbauen
  const schritte = [
    ...herleitung,
    abschnitt('Volumen', [
      eq('V', [`${gVal('a')} · ${gVal('b')} · ${hVal('c')}`, fmtVolumen(volumen)], true)
    ]),
    // ... weitere Abschnitte
  ];

  // Ergebnis bauen
  return buildResult({
    figur: 'koerper',           // 'dreieck' | 'viereck' | 'koerper'
    typ: 'typA',                // spezifischer Typ
    bezeichnung: 'Typ A Name',
    einheit: optionen.einheit,
    gegeben,
    masse: { a, b, c, flaeche, volumen, ... },
    volumen,
    oberflaecheninhalt: ...,  // falls 3D
    schritte,
    html: schritteZuHtml('typA', 'Typ A Name', gegeben, schritte, { 
      einheit: optionen.einheit, stellen: optionen.stellen 
    })
  });
}
```

### 5.3 HTML-CSS-Klassen (erwartet von `schritteZuHtml`)
| Klasse | Verwendung |
|--------|------------|
| `.lw` | `<h2 class="lw">Lösungsweg – Name</h2>` |
| `.st` | `<p class="st">Text</p>` (Gegeben, Erklärungen) |
| `.sec` | `<section class="sec"><h3>Titel</h3>...</section>` |
| `.eq` | `<table class="eq">...</table>` |
| `.kg` | Gegebene Werte (`gVal`, `vVal`, `wVal`) |
| `.ks` | Berechnete Werte (`sVal`) |
| `.kh` | Hilfsgrößen (`hVal`) |
| `.res` | Letzte Zeile einer Gleichung (`ergebnis: true`) |

---

## 6. Fehlerbehandlung

Alle Validierungsfehler werfen `Error` mit deutschsprachigen Messages:

```javascript
// Eingabe prüfen
if (!masse || typeof masse !== 'object') 
  throw new Error('Die Maße müssen als Objekt übergeben werden.');

// Variante validieren (zentral)
const variante = validateVariants(masse, varianten, 'TypName');

// Positive Werte prüfen
pruefePositiv({ a: masse.a, b: masse.b }, 'TypName');

// Geometrische Constraints
if (h <= 0) throw new Error('Höhe muss positiv sein.');
if (winkel >= 180) throw new Error('Winkel muss < 180° sein.');
```

---

## 7. Triangle-Solver Besonderheit: Mehrdeutigkeit

Nur `MTGTriangleSolver` kann `eindeutig: false` zurückgeben.

**Auslösung:** SsW-Fall (z.B. `a=5, b=7, alpha=30`) mit Option `mehrdeutigErlaubt: true`.

**Rückgabe:**
```javascript
{
  eindeutig: false,
  anzahlLoesungen: 2,
  loesungen: [
    { masse: {...}, html: '...', schritte: [...], umfang: ..., flaecheninhalt: ... },
    { masse: {...}, html: '...', schritte: [...], umfang: ..., flaecheninhalt: ... }
  ],
  // + erste Lösung flach auf oberster Ebene
}
```

**Consumer-Code:**
```javascript
const erg = MTGTriangleSolver.berechneDreieck(masse, { mehrdeutigErlaubt: true });
if (erg.eindeutig) {
  zeichneDreieck(erg.masse);
} else {
  erg.loesungen.forEach((l, i) => zeichneDreieck(l.masse, `Lösung ${i+1}`));
}
```

---

## 8. Laden & Initialisierung

**Reihenfolge beachten:** `solver-base.js` **muss vor** den Spezial-Solvern geladen werden.

```html
<script src="js/solver/solver-base.js"></script>
<script src="js/solver/triangle-solver.js"></script>
<script src="js/solver/quadrilateral-solver.js"></script>
<script src="js/solver/solid-solver.js"></script>
<!-- oder ES Module -->
```

Globale Objekte nach Laden:
- `window.MTGSolverBase` (nur intern)
- `window.MTGTriangleSolver` → `{ berechneDreieck, ... }`
- `window.MTGQuadrilateralSolver` → `{ berechneViereck, ... }`
- `window.MTGSolidSolver` → `{ berechneKoerper, berechne, ... }`

---

## 9. Test-Beispiele

```javascript
// Triangle
MTGTriangleSolver.berechneDreieck({a:3, b:4, c:5}, {stellen:2});
MTGTriangleSolver.berechneDreieck({a:5, b:6, gamma:30}, {stellen:2});
MTGTriangleSolver.berechneDreieck({a:5, alpha:30, beta:60}, {stellen:2});
MTGTriangleSolver.berechneDreieck({a:5, b:7, alpha:30}, {stellen:2, mehrdeutigErlaubt:true});

// Quadrilateral
MTGQuadrilateralSolver.berechneViereck('quadrat', {a:5}, {stellen:2});
MTGQuadrilateralSolver.berechneViereck('raute', {a:5, alpha:60}, {stellen:2});

// Solid
MTGSolidSolver.berechneKoerper('wuerfel', {a:5}, {stellen:2, einheit:{laenge:'cm', flaeche:'cm²', volumen:'cm³'}});
MTGSolidSolver.berechne('zylinder', {r:3, h:5}, {stellen:2});  // Alias
```

---

## 10. Erweiterungs-Punkte

| Erweiterung | Wo |
|-------------|-----|
| Neue Dreiecks-Variante | `triangle-solver.js`: `waehleVariante`, `loeseIntern` |
| Neues Viereck | `quadrilateral-solver.js`: `TYPEN`, `berechneViereck` switch |
| Neuer Körper | `solid-solver.js`: `KOERPER_META`, `berechneKoerper` switch |
| Neue Einheit | Option `einheit` übergeben, Base kümmert sich um Fallbacks |
| Mehrdeutigkeit in anderen Solvern | `buildResult` Default überschreiben, `loesungen` befüllen |

---

*Stand: 2026-11-29 – MTG Solver Interface v1.0*