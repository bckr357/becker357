(() => {
  const controls = document.querySelector("#inputs");
  const solution = document.querySelector("#solution");
  let revealed = true;
  const main = document.querySelector("main");
  const model = document.querySelector("#model");
  const buttons = document.querySelectorAll("nav button");
  const operators = { 3: "+", 4: "−", 5: "?", 8: "·" };
  const integer = document.createElement("select");
  integer.setAttribute("aria-label", "Ganze Zahl");
  const integers = Array.from({ length: 21 }, (_, i) => i - 10);
  options(integer, integers, 3);
  let mode = 0;

  function options(select, values, value) {
    select.replaceChildren(...values.map(v => new Option(v, v, false, v === value)));
  }

  function pair(id, n, d) {
    const group = document.createElement("div");
    group.id = id;
    group.className = "pair";
    const top = document.createElement("select");
    const bottom = document.createElement("select");
    top.setAttribute("aria-label", "Zähler " + id.toUpperCase());
    bottom.setAttribute("aria-label", "Nenner " + id.toUpperCase());
    options(bottom, Array.from({ length: 12 }, (_, i) => i + 1), d);
    const update = value => options(top, Array.from({ length: +bottom.value + 1 }, (_, i) => i), Math.min(value, +bottom.value));
    update(n);
    bottom.onchange = () => update(+top.value);
    group.append(top, bottom);
    function set(n, d) {
      bottom.value = d;
      update(n);
    }
    return { group, read: () => [+top.value, +bottom.value], set };
  }

  const a = pair("a", 1, 2);
  const b = pair("b", 1, 3);
  const factor = document.createElement("select");
  options(factor, [2, 3, 4, 5, 6], 2);
  const divisor = document.createElement("select");
  const label = document.createElement("label");

  function gcd(a, b) {
    return b ? gcd(b, a % b) : a;
  }

  function fraction(n, d) {
    return `<span class="fraction"><span>${n}</span><span>${d}</span></span>`;
  }

  function card(n, d, title = fraction(n, d), colors = {}) {
    const render = value => MTGFractionRenderer.render(n, d, { model: value, ...colors });
    const svg = model.value === "alle"
      ? Array.from(model.options).filter(o => o.value !== "alle")
        .map(o => `<figure><figcaption>${o.text}</figcaption>${render(o.value)}</figure>`).join("")
      : render(model.value);
    return `<article><div>${title}</div>${svg}</article>`;
  }

  function product(n, d, m, e) {
    const divide = mode === 7;
    const twoFractions = mode === 8;
    const k = +integer.value;
    const multiplier = twoFractions ? m : divide ? Math.sign(k) : k;
    const numerator = n * multiplier;
    const denominator = d * (twoFractions ? e : divide ? Math.abs(k) : 1);
    const size = Math.abs(numerator);
    const g = gcd(size, denominator);
    const sign = numerator < 0 ? "−" : "";
    const simplified = denominator === g ? String(size / g) : fraction(size/g, denominator/g);
    const reduced = g > 1 || denominator === 1 ? " = " + sign + simplified : "";
    const step = divide ? fraction(n, d + " · " + Math.abs(k))
      : fraction(n + " · " + Math.abs(multiplier), twoFractions ? d + " · " + e : d);
    let hint = divide ? "Multipliziere den Nenner mit dem Betrag des Divisors."
      : twoFractions ? "Multipliziere Zähler mit Zähler und Nenner mit Nenner."
      : "Multipliziere den Zähler mit der ganzen Zahl. Der Nenner bleibt gleich.";
    if (numerator < 0) hint += " Das Minus steht vor dem Bruch. Das Modell zeigt den Betrag.";
    let cards = card(n, d);
    if (twoFractions) cards += card(m, e, fraction(m, e), { orange: true });
    const equation = sign + step + " = " + sign + fraction(size, denominator) + reduced;
    return `<p>${hint}</p><section>${cards}${card(size, denominator, equation)}</section>`;
  }

  function draw() {
    main.classList.toggle("stacked-models", revealed && (mode === 1 || mode === 2));
    const [n, d] = a.read();
    const [m, e] = b.read();
    solution.textContent = revealed ? "Lösung ausblenden" : "Lösung anzeigen";
    if (mode === 2) {
      const divisors = [];
      for (let i = 2; i <= d; i++) if (!(n % i) && !(d % i)) divisors.push(i);
      if (divisors.length) {
        if (!label.isConnected) controls.append(label);
        const previous = +divisor.value;
        options(divisor, divisors, divisors.includes(previous) ? previous : divisors.at(-1));
      } else {
        label.remove();
        divisor.replaceChildren();
      }
    }
    if (!revealed) {
      const prompt = [
        "Stelle den Bruch im gewählten Modell dar.",
        `Erweitere den Bruch mit ${factor.value}.`,
        divisor.value ? `Kürze den Bruch durch ${divisor.value}.` : "Ist der Bruch kürzbar?",
        "Addiere die Brüche und kürze das Ergebnis vollständig.",
        "Subtrahiere den zweiten Bruch vom ersten und kürze das Ergebnis vollständig.",
        "Welches Zeichen passt? &lt;, &gt; oder =",
        "Multipliziere den Bruch mit der ganzen Zahl und kürze vollständig.",
        "Dividiere den Bruch durch die ganze Zahl und kürze vollständig.",
        "Multipliziere beide Brüche und kürze vollständig."
      ][mode];
      let task = mode === 0 ? card(0, d, fraction(n, d)) : card(n, d);
      if (operators[mode]) task += card(m, e, fraction(m, e), { orange: true });
      main.innerHTML = `<p>${prompt}</p><section>${task}</section>`;
      return;
    }
    if (mode >= 6) {
      main.innerHTML = product(n, d, m, e);
      return;
    }
    const original = card(n, d);
    let hint = `Das Ganze hat ${d} gleich große Teile. Blau markiert sind ${n} von ${d}.`;
    let result = original;
    if (mode === 1) {
      const k = +factor.value;
      hint = `Teile jedes Stück in ${k} gleich große Stücke. Der Anteil bleibt gleich.`;
      result += card(n*k, d*k, `${fraction(n + " · " + k, d + " · " + k)} = ${fraction(n*k, d*k)}`);
    } else if (mode === 2) {
      if (divisor.value) {
        const k = +divisor.value;
        hint = `Fasse je ${k} Teile zusammen. Der Anteil bleibt gleich.`;
        result += card(n/k, d/k, `${fraction(n + " : " + k, d + " : " + k)} = ${fraction(n/k, d/k)}`);
      } else {
        hint = "Kein gemeinsamer Teiler größer als 1. Probiere 4/6.";
      }
    } else if (operators[mode]) {
      const common = d * e / gcd(d, e);
      const x = n * (common / d);
      const y = m * (common / e);
      const action = { 3: "Addiere", 4: "Subtrahiere", 5: "Vergleiche" }[mode];
      hint = d === e ? `Die Teile sind gleich groß. ${action} die Zähler.`
        : `Die Teile sind unterschiedlich groß. Teile beide Ganzen in je ${common} gleiche Teile.`;
      const second = { orange: true };
      result += card(m, e, fraction(m, e), second);
      if (d !== e) {
        const expanded = (v, w) => `${fraction(v, w)} = ${fraction(v * (common / w), common)}`;
        result += `</section><p>Jetzt sind alle Teile gleich groß. ${action} die Zähler.</p><section>`;
        result += card(x, common, expanded(n, d)) + card(y, common, expanded(m, e), second);
      }
      if (mode === 5) {
        const sign = x < y ? "&lt;" : x > y ? "&gt;" : "=";
        const relation = x === y ? "Beide Anteile sind gleich groß." :
          `Der ${x > y ? "blaue" : "orangefarbene"} Anteil ist größer.`;
        main.innerHTML = `<p>${hint}</p><section>${result}</section>
          <p>${x} ${sign} ${y}. ${relation}</p>
          <p class="comparison">${fraction(n, d)} ${sign} ${fraction(m, e)}</p>`;
        return;
      }
      const value = mode === 3 ? x + y : x - y;
      const size = Math.abs(value);
      const g = gcd(size, common);
      const signed = (v, w) => (value < 0 ? "−" : "") + fraction(v, w);
      const reduced = value === 0 ? " = 0" : g > 1 ? " = " + signed(size/g, common/g) : "";
      const equation = `${fraction(x, common)} ${operators[mode]} ${fraction(y, common)} = ${signed(size, common)}${reduced}`;
      if (mode === 4) {
        const explanation = value < 0 ? "Du ziehst mehr ab, als vorhanden ist. Orange zeigt, wie viel fehlt."
          : "Orange wird abgezogen. Blau bleibt übrig.";
        result += `</section><p>${explanation}</p><section>`;
        result += card(Math.max(x, y), common, value < 0 ? "Vorhanden und fehlend" : "Aufteilung", { first: value < 0 ? x : size });
      }
      result += card(size, common, equation, mode === 3 ? { first: x } : { orange: value < 0 });
    }
    main.innerHTML = `<p>${hint}</p><section>${result}</section>`;
  }

  function choose(index) {
    mode = index;
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", i === mode));
    controls.replaceChildren(a.group);
    if (mode === 6 || mode === 7) {
      if (mode === 7 && +integer.value === 0) integer.value = 2;
      integer.options[integers.indexOf(0)].disabled = mode === 7;
      controls.append(mode === 6 ? "·" : ":", integer);
    }
    if (operators[mode]) controls.append(operators[mode], b.group);
    if (mode === 1 || mode === 2) {
      label.replaceChildren(...(mode === 1 ? ["Erweitern mit", factor] : ["Kürzen durch", divisor]));
      controls.append(label);
    }
    draw();
  }

  function randomTask() {
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const choices = [];
    for (let d = 2; d <= 12; d++) {
      for (let n = 1; n < d; n++) choices.push([n, d]);
    }
    const [oldN, oldD] = a.read();
    const [n, d] = pick(choices.filter(([v, w]) =>
      (v !== oldN || w !== oldD) && (mode !== 2 || gcd(v, w) > 1)));
    a.set(n, d);
    if (mode === 1) factor.value = pick([2, 3, 4, 5, 6]);
    if (mode === 2) divisor.replaceChildren();
    if (mode === 6 || mode === 7) integer.value = pick(integers.filter(v => Math.abs(v) >= 2 && Math.abs(v) <= 6));
    if (operators[mode]) {
      b.set(...pick(choices.filter(([v, w]) =>
        (v !== n || w !== d) && (mode === 8 ? d * w <= 48 : d * w / gcd(d, w) <= 36))));
    }
    revealed = false;
    draw();
  }

  document.querySelector("#random").onclick = randomTask;
  solution.onclick = () => {
    revealed = !revealed;
    draw();
  };
  buttons.forEach((button, i) => button.onclick = () => choose(i));
  controls.onchange = model.onchange = draw;
  choose(0);
})();
