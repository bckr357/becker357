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

## Dateien (wichtig)
- `index.html` — Hauptseite / UI
- `generator/random-selection-config.js` — Regeln für die Schaltfläche „Zufall“ im Aufgabengenerator
- `js/` — JavaScript-Quellcode
	- `generator/tasks.js` — gemeinsamer Aufgaben-Generator für Generator und Quiz-Auto
		- Jeder Aufgabentyp hat genau einen implementierenden `case` in `createTask`.
		- Quiz- und Arbeitsblattunterschiede werden innerhalb dieses Cases über `mode: 'quiz'` beziehungsweise den normalen Modus verzweigt.
	- `js/app.js` — App-Initialisierung und UI-Integration
	- `js/utils.js` — Hilfsfunktionen
- `css/` — Stile
- `img/` — Bilder und Icons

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
internen Schlüsseln in `generator/tasks.js`. Nach Änderungen an der JSON-Datei
muss die Generator-Seite neu geladen werden.

## Entwicklung
- Lokales Editieren: Änderungen im Projektordner vornehmen und `index.html` im Browser neu laden.
- Tests: keine speziellen Test-Skripte vorhanden; einfache manuelle Tests im Browser.
- Beiträge: Fork → Branch → Pull Request.

## Firebase-Testinstallation

Die Firebase-Integration läuft mit der bereits vorhandenen Realtime Database
`becker357-de`. Für die anfängliche Einrichtung sind keine Firebase Functions
erforderlich.

### 1. Firebase-Konsole vorbereiten

1. Firebase Authentication öffnen.
2. Unter „Anmeldemethode“ Email/Password aktivieren.
3. Realtime Database auf Spark/Free belassen.
4. Die Datenbankregeln aus `database.rules.json` bereitstellen.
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
$env:MTG_TEST_STUDENT_CODE='<lokaler-Testcode>'
```

Die Testwerte aus dieser Sitzung sind bewusst nicht Teil des Repositorys.

### 4. Testdaten und Accounts anlegen

```powershell
npm.cmd run admin:seed
npm.cmd run admin:student -- scripts/testschueler.json
npm.cmd run admin:teacher -- m.becker@oskp.lernsax.de '<sicheres-Lehrerpasswort>'
```

Die Befehlsparameter für das Lehrerpasswort nicht dauerhaft in eine Datei oder ein Skript schreiben.

### Schülerverwaltung

Account-, Code- und Löschaktionen werden ausschließlich lokal mit dem Adminskript ausgeführt:

```powershell
node scripts/manage-students.js list
node scripts/manage-students.js create --id schueler-neu --name "Neuer Schüler" --class test-6a --grade 6 --code "sicherer-code"
node scripts/manage-students.js update --id schueler-neu --name "Geänderter Name" --class test-6a --grade 6 --active true
node scripts/manage-students.js code --id schueler-neu --code "neuer-sicherer-code"
node scripts/manage-students.js disable --id schueler-neu --active false
node scripts/manage-students.js delete --id schueler-neu
```

### CSV-Import

CSV-Dateien werden lokal importiert. Codes werden nicht in der Webseite oder in Git gespeichert.

Unterstützte Pflichtspalten:

```csv
studentId,displayName,classId,grade,code,active
schueler-101,"Anna Beispiel",test-6a,6,sicherer-code-101,true
schueler-102,"Ben Beispiel",test-6a,6,sicherer-code-102,true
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

Die Seed-Daten legen zunächst genau diese Testwerte an:

- Schule: `default-schule`
- Klasse: `test-6a`
- Stufe: 6
- Schüler: `schueler-001`
- Name: `Testschüler`
- Aufgabentyp: `brueche_kuerzen`
- Ziel: 10 richtige Lösungen
- Termin: 11.12.2026, 23:59:00

### 5. Manuelle Testseite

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
