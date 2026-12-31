# Oberfläche und visuelle Tests

Die gemeinsame Oberfläche verwendet Reddit Sans. Die Grundwerte für Farben, Abstände und Größen stehen in `css/identity.css`. `typography.css` bindet Schrift, Icons, Fokusregeln und Werkzeugstile ein. Die Hauptmodule laden `css/interface.css` **nach** ihren eigenen Styles und wählen über `body[data-ui]` das Layout aus.

| Einsatz | Einstieg | Zielgeräte |
| --- | --- | --- |
| Startseite, Lexikon, Werkzeugkatalog | Leiste mit Schnellzugriff, Menü und Farbmodus | Smartphone bis Desktop |
| Üben und Live-Quiz | Menü im Einstieg, reduzierte Steuerung während des Übens | Smartphone bis Desktop |
| Arbeitsblätter und Lehrer-Dashboard | Kompakte Steuerung, Menü | Tablet und Desktop, grundlegende Smartphone-Bedienung |
| PowerPoint, Klassenquiz und Präsentationen | Werkzeugleiste bzw. Fokusansicht | Große Fenster, Tafel und Beamer |
| Jahresplaner und Matrix | Lokale Navigation | Desktop |

Die Werkzeuge behalten ihre individuellen Zeichenflächen und die Rückkehr zur Startseite. Für freie Konstruktionen, Funktionsgraphen, Geometrie, Baumdiagramme und umfangreiche Datensätze ist mehr Platz sinnvoll. Die Druckregeln bleiben in `css/generator.css`. Der Bildschirm darf die Vorschau skalieren, die Papiermaße bleiben unabhängig davon.

## Komponenten

Für neue Schaltflächen `ui-button` mit `ui-primary`, `ui-secondary`, `ui-outline`, `ui-ghost` oder `ui-danger` kombinieren. Die Größe lässt sich mit `ui-compact` oder `ui-large` festlegen. Neue Formulargruppen erhalten `ui-form`. Nur mit einem Symbol beschriftete Schaltflächen brauchen einen zugänglichen Namen. Dekorative Icons verwenden `aria-hidden="true"`. Die vorhandenen Modulklassen werden ebenfalls unterstützt.

## Lokale Prüfung

Das Skript nutzt Chromium, lokale Bibliotheken und eine simulierte abgemeldete Sitzung. Es sendet keine Anmeldedaten und blockiert externe Anfragen. Die optionalen Testpakete können außerhalb des Projekts installiert werden.

```powershell
$testRoot = Join-Path $env:TEMP "ux357audit"
npm.cmd install --prefix $testRoot playwright-core@1.66.1 vue@3.5.48 mathjax@4.1.3 @mathjax/mathjax-stix2-font@4.1.3 axe-core@4.14.1
$env:NODE_PATH = Join-Path $testRoot "node_modules"
& "$testRoot\node_modules\.bin\playwright-core.cmd" install chromium
node scripts/check-interface.cjs --audit
node scripts/check-interface.cjs --update --modules
node scripts/check-interface.cjs --compare --modules
```

Alternativ verweist `CHROMIUM_PATH` auf eine bereits installierte Chromium-Datei. Der Standardlauf ohne Parameter umfasst auch die 13 Werkzeuge. `--quick` begrenzt den Test auf Generator und Klassenquiz. `--audit` prüft Textkontrast, Button- und Linknamen sowie Formularbeschriftungen mit axe-core. Die Browserprüfung ersetzt keine manuelle Prüfung mit Hilfstechnologien.

`--update` schreibt die lokalen Referenzen unter `temp/interface/baseline`. Vor einer Änderung die Bilder sichten. Danach mit `--compare` auf demselben System vergleichen. Die aktuellen Aufnahmen stehen unter `temp/interface/actual`. Abweichungen führen zu einem Fehler. Die Referenzen sind lokal und werden nicht mit Git verteilt. Bei beabsichtigten Änderungen erst nach Sichtprüfung aktualisieren.
