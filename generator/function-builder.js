// Konfiguration und Ausgabe für den Customizer. Die UI liefert die Zahlen.
globalThis.MTGFunctionBuilder = (() => {
  const solver = MTGFunctionSolver;
  const types = {
    l: ["Lineare Funktion", "ax + b", "Bestimme die Nullstelle."],
    q: [
      "Quadratische Funktion",
      "ax² + bx + c",
      "Bestimme die Nullstellen und den Scheitelpunkt.",
    ],
    p: [
      "Potenzfunktion",
      "a · xⁿ",
      "Bestimme Nullstellen, Definitionsbereich und Symmetrie.",
    ],
    e: ["Exponentialfunktion", "a · bˣ", "Untersuche Nullstellen und Verlauf."],
    s: [
      "Sinusfunktion",
      "a · sin(bx)",
      "Bestimme Amplitude, Periode, Nullstellen und Extremstellen im Bogenmaß.",
    ],
    z: [
      "Proportionalität",
      "k · x bzw. k / x",
      "Erläutere die Art der Zuordnung und ihren Zusammenhang.",
    ],
  };
  const powers = [-2, -1, 1, 2, 3];
  const defaults = () => ({
    md: "l",
    manual: false,
    a: 2,
    b: 1,
    c: -2,
    n: 2,
    type: "d",
    second: false,
    m: -1,
    d: 4,
    x: 2,
    value: false,
    table: false,
    graph: true,
    readEquation: false,
    analysis: true,
    shift: 1,
    factor: 2,
    testY: 3,
  });
  const math = (t) => "\\(" + t + "\\)";

  const sources = {
    equation: "Gleichung gegeben",
    graph: "Gleichung aus Graph ablesen",
    points: "Gleichung aus zwei Punkten",
    data: "Gleichung aus Wertetabelle",
    vertex: "Scheitelpunktform gegeben",
    match: "Graphen und Gleichungen zuordnen",
  };
  function sourceOptions({ md }) {
    return Object.fromEntries(
      Object.entries(sources).filter(
        ([id]) =>
          (id !== "points" || md === "l") &&
          (id !== "vertex" || md === "q") &&
          (id !== "data" || md !== "s"),
      ),
    );
  }
  function options({ md, second, source }) {
    const pair = md === "l" && second;
    const basic = {
      value: "Funktionswert",
      point: "Punkt ergänzen (y)",
      probe: "Punktprobe",
    };
    if ("lq".includes(md)) basic.inverse = "Argument (x)";
    if (source !== "data") basic.table = "Wertetabelle";
    if (!["graph", "match"].includes(source)) basic.graph = "Graph zeichnen";
    const properties = { roots: "Nullstellen" };
    if (md === "q")
      Object.assign(properties, {
        vertex: "Scheitelpunkt",
        convert: ["vertex", "graph"].includes(source)
          ? "Allgemeine Form"
          : "Scheitelpunktform",
      });
    if (pair)
      Object.assign(properties, {
        hit: "Schnittpunkt berechnen",
        plotHit: "Schnittpunkt grafisch",
      });
    if (pair || source === "match") properties.compare = "Verlauf vergleichen";
    if (md === "s")
      Object.assign(properties, { amplitude: "Amplitude", period: "Periode" });
    if (md === "z") properties.relation = "Zuordnung erklären";
    Object.assign(properties, {
      domain: "Definitionsbereich",
      range: "Wertebereich",
      symmetry: "Symmetrie",
      monotone: "Monotonie",
      extrema: "Extrempunkte",
      transform: "Transformation",
    });
    return { basic, properties };
  }
  function normalize(config) {
    const c = { ...defaults(), ...config };
    c.source = config.source ?? (config.readEquation ? "graph" : "equation");
    if (!Object.hasOwn(sourceOptions(c), c.source)) c.source = "equation";
    c.readEquation = c.source === "graph";
    if (c.source === "match" || c.readEquation) c.graph = false;
    if (c.source === "data") c.table = false;
    if (c.analysis) {
      const keys = {
        l: c.second ? ["roots", "hit"] : ["roots"],
        q: ["roots", "vertex"],
        p: ["roots", "domain", "symmetry"],
        e: ["roots", "monotone"],
        z: ["relation"],
        s: ["amplitude", "period", "roots", "extrema"],
      };
      for (const k of keys[c.md] ?? []) c[k] = true;
      c.analysis = false;
    }
    return c;
  }
  const num = (v) => solver.tex(solver.fd(v));
  const coord = (x, y) => "(" + num(x) + "\\mid " + num(y) + ")";
  const clean = (v) => Math.abs(v - Math.round(v * 1e4) / 1e4) < 1e-9;
  const approx = (v) => (clean(v) ? "=" : "\\approx ");
  function vertexTerm(f) {
    const copy = { ...f };
    solver.setQuadForm(copy, "w");
    if (solver.quadraticTermIsRounded(copy))
      throw Error(
        "Bitte Werte mit höchstens zwei Nachkommastellen in der Scheitelpunktform wählen.",
      );
    return solver.ts("q", copy);
  }
  function properties(md, r) {
    const { a, b, n, type } = r.f,
      v = r.vertex;
    const real = "\\mathbb R",
      positive = "]0;\\infty[",
      nonnegative = "[0;\\infty[";
    const odd = md === "p" && n % 2 !== 0;
    const neg = md === "p" && n < 0;
    const direct = md === "z" && type === "d";
    const abs = num(Math.abs(a)),
      k = ",\\ k\\in\\mathbb Z";
    const half = (x) =>
      a > 0 ? "[" + num(x) + ";\\infty[" : "]-\\infty;" + num(x) + "]";
    const dir = (x) => (x > 0 ? "steigend" : x < 0 ? "fallend" : "konstant");
    const p = {
      domain: math(real),
      range: math(real),
      extrema: "keine",
      roots: "keine",
      symmetry: "weder zur y-Achse noch zum Ursprung",
      monotone: dir(a),
    };
    if (r.roots?.length)
      p.roots = r.roots.map((x) => math("x" + approx(x) + num(x))).join(", ");
    if (md === "l") {
      if (!a) {
        p.range = math("\\{" + num(b) + "\\}");
        p.extrema = "konstant, keine strikten Extrempunkte";
        if (!b) p.roots = math(real);
      }
      if (!b) p.symmetry = "punktsymmetrisch zum Ursprung";
      if (!a) p.symmetry = "achsensymmetrisch zur y-Achse";
    }
    if (md === "q" || (md === "p" && n === 2)) {
      const { x, y } = v ?? { x: 0, y: 0 };
      p.vertex = math(
        "S" + (clean(x) && clean(y) ? "" : "\\approx ") + coord(x, y),
      );
      p.range = math((clean(y) ? "" : "\\approx ") + half(y));
      p.extrema = (a > 0 ? "Tiefpunkt " : "Hochpunkt ") + p.vertex;
      p.symmetry = "achsensymmetrisch zu " + math("x" + approx(x) + num(x));
      p.monotone =
        dir(-a) + " links und " + dir(a) + " rechts vom Scheitelpunkt";
    }
    if (md === "p") {
      if (!neg) p.roots = math("x=0");
      if (odd) p.symmetry = "punktsymmetrisch zum Ursprung";
      if (neg) {
        p.domain = math(real + "\\setminus\\{0\\}");
        p.range = odd ? p.domain : math(a > 0 ? positive : "]-\\infty;0[");
        p.monotone =
          dir(odd ? -a : a) + " für x < 0, " + dir(-a) + " für x > 0";
        if (!odd) p.symmetry = "achsensymmetrisch zur y-Achse";
      }
    }
    if (md === "z") {
      p.domain = p.range = math(direct ? nonnegative : positive);
      p.monotone = dir(direct ? 1 : -1);
      if (direct) {
        p.roots = math("x=0");
        p.extrema = "Randminimum im Ursprung";
      }
      p.relation = direct
        ? "Direkt proportional, der Quotient y/x ist für x > 0 konstant."
        : "Indirekt proportional, das Produkt xy ist konstant.";
    }
    if (md === "e") {
      p.range = math(a > 0 ? positive : "]-\\infty;0[");
      p.monotone = dir(a * (b - 1));
    }
    if (md === "s") {
      const w = num(Math.abs(b)),
        up = a * b > 0;
      const at = (sign) => "\\frac{" + sign + "\\pi/2+2k\\pi}{" + w + "}";
      p.amplitude = math("A=" + abs);
      p.period = math("T=\\frac{2\\pi}{" + w + "}");
      p.roots = math("x=\\frac{k\\pi}{" + w + "}" + k);
      p.symmetry = "punktsymmetrisch zum Ursprung";
      p.range = math("[-" + abs + ";" + abs + "]");
      p.extrema = math(
        "H(" +
          at(up ? "" : "-") +
          "\\mid " +
          abs +
          "),\\ T(" +
          at(up ? "-" : "") +
          "\\mid -" +
          abs +
          ")" +
          k,
      );
      p.monotone =
        dir(a * b) +
        " von " +
        math(at("-")) +
        " bis " +
        math(at("") + k) +
        ", dazwischen " +
        dir(-a * b);
    }
    return p;
  }
  function generate(config) {
    const c = normalize(config),
      md = c.md;
    if (!Object.hasOwn(types, md)) throw Error("Unbekannte Funktionsart.");
    const pair = md === "l" && c.second;
    const number = (k) => {
      const v = Number(String(c[k]).trim().replace(",", "."));
      if (
        !String(c[k]).trim() ||
        !Number.isFinite(v) ||
        Math.abs(v) > 100 ||
        Math.abs(Math.round(v * 100) - v * 100) > 1e-8
      )
        throw Error(
          "Bitte Zahlen von −100 bis 100 mit höchstens zwei Nachkommastellen eingeben.",
        );
      return v;
    };
    const f = { a: number("a") };
    if ("lqes".includes(md)) f.b = number("b");
    if (md === "q") Object.assign(f, { form: "g", c: number("c") });
    if (md === "p") {
      f.n = number("n");
      if (!powers.includes(f.n))
        throw Error("Bitte einen Exponenten auswählen.");
    }
    if (md === "z") f.type = c.type === "i" ? "i" : "d";
    if (f.a === 0 || (md === "s" && f.b === 0))
      throw Error("Der Faktor darf nicht 0 sein.");
    if (md === "z" && f.a <= 0) throw Error("k muss positiv sein.");
    if (md === "e" && (f.b <= 0 || f.b === 1))
      throw Error("Die Basis muss positiv und ungleich 1 sein.");
    const list = [f];
    if (pair) list.push({ a: number("m"), b: number("d") });
    const xs =
      md === "z"
        ? c.source === "data"
          ? [1, 2, 4, 5, 10]
          : [1, 2, 3, 4, 5]
        : [-2, -1, 0, 1, 2];
    const results = list.map((v) => solver.berechne(md, v, xs));
    const given = results
      .map((r, i) => math(solver.NM[i] + "(x)=" + r.tex))
      .join(" und ");
    const prompts = [],
      answers = [];

    const goal = (question, answer) => {
      prompts.push(question);
      answers.push(answer);
    };
    const each = (fn) =>
      results
        .map((r, i) => (pair ? solver.NM[i] + ": " : "") + fn(r, i))
        .join("<br>");
    const vertexGiven = md === "q" && c.source === "vertex";
    let header = vertexGiven ? math("f(x)=" + vertexTerm(f)) : given;
    const match = c.source === "match";
    if (match || c.readEquation || ["points", "data"].includes(c.source))
      header = "";
    if (c.source === "points") {
      goal(
        "Bestimme die Geradengleichung" +
          (pair ? "en" : "") +
          " aus den Punkten.<br>" +
          each((r) =>
            math("A" + coord(-1, r.werte[1]) + ",\\ B" + coord(2, r.werte[4])),
          ),
        each(({ f: { a, b } }, i) =>
          math(
            "m=\\frac{" +
              num(2 * a + b) +
              "-(" +
              num(b - a) +
              ")}{2-(-1)}=" +
              num(a) +
              ",\\ b=" +
              num(b - a) +
              "+(" +
              num(a) +
              ")=" +
              num(b) +
              "\\Rightarrow " +
              solver.NM[i] +
              "(x)=" +
              results[i].tex,
          ),
        ),
      );
    }
    const targetX =
      c.point || c.probe || (c.inverse && "lq".includes(md)) ? number("x") : 0;
    const yAt = (r) => {
      const y = solver.fnOf(md, r.f)(targetX);
      if (!Number.isFinite(y) || Math.abs(y) > 1e8)
        throw Error("Bitte einen anderen x-Wert im Definitionsbereich wählen.");
      return y;
    };
    if (c.point)
      goal(
        "Ergänze für jeden gegebenen Graphen " +
          math("P(" + num(targetX) + "\\mid y)") +
          ".",
        each((r, i) =>
          math(
            "y=" +
              solver.NM[i] +
              "(" +
              num(targetX) +
              ")" +
              approx(yAt(r)) +
              num(yAt(r)),
          ),
        ),
      );
    if (c.probe) {
      const y = c.manual
        ? number("testY")
        : Math.round(yAt(results[0]) * 100) / 100 + (c.offPoint ? 1 : 0);
      const rounded = results.some(
        (r) => Math.abs(yAt(r) * 100 - Math.round(yAt(r) * 100)) > 1e-8,
      );
      goal(
        "Prüfe für " +
          (pair ? "beide Graphen" : "den Graphen") +
          ", ob " +
          math("P" + coord(targetX, y)) +
          " darauf liegt." +
          (rounded ? " Vergleiche auf zwei Nachkommastellen." : ""),
        each(
          (r, i) =>
            math(
              solver.NM[i] +
                "(" +
                num(targetX) +
                ")" +
                (rounded ? "\\approx " : "=") +
                solver.tex(solver.d2(yAt(r))),
            ) + (solver.d2(yAt(r)) === solver.d2(y) ? " – ja." : " – nein."),
        ),
      );
    }
    if (c.inverse && "lq".includes(md)) {
      goal(
        "Bestimme alle passenden Argumente.<br>" +
          each((r, i) => {
            if (!clean(yAt(r)))
              throw Error(
                "Bitte für die Umkehraufgabe einen einfacheren x-Wert wählen.",
              );
            return math(solver.NM[i] + "(x)=" + num(yAt(r)));
          }),
        each((r) => {
          if (!r.f.a) return math("x\\in\\mathbb R");
          const other = md === "q" ? 2 * r.vertex.x - targetX : targetX;
          return (
            math(r.tex + "=" + num(yAt(r)) + "\\Rightarrow x=" + num(targetX)) +
            (Math.abs(other - targetX) > 1e-9
              ? " oder " + math("x" + approx(other) + num(other))
              : "")
          );
        }),
      );
    }
    if (c.convert && md === "q") {
      const expand = vertexGiven || c.readEquation;
      goal(
        "Wandle die Gleichung in die " +
          (expand ? "allgemeine Form" : "Scheitelpunktform") +
          " um.",
        math("f(x)=" + (expand ? results[0].tex : vertexTerm(f))),
      );
    }
    if (c.transform) {
      const shift = number("shift"),
        factor = number("factor");
      if (!factor || (!shift && factor === 1))
        throw Error("Wähle einen Faktor ungleich 0 und eine Veränderung.");
      const delta = shift ? (shift > 0 ? "+" : "-") + num(Math.abs(shift)) : "";
      const prefix = factor === 1 ? "" : factor === -1 ? "-" : num(factor);
      const steps = [];
      if (factor < 0) steps.push("Spiegelung an der x-Achse");
      if (Math.abs(factor) !== 1)
        steps.push(
          (Math.abs(factor) > 1 ? "Streckung" : "Stauchung") +
            " in y-Richtung mit Faktor " +
            math(num(Math.abs(factor))),
        );
      if (shift)
        steps.push(
          "Verschiebung um " +
            math(num(Math.abs(shift))) +
            " nach " +
            (shift > 0 ? "oben" : "unten"),
        );
      goal(
        "Beschreibe die Veränderung des Graphen von f für " +
          math("h(x)=" + prefix + "f(x)" + delta) +
          " und gib h(x) an.",
        steps.join(", danach ") +
          ". " +
          math("h(x)=" + prefix + "(" + results[0].tex + ")" + delta),
      );
    }
    if (
      pair &&
      (match || c.readEquation) &&
      f.a === list[1].a &&
      f.b === list[1].b
    )
      throw Error("Bitte zwei verschiedene Geraden wählen.");
    if (c.readEquation) {
      const form =
        md === "q"
          ? "a(x − d)² + e"
          : md === "z"
            ? f.type === "i"
              ? "k / x"
              : "k · x"
            : types[md][1];
      prompts.unshift(
        (pair
          ? "Lies die Funktionsgleichungen von f und g aus den Graphen ab."
          : "Lies die Funktionsgleichung aus dem Graphen ab.") +
          " Verwende die Form " +
          form +
          "." +
          (c.manual ? " Gib bei Bedarf Näherungswerte an." : ""),
      );
      answers.unshift(md === "q" ? math("f(x)=" + vertexTerm(f)) : given);
    }
    const format = (v) =>
      Number.isFinite(v) ? solver.d2(v) : "nicht definiert";
    if (c.value) {
      const x = number("x");
      prompts.push(
        "Berechne " +
          list
            .map((_, i) =>
              math(solver.NM[i] + "(" + solver.tex(solver.fmt(x)) + ")"),
            )
            .join(" und ") +
          ".",
      );
      answers.push(
        list
          .map((v, i) => {
            const y = solver.fnOf(md, v)(x);
            if (!Number.isFinite(y))
              return (
                solver.NM[i] + "(" + solver.fmt(x) + ") ist nicht definiert."
              );
            return math(
              solver.NM[i] +
                "(" +
                solver.tex(solver.fmt(x)) +
                ")" +
                (Math.abs(y - Math.round(y * 100) / 100) < 1e-10
                  ? "="
                  : "\\approx ") +
                solver.tex(format(y)),
            );
          })
          .join(", "),
      );
    }
    if (c.table || c.source === "data") {
      const row = (name, values) =>
        "<tr><th>" +
        name +
        "</th>" +
        values.map((x) => "<td>" + x + "</td>").join("") +
        "</tr>";
      const table = (filled) =>
        '<table class="function-table">' +
        row("x", xs) +
        results
          .map((r, i) =>
            row(
              solver.NM[i] + "(x)",
              r.werte.map((v) => (filled ? format(v) : "")),
            ),
          )
          .join("") +
        "</table>";
      if (c.source === "data") {
        if (
          results.some((r) =>
            r.werte.some(
              (y) =>
                Number.isFinite(y) &&
                Math.abs(y - Math.round(y * 100) / 100) > 1e-8,
            ),
          )
        )
          throw Error(
            "Wähle für die Tabelle Werte mit höchstens zwei Nachkommastellen.",
          );
        prompts.unshift(
          "Bestimme " +
            (pair
              ? "beide Geradengleichungen"
              : "die Funktionsgleichung der Form " + types[md][1]) +
            "." +
            table(true),
        );
        answers.unshift(given);
      } else {
        prompts.push(
          "Vervollständige die Wertetabelle. Runde bei Bedarf auf zwei Nachkommastellen." +
            table(false),
        );
        answers.push(table(true));
      }
    }
    if (c.graph || c.readEquation || match || (pair && c.plotHit)) {
      const opts = {
        W: 420,
        H: 320,
        sc: 30,
        step: 1,
        gridStep: 0.5,
        zero: !!c.roots,
        tri: md === "l" && !pair,
      };
      if (md === "z") Object.assign(opts, { ox: 32, oy: 285 });
      // Achsenabschnitte und wichtige Punkte mit Platz für die Beschriftung.
      const points = results.map((r) => [0, solver.fnOf(md, r.f)(0)]);
      if (pair && (!c.readEquation || c.plotHit)) {
        const hit = solver.lineIntersection(...list);
        if (hit) points.push([hit.x, hit.y]);
      }
      if (md === "q") {
        const { vertex, roots } = results[0];
        points.push([vertex.x, vertex.y], ...roots.map((x) => [x, 0]));
      }
      if (md === "s") points.push([0, f.a]);
      for (const [x, y] of points) {
        if (Number.isFinite(y))
          opts.sc = Math.min(opts.sc, 184 / Math.abs(x), 132 / Math.abs(y));
      }
      if (opts.sc < 26) {
        const target = 30 / opts.sc;
        const decade = 10 ** Math.floor(Math.log10(target));
        opts.step = decade * [1, 2, 5, 10].find((v) => v * decade >= target);
        opts.gridStep = opts.step / 2;
      }

      const draw = (data, details = false) =>
        MTGFunctionRenderer.zeichneAlsSvg(data, {
          ...opts,
          details,
          reveal: false,
        });
      if (c.readEquation) prompts[0] += "<br>" + draw(results);
      if (match) {
        const alt = { ...f, a: md === "z" ? f.a * 2 : -f.a };
        if (md === "q") Object.assign(alt, { b: -f.b, c: -f.c });
        const choices = pair ? results : [results[0], solver.berechne(md, alt)];
        const ordered = c.swap ? [...choices].reverse() : choices;
        const svg = draw(ordered)
          .replaceAll(">f</text>", ">A</text>")
          .replaceAll(">g</text>", ">B</text>");
        header = choices
          .map((r, i) => math(solver.NM[i] + "(x)=" + r.tex))
          .join(" und ");
        prompts.unshift(
          "Ordne die Gleichungen den Graphen A und B zu." +
            (pair ? "" : " Bearbeite weitere Aufgaben nur für f.") +
            "<br>" +
            svg,
        );
        answers.unshift(
          c.swap ? "A gehört zu g, B zu f." : "A gehört zu f, B zu g.",
        );
        if (!pair && c.compare)
          goal(
            "Beschreibe, wie g aus f hervorgeht.",
            md === "z"
              ? "Streckung in y-Richtung mit Faktor 2."
              : md === "l"
                ? "Spiegelung an der y-Achse."
                : "Spiegelung an der x-Achse.",
          );
      }
      if (c.graph)
        goal(
          pair ? "Zeichne beide Graphen." : "Zeichne den Graphen.",
          draw(results, true),
        );
      if (pair && c.plotHit && !c.graph && !c.readEquation && !match)
        prompts.push(draw(results));
    }
    if (pair) {
      const g = list[1],
        hit = solver.lineIntersection(f, g);
      if (c.hit || c.plotHit) {
        const how =
          c.hit && c.plotHit
            ? "grafisch und rechnerisch"
            : c.hit
              ? "rechnerisch"
              : "grafisch";
        prompts.push("Bestimme den Schnittpunkt " + how + ".");
        if (!(c.hit && c.roots))
          answers.push(
            (c.hit
              ? math(results[0].tex + "=" + results[1].tex) + "<br>"
              : "") +
              (hit
                ? math(
                    "S" +
                      (clean(hit.x) && clean(hit.y) ? "" : "\\approx ") +
                      coord(hit.x, hit.y),
                  )
                : f.b === g.b
                  ? "Identische Geraden, unendlich viele Schnittpunkte."
                  : "Parallele Geraden, kein Schnittpunkt."),
          );
      }
      if (c.compare)
        goal(
          "Vergleiche Richtung und Steilheit der Geraden.",
          each((r) => properties(md, r).monotone) +
            ". " +
            (Math.abs(f.a) === Math.abs(g.a)
              ? "Beide sind gleich steil."
              : (Math.abs(f.a) > Math.abs(g.a) ? "f" : "g") + " ist steiler."),
        );
    }
    const facts = results.map((r) => properties(md, r));
    const fullSolution =
      (md === "l" && c.roots && (!pair || c.hit)) ||
      (md === "q" && c.roots && c.vertex);
    for (const [key, label] of Object.entries(options(c).properties)) {
      if (!c[key] || !Object.hasOwn(facts[0], key)) continue;
      const question = {
        relation: "Erläutere die Art der Zuordnung.",
        symmetry:
          md === "q"
            ? "Bestimme die Symmetrieachse."
            : "Prüfe auf Symmetrie zur y-Achse oder zum Ursprung.",
        monotone: "Untersuche die Monotonie.",
        vertex: vertexGiven
          ? "Lies den Scheitelpunkt ab."
          : "Bestimme den Scheitelpunkt.",
      };
      const article = {
        domain: "den",
        range: "den",
        period: "die",
        amplitude: "die",
      };
      prompts.push(
        question[key] ??
          "Bestimme " + (article[key] ?? "die") + " " + label + ".",
      );
      if (fullSolution && ["roots", "vertex"].includes(key)) {
        if (key === "roots")
          answers.push(solver.loesung(md, list, { hinweis: false }));
      } else answers.push(label + "<br>" + each((r, i) => facts[i][key]));
    }
    if (md === "s")
      header = "Winkel im Bogenmaß." + (header ? "<br>" + header : "");
    if (!prompts.length) throw Error("Bitte mindestens ein Ziel auswählen.");
    const text = (header ? header + "<br>" : "") + prompts.join("<br>");
    return {
      type: "",
      functionConfig: c,
      textDisplay: text,
      textPrint: text,
      solution:
        '<div class="function-solution">' + answers.join("<br>") + "</div>",
      punkte: 0,
    };
  }
  return {
    types,
    powers,
    defaults,
    generate,
    normalize,
    options,
    sourceOptions,
  };
})();
