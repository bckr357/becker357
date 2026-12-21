/*! Geraden und Strahlensätze – siehe SOLVER-FORMAT.md */
(function (root) {
  "use strict";
  const Base = root.MTGSolverBase;
  if (!Base) throw new Error("solver-base.js vor line-solver.js laden.");
  const namen = ["alpha", "beta", "gamma", "delta"];
  const symbole = {};
  for (const [i, name] of [...namen, "epsilon", "phi"].entries()) {
    const s = "αβγδεφ"[i];
    symbole[name] = s;
    symbole[name + "Strich"] = s + "′";
    for (let j = 1; j <= 4; j++) symbole[name + j] = s + "<sub>" + j + "</sub>";
  }
  Object.assign(symbole, {
    za: "ZA",
    za2: "ZA′",
    zb: "ZB",
    zb2: "ZB′",
    ab: "AB",
    ab2: "A′B′",
    aa2: "AA′",
    bb2: "BB′",
  });
  const strich = (liste) => liste.concat(liste.map((k) => k + "Strich"));
  const ecken = [1, 2, 3, 4].map((i) => namen.map((k) => k + i));
  const paare = [
    ["za", "za2"],
    ["zb", "zb2"],
    ["ab", "ab2"],
  ];
  const kombiniere = (gruppen) =>
    gruppen.reduce((a, g) => a.flatMap((v) => g.map((k) => [...v, k])), [[]]);
  const ohneEine = (gruppen) =>
    gruppen.flatMap((g) => kombiniere(gruppen.filter((h) => h !== g)));
  const typen = {};
  const beweisText =
    "Die Parallele durch C liefert ε = α₁ und φ = α₂. Am gestreckten Winkel gilt ε + α₃ + φ = 180°. Also ist α₁ + α₂ + α₃ = 180°.";

  function typ(id, bezeichnung, varianten, beispiel, hinweis, zusatz = []) {
    const reihenfolge =
      id.startsWith("dreieck") || id.startsWith("viereck")
        ? ecken.flat()
        : id === "geradenbuendel"
          ? strich(namen.slice(0, 3))
          : id === "strahlensatz" || id === "sanduhr"
            ? paare.flat()
            : strich(namen);
    const eingaben = new Set(varianten.flat());
    const felder = reihenfolge.filter((k) => eingaben.has(k));
    const keys = [...felder, ...zusatz];
    const labels = Object.fromEntries(
      keys.map((k) => [
        k,
        symbole[k].replace(/<sub>([1-4])<\/sub>/g, (_, i) => "₀₁₂₃₄"[i]),
      ]),
    );
    typen[id] = {
      bezeichnung,
      felder,
      varianten,
      beispiel,
      hinweis,
      labels,
      zeichenmasse: keys,
    };
  }
  typ(
    "geradenkreuzung",
    "Einfache Geradenkreuzung",
    namen.map((k) => [k]),
    { alpha: 40 },
    "Ein Winkel ist gegeben.",
  );
  typ(
    "parallelen",
    "Doppelte Kreuzung an Parallelen",
    strich(namen).map((k) => [k]),
    { alpha: 40 },
    "Die Parallelen g und h werden von k geschnitten.",
  );
  typ(
    "geradenbuendel",
    "Drei Geraden durch einen Punkt",
    ohneEine(namen.slice(0, 3).map((k) => strich([k]))),
    { alpha: 40, beta: 60 },
    "Zwei Winkel aus verschiedenen Scheitelwinkelpaaren sind gegeben.",
  );
  for (const beweis of [false, true]) {
    const gruppen = ecken.slice(0, 3);
    typ(
      beweis ? "dreieckBeweis" : "dreieck",
      beweis ? "Dreieck mit Beweisparallele" : "Dreieck aus drei Geraden",
      ohneEine(gruppen),
      { alpha1: 70, alpha2: 50 },
      "Zwei Winkel an verschiedenen Ecken sind gegeben. α bezeichnet den Innenwinkel.",
      beweis ? strich(["epsilon", "phi"]) : [],
    );
  }
  typ(
    "viereck",
    "Vier Geraden bilden ein Viereck",
    ohneEine(ecken),
    { alpha1: 80, alpha2: 100, alpha3: 70 },
    "Drei Winkel an verschiedenen Ecken sind gegeben. α bezeichnet den Innenwinkel.",
  );
  typ(
    "viereckParallel",
    "Viereck mit parallelen Seiten",
    kombiniere([
      [...ecken[0], ...ecken[3]],
      [...ecken[1], ...ecken[2]],
    ]),
    { alpha1: 70, alpha2: 100 },
    "Seite 1–2 ∥ Seite 3–4. Je eine Angabe aus den Eckenpaaren 1/4 und 2/3.",
  );
  for (const sand of [false, true]) {
    typ(
      sand ? "sanduhr" : "strahlensatz",
      sand ? "Strahlensätze (Sanduhr)" : "Strahlensätze",
      paare.flatMap((p) =>
        kombiniere(paare.filter((q) => q !== p)).map((v) => [...p, ...v]),
      ),
      { za: 4, za2: 6, zb: 5, ab: 3 },
      "Ein vollständiges Streckenpaar und je eine weitere Länge aus den beiden anderen Paaren.",
      ["aa2", "bb2"],
    );
  }

  function berechneGeraden(id, masse, optionen = {}) {
    return Base.mitExaktenZeichnungsdaten(
      (opt) => berechneGeradenIntern(id, masse, opt),
      optionen,
    );
  }

  function berechneGeradenIntern(id, masse, optionen) {
    if (!Object.hasOwn(typen, id) || !Base.istObjekt(masse))
      throw new Error("Geradentyp und Maße prüfen.");
    const meta = typen[id],
      opt = Base.normalizeOptions(optionen);
    const strecken = id === "strahlensatz" || id === "sanduhr";
    const art = strecken ? "laenge" : "winkel";
    const exakt = opt.rundung === "exakt";
    opt.eingabeFormate = Base.eingabeFormate(masse);
    const gegeben = Base.normalisiereMasse(masse, {
      ...meta,
      einheit: opt.einheit,
    });
    const rw = Base.neuerRechenweg(opt),
      saetze = {};
    for (const [k, x] of Object.entries(gegeben)) {
      rw.gegeben(k, x, { art, sym: symbole[k] });
      saetze[k] = "gegeben";
    }
    const hat = (k) => Object.hasOwn(gegeben, k);
    const anzahl = Object.keys(gegeben).length;
    if (!meta.varianten.some((v) => v.length === anzahl && v.every(hat)))
      throw new Error(meta.hinweis);
    const ziele = meta.zeichenmasse.filter((k) => !hat(k));
    function set(k, satz, formel, fn, extra = {}) {
      saetze[k] = satz;
      rw.def(k, {
        art,
        sym: symbole[k],
        abschnitt: satz,
        formel,
        fn,
        ziel: true,
        ...extra,
      });
      if (exakt && (!(rw.wert(k) > 0) || (!strecken && rw.wert(k) >= 180)))
        throw new Error("Keine gültige Figur. Angaben und Rundung prüfen.");
    }
    const token = (k) => "{" + k + "}";
    const gleich = (k, q, satz = "Scheitelwinkel", text) =>
      set(k, satz, token(q), (v) => v[q], { ohneEinges: true, text });
    const rest = (k, qs, satz = "Nebenwinkel", summe = 180) =>
      set(k, satz, summe + "° − " + qs.map(token).join(" − "), (v) =>
        qs.reduce((s, q) => s - v[q], summe),
      );
    if (strecken) {
      const ref = paare.find((p) => p.every(hat));
      for (const p of paare) {
        if (p === ref) continue;
        const i = hat(p[0]) ? 0 : 1;
        const a = ref[i],
          b = ref[1 - i],
          x = p[i],
          y = p[1 - i];
        const satz =
          ref === paare[2] || p === paare[2]
            ? "2. Strahlensatz"
            : "1. Strahlensatz";
        set(
          y,
          satz,
          token(b) + " · " + token(x) + " : " + token(a),
          (v) => (v[b] * v[x]) / v[a],
          {
            weg: [
              {
                l: "[[" + y + "]] : " + token(x),
                r: token(b) + " : " + token(a),
                umf: "· " + token(x),
              },
            ],
          },
        );
      }
      if (exakt)
        for (const [x, y, z] of [
          ["za", "zb", "ab"],
          ["za2", "zb2", "ab2"],
        ]) {
          const [a, b, c] = [x, y, z].map(rw.wert);
          if (!(Math.abs(a - b) < c && c < a + b))
            throw new Error(
              "Die Strecken verletzen die Dreiecksungleichung. Angaben und Rundung prüfen.",
            );
        }
      if (
        exakt &&
        id === "strahlensatz" &&
        (rw.wert("za2") - rw.wert("za")) * (rw.wert("zb2") - rw.wert("zb")) <= 0
      )
        throw new Error(
          "Die Parallelen müssen verschieden sein. Angaben und Rundung prüfen.",
        );
      for (const [a, b, k] of [
        ["za", "za2", "aa2"],
        ["zb", "zb2", "bb2"],
      ]) {
        if (id === "sanduhr")
          set(
            k,
            "Strecke über Z (Summe)",
            token(a) + " + " + token(b),
            (v) => v[a] + v[b],
          );
        else {
          const [x, y] = rw.wert(a) > rw.wert(b) ? [a, b] : [b, a];
          set(
            k,
            "Strecke (Differenz)",
            token(x) + " − " + token(y),
            (v) => v[x] - v[y],
          );
        }
      }
    } else if (id === "geradenkreuzung" || id === "parallelen") {
      const q = Object.keys(gegeben)[0],
        i = meta.felder.indexOf(q);
      for (const k of ziele) {
        const j = meta.felder.indexOf(k),
          d = Math.abs(j - i) % 4;
        const lokal = i >> 2 === j >> 2;
        if (d % 2)
          rest(k, [q], lokal ? "Nebenwinkel" : "Stufen- und Nebenwinkel");
        else
          gleich(
            k,
            q,
            lokal ? "Scheitelwinkel" : d ? "Wechselwinkel" : "Stufenwinkel",
          );
      }
    } else if (id === "geradenbuendel") {
      const innen = namen.slice(0, 3);
      for (const k of innen) if (hat(k + "Strich")) gleich(k, k + "Strich");
      const fehlt = innen.find((k) => !rw.hat(k));
      rest(
        fehlt,
        innen.filter((k) => k !== fehlt),
        "Winkel an einer Geraden",
      );
      for (const k of innen) if (!hat(k + "Strich")) gleich(k + "Strich", k);
    } else {
      const n = id.startsWith("dreieck") ? 3 : 4;
      const innen = ecken.slice(0, n).map((g) => g[0]);
      for (const [a, b, c, d] of ecken.slice(0, n)) {
        if (hat(c)) gleich(a, c);
        if (hat(b) || hat(d)) rest(a, [hat(b) ? b : d]);
      }
      for (const [i, a] of innen.entries()) {
        if (rw.hat(a)) continue;
        if (id === "viereckParallel")
          rest(a, [innen[3 - i]], "Nachbarwinkel an Parallelen");
        else
          rest(
            a,
            innen.filter((k) => k !== a),
            "Innenwinkelsumme im " + (n === 3 ? "Dreieck" : "Viereck"),
            n === 3 ? 180 : 360,
          );
      }
      for (const [a, b, c, d] of ecken.slice(0, n)) {
        if (!hat(c)) gleich(c, a);
        if (hat(d)) gleich(b, d);
        else if (!hat(b) && n === 3) {
          const [x, y] = innen.filter((k) => k !== a);
          set(
            b,
            "Nebenwinkel / Außenwinkelsatz",
            "180° − " + token(a),
            (v) => 180 - v[a],
            {
              text:
                "Alternativ gilt der Außenwinkelsatz: " +
                meta.labels[b] +
                " = " +
                meta.labels[x] +
                " + " +
                meta.labels[y] +
                ".",
            },
          );
        } else if (!hat(b)) rest(b, [a]);
        if (!hat(d)) gleich(d, b);
      }
      if (id === "dreieckBeweis") {
        gleich("epsilon", "alpha1", "Wechselwinkel");
        gleich("phi", "alpha2", "Wechselwinkel", beweisText);
        for (const k of ["epsilon", "phi"]) gleich(k + "Strich", k);
      }
    }
    const erg = rw.ergebnis({
      figur: "geraden",
      typ: id,
      bezeichnung: meta.bezeichnung,
      labels: meta.labels,
      ziele,
      extra: { saetze },
    });
    return Base.buildSolutionSet([
      { ...erg, darstellbar: true, darstellbarFehlt: [] },
    ]);
  }
  const api = {
    berechneGeraden,
    berechne: berechneGeraden,
    typen,
    schritteZuHtml: Base.schritteZuHtml,
  };
  for (const k of Object.keys(typen))
    api["berechne" + k[0].toUpperCase() + k.slice(1)] = (m, o) =>
      berechneGeraden(k, m, o);
  root.MTGLineSolver = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
