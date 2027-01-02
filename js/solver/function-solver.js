// Alle Funktionen einer Berechnung teilen sich Winkeleinheit und Rundung.
globalThis.MTGFunctionSolver = (() => {
  const COL = ["#2563eb", "#dc2626", "#16a34a", "#9333ea", "#d97706"],
    NM = ["f", "g", "h", "i", "j"];

  const cache = new Map();
  function create({ unit = "rad", dec = true, rounding = "exakt" } = {}) {
    const key = [unit === "deg", !!dec, rounding === "durchgehend"].join("/");
    if (!cache.has(key))
      cache.set(key, Object.freeze(build(unit, dec, rounding)));
    return cache.get(key);
  }
  function build(unit, dec, rounding) {
    const r4 = (x) => Math.round(x * 1e4) / 1e4;
    const intermediate = (value) =>
      dec && rounding === "durchgehend" ? Math.round(value * 100) / 100 : value;
    const rat = (x) => {
      if (!isFinite(x)) return null;
      const sg = x < 0 ? -1 : 1,
        a = Math.abs(x);
      for (let q = 1; q <= 100; q++) {
        const p = Math.round(a * q);
        if (Math.abs(a - p / q) < 1e-9) return [sg * p, q];
      }
      return null;
    };
    const fd = (x) => {
      let v = r4(x);
      if (Object.is(v, -0)) v = 0;
      return String(v).replace(".", ",").replace("-", "−");
    };
    const d2 = (x) => {
      let v = Math.round(x * 100) / 100;
      if (Object.is(v, -0)) v = 0;
      return String(v).replace(".", ",").replace("-", "−");
    };
    const fmt = (x) => {
      if (!dec) {
        const r = rat(x);
        if (r && r[1] > 1)
          return (r[0] < 0 ? "−" : "") + Math.abs(r[0]) + "/" + r[1];
      }
      return dec ? d2(x) : fd(x);
    };
    const tex = (s) =>
      String(s)
        .replace(/(−?)(\d+)\/(\d+)/g, "$1\\frac{$2}{$3}")
        .replace(/(\d),(\d)/g, "$1{,}$2")
        .replace(/−/g, "-")
        .replace(/·/g, "\\cdot ")
        .replace(/⁻²/g, "^{-2}")
        .replace(/⁻¹/g, "^{-1}")
        .replace(/²/g, "^2")
        .replace(/³/g, "^3")
        .replace(/⁰/g, "^0")
        .replace(/ˣ/g, "^x")
        .replace(/sin\(/g, "\\sin(")
        .replace(/π/g, "\\pi ");
    const thtml = (s) =>
      String(s).replace(
        /(\d+)\/(\d+|x)/g,
        '<span class="fr"><i>$1</i><i>$2</i></span>',
      );
    const hv = (v) => {
      if (!isFinite(v))
        return '<span title="Nicht definiert" aria-label="Nicht definiert">–</span>';
      if (!dec) {
        const r = rat(v);
        if (r)
          return r[1] === 1
            ? d2(r[0])
            : (r[0] < 0 ? "−" : "") +
                `<span class="fr"><i>${Math.abs(r[0])}</i><i>${r[1]}</i></span>`;
      }
      return d2(v);
    };
    const pr = (x) => (x < 0 ? "(" + fmt(x) + ")" : fmt(x)),
      ex = (x) => Math.abs(r4(x) - x) < 1e-9;
    const mp = (m) => (m === 1 ? "x" : m === -1 ? "−x" : fmt(m) + "x"),
      ad = (v) => (v < 0 ? " − " + fmt(-v) : " + " + fmt(v));
    const term = (m, n) => {
      let s = m === 0 ? "" : mp(m);
      if (n !== 0 || m === 0)
        s = s === "" ? fmt(n) : s + (n < 0 ? " − " : " + ") + fmt(Math.abs(n));
      return s;
    };
    const sqp = (d) =>
      d === 0 ? "x²" : `(x ${d < 0 ? "−" : "+"} ${fmt(Math.abs(d))})²`;
    const termN = (p, q) => {
      let s = "x²";
      if (p !== 0)
        s +=
          (p < 0 ? " − " : " + ") +
          (Math.abs(p) === 1 ? "" : fmt(Math.abs(p))) +
          "x";
      if (q !== 0) s += (q < 0 ? " − " : " + ") + fmt(Math.abs(q));
      return s;
    };
    const termV = (d, e) =>
      sqp(d) + (e !== 0 ? (e < 0 ? " − " : " + ") + fmt(Math.abs(e)) : "");
    const termZ = (k, t) =>
      t === "i"
        ? String(fmt(k)).includes("/")
          ? `(${fmt(k)})/x`
          : `${fmt(k)}/x`
        : (k === 1 ? "" : fmt(k) + "·") + "x";
    const termS = (a, b) =>
      a === 0
        ? "0"
        : (a === 1 ? "" : a === -1 ? "−" : fmt(a) + "·") +
          "sin(" +
          (b === 1 ? "" : b === -1 ? "−" : fmt(b) + "·") +
          "x)";
    const SUP = { "-2": "⁻²", "-1": "⁻¹", 1: "", 2: "²", 3: "³" };
    // Beim reinen Darstellungswechsel bleiben die ursprünglichen Koeffizienten erhalten.
    const co = (f) =>
      f.coefficients ??
      (f.form === "n"
        ? [1, f.a, f.b]
        : f.form === "v"
          ? [1, 2 * f.a, f.a * f.a + f.b]
          : f.form === "w"
            ? [f.a, 2 * f.a * f.b, f.a * f.b * f.b + f.c]
            : [f.a, f.b, f.c]);
    function quadFormAllowed(form, a) {
      return form === "g" || (form === "w" ? a !== 0 : a === 1);
    }
    function setQuadForm(f, form) {
      const coefficients = co(f),
        [a, b, c] = coefficients;
      if (!quadFormAllowed(form, a)) return;
      if (form === "g") Object.assign(f, { a, b, c });
      else if (form === "n") Object.assign(f, { a: b, b: c });
      else {
        const d = b / (2 * a),
          e = c - (b * d) / 2;
        if (!Number.isFinite(d) || !Number.isFinite(e)) return;
        Object.assign(f, form === "v" ? { a: d, b: e } : { a, b: d, c: e });
      }
      f.form = form;
      f.coefficients = coefficients;
    }
    const linearRoot = (a, b) => (a === 0 ? null : -b / a);
    function lineIntersection(f, g) {
      const x = linearRoot(f.a - g.a, f.b - g.b);
      return x === null ? null : { x, y: fnOf("l", f)(x) };
    }
    function quadraticTermIsRounded(f) {
      const values =
        f.form === "n" || f.form === "v" ? [f.a, f.b] : [f.a, f.b, f.c];
      return values.some((value) => {
        const [numerator, denominator = "1"] = fmt(value)
          .replace("−", "-")
          .replace(",", ".")
          .split("/");
        return Number(numerator) / Number(denominator) !== value;
      });
    }
    function quadraticFacts(f) {
      const [a, b, c] = co(f);
      if (a === 0) return { a, b, c, roots: b === 0 ? [] : [linearRoot(b, c)] };
      const bSquared = b * b,
        fourAC = 4 * a * c,
        difference = bSquared - fourAC;
      const tolerance =
        4 * Number.EPSILON * Math.max(Math.abs(bSquared), Math.abs(fourAC));
      const discriminant = Math.abs(difference) <= tolerance ? 0 : difference;
      const x = -b / (2 * a),
        y = -discriminant / (4 * a);
      const roots =
        discriminant < 0
          ? []
          : discriminant === 0
            ? [x]
            : [
                (-b + Math.sqrt(discriminant)) / (2 * a),
                (-b - Math.sqrt(discriminant)) / (2 * a),
              ];
      return { a, b, c, discriminant, vertex: { x, y }, roots };
    }
    const allReal = { contains: () => true, tex: "\\mathbb{R}" };
    const nonzero = {
      contains: (x) => x !== 0,
      tex: "\\mathbb{R}\\setminus\\{0\\}",
    };
    const positive = { contains: (x) => x > 0, tex: "(0;\\,\\infty)" };
    const nonnegative = { contains: (x) => x >= 0, tex: "[0;\\,\\infty)" };
    const emptyDomain = { contains: () => false, tex: "\\varnothing" };
    function domainOf(mode, f) {
      if (mode === "p" && f.n < 0) return nonzero;
      if (mode === "e" && !(f.b > 0)) return emptyDomain;
      if (mode === "z")
        return f.a > 0
          ? f.type === "i"
            ? positive
            : nonnegative
          : emptyDomain;
      return allReal;
    }
    const termW = (a, d, e) => {
      const base =
        a === 0 ? "" : (a === 1 ? "" : a === -1 ? "−" : fmt(a)) + sqp(d);
      return base === ""
        ? fmt(e)
        : base + (e !== 0 ? (e < 0 ? " − " : " + ") + fmt(Math.abs(e)) : "");
    };
    const cf = (a, s) => (a === 1 ? s : a === -1 ? "−" + s : fmt(a) + s);
    const termG = (a, b, c) => {
      let s = a === 0 ? "" : cf(a, "x²");
      if (b !== 0)
        s +=
          s === ""
            ? cf(b, "x")
            : (b < 0 ? " − " : " + ") +
              (Math.abs(b) === 1 ? "x" : fmt(Math.abs(b)) + "x");
      if (c !== 0 || s === "")
        s += s === "" ? fmt(c) : (c < 0 ? " − " : " + ") + fmt(Math.abs(c));
      return s;
    };
    const termP = (a, n) =>
      a === 0 && n > 0
        ? "0"
        : (a === 1 ? "" : a === -1 ? "−" : fmt(a) + "·") + "x" + SUP[n];
    const termE = (c, b) =>
      c === 0
        ? "0"
        : (c === 1 ? "" : c === -1 ? "−" : fmt(c) + "·") + fmt(b) + "ˣ";
    const evaluateQuadratic = (a, b, c, x) => (a * x + b) * x + c;
    function fnOf(mode, f) {
      const domain = domainOf(mode, f);
      if (domain === emptyDomain) return () => NaN;
      if (mode === "l") return (x) => f.a * x + f.b;
      if (mode === "p")
        return (x) =>
          domain.contains(x) ? (f.a === 0 ? 0 : f.a * Math.pow(x, f.n)) : NaN;
      if (mode === "e") return (x) => (f.a === 0 ? 0 : f.a * Math.pow(f.b, x));
      if (mode === "z")
        return (x) =>
          domain.contains(x) ? (f.type === "i" ? f.a / x : f.a * x) : NaN;
      if (mode === "s")
        return (x) =>
          f.a * Math.sin(f.b * x * (unit === "deg" ? Math.PI / 180 : 1));
      const [a, b, c] = co(f);
      return (x) => evaluateQuadratic(a, b, c, x);
    }
    const termOf = (m, f) =>
      m === "l"
        ? term(f.a, f.b)
        : m === "p"
          ? termP(f.a, f.n)
          : m === "e"
            ? termE(f.a, f.b)
            : m === "s"
              ? termS(f.a, f.b)
              : m === "z"
                ? termZ(f.a, f.type)
                : f.form === "n"
                  ? termN(f.a, f.b)
                  : f.form === "v"
                    ? termV(f.a, f.b)
                    : f.form === "w"
                      ? termW(f.a, f.b, f.c)
                      : termG(f.a, f.b, f.c);
    const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
    const tf = (x) => tex(fmt(x)),
      tp = (x) => (x < 0 ? "(" + tf(x) + ")" : tf(x)),
      bp = (x) =>
        x < 0 || tf(x).includes("frac") ? `\\left(${tf(x)}\\right)` : tf(x),
      ts = (m, f) =>
        m === "z" && f.type === "i"
          ? `\\frac{${tf(f.a)}}{x}`
          : tex(termOf(m, f));
    const dd = (v) => d2(v).replace(",", "{,}").replace("−", "-");
    const eqs = (x) =>
      (dec ? Math.abs(x - Math.round(x * 100) / 100) < 1e-9 : !!rat(x))
        ? "="
        : "\\approx ";
    const Mx = (e, o, n) =>
      `<div class="st"><span>\\(${e}\\)</span>${o || n ? `<span class="op">${o ? `\\(\\mid ${o}\\)` : ""}${n ? " " + n : ""}</span>` : ""}</div>`;
    const res = (lab, e) =>
        `<div class="st"><span><b>${lab}</b> \\(${e}\\)</span></div>`,
      sub = (t) => `<div class="sub">${t}</div>`,
      hh = (N, t, c) => `<h4 style="color:${c}">\\(${N}(x)=${t}\\)</h4>`;
    const cxT = (v) =>
        `${v < 0 ? "-" : "+"}${Math.abs(v) === 1 ? "" : tf(Math.abs(v))}x`,
      adT = (v) => (v < 0 ? `-${tf(-v)}` : `+${tf(v)}`);
    function sr(D) {
      const v = Math.sqrt(D),
        rr = rat(v);
      if (rr && Math.abs(rr[0] / rr[1] - v) < 1e-9)
        return { v, t: tf(v), sym: false, rational: true };
      const r = !dec && rat(D);
      if (!r) return { v, t: tf(v), sym: false, rational: false };
      let out = 1,
        inn = r[0] * r[1];
      for (let f = 2; f * f <= inn; f++)
        while (inn % (f * f) === 0) {
          inn /= f * f;
          out *= f;
        }
      const g = gcd(out, r[1]),
        cn = out / g,
        cd = r[1] / g,
        rt = `${cn === 1 ? "" : cn}\\sqrt{${inn}}`;
      return {
        v,
        t: cd === 1 ? rt : `\\frac{${rt}}{${cd}}`,
        sym: true,
        rational: false,
      };
    }
    const pm = (b, s, sg) => {
      const v = b + sg * intermediate(s.v);
      return s.sym
        ? [
            `${b !== 0 ? tf(b) : ""}${sg > 0 ? (b !== 0 ? "+" : "") : "-"}${s.t}`,
            v,
          ]
        : [tf(v), v];
    };
    function zl(f, N, c) {
      const { a: m, b: n } = f;
      let o = hh(N, ts("l", f), c) + Mx(`${N}(x)=0`);
      if (m === 0)
        return (
          o +
          Mx(
            `0=${tf(n)}`,
            "",
            n === 0
              ? "wahre Aussage für jedes x → unendlich viele Nullstellen"
              : "falsche Aussage → keine Nullstelle (Graph parallel zur x-Achse)",
          )
        );
      const dv = m !== 1 ? `:\\,${tp(m)}` : "",
        sb = n > 0 ? `-${tf(n)}` : `+${tf(-n)}`,
        x = linearRoot(m, n);
      o += Mx(`0=${ts("l", f)}`, n !== 0 ? sb : dv);
      if (n !== 0) o += Mx(`${tf(-n)}=${tex(mp(m))}`, dv);
      return (
        o +
        Mx(`x${eqs(x)}${tf(x)}`) +
        res("Nullstelle:", `N\\left(${tf(x)}\\mid 0\\right)`)
      );
    }
    function cl(A, B, Na, Nb) {
      let o =
        `<h4>Schnittpunkt von ${Na} und ${Nb}</h4>` + Mx(`${Na}(x)=${Nb}(x)`);
      const m1 = A.a,
        n1 = A.b,
        m2 = B.a,
        n2 = B.b,
        t1 = ts("l", A),
        t2 = ts("l", B);
      if (m1 === m2)
        return (
          o +
          Mx(
            `${t1}=${t2}`,
            "",
            n1 === n2
              ? "Die Graphen sind identisch → unendlich viele gemeinsame Punkte"
              : "Gleicher Anstieg, verschiedene y-Achsenabschnitte → parallel, kein Schnittpunkt",
          )
        );
      const d = m1 - m2,
        delta = n2 - n1,
        exactX = delta / d;
      const x = intermediate(exactX),
        y = m1 * x + n1;
      const divide = d !== 1 ? " :\\," + tp(d) : "";
      const shift = n1 > 0 ? "-" + tf(n1) : n1 < 0 ? "+" + tf(-n1) : divide;
      const removeSlope = m2 > 0 ? "-" + tex(mp(m2)) : "+" + tex(mp(-m2));
      o += Mx(t1 + "=" + t2, m2 === 0 ? shift : removeSlope);
      if (m2 !== 0) o += Mx(tex(term(d, n1)) + "=" + tf(n2), shift);
      if (n1 !== 0) o += Mx(tex(mp(d)) + "=" + tf(delta), divide);
      const operand =
        eqs(x) === "="
          ? tp(x)
          : "\\left(\\frac{" + tf(delta) + "}{" + tf(d) + "}\\right)";
      if (d !== 1) o += Mx("x" + eqs(exactX) + tf(exactX));
      o += Mx(
        Na +
          "(" +
          operand +
          ")=" +
          tp(m1) +
          "\\cdot " +
          operand +
          (n1 ? adT(n1) : "") +
          eqs(y) +
          tf(y),
      );
      return (
        o +
        res("Schnittpunkt:", "S\\left(" + tf(x) + "\\mid " + tf(y) + "\\right)")
      );
    }
    function fin(o, b, rad) {
      if (rad < 0)
        return (
          o +
          Mx(
            "\\text{Radikand}<0",
            "",
            "→ keine Nullstelle (Parabel schneidet die x-Achse nicht)",
          )
        );
      if (rad === 0)
        return (
          o +
          Mx(`x${eqs(b)}${tf(b)}`) +
          res("Nullstelle (doppelt):", `N\\left(${tf(b)}\\mid 0\\right)`)
        );
      const s = sr(rad),
        [t1, v1] = pm(b, s, 1),
        [t2, v2] = pm(b, s, -1);
      o += Mx(`\\sqrt{${tf(rad)}}${s.sym ? "=" : eqs(s.v)}${s.t}`);
      const ln = (k, t, v) =>
        Mx(
          `x_${k}${s.sym ? "=" : eqs(v)}${t}${s.sym ? `\\approx ${dd(v)}` : ""}`,
        );
      return (
        o +
        ln(1, t1, v1) +
        ln(2, t2, v2) +
        res(
          "Nullstellen:",
          `N_1\\left(${t1}\\mid 0\\right),\\;N_2\\left(${t2}\\mid 0\\right)`,
        )
      );
    }
    function zq(f, N, c) {
      const { a, b } = f,
        facts = quadraticFacts(f);
      let o = hh(N, ts("q", f), c);
      if (quadraticTermIsRounded(f))
        o += `<div class="hint">Die angezeigten Koeffizienten sind gerundet. Die Ergebnisse beruhen auf den ungerundeten Werten.</div>`;
      if (facts.a === 0) {
        const kind = facts.b === 0 ? "eine konstante" : "eine lineare";
        return (
          o +
          `<div class="hint">a = 0: Der Term beschreibt ${kind} Funktion.</div>` +
          zl({ a: facts.b, b: facts.c }, N, c).replace(/^<h4.*?<\/h4>/, "")
        );
      }
      const xs = intermediate(facts.vertex.x),
        ys = fnOf("q", f)(xs);
      if (f.form === "w") {
        const A = f.a,
          d = f.b,
          e = f.c;
        const r = facts.discriminant / (4 * A * A);
        o +=
          sub("Nullstellen") +
          Mx(`${N}(x)=0`) +
          Mx(
            `0=${ts("q", f)}`,
            e !== 0 ? (e > 0 ? `-${tf(e)}` : `+${tf(-e)}`) : "",
          );
        if (e !== 0)
          o += Mx(
            `${tf(-e)}=${tex(termW(A, d, 0))}`,
            A !== 1 ? `:\\,${tp(A)}` : "",
          );
        if (A !== 1 || e === 0)
          o += Mx(
            `${tf(r)}=${tex(sqp(d))}`,
            "",
            "Wurzel ziehen (beide Vorzeichen)",
          );
        if (r >= 0)
          o +=
            Mx(
              `x${d === 0 ? "" : (d < 0 ? "-" : "+") + tf(Math.abs(d))}=\\pm\\sqrt{${tf(r)}}`,
              d !== 0 ? (d > 0 ? `-${tf(d)}` : `+${tf(-d)}`) : "",
            ) + Mx(`x_{1,2}=${tf(-d)}\\pm\\sqrt{${tf(r)}}`);
        o = fin(o, xs, r);
        return (
          o +
          sub("Scheitelpunkt") +
          Mx(`${N}(x)=${ts("q", f)}`) +
          Mx(`x_S=-d=${tf(-d)},\\ y_S=e=${tf(e)}`) +
          res("Scheitelpunkt:", `S\\left(${tf(-d)}\\mid ${tf(e)}\\right)`)
        );
      }
      if (f.form === "g") {
        const A = a,
          B = b,
          C = f.c;
        const D = facts.discriminant,
          den = 2 * A;
        o +=
          sub("Nullstellen") +
          Mx(`${N}(x)=0`) +
          Mx(`0=${ts("q", f)}`, "", "abc-Formel") +
          Mx("x_{1,2}=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}") +
          Mx(
            `D=b^2-4ac=${bp(B)}^2-4\\cdot${tp(A)}\\cdot${tp(C)}${eqs(D)}${tf(D)}`,
          );
        if (D < 0)
          o += Mx(
            "D<0",
            "",
            "→ keine Nullstelle (Parabel schneidet die x-Achse nicht)",
          );
        else if (D === 0)
          o +=
            Mx("D=0", "", "→ eine (doppelte) Nullstelle") +
            Mx(`x=-\\frac{b}{2a}${eqs(xs)}${tf(xs)}`) +
            res("Nullstelle:", `N\\left(${tf(xs)}\\mid 0\\right)`);
        else {
          const s = sr(D);
          if (dec && eqs(s.v) !== "=")
            s.t = rounding === "exakt" ? "\\sqrt{" + tf(D) + "}" : tf(s.v);
          o += Mx(`x_{1,2}=\\frac{${tf(-B)}\\pm\\sqrt{${tf(D)}}}{${tf(den)}}`);
          if (s.sym || eqs(s.v) === "=") o += Mx(`\\sqrt{${tf(D)}}=${s.t}`);
          const ln = (k, sg) => {
            const v = (-B + sg * intermediate(s.v)) / den,
              num = `${tf(-B)}${sg > 0 ? "+" : "-"}${s.t}`;
            return [
              Mx(
                `x_${k}=\\frac{${num}}{${tf(den)}}${s.sym ? `\\approx ${dd(v)}` : `${eqs(v)}${tf(v)}`}`,
              ),
              s.sym ? `\\frac{${num}}{${tf(den)}}` : tf(v),
            ];
          };
          const [l1, t1] = ln(1, 1),
            [l2, t2] = ln(2, -1);
          o +=
            l1 +
            l2 +
            res(
              "Nullstellen:",
              `N_1\\left(${t1}\\mid 0\\right),\\;N_2\\left(${t2}\\mid 0\\right)`,
            );
        }
        const operand =
          eqs(xs) === "="
            ? bp(xs)
            : "\\left(\\frac{" + tf(-B) + "}{" + tf(den) + "}\\right)";
        return (
          o +
          sub("Scheitelpunkt") +
          Mx(
            "x_S=-\\frac{b}{2a}=-\\frac{" +
              tp(B) +
              "}{2\\cdot" +
              tp(A) +
              "}" +
              eqs(facts.vertex.x) +
              tf(xs),
          ) +
          Mx(
            "y_S=" +
              N +
              "(" +
              operand +
              ")=" +
              tp(A) +
              "\\cdot" +
              operand +
              "^2+" +
              tp(B) +
              "\\cdot" +
              operand +
              "+" +
              tp(C) +
              eqs(ys) +
              tf(ys),
          ) +
          res(
            "Scheitelpunkt:",
            "S\\left(" + tf(xs) + "\\mid " + tf(ys) + "\\right)",
          )
        );
      }
      o += sub("Nullstellen") + Mx(`${N}(x)=0`);
      if (f.form === "n") {
        const h = a / 2,
          D = facts.discriminant / 4;
        o +=
          Mx(`0=${ts("q", f)}`, "", "pq-Formel") +
          Mx(
            "x_{1,2}=-\\frac{p}{2}\\pm\\sqrt{\\left(\\frac{p}{2}\\right)^2-q}",
          ) +
          Mx(
            `x_{1,2}=-\\frac{${tp(a)}}{2}\\pm\\sqrt{\\left(\\frac{${tp(a)}}{2}\\right)^2-${tp(b)}}`,
          ) +
          Mx(`x_{1,2}=${tf(-h)}\\pm\\sqrt{${tf(D)}}`);
        o = fin(o, -h, D);
        const e = b - h * h;
        return (
          o +
          sub("Scheitelpunkt (quadratische Ergänzung)") +
          Mx(`${N}(x)=${ts("q", f)}`) +
          Mx(
            `=x^2${a !== 0 ? cxT(a) : ""}+${bp(h)}^2-${bp(h)}^2${b !== 0 ? adT(b) : ""}`,
            "",
            "(p/2)² addieren und subtrahieren",
          ) +
          Mx(
            `=${tex(sqp(h))}-${tf(h * h)}${b !== 0 ? adT(b) : ""}`,
            "",
            "binomische Formel",
          ) +
          Mx(`=${tex(termV(h, e))}`, "", "zusammenfassen") +
          res("Scheitelpunkt:", `S\\left(${tf(-h)}\\mid ${tf(e)}\\right)`)
        );
      }
      const dsg = a === 0 ? "" : (a < 0 ? "-" : "+") + tf(Math.abs(a)),
        r = facts.discriminant / 4;
      o += Mx(
        `0=${tex(termV(a, b))}`,
        b !== 0 ? (b > 0 ? `-${tf(b)}` : `+${tf(-b)}`) : "",
      );
      if (b !== 0)
        o += Mx(
          `${tf(-b)}=${tex(sqp(a))}`,
          "",
          "Wurzel ziehen (beide Vorzeichen)",
        );
      if (r >= 0)
        o +=
          Mx(
            `x${dsg}=\\pm\\sqrt{${tf(-b)}}`,
            a !== 0 ? (a > 0 ? `-${tf(a)}` : `+${tf(-a)}`) : "",
          ) + Mx(`x_{1,2}=${tf(-a)}\\pm\\sqrt{${tf(-b)}}`);
      o = fin(o, xs, r);
      return (
        o +
        sub("Scheitelpunkt") +
        Mx(`${N}(x)=${tex(termV(a, b))}`) +
        Mx(
          `(x-x_S)^2+y_S\\ \\Rightarrow\\ x_S=-d=${tf(-a)},\\ y_S=e=${tf(b)}`,
        ) +
        res("Scheitelpunkt:", `S\\left(${tf(-a)}\\mid ${tf(b)}\\right)`)
      );
    }
    function zp(f, N, c) {
      const { a, n } = f,
        domain = domainOf("p", f);
      let o = hh(N, ts("p", f), c);
      if (a === 0)
        return (
          o +
          sub("Definitionsbereich") +
          Mx(
            "D=" + domain.tex,
            "",
            domain === nonzero ? "→ Definitionslücke bei x = 0" : "",
          ) +
          sub("Nullstellen") +
          Mx(
            "a=0",
            "",
            "→ Jedes x aus dem Definitionsbereich ist eine Nullstelle",
          )
        );
      const ev = n % 2 === 0,
        k = Math.abs(n),
        rt = n === 2 ? "\\sqrt{\\ }" : n === 3 ? "\\sqrt[3]{\\ }" : "";
      o += sub("Nullstelle") + Mx(`${N}(x)=0`);
      if (n > 0) {
        o += Mx(`0=${ts("p", f)}`, a !== 1 ? `:\\,${tp(a)}` : rt);
        if (a !== 1 && n > 1) o += Mx(`0=x^{${n}}`, rt);
        o += Mx("x=0") + res("Nullstelle:", "N\\left(0\\mid 0\\right)");
      } else
        o +=
          Mx(`0=\\frac{${tf(a)}}{x^{${k}}}`, `\\cdot x^{${k}}`) +
          Mx(
            `0=${tf(a)}`,
            "",
            "falsche Aussage (a ≠ 0) → keine Nullstelle (x-Achse ist Asymptote)",
          );
      o +=
        sub("Definitionsbereich") +
        Mx(
          "D=" + domain.tex,
          "",
          domain === nonzero
            ? "→ Polstelle bei x = 0 (y-Achse ist Asymptote)"
            : "",
        );
      return (
        o +
        sub("Symmetrie") +
        Mx(
          `${N}(-x)=${tf(a)}\\cdot(-x)^{${n}}=${ev ? `${tf(a)}\\cdot x^{${n}}=${N}(x)` : `${tf(-a)}\\cdot x^{${n}}=-${N}(x)`}`,
        ) +
        res(
          "Symmetrie:",
          ev
            ? "\\text{achsensymmetrisch zur }y\\text{-Achse}"
            : "\\text{punktsymmetrisch zum Ursprung}",
        )
      );
    }
    function ze(f, N, c) {
      const { a: cc, b } = f;
      let o = hh(N, ts("e", f), c);
      if (domainOf("e", f) === emptyDomain)
        return (
          o + `<div class="hint">Die Basis a muss größer als 0 sein.</div>`
        );
      const bb = bp(b);
      o += sub("Nullstelle") + Mx(`${N}(x)=0`);
      if (cc === 0)
        o += Mx("c=0", "", "→ Nullfunktion, jedes x ist Nullstelle");
      else
        o +=
          Mx(`0=${ts("e", f)}`, cc !== 1 ? `:\\,${tp(cc)}` : "") +
          Mx(`0=${bb}^x`) +
          Mx(
            `${bb}^x>0\\text{ für jedes }x`,
            "",
            "→ Widerspruch, keine Nullstelle",
          );
      o +=
        sub("Schnittpunkt mit der y-Achse") +
        Mx(`${N}(0)=${tp(cc)}\\cdot${bb}^0=${tp(cc)}\\cdot 1=${tf(cc)}`) +
        res("y-Achsenabschnitt:", `S_y\\left(0\\mid ${tf(cc)}\\right)`);
      const up = b > 1 === cc > 0;
      return (
        o +
        sub("Verlauf") +
        (b === 1 || cc === 0
          ? Mx("a=1\\text{ bzw. }c=0", "", "→ konstante Funktion")
          : Mx(
              `${N}(x+1)=${N}(x)\\cdot${tp(b)}`,
              "",
              "Faktor pro Schritt in x-Richtung",
            ) +
            Mx(
              b > 1 ? "a>1" : "0<a<1",
              "",
              up ? "→ streng monoton wachsend" : "→ streng monoton fallend",
            ))
      );
    }
    const radPi = (c) => {
      if (dec) return dd(c * Math.PI);
      const r = rat(c);
      if (!r) return dd(c * Math.PI);
      if (r[0] === 0) return "0";
      const sg = r[0] < 0 ? "-" : "",
        p = Math.abs(r[0]),
        num = p === 1 ? "\\pi" : `${p}\\pi`;
      return r[1] === 1 ? sg + num : `${sg}\\frac{${num}}{${r[1]}}`;
    };
    function zz(f, N, c) {
      const k = f.a;
      let o = hh(N, ts("z", f), c);
      const domain = domainOf("z", f);
      if (domain === emptyDomain)
        return o + `<div class="hint">k muss größer als 0 sein.</div>`;
      o += Mx("D=" + domain.tex);
      if (f.type === "d")
        return (
          o +
          sub("Direkte Proportionalität (Quotientengleichheit)") +
          Mx("y=k\\cdot x\\ \\Rightarrow\\ \\frac{y}{x}=k", "", "für x > 0") +
          Mx(`k=\\frac{y}{x}=${tf(k)}`) +
          sub("Je … desto …") +
          Mx(
            "\\text{Je größer }x\\text{, desto größer }y.",
            "",
            "Der Graph ist eine Ursprungsgerade.",
          ) +
          Mx("x\\to 2x\\ \\Rightarrow\\ y\\to 2\\cdot y") +
          sub("Wenn … dann …") +
          [1, 2, 3, 4]
            .map((x) =>
              Mx(`x=${x}\\ \\Rightarrow\\ y=${tf(k)}\\cdot ${x}=${tf(k * x)}`),
            )
            .join("") +
          Mx(
            `\\frac{${tf(k * 2)}}{2}=\\frac{${tf(k * 3)}}{3}=\\frac{${tf(k * 4)}}{4}=${tf(k)}`,
            "",
            "gleicher Quotient bei jedem Wertepaar",
          )
        );
      return (
        o +
        sub("Indirekte Proportionalität (Produktgleichheit)") +
        Mx("y=\\frac{k}{x}\\ \\Rightarrow\\ x\\cdot y=k") +
        Mx(`k=x\\cdot y=${tf(k)}`) +
        sub("Je … desto …") +
        Mx(
          "\\text{Je größer }x\\text{, desto kleiner }y.",
          "",
          "Der Graph ist eine Hyperbel.",
        ) +
        Mx("x\\to 2x\\ \\Rightarrow\\ y\\to \\frac{y}{2}") +
        sub("Wenn … dann …") +
        [1, 2, 3, 4]
          .map((x) =>
            Mx(`x=${x}\\ \\Rightarrow\\ y=\\frac{${tf(k)}}{${x}}=${tf(k / x)}`),
          )
          .join("") +
        Mx(
          `1\\cdot ${tf(k)}=2\\cdot ${tf(k / 2)}=3\\cdot ${tf(k / 3)}=4\\cdot ${tf(k / 4)}=${tf(k)}`,
          "",
          "gleiches Produkt bei jedem Wertepaar",
        )
      );
    }
    function zs(f, N, c) {
      const { a, b } = f,
        dg = unit === "deg",
        Pn = dg ? "180^\\circ" : "\\pi",
        P2 = dg ? "360^\\circ" : "2\\pi",
        h90 = dg ? "90^\\circ" : "\\frac{\\pi}{2}";
      let o = hh(N, ts("s", f), c);
      if (a === 0 || b === 0)
        return (
          o +
          Mx(
            a === 0 ? "a=0" : "b=0",
            "",
            "→ Nullfunktion, jedes x ist Nullstelle",
          )
        );
      const ab = Math.abs(a),
        bx = b === 1 ? "x" : b === -1 ? "-x" : `${tf(b)}x`,
        ang = (v) => (dg ? `${tf(v * 180)}^\\circ` : radPi(v)),
        T = (dg ? 360 : 2 * Math.PI) / Math.abs(b);
      o +=
        sub("Amplitude und Periode") +
        Mx(`|a|=${tf(ab)}`, "", "Amplitude") +
        Mx(`W=\\left[${tf(-ab)};\\,${tf(ab)}\\right]`, "", "Wertebereich") +
        Mx(
          `T=\\frac{${P2}}{|b|}=\\frac{${P2}}{${tf(Math.abs(b))}}${dg ? `${eqs(T)}${tf(T)}^\\circ` : `\\approx ${dd(T)}`}`,
        );
      o +=
        sub("Nullstellen") +
        Mx(`${N}(x)=0`) +
        Mx(`0=${ts("s", f)}`, a !== 1 ? `:\\,${tp(a)}` : "") +
        Mx(
          `0=\\sin(${bx})`,
          "",
          `sin(z) = 0 genau für z = k·${dg ? "180°" : "π"} (k ganzzahlig)`,
        ) +
        Mx(`${bx}=k\\cdot${Pn}`, b !== 1 ? `:\\,${tp(b)}` : "") +
        Mx(`x=\\frac{k\\cdot${Pn}}{${tf(b)}}`);
      o += res(
        "Nullstellen z. B. bei:",
        `x\\in\\{${[-2, -1, 0, 1, 2].map((k) => ang(k / b)).join(",\\ ")},\\ \\dots\\}`,
      );
      return (
        o +
        sub("Extremstellen") +
        Mx(`\\sin(${bx})=\\pm 1\\ \\text{für}\\ ${bx}=${h90}+k\\cdot${Pn}`) +
        Mx(
          `x=${ang(0.5 / b)}\\ \\Rightarrow\\ ${N}(x)=${tf(a)}\\cdot\\sin\\left(${h90}\\right)=${tf(a)}`,
          "",
          a > 0 ? "→ Hochpunkt" : "→ Tiefpunkt",
        )
      );
    }
    function parseF(src) {
      let s = String(src)
        .toLowerCase()
        .replace(/,/g, ".")
        .replace(/[−–]/g, "-")
        .replace(/[·×]/g, "*")
        .replace(/⁻([¹²])/g, (_, n) => (n === "¹" ? "^-1" : "^-2"))
        .replace(/²/g, "^2")
        .replace(/³/g, "^3")
        .replace(/π/g, "pi")
        .replace(/\s+/g, "")
        .replace(/^(y|[a-z]\(x\))=/, "");
      let i = 0;
      const eat = (c) => (s[i] === c ? (i++, true) : false),
        FN = {
          sin: Math.sin,
          cos: Math.cos,
          tan: Math.tan,
          sqrt: Math.sqrt,
          abs: Math.abs,
        };
      function atom() {
        if (eat("(")) {
          const v = expr();
          if (!eat(")")) throw 0;
          return v;
        }
        const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
        if (m) {
          i += m[0].length;
          const v = parseFloat(m[0]);
          return () => v;
        }
        const w = /^(sin|cos|tan|sqrt|abs)\(/.exec(s.slice(i));
        if (w) {
          i += w[1].length + 1;
          const a = expr();
          if (!eat(")")) throw 0;
          const f = FN[w[1]],
            nm = w[1];
          return (x) =>
            nm === "sqrt" || nm === "abs"
              ? f(a(x))
              : f(unit === "deg" ? (a(x) * Math.PI) / 180 : a(x));
        }
        if (s.startsWith("pi", i)) {
          i += 2;
          return () => Math.PI;
        }
        if (s[i] === "x") {
          i++;
          return (x) => x;
        }
        throw 0;
      }
      const denominators = [];
      function pow() {
        const b = atom();
        if (eat("^")) {
          const e = unary();
          if (e(0) < 0) denominators.push(b);
          return (x) => Math.pow(b(x), e(x));
        }
        return b;
      }
      function unary() {
        if (eat("-")) {
          const v = unary();
          return (x) => -v(x);
        }
        if (eat("+")) return unary();
        return pow();
      }
      function term() {
        let v = unary();
        for (;;) {
          if (eat("*")) {
            const r = unary(),
              l = v;
            v = (x) => l(x) * r(x);
          } else if (eat("/")) {
            const r = unary(),
              l = v;
            denominators.push(r);
            v = (x) => l(x) / r(x);
          } else if (i < s.length && /[0-9.x(sctap]/.test(s[i])) {
            const r = pow(),
              l = v;
            v = (x) => l(x) * r(x);
          } else break;
        }
        return v;
      }
      function expr() {
        let v = term();
        for (;;) {
          if (eat("+")) {
            const r = term(),
              l = v;
            v = (x) => l(x) + r(x);
          } else if (eat("-")) {
            const r = term(),
              l = v;
            v = (x) => l(x) - r(x);
          } else break;
        }
        return v;
      }
      try {
        const f = expr();
        if (i < s.length) return null;
        f.denominators = denominators;
        return typeof f(1.234) === "number" ? f : null;
      } catch (e) {
        return null;
      }
    }

    function pruefe(md, target, fn) {
      if (!fn) return { ok: false, msg: "Eingabe nicht lesbar." };
      const task = { target, fn };
      const domain = domainOf(md, task.target),
        expected = fnOf(md, task.target);
      for (const denominator of task.fn.denominators) {
        const intercept = denominator(0),
          slope = denominator(1) - intercept;
        if (!Number.isFinite(slope) || slope === 0) continue;
        const root = -intercept / slope;
        if (
          domain.contains(root) &&
          Number.isFinite(root) &&
          Math.abs(denominator(root)) <=
            Number.EPSILON * 8 * Math.abs(intercept)
        ) {
          task.ok = false;
          task.msg =
            "Prüfe den Definitionsbereich. Dein Nenner wird bei x ≈ " +
            fd(root) +
            " null.";
          return { ok: false, msg: task.msg };
        }
      }
      const scale = md === "s" && unit === "deg" ? 36 : 1;
      const samples = [
        0,
        ...Array.from({ length: 41 }, (_, i) => (i - 20) * 0.25 * scale),
      ];
      // Das zweite Raster prüft auch Werte zwischen den glatten Stützstellen.
      for (let i = 0; i < 41; i++)
        samples.push(
          (md === "z" ? 0.2 + i * 0.3 : -5 + i * 0.25 + 0.013) * scale,
        );
      let defined = 0,
        allMatch = true;
      for (const x of samples) {
        if (md === "z" && !domain.contains(x)) continue;
        const actual = task.fn(x),
          value = expected(x);
        if (!domain.contains(x)) {
          if (Number.isFinite(actual)) allMatch = false;
          continue;
        }
        if (!Number.isFinite(value)) continue;
        defined++;
        if (
          !Number.isFinite(actual) ||
          Math.abs(actual - value) > 1e-6 * (1 + Math.abs(value))
        )
          allMatch = false;
      }
      task.ok = defined >= 5 && allMatch;
      task.msg = task.ok
        ? "✓ Die Werte stimmen an den geprüften Stellen überein."
        : "✗ An mindestens einer geprüften Stelle weichen die Werte oder der Definitionsbereich ab. Vergleiche die beiden Graphen.";

      return { ok: task.ok, msg: task.msg };
    }
    function loesung(md, L, { hinweis = true } = {}) {
      const act = L.map((_, i) => i).filter(
        (i) => L[i].on !== false && L[i].on !== 0,
      );
      let o = "";
      if (md === "l") {
        act.forEach((i) => (o += zl(L[i], NM[i], COL[i])));
        o +=
          act.length === 2
            ? cl(L[act[0]], L[act[1]], NM[act[0]], NM[act[1]])
            : !hinweis
              ? ""
              : `<div class="hint">Hinweis: Der Schnittpunkt wird nur berechnet, wenn genau 2 Funktionen aktiv sind.</div>`;
      } else
        act.forEach(
          (i) =>
            (o += { q: zq, p: zp, e: ze, s: zs, z: zz }[md](
              L[i],
              NM[i],
              COL[i],
            )),
        );
      return o;
    }
    function berechne(md, f, xs = []) {
      if (!["l", "q", "p", "e", "s", "z"].includes(md))
        throw new RangeError("Unbekannte Funktionsart.");
      if (md === "p" && !Object.hasOwn(SUP, f.n))
        throw new RangeError("Unbekannter Exponent.");
      if (md === "q" && !f.form) f = { ...f, form: "g" };
      const fn = fnOf(md, f);
      return {
        figur: "funktionen",
        md,
        unit,
        dec,
        f: { ...f },
        term: termOf(md, f),
        tex: ts(md, f),
        domain: domainOf(md, f),
        xs: [...xs],
        werte: xs.map(fn),
        ...(md === "q"
          ? quadraticFacts(f)
          : md === "l"
            ? { roots: f.a === 0 ? [] : [linearRoot(f.a, f.b)] }
            : {}),
      };
    }
    const math = term => "\\(" + term + "\\)";
    const num = value => tex(fd(value));
    const n = num;
    const par = value => value < 0 ? "(" + num(value) + ")" : num(value);

    function punktprobe(md, f, x, y) {
      const value = fnOf(md, f)(x);
      const defined = Number.isFinite(value) && Number.isFinite(y);
      return {
        value,
        exact: defined && Math.abs(value-y) < 1e-12 * (1+Math.abs(y)),
        rounded: defined && d2(value) === d2(y),
      };
    }

    function argumente(result, y) {
      const {md, f} = result;
      if (md === "l") {
        if (!f.a) return {all: f.b === y, xs: []};
        return {all:false, xs:[(y-f.b)/f.a]};
      }
      if (md !== "q") throw Error("Umkehraufgabe nur für Geraden und Parabeln.");
      const [a,b,c] = co(f);
      return quadraticArguments(a,b,c-y);
    }

    function quadraticArguments(a,b,c) {
      if (!a) return {all: !b && !c, xs:b ? [-c/b] : []};
      return {all:false, xs:quadraticFacts({form:"g",a,b,c}).roots.sort((x,y)=>x-y)};
    }

    function umkehrLoesung(result, y) {
      const {all,xs} = argumente(result,y);
      const start = result.tex+"="+num(y)+"\\Rightarrow ";
      if (all) return math(start+"x\\in\\mathbb R");
      if (!xs.length) return math(start+"x\\in\\varnothing");
      return math(start+"x"+approx(xs[0])+num(xs[0])) +
        xs.slice(1).map(x=>" oder "+math("x"+approx(x)+num(x))).join("");
    }
    const coord = (x, y) => "(" + num(x) + "\\mid " + num(y) + ")";
    const clean = (v) => Math.abs(v - Math.round(v * 1e4) / 1e4) < 1e-9;
    const approx = (v) => (clean(v) ? "=" : "\\approx ");
    function eigenschaften(r) {
      const md = r.md;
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
      if (md === "s" && unit === "deg") {
        for (const key of ["period","roots","extrema","monotone"])
          p[key] = p[key].replaceAll("2\\pi","360^\\circ").replaceAll("\\pi/2","90^\\circ").replaceAll("\\pi","180^\\circ");
      }
      return p;
    }
    function scheitelLoesung(result) {
      const {x:h,y:k} = result.vertex;
      const [a,b] = co(result.f);
      let s;
        s =
          math(
            "x_S=\\frac{-(" + n(b) + ")}{2\\cdot " + par(a) + "}=" + n(h),
          ) +
          "<br>" +
          math(
            "y_S=f(" +
              n(h) +
              ")=" +
              n(k) +
              "\\Rightarrow S(" +
              n(h) +
              "\\mid " +
              n(k) +
              ")",
          );
      return s;
    }

    function nullstellenLoesung(result) {
      const {f,md} = result;
      let s;
      if (md === "l") {
          result.tex +
            "=0\\Rightarrow x_0=\\frac{" +
            n(-f.b) +
            "}{" +
            n(f.a) +
            "}=" +
            n(result.roots[0]),
        );
        return {html:s, rounded:false};
      }
        const rounded = result.roots.some(
          (v) => Math.abs(v * 100 - Math.round(v * 100)) > 1e-8,
        );
        s = math(result.tex + "=0") + "<br>";
        if (f.form === "w" || f.b === 0) {
          const base =
            f.form === "w" ? "(x" + (f.b > 0 ? "+" : "") + n(f.b) + ")" : "x";
          s += math(
            base +
              "^2=" +
              n(-f.c / f.a) +
              "\\Rightarrow " +
              base +
              "=\\pm " +
              n(Math.sqrt(-f.c / f.a)),
          );
        } else if (!f.c) {
          s += math("x(" + ts("l", { a: f.a, b: f.b }) + ")=0");
        } else {
          const half = -f.b / (2 * f.a);
          const rad = half * half - f.c / f.a;
          if (f.a !== 1)
            s +=
              math(
                ts("q", {
                  form: "g",
                  a: 1,
                  b: f.b / f.a,
                  c: f.c / f.a,
                }) + "=0",
              ) + "<br>";
          s +=
            rad < 0
              ? math(
                  "(" + n(half) + ")^2-" + par(f.c / f.a) + "=" + n(rad) + "<0",
                )
              : math("x_{1,2}=" + n(half) + "\\pm\\sqrt{" + n(rad) + "}");
        }
        s +=
          "<br>" +
          (result.roots.length
            ? result.roots
                .map((v, i) =>
                  math(
                    "x_" +
                      (i + 1) +
                      (rounded ? "\\approx " : "=") +
                      dd(v),
                  ),
                )
                .join(", ")
            : "Keine reellen Nullstellen.");
      return {html:s, rounded};
    }
    return {
      eigenschaften, punktprobe, argumente, umkehrLoesung, scheitelLoesung, nullstellenLoesung,
      berechne,
      loesung,
      pruefe,
      parseF,
      fd,
      d2,
      fmt,
      tex,
      thtml,
      hv,
      co,
      quadFormAllowed,
      setQuadForm,
      linearRoot,
      lineIntersection,
      quadraticTermIsRounded,
      quadraticFacts,
      nonzero,
      emptyDomain,
      domainOf,
      fnOf,
      termOf,
      tf,
      ts,
      dd,
    };
  }
  return { create, COL, NM, ...create() };
})();
