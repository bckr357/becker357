import fs from "node:fs";
import admin from "firebase-admin";

const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!serviceAccountPath) {
  console.error(
    "FIREBASE_SERVICE_ACCOUNT muss auf die lokale JSON-Datei des Service Accounts zeigen.",
  );
  process.exit(1);
}

const email = process.argv[2];
const password = process.argv[3];
const classIds = process.argv.slice(4);
if (!email || !password) {
  console.error(
    "Aufruf: node scripts/provision-teacher.js <email> <passwort> [klassen-id ...]",
  );
  console.error("Ohne Klassen-IDs erhält der Lehrer Zugriff auf alle Klassen.");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(
    JSON.parse(fs.readFileSync(serviceAccountPath, "utf8")),
  ),
  databaseURL:
    "https://becker357-de-default-rtdb.europe-west1.firebasedatabase.app/",
});

const auth = admin.auth();
let user;
try {
  user = await auth.getUserByEmail(email);
  await auth.updateUser(user.uid, { password, disabled: false });
} catch (error) {
  if (error.code !== "auth/user-not-found") throw error;
  user = await auth.createUser({
    email,
    password,
    emailVerified: false,
    disabled: false,
  });
}

await auth.setCustomUserClaims(user.uid, {
  role: "teacher",
  schoolId: "default-schule",
  allClasses: classIds.length === 0,
  classIds: classIds.length
    ? Object.fromEntries(classIds.map((classId) => [classId, true]))
    : {},
});

console.log(`Lehreraccount bereit: ${email}`);
await admin.app().delete();
