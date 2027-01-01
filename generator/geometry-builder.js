// Aufgaben im Customizer behalten ihre Auswahl und die tatsächlich verwendeten Maße.
globalThis.MTGGeometryBuilder = (() => {
  const B = MTGSolverBase,
    O = MTGGeometryOutput,
    S = MTGSolidSolver;
  const domains = {
    geraden: ["Geraden und Winkel", MTGLineSolver, MTGLineRenderer],
    dreieck: ["Dreiecke", MTGTriangleSolver, MTGTriangleRenderer],
    viereck: ["Vierecke", MTGQuadrilateralSolver, MTGQuadrilateralRenderer],
    kreis: ["Kreise und Kreisteile", MTGCircleSolver, MTGCircleRenderer],
    koerper: ["Körper", S, MTGKoerperRenderer],
  };
  const figures = Object.entries(domains).flatMap(
    ([dom, [group, solver, renderer]]) =>
      geometrieAufgaben[dom].map((template, i) => ({
        id: dom + "-" + (dom === "dreieck" ? i : template.typ),
        dom,
        group,
        solver,
        renderer,
        template,
        typ: template.rechtwinklig ? "rechtwinklig" : template.typ,
        name:
          dom === "dreieck" && i > 0 && i < 4
            ? "Allgemeines Dreieck · " + template.name
            : template.name,
      })),
  );
  const bases = S.grundflaechenTypen;
  const find = (id) => figures.find((f) => f.id === id);
  const cache = new Map();
  function spec(id, gf) {
    const key = id + "/" + gf;
    if (cache.has(key)) return cache.get(key);
    const f = find(id),
      { solver, template, typ, dom } = f;
    const t = solver.typen[template.typ],
      ground = typ === "prisma" ? bases[gf] : null;
    const solid = dom === "koerper";
    const sample = ground
      ? { h: 5, ...ground.beispiel }
      : dom === "dreieck"
        ? template.werte()
        : t.beispiel;
    const fields = new Set(
      ground ? ["h", ...ground.felder, "V", "AM"] : t.felder,
    );
    if (solid && typ !== "wuerfel") fields.add("V");
    if (typ === "rechtwinklig")
      for (const key of ["gamma", "ha", "hb", "hc"]) fields.delete(key);
    const l = O.compute(
      f,
      solver,
      solid ? { ...sample, dichte: 1 } : sample,
      ground ? { grundflaeche: gf } : {},
    ).loesungen[0];
    const rows = l.groessen
      .filter(
        (g) =>
          g.schluessel !== "dichte" &&
          !(typ === "rechtwinklig" && g.schluessel === "gamma"),
      )
      .map((g) => {
        const input = [...fields].find(
          (k) => ergebnisSchluessel(template.typ, k) === g.schluessel,
        );
        fields.delete(input);
        return {
          input,
          key: g.schluessel,
          label: B.plain(g.bezeichnung),
          art: g.art,
        };
      });
    for (const input of fields)
      rows.push({
        input,
        label: t.labels?.[input] || B.FELDER[input]?.[0] || input,
        art: B.artFuerFeld(input),
      });
    // Der Körpersolver übernimmt Grundflächenmaße nur als Eingaben.
    if (ground) {
      const bodyKeys = [
        "h",
        "grundflaeche",
        "umfangGrundflaeche",
        "mantelflaeche",
        "volumen",
        "oberflaecheninhalt",
        "koerpermasse",
      ];
      for (const row of rows)
        if (!bodyKeys.includes(row.key)) row.key = undefined;
    }
    const given = Object.keys(sample).filter((k) =>
      rows.some((r) => r.input === k),
    );
    const goals = (
      dom === "geraden"
        ? template.ziele.slice(0, 1)
        : template.ziele || ["volumen"]
    ).filter((k) => rows.some((r) => r.key === k && !given.includes(r.input)));
    if (!goals.length)
      goals.push(rows.find((r) => r.key && !given.includes(r.input)).key);
    const result = {
      rows: rows.filter((r) => r.input || r.key),
      presets:
        dom === "dreieck"
          ? Object.entries(O.dreieckThemen[typ])
              .filter(([, theme]) => theme.varianten)
              .map(([name, theme]) => ({
                name,
                given: theme.varianten[0],
                goals: [theme.ziel],
              }))
          : [],
      given,
      goals,
      ground,
      solid,
      hint: ground?.hinweis || t.hinweis,
    };
    cache.set(key, result);
    return result;
  }
  const drawingDefaults = () => ({
    width: 50,
    fontSize: 26,
    labels: "name",
    offsets: {},
  });
  function defaults(id = "koerper-zylinder", gf = "dreieck") {
    const { given, goals } = spec(id, gf);
    return {
      id,
      gf,
      given: [...given],
      goals: [...goals],
      values: {},
      manual: false,
      unit: "cm",
      round: "durchgehend",
      mode: "short",
      draw: true,
      ...drawingDefaults(),
      standard: false,
      view: "schraegbild",
      diagonal: "auto",
      material: "Aluminium",
      density: "",
    };
  }
  const units = (c) =>
    B.normalizeOptions({ einheit: { laenge: c.unit } }).einheit;
  function solution(l, mode) {
    const groups = O.groups([...l.groessen, ...l.zwischenwerte]);
    const hints = l.hinweise.map((h) => "<div>" + O.esc(h) + "</div>").join("");
    if (mode === "table")
      return (
        hints +
        '<table class="geo-values">' +
        groups
          .slice(0, 3)
          .map((gs, i) =>
            gs.length
              ? "<tbody><tr><th>" +
                ["Gesucht", "Gegeben", "Benötigte Zwischenwerte"][i] +
                "</th><th>Wert</th></tr>" +
                gs
                  .map(
                    (g) =>
                      "<tr><td>" +
                      g.bezeichnung +
                      "</td><td>" +
                      O.esc(g.anzeige) +
                      "</td></tr>",
                  )
                  .join("") +
                "</tbody>"
              : "",
          )
          .join("") +
        "</table>"
      );
    const steps = O.stepList(l);
    return (
      hints +
      (steps.length
        ? steps
            .map(
              (s) =>
                '<div class="geo-step"><strong>' +
                s.label +
                "</strong>" +
                O.math(
                  l,
                  mode === "short" && s.brief ? [s.brief] : [...s.intro, s.el],
                ).replace(/^<h2 class="lw">.*?<\/h2>/, "") +
                "</div>",
            )
            .join("")
        : groups[0].map((g) => g.symbol + " = " + O.esc(g.anzeige)).join(", "))
    );
  }
  function generate(config, reroll = false) {
    const c = { ...drawingDefaults(), ...JSON.parse(JSON.stringify(config)) },
      f = find(c.id);
    if (
      !f ||
      !Object.hasOwn(bases, c.gf) ||
      !["mm", "cm", "dm", "m"].includes(c.unit)
    )
      throw Error("Ungültige Figur oder Einheit.");
    const { rows, solid, ground } = spec(c.id, c.gf);
    if (
      !Array.isArray(c.given) ||
      !Array.isArray(c.goals) ||
      !c.values ||
      typeof c.values !== "object" ||
      !["durchgehend", "zwischen", "exakt"].includes(c.round) ||
      !["short", "long", "table"].includes(c.mode) ||
      !["netz", "schraegbild", "zweitafelbild"].includes(c.view) ||
      !["AC", "BD", "auto"].includes(c.diagonal)
    )
      throw Error("Ungültige Geometrie-Einstellungen.");
    if (!c.given.length || !c.goals.length)
      throw Error("Wähle gegebene und gesuchte Größen.");
    if (
      !c.given.every((k) => rows.some((r) => r.input === k)) ||
      !c.goals.every((k) =>
        rows.some((r) => r.key === k && !c.given.includes(r.input)),
      )
    )
      throw Error("Bitte die Größenauswahl prüfen.");
    const options = {
      einheit: { laenge: c.unit },
      rundung: c.round,
      formelsatz: "tex",
    };
    if (ground) options.grundflaeche = c.gf;
    if (f.typ === "allgemein" || (ground && c.gf === "allgemein"))
      options.diagonale = c.diagonal;
    const mass = c.goals.includes("koerpermasse");
    const material = mass && S.stoffe.find((s) => s.name === c.material);
    const number = (v) =>
      Number(
        String(v ?? "")
          .trim()
          .replace(",", "."),
      );
    const density = mass
      ? material
        ? S.stoffdichte(material, units(c).dichte)
        : number(c.density)
      : undefined;
    if (mass && !(density > 0))
      throw Error("Bitte eine positive Dichte eingeben.");
    if (!c.manual && (reroll || c.given.some((k) => c.values[k] == null))) {
      const random = generiereExpertenWerte({
        vorlage: f.template,
        solver: f.template.rechtwinklig
          ? { berechne: (_, input, opt) => O.compute(f, f.solver, input, opt) }
          : f.solver,
        variante: c.given,
        optionen: options,
        dichte: density,
        letzte: c.last,
      });
      c.last = random.kennung;
      c.values = random.eingabe;
    }
    const input = {};
    for (const k of c.given) {
      const v = number(c.values[k]);
      if (!Number.isFinite(v) || !String(c.values[k] ?? "").trim())
        throw Error("Bitte alle gegebenen Werte eintragen.");
      input[k] = v;
    }
    if (mass) input.dichte = density;
    const results = O.compute(f, f.solver, input, options, c.goals).loesungen;
    const l = results[0];
    if (
      !l ||
      results.some(
        (res) =>
          !c.goals.every((k) =>
            res.groessen.some(
              (g) => g.schluessel === k && g.ziel && Number.isFinite(g.wert),
            ),
          ),
      )
    )
      throw Error("Die Angaben reichen für die gesuchten Größen nicht aus.");
    const name =
      (f.dom === "dreieck" && f.name.includes("·")
        ? "Allgemeines Dreieck"
        : f.name) + (ground ? " (" + ground.bezeichnung + ")" : "");
    const given = Object.entries(l.gegeben).map(([k, v]) => {
      const row = rows.find((r) => r.input === k);
      const g = l.groessen.find((g) => g.schluessel === row?.key);
      const label = g?.symbol || B.SYMBOLE[k] || row?.label || k;
      return (
        label +
        " = " +
        O.esc(
          B.fmtWert(
            v,
            B.einheitFuerArt(row?.art || B.artFuerFeld(k), units(c)),
            10,
          ),
        )
      );
    });
    const goals = c.goals.map(
      (k) => l.groessen.find((g) => g.schluessel === k).bezeichnung,
    );
    let text =
      "<strong>" +
      O.esc(name) +
      "</strong><br>Gegeben: " +
      given.join(", ") +
      (material ? " (" + O.esc(material.name) + ")" : "") +
      "<br>Gesucht: " +
      goals.join(", ");
    if (c.draw) {
      const opts = {
        formelsatz: "tex",
        stil: { schriftgroesse: c.fontSize },
        labelversatz: c.offsets,
        zeige: {
          berechneteWerte: false,
          werte: c.labels !== "name",
          bezeichnungen: c.labels !== "value",
        },
        legende: { aktiv: false },
      };
      if (c.labels === "value") {
        const { einzelnamen } = f.renderer.standardoptionen();
        opts.einzelnamen = Object.fromEntries(
          Object.keys(einzelnamen).map((k) => [k, false]),
        );
      }
      if (solid && f.typ === "kugel" && c.view === "netz")
        throw Error("Die Kugel hat kein Netz.");
      if (solid)
        Object.assign(opts, {
          darstellung: c.view,
          standardgeometrie: c.standard || l.darstellbar === false,
        });
      const width = Number(c.width);
      c.width = Number.isFinite(width)
        ? Math.min(85, Math.max(15, Math.round(width)))
        : 50;
      text =
        '<div class="geo-task"><div class="geo-text">' +
        text +
        '</div><div class="geo-sketch" style="width:' +
        c.width +
        '%">' +
        f.renderer.zeichneAlsTexSvg(l, opts) +
        "</div></div>";
    }
    const html = results
      .map(
        (res, i) =>
          (results.length > 1
            ? "<strong>Lösung " + (i + 1) + "</strong>"
            : "") + solution(res, c.mode),
      )
      .join("");
    return {
      type: "",
      geometry: c,
      textDisplay: text,
      textPrint: text,
      solution: '<div class="geo-solution">' + html + "</div>",
      punkte: 0,
    };
  }
  return {
    groups: Object.values(domains).map((d) => d[0]),
    figures,
    find,
    spec,
    defaults,
    generate,
    bases,
    materials: S.stoffe,
    unit: (c, art) => B.einheitFuerArt(art, units(c)),
  };
})();
