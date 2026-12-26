# Renderer-Format (MTG)

Für alle Figurenfamilien gilt `Renderer.zeichne(ziel, ergebnis, optionen)` bzw. `Renderer.zeichneAlsSvg(ergebnis, optionen)`. `formelsatz` verwendet dieselben Werte wie der Solver: `'tex'` (MathJax) oder `'html'` (SVG-Text im DOM). Der eigenständige SVG-Export nutzt SVG-Text. `MTGRendererBase.leere(ziel)` leert die Zeichnung und verwirft ausstehende Render-Aufrufe.

`MTGCircleRenderer` unterstützt Kreis, Kreisring, Kreissektor und Kreisbogen. Er verwendet Rollenfarben, Beschriftungen, Legende und Export der Renderer-Basis. Für Körper liefert `MTGKoerperRenderer.standardkoerper()` die gemeinsamen Vorlagenmaße. Bei Prismen bestimmt `grundflaechenart` die Standardvorlage. Körper verwenden Vorlagen bei `standardgeometrie: true`, Dreiecke bei `standardgeometrie: 'allgemein'` oder `'rechtwinklig'`. Die Beschriftung übernimmt die Maße des Solver-Ergebnisses.

Dieses Dokument legt fest, wie jeder Figurenrenderer aufgebaut sein muss. Es gilt für `triangle-renderer.js`, `quadrilateral-renderer.js` und alle künftigen Renderer und kann den bisherigen Abschnitt „Renderer“ in `SOLVER-FORMAT.md` ersetzen.

**Grundidee:** Alles, was nicht von der Figur abhängt, steht in `renderer-base.js`. Ein Renderer besteht nur aus einer *Figurdefinition* (Geometrie, Bezeichnungen, Hilfslinien) und einer kurzen Hülle. Dadurch haben alle Renderer dieselbe API, dieselben Optionen, dieselben Fehlermeldungen und dasselbe Aussehen.

## 1. Dateien und Ladereihenfolge

| Datei | Inhalt | Globaler Name |
|---|---|---|
| `renderer-base.js` | gemeinsame Grundlage | `MTGRendererBase` |
| `triangle-renderer.js` | Dreieck | `MTGTriangleRenderer` |
| `quadrilateral-renderer.js` | Viereck (alle Typen) | `MTGQuadrilateralRenderer` |
| `solid-renderer.js` | Körper | `MTGKoerperRenderer` |
| `circle-renderer.js` | Kreisfiguren | `MTGCircleRenderer` |
| `line-renderer.js` | Geraden und Winkel (neu am 19.12.2026) | `MTGLineRenderer` |
| `<figur>-renderer.js` | künftige Renderer | `MTG<Figur>Renderer` |

Im Browser kommt `renderer-base.js` **vor** den Renderern. Die Node-Tests importieren die Basis und danach die Renderer.

```html
<script src="renderer-base.js"></script>
<script src="triangle-renderer.js"></script>
<script src="quadrilateral-renderer.js"></script>
```

Dateinamen: Kleinbuchstaben, englischer Figurname, Endung `-renderer.js`.

## 2. Öffentliche API (für jeden Renderer gleich)

Jeder Renderer liefert dieses Objekt (erzeugt von `MTGRendererBase.erzeugeRenderer`):

| Eintrag | Bedeutung |
|---|---|
| `zeichne<Figur>(ziel, ergebnis, optionen)` | `Promise<SVGElement>`; zeichnet in das Ziel und erfüllt sich, nachdem MathJax gesetzt hat |
| `zeichne<Figur>AlsSvg(ergebnis, optionen)` | SVG-String; synchron, ohne DOM, immer mit Klartext-Beschriftung, CSS ist im SVG eingebettet |
| `zeichneAlsTexSvg(ergebnis, optionen)` | SVG-String zur Einbettung in HTML mit MathJax. Die Beschriftung erscheint zunächst als Klartext und wechselt nach dem Formelsatz zu TeX. |
| `zeichne(…)` / `zeichneAlsSvg(…)` | dieselben Funktionen unter allgemeinem Namen (für einen späteren Verteiler) |
| `standardoptionen()` | frische Kopie der Standardoptionen (kein veränderbares Konstantenobjekt) |
| `figur` | Kennung der Figur, z. B. `'dreieck'` |

`ziel` ist ein DOM-Element oder ein CSS-Selektor. Ist das Ziel selbst ein `<svg>`, bleibt es erhalten (id, eigene Klassen); sonst wird sein Inhalt ersetzt. Zeichnet man mehrfach in dasselbe Ziel, gewinnt der letzte Aufruf (Wettlauf-Schutz).

## 3. Eingabe: das Solver-Ergebnis

Der Renderer **rechnet nichts nach**. Er liest nur:

- `zeichnungsmasse` – exakte Maßzahlen für die Geometrie und die Pflichtmaße der Figurdefinition
- `masse` und `groessen` – Maßzahlen für die Beschriftung sowie Rückfall für ältere Ergebnisse
- `gegeben` – Objekt; nur die Schlüssel zählen (gegebene Maße werden grün, berechnete blau)
- `einheit` – `{ laenge }`; die Option `einheit` überschreibt sie (`''` = keine Einheit)
- `rundung` – `{ stellen }`; sie bestimmt die Nachkommastellen, solange die Option `stellen` nicht gesetzt ist (fehlt sie, gelten 2)
- die Typkennung, für **alle** Solver gleich: `figur` (Figurfamilie, z. B. `'dreieck'`, `'viereck'`) und `typ` (Untertyp, z. B. `'raute'`). Hat eine Figur nur einen Typ (Dreieck), darf `typ` fehlen.
- optional `loesungen` (Array) bei mehreren Lösungen; gewählt wird mit der Option `loesung` (Index, Standard 0). `gegeben` und `einheit` der Lösung haben Vorrang vor denen des Gesamtergebnisses.

Beispiele:

```js
{ figur: 'dreieck', masse: { … }, gegeben: { … }, einheit: { laenge: 'cm' } }
{ figur: 'viereck', typ: 'raute', masse: { … }, gegeben: { … }, einheit: { laenge: 'cm' } }
```

Auch jede Lösung in `loesungen` trägt `figur` und `typ` (fehlen sie dort, gelten die des Gesamtergebnisses; ein abweichender Typ wirft einen Fehler). Das alte Viereck-Format `{ viereck: '<typ>' }` wird übergangsweise noch gelesen (`veralteteTypkennung` in der Figurdefinition), gilt aber als veraltet und fällt weg, sobald der Solver umgestellt ist.

## 4. Optionen

Alle Optionen sind optional. **Unbekannte oder ungültige Optionen werfen einen Fehler** – auch verschachtelte. Das Schema ist für alle Renderer gleich; nur die Schlüssel in `hilfslinien`, `spiegeln`, `winkelbeschriftung` und `hervorhebungen` hängen von der Figur ab.

| Option | Standard | Bedeutung |
|---|---|---|
| `ansicht` | `{ breite: 640, hoehe: 460, rand: 78 }` | Größe der Zeichenfläche (`viewBox`) und Rand |
| `stellen` | `null` | Nachkommastellen, ganze Zahl 0–10 (überflüssige Nullen entfallen, Dezimalkomma); `null` = `rundung.stellen` des Solver-Ergebnisses, sonst 2 |
| `einheit` | `null` | `{ laenge, flaeche, volumen }`; kurzer Text ohne Sonderzeichen. Vielecke zeigen nur Längen; `flaeche` und `volumen` haben dort noch keine Wirkung (vorgesehen für Körper) |
| `formelsatz` | `'tex'` | `'tex'` (TeX per MathJax, Klartext als Rückfall) oder `'html'` |
| `zeige` | alles `true` | `seiten`, `winkel` (Bögen und Winkelbeschriftung), `rechteWinkelbeschriftung` (`false` blendet bei Vielecken die Beschriftung rechter Winkel aus), `ecken` (Buchstaben), `werte` (Zahlenwerte überhaupt), `berechneteWerte`, `bezeichnungen` (auch nicht gegebene Maße beschriften) |
| `beschriftungen` | alle `true` | Einzelne Beschriftungen je Maß- oder Eckschlüssel, z. B. `a`, `b`, `c`, `alpha`, `beta`, `gamma`, `ha`, `hb`, `hc`, `A`, `B`, `C` |
| `einzelwerte` | alle `true` | Je Maß (Schlüssel wie `beschriftungen`, ohne Ecken): `false` zeigt nur den Namen ohne Zahlenwert. Zusammen mit `beschriftungen.<maß>: false` (ganz aus) ergibt das drei Zustände je Beschriftung: mit Wert, nur Name, aus. Die globalen Schalter `zeige.werte`, `zeige.berechneteWerte` und `zeige.bezeichnungen` bleiben die Obergrenze: Eine Einzeloption kann nur ausblenden, nie etwas zeigen, was global ausgeschaltet ist. |
| `einzelnamen` | alle `true` | Je Maß: `false` zeigt nur den Wert ohne Namen (`3 cm` statt `a = 3 cm`). Zusammen mit `einzelwerte` und `beschriftungen` ergeben sich vier Zustände je Beschriftung: Name und Wert (alle `true`), nur Name (`einzelwerte: false`), nur Wert (`einzelnamen: false`), aus (`beschriftungen: false`). Gilt auch für gegebene Maße. Ein nicht berechneter/ausgeblendeter Wert ergibt bei `einzelnamen: false` keine Beschriftung. |
| `legende` | `{ aktiv: false, x: 16, y: 16, titel: 'Gegeben' }` | Legende der **gegebenen** Maße: untereinander, ohne Rahmen, direkt auf der Zeichenfläche, Überschrift unterstrichen. `x`/`y` = linke obere Ecke in Zeichenflächen-Pixeln (viewBox). Unabhängig von `beschriftungen`/`einzelwerte`/`einzelnamen`: Maße können in der Figur ausgeblendet und nur in der Legende stehen. Reihenfolge: Seiten, Winkel, Diagonalen, Höhen. Farben wie die Beschriftungen (Hervorhebung nach Rolle). `true`/`false` ist als Kurzform erlaubt. |
| `zeichnungsversatz` | `{ aktiv: false, seed: 0 }` | Reproduzierbare Abweichung der Zeichnung bei unveränderten Solverwerten und Beschriftungen. Die direkte Konstruktion variiert freie Winkel um 3 bis 7 Grad und ausgewählte Ausgangslängen um 3 bis 7 Prozent in beide Richtungen. Abgeleitete Längen und die Einpassung in die Zeichenfläche folgen aus der Geometrie. Die Grundlinie bleibt waagerecht. Rechte Winkel sowie Parallelität und Symmetrie typgebundener Figuren bleiben erhalten. Bei Quadrat und Kreisfiguren skaliert der Renderer die Zeichnung gleichmäßig. `true` und `false` sind als Kurzform erlaubt. |
| `eckendrehung` | `0` | 0 bis (Eckenzahl − 1): Die Bezeichnung wird kreisförmig verschoben (Dreieck: 1 = BCA, 2 = CAB) und die Figur so gedreht, dass die Kante zwischen den ersten beiden Ecken waagerecht unten liegt. Schüler erkennen die Seiten also nicht an der Lage. Wirkt auf Ecken, Seiten, Winkel und Hilfslinien gleichermaßen und gilt für alle Vielecke (kein Sonderfall im Renderer). |
| `hilfslinien` | alles `null` | Schalter je Hilfslinie, benannt nach dem Maß: `ha`, `hb`, `hc`, `h`, `e`, `f`. `true` = immer, `false` = nie, `null` = automatisch (gezeichnet, wenn das Maß im Solver-Ergebnis gegeben ist) |
| `spiegeln` | alles `false` | Beschriftung der Hilfslinie auf die andere Seite, gleiche Schlüssel wie `hilfslinien` |
| `winkelbeschriftung` | je Winkel `{ position: 0.5, abstand: null }` | `position` 0–1 entlang des Bogens. `abstand` misst vom Scheitel zur Textmitte in Zeichnungseinheiten oder als Anteil des Radius, etwa `"65%"`. `0` liegt auf dem Scheitel, `"100%"` auf dem Bogen. `"innen"` gleicht den Abstand des Textes zum Bogen und zum nächsten Schenkel aus und bestimmt den Radius aus Textgröße und Winkelöffnung. Ein gesetzter `stil.winkelradius` hat Vorrang vor der Automatik, beim Geradenrenderer hat `winkelradien[key]` höchste Priorität. Bei `position: 0.5` liegt die Textmitte auf der Winkelhalbierenden. `null` oder ein fehlender Abstand platziert das Textfeld außerhalb mit 5 % des Radius als Zwischenraum. |
| `linienbeschriftung` | `{}` | Pro Seite, Kante oder Hilfslinie, etwa `{ c: { position: -0.3, abstand: 0 } }`. `position` reicht vom ersten Linienende (`-1`) über die Mitte (`0`) zum zweiten Linienende (`1`). `abstand` ist der Abstand quer zur Linie in SVG-Pixeln (−200 bis 200). Bei `0` liegt der Anker auf der Linie. Negative Werte wechseln die Seite. Beide Werte sind unabhängig und können einzeln weggelassen oder auf `null` gesetzt werden. |
| `labelversatz` | `{}` | Zusätzliche Verschiebung in SVG-Koordinaten nach der automatischen Platzierung, etwa `{ 'a#0': { x: 8, y: -4 } }`. Die ID steht in `data-label` der SVG-Gruppe. Die Zählung beginnt pro Beschriftung bei 0, sodass wiederholte Kanten im Netz einzeln verschiebbar sind. |
| `stil.labelDeckkraft` | `0.8` | Deckkraft der Beschriftungshintergründe von 0 bis 1 für Klartext und TeX. Der Regler in der Oberfläche zeigt die dazugehörige Transparenz von 100 bis 0 Prozent. |
| `aktiveFlaeche` | `null` | Markiert die Fläche des aktuellen Schritts. Für Teildreiecke gilt `teilflaeche` aus der Gleichung, sonst der Flächenschlüssel wie `grundflaeche`, `mantelflaeche` oder `seitenflaeche1`. Größen ohne entsprechende Fläche bleiben unmarkiert. |
| `labelanker` | `{}` | Pro Beschriftung, etwa `{ c: 'links', alpha: 'rechts', A: 'mitte' }`. Der Anker liegt auf halber Höhe des Labels. Horizontal gelten `links`, `mitte` (Standard) und `rechts`. |
| `eckenbeschriftung` | `{}` | Pro Ecke, etwa `{ A: { position: 0.4, abstand: 25 } }`. Der Abstand in SVG-Pixeln wird vom Eckpunkt gemessen (0–200, Standard 22). Die Position schwenkt von der Verlängerung der ersten Seite (`-1`) über die äußere Winkelhalbierende (`0`, Standard) zur Verlängerung der zweiten Seite (`1`). |
| `darstellung` | erster Eintrag von `darstellungen` | nur für Figuren, deren Definition `darstellungen` angibt (Körper: `'schraegbild'`, `'netz'`, `'zweitafelbild'`); bei allen anderen Figuren ein Fehler |
| `seitenbeschriftung` | `'waagerecht'` | `'waagerecht'` hält die Beschriftung waagerecht und rückt sie aus dem Weg der Seite. `'parallel'` dreht die Beschriftung entlang der Seite. |
| `gleicheLaengen` | `false` | Seiten mit gleicher Länge erhalten denselben Großbuchstaben-Namen (Quadrat: alle `A`, Rechteck: `A, B, A, B`). Seiten werden aufeinanderfolgend als `A, B, C, …` gruppiert. |
| `hervorhebung` | `'rolle'` | `'rolle'`: gegeben/berechnet farbig, eigene Hervorhebungen zusätzlich; `'eigen'`: nur eigene Hervorhebungen; `'keine'`: alles neutral, `hervorhebungen` wird ignoriert |
| `hervorhebungen` | `{}` | je Maß (und `figur` für die Fläche) eine CSS-Farbe oder `{ farbe, linie, flaeche, marke, betont }`; `marke`: `'ring'`, `'unterstrich'`, `'plakette'` |
| `farben` | aus CSS | `gegeben`, `berechnet`, `text`, `linie`, `flaeche`, `hilfslinie`, `rechtwinkelpunkt` (CSS-Farbe für die Markierung in Vielecken) |
| `stil` | `{ schriftgroesse: 15, schriftgewicht: 400, linienbreite: 1.3, winkelradius: 30, seitenabstand: 6 }` | Schriftgröße in px, Schriftgewicht 100–900 und Linien in px |
| `loesung` | `0` | Index bei mehreren Lösungen |

Regeln:

- Eine Farbe ist ein CSS-Farbwert aus Buchstaben, Ziffern und `# ( ) , . % -` (z. B. `'#c00'`, `'rgb(200, 0, 0)'`, `'var(--rot)'`). Alles andere wird abgelehnt.
- Hilfslinien, die zur Figur nicht passen (z. B. `hilfslinien.ha` bei der Raute), haben keine Wirkung, werfen aber keinen Fehler.
- Ein rechter Winkel (Wert aus `masse`, bei fehlendem Wert die gezeichnete Figur) erhält einen Punkt statt eines Bogens mit Beschriftung.
- Ein Maß wird beschriftet, wenn es gegeben ist oder `zeige.bezeichnungen` gilt. Der Wert erscheint, wenn `zeige.werte` gilt und das Maß gegeben ist oder `zeige.berechneteWerte` gilt.
- Eine Hervorhebung als String (`'#0e7490'`) färbt Beschriftung und Linie; als Objekt lässt sie sich feiner steuern. `betont` macht Linien dicker und die Schrift fett. `flaeche` wirkt nur bei `figur`.

## 5. Darstellung

**Beschriftungen** gibt es in zwei Modi, die dasselbe zeigen:

- `klartext`: SVG-`<text>` (Index als `<tspan>`). Läuft ohne DOM und ohne MathJax; wird von `…AlsSvg` verwendet.
- `tex`: `foreignObject` mit `\( … \)`, gesetzt von MathJax. Bis MathJax fertig ist, sind die Beschriftungen unsichtbar (`data-mtg-fertig` am `<svg>` macht sie sichtbar).

Seitenbeschriftungen stehen außen, entlang der Seite gedreht und nie auf dem Kopf. Winkelbeschriftungen rücken automatisch vom Bogen weg. Hilfslinien-Beschriftungen weichen der Linie aus; die Standardseite je Hilfslinie legt die Figurdefinition fest (`seite: -1` = innen).

**CSS:** Die Base fügt einmal ein `<style id="mtg-renderer-css">` ein. Alle Klassen beginnen mit `mtg-r-`, alle eigenen Variablen mit `--mtg-`. Die Seite kann Farben setzen über `--txt`, `--acc`, `--fill`, `--surf` oder die `--mtg-…`-Variablen; Hell/Dunkel folgt `prefers-color-scheme` bzw. `data-theme`. Das `<svg>` trägt `class="mtg-r-svg mtg-r-svg--<figur>"`, `role="img"` und ein `aria-label` („Skizze: Raute ABCD“).

| Klasse | Element |
|---|---|
| `mtg-r-flaeche` | Vieleck |
| `mtg-r-bogen`, `mtg-r-punkt` | Winkelbogen, Rechtwinkelpunkt |
| `mtg-r-hilfslinie` | Höhen, Diagonalen |
| `mtg-r-gegeben` / `-berechnet` / `-neutral` | Rollenfarbe einer Beschriftung |
| `mtg-r-text`, `mtg-r-betont`, `mtg-r-unterstrich`, `mtg-r-ring`, `mtg-r-plakette-svg` / `-html` | Beschriftung und Marken |

Zahlenwerte (Linienbreiten, Schriftgrößen) stehen als Zahlen im SVG, nicht in CSS-Variablen; Farben laufen über Klassen und Variablen. Dadurch bleibt ein exportiertes SVG eigenständig.

## 6. Aufbau einer Renderer-Datei

Jede Renderer-Datei hat genau diese Teile, in dieser Reihenfolge:

1. **Dateikopf** (`/*! … */`): Zweck, Eingabefelder des Ergebnisses, die zwei Einstiegsfunktionen, die figurspezifischen Schlüssel (`hilfslinien`, `winkelbeschriftung`, `hervorhebungen`), Hinweis „Voraussetzung: renderer-base.js“. Die gemeinsamen Optionen werden nur verlinkt, nicht wiederholt.
2. **Hülle:** holt die Base (global oder `require`), ruft die Fabrik auf, setzt `wurzel.MTG<Figur>Renderer` und `module.exports`.
3. **Konstanten der Figur:** Seiten, Winkel, Namen, Hilfslinien.
4. **Geometrie** `punkte(m)`: reine Funktion, die aus den Maßen die Eckpunkte liefert und bei unstimmigen Maßen mit verständlicher Meldung wirft.
5. **`return Basis.erzeugeRenderer({ … })`** mit der Figurdefinition.

Ein Renderer enthält **keine** eigene Optionsprüfung, kein eigenes CSS, keine eigene Beschriftung und keinen eigenen DOM-Code. Fehlt etwas, wird es in der Base ergänzt, nicht im Renderer kopiert.

### Figurdefinition

| Feld | Typ | Bedeutung |
|---|---|---|
| `figur` | String | Kennung, z. B. `'dreieck'` (CSS-Klasse und `renderer.figur`) |
| `name` | String | Namensteil der API, z. B. `'Dreieck'` → `zeichneDreieck` |
| `ecken` | Array | Eckbuchstaben, gegen den Uhrzeigersinn |
| `seiten` | Array | Maßschlüssel der Seite von Ecke *i* zu Ecke *i+1* |
| `winkel` | Array | Maßschlüssel des Innenwinkels an Ecke *i* |
| `masse` | Array | alle gültigen Maßschlüssel (für `hervorhebungen`) |
| `pflichtmasse` | Array, Objekt oder Funktion | Maße, die im Ergebnis vorhanden und > 0 sein müssen; Objekt `{ alle, alternativen }`; eine Funktion erhält den erkannten Typ |
| `hilfslinienSchluessel` | Array | alle möglichen Hilfslinien der Figur (für `hilfslinien` und `spiegeln`) |
| `typen` | Objekt | erlaubte Typen mit Anzeigename, z. B. `{ raute: 'Raute', … }`; ein einziger Eintrag macht `typ` im Ergebnis optional |
| `veralteteTypkennung(e)` | Funktion, optional | liest ein Ergebnis im alten Format und liefert den Typ oder `null`; nur für die Übergangszeit |
| `punkte(m)` | Funktion | Eckpunkte `[[x, y], …]`, mathematisch (y nach oben), gegen den Uhrzeigersinn |
| `hilfslinien(typ)` | Funktion | Liste der Hilfslinien dieses Typs |
| `zeichne(k, Bausteine)` | Funktion, optional | eigene Zeichenroutine statt `zeichnePolygon` |
| `darstellungen` | Array, optional | erlaubte Werte der Option `darstellung`, der erste ist der Standard (z. B. `['schraegbild', 'netz', 'zweitafelbild']`); ohne dieses Feld gibt es die Option nicht |

Eine Hilfslinie ist ein Objekt:

- Höhe: `{ schluessel, art: 'hoehe', ecke, von, bis, seite? }` – Lot von Ecke `ecke` auf die Gerade durch `von` und `bis` (Indizes in `ecken`).
- Diagonale: `{ schluessel, art: 'diagonale', von, bis, t?, senkrecht? }` – sind beide Diagonalen eingeschaltet und `senkrecht: true`, wird am Schnittpunkt ein Rechtwinkelzeichen gezeichnet.
- `t` (0–1) ist die Position der Beschriftung entlang der Linie (Standard 0,5); `seite: -1` legt die Beschriftung standardmäßig nach innen.

Jeder Schlüssel in `masse` und `hilfslinienSchluessel` braucht ein Symbol in `MTGRendererBase.SYMBOLE` (Klartext und TeX). Neue Symbole werden dort ergänzt.

## 7. Neuen Renderer anlegen (Checkliste)

1. Prüfen, ob alle Maße ein Symbol in `SYMBOLE` haben; sonst dort ergänzen.
2. `<figur>-renderer.js` aus `triangle-renderer.js` kopieren und Namen, Kopf und Konstanten anpassen.
3. `punkte(m)` schreiben (A bei (0|0), gegen den Uhrzeigersinn, Maße unstimmig → `throw new Error('…')` mit deutscher Meldung). Der Solver kann durch Rundung („alles auf 2 Stellen“) beinahe entartete Figuren liefern; `punkte` muss diese noch zeichnen (relative Toleranz, keine absolute) und nur deutlich unstimmige Maße ablehnen.
4. Figurdefinition ausfüllen (Tabelle oben); Die Typen in `typen` müssen mit `figur`/`typ` im Solver-Ergebnis übereinstimmen.
5. Hilfslinien als Daten angeben, nicht als Code.
6. Mit einem Ergebnis je Typ testen: `…AlsSvg` im Node-Aufruf (keine `NaN` im SVG, Eckpunkte stimmen), dann im Browser mit MathJax und mit `formelsatz: 'html'`.
7. Eintrag in der Tabelle in Abschnitt 1 und in der Oberfläche ergänzen.

Beispiel (Skelett eines Rechteck-Renderers):

```js
return Basis.erzeugeRenderer({
    figur: 'rechteck', name: 'Rechteck',
    ecken: ['A', 'B', 'C', 'D'],
    seiten: ['a', 'b', 'c', 'd'],
    winkel: ['alpha', 'beta', 'gamma', 'delta'],
    masse: ['a', 'b', 'c', 'd', 'alpha', 'beta', 'gamma', 'delta', 'e', 'f'],
    pflichtmasse: ['a', 'b'],
    hilfslinienSchluessel: ['e', 'f'],
    typen: { rechteck: 'Rechteck' },
    punkte: m => [[0, 0], [m.a, 0], [m.a, m.b], [0, m.b]],
    hilfslinien: () => [
        { schluessel: 'e', art: 'diagonale', von: 0, bis: 2, t: 0.3 },
        { schluessel: 'f', art: 'diagonale', von: 1, bis: 3, t: 0.3 }
    ]
});
```

## 8. Code-Stil

- `'use strict'`, `const`/`let`, kein `var`; Einrückung 4 Leerzeichen; eine Anweisung pro Zeile.
- Domänenbegriffe, Optionen und Meldungen auf Deutsch ohne Umlautersatz in Meldungen („größer“), in Bezeichnern mit `ae/oe/ue/ss` (`hoehe`, `flaeche`, `loesung`).
- Optionsnamen in `camelCase`, ohne Abkürzungen (`schriftgroesse`, nicht `fs`).
- Funktionen zuerst als `function`-Deklaration; Pfeilfunktionen nur für kurze Rückrufe.
- Fehler sind `Error` mit deutschem Satz, der sagt, was falsch ist und was erlaubt wäre.
- Keine Berechnung der Mathematik im Renderer, die der Solver schon liefert; Geometrie nur für die Lage der Punkte.
- Typografische Anführungszeichen („…“) in Meldungen, gerade `'` und `"` im Code.

## 9. Was sich gegenüber den alten Dateien geändert hat

### Umbenannte Optionen (alte Namen werfen einen Fehler mit dem neuen Namen)

| Alt | Neu |
|---|---|
| Dreieck: `hoehen: { a, b, c, spiegeln }` | `hilfslinien: { ha, hb, hc }`, `spiegeln: { ha, hb, hc }` |
| Viereck: `zeige.hoehe`, `hoeheA`, `hoeheB` | `hilfslinien.h`, `ha`, `hb` |
| Viereck: `zeige.diagonalen` | `hilfslinien.e` und `hilfslinien.f` |
| Dreieck: `winkel: { radius, position[], abstand[] }` | `winkelbeschriftung: { alpha: { position, abstand }, … }` und `stil.winkelradius` |
| Dreieck: `zeige.unbekannteBeschriftungen` | `zeige.bezeichnungen` |
| `stil.strichstaerke` (Viereck) | `stil.linienbreite` |
| `farben.neutral` (Dreieck) | `farben.text` |
| `farben.fuellung` (Viereck) | `farben.flaeche` |
| Dreieck: `hervorhebungen.dreieck` | `hervorhebungen.figur` |
| Dreieck: `formelsatz: true/false` | `formelsatz: 'tex'` / `'html'` |
| Solver-Ergebnis Viereck: `viereck: '<typ>'` | `figur: 'viereck'`, `typ: '<typ>'` (alt wird übergangsweise gelesen) |
| Dreieck: `STANDARD_OPTIONEN` (Konstante) | `standardoptionen()` (Funktion) |
| Klassen `mtg-tri-*`, `mtg-quad-*`, `mtg-fo-*`; Style-IDs der Einzelrenderer | `mtg-r-*`, `#mtg-renderer-css` |

### Neu in beiden Renderern

- Viereck: `zeige.seiten`, `winkel`, `ecken`, `werte`; Hervorhebungen als Objekt mit `linie`, `flaeche`, `marke`, `betont`; `hervorhebungen.figur`.
- Dreieck: `loesung` (Index) statt manuellem Übergeben der Lösung (ein übergebenes Einzellösungs-Objekt mit `figur: 'dreieck'` funktioniert weiter); strenge Prüfung aller Optionen und Farben; Wettlauf-Schutz und Klartext-Anzeige, bis MathJax da ist; Zielelement darf ein `<svg>` sein (blieb vom Dreieck erhalten, jetzt auch beim Viereck).
- Beide: Marken `ring`, `unterstrich`, `plakette` auch im Klartext-Modus.

### Änderungen in Version 1.1.0 (`renderer-base.js`, `triangle-renderer.js`)

- **`darstellung`** (`'schraegbild'`, `'netz'`, `'zweitafelbild'`) hatte in keinem Vielecks-Renderer eine Wirkung. Seit 1.2.0 gilt sie nur noch für Figuren, deren Definition `darstellungen` angibt (Körper); beim Dreieck und Viereck ergibt sie den Fehler „gibt es bei dieser Figur nicht“. Die Zeichenroutine eines Körper-Renderers liest `k.o.darstellung`.
- **Neu dokumentiert:** `seitenbeschriftung` (`'parallel'` / `'waagerecht'`) war schon in der Base vorhanden, fehlte aber hier.
- `stellen` hat den Standard `null`: Es gilt `rundung.stellen` des Solver-Ergebnisses (sonst 2). Skizze und Rechenweg zeigen damit gleich viele Stellen.
- `hilfslinien.<maß>` hat den Standard `null` (automatisch): Ein gegebenes Maß, z. B. eine gegebene Höhe, wird gezeichnet, auch wenn der Schalter nicht gesetzt ist. `false` unterdrückt die Linie weiterhin. Das gilt für alle Renderer, auch für gegebene Diagonalen oder Höhen beim Viereck.
- Rechter Winkel: Maßgebend ist der Winkel aus `masse`. Vorher entschied die gezeichnete Figur, bei „alles auf 2 Stellen“ fehlte deshalb der Punkt (z. B. Katheten 1 und 1, Hypotenuse 1,41).
- Dreieck: `punkte` toleriert gerundete, beinahe flache Dreiecke (vorher Fehler, z. B. a = b = 5, γ = 179° bei „alles auf 2 Stellen“) und kleine Maße (vorher Fehler ab Seiten unter etwa 0,00003). Eine Verletzung der Dreiecksungleichung um mehr als 1 % der längsten Seite bleibt ein Fehler.
- `aria-label` heißt jetzt „Skizze: Dreieck ABC“ (vorher fehlte das Leerzeichen: „DreieckABC“).
- Fehlermeldung bei zu großem `loesung`-Index ist grammatisch richtig („nur eine Lösung“).

### Änderungen in Version 1.3.0 (`renderer-base.js`, `triangle-renderer.js`)

- **`zeichnungsversatz` wirkt jetzt im Renderer.** Vorher war `zeichnungsversatzPunkte` eine leere Funktion; die Oberfläche hat stattdessen die *Eingaben* gestört und neu gerechnet. Das hat rechte Winkel zerstört, bei Fehlern still nichts getan und Skizze und Solver vermischt. Entfernt: die Optionen `beschriftungsmasse` und `beschriftungsgegeben` (undokumentierte Hilfen dafür) sowie der Alias `offset` (Fehlermeldung nennt den neuen Namen).
- **`eckendrehung` ist dokumentiert und allgemein.** Der Sonderfall `def.figur === 'dreieck'` in der Base und die Zweige in `triangle-renderer.js` (`punkte`) sind weg; die Base ordnet die Ecken um und dreht die Figur. `punkte(m)` hat nur noch einen Parameter.

### Geändertes Verhalten (bitte beachten)

- `zeichneDreieckAlsSvg` liefert jetzt wirklich Klartext. Vorher enthielt der String bei `formelsatz: true` rohe `\( … \)`-Schreibweise.
- Die Höhenbeschriftung des Dreiecks hängt nicht mehr an `zeige.seiten`, sondern wie alle Maße an `bezeichnungen`/`werte`.
- `zeige.winkel: false` blendet beim Dreieck auch den Rechtwinkelpunkt aus (vorher blieb er stehen).
- `hervorhebung: 'keine'` ignoriert `hervorhebungen` jetzt auch beim Dreieck.
- Abstände der Beschriftungen sind angeglichen (Seiten: `seitenabstand` + 0,8 × Schrift; Winkel und Hilfslinien: nach Textgröße); die Lage kann sich um wenige Pixel verschieben. Die Höhe `hc` liegt wie bisher standardmäßig innen.
- Eigenfarben werden als CSS-Farbwerte geprüft (kein Einschleusen weiterer CSS-Angaben).

## 10. Offene Punkte

- **Versatz bei Vierecken:** Rechte Winkel und die Symmetrie von Drachen und gleichschenkligen Trapezen bleiben erhalten.
- **Überlagerte Beschriftungen:** Bei stumpfen Dreiecken mit eingeschalteten Höhen können sich Beschriftungen von Höhen, Seiten und Winkeln überdecken (z. B. `hb` mit `c`). Die Lage wird nicht gegeneinander geprüft; Abhilfe: `spiegeln`, `winkelbeschriftung.<winkel>.abstand` oder weniger Hilfslinien.
- **Höhen auf Katheten:** Beim rechtwinkligen Dreieck fallen zwei Höhen mit Katheten zusammen. Der Fußpunkt liegt dann auf einer Ecke; die Höhe wird weder gezeichnet noch beschriftet (der Wert steht schon an der Kathete).
- **Nicht-Vielecke** (Kreis, Körper): `zeichnePolygon` passt nicht. Vorgesehen ist `def.zeichne(k, Bausteine)`; `pruefeDefinition` verlangt aber noch Ecken, Seiten und Winkel. Beim ersten solchen Renderer die Pflichtfelder lockern.
- **Tests:** Die Renderer wurden in Node (Geometrie gegen den alten Viereck-Renderer, Fehlermeldungen, DOM-Ablauf mit jsdom und simuliertem MathJax) und als Klartext-SVG in Chromium geprüft. Version 1.1.0 wurde zusätzlich mit echten Ergebnissen von `triangle-solver.js` (SSS, SWS, WSW, SsW mit zwei Lösungen, Seite-Höhe-Seite; alle drei Rundungsmodi) in Node und in Chromium getestet, einschließlich Zielelement `<svg>`, Wettlauf-Schutz und Klartext-Rückfall ohne MathJax. Der TeX-Modus mit echtem MathJax muss einmal im Browser angesehen werden.

## Körper-Renderer (`solid-renderer.js`, `MTGKoerperRenderer`)
`zeichneKoerper(ziel, ergebnis, optionen)` / `zeichneKoerperAlsSvg(…)` zeichnen das Ergebnis von `MTGSolidSolver.berechneKoerper(…)` als reine Linienzeichnung. Der Renderer rechnet keine Körpermaße nach; die Zeichengeometrie folgt aus `zeichnungsmasse` oder einer gewählten Standardvorlage. Fehlen Maße für eine maßstäbliche Zeichnung, meldet der Renderer die fehlenden Angaben. Das Prisma berechnet die Eckpunkte seiner Grundfläche selbst und braucht keine anderen Renderer-Dateien.

**Darstellungen** (Option `darstellung`):
1. **`schraegbild`** (Standard) – Kavalierperspektive: Frontfläche unverzerrt, Tiefenkanten unter 45° (`schraegbild.winkel`) um den Faktor ½ (`schraegbild.faktor`) nach rechts oben (`schraegbild.richtung: 'links'` für links oben). **Kreise (Schulansicht, `schraegbild.kreise: 'schule'`, Standard):** Bei Zylinder, Hohlzylinder, Kegel, Kegelstumpf und Kugel werden die Kreise als achsenparallele Ellipsen gezeichnet: Die Tiefe läuft bei stehenden Körpern senkrecht (90°), bei liegenden waagerecht (0°), jeweils mit dem Faktor `schraegbild.faktor`. Die Mantellinien von Kegel und Kegelstumpf sind echte **Tangenten** an die Ellipsen (Berührpunkte leicht hinter den Eckpunkten); gestrichelt ist nur der hintere Bogen von einem Berührpunkt zum anderen, der Rest der Ellipse ist durchgezogen. Bei Zylinder und Hohlzylinder liegen die Berührpunkte genau an den äußeren Eckpunkten. Die Hilfslinie `mantellinie` ist die rechte Umrisslinie. Die Kugel erscheint als Kreis mit Äquator-Ellipse. `'kavalier'` verzerrt die Kreise wie alle Kanten (45°); bei der Lage `liegend-vorn` ist das immer so, weil der vordere Kreis dort unverzerrt bleibt. Verdeckte Kanten gestrichelt (`verdeckteKanten: false` blendet sie aus). Verdeckt heißt: keine Nachbarfläche der Kante zeigt zum Betrachter; Kreise werden abgetastet, Umrisslinien von Zylinder, Kegel, Stümpfen und Kugel analytisch bestimmt. Bei Hohlzylindern ist der untere Innenkreis nur sichtbar, wenn die Sichtlinie durch die obere Öffnung geht.
2. **`netz`** – ein Netz je Körper (Würfel/Quader: Kreuz bzw. Streifen mit Deckel und Boden; Pyramide und Stumpf mit Seitenhöhen `ha`, `hb`; Prisma: Mantelstreifen mit beiden Grundflächen; Zylinder: Rechteck u × h mit zwei Kreisen; Hohlzylinder: zwei Rechtecke und zwei Kreisringe; Kegel: Kreis und Sektor mit `sektorwinkelGrad`; Kegelstumpf: Kreisringsektor mit zwei Kreisen; Kugel: Hinweis, dass es kein Netz gibt). Die Lage hat hier keine Wirkung.
3. **`zweitafelbild`** – Aufriss oben, Grundriss unten, Rissachse (durchgezogene Linie, ohne Beschriftung) dazwischen; beide Ansichten halten den Abstand `zweitafelbild.abstand` (Anteil der größten Ausdehnung, Standard 0,2). Punkte heißen im Aufriss A″, im Grundriss A′; fallen Punkte zusammen, steht ein gemeinsames Etikett (A′=E′). Strecken werden nur beschriftet, wo sie in wahrer Länge erscheinen, und jede nur einmal.

**Lage** (`lage`, Auswahl über `MTGKoerperRenderer.lagen(typ, darstellung)`):
| Körper | Lagen |
|---|---|
| Quader | Schrägbild: 6 (`ac-b`, `bc-a`, `ab-c`, `ca-b`, `cb-a`, `ba-c`: Buchstaben = breit, hoch, Tiefe); Zweitafelbild: 3 (`ac-b`, `ab-c`, `ba-c` = Grundfläche a × b, a × c, b × c) |
| Pyramide, Pyramidenstumpf | `a-vorn`, `b-vorn` |
| Prisma | `stehend`, `liegend` (Grundfläche vorne) |
| Zylinder, Kegel, Hohlzylinder, Kegelstumpf | `stehend`, `liegend` (Achse waagerecht), `liegend-vorn` (Achse nach hinten, Kreis vorne) |
| Würfel, Kugel | keine Auswahl |

**Beschriftung:** `zeige.ecken` (Eckpunkte; Zylinder und Stümpfe M₁/M₂, Kegel M und S), `zeige.seiten` (Kanten) und `hilfslinien` für `h`, `r`, `R`, `mantellinie`, `seitenkante`, `ha`, `hb`, `flaechendiagonale`, `raumdiagonale`, `diagonalen` (beide Diagonalen der Grundfläche bei Pyramide und Pyramidenstumpf; ohne Maß, nur auf Wunsch `true`) (`null` = zeichnen, wenn das Maß gegeben ist; Hilfslinien sind punktiert). Außerdem gelten `beschriftungen`, `einzelwerte`, `einzelnamen`, `legende`, `hervorhebungen`, `farben`, `stil`, `ansicht`, `formelsatz`. `zeichnungsversatz` und `eckendrehung` gibt es bei Körpern nicht.

Grundlagen in `renderer-base.js` (ab 1.4.0): `def.zusatzoptionen` (figurspezifische Optionen mit `standard` und `pruefe`), `BAUSTEINE.kavalier`, Symbole für Körpermaße, `punkte(masse)` der Vieleck-Renderer. Offen: Lage für Schrägbild von Prisma mit mehr Varianten, Beschriftungen an Netzen sind nicht überschneidungsfrei.

## Neu am 19.12.2026 – Geraden und Winkel

`line-renderer.js` registriert `MTGLineRenderer` mit `erzeugeRenderer` und einer eigenen Zeichenroutine. Alle neun Typen aus [dem Geradensolver](../solver/SOLVER-FORMAT.md) verwenden `figur: 'geraden'`. Der Renderer liest die Maße aus `masse` und `groessen` über den üblichen Kontext. Für DOM, eigenständiges SVG und TeX-SVG gelten die Funktionen aus Abschnitt 2.

**Erweiterungen der Basis.** `SYMBOLE` enthält die zusätzlichen Winkel und Strecken. `wertAnzeige` berücksichtigt die Winkel der Figurdefinition (`def.winkel`) bei der Wahl der Einheit. `BAUSTEINE.zufallsgenerator(seed)` stellt den bereits vorhandenen Zufallsgenerator auch eigenen Zeichenroutinen zur Verfügung. Die öffentlichen Zeichenfunktionen und das Optionsformat bleiben gleich.

**Zeichnungsversatz.** `zeichnungsversatz: {aktiv: true, seed: 7}` verwendet den gemeinsamen Punktversatz. Kreuzungen variieren den Schnittwinkel direkt. Geradenbündel und Dreiecke nutzen eine WSW-Konstruktion mit konstanter Winkelsumme. Beim Strahlensatz erzeugt der Renderer die zweite Parallele durch zentrische Streckung; bei der Sanduhr liegt sie auf der Gegenseite.

**Längen und Abstände im Geradenrenderer.** Die Längen beziehen sich auf eine Referenzbreite von 640 Zeichnungseinheiten.

| Figur | Option | Wirkung |
|---|---|---|
| `geradenkreuzung` | `grundgeradenlaenge` | Länge der waagerechten Geraden (40–600, Standard 560) |
| `geradenkreuzung` | `schnittgeradenlaenge` | Länge der zweiten Geraden (40–440, Standard 420) |
| `parallelen` | `parallelenabstand` | Senkrechter Abstand zwischen g und h (80–260, Standard 130) |
| `parallelen` | `parallelenlaenge` | Länge von g und h (240–600, Standard 580) |
| `parallelen` | `schnittgeradenueberstand` | Länge der Schnittgeraden über jeden Schnittpunkt hinaus (0–110, Standard 75) |
| `parallelen` | `schnittgeradenbeschriftung` | Bezeichnung k anzeigen, wenn `zeige.ecken` aktiv ist (Standard `true`) |
| `dreieck` | `dreieckslaenge` | Gewünschte Länge der längsten Seite vor der Verlängerung (0–4000, Standard 0) |
| `dreieck`, `dreieckBeweis` | `dreiecksueberstand` | Verlängerung an jedem Ende als Anteil der jeweiligen Seitenlänge (0–1, Standard 0,35) |

Sehr flache Schnittwinkel können den Abstand verringern oder eine längere Parallele erfordern. Bei `dreieckslaenge: 0` passt der Renderer das Dreieck in die vorgegebene Ansicht ein. Bei positiver Länge vergrößert er es bei Bedarf proportional, bis die Kreise der sichtbaren Winkelbögen an verschiedenen Ecken getrennt sind. Die SVG-Höhe folgt aus den verlängerten Seiten, den Bogenradien und `ansicht.rand`. Als Mindestbreite dient `ansicht.breite`. Für außen liegende Beschriftungen entsprechend Rand lassen. Die Schriftgröße folgt `stil.schriftgroesse`.

```js
const bild = MTGLineRenderer.zeichneAlsTexSvg(ergebnis, {
    zeichnungsversatz: {aktiv: true, seed: 7},
    zeige: {berechneteWerte: false}
});
```

**Tests.** `node tests/line-renderer.test.js` prüft alle Typen, Beschriftungen, Export, Versatz und Streckenverhältnisse.

## Exakte Zeichnungsmaße, Vorlagen und Versatz

Der Renderer verwendet `zeichnungsmasse` für die Geometrie und die Pflichtmaßprüfung. Für Beschriftungen gelten weiterhin `masse` und `groessen`. Bei älteren Ergebnisobjekten ohne `zeichnungsmasse` dienen diese Felder auch als Zeichenmaße.

Eine Figurdefinition mit `zeichenmasse(daten, optionen)` darf vor der Pflichtmaßprüfung eine Standardvorlage einsetzen. So kann der Körperrenderer bei `standardgeometrie: true` auch ein Ergebnis aus Volumen und Dichte zeichnen. In diesem Fall blendet er Zahlenwerte und Legende aus. Eine maßstäbliche Zeichnung erfordert die Maße der konkreten Figur.

Bei Körpern liefert `versatzMoeglich(typ)` den Wert `false`. Die Option `zeichnungsversatz` bleibt dort ohne Wirkung.
