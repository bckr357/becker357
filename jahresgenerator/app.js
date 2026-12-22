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
    "order",
    "filename",
    "pdf",
    "pdfFormat",
  ];
  const numbers = ["grade", "size", "count", "sheets"];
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
    weights: {},
    seed: newSeed(),
  };
  let tab = "types",
    available = [],
    urls = [];
  const config = () => ({
    ...rules,
    ...Object.fromEntries(
      fields.map((k) => [
        k,
        numbers.includes(k) ? Number(el(k).value) : el(k).value,
      ]),
    ),
  });
  function validate(c) {
    if (
      !c ||
      !["standard", "calculator"].includes(c.mode) ||
      typeof c.title !== "string" ||
      typeof c.filename !== "string" ||
      !["off", "tasks", "solutions"].includes(c.pdf) ||
      !["auto", "1", "2"].includes(c.pdfFormat) ||
      !["1", "2"].includes(c.format) ||
      !["ordered", "random", "random-ordered"].includes(c.order) ||
      numbers.some(
        (k) =>
          !Number.isInteger(c[k]) ||
          c[k] < Number(el(k).min || 5) ||
          c[k] > Number(el(k).max || 10),
      ) ||
      !Number.isInteger(c.seed) ||
      !c.weights ||
      Array.isArray(c.weights) ||
      typeof c.weights !== "object" ||
      ![c.standard, c.excluded].every(
        (a) =>
          Array.isArray(a) &&
          a.every(
            (k) =>
              typeof k === "string" && Object.hasOwn(catalog.definitions, k),
          ),
      ) ||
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
  function drawList() {
    const list = el("list");
    list.replaceChildren();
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
      select.value = rules.standard.includes(k)
        ? "standard"
        : rules.excluded.includes(k)
          ? "excluded"
          : "";
      const w = node(row, "input");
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
        w.disabled = select.value === "excluded";
      }
      style();
      select.onchange = () => {
        for (const category of ["standard", "excluded"])
          rules[category] = rules[category].filter((id) => id !== k);
        if (select.value) rules[select.value].push(k);
        style();
        refresh();
      };
      w.onchange = () => {
        if (!w.value || !w.validity.valid) w.value = rules.weights[k] ?? 1;
        rules.weights[k] = Number(w.value);
        refresh();
      };
    }
  }
  function getTypes(c, grade) {
    return catalog
      .forGrade(
        c.mode === "standard" ? "default" : "calculator",
        grade === "GS" ? "grundschule" : "klasse" + grade,
      )
      .filter((k) => !k.endsWith("_baukasten") && k !== "koerperbaukasten");
  }
  function makeLinks(c, grade, pages) {
    return pages.map(
      (types, i) =>
        codec.write(window.MTGGeneratorUrl, {
          grade,
          types,
          taskCount: c.count,
          pages: Number(c.format),
          arrangement: c.order,
          taskMode: c.mode,
          weightsEnabled: true,
          weights: c.weights,
          worksheetTitle: c.title
            .replaceAll("{Klasse}", String(c.grade))
            .replaceAll("{Nr}", String(i + 1).padStart(2, "0")),
          individualTaskTypeOrder: [],
        }).href,
    );
  }
  function refresh(rebuild = false) {
    const c = config(),
      grade = c.grade === 5 ? "GS" : c.grade - 1;
    el("level").textContent = grade;
    available = getTypes(c, grade);
    if (rebuild) drawList();
    const scroll = document.querySelector(".scroll");
    scroll.replaceChildren();
    el("rows").replaceChildren();
    urls = [];
    el("links").disabled = true;
    const fixedCount = available.filter((k) => c.standard.includes(k)).length;
    const off = available.filter((k) => c.excluded.includes(k)).length;
    el("info").textContent =
      fixedCount +
      " Standard · " +
      (available.length - fixedCount - off) +
      " wechselnd · " +
      off +
      " ausgeschlossen";
    el("error").textContent = "";
    try {
      validate(c);
      const { pages, fixed, pool, slots } = planYear(c, available);
      const missing = Math.max(0, pool.length - slots * c.sheets);
      const notes = [];
      if (missing)
        notes.push(missing + " wechselnde Typen finden keinen Platz.");
      if (
        pages.some(
          (page) =>
            page.reduce((s, k) => s + Math.max(1, c.weights[k] ?? 1), 0) >
            c.count,
        )
      )
        notes.push(
          "Gewichte übersteigen die Aufgabenanzahl. Beim Erzeugen können geplante Typen entfallen.",
        );
      el("error").textContent = notes.join(" ");
      el("info").textContent += " · " + slots + " Wechselplätze je Blatt";
      if (tab === "types") return;
      urls = makeLinks(c, grade, pages);
      el("links").disabled = false;
      if (tab === "overview") {
        pages.forEach((page, i) => {
          const row = node(el("rows"), "article");
          Object.assign(node(row, "a", "Blatt " + (i + 1) + " ↗"), {
            href: urls[i],
            target: "_blank",
            rel: "noopener",
          });
          node(row, "span", page.map((k) => catalog.label(k)).join(" · "));
        });
        return;
      }
      const table = node(scroll, "table"),
        head = node(node(table, "thead"), "tr");
      for (const label of ["Aufgabentyp", "Σ", ...pages.map((_, i) => i + 1)])
        node(head, "th", label);
      const body = node(table, "tbody"),
        sets = pages.map((p) => new Set(p));
      for (const k of fixed.concat(
        pool.sort((a, b) => available.indexOf(a) - available.indexOf(b)),
      )) {
        const row = node(body, "tr");
        const label = node(row, "th", catalog.label(k));
        if (fixed.includes(k)) label.className = "fixed";
        node(row, "td", sets.filter((p) => p.has(k)).length);
        for (const p of sets)
          if (p.has(k)) node(row, "td", "●").className = "hit";
          else node(row, "td");
      }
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
  el("links").onclick = () => download("URLs.txt", urls.join("\n"));
  el("save").onclick = () => {
    try {
      validate(config());
      download("config.json", JSON.stringify(config(), null, 2));
    } catch (e) {
      el("error").textContent = e.message;
    }
  };
  el("load").onclick = () => el("file").click();
  el("file").onchange = async () => {
    try {
      const c = JSON.parse(await el("file").files[0].text());
      validate(c);
      const { standard, excluded, weights, seed } = c;
      rules = { standard, excluded, weights, seed };
      fields.forEach((k) => (el(k).value = c[k]));
      el("grade").dispatchEvent(new Event("change"));
      el("search").value = "";
      refresh(true);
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
  el("form").oninput = (e) => refresh(["grade", "mode"].includes(e.target.id));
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
      }),
  );
  function makeJob(grade) {
    const c = { ...config(), grade };
    validate(c);
    const level = grade === 5 ? "GS" : grade - 1;
    const keys = getTypes(c, level);
    const { pages } = planYear(c, keys);
    const names = pages.map(
      (_, i) =>
        c.filename
          .trim()
          .replaceAll("{Klasse}", String(grade).padStart(2, "0"))
          .replaceAll("{Nr}", String(i + 1).padStart(2, "0")) + ".json",
    );
    return {
      config: c,
      level,
      names,
      pages,
      urls: makeLinks(c, level, pages),
      labels: Object.fromEntries(keys.map((k) => [k, catalog.label(k)])),
    };
  }
  if (window.localRun) {
    el("hint").hidden = true;
    el("desktop").hidden = false;
    for (const option of el("grade").options) {
      const label = node(el("grades"), "label", "Klasse " + option.value);
      const box = node(label, "input");
      box.type = "checkbox";
      box.value = option.value;
    }
    function syncGrades() {
      for (const box of el("grades").querySelectorAll("input")) {
        if (box.disabled) box.checked = false;
        box.disabled = box.value === el("grade").value;
        if (box.disabled) box.checked = true;
      }
    }
    syncGrades();
    el("grade").addEventListener("change", syncGrades);
    el("folder").onclick = async () => {
      el("path").textContent = await window.localFolder();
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
          const jobs = Array.from(
            document.querySelectorAll("#grades input:checked"),
            (box) => {
              try {
                return makeJob(Number(box.value));
              } catch (e) {
                throw Error("Klasse " + box.value + " · " + e.message);
              }
            },
          );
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
            jobs,
            button.dataset.action,
            number,
          );
        } catch (e) {
          el("status").textContent = e.message;
        } finally {
          controls.forEach((n) => (n.disabled = false));
          el("stop").disabled = true;
        }
      };
    }
  }
  refresh(true);
  buttons[0].click();
})();
