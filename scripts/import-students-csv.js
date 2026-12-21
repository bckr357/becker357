import fs from "node:fs";
import admin from "firebase-admin";

const usage =
  "Aufruf: node scripts/import-students-csv.js <schueler.csv> [--dry-run] [--mode=upsert|create]";
const inputPath = process.argv[2];
const args = process.argv.slice(3);

if (!inputPath) {
  console.error(usage);
  process.exit(1);
}

function getArg(name) {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}

const dryRun = args.includes("--dry-run");
const mode = getArg("mode") || "upsert";
if (!["upsert", "create"].includes(mode)) {
  console.error("Unbekannter Modus. Erlaubt: upsert oder create.");
  process.exit(1);
}

const SCHOOL_ID = "default-schule";
let db = null;
let auth = null;

if (!dryRun) {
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
  db = admin.database();
  auth = admin.auth();
}

function normalizeCode(code) {
  return String(code || "")
    .trim()
    .toLowerCase();
}

function normalizeHeader(value) {
  return String(value || "")
    .replace(/^\ufeff/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function parseCsv(text) {
  const sample = text.slice(0, 4096);
  const commaCount = (sample.match(/,/g) || []).length;
  const semicolonCount = (sample.match(/;/g) || []).length;
  const delimiter = semicolonCount > commaCount ? ";" : ",";
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => String(value).trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted)
    throw new Error("CSV enthält ein nicht geschlossenes Anführungszeichen.");
  row.push(field);
  if (row.some((value) => String(value).trim() !== "")) rows.push(row);
  if (rows.length < 2)
    throw new Error(
      "CSV braucht eine Kopfzeile und mindestens eine Datenzeile.",
    );

  const headers = rows.shift().map(normalizeHeader);
  if (
    !headers.includes("studentid") ||
    !headers.includes("displayname") ||
    !headers.includes("classid")
  ) {
    throw new Error("Pflichtspalten fehlen: studentId, displayName, classId.");
  }

  return rows.map((values, rowIndex) => {
    const record = {};
    headers.forEach((header, index) => {
      record[header] = String(values[index] ?? "").trim();
    });
    record._row = rowIndex + 2;
    return record;
  });
}

function codeEmail(code) {
  return `s-${normalizeCode(code).replace(/[^a-z0-9-]/g, "-")}@${SCHOOL_ID}.local`;
}

async function findUserByStudentId(studentId) {
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    const found = page.users.find(
      (user) => user.customClaims?.studentId === studentId,
    );
    if (found) return found;
    pageToken = page.pageToken;
  } while (pageToken);
  return null;
}

async function main() {
  const text = fs.readFileSync(inputPath, "utf8");
  const rows = parseCsv(text);
  const seenIds = new Set();
  const seenCodes = new Set();
  const normalized = [];

  for (const row of rows) {
    const studentId = row.studentid;
    const displayName = row.displayname;
    const classId = row.classid;
    const code = normalizeCode(row.code);
    const grade = Number(row.grade || 6);
    const activeValue = String(row.active || "true")
      .trim()
      .toLowerCase();
    const active = !["false", "0", "nein", "gesperrt", "no"].includes(
      activeValue,
    );

    if (!studentId || !displayName || !classId) {
      throw new Error(
        `Zeile ${row._row}: studentId, displayName und classId sind erforderlich.`,
      );
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(studentId)) {
      throw new Error(
        `Zeile ${row._row}: studentId enthält ungültige Zeichen.`,
      );
    }
    if (!Number.isInteger(grade) || grade < 1 || grade > 13) {
      throw new Error(
        `Zeile ${row._row}: grade muss eine ganze Zahl von 1 bis 13 sein.`,
      );
    }
    if (seenIds.has(studentId)) {
      throw new Error(
        `Zeile ${row._row}: studentId "${studentId}" kommt mehrfach vor.`,
      );
    }
    if (code && seenCodes.has(code)) {
      throw new Error(
        `Zeile ${row._row}: persönlicher Code kommt mehrfach vor.`,
      );
    }
    if (mode === "create" && !code) {
      throw new Error(
        `Zeile ${row._row}: Im create-Modus ist code erforderlich.`,
      );
    }

    seenIds.add(studentId);
    if (code) seenCodes.add(code);
    normalized.push({
      _row: row._row,
      studentId,
      displayName,
      classId,
      code,
      grade,
      active,
    });
  }

  if (dryRun) {
    console.log(
      `CSV-Prüfung erfolgreich: ${normalized.length} Schülerzeile(n).`,
    );
    for (const row of normalized) {
      console.log(
        `Zeile ${row._row}: ${row.displayName} (${row.studentId}), Klasse ${row.classId}, Stufe ${row.grade}, ${row.active ? "aktiv" : "gesperrt"}${row.code ? ", Code gesetzt" : ""}`,
      );
    }
    return;
  }

  for (const row of normalized) {
    let user = await findUserByStudentId(row.studentId);
    if (row.code) {
      const email = codeEmail(row.code);
      let emailUser = null;
      try {
        emailUser = await auth.getUserByEmail(email);
      } catch (error) {
        if (error.code !== "auth/user-not-found") throw error;
      }
      if (emailUser && emailUser.uid !== user?.uid) {
        throw new Error(
          `Zeile ${row._row}: Persönlicher Code wird bereits von einem anderen Schüler verwendet.`,
        );
      }
    }

    if (mode === "create" && user) {
      throw new Error(
        `Zeile ${row._row}: Schüler-ID "${row.studentId}" existiert bereits.`,
      );
    }

    if (!user && row.code) {
      user = await auth.createUser({
        email: codeEmail(row.code),
        password: row.code,
        emailVerified: false,
        disabled: !row.active,
      });
    } else if (user && row.code) {
      await auth.updateUser(user.uid, {
        email: codeEmail(row.code),
        password: row.code,
        disabled: !row.active,
      });
    } else if (user) {
      await auth.updateUser(user.uid, { disabled: !row.active });
    } else {
      throw new Error(
        `Zeile ${row._row}: Neues Konto benötigt eine Code-Spalte.`,
      );
    }

    await auth.setCustomUserClaims(user.uid, {
      role: "student",
      studentId: row.studentId,
      classId: row.classId,
      schoolId: SCHOOL_ID,
    });

    const profileRef = db.ref(
      `institutions/${SCHOOL_ID}/students/${row.studentId}/profile`,
    );
    const current = (await profileRef.get()).val();
    if (current?.classId && current.classId !== row.classId) {
      await db
        .ref(
          `institutions/${SCHOOL_ID}/classes/${current.classId}/memberIds/${row.studentId}`,
        )
        .remove();
    }
    await profileRef.set({
      displayName: row.displayName,
      classId: row.classId,
      grade: row.grade,
      active: row.active,
    });
    await db
      .ref(
        `institutions/${SCHOOL_ID}/classes/${row.classId}/memberIds/${row.studentId}`,
      )
      .set(true);
    console.log(`Importiert: ${row.displayName} (${row.studentId})`);
  }

  console.log(
    `CSV-Import abgeschlossen: ${normalized.length} Schülerzeile(n).`,
  );
}

main()
  .then(async () => {
    if (!dryRun) await admin.app().delete();
  })
  .catch(async (error) => {
    console.error(error.message);
    if (!dryRun) await admin.app().delete();
    process.exit(1);
  });
