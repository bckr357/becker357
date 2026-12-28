// Exakte Pfad- und Ereigniswahrscheinlichkeiten für gewichtete Ziehungen.
(function (root) {
  "use strict";
  const typen = {
    urne: {
      bezeichnung: "Urne",
      beispiel: {
        ergebnisse: [
          { name: "Rot", anzahl: 3 },
          { name: "Blau", anzahl: 2 },
        ],
        zuege: 2,
        zuruecklegen: false,
      },
    },
    frei: {
      bezeichnung: "Freier Modus",
      beispiel: {
        ergebnisse: [
          { name: "Kopf", anzahl: 1 },
          { name: "Zahl", anzahl: 1 },
        ],
        zuege: 2,
        zuruecklegen: true,
      },
    },
  };

  function kuerze(n, d) {
    let a = n,
      b = d;
    while (b) [a, b] = [b, a % b];
    return { n: n / a, d: d / a };
  }

  function bruch({ n, d }, tex) {
    if (d === 1) return String(n);
    return tex ? "\\frac{" + n + "}{" + d + "}" : n + "/" + d;
  }

  function text(s, tex) {
    if (!tex) return s;
    return (
      "\\text{" +
      s.replace(
        /[\\{}$#%&_^~]/g,
        (c) =>
          ({
            "\\": "\\textbackslash{}",
            "^": "\\textasciicircum{}",
            "~": "\\textasciitilde{}",
          })[c] || "\\" + c,
      ) +
      "}"
    );
  }

  function rechnung(
    pfad,
    {
      formelsatz = "html",
      gekuerzt = false,
      prozent = false,
      dezimal = false,
    } = {},
  ) {
    const tex = formelsatz === "tex";
    const teile = [
      "P(" + pfad.labels.map((s) => text(s, tex)).join(", ") + ")",
      pfad.faktoren.map((f) => bruch(f, tex)).join(tex ? "\\cdot " : " · "),
    ];
    if (pfad.faktoren.length > 1) teile.push(bruch(pfad.produkt, tex));
    if (gekuerzt && pfad.produkt.d !== pfad.bruch.d)
      teile.push(bruch(pfad.bruch, tex));
    if (dezimal) {
      const { n, d } = pfad.bruch;
      const hundredths = Math.round((100 * n) / d);
      const value = (hundredths / 100)
        .toFixed(2)
        .replace(".", tex ? "{,}" : ",");
      const operator =
        hundredths * d === 100 * n ? " = " : tex ? " \\approx " : " ≈ ";
      return teile.join(" = ") + operator + value;
    }
    return teile.join(" = ") + (prozent ? prozentText(pfad.bruch, tex) : "");
  }

  function prozentText({ n, d }, tex) {
    const wert = ((100 * n) / d).toLocaleString("de-DE", {
      maximumFractionDigits: 2,
    });
    const gleich = 10000 % d === 0;
    return (
      (gleich ? " = " : tex ? " \\approx " : " ≈ ") +
      (tex ? wert.replace(",", "{,}") + "\\,\\%" : wert + " %")
    );
  }

  function treffer(e, daten) {
    if (!e) return () => true;
    if (e.art === "pfade" && Array.isArray(e.ids))
      return (p) => e.ids.includes(p.id);
    if (e.art === "gleich") return (p) => new Set(p.weg).size === 1;
    if (e.art === "verschieden")
      return (p) => new Set(p.weg).size === p.weg.length;
    if (
      !["genau", "mindestens", "hoechstens"].includes(e.art) ||
      !daten.ergebnisse.some((x) => x.id === e.id) ||
      !Number.isInteger(e.anzahl) ||
      e.anzahl < 0 ||
      e.anzahl > daten.zuege
    )
      throw new Error("Das Ereignis ist ungültig.");
    return (p) => {
      const n = p.weg.filter((id) => id === e.id).length;
      return e.art === "genau"
        ? n === e.anzahl
        : e.art === "mindestens"
          ? n >= e.anzahl
          : n <= e.anzahl;
    };
  }

  function berechne(typ, eingaben, optionen = {}) {
    if (!Object.hasOwn(typen, typ)) throw new Error("Unbekannter Versuchstyp.");
    const { zuege, zuruecklegen, ergebnisse } = eingaben || {};
    if (
      !Number.isInteger(zuege) ||
      zuege < 1 ||
      zuege > 8 ||
      typeof zuruecklegen !== "boolean"
    )
      throw new Error("Bitte 1 bis 8 Züge und die Art der Ziehung angeben.");
    if (!Array.isArray(ergebnisse))
      throw new Error("Bitte Ergebnisse angeben.");
    const labels = new Set();
    const aktiv = [];
    ergebnisse.forEach((x, id) => {
      if (!Number.isSafeInteger(x?.anzahl) || x.anzahl < 0)
        throw new Error("Anzahlen müssen nichtnegative ganze Zahlen sein.");
      if (!x.anzahl) return;
      const name =
        (typeof x.name === "string" && x.name.trim()) || "F" + (id + 1);
      const basis =
        typ === "frei"
          ? name
          : String(x.kuerzel || Array.from(name)[0].toUpperCase());
      let label = basis,
        i = 2;
      while (labels.has(label)) label = basis + i++;
      labels.add(label);
      aktiv.push({ id, name, label, anzahl: x.anzahl });
    });
    const gesamt = aktiv.reduce((s, x) => s + x.anzahl, 0);
    if (!gesamt)
      throw new Error(
        "Mindestens ein Eintrag braucht eine Anzahl größer als 0.",
      );
    if (!zuruecklegen && gesamt < zuege)
      throw new Error(
        "Ohne Zurücklegen muss die Gesamtanzahl mindestens " +
          zuege +
          " betragen.",
      );

    // Alle Blätter haben denselben ungekürzten Nenner. So bleiben auch Summen exakt.
    let nenner = 1;
    for (let i = 0; i < zuege; i++) nenner *= gesamt - (zuruecklegen ? 0 : i);
    if (!Number.isSafeInteger(nenner))
      throw new Error("Zu große Zahlen für exakte Bruchrechnung.");
    const pfade = [];
    function baue(rest, total, weg, faktoren, zaehler) {
      if (weg.length === zuege) {
        if (pfade.length >= 512)
          throw new Error("Zu viele Pfade. Bitte den Versuch verkleinern.");
        const pfad = {
          id: weg.join("-"),
          weg,
          faktoren,
          labels: weg.map((id) => ergebnisMap.get(id).label),
          produkt: { n: zaehler, d: nenner },
          bruch: kuerze(zaehler, nenner),
        };
        pfade.push(pfad);
        return { pfadId: pfad.id };
      }
      const aeste = [];
      rest.forEach((n, i) => {
        if (!n) return;
        const id = aktiv[i].id,
          faktor = { n, d: total };
        const neu = rest.slice();
        if (!zuruecklegen) neu[i]--;
        aeste.push({
          id,
          faktor,
          kind: baue(
            neu,
            total - Number(!zuruecklegen),
            [...weg, id],
            [...faktoren, faktor],
            zaehler * n,
          ),
        });
      });
      return { aeste };
    }
    const ergebnisMap = new Map(aktiv.map((x) => [x.id, x]));
    const baum = baue(
      aktiv.map((x) => x.anzahl),
      gesamt,
      [],
      [],
      1,
    );
    const summe = (liste) =>
      kuerze(
        liste.reduce((s, p) => s + p.produkt.n, 0),
        nenner,
      );
    const daten = {
      typ,
      zuege,
      zuruecklegen,
      ergebnisse: aktiv,
      gesamt,
      baum,
      pfade,
      probe: summe(pfade),
    };
    return mitEreignis(daten, optionen);
  }

  function mitEreignis(
    daten,
    { ereignis, formelsatz = "html", prozent = false } = {},
  ) {
    const tex = formelsatz === "tex";
    const auswahl = daten.pfade.filter(treffer(ereignis, daten));
    if (
      ereignis?.art === "pfade" &&
      auswahl.length !== new Set(ereignis.ids).size
    )
      throw new Error("Unbekannter Pfad.");
    const wert = kuerze(
      auswahl.reduce((s, p) => s + p.produkt.n, 0),
      daten.pfade[0].produkt.d,
    );
    const loesungsweg = auswahl.map((p) =>
      rechnung(p, { formelsatz, gekuerzt: true, prozent }),
    );
    const kurzLoesungsweg =
      "P(E) = " + bruch(wert, tex) + (prozent ? prozentText(wert, tex) : "");
    const summanden = auswahl.map((p) => bruch(p.bruch, tex)).join(" + ");
    if (ereignis)
      loesungsweg.push(
        auswahl.length > 1
          ? kurzLoesungsweg.replace(" = ", " = " + summanden + " = ")
          : kurzLoesungsweg,
      );
    function html(s) {
      const escaped = s
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
      return "<div>" + (tex ? "\\(" + escaped + "\\)" : escaped) + "</div>";
    }
    return {
      ...daten,
      auswahl: auswahl.map((p) => p.id),
      wahrscheinlichkeit: wert,
      loesungsweg,
      kurzLoesungsweg,
      ereignisHtml: ereignis ? html(loesungsweg.at(-1)) : "",
      html: loesungsweg.map(html).join(""),
      kurzHtml: html(kurzLoesungsweg),
    };
  }

  const api = { typen, berechne, mitEreignis, rechnung, bruch };
  root.MTGProbabilitySolver = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
