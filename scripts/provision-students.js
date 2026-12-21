import fs from "node:fs";
import admin from "firebase-admin";

const inputPath = process.argv[2];
if (!inputPath) {
  console.error("Aufruf: node scripts/provision-students.js <schueler.json>");
  process.exit(1);
}

const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!serviceAccountPath) {
  console.error(
    "FIREBASE_SERVICE_ACCOUNT muss auf die lokale JSON-Datei des Service Accounts zeigen.",
  );
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(
    JSON.parse(fs.readFileSync(serviceAccountPath, "utf8")),
  ),
  databaseURL:
    "https://becker357-de-default-rtdb.europe-west1.firebasedatabase.app/",
});

const db = admin.database();
const auth = admin.auth();
const rows = JSON.parse(fs.readFileSync(inputPath, "utf8"));

function normalizeCode(code) {
  return String(code).trim().toLowerCase();
}

function codeEmail(code) {
  return `s-${normalizeCode(code).replace(/[^a-z0-9-]/g, "-")}@default-schule.local`;
}

for (const row of rows) {
  if (!row.studentId || !row.displayName || !row.classId) {
    throw new Error(
      "Jeder Datensatz braucht studentId, displayName und classId.",
    );
  }
  if (!row.code && !row.codeEnv) {
    throw new Error("Jeder Datensatz braucht code oder codeEnv.");
  }
  const code = normalizeCode(row.code || process.env[row.codeEnv]);
  if (!code) {
    throw new Error(`Code-Umgebungsvariable fehlt: ${row.codeEnv}`);
  }
  const email = codeEmail(code);
  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch (error) {
    if (error.code !== "auth/user-not-found") throw error;
  }
  if (!user) {
    user = await auth.createUser({
      email,
      emailVerified: false,
      password: code,
      disabled: false,
    });
  } else {
    await auth.updateUser(user.uid, { password: code, disabled: false });
  }

  await auth.setCustomUserClaims(user.uid, {
    role: "student",
    studentId: row.studentId,
    classId: row.classId,
    schoolId: "default-schule",
  });

  await db
    .ref(`institutions/default-schule/students/${row.studentId}/profile`)
    .set({
      displayName: row.displayName,
      classId: row.classId,
      grade: row.grade || 6,
      active: true,
    });
  await db
    .ref(
      `institutions/default-schule/classes/${row.classId}/memberIds/${row.studentId}`,
    )
    .set(true);
  console.log(`Bereit: ${row.displayName} (${row.studentId})`);
}
await admin.app().delete();
