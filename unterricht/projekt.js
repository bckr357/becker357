const Projekt = (() => {
  const sources = [
    "../js/utils",
    ...[
      "base",
      "line",
      "triangle",
      "quadrilateral",
      "solid",
      "probability",
    ].map(
      (name) =>
        "../js/solver/" + (name === "base" ? "solver-base" : name + "-solver"),
    ),
    ...[
      "base",
      "line",
      "triangle",
      "quadrilateral",
      "solid",
      "tree",
      "fraction",
    ].map(
      (name) =>
        "../js/renderer/" +
        (name === "base" ? "renderer-base" : name + "-renderer"),
    ),
    "../generator/task-types",
    "../generator/tasks-true-false",
    "../generator/tasks-sachaufgaben",
    "../js/bruchlabor",
    "../js/bruchlabor-generator",
    "../generator/tasks",
    "baustein-renderer",
    "entwurf",
    "bruchaufgaben",
    "kegel",
    "bilder",
    "tafel",
  ];
  function html(project, design = false) {
    const scripts = design ? sources : [...sources, "player"];
    return `<!doctype html><html lang="de"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Unterricht</title>
    <script src="../js/modules/site-theme.js"></script>
    <link rel="stylesheet" href="../css/base.css"><link rel="stylesheet" href="unterricht.css">
    <script>window.MathJax={tex:{inlineMath:[["$","$"],["\\\\(","\\\\)"]],macros:{boldsymbol:["\\\\mathbf{#1}",1],class:["{#2}",2]}}}</script>
    ${scripts.map((src) => '<script defer src="' + src + '.js"></script>').join("\n")}
    <script defer src="../visualisierung/vendor/mathjax-3.2.2/tex-svg.js"></script>
    ${
      design
        ? `<style>footer,nav,#griff{display:none} main>section{font-size:19px;min-height:100vh;padding:18px;container-type:inline-size}
      [data-block]{cursor:pointer;outline-offset:3px;margin-block:12px}
      [data-block]:hover,.gewaehlt{outline:2px dashed var(--accent)}
      .designer-spalten{grid-template-columns:var(--links) minmax(0,1fr);gap:4%}
      .aufgabenreihe{grid-template-columns:repeat(auto-fit,minmax(min(100%,13em),1fr))}
      @container (max-width:32em){.rechenbeispiel{grid-template-columns:100%;gap:.4em}}
      .ablage:empty,.ablage:not(:has(img[src])):is(figure),.darueber{border:2px dashed var(--accent);border-radius:8px;background:var(--wash);padding:16px;text-align:center}
      .ablage:empty::after,figure.ablage:not(:has(img[src]))::after{content:"Bild hier ablegen";color:var(--accent);font-size:16px}
      figure.ablage img:not([src]){display:none}
      [data-loesung]:not(:has(> button[aria-expanded])){visibility:visible;display:block;color:var(--accent)}
      [data-loesung]::before{content:"Lösung · ";font-size:.8em;font-weight:600}
      .formelhilfe[open]{position:static}
      [data-step]{animation:none!important}
    </style>`
        : ""
    }
    </head><body ${design ? "data-entwurf" : ""}>
    <script type="application/json" id="projekt">${JSON.stringify(project).replaceAll("<", "\\u003c")}</script>
    <nav id="inhalt" aria-label="Inhaltsverzeichnis"><a href="index.html">← Unterricht</a><div class="titel"></div><ol></ol></nav>
    <div id="griff" role="separator" aria-label="Menübreite" tabindex="0"></div>
    <main></main>
    <footer><button id="menu">☰ Inhalt</button><div class="schritte">
    <button id="reset">↺</button><button id="zurueck">← Zurück</button><output></output>
    <button id="weiter">Weiter →</button><button id="alle">Alle zeigen</button></div>
    <div class="ansicht"><button id="kleiner">A−</button><button id="groesser">A+</button>
    <button id="modus">Lesemodus</button><button id="theme">◐</button><button id="voll">⛶</button></div></footer>
    </body></html>`;
  }
  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
  function assets(obj, list = []) {
    if (!obj || typeof obj !== "object") return list;
    if (obj.src && Baukasten.imageURL(obj.src)) list.push(obj);
    for (const v of Object.values(obj)) assets(v, list);
    return list;
  }
  async function write(dir, name, data) {
    const file = await dir.getFileHandle(name, { create: true });
    const stream = await file.createWritable();
    await stream.write(data);
    await stream.close();
  }
  async function save(dir, project) {
    const data = structuredClone(project);
    const slug =
      data.title
        .toLowerCase()
        .replace(/[^a-z0-9äöüß]+/g, "-")
        .slice(0, 60) || "thema";
    const name = "unterricht-" + slug + ".html";
    let existing;
    try {
      existing = await dir.getFileHandle(name);
    } catch (error) {
      if (error.name !== "NotFoundError") throw error;
    }
    if (existing && !confirm(name + " ersetzen?")) return;
    const paths = new Map();
    for (const item of assets(data)) {
      if (!paths.has(item.src)) {
        const folder = "bilder-" + data.id;
        const sub = await dir.getDirectoryHandle(folder, { create: true });
        const blob = await (await fetch(item.src)).blob();
        const ext = blob.type.split("/")[1].split("+")[0];
        const hash = await crypto.subtle.digest(
          "SHA-256",
          await blob.arrayBuffer(),
        );
        const file =
          Array.from(new Uint8Array(hash), (n) =>
            n.toString(16).padStart(2, "0"),
          ).join("") +
          "." +
          ext;
        await write(sub, file, blob);
        paths.set(item.src, folder + "/" + file);
      }
      item.src = paths.get(item.src);
    }
    await write(dir, name, html(data));
    return name;
  }
  async function open(file, dir) {
    const source = await file.text();
    const raw = source.match(
      /<script type="application\/json" id="projekt">([\s\S]*?)<\/script>/,
    )?.[1];
    if (!raw && !file.name.endsWith(".json"))
      throw Error("Bitte eine Designer-Datei wählen.");
    const data = JSON.parse(raw || source);
    if (!data.pages?.length || !/^[a-z0-9-]+$/.test(data.id))
      throw Error("Ungültige Projektdatei");
    for (const item of assets(data)) {
      if (item.src.startsWith("data:")) continue;
      if (!dir)
        throw Error(
          "Bitte zuerst den Unterrichtsordner mit den Bildern wählen.",
        );
      const [folder, name] = item.src.split("/");
      const sub = await dir.getDirectoryHandle(folder);
      const image = await (await sub.getFileHandle(name)).getFile();
      const ext = name.split(".").at(-1);
      const type = "image/" + (ext === "svg" ? "svg+xml" : ext);
      item.src = await readFile(image.slice(0, image.size, type));
      if (!Baukasten.imageURL(item.src)) throw Error("Ungültiges Bildformat");
    }
    return data;
  }
  return { html, readFile, save, open };
})();
