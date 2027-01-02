// ==============================================================
// AUFGABEN-TYP-DEFINITIONEN
// ==============================================================
//
// Einzige Quelle der Wahrheit für alle Aufgabentypen.
//
// - Die Reihenfolge der Einträge ist die Anzeigereihenfolge (Dropdown usw.).
// - shareLinkId: eindeutige Nummer zur Kodierung in Freigabelinks.
// - label: Anzeigename.
// - topic: Themen-ID für die Aufgabenauswahl. Die Reihenfolge steht in TASK_TOPICS.
// - from: erste Klassenstufe, ab der der Typ angeboten wird (gilt für alle
//   Modi, bis einschließlich Klasse 10).
// - modes: Modi, in denen der Typ angeboten wird.
//     default    = ohne Taschenrechner
//     calculator = mit Taschenrechner
//     quiz       = automatisches Quiz
// - hasHelp: optional; true, wenn Aufgaben dieses Typs Hinweise enthalten können.
// - punkte: optionale Maximalpunktzahl für den Arbeitsblattdruck, z. B. punkte: 3.
//   Ohne Angabe gilt 0. Ein erzeugter Aufgabenwert kann die Vorgabe überschreiben.
// - 'grundschule' ist eine eigene Stufe vor Klasse 5: Ein Typ mit
//   from: 'grundschule' gilt nur dort, und Typen mit from: 'klasse5' oder höher
//   erscheinen nie in der Grundschule.

const TASK_GRADES = Object.freeze([
  "grundschule",
  "klasse5",
  "klasse6",
  "klasse7",
  "klasse8",
  "klasse9",
  "klasse10",
]);
const TASK_MODES = Object.freeze(["default", "calculator", "quiz"]);
const TASK_TOPICS = Object.freeze({
  grundschule: "Grundschulaufgaben",
  rechnen: "Arithmetik",
  zahlen_groessen: "Zahlen und Größen",
  brueche: "Brüche",
  proportionalitaet: "Proportionalität",
  terme: "Terme",
  gleichungen_funktionen: "Gleichungen und Funktionen",
  stochastik: "Wahrscheinlichkeitsrechnung und Statistik",
  geometrie: "Geometrie",
  gemischt: "Themenübergreifend",
  sach: "Sachaufgaben",
  sach_teile: "Sachaufgaben mit Teilaufgaben",
});

const taskTypeDefinitions = {
  einmaleins_2: {
    shareLinkId: 0,
    topic: "grundschule",
    label: "2er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_2: {
    shareLinkId: 1,
    topic: "grundschule",
    label: "geteilt durch 2",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  einmaleins_3: {
    shareLinkId: 2,
    topic: "grundschule",
    label: "3er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_3: {
    shareLinkId: 3,
    topic: "grundschule",
    label: "geteilt durch 3",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  einmaleins_4: {
    shareLinkId: 4,
    topic: "grundschule",
    label: "4er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_4: {
    shareLinkId: 5,
    topic: "grundschule",
    label: "geteilt durch 4",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  einmaleins_5: {
    shareLinkId: 6,
    topic: "grundschule",
    label: "5er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_5: {
    shareLinkId: 7,
    topic: "grundschule",
    label: "geteilt durch 5",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  einmaleins_6: {
    shareLinkId: 8,
    topic: "grundschule",
    label: "6er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_6: {
    shareLinkId: 9,
    topic: "grundschule",
    label: "geteilt durch 6",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  einmaleins_7: {
    shareLinkId: 10,
    topic: "grundschule",
    label: "7er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_7: {
    shareLinkId: 11,
    topic: "grundschule",
    label: "geteilt durch 7",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  einmaleins_8: {
    shareLinkId: 12,
    topic: "grundschule",
    label: "8er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_8: {
    shareLinkId: 13,
    topic: "grundschule",
    label: "geteilt durch 8",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  einmaleins_9: {
    shareLinkId: 14,
    topic: "grundschule",
    label: "9er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_9: {
    shareLinkId: 15,
    topic: "grundschule",
    label: "geteilt durch 9",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  einmaleins_10: {
    shareLinkId: 16,
    topic: "grundschule",
    label: "10er-Reihe",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  geteilt_durch_10: {
    shareLinkId: 17,
    topic: "grundschule",
    label: "geteilt durch 10",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  addition_bis_10: {
    shareLinkId: 18,
    topic: "grundschule",
    label: "Addition bis 10",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  subtraktion_bis_10: {
    shareLinkId: 19,
    topic: "grundschule",
    label: "Subtraktion bis 10",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  addition_bis_20: {
    shareLinkId: 20,
    topic: "grundschule",
    label: "Addition bis 20",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  subtraktion_bis_20: {
    shareLinkId: 21,
    topic: "grundschule",
    label: "Subtraktion bis 20",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  addition_bis_50: {
    shareLinkId: 22,
    topic: "grundschule",
    label: "Addition bis 50",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  subtraktion_bis_50: {
    shareLinkId: 23,
    topic: "grundschule",
    label: "Subtraktion bis 50",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  addition_bis_100: {
    shareLinkId: 24,
    topic: "grundschule",
    label: "Addition bis 100",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  subtraktion_bis_100: {
    shareLinkId: 25,
    topic: "grundschule",
    label: "Subtraktion bis 100",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  addition_bis_1000: {
    shareLinkId: 26,
    topic: "grundschule",
    label: "Addition bis 1000",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  subtraktion_bis_1000: {
    shareLinkId: 27,
    topic: "grundschule",
    label: "Subtraktion bis 1000",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  kleines_1x1_multiplikation: {
    shareLinkId: 28,
    topic: "grundschule",
    label: "Kleines 1×1 Multiplikation",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  kleines_1x1_division: {
    shareLinkId: 29,
    topic: "grundschule",
    label: "Kleines 1×1 Division",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  kleines_1x1_komplett: {
    shareLinkId: 30,
    topic: "grundschule",
    label: "Kleines 1×1 komplett",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  addition_subtraktion_bis_20: {
    shareLinkId: 31,
    topic: "grundschule",
    label: "+ und - bis 20",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  addition_subtraktion_bis_100: {
    shareLinkId: 32,
    topic: "grundschule",
    label: "+ und - bis 100",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  addition_subtraktion_bis_1000: {
    shareLinkId: 33,
    topic: "grundschule",
    label: "+ und - bis 1000",
    from: "grundschule",
    modes: ["default", "quiz"],
  },
  runden: {
    shareLinkId: 57,
    topic: "zahlen_groessen",
    label: "Zahlen runden",
    from: "klasse5",
    modes: ["default", "quiz"],
    hasHelp: true,
  },
  ueberschlag: {
    shareLinkId: 58,
    topic: "zahlen_groessen",
    label: "Überschlag",
    from: "klasse5",
    modes: ["default"],
    hasHelp: true,
  },
  teilbarkeitsregeln: {
    shareLinkId: 123,
    topic: "zahlen_groessen",
    label: "Teilbarkeitsregeln",
    from: "klasse5",
    modes: ["default", "quiz"],
    hasHelp: true,
  },
  zahlenfolgen: {
    shareLinkId: 152,
    topic: "zahlen_groessen",
    label: "Zahlenfolgen",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  rechenzeichen: {
    shareLinkId: 153,
    topic: "rechnen",
    label: "Rechenzeichen einsetzen",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  uhrzeit: {
    shareLinkId: 154,
    topic: "zahlen_groessen",
    label: "Uhrzeit ablesen",
    from: "klasse5",
    modes: ["default"],
  },
  zahlenmauern: {
    shareLinkId: 155,
    topic: "rechnen",
    label: "Zahlenmauern",
    from: "klasse5",
    modes: ["default"],
  },
  magische_quadrate: {
    shareLinkId: 156,
    topic: "rechnen",
    label: "Magische Quadrate",
    from: "klasse5",
    modes: ["default"],
  },
  teiler: {
    shareLinkId: 34,
    topic: "zahlen_groessen",
    label: "Teiler",
    from: "klasse5",
    modes: ["default"],
    hasHelp: true,
  },
  kgv_ggt: {
    shareLinkId: 167,
    topic: "zahlen_groessen",
    label: "kgV und ggT",
    from: "klasse5",
    modes: ["default", "calculator", "quiz"],
  },
  primzahlen: {
    shareLinkId: 35,
    topic: "zahlen_groessen",
    label: "Primzahlen",
    from: "klasse5",
    modes: ["default"],
    hasHelp: true,
  },
  groessen_plus_minus: {
    shareLinkId: 168,
    topic: "zahlen_groessen",
    label: "Größen +/−",
    from: "klasse5",
    modes: ["default", "calculator", "quiz"],
  },
  einheiten: {
    hasHelp: true,
    shareLinkId: 36,
    topic: "zahlen_groessen",
    label: "Einheiten",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  wortterme: {
    shareLinkId: 69,
    topic: "rechnen",
    label: "Wortterme",
    from: "klasse5",
    modes: ["default"],
    hasHelp: true,
  },
  schriftliche_addition_subtraktion: {
    shareLinkId: 40,
    topic: "rechnen",
    label: "schriftlich rechnen +/-",
    from: "klasse5",
    modes: ["default"],
  },
  schriftliche_multiplikation_division: {
    shareLinkId: 41,
    topic: "rechnen",
    label: "schriftlich rechnen ×/÷",
    from: "klasse5",
    modes: ["default"],
    punkte: 2,
  },
  natuerliche_zahlen_addieren_subtrahieren: {
    shareLinkId: 38,
    topic: "rechnen",
    label: "Natürliche Zahlen +/-",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  natuerliche_zahlen_multiplizieren_dividieren: {
    shareLinkId: 39,
    topic: "rechnen",
    label: "Natürliche Zahlen ×/÷",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  umkehraufgabe: {
    shareLinkId: 117,
    topic: "rechnen",
    label: "Umkehraufgabe",
    from: "klasse5",
    modes: ["default", "quiz"],
    hasHelp: true,
  },
  ganze_zahlen_addieren_subtrahieren: {
    shareLinkId: 42,
    topic: "rechnen",
    label: "Ganze Zahlen +/-",
    from: "klasse7",
    modes: ["default", "quiz"],
    hasHelp: true,
  },
  ganze_zahlen_multiplizieren_dividieren: {
    shareLinkId: 43,
    topic: "rechnen",
    label: "Ganze Zahlen ×/÷",
    from: "klasse7",
    modes: ["default", "quiz"],
    hasHelp: true,
  },
  dezimalbrueche_addieren_subtrahieren: {
    shareLinkId: 44,
    topic: "brueche",
    label: "Dezimalbrüche +/-",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  dezimalbrueche_multiplizieren_dividieren: {
    shareLinkId: 45,
    topic: "brueche",
    label: "Dezimalbrüche ×/÷",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  potenzen: {
    shareLinkId: 37,
    topic: "rechnen",
    label: "Potenzen und Wurzeln",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  zehnerpotenzen_multiplizieren_dividieren: {
    shareLinkId: 46,
    topic: "rechnen",
    label: "Zehnerpotenzen ×/÷",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  vorrang: {
    shareLinkId: 47,
    topic: "terme",
    label: "Vorrangregeln",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  zahlengerade: {
    shareLinkId: 59,
    topic: "zahlen_groessen",
    label: "Zahlenstrahl",
    from: "klasse5",
    modes: ["default", "calculator", "quiz"],
  },
  additionstabellen: {
    shareLinkId: 48,
    topic: "rechnen",
    label: "Additionstabelle",
    from: "klasse5",
    modes: ["default"],
    punkte: 4,
  },
  subtraktionstabellen: {
    shareLinkId: 49,
    topic: "rechnen",
    label: "Subtraktionstabelle",
    from: "klasse5",
    modes: ["default"],
    punkte: 4,
  },
  multiplikationstabellen: {
    shareLinkId: 50,
    topic: "rechnen",
    label: "Multiplikationstabelle",
    from: "klasse5",
    modes: ["default"],
    punkte: 4,
  },
  termtabellen: {
    shareLinkId: 51,
    topic: "terme",
    label: "Termtabelle",
    from: "klasse5",
    modes: ["default"],
    punkte: 4,
  },
  brueche_darstellen: {
    shareLinkId: 127,
    topic: "brueche",
    label: "Brüche darstellen",
    from: "klasse5",
    modes: ["default", "quiz"],
  },
  brueche_verstehen: {
    shareLinkId: 128,
    topic: "brueche",
    label: "Brüche verstehen",
    hasHelp: true,
    from: "klasse6",
    modes: ["default", "quiz"],
  },
  brueche_kuerzen: {
    hasHelp: true,
    shareLinkId: 52,
    topic: "brueche",
    label: "Brüche kürzen und erweitern",
    from: "klasse6",
    modes: ["default", "quiz"],
  },
  brueche_ordnen: {
    hasHelp: true,
    shareLinkId: 56,
    topic: "brueche",
    label: "Brüche ordnen",
    from: "klasse6",
    modes: ["default", "quiz"],
  },
  brueche_umwandeln: {
    hasHelp: true,
    shareLinkId: 53,
    topic: "brueche",
    label: "Brüche umwandeln",
    from: "klasse6",
    modes: ["default", "quiz"],
  },
  brueche_umwandlungstabelle: {
    shareLinkId: 120,
    topic: "brueche",
    label: "Umwandlungstabelle",
    from: "klasse6",
    modes: ["default"],
    punkte: 3,
  },
  brueche_addieren_subtrahieren: {
    hasHelp: true,
    shareLinkId: 54,
    topic: "brueche",
    label: "Brüche +/-",
    from: "klasse6",
    modes: ["default", "quiz"],
    punkte: 2,
  },
  brueche_multiplizieren_dividieren: {
    hasHelp: true,
    shareLinkId: 55,
    topic: "brueche",
    label: "Brüche ×/÷",
    from: "klasse6",
    modes: ["default", "quiz"],
  },
  bruchterme_berechnen: {
    hasHelp: true,
    shareLinkId: 119,
    topic: "brueche",
    label: "Bruchterme berechnen",
    from: "klasse6",
    modes: ["default", "quiz"],
    punkte: 2,
  },
  anteile: {
    shareLinkId: 60,
    topic: "proportionalitaet",
    label: "Anteile berechnen",
    from: "klasse6",
    modes: ["default", "calculator", "quiz"],
  },
  massstab: {
    shareLinkId: 166,
    topic: "rechnen",
    label: "Maßstab",
    from: "klasse5",
    modes: ["default", "calculator", "quiz"],
  },
  proportionalitaet: {
    shareLinkId: 61,
    topic: "proportionalitaet",
    label: "Proportionalitäten",
    from: "klasse6",
    modes: ["default", "calculator", "quiz"],
  },
  indirekte_proportionalitaet: {
    shareLinkId: 124,
    topic: "proportionalitaet",
    label: "Indirekte Proportionalität",
    from: "klasse6",
    modes: ["default", "calculator", "quiz"],
  },
  prozentsaetze_darstellen: {
    shareLinkId: 169,
    topic: "proportionalitaet",
    label: "Prozentsätze darstellen",
    from: "klasse7",
    modes: ["default", "calculator", "quiz"],
  },
  prozent_alltag: {
    shareLinkId: 172,
    topic: "proportionalitaet",
    label: "Prozentrechnung im Alltag",
    from: "klasse7",
    modes: ["quiz"],
    hasHelp: true,
  },
  prozentrechnung: {
    shareLinkId: 62,
    topic: "proportionalitaet",
    label: "Prozentrechnung",
    from: "klasse7",
    modes: ["default", "calculator", "quiz"],
    punkte: 2,
  },
  prozentuale_veraenderung: {
    shareLinkId: 63,
    topic: "proportionalitaet",
    label: "Prozentuale Veränderung",
    from: "klasse7",
    modes: ["default", "calculator", "quiz"],
  },
  zinsen: {
    shareLinkId: 64,
    topic: "proportionalitaet",
    label: "Zinsrechnung",
    from: "klasse7",
    modes: ["default", "calculator", "quiz"],
  },
  zinseszins: {
    shareLinkId: 125,
    topic: "rechnen",
    label: "Zinseszins",
    from: "klasse7",
    modes: ["calculator"],
  },
  terme_zusammenfassen: {
    shareLinkId: 66,
    topic: "terme",
    label: "Terme zusammenfassen",
    from: "klasse7",
    modes: ["default", "quiz"],
  },
  terme_umformen: {
    shareLinkId: 67,
    topic: "terme",
    label: "Terme umformen",
    from: "klasse8",
    modes: ["default", "quiz"],
  },
  terme_berechnen: {
    shareLinkId: 68,
    topic: "terme",
    label: "Terme berechnen",
    from: "klasse5",
    modes: ["quiz"],
  },
  lineare_gleichungen_einfach: {
    shareLinkId: 118,
    topic: "gleichungen_funktionen",
    label: "Lin. Gleichungen (einfach)",
    from: "klasse7",
    modes: ["default", "calculator", "quiz"],
  },
  lineare_gleichungen: {
    shareLinkId: 70,
    topic: "gleichungen_funktionen",
    label: "Lin. Gleichungen (2 Schritte)",
    from: "klasse7",
    modes: ["default", "calculator", "quiz"],
    punkte: 2,
  },
  lineare_gleichungen_beidseitig: {
    shareLinkId: 71,
    topic: "gleichungen_funktionen",
    label: "Lin. Gleichungen (3 Schritte)",
    from: "klasse8",
    modes: ["default", "calculator", "quiz"],
    punkte: 2,
  },
  lineare_gleichungen_umstellen: {
    shareLinkId: 72,
    topic: "gleichungen_funktionen",
    label: "Lin. Gleichungen umstellen",
    from: "klasse8",
    modes: ["default", "calculator", "quiz"],
    punkte: 2,
  },
  lineare_gleichungssysteme: {
    shareLinkId: 165,
    topic: "gleichungen_funktionen",
    label: "Lineare Gleichungssysteme",
    from: "klasse8",
    modes: ["calculator"],
    punkte: 3,
  },
  quadratische_gleichungen: {
    shareLinkId: 129,
    topic: "gleichungen_funktionen",
    label: "Quadratische Gleichungen",
    from: "klasse9",
    modes: ["calculator", "quiz"],
    punkte: 3,
  },
  quadratische_normalform_umgeformt: {
    shareLinkId: 157,
    topic: "gleichungen_funktionen",
    label: "Umgeformte Normalform",
    from: "klasse9",
    modes: ["calculator"],
    punkte: 3,
  },
  formel_umstellen: {
    shareLinkId: 73,
    topic: "gleichungen_funktionen",
    label: "Formeln umstellen",
    from: "klasse8",
    modes: ["default", "calculator"],
    punkte: 2,
  },
  koerper: {
    shareLinkId: 170,
    topic: "geometrie",
    label: "Körper darstellen",
    from: "klasse5",
    modes: ["default", "calculator", "quiz"],
  },
  geometrie: {
    shareLinkId: 74,
    topic: "geometrie",
    label: "A und u ebener Figuren",
    from: "klasse5",
    modes: ["default", "calculator", "quiz"],
  },
  /* Baukastenaufgaben deaktiviert.
  rechtwinklige_dreiecke_baukasten: {
    shareLinkId: 114,
    topic: "geometrie",
    label: "Rechtwinklige-Dreieck-Baukasten",
    from: "klasse9",
    modes: ["calculator"],
  },
  allgemeine_dreiecke_baukasten: {
    shareLinkId: 115,
    topic: "geometrie",
    label: "Allgemeiner-Dreieck-Baukasten",
    from: "klasse10",
    modes: ["calculator"],
  },
  koerperbaukasten: {
    shareLinkId: 116,
    topic: "geometrie",
    label: "Körper-Baukasten",
    from: "klasse5",
    modes: ["calculator"],
  },
  */
  kombinatorik: {
    shareLinkId: 171,
    topic: "stochastik",
    label: "Kombinatorik",
    from: "klasse5",
    modes: ["default", "calculator", "quiz"],
  },
  statistik: {
    shareLinkId: 79,
    topic: "stochastik",
    label: "Statistik",
    from: "klasse9",
    modes: ["default", "calculator", "quiz"],
  },
  baumdiagramme: {
    shareLinkId: 122,
    topic: "stochastik",
    label: "Baumdiagramme",
    from: "klasse8",
    modes: ["default", "calculator"],
    punkte: 3,
  },
  wahrscheinlichkeiten: {
    shareLinkId: 80,
    topic: "stochastik",
    label: "Wahrscheinlichkeiten",
    from: "klasse7",
    modes: ["default", "calculator", "quiz"],
  },
  winkel: {
    shareLinkId: 76,
    topic: "geometrie",
    label: "Winkel",
    from: "klasse5",
    modes: ["default"],
  },
  winkelsaetze: {
    hasHelp: true,
    shareLinkId: 121,
    topic: "geometrie",
    label: "Winkelsätze",
    from: "klasse6",
    modes: ["default", "calculator", "quiz"],
  },
  dreiecke_zeichnen: {
    shareLinkId: 78,
    topic: "geometrie",
    label: "Dreiecke zeichnen",
    from: "klasse6",
    modes: ["default"],
    punkte: 3,
  },
  vierecke_zeichnen: {
    shareLinkId: 83,
    topic: "geometrie",
    label: "Vierecke zeichnen",
    from: "klasse5",
    modes: ["default"],
    punkte: 3,
  },
  lineare_funktionen_zeichnen: {
    shareLinkId: 81,
    topic: "gleichungen_funktionen",
    label: "Lineare Funktionen",
    from: "klasse8",
    modes: ["default", "calculator"],
  },
  funktionen: {
    shareLinkId: 82,
    topic: "gleichungen_funktionen",
    label: "Quadratische Funktionen",
    from: "klasse9",
    modes: ["default", "calculator"],
  },
  potenzfunktionen: {
    shareLinkId: 173,
    topic: "gleichungen_funktionen",
    label: "Potenzfunktionen",
    from: "klasse10",
    modes: ["default", "calculator"],
  },
  exponentialfunktionen: {
    shareLinkId: 174,
    topic: "gleichungen_funktionen",
    label: "Exponentialfunktionen",
    from: "klasse10",
    modes: ["default", "calculator"],
  },
  sinusfunktionen: {
    shareLinkId: 175,
    topic: "gleichungen_funktionen",
    label: "Sinusfunktionen",
    from: "klasse10",
    modes: ["default", "calculator"],
  },
  wahr_falsch: {
    shareLinkId: 126,
    topic: "gemischt",
    label: "Wahr oder falsch?",
    from: "klasse5",
    modes: ["default", "calculator", "quiz"],
    punkte: 1,
  },
};

// Stabile ID-Paare für Freigabelinks. Die Klassenstufe folgt dem Basistyp.
const storyDefinitions = {};
for (const [id, label, reference, name] of [
  [150, "Grundrechenarten", "addition_bis_100", "grundschule"],
  [
    130,
    "Grundrechenarten",
    "natuerliche_zahlen_addieren_subtrahieren",
    "rechnen",
  ],
  [132, "Bruchrechnung", "anteile", "brueche"],
  [134, "Einheiten", "einheiten", "einheiten"],
  [136, "Proportionalität", "proportionalitaet", "proportional"],
  [138, "Prozentrechnung", "prozentrechnung", "prozent"],
  [140, "Zinsrechnung", "zinsen", "zinsen"],
  [142, "Gleichungen", "lineare_gleichungen_einfach", "gleichungen"],
  [144, "Lineare Funktionen", "lineare_funktionen_zeichnen", "funktionen"],
  [146, "Flächen und Umfang", "geometrie", "flaechen"],
]) {
  for (const multi of [false, true]) {
    const base = "sach_" + name;
    const key = multi ? base + "_teile" : base;
    const shareLinkId = id + Number(multi);
    storyDefinitions[key] = Object.freeze({
      name,
      label,
      reference,
      multi,
      id: shareLinkId,
      other: multi ? base : base + "_teile",
    });
    taskTypeDefinitions[key] = {
      shareLinkId,
      label: "Sachaufgabe · " + label + (multi ? " (mit Teilaufgaben)" : ""),
      topic: multi ? "sach_teile" : "sach",
      from: taskTypeDefinitions[reference].from,
      modes: ["default", "calculator"],
    };
  }
}
Object.freeze(storyDefinitions);

// --------------------------------------------------------------
// Validierung (schlägt beim Laden fehl, wenn die Daten inkonsistent sind)
// --------------------------------------------------------------
(function validateTaskTypeDefinitions() {
  const seenIds = new Map();
  for (const [typeId, definition] of Object.entries(taskTypeDefinitions)) {
    if (!Number.isInteger(definition.shareLinkId)) {
      throw new Error(
        `taskTypeDefinitions.${typeId}: shareLinkId fehlt oder ist keine ganze Zahl`,
      );
    }
    if (seenIds.has(definition.shareLinkId)) {
      throw new Error(
        `taskTypeDefinitions: shareLinkId ${definition.shareLinkId} doppelt vergeben (${seenIds.get(definition.shareLinkId)}, ${typeId})`,
      );
    }
    seenIds.set(definition.shareLinkId, typeId);
    if (typeof definition.label !== "string" || !definition.label) {
      throw new Error(`taskTypeDefinitions.${typeId}: label fehlt`);
    }
    if (!Object.hasOwn(TASK_TOPICS, definition.topic)) {
      throw new Error(
        `taskTypeDefinitions.${typeId}: unbekanntes Thema '${definition.topic}'`,
      );
    }
    if (
      definition.hasHelp !== undefined &&
      typeof definition.hasHelp !== "boolean"
    ) {
      throw new Error(
        `taskTypeDefinitions.${typeId}: hasHelp muss ein Boolean sein`,
      );
    }
    if (!Array.isArray(definition.modes)) {
      throw new Error(
        `taskTypeDefinitions.${typeId}: modes muss ein Array sein`,
      );
    }
    const seenModes = new Set();
    for (const mode of definition.modes) {
      if (!TASK_MODES.includes(mode)) {
        throw new Error(
          `taskTypeDefinitions.${typeId}: unbekannter Modus '${mode}'`,
        );
      }
      if (seenModes.has(mode)) {
        throw new Error(
          `taskTypeDefinitions.${typeId}: Modus '${mode}' doppelt vergeben`,
        );
      }
      seenModes.add(mode);
    }
    if (definition.modes.length > 0) {
      if (!TASK_GRADES.includes(definition.from)) {
        throw new Error(
          `taskTypeDefinitions.${typeId}: ungültiges from '${definition.from}'`,
        );
      }
    } else if (definition.from !== null) {
      throw new Error(
        `taskTypeDefinitions.${typeId}: from muss bei leeren modes null sein`,
      );
    }
  }
})();

function validateTaskCases(taskCases) {
  const cases = taskCases instanceof Set ? taskCases : new Set(taskCases);
  const missing = Object.keys(taskTypeDefinitions).filter((typeId) => {
    const definition = taskTypeDefinitions[typeId];
    return (
      (definition.modes.includes("default") ||
        definition.modes.includes("quiz")) &&
      !storyDefinitions[typeId] &&
      !cases.has(typeId)
    );
  });
  if (missing.length > 0) {
    throw new Error(
      `taskTypeDefinitions: keine createTask-Faelle fuer ${missing.join(", ")}`,
    );
  }
}

// --------------------------------------------------------------
// Abfragefunktionen
// --------------------------------------------------------------

// Ist der Typ im Modus für die Klassenstufe verfügbar?
function isTaskTypeAvailable(typeId, mode, grade) {
  if (!Object.hasOwn(taskTypeDefinitions, typeId)) return false;
  const definition = taskTypeDefinitions[typeId];
  if (!definition.modes.includes(mode)) return false;
  const gradeIndex = TASK_GRADES.indexOf(grade);
  const fromIndex = TASK_GRADES.indexOf(definition.from);
  if (gradeIndex < 0 || fromIndex < 0) return false;
  if (fromIndex === 0) return gradeIndex === 0; // Grundschule: eigene Stufe
  return gradeIndex >= fromIndex; // Klasse 5+: Grundschule zählt nie mit
}

// Die GS-Kennung entspricht den Firebase-Regeln. Oberstufen nutzen den Katalog der Klasse 10.
function getQuizGradeKey(grade, classId) {
  const numericGrade =
    typeof grade === "number" || typeof grade === "string"
      ? Number(grade)
      : NaN;
  const primary =
    grade === "GS" ||
    grade === "grundschule" ||
    (Number.isInteger(numericGrade) && numericGrade >= 1 && numericGrade <= 4);
  if (classId !== undefined && (!classId || /gs/i.test(classId) !== primary))
    return null;
  if (primary) return "grundschule";
  return Number.isInteger(numericGrade) &&
    numericGrade >= 5 &&
    numericGrade <= 13
    ? `klasse${Math.min(numericGrade, 10)}`
    : null;
}

function validateQuizAssignment(taskType, grade, classId) {
  const gradeKey = getQuizGradeKey(grade, classId);
  if (!gradeKey) {
    throw new Error(
      "Die Klassenstufe fehlt oder passt nicht zur Klassen-ID. Bitte das Klassenprofil prüfen.",
    );
  }
  if (!isTaskTypeAvailable(taskType, "quiz", gradeKey)) {
    throw new Error(
      "Dieser Aufgabentyp ist für die Klassenstufe im Quiz Auto nicht verfügbar.",
    );
  }
  return gradeKey === "grundschule" ? "GS" : Number(grade);
}

// Typ-IDs für Modus + Klassenstufe, in Definitionsreihenfolge
function getTaskTypesForGrade(mode, grade) {
  return Object.keys(taskTypeDefinitions).filter((typeId) =>
    isTaskTypeAvailable(typeId, mode, grade),
  );
}

// Typ-IDs, die in einem Modus in mindestens einer Klassenstufe vorkommen
function getTaskTypesForMode(mode) {
  return Object.keys(taskTypeDefinitions).filter((typeId) =>
    taskTypeDefinitions[typeId].modes.includes(mode),
  );
}

function getTaskTypeLabel(typeId) {
  return taskTypeDefinitions[typeId]?.label ?? typeId;
}

function getShareLinkId(typeId) {
  return taskTypeDefinitions[typeId]?.shareLinkId;
}

function getTaskTypeByShareLinkId(shareLinkId) {
  return Object.keys(taskTypeDefinitions).find(
    (typeId) => taskTypeDefinitions[typeId].shareLinkId === shareLinkId,
  );
}

for (const definition of Object.values(taskTypeDefinitions)) {
  Object.freeze(definition.modes);
  Object.freeze(definition);
}
Object.freeze(taskTypeDefinitions);

const additionChoices = { add: "Addition", subtract: "Subtraktion" };
const productChoices = { multiply: "Multiplikation", divide: "Division" };

const diagramVariants = {
  mark_rechteck: "Rechteck markieren",
  mark_streifen: "Streifen markieren",
  mark_strecke: "Strecke markieren",
  read_rechteck: "Rechteck ablesen",
  read_streifen: "Streifen ablesen",
  read_strecke: "Strecke ablesen",
};

const everydayPercent = {
  mwst: "Mehrwertsteuer",
  skonto: "Rabatt und Skonto",
  angebote: "Angebote vergleichen",
  wertverlust: "Wertverlust",
};
const percentStories = { allgemein: "Allgemeine Prozentrechnung", ...everydayPercent };
const TASK_VARIANT_CHOICES = {
  sach_prozent: percentStories,
  sach_prozent_teile: percentStories,
  prozent_alltag: everydayPercent,
  prozentuale_veraenderung: {
    single: "Einfache Prozentänderung",
    multiple: "Mehrfache Prozentänderung",
  },
  zahlengerade: { graphic: "Mit Zeichnung", middle: "Zahl in der Mitte" },
  groessen_plus_minus: { add: "Addieren", subtract: "Subtrahieren" },
  prozentsaetze_darstellen: {
    ...diagramVariants,
    mark_kreis: "Kreis markieren",
    read_kreis: "Kreis ablesen",
  },
  statistik: {
    mittel: "Arithmetisches Mittel",
    median: "Median",
    modal: "Modalwert",
    spanne: "Spannweite",
  },
  einheiten: {
    laenge: "Länge",
    flaeche: "Fläche",
    volumen: "Volumen",
    masse: "Masse",
    zeit: "Zeit",
  },
  zinsen: {
    jahreszinsen: "Jahreszinsen",
    endkapital: "Endkapital",
    zinssatz: "Zinssatz",
    kapital: "Anfangskapital",
    monate: "Monatszinsen",
    laufzeit: "Laufzeit in Monaten",
  },
  koerper: {
    netz: "Netz erkennen",
    schraegbild: "Schrägbild zeichnen",
    anzahl: "Ecken, Kanten, Flächen",
  },
  kombinatorik: {
    kombinieren: "Möglichkeiten kombinieren",
    mit: "Mit Wiederholung",
    ohne: "Ohne Wiederholung",
  },
  geometrie: {
    quadrat_A: "Quadrat · Flächeninhalt",
    quadrat_u: "Quadrat · Umfang",
    quadrat_seite: "Quadrat · Seitenlänge",
    rechteck_A: "Rechteck · Flächeninhalt",
    rechteck_u: "Rechteck · Umfang",
    rechteck_seite: "Rechteck · Seitenlänge",
    rechteck_offen: "Rechteck · Mögliche Maße",
    dreieck_A: "Dreieck · Flächeninhalt",
    dreieck_seite: "Dreieck · Grundseite oder Höhe",
    dreieck_offen: "Dreieck · Mögliche Maße",
  },
  lineare_funktionen_zeichnen: {
    linear_wert: "Funktionswert berechnen",
    linear_punkt: "Fehlende Koordinate bestimmen",
    linear_probe: "Punktprobe",
    linear_tabelle: "Wertetabelle erstellen",
    linear_graph: "Graph zeichnen und Nullstelle angeben",
    linear_ablesen: "Funktionsgleichung ablesen",
    linear_null: "Nullstelle berechnen",
  },
  funktionen: {
    quadratisch_wert: "Funktionswert berechnen",
    quadratisch_punkt: "Fehlende Koordinate bestimmen",
    quadratisch_probe: "Punktprobe",
    quadratisch_tabelle: "Wertetabelle erstellen und Graph zeichnen",
    quadratisch_ablesen: "Funktionsgleichung ablesen (Scheitelpunktform)",
    quadratisch_normal: "Nullstellen berechnen (Normalform)",
    quadratisch_null: "Nullstellen berechnen (allgemein)",
    quadratisch_scheitel: "Scheitelpunkt berechnen",
  },
  potenzfunktionen: {
    wert: "Funktionswert berechnen",
    zeichnen: "Wertetabelle erstellen und Graph zeichnen",
    ablesen: "Funktionsgleichung ablesen",
  },
  exponentialfunktionen: {
    wert: "Funktionswert berechnen",
    zeichnen: "Wertetabelle erstellen und Graph zeichnen",
    ablesen: "Funktionsgleichung ablesen",
  },
  sinusfunktionen: {
    wert: "Funktionswert berechnen",
    tabelle: "Wertetabelle erstellen",
    zeichnen: "Graph zeichnen",
    ablesen: "Funktionsgleichung ablesen",
  },
  wahrscheinlichkeiten: {
    urne: "Kugeln aus einer Urne",
    relativ: "Relative Häufigkeit",
    prim: "Würfel · Primzahl",
    groesser: "Würfel · größer als",
    teilbar: "Würfel · Teilbarkeit",
    rad: "Glücksrad",
    summe: "Zwei Würfel · Augensumme",
  },
  addition_subtraktion_bis_20: additionChoices,
  addition_subtraktion_bis_100: additionChoices,
  addition_subtraktion_bis_1000: additionChoices,
  schriftliche_addition_subtraktion: additionChoices,
  natuerliche_zahlen_addieren_subtrahieren: additionChoices,
  dezimalbrueche_addieren_subtrahieren: additionChoices,
  kleines_1x1_komplett: productChoices,
  natuerliche_zahlen_multiplizieren_dividieren: productChoices,
  ganze_zahlen_multiplizieren_dividieren: productChoices,
  dezimalbrueche_multiplizieren_dividieren: productChoices,
  zehnerpotenzen_multiplizieren_dividieren: productChoices,
  kgv_ggt: {
    kgv: "Kleinstes gemeinsames Vielfaches (kgV)",
    ggt: "Größter gemeinsamer Teiler (ggT)",
  },
  massstab: {
    original: "Länge in Wirklichkeit",
    bild: "Länge auf der Abbildung",
    kleiner: "Maßstab bestimmen (Verkleinerung)",
    groesser: "Maßstab bestimmen (Vergrößerung)",
  },
  lineare_gleichungssysteme: {
    gleichsetzen: "Gleichsetzungsverfahren",
    gleichsetzen_umformen: "Gleichsetzen mit Umformen",
    einsetzen: "Einsetzungsverfahren",
    einsetzen_umformen: "Einsetzen mit Umformen",
    addition: "Additionsverfahren",
    addition_umformen: "Addition mit Umformen",
    frei: "Freie Verfahrenswahl",
  },
  brueche_verstehen: {
    compare: "Brüche vergleichen",
    complement: "Zum Ganzen ergänzen",
    equivalent: "Gleichwertige Brüche erkennen",
    line: "Zahlenstrahlen",
    reduce_gap: "Fehlender Zähler oder Nenner beim Kürzen",
    expand_gap: "Fehlender Zähler oder Nenner beim Erweitern",
    between: "Bruch zwischen zwei Brüchen",
    common: "Brüche gleichnamig machen",
  },
  brueche_kuerzen: {
    reduce: "Kürzen",
    reduce_visual: "Kürzen mit Bild",
    reduce_gap: "Fehlender Zähler oder Nenner beim Kürzen",
    expand_gap: "Fehlender Zähler oder Nenner beim Erweitern",
  },
  brueche_addieren_subtrahieren: {
    add: "Addieren",
    subtract: "Subtrahieren",
    add_visual: "Addieren mit Bild",
    subtract_visual: "Subtrahieren mit Bild",
  },
  brueche_darstellen: diagramVariants,
  zinseszins: {
    anlage: "Geldanlage",
    kredit: "Kreditrückzahlung",
  },
  brueche_multiplizieren_dividieren: {
    multiply: "Multiplizieren",
    divide: "Dividieren",
    scale: "Vervielfachen",
    share: "Teilen",
    multiply_visual: "Multiplizieren mit Bild",
    divide_visual: "Dividieren mit Bild",
    scale_visual: "Vervielfachen mit Bild",
    share_visual: "Teilen mit Bild",
  },
  brueche_umwandeln: {
    frac_to_dec: "Bruch → Dezimalzahl",
    dec_to_frac: "Dezimalzahl → Bruch",
    frac_to_perc: "Bruch → Prozent",
    perc_to_frac: "Prozent → Bruch",
    frac_to_mixed: "Bruch → gemischte Zahl",
    mixed_to_frac: "Gemischte Zahl → Bruch",
    dec_to_perc: "Dezimalzahl → Prozent",
    perc_to_dec: "Prozent → Dezimalzahl",
  },
  schriftliche_multiplikation_division: {
    multiply: "Multiplikation",
    divide: "Division",
  },
  ganze_zahlen_addieren_subtrahieren: {
    add: "Addition",
    subtract: "Subtraktion",
  },
  quadratische_gleichungen: {
    rein: "Rein quadratisch",
    rein_koeffizient: "Rein quadratisch mit Koeffizient",
    rein_konstante: "Rein quadratisch mit Koeffizient und Konstante",
    nullprodukt: "Satz vom Nullprodukt",
    normalform: "Normalform",
    scheitelpunktform: "Scheitelpunktform",
  },
  quadratische_normalform_umgeformt: {
    q_rechts: "q rechts",
    px_rechts: "px rechts",
    beides_rechts: "px und q rechts",
  },
};

// Feste Bitpositionen für Freigabelinks, unabhängig von der Menüsortierung.
// Neue Varianten hinten anfügen, entfernte Positionen mit null belegen.
const variantBitOrder = {
  potenzfunktionen: ["wert", "zeichnen", "ablesen"],
  exponentialfunktionen: ["wert", "zeichnen", "ablesen"],
  sinusfunktionen: ["wert", "tabelle", "zeichnen", "ablesen"],
  sach_prozent: ["allgemein", "mwst", "skonto", "angebote", "wertverlust"],
  sach_prozent_teile: ["allgemein", "mwst", "skonto", "angebote", "wertverlust"],
  prozent_alltag: ["mwst", "skonto", "angebote", "wertverlust"],
  prozentuale_veraenderung: ["single", "multiple"],
  zahlengerade: ["graphic", "middle"],
  groessen_plus_minus: ["add", "subtract"],
  prozentsaetze_darstellen: [...Object.keys(diagramVariants), "mark_kreis", "read_kreis"],
  statistik: ["mittel", "median", "modal", "spanne"],
  einheiten: ["laenge", "flaeche", "volumen", "masse", "zeit"],
  zinsen: ["jahreszinsen", "endkapital", "zinssatz", "kapital", "monate", "laufzeit"],
  koerper: ["netz", "schraegbild", "anzahl"],
  kombinatorik: ["kombinieren", "mit", "ohne"],
  geometrie: ["quadrat_A", "quadrat_u", "quadrat_seite", "rechteck_A", "rechteck_u", "rechteck_seite", "rechteck_offen", "dreieck_A", "dreieck_seite", "dreieck_offen"],
  lineare_funktionen_zeichnen: ["linear_wert", "linear_punkt", "linear_tabelle", "linear_probe", "linear_graph", "linear_ablesen", "linear_null"],
  funktionen: [null, null, null, "quadratisch_wert", "quadratisch_punkt", "quadratisch_tabelle", "quadratisch_probe", "quadratisch_ablesen", "quadratisch_normal", "quadratisch_null", "quadratisch_scheitel"],
  wahrscheinlichkeiten: ["urne", "relativ", "prim", "groesser", "teilbar", "rad", "summe"],
  addition_subtraktion_bis_20: ["add", "subtract"],
  addition_subtraktion_bis_100: ["add", "subtract"],
  addition_subtraktion_bis_1000: ["add", "subtract"],
  schriftliche_addition_subtraktion: ["add", "subtract"],
  natuerliche_zahlen_addieren_subtrahieren: ["add", "subtract"],
  dezimalbrueche_addieren_subtrahieren: ["add", "subtract"],
  kleines_1x1_komplett: ["multiply", "divide"],
  natuerliche_zahlen_multiplizieren_dividieren: ["multiply", "divide"],
  ganze_zahlen_multiplizieren_dividieren: ["multiply", "divide"],
  dezimalbrueche_multiplizieren_dividieren: ["multiply", "divide"],
  zehnerpotenzen_multiplizieren_dividieren: ["multiply", "divide"],
  kgv_ggt: ["kgv", "ggt"],
  massstab: ["original", "bild", "kleiner", "groesser"],
  lineare_gleichungssysteme: [
    "gleichsetzen",
    "gleichsetzen_umformen",
    "einsetzen",
    "einsetzen_umformen",
    "addition",
    "addition_umformen",
    "frei",
  ],
  brueche_verstehen: ["compare", "complement", "equivalent", "line", "reduce_gap", "expand_gap", "between", "common"],
  brueche_kuerzen: ["reduce", "reduce_visual", "reduce_gap", "expand_gap"],
  brueche_addieren_subtrahieren: [
    "add",
    "subtract",
    "add_visual",
    "subtract_visual",
  ],
  brueche_darstellen: [
    "mark_rechteck",
    "mark_streifen",
    "mark_strecke",
    "read_rechteck",
    "read_streifen",
    "read_strecke",
    "read_kreis",
  ],
  zinseszins: ["anlage", "kredit"],
  brueche_multiplizieren_dividieren: [
    "multiply",
    "divide",
    "scale",
    "share",
    "multiply_visual",
    "divide_visual",
    "scale_visual",
    "share_visual",
  ],
  brueche_umwandeln: [
    "frac_to_dec",
    "dec_to_frac",
    "frac_to_perc",
    "perc_to_frac",
    "frac_to_mixed",
    "mixed_to_frac",
    "dec_to_perc",
    "perc_to_dec",
  ],
  schriftliche_multiplikation_division: ["multiply", "divide"],
  ganze_zahlen_addieren_subtrahieren: ["add", "subtract"],
  quadratische_gleichungen: [
    "rein",
    "rein_koeffizient",
    "rein_konstante",
    "nullprodukt",
    "normalform",
    "scheitelpunktform",
  ],
  quadratische_normalform_umgeformt: ["q_rechts", "px_rechts", "beides_rechts"],
};

function functionVariants(type, mode) {
  const choices = { ...TASK_VARIANT_CHOICES[type] };
  if (mode !== "calculator") {
    delete choices.quadratisch_normal;
    delete choices.quadratisch_scheitel;
    if (type === "sinusfunktionen") {
      delete choices.wert;
      delete choices.tabelle;
    }
  }
  return choices;
}

function variantsForGrade(choices, grade) {
  const level = Number(String(grade).replace(/\D/g, "")) || 10;
  const result = { ...choices };
  for (const [type, entries] of Object.entries(choices)) {
    if (type !== "geometrie" && type !== "einheiten") continue;
    result[type] = Object.fromEntries(
      Object.entries(entries).filter(([key]) => {
        if (key.startsWith("dreieck_")) return level >= 7;
        if (["flaeche", "volumen"].includes(key)) return level >= 6;
        return true;
      }),
    );
  }
  return result;
}

function updateGradeVariants(catalog, grade, choices, selections) {
  const available = variantsForGrade(catalog, grade);
  for (const type of ["einheiten", "geometrie"]) {
    if (!available[type]) continue;
    const keys = Object.keys(available[type]);
    const selected = selections[type];
    const allSelected = selected.length === Object.keys(choices[type]).length;
    const valid = selected.filter((key) => keys.includes(key));
    choices[type] = available[type];
    selections[type] = allSelected || !valid.length ? keys : valid;
  }
}

const MTGTaskTypes = {
  functionVariants,
  updateGradeVariants,
  variantsForGrade,
  variantBitOrder,
  variantChoices: TASK_VARIANT_CHOICES,
  quizVariantChoices: Object.fromEntries(
    Object.entries(TASK_VARIANT_CHOICES)
      .filter(([type]) => type !== "prozentuale_veraenderung" && taskTypeDefinitions[type].modes.includes("quiz"))
      .map(([type, choices]) => [
        type,
        Object.fromEntries(
          Object.entries(type === "brueche_darstellen"
            ? { ...choices, read_kreis: "Kreis ablesen" }
            : choices).filter(
            ([id]) =>
              id !== "schraegbild" &&
              id !== "frac_to_mixed" &&
              !id.endsWith("_tabelle") &&
              !(type === "brueche_verstehen" && id === "common") &&
              (type !== "quadratische_gleichungen" ||
                id === "rein" ||
                id.startsWith("rein_")),
          ),
        ),
      ]),
  ),
  GRADES: TASK_GRADES,
  MODES: TASK_MODES,
  TOPICS: TASK_TOPICS,
  definitions: taskTypeDefinitions,
  stories: storyDefinitions,
  isAvailable: isTaskTypeAvailable,
  forGrade: getTaskTypesForGrade,
  quizGradeKey: getQuizGradeKey,
  validateQuizAssignment,
  forMode: getTaskTypesForMode,
  label: getTaskTypeLabel,
  shareLinkId: getShareLinkId,
  byShareLinkId: getTaskTypeByShareLinkId,
  validateCases: validateTaskCases,
};
Object.freeze(MTGTaskTypes);

if (typeof window !== "undefined") {
  window.MTGTaskTypes = MTGTaskTypes;
  window.MTGShareLinkTypeRegistry = Object.freeze(
    Object.fromEntries(
      Object.entries(taskTypeDefinitions).map(
        ([typeId, definition]) => [typeId, definition.shareLinkId],
      ),
    ),
  );
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = MTGTaskTypes;
}
