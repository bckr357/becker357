import fs from "node:fs";
import admin from "firebase-admin";

const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!serviceAccountPath) {
  console.error("FIREBASE_SERVICE_ACCOUNT muss auf die lokale JSON-Datei des Service Accounts zeigen.");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"))),
  databaseURL: "https://becker357-de-default-rtdb.europe-west1.firebasedatabase.app/"
});

const db = admin.database();
const dueAt = Date.parse("2026-12-11T23:59:00+01:00");

await db.ref("institutions/default-schule").update({
  "profile/name": "Testschule",
  "profile/active": true,
  "classes/test-6a/profile": {
    name: "Test 6a",
    grade: 6,
    active: true
  },
  "classes/test-6a/memberIds/schueler-001": true,
  "classes/test-6a/memberIds/schueler-002": true,
  "classTaskSettings/test-6a/brueche_kuerzen": {
    enabled: true,
    target: 10,
    dueAt
  },
  "students/schueler-001/profile": {
    displayName: "Testschüler",
    classId: "test-6a",
    grade: 6,
    active: true
  },
  "students/schueler-002/profile": {
    displayName: "Testschüler 2",
    classId: "test-6a",
    grade: 6,
    active: true
  },
  "students/schueler-001/progress/brueche_kuerzen": {
    correct: 4
  },
  "students/schueler-002/progress/brueche_kuerzen": {
    correct: 7
  }
});

console.log("Testdaten angelegt:");
console.log("Schule: default-schule");
console.log("Klasse: test-6a");
console.log("Schüler-ID: schueler-001");
console.log("Aufgabentyp: brueche_kuerzen");
console.log(`Ziel: 10 richtige Lösungen`);
console.log(`Termin: ${new Date(dueAt).toISOString()}`);
await admin.app().delete();
