// Die zyklische Ausgangsverteilung garantiert ausgeglichene Häufigkeiten.
function planYear(config, available) {
  const { standard, excluded, size, count, sheets, seed } = config;
  const fixed = available.filter((k) => standard.includes(k));
  const pool = available.filter(
    (k) => !standard.includes(k) && !excluded.includes(k),
  );
  const slots = size - fixed.length;
  if (size > count)
    throw Error("Mehr Typen als Aufgaben. Bitte die Typenzahl reduzieren.");
  if (slots < 0)
    throw Error("Mehr Standardtypen als Plätze. Bitte die Typenzahl erhöhen.");
  if (!available.length)
    throw Error(
      "Für diese Aufgabenstufe sind in diesem Modus keine regulären Typen verfügbar.",
    );
  if (slots > pool.length)
    throw Error(
      "Nur " +
        (pool.length + fixed.length) +
        " Typen verfügbar. Bitte die Typenzahl reduzieren oder Ausschlüsse ändern.",
    );
  // Reproduzierbare Mischung beim erneuten Laden der Konfiguration.
  let state = seed;
  for (let i = pool.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((state / 4294967296) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  // Gruppen belegen jeweils einen Platz. Erst nach den Tauschen wird
  // der nächste Typ der jeweiligen Gruppe eingesetzt.
  const groups = config.groups || [];
  const byType = new Map();
  const required = [];
  for (const group of groups) {
    const members = pool.filter(k => group.types.includes(k));
    if (!members.length) {
      if (group.exact && group.types.length)
        throw Error('In „' + group.name + '“ ist kein Typ für diese Stufe verfügbar.');
      continue;
    }
    const unit = { members, next: 0 };
    for (const k of members) byType.set(k, unit);
    if (group.exact) required.push(unit);
  }
  const units = [...new Set(pool.map(k => byType.get(k) ?? k))].filter(
    unit => !required.includes(unit),
  );
  const free = slots - required.length;
  if (free < 0)
    throw Error("Standardtypen und Pflichtgruppen brauchen mindestens " +
      (fixed.length + required.length) + " Typen je Blatt.");
  if (free > units.length)
    throw Error("Mit diesen Gruppen sind höchstens " +
      (size - free + units.length) + " Typen je Blatt möglich.");
  const rows = Array.from({ length: sheets }, (_, i) =>
    Array.from({ length: free }, (_, j) => (i * free + j) % units.length),
  );
  if (free > 1 && free < units.length && sheets > 1)
    diversify(rows, units.length, state);
  const pages = rows.map(row => {
    const picks = required.concat(row.map(i => units[i]));
    const page = fixed.concat(picks.map(unit => unit.members
      ? unit.members[unit.next++ % unit.members.length] : unit));
    if (count > size && page.some(k => byType.has(k)) &&
        !page.some(k => !byType.has(k) &&
          (config.weightsEnabled === false || (config.weights?.[k] ?? 1) > 0)))
      throw Error("Für Zusatzaufgaben braucht jedes Gruppenblatt einen Typ mit Gewicht über 0. Bitte einen solchen Standardtyp wählen oder die Aufgabenanzahl senken.");
    return page;
  });
  return { pages, fixed, pool, slots: free };
}

// Tausche einzelne Einsätze zwischen Nachbarblättern. Dadurch bleiben
// sowohl die Jahreszahlen als auch die Zahl der Plätze pro Blatt exakt.
function diversify(rows, n, state) {
  const slots = rows[0].length;
  const interval = n / slots;
  // Bei ganzzahligem Abstand würde eine starre Grenze jede Variation verhindern.
  const slack = Number(Number.isInteger(interval));
  const low = Math.max(2, Math.floor(interval) - slack),
    high = Math.ceil(interval) + slack;
  const members = rows.map((row) => new Set(row));
  const pair = Array.from({ length: n }, () => new Uint16Array(n));
  const repeats = new Map();
  const signature = (row) =>
    row
      .slice()
      .sort((a, b) => a - b)
      .join(",");
  const keys = rows.map(signature);
  for (const key of keys) repeats.set(key, (repeats.get(key) || 0) + 1);
  for (const row of rows)
    for (const x of row) for (const y of row) if (x !== y) pair[x][y]++;

  function gapCost(x, from, to) {
    let cost = 0;
    for (const dir of [-1, 1]) {
      let i = from + dir;
      while (i >= 0 && i < rows.length && !members[i].has(x)) i += dir;
      if (i < 0 || i >= rows.length) continue;
      const gap = Math.abs(i - to),
        old = Math.abs(i - from);
      if (gap > high || (interval >= 2 && gap < low)) return Infinity;
      cost += (gap - interval) ** 2 - (old - interval) ** 2;
    }
    return cost;
  }
  function random(limit) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * limit);
  }
  for (
    let trial = 0;
    trial < Math.min(30000, rows.length * slots * 60);
    trial++
  ) {
    const a = random(rows.length - 1),
      b = a + 1;
    const i = random(slots),
      j = random(slots),
      x = rows[a][i],
      y = rows[b][j];
    if (members[b].has(x) || members[a].has(y)) continue;
    // Bei mehr als halber Belegung sind Überlappungen unvermeidbar.
    // Die Vereinigung benachbarter Blätter muss dann alle Typen enthalten.
    if (
      interval < 2 &&
      ((a > 0 && !members[a - 1].has(x)) ||
        (b + 1 < rows.length && !members[b + 1].has(y)))
    )
      continue;
    const penalty = gapCost(x, a, b) + gapCost(y, b, a);
    if (!Number.isFinite(penalty)) continue;
    let gain = 0;
    for (const [p, q, u, v] of [
      [a, b, x, y],
      [b, a, y, x],
    ]) {
      for (const z of rows[p]) {
        if (z === u || members[q].has(z)) continue;
        const old = pair[u][z],
          next = pair[v][z];
        gain += old - 1 - next + 3 * (Number(next === 0) - Number(old === 1));
      }
    }
    rows[a][i] = y;
    rows[b][j] = x;
    const ka = signature(rows[a]),
      kb = signature(rows[b]);
    const fewer =
      repeats.get(keys[a]) +
      repeats.get(keys[b]) -
      2 -
      (repeats.get(ka) || 0) -
      (repeats.get(kb) || 0);
    if (fewer < 0 || (fewer === 0 && gain <= penalty)) {
      rows[a][i] = x;
      rows[b][j] = y;
      continue;
    }
    for (const [p, u, v, k] of [
      [a, x, y, ka],
      [b, y, x, kb],
    ]) {
      repeats.set(keys[p], repeats.get(keys[p]) - 1);
      keys[p] = k;
      repeats.set(k, (repeats.get(k) || 0) + 1);
      members[p].delete(u);
      members[p].add(v);
      for (const z of rows[p])
        if (z !== v) {
          pair[u][z]--;
          pair[z][u]--;
          pair[v][z]++;
          pair[z][v]++;
        }
    }
  }
}
