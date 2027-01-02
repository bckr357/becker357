(() => {
  const $ = (id) => document.getElementById(id);
  const pi = Math.PI,
    turn = 2 * pi;
  const fmt = (n, digits = 2) =>
    n.toLocaleString("de-DE", { maximumFractionDigits: digits });
  const blue = "var(--accent)",
    orange = "#e48a32",
    green = "#159a89";
  const radius = ["Radius r", 1, 4, 0.1, 3, " cm"];
  const topics = {
    roll: {
      question:
        "Rolle den Kreis einmal ab. Wie oft passt der Durchmesser in die Strecke? Probiere andere Radien.",
      reason:
        "Bei einer Umdrehung legt der Kreis genau seinen Umfang U zurück. Für jeden Kreis gilt U : d = π ≈ 3,14159. Mit d = 2r folgt U = 2πr.",
      sliders: [radius, ["Umdrehung", 0, 100, 1, 0, " %"]],
      action: "Abrollen",
    },
    polygon: {
      question:
        "Erhöhe die Eckenzahl. Welcher Zahl nähern sich die beiden Umfänge geteilt durch den Durchmesser?",
      reason:
        "Das innere Vieleck hat einen kleineren Umfang als der Kreis, das äußere einen größeren. Beide Quotienten nähern sich π von verschiedenen Seiten. Der Radius kürzt sich heraus.",
      sliders: [radius, ["Ecken", 4, 192, 1, 6, ""]],
      action: "Ecken verdoppeln",
    },
    area: {
      question:
        "Lege die Kreisteile abwechselnd aneinander. Welche Form entsteht bei immer feineren Teilen?",
      reason:
        "Die Teile bilden annähernd ein Rechteck. Die Höhe nähert sich r, die Breite dem halben Umfang πr. Damit gilt A = πr². Doppelter Radius bedeutet vierfache Fläche.",
      sliders: [radius, ["Teile", 4, 100, 2, 8, ""]],
      action: "Teile umlegen",
    },
    sector: {
      question:
        "Halbiere den Winkel. Wie ändern sich Bogenlänge und Fläche? Verdopple danach nur den Radius.",
      reason:
        "Beide Größen entsprechen dem Anteil α / 360° am ganzen Kreis. Für den Bogen gilt b = 2πr · α / 360°, für die Fläche A = πr² · α / 360°. Beim Verdoppeln des Radius wächst b auf das Doppelte und A auf das Vierfache.",
      sliders: [
        [...radius.slice(0, 4), 2, " cm"],
        ["Winkel α", 0, 360, 1, 120, "°"],
      ],
      action: "Winkel halbieren",
    },
    line: {
      question:
        "Verschiebe die Gerade. Wann hat sie zwei, einen oder keinen gemeinsamen Punkt mit dem Kreis? Wann ist die Sehne am längsten?",
      reason:
        "Vergleiche den Abstand h zum Mittelpunkt mit r. Für h < r entsteht eine Sekante, für h = r eine Tangente und für h > r eine Passante. Die längste Sehne ist der Durchmesser. Der Radius steht im Berührpunkt senkrecht zur Tangente.",
      sliders: [radius, ["Abstand h", 0, 5, 0.1, 1.5, " cm"]],
      action: "Gerade anlegen",
    },
  };
  let mode, frame, rearranged;
  const svg = $("experiment");
  const dot = (x, y, c) => `<circle cx="${x}" cy="${y}" r="4" fill="${c}"/>`;
  const line = (x, y, u, v, c = "currentColor", w = 2) =>
    `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="${w}"/>`;
  const text = (x, y, t) => `<text x="${x}" y="${y}">${t}</text>`;
  const circle = (x, y, r) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${blue}" stroke-width="3"/>`;
  const inputs = () => [...$("sliders").querySelectorAll("input")];
  function draw() {
    const [r, n] = inputs().map((input, i) => {
      input.nextElementSibling.value =
        fmt(+input.value) + topics[mode].sliders[i][5];
      return +input.value;
    });
    let picture = "",
      result = "";
    const action = $("action");
    if (mode === "roll") {
      const R = 15 * r,
        start = 80,
        y = 220,
        a = (turn * n) / 100,
        x = start + R * a;
      const px = x - R * Math.sin(a),
        py = y - R + R * Math.cos(a);
      picture =
        line(12, y, 528, y) +
        line(start, y, x, y, orange, 5) +
        circle(x, y - R, R) +
        line(x - R, y - R, x + R, y - R, blue) +
        line(x, y - R, px, py, orange, 3) +
        dot(px, py, orange) +
        dot(x, y - R, blue) +
        text(x, y - 2 * R - 16, "d = " + fmt(2 * r) + " cm");
      for (let i = 0; i <= 3; i++) {
        const t = start + 2 * R * i;
        picture +=
          line(t, y + 6, t, y + 18) +
          text(t, y + 40, i ? (i === 1 ? "d" : i + "d") : "0");
      }
      picture += text(
        start + pi * R,
        y + 80,
        "Strecke ≈ " + fmt(a * r) + " cm",
      );
      result =
        n === 100 ? "U : d ≈ " + fmt(pi, 5) : "Strecke : d ≈ " + fmt(a / 2, 3);
      action.textContent = frame
        ? "Pause"
        : n === 100
          ? "Erneut abrollen"
          : "Abrollen";
    } else if (mode === "polygon") {
      const R = 30 * r,
        a = pi / n;
      for (const outer of [true, false]) {
        const size = outer ? R / Math.cos(a) : R;
        const points = Array.from({ length: n }, (_, i) => {
          const t = (2 * i + Number(outer)) * a;
          return [270 + size * Math.cos(t), 180 + size * Math.sin(t)];
        });
        picture += `<polygon points="${points.join(" ")}" fill="none" stroke="${outer ? orange : green}" stroke-width="2"/>`;
        if (outer) picture += circle(270, 180, R);
      }
      picture += line(270 - R, 180, 270 + R, 180, blue) + text(270, 171, "d");
      result = ["Innen", "Außen"]
        .map((name, i) => {
          const q = n * (i ? Math.tan(a) : Math.sin(a));
          return (
            name + " · U ≈ " + fmt(q * 2 * r, 4) + " cm · U : d ≈ " + fmt(q, 5)
          );
        })
        .join("<br>");
      action.disabled = n > 96;
    } else if (mode === "area") {
      const R = 34 * r,
        a = pi / n,
        w = R * Math.sin(a),
        h = R * Math.cos(a);
      for (let i = 0; i < n; i++) {
        const transform = rearranged
          ? `translate(${270 + (i - (n - 1) / 2) * w} ${180 + ((i % 2 ? -1 : 1) * h) / 2}) rotate(${i % 2 ? 180 : 0})`
          : `translate(270 180) rotate(${(360 * i) / n})`;
        picture += `<path transform="${transform}" d="M0 0 L${-w} ${-h} A${R} ${R} 0 0 1 ${w} ${-h} Z" fill="${i % 2 ? orange : blue}" fill-opacity=".72" stroke="var(--ui-surface)" stroke-width=".8"/>`;
      }
      if (rearranged)
        picture +=
          line(270 - ((n - 1) * w) / 2, 298, 270 + ((n + 1) * w) / 2, 298) +
          text(270, 324, "Breite am Boden ≈ " + fmt((n * w) / 34) + " cm");
      else
        picture += line(270, 180, 270 + R, 180) + text(270 + R / 2, 170, "r");
      result = "Fläche ≈ " + fmt(pi * r * r) + " cm²";
      action.textContent = rearranged ? "Kreis bilden" : "Teile umlegen";
    } else if (mode === "sector") {
      const R = 37 * r,
        a = (n * pi) / 180;
      const point = (t) => [270 + R * Math.cos(t), 180 - R * Math.sin(t)];
      const arc = `M${point(0)} A${R} ${R} 0 0 0 ${point(a / 2)} A${R} ${R} 0 0 0 ${point(a)}`;
      picture =
        circle(270, 180, R) +
        `<path d="${arc} L270 180 Z" fill="${orange}" fill-opacity=".25" stroke="${blue}" stroke-width="2"/>
        <path d="${arc}" fill="none" stroke="${orange}" stroke-width="5"/>` +
        dot(270, 180, blue) +
        text(270 + R / 2, 200, "r");
      result =
        "Bogen ≈ " +
        fmt(a * r) +
        " cm · Fläche ≈ " +
        fmt((a * r * r) / 2) +
        " cm²";
      action.disabled = n === 0 || n % 2 !== 0;
    } else {
      const R = 31 * r,
        y = 200 - 31 * n;
      picture =
        circle(270, 200, R) +
        line(30, y, 510, y, orange, 3) +
        line(270, 200, 270, y) +
        dot(270, 200, blue) +
        text(270, 222, "M");
      if (n > 0.6) picture += text(255, (200 + y) / 2 + 5, "h");
      const half = Math.sqrt(Math.max(0, r * r - n * n));
      if (n <= r)
        picture +=
          line(270 - 31 * half, y, 270 + 31 * half, y, green, 5) +
          dot(270 - 31 * half, y, green) +
          dot(270 + 31 * half, y, green);
      result =
        n > r
          ? "Kein Schnittpunkt"
          : n === r
            ? "Ein Berührpunkt"
            : "Zwei Schnittpunkte · Sehne ≈ " + fmt(2 * half) + " cm";
    }
    svg.innerHTML = picture;
    $("measurements").innerHTML = result;
    svg.setAttribute("aria-label", $("measurements").innerText);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
  }
  function select(topic) {
    stop();
    mode = topic;
    rearranged = false;
    document
      .querySelectorAll("[data-topic]")
      .forEach((button) =>
        button.setAttribute("aria-pressed", button.dataset.topic === mode),
      );
    $("lab").hidden = mode === "rad";
    $("radianLab").hidden = mode !== "rad";
    if (mode === "rad") return;
    const config = topics[mode];
    $("question").textContent = config.question;
    $("reason").textContent = config.reason;
    $("solution").open = false;
    $("action").disabled = false;
    $("action").textContent = config.action;
    $("sliders").innerHTML = config.sliders
      .map(
        ([name, min, max, step, value], i) =>
          `<label for="labRange${i}">${name}<input id="labRange${i}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output for="labRange${i}"></output></label>`,
      )
      .join("");
    draw();
  }
  $("topics").onclick = (e) => {
    if (e.target.dataset.topic) select(e.target.dataset.topic);
  };
  $("reset").onclick = () => select(mode);
  $("sliders").oninput = () => {
    stop();
    draw();
  };
  $("action").onclick = () => {
    const [radius, parameter] = inputs();
    if (mode === "roll") {
      if (frame) stop();
      else {
        const start = performance.now() - (+parameter.value % 100) * 40;
        function advance(now) {
          parameter.value = (now - start) / 40;
          frame =
            +parameter.value < 100 ? requestAnimationFrame(advance) : null;
          draw();
        }
        frame = requestAnimationFrame(advance);
      }
    }
    if (mode === "polygon") parameter.value *= 2;
    if (mode === "area") rearranged = !rearranged;
    if (mode === "sector") parameter.value /= 2;
    if (mode === "line") parameter.value = radius.value;
    draw();
  };
  select("roll");
})();
