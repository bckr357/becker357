import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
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
  remove
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyARjp98sKfSge6H3iPSrxSORIIbAjU6ZB0",
  authDomain: "becker357-de.firebaseapp.com",
  databaseURL: "https://becker357-de-default-rtdb.europe-west1.firebasedatabase.app/",
  projectId: "becker357-de",
  messagingSenderId: "334496432611",
  storageBucket: "becker357-de.firebasestorage.app",
  appId: "1:334496432611:web:88e276677fe38df80e20d6",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const LOGIN_MODE_KEY = "mtg_login_mode";
const persistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).catch((error) => {
  console.error("Firebase-Persistenz konnte nicht aktiviert werden", error);
});

const SCHOOL_ID = "default-schule";

function isGrundschuleClassId(classId) {
  return String(classId || "").toUpperCase().includes("GS");
}

function validateClassTaskType(classId, taskType) {
  const definition = window.MTGTaskTypes?.definitions?.[taskType];
  if (!definition) return;
  const isGrundschuleTask = definition.from === "grundschule";
  if (isGrundschuleTask === isGrundschuleClassId(classId)) return;
  throw new Error(isGrundschuleTask
    ? "Grundschulaufgaben dürfen nur Klassen mit GS in der Klassen-ID erteilt werden."
    : "Für eine GS-Klasse können nur Grundschulaufgaben erteilt werden.");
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
  return String(code || "").trim().toLowerCase();
}

function codeEmail(code) {
  return `s-${normalizeCode(code).replace(/[^a-z0-9-]/g, "-")}@${CODE_DOMAIN}`;
}

function claimsMatch(claims, schoolId, classId = null) {
  if (!claims || claims.schoolId !== schoolId) return false;
  if (classId) {
    if (claims.role === "teacher") {
      if (claims.allClasses === true) return true;
      if (Array.isArray(claims.classIds)) return claims.classIds.includes(classId);
      return !!claims.classIds?.[classId];
    }
    return claims.role === "student" && claims.classId === classId;
  }
  return true;
}

export const authReady = new Promise((resolve) => {
  persistenceReady.then(() => onAuthStateChanged(auth, async (user) => {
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
        const snap = await get(ref(db, `institutions/${SCHOOL_ID}/students/${currentClaims.studentId}/profile`));
        currentProfile = snap.val();
        if (currentProfile?.active) {
          await joinPresence();
        }
      }
      const session = { user, claims: currentClaims, profile: currentProfile };
      authListeners.forEach((callback) => callback(session));
      resolve(session);
    } catch (error) {
      console.error("Anmeldungsprofil konnte nicht geladen werden", error);
      authListeners.forEach((callback) => callback(null));
      resolve(null);
    }
  }));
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
    credential = await signInWithEmailAndPassword(auth, codeEmail(normalized), normalized);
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
  const snap = await get(ref(db, `institutions/${SCHOOL_ID}/students/${claims.studentId}/profile`));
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
  const session = getCurrentSession();
  if (presenceHeartbeatId) {
    window.clearInterval(presenceHeartbeatId);
    presenceHeartbeatId = null;
  }

  let signOutError = null;
  try {
    await setPersistence(auth, browserLocalPersistence);
    await signOut(auth);
  } catch (error) {
    signOutError = error;
  } finally {
    currentProfile = null;
    currentClaims = null;
    localStorage.removeItem("mtg_login_mode");
  }

  if (session.claims?.studentId) {
    const { studentId, classId } = session.claims;
    remove(ref(db, `institutions/${SCHOOL_ID}/presence/${classId}/${studentId}/${presenceDeviceId}`))
      .catch((error) => console.warn("Anwesenheitsstatus konnte beim Abmelden nicht entfernt werden", error));
  }

  if (signOutError) throw signOutError;
}

export function getCurrentSession() {
  return { claims: currentClaims, profile: currentProfile };
}

export async function joinPresence(taskType = null, taskId = null) {
  const session = getCurrentSession();
  if (!session.claims?.studentId) return null;
  const { studentId, classId } = session.claims;
  const presenceRef = ref(db, `institutions/${SCHOOL_ID}/presence/${classId}/${studentId}/${presenceDeviceId}`);
  let effectiveTaskType = taskType;
  let effectiveTaskId = taskId;
  let taskStartedAt = latestPresenceTaskStartedAt;

  if (!effectiveTaskType) {
    const activitySnap = await get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/activity`));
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
    taskStartedAt
  });
  onDisconnect(presenceRef).remove();
  startPresenceHeartbeat(effectiveTaskType, effectiveTaskId, taskStartedAt);
  return presenceDeviceId;
}

function startPresenceHeartbeat(taskType = null, taskId = null, taskStartedAt = null) {
  if (presenceHeartbeatId) window.clearInterval(presenceHeartbeatId);
  presenceHeartbeatId = window.setInterval(async () => {
    const session = getCurrentSession();
    if (!session.claims?.studentId) return;
    const { studentId, classId } = session.claims;
    await set(ref(db, `institutions/${SCHOOL_ID}/presence/${classId}/${studentId}/${presenceDeviceId}`), {
      name: session.profile?.displayName || "Schüler",
      lastSeen: Date.now(),
      currentTaskType: latestPresenceTaskType ?? taskType,
      currentTaskId: latestPresenceTaskId ?? taskId,
      taskStartedAt: latestPresenceTaskStartedAt ?? taskStartedAt
    });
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
  await remove(ref(db, `institutions/${SCHOOL_ID}/presence/${classId}/${studentId}/${presenceDeviceId}`));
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
  await set(ref(db, `institutions/${SCHOOL_ID}/students/${session.claims.studentId}/activity`), {
    lastActivity: now,
    currentTaskType: taskType || null,
    currentTaskId: taskId || null
  });
}

export async function recordResult(taskType, correct, taskId, eventId = null, mode = "free", workedGrade = null) {
  const session = getCurrentSession();
  if (!session.claims?.studentId) throw new Error("Nicht als Schüler angemeldet.");
  const { studentId, classId } = session.claims;
  const now = Date.now();
  const id = eventId || `r_${now}_${crypto.randomUUID()}`;
  let completedAssignment = null;
  const settingsRef = ref(db, `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}/${taskType}`);
  const classSettingsRef = ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`);
  const [studentSnap, classSnap] = await Promise.all([get(settingsRef), get(classSettingsRef)]);
  const studentSettings = studentSnap.val() || {};
  const classSettings = classSnap.val() || {};
  const assignedStudentIds = classSettings.assignedStudentIds;
  const recipientCheck = assignedStudentIds == null
    || (Array.isArray(assignedStudentIds)
      ? assignedStudentIds.includes(studentId)
      : !!assignedStudentIds[studentId]);
  const effective = {
    enabled: recipientCheck && (classSettings.enabled ?? false),
    target: classSettings.target ?? 0,
    dueAt: classSettings.dueAt ?? null,
    assignedAt: classSettings.assignedAt ?? null,
    effectiveUntil: classSettings.effectiveUntil ?? classSettings.dueAt ?? null,
    assignmentId: classSettings.assignmentId ?? `legacy-${taskType}`,
    minimumGrade: classSettings.minimumGrade ?? null
  };

  const minimumGrade = effective.minimumGrade;
  const numericWorkedGrade = workedGrade === "GS" ? 0 : Number(workedGrade);
  const numericMinimumGrade = minimumGrade === "GS" ? 0 : Number(minimumGrade);
  const gradeMatchesAssignment = !Number.isFinite(numericMinimumGrade)
    || (!Number.isFinite(numericWorkedGrade) ? true : numericWorkedGrade >= numericMinimumGrade);
  const assignedAt = effective.assignedAt || now;
  const effectiveUntil = effective.effectiveUntil || effective.dueAt || null;
  const insideAssignmentWindow = effective.enabled
    && gradeMatchesAssignment
    && now >= assignedAt
    && (!effectiveUntil || now <= effectiveUntil);

  const eventRef = ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/results/${id}`);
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
      countedForAssignment: insideAssignmentWindow
    };
  });
  if (!eventResult.committed) return null;

  const practiceRef = ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/practiceStats/${taskType}`);
  await runTransaction(practiceRef, (current) => {
    const value = current || {
      attempted: 0,
      correct: 0,
      wrong: 0,
      lastSeen: now
    };
    value.attempted = (value.attempted || 0) + 1;
    value.lastSeen = now;
    if (correct) {
      value.correct = (value.correct || 0) + 1;
    } else {
      value.wrong = (value.wrong || 0) + 1;
    }
    value.successPercent = value.attempted > 0
      ? Math.round((value.correct / value.attempted) * 100)
      : 0;
    return value;
  });

  const insideWindow = insideAssignmentWindow;

  if (insideWindow) {
    const progressRef = ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress/${effective.assignmentId}/${taskType}`);
    await runTransaction(progressRef, (current) => {
      const value = current || {
        attempted: 0,
        correct: 0,
        wrong: 0,
        lastSeen: now,
        completedAt: null
      };
      const wasCompleted = !!value.completedAt;
      value.attempted = (value.attempted || 0) + 1;
      value.lastSeen = now;
      if (correct) {
        value.correct = (value.correct || 0) + 1;
        if (effective.target > 0 && value.correct >= effective.target && !value.completedAt) {
          value.completedAt = now;
        }
      } else {
        value.wrong = (value.wrong || 0) + 1;
      }
      if (effective.target <= 0 || value.correct < effective.target) {
        value.completedAt = null;
      }
      if (!wasCompleted && effective.target > 0 && value.correct === effective.target) {
        completedAssignment = {
          taskType,
          target: effective.target,
          correct: value.correct
        };
      }
      return value;
    });

    const legacyProgressRef = ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/progress/${taskType}`);
    await runTransaction(legacyProgressRef, (current) => {
      const value = current || {
        attempted: 0,
        correct: 0,
        wrong: 0,
        streak: 0,
        bestStreak: 0,
        lastSeen: now,
        completedAt: null
      };
      value.attempted = (value.attempted || 0) + 1;
      value.lastSeen = now;
      if (correct) {
        value.correct = (value.correct || 0) + 1;
        value.streak = (value.streak || 0) + 1;
        value.bestStreak = Math.max(value.bestStreak || 0, value.streak);
        if (effective.target > 0 && value.correct >= effective.target && !value.completedAt) {
          value.completedAt = now;
        }
      } else {
        value.wrong = (value.wrong || 0) + 1;
        value.streak = 0;
      }
      if (effective.target <= 0 || value.correct < effective.target) {
        value.completedAt = null;
      }
      return value;
    });
    }

  await recordActivity(taskType, taskId);
  return {
    id,
    completedAssignment
  };
}

export async function getStudentDashboard() {
  const session = getCurrentSession();
  if (!session.claims?.studentId) throw new Error("Nicht als Schüler angemeldet.");
  const { studentId, classId } = session.claims;
  const base = `institutions/${SCHOOL_ID}`;
  const [classSnap, studentOverridesSnap, assignmentProgressSnap] = await Promise.all([
    get(ref(db, `${base}/classTaskSettings/${classId}`)),
    get(ref(db, `${base}/studentTaskSettings/${studentId}`)),
    get(ref(db, `${base}/students/${studentId}/assignmentProgress`))
  ]);
  const classSettings = classSnap.val() || {};
  const overrides = studentOverridesSnap.val() || {};
  const assignmentProgress = assignmentProgressSnap.val() || {};

  return Object.entries(classSettings).map(([taskType, classSetting]) => {
    const override = overrides[taskType] || {};
    const assignedStudentIds = classSetting.assignedStudentIds;
    const recipientCheck = assignedStudentIds == null
      || (Array.isArray(assignedStudentIds)
        ? assignedStudentIds.includes(studentId)
        : !!assignedStudentIds[studentId]);
    if (!recipientCheck) return null;
    const setting = {
      enabled: classSetting.enabled ?? false,
      target: classSetting.target ?? 0,
      dueAt: classSetting.dueAt ?? null,
      assignedAt: classSetting.assignedAt ?? null,
      effectiveUntil: classSetting.effectiveUntil ?? classSetting.dueAt ?? null,
      assignmentId: classSetting.assignmentId ?? `legacy-${taskType}`
    };
    if (!setting.enabled) return null;
    const values = assignmentProgress[setting.assignmentId]?.[taskType] || {};
    const correct = values.correct || 0;
    const target = setting.target || 0;
    const percent = target > 0 ? Math.min(100, Math.round(correct / target * 100)) : 0;
    const completedAt = values.completedAt || null;
    const now = Date.now();
    const overDue = !!setting.dueAt && now > setting.dueAt;
    let status = "active";
    if (percent >= 100) {
      status = setting.dueAt && completedAt && completedAt > setting.dueAt ? "late" : "complete";
    } else if (overDue) {
      status = "late";
    }
    return {
      taskType,
      target,
      correct,
      attempted: values.attempted || 0,
      wrong: values.wrong || 0,
      percent,
      dueAt: setting.dueAt,
      assignedAt: setting.assignedAt,
      completedAt,
      status
    };
  }).filter(Boolean);
}

export async function getStudentPracticeStats() {
  const session = getCurrentSession();
  if (!session.claims?.studentId) throw new Error("Nicht als Schüler angemeldet.");
  const snap = await get(ref(db, `institutions/${SCHOOL_ID}/students/${session.claims.studentId}/practiceStats`));
  return snap.val() || {};
}

export function onStudentDashboard(cb) {
  const session = getCurrentSession();
  if (!session.claims?.studentId) return () => {};
  const { studentId, classId } = session.claims;
  const refresh = async () => {
    cb(await getStudentDashboard());
  };
  const unsubProgress = onValue(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/progress`), refresh);
  const unsubAssignmentProgress = onValue(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress`), refresh);
  const unsubClassSettings = onValue(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}`), refresh);
  const unsubStudentSettings = onValue(ref(db, `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}`), refresh);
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
  return onValue(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/practiceStats`), snap => {
    cb(snap.val() || {});
  });
}

export function onPresence(cb) {
  const session = getCurrentSession();
  if (session.claims?.role === "teacher") {
    const claimClassIds = session.claims.classIds || {};
    if (session.claims?.allClasses === true) {
      const presenceListeners = new Set();
      const unsubscribeClasses = onValue(ref(db, `institutions/${SCHOOL_ID}/classes`), (snap) => {
        presenceListeners.forEach((unsubscribe) => unsubscribe());
        presenceListeners.clear();
        for (const classId of Object.keys(snap.val() || {})) {
          const unsubscribe = onValue(
            ref(db, `institutions/${SCHOOL_ID}/presence/${classId}`),
            (presenceSnap) => cb(presenceSnap.val() || {}, classId)
          );
          presenceListeners.add(unsubscribe);
        }
      });
      return () => {
        unsubscribeClasses();
        presenceListeners.forEach((unsubscribe) => unsubscribe());
      };
    }
    const classIds = Array.isArray(claimClassIds) ? claimClassIds : Object.keys(claimClassIds);
    const listeners = classIds.map((classId) =>
      onValue(ref(db, `institutions/${SCHOOL_ID}/presence/${classId}`), (snap) => {
        cb(snap.val() || {}, classId);
      })
    );
    return () => listeners.forEach((unsubscribe) => unsubscribe());
  }
  if (session.claims?.classId) {
    return onValue(ref(db, `institutions/${SCHOOL_ID}/presence/${session.claims.classId}`), (snap) => {
      cb(snap.val() || {}, session.claims.classId);
    });
  }
  return () => {};
}

export async function getClassStudents() {
  const session = getCurrentSession();
  if (session.claims?.role !== "teacher") throw new Error("Lehrerrechte erforderlich.");
  await auth.currentUser?.getIdToken(true);
  const claimClassIds = session.claims.classIds || {};
  let classIds;
  if (session.claims?.allClasses === true) {
    const classesSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classes`));
    classIds = Object.keys(classesSnap.val() || {});
  } else {
    classIds = Array.isArray(claimClassIds) ? claimClassIds : Object.keys(claimClassIds);
  }
  const data = [];
  for (const classId of classIds) {
    const membersSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/memberIds`));
    for (const studentId of Object.keys(membersSnap.val() || {})) {
      const [profileSnap, progressSnap, assignmentProgressSnap, practiceStatsSnap, activitySnap] = await Promise.all([
        get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/profile`)),
        get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/progress`)),
        get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress`)),
        get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/practiceStats`)),
        get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/activity`))
      ]);
      data.push({
        studentId,
        classId,
        profile: profileSnap.val(),
        progress: progressSnap.val() || {},
        assignmentProgress: assignmentProgressSnap.val() || {},
        practiceStats: practiceStatsSnap.val() || {},
        activity: activitySnap.val() || null
      });
    }
  }
  return data;
}

export async function getClassLeaderboard(classId, dateKey) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }

  const dateMatch = /^\d{4}-\d{2}-\d{2}$/.exec(String(dateKey || ""));
  if (!dateMatch) throw new Error("Bitte ein gültiges Datum auswählen.");

  const [year, month, day] = dateKey.split("-").map(Number);
  const dayStart = new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
  const dayEnd = new Date(year, month - 1, day, 23, 59, 59, 999).getTime();

  const [membersSnap, settingsSnap] = await Promise.all([
    get(ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/memberIds`)),
    get(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}`))
  ]);
  const memberIds = Object.keys(membersSnap.val() || {});
  const settings = settingsSnap.val() || {};

  const activeSettings = Object.entries(settings).filter(([, setting]) => {
    if (!setting.enabled) return false;
    const assignedAt = setting.assignedAt || 0;
    const effectiveUntil = setting.effectiveUntil || setting.dueAt || null;
    return assignedAt <= dayEnd && (!effectiveUntil || effectiveUntil >= dayStart);
  });

  const leaderboard = [];
  for (const studentId of memberIds) {
    const [profileSnap, resultsSnap] = await Promise.all([
      get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/profile`)),
      get(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/results`))
    ]);
    const profile = profileSnap.val();
    if (!profile?.active) continue;
    if (profile.classId && profile.classId !== classId) continue;

    const recipientSettings = activeSettings.filter(([, setting]) => {
      const recipientIds = setting.assignedStudentIds;
      if (recipientIds == null) return true;
      return Array.isArray(recipientIds)
        ? recipientIds.includes(studentId)
        : !!recipientIds[studentId];
    });
    if (!recipientSettings.length) continue;

    const settingByAssignment = new Map(
      recipientSettings.map(([taskType, setting]) => [
        setting.assignmentId || `legacy-${taskType}`,
        { taskType, setting }
      ])
    );
    const settingByLegacyTask = new Map(
      recipientSettings.map(([taskType, setting]) => [
        taskType,
        { assignmentId: setting.assignmentId || `legacy-${taskType}`, taskType, setting }
      ])
    );
    const events = Object.values(resultsSnap.val() || {})
      .filter(event => {
        if (!event || event.timestamp < dayStart || event.timestamp > dayEnd) return false;

        if (event.countedForAssignment === false) return false;

        if (settingByAssignment.has(event.assignmentId)) return true;

        const legacySetting = event.assignmentId
          ? null
          : settingByLegacyTask.get(event.taskType);
        return !!legacySetting
          && event.countedForAssignment !== false;
      })
      .sort((left, right) => (left.timestamp || 0) - (right.timestamp || 0));

    if (!events.length) continue;

    const assignmentStats = new Map();
    for (const event of events) {
      const key = event.assignmentId;
      if (!assignmentStats.has(key)) {
        assignmentStats.set(key, { attempted: 0, correct: 0, wrong: 0 });
      }
      const values = assignmentStats.get(key);
      values.attempted++;
      if (event.correct) values.correct++;
      else values.wrong++;
    }

    let assignmentPoints = 0;
    let totalAttempted = 0;
    let totalCorrect = 0;
    for (const [assignmentId, values] of assignmentStats) {
      const assignment = settingByAssignment.get(assignmentId);
      if (!assignment) continue;
      const target = Math.max(1, Number(assignment.setting.target) || 1);
      const completion = Math.min(1, values.correct / target);
      const accuracy = values.attempted > 0 ? values.correct / values.attempted : 0;

      let longestAssignmentStreak = 0;
      let currentAssignmentStreak = 0;
      for (const event of events) {
        if (event.assignmentId !== assignmentId) continue;
        if (event.correct) {
          currentAssignmentStreak++;
          longestAssignmentStreak = Math.max(longestAssignmentStreak, currentAssignmentStreak);
        } else {
          currentAssignmentStreak = 0;
        }
      }
      const streakBonus = Math.min(10, longestAssignmentStreak);

      assignmentPoints += Math.round(completion * 50 + accuracy * 40 + streakBonus);
      totalAttempted += values.attempted;
      totalCorrect += values.correct;
    }
    let longestStreak = 0;
    for (const [assignmentId] of assignmentStats) {
      let currentAssignmentStreak = 0;
      let longestAssignmentStreak = 0;
      for (const event of events) {
        if (event.assignmentId !== assignmentId) continue;
        if (event.correct) {
          currentAssignmentStreak++;
          longestAssignmentStreak = Math.max(longestAssignmentStreak, currentAssignmentStreak);
        } else {
          currentAssignmentStreak = 0;
        }
      }
      longestStreak = Math.max(longestStreak, longestAssignmentStreak);
    }
    const score = assignmentPoints;
    const accuracyPercent = totalAttempted
      ? Math.round(totalCorrect / totalAttempted * 100)
      : 0;

    leaderboard.push({
      studentId,
      name: profile.displayName || studentId,
      score,
      correct: totalCorrect,
      attempted: totalAttempted,
      accuracyPercent,
      longestStreak
    });
  }

  return leaderboard
    .sort((left, right) =>
      right.score - left.score
      || right.accuracyPercent - left.accuracyPercent
      || right.longestStreak - left.longestStreak
      || left.name.localeCompare(right.name, "de")
    );
}

export function subscribeClassPresence(classId, cb) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  let raw = {};
  const evaluate = () => {
    const now = Date.now();
    const result = {};
    for (const [studentId, devices] of Object.entries(raw)) {
      let activeDevice = null;
      let latestSeen = 0;
      let currentTaskType = null;
      let latestTaskStartedAt = 0;
      for (const device of Object.values(devices || {})) {
        if (!device?.lastSeen) continue;
        if (now - device.lastSeen > 90000) continue;
        if (device.lastSeen > latestSeen) {
          latestSeen = device.lastSeen;
          activeDevice = device;
        }
        const taskStartedAt = device.taskStartedAt || 0;
        if (taskStartedAt > latestTaskStartedAt) {
          latestTaskStartedAt = taskStartedAt;
          currentTaskType = device.currentTaskType || null;
        } else if (!latestTaskStartedAt && device.currentTaskType) {
          currentTaskType = device.currentTaskType;
        }
      }
      if (activeDevice) {
        result[studentId] = {
          online: true,
          lastSeen: latestSeen,
          currentTaskType
        };
      }
    }
    cb(result);
  };
  const unsubscribeValue = onValue(ref(db, `institutions/${SCHOOL_ID}/presence/${classId}`), (snap) => {
    raw = snap.val() || {};
    evaluate();
  });
  const intervalId = window.setInterval(evaluate, 15000);
  return () => {
    window.clearInterval(intervalId);
    unsubscribeValue();
  };
}

export async function getTeacherClasses() {
  const session = getCurrentSession();
  if (session.claims?.role !== "teacher") throw new Error("Lehrerrechte erforderlich.");
  await auth.currentUser?.getIdToken(true);
  const claimClassIds = session.claims.classIds || {};
  let classIds;
  if (session.claims?.allClasses === true) {
    const classesSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classes`));
    classIds = Object.keys(classesSnap.val() || {});
  } else {
    classIds = Array.isArray(claimClassIds) ? claimClassIds : Object.keys(claimClassIds);
  }
  const classes = [];
  for (const classId of classIds) {
    const snap = await get(ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/profile`));
    classes.push({ classId, ...(snap.val() || {}) });
  }
  return classes;
}

export async function getClassTaskSettings(classId) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const snap = await get(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}`));
  return snap.val() || {};
}

export async function getStudentTaskSettings(studentId, classId) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const snap = await get(ref(db, `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}`));
  return snap.val() || {};
}

export async function getStudentDashboardConfig(studentId, classId, taskType) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const classSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`));
  const classSetting = classSnap.val() || {};
  const assignedStudentIds = classSetting.assignedStudentIds;
  const recipientCheck = assignedStudentIds == null
    || (Array.isArray(assignedStudentIds)
      ? assignedStudentIds.includes(studentId)
      : !!assignedStudentIds[studentId]);
  return {
    enabled: recipientCheck && (classSetting.enabled ?? false),
    target: classSetting.target ?? 0,
    dueAt: classSetting.dueAt ?? null,
    assignedAt: classSetting.assignedAt ?? null,
    effectiveUntil: classSetting.effectiveUntil ?? classSetting.dueAt ?? null,
    assignmentId: classSetting.assignmentId ?? `legacy-${taskType}`,
    minimumGrade: classSetting.minimumGrade ?? null
  };
}

export async function setClassTaskSetting(classId, taskType, setting) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  validateClassTaskType(classId, taskType);
  const now = Date.now();
  const dueAt = setting.dueAt ? Number(setting.dueAt) : null;
  const classProfileSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/profile`));
  const minimumGrade = Number(classProfileSnap.val()?.grade) || null;
  const recipientIds = Array.isArray(setting.studentIds)
    ? [...new Set(setting.studentIds.map(String))]
    : null;
  const oldSettingSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`));
  const oldSetting = oldSettingSnap.val() || {};
  const isActivation = !!setting.enabled && oldSetting.enabled === false;
  const isNewInactiveTask = !!setting.enabled === false
    && !oldSetting.assignmentId;
  const assignmentId = isActivation || isNewInactiveTask
    ? crypto.randomUUID()
    : (oldSetting.assignmentId || crypto.randomUUID());
  const assignedAt = setting.enabled
    ? (isActivation ? now : (oldSetting.assignedAt || now))
    : null;
  if (isActivation) {
    const membersSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classes/${classId}/memberIds`));
    const memberIds = Object.keys(membersSnap.val() || {});
    const oldRecipientIds = Array.isArray(oldSetting.assignedStudentIds)
      ? oldSetting.assignedStudentIds.map(String)
      : memberIds;
    const recipientIds = Array.isArray(setting.studentIds)
      ? setting.studentIds.map(String)
      : memberIds;
    await Promise.all([...new Set([...oldRecipientIds, ...recipientIds])].map(studentId => Promise.all([
      ...(oldSetting.assignmentId ? [remove(ref(db,
        `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress/${oldSetting.assignmentId}/${taskType}`
      ))] : []),
      remove(ref(db,
        `institutions/${SCHOOL_ID}/students/${studentId}/progress/${taskType}`
      ))
    ])));
  }
  await set(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`), {
    enabled: !!setting.enabled,
    target: Math.max(0, Number(setting.target) || 0),
    dueAt,
    assignedAt,
    effectiveUntil: dueAt,
    assignmentId,
    minimumGrade,
    assignedStudentIds: recipientIds
  });
  const savedSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`));
  const saved = savedSnap.val();
  if (!saved?.assignmentId || saved.target !== Math.max(0, Number(setting.target) || 0) || saved.enabled !== !!setting.enabled || saved.minimumGrade !== minimumGrade) {
    throw new Error("Der Klassenauftrag wurde nicht vollständig gespeichert.");
  }
}

export async function clearClassTaskSetting(classId, taskType) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const schoolPath = `institutions/${SCHOOL_ID}`;
  const settingPath = `classTaskSettings/${classId}/${taskType}`;
  const [settingSnap, membersSnap] = await Promise.all([
    get(ref(db, `${schoolPath}/${settingPath}`)),
    get(ref(db, `${schoolPath}/classes/${classId}/memberIds`))
  ]);
  const setting = settingSnap.val();
  if (!setting) return;

  const memberIds = Object.keys(membersSnap.val() || {});
  const assignedStudentIds = setting.assignedStudentIds;
  const recipients = Array.isArray(assignedStudentIds)
    ? new Set(assignedStudentIds.map(String))
    : new Set(Object.keys(assignedStudentIds || {}).filter(studentId => assignedStudentIds[studentId]));
  const assignmentId = setting.assignmentId ?? `legacy-${taskType}`;
  const removals = { [settingPath]: null };
  for (const studentId of memberIds) {
    if (assignedStudentIds != null && !recipients.has(studentId)) continue;
    removals[`studentTaskSettings/${studentId}/${taskType}`] = null;
    removals[`students/${studentId}/progress/${taskType}`] = null;
    removals[`students/${studentId}/assignmentProgress/${assignmentId}/${taskType}`] = null;
  }
  await update(ref(db, schoolPath), removals);
}

export async function setStudentTaskSetting(studentId, classId, taskType, setting) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  validateClassTaskType(classId, taskType);
  const classSnap = await get(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`));
  const classSetting = classSnap.val() || {};
  const dueAt = setting.dueAt ? Number(setting.dueAt) : null;
  const now = Date.now();
  await set(ref(db, `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}/${taskType}`), {
    enabled: !!setting.enabled,
    target: setting.target === null ? null : Math.max(0, Number(setting.target) || 0),
    dueAt,
    assignedAt: classSetting.assignedAt || now,
    effectiveUntil: dueAt,
    assignmentId: classSetting.assignmentId || `legacy-${taskType}`,
    minimumGrade: classSetting.minimumGrade ?? null
  });
}

export async function clearStudentTaskSetting(studentId, classId, taskType) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const [classSnap] = await Promise.all([
    get(ref(db, `institutions/${SCHOOL_ID}/classTaskSettings/${classId}/${taskType}`))
  ]);
  const classSetting = classSnap.val() || {};
  if (classSetting.assignmentId) {
    await Promise.all([
      remove(ref(db,
        `institutions/${SCHOOL_ID}/students/${studentId}/assignmentProgress/${classSetting.assignmentId}/${taskType}`
      )),
      remove(ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/progress/${taskType}`))
    ]);
  }
  await remove(ref(db, `institutions/${SCHOOL_ID}/studentTaskSettings/${studentId}/${taskType}`));
}

export async function updateStudentProfile(studentId, classId, profile) {
  const session = getCurrentSession();
  if (!claimsMatch(session.claims, SCHOOL_ID, classId) || session.claims.role !== "teacher") {
    throw new Error("Keine Berechtigung für diese Klasse.");
  }
  const profileRef = ref(db, `institutions/${SCHOOL_ID}/students/${studentId}/profile`);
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
    active: profile.active !== false
  });
  if (current.classId !== profile.classId) {
    await remove(ref(db, `institutions/${SCHOOL_ID}/classes/${current.classId}/memberIds/${studentId}`));
  }
  await set(ref(db, `institutions/${SCHOOL_ID}/classes/${profile.classId}/memberIds/${studentId}`), true);
}

if (typeof window !== "undefined") {
  window.MTGPresence = {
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
    onStudentDashboard,
    onStudentPracticeStats,
    onPresence,
    getClassStudents,
    getTeacherClasses,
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
    updateStudentProfile
  };
  window.dispatchEvent(new CustomEvent("mtg-presence-ready"));
}
