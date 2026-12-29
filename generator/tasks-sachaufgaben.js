// Reine Textaufgaben. Jede Situation liefert Fragen mit ihren zugehörigen Ergebnissen.
window.MTGSachaufgaben = (() => {
  const pick = (values) => values[Math.floor(Math.random() * values.length)];
  const int = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const euro = (value) =>
    value.toLocaleString("de-DE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " €";

  function grundschule() {
    const n = int(12, 45),
      add = int(5, 25),
      used = int(3, 15);
    const item = pick(["Buntstifte", "Hefte", "Pinsel"]);
    return [
      `In der Klasse sind ${n} ${item}. Es kommen ${add} dazu.`,
      [
        `Wie viele ${item} sind es jetzt?`,
        `${n} + ${add} = ${n + add} ${item}`,
      ],
      [
        `${used} davon werden verliehen. Wie viele bleiben in der Klasse?`,
        `${n + add} − ${used} = ${n + add - used} ${item}`,
      ],
    ];
  }

  function rechnen() {
    const ort = pick(["Beim Schulfest", "Beim Sportfest", "Beim Sommerfest"]);
    const n = int(4, 9),
      size = pick([10, 12, 20, 24]),
      used = int(11, 35);
    return [
      `${ort} stehen ${n} volle Kisten mit je ${size} Flaschen bereit.`,
      [
        "Wie viele Flaschen sind das insgesamt?",
        `${n} · ${size} = ${n * size} Flaschen`,
      ],
      [
        `${used} Flaschen werden verkauft. Wie viele bleiben übrig?`,
        `${n * size} − ${used} = ${n * size - used} Flaschen`,
      ],
    ];
  }

  function brueche() {
    const [ort, item] = pick([
      ["Im Schulgarten", "Beete"],
      ["In der Bibliothek", "Regale"],
    ]);
    const d = int(3, 8),
      a = int(1, d - 1),
      n = int(3, 9);
    return [
      `${ort} gibt es ${d * n} ${item}. Die Klasse 6a betreut ${a}/${d} davon.`,
      [
        `Wie viele ${item} betreut die 6a?`,
        `${d * n} : ${d} · ${a} = ${a * n} ${item}`,
      ],
      [
        `Die 6b übernimmt den Rest. Wie viele ${item} sind das?`,
        `${d * n} − ${a * n} = ${(d - a) * n} ${item}`,
      ],
    ];
  }

  function einheiten() {
    const [name, large, small, factor] = pick([
      ["Für die Wanderung sind", "km", "m", 1000],
      ["Für die Dekoration sind", "m", "cm", 100],
      ["Für das Buffet sind", "l Saft", "ml", 1000],
      ["Für die Backaktion sind", "kg Mehl", "g", 1000],
    ]);
    const n = int(2, 9),
      extra = (int(1, 9) * factor) / 10;
    return [
      `${name} ${n} ${large} eingeplant.`,
      [
        `Wie viel ist das in ${small}?`,
        `${n} · ${factor} = ${n * factor} ${small}`,
      ],
      [
        `Es kommen ${extra} ${small} hinzu. Wie viel sind es insgesamt in ${small}?`,
        `${n * factor} + ${extra} = ${n * factor + extra} ${small}`,
      ],
    ];
  }

  function proportional() {
    const n = int(3, 8),
      m = n + int(2, 6),
      price = int(2, 7);
    if (pick([true, false])) {
      const item = pick(["Hefte", "Trinkflaschen", "Mappen"]);
      return [
        `${n} gleich teure ${item} kosten zusammen ${euro(n * price)}.`,
        [
          `Was kosten ${m} ${item}?`,
          `${euro(n * price)} : ${n} · ${m} = ${euro(m * price)}`,
        ],
        [
          `Wie viele ${item} erhält man für ${euro((m + 3) * price)}?`,
          `${euro((m + 3) * price)} : ${euro(price)} = ${m + 3} ${item}`,
        ],
      ];
    }
    const cost = 2 * n * (n + 1) * price;
    return [
      `Für einen Ausflug teilen sich ${2 * n} Personen die festen Buskosten zu gleichen Teilen. Jede zahlt ${euro((n + 1) * price)}.`,
      [
        `Was zahlt jede Person, wenn zwei weitere mitfahren?`,
        `${2 * n} · ${euro((n + 1) * price)} : ${2 * n + 2} = ${euro(n * price)}`,
      ],
      [
        "Wie hoch sind die Buskosten insgesamt?",
        `${2 * n + 2} · ${euro(n * price)} = ${euro(cost)}`,
      ],
    ];
  }

  function prozent(multi) {
    if (pick([true, false])) {
      const nights = int(2, 5),
        price = int(24, 42),
        bus = int(15, 35);
      const rate = pick([10, 15, 20, 25]),
        total = nights * price,
        subsidy = (total * rate) / 100;
      const intro = `Auf Klassenfahrt kostet die Unterkunft pro Person ${euro(price)} je Nacht. Die Klasse bleibt ${nights} Nächte. Der Förderverein übernimmt ${rate} % der Übernachtungskosten.`;
      const grant = [
        "Wie hoch ist der Zuschuss pro Person für den gesamten Aufenthalt?",
        `${multi ? euro(total) : `${nights} · ${euro(price)}`} · ${rate} % = ${euro(subsidy)}`,
      ];
      if (!multi) return [intro, grant];
      return [
        intro,
        [
          "Wie viel kostet die Unterkunft pro Person vor dem Zuschuss?",
          `${nights} · ${euro(price)} = ${euro(total)}`,
        ],
        grant,
        [
          `Die Busfahrt kostet zusätzlich ${euro(bus)} pro Person. Wie viel zahlt jede Person nach Abzug des Zuschusses insgesamt?`,
          `${euro(total)} − ${euro(subsidy)} + ${euro(bus)} = ${euro(total - subsidy + bus)}`,
        ],
      ];
    }
    const item = pick([
      "Ein Rucksack",
      "Eine Jacke",
      "Ein Fahrradhelm",
      "Ein Paar Schuhe",
    ]);
    const p = pick([10, 15, 20, 25, 30]),
      base = int(3, 12) * 10;
    const discount = (base * p) / 100,
      sale = base - discount;
    if (!multi && pick([true, false])) {
      return pick([true, false])
        ? [
            `${item} kostet nach ${p} % Rabatt noch ${euro(sale)}.`,
            [
              "Wie hoch war der ursprüngliche Preis?",
              `${euro(sale)} : ${100 - p} % = ${euro(base)}`,
            ],
          ]
        : [
            `${item} wird von ${euro(base)} auf ${euro(sale)} reduziert.`,
            [
              "Wie viel Prozent beträgt der Rabatt?",
              `(${euro(base)} − ${euro(sale)}) : ${euro(base)} · 100 % = ${p} %`,
            ],
          ];
    }
    return [
      `${item} kostet ${euro(base)}. Im Ausverkauf gibt es ${p} % Rabatt.`,
      [
        "Wie hoch ist der Rabatt in Euro?",
        `${euro(base)} · ${p} % = ${euro(discount)}`,
      ],
      [
        "Wie hoch ist der reduzierte Preis?",
        `${euro(base)} − ${euro(discount)} = ${euro(sale)}`,
      ],
      [
        "An der Kasse gibt es weitere 10 % auf den reduzierten Preis. Wie viel ist zu zahlen?",
        `${euro(sale)} · 90 % = ${euro(sale * 0.9)}`,
      ],
    ];
  }

  function zinsen(multi, calculator) {
    const name = pick(["Mia", "Leon", "Elif", "Jonas"]);
    const capital = int(2, 15) * 100,
      rate = int(1, 5),
      interest = (capital * rate) / 100;
    return [
      `${name} legt ${euro(capital)} zu ${rate} % Jahreszins an.`,
      [
        "Wie hoch sind die Zinsen im ersten Jahr?",
        `${euro(capital)} · ${rate} % = ${euro(interest)}`,
      ],
      calculator
        ? [
            "Die Zinsen werden jährlich gutgeschrieben und mitverzinst. Wie hoch ist das Guthaben nach zwei Jahren?",
            `${euro(capital)} · ${(1 + rate / 100).toFixed(2).replace(".", ",")}² = ${euro((capital + interest) * (1 + rate / 100))}`,
          ]
        : [
            "Wie hoch ist das Guthaben nach der ersten Zinsgutschrift?",
            `${euro(capital)} + ${euro(interest)} = ${euro(capital + interest)}`,
          ],
    ];
  }

  function gleichungen() {
    const [ort, item] = pick([
      ["Im Kino", "Karten"],
      ["Im Zoo", "Eintrittskarten"],
    ]);
    const n = int(3, 8),
      price = int(5, 14),
      extra = int(4, 12);
    return [
      `${ort} zahlt eine Gruppe ${euro(n * price + extra)} für ${n} gleich teure ${item} und Getränke. Davon entfallen ${euro(extra)} auf die Getränke.`,
      [
        "Wie viel kostet eine Karte?",
        `(${euro(n * price + extra)} − ${euro(extra)}) : ${n} = ${euro(price)}`,
      ],
      [
        `Wie viele Karten kann eine andere Gruppe für ${euro((n + 2) * price + extra)} kaufen, wenn sie ebenfalls ${euro(extra)} für Getränke ausgibt?`,
        `(${euro((n + 2) * price + extra)} − ${euro(extra)}) : ${euro(price)} = ${n + 2} Karten`,
      ],
    ];
  }

  function funktionen() {
    const service = pick(["Ein Fahrradverleih", "Ein Bootsverleih"]);
    const fee = int(2, 8),
      rate = int(3, 7),
      hours = int(2, 5),
      equal = hours + int(1, 3);
    return [
      `${service} verlangt ${euro(fee)} Grundgebühr und ${euro(rate)} pro Stunde.`,
      [
        "Gib die Kosten K in Euro als Funktion der Mietdauer x in Stunden an.",
        `K(x) = ${rate}x + ${fee}`,
      ],
      [
        `Was kosten ${hours} Stunden?`,
        `K(${hours}) = ${rate} · ${hours} + ${fee} = ${euro(fee + hours * rate)}`,
      ],
      [
        `Ein zweiter Anbieter verlangt ${euro(fee + equal * 2)} Grundgebühr und ${euro(rate - 2)} pro Stunde. Nach wie vielen Stunden sind beide gleich teuer?`,
        `x = (${fee + equal * 2} − ${fee}) : (${rate} − ${rate - 2}) = ${equal} Stunden`,
      ],
    ];
  }

  function flaechen() {
    const place = pick([
      "Ein rechteckiger Garten",
      "Ein rechteckiger Spielplatz",
      "Ein rechteckiger Schulhof",
    ]);
    const w = int(5, 14),
      l = w + int(2, 12);
    return [
      `${place} ist ${l} m lang und ${w} m breit.`,
      ["Wie groß ist die Fläche?", `${l} m · ${w} m = ${l * w} m²`],
      [
        "Wie viele Meter Zaun werden rundherum benötigt, wenn ein 2 m breites Tor frei bleibt?",
        `2 · (${l} m + ${w} m) − 2 m = ${2 * (l + w) - 2} m`,
      ],
    ];
  }

  function koerper() {
    const box = pick([
      "Eine quaderförmige Geschenkbox",
      "Eine quaderförmige Versandkiste",
    ]);
    const l = int(15, 30),
      w = int(8, 14),
      h = int(5, 12);
    return [
      `${box} ist ${l} cm lang, ${w} cm breit und ${h} cm hoch. Die Materialstärke ist vernachlässigbar.`,
      ["Wie groß ist das Volumen?", `${l * w * h} cm³`],
      [
        "Wie viel Karton braucht man für alle sechs Seiten ohne Überlappungen?",
        `${2 * (l * w + l * h + w * h)} cm²`,
      ],
    ];
  }

  // Stabile ID-Paare für die beiden Varianten in Freigabelinks.
  const definitions = {};
  for (const [id, label, reference, generate] of [
    [150, "Grundrechenarten", "addition_bis_100", grundschule],
    [
      130,
      "Grundrechenarten",
      "natuerliche_zahlen_addieren_subtrahieren",
      rechnen,
    ],
    [132, "Bruchrechnung", "anteile", brueche],
    [134, "Einheiten", "einheiten", einheiten],
    [136, "Proportionalität", "proportionalitaet", proportional],
    [138, "Prozentrechnung", "prozentrechnung", prozent],
    [140, "Zinsrechnung", "zinsen", zinsen],
    [142, "Gleichungen", "lineare_gleichungen_einfach", gleichungen],
    [144, "Lineare Funktionen", "lineare_funktionen_zeichnen", funktionen],
    [146, "Flächen und Umfang", "geometrie", flaechen],
    // Bis zur Klärung der Klassenstufen für Volumen und Oberfläche deaktiviert.
    // [148, "Körperberechnung", "geometrie", koerper],
  ]) {
    for (const multi of [false, true]) {
      const key = "sach_" + generate.name;
      definitions[multi ? key + "_teile" : key] = {
        label,
        reference,
        generate,
        multi,
        id: id + Number(multi),
        other: multi ? key : key + "_teile",
      };
    }
  }

  function create(type, options) {
    const { generate, multi } = definitions[type];
    const [intro, ...questions] = generate(
      multi,
      options.mode === "calculator",
    );
    const parts = multi ? questions : [questions[0]];
    const render = (column) =>
      parts
        .map((part, i) => (multi ? `${"abc"[i]}) ` : "") + part[column])
        .join("<br>");
    const text = intro + (multi ? "<br>" : " ") + render(0);
    return {
      textDisplay: text,
      textPrint: text,
      solution: render(1),
      punkte: parts.length,
    };
  }

  return { definitions, create };
})();
