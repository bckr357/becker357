(() => {
  const el = (id) => document.getElementById(id);
  if (!window.MTGGeneratorUrl) {
    el("error").textContent =
      "Bitte den Jahresgenerator über start.bat öffnen.";
    return;
  }
  const catalog = window.MTGTaskTypes;
  const codec = window.MTGShareLinkModule.createCodec(
    window.MTGShareLinkTypeRegistry,
  );
  const fields = [
    "grade",
    "mode",
    "size",
    "count",
    "sheets",
    "title",
    "format",
    "numbering",
    "worksheetGrading",
    "order",
    "filename",
    "foldername",
    "pdfFormat",
  ];
  const numbers = ["grade", "size", "count", "sheets"];
  const pdfOptions = Array.from(el("pdf").querySelectorAll("input"));
  const newSeed = () => Math.floor(Math.random() * 4294967296);
  let rules = {
    standard: [
      "einheiten",
      "prozentrechnung",
      "zehnerpotenzen_multiplizieren_dividieren",
      "dreiecke_zeichnen",
      "natuerliche_zahlen_addieren_subtrahieren",
      "natuerliche_zahlen_multiplizieren_dividieren",
    ],
    excluded: [],
    groups: [],
    startNumbers: {},
    weights: {},
    seed: newSeed(),
  };
  let tab = "types",
    available = [],
    newTypes = [],
    urls = [];
  const config = () => ({
    ...rules,
    pdf: pdfOptions.filter((box) => box.checked).map((box) => box.value),
    weightsEnabled: el("weightsEnabled").checked,
    ...Object.fromEntries(
      fields.map((k) => [
        k,
        numbers.includes(k) ? Number(el(k).value) : el(k).value,
      ]),
    ),
  });
  function validate(c) {
    const groups = c?.groups === undefined ? [] : c.groups;
    if (
      !Array.isArray(groups) ||
      groups.some(
        (g) =>
          !g ||
          typeof g.name !== "string" ||
          !g.name.trim() ||
          typeof g.exact !== "boolean" ||
          !Array.isArray(g.types),
      ) ||
      new Set(groups.map((g) => g.name)).size !== groups.length
    )
      throw Error("Ungültige Aufgabengruppen.");
    const grouped = groups.flatMap((g) => g.types);
    if (
      !c ||
      !["standard", "calculator"].includes(c.mode) ||
      typeof c.title !== "string" ||
      typeof c.filename !== "string" ||
      typeof c.foldername !== "string" ||
      !c.foldername.trim() ||
      !Array.isArray(c.pdf) ||
      c.pdf.some((value) => !pdfOptions.some((box) => box.value === value)) ||
      !["auto", "1", "2"].includes(c.pdfFormat) ||
      !["1", "2"].includes(c.format) ||
      !["grouped", "single"].includes(c.numbering) ||
      !["none", "header", "points", "both"].includes(c.worksheetGrading) ||
      !["ordered", "random", "random-ordered"].includes(c.order) ||
      numbers.some(
        (k) =>
          !Number.isInteger(c[k]) ||
          c[k] < Number(el(k).min || 5) ||
          c[k] > Number(el(k).max || 10),
      ) ||
      !Number.isInteger(c.seed) ||
      (c.weightsEnabled !== undefined &&
        typeof c.weightsEnabled !== "boolean") ||
      !c.weights ||
      Array.isArray(c.weights) ||
      typeof c.weights !== "object" ||
      !c.startNumbers ||
      Array.isArray(c.startNumbers) ||
      typeof c.startNumbers !== "object" ||
      Object.entries(c.startNumbers).some(
        ([k, number]) =>
          !Object.hasOwn(catalog.definitions, k) ||
          !Number.isInteger(number) ||
          number < 1 ||
          number > 300,
      ) ||
      ![c.standard, c.excluded, grouped].every(
        (a) =>
          Array.isArray(a) &&
          a.every(
            (k) =>
              typeof k === "string" && Object.hasOwn(catalog.definitions, k),
          ),
      ) ||
      new Set(grouped).size !== grouped.length ||
      grouped.some((k) => c.standard.includes(k) || c.excluded.includes(k)) ||
      c.standard.some((k) => c.excluded.includes(k)) ||
      Object.entries(c.weights).some(
        ([k, w]) =>
          !Object.hasOwn(catalog.definitions, k) ||
          !Number.isInteger(w) ||
          w < 0 ||
          w > 9,
      )
    )
      throw Error(
        "Bitte Konfiguration, Zahlenbereiche und Aufgabentypen prüfen.",
      );
  }
  function node(parent, tag, text = "") {
    const n = document.createElement(tag);
    n.textContent = text;
    parent.append(n);
    return n;
  }
  el("addGroup").onclick = () => {
    const input = el("groupName");
    const name = input.value.trim();
    if (!name || rules.groups.some((g) => g.name === name)) {
      input.setCustomValidity("Bitte einen eindeutigen Gruppennamen eingeben.");
      input.reportValidity();
      return;
    }
    rules.groups.push({
      name,
      exact: el("groupRule").value === "exact",
      types: [],
    });
    input.value = "";
    refresh(true);
  };
  el("groupName").oninput = (e) => e.target.setCustomValidity("");
  function drawGroups() {
    const list = el("groups");
    list.replaceChildren();
    for (const group of rules.groups) {
      const row = node(list, "div");
      const rule = node(row, "select");
      rule.setAttribute("aria-label", "Regel für " + group.name);
      rule.add(new Option("Genau eine", "exact"));
      rule.add(new Option("Höchstens eine", "max"));
      rule.value = group.exact ? "exact" : "max";
      rule.onchange = () => {
        group.exact = rule.value === "exact";
        refresh(true);
      };
      const label = node(row, "span");
      node(label, "strong", group.name);
      label.append(
        " · " +
          (group.types
            .map(
              (k) =>
                catalog.label(k) +
                (available.includes(k) ? "" : " (nicht verfügbar)"),
            )
            .join(", ") || "leer"),
      );
      node(row, "button", "Auflösen").onclick = () => {
        rules.groups = rules.groups.filter((g) => g !== group);
        refresh(true);
      };
    }
  }
  function drawList() {
    el("weightHint").hidden = !el("weightsEnabled").checked;
    const list = el("list");
    list.replaceChildren();
    const later = el("newTypes");
    later.replaceChildren();
    el("newSection").hidden = !newTypes.length;
    const grade = Number(el("grade").value);
    el("oldHeading").hidden = !available.length;
    el("oldHeading").textContent = "Bis Klasse " + (grade - 1);
    el("newHeading").textContent = "Ab Klasse " + grade;
    const query = el("search").value.toLowerCase();
    for (const k of available) {
      const name = catalog.label(k);
      if (!name.toLowerCase().includes(query)) continue;
      const row = node(list, "div");
      node(row, "span", name);
      const select = node(row, "select");
      select.setAttribute("aria-label", name);
      for (const [key, text] of [
        ["", "Wechselnd"],
        ["standard", "Standard"],
        ["excluded", "Ausgeschlossen"],
      ])
        select.add(new Option(text, key));
      rules.groups.forEach((g, i) =>
        select.add(new Option("Gruppe · " + g.name, "g" + i)),
      );
      const index = rules.groups.findIndex((g) => g.types.includes(k));
      select.value =
        index >= 0
          ? "g" + index
          : rules.standard.includes(k)
            ? "standard"
            : rules.excluded.includes(k)
              ? "excluded"
              : "";
      const w = node(row, "input");
      w.hidden = !el("weightsEnabled").checked;
      Object.assign(w, {
        type: "number",
        min: 0,
        max: 9,
        value: rules.weights[k] ?? 1,
        title: "Gewicht (0–9)",
      });
      w.setAttribute("aria-label", "Gewicht " + name);
      function style() {
        row.className =
          "row " + ({ standard: "fixed", excluded: "off" }[select.value] || "");
        const grouped = select.value.startsWith("g");
        if (grouped) {
          const group = rules.groups[Number(select.value.slice(1))];
          row.classList.add(group.exact ? "exact" : "at-most-one");
        }
        w.disabled = grouped || select.value === "excluded";
        w.value = grouped ? 0 : (rules.weights[k] ?? 1);
      }
      style();
      select.onchange = () => {
        for (const category of ["standard", "excluded"])
          rules[category] = rules[category].filter((id) => id !== k);
        for (const group of rules.groups)
          group.types = group.types.filter((id) => id !== k);
        if (select.value.startsWith("g"))
          rules.groups[Number(select.value.slice(1))].types.push(k);
        else if (select.value) rules[select.value].push(k);
        style();
        refresh();
      };
      w.onchange = () => {
        if (!w.value || !w.validity.valid) w.value = rules.weights[k] ?? 1;
        rules.weights[k] = Number(w.value);
        refresh();
      };
    }
    for (const k of newTypes) {
      const name = catalog.label(k);
      if (!name.toLowerCase().includes(query)) continue;
      const row = node(later, "div");
      const start = rules.startNumbers[k] ?? 0;
      row.className =
        start > 0 && start <= Number(el("sheets").value) ? "row" : "row off";
      node(row, "span", name);
      const select = node(row, "select");
      select.setAttribute("aria-label", name + " · ab Nummer");
      select.add(new Option("Ausgeschlossen", "0"));
      for (let i = 1; i <= Math.min(300, Number(el("sheets").value)); i++)
        select.add(new Option("Ab Nummer " + i, String(i)));
      if (start >= select.options.length)
        select.add(
          new Option(
            "Ab Nummer " + start + " (außerhalb der Serie)",
            String(start),
          ),
        );
      select.value = String(start);
      select.onchange = () => {
        if (select.value === "0") delete rules.startNumbers[k];
        else rules.startNumbers[k] = Number(select.value);
        refresh(true);
      };
    }
  }
  function getTypes(c, grade) {
    return catalog
      .forGrade(
        c.mode === "standard" ? "default" : "calculator",
        "klasse" + grade,
      )
      .filter((k) => !k.endsWith("_baukasten") && k !== "koerperbaukasten");
  }
  function getYearTypes(c) {
    const earlier = getTypes(c, c.grade - 1);
    const current = getTypes(c, c.grade).filter((k) => !earlier.includes(k));
    const releases = Object.fromEntries(
      current.map((k) => [k, c.startNumbers[k] ?? 0]),
    );
    return { earlier, current, releases };
  }
  function planConfig(c, current) {
    const weights = Object.fromEntries(
      Object.entries(c.weights).filter(([k]) => !current.includes(k)),
    );
    const groups = c.groups.map((g) => ({
      ...g,
      types: g.types.filter((k) => !current.includes(k)),
    }));
    return { ...c, groups, weights };
  }
  function makeLinks(c, pages) {
    const weights = effectiveWeights(c);
    return pages.map((types, i) => {
      return codec.write(window.MTGGeneratorUrl, {
        grade: c.grade,
        types,
        taskCount: c.count,
        pages: Number(c.format),
        arrangement: c.order,
        worksheetGroupByType: c.numbering === "grouped",
        worksheetGrading: c.worksheetGrading,
        taskMode: c.mode,
        weightsEnabled:
          c.weightsEnabled ||
          (c.count > c.size && types.some((k) => weights[k] === 0)),
        weights,
        worksheetTitle: c.title
          .replaceAll("{Klasse}", String(c.grade))
          .replaceAll("{Nr}", String(i + 1)),
        individualTaskTypeOrder: [],
      }).href;
    });
  }
  function effectiveWeights(c) {
    const weights = c.weightsEnabled ? { ...c.weights } : {};
    for (const group of c.groups) for (const k of group.types) weights[k] = 0;
    return weights;
  }
  function matrixGroups(c, earlier, current, releases, planning) {
    const required = new Set(
      planning.groups.filter((g) => g.exact).flatMap((g) => g.types),
    );
    const optional = new Set(
      planning.groups.filter((g) => !g.exact).flatMap((g) => g.types),
    );
    const locked = (k) => releases[k] === 0 || releases[k] > c.sheets;
    const categories = [
      ["standard", (k) => earlier.includes(k) && c.standard.includes(k)],
      ["exact", (k) => required.has(k)],
      ["at-most-one", (k) => optional.has(k)],
      [
        "rotating",
        (k) =>
          Object.hasOwn(releases, k)
            ? !locked(k)
            : !c.standard.includes(k) &&
              !required.has(k) &&
              !optional.has(k) &&
              !c.excluded.includes(k),
      ],
      [
        "excluded",
        (k) =>
          Object.hasOwn(releases, k) ? locked(k) : c.excluded.includes(k),
      ],
    ];
    return categories.map(([category, matches]) => [
      category,
      earlier.concat(current).filter(matches),
    ]);
  }
  async function loadMatrixResults(table, job) {
    if (!window.localMatrixResults) return;
    try {
      const results = await window.localMatrixResults(job);
      if (!table.isConnected) return;
      const totals = table.tFoot.rows[0].cells;
      const bySheet = results.map((result, i) => {
        totals[i + 2].textContent = result?.count ?? "–";
        return new Set(result?.omitted);
      });
      for (const row of table.tBodies[0].rows) {
        let total = Number(row.cells[1].textContent);
        bySheet.forEach((omitted, i) => {
          const cell = row.cells[i + 2];
          if (!omitted.has(row.dataset.type) || !cell.classList.contains("hit"))
            return;
          cell.className = "omitted";
          cell.title = "Bei der Druckanpassung entfallen";
          cell.textContent = "○";
          total--;
        });
        row.cells[1].textContent = total;
      }
    } catch (e) {
      if (table.isConnected) el("error").textContent = e.message;
    }
  }
  function refresh(rebuild = false) {
    const c = config();
    const { earlier, current, releases } = getYearTypes(c);
    const planning = planConfig(c, current);
    available = earlier;
    newTypes = current;
    el("productionGrade").textContent = el("grade").value;
    if (rebuild) drawList();
    drawGroups();
    const scroll = document.querySelector(".scroll");
    scroll.replaceChildren();
    el("rows").replaceChildren();
    urls = [];
    el("links").disabled = true;
    const locked = (k) => releases[k] === 0 || releases[k] > c.sheets;
    const fixedCount = earlier.filter((k) => c.standard.includes(k)).length;
    const off =
      earlier.filter((k) => c.excluded.includes(k)).length +
      current.filter(locked).length;
    const required = planning.groups.filter(
      (g) => g.exact && g.types.some((k) => available.includes(k)),
    );
    const requiredTypes = new Set(
      required.flatMap((g) => g.types.filter((k) => available.includes(k))),
    );
    const optionalTypes = new Set(
      planning.groups.filter((g) => !g.exact).flatMap((g) => g.types),
    );
    const rotating =
      earlier.length + current.length - fixedCount - off - requiredTypes.size;
    const info = el("info");
    info.textContent = fixedCount + " Standard · ";
    if (required.length) {
      const label = required.length === 1 ? "Gruppe" : "Gruppen";
      info.append(required.length + " " + label + " „Genau eine“ · ");
    }
    info.append(rotating + " wechselnd · " + off + " ausgeschlossen");
    el("error").textContent = "";
    if (tab === "weeks") return;
    try {
      validate(c);
      const { pages, pool, slots } = planYear(planning, earlier, releases);
      const weights = effectiveWeights(planning);
      const used = new Set(pages.flat());
      const missing = pool.filter((k) => !used.has(k)).length;
      const notes = [];
      if (missing) notes.push(missing + " Aufgabentypen finden keinen Platz.");
      if (
        pages.some(
          (page) =>
            page.reduce((s, k) => s + Math.max(1, weights[k] ?? 1), 0) >
            c.count,
        )
      )
        notes.push(
          "Gewichte übersteigen die Aufgabenanzahl. Beim Erzeugen können geplante Typen entfallen.",
        );
      el("error").textContent = notes.join(" ");
      info.append(
        " · " +
          slots +
          (slots === 1 ? " Wechselplatz" : " Wechselplätze") +
          " je Blatt",
      );
      if (tab === "types") return;
      urls = makeLinks(planning, pages);
      el("links").disabled = false;
      if (tab === "overview") {
        pages.forEach((page, i) => {
          const row = node(el("rows"), "article");
          Object.assign(node(row, "a", "Blatt " + (i + 1) + " ↗"), {
            href: urls[i],
            target: "_blank",
            rel: "noopener",
          });
          const labels = node(row, "span");
          page.forEach((k, index) => {
            if (index) labels.append(" · ");
            if (optionalTypes.has(k))
              node(labels, "span", catalog.label(k)).className = "at-most-one";
            else labels.append(catalog.label(k));
          });
        });
        return;
      }
      const table = node(scroll, "table"),
        head = node(node(table, "thead"), "tr");
      table.style.setProperty("--sheets", pages.length);
      for (const label of ["Aufgabentyp", "Σ", ...pages.map((_, i) => i + 1)])
        node(head, "th", label);
      const body = node(table, "tbody"),
        sets = pages.map((p) => new Set(p));
      for (const [category, keys] of matrixGroups(
        c,
        earlier,
        current,
        releases,
        planning,
      )) {
        for (const k of keys) {
          const row = node(body, "tr");
          row.className = category;
          row.dataset.type = k;
          node(row, "th", catalog.label(k));
          node(row, "td", sets.filter((p) => p.has(k)).length);
          for (const p of sets)
            if (p.has(k)) node(row, "td", "●").className = "hit";
            else node(row, "td");
        }
      }
      const totals = node(node(table, "tfoot"), "tr");
      node(totals, "th", "Aufgaben insgesamt").scope = "row";
      node(totals, "td");
      pages.forEach(() => node(totals, "td", "–"));
      loadMatrixResults(table, { config: c, pages, currentTypes: current });
    } catch (e) {
      el("error").textContent = e.message;
    }
  }
  function download(name, data) {
    const a = document.createElement("a");
    if (window.localSave) {
      window
        .localSave(name, data)
        .catch((e) => (el("error").textContent = e.message));
      return;
    }
    a.href = URL.createObjectURL(
      new Blob([data], { type: "text/plain;charset=utf-8" }),
    );
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  el("links").onclick = () =>
    download(
      "URLs.txt",
      urls
        .map((url, i) => {
          const source = new URL(url);
          const quiz = new URL(window.MTGQuizUrl);
          const format = source.searchParams.get("m");
          const types = source.searchParams.get("t");
          if (format) quiz.searchParams.set("m", format[0] + "o22");
          if (types) quiz.searchParams.set("t", types);
          return (
            "Nummer " +
            String(i + 1).padStart(2, "0") +
            "\nGenerator: " +
            url +
            "\nQuiz-Auto: " +
            quiz.href
          );
        })
        .join("\n\n") + "\n",
    );
  const profiles = new Map();
  const profileStatus = el("profileStatus");
  el("save").onclick = async () => {
    const c = config();
    try {
      validate(c);
      el("save").disabled = true;
      const data = JSON.stringify(c);
      const name = await window.localSaveProfile(c);
      profiles.set(c.grade, { data });
      if (Number(el("grade").value) === c.grade)
        profileStatus.textContent = name + " gespeichert";
    } catch (e) {
      profileStatus.textContent = "Speichern fehlgeschlagen. " + e.message;
    } finally {
      el("save").disabled = false;
    }
  };
  function applyConfig(c) {
    c.numbering ??= "grouped";
    c.worksheetGrading ??= "header";
    c.foldername ??= "{Nr}";
    c.startNumbers ??= {};
    const previous = {
      off: [],
      tasks: ["tasks"],
      solutions: ["tasks", "solutions"],
    };
    if (typeof c.pdf === "string") c.pdf = previous[c.pdf];
    validate(c);
    for (const box of pdfOptions) box.checked = c.pdf.includes(box.value);
    const { standard, excluded, weights, seed } = c;
    rules = {
      standard,
      excluded,
      weights,
      seed,
      groups: c.groups ?? [],
      startNumbers: c.startNumbers,
    };
    el("weightsEnabled").checked = c.weightsEnabled ?? false;
    fields.forEach((k) => (el(k).value = c[k]));
    el("search").value = "";
    refresh(true);
  }
  function loadProfile() {
    const grade = Number(el("grade").value);
    const profile = profiles.get(grade);
    profileStatus.textContent = "";
    if (!profile) return;
    try {
      if (profile.error) throw Error(profile.error);
      const c = JSON.parse(profile.data);
      if (c.grade !== grade)
        throw Error("Die Zielklasse passt nicht zum Dateinamen.");
      applyConfig(c);
      profileStatus.textContent = "Klasse " + grade + " geladen";
    } catch (e) {
      profileStatus.textContent =
        grade + "-config.json konnte nicht geladen werden. " + e.message;
    }
  }
  el("load").onclick = () => el("file").click();
  el("file").onchange = async () => {
    try {
      const c = JSON.parse(await el("file").files[0].text());
      applyConfig(c);
      profileStatus.textContent = el("file").files[0].name + " geladen";
      el("grade").dispatchEvent(new Event("change"));
    } catch (e) {
      el("error").textContent = "Laden fehlgeschlagen. " + e.message;
    }
    el("file").value = "";
  };
  el("roll").onclick = () => {
    rules.seed = newSeed();
    refresh();
  };
  el("search").oninput = drawList;
  el("weightsEnabled").onchange = () => refresh(true);
  el("grade").addEventListener("input", loadProfile);
  el("form").oninput = (e) =>
    refresh(["grade", "mode", "sheets"].includes(e.target.id));
  const buttons = document.querySelectorAll("[data-tab]");
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        tab = b.dataset.tab;
        buttons.forEach((other) => {
          other.classList.toggle("active", other === b);
          el(other.dataset.tab).hidden = other !== b;
        });
        refresh();
        if (tab === "weeks") loadWeeks();
      }),
  );
  let weekGrade;
  async function loadWeeks() {
    const grades = el("weekGrades");
    const list = el("weekList");
    const status = el("weekStatus");
    el("weekPath").textContent = el("path").textContent;
    grades.replaceChildren();
    list.replaceChildren();
    for (const id of ["detailHtml", "practiceHtml", "matrixHtml"])
      el(id).hidden = true;
    status.textContent = "Dateien werden gesucht …";
    try {
      const { classes, detail, collection, matrix } = await window.localWeeks();
      for (const [id, url] of [
        ["detailHtml", detail],
        ["practiceHtml", collection],
        ["matrixHtml", matrix],
      ]) {
        const link = el(id);
        if (url) link.href = url;
        link.hidden = !url;
      }
      if (!classes.length) {
        status.textContent =
          "Wähle den Ausgabeordner der Klasse oder den gemeinsamen Ausgabeordner mehrerer Klassen.";
        return;
      }
      for (const entry of classes) {
        const button = node(grades, "button", "Klasse " + entry.grade);
        button.onclick = () => {
          weekGrade = entry.grade;
          for (const b of grades.children) {
            b.classList.toggle("active", b === button);
            b.setAttribute("aria-pressed", String(b === button));
          }
          list.replaceChildren();
          list.scrollTop = 0;
          const rows = entry.rows;
          status.textContent =
            entry.error ||
            [
              rows.length + " Nummern",
              rows.filter((r) => r.json).length + " JSON",
              rows.reduce(
                (n, r) =>
                  n + [r.pdf, r.solution, r.practice].filter(Boolean).length,
                0,
              ) + " PDF",
              "Quiz-Auto übernimmt nur verfügbare Typen ohne Gewichte.",
            ].join(" · ");
          if (entry.error) return;
          const table = node(list, "table");
          const header = node(node(table, "thead"), "tr");
          for (const title of [
            "Nummer",
            "JSON-Datei",
            "Arbeitsblatt",
            "PDF",
            "Lösungen",
            "Übung mit Lösung",
            "Generator-URL",
            "Quiz-Auto-URL",
          ])
            node(header, "th", title);
          const body = node(table, "tbody");
          for (const row of rows) {
            const tr = node(body, "tr");
            node(tr, "th", String(row.number).padStart(2, "0"));
            const link = (url, label) => {
              const cell = node(tr, "td");
              if (!url) cell.textContent = "–";
              else
                Object.assign(node(cell, "a", label + " ↗"), {
                  href: url,
                  target: "_blank",
                  rel: "noopener",
                  title: url,
                });
            };
            const sheet = (solutions) => {
              const cell = node(tr, "td");
              if (!row.json) {
                cell.textContent = "–";
                return;
              }
              const open = node(
                cell,
                "button",
                solutions ? "Lösungen" : "Blatt öffnen",
              );
              open.onclick = async () => {
                open.disabled = true;
                try {
                  await window.localSheet(entry.grade, row.number, solutions);
                } catch (e) {
                  status.textContent =
                    "Nummer " + row.number + " · " + e.message;
                } finally {
                  open.disabled = false;
                }
              };
            };
            link(row.json, row.name);
            sheet(false);
            link(row.pdf, "PDF");
            sheet(true);
            if (row.solution) {
              const pdf = node(tr.lastElementChild, "a", "PDF ↗");
              Object.assign(pdf, {
                href: row.solution,
                target: "_blank",
                rel: "noopener",
                title: "Lösungs-PDF öffnen",
              });
              pdf.style.marginLeft = "8px";
            }
            link(row.practice, "PDF");
            link(row.generator, "Generator");
            link(row.quiz, "Quiz-Auto");
          }
        };
      }
      const index = classes.findIndex(
        (c) => c.grade === (weekGrade ?? Number(el("grade").value)),
      );
      grades.children[Math.max(0, index)].click();
    } catch (e) {
      status.textContent = e.message;
    }
  }
  el("weekReload").onclick = loadWeeks;
  el("weekFolder").onclick = () => el("folder").click();
  function makeJob() {
    const c = config();
    const { grade } = c;
    validate(c);
    const { earlier, current, releases } = getYearTypes(c);
    const planning = planConfig(c, current);
    const { pages } = planYear(planning, earlier, releases);
    const names = pages.map(
      (_, i) =>
        c.filename
          .trim()
          .replaceAll("{Klasse}", String(grade).padStart(2, "0"))
          .replaceAll("{Nr}", String(i + 1).padStart(2, "0")) + ".json",
    );
    return {
      config: c,
      currentTypes: current,
      names,
      pages,
      urls: makeLinks(planning, pages),
      practiceUrls: c.pdf.includes("practice")
        ? makeLinks({ ...planning, format: "1" }, pages)
        : [],
      labels: Object.fromEntries(
        earlier.concat(current).map((k) => [k, catalog.label(k)]),
      ),
      matrixGroups: matrixGroups(c, earlier, current, releases, planning),
    };
  }
  if (window.localRun) {
    el("hint").hidden = true;
    el("desktop").hidden = false;
    el("folder").onclick = async () => {
      el("path").textContent = await window.localFolder();
      if (tab === "weeks") await loadWeeks();
      if (tab === "matrix") refresh();
    };
    el("stop").onclick = async () => {
      await window.localStop();
      el("status").textContent = "Wird nach dem aktuellen Blatt angehalten …";
    };
    for (const button of document.querySelectorAll("[data-action]")) {
      button.onclick = async () => {
        const controls = [
          ...document.querySelectorAll(
            "button:enabled,input:enabled,select:enabled",
          ),
        ];
        try {
          if (!el("path").textContent) await el("folder").onclick();
          if (!el("path").textContent) return;
          const job = makeJob();
          const number = Number(el("number").value);
          if (
            button.dataset.action === "single" &&
            (!Number.isInteger(number) ||
              number < 1 ||
              number > config().sheets)
          )
            throw Error("Ungültige Blattnummer.");
          controls.forEach((n) => (n.disabled = true));
          el("stop").disabled = false;
          el("progress").value = 0;
          el("status").textContent = "Vorbereitung …";
          el("status").textContent = await window.localRun(
            job,
            button.dataset.action,
            number,
          );
        } catch (e) {
          el("status").textContent = e.message;
        } finally {
          controls.forEach((n) => (n.disabled = false));
          el("stop").disabled = true;
          if (tab === "weeks") await loadWeeks();
          if (tab === "matrix") refresh();
        }
      };
    }
  }
  refresh(true);
  buttons[0].click();
  window.profilesReady = window
    .localProfiles()
    .then((entries) => {
      for (const entry of entries) profiles.set(entry.grade, entry);
      if (entries.length) {
        el("grade").value = entries[0].grade;
        refresh(true);
        loadProfile();
        el("grade").dispatchEvent(new Event("change"));
      }
    })
    .catch((e) => {
      profileStatus.textContent =
        "Laden der Klassen fehlgeschlagen. " + e.message;
    });
})();
