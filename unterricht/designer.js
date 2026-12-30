(() => {
  const $ = (id) => document.getElementById(id);
  const { node, rich } = Baukasten;
  const uid = () => crypto.randomUUID();
  const seed = () => Math.floor(Math.random() * 4294967294) + 1;
  const groups = {
    "Text & Gliederung": ["Text", "Zwischenüberschrift", "Liste"],
    Hervorhebungen: ["Definition", "Merksatz", "Warnung", "Beispiel"],
    Unterricht: ["Übung", "Arbeitsauftrag", "Rechenweg"],
    "Aufklappbare Inhalte": ["Tipp", "Lösung", "Formelhilfe"],
    "Layout & Medien": [
      "Bild",
      "Form",
      "Zwei Spalten",
      "Tabelle",
      "Link",
      "Tafel",
      "Karo",
    ],
    Mathematik: ["Formel", "Dreisatz", "Bruchbild", "Schriftlich", "Kegel"],
    Aufgabengenerator: ["Generator", "Übungsreihe", "Kegelaufgabe"],
    Vorlagen: [
      "Übung · Buch & Heft",
      "Bsp. · geg. / ges. / Lsg.",
      "Merkhilfe rechts",
      "Gleichung mit Umformungen",
      "Rechenbeispiel",
    ],
  };
  const defaultFavorites = [
    "Text",
    "Zwischenüberschrift",
    "Liste",
    "Bild",
    "Beispiel",
    "Merksatz",
    "Übung",
    "Tabelle",
    "Formel",
    "Generator",
  ];
  const libraryNames = {
    Zwischenüberschrift: "Überschrift",
    Bruchbild: "Bruchdarstellung",
    "Zwei Spalten": "Spalten",
  };
  const variants = {
    Text: ["Text", "Titel", "Zwischenüberschrift"],
    Infokasten: [
      "Beispiel",
      "Übung",
      "Rechenweg",
      "Definition",
      "Merksatz",
      "Warnung",
    ],
    Liste: ["Liste", "Arbeitsauftrag"],
    Klappbereich: ["Tipp", "Formelhilfe", "Lösung"],
    Formel: ["Formel", "Formelblock"],
    Tabelle: ["Tabelle", "Dreisatz"],
    Generator: ["Generator", "Übungsreihe", "Kegelaufgabe"],
    Bruchdarstellung: ["Bruchbild", "Bruchstreifen"],
    Spalten: ["Zwei Spalten"],
    Geometrie: ["Kegel"],
    "Schriftliches Rechnen": ["Schriftlich"],
    Webseite: ["Link"],
  };
  const category = (kind) =>
    Object.keys(variants).find((key) => variants[key].includes(kind)) || kind;
  const caption = (kind) =>
    ({
      Link: "Webseite",
      Schriftlich: "Schriftliches Rechnen",
      Karo: "Karo-Raster",
      Kegel: "Kegelzeichnung",
      Rechenweg: "Rechenweg",
      "Zwei Spalten": "Spalten",
    })[kind] || kind;
  function summary(b) {
    if (b.kind === "Generator") return getTaskTypeLabel(b.type);
    if (b.columns)
      return b.columns
        .map((list) => list.map((x) => caption(x.kind)).join(", ") || "–")
        .join(" / ");
    if (b.references?.length)
      return b.references
        .map((r) =>
          [r.book, r.page && "S. " + r.page, r.tasks && "/ " + r.tasks]
            .filter(Boolean)
            .join(" "),
        )
        .join(" · ");
    if (b.kind === "Link")
      return b.label || b.url.split("/").pop().replace(".html", "");
    const sample = node("div");
    sample.innerHTML = rich(
      b.text || b.items?.[0]?.text || b.rows?.[0]?.cells?.[0]?.text,
    );
    return (
      sample.textContent.trim() ||
      b.caption ||
      b.alt ||
      b.shape ||
      (b.label !== b.kind ? b.label : "") ||
      (typeof b.rows === "number" ? b.rows + " Zeilen" : "")
    );
  }
  function switchVariant(b, kind) {
    const next = make(kind);
    for (const key of [
      "id",
      "step",
      "effect",
      "scroll",
      "align",
      "scaleText",
      "hiddenAnswer",
      "solution",
      "solutionBlocks",
      "solutionLabel",
      "grid",
      "gridRows",
      "references",
      "given",
      "wanted",
      "calculation",
      "calcStep",
      "refLayout",
      "size",
      "text",
      "items",
      "itemMode",
      "rows",
      "header",
      "n",
      "d",
      "model",
      "images",
      "strokes",
      "smooth",
      "blank",
    ]) {
      if (b[key] !== undefined && (key !== "text" || b.text))
        next[key] = b[key];
    }
    if (
      category(kind) !== "Generator" &&
      b.label &&
      b.label !== b.kind &&
      "label" in next
    )
      next.label = b.label;
    if (kind === "Karo") next.size ||= 36;
    if (category(kind) === "Generator") {
      const settings = b.generatorSettings || {};
      if (b.kind === "Generator")
        for (const key of [
          "mode",
          "grade",
          "type",
          "variant",
          "count",
          "detail",
          "seed",
          "live",
          "fresh",
          "example",
          "label",
        ])
          settings[key] = b[key];
      if (kind === "Generator") Object.assign(next, settings);
      next.generatorSettings = settings;
      if (b.kinds) next.kinds = b.kinds;
    }
    for (const key of Object.keys(b)) delete b[key];
    Object.assign(b, next);
  }
  const tools = [
    "Baumdiagramm-UI",
    "Bogenmass",
    "Bruchlabor",
    "Daten-und-Diagramme",
    "Figuren-Zeichner",
    "Funktionen",
    "Geometrie-UI",
    "Geometrie-Zeichner",
    "Gleichungswaage",
    "Koerpernetze",
    "Körper-Zeichner",
    "Prozentstreifen",
    "Rechteckfeld",
    "Trigonometrie",
    "Winkel_an_Geraden",
    "Zahlengerade",
  ];
  function row(values) {
    return { cells: values.map((text) => ({ text })) };
  }
  function make(kind) {
    const b = { kind, id: uid(), text: "" };
    if (
      [
        "Definition",
        "Merksatz",
        "Warnung",
        "Beispiel",
        "Übung",
        "Tipp",
        "Formelhilfe",
      ].includes(kind)
    )
      b.label = kind;
    switch (kind) {
      case "Übung":
        b.references = [{ book: "LB" }];
        break;
      case "Übung · Buch & Heft":
        return {
          ...make("Übung"),
          refLayout: "inline",
          references: [{ book: "LB", page: "13 f.", tasks: "7 – 11, 14" }],
        };
      case "Bsp. · geg. / ges. / Lsg.":
      case "Rechenweg":
        return {
          ...b,
          kind: "Rechenweg",
          label: "Bsp. 1",
          given: "b = 5 cm<br>c = 7 cm<br>α = 90°",
          wanted: "Länge a<br>(Hypotenuse)",
          calculation:
            "b² + c² = a²<br>5² + 7² = a²<br>74 = a²<br>\\(a = \\sqrt{74}\\,\\mathrm{cm} \\approx 8{,}60\\,\\mathrm{cm}\\)",
          calcStep: 1,
        };
      case "Gleichung mit Umformungen":
        return {
          ...make("Beispiel"),
          text: "\\(3x+6=18\\)",
          solutionLabel: "Lsg.",
          solution:
            "\\(\\begin{aligned}3x+6 &amp;= 18 &amp;\\quad | -6 \\\\ 3x &amp;= 12 &amp;\\quad | :3 \\\\ x &amp;= 4\\end{aligned}\\)",
        };
      case "Merkhilfe rechts": {
        const note = make("Merksatz");
        note.label = "Vorrangregeln";
        note.text =
          "Klammern<br>Potenzen und Wurzeln<br>Punkt vor Strich<br>Von links nach rechts";
        note.scaleText = 83;
        return {
          ...make("Zwei Spalten"),
          left: 66,
          columns: [
            [
              {
                ...make("Liste"),
                items: [
                  {
                    text: 'Ein <span style="color:var(--rot)">Term</span> ist eine Rechenaufgabe.',
                  },
                  {
                    text: 'Das Ergebnis heißt <span style="color:var(--rot)">Termwert</span>.',
                  },
                ],
              },
            ],
            [note],
          ],
        };
      }
      case "Zwei Spalten":
        b.left = 48;
        b.columns = [[], []];
        break;
      case "Rechenbeispiel": {
        const prompt = make("Text");
        prompt.text =
          "<b>Gegeben</b> \\(b=5\\) cm, \\(c=7\\) cm, \\(\\alpha=90^\\circ\\)<br><b>Gesucht</b> Länge \\(a\\)";
        const result = make("Formelblock");
        result.text =
          "\\[\\begin{aligned}a^2 &amp;= 5^2+7^2 \\\\ a &amp;= \\sqrt{74}\\,\\mathrm{cm}\\end{aligned}\\]";
        result.hiddenAnswer = true;
        return {
          ...make("Zwei Spalten"),
          columns: [[prompt, make("Bild")], [result]],
        };
      }
      case "Form":
        Object.assign(b, { shape: "Kreis", width: 240 });
        break;
      case "Bild":
        b.scale = 100;
        break;
      case "Arbeitsauftrag":
        b.items = ["Hefter öffnen", "Datum notieren", "Abschreiben"].map(
          (text) => ({ text }),
        );
        break;
      case "Liste":
        b.items = [{ text: "" }, { text: "" }];
        break;
      case "Tabelle":
        b.header = true;
        b.rows = [row(["Nr.", "Aufgabe"]), row(["1", "\\(8+5\\)"])];
        break;
      case "Dreisatz":
        b.header = true;
        b.rows = [
          row(["Anteil", "Betrag", "Rechnung"]),
          row(["100 %", "329 €", "↓ \\(:100\\)"]),
          row(["1 %", "3,29 €", "↓ \\(\\cdot41\\)"]),
          row(["41 %", "134,89 €", ""]),
        ];
        break;
      case "Generator":
        Object.assign(b, {
          grade: "klasse5",
          mode: "default",
          type: getTaskTypesForGrade("default", "klasse5")[0],
          count: 1,
          detail: true,
          live: true,
          seed: seed(),
          label: "Übung",
        });
        break;
      case "Formel":
        b.text = "\\[A=a\\cdot b\\]";
        break;
      case "Formelblock":
      case "Formelhilfe":
        b.text =
          "\\[\\begin{aligned}3x+6 &amp;= 18 \\\\ 3x &amp;=12 \\\\ x &amp;=4\\end{aligned}\\]";
        break;
      case "Bruchstreifen":
      case "Bruchbild":
        Object.assign(b, { model: "streifen", n: 3, d: 4 });
        if (kind === "Bruchstreifen") b.text = "\\(\\frac34\\)";
        break;
      case "Schriftlich":
        Object.assign(b, { operation: "mul", a: 6.71, b: 4 });
        break;
      case "Übungsreihe":
        b.kinds = ["add", "subtract"];
        break;
      case "Kegel":
        b.view = "schraegbild";
        break;
      case "Kegelaufgabe":
        b.text = "Berechne das Volumen eines Kreiskegels mit";
        break;
      case "Lösung":
        b.label = "Lösung";
        break;
      case "Link":
        b.url = "../visualisierung/tools/Bruchlabor.html";
        b.height = 540;
        b.focus = true;
        break;
      case "Tafel":
      case "Karo":
        b.rows = 12;
        b.size = kind === "Karo" ? 36 : 0;
        break;
    }
    return b;
  }
  const page = () => ({ title: "", blocks: [] });
  const fresh = () => ({
    title: "Meine Präsentation",
    id: uid(),
    start: "1",
    pages: [page()],
  });
  const rootStyle = getComputedStyle(document.documentElement);
  const standard = { colors: {}, type: {} };
  for (const key of Object.keys(Projekt.typography)) {
    const size = parseFloat(
      rootStyle.getPropertyValue("--typ-" + key + "-size"),
    );
    const weight = Number(
      rootStyle.getPropertyValue("--typ-" + key + "-weight"),
    );
    if (key === "inlineMath" && size) standard.type[key] = { size };
    else if (weight && (size || key === "text"))
      standard.type[key] = { size: size || null, weight };
  }
  for (const key of Object.keys(Baukasten.palette)) {
    const color = rootStyle.getPropertyValue("--unterricht-" + key).trim();
    if (color) standard.colors[key] = color;
  }
  const appliedStandard = add(document.head, "style");
  let project = fresh(),
    pi = 0,
    bi = -1,
    folder,
    dirty = false,
    timer,
    insert,
    revision = 0;
  const current = () => project.pages[pi];
  const numbering = (i) => Baukasten.numbering(project, i);
  const status = (text) => ($("status").textContent = text);
  function changed() {
    dirty = true;
    revision++;
    status("Ungespeicherte Änderungen");
    outline();
    clearTimeout(timer);
    timer = setTimeout(preview, 350);
  }
  function focusBlock(scroll = true) {
    $("canvas").contentWindow.postMessage({ focusBlock: bi, scroll }, "*");
  }
  function preview() {
    clearTimeout(timer);
    $("canvas").srcdoc = Projekt.html(
      {
        ...project,
        ...standard,
        previewPageIndex: pi,
        previewExampleNumber: Baukasten.exampleNumber(project, pi),
        pages: [{ ...current(), number: numbering(pi) }],
      },
      true,
    );
  }
  function findBoard(list, id) {
    for (const b of list) {
      if (b.id === id) return b;
      const match = findBoard(
        [...(b.columns?.flat() || []), ...(b.solutionBlocks || [])],
        id,
      );
      if (match) return match;
    }
  }
  window.addEventListener("message", (e) => {
    if (e.source !== $("canvas").contentWindow || !e.data) return;
    if (e.data.ready) focusBlock();
    if (e.data.editSectionTitle) {
      if (bi !== -1) select(pi, -1);
      const title = $("sectionTitle");
      title.focus();
      title.setSelectionRange(title.value.length, title.value.length);
    }
    if (e.data.image instanceof File) {
      const { index, column, image: file } = e.data;
      const target = current().blocks[index];
      if (!target) return;
      if (target.kind === "Bild")
        loadImage(target, file, () => select(pi, index));
      else if (target.columns?.[column]) {
        const list = target.columns[column];
        const slot =
          list[e.data.replace] ||
          list.find((item) => item.kind === "Bild" && !item.src);
        const item = slot?.kind === "Bild" ? slot : make("Bild");
        loadImage(item, file, () => {
          if (!list.includes(item)) list.push(item);
          select(pi, index);
        });
      }
    }
    if (Number.isInteger(e.data.select) && current().blocks[e.data.select]) {
      if (bi !== e.data.select) select(pi, e.data.select);
      const block = current().blocks[bi];
      focusContent(block.items?.[e.data.item] || block);
    }
    if (e.data.board) {
      const b = findBoard(current().blocks, e.data.board);
      if (!b) return;
      Object.assign(b, e.data.state);
      dirty = true;
      revision++;
      status("Ungespeicherte Änderungen an der Tafel");
      for (const field of document.querySelectorAll("[data-board]"))
        if (field.dataset.board === b.id) field.value = b[field.name];
    }
  });
  function add(parent, tag, cls, text) {
    const el = node(tag, cls, text);
    parent.append(el);
    return el;
  }
  function button(parent, title, action, hint) {
    const btn = add(parent, "button", "", title);
    btn.onclick = action;
    if (hint) btn.title = btn.ariaLabel = hint;
    return btn;
  }
  function field(
    parent,
    obj,
    key,
    title,
    options,
    refresh = false,
    onChange = changed,
  ) {
    const label = add(parent, "label", "", title);
    const select =
      options && typeof options === "object" && !Array.isArray(options);
    const input = add(label, select ? "select" : "input");
    if (select)
      for (const [value, name] of Object.entries(options))
        input.add(new Option(name, value));
    else if (Array.isArray(options)) {
      input.type = "number";
      [input.min, input.max, input.step] = [
        ...options.slice(0, 2),
        options[2] || 1,
      ];
    } else if (options) input.type = options;
    const check = options === "checkbox";
    if (check) input.checked = !!obj[key];
    else input.value = obj[key] ?? "";
    if (["size", "rows"].includes(key)) {
      input.dataset.board = obj.id;
      input.name = key;
    }
    input.oninput = () => {
      if (
        input.type === "number" &&
        (!input.validity.valid || input.value === "")
      )
        return;
      obj[key] = check
        ? input.checked
        : input.type === "number"
          ? +input.value
          : input.value;
      if (refresh) {
        if (typeof refresh === "function") refresh();
        inspector();
      }
      onChange();
    };
    if (input.type === "number")
      input.onchange = () => (input.value = obj[key] ?? "");
    return input;
  }
  const options = (list) => Object.fromEntries(list.map((x) => [x, x]));
  async function saveSettings(update) {
    const dialog = $("typeDialog");
    const message = $("typeStatus");
    const save = $("saveType");
    save.disabled = true;
    try {
      if (!folder) await choose();
      if (!folder) {
        message.textContent = $("status").textContent;
        return;
      }
      const css = await Projekt.saveStandard(folder, {
        ...standard,
        ...update,
      });
      Object.assign(standard, update);
      appliedStandard.textContent = css;
      dialog.close();
      preview();
      status("Standard für alle Unterrichtspräsentationen gespeichert.");
    } catch (error) {
      if (error.name !== "AbortError") message.textContent = error.message;
    } finally {
      save.disabled = false;
    }
  }
  const roleColors = {
    text: "ink",
    title: "rot",
    section: "gruen",
    subtitle: "zwischen",
    example: "accent",
    note: "rot",
    definition: "rot",
    warning: "orange",
    exercise: "accent",
    header: "accent",
    solution: "accent",
    summary: "accent",
  };
  function typeFields(values) {
    const fields = $("typeFields");
    fields.replaceChildren();
    const defaults = add(fields, "span", "palette-defaults");
    defaults.hidden = true;
    const defaultStyle = getComputedStyle(defaults);
    const colors = { ...values.colors };
    const type = structuredClone(values.type || {});
    const used = new Set(Object.values(roleColors));
    function colorField(key, title) {
      const cell = add(fields, "div", "color-cell");
      if (!key) return;
      const preset = defaultStyle.getPropertyValue("--" + key).trim();
      const input = add(cell, "input");
      input.type = "color";
      input.dataset.color = key;
      input.ariaLabel = title + " · Farbe";
      input.title = Baukasten.palette[key];
      input.value = colors[key] || preset;
      function update(value) {
        colors[key] = value;
        for (const other of fields.querySelectorAll(
          '[data-color="' + key + '"]',
        ))
          other.value = value;
      }
      input.oninput = () => update(input.value);
      button(cell, "↺", () => update(preset), "Standardfarbe").type = "button";
    }
    function row(key) {
      const [title, size, weight] = Projekt.typography[key];
      const base = key === "text";
      const unit = base ? "px" : "%";
      add(fields, "span", "", title);
      colorField(roleColors[key], title);
      const label = add(fields, "label");
      function input(parent, property, description, fallback, min, max) {
        const control = add(parent, "input");
        control.type = "number";
        control.name = key + "-" + property;
        control.ariaLabel = title + " · " + description;
        control.min = min;
        control.max = max;
        control.required = !base || property !== "size";
        control.placeholder = "Auto";
        control.value =
          type[key]?.[property] ?? (control.required ? fallback : "");
        control.oninput = () => {
          type[key] ??= { size: base ? null : size, weight };
          type[key][property] =
            control.value === "" ? null : control.valueAsNumber;
        };
      }
      input(
        label,
        "size",
        "Größe in " + unit,
        size,
        base ? 12 : 25,
        base ? 100 : 300,
      );
      label.append(" " + unit);
      if (weight === null) add(fields, "span");
      else input(fields, "weight", "Schriftgewicht", weight, 200, 900);
    }
    for (const key of Object.keys(roleColors)) row(key);
    add(fields, "strong", "group-title", "Nur Typografie");
    for (const key of Object.keys(Projekt.typography))
      if (!roleColors[key]) row(key);
    add(fields, "strong", "group-title", "Nur Farbe");
    for (const [key, title] of Object.entries(Baukasten.palette)) {
      if (used.has(key)) continue;
      add(fields, "span", "", title);
      colorField(key, title);
      add(fields, "span");
      add(fields, "span");
    }
    fields.scrollTop = 0;
    $("typeForm").onsubmit = (event) => {
      event.preventDefault();
      saveSettings(structuredClone({ type, colors }));
    };
  }
  $("openTypography").onclick = () => {
    typeFields(standard);
    $("typeStatus").textContent = "";
    $("typeDialog").showModal();
  };
  $("typeDefaults").onclick = () => typeFields({});
  function edit(parent, obj, key, title, toolbarParent) {
    const editor = add(parent, "div", "editor");
    if (!toolbarParent) add(editor, "strong", "", title);
    const box = add(editor, "div", "edit");
    const formatting = add(toolbarParent || editor, "div", "formatting");
    const tools = add(formatting, "div", "tools format");
    const more = add(formatting, "div", "tools extra-format");
    const expand = button(
      tools,
      "•••",
      () => {
        more.hidden = !more.hidden;
        expand.setAttribute("aria-expanded", !more.hidden);
      },
      "Weitere Formatierungen",
    );
    expand.onmousedown = (e) => e.preventDefault();
    more.hidden = true;
    box.contentEditable = true;
    box.ariaLabel = title;
    box.innerHTML = rich(obj[key]);
    let activeColor;
    box.oninput = () => {
      if (activeColor) {
        for (const font of box.querySelectorAll("font[color]")) {
          if (font.color.toLowerCase() !== activeColor.value) continue;
          font.style.color = activeColor.css;
          font.removeAttribute("color");
        }
      }
      obj[key] = rich(box.innerHTML);
      changed();
    };
    box.onpaste = (e) => {
      e.preventDefault();
      document.execCommand(
        "insertText",
        false,
        e.clipboardData.getData("text/plain"),
      );
    };
    box.ondrop = (e) => e.preventDefault();
    let range;
    function remember() {
      const sel = getSelection();
      if (sel.rangeCount && box.contains(sel.anchorNode))
        range = sel.getRangeAt(0).cloneRange();
    }
    box.onkeyup = box.onmouseup = box.onblur = remember;
    function run(command, value) {
      box.focus();
      if (range && box.contains(range.commonAncestorContainer)) {
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
      document.execCommand(command, false, value);
      remember();
      box.oninput();
    }
    for (const [label, cmd, hint] of [
      ["F", "bold", "Fett"],
      ["K", "italic", "Kursiv"],
      ["U", "underline", "Unterstreichen"],
      ["Markieren", "hiliteColor", "Markieren"],
      ["×", "removeFormat", "Format entfernen"],
    ]) {
      button(
        label === "×" ? more : tools,
        label,
        () => run(cmd, rootStyle.getPropertyValue("--marker").trim()),
        hint,
      ).onmousedown = (e) => e.preventDefault();
    }
    const colors = add(formatting, "div", "tools text-colors");
    function chooseColor(value, control, css = value) {
      activeColor = { value: value.toLowerCase(), css };
      run("foreColor", value);
      for (const option of colors.children)
        option.classList.toggle("selected-color", option === control);
    }
    for (const [key, name] of Object.entries({
      rot: "Rot",
      schwarz: "Schwarz",
      frei: "Freie Farbe",
      accent: "Blau",
      gruen: "Grün",
    })) {
      if (key === "frei") {
        const picker = add(colors, "input");
        picker.type = "color";
        picker.title = picker.ariaLabel = name;
        picker.value = "#7030a0";
        picker.onchange = () => chooseColor(picker.value, picker);
        continue;
      }
      const swatch = button(
        colors,
        "",
        () =>
          chooseColor(
            rootStyle.getPropertyValue("--" + key).trim(),
            swatch,
            "var(--" + key + ")",
          ),
        name,
      );
      swatch.style.setProperty("--swatch", "var(--" + key + ")");
      swatch.classList.toggle("selected-color", key === "schwarz");
      swatch.onmousedown = (event) => {
        event.preventDefault();
        remember();
      };
    }
    tools.append(expand);
    button(more, "Lücke", () =>
      run("insertHTML", '<span class="luecke">&nbsp;</span>&nbsp;'),
    ).onmousedown = (e) => e.preventDefault();
    return box;
  }
  function stepField(parent, b) {
    const input = field(parent, b, "step", "Einblenden", [0, 999]);
    input.placeholder = "Auto";
    input.title = "Leer = automatisch, 0 = sofort, gleiche Zahl = gleichzeitig";
    input.onchange = () => {
      if (input.value === "" && input.validity.valid) {
        delete b.step;
        changed();
      }
      input.value = b.step ?? "";
    };
  }
  function phase(parent, b, includeStep = true) {
    if (includeStep) stepField(parent, b);
    field(parent, b, "effect", "Effekt", {
      "": "Einblenden",
      gleiten: "Gleiten",
      aufdecken: "Aufdecken",
      betonen: "Betonen",
      ohne: "Ohne",
    });
    field(parent, b, "scroll", "Erst beim Scrollen", "checkbox");
  }
  function clone(item) {
    const copy = structuredClone(item);
    function ids(obj) {
      if (!obj || typeof obj !== "object") return;
      if (obj.id) obj.id = uid();
      Object.values(obj).forEach(ids);
    }
    ids(copy);
    return copy;
  }
  function actions(parent, list, i, done) {
    function move(delta) {
      const [item] = list.splice(i, 1);
      list.splice(i + delta, 0, item);
      done(i + delta);
    }
    button(parent, "↑", () => move(-1), "Nach oben").disabled = i === 0;
    button(parent, "↓", () => move(1), "Nach unten").disabled =
      i === list.length - 1;
    button(
      parent,
      "⧉",
      () => {
        list.splice(i + 1, 0, clone(list[i]));
        done(i + 1);
      },
      "Duplizieren",
    );
    button(
      parent,
      "✕",
      () => {
        if (confirm("Eintrag entfernen?")) {
          list.splice(i, 1);
          done(Math.min(i, list.length - 1));
        }
      },
      "Entfernen",
    ).disabled = list === project.pages && list.length === 1;
  }
  const expanded = new WeakMap();
  const contentFields = new WeakMap();
  function group(parent, title, open = false, owner) {
    const box = add(parent, "details", "group");
    add(box, "summary", "", title);
    if (owner) {
      if (!expanded.has(owner)) expanded.set(owner, new Map());
      const states = expanded.get(owner);
      box.open = states.get(title) ?? open;
      box.ontoggle = () => {
        if (box.isConnected) states.set(title, box.open);
      };
    } else box.open = open;
    return box;
  }
  function nested(parent, list, title) {
    const wrap = add(parent, "div", "group");
    add(wrap, "strong", "", title);
    list.forEach((item, i) => {
      const part = group(wrap, caption(item.kind), list.length === 1, item);
      actions(add(part, "div", "tools"), list, i, () => {
        inspector();
        changed();
      });
      properties(part, item, true);
    });
    button(wrap, "＋ " + title, () => library(list));
  }
  async function loadImage(b, file, done) {
    if (!file) return;
    try {
      const src = await Projekt.readFile(file);
      if (!Baukasten.imageURL(src)) throw Error();
      const img = new Image();
      img.src = src;
      await img.decode();
      b.src = src;
      b.alt ||= file.name;
      done();
      changed();
    } catch {
      status("Bild nicht lesbar. Bitte PNG, JPEG, GIF, SVG oder WebP wählen.");
    }
  }
  function image(parent, b) {
    const file = add(parent, "input");
    file.type = "file";
    file.accept = "image/png,image/jpeg,image/gif,image/webp,image/svg+xml";
    file.hidden = true;
    const drop = button(parent, "Bild ablegen oder auswählen", () =>
      file.click(),
    );
    drop.className = "drop";
    if (Baukasten.imageURL(b.src)) add(drop, "img").src = b.src;
    const load = (file) => loadImage(b, file, inspector);
    file.onchange = () => load(file.files[0]);
    drop.ondragover = (e) => {
      e.preventDefault();
      drop.classList.add("over");
    };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => {
      e.preventDefault();
      load(e.dataTransfer.files[0]);
    };
    drop.onpaste = (e) => load(e.clipboardData.files[0]);
    field(parent, b, "caption", "Bildunterschrift");
    field(group(parent, "Bildbeschreibung"), b, "alt", "Alternativtext");
    field(parent, b, "scale", "Breite (%)", [5, 100]);
  }
  function generator(parent, b) {
    const types = () => getTaskTypesForGrade(b.mode, b.grade);
    function reset() {
      if (!types().includes(b.type)) b.type = types()[0];
      b.variant = "";
    }
    field(
      parent,
      b,
      "example",
      "Als Beispiel",
      "checkbox",
      () => (b.label = b.example ? "Beispiel" : "Übung"),
    );
    field(
      parent,
      b,
      "grade",
      "Klasse",
      Object.fromEntries(
        TASK_GRADES.map((k) => [
          k,
          k === "grundschule" ? "Grundschule" : k.slice(6),
        ]),
      ),
      reset,
    );
    field(
      parent,
      b,
      "mode",
      "Modus",
      { default: "Ohne Taschenrechner", calculator: "Mit Taschenrechner" },
      reset,
    );
    if (!types().length) {
      b.mode = "default";
      reset();
      inspector();
      return;
    }
    field(
      parent,
      b,
      "type",
      "Aufgabentyp",
      Object.fromEntries(types().map((k) => [k, getTaskTypeLabel(k)])),
      reset,
    );
    if (TASK_VARIANT_CHOICES[b.type])
      field(parent, b, "variant", "Variante", {
        "": "Zufällig",
        ...TASK_VARIANT_CHOICES[b.type],
      });
    field(parent, b, "count", "Anzahl", [1, 24]);
    const settings = group(parent, "Aufgaben & Lösungen", false, b);
    if (!b.example) field(settings, b, "label", "Beschriftung");
    field(settings, b, "detail", "Ausführliche Lösungen", "checkbox");

    field(settings, b, "fresh", "Beim Öffnen neu erzeugen", "checkbox");
    field(settings, b, "live", "Im Unterricht neu würfeln", "checkbox");
    button(parent, "↻ Andere Auswahl", () => {
      b.seed = seed();
      changed();
      preview();
    });
  }
  function listEditor(parent, b) {
    const list = add(parent, "div", "point-list");
    const controls = add(parent, "div", "point-controls");
    b.itemMode = Baukasten.itemMode(b);
    function refresh(index) {
      inspector();
      changed();
      focusContent(b.items[index]);
    }
    function insert(index, text = "") {
      b.items.splice(index, 0, { text });
      refresh(index);
    }
    b.items.forEach((item, index) => {
      const panel = add(controls, "div", "point-panel");
      panel.hidden = index !== 0;
      const box = edit(list, item, "text", "Punkt " + (index + 1), panel);
      contentFields.set(item, box);
      box.dataset.point = index + 1;
      box.title = "Enter für neuen Punkt, Umschalt+Enter für Zeilenumbruch";
      const pasteText = box.onpaste;
      box.onpaste = (event) => {
        const lines = event.clipboardData
          .getData("text/plain")
          .trimEnd()
          .split(/\r?\n/);
        if (lines.length < 2) return pasteText(event);
        event.preventDefault();
        document.execCommand("insertText", false, lines.shift());
        const items = lines.map((line) => {
          const span = node("span", "", line);
          return { text: span.innerHTML };
        });
        const replaceEmpty = b.items[index + 1]?.text === "" ? 1 : 0;
        b.items.splice(index + 1, replaceEmpty, ...items);
        refresh(index + items.length);
      };
      box.onfocus = () => {
        for (const other of controls.children) other.hidden = other !== panel;
      };
      box.onkeydown = (event) => {
        if (event.isComposing || event.shiftKey) return;
        if (event.key === "Backspace" && index && !box.textContent) {
          event.preventDefault();
          b.items.splice(index, 1);
          refresh(index - 1);
        }
        if (event.key !== "Enter") return;
        event.preventDefault();
        const range = getSelection().getRangeAt(0);
        range.deleteContents();
        range.setEnd(box, box.childNodes.length);
        const tail = document.createElement("div");
        tail.append(range.extractContents());
        item.text = rich(box.innerHTML);
        if (!tail.textContent && b.items[index + 1]?.text === "") {
          changed();
          focusContent(b.items[index + 1]);
        } else insert(index + 1, rich(tail.innerHTML));
      };
      const row = add(panel, "div", "tools");
      add(row, "span", "hint", "Punkt " + (index + 1));
      actions(row, b.items, index, refresh);
      if (b.itemMode === "manual") phase(panel, item);
    });
    button(parent, "＋ Punkt", () => insert(b.items.length));
    field(
      parent,
      b,
      "itemMode",
      "Listenpunkte",
      {
        each: "Nacheinander",
        together: "Gleichzeitig",
        manual: "Eigene Schritte",
      },
      true,
    );
  }
  function properties(parent, b, child = false) {
    const kind = b.kind;
    const types = variants[category(kind)];
    const advanced = group(parent, "Weitere Einstellungen", false, b);
    if (kind === "Titel" || kind === "Zwischenüberschrift") {
      field(
        parent,
        b,
        "kind",
        "Größe",
        {
          Titel: "Groß · Titel",
          Zwischenüberschrift: "Klein · Zwischenüberschrift",
        },
        true,
      );
    } else if (category(kind) === "Formel") {
      field(
        parent,
        b,
        "kind",
        "Darstellung",
        { Formel: "Formel", Formelblock: "Formelblock" },
        true,
      );
    } else if (types?.length > 1 && category(kind) !== "Bruchdarstellung") {
      const choice = { kind };
      field(advanced, choice, "kind", "Baustein wechseln", options(types), () =>
        switchVariant(b, choice.kind),
      );
    }
    const board = kind === "Tafel";
    if (kind === "Übung") {
      b.references ||= [];
      field(advanced, b, "refLayout", "Anordnung", {
        inline: "Neben Übung",
        below: "Unter Übung",
      });
      b.references.forEach((ref, i) => {
        const part = add(parent, "div", "reference");
        const refTools = group(advanced, "Auftrag " + (i + 1), false, ref);
        actions(add(refTools, "div", "tools"), b.references, i, () => {
          inspector();
          changed();
        });
        field(part, ref, "book", "Quelle").placeholder = "LB, AH, AB …";
        field(part, ref, "page", "Seite").placeholder = "13 f.";
        field(part, ref, "tasks", "Aufgaben").placeholder = "7 – 11, 14";
        field(refTools, ref, "step", "Schritt", [0, 999]);
      });
      button(parent, "＋ Buch / Heft / Blatt", () => {
        b.references.push({ book: b.references.length ? "AH" : "LB" });
        inspector();
        changed();
      });
    }
    switch (kind) {
      case "Rechenweg":
        field(parent, b, "label", "Beispiel");
        edit(parent, b, "given", "geg.");
        edit(parent, b, "wanted", "ges.");
        edit(parent, b, "calculation", "Lsg.");
        field(
          parent,
          b,
          "calcStep",
          "Schritt für Lösung · 0 = sofort",
          [0, 999],
        );
        break;
      case "Zwei Spalten": {
        const layout = { value: "" };
        const layouts = {
          "Bild/Text": "Bild links",
          "Text/Bild": "Bild rechts",
          "Bild/Bild": "Zwei Bilder",
        };
        field(
          parent,
          layout,
          "value",
          "Layout",
          {
            "": "Vorlage anwenden …",
            ...layouts,
          },
          () => {
            if (!layout.value) return;
            const kinds = layout.value.split("/");
            const [left, right] = b.columns;
            if (
              left[0]?.kind === kinds[1] &&
              right[0]?.kind === kinds[0] &&
              kinds[0] !== kinds[1]
            )
              b.columns.reverse();
            b.columns.forEach((column, i) => {
              const index = column.findIndex((item) => item.kind === kinds[i]);
              if (index < 0) column.unshift(make(kinds[i]));
              else if (index > 0) column.unshift(...column.splice(index, 1));
            });
          },
        );
        field(parent, b, "left", "Links (%)", [15, 81]);
        button(parent, "⇄ Seiten tauschen", () => {
          b.columns.reverse();
          inspector();
          changed();
        });
        nested(parent, b.columns[0], "Links");
        nested(parent, b.columns[1], "Rechts");
        break;
      }
      case "Bild":
        image(parent, b);
        break;
      case "Form":
        field(
          parent,
          b,
          "shape",
          "Form",
          options(["Rechteck", "Kreis", "Dreieck", "Pfeil", "Linie", "Radius"]),
          true,
        );
        field(parent, b, "width", "Breite (px)", [20, 1200]);
        field(parent, b, "caption", "Beschriftung");
        if (b.shape === "Radius") {
          field(parent, b, "radiusStep", "Schritt für Radius", [0, 999]);
        }
        break;
      case "Generator":
        generator(parent, b);
        break;
      case "Tabelle":
      case "Dreisatz":
        field(parent, b, "header", "Kopfzeile", "checkbox");
        button(parent, "＋ Spalte", () => {
          b.rows.forEach((r) => r.cells.push({}));
          inspector();
          changed();
        });
        button(parent, "− Spalte", () => {
          if (confirm("Letzte Spalte entfernen?")) {
            b.rows.forEach((r) => r.cells.pop());
            inspector();
            changed();
          }
        }).disabled = b.rows[0].cells.length === 1;
        b.rows.forEach((r, i) => {
          const part = group(parent, "Zeile " + (i + 1), i === 0, r);
          actions(add(part, "div", "tools"), b.rows, i, () => {
            inspector();
            changed();
          });
          if (b.rows.length === 1)
            part.querySelector(".tools button:last-child").disabled = true;
          r.cells.forEach((cell, j) => {
            edit(part, cell, "text", "Spalte " + (j + 1));
            edit(
              group(part, "Lösung", !!cell.solution),
              cell,
              "solution",
              "Antwort",
            );
          });
          phase(group(part, "Einblenden"), r);
        });
        button(parent, "＋ Zeile", () => {
          b.rows.push(row(b.rows[0].cells.map(() => "")));
          inspector();
          changed();
        });
        break;
      case "Liste":
      case "Arbeitsauftrag":
        listEditor(parent, b);
        break;
      case "Bruchbild":
      case "Bruchstreifen":
        const model = { value: kind === "Bruchstreifen" ? "label" : b.model };
        field(
          parent,
          model,
          "value",
          "Modell",
          {
            kreis: "Kreis",
            rechteck: "Rechteck",
            streifen: "Streifen",
            strecke: "Zahlenstrahl",
            label: "Bruchstreifen mit Beschriftung",
          },
          () => {
            b.kind = model.value === "label" ? "Bruchstreifen" : "Bruchbild";
            if (b.kind === "Bruchbild") b.model = model.value;
          },
        );
        if (kind === "Bruchstreifen") {
          edit(parent, b, "text", "Beschriftung");
        }
        field(parent, b, "n", "Zähler", [0, 100]);
        field(parent, b, "d", "Nenner", [1, 100]);
        break;
      case "Schriftlich":
        field(
          parent,
          b,
          "operation",
          "Rechenart",
          { mul: "Multiplikation", div: "Division" },
          true,
        );
        field(parent, b, "a", "Erste Zahl", [0, 999999, "any"]);
        field(parent, b, "b", "Zweite Zahl", [
          1,
          99999,
          b.operation === "div" ? 1 : "any",
        ]);
        break;
      case "Übungsreihe": {
        const fractions = group(parent, "Brüche", false, b),
          decimals = group(parent, "Dezimalzahlen & Mittelwert", false, b);
        add(parent, "p", "hint", b.kinds.length + " Rechenarten ausgewählt");
        for (const [key, name] of Object.entries({
          compare: "Vergleichen",
          expand: "Erweitern",
          reduce: "Kürzen",
          quantity: "Anteil",
          add: "Brüche +",
          subtract: "Brüche −",
          scale: "Brüche ·",
          share: "Brüche :",
          zehner: "Zehnerbruch",
          komma: "Dezimalzahl",
          runden: "Runden",
          plus: "Dezimal +",
          minus: "Dezimal −",
          mal: "Dezimal ·",
          geteilt: "Dezimal :",
          zehnmal: "Zehnerpotenz ·",
          zehntel: "Zehnerpotenz :",
          mittel: "Mittelwert",
        })) {
          const state = { on: b.kinds.includes(key) };
          field(
            [
              "compare",
              "expand",
              "reduce",
              "quantity",
              "add",
              "subtract",
              "scale",
              "share",
            ].includes(key)
              ? fractions
              : decimals,
            state,
            "on",
            name,
            "checkbox",
            () => {
              if (state.on) b.kinds.push(key);
              else if (b.kinds.length > 1)
                b.kinds = b.kinds.filter((x) => x !== key);
            },
          );
        }
        break;
      }
      case "Kegel":
        field(parent, b, "view", "Ansicht", {
          schraegbild: "Schrägbild",
          netz: "Netz",
          zweitafelbild: "Zweitafelbild",
        });
        break;
      case "Link":
        {
          const choices = Object.fromEntries(
            tools.map((name) => [
              "../visualisierung/tools/" + name + ".html",
              name,
            ]),
          );
          const selected = { url: choices[b.url] ? b.url : "" };
          field(
            parent,
            selected,
            "url",
            "Werkzeug",
            { "": "Eigene Adresse", ...choices },
            () => {
              b.url = selected.url;
              b.label = "";
            },
          );
          if (!selected.url)
            field(parent, b, "url", "Webadresse").placeholder = "https://…";
          field(advanced, b, "label", "Beschreibung");
          field(parent, b, "height", "Fensterhöhe (px)", [120, 3000]);
          field(advanced, b, "focus", "In Werkzeugansicht starten", "checkbox");
          const crop = group(parent, "Ausschnitt einstellen");
          for (const [key, name] of Object.entries({
            top: "Oben",
            left: "Links",
            right: "Rechts",
            bottom: "Unten",
          }))
            field(
              crop,
              b,
              key,
              name + " ausblenden (px)",
              [0, 5000],
            ).placeholder = "0";
          add(
            crop,
            "p",
            "hint",
            "Über ⤢ im Fenster wechselst du zur ganzen Seite und zurück. Fremde Seiten können das Einbetten sperren.",
          );
        }
        break;
      default:
        if (kind === "Merksatz") {
          b.label ??= "Merksatz";
          field(parent, b, "label", "Titel");
        } else if ("label" in b && kind !== "Beispiel")
          field(
            ["Tipp", "Formelhilfe"].includes(kind) ? parent : advanced,
            b,
            "label",
            "Beschriftung",
          );
        edit(
          kind === "Übung" && b.references.length
            ? group(parent, "Zusatztext", !!b.text, b)
            : parent,
          b,
          "text",
          board ? "Vorgabe" : kind === "Übung" ? "Zusatztext" : "Inhalt",
        );
    }
    const fields = [
      ...parent.querySelectorAll(".edit, input, select, textarea"),
    ].filter((input) => {
      const closed = input.closest("details:not([open])");
      return (
        !advanced.contains(input) &&
        !input.disabled &&
        (!closed || closed === parent || !parent.contains(closed))
      );
    });
    contentFields.set(
      b,
      fields.find((input) => input.isContentEditable) || fields[0],
    );
    if (!child) stepField(parent, b);
    const solution = group(
      parent,
      b.solution || b.solutionBlocks?.length
        ? "Lösung bearbeiten"
        : "Lösung ergänzen",
      false,
      b,
    );
    edit(solution, b, "solution", "Lösungstext");
    nested(solution, (b.solutionBlocks ||= []), "Lösungsbaustein");
    field(advanced, b, "solutionLabel", "Lösungsknopf");
    const rowKey = Array.isArray(b.rows) ? "gridRows" : "rows";
    if (!board && kind !== "Karo")
      field(advanced, b, "grid", "Karo-Hintergrund", "checkbox", () => {
        b[rowKey] ||= 10;
        b.size ||= 36;
      });
    if (board || kind === "Karo" || b.grid) {
      field(parent, b, rowKey, "Karo-Zeilen", [1, 100]);
      field(parent, b, "size", board ? "Karo (px) · 0 = auto" : "Karo (px)", [
        board ? 0 : 4,
        100,
      ]);
      if (board)
        add(
          parent,
          "p",
          "hint",
          "Auf der Arbeitsfläche zeichnen. Für eine Gerade am Ende kurz gedrückt halten. In der Präsentation bleiben vier Stifte und Radierer.",
        );
      else
        add(
          parent,
          "p",
          "hint",
          "Festes Raster für die Schreibfunktion des Displays.",
        );
    }
    const phaseBox = group(advanced, "Einblenden & Effekte", false, b);
    phase(phaseBox, b, child);
    field(
      phaseBox,
      b,
      "hiddenAnswer",
      "Als Lösung aufdecken",
      "checkbox",
      true,
    );

    const style = group(parent, "Schrift & Ausrichtung", false, b);
    parent.append(advanced);
    field(style, b, "scaleText", "Schriftgröße (%)", [50, 250]).placeholder =
      "Auto";
    field(style, b, "align", "Ausrichtung", {
      "": "Standard",
      left: "Links",
      center: "Mitte",
      right: "Rechts",
    });
  }
  const mainNumberInput = $("mainNumber");
  mainNumberInput.oninput = () => {
    project.start = mainNumberInput.value;
    changed();
  };
  function syncMainNumber() {
    mainNumberInput.value = Baukasten.mainNumber(project) ?? "";
    mainNumberInput.readOnly =
      Baukasten.titleNumber(project.title) !== undefined;
    mainNumberInput.title = mainNumberInput.readOnly
      ? "Aus dem Präsentationstitel übernommen"
      : "";
  }
  function inspector() {
    const panel = $("inspector");
    panel.replaceChildren();
    const b = current().blocks[bi];
    if (!b) {
      add(panel, "h3", "", "Abschnitt bearbeiten");
      const label = add(panel, "label", "", "Überschrift");
      label.htmlFor = "sectionTitle";
      const row = add(panel, "div", "section-heading");
      const numberField = field(row, current(), "number", "");
      numberField.id = "sectionNumber";
      numberField.ariaLabel = "Abschnittsnummer";
      field(row, current(), "title", "").id = "sectionTitle";
      syncSectionNumber();
      button(panel, "＋ Baustein einfügen", () =>
        library(current().blocks),
      ).className = "primary";
      const section = group(
        panel,
        "Abschnitt gestalten",
        !!current().continuation,
        current(),
      );
      field(
        section,
        current(),
        "exercise",
        "Übungszeile statt Überschrift",
        "checkbox",
      );
      field(
        section,
        current(),
        "continuation",
        "Fortsetzung ohne Überschrift",
        "checkbox",
      );
      field(section, current(), "grid", "Karo-Hintergrund", "checkbox", true);
      if (current().grid) {
        current().rows ||= 12;
        current().size ||= 36;
        field(section, current(), "rows", "Mindestzeilen", [1, 100]);
        field(section, current(), "size", "Karo (px)", [4, 100]);
      }
    } else {
      const row = add(panel, "div", "row");
      add(row, "strong", "", caption(b.kind));
      actions(add(row, "div", "tools"), current().blocks, bi, (i) => {
        select(pi, i);
        changed();
      });
      properties(panel, b);
    }
  }
  function syncSectionNumber() {
    const input = $("sectionNumber");
    if (!input) return;
    const page = current();
    const prefix =
      page.exercise || page.continuation
        ? undefined
        : Baukasten.titleNumber(page.title);
    input.readOnly = prefix !== undefined;
    input.value = prefix ?? page.number ?? "";
    input.placeholder = numbering(pi);
  }
  function outline() {
    syncSectionNumber();
    $("outline").replaceChildren();
    $("blocks").replaceChildren();
    $("pageTools").replaceChildren();
    project.pages.forEach((p, i) =>
      button(
        $("outline"),
        p.exercise || p.continuation
          ? p.title
          : Baukasten.numberedTitle(numbering(i), p.title),
        () => select(i, -1),
      ).setAttribute("aria-pressed", pi === i),
    );
    actions($("pageTools"), project.pages, pi, (i) => {
      select(i, -1);
      changed();
    });
    Baukasten.sequence(current().blocks).forEach((b, i) => {
      const entry = button($("blocks"), "", () => {
        select(pi, i);
        focusContent(current().blocks[i]);
      });
      entry.dataset.kind = b.kind;
      entry.setAttribute("aria-pressed", bi === i);
      add(entry, "strong", "", caption(b.kind));
      if (b.step) add(entry, "span", "badge", b.step);
      const detail = summary(b);
      if (detail) add(entry, "span", "sample", detail);
      entry.title = [caption(b.kind), detail].filter(Boolean).join(" · ");
    });
  }
  function select(index, block) {
    const switched = pi !== index;
    pi = index;
    bi = block;
    outline();
    inspector();
    $("inspector").scrollTop = 0;
    if (switched) preview();
    else focusBlock();
  }
  function insertBlock(list, kind) {
    if (
      list === current().blocks &&
      !list.length &&
      (!current().title || current().title === "Neuer Abschnitt") &&
      ["Übung", "Übung · Buch & Heft"].includes(kind)
    ) {
      current().title = "Übung";
      current().continuation = true;
    }
    const block = make(kind);
    list.push(block);
    if (list === current().blocks) select(pi, list.length - 1);
    else inspector();
    changed();
    preview();
    $("library").close();
    focusContent(block);
  }
  function focusContent(block) {
    const input = contentFields.get(block);
    if (!input) return;
    for (
      let parent = input.parentElement;
      parent;
      parent = parent.parentElement
    ) {
      if (parent.tagName === "DETAILS") parent.open = true;
    }
    input.focus();
    if (input.isContentEditable)
      window.getSelection()?.collapse(input, input.childNodes.length);
  }
  const favoriteKey = "unterricht.favoriten";
  const available = new Set(Object.values(groups).flat());
  let favorites = new Set(defaultFavorites);
  try {
    const saved = JSON.parse(localStorage.getItem(favoriteKey));
    if (Array.isArray(saved))
      favorites = new Set(
        saved.map(normalizeKind).filter((kind) => available.has(kind)),
      );
  } catch {
    // Local file access can restrict browser storage.
  }
  function showFavorites() {
    $("quick").replaceChildren();
    for (const kind of favorites) {
      const title =
        kind === "Zwischenüberschrift"
          ? "Zwischen-Ü"
          : libraryNames[kind] || caption(kind);
      button($("quick"), title, () => insertBlock(current().blocks, kind));
    }
  }
  showFavorites();
  function library(list) {
    insert = (kind) => insertBlock(list, kind);
    $("search").value = "";
    $("search").oninput();
    $("library").showModal();
    $("library").scrollTop = 0;
    $("search").focus();
  }
  for (const [name, kinds] of Object.entries(groups)) {
    add($("choices"), "h3", "", name);
    for (const kind of kinds) {
      const title = libraryNames[kind] || caption(kind);
      const entry = add($("choices"), "span", "choice");
      entry.dataset.search = [
        name,
        title,
        kind,
        {
          Zwischenüberschrift: "Titel",
          Bruchbild: "Bruchstreifen",
          Formel: "Formelblock",
          "Zwei Spalten": "Bild links Bild rechts Zwei Bilder",
        }[kind],
      ]
        .join(" ")
        .toLowerCase();
      button(entry, title, () => insert(kind));
      const star = button(entry, "", () => {
        if (favorites.has(kind)) favorites.delete(kind);
        else favorites.add(kind);
        updateStar();
        showFavorites();
        try {
          localStorage.setItem(favoriteKey, JSON.stringify([...favorites]));
        } catch {
          status("Schnellauswahl gilt nur für diese Sitzung.");
        }
      });
      function updateStar() {
        const active = favorites.has(kind);
        star.className = "favorite";
        star.textContent = active ? "★" : "☆";
        star.setAttribute("aria-pressed", active);
        star.title = star.ariaLabel =
          title +
          (active
            ? " aus Schnellauswahl entfernen"
            : " zur Schnellauswahl hinzufügen");
      }
      updateStar();
    }
  }
  $("search").oninput = () => {
    const query = $("search").value.trim().toLowerCase();
    let heading;
    for (const el of $("choices").children) {
      if (el.tagName === "H3") {
        heading = el;
        heading.hidden = true;
      } else {
        el.hidden = !el.dataset.search.includes(query);
        if (!el.hidden) heading.hidden = false;
      }
    }
  };
  $("search").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      $("choices").querySelector(".choice:not([hidden]) button")?.click();
    }
  };
  $("add").onclick = () => library(current().blocks);
  $("addPage").onclick = () => {
    project.pages.push(page());
    select(project.pages.length - 1, -1);
    $("sectionTitle").focus();
    changed();
  };
  $("title").oninput = () => {
    project.title = $("title").value;
    syncMainNumber();
    changed();
  };
  $("play").onclick = () => {
    $("show").querySelector("iframe").srcdoc = Projekt.html(project);
    $("show").showModal();
  };
  $("show").onclose = () =>
    $("show").querySelector("iframe").removeAttribute("srcdoc");
  function normalizeKind(kind) {
    return kind === "Zwischen-Ü" ? "Zwischenüberschrift" : kind;
  }
  function reset(data) {
    function migrateBlock(block) {
      block.kind = normalizeKind(block.kind);
      if (block.kind === "Neun Felder") block.kind = "Tafel";
      block.columns?.flat().forEach(migrateBlock);
      block.solutionBlocks?.forEach(migrateBlock);
    }
    for (const page of data.pages) page.blocks.forEach(migrateBlock);
    project = data;
    dirty = false;
    $("title").value = project.title;
    syncMainNumber();
    select(0, -1);
    preview();
    status(
      "Speicherort für HTML und Bilder ist der Projektordner „unterricht“.",
    );
  }
  const discard = () =>
    !dirty || confirm("Ungespeicherte Änderungen verwerfen?");
  $("new").onclick = () => {
    if (discard()) reset(fresh());
  };
  $("open").onclick = () => {
    if (discard()) $("file").click();
  };
  $("file").onchange = async () => {
    const file = $("file").files[0];
    $("file").value = "";
    if (!file) return;
    try {
      reset(await Projekt.open(file, folder));
    } catch (error) {
      status(error.message);
    }
  };
  async function choose() {
    if (!window.showDirectoryPicker) {
      status(
        "Ordnerzugriff ist hier nicht verfügbar. HTML ↓ speichert inklusive Bildern.",
      );
      return;
    }
    const dir = await showDirectoryPicker({
      mode: "readwrite",
      id: "unterricht",
    });
    try {
      await dir.getFileHandle("unterricht.css");
      await dir.getFileHandle("entwurf.js");
    } catch {
      throw Error(
        "Bitte den Ordner „unterricht“ mit unterricht.css und entwurf.js wählen.",
      );
    }
    folder = dir;
    status("Ordner verbunden · " + dir.name);
  }
  function report(error) {
    if (error.name !== "AbortError") status(error.message);
  }
  $("folder").onclick = () => choose().catch(report);
  $("save").onclick = async () => {
    try {
      if (!folder) await choose();
      if (!folder) return;
      const version = revision;
      const name = await Projekt.save(folder, project);
      if (name && version === revision) {
        dirty = false;
        status("Gespeichert · " + name);
      }
    } catch (error) {
      report(error);
    }
  };
  $("download").onclick = () => {
    const a = node("a");
    a.href = URL.createObjectURL(
      new Blob([Projekt.html(project)], { type: "text/html" }),
    );
    a.download = "unterricht-" + project.title + ".html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    status("HTML mit Bildern im Ordner „unterricht“ ablegen.");
  };
  window.onbeforeunload = (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  reset(project);
})();
