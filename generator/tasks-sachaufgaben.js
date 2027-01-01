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

  // Jede Frage enthält ihre eigene Rechnung, damit sie auch einzeln im Quiz funktioniert.
  const decimal = (n) =>
    n.toLocaleString("de-DE", { maximumFractionDigits: 6 });
  const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const question = (text, formula, value, unit = "€") => [
    text,
    formula +
      " = <b>" +
      (unit === "€" ? euro(value) : decimal(value) + " %") +
      "</b>",
    value,
    unit,
  ];
  function everyday(variant, multi) {
    const price = int(5, 45) * 20;
    const rate = pick([10, 15, 20, 25]);
    const reduced = (price * (100 - rate)) / 100;
    const factor = (p) => decimal(1 - p / 100);
    const choose = (intro, hint, parts, extra = []) => ({
      intro,
      hint,
      parts: multi ? parts : [pick([...parts, ...extra])],
    });
    if (variant === "mwst") {
      const tax = pick([7, 19]);
      const amount = (price * tax) / 100;
      const gross = cents(price + amount);
      const hint =
        "Netto ist der Preis ohne Mehrwertsteuer (100 %). Brutto ist der Preis mit Steuer. Bei " +
        tax +
        " % entspricht er " +
        (100 + tax) +
        " %.";
      if (!multi && pick([true, false])) {
        if (pick([true, false]))
          return choose(
            "Eine Rechnung beträgt brutto " +
              euro(gross) +
              " einschließlich " +
              tax +
              " % Mehrwertsteuer.",
            hint,
            [
              question(
                "Wie hoch ist der Nettopreis?",
                euro(gross) + " : " + decimal(1 + tax / 100),
                price,
              ),
            ],
          );
        return choose(
          "Eine Ware kostet netto " +
            euro(price) +
            " und brutto " +
            euro(gross) +
            ".",
          "Brutto enthält die Steuer, Netto nicht. Die Differenz ist die Mehrwertsteuer. Beziehe sie auf den Nettopreis (100 %).",
          [
            question(
              "Wie viel Prozent Mehrwertsteuer wurden berechnet?",
              "(" +
                euro(gross) +
                " − " +
                euro(price) +
                ") : " +
                euro(price) +
                " · 100 %",
              tax,
              "%",
            ),
          ],
        );
      }
      const other = tax === 19 ? 7 : 19;
      const total = (p) =>
        question(
          "Wie hoch ist der Bruttopreis bei " + p + " % Mehrwertsteuer?",
          euro(price) + " · " + decimal(1 + p / 100),
          (price * (100 + p)) / 100,
        );
      return choose("Der Nettopreis beträgt " + euro(price) + ".", hint, [
        question(
          "Wie viel sind " + tax + " % Mehrwertsteuer in Euro?",
          euro(price) + " · " + decimal(tax / 100),
          amount,
        ),
        total(tax),
        ...(multi ? [total(other)] : []),
      ]);
    }
    if (variant === "skonto") {
      const sk = pick([2, 3]);
      const end = cents((reduced * (100 - sk)) / 100);
      const hint =
        "Rabatt ist ein Preisnachlass. Skonto ist ein weiterer Nachlass für schnelle Zahlung. Er bezieht sich auf den bereits reduzierten Preis.";
      const conditions =
        rate +
        " % Rabatt und anschließend " +
        sk +
        " % Skonto bei Sofortzahlung";
      if (!multi && int(1, 5) === 1)
        return choose(
          "Mia erhält " + conditions + ". Sie zahlt sofort " + euro(end) + ".",
          hint + " Teile rückwärts durch beide Preisfaktoren.",
          [
            question(
              "Wie hoch war der ursprüngliche Preis?",
              euro(end) + " : " + factor(sk) + " : " + factor(rate),
              price,
            ),
          ],
        );
      return choose(
        "Ein Fahrrad kostet " +
          euro(price) +
          ". Der Händler gewährt " +
          conditions +
          ".",
        hint,
        [
          question(
            "Wie hoch ist der Preis nach Rabatt, vor Skonto?",
            euro(price) + " · " + factor(rate),
            reduced,
          ),
          question(
            "Wie viel kostet es bei Sofortzahlung?",
            euro(price) + " · " + factor(rate) + " · " + factor(sk),
            end,
          ),
          question(
            "Wie viel Prozent spart man insgesamt bei Sofortzahlung?",
            "(1 − " + factor(rate) + " · " + factor(sk) + ") · 100 %",
            rate + sk - (rate * sk) / 100,
            "%",
          ),
        ],
        [
          question(
            "Wie viel Euro spart man insgesamt bei Sofortzahlung?",
            euro(price) + " · (1 − " + factor(rate) + " · " + factor(sk) + ")",
            cents(price - end),
          ),
          question(
            "Wie hoch ist allein der Rabatt in Euro?",
            euro(price) + " · " + decimal(rate / 100),
            price - reduced,
          ),
        ],
      );
    }
    if (variant === "angebote") {
      const kind = int(0, 4);
      const shipping = kind === 3 ? pick([5, 9, 15]) : 0;
      const second = price + (kind === 1 ? pick([20, 40]) : 0);
      const fixed = price - reduced + pick([-5, 5, 10]);
      const a = reduced + shipping;
      const b = cents(
        [
          price - fixed,
          (second * (95 - rate)) / 100,
          price * 0.9 * 0.9,
          (price * (105 - rate)) / 100,
          price * 0.8,
        ][kind],
      );
      const offer = [
        euro(fixed) + " Preisnachlass",
        rate + 5 + " % Rabatt",
        "erst 10 % und danach nochmals 10 % Rabatt",
        rate - 5 + " % Rabatt",
      ][kind];
      const formulaA =
        euro(price) +
        " · " +
        factor(rate) +
        (shipping ? " + " + euro(shipping) : "");
      const formulaB = [
        euro(price) + " − " + euro(fixed),
        euro(second) + " · " + factor(rate + 5),
        euro(price) + " · 0,9 · 0,9",
        euro(price) + " · " + factor(rate - 5),
        euro(price) + " : 5 · 4",
      ][kind];
      const winner =
        a === b ? "Beide gleich teuer" : (a < b ? "A" : "B") + " günstiger";
      const gap = question(
        "Um wie viel Euro unterscheiden sich die Endpreise?",
        "A = " +
          formulaA +
          " = " +
          euro(a) +
          ", B = " +
          formulaB +
          " = " +
          euro(b) +
          ". " +
          winner +
          ", Differenz " +
          euro(Math.max(a, b)) +
          " − " +
          euro(Math.min(a, b)),
        cents(Math.abs(a - b)),
      );
      return choose(
        (kind === 4
          ? "Fünf gleiche Stühle kosten zusammen "
          : "Ein Regal kostet bei A ") +
          euro(price) +
          (kind === 4 ? "." : ", bei B " + euro(second) + ".") +
          " A bietet " +
          rate +
          " % Rabatt" +
          (shipping ? " zuzüglich " + euro(shipping) + " Versand" : "") +
          (kind === 4
            ? ". Bei B bezahlt man nur vier der fünf Stühle."
            : ". B bietet " + offer + ".") +
          " Sonst fallen keine Kosten an.",
        "Rabatt senkt den Preis. Addiere mögliche Versandkosten erst danach. Die Differenz ist der größere Endpreis minus der kleinere.",
        multi
          ? [
              question("Berechne den Endpreis bei A.", formulaA, a),
              question("Berechne den Endpreis bei B.", formulaB, b),
              [
                "Welches Angebot ist günstiger oder sind beide gleich teuer? Bestimme die Differenz.",
                gap[1],
              ],
            ]
          : [gap],
      );
    }
    const start = int(2, 9) * 10000;
    const years = int(2, 3);
    const rates = Array.from({ length: years }, () => rate);
    if (pick([false, true])) rates[0] = rate + 5;
    const factors = rates.map(factor).join(" · ");
    const residual = rates.reduce((n, p) => n * (100 - p), 1) / 100 ** years;
    const end = cents(start * residual);
    const loss = cents(start - end);
    const pattern =
      rates[0] === rate
        ? "jedes Jahr " + rate + " %"
        : "im ersten Jahr " +
          rates[0] +
          " % und danach jährlich " +
          rate +
          " %";
    const hint =
      "Der Wertverlust gibt an, um wie viel der Wert sinkt. Der Restwert ist der verbleibende Wert. Jedes Jahr zählt der Restwert des Vorjahres als 100 %.";
    if (!multi && int(1, 5) === 1)
      return choose(
        "Ein Auto verliert " +
          pattern +
          " seines jeweiligen Wertes. Nach " +
          years +
          " Jahren ist es " +
          euro(end) +
          " wert.",
        hint + " Teile durch die Wertfaktoren.",
        [
          question(
            "Wie hoch war der Neupreis?",
            euro(end) + " : (" + factors + ")",
            start,
          ),
        ],
      );
    return choose(
      "Ein Auto kostet neu " +
        euro(start) +
        ". Es verliert " +
        pattern +
        " seines jeweiligen Wertes.",
      hint,
      [
        question(
          "Wie viel ist es nach einem Jahr wert?",
          euro(start) + " · " + factor(rates[0]),
          (start * (100 - rates[0])) / 100,
        ),
        question(
          "Wie hoch ist der Restwert nach " + years + " Jahren?",
          euro(start) + " · " + factors,
          end,
        ),
        question(
          "Wie viel Prozent des Neupreises verliert es in " +
            years +
            " Jahren insgesamt?",
          "(1 − " + factors + ") · 100 %",
          Math.round((1 - residual) * 1e6) / 1e4,
          "%",
        ),
      ],
      [
        question(
          "Wie hoch ist der Wertverlust in " + years + " Jahren in Euro?",
          euro(start) + " · (1 − " + factors + ")",
          loss,
        ),
      ],
    );
  }

  function percentQuiz(variant) {
    const {
      intro,
      hint,
      parts: [[prompt, solution, value, unit]],
    } = everyday(
      variant ||
        pick(
          Object.keys(window.MTGTaskTypes.quizVariantChoices.prozent_alltag),
        ),
      false,
    );
    const text = intro + " " + prompt;
    return {
      textDisplay: text,
      textPrint: text,
      solution,
      answer: { kind: "number", value, unit, unitOptional: true },
      help: { text: hint },
    };
  }

  function prozent(multi, calculator, variant) {
    if (calculator) {
      const id =
        variant ||
        pick(Object.keys(window.MTGTaskTypes.variantChoices.sach_prozent));
      if (id !== "allgemein") {
        const { intro, parts } = everyday(id, multi);
        return [intro, ...parts];
      }
    }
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
      options.variant,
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

  return { definitions, create, percentQuiz };
})();
