# Brüche im Generator

`js/renderer/fraction-renderer.js` als klassisches Skript laden. Es benötigt weder das Bruchlabor noch weitere Bibliotheken.

```js
const svg = MTGFractionRenderer.render(3, 4, { model: "kreis" });
container.innerHTML = svg;
```

`render(zähler, nenner, optionen)` liefert einen SVG-String mit eigener Einteilung und Farben. Ganze Zahlen verwenden. Der Nenner darf 1 bis 360 betragen, der Zähler 0 bis zum Zehnfachen des Nenners. Weitere Ganze stehen untereinander. Ungültige Werte lösen einen Fehler aus.

- `model` wählt `streifen` (Standard), `rechteck` (Raster), `kreis` oder `strecke`.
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
