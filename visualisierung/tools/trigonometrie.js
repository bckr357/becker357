window.formulasReady.then(async () => {
  let formulaDocument;
  if (MathJax.version.startsWith("4.")) {
    try {
      await MathJax.loader.load("output/chtml");
      await MathJax.loader.load("[mathjax-stix2]/chtml");
      const { CHTML } = MathJax._.output.chtml_ts;
      const output = new CHTML(MathJax.config.chtml);
      formulaDocument = MathJax._.mathjax.mathjax.document(document, {
        ...MathJax.config.options,
        InputJax: MathJax.startup.input,
        OutputJax: output,
      });
      const stylesheet = await MathJax._.mathjax.mathjax.handleRetriesFor(() =>
        output.styleSheet(formulaDocument),
      );
      document.head.append(stylesheet);
    } catch (error) {
      console.warn("MathJax verwendet SVG für die Formeln.", error);
      formulaDocument = undefined;
    }
  }
  const $ = (s) => document.querySelector(s);
  const fmt = (n, d = 3) =>
    Number(n.toFixed(d)).toLocaleString("de-DE", { maximumFractionDigits: d });
  const rad = Math.PI / 180;
  const sign = (n, decimals) =>
    Math.abs(n - Number(n.toFixed(decimals))) < 1e-12 ? "=" : "≈";
  const legs = (angle, hypotenuse) => [
    hypotenuse * Math.sin(angle * rad),
    hypotenuse * Math.cos(angle * rad),
  ];
  const standard = legs(37, 5);
  let [a, b] = standard;
  let beta = false,
    page = 0,
    step = 0;
  const names = ["Gegenkathete", "Ankathete", "Hypotenuse"];
  const ratios = [
    ["sin", 0, 2],
    ["cos", 1, 2],
    ["tan", 0, 1],
  ];
  const color = (i, t) => `<b class="${"gah"[i]}">${t}</b>`;
  const tex = String.raw;
  function math(formula, i, j) {
    const box = formulaDocument
      ? formulaDocument.convert(formula, { display: false })
      : MathJax.tex2svg(formula, { display: false });
    if (i !== undefined) {
      for (const numerator of box.querySelectorAll("mjx-num")) {
        numerator.classList.add("gah"[i]);
      }
      for (const denominator of box.querySelectorAll("mjx-den")) {
        denominator.classList.add("gah"[j]);
      }
      for (const fraction of box.querySelectorAll('[data-mml-node="mfrac"]')) {
        fraction.children[0].classList.add("gah"[i]);
        fraction.children[1].classList.add("gah"[j]);
      }
    }
    return box.outerHTML;
  }
  const number = (n, decimals = 3) => fmt(n, decimals).replace(",", "{,}");
  function label(x, y, t, c = "", turn = 0) {
    if (!t) return "";
    const transform = `translate(${x} ${y}) rotate(${turn})`;
    if (formulaDocument) {
      return `<foreignObject class="${c}" transform="${transform}" x="-60" y="-14" width="120" height="28"><div class="drawing-label">${math(t)}</div></foreignObject>`;
    }
    const svg = MathJax.tex2svg(t, { display: true }).querySelector("svg");
    const width = parseFloat(svg.getAttribute("width")) * 7.5;
    const height = parseFloat(svg.getAttribute("height")) * 7.5;
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    svg.setAttribute("x", -width / 2);
    svg.setAttribute("y", -height / 2);
    return `<g class="${c}" transform="${transform}">${svg.outerHTML}</g>`;
  }
  function rightAngle(x, y, r, turn = 0) {
    return `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M${-r} 0 A${r} ${r} 0 0 1 0 ${-r}" stroke="currentColor" fill="none"/><circle cx="${-r * 0.41}" cy="${-r * 0.41}" r="${r * 0.13}" fill="currentColor"/></g>`;
  }
  const line = (x, y, u, v, c = "", dash = false) =>
    `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" class="${c}" stroke="currentColor" stroke-width="${dash ? 2 : 3}" stroke-dasharray="${dash ? "6 4" : "none"}"/>`;
  function sector(x, y, start, end, r, active = true) {
    const pt = (t) =>
      [x + r * Math.cos(t * rad), y + r * Math.sin(t * rad)].join(" ");
    return `<path d="M${x} ${y} L${pt(start)} A${r} ${r} 0 0 1 ${pt(end)} Z" fill="${active ? "var(--accent)" : "currentColor"}" fill-opacity=".16" stroke="${active ? "var(--accent)" : "currentColor"}"/>`;
  }
  function markedAngle(x, y, start, end, limit, symbol, active) {
    const half = ((end - start) * rad) / 2;
    const direction = ((start + end) * rad) / 2;
    const radius = Math.min(limit, Math.max(43, 13 / Math.sin(half) + 10));
    const distance = radius * 0.69;
    const size = Math.min(1, (distance * Math.sin(half)) / 8, radius / 34);
    const mark = symbol
      ? `<g transform="translate(${x + distance * Math.cos(direction)} ${y + distance * Math.sin(direction)}) scale(${size})">${label(0, 0, symbol)}</g>`
      : "";
    return sector(x, y, start, end, radius, active) + mark;
  }
  function triangle(k, alpha, c, lengthDecimals) {
    const mode = $("#labels").value;
    const side = (name, value) =>
      mode === "names"
        ? name
        : (mode === "both" ? name + "=" : "") +
          number(value * k, lengthDecimals);
    const scale = k * Math.min(196 / b, 178 / a),
      w = b * scale,
      h = a * scale;
    const x = 155 - w / 2,
      y = Math.max(70, 26 + (scale * a * 1.25) / k),
      u = x + w,
      v = y - h,
      q = Math.min(20, w * 0.32, h * 0.32),
      limit = Math.hypot(w, h) * 0.47;
    const named = mode !== "numbers";
    const g = beta ? "a" : "g",
      adj = beta ? "g" : "a";
    return `<svg viewBox="0 0 310 ${y + 37}" role="img" aria-label="Rechtwinkliges Dreieck mit Maßstab ${fmt(k)} zum Ausgangsdreieck">
${markedAngle(x, y, -alpha, 0, Math.min(w - q, limit), named ? "α" : "", !beta)}
${markedAngle(u, v, 90, 180 - alpha, Math.min(h - q, limit), named ? "β" : "", beta)}
${rightAngle(u, y, q)}
${line(x, y, u, v, "h")}${line(u, v, u, y, g)}${line(x, y, u, y, adj)}
${label(x - 12, y + 6, named ? "A" : "")}${label(u, v - 15, named ? "B" : "")}${label(u + 13, y + 6, named ? "C" : "")}
${label((x + u) / 2 - 15 * Math.sin(alpha * rad), (v + y) / 2 - 15 * Math.cos(alpha * rad), side("c", c), "h", -alpha)}
${label(u + (h < 70 ? 26 : 17), (v + y) / 2, side("a", a), g, -90)}
${label(155, y + 21, side("b", b), adj)}</svg>`;
  }
  function render() {
    const lengthDecimals = Number($("#precision").value);
    const ratioDecimals = lengthDecimals === 1 ? 4 : 2;
    const c = Math.hypot(a, b),
      alpha = Math.atan2(a, b) / rad,
      t = beta ? "β" : "α";
    const values = beta ? [b, a, c] : [a, b, c],
      letters = beta ? "bac" : "abc";
    $("#angle").value = alpha;
    for (const [id, n, active] of [
      ["α", alpha, !beta],
      ["β", 90 - alpha, beta],
    ]) {
      const el = $(id === "α" ? "#alpha" : "#beta");
      el.textContent = id + " = " + fmt(n, 2) + "°";
      el.setAttribute("aria-pressed", active);
    }
    const angle = beta ? "\\beta" : "\\alpha";
    $("#rules").innerHTML = ratios
      .map(([fn, i, j]) => {
        const fraction = (top, bottom) => tex`\dfrac{${top}}{${bottom}}`;
        return `<div class="card">${math("\\" + fn + tex` ${angle} = ${fraction(tex`\text{${names[i]}}`, tex`\text{${names[j]}}`)} = ${fraction(letters[i], letters[j])}`, i, j)}</div>`;
      })
      .join("");
    $("#roles").innerHTML =
      `Von ${t} aus liegt ${color(0, letters[0])} gegenüber und ${color(1, letters[1])} am Winkel an. Beim Winkelwechsel tauschen die Katheten ihre Rollen. ${color(2, "c")} liegt immer gegenüber dem rechten Winkel.`;
    const angles =
      $("#labels").value === "names"
        ? ""
        : math(
            tex`α=${number(+alpha.toFixed(2))}°\quad β=${number(+(90 - alpha).toFixed(2))}°\quad γ=90°`,
          );
    $("#examples").innerHTML = [0.75, 1, 1.25]
      .map((k) => {
        const rows = ratios
          .map(([fn, i, j]) => {
            const top = Number((values[i] * k).toFixed(lengthDecimals));
            const bottom = Number((values[j] * k).toFixed(lengthDecimals));
            const result =
              bottom === 0
                ? tex`\text{nicht definiert}`
                : number(top / bottom, ratioDecimals);
            const formula =
              "\\" +
              fn +
              tex` ${angle} = \dfrac{${number(top, lengthDecimals)}}{${number(bottom, lengthDecimals)}} = ${result}`;
            return `<p>${math(formula, i, j)}</p>`;
          })
          .join("");
        return `<article class="example card">${triangle(k, alpha, c, lengthDecimals)}<div>${angles ? `<div class="angles">${angles}</div>` : ""}${rows}</div></article>`;
      })
      .join("");
    $("#cancel").innerHTML = math(
      tex`\sin ${angle}=\dfrac{2\cdot ${letters[0]}}{2\cdot c}=\dfrac{${letters[0]}}{c}${sign(values[0] / c, ratioDecimals)}${number(values[0] / c, ratioDecimals)}`,
      0,
      2,
    );
  }
  function fields() {
    $("#error").textContent = "";
    const args = {
      SSS: ["a", "b", "c"],
      SWS: ["a", "γ", "b"],
      WSW: ["α", "c", "β"],
    }[$("form select").value];
    const alpha = Math.atan2(a, b) / rad;
    const vals = { a, b, c: Math.hypot(a, b), γ: 90, α: alpha, β: 90 - alpha };
    $("#fields").innerHTML = args
      .map(
        (key) =>
          `<label>${key}<input required type="number" step="any" name="${key}" value="${+vals[key].toFixed(9)}" ${key === "γ" ? "disabled" : ""}>${"abc".includes(key) ? "cm" : "°"}</label>`,
      )
      .join("");
  }
  $("form select").onchange = fields;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(
      [...new FormData(e.target)].map(([k, v]) => [k, Number(v)]),
    );
    const fail = (msg) => ($("#error").textContent = msg);
    if (Object.values(data).some((n) => !(n > 0)))
      return fail("Alle Angaben müssen positiv sein.");
    let { a: x, b: y, c } = data;
    if ("α" in data) {
      if (Math.abs(data.α + data.β - 90) > 1e-8)
        return fail("α und β müssen zusammen 90° ergeben.");
      x = c * Math.sin(data.α * rad);
      y = c * Math.cos(data.α * rad);
    } else if (c && Math.abs(Math.hypot(x, y) - c) > 1e-8 * c)
      return fail(
        "Für γ = 90° muss a² + b² = c² gelten. Beispiel: 3, 4 und 5.",
      );
    if (Math.min(x, y) < 0.001 || Math.hypot(x, y) > 10000)
      return fail(
        "Bitte wähle Katheten ab 0,001 cm und eine Hypotenuse bis 10 000 cm.",
      );
    a = x;
    b = y;
    render();
    fields();
  };
  $("#angle").oninput = (e) => {
    [a, b] = legs(Number(e.target.value), Math.hypot(a, b));
    render();
    fields();
  };
  $("#alpha").onclick = () => {
    beta = false;
    render();
  };
  $("#beta").onclick = () => {
    beta = true;
    render();
  };
  $("#labels").onchange = render;
  $("#precision").onchange = render;
  $("#random").onclick = () => {
    const angle = 15 + Math.floor(Math.random() * 61);
    const hypotenuse = 4 + Math.floor(Math.random() * 21);
    [a, b] = legs(angle, hypotenuse);
    render();
    fields();
  };
  $("#reset").onclick = () => {
    [a, b] = standard;
    beta = false;
    render();
    fields();
  };
  const sine = [
    [
      "Sinussatz",
      "Jede Seite gehört zum gegenüberliegenden Winkel. Wir zeigen, dass alle drei Quotienten gleich sind.",
      [tex`\dfrac{a}{\sin α} = \dfrac{b}{\sin β} = \dfrac{c}{\sin γ}`],
    ],
    [
      "Die Höhe auf c",
      "Fälle das Lot von C auf AB. In beiden rechtwinkligen Teildreiecken ist h die Gegenkathete zum jeweiligen Basiswinkel.",
      [tex`\sin α = \dfrac{h}{b}`, tex`\sin β = \dfrac{h}{a}`],
    ],
    [
      "Dieselbe Höhe",
      "Multipliziere jeweils mit der Hypotenuse. Beide Ausdrücke ergeben h.",
      [tex`b \cdot \sin α = h = a \cdot \sin β`],
    ],
    [
      "Nach den Quotienten ordnen",
      "Teile beide Seiten durch sin α · sin β.",
      [tex`\dfrac{a}{\sin α} = \dfrac{b}{\sin β}`],
    ],
    [
      "Die Höhe auf b",
      "Fälle nun das Lot von B auf AC. Die neue Höhe k liegt sowohl α als auch γ gegenüber.",
      [
        tex`\sin α = \dfrac{k}{c}`,
        tex`\sin γ = \dfrac{k}{a}`,
        tex`c \cdot \sin α = a \cdot \sin γ`,
      ],
    ],
    [
      "Beide Ergebnisse verbinden",
      "Teile durch sin α · sin γ. Damit ist auch c / sin γ gleich a / sin α.",
      [tex`\dfrac{a}{\sin α} = \dfrac{b}{\sin β} = \dfrac{c}{\sin γ}`],
    ],
  ];
  const cosine = [
    [
      "Kosinussatz",
      "Wie hängt a von den beiden anderen Seiten und ihrem eingeschlossenen Winkel α ab?",
      [tex`a^2 = b^2 + c^2 - 2bc \cdot \cos α`],
    ],
    [
      "Die Grundseite zerlegen",
      "Die Höhe h teilt c in x und c − x. Links ist x die Ankathete von α.",
      [tex`\cos α = \dfrac{x}{b}`, tex`x = b \cdot \cos α`],
    ],
    [
      "Pythagoras links",
      "Im linken Teildreieck ist b die Hypotenuse. Stelle nach h² um.",
      [tex`b^2 = x^2 + h^2`, tex`h^2 = b^2 - x^2`],
    ],
    [
      "Pythagoras rechts",
      "Rechts ist a die Hypotenuse. Setze den Ausdruck für h² ein.",
      [tex`a^2 = (c - x)^2 + h^2`, tex`= (c - x)^2 + b^2 - x^2`],
    ],
    [
      "Die Klammer auflösen",
      "Mit der zweiten binomischen Formel erhältst du zwei entgegengesetzte x²-Terme. Sie heben sich auf.",
      [tex`a^2 = c^2 - 2cx + x^2 + b^2 - x^2`, tex`= b^2 + c^2 - 2cx`],
    ],
    [
      "Die Projektion ersetzen",
      "Setze x = b · cos α ein. Für α = 90° ist cos α = 0. Dann bleibt der Satz des Pythagoras.",
      [tex`a^2 = b^2 + c^2 - 2bc \cdot \cos α`],
    ],
  ];
  function proof() {
    const sin = page === 1,
      steps = sin ? sine : cosine,
      second = sin && step >= 4;
    const [title, why, eq] = steps[step];
    const left = !sin && step === 2,
      right = !sin && (step === 3 || step === 4);
    $("#drawing").innerHTML =
      `<svg viewBox="0 0 480 324" role="img" aria-label="Dreieck ABC ${step ? (second ? "mit Höhe von B auf AC" : "mit Höhe von C auf AB") : ""}">
<path d="M50 260 L190 50 L430 260Z" fill="var(--accent)" opacity=".07"/>
${left || right ? `<path d="M190 50V260H${left ? 50 : 430}Z" fill="var(--a)" opacity=".18"/>` : ""}
${sector(50, 260, -56.31, 0, 45)}${sector(430, 260, 180, 221.19, 53, !second && sin)}${sector(190, 50, 41.19, 123.69, 33, second)}
${line(50, 260, 190, 50, "a")}${line(190, 50, 430, 260, "g")}${line(50, 260, 430, 260, "h")}
${label(34, 270, "A")}${label(446, 270, "B")}${label(190, 30, "C")}
${label(101, 148, "b", "a")}${label(323, 139, "a", "g")}${label(240, step && !sin ? 307 : 281, "c", "h")}
${label(76, 246, "α")}${label(397, 248, "β")}${label(192, 69, "γ")}
${
  !step
    ? ""
    : second
      ? line(430, 260, 166.923, 84.615, "", true) +
        label(271, 188, "k") +
        rightAngle(166.923, 84.615, 18, 213.69)
      : line(190, 50, 190, 260, "", true) +
        label(205, 176, "h") +
        rightAngle(190, 260, 18, 90)
}
${step && !sin ? label(120, 277, "x") + label(310, 277, "c − x") + '<path d="M50 289v5H430v-5" fill="none" stroke="currentColor"/>' : ""}
</svg>`;
    $("#reason").innerHTML =
      `<strong>Schritt ${step + 1} von ${steps.length}</strong><h2>${title}</h2><p>${why}</p><div class="eq">${eq.map((line) => math(line)).join("")}</div>${step === 5 ? "<p>Gezeigt am spitzwinkligen Dreieck. Der Satz gilt für alle Dreiecke.</p>" : ""}`;
    $("#back").disabled = !step;
    $("#next").textContent = step === steps.length - 1 ? "Von vorn" : "Weiter";
  }
  $("#back").onclick = () => {
    step--;
    proof();
  };
  $("#next").onclick = () => {
    step = (step + 1) % (page === 1 ? sine : cosine).length;
    proof();
  };
  const tabs = document.querySelectorAll("nav button");
  tabs.forEach(
    (tab, i) =>
      (tab.onclick = () => {
        page = i;
        step = 0;
        tabs.forEach((btn) => btn.setAttribute("aria-pressed", btn === tab));
        $("#compare").hidden = !!i;
        $("#proof").hidden = !i;
        if (i) proof();
      }),
  );
  tabs[0].click();
  render();
  fields();
});
