/*! Ähnlichkeit, Streckung und Strahlensätze – siehe SOLVER-FORMAT.md */
(function (root) {
  "use strict";
  const Base = root.MTGSolverBase,
    Lines = root.MTGLineSolver;
  const labels = {
    a: "a",
    b: "b",
    c: "c",
    k: "k",
    bildA: "a′",
    bildB: "b′",
    bildC: "c′",
    umfang: "U",
    bildUmfang: "U′",
    flaeche: "A",
    bildFlaeche: "A′",
    volumen: "V",
    bildVolumen: "V′",
    halb: "s",
  };
  function typ(bezeichnung, beispiel, ziele) {
    const felder = Object.keys(beispiel).concat("bildA");
    const varianten = [
      Object.keys(beispiel),
      Object.keys(beispiel).map((k) => (k === "k" ? "bildA" : k)),
    ];
    return {
      bezeichnung,
      beispiel,
      felder,
      varianten,
      zeichenmasse: felder.concat(ziele),
      labels,
      hinweis: "Gib die Ausgangsmaße und entweder k oder a′ an.",
    };
  }
  const typen = {
    dreieck: typ("Ähnliche Dreiecke", { a: 5, b: 3, c: 4, k: 1.5 }, [
      "bildB",
      "bildC",
      "umfang",
      "bildUmfang",
      "flaeche",
      "bildFlaeche",
    ]),
    streckung: {
      ...typ("Zentrische Streckung", { a: 4, k: 2 }, []),
      labels: { a: "ZA", bildA: "ZA′", k: "k" },
      hinweis: "Gib ZA und entweder k oder ZA′ an.",
    },
    strahlensatz: Lines.typen.strahlensatz,
    sanduhr: Lines.typen.sanduhr,
    quadrat: typ("Flächenverhältnisse", { a: 3, k: 2 }, [
      "flaeche",
      "bildFlaeche",
    ]),
    wuerfel: typ("Volumenverhältnisse", { a: 3, k: 2 }, [
      "volumen",
      "bildVolumen",
    ]),
  };
  function skaliere(id, masse, optionen) {
    const meta = typen[id],
      opt = Base.normalizeOptions(optionen);
    if (masse?.k != null && masse.k !== "") Base.zahlAus(masse.k, "k", "");
    const gegeben = Base.normalisiereMasse(masse, {
      ...meta,
      einheit: opt.einheit,
    });
    if (
      !meta.varianten.some(
        (v) =>
          v.length === Object.keys(gegeben).length &&
          v.every((k) => Object.hasOwn(gegeben, k)),
      )
    )
      throw new Error(meta.hinweis);
    opt.eingabeFormate = Base.eingabeFormate(masse);
    const rw = Base.neuerRechenweg(opt),
      ziele = [];
    const art = (k) => (k === "k" ? "zahl" : Base.artFuerFeld(k));
    for (const [key, x] of Object.entries(gegeben))
      rw.gegeben(key, x, { art: art(key), sym: meta.labels[key] });
    function set(key, abschnitt, formel, fn, hilfs = false) {
      rw.def(key, {
        art: art(key),
        sym: meta.labels[key],
        abschnitt,
        formel,
        fn,
        hilfs,
        ziel: !hilfs,
      });
      if (!(rw.wert(key) > 0) || !Number.isFinite(rw.wert(key)))
        throw new Error("Maße und Rundung prüfen.");
      if (!hilfs) ziele.push(key);
    }
    if (gegeben.k) set("bildA", "Bildlänge", "{a} · {k}", (v) => v.a * v.k);
    else set("k", "Streckfaktor", "{bildA} : {a}", (v) => v.bildA / v.a);
    if (id === "dreieck") {
      const { a, b, c } = gegeben;
      if (Math.abs(a - b) >= c || a + b <= c)
        throw new Error(
          "Die drei Seiten müssen die Dreiecksungleichung erfüllen.",
        );
      set("bildB", "Bildlängen", "{b} · {k}", (v) => v.b * v.k);
      set("bildC", "Bildlängen", "{c} · {k}", (v) => v.c * v.k);
      set("umfang", "Umfang", "{a} + {b} + {c}", (v) => v.a + v.b + v.c);
      set("bildUmfang", "Bildumfang", "{umfang} · {k}", (v) => v.umfang * v.k);
      set("halb", "Halber Umfang", "{umfang} : 2", (v) => v.umfang / 2, true);
      set(
        "flaeche",
        "Flächeninhalt nach Heron",
        "√({halb} · ({halb} − {a}) · ({halb} − {b}) · ({halb} − {c}))",
        (v) =>
          Math.sqrt(v.halb * (v.halb - v.a) * (v.halb - v.b) * (v.halb - v.c)),
      );
    }
    if (id === "quadrat")
      set("flaeche", "Quadratfläche", "{a}²", (v) => v.a ** 2);
    if (id === "quadrat" || id === "dreieck")
      set(
        "bildFlaeche",
        "Bildfläche",
        "{flaeche} · {k}²",
        (v) => v.flaeche * v.k ** 2,
      );
    if (id === "wuerfel") {
      set("volumen", "Würfelvolumen", "{a}³", (v) => v.a ** 3);
      set(
        "bildVolumen",
        "Bildvolumen",
        "{volumen} · {k}³",
        (v) => v.volumen * v.k ** 3,
      );
    }
    const e = rw.ergebnis({
      figur: "aehnlichkeit",
      typ: id,
      bezeichnung: meta.bezeichnung,
      labels: meta.labels,
      ziele,
    });
    return Base.buildSolutionSet([
      { ...e, darstellbar: true, darstellbarFehlt: [] },
    ]);
  }
  function berechne(id, masse, optionen = {}) {
    if (!Object.hasOwn(typen, id))
      throw new Error("Unbekannter Ähnlichkeitstyp.");
    if (id === "strahlensatz" || id === "sanduhr") {
      const result = Lines.berechne(id, masse, optionen);
      return Base.buildSolutionSet(
        result.loesungen.map((e) => ({ ...e, figur: "aehnlichkeit" })),
      );
    }
    return Base.mitExaktenZeichnungsdaten(
      (opt) => skaliere(id, masse, opt),
      optionen,
    );
  }
  // Freie Gegenprobe: Nur B′ versetzen. Kein Strahlensatz wird für die neue Figur angenommen.
  function strahlen(m, faktorB = m.zb2 / m.zb, sanduhr = false) {
    if (!Number.isFinite(faktorB) || faktorB <= 0)
      throw new Error("Das Streckenverhältnis muss positiv sein.");
    const cos = (m.za ** 2 + m.zb ** 2 - m.ab ** 2) / (2 * m.za * m.zb);
    const zb2 = m.zb * faktorB;
    return {
      ...m,
      zb2,
      bb2: sanduhr ? m.zb + zb2 : Math.abs(m.zb - zb2),
      ab2: Math.sqrt(
        Math.max(0, m.za2 ** 2 + zb2 ** 2 - 2 * m.za2 * zb2 * cos),
      ),
      cos,
    };
  }
  const api = {
    typen,
    berechne,
    strahlen,
    schritteZuHtml: Base.schritteZuHtml,
  };
  for (const id of Object.keys(typen))
    api["berechne" + id[0].toUpperCase() + id.slice(1)] = (m, o) =>
      berechne(id, m, o);
  root.MTGSimilaritySolver = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
