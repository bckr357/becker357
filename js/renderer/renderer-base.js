/*!
 * renderer-base.js – gemeinsame Grundlage aller MTG-Figurenrenderer (Format: RENDERER-FORMAT.md)
 *
 * Diese Datei enthält alles, was nicht von der Figur abhängt:
 *   - Optionen prüfen und mit Standardwerten zusammenführen (ein gemeinsames Optionsschema)
 *   - (Körper) Option darstellung nur für Figuren, die def.darstellungen angeben ('schraegbild', 'netz', 'zweitafelbild')
 *   - Solver-Ergebnis lesen (Lösungsauswahl, gegeben-Menge, Einheit)
 *   - Geometrie-Helfer (Abbildung auf die Zeichenfläche, Winkelbögen, Höhenfußpunkt, Rechtwinkelzeichen)
 *   - Beschriftungen im Klartext (SVG <text>) oder als TeX (foreignObject + MathJax)
 *   - CSS, Farben, Hervorhebungen
 *   - Lebenszyklus beim Zeichnen in ein DOM-Element (MathJax abwarten, Wettlauf-Schutz, Klartext-Rückfall)
 *   - zeichnePolygon: die fertige Zeichenroutine für Vielecke (Dreieck, Vierecke, …)
 *   - erzeugeRenderer: macht aus einer Figurdefinition die öffentliche API eines Renderers
 *
 * Ein einzelner Renderer besteht nur noch aus seiner Figurdefinition (Geometrie, Bezeichnungen, Hilfslinien).
 *
 * Bereitgestellt über globalThis.MTGRendererBase bzw. module.exports. Muss vor den Renderern geladen werden.
 */
(function (wurzel, fabrik) {
  "use strict";
  const api = fabrik();
  wurzel.MTGRendererBase = api;
  if (typeof module === "object" && module && module.exports)
    module.exports = api;
})(
  typeof globalThis !== "undefined"
    ? globalThis
    : typeof window !== "undefined"
      ? window
      : this,
  function () {
    "use strict";

    const VERSION = "1.4.0";
    const RAD = Math.PI / 180;
    const STYLE_ID = "mtg-renderer-css";

    // -------------------------------------------------------------------------
    // Symbole: Klartext (klar, optional index) und TeX (tex) jedes Maßes
    // -------------------------------------------------------------------------
    const SYMBOLE = {
      bogenlaenge: { klar: "b", tex: "b" },
      sehne: { klar: "s", tex: "s" },
      a: { klar: "a", tex: "a" },
      b: { klar: "b", tex: "b" },
      c: { klar: "c", tex: "c" },
      d: { klar: "d", tex: "d" },
      alpha: { klar: "α", tex: "\\alpha" },
      beta: { klar: "β", tex: "\\beta" },
      gamma: { klar: "γ", tex: "\\gamma" },
      delta: { klar: "δ", tex: "\\delta" },
      e: { klar: "e", tex: "e" },
      f: { klar: "f", tex: "f" },
      h: { klar: "h", tex: "h" },
      ha: { klar: "h", index: "a", tex: "h_a" },
      hb: { klar: "h", index: "b", tex: "h_b" },
      hc: { klar: "h", index: "c", tex: "h_c" },
      r: { klar: "r", tex: "r" },
      R: { klar: "R", tex: "R" },
      s: { klar: "s", tex: "s" },
      V: { klar: "V", tex: "V" },
      a1: { klar: "a", index: "1", tex: "a_1" },
      b1: { klar: "b", index: "1", tex: "b_1" },
      a2: { klar: "a", index: "2", tex: "a_2" },
      b2: { klar: "b", index: "2", tex: "b_2" },
      A1: { klar: "A", index: "1", tex: "A_1" },
      A2: { klar: "A", index: "2", tex: "A_2" },
      A_G: { klar: "A", index: "G", tex: "A_G" },
      A_M: { klar: "A", index: "M", tex: "A_M" },
      A_O: { klar: "A", index: "O", tex: "A_O" },
      u: { klar: "u", tex: "u" },
      // Körper (Vorbereitung des Körper-Renderers; Schlüssel wie im Ergebnis von solid-solver.js)
      hG: { klar: "h", index: "G", tex: "h_G" },
      mantellinie: { klar: "s", tex: "s" },
      seitenkante: { klar: "s", tex: "s" },
      durchmesser: { klar: "d", tex: "d" },
      flaechendiagonale: { klar: "d", index: "F", tex: "d_F" },
      raumdiagonale: { klar: "d", index: "R", tex: "d_R" },
      diagonalen: { klar: "d", tex: "d" }, // nur Hilfslinie ohne Maß
      umfangGrundkreis: { klar: "u", tex: "u" },
      umfangGrundkreisAussen: { klar: "u", index: "a", tex: "u_a" },
      umfangGrundkreisInnen: { klar: "u", index: "i", tex: "u_i" },
      umfangGrundflaeche: { klar: "u", tex: "u" },
      sektorwinkelGrad: { klar: "α", tex: "\\alpha" },
    };

    // Geraden: indizierte Winkel, Scheitelwinkel und Strecken.
    SYMBOLE.epsilon = { klar: "ε", tex: "\\varepsilon" };
    SYMBOLE.phi = { klar: "φ", tex: "\\varphi" };
    for (const key of ["alpha", "beta", "gamma", "delta", "epsilon", "phi"]) {
      const { klar, tex } = SYMBOLE[key];
      SYMBOLE[key + "Strich"] = { klar: klar + "′", tex: tex + "'" };
      if (key === "epsilon" || key === "phi") continue;
      for (let i = 1; i <= 4; i++)
        SYMBOLE[key + i] = { klar, index: String(i), tex: tex + "_" + i };
    }
    const strecken = {
      za: "ZA",
      za2: "ZA′",
      zb: "ZB",
      zb2: "ZB′",
      ab: "AB",
      ab2: "A′B′",
      aa2: "AA′",
      bb2: "BB′",
    };
    for (const [key, klar] of Object.entries(strecken)) {
      SYMBOLE[key] = {
        klar,
        tex: "\\overline{" + klar.replaceAll("′", "'") + "}",
      };
    }

    const WINKEL_SCHLUESSEL = ["alpha", "beta", "gamma", "delta"];
    const MARKEN = ["ring", "unterstrich", "plakette"];
    const FARB_SCHLUESSEL = [
      "gegeben",
      "berechnet",
      "text",
      "linie",
      "flaeche",
      "hilfslinie",
      "rechtwinkelpunkt",
    ];
    const ZEIGE_SCHLUESSEL = [
      "seiten",
      "winkel",
      "ecken",
      "werte",
      "berechneteWerte",
      "bezeichnungen",
    ];
    const OPTIONS_SCHLUESSEL = [
      "ansicht",
      "stellen",
      "einheit",
      "formelsatz",
      "zeige",
      "beschriftungen",
      "einzelwerte",
      "einzelnamen",
      "legende",
      "zeichnungsversatz",
      "hilfslinien",
      "spiegeln",
      "linienbeschriftung",
      "labelanker",
      "labelversatz",
      "aktiveFlaeche",
      "winkelbeschriftung",
      "eckenbeschriftung",
      "seitenbeschriftung",
      "gleicheLaengen",
      "eckendrehung",
      "darstellung",
      "hervorhebung",
      "hervorhebungen",
      "farben",
      "stil",
      "loesung",
    ];

    // Frühere Optionsnamen: Der Fehlertext nennt den neuen Namen.
    const UMBENANNT = {
      hoehen: "hilfslinien (Schalter je Maß: ha, hb, hc) und spiegeln",
      winkel:
        "winkelbeschriftung (je Winkel { position, abstand }) und stil.winkelradius",
      "zeige.unbekannteBeschriftungen": "zeige.bezeichnungen",
      "zeige.hoehe": "hilfslinien.h",
      "zeige.hoeheA": "hilfslinien.ha",
      "zeige.hoeheB": "hilfslinien.hb",
      "zeige.diagonalen": "hilfslinien.e und hilfslinien.f",
      "stil.strichstaerke": "stil.linienbreite",
      "farben.neutral": "farben.text",
      "farben.fuellung": "farben.flaeche",
      "hervorhebungen.dreieck": "hervorhebungen.figur",
      offset: "zeichnungsversatz",
      beschriftungsmasse:
        "zeichnungsversatz (die Zeichnung wird jetzt im Renderer verzogen, die Beschriftung bleibt unverändert)",
      beschriftungsgegeben:
        "zeichnungsversatz (die Zeichnung wird jetzt im Renderer verzogen, die Beschriftung bleibt unverändert)",
    };

    // -------------------------------------------------------------------------
    // Kleine Helfer
    // -------------------------------------------------------------------------
    const istObjekt = (x) =>
      x !== null && typeof x === "object" && !Array.isArray(x);
    const fehler = (text) => new Error(text);
    const koord = (x) => (+x).toFixed(1);
    const zahl2 = (x) => (+x).toFixed(2);

    function escapeXml(text) {
      return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function flaechenStil(k, extra) {
      const fs = k.spec(extra && extra.klasse ? extra.klasse : "figur");
      const teile = [
        `stroke-width:${zahl2(k.SW * (fs.betont ? 1.6 : 1))}`,
        `fill:${fs.flaeche || "none"}`,
        `stroke:${fs.linie || "currentColor"}`,
      ];
      return teile.join(";");
    }

    function hilfsLinienStil(k, faktor = 0.6) {
      return `stroke-width:${zahl2(k.SW * faktor)};stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3`;
    }

    function fokusPolygon(punkte, loch) {
      const d = punkte.map((p) => `${koord(p[0])},${koord(p[1])}`).join(" ");
      const innen = loch
        ? "M" + loch.map((p) => `${koord(p[0])},${koord(p[1])}`).join(" ") + "Z"
        : "";
      return `<path class="mtg-r-fokus" d="M${d}Z${innen}" style="fill:#f59e0b;fill-rule:evenodd;fill-opacity:.32;stroke:#d97706;stroke-width:1.6;stroke-linejoin:round"/>`;
    }

    function svgPolygon(k, punkte, klasse = "mtg-r-flaeche", stil) {
      return `<polygon class="${klasse}" points="${punkte.map((p) => `${koord(p[0])},${koord(p[1])}`).join(" ")}" style="${stil || flaechenStil(k)}"/>`;
    }

    function svgEllipse(k, cx, cy, rx, ry, klasse = "mtg-r-hilfslinie", stil) {
      return `<ellipse class="${klasse}" cx="${koord(cx)}" cy="${koord(cy)}" rx="${koord(rx)}" ry="${koord(ry)}" style="${stil || `fill:none;stroke:var(--mtg-r-linie);stroke-width:${zahl2(k.SW * 0.8)}`}"/>`;
    }

    function svgLinie(k, a, b, stil) {
      return `<line x1="${koord(a[0])}" y1="${koord(a[1])}" x2="${koord(b[0])}" y2="${koord(b[1])}" style="${stil || hilfsLinienStil(k)}"/>`;
    }

    function svgRect(k, x, y, breite, hoehe, klasse = "mtg-r-flaeche", stil) {
      return `<rect class="${klasse}" x="${koord(x)}" y="${koord(y)}" width="${koord(breite)}" height="${koord(hoehe)}" style="${stil || flaechenStil(k)}"/>`;
    }

    function svgCircle(k, cx, cy, radius, klasse = "mtg-r-flaeche", stil) {
      return `<circle class="${klasse}" cx="${koord(cx)}" cy="${koord(cy)}" r="${koord(radius)}" style="${stil || flaechenStil(k)}"/>`;
    }

    // Deutsche Zahl: Dezimalkomma, überflüssige Nullen weg, kein „-0“. Nicht endliche Werte ergeben ''.
    function fmt(wert, stellen = 2) {
      if (wert == null || !isFinite(wert)) return "";
      let n = Number(wert);
      if (Math.abs(n) < 1e-11) n = 0;
      let s = n.toFixed(stellen);
      if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
      if (s === "-0") s = "0";
      return s.replace(".", ",");
    }

    function fmtTex(wert, stellen = 2) {
      return fmt(wert, stellen).replace(",", "{,}");
    }

    // -------------------------------------------------------------------------
    // Optionen prüfen
    // -------------------------------------------------------------------------
    function pruefeSchluessel(obj, erlaubt, pfad) {
      for (const k of Object.keys(obj)) {
        if (erlaubt.includes(k)) continue;
        const voll = pfad ? `${pfad}.${k}` : k;
        if (UMBENANNT[voll])
          throw fehler(
            `Die Option „${voll}“ heißt jetzt „${UMBENANNT[voll]}“.`,
          );
        throw fehler(
          `Unbekannte Option „${voll}“. Erlaubt sind: ${erlaubt.join(", ")}.`,
        );
      }
    }

    function objektWert(wert, pfad) {
      if (!istObjekt(wert))
        throw fehler(`Die Option „${pfad}“ muss ein Objekt sein.`);
      return wert;
    }

    function boolWert(wert, pfad) {
      if (typeof wert !== "boolean")
        throw fehler(`Die Option „${pfad}“ muss true oder false sein.`);
      return wert;
    }

    function zahlWert(wert, pfad, min, max, ganz) {
      if (
        typeof wert !== "number" ||
        !isFinite(wert) ||
        wert < min ||
        wert > max ||
        (ganz && !Number.isInteger(wert))
      ) {
        throw fehler(
          `Die Option „${pfad}“ muss ${ganz ? "eine ganze Zahl" : "eine Zahl"} von ${min} bis ${max} sein.`,
        );
      }
      return wert;
    }

    function farbWert(wert, pfad) {
      if (
        typeof wert !== "string" ||
        !/^[#a-zA-Z0-9(),.%\s-]{1,60}$/.test(wert)
      ) {
        throw fehler(
          `Die Option „${pfad}“ muss eine CSS-Farbe sein, z. B. '#c00', 'rgb(200, 0, 0)' oder 'var(--rot)'.`,
        );
      }
      return wert;
    }

    function normiereHervorhebung(wert, pfad) {
      if (typeof wert === "string") {
        const farbe = farbWert(wert, pfad);
        return {
          farbe,
          linie: farbe,
          flaeche: null,
          marke: null,
          betont: false,
        };
      }
      if (!istObjekt(wert)) {
        throw fehler(
          `Die Option „${pfad}“ muss eine CSS-Farbe oder ein Objekt { farbe, linie, flaeche, marke, betont } sein.`,
        );
      }
      pruefeSchluessel(
        wert,
        ["farbe", "linie", "flaeche", "marke", "betont"],
        pfad,
      );
      const h = {
        farbe: null,
        linie: null,
        flaeche: null,
        marke: null,
        betont: false,
      };
      for (const k of ["farbe", "linie", "flaeche"]) {
        if (wert[k] !== undefined && wert[k] !== null)
          h[k] = farbWert(wert[k], `${pfad}.${k}`);
      }
      if (wert.marke !== undefined && wert.marke !== null) {
        if (!MARKEN.includes(wert.marke))
          throw fehler(
            `Die Option „${pfad}.marke“ muss ${MARKEN.map((m) => `'${m}'`).join(", ")} sein.`,
          );
        h.marke = wert.marke;
      }
      if (wert.betont !== undefined)
        h.betont = boolWert(wert.betont, `${pfad}.betont`);
      return h;
    }

    function standardoptionen(def) {
      const winkelbeschriftung = {};
      if (Array.isArray(def.winkel)) {
        for (const k of def.winkel)
          winkelbeschriftung[k] = { position: 0.5, abstand: null };
      }
      const beschriftungen = {};
      if (Array.isArray(def.masse)) {
        for (const k of def.masse) beschriftungen[k] = true;
      }
      if (Array.isArray(def.ecken)) {
        for (const k of def.ecken) beschriftungen[k] = true;
      }
      const einzelwerte = {};
      const einzelnamen = {};
      if (Array.isArray(def.masse)) {
        for (const k of def.masse) {
          einzelwerte[k] = true;
          einzelnamen[k] = true;
        }
      }
      const hilfslinien = {};
      const spiegeln = {};
      if (def.hilfslinienSchluessel) {
        for (const k of def.hilfslinienSchluessel) {
          hilfslinien[k] = null; // null = automatisch: nur, wenn das Maß gegeben ist
          spiegeln[k] = false;
        }
      }
      const darstellung =
        Array.isArray(def.darstellungen) && def.darstellungen.length
          ? { darstellung: def.darstellungen[0] }
          : {};
      return {
        ansicht: { breite: 640, hoehe: 460, rand: 78 },
        stellen: null, // null = Stellenzahl des Solver-Ergebnisses (rundung.stellen), sonst 2
        einheit: null,
        formelsatz: "tex",
        zeige: {
          seiten: true,
          winkel: true,
          rechteWinkelbeschriftung: true,
          ecken: true,
          werte: true,
          berechneteWerte: true,
          bezeichnungen: true,
        },
        beschriftungen,
        einzelwerte,
        linienbeschriftung: {},
        labelanker: {},
        labelversatz: {},
        aktiveFlaeche: null,
        einzelnamen,
        legende: { aktiv: false, x: 16, y: 16, titel: "Gegeben" },
        zeichnungsversatz: { aktiv: false, seed: 0 },
        hilfslinien,
        spiegeln,
        winkelbeschriftung,
        eckenbeschriftung: {},
        seitenbeschriftung: "waagerecht",
        gleicheLaengen: false,
        eckendrehung: 0,
        ...Object.fromEntries(
          Object.entries(def.zusatzoptionen || {}).map(([n, z]) => [
            n,
            z.standard,
          ]),
        ),
        ...darstellung, // nur Figuren mit def.darstellungen (Körper); die erste Darstellung ist der Standard
        hervorhebung: "rolle",
        hervorhebungen: {},
        farben: {},
        stil: {
          labelDeckkraft: 0.8,
          schriftgroesse: 15,
          schriftgewicht: 400,
          linienbreite: 1.3,
          winkelradius: 30,
          seitenabstand: 6,
        },
        loesung: 0,
      };
    }

    function normiere(opt, def) {
      if (opt == null) opt = {};
      objektWert(opt, "optionen");
      const zusatz = def.zusatzoptionen || {};
      pruefeSchluessel(
        opt,
        [...OPTIONS_SCHLUESSEL, ...Object.keys(zusatz)],
        "",
      );
      const o = standardoptionen(def);
      o.winkelradiusVorgegeben = opt.stil?.winkelradius !== undefined;
      // Figurspezifische Zusatzoptionen (z. B. Lage, Schrägbild-Parameter): def.zusatzoptionen = { name: { standard, pruefe(wert, fehler) → Wert } }
      for (const name of Object.keys(zusatz)) {
        o[name] =
          opt[name] === undefined
            ? zusatz[name].standard
            : zusatz[name].pruefe(opt[name], fehler);
      }

      if (opt.ansicht !== undefined) {
        const a = objektWert(opt.ansicht, "ansicht");
        pruefeSchluessel(a, ["breite", "hoehe", "rand"], "ansicht");
        if (a.breite !== undefined)
          o.ansicht.breite = zahlWert(a.breite, "ansicht.breite", 100, 4000);
        if (a.hoehe !== undefined)
          o.ansicht.hoehe = zahlWert(a.hoehe, "ansicht.hoehe", 100, 4000);
        if (a.rand !== undefined)
          o.ansicht.rand = zahlWert(a.rand, "ansicht.rand", 0, 1000);
        if (
          o.ansicht.rand * 2 + 20 >
          Math.min(o.ansicht.breite, o.ansicht.hoehe)
        ) {
          throw fehler(
            "Die Option „ansicht.rand“ ist zu groß für die Ansicht.",
          );
        }
      }

      if (opt.stellen !== undefined && opt.stellen !== null)
        o.stellen = zahlWert(opt.stellen, "stellen", 0, 10, true);

      if (opt.einheit !== undefined) {
        const e = objektWert(opt.einheit, "einheit");
        pruefeSchluessel(e, ["laenge", "flaeche", "volumen"], "einheit");
        o.einheit = {};
        for (const k of Object.keys(e)) {
          if (
            typeof e[k] !== "string" ||
            !/^[^<>&"'\\{}$#^_%~]{0,12}$/.test(e[k])
          ) {
            throw fehler(
              `Die Option „einheit.${k}“ muss ein kurzer Text ohne Sonderzeichen sein.`,
            );
          }
          o.einheit[k] = e[k];
        }
      }

      if (opt.formelsatz !== undefined) {
        if (opt.formelsatz !== "tex" && opt.formelsatz !== "html") {
          throw fehler("Die Option formelsatz muss tex oder html sein.");
        }
        o.formelsatz = opt.formelsatz;
      }

      for (const name of ["zeige", "hilfslinien", "spiegeln"]) {
        if (opt[name] === undefined) continue;
        const q = objektWert(opt[name], name);
        pruefeSchluessel(q, Object.keys(o[name]), name);
        for (const k of Object.keys(q)) {
          o[name][k] =
            name === "hilfslinien" && q[k] === null
              ? null
              : boolWert(q[k], `${name}.${k}`);
        }
      }

      if (opt.beschriftungen !== undefined) {
        const b = objektWert(opt.beschriftungen, "beschriftungen");
        pruefeSchluessel(b, Object.keys(o.beschriftungen), "beschriftungen");
        for (const k of Object.keys(b))
          o.beschriftungen[k] = boolWert(b[k], `beschriftungen.${k}`);
      }

      if (opt.aktiveFlaeche != null) {
        if (
          typeof opt.aktiveFlaeche !== "string" ||
          !/^[a-zA-Z0-9]+$/.test(opt.aktiveFlaeche)
        )
          throw fehler("Ungültige aktiveFlaeche.");
        o.aktiveFlaeche = opt.aktiveFlaeche;
      }
      if (opt.labelversatz !== undefined) {
        for (const [id, wert] of Object.entries(
          objektWert(opt.labelversatz, "labelversatz"),
        )) {
          if (!/^.{1,100}#[0-9]+$/.test(id))
            throw fehler("Ungültige Label-ID.");
          const pfad = "labelversatz." + id;
          const v = objektWert(wert, pfad);
          pruefeSchluessel(v, ["x", "y"], pfad);
          o.labelversatz[id] = {
            x: zahlWert(v.x, pfad + ".x", -10000, 10000),
            y: zahlWert(v.y, pfad + ".y", -10000, 10000),
          };
        }
      }
      if (opt.labelanker !== undefined) {
        const anker = objektWert(opt.labelanker, "labelanker");
        pruefeSchluessel(anker, Object.keys(o.beschriftungen), "labelanker");
        for (const [key, wert] of Object.entries(anker)) {
          if (!["links", "mitte", "rechts"].includes(wert))
            throw fehler(
              `labelanker.${key} muss links, mitte oder rechts sein.`,
            );
          o.labelanker[key] = wert;
        }
      }

      if (opt.einzelwerte !== undefined) {
        const b = objektWert(opt.einzelwerte, "einzelwerte");
        pruefeSchluessel(b, Object.keys(o.einzelwerte), "einzelwerte");
        for (const k of Object.keys(b))
          o.einzelwerte[k] = boolWert(b[k], `einzelwerte.${k}`);
      }

      if (opt.einzelnamen !== undefined) {
        const b = objektWert(opt.einzelnamen, "einzelnamen");
        pruefeSchluessel(b, Object.keys(o.einzelnamen), "einzelnamen");
        for (const k of Object.keys(b))
          o.einzelnamen[k] = boolWert(b[k], `einzelnamen.${k}`);
      }

      if (opt.legende !== undefined) {
        const v =
          typeof opt.legende === "boolean"
            ? { aktiv: opt.legende }
            : objektWert(opt.legende, "legende");
        pruefeSchluessel(v, ["aktiv", "x", "y", "titel"], "legende");
        if (v.aktiv !== undefined)
          o.legende.aktiv = boolWert(v.aktiv, "legende.aktiv");
        if (v.x !== undefined)
          o.legende.x = zahlWert(v.x, "legende.x", 0, 10000, false);
        if (v.y !== undefined)
          o.legende.y = zahlWert(v.y, "legende.y", 0, 10000, false);
        if (v.titel !== undefined) {
          if (typeof v.titel !== "string" || v.titel.length > 60)
            throw fehler(
              "Die Option „legende.titel“ muss ein Text mit höchstens 60 Zeichen sein.",
            );
          o.legende.titel = v.titel;
        }
      }

      if (opt.zeichnungsversatz !== undefined) {
        const name = "zeichnungsversatz";
        let v;
        if (typeof opt[name] === "boolean") v = { aktiv: opt[name] };
        else {
          v = objektWert(opt[name], name);
          pruefeSchluessel(v, ["aktiv", "seed"], name);
        }
        if (v.aktiv !== undefined)
          o.zeichnungsversatz.aktiv = boolWert(v.aktiv, `${name}.aktiv`);
        if (v.seed !== undefined)
          o.zeichnungsversatz.seed = zahlWert(
            v.seed,
            `${name}.seed`,
            0,
            2147483647,
            true,
          );
      }

      if (opt.linienbeschriftung !== undefined) {
        const name = "linienbeschriftung";
        const linien = objektWert(opt[name], name);
        pruefeSchluessel(
          linien,
          (def.masse || []).filter((key) => !def.winkel?.includes(key)),
          name,
        );
        for (const [key, eintrag] of Object.entries(linien)) {
          const pfad = `${name}.${key}`;
          const q = objektWert(eintrag, pfad);
          pruefeSchluessel(q, ["position", "abstand"], pfad);
          o[name][key] = {
            position:
              q.position == null
                ? null
                : zahlWert(q.position, `${pfad}.position`, -1, 1),
            abstand:
              q.abstand == null
                ? null
                : zahlWert(q.abstand, `${pfad}.abstand`, -200, 200),
          };
        }
      }

      if (opt.eckenbeschriftung !== undefined) {
        const ecken = objektWert(opt.eckenbeschriftung, "eckenbeschriftung");
        pruefeSchluessel(ecken, def.ecken || [], "eckenbeschriftung");
        for (const [key, eintrag] of Object.entries(ecken)) {
          const pfad = `eckenbeschriftung.${key}`;
          const q = objektWert(eintrag, pfad);
          pruefeSchluessel(q, ["position", "abstand"], pfad);
          o.eckenbeschriftung[key] = {
            position:
              q.position == null
                ? 0
                : zahlWert(q.position, `${pfad}.position`, -1, 1),
            abstand:
              q.abstand == null
                ? 22
                : zahlWert(q.abstand, `${pfad}.abstand`, 0, 200),
          };
        }
      }

      if (opt.winkelbeschriftung !== undefined) {
        const w = objektWert(opt.winkelbeschriftung, "winkelbeschriftung");
        pruefeSchluessel(
          w,
          Array.isArray(def.winkel) ? def.winkel : [],
          "winkelbeschriftung",
        );
        for (const k of Object.keys(w)) {
          const pfad = `winkelbeschriftung.${k}`;
          const q = objektWert(w[k], pfad);
          pruefeSchluessel(q, ["position", "abstand"], pfad);
          if (q.position !== undefined)
            o.winkelbeschriftung[k].position = zahlWert(
              q.position,
              `${pfad}.position`,
              0,
              1,
            );
          if (q.abstand !== undefined && q.abstand !== null) {
            const abstand = q.abstand;
            if (abstand === "innen") {
              o.winkelbeschriftung[k].abstand = abstand;
            } else if (
              typeof abstand === "string" &&
              /^\d+(?:[.,]\d+)?%$/.test(abstand.trim())
            ) {
              const prozent = Number(
                abstand.trim().slice(0, -1).replace(",", "."),
              );
              if (!Number.isFinite(prozent))
                throw fehler(`Ungültiger Prozentwert für „${pfad}.abstand“.`);
              o.winkelbeschriftung[k].abstand = `${prozent}%`;
            } else {
              o.winkelbeschriftung[k].abstand = zahlWert(
                abstand,
                `${pfad}.abstand`,
                0,
                Number.MAX_VALUE,
              );
            }
          }
        }
      }

      if (opt.seitenbeschriftung !== undefined) {
        if (!["parallel", "waagerecht"].includes(opt.seitenbeschriftung)) {
          throw fehler(
            `Die Option „seitenbeschriftung“ muss 'parallel' oder 'waagerecht' sein.`,
          );
        }
        o.seitenbeschriftung = opt.seitenbeschriftung;
      }

      if (opt.gleicheLaengen !== undefined)
        o.gleicheLaengen = boolWert(opt.gleicheLaengen, "gleicheLaengen");

      if (opt.eckendrehung !== undefined) {
        const n = Array.isArray(def.ecken) ? def.ecken.length : 1;
        o.eckendrehung = zahlWert(
          opt.eckendrehung,
          "eckendrehung",
          0,
          n - 1,
          true,
        );
      }

      if (opt.darstellung !== undefined) {
        const erlaubt = Array.isArray(def.darstellungen)
          ? def.darstellungen
          : [];
        if (!erlaubt.length)
          throw fehler(
            `Die Option „darstellung“ gibt es bei dieser Figur (${def.name}) nicht.`,
          );
        if (!erlaubt.includes(opt.darstellung)) {
          throw fehler(
            `Die Option „darstellung“ muss ${erlaubt.map((x) => `'${x}'`).join(", ")} sein.`,
          );
        }
        o.darstellung = opt.darstellung;
      }

      if (opt.hervorhebung !== undefined) {
        if (!["rolle", "eigen", "keine"].includes(opt.hervorhebung)) {
          throw fehler(
            "Die Option „hervorhebung“ muss 'rolle', 'eigen' oder 'keine' sein.",
          );
        }
        o.hervorhebung = opt.hervorhebung;
      }

      if (opt.hervorhebungen !== undefined) {
        const h = objektWert(opt.hervorhebungen, "hervorhebungen");
        pruefeSchluessel(h, [...def.masse, "figur"], "hervorhebungen");
        for (const k of Object.keys(h))
          o.hervorhebungen[k] = normiereHervorhebung(
            h[k],
            `hervorhebungen.${k}`,
          );
      }

      if (opt.farben !== undefined) {
        const f = objektWert(opt.farben, "farben");
        pruefeSchluessel(f, FARB_SCHLUESSEL, "farben");
        for (const k of Object.keys(f))
          o.farben[k] = farbWert(f[k], `farben.${k}`);
      }

      if (opt.stil !== undefined) {
        const s = objektWert(opt.stil, "stil");
        pruefeSchluessel(s, Object.keys(o.stil), "stil");
        if (s.labelDeckkraft !== undefined)
          o.stil.labelDeckkraft = zahlWert(
            s.labelDeckkraft,
            "stil.labelDeckkraft",
            0,
            1,
          );
        if (s.schriftgroesse !== undefined)
          o.stil.schriftgroesse = zahlWert(
            s.schriftgroesse,
            "stil.schriftgroesse",
            6,
            60,
          );
        if (s.schriftgewicht !== undefined)
          o.stil.schriftgewicht = zahlWert(
            s.schriftgewicht,
            "stil.schriftgewicht",
            100,
            900,
            true,
          );
        if (s.linienbreite !== undefined)
          o.stil.linienbreite = zahlWert(
            s.linienbreite,
            "stil.linienbreite",
            0.2,
            10,
          );
        if (s.winkelradius !== undefined)
          o.stil.winkelradius = zahlWert(
            s.winkelradius,
            "stil.winkelradius",
            5,
            200,
          );
        if (s.seitenabstand !== undefined)
          o.stil.seitenabstand = zahlWert(
            s.seitenabstand,
            "stil.seitenabstand",
            0,
            100,
          );
      }

      if (opt.loesung !== undefined)
        o.loesung = zahlWert(opt.loesung, "loesung", 0, 99, true);
      return o;
    }

    // -------------------------------------------------------------------------
    // Solver-Ergebnis lesen (der Renderer rechnet nichts nach)
    // -------------------------------------------------------------------------
    // Einheitliches Ergebnisformat: { figur: '<figur>', typ: '<typ>', masse, gegeben, einheit }.
    // Hat die Figur nur einen Typ, darf `typ` fehlen. Liefert die Typkennung oder null.
    function erkenneTyp(def, e) {
      const typen = Object.keys(def.typen);
      if (e.figur === def.figur) {
        if (e.typ === undefined) return typen.length === 1 ? typen[0] : null;
        return Object.prototype.hasOwnProperty.call(def.typen, e.typ)
          ? e.typ
          : null;
      }
      return null;
    }

    function keinErgebnisText(def, e) {
      if (e.figur === def.figur) {
        return e.typ === undefined
          ? `Das Ergebnis hat kein Feld „typ“ (erlaubt: ${Object.keys(def.typen).join(", ")}).`
          : `Unbekannter Typ „${e.typ}“ für figur „${def.figur}“ (erlaubt: ${Object.keys(def.typen).join(", ")}).`;
      }
      return `Das ist kein ${def.name}-Ergebnis (erwartet wird figur „${def.figur}“${e.figur === undefined ? ", das Feld „figur“ fehlt" : `, gefunden: „${e.figur}“`}).`;
    }

    function leseErgebnis(ergebnis, def, o) {
      if (!istObjekt(ergebnis))
        throw fehler("Das Solver-Ergebnis fehlt oder ist kein Objekt.");
      const typ = erkenneTyp(def, ergebnis);
      if (!typ) throw fehler(keinErgebnisText(def, ergebnis));

      let e = ergebnis;
      if (Array.isArray(ergebnis.loesungen) && ergebnis.loesungen.length) {
        const n = ergebnis.loesungen.length;
        if (o.loesung >= n) {
          throw fehler(
            `Das Ergebnis hat nur ${n === 1 ? "eine Lösung" : `${n} Lösungen`} (Option „loesung“: ${n === 1 ? "0" : `0 bis ${n - 1}`}).`,
          );
        }
        e = ergebnis.loesungen[o.loesung];
        if (!istObjekt(e))
          throw fehler("Die gewählte Lösung im Ergebnis ist kein Objekt.");
        const typLoesung = erkenneTyp(def, e);
        if (typLoesung !== typ)
          throw fehler("Die Lösung im Ergebnis hat nicht dieselbe Typkennung.");
      } else if (o.loesung !== 0) {
        throw fehler(
          "Das Ergebnis enthält nur eine Lösung („loesung“ muss 0 sein).",
        );
      }

      let m = e.masse;
      if (!istObjekt(m)) throw fehler("Im Ergebnis fehlt das Feld „masse“.");
      if (Array.isArray(e.groessen)) {
        m = {
          ...m,
          ...Object.fromEntries(e.groessen.map((g) => [g.schluessel, g.wert])),
        };
      }
      const grundflaechenart = e.grundflaechenart ?? ergebnis.grundflaechenart;
      const exakt = {
        typ,
        grundflaechenart,
        m: istObjekt(e.zeichnungsmasse) ? e.zeichnungsmasse : m,
      };
      const zeichenmasse = def.zeichenmasse
        ? def.zeichenmasse(exakt, o)
        : exakt.m;
      if (e.darstellbar === false) {
        if (zeichenmasse === exakt.m) {
          const fehlt = e.darstellbarFehlt?.join(", ");
          throw fehler(
            fehlt
              ? "Die Figur lässt sich nicht zeichnen. Es fehlen: " + fehlt + "."
              : "Die Figur lässt sich nicht zeichnen.",
          );
        }
        // Eine Vorlage für eine unterbestimmte Figur zeigt keine Zahlen.
        o.zeige.werte = false;
        o.legende.aktiv = false;
        if (o.hervorhebung === "rolle") o.hervorhebung = "eigen";
      }
      const pflichtmasse =
        typeof def.pflichtmasse === "function"
          ? def.pflichtmasse(typ)
          : def.pflichtmasse || [];
      if (!Array.isArray(pflichtmasse) && !istObjekt(pflichtmasse)) {
        throw fehler(
          "Die Pflichtmaße der Figurdefinition müssen ein Array oder Objekt sein.",
        );
      }
      if (istObjekt(pflichtmasse)) {
        if (
          !Array.isArray(pflichtmasse.alle) ||
          !Array.isArray(pflichtmasse.alternativen)
        ) {
          throw fehler(
            "Objekt „pflichtmasse“ benötigt „alle“ und „alternativen“ als Arrays.",
          );
        }
        for (const k of pflichtmasse.alle) {
          if (
            typeof zeichenmasse[k] !== "number" ||
            !isFinite(zeichenmasse[k]) ||
            zeichenmasse[k] <= 0
          ) {
            throw fehler(
              `Im Ergebnis fehlt das Maß „${k}“ oder es ist ungültig.`,
            );
          }
        }
        const erfuellt = pflichtmasse.alternativen.some((gruppe) =>
          gruppe.every(
            (k) =>
              typeof zeichenmasse[k] === "number" &&
              isFinite(zeichenmasse[k]) &&
              zeichenmasse[k] > 0,
          ),
        );
        if (!erfuellt) {
          throw fehler(
            `Im Ergebnis fehlt eine gültige Maßevariante (erlaubt: ${pflichtmasse.alternativen.map((g) => g.join(", ")).join(" oder ")}).`,
          );
        }
      }
      if (Array.isArray(pflichtmasse))
        for (const k of pflichtmasse) {
          if (
            typeof zeichenmasse[k] !== "number" ||
            !isFinite(zeichenmasse[k]) ||
            zeichenmasse[k] <= 0
          ) {
            throw fehler(
              `Im Ergebnis fehlt das Maß „${k}“ oder es ist ungültig.`,
            );
          }
        }

      // Felder der Lösung haben Vorrang, sonst gelten die des Gesamtergebnisses
      const gegebenRoh = istObjekt(e.gegeben)
        ? e.gegeben
        : istObjekt(ergebnis.gegeben)
          ? ergebnis.gegeben
          : {};
      const einheitRoh = istObjekt(e.einheit)
        ? e.einheit
        : istObjekt(ergebnis.einheit)
          ? ergebnis.einheit
          : {};
      const laenge =
        o.einheit && o.einheit.laenge !== undefined
          ? o.einheit.laenge
          : typeof einheitRoh.laenge === "string"
            ? einheitRoh.laenge
            : "";

      // Stellenzahl des Solvers (rundung.stellen), damit Skizze und Rechenweg gleich genau anzeigen
      const rundungRoh = istObjekt(e.rundung)
        ? e.rundung
        : istObjekt(ergebnis.rundung)
          ? ergebnis.rundung
          : {};
      const stellen =
        Number.isInteger(rundungRoh.stellen) &&
        rundungRoh.stellen >= 0 &&
        rundungRoh.stellen <= 10
          ? rundungRoh.stellen
          : 2;

      return {
        typ,
        grundflaechenart,
        bezeichnung: def.typen[typ],
        m,
        zeichenmasse,
        gegeben: new Set([
          ...Object.keys(gegebenRoh),
          ...(e.groessen || [])
            .filter((g) => g.gegeben)
            .map((g) => g.schluessel),
        ]),
        laenge,
        stellen,
      };
    }

    // -------------------------------------------------------------------------
    // Geometrie
    // -------------------------------------------------------------------------

    // Mathematische Punkte (y nach oben) → Bildschirmpunkte, zentriert und eingepasst in Ansicht minus Rand
    function abbildung(P, ansicht) {
      const { breite: W, hoehe: H, rand: M } = ansicht;
      const xs = P.map((q) => q[0]);
      const ys = P.map((q) => q[1]);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const w = Math.max(1e-6, Math.max(...xs) - minX);
      const h = Math.max(1e-6, Math.max(...ys) - minY);
      const s = Math.min((W - 2 * M) / w, (H - 2 * M) / h);
      const ox = (W - w * s) / 2;
      const oy = (H - h * s) / 2;
      return P.map((q) => [
        ox + (q[0] - minX) * s,
        H - (oy + (q[1] - minY) * s),
      ]);
    }

    // Startwinkel a1 und Öffnungswinkel it (Bogenmaß, mathematisch) des Innenwinkels an Ecke i
    function messeBogen(P, i) {
      const n = P.length;
      const V = P[i];
      const N = P[(i + 1) % n];
      const Pr = P[(i + n - 1) % n];
      const a1 = Math.atan2(N[1] - V[1], N[0] - V[0]);
      const a2 = Math.atan2(Pr[1] - V[1], Pr[0] - V[0]);
      let it = (a2 - a1) % (2 * Math.PI);
      if (it < 0) it += 2 * Math.PI;
      return { a1, it };
    }

    // Zufallszahlen mit Startwert (mulberry32): gleiches Seed ergibt dieselbe Zeichnung
    function zufallsgenerator(seed) {
      let z = seed >>> 0 || 1;
      return () => {
        z = (z + 0x6d2b79f5) >>> 0;
        let t = Math.imul(z ^ (z >>> 15), z | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Beschriftung kreisförmig verschieben (Position j erhält Eintrag (j + r) mod n)
    const drehe = (arr, r) => arr.map((_, j) => arr[(j + r) % arr.length]);

    // Neue Ecke 0 ist die frühere Ecke r; die Figur wird so gedreht, dass die Kante 0→1 waagerecht unten liegt.
    function ordneEcken(P, r) {
      if (!r) return P;
      const Q = drehe(P, r);
      const w = -Math.atan2(Q[1][1] - Q[0][1], Q[1][0] - Q[0][0]);
      const c = Math.cos(w);
      const s = Math.sin(w);
      return Q.map((q) => [
        (q[0] - Q[0][0]) * c - (q[1] - Q[0][1]) * s,
        (q[0] - Q[0][0]) * s + (q[1] - Q[0][1]) * c,
      ]);
    }

    function abweichung(zufall) {
      return (zufall() < 0.5 ? -1 : 1) * (3 + 4 * zufall());
    }

    function zeichnungsfaktor(versatz) {
      return versatz?.aktiv
        ? 1 + abweichung(zufallsgenerator(versatz.seed)) / 100
        : 1;
    }

    function schnittwinkel(winkel, versatz) {
      if (!versatz?.aktiv || Math.abs(winkel - 90) < 1e-6) return winkel;
      const delta = abweichung(zufallsgenerator(versatz.seed));
      const neu = winkel + delta;
      return neu > 0 && neu < 180 ? neu : winkel - delta;
    }

    // Die Summe der Winkel bleibt konstant. Bei drei freien Winkeln
    // gleichen zwei kleinere Abweichungen die dritte genau aus.
    function winkelversatz(winkel, art, zufall) {
      const frei = winkel
        .map((_, i) => i)
        .filter((i) => Math.abs(winkel[i] - 90) > 1e-6);
      const delta = winkel.map(() => 0);
      const d = abweichung(zufall);
      if (art === "drachen") {
        if (frei.length === 4) return [d, -d, d, -d];
        if (frei.length === 3) {
          const klein = Math.sign(d) * (3 + zufall() / 2);
          return [
            frei.includes(0) ? -2 * klein : 0,
            klein,
            frei.includes(2) ? -2 * klein : 0,
            klein,
          ];
        }
      }
      if (art === "trapez") return frei.length === 4 ? [d, d, -d, -d] : delta;
      if (art === "paralleltrapez") {
        const e = abweichung(zufall);
        return [
          frei.includes(0) ? d : 0,
          frei.includes(1) ? e : 0,
          frei.includes(2) ? -e : 0,
          frei.includes(3) ? -d : 0,
        ];
      }
      if (frei.length === 3) {
        const gross = frei.splice(Math.floor(zufall() * 3), 1)[0];
        for (const i of frei) delta[i] = Math.sign(d) * (3 + zufall() / 2);
        delta[gross] = -delta[frei[0]] - delta[frei[1]];
        return delta;
      }
      if (frei.length === 4) {
        const partner = 1 + Math.floor(zufall() * 3);
        [frei[1], frei[partner]] = [frei[partner], frei[1]];
      }
      for (let i = 0; i + 1 < frei.length; i += 2) {
        delta[frei[i]] = abweichung(zufall);
        delta[frei[i + 1]] = -delta[frei[i]];
      }
      return delta;
    }

    function zeichnungsversatzPunkte(P, versatz, art = "frei") {
      if (!versatz?.aktiv || art === "ohne" || art === "groesse") return P;
      const zufall = zufallsgenerator(versatz.seed);
      const winkel = P.map((_, i) => messeBogen(P, i).it / RAD);
      const laenge = ([x, y]) =>
        Math.hypot(x, y) * (1 + abweichung(zufall) / 100);
      const polar = (r, grad) => [
        r * Math.cos(grad * RAD),
        r * Math.sin(grad * RAD),
      ];
      const parallel = art === "parallelogramm" || art === "raute";
      const gleich = (a, b) => Math.abs(a - b) < 1e-6;
      for (let versuch = 0; versuch < 48; versuch++) {
        const delta = winkelversatz(winkel, art, zufall);
        if (parallel) {
          const d = gleich(winkel[0], 90) ? 0 : abweichung(zufall);
          delta.splice(0, 4, d, -d, d, -d);
        }
        if (P.length === 3 && art === "frei") {
          const spitze = winkel.findIndex((_, i) =>
            gleich(winkel[(i + 1) % 3], winkel[(i + 2) % 3]),
          );
          if (spitze >= 0) {
            if (gleich(winkel[spitze], 90) || gleich(winkel[spitze], 60))
              return P;
            const d = (zufall() < 0.5 ? -1 : 1) * (3 + zufall() / 2);
            delta.fill(d);
            delta[spitze] = -2 * d;
          }
        }
        const neu = winkel.map((w, i) => w + delta[i]);
        if (
          neu.some(
            (w, i) =>
              Math.abs(delta[i]) > 7 ||
              w <= 0 ||
              w >= 360 ||
              (w - 180) * (winkel[i] - 180) <= 0,
          )
        )
          continue;
        const [alpha, beta, gamma] = neu;
        const a = laenge(P[1]);
        const A = [0, 0],
          B = [a, 0];
        if (P.length === 3) {
          // WSW auf der bereits eindeutig gelösten Figur, auch bei SSW-Eingaben.
          const b = (a * Math.sin(beta * RAD)) / Math.sin(gamma * RAD);
          return [A, B, polar(b, alpha)];
        }
        if (art === "drachen") {
          const e = (a * Math.sin(beta * RAD)) / Math.sin((gamma * RAD) / 2);
          return [A, B, polar(e, alpha / 2), polar(a, alpha)];
        }
        const d = art === "raute" ? a : laenge(P[3]);
        const D = polar(d, alpha);
        if (parallel) return [A, B, [a + D[0], D[1]], D];
        // Schnitt der Strahlen von B und D bestimmt die letzte Ecke.
        const u = polar(1, 180 - beta);
        const v = polar(1, alpha + neu[3] - 180);
        const det = u[0] * v[1] - u[1] * v[0];
        if (Math.abs(det) < 1e-10) continue;
        const b = ((D[0] - a) * v[1] - D[1] * v[0]) / det;
        const c = ((D[0] - a) * u[1] - D[1] * u[0]) / det;
        if (b > 0 && c > 0) return [A, B, [a + b * u[0], b * u[1]], D];
      }
      return P;
    }

    // Fußpunkt des Lotes von V auf die Gerade durch P und Q; null, wenn entartet oder Fuß nahe an P/Q
    function fusspunkt(V, P, Q) {
      const dx = Q[0] - P[0];
      const dy = Q[1] - P[1];
      const nenner = dx * dx + dy * dy;
      if (nenner < 1e-9) return null;
      const t = ((V[0] - P[0]) * dx + (V[1] - P[1]) * dy) / nenner;
      const F = [P[0] + t * dx, P[1] + t * dy];
      const dP = Math.hypot(F[0] - P[0], F[1] - P[1]);
      const dQ = Math.hypot(F[0] - Q[0], F[1] - Q[1]);
      if (Math.min(dP, dQ) < 1.5) return null;
      return { F, t, dP, dQ };
    }

    const schaetzeTextbreite = (zeichen, FS) => zeichen * 0.53 * FS + 6;

    // Schneidet eine Strecke die Achsen-parallele Rechteckfläche? Liang-Barsky
    // stellt dies ohne Punkte-Abtasten robust fest.
    function streckeSchneidetAabb(a, b, xmin, ymin, xmax, ymax) {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      let t0 = 0;
      let t1 = 1;
      const pruefe = (p, q) => {
        if (Math.abs(p) < 1e-9) return q >= 0;
        const r = q / p;
        if (p < 0) {
          if (r > t1) return false;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return false;
          if (r < t1) t1 = r;
        }
        return true;
      };
      return (
        pruefe(-dx, a[0] - xmin) &&
        pruefe(dx, xmax - a[0]) &&
        pruefe(-dy, a[1] - ymin) &&
        pruefe(dy, ymax - a[1])
      );
    }

    // Rechtwinkelzeichen am Punkt F zwischen den Richtungen zu V und W (Bogen mit Punkt)
    function rechtwinkel(
      F,
      V,
      W,
      r,
      dr,
      SW,
      linienfarbe,
      punktfarbe = linienfarbe,
    ) {
      const tu = Math.atan2(V[1] - F[1], V[0] - F[0]);
      const tf = Math.atan2(W[1] - F[1], W[0] - F[0]);
      let dl = tf - tu;
      while (dl > Math.PI) dl -= 2 * Math.PI;
      while (dl <= -Math.PI) dl += 2 * Math.PI;
      let d = "";
      for (let j = 0; j <= 12; j++) {
        const a = tu + (dl * j) / 12;
        d += `${j ? "L" : "M"}${koord(F[0] + r * Math.cos(a))},${koord(F[1] + r * Math.sin(a))}`;
      }
      const farbe = linienfarbe ? `;stroke:${linienfarbe}` : "";
      const fuell = punktfarbe ? ` style="fill:${punktfarbe}"` : "";
      return (
        `<path class="mtg-r-bogen" d="${d}" style="stroke-width:${zahl2(SW * 0.6)}${farbe}"/>` +
        `<circle class="mtg-r-punkt" cx="${koord(F[0] + dr * Math.cos(tu + dl / 2))}" cy="${koord(F[1] + dr * Math.sin(tu + dl / 2))}" r="2.2"${fuell}/>`
      );
    }

    // -------------------------------------------------------------------------
    // Beschriftungen
    // -------------------------------------------------------------------------
    function klartextVon(sym, wert) {
      if (!sym) return wert ? wert.klar : "";
      return sym.klar + (sym.index || "") + (wert ? ` = ${wert.klar}` : "");
    }

    let messKontext;
    function messeWinkeltext(sym, wert, groesse, gewicht) {
      const text = klartextVon(sym, wert);
      if (
        typeof document !== "undefined" &&
        typeof getComputedStyle === "function"
      ) {
        messKontext ??= document.createElement("canvas").getContext?.("2d");
      }
      if (messKontext) {
        const familie =
          getComputedStyle(document.documentElement)
            .getPropertyValue("--font-ui")
            .trim() || '"Reddit Sans", system-ui, sans-serif';
        let laufweite = 0,
          links = Infinity,
          rechts = -Infinity;
        let oben = Infinity,
          unten = -Infinity;
        function messen(inhalt, faktor = 1, versatz = 0) {
          messKontext.font = `${gewicht} ${groesse * faktor}px ${familie}`;
          const m = messKontext.measureText(inhalt);
          links = Math.min(links, laufweite - m.actualBoundingBoxLeft);
          rechts = Math.max(rechts, laufweite + m.actualBoundingBoxRight);
          oben = Math.min(oben, versatz - m.actualBoundingBoxAscent);
          unten = Math.max(unten, versatz + m.actualBoundingBoxDescent);
          laufweite += m.width;
        }
        if (sym?.index) {
          messen(sym.klar);
          messen(sym.index, 0.75, groesse * 0.2);
          if (wert) messen(" = " + wert.klar);
        } else messen(text);
        if (rechts > links && unten > oben) {
          return {
            breite: rechts - links,
            hoehe: unten - oben,
            dx: (laufweite - links - rechts) / 2,
            dy: -(oben + unten) / 2,
          };
        }
      }
      // Reine SVG-Erzeugung ohne Browser und Schriftmetriken.
      return { breite: text.length * groesse * 0.53, hoehe: groesse * 0.75 };
    }

    function innenposition(
      radius,
      ux,
      uy,
      winkel,
      position,
      text,
      randabstand,
    ) {
      const b = text.breite / 2,
        h = text.hoehe / 2;
      // Abstand des sichtbaren Textrechtecks zu jedem Schenkel.
      function schenkelluecke(drehung) {
        const sin = Math.sin(drehung),
          cos = Math.cos(drehung);
        const x = ux * cos + uy * sin,
          y = uy * cos - ux * sin;
        // Bei überstumpfen Winkeln kann der nächste Punkt der Scheitel sein.
        if (cos < 0 && Math.abs(drehung) <= 1.5 * Math.PI) {
          return (r) =>
            Math.hypot(
              Math.max(0, r * Math.abs(ux) - b),
              Math.max(0, r * Math.abs(uy) - h),
            );
        }
        const rand = Math.abs(y) * b + Math.abs(x) * h;
        return (r) => r * Math.abs(sin) - rand;
      }
      const erster = schenkelluecke(-winkel * position);
      const zweiter = schenkelluecke(winkel * (1 - position));
      const aussenkante = (r) =>
        Math.hypot(r * Math.abs(ux) + b, r * Math.abs(uy) + h);
      const schenkellage = (r) => Math.min(erster(r), zweiter(r));
      if (randabstand !== null) {
        // Kleinster Abstand zum Scheitel, der beide Schenkel freihält.
        let links = 0,
          rechts = radius;
        while (rechts - links > 0.01) {
          const r = (links + rechts) / 2;
          if (schenkellage(r) < randabstand) links = r;
          else rechts = r;
        }
        radius = Math.min(radius, Math.ceil(aussenkante(rechts) + randabstand));
      }
      let unten = 0,
        oben = radius;
      while (oben - unten > 0.01) {
        const r = (unten + oben) / 2;
        if (schenkellage(r) < radius - aussenkante(r)) unten = r;
        else oben = r;
      }
      return { radius, abstand: (unten + oben) / 2 };
    }

    function farbStil(spec) {
      return spec.farbe ? `color:${spec.farbe};` : "";
    }

    function inlineTex(tex, klartext) {
      return `<g class="mtg-r-inline-tex"><g class="mtg-r-label-fallback">${klartext}</g><g class="mtg-r-label-tex">${tex}</g></g>`;
    }

    // L = { x, y, drehung, sym, wert: { klar, tex } | null, spec, FS, FW, SW }
    // modus 'klartext': SVG <text> (ohne DOM und ohne MathJax lauffähig); modus 'tex': foreignObject mit \( … \)
    function beschriftung(modus, L) {
      const { FS, spec } = L;
      const klar = klartextVon(L.sym, L.wert);
      const bw = L.innen?.breite ?? schaetzeTextbreite(klar.length, FS);
      const bh = L.innen?.hoehe ?? FS * 1.2;
      const faktor = L.anker === "links" ? 0 : L.anker === "rechts" ? 1 : 0.5;
      const x = koord(L.x + (L.innen?.dx ?? 3 * (1 - 2 * faktor)));
      const y = koord(L.y + (L.innen?.dy ?? 0));
      const links = koord(L.x - bw * faktor);
      const oben = koord(L.y - bh / 2);
      let textanker = "";
      if (L.innen) {
        textanker =
          L.innen.dy == null
            ? "dominant-baseline:central;"
            : "dominant-baseline:alphabetic;";
      } else if (faktor === 0) textanker = "text-anchor:start;";
      else if (faktor === 1) textanker = "text-anchor:end;";
      const drehen = (inhalt) =>
        L.drehung
          ? `<g transform="rotate(${koord(L.drehung)} ${koord(L.x)} ${koord(L.y)})">${inhalt}</g>`
          : inhalt;
      const klassen = [spec.klasse];
      if (spec.betont) klassen.push("mtg-r-betont");
      if (spec.marke === "unterstrich") klassen.push("mtg-r-unterstrich");

      let ring = "";
      if (spec.marke === "ring") {
        ring =
          `<circle class="mtg-r-ring ${spec.klasse}" cx="${koord(L.x + bw * (0.5 - faktor))}" cy="${y}" r="${koord(FS * 1.15)}" ` +
          `style="${farbStil(spec)}stroke-width:${zahl2(Math.max(1.5, L.SW * 1.2))}"/>`;
      }

      if (modus === "tex") {
        const bw = Math.ceil(klar.length * 0.52 * FS + 24);
        const bh = Math.ceil(FS * 2.4);
        const ausrichtung =
          faktor === 0
            ? "justify-content:flex-start;"
            : faktor === 1
              ? "justify-content:flex-end;"
              : "";
        const innen = ["mtg-r-tex-inner", ...klassen.slice(1)];
        if (spec.marke === "plakette") innen.push("mtg-r-plakette-html");
        const tex = `\\(${L.sym ? L.sym.tex + (L.wert ? ` = ${L.wert.tex}` : "") : L.wert.tex}\\)`;
        const inhalt =
          `${ring}<foreignObject class="mtg-r-fo" x="${koord(L.x - bw * faktor)}" y="${koord(L.y - bh / 2)}" width="${bw}" height="${bh}">` +
          `<div xmlns="http://www.w3.org/1999/xhtml" class="mtg-r-tex ${spec.klasse}" style="${farbStil(spec)}font-size:${FS}px;font-weight:${L.FW};${ausrichtung}">` +
          `<div class="${innen.join(" ")}">${tex}</div></div></foreignObject>`;
        return drehen(inhalt);
      }

      const hintergrund = `<rect class="mtg-r-label-bg" x="${links}" y="${oben}" width="${koord(bw)}" height="${koord(bh)}" rx="2" fill="white" fill-opacity="${L.deckkraft}"/>`;
      let plakette = "";
      if (spec.marke === "plakette") {
        const pw = schaetzeTextbreite(klar.length, FS) + 8;
        const ph = FS * 1.6;
        plakette =
          `<rect class="mtg-r-plakette-svg ${spec.klasse}" x="${koord(L.x - pw * faktor)}" y="${koord(L.y - ph / 2)}" ` +
          `width="${koord(pw)}" height="${koord(ph)}" rx="6" fill-opacity="${L.deckkraft}" style="${farbStil(spec)}"/>`;
      }
      if (!L.sym) {
        const t = `<text class="mtg-r-text ${klassen.join(" ")}" x="${x}" y="${y}" style="${textanker}${farbStil(spec)}font-size:${FS}px;font-weight:${L.FW}">${escapeXml(L.wert.klar)}</text>`;
        const roh = hintergrund + ring + plakette + t;
        return drehen(roh);
      }
      const tiefstellung = L.innen ? `-${FS * 0.2}px` : "sub";
      const index = L.sym.index
        ? `<tspan baseline-shift="${tiefstellung}" style="font-size:75%">${escapeXml(L.sym.index)}</tspan>`
        : "";
      const wert = L.wert ? `<tspan> = ${escapeXml(L.wert.klar)}</tspan>` : "";
      const text =
        `<text class="mtg-r-text ${klassen.join(" ")}" x="${x}" y="${y}" ` +
        `style="${textanker}${farbStil(spec)}font-size:${FS}px;font-weight:${L.FW}">${escapeXml(L.sym.klar)}${index}${wert}</text>`;
      const inhalt = hintergrund + ring + plakette + text;
      return drehen(inhalt);
    }

    // -------------------------------------------------------------------------
    // CSS: nur mtg-r-… und --mtg-…; Seitenvariablen (--txt, --fill, --surf) werden nur gelesen
    // -------------------------------------------------------------------------
    const DUNKEL =
      "--mtg-text:#e8eaf0;--mtg-linie:#e8eaf0;--mtg-hilfslinie:#e8eaf0;--mtg-flaeche:#22304a;" +
      "--mtg-gegeben:#5fd38a;--mtg-grund:#1c2029";

    const CSS = [
      ":where(:root){--mtg-text:#1d2433;--mtg-linie:#1d2433;--mtg-hilfslinie:#1d2433;--mtg-flaeche:#e8f0fc;--mtg-gegeben:#1a7f37;--mtg-grund:#fff}",
      `@media (prefers-color-scheme:dark){:where(:root:not([data-theme="light"])){${DUNKEL}}}`,
      `:where(:root[data-theme="dark"]){${DUNKEL}}`,
      ".mtg-r-svg{--mtg-r-text:var(--txt,var(--mtg-text));--mtg-r-linie:var(--txt,var(--mtg-linie));--mtg-r-hilfslinie:var(--txt,var(--mtg-hilfslinie));" +
        "--mtg-r-flaeche:var(--fill,var(--mtg-flaeche));--mtg-r-berechnet:var(--mtg-r-text);--mtg-r-gegeben:var(--mtg-gegeben);" +
        "--mtg-r-grund:var(--surf,var(--mtg-grund));display:block;width:100%;height:auto;color:var(--mtg-r-text);" +
        'font-family:var(--font-ui,"Reddit Sans",system-ui,sans-serif)}',
      ".mtg-r-svg mjx-container{margin:0!important;display:inline-block!important}",
      ".mtg-r-flaeche{fill:var(--mtg-r-flaeche);stroke:var(--mtg-r-linie);stroke-linejoin:round}",
      ".mtg-r-bogen{fill:none;stroke:var(--mtg-r-linie)}",
      ".mtg-r-hilfslinie{fill:none;stroke:var(--mtg-r-hilfslinie);stroke-dasharray:5 3}",
      ".mtg-r-punkt{fill:var(--mtg-r-linie)}",
      ".mtg-r-gegeben{color:var(--mtg-r-gegeben)}",
      ".mtg-r-berechnet{color:var(--mtg-r-berechnet)}",
      ".mtg-r-neutral{color:var(--mtg-r-text)}",
      ".mtg-r-text{fill:currentColor;stroke:none;font-weight:400;text-anchor:middle;dominant-baseline:middle}",
      ".mtg-r-leg{fill:currentColor;stroke:none;font-weight:400;text-anchor:start;dominant-baseline:auto}",
      ".mtg-r-ring{fill:none;stroke:currentColor;stroke-dasharray:4 2}",
      ".mtg-r-plakette-svg{fill:color-mix(in srgb,currentColor 14%,var(--mtg-r-grund));stroke:currentColor;stroke-width:1.5}",
      ".mtg-r-betont{font-weight:700}",
      ".mtg-r-unterstrich{text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:2px}",
      ".mtg-r-fo{overflow:visible}",
      ".mtg-r-tex{display:flex;align-items:center;justify-content:center;width:100%;height:100%;box-sizing:border-box;" +
        "line-height:1;white-space:nowrap;pointer-events:none;visibility:hidden}",
      ".mtg-r-svg[data-mtg-fertig] .mtg-r-tex{visibility:visible}",
      ".mtg-r-inline-tex > .mtg-r-label-tex{visibility:hidden}",
      ".mtg-r-inline-tex:has(mjx-container) > .mtg-r-label-fallback{display:none}",
      ".mtg-r-inline-tex:has(mjx-container) > .mtg-r-label-tex,.mtg-r-inline-tex:has(mjx-container) .mtg-r-tex{visibility:visible}",
      ".mtg-r-tex-inner{display:inline-flex;align-items:center;justify-content:center;padding:1px 5px;border-radius:6px}",
      ".mtg-r-labels .mtg-r-label-bg{fill:var(--mtg-r-grund)}",
      ".mtg-r-labels :is(.mtg-r-label-bg,.mtg-r-plakette-svg){fill-opacity:var(--mtg-label-alpha,.8)}",
      ".mtg-r-labels .mtg-r-tex-inner{padding:1px;border-radius:3px;background:color-mix(in srgb,var(--mtg-r-grund) calc(100% * var(--mtg-label-alpha,.8)),transparent)}",
      ".mtg-r-labels .mtg-r-neutral{color:var(--mtg-r-label-text,var(--mtg-r-text))}",
      ".mtg-r-labels .mtg-r-gegeben{color:var(--mtg-r-label-gegeben,var(--mtg-r-gegeben))}",
      ".mtg-r-labels .mtg-r-berechnet{color:var(--mtg-r-label-berechnet,var(--mtg-r-berechnet))}",
      ".mtg-r-plakette-html,.mtg-r-labels .mtg-r-plakette-html{background:color-mix(in srgb,color-mix(in srgb,currentColor 14%,#fff) calc(100% * var(--mtg-label-alpha,.8)),transparent);border:1.5px solid currentColor;box-shadow:0 1px 4px rgba(0,0,0,.12)}",
    ].join("\n");

    function stilEinfuegen(doc) {
      if (!doc || doc.getElementById(STYLE_ID)) return;
      const s = doc.createElement("style");
      s.id = STYLE_ID;
      s.textContent = CSS;
      (doc.head || doc.documentElement).appendChild(s);
    }

    // -------------------------------------------------------------------------
    // Kontext: alles, was die Zeichenroutine einer Figur braucht
    // -------------------------------------------------------------------------
    function baueKontext(def, d, o, modus) {
      if (o.eckendrehung) {
        const r = o.eckendrehung;
        const n = def.ecken.length;
        const index = (i) => (i - r + n) % n;
        const originalHilfslinien = def.hilfslinien;
        def = {
          ...def,
          ecken: drehe(def.ecken, r),
          seiten: drehe(def.seiten, r),
          winkel: drehe(def.winkel, r),
          hilfslinien: (typ) =>
            originalHilfslinien(typ).map((h) => ({
              ...h,
              ...(h.ecke !== undefined ? { ecke: index(h.ecke) } : {}),
              ...(h.von !== undefined ? { von: index(h.von) } : {}),
              ...(h.bis !== undefined ? { bis: index(h.bis) } : {}),
            })),
        };
      }
      const k = {
        def,
        o,
        modus,
        typ: d.typ,
        m: d.zeichenmasse,
        beschriftungsmasse: d.m,
        beschriftungsgegeben: d.gegeben,
        stellen: o.stellen !== null ? o.stellen : d.stellen,
        FS: o.stil.schriftgroesse,
        FW: o.stil.schriftgewicht,
        SW: o.stil.linienbreite,
        SG: o.stil.seitenabstand,
        AR: o.stil.winkelradius,
      };
      const einheitKlar = d.laenge ? ` ${d.laenge}` : "";
      const innenTexte = new Map();
      k.winkelradius = (key, standard, richtung, winkel, maximum = 200) => {
        const { abstand, position } = o.winkelbeschriftung[key];
        const fest =
          o.winkelradien?.[key] ?? (o.winkelradiusVorgegeben ? k.AR : null);
        if (abstand !== "innen") return o.winkelradien?.[key] ?? standard;
        const text = messeWinkeltext(k.symbol(key), k.wert(key), k.FS, k.FW);
        const lage = innenposition(
          fest ?? Math.min(200, maximum),
          Math.cos(richtung),
          -Math.sin(richtung),
          winkel,
          position,
          text,
          fest === null ? k.FS * 0.2 + k.SW / 2 : null,
        );
        innenTexte.set(key, { ...text, abstand: lage.abstand });
        return lage.radius;
      };
      k.winkelabstand = (key, radius, ux, uy) => {
        const { abstand } = o.winkelbeschriftung[key];
        if (abstand === "innen") return innenTexte.get(key).abstand;
        if (typeof abstand === "string")
          return (parseFloat(abstand) / 100) * radius;
        if (abstand !== null) return abstand;

        // Die nächste Kante des geschätzten Textfelds soll 5 % Abstand haben.
        const halbeBreite = schaetzeTextbreite(k.klarLaenge(key), k.FS) / 2;
        const halbeHoehe = k.FS * 0.6;
        const ziel = radius * 1.05;
        let innen = ziel;
        let aussen = ziel + Math.hypot(halbeBreite, halbeHoehe);
        while (aussen - innen > 0.01) {
          const mitte = (innen + aussen) / 2;
          const dx = Math.max(0, Math.abs(ux * mitte) - halbeBreite);
          const dy = Math.max(0, Math.abs(uy * mitte) - halbeHoehe);
          if (Math.hypot(dx, dy) < ziel) innen = mitte;
          else aussen = mitte;
        }
        return aussen;
      };
      const einheitTex = d.laenge ? `\\,\\text{${d.laenge}}` : "";
      const istWinkel = (key) =>
        def.winkel?.includes(key) ||
        WINKEL_SCHLUESSEL.includes(key) ||
        key === "sektorwinkelGrad";

      k.istGegeben = (key) => k.beschriftungsgegeben.has(key);
      k.hatMass = (key) => typeof d.m[key] === "number" && isFinite(d.m[key]);

      // Darstellung eines Maßes: Rollenfarbe als Klasse, eigene Hervorhebung inline
      k.spec = (key) => {
        const roh =
          o.hervorhebung !== "keine" ? o.hervorhebungen[key] : undefined;
        const gegeben = k.istGegeben(key);
        let klasse = "mtg-r-neutral";
        if (o.hervorhebung === "rolle")
          klasse = gegeben ? "mtg-r-gegeben" : "mtg-r-berechnet";
        return {
          klasse,
          gegeben,
          farbe: roh ? roh.farbe : null,
          linie: roh
            ? roh.linie || (roh.betont ? roh.farbe : null)
            : o.hervorhebung === "rolle" && key !== "figur"
              ? gegeben
                ? "var(--mtg-r-gegeben)"
                : "var(--mtg-r-berechnet)"
              : null,
          flaeche: roh ? roh.flaeche : null,
          marke: roh ? roh.marke : null,
          betont: roh ? roh.betont : false,
        };
      };

      // Gegebene Maße immer, nicht gegebene nur mit zeige.bezeichnungen; Wert nach zeige.werte / berechneteWerte
      k.sichtbar = (key) =>
        o.beschriftungen[key] !== false &&
        (k.istGegeben(key) || o.zeige.bezeichnungen);
      k.mitWert = (key) =>
        o.zeige.werte &&
        o.einzelwerte[key] !== false &&
        k.hatMass(key) &&
        (k.istGegeben(key) || o.zeige.berechneteWerte);
      k.wertAnzeige = (key) => {
        const z = fmt(
          k.beschriftungsmasse[key],
          o.stellen !== null ? o.stellen : d.stellen,
        );
        return istWinkel(key)
          ? { klar: `${z}°`, tex: `${z.replace(",", "{,}")}^\\circ` }
          : { klar: z + einheitKlar, tex: z.replace(",", "{,}") + einheitTex };
      };
      k.wert = (key) => (k.mitWert(key) ? k.wertAnzeige(key) : null);
      // Wert ohne Name (einzelnamen: false) nur, wenn es einen Wert gibt
      const gleicheLaengenSymbole = {};
      if (o.gleicheLaengen && Array.isArray(def.seiten)) {
        const gruppen = [];
        for (const key of def.seiten) {
          const wert = k.beschriftungsmasse[key];
          if (typeof wert !== "number" || !isFinite(wert)) continue;
          let gruppe = gruppen.findIndex(
            (w) =>
              Math.abs(w - wert) <=
              1e-8 * Math.max(1, Math.abs(w), Math.abs(wert)),
          );
          if (gruppe < 0) gruppe = gruppen.length;
          if (gruppe === gruppen.length) gruppen.push(wert);
          const buchstabe = String.fromCharCode(97 + gruppe);
          gleicheLaengenSymbole[key] = { klar: buchstabe, tex: buchstabe };
        }
      }
      k.symbol = (key) =>
        o.einzelnamen[key] !== false || !k.wert(key)
          ? gleicheLaengenSymbole[key] || SYMBOLE[key]
          : null;
      k.klarLaenge = (key) => klartextVon(k.symbol(key), k.wert(key)).length;
      k.labels = [];
      const anzahl = new Map();
      // Wiederholte Angaben im Netz und im Zweitafelbild unabhängig verschieben.
      function labelGruppe(key, label, art) {
        const nr = anzahl.get(key) || 0;
        anzahl.set(key, nr + 1);
        const id = key + "#" + nr;
        const v = o.labelversatz[id];
        const transform = v
          ? ` transform="translate(${koord(v.x)} ${koord(v.y)})"`
          : "";
        label.deckkraft = o.stil.labelDeckkraft;
        const inhalt =
          art === "tex-inline"
            ? inlineTex(
                beschriftung("tex", label),
                beschriftung("klartext", label),
              )
            : beschriftung(art, label);
        k.labels.push(
          `<g data-label="${escapeXml(id)}"${transform}>${inhalt}</g>`,
        );
      }
      k.label = (key, x, y, drehung) => {
        if (!k.sichtbar(key)) return;
        const innen = innenTexte.get(key);
        const anker = innen ? "mitte" : o.labelanker[key];
        const label = {
          innen,
          x,
          y,
          drehung,
          anker,
          sym: k.symbol(key),
          wert: k.wert(key),
          spec: k.spec(key),
          FS: k.FS,
          FW: k.FW,
          SW: k.SW,
        };
        labelGruppe(key, label, modus);
      };
      k.freitext = (klar, x, y, FS = k.FS, FW = k.FW, tex) => {
        labelGruppe(
          klar,
          {
            x,
            y,
            anker: o.labelanker[klar],
            sym: { klar, tex },
            spec: { klasse: "mtg-r-neutral" },
            FS,
            FW,
            SW: k.SW,
          },
          tex ? modus : "klartext",
        );
      };
      k.linienparameter = (key, t, abstand) => {
        const manuell = o.linienbeschriftung[key];
        return {
          t: manuell?.position == null ? t : (manuell.position + 1) / 2,
          abstand: manuell?.abstand ?? abstand,
        };
      };
      return k;
    }

    // -------------------------------------------------------------------------
    // Zeichenroutine für Vielecke
    // -------------------------------------------------------------------------
    function zeichnePolygon(k) {
      const { def, o, FS, SW, SG, AR } = k;
      const art = def.versatzArt?.(k.typ) || "frei";
      const symmetrisch = art === "drachen" || art === "trapez";
      const punkte = def.punkte(k.m, o);
      const P0 = ordneEcken(punkte, o.eckendrehung);
      const n = P0.length;
      const rechte = P0.map(
        (_, i) => Math.abs(messeBogen(P0, i).it / RAD - 90) < 1e-6,
      );
      const versatz = o.zeichnungsversatz;
      const original = symmetrisch ? punkte : P0;
      const versetzt = zeichnungsversatzPunkte(original, versatz, art);
      const P =
        versetzt === original
          ? P0
          : symmetrisch
            ? ordneEcken(versetzt, o.eckendrehung || n)
            : versetzt;
      const S = abbildung(P, o.ansicht);
      if (
        versatz.aktiv &&
        (art === "groesse" || (P === P0 && art !== "ohne"))
      ) {
        const f = zeichnungsfaktor(versatz);
        const mitte = [o.ansicht.breite / 2, o.ansicht.hoehe / 2];
        for (const punkt of S)
          for (let i = 0; i < 2; i++)
            punkt[i] = mitte[i] + (punkt[i] - mitte[i]) * f;
      }

      // Fläche und Umriss
      const fs = k.spec("figur");
      let flaechenStil = `stroke-width:${zahl2(SW * (fs.betont ? 1.6 : 1))}`;
      if (fs.flaeche) flaechenStil += `;fill:${fs.flaeche}`;
      if (fs.linie) flaechenStil += `;stroke:${fs.linie}`;
      let out = `<polygon class="mtg-r-flaeche" points="${S.map((q) => `${koord(q[0])},${koord(q[1])}`).join(" ")}" style="${flaechenStil}"/>`;

      if (o.aktiveFlaeche === "flaecheninhalt") out += fokusPolygon(S);
      if (n === 4 && /^(ABC|ACD|ABD|BCD)$/.test(o.aktiveFlaeche)) {
        out += fokusPolygon(
          [...o.aktiveFlaeche].map((name) => S[def.ecken.indexOf(name)]),
        );
      }

      // Seiten entsprechend ihrer Rolle und den Zeichenoptionen hervorheben.
      for (let i = 0; i < n; i++) {
        const V = S[i];
        const N = S[(i + 1) % n];
        const sk = def.seiten[i];
        const ss = k.spec(sk);
        if (ss.linie) {
          out +=
            `<line x1="${koord(V[0])}" y1="${koord(V[1])}" x2="${koord(N[0])}" y2="${koord(N[1])}" ` +
            `style="stroke:${ss.linie};stroke-width:${zahl2(SW * (ss.betont ? 1.6 : 1))}"/>`;
        }
      }

      // Ecken: Winkelbogen, Rechtwinkelpunkt, Eckbuchstabe, Winkel- und Seitenbeschriftung
      for (let i = 0; i < n; i++) {
        const V = S[i];
        const N = S[(i + 1) % n];
        const Pr = S[(i + n - 1) % n];
        const { a1, it } = messeBogen(P, i);
        const mw = a1 + it / 2;
        const lu = Math.hypot(N[0] - V[0], N[1] - V[1]);
        const lp = Math.hypot(Pr[0] - V[0], Pr[1] - V[1]);
        const rechter = rechte[i];
        const wk = def.winkel[i];
        const ws = k.spec(wk);
        const wb = o.winkelbeschriftung[wk];
        const mp = a1 + wb.position * it;
        const maximum = 0.45 * Math.min(lu, lp);
        const r = k.winkelradius(
          wk,
          Math.max(8, Math.min(AR, maximum)),
          mp,
          it,
          maximum,
        );

        if (o.zeige.winkel && k.sichtbar(wk)) {
          const linie = ws.linie ? `;stroke:${ws.linie}` : "";
          if (rechter) {
            const punktfarbe = o.farben.rechtwinkelpunkt ?? ws.linie;
            out +=
              `<circle class="mtg-r-punkt" cx="${koord(V[0] + 0.55 * r * Math.cos(mw))}" cy="${koord(V[1] - 0.55 * r * Math.sin(mw))}" r="2"` +
              `${punktfarbe ? ` style="fill:${punktfarbe}"` : ""}/>`;
          }
          let bogen = "";
          for (let j = 0; j <= 24; j++) {
            const t = a1 + (it * j) / 24;
            bogen += `${j ? "L" : "M"}${koord(V[0] + r * Math.cos(t))},${koord(V[1] - r * Math.sin(t))}`;
          }
          out += `<path class="mtg-r-bogen" d="${bogen}" style="stroke-width:${zahl2(SW * (ws.betont ? 1.3 : 0.6))}${linie}"/>`;
        }

        if (o.zeige.ecken && o.beschriftungen[def.ecken[i]] !== false) {
          const name = def.ecken[i];
          const { position, abstand } = o.eckenbeschriftung[name] ?? {
            position: 0,
            abstand: 22,
          };
          const richtung = mw + (position * it) / 2;
          k.freitext(
            name,
            V[0] - abstand * Math.cos(richtung),
            V[1] + abstand * Math.sin(richtung),
          );
        }

        // Winkelbeschriftung: Position auf dem Bogen, Abstand zum Scheitel automatisch oder vorgegeben
        const zeigeWinkelbeschriftung =
          !rechter ||
          (o.zeige.rechteWinkelbeschriftung &&
            (wb.position !== 0.5 || wb.abstand !== null));
        if (o.zeige.winkel && zeigeWinkelbeschriftung && k.sichtbar(wk)) {
          const ux = Math.cos(mp);
          const uy = -Math.sin(mp);
          const lr = k.winkelabstand(wk, r, ux, uy);
          k.label(wk, V[0] + lr * ux, V[1] + lr * uy, 0);
        }

        // Seitenbeschriftung außen; parallel zur Seite (gedreht, nie auf dem Kopf) oder waagerecht (parallel zur Grundlinie)
        if (o.zeige.seiten && o.beschriftungen[def.seiten[i]] !== false) {
          const sk = def.seiten[i];
          const { t, abstand } = k.linienparameter(sk, 0.5, SG + FS * 0.5);
          const mx = V[0] + (N[0] - V[0]) * t;
          const my = V[1] + (N[1] - V[1]) * t;
          const ex = (N[0] - V[0]) / Math.max(1e-6, lu);
          const ey = (N[1] - V[1]) / Math.max(1e-6, lu);
          const mdx = P[(i + 1) % n][0] - P[i][0];
          const mdy = P[(i + 1) % n][1] - P[i][1];
          const ml = Math.max(1e-6, Math.hypot(mdx, mdy));
          let rot = 0;
          if (o.seitenbeschriftung !== "waagerecht") {
            rot = Math.atan2(ey, ex) / RAD;
            if (rot > 90) rot -= 180;
            else if (rot < -90) rot += 180;
          }
          const eintrag = o.linienbeschriftung[sk];
          const manuell = eintrag?.abstand != null || eintrag?.position != null;
          let lx = mx + (manuell ? -ey : mdy / ml) * abstand;
          let ly = my + (manuell ? ex : mdx / ml) * abstand;

          if (o.seitenbeschriftung === "waagerecht" && !manuell) {
            const nx = -ey;
            const ny = ex;
            const schwerpunkt = [
              S.reduce((sum, q) => sum + q[0], 0) / n,
              S.reduce((sum, q) => sum + q[1], 0) / n,
            ];
            const richtungsVorzeichen =
              (mx + nx - schwerpunkt[0]) * nx +
                (my + ny - schwerpunkt[1]) * ny >
              (mx - schwerpunkt[0]) * nx + (my - schwerpunkt[1]) * ny
                ? 1
                : -1;
            const ax = richtungsVorzeichen * nx;
            const ay = richtungsVorzeichen * ny;
            const hw = schaetzeTextbreite(k.klarLaenge(sk), FS) / 2 + 4;
            const hh = FS * 0.85;
            let rueck = abstand;
            const maxRueck = 2 * Math.hypot(o.ansicht.breite, o.ansicht.hoehe);
            for (; rueck < maxRueck; rueck += 0.5) {
              lx = mx + ax * rueck;
              ly = my + ay * rueck;
              if (
                !streckeSchneidetAabb(V, N, lx - hw, ly - hh, lx + hw, ly + hh)
              )
                break;
            }
          }
          k.label(sk, lx, ly, rot);
        }
      }

      // Hilfslinien: Höhen und Diagonalen (nur die, die die Figur kennt und die eingeschaltet sind)
      // true = immer, false = nie, null = automatisch (gezeichnet, wenn das Maß gegeben ist)
      const aktive = def.hilfslinien(k.typ).filter((h) => {
        const schalter = o.hilfslinien[h.schluessel];
        return schalter === null ? k.istGegeben(h.schluessel) : schalter;
      });
      const schwerpunkt = [
        S.reduce((z, q) => z + q[0], 0) / n,
        S.reduce((z, q) => z + q[1], 0) / n,
      ];

      const linienLabel = (V, F, h, vorzeichen) => {
        const hx = F[0] - V[0];
        const hy = F[1] - V[1];
        const { t } = k.linienparameter(h.schluessel, h.t ?? 0.5);
        const mx = V[0] + hx * t;
        const my = V[1] + hy * t;
        const hq = Math.max(1e-6, Math.hypot(hx, hy));
        let nx = -hy / hq;
        let ny = hx / hq;
        if (
          vorzeichen *
            ((mx - schwerpunkt[0]) * nx + (my - schwerpunkt[1]) * ny) <
          0
        ) {
          nx = -nx;
          ny = -ny;
        }
        const automatisch =
          o.linienbeschriftung[h.schluessel]?.position != null
            ? FS * 0.55 + 4
            : (schaetzeTextbreite(k.klarLaenge(h.schluessel), FS) / 2) *
                Math.abs(nx) +
              FS * 0.55 * Math.abs(ny) +
              4;
        const abstand =
          o.linienbeschriftung[h.schluessel]?.abstand ?? automatisch;
        k.label(h.schluessel, mx + nx * abstand, my + ny * abstand, 0);
      };

      for (const h of aktive) {
        const hs = k.spec(h.schluessel);
        const strich = `stroke-width:${zahl2(SW * (hs.betont ? 1.2 : 0.6))}${hs.linie ? `;stroke:${hs.linie}` : ""}`;
        const linie = (A, B) =>
          `<line class="mtg-r-hilfslinie" x1="${koord(A[0])}" y1="${koord(A[1])}" x2="${koord(B[0])}" y2="${koord(B[1])}" style="${strich}"/>`;
        const vorzeichen =
          (h.seite === -1 ? -1 : 1) * (o.spiegeln[h.schluessel] ? -1 : 1);

        if (h.art === "hoehe") {
          const V = S[h.ecke];
          const Pp = S[h.von];
          const Q = S[h.bis];
          const f = fusspunkt(V, Pp, Q);
          if (!f) continue;
          out += linie(V, f.F);
          if (f.t < 0 || f.t > 1) out += linie(f.t < 0 ? Pp : Q, f.F);
          out += rechtwinkel(
            f.F,
            V,
            f.dP > f.dQ ? Pp : Q,
            16,
            9,
            SW,
            hs.linie,
            o.farben.rechtwinkelpunkt,
          );
          linienLabel(V, f.F, h, vorzeichen);
        } else if (h.art === "diagonale") {
          const A = S[h.von];
          const B = S[h.bis];
          out += linie(A, B);
          linienLabel(A, B, h, vorzeichen);
        }
      }

      // Diagonalen, die senkrecht aufeinander stehen: ein Rechtwinkelzeichen am Schnittpunkt
      const diagonalen = aktive.filter(
        (h) => h.art === "diagonale" && h.senkrecht,
      );
      if (diagonalen.length === 2) {
        const [e1, e2] = diagonalen;
        const A = S[e1.von];
        const C = S[e1.bis];
        const B = S[e2.von];
        const D = S[e2.bis];
        const d1 = [C[0] - A[0], C[1] - A[1]];
        const d2 = [D[0] - B[0], D[1] - B[1]];
        const nenner = d1[0] * d2[1] - d1[1] * d2[0];
        if (Math.abs(nenner) > 1e-6) {
          const t = ((B[0] - A[0]) * d2[1] - (B[1] - A[1]) * d2[0]) / nenner;
          out += rechtwinkel(
            [A[0] + t * d1[0], A[1] + t * d1[1]],
            B,
            C,
            14,
            8,
            SW,
            null,
            o.farben.rechtwinkelpunkt,
          );
        }
      }
      return out;
    }

    // -------------------------------------------------------------------------
    // Legende: gegebene Maße untereinander, ohne Rahmen, mit unterstrichener Überschrift (unabhängig von den Einzelschaltern)
    function legendeSvg(k, modus) {
      const L = k.o.legende;
      if (!L.aktiv) return "";
      const FS = k.FS;
      const zeile = FS * 1.75;
      const REIHE = [
        "a",
        "b",
        "c",
        "d",
        "alpha",
        "beta",
        "gamma",
        "delta",
        "e",
        "f",
        "h",
        "ha",
        "hb",
        "hc",
      ];
      const pos = (key) =>
        REIHE.includes(key) ? REIHE.indexOf(key) : REIHE.length;
      const keys = k.def.masse
        .filter((key) => k.istGegeben(key) && k.hatMass(key))
        .sort((x, y) => pos(x) - pos(y));
      if (!keys.length) return "";
      let out = `<text class="mtg-r-leg mtg-r-neutral mtg-r-unterstrich" x="${koord(L.x)}" y="${koord(L.y + FS)}" style="font-size:${FS}px;font-weight:${k.FW}">${escapeXml(L.titel)}</text>`;
      keys.forEach((key, i) => {
        const y = L.y + FS + (i + 1) * zeile;
        const spec = k.spec(key);
        const sym = SYMBOLE[key];
        const w = k.wertAnzeige(key);
        if (modus === "tex") {
          const bw = Math.ceil(klartextVon(sym, w).length * 0.52 * FS + 24);
          out +=
            `<foreignObject class="mtg-r-fo" x="${koord(L.x)}" y="${koord(y - zeile / 2)}" width="${bw}" height="${koord(zeile)}">` +
            `<div xmlns="http://www.w3.org/1999/xhtml" class="mtg-r-tex ${spec.klasse}" style="${farbStil(spec)}font-size:${FS}px;font-weight:${k.FW};justify-content:flex-start">` +
            `<div class="mtg-r-tex-inner" style="padding-left:0">\\(${sym.tex} = ${w.tex}\\)</div></div></foreignObject>`;
        } else {
          const index = sym.index
            ? `<tspan baseline-shift="sub" style="font-size:75%">${escapeXml(sym.index)}</tspan>`
            : "";
          out += `<text class="mtg-r-leg ${spec.klasse}" x="${koord(L.x)}" y="${koord(y)}" style="${farbStil(spec)}font-size:${FS}px;font-weight:${k.FW}">${escapeXml(sym.klar)}${index}<tspan> = ${escapeXml(w.klar)}</tspan></text>`;
        }
      });
      return out;
    }

    // SVG-Hülle
    // -------------------------------------------------------------------------
    function baueSvg(def, d, o, modus, mitCss) {
      const k = baueKontext(def, d, o, modus);
      let stil = "";
      for (const name of Object.keys(o.farben)) {
        stil += `--mtg-r-${name}:${o.farben[name]};`;
        if (["text", "gegeben", "berechnet"].includes(name))
          stil += `--mtg-r-label-${name}:${o.farben[name]};`;
      }
      const zeichnung = def.zeichne
        ? def.zeichne(k, BAUSTEINE)
        : zeichnePolygon(k);
      const { breite: W, hoehe: H } = k.zeichenflaeche ?? o.ansicht;
      const labels = k.labels.length
        ? `<g class="mtg-r-labels" style="--mtg-label-alpha:${o.stil.labelDeckkraft}">${k.labels.join("")}</g>`
        : "";
      const legende =
        modus === "tex-inline" && o.legende.aktiv
          ? inlineTex(legendeSvg(k, "tex"), legendeSvg(k, "klartext"))
          : legendeSvg(k, modus);
      const inhalt = zeichnung + labels + legende;
      return (
        `<svg class="mtg-r-svg mtg-r-svg--${def.figur}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" ` +
        `aria-label="Skizze: ${escapeXml(d.bezeichnung)}${def.ecken ? ` ${def.ecken.join("")}` : ""}"${stil ? ` style="${stil}"` : ""}>` +
        (mitCss ? `<style>${CSS}</style>` : "") +
        inhalt +
        "</svg>"
      );
    }

    // -------------------------------------------------------------------------
    // Zeichnen in ein DOM-Element (MathJax abwarten, Wettlauf-Schutz, Klartext-Rückfall)
    // -------------------------------------------------------------------------
    let zaehler = 0;

    function loeseZiel(ziel) {
      let el = ziel;
      if (typeof ziel === "string") {
        if (typeof document === "undefined")
          throw fehler("Ohne Dokument kann „ziel“ kein CSS-Selektor sein.");
        el = document.querySelector(ziel);
        if (!el) throw fehler(`Das Ziel „${ziel}“ wurde nicht gefunden.`);
      }
      if (!el || typeof el !== "object" || el.nodeType !== 1) {
        throw fehler(
          "Das Ziel muss ein DOM-Element oder ein CSS-Selektor sein.",
        );
      }
      return el;
    }

    function leere(ziel) {
      const el = loeseZiel(ziel);
      el.__mtgRenderMarke = ++zaehler;
      el.replaceChildren();
    }

    function holeMathJax() {
      const MJ =
        typeof globalThis !== "undefined" ? globalThis.MathJax : undefined;
      return MJ && typeof MJ.typesetPromise === "function" ? MJ : null;
    }

    function warteAufMathJax(ms) {
      return new Promise((erfuellt) => {
        const t0 = Date.now();
        (function pruefe() {
          const MJ = holeMathJax();
          if (MJ) return erfuellt(MJ);
          if (Date.now() - t0 >= ms) return erfuellt(null);
          setTimeout(pruefe, 25);
        })();
      });
    }

    // Ist das Ziel selbst ein <svg>, bleibt es erhalten (id, eigene Klassen); sonst wird sein Inhalt ersetzt.
    function setzeMarkup(el, markup) {
      if (el.tagName && el.tagName.toLowerCase() === "svg") {
        const temp = el.ownerDocument.createElement("div");
        temp.innerHTML = markup;
        const svg = temp.firstElementChild;
        for (const klasse of [...el.classList]) {
          if (klasse.startsWith("mtg-r-svg--")) el.classList.remove(klasse);
        }
        for (const klasse of svg.getAttribute("class").split(/\s+/))
          el.classList.add(klasse);
        for (const name of ["viewBox", "role", "aria-label", "style"]) {
          if (svg.hasAttribute(name))
            el.setAttribute(name, svg.getAttribute(name));
          else el.removeAttribute(name);
        }
        el.removeAttribute("data-mtg-fertig");
        el.innerHTML = svg.innerHTML;
        return el;
      }
      el.innerHTML = markup;
      return el.querySelector("svg.mtg-r-svg");
    }

    async function zeichneInZiel(def, ziel, ergebnis, optionen) {
      const el = loeseZiel(ziel);
      const o = normiere(optionen, def);
      const d = leseErgebnis(ergebnis, def, o);
      stilEinfuegen(el.ownerDocument || document);

      const marke = ++zaehler;
      el.__mtgRenderMarke = marke;
      const aktuell = () => el.__mtgRenderMarke === marke;
      const setze = (modus) =>
        setzeMarkup(el, baueSvg(def, d, o, modus, false));
      const vorhandenes = (rueckfall) =>
        (el.tagName.toLowerCase() === "svg"
          ? el
          : el.querySelector("svg.mtg-r-svg")) || rueckfall;

      if (o.formelsatz === "html") return setze("klartext");

      let MJ = holeMathJax();
      if (!MJ) {
        // Klartext zeigen, bis MathJax da ist (höchstens ca. 2 s), danach bleibt er stehen
        const klar = setze("klartext");
        MJ = await warteAufMathJax(2000);
        if (!MJ) return aktuell() ? klar : vorhandenes(klar);
        if (!aktuell()) return vorhandenes(klar);
      }

      let svg = setze("tex");
      try {
        await MJ.typesetPromise([svg]);
        svg.setAttribute("data-mtg-fertig", "");
      } catch (e) {
        if (aktuell()) svg = setze("klartext");
      }
      return aktuell() ? svg : vorhandenes(svg);
    }

    // -------------------------------------------------------------------------
    // Figurdefinition prüfen und Renderer erzeugen
    // -------------------------------------------------------------------------
    function pruefeVielecksdefinition(def) {
      if (!def.seiten || !def.winkel || !def.ecken) {
        throw fehler(
          "Eine Vielecksdefinition benötigt „ecken“, „seiten“, „winkel“ und „punkte“.",
        );
      }
      if (
        def.seiten.length !== def.ecken.length ||
        def.winkel.length !== def.ecken.length
      ) {
        throw fehler(
          "Ecken, Seiten und Winkel der Figurdefinition müssen gleich viele Einträge haben.",
        );
      }
      if (
        typeof def.punkte !== "function" ||
        typeof def.hilfslinien !== "function"
      ) {
        throw fehler(
          "Eine Vielecksdefinition benötigt „punkte“ und „hilfslinien“ als Funktionen.",
        );
      }
    }

    function pruefeSymbole(def) {
      for (const k of [
        ...(def.masse || []),
        ...(def.hilfslinienSchluessel || []),
      ]) {
        if (!SYMBOLE[k])
          throw fehler(
            `Für das Maß „${k}“ gibt es kein Symbol in MTGRendererBase.SYMBOLE.`,
          );
      }
    }

    function pruefeDefinition(def) {
      if (!istObjekt(def))
        throw fehler("Die Figurdefinition muss ein Objekt sein.");
      const hatEigeneZeichne = typeof def.zeichne === "function";
      for (const f of ["figur", "name", "masse", "pflichtmasse", "typen"]) {
        if (def[f] === undefined)
          throw fehler(`Der Figurdefinition fehlt das Feld „${f}“.`);
      }
      if (
        def.pflichtmasse !== undefined &&
        typeof def.pflichtmasse !== "function" &&
        !Array.isArray(def.pflichtmasse) &&
        !istObjekt(def.pflichtmasse)
      ) {
        throw fehler(
          "Das Feld „pflichtmasse“ muss ein Array, Objekt oder eine Funktion sein.",
        );
      }
      if (hatEigeneZeichne) {
        if (typeof def.zeichne !== "function")
          throw fehler("Die eigene Zeichenroutine muss eine Funktion sein.");
      } else {
        pruefeVielecksdefinition(def);
      }
      pruefeSymbole(def);
    }

    function erzeugeRenderer(def) {
      pruefeDefinition(def);

      function zeichneAlsSvg(ergebnis, optionen) {
        const o = normiere(optionen, def);
        return baueSvg(
          def,
          leseErgebnis(ergebnis, def, o),
          o,
          "klartext",
          true,
        );
      }

      function zeichne(ziel, ergebnis, optionen) {
        return zeichneInZiel(def, ziel, ergebnis, optionen);
      }

      function zeichneAlsTexSvg(ergebnis, optionen) {
        const o = normiere(optionen, def);
        return baueSvg(
          def,
          leseErgebnis(ergebnis, def, o),
          o,
          "tex-inline",
          true,
        );
      }

      const renderer = {
        figur: def.figur,
        standardoptionen: () => standardoptionen(def),
        // false, wenn die Zeichnung dieses Typs nicht verzogen wird (z. B. Quadrat)
        versatzMoeglich: (typ) =>
          !(
            typeof def.versatzArt === "function" &&
            def.versatzArt(typ) === "ohne"
          ),
        zeichne,
        zeichneAlsSvg,
        zeichneAlsTexSvg,
        // Eckpunkte der Figur aus ihren Maßen (für Renderer, die Grundflächen zeichnen, z. B. Prisma): [[x, y], …], y nach oben
        ...(typeof def.punkte === "function"
          ? { punkte: (masse, optionen) => def.punkte(masse, optionen || {}) }
          : {}),
      };
      renderer[`zeichne${def.name}`] = zeichne;
      renderer[`zeichne${def.name}AlsSvg`] = zeichneAlsSvg;
      return renderer;
    }

    function registriereRenderer(wurzel, mod, globalName, api) {
      wurzel[globalName] = api;
      if (typeof mod === "object" && mod && mod.exports) mod.exports = api;
      return api;
    }

    // Schrägbild (Kavalierperspektive): x nach rechts, z nach oben, y = Tiefe. Die Frontfläche (x-z-Ebene) bleibt unverzerrt,
    // Tiefenstrecken werden unter `winkel` (Standard 45°) um `faktor` (Standard ½) verkürzt nach hinten gezeichnet
    // (richtung 'rechts' = nach rechts oben, 'links' = nach links oben). Punkt [x, y, z] → [x', y'] (y' nach oben).
    function kavalier(p, o = {}) {
      const w = (o.winkel === undefined ? 45 : o.winkel) * RAD;
      const f = o.faktor === undefined ? 0.5 : o.faktor;
      const vorz = o.richtung === "links" ? -1 : 1;
      return [
        p[0] + vorz * f * Math.cos(w) * p[1],
        p[2] + f * Math.sin(w) * p[1],
      ];
    }

    // Bausteine für Renderer mit eigener Zeichenroutine (def.zeichne), die zeichnePolygon nicht nutzen können
    const BAUSTEINE = {
      schnittwinkel,
      zeichnungsversatzPunkte,
      zeichnungsfaktor,
      koord,
      zahl2,
      fmt,
      fmtTex,
      escapeXml,
      abbildung,
      messeBogen,
      fusspunkt,
      schaetzeTextbreite,
      streckeSchneidetAabb,
      rechtwinkel,
      beschriftung,
      zeichnePolygon,
      flaechenStil,
      hilfsLinienStil,
      fokusPolygon,
      svgPolygon,
      svgEllipse,
      svgLinie,
      svgRect,
      svgCircle,
      kavalier,
      fehler,
    };

    return {
      VERSION,
      SYMBOLE,
      BAUSTEINE,
      leere,
      CSS,
      erzeugeRenderer,
      registriereRenderer,
      stilEinfuegen,
      fmt,
      fmtTex,
    };
  },
);
