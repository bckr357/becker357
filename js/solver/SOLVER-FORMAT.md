# Solver-Format (MTG)

Alle Solver (Dreieck, Viereck, Körper, Kreisfiguren, Geraden, weitere) halten sich an dieses Format. Die gemeinsame Logik steckt in `solver-base.js`.

```
solver-base.js  →  triangle-solver.js  →  quadrilateral-solver.js  →  solid-solver.js
 (Rechenweg-Engine)   (Dreieck)             (Vierecke)                 (Körper; Prisma nutzt Dreieck + Viereck)
```

## Modul
- Eine Datei pro Solver, API-Objekt `MTG<Name>Solver` (Basis: `MTGSolverBase`); dasselbe Objekt über `globalThis`/`window` **und** `module.exports`.
- Abhängigkeiten nur über `globalThis.MTG<Name>Solver` (vorher die Datei laden; unter Node genügt `require`). `solver-base.js` kommt zuerst; verschachtelte Solver (Prisma → Dreieck/Viereck) werden erst beim Aufruf aufgelöst.
- Jeder Solver exportiert `typen` (Metadaten für Oberflächen): je Typ `bezeichnung`, `felder`, `varianten` (vollständige Eingabesätze), `labels`, `hinweis`, `beispiel`, ggf. `beispiele`. Das Viereck exportiert zusätzlich `eckenhinweis`. (Das alte Feld `name` ist entfallen.)

## Einstieg
`Solver.berechne(typ, masse, optionen)` gilt für alle Solver. Beim Dreieck ist `typ` immer `'dreieck'`. Mit `Solver.typen` lassen sich Eingabefelder und Varianten ermitteln.
- `masse`: flaches Objekt, Längen > 0, Winkel in Grad (`alpha`, `beta`, `gamma`, `delta`). Aliase (`α`, `al`, `h_a`, `a_1`, `A_1`) und Texte wie `"3,5 cm"` werden angenommen; im Ergebnis stehen nur kanonische Schlüssel.
- Ungültige Eingaben: `throw new Error('<deutsche, schülertaugliche Meldung>')`, nie `null`/stilles Ignorieren. Unbekannte Optionen und Eingabefelder werden abgelehnt. Mehrere Varianten gleichzeitig oder überzählige Angaben sind „überbestimmt“.

### Optionen (für alle Solver gleich)

Mit `loesungFuer: ['oberflaecheninhalt']` beschränkt der Solver den ausführlichen und den kurzen Rechenweg auf die ausgewählten Größen und ihre Abhängigkeiten. Die vollständigen Maße stehen dem Renderer weiterhin zur Verfügung. Für die Übersicht kennzeichnet `groessen[].ziel` die angefragten Größen und `groessen[].benoetigt` deren Abhängigkeiten einschließlich der Ziele selbst. Ohne Auswahl gelten die Kennzahlen der Figur als Ziele.

Für MathJax übergibt die Geometrie-UI `formelsatz: 'tex'` und verwendet `html` und `kurzHtml` direkt.
| Option | Standard | Bedeutung |
|---|---|---|
| `rundung` | `'zwischen'` | Rundungsmodus, siehe unten |
| `stellen` | `2` | Nachkommastellen der Endergebnisse (und aller Werte bei `'exakt'`/`'durchgehend'`) |
| `zwischenstellen` | `4` | Nachkommastellen der Zwischenergebnisse bei `'zwischen'` (mindestens `stellen`) |
| `einheit` | cm / cm² / cm³ | `{ laenge, flaeche, volumen }`; Längeneinheiten nur `''`, `mm`, `cm`, `dm`, `m`, `km`; Flächen-/Volumeneinheit werden aus der Länge abgeleitet |
| `mehrdeutigErlaubt` | `true` | `true`: alle Lösungen liefern; `false`: bei mehreren Lösungen Fehler |
| `given` | `true` | `false` blendet den „Gegeben“-Block aus |
| `inlineStil` | `false` | `true` ergänzt Inline-Styles als Rückfall, falls die Seite die CSS-Klassen nicht gestaltet |
| `formelsatz` | `'html'` | `'tex'`: Gleichungen (Gegeben, Gleichungszeilen, Umformungen, `kurzLoesungsweg`) als TeX in `\( … \)` für MathJax; mit Brüchen, Wurzeln und den Klassen `kg`/`ks`/`kh`/`res` über `\class{…}{…}`. Erklärtexte bleiben HTML. Zellen, die sich nicht umwandeln lassen, bleiben HTML. Die Seite muss danach `MathJax.typesetPromise` aufrufen (MathJax 4, Standardpakete genügen: `\class` wird über `autoload` geladen) |

Dichte (nur Körper): `einheit.dichte` ∈ `'g/cm³'` (Masse in g), `'kg/dm³'`, `'kg/m³'` (kg), `'t/m³'` (t); Standard abhängig von der Längeneinheit (dm → kg/dm³, m → kg/m³, sonst g/cm³). `einheit.masse` und `einheit.dichteVolumen` leitet der Solver daraus ab.

Typspezifisch: Viereck `alleHoehen` (auch nicht benötigte Höhe h_b im ausführlichen Weg), Viereck `diagonale` (nur `allgemein`, siehe unten; beim Prisma mit Grundfläche `allgemein` ebenfalls möglich); Körper `grundflaeche` (nur Prisma: `'dreieck'` oder ein Viereck-Typ; alte Kürzel `al`, `pa`, `tr`, `ra` gehen weiter).

### Rundungsmodi
Zahlen im Lösungsweg werden **tatsächlich** so berechnet, wie sie angezeigt werden: Jede Größe entsteht aus den davor verwendeten Werten.

| `rundung` | Rechnen | Anzeige |
|---|---|---|
| `'exakt'` | mit exakten Werten | alles auf `stellen` gerundet (≈ statt =) |
| `'durchgehend'` | jede berechnete Größe wird auf `stellen` gerundet und so weiterverwendet | alles `stellen` |
| `'zwischen'` | Zwischenergebnisse auf `zwischenstellen`, Endergebnisse (Umfang, Fläche, Volumen, Oberfläche) auf `stellen` gerundet und so weiterverwendet | Zwischenwerte `zwischenstellen`, Endergebnisse `stellen` |

**Verhältniswerte in Umkehrfunktionen** (`sin⁻¹`, `cos⁻¹`, `tan⁻¹`) werden in allen Modi mit mindestens 4 Stellen gerundet (bei `'durchgehend'` also nicht auf 2); liegt das Verhältnis nahe bei ±1, mit 7 Stellen. Sonst würde ein Winkel um bis zu 0,6° verfälscht, und `sin(89,5°) = 0,99996` würde zu 1 und der Winkel zu 90°. Verlangt eine Rundung ein Verhältnis > 1, gibt es eine Meldung mit Hinweis auf den Rundungsmodus.

Gegebene Werte werden nie gerundet (sie stehen so da, wie eingegeben); π bleibt exakt. Bei `'durchgehend'`/`'zwischen'` sind die Zahlen in `masse` und die Kennzahlen die gerundeten, tatsächlich verwendeten Werte; bei `'exakt'` sind sie ungerundet. Rundung ist kaufmännisch (0,5 weg von Null); `≈` erscheint, sobald die angezeigte Zahl vom ungerundeten Rechenergebnis abweicht.

## Ergebnis
```
{ figur, typ, <domäne>, bezeichnung, einheit, rundung, gegeben, masse, <kennzahlen…>, hinweise,
  schritte, kurzschritte, html, kurzHtml, kurzLoesungsweg, formeln, groessen, zwischenwerte,
  eindeutig, anzahlLoesungen, loesungen, loesungsnummer }
```
| Feld | Inhalt |
|---|---|
| `figur`, `typ` | Domäne und Typ: Dreieck `dreieck`/`dreieck`, Viereck `viereck`/`raute`, Körper `koerper`/`kegel` |
| `<domäne>` | Zusätzlich Typkennung unter dem Domänennamen (`viereck: 'raute'`, `koerper: 'kegel'`) |
| `rundung` | `{ modus, stellen, zwischenstellen }` (tatsächlich verwendet) |
| `gegeben` | tatsächlich verwendete Eingaben, kanonische Schlüssel |
| `groessen` | Metadaten je sichtbarer Ergebnisgröße: `schluessel`, `wert`, `art`, `einheit`, `symbol`, `bezeichnung`, `gegeben` und `ziel`. `bezeichnung` enthält das Formelzeichen und verwendet für Tiefindizes HTML (`<sub>`), etwa `Grundfläche A<sub>G</sub>`. Bei Eingabealiasen bezieht sich `gegeben` auf die zugehörige Ergebnisgröße. |
| `masse` | alle Maße (gegeben + berechnet) ohne Kennzahlen und Hilfsgrößen, keine doppelten Schlüssel |
| `<kennzahlen>` | Dreieck/Viereck `umfang`, `flaecheninhalt`; Körper `volumen`, `oberflaecheninhalt` (+ `koerpermasse` bei gegebener Dichte). Nicht berechenbare Kennzahlen fehlen (kein `null`). |
| `hinweise` | Liste deutscher Hinweise (z. B. „Oberfläche aus A₁, A₂ nicht berechenbar“) |
| `schritte` | ausführlicher Lösungsweg (Abschnitte, s. u.): alle berechneten Größen |
| `zwischenwerte` | Benötigte Hilfsgrößen im selben Zeilenformat wie `groessen`, etwa Teilflächen eines Vierecks. Sie stehen der Übersicht zur Verfügung. |
| `kurzschritte` | Kurzlösungsweg im selben Format mit den benötigten Größen in Rechenreihenfolge. Wo eine Formel vorliegt, folgen auf die Formel die eingesetzten Werte und das Ergebnis. |
| `html`, `kurzHtml` | `schritteZuHtml(…)` der beiden Wege |
| `formeln` | Pro berechneter Größe eine einzelne symbolische Gleichung für die Tabelle, auch für Größen außerhalb von `loesungFuer`. Konstante Werte wie rechte Winkel erscheinen als direkte Gleichung. |
| `kurzLoesungsweg` | Objekt `{ größe: 'A = … ≈ …' }` mit den Kurzgleichungen für beide Bereiche der Übersicht |

**Alle Lösungen:** `loesungen` enthält immer alle Lösungen (auch bei nur einer), jede im selben Format mit `loesungsnummer`; die oberste Ebene entspricht Lösung 1 plus `eindeutig` und `anzahlLoesungen`. Mehrere Lösungen gibt es z. B. bei SsW und Seite+Höhe+Seite (Dreieck), Teildreiecke mit SsW im allgemeinen Viereck (auch konkav) und beim Prisma mit mehrdeutiger Grundfläche.

Typspezifische Zusatzfelder stehen auf oberster Ebene (Prisma: `grundflaechenart`, `grundflaechenBezeichnung`, `grundflaechenMasse`; `masse.grundflaeche` ist der Flächeninhalt, nie die Art).

## Dichte und Masse (nur Körper)

Mit `{ V, dichte }` lässt sich die Masse für jede Körperart berechnen. Außer beim Würfel bestimmen diese Angaben keine eindeutigen Längen. Diese Ergebnisse tragen `nurMasse: true` und `darstellbar: false`. Beim Würfel bleibt die vollständige Berechnung aus dem Volumen erhalten.

| Körper | Weitere zulässige Eingaben |
|---|---|
| Würfel | `{ AO }` mit dem Oberflächeninhalt |
| Quader | `{ a, c, u }` mit dem Umfang der Grundfläche |
| Pyramide | `{ a, b, ha, hb }` mit beiden zueinander passenden Seitenhöhen |
| Zylinder | `{ d, h }` mit dem Durchmesser |
| Kugel | `{ d }` mit dem Durchmesser |
| Hohlzylinder | `{ R, wand, h }` mit Außenradius und Wandstärke |
| Kegelstumpf | `{ r, R, s }` mit der Mantellinie |
| Quadratischer Pyramidenstumpf | `{ a1, a2, ha }` mit der Seitenhöhe |

Optional bei jedem Körper: `masse.dichte` (ρ, > 0, in `einheit.dichte`). Dann gibt es zusätzlich die Kennzahl `koerpermasse` (m = ρ · V, in `einheit.masse`) und einen Abschnitt „Masse m“; liegt das Volumen in einer anderen Einheit als die Dichte, wird es im Lösungsweg umgerechnet. `solid-solver.js` exportiert `stoffe` (`[{ name, dichte }]`, Dichten in g/cm³ = kg/dm³ = t/m³, Richtwerte bei etwa 20 °C). Rundet das Endvolumen auf 0, gibt es eine Fehlermeldung statt „0 kg“.

## Allgemeines Viereck: Zerlegung in zwei Teildreiecke
Das allgemeine Viereck nimmt beliebige Angaben aus **allen 10 Werten** (a, b, c, d, α, β, γ, δ, e, f); 5 unabhängige Werte bestimmen es, weitere werden auf Widerspruch geprüft. Es wird an einer Diagonale geteilt (`diagonale: 'AC' | 'BD' | 'auto'`, Standard `'auto'`: beide probieren, alle Lösungen sammeln):

| Teilung | Teildreiecke | Teilwinkel |
|---|---|---|
| A–C (e) | ABC (a, b, e; α₁, β, γ₁) und ACD (e, c, d; α₂, γ₂, δ) | α = α₁ + α₂, γ = γ₁ + γ₂ |
| B–D (f) | ABD (a, d, f; α, β₁, δ₁) und BCD (b, c, f; β₂, γ, δ₂) | β = β₁ + β₂, δ = δ₁ + δ₂ |

- Jedem Teildreieck übergibt der Viereck-Solver drei bestimmende Werte (SSS vor SWS vor WSW, SsW zuletzt) an den **Dreieck-Solver**; dessen Rückgaben liefern die Werte des Vierecks. Weitere Angaben zum Teildreieck werden mit Toleranz (1 % + 0,02 bzw. 1°) geprüft; passen sie nur näherungsweise, steht ein Hinweis in `hinweise`. Die andere Diagonale folgt zuletzt aus einem Hilfsdreieck. Umfang = a + b + c + d, Fläche = A₁ + A₂.
- Die gewählte Diagonale liegt im Viereck. Winkel an ihren Endpunkten dürfen überstumpf sein (konkav); ein überstumpfer Winkel an einer anderen Ecke ergibt die Meldung, die andere Diagonale zu nehmen. Nicht abgedeckt: Vierecke, deren gegebene Werte nur über eine **außen** liegende Diagonale lösbar wären (nur die Teilung an einer inneren Diagonale wird gerechnet).
- Ergebnis zusätzlich: `diagonale` (`'AC'`/`'BD'`), `diagonaleBezeichnung` (`'A–C'`/`'B–D'`). Der Lösungsweg enthält die Abschnitte „Teildreieck ABC: …“ (jeweils mit dem Dreieck-Lösungsweg), „Teilwinkel …“, „Hilfsdreieck …“; der Kurzlösungsweg nur die benötigten Größen der Teildreiecke.
- Für andere Solver nutzbar: Der Dreieck-Solver akzeptiert die internen Optionen `symbole` (z. B. `{ a: 'b', alpha: 'α<sub>1</sub>' }`), `kurzFuer` (Größen für den Kurzweg) und `zwischenergebnis` (Umfang/Fläche zählen als Zwischenergebnis, damit mit `zwischenstellen` gerechnet wird); `rw.block({ werte, deps, sektionen, kurzSektionen })` bindet ein Teilergebnis ein, `kurzSektionen` darf eine Funktion der benötigten Größen sein.

## Neu am 19.12.2026 – Geraden und Winkel

Nach `solver-base.js` die Datei `line-solver.js` laden. `MTGLineSolver.berechne(typ, masse, optionen)` und `berechneGeraden` verwenden dieselbe Schnittstelle wie die anderen Solver. Alle Varianten stehen unter `typen[typ].varianten`. Die UI nutzt `felder` für Eingaben und `zeichenmasse` für die vollständige Liste der Beschriftungen.

| Typ | Eingabe | Besonderheit |
|---|---|---|
| `geradenkreuzung` | ein Winkel | Scheitel- und Nebenwinkel |
| `parallelen` | ein Winkel an einer der beiden Kreuzungen | Stufen- und Wechselwinkel |
| `geradenbuendel` | zwei verschiedene Scheitelwinkelpaare | drei Geraden durch einen Punkt |
| `dreieck`, `dreieckBeweis` | zwei verschiedene Ecken | mit Beweisparallele zusätzlich ε, φ, ε′, φ′ als berechnete Winkel |
| `viereck` | drei verschiedene Ecken | konvexe Figur |
| `viereckParallel` | je eine Ecke aus 1/4 und 2/3 | Seiten 1–2 und 3–4 parallel |
| `strahlensatz`, `sanduhr` | vier Längen, ein vollständiges Paar und je ein Wert aus den übrigen Paaren | ZA/ZA′, ZB/ZB′, AB/A′B′. AA′ und BB′ folgen aus Differenz bzw. Summe. |

**Erweiterung der Basis.** `artFuerFeld` erkennt indizierte und gestrichene Winkel wie `alpha1`, `betaStrich` sowie ε und φ einschließlich ihrer gestrichenen Varianten. Das gilt auch für die Eingabeprüfung mit Gradzeichen. Der TeX-Konverter setzt gestrichene Winkel und Strecken mit Überstrich. Die Rechenweg-Engine, Optionen und das gemeinsame Ergebnisformat bleiben unverändert.

**Geradenspezifisch.** `saetze[schluessel]` benennt die Regel der jeweiligen Größe für die Lösungstabelle. Ohne Zielauswahl werden alle fehlenden Größen berechnet und erklärt. `loesungFuer` filtert wie gewohnt den Rechenweg. Der Solver prüft die Dreiecksungleichungen und bei der normalen Strahlensatzfigur den Abstand der Parallelen. Verzerrung erfolgt ausschließlich im Renderer.

```js
const ergebnis = MTGLineSolver.berechne('parallelen', {alpha: 65},
  {loesungFuer: ['betaStrich'], formelsatz: 'tex'});
```

**Oberflächen und Tests.** `geometrie-aufgaben.js` nach dem Geradensolver laden. Die Vorlagen unter `geometrieAufgaben.geraden` versorgen die Geometrie-UI und das Werkzeug in der Visualisierung. `node tests/line-solver.test.js` prüft alle 464 Kombinationen von Eingabefeldern einschließlich Rückrechnung, Zielauswahl und Zufallswerten.

## Ähnlichkeit und Strahlensätze

Nach `solver-base.js` und `line-solver.js` folgen `similarity-solver.js` und optional `../geometrie-aufgaben.js`. Die Familie `aehnlichkeit` umfasst `dreieck`, `streckung`, `strahlensatz`, `sanduhr`, `quadrat` und `wuerfel`. Der Solver übernimmt die beiden Strahlensatztypen und deren Rechenwege aus `MTGLineSolver`. Die Geometrie-UI blendet diese Typen aus.

Für Streckungen, Quadrate und Würfel genügen `a` sowie der positive Faktor `k` oder die Bildlänge `bildA`. Beim Dreieck kommen `b` und `c` hinzu. Bei der zentrischen Streckung bezeichnen `a` und `bildA` die Abstände ZA und ZA′. Alle Eingabesätze stehen in `typen[typ].varianten`. Die freie Gegenprobe `strahlen(zeichnungsmasse, faktorB, sanduhr)` liefert nur Zeichnungsmaße für den Vergleich ohne Parallelitätsannahme.

```js
const solver = MTGSimilaritySolver;
const vorlage = geometrieAufgaben.aehnlichkeit.find(v => v.typ === "wuerfel");
const { eingabe, bild, loesung, ziele, kennung } = generiereGeometrieAufgabe({
  dom: "aehnlichkeit", vorlage, solver,
  variante: ["a", "bildA"], ziel: "bildVolumen", rundung: "exakt"
});
const svg = MTGSimilarityRenderer.zeichneAlsSvg(bild, {
  zeige: { berechneteWerte: false }
});
```

Ohne `variante` gilt der erste Eingabesatz. Ohne `ziel` werden alle fehlenden Größen berechnet. Für die nächste Aufgabe kann `kennung` als `letzte` übergeben werden. Für den Aufgabentext die Angaben aus `eingabe` einschließlich eines gegebenen Faktors k verwenden.

## Kreisfiguren (circle-solver.js)
`berechneKreisfigur(figur, masse, optionen)` mit `figur` ∈ `kreis | kreisring | sektor | bogen` (API-Objekt `MTGCircleSolver`, nur `solver-base.js` nötig; Kurzformen `berechneKreis`, `berechneKreisring`, `berechneSektor`, `berechneBogen`). Ergebnis: `figur: 'kreisfigur'`, `typ`, `kreisfigur`, dazu `darstellbar`/`darstellbarFehlt`.

| Figur | Eingaben (eine Variante) | Kennzahlen |
|---|---|---|
| Kreis | `r` \| `d` \| `u` \| `A` | `umfang`, `flaecheninhalt` |
| Kreisring | `r,R` \| `r,b` \| `R,b` \| `r,A` \| `R,A` \| `b,A` (r innen, R außen, b Ringbreite, A Ringfläche) | `umfang` (Außen- plus Innenumfang), `flaecheninhalt` (Ringfläche) |
| Sektor | `r,alpha` \| `r,b` \| `r,A` \| `alpha,b` \| `alpha,A` \| `b,A` (b Bogenlänge, A Sektorfläche) | `umfang` (b + 2 · r), `flaecheninhalt` |
| Bogen | `r,alpha` \| `r,b` \| `alpha,b` | `bogenlaenge`, `sehne` |

Der Mittelpunktswinkel liegt zwischen 0° und 360° (`winkelMax`). Eine gegebene Kennzahl (u, A, b beim Bogen) wird wie ein gegebenes Volumen mit `rw.gegeben(…, { eingabe, ziel: true })` angelegt. Verhältnisgleichungen (Bogen : Umfang = α : 360°) stehen als Äquivalenzumformung (`weg`). Test: `node tests/circle-solver.test.js` (Rückrechnung aller Varianten, alle Rundungsmodi, beide Formelsätze, Fehlerfälle).

## Prisma
`berechneKoerper('prisma', { h, …Maße der Grundfläche }, { grundflaeche: 'raute' })`. Die Grundfläche rechnet der Dreieck- bzw. Viereck-Solver (alle Typen und Varianten dort, z. B. Raute aus e, f). Die Höhe der Grundfläche (Raute, Trapez) heißt im Prisma `hG`, weil `h` die Prismenhöhe ist. Der Lösungsweg enthält den Weg der Grundfläche als Abschnitte „Grundfläche (…): …“.

## TeX-Satz (Option `formelsatz: 'tex'`)
Die Solver beschreiben Größen weiter als HTML-Zeichenketten. Erst beim Ausgeben (`schritteZuHtml`, `kurzLoesungsweg`) wandelt `solver-base.js` jede Zelle in TeX um: `a : b` wird zum Bruch (äußere Klammern entfallen), `√(…)` zur Wurzel, `x²`, `sin⁻¹`, `60°`, Einheiten (`5 cm` → `5\,\mathrm{cm}`), Indizes (`<sub>`) und Farbklassen (`\class{kg}{…}`); Ergebniszeilen erhalten `\class{res}{\mathbf{…}}`, die Umformung `\mid`. Der Umformungsmodus lässt führende Operatoren und Wörter zu (`| · c`, `| umstellen`). Ergebnisobjekt, `schritte` und Kurzlösungswege als Daten bleiben unverändert; nur `html`, `kurzHtml` und `kurzLoesungsweg` ändern sich. `Base.texAusHtml(html, umformung?)` liefert das TeX einer Zeile oder `null`.

## Lösungsweg
```
schritte = [ { titel, elemente: [ Element, … ] }, … ]
Element  = { typ: 'text', text }                                   // HTML
         | { typ: 'gleichung', schluessel, abhaengigkeiten, links, zeilen: [ { operator, ausdruck, ergebnis } ] }
```
- `schluessel` ordnet die Gleichung der berechneten Größe zu. `abhaengigkeiten` enthält die direkt verwendeten Schlüssel. Der ausführliche Schritt enthält mit `kurz` seine Kurzgleichung. Die Reihenfolge für die Schrittnavigation folgt `schritte`.
- Eingebettete Gleichungen verwenden die Schlüssel der übergeordneten Figur. Bei Teildreiecken enthält `teilflaeche` die Ecken, etwa `ABC` oder `ACD`. Diese Zuordnung bleibt auch in der Grundfläche eines Prismas erhalten.
- `operator` ist `'='` oder `'≈'`; `≈` setzt der Solver automatisch; `links`/`ausdruck`/`text` sind HTML.
- **Äquivalenzumformung (nur ausführlicher Weg):** Eine Zeile darf zusätzlich eine eigene linke Seite `links` (sonst gilt die des Elements; `''` = Fortsetzungszeile) und eine Umformung `umformung` (HTML, erscheint als `| · c` hinter der Gleichung) haben. Gleichungen mit Sinus, Kosinus, Tangens, Sinus-/Kosinussatz, Pythagoras (Kathete, Seitenhöhe, Höhe im Kegel/in der Pyramide) und Flächengleichheit beginnen mit dem Ansatz (erst mit Symbolen, dann mit Werten), es folgen die Umformungen, dann die aufgelöste Gleichung und das Ergebnis. Der Kurzlösungsweg nutzt diese Zeilen nicht und bleibt unverändert.
- Zeilen je Gleichung: Formel → eingesetzt → (Zwischenschritte) → Ergebnis. Winkel über Umkehrfunktion: erst das Verhältnis (`sin(α) = …`), dann `α = sin⁻¹(…)`.
- `ergebnis: true` nur auf der letzten Zeile der Endergebnisse, nie bei Zwischenwerten.
- Ein Abschnitt je gesuchter Größe bzw. Größengruppe, Titel mit Formelzeichen (`Volumen V`). Kurzlösungsweg: Abschnitt „Benötigte Größen“, dann je Endergebnis ein Abschnitt.
- CSS-Klassen: `lw`, `sec`, `st`, `eq`, `l`, `um` (Spalte der Umformung; optional `.eq td.um{padding-left:1.5em;white-space:nowrap}`), `res` und die Farbklassen — **einheitlich für alle Solver**: `kg` = gegeben, `ks` = berechnet, `kh` = eingesetzter Hilfswert (z. B. Quadrat einer Zahl in einer Zwischenzeile).
- Markup tabellenbasiert: `<h2 class="lw">`, `<p class="st">Gegeben: …</p>`, `<section class="sec"><h3>…</h3>`, `<table class="eq"><tr><td class="l">…</td><td>…</td><td>…</td></tr>…</table>`.
- `schritteZuHtml(typ, gegeben, schritte, optionen)` bzw. `schritteZuHtml(typ, bezeichnung, gegeben, schritte, optionen)`. Symbole und Terme erhalten nie eine Einheit; Winkel ohne Leerzeichen (`60°`), sonst festes Leerzeichen. `optionen`: `einheit`, `stellen`, `given`, `inlineStil`, `titel` (Standard „Lösungsweg“), `gegebenInfo`.

## Rechenweg-Engine (solver-base.js)
Ein Solver beschreibt jede Größe **einmal**; Zahlenwert, ausführlicher und kurzer Lösungsweg entstehen daraus.
```js
const rw = Base.neuerRechenweg(opt);            // opt = Base.normalizeOptions(optionen, { erlaubt: [...] })
rw.gegeben('r', 3);                              // gegebene Größe (o: art, sym, eingabe, ziel, inMasse)
rw.def('mantellinie', {                          // berechnete Größe
  abschnitt: 'Mantellinie s', text: 'Satz des Pythagoras …', sym: 's',
  formel: '√({r^2} + {h^2})',                    // {r} = Größe, {r^2}/{r^3} = Potenz (eingesetzt in Klammern)
  fn: v => Math.hypot(v.r, v.h),                 // v = bereits berechnete Werte (Abhängigkeiten werden automatisch erfasst)
  zwischen: (v, f) => [`√(${f.fl(v.r ** 2)} + ${f.fl(v.h ** 2)})`],   // optionale Zwischenzeilen
  ziel: false });                                // true = Endergebnis (Rundung, Hervorhebung, Kurzweg)
rw.defWinkel('beta', { fkt: 'sin', formel: '{h} : {a}', q: v => v.h / v.a, umrechnung: { text: '180° − ', f: w => 180 - w } });
rw.block({ werte, sektionen, kurzSektionen });   // fremden Rechenweg einbetten (Prisma)
return rw.ergebnis({ figur, typ, bezeichnung, ziele: ['volumen', 'oberflaecheninhalt'] });
```
`weg` (bei `def`/`defWinkel`): Ansatz und Umformungen für den ausführlichen Weg, `[{ l, r, umf? }]` mit Vorlagen `{größe}` (Symbol bzw. eingesetzter Wert, `{a^2}` = Quadrat) und `[[größe]]` (gesuchte Größe, bleibt Symbol). Zeile 1 ist der Ansatz; die aufgelöste Zeile folgt automatisch aus `formel`, bei `defWinkel` danach das Verhältnis mit `| sin⁻¹` (bzw. `cos⁻¹`, `tan⁻¹`). Beispiel: `rw.def('c', { …, formel: '{h} : sin({alpha})', weg: [{ l: 'sin({alpha})', r: '{h} : [[c]]', umf: '· [[c]]' }, { l: '[[c]] · sin({alpha})', r: '{h}', umf: ': sin({alpha})' }] })`.
Weitere Optionen von `def`: `art` (`laenge|flaeche|volumen|winkel|zahl`), `hilfs` (nicht in `masse`), `ohneEinges`, `nurErgebnis`, `pruefe(v)` (liefert Fehlertext), `fehler`. Ist ein Endergebnis gegeben (z. B. Volumen), wird es mit `rw.gegeben('volumen', V, { eingabe: 'V', ziel: true })` angelegt.

## Neuer Solver – Checkliste
1. UMD-Hülle und Export wie oben, Name `MTG<Name>Solver`; `typen` exportieren.
2. Einstieg `berechne<Gegenstand>`, `Base.normalizeOptions(optionen, …)` pro Aufruf (kein globaler Zustand), `Base.normalisiereMasse(…)` und `Base.validateVariants(…)` für die Eingabe.
3. Größen mit `rw.def`/`rw.defWinkel` beschreiben, Ergebnis mit `rw.ergebnis(…)`, mehrere Lösungen mit `Base.buildSolutionSet(…)`.
4. Fälle in `tests/solver.test.js` (Liste `FAELLE`) eintragen, `node tests/solver.test.js` ausführen (prüft u. a. alle drei Rundungsmodi, Kurzlösungsweg, HTML, Fehlerfälle).

## Renderer
Renderer (`triangle-renderer.js` u. a.) lagen dieser Überarbeitung nicht vor und wurden nicht angepasst. Grundsätze bleiben: ein Renderer zeichnet das Ergebnis eines Solvers und rechnet nichts selbst; er liest `<typ>`, `masse`, `gegeben`, `einheit`. Die Farbsemantik `'rolle'` (gegeben / berechnet) ist jetzt in allen Solver-Ergebnissen identisch; ein Körper-Renderer braucht dafür keine eigene Entscheidung mehr.

## Dreieck: Rechenwegregeln (Stand 1.3)
- Sind alle drei Seiten bekannt, werden Winkel mit dem **Kosinussatz** berechnet (Vorrang vor dem Sinussatz, der bei Winkeln nahe 90° ungenau ist); der letzte Winkel folgt aus der Winkelsumme.
- Ist ein rechter Winkel bekannt, fallen zwei Höhen mit Katheten zusammen (`h_a = b` bei γ = 90° usw.); der Flächeninhalt wird dann aus den beiden Katheten berechnet.

## Exakte Zeichnungsmaße und gegebene Ziele

Jede Lösung enthält `zeichnungsmasse` aus der exakten Berechnung derselben Eingaben. `masse`, `groessen` und der Rechenweg folgen dem gewählten Rundungsmodus. Die Zeichnungsmaße enthalten auch die berechneten geometrischen Größen. Bei mehreren Lösungen werden die exakten Zeichnungsmaße anhand der Winkel und Strecken der jeweiligen Lösung zugeordnet.

`darstellbar` und `darstellbarFehlt` sind für alle Familien vorhanden. Sie beziehen sich auf die exakten Maße der konkreten Figur. Ob zusätzlich eine Standardvorlage verfügbar ist, entscheidet der Renderer.

`loesungFuer` akzeptiert auch gegebene Größen. Sie behalten `gegeben: true`, erhalten `ziel: true` und einen Eintrag in `hinweise`. Der kurze und der ausführliche Lösungsweg zeigen den Hinweis auch bei ausgeblendetem Gegeben-Block. Der Geradensolver verwendet für berechnete Winkel standardmäßig zwei Nachkommastellen, auch bei `rundung: 'zwischen'`.

## Funktionen

`function-solver.js` stellt `MTGFunctionSolver` ohne DOM-Abhängigkeit bereit. Die UI wählt die zufälligen Parameter. Eine Berechnung für die Gerade f(x) = 2x + 1 und drei Tabellenwerte sieht so aus.

```js
const S = MTGFunctionSolver.create({ unit: "rad", dec: true, rounding: "exakt" });
const f = { a: 2, b: 1 };
const result = S.berechne("l", f, [-1, 0, 1]);
const weg = S.loesung("l", [f], { hinweis: false });
const punkt = S.lineIntersection(f, { a: -1, b: 7 });
```

| Schlüssel | Parameter | Term |
| --- | --- | --- |
| l | a, b | ax + b |
| q | a, b, c, form = g | ax² + bx + c |
| q | a, b, form = n oder v | x² + ax + b bzw. (x + a)² + b |
| q | a, b, c, form = w | a(x + b)² + c |
| p | a, n | a · xⁿ mit n aus −2, −1, 1, 2, 3 |
| e | a, b | a · bˣ |
| s | a, b | a · sin(bx) im Bogenmaß oder mit unit = deg |
| z | a, type = d oder i | ax bzw. a/x im nichtnegativen bzw. positiven Bereich |

Das Ergebnis enthält `term`, `tex`, `domain.contains(x)` und `werte`. Bei Geraden und Parabeln liefert `roots` die isolierten Nullstellen, bei echten Parabeln enthält `vertex` den Scheitelpunkt. `fnOf(md, f)` liefert die Auswertungsfunktion. `pruefe(md, f, parseF(text))` vergleicht Eingaben stichprobenartig. Die Schnittstelle des Renderers steht im [Renderer-Format](../renderer/RENDERER-FORMAT.md#funktionen).
