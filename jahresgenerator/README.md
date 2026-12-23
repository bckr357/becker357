# Jahresplaner und Arbeitsblattgenerator
## Kurzanleitung

Für den PDF-Druck verwendet der Jahresgenerator bevorzugt das installierte Google Chrome. Falls es sich nicht starten lässt, übernimmt das mit Playwright installierte Chromium. Der Export erzeugt strukturierte PDFs und prüft vor dem Speichern, ob eine Unicode-Zuordnung für Text vorhanden ist. Bereits vorhandene PDFs kannst du mit **Produzieren / fortsetzen** aus den gespeicherten JSON-Blättern neu erstellen.

1. **start.bat** doppelklicken. Falls eine Ordnerauswahl erscheint, den lokalen Projektordner **Math-Task-Generator** auswählen. Das Programm öffnet den Jahresplaner im Browser. Für die Produktion ist eine Internetverbindung erforderlich.
2. **Zielklasse** und Taschenrechnermodus wählen. Der Planer nutzt die vorherige Klassenstufe, für Klasse 5 die Grundschule (GS).
3. **Blätter**, **Aufgaben je Blatt** und **Typen je Blatt** einstellen. Die Typenzahl gibt an, wie viele verschiedene Aufgabentypen ein Blatt enthalten soll. Sie muss mindestens so groß sein wie die Zahl der Standardtypen und darf weder die Aufgabenanzahl noch das verfügbare Angebot überschreiten.
4. Unter **Aufgabentypen** die Auswahl anpassen. Verteilung in **Jahresmatrix** und **Jahresübersicht** prüfen.
5. **Serienproduktion · JSON, PDF und HTML** aufklappen. Weitere Klassen bei Bedarf anhaken, PDF-Optionen und Ausgabeordner wählen. **Produzieren / fortsetzen** starten. Die Einstellungen werden automatisch mitgespeichert.

## Aufgaben auswählen

Die Suche filtert die Liste. Rechts neben jedem Namen stehen Kategorie und Gewicht. Änderungen gelten auch beim Klassenwechsel, soweit der Typ verfügbar ist.

| Kategorie | Wann kommt der Typ vor? |
| --- | --- |
| Standard | Auf jedem Blatt der Klasse. |
| Wechselnd | Möglichst gleich häufig, mit Abstand und in wechselnden Kombinationen. Das gilt automatisch auch für neue Typen. |
| Ausgeschlossen | Nie. |
| Gruppe mit „Genau eine“ | Auf jedem Blatt genau eine Aufgabe aus dieser Gruppe. |
| Gruppe mit „Höchstens eine“ | Auf jedem Blatt keine oder eine Aufgabe aus dieser Gruppe. |

Unter **Aufgabengruppen je Blatt** einen Namen eingeben, die Regel wählen und **Gruppe anlegen** anklicken. Beispielsweise „Schriftliches Rechnen“ mit „Genau eine“ anlegen und bei schriftlicher Addition/Subtraktion und schriftlicher Multiplikation/Division als Kategorie auswählen. Für „Geometrie“ die Regel „Höchstens eine“ wählen und alle gewünschten Geometrietypen zuordnen, auch bisherige Standardtypen.

Jeder Typ hat eine Kategorie. Eine optionale Gruppe zählt bei der Verteilung wie ein wechselnder Typ. Innerhalb jeder Gruppe wechseln sich die verfügbaren Typen ab. Leere Gruppen sind inaktiv. Hat eine befüllte Pflichtgruppe in einer Klasse keinen verfügbaren Typ, meldet der Planer einen Fehler. **Auflösen** setzt die Mitglieder auf Wechselnd zurück. Das bisherige Gewicht gilt dann wieder.

Das **Gewicht** steuert die Häufigkeit auf dem einzelnen Blatt. 1 ist der Normalwert, 2 zählt bei der Verteilung doppelt. 0 reserviert einen Platz für eine einmalige Aufgabe. Haben alle ausgewählten Typen Gewicht 0, füllt der Generator freie Plätze durch Wiederholungen auf. Bei zu hoher Gewichtssumme können einzelne Typen entfallen. Beachte die Hinweise über der Liste.

**Jahresmatrix** zeigt die geplanten Einsätze je Typ. **Jahresübersicht** öffnet über die Blattnummer den Generator mit der jeweiligen Auswahl. Dort kannst du ein Arbeitsblatt erzeugen, die Lösungen einblenden, drucken oder als JSON speichern. **URLs herunterladen** speichert alle Planungslinks der Zielklasse. Ein Link erzeugt beim Würfeln neue Zahlenwerte. Zum Wiederöffnen derselben Aufgaben im Generator die JSON-Datei des Blatts laden.

**Neu mischen** ändert die Verteilung. **Einstellungen speichern** schreibt den Plan direkt in den Jahresgenerator-Ordner, beispielsweise als `8-config.json`. Erneutes Speichern ersetzt die Datei dieser Klasse. Beim Start öffnet der Planer die zuletzt gespeicherte Klasse. Beim Wechsel der Zielklasse lädt er deren gespeicherte Einstellungen, sofern vorhanden. **JSON laden** öffnet eine andere Konfiguration, etwa `config.json` aus einem Klassenordner.

## Gestaltung und Ausgabe

- **Format** bestimmt das Layout des Arbeitsblatts. A4 ergibt ein Exemplar im Hochformat, A5 zwei Exemplare nebeneinander auf A4 quer. **Reihenfolge** ordnet die Aufgaben auf dem Blatt.
- **Titel und Dateiname** können `{Klasse}` und `{Nr}` enthalten. Im Titel steht die Blattnummer ohne führende Null, im Dateinamen steht sie mindestens zweistellig. Für Serien im Dateinamen `{Nr}` verwenden und keine Endung eintragen.
- **Weitere Klassen** übernehmen dieselben Einstellungen mit jeweils eigener Aufgabenstufe. **Bis Klasse …** zeigt die bisherigen Typen und **Ab Klasse …** die Typen, die in der Zielklasse neu hinzukommen. In Klasse 5 stehen alle verfügbaren Typen unter **Ab Klasse 5**. Neue Typen sind zunächst ausgeschlossen. Über **Ab Nummer …** werden sie ab der gewählten Nummer als Wechselaufgaben berücksichtigt. Jedes Blatt verwendet im Generator die Zielklasse.
- **Nummerierung** bietet „Bündel“ und „Einzeln“. Unter **Bewertung** stehen „Keine“, „Bewertung“, „Punkteanzeige“ und „Beides“ zur Auswahl. Generator-Links übernehmen beide Einstellungen.
- **Einzel-PDFs** bietet drei unabhängige Häkchen für Aufgaben, Lösung und Übung. Ohne Häkchen entstehen nur die regulären JSON-Blätter und Planungsdateien. **PDF-Format** gilt für Aufgaben und Lösung.
- **Übung** erzeugt ein zweites Blatt mit derselben geplanten Auswahl und neuen Aufgaben. Die A4-Datei `GU_08_01_Uebung.pdf` enthält zuerst die Übung und ab der nächsten Seite die zugehörigen Lösungen. Die Datei `GU_08_01_Uebung.json` speichert dieses Blatt für spätere Exporte.

Bei einer ausgewählten Klasse entstehen die nummerierten Unterordner direkt im Ausgabeordner. Bei mehreren Klassen liegt je ein Klassenordner dazwischen. Die Vorlage für Unterordner unterstützt `{Klasse}` und `{Nr}`. Standardmäßig entstehen `01`, `02` usw. Jeder Unterordner enthält das JSON-Blatt, die gewählten PDFs und eine `Links.txt` mit Generator- und Quiz-Auto-Link. **Nur URLs und Konfiguration** legt die Unterordner mit den Linkdateien an.

Die Konfiguration und `URLs.txt` liegen direkt im Klassenordner. `URLs.txt` enthält pro Nummer den Generator- und den Quiz-Auto-Link.

## Dateiübersicht

Im Tab **Dateiübersicht** den Ausgabeordner wählen. Für jede Klasse mit gespeicherter Planung erscheint ein eigener Tab. Die Dateien stehen in Nummernfolge. Fehlende Dateien sind mit einem Strich gekennzeichnet. **Aktualisieren** liest den Ordner erneut ein.

- Der Dateiname öffnet die JSON-Datei. **Blatt öffnen** und **Lösungen** laden die gespeicherten Aufgaben im Generator. Dafür ist kein PDF erforderlich.
- **PDF** öffnet die vorhandene Druckdatei. **Generator** öffnet die Einstellungen für ein neues Blatt.
- **Quiz-Auto** öffnet das öffentliche Quiz mit derselben Aufgabenstufe und Typenkodierung. Das Quiz filtert nicht verfügbare Typen selbst und übernimmt keine Gewichte. Über das Kontextmenü kannst du die Linkadresse kopieren.

Nach der Serienproduktion liegt `Detailansicht.html` direkt im gewählten Ausgabeordner. Die Datei enthält die Übersicht aller Klassen und Nummern mit Dateilinks und öffentlichen Links. Pro Nummer zeigt sie die Anzahl der Aufgaben und Typen, die tatsächlich enthaltenen Aufgaben je Typ und die geplanten Typen, die entfallen sind.

Im selben Ordner zeigt `Jahresmatrix.html` mit ● die enthaltenen Aufgabentypen je Klasse und Blatt. Die Anzahl der Aufgaben eines Typs steht im Tooltip des Punkts. Ein ○ markiert einen bei der Druckanpassung entfallenen Typ. Mit passendem Ausgabeordner erscheint diese Markierung auch in der Jahresmatrix des Jahresgenerators. Die Zeile **Aufgaben insgesamt** zeigt in beiden Ansichten die tatsächliche Aufgabenanzahl der erzeugten Blätter. Ein Strich steht für eine noch nicht verfügbare Anzahl.

Ist **Übung** ausgewählt, kopiert der Planer die vorhandenen Übungs-PDFs samt angehängten Lösungen zusätzlich in die **Übungssammlung** und erstellt dort `Links.html`. Bei mehreren Klassen liegen die PDF-Kopien in Klassenunterordnern der Sammlung. Die **Dateiübersicht** im Jahresgenerator verlinkt beide HTML-Dateien.

### Wenn die Aufgaben mehr als zwei Seiten haben

Der Planer prüft nur die Seitenzahl des regulären Aufgabenblatts. Für die Lösung und die Übung mit angehängten Lösungen gibt es keine Seitenbegrenzung.

Die ersten zwei Versuche nutzen den vollen Plan. Danach entfällt je Versuch ein weiterer zufälliger Wechseltyp und die Aufgabenanzahl sinkt um eins. Standardtypen und mindestens ein Typ bleiben erhalten. Ist Versuch 5 noch zu lang, erhalten JSON und PDF den Zusatz **`__WARNUNG__`**. Prüfe diese Blätter vor dem Druck. Die übrige Serie läuft weiter.

## Fortsetzen und nachbearbeiten

| Aktion | Wirkung |
| --- | --- |
| **Anhalten** | Stoppt nach dem laufenden Blatt. |
| **Produzieren / fortsetzen** | Zum Fortsetzen zuerst `config.json` laden. Bei einer Klasse den Ordner mit dieser Datei wählen, bei mehreren Klassen den gemeinsamen übergeordneten Ordner. Fehlende Blätter werden ergänzt. Für einen geänderten Plan einen neuen Ordner wählen. |
| **PDFs nachträglich erstellen** | Beim Fortsetzen nur die PDF-Optionen ändern. Aktiver PDF-Export ersetzt vorhandene PDFs aus den gespeicherten Aufgaben. Bei Überlänge bleibt das Original erhalten und du erhältst einen Hinweis. |
| **Einzelblatt neu erzeugen** | Ersetzt die angegebene Nummer in **allen ausgewählten Klassen**. Bisherige Dateien landen unter `Sicherungen`. Der Versuch startet mit dem vollen Plan. Bei Erfolg entfällt die Warnmarkierung. |
| **Nur URLs und Konfiguration** | Speichert die Planung ohne Arbeitsblätter. |

## Ordner verschieben

Du kannst den gesamten Ordner `jahresgenerator` beliebig ablegen. Starte ihn über `start.bat`. Der Jahresplaner liest den Aufgabenkatalog und erzeugt Arbeitsblätter aus deiner lokalen Kopie von **Math-Task-Generator**. Änderungen am Aufgabenkatalog übernimmt er beim nächsten Start.

Der Projektpfad steht in `projektpfad.txt` im Ordner des Jahresgenerators. Falls das Projekt verschoben wurde oder du eine andere Kopie verwenden möchtest, kannst du dort den absoluten Pfad anpassen. Ist der gespeicherte Pfad ungültig, fragt das Programm erneut nach dem Projektordner.

## Ersteinrichtung auf einem weiteren Windows-PC

Python 3.11 oder neuer mit Tk installieren. Im Ordner `jahresgenerator` einmalig diese Befehle ausführen.

```powershell
python -m pip install -r requirements.txt
python -m playwright install chromium
```

Im Ordner des Jahresgenerators prüft `node --test planner.test.mjs` die Verteilung. `python -B test_production.py` testet die Serienproduktion mit temporären Ausgabedateien.
