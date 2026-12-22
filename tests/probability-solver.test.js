import test from "node:test";
import assert from "node:assert/strict";
import "../js/solver/probability-solver.js";

const s = globalThis.MTGProbabilitySolver;
const urne = s.typen.urne.beispiel;

test("Ohne Zurücklegen bleiben Faktoren und ungekürzte Produkte erhalten", () => {
  const d = s.berechne("urne", urne);
  assert.deepEqual(d.pfade[0].faktoren, [
    { n: 3, d: 5 },
    { n: 2, d: 4 },
  ]);
  assert.deepEqual(d.pfade[0].produkt, { n: 6, d: 20 });
  assert.deepEqual(d.pfade[0].bruch, { n: 3, d: 10 });
  assert.equal(
    s.rechnung(d.pfade[0], { gekuerzt: true, prozent: true }),
    "P(R, R) = 3/5 · 2/4 = 6/20 = 3/10 = 30 %",
  );
});

test("Summenregel und Pfadauswahl verwenden denselben Baum", () => {
  const d = s.berechne("urne", urne);
  for (const ereignis of [
    { art: "genau", id: 0, anzahl: 1 },
    { art: "verschieden" },
    { art: "pfade", ids: ["0-1", "1-0"] },
  ]) {
    const e = s.mitEreignis(d, { ereignis });
    assert.equal(e.baum, d.baum);
    assert.deepEqual(e.wahrscheinlichkeit, { n: 3, d: 5 });
    assert.match(e.ereignisHtml, /3\/10 \+ 3\/10 = 3\/5/);
  }
  assert.equal(
    s.mitEreignis(d, { ereignis: { art: "pfade", ids: [] } }).wahrscheinlichkeit
      .n,
    0,
  );
  assert.throws(() =>
    s.mitEreignis(d, { ereignis: { art: "pfade", ids: ["99"] } }),
  );
});

test("Inaktive Einträge, gleiche Initialen und erschöpfte Farben", () => {
  const d = s.berechne("urne", {
    ...urne,
    ergebnisse: [
      { anzahl: 0 },
      { name: "Rot", anzahl: 1 },
      { name: "Rosa", anzahl: 1 },
    ],
  });
  assert.deepEqual(d.auswahl, ["1-2", "2-1"]);
  assert.deepEqual(d.pfade[0].labels, ["R", "R2"]);
  assert.deepEqual(d.probe, { n: 1, d: 1 });
});

test("Ungültige Versuche und zu große Bäume", () => {
  for (const anzahl of [0, -1, 1, 1.5, Number.MAX_SAFE_INTEGER])
    assert.throws(() =>
      s.berechne("urne", { ...urne, ergebnisse: [{ anzahl }] }),
    );
  assert.throws(
    () =>
      s.berechne("frei", {
        zuege: 5,
        zuruecklegen: true,
        ergebnisse: Array(4).fill({ anzahl: 1 }),
      }),
    /Zu viele Pfade/,
  );
});

test("Sämtliche bisherigen Anzahlen, Stufen und Ziehungsarten", () => {
  for (let i = 0; i < 10000; i++) {
    const ergebnisse = [...String(i).padStart(4, "0")].map((v) => ({
      anzahl: Number(v),
    }));
    const total = ergebnisse.reduce((n, x) => n + x.anzahl, 0);
    for (const zuege of [2, 3])
      for (const zuruecklegen of [true, false]) {
        const loese = () =>
          s.berechne("urne", { ergebnisse, zuege, zuruecklegen });
        if (!total || (!zuruecklegen && total < zuege)) {
          assert.throws(loese);
          continue;
        }
        const d = loese();
        assert.deepEqual(d.probe, { n: 1, d: 1 });
        for (const p of d.pfade) {
          assert.equal(p.weg.length, zuege);
          p.weg.forEach((id, k) => {
            const gezogen = zuruecklegen
              ? 0
              : p.weg.slice(0, k).filter((x) => x === id).length;
            assert.equal(p.faktoren[k].n, ergebnisse[id].anzahl - gezogen);
            assert.equal(p.faktoren[k].d, total - (zuruecklegen ? 0 : k));
            assert.ok(p.faktoren[k].n > 0);
          });
        }
      }
  }
});
