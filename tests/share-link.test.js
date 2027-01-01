import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const window = { location: { href: "https://example.org/generator/" } };
vm.runInNewContext(readFileSync("js/modules/share-link.js", "utf8"), {
  window,
  URL,
  atob,
  btoa,
});
const keys = Array.from({ length: 120 }, (_, i) => "type" + i);
const codec = window.MTGShareLinkModule.createCodec(
  Object.fromEntries(keys.map((key, index) => [key, index])),
);
const write = (types, weights, weightsEnabled = true) =>
  codec.write("?w=old", { grade: 10, types, weights, weightsEnabled });

test("Gewichte folgen t bei Bitfeld und ID-Liste", () => {
  for (const types of [keys.slice(0, 10), [keys[119], keys[7], keys[55]]]) {
    const weights = Object.fromEntries(types.map((key, i) => [key, 9 - i]));
    const url = write([...types].reverse(), weights);
    assert.ok(url.searchParams.get("w").startsWith("*"));
    if (types.length === 10) assert.equal(url.searchParams.get("w").length, 8);
    const result = codec.read(url);
    for (const key of types)
      assert.equal(result.weights[key] ?? 1, weights[key]);
  }
});

test("Einzelne Abweichungen, Standardwerte und deaktivierte Gewichtung", () => {
  const weights = { type7: 0 };
  const url = write(keys, weights);
  assert.ok(url.searchParams.get("w").startsWith("."));
  assert.equal(codec.read(url).weights.type7, 0);
  assert.equal(write(keys, weights, false).searchParams.has("w"), false);
  assert.equal(write(keys, { type7: 1 }).searchParams.has("w"), false);
  assert.equal(codec.read(write([], weights)).weights.type7, 0);
});

test("Gewichte benötigen ein Präfix, relative Gewichte zusätzlich t", () => {
  assert.equal(codec.read("?w=.AHI").weights.type7, 2);
  assert.equal(codec.read("?w=Mg").weights, null);
  assert.equal(codec.read("?w=*Mg").weights, null);
});

test("LGS-Links behalten Varianten, Reihenfolge und Gewichtung", () => {
  vm.runInNewContext(readFileSync("generator/task-types.js", "utf8"), { window });
  const codec = window.MTGShareLinkModule.createCodec(window.MTGShareLinkTypeRegistry);
  const type = "lineare_gleichungssysteme";
  const variants = ["gleichsetzen", "addition_umformen"];
  const url = codec.write(window.location.href, {
    grade: 8,
    types: [type],
    variants: { [type]: variants },
    individualTaskTypeOrder: [type],
    weights: { [type]: 3 },
    weightsEnabled: true,
  });
  const restored = codec.read(url);
  assert.deepEqual([...restored.types], [type]);
  assert.deepEqual([...restored.individualTaskTypeOrder], [type]);
  assert.deepEqual([...restored.variants[type]], variants);
  assert.equal(restored.weights[type], 3);
  assert.equal(codec.write(url, { ...restored, variants: {} }).searchParams.has("v"), false);
});

test("Unbekannte IDs und Parameter aktivieren keine Aufgaben", () => {
  const result = codec.read("?t=AQH_&order=255&mode=calculator&group=type");
  assert.deepEqual([...result.types], []);
  assert.deepEqual([...result.individualTaskTypeOrder], []);
  assert.equal(result.taskMode, "standard");
  assert.equal(result.worksheetGroupByType, false);
});

test("Alle Variantengruppen lassen sich gemeinsam als Bitmasken teilen", () => {
  vm.runInNewContext(readFileSync("generator/task-types.js", "utf8"), { window });
  const { variantChoices, variantBitOrder } = window.MTGTaskTypes;
  const codec = window.MTGShareLinkModule.createCodec(window.MTGShareLinkTypeRegistry);
  const types = Object.keys(variantChoices);
  const variants = {};
  for (const type of types) {
    const order = Array.from(variantBitOrder[type]).filter(Boolean);
    const choices = { ...variantChoices[type], ...window.MTGTaskTypes.quizVariantChoices[type] };
    assert.deepEqual([...order].sort(), Object.keys(choices).sort());
    variants[type] = [order.at(-1)];
  }
  const url = codec.write(window.location.href, { types, variants });
  const restored = codec.read(url);
  for (const type of types) {
    assert.deepEqual(Array.from(restored.variants[type]), variants[type]);
  }
});

test("Körper darstellen bietet drei Varianten und im Quiz zwei", () => {
  vm.runInNewContext(readFileSync("generator/task-types.js", "utf8"), { window });
  const catalog = window.MTGTaskTypes;
  assert.deepEqual(Object.keys(catalog.variantChoices.koerper), ["netz", "schraegbild", "anzahl"]);
  assert.deepEqual(Object.keys(catalog.quizVariantChoices.koerper), ["netz", "anzahl"]);
  assert.equal(catalog.definitions.schraegbild, undefined);
});
