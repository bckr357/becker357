const PRESENCE_TIMEOUT_MS = 60_000;

export function summarizePresence(classes, now = Date.now()) {
  const onlineByClass = Object.create(null);
  let nextExpiry = Infinity;

  for (const [classId, students] of Object.entries(classes || {})) {
    const onlineStudents = Object.create(null);
    onlineByClass[classId] = onlineStudents;
    for (const [studentId, devices] of Object.entries(students || {})) {
      let lastSeen = 0;
      let currentTaskType = null;
      let latestTaskStartedAt = 0;
      for (const device of Object.values(devices || {})) {
        const deviceLastSeen = Number(device?.lastSeen) || 0;
        const expiresAt = deviceLastSeen + PRESENCE_TIMEOUT_MS;
        if (!deviceLastSeen || expiresAt <= now) continue;

        nextExpiry = Math.min(nextExpiry, expiresAt);
        lastSeen = Math.max(lastSeen, deviceLastSeen);
        const taskStartedAt = Number(device.taskStartedAt) || 0;
        if (taskStartedAt > latestTaskStartedAt) {
          latestTaskStartedAt = taskStartedAt;
          currentTaskType = device.currentTaskType || null;
        } else if (!latestTaskStartedAt && device.currentTaskType) {
          currentTaskType = device.currentTaskType;
        }
      }
      if (lastSeen)
        onlineStudents[studentId] = { online: true, lastSeen, currentTaskType };
    }
  }
  return { onlineByClass, nextExpiry };
}

export function createPresenceMonitor(publish) {
  let classes = {};
  let expiryTimer;
  const refresh = () => {
    clearTimeout(expiryTimer);
    const { onlineByClass, nextExpiry } = summarizePresence(classes);
    if (Number.isFinite(nextExpiry)) {
      const delay = Math.min(
        PRESENCE_TIMEOUT_MS,
        Math.max(0, nextExpiry - Date.now()),
      );
      expiryTimer = setTimeout(refresh, delay);
    }
    publish(onlineByClass);
  };
  return {
    update(snapshot) {
      classes = snapshot;
      refresh();
    },
    refresh,
    stop() {
      clearTimeout(expiryTimer);
    },
  };
}
