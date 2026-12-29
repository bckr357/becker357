import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import test from "node:test";
import prettier from "prettier";

const pages = [
  "generator/index.html",
  "quiz/index.html",
  "quiz-auto/index.html",
  "quiz-auto/teacher-dashboard.html",
];

function assertValidInterpolations(source, label) {
  const interpolations = [...source.matchAll(/\{\{([\s\S]*?)\}\}/g)];
  assert.ok(interpolations.length, `${label}: no Vue interpolations found`);

  for (const match of interpolations) {
    const line = source.slice(0, match.index).split("\n").length;
    assert.doesNotThrow(
      () => new Script(`(${match[1]}\n)`),
      `${label}:${line}: invalid Vue interpolation ${match[0]}`,
    );
  }
}

for (const page of pages) {
  test(`Vue interpolations in ${page} survive formatting`, async () => {
    const filepath = fileURLToPath(new URL(`../${page}`, import.meta.url));
    const source = await readFile(filepath, "utf8");
    const options = await prettier.resolveConfig(filepath);

    assertValidInterpolations(source, page);
    const formatted = await prettier.format(source, { ...options, filepath });
    assertValidInterpolations(formatted, `formatted ${page}`);
  });
}
