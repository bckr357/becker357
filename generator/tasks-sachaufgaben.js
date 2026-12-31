// Reine Textaufgaben. Jede Situation liefert Fragen mit ihren zugehörigen Ergebnissen.
window.MTGSachaufgaben = (() => {
  const pick = (values) => values[Math.floor(Math.random() * values.length)];
  const int = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const euro = (value) =>
    value.toLocaleString("de-DE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " €";

  const calc = (term, result, unit) =>
    String.raw`\( ${term} = \boldsymbol{${result}} \) ${unit}`;

  function percentTable(base, rate, result, label = `${rate} %`) {
    return htmlUtils.buildSolutionTable([
      ["100 %", euro(base)],
      ["1 %", euro(base / 100)],
      [label, `<b>${euro(result)}</b>`],
    ]);
  }

  function ticketEquation(count, price, extra, findCount) {
    const factor = findCount ? price : count;
    const subtotal = count * price;
    const label = findCount ? "Anzahl der Karten" : "Kartenpreis in €";
    const result = findCount ? `${count} Karten` : euro(price);
    return String.raw`\(x\) – ${label}
      \[\begin{aligned}
        ${factor}x + ${extra} &= ${subtotal + extra} &&|\, - ${extra}\\
        ${factor}x &= ${subtotal} &&|\, : ${factor}\\
        x &= ${subtotal / factor}
      \end{aligned}\]
      <b>${result}</b>`;
  }

  function grundschule() {
    const n = int(12, 45),
      add = int(5, 25),
      used = int(3, 15);
    const item = pick(["Buntstifte", "Hefte", "Pinsel"]);
    return [
      `In der Klasse sind ${n} ${item}. Es kommen ${add} dazu.`,
      [
        `Wie viele ${item} sind es jetzt?`,
        calc(`${n} + ${add}`, n + add, item),
      ],
      [
        `${used} davon werden verliehen. Wie viele bleiben in der Klasse?`,
        calc(`${n + add} - ${used}`, n + add - used, item),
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
        calc(String.raw`${n} \cdot ${size}`, n * size, "Flaschen"),
      ],
      [
        `${used} Flaschen werden verkauft. Wie viele bleiben übrig?`,
        calc(`${n * size} - ${used}`, n * size - used, "Flaschen"),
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
        String.raw`\(\frac{${a}}{${d}}\) von ${d * n} ${item} sind ${a * n} ${item} \((${d * n} : ${d} \cdot ${a} = ${a * n})\)`,
      ],
      [
        `Die 6b übernimmt den Rest. Wie viele ${item} sind das?`,
        calc(`${d * n} - ${a * n}`, (d - a) * n, item),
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
        `${n} ${large.split(" ")[0]} = <b>${n * factor}</b> ${small} &emsp; ( · ${factor} )`,
      ],
      [
        `Es kommen ${extra} ${small} hinzu. Wie viel sind es insgesamt in ${small}?`,
        calc(`${n * factor} + ${extra}`, n * factor + extra, small),
      ],
    ];
  }

  function proportional() {
    const n = int(3, 8),
      m = n + int(2, 6),
      price = int(2, 7);
    if (pick([true, false])) {
      const item = pick(["Hefte", "Trinkflaschen", "Mappen"]);
      const singular = item === "Hefte" ? "Heft" : item.slice(0, -1);
      const table = (count, findCount) => {
        const amount = euro(count * price);
        const quantity = `${count} ${item}`;
        return htmlUtils.buildSolutionTable([
          [`${n} ${item}`, euro(n * price)],
          [`1 ${singular}`, euro(price)],
          findCount
            ? [`<b>${quantity}</b>`, amount]
            : [quantity, `<b>${amount}</b>`],
        ]);
      };
      return [
        `${n} gleich teure ${item} kosten zusammen ${euro(n * price)}.`,
        [`Was kosten ${m} ${item}?`, table(m, false)],
        [
          `Wie viele ${item} erhält man für ${euro((m + 3) * price)}?`,
          table(m + 3, true),
        ],
      ];
    }
    const cost = 2 * n * (n + 1) * price;
    return [
      `Für einen Ausflug teilen sich ${2 * n} Personen die festen Buskosten zu gleichen Teilen. Jede zahlt ${euro((n + 1) * price)}.`,
      [
        `Was zahlt jede Person, wenn zwei weitere mitfahren?`,
        htmlUtils.buildSolutionTable([
          [`${2 * n} Personen`, euro((n + 1) * price)],
          ["1 Person", euro(cost)],
          [`${2 * n + 2} Personen`, `<b>${euro(n * price)}</b>`],
        ]),
      ],
      [
        "Wie hoch sind die Buskosten insgesamt?",
        `${2 * n + 2} · ${euro(n * price)} = <b>${euro(cost)}</b>`,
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
      const accommodation = `${nights} · ${euro(price)} = <b>${euro(total)}</b>`;
      const grant = [
        "Wie hoch ist der Zuschuss pro Person für den gesamten Aufenthalt?",
        (multi ? "" : accommodation + "<br>") +
          percentTable(total, rate, subsidy),
      ];
      if (!multi) return [intro, grant];
      return [
        intro,
        [
          "Wie viel kostet die Unterkunft pro Person vor dem Zuschuss?",
          accommodation,
        ],
        grant,
        [
          `Die Busfahrt kostet zusätzlich ${euro(bus)} pro Person. Wie viel zahlt jede Person nach Abzug des Zuschusses insgesamt?`,
          `${euro(total)} − ${euro(subsidy)} + ${euro(bus)} = <b>${euro(total - subsidy + bus)}</b>`,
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
              htmlUtils.buildSolutionTable([
                [`100 % − ${p} % = ${100 - p} %`, euro(sale)],
                ["1 %", euro(base / 100)],
                ["100 %", `<b>${euro(base)}</b>`],
              ]),
            ],
          ]
        : [
            `${item} wird von ${euro(base)} auf ${euro(sale)} reduziert.`,
            [
              "Wie viel Prozent beträgt der Rabatt?",
              htmlUtils.buildSolutionTable([
                ["100 %", euro(base)],
                ["1 %", euro(base / 100)],
                [
                  `<b>${p} %</b>`,
                  `${euro(base)} − ${euro(sale)} = ${euro(discount)}`,
                ],
              ]),
            ],
          ];
    }
    return [
      `${item} kostet ${euro(base)}. Im Ausverkauf gibt es ${p} % Rabatt.`,
      ["Wie hoch ist der Rabatt in Euro?", percentTable(base, p, discount)],
      [
        "Wie hoch ist der reduzierte Preis?",
        percentTable(base, 100 - p, sale, `100 % − ${p} % = ${100 - p} %`),
      ],
      [
        "An der Kasse gibt es weitere 10 % auf den reduzierten Preis. Wie viel ist zu zahlen?",
        percentTable(sale, 90, sale * 0.9, "100 % − 10 % = 90 %"),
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
        percentTable(capital, rate, interest),
      ],
      calculator
        ? [
            "Die Zinsen werden jährlich gutgeschrieben und mitverzinst. Wie hoch ist das Guthaben nach zwei Jahren?",
            renderInterestTable(
              [
                [capital * 100, interest * 100, (capital + interest) * 100],
                [
                  (capital + interest) * 100,
                  (capital + interest) * rate,
                  (capital + interest) * (100 + rate),
                ],
              ],
              false,
              true,
            ),
          ]
        : [
            "Wie hoch ist das Guthaben nach der ersten Zinsgutschrift?",
            percentTable(
              capital,
              100 + rate,
              capital + interest,
              `100 % + ${rate} % = ${100 + rate} %`,
            ),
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
      ["Wie viel kostet eine Karte?", ticketEquation(n, price, extra, false)],
      [
        `Wie viele Karten kann eine andere Gruppe für ${euro((n + 2) * price + extra)} kaufen, wenn sie ebenfalls ${euro(extra)} für Getränke ausgibt?`,
        ticketEquation(n + 2, price, extra, true),
      ],
    ];
  }

  function funktionen() {
    const service = pick(["Ein Fahrradverleih", "Ein Bootsverleih"]);
    const fee = int(2, 8),
      rate = int(3, 7),
      hours = int(2, 5),
      equal = hours + int(1, 3);
    const secondTerm = rate === 3 ? "x" : `${rate - 2}x`;
    const secondFee = fee + equal * 2;
    return [
      `${service} verlangt ${euro(fee)} Grundgebühr und ${euro(rate)} pro Stunde.`,
      [
        "Gib die Kosten K in Euro als Funktion der Mietdauer x in Stunden an.",
        String.raw`\(m = ${rate},\quad n = ${fee}\quad\Rightarrow\quad K(x) = ${rate}x + ${fee}\)`,
      ],
      [
        `Was kosten ${hours} Stunden?`,
        String.raw`\(K(${hours}) = ${rate} \cdot ${hours} + ${fee} = ${fee + hours * rate}\,\text{€}\)`,
      ],
      [
        `Ein zweiter Anbieter verlangt ${euro(secondFee)} Grundgebühr und ${euro(rate - 2)} pro Stunde. Nach wie vielen Stunden sind beide gleich teuer?`,
        String.raw`\(\begin{aligned}
          K_1(x) &= ${rate}x + ${fee}\\
          K_2(x) &= ${secondTerm} + ${secondFee}\\
          ${rate}x + ${fee} &= ${secondTerm} + ${secondFee} &&|\, - ${secondTerm}\\
          2x + ${fee} &= ${secondFee} &&|\, - ${fee}\\
          2x &= ${equal * 2} &&|\, : 2\\
          x &= ${equal}
        \end{aligned}\)<br>Nach <b>${equal} Stunden</b>.`,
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
      [
        "Wie groß ist die Fläche?",
        String.raw`\( A = a \cdot b = ${l} \cdot ${w} = ${l * w}\,\text{m}^2 \)`,
      ],
      [
        "Wie viele Meter Zaun werden rundherum benötigt, wenn ein 2 m breites Tor frei bleibt?",
        String.raw`\( u = 2 \cdot (a+b) = 2 \cdot (${l}+${w}) = ${2 * (l + w)}\,\text{m} \)<br>Zaun: \( ${2 * (l + w)}\,\text{m} - 2\,\text{m} = ${2 * (l + w) - 2}\,\text{m} \)`,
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

  const generators = {
    grundschule,
    rechnen,
    brueche,
    einheiten,
    proportional,
    prozent,
    zinsen,
    gleichungen,
    funktionen,
    flaechen,
  };
  const definitions = {};
  for (const [key, story] of Object.entries(window.MTGTaskTypes.stories)) {
    const generate = generators[story.name];
    if (!generate) throw new Error(`Sachaufgabe fehlt: ${key}`);
    definitions[key] = { ...story, generate };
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
