// Gemeinsame Ausgabe für Arbeitsfläche und Unterricht.
const Baukasten = (() => {
  const palette = {
    rot: "Titel und Merksatz",
    rosa: "Merksatzfläche",
    gruen: "Überschrift",
    orange: "Warnung",
    gelb: "Warnfläche",
    accent: "Akzent und Lösungen",
    wash: "Beispiel und Übung",
    bg: "Hintergrund",
    paper: "Papier",
    ink: "Schrift",
    muted: "Nebeninfo",
    line: "Rahmen",
    streifen: "Bruchstreifen",
    karo: "Kästchen",
    hauptlinie: "Jede fünfte Linie",
  };
  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  // Projektdateien und eingefügte Formatierungen enthalten nur Textauszeichnungen.
  function rich(html) {
    const source = node("template");
    source.innerHTML = html || "";
    function copy(from, to) {
      for (const child of from.childNodes) {
        if (child.nodeType === 3) to.append(child.data);
        else if (
          /^(B|STRONG|EM|I|U|S|SUB|SUP|BR|DIV|P|SPAN|MARK|FONT)$/.test(
            child.nodeName,
          )
        ) {
          const el = node(child.nodeName === "FONT" ? "span" : child.localName);
          el.style.color =
            child.style.color || child.getAttribute("color") || "";
          el.style.backgroundColor = child.style.backgroundColor;
          if (child.className === "luecke") el.className = "luecke";
          copy(child, el);
          to.append(el);
        } else if (child.nodeType === 1) copy(child, to);
      }
    }
    const box = node("div");
    copy(source.content, box);
    return box.innerHTML;
  }
  const color = (x) => (/^#[a-f\d]{6}$/i.test(x) ? x : "");
  const number = (x, min, max) =>
    Math.min(max, Math.max(min, Number(x) || min));
  const imageURL = (src) =>
    /^(data:image\/(jpeg|png|gif|webp|svg\+xml);base64,|bilder-[\w-]+\/[\w.-]+$)/i.test(
      src,
    )
      ? src
      : "";
  function step(el, b) {
    if (+b.step > 0) el.dataset.step = +b.step;
    if (b.effect) el.dataset.effekt = b.effect;
    if (b.scroll) el.dataset.scroll = "";
    return el;
  }
  function answer(content, label) {
    const box = node("div");
    box.dataset.loesung = label || "";
    box.append(content);
    return box;
  }
  function table(b) {
    const table = node("table", b.kind === "Dreisatz" ? "dreisatz" : "");
    const body = table.createTBody();
    b.rows.forEach((row, i) => {
      const tr = (!i && b.header ? table.createTHead() : body).insertRow();
      step(tr, row);
      for (const cell of row.cells) {
        const td = node(!i && b.header ? "th" : "td");
        td.innerHTML = rich(cell.text);
        if (cell.solution) {
          const result = node("span");
          result.innerHTML = rich(cell.solution);
          td.append(answer(result));
        }
        tr.append(td);
      }
    });
    return table;
  }
  function shape(b) {
    const figure = node("figure", "designer-form");
    const paths = {
      Rechteck: '<rect x="6" y="6" width="228" height="128" rx="4"/>',
      Kreis: '<circle cx="120" cy="70" r="64"/>',
      Dreieck: '<path d="M120 6 L234 134 H6 Z"/>',
      Pfeil: '<path d="M6 52 H164 V10 L234 70 164 130 V88 H6 Z"/>',
      Linie: '<path d="M6 70 H234"/>',
      Radius: '<circle cx="120" cy="70" r="64"/><path d="M120 70 H184"/>',
    };
    figure.innerHTML =
      '<svg viewBox="0 0 240 140" stroke="currentColor" stroke-width="4" fill="none">' +
      (Object.hasOwn(paths, b.shape) ? paths[b.shape] : paths.Kreis) +
      "</svg>";
    const svg = figure.firstChild;
    svg.style.width = number(b.width, 20, 1200) + "px";
    svg.style.fill = color(b.fill) || "none";
    if (b.shape === "Radius") {
      svg.lastChild.setAttribute(
        "stroke",
        color(b.radiusColor) || "var(--accent)",
      );
      step(svg.lastChild, { step: b.radiusStep });
    }
    figure.append(node("figcaption", "", b.caption));
    return figure;
  }
  function tasks(b, editor) {
    const wrap = node("div", b.example ? "beispiel" : "uebung");
    wrap.append(node("b", "", b.label || getTaskTypeLabel(b.type)));
    const grid = node("div", b.count > 1 ? "aufgabenreihe" : "");
    const slots = Array.from({ length: number(b.count, 1, 24) }, (_, i) => {
      const cell = node("div", "generiert");
      const q = node("div"),
        a = node("div");
      q.dataset.frage = "";
      if (b.count > 1)
        cell.append(node("strong", "", String.fromCharCode(97 + i) + ")"));
      cell.append(q, answer(a, b.solutionLabel));
      grid.append(cell);
      return { q, a };
    });
    function fill(seed) {
      // Gleicher Startwert liefert in Vorschau und Unterricht dieselbe Auswahl.
      const random = Math.random;
      if (seed)
        Math.random = () =>
          (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      try {
        if (!isTaskTypeAvailable(b.type, b.mode, b.grade))
          throw Error("Aufgabentyp nicht verfügbar");
        const used = new Set();
        for (const { q, a } of slots) {
          let task;
          for (let i = 0; i < 15; i++) {
            task = createTask(b.type, Number(b.grade.slice(6)) || 5, {
              mode: b.mode,
              detailedSolutions: b.detail,
              allowRootAnswers: true,
              variant: TASK_VARIANT_CHOICES[b.type]?.[b.variant]
                ? b.variant
                : undefined,
            });
            if (!used.has(task.textDisplay)) break;
          }
          used.add(task.textDisplay);
          a.closest("[data-loesung]")
            .querySelector("button[aria-expanded=true]")
            ?.click();
          q.innerHTML = task.textDisplay || task.textPrint;
          a.innerHTML = task.solution;
        }
      } catch (error) {
        slots[0].q.textContent =
          "Aufgabe konnte nicht erzeugt werden. " + error.message;
      } finally {
        Math.random = random;
      }
    }
    fill(b.fresh && !editor ? 0 : b.seed);
    wrap.append(grid);
    if (b.live && !editor) {
      const btn = node("button", "", "↻ Neu generieren");
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          window.MathJax?.typesetClear?.([grid]);
          fill();
          await window.MathJax?.typesetPromise?.([grid]);
        } finally {
          btn.disabled = false;
        }
      };
      wrap.append(btn);
    }
    return wrap;
  }
  function embed(b) {
    const box = node("div", "webfenster");
    if (!/^(https?:\/\/|\.\.?\/)[^\s\\]+$/i.test(b.url)) {
      box.textContent = "Webadresse mit https:// eingeben.";
      return box;
    }
    let url;
    try {
      url = new URL(b.url, document.baseURI);
    } catch {
      box.textContent = "Ungültige Webadresse";
      return box;
    }
    const local = /^\.\.\/visualisierung\/tools\/[^/]+\.html(?:[?#]|$)/.test(
      b.url,
    );
    const frame = node("iframe");
    frame.title = b.label || "Interaktives Werkzeug";
    frame.referrerPolicy = "no-referrer";
    if (local)
      url.searchParams.set(
        "unterricht",
        b.focus === false ? "normal" : "fokus",
      );
    else
      frame.setAttribute(
        "sandbox",
        "allow-scripts allow-same-origin allow-forms allow-popups",
      );
    frame.src = url.href;
    const toggle = node("button", "", "⤢");
    let focus = b.focus !== false;
    box.style.height = number(b.height || 540, 120, 3000) + "px";
    function layout() {
      const [x, y, r, d] = ["left", "top", "right", "bottom"].map((k) =>
        focus ? number(b[k], 0, 5000) : 0,
      );
      Object.assign(frame.style, {
        left: -x + "px",
        top: -y + "px",
        width: "calc(100% + " + (x + r) + "px)",
        height: "calc(100% + " + (y + d) + "px)",
      });
      toggle.title = toggle.ariaLabel = focus
        ? "Ganze Seite anzeigen"
        : "Werkzeugansicht";
      toggle.setAttribute("aria-pressed", focus);
      toggle.textContent = focus ? "⤢" : "⤡";
      if (local)
        frame.contentWindow?.postMessage({ unterrichtFokus: focus }, "*");
    }
    toggle.onclick = () => {
      focus = !focus;
      layout();
    };
    frame.onload = layout;
    box.append(frame, toggle);
    layout();
    return box;
  }
  function block(b, editor = false) {
    let el = node("div");
    const text = rich(b.text);
    switch (b.kind) {
      case "Zwei Spalten":
        el.className = "spalten designer-spalten";
        el.style.setProperty("--links", number(b.left, 15, 81) + "%");
        for (const list of b.columns) {
          const col = node("div");
          for (const item of list) col.append(block(item, editor));
          el.append(col);
        }
        break;
      case "Bild": {
        el = node("figure", "designer-bild");
        const img = node("img");
        if (imageURL(b.src)) img.src = b.src;
        img.alt = b.alt || b.caption || "Bild";
        img.style.width = number(b.scale, 5, 100) + "%";
        el.append(img, node("figcaption", "", b.caption));
        break;
      }
      case "Form":
        el = shape(b);
        break;
      case "Generator":
        el = tasks(b, editor);
        break;
      case "Tafel":
      case "Neun Felder":
        el.dataset.tafel = b.kind === "Tafel" ? "" : "neun";
        el.dataset.zeilen = number(b.rows, 1, 100);
        if (+b.size) el.dataset.karo = number(b.size, 4, 100);
        if (!editor) el.dataset.basis = "";
        el.boardState = {
          ...b,
          images: (b.images || []).filter((img) => imageURL(img.src)),
        };
        el.innerHTML = '<div class="vorgabe">' + text + "</div>";
        if (editor) {
          el.className = "papier festes-raster";
          el.style.setProperty("--karo-px", (b.size || 22) + "px");
          el.style.setProperty("--zeilen", b.rows);
        }
        break;
      case "Karo":
        el.className = "papier festes-raster";
        el.style.setProperty("--karo-px", number(b.size, 4, 100) + "px");
        el.style.setProperty("--zeilen", number(b.rows, 1, 100));
        el.innerHTML = text;
        break;
      case "Liste":
      case "Arbeitsauftrag":
        el = b.kind === "Liste" ? node("ul") : node("div", "auftrag");
        for (const item of b.items) {
          const li = node(b.kind === "Liste" ? "li" : "span");
          li.innerHTML = rich(item.text);
          el.append(step(li, item));
        }
        break;
      case "Tabelle":
      case "Dreisatz":
        el = table(b);
        break;
      case "Tipp":
      case "Formelhilfe":
        el = node("details", b.kind === "Formelhilfe" ? "formelhilfe" : "");
        el.append(node("summary", "", b.label));
        el.insertAdjacentHTML("beforeend", text);
        break;
      case "Bruchstreifen": {
        const bar = node("div", "streifen");
        bar.style.setProperty("--teile", number(b.d, 1, 100));
        bar.style.setProperty("--anteil", number(b.n, 0, b.d));
        if (color(b.fill)) bar.style.setProperty("--streifen", b.fill);
        el.className = "zeile";
        el.innerHTML = "<span>" + text + "</span>";
        el.append(bar);
        break;
      }
      case "Bruchbild":
        el.dataset.bruchbild = [b.model, +b.n, +b.d].join(" ");
        break;
      case "Schriftlich":
        if (b.operation === "div" && (!Number.isInteger(b.b) || b.b < 1))
          el.textContent = "Als Divisor eine positive ganze Zahl wählen.";
        else el.dataset.schriftlich = [b.operation, +b.a, +b.b].join(" ");
        break;
      case "Übungsreihe":
        el.dataset.aufgabenreihe = b.kinds.join(" ");
        break;
      case "Kegel":
        el = node("figure");
        el.dataset.kegel = b.view;
        break;
      case "Kegelaufgabe":
        el.className = "beispiel";
        el.dataset.kegelaufgabe = "";
        el.innerHTML =
          text +
          " <b data-masse></b><div data-loesung><div data-rechnung></div></div><button data-neu>↻ Neue Aufgabe</button>";
        break;
      case "Link":
        el = embed(b);
        break;
      case "Rechenweg":
        el.className = "bsp-schema";
        el.append(node("u", "", b.label));
        for (const [name, value] of [
          ["geg.", b.given],
          ["ges.", b.wanted],
          ["Lsg.", b.calculation],
        ]) {
          const col = node("div");
          const body = node("div");
          body.innerHTML = rich(value);
          if (name === "Lsg.") step(body, { step: b.calcStep });
          col.append(node("u", "", name), body);
          el.append(col);
        }
        break;
      case "Übung": {
        el.className =
          "auftragszeile" + (b.refLayout === "below" ? " untereinander" : "");
        const content = node("div");
        for (const ref of b.references || []) {
          const source = [ref.book, ref.page ? "S. " + ref.page : ""]
            .filter(Boolean)
            .join(" ");
          content.append(
            step(
              node("div", "", [source, ref.tasks].filter(Boolean).join(" / ")),
              ref,
            ),
          );
        }
        content.insertAdjacentHTML("beforeend", text);
        el.append(node("span", "auftragslabel", b.label), content);
        break;
      }
      case "Beispiel":
        el.className = "beispiel";
        el.append(node("b", "", b.label));
        el.insertAdjacentHTML("beforeend", text);
        break;
      case "Zwischenüberschrift":
        el = node("h3");
        el.innerHTML = text;
        break;
      case "Lösung":
        el = answer(el, b.label);
        el.firstChild.innerHTML = text;
        break;
      default: {
        const styles = new Map([
          ["Definition", "definition"],
          ["Warnung", "warnung"],

          ["Formel", "formel"],
          ["Formelblock", "formelblock"],
        ]);
        el = node(
          b.kind === "Merksatz" ? "aside" : b.kind === "Titel" ? "h1" : "div",
          styles.get(b.kind),
        );
        if (b.label) el.append(node("b", "", b.label));
        el.insertAdjacentHTML("beforeend", text);
      }
    }
    el.style.color = color(b.color);
    el.style.backgroundColor = color(b.bg);
    el.style.borderColor = color(b.border);
    if (b.scaleText) el.style.fontSize = number(b.scaleText, 50, 250) + "%";
    if (b.align) el.style.textAlign = b.align;
    if (b.grid && b.kind !== "Karo") {
      const wrap = node("div", "papier festes-raster");
      wrap.style.setProperty("--karo-px", number(b.size, 4, 100) + "px");
      wrap.style.setProperty("--zeilen", number(b.gridRows ?? b.rows, 1, 100));
      wrap.append(el);
      el = wrap;
    }
    if (b.solution || b.solutionBlocks?.length) {
      const result = node("div");
      result.innerHTML = rich(b.solution);
      for (const item of b.solutionBlocks || [])
        result.append(block(item, editor));
      const wrapper = node("div");
      wrapper.append(el, answer(result, b.solutionLabel));
      el = wrapper;
    }
    if (b.hiddenAnswer) el = answer(el, b.solutionLabel);
    return step(el, b);
  }
  function numbering(project, i) {
    const page = project.pages[i];
    if (page.number) return page.number;
    if (project.style !== "folien") return project.start + "." + (i + 1);
    if (page.continuation || page.exercise) return "";
    const count = project.pages
      .slice(0, i + 1)
      .filter((p) => !p.continuation && !p.exercise).length;
    return project.start + "." + count;
  }
  return { node, rich, block, imageURL, palette, numbering };
})();
