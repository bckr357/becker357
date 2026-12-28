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
const codec = window.MTGShareLinkModule.createCodec(keys);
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
