// Ohne eigene Unterteilung liefert eine Aufgabenart alle ihre Beispiele.
function section(type, title, video) {
  const [hint, ...examples] = lexikonBeispiele[type];
  title ??= MTGTaskTypes.definitions[type].label;
  return { type, title, hint, examples, video: video ?? title, quiz: [type] };
}

// Nummerierung ab 1, wie in der Beispielsammlung.
function variant(type, title, numbers, video, diagram) {
  return {
    type,
    title,
    video: video ?? title,
    diagram,
    quiz: [type],
    mixed: true,
    examples: numbers.map((number) => lexikonBeispiele[type][number]),
  };
}

function quizVariant(type, id, number, title, video) {
  const part = variant(type, title, [number], video);
  part.variant = id;
  part.mixed = false;
  if (!MTGTaskTypes.quizVariantChoices[type]?.[id]) part.quiz = [];
  return part;
}

const conversions = "brueche_umwandeln";
const conversionIds = [
  "frac_to_dec",
  "dec_to_frac",
  "frac_to_perc",
  "perc_to_frac",
  "frac_to_mixed",
  "mixed_to_frac",
  "dec_to_perc",
  "perc_to_dec",
];
const integers = "ganze_zahlen_addieren_subtrahieren";
const fractions = "brueche_multiplizieren_dividieren";
const equations = "lineare_gleichungen";
const angles = "winkelsaetze";
// Ziele sind Aufgabenarten mit einem eindeutigen Abschnitt im Lexikon.
const relatedSections = {
  teilbarkeitsregeln: ["teiler"],
  teiler: ["primzahlen", "brueche_kuerzen"],
  brueche_kuerzen: ["teiler"],
  brueche_ordnen: ["brueche_addieren_subtrahieren", "zahlengerade"],
  brueche_addieren_subtrahieren: ["brueche_kuerzen"],
  brueche_umwandeln: ["brueche_kuerzen", "brueche_umwandlungstabelle"],
  bruchterme_berechnen: ["vorrang", "brueche_umwandlungstabelle"],
  anteile: ["brueche_kuerzen", "prozentrechnung"],
  proportionalitaet: ["indirekte_proportionalitaet", "prozentrechnung"],
  indirekte_proportionalitaet: ["proportionalitaet"],
  prozentrechnung: ["proportionalitaet", "prozentuale_veraenderung"],
  prozentuale_veraenderung: ["prozentrechnung"],
  zinsen: ["prozentrechnung"],
  zinseszins: ["zinsen"],
  terme_berechnen: ["termtabellen", "vorrang"],
  terme_umformen: ["terme_zusammenfassen"],
  lineare_gleichungen_einfach: ["umkehraufgabe", "lineare_gleichungen"],
  lineare_gleichungen_umstellen: [
    "formel_umstellen",
    "lineare_funktionen_zeichnen",
  ],
  lineare_funktionen_zeichnen: ["lineare_gleichungen", "funktionen"],
  funktionen: ["lineare_funktionen_zeichnen"],
  statistik: ["wahrscheinlichkeiten"],
  baumdiagramme: ["wahrscheinlichkeiten"],
  wahrscheinlichkeiten: ["baumdiagramme"],
  winkel: ["prozentrechnung"],
  winkelsaetze: ["winkel"],
  dreiecke_zeichnen: ["winkel", "geometrie"],
  vierecke_zeichnen: ["geometrie"],
  geometrie: ["einheiten", "formel_umstellen"],
  formel_umstellen: ["geometrie"],
  koerper: ["geometrie"],
  ueberschlag: ["runden"],
};
const lexikonTopics = [
  {
    title: "Grundrechenarten",
    parts: [
      section(
        "natuerliche_zahlen_addieren_subtrahieren",
        "Natürliche Zahlen addieren und subtrahieren",
      ),
      section(
        "natuerliche_zahlen_multiplizieren_dividieren",
        "Natürliche Zahlen multiplizieren und dividieren",
      ),
      section("additionstabellen"),
      section("subtraktionstabellen"),
      section("multiplikationstabellen"),
      section("umkehraufgabe"),
    ],
  },
  {
    title: "Schriftliches Rechnen",
    quiz: [
      "schriftliche_addition_subtraktion",
      "schriftliche_multiplikation_division",
    ],
    hint: "Stellenwerte untereinander schreiben. Überträge beachten.",
    parts: [
      variant(
        "schriftliche_addition_subtraktion",
        "Schriftliche Addition",
        [1],
      ),
      variant(
        "schriftliche_addition_subtraktion",
        "Schriftliche Subtraktion",
        [2],
      ),
      variant(
        "schriftliche_multiplikation_division",
        "Schriftliche Multiplikation",
        [1],
      ),
      variant(
        "schriftliche_multiplikation_division",
        "Schriftliche Division",
        [2],
      ),
    ],
  },
  {
    title: "Teilbarkeit",
    parts: [
      section("teilbarkeitsregeln"),
      section("teiler"),
      section("primzahlen"),
    ],
  },
  {
    title: "Ganze Zahlen",
    hint: lexikonBeispiele[integers][0],
    quiz: [integers, "ganze_zahlen_multiplizieren_dividieren"],
    parts: [
      quizVariant(integers, "add", 1, "Addition", "Ganze Zahlen addieren"),
      quizVariant(
        integers,
        "subtract",
        2,
        "Subtraktion",
        "Ganze Zahlen subtrahieren",
      ),
      section(
        "ganze_zahlen_multiplizieren_dividieren",
        "Multiplikation und Division",
        "Ganze Zahlen multiplizieren und dividieren",
      ),
    ],
  },
  {
    title: "Dezimalbrüche",
    parts: [
      section(
        "dezimalbrueche_addieren_subtrahieren",
        "Addition und Subtraktion",
        "Dezimalzahlen addieren und subtrahieren",
      ),
      section(
        "dezimalbrueche_multiplizieren_dividieren",
        "Multiplikation und Division",
        "Dezimalzahlen multiplizieren und dividieren",
      ),
    ],
  },
  {
    title: "Potenzen und Wurzeln",
    quiz: ["potenzen", "zehnerpotenzen_multiplizieren_dividieren"],
    parts: [
      variant("potenzen", "Potenzen", [1, 3]),
      variant("potenzen", "Quadratwurzeln", [2]),
      section(
        "zehnerpotenzen_multiplizieren_dividieren",
        "Zehnerpotenzen multiplizieren und dividieren",
      ),
    ],
  },
  {
    title: "Brüche umwandeln",
    quiz: [conversions, "brueche_umwandlungstabelle"],
    parts: [
      ...conversionIds.map((id, index) => {
        const name =
          id === "frac_to_mixed"
            ? "Unechter Bruch → gemischte Zahl"
            : MTGTaskTypes.variantChoices[conversions][id];
        return quizVariant(
          conversions,
          id,
          index + 1,
          name,
          name.replace(" → ", " in ") + " umwandeln",
        );
      }),
      section(
        "brueche_umwandlungstabelle",
        "Umwandlungstabelle",
        "Umwandlungstabelle Bruch Dezimalzahl Prozent",
      ),
    ],
  },
  {
    title: "Bruchrechnung",
    parts: [
      section("brueche_kuerzen"),
      section("brueche_ordnen"),
      section(
        "brueche_addieren_subtrahieren",
        "Brüche addieren und subtrahieren",
      ),
      {
        ...quizVariant(fractions, "multiply", 1, "Brüche multiplizieren"),
        hint: "Zähler mal Zähler, Nenner mal Nenner.",
      },
      {
        ...quizVariant(fractions, "divide", 2, "Brüche dividieren"),
        hint: "Mit dem Kehrwert des zweiten Bruchs multiplizieren.",
      },
      quizVariant(
        fractions,
        "scale",
        3,
        "Bruch vervielfachen",
        "Bruch mit natürlicher Zahl multiplizieren",
      ),
      quizVariant(
        fractions,
        "share",
        4,
        "Bruch teilen",
        "Bruch durch natürliche Zahl teilen",
      ),
      section("bruchterme_berechnen"),
    ],
  },
  {
    title: "Zuordnungen",
    parts: [
      section(
        "proportionalitaet",
        "Direkte Proportionalität",
        "Direkt proportionaler Dreisatz mit Tabelle",
      ),
      section(
        "indirekte_proportionalitaet",
        "Indirekte Proportionalität",
        "Antiproportionaler Dreisatz mit Tabelle",
      ),
    ],
  },
  {
    title: "Prozentrechnung",
    hint: lexikonBeispiele.prozentrechnung[0],
    parts: [
      {
        ...section(
          "prozentrechnung",
          "Grundwert, Prozentwert und Prozentsatz",
          "Prozentrechnung Dreisatz Tabelle Grundwert Prozentwert Prozentsatz",
        ),
        hint: "",
      },
      section(
        "prozentuale_veraenderung",
        "Prozentuale Veränderung",
        "Dreisatz Tabelle vermehrter und verminderter Grundwert Rabatt Aufschlag",
      ),
      quizVariant("prozent_alltag", "mwst", 1, "Mehrwertsteuer, Netto und Brutto"),
      quizVariant("prozent_alltag", "skonto", 2, "Rabatt und Skonto"),
      quizVariant("prozent_alltag", "angebote", 3, "Angebote vergleichen"),
      quizVariant("prozent_alltag", "wertverlust", 4, "Jährlicher Wertverlust"),
    ],
  },
  {
    title: "Zinsrechnung",
    parts: [
      section(
        "zinsen",
        "Jahres- und Monatszinsen, Kapital und Zinssatz",
        "Zinsrechnung Monatszinsen Dreisatz Tabelle",
      ),
      {
        ...variant(
          "zinseszins",
          "Zinseszins bei Geldanlagen",
          [1],
          "Zinseszins Geldanlage Tabelle",
        ),
        hint: lexikonBeispiele.zinseszins[0],
      },
      {
        ...variant(
          "zinseszins",
          "Kreditrückzahlung",
          [2],
          "Kredit Tilgung Restschuld Tabelle",
        ),
        hint: "Schulden plus Jahreszinsen minus Rate ergeben die Restschuld. Zinsen auf Cent runden. Alle Beträge in Euro.",
      },
    ],
  },
  {
    title: "Terme",
    parts: [
      section("terme_berechnen"),
      section("terme_zusammenfassen"),
      section("terme_umformen"),
      section("termtabellen"),
    ],
  },
  {
    title: "Lineare Gleichungen",
    common: [lexikonBeispiele[equations][1]],
    video: "Lineare Gleichungen lösen Äquivalenzumformungen",
    quiz: [
      "lineare_gleichungen_einfach",
      equations,
      "lineare_gleichungen_beidseitig",
    ],
    parts: [
      section(
        "lineare_gleichungen_einfach",
        "Einfache Gleichungen",
        "Einfache lineare Gleichungen lösen",
      ),
      {
        ...section(
          equations,
          "Gleichungen in zwei Schritten",
          "Lineare Gleichungen in zwei Schritten lösen",
        ),
        examples: lexikonBeispiele[equations].slice(2),
      },
      section(
        "lineare_gleichungen_beidseitig",
        "Gleichungen in drei Schritten",
        "Lineare Gleichungen mit x auf beiden Seiten lösen",
      ),
      section(
        "lineare_gleichungen_umstellen",
        "Nach y umstellen",
        "Lineare Gleichungen nach y auflösen",
      ),
    ],
  },
  {
    title: "Funktionen",
    parts: [
      section("funktionen", "Funktionswerte und Wertetabellen"),
      section("lineare_funktionen_zeichnen"),
    ],
  },
  {
    title: "Statistik",
    hint: lexikonBeispiele.statistik[0],
    common: [lexikonBeispiele.statistik[1]],
    quiz: ["statistik"],
    parts: [
      variant("statistik", "Arithmetisches Mittel", [2]),
      variant(
        "statistik",
        "Median und Zentralwert",
        [3, 7],
        "Median Zentralwert gerade ungerade Anzahl",
      ),
      variant("statistik", "Modalwert", [4], "Modalwert Modus Statistik"),
      variant("statistik", "Spannweite", [5], "Spannweite Statistik"),
      {
        ...variant("statistik", "Relative Häufigkeit", [6]),
        quiz: ["wahrscheinlichkeiten"],
      },
    ],
  },
  {
    title: "Wahrscheinlichkeitsrechnung",
    parts: [
      section("wahrscheinlichkeiten", "Einstufige Zufallsversuche"),
      section("baumdiagramme"),
    ],
  },
  {
    title: "Winkel",
    quiz: [angles],
    parts: [
      section("winkel", "Winkelarten und Winkelberechnung"),
      variant(angles, "Nebenwinkel", [1], "Winkelsätze Nebenwinkel", 0),
      variant(angles, "Scheitelwinkel", [2], "Winkelsätze Scheitelwinkel", 0),
      variant(angles, "Stufenwinkel", [3], "Stufenwinkel an Parallelen", 1),
      variant(angles, "Wechselwinkel", [4], "Wechselwinkel an Parallelen", 1),
      variant(angles, "Innenwinkelsumme im Dreieck", [5], undefined, 2),
      variant(angles, "Außenwinkel im Dreieck", [6], undefined, 2),
    ],
  },
  {
    title: "Dreiecke konstruieren",
    hint: lexikonBeispiele.dreiecke_zeichnen[0],
    parts: ["SSS", "WSW", "SWS", "SsW"].map((name, i) =>
      variant(
        "dreiecke_zeichnen",
        name,
        [i + 1],
        "Dreieck konstruieren Kongruenzsatz " + name,
      ),
    ),
  },
  ...[
    "runden",
    "ueberschlag",
    "einheiten",
    "wortterme",
    "vorrang",
    "zahlengerade",
    "anteile",
    "formel_umstellen",
    "geometrie",
    "koerper",
    "vierecke_zeichnen",
    "wahr_falsch",
  ].map((type) => {
    const part = section(type);
    if (type === "koerper") {
      part.title = part.video = "Schrägbilder";
      part.quiz = [];
    }
    if (type === "geometrie")
      part.title = part.video = "Flächeninhalt und Umfang ebener Figuren";
    if (type === "anteile")
      part.video = "Anteile berechnen mit Dreisatz Tabelle";
    return { title: part.title, parts: [part] };
  }),
];
