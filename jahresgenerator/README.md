# Jahresplaner und Arbeitsblattgenerator
## Kurzanleitung

1. **start.bat** doppelklicken. Falls eine Ordnerauswahl erscheint, den lokalen Projektordner **Math-Task-Generator** auswählen. Das Programm öffnet den Jahresplaner im Browser. Für die Produktion ist eine Internetverbindung erforderlich.
2. **Zielklasse** und Taschenrechnermodus wählen. Der Planer nutzt die vorherige Klassenstufe, für Klasse 5 die Grundschule (GS).
3. **Blätter**, **Aufgaben je Blatt** und **Typen je Blatt** einstellen. Die Typenzahl gibt an, wie viele verschiedene Aufgabentypen ein Blatt enthalten soll. Sie muss mindestens so groß sein wie die Zahl der Standardtypen und darf weder die Aufgabenanzahl noch das verfügbare Angebot überschreiten.
4. Unter **Aufgabentypen** die Auswahl anpassen. Verteilung in **Jahresmatrix** und **Jahresübersicht** prüfen.
5. **Serienproduktion · JSON, Excel und PDF** aufklappen. Weitere Klassen bei Bedarf anhaken, PDF-Optionen und Ausgabeordner wählen. **Produzieren / fortsetzen** starten. Die Einstellungen werden automatisch mitgespeichert.

## Aufgaben auswählen

Die Suche filtert die Liste. Rechts neben jedem Namen stehen Kategorie und Gewicht. Änderungen gelten auch beim Klassenwechsel, soweit der Typ verfügbar ist.

| Kategorie | Wann kommt der Typ vor? |
| --- | --- |
| Standard | Auf jedem Blatt der Klasse. |
| Wechselnd | Möglichst gleich häufig, mit Abstand und in wechselnden Kombinationen. Das gilt automatisch auch für neue Typen. |
| Ausgeschlossen | Nie. |

Das **Gewicht** steuert die Häufigkeit auf dem einzelnen Blatt. 1 ist der Normalwert, 2 zählt bei der Verteilung doppelt. 0 reserviert einen Platz für eine einmalige Aufgabe. Haben alle ausgewählten Typen Gewicht 0, füllt der Generator freie Plätze durch Wiederholungen auf. Bei zu hoher Gewichtssumme können einzelne Typen entfallen. Beachte die Hinweise über der Liste.

**Jahresmatrix** zeigt die geplanten Einsätze je Typ. **Jahresübersicht** öffnet über die Blattnummer den Generator mit der jeweiligen Auswahl. Dort kannst du ein Arbeitsblatt erzeugen, die Lösungen einblenden, drucken oder als JSON speichern. **URLs herunterladen** speichert alle Planungslinks der Zielklasse. Ein Link erzeugt beim Würfeln neue Zahlenwerte. Zum Wiederöffnen derselben Aufgaben im Generator die JSON-Datei des Blatts laden.

**Neu mischen** ändert die Verteilung. **Einstellungen speichern** sichert den Plan als JSON. **JSON laden** erwartet die Konfiguration, etwa `config.json` aus einem Klassenordner.

## Gestaltung und Ausgabe

- **Format** bestimmt das Layout des Arbeitsblatts. A4 ergibt ein Exemplar im Hochformat, A5 zwei Exemplare nebeneinander auf A4 quer. **Reihenfolge** ordnet die Aufgaben auf dem Blatt.
- **Titel und Dateiname** können `{Klasse}` und `{Nr}` enthalten. Für Serien im Dateinamen `{Nr}` verwenden und keine Endung eintragen.
- **Weitere Klassen** übernehmen dieselben Einstellungen mit jeweils eigener Aufgabenstufe. Bei zu wenigen verfügbaren Typen die Typenzahl reduzieren oder die Klasse separat planen.
- **Einzel-PDFs** bietet keine PDF, nur Aufgaben oder Aufgaben mit Lösungen. Lösungen beginnen auf einer neuen Seite derselben Datei. **PDF-Format** übernimmt das Blattformat oder wählt A4 bzw. A5 unabhängig davon. Die Seitenränder stammen aus dem Druck-CSS.

Für jede Klasse entsteht ein Unterordner mit den fertigen **JSON-Blättern**, optionalen **PDFs** im Ordner `PDF`, `config.json`, `URLs.txt` und `Jahresplanung.xlsx`. In Excel siehst du die tatsächlichen Häufigkeiten, Dateilinks und entfallenen Typen. Orange markiert wechselnde Typen auf direkt aufeinanderfolgenden Blättern.

### Wenn ein PDF mehr als zwei Seiten hat

Die ersten zwei Versuche nutzen den vollen Plan. Danach entfällt je Versuch ein weiterer zufälliger Wechseltyp und die Aufgabenanzahl sinkt um eins. Standardtypen und mindestens ein Typ bleiben erhalten. Ist Versuch 5 noch zu lang, erhalten JSON und PDF den Zusatz **`__WARNUNG__`**. Prüfe diese Blätter vor dem Druck. Die übrige Serie läuft weiter.

## Fortsetzen und nachbearbeiten

| Aktion | Wirkung |
| --- | --- |
| **Anhalten** | Stoppt nach dem laufenden Blatt. |
| **Produzieren / fortsetzen** | Lädt keine Konfiguration automatisch. Zum Fortsetzen zuerst `config.json` laden, weitere Klassen erneut anhaken und denselben übergeordneten Ausgabeordner wählen. Fehlende Blätter werden ergänzt. Für einen geänderten Plan einen neuen Ordner wählen. |
| **PDFs nachträglich erstellen** | Beim Fortsetzen nur die PDF-Optionen ändern. Aktiver PDF-Export ersetzt vorhandene PDFs aus den gespeicherten Aufgaben. Bei Überlänge bleibt das Original erhalten und du erhältst einen Hinweis. |
| **Einzelblatt neu erzeugen** | Ersetzt die angegebene Nummer in **allen ausgewählten Klassen**. Bisherige Dateien landen unter `Sicherungen`. Der Versuch startet mit dem vollen Plan. Bei Erfolg entfällt die Warnmarkierung. |
| **Nur URLs und Konfiguration** | Speichert die Planung ohne Arbeitsblätter. |
| **Excel aktualisieren** | Liest die vorhandenen JSON-Blätter neu ein. Schließe die Excel-Datei vor dem Schreiben. |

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
