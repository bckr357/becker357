import fs from "node:fs";
import admin from "firebase-admin";

const usage =
  "Aufruf: node scripts/manage-students.js <create|update|code|disable|delete|list> [Optionen]";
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
const SCHOOL_ID = "default-schule";
const action = process.argv[2];
const args = process.argv.slice(3);

function getArg(name) {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}

function normalizeCode(code) {
  return String(code || "")
    .trim()
    .toLowerCase();
}

function codeEmail(code) {
  return `s-${normalizeCode(code).replace(/[^a-z0-9-]/g, "-")}@${SCHOOL_ID}.local`;
}

async function findUser(studentId) {
  const users = await auth.listUsers();
  return (
    users.users.find((user) => user.customClaims?.studentId === studentId) ||
    null
  );
}

async function setProfile(studentId, displayName, classId, grade, active) {
  if (!displayName || !classId)
    throw new Error("Name und Klasse sind erforderlich.");
  const profileRef = db.ref(
    `institutions/${SCHOOL_ID}/students/${studentId}/profile`,
  );
  const current = (await profileRef.get()).val();
  if (current?.classId && current.classId !== classId) {
    await db
      .ref(
        `institutions/${SCHOOL_ID}/classes/${current.classId}/memberIds/${studentId}`,
      )
      .remove();
  }
  await profileRef.set({
    displayName,
    classId,
    grade: Number(grade) || Number(current?.grade) || 6,
    active: active !== false,
  });
  await db
    .ref(`institutions/${SCHOOL_ID}/classes/${classId}/memberIds/${studentId}`)
    .set(true);
}

async function main() {
  if (!action) throw new Error(usage);
  if (action === "list") {
    const snap = await db.ref(`institutions/${SCHOOL_ID}/students`).get();
    console.log(JSON.stringify(snap.val() || {}, null, 2));
    return;
  }

  const studentId = getArg("id");
  if (!studentId) throw new Error("Option --id <studentId> ist erforderlich.");

  if (action === "create") {
    const displayName = getArg("name");
    const classId = getArg("class");
    const code = normalizeCode(getArg("code"));
    const grade = getArg("grade");
    if (!displayName || !classId || !code)
      throw new Error("--name, --class und --code sind erforderlich.");
    const email = codeEmail(code);
    let user;
    try {
      user = await auth.getUserByEmail(email);
    } catch (error) {
      if (error.code !== "auth/user-not-found") throw error;
    }
    if (user)
      throw new Error("Dieser persönliche Code wird bereits verwendet.");
    user = await auth.createUser({
      email,
      password: code,
      emailVerified: false,
      disabled: false,
    });
    await auth.setCustomUserClaims(user.uid, {
      role: "student",
      studentId,
      classId,
      schoolId: SCHOOL_ID,
    });
    await setProfile(studentId, displayName, classId, grade, true);
  } else if (action === "update") {
    const displayName = getArg("name");
    const classId = getArg("class");
    const profileSnap = await db
      .ref(`institutions/${SCHOOL_ID}/students/${studentId}/profile`)
      .get();
    const current = profileSnap.val();
    if (!current) throw new Error("Schülerprofil nicht gefunden.");
    const nextClassId = classId || current.classId;
    const activeValue = getArg("active");
    const active =
      activeValue === undefined
        ? current.active !== false
        : activeValue !== "false";
    await setProfile(
      studentId,
      displayName || current.displayName,
      nextClassId,
      getArg("grade") || current.grade,
      active,
    );
    const user = await findUser(studentId);
    if (user) await auth.updateUser(user.uid, { disabled: !active });
    if (classId && classId !== current.classId) {
      const user = await findUser(studentId);
      if (user)
        await auth.setCustomUserClaims(user.uid, {
          role: "student",
          studentId,
          classId,
          schoolId: SCHOOL_ID,
        });
    }
  } else if (action === "code") {
    const code = normalizeCode(getArg("code"));
    if (!code) throw new Error("Option --code <neuerCode> ist erforderlich.");
    const user = await findUser(studentId);
    if (!user)
      throw new Error("Firebase-Account für diesen Schüler nicht gefunden.");
    await auth.updateUser(user.uid, {
      email: codeEmail(code),
      password: code,
      disabled: false,
    });
  } else if (action === "disable") {
    const active = getArg("active") !== "false";
    const user = await findUser(studentId);
    if (user) await auth.updateUser(user.uid, { disabled: !active });
    const profileRef = db.ref(
      `institutions/${SCHOOL_ID}/students/${studentId}/profile`,
    );
    const current = (await profileRef.get()).val();
    if (!current) throw new Error("Schülerprofil nicht gefunden.");
    await profileRef.update({ active });
  } else if (action === "delete") {
    const user = await findUser(studentId);
    if (user) await auth.deleteUser(user.uid);
    const profileSnap = await db
      .ref(`institutions/${SCHOOL_ID}/students/${studentId}/profile`)
      .get();
    const profile = profileSnap.val();
    if (profile?.classId) {
      await db
        .ref(
          `institutions/${SCHOOL_ID}/classes/${profile.classId}/memberIds/${studentId}`,
        )
        .remove();
    }
    await db.ref(`institutions/${SCHOOL_ID}/students/${studentId}`).remove();
    await db
      .ref(`institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}`)
      .remove();
  } else {
    throw new Error(`Unbekannte Aktion: ${action}\n${usage}`);
  }

  console.log(`Schüleraktion abgeschlossen: ${action} (${studentId})`);
}

main()
  .then(() => admin.app().delete())
  .catch(async (error) => {
    console.error(error.message);
    await admin.app().delete();
    process.exit(1);
  });
