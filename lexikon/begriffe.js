const begriffe = {
  "Vierecke zeichnen": [
    ["Diagonale", tex`Verbindet zwei gegenüberliegende Eckpunkte.`],
    [
      "Trapez",
      tex`Mindestens ein Paar gegenüberliegender Seiten ist parallel.`,
    ],
    [
      "Parallelogramm",
      tex`Beide Paare gegenüberliegender Seiten sind parallel.`,
    ],
    ["Rechteck", tex`Viereck mit vier rechten Winkeln.`],
    ["Raute", tex`Viereck mit vier gleich langen Seiten.`],
    ["Quadrat", tex`Rechteck mit vier gleich langen Seiten.`],
  ],
  Schrägbilder: [
    ["Vorderfläche", tex`Die vordere Fläche wird in wahrer Größe gezeichnet.`],
    ["Tiefenkante", tex`Eine nach hinten verlaufende Kante.`],
    [
      "Verkürzungsfaktor",
      tex`Mit diesem Faktor wird die echte Tiefe multipliziert, etwa $\frac12$ für die halbe Länge.`,
    ],
  ],
  "Dreiecke konstruieren": [
    [
      "Kongruenz",
      tex`Deckungsgleiche Figuren stimmen in Form und Größe überein.`,
    ],
    [
      "SsW",
      tex`Zwei Seiten und der Winkel gegenüber der längeren Seite bestimmen das Dreieck eindeutig.`,
    ],
  ],
  Grundrechenarten: [
    ["Addition", tex`plus · addieren · zusammenzählen`],
    ["Summand + Summand = Summe", tex`$7+5=12$`],
    ["Subtraktion", tex`minus · subtrahieren · abziehen`],
    ["Minuend − Subtrahend = Differenz", tex`$12-5=7$`],
    ["Multiplikation", tex`mal · multiplizieren · vervielfachen`],
    ["Faktor · Faktor = Produkt", tex`$3\cdot4=12$`],
    ["Division", tex`geteilt durch · dividieren · teilen`],
    ["Dividend : Divisor = Quotient", tex`$12:4=3$`],
  ],
  "Schriftliches Rechnen": [
    ["Stellenwert", tex`In $352$ steht die $5$ für fünf Zehner.`],
    ["Übertrag", tex`$13$ Einer ergeben einen Zehner und drei Einer.`],
    [
      "Teilprodukt",
      tex`Beim Rechnen mit $23$ entstehen Teilprodukte für $20$ und $3$.`,
    ],
    ["Rest", tex`Bei $17:5$ bleiben $2$ übrig, denn $17=3\cdot5+2$.`],
  ],
  Teilbarkeit: [
    [
      "Teiler und Vielfaches",
      tex`$4$ ist Teiler von $12$, also ist $12$ ein Vielfaches von $4$.`,
    ],
    ["Quersumme", tex`Summe der Ziffern, bei $234$ also $2+3+4=9$.`],
    [
      "Durch 2, 5 oder 10",
      tex`Für $2$ muss die Endziffer gerade sein, für $5$ eine $0$ oder $5$, für $10$ eine $0$.`,
    ],
    ["Durch 3 oder 9", tex`Die Quersumme ist durch $3$ bzw. $9$ teilbar.`],
    ["Durch 6", tex`Die Zahl ist durch $2$ und $3$ teilbar.`],
    [
      "Primzahl",
      tex`Eine natürliche Zahl mit genau zwei positiven Teilern. Die $1$ hat nur einen.`,
    ],
    [
      "Primfaktorzerlegung",
      tex`Schreibe eine Zahl als Produkt von Primzahlen. Bei $12=2\cdot2\cdot3$ sind $2$ und $3$ die Primfaktoren.`,
    ],
    ["ggT", tex`Größter gemeinsamer Teiler. Bei $12$ und $18$ ist es $6$.`],
    [
      "kgV",
      tex`Kleinstes gemeinsames positives Vielfaches. Bei $4$ und $6$ ist es $12$.`,
    ],
  ],
  "Ganze Zahlen": [
    [
      "Positiv, null, negativ",
      tex`$4>0$, $-4<0$. Die Null hat keines der beiden Vorzeichen.`,
    ],
    ["Betrag", tex`Abstand zur Null. $\lvert-4\rvert=4$.`],
    ["Gegenzahl", tex`Zu $-4$ gehört $4$. Ihre Summe ist null.`],
    [
      "Vorzeichen und Rechenzeichen",
      tex`In $-4-(-7)$ ist das mittlere Minus das Rechenzeichen.`,
    ],
    [
      "Ganze Zahlen",
      tex`Null und die positiven und negativen Zählzahlen, etwa $-2,-1,0,1,2$.`,
    ],
    [
      "Rationale Zahlen",
      tex`Zahlen, die sich als Bruch zweier ganzer Zahlen mit Nenner ungleich null schreiben lassen.`,
    ],
  ],
  Dezimalbrüche: [
    [
      "Dezimalzahl",
      tex`Das Komma trennt die ganzen Einheiten von den Nachkommastellen.`,
    ],
    [
      "Stellenwerte",
      tex`$2{,}375$ hat zwei Einer, drei Zehntel, sieben Hundertstel und fünf Tausendstel.`,
    ],
  ],
  "Potenzen und Wurzeln": [
    [
      "Potenz",
      tex`Bei $3^2=9$ ist $3$ die Basis, $2$ der Exponent und $9$ der Potenzwert.`,
    ],
    ["Quadratzahl", tex`Das Quadrat einer ganzen Zahl, etwa $9=3\cdot3$.`],
    [
      "Quadratwurzel",
      tex`$\sqrt9=3$, denn $3^2=9$. Die Quadratwurzel ist immer größer oder gleich null. Unter dem Wurzelzeichen steht der Radikand.`,
    ],
    ["Zehnerpotenz", tex`$10^2=100$ entspricht einem Hunderter.`],
    [
      "Potenzgesetze für Zehnerpotenzen",
      tex`$10^m\cdot10^n=10^{m+n}$ und $10^m:10^n=10^{m-n}$.`,
      8,
    ],
    ["Exponent null", tex`Für $a\ne0$ gilt $a^0=1$.`, 8],
    [
      "Negativer Exponent",
      tex`Bilde den Kehrwert der Potenz mit positivem Exponenten, etwa $2^{-3}=\frac1{2^3}=\frac18$.`,
      8,
    ],
  ],
  "Brüche umwandeln": [
    [
      "Zähler und Nenner",
      tex`Bei $\frac34$ sind $3$ Teile von $4$ gleich großen Teilen gemeint. Oben steht der Zähler, unten der Nenner.`,
    ],
    [
      "Bruchstrich",
      tex`Bedeutet „geteilt durch“: $\frac34=3:4$. Der Nenner darf nie null sein.`,
    ],
    ["Echter Bruch", tex`Zähler kleiner als Nenner, etwa $\frac34$.`],
    [
      "Unechter Bruch",
      tex`Zähler mindestens so groß wie der Nenner, etwa $\frac54$.`,
    ],
    ["Gemischte Zahl", tex`$\frac54=1\frac14$`],
    [
      "Zehnerbruch und Dezimalzahl",
      tex`$\frac{75}{100}=0{,}75$. Ein Zehnerbruch hat eine Zehnerpotenz als Nenner.`,
    ],
    ["Prozent", tex`$1\,\%$ ist ein Hundertstel.`],
    ["Scheinbruch", tex`Ein Bruch mit ganzzahligem Wert, etwa $\frac84=2$.`],
  ],
  Bruchrechnung: [
    [
      "Erweitern",
      tex`Zähler und Nenner mit derselben positiven ganzen Zahl multiplizieren. $\frac12=\frac24$`,
    ],
    [
      "Kürzen",
      tex`Zähler und Nenner durch einen gemeinsamen Teiler teilen. $\frac24=\frac12$`,
    ],
    [
      "Gleichnamige Brüche",
      tex`$\frac14$ und $\frac34$ haben den gemeinsamen Nenner $4$.`,
    ],
    [
      "Kehrwert",
      tex`Zähler und Nenner vertauschen. Aus $\frac23$ wird $\frac32$. Null hat keinen Kehrwert.`,
    ],
    [
      "Hauptnenner",
      tex`Das kgV der Nenner. Für $\frac14$ und $\frac16$ ist es $12$.`,
    ],
    [
      "Vollständig gekürzt",
      tex`Zähler und Nenner haben nur $1$ als gemeinsamen positiven Teiler.`,
    ],
  ],
  Zuordnungen: [
    [
      "Zuordnung und Wertepaar",
      tex`Eine Menge und ihr Preis gehören zusammen, etwa 3 Hefte und 6 €.`,
    ],
    [
      "Direkt proportional",
      tex`Doppelte Menge, doppelter Preis bei gleichem Stückpreis.`,
    ],
    [
      "Indirekt proportional",
      tex`Auch antiproportional. Doppelt so viele gleiche Pumpen brauchen für dieselbe Arbeit halb so lange.`,
    ],
    [
      "Dreisatz",
      tex`Vom bekannten Wertepaar über eine Einheit zum gesuchten Wert.`,
    ],
  ],
  Prozentrechnung: [
    ["Netto und Brutto", "Netto ist der Preis ohne Mehrwertsteuer. Brutto ist der Preis einschließlich Steuer."],
    ["Mehrwertsteuer (MwSt.)", "Die Steuer wird als Prozentsatz des Nettopreises berechnet. Bei 19 % MwSt. entspricht der Bruttopreis 119 %."],
    ["Skonto", "Ein Nachlass für schnelle Zahlung. Nach einem Rabatt wird Skonto vom bereits reduzierten Preis berechnet."],
    ["Endpreis", "Der Betrag, den du nach allen Nachlässen und zusätzlichen Kosten wie Versand bezahlst."],
    ["Wertverlust und Restwert", "Der Wertverlust ist der Betrag, um den der Wert sinkt. Der verbleibende Wert heißt Restwert."],
    ["Grundwert", tex`Das Ganze entspricht $100\,\%$.`],
    ["Prozentwert", tex`Der Teil des Ganzen, etwa der Rabatt in Euro.`],
    ["Prozentsatz", tex`Der Anteil in Hundertsteln, etwa $15\,\%$.`],
    [
      "Rabatt und Aufschlag",
      tex`Ein Rabatt senkt den Preis, ein Aufschlag erhöht ihn.`,
    ],
    ["Prozentpunkte", tex`Von $15\,\%$ auf $20\,\%$ sind es 5 Prozentpunkte.`],
    [
      "Vermehrter und verminderter Grundwert",
      tex`Der neue Wert nach einer Erhöhung bzw. Senkung.`,
    ],
    [
      "Änderungsfaktor",
      tex`Multipliziere den Grundwert bei $20\,\%$ Aufschlag mit $1{,}2$, bei $20\,\%$ Rabatt mit $0{,}8$.`,
    ],
  ],
  Zinsrechnung: [
    ["Anfangskapital", tex`Das zu Beginn angelegte Geld.`],
    [
      "Zinssatz und Jahreszinsen",
      tex`Der Zinssatz gibt den jährlichen Anteil in Prozent an, die Jahreszinsen den Betrag in Euro.`,
    ],
    ["Laufzeit", tex`Die Dauer der Geldanlage oder des Kredits.`],
    [
      "Endkapital",
      tex`Anfangskapital plus gutgeschriebene Zinsen bei einer Anlage ohne weitere Zahlungen.`,
    ],
    ["Zinseszins", tex`Bereits gutgeschriebene Zinsen bringen weitere Zinsen.`],
    [
      "Rate und Restschuld",
      tex`Die Rate ist die regelmäßige Zahlung. Die Restschuld ist der noch offene Betrag.`,
    ],
    [
      "Kredit und Schulden",
      tex`Ein Kredit ist geliehenes Geld. Schulden sind Beträge, die man zurückzahlen muss.`,
    ],
    [
      "Tilgung",
      tex`Der Teil der Rate, der die Schulden verringert. Bei 400 € Rate und 50 € Zinsen sind das 350 €.`,
    ],
  ],
  Terme: [
    [
      "Term und Glieder",
      tex`Ein Term ist ein Rechenausdruck. $3x+2$ besteht aus den Gliedern $3x$ und $2$.`,
    ],
    ["Variable", tex`$x$ steht für eine Zahl.`],
    [
      "Koeffizient und Konstante",
      tex`$3$ ist der Faktor vor $x$, die Konstante $2$ bleibt fest.`,
    ],
    ["Termwert", tex`Für $x=4$ ist $3\cdot4+2=14$.`],
    [
      "Gleichartige Glieder",
      tex`Gleicher Variablenteil mit gleichen Exponenten, etwa $3x$ und $5x$.`,
      7,
    ],
    [
      "Distributivgesetz",
      tex`$3(x+2)=3x+6$. Nach rechts ausmultiplizieren, nach links ausklammern.`,
      8,
    ],
    [
      "Klammerregeln",
      tex`Bei Plus vor der Klammer bleiben die Vorzeichen gleich, bei Minus wechseln alle Vorzeichen in der Klammer.`,
      8,
    ],
  ],
  "Lineare Gleichungen": [
    [
      "Gleichung",
      tex`Bei $3x+2=17$ stehen links der Term $3x+2$ und rechts die Zahl $17$.`,
    ],
    [
      "Unbekannte",
      tex`Die Variable $x$ ist gesucht. In $3x+2$ ist $3$ der Koeffizient und $2$ die Konstante.`,
    ],
    [
      "Äquivalenzumformung",
      tex`Die Lösungsmenge bleibt gleich. Hinter $\mid$ steht der Rechenschritt für beide Seiten. Beim Multiplizieren oder Dividieren muss die verwendete Zahl ungleich null sein.`,
    ],
    [
      "Lösung und Probe",
      tex`Setze den Wert für $x$ ein. Sind beide Seiten gleich, ist der Wert eine Lösung.`,
    ],
    [
      "Lineare Gleichung",
      tex`Nach dem Vereinfachen hat sie die Form $ax+b=0$, etwa $3x-6=0$.`,
    ],
    [
      "Lösungsmenge",
      tex`Alle Werte, die die Gleichung erfüllen. Für $3x=6$ gilt $L=\{2\}$.`,
    ],
  ],
  Funktionen: [
    [
      "Funktion",
      tex`Jedem erlaubten Argument $x$ ist genau ein Funktionswert $y=f(x)$ zugeordnet.`,
    ],
    [
      "Koordinaten und Graph",
      tex`Alle Punkte $P(x\mid y)$ der Funktion bilden den Graphen.`,
    ],
    [
      "Lineare Funktion",
      tex`Der Graph von $y=mx+b$ ist eine Gerade. Sie schneidet die $y$-Achse bei $(0\mid b)$.`,
    ],
    [
      "Steigung",
      tex`Geht man eine Einheit nach rechts, ändert sich $y$ um $m$.`,
    ],
    [
      "Nullstelle",
      tex`Ein Wert $x_0$ mit $f(x_0)=0$. Der Punkt $(x_0\mid0)$ liegt auf der $x$-Achse.`,
    ],
    ["Parabel", tex`Graph einer quadratischen Funktion, etwa $f(x)=x^2$.`],
    ["Definitionsmenge", tex`Alle erlaubten Argumente $x$.`],
    ["Wertemenge", tex`Alle Funktionswerte, die tatsächlich vorkommen.`],
    [
      "Steigungsdreieck",
      tex`Waagerechter und senkrechter Schritt zwischen zwei Punkten der Geraden. Steigung $m=\frac{\Delta y}{\Delta x}$ für $\Delta x\ne0$.`,
    ],
  ],
  Statistik: [
    [
      "Datenreihe",
      tex`Eine Liste von Beobachtungen. Jeder Wert zählt, auch wenn er mehrfach vorkommt.`,
    ],
    ["Minimum und Maximum", tex`Kleinster Wert $1$, größter Wert $10$.`],
    ["Spannweite", tex`Abstand der beiden Extremwerte: $10-1=9$.`],
    [
      "Arithmetisches Mittel",
      tex`Durchschnitt: Summe der Werte geteilt durch ihre Anzahl.`,
    ],
    [
      "Median",
      tex`Zentralwert der sortierten Reihe. Bei gerader Anzahl der Durchschnitt der beiden mittleren Werte.`,
    ],
    [
      "Modalwert oder Modus",
      tex`Ein Wert mit der größten Häufigkeit, hier $2$. Es kann mehrere geben.`,
    ],
    ["Absolute Häufigkeit", tex`Die $2$ kommt zweimal vor.`],
    ["Relative Häufigkeit", tex`Anteil an allen Werten, hier $\frac25$.`],
  ],
  Wahrscheinlichkeitsrechnung: [
    [
      "Zufallsversuch",
      tex`Ein Versuch mit ungewissem Ausgang, etwa einmal würfeln.`,
    ],
    ["Ergebnis", tex`Ein möglicher Ausgang, etwa die Augenzahl $4$.`],
    [
      "Ereignis",
      tex`„Gerade Zahl“ umfasst die günstigen Ergebnisse $2$, $4$ und $6$.`,
    ],
    ["Gegenereignis", tex`Alle übrigen Ergebnisse, hier $1$, $3$ und $5$.`],
    [
      "Wahrscheinlichkeit",
      tex`Beim fairen Würfel sind alle sechs Ergebnisse gleich wahrscheinlich. Für „gerade“ sind drei günstig.`,
    ],
    [
      "Relative Häufigkeit",
      tex`Der tatsächlich beobachtete Anteil der Treffer.`,
    ],
    [
      "Ast und Pfad",
      tex`Ein Ast zeigt einen möglichen Schritt, ein Pfad eine ganze Folge von Schritten.`,
      8,
    ],
    [
      "Zurücklegen",
      tex`Mit Zurücklegen bleibt die Zusammensetzung gleich. Ohne Zurücklegen fehlt die gezogene Kugel.`,
      8,
    ],
    [
      "Ergebnismenge",
      tex`Alle möglichen Ergebnisse, beim Würfeln $\{1,2,3,4,5,6\}$.`,
    ],
    [
      "Pfadregeln",
      tex`Entlang eines Pfades multiplizieren. Für ein Ereignis die Wahrscheinlichkeiten aller zugehörigen Pfade addieren.`,
      8,
    ],
  ],
  Winkel: [
    [
      "Scheitelpunkt und Schenkel",
      tex`Die beiden Schenkel sind Strahlen mit gemeinsamem Anfangspunkt, dem Scheitelpunkt.`,
    ],
    ["Grad", tex`Ein Vollwinkel misst $360^\circ$.`],
    [
      "Spitz und recht",
      tex`Spitz: $0^\circ<\alpha<90^\circ$. Recht: $\alpha=90^\circ$.`,
    ],
    [
      "Stumpf und gestreckt",
      tex`Stumpf: $90^\circ<\alpha<180^\circ$. Gestreckt: $\alpha=180^\circ$.`,
    ],
    ["Überstumpf", tex`$180^\circ<\alpha<360^\circ$`],
    [
      "Nebenwinkel",
      tex`Gemeinsamer Schenkel, die beiden übrigen bilden eine Gerade. Summe $180^\circ$.`,
      6,
    ],
    [
      "Scheitelwinkel",
      tex`Gegenüberliegende Winkel an einer Kreuzung sind gleich groß.`,
      6,
    ],
    [
      "Stufenwinkel",
      "An Parallelen in gleicher Lage, etwa jeweils rechts oben. Beide sind gleich groß.",
      6,
    ],
    [
      "Wechselwinkel",
      "An Parallelen auf entgegengesetzten Seiten der Schnittgeraden, beide innen oder beide außen. Beide sind gleich groß.",
      6,
    ],
    [
      "Innen- und Außenwinkel",
      tex`Innen im Dreieck bzw. außen zwischen einer Seite und der Verlängerung ihrer Nachbarseite.`,
      6,
    ],
    [
      "Dreiecksarten nach Seiten",
      tex`Gleichseitig hat drei gleich lange Seiten, gleichschenklig mindestens zwei, ungleichseitig drei unterschiedlich lange.`,
    ],
    [
      "Dreiecksarten nach Winkeln",
      tex`Der größte Winkel entscheidet. Unter $90^\circ$ spitzwinklig, bei $90^\circ$ rechtwinklig, darüber stumpfwinklig.`,
    ],
  ],
  "Zahlen runden": [
    [
      "Rundungsstelle",
      tex`Bei $347$ steht die $4$ an der Zehnerstelle. Beim Runden auf Zehner entscheidet die folgende $7$.`,
    ],
    ["Näherungszeichen", tex`$\approx$ bedeutet „ungefähr gleich“.`],
  ],
  Überschlag: [
    [
      "Näherungswert",
      tex`Mit gerundeten Zahlen rechnet man leichter. $198+403$ ergibt ungefähr $600$, genau $601$.`,
    ],
  ],
  Vorrangregeln: [
    ["Punktrechnung", tex`Multiplikation und Division.`],
    ["Strichrechnung", tex`Addition und Subtraktion.`],
    [
      "Gleicher Rang",
      tex`Mal und Geteilt von links nach rechts: $12:3\cdot2=8$. Ebenso Plus und Minus.`,
    ],
  ],
  Zahlenstrahl: [
    ["Zahlenstrahl", tex`Beginnt am Nullpunkt und geht in eine Richtung.`],
    [
      "Zahlengerade",
      tex`Geht in beide Richtungen. Links von null liegen bei üblicher Orientierung die negativen Zahlen.`,
      7,
    ],
    [
      "Schrittweite",
      tex`Zahlenabstand zwischen benachbarten Teilstrichen. Zähle die Zwischenräume.`,
    ],
  ],
  "Anteile berechnen": [
    ["Ganzes und Teil", tex`Von insgesamt 24 Kindern tragen 6 eine Brille.`],
    ["Anteil", tex`Der Teil im Verhältnis zum Ganzen, hier $\frac6{24}$.`],
  ],
  "Formeln umstellen": [
    ["Formel", tex`Eine Gleichung, die Größen verknüpft, etwa $A=a\cdot b$.`],
    [
      "Freistellen",
      tex`Die gesuchte Größe steht am Ende allein auf einer Seite.`,
    ],
  ],
  "Flächeninhalt und Umfang ebener Figuren": [
    [
      "Umfang",
      tex`Die Länge $u$ des Randes, etwa in Zentimetern. Beim Quadrat gilt $u=4a$.`,
    ],
    [
      "Flächeninhalt",
      tex`Die Größe $A$ der eingeschlossenen Fläche, etwa in Quadratzentimetern.`,
    ],
    [
      "Grundseite und Höhe",
      tex`Die zugehörige Höhe steht senkrecht auf der Grundseite oder ihrer Verlängerung.`,
      7,
    ],
    [
      "Parallel und senkrecht",
      tex`Parallele Geraden haben überall denselben Abstand. Senkrechte Geraden schneiden sich im rechten Winkel.`,
    ],
    [
      "Achsensymmetrie",
      tex`Beim Falten an der Symmetrieachse decken sich beide Hälften.`,
    ],
  ],
  "Wahr oder falsch?": [
    ["Aussage", tex`Ein Satz, der wahr oder falsch sein kann.`],
    ["Begründung", tex`Zeigt, warum die Entscheidung stimmt.`],
    [
      "Gegenbeispiel",
      tex`Ein einziger Gegenfall widerlegt eine allgemeine Aussage.`,
    ],
  ],
};

begriffe.Wortterme = begriffe.Grundrechenarten;
begriffe.Grundrechenarten = [
  ...begriffe.Grundrechenarten,
  [
    "Natürliche Zahlen",
    tex`Die Zählzahlen $1,2,3,\ldots$. Je nach Vereinbarung gehört auch die Null dazu.`,
  ],
  [
    "Operand",
    tex`Eine Zahl, mit der gerechnet wird. Bei $7+5$ sind es $7$ und $5$.`,
  ],
  ["Umkehraufgabe", tex`Aus $7+5=12$ wird etwa $12-5=7$.`],
  [
    "Umkehroperation",
    "Addieren und Subtrahieren derselben Zahl heben sich auf. Das gilt auch für Malnehmen und Teilen mit derselben Zahl ungleich null.",
  ],
  ["Divisor", "Durch null darfst du nicht teilen."],
  [
    "Rechentabelle",
    "Zeile waagerecht, Spalte senkrecht. Am Schnittpunkt steht das Ergebnis.",
  ],
];
begriffe.Einheiten = [
  ["Größe", "Was gemessen wird, etwa die Länge."],
  [
    "Maßzahl und Einheit",
    "Die Maßzahl gibt an, wie oft die Einheit in die Größe passt.",
  ],
  [
    "Umrechnungsfaktor",
    "Zur kleineren Einheit multiplizieren, zur größeren durch denselben Faktor teilen.",
  ],
];

const einheitenTabellen = [
  {
    title: "Länge",
    from: 5,
    names: "Kilometer Meter Dezimeter Zentimeter Millimeter",
    rows: [
      ["km", 1000, "m"],
      ["m", 10, "dm"],
      ["dm", 10, "cm"],
      ["cm", 10, "mm"],
    ],
  },
  {
    title: "Flächeninhalt",
    from: 6,
    names:
      "Quadratkilometer Hektar Ar Quadratmeter Quadratdezimeter Quadratzentimeter Quadratmillimeter",
    rows: [
      ["km²", 100, "ha"],
      ["ha", 100, "a"],
      ["a", 100, "m²"],
      ["m²", 100, "dm²"],
      ["dm²", 100, "cm²"],
      ["cm²", 100, "mm²"],
    ],
  },
  {
    title: "Volumen",
    from: 6,
    names:
      "Kubikmeter Kubikdezimeter Kubikzentimeter Kubikmillimeter Liter Milliliter",
    rows: [
      ["m³", 1000, "dm³"],
      ["dm³", 1000, "cm³"],
      ["cm³", 1000, "mm³"],
      ["l", 1000, "ml"],
      ["l", 1, "dm³"],
      ["ml", 1, "cm³"],
    ],
  },
  {
    title: "Masse",
    from: 5,
    names: "Tonne Kilogramm Gramm Milligramm",
    rows: [
      ["t", 1000, "kg"],
      ["kg", 1000, "g"],
      ["g", 1000, "mg"],
    ],
  },
  {
    title: "Zeit",
    from: 5,
    names: "Tag Stunde Minute Sekunde",
    rows: [
      ["d", 24, "h"],
      ["h", 60, "min"],
      ["min", 60, "s"],
    ],
  },
];
