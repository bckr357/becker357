(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const S = MTGSimilaritySolver,
    R = MTGSimilarityRenderer;
  const fmt = (x, n = 2) =>
    x.toLocaleString("de-DE", { maximumFractionDigits: n });
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const notes = {
    dreieck: [
      "Verdopple die Seiten. Was passiert mit Umfang und Fläche?",
      "Ziehe C am Original. Vergleiche die entsprechenden Seiten und Winkel.",
      "Alle Seiten und der Umfang ändern sich mit k. Die Winkel bleiben gleich. Weil Grundseite und Höhe mit k wachsen, ändert sich die Fläche mit k².",
    ],
    streckung: [
      "Wie liegen Z, A und A′ zueinander?",
      "Verändere k. Untersuche auch Werte unter 1.",
      "Jeder Bildpunkt liegt auf dem Strahl vom Zentrum Z durch den ursprünglichen Punkt. Für positive Faktoren gilt ZA′ = k · ZA. Bei k = 1 fallen die Figuren zusammen.",
    ],
    strahlensatz: [
      "Vergleiche die drei Verhältnisse. Was ändert sich ohne Parallelität?",
      "Ziehe A′ oder B′ auf dem Strahl. Löse dann die Bindung und verschiebe nur B′.",
      "Bei parallelen Verbindungsstrecken sind die Dreiecke ähnlich. Der 1. Strahlensatz liefert ZA′ : ZA = ZB′ : ZB. Nach dem 2. Strahlensatz gilt auch A′B′ : AB = ZA′ : ZA. Bei der Sanduhr liegen die Bildpunkte auf den Gegenstrahlen.",
    ],
    quadrat: [
      "Verdopple die Seitenlänge. Wie viele Originale passen in das Bild?",
      "Vergleiche auch eine Halbierung und eine Verdreifachung.",
      "Breite und Höhe ändern sich jeweils mit k. Damit gilt A′ = k² · A. Bei doppelter Seitenlänge passen 2 · 2 = 4 ursprüngliche Quadrate hinein.",
    ],
    wuerfel: [
      "Verdopple die Kantenlänge. Wie viele kleine Würfel passen in den großen?",
      "Zähle die Würfel einer Schicht und die Schichten.",
      "Länge, Breite und Höhe ändern sich jeweils mit k. Daher gilt V′ = k³ · V. Bei doppelter Kante sind es zwei Schichten mit je vier Würfeln, insgesamt acht.",
    ],
  };
  let type,
    calc = false,
    shown = false,
    state,
    drag,
    last;
  const ray = () => type === "strahlensatz" || type === "sanduhr";
  const meta = () => S.typen[type];
  const pressed = (id, on) => $(id).setAttribute("aria-pressed", on);
  const value = (id) => +$(id).value;
  function ranges() {
    const sliders = [];
    function range(key, label, min, max, step, unit = " cm") {
      sliders.push(
        `<label for="${key}">${label}<input type="range" id="${key}" min="${min}" max="${max}" step="${step}" value="${state[key]}"><output for="${key}" data-unit="${unit}"></output></label>`,
      );
    }
    if (ray()) {
      range("k", "ZA′ : ZA", type === "sanduhr" ? 0.5 : 1.2, 3, 0.1, "");
      if (!$("parallel").checked)
        range("kb", "ZB′ : ZB", type === "sanduhr" ? 0.5 : 1.2, 3, 0.1, "");
      range("angle", "Winkel bei Z", 25, 100, 1, "°");
      range("zb", "Strecke ZB", 2, 6, 0.5);
    } else {
      range("k", "Streckfaktor k", 0.5, 3, 0.1, "");
      if (type === "dreieck") {
        range("x", "Lage von C ab A", 0, 4, 0.2);
        range("h", "Höhe", 1.2, 3.6, 0.2);
      } else if (type === "streckung") range("a", "Abstand ZA", 1, 8, 0.5);
      else range("a", type === "wuerfel" ? "Kante a" : "Seite a", 1, 8, 0.5);
    }
    $("sliders").innerHTML = sliders.join("");
  }
  function experiment() {
    for (const el of $("sliders").querySelectorAll("input")) {
      state[el.id] = +el.value;
      el.nextElementSibling.value =
        fmt(+el.value) + el.nextElementSibling.dataset.unit;
    }
    const { k, x, h, a, angle } = state;
    let input = { a, k };
    if (type === "dreieck")
      input = { a: Math.hypot(4 - x, h), b: Math.hypot(x, h), c: 4, k };
    if (ray())
      input = {
        za: 4,
        za2: 4 * k,
        zb: state.zb,
        ab: Math.sqrt(
          16 + state.zb ** 2 - 8 * state.zb * Math.cos((angle * Math.PI) / 180),
        ),
      };
    const solution = S.berechne(type, input, { rundung: "exakt" });
    if (ray() && !$("parallel").checked) {
      const m = S.strahlen(
        solution.zeichnungsmasse,
        state.kb,
        type === "sanduhr",
      );
      return { ...solution, zeichnungsmasse: m };
    }
    return solution;
  }
  function compare(m) {
    const rows = [];
    const row = (name, a, b, factor, unit = " cm") =>
      rows.push([name, fmt(a) + unit, fmt(b) + unit, fmt(factor, 3)]);
    const k = m.k;
    let caption = "";
    if (ray()) {
      for (const [name, key] of [
        ["ZA → ZA′", "za"],
        ["ZB → ZB′", "zb"],
        ["AB → A′B′", "ab"],
      ])
        row(name, m[key], m[key + "2"], m[key + "2"] / m[key]);
      caption =
        Math.abs(m.za2 / m.za - m.zb2 / m.zb) < 1e-8
          ? "AB ∥ A′B′"
          : "AB ∦ A′B′";
    } else if (type === "dreieck") {
      for (const key of ["a", "b", "c"])
        row(key + " → " + key + "′", m[key], m["bild" + key.toUpperCase()], k);
      row("Umfang", m.umfang, m.bildUmfang, k);
      row("Fläche", m.flaeche, m.bildFlaeche, k * k, " cm²");
      const angles = ["a", "b", "c"].map((key, i) => {
        const b = m["bca"[i]],
          c = m["cab"[i]];
        return (
          "αβγ"[i] +
          " = " +
          "αβγ"[i] +
          "′ ≈ " +
          fmt(
            (Math.acos(
              clamp((b * b + c * c - m[key] ** 2) / (2 * b * c), -1, 1),
            ) *
              180) /
              Math.PI,
            1,
          ) +
          "°"
        );
      });
      caption = angles.join(" · ");
    } else if (type === "streckung") row("ZA → ZA′", m.a, m.bildA, k);
    else {
      row(type === "wuerfel" ? "Kante" : "Seite", m.a, m.bildA, k);
      if (type === "wuerfel")
        row("Volumen", m.volumen, m.bildVolumen, k ** 3, " cm³");
      else row("Fläche", m.flaeche, m.bildFlaeche, k * k, " cm²");
    }
    return (
      '<table><thead><tr><th>Größe</th><th class="original">Original</th><th class="image">Bild</th><th>Bild : Original</th></tr></thead><tbody>' +
      rows
        .map(
          ([name, a, b, q]) =>
            `<tr><th>${name}</th><td class="original">${a}</td><td class="image">${b}</td><td>${q}</td></tr>`,
        )
        .join("") +
      "</tbody></table>" +
      (caption ? "<p>" + caption + "</p>" : "")
    );
  }
  function task() {
    const input = Object.fromEntries(
      [...$("fields").querySelectorAll("input")].map((el) => [
        el.name,
        el.value,
      ]),
    );
    return S.berechne(type, input, {
      rundung: "exakt",
      loesungFuer: [$("target").value],
    });
  }
  function render() {
    $("error").hidden = true;
    $("steps").hidden = true;
    $("solve").textContent = shown ? "Lösung ausblenden" : "Lösung zeigen";
    try {
      const e = calc ? task() : experiment();
      $("drawing").innerHTML = R.zeichneAlsSvg(e, {
        ansicht: { breite: 640, hoehe: 400 },
        stil: { schriftgroesse: 21, linienbreite: 3 },
        zeige: { seiten: false },
      });
      if (calc) {
        const goal = e.groessen.find((g) => g.ziel);
        $("results").textContent =
          "Gesucht: " +
          meta().labels[goal.schluessel] +
          (shown ? " = " + goal.anzeige : "");
        if (shown) {
          $("steps").innerHTML = e.html;
          $("steps").hidden = false;
        }
      } else $("results").innerHTML = compare(e.zeichnungsmasse);
    } catch (error) {
      $("error").hidden = false;
      $("error").textContent = error.message;
      $("drawing").replaceChildren();
      $("results").replaceChildren();
    }
  }
  function fields(random = false) {
    const t = meta(),
      keys = t.varianten[value("variant")];
    const values = S.berechne(type, t.beispiel).zeichnungsmasse;
    let input = values;
    if (random) {
      const vorlage = geometrieAufgaben.aehnlichkeit.find(
        (v) => v.typ === type,
      );
      const task = generiereGeometrieAufgabe({
        dom: "aehnlichkeit",
        vorlage,
        solver: S,
        variante: keys,
        ziel: $("target").value,
        rundung: "exakt",
        letzte: last,
      });
      input = task.eingabe;
      last = task.kennung;
    }
    $("fields").innerHTML = keys
      .map(
        (k) =>
          `<label>${t.labels[k]}${k === "k" ? "" : " (cm)"}<input name="${k}" inputmode="decimal" value="${fmt(input[k], 6)}"></label>`,
      )
      .join("");
    const old = $("target").value;
    const goals = t.zeichenmasse.filter((k) => !keys.includes(k));
    $("target").replaceChildren(
      ...goals.map((k) => new Option(t.labels[k], k)),
    );
    if (goals.includes(old)) $("target").value = old;
    else if (type === "wuerfel") $("target").value = "bildVolumen";
    else if (type === "quadrat") $("target").value = "bildFlaeche";
    shown = false;
    render();
  }

  function select(next) {
    type = next;
    shown = false;
    drag = null;
    state = {
      k: ray() ? 1.8 : type === "dreieck" ? 1.5 : 2,
      a: 3,
      h: 3,
      x: 1.4,
      angle: 46,
      zb: 4.5,
      kb: 1.3,
    };
    const tab = ray() ? "strahlensatz" : type;
    for (const btn of $("topics").children)
      btn.setAttribute("aria-pressed", btn.dataset.type === tab);
    pressed("discover", !calc);
    pressed("calculate", calc);
    pressed("classic", type === "strahlensatz");
    pressed("hourglass", type === "sanduhr");
    $("shapes").hidden = !ray();
    $("binding").hidden = !ray();
    $("parallel").checked = true;
    $("exercise").hidden = !calc;
    $("explore").hidden = calc;
    $("drawing").classList.toggle("draggable", !calc && type === "dreieck");
    $("drawing").classList.toggle("rays", !calc && ray());
    $("solution").open = false;
    [
      $("prompt").textContent,
      $("guide").textContent,
      $("solution").querySelector("p").textContent,
    ] = notes[tab];
    $("legend").innerHTML = ray()
      ? "<b>Δ ZAB</b><b>Δ ZA′B′</b>"
      : "<b>Original</b><b>Bild</b>";
    if (calc) {
      const t = meta();
      $("variant").replaceChildren(
        ...t.varianten.map(
          (v, i) => new Option(v.map((k) => t.labels[k]).join(", "), i),
        ),
      );
      fields();
    } else {
      ranges();
      render();
    }
  }
  $("topics").onclick = (e) => {
    if (e.target.dataset.type) select(e.target.dataset.type);
  };
  $("discover").onclick = () => {
    calc = false;
    select(type);
  };
  $("calculate").onclick = () => {
    calc = true;
    select(type);
  };
  $("classic").onclick = () => select("strahlensatz");
  $("hourglass").onclick = () => select("sanduhr");
  $("reset").onclick = () => select(type);
  $("double").onclick = () => {
    $("k").value = 2;
    render();
  };
  $("parallel").onchange = () => {
    state.kb = state.k > 1.7 ? state.k - 0.5 : state.k + 0.5;
    ranges();
    render();
  };
  $("sliders").oninput = render;
  $("variant").onchange = () => fields();
  $("random").onclick = () => fields(true);
  $("fields").oninput = $("target").onchange = () => {
    shown = false;
    render();
  };
  $("solve").onclick = () => {
    shown = !shown;
    render();
  };
  const drawing = $("drawing");
  drawing.onpointerdown = (e) => {
    if (calc || drag) return;
    const name = e.target.dataset.punkt;
    const point = (name) =>
      drawing
        .querySelector('[data-punkt="' + name + '"]')
        .getBoundingClientRect();
    if (ray() && ["A′", "B′"].includes(name)) {
      const z = point("Z"),
        q = point(name);
      const key = name === "B′" && !$("parallel").checked ? "kb" : "k";
      const dx = q.left - z.left,
        dy = q.top - z.top;
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        key,
        dx,
        dy,
        start: value(key),
      };
      drawing.setPointerCapture(e.pointerId);
      return;
    }
    if (type !== "dreieck" || name !== "C") return;
    const unit = (point("B").left - point("A").left) / 4;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      start: state.x,
      h: state.h,
      unit,
    };
    drawing.setPointerCapture(e.pointerId);
  };
  drawing.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.key) {
      const { x, y, dx, dy, start, key } = drag;
      $(key).value =
        start *
        (1 +
          ((e.clientX - x) * dx + (e.clientY - y) * dy) / (dx * dx + dy * dy));
      render();
      return;
    }
    $("x").value = drag.start + (e.clientX - drag.x) / drag.unit;
    $("h").value = drag.h - (e.clientY - drag.y) / drag.unit;
    render();
  };
  drawing.onlostpointercapture = () => (drag = null);
  select("dreieck");
})();
