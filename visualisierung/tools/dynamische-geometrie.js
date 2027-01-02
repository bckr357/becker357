(() => {
  const $ = (id) => document.getElementById(id);
  const svg = $("experiment"),
    lock = $("lock"),
    tabs = [...document.querySelectorAll("#topics button")];
  const blue = "var(--accent)",
    green = "#159a89",
    orange = "#df8836";
  const tasks = [
    [
      "Verforme das Dreieck möglichst stark. Was bleibt gleich?",
      "Ziehe A, B oder C. Vergleiche die drei farbigen Winkel.",
      "",
      "Die Innenwinkel jedes Dreiecks ergeben zusammen 180°. Denke dir durch C eine Parallele zu AB. Die Wechselwinkel zu α und β bilden dort zusammen mit γ einen gestreckten Winkel.",
    ],
    [
      "Verschiebe C. Wann bleibt die Fläche gleich?",
      "Löse die Bindung und verändere auch die Höhe. Die gestrichelte Linie zeigt die Ausgangshöhe.",
      "C auf der Parallelen halten",
      "A = g · h : 2. Bei fester Grundseite entscheidet allein die senkrechte Höhe. Auch wenn der Höhenfuß außerhalb der Grundseite liegt, gilt die Formel.",
    ],
    [
      "Vergleiche die beiden kleineren Quadrate zusammen mit dem größten.",
      "Ziehe B oder C. Löse dann die Bindung und ziehe C nach links und rechts. Wann gilt die Gleichheit?",
      "Rechten Winkel bei A festhalten",
      "Nur im rechtwinkligen Dreieck ist die Summe der beiden kleineren Quadratflächen gleich der größten. Bei einem spitzwinkligen Dreieck ist die Summe größer, bei einem stumpfwinkligen kleiner. Der rechte Winkel liegt gegenüber der längsten Seite.",
    ],

    [
      "Ziehe C auf dem Halbkreis. Was fällt dir am Winkel bei C auf?",
      "Löse die Bindung und ziehe C ins Innere des Halbkreises und nach außen. Vergleiche die Winkel.",
      "C auf dem Halbkreis halten",
      "AB ist der Durchmesser. Auf dem Halbkreis gilt MA = MB = MC. Die beiden gleichschenkligen Teildreiecke zeigen, dass γ = α + β ist. Mit der Winkelsumme folgt γ = 90°. Innerhalb ist γ größer, außerhalb kleiner als 90°.",
    ],
  ];
  let mode, points, drag;
  const fmt = (n) => n.toLocaleString("de-DE", { maximumFractionDigits: 2 });
  const clip = (x, l, h) => Math.max(l, Math.min(h, x));
  const distance = ([x, y], [u, v]) => Math.hypot(u - x, v - y);
  const cross = ([[x, y], [u, v], [s, t]]) =>
    (u - x) * (t - y) - (v - y) * (s - x);
  const label = ([x, y], s) => `<text x="${x}" y="${y + 6}">${s}</text>`;
  const line = ([x, y], [u, v], c = "currentColor", dash = "") =>
    `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="2" stroke-dasharray="${dash}"/>`;
  const polygon = (p, color = blue, opacity = 0.12) =>
    `<polygon points="${p.join(" ")}" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
  const mid = ([x, y], [u, v]) => [(x + u) / 2, (y + v) / 2];
  function angles() {
    const colors = [orange, green, blue],
      values = [];
    let art = "";
    points.forEach(([x, y], i) => {
      const direction = ([u, v]) => Math.atan2(v - y, u - x);
      const a = direction(points[(i + 2) % 3]),
        b = direction(points[(i + 1) % 3]);
      const angle = (b - a + 2 * Math.PI) % (2 * Math.PI);
      const at = (t) => [x + 39 * Math.cos(t), y + 39 * Math.sin(t)];
      art += `<path d="M${x},${y} L${at(a)} A39 39 0 0 1 ${at(b)} Z" fill="${colors[i]}" fill-opacity=".4" stroke="${colors[i]}" stroke-width="2"/>`;
      values.push((angle * 180) / Math.PI);
    });
    // Preserve the sum when showing tenths of a degree.
    const rounded = values.map((x) => Math.round(x * 10));
    rounded[values.indexOf(Math.max(...values))] +=
      1800 - rounded.reduce((a, b) => a + b);
    const terms = rounded.map(
      (v, i) =>
        `<span style="border-bottom:3px solid ${colors[i]}">${"αβγ"[i]} ≈ ${fmt(v / 10)}°</span>`,
    );
    return [art, terms.join("　") + "<strong>α + β + γ = 180°</strong>"];
  }
  function area() {
    const [a, b, [x, y]] = points,
      h = (340 - y) / 40;
    const foot = [x, 340],
      sign = x > 420 ? -1 : 1;
    return [
      line([15, 140], [585, 140], green, "8 6") +
        line([20, 340], [580, 340], blue, "6 6") +
        line([x, y], foot, orange) +
        line(foot, [x + sign * 16, 340], orange) +
        line([x + sign * 16, 340], [x + sign * 16, 324], orange) +
        line([x + sign * 16, 324], [x, 324], orange) +
        label([x + (x > 300 ? -55 : 55), (y + 340) / 2], "h = " + fmt(h)) +
        label([300, 380], "g = 6 cm"),
      "Ausgangsfläche 15 cm² · Höhe " +
        fmt(h) +
        " cm<strong>A = " +
        fmt(3 * h) +
        " cm²</strong>",
    ];
  }
  function angleAt(i) {
    const [x, y] = points[i];
    const [a, b] = [2, 1].map((offset) => {
      const [u, v] = points[(i + offset) % 3];
      return Math.atan2(v - y, u - x);
    });
    const radians = (b - a + 2 * Math.PI) % (2 * Math.PI);
    const edge = (t) => [x + 22 * Math.cos(t), y + 22 * Math.sin(t)];
    const arc = `<path d="M${x} ${y} L${edge(a)} A22 22 0 0 1 ${edge(b)} Z" fill="${orange}" fill-opacity=".4" stroke="${orange}" stroke-width="2"/>`;
    return { radians, arc };
  }
  function thales() {
    const { radians, arc } = angleAt(2);
    const center = [300, 330];
    const right = Math.abs(distance(points[2], center) - 210) < 1e-7;
    const art =
      `<path d="M90 330 A210 210 0 0 1 510 330" fill="none" stroke="${green}" stroke-width="3"/>` +
      line(center, points[2], green, "6 4") +
      label([300, 355], "M") +
      '<circle cx="300" cy="330" r="4" fill="currentColor"/>' +
      arc;
    return [
      art,
      "<strong>γ " +
        (right ? "= 90" : "≈ " + fmt((radians * 180) / Math.PI)) +
        "°</strong>",
    ];
  }
  function squares() {
    const sizes = points
      .map(([x, y], i) => {
        const [u, v] = points[(i + 1) % 3],
          dx = y - v,
          dy = u - x;
        return {
          opposite: (i + 2) % 3,
          vertices: [
            [x, y],
            [u, v],
            [u + dx, v + dy],
            [x + dx, y + dy],
          ],
          value: dx * dx + dy * dy,
        };
      })
      .sort((a, b) => a.value - b.value);
    let art = "";
    sizes.forEach(({ vertices, value }, i) => {
      art +=
        polygon(vertices, [green, blue, orange][i], 0.2) +
        label(mid(vertices[0], vertices[2]), fmt(value / 625));
    });
    const [a, b, c] = sizes.map((s) => s.value);
    const delta = a + b - c;
    const i = sizes[2].opposite;
    if ($("cosine").checked) {
      const { radians, arc } = angleAt(i);
      if (delta !== 0) art += arc;
      const [u, v, w] = sizes.map((s) => "abc"[s.opposite]);
      const angle = "αβγ"[i];
      const correction = (2 * Math.sqrt(a * b) * Math.cos(radians)) / 625;
      const sign = delta < 0 ? " + " : " − ";
      const term = delta === 0 ? "0" : fmt(Math.abs(correction));
      $("calculation").innerHTML = `
        <p>Größter Winkel bei ${"ABC"[i]}<br>${angle} ${delta === 0 ? "=" : "≈"} ${fmt((radians * 180) / Math.PI)}°</p>
        <p>${sizes.map((s) => "abc"[s.opposite] + "² = " + fmt(s.value / 625) + " cm²").join("<br>")}</p>
        <b>${w}² = ${u}² + ${v}² − 2·${u}·${v}·cos(${angle})</b>
        <p>2·${u}·${v}·cos(${angle}) = ${fmt(delta / 625)} cm²</p>
        <strong>${fmt(a / 625)} + ${fmt(b / 625)}${sign}${term} = ${fmt(c / 625)} cm²</strong>`;
    }
    if (delta === 0) {
      const [x, y] = points[i];
      const offsets = points
        .filter((p) => p !== points[i])
        .map((p) =>
          p.map((v, j) => (15 * (v - points[i][j])) / distance(p, points[i])),
        );
      const [u, v] = offsets.map(([s, t]) => [x + s, y + t]);
      const corner = [u[0] + v[0] - x, u[1] + v[1] - y];
      art += line(u, corner) + line(v, corner);
    }
    return [
      art,
      "Quadratflächen in cm²<strong>" +
        fmt(a / 625) +
        " + " +
        fmt(b / 625) +
        " " +
        (delta === 0 ? "=" : delta > 0 ? "&gt;" : "&lt;") +
        " " +
        fmt(c / 625) +
        "</strong>" +
        (delta === 0
          ? "rechtwinklig"
          : delta > 0
            ? "spitzwinklig"
            : "stumpfwinklig"),
    ];
  }
  function render() {
    const [art, result] = [angles, area, squares, thales][mode]();
    const center = points.reduce(
      ([x, y], [u, v]) => [x + u / 3, y + v / 3],
      [0, 0],
    );
    let drawing = polygon(points) + art;
    points.forEach(([x, y], i) => {
      const move = mode === 0 || i === 2 || (mode === 2 && i === 1);
      const name = "ABC"[i];
      const offset =
        mode === 0
          ? [
              x + ((x - center[0]) * 23) / distance(points[i], center),
              y + ((y - center[1]) * 23) / distance(points[i], center),
            ]
          : [x + (i === 0 ? -14 : 14), y + (i === 2 ? -18 : 20)];
      drawing +=
        label(offset, name) +
        `<circle cx="${x}" cy="${y}" r="${move ? 9 : 4}" fill="${move ? blue : "currentColor"}" stroke="var(--ui-surface)" stroke-width="2"/>`;
      if (move)
        drawing += `<circle data-point="${i}" tabindex="0" aria-label="Punkt ${name} mit Pfeiltasten bewegen" cx="${x}" cy="${y}" r="22" fill="transparent"/>`;
    });
    svg.innerHTML = drawing;
    $("measurements").innerHTML = result;
  }
  function movePoint(i, x, y) {
    const snap = (v) => 5 * Math.round(v / 5);
    if (mode === 0) {
      const next = points.slice();
      next[i] = [clip(x, 40, 560), clip(y, 40, 380)];
      if (
        cross(next) > -12000 ||
        next.some((p, j) => j !== i && distance(p, next[i]) < 95)
      )
        return;
      points = next;
    } else if (mode === 1)
      points[i] = [
        clip(x, 40, 560),
        lock.checked ? 140 : clip(4 * Math.round(y / 4), 44, 300),
      ];
    else if (mode === 2) {
      if (i === 1) points[i] = [clip(snap(x), 300, 350), 255];
      else
        points[i] = [
          lock.checked ? 230 : clip(snap(x), 210, 300),
          clip(snap(y), 165, 205),
        ];
    } else if (mode === 3) {
      if (lock.checked) {
        const t = clip(
          Math.atan2(Math.max(0, 330 - y), x - 300),
          0.24,
          Math.PI - 0.24,
        );
        points[i] = [300 + 210 * Math.cos(t), 330 - 210 * Math.sin(t)];
      } else points[i] = [clip(snap(x), 40, 560), clip(snap(y), 40, 290)];
    }
    render();
  }
  svg.onpointerdown = (e) => {
    if (!e.target.hasAttribute("data-point") || drag) return;
    drag = { id: e.pointerId, i: +e.target.dataset.point };
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
    movePoint(drag.i, p.x, p.y);
  };
  svg.onlostpointercapture = () => (drag = null);
  svg.onkeydown = (e) => {
    const dir = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }[e.key];
    if (!dir) return;
    e.preventDefault();
    const i = +e.target.dataset.point;
    movePoint(i, ...points[i].map((v, j) => v + 5 * dir[j]));
    svg
      .querySelector('[data-point="' + i + '"]')
      .focus({ preventScroll: true });
  };
  function select(index) {
    mode = index;
    svg.setAttribute("viewBox", mode === 2 ? "85 0 390 405" : "0 0 600 420");
    svg.style.fontSize = mode === 2 ? "16px" : "";
    points = [
      [
        [110, 340],
        [490, 340],
        [260, 65],
      ],
      [
        [180, 340],
        [420, 340],
        [270, 140],
      ],
      [
        [230, 255],
        [330, 255],
        [230, 180],
      ],

      [
        [90, 330],
        [510, 330],
        [174, 162],
      ],
    ][mode];
    tabs.forEach((t, i) => t.setAttribute("aria-pressed", i === mode));
    const [question, guide, condition, solution] = tasks[mode];
    $("question").textContent = question;
    $("guide").textContent = guide;
    $("constraint").hidden = !condition;
    $("constraint").querySelector("span").textContent = condition;
    lock.checked = true;
    $("cosineOption").hidden = mode !== 2;
    $("cosine").checked = false;
    $("calculation").hidden = true;
    $("solution").open = false;
    $("solution").querySelector("p").textContent = solution;
    render();
  }
  lock.onchange = () => {
    const [x, y] = points[2];
    if (lock.checked) movePoint(2, x, y);
    else if (mode === 1) movePoint(2, x, 220);
    else if (mode === 3)
      movePoint(2, 300 + (x - 300) * 0.7, 330 + (y - 330) * 0.7);
    else movePoint(2, 270, y);
  };
  $("cosine").onchange = () => {
    $("calculation").hidden = !$("cosine").checked;
    render();
  };

  $("reset").onclick = () => select(mode);
  tabs.forEach((t, i) => (t.onclick = () => select(i)));
  select(0);
})();
