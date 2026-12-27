# Firebase-Prüfprotokoll für Winkelsätze

## Nachprüfung nach den Korrekturen am 27.12.2026

- Lehrer-Dashboard und Math-Task-Admin zeigen bei 5 und 0 Treffern mit Ziel 3 jetzt 3/6 (50 %). Die Einzelwerte bleiben 5/3 und 0/3. Im Serienmodus ergab der Auftrag für einen Schüler 3/3 (100 %). Die Ranglisten stimmten weiterhin überein.
- Beide Online-Abmeldungen entfernten den Geräteeintrag ohne Berechtigungsfehler. Bei zwei gleichzeitig angemeldeten Geräten blieb das zweite Gerät online. Bei getrennter Datenbankverbindung wurde die Sitzung nach drei Sekunden auch ohne Löschbestätigung beendet.
- Die sechs ergänzenden Node-Tests bestanden. Die vier separat erfassten Auffälligkeiten blieben unverändert.

## Ursprünglicher Testlauf vor der Korrektur

Geprüft am 27.12.2026 mit dem lokalen Arbeitsstand einschließlich der vorhandenen Änderungen. Das Demo-Projekt `demo-winkel` verwendete den Auth-Emulator, den Realtime-Database-Emulator 4.11.2 und die lokalen Regeln aus `database/database.rules.json`. Die Testklasse 7a enthielt zwei fiktive Schüler. Die Lehrkraft hatte Zugriff auf alle Klassen.

Chromium führte die Anwendung mit Firebase Web SDK 10.13.2 aus. Der Test bediente die Oberfläche und rief Vue-Methoden direkt auf. Für das Admin-Tool lief eine temporäre Kopie mit lokalem Datenbankanschluss ohne produktiven Dienstkontoschlüssel. Die Prüfung umfasst keine produktive Konfiguration, keine Veröffentlichung und keine visuelle Prüfung des MathJax-Satzes.

## Antworten und Fortschritt

Jede Antwort wurde zweimal unmittelbar bestätigt. Die Fehler bestanden aus dem richtigen Zahlenwert mit der Einheit cm. Der siebte Versuch prüft den Abschluss nach einem weiteren Fehler.

| Versuch | Antwort | Insgesamt richtig | Laufende Serie | Beste Serie | Neu abgeschlossener Modus |
|---|---|---:|---:|---:|---|
| 1 | richtig | 1 | 1 | 1 | – |
| 2 | richtig | 2 | 2 | 2 | – |
| 3 | falsch | 2 | 0 | 2 | – |
| 4 | richtig | 3 | 1 | 2 | Insgesamt richtig |
| 5 | richtig | 4 | 2 | 2 | – |
| 6 | richtig | 5 | 3 | 3 | Richtige in Folge |
| 7 | falsch | 5 | 0 | 3 | – |

## Befund zum Klassenfortschritt

Im Modus „Insgesamt richtig“ erhalten beide Schüler Ziel 3. Der erste löst fünf Aufgaben richtig, der zweite keine. Die Einzelanzeigen stehen bei 100 % und 0 %. Die Klasse erreicht dennoch 5/6 (83 %). Bei sechs richtigen Antworten eines Einzelnen könnte die Klasse so 100 % erreichen. Für die Erfüllung individueller Ziele wären 3/6 (50 %) korrekt.

Die Summenbildung in `assignedClassTasks` im Lehrer-Dashboard und `renderMonitoringProgress` im Admin-Tool begrenzt nur im Serienmodus den Beitrag pro Schüler auf das Ziel. Empfehlung für beide Ansichten ist, jeden Beitrag bei der Klassenberechnung auf das individuelle Ziel zu begrenzen. Die tatsächlichen Trefferzahlen bleiben für die Statistik erhalten.

## Weitere Ergebnisse

- Das Lehrer-Dashboard speicherte einen Auftrag ohne Frist für beide Schüler. Im Admin-Formular wurde daraus ein Serienauftrag mit Frist für den ersten Schüler. Der zweite sah keinen Startknopf und erhielt beim Üben keinen Auftragsfortschritt.
- „Meine Aufgaben“ zeigte „Winkelsätze“. Über „Jetzt üben“ entstanden Aufgaben zu Parallelen, Geradenkreuzung und Dreieck. Nach erneuter Anmeldung standen beim Serienauftrag weiterhin 3/3 und 100 %. Die Abschlussmeldung erschien je Auftrag genau einmal.
- Pro Durchlauf wurden sieben Ergebnisse gespeichert. Die Ranglisten beider Anwendungen stimmten für den jeweils aktuellen Auftrag überein. 50 Punkte für Zielerreichung, 29 für die Trefferquote und 3 für die Serie ergeben 82 Punkte. Über beide Durchläufe standen in der Übungsstatistik 14 Versuche, 10 richtige und 4 falsche Antworten bei 71 %. Die aktuelle und beste Serie sind im Auftragsdatensatz gespeichert. Die Lehrerstatistik zeigt sie nicht als gemeinsames Wertepaar an.
- Angemeldetes freies Üben zählte beim passenden uneingeschränkten Auftrag. Eine zu niedrige Klassenstufe, ein abweichender Variantenfilter, Fristablauf und Deaktivierung verhinderten die Anrechnung. Eine wiederholte Ereignis-ID erhöhte die Statistik nur einmal.
- Eine Zieländerung behielt die Auftrags-ID. Nach Erhöhung des Serienziels von 3 auf 5 war der abgeschlossene Auftrag wieder offen. Die aktuelle Serie von 1 ergab 20 %. Eine Reaktivierung erzeugte eine neue ID und löschte den bisherigen auftragsbezogenen Fortschritt. Wer Abschlüsse historisch erhalten möchte, sollte diese beiden Fälle gesondert regeln.
- Nach einer Änderung im Admin-Tool zeigte das geöffnete Lehrer-Dashboard auch nach dem Laden der Schülerdaten noch den alten Zielmodus. Erst das erneute Laden der Auftragseinstellungen aktualisierte die Ansicht.
- Die lokalen Regeln erlaubten alle erforderlichen fachlichen Zugriffe ohne Sonderregel für `winkelsaetze`. Der zweite Schüler durfte weder fremde Ergebnisse lesen noch den Klassenauftrag schreiben. Die Regeln überlassen die fachliche Prüfung der Anrechnung weitgehend dem Client.
- Bei zwei Abmeldungen schlug das Entfernen des Geräteeintrags mit `permission_denied` fehl. Nach 250 ms war der Eintrag jeweils noch vorhanden. In `quiz-auto/presence.js` ruft `logout()` zuerst `signOut()` auf. Empfehlung ist, das Entfernen vor der Abmeldung abzuwarten und die Abmeldung auch bei Fehlern sicherzustellen. Die Online-Anzeige hat ein Zeitlimit von 60 Sekunden.
- Ergänzend bestanden alle sechs Tests aus `tests/quiz-assignment-grade.test.js` und `tests/quiz-auto-grading.test.js`. Die Browserprüfung lief mit einem temporären Skript. Dieses Protokoll dokumentiert den Testlauf und ist kein automatisch wiederholbarer Integrationstest.
