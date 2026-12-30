(() => {
  const $ = (id) => document.getElementById(id);
  const { node, rich } = Baukasten;
  const uid = () => crypto.randomUUID();
  const seed = () => Math.floor(Math.random() * 4294967294) + 1;
  const groups = {
    Unterricht: [
      "Übung",
      "Beispiel",
      "Definition",
      "Merksatz",
      "Warnung",
      "Rechenweg",
      "Arbeitsauftrag",
    ],
    "Text und Gliederung": [
      "Text",
      "Liste",
      "Titel",
      "Zwischenüberschrift",
      "Tipp",
      "Lösung",
      "Formelhilfe",
    ],
    "Layout und Medien": ["Bild", "Form", "Zwei Spalten", "Tabelle", "Link"],
    Mathematik: [
      "Generator",
      "Formel",
      "Formelblock",
      "Dreisatz",
      "Bruchbild",
      "Bruchstreifen",
      "Schriftlich",
      "Übungsreihe",
      "Kegel",
      "Kegelaufgabe",
    ],
    Schreiben: ["Tafel", "Karo", "Neun Felder"],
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
    Schreibfläche: ["Tafel", "Karo", "Neun Felder"],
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
      "Neun Felder": "Tafel · neun Felder",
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
      "color",
      "border",
      "bg",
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
            "b² + c² = a²<br>5² + 7² = a²<br>74 = a²<br>$a = \\sqrt{74}\\,\\mathrm{cm} \\approx 8{,}60\\,\\mathrm{cm}$",
          calcStep: 1,
        };
      case "Gleichung mit Umformungen":
        return {
          ...make("Beispiel"),
          text: "$3x+6=18$",
          solutionLabel: "Lsg.",
          solution:
            "$\\begin{aligned}3x+6 &amp;= 18 &amp;\\quad | -6 \\\\ 3x &amp;= 12 &amp;\\quad | :3 \\\\ x &amp;= 4\\end{aligned}$",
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
                    text: 'Ein <span style="color:#c00000">Term</span> ist eine Rechenaufgabe.',
                  },
                  {
                    text: 'Das Ergebnis heißt <span style="color:#c00000">Termwert</span>.',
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
          "<b>Gegeben</b> $b=5$ cm, $c=7$ cm, $\\alpha=90^\\circ$<br><b>Gesucht</b> Länge $a$";
        const result = make("Formelblock");
        result.text =
          "$\\begin{aligned}a^2 &amp;= 5^2+7^2 \\\\ a &amp;= \\sqrt{74}\\,\\mathrm{cm}\\end{aligned}$";
        result.hiddenAnswer = true;
        return {
          ...make("Zwei Spalten"),
          columns: [[prompt, make("Bild")], [result]],
        };
      }
      case "Bild links":
        return {
          ...make("Zwei Spalten"),
          columns: [[make("Bild")], [make("Text")]],
        };
      case "Bild rechts":
        return {
          ...make("Zwei Spalten"),
          columns: [[make("Text")], [make("Bild")]],
        };
      case "Zwei Bilder":
        return {
          ...make("Zwei Spalten"),
          columns: [[make("Bild")], [make("Bild")]],
        };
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
        b.items = [{ text: "Erster Punkt" }, { text: "Zweiter Punkt" }];
        break;
      case "Tabelle":
        b.header = true;
        b.rows = [row(["Nr.", "Aufgabe"]), row(["1", "$8+5$"])];
        break;
      case "Dreisatz":
        b.header = true;
        b.rows = [
          row(["Anteil", "Betrag", "Rechnung"]),
          row(["100 %", "329 €", "↓ $:100$"]),
          row(["1 %", "3,29 €", "↓ $\\cdot41$"]),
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
        b.text = "$A=a\\cdot b$";
        break;
      case "Formelblock":
      case "Formelhilfe":
        b.text =
          "$\\begin{aligned}3x+6 &amp;= 18 \\\\ 3x &amp;=12 \\\\ x &amp;=4\\end{aligned}$";
        break;
      case "Bruchstreifen":
      case "Bruchbild":
        Object.assign(b, { model: "streifen", n: 3, d: 4 });
        if (kind === "Bruchstreifen") b.text = "$\\frac34$";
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
      case "Neun Felder":
        b.rows = kind === "Neun Felder" ? 21 : 12;
        b.size = kind === "Karo" ? 36 : 0;
        break;
    }
    return b;
  }
  const page = () => ({ chapter: "", title: "Neuer Abschnitt", blocks: [] });
  const fresh = () => ({
    title: "Meine Präsentation",
    id: uid(),
    start: "1",
    style: "folien",
    pages: [page()],
  });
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
        previewPageIndex: pi,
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
    if (
      Number.isInteger(e.data.select) &&
      current().blocks[e.data.select] &&
      bi !== e.data.select
    )
      select(pi, e.data.select);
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
  function field(parent, obj, key, title, options, refresh = false) {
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
      changed();
    };
    if (input.type === "number")
      input.onchange = () => (input.value = obj[key] ?? "");
    return input;
  }
  const options = (list) => Object.fromEntries(list.map((x) => [x, x]));
  function color(parent, obj, key, title) {
    const input = field(parent, obj, key, title, "color");
    const preset = getComputedStyle(document.documentElement)
      .getPropertyValue("--" + key)
      .trim();
    input.value = obj[key] || preset || "#075bb9";
    button(
      input.parentNode,
      "↺",
      () => {
        delete obj[key];
        inspector();
        changed();
      },
      "Standardfarbe",
    );
  }
  function edit(parent, obj, key, title) {
    const editor = add(parent, "div", "editor");
    const heading = add(editor, "div", "row");
    add(heading, "strong", "", title);
    const tools = add(heading, "div", "tools format");
    const box = add(editor, "div", "edit");
    const more = add(editor, "div", "tools extra-format");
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
    box.oninput = () => {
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
      ["Markieren", "hiliteColor", "Gelb markieren"],
      ["×", "removeFormat", "Format entfernen"],
    ]) {
      button(
        ["K", "×"].includes(label) ? more : tools,
        label,
        () => run(cmd, "#ffe278"),
        hint,
      ).onmousedown = (e) => e.preventDefault();
    }
    button(
      tools,
      "Rot",
      () => run("foreColor", "#c00000"),
      "Rot hervorheben",
    ).onmousedown = (e) => e.preventDefault();
    for (const [title, cmd, value] of [
      ["Schriftfarbe", "foreColor", "#921c29"],
      ["Markerfarbe", "hiliteColor", "#ffde59"],
    ]) {
      const picker = add(more, "input");
      picker.type = "color";
      picker.title = picker.ariaLabel = title;
      picker.value = value;
      picker.onchange = () => run(cmd, picker.value);
    }
    tools.append(expand);
    button(more, "Lücke", () =>
      run("insertHTML", '<span class="luecke">&nbsp;</span>&nbsp;'),
    ).onmousedown = (e) => e.preventDefault();
  }
  function stepField(parent, b) {
    field(parent, b, "step", "Schritt", [0, 999]).placeholder = "Sofort";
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
    field(settings, b, "label", "Beschriftung");
    field(settings, b, "detail", "Ausführliche Lösungen", "checkbox");

    field(settings, b, "fresh", "Beim Öffnen neu erzeugen", "checkbox");
    field(settings, b, "live", "Im Unterricht neu würfeln", "checkbox");
    button(parent, "↻ Andere Auswahl", () => {
      b.seed = seed();
      changed();
      preview();
    });
  }
  function properties(parent, b, child = false) {
    const kind = b.kind;
    const types = variants[category(kind)];
    const advanced = group(parent, "Weitere Einstellungen", false, b);
    if (types?.length > 1) {
      const choice = { kind };
      field(advanced, choice, "kind", "Baustein wechseln", options(types), () =>
        switchVariant(b, choice.kind),
      );
    }
    const board = ["Tafel", "Neun Felder"].includes(kind);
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
      case "Zwei Spalten":
        field(parent, b, "left", "Links (%)", [15, 81]);
        button(parent, "⇄ Seiten tauschen", () => {
          b.columns.reverse();
          inspector();
          changed();
        });
        nested(parent, b.columns[0], "Links");
        nested(parent, b.columns[1], "Rechts");
        break;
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
        color(parent, b, "fill", "Füllung");
        color(parent, b, "color", "Kontur");
        if (b.shape === "Radius") {
          color(parent, b, "radiusColor", "Radius");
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
        b.items.forEach((item, i) => {
          const part = group(parent, "Punkt " + (i + 1), true, item);
          actions(add(part, "div", "tools"), b.items, i, () => {
            inspector();
            changed();
          });
          edit(part, item, "text", "Inhalt");
          phase(group(part, "Einblenden"), item);
        });
        button(parent, "＋ Punkt", () => {
          b.items.push({ text: "" });
          inspector();
          changed();
        });
        break;
      case "Bruchbild":
      case "Bruchstreifen":
        if (kind === "Bruchbild")
          field(parent, b, "model", "Modell", {
            kreis: "Kreis",
            rechteck: "Rechteck",
            streifen: "Streifen",
            strecke: "Zahlenstrahl",
          });
        else {
          edit(parent, b, "text", "Beschriftung");
          color(parent, b, "fill", "Füllung");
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
        if ("label" in b)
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

    const style = group(parent, "Farben & Schrift", false, b);
    parent.append(advanced);
    color(style, b, "color", "Schrift");
    color(style, b, "bg", "Fläche");
    color(style, b, "border", "Rahmen");
    field(style, b, "scaleText", "Schriftgröße (%)", [50, 250]).placeholder =
      "Auto";
    field(style, b, "align", "Ausrichtung", {
      "": "Standard",
      left: "Links",
      center: "Mitte",
      right: "Rechts",
    });
  }
  function inspector() {
    const panel = $("inspector");
    panel.replaceChildren();
    const b = current().blocks[bi];
    if (!b) {
      add(panel, "h3", "", "Abschnitt bearbeiten");
      field(panel, current(), "title", "Überschrift");
      field(panel, current(), "number", "Nummer").placeholder = numbering(pi);
      field(panel, current(), "chapter", "Kapitel");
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
      const theme = group(panel, "Präsentation gestalten", false, project);
      field(theme, project, "style", "Stil", {
        "": "Klassisch",
        folien: "PowerPoint-Vorlagen",
      });
      field(theme, project, "start", "Hauptnummer");
      const palette = group(theme, "Farbpalette", false, project);
      for (const [key, name] of Object.entries(Baukasten.palette))
        color(palette, (project.colors ||= {}), key, name);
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
  function outline() {
    $("outline").replaceChildren();
    $("blocks").replaceChildren();
    $("pageTools").replaceChildren();
    project.pages.forEach((p, i) =>
      button($("outline"), numbering(i) + "  " + p.title, () =>
        select(i, -1),
      ).setAttribute("aria-pressed", pi === i),
    );
    actions($("pageTools"), project.pages, pi, (i) => {
      select(i, -1);
      changed();
    });
    current().blocks.forEach((b, i) => {
      const entry = button($("blocks"), "", () => select(pi, i));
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
      current().title === "Neuer Abschnitt" &&
      ["Übung", "Übung · Buch & Heft"].includes(kind)
    ) {
      current().title = "Übung";
      current().continuation = true;
    }
    list.push(make(kind));
    if (list === current().blocks) select(pi, list.length - 1);
    else inspector();
    changed();
    preview();
    $("library").close();
  }
  for (const kind of ["Text", "Übung", "Bild", "Generator"])
    button($("quick"), kind, () => insertBlock(current().blocks, kind));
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
    kinds.forEach((kind) =>
      button($("choices"), caption(kind), () => insert(kind)),
    );
  }
  add($("choices"), "h3", "", "Vorlagen");
  for (const name of [
    "Übung · Buch & Heft",
    "Bsp. · geg. / ges. / Lsg.",
    "Merkhilfe rechts",
    "Gleichung mit Umformungen",
    "Bild links",
    "Bild rechts",
    "Zwei Bilder",
    "Rechenbeispiel",
  ])
    button($("choices"), name, () => insert(name));
  $("search").oninput = () => {
    const query = $("search").value.trim().toLowerCase();
    let heading;
    for (const el of $("choices").children) {
      if (el.tagName === "H3") {
        heading = el;
        heading.hidden = true;
      } else {
        el.hidden = !(heading.textContent + " " + el.textContent)
          .toLowerCase()
          .includes(query);
        if (!el.hidden) heading.hidden = false;
      }
    }
  };
  $("search").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      $("choices").querySelector("button:not([hidden])")?.click();
    }
  };
  $("add").onclick = () => library(current().blocks);
  $("addPage").onclick = () => {
    project.pages.push({ ...page(), chapter: current().chapter });
    select(project.pages.length - 1, -1);
    changed();
  };
  $("title").oninput = () => {
    project.title = $("title").value;
    changed();
  };
  $("play").onclick = () => {
    $("show").querySelector("iframe").srcdoc = Projekt.html(project);
    $("show").showModal();
  };
  $("show").onclose = () =>
    $("show").querySelector("iframe").removeAttribute("srcdoc");
  function reset(data) {
    project = data;
    dirty = false;
    $("title").value = project.title;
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
