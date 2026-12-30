import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const context = vm.createContext({
  structuredClone,
  fetch,
  crypto,
  FileReader: class {
    async readAsDataURL(blob) {
      const base64 = Buffer.from(await blob.arrayBuffer()).toString("base64");
      this.result = "data:" + blob.type + ";base64," + base64;
      this.onload();
    }
  },
});
for (const name of ["baustein-renderer", "projekt"])
  vm.runInContext(readFileSync("unterricht/" + name + ".js", "utf8"), context);
const project = vm.runInContext("Projekt", context);
const src = "data:image/png;base64,AAECAw==";
const data = {
  id: "test-123",
  title: "Test </script><script>1</script>",
  pages: [
    {
      blocks: [
        { kind: "Zwei Spalten", columns: [[{ kind: "Bild", src }], []] },
        {
          kind: "Tafel",
          images: [{ src }],
          strokes: [{ color: "ink", points: [{ x: 1, y: 2 }] }],
        },
      ],
    },
  ],
};

test("Designer-Export bleibt lesbar und benutzt die lokalen Module", async () => {
  const html = project.html(data);
  assert.ok(!html.includes(data.title));
  assert.ok(html.includes('src="player.js"'));
  assert.ok(!project.html(data, true).includes('src="player.js"'));
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g))
    assert.ok(existsSync("unterricht/" + path), path);
  const back = await project.open(new File([html], "test.html"));
  assert.deepEqual(structuredClone(back), data);
});

test("Spalten und Tafel teilen eine Bilddatei und lassen sich wieder öffnen", async () => {
  const files = new Map();
  function directory(prefix = "") {
    return {
      getDirectoryHandle: (name) => directory(prefix + name + "/"),
      getFileHandle(name, options) {
        const path = prefix + name;
        if (!options?.create && !files.has(path))
          throw new DOMException(path, "NotFoundError");
        return {
          createWritable: () => ({
            write: (value) => files.set(path, new File([value], name)),
            close() {},
          }),
          getFile: () => files.get(path),
        };
      },
    };
  }
  const dir = directory();
  const name = await project.save(dir, data);
  assert.equal(files.size, 2);
  const html = files.get(name);
  assert.match(await html.text(), /bilder-test-123\/[a-f0-9]+\.png/);
  assert.ok(!(await html.text()).includes("data:image"));
  await assert.rejects(project.open(html), /Unterrichtsordner/);
  assert.deepEqual(structuredClone(await project.open(html, dir)), data);
  assert.equal(data.pages[0].blocks[1].images[0].src, src);
});
