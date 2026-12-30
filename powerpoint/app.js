(() => {
  const $ = (id) => document.getElementById(id);
  const catalog = window.MTGTaskTypes;
  const stories = window.MTGSachaufgaben.definitions;
  const grade = $("grade"),
    types = $("types"),
    variants = $("variants");
  const mode = () => ($("calculator").checked ? "calculator" : "default");
  let selected;

  function choice(parent, key, text, radio = false) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = radio ? "radio" : "checkbox";
    input.name = radio ? "type" : "variant";
    input.value = key;
    input.checked = radio ? key === selected : true;
    label.append(input, text);
    parent.append(label);
  }

  function list() {
    const keys = catalog.forGrade(mode(), grade.value);
    const groups = Object.entries(catalog.TOPICS).map(([id, name]) => [
      name,
      keys.filter((key) => catalog.definitions[key].topic === id),
    ]);
    for (const multi of [false, true]) {
      groups.push([
        multi ? "Sachaufgaben mit Teilaufgaben" : "Sachaufgaben",
        Object.keys(stories).filter(
          (key) =>
            stories[key].multi === multi &&
            catalog.isAvailable(stories[key].reference, "default", grade.value),
        ),
      ]);
    }
    const available = groups.flatMap(([, items]) => items);
    if (!available.includes(selected)) selected = available[0];
    types.replaceChildren();
    for (const [name, items] of groups) {
      if (!items.length) continue;
      const heading = document.createElement("h3");
      heading.className = "settings-type-heading";
      heading.textContent = name;
      types.append(heading);
      for (const key of items)
        choice(
          types,
          key,
          (stories[key] ?? catalog.definitions[key]).label,
          true,
        );
    }
    selectType(selected);
  }

  function selectType(key) {
    selected = key;
    variants.replaceChildren();
    for (const [id, label] of Object.entries(catalog.variantChoices[key] ?? {}))
      choice(variants, id, label);
    $("title").textContent =
      (stories[key] ?? catalog.definitions[key])?.label ??
      "Keine Aufgaben verfügbar";
    $("generate").disabled = !key;
    generate();
  }

  const mathPattern = /\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g;
  const { environment } = MTGPowerPointMath;
  const optimized = () => $("optimize").getAttribute("aria-pressed") === "true";

  function prepareMath(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest("svg,style,script")) continue;
      const clean = (body) =>
        MTGPowerPointMath.delimit(MTGPowerPointMath.clean(body), true);
      const raw = node.data.trim();
      if (
        environment.test(raw) ||
        (/^\\[a-zA-Z]+/.test(raw) && !/\\[()[\]]/.test(raw))
      ) {
        node.data = clean(raw);
      } else {
        node.data = node.data.replace(mathPattern, (_, display, inline) =>
          clean(display ?? inline),
        );
      }
    }
  }

  // Vor MathJax lesen, damit keine gerenderten Formelbestandteile im Text landen.
  function source(preview) {
    const root = preview.cloneNode(true);
    const graphic = root.querySelector("svg,img,canvas");
    root
      .querySelectorAll("svg,img,canvas,style,script")
      .forEach((el) => el.remove());
    root.querySelectorAll("br").forEach((el) => el.replaceWith("\n"));
    root.querySelectorAll("td,th").forEach((el) => el.after("\t"));
    root.querySelectorAll("tr,p,div,li").forEach((el) => el.after("\n"));
    const text = root.textContent
      .replace(/\u00a0/g, " ")
      .replace(/\n\s*\n/g, "\n")
      .trim();
    const formulas = [...text.matchAll(mathPattern)];
    const copyFormula = (full, display, inline) => {
      const body = (display ?? inline).trim();
      return optimized() && !environment.test(body) ? full : body;
    };
    const single = formulas.length === 1 && formulas[0][0] === text;
    return {
      value:
        optimized() || single ? text.replace(mathPattern, copyFormula) : text,
      formulas: single ? [] : formulas.map((match) => copyFormula(...match)),
      note: [
        graphic && "Grafiken nur in der Vorschau.",
        root.querySelector("table") && "Tabellen als Text ohne Formatierung.",
      ]
        .filter(Boolean)
        .join(" "),
    };
  }

  const drafts = new Map();
  function asMath(value, display = false) {
    if (!value.trim() || /\\[([]/.test(value)) return value;
    return display || environment.test(value.trim())
      ? "\\[" + value + "\\]"
      : "\\(" + value + "\\)";
  }

  function show(label, html, css) {
    const row = $("row").content.cloneNode(true);
    const preview = row.querySelector(".preview"),
      field = row.querySelector("textarea");
    preview.classList.add(css);
    const key = css === "math-a" ? css : $("format").value;
    const draftKey = key + ":" + optimized();
    const saved = drafts.get(draftKey) ?? drafts.get(key + ":false");
    if (saved !== undefined) {
      preview.textContent = saved;
      preview.classList.add("edited");
    } else preview.innerHTML = html;
    if (optimized() && !drafts.has(draftKey)) prepareMath(preview);
    if ($("format").value === "textDisplay") {
      const presentation = document.createElement("div");
      presentation.className = "presentation-view";
      const content = document.createElement("div");
      content.className = "content";
      if (selected === "schraegbild")
        content.classList.add("content--schraegbild");
      preview.replaceWith(presentation);
      presentation.append(content);
      content.append(preview);
    }
    let { value, note, formulas } = source(preview);
    const original = preview.textContent.trim();
    const isFormula =
      !formulas.length &&
      (/^\\[([]/.test(original) || environment.test(original));
    row.querySelector("h2").textContent = label;
    field.setAttribute("aria-label", label + " als LaTeX");
    field.value = value;
    field.rows = Math.min(20, Math.max(3, value.split("\n").length + 1));
    row.querySelector("small").textContent = note;
    const button = row.querySelector("button"),
      status = row.querySelector("span[role]");
    button.disabled = !value;
    const select = document.createElement("select");
    function updateChoices() {
      const index = select.selectedIndex;
      select.replaceChildren();
      select.hidden = !formulas.length;
      select.className = "settings-input";
      select.setAttribute("aria-label", label + " – Kopierbereich");
      select.add(new Option("Alles", value));
      formulas.forEach((formula, i) =>
        select.add(new Option("Formel " + (i + 1), formula)),
      );
      select.onchange = () => {
        field.value = select.value;
        button.disabled = !field.value;
        status.textContent = "";
      };
      select.selectedIndex = index > 0 && index <= formulas.length ? index : 0;
    }
    updateChoices();
    button.before(select);
    let timer;
    field.oninput = () => {
      status.textContent = "";
      button.disabled = !field.value;
      const index = select.selectedIndex;
      if (index > 0) {
        let current = 0;
        value = value.replace(mathPattern, (full) =>
          ++current === index
            ? asMath(field.value, full.startsWith("\\[")) || "\\(\\)"
            : full,
        );
      } else value = field.value;
      const text =
        isFormula ||
        environment.test(value.trim()) ||
        /^\\[a-zA-Z]+/.test(value.trim()) ||
        /[=^_]|^[\d\s+*/=().^-]+$/.test(value)
          ? asMath(value, original.startsWith("\\["))
          : value;
      drafts.set(draftKey, text);
      if (!optimized()) drafts.delete(key + ":true");
      const temp = document.createElement("div");
      temp.textContent = text;
      formulas = source(temp).formulas;
      updateChoices();
      clearTimeout(timer);
      timer = setTimeout(() => {
        rendering = rendering
          .then(async () => {
            if (!preview.isConnected) return;
            MathJax.typesetClear([preview]);
            preview.classList.add("edited");
            preview.textContent = text;
            await MathJax.typesetPromise([preview]);
          })
          .catch(report);
      }, 180);
    };
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(field.value);
        status.textContent = "Kopiert";
      } catch {
        field.focus();
        field.select();
        status.textContent = document.execCommand("copy")
          ? "Kopiert"
          : "Zum Kopieren Strg+C drücken.";
      }
    };
    $("output").append(row);
    return preview;
  }

  let rendering = Promise.resolve(MathJax.startup.promise);
  let task;
  function generate() {
    drafts.clear();
    task = null;
    $("error").hidden = true;
    $("output").replaceChildren();
    if (!selected) return;
    const checked = [...variants.querySelectorAll(":checked")];
    for (const input of variants.querySelectorAll("input"))
      input.disabled = checked.length === 1 && input.checked;
    try {
      const options = {
        mode: mode() === "default" ? "standard" : "calculator",
        detailedSolutions: true,
        allowRootAnswers: true,
      };
      if (checked.length < variants.childElementCount)
        options.variant = pick(checked).value;
      task = createTask(
        selected,
        Number(grade.value.replace("klasse", "")) || 5,
        options,
      );
      renderTask();
    } catch (error) {
      report(error);
    }
  }

  function renderTask() {
    if (!task) return;
    $("error").hidden = true;
    $("output").replaceChildren();
    try {
      const nodes = [
        show("Aufgabe", task[$("format").value] || task.textDisplay, "math-q"),
        show("Musterlösung", task.solution, "math-a"),
      ];
      rendering = rendering
        .then(async () => {
          if (!nodes[0].isConnected) return;
          MathJax.typesetClear();
          await MathJax.typesetPromise(nodes);
        })
        .catch(report);
    } catch (error) {
      report(error);
    }
  }

  function report(error) {
    console.error(error);
    $("error").hidden = false;
    $("error").textContent =
      "Darstellung fehlgeschlagen. Bitte erneut erzeugen.";
  }

  for (const key of catalog.GRADES)
    grade.add(
      new Option(key === "grundschule" ? "GS" : key.replace("klasse", ""), key),
    );
  grade.value = "klasse5";
  $("black").onclick = () => {
    const active = $("output").classList.toggle("black");
    $("black").setAttribute("aria-pressed", String(active));
  };
  $("size").oninput = () => {
    const size = $("size");
    if (size.value && size.validity.valid)
      $("output").style.setProperty("--preview-size", size.value + "px");
  };
  $("format").onchange = renderTask;
  $("optimize").onclick = () => {
    const indices = [...$("output").querySelectorAll("select")].map(
      (s) => s.selectedIndex,
    );
    $("optimize").setAttribute("aria-pressed", String(!optimized()));
    renderTask();
    $("output")
      .querySelectorAll("select")
      .forEach((select, i) => {
        if (indices[i] && indices[i] < select.length) {
          select.selectedIndex = indices[i];
          select.onchange();
        }
      });
  };
  grade.onchange = $("calculator").onchange = list;
  types.onchange = (event) => selectType(event.target.value);
  variants.onchange = $("generate").onclick = generate;
  list();
})();
