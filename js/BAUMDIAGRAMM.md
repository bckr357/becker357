# Baumdiagramme und Wahrscheinlichkeiten

[Baumdiagramm-UI](../visualisierung/tools/Baumdiagramm-UI.html) verwendet zwei eigenständige Module.
Im Browser zuerst [probability-solver.js](solver/probability-solver.js), dann
[tree-renderer.js](renderer/tree-renderer.js) laden. Unter Node beide Dateien
in derselben Reihenfolge per Seiteneffekt importieren. Die Geometrie-Basisdateien
werden nicht benötigt.

## Beispiel für Arbeitsblätter

Die erzeugten SVG-Strings können getrennt in Aufgabe und Musterlösung eingesetzt
werden. Beide verwenden dasselbe Versuchsergebnis. Das Beispiel fragt nach genau
einer roten Kugel bei zwei Zügen ohne Zurücklegen.

~~~js
const s = globalThis.MTGProbabilitySolver;
const r = globalThis.MTGTreeRenderer;
const versuch = s.berechne('urne', {
    ergebnisse: [{ name: 'Rot', anzahl: 3 }, { name: 'Blau', anzahl: 2 }],
    zuege: 2, zuruecklegen: false
}, {
    ereignis: { art: 'genau', id: 0, anzahl: 1 },
    formelsatz: 'tex'
});
const aufgabe = r.zeichneAlsSvg(versuch, { rechnungen: false, verdeckt: ['0-1'] });
const loesung = r.zeichneAlsSvg(versuch, { hervorheben: true, gekuerzt: true });
const rechenweg = versuch.html;
const antwort = versuch.wahrscheinlichkeit; // { n: 3, d: 5 }
~~~

## MTGProbabilitySolver

- `typen` enthält Beispiele für `urne` und `frei`. Die Urne nutzt Kürzel
  (optional `kuerzel` je Eintrag), der freie Modus volle Namen. Doppelte
  Beschriftungen erhalten fortlaufende Nummern.
- `berechne(typ, eingaben, optionen)` akzeptiert ganzzahlige Anzahlen ab null.
  Null blendet einen Eintrag aus. Die ID bleibt sein ursprünglicher Arrayindex.
  Ohne Zurücklegen verringert jede Ziehung den Bestand um eins.
- Der Solver unterstützt 1 bis 8 Züge und maximal 512 vollständige Pfade.
  Er lehnt Versuche ab, deren gemeinsamer Produktnenner den sicheren
  Ganzzahlbereich überschreitet. Die UI bietet 1 bis 5 Züge und vier Eingaben
  von 0 bis 9 an. Die Pfadgrenze gilt auch dort.
- `baum` enthält Äste mit ID, Faktor und Kind. Blätter enthalten die Pfad-ID.
  `pfade` enthält je Pfad die Folge der IDs (`weg`), Beschriftungen, Faktoren,
  das ungekürzte `produkt` und den gekürzten `bruch`. Brüche haben die Form
  `{ n, d }` für Zähler und Nenner. `probe` summiert alle Pfade.
- `mitEreignis(versuch, optionen)` nutzt den Baum erneut. Ohne Ereignis
  werden alle Pfade ausgewählt. `auswahl` enthält die ausgewählten IDs,
  `wahrscheinlichkeit` die exakte Summe der zugehörigen Pfadprodukte.
- `ereignis.art` unterstützt `genau`, `mindestens`, `hoechstens` mit
  `id` und `anzahl`, außerdem `gleich` (alle gleich), `verschieden`
  (paarweise verschieden) und `pfade` mit einer Liste `ids` wie
  `['0-1', '1-0']`. Eine leere Liste ergibt Wahrscheinlichkeit null.
- `formelsatz` ist `html` oder `tex`. `prozent: true` ergänzt eine
  Prozentangabe mit bis zu zwei Nachkommastellen. `loesungsweg` ist eine
  Liste von Rechnungen, `kurzLoesungsweg` eine einzelne Rechnung.
  `html`, `kurzHtml` und `ereignisHtml` liefern einsetzbares HTML.
  Für TeX anschließend MathJax auf dem Ziel ausführen.

## MTGTreeRenderer

- `zeichne(ziel, versuch, optionen)` erhält ein DOM-Element und liefert
  ein Promise für die SVG-Grafik. Mit `formelsatz: 'tex'` verwendet es
  verfügbares MathJax, sonst Klartext.
- `zeichneAlsSvg(versuch, optionen)` liefert synchron ein eigenständiges SVG.
  `zeichneAlsTexSvg` verwendet für die Pfadrechnungen HTML in SVG-foreignObject.
  Im einbettenden Dokument muss MathJax diese Formeln setzen.
- `standardoptionen()` liefert die Vorgaben. `abstand` (mindestens 30)
  und `stufenabstand` (mindestens 80) steuern das Layout. `farben` ist
  eine Liste von Hexfarben im Format #rrggbb, indiziert nach Ergebnis-ID.
- `stufen`, `beschriftung`, `wahrscheinlichkeiten`, `rechnungen`,
  `gekuerzt`, `prozent` und `hervorheben` sind Schalter.
  `verdeckt` ersetzt einzelne Astwerte durch Fragezeichen. Jeder Ast wird
  durch den Weg bis zum Kind identifiziert, etwa `'0'` oder `'0-1'`.
  Endknoten tragen das Attribut `data-pfad`.
- Die SVG-Größe folgt dem Baum. Für große Bäume einen scrollbaren Container
  verwenden. Für den Druck die Lesbarkeit vor dem Skalieren prüfen.

## Tests

~~~sh
node --test js/solver/test/probability-solver-tests.js js/renderer/tree-renderer.test.js
~~~
