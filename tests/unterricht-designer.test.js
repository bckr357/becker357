import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { test as nodeTest } from "node:test";
import vm from "node:vm";

const hasDesigner = existsSync("unterricht");
const test = hasDesigner
  ? nodeTest
  : (name, fn) => nodeTest(name, { skip: "Unterrichtsdesigner fehlt im Checkout" }, fn);

const context = vm.createContext({
  URL,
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
let project, renderer;
if (hasDesigner) {
  for (const name of ["baustein-renderer", "projekt"])
    vm.runInContext(readFileSync("unterricht/" + name + ".js", "utf8"), context);
  project = vm.runInContext("Projekt", context);
  renderer = vm.runInContext("Baukasten", context);
}

test("Einblendschritte folgen der Reihenfolge von Bausteinen und Listenpunkten", () => {
  const text = { kind: "Text" };
  const list = { kind: "Liste", items: [{}, {}, {}] };
  const steps = (blocks) =>
    Array.from(renderer.sequence(blocks), (b) => b.step);
  assert.deepEqual(steps([text, list, text]), [1, 2, 5]);
  assert.deepEqual(steps([list, text]), [1, 4]);
  assert.deepEqual(steps([{ ...list, itemMode: "together" }, text]), [1, 2]);
  assert.deepEqual(steps([{ step: 0 }, { step: 4 }, text]), [0, 4, 5]);
  assert.deepEqual(steps([{ columns: [[text], [list]] }, text]), [1, 5]);
  assert.deepEqual(
    steps([{ items: [{ step: 2 }, { step: 5 }] }, text]),
    [0, 6],
  );
  assert.deepEqual(list.items, [{}, {}, {}]);
});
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

test("Download findet den Player außerhalb des Unterrichtsordners", async () => {
  const base = "file:///C:/Test%20Ordner/unterricht/";
  const html = project.exportHtml(data, base + "designer.html");
  for (const path of ["player.js", "unterricht.css", "../js/utils.js", "entwurf.js"])
    assert.ok(html.includes(base + path));
  const back = await project.open(new File([html], "download.html"));
  assert.deepEqual(structuredClone(back), data);
});

test("Designer-Export bleibt lesbar und benutzt die lokalen Module", async () => {
  const html = project.html(data);
  assert.ok(!html.includes(data.title));
  assert.ok(html.includes('src="player.js"'));
  assert.ok(!project.html(data, true).includes('src="player.js"'));
  assert.match(html, /mathjax-stix2/);
  assert.ok(
    html.includes("https://cdn.jsdelivr.net/npm/mathjax@4/tex-mml-chtml.js"),
  );
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (path === "https://cdn.jsdelivr.net/npm/mathjax@4/tex-mml-chtml.js")
      continue;
    assert.ok(existsSync("unterricht/" + path), path);
  }
  const back = await project.open(new File([html], "test.html"));
  assert.deepEqual(structuredClone(back), data);
});

test("Gestaltung wird als gemeinsamer Standard statt im Export gespeichert", async () => {
  const standard = {
    style: "folien",
    colors: { rot: "#123456", ink: "invalid" },
  };
  let written;
  await project.saveStandard(
    {
      getFileHandle(name, options) {
        assert.equal(name, "standard.css");
        assert.equal(options.create, true);
        return {
          createWritable: () => ({
            write: (css) => {
              written = css;
            },
            close() {},
          }),
        };
      },
    },
    standard,
  );
  assert.match(written, /--unterricht-rot: #123456/);
  assert.ok(!written.includes("invalid"));

  const source = project.html({ ...data, ...standard });
  assert.deepEqual(
    structuredClone(await project.open(new File([source], "test.html"))),
    data,
  );
  assert.ok(project.html({ ...data, ...standard }, true).includes("#123456"));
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
