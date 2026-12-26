// ==========================================================
// AUFGABEN-GENERATOR (TASCHENRECHNERMODUS)
// ==========================================================

/* Dreiecks- und Körper-Baukasten deaktiviert.
const calculatorComma = (val) =>
  formatUtils.formatNumber(val, { separator: "," });

// Solver: Browser → Global (per <script> geladen), Node → require; sonst klare Fehlermeldung.
const holeCalculatorSolver = (name, datei) => {
  if (typeof globalThis !== "undefined" && globalThis[name])
    return globalThis[name];
  if (typeof require === "function") {
    const exported = require(datei);
    if (typeof globalThis !== "undefined" && globalThis[name])
      return globalThis[name];
    return exported;
  }
  throw new Error(`${datei.split("/").pop()} nicht geladen`);
};

const CALC_TRIANGLE_MEASURES = ["a", "b", "c", "alpha", "beta", "gamma"];
const CALC_TRIANGLE_VARIANTS = [
  "zeichnung_ein_wert",
  "zeichnung_alle",
  "skizze_ein_wert",
  "skizze_alle",
];
const CALC_TRIANGLE_LABELS = {
  a: "a",
  b: "b",
  c: "c",
  alpha: "\\alpha",
  beta: "\\beta",
  gamma: "\\gamma",
};
let calcLengthUnit = "cm";
const calcRandomLength = () => randInt(21, 149) / 10;
const calcRandomTriangleLeg = () => randInt(21, 105) / 10;
const calcRandomLengthUnit = () => pick(["cm", "dm", "m"]);

const calcTriangleMeasure = (key, value) => {
  const isAngle = ["alpha", "beta", "gamma"].includes(key);
  const suffix = isAngle ? "^\\circ" : `\\,\\text{${calcLengthUnit}}`;
  return `\\( ${CALC_TRIANGLE_LABELS[key]} = ${calculatorComma(value)}${suffix} \\)`;
};

const calcTriangleInput = (rightTriangle = false) => {
  if (rightTriangle) {
    if (chance(0.5)) {
      const a = calcRandomTriangleLeg();
      const b = calcRandomTriangleLeg();
      return chance(0.5)
        ? { a, b, c: Math.round(Math.sqrt(a * a + b * b) * 10) / 10 }
        : { a, b, gamma: 90 };
    }
    const alpha = randInt(25, 65);
    return { c: calcRandomLength(), alpha, beta: 90 - alpha };
  }
  const kind = pick(["sss", "sws", "wsw"]);
  if (kind === "sss") {
    const a = calcRandomTriangleLeg();
    const b = calcRandomTriangleLeg();
    const minTenths = Math.ceil((Math.abs(a - b) + 0.1) * 10);
    const maxTenths = Math.floor((a + b - 0.1) * 10);
    const c = randInt(Math.max(21, minTenths), Math.min(149, maxTenths)) / 10;
    return { a, b, c };
  }
  if (kind === "sws") {
    return {
      a: calcRandomLength(),
      b: calcRandomLength(),
      gamma: randInt(30, 120),
    };
  }
  const alpha = randInt(30, 65);
  const beta = randInt(30, 145 - alpha);
  return { c: calcRandomLength(), alpha, beta };
};

const calcTriangleRendererOptions = (given, targets, target, drawing) => {
  drawing = drawing ?? {};
  const beschriftungen = {};
  const einzelwerte = {};
  for (const key of CALC_TRIANGLE_MEASURES) {
    if (!(key in given)) {
      beschriftungen[key] = targets.includes(key);
      einzelwerte[key] = false;
    }
  }
  return {
    stellen: 2,
    seitenbeschriftung: "waagerecht",
    stil: { schriftgroesse: 18, schriftgewicht: 500 },
    zeige: {
      seiten: drawing.labels !== false,
      winkel: drawing.angles !== false,
      ecken: drawing.vertices !== false,
      werte: true,
      berechneteWerte: false,
      bezeichnungen: true,
    },
    beschriftungen,
    einzelwerte,
    farben: {
      gegeben: "#111827",
      berechnet: "#111827",
      text: "#111827",
      linie: "#111827",
      flaeche: drawing.areaFill ? "#bfdbfe" : "none",
      hilfslinie: "#111827",
    },
    hervorhebung: drawing.highlight !== false && target ? "eigen" : "keine",
    hervorhebungen:
      drawing.highlight !== false && target
        ? { [target]: { farbe: "#dc2626", betont: true, marke: null } }
        : {},
    ansicht: { breite: 520, hoehe: 360, rand: 24 },
  };
};

function buildCalculatorTriangleTask(
  isQuizMode,
  variant = null,
  rightTriangle = false,
  builderConfig = null,
  detailedSolutions = true,
) {
  calcLengthUnit = calcRandomLengthUnit();
  const Triangle = holeCalculatorSolver(
    "MTGTriangleSolver",
    "../js/solver/triangle-solver.js",
  );
  const Renderer = holeCalculatorSolver(
    "MTGTriangleRenderer",
    "../js/renderer/triangle-renderer.js",
  );
  const selectedVariant = CALC_TRIANGLE_VARIANTS.includes(variant)
    ? variant
    : pick(CALC_TRIANGLE_VARIANTS);
  let withDrawing = selectedVariant.startsWith("zeichnung");
  if (builderConfig?.drawing === "zeichnung") withDrawing = true;
  if (builderConfig?.drawing === "skizze") withDrawing = false;
  if (builderConfig?.drawing === "both") withDrawing = chance(0.5);
  const allMissing = selectedVariant.endsWith("_alle");

  let result;
  let missing;
  let input;
  for (let attempt = 0; attempt < 30; attempt++) {
    input = calcTriangleInput(rightTriangle);
    if (rightTriangle && builderConfig?.solver === "pythagoras") {
      const a = calcRandomTriangleLeg();
      const b = calcRandomTriangleLeg();
      input = ["seite", "seiten"].includes(builderConfig?.targets)
        ? { a, b, gamma: 90 }
        : chance(0.5)
          ? { a, b, c: Math.round(Math.sqrt(a * a + b * b) * 10) / 10 }
          : { a, b, gamma: 90 };
    } else if (rightTriangle && builderConfig?.solver === "trigonometrie") {
      const alpha = randInt(25, 65);
      input =
        ["seite", "seiten"].includes(builderConfig?.targets) ||
        ["winkel", "winkel_alle"].includes(builderConfig?.targets)
          ? { c: calcRandomLength(), alpha, gamma: 90 }
          : { c: calcRandomLength(), alpha, beta: 90 - alpha };
    } else if (builderConfig?.solver === "sinus") {
      input = {
        c: calcRandomLength(),
        alpha: randInt(35, 75),
        beta: randInt(30, 120 - 35),
      };
    } else if (builderConfig?.solver === "kosinus") {
      input = calcTriangleInput(false);
      if (!("gamma" in input))
        input = {
          a: calcRandomLength(),
          b: calcRandomLength(),
          gamma: randInt(30, 120),
        };
    }
    if (
      rightTriangle &&
      ["seite", "seiten", "winkel", "winkel_alle"].includes(
        builderConfig?.targets,
      ) &&
      ["a", "b", "c"].every((key) => key in input)
    ) {
      input = { a: input.a, b: input.b, gamma: 90 };
    }
    try {
      result = Triangle.berechne("dreieck", input, {
        einheit: { laenge: calcLengthUnit },
        rundung: "exakt",
        stellen: 2,
        mehrdeutigErlaubt: false,
      });
      missing = CALC_TRIANGLE_MEASURES.filter(
        (key) => !(key in result.gegeben),
      );
      if (rightTriangle) missing = missing.filter((key) => key !== "gamma");
      const missingSides = missing.filter((key) =>
        ["a", "b", "c"].includes(key),
      );
      const missingAngles = missing.filter((key) =>
        ["alpha", "beta", "gamma"].includes(key),
      );
      const validForTarget =
        builderConfig?.targets === "seite"
          ? missingSides.length > 0
          : builderConfig?.targets === "winkel" ||
              builderConfig?.targets === "winkel_alle"
            ? missingAngles.length > 0
            : builderConfig?.targets === "seiten"
              ? missingSides.length > 0
              : missing.length > 0;
      if (validForTarget) break;
    } catch (error) {
      if (attempt === 29) throw error;
    }
  }

  const missingSides = missing.filter((key) => ["a", "b", "c"].includes(key));
  const missingAngles = missing.filter((key) =>
    ["alpha", "beta", "gamma"].includes(key),
  );
  let targets;
  switch (builderConfig?.targets) {
    case "seite":
      targets = [pick(missingSides)];
      break;
    case "winkel":
      targets = [pick(missingAngles)];
      break;
    case "ein_wert":
      targets = [pick(missing)];
      break;
    case "seiten":
      targets = [...missingSides];
      break;
    case "winkel_alle":
    case "winkel":
      targets = [...missingAngles];
      break;
    case "seiten_winkel":
      targets = [...missingSides, ...missingAngles];
      break;
    case "alle":
      targets = [...missing];
      break;
    default:
      targets = allMissing ? missing : [pick(missing)];
  }
  const target = targets.length === 1 ? targets[0] : null;
  const given = CALC_TRIANGLE_MEASURES.filter(
    (key) => key in result.gegeben,
  ).map((key) => calcTriangleMeasure(key, result.gegeben[key]));
  const drawingSize = Number.isFinite(Number(builderConfig?.drawingSize))
    ? Math.max(100, Math.min(800, Number(builderConfig.drawingSize)))
    : 400;
  const svg = withDrawing
    ? `<div style="width:${drawingSize}px;max-width:100%;flex:0 0 ${drawingSize}px;margin:0.4rem 0;">${Renderer.zeichneAlsSvg(
        result,
        {
          ...calcTriangleRendererOptions(
            result.gegeben,
            targets,
            target,
            builderConfig,
          ),
          standardgeometrie: builderConfig
            ? rightTriangle
              ? "rechtwinklig"
              : "allgemein"
            : null,
        },
      ).replace(
        "<svg ",
        '<svg style="width:100%;height:auto;display:block;" ',
      )}</div>`
    : "";
  const triangleName = rightTriangle ? "rechtwinkligen Dreiecks" : "Dreiecks";
  const request =
    builderConfig?.targets === "alle"
      ? `Berechne alle fehlenden Seiten und Winkel sowie Umfang und Flächeninhalt${withDrawing ? ` des ${triangleName}` : ""}.`
      : allMissing
        ? `Berechne alle fehlenden Seiten und Winkel${withDrawing ? ` des ${triangleName}` : ""}.`
        : targets.length === 1
          ? `Berechne \\( ${CALC_TRIANGLE_LABELS[target]} \\) des ${triangleName}.`
          : `Berechne alle fehlenden Seiten oder Winkel${withDrawing ? ` des ${triangleName}` : ""}.`;
  const sketchInstruction = withDrawing
    ? ""
    : `Zeichne zunächst eine Skizze und trage die gegebenen Maße ein.<br>Gegeben: ${given.join(", ")}<br>`;
  const rounding = "<br>Runde Ergebnisse auf zwei Nachkommastellen.";
  const heading = `<div>${request}</div>`;
  const taskAndDrawing = `<div class="builder-drawing-layout" style="display:grid;grid-template-columns:minmax(0,1fr) ${drawingSize}px;align-items:start;gap:1rem;width:100%;">
		<div class="builder-drawing-layout-text" style="min-width:0;">${heading}${rounding}</div>
		${svg}
	</div>`;
  const textDisplay = withDrawing
    ? taskAndDrawing
    : `${sketchInstruction}${request}${rounding}`;
  const textPrint = withDrawing ? taskAndDrawing : textDisplay;
  const solutionResult = Triangle.berechne("dreieck", input, {
    einheit: { laenge: calcLengthUnit },
    rundung: "exakt",
    stellen: 2,
    mehrdeutigErlaubt: false,
    given: false,
    inlineStil: true,
    formelsatz: "tex",
  });
  const solvedTriangleSvg = Renderer.zeichneAlsSvg(solutionResult, {
    stellen: 2,
    seitenbeschriftung: "waagerecht",
    stil: { schriftgroesse: 18, schriftgewicht: 500 },
    zeige: {
      seiten: true,
      winkel: true,
      ecken: true,
      werte: true,
      berechneteWerte: true,
      bezeichnungen: true,
    },
    farben: {
      gegeben: "#111827",
      berechnet: "#111827",
      text: "#111827",
      linie: "#111827",
      flaeche: "none",
      hilfslinie: "#111827",
    },
    hervorhebung: "keine",
    hervorhebungen: {},
    ansicht: { breite: 520, hoehe: 360, rand: 24 },
  });
  const solution = detailedSolutions
    ? `
			<div class="triangle-solution">
				<div style="max-width:25rem;width:100%;margin:.4rem auto;">${solvedTriangleSvg}</div>
				${solutionResult.html || ""}
			</div>
		`
    : `
			<div class="triangle-solution triangle-solution--short">
				<div style="max-width:25rem;width:100%;margin:.4rem auto;">${solvedTriangleSvg}</div>
				<h2 style="margin:.5rem 0;">Kurzlösungsweg – ${rightTriangle ? "rechtwinkliges Dreieck" : "Dreieck"}</h2>
				${solutionResult.kurzHtml || ""}
			</div>
		`;
  const answer =
    isQuizMode && target
      ? {
          kind: "number",
          value: Number(result.masse[target].toFixed(2)),
          ...(["alpha", "beta", "gamma"].includes(target)
            ? { unit: "°" }
            : { unit: calcLengthUnit }),
        }
      : null;

  return { textDisplay, textPrint, solution, answer };
}

// ==========================================================
// KÖRPERAUFGABEN (je Körper: ohne und mit Zeichnung)
// ==========================================================
// Aufgabentypen:  <körper>berechnung          → Skizze zeichnet die Schülerin / der Schüler selbst
//                 <körper>berechnung_zeichnung → Schrägbild (solid-renderer) mit den gegebenen Maßen
// Jede Aufgabe verlangt genau einen Endwert: Volumen, Oberflächeninhalt oder Masse (Stoff gegeben, Dichte aus dem Tafelwerk).
// Zu mindestens 70 % gilt die Standardvariante, bei der die gegebenen Maße direkt in die Formeln passen. Sonst folgt eine
// weiterführende Variante (z. B. Pyramide: Seitenhöhen erst über den Satz des Pythagoras; Würfel: Volumen statt Kante).

const CALC_SOLID_STANDARD_SHARE = 0.7;
const CALC_SOLID_MASS_RANGE_G = [5, 25000]; // Masse soll in einem handlichen Bereich liegen

const CALC_SOLID_BODIES = {
  wuerfel: { nom: "Der Würfel", gen: "des Würfels" },
  quader: { nom: "Der Quader", gen: "des Quaders" },
  dreiecksprisma: { nom: "Das Prisma", gen: "des Prismas" },
  viereckprisma: { nom: "Das Prisma", gen: "des Prismas" },
  pyramide: { nom: "Die Pyramide", gen: "der Pyramide" },
  kegel: { nom: "Der Kegel", gen: "des Kegels" },
  zylinder: { nom: "Der Zylinder", gen: "des Zylinders" },
  kugel: { nom: "Die Kugel", gen: "der Kugel" },
  hohlzylinder: { nom: "Der Hohlzylinder", gen: "des Hohlzylinders" },
  kegelstumpf: { nom: "Der Kegelstumpf", gen: "des Kegelstumpfs" },
  pyramidenstumpf: { nom: "Der Pyramidenstumpf", gen: "des Pyramidenstumpfs" },
};

const CALC_SOLID_TARGETS = {
  volumen: {
    sym: "V",
    unit: "cm³",
    wort: "das Volumen \\( V \\)",
    ergebnis: (r) => r.volumen,
  },
  oberflaecheninhalt: {
    sym: "A_O",
    unit: "cm²",
    wort: "den Oberflächeninhalt \\( A_O \\)",
    ergebnis: (r) => r.oberflaecheninhalt,
  },
  volumen_oberflaecheninhalt: {
    sym: "V und A_O",
    unit: "cm³ und cm²",
    wort: "das Volumen \\( V \\) und den Oberflächeninhalt \\( A_O \\)",
    ergebnis: (r) => r,
  },
  masse: {
    sym: "m",
    unit: "g",
    wort: "die Masse \\( m \\)",
    ergebnis: (r) => r.koerpermasse,
  },
  alles: {
    sym: "V, A_O und m",
    unit: "cm³, cm² und g",
    wort: "das Volumen \\( V \\), den Oberflächeninhalt \\( A_O \\) und die Masse \\( m \\)",
    ergebnis: (r) => r,
  },
};

// Maßangabe als Formel: calcVal('h_a', 4) → \( h_a = 4\,\text{cm} \)
const calcVal = (sym, value, unit = null, exp = "") =>
  `\\( ${sym} = ${calculatorComma(value)}\\,\\text{${unit ?? calcLengthUnit}}${exp ? `^{${exp}}` : ""} \\)`;

// Zeilen der Kurzlösung (Schlüssel von result.kurzLoesungsweg) je gesuchtem Wert; Masse = Volumen-Zeilen + Massenzeile
const calcLines = (volumen, oberflaeche, masse = null) => ({
  volumen,
  oberflaecheninhalt: oberflaeche,
  masse,
});

// Szenarien: (target, std) → Aufgabendaten. `std` = Standardvariante gewünscht; gibt es für dieses Ziel keine weiterführende
// Variante, wird automatisch die Standardvariante geliefert.
//   koerper/grundflaeche/masse   Eingabe für den Solver (genau eine Variante)
//   zeichne                      Maße, die in der Zeichnung beschriftet werden (Namen wie im Renderer)
//   zusatz                       Angaben, die der Renderer nicht beschriften kann (Höhe der Grundfläche, V, d …) – Zeile unter der Zeichnung
//   satz                         Aufgabentext ohne Zeichnung
//   zeilen                       Kurzlösung (Solver-Schlüssel); vorzeilen: eigene Zeilen vor dem Solverweg
//   alt / extra                  weiterführende Variante bzw. zusätzlich angegebene Werte (dann kein ausführlicher Solver-Weg)
const CALC_SOLID_SCENARIOS = {
  wuerfel: (target, std) => {
    const a = calcRandomLength();
    if (std || target === "volumen") {
      return {
        koerper: "wuerfel",
        masse: { a },
        zeichne: ["a"],
        zusatz: "",
        satz: `Ein Würfel hat die Kantenlänge ${calcVal("a", a)}.`,
        zeilen: calcLines(["volumen"], ["oberflaecheninhalt"]),
      };
    }
    const V = a ** 3;
    return {
      koerper: "wuerfel",
      alt: true,
      masse: { V },
      zeichne: [],
      zusatz: `Der Würfel hat das Volumen ${calcVal("V", V, null, 3)}.`,
      satz: `Ein Würfel hat das Volumen ${calcVal("V", V, null, 3)}.`,
      zeilen: calcLines([], ["a", "oberflaecheninhalt"], []),
    };
  },

  quader: (target, std) => {
    const a = calcRandomLength(),
      b = calcRandomLength(),
      c = calcRandomLength();
    if (std || target === "volumen") {
      return {
        koerper: "quader",
        masse: { a, b, c },
        zeichne: ["a", "b", "c"],
        zusatz: "",
        satz: `Ein Quader hat die Kantenlängen ${calcVal("a", a)}, ${calcVal("b", b)} und ${calcVal("c", c)}.`,
        zeilen: calcLines(
          ["volumen"],
          [
            "grundflaeche",
            "umfangGrundflaeche",
            "mantelflaeche",
            "oberflaecheninhalt",
          ],
        ),
      };
    }
    const V = a * b * c;
    return {
      koerper: "quader",
      alt: true,
      masse: { a, b, V },
      zeichne: ["a", "b"],
      zusatz: `Der Quader hat das Volumen ${calcVal("V", V, null, 3)}.`,
      satz: `Ein Quader hat die Kantenlängen ${calcVal("a", a)} und ${calcVal("b", b)} sowie das Volumen ${calcVal("V", V, null, 3)}.`,
      zeilen: calcLines(
        [],
        [
          "grundflaeche",
          "c",
          "umfangGrundflaeche",
          "mantelflaeche",
          "oberflaecheninhalt",
        ],
        [],
      ),
    };
  },

  dreiecksprisma: (target, std) => {
    const a = calcRandomTriangleLeg(),
      b = calcRandomTriangleLeg();
    const z = Math.round(Math.sqrt(a * a + b * b) * 10) / 10;
    const h = calcRandomLength();
    const grundflaeche = "dreieck";
    const rechtwinklig =
      "Die Grundfläche ist ein rechtwinkliges Dreieck (\\( \\gamma = 90^\\circ \\)).";
    const normal = calcLines(
      ["grundflaeche", "volumen"],
      [
        "grundflaeche",
        "umfangGrundflaeche",
        "mantelflaeche",
        "oberflaecheninhalt",
      ],
    );
    if (std || target !== "oberflaecheninhalt") {
      return {
        koerper: "prisma",
        grundflaeche,
        masse: { h, a, b, c: z },
        zeichne: ["h", "a", "b", "c"],
        zusatz: rechtwinklig,
        satz: `Ein gerades Prisma hat als Grundfläche ein rechtwinkliges Dreieck mit den Seitenlängen ${calcVal("a", a)}, ${calcVal("b", b)} und ${calcVal("c", z)}. Die Prismenhöhe beträgt ${calcVal("h", h)}.`,
        zeilen: normal,
      };
    }
    return {
      koerper: "prisma",
      grundflaeche,
      alt: true,
      masse: { h, a, b, gamma: 90 },
      zeichne: ["h", "a", "b"],
      zusatz: rechtwinklig,
      satz: `Ein gerades Prisma hat als Grundfläche ein rechtwinkliges Dreieck mit den Katheten ${calcVal("a", a)} und ${calcVal("b", b)}. Die Prismenhöhe beträgt ${calcVal("h", h)}.`,
      zeilen: calcLines(normal.volumen, [
        "c",
        "grundflaeche",
        "umfangGrundflaeche",
        "mantelflaeche",
        "oberflaecheninhalt",
      ]),
    };
  },

  viereckprisma: (target, std) => {
    const h = calcRandomLength(),
      variant = pick(["parallelogramm", "trapez", "raute"]);
    const nurO = target === "oberflaecheninhalt";
    const praefix = "Ein gerades Prisma hat als Grundfläche";
    const prismenhoehe = `Die Prismenhöhe beträgt ${calcVal("h", h)}.`;
    if (variant === "parallelogramm") {
      const ha = calcRandomLength(),
        b = calcRandomLength(),
        a = calcRandomLength();
      return {
        koerper: "prisma",
        grundflaeche: "parallelogramm",
        masse: { h, a, b, ha },
        zeichne: ["h", "a", "b"],
        zusatz: `Die Grundfläche ist ein Parallelogramm mit der Höhe ${calcVal("h_a", ha)}.`,
        satz: `${praefix} ein Parallelogramm mit den Seiten ${calcVal("a", a)} und ${calcVal("b", b)} und der Höhe ${calcVal("h_a", ha)}. ${prismenhoehe}`,
        zeilen: calcLines(
          ["grundflaeche", "volumen"],
          [
            "grundflaeche",
            "umfangGrundflaeche",
            "mantelflaeche",
            "oberflaecheninhalt",
          ],
        ),
      };
    }
    if (variant === "trapez") {
      const c = randInt(21, 129) / 10;
      const a = Math.min(
        14.9,
        Math.max(c + 0.1, Math.round((c + calcRandomLength()) * 10) / 10),
      );
      const q = calcRandomLength();
      const b = Math.round(Math.sqrt(((a - c) / 2) ** 2 + q * q) * 10) / 10;
      const alt = nurO && !std,
        mitB = nurO && std;
      const gf = [
        "grundflaeche",
        "umfangGrundflaeche",
        "mantelflaeche",
        "oberflaecheninhalt",
      ];
      return {
        koerper: "prisma",
        grundflaeche: "gleichschenkliges-trapez",
        alt,
        extra: mitB,
        masse: { h, a, c, hG: q },
        zeichne: mitB ? ["h", "a", "b", "c"] : ["h", "a", "c"],
        zusatz: `Die Grundfläche ist ein gleichschenkliges Trapez mit der Höhe ${calcVal("h_T", q)}.`,
        satz: `${praefix} ein gleichschenkliges Trapez mit den parallelen Seiten ${calcVal("a", a)} und ${calcVal("c", c)}${mitB ? `, den Schenkeln ${calcVal("b", b)}` : ""} und der Trapezhöhe ${calcVal("h_T", q)}. ${prismenhoehe}`,
        zeilen: calcLines(
          ["grundflaeche", "volumen"],
          mitB ? gf : ["b", ...gf],
        ),
      };
    }
    // Raute: Standard für V und m: Diagonalen e, f oder Seite a mit Höhe; für A_O: Seite a mit Höhe (weiterführend: Diagonalen)
    const mode = nurO ? (std ? "ahG" : "ef") : pick(["ef", "ahG"]);
    if (mode === "ef") {
      const e = calcRandomLength(),
        f = calcRandomLength();
      return {
        koerper: "prisma",
        grundflaeche: "raute",
        alt: nurO,
        masse: { h, e, f },
        zeichne: ["h"],
        zusatz: `Die Grundfläche ist eine Raute mit den Diagonalen ${calcVal("e", e)} und ${calcVal("f", f)}.`,
        satz: `${praefix} eine Raute mit den Diagonalen ${calcVal("e", e)} und ${calcVal("f", f)}. ${prismenhoehe}`,
        zeilen: calcLines(
          ["grundflaeche", "volumen"],
          [
            "a",
            "umfangGrundflaeche",
            "grundflaeche",
            "mantelflaeche",
            "oberflaecheninhalt",
          ],
        ),
      };
    }
    const a = calcRandomLength();
    const maxHGTenths = Math.floor((a - 0.1) * 10);
    const hG =
      maxHGTenths >= 21 ? randInt(21, maxHGTenths) / 10 : calcRandomLength();
    return {
      koerper: "prisma",
      grundflaeche: "raute",
      masse: { h, a, hG },
      zeichne: ["h", "a"],
      zusatz: `Die Grundfläche ist eine Raute mit der Höhe ${calcVal("h_G", hG)}.`,
      satz: `${praefix} eine Raute mit der Seitenlänge ${calcVal("a", a)} und der Höhe ${calcVal("h_G", hG)}. ${prismenhoehe}`,
      zeilen: calcLines(
        ["grundflaeche", "volumen"],
        [
          "umfangGrundflaeche",
          "grundflaeche",
          "mantelflaeche",
          "oberflaecheninhalt",
        ],
      ),
    };
  },

  pyramide: (target, std) => {
    const h = calcRandomLength();
    const a = calcRandomLength();
    const quadratisch = chance(0.3);
    const b = quadratisch ? a : calcRandomLength();
    const ha = Math.min(
      14.9,
      Math.round(Math.sqrt(h * h + (b / 2) ** 2) * 10) / 10,
    );
    const hb = Math.min(
      14.9,
      Math.round(Math.sqrt(h * h + (a / 2) ** 2) * 10) / 10,
    );
    const kopf = quadratisch
      ? `Eine Pyramide hat eine quadratische Grundfläche mit der Seitenlänge ${calcVal("a", a)}.`
      : `Eine Pyramide hat eine rechteckige Grundfläche mit ${calcVal("a", a)} und ${calcVal("b", b)}.`;
    const nurO = target === "oberflaecheninhalt";
    if (nurO && std) {
      // Seitenhöhen gegeben → keine Zwischenrechnung nötig
      return {
        koerper: "pyramide",
        extra: true,
        masse: quadratisch ? { a, b: a, ha } : { a, b, ha },
        zeichne: quadratisch ? ["a", "ha"] : ["a", "b", "ha", "hb"],
        zusatz: "",
        satz: quadratisch
          ? `${kopf} Die Seitenhöhe beträgt ${calcVal("h_a", ha)}.`
          : `${kopf} Die Seitenhöhen betragen ${calcVal("h_a", ha)} und ${calcVal("h_b", hb)}.`,
        zeilen: calcLines(
          ["grundflaeche", "volumen"],
          ["grundflaeche", "mantelflaeche", "oberflaecheninhalt"],
        ),
      };
    }
    if (nurO) {
      // weiterführend: Seitenhöhen über den Satz des Pythagoras
      return {
        koerper: "pyramide",
        alt: true,
        masse: quadratisch ? { a, b: a, h } : { a, b, h },
        zeichne: quadratisch ? ["a", "h"] : ["a", "b", "h"],
        zusatz: "",
        satz: `${kopf} Die Körperhöhe beträgt ${calcVal("h", h)}.`,
        zeilen: calcLines(
          ["grundflaeche", "volumen"],
          ["grundflaeche", "ha", "hb", "mantelflaeche", "oberflaecheninhalt"],
        ),
      };
    }
    if (std) {
      return {
        koerper: "pyramide",
        masse: quadratisch ? { a, b: a, h } : { a, b, h },
        zeichne: quadratisch ? ["a", "h"] : ["a", "b", "h"],
        zusatz: "",
        satz: `${kopf} Die Körperhöhe beträgt ${calcVal("h", h)}.`,
        zeilen: calcLines(
          ["grundflaeche", "volumen"],
          ["grundflaeche", "ha", "hb", "mantelflaeche", "oberflaecheninhalt"],
        ),
      };
    }
    return {
      koerper: "pyramide",
      alt: true,
      masse: quadratisch ? { a, b: a, ha } : { a, b, ha },
      zeichne: quadratisch ? ["a", "ha"] : ["a", "b", "ha"],
      zusatz: "", // weiterführend: Höhe aus der Seitenhöhe
      satz: `${kopf} Die Seitenhöhe der Seitenfläche über der Kante \\( a \\) beträgt ${calcVal("h_a", ha)}.`,
      zeilen: calcLines(
        ["h", "grundflaeche", "volumen"],
        ["grundflaeche", "mantelflaeche", "oberflaecheninhalt"],
      ),
    };
  },

  kegel: (target, std) => {
    const r = randInt(21, 105) / 10,
      h = randInt(21, 105) / 10;
    const s = Math.round(Math.sqrt(r * r + h * h) * 10) / 10;
    const nurO = target === "oberflaecheninhalt";
    const frei = {
      koerper: "kegel",
      masse: { r, h },
      zeichne: ["r", "h"],
      zusatz: "",
      satz: `Ein gerader Kreiskegel hat den Radius ${calcVal("r", r)} und die Höhe ${calcVal("h", h)}.`,
    };
    const mitS = {
      koerper: "kegel",
      masse: { r, s },
      zeichne: ["r", "mantellinie"],
      zusatz: "",
      satz: `Ein gerader Kreiskegel hat den Radius ${calcVal("r", r)} und die Mantellinie ${calcVal("s", s)}.`,
    };
    if (nurO && std)
      return {
        ...mitS,
        zeilen: calcLines(
          ["volumen"],
          ["grundflaeche", "mantelflaeche", "oberflaecheninhalt"],
        ),
      };
    if (nurO)
      return {
        ...frei,
        alt: true,
        zeilen: calcLines(
          ["volumen"],
          [
            "mantellinie",
            "grundflaeche",
            "mantelflaeche",
            "oberflaecheninhalt",
          ],
        ),
      };
    if (std)
      return {
        ...frei,
        zeilen: calcLines(
          ["volumen"],
          [
            "mantellinie",
            "grundflaeche",
            "mantelflaeche",
            "oberflaecheninhalt",
          ],
        ),
      };
    return {
      ...mitS,
      alt: true,
      zeilen: calcLines(
        ["h", "volumen"],
        ["grundflaeche", "mantelflaeche", "oberflaecheninhalt"],
      ),
    }; // Höhe aus r und s
  },

  zylinder: (target, std) => {
    const r = randInt(21, 105) / 10,
      h = randInt(21, 105) / 10;
    const zeilen = calcLines(
      ["volumen"],
      ["grundflaeche", "mantelflaeche", "oberflaecheninhalt"],
    );
    if (std) {
      return {
        koerper: "zylinder",
        masse: { r, h },
        zeichne: ["r", "h"],
        zusatz: "",
        zeilen,
        satz: `Ein Kreiszylinder hat den Radius ${calcVal("r", r)} und die Höhe ${calcVal("h", h)}.`,
      };
    }
    return {
      koerper: "zylinder",
      alt: true,
      masse: { r, h },
      zeichne: ["h"],
      zeilen,
      vorzeilen: [
        `r = d : 2 = ${calculatorComma(2 * r)} cm : 2 = ${calculatorComma(r)} cm`,
      ],
      zusatz: `Der Durchmesser der Grundfläche beträgt ${calcVal("d", 2 * r)}.`,
      satz: `Ein Kreiszylinder hat den Durchmesser ${calcVal("d", 2 * r)} und die Höhe ${calcVal("h", h)}.`,
    };
  },

  kugel: (target, std) => {
    const r = calcRandomLength();
    const zeilen = calcLines(["volumen"], ["oberflaecheninhalt"]);
    if (std)
      return {
        koerper: "kugel",
        masse: { r },
        zeichne: ["r"],
        zusatz: "",
        zeilen,
        satz: `Eine Kugel hat den Radius ${calcVal("r", r)}.`,
      };
    return {
      koerper: "kugel",
      alt: true,
      masse: { r },
      zeichne: [],
      zeilen,
      vorzeilen: [
        `r = d : 2 = ${calculatorComma(2 * r)} cm : 2 = ${calculatorComma(r)} cm`,
      ],
      zusatz: `Die Kugel hat den Durchmesser ${calcVal("d", 2 * r)}.`,
      satz: `Eine Kugel hat den Durchmesser ${calcVal("d", 2 * r)}.`,
    };
  },

  hohlzylinder: () => {
    const r = randInt(21, 100) / 10;
    const R = randInt(Math.ceil((r + 0.1) * 10), 149) / 10;
    const h = calcRandomLength();
    return {
      koerper: "hohlzylinder",
      masse: { r, R, h },
      zeichne: ["r", "R", "h"],
      zusatz: "",
      satz: `Ein Hohlzylinder hat den Innenradius ${calcVal("r", r)}, den Außenradius ${calcVal("R", R)} und die Höhe ${calcVal("h", h)}.`,
      zeilen: calcLines(
        ["grundflaecheAussen", "grundflaecheInnen", "ringflaeche", "volumen"],
        [
          "grundflaecheAussen",
          "grundflaecheInnen",
          "ringflaeche",
          "mantelflaecheAussen",
          "mantelflaecheInnen",
          "mantelflaeche",
          "oberflaecheninhalt",
        ],
      ),
    };
  },

  kegelstumpf: (target, std) => {
    const r = randInt(21, 100) / 10;
    const R = randInt(Math.ceil((r + 0.1) * 10), 149) / 10;
    const h = calcRandomLength();
    const s = Math.round(Math.sqrt((R - r) ** 2 + h * h) * 10) / 10;
    const nurO = target === "oberflaecheninhalt";
    const basis = ["grundflaecheOben", "grundflaecheUnten"];
    const kopf = "Ein gerader Kreiskegelstumpf hat den oberen Radius";
    if (nurO && std) {
      return {
        koerper: "kegelstumpf",
        extra: true,
        masse: { r, R, h },
        zeichne: ["r", "R", "mantellinie"],
        zusatz: "",
        satz: `${kopf} ${calcVal("r", r)}, den unteren Radius ${calcVal("R", R)} und die Mantellinie ${calcVal("s", s)}.`,
        zeilen: calcLines(
          ["volumen"],
          [...basis, "mantelflaeche", "oberflaecheninhalt"],
        ),
      };
    }
    return {
      koerper: "kegelstumpf",
      alt: nurO,
      masse: { r, R, h },
      zeichne: ["r", "R", "h"],
      zusatz: "",
      satz: `${kopf} ${calcVal("r", r)}, den unteren Radius ${calcVal("R", R)} und die Höhe ${calcVal("h", h)}.`,
      zeilen: calcLines(
        ["volumen"],
        [...basis, "mantellinie", "mantelflaeche", "oberflaecheninhalt"],
      ),
    };
  },

  pyramidenstumpf: (target, std) => {
    const a2 = randInt(21, 120) / 10;
    const a1 = Math.min(
      14.9,
      Math.max(
        a2 + 0.1,
        Math.round((a2 + calcRandomLength() * 0.25) * 10) / 10,
      ),
    );
    const h = calcRandomLength();
    const ha = Math.round(Math.sqrt(h * h + ((a1 - a2) / 2) ** 2) * 10) / 10;
    const nurO = target === "oberflaecheninhalt";
    const basis = ["grundflaecheUnten", "grundflaecheOben"];
    const kopf = `Ein gerader Pyramidenstumpf hat quadratische Grundflächen mit den Seitenlängen ${calcVal("a_1", a1)} und ${calcVal("a_2", a2)}.`;
    if (nurO && std) {
      return {
        koerper: "pyramidenstumpf",
        extra: true,
        masse: { a1, a2, h },
        zeichne: ["a1", "a2", "ha"],
        zusatz: "",
        satz: `${kopf} Die Seitenhöhe der Seitenflächen beträgt ${calcVal("h_a", ha)}.`,
        zeilen: calcLines(
          [...basis, "geometrischesMittel", "volumen"],
          [...basis, "mantelflaeche", "oberflaecheninhalt"],
        ),
      };
    }
    return {
      koerper: "pyramidenstumpf",
      alt: nurO,
      masse: { a1, a2, h },
      zeichne: ["a1", "a2", "h"],
      zusatz: "",
      satz: `${kopf} Die Körperhöhe beträgt ${calcVal("h", h)}.`,
      zeilen: calcLines(
        [...basis, "geometrischesMittel", "volumen"],
        [...basis, "ha", "mantelflaeche", "oberflaecheninhalt"],
      ),
    };
  },
};

// Schrägbild als SVG-String. Beschriftet werden nur die Maße aus `zeichne`; berechnete Werte bleiben weg.
// Zeichnungseinstellungen aus dem Geometrie-UI-Preset preset_pyramide.
const CALC_PYRAMID_SKETCH_OPTIONS = {
  lage: "a-vorn",
  schraegbild: {
    winkel: 45,
    faktor: 0.5,
    richtung: "rechts",
    kreise: "schule",
  },
  ansicht: { breite: 640, hoehe: 460, rand: 30 },
  stil: {
    schriftgroesse: 30,
    schriftgewicht: 400,
    linienbreite: 1.3,
    seitenabstand: 6,
  },
  seitenbeschriftung: "waagerecht",
  hervorhebung: "rolle",
  farben: {},
  hilfslinien: { h: true, ha: true, hb: true, seitenkante: true },
  spiegeln: { h: true, ha: true },
  linienbeschriftung: {
    a: { abstand: 12 },
    b: { abstand: 9 },
    h: { position: 0.5, abstand: 3 },
    ha: { position: -0.1, abstand: 5 },
    hb: { position: -0.1, abstand: 5 },
    seitenkante: { position: 0.1, abstand: 4 },
  },
  labelanker: {
    b: "links",
    h: "links",
    ha: "links",
    hb: "links",
    seitenkante: "links",
  },
};

const calcSolidSvg = (Renderer, result, sz, solidConfig = {}) => {
  const gegeben = Object.fromEntries(sz.zeichne.map((k) => [k, true]));
  const loesung = result.loesungen[0];
  const ergebnis = {
    ...loesung,
    grundflaechenart: sz.grundflaeche,
    gegeben,
    groessen: loesung.groessen.map((g) => ({
      ...g,
      gegeben: Object.hasOwn(gegeben, g.schluessel),
    })),
  };
  const darstellung = solidConfig.representation || "schraegbild";
  const lagen = Renderer.lagen(sz.koerper, darstellung)
    .map((l) => l.wert)
    .filter((w) => w !== "liegend-vorn");
  const lage = lagen[0] ?? null;
  const optionen = {
    darstellung,
    lage,
    standardgeometrie: true,
    seitenbeschriftung: "waagerecht",
    hervorhebung: "keine",
    farben: { text: "#000000", linie: "#000000", hilfslinie: "#000000" },
    ansicht: { breite: 520, hoehe: 360, rand: 24 },
    verdeckteKanten: solidConfig.hiddenEdges !== false,
    stil: { schriftgroesse: 18, schriftgewicht: 500 },
    zeige: {
      berechneteWerte: false,
      bezeichnungen: solidConfig.labels !== false,
      werte: solidConfig.labels !== false,
      ecken: false,
    },
  };
  if (sz.koerper === "pyramide" && darstellung === "schraegbild") {
    Object.assign(optionen, CALC_PYRAMID_SKETCH_OPTIONS);
    optionen.zeige.bezeichnungen = false;
  }
  const svg =
    darstellung === "schraegbild"
      ? Renderer.zeichneAlsTexSvg(ergebnis, optionen)
      : Renderer.zeichneAlsSvg(ergebnis, optionen);
  const drawingSize = Number.isFinite(Number(solidConfig.drawingSize))
    ? Math.max(100, Math.min(800, Number(solidConfig.drawingSize)))
    : 420;
  return `<div style="width:${drawingSize}px;max-width:100%;flex:0 0 ${drawingSize}px;margin:0.5rem 0;">${svg}</div>`;
};

const calcSolidPlain = (html) =>
  String(html ?? "")
    .replace(/<span[^>]*>/g, "")
    .replace(/<\/span>/g, "");

// Kurzlösung (Arbeitsblatt): nur die Zeilen, die für den gesuchten Wert nötig sind
function calcSolidShortSolution(sz, result, target, material) {
  const targets = Array.isArray(target) ? target : [target];
  const keys = [];
  targets.forEach((item) => {
    if (item === "masse") {
      (sz.zeilen.masse ?? sz.zeilen.volumen).forEach((key) => {
        if (!keys.includes(key)) keys.push(key);
      });
      if (!keys.includes("koerpermasse")) keys.push("koerpermasse");
    } else {
      (sz.zeilen[item] || []).forEach((key) => {
        if (!keys.includes(key)) keys.push(key);
      });
    }
  });
  const final = new Set(["volumen", "oberflaecheninhalt", "koerpermasse"]);
  const lines = [...(sz.vorzeilen || [])];
  keys.forEach((k) => {
    const raw = result.kurzLoesungsweg[k];
    if (!raw) return;
    let line = calcSolidPlain(raw);
    if (sz.koerper === "prisma" && k === "grundflaeche")
      line = line.replace(/^A =/, "A<sub>G</sub> ="); // Grundfläche des Prismas
    if (k === "koerpermasse") {
      lines.push(
        material.custom
          ? `Gegebene Dichte: ρ = ${calculatorComma(material.dichte)} g/cm³`
          : `Dichte von ${material.name} (Tafelwerk): ρ = ${calculatorComma(material.dichte)} g/cm³`,
      );
    }
    lines.push(
      final.has(k)
        ? `<span style="display:inline-block;border-bottom:3px double currentColor;">${line}</span>`
        : line,
    );
  });
  return `<div class="kurzloesung" style="line-height:1.8;">${lines.join("<br>")}</div>`;
}

// Ausführlicher Lösungsweg (Quiz): nur die Abschnitte des Solvers, die für den gesuchten Wert gebraucht werden
function calcSolidDetailedSolution(Solid, sz, result, target, material) {
  const targets = Array.isArray(target) ? target : [target];
  const titelPlain = (sec) => String(sec.titel).replace(/<[^>]+>/g, "");
  const prismExtra = targets.includes("oberflaecheninhalt")
    ? /: (Flächeninhalt A|Umfang u|Seite [a-d])$/
    : /: Flächeninhalt A$/;
  const keep = (sec) => {
    const t = titelPlain(sec);
    if (
      sz.koerper === "prisma" &&
      /^Grundfläche \(/.test(t) &&
      prismExtra.test(t)
    )
      return true;
    if (targets.includes("volumen") && /^Volumen V$/.test(t)) return true;
    if (targets.includes("oberflaecheninhalt") && /Oberflächeninhalt/.test(t))
      return true;
    if (targets.includes("masse") && /^Masse m$/.test(t)) return true;
    return false;
  };
  let sections = result.schritte.filter(keep);
  if (
    !sections.some((sec) =>
      /^(Volumen V|Oberflächeninhalt|Masse m)/.test(
        titelPlain(sec).replace(/\s+A.*$/, ""),
      ),
    )
  )
    sections = result.schritte;
  const html = Solid.schritteZuHtml(
    "koerper",
    result.bezeichnung,
    result.gegeben,
    sections,
    {
      einheit: result.einheit,
      stellen: 2,
      given: false,
      inlineStil: true,
      formelsatz: "tex",
      titel: "Ausführlicher Lösungsweg",
    },
  );
  const dichte = targets.includes("masse")
    ? `<div style="margin-bottom:0.4rem;">${material.custom ? "Gegebene Dichte" : `Dichte von ${material.name} (Tafelwerk)`}: \\( \\rho = ${calculatorComma(material.dichte)}\\,\\text{g/cm}^3 \\)</div>`
    : "";
  return dichte + html;
}

*/
/**
 * Baut eine Körperaufgabe. spec = { body, zeichnung }. Liefert { textDisplay, textPrint, solution, answer }.
 * Gerechnet wird mit dem MTGSolidSolver (exakt wie am Taschenrechner, Anzeige auf 2 Nachkommastellen).
 */
/*
function buildCalculatorSolidTask(
  {
    body,
    zeichnung,
    target: configuredTarget = null,
    variant = "gemischt",
    representation = "schraegbild",
    labels = true,
    hiddenEdges = true,
    drawingSize = 420,
    materialMode = "stoff",
    material: configuredMaterial = "Aluminium",
    density = 2.7,
  },
  isQuizMode,
  detailedSolutions = true,
) {
  calcLengthUnit = calcRandomLengthUnit();
  const Solid = holeCalculatorSolver(
    "MTGSolidSolver",
    "../js/solver/solid-solver.js",
  );
  const Renderer = zeichnung
    ? holeCalculatorSolver(
        "MTGKoerperRenderer",
        "../js/renderer/solid-renderer.js",
      )
    : null;
  const meta = CALC_SOLID_BODIES[body];
  const target =
    configuredTarget && CALC_SOLID_TARGETS[configuredTarget]
      ? configuredTarget
      : pick([
          "volumen",
          "oberflaecheninhalt",
          "masse",
          "volumen_oberflaecheninhalt",
          "alles",
        ]);
  const ziel = CALC_SOLID_TARGETS[target];
  const requestedTargets =
    target === "volumen_oberflaecheninhalt"
      ? ["volumen", "oberflaecheninhalt"]
      : target === "alles"
        ? ["volumen", "oberflaecheninhalt", "masse"]
        : [target];
  const needsMass = requestedTargets.includes("masse");
  const scenarioTarget = requestedTargets.includes("oberflaecheninhalt")
    ? "oberflaecheninhalt"
    : requestedTargets[0];
  const solverOpt = {
    einheit: { laenge: calcLengthUnit, dichte: "g/cm³" },
    rundung: "exakt",
    stellen: 2,
    formelsatz: "tex",
  };
  const standard =
    variant === "standard"
      ? true
      : variant === "weiterfuehrend"
        ? false
        : chance(CALC_SOLID_STANDARD_SHARE);

  let sz,
    result,
    material = null;
  for (let versuch = 0; versuch < 30; versuch++) {
    sz = CALC_SOLID_SCENARIOS[body](scenarioTarget, standard);
    if (needsMass) {
      if (materialMode === "dichte") {
        const dichte = Number(density);
        if (!Number.isFinite(dichte) || dichte <= 0)
          throw new Error("Die Dichte muss eine Zahl größer als 0 sein.");
        material = { name: "angegebene Dichte", dichte, custom: true };
      } else {
        const stoff =
          Solid.stoffe.find((s) => s.name === configuredMaterial) ??
          pick(Solid.stoffe);
        material = {
          name: stoff.name,
          dichte: Solid.stoffdichte(stoff, solverOpt.einheit.dichte),
        };
      }
    }
    const eingabe = material
      ? { ...sz.masse, dichte: material.dichte }
      : sz.masse;
    result = Solid.berechne(
      sz.koerper,
      eingabe,
      sz.grundflaeche
        ? { ...solverOpt, grundflaeche: sz.grundflaeche }
        : solverOpt,
    );
    if (
      !material ||
      material.custom ||
      (result.koerpermasse >= CALC_SOLID_MASS_RANGE_G[0] &&
        result.koerpermasse <= CALC_SOLID_MASS_RANGE_G[1])
    )
      break;
  }

  const stoffSatz = material
    ? material.custom
      ? ` Die Dichte beträgt ${calcVal("\\rho", material.dichte, "g/cm", 3)}.`
      : ` ${meta.nom} besteht aus ${material.name}. Entnimm die Dichte dem Tafelwerk.`
    : "";
  const kopf = (text) => `<div>${text}</div>`;

  let textDisplay, textPrint;
  if (zeichnung) {
    const frage = `${stoffSatz ? `${stoffSatz.trim()} ` : ""}Berechne ${ziel.wort} ${meta.gen}.`;
    const svg = calcSolidSvg(Renderer, result, sz, {
      representation,
      labels,
      hiddenEdges,
      drawingSize,
    });
    const zusatz = sz.zusatz ? `<div>${sz.zusatz}</div>` : "";
    textDisplay = `<div class="builder-drawing-layout" style="display:grid;grid-template-columns:minmax(0,1fr) ${drawingSize}px;align-items:start;gap:1rem;width:100%;">
			<div class="builder-drawing-layout-text" style="min-width:0;">${kopf(frage)}${zusatz}</div>
			${svg}
		</div>`;
    textPrint = textDisplay;
  } else {
    textDisplay = `${sz.satz}${stoffSatz}<br>Zeichne zuerst eine Skizze des Körpers und trage die gegebenen Maße ein.<br>Berechne dann ${ziel.wort} ${meta.gen}.`;
    textPrint = textDisplay;
  }

  let solution,
    answer = null;
  if (isQuizMode) {
    if (detailedSolutions) {
      const ausfuehrlich = !(
        sz.alt ||
        sz.extra ||
        (sz.vorzeilen && sz.vorzeilen.length)
      );
      solution = ausfuehrlich
        ? calcSolidDetailedSolution(
            Solid,
            sz,
            result,
            requestedTargets,
            material,
          )
        : calcSolidShortSolution(sz, result, requestedTargets, material);
    } else {
      solution = calcSolidShortSolution(sz, result, requestedTargets, material);
    }
    answer =
      requestedTargets.length === 1
        ? {
            kind: "number",
            value: Number(
              CALC_SOLID_TARGETS[requestedTargets[0]]
                .ergebnis(result)
                .toFixed(2),
            ),
            unit: CALC_SOLID_TARGETS[requestedTargets[0]].unit,
          }
        : {
            kind: "list",
            values: requestedTargets.map((item) =>
              Number(CALC_SOLID_TARGETS[item].ergebnis(result).toFixed(2)),
            ),
            units: requestedTargets.map(
              (item) => CALC_SOLID_TARGETS[item].unit,
            ),
          };
  } else {
    solution = detailedSolutions
      ? calcSolidDetailedSolution(Solid, sz, result, requestedTargets, material)
      : calcSolidShortSolution(sz, result, requestedTargets, material);
  }
  return { textDisplay, textPrint, solution, answer };
}

const parseTriangleBuilderKey = (key) => {
  if (typeof key !== "string" || !key.startsWith("dreiecksbaukasten|"))
    return null;
  const parts = key.split("|");
  if (parts.length < 13) return null;
  return {
    group: parts[1],
    solver: parts[2],
    drawing: parts[3],
    targets: parts[4],
    labels: parts[5] === "1",
    vertices: parts[6] === "1",
    angles: parts[7] === "1",
    rightMark: parts[8] === "1",
    angleArcs: parts[9] === "1",
    highlight: parts[10] === "1",
    areaFill: parts[11] === "1",
    helperLines: parts[12] === "1",
    detailedSolutions: parts[13] !== "0",
    drawingSize:
      Number(parts[14]) > 0
        ? Math.max(100, Math.min(800, Number(parts[14])))
        : 400,
  };
};

const parseSolidBuilderKey = (key) => {
  if (typeof key !== "string" || !key.startsWith("koerperbaukasten|"))
    return null;
  const parts = key.split("|");
  if (parts.length < 8) return null;
  return {
    body: parts[1],
    target: parts[2] === "zufaellig" ? null : parts[2],
    variant: parts[3],
    drawing: parts[4] === "zeichnung",
    representation: parts[5],
    labels: parts[6] === "1",
    hiddenEdges: parts[7] === "1",
    materialMode: parts[8] === "dichte" ? "dichte" : "stoff",
    material: parts[9] || "Aluminium",
    density: Number(parts[10]) > 0 ? Number(parts[10]) : 2.7,
    detailedSolutions: parts[11] !== "0",
    drawingSize:
      Number(parts[12]) > 0
        ? Math.max(100, Math.min(800, Number(parts[12])))
        : 420,
  };
};

*/
function createCalculatorTask(type, grade = 5, options = {}) {
  if (typeof grade === "string") {
    const parsed = parseInt(grade.replace(/\D/g, ""), 10);
    grade = Number.isFinite(parsed) ? parsed : 5;
  } else if (!Number.isFinite(grade)) {
    grade = 5;
  }

  /*
  const isQuizMode = options?.mode === "quiz";
  let answer = null;

  let s = "";
  let textDisplay = "",
    textPrint = "";
  */

  switch (type) {
    case "dreiecke_zeichnen": {
      // Die Konstruktion verwendet bewusst dieselbe Aufgabe wie der Standardmodus.
      return createTask(type, grade, { ...options, mode: "default" });
    }
    default: {
      /*
      const solidBuilderConfig = parseSolidBuilderKey(type);
      if (solidBuilderConfig) {
        const built = buildCalculatorSolidTask(
          {
            body: solidBuilderConfig.body,
            zeichnung: solidBuilderConfig.drawing,
            target: solidBuilderConfig.target,
            variant: solidBuilderConfig.variant,
            representation: solidBuilderConfig.representation,
            labels: solidBuilderConfig.labels,
            hiddenEdges: solidBuilderConfig.hiddenEdges,
            materialMode: solidBuilderConfig.materialMode,
            material: solidBuilderConfig.material,
            density: solidBuilderConfig.density,
            drawingSize: solidBuilderConfig.drawingSize,
          },
          isQuizMode,
          solidBuilderConfig.detailedSolutions,
        );
        textDisplay = built.textDisplay;
        textPrint = built.textPrint;
        s = built.solution;
        answer = built.answer;
        break;
      }
      const triangleBuilderConfig = parseTriangleBuilderKey(type);
      if (triangleBuilderConfig) {
        const triangleVariant =
          triangleBuilderConfig.drawing === "zeichnung"
            ? triangleBuilderConfig.targets === "alle" ||
              triangleBuilderConfig.targets === "seiten_winkel"
              ? "zeichnung_alle"
              : "zeichnung_ein_wert"
            : triangleBuilderConfig.drawing === "skizze"
              ? triangleBuilderConfig.targets === "alle" ||
                triangleBuilderConfig.targets === "seiten_winkel"
                ? "skizze_alle"
                : "skizze_ein_wert"
              : chance(0.5)
                ? triangleBuilderConfig.targets === "alle" ||
                  triangleBuilderConfig.targets === "seiten_winkel"
                  ? "zeichnung_alle"
                  : "zeichnung_ein_wert"
                : triangleBuilderConfig.targets === "alle" ||
                    triangleBuilderConfig.targets === "seiten_winkel"
                  ? "skizze_alle"
                  : "skizze_ein_wert";
        const built = buildCalculatorTriangleTask(
          isQuizMode,
          triangleVariant,
          triangleBuilderConfig.group === "right",
          triangleBuilderConfig,
          triangleBuilderConfig.detailedSolutions,
        );
        textDisplay = built.textDisplay;
        textPrint = built.textPrint;
        s = built.solution;
        answer = built.answer;
        break;
      }
      */
      return null;
    }
  }

  /*
  return {
    type,
    textDisplay: formatUtils.formatStandaloneMath(textDisplay),
    textPrint: formatUtils.formatStandaloneMath(textPrint),
    solution: formatUtils.formatStandaloneMath(s),
    answer,
  };
  */
}
