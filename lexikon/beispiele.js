const tex = String.raw;

function dreisatz(left, right, rows, resultColumn = 1) {
  const body = rows
    .map((row, i) =>
      row
        .map((value, j) => {
          const number = String(value)
            .replace(",", "{,}")
            .replace(/^(\d)(\d{3})(?=\{|$)/, "$1\\,$2");
          return i === 2 && j === resultColumn
            ? tex`\mathbf{${number}}`
            : number;
        })
        .join(" & "),
    )
    .join(tex`\\`);
  return tex`$\begin{array}{r|r}\text{${left}} & \text{${right}}\\\hline ${body}\end{array}$`;
}

function prozent(rows, resultColumn) {
  return dreisatz("Prozent", "€", rows, resultColumn);
}

const lexikonBeispiele = {
  runden: [
    tex`Erste wegfallende Ziffer: $0$ bis $4$ abrunden, $5$ bis $9$ aufrunden.`,
    [tex`Auf Zehner`, tex`$347\approx350$`],
    [tex`Auf Hundertstel`, tex`$3{,}142\approx3{,}14$`, 6],
  ],
  ueberschlag: [
    tex`Für den Überschlag zuerst passend runden.`,
    [tex`Addition`, tex`$198+403\approx200+400=600$`],
    [tex`Subtraktion`, tex`$812-391\approx800-400=400$`],
    [tex`Multiplikation`, tex`$49\cdot21\approx50\cdot20=1\,000$`],
    [tex`Division`, tex`$396:19\approx400:20=20$`],
  ],
  teilbarkeitsregeln: [
    "",
    [
      tex`Ist $234$ durch $2$, $3$, $6$ und $9$ teilbar?`,
      tex`Ja. Endziffer $4$, Quersumme $9$. Durch $2$ und $3$ teilbar bedeutet auch durch $6$ teilbar.`,
    ],
    [
      tex`Ist $135$ durch $5$ und $10$ teilbar?`,
      tex`Endziffer $5$ → durch $5$ ja, durch $10$ nein.`,
    ],
  ],
  teiler: [
    tex`Ein Teiler teilt eine Zahl ohne Rest.`,
    [
      tex`Alle positiven Teiler von $18$`,
      tex`$18=1\cdot18=2\cdot9=3\cdot6$
$T_{18}=\{1;\,2;\,3;\,6;\,9;\,18\}$`,
    ],
  ],
  primzahlen: [
    "",
    [tex`Welche Zahlen sind prim? $1;\,2;\,9;\,13;\,21$`, tex`$2$ und $13$`],
  ],
  einheiten: [],
  wortterme: [
    tex`Subtrahiere 5 von 12 → $12-5=7$
Dividiere 12 durch 4 → $12:4=3$`,
    [tex`Verdopple die Summe aus $4$ und $7$.`, tex`$2\cdot(4+7)=22$`],
    [
      tex`Subtrahiere von $20$ den Quotienten aus $12$ und $3$.`,
      tex`$20-12:3=16$`,
    ],
  ],
  schriftliche_addition_subtraktion: [
    tex`Stellenwerte untereinander schreiben. Überträge beachten.`,
    [
      tex`Addition`,
      tex`$\begin{array}{rrrr}&3&6&8\\+&4&5&7\\ &\scriptscriptstyle1&\scriptscriptstyle1&\\\hline &8&2&5\end{array}$`,
    ],
    [
      tex`Subtraktion`,
      tex`$\begin{array}{rrrr}&7&0&2\\-&3&4&8\\ &\scriptscriptstyle1&\scriptscriptstyle1&\\\hline &3&5&4\end{array}$`,
    ],
  ],
  schriftliche_multiplikation_division: [
    tex`Teilprodukte addieren. Beim Teilen jeweils die nächste Ziffer herunterholen.`,
    [
      tex`Multiplikation`,
      tex`$\begin{array}{r}124\cdot23\\\hline2480\\+372\\\hline2852\end{array}$`,
    ],
    [
      tex`Division mit Rest`,
      tex`$\begin{array}{rl}937&:4=234\;\text{Rest }1\\\underline{-8\phantom{00}}\\13\phantom0\\\underline{-12\phantom0}\\17\\\underline{-16}\\1\end{array}$
Probe: $234\cdot4+1=937$`,
    ],
  ],
  natuerliche_zahlen_addieren_subtrahieren: [
    "",
    [tex`Addition`, tex`$364+238=602$`],
    [tex`Subtraktion`, tex`$604-286=318$`],
  ],
  natuerliche_zahlen_multiplizieren_dividieren: [
    "",
    [tex`Multiplikation`, tex`$25\cdot16=400$`],
    [tex`Division`, tex`$144:12=12$`],
  ],
  umkehraufgabe: [
    tex`Die Umkehroperation macht eine Rechnung rückgängig.`,
    [tex`$7+5=12$`, tex`$12-5=7$`],
    [tex`$14-6=8$`, tex`$8+6=14$`],
    [tex`$6\cdot4=24$`, tex`$24:4=6$`],
    [tex`$30:5=6$`, tex`$6\cdot5=30$`],
    [tex`$7^2=49$ für positive Zahlen`, tex`$\sqrt{49}=7$`],
  ],
  ganze_zahlen_addieren_subtrahieren: [
    tex`$a+(-b)=a-b$
$a-(-b)=a+b$`,
    [tex`Addition`, tex`$-8+5=-3$`],
    [tex`Subtraktion`, tex`$4-(-7)=4+7=11$`],
  ],
  ganze_zahlen_multiplizieren_dividieren: [
    tex`Bei zwei Zahlen ungleich null ergeben gleiche Vorzeichen Plus, verschiedene Minus.`,
    [tex`Multiplikation`, tex`$(-8)\cdot(-3)=24$`],
    [tex`Division`, tex`$(-24):6=-4$`],
  ],
  dezimalbrueche_addieren_subtrahieren: [
    tex`Komma unter Komma. Fehlende Stellen mit Nullen ergänzen.`,
    [tex`Addition`, tex`$2{,}75+0{,}60=3{,}35$`],
    [tex`Subtraktion`, tex`$4{,}20-1{,}85=2{,}35$`],
  ],
  dezimalbrueche_multiplizieren_dividieren: [
    tex`Beim Multiplizieren die Nachkommastellen beider Faktoren zusammenzählen. Beim Dividieren beide Kommas gleich weit nach rechts verschieben, bis der Divisor ganzzahlig ist.`,
    [tex`Multiplikation`, tex`$1{,}2\cdot0{,}3=0{,}36$`],
    [tex`Division`, tex`$4{,}8:0{,}6=48:6=8$`],
  ],
  potenzen: [
    "",
    [tex`Potenz`, tex`$3^4=3\cdot3\cdot3\cdot3=81$`],
    [tex`Quadratwurzel`, tex`$\sqrt{144}=12$`],
    [tex`Negative Basis`, tex`$(-5)^2=(-5)\cdot(-5)=25$`, 8],
  ],
  zehnerpotenzen_multiplizieren_dividieren: [
    "Beim Multiplizieren mit 100 verschiebt sich das Komma zwei Stellen nach rechts, beim Dividieren durch 100 zwei nach links.",
    [tex`Mit ganzen Zahlen`, tex`$34\cdot100=3\,400$ und $3\,400:100=34$`],
    [tex`Komma nach rechts`, tex`$3{,}42\cdot10^3=3\,420$`, 6],
    [tex`Komma nach links`, tex`$8{,}5:10^2=0{,}085$`, 6],
  ],
  vorrang: [
    tex`Klammern → Potenzen → Punktrechnung → Strichrechnung`,
    [tex`Punkt vor Strich`, tex`$3+4\cdot2=3+8=11$`],
    [tex`Mit Klammern`, tex`$(3+4)\cdot2^2=7\cdot4=28$`],
  ],
  zahlengerade: [
    tex`Schrittweite $=\dfrac{\text{Zahlendifferenz}}{\text{Anzahl der Schritte}}$`,
    [
      tex`Von $0$ bis $20$ sind es zehn gleiche Schritte. Drei Schritte rechts von $0$?`,
      tex`$s=20:10=2$, also $x=3\cdot2=6$`,
    ],
    [
      tex`Von $2$ bis $5$ sind es sechs gleiche Schritte. Zwei Schritte rechts von $2$?`,
      tex`$\begin{aligned}s&=(5-2):6=0{,}5\\x&=2+2\cdot0{,}5=3\end{aligned}$`,
      6,
    ],
  ],
  additionstabellen: [
    tex`Zeilenwert plus Spaltenwert ergibt die Summe.`,
    [
      tex`Felder berechnen`,
      tex`$\begin{array}{c|rr}+&8&9\\\hline 7&15&16\end{array}$`,
    ],
    [tex`Fehlender Summand · $7+\square=12$`, tex`$\square=12-7=5$`],
  ],
  subtraktionstabellen: [
    tex`Zeilenwert minus Spaltenwert ergibt die Differenz.`,
    [
      tex`Felder berechnen`,
      tex`$\begin{array}{c|rr}-&6&7\\\hline 14&8&7\end{array}$`,
    ],
    [tex`Fehlender Minuend · $\square-6=8$`, tex`$\square=8+6=14$`],
  ],
  multiplikationstabellen: [
    tex`Zeilenwert mal Spaltenwert ergibt das Produkt.`,
    [
      tex`Felder berechnen`,
      tex`$\begin{array}{c|rr}\cdot&8&9\\\hline 7&56&63\end{array}$`,
    ],
    [tex`Fehlender Faktor · $7\cdot\square=42$`, tex`$\square=42:7=6$`],
  ],
  termtabellen: [
    tex`Setze jeden Wert für die Variable $x$ ein.`,
    [
      tex`Termwerte für $2x+3$`,
      tex`$\begin{array}{c|ccc}x&1&2&3\\\hline2x+3&5&7&9\end{array}$`,
    ],
  ],
  brueche_kuerzen: [
    tex`Zähler und Nenner durch denselben gemeinsamen Teiler teilen.`,
    [
      tex`Vollständig kürzen`,
      tex`$\dfrac{18}{24}\underset{2}{=}\dfrac9{12}\underset{3}{=}\dfrac34$`,
    ],
  ],
  brueche_ordnen: [
    tex`Auf einen gemeinsamen Nenner erweitern, dann die Zähler vergleichen.`,
    [
      tex`Ordne $\frac23,\frac12,\frac34$ aufsteigend.`,
      tex`$\dfrac6{12}<\dfrac8{12}<\dfrac9{12}$
$\dfrac12<\dfrac23<\dfrac34$`,
    ],
  ],
  brueche_umwandeln: [
    "",
    [
      tex`$\frac34$ als Dezimalzahl`,
      tex`$\dfrac34\overset{25}{=}\dfrac{75}{100}=0{,}75$`,
    ],
    [tex`$0{,}6$ als Bruch`, tex`$0{,}6=\dfrac6{10}\underset{2}{=}\dfrac35$`],
    [
      tex`$\frac25$ in Prozent`,
      tex`$\dfrac25\overset{20}{=}\dfrac{40}{100}=40\,\%$`,
    ],
    [
      tex`$25\,\%$ als Bruch`,
      tex`$25\,\%=\dfrac{25}{100}\underset{25}{=}\dfrac14$`,
    ],
    [
      tex`$\frac73$ als gemischte Zahl`,
      tex`$\dfrac73=\dfrac63+\dfrac13=2\dfrac13$`,
    ],
    [tex`$1\frac12$ als Bruch`, tex`$1\dfrac12=\dfrac22+\dfrac12=\dfrac32$`],
    [tex`$0{,}08$ in Prozent`, tex`$0{,}08=8\,\%$`],
    [tex`$15\,\%$ als Dezimalzahl`, tex`$15\,\%=0{,}15$`],
  ],
  brueche_umwandlungstabelle: [
    tex`Bruch, Dezimalzahl und Prozent geben denselben Anteil an.`,
    [
      tex`Ergänze die beiden anderen Darstellungen von $\frac38$.`,
      tex`$\dfrac38=\dfrac{375}{1000}=0{,}375$
` +
        dreisatz("Achtel", "Prozent", [
          [8, 100],
          [1, "12,5"],
          [3, "37,5"],
        ]),
    ],
  ],
  brueche_addieren_subtrahieren: [
    tex`Zuerst auf den gleichen Nenner bringen. Dann nur die Zähler addieren oder subtrahieren.`,
    [
      tex`Addition`,
      tex`$\dfrac13+\dfrac14=\dfrac4{12}+\dfrac3{12}=\dfrac7{12}$`,
    ],
    [tex`Subtraktion`, tex`$\dfrac56-\dfrac13=\dfrac56-\dfrac26=\dfrac12$`],
  ],
  brueche_multiplizieren_dividieren: [
    tex`Zähler mal Zähler, Nenner mal Nenner. Beim Dividieren mit dem Kehrwert des zweiten Bruchs multiplizieren.`,
    [tex`Multiplizieren`, tex`$\dfrac23\cdot\dfrac35=\dfrac6{15}=\dfrac25$`],
    [tex`Dividieren`, tex`$\dfrac23:\dfrac45=\dfrac23\cdot\dfrac54=\dfrac56$`],
    [tex`Vervielfachen`, tex`$3\cdot\dfrac14=\dfrac34$`],
    [tex`Teilen`, tex`$\dfrac34:2=\dfrac34\cdot\dfrac12=\dfrac38$`],
  ],
  bruchterme_berechnen: [
    "Den Bruch zuerst in eine Dezimalzahl umwandeln.",
    [
      "Bruch und Dezimalzahl · Punkt vor Strich",
      tex`$\begin{aligned}0{,}8-\tfrac12\cdot0{,}6&=0{,}8-0{,}5\cdot0{,}6\\&=0{,}8-0{,}3\\&=0{,}5\end{aligned}$`,
    ],
  ],
  anteile: [
    "Beim Dreisatz zuerst auf einen Teil zurückrechnen.",
    [
      tex`$\frac35$ von $40\,\mathrm{kg}$`,
      dreisatz("Teile", "kg", [
        [5, 40],
        [1, 8],
        [3, 24],
      ]),
    ],
    [
      "6 von 24 Kindern tragen eine Brille. Welcher Bruchteil ist das?",
      tex`$\dfrac6{24}\underset{6}{=}\dfrac14$`,
    ],
  ],
  proportionalitaet: [
    "Beide Spalten durch 3 teilen, dann beide mit 5 multiplizieren.",
    [
      "3 Hefte kosten 6 €. Wie viel kosten 5?",
      dreisatz("Hefte", "€", [
        [3, 6],
        [1, 2],
        [5, 10],
      ]),
    ],
  ],
  indirekte_proportionalitaet: [
    "Links durch 4 teilen, rechts mit 4 multiplizieren. Danach links mit 3 multiplizieren, rechts durch 3 teilen.",
    [
      "4 gleiche Pumpen brauchen 6 Stunden. Wie lange brauchen 3?",
      dreisatz("Pumpen", "Stunden", [
        [4, 6],
        [1, 24],
        [3, 8],
      ]),
    ],
  ],
  prozentrechnung: [
    tex`Dreisatz: zuerst auf $1\,\%$ zurückrechnen.`,
    [
      tex`Prozentwert · $15\,\%$ von 80 €`,
      prozent([
        [100, 80],
        [1, "0,80"],
        [15, 12],
      ]),
    ],
    [
      tex`Grundwert · 12 € sind $15\,\%$.`,
      prozent([
        [15, 12],
        [1, "0,80"],
        [100, 80],
      ]),
    ],
    [
      "Prozentsatz · 12 € von 80 €",
      prozent(
        [
          [100, 80],
          [1, "0,80"],
          [15, 12],
        ],
        0,
      ),
    ],
    [
      tex`Auf Cent runden · $12{,}5\,\%$ von 49,90 €`,
      prozent([
        [100, "49,90"],
        [1, "0,499"],
        ["12,5", "6,2375"],
      ]) +
        tex`
Gerundet: $6{,}24\,\text{€}$`,
    ],
  ],
  prozent_alltag: [
    "",
    [
      tex`Brutto 238 € einschließlich $19\,\%$ Mehrwertsteuer. Wie hoch ist der Nettopreis?`,
      prozent([[119, 238], [1, 2], [100, 200]]),
    ],
    [
      tex`200 € mit $20\,\%$ Rabatt und anschließend $3\,\%$ Skonto. Was zahlst du?`,
      tex`Nach Rabatt $200\cdot0{,}8=160$ €. Mit Skonto $160\cdot0{,}97=155{,}20$ €.`,
    ],
    [
      tex`A bietet $15\,\%$ Rabatt auf 80 € plus 5 € Versand. B verlangt 70 € inklusive Versand. Was ist günstiger?`,
      tex`A kostet $80\cdot0{,}85+5=73$ €. B ist um $73-70=3$ € günstiger.`,
    ],
    [
      tex`Ein Fahrrad für 500 € verliert jährlich $20\,\%$ seines jeweiligen Wertes. Was bleibt nach zwei Jahren?`,
      tex`Nach einem Jahr $500\cdot0{,}8=400$ €. Nach zwei Jahren $400\cdot0{,}8=320$ €. Der Wertverlust beträgt 180 €.`,
    ],
  ],
  prozentuale_veraenderung: [
    tex`Um $20\,\%$ gesenkt heißt auf $80\,\%$ des ursprünglichen Preises gesenkt.`,
    [
      tex`$20\,\%$ Rabatt auf 80 € · $100\,\%-20\,\%=80\,\%$`,
      prozent([
        [100, 80],
        [1, "0,80"],
        [80, 64],
      ]),
    ],
    [
      tex`$10\,\%$ Aufschlag auf 80 € · $100\,\%+10\,\%=110\,\%$`,
      prozent([
        [100, 80],
        [1, "0,80"],
        [110, 88],
      ]),
    ],
    [
      tex`Nach $20\,\%$ Rabatt entsprechen 64 € noch $80\,\%$. Alter Preis?`,
      prozent([
        [80, 64],
        [1, "0,80"],
        [100, 80],
      ]),
    ],
    [
      tex`Nach $10\,\%$ Aufschlag entsprechen 88 € jetzt $110\,\%$. Alter Preis?`,
      prozent([
        [110, 88],
        [1, "0,80"],
        [100, 80],
      ]),
    ],
    [
      "Preisanstieg von 80 € auf 92 €",
      prozent(
        [
          [100, 80],
          [1, "0,80"],
          [115, 92],
        ],
        0,
      ) +
        tex`
$115\,\%-100\,\%=15\,\%$ Anstieg`,
    ],
    [
      "Preissenkung von 80 € auf 68 €",
      prozent(
        [
          [100, 80],
          [1, "0,80"],
          [85, 68],
        ],
        0,
      ) +
        tex`
$100\,\%-85\,\%=15\,\%$ Rückgang`,
    ],
  ],
  zinsen: [
    tex`Das Anfangskapital entspricht $100\,\%$.`,
    [
      tex`Jahreszinsen bei 500 € und $3\,\%$`,
      prozent([
        [100, 500],
        [1, 5],
        [3, 15],
      ]),
    ],
    [
      tex`Kapital bei 15 € Jahreszinsen und $3\,\%$`,
      prozent([
        [3, 15],
        [1, 5],
        [100, 500],
      ]),
    ],
    [
      "Zinssatz bei 15 € Jahreszinsen auf 500 €",
      prozent(
        [
          [100, 500],
          [1, 5],
          [3, 15],
        ],
        0,
      ),
    ],
    [
      tex`Monatszinsen · 600 € zu $6\,\%$ pro Jahr für vier Monate`,
      "Jahreszinsen\n" +
        prozent([
          [100, 600],
          [1, 6],
          [6, 36],
        ]) +
        "\nZinsen für vier Monate\n" +
        dreisatz("Monate", "€", [
          [12, 36],
          [1, 3],
          [4, 12],
        ]),
    ],
  ],
  zinseszins: [
    tex`Zinsen werden mitverzinst. Jedes Jahr startet mit einem neuen Grundwert. Bei $5\,\%$ Zinsen sind es am Jahresende $105\,\%$. Jahreszinsen auf Cent runden. Alle Beträge in Euro.`,
    [
      tex`1 000 € für drei Jahre zu $5\,\%$ jährlich`,
      tex`$\begin{array}{c|r|r|r}
\text{Jahr}&\text{Startkapital}&\text{Jahreszinsen}&\text{Endkapital}\\\hline
1&1\,000{,}00&50{,}00&1\,050{,}00\\
2&1\,050{,}00&52{,}50&1\,102{,}50\\
3&1\,102{,}50&55{,}13&1\,157{,}63
\end{array}$`,
    ],
    [
      tex`1 000 € Kredit zu $5\,\%$. Jahresrate 400 €. Ergänze die Tabelle.`,
      tex`$\begin{array}{c|r|r|r}
\text{Jahr}&\text{Schulden}&\text{Jahreszinsen}&\text{Restschuld}\\\hline
1&1\,000{,}00&50{,}00&650{,}00\\
2&650{,}00&32{,}50&282{,}50\\
3&282{,}50&14{,}13&0{,}00
\end{array}$
Letzte Rate: $282{,}50+14{,}13=296{,}63\,\text{€}$`,
    ],
  ],
  terme_zusammenfassen: [
    tex`Bei gleichartigen Gliedern die Koeffizienten zusammenfassen: $ax+bx=(a+b)x$`,
    [tex`Eine Variable`, tex`$3x+5-x+2=2x+7$`],
    [tex`Zwei Variablen`, tex`$4a-3b+2a+b=6a-2b$`],
  ],
  terme_umformen: [
    tex`Distributivgesetz: $a(b+c)=ab+ac$`,
    [tex`Ausmultiplizieren`, tex`$3(2x-5)=6x-15$`],
    [tex`Ausklammern`, tex`$8x+12=4(2x+3)$`],
    [tex`Minusklammer`, tex`$5-(2x-3)=5-2x+3=8-2x$`],
  ],
  terme_berechnen: [
    tex`Für den Termwert die Zahlen einsetzen.`,
    [tex`$4(x+3)-5$ für $x=2$`, tex`$4\cdot(2+3)-5=4\cdot5-5=15$`],
    [tex`$2x^2-3$ für $x=-2$`, tex`$2\cdot(-2)^2-3=2\cdot4-3=5$`, 7],
    [tex`$ab+2a$ für $a=3$, $b=4$`, tex`$3\cdot4+2\cdot3=12+6=18$`],
  ],
  lineare_gleichungen_einfach: [
    tex`Umkehroperation: Auf beiden Seiten dasselbe rechnen, bis $x$ allein steht.`,
    [tex`Addition`, tex`$\begin{aligned}x+4&=9&&\mid -4\\x&=5\end{aligned}$`],
    [
      tex`Subtraktion`,
      tex`$\begin{aligned}x-3&=7&&\mid +3\\x&=10\end{aligned}$`,
    ],
    [
      tex`Multiplikation`,
      tex`$\begin{aligned}3x&=18&&\mid :3\\x&=6\end{aligned}$`,
    ],
    [
      tex`Division`,
      tex`$\begin{aligned}x:4&=3&&\mid \cdot4\\x&=12\end{aligned}$`,
    ],
  ],
  lineare_gleichungen: [
    "",
    [
      tex`$ax+b=c$`,
      tex`$\begin{aligned}3x+2&=17&&\mid -2\\3x&=15&&\mid :3\\x&=5\end{aligned}$
Probe: $3\cdot5+2=17$`,
    ],
    [
      tex`$ax=bx+c$`,
      tex`$\begin{aligned}5x&=2x-12&&\mid -2x\\3x&=-12&&\mid :3\\x&=-4\end{aligned}$`,
    ],
    [
      tex`$ax+b=cx$`,
      tex`$\begin{aligned}2x+9&=5x&&\mid -2x\\9&=3x&&\mid :3\\x&=3\end{aligned}$`,
    ],
    [
      tex`$a=bx+c$`,
      tex`$\begin{aligned}11&=-3x+5&&\mid -5\\6&=-3x&&\mid :(-3)\\-2&=x\end{aligned}$`,
    ],
    [
      tex`Bruchlösung und gerundete Dezimalzahl`,
      tex`$\begin{aligned}6x-1&=9&&\mid +1\\6x&=10&&\mid :6\\x&=\dfrac{10}6=\dfrac53\\x&\approx1{,}67\end{aligned}$`,
    ],
  ],
  lineare_gleichungen_beidseitig: [
    tex`Alle Terme mit $x$ auf eine Seite bringen, die Zahlen auf die andere.`,
    [
      tex`$ax+b=cx+d$`,
      tex`$\begin{aligned}5x-4&=2x+8&&\mid -2x\\3x-4&=8&&\mid +4\\3x&=12&&\mid :3\\x&=4\end{aligned}$`,
    ],
  ],
  lineare_gleichungen_umstellen: [
    tex`Nach $y$ auflösen: $y$ soll allein auf einer Seite stehen.`,
    [
      tex`$ax+by=c$`,
      tex`$\begin{aligned}4x+2y&=10&&\mid -4x\\2y&=10-4x&&\mid :2\\y&=5-2x\end{aligned}$`,
    ],
    [
      tex`$ax+c=by$`,
      tex`$\begin{aligned}6x-4&=2y&&\mid :2\\3x-2&=y\\y&=3x-2\end{aligned}$`,
    ],
  ],
  formel_umstellen: [
    tex`Die gesuchte Größe durch Umkehroperationen freistellen.`,
    [
      tex`Rechteckfläche nach $b$ umstellen`,
      tex`$\begin{aligned}A&=a\cdot b&&\mid :a\\\dfrac Aa&=b\end{aligned}$`,
    ],
    [
      tex`Rechteckumfang nach $a$ umstellen`,
      tex`$\begin{aligned}u&=2(a+b)&&\mid :2\\\dfrac u2&=a+b&&\mid -b\\\dfrac u2-b&=a\end{aligned}$`,
    ],
  ],
  geometrie: [
    "",
    [
      tex`Quadrat mit $a=4\,\mathrm{cm}$`,
      tex`$\begin{aligned}A&=a^2=16\,\mathrm{cm}^2\\u&=4a=16\,\mathrm{cm}\end{aligned}$`,
    ],
    [
      tex`Rechteck mit $a=5\,\mathrm{cm}$ und $b=3\,\mathrm{cm}$`,
      tex`$\begin{aligned}A&=ab=15\,\mathrm{cm}^2\\u&=2(a+b)=16\,\mathrm{cm}\end{aligned}$`,
    ],
    [
      tex`Dreieck mit Grundseite $g=8\,\mathrm{cm}$ und Höhe $h=3\,\mathrm{cm}$`,
      tex`$A=\dfrac{g\cdot h}2=\dfrac{8\cdot3}2\,\mathrm{cm}^2=12\,\mathrm{cm}^2$`,
      7,
    ],
    [
      tex`Rechteck mit $u=22\,\mathrm{cm}$ und $a=4\,\mathrm{cm}$`,
      tex`$b=\dfrac u2-a=11\,\mathrm{cm}-4\,\mathrm{cm}=7\,\mathrm{cm}$`,
    ],
  ],
  statistik: [
    "",
    [
      tex`Ordne die Datenreihe $5;\,2;\,1;\,2;\,10$.`,
      tex`$1;\,2;\,2;\,5;\,10$`,
    ],
    [
      tex`Arithmetisches Mittel · Durchschnitt`,
      tex`$\begin{aligned}\bar x&=\dfrac{1+2+2+5+10}5\\&=\dfrac{20}5=4\end{aligned}$`,
    ],
    [
      tex`Median bei ungerader Anzahl`,
      tex`$1;\,2;\,\mathbf{2};\,5;\,10$
Median: $2$`,
    ],
    [tex`Modalwert · häufigster Wert`, tex`Die $2$ kommt zweimal vor.`],
    [tex`Spannweite · Maximum minus Minimum`, tex`$10-1=9$`],
    [
      tex`Relative Häufigkeit der $2$ · $\frac25=0{,}4$`,
      dreisatz("Anzahl", "Prozent", [
        [5, 100],
        [1, 20],
        [2, 40],
      ]),
    ],
    [
      tex`Median bei gerader Anzahl · $1;\,2;\,\mathbf{2};\,\mathbf{5};\,7;\,10$`,
      tex`$\dfrac{2+5}2=3{,}5$`,
    ],
  ],
  baumdiagramme: [
    tex`Entlang eines Pfades multiplizieren, die Wahrscheinlichkeiten passender Pfade addieren. Zwei Ziehungen aus einer Urne mit zwei roten ($R$) und einer blauen Kugel ($B$).`,
    [
      tex`Zweimal Rot mit Zurücklegen`,
      tex`$P(RR)=\dfrac23\cdot\dfrac23=\dfrac49$`,
    ],
    [
      tex`Genau einmal Rot ohne Zurücklegen`,
      tex`$\begin{aligned}P(RB)+P(BR)&=\dfrac23\cdot\dfrac12+\dfrac13\cdot1\\&=\dfrac23\end{aligned}$`,
    ],
  ],
  wahrscheinlichkeiten: [
    tex`Beim Laplace-Experiment sind alle Ergebnisse gleich wahrscheinlich.
$P(E)=\dfrac{k}{n}$ mit $k$ günstigen von $n$ möglichen Ergebnissen.`,
    [
      "Gerade Zahl beim fairen Würfel",
      tex`$P(\text{gerade})=\dfrac36=\dfrac12$
` +
        dreisatz("Seiten", "Prozent", [
          [6, 100],
          [1, tex`\frac{100}6`],
          [3, 50],
        ]),
    ],
    [
      "Drei rote und sieben blaue Kugeln. Wie wahrscheinlich ist Rot?",
      tex`$P(\text{Rot})=\dfrac3{10}$
` +
        dreisatz("Kugeln", "Prozent", [
          [10, 100],
          [1, 10],
          [3, 30],
        ]),
    ],
  ],
  winkel: [
    "",
    [
      tex`Zeigerwinkel um vier Uhr`,
      tex`$4\cdot30^\circ=120^\circ$
$360^\circ-120^\circ=240^\circ$`,
    ],
    [
      tex`Viertelkreis · $25\,\%$ im Kreisdiagramm`,
      dreisatz("Prozent", "Grad", [
        [100, 360],
        [1, "3,6"],
        [25, 90],
      ]),
    ],
    [
      tex`Winkelart von $125^\circ$`,
      tex`$90^\circ<125^\circ<180^\circ$ → stumpf`,
    ],
    [
      tex`Dreieck mit $45^\circ,45^\circ,90^\circ$`,
      tex`Gleichschenklig und rechtwinklig`,
    ],
  ],
  winkelsaetze: [
    tex`Scheitelwinkel liegen gegenüber, Nebenwinkel nebeneinander. An Parallelen sind Stufenwinkel (gleiche Lage) und Wechselwinkel (gegenüberliegende Seiten der Schnittgeraden) jeweils gleich groß.`,
    [
      tex`Geradenkreuzung · Nebenwinkel`,
      tex`$\beta=180^\circ-60^\circ=120^\circ$`,
    ],
    [tex`Geradenkreuzung · Scheitelwinkel`, tex`$\gamma=60^\circ$`],
    [tex`Gleiche Lage an den Parallelen`, tex`$\delta=60^\circ$`],
    [
      tex`Außen an gegenüberliegenden Seiten der Schnittgeraden`,
      tex`$\varepsilon=60^\circ$`,
    ],
    [
      tex`Dreieck · Innenwinkelsumme $180^\circ$`,
      tex`$\alpha=180^\circ-50^\circ-60^\circ=70^\circ$`,
    ],
    [tex`Dreieck · Außenwinkel`, tex`$\beta=180^\circ-60^\circ=120^\circ$`],
  ],
  koerper: [
    tex`Tiefenkanten verkürzt und parallel zeichnen.`,
    [
      tex`Würfel mit $a=4\,\mathrm{cm}$ bei $45^\circ$ und Faktor $\frac12$`,
      tex`Vorderes Quadrat $4\,\mathrm{cm}\times4\,\mathrm{cm}$.
Tiefe $4\,\mathrm{cm}\cdot\frac12=2\,\mathrm{cm}$. Endpunkte verbinden.`,
    ],
  ],
  dreiecke_zeichnen: [
    tex`Kongruenzsätze: S steht für Seite, W für Winkel.`,
    [
      tex`SSS · $AB=5\,\mathrm{cm}$, $AC=4\,\mathrm{cm}$, $BC=3\,\mathrm{cm}$`,
      tex`Zeichne $AB$. Kreise um $A$ und $B$ mit Radien $4\,\mathrm{cm}$ und $3\,\mathrm{cm}$. Verbinde einen Schnittpunkt $C$ mit $A$ und $B$.`,
    ],
    [
      tex`WSW · $AB=5\,\mathrm{cm}$, $\alpha=60^\circ$, $\beta=45^\circ$`,
      tex`Beide Winkel auf derselben Seite von $AB$ antragen. Schnittpunkt der Schenkel: $C$.`,
    ],
    [
      tex`SWS · $AB=5\,\mathrm{cm}$, $AC=4\,\mathrm{cm}$, $\alpha=60^\circ$`,
      tex`Zeichne $AB$. Trage in $A$ den Winkel an und markiere $C$ auf dem Schenkel im Abstand $4\,\mathrm{cm}$. Verbinde $B$ und $C$.`,
    ],
    [
      tex`SsW · $AB=5\,\mathrm{cm}$, $BC=6\,\mathrm{cm}$, $\alpha=50^\circ$`,
      tex`Zeichne $AB$ und den Winkel bei $A$. Der Kreis um $B$ mit Radius $6\,\mathrm{cm}$ schneidet den freien Schenkel in $C$. Verbinde $B$ und $C$.`,
    ],
  ],
  vierecke_zeichnen: [
    tex`Innenwinkelsumme im Viereck: $360^\circ$`,
    [
      tex`Rechteck mit $a=5\,\mathrm{cm}$ und $b=3\,\mathrm{cm}$`,
      tex`Zeichne $AB=5\,\mathrm{cm}$. In $A$ und $B$ je $3\,\mathrm{cm}$ senkrecht zur selben Seite abtragen. Endpunkte verbinden.`,
    ],
  ],
  lineare_funktionen_zeichnen: [
    tex`$y=mx+b$ mit Steigung $m=\dfrac{\Delta y}{\Delta x}$ und $y$-Achsenabschnitt $b$.`,
    [
      tex`Zeichne $y=2x-1$ und bestimme die Nullstelle.`,
      tex`Gerade durch $P(0\mid-1)$ und $Q(1\mid1)$ zeichnen.
$\begin{aligned}2x-1&=0&&\mid +1\\2x&=1&&\mid :2\\x&=0{,}5\end{aligned}$
Schnittpunkt mit der $x$-Achse: $N(0{,}5\mid0)$`,
    ],
  ],
  funktionen: [
    tex`Setze das Argument $x$ ein. Der Funktionswert $f(x)$ ist die zugehörige $y$-Koordinate.`,
    [tex`Berechne $f(3)$ für $f(x)=2x+1$.`, tex`$f(3)=2\cdot3+1=7$`],
    [tex`$P(-2\mid y)$ auf der Parabel $f(x)=x^2-3$`, tex`$y=(-2)^2-3=1$`],
    [
      tex`Wertetabelle für $f(x)=2x^2$`,
      tex`$\begin{array}{c|rrrrr}x&-2&-1&0&1&2\\\hline f(x)&8&2&0&2&8\end{array}$`,
    ],
  ],
  wahr_falsch: [
    tex`Ein Gegenbeispiel widerlegt eine allgemeine Aussage.`,
    [
      tex`Jede durch $4$ teilbare Zahl ist gerade.`,
      tex`Wahr: Jedes Vielfache von 4 ist auch ein Vielfaches von 2, denn $4=2\cdot2$.`,
    ],
    [
      tex`Jede Primzahl ist ungerade.`,
      tex`Falsch: $2$ ist eine gerade Primzahl.`,
    ],
  ],
};
