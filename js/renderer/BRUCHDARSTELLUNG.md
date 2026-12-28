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

Für die Summe 1/2 + 1/3 werden drei Sechstel blau und zwei orange dargestellt.

```js
MTGFractionRenderer.render(5, 6, { model: "streifen", first: 3 });
```
