import { buildClassLeaderboard } from "./leaderboard.js?v=assignment-streak";
import {
  assignmentGroups,
  groupChanges,
  assignmentTargetMode,
  assignmentGoalProgress,
  assignmentGoalPercent,
  updateAssignmentProgress,
} from "./assignment-progress.js";
import { createPresenceMonitor } from "./presence-status.js?v=60s";
import {
  initializeApp,
  getApp,
  getApps,
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-auth.js";
import {
  getDatabase,
  ref,
  set,
  update,
  get,
  runTransaction,
  onValue,
  onDisconnect,
  remove,
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyARjp98sKfSge6H3iPSrxSORIIbAjU6ZB0",
  authDomain: "becker357-de.firebaseapp.com",
  databaseURL:
    "https://becker357-de-default-rtdb.europe-west1.firebasedatabase.app/",
  projectId: "becker357-de",
  messagingSenderId: "334496432611",
  storageBucket: "becker357-de.firebasestorage.app",
  appId: "1:334496432611:web:88e276677fe38df80e20d6",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const LOGIN_MODE_KEY = "mtg_login_mode";
const persistenceReady = setPersistence(auth, browserLocalPersistence).catch(
  (error) => {
    console.error("Firebase-Persistenz konnte nicht aktiviert werden", error);
  },
);

const SCHOOL_ID = "default-schule";

async function validateClassTaskType(classId, taskType) {
  const profile = await get(
    ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/profile`),
  );
  return window.MTGTaskTypes.validateQuizAssignment(
    taskType,
    profile.val()?.grade,
    classId,
  );
}

function assignmentAvailable(taskType, classId, grade, minimumGrade) {
  const catalog = window.MTGTaskTypes;
  const gradeKey = catalog.quizGradeKey(grade, classId);
  if (!catalog.isAvailable(taskType, "quiz", gradeKey)) return false;
  if (minimumGrade == null) return true;
  const minimumKey = catalog.quizGradeKey(minimumGrade, classId);
  return (
    catalog.isAvailable(taskType, "quiz", minimumKey) &&
    (minimumKey === "grundschule" || Number(grade) >= Number(minimumGrade))
  );
}

const CODE_DOMAIN = "default-schule.local";
let currentProfile = null;
let currentClaims = null;
const authListeners = new Set();
let lastActivityWrite = 0;
let presenceDeviceId = crypto.randomUUID();
let presenceHeartbeatId = null;
let liveSessionId = crypto.randomUUID();
let latestPresenceTaskType = null;
let latestPresenceTaskId = null;
let latestPresenceTaskStartedAt = null;

function normalizeCode(code) {
  return String(code || "")
    .trim()
    .toLowerCase();
}

function codeEmail(code) {
  return `s-${normalizeCode(code).replace(/[^a-z0-9-]/g, "-")}@${CODE_DOMAIN}`;
}

function claimsMatch(claims, schoolId, classId = null) {
  if (!claims || claims.schoolId !== schoolId) return false;
  if (classId) {
    if (claims.role === "teacher") {
      if (claims.allClasses === true) return true;
      if (Array.isArray(claims.classIds))
        return claims.classIds.includes(classId);
      return !!claims.classIds?.[classId];
    }
    return claims.role === "student" && claims.classId === classId;
  }
  return true;
}

export const authReady = new Promise((resolve) => {
  persistenceReady.then(() =>
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        currentProfile = null;
        currentClaims = null;
        authListeners.forEach((callback) => callback(null));
        resolve(null);
        return;
      }
      try {
        const token = await user.getIdTokenResult(true);
        currentClaims = token.claims || {};
        if (currentClaims.role === "student") {
          const snap = await get(
            ref(
              db,
              `institutions/${SCHOOL_ID}/students/${currentClaims.studentId}/profile`,
            ),
          );
          currentProfile = snap.val();
          if (currentProfile?.active) {
            await joinPresence();
          }
        }
        const session = {
          user,
          claims: currentClaims,
          profile: currentProfile,
        };
        authListeners.forEach((callback) => callback(session));
        resolve(session);
      } catch (error) {
        console.error("Anmeldungsprofil konnte nicht geladen werden", error);
        authListeners.forEach((callback) => callback(null));
        resolve(null);
      }
    }),
  );
});

export function onAuthChanged(callback) {
  if (typeof callback !== "function") return () => {};
  authListeners.add(callback);
  const session = getCurrentSession();
  callback(session.claims ? session : null);
  return () => authListeners.delete(callback);
}

export async function loginWithCode(code) {
  const normalized = normalizeCode(code);
  if (!normalized) throw new Error("Bitte einen persönlichen Code eingeben.");
  await setPersistence(auth, browserLocalPersistence);
  let credential;
  try {
    credential = await signInWithEmailAndPassword(
      auth,
      codeEmail(normalized),
      normalized,
    );
  } catch (error) {
    if (
      error?.code === "auth/invalid-credential" ||
      error?.code === "auth/invalid-login-credentials" ||
      error?.code === "auth/user-not-found" ||
      error?.code === "auth/wrong-password" ||
      String(error?.message || "").includes("auth/invalid-credential")
    ) {
      throw new Error("Falscher Code");
    }
    throw error;
  }
  const token = await credential.user.getIdTokenResult(true);
  const claims = token.claims || {};
  if (!claimsMatch(claims, SCHOOL_ID) || claims.role !== "student") {
    await signOut(auth);
    throw new Error("Dieser Account ist kein Schüleraccount.");
  }
  const snap = await get(
    ref(db, `institutions/${SCHOOL_ID}/students/${claims.studentId}/profile`),
  );
  currentClaims = claims;
  currentProfile = snap.val();
  if (!currentProfile?.active) {
    await signOut(auth);
    throw new Error("Dieses Schülerkonto ist gesperrt.");
  }
  await joinPresence();
  localStorage.setItem("mtg_login_mode", "student");
  return { claims, profile: currentProfile };
}

export async function loginTeacher(email, password) {
  await setPersistence(auth, browserLocalPersistence);
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const token = await credential.user.getIdTokenResult(true);
  const claims = token.claims || {};
  if (!claimsMatch(claims, SCHOOL_ID) || claims.role !== "teacher") {
    await signOut(auth);
    throw new Error("Für dieses Konto fehlen Lehrrechte.");
  }
  currentClaims = claims;
  currentProfile = null;
  localStorage.setItem("mtg_login_mode", "teacher");
  return { claims, profile: null };
}

export async function logout() {
  // Firebase benötigt für das Entfernen noch die angemeldete Sitzung.
  // Offline wartet remove() auf die nächste Verbindung.
  let timeout;
  try {
    await Promise.race([
      leavePresence(),
      new Promise((_, reject) => {
        timeout = window.setTimeout(
          () => reject(new Error("Keine Bestätigung der Datenbank")),
          3000,
        );
      }),
    ]);
  } catch (error) {
    console.warn("Anwesenheitsstatus beim Abmelden nicht bestätigt", error);
  } finally {
    window.clearTimeout(timeout);
  }

  try {
    await setPersistence(auth, browserLocalPersistence);
    await signOut(auth);
  } finally {
    currentProfile = null;
    currentClaims = null;
    localStorage.removeItem("mtg_login_mode");
  }
}

export function getCurrentSession() {
  return { claims: currentClaims, profile: currentProfile };
}

export async function joinPresence(taskType = null, taskId = null) {
  const session = getCurrentSession();
  if (!session.claims?.studentId) return null;
  const { studentId, classId } = session.claims;
  const presenceRef = ref(
    db,
    `institutions/${SCHOOL_ID}/presence/${classId}/${studentId}/${presenceDeviceId}`,
  );
  let effectiveTaskType = taskType;
  let effectiveTaskId = taskId;
  let taskStartedAt = latestPresenceTaskStartedAt;

  if (!effectiveTaskType) {
    const activitySnap = await get(
      ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/activity`),
    );
    const activity = activitySnap.val();
    if (activity?.currentTaskType) {
      effectiveTaskType = activity.currentTaskType;
      effectiveTaskId = activity.currentTaskId || null;
      taskStartedAt = activity.lastActivity || Date.now();
    }
  } else {
    taskStartedAt = Date.now();
  }

  latestPresenceTaskType = effectiveTaskType;
  latestPresenceTaskId = effectiveTaskId;
  latestPresenceTaskStartedAt = taskStartedAt;
  await set(presenceRef, {
    name: session.profile?.displayName || "Schüler",
    lastSeen: Date.now(),
    currentTaskType: effectiveTaskType,
    currentTaskId: effectiveTaskId,
    taskStartedAt,
  });
  onDisconnect(presenceRef).remove();
  startPresenceHeartbeat(effectiveTaskType, effectiveTaskId, taskStartedAt);
  return presenceDeviceId;
}

function startPresenceHeartbeat(
  taskType = null,
  taskId = null,
  taskStartedAt = null,
) {
  if (presenceHeartbeatId) window.clearInterval(presenceHeartbeatId);
  presenceHeartbeatId = window.setInterval(async () => {
    const session = getCurrentSession();
    if (!session.claims?.studentId) return;
    const { studentId, classId } = session.claims;
    await set(
      ref(
        db,
        `institutions/${SCHOOL_ID}/presence/${classId}/${studentId}/${presenceDeviceId}`,
      ),
      {
        name: session.profile?.displayName || "Schüler",
        lastSeen: Date.now(),
        currentTaskType: latestPresenceTaskType ?? taskType,
        currentTaskId: latestPresenceTaskId ?? taskId,
        taskStartedAt: latestPresenceTaskStartedAt ?? taskStartedAt,
      },
    );
  }, 30000);
}

export async function leavePresence() {
  const session = getCurrentSession();
  if (!session.claims?.studentId) return;
  const { studentId, classId } = session.claims;
  if (presenceHeartbeatId) {
    window.clearInterval(presenceHeartbeatId);
    presenceHeartbeatId = null;
  }
  await remove(
    ref(
      db,
      `institutions/${SCHOOL_ID}/presence/${classId}/${studentId}/${presenceDeviceId}`,
    ),
  );
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    leavePresence().catch(() => {});
  });
}

export async function recordActivity(taskType, taskId) {
  const session = getCurrentSession();
  if (!session.claims?.studentId) return;
  const now = Date.now();
  lastActivityWrite = now;
  latestPresenceTaskType = taskType || null;
  latestPresenceTaskId = taskId || null;
  latestPresenceTaskStartedAt = now;
  await joinPresence(taskType, taskId);
  await set(
    ref(
      db,
      `institutions/${SCHOOL_ID}/students/${session.claims.studentId}/activity`,
    ),
    {
      lastActivity: now,
      currentTaskType: taskType || null,
      currentTaskId: taskId || null,
    },
  );
}

export async function recordResult(
  taskType,
  correct,
  taskId,
  eventId = null,
  mode = "free",
  workedGrade = null,
  hasVariantFilter = false,
  startedAssignmentId = null,
  helpDisabled = false,
) {
  const session = getCurrentSession();
  if (!session.claims?.studentId)
    throw new Error("Nicht als Schüler angemeldet.");
  const { studentId, classId } = session.claims;
  const now = Date.now();
  const id = eventId || `r_${now}_${crypto.randomUUID()}`;
  let completedAssignment = null;
  const settingsRef = ref(
    db,
    `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}/${taskType}`,
  );
  const classSettingsRef = ref(
    db,
    `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`,
  );
  const [studentSnap, classSnap] = await Promise.all([
    get(settingsRef),
    get(classSettingsRef),
  ]);
  const studentSettings = studentSnap.val() || {};
  const classSettings = classSnap.val() || {};
  const assignedStudentIds = classSettings.assignedStudentIds;
  const recipientCheck =
    assignedStudentIds == null ||
    (Array.isArray(assignedStudentIds)
      ? assignedStudentIds.includes(studentId)
      : !!assignedStudentIds[studentId]);
  const effective = {
    enabled: recipientCheck && (classSettings.enabled ?? false),
    target: classSettings.target ?? 0,
    targetMode: assignmentTargetMode(classSettings),
    dueAt: classSettings.dueAt ?? null,
    assignedAt: classSettings.assignedAt ?? null,
    effectiveUntil: classSettings.effectiveUntil ?? classSettings.dueAt ?? null,
    assignmentId: classSettings.assignmentId ?? `legacy-${taskType}`,
    minimumGrade: classSettings.minimumGrade ?? null,
  };

  const minimumGrade = effective.minimumGrade;
  const studentGrade = session.profile?.grade;
  const gradeMatchesAssignment =
    assignmentAvailable(taskType, classId, studentGrade, minimumGrade) &&
    assignmentAvailable(
      taskType,
      classId,
      workedGrade ?? studentGrade,
      minimumGrade,
    );
  const assignedAt = effective.assignedAt || now;
  const effectiveUntil = effective.effectiveUntil || effective.dueAt || null;
  const restrictedAssignment = classSettings.variants?.length > 0;
  const matchesPracticeMode = restrictedAssignment
    ? hasVariantFilter && startedAssignmentId === effective.assignmentId
    : !hasVariantFilter &&
      (!startedAssignmentId || startedAssignmentId === effective.assignmentId);
  const countsForAssignment =
    (!classSettings.helpDisabled || helpDisabled) &&
    (!(classSettings.groupId || classSettings.helpDisabled) ||
      startedAssignmentId === effective.assignmentId) &&
    matchesPracticeMode &&
    effective.enabled &&
    gradeMatchesAssignment &&
    now >= assignedAt &&
    (!effectiveUntil || now <= effectiveUntil);

  const eventRef = ref(
    db,
    `institutions/${SCHOOL_ID}/students/${studentId}/results/${id}`,
  );
  const eventResult = await runTransaction(eventRef, (existing) => {
    if (existing) return;
    return {
      taskType,
      correct: !!correct,
      timestamp: now,
      taskId: taskId || null,
      source: "student",
      assignmentId: effective.enabled ? effective.assignmentId : null,
      mode,
      workedGrade: workedGrade ?? null,
      minimumGrade: minimumGrade ?? null,
      countedForAssignment: countsForAssignment,
    };
  });
  if (!eventResult.committed) return null;

  const practiceRef = ref(
    db,
    `institutions/${SCHOOL_ID}/students/${studentId}/practiceStats/${taskType}`,
  );
  await runTransaction(practiceRef, (current) => {
    const value = current || {
      attempted: 0,
      correct: 0,
      wrong: 0,
      lastSeen: now,
    };
    value.attempted = (value.attempted || 0) + 1;
    value.lastSeen = now;
    if (correct) {
      value.correct = (value.correct || 0) + 1;
    } else {
      value.wrong = (value.wrong || 0) + 1;
    }
    value.successPercent =
      value.attempted > 0
        ? Math.round((value.correct / value.attempted) * 100)
        : 0;
    return value;
  });

  if (countsForAssignment) {
    const progressRef = ref(
      db,
      `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress/${effective.assignmentId}/${taskType}`,
    );
    let completedOnThisAnswer = false;
    const progressResult = await runTransaction(progressRef, (current) => {
      const progress = updateAssignmentProgress(
        current,
        effective,
        correct,
        now,
      );
      completedOnThisAnswer =
        correct &&
        !current?.completedAt &&
        !!progress.completedAt &&
        assignmentGoalProgress(effective, progress) === effective.target;
      return progress;
    });
    const progress = progressResult.snapshot.val();
    if (progressResult.committed && completedOnThisAnswer) {
      completedAssignment = {
        taskType,
        target: effective.target,
        targetMode: effective.targetMode,
        correct: progress.correct,
      };
    }

    const legacyProgressRef = ref(
      db,
      `institutions/${SCHOOL_ID}/students/${studentId}/progress/${taskType}`,
    );
    await runTransaction(legacyProgressRef, (current) => ({
      ...updateAssignmentProgress(current, effective, correct, now),
      completedAt: progress?.completedAt ?? null,
    }));
  }

  await recordActivity(taskType, taskId);
  return {
    id,
    completedAssignment,
  };
}

export async function getStudentDashboard() {
  const session = getCurrentSession();
  if (!session.claims?.studentId)
    throw new Error("Nicht als Schüler angemeldet.");
  const { studentId, classId } = session.claims;
  const base = `institutions/${SCHOOL_ID}`;
  const [classSnap, studentOverridesSnap, assignmentProgressSnap] =
    await Promise.all([
      get(ref(db, `${base}/classTaskSettings/${classId}`)),
      get(ref(db, `${base}/studentTaskSettings/${studentId}`)),
      get(ref(db, `${base}/students/${studentId}/assignmentProgress`)),
    ]);
  const classSettings = classSnap.val() || {};
  const overrides = studentOverridesSnap.val() || {};
  const assignmentProgress = assignmentProgressSnap.val() || {};

  const rows = Object.entries(classSettings)
    .map(([taskType, classSetting]) => {
      const override = overrides[taskType] || {};
      const assignedStudentIds = classSetting.assignedStudentIds;
      const recipientCheck =
        assignedStudentIds == null ||
        (Array.isArray(assignedStudentIds)
          ? assignedStudentIds.includes(studentId)
          : !!assignedStudentIds[studentId]);
      if (!recipientCheck) return null;
      const setting = {
        enabled: classSetting.enabled ?? false,
        target: classSetting.target ?? 0,
        targetMode: assignmentTargetMode(classSetting),
        dueAt: classSetting.dueAt ?? null,
        assignedAt: classSetting.assignedAt ?? null,
        effectiveUntil:
          classSetting.effectiveUntil ?? classSetting.dueAt ?? null,
        assignmentId: classSetting.assignmentId ?? `legacy-${taskType}`,
      };
      if (!setting.enabled) return null;
      const values = assignmentProgress[setting.assignmentId]?.[taskType] || {};
      const correct = values.correct || 0;
      const target = setting.target || 0;
      const goalProgress = assignmentGoalProgress(setting, values);
      const percent = assignmentGoalPercent(goalProgress, target);
      const completedAt = percent === 100 ? values.completedAt || null : null;
      const now = Date.now();
      const overDue = !!setting.dueAt && now > setting.dueAt;
      let status = "active";
      if (percent >= 100) {
        status =
          setting.dueAt && completedAt && completedAt > setting.dueAt
            ? "late"
            : "complete";
      } else if (overDue) {
        status = "late";
      }
      return {
        taskType,
        assignmentId: setting.assignmentId,
        groupId: classSetting.groupId || null,
        helpDisabled: !!classSetting.helpDisabled,
        variants: classSetting.variants ?? [],
        canPractice: assignmentAvailable(
          taskType,
          classId,
          session.profile?.grade,
          classSetting.minimumGrade,
        ),
        target,
        targetMode: setting.targetMode,
        goalProgress,
        correct,
        attempted: values.attempted || 0,
        wrong: values.wrong || 0,
        percent,
        dueAt: setting.dueAt,
        assignedAt: setting.assignedAt,
        completedAt,
        status,
      };
    })
    .filter(Boolean);
  return assignmentGroups(
    Object.fromEntries(rows.map((row) => [row.taskType, row])),
  ).map((parts) => {
    const first = parts[0];
    if (!first.groupId) return first;
    const target = parts.reduce((n, p) => n + p.target, 0);
    const goalProgress = parts.reduce(
      (n, p) => n + Math.min(p.target, p.goalProgress),
      0,
    );
    const completedAt =
      goalProgress === target
        ? Math.max(...parts.map((p) => p.completedAt || 0)) || null
        : null;
    const status = parts.some((p) => p.status === "late")
      ? "late"
      : goalProgress === target
        ? "complete"
        : "active";
    return {
      ...first,
      completedAt,
      status,
      parts,
      target,
      goalProgress,
      targetMode: "group",
      variants: [],
      percent: assignmentGoalPercent(goalProgress, target),
      canPractice: parts.every((p) => p.canPractice) && goalProgress < target,
    };
  });
}

export async function getStudentPracticeStats() {
  const session = getCurrentSession();
  if (!session.claims?.studentId)
    throw new Error("Nicht als Schüler angemeldet.");
  const snap = await get(
    ref(
      db,
      `institutions/${SCHOOL_ID}/students/${session.claims.studentId}/practiceStats`,
    ),
  );
  return snap.val() || {};
}

export async function clearStudentPracticeStats(studentId, taskType) {
  const { claims } = getCurrentSession();
  if (!claimsMatch(claims, SCHOOL_ID) || claims.role !== "teacher") {
    throw new Error("Lehrerrechte erforderlich.");
  }
  if (
    [studentId, taskType].some(
      (key) => typeof key !== "string" || !key || key.includes("/"),
    )
  ) {
    throw new Error("Schüler oder Aufgabentyp ungültig.");
  }
  await remove(
    ref(
      db,
      `institutions/${SCHOOL_ID}/students/${studentId}/practiceStats/${taskType}`,
    ),
  );
}

export function onStudentDashboard(cb) {
  const session = getCurrentSession();
  if (!session.claims?.studentId) return () => {};
  const { studentId, classId } = session.claims;
  const refresh = async () => {
    cb(await getStudentDashboard());
  };
  const unsubProgress = onValue(
    ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/progress`),
    refresh,
  );
  const unsubAssignmentProgress = onValue(
    ref(
      db,
      `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress`,
    ),
    refresh,
  );
  const unsubClassSettings = onValue(
    ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}`),
    refresh,
  );
  const unsubStudentSettings = onValue(
    ref(db, `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}`),
    refresh,
  );
  return () => {
    unsubProgress();
    unsubAssignmentProgress();
    unsubClassSettings();
    unsubStudentSettings();
  };
}

export function onStudentPracticeStats(cb) {
  const session = getCurrentSession();
  if (!session.claims?.studentId) return () => {};
  const { studentId } = session.claims;
  return onValue(
    ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/practiceStats`),
    (snap) => {
      cb(snap.val() || {});
    },
  );
}

export function onPresence(cb) {
  const session = getCurrentSession();
  if (session.claims?.role === "teacher") {
    const claimClassIds = session.claims.classIds || {};
    if (session.claims?.allClasses === true) {
      const presenceListeners = new Set();
      const unsubscribeClasses = onValue(
        ref(db, `institutions/${SCHOOL_ID}/classes`),
        (snap) => {
          presenceListeners.forEach((unsubscribe) => unsubscribe());
          presenceListeners.clear();
          for (const classId of Object.keys(snap.val() || {})) {
            const unsubscribe = onValue(
              ref(db, `institutions/${SCHOOL_ID}/presence/${classId}`),
              (presenceSnap) => cb(presenceSnap.val() || {}, classId),
            );
            presenceListeners.add(unsubscribe);
          }
        },
      );
      return () => {
        unsubscribeClasses();
        presenceListeners.forEach((unsubscribe) => unsubscribe());
      };
    }
    const classIds = Array.isArray(claimClassIds)
      ? claimClassIds
      : Object.keys(claimClassIds);
    const listeners = classIds.map((classId) =>
      onValue(
        ref(db, `institutions/${SCHOOL_ID}/presence/${classId}`),
        (snap) => {
          cb(snap.val() || {}, classId);
        },
      ),
    );
    return () => listeners.forEach((unsubscribe) => unsubscribe());
  }
  if (session.claims?.classId) {
    return onValue(
      ref(db, `institutions/${SCHOOL_ID}/presence/${session.claims.classId}`),
      (snap) => {
        cb(snap.val() || {}, session.claims.classId);
      },
    );
  }
  return () => {};
}

export async function getClassStudents() {
  const session = getCurrentSession();
  if (session.claims?.role !== "teacher")
    throw new Error("Lehrerrechte erforderlich.");
  await auth.currentUser?.getIdToken(true);
  const claimClassIds = session.claims.classIds || {};
  let classIds;
  if (session.claims?.allClasses === true) {
    const classesSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classes`));
    classIds = Object.keys(classesSnap.val() || {});
  } else {
    classIds = Array.isArray(claimClassIds)
      ? claimClassIds
      : Object.keys(claimClassIds);
  }
  const data = [];
  for (const classId of classIds) {
    const membersSnap = await get(
      ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/memberIds`),
    );
    for (const studentId of Object.keys(membersSnap.val() || {})) {
      const [
        profileSnap,
        progressSnap,
        assignmentProgressSnap,
        practiceStatsSnap,
        activitySnap,
      ] = await Promise.all([
        get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/profile`)),
        get(
          ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/progress`),
        ),
        get(
          ref(
            db,
            `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress`,
          ),
        ),
        get(
          ref(
            db,
            `institutions/${SCHOOL_ID}/students/${studentId}/practiceStats`,
          ),
        ),
        get(
          ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/activity`),
        ),
      ]);
      data.push({
        studentId,
        classId,
        profile: profileSnap.val(),
        progress: progressSnap.val() || {},
        assignmentProgress: assignmentProgressSnap.val() || {},
        practiceStats: practiceStatsSnap.val() || {},
        activity: activitySnap.val() || null,
      });
    }
  }
  return data;
}

export async function getClassLeaderboard(classId, dateKey) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }

  const read = async (path) =>
    (await get(ref(db, `institutions/${SCHOOL_ID}/${path}`))).val();
  return buildClassLeaderboard(read, classId, dateKey);
}

export function subscribeClassPresence(classId, cb) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const monitor = createPresenceMonitor((onlineByClass) =>
    cb(onlineByClass[classId] || {}),
  );
  const unsubscribeValue = onValue(
    ref(db, `institutions/${SCHOOL_ID}/presence/${classId}`),
    (snap) => {
      monitor.update({ [classId]: snap.val() });
    },
  );
  const intervalId = window.setInterval(monitor.refresh, 15000);
  return () => {
    window.clearInterval(intervalId);
    unsubscribeValue();
    monitor.stop();
  };
}

export async function getTeacherClasses() {
  const session = getCurrentSession();
  if (session.claims?.role !== "teacher")
    throw new Error("Lehrerrechte erforderlich.");
  await auth.currentUser?.getIdToken(true);
  const claimClassIds = session.claims.classIds || {};
  let classIds;
  if (session.claims?.allClasses === true) {
    const classesSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classes`));
    classIds = Object.keys(classesSnap.val() || {});
  } else {
    classIds = Array.isArray(claimClassIds)
      ? claimClassIds
      : Object.keys(claimClassIds);
  }
  const classes = [];
  for (const classId of classIds) {
    const snap = await get(
      ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/profile`),
    );
    classes.push({ classId, ...(snap.val() || {}) });
  }
  return classes;
}

export async function getClassTaskSettings(classId) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const snap = await get(
    ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}`),
  );
  return snap.val() || {};
}

export async function getStudentTaskSettings(studentId, classId) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const snap = await get(
    ref(db, `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}`),
  );
  return snap.val() || {};
}

export async function getStudentDashboardConfig(studentId, classId, taskType) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const classSnap = await get(
    ref(
      db,
      `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`,
    ),
  );
  const classSetting = classSnap.val() || {};
  const assignedStudentIds = classSetting.assignedStudentIds;
  const recipientCheck =
    assignedStudentIds == null ||
    (Array.isArray(assignedStudentIds)
      ? assignedStudentIds.includes(studentId)
      : !!assignedStudentIds[studentId]);
  return {
    enabled: recipientCheck && (classSetting.enabled ?? false),
    target: classSetting.target ?? 0,
    targetMode: assignmentTargetMode(classSetting),
    dueAt: classSetting.dueAt ?? null,
    assignedAt: classSetting.assignedAt ?? null,
    effectiveUntil: classSetting.effectiveUntil ?? classSetting.dueAt ?? null,
    assignmentId: classSetting.assignmentId ?? `legacy-${taskType}`,
    minimumGrade: classSetting.minimumGrade ?? null,
  };
}

export async function setClassTaskSetting(classId, taskType, setting) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const minimumGrade = await validateClassTaskType(classId, taskType);
  const now = Date.now();
  const dueAt = setting.dueAt ? Number(setting.dueAt) : null;
  const recipientIds = Array.isArray(setting.studentIds)
    ? [...new Set(setting.studentIds.map(String))]
    : null;
  const oldSettingSnap = await get(
    ref(
      db,
      `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`,
    ),
  );
  const oldSetting = oldSettingSnap.val() || {};
  if (setting.parts?.length || setting.groupId) {
    const grades = { [taskType]: minimumGrade };
    for (const part of setting.parts)
      grades[part.taskType] = await validateClassTaskType(
        classId,
        part.taskType,
      );
    const input = { ...setting, taskType, studentIds: recipientIds };
    const path = ref(
      db,
      `institutions/${SCHOOL_ID}/classTaskSettings/${classId}`,
    );
    await get(path);
    const result = await runTransaction(path, (current) => {
      // Firebase can start a transaction with an empty local cache.
      if (!current && input.groupId) return {};
      const settings = current ?? {};
      const changes = groupChanges(
        settings,
        input,
        grades,
        () => crypto.randomUUID(),
        now,
        window.MTGTaskTypes.quizVariantChoices,
      );
      return { ...settings, ...changes };
    });
    if (!result.committed || !result.snapshot.child(taskType).exists())
      throw new Error("Sammelauftrag konnte nicht gespeichert werden.");
    return;
  }
  if (oldSetting.groupId) throw new Error("Bitte Sammelauftrag neu laden.");
  const targetMode = assignmentTargetMode(
    setting.targetMode == null ? oldSetting : setting,
  );
  const modeChanged =
    oldSettingSnap.exists() && targetMode !== assignmentTargetMode(oldSetting);
  const choices = Object.keys(
    window.MTGTaskTypes?.quizVariantChoices?.[taskType] ?? {},
  );
  const selectedVariants = setting.variants;
  let variants = oldSetting.variants ?? null;
  if (selectedVariants != null && choices.length) {
    const selected = choices.filter((id) => selectedVariants.includes(id));
    if (!selected.length)
      throw new Error("Bitte mindestens einen Untertyp auswählen.");
    variants = selected.length < choices.length ? selected : null;
  }
  const variantsChanged =
    JSON.stringify([...(oldSetting.variants ?? [])].sort()) !==
    JSON.stringify([...(variants ?? [])].sort());
  const isActivation = !!setting.enabled && oldSetting.enabled === false;
  const isNewInactiveTask =
    !!setting.enabled === false && !oldSetting.assignmentId;
  const assignmentId =
    isActivation || isNewInactiveTask || modeChanged || variantsChanged
      ? crypto.randomUUID()
      : oldSetting.assignmentId || crypto.randomUUID();
  const assignedAt = setting.enabled
    ? isActivation || modeChanged || variantsChanged
      ? now
      : oldSetting.assignedAt || now
    : null;
  if (isActivation) {
    const membersSnap = await get(
      ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/memberIds`),
    );
    const memberIds = Object.keys(membersSnap.val() || {});
    const oldRecipientIds = Array.isArray(oldSetting.assignedStudentIds)
      ? oldSetting.assignedStudentIds.map(String)
      : memberIds;
    const recipientIds = Array.isArray(setting.studentIds)
      ? setting.studentIds.map(String)
      : memberIds;
    await Promise.all(
      [...new Set([...oldRecipientIds, ...recipientIds])].map((studentId) =>
        Promise.all([
          ...(oldSetting.assignmentId
            ? [
                remove(
                  ref(
                    db,
                    `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress/${oldSetting.assignmentId}/${taskType}`,
                  ),
                ),
              ]
            : []),
          remove(
            ref(
              db,
              `institutions/${SCHOOL_ID}/students/${studentId}/progress/${taskType}`,
            ),
          ),
        ]),
      ),
    );
  }
  await set(
    ref(
      db,
      `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`,
    ),
    {
      enabled: !!setting.enabled,
      helpDisabled: !!setting.helpDisabled,
      target: Math.max(0, Number(setting.target) || 0),
      targetMode,
      dueAt,
      assignedAt,
      effectiveUntil: dueAt,
      assignmentId,
      minimumGrade,
      assignedStudentIds: recipientIds,
      variants,
    },
  );
  const savedSnap = await get(
    ref(
      db,
      `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`,
    ),
  );
  const saved = savedSnap.val();
  if (
    !saved?.assignmentId ||
    saved.target !== Math.max(0, Number(setting.target) || 0) ||
    saved.targetMode !== targetMode ||
    saved.enabled !== !!setting.enabled ||
    saved.minimumGrade !== minimumGrade ||
    JSON.stringify(saved.variants ?? null) !== JSON.stringify(variants)
  ) {
    throw new Error("Der Klassenauftrag wurde nicht vollständig gespeichert.");
  }
}

export async function clearClassTaskSetting(classId, taskType) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const schoolPath = `institutions/${SCHOOL_ID}`;
  const settingPath = `classTaskSettings/${classId}/${taskType}`;
  const [settingSnap, membersSnap] = await Promise.all([
    get(ref(db, `${schoolPath}/${settingPath}`)),
    get(ref(db, `${schoolPath}/classes/${classId}/memberIds`)),
  ]);
  const setting = settingSnap.val();
  if (!setting) return;

  const memberIds = Object.keys(membersSnap.val() || {});
  const assignedStudentIds = setting.assignedStudentIds;
  const recipients = Array.isArray(assignedStudentIds)
    ? new Set(assignedStudentIds.map(String))
    : new Set(
        Object.keys(assignedStudentIds || {}).filter(
          (studentId) => assignedStudentIds[studentId],
        ),
      );
  const assignmentId = setting.assignmentId ?? `legacy-${taskType}`;
  const removals = { [settingPath]: null };
  if (setting.groupId) {
    const settings = await getClassTaskSettings(classId);
    for (const [type, part] of Object.entries(settings)) {
      if (part.groupId !== setting.groupId) continue;
      removals[`classTaskSettings/${classId}/${type}`] = null;
      for (const id of memberIds) {
        removals[
          `students/${id}/assignmentProgress/${part.assignmentId}/${type}`
        ] = null;
        removals[`students/${id}/progress/${type}`] = null;
        removals[`studentTaskSettings/${id}/${type}`] = null;
      }
    }
  }
  for (const studentId of memberIds) {
    if (assignedStudentIds != null && !recipients.has(studentId)) continue;
    removals[`studentTaskSettings/${studentId}/${taskType}`] = null;
    removals[`students/${studentId}/progress/${taskType}`] = null;
    removals[
      `students/${studentId}/assignmentProgress/${assignmentId}/${taskType}`
    ] = null;
  }
  await update(ref(db, schoolPath), removals);
}

export async function setStudentTaskSetting(
  studentId,
  classId,
  taskType,
  setting,
) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const minimumGrade = await validateClassTaskType(classId, taskType);
  const classSnap = await get(
    ref(
      db,
      `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`,
    ),
  );
  const classSetting = classSnap.val() || {};
  const dueAt = setting.dueAt ? Number(setting.dueAt) : null;
  const now = Date.now();
  await set(
    ref(
      db,
      `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}/${taskType}`,
    ),
    {
      enabled: !!setting.enabled,
      target:
        setting.target === null
          ? null
          : Math.max(0, Number(setting.target) || 0),
      dueAt,
      assignedAt: classSetting.assignedAt || now,
      effectiveUntil: dueAt,
      assignmentId: classSetting.assignmentId || `legacy-${taskType}`,
      minimumGrade,
    },
  );
}

export async function clearStudentTaskSetting(studentId, classId, taskType) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const [classSnap] = await Promise.all([
    get(
      ref(
        db,
        `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`,
      ),
    ),
  ]);
  const classSetting = classSnap.val() || {};
  if (classSetting.assignmentId) {
    await Promise.all([
      remove(
        ref(
          db,
          `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress/${classSetting.assignmentId}/${taskType}`,
        ),
      ),
      remove(
        ref(
          db,
          `institutions/${SCHOOL_ID}/students/${studentId}/progress/${taskType}`,
        ),
      ),
    ]);
  }
  await remove(
    ref(
      db,
      `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}/${taskType}`,
    ),
  );
}

export async function updateStudentProfile(studentId, classId, profile) {
  const session = getCurrentSession();
  if (
    !claimsMatch(session.claims, SCHOOL_ID, classId) ||
    session.claims.role !== "teacher"
  ) {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const profileRef = ref(
    db,
    `institutions/${SCHOOL_ID}/students/${studentId}/profile`,
  );
  const currentSnap = await get(profileRef);
  const current = currentSnap.val();
  if (!current) throw new Error("Schülerprofil nicht gefunden.");
  if (!claimsMatch(session.claims, SCHOOL_ID, current.classId)) {
    throw new Error("Der Schüler ist keiner freigegebenen Klasse zugeordnet.");
  }
  const displayName = String(profile.displayName || "").trim();
  if (!displayName) throw new Error("Bitte einen Namen eingeben.");
  if (!claimsMatch(session.claims, SCHOOL_ID, profile.classId)) {
    throw new Error("Die Zielklasse ist nicht freigegeben.");
  }

  await set(profileRef, {
    displayName,
    classId: profile.classId,
    grade: Number(profile.grade) || Number(current.grade) || 0,
    active: profile.active !== false,
  });
  if (current.classId !== profile.classId) {
    await remove(
      ref(
        db,
        `institutions/${SCHOOL_ID}/classes/${current.classId}/memberIds/${studentId}`,
      ),
    );
  }
  await set(
    ref(
      db,
      `institutions/${SCHOOL_ID}/classes/${profile.classId}/memberIds/${studentId}`,
    ),
    true,
  );
}

if (typeof window !== "undefined") {
  function liveClass(classId) {
    const path = (child) =>
      ref(
        db,
        `institutions/${SCHOOL_ID}/liveQuizzes/${classId}${child ? "/" + child : ""}`,
      );
    return {
      connected: (cb) =>
        onValue(ref(db, ".info/connected"), (snap) => cb(snap.val())),
      listen: (child, cb, fail) =>
        onValue(path(child), (snap) => cb(snap.val()), fail),
      write: (child, value) => set(path(child), value),
      read: async (child) => (await get(path(child))).val(),
      async change(transform) {
        const result = await runTransaction(path(""), transform, {
          applyLocally: false,
        });
        return result.committed;
      },
    };
  }
  window.MTGPresence = {
    liveClass,
    assignmentTargetMode,
    assignmentGoalProgress,
    assignmentGoalPercent,
    authReady,
    onAuthChanged,
    loginWithCode,
    loginTeacher,
    logout,
    getCurrentSession,
    recordActivity,
    recordResult,
    getStudentDashboard,
    getStudentPracticeStats,
    clearStudentPracticeStats,
    onStudentDashboard,
    onStudentPracticeStats,
    onPresence,
    getClassStudents,
    getTeacherClasses,
    assignmentGroups,
    setClassTaskSetting,
    clearClassTaskSetting,
    getClassLeaderboard,
    setStudentTaskSetting,
    clearStudentTaskSetting,
    getStudentDashboardConfig,
    getClassTaskSettings,
    getStudentTaskSettings,
    subscribeClassPresence,
    joinPresence,
    leavePresence,
    updateStudentProfile,
  };
  window.dispatchEvent(new CustomEvent("mtg-presence-ready"));
}
