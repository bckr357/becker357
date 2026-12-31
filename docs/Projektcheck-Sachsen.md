# Projektcheck für die sächsische Oberschule

Stand 31.12.2026 · lokaler Arbeitsstand inklusive laufender Änderungen

## Vor der nächsten Veröffentlichung

1. **Falsche Quizpunkte verhindern.** In `quiz-auto/grading.js:305–308` bekommen alle Variablen denselben Probewert mit fortlaufendem Abstand. Bei x und y gilt damit immer y = x + 1. Alle neun Proben teilen denselben blinden Fleck. Auch mehr Probezahlen würden ihn behalten.

   | Modus | Erwartet | Eingabe | Aktuell | Soll |
   |---|---|---|---|---|
   | collect | −5x − 1 | −5y + 4 | richtig | falsch |
   | expand | −49b + 42 | −49a − 7 | richtig | falsch |
   | collect | a + b | 2a + 1 | richtig | falsch |

   Reproduziert über `quizAutoGrading.isCorrect({kind:"expression",expr:"-5x - 1",termMode:"collect"},"-5y+4")`. Schon x = y = 0 widerlegt die Gleichheit. Für die unterstützten Polynome Koeffizienten je Monom vergleichen und die Formvorgaben separat prüfen. Als schnelle Verbesserung jede Variable unabhängig variieren. Zu jedem Negativtest eine gültige Umordnung prüfen. Direkte Tests des Prüfers belegen keine Häufigkeit im Unterricht.

2. **Bruchrechnung vollständig ausliefern.** `js/solver/fraction-solver.js` liegt lokal vor und war beim Check unversioniert. Generator, PowerPoint, Bruchlabor und Quiz Auto laden sie. Vor dem Veröffentlichen in den Commit aufnehmen. Im fertigen Pages-Verzeichnis lokale Skriptpfade einschließlich Großschreibung prüfen.

3. **Tests wieder verlässlich machen.** 130 von 131 bestanden. `tests/unterricht-designer.test.js` scheitert bereits beim Laden von `unterricht/baustein-renderer.js`. Klären, wo der lokale Designer gepflegt wird, und den Test dort erhalten. Den Designer offline belassen. Der Pages-Workflow führt nur die Vue-Formatprüfung aus. Zuerst Quizbewertung, Brüche und Arbeitsblattprüfung ergänzen, anschließend die vollständige öffentliche Testsuite.

4. **Schulnetz mit gesperrtem CDN berücksichtigen.** Bei blockierten externen Anfragen melden Generator, Quiz und Quiz Auto im Chromium-Test „Vue is not defined“. Vue in fester Version lokal ausliefern, auch für Quiz den Produktionsbuild verwenden. Für MathJax eine lokale Reserve oder lesbaren Ersatz vorsehen. Abnahmetest mit blockiertem unpkg, dann separat blockiertem jsDelivr.

## Was geprüft wurde

- Node 24.20.0, bestehende Tests, zusätzlicher reproduzierbarer Zufallslauf mit Startwert 357. 805 verfügbare Kombinationen aus Typ, Stufe und Modus mit je 30 Ziehungen. 24.150 Ergebnisse ohne Ausnahme, leere Rückgabe oder die Zeichenfolgen NaN, undefined und Infinity im serialisierten Ergebnis. Grundschule mit numerischer Stufe 4 simuliert.
- Weitere 11.760 Quizziehungen einschließlich Varianten und Standardauswahl lieferten Antwortobjekte. Bei den in Text umgewandelten Standardantworten gab es keine Ablehnung. Geometrie wurde dabei nicht in Eingabetext übersetzt. Ein solcher Selbstvergleich entdeckt weder eine gemeinsam falsche Musterlösung noch zu großzügige Bewertungen.
- Alle 13 HTML-Werkzeuge unter `visualisierung/tools` starteten bei 360 × 800 ohne horizontales Überlaufen der Gesamtseite. Statische lokale HTML-Verweise der öffentlichen Bereiche hatten im Arbeitsverzeichnis Ziele. Dynamische Links, frühere Lesezeichen und Bedienung aller Zustände bleiben offen.
- Kein Produktionstest mit echten Klassen, keine Lastsimulation gegen Firebase, keine vollständige Prüfung von Datenschutz, Barrierefreiheit, Druck oder mathematischer Richtigkeit aller Varianten.

## Lehrplan und sinnvolle nächste Aufgaben

Abgleich ausgewählter Pflichtbereiche mit dem [sächsischen Lehrplan Mathematik Oberschule](https://www.schulportal.sachsen.de/lplandb/index.php?lplanid=67&lplansc=LBki8uwfGrSWPImJne29&token=7c9609bede6e38f34bd7a62e83f02145). Ein Werkzeug kann ein Thema veranschaulichen, während für selbstständiges Üben noch Aufgaben, Rückmeldungen oder Lösungen fehlen. Die Tabelle ist eine Priorisierung, keine vollständige Zuordnung aller Lernziele.

| Stufe | Vorhandener Einstieg | Nächster konkreter Lernschritt |
|---|---|---|
| 5 | Geometrie-Zeichner mit Spiegelungen | Spiegelpunkt setzen, dann Mittelpunkt und rechten Winkel zur Spiegelachse prüfen. Auch Punkte auf der Achse einbeziehen. |
| 6 | Bruchlabor, Zuordnungen, Körpernetze | Erst schätzen, dann darstellen und rechnen. Bei Zuordnungen zwischen proportional, indirekt proportional und keinem der beiden Fälle entscheiden. |
| 7 HS | Anteile, Prozentstreifen, Flächen | Zusammengesetzte Fläche auf zwei Wegen zerlegen. Gleichwertige Zerlegungen akzeptieren. |
| 7 RS | Prozent- und Zinsrechnung, Terme | Zwei Rabattangaben vergleichen und den jeweiligen Grundwert markieren. |
| 8 HS | Formeln, Geometrie | Hohlzylinder mit Innen- und Außendurchmesser. Beim Fehler das entfernte Volumen sichtbar machen. |
| 8 RS | Funktionswerkzeug mit Schnittpunkt | Lineare Gleichungssysteme aus Tarifen aufstellen, grafisch schätzen und rechnerisch lösen. Auch parallele und identische Geraden. Danach Ähnlichkeit mit wechselnder Orientierung und passenden Seitenpaaren. |
| 9 HS | Dreiecke, Körper, Funktionen | Rampe aus einer Skizze berechnen, passende Größen auswählen, Ergebnis auf Plausibilität prüfen. |
| 9 RS | Parabeln und Nullstellen | Quadratische Gleichungen mit keiner, einer oder zwei reellen Lösungen. Ungeordnete Lösungsmengen prüfen. Bei Statistik dieselben Daten mit unterschiedlichen Achsen vergleichen. |
| 10 RS | Baumdiagramm und Wahrscheinlichkeiten | Vom Pfad zur Zufallsgröße. Gleiche Gewinne zusammenfassen und die Verteilung mit einer Simulation vergleichen. |

Die zentrale Freigabe in `generator/task-types.js:909` verwendet Modus und Mindeststufe. Für HS und RS ab Klasse 7 pro Variante einen empfohlenen Einstieg hinterlegen. Die freie Auswahl für Wiederholung und Förderung erhalten. Vorhandene Aufgaben-IDs und geteilte Links stabil halten.

## Ein Lernweg als erster Ausbau

**Zwei Tarife, Klasse 8 RS.** Tarif A kostet 4 € plus 2 € je Stunde, B kostet 10 € plus 1 € je Stunde. Zuerst den günstigeren Tarif bei zwei und acht Stunden vorhersagen. Beide Geraden einblenden. Schnittpunkt auf dem Graphen wählen. Anschließend die Gleichung lösen und das Ergebnis deuten. Nach sechs Stunden kosten beide 16 €. Wer 16 Stunden eingibt, bekommt den Hinweis „Welche Achse zeigt die Zeit?“ und einen zweiten Versuch. Danach dieselbe Struktur mit neuen Zahlen ohne Grafik üben.

Ein gemeinsamer Datensatz sollte Graph, Wertetabelle, Quiz, Arbeitsblatt und Musterlösung versorgen. Das Lexikon verlinkt direkt zur passenden Übung. Für den ersten Versuch reichen drei Varianten und eine lokale Wiederholung falsch gelöster Aufgaben. Erfolg daran messen, ob eine neue Aufgabe ohne Hilfe gelingt.

## Reichweite und Betrieb

| Szenario | Größenordnung | Maßnahme |
|---|---|---|
| 100.000 Erstbesuche pro Monat | Bei angenommenen 1 MB eigener Übertragung je Besuch rund 100 GB | Komprimierte Übertragung im Browser für einen gesamten Lernweg messen. Videos und große Dateien getrennt betrachten. |
| 3.000 gleichzeitig aktive Schülergeräte mit Präsenz | Im Mittel 100 Präsenzschreibvorgänge/s | Präsenz auf aktive betreute Sitzungen begrenzen, Intervalle zeitlich verteilen, Hintergrundtabs berücksichtigen. |
| 30.000 solche Geräte | Im Mittel 1.000/s allein für Präsenz | Vorher in isolierter Testumgebung messen. Lernfortschritt vor Präsenz priorisieren. |

[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) nennt 100 GB pro Monat als weiche Grenze. [Firebase Realtime Database](https://firebase.google.com/docs/database/usage/limits) nennt 100 gleichzeitige Verbindungen im Spark-Tarif und mögliche Drosselung bei dauerhaft über 1.000 Schreibvorgängen/s je Datenbank. Der tatsächliche Tarif ist unbekannt. Die Rechnung beruht auf dem 30-Sekunden-Intervall in `quiz-auto/presence.js:306` für angemeldete Schüler mit laufender Präsenz. Anonyme Seitenaufrufe zählen hier nicht mit.

## Kleine Qualitätssicherung für einen Einzelentwickler

- **Bei jeder Änderung** feste Fehlerfälle, strukturelle Zufallstests und Prüfung des tatsächlich ausgelieferten Dateibaums ausführen.
- **Wöchentlich** je Aufgabentyp richtige und knapp falsche Antworten prüfen. Brüche unabhängig per Kreuzprodukt kontrollieren, Gleichungslösungen einsetzen und geometrische Maße aus den angezeigten gerundeten Werten nachrechnen.
- **Fehler melden** direkt an jeder Aufgabe anbieten. Version, Typ, Variante und reproduzierbare Aufgabenparameter lokal zur Vorschau bereitstellen. Keine Namen, Klassenkennungen oder Sitzungsschlüssel übernehmen.
- **Vor größerer Verbreitung** mit Tastatur, 200 % Zoom, Touch, langsamem Netz und Verbindungsabbruch beim Speichern testen. Jede Aufgabe muss nach Wiederverbindung höchstens einmal zählen. Für den Druck dieselbe Aufgabe auf A4 und A5 zusammen mit der Lösung prüfen.
