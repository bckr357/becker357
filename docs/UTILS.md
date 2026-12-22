# Spezifikation der Generator-Utils

[`js/utils.js`](../js/utils.js) stellt die gemeinsamen Bausteine für den Arbeitsblatt- und Quizgenerator bereit. Im Browser wird die Datei vor `generator/tasks.js` geladen. Die Utility-Gruppen und die eigenständigen Zufallshelfer stehen auf `window` zur Verfügung. Beim Laden in einer CommonJS-Umgebung werden dieselben Gruppen und Helfer über `module.exports` bereitgestellt.

`createTask` wählt Aufgabentyp, Zahlenbereiche, Varianten und Rechenschritte. Die Utils übernehmen gemeinsame Berechnungen und Darstellungen. Aufgabenspezifische Aufrufe dürfen Werte aus dem jeweiligen Aufgabenkontext vorbereiten und die Bausteine zu Text, Druckfassung und Lösung zusammensetzen.

## Auswahl des Zahlenformats

| API | Vertrag und Beispiel |
| --- | --- |
| `formatNumber(value, { maxDecimals = 2 })` | Rundet eine Zahl mit `toFixed` und entfernt überflüssige Nachkommastellen. `formatNumber(2.5)` ergibt `2,5`. |
| `formatNumber(value, { decimals })` | Gibt genau die verlangte Zahl an Nachkommastellen aus. Mit `decimals: 2` wird aus `2.5` der Text `2,50`. Gerundete Null erscheint ohne Minus. |
| `printNumber(value)` | Konvertiert zuerst mit `Number` und formatiert mit bis zu zehn Nachkommastellen. `printNumber('0.0025')` ergibt `0,0025`. |
| `formatTenths(value)` | Verwendet `formatNumber` mit bis zu einer Nachkommastelle. Lineare Gleichungen und geometrische Maße nutzen diesen gemeinsamen Aufruf. |
| `toDecimalComma(value)` | Ersetzt den ersten Punkt in der Stringdarstellung. `toDecimalComma('2.50')` ergibt `2,50`. Für vorhandenen Dezimaltext, etwa das Ergebnis von `toFixed`, bleiben Vorzeichen und Endnullen erhalten. |
| `formatWholeOrFixed(value, decimals = 2)` | Rundet zuerst. Gibt bei einem ganzzahligen Ergebnis keine Nachkommastellen aus und sonst genau `decimals`, etwa `2` oder `2,50`. |
| `formatScaledInteger(raw, decimals)` | Verschiebt den Dezimalpunkt einer Ganzzahl als Text. `(1250, 3)` ergibt `1.25`, `(12, -2)` ergibt `1200`. Der Rückgabewert verwendet einen Punkt und kann für die Ausgabe an `toDecimalComma` übergeben werden. |

Die Methoden dieser Tabelle gehören zu `formatUtils`. `formatNumber` akzeptiert zusätzlich `separator: '.'`, `sign: '+'`, `parentheses`, `absolute`, `noZero` und `unit`. Eine Einheit steht hinter einem geschützten Leerzeichen. Nichtnumerische und nichtendliche Werte werden direkt in Text umgewandelt. `formatSigned` verwendet standardmäßig bis zu zehn Nachkommastellen und kann mit `prefix: true` ein Plus ergänzen. `wrapNegative` klammert negative Zahlen oder negative Termausdrücke. `formatPercent` formatiert den übergebenen Prozentwert mit fester Stellenzahl und Prozentzeichen. `formatValue` liefert `{ text, raw }`. `createFormatter` bündelt Rundung, Dezimaltrenner und Einheiten für zusammengehörige Solver-Ausgaben.

## Terme, Formeln und Maßangaben

| Methode in `formatUtils` | Vertrag |
| --- | --- |
| `formatCoefficient(coefficient, variable, options)` | Schreibt einen Koeffizienten vor eine Variable. Für `1` und `-1` bleibt die Eins bei vorhandener Variable standardmäßig weg. `showOne` zeigt sie, `separator` setzt den Abstand oder Malpunkt, `signed` erzeugt ein vorangestelltes Rechenzeichen mit Leerzeichen, `format` formatiert den Betrag. |
| `appendSignedTerm(first, coefficient, format)` | Hängt bei einem Koeffizienten ungleich null einen Summanden mit passendem Rechenzeichen an. Der optionale Formatierer erhält den Betrag. |
| `formatTerms(terms)` | Verbindet Einträge `{ sign, text }` zu einer Summe. `text` enthält den Betrag oder den Term ohne vorangestelltes Rechenzeichen. Ein führendes Minus steht direkt am Term. |
| `formatProduct(...factors)` | Verbindet Faktoren mit TeX-Malpunkten und klammert negative Faktoren mit `wrapNegative`. |
| `formatFraction(num, den, { inline = false })` | Erzeugt `\dfrac{…}{…}` beziehungsweise bei `inline: true` `\frac{…}{…}`. Kürzen und Antwortprüfung erfolgen separat. |
| `formatEquation(equation)` | Überträgt `*`, `/` und `sqrt(n)` aus der Gleichungsdarstellung der Umkehraufgabe in TeX-Anzeigetext. `n` besteht aus Ziffern. Für Quizantworten bleibt die ursprüngliche Gleichung erhalten. |
| `substituteValue(term, variable, value)` | Ersetzt jedes Vorkommen des Variablenzeichens durch den mit `printNumber` formatierten Wert in Klammern. Erwartet einen vorbereiteten Term ohne TeX-Befehle, deren Namen das Variablenzeichen enthalten. |
| `formatAlignedMeasure(label, value, given, unit)` | Erzeugt eine TeX-Zeile mit Ausrichtung am Gleichheitszeichen. Gegebene Werte erscheinen normal, gesuchte fett. Ohne Einheit verwendet die Methode das Gradzeichen. `value` ist bereits formatiert. |

## Tabellen, Lösungen und Zeichnungen

- `htmlUtils.blank(cm)`, `space(cm)` und `karo(rows, cols, cellSizeCm)` erzeugen Antwortlücken, vertikalen Druckplatz und Karoflächen. `buildSolutionTable(rows, className, isEmpty)` rendert zweispaltige Zeilen aus Paaren. `buildEmptyRatioTable()` nutzt dieselbe Tabelle für einen leeren Dreisatz mit drei Zeilen.
- `htmlUtils.buildOpTableTask({ rowHeaders, colHeaders, cellValues, opSymbol })` erzeugt `{ display, solution }`. Die ersten zwei Spalten bleiben als Kandidaten für den fehlenden Kopfwert ausgeschlossen. Der Aufruf benötigt mindestens drei Spalten und zwei Zeilen. Eine Zufallsziehung wählt den fehlenden Spaltenkopf. `OP_TABLE_COLS` enthält die Standardanzahl fünf.
- `htmlUtils.buildValueTable(xValues, getValue, { filled = false, centered = true })` erzeugt die zweizeilige Wertetabelle. `getValue(x)` wird nur für die ausgefüllte Tabelle aufgerufen. `centered: false` richtet die Tabelle links aus.
- `writtenCalc.addSub(v1, v2, isAdd)`, `mul(v1, v2)` und `div(dividend, divisor, allowDecimals)` liefern HTML für die schriftlichen Rechenwege. Die Division erwartet einen natürlichen Divisor.
- `svgUtils.renderNumberLine(options)` rendert einen Zahlenstrahl mit Marken, Beschriftungen und optionalen Pfeilen. `createNumberLineHelp(first, second, operation, includeText, result)` nutzt ihn für die Hilfen bei Addition und Subtraktion ganzer Zahlen. Das Ergebnis enthält `graphic` und bei `includeText` zusätzlich `text`.
- `svgUtils.renderLinearGraph(m, b)` zeichnet die Gerade mit Steigung, Steigungsdreieck und markiertem y-Achsenabschnitt im bisherigen Koordinatengitter.
- `geoUtils.zeichneFigurAlsSvg(rendererName, ergebnis, optionen, maxBreite, { mathJax })` ruft einen global registrierten Renderer auf und setzt dessen SVG in den Lösungsrahmen. Mit `mathJax: true` verwendet die Funktion TeX-Labels mit Klartext-Fallback, sofern der Renderer diesen Modus unterstützt. Fehlende Renderer oder Zeichenfehler ergeben leeren Text. `zeichneSchraegbild(typ, masse)` ergänzt die gemeinsamen Darstellungsoptionen für Körper und verwendet bei fehlender Solver-Ausgabe die gegebenen Maße. `holeSolver(name, datei)` sucht global und danach, falls verfügbar, über `require`. Bei fehlendem Solver löst der Aufruf einen Fehler mit dem Dateinamen aus.

HTML- und TeX-Helfer erwarten Werte aus dem Generator oder anderweitig vertrauenswürdige Eingaben. Sie übernehmen keine HTML-Bereinigung.

## Zufall, Rechnung, Antworten und Import

- `randInt` zieht inklusiv aus einem Ganzzahlintervall. `randIntWhere` zieht aus allen Zahlen des Intervalls, die ein Prädikat erfüllen. Bei leerem Ergebnis werfen beide einen `RangeError`. `rnd` verlangt einen Betrag größer als eins. `trueDec` zieht bei positiven Stellenzahlen einen Dezimalwert mit einer letzten Stelle ungleich null.
- `pick` zieht ein Arrayelement, `chance(p)` prüft `Math.random() < p`, und `randDistinct` zieht ohne Wiederholung bis zur verfügbaren Anzahl. `fisherYatesShuffle` liefert eine neue gemischte Liste. Bei Änderungen an bestehenden Aufgaben gehören Anzahl und Reihenfolge der Zufallsziehungen zum Vergleich.
- `mathUtils` liefert `getGcd`, `getLcm`, `isPrime`, `getPrimeFactors`, `reduceFraction` und `generateCoprimeFraction`. `reduceFraction` liefert `{ num, den }` mit Vorzeichen im Zähler und bei Nenner null `{ num: 0, den: 1 }`. `generateCoprimeFraction` liefert ein Paar `[num, den]` aus den erlaubten Grenzen oder Nennern. `geoUtils` enthält außerdem `pythagoreanTriples`, `legPartners`, `tripleOrders` und die deutsche Aufzählung `listJoin`.
- `answerUtils` erstellt strukturierte Quizantworten über `number`, `fraction`, `list`, `expression`, `equation`, `either` und `probability`. `equation` erwartet die zulässigen Gleichungen als Array. `probability` bietet die Dezimalzahl und ihren Prozentwert als Alternativen an. Die bestehenden Antwortfelder und Prüfoptionen gehören zum Vertrag mit der Quiz-Auswertung.
- `safeJSONParse` liest JSON mit Fehlerbehandlung. `sanitizeImportedHtml` filtert importiertes Markup und verwendet `sanitizeStyleValue` für Inline-CSS. Beim Import greifen für HTML und SVG die jeweiligen Listen zulässiger Eigenschaften.
- `EINHEIT_DEFAULT`, `EINHEITEN_ALLTAG` und `NBSP` liefern die gemeinsamen Einheiten beziehungsweise das geschützte Leerzeichen. Die veralteten Aliasse in `formatUtils` bleiben für ältere Aufrufer verfügbar und melden sich beim ersten Aufruf. Neue Aufrufe verwenden die oben dokumentierten Methoden.
