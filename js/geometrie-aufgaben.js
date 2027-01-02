// Jede Vorlage legt die Eingaben und die zu prüfenden Solver-Größen fest.
globalThis.geometrieAufgaben = (() => {
  const zahl = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const winkel = () => 5 * zahl(7, 14);
  const radius = () => ({ r: zahl(2, 8) });
  const flach = ["umfang", "flaecheninhalt"];
  const vorlage = (name, typ, werte, ziele = flach) => ({
    name,
    typ,
    werte,
    ziele,
  });
  const koerper = (name, typ, werte) => ({ name, typ, werte });
  const faktor = () => zahl(3, 10) / 10;
  const drachen = () => ({
    a: zahl(3, 5),
    b: zahl(6, 9),
    beta: zahl(7, 11) * 10,
  });
  const allgemein = () => ({
    a: zahl(5, 7),
    b: zahl(4, 6),
    beta: 90,
    c: zahl(6, 8),
    d: zahl(7, 9),
  });
  function dreieckMitHoehe() {
    // Zwei rechtwinklige Teildreiecke mit gemeinsamer Höhe und exakten Seitenlängen.
    const [a, b, c, hc] = [
      [13, 15, 14, 12],
      [13, 20, 21, 12],
      [25, 30, 25, 24],
    ][zahl(0, 2)];
    const f = zahl(2, 8) / 2;
    return zahl(0, 1)
      ? { a: a * f, b: b * f, c: c * f, hc: hc * f }
      : { a: b * f, b: a * f, c: c * f, hc: hc * f };
  }
  function rechtwinkligMitDreiSeiten() {
    const [a, b, c] = [
      [3, 4, 5],
      [5, 12, 13],
      [8, 15, 17],
    ][zahl(0, 2)];
    const f = zahl(2, 8) / 2;
    return { a: a * f, b: b * f, c: c * f, gamma: 90 };
  }

  // Unabhängige Grundangaben. Andere Varianten werden wie bei den übrigen
  // Figuren durch generiereExpertenWerte aus der exakten Lösung gewonnen.
  function geradenWerte(typ) {
    const schief = (min, max, weitererRechterWinkel) => {
      const moeglich = Array.from(
        { length: max - min + 1 },
        (_, i) => min + i,
      ).filter((a) => a !== 90 && a !== weitererRechterWinkel);
      return moeglich[zahl(0, moeglich.length - 1)];
    };
    if (typ === "strahlensatz" || typ === "sanduhr") {
      const za = zahl(3, 7),
        zb = zahl(3, 7),
        winkel = (zahl(30, 58) * Math.PI) / 180;
      const ab =
        Math.round(
          2 * Math.sqrt(za ** 2 + zb ** 2 - 2 * za * zb * Math.cos(winkel)),
        ) / 2;
      return { za, za2: (za * zahl(3, 6)) / 2, zb, ab };
    }
    if (typ === "geradenkreuzung" || typ === "parallelen")
      return { alpha: schief(20, 160) };
    if (typ === "geradenbuendel")
      return { alpha: zahl(25, 75), beta: zahl(25, 75) };
    if (typ === "viereckParallel")
      return { alpha1: schief(50, 130), alpha2: schief(50, 130) };
    if (typ === "viereck") {
      const alpha1 = schief(55, 125),
        alpha2 = schief(55, 125);
      const min = Math.max(55, 230 - alpha1 - alpha2),
        max = Math.min(125, 310 - alpha1 - alpha2);
      const alpha3 = schief(min, max, 270 - alpha1 - alpha2);
      return { alpha1, alpha2, alpha3 };
    }
    const alpha1 = schief(30, 100);
    return {
      alpha1,
      alpha2: schief(30, Math.min(100, 155 - alpha1), 90 - alpha1),
    };
  }
  return {
    aehnlichkeit: Object.entries(globalThis.MTGSimilaritySolver?.typen || {}).map(
      ([typ, meta]) => vorlage(
        meta.bezeichnung,
        typ,
        () => {
          if (typ === "strahlensatz" || typ === "sanduhr") return geradenWerte(typ);
          const k = [0.5, 1.5, 2, 2.5, 3][zahl(0, 4)];
          if (typ !== "dreieck") return { a: zahl(2, 8), k };
          const c = zahl(4, 8);
          return { a: c + 1, b: c - 1, c, k };
        },
        meta.zeichenmasse.filter((key) => !Object.hasOwn(meta.beispiel, key)),
      ),
    ),
    geraden: Object.entries(globalThis.MTGLineSolver?.typen || {}).map(
      ([typ, meta]) =>
        vorlage(
          meta.bezeichnung,
          typ,
          () => geradenWerte(typ),
          meta.zeichenmasse.filter((k) => !Object.hasOwn(meta.beispiel, k)),
        ),
    ),
    dreieck: [
      {
        ...vorlage(
          "Rechtwinkliges Dreieck",
          "dreieck",
          () => ({ a: zahl(3, 8), b: zahl(3, 8), gamma: 90 }),
          ["c", ...flach],
        ),
        rechtwinklig: true,
        flaechenWerte: rechtwinkligMitDreiSeiten,
      },
      {
        ...vorlage(
          "Drei Seiten (SSS)",
          "dreieck",
          () => ({ a: zahl(4, 7), b: zahl(4, 7), c: zahl(5, 7) }),
          ["alpha", "beta", "gamma"],
        ),
        flaechenWerte: dreieckMitHoehe,
      },
      vorlage(
        "Zwei Seiten und ein Winkel (SWS)",
        "dreieck",
        () => ({ a: zahl(4, 8), b: zahl(4, 8), gamma: winkel() }),
        ["c", ...flach],
      ),
      vorlage(
        "Eine Seite und zwei Winkel (WSW)",
        "dreieck",
        () => {
          const alpha = winkel();
          let beta = winkel();
          if (alpha + beta === 90) beta += 5;
          return { c: zahl(4, 8), alpha, beta };
        },
        ["gamma", "a", "b"],
      ),
      {
        ...vorlage("Dreieck mit Höhe", "dreieck", dreieckMitHoehe),
        mitHoehe: true,
      },
    ],
    viereck: [
      vorlage("Rechteck", "rechteck", () => ({
        a: zahl(6, 10),
        b: zahl(2, 5),
      })),
      vorlage("Quadrat", "quadrat", () => ({ a: zahl(2, 9) })),
      vorlage("Parallelogramm", "parallelogramm", () => ({
        a: zahl(5, 8),
        b: zahl(3, 6),
        alpha: winkel(),
      })),
      vorlage("Raute", "raute", () => ({ e: zahl(6, 10), f: zahl(3, 5) })),
      vorlage("Gleichschenkliges Trapez", "gleichschenkliges-trapez", () => ({
        a: zahl(7, 10),
        c: zahl(3, 6),
        h: zahl(3, 6),
      })),
      vorlage("Drachen", "drachen", drachen),
      vorlage("Allgemeines Viereck", "allgemein", allgemein),
    ],
    koerper: [
      koerper("Würfel", "wuerfel", () => ({ a: zahl(2, 9) })),
      koerper("Quader", "quader", () => ({
        a: zahl(5, 9),
        b: zahl(2, 4),
        c: zahl(3, 7),
      })),
      koerper("Zylinder", "zylinder", () => ({ r: zahl(2, 5), h: zahl(4, 9) })),
      koerper("Kegel", "kegel", () => {
        const k = zahl(4, 20) / 10;
        return { r: 3 * k, h: 4 * k };
      }),
      // 5-12-13 und 9-12-15 liefern zwei exakt angebbare Seitenhöhen.
      koerper("Pyramide mit rechteckiger Grundfläche", "pyramide", () => {
        const k = faktor();
        return { a: 18 * k, b: 10 * k, h: 12 * k };
      }),
      koerper("Kugel", "kugel", radius),
      koerper("Hohlzylinder", "hohlzylinder", () => ({
        R: zahl(5, 8),
        r: zahl(2, 4),
        h: zahl(4, 9),
      })),
      koerper("Kegelstumpf", "kegelstumpf", () => {
        const r = zahl(1, 5),
          k = faktor();
        return { R: r + 3 * k, r, h: 4 * k };
      }),
      koerper("Quadratischer Pyramidenstumpf", "pyramidenstumpf", () => {
        const a2 = zahl(2, 6),
          k = faktor();
        return { a1: a2 + 6 * k, a2, h: 4 * k };
      }),
      koerper("Prisma", "prisma", (grund = "dreieck") => {
        const h = zahl(4, 10);
        switch (grund) {
          case "dreieck": {
            const k = zahl(1, 4);
            return { a: 3 * k, b: 4 * k, c: 5 * k, h };
          }
          case "quadrat":
            return { a: zahl(3, 9), h };
          case "rechteck":
            return { a: zahl(6, 10), b: zahl(2, 5), h };
          case "raute":
            return { a: zahl(6, 9), hG: zahl(3, 5), h };
          case "parallelogramm":
            return { a: zahl(7, 10), b: zahl(5, 6), ha: zahl(2, 4), h };
          case "drachen":
            return { ...drachen(), h };
          case "gleichschenkliges-trapez":
            return { a: zahl(8, 11), c: zahl(3, 6), hG: zahl(3, 6), h };
          case "allgemein":
            return { ...allgemein(), h };
          default:
            throw new Error("Unbekannte Grundfläche des Prismas.");
        }
      }),
    ],
    kreis: [
      vorlage("Kreis", "kreis", radius),
      vorlage("Kreisring", "kreisring", () => ({
        R: zahl(4, 6),
        r: zahl(1, 3),
      })),
      vorlage(
        "Kreissektor",
        "sektor",
        () => ({ ...radius(), alpha: 15 * zahl(3, 11) }),
        ["bogenlaenge", "flaecheninhalt"],
      ),
      vorlage(
        "Kreisbogen",
        "bogen",
        () => ({ ...radius(), alpha: 15 * zahl(3, 11) }),
        ["bogenlaenge", "sehne"],
      ),
    ],
  };
})();

// Bei Teilung entlang BD liegen die beiden bekannten Seiten am Winkel α.
function aufgabenMasse(vorlage, optionen) {
  const m = vorlage.werte(optionen.grundflaeche);
  if (optionen.diagonale !== "BD") return m;
  const { a, b, c, d, beta, ...rest } = m;
  return { ...rest, a: b, b: c, c: d, d: a, alpha: beta };
}

// Eingabeschlüssel, die im Solver-Ergebnis anders heißen.
globalThis.ergebnisSchluessel = function (typ, key) {
  const alias = {
    V: "volumen",
    AO: "oberflaecheninhalt",
    AM: "mantelflaeche",
    A1: "grundflaecheUnten",
    A2: "grundflaecheOben",
    A: "flaecheninhalt",
  };
  if (key === "d" && ["zylinder", "kugel"].includes(typ)) return "durchmesser";
  if (key === "u") return typ === "quader" ? "umfangGrundflaeche" : "umfang";
  if (key === "s") return typ === "pyramide" ? "seitenkante" : "mantellinie";
  if (key === "b" && ["sektor", "bogen"].includes(typ)) return "bogenlaenge";
  return alias[key] ?? key;
};

globalThis.generiereExpertenWerte = function ({
  vorlage,
  solver,
  variante,
  optionen,
  dichte,
  letzte,
  freieGrundflaeche,
}) {
  const { typ } = vorlage;
  let passend, fehler;
  for (let i = 0; i < 20; i++) {
    const basis = aufgabenMasse(vorlage, optionen);
    // Bei freien Grundflächen sind die sichtbaren Felder eine Auswahl möglicher Angaben.
    const keys = freieGrundflaeche
      ? variante.filter(
          (k) => Object.hasOwn(basis, k) || k === "V" || k === "AM",
        )
      : variante;
    try {
      let eingabe = basis;
      if (keys && !keys.every((k) => Object.hasOwn(basis, k))) {
        const exakt = solver.berechne(typ, basis, {
          ...optionen,
          rundung: "exakt",
        }).loesungen[0];
        const werte = new Map(
          exakt.groessen.map((g) => [g.schluessel, g.wert]),
        );
        // Die Wandstärke ist beim Hohlzylinder nur als Eingabe im Solver vorhanden.
        if (typ === "hohlzylinder") werte.set("wand", basis.R - basis.r);
        eingabe = Object.fromEntries(
          keys.map((k) => [
            k,
            basis[k] ?? werte.get(ergebnisSchluessel(typ, k)),
          ]),
        );
      }
      if (keys) eingabe = Object.fromEntries(keys.map((k) => [k, eingabe[k]]));
      eingabe = Object.fromEntries(
        Object.entries(eingabe).map(([k, v]) => {
          if (!Number.isFinite(v))
            throw new Error("Das Maß " + k + " konnte nicht erzeugt werden.");
          return [k, Number(v.toFixed(2))];
        }),
      );
      if (dichte !== undefined) eingabe.dichte = dichte;
      solver.berechne(typ, eingabe, optionen);
      passend = {
        eingabe,
        kennung: JSON.stringify([typ, optionen.grundflaeche, eingabe]),
      };
      if (passend.kennung !== letzte) return passend;
    } catch (e) {
      fehler = e;
    }
  }
  if (passend) return passend;
  throw fehler;
};

globalThis.generiereGeometrieAufgabe = function ({
  dom,
  vorlage,
  solver,
  ziel,
  variante,
  schwer,
  grundflaeche,
  diagonale,
  letzte,
  rundung = "durchgehend",
}) {
  const { typ } = vorlage;
  const ziele = dom === "koerper" ? [ziel] : vorlage.ziele;
  const opt = { einheit: { laenge: "cm" }, rundung, formelsatz: "tex" };
  if (dom === "aehnlichkeit") {
    const meta = solver.typen[typ];
    const keys = variante ?? meta.varianten[0];
    if (!meta.varianten.some(v => v.length === keys.length && v.every(k => keys.includes(k))))
      throw new Error(meta.hinweis);
    const offen = meta.zeichenmasse.filter(k => !keys.includes(k));
    if (ziel !== undefined && !offen.includes(ziel))
      throw new Error("Wähle eine nicht gegebene Zielgröße.");
    const auswahl = ziel === undefined ? offen : [ziel];
    const { eingabe, kennung } = generiereExpertenWerte({
      vorlage, solver, variante: keys, optionen: opt, letzte,
    });
    const [loesung] = solver.berechne(typ, eingabe, { ...opt, loesungFuer: auswahl }).loesungen;
    return { eingabe, kennung, ziele: auswahl, loesung, bild: loesung };
  }
  if (typ === "prisma") opt.grundflaeche = grundflaeche;
  if (typ === "allgemein" || opt.grundflaeche === "allgemein")
    opt.diagonale = diagonale ?? "auto";
  for (let i = 0; i < 20; i++) {
    let aufgabe;
    if (dom === "koerper") {
      aufgabe = koerperAufgabe(vorlage, ziel, schwer, opt);
    } else {
      const eingabe = aufgabenMasse(vorlage, opt);
      let loesung;
      try {
        [loesung] = solver.berechne(typ, eingabe, {
          ...opt,
          loesungFuer: ziele,
        }).loesungen;
      } catch (e) {
        // Beim Runden von Zwischenwerten können einzelne Dreiecke unlösbar werden.
        if (dom !== "dreieck" || rundung === "exakt" || i === 19) throw e;
        continue;
      }
      aufgabe = { loesung, bild: loesung, eingabe };
    }
    const kennung = JSON.stringify([
      typ,
      opt.grundflaeche,
      ziele,
      aufgabe.eingabe,
      aufgabe.stoff?.name,
    ]);
    if (kennung !== letzte || i === 19) return { ...aufgabe, kennung, ziele };
  }
};

// Aus den Grundmaßen werden nur die Angaben der jeweiligen Aufgabe ausgewählt.
// Der Solver rechnet anschließend ausschließlich mit diesen Angaben.
globalThis.koerperAufgabe = function koerperAufgabe(
  vorlage,
  ziel,
  schwer,
  optionen,
) {
  const { typ } = vorlage;
  const opt = { ...optionen };
  if (typ === "prisma") opt.grundflaeche ??= "dreieck";
  const basis = Object.fromEntries(
    Object.entries(aufgabenMasse(vorlage, opt)).map(([key, wert]) => [
      key,
      Number(wert.toFixed(2)),
    ]),
  );
  const masse = ziel === "koerpermasse";
  const stoffe = MTGSolidSolver.stoffe;
  const stoff = masse
    ? stoffe[Math.floor(Math.random() * stoffe.length)]
    : null;
  if (stoff) {
    // Die Volumeneinheit zur Tabellendichte wählen, auch für Gase in kg/m³.
    opt.einheit = {
      laenge: MTGSolverBase.DICHTEEINHEITEN[stoff.einheit].laenge,
      dichte: stoff.einheit,
    };
  }
  const ober = ziel === "oberflaecheninhalt";
  let eingabe = { ...basis };
  let muster;
  function wert(key) {
    // Vorgaben aus der exakten Geometrie ableiten. Die Schülerlösung nutzt die gewählte Rundung.
    muster ??= MTGSolidSolver.berechne(typ, basis, { ...opt, rundung: "exakt" })
      .loesungen[0];
    const g = muster.groessen.find((g) => g.schluessel === key);
    return Number(g.wert.toFixed(2));
  }
  if (masse && !schwer) {
    eingabe = { V: wert("volumen") };
  } else {
    const vorarbeit = schwer && !masse;
    switch (typ) {
      case "wuerfel":
        if (vorarbeit)
          eingabe = ober
            ? { V: wert("volumen") }
            : { AO: wert("oberflaecheninhalt") };
        break;
      case "quader":
        if (vorarbeit)
          eingabe = { a: basis.a, c: basis.c, u: wert("umfangGrundflaeche") };
        break;
      case "zylinder":
      case "kugel":
        if (vorarbeit) {
          delete eingabe.r;
          eingabe.d = wert("durchmesser");
        }
        break;
      case "hohlzylinder":
        if (vorarbeit)
          eingabe = { R: basis.R, h: basis.h, wand: basis.R - basis.r };
        break;
      case "kegel":
      case "kegelstumpf":
        if (ober !== vorarbeit) {
          delete eingabe.h;
          eingabe.s = wert("mantellinie");
        }
        break;
      case "pyramide":
        if (schwer && Math.random() < 0.5) {
          eingabe = { a: basis.a, b: basis.b, s: wert("seitenkante") };
          break;
        }
      // Sonst wie beim Pyramidenstumpf die Höhe oder Seitenhöhe vorgeben.
      case "pyramidenstumpf":
        if (ober !== vorarbeit) {
          delete eingabe.h;
          eingabe.ha = wert("ha");
          if (ober && typ === "pyramide") eingabe.hb = wert("hb");
        }
        break;
      case "prisma":
        if (opt.grundflaeche !== "dreieck") {
          if (vorarbeit) {
            delete eingabe.h;
            if (ober) eingabe.V = wert("volumen");
            else eingabe.AM = wert("mantelflaeche");
          }
        } else if (!ober || vorarbeit) {
          delete eingabe[vorarbeit && !ober ? "b" : "c"];
          eingabe.gamma = 90;
        }
        break;
    }
  }
  if (stoff) eingabe.dichte = stoff.dichte;
  const [loesung] = MTGSolidSolver.berechne(typ, eingabe, {
    ...opt,
    loesungFuer: [ziel],
  }).loesungen;
  return {
    loesung,
    bild: loesung.darstellbar ? loesung : muster,
    stoff,
    eingabe,
  };
};
