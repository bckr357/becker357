# Math-Task-Generator

Ein leichtgewichtiges, client-seitiges Tool zum Erzeugen von Mathematik-Aufgaben (Training, Quiz und Arbeitsblätter) und vielem mehr.

## Features
- Generiert Aufgaben aus vielen Themenbereichen: Arithmetik, Brüche, Geometrie, Wahrscheinlichkeiten, Funktionen, Statistik u.v.m.
- Ausgabe im Browser mit LaTeX-Formeln und einfachen SVG-Grafiken.
- Druckfreundliche Darstellung für Arbeitsblätter.
- Konfigurierbare Aufgabentypen und Klassenstufen (siehe `generator/tasks.js`).

## Schnellstart
1. Repository klonen oder als ZIP herunterladen.
2. Datei `index.html` im Browser öffnen.
3. Aufgaben über die UI generieren; Druckansicht zum Ausdrucken verwenden.

## Projektstruktur

| Ordner | Inhalt |
| --- | --- |
| `generator/` | Arbeitsblätter, Aufgaben, Aufgabentypen und Zufallsauswahl |
| `quiz/`, `quiz-auto/` | Quiz, automatisches Üben und Lehrkräfte-Dashboard |
| `visualisierung/` | Interaktive Werkzeuge und lokale Bibliotheken |
| `js/` | Gemeinsame Module, Solver, Renderer und Hilfsfunktionen |
| `css/`, `img/` | Gemeinsame Stile, Schriften und Bilder |
| [jahresgenerator](jahresgenerator/README.md) | Lokaler Jahresplaner mit eigenen Tests |
| `database/` | Firebase-Regeln und Reset-Vorlage |
| `scripts/` | Verwaltung von Schüler- und Lehrerkonten |
| `tests/` | Automatisierte Tests der Webanwendung |
| `docs/` | [Solver](docs/SOLVER_INTERFACE.md), [Baumdiagramme](docs/BAUMDIAGRAMM.md) und [Hilfsfunktionen](docs/UTILS.md) |
| `Archiv/`, `temp/` | Lokale Altstände und temporäre Arbeitsdateien außerhalb der Versionsverwaltung |

Die Startseite `index.html` und die Projektkonfiguration bleiben im Hauptordner.
Neue Webverzeichnisse auf oberster Ebene müssen in `.github/workflows/deploy-pages.yml` ergänzt werden.

In `generator/tasks.js` hat jeder Aufgabentyp einen eigenen `case` in `createTask`.
Der Parameter `mode` steuert die Unterschiede zwischen Quiz und Arbeitsblatt.

### Zufällige Aufgabenauswahl konfigurieren

Die Datei `generator/random-selection-config.js` steuert die automatische Auswahl
von Aufgabentypen im normalen Generator. Unter `default` stehen die gemeinsamen
Regeln; unter `grades` können sie je Klassenstufe überschrieben werden.

- `targetTypeCount`: exakte Anzahl ausgewählter Aufgabentypen
- `taskCount`: Anzahl der zu generierenden Aufgaben; wird beim Klick auf „Zufall“ gesetzt
- `requiredTypes`: Aufgabentypen, die immer ausgewählt werden
- `exactOneGroups`: aus jeder Gruppe wird genau ein Typ ausgewählt
- `atMostOneGroups`: aus jeder Gruppe wird höchstens ein Typ ausgewählt
- `atMostOnePickChance`: Wahrscheinlichkeit, dass aus einer „höchstens einer“-Gruppe ein Typ ausgewählt wird
- `defaultWeight`: Standardgewicht für nicht einzeln aufgeführte Typen
- `weights`: Gewichte einzelner Typen

Nach der Auswahl der Pflichtgruppen werden die übrigen Typen zufällig gemischt
und direkt bis zu `targetTypeCount` ergänzt. Typen aus `exactOneGroups` und
`atMostOneGroups` werden beim Auffüllen vollständig ausgelassen, damit die
Gruppenbeschränkungen nicht nachträglich verletzt werden.

Ein Gewicht von `0` schließt einen Typ nicht aus, sondern erzeugt ihn im
Arbeitsblatt genau einmal. Die Namen der Aufgabentypen entsprechen den
internen Schlüsseln in `generator/tasks.js`. Nach Änderungen an der Konfigurationsdatei
muss die Generator-Seite neu geladen werden.

## Entwicklung
- Utility-Schnittstellen und Formatierungsregeln stehen in der [Utils-Spezifikation](docs/UTILS.md).
- Lokales Editieren: Änderungen im Projektordner vornehmen und `index.html` im Browser neu laden.
- JavaScript-Tests: `npm test` im Projektordner. Die Tests liegen in `tests/`.
- Beiträge: Fork → Branch → Pull Request.

## Firebase-Livebetrieb

Die Firebase-Integration läuft mit der bereits vorhandenen Realtime Database
`becker357-de`. Für die anfängliche Einrichtung sind keine Firebase Functions
erforderlich.

### 1. Firebase-Konsole vorbereiten

1. Firebase Authentication öffnen.
2. Unter „Anmeldemethode“ Email/Password aktivieren.
3. Realtime Database auf Spark/Free belassen.
4. Die Datenbankregeln aus `database/database.rules.json` bereitstellen.
5. Einen lokalen privaten Service-Account-Key erzeugen:
   - Google Cloud Console → IAM und Verwaltung → Servicekonten
   - Projekt `becker357-de`
   - Service Account auswählen
   - Schlüssel → Schlüssel hinzufügen → Neue Schlüssel erstellen → JSON
6. Die JSON-Datei außerhalb des Repositorys ablegen.

Der Service-Account-Key darf niemals eingecheckt oder in eine HTML-/JavaScript-Datei kopiert werden.

### 2. Lokale Abhängigkeiten und Firebase CLI

Im Projektordner:

```powershell
npm.cmd install
firebase.cmd login
firebase.cmd use becker357-de
firebase.cmd deploy --only database
```

Bei einer Sperre der PowerShell-Skripte können die Befehlsdateien direkt verwendet werden:

```powershell
npm.cmd ...
firebase.cmd ...
node ...
```

### 3. Lokale Umgebungsvariablen

In derselben PowerShell-Sitzung:

```powershell
$env:FIREBASE_SERVICE_ACCOUNT='C:\Sicherer-Pfad\firebase-admin-key.json'
```

Der lokale Umgebungswert wird beim Schließen der PowerShell-Sitzung verworfen.

### 4. Live-Accounts anlegen

```powershell
npm.cmd run admin:teacher -- <lehrer-email> '<sicheres-lehrerpasswort>'
node scripts/manage-students.js create --id <schueler-id> --name "<anzeigename>" --class <klassen-id> --grade <stufe> --code "<persoenlicher-code>"
```

Lehrerpasswörter und Schülercodes nicht dauerhaft in Dateien oder Skripte schreiben.

### Schülerverwaltung

Account-, Code- und Löschaktionen werden ausschließlich lokal mit dem Adminskript ausgeführt:

```powershell
node scripts/manage-students.js list
node scripts/manage-students.js create --id schueler-neu --name "Neuer Schüler" --class klasse-6a --grade 6 --code "sicherer-code"
node scripts/manage-students.js update --id schueler-neu --name "Geänderter Name" --class klasse-6a --grade 6 --active true
node scripts/manage-students.js code --id schueler-neu --code "neuer-sicherer-code"
node scripts/manage-students.js disable --id schueler-neu --active false
node scripts/manage-students.js delete --id schueler-neu
```

### CSV-Import

CSV-Dateien werden lokal importiert. Codes werden nicht in der Webseite oder in Git gespeichert.

Unterstützte Pflichtspalten:

```csv
studentId,displayName,classId,grade,code,active
schueler-101,"Anna Beispiel",klasse-6a,6,sicherer-code-101,true
schueler-102,"Ben Beispiel",klasse-6a,6,sicherer-code-102,true
```

Komma- und Semikolon-Trennung werden erkannt. Die Datei kann auch in Excel als UTF-8 gespeichert werden.

```powershell
# Vorprüfung ohne Änderungen
node scripts/import-students-csv.js "C:\Sicherer-Pfad\schueler.csv" --dry-run

# Bestehende Schüler aktualisieren oder neue Schüler erstellen
node scripts/import-students-csv.js "C:\Sicherer-Pfad\schueler.csv" --mode=upsert

# Nur neue Schüler erlauben
node scripts/import-students-csv.js "C:\Sicherer-Pfad\schueler.csv" --mode=create
```

### 5. Live-Seiten

Nach dem ersten Login öffnen:

- Schüler-Dashboard: `quiz-auto/student-dashboard.html`
- Quiz mit Aufgabe: `quiz-auto/index.html`
- Lehrer-Dashboard: `quiz-auto/teacher-dashboard.html`

Das Lehrer-Dashboard benötigt den dort erstellten Lehrer-Email-Account.
Das Schüler-Dashboard benötigt den persönlichen Schülercode.

## Lizenz
Dieses Projekt ist lizenziert unter der MIT License. Siehe die Datei [LICENSE](LICENSE) für den vollständigen Lizenztext.

Kurzfassung: Du darfst das Projekt benutzen, kopieren, ändern und weiterverbreiten. Der obenstehende Urheberrechtshinweis und die Lizenz müssen in Kopien des Projekts enthalten bleiben.

## Mitwirken
- Issues erstellen für Bugs oder Feature-Requests.
- Pull Requests willkommen — bitte beschreibe Änderungen im PR-Text.

## Qualitätssicherung

### Automatisierte Prüfungen (PowerShell)

```powershell
# Prüfen: Kein target="_blank" ohne rel="noopener noreferrer"
Get-ChildItem -Path . -Filter *.html -Recurse |
	Select-String -Pattern 'target="_blank"' |
  Where-Object { $_.Line -notmatch 'rel="noopener noreferrer"' }

# Prüfen: Keine alten ASCII-ARIA-Labels mehr
Get-ChildItem -Path . -Filter *.html -Recurse |
	Select-String -Pattern 'Hauptmenue|schliessen|oeffnen'

# Prüfen: Keine alten Quiz-Button-Klassen (btn-start/score/plus/minus)
Select-String -Path "css/quiz.css","quiz/index.html" -Pattern '\bbtn-(start|score|plus|minus)\b'

# Prüfen: Keine Inline-Stile in quiz/index.html
Select-String -Path "quiz/index.html" -Pattern ' style='
```

### Manueller Smoke-Test

| # | Schritt | Erwartetes Ergebnis |
|---|---------|---------------------|
| 1 | `index.html` öffnen | Startseite lädt ohne Konsolenfehler |
| 2 | Aufgabentyp wählen, „Aufgaben generieren" klicken | Aufgaben erscheinen mit korrekt gerendertem MathJax |
| 3 | „Arbeitsblatt"-Ansicht öffnen und drucken | Layout ohne Überlappungen, Lösungen trennbar |
| 4 | Kompetenzraster → Klasse 6 öffnen | Kompetenzen und Buttons sichtbar, Fachbegriffe ein-/ausklappbar |
| 5 | Video-Link in Kompetenzraster anklicken | Öffnet YouTube in neuem Tab ohne `window.opener` (rel=noreferrer) |
| 6 | JSON-Export erstellen, JSON-Import testen | Aufgaben werden korrekt wiederhergestellt |
| 7 | Quiz-Modus starten (quiz/) | Punktebuttons (+/–) funktionieren, Karten wechseln |
| 8 | DevTools → Console | Keine Fehler, höchstens harmlose Warnungen |
