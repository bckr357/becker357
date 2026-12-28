(() => {
  "use strict";
  const { range, gcd, binary, divisors, generate, evaluate, issue, check } =
    BruchlaborTasks;
  const $ = (id) => document.getElementById(id);
  const { conversions } = BruchlaborTasks;
  const groups = [
    [0, 9, 12, 10, 5, 11],
    [1, 2, 13, 14, 15],
    [3, 4, 6, 7, 8, 16],
  ];
  const names = [
    "Darstellen",
    "Erweitern",
    "Kürzen",
    "Addieren",
    "Subtrahieren",
    "Vergleichen",
    "Bruch · Zahl",
    "Bruch : Zahl",
    "Bruch · Bruch",
    "Ablesen",
    "Gleichwertig",
    "Ordnen",
    "Zahlengerade",
    "Ergänzen",
    "Teil & Ganzes",
    "Umwandeln",
    "Bruch : Bruch",
  ];
  const last = groups.map((group) => group[0]);
  const selection = [];
  const main = document.querySelector("main");
  const marked = new Set();
  const operators = ["", "", "", "+", "−", "?", "·", ":", "·"];
  operators[16] = ":";
  const prompts = [
    "Markiere die passenden Teile durch Anklicken.",
    "Erweitere den Bruch mit dem angegebenen Faktor.",
    "Kürze durch den angegebenen Teiler.",
    "Addiere und kürze vollständig.",
    "Subtrahiere und kürze vollständig.",
    "Welches Zeichen passt zwischen die Brüche?",
    "Multipliziere und kürze vollständig.",
    "Teile den Bruch durch die Zahl und kürze vollständig.",
    "Multipliziere die Brüche und kürze vollständig.",
  ];
  const examples = [
    [1, 2],
    [1, 2],
    [4, 6],
    [1, 2, 1, 3],
    [3, 4, 1, 3],
    [1, 2, 2, 4],
    [1, 5, 1, 3, 3],
    [2, 3],
    [2, 3, 3, 4],
  ];
  const tasks = examples.map(([n, d, m = 1, e = 3, k = 2], mode) => ({
    mode,
    n,
    d,
    m,
    e,
    k,
  }));
  for (let mode = 9; mode <= 15; mode++) tasks.push(generate(mode, 0));
  tasks.push({ mode: 16, n: 1, d: 3, m: 2, e: 3, k: 2 });
  let task = tasks[0];
  let shown = Infinity;

  function select(key, name, values) {
    const field = document.createElement("select");
    field.setAttribute("aria-label", name);
    field.replaceChildren(
      ...values.map((v) => new Option(v, v, false, v === task[key])),
    );
    field.onchange = () => {
      task[key] = +field.value;
      if (key === "d") task.n = Math.min(task.n, task.d - 1);
      if (key === "e") task.m = Math.min(task.m, task.e - 1);
      reset(shown === Infinity);
      $("inputs").querySelector(`[aria-label="${name}"]`)?.focus();
    };
    return field;
  }

  function pair(id, n, d) {
    const group = document.createElement("div");
    group.id = id;
    group.className = "pair";
    group.append(
      select(n, "Zähler " + id.toUpperCase(), range(1, task[d] - 1)),
      select(d, "Nenner " + id.toUpperCase(), range(2, 12)),
    );
    return group;
  }

  function inputs() {
    const { mode, n, d } = task;
    const controls = $("inputs");
    if (mode >= 9 && mode <= 15) {
      controls.replaceChildren();
      if (mode === 14 || mode === 15) {
        const variants =
          mode === 14
            ? ["Bruchteil gesucht", "Ganzes gesucht", "Anteil gesucht"]
            : conversions.map((pair) => pair.join(" → "));
        const variant = document.createElement("select");
        variant.setAttribute("aria-label", "Aufgabenvariante");
        variant.replaceChildren(
          ...variants.map((name) => new Option(name, name)),
        );
        variant.selectedIndex = task.variant;
        variant.onchange = () => {
          task.variant = variant.selectedIndex;
          reset(false);
          $("inputs").firstChild.focus();
        };
        controls.append(variant);
      }
      if (mode === 13) controls.append(pair("a", "n", "d"));
      return;
    }
    controls.replaceChildren(pair("a", "n", "d"));
    if (binary(mode)) controls.append(operators[mode], pair("b", "m", "e"));
    if (mode === 6 || mode === 7)
      controls.append(
        operators[mode],
        select("k", "Ganze Zahl", range(mode === 6 ? 0 : 1, 10)),
      );
    if (mode === 1 || mode === 2) {
      const values = mode === 1 ? range(2, 6) : divisors(n, d);
      if (!values.length) return;
      if (!values.includes(task.k)) task.k = values.at(-1);
      const label = document.createElement("label");
      const name = mode === 1 ? "Erweitern mit" : "Kürzen durch";
      label.append(name, select("k", name, values));
      controls.append(label);
    }
  }

  function f(n, d) {
    return `<span class="fraction"><span>${n}</span><span>${d}</span></span>`;
  }

  function card(n, d, title = f(n, d), settings = {}) {
    const render = (model) =>
      MTGFractionRenderer.render(n, d, { model, columns: d, ...settings });
    const svg =
      $("model").value === "alle"
        ? Array.from($("model").options)
            .filter((o) => o.value !== "alle")
            .map(
              (o) =>
                `<figure><figcaption>${o.text}</figcaption>${render(o.value)}</figure>`,
            )
            .join("")
        : render($("model").value);
    return `<article><div>${title}</div>${svg}</article>`;
  }

  // Rows represent the first factor, columns the second.
  function area(n, d, m, e, overlap) {
    const w = 336 / e,
      h = 152 / d;
    const title = overlap
      ? `${n * m} von ${d * e} Feldern`
      : `${m} von ${e} Spalten`;
    let svg = `<svg role="img" aria-label="${title}" width="360" viewBox="0 0 360 168" style="max-width:100%">
      <rect x="12" y="8" width="336" height="152" fill="#edf2f7"/>
      <rect x="12" y="8" width="${m * w}" height="152" fill="#ffa65b"/>`;
    if (overlap)
      svg += `<rect x="12" y="8" width="336" height="${n * h}" fill="#51b6e8"/>
      <rect x="12" y="8" width="${m * w}" height="${n * h}" fill="#53c599"/>`;
    for (let i = 0; i <= e; i++)
      svg += `<path stroke="#30455b" d="M${12 + i * w} 8v152"/>`;
    for (let j = 0; j <= d; j++) {
      const inner = j > 0 && j < d;
      if (inner && !overlap) continue;
      svg += `<path stroke="#30455b" ${inner ? 'stroke-dasharray="4 3"' : ""} d="M12 ${8 + j * h}h336"/>`;
    }
    return `<article><div>${title}</div><div class="area">${svg}</svg></div></article>`;
  }

  function steps() {
    const { mode, n, d, m, e, k } = task;
    const { common, x, y, num, den } = evaluate(task);
    const list = [];
    const add = (text, cards) =>
      list.push(
        `<h2>${list.length + 1}. ${text}</h2><section>${cards}</section>`,
      );
    if (mode === 16) {
      add(
        `Stelle beide Brüche in ${common} gleich großen Teilen dar.`,
        card(x, common, f(x, common), { group: common / d }) +
          card(y, common, f(y, common), { group: common / e, orange: true }),
      );
      add(
        `Der zweite Bruch ist jetzt die Vergleichsgröße. Wie viel sind ${x} von ${y} Teilen?`,
        card(x, y, f(x, y)),
      );
      const factor = gcd(num, den);
      add(
        "Du kannst auch mit dem Kehrwert des zweiten Bruchs multiplizieren.",
        card(
          num / factor,
          den / factor,
          `${f(n, d)} · ${f(e, m)} = ${f(num, den)}${factor > 1 ? " = " + f(num / factor, den / factor) : ""}`,
        ),
      );
      return list;
    }
    const expanded = (v, w, orange) => {
      const factor = common / w;
      const title =
        factor === 1
          ? f(v, w)
          : `${f(v + " · " + factor, w + " · " + factor)} = ${f(v * factor, common)}`;
      return card(v * factor, common, title, { group: factor, orange });
    };
    if (mode === 0) {
      add(
        `Der Nenner ${d} gibt an, in wie viele gleich große Teile du das Ganze teilst.`,
        card(0, d, "Das Ganze"),
      );
      add(`Der Zähler ${n} sagt, wie viele Teile du markierst.`, card(n, d));
      return list;
    }
    if (mode === 1 || mode === 2) {
      const expand = mode === 1;
      const symbol = expand ? "·" : ":";
      add(
        expand
          ? `Teile jedes Stück in ${k} gleich große Teile. Die neuen Linien sind gestrichelt.`
          : `Fasse je ${k} Teile zusammen. Die gestrichelten Linien fallen weg.`,
        card(expand ? num : n, expand ? den : d, "Gleicher Anteil", {
          group: k,
          columns: expand ? d : den,
        }),
      );
      add(
        expand
          ? "Multipliziere Zähler und Nenner mit derselben Zahl."
          : "Teile Zähler und Nenner durch dieselbe Zahl.",
        card(
          num,
          den,
          `${f(n + " " + symbol + " " + k, d + " " + symbol + " " + k)} = ${f(num, den)}`,
          expand ? { group: k, columns: d } : {},
        ),
      );
      return list;
    }
    if (mode >= 3 && mode <= 5) {
      if (mode === 5) {
        const strategy =
          d === e
            ? "Gleicher Nenner: Vergleiche die Zähler."
            : n === m
              ? "Gleicher Zähler: Bei größerem Nenner sind die Stücke kleiner."
              : (2 * n - d) * (2 * m - e) <= 0
                ? "Vergleiche beide Anteile mit einem Halben."
                : "Vergleiche, wie viel bei jedem Bruch bis zum Ganzen fehlt.";
        const halves = (2 * n - d) * (2 * m - e) <= 0 && d !== e && n !== m;
        const reference = halves
          ? card(1, 2, "Ein Halb zum Vergleich")
          : d !== e && n !== m
            ? card(d - n, d, "Es fehlen " + f(d - n, d)) +
              card(e - m, e, "Es fehlen " + f(e - m, e), { orange: true })
            : "";
        add(strategy, reference);
      }
      if (d !== e)
        add(
          `Teile beide Ganzen in je ${common} gleiche Teile. So werden die Stücke gleich groß.`,
          expanded(n, d, false) + expanded(m, e, true),
        );
      if (mode === 5) {
        const sign = x < y ? "&lt;" : x > y ? "&gt;" : "=";
        add(
          `Vergleiche die Zähler: ${x} ${sign} ${y}.`,
          `<p class="comparison">${f(n, d)} ${sign} ${f(m, e)}</p>`,
        );
        return list;
      }
      if (mode === 3)
        add(
          `Lege ${y} orangefarbene Teile direkt hinter die ${x} blauen Teile.`,
          card(num, den, "Zähle alle gefärbten Teile.", { first: x }),
        );
      else
        add(
          `Streiche ${y} der ${x} Teile durch. Zähle die übrigen Teile.`,
          card(x, den, f(x, den), { first: num, crossFrom: num }),
        );
    }
    if (mode === 6) {
      if (k === 0)
        add(
          "Du nimmst keinen Anteil. Es bleibt nichts gefärbt.",
          card(0, d, "0"),
        );
      else
        add(
          `Lege den Anteil ${k}-mal hintereinander. Die Farben wechseln nach jedem Anteil.`,
          card(num, den, Array(k).fill(f(n, d)).join(" + "), { alternate: n }),
        );
    }
    if (mode === 7 && k > 1) {
      add(
        `Teile jedes Stück in ${k} gleiche Teile. Die neuen Linien sind gestrichelt.`,
        card(n * k, den, `${f(n, d)} = ${f(n * k, den)}`, { group: k }),
      );
      add(
        `Verteile die markierten Teile auf ${k} gleich große Gruppen. Eine Gruppe enthält ${n} Teile.`,
        card(n * k, den, `${k} Gruppen mit je ${n} Teilen`, { alternate: n }),
      );
    }
    if (mode === 8) {
      add(
        `Markiere zuerst ${m} von ${e} Spalten orange.`,
        area(n, d, m, e, false),
      );
      add(
        `Nimm davon ${n} von ${d} Zeilen. Die grüne Fläche ist die Überlappung.`,
        area(n, d, m, e, true),
      );
      const a = gcd(n, e),
        b = gcd(m, d);
      if (a * b > 1)
        add(
          "Du kannst auch schon vor dem Multiplizieren kürzen.",
          `<p class="comparison">${f(n, d)} · ${f(m, e)} = ${f(n / a, d / b)} · ${f(m / b, e / a)}</p>`,
        );
    }
    const [rule, calculation] = {
      3: [
        "Addiere die Zähler. Der Nenner bleibt gleich.",
        f(x + " + " + y, den),
      ],
      4: [
        "Subtrahiere die Zähler. Der Nenner bleibt gleich.",
        f(x + " − " + y, den),
      ],
      6: ["Multipliziere den Zähler mit der Zahl.", f(n + " · " + k, d)],
      7: ["Multipliziere den Nenner mit der Zahl.", f(n, d + " · " + k)],
      8: [
        "Multipliziere Zähler mit Zähler und Nenner mit Nenner.",
        f(n + " · " + m, d + " · " + e),
      ],
    }[mode];
    add(
      rule,
      card(
        num,
        den,
        `${calculation} = ${f(num, den)}`,
        mode === 3 ? { first: x } : {},
      ),
    );
    const g = gcd(num, den);
    if (g > 1)
      add(
        num ? `Kürze durch ${g}.` : "Kein Teil bleibt übrig.",
        card(
          num / g,
          den / g,
          `${f(num, den)} = ${num ? f(num / g, den / g) : "0"}`,
        ),
      );
    return list;
  }

  function exercise() {
    const { mode, n, d, k, variant, items } = task;
    const list = [];
    const add = (text, html) =>
      list.push(
        `<h2>${list.length + 1}. ${text}</h2><section>${html}</section>`,
      );
    const formula = (text) => `<p class="comparison">${text}</p>`;
    const g = gcd(n, d);
    const reduced = f(n / g, d / g);
    let prompt, content, placeholder;
    if (mode === 9) {
      prompt = "Welcher Bruch ist blau? Lies ihn ohne Kürzen ab.";
      content = `<section>${card(n, d, "?")}</section>`;
      add(
        `Zähle alle gleich großen Teile. Der Nenner ist ${d}.`,
        card(0, d, f("?", d)),
      );
      add(`Davon sind ${n} blau markiert.`, card(n, d));
    }
    if (mode === 10 || mode === 11) {
      const sort = mode === 11;
      prompt = sort
        ? "Tippe die Brüche vom kleinsten zum größten an."
        : "Welcher Bruch hat denselben Wert? Wähle ihn aus.";
      const choices = items
        .map(
          ([a, b], i) =>
            `<button data-pick="${i}" aria-pressed="${selection.includes(i)}" ${sort && selection.includes(i) ? "disabled" : ""}>${f(a, b)}</button>`,
        )
        .join("");
      content =
        (sort ? "" : `<section>${card(n, d)}</section>`) +
        `<div class="actions">${choices}</div>`;
      if (sort) {
        content += `<div class="actions">${selection.map((i) => f(...items[i])).join(" &lt; ")}
          <button data-pick="-1" ${selection.length ? "" : "disabled"}>Zurück</button></div>`;
        const ordered = [...items].sort(([a, b], [v, w]) => a * w - v * b);
        add(
          "Vergleiche die Anteile an gleich großen Ganzen.",
          items.map((pair) => card(...pair)).join(""),
        );
        add(
          "Lies die Anteile vom kleinsten zum größten.",
          formula(ordered.map((pair) => f(...pair)).join(" &lt; ")),
        );
      } else {
        add(
          `Teile jedes Stück in ${k} gleich große Teile.`,
          card(n * k, d * k, "Gleicher Anteil", { group: k, columns: d }),
        );
        add(`Erweitere mit ${k}.`, formula(f(n, d) + " = " + f(n * k, d * k)));
      }
    }
    if (mode === 12) {
      prompt = "Tippe auf der Zahlengeraden die passende Stelle an.";
      const count = d * k;
      content =
        formula(f(n, d)) +
        `<div class="numberline" style="--step:${100 / count}%">` +
        range(0, count)
          .map(
            (i) =>
              `<button data-pick="${i}" aria-pressed="${selection[0] === i}" aria-label="Markierung ${i} von ${count}" style="left:${(100 * i) / count}%">${i === 0 || i === count ? "<span>" + i / count + "</span>" : ""}</button>`,
          )
          .join("") +
        "</div>";
      add(
        `Zwischen 0 und 1 liegen ${count} gleiche Abschnitte.`,
        formula(f(n, d) + " = " + f(n * k, count)),
      );
      add(
        `Gehe von 0 aus ${n * k} Abschnitte nach rechts.`,
        `<article><div>${f(n, d)}</div>${MTGFractionRenderer.render(n * k, count, { model: "strecke" })}</article>`,
      );
    }
    if (mode === 13) {
      prompt = "Welcher Bruch fehlt bis zum Ganzen?";
      content = `<section>${card(n, d, f(n, d) + " + ? = 1")}</section>`;
      add(
        `Das Ganze besteht aus ${d} Teilen. Davon sind ${n} blau.`,
        card(d, d, f(d, d), { first: n }),
      );
      add(
        "Zähle die orangefarbenen Teile.",
        formula(f(d, d) + " − " + f(n, d) + " = " + f(d - n, d)),
      );
    }
    if (mode === 14) {
      const part = k * n,
        whole = k * d;
      prompt = [
        "Wie groß ist der Bruchteil?",
        "Wie groß ist das Ganze?",
        "Welcher Anteil ist markiert? Kürze vollständig.",
      ][variant];
      placeholder = variant === 2 ? "z. B. 2/3" : "Ganze Zahl";
      const question = [
        f(n, d) + " von " + whole + " = ?",
        f(n, d) + " von ? = " + part,
        part + " von " + whole,
      ][variant];
      content = `<section>${card(n, d, question)}</section>`;
      if (variant === 2) {
        add(
          "Der Bruchteil steht oben, das Ganze unten.",
          formula(f(part, whole)),
        );
        add(`Kürze durch ${k * g}.`, card(n / g, d / g, reduced));
      } else {
        const start = variant === 0 ? whole : part;
        const units = variant === 0 ? d : n;
        const target = variant === 0 ? n : d;
        add(
          "Bestimme den Wert eines Teils.",
          card(1, d, `${start} : ${units} = ${k}`),
        );
        add(
          `Berechne den Wert von ${target} Teilen.`,
          card(target, d, `${k} · ${target} = ${k * target}`),
        );
      }
    }
    if (mode === 15) {
      const [from, to] = conversions[variant];
      const decimal = String(n / d).replace(".", ",");
      const percent = String((100 * n) / d).replace(".", ",") + " %";
      const formats = {
        Bruch: reduced,
        Dezimalzahl: decimal,
        Prozent: percent,
      };
      prompt = `Wandle die Angabe in ${to === "Bruch" ? "einen vollständig gekürzten Bruch" : to === "Prozent" ? "Prozent" : "eine Dezimalzahl"} um.`;
      placeholder = {
        Bruch: "z. B. 2/3",
        Dezimalzahl: "z. B. 0,25",
        Prozent: "z. B. 25 %",
      }[to];
      content = formula(formats[from] + " = ?");
      if (from === "Bruch")
        add(
          "Teile den Zähler durch den Nenner.",
          formula(n + " : " + d + " = " + decimal),
        );
      if (from === "Prozent")
        add(
          "Teile die Prozentzahl durch 100.",
          formula(percent.slice(0, -2) + " : 100 = " + decimal),
        );
      if (to === "Prozent")
        add(
          "Multipliziere die Dezimalzahl mit 100.",
          formula(decimal + " · 100 = " + percent.slice(0, -2)),
        );
      if (to === "Bruch") {
        const base = 10 ** decimal.split(",")[1].length;
        add(
          "Schreibe die Dezimalzahl als Bruch und kürze.",
          formula(f((n * base) / d, base) + " = " + reduced),
        );
      }
      add(
        "Alle drei Schreibweisen zeigen denselben Anteil.",
        card(n, d, reduced + " = " + decimal + " = " + percent),
      );
    }
    return { prompt, content, placeholder, list };
  }

  function problem() {
    const { mode, n, d, m, e, k } = task;
    const editing = mode === 0;
    const settings = editing
      ? { marked }
      : mode === 2 && !issue(task)
        ? { columns: d / k }
        : {};
    let cards = card(editing ? marked.size : n, d, f(n, d), settings);
    if (binary(mode)) cards += card(m, e, f(m, e), { orange: true });
    const tools = editing
      ? `<div class="actions">
      <button data-change="-1" aria-label="Ein Teil weniger">−</button>
      <span>${marked.size} von ${d} markiert</span>
      <button data-change="1" aria-label="Ein Teil mehr">+</button>
      <button data-change="0">Leeren</button></div>`
      : "";
    $("problem").innerHTML = `<section>${cards}</section>${tools}`;
  }

  function draw() {
    const { mode } = task;
    const error = issue(task);
    const extra = mode >= 9 && mode <= 15 ? exercise() : null;
    const list = error ? [] : extra ? extra.list : steps();
    const complete = shown >= list.length;
    main.classList.toggle("single", mode === 0 || mode === 5 || !!extra);
    $("model").closest("label").hidden = mode === 12;
    main.classList.toggle("all-models", $("model").value === "alle");
    main.classList.toggle("compare", mode === 5);
    main.classList.toggle(
      "stacked-models",
      !!shown && (mode === 1 || mode === 2),
    );
    $("solution").textContent =
      complete && !error ? "Lösung ausblenden" : "Lösung anzeigen";
    $("solution").disabled = !!error;
    $("next").disabled = !!error || complete;
    $("next").textContent =
      shown && !complete
        ? "Weiter (" + shown + "/" + list.length + ")"
        : "Nächster Schritt";
    $("prompt").textContent =
      error ||
      extra?.prompt ||
      prompts[mode] ||
      "Dividiere die Brüche und kürze vollständig.";
    $("answer").hidden = !!error || (complete && mode !== 0);
    $("entry").hidden = [0, 5, 10, 11, 12].includes(mode);
    $("value").placeholder = extra?.placeholder || "z. B. 2/3";
    $("sign").hidden = mode !== 5;
    $("steps").innerHTML = list.slice(0, shown).join("");
    if (error) $("problem").replaceChildren();
    else if (extra) $("problem").innerHTML = extra.content;
    else problem();
  }

  function reset(reveal) {
    selection.length = 0;
    marked.clear();
    if (reveal && task.mode === 0) {
      for (let i = 0; i < task.n; i++) marked.add(i);
    }
    $("feedback").textContent = $("value").value = $("sign").value = "";
    shown = reveal ? Infinity : 0;
    inputs();
    draw();
  }

  $("problem").onclick = (event) => {
    const button = event.target.closest("[data-pick]");
    if (button) {
      const i = +button.dataset.pick;
      if (i < 0) selection.pop();
      else if (task.mode === 11) {
        if (!selection.includes(i)) selection.push(i);
      } else selection[0] = i;
      $("feedback").textContent = "";
      $("problem").innerHTML = exercise().content;
      const focus =
        task.mode === 11
          ? $("problem").querySelector("[data-pick]:enabled")
          : $("problem").querySelector(`[data-pick="${i}"]`);
      focus?.focus({ preventScroll: true });
      return;
    }
    const { part, change } = event.target.dataset;
    if (task.mode || (part == null && change == null)) return;
    if (part != null) {
      if (!marked.delete(+part)) marked.add(+part);
    } else if (+change > 0) {
      const index = range(0, task.d - 1).find((i) => !marked.has(i));
      if (index != null) marked.add(index);
    } else if (+change < 0) marked.delete([...marked].at(-1));
    else marked.clear();
    $("feedback").textContent = "";
    problem();
    if (change != null)
      $("problem").querySelector(`[data-change="${change}"]`).focus();
  };
  $("answer").onsubmit = (event) => {
    event.preventDefault();
    $("feedback").textContent =
      task.mode === 0
        ? marked.size === task.n
          ? "Richtig!"
          : "Zähle die markierten Teile noch einmal."
        : check(
            task,
            task.mode === 11
              ? selection
              : [10, 12].includes(task.mode)
                ? selection[0]
                : task.mode === 5
                  ? $("sign").value
                  : $("value").value,
          );
  };
  $("answer").oninput = () => ($("feedback").textContent = "");
  $("model").onchange = draw;
  $("random").onclick = () => {
    task = tasks[task.mode] = generate(
      task.mode,
      $("level").selectedIndex,
      task,
    );
    reset(false);
  };
  $("solution").onclick = () => {
    shown = $("next").disabled ? 0 : Infinity;
    if (!shown && task.mode === 0) {
      marked.clear();
      $("feedback").textContent = "";
    }
    draw();
  };
  $("next").onclick = () => {
    shown++;
    draw();
    $("steps").lastElementChild?.previousElementSibling?.scrollIntoView({
      block: "nearest",
    });
  };
  function choose(mode) {
    task = tasks[mode];
    const index = groups.findIndex((g) => g.includes(mode));
    last[index] = mode;
    document
      .querySelectorAll("#groups button")
      .forEach((button, i) => button.setAttribute("aria-pressed", i === index));
    $("modes").replaceChildren(
      ...groups[index].map((id) => {
        const button = document.createElement("button");
        button.textContent = names[id];
        button.setAttribute("aria-pressed", id === mode);
        button.onclick = () => {
          choose(id);
          $("modes")
            .querySelector('[aria-pressed="true"]')
            .focus({ preventScroll: true });
        };
        return button;
      }),
    );
    reset(mode === 0 && shown === Infinity);
  }
  document
    .querySelectorAll("#groups button")
    .forEach((button, i) => (button.onclick = () => choose(last[i])));
  choose(0);
})();
