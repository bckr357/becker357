# Brüche im Generator

Bei Verständnisaufgaben gehört das Modell zur Frage. Bei Rechenaufgaben
bleibt die Frage kompakt. Grafische Erklärungen gehören dort vorzugsweise
in die Hilfe oder die Lösung.

## Gemeinsame Schnittstelle

Für Berechnungen genügt `js/solver/fraction-solver.js`. Für SVGs zusätzlich
`js/renderer/fraction-renderer.js` laden. Die vollständige Aufgabenerzeugung
benötigt außerdem `js/utils.js` vor `js/bruchlabor-generator.js`. Alle vier
Skripte funktionieren ohne die Bedienoberfläche des Bruchlabors.

```js
const lab = MTGBruchlabor;
const sum = lab.calculate("add", {n: 1, d: 2, m: 1, e: 3});
const svg = lab.render(sum, {model: "streifen", first: sum.x, compact: true});
const exercise = lab.generate("expand", 0);
const result = lab.evaluate(exercise);
const task = lab.createTask("brueche_darstellen", 5, {
  mode: "quiz", variant: "mark_rechteck"
});
```

`calculate` verwendet n/d und gegebenenfalls m/e oder den Faktor k.
Das Ergebnis enthält `num`, `den` und `reduced` sowie den gemeinsamen
Nenner `common` und die erweiterten Zähler `x` und `y`.
`order` erhält stattdessen `items: [[1,2],[1,3]]` und liefert `ordered`.
`quantity` verarbeitet zusätzlich `whole`, `part` oder den Wert k eines
Teils. `convert` liefert auch Dezimalwert, Prozentzahl, Ganzzahl und Rest.
Die Liste der 17 Aufgabennamen steht in `lab.operations`.

`generate(name, stufe, vorherigeAufgabe)` verwendet die Laborgrenzen für
Klasse 5 und 6. Stufe 0 ist einfach, Stufe 1 schwer. `createTask` verwendet
die Zahlenbereiche und Antwortformate des Generators, auch für höhere Klassen.
Die zehn bisherigen Typen behalten ihre Kennungen und Varianten.

Für `brueche_darstellen` kombiniert `variant` die Richtung `mark` oder
`read` mit `_rechteck`, `_streifen` oder `_strecke`. Ohne Vorgabe wird
zufällig gewählt. Beim Ablesen gelten auch wertgleiche
Brüche wie 1/2 für 2/4. Beim Markieren bleibt die Einteilung vorgegeben. Im Quiz beschreibt `answer.picker` das anklickbare Modell.
Die Auswertung erhält weiter eine Zeichenfolge wie `2/4`. Das manuell
ausgewertete Quiz nutzt `manualQuiz: true` für eine statische Grafik.

## SVG direkt erzeugen

`js/renderer/fraction-renderer.js` als klassisches Skript laden. Es benötigt weder das Bruchlabor noch weitere Bibliotheken.

```js
const svg = MTGFractionRenderer.render(3, 4, { model: "kreis" });
container.innerHTML = svg;
```

`render(zähler, nenner, optionen)` liefert einen SVG-String mit eigener Einteilung und Farben. Ganze Zahlen verwenden. Der Nenner darf 1 bis 360 betragen, der Zähler 0 bis zum Zehnfachen des Nenners. Weitere Ganze stehen untereinander. Ungültige Werte lösen einen Fehler aus.

- `model` wählt `streifen` (Standard), `rechteck` (Raster), `kreis` oder `strecke`.
- `compact: true` verwendet feste Druckbreiten in Millimetern und kontrastreiche Linien.
- `template: true` blendet bei Streifen und Strecken die innere Einteilung aus. Im Rechteck bleiben die Zeilentrenner sichtbar.
- `endpoints: false` blendet die Zahlen an den Streckenenden aus.
- `first` gibt an, wie viele der markierten Teile blau erscheinen. Die übrigen markierten Teile sind orange. Standardmäßig sind alle blau.
- `orange: true` färbt alle markierten Teile orange.
- `columns` legt beim Rechteck die Spaltenzahl fest. Sie muss den Nenner teilen.
- `group: 3` lässt jede dritte Trennlinie durchgezogen und zeichnet die beiden Zwischenlinien gestrichelt. Die Gruppengröße muss den Nenner teilen.
- `crossFrom` streicht alle markierten Teile ab diesem Index durch. Die Zählung beginnt bei 0.
- `alternate` wechselt nach der angegebenen Anzahl Teile zwischen Blau und Orange.
- `marked` nimmt ein Set mit den Indizes der markierten Teile entgegen. Für interaktive Aufgaben erhalten die Teile ein `data-part`-Attribut. Als Zähler die Anzahl der Markierungen übergeben.

Für die Summe 1/2 + 1/3 werden drei Sechstel blau und zwei orange dargestellt.

```js
MTGFractionRenderer.render(5, 6, { model: "streifen", first: 3 });
```
